import { performanceFor, pose } from './effects.js';
import * as T from './assets/table.min.js';
import { studio, solid, canvas, dispose, setSoftwareRendering } from './studio.js';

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
    const align = new T.Quaternion().setFromUnitVectors(normal(sides.find((v) => v[3] === face)), normal(side));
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
  if (o.kind === 'die' && !o.roll) q.premultiply(turn(Z, -0.27));
  if (rig) {
    const a = turn(X, rig.pitch);
    v.multiplyScalar(rig.k || 1)
      .applyQuaternion(a)
      .add(new T.Vector3(rig.x, rig.y, rig.z));
    q.premultiply(a);
  }
  return { x: v.x, y: v.y, z: v.z, q, k: (rig?.k || 1) * (o.scale || 1) };
}
export function createTable(el, project) {
  let width,
    height,
    room,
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
    orbit,
    panorama = null,
    rack,
    az = 0,
    alt = 0;
  const options = { alpha: false, preserveDrawingBuffer: true };
  const hardware = el.getContext('webgl2', { ...options, antialias: true, failIfMajorPerformanceCaveat: true });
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
  const sun = new T.DirectionalLight(0xfff1e3, 2.16);
  sun.position.set(-475, -315, 920);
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
  const sky = new T.HemisphereLight('#fff9f3', '#ffe4c3', 1.53);
  sky.position.set(0, -0.4, 1);
  const fill = new T.DirectionalLight(0xe4faff, 0.73);
  fill.position.set(310, 512, 295);
  scene.background = new T.Color('#ffda94');
  scene.add(sun, sky, fill);
  const clean = (o) => dispose(o.mesh);
  function resize(w, h) {
    if (width === w && height === h) return;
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
    return { g, point: new T.Vector3(b.x, b.y, b.z), born: clock };
  }
  let fx;
  const reactions = new Map();
  function react(i, mood) {
    if (reduce.matches) return;
    reactions.set(i, { time: clock, mood });
    wake();
  }
  function stopEffect() {
    fx?.dispose();
    fx = null;
  }
  function present(list, target) {
    if (!['play', 'win'].includes(target.screen)) stopEffect();

    pressed = null;
    drag = null;
    orbit = null;
    panorama = null;
    if (!room) {
      room = studio(target.wide, target.span);
      scene.add(room);
    }
    if (!view || target.screen !== to.screen || target.aim !== to.aim) {
      from = view || { ...target, tilt: target.tilt + 0.135, yaw: target.yaw + 0.155, d: target.d + 95 };
      changed = clock;
    }
    const change = !view || target.screen !== to.screen;
    if (change) {
      if (rack) {
        for (const [key, o] of [...pieces]) {
          if (o.group !== rack) continue;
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
      if (o.kind === 'friend' && old && o.passed !== old.passed) react(o.seat, o.passed ? 'loss' : 'wave');
      if (
        o.kind === 'friend' &&
        old &&
        ((!old.active && o.active) || o.count !== old.count) &&
        !reactions.has(o.seat)
      )
        react(o.seat, 'turn');
      const same = old && o.tag === old.tag && old.w === o.w && old.h === o.h && old.d === o.d;
      if (same) o.mesh = old.mesh;
      else {
        if (old) clean(old);
        build(o);
      }
      if (o.mount) {
        o.group = rack;
        rack.g.add(o.mesh);
      }
      const end = location(o, target.buttons);
      const entry = o.mount
        ? end
        : o.kind === 'friend'
          ? { ...end, z: end.z - 54 }
          : { ...end, y: end.y + 26, z: end.z + 56 };
      const start =
        old?.now ||
        (o.from ? (o.mount ? location({ ...o, ...o.from }, target.buttons) : { ...end, ...o.from }) : entry);
      const travel = Math.hypot(start.x - end.x, start.y - end.y, start.z - end.z);
      const rolling = o.roll && o.roll !== old?.roll;
      if (old && !old.out) o.flip = false;
      if (old && !same && o.id.startsWith('hero')) o.flip = true;
      const flight = !o.mount && travel > 42 && o.kind === 'card';
      const ms = reduce.matches
        ? 0
        : rolling
          ? o.roll.poses.length / 0.15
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
        startAt: clock + (ms ? o.delay || 0 : 0),
        ms,
      });
      if (o.kind === 'coin') {
        o.alt = ms ? (old?.alt ?? start.z + (o.delay || 0) * 0.24) : end.z;
        o.vz = old?.vz || 0;
      }
      pieces.set(o.id, o);
    }
    for (const [id, o] of pieces)
      if (!seen.has(id) && !o.out) {
        o.out = true;
        o.start = { ...o.now };
        o.startAt = clock;
        const conceal =
          target.screen === 'pass' || target.screen === 'menu' || (o.drag && target.screen !== 'play');
        o.ms = reduce.matches || conceal || o.transient ? 0 : 285;
        o.rolling = false;
        o.flip = false;
        o.flight = !!o.to && o.kind === 'card';
        o.end = o.group
          ? { ...o.start, x: o.start.x - 570, z: o.start.z + 100 }
          : { ...o.start, y: o.now.y + 70, z: o.now.z + 36, k: 0.001, ...o.to };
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
    const t = reduce.matches ? 1 : clamp((clock - changed) / 605);
    if (t < 1) active = true;
    view = {};
    for (const k of ['tilt', 'yaw', 'f', 'd', 'aim', 'center']) view[k] = mix(from[k], to[k], ease(t));
    if (panorama !== null) {
      const progress = clamp((clock - panorama) / 3300);
      az = 0.75 * Math.sin(progress * Math.PI * 2) * Math.sin(progress * Math.PI);
      alt = 0.185 * Math.sin(progress * Math.PI);
      if (progress === 1) panorama = null;
      else active = true;
    } else if (!orbit) {
      const decay = Math.exp(-dt / 128);
      az *= decay;
      alt *= decay;
      if (Math.abs(az) + Math.abs(alt) < 0.001) {
        az = 0;
        alt = 0;
      } else active = true;
    }
    const yaw = view.yaw + az,
      tilt = Math.max(0.24, Math.min(1.34, view.tilt + alt));
    const dist = view.d * (1 + Math.abs(az) * 0.16 + Math.abs(alt) * 0.2);
    cam.fov = (2 * Math.atan(height / (2 * view.f)) * 180) / Math.PI;
    cam.up.set(0, 0, 1);
    cam.position.set(
      Math.sin(yaw) * Math.sin(tilt) * dist,
      view.center - Math.cos(yaw) * Math.sin(tilt) * dist,
      view.aim + Math.cos(tilt) * dist
    );
    cam.lookAt(0, view.center, view.aim);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  // A button's invisible keyboard target is the projection of its actual face.
  // Pointer picking below uses the geometry, even from a side view.
  function bounds(o) {
    const x = -o.w / 2,
      w = o.hit || o.w,
      h = o.h;
    const points = [];
    // After a toss any of the six faces may point up. Take the silhouette
    // of the whole cube so the accessible target stays under the same finger.
    const faces =
      o.kind === 'friend'
        ? [91, 154]
        : o.kind === 'stall'
          ? [0, 32]
          : o.kind === 'die'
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
    o.rect = { x: (l + r) / 2, y: (t + b) / 2, w: r - l, h: b - t, depth: points[0].z };
    project(o);
  }
  // Fixed substeps and non-penetration for a vertical stack of chips.
  function gravity(dt) {
    const pile = [...pieces.values()]
      .filter((o) => o.kind === 'coin' && !o.out && !o.mount)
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
    active = false;
    camera(dt);
    gravity(dt);
    if (rack) {
      const slide = reduce.matches ? 0 : 1 - ease(clamp((clock - rack.born) / 485));
      const { g, point } = rack;
      g.rotation.set(slide * 0.11, 0, slide * 0.145);
      g.position.copy(point).applyQuaternion(g.quaternion).negate().add(point);
      g.position.x += slide * (from.screen === to.screen ? 32 : 420);
      g.position.z += slide * 94;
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
      if (o.flight) b.z += rise * 82;
      if (o.flip) {
        b.z += rise * o.w * 0.48;
        b.q.multiply(turn(new T.Vector3(0, 1, 0), (1 - e) * Math.PI));
      }
      if (o.kind === 'coin' && !o.mount && !o.out) b.z = o.alt;
      if (o.roll && !o.out) {
        const pose = o.roll.poses[Math.floor((o.roll.poses.length - 1) * (o.rolling ? t : 1))];
        const final = o.roll.poses.at(-1);
        b.x += o.w * (pose.dx - final.dx) * 0.32 * (1 - e);
        b.y += o.w * (pose.dy - final.dy) * 0.32 * (1 - e);
        b.z += o.w * Math.max(0, pose.h - 0.5);
        b.q.copy(pose.q);
      }
      if (drag?.id === id) {
        b.x += ((drag.dx * view.d) / view.f) * 0.87;
        b.z -= ((drag.dy * view.d) / view.f) * 0.65;
        b.z = Math.max(o.end.z + 13, b.z);
        b.y -= 28 + drag.dy * 0.38;
        b.q.multiply(turn(X, -0.21));
      }
      const mesh = o.mesh;
      if (mesh.userData.rig) {
        const cue = reactions.get(o.seat);
        const elapsed = cue ? clock - cue.time : 1200;
        pose(o, elapsed, cue?.mood);
        if (elapsed < 1200) active = true;
        else reactions.delete(o.seat);
      }
      mesh.position.set(b.x, b.y, b.z);
      mesh.quaternion.copy(b.q);
      if (pressed === id && !drag) mesh.translateZ(o.kind === 'key' ? -3.5 : 4);
      mesh.scale.setScalar(Math.max(0.0001, b.k));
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
    }
    if (fx) {
      if (fx.draw(clock - fx.start)) active = true;
      else stopEffect();
    }
    render.shadowMap.autoUpdate = !(orbit && !active);
    if (defer) scene.updateMatrixWorld();
    else render.render(scene, cam);
    for (const o of pieces.values()) if (o.cmd && !o.out) bounds(o);
  }
  function pick(x, y) {
    ray.setFromCamera({ x: (x * 2) / width - 1, y: 1 - (y * 2) / height }, cam);
    let best,
      dist = Infinity;
    for (const o of pieces.values()) {
      if (!o.cmd || o.out) continue;
      const hit = ray.intersectObject(o.mesh, true)[0];
      if (hit && hit.distance < dist) {
        dist = hit.distance;
        best = o;
      }
    }
    return best;
  }
  function tick(time) {
    frame = 0;
    if (document.hidden) return;
    draw(last ? Math.max(0, Math.min(260, time - last)) : 0);
    last = time;
    if (active) frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  let next = 0;
  setInterval(() => {
    if (document.hidden || reduce.matches || !['play', 'menu'].includes(to?.screen)) return;
    const seats = [...pieces.values()].filter((o) => o.kind === 'friend' && !o.out);
    if (!seats.length) return;
    const { seat } = seats[next++ % seats.length];
    if (!reactions.has(seat)) react(seat, 'idle');
  }, 3450);
  document.addEventListener('visibilitychange', wake);
  return {
    resize,
    present,
    wake,
    pick,
    webgl: true,
    nudge(id, hints = false) {
      for (const piece of pieces.values()) {
        if (piece.id === id) piece.shake = clock;
        if (hints && piece.cue) piece.pulse = clock;
      }
      wake();
    },
    wave: (i) => react(i, 'wave'),
    animate(g, me, fast) {
      stopEffect();
      fx = performanceFor(scene, g, me, pieces, reduce.matches, fast);
      fx.start = clock;
      react(g.fx.actor, g.fx.blocked ? 'loss' : 'wave');
      if (g.fx.target != null) react(g.fx.target, g.fx.blocked ? 'wave' : 'loss');
      wake();
    },
    advance: (ms) => draw(ms),
    press: (id) => {
      pressed = id;
      if (!reduce.matches) wake();
    },
    drag: (id, dx, dy) => {
      if (!id && !drag) return;
      drag = id ? { id, dx, dy } : null;
      wake();
    },
    tour: () => {
      panorama = clock;
      wake();
    },
    look: (dx, dy) => {
      panorama = null;
      orbit = dx != null;
      if (orbit) {
        az = Math.min(1.08, Math.max(-1.08, (dx * 2.08) / width));
        alt = Math.min(0.53, Math.max(-0.69, (-dy * 1.45) / height));
      } else if (reduce.matches) {
        az = alt = 0;
      }
      wake();
    },
    debug: () => ({
      projection: 'perspective',
      effect: fx?.label,
      tilt: view.tilt + alt,
      yaw: view.yaw + az,
      triangles: render.info.render.triangles,
      drawCalls: render.info.render.calls,
    }),
  };
}
