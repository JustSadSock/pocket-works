import { spacing, dial, smooth, displayStones } from './ruling.js';
// Shared table models and an isolated WebGL2 material preview. Coordinates: y up, z toward the front edge.
import * as T from './three.min.js';
import { patina } from './candles.js';
import { boardTexture } from './board.js';

const names = ['Сланец', 'Ясень', 'Орех', 'Мрамор', 'Эбен', 'Вишня', 'Клён', 'Нефрит', 'Базальт'];
const styles = ['Башни', 'Камни', 'Кристаллы'];
const felt = [
  '#405052',
  '#424c42',
  '#304338',
  '#47494a',
  '#43363b',
  '#462e32',
  '#36473e',
  '#183f39',
  '#333840',
];
const pi = Math.PI,
  rad = pi / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
// Draw only the ink analytically. The base map and its relief never rescale.
// A thin strip holds all glyphs at print resolution, shared by every grid size.
function engraving(parent, top, ink, coords, n) {
  const glyphs = tex(
    canvas(19 * 96, 192, (c) => {
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '600 62px Georgia,serif';
      for (let i = 0; i < 19; i++) {
        c.fillText('ABCDEFGHJKLMNOPQRST'[i], (i + 0.5) * 96, 144);
        c.fillText(String(i + 1), (i + 0.5) * 96, 48);
      }
    }),
  );
  top.addEventListener('dispose', () => glyphs.dispose());
  const layout = new Float32Array(4);
  parent.userData.rule = (half, letters = half, opacity = 1) => {
    layout.set([half, spacing(half), letters, coords ? opacity : 0]);
  };
  parent.userData.rule((n - 1) / 2);
  return (shader) => {
    shader.uniforms.rule = { value: layout };
    shader.uniforms.dye = { value: new T.Color(ink) };
    shader.uniforms.letters = { value: glyphs };
    shader.fragmentShader =
      'uniform vec4 rule; uniform vec3 dye; uniform sampler2D letters;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      float halfGrid = rule.x, pitch = rule.y;
      vec2 cell = (vMapUv - 0.5) / pitch;
      vec2 pos = abs(cell);
      vec2 px = max(fwidth(cell), vec2(0.0001));
      float weight = min(4.0 / (2048.0 * pitch), 0.033);
      vec2 nearLine = floor(pos + 0.5);
      vec2 line = clamp((weight * 0.5 - abs(pos - nearLine)) / px + 0.5, 0.0, 1.0);
      line = min(line, weight / px) * smoothstep(vec2(0.), vec2(.58), halfGrid - nearLine);
      // Under the two outer rails the next pair of lines separates gradually.
      vec2 edge = halfGrid - pos;
      vec2 outer = clamp((weight * .775 - abs(edge)) / px + .5, 0., 1.);
      outer = min(outer, weight * 1.55 / px);
      vec2 inked = max(outer, line) * clamp((edge.yx + weight * .775) / px.yx + .5, 0., 1.);
      float mark = 1. - (1. - inked.x) * (1. - inked.y);
      float star = halfGrid - 2. - max(halfGrid - 6., 0.) / 3.;
      float dotAA = max(px.x, px.y);
      float d = length(pos);
      float anchor = (1. - smoothstep(0., .58, abs(rule.z - halfGrid)));
      float diagonal = clamp((.086 - length(pos - star)) / dotAA + .5, 0., 1.);
      float sideDot = length(vec2(max(pos.x,pos.y) - star, min(pos.x,pos.y)));
      float extra = smoothstep(4.9, 6., halfGrid) * clamp((.086 - sideDot) / dotAA + .5, 0., 1.);
      mark = max(mark, max(anchor * max(diagonal,extra), clamp((.086 - d) / dotAA + .5, 0., 1.)));
      if (rule.w > 0. && (cell.y < -halfGrid || cell.x < -halfGrid)) {
        bool horizontal = cell.y < cell.x;
        vec2 v = horizontal ? cell : cell.yx;
        float i = floor(v.x + .5);
        float font = min(49. / (2048. * pitch), .45) * (96. / 62.);
        vec2 local = (v - vec2(i, -halfGrid - .49)) / font;
        if (!horizontal) local = local.yx;
        vec2 uvText = (local + vec2(i + rule.z + .5, horizontal ? .5 : 1.5)) / vec2(19., 2.);
        vec2 pixel = px / (font * vec2(19., 2.));
        float letter = textureGrad(letters, uvText, vec2(pixel.x,0.), vec2(0.,pixel.y)).a;
        if (max(abs(local.x), abs(local.y)) < .5 && abs(i) <= rule.z)
          mark = max(mark, rule.w * letter);
      }
      // Match the soft sRGB coverage of ink applied to a painted face.
      vec3 stain = mix(sqrt(diffuseColor.rgb), sqrt(dye), mark);
      diffuseColor.rgb = stain * stain;
    `,
    );
  };
}
function lathe(profile, count = 64) {
  return new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    count,
  );
}
function mesh(parent, geometry, material, x, y, z) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(x, y, z);
  obj.castShadow = obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
export function dispose(group) {
  const resources = new Set();
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry) resources.add(o.geometry);
    for (const m of [o.material].flat())
      if (m) {
        resources.add(m);
        for (const t of [m.map, m.bumpMap, m.alphaMap]) if (t) resources.add(t);
      }
  });
  for (const item of resources) item.dispose();
  group.clear();
}
function tex(image, repeat = 1) {
  const t = new T.Texture(image);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return t;
}
const material = (color, roughness, extra = {}) => new T.MeshStandardMaterial({ color, roughness, ...extra });

// A low, warm key produces longer shadows. Cool fill keeps the dark side legible.
export function lightTable(sun, sky, opt, angle) {
  const fire = opt.mood === 2;
  const reach = fire ? 18 : 10;
  sun.position.set(reach * Math.cos(angle), fire ? 16 : 23, reach * Math.sin(angle));
  sun.color.setHex(fire ? 0xffb46a : 0xfff6ed);
  sky.color.setHex(fire ? 0xd4ddff : 0xfffaf5);
  sky.groundColor.setHex(fire ? 0xa97e67 : 0xd4dcee);
  sun.intensity = (fire ? 2.85 : 2.1) * (opt.dark ? 0.72 : 1);
  sky.intensity = (fire ? 0.96 : 1.35) * (opt.dark ? 0.77 : 1);
}
// Store the grain phase independently of draw order. Captures reorder
// the instance buffers, and a moving stone must keep its own pattern.
const dye = new T.Color();
export function seedPiece(batch, index, id) {
  const phase = (id + 1) * 0.61803398875;
  batch.setColorAt(index, dye.setRGB(phase - Math.floor(phase), 1, 1));
}
export function fillBatch(batch, poses, teeth = false) {
  let i = 0;
  for (const p of poses) {
    p.updateMatrix();
    if (batch.instanceColor && !teeth) seedPiece(batch, i, p.grain ?? i);
    if (!teeth) batch.setMatrixAt(i++, p.matrix);
    else
      for (let j = 0; j < 8; j++) {
        const local = batch.userData.crown[j];
        batch.setMatrixAt(i++, local.matrixWorld.multiplyMatrices(p.matrix, local.matrix));
      }
  }
  batch.count = i;
  if (!i) return;
  if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  batch.instanceMatrix.needsUpdate = true;
}

export function exhibit(stones, step, style, base, place, sets, contact) {
  for (const { x, y, c, lift, scale, grain } of stones) {
    const X = base.position.x + x * step,
      Z = base.position.z + y * step;
    const p = place(X, 0.89 + lift * step, Z, step * scale * (style === 0 ? 0.431 : 0.467));
    p.grain = grain;
    p.rotation.y = (grain * 1.93) % Math.PI;
    p.rotation.z = lift * (x > 0 ? 0.23 : -0.23);
    sets[c - 1].push(p);
    if (lift < 0.52) contact(X, 0.89, Z, step * 1.55 * scale * (1 - lift / 0.52));
  }
}
function instances(parent, g, m, poses, shadow = true) {
  if (!poses.length) return;
  const batch = new T.InstancedMesh(g, m, poses.length * 512);
  batch.frustumCulled = false;
  if (!shadow) parent.userData.contacts = batch;
  else {
    parent.userData.groups[parent.userData.side].push(batch);
    if (poses.length === 8) batch.userData.crown = poses;
  }
  batch.castShadow = batch.receiveShadow = shadow;
  poses.forEach((pose, i) => {
    pose.updateMatrix();
    batch.setMatrixAt(i, pose.matrix);
    if (shadow) seedPiece(batch, i, pose.grain ?? i);
  });
  parent.add(batch);
}
export function pose(x, y, z, s = 1) {
  const o = new T.Object3D();
  o.position.set(x, y, z);
  o.scale.setScalar(s);
  return o;
}
export function pieces(parent, style, stoneSets) {
  for (let i = 0; i < 2; i++) {
    parent.userData.side = i;
    const poses = stoneSets[i];
    if (!poses.length) continue;
    const color = i ? '#f1e9d9' : '#20212a';
    const m = material(color, i ? 0.78 : 0.69);
    // Broad cool bounce on charcoal keeps the silhouette visible on dark stone.
    if (!i)
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float grazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)),0.,1.);
        outgoingLight += vec3(.022,.032,.047) * grazing * grazing;
        #include <opaque_fragment>`,
        );
      };
    const rim = m.onBeforeCompile.bind(m);
    m.customProgramCacheKey = () => 'veins-' + i + '-' + style;
    m.onBeforeCompile = (shader) => {
      rim(shader);
      // Thin shell near a stone's edge scatters more light. Candle colour
      // and falloff follow the actual lit wick in camera coordinates.
      if (style === 1)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
      vec3 eyeDir=normalize(vViewPosition);
      float edgeGlow=1.-clamp(dot(eyeDir,normal),0.,1.);
      #if NUM_DIR_LIGHTS > 0
        vec3 keyDir = directionalLights[0].direction;
        float satin = pow(max(0.,dot(normal,normalize(eyeDir+keyDir))),10.);
        float reflected = pow(max(0.,dot(normal,normalize(eyeDir-keyDir*.58))),6.);
        ${
          i
            ? `float backscatter=1.-smoothstep(-.72,.44,dot(normal,directionalLights[0].direction));
        outgoingLight+=vec3(.126,.085,.047)*backscatter*(.27+.73*edgeGlow)*(.91+grain*.09);
        outgoingLight+=vec3(.028,.023,.018)*edgeGlow*edgeGlow;
        outgoingLight+=vec3(.053,.046,.042)*satin*(.84+.16*gleam);`
            : `outgoingLight *= .74;
        outgoingLight += vec3(.013,.018,.027)*reflected*edgeGlow
          + directionalLights[0].color * vec3(.013,.015,.019)*satin;`
        }
      #endif
      #if NUM_POINT_LIGHTS > 0
        vec3 wick=pointLights[0].position+vViewPosition;
        float envelope=1.-smoothstep(.0,max(.01,pointLights[0].distance),length(wick));
        vec3 ray=normalize(wick);
        float spot=pow(max(0.,dot(normal,normalize(ray+eyeDir))),27.);
        outgoingLight+=pointLights[0].color*envelope*(.016*spot+.003*max(0.,dot(normal,ray)));
      #endif
      #include <opaque_fragment>`,
        );
      shader.vertexShader =
        'varying vec3 cut;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n cut=position;');
      shader.fragmentShader =
        'varying vec3 cut;\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
     float phase=vColor.r;
     float a=phase*6.283;
     vec2 xy=mat2(cos(a),sin(a),-sin(a),cos(a))*cut.xz;
     float band=xy.y + .19*cut.y + (.28+.19*phase)*xy.x*xy.x + .025*sin(5.*xy.x+a);
     float swell=sin(band*7.+a+1.14*xy.x);
     float rib=band*(24.+phase*22.)+a+1.18*swell;
     float grain=sin(rib+.67*sin(rib*.48))*.68+sin(2.13*rib)*.32;
     grain*=(1.-smoothstep(.65,2.4,fwidth(rib)))*(.56+.44*swell);
     float gleam=sin(band*5.+a+.42*xy.x);
     float fleck=sin(73.*xy.y+22.*xy.x+phase)*sin(63.*xy.x-42.*xy.y+a);
     fleck*=1.-smoothstep(.012,.045,length(fwidth(xy)));
     diffuseColor.rgb*=vec3(1.+.023*(phase-.5),1.,1.-.024*(phase-.5))*(1.+.034*fleck);
     diffuseColor.rgb*=1.+(phase-.5)*.055+gleam*.019+grain*.036;
     diffuseColor.rgb+=vec3(.0021,.0024,.003)*(.58+.42*grain);
   `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+grain*.018+gleam*.019+fleck*.045+(phase-.5)*.06,.47,.9);
   `,
          );
    };
    if (style === 1) {
      const g = new T.SphereGeometry(1, parent.userData.dense ? 28 : 44, parent.userData.dense ? 16 : 24);
      g.scale(1, 0.49, 1);
      g.translate(0, 0.49, 0);
      instances(parent, g, m, poses);
    } else if (style === 0) {
      const g = lathe(
        [
          [0, 0],
          [0.87, 0],
          [0.96, 0.05],
          [0.98, 0.14],
          [0.94, 0.21],
          [0.79, 0.28],
          [0.68, 0.7],
          [0.71, 0.78],
          [0.88, 0.85],
          [0.89, 0.99],
          [0.82, 1.03],
          [0.59, 1.03],
          [0.56, 0.94],
          [0, 0.94],
        ],
        40,
      );
      instances(parent, g, m, poses);
      const teeth = [];
      for (const p of poses)
        for (let j = 0; j < 8; j++) {
          const a = (pi * j) / 4 + p.rotation.y,
            r = p.scale.x;
          const t = pose(
            p.position.x + 0.732 * r * Math.sin(a),
            p.position.y + r * 1.115,
            p.position.z + 0.732 * r * Math.cos(a),
            r,
          );
          t.rotation.y = a;
          teeth.push(t);
        }
      instances(parent, new T.RoundedBoxGeometry(0.35, 0.24, 0.308, 1, 0.035), m, teeth);
    } else {
      m.flatShading = true;
      m.color.set(i ? '#dceaea' : '#203346');
      m.roughness = 0.58;
      instances(
        parent,
        lathe(
          [
            [0, 0],
            [0.73, 0],
            [1, 0.31],
            [1, 0.43],
            [0.61, 0.92],
            [0.48, 0.99],
            [0, 0.99],
          ],
          9,
        ),
        m,
        poses,
      );
    }
  }
}
// Reuse CPU images across size, theme and piece changes. GPU textures
// still belong to their world and can be disposed with that world.
let weave;
function feltWeave(cloth) {
  return (weave ??= canvas(768, 768, (c) => {
    c.drawImage(cloth, 0, 0, 768, 768);
    const data = c.getImageData(0, 0, 768, 768),
      d = data.data;
    // The weave repeats every 24 threads in both directions.
    const weaveTile = Float64Array.from({ length: 24 * 24 }, (_, i) => {
      const x = i % 24,
        y = Math.floor(i / 24);
      return Math.sin(((x + y) * Math.PI) / 4) * Math.cos(((x - y) * Math.PI) / 6);
    });
    for (let i = 0; i < d.length; i += 4) {
      const nap = weaveTile[((i / 4) % 24) + 24 * (Math.floor(i / 3072) % 24)];
      d[i] = d[i + 1] = d[i + 2] = 199 + (d[i + 1] - 60) * 2.85 + nap * 13;
    }
    c.putImageData(data, 0, 0);
  }));
}

