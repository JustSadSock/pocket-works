import * as T from './three.js';
import { createWorkshop } from './workshop.js';
import { createSmith } from './smith.js';
const V = T.Vector3,
  PI = Math.PI,
  clamp = T.MathUtils.clamp;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const anchors = {
  anvil: [0, 0, 0],
  fire: [-3, 0.095, -2.85],
  bench: [3, 0.015, -2.8],
  water: [3.83, -0.525, 0.35],
  inspect: [0, 1.08, 0],
  home: [0, 0, 0],
};
const eyes = {
  anvil: [0.36, 3.63, 4.23],
  fire: [0.12, 2.48, 4.6],
  water: [-0.4, 4.5, 3.42],
  bench: [-0.14, 4.08, 3.23],
  inspect: [0, 2.32, 4.15],
};
export function createView(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 1, 0.07, 48);
  const gl = renderer.getContext(),
    ext = gl.getExtension('WEBGL_debug_renderer_info');
  const software = ext && /swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  const shop = createWorkshop(scene, renderer, software),
    smith = createSmith(scene);
  const ray = new T.Raycaster(),
    target = new V(),
    look = new V(),
    eye = new V(),
    destination = new V(),
    follow = new V(),
    start = new V();
  let quality,
    ratio,
    w,
    h,
    lastStation,
    lastSupport,
    elapsed = 0,
    zoom = 1,
    yaw = 0,
    pitch = 0,
    shock = 0,
    rotation = 0,
    flip,
    swirl = 0;
  let lastShadow = -1,
    samples = 0,
    spent = 0,
    auto = software ? 0.78 : 1.4;
  function resize(q) {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    const scale = Math.min(
      devicePixelRatio,
      q === 'high' ? 2 : q === 'low' ? 0.8 : auto,
      Math.sqrt(
        (q === 'high' ? 3000000 : q === 'low' ? 460000 : software ? 320000 : 1400000) / (width * height),
      ),
    );
    if (quality === q && ratio === scale && w === width && h === height) return;
    quality = q;
    w = width;
    h = height;
    ratio = scale;
    renderer.shadowMap.enabled = q !== 'low' && (q === 'high' || auto > 0.8);
    renderer.setPixelRatio(scale);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  // Condensed water catches the light only when a hot object enters the bath.
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d'),
    p = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  p.addColorStop(0, '#fffc');
  p.addColorStop(0.42, '#fff6');
  p.addColorStop(1, '#fff0');
  g.fillStyle = p;
  g.fillRect(0, 0, 96, 96);
  const map = new T.CanvasTexture(c);
  const mist = Array.from({ length: 18 }, () => {
    const o = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, transparent: true }));
    scene.add(o);
    return o;
  });
  const rings = Array.from({ length: 3 }, () => {
    const o = new T.Mesh(
      new T.RingGeometry(0.979, 1, 72),
      new T.MeshBasicMaterial({ color: 0xd5ebed, transparent: true, depthWrite: false }),
    );
    o.rotation.x = -PI / 2;
    scene.add(o);
    return o;
  });
  function reset() {
    yaw = pitch = 0;
    zoom = 1;
  }
  function draw(m, dt, time, o) {
    const { station: s, gear, fx, blast, focus } = o;
    if (!software && o.quality === 'auto' && dt < 0.5 && dt > 0 && s !== 'home' && !o.paused) {
      spent += dt;
      if (++samples >= 24) {
        if (spent > 0.7) auto = Math.max(0.66, auto - 0.23);
        else if (spent < 0.42) auto = Math.min(1.4, auto + 0.07);
        spent = samples = 0;
      }
    }
    resize(o.quality);
    const jump = lastStation === undefined || reduced || (s === 'inspect' && o.preview && lastStation !== s);
    const support = s === 'anvil' ? o.support : 'face';
    const changing = lastSupport !== support;
    if (lastStation !== s || changing) {
      if (lastStation !== s) reset();
      lastSupport = support;
      start.copy(smith.group.position).add(smith.feed);

      elapsed = jump || s === 'home' ? 0.6 : 0;
      if (jump) start.set(...anchors[s]);
      lastStation = s;
    }
    elapsed += dt;
    const move = T.MathUtils.smoothstep(elapsed, 0, s === 'anvil' ? 0.35 : 0.56),
      a = jump ? 1 : 1 - Math.exp(-dt * 9);
    destination.set(...anchors[s]);
    if (s === 'anvil' && o.support !== 'face') destination.set(-2.1, 0, 0);
    if (s === 'fire') destination.x += (0.5 - focus) * 2.2;
    if (s === 'water') destination.y += 0.022 * Math.sin(time * 3);
    if (flip !== o.flip) {
      if (flip != null) rotation = 1;
      flip = o.flip;
    }
    rotation = Math.max(0, rotation - dt * 3.7);
    const turn = reduced ? 0 : Math.sin(rotation * PI);
    smith.group.rotation.x = ((rotation > 0.5 ? 1 : -1) * turn * PI) / 2;
    smith.group.rotation.z = s === 'water' ? -0.052 : 0;
    if (move < 1 || elapsed - dt < 0.56 || jump) smith.group.position.lerpVectors(start, destination, move);
    else smith.group.position.lerp(destination, a);
    if (move < 1) {
      smith.group.position.y += (s === 'anvil' ? 0.31 : 0.75) * Math.sin(move * PI);
      if (s === 'anvil')
        smith.group.rotation.z = (support === 'reverse' ? 1 : -1) * 0.105 * Math.sin(move * PI);
    }
    if (turn) smith.group.position.y = destination.y + 0.49 * turn;
    if (s === 'home') {
      const portrait = camera.aspect < 0.9;
      eye.set(portrait ? -1.6 : -2.6, portrait ? 2.3 : 1.85, portrait ? 8 : 6.6);
      eye.x += reduced ? 0 : Math.sin(time * 0.19) * 0.26;
      target.set(portrait ? -1.55 : -2.52, portrait ? 0.4 : 0.28, -1.08);
    } else {
      target.copy(move < 1 ? smith.group.position : destination);
      target.y += s === 'water' ? 0.15 : 0.06;
      if (s === 'fire') target.x = -3 + (0.5 - focus) * 1.42;
      eye.set(...eyes[s]);
      if (support !== 'face') eye.set(-1.07, 3.5, 4.07);
      const r = Math.min(5.95, (eye.length() * Math.max(0.89, 1.03 / camera.aspect)) / zoom);
      const el = clamp(Math.asin(eye.y / eye.length()) + pitch, 0.19, 1.54),
        az = Math.atan2(eye.x, eye.z) + yaw;
      eye.set(r * Math.cos(el) * Math.sin(az), r * Math.sin(el), r * Math.cos(el) * Math.cos(az)).add(target);
    }
    // Widen the lens rather than backing through the roof or side walls on a phone.
    const framing =
      s === 'home'
        ? 1
        : Math.max(1, (new V(...eyes[s]).length() * Math.max(0.89, 1.03 / camera.aspect)) / zoom / 5.95);
    const fov = (2 * Math.atan(Math.tan((35 * PI) / 360) * framing) * 180) / PI;
    camera.fov += (fov - camera.fov) * a;
    const tracking = move < 1 && s !== 'home' ? Math.max(a, 0.5) : a;
    if (changing) follow.setScalar(0);
    camera.position.sub(follow);
    look.sub(follow);
    smith.update(m, time, {
      ...o,
      flip: !reduced && rotation > 0.5 ? !o.flip : o.flip,
      moving: move < 1 || turn > 0,
      turning: turn > 0,
      changing,
    });
    renderer.shadowMap.needsUpdate =
      renderer.shadowMap.enabled &&
      (smith.moving() || move < 1 || shock > 0.0001 || rotation > 0 || time - lastShadow > 0.28);
    if (renderer.shadowMap.needsUpdate) lastShadow = time;
    follow.copy(smith.feed);
    camera.position.lerp(eye, tracking).add(follow);
    look.lerp(target, tracking).add(follow);
    camera.lookAt(look.x, look.y + shock * Math.cos(time * 112), look.z);
    shock *= Math.exp(-dt * 20);
    const narrow = w / h < 0.9;
    camera.setViewOffset(w, h, 0, s === 'home' ? 0 : h * (narrow ? 0.035 : 0.025), w, h);
    shop.update(time, s, gear, blast, fx);

    const steam = s === 'water' ? clamp((o.temp - 65) / 640, 0, 1) * fx : 0;
    swirl += (steam - swirl) * a;
    mist.forEach((o, i) => {
      const k = (time * 1.17 + i / 18) % 1;
      o.visible = swirl > 0.015;
      if (!o.visible) return;
      o.position.set(
        3.83 + Math.sin(i * 8.64) * 1.02 + k * 0.28,
        -0.41 + k * 1.95,
        0.36 + Math.sin(i * 3.28) * 0.32,
      );
      o.scale.setScalar(0.55 + 1.2 * k);
      o.material.opacity = 0.5 * swirl * Math.sin(k * PI);
    });
    rings.forEach((o, i) => {
      const k = (elapsed + i / 3) % 1;
      o.visible = s === 'water' && elapsed > 0.35;
      o.position.set(3.83, -0.39, 0.35);
      o.scale.setScalar(0.25 + k * 1.21);
      o.material.opacity = (1 - k) * 0.56 * fx * Math.min(1, steam + 0.17);
    });
    renderer.render(scene, camera);
  }
  return {
    draw,
    reset,
    strike: smith.strike,
    shake(n) {
      shock = reduced ? 0 : n * 0.043;
    },
    pick(x, y) {
      ray.setFromCamera({ x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 }, camera);
      return smith.pick(ray);
    },
    turn(dx, dy, inspect) {
      if (inspect) smith.group.rotation.y += dx * 0.009;
      else yaw = clamp(yaw - dx * 0.005, -0.5, 0.5);
      pitch = clamp(pitch + dy * 0.005, -0.53, 0.65);
    },
    straighten() {
      smith.group.rotation.y = 0;
      reset();
    },
    magnify(k) {
      zoom = clamp(zoom * k, 0.75, 1.86);
    },
  };
}
