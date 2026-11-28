import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { expandManifest, renderPhysics, arrangeTracks } from './foundation.mjs';
import { compileExpression } from './expression.mjs';
import { renderRecipe } from './programmable.mjs';
import { acousticCatalog, acousticExtensions } from './acoustic-authoring.mjs';
import { createCatalog, mixHybrid } from './sample-library.mjs';

const ROOT = process.cwd();
const GENERATED_LIST = path.join(ROOT, '.audio-forge-generated.txt');
const require = createRequire(import.meta.url);

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (!value.startsWith('--')) continue;
    const key = value.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith('--')) {
      args[key] = next;
      index += 1;
    } else {
      args[key] = true;
    }
  }
  return args;
}

function assertInside(base, candidate, label) {
  const absoluteBase = path.resolve(base);
  const absolute = path.resolve(base, candidate);
  if (absolute !== absoluteBase && !absolute.startsWith(`${absoluteBase}${path.sep}`)) {
    throw new Error(`${label} escapes its owning directory: ${candidate}`);
  }
  return absolute;
}

function run(command, args, options = {}) {
  execFileSync(command, args, {
    stdio: 'inherit',
    ...options
  });
}

function commandExists(command) {
  try {
    execFileSync('bash', ['-lc', `command -v ${command}`], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function writePcm16Wav(filePath, samples, sampleRate = 44100, channels = 1) {
  const data = samples instanceof Float32Array ? samples : Float32Array.from(samples);
  const bytesPerSample = 2;
  const dataSize = data.length * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * channels * bytesPerSample, 28);
  buffer.writeUInt16LE(channels * bytesPerSample, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let index = 0; index < data.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, Number(data[index]) || 0));
    buffer.writeInt16LE(Math.round(sample < 0 ? sample * 32768 : sample * 32767), 44 + index * 2);
  }
  writeFileSync(filePath, buffer);
}

function loadSfxr() {
  const isolatedNodeModules = process.env.AUDIO_FORGE_NODE_MODULES;
  const candidates = [
    isolatedNodeModules ? path.join(isolatedNodeModules, 'jsfxr') : null,
    'jsfxr'
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const loaded = require(candidate);
      return loaded.sfxr || loaded.default?.sfxr || loaded.default || loaded;
    } catch {
      // Try the next resolution path.
    }
  }

  throw new Error('jsfxr is unavailable. Install jsfxr@1.4.1 or set AUDIO_FORGE_NODE_MODULES.');
}

function synthesizeSfx(job, rawOutput) {
  const sfxr = loadSfxr();
  const seed = Number.isFinite(Number(job.seed)) ? Number(job.seed) : hashString(job.name || job.output || 'audio-forge');
  const previousRandom = Math.random;
  Math.random = mulberry32(seed);
  try {
    const sound = job.params || sfxr.generate(job.preset || 'random');
    const samples = sfxr.toBuffer(sound);
    const sampleRate = Number(sound?.sample_rate || sound?.sampleRate || job.sampleRate || 44100);
    writePcm16Wav(rawOutput, samples, sampleRate, 1);
  } finally {
    Math.random = previousRandom;
  }
}

function synthesizeAmbient(job, rawOutput) {
  const duration = Math.max(0.05, Number(job.duration || 4));
  const sampleRate = Math.max(8000, Number(job.sampleRate || 48000));
  const channels = Math.max(1, Math.min(2, Number(job.channels || 2)));
  const generator = String(job.generator || 'brownnoise').toLowerCase();
  const allowed = new Set(['whitenoise', 'pinknoise', 'brownnoise', 'sine', 'square', 'triangle', 'sawtooth', 'pluck']);
  if (!allowed.has(generator)) throw new Error(`Unsupported SoX ambient generator: ${generator}`);

  const synthArgs = ['-n', '-r', String(sampleRate), '-c', String(channels), rawOutput, 'synth', String(duration)];
  if (['sine', 'square', 'triangle', 'sawtooth', 'pluck'].includes(generator)) {
    const frequency = Math.max(20, Number(job.frequency || 220));
    synthArgs.push(generator, String(frequency));
  } else {
    synthArgs.push(generator);
  }
  run('sox', synthArgs);
}