// Project the key light into table coordinates. The pool of light stays
// attached to the felt and the board when the camera moves around them.
const keyDirection = `
  vec2 across = vec2(0.);
  #if NUM_DIR_LIGHTS > 0
    vec3 dir = directionalLights[0].direction;
    across = vec2(dot(dir,viewMatrix[0].xyz), -dot(dir,viewMatrix[2].xyz));
  #endif
`;
export function build(parent, state, cloth) {
  const { n, theme, style, portrait, coords } = state;
  const light = [1, 2, 3, 6].includes(theme),
    wood = [1, 2, 4, 5, 6].includes(theme);
  const source = boardTexture(theme);
  const ink = light ? '#3b2419' : '#eee0bf';
  const grain = tex(source);
  const face = tex(
    canvas(2048, 2048, (c) => {
      c.drawImage(source, 0, 0, 2048, 2048);
      if (wood) {
        // Short, pale fibres exposed at the bevel. Leave the playing grid intact.
        for (let side = 0; side < 4; side++) {
          c.save();
          c.translate(1024, 1024);
          c.rotate((side * Math.PI) / 2);
          for (let i = 0; i < 540; i++) {
            const j = side * 540 + i,
              x = 1018 * Math.sin(53 * j);
            const y = 1019 - 31 * Math.pow(0.5 + 0.5 * Math.sin(j * 13.1), 4);
            c.fillStyle = i % 4 ? '#ffe4b11a' : '#3b190e14';
            c.fillRect(x, y, 4 + 12 * Math.sin(j * 3.71), 0.7 + (i % 3) * 0.4);
          }
          c.restore();
        }
      }
      // Rubbed edge just outside the engraving, fixed to the material.
      for (let side = 0; side < 4; side++) {
        c.save();
        c.translate(1024, 1024);
        c.rotate((side * Math.PI) / 2);
        for (let j = 0; j < 173; j++) {
          const seed = j * 113 + side * 47 + theme * 23;
          const x = 1007 * Math.sin(seed * 5.23),
            y = 1019 - 8 * Math.cos(seed) ** 4;
          const reach = 3 + Math.sin(seed * 1.4) ** 8 * (wood ? 21 : 8);
          c.strokeStyle = wood ? '#ffdfab38' : '#f4eddb28';
          c.lineWidth = 0.6 + Math.cos(seed * 1.3) ** 2 * 2;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + reach, y + 1.7 * Math.sin(seed * 5));
          c.stroke();
        }
        c.restore();
      }
      // Short handling marks across the bevel, aligned to the grain.
      // Paint them before the grid so the lettering stays perfectly legible.
      for (let edge = 0; edge < 4; edge++) {
        c.save();
        c.translate(1024, 1024);
        c.rotate((edge * Math.PI) / 2);
        for (let i = 0; i < 58; i++) {
          const v = 1543 * (i + 1) + theme * 43 + edge * 811;
          const x = 983 * Math.sin(v * 0.89),
            y = 1006 - 53 * Math.sin(v * 0.7) ** 4;
          const len = (wood ? 35 : 13) * (1.2 + Math.sin(v));
          c.lineWidth = 0.9 + Math.cos(v * 0.7) ** 2;
          c.strokeStyle = i % 3 ? '#ffe6b521' : '#2c190e1c';
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + len, y + 3 * Math.sin(v * 0.3));
          c.stroke();
        }
        c.restore();
      }
    }),
  );
  // Filter the surface relief separately from the printed grid. The
  // pores stay attached to the board through every camera angle.
  const relief = tex(
    canvas(768, 768, (c) => {
      c.drawImage(source, 0, 0, 768, 768);
      const pixels = c.getImageData(0, 0, 768, 768),
        d = pixels.data;
      let seed = 913 + theme;
      const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
      for (let y = 0; y < 768; y++) {
        let fibre = 0;
        for (let x = 0; x < 768; x++) {
          const k = (x + y * 768) * 4;
          fibre = fibre * 0.84 + rnd() * 0.48;
          const v = 130 + (d[k + 1] - 126) * 0.59 + (wood ? fibre * 23 + rnd() * 6 : rnd() * 19);
          d[k] = d[k + 1] = d[k + 2] = v;
        }
      }
      c.putImageData(pixels, 0, 0);
    }),
  );
  relief.colorSpace = T.NoColorSpace ?? '';
  const slab = material(0xb9aba1, 0.88, { map: grain, bumpMap: relief, bumpScale: wood ? 0.023 : 0.014 });
  const top = material(0xf2e9da, 0.86, { map: face, bumpMap: relief, bumpScale: wood ? 0.033 : 0.018 });
  const rule = engraving(parent, top, ink, coords, n);
  top.onBeforeCompile = (shader) => {
    rule(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      ${keyDirection}
      vec2 uvFace = vMapUv - .5;
      float towards = dot(across,uvFace);
      float rim = max(abs(uvFace.x),abs(uvFace.y));
      // Shallow roll-off along the rubbed edge, with the cooler reflected
      // light on the far side. Leave ink contrast intact.
      float wash = .47*dot(uvFace,uvFace) + .08*smoothstep(.468,.504,rim);
      outgoingLight *= vec3(1.055,1.033,1.) - wash + vec3(.83,.69,.45)*towards;
      #include <opaque_fragment>`,
    );
  };
  const edge = material(0x735e4d, 0.86, { map: grain, bumpMap: relief, bumpScale: 0.016 });
  const trim = material(wood ? 0xb08957 : 0x998e79, 0.69, { metalness: 0.28, ...patina() });
  const fabric = tex(feltWeave(cloth), 13);
  const floor = mesh(
    parent,
    new T.PlaneGeometry(120, 120),
    material(felt[theme], 0.96, { map: fabric, bumpMap: fabric, bumpScale: 0.026 }),
    0,
    0,
    0,
  );
  parent.userData.felt = floor;
  const feltCentre = (parent.userData.feltCentre = new T.Vector2());
  const lampSpot = (parent.userData.lampSpot = new T.Vector3());
  floor.material.onBeforeCompile = (shader) => {
    shader.uniforms.deskSpot = { value: lampSpot };
    shader.uniforms.centreXZ = { value: feltCentre };
    shader.fragmentShader = 'uniform vec2 centreXZ; uniform vec3 deskSpot;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
 vec2 uvTable=vMapUv-vec2(6.5);
 ${keyDirection}
 vec2 pool = uvTable - vec2(centreXZ.x,-centreXZ.y)*(13./120.) - across*.34;
 vec2 shape = vec2(.92,1.09);
 float nearBoard = length(pool*shape);
 float nearDesk = length((pool-deskSpot.xy)*shape);
 float dist = mix(nearBoard,min(nearBoard,nearDesk),deskSpot.z);
 float shade = smoothstep(.16,1.68,dist);
 // Broad variations in the direction of the brushed fibres, no animated noise.
 vec2 pile = texture2D(map,uvTable*.23 + .18).rg;
 float nap = clamp((pile.r-.57)*.31,-.058,.058);
 // Filter fibre direction with the footprint of the camera pixel.
 float thread=dot(uvTable,vec2(.92,.38))*1150.+pile.g*11.;
 nap+=.022*sin(thread)*(1.-smoothstep(.65,2.7,fwidth(thread)));
 vec3 poolTint = mix(vec3(1.36,1.255,1.14),vec3(.195,.235,.31),shade);
 outgoingLight *= poolTint * (1.+nap);
 #include <opaque_fragment>`,
    );
  };
  floor.rotation.x = -pi / 2;
  floor.castShadow = false;
  const boardX = portrait ? 0 : -2.72,
    boardZ = portrait ? -1.72 : 0;
  const base = new T.Group();
  parent.add(base);
  base.position.set(boardX, 0, boardZ);
  const box = (p, w, h, d, r, m, y) => mesh(p, new T.RoundedBoxGeometry(w, h, d, 3, r), m, 0, y, 0);
  box(base, 9.64, 0.17, 9.64, 0.07, edge, 0.085);
  box(base, 9.98, 0.17, 9.98, 0.065, slab, 0.215);
  box(base, 9.93, 0.036, 9.93, 0.014, trim, 0.309);
  box(base, 10, 0.56, 10, 0.096, [slab, slab, top, edge, slab, slab], 0.61);
  const ao = tex(
    canvas(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, '#100904e6');
      g.addColorStop(0.39, '#160c0699');
      g.addColorStop(0.59, '#180e0738');
      g.addColorStop(0.82, '#110b050d');
      g.addColorStop(1, '#0000');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
  );
  const shade = new T.MeshBasicMaterial({ map: ao, transparent: true, depthWrite: false });
  const pad = tex(
    canvas(512, 512, (c) => {
      c.shadowColor = 'black';
      c.shadowBlur = 29;
      c.fillRect(36, 36, 440, 440);
      c.shadowBlur = 13;
      c.fillRect(36, 36, 440, 440);
    }),
  );
  const footprint = mesh(
    base,
    new T.PlaneGeometry(11.4, 11.4),
    new T.MeshBasicMaterial({ map: pad, transparent: true, opacity: 0.77, depthWrite: false }),
    0,
    0.009,
    0,
  );
  footprint.rotation.x = -pi / 2;
  footprint.castShadow = footprint.receiveShadow = false;
  // Both the playing table and the material viewer reuse the same instance pools.
  Object.assign(parent.userData, { base, dense: state.live && n >= 13, cups: [], groups: [[], []] });
  // The lathe's last UV rows run from the lip to the foot. Bake the
  // recessed shadow and concentric tool marks into that part only.
  const turned = tex(
    canvas(1024, 512, (c) => {
      c.drawImage(source, 0, 0, 1024, 512);
      const depth = c.createLinearGradient(0, 0, 0, 224);
      depth.addColorStop(0, '#10090665');
      depth.addColorStop(0.58, '#1a110c40');
      depth.addColorStop(1, '#170d0800');
      c.fillStyle = depth;
      c.fillRect(0, 0, 1024, 224);
      for (let i = 2; i < 220; i += 3) {
        c.fillStyle = i % 2 ? '#ffebbb19' : '#24171418';
        c.fillRect(0, i + Math.sin(i * 0.16), 1024, 0.8);
      }
    }),
  );
  const bowlMat = material(light ? 0xab9990 : 0xe2d9ce, 0.85, {
    map: turned,
    bumpMap: turned,
    bumpScale: 0.023,
  });
  const vessel = lathe(
    [
      [0, 0],
      [0.61, 0],
      [0.68, 0.035],
      [0.7, 0.11],
      [0.77, 0.145],
      [0.96, 0.23],
      [1.13, 0.37],
      [1.25, 0.54],
      [1.31, 0.75],
      [1.32, 0.97],
      [1.305, 1.12],
      [1.275, 1.18],
      [1.22, 1.205],
      [1.17, 1.19],
      [1.14, 1.15],
      [1.14, 1.05],
      [1.15, 0.89],
      [1.11, 0.72],
      [1.04, 0.57],
      [0.91, 0.43],
      [0.72, 0.33],
      [0.49, 0.28],
      [0, 0.255],
    ],
    96,
  );
  const ring = lathe(
    [
      [1.314, 1.042],
      [1.312, 1.065],
    ],
    96,
  );
  for (let i = 0; i < 2; i++) {
    const x = portrait ? (i ? 3.35 : -3.35) : 5.55 + (i ? 1.49 : -1.49),
      z = portrait ? 5.16 : -1.81;
    const cup = new T.Group();
    parent.add(cup);
    cup.position.set(x, 0, z);
    mesh(cup, vessel, bowlMat, 0, 0, 0);
    mesh(cup, ring, trim, 0, 0, 0);
    parent.userData.cups.push(cup);
  }
  pieces(parent, style, [[pose(0, 0, 0)], [pose(0, 0, 0)]]);
  instances(parent, new T.PlaneGeometry(1, 1), shade, [pose(0, 0, 0)], false);
  if (state.live) return;
  const keys = [];
  for (let i = 0; i < 2; i++) {
    const w = portrait ? 3.46 : 4.86,
      h = portrait ? 1.18 : 1.22;
    const group = new T.Group();
    parent.add(group);
    group.position.set(portrait ? 0 : 5.55, 0, (portrait ? 4.48 : 1.03) + i * (h + 0.19));
    box(group, w, 0.135, h, 0.061, edge, 0.068);
    box(group, w - 0.06, 0.045, h - 0.035, 0.021, trim, 0.134);
    const cap = new T.Group();
    group.add(cap);
    const label = tex(
      canvas(768, 192, (c, W, H) => {
        c.drawImage(source, 0, 0, W, H);
        c.fillStyle = ink;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold ' + (portrait ? 68 : 71) + 'px Georgia,serif';
        c.fillText(i ? styles[style] : names[theme], W * 0.48, H * 0.51);
        c.font = '58px Georgia';
        c.fillText('›', W * 0.9, H * 0.49);
      }),
    );
    const faceMat = material(0xffedd9, 0.84, { map: label });
    box(cap, w - 0.04, 0.28, h - 0.025, 0.09, [slab, slab, faceMat, slab, slab, slab], 0.258);
    keys.push(cap);
  }
  return keys;
}

