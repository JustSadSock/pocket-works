import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {planMicro,composeGround,PythonRandom} from './v69-micro.mjs';
const {scene,cases,rng}=JSON.parse(await readFile(new URL('./v69-fixtures.json',import.meta.url)));
const sha=a=>createHash('sha256').update(a).digest('hex');
for(const v of rng){const r=new PythonRandom(v.seed);assert.deepEqual(Array.from({length:8},()=>r.random()),v.random);assert.deepEqual(Array.from({length:20},()=>r.randint(2,4)),v.ints)}
let commands=0,exactPixels=0,shapes=0;
for(const c of cases){const cmd=planMicro(scene,c.grid);assert.equal(cmd.length,c.commands,c.name);assert.equal(sha(JSON.stringify(cmd)),c.commandSHA,c.name);commands+=cmd.length;shapes+=c.shapes;const [l,t,r,b]=c.grid.roi,n=(r-l)*(b-t),rgb=Uint8Array.from({length:n*3},(_,i)=>(i*13+71)%256),shadow=Uint8Array.from({length:n*4},(_,i)=>(i*7+19)%256);if(c.shapes){assert.throws(()=>composeGround(rgb,shadow,c.grid,cmd),/Unqualified primitive/);continue}assert.equal(sha(composeGround(rgb,shadow,c.grid,cmd)),c.syntheticRGBSHA,c.name);exactPixels+=n;}
console.log('V69 PASS: '+JSON.stringify({commands,exactPixels,unsupportedShapes:shapes,randomSeeds:rng.length}));
