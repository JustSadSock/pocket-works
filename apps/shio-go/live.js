import { spacing } from './ruling.js';
import { instrument } from './instrument.js';
import { rememberTable, beginTable, openingFrame, clearStones, arrive, trackTable } from './opening.js';
import { mountDesk } from './furniture.js';
import { mountLedger } from './ledger.js';
import { eye, neutralBox } from './desk.js';
import { positionPlaque } from './scoreboard.js';
import { carvedKey, legend, hovering } from './keys.js';
// The camera and the DOM share the original tabletop projection. World units
// are tenths of the board width, with the top of the board at y = .89.
import * as T from './three.min.js';
import { build, dispose, pose, exhibit, fillBatch, lightTable } from './studio.js';
import { burn, positionClock } from './candles.js';
import {
  boardTexture,
  brushCorners,
  markScale,
  inkMark,
  inkPose,
  landing,
  reach,
  withdraw,
} from './board.js';
import { liveCups } from './bowls.js';
const rad = Math.PI / 180;
const cloth = new Image();
cloth.src = new URL('./assets/cloth.webp', import.meta.url).href;

function positionTable(world, g, opt, ghost, showScore, progress, previous, layout) {
  const { groups, contacts, cups, base } = world.userData;
  // The opening borrows the lobby poses while the match draws. Distinct
  // pools keep those coordinates immutable, and avoid building a pair
  // of Object3Ds per occupied point on each frame of a camera gesture.
  const pool = (world.userData[opt.layout ? 'menuObjects' : 'matchObjects'] ??= []);
  let used = 0;
  function place(x, y, z, r = 1) {
    const p = (pool[used++] ??= pose(0, 0, 0));
    p.position.set(x, y, z);
    p.rotation.set(0, 0, 0, 'XYZ');
    p.scale.setScalar(r);
    p.grain = undefined;
    return p;
  }
  const n = g.size,
    step = 10 / (n - 1 + (n >= 13 ? 2.14 : 2.22));
  const radius = step * (opt.pieces === 0 ? 0.431 : 0.467);
  const x = (i) => base.position.x + (i - (n - 1) / 2) * step,
    z = (i) => base.position.z + (i - (n - 1) / 2) * step;
  const sets = [[], []],
    shades = [];
  const tower = opt.pieces === 0 ? opt.towerHeight : 1;
  function contact(X, Y, Z, r) {
    const o = place(X, Y + 0.006, Z, r);
    o.rotation.x = -Math.PI / 2;
    shades.push(o);
  }
  if (layout.arrival) clearStones(layout.arrival, sets, step, contact);
  counters(world, opt.markers, g, opt, x, z, step, contact);
  const held = opt.liberties;
  positionPins(world, held, x, z, step, opt.theme);
  if (g.display) exhibit(g.display, 10 * spacing(g.ruling.half), opt.pieces, base, place, sets, contact);
  g.board.forEach((v, i) => {
    if (opt.returning?.has(i)) return;
    const color = v || previous?.[i];
    if (!color) return;
    const a = i % n,
      b = Math.floor(i / n);
    if (opt.takeBack && previous && !v) {
      const q = withdraw(n, i, color, opt.seat, progress);
      if (q.scale > 0.001) {
        const p = place(x(q.x), 0.89 + step * q.lift, z(q.y), radius * q.scale);
        p.grain = i;
        p.rotation.y = (i * 1.93) % Math.PI;
        p.rotation.x = (color === 1 ? -1 : 1) * 0.22 * Math.sin(Math.PI * progress);
        p.scale.y *= tower;
        sets[color - 1].push(p);
        if (q.lift < 0.42) contact(p.position.x, 0.89, p.position.z, step * 1.55 * (1 - q.lift / 0.42));
      }
      return;
    }
    const last = !previous && !ghost && !showScore && g.lastMove?.x === a && g.lastMove?.y === b;
    const travel = last && opt.reaching && progress < 1 ? landing(n, g.lastMove, opt, progress) : null;
    const lift = travel?.lift ?? (last ? Math.max(0, 1 - progress * 2.9) ** 2 * 0.13 : 0);
    const bounce = last
      ? Math.sin(Math.PI * (travel?.settle ?? Math.min(1, Math.max(0, (progress - 0.34) * 3.7))))
      : 0;
    const factor = opt.markers?.removed[i]
      ? 1 - 0.45 * opt.markers.removed[i]
      : previous && v !== previous[i]
        ? v
          ? 1 - (1 - progress) ** 3
          : (1 - progress) ** 2
        : 1;
    if (factor < 0.001) return;
    const p = place(
      x(travel?.x ?? a),
      0.89 + step * (lift + bounce * 0.026),
      z(travel?.y ?? b),
      radius * factor,
    );
    if (held?.stones.some((s) => s.x === a && s.y === b)) p.position.y += step * 0.075 * held.depth;
    if (layout.arrival && !last) {
      const k = Math.min(1, Math.max(0, (layout.arrival.t - 0.59 - (i % 7) * 0.016) / 0.23));
      if (k === 0) return;
      p.position.y += step * 2.6 * (1 - k) ** 2;
      p.scale.multiplyScalar(1 - (1 - k) ** 4);
    }
    p.grain = i;
    p.rotation.y = (i * 1.93) % Math.PI;
    p.scale.y *= tower * (1 - 0.074 * bounce);
    if (opt.pieces === 1) {
      const angle = i * 2.39996;
      p.scale.x *= 1 + 0.009 * Math.cos(angle);
      p.scale.z *= 1 - 0.008 * Math.cos(angle);
      p.scale.y *= 1 + 0.035 * Math.sin(angle);
    }
    if (travel)
      p.rotation.z = (color === 1 ? 1 : -1) * 0.19 * Math.sin(Math.min(1, progress / 0.64) * Math.PI);
    if (last && progress > (travel ? 0.64 : 0.34) && progress < 1) {
      const u = travel?.settle ?? (progress - 0.34) / 0.66,
        a = i * 2.4 + color;
      const lean =
        (opt.pieces === 0 ? 0.045 : 0.115) * Math.sin(u * (12 + 0.8 * Math.sin(a))) * (1 - u) ** 2.2;
      p.rotation.x = lean * Math.cos(a);
      p.rotation.z = lean * Math.sin(a);
      p.position.y += Math.abs(lean) * radius * (opt.pieces === 0 ? 0.7 : 0.18);
      p.position.x += lean * step * 0.29 * Math.sin(a);
      p.position.z -= lean * step * 0.29 * Math.cos(a);
    }
    sets[color - 1].push(p);
    if (p.position.y < 0.89 + step * 0.52 && lift < 0.52)
      contact(p.position.x, 0.89, p.position.z, step * 1.55 * factor * (1 - lift / 0.52));
  });
  if (ghost && !g.board[ghost.x + n * ghost.y]) {
    const t = progress * progress * (3 - 2 * progress),
      from = ghost.from || reach(n, g.turn, opt.seat);
    const X = from.x + (ghost.x - from.x) * t,
      Y = from.y + (ghost.y - from.y) * t;
    const arc =
      Math.sin(Math.PI * progress) * Math.min(1.9, Math.hypot(ghost.x - from.x, ghost.y - from.y) * 0.41);
    const p = place(x(X), 0.89 + step * (0.085 + arc), z(Y), radius);
    p.grain = ghost.x + n * ghost.y;
    p.rotation.y = (p.grain * 1.93) % Math.PI;
    p.scale.y *= tower;
    sets[g.turn - 1].push(p);
    if (arc < 0.55) contact(x(X), 0.89, z(Y), step * 1.43 * (1 - arc / 0.55));
    if (layout.snapshot) layout.snapshot.target = { x: X, y: Y };
  }
  marks(
    world,
    x,
    z,
    step,
    ghost || (!showScore && !opt.review && g.lastMove),
    opt.theme,
    !!ghost,
    n,
    progress,
  );
  const live = opt.tabletop ? liveCups() : [];
  for (const [i, cup] of cups.entries()) {
    const loc = layout.bowls?.[i];
    cup.visible = !!loc;
    if (!loc) {
      // On narrow tables there is only a counter. Still lift each stone
      // from its intersection after contact, in the normal capture order.
      for (const f of live[i]?.flights || []) {
        const t = Math.min(1, (f.phase || 0) * 1.4);
        if (t >= 1) continue;
        const s = 1 - t * t * (3 - 2 * t);
        const p = place(
          x(f.pos.x) + (i ? 1 : -1) * 0.77 * t * t,
          0.89 + 1.55 * t,
          z(f.pos.y) - 0.88 * t * t,
          radius * s,
        );
        p.grain = f.index;
        p.rotation.z = t * 0.42;
        sets[1 - i].push(p);
        if (t < 0.2) contact(p.position.x, 0.89, p.position.z, step * 1.55 * (1 - 5 * t));
      }
      continue;
    }
    const { cx, cz, r } = loc;
    cup.position.set(cx, 0, cz);
    cup.scale.setScalar(r / 1.32);
    contact(cx, 0, cz, r * 2.62);
    function resting(p) {
      const body = place(cx + p.x * r, (0.2 + Math.max(0, p.z - 0.109)) * r, cz + p.y * r, 0.218 * r);
      body.grain = p.grain ?? p.i;
      body.rotation.set(p.tiltX, p.angle * 0.35, p.tiltZ, 'XZY');
      body.position.y += r * 0.055 * (p.tiltX ** 2 + p.tiltZ ** 2);
      body.scale.y *= opt.pieces === 0 ? 0.8 : 1;
      return body;
    }
    for (const p of live[i]?.pile || []) sets[1 - i].push(resting(p));
    for (const f of live[i]?.flights || []) {
      const q = resting(f.body),
        t = f.phase || 0,
        k = t * t * (3 - 2 * t);
      const p = place(x(f.pos.x), 0.89, z(f.pos.y), radius);
      p.position.lerp(q.position, k);
      p.scale.lerp(q.scale, k);
      const arc = 4 * t * (1 - t),
        bend = (f.variation - 0.5) * arc;
      p.position.y += arc * (1.32 + f.variation * 0.74);
      p.position.z += bend * 0.85;
      p.position.x += bend * 0.36 * (i ? 1 : -1);
      p.grain = f.index;
      p.rotation.y = (1 - k) * ((f.index * 1.93) % Math.PI) + k * q.rotation.y + arc * f.body.spin * 0.18;
      p.rotation.x = k * q.rotation.x + bend * 0.63;
      p.rotation.z = k * q.rotation.z + arc * 0.21 * Math.sin(t * 5);
      if (t < 0.12) contact(p.position.x, 0.89, p.position.z, step * 1.55 * (1 - t / 0.12));
      sets[1 - i].push(p);
    }
  }
  groups.forEach((batches, i) => batches.forEach((batch, j) => fillBatch(batch, sets[i], j === 1)));
  fillBatch(contacts, shades);
  return sets;
}
// Keep the initial Canvas table fully interactive while starting the GPU.
// Let the browser present it before context creation, model construction
// and shader compilation, particularly on software WebGL.
const nextPaint = () => new Promise((resolve) => requestAnimationFrame(resolve));
export async function liveTable(lost, initial) {
  await cloth.decode();
  await nextPaint();
  await nextPaint();
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) throw Error('WebGL 2');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  // A CPU rasterizer shades every sample in software. Retain MSAA and the
  // full geometry, but avoid multiplying the work by the screen's DPR.
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const software =
    debug &&
    /SwiftShader|llvmpipe|softpipe|WARP|Microsoft Basic Render/i.test(
      gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
    );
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
  const shadowSize = software ? 512 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.radius = software ? 2 : 4;
  sun.shadow.blurSamples = software ? 5 : 10;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 58 });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00015;
  let key,
    shadowKey,
    lastFrame,
    closed = false;
  let flickerTimer = 0,
    flickerFrame = 0;
  function stopFlame() {
    clearTimeout(flickerTimer);
    cancelAnimationFrame(flickerFrame);
    flickerTimer = flickerFrame = 0;
  }
  // No layout reads, stone updates or new shadow maps between clock ticks.
  // Bound the redraw by the projected light volume, including the cup rims.
  function animateWick(el, clock) {
    const w = canvas.width,
      h = canvas.height;
    const s = clock.body.scale.x,
      x = clock.body.position.x + clock.displays[clock.active].x * s,
      z = clock.body.position.z - 0.35 * s;
    let l = w,
      r = 0,
      b = h,
      t = 0;
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        for (const y of [0, Math.max(1.1, 3.4 * s)]) {
          const q = new T.Vector3(x + i * 4.81 * s, y, z + j * 4.81 * s).project(camera);
          const u = (q.x + 1) * w * 0.5,
            v = (q.y + 1) * h * 0.5;
          l = Math.min(l, u);
          r = Math.max(r, u);
          b = Math.min(b, v);
          t = Math.max(t, v);
        }
    l = Math.max(0, Math.floor(l) - 2);
    r = Math.min(w, Math.ceil(r) + 2);
    b = Math.max(0, Math.floor(b) - 2);
    t = Math.min(h, Math.ceil(t) + 2);
    if (l >= r || b >= t) return;
    // Target 24 fps for the small flame. Back off on slow devices so
    // taps, game animations and AI analysis have room to run.
    let previous = performance.now(),
      interval = 1000 / 24;
    function schedule() {
      flickerTimer = setTimeout(
        () => {
          flickerFrame = requestAnimationFrame(tick);
        },
        Math.max(0, interval - 5 - (performance.now() - previous)),
      );
    }
    function tick(now) {
      flickerTimer = flickerFrame = 0;
      if (
        closed ||
        !el.isConnected ||
        document.hidden ||
        document.getElementById('sheet')?.open ||
        gl.isContextLost()
      )
        return;
      interval =
        now - previous > interval + 32 ? Math.min(84, interval + 12) : Math.max(1000 / 24, interval - 1);
      previous = now;
      burn(clock, performance.now());
      renderer.setScissor(l, b, r - l, t - b);
      renderer.setScissorTest(true);
      try {
        renderer.render(scene, camera);
      } finally {
        renderer.setScissorTest(false);
      }
      schedule();
    }
    schedule();
  }

  canvas.id = 'scene3d';
  canvas.setAttribute('aria-hidden', 'true');
  document.querySelector('#felt').append(canvas);
  canvas.addEventListener('webglcontextlost', () => {
    if (!closed) lost(new Error('WebGL context lost'));
  });
  // Render the lens through a cropped frustum before the shared front
  // buffer is painted. Only the area under the finger needs extra pixels.
  const loupe = document.createElement('canvas');
  function closeUp(cam, ghost, width) {
    const p = cam.point(ghost.x, ghost.y);
    const diameter = 140 / 2.6;
    const size = Math.min(320, canvas.width, canvas.height);
    if (loupe.width !== size || loupe.height !== size) loupe.width = loupe.height = size;
    const m = camera.projectionMatrix,
      old = m.clone();
    try {
      m.elements[0] = m.elements[5] = (2 * cam.focal) / diameter;
      m.elements[8] = (2 * (p.x - width / 2)) / diameter;
      m.elements[9] = (2 * (cam.cy - p.y)) / diameter;
      camera.projectionMatrixInverse.copy(m).invert();
      renderer.setViewport(0, 0, size, size);
      renderer.setScissor(0, 0, size, size);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
      loupe.getContext('2d').drawImage(canvas, 0, canvas.height - size, size, size, 0, 0, size, size);
      canvas.detail = loupe;
    } finally {
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, canvas.width, canvas.height);
      m.copy(old);
      camera.projectionMatrixInverse.copy(old).invert();
    }
  }
  let neutralDistance = 0,
    projection;
  let lastEye, lastInspect;
  // The book moves independently of the main board draw loop. Size the
  // backing store on both render paths, never as a function of angle or speed.
  function fitSurface(W, H) {
    const school = document.getElementById('sheet').matches('[open][data-school]');
    const desktop = matchMedia('(any-pointer: fine)').matches || (devicePixelRatio === 1 && W >= 1000);
    const budget = school && desktop ? 5300000 : 3000000;
    const scale = school ? 2 : Math.min(2, Math.max(devicePixelRatio, 1));
    const ratio = software
      ? Math.min(1, Math.sqrt(840000 / (W * H)))
      : Math.min(scale, Math.sqrt(budget / (W * H)));
    const width = Math.floor(W * ratio),
      height = Math.floor(H * ratio);
    if (canvas.width === width && canvas.height === height) return false;
    renderer.setSize(width, height, false);
    lastFrame = null;
    return true;
  }
  function viewFrom(px, reuse = false) {
    const sheet = document.getElementById('sheet');
    const inspect = sheet.hasAttribute('data-school') && sheet.open ? sheet.lean || 0 : 0;
    projection.inspect = inspect;
    const hover = mountDesk(world, projection, sun, renderer);
    // Pointer and scroll events can arrive together with a camera frame.
    // Reuse the preserved buffer only when both the scene and the controls
    // still match. The hit plane above was refreshed even on a cache hit.
    if (reuse && lastInspect === inspect && lastEye === px && !hover && !renderer.shadowMap.needsUpdate)
      return;
    lastEye = px;
    lastInspect = inspect;
    const attitude = inspect && camera.quaternion.clone();
    const origin = camera.position.clone();
    if (px)
      camera.translateX((2 * px * neutralDistance) / (innerWidth * camera.projectionMatrix.elements[0]));
    try {
      if (inspect) {
        camera.translateZ(-neutralDistance);
        camera.rotateX(inspect);
        camera.translateZ(neutralDistance);
      }
      renderer.render(scene, camera);
    } finally {
      if (inspect) camera.quaternion.copy(attitude);
      camera.position.copy(origin);
      camera.updateMatrixWorld();
    }
  }
  function prepare(size, opt) {
    const id = [opt.theme, opt.pieces, opt.coords].join('/');
    if (id === key) return id;
    dispose(world);
    world.userData = {};
    build(world, { n: size, theme: opt.theme, style: opt.pieces, coords: opt.coords, live: true }, cloth);
    key = id;
    shadowKey = null;
    return id;
  }
  function close() {
    closed = true;
    stopFlame();
    canvas.remove();
    dispose(world);
    sun.shadow.dispose();
    renderer.dispose();
    if (!gl.isContextLost()) renderer.forceContextLoss();
  }
  await nextPaint();
  if (initial) {
    const [el, g, opt] = initial;
    if (el.isConnected && boardTexture(opt.theme).naturalWidth) {
      try {
        prepare(g.size, opt);
        await nextPaint();
        // Three polls KHR_parallel_shader_compile when supported. Keep
        // this renderer private until the programs are ready so a tap
        // cannot dispose materials that the driver is still compiling.
        await renderer.compileAsync(world, camera, scene);
      } catch (error) {
        close();
        throw error;
      }
    }
  }
  return {
    canvas,
    begin(size) {
      return beginTable(world.userData, size);
    },
    travel(px) {
      if (closed || !neutralDistance || gl.isContextLost()) return;
      stopFlame();
      viewFrom(px, !fitSurface(innerWidth, innerHeight));
      return true;
    },
    close,
    render(el, g, opt, ghost, showScore, progress, previous) {
      stopFlame();
      const rect = neutralBox(el),
        cam = el.view;
      if (!boardTexture(opt.theme).naturalWidth || !rect.width || !cam.side) return false;
      const W = innerWidth,
        H = innerHeight,
        unit = cam.side / 10;
      fitSurface(W, H);
      const ratio = canvas.width / W;
      const layout = { snapshot: el.snapshot, bowls: opt.tabletop ? el.cupLayout : null };
      const id = prepare(g.size, opt);
      const base = world.userData.base;
      base.position.set(
        opt.layout ? (10 * opt.layout.offsetX) / opt.layout.span : 0,
        0,
        opt.layout ? (10 * opt.layout.offsetY) / opt.layout.span : 0,
      );
      const data = world.userData;
      data.felt.position.set(base.position.x, 0, base.position.z);
      data.feltCentre.set(-base.position.x, -base.position.z);
      const arrival = (layout.arrival = openingFrame(world, el, opt));
      const ruling = g.ruling || arrival?.ruling;
      if (ruling) data.rule(ruling.half, ruling.letters, ruling.opacity);
      else data.rule((g.size - 1) / 2);
      if (arrival && layout.bowls)
        layout.bowls = layout.bowls.map((b, i) => {
          const p = arrive(arrival, b.cx, b.cz, 0.295 + i * 0.037, 0.81 + i * 0.04);
          return { ...b, cx: p.x, cz: p.z };
        });
      const sets = positionTable(world, g, opt, ghost, showScore, progress, previous, layout);
      let timer = opt.tabletop ? el.clockLayout : null;
      if (arrival && timer) timer = { ...timer, ...arrive(arrival, timer.x, timer.z, 0.39, 0.92) };
      const reading = positionClock(
        world,
        timer,
        arrival ? { ...opt, opening: Math.max(0, (arrival.t - 0.57) / 0.43) } : opt,
      );
      const plate = opt.tabletop ? el.scoreLayout : null;
      const inscription = positionPlaque(world, plate, opt.theme);
      const a = opt.yaw * rad,
        t = opt.pitch * rad;
      const f = cam.focal / unit,
        distance = f + Math.sin(t) * (opt.tabletop ? 5 : rect.width / (2 * unit));
      const theta = opt.lightAngle * rad;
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
      if (!world.userData.station && sun.shadow.camera.right !== 13) {
        const map = sun.shadow.camera;
        map.left = map.bottom = -13;
        map.right = map.top = 13;
        map.updateProjectionMatrix();
      }
      const keysMoved = projectKeys(world, camera, el, opt, W, H);
      if (opt.layout || arrival) {
        const lens = {
          cx: rect.x + rect.width / 2,
          cy: rect.y + cam.cy,
          focal: cam.focal,
          distance,
          a,
          pitch: t,
          n: g.size,
          ruling: g.ruling,
          W,
          H,
        };
        if (opt.layout) rememberTable(data, lens, sets);
        else trackTable(arrival, data, camera, el, lens);
      } else data.menuPose = null;
      const ledger = mountLedger(world, opt.reviewing ? el.parentElement.querySelector('aside') : null, {
        cx: rect.x + rect.width / 2,
        cy: rect.y + cam.cy,
        f: cam.focal,
        t,
        a,
        S: cam.focal / distance,
        theme: opt.theme,
        redraw: opt.redraw,
      });
      const stamp = [
        id,
        ledger,
        arrival?.t,
        opt.layout?.tx,
        opt.layout?.ty,
        world.userData.keySignature,
        theta,
        opt.mood,
        base.position.x,
        base.position.z,
        g.size,
        ruling?.half,
        ruling?.opacity,
        ruling?.lift,
        ruling?.groups,
        g.board.join(''),
        showScore && g.dead,
        opt.markers?.radii.join(','),
        opt.markers?.removed.join(','),
        ghost?.x,
        ghost?.y,
        progress,
        JSON.stringify(layout.bowls),
        // Restoring a match populates the piles after the first layout pass.
        // Refresh the instance transforms and their shadows in the same draw.
        liveCups().map((c) => c.pile.length),
        JSON.stringify(timer),
        plate?.x,
        plate?.z,
        plate?.width,
        plate?.amount,
        plate?.accent,
        plate?.winner,
        plate?.celebration,
        opt.liberties?.stones[0].x,
        opt.liberties?.stones[0].y,
        opt.liberties?.depth,
        timer && g.turn,
        timer && world.userData.timepiece?.displays.map((d) => Math.floor(d.height * 24)).join(),
      ].join('|');
      const moving = opt.tabletop && liveCups().some((c) => c.flights.length || c.until >= performance.now());
      const frame = [
        stamp,
        opt.liberties?.phase,
        reading,
        opt.opening,
        inscription,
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
      ].join('/');
      const clock = world.userData.timepiece;
      if (
        !eye &&
        timer &&
        opt.opening === 1 &&
        !opt.extinguish &&
        !opt.adjudicating &&
        opt.ease &&
        clock?.body.visible &&
        clock.began === null &&
        !opt.moving &&
        !opt.liberties &&
        !moving &&
        !ghost?.drag
      )
        animateWick(el, clock);
      const reuse = !moving && !ghost?.drag && !keysMoved && lastFrame === frame;
      if (!eye && reuse && lastEye === 0 && !world.userData.station) return canvas;
      renderer.shadowMap.needsUpdate = keysMoved || stamp !== shadowKey || moving || lastFrame === null;
      lastFrame = moving ? null : frame;
      shadowKey = stamp;
      canvas.detail = null;
      if (ghost?.drag && cam.s < 36 && !eye) closeUp(cam, ghost, rect.width);
      projection = {
        cx: rect.x + rect.width / 2,
        cy: rect.y + cam.cy,
        f: cam.focal,
        t,
        a,
        S: cam.focal / distance,
        theme: opt.theme,
        fittings: opt.fittings,
        style: opt.pieces,
        redraw: opt.redraw,
      };
      neutralDistance = distance;
      viewFrom(eye, reuse);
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
  const density = el.keyDensity ?? 10 / el.view.side;
  if (opt.layout && panel?.dataset.match) return instrument(world, panel, opt, density);
  const actions = opt.tabletop ? keys.map((b) => b.dataset.do).join('/') : '';
  const removeKeys = (group) => {
    dispose(group);
    world.remove(group);
  };
  const labels = keys.map(legend);
  const names = keys.map((b, i) =>
    JSON.stringify([
      labels[i],
      b.offsetWidth,
      b.offsetHeight,
      b.disabled,
      b.classList.contains('primary'),
      opt.fittings,
      opt.tabletop ? 'live' : density,
    ]),
  );
  const signature = names.join('|');
  if (signature !== data.keySignature) {
    // An action change exchanges the physical keys. A new turn or a
    // disabled label alone keeps the existing travel and does not pulse.
    if (data.outgoing) {
      removeKeys(data.outgoing);
      data.outgoing = null;
    }
    const previous = data.keyGroup?.children.map((b) => b.userData.travel);
    const swap = opt.ease && actions && data.actions && data.actions !== actions;
    data.actions = actions;
    const old = data.keyGroup;
    const reuse = !swap && old && data.keyDensity === density ? [...old.children] : [];
    if (swap) data.outgoing = old;
    data.changeAt = swap ? performance.now() : null;
    data.keyDensity = density;
    const group = (data.keyGroup = new T.Group());
    world.add(group);
    data.keySignature = signature;
    const texture = boardTexture(opt.theme);
    const pale = [1, 3, 6].includes(opt.theme);
    keys.forEach((b, i) => {
      // Retargeting a stone changes one inscription. Keep the rest of
      // the keyboard (including its current press depth) in GPU memory.
      if (reuse[i]?.userData.name === names[i]) {
        group.add(reuse[i]);
        return;
      }
      const primary = b.classList.contains('primary') || (!!opt.layout && !i);
      const h = density * b.offsetHeight,
        depth = Math.min(0.43, h * 0.292);
      const main = primary && !pale;
      const color = main
        ? 0xfff6e7
        : primary
          ? 0x634d39
          : pale
            ? 0x71584a
            : opt.theme === 2
              ? 0x997d6c
              : 0xe2ded8;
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
        finish = skin;
      }
      const cap = carvedKey(
        b,
        density * b.offsetWidth,
        h,
        depth,
        primary,
        main,
        finish,
        color,
        labels[i],
        opt.fittings,
      );
      cap.userData.name = names[i];
      cap.userData.depth = depth;
      cap.userData.travel = swap ? 1 : (previous?.[i] ?? 1);
      cap.castShadow = cap.receiveShadow = true;
      group.add(cap);
    });
    if (old && !swap) removeKeys(old);
  }
  const ray = new T.Vector3();
  const scale = density / data.keyDensity;
  let changed = false;
  const elapsed = data.changeAt === null || !opt.ease ? Infinity : performance.now() - data.changeAt;
  if (data.changeAt !== null) {
    changed = true;
    if (elapsed >= 260) data.changeAt = null;
    else opt.redraw();
  }
  if (data.outgoing) {
    if (elapsed >= 95) {
      removeKeys(data.outgoing);
      data.outgoing = null;
    } else {
      const u = elapsed / 95;
      data.outgoing.scale.y = 1 - 0.62 * u * u;
      finishKeys(data.outgoing, 1 - u * u);
    }
  }
  keys.forEach((b, i) => {
    const cap = data.keyGroup.children[i],
      depth = cap.userData.depth * scale;
    const down = b.matches(':active:enabled'),
      hover = hovering(b);
    const target = down ? 0.38 : 1,
      now = performance.now();
    const dt = Math.min(30, now - (cap.userData.time ?? now - 16));
    cap.userData.time = now;
    const diff = (cap.userData.travel - target) * Math.exp(-dt / (down ? 24 : 43));
    const elevation = opt.ease && Math.abs(diff) > 0.009 ? target + diff : target;
    if (elevation !== target) opt.redraw();
    cap.userData.travel = elevation;
    const u = Math.min(1, Math.max(0, (elapsed - 68 - Math.min(i, 3) * 12) / 155));
    const rise = 1 - (1 - u) ** 3;
    const travel = elevation * (0.38 + 0.62 * rise);
    if (cap.scale.y !== travel * scale) changed = true;
    cap.scale.set(scale, travel * scale, scale);
    if (cap.userData.reveal !== rise) {
      finishKeys(cap, rise);
      cap.userData.reveal = rise;
    }
    cap.material.emissive.setHex(hover && !down ? 0x13100b : 0);
    const r = neutralBox(b);
    ray
      .set(((r.x + r.width / 2) * 2) / W - 1, 1 - ((r.y + r.height / 2) * 2) / H, 0.5)
      .unproject(camera)
      .sub(camera.position);
    const top = depth * travel;
    // Anchor the footprint at the resting elevation. Only the travel along
    // the table normal changes during a press.
    const length = (depth - camera.position.y) / ray.y;
    cap.position.copy(camera.position).addScaledVector(ray, length);
    cap.position.y = top / 2;
  });
  return changed;
}
function finishKeys(group, opacity) {
  group.visible = opacity > 0;
  group.traverse((mesh) => {
    if (!mesh.material) return;
    mesh.material.transparent = opacity < 1;
    mesh.material.opacity = opacity;
    mesh.castShadow = mesh.receiveShadow = opacity > 0.45;
  });
}
function marks(world, x, z, step, m, theme, selection, n, progress) {
  const data = world.userData;
  if (!data.marks) {
    const ink = document.createElement('canvas');
    ink.width = ink.height = 256;
    const c = ink.getContext('2d');
    c.setTransform(238, 0, 0, 238, 128, 128);
    brushCorners(c, '#fff', n >= 13);
    const map = new T.CanvasTexture(ink);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const strokes = new T.Mesh(
      new T.PlaneGeometry(256 / 238, 256 / 238),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    strokes.rotation.x = -Math.PI / 2;
    world.add(strokes);
    data.marks = strokes;
  }
  const strokes = data.marks;
  strokes.visible = !!m && !m.pass;
  if (!strokes.visible) return;
  strokes.position.set(x(m.x), 0.9, z(m.y));
  strokes.scale.setScalar(step * markScale(progress));
  const dark = [0, 4, 5, 7, 8].includes(theme);
  strokes.material.color.set(selection ? (dark ? 0xfff4ca : 0x133c36) : dark ? 0xffdfab : 0x82291a);
}

function positionPins(world, group, x, z, step, theme) {
  let batch = world.userData.pins;
  if (!group) {
    if (batch) batch.visible = false;
    return;
  }
  if (!batch) {
    const map = new T.CanvasTexture(inkMark(theme));
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    batch = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      361,
    );
    batch.frustumCulled = false;
    world.add(batch);
    world.userData.pins = batch;
  }
  batch.visible = true;
  fillBatch(
    batch,
    group.liberties.map((p) => {
      const { size, angle } = inkPose(group, p);
      const d = pose(x(p.x), 0.902, z(p.y), step * size);
      d.rotation.set(-Math.PI / 2, 0, -angle);
      return d;
    }),
  );
}