function variableLength(value) {
  let buffer = value & 0x7f;
  const bytes = [];
  while ((value >>= 7)) {
    buffer <<= 8;
    buffer |= (value & 0x7f) | 0x80;
  }
  while (true) {
    bytes.push(buffer & 0xff);
    if (buffer & 0x80) buffer >>= 8;
    else break;
  }
  return bytes;
}

const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function midiNote(value) {
  if (Number.isFinite(Number(value))) return Math.max(0, Math.min(127, Math.round(Number(value))));
  const match = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(String(value || '').trim());
  if (!match) throw new Error(`Invalid MIDI note: ${value}`);
  const letter = match[1].toUpperCase();
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  const octave = Number(match[3]);
  return Math.max(0, Math.min(127, (octave + 1) * 12 + NOTE_BASE[letter] + accidental));
}

function buildMidi(job, midiPath) {
  const ppq = 480;
  const tempo = Math.max(20, Math.min(300, Number(job.tempo || 100)));
  const microseconds = Math.round(60_000_000 / tempo);
  const channel = Math.max(0, Math.min(15, Number(job.channel || 0)));
  const program = Math.max(0, Math.min(127, Number(job.program || 0)));
  const events = [];
  const tracks = job.tracks === undefined ? null : arrangeTracks(job);

  events.push({ tick: 0, priority: 0, bytes: [0xff, 0x51, 0x03, (microseconds >> 16) & 0xff, (microseconds >> 8) & 0xff, microseconds & 0xff] });
  if (tracks) {
    for (const [index, track] of tracks.entries()) {
      events.push({ tick: 0, priority: 0, bytes: [0xc0 | track.channel, track.program] });
      for (const [cc,value] of track.controls) events.push({ tick: 0, priority: 0, bytes: [0xb0 | track.channel, cc, value] });
      events.push(...compileExpression({...job.tracks[index], tempo}, track.notes, track.channel));
    }
  } else events.push({ tick: 0, priority: 1, bytes: [0xc0 | channel, program] });

  const notes = tracks ? tracks.flatMap(track => track.notes) : Array.isArray(job.notes) ? job.notes : [];
  if (notes.length === 0) throw new Error(`Music job ${job.name || job.output} has no notes.`);

  for (const item of notes) {
    const startBeat = Math.max(0, Number(item.beat || 0));
    const durationBeat = Math.max(0.02, Number(item.duration || 1));
    const startTick = Math.round(startBeat * ppq);
    const endTick = Math.max(startTick + 1, Math.round((startBeat + durationBeat) * ppq));
    const note = midiNote(item.note);
    const velocity = Math.max(1, Math.min(127, Math.round(Number(item.velocity || 88))));
    const noteChannel = Math.max(0, Math.min(15, Number(item.channel ?? channel)));
    events.push({ tick: startTick, priority: 2, bytes: [0x90 | noteChannel, note, velocity] });
    events.push({ tick: endTick, priority: 1, bytes: [0x80 | noteChannel, note, 0] });
  }

  events.sort((left, right) => left.tick - right.tick || left.priority - right.priority);
  const track = [];
  let previousTick = 0;
  for (const event of events) {
    track.push(...variableLength(event.tick - previousTick), ...event.bytes);
    previousTick = event.tick;
  }
  track.push(0x00, 0xff, 0x2f, 0x00);

  const header = Buffer.alloc(14);
  header.write('MThd', 0);
  header.writeUInt32BE(6, 4);
  header.writeUInt16BE(0, 8);
  header.writeUInt16BE(1, 10);
  header.writeUInt16BE(ppq, 12);

  const trackHeader = Buffer.alloc(8);
  trackHeader.write('MTrk', 0);
  trackHeader.writeUInt32BE(track.length, 4);
  writeFileSync(midiPath, Buffer.concat([header, trackHeader, Buffer.from(track)]));
}

