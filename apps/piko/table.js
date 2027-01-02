import { feedPose, dropHeight } from './wharf.js';
import { swimBowl } from './lagoon.js';
import { driveCabinet, hatch } from './reels.js';
import { performanceFor, pose } from './effects.js';
import * as T from './assets/table.min.js';
import { contactLayer } from './materials.js';
import { handling, cardPath, coinPath } from './hands.js';
import { studio, lake, makeHands, solid, canvas, dispose, setSoftwareRendering } from './studio.js';

// The mesh, its six sets of pips and the rigid body use +Z as the table normal.
const sides = [
  [1, 0, 0, 3],
  [-1, 0, 0, 4],
  [0, 1, 0, 2],
  [0, -1, 0, 5],
  [0, 0, 1, 1],
  [0, 0, -1, 6],
];
export function toss(face) {
  const world = new T.World({ gravity: new T.Vec3(0, 0, -26) });
  world.defaultContactMaterial.restitution = 0.32;
  world.defaultContactMaterial.friction = 0.47;
  const floor = new T.Body({ mass: 0, shape: new T.Plane() });
  const body = new T.Body({
    mass: 1,
    shape: new T.Box(new T.Vec3(0.5, 0.5, 0.5)),
    linearDamping: 0.31,
    angularDamping: 0.42,
  });
  const rnd = () => Math.random() * 2 - 1;
  body.position.set(0, 0, 2.4);
  body.quaternion.setFromEuler(Math.PI * rnd(), Math.PI * rnd(), Math.PI * rnd());
  body.angularVelocity.set(16 * rnd(), 16 * rnd(), 13 * rnd());
  body.velocity.set(1.8 * rnd(), 1.6 * rnd(), 2);
  world.addBody(floor);
  world.addBody(body);
  const poses = [];
  for (let step = 0; step < 240; step++) {
    world.step(1 / 120);
    const { x, y, z, w } = body.quaternion;
    poses.push({
      q: new T.Quaternion(x, y, z, w),
      h: body.position.z,
      dx: body.position.x,
      dy: body.position.y,
    });
    if (step > 118 && body.angularVelocity.length() < 0.05 && body.velocity.length() < 0.04) break;
  }
  const q = poses.at(-1).q;
  const up = ([x, y, z]) => new T.Vector3(x, y, z).applyQuaternion(q).z;
  const side = sides.slice().sort((a, b) => up(b) - up(a))[0];
  if (up(side) < 0.97) return toss(face);
  if (face && face !== side[3]) {
    // A cube is symmetric. Turn the printed faces in local space to
    // reproduce the server roll without changing the simulated contacts.
    const normal = ([x, y, z]) => new T.Vector3(x, y, z);
    const align = new T.Quaternion().setFromUnitVectors(
      normal(sides.find((v) => v[3] === face)),
      normal(side)
    );
    for (const pose of poses) pose.q.multiply(align);
    return { value: face, poses };
  }
  return { value: side[3], poses };
}
const clamp = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const X = new T.Vector3(1, 0, 0),
  Z = new T.Vector3(0, 0, 1);
const turn = (axis, angle) => new T.Quaternion().setFromAxisAngle(axis, angle);
function location(o, buttons) {
  const rig = o.mount && buttons;
  const v = new T.Vector3(o.x, rig ? -o.y : o.y, (o.z || 0) + (o.d || 0) / 2);
  const q = turn(Z, o.yaw || 0)
    .multiply(turn(X, o.pitch || 0))
    .multiply(turn(Z, -o.a || 0));
  if (o.kind === 'die' && !o.roll) {
    if (o.face)
      q.multiply(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(...sides.find((v) => v[3] === o.face)), Z)
      );
    else q.premultiply(turn(Z, -0.27));
  }
  if (rig) {
    const a = turn(X, rig.pitch);
    v.multiplyScalar(rig.k || 1)
      .applyQuaternion(a)
      .add(new T.Vector3(rig.x, rig.y, rig.z));
    q.premultiply(a);
  }
  return { x: v.x, y: v.y, z: v.z, q, k: (rig?.k || 1) * (o.scale || 1) };
}
// Move the visible bank chips into the actual stack slots. For a large
// bank the coffer only shows its top eight chips. Lower coins emerge from
// those same slots, after the top layer clears them.
function collectBank(pieces, purse, payment, clock) {
  const { tokens } = purse.mesh.userData;
  const first = Math.floor(payment.previous / 2);
  const bank = [...pieces.values()]
    .filter((o) => !o.out && o.id.startsWith(payment.jackpot ? 'jackpot' : 'cash'))
    .reverse();
  if (!bank.length || first >= tokens.length) return;
  const origins = bank.map((src) => {
    const { position: v, quaternion: q, scale: s } = src.mesh;
    return { x: v.x, y: v.y, z: v.z, q: q.clone(), k: src.w * s.x };
  });
  // Reuse the stamped brass faces where the denomination stays the same.
  const incoming = tokens.slice(first);
  for (let i = 0; i < bank.length; i++) {
    const src = bank[i],
      slot = incoming[i];
    pieces.delete(src.id);
    if (!slot || Boolean(src.half) || (i === incoming.length - 1 && purse.amount % 2)) {
      dispose(src.mesh);
      continue;
    }
    dispose(slot.token.children[0]);
    slot.token.add(src.mesh);
    src.mesh.position.set(0, 0, 0);
    src.mesh.quaternion.identity();
    src.mesh.scale.set(slot.width / src.w, slot.width / src.w, Math.min(3.4, slot.width * 0.26) / src.d);
    src.mesh.userData = {};
  }
  const ms = payment.fast ? 0.56 : 1;
  const step = Math.min(110, 610 / Math.max(1, incoming.length - 1));
  purse.mesh.userData.earning = { origins, first, step, ms, time: clock + ms * (payment.locked ? 795 : 45) };
  purse.payday = clock + ms * ((payment.locked ? 795 : 45) + 485);
}

function earn(pieces, hands, o, pay, clock) {
  const tokens = o.mesh.userData.tokens;
  const step = pay.step ?? 112;
  let busy = false;
  o.mesh.updateWorldMatrix(true, true);
  for (let i = pay.first; i < tokens.length; i++) {
    const { token, x, z, width } = tokens[i],
      nth = i - pay.first;
    const time = clock - pay.time - step * nth * pay.ms;
    const p = clamp(time / (630 * pay.ms));
    const reset = { x, y: 0, z };
    if (p === 1) {
      token.position.copy(reset);
      token.quaternion.identity();
      token.scale.setScalar(1);
      token.visible = true;
      continue;
    }
    busy = true;
    const origin = pay.origins?.[nth];
    token.visible = p > 0 || !!origin;
    if (!token.visible) continue;
    const from = origin
      ? { ...origin, k: origin.k / width }
      : { ...(pay.origins?.at(-1) || pay.from), q: new T.Quaternion(), k: 0 };
    const parent = token.parent;
    const end = parent.localToWorld(new T.Vector3(x, 0, z));
    const dest = { x: end.x, y: end.y, z: end.z, k: 1, q: parent.getWorldQuaternion(new T.Quaternion()) };
    const side = pieces.get('friend' + o.seat)?.kind === 'friend' ? (nth % 2 ? 1 : -1) : 1;
    const b = coinPath(pieces, o.seat, side, from, dest, p, width);
    if (!origin) b.k *= Math.min(1, 9 * p);
    const world = new T.Vector3(b.x, b.y, b.z);
    hands.coin(world, b.q, width * b.k * 0.5, o.seat, side, p);
    token.position.copy(parent.worldToLocal(world));
    token.quaternion.copy(dest.q).invert().multiply(b.q);
    token.scale.setScalar(b.k);
  }
  if (!busy) delete o.mesh.userData.earning;
  return busy;
}