// Keep a real position separate from the tabletop arrangement. The two
// sets exchange only when entering or leaving the size of that match.
function samplePosition(data, state, ruling) {
  const { base, cups, groups } = data;
  const { n, position, style } = state;
  const { half, letters, opacity } = ruling;
  data.rule(half, letters, opacity);
  const step = 10 * spacing(half);
  const sets = [[], []],
    contacts = [];
  function contact(x, y, z, r) {
    const p = pose(x, y + 0.006, z, r);
    p.rotation.x = -pi / 2;
    contacts.push(p);
  }
  const real = position && (position.size - 1) / 2 === letters;
  if (real) {
    if (opacity > 0)
      position.board.forEach((c, i) => {
        if (!c) return;
        const x = base.position.x + ((i % position.size) - letters) * step;
        const z = base.position.z + (Math.floor(i / position.size) - letters) * step;
        const p = pose(x, 0.89 + (1 - opacity) * 0.28, z, step * (style === 0 ? 0.431 : 0.467) * opacity);
        p.grain = i;
        p.rotation.y = (i * 1.93) % pi;
        sets[c - 1].push(p);
        contact(x, 0.89, z, step * 1.61 * opacity);
      });
  } else {
    const stones = displayStones(ruling);
    if ((position && n === position.size) || state.leaving) {
      for (const p of stones) p.scale *= opacity;
    }
    exhibit(stones, step, style, base, pose, sets, contact);
  }
  cups.forEach((cup, i) => {
    const { x, z } = cup.position;
    contact(x, 0, z, 3.45);
    const count = real ? position.captures[i + 1] : [10, 14][i];
    const r = Math.min(step * 0.455, 0.351);
    const ringCount = Math.floor(pi / Math.asin(r / (1.08 - r)));
    const layer = ringCount + 1;
    for (let j = 0; j < Math.min(count, layer * 2); j++) {
      const a = ((j % layer) * 2 * pi) / ringCount + 0.49 * i + Math.floor(j / layer) * 0.53;
      const dist = j % layer === 0 ? 0 : 1.065 - r;
      const stone = pose(
        x + dist * Math.sin(a),
        0.268 + dist * 0.228 + Math.floor(j / layer) * r * (style === 0 ? 1.27 : 1.08),
        z + dist * Math.cos(a),
        r * (position && (state.leaving || n === position.size) ? opacity : 1),
      );
      stone.rotation.set(Math.cos(a) * 0.24, a, Math.sin(a) * 0.24);
      sets[1 - i].push(stone);
    }
  });
  groups.forEach((batches, i) => batches.forEach((batch, j) => fillBatch(batch, sets[i], j === 1)));
  fillBatch(data.contacts, contacts);
}