function findSoundfont() {
  const explicit = process.env.AUDIO_FORGE_SOUNDFONT;
  if (explicit && existsSync(explicit)) return explicit;
  const roots = ['/usr/share/sounds/sf2', '/usr/share/sounds/sf3'];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const candidate = readdirSync(root)
      .filter((name) => /\.(sf2|sf3)$/i.test(name))
      .sort()
      .map((name) => path.join(root, name))
      .find((file) => statSync(file).isFile());
    if (candidate) return candidate;
  }
  throw new Error('No SoundFont found. Set AUDIO_FORGE_SOUNDFONT or install fluid-soundfont-gm.');
}

function synthesizeMusic(job, rawOutput, tempDir) {
  const midiPath = path.join(tempDir, 'score.mid');
  buildMidi(job, midiPath);
  const soundfont = findSoundfont();
  const sampleRate = Math.max(8000, Number(job.sampleRate || 48000));
  const gain = Math.max(0.01, Math.min(10, Number(job.synthGain || 0.7)));
  run('fluidsynth', ['-ni', '-F', rawOutput, '-r', String(sampleRate), '-g', String(gain), soundfont, midiPath]);
}

function processWithSox(rawInput, output, job) {
  const post = job.post || {};
  const args = ['physics','hybrid','recipe'].includes(job.type) || job.tracks ? ['-R', rawInput, output] : [rawInput, output];

  if (post.sampleRate) args.push('rate', String(Math.max(8000, Number(post.sampleRate))));
  if (post.channels) args.push('channels', String(Math.max(1, Math.min(2, Number(post.channels)))));
  if (post.highpass) args.push('highpass', String(Math.max(10, Number(post.highpass))));
  if (post.lowpass) args.push('lowpass', String(Math.max(20, Number(post.lowpass))));
  if (post.reverb) {
    const amount = Math.max(0, Math.min(100, Number(post.reverb)));
    args.push('reverb', String(amount));
  }
  if (post.fadeIn || post.fadeOut) {
    const fadeIn = Math.max(0, Number(post.fadeIn || 0));
    const fadeOut = Math.max(0, Number(post.fadeOut || 0));
    args.push('fade', 't', String(fadeIn), '0', String(fadeOut));
  }
  if (post.normalizeDb !== undefined) {
    const target = Math.max(-30, Math.min(0, Number(post.normalizeDb)));
    args.push('gain', '-n', String(target));
  }

  run('sox', args);
}

function validateJob(job) {
  if (!job || typeof job !== 'object') throw new Error('Audio job must be an object.');
  if (!job.name || typeof job.name !== 'string') throw new Error('Audio job requires a string name.');
  if (!['sfx', 'ambient', 'music', 'physics', 'hybrid', 'recipe'].includes(job.type)) throw new Error(`Unsupported audio job type for ${job.name}: ${job.type}`);
  if (!job.output || typeof job.output !== 'string') throw new Error(`Audio job ${job.name} requires output.`);
  if (!/\.(wav|ogg)$/i.test(job.output)) throw new Error(`Audio job ${job.name} output must be .wav or .ogg.`);
}

