import { safeMascot } from '../../shared/capabilities/maskot.js';

// The colour and anatomy of each MASKOT species are kept independent of the
// seat colour. Residents can wear the same clothes without becoming identical.
export const coats = {
  cat: '#ffbd72',
  'black-cat': '#344053',
  fox: '#ef7b38',
  rabbit: '#efdbcb',
  frog: '#85c861',
};
export const backgrounds = {
  forest: '#426c60',
  clay: '#965545',
  lilac: '#776185',
  ocean: '#347e8c',
  night: '#252d39',
  paper: '#d6bea1',
  gallery: '#846142',
  chapel: '#254c62',
  'block-grid': '#205b69',
};
export const frames = {
  none: null,
  wood: '#c57941',
  gilt: '#ffc847',
  'worn-gilt': '#c88c42',
  'rose-window': '#5d88d3',
  tetromino: '#39bfad',
};
// Order follows bot personalities. Only standard pieces are valid here,
// even when a signed-in player on the same device owns secret cosmetics.
const guests = [
  ['fox', 'beret', 'vest', 'none'],
  ['frog', 'flower', 'tunic', 'glasses'],
  ['cat', 'crown', 'mantle', 'stars'],
  ['rabbit', 'flower', 'vest', 'none'],
  ['black-cat', 'beret', 'mantle', 'glasses'],
  ['frog', 'crown', 'tunic', 'stars'],
];
const bots = [
  ['fox', 'beret', 'vest', 'stars'],
  ['black-cat', 'crown', 'tunic', 'none'],
  ['frog', 'flower', 'mantle', 'stars'],
  ['rabbit', 'beret', 'tunic', 'none'],
  ['cat', 'none', 'vest', 'glasses'],
  ['fox', 'flower', 'mantle', 'glasses'],
];
function outfit([animal, hat, clothes, face]) {
  const kit = safeMascot({ animal, hat, clothes, face });
  return Object.freeze({
    ...kit,
    key: [animal, hat, clothes, face].join('/'),
    source: 'basic',
    color: coats[animal],
  });
}
const basics = [guests.map(outfit), bots.map(outfit)];
export function basicLook(seat, bot = false, style = seat) {
  return basics[bot ? 1 : 0][(bot ? (style ?? seat) : seat) % 6] || basics[0][0];
}
export function appearance(u, i) {
  const seat = u.net?.seats?.[i];
  const playing = u.g?.players?.[i];
  const drafting = ['setup', 'menu', 'confirm', 'lobby', 'online', 'join', 'connecting'].includes(u.screen);
  const bot = seat ? seat.bot : !drafting && playing ? playing.bot : i >= u.humans;
  if (bot) return basicLook(i, true, seat ? seat.style : drafting ? i : playing?.style);
  if (u.net) {
    const profile = seat?.profile;
    return (
      (profile &&
        (u.profiles?.get(profile.id) ||
          (i === u.net.me && profile.id === u.profile?.account ? u.profile : null))) ||
      basicLook(i)
    );
  }
  return (i === 0 && u.profile) || basicLook(i);
}
