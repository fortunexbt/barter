import assert from "node:assert/strict";
import { test } from "node:test";
import { cargoValue, makeBook, type Trader } from "../src/engine/book.ts";
import { clearRings, everyRing, landedWeights, packRings, ringWeight } from "../src/engine/clear.ts";
import { bondFor, clearToHold, PriceMoves, replayRing, walkerAt, WALK_RULE, worstRegrets } from "../src/engine/hold.ts";
import { openMarket } from "../src/engine/market.ts";
import { lastMonth, monthIndex, usdPerTonne } from "../src/engine/prices.ts";
import { random } from "../src/engine/random.ts";

const month = monthIndex("2022-03") as number;
const market = openMarket(makeBook(2, month), { month, tolerance: 0.1, closed: [] });
const weights = landedWeights(market);
const rings = everyRing(weights, 5);
const moves = new PriceMoves(month, 1);

test("a trader walks exactly when keeping its cargo beats the deal by more than the penalty", () => {
  for (const ring of rings.slice(0, 200)) {
    // Worked out again from dollars, one trader at a time.
    let worst = Number.NEGATIVE_INFINITY;
    ring.forEach((giver, i) => {
      const trader = ring[(i + 1) % ring.length];
      const next = (t: Trader) => market.given[t.id] * (usdPerTonne(t.holds, month + 1) / usdPerTonne(t.holds, month));
      const offer = market.offers[giver][trader];
      assert.ok(offer);
      worst = Math.max(worst, 0.9 - (next(market.book[giver]) - offer.freight) / next(market.book[trader]));
    });
    const walker = walkerAt(market, ring, month + 1, WALK_RULE);
    assert.equal(walker !== null, worst > WALK_RULE.penalty);
    if (walker) assert.ok(Math.abs(walker.regret - worst) < 1e-12);
  }
});

test("at the handshake nobody walks", () => {
  for (const ring of rings) assert.equal(walkerAt(market, ring, month, { wait: 1, penalty: 0 }), null);
});

test("the replay never reads a price from after the handshake", () => {
  assert.equal(moves.count, month);
  // The last move it knows ends in the handshake month.
  const last = moves.of("nickel").at(-1);
  assert.equal(last, usdPerTonne("nickel", month) / usdPerTonne("nickel", month - 1));
});

test("the record counts months the slow way too", () => {
  for (const ring of rings.slice(0, 40)) {
    let held = 0;
    for (let start = 0; start + 1 <= month; start += 1) {
      const stays = ring.every((giver, i) => {
        const trader = ring[(i + 1) % ring.length];
        const move = (id: number) => usdPerTonne(market.book[id].holds, start + 1) / usdPerTonne(market.book[id].holds, start);
        const offer = market.offers[giver][trader];
        return offer !== null && 0.9 - (market.given[giver] * move(giver) - offer.freight) / (market.given[trader] * move(trader)) <= 0.05;
      });
      if (stays) held += 1;
    }
    assert.deepEqual(replayRing(market, ring, moves, WALK_RULE), { tried: month, held, chance: (held + 1) / (month + 2) });
  }
});

test("a deposit of the size asked for would have held the ring in at least that share of past months", () => {
  for (const ring of rings.slice(0, 100)) {
    const bond = bondFor(market, ring, moves, 0.95);
    assert.ok(bond !== null);
    const worst = worstRegrets(market, ring, moves);
    const heldBy = (size: number) => worst.filter((short) => short <= size).length / worst.length;
    assert.ok(heldBy(bond) >= 0.95);
    if (bond > 0) assert.ok(heldBy(bond - 1e-9) < 0.96);
  }
  assert.equal(bondFor(market, rings[0], new PriceMoves(5, 1), 0.95), null);
});

test("picking rings to hold is the best expected delivery, checked against brute force", () => {
  const next = random(99);
  for (let round = 0; round < 60; round += 1) {
    const n = 7;
    const small = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i !== j && next() < 0.4 ? 1 + Math.floor(next() * 5e6) : 0)));
    const list = everyRing(small, 4);
    // Values unrelated to length or weight, as survival odds are.
    const values = list.map((ring) => ringWeight(ring, small) * next());
    let best = 0;
    const search = (at: number, used: number, value: number) => {
      best = Math.max(best, value);
      for (let i = at; i < list.length; i += 1) {
        const mask = list[i].reduce((bits, id) => bits | (1 << id), 0);
        if (!(used & mask)) search(i + 1, used | mask, value + values[i]);
      }
    };
    search(0, 0, 0);
    assert.ok(Math.abs(packRings(n, list, values).value - best) < 1e-3);
  }
});

test("on its own yardstick, picking to hold is never worse than picking the most valuable", () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const at = lastMonth - 3;
    const m = openMarket(makeBook(seed, at), { month: at, tolerance: 0.1, closed: [] });
    const history = new PriceMoves(at, 1);
    const most = clearRings(landedWeights(m), 5);
    const hold = clearToHold(m, 5, history, WALK_RULE);
    const expected = most.rings.reduce((sum, ring) => sum + ringWeight(ring, landedWeights(m)) * replayRing(m, ring, history, WALK_RULE).chance, 0);
    assert.ok(hold.value >= expected - 1);
    assert.ok(hold.agreed <= most.value);
  }
});

test("given values are the cargo at its month's price after the quality discount", () => {
  assert.ok(market.book.every((trader, id) => market.given[id] === cargoValue(trader, month)));
});
