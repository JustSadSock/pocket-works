// Keep the original half-point unit for saves. A split can add 0.5 units (¼ point), exact in binary. 0..110 belong to the common deck.
// Purchases have unique serials and leave play permanently when spent.
export const families = [
  'Цветы',
  'Собаки',
  'Коты',
  'Фрукты',
  'Мебель',
  'Украшения',
  'Транспорт',
  'Сладости',
  'Напитки',
  'Музыка',
  'Одежда',
  'Космос',
];
export const colors = ['Красный', 'Жёлтый', 'Зелёный', 'Синий', 'Фиолетовый', 'Оранжевый'];
// Outside the serial range of older casino/shop cards.
export const MOLT = 1000000000;
// Weights out of 20 in order: miss, double stake, shield, bomb, search, lock.
const previousReels = [
  { cost: 4, weights: [9, 3, 6, 2, 0, 0] },
  { cost: 6, weights: [5, 3, 3, 4, 3, 2] },
  { cost: 10, weights: [2, 4, 0, 3, 5, 6] },
];
// One row per table size from two to six. Prices stay the same.
const paytables = [
  [
    [6, 7, 6, 1, 0, 0],
    [4, 7, 2, 2, 4, 1],
    [2, 8, 0, 1, 7, 2],
  ],
  [
    [6, 6, 7, 1, 0, 0],
    [4, 6, 3, 2, 4, 1],
    [2, 7, 0, 2, 6, 3],
  ],
  [
    [6, 5, 8, 1, 0, 0],
    [4, 5, 4, 3, 3, 1],
    [2, 6, 0, 2, 6, 4],
  ],
  [
    [7, 4, 8, 1, 0, 0],
    [4, 5, 5, 2, 3, 1],
    [2, 6, 0, 2, 6, 4],
  ],
  [
    [7, 4, 8, 1, 0, 0],
    [4, 4, 6, 2, 3, 1],
    [2, 5, 0, 2, 7, 4],
  ],
].map((row) => row.map((weights, i) => ({ cost: previousReels[i].cost, weights })));
export const reels = paytables[2];
export function wheels(g, seats = 4) {
  return g && !g.arcade ? previousReels : paytables[(g?.players.length ?? seats) - 2];
}
export const symbols = [-1, 0, 5, 6, 7, 4];
export function prize(tier, r, g) {
  let offset = Math.floor(r * 20);
  for (const [i, n] of wheels(g)[tier].weights.entries()) {
    offset -= n;
    if (offset < 0) return symbols[i];
  }
  return -1;
}
export const powers = ['Вор', 'Реверс', 'Обмен', 'Бонус', 'Замок', 'Щит', 'Бомба', 'Поиск', 'Линька'];
export const detail = [
  'Заберите случайную карту соперника.',
  'Разверните порядок ходов.',
  'Отдайте свою карту за случайную карту соперника.',
  'Возьмите ещё одну карту из колоды.',
  'Сразу заберите банк, если он ваш.',
  'Отразите следующую кражу или обмен.',
  'Сожгите банк. Игрокам вернутся их ставки.',
  'Выберите любую карту в закрытой колоде.',
  'Замените остальные карты на новые.',
];
export const names = ['Лис', 'Кит', 'Мак', 'Луч', 'Сова', 'Туча'];
export const fmt = (n) => String(n / 2).replace('.', ',');
export const family = (id) => (id < 96 ? Math.floor(id / 8) : -1);
export const ink = (id) => (id < 96 ? (family(id) + (id % 8)) % 6 : -1);
export const power = (id) =>
  id === MOLT ? 8 : id < 96 ? -1 : id < 111 ? (id - 96) % 4 : 4 + ((id - 111) % 4);