export function createTable(el, project) {
  let width,
    height,
    viewport,
    room,
    water,
    view,
    to,
    from,
    changed,
    frame = 0,
    clock = 0,
    last = 0,
    pressed,
    drag,
    active = false,
    shadowsDirty = true,
    orbit,
    panorama = null,
    rack,
    az = 0,
    alt = 0,
    vAz = 0,
    vAlt = 0,
    lookTime = 0,
    hover,
    pointerX = 0,
    pointerY = 0,
    gazeX = 0,
    gazeY = 0;
  const options = { alpha: false, preserveDrawingBuffer: true };
  const hardware = el.getContext('webgl2', {
    ...options,
    antialias: true,
    failIfMajorPerformanceCaveat: true,
  });
  const context = hardware || el.getContext('webgl2', options) || el.getContext('webgl', options);
  if (!context) throw Error('WebGL');
  // Use a single sample and a bounded pixel budget on software GL.
  const info = context.getExtension('WEBGL_debug_renderer_info');
  const software =
    !hardware ||
    !!(
      info &&
      /swiftshader|llvmpipe|lavapipe|software rasterizer|microsoft basic render/i.test(
        context.getParameter(info.UNMASKED_RENDERER_WEBGL)
      )
    );
  setSoftwareRendering(software);
  const render = new T.WebGLRenderer({ canvas: el, context, ...options });
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(43, 1, 65, 6000),
    pieces = new Map();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new T.Raycaster();
  const sun = new T.DirectionalLight(0xffefd6, 1.93);
  sun.position.set(-538, -244, 873);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -630, right: 630, bottom: -620, top: 640, near: 50, far: 2200 });
  sun.shadow.camera.updateProjectionMatrix();
  const shadowSize = software ? 512 : 1536;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.normalBias = 0.48;
  sun.shadow.bias = -0.00028;
  render.shadowMap.enabled = true;
  render.shadowMap.type = T.PCFSoftShadowMap;
  render.setOpaqueSort(
    (a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.material.id - b.material.id || a.id - b.id
  );
  const sky = new T.HemisphereLight('#ebf7ff', '#ffccab', 1.37);
  sky.position.set(0, -0.4, 1);
  const fill = new T.DirectionalLight(0xbbecff, 1.24);
  fill.position.set(410, 520, 252);
  scene.background = new T.Color('#ffda94');
  scene.add(sun, sky, fill);
  const contacts = contactLayer(scene);
  const hands = handling(scene, makeHands, dispose);

  // Follow the real transfer mesh, including a later retarget after a sort.
  function clearTrail(o) {
    if (o.trail) {
      dispose(o.trail);
      o.trail = null;
    }
  }
  function trail(o, t) {
    const bow = Math.sin(Math.PI * t);
    if (!o.trail) {
      o.trail = new T.Group();
      scene.add(o.trail);
      for (let i = 0; i < 7; i++) {
        const bead = new T.Mesh(
          new T.SphereGeometry(5.7 - 0.6 * i, 8, 6),
          new T.MeshPhongMaterial({ color: i % 2 ? 0xfff8ce : o.lane === 1 ? 0xffb628 : 0x19e7d4 })
        );
        o.trail.add(bead);
      }
    }
    o.trail.children.forEach((bead, i) => {
      const progress = clamp(t - 0.07 - i * 0.021),
        e = ease(progress);
      const point = o.transfer ? cardPath(pieces, o, progress).b : {};
      if (!o.transfer) {
        for (const k of ['x', 'y', 'z']) point[k] = mix(o.start[k], o.end[k], e);
        arc(o, point, Math.sin(e * Math.PI));
      }
      bead.position.set(point.x, point.y, point.z);
      bead.scale.setScalar(Math.sin(Math.PI * progress) * Math.min(1, bow * 4));
    });
  }
  function arc(o, b, rise) {
    b.z += rise * (o.lane ? 138 : 82);
    if (!o.lane) return;
    const near = Math.abs(o.start.y - o.end.y) < 118;
    b.x += rise * ((near ? 0 : o.lane * 87) - 0.2 * (o.start.x + o.end.x));
    if (near) b.y -= rise * (o.lane > 0 ? 165 : 318);
  }
  const clean = (o) => {
    clearTrail(o);
    dispose(o.mesh);
  };

  function resize(w, h, safe) {
    viewport = safe;
    width = w;
    height = h;
    const scale = Math.min(
      software ? 1.08 : 2,
      Math.sqrt((software ? 325000 : 1360000) / (w * h)),
      2048 / Math.max(w, h),
      Math.max(1.42, (devicePixelRatio * el.clientWidth) / w)
    );
    render.setSize(Math.ceil(w * scale), Math.ceil(h * scale), false);
    cam.aspect = w / h;
    dispose(room);
    room = null;
    view = null;
    pieces.forEach((o) => {
      clean(o);
      o.group?.g.removeFromParent();
    });
    rack = null;
    pieces.clear();
  }
  function build(o) {
    if (o.paint) o.pic = canvas(o.tw || o.w, o.th || o.h, o.paint, o.ratio);
    if (o.kind === 'card' || o.kind === 'deck') o.back = canvas(200, 280, o.reverse, 1);
    o.mesh = solid(o, sides);
    scene.add(o.mesh);
  }
  // One transform for the rigid assembly. Button travel and the die roll
  // are local to this board, so keys never arrive through the wood.
  function hinge(target) {
    const g = new T.Group();
    scene.add(g);
    const b = target.buttons;
    const point = new T.Vector3(b.x, b.y, b.z);
    const base = pieces.get(b.source)?.mesh;
    const source = base
      ? base.getWorldPosition(new T.Vector3())
      : point.clone().add(new T.Vector3(0, 0, -32));
    return { g, point, source, born: clock };
  }

  let gainPending,
    fx,
    nextMove,
    ringAt = -Infinity,
    ringSeat,
    coinsAt = -Infinity,
    spareRoll;
  function reserve() {
    const prepare = () => {
      if (!spareRoll) spareRoll = toss();
    };
    if (window.requestIdleCallback) window.requestIdleCallback(prepare, { timeout: 900 });
    else setTimeout(prepare, 450);
  }
  reserve();
  function routeSources() {
    const routes = nextMove || new Map();
    nextMove = null;
    for (const [dest, r] of routes) {
      const src = pieces.get(r.source);
      if (!src) continue;
      const pos = new T.Vector3(),
        q = new T.Quaternion(),
        scale = new T.Vector3();
      src.mesh.updateWorldMatrix(true, false);
      src.mesh.matrixWorld.decompose(pos, q, scale);
      const deck = r.source === 'stock';
      r.start = { x: pos.x, y: pos.y, z: pos.z + (deck ? src.d * 0.5 : 0), q, k: src.w * scale.x };
      r.concealed = !!(deck || src.hiddenHand || src.kind === 'stall' || src.kind === 'casino');
      if (!r.concealed && dest.startsWith('back')) r.face = src.pic;
      if (dest !== r.source && src.kind === 'card' && !routes.has(r.source)) {
        pieces.delete(r.source);
        clean(src);
      }
    }
    return routes;
  }
  const reactions = new Map();
  function react(i, mood) {
    if (reduce.matches) return;
    reactions.set(i, { time: clock, mood });
    wake();
  }
  const expressions = new Map();
  const duration = 1840;
  function emote(seat, face) {
    if (to?.screen !== 'play' || !Number.isInteger(face) || face < 0 || face > 5) return;
    expressions.set(seat, { face, time: clock });
    if (!reduce.matches) {
      const others = [...pieces.values()].filter(
        (o) => o.kind === 'friend' && o.bot && o.seat !== seat && !o.out && !o.passed
      );
      const answer = others.length && others[(seat + face) % others.length];
      if (answer)
        answer.mesh.userData.answer = { at: clock + 330, x: pieces.get('friend' + seat)?.end.x ?? 0, face };
    }
    wake();
  }
  function stopEffect() {
    fx?.dispose();
    fx = null;
  }
  function present(list, target) {
    shadowsDirty = true;
    const gain = gainPending;
    gainPending = null;
    const desk = gain && list.find((o) => o.id === 'stallSlot');
    if (!['play', 'win'].includes(target.screen)) stopEffect();

    pressed = null;
    drag = null;
    orbit = null;
    panorama = null;
    if (!room) {
      room = studio(target.wide, target.span);
      scene.add(room);
    }
    if (target.eye && !water) {
      water = lake();
      scene.add(water);
      water.rotation.z = Math.PI;
    }
    if (water) water.position.y = target.shore;
    if (
      !view ||
      target.screen !== to.screen ||
      target.aim !== to.aim ||
      target.cx !== to.cx ||
      target.d !== to.d ||
      target.f !== to.f ||
      target.center !== to.center
    ) {
      from = view || { ...target, tilt: target.tilt + 0.135, yaw: target.yaw + 0.155, d: target.d + 95 };
      changed = clock;
    }
    const routes = routeSources();
    if (routes.molt) {
      routes.molt.forEach((key, i) => {
        const old = pieces.get(key);
        if (!old) return;
        old.molting = i;
        old.shedDelay = routes.moltSpeed * i * Math.min(36, 246 / Math.max(1, routes.molt.length - 1));
        old.shedTime = routes.moltSpeed * 510;
        pieces.delete(key);
        pieces.set(Symbol(key), old);
      });
    }
    const payout = routes.split && target.screen === 'play' && !reduce.matches;
    const anchor = payout && list.find((o) => o.id === 'potRest');

    const change = !view || target.screen !== to.screen;
    const shopping =
      rack && ['shop', 'buy', 'bets'].includes(to.screen) && ['shop', 'buy', 'bets'].includes(target.screen);
    if (change && !shopping) {
      if (rack) {
        for (const [key, o] of [...pieces]) {
          if (o.group !== rack) continue;
          if (o.id.startsWith('pay') && target.screen === 'play') {
            scene.attach(o.mesh);
            o.group = null;
            o.now.x = o.mesh.position.x;
            o.now.y = o.mesh.position.y;
            o.now.z = o.mesh.position.z;
            o.now.k = o.mesh.scale.x;
            o.now.q = o.mesh.quaternion.clone();
            o.payment = true;
            const stall = pieces.get('stall').end;
            o.to = { x: stall.x, y: stall.y, z: stall.z + 13, k: 0.24 };
            continue;
          }
          pieces.delete(key);
          pieces.set(Symbol(o.id), o);
        }
        rack = null;
      }
      if (target.buttons) rack = hinge(target);
    }
    to = target;
    const seen = new Set();
    for (const o of list) {
      const old = pieces.get(o.id);
      seen.add(o.id);
      if (o.cue || o.unread || (o.id === 'direction' && old && o.tag !== old.tag)) {
        o.pulse =
          old && o.cue === old.cue && o.unread === old.unread && o.tag === old.tag
            ? old.pulse
            : clock + (o.cue ? 510 : 0);
      }

      if (o.kind === 'friend') {
        if (o.id === 'champion' && !old) react(o.seat, 'win');
        o.sleepAt = old && !!old.passed === !!o.passed ? old.sleepAt : clock;
        o.previousSleep = old && !!old.passed === !!o.passed ? old.previousSleep : old?.sleep || 0;
        if (old && old.passed && !o.passed) react(o.seat, 'stretch');
        else if (old && !old.passed && o.passed) react(o.seat, 'yawn');
      }
      if (old?.impact) o.impact = old.impact;
      if (o.kind === 'purse')
        o.payday = old && old.amount === o.amount ? old.payday : clock + (o.id === routes.deposit ? 445 : 0);

      if (
        o.kind === 'friend' &&
        old &&
        ((!old.active && o.active) || o.total !== old.total) &&
        !reactions.has(o.seat)
      )
        react(o.seat, 'turn');
      const same = old && o.tag === old.tag && old.w === o.w && old.h === o.h && old.d === o.d;
      if (same) {
        o.mesh = old.mesh;
        o.pic = old.pic;
        clearTrail(old);
      } else {
        if (old) clean(old);
        build(o);
      }
      if (o.mount) {
        o.group = rack;
        rack.g.add(o.mesh);
      }

      if (o.kind === 'vault') {
        const data = o.mesh.userData.vault;
        const deposit = old && o.stored != null && old.stored !== o.stored;
        if (!same || old.open !== o.open || deposit) {
          data.start = data.door.rotation.y;
          data.at = clock;
          const extracting = old?.stored != null && o.stored == null;
          data.hold = deposit ? (o.fast ? 365 : 620) : extracting ? (o.fast ? 120 : 215) : 0;
          data.preview = deposit && !old.open;
        }
      }
      if (o.kind === 'pond') {
        o.since = same && old.state === o.state ? old.since : clock;
        if (o.state === 'land') o.lift = { at: o.since, catch: o.catch, fish: o.fish, aim: o.aim };
        else if (same && old.lift && clock - old.lift.at < 1050) o.lift = old.lift;
        o.transient = true;
      }
      if (o.kind === 'switch') {
        const oldState = old?.mesh.userData.switch.position.x;
        o.changeAt = old?.on === o.on ? old.changeAt : clock;
        o.previous = old?.on === o.on ? old.previous : (oldState ?? (o.on ? 22 : -22));
      }
      if (o.kind === 'gull') {
        o.cueAt =
          old && old.result === o.result && old.watch === o.watch && old.booked === o.booked
            ? old.cueAt
            : clock;
      }
      if (o.kind === 'casino') {
        const fresh = old && o.spin && old.spin?.seq !== o.spin.seq;
        const { wheels } = o.mesh.userData.casino;
        if (fresh && !reduce.matches) {
          o.run = { time: clock, starts: wheels.map(({ wheel }) => wheel.rotation.x) };
        } else if (same && o.spin) o.run = old.run;
      }
      const end = location(o, target.buttons);
      if (o.ticketRow != null) o.entered = old?.entered ?? clock + o.ticketRow * 39;
      o.hover = old?.hover || 0;
      o.release = old?.release;
      if (o.stakeCoin)
        o.drop = same && old.booked === o.booked && !old.out ? old.drop : clock + (o.delay || 0);
      if (o.kind === 'casino') o.latch = old?.focused === o.focused ? (old?.latch ?? clock) : clock;
      if (o.id === 'merchant' && !old) react(o.seat, 'wave');
      const entry =
        o.id === 'angler' && !old
          ? { ...end, z: -142, q: turn(Z, Math.PI) }
          : o.mount || o.kind === 'pond'
            ? end
            : o.kind === 'friend'
              ? { ...end, z: end.z - 54 }
              : { ...end, y: end.y + 26, z: end.z + 56 };

      const route = routes.get(o.id);
      if (route?.start) route.start.k /= o.w;
      const start =
        route?.start ||
        (old?.now ? { ...old.now, k: (old.now.k * old.w) / o.w } : null) ||
        (o.from ? (o.mount ? location({ ...o, ...o.from }, target.buttons) : { ...end, ...o.from }) : entry);
      const travel = Math.hypot(start.x - end.x, start.y - end.y, start.z - end.z);
      const rolling = o.roll && o.roll !== old?.roll;
      if (old && !old.out) o.flip = false;
      if (old && !same && o.id.startsWith('hero')) o.flip = true;

      if (route?.start) {
        o.transfer = route.grip;
        o.flip = route.concealed && !o.hiddenHand;
        if (route.face) {
          const material = o.mesh.userData.reverse;
          material.map.image = canvas(200, 280, (c) => c.drawImage(route.face, 0, 0, 200, 280), 1);
          material.map.needsUpdate = true;
          o.mesh.userData.erase = true;
          o.flip = true;
          o.hiding = true;
        }
        o.lane = route.lane;
        o.bend = route.bend;
        if (o.inVault || old?.inVault) o.safeRoute = o.inVault ? 'in' : 'out';
        o.delay = route.delay;
      } else if (old) o.delay = 0;
      const sorting = !route && old?.drag && o.drag && !old.out && travel > 42;
      if (sorting) o.delay = routes.size ? 149 : 0;
      const flight = !!route || (!o.street && !o.mount && travel > 42 && o.kind === 'card');
      const ms = reduce.matches
        ? 0
        : rolling
          ? o.roll.poses.length / 0.15
          : route
            ? route.ms
            : o.flip || flight
              ? 495
              : travel > 0.01 || end.q.angleTo(start.q) > 0.001 || Math.abs(start.k - end.k) > 0.001
                ? o.ms || 420
                : 0;
      Object.assign(o, {
        start,
        end,
        now: { ...start },
        flight,
        rolling,
        sorting,
        startAt: clock + (ms ? o.delay || 0 : 0),
        ms,
      });

      if (
        !route &&
        same &&
        !old.out &&
        !rolling &&
        old.startAt + old.ms > clock &&
        old.end.x === end.x &&
        old.end.y === end.y &&
        old.end.z === end.z &&
        old.end.k === end.k &&
        old.end.q.angleTo(end.q) < 0.001
      ) {
        for (const key of [
          'start',
          'startAt',
          'ms',
          'flight',
          'flip',
          'rolling',
          'lane',
          'bend',
          'launch',
          'hiding',
          'transfer',
          'safeRoute',
          'retarget',
          'sorting',
        ])
          o[key] = old[key];
      }
      if (!route && same && !old.out && old.transfer && old.startAt + old.ms > clock && !o.transfer) {
        // Keep the original takeoff and remap the remaining destination only.
        o.retarget = { at: clock, end: old.end };
        for (const key of ['start', 'startAt', 'ms', 'flight', 'flip', 'hiding', 'transfer', 'lane', 'bend'])
          o[key] = old[key];
      }
      if (o.kind === 'coin') {
        o.alt = ms ? (old?.alt ?? start.z + (o.delay || 0) * 0.24) : end.z;
        o.vz = old?.vz || 0;
      }

      if (anchor) {
        const { actor, amount, fast } = routes.split;
        const ms = fast ? 0.51 : 1;
        const from = { x: anchor.x, y: anchor.y - 26, z: 63 };
        if (o.id === 'money' + actor) {
          o.mesh.userData.earning = {
            from,
            ms,
            first: Math.floor((o.amount - amount) / 2),
            time: clock + 480 * ms,
            step: 110,
          };
          o.payday = clock + 780 * ms;
        }
        if (
          o.id.startsWith('cash') &&
          (!same || o.id === list.filter((z) => z.id.startsWith('cash')).at(-1)?.id)
        ) {
          o.mesh.userData.earning = { from, ms, time: clock + ms * (495 + (Number(o.id.slice(4)) % 4) * 55) };
          o.alt = end.z;
          o.vz = 0;
        }
      }
      if (desk && !reduce.matches && o.id === 'money' + gain.seat && target.screen === 'play') {
        o.mesh.userData.earning = {
          from: { x: desk.x, y: desk.y, z: 62 },
          ms: 1,
          first: Math.max(0, Math.floor((o.amount - gain.amount) / 2)),
          time: clock + 160,
          step: Math.min(60, 470 / Math.max(1, Math.ceil(gain.amount / 2))),
        };
        o.payday = clock + 640;
      }
      pieces.set(o.id, o);
    }
    if (!reduce.matches && target.screen === 'play') {
      for (const [key, r] of routes) {
        const leaf = pieces.get(key);
        if (!leaf || !r.start || leaf.kind !== 'card') continue;
        const time = leaf.startAt + leaf.ms * 0.97;
        for (const n of list) {
          if (n.kind !== 'card' || leaf === n || n.inVault || n.mount || n.hiddenHand !== leaf.hiddenHand)
            continue;
          const x = n.end.x - leaf.end.x,
            y = n.end.y - leaf.end.y;
          const distance = Math.hypot(x, y, n.end.z - leaf.end.z);
          if (distance > n.w * 1.62) continue;
          n.impact = { at: time + distance * 0.49, side: Math.sign(x), k: 1 - (distance / n.w) * 0.49 };
        }
      }
    }
    if (!reduce.matches && routes.collect && seen.has(routes.deposit) && target.screen === 'play') {
      collectBank(pieces, pieces.get(routes.deposit), routes.collect, clock);
      react(Number(routes.deposit.slice(5)), 'jackpot');
    }
    if (!reduce.matches && target.screen === 'play' && pieces.has('jackpot0')) {
      const coins = [...pieces.values()].filter((o) => !o.out && o.id.startsWith('jackpot'));
      const purse = pieces.get('money' + target.viewer);
      if (purse && seen.has(purse.id) && coins.length && coins[0].winner === target.viewer) {
        collectBank(
          pieces,
          purse,
          { previous: Math.max(0, purse.amount - coins.length * 2), jackpot: true },
          clock
        );
      }
    }
    for (const [id, o] of pieces)
      if (!seen.has(id) && !o.out) {
        o.out = true;
        clearTrail(o);
        o.start = { ...o.now };

        o.startAt = clock;
        if (routes.deposit && o.id.startsWith('cash') && pieces.has(routes.deposit)) {
          const purse = pieces.get(routes.deposit),
            to = purse.end;
          o.to = { x: to.x, y: to.y, z: to.z + 16, k: 0.3 };
          o.payment = true;
          o.startAt += (8 - Number(o.id.slice(4))) * 46;
        }
        const conceal =
          target.screen === 'pass' || target.screen === 'menu' || (o.drag && target.screen !== 'play');
        o.ms = reduce.matches || conceal || o.transient ? 0 : o.payment ? 710 : 285;
        if (o.insert && target.cashier && list.find((v) => v.id === o.insert)?.spin && !reduce.matches) {
          o.feeding = true;
          o.ms = 300;
          o.startAt += o.order * 44;
          o.end = { ...o.start, k: 0.001 };
          continue;
        }
        if (o.kind === 'leaf' && target.screen === 'help' && o.group === rack) {
          o.turnPage = true;
          o.ms = reduce.matches ? 0 : 345;
          o.end = { ...o.start };
          continue;
        }
        if (o.payment && o.id.startsWith('pay')) o.startAt += Number(o.id.slice(3)) * 63;
        if (!reduce.matches && routes.bomb && o.id.startsWith('cash')) {
          const speed = routes.bomb.fast ? 0.54 : 1;
          o.startAt = clock + speed * 510;
          o.ms = 1040 * speed;
          o.explosion = Number(o.id.slice(4));
        }
        o.rolling = false;
        o.flip = false;
        o.flight = !!o.to && o.kind === 'card';
        o.end =
          shopping && o.group === rack && !o.stakeCoin
            ? { ...o.start, z: o.start.z - 62, k: 0.05 }
            : o.stakeCoin && target.screen === 'bets'
              ? { ...o.start, x: o.start.x + 87, y: o.start.y + 55, z: o.start.z + 74, k: 0.001 }
              : o.group
                ? { ...o.start, x: o.group.source.x, y: o.group.source.y, z: o.group.source.z, k: 0.001 }
                : { ...o.start, y: o.now.y + 70, z: o.now.z + 36, k: 0.001, ...o.to };
      }
    for (const o of pieces.values()) {
      if (o.out && o.molting != null && !o.shed && !reduce.matches && target.screen === 'play') {
        o.shed = true;
        o.startAt = clock + o.shedDelay;
        o.ms = o.shedTime;
        o.flight = true;
        const pile = pieces.get('stock')?.end;
        o.end = { ...o.start, x: pile?.x ?? -130, y: pile?.y ?? 10, z: 46, k: 0.02 };
      }
    }
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    // Commit hit regions immediately, then finish touch dispatch before
    // submitting the next frame to a CPU renderer.
    const defer = software && !!view;
    draw(0, defer);
    if (active || defer) wake();
  }
  function camera(dt) {
    const turning = !!to.eye || Math.abs(from.yaw) > 1.6;
    const t = reduce.matches ? 1 : clamp((clock - changed) / (turning ? 990 : 605));
    if (t < 1) active = true;
    view = {};
    for (const k of ['tilt', 'yaw', 'f', 'd', 'aim', 'center', 'cx']) view[k] = mix(from[k], to[k], ease(t));
    if (water) water.visible = !!to.eye || Math.abs(view.yaw) > 0.1;
    if (panorama !== null) {
      const progress = clamp((clock - panorama) / 3300);
      az = 0.75 * Math.sin(progress * Math.PI * 2) * Math.sin(progress * Math.PI);
      alt = 0.185 * Math.sin(progress * Math.PI);
      if (progress === 1) panorama = null;
      else active = true;
    } else if (!orbit) {
      // Analytic damped spring, including the pan velocity at finger lift.
      const dtSec = Math.min(0.32, dt / 1000),
        decay = Math.exp(-8 * dtSec);
      const c = Math.cos(6 * dtSec),
        sn = Math.sin(6 * dtSec) / 6;
      const spring = (x, v) => [decay * (x * c + (v + 8 * x) * sn), decay * (v * c - (8 * v + 100 * x) * sn)];
      [az, vAz] = spring(az, vAz);
      [alt, vAlt] = spring(alt, vAlt);
      if (Math.abs(az) + Math.abs(alt) + 0.1 * (Math.abs(vAz) + Math.abs(vAlt)) < 0.0006 || reduce.matches)
        az = alt = vAz = vAlt = 0;
      else active = true;
    }
    const smooth = reduce.matches ? 0 : 1 - Math.exp(-dt / 155);
    gazeX += ((hover ? 0 : pointerX) - gazeX) * smooth;
    gazeY += ((hover ? 0 : pointerY) - gazeY) * smooth;
    const yaw = view.yaw + az,
      tilt = Math.max(0.24, Math.min(1.34, view.tilt + alt));
    const dist = view.d * (1 + Math.abs(az) * 0.16 + Math.abs(alt) * 0.2);
    // Fit controls inside the safe region, then extend the same lens around the notch.
    const { sw, sh, ox, oy } = viewport;
    cam.near = Math.min(48, dist * 0.05);
    cam.fov = (2 * Math.atan(sh / (2 * view.f)) * 180) / Math.PI;
    cam.setViewOffset(sw, sh, -ox, -oy, width, height);
    cam.up.set(0, 0, 1);
    cam.position.set(
      view.cx + Math.sin(yaw) * Math.sin(tilt) * dist,
      view.center - Math.cos(yaw) * Math.sin(tilt) * dist,
      view.aim + Math.cos(tilt) * dist
    );
    if (turning && t < 1) {
      // Pivot around the seated viewer, not the distant bobber.
      const eye = (v) =>
        new T.Vector3(
          v.cx + Math.sin(v.yaw) * Math.sin(v.tilt) * v.d,
          v.center - Math.cos(v.yaw) * Math.sin(v.tilt) * v.d,
          v.aim + Math.cos(v.tilt) * v.d
        );
      cam.position.copy(eye(from)).lerp(eye(to), ease(t));
      cam.position.z += Math.sin(t * Math.PI) * 56;
      view.cx = cam.position.x - Math.sin(yaw) * Math.sin(tilt) * dist;
      view.center = cam.position.y + Math.cos(yaw) * Math.sin(tilt) * dist;
      view.aim = cam.position.z - Math.cos(tilt) * dist;
    }
    cam.lookAt(view.cx, view.center, view.aim);
    cam.updateMatrixWorld();
  }
  // A button's invisible keyboard target is the projection of its actual face.
  // Pointer picking below uses the geometry, even from a side view.
  function bounds(o) {
    if (o.kind === 'pond') {
      o.rect = { x: width * 0.5, y: height * 0.43, w: width * 1.07, h: height * 0.89, depth: 0.999 };
      project(o);
      return;
    }
    const x = -o.w / 2,
      w = o.hit || o.w,
      h = o.h;
    const points = [];
    // After a toss any of the six faces may point up. Take the silhouette
    // of the whole cube so the accessible target stays under the same finger.
    const faces =
      o.kind === 'shell' || o.kind === 'whale'
        ? [11, 33]
        : o.kind === 'friend'
          ? [91, 154]
          : o.kind === 'stall'
            ? [0, 32]
            : o.kind === 'die' || o.kind === 'bell'
              ? [-o.d / 2, o.d / 2]
              : [o.d / 2];
    for (const z of faces)
      for (const a of [x, x + w])
        for (const b of [-h / 2, h / 2])
          points.push(new T.Vector3(a, b, z).applyMatrix4(o.mesh.matrixWorld).project(cam));
    const xs = points.map((p) => ((1 + p.x) * width) / 2),
      ys = points.map((p) => ((1 - p.y) * height) / 2);
    const l = Math.min(...xs),
      t = Math.min(...ys),
      r = Math.max(...xs),
      b = Math.max(...ys);
    // Ignore subpixel shimmer in the keyboard/touch rectangles. Raycasts stay exact.
    const prev = o.rect;
    if (
      prev &&
      Math.abs(prev.x - (l + r) / 2) < 1.5 &&
      Math.abs(prev.y - (t + b) / 2) < 1.5 &&
      Math.abs(prev.w - (r - l)) < 2 &&
      Math.abs(prev.h - (b - t)) < 2
    )
      return;
    o.rect = { x: (l + r) / 2, y: (t + b) / 2, w: r - l, h: b - t, depth: points[0].z };
    project(o);
  }
  // Fixed substeps and non-penetration for a vertical stack of chips.
  function gravity(dt) {
    const pile = [...pieces.values()]
      .filter((o) => o.kind === 'coin' && !o.out && !o.mount && !o.street)
      .sort((a, b) => a.end.z - b.end.z);
    for (let pending = Math.min(dt, 1000); pending > 0; pending -= 1000 / 180) {
      const step = Math.min(pending * 0.001, 1 / 180);
      for (let i = 0; i < pile.length; i++) {
        const o = pile[i];
        if (!o.ms || clock - pending < o.startAt) continue;
        o.vz -= 2850 * step;
        o.alt += o.vz * step;
        let min = o.end.z;
        for (let j = 0; j < i; j++) {
          const other = pile[j],
            r = (o.w + other.w) * 0.486;
          if (Math.hypot(o.end.x - other.end.x, o.end.y - other.end.y) < r)
            min = Math.max(min, other.alt + (o.d + other.d) / 2);
        }
        if (o.alt < min) {
          o.alt = min;
          o.vz = o.vz < -70 ? -o.vz * 0.22 : 0;
        }
      }
    }
    for (const o of pile) if (Math.abs(o.vz) > 1) active = true;
  }
  function draw(dt, defer = false) {
    clock += dt;
    for (const [seat, event] of expressions) {
      if (to?.screen !== 'play' || clock - event.time >= duration) expressions.delete(seat);
    }
    active = expressions.size > 0;
    camera(dt);
    gravity(dt);
    hands.start(to.viewer, !reduce.matches && to.screen === 'play');
    const now = reduce.matches ? 0 : clock * 0.001;
    const pier = room.userData.pier;
    if (water?.visible) {
      water.userData.sparkle.position.set(
        6 * Math.sin(now * 1.3),
        3 * Math.cos(now * 2),
        0.2 * Math.sin(now)
      );
    }
    pier.boat.position.x = 224 * Math.sin(now * 0.18 + 0.12) + 90;
    pier.buoys.forEach((m, i) => {
      m.position.z = -258 + 5 * Math.sin(now * 2.62 + i);
      m.rotation.y = 0.18 * Math.sin(now * 2.62 + 0.85 + i);
    });
    pier.boat.position.z = -248 + 5 * Math.sin(now * 2.25);
    pier.boat.rotation.y = 0.055 * Math.cos(now * 2.25);
    pier.beacon.rotation.z = now * 1.6;
    pier.haze.forEach((cloud, i) => (cloud.position.x = (i - 2) * 621 + 215 * Math.sin(now * 0.055 + i)));
    pier.palms.forEach(
      (p, i) => (p.rotation.y = 0.052 * Math.sin(now * 1.3 + i * 0.83) + 0.016 * Math.cos(3.4 * now))
    );
    pier.wakes.forEach((m, i) => {
      m.position.x = 30 * Math.sin(now * 0.88 + 2 * i);
      m.position.y = 7 * Math.cos(now * 1.6 + i);
      m.position.z = -262 + 2 * Math.cos(now * 1.5 + i * 2.1);
    });
    if (rack) {
      const slide = reduce.matches ? 0 : 1 - ease(clamp((clock - rack.born) / 485));
      const { g, point, source } = rack;
      const bounce = Math.max(0, (clock - rack.born - 356) * 0.001);
      const rock = reduce.matches ? 0 : Math.sin(bounce * 20) * Math.exp(-bounce * 11);
      g.rotation.set(-slide * 0.37 + rock * 0.025, 0, slide * 0.085);
      const scale = 1 - slide * 0.88 + rock * 0.014;
      g.scale.setScalar(scale);
      g.position
        .copy(point)
        .multiplyScalar(-scale)
        .applyQuaternion(g.quaternion)
        .add(point.clone().lerp(source, slide));
      if (bounce < 0.63 && !reduce.matches) active = true;
      if (slide > 0) active = true;
    }
    for (const [id, o] of pieces) {
      const t = o.ms ? clamp((clock - o.startAt) / o.ms) : 1;
      if (o.out && t === 1) {
        clean(o);
        if (o.group && o.group !== rack && !o.group.g.children.length) o.group.g.removeFromParent();
        pieces.delete(id);
        continue;
      }
      if (t < 1) active = true;
      const e = ease(t),
        rise = Math.sin(e * Math.PI),
        b = o.now;
      for (const k of ['x', 'y', 'z', 'k']) b[k] = mix(o.start[k], o.end[k], e);
      b.q = o.start.q.clone().slerp(o.end.q, e);

      if (!reduce.matches && !o.out && o.ticketRow != null) {
        const t = clamp((clock - o.entered) / 440);
        if (t < 1) active = true;
        b.x -= Math.cos(t * 4) * 29 * (1 - t) ** 3;
        b.z += 7 * (1 - t) ** 3;
      }
      if (!reduce.matches && !o.out && o.stakeCoin) {
        const t = clamp((clock - o.drop) / 620);
        if (t < 1) active = true;
        b.q.multiply(turn(X, (o.booked ? 2 : 1) * 2 * Math.PI * ease(clamp(t * 1.59))));
        if (o.booked) {
          const reach = Math.sin(t * Math.PI) ** 2;
          // Arc past the bettor's portrait before the chips stack in order.
          const marker = pieces.get('bettor' + to.ticket);
          if (marker) {
            b.x = mix(b.x, marker.end.x, reach * 0.85);
            b.y += reach * 19;
          }
        }
        b.z += o.booked
          ? Math.sin(Math.PI * t) * 67
          : Math.abs(Math.sin(Math.PI * Math.max(0, t - 0.59) * 5)) * 29 * (1 - t);
      }
      if (o.explosion != null) {
        const i = o.explosion,
          a = i * 2.39996;
        // A staggered blast followed by two diminishing impacts on the felt.
        const f = clamp((t - i * 0.009) / 0.922),
          rad = (86 + i * 11) * (1 - (1 - f) ** 2);
        const bounce = f < 0.61 ? f / 0.61 : f < 0.87 ? (f - 0.61) / 0.26 : (f - 0.87) / 0.13;
        const height = f < 0.61 ? 106 + i * 6 : f < 0.87 ? 24 : 5;
        b.x = o.start.x + rad * Math.cos(a);
        b.y = o.start.y + rad * Math.sin(a);
        b.z = mix(o.start.z, 6, clamp(f / 0.61)) + 4 * height * bounce * (1 - bounce);
        b.q = o.start.q
          .clone()
          .multiply(turn(X, (2 + (i % 3)) * Math.PI * 2 * clamp(f / 0.87)))
          .multiply(turn(Z, a * f));
        b.k = o.start.k * (1 - ease(clamp((f - 0.79) / 0.21)));
      }
      if (o.payment) {
        b.z += rise * 115;
        b.q.multiply(turn(X, e * 2 * Math.PI));
      }
      const carried = o.transfer && t < 1 && !o.out && !reduce.matches;
      let flex = 0;
      if (o.shed) {
        const a = 2 * Math.PI * e + o.molting * 0.39;
        b.x += rise * (122 + 59 * Math.sin(a));
        b.y += rise * (76 + 80 * Math.cos(a));
        b.z += rise * 110;
        b.q.multiply(turn(Z, Math.PI * 2 * e));
      } else if (carried) {
        if (o.lane && t > 0) trail(o, t);
        let flight = o;
        if (o.retarget) {
          const p = ease(clamp((clock - o.retarget.at) / Math.max(1, o.startAt + o.ms - o.retarget.at)));
          const end = { ...o.end };
          for (const key of ['x', 'y', 'z', 'k']) end[key] = mix(o.retarget.end[key], end[key], p);
          end.q = o.retarget.end.q.clone().slerp(end.q, p);
          flight = { ...o, end };
        }
        const path = cardPath(pieces, flight, t);
        Object.assign(b, path.b);
        flex = 0.38 * path.arch + 0.16 * Math.sin(3 * Math.PI * t) * Math.sin(Math.PI * t);
      } else if (o.safeRoute && t < 1) {
        // A card travels through the open mouth before turning toward the hand.
        const entering = o.safeRoute === 'in',
          time = entering ? 1 - t : t;
        const inside = entering ? o.end : o.start,
          outside = entering ? o.start : o.end;
        const distance = clamp(time / 0.31),
          p = ease(clamp((time - 0.31) / 0.69));
        const dir = new T.Vector3(0, 0, 1).applyQuaternion(inside.q);
        for (const axis of ['x', 'y', 'z'])
          b[axis] = mix(inside[axis] + dir[axis] * distance * 62, outside[axis], p);
        b.z += Math.sin(p * Math.PI) * 74;
        b.y += (o.bend || 0) * Math.sin(p * Math.PI);
        b.q = inside.q.clone().slerp(outside.q, p);
        b.k = mix(inside.k, outside.k, p);
      } else if (o.flight) {
        if (o.sorting) b.z += rise * 28;
        else arc(o, b, rise);
        if (o.bend) b.y += rise * o.bend;
        if (o.lane) {
          if (t > 0 && t < 1) trail(o, t);
          else clearTrail(o);
          b.k += rise * Math.max(0, 77 / o.w - b.k);
          b.q.multiply(turn(Z, rise * o.lane * 0.2));
        }
      }
      if (o.trail && (!t || t >= 1)) clearTrail(o);
      if (o.flip && !carried) {
        b.z += rise * o.w * 0.48;
        b.q.multiply(turn(o.hiding ? X : new T.Vector3(0, 1, 0), (1 - e) * Math.PI));
      }

      if (o.mesh.userData.erase && (!o.hiding || e > 0.53 || o.out)) {
        const mat = o.mesh.userData.reverse;
        mat.map.image = o.mesh.userData.blank;
        mat.map.needsUpdate = true;
        o.mesh.userData.erase = false;
      }
      if (o.kind === 'coin' && !o.mount && !o.out && !o.street) b.z = o.alt;
      if (o.feeding) {
        const cab = pieces.get(o.insert)?.mesh;
        if (cab) feedPose(b, o.start, cab, t, turn, new T.Vector3(0, 1, 0), T);
      }
      if (o.dispense && t < 1 && !o.out) {
        const cabinet = pieces.get(o.dispense)?.mesh;
        if (cabinet) {
          // Sample the actual working outlet as the lever settles.
          const slot = new T.Vector3(hatch.x, hatch.y, hatch.z + 1)
            .multiplyScalar(cabinet.scale.x)
            .applyQuaternion(cabinet.quaternion)
            .add(cabinet.position);
          const coin = o.kind === 'coin',
            lift = Math.sin(Math.PI * t);
          for (const axis of ['x', 'y', 'z']) b[axis] = mix(slot[axis], o.end[axis], e);
          const k = o.street || 1;
          if (coin) {
            const slide = 1 - (1 - clamp(t / 0.81)) ** 2;
            b.x = mix(slot.x, o.end.x, slide);
            b.y = mix(slot.y, o.end.y, slide);
            b.z = o.end.z + k * dropHeight(t, (slot.z - o.end.z) / k);
          } else b.z += lift * 42 * k;
          b.k = mix(0, o.end.k, ease(clamp(t * 3.2)));
          b.q = cabinet.quaternion.clone().slerp(o.end.q, ease(clamp(t / 0.63)));
          b.q.multiply(turn(X, coin ? Math.PI * 2 * ease(clamp(t / 0.61)) : -1.02 * (1 - e)));
          b.q.multiply(turn(Z, lift * (coin ? o.end.x * 0.0017 : -0.13)));
          if (!coin) flex = 0.36 * lift;
        }
      }
      if (o.roll && !o.out) {
        const samples = o.roll.poses;
        const jump = o.launch ? clamp(t / 0.165) : 1;
        const p = (o.rolling ? (o.launch ? clamp((t - 0.165) / 0.835) : t) : 1) * (samples.length - 1);
        const i = Math.floor(p),
          a = samples[i],
          next = samples[Math.min(i + 1, samples.length - 1)];
        const rotation = a.q.clone().slerp(next.q, p - i);
        b.q.copy(o.start.q).slerp(rotation, ease(jump));
        const dx = mix(a.dx, next.dx, p - i),
          dy = mix(a.dy, next.dy, p - i);
        b.x = mix(o.start.x, o.end.x + o.w * dx * 0.38 * (1 - e), jump);
        b.y = mix(o.start.y, o.end.y + o.w * dy * 0.38 * (1 - e), jump);
        b.z = mix(o.start.z, o.end.z + o.w * Math.max(0, mix(a.h, next.h, p - i) - 0.5), 1 - (1 - jump) ** 2);
      }
      if (drag?.id === id && (o.insert || o.stakeTarget)) {
        const f = view.d / view.f;
        b.x += drag.dx * f * 0.81;
        b.z -= drag.dy * f * 0.64;
        b.y -= drag.dy * f * 0.48;
        b.q.multiply(turn(X, 0.34));
      } else if (drag?.id === id) {
        b.x += ((drag.dx * view.d) / view.f) * 0.87;
        b.z -= ((drag.dy * view.d) / view.f) * 0.65;
        b.z = Math.max(o.end.z + 13, b.z);
        b.y -= 28 + drag.dy * 0.38;
        b.q.multiply(turn(X, -0.21));
      }
      const mesh = o.mesh;
      if (!reduce.matches && o.hiddenHand && !o.out && t === 1) {
        const phase = now * 2.85 + o.seat * 2;
        b.z -= Math.cos(phase) * (o.passed ? 0.7 : 1.6);
        b.q.multiply(turn(X, Math.sin(phase) * 0.014));
      }
      if (o.impact && !reduce.matches) {
        const p = clamp((clock - o.impact.at) / 390);
        if (p < 1) active = true;
        else o.impact = null;
        if (p > 0 && p < 1 && t > 0.96) {
          const tilt = o.impact.k * Math.sin(p * 13) * (1 - p) ** 3;
          b.z += Math.abs(tilt) * 5;
          b.x += o.impact.side * tilt * 3;
          b.q.multiply(turn(X, tilt * 0.087));
          flex += tilt * 0.31;
        }
      }
      if (mesh.userData.bend) {
        if (drag?.id === id) flex = 0.29 * Math.tanh(-drag.dy / 64);
        else if (!carried && o.flight && t < 1) flex = 0.24 * rise;
        mesh.userData.bend(flex);
      }
      const preview = o.kind === 'reaction' && o.face < 6;
      const em = (mesh.userData.rig || o.id === 'moods' || o.id === 'myToken') && expressions.get(o.seat);
      const phase = reduce.matches
        ? 0.5
        : em
          ? clamp((clock - em.time) / duration)
          : preview
            ? 0.5 + 0.18 * Math.sin(now * 1.6 + o.face)
            : 0;
      const face = preview ? o.face : (em?.face ?? -1);
      if (mesh.userData.portrait) {
        pose(o, 1200, null, reduce.matches ? 1000 : clock, 0, gazeX, gazeY, face, phase);
      }
      if (mesh.userData.rig) {
        const cue = reactions.get(o.seat);
        const elapsed = cue ? clock - cue.time : 1200;

        const reaction = clock - ringAt;
        const near = ringSeat === o.seat;
        const jump = reaction - (near ? 0 : 80 + o.seat * 22);
        const alert = jump >= 0 && jump < 1200;
        o.sleep = mix(
          o.previousSleep,
          Number(!!o.passed),
          reduce.matches ? 1 : ease(clamp((clock - o.sleepAt) / 780))
        );
        const snooze = o.sleep * (alert ? 1 - Math.sin((Math.PI * jump) / 1200) : 1);
        pose(
          o,
          alert ? jump : elapsed,
          alert ? (near ? 'wave' : 'startle') : cue?.mood,
          reduce.matches ? 1000 : clock,
          cue?.mood === 'yawn' ? snooze * ease(clamp((elapsed - 580) / 601)) : snooze,
          gazeX,
          gazeY,
          face,
          phase
        );
        const answer = mesh.userData.answer;
        if (answer && !reduce.matches) {
          const p = clamp((clock - answer.at) / 1410),
            w = Math.sin(Math.PI * p) ** 2;
          const head = mesh.userData.rig.head;
          head.rotation.z += Math.tanh((answer.x - o.end.x) / 200) * w * 0.46;
          head.rotation.x += w * 0.21 * Math.sin(p * Math.PI * (answer.face === 3 ? 3 : 6));
          if (answer.face === 0 || answer.face === 1) head.position.z += w * 7 * Math.abs(Math.sin(p * 13));
          if (p >= 1) delete mesh.userData.answer;
          else active = true;
        }
        if (o.rub && !reduce.matches) {
          const f = clamp((clock - o.rub.at) / 520);
          mesh.userData.rig.head.rotation.y += o.rub.dx * (1 - f) ** 2 * 0.24;
        }
        if (!reduce.matches && (reaction < 1500 || clock - o.sleepAt < 780)) active = true;
        if (elapsed < 1200) active = true;
        else reactions.delete(o.seat);
      }
      mesh.position.set(b.x, b.y, b.z);
      mesh.quaternion.copy(b.q);

      if (o.out && o.turnPage) {
        const pivot = (o.w * b.k) / 2;
        mesh.translateZ(2.4);
        mesh.translateX(-pivot);
        mesh.rotateY(-Math.PI * 0.64 * e);
        mesh.translateX(pivot);
        mesh.scale.setScalar(b.k * (1 - clamp((t - 0.76) / 0.24)));
        continue;
      }
      if (mesh.userData.switch) {
        const t = reduce.matches ? 1 : clamp((clock - o.changeAt) / 282);
        const slider = mesh.userData.switch;
        slider.position.x =
          mix(o.previous, o.on ? 22 : -22, ease(t)) +
          (o.on ? 1 : -1) * Math.sin(t * 8) * Math.sin(t * Math.PI) * 2;
        slider.rotation.z = t * Math.PI * 2;
        if (t < 1) active = true;
      }
      if (mesh.userData.gull) {
        const { head, wings } = mesh.userData.gull;
        const t = reduce.matches ? 1 : clamp((clock - (mesh.userData.takeoff ?? -5000)) / 2150);
        const flight = Math.sin(t * Math.PI);
        const idle = reduce.matches ? 0 : Math.pow(Math.max(0, Math.cos(now * 1.34)), 12);
        if (t < 1) active = true;
        mesh.translateX((o.street || 0.51) * 216 * flight * flight);
        mesh.translateY(28 * flight + idle * 2.2);
        mesh.translateZ(flight * 63);
        const p = reduce.matches ? 1 : clamp((clock - o.cueAt) / 1170);
        const beat = Math.sin(Math.PI * p) ** 2;
        const win = o.result >= 0 || o.booked;
        const shrug = o.result < 0;
        const clap = win ? beat * (0.72 - 0.55 * Math.cos(8 * Math.PI * p)) : 0;
        const hop = Math.sin(Math.PI * e);
        if (p < 1) active = true;
        mesh.translateZ(74 * hop + clap * 19);
        mesh.translateY(28 * hop + clap * 8);
        mesh.rotateZ(shrug ? beat * 0.31 : clap * -0.14);
        mesh.rotateZ(0.28 * Math.sin(t * 2 * Math.PI));
        head.rotation.z = 0.14 * Math.sin(now * 1.4) + 0.22 * idle;
        head.rotation.y = 0.25 * Math.sin(now * 2.1);
        head.rotation.x = 0.12 * idle - 0.12 * flight + 0.28 * clap + 0.32 * beat * (shrug ? 1 : 0.32);
        if (o.result != null) head.rotation.y -= 0.46;
        else if (o.watch != null) head.rotation.y += 0.27 * (o.watch + 1) * beat;
        if (shrug) head.rotation.y += Math.sin(p * 6 * Math.PI) * beat * 0.39;
        wings.forEach(
          (wing, i) =>
            (wing.rotation.z =
              (i ? 1 : -1) *
              (-1.23 +
                0.88 * hop +
                1.16 * clap +
                (shrug ? 0.81 * beat : 0) +
                (o.result != null && !i ? 0.72 : 0) +
                0.16 * idle +
                flight * (1.6 + Math.sin(t * Math.PI * 16) * 1.05)))
        );
      }
      if (mesh.userData.lights)
        mesh.userData.lights.forEach((bank, i) => {
          const shine = (1 + Math.sin(now * 5.8 - i * Math.PI * 0.5)) * 0.5;
          bank.material.emissive.setRGB(shine * 0.68, shine * 0.41, shine * 0.13);
          bank.material.color.setScalar(0.56 + 0.53 * shine);
        });
      if (!reduce.matches && !o.out) {
        if (o.id.startsWith('hero')) {
          const wave = Math.sin(now * 1.84 + o.x * 0.015);
          mesh.translateY(3.6 * wave);
          mesh.rotateZ(0.029 * wave);
        }

        if (o.id === 'stock' && o.cmd && !drag) mesh.rotateZ(0.012 * Math.sin(now * 2.45));
      }
      if (mesh.userData.calf) {
        const { body, tail, drops } = mesh.userData.calf;
        const t = reduce.matches ? 1 : clamp((clock - (mesh.userData.takeoff ?? -5000)) / 1120);
        const lift = Math.sin(t * Math.PI);
        body.position.set(0, lift * 14, 23 + 2 * Math.sin(now * 2.45) + lift * 31);
        body.rotation.z = 0.08 * Math.sin(now * 2.8) + Math.PI * 2 * ease(t);
        body.rotation.y = 0.21 * Math.sin(now * 1.85);
        tail.rotation.z = 0.44 * Math.sin(now * 5 + t * 13);
        drops.forEach((drop, i) => {
          const tick = clamp((t - 0.32 - i * 0.026) * 1.95);
          drop.visible = tick > 0 && tick < 1;
          drop.position.set(
            (i - 3) * 12 * tick,
            12 + Math.sin(tick * Math.PI) * (40 - 5 * Math.abs(i - 3)),
            12 + 24 * (1 - tick)
          );
          drop.rotation.z = (3 - i) * tick * 0.6;
        });
        if (!reduce.matches && !o.out) active = true;
      }
      if (mesh.userData.fishing) {
        mesh.userData.fishing(
          o,
          now,
          reduce.matches ? 4 : (clock - o.since) / 1000,
          reduce.matches,
          reduce.matches || !o.lift ? 2 : (clock - o.lift.at) / 1000
        );
        if (!reduce.matches) active = true;
      }
      if (mesh.userData.aquarium)
        swimBowl(mesh.userData.aquarium, now, Math.sin(Math.PI * clamp((clock - changed) / 850)));
      if (mesh.userData.casino && driveCabinet(o, clock, reduce.matches, pressed)) active = true;
      if (mesh.userData.vault) {
        const { door, dial, lamp, at, start, hold } = mesh.userData.vault;
        const elapsed = clock - at;
        const speed = o.fast ? 0.55 : 1;
        const opening = o.open || (!reduce.matches && elapsed < hold);
        const t = reduce.matches ? 1 : clamp((opening ? elapsed : elapsed - hold) / (330 * speed));
        const angle = 1.94;
        const progress = opening && mesh.userData.vault.preview ? clamp(elapsed / (190 * speed)) : t;
        door.rotation.y = mix(!opening && hold ? angle : start, opening ? angle : 0, ease(progress));
        const swing = Math.sin(progress * Math.PI) * Math.sin(progress * 8.4);
        if (!reduce.matches) {
          door.rotation.y += (opening ? 1 : -1) * swing * 0.107;
          // Spring-loaded dial lags the door, then clicks into its detent.
          dial.rotation.z = -1.3 * door.rotation.y + swing * (opening ? -0.69 : 0.69);
        } else dial.rotation.z = -1.3 * door.rotation.y;
        lamp.visible = o.stored != null && (reduce.matches || elapsed >= hold);
        if (!reduce.matches && (t < 1 || elapsed < hold)) active = true;
      }
      if (o.kind === 'reaction' && !reduce.matches && !o.out) {
        mesh.translateZ(Math.sin(now * 3 + o.face) * 1.45);
        mesh.rotateZ(Math.sin(now * 2 + o.face) * 0.055);
      }
      if (mesh.userData.bell) {
        const { dome, button, waves } = mesh.userData.bell;
        const p = clamp((clock - ringAt) / 980);
        if (p < 1) active = true;
        dome.rotation.x = Math.sin(p * 39) * 0.112 * (1 - p) ** 2;
        button.rotation.y = -dome.rotation.y * 0.55;
        dome.rotation.y = Math.sin(p * 52) * 0.23 * (1 - p) ** 2;
        button.position.z =
          pressed === id ? -6 : -7 * Math.sin(Math.PI * clamp(p * 5)) + 2.3 * Math.sin(p * 45) * (1 - p) ** 3;
        waves.forEach((wave, i) => {
          const r = clamp((p - i * 0.135) / 0.66);
          wave.visible = r > 0 && r < 1;
          wave.position.z = 5 + r * 30;
          wave.scale.set(1 + r * 1.55, 1 + r * 1.55, 1 - r);
        });
      }
      if (mesh.userData.stacks && !reduce.matches) {
        mesh.userData.stacks.forEach((stack, i) => {
          const t = clamp((clock - o.payday - 120 - i * 75) / 545);
          const wobble = Math.sin(t * Math.PI * 3) * (1 - t) ** 2;
          stack.position.z = Math.sin(Math.PI * t) * 5;
          stack.position.x = 2.5 * wobble;
          stack.rotation.y = wobble * 0.11;
          if (t < 1) active = true;
        });
      }
      if (o.cmd === 'flipCoin') {
        const p = clamp(
          (clock -
            coinsAt -
            (o.mount ? (Number(o.id.slice(6)) % 10) * 47 : (4 - Number(o.id.slice(4))) * 58)) /
            840
        );
        if (p < 1) active = true;
        const arc = Math.sin(Math.PI * p);
        mesh.translateZ(arc * (o.mount ? 49 : 94 + Number(o.id.slice(4)) * 11));
        mesh.rotateX(ease(p) * Math.PI * 2);
      }
      if (!reduce.matches && !o.out && !drag) {
        const h = hover === id && o.cmd ? 1 : 0;
        o.hover += (h - o.hover) * (1 - Math.exp(-dt / 83));
        if (Math.abs(o.hover - h) > 0.012) active = true;
        if (
          o.hover > 0.005 &&
          !o.anchored &&
          ['key', 'card', 'casino', 'die', 'coin', 'marker', 'reaction'].includes(o.kind)
        ) {
          mesh.translateZ(o.hover * (o.kind === 'card' ? 9 : 4));
          mesh.rotateX(o.hover * 0.04);
        }
        if (o.release != null && o.kind === 'key') {
          const t = clamp((clock - o.release) / 440);
          if (t < 1) active = true;
          mesh.translateZ(-3.4 * Math.cos(t * 12) * Math.exp(-t * 6));
        }
      }
      if (pressed === id && !drag && !o.anchored && o.kind !== 'bell')
        mesh.translateZ(o.kind === 'key' ? -3.5 : 4);
      mesh.scale.setScalar(Math.max(0.0001, b.k));

      if (o.id === 'moods' && em && !reduce.matches) {
        const rise = Math.sin(phase * Math.PI) ** 0.65;
        // Leave space for the rim as the medal leans towards the camera.
        mesh.scale.multiplyScalar(1 + rise * (to.wide ? 0.43 : 0.27));
        if (!to.wide) mesh.translateX(13 * rise);
        mesh.translateZ(32 * rise);
      }
      const pay = mesh.userData.earning;
      if (pay && !o.out) {
        if (pay.first == null) {
          const p = clamp((clock - pay.time) / (600 * pay.ms)),
            f = ease(p),
            arch = Math.sin(f * Math.PI);
          mesh.position.set(
            mix(pay.from.x, b.x, f) - 42 * arch,
            mix(pay.from.y, b.y, f),
            mix(pay.from.z, b.z, f) + arch * 94
          );
          mesh.rotateX((1 - f) * Math.PI * 2);
          mesh.scale.multiplyScalar(Math.min(1, 6 * p));
          if (p < 1) active = true;
          if (p === 1) delete mesh.userData.earning;
        } else if (earn(pieces, hands, o, pay, clock)) active = true;
      }
      if (!reduce.matches && !o.out && !drag) {
        if (o.pulse != null) {
          const phase = clamp((clock - o.pulse - (o.beat || 0) * 88) / 1050);
          if (phase < 1) active = true;
          const lift = Math.sin(phase * Math.PI * 2) ** 2;
          if (o.cue === 'draw') {
            mesh.position.z += lift * 12;
            mesh.rotateZ(lift * 0.056);
          } else if (o.cue) {
            mesh.translateY(lift * 9);
            mesh.rotateZ(lift * 0.04);
          } else if (o.unread) {
            mesh.scale.multiplyScalar(1 + lift * 0.12);
            mesh.rotateZ(0.15 * lift);
          } else mesh.rotateZ(ease(phase) * 2 * Math.PI);
        }
        if (o.shake != null) {
          const phase = clamp((clock - o.shake) / 355);
          if (phase < 1) active = true;
          mesh.position.x += Math.sin(phase * Math.PI * 6) * (1 - phase) * 7;
        }
      }
      const spin = mesh.userData.flick;
      if (spin) {
        const slot = mesh.userData.tokens?.at(-1);
        const token = slot?.token ?? mesh;
        const p = reduce.matches || o.out ? 1 : clamp((clock - spin.start) / spin.duration);
        if (slot && !pay) {
          token.position.set(slot.x, 0, slot.z);
          token.quaternion.identity();
        }
        if (p >= 1 || pay) delete mesh.userData.flick;
        else {
          const height = ease(clamp((clock - spin.at) / 141));
          const drop = ease(clamp((p - 0.38) / 0.62));
          const precession = spin.omega * p * (1.45 - 0.45 * p);
          const tilt = height * (1 - drop) * (1.39 + 0.081 * Math.sin(2 * precession));
          // Keep the rim tangent to the stack as the wobble speeds up.
          const radius = (slot?.width || o.w * b.k) * 0.49;
          token.translateZ(Math.sin(tilt) * radius);
          token.rotateZ(spin.phase + precession);
          token.rotateX(tilt);
          token.rotateZ(-ease(p) * (spin.phase + spin.omega));
          active = true;
        }
      }
      if (o.kind === 'card' && !o.mount && !o.street) hands.card(o, t, drag?.id === id);
    }
    if (fx) {
      if (fx.draw(clock - fx.start)) active = true;
      else stopEffect();
    }
    hands.finish(pieces, to);
    if (defer) scene.updateMatrixWorld();
    else {
      // Cache the settled scene's depth map with reduced motion. Always
      // draw the final pose after an animation or after releasing the pointer.
      const moving = !!(active || pressed || drag);
      render.shadowMap.autoUpdate = shadowsDirty || moving || (!reduce.matches && !orbit);
      shadowsDirty = moving;
      contacts(pieces, room.userData.felt);
      render.render(scene, cam);
    }
    for (const o of pieces.values()) if (o.cmd && !o.out) bounds(o);
  }
  function pick(x, y) {
    ray.setFromCamera({ x: (x * 2) / width - 1, y: 1 - (y * 2) / height }, cam);
    let best,
      dist = Infinity;
    for (const o of pieces.values()) {
      if (!o.cmd || o.out || o.kind === 'pond') continue;
      const hit = ray.intersectObject(o.mesh, true)[0];
      if (hit && hit.distance < dist) {
        dist = hit.distance;
        best = o;
      }
    }
    return best || (to.eye ? pieces.get('cast') : undefined);
  }
  // On software WebGL a second frame in flight can block the next input.
  // Yield only after sustained slow frames. Pointer events can still wake the
  // table immediately and animation time continues to follow the RAF clock.
  let frameCost = 0;
  function requestTick() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick(time) {
    frame = 0;
    if (document.hidden) return;
    const elapsed = last ? Math.max(0, time - last) : 0;
    const busy = active;
    draw(Math.min(260, elapsed));
    last = time;
    frameCost = software && busy && active ? Math.min(360, 0.52 * elapsed + 0.48 * frameCost) : 0;
    clearTimeout(nap);
    if (active) {
      if (frameCost > 76 && !drag) nap = setTimeout(requestTick, Math.min(134, frameCost * 0.41));
      else requestTick();
    } else if (!reduce.matches) nap = setTimeout(requestTick, software ? 132 : 25);
  }
  function wake() {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  let next = 0,
    nap;
  setInterval(() => {
    if (document.hidden || reduce.matches || !['play', 'menu'].includes(to?.screen)) return;
    const seats = [...pieces.values()].filter((o) => o.kind === 'friend' && !o.out);
    if (!seats.length) return;
    const { seat } = seats[next++ % seats.length];
    if (!reactions.has(seat) && !expressions.has(seat) && !pieces.get('friend' + seat)?.passed)
      react(seat, 'idle');
  }, 3450);
  document.addEventListener('visibilitychange', wake);
  return {
    resize,
    present,
    wake,
    pick,

    aim(x, y) {
      ray.setFromCamera({ x: x * 2 - 1, y: 1 - y * 2 }, cam);
      const { origin, direction } = ray.ray;
      if (direction.z >= -1e-5) return;
      const point = ray.ray.at((-175 - origin.z) / direction.z, new T.Vector3());
      return {
        x: Math.max(-145, Math.min(145, -point.x)),
        y: Math.max(233, Math.min(568, to.shore - point.y)),
      };
    },
    webgl: true,
    award(seat, amount) {
      gainPending = { seat, amount };
    },
    move(routes) {
      nextMove = routes;
    },
    roll() {
      const item = pieces.get('cube');
      const roll = spareRoll || toss();
      spareRoll = null;
      reserve();
      if (item) {
        Object.assign(item, {
          start: { ...item.now },
          startAt: clock,
          ms: reduce.matches ? 0 : roll.poses.length / 0.124,
          launch: true,
          rolling: true,
          roll,
        });
        wake();
      }
      return roll;
    },
    ring(seat) {
      ringAt = reduce.matches ? -Infinity : clock;
      ringSeat = seat;
      wake();
    },
    flick(id, dx, dt) {
      const top = pieces.get(id?.startsWith('gold') ? 'gold4' : id);
      if (!top || top.out || reduce.matches || top.mesh.userData.earning) return;
      const data = top.mesh.userData;
      const spin = (data.flick ??= { at: clock, phase: 0, previous: 0 });
      const strength = clamp(Math.abs(dx) / Math.max(60, dt) + 0.19);
      spin.start = clock;
      spin.duration = 1010 + 1140 * strength;
      spin.phase += (dx - spin.previous) * 0.032;
      spin.previous = dx;
      spin.omega = Math.sign(dx) * Math.PI * (5 + 10 * strength);
      wake();
    },
    flipCoins() {
      coinsAt = reduce.matches ? -Infinity : clock;
      wake();
    },
    nudge(id, hints = false) {
      for (const piece of pieces.values()) {
        if (piece.id === id) piece.shake = clock;
        if (hints && piece.cue) piece.pulse = clock;
      }
      wake();
    },
    emote,
    wave: (i) => react(i, 'wave'),
    dance: () => react(7, 'win'),
    stroke(i, dx) {
      if (reduce.matches) return;
      const cue = reactions.get(i);
      if (cue?.mood !== 'stroke' || clock - cue.time > 860) react(i, 'stroke');
      else cue.time = Math.max(cue.time, clock - 480);
      const o = pieces.get('friend' + i);
      if (o) o.rub = { dx: Math.max(-1, Math.min(1, dx / 39)), at: clock };
      wake();
    },
    animate(g, me, fast) {
      stopEffect();

      const source = pieces.get(nextMove?.hero);
      if (source) {
        clearTrail(source);
        pieces.delete(source.id);
      }
      fx = performanceFor(scene, g, me, pieces, reduce.matches, fast, source, hands);
      fx.start = clock;
      react(g.fx.actor, g.fx.blocked ? 'loss' : g.fx.k === 0 ? 'sneak' : 'wave');
      if (g.fx.target != null) react(g.fx.target, g.fx.blocked ? 'wave' : 'loss');
      wake();
    },
    advance: (ms) => draw(ms),
    point: (id, x, y) => {
      if (reduce.matches) return;
      pointerX = x;
      pointerY = y;
      if (id !== hover) {
        hover = id;
        wake();
      }
    },
    press: (id) => {
      if (!id && pressed && pieces.has(pressed)) pieces.get(pressed).release = clock;
      pressed = id;
      if (!reduce.matches) wake();
    },
    drag: (id, dx, dy) => {
      if (!id && !drag) return;
      drag = id ? { id, dx, dy } : null;
      wake();
    },
    breach() {
      const whale = pieces.get('whale');
      if (whale) whale.mesh.userData.takeoff = clock;
      wake();
    },
    gull() {
      const bird = pieces.get('gull');
      if (bird) bird.mesh.userData.takeoff = clock;
      wake();
    },
    tour: () => {
      panorama = clock;
      wake();
    },
    look: (dx, dy) => {
      panorama = null;
      const time = performance.now();
      const elapsed = time - lookTime;
      const oldAz = az,
        oldAlt = alt,
        was = orbit;
      orbit = dx != null;
      if (orbit) {
        lookTime = time;
        az = Math.min(1.08, Math.max(-1.08, (dx * 2.08) / width));
        alt = Math.min(0.53, Math.max(-0.69, (-dy * 1.45) / height));
        const gain = was ? 1000 / Math.max(12, elapsed) : 0;
        vAz = Math.max(-2.8, Math.min(2.8, (az - oldAz) * gain));
        vAlt = Math.max(-1.4, Math.min(1.4, (alt - oldAlt) * gain));
      } else if (elapsed > 90 || reduce.matches) {
        vAz = vAlt = 0;
        if (reduce.matches) az = alt = 0;
      }
      wake();
    },
    debug: () => ({
      projection: 'perspective',
      focus: [view.cx, view.center, view.aim].map((x) => Math.round(x)),
      distance: Math.round(view.d),
      grips: hands.contacts,
      expressions: Array.from(expressions, ([seat, { face }]) => [seat, face]),
      characters: Array.from(pieces.values())
        .filter((o) => !o.out && (o.kind === 'friend' || o.id === 'moods'))
        .map((o) => {
          const { animal, hat, clothes, face, accessory } = o.look || {};
          return [o.id, animal, hat, clothes, face, accessory];
        }),
      effect: fx?.label,
      tilt: view.tilt + alt,
      yaw: view.yaw + az,
      triangles: render.info.render.triangles,
      drawCalls: render.info.render.calls,
    }),
  };
}
