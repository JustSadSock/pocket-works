// The camera and the DOM share the original tabletop projection. World units
// are tenths of the board width, with the top of the board at y = .89.
import * as T from './three.min.js';
import { build, dispose, pose, lightTable } from './studio.js';
import { boardTexture } from './board.js';
import { liveCups } from './bowls.js';
const rad = Math.PI / 180;
const cloth = new Image();
cloth.src = new URL('./assets/cloth.webp', import.meta.url).href;

function fillBatch(batch, poses, teeth = false) {
  let i = 0;
  for (const p of poses) {
    p.updateMatrix();
    if (!teeth) batch.setMatrixAt(i++, p.matrix);
    else
      for (let j = 0; j < 8; j++) {
        const local = batch.userData.crown[j];
        batch.setMatrixAt(i++, local.matrixWorld.multiplyMatrices(p.matrix, local.matrix));
      }
  }
  batch.count = i;
  batch.instanceMatrix.needsUpdate = true;
}
function positionTable(world, g, opt, ghost, showScore, progress, previous, layout) {
  const { groups, contacts, cups, base } = world.userData;
  const n = g.size,
    step = 10 / (n - 1 + (n >= 13 ? 2.14 : 2.22));
  const radius = step * (opt.pieces === 0 ? 0.431 : 0.467);
  const x = (i) => base.position.x + (i - (n - 1) / 2) * step,
    z = (i) => base.position.z + (i - (n - 1) / 2) * step;
  const sets = [[], []],
    shades = [];
  const tower = opt.pieces === 0 ? opt.towerHeight : 1;
  function contact(X, Y, Z, r) {
    const o = pose(X, Y + 0.006, Z, r);
    o.rotation.x = -Math.PI / 2;
    shades.push(o);
  }
  const held = opt.liberties;
  positionPins(world, held, x, z, step, contact);
  g.board.forEach((v, i) => {
    if (opt.returning?.has(i)) return;
    const color = v || previous?.[i];
    if (!color) return;
    const a = i % n,
      b = Math.floor(i / n);
    const last = !previous && !ghost && !showScore && g.lastMove?.x === a && g.lastMove?.y === b;
    const lift = last ? Math.max(0, 1 - progress * 2.9) ** 2 : 0;
    const bounce = last ? Math.sin(Math.PI * Math.min(1, Math.max(0, (progress - 0.34) * 3.7))) : 0;
    const factor =
      showScore && g.dead.includes(i)
        ? 0.55
        : previous && v !== previous[i]
          ? v
            ? 1 - (1 - progress) ** 3
            : (1 - progress) ** 2
          : 1;
    if (factor < 0.001) return;
    const p = pose(x(a), 0.89 + step * (lift * 0.44 + bounce * 0.032), z(b), radius * factor);
    if (held?.stones.some((s) => s.x === a && s.y === b)) p.position.y += step * 0.075 * held.depth;
    p.rotation.y = (i * 1.93) % Math.PI;
    p.scale.y *= tower * (1 - 0.074 * bounce);
    if (last && progress > 0.34 && progress < 1) {
      const u = (progress - 0.34) / 0.66,
        a = i * 2.4 + color;
      const lean = (opt.pieces === 0 ? 0.055 : 0.105) * Math.sin(u * 10) * (1 - u) ** 3;
      p.rotation.x = lean * Math.cos(a);
      p.rotation.z = lean * Math.sin(a);
      p.position.y += Math.abs(lean) * radius * (opt.pieces === 0 ? 0.7 : 0.18);
      p.position.x += lean * step * 0.29 * Math.sin(a);
      p.position.z -= lean * step * 0.29 * Math.cos(a);
    }
    sets[color - 1].push(p);
    contact(x(a), 0.89, z(b), step * 1.61 * factor);
  });
  if (ghost && !g.board[ghost.x + n * ghost.y]) {
    const t = progress * progress * (3 - 2 * progress),
      from = ghost.from || { x: n * 0.54, y: n + 0.4 };
    const X = from.x + (ghost.x - from.x) * t,
      Y = from.y + (ghost.y - from.y) * t;
    const arc =
      Math.sin(Math.PI * progress) * Math.min(1.9, Math.hypot(ghost.x - from.x, ghost.y - from.y) * 0.41);
    const p = pose(x(X), 0.89 + step * (0.085 + arc), z(Y), radius);
    p.scale.y *= tower;
    sets[g.turn - 1].push(p);
    contact(x(X), 0.89, z(Y), step * 1.56);
    if (layout.snapshot) layout.snapshot.target = { x: X, y: Y };
  }
  marks(world, x, z, step, ghost || (!showScore && !opt.review && g.lastMove), opt.theme, !!ghost);
  const live = opt.tabletop ? liveCups() : [];
  for (const [i, cup] of cups.entries()) {
    const loc = layout.bowls?.[i];
    cup.visible = !!loc;
    if (!loc) continue;
    const { cx, cz, r } = loc;
    cup.position.set(cx, 0, cz);
    cup.scale.setScalar(r / 1.32);
    contact(cx, 0, cz, r * 2.62);
    function resting(p) {
      const body = pose(cx + p.x * r, (0.2 + Math.max(0, p.z - 0.109)) * r, cz + p.y * r, 0.218 * r);
      body.rotation.y = p.angle * 0.35;
      body.rotation.z = 0.024 * Math.sin(p.angle) * p.spin;
      body.scale.y *= opt.pieces === 0 ? 0.8 : 1;
      return body;
    }
    for (const p of live[i]?.pile || []) sets[1 - i].push(resting(p));
    for (const f of live[i]?.flights || []) {
      const q = resting(f.body),
        t = f.phase || 0,
        k = t * t * (3 - 2 * t);
      const p = pose(x(f.pos.x), 0.89, z(f.pos.y), radius);
      p.position.lerp(q.position, k);
      p.scale.lerp(q.scale, k);
      const arc = 4 * t * (1 - t),
        bend = (f.variation - 0.5) * arc;
      p.position.y += arc * (1.56 + f.variation * 0.97);
      p.position.z += bend * 0.85;
      p.position.x += bend * 0.36 * (i ? 1 : -1);
      p.rotation.y = k * q.rotation.y + arc * f.body.spin * 0.18;
      p.rotation.x = bend * 0.85;
      p.rotation.z = k * q.rotation.z + arc * 0.26 * Math.sin(t * 5);
      sets[1 - i].push(p);
    }
  }
  groups.forEach((batches, i) => batches.forEach((batch, j) => fillBatch(batch, sets[i], j === 1)));
  fillBatch(contacts, shades);
}
export async function liveTable(lost) {
  await cloth.decode();
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) throw Error('WebGL 2');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  const scene = new T.Scene(),
    world = new T.Group(),
    camera = new T.PerspectiveCamera(26, 1, 0.5, 220);
  const sun = new T.DirectionalLight(0xfff5eb, 2.22);
  const sky = new T.HemisphereLight(0xfff8f0, 0xd4dcee, 1.29);
  scene.add(world, sky, sun);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.VSMShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 4;
  sun.shadow.blurSamples = 10;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 58 });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00015;
  let key,
    shadowKey,
    lastFrame,
    closed = false;
  canvas.id = 'scene3d';
  canvas.setAttribute('aria-hidden', 'true');
  document.querySelector('#felt').append(canvas);
  canvas.addEventListener('webglcontextlost', () => {
    if (!closed) lost(new Error('WebGL context lost'));
  });
  return {
    canvas,
    close() {
      closed = true;
      canvas.remove();
      dispose(world);
      sun.shadow.dispose();
      renderer.dispose();
      if (!gl.isContextLost()) renderer.forceContextLoss();
    },
    render(el, g, opt, ghost, showScore, progress, previous) {
      const rect = el.getBoundingClientRect(),
        cam = el.view;
      if (!boardTexture(opt.theme).naturalWidth || !rect.width || !cam.side) return false;
      const W = innerWidth,
        H = innerHeight,
        unit = cam.side / 10;
      const ratio = Math.min(2, Math.max(devicePixelRatio, 1), Math.sqrt(3000000 / (W * H)));
      if (canvas.width !== Math.floor(W * ratio) || canvas.height !== Math.floor(H * ratio))
        renderer.setSize(W * ratio, H * ratio, false);
      const layout = { snapshot: el.snapshot, bowls: opt.tabletop ? el.cupLayout : null };
      const id = [g.size, opt.theme, opt.pieces, opt.coords].join('/');
      if (id !== key) {
        dispose(world);
        world.userData = {};
        build(
          world,
          { n: g.size, theme: opt.theme, style: opt.pieces, coords: opt.coords, live: true },
          cloth,
        );
        key = id;
        shadowKey = null;
      }
      const base = world.userData.base;
      base.position.set(
        ((opt.layout?.offsetX || 0) * rect.width) / unit,
        0,
        ((opt.layout?.offsetY || 0) * rect.width) / unit,
      );
      positionTable(world, g, opt, ghost, showScore, progress, previous, layout);
      const timer = opt.tabletop ? el.clockLayout : null;
      const reading = positionClock(world, timer, opt);
      const a = opt.yaw * rad,
        t = opt.pitch * rad;
      const f = cam.focal / unit,
        distance = f + Math.sin(t) * (opt.tabletop ? 5 : rect.width / (2 * unit));
      const theta = (opt.sun - opt.yaw) * rad;
      lightTable(sun, sky, opt, theta);
      const target = new T.Vector3(0, 0.89, 0);
      camera.position.set(
        distance * Math.sin(t) * Math.sin(a),
        0.89 + distance * Math.cos(t),
        distance * Math.sin(t) * Math.cos(a),
      );
      camera.up.set(-Math.sin(a), 0, -Math.cos(a));
      camera.lookAt(target);
      camera.fov = (Math.atan(H / (2 * cam.focal)) * 360) / Math.PI;
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] = 1 - (2 * (rect.x + rect.width / 2)) / W;
      camera.projectionMatrix.elements[9] = (2 * (rect.y + cam.cy)) / H - 1;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.updateMatrixWorld();
      const keysMoved = projectKeys(world, camera, el, opt, W, H);
      const stamp = [
        id,
        world.userData.keySignature,
        theta,
        opt.mood,
        base.position.x,
        base.position.z,
        g.board.join(''),
        showScore && g.dead,
        ghost?.x,
        ghost?.y,
        progress,
        JSON.stringify(layout.bowls),
        JSON.stringify(timer),
        opt.liberties?.stones[0].x,
        opt.liberties?.stones[0].y,
        opt.liberties?.depth,
        timer && g.turn,
      ].join('|');
      const moving = opt.tabletop && liveCups().some((c) => c.flights.length || c.until >= performance.now());
      const frame = [
        stamp,
        reading,
        W,
        H,
        ratio,
        rect.x,
        rect.y,
        rect.width,
        cam.side,
        opt.yaw,
        opt.pitch,
        opt.dark,
        opt.review?.actual?.x,
        opt.review?.actual?.y,
        !!opt.review,
        showScore,
        g.lastMove?.x,
        g.lastMove?.y,
        world.userData.keyGroup.children.map((k) => k.material.emissive.getHex() + ':' + k.scale.y),
        liveCups().map((c) => c.pile.length),
      ].join('/');
      if (!moving && !ghost?.drag && !keysMoved && lastFrame === frame) return canvas;
      renderer.shadowMap.needsUpdate = keysMoved || stamp !== shadowKey || moving || lastFrame === null;
      lastFrame = moving ? null : frame;
      shadowKey = stamp;
      renderer.render(scene, camera);
      return canvas;
    },
  };
}