export const title = (id) => (id < 96 ? families[family(id)] + ' · ' + colors[ink(id)] : powers[power(id)]);
export const current = (g) => g.players[g.turn];
export const available = (g) => g.deck.length + g.discard.length;
export const canTake = (g) => available(g) > 0 || g.market.length > 0;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const remove = (list, id) => list.splice(list.indexOf(id), 1)[0];
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function create(count, humans, rolls) {
  const deck = shuffle([...Array.from({ length: 111 }, (_, i) => i), MOLT]);
  const players = Array.from({ length: count }, (_, i) => ({
    name: humans === 1 && !i ? 'Вы' : names[i],
    bot: i >= humans,
    hand: deck.splice(0, 6),
    safe: null,
    score: 2, // One starting coin, enough to bet before the first draw.
    shield: false,
  }));
  return {
    players,
    casino: true,
    arcade: true,
    spun: [],
    bankNo: 1,
    wagers: true,
    highStakes: true,
    angling: true,
    tide: true,
    cove: true,
    rolls,
    turn: rolls.indexOf(Math.max(...rolls)),
    direction: 1,
    number: 1,
    deck,
    market: deck.splice(0, 3),
    serial: 0,
    discard: [],
    bank: 0,
    owner: -1,
    pot: [],
    passed: [],
    winner: -1,
    drawn: false,
    played: false,
    used: false,
    bought: false,
    log: [],
  };
}
export function valid(g) {
  try {
    const p = g.players;
    const cards = [
      ...g.market,
      ...g.deck,
      ...g.discard,
      ...g.pot,
      ...p.flatMap((a) => (a.safe == null ? a.hand : [...a.hand, a.safe])),
    ];
    return (
      Array.isArray(p) &&
      p.length >= 2 &&
      p.length <= 6 &&
      p.some((a) => !a.bot) &&
      !!current(g) &&
      (g.spun == null ||
        (Array.isArray(g.spun) &&
          g.spun.length <= p.length &&
          new Set(g.spun).size === g.spun.length &&
          g.spun.every((i) => Number.isInteger(i) && !!p[i]))) &&
      p.every(
        (a) =>
          typeof a.name === 'string' &&
          typeof a.bot === 'boolean' &&
          Array.isArray(a.hand) &&
          Number.isInteger(a.score * 2) &&
          a.score >= 0 &&
          Number.isSafeInteger(a.dream?.count ?? 0) &&
          (a.dream?.count ?? 0) >= 0 &&
          (!a.dream?.basket ||
            (g.cove &&
              a.dream.count > 0 &&
              Number.isSafeInteger(a.dream.basket.fish * 2) &&
              a.dream.basket.fish >= 0 &&
              a.dream.basket.fish <= a.dream.count * 2 &&
              Number.isSafeInteger(a.dream.basket.pearls) &&
              a.dream.basket.pearls >= 0 &&
              a.dream.basket.pearls <= 3 &&
              Array.isArray(a.dream.basket.gifts) &&
              a.dream.basket.gifts.length <= 2 &&
              a.dream.basket.gifts.every((n) => [4, 5, 6, 7].includes(n)))) &&
          Number.isSafeInteger(a.landed ?? 0) &&
          (a.landed ?? 0) >= 0 &&
          Number.isSafeInteger(a.biggest ?? 0) &&
          (a.biggest ?? 0) >= 0 &&
          (a.biggest ?? 0) <= (a.landed ?? 0) &&
          (a.pearls == null || (Number.isSafeInteger(a.pearls) && a.pearls >= 0)) &&
          (a.dream?.bet == null ||
            (Number.isInteger(a.dream.bet) &&
              !!p[a.dream.bet] &&
              ((!g.wagers && a.dream.stake == null) ||
                (a.dream.legacy === true && a.dream.stake == null) ||
                (Number.isInteger(a.dream.stake) &&
                  a.dream.stake >= 1 &&
                  a.dream.stake <= 10 &&
                  Number.isInteger(a.dream.odds * 4) &&
                  a.dream.odds >= 1.25 &&
                  a.dream.odds <= (g.arcade ? 6 : 4)))))
      ) &&
      new Set(cards).size === cards.length &&
      cards.filter((x) => x < 111).length === 111 &&
      (!g.casino || cards.includes(MOLT)) &&
      cards.every((x) => Number.isInteger(x) && x >= 0 && (x === MOLT || x < 111 + g.serial * 4)) &&
      [g.market, g.deck, g.discard, g.pot, g.passed, g.log, g.rolls].every(Array.isArray) &&
      new Set(g.passed).size === g.passed.length &&
      g.passed.length < p.length - 1 &&
      g.passed.every((i) => Number.isInteger(i) && !!p[i] && i !== g.owner) &&
      g.market.length <= 3 &&
      g.rolls.length === p.length &&
      [-1, 1].includes(g.direction) &&
      [g.owner, g.winner].every((i) => i === -1 || !!p[i]) &&
      Number.isInteger(g.bank * 2) &&
      g.bank >= 0 &&
      (g.bank === 0) === (g.owner === -1)
    );
  } catch {
    return false;
  }
}
export function match(ids) {
  if (ids.length < 2 || ids.length > 4 || ids.some((i) => i >= 96) || new Set(ids).size !== ids.length)
    return null;
  const same = (f) => ids.every((i) => f(i) === f(ids[0]));
  const byType = same(family);
  if (!byType && !same(ink)) return null;
  return {
    value: [0, 0, 2, 5, 9][ids.length] * (byType ? 2 : 1),
    byType,
    label: byType ? families[family(ids[0])] : colors[ink(ids[0])],
  };
}
export function sets(hand) {
  const options = [];
  for (const f of [family, ink]) {
    for (const v of new Set(hand.map(f))) {
      if (v < 0) continue;
      const ids = hand.filter((i) => f(i) === v).slice(0, 4);
      if (ids.length > 1) options.push({ ids, ...match(ids) });
    }
  }
  return options.sort((a, b) => b.value - a.value || a.ids.length - b.ids.length);
}
function report(g, line) {
  g.log.unshift(line);
  g.log.length = Math.min(20, g.log.length);
  return line;
}
function recycle(g) {
  if (!g.deck.length && g.discard.length) g.deck = shuffle(g.discard.splice(0));
}
function refill(g) {
  if (g.market.length) return;
  while (g.market.length < 3 && available(g)) {
    recycle(g);
    g.market.push(g.deck.pop());
  }
}
// Decimal odds include the stake. Whole coins × quarter steps keep every return
// exact on the table (one internal score unit is half a coin).
// Seats left                  2     3     4     5     6
const opening = [0, 0, 1.75, 2.5, 3.5, 4, 4];
const holding = [0, 0, 1.5, 1.75, 2, 2.75, 3.5];
const chasing = [0, 0, 2.5, 3.5, 4, 4, 4];
// Calibrated on full games with 2–6 seats (qa/casino-balance.mjs).
// Limit the influence of long hands and use only public information.
const handWeight = [0.33, 0.33, 0.39, 0.44, 0.47];
function liveQuote(g, actor, target, left) {
  const seats = g.players.length;
  const strength = g.players.map((p, i) => {
    if (g.passed.includes(i)) return 0;
    const count = p.hand?.length ?? p.count;
    const hand = Math.max(-4, Math.min(4, count - 6));
    let bias = 0;
    // Holding a bank matters less in a duel, or if the pot makes the
    // owner an immediate target. A challenger still needs a matching set.
    if (i === g.owner) {
      bias = left === 2 ? (seats === 3 ? 0.32 : 0.45) : left === 3 && seats === 3 ? 0.5 : 1;
      if (g.bank >= 20) bias -= 0.35;
      if (left > 2 && p.score + g.bank >= 100) bias -= 0.65;
    } else if (i === g.turn && !g.played) bias = g.owner < 0 ? 0.35 : -0.35;
    return Math.exp(bias + handWeight[seats - 2] * hand);
  });
  const chance = strength[target] / strength.reduce((sum, v) => sum + v, 0);
  const self = actor === target;
  const finalPass = left === 2 && target === g.owner && !g.passed.includes(actor) && !self;
  // A decisive pass on this very combination refunds, so only price
  // the remaining risk. Late observers see a more predictable contest.
  const expected = finalPass ? Math.min(0.68, chance * 0.65) : chance;
  const late = g.passed.includes(actor) && left === 2 && seats >= 4;
  const margin = self ? 0.92 : late ? [0.77, 0.8, 0.84][seats - 4] : 0.935;
  const odds = Math.min(self ? 2.25 : 6, Math.max(1.25, Math.round((4 * margin) / expected) / 4));
  const maxProfit = seats >= 5 ? 5 : 8;
  const limit = Math.min(
    self ? 4 : finalPass ? 3 : left === 2 && seats >= 4 ? 5 : 10,
    chance >= 0.75 ? 1 : chance >= 0.7 ? 3 : 10,
    Math.floor(maxProfit / (odds - 1))
  );
  return { odds, limit };
}
export function quote(g, actor, target) {
  if (!Number.isInteger(target) || !g.players[target] || g.passed.includes(target)) return null;
  const left = g.players.length - g.passed.length;
  if (g.arcade) return liveQuote(g, actor, target, left);
  const odds = (g.owner < 0 ? opening : target === g.owner ? holding : chasing)[left];
  // Older live rooms still validate their original limits.
  const high = g.highStakes;
  // A player can seal their own pot, or concede to the only rival left.
  if (actor === target) return { odds: Math.min(1.5, odds), limit: high ? 4 : 1 };
  if (left === 2 && target === g.owner && !g.passed.includes(actor))
    return { odds: 1.25, limit: high ? 3 : 1 };
  // Keep the biggest possible profit below a quarter of the race to 50.
  const limit = high ? Math.min(10, Math.floor(12 / (odds - 1))) : Math.min(3, Math.floor(4.5 / (odds - 1)));
  return { odds, limit };
}
export const rateText = (odds) => '×' + String(odds).replace('.', ',');
// Bets and fishing run independently of the main turn and never draw from the pot.
export const BITE_MS = 1500;
// Pinned v10 rooms and outstanding catches from pre-1.10 local saves.
const milestones = [
  [10, 5],
  [40, 7],
  [90, 4],
];
export const haul = (n, modern = true) => {
  const count = Number.isSafeInteger(n) && n > 0 ? n : 0;
  const fish = modern ? Math.round(2 * Math.sqrt(count)) / 2 : Math.min(1, count);
  const gifts = modern ? milestones.filter(([at]) => at <= count).map(([, k]) => k) : [];
  const pearls = modern ? Number(count >= 5) + Number(count >= 20) + Math.floor(count / 60) : 0;
  return { fish, gifts, pearls };
};
// A nonempty bank always earns ¼ coin. Further quarters follow the
// personal match total. Checkpoints above 30 double to avoid a hard stop.
function nextQuarter(total) {
  for (const n of [1, 4, 12]) if (total < n) return n;
  let n = 30;
  while (n <= total) n *= 2;
  return n;
}
const prizes = [
  { at: 12, key: 'pearl' },
  { at: 20, key: 5 },
  { at: 45, key: 7, single: true },
  { at: 90, key: 4, single: true },
];
const priorCatch = (p, prize) => (prize.single ? p.biggest : p.landed) || 0;

