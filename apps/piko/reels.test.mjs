import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripFor, detent, drumAngle, stops, stroke } from './reels.js';
import { wheels, symbols } from './rules.js';

test('All payouts on 2–6 seats line up on their actual three strips, including the legacy game', () => {
  for (const arcade of [true, false])
    for (let n = 2; n <= 6; n++) {
      const offers = wheels({ arcade, players: Array(n) });
      for (const [tier, offer] of offers.entries())
        for (const [i, chance] of offer.weights.entries()) {
          if (!chance) continue;
          for (const kiosk of [false, true]) {
            const result = symbols[i];
            const o = { tier, kiosk, spin: { result } };
            const line = [0, 1, 2].map((j) => {
              const pos = Math.round((-(detent(o, j) + (kiosk ? 0.57 : 0)) * 4) / Math.PI);
              assert(pos >= 0 && pos < 8);
              return stripFor(o)[pos];
            });
            if (result < 0) assert.equal(new Set(line).size, 3);
            else assert.deepEqual(line, [result, result, result]);
          }
        }
    }
  assert(!stripFor({ tier: 0 }).includes(4));
});
test('Reels start from the live angle, settle on their own click, then stay put', () => {
  for (const tier of [0, 1, 2]) {
    const o = { tier, run: { starts: [0.42, -1.2, 2.05] }, spin: { result: 0 } };
    for (const [j, stop] of stops.entries()) {
      const start = o.run.starts[j];
      assert.equal(drumAngle(o, j, 0), start);
      const final = detent(o, j);
      const angle = drumAngle(o, j, stop);
      assert(angle - start > Math.PI * 3);
      for (const at of [stop, (stop + 1) / 2, 1]) {
        assert(Math.abs(Math.sin((drumAngle(o, j, at) - final) * 0.5)) < 1e-7);
      }
    }
    assert.equal(stroke(0, tier), 0);
    assert(Math.abs(stroke(1, tier)) < 1e-6);
  }
});