// Render the key bodies under the native labels. Fit each cap against
// the same camera ray as its accessible hit target.
function projectKeys(world, camera, el, opt, W, H) {
  const data = world.userData;
  const panel = opt.layout
    ? document.getElementById('tray')
    : opt.tabletop
      ? el.parentElement.querySelector('.controls')
      : null;
  const keys = panel ? [...panel.querySelectorAll('button')] : [];
  const density = 10 / (el.view.side / (el.keyFit || 1));
  const signature =
    keys.map((b) => [b.offsetWidth, b.offsetHeight, b.disabled, b.classList.contains('primary')]).join('|') +
    ':' +
    density;
  if (signature !== data.keySignature) {
    if (data.keyGroup) {
      dispose(data.keyGroup);
      world.remove(data.keyGroup);
    }
    const group = (data.keyGroup = new T.Group());
    world.add(group);
    data.keySignature = signature;
    const texture = new T.Texture(boardTexture(opt.theme));
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    const light = [1, 2, 3, 6].includes(opt.theme);
    keys.forEach((b, i) => {
      const primary = b.classList.contains('primary') || (!!opt.layout && !i);
      const h = density * b.offsetHeight,
        depth = Math.min(0.4, h * 0.265);
      const main = primary && ![1, 3, 6].includes(opt.theme);
      const color = main ? 0xfff6e7 : primary ? 0x634d39 : light ? 0x997d6c : 0xe2ded8;
      let finish = texture;
      if (primary) {
        const skin = document.createElement('canvas');
        skin.width = 768;
        skin.height = 192;
        const c = skin.getContext('2d');
        c.fillStyle = main ? '#ead4b4' : '#b8a188';
        c.fillRect(0, 0, 768, 192);
        c.globalAlpha = 0.32;
        c.drawImage(boardTexture([0, 3, 7, 8].includes(opt.theme) ? opt.theme : 1), 0, 0, 768, 192);
        c.globalAlpha = 0.5;
        c.lineWidth = 2;
        c.strokeStyle = main ? '#8a6643' : '#efe4cb';
        c.beginPath();
        c.roundRect(15, 14, 738, 164, 12);
        c.stroke();
        finish = new T.CanvasTexture(skin);
        finish.colorSpace = T.SRGBColorSpace;
        finish.anisotropy = 4;
      }
      const m = new T.MeshStandardMaterial({ color, map: finish, roughness: 0.83 });
      if (b.disabled) m.color.multiplyScalar(0.65);
      const cap = new T.Mesh(
        new T.RoundedBoxGeometry(density * b.offsetWidth, depth, h, 3, Math.min(h * 0.14, depth * 0.38)),
        m,
      );
      cap.userData.depth = depth;
      cap.castShadow = cap.receiveShadow = true;
      group.add(cap);
    });
  }
  const ray = new T.Vector3();
  let changed = false;
  keys.forEach((b, i) => {
    const cap = data.keyGroup.children[i],
      depth = cap.userData.depth;
    const down = b.matches(':active:enabled'),
      hover = b.matches(':hover:enabled');
    const target = down ? 0.38 : 1,
      now = performance.now();
    const dt = Math.min(30, now - (cap.userData.time ?? now - 16));
    cap.userData.time = now;
    const diff = (cap.scale.y - target) * Math.exp(-dt / (down ? 24 : 43));
    const elevation = opt.ease && Math.abs(diff) > 0.009 ? target + diff : target;
    if (elevation !== target) opt.redraw();
    if (cap.scale.y !== elevation) changed = true;
    cap.scale.y = elevation;
    cap.material.emissive.setHex(hover && !down ? 0x13100b : 0);
    const r = b.getBoundingClientRect();
    ray
      .set(((r.x + r.width / 2) * 2) / W - 1, 1 - ((r.y + r.height / 2) * 2) / H, 0.5)
      .unproject(camera)
      .sub(camera.position);
    const top = depth * elevation;
    const length = (top - camera.position.y) / ray.y;
    cap.position.copy(camera.position).addScaledVector(ray, length);
    cap.position.y = top / 2;
    cap.scale.x = 1 - 0.045 * (1 - elevation);
    cap.scale.z = 1 - 0.085 * (1 - elevation);
  });
  return changed;
}
function marks(world, x, z, step, m, theme, selection) {
  const data = world.userData;
  if (!data.marks) {
    const group = (data.marks = new T.Group());
    world.add(group);
    const mat = new T.MeshBasicMaterial();
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        for (const side of [0, 1]) {
          const bar = new T.Mesh(new T.BoxGeometry(side ? 0.16 : 0.045, 0.006, side ? 0.045 : 0.16), mat);
          bar.position.set(a * (side ? 0.404 : 0.459), 0, b * (side ? 0.459 : 0.404));
          group.add(bar);
        }
  }
  const group = data.marks;
  group.visible = !!m && !m.pass;
  if (!group.visible) return;
  group.position.set(x(m.x), 0.9, z(m.y));
  group.scale.setScalar(step);
  const dark = [0, 4, 5, 7, 8].includes(theme);
  group.children[0].material.color.set(selection ? (dark ? 0xffebad : 0x11332e) : dark ? 0xbffce6 : 0x761e1a);
}