// One authoritative roll per *successful* hook. A sealed basket travels with
// the pending ticket and is paid once, even after reconnect or a burned pot.
// Unit = half a coin. Long tables and slow games have far more casts.
export function catchOdds(g, p) {
  const d = p.dream || {},
    b = d.basket;
  const total = (p.landed || 0) + (d.count || 0);
  const pace = [1, 1, 1, 1, 1.28, 1.57, 1.84][g.players.length];
  const weight = 1 / (Math.sqrt(pace) + (pace * total) / 5);
  const card = (p.salvaged || 0) + (b?.gifts.length || 0) < 2 ? 0.04 * weight : 0;
  const pearl = (p.divedUp || 0) + (b?.pearls || 0) < 3 ? 0.06 * weight : 0;
  // Freeze the guarantee at the start of a streak. A moving target would
  // outrun the player at six seats.
  const dry = p.dry || 0;
  const guard = Math.min(160, Math.ceil(3 * Math.sqrt(pace) + pace * Math.max(0, total - dry)));
  const coin = dry >= guard ? 1 - card - pearl : 0.3 * weight;
  return { coin, card, pearl };
}
function land(g, p, d) {
  const { coin, card, pearl } = catchOdds(g, p);
  const b = (d.basket ??= { fish: 0, pearls: 0, gifts: [], species: 0 });
  const roll = Math.random(),
    detail = Math.random();
  if (roll < card) {
    const key = detail < 0.64 ? 5 : detail < 0.89 ? 7 : detail < 0.97 ? 6 : 4;
    b.gifts.push(key);
    d.catch = { kind: 'card', key };
  } else if (roll < card + pearl) {
    b.pearls++;
    d.catch = { kind: 'pearl' };
  } else if (roll < card + pearl + coin) {
    const amount = detail < 0.72 ? 0.5 : detail < 0.97 ? 1 : 2;
    b.fish += amount;
    d.catch = { kind: 'coin', amount };
  } else {
    const kind =
      detail < 0.3 ? 0 : detail < 0.55 ? 1 : detail < 0.75 ? 2 : detail < 0.9 ? 3 : detail < 0.98 ? 4 : 5;
    b.species |= 1 << kind;
    d.catch = { kind: 'fish', species: kind };
  }
  p.dry = d.catch.kind === 'fish' ? (p.dry || 0) + 1 : 0;
}
export function fishingReward(g, p, count = p.dream?.count || 0) {
  if (g.cove && p.dream?.basket) {
    const { fish, pearls, gifts } = p.dream.basket;
    return { fish, pearls, gifts: [...gifts] };
  }
  if (!g.tide) return haul(count, !!g.angling);
  const result = { fish: 0, pearls: 0, gifts: [] };
  if (!Number.isSafeInteger(count) || count <= 0) return result;
  const prior = p.landed || 0;
  result.fish = 0.5;
  for (let n = nextQuarter(prior); n <= prior + count; n = nextQuarter(n)) result.fish += 0.5;
  for (const prize of prizes) {
    const progress = priorCatch(p, prize);
    const total = prize.single ? count : prior + count;
    if (progress >= prize.at || total < prize.at) continue;
    if (prize.key === 'pearl') result.pearls++;
    else result.gifts.push(prize.key);
  }
  return result;
}

