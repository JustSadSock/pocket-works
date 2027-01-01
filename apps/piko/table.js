import * as T from './assets/table.min.js';
import { die, cloth } from './print.js';
import { navy, white } from './art.js';

// The mesh, its six print plates and the rigid body use +Z as the table normal.
const sides = [
  [1, 0, 0, 3],
  [-1, 0, 0, 4],
  [0, 1, 0, 2],
  [0, -1, 0, 5],
  [0, 0, 1, 1],
  [0, 0, -1, 6],
];
export function toss() {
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
    poses.push({ q: new T.Quaternion(x, y, z, w), h: body.position.z, dx: body.position.x, dy: body.position.y });
    if (step > 118 && body.angularVelocity.length() < 0.05 && body.velocity.length() < 0.04) break;
  }
  const q = poses.at(-1).q;
  const up = ([x, y, z]) => new T.Vector3(x, y, z).applyQuaternion(q).z;
  const side = sides.slice().sort((a, b) => up(b) - up(a))[0];
  if (up(side) < 0.97) return toss();
  return { value: side[3], poses };
}
function canvas(w, h, paint, ratio = 2.5) {
  const c = document.createElement('canvas');
  const r = Math.min(ratio, 2048 / Math.max(w, h));
  c.width = Math.ceil(w * r);
  c.height = Math.ceil(h * r);
  const ctx = c.getContext('2d');
  ctx.scale(c.width / w, c.height / h);
  paint(ctx, w, h);
  return c;
}
function texture(c) {
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function shape(w, h, r) {
  const a = w / 2,
    b = h / 2,
    t = new T.Shape();
  r = Math.min(r, a - 0.01, b - 0.01);
  t.moveTo(-a + r, -b);
  t.lineTo(a - r, -b);
  t.quadraticCurveTo(a, -b, a, -b + r);
  t.lineTo(a, b - r);
  t.quadraticCurveTo(a, b, a - r, b);
  t.lineTo(-a + r, b);
  t.quadraticCurveTo(-a, b, -a, b - r);
  t.lineTo(-a, -b + r);
  t.quadraticCurveTo(-a, -b, -a + r, -b);
  return t;
}
function plate(w, h, r, mat) {
  const geo = new T.ShapeGeometry(shape(w, h, r), 7);
  const { uv, position: p } = geo.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / w, 0.5 + p.getY(i) / h);
  return new T.Mesh(geo, mat);
}
function solid(o) {
  const { w, h, d = 0, r = 0, kind } = o;
  const g = new T.Group();
  const mat = (pic) =>
    new T.MeshBasicMaterial({
      map: texture(pic),
      transparent: kind === 'ink',
      depthWrite: kind !== 'ink',
      side: T.DoubleSide,
    });
  if (kind === 'die') {
    const block = new T.Mesh(
      new T.RoundedBoxGeometry(w, w, w, 3, w * 0.15),
      new T.MeshPhongMaterial({ color: '#fff2d5', shininess: 40 })
    );
    g.add(block);
    for (const [x, y, z, i] of sides) {
      const face = plate(w * 0.84, w * 0.84, 0.1 * w, mat(canvas(100, 100, (c) => die(c, i), 1.4)));
      face.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(x, y, z));
      face.position.set(x * w * 0.501, y * w * 0.501, z * w * 0.501);
      g.add(face);
    }
  } else {
    const face = plate(w, h, r, mat(o.pic));
    face.position.z = d / 2 + 0.045;
    g.add(face);
    if (d) {
      const bevel = Math.min(d * 0.32, r * 0.28, 2.8);
      const geo = new T.ExtrudeGeometry(shape(w - bevel * 2, h - bevel * 2, r - bevel), {
        depth: d - 2 * bevel,
        bevelSegments: 3,
        curveSegments: kind === 'coin' ? 12 : 5,
        bevelSize: bevel,
        bevelThickness: bevel,
      });
      geo.translate(0, 0, -d / 2 + bevel);
      const obj = new T.Mesh(
        geo,
        new T.MeshPhongMaterial({
          color: o.edge || '#d4af78',
          shininess: kind === 'coin' ? 75 : 18,
          specular: kind === 'coin' ? 0xffc948 : 0x382922,
        })
      );
      g.add(obj);
      if (kind === 'card' || kind === 'deck') {
        const back = plate(w, h, r, mat(o.back));
        back.position.z = -d / 2 - 0.045;
        back.rotation.y = Math.PI;
        g.add(back);
      }
    }
  }
  return g;
}
function dispose(obj) {
  obj?.traverse?.((a) => {
    a.geometry?.dispose();
    a.material?.map?.dispose();
    a.material?.dispose();
  });
  obj?.removeFromParent?.();
}
function shadowMap(w, h, r) {
  const b = Math.min(17, Math.min(w, h) * 0.23);
  const m = canvas(
    w + 4 * b,
    h + 4 * b,
    (c) => {
      c.fillStyle = '#021e23';
      c.shadowColor = '#021e23';
      c.shadowBlur = b * 1.7;
      c.beginPath();
      c.roundRect(2 * b, 2 * b, w, h, r);
      c.fill();
    },
    1.6
  );
  return new T.Mesh(
    new T.PlaneGeometry(w + 4 * b, h + 4 * b),
    new T.MeshBasicMaterial({ map: texture(m), transparent: true, depthWrite: false, opacity: 0.27 })
  );
}
const clamp = (x) => Math.max(0, Math.min(1, x));
const mix = (x, y, t) => x + (y - x) * t;
export function createTable(el) {
  let width,
    height,
    render,
    flat,
    ground,
    clock = 0,
    frame = 0,
    last = 0,
    pressed,
    drag,
    active = false;
  const ctx = el.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 4000);
  const tilt = 0.33,
    cs = Math.cos(tilt),
    sn = Math.sin(tilt);
  const pieces = new Map(),
    reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const light = new T.DirectionalLight(0xfff2d7, 2.25);
  light.position.set(-420, 670, 840);
  scene.add(light, new T.AmbientLight(0xfff6e4, 1.64));
  cam.position.set(0, -1500 * sn, 1500 * cs);
  cam.lookAt(0, 0, 0);
  if (ctx) render = new T.WebGLRenderer({ canvas: el, context: ctx, antialias: true, alpha: false });
  else flat = el.getContext('2d');
  const clear = (p) => {
    dispose(p.mesh);
    dispose(p.shadow);
  };
  function resize(w, h) {
    if (width === w && height === h) return;
    width = w;
    height = h;
    const scale = Math.min(2.6, 2048 / Math.max(w, h), Math.max(1.6, (devicePixelRatio * el.clientWidth) / w));
    if (render) {
      render.setSize(Math.ceil(w * scale), Math.ceil(h * scale), false);
      Object.assign(cam, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
      cam.updateProjectionMatrix();
    } else {
      el.width = Math.ceil(w * scale);
      el.height = Math.ceil(h * scale);
    }
    dispose(ground);
    ground = canvas(w, h, cloth, 1.8);
    if (render) {
      ground = new T.Mesh(new T.PlaneGeometry(w, h / cs), new T.MeshBasicMaterial({ map: texture(ground) }));
      ground.position.set(0, -sn / cs, -1);
      scene.add(ground);
    }
    pieces.forEach(clear);
    pieces.clear();
  }
  function build(o) {
    o.pic = canvas(o.tw || o.w, o.th || o.h, o.paint, o.ratio);
    if (o.kind === 'card' || o.kind === 'deck') o.back = canvas(200, 280, o.reverse, 1);
    if (!render) return;
    o.mesh = solid(o);
    scene.add(o.mesh);
    if (o.d > 0 || o.kind === 'die') {
      o.shadow = shadowMap(o.w, o.h, o.r);
      scene.add(o.shadow);
    }
  }
  // The pot constrains each token laterally. Integrate vertical momentum at
  // fixed steps and resolve contacts from the stack to the incoming token.
  function moveTokens(dt) {
    const pile = [...pieces.values()].filter((o) => o.kind === 'coin' && !o.out).sort((a, b) => a.end.z - b.end.z);
    for (let remaining = Math.min(1000, dt); remaining > 0; remaining -= 1000 / 180) {
      const h = Math.min(remaining / 1000, 1 / 180);
      for (const [i, o] of pile.entries()) {
        if (!o.ms || reduce.matches) {
          o.alt = o.end.z;
          continue;
        }
        if (clock - remaining < o.startAt) continue;
        o.vz -= 2900 * h;
        o.alt += o.vz * h;
        let floor = o.base || 0;
        for (let j = 0; j < i; j++) {
          const q = pile[j];
          if (Math.hypot(q.x - o.x, q.y - o.y) < (q.w + o.w) * 0.48) floor = Math.max(floor, q.alt + q.d);
        }
        floor = Math.max(floor, o.end.z);
        if (o.alt < floor) {
          o.alt = floor;
          o.vz = o.vz < -65 ? -o.vz * 0.235 : 0;
        }
      }
    }
    for (const o of pile) if (Math.abs(o.vz) > 1) active = true;
  }
  function present(list) {
    drag = null;
    pressed = null;
    const seen = new Set();
    for (const o of list) {
      const old = pieces.get(o.id);
      seen.add(o.id);
      const same = old && o.tag === old.tag && old.w === o.w && old.h === o.h && old.d === o.d;
      if (same) Object.assign(o, { pic: old.pic, mesh: old.mesh, shadow: old.shadow });
      else {
        if (old) clear(old);
        build(o);
      }
      const end = { x: o.x, y: o.y, z: o.z || 0, a: o.a || 0, k: 1 };
      const start = old?.now || {
        ...end,
        x: o.from?.x ?? o.x,
        y: o.from?.y ?? o.y + 24,
        z: o.from?.z ?? end.z + 26,
        k: o.from?.k ?? 0.84,
      };
      const moves = !old || Object.keys(end).some((key) => Math.abs(start[key] - end[key]) > 0.01);
      const rolling = o.roll && o.roll !== old?.roll;
      if (old && !old.out) o.flip = false;
      if (old && !same && o.id.startsWith('hero')) {
        o.flip = true;
        start.k = 0.8;
        start.z += 15;
      }
      const flight = moves && o.kind === 'card' && Math.hypot(start.x - end.x, start.y - end.y) > 36;
      const ms = reduce.matches
        ? 0
        : o.flip && old
          ? 390
          : rolling
            ? o.roll.poses.length / 0.15
            : moves
              ? o.ms || (flight ? 440 : 320)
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
        o.alt = ms ? (old?.alt ?? start.z + (o.delay || 0) * 0.45) : end.z;
        o.vz = old?.vz || 0;
      }
      pieces.set(o.id, o);
    }
    for (const [id, o] of pieces)
      if (!seen.has(id) && !o.out) {
        o.out = true;
        o.start = { ...o.now };
        o.startAt = clock;
        o.ms = reduce.matches ? 0 : 210;
        o.rolling = false;
        o.end = { ...o.start, y: o.y + (o.kind === 'card' ? -65 : 35), k: 0.001 };
        if (o.to) o.end = { ...o.end, ...o.to };
      }
    draw(0);
    wake();
  }
  function draw(dt) {
    clock += dt;
    active = false;
    moveTokens(dt);
    for (const [id, o] of pieces) {
      const age = clock - o.startAt;
      const t = o.ms ? clamp(age / o.ms) : 1;
      if (t === 1 && o.out) {
        clear(o);
        pieces.delete(id);
        continue;
      }
      if (t < 1) active = true;
      const e = t * t * (3 - 2 * t),
        b = o.now;
      for (const k in o.end) b[k] = mix(o.start[k], o.end[k], e);
      if (o.flight && t < 1) b.z += 4 * t * (1 - t) * Math.min(68, height * 0.13);
      if (o.kind === 'coin' && !o.out) b.z = o.alt;
      if (o.flip) b.z = Math.max(b.z, Math.sin(e * Math.PI) * o.w * 0.51);
      if (drag?.id === id) {
        b.x += drag.dx;
        b.y += drag.dy;
        b.z = 90;
        b.a *= 0.4;
      }
      if (id === pressed && !drag) {
        b.k *= 0.96;
        b.z = Math.max(0, b.z - 2);
      }
      if (o.rolling && o.roll) {
        b.pose = o.roll.poses[Math.floor((o.roll.poses.length - 1) * t)];
        const final = o.roll.poses.at(-1);
        b.x += o.w * (b.pose.dx - final.dx) * 0.55 * (1 - e);
        b.y -= o.w * (b.pose.dy - final.dy) * 0.5 * (1 - e);
        b.z += o.w * Math.max(0, b.pose.h - 0.5);
      } else b.pose = o.roll?.poses.at(-1);
      if (!render) continue;
      const mesh = o.mesh;
      const z = b.z + ((o.d || 0) * b.k) / 2;
      mesh.position.set(b.x - width / 2, (height / 2 - b.y + sn * z) / cs, z);
      mesh.scale.setScalar(Math.max(0.001, b.k));
      const lift = Math.sin(Math.PI * t);
      if (b.pose) mesh.quaternion.copy(b.pose.q);
      else
        mesh.rotation.set(
          o.kind === 'die' ? 0.27 : o.flight ? 0.29 * lift : 0,
          o.kind === 'die' ? -0.28 : o.flip ? (1 - e) * Math.PI : o.flight ? 0.14 * lift : 0,
          -b.a,
          'ZXY'
        );
      if (o.shadow) {
        const s = o.shadow;
        const base = o.base || 0;
        s.position.set(
          mesh.position.x + (z - base) * 0.19,
          (height / 2 - b.y - (z - base) * 0.26 + sn * base) / cs,
          base + 0.08
        );
        s.rotation.z = -b.a;
        s.scale.setScalar(b.k * (1 + 0.0015 * (z - base)));
        s.material.opacity = Math.max(0.08, 0.39 - (z - base) * 0.003);
        s.renderOrder = base;
      }
    }
    if (render) render.render(scene, cam);
    else {
      flat.setTransform(el.width / width, 0, 0, el.height / height, 0, 0);
      flat.drawImage(ground, 0, 0, width, height);
      for (const o of [...pieces.values()].sort((a, b) => a.now.z - b.now.z)) {
        const { x, y, a, k, z } = o.now;
        flat.save();
        flat.translate(x, y);
        flat.rotate(a);
        flat.scale(k, k);
        if (o.d) {
          flat.shadowColor = '#06252770';
          flat.shadowBlur = 12 + z * 0.4;
          flat.shadowOffsetY = o.d * 0.9 + z * 0.15;
        }
        flat.drawImage(o.pic, -o.w / 2, -o.h / 2, o.w, o.h);
        flat.restore();
      }
    }
  }
  function tick(time) {
    frame = 0;
    if (document.hidden) return;
    draw(last ? Math.min(90, time - last) : 0);
    last = time;
    if (active) frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  document.addEventListener('visibilitychange', wake);
  return {
    resize,
    present,
    wake,
    webgl: !!render,
    advance: (ms) => draw(ms),
    press: (id) => {
      pressed = id;
      wake();
    },
    drag: (id, dx, dy) => {
      drag = id ? { id, dx, dy } : null;
      wake();
    },
    at: (id) => pieces.get(id)?.now,
  };
}
