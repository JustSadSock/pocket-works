import { getPocketIdentity } from '../../shared/capabilities/identity.js';
import { safeMascot, mascotSvg, mascotPublicUnlocks } from '../../shared/capabilities/maskot.js';

import { coats, backgrounds, frames, basicLook } from './looks.js';
export { appearance } from './looks.js';

const presets = {
  clay: '#d58155',
  moss: '#6baf65',
  ink: '#5279ad',
  sun: '#ffb930',
  wave: '#31b7ba',
  ember: '#ed6047',
  plum: '#a474c6',
  stone: '#85908e',
};
const valid = (id) => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
const art = (data) =>
  typeof data === 'string' &&
  data.length <= 24000 &&
  /^data:image\/(webp|png);base64,[a-z0-9+/]+={0,2}$/i.test(data)
    ? data
    : '';
let serial = 0;
// Artwork and decoded images live only in this tab. Only use the public
// profile belonging to the verified account on this seat.
async function look(user, local) {
  const preset = Object.hasOwn(presets, user.avatar) ? user.avatar : 'clay';
  let profile;
  try {
    const res = await fetch(
      local ? '/pocket-social/me' : '/pocket-social/user?id=' + encodeURIComponent(user.id),
      { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(3500) }
    );
    if (res.ok) {
      const data = await res.json();
      if (data.profile?.id === user.id) profile = data.profile;
    }
  } catch {}
  const m =
    profile?.maskot && typeof profile.maskot === 'object'
      ? safeMascot(profile.maskot, mascotPublicUnlocks)
      : null;
  const base = basicLook(Object.keys(presets).indexOf(preset) % 6);
  const animal = m?.animal ?? base.animal;
  const out = {
    ...base,
    key: ++serial,
    account: user.id,
    nick: user.nickname || profile?.nickname,
    animal,
    ...(m || {}),
    background: Object.hasOwn(backgrounds, profile?.background) ? profile.background : null,
    frame: Object.hasOwn(frames, profile?.portraitFrame) ? profile.portraitFrame : 'wood',
    owned:
      local && Array.isArray(profile?.unlocked)
        ? profile.unlocked.filter((id) => typeof id === 'string' && id.startsWith('piko.'))
        : null,
    source: m ? 'maskot' : 'preset',
    color: m ? coats[animal] : presets[preset],
  };
  const data = m
    ? 'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(mascotSvg(m, { unlocks: mascotPublicUnlocks, size: 144 }))
    : art(profile?.artwork) || art(user.artwork);
  if (data)
    try {
      const img = new Image();
      img.src = data;
      await img.decode();
      out.icon = img;
      if (!m) {
        out.source = 'drawing';
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 16, 16);
        const pixels = ctx.getImageData(0, 0, 16, 16).data;
        let best = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]],
            weight = Math.max(...rgb) - Math.min(...rgb);
          if (pixels[i + 3] > 150 && weight > best) {
            best = weight;
            out.color = '#' + rgb.map((n) => n.toString(16).padStart(2, '0')).join('');
          }
        }
      }
    } catch {}
  return out;
}
export function profiles(u, redraw) {
  const cached = (u.profiles = new Map());
  let version = 0;
  async function refresh() {
    const current = ++version;
    const me = await getPocketIdentity({ force: true }).catch(() => null);
    const mine = me?.complete && valid(me.id) ? await look(me, true) : null;
    if (current !== version) return;
    if (u.profile) cached.delete(u.profile.account);
    u.profile = mine;
    if (mine) cached.set(mine.account, mine);
    if (u.net) loadSeats(u.net.seats, true);
    redraw();
  }
  u.reloadProfile = refresh;
  document.addEventListener('pocket-social:portrait', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (location.protocol === 'https:' || location.port === '8787' || u.profile))
      refresh();
  });
  // Pocket ID is served over HTTPS or by the local Pocket Works Worker.
  // A standalone HTTP copy of the assets has no account service.
  if (location.protocol === 'https:' || location.port === '8787') void refresh();
  // A public request can finish after /me. Never replace the local snapshot
  // (including private unlocks) with a less complete public one.
  const pending = new Set();
  function loadSeats(seats, refreshPublic = false) {
    for (const { profile } of seats) {
      const id = profile?.id;
      if (!valid(id) || id === u.profile?.account || pending.has(id) || (!refreshPublic && cached.has(id)))
        continue;
      pending.add(id);
      look(profile, false)
        .then((v) => {
          if (id !== u.profile?.account && u.net?.seats.some((q) => q.profile?.id === id)) {
            cached.set(id, v);
            redraw();
          }
        })
        .catch(() => {})
        .finally(() => pending.delete(id));
    }
  }
  return loadSeats;
}