// Display the same threshold the server will check. Previous records rule
// out repeats; the current bank starts from zero for single-bank prizes.
export function fishingGoal(g, p) {
  const count = p.dream?.count || 0;
  if (!g.tide) {
    const next = milestones.find(([at]) => count < at);
    const pearl = count < 5 ? 5 : count < 20 ? 20 : (Math.floor(count / 60) + 1) * 60;
    return next && next[0] < pearl
      ? { label: powers[next[1]], at: next[0], progress: count, single: true }
      : { label: 'Жемчужина', at: pearl, progress: count, single: true };
  }
  const total = (p.landed || 0) + count;
  for (const prize of prizes) {
    const progress = prize.single ? count : total;
    if (priorCatch(p, prize) >= prize.at || progress >= prize.at) continue;
    return {
      label: prize.key === 'pearl' ? 'Жемчужина' : powers[prize.key],
      at: prize.at,
      progress,
      single: !!prize.single,
    };
  }
  return { label: '+0,25', at: nextQuarter(total), progress: total, single: false };
}
export function sideAction(g, a, actor, now = Date.now()) {
  const player = g.players[actor];
  if (!player || g.winner >= 0 || !g.bankNo || a.bankNo !== g.bankNo) return false;
  const d = player.dream || {};
  if (a.type === 'bet') {
    const offer = quote(g, actor, a.target);
    if (
      d.bet != null ||
      !offer ||
      a.odds !== offer.odds ||
      !Number.isInteger(a.stake) ||
      a.stake < 1 ||
      a.stake > offer.limit ||
      a.stake * 2 > player.score
    )
      return false;
    player.score -= a.stake * 2;
    d.bet = a.target;
    d.stake = a.stake;
    d.odds = offer.odds;
    if (g.arcade) {
      // Record control at purchase, never infer it retroactively on old tickets.
      if (actor === a.target) d.self = true;
      else if (g.owner === a.target && !g.passed.includes(actor) && g.players.length - g.passed.length === 2)
        d.closeAt = g.pot.length;
    }
  } else {
    if (!g.bank || !g.passed.includes(actor)) return false;
    if (a.type === 'cast') {
      if ((d.bite && now <= d.bite + BITE_MS) || now < (d.reeled || 0) + 470) return false;
      d.bite = now + 1250 + Math.floor(Math.random() * 1450);
      d.fish = null;
      delete d.catch;
    } else if (a.type === 'hook' && d.bite && a.bite === d.bite) {
      const caught = now >= d.bite && now <= d.bite + BITE_MS;
      d.reeled = now;
      d.bite = 0;
      d.fish = caught ? Math.floor(Math.random() * 4) : -1;
      if (caught) {
        if (g.cove && (!d.count || d.basket)) land(g, player, d);
        d.count = (d.count || 0) + 1;
      }
    } else return false;
  }
  d.seq = (d.seq || 0) + 1;
  player.dream = d;
  return true;
}
function settle(g, burn = false, locked = false) {
  const size = g.pot.length;
  const p = g.players[g.owner],
    n = g.bank;
  g.discard.push(...g.pot.splice(0));
  g.bank = 0;
  g.owner = -1;
  g.passed = [];
  const winner = burn ? -1 : g.players.indexOf(p);
  if (!burn) {
    p.bestBank = Math.max(n, p.bestBank || 0);
    p.score += n;
    if (p.score >= 100) g.winner = winner;
  }
  g.bankNo = (g.bankNo || 1) + 1;
  payTickets(g, winner, locked, size);
  g.tide = true;
  g.cove = true;
  if (g.arcade) {
    g.spun = [];
    g.bought = false;
  }
  if (burn) return 'Банк сгорел';
  return p.name + ' · банк +' + fmt(n);
}
// No winner means a void ticket. An unfinished pot at game over also
// returns the stake, without changing who crossed the finish line first.
function payTickets(g, winner, locked = false, size = -1) {
  for (const [i, q] of g.players.entries()) {
    const d = q.dream;
    const basket = d?.count ? fishingReward(g, q) : { fish: 0, pearls: 0, gifts: [] };
    delete q.facing;
    delete q.dream;
    delete q.reward;
    if (!d || (d.bet == null && !d.count)) continue;
    const cost = (d.stake || 0) * 2;
    const hit = d.bet === winner;
    const fixed = hit && (locked ? i === winner && d.self : i === g.turn && d.closeAt === size);
    const refund = cost > 0 && (winner < 0 || !!fixed);
    // Honour a free prediction already made in a saved 1.5 game.
    const payout = refund ? cost : hit ? (cost ? cost * d.odds : 2) : 0;
    const { fish, gifts, pearls } = basket;
    if (d.count && g.tide) {
      q.landed = (q.landed || 0) + d.count;
      q.biggest = Math.max(q.biggest || 0, d.count);
    }
    if (d.basket) {
      q.salvaged = (q.salvaged || 0) + gifts.length;
      q.divedUp = (q.divedUp || 0) + pearls;
      q.species = (q.species || 0) | d.basket.species;
    }
    if (pearls) q.pearls = (q.pearls || 0) + pearls;
    for (const k of gifts) q.hand.push(111 + 4 * g.serial++ + k - 4);
    const net = payout - cost;
    q.reward = {
      amount: payout + fish,
      bet: d.bet,
      winner,
      count: d.count || 0,
      net,
      refund,
      fish,
      gifts,
      pearls,
    };
    q.score += payout + fish;
    if (q.score >= 100 && g.winner < 0) g.winner = i;
    if (pearls) report(g, q.name + ' · жемчуг +' + pearls);
    if (fish) report(g, q.name + ' · улов ×' + d.count + '  +' + fmt(fish));
    if (d.bet != null)
      report(
        g,
        q.name + (refund ? ' · возврат ' + fmt(cost) : ' · ставка ' + (net > 0 ? '+' : '') + fmt(net))
      );
  }
}
function checkFinish(g, p) {
  if (p.score < 100) return;
  g.winner = g.players.indexOf(p);
  payTickets(g, -1);
}
export function reason(g, id, actor = g.turn) {
  const k = power(id),
    p = g.players[actor];
  if (g.passed.includes(actor)) return 'Пас до конца банка';
  if (actor === g.turn ? g.used : g.interrupts?.includes(actor)) return 'Уже сыграна особая карта';
  if (k === 4 && g.owner !== actor) return 'Сначала перехватите банк';
  if (k === 5 && p.shield) return 'Щит уже действует';
  if (k === 6 && !g.bank) return 'Банк пуст';
  if ((k === 3 || k === 7) && !available(g)) return 'В колоде нет карт';
  if ((k === 0 || k === 2) && !g.players.some((a, i) => a !== p && !g.passed.includes(i) && a.hand.length))
    return 'У соперников нет карт';
  if (k === 8 && p.hand.length === 1) return 'Рука пуста';
  if (k === 8 && available(g) < p.hand.length - 1) return 'Мало карт в колоде';
  if (k === 2 && p.hand.length < 2) return 'Нечего отдать взамен';
  return '';
}
export function act(g, a, actor = g.turn) {
  if (!g.players[actor] || (actor !== g.turn && !['use', 'safe', 'spin'].includes(a.type))) return false;
  if (g.winner >= 0 || (g.bank && g.passed.includes(g.turn))) return false;
  const p = g.players[actor],
    h = p.hand,
    name = p.name + ' · ';
  // The vault is outside every hand and draw pool. Swapping its contents
  // is atomic so no other move can claim the protected card in between.
  if (a.type === 'safe') {
    if (g.passed.includes(actor)) return false;
    const old = p.safe;
    if (a.id === null) {
      if (old == null) return false;
      h.push(old);
    } else {
      const slot = h.indexOf(a.id);
      if (slot < 0 || !Number.isSafeInteger(a.id)) return false;
      if (old == null) h.splice(slot, 1);
      else h[slot] = old;
    }
    p.safe = a.id;
    return true;
  }
  if (a.type === 'pearl') {
    const slot = g.market.indexOf(a.id);
    if (slot < 0 || !(p.pearls > 0) || g.dived || g.passed.includes(actor)) return false;
    p.pearls--;
    g.dived = true;
    h.push(g.market.splice(slot, 1)[0]);
    refill(g);
    return report(g, name + 'жемчуг → ' + title(a.id));
  }
  if (a.type === 'take') {
    if (g.drawn) return false;
    let line;
    if (a.id == null) {
      if (!available(g)) return false;
      const n = Math.min(2, available(g));
      for (let i = 0; i < n; i++) {
        recycle(g);
        h.push(g.deck.pop());
      }
      line = 'из колоды ×' + n;
    } else {
      if (!g.market.includes(a.id)) return false;
      h.push(remove(g.market, a.id));
      refill(g);
      line = 'с рынка · ' + (families[family(a.id)] || powers[power(a.id)]);
    }
    g.drawn = true;
    return report(g, name + line);
  }
  if (a.type !== 'use' && a.type !== 'spin' && !g.drawn && canTake(g)) return false;
  if (a.type === 'set') {
    const m = match(a.ids);
    if (!m || g.played || !a.ids.every((id) => h.includes(id))) return false;
    g.pot.push(...a.ids.map((id) => remove(h, id)));
    g.lastSize = a.ids.length;
    if (g.lastSize === 4) p.quartet = true;
    const share = m.value / 2;
    p.score += share;
    g.bank += share;
    checkFinish(g, p);
    g.played = true;
    g.owner = g.turn;
    return report(g, name + m.label + ' +' + fmt(share) + ' · банк +' + fmt(share));
  }

  if (a.type === 'spin') {
    const tier = a.tier;
    if (g.spun.includes(actor) || !Number.isInteger(tier) || !reels[tier] || p.score < reels[tier].cost)
      return false;
    const { cost } = reels[tier],
      result = prize(tier, Math.random(), g);
    g.spun.push(actor);
    if (actor === g.turn) g.bought = true;
    p.score -= cost;
    if (result === 0) p.score += cost * 2;
    if (result > 0) h.push(111 + 4 * g.serial++ + result - 4);
    checkFinish(g, p);
    g.spin = { seq: (g.spin?.seq || 0) + 1, actor, tier, result };
    return report(
      g,
      name +
        '−' +
        fmt(cost) +
        ' · ' +
        (result < 0 ? 'Пусто' : result === 0 ? '+' + fmt(2 * cost) : powers[result])
    );
  }
  if (a.type === 'use') {
    const { id, target, give, find } = a,
      k = power(id),
      other = g.players[target];
    if (!h.includes(id) || k < 0 || reason(g, id, actor)) return false;
    let line = name + powers[k];
    const fx = { seq: (g.fx?.seq || 0) + 1, actor, k, blocked: false };
    if (k === 0 || k === 2) {
      if (
        !other ||
        other === p ||
        g.passed.includes(target) ||
        !other.hand.length ||
        (k === 2 && (!h.includes(give) || give === id))
      )
        return false;
      fx.target = target;
      if (other.shield) {
        other.shield = false;
        fx.blocked = true;
        line += ' · щит ' + other.name;
      } else {
        const lost = remove(other.hand, pick(other.hand));
        h.push(lost);
        if (k === 2) other.hand.push(remove(h, give));
        line = p.name + (k === 0 ? ' забирает карту у ' : ' меняется с ') + other.name;
        const receipt = (q, text) => {
          q.receipts = [text, ...(q.receipts || [])].slice(0, 6);
        };
        receipt(other, p.name + (k === 0 ? ' забирает ' : ' забирает в обмен ') + title(lost));
        if (k === 2) receipt(other, 'От ' + p.name + ' получено · ' + title(give));
        receipt(p, 'От ' + other.name + ' получено · ' + title(lost));
      }
    }
    if (k === 1) g.direction *= -1;
    if (k === 3) {
      recycle(g);
      h.push(g.deck.pop());
    }
    if (k === 4) line = 'Замок · ' + settle(g, false, true);
    if (k === 5) p.shield = true;
    if (k === 6) line = name + settle(g, true);
    if (k === 7) {
      const pool = g.deck.length ? g.deck : g.discard;
      if (!pool.includes(find)) return false;
      recycle(g);
      h.push(remove(g.deck, find));
      shuffle(g.deck);
    }
    remove(h, id);
    if (k === 8) {
      // Draw before returning anything, even when recycling the discard.
      const old = h.splice(0);
      for (let i = 0; i < old.length; i++) {
        recycle(g);
        h.push(g.deck.pop());
      }
      g.discard.push(...old.filter((x) => x < 111));
    }
    if (id < 111 || id === MOLT) g.discard.push(id);
    if (actor === g.turn) g.used = true;
    else (g.interrupts ??= []).push(actor);
    g.fx = fx;
    return report(g, line);
  }
  if (a.type !== 'end') return false;
  let line = '';
  if (g.bank && g.turn !== g.owner && !g.passed.includes(g.turn)) {
    g.passed.push(g.turn);
    line = report(g, p.name + ' · пас до конца банка');
    if (g.passed.length === g.players.length - 1) line = report(g, settle(g));
  }
  if (g.winner < 0) {
    do {
      g.turn = (g.turn + g.direction + g.players.length) % g.players.length;
    } while (g.bank && (g.owner === g.turn || g.passed.includes(g.turn)));
    g.drawn = g.played = g.bought = g.used = false;
    g.interrupts = [];
    g.dived = false;
    if (!g.arcade) g.spun = [];
    else g.bought = g.spun.includes(g.turn);
    g.number++;
    refill(g);
  }
  return line || true;
}
export const faces = ['Хохочу', 'Влюблён', 'Вот это да!', 'Закипаю', 'Реву', 'Круто!'];
// A disposition changes what a bot waits for and what risks it takes,
// never its information, odds, hand size or score.
export const traits = [
  { title: 'Ловкач', market: 0.84, challenge: 1.1, lock: 10, spin: 0.36, cheer: 5 },
  { title: 'Копилка', market: 0.85, challenge: 0.42, lock: 14, spin: 0.08, cheer: 1 },
  { title: 'Везунчик', market: 0.42, challenge: 1, lock: 14, spin: 0.76, cheer: 0 },
  { title: 'Шустрик', market: 0.74, challenge: 1.85, lock: 8, spin: 0.32, cheer: 2 },
  { title: 'Тактик', market: 1, challenge: 0.74, lock: 10, spin: 0.2, cheer: 5 },
  { title: 'Шалун', market: 0.52, challenge: 1.28, lock: 12, spin: 0.48, cheer: 0 },
];
export function character(p, i) {
  return p.bot ? traits[p.style ?? i] : null;
}
// Reactions only follow public actions. Don't consume randomness or let
// private hands influence what another player sees.
export function botReaction(g, i, a, previousOwner) {
  const style = character(g.players[i], i);
  const target = a.type === 'use' ? g.fx?.target : null;
  if (target != null && g.players[target].bot) {
    const victim = character(g.players[target], target);
    const face = g.fx.blocked ? victim.cheer : [traits[1], traits[2]].includes(victim) ? 4 : 3;
    return { seat: target, face };
  }
  if (previousOwner >= 0 && g.players[previousOwner].bot) {
    if (a.type === 'end' && g.owner < 0)
      return { seat: previousOwner, face: character(g.players[previousOwner], previousOwner).cheer };
    if (a.type === 'set' && g.bank >= 14) return { seat: previousOwner, face: 2 };
  }
  if (!style) return null;
  if (a.type === 'spin')
    return { seat: i, face: g.spin.result < 0 ? 4 : g.spin.result === 4 ? 2 : style.cheer };
  if (a.type === 'set' && (g.lastSize >= 3 || (previousOwner >= 0 && g.bank >= 12)))
    return { seat: i, face: style.cheer };
  if (a.type === 'use' && g.fx?.blocked) return { seat: i, face: 3 };
  if (a.type === 'use' && [0, 2, 6].includes(g.fx?.k)) return { seat: i, face: 0 };
  return null;
}
// Bots observe exposed information and their own hand only. Save small pairs
// for a challenge. Cash out a large pot even if it costs the last few points.
export function decide(g) {
  const p = current(g),
    style = character(p, g.turn),
    h = p.hand,
    best = sets(h)[0],
    has = (k) => h.find((i) => power(i) === k);
  const use = (k, extra = {}) => ({ type: 'use', id: has(k), ...extra });
  if (!g.drawn && canTake(g)) {
    const ranked = g.market
      .map((id) => ({ id, gain: (sets([...h, id])[0]?.value || 0) - (best?.value || 0) }))
      .sort((a, b) => b.gain - a.gain);
    return {
      type: 'take',
      id:
        !available(g) ||
        ranked[0]?.gain >= 4 ||
        (ranked[0]?.gain >= 2 && Math.random() < (style?.market ?? 0.68))
          ? ranked[0]?.id
          : undefined,
    };
  }
  if (!g.used && g.turn === g.owner && (g.bank >= (style?.lock ?? 12) || p.score + g.bank >= 100)) {
    if (has(4) != null) return use(4);
    if (!g.bought && p.score >= 12 && g.bank >= 16 && Math.random() < (style?.spin ?? 0.45))
      return { type: 'spin', tier: 2 };
  }
  // Early in a large round, a small challenge is likely to be stolen.
  // Accumulate triples unless the pot is about to close or decide the game.
  const crowded = g.players.length >= 4;
  const imminent = g.owner >= 0 && g.passed.length === g.players.length - 2;
  const threat = g.owner >= 0 && g.players[g.owner].score + g.bank >= 100;
  const playNow =
    (best && p.score + best.value / 2 >= 100) ||
    threat ||
    (imminent && g.bank >= 10) ||
    g.bank >= 32 ||
    !available(g) ||
    best?.value >= (crowded && g.bank ? 9 : 5) ||
    h.length >= (crowded ? 12 : 9) ||
    Math.random() < (crowded && g.bank ? 0.065 : 0.22) * (style?.challenge ?? 1);
  if (!g.played && best && playNow) return { type: 'set', ids: best.ids };
  if (!g.used) {
    const t = g.players
      .map((q, i) => ({ q, i }))
      .filter((o) => o.q !== p && !g.passed.includes(o.i) && o.q.hand.length)
      .sort((a, b) => b.q.score - a.q.score)[0]?.i;
    const ready = (k) => has(k) != null && !reason(g, has(k));
    if (style === traits[5] && ready(2)) return use(2, { target: t, give: h.find((id) => id !== has(2)) });
    if (ready(0)) return use(0, { target: t });
    if (ready(3)) return use(3);
    if (ready(7)) {
      const list = g.deck.length ? g.deck : g.discard;
      return use(7, {
        find: list
          .slice()
          .sort((a, b) => (sets([...h, b])[0]?.value || 0) - (sets([...h, a])[0]?.value || 0))[0],
      });
    }
    if (ready(8) && !best && h.length >= 4) return use(8);
    if (ready(5)) return use(5);
    if (ready(6) && g.owner !== g.turn && !g.played && !best && g.bank >= 16) return use(6);
    if (ready(2)) return use(2, { target: t, give: h.find((id) => id !== has(2)) });
    if (ready(1) && (!g.bank || !g.passed.length) && available(g) > 3) return use(1);
    if (
      !g.bought &&
      p.score >= 8 &&
      !best &&
      g.owner !== g.turn &&
      g.bank >= 10 &&
      Math.random() < (style?.spin ?? 0.4)
    )
      return { type: 'spin', tier: p.score >= 18 ? 1 : 0 };
  }
  return { type: 'end' };
}