function generateManifest(manifestPath, baseDir, generated) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const jobs = expandManifest(manifest);
  const catalog = jobs.some(job => job.type === 'hybrid' || (job.type==='recipe' && job.recipe?.layers?.some(l=>l.type==='sample'))) ? createCatalog(manifest.samples, path.dirname(manifestPath)) : null;
  const acoustic = acousticCatalog(manifest.acousticModels ?? [], path.dirname(manifestPath));
  const resolvedSamples = new Map();
  const targets = new Set();
  for (const job of jobs) {
    validateJob(job);
    if (job.type === 'hybrid') {
      if (manifest.version !== 2 || typeof job.sampleId !== 'string' || typeof job.sampleMix !== 'number' || !Number.isFinite(job.sampleMix) || job.sampleMix < 0 || job.sampleMix > 1) throw new Error('Invalid hybrid recipe');
      if (job.sampleStart !== undefined && (typeof job.sampleStart !== 'number' || !Number.isFinite(job.sampleStart) || job.sampleStart < 0 || job.sampleStart > 3600)) throw new Error('Invalid sampleStart');
      if (!resolvedSamples.has(job.sampleId)) resolvedSamples.set(job.sampleId,catalog.resolve(job.sampleId));
    }
    if(job.type==='recipe'){
      if(manifest.version!==2||job.recipe?.version!==1||!Array.isArray(job.recipe.layers)||job.recipe.layers.length>32)throw Error('Invalid programmable recipe job');
      const acousticLayers=job.recipe.layers.filter(l=>l.type==='acoustic');
      if(acousticLayers.length>8)throw Error('Too many acoustic layers');
      for(const layer of acousticLayers)acoustic.resolve(layer.model);
      for(const layer of job.recipe.layers)if(layer.type==='sample'){
        if(typeof layer.source!=='string')throw Error('Recipe sample id required');
        if(!resolvedSamples.has(layer.source))resolvedSamples.set(layer.source,catalog.resolve(layer.source));
      }
    }
    const target = assertInside(baseDir, job.output, `Output for ${job.name}`);
    if (manifest.version === 2 && targets.has(target)) throw new Error('Duplicate resolved audio output: '+target);
    if(acoustic.directories.length){
      // Resolve existing symlink ancestors, even if the final output does not yet exist.
      let ancestor=target;const tail=[];
      while(!existsSync(ancestor)){tail.unshift(path.basename(ancestor));const parent=path.dirname(ancestor);if(parent===ancestor)throw Error('Missing output root');ancestor=parent;}
      const canonical=path.resolve(realpathSync(ancestor),...tail),base=realpathSync(baseDir);
      if(!canonical.startsWith(base+path.sep)||acoustic.directories.some(d=>canonical===d||canonical.startsWith(d+path.sep)))throw Error('Generated output would escape owning root or overwrite an acoustic package');
      if(canonical!==target)throw Error('Symlinked acoustic recipe output forbidden');
    }
    targets.add(target);
  }
  for (const {file} of resolvedSamples.values()) if (targets.has(file)) throw new Error('Generated output would overwrite a source sample');
  for (const job of jobs) {
    const output = assertInside(baseDir, job.output, `Output for ${job.name}`);
    mkdirSync(path.dirname(output), { recursive: true });
    const tempDir = mkdtempSync(path.join(tmpdir(), 'pocket-audio-forge-'));
    const rawOutput = path.join(tempDir, 'raw.wav');
    try {
      if (job.type === 'sfx') synthesizeSfx(job, rawOutput);
      else if (job.type === 'ambient') synthesizeAmbient(job, rawOutput);
      else if (job.type === 'physics' || job.type === 'hybrid') {
        const audio = renderPhysics(job);
        let samples = audio.samples;
        if (job.type === 'hybrid') {
          const {file,entry} = resolvedSamples.get(job.sampleId);
          const seconds = samples.length / (2 * audio.sampleRate);
          const pcm = execFileSync('sox',['-R','-v','0.8',file,'-t','raw','-e','floating-point','-b','32','-L','-c','2','-r','48000','-','trim',String(job.sampleStart??0),String(seconds)],{maxBuffer:8*1024*1024});
          if (!pcm.length || pcm.length % 8) throw new Error('Invalid decoded sample');
          const decoded = new Float32Array(pcm.length/4);
          for(let i=0;i<decoded.length;i++) decoded[i]=pcm.readFloatLE(i*4);
          // Remove discontinuities at the decoded sample boundaries, including a trim.
          const frames=Math.min(decoded.length,samples.length)/2;
          for(let i=0;i<frames;i++) {
            const fade=Math.min(1,i/24,(frames-1-i)/240);
            decoded[i*2]*=fade;decoded[i*2+1]*=fade;
          }
          samples=mixHybrid(samples,decoded,job.sampleMix,{compensateRms:job.compensateRms===true});
          console.log('Sample provenance: '+entry.id+' '+entry.license+' sha256:'+entry.sha256);
        }
        writePcm16Wav(rawOutput, samples, audio.sampleRate, audio.channels);
      } else if(job.type==='recipe'){
        const samples=Object.create(null);
        for(const l of job.recipe.layers)if(l.type==='sample'&&!Object.hasOwn(samples,l.source)){
          const {file,entry}=resolvedSamples.get(l.source);
          const pcm=execFileSync('sox',['-R',file,'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r','48000','-','trim','0','20'],{maxBuffer:4*1024*1024});
          if(!pcm.length||pcm.length%4)throw Error('Invalid sample PCM');
          const x=new Float32Array(pcm.length/4);for(let i=0;i<x.length;i++)x[i]=pcm.readFloatLE(i*4);
          samples[l.source]=x;console.log('Sample provenance: '+entry.id+' '+entry.license+' sha256:'+entry.sha256);
        }
        const a=renderRecipe(job.recipe,{samples,extensions:acousticExtensions(acoustic)});
        if(job.recipe.layers.some(l=>l.type==='acoustic')){
          // The integer master is the sum of independently quantized stems.
          const b=Buffer.alloc(44+2*a.pcm.length);
          b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(a.channels,22);b.writeUInt32LE(a.sampleRate,24);b.writeUInt32LE(a.sampleRate*a.channels*2,28);b.writeUInt16LE(a.channels*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2*a.pcm.length,40);
          for(let i=0;i<a.pcm.length;i++)b.writeInt16LE(a.pcm[i],44+2*i);
          writeFileSync(rawOutput,b);
        }else writePcm16Wav(rawOutput,a.samples,a.sampleRate,a.channels);
      } else synthesizeMusic(job, rawOutput, tempDir);
      // No-effect WAV exports of acoustic recipes preserve exact integer stem sum.
      if(job.type==='recipe'&&job.recipe.layers.some(l=>l.type==='acoustic')&&/\.wav$/i.test(output)&&Object.keys(job.post??{}).length===0)writeFileSync(output,readFileSync(rawOutput));
      else processWithSox(rawOutput, output, job);
      if (!existsSync(output) || statSync(output).size < 128) throw new Error(`Generated audio is empty: ${output}`);
      generated.add(path.relative(ROOT, output).replaceAll(path.sep, '/'));
      console.log(`Generated ${job.type}: ${path.relative(ROOT, output)}`);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  }
}

