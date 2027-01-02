// Cosmetic collection for this device. No account entitlements or currency.
export const backs = [
  ['Маки', 'Стартовая рубашка'],
  ['Дублон', 'Заберите банк'],
  ['Комета', 'Сыграйте четыре карты одним набором'],
  ['Риф', 'Поймайте 20 рыбок за банк'],
  ['Корона', 'Выиграйте партию'],
  ['Жемчужина', 'Поймайте 90 рыбок за банк'],
];

export function unlocked(a, id) {
  return [true, a.bank, a.four, a.record >= 20, a.win, a.record >= 90][id] === true;
}

export function collection(v) {
  const a = {
    species: (v?.species | 0) & 63,
    bank: v?.bank === true,
    four: v?.four === true,
    win: v?.win === true,
    record: Number.isSafeInteger(v?.record) && v.record > 0 ? v.record : 0,
    companion: v?.companion !== false,
    fresh: !!v?.fresh,
    skin: 0,
  };
  if (Number.isInteger(v?.skin) && unlocked(a, v.skin)) a.skin = v.skin;
  return a;
}

// Maximums make refresh, reconnect and replaying the same snapshot idempotent.
export function progress(a, g, seat) {
  if (!g) return false;
  const before = [a.bank, a.four, a.win, a.record, a.species];
  for (const [i, p] of g.players.entries()) {
    if (seat == null ? p.bot : i !== seat) continue;
    a.species |= (p.species || 0) | (p.dream?.basket?.species || 0);
    a.bank ||= p.bestBank > 0;
    a.four ||= !!p.quartet;
    a.win ||= g.winner === i;
    a.record = Math.max(a.record, p.dream?.count || 0, p.reward?.count || 0);
  }
  const [bank, four, win, record] = before;
  const opened =
    bank !== a.bank ||
    four !== a.four ||
    win !== a.win ||
    [10, 20, 90].some((n) => record < n && a.record >= n);
  if (opened) a.fresh = true;
  return opened || record !== a.record || a.species !== before[4];
}
