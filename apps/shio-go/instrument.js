import * as T from './three.min.js';
import { boardTexture } from './board.js';
import { carvedKey, legend, hovering } from './keys.js';
import { finishBrass } from './candles.js';
import { dispose } from './studio.js';

// The face is 400 design units wide. A single group travels with the
// tabletop. Native controls in #tray share these dimensions and camera.
function buildCase(handle, panel, opt, kind, h) {
  const brass = finishBrass(
    new T.MeshStandardMaterial({ color: 0xd2a269, roughness: 0.48, metalness: 0.44 }),
  );
  const edge = new T.MeshStandardMaterial({ color: 0x301e16, roughness: 0.7 });
  const seat = new T.MeshStandardMaterial({ color: 0x201811, roughness: 0.85 });
  const texture = boardTexture(opt.theme);
  const light = [1, 3, 6].includes(opt.theme);
  const ai = kind === 'bot';
  const room = panel.dataset.room;
  const invite = room === 'lobby';
  const pending = room === 'connecting';
  const warning = panel.querySelector('#codeError');
  const rack = panel.querySelector('.rackSize');
  const dark = [0, 3, 7, 8].includes(opt.theme);
  const wood = new T.MeshStandardMaterial({ color: dark ? 0x363d3a : 0x583d2a, roughness: 0.79 });
  const mat = (color) => new T.MeshStandardMaterial({ color, roughness: 0.7 });
  const height = 17;
  // Parent axes in millimetres; child coordinates are measured from the
  // upper-left corner, Y=0 at the writing surface.
  const base = new T.Mesh(new T.RoundedBoxGeometry(400, 14, h, 2, 5), wood);
  base.castShadow = base.receiveShadow = true;
  handle.add(base);
  const top = new T.Group();
  base.add(top);
  top.position.set(-200, 7, -h / 2);
  const put = (p, g, m, x, y, z) => {
    const b = new T.Mesh(g, m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    p.add(b);
    return b;
  };
  function bar(w, y, d, r, m, x, u, z) {
    return put(top, new T.RoundedBoxGeometry(w, y, d, 2, r), m, x, u, z);
  }
  const disk = (p, r, h, m, x, y, z) => put(p, new T.CylinderGeometry(r, r, h, 64), m, x, y, z);
  bar(394, 5, h - 5, 2, edge, 200, -14.5, h / 2);
  bar(398, 1.6, h - 2, 0.6, brass, 200, -10, h / 2);
  const paint = document.createElement('canvas');
  paint.width = 1200;
  paint.height = Math.round(h * 3);
  const ctx = paint.getContext('2d');
  ctx.scale(3, 3);
  const face = new T.CanvasTexture(paint);
  face.colorSpace = T.SRGBColorSpace;
  face.anisotropy = 8;
  const veneer = new T.MeshStandardMaterial({ map: face, roughness: 0.79 });
  const plate = put(top, new T.PlaneGeometry(393, h - 7), veneer, 200, 0.15, h / 2);
  plate.rotation.x = -Math.PI / 2;
  plate.castShadow = false;
  function round(x, y, w, d, r, fill, stroke, n = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, d, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = n;
      ctx.stroke();
    }
  }
  function print(x, y, text, size = 18, color = '#ffe8bf', limit = 175, heavy = false) {
    ctx.font = (heavy ? 'bold ' : '') + size + 'px Georgia,serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#140e0ac9';
    ctx.fillText(text, x, y - 1, limit);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + 0.45, limit);
  }
  const palette = dark ? '#e5cba0' : '#efd1a2';
  function ink() {
    ctx.save();
    ctx.drawImage(texture, 0, 0, 400, h);
    ctx.fillStyle =
      opt.theme === 3
        ? 'rgba(34,27,23,.71)'
        : dark
          ? 'rgba(10,21,20,.41)'
          : light
            ? 'rgba(53,32,20,.74)'
            : 'rgba(43,21,10,.54)';
    ctx.fillRect(0, 0, 400, h);
    const grain = ctx.createLinearGradient(0, 0, 35, h);
    grain.addColorStop(0, '#ffffff0d');
    grain.addColorStop(1, '#09060849');
    round(0, 0, 400, h, 5, grain);
    round(9, 9, 382, h - 18, 6, null, '#160d088c', 2);
    round(10, 10, 380, h - 20, 6, null, '#f0c67a90', 0.9);
    if (kind !== 'rules') {
      const active = panel.querySelector(':active[data-do]')?.dataset.do;
      print(58, 34, '‹ Назад', 17, active === 'case-back' ? '#fff' : palette, 80);
      print(200, 34, panel.querySelector('.caseHead strong').textContent, 21, '#fff0d4', 189, true);
      if (!room) print(340, 34, 'Правила ›', 17, active === 'advanced' ? '#fff' : palette, 92);
      if (rack) {
        round(20, 62, 360, 60, 9, '#130f0cac', '#ffdaa260', 1.45);
        round(21, 62, 358, 57, 8, null, '#0f0c0999', 2);
        [9, 13, 19].forEach((n, i) => print(82 + 118 * i, 93, n + ' × ' + n, 23, '#f2dbb5', 92));
      }
      if (invite) {
        if (warning.textContent) print(200, 216, warning.textContent, 17, '#ffdbac', 349, true);
        else {
          for (const x of [23, 289]) {
            round(x, 215, 88, 1, 0, '#140d09a0');
            round(x, 216, 88, 1, 0, '#dea65688');
          }
          print(200, 216, 'По приглашению', 18, palette);
        }
      } else if (room === 'ticket') {
        print(200, 78, 'Передайте код второму игроку', 19, palette, 340);
      } else if (room === 'replace') {
        print(200, 91, panel.querySelector('.roomCaption').textContent, 19, palette, 350);
      } else if (pending) {
        print(200, 159, panel.querySelector('.roomMessage p').textContent, 20, palette, 346);
      }
      if (invite || room === 'ticket') {
        // Cut the mortise into the face; the editable characters stay native.
        const y = invite ? 240 : 98,
          width = invite ? 216 : 352;
        round(22, y - 2, width + 4, 59, 7, '#1a120e', '#b99760', 1);
        round(25, y, width - 2, 53, 5, '#e9d5ad');
        ctx.save();
        ctx.globalAlpha = 0.12;
        ctx.drawImage(texture, 27, y + 1, width - 6, 51);
        ctx.restore();
        const shade = ctx.createLinearGradient(25, y, 25, y + 53);
        shade.addColorStop(0, '#352114bb');
        shade.addColorStop(0.12, '#4f2b121a');
        shade.addColorStop(0.56, '#fff4da36');
        shade.addColorStop(1, '#fff2d344');
        round(25, y, width - 2, 53, 5, shade);
      }
      if (ai) {
        print(179, 157, 'Соперник', 17, palette);
        print(182, 192, panel.querySelector('#levelName').textContent, 20, '#fff4d6', 98, true);
        print(121, 191, '‹', 32, opt.level === 3 ? '#9b856a' : palette);
        print(242, 191, '›', 32, opt.level === 2 ? '#9b856a' : palette);
        print(326, 157, 'Мой цвет', 17, palette, 104);
        round(271, 142, 1, 74, 0, '#1c100c99');
        round(272, 142, 1, 74, 0, '#ffe2a845');
        for (let i = 0; i <= 12; i++) {
          const a = ((-117 + i * 19.5) * Math.PI) / 180;
          ctx.save();
          ctx.translate(65, 182);
          ctx.rotate(a);
          round(-1, -48, 2, i % 4 === 0 ? 8 : 4, 1, i % 4 === 0 ? '#ffda90' : '#be9664');
          ctx.restore();
        }
      }
      const note = panel.querySelector('.caseSummary');
      if (note) print(200, h - 90, note.textContent, 16, palette, 348);
    }
    ctx.restore();
    face.needsUpdate = true;
  }
  ink();
  const bolt = new T.SphereGeometry(3.1, 16, 8);
  for (const x of [12, 388]) for (const z of [12, h - 12]) put(top, bolt, brass, x, 0, z).scale.y = 0.52;

  const pale = document.createElement('canvas');
  pale.width = 768;
  pale.height = 170;
  const c = pale.getContext('2d');
  c.fillStyle = '#f3dbb3';
  c.fillRect(0, 0, 768, 170);
  c.globalAlpha = 0.19;
  c.drawImage(texture, 0, 0, 768, 170);
  // Native hit targets and their meshes share one plan, including the
  // optional room-return key and the variable-height rules drawer.
  const caps = [];
  const unit = 400 / panel.offsetWidth;
  for (const control of panel.querySelectorAll('[data-do=start],.roomKey,footer button')) {
    let x = control.offsetWidth / 2,
      z = control.offsetHeight / 2;
    for (let el = control; el && el !== panel; el = el.offsetParent) {
      x += el.offsetLeft;
      z += el.offsetTop;
    }
    const action = control.dataset.do;
    const primary = ['start', 'create', 'copy'].includes(action) || action.startsWith('replace:');
    const ivory = primary || action === 'setup-back';
    const key = carvedKey(
      control,
      control.offsetWidth * unit,
      control.offsetHeight * unit,
      11,
      primary,
      ivory,
      ivory ? pale : texture,
      ivory ? 0xfff5e2 : light ? 0x775e48 : 0xc3b09e,
      legend(control),
      opt.fittings,
    );
    key.castShadow = key.receiveShadow = true;
    key.position.set(x * unit, 5.6, z * unit);
    top.add(key);
    caps.push({ control, key });
  }
  const pair = [];
  if (room) {
    for (let i = 0; i < 2; i++) {
      const x = pending ? 175 + i * 50 : 337 + i * 25,
        z = pending ? 94 : 34,
        r = pending ? 19 : 10;
      disk(top, r + 2, 1.6, brass, x, 0.8, z);
      disk(top, r + 1.2, 2, seat, x, 1, z);
      const stone = put(
        top,
        new T.SphereGeometry(r, 36, 20),
        mat(i ? 0xfff4dd : 0x191921),
        x,
        2 + r * 0.34,
        z,
      );
      stone.scale.y = 0.51;
      pair.push(stone);
    }
  }
  // A raised slider runs over a recessed, three-stop brass track.
  const sliders = [];
  if (rack)
    for (const button of rack.querySelectorAll('button')) {
      const slider = carvedKey(
        button,
        116,
        53,
        9,
        false,
        true,
        pale,
        0xf0bc79,
        { text: button.textContent.trim() },
        1,
      );
      slider.castShadow = slider.receiveShadow = true;
      slider.position.set(82, 4.7, 96);
      top.add(slider);
      sliders.push(slider);
    }
  let dial;
  const stones = [];
  if (ai) {
    disk(top, 38, 3, seat, 65, 1, 182);
    disk(top, 35, 6, brass, 65, 4, 182);
    dial = disk(top, 32, 9, edge, 65, 9, 182);
    disk(dial, 29.5, 2, brass, 0, 5, 0);
    disk(dial, 27.8, 2, mat(dark ? 0x192728 : 0x442919), 0, 5.5, 0);
    disk(dial, 6.4, 2, brass, 0, 6.3, 0);
    disk(dial, 3, 2, seat, 0, 7.3, 0);
    put(dial, new T.RoundedBoxGeometry(3.5, 2, 18, 2, 0.8), brass, 0, 7, -16);
    for (let i = 0; i < 2; i++) {
      const x = 299 + i * 54;
      disk(top, 24, 2, seat, x, 1, 194);
      const ring = disk(top, 23, 2, brass, x, 2, 194);
      disk(top, 20.5, 2, edge, x, 2.7, 194);
      const stone = put(top, new T.SphereGeometry(18.7, 40, 22), mat(i ? 0xffefd6 : 0x191921), x, 9, 194);
      stone.scale.y = 0.49;
      stones.push({ stone, ring });
    }
  }
  let lastWarning = warning?.textContent,
    lastLevel = opt.level,
    lastActive = '';
  function run(state, o) {
    sliders.forEach((slider, i) => {
      slider.visible = [9, 13, 19][i] === o.size;
      slider.position.x = 82 + state.size * 118;
    });
    if (ai) {
      dial.rotation.y = ((117 - state.level * 78) * Math.PI) / 180;
      stones.forEach(({ stone, ring }, i) => {
        const weight = i ? state.white : 1 - state.white;
        stone.position.y = 8 + 6 * weight;
        ring.position.y = -1 + 3.25 * weight;
      });
    }
    let changed = false;
    if (pending && o.ease && !document.hidden) {
      const t = Math.sin(performance.now() * 0.006);
      pair.forEach((stone, i) => (stone.position.y = 8.5 + Math.max(0, i ? t : -t) ** 2 * 6));
      changed = true;
      o.redraw();
    }
    for (const { control, key } of caps) {
      const down = control.matches(':active:enabled');
      const hot = hovering(control) && !down ? 0x100c06 : 0;
      const lift = 5.6 - (down ? 4.3 : 0);
      const delta = lift - key.position.y;
      if (delta || key.userData.hot !== hot) {
        changed = true;
        key.userData.hot = hot;
        key.material.emissive.setHex(hot);
        key.position.y = !o.ease || Math.abs(delta) < 0.025 ? lift : key.position.y + delta * 0.58;
        if (key.position.y !== lift) o.redraw();
      }
    }
    if (kind === 'rules') return changed;
    const active = panel.querySelector(':active[data-do]')?.dataset.do;
    if (lastLevel !== o.level || lastActive !== active || lastWarning !== warning?.textContent) {
      lastWarning = warning?.textContent;
      lastLevel = o.level;
      lastActive = active;
      ink();
      return true;
    }
    return changed;
  }
  return { base, height, run, panel };
}
export function instrument(world, tray, opt, density) {
  const data = world.userData,
    kind = tray.dataset.match;
  const panel = tray.firstElementChild;
  const h = Number(panel.dataset.height) || (400 * panel.offsetHeight) / panel.offsetWidth;
  const signature = [
    'case',
    kind,
    h,
    opt.theme,
    opt.fittings,
    panel.querySelector('.caseSummary')?.textContent,
  ].join('/');
  let refresh = signature !== data.keySignature || data.keyGroup?.userData.case?.panel !== panel;
  if (refresh) {
    if (data.keyGroup) {
      world.remove(data.keyGroup);
      dispose(data.keyGroup);
    }
    const holder = (data.keyGroup = new T.Group());
    world.add(holder);
    data.keySignature = signature;
    data.actions = '';
    data.keyDensity = null;
    holder.userData.case = buildCase(holder, panel, opt, kind, h);
  }
  const { base, run, height } = data.keyGroup.userData.case;
  const factor = (density * tray.offsetWidth) / 400;
  const tx = opt.layout.tx * density,
    tz = opt.layout.ty * density;
  if (tx !== base.position.x || tz !== base.position.z || factor !== base.scale.x) refresh = true;
  base.scale.setScalar(factor);
  base.position.set(tx, (height - 7) * factor, tz);
  const dst = {
    size: [9, 13, 19].indexOf(opt.size),
    level: [3, 0, 1, 2].indexOf(opt.level),
    white: opt.color - 1,
  };
  const now = performance.now();
  const state = (tray.dials ??= { ...dst, last: now });
  const dt = Math.max(0, now - state.last);
  state.last = now;
  let moving = false;
  for (const k of Object.keys(dst)) {
    const d = dst[k] - state[k];
    if (!d) continue;
    refresh = true;
    if (!opt.ease || Math.abs(d) < 0.002) state[k] = dst[k];
    else {
      state[k] += d * (1 - Math.exp(-Math.min(35, dt) / 62));
      moving = true;
    }
  }
  if (moving) opt.redraw();
  return run(state, opt) || refresh;
}