export async function studio(d, opt, game, fx) {
  const find = (s) => d.querySelector(s);
  const view = find('canvas'),
    status = find('p'),
    light = find('input');
  const cloth = new Image();
  cloth.src = new URL('./assets/cloth.webp', import.meta.url).href;
  const state = {
    n: game?.size || opt.size,
    position: game,
    theme: opt.theme,
    style: opt.pieces,
    coords: opt.coords,
  };
  await Promise.all([cloth, boardTexture(state.theme)].map((img) => img.decode()));
  if (!d.open) return;
  const gl = view.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) throw Error('WebGL2');
  const renderer = new T.WebGLRenderer({ canvas: view, context: gl, antialias: true });
  const scene = new T.Scene(),
    world = new T.Group(),
    camera = new T.PerspectiveCamera(26, 1, 0.5, 115);
  const sun = new T.DirectionalLight(0xfff5eb, 2.22);
  const sky = new T.HemisphereLight();
  scene.add(world, sky, sun);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.VSMShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x19231f);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 4;
  sun.shadow.blurSamples = 10;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 2, far: 50 });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00015;
  let keys = [],
    yaw = 0,
    tilt = 29,
    zoom = 1,
    frame = 0,
    pushed = -1,
    offset = 0,
    dirty = true,
    closed = false;
  let observer;
  const sample = dial(state.n);
  let transitioning = false;
  const pointers = new Map(),
    ray = new T.Raycaster();
  function render() {
    frame = 0;
    if (closed || !d.open) return;
    const w = view.clientWidth,
      h = view.clientHeight;
    if (!w || !h) return;
    const portrait = w / h < 1.18;
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (w * h)));
    if (view.width !== Math.floor(w * scale) || view.height !== Math.floor(h * scale))
      renderer.setSize(w * scale, h * scale, false);
    const rebuild = portrait !== state.portrait || dirty;
    if (rebuild) {
      state.portrait = portrait;
      dispose(world);
      keys = build(world, state, cloth);
      renderer.shadowMap.needsUpdate = true;
      dirty = false;
      status.hidden = true;
    }
    if (rebuild || transitioning) {
      const ruling = sample(state.n, opt.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches);
      samplePosition(world.userData, state, ruling);
      renderer.shadowMap.needsUpdate = true;
      transitioning = ruling.active;
      if (transitioning) draw();
      else state.leaving = false;
      find('strong').textContent = game && state.n === game.size ? 'Позиция · 3D' : 'Образец · 3D';
      find('[aria-live]').textContent = names[state.theme] + ' · ' + styles[state.style];
      for (const b of d.querySelectorAll('[data-n]'))
        b.setAttribute('aria-pressed', Number(b.dataset.n) === state.n);
    }
    const a = Number(light.value) * rad;
    lightTable(sun, sky, opt, a);
    d.style.setProperty('--fire-x', 50 + 48 * Math.cos(a - yaw * rad) + '%');
    d.style.setProperty('--fire-y', 50 + 48 * Math.sin(a - yaw * rad) + '%');
    const dist = 31,
      t = tilt * rad,
      y = yaw * rad;
    camera.position.set(
      -dist * Math.sin(t) * Math.sin(y),
      0.54 + dist * Math.cos(t),
      dist * Math.sin(t) * Math.cos(y),
    );
    camera.up.set(Math.sin(y), 0, -Math.cos(y));
    camera.lookAt(0, 0.54, 0);
    camera.aspect = w / h;
    camera.updateMatrixWorld();
    // Fit the complete set, including the near lip, before applying the user's zoom.
    const point = new T.Vector3();
    let extent = 0;
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        for (const height of [0, 1.25]) {
          point
            .set(x * (portrait ? 5 : 8.53), height, z * (portrait ? 6.74 : 5))
            .applyMatrix4(camera.matrixWorldInverse);
          extent = Math.max(
            extent,
            Math.max(Math.abs(point.x) / camera.aspect, Math.abs(point.y)) / -point.z,
          );
        }
    camera.fov = (Math.atan((extent * 1.038) / zoom) * 360) / pi;
    camera.updateProjectionMatrix();
    const target = pushed < 0 ? 0 : -0.115;
    offset = opt.motion ? offset + (target - offset) * 0.54 : target;
    if (Math.abs(offset - target) < 0.005) offset = target;
    if (offset !== 0 || keys.some((k) => k.position.y)) renderer.shadowMap.needsUpdate = true;
    keys.forEach((k, i) => (k.position.y = pushed === i || (pushed < 0 && k.position.y < 0) ? offset : 0));
    renderer.render(scene, camera);
    if (offset !== target) draw();
  }
  function draw() {
    if (!frame && !closed) frame = requestAnimationFrame(render);
  }
  function reset() {
    yaw = 0;
    tilt = 29;
    zoom = 1;
    draw();
  }
  function pick(e) {
    const r = view.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(((e.clientX - r.left) * 2) / r.width - 1, 1 - ((e.clientY - r.top) * 2) / r.height),
      camera,
    );
    return keys.findIndex((k) => ray.intersectObject(k, true).length > 0);
  }
  let origin, span, direction;
  function distance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  view.onpointerdown = (e) => {
    view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    if (pointers.size === 1) {
      origin = e;
      direction = e.clientY < view.getBoundingClientRect().top + view.clientHeight * 0.5 ? -1 : 1;
      pushed = pick(e);
    } else {
      span = distance();
      pushed = -1;
    }
    draw();
  };
  view.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    pointers.set(e.pointerId, e);
    if (pointers.size > 1) {
      const v = distance();
      zoom = clamp((zoom * v) / Math.max(1, span), 0.8, 2.4);
      span = v;
    } else {
      if (Math.hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) < 5 && pushed >= 0) return;
      yaw += direction * (e.clientX - prev.clientX) * 0.27;
      tilt = clamp(tilt - (e.clientY - prev.clientY) * 0.24, 0, 66);
    }
    pushed = -1;
    draw();
  };
  async function choose(i) {
    const next = (state.theme + 1) % names.length;
    if (!i) {
      try {
        await boardTexture(next).decode();
      } catch {
        status.hidden = false;
        status.textContent = 'Материал недоступен';
        return;
      }
      state.theme = next;
    } else state.style = (state.style + 1) % styles.length;
    if (closed) return;
    fx(state.style);
    dirty = true;
    draw();
  }
  view.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    if (pushed >= 0 && pick(e) === pushed) choose(pushed);
    pushed = -1;
    draw();
  };
  view.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    pushed = -1;
    draw();
  };
  view.onwheel = (e) => {
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.8, 2.4);
    draw();
  };
  view.onkeydown = (e) => {
    if (e.key === 'ArrowLeft') yaw -= 6;
    else if (e.key === 'ArrowRight') yaw += 6;
    else if (e.key === 'ArrowUp') tilt = clamp(tilt + 4, 0, 66);
    else if (e.key === 'ArrowDown') tilt = clamp(tilt - 4, 0, 66);
    else if (e.key === 'Home') reset();
    else return;
    e.preventDefault();
    draw();
  };
  light.value = opt.sun;
  light.oninput = () => {
    renderer.shadowMap.needsUpdate = true;
    draw();
  };
  find('.homeView').onclick = reset;
  for (const b of d.querySelectorAll('[data-n]'))
    b.onclick = () => {
      if (state.n === Number(b.dataset.n)) return;
      state.leaving ||= state.n === game?.size;
      state.n = Number(b.dataset.n);
      transitioning = true;
      draw();
    };
  for (const b of d.querySelectorAll('[data-key]')) b.onclick = () => choose(Number(b.dataset.key));
  const oldText = window.render_game_to_text;
  window.render_game_to_text = () =>
    JSON.stringify({
      screen: '3D',
      ...state,
      position: state.n === game?.size ? 'match' : 'sample',
      yaw,
      tilt,
      zoom,
      light: light.value,
    });
  d.addEventListener(
    'close',
    () => {
      closed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      dispose(world);
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      window.render_game_to_text = oldText;
    },
    { once: true },
  );
  view.addEventListener('webglcontextlost', () => {
    if (!closed) {
      d.querySelectorAll('.homeView,[data-n],input,[data-key]').forEach((el) => (el.disabled = true));
      status.hidden = false;
      status.textContent = 'Графика приостановлена. Откройте 3D-стол ещё раз.';
      closed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
    }
  });
  observer = new ResizeObserver(draw);
  render();
  observer.observe(view);
}