// Lentil-shaped counters share the stones' coordinates, contact shadows and light.
function positionPins(world, group, x, z, step, contact) {
  let batch = world.userData.pins;
  if (!group) {
    if (batch) batch.visible = false;
    return;
  }
  if (!batch) {
    const shape = [
      [0, 0],
      [0.78, 0],
      [0.97, 0.13],
      [1, 0.25],
      [0.97, 0.33],
      [0.86, 0.4],
      [0.78, 0.38],
      [0.73, 0.43],
      [0.6, 0.61],
      [0.34, 0.74],
      [0, 0.78],
    ];
    batch = new T.InstancedMesh(
      new T.LatheGeometry(
        shape.map((p) => new T.Vector2(...p)),
        36,
      ),
      new T.MeshStandardMaterial({ roughness: 0.39, metalness: 0.32 }),
      361,
    );
    batch.receiveShadow = batch.castShadow = true;
    batch.frustumCulled = false;
    world.add(batch);
    world.userData.pins = batch;
  }
  batch.visible = true;
  const r = step * 0.161 * group.depth;
  batch.material.color.setHex(group.liberties.length === 1 ? 0xcd7041 : 0xe3b771);
  fillBatch(
    batch,
    group.liberties.map((p) => {
      contact(x(p.x), 0.89, z(p.y), r * 3.6);
      return pose(x(p.x), 0.894, z(p.y), r);
    }),
  );
}

