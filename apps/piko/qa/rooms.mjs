// Run against a local Wrangler with real Durable Object storage and WebSockets.
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { create } from '../rules.js';

const url = 'http://127.0.0.1:8787/apps/piko/';
const browsers = [],
  errors = [],
  sockets = new Map();
const local = create(2, 2, [6, 1]);
const read = (p) => p.evaluate(() => JSON.parse(window.render_game_to_text()));
const tap = (p, cmd) =>
  p
    .locator('[data-action="' + cmd + '"]')
    .first()
    .tap();
const screen = (p, s) => p.waitForFunction((s) => JSON.parse(window.render_game_to_text()).screen === s, s);
async function open(engine, suffix = '') {
  const b = await engine.launch({
    headless: true,
    ...(engine === chromium ? { args: ['--enable-unsafe-swiftshader'] } : {}),
  });
  browsers.push(b);
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    hasTouch: true,
  });

  // Verify playback on both the ringing seat and the other client.
  await p.addInitScript(() => {
    window.chimes = 0;
    if (window.AudioBufferSourceNode) {
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        const result = start.apply(this, args);
        if (args[2] === 1.9) window.chimes++;
        return result;
      };
    }
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = async function () {
      await play.call(this);
      if (this.src.endsWith('/bell.wav')) window.chimes++;
    };
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload);
      const state = m.type === 'room_joined' ? m.state : m.event?.payload;
      if (!state?.game) return;
      const g = state.game;
      if (
        g.deck ||
        g.discard ||
        g.players.some((q, i) => i !== state.me && (q.hand || 'safe' in q || 'dream' in q || 'reward' in q))
      )
        errors.push('Unexpected private data');
    })
  );
  await p.routeWebSocket('**/pocketnet/ws', (ws) => {
    ws.connectToServer();
    sockets.set(p, ws);
  });
  await p.addInitScript((g) => {
    if (!localStorage.getItem('pocket-works:piko'))
      localStorage.setItem('pocket-works:piko', JSON.stringify({ g, humans: 2, count: 2 }));
  }, local);
  await p.goto(url + suffix);
  await p.waitForFunction(() => !!window.render_game_to_text);
  return p;
}
try {
  const host = await open(chromium);
  await tap(host, 'online');
  await tap(host, 'createRoom');
  await screen(host, 'lobby');
  const code = (await read(host)).online.code;
  await tap(host, 'addBot');
  await host.waitForFunction(() => JSON.parse(window.render_game_to_text()).online.seats[1]?.bot);
  assert.equal((await read(host)).online.seats[1].profile, null);
  const guest = await open(webkit, '?room=' + code);
  await tap(guest, 'connect');
  await screen(guest, 'lobby');
  assert.equal((await read(guest)).online.seat, 1);
  assert.equal((await read(guest)).online.seats[2].bot, true);
  assert.equal(await guest.locator('[data-action="removeBot"]').count(), 0);
  await host.waitForFunction(() => JSON.parse(window.render_game_to_text()).online.seats.length === 3);
  await tap(host, 'removeBot');
  for (const page of [host, guest])
    await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).online.seats.length === 2);
  await tap(host, 'netStart');
  for (const page of [host, guest]) {
    await screen(page, 'roll');
    await tap(page, 'begin');
    await screen(page, 'play');
  }
  const a = await read(host),
    b = await read(guest);
  assert.deepEqual(a.game.market, b.game.market);
  assert.equal(a.game.turn, b.game.turn);
  const [active, other] = a.game.turn ? [guest, host] : [host, guest];
  await tap(other, 'ring');
  for (const page of [active, other]) {
    await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).online.bell?.n === 1);
    assert.equal((await read(page)).online.rev, a.online.rev);
    await page.waitForFunction(() => window.chimes === 1);
  }
  assert(!(await read(other)).actions.some((o) => o.action === 'deck'));
  await tap(other, 'emotions');
  await tap(other, 'cheer1');
  for (const page of [active, other]) {
    await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).online.cheer?.face === 1);
    const after = await read(page);
    assert.equal(after.online.cheer.seat, (await read(other)).online.seat);
    assert(after.camera.expressions.some(([seat, face]) => seat === after.online.cheer.seat && face === 1));
    assert.equal(after.online.rev, a.online.rev);
  }
  await tap(other, 'shop');
  await tap(other, 'bets');
  await tap(other, 'guess' + a.game.turn);
  await tap(other, 'placeBet');
  await other.waitForFunction(() => JSON.parse(window.render_game_to_text()).game.casino?.bet != null);
  const bettor = (await read(other)).online.seat;
  assert.equal((await read(other)).game.scores[bettor], '0');
  await active.waitForFunction(
    (seat) => JSON.parse(window.render_game_to_text()).game.scores[seat] === '0',
    bettor
  );
  assert.equal((await read(other)).online.rev, a.online.rev);
  await tap(other, 'backCasino');
  await tap(other, 'exitCasino');
  const privateCard = (await read(other)).game.hand[0];
  await tap(other, 'vault');
  await other.locator('[data-action^="store"]').first().tap();
  await other.waitForFunction(() => JSON.parse(window.render_game_to_text()).game.hand.length === 5);
  await active.waitForFunction(
    (rev) => JSON.parse(window.render_game_to_text()).online.rev > rev,
    a.online.rev
  );
  assert.equal((await read(other)).game.safe.card, privateCard);
  assert.equal((await read(active)).game.safe.card, null);
  await tap(active, 'deck');
  for (const page of [active, other])
    await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).game.drawn);
  const hand = (await read(active)).game.hand;
  assert.equal(hand.length, 8);
  assert.equal((await read(other)).game.safe.card, privateCard);
  await other.reload();
  await other.waitForFunction(() => !!window.render_game_to_text);
  await screen(other, 'play');
  assert.equal((await read(other)).game.safe.card, privateCard);
  await tap(other, 'shop');
  assert.equal((await read(other)).game.casino.bet, a.game.turn);
  assert.equal((await read(other)).game.casino.odds, 1.5);
  assert.equal((await read(other)).game.casino.stake, 1);
  assert.equal((await read(other)).game.scores[bettor], '0');
  await tap(other, 'exitCasino');
  await tap(other, 'vault');
  await tap(other, 'withdraw');
  await other.waitForFunction(() => JSON.parse(window.render_game_to_text()).game.hand.length === 6);
  assert.equal((await read(other)).game.hand.at(-1), privateCard);
  await sockets.get(active).close({ code: 4001, reason: 'connection test' });
  await screen(active, 'connecting');
  await screen(active, 'play');
  assert.deepEqual((await read(active)).game.hand, hand);
  await active.reload();
  await active.waitForFunction(() => !!window.render_game_to_text);
  await screen(active, 'play');
  assert.deepEqual((await read(active)).game.hand, hand);
  await tap(active, 'end');
  await other.locator('[data-action^="market"]').first().tap();
  await other.waitForFunction(() => JSON.parse(window.render_game_to_text()).game.hand.length === 7);
  for (const page of [active, other]) {
    await tap(page, 'pause');
    await tap(page, 'depart');
    await tap(page, 'leaveRoom');
    await screen(page, 'menu');
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('pocket-works:piko')).g),
      local
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    'Two seats, audible bell, private safe and hands, socket recovery, refresh, market, exit and local saves passed'
  );
} finally {
  for (const browser of browsers) await browser.close();
}