// Independent of the player's chosen piece style, score counters are always
// small round stones. Use one pair of instanced meshes per colour.
function counters(world, markers, g, opt, x, z, step, contact) {
  const data = world.userData;
  if (!markers) {
    if (data.counters) for (const { stone, foot } of data.counters) stone.visible = foot.visible = false;
    return;
  }
  if (!data.counters) {
    const batch = (geometry, color, roughness, metalness) => {
      const m = new T.MeshStandardMaterial({ color, roughness, metalness });
      const mesh = new T.InstancedMesh(geometry, m, 361);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      world.add(mesh);
      return mesh;
    };
    data.counters = [0, 1].map((white) => {
      const bead = new T.SphereGeometry(0.96, 24, 14);
      bead.scale(1, 0.71, 1);
      bead.translate(0, 0.72, 0);
      const rim = new T.CylinderGeometry(1, 0.94, 0.23, 28);
      rim.translate(0, 0.34, 0);
      return {
        stone: batch(bead, white ? 0xfff6e3 : 0x242228, 0.51, 0.025),
        foot: batch(rim, white ? 0x735335 : 0xd5ac6e, 0.58, 0.37),
      };
    });
  }
  const n = g.size,
    sets = [[], []];
  for (let i = 0; i < markers.radii.length; i++) {
    const t = Math.abs(markers.radii[i]);
    if (!t) continue;
    const side = markers.radii[i] > 0 ? 1 : 2;
    const X = x(i % n),
      Z = z(Math.floor(i / n));
    const radius = step * (n === 19 ? 0.18 : 0.165) * t;
    // Rest the counter on the shrunken dead piece, leaving its colour visible.
    const height =
      0.89 +
      (g.board[i]
        ? step * (1 - 0.45 * markers.removed[i]) * (opt.pieces === 0 ? 0.431 * 1.235 * opt.towerHeight : 0.46)
        : 0);
    sets[side - 1].push(pose(X, height, Z, radius));
    contact(X, height, Z, radius * 3.5);
  }
  data.counters.forEach(({ stone, foot }, i) => {
    stone.visible = foot.visible = sets[i].length > 0;
    fillBatch(stone, sets[i]);
    fillBatch(foot, sets[i]);
  });
}