function clockModel(world, theme) {
  const body = new T.Group();
  world.add(body);
  const texture = new T.Texture(boardTexture(theme));
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  const casing = new T.MeshStandardMaterial({ map: texture, roughness: 0.76, color: 0xd9cec0 });
  const foot = new T.MeshStandardMaterial({ color: 0x201d18, roughness: 0.7 });
  const brass = new T.MeshStandardMaterial({ color: 0xc7a068, roughness: 0.45, metalness: 0.38 });
  function part(x, y, z, w, h, d, r, m) {
    const piece = new T.Mesh(new T.RoundedBoxGeometry(w, h, d, 4, r), m);
    piece.position.set(x, y, z);
    piece.receiveShadow = piece.castShadow = true;
    body.add(piece);
    return piece;
  }
  part(0, 0.05, 0, 3.88, 0.1, 1.06, 0.045, foot);
  part(0, 0.21, 0, 4, 0.336, 1.13, 0.09, casing);
  const displays = [-1, 1].map((sign, i) => {
    const x = sign * 0.94;
    const swatch = new T.MeshStandardMaterial({ color: i ? 0xeee2c8 : 0x292927, roughness: 0.6 });
    part(x, 0.38, -0.405, 0.83, 0.04, 0.205, 0.02, brass);
    const key = part(x, 0.44, -0.405, 0.76, 0.14, 0.168, 0.035, swatch);
    part(x, 0.38, 0.082, 1.807, 0.05, 0.723, 0.024, brass);
    part(x, 0.406, 0.082, 1.765, 0.032, 0.683, 0.015, foot);
    const face = document.createElement('canvas');
    face.width = 720;
    face.height = 260;
    const map = new T.CanvasTexture(face);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const panel = new T.Mesh(new T.PlaneGeometry(1.716, 0.625), new T.MeshBasicMaterial({ map }));
    panel.rotation.x = -Math.PI / 2;
    panel.position.set(x, 0.424, 0.082);
    body.add(panel);
    const lamp = part(x, 0.394, 0.491, 0.44, 0.026, 0.044, 0.012, brass.clone());
    return { key, map, lamp };
  });
  return { body, displays };
}
function positionClock(world, loc, opt) {
  const data = world.userData;
  if (!loc) {
    if (data.timepiece) data.timepiece.body.visible = false;
    return '';
  }
  const { body, displays } = (data.timepiece ??= clockModel(world, opt.theme));
  body.visible = true;
  body.position.set(loc.x, 0, loc.z);
  body.scale.setScalar(loc.width / 4);
  const flip = Math.cos(opt.yaw * rad) < 0;
  return displays
    .map((display, i) => {
      const el = document.getElementById('clock' + (i + 1)),
        text = el.textContent;
      const active = el.parentElement.classList.contains('ticking'),
        warning = el.classList.contains('urgent');
      const id = [text, active, warning, flip].join();
      if (id === display.id) return id;
      display.id = id;
      display.key.position.y = active ? 0.498 : 0.369;
      display.lamp.material.emissive.setHex(active ? (warning ? 0xe43c0b : 0xeab260) : 0);
      display.lamp.material.color.setHex(active ? 0xbb8c4a : 0x443625);
      const c = display.map.image.getContext('2d');
      c.save();
      c.translate(360, 130);
      if (flip) c.rotate(Math.PI);
      const base = c.createLinearGradient(0, -130, 0, 130);
      base.addColorStop(0, i ? '#c8b697' : '#100f0e');
      base.addColorStop(0.22, i ? '#f3e8ce' : '#242525');
      base.addColorStop(1, i ? '#dfcfaf' : '#171817');
      c.fillStyle = base;
      c.fillRect(-360, -130, 720, 260);
      c.fillStyle = i ? '#574732' : '#debc8b';
      for (let j = -15; j <= 15; j++) c.fillRect(j * 21 - 1, -130, 3, j % 5 ? 12 : 26);
      c.fillStyle = warning ? (i ? '#9d3219' : '#ff9263') : i ? '#221f1a' : '#ffefd4';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '600 178px Georgia, serif';
      c.fillText(text.replace(' с', ''), 0, 15, 640);
      c.restore();
      display.map.needsUpdate = true;
      return id;
    })
    .join('|');
}