function changedApps(fromRef) {
  const output = execFileSync('git', ['diff', '--name-only', `${fromRef}..HEAD`], { encoding: 'utf8' });
  const slugs = new Set();
  for (const file of output.split(/\r?\n/)) {
    const match = /^apps\/([^/]+)\/audio-forge\//.exec(file.trim());
    if (match) slugs.add(match[1]);
  }
  return [...slugs].sort();
}

function generateApp(slug, generated) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw new Error(`Invalid app slug: ${slug}`);
  const appDir = path.join(ROOT, 'apps', slug);
  const manifestPath = path.join(appDir, 'audio-forge', 'manifest.json');
  if (!existsSync(manifestPath)) throw new Error(`Missing audio manifest: ${path.relative(ROOT, manifestPath)}`);
  generateManifest(manifestPath, appDir, generated);
}

function main() {
  if (!commandExists('sox')) throw new Error('SoX is required for Audio Forge.');
  const args = parseArgs(process.argv.slice(2));
  const generated = new Set();

  if (args.manifest) {
    const manifestPath = path.resolve(ROOT, String(args.manifest));
    const baseDir = path.resolve(ROOT, String(args.base || path.dirname(manifestPath)));
    generateManifest(manifestPath, baseDir, generated);
  } else if (args.app) {
    generateApp(String(args.app), generated);
  } else if (args['changed-from']) {
    const apps = changedApps(String(args['changed-from']));
    if (apps.length === 0) console.log('No changed Audio Forge app manifests found.');
    for (const slug of apps) generateApp(slug, generated);
  } else {
    throw new Error('Use --app <slug>, --changed-from <git-ref>, or --manifest <path> [--base <dir>].');
  }

  writeFileSync(GENERATED_LIST, [...generated].sort().join('\n') + (generated.size ? '\n' : ''));
}

main();
