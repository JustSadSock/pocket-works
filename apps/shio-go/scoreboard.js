import * as T from './three.min.js';
import { finishBrass } from './candles.js';
import { boardTexture } from './board.js';

// Units are fractions of the plaque width. The two readings line up
// with the bowl centres. Only the lettering is refreshed during a count.
function makePlaque(world, theme) {
  const body = new T.Group();
  world.add(body);
  const wood = [1, 2, 4, 5, 6].includes(theme);
  const material = (color, roughness = 0.78) => new T.MeshStandardMaterial({ color, roughness });
  const dark = material(wood ? 0x291b15 : 0x191e20);
  const brass = finishBrass(
    new T.MeshStandardMaterial({ color: 0xc19250, metalness: 0.57, roughness: 0.42 }),
  );
  const add = (geometry, mat, x, y, z) => {
    const obj = new T.Mesh(geometry, mat);
    obj.position.set(x, y, z);
    obj.castShadow = obj.receiveShadow = true;
    body.add(obj);
    return obj;
  };
  const slab = (w, h, d, y, r, m) => add(new T.RoundedBoxGeometry(w, h, d, 3, r), m, 0, y, 0);
  slab(0.98, 0.023, 0.238, 0.0115, 0.009, dark);
  slab(0.997, 0.007, 0.252, 0.024, 0.003, brass);
  slab(1, 0.024, 0.257, 0.036, 0.009, dark);
  const mat = material(0xffffff, 0.86);
  const surface = document.createElement('canvas');
  surface.width = 1024;
  surface.height = 244;
  const c = surface.getContext('2d');
  const map = new T.CanvasTexture(surface);
  map.anisotropy = 8;
  map.colorSpace = T.SRGBColorSpace;
  mat.map = map;
  const face = add(new T.PlaneGeometry(0.976, 0.2325), mat, 0, 0.0485, 0);
  face.rotation.x = -Math.PI / 2;
  face.castShadow = false;
  const background = document.createElement('canvas');
  background.width = surface.width;
  background.height = surface.height;
  const bg = background.getContext('2d');
  bg.fillStyle = wood ? '#342117' : '#1c2628';
  bg.fillRect(0, 0, 1024, 244);
  bg.globalAlpha = wood ? 0.21 : 0.32;
  bg.drawImage(boardTexture(theme), 0, 0, 1024, 244);
  bg.globalAlpha = 1;
  const shade = bg.createLinearGradient(0, 0, 0, 244);
  shade.addColorStop(0, '#120e09a1');
  shade.addColorStop(0.15, '#120e0914');
  shade.addColorStop(0.62, '#120e0914');
  shade.addColorStop(1, '#120e09bf');
  bg.fillStyle = shade;
  bg.fillRect(0, 0, 1024, 244);
  bg.strokeStyle = '#d3a965a6';
  bg.lineWidth = 2;
  bg.beginPath();
  bg.roundRect(9, 9, 1006, 226, 11);
  bg.stroke();
  bg.beginPath();
  bg.moveTo(512, 37);
  bg.lineTo(512, 134);
  bg.moveTo(45, 154);
  bg.lineTo(979, 154);
  bg.stroke();
  const seals = [];
  for (const sign of [-1, 1]) {
    const x = sign * 0.257 - 0.112;
    const z = -0.034;
    add(new T.CylinderGeometry(0.04, 0.042, 0.007, 48), brass, x, 0.051, z);
    add(new T.CylinderGeometry(0.0375, 0.038, 0.006, 48), dark, x, 0.055, z);
    const stone = add(
      new T.SphereGeometry(0.034, 40, 20),
      material(sign === 1 ? 0xfff9e8 : 0x22232b, 0.52),
      x,
      0.058,
      z,
    );
    stone.scale.y = 0.55;
    seals.push(stone);
  }
  function engrave(text, x, y, font, width, ink) {
    c.textAlign = 'center';
    c.font = font;
    const m = c.measureText(text);
    const baseline = y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    c.fillStyle = '#130f0bea';
    c.fillText(text, x, baseline - 3, width);
    c.fillStyle = ink;
    c.fillText(text, x, baseline, width);
  }
  function print(a, b, note, winner) {
    c.drawImage(background, 0, 0);
    if (winner) {
      const x = winner === 1 ? 256 : 768;
      const light = c.createRadialGradient(x, 90, 5, x, 90, 238);
      light.addColorStop(0, '#efb25c50');
      light.addColorStop(1, '#edb45c00');
      c.fillStyle = light;
      c.fillRect(x - 240, 14, 480, 138);
    }
    for (const [v, x] of [
      [a, 292],
      [b, 832],
    ])
      engrave(v, x, 85, 'bold 104px Georgia,serif', 285, '#fff1d2');
    engrave(note, 512, 195, '500 45px Georgia,serif', 944, '#f1d3a4');
    map.needsUpdate = true;
  }
  return { body, print, seals };
}
export function positionPlaque(world, loc, theme) {
  const data = world.userData;
  if (!loc) {
    if (data.plaque) data.plaque.body.visible = false;
    return '';
  }
  const plate = (data.plaque ??= makePlaque(world, theme));
  // Lower the near edge onto the felt as the bowls make room.
  const q = loc.amount;
  plate.body.visible = q > 0;
  const lift = (1 - q) * loc.width;
  plate.body.position.set(loc.x, lift * 0.105, loc.z - lift * 0.055);
  plate.body.rotation.x = (1 - q) * 0.115;
  if (q !== plate.opacity) {
    plate.opacity = q;
    let order = 0;
    plate.body.traverse((part) => {
      if (!part.material) return;
      part.renderOrder = 20 + order++;
      part.material.transparent = q < 1;
      part.material.opacity = q;
      // Variance shadow maps also render receivers into the depth pass.
      part.receiveShadow = q > 0.65;
      part.castShadow = q > 0.65 && part.geometry.type !== 'PlaneGeometry';
    });
  }
  plate.body.scale.setScalar(loc.width);
  const { black, white, note } = loc;
  const value = [black, white, note, loc.winner].join('/');
  plate.seals.forEach((s, i) => {
    const t = loc.winner === i + 1 ? loc.accent || 0 : 0;
    s.position.y = 0.058 + t * 0.033;
    s.material.emissive.setRGB(t * 0.22, t * 0.123, t * 0.032);
  });
  if (value !== plate.value) {
    plate.print(black, white, note, loc.winner);
    plate.value = value;
  }
  return value + '/' + (loc.accent || 0);
}
