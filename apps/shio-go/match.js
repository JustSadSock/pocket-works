import { cloneGame, passTurn, playMove } from './go-engine.js';

export function createClock(minutes, periods, seconds) {
  if (!minutes && !periods) return null;
  const side = () => ({ main: minutes * 60000, periods, left: seconds * 1000 });
  return { initial: minutes * 60000, initialPeriods: periods, period: seconds * 1000, 1: side(), 2: side() };
}
// The candle represents the time available before a loss, including
// unused periods. Crossing a period boundary must not refill the wax.
export function waxFraction(clock, color, elapsed = 0) {
  const side = clock[color];
  const reserve = side.periods ? side.left + (side.periods - 1) * clock.period : 0;
  const budget = clock.initial + clock.initialPeriods * clock.period;
  return Math.max(0, Math.min(1, (side.main + reserve - elapsed) / Math.max(1, budget)));
}
// Debit full elapsed time, including several periods if a frame is late.
export function charge(clock, color, elapsed) {
  const side = clock[color];
  const main = Math.min(side.main, elapsed);
  side.main -= main;
  elapsed -= main;
  if (side.main > 0) return true;
  if (!side.periods || !(clock.period > 0)) return false;
  side.left -= elapsed;
  while (side.left <= 0 && side.periods > 0) {
    side.periods--;
    side.left += clock.period;
  }
  return side.periods > 0;
}
export function nextTurn(clock, color) {
  if (clock && clock[color].periods) clock[color].left = clock.period;
}
export function clockText(side) {
  const secs = Math.ceil((side.main || side.left) / 1000);
  return side.main
    ? Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')
    : side.periods + ' × ' + secs + ' с';
}
export function variation(base, line) {
  const g = cloneGame(base);
  for (const point of line) {
    const m = point === -1 ? passTurn(g) : playMove(g, point % g.size, Math.floor(point / g.size));
    if (!m.legal) throw Error('Этот вариант нельзя применить к позиции');
  }
  return g;
}
