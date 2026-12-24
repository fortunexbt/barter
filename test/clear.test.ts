import assert from "node:assert/strict";
import { test } from "node:test";
import { cargoValue, makeBook, withVisitor } from "../src/engine/book.ts";
import { clearRings, everyRing, landedWeights, preferences, ringWeight, topTradingCycles, type Weights } from "../src/engine/clear.ts";
import { acceptable, openMarket } from "../src/engine/market.ts";
import { lastMonth, monthIndex } from "../src/engine/prices.ts";
import { random, shuffled } from "../src/engine/random.ts";

function randomWeights(n: number, density: number, next: () => number): number[][] {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i !== j && next() < density ? 1 + Math.floor(next() * 9_000_000) : 0)),
  );
}

/**
 * The answer from first principles: the best value of every subset of traders,
 * where the lowest trader left either sits out or joins any ring on its subset.
 * Rings are found by trying every order, with none of the solver's code.
 */
function bruteForce(weights: Weights, cap: number): number {
  const n = weights.length;
  const ringBest = new Float64Array(1 << n);
  const extend = (start: number, at: number, used: number, size: number, value: number) => {
    if (size > 1 && weights[at][start] > 0) ringBest[used] = Math.max(ringBest[used], value + weights[at][start]);
    if (size === cap) return;
    for (let to = start + 1; to < n; to += 1) {
      if (!(used & (1 << to)) && weights[at][to] > 0) extend(start, to, used | (1 << to), size + 1, value + weights[at][to]);
    }
  };
  for (let start = 0; start < n; start += 1) extend(start, start, 1 << start, 1, 0);
  const best = new Float64Array(1 << n);
  for (let left = 1; left < 1 << n; left += 1) {
    const low = left & -left;
    const rest = left ^ low;
    best[left] = best[rest];
    for (let part = rest; part > 0; part = (part - 1) & rest) {
      const ring = part | low;
      if (ringBest[ring] > 0) best[left] = Math.max(best[left], ringBest[ring] + best[left ^ ring]);
    }
  }
  return best[(1 << n) - 1];
}

function assertLegal(rings: readonly (readonly number[])[], weights: Weights, cap: number) {
  const seen = new Set<number>();
  for (const ring of rings) {
    assert.ok(ring.length >= 2 && ring.length <= cap);
    ring.forEach((from, i) => {
      assert.ok(!seen.has(from), `trader ${from} is in two rings`);
      seen.add(from);
      assert.ok(weights[from][ring[(i + 1) % ring.length]] > 0, "a delivery nobody would accept");
    });
  }
}

test("the clearing matches brute force on 1,200 small markets", () => {
  const next = random(20260801);
  let compared = 0;
  for (let round = 0; round < 240; round += 1) {
    const n = 3 + Math.floor(next() * 6);
    const weights = randomWeights(n, 0.15 + next() * 0.5, next);
    for (const cap of [2, 3, 4, 5, n]) {
      const result = clearRings(weights, cap);
      assertLegal(result.rings, weights, Math.max(cap, 2));
      assert.equal(result.value, bruteForce(weights, cap), `n=${n} cap=${cap} round=${round}`);
      assert.equal(result.proved, true);
      compared += 1;
    }
  }
  assert.equal(compared, 1200);
});

test("branching is exercised: some markets have a fractional relaxation", () => {
  // Three traders who can all swap with each other: the relaxation takes half of each pair.
  const triangle = [[0, 10, 10], [10, 0, 10], [10, 10, 0]].map((row) => row.map((w) => w * 1e5));
  const result = clearRings(triangle, 2);
  assert.equal(result.value, 2e6);
  assert.ok(result.nodes > 1);
});

test("the list of rings is complete and has no repeats", () => {
  // A complete digraph on five traders has 10 + 20 + 30 + 24 rings.
  const complete = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => (i === j ? 0 : 1)));
  const rings = everyRing(complete, 5);
  assert.equal(rings.length, 84);
  assert.equal(new Set(rings.map(String)).size, 84);
});

test("longer rings never clear less, on real books", () => {
  for (let seed = 1; seed <= 25; seed += 1) {
    const weights = landedWeights(openMarket(makeBook(seed, lastMonth), { month: lastMonth, tolerance: 0.1, closed: [] }));
    let previous = 0;
    for (const cap of [2, 3, 4, 5, 6, 60]) {
      const { value, rings, proved } = clearRings(weights, cap);
      assertLegal(rings, weights, cap);
      assert.ok(proved);
      assert.ok(value >= previous, `seed ${seed} cap ${cap}`);
      previous = value;
    }
  }
});

test("no trader in a cleared ring receives less than it agreed to", () => {
  const month = monthIndex("2022-03") as number;
  const market = openMarket(makeBook(3, month), { month, tolerance: 0.08, closed: ["suez"] });
  for (const ring of clearRings(landedWeights(market), 5).rings) {
    ring.forEach((from, i) => {
      const to = ring[(i + 1) % ring.length];
      const offer = market.offers[from][to];
      assert.ok(offer);
      assert.ok(market.book[to].wants.includes(market.book[from].holds));
      assert.ok(!offer.passage.gates.includes("suez"));
      assert.equal(offer.landed, cargoValue(market.book[from], month) - offer.freight);
      assert.ok(acceptable(offer.landed, market.given[to], 0.08));
    });
  }
});

/** What each trader ends up with: the giver before it, or itself. */
function receives(rings: readonly (readonly number[])[], n: number): number[] {
  const from = Array.from({ length: n }, (_, i) => i);
  for (const ring of rings) ring.forEach((giver, i) => { from[ring[(i + 1) % ring.length]] = giver; });
  return from;
}

const rankOf = (choices: readonly number[], who: number, got: number) => {
  const rank = choices.indexOf(got);
  return rank >= 0 ? rank : got === who ? choices.length : Number.POSITIVE_INFINITY;
};

function randomChoices(n: number, next: () => number): number[][] {
  return Array.from({ length: n }, (_, who) =>
    shuffled(Array.from({ length: n }, (_, i) => i).filter((i) => i !== who), next).slice(0, Math.floor(next() * n)),
  );
}

test("top trading cycles: no group of traders could do better among themselves", () => {
  const next = random(7);
  for (let round = 0; round < 150; round += 1) {
    const n = 3 + Math.floor(next() * 3);
    const choices = randomChoices(n, next);
    const got = receives(topTradingCycles(choices), n);
    const everyone = Array.from({ length: n }, (_, i) => i);
    // Every way to hand out cargoes inside every coalition.
    const permute = (items: number[]): number[][] =>
      items.length === 0 ? [[]] : items.flatMap((item, i) => permute([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]));
    for (let mask = 1; mask < 1 << n; mask += 1) {
      const group = everyone.filter((i) => mask & (1 << i));
      for (const handout of permute(group)) {
        const better = group.map((who, i) => rankOf(choices[who], who, got[who]) - rankOf(choices[who], who, handout[i]));
        assert.ok(!(better.every((gain) => gain >= 0) && better.some((gain) => gain > 0)), `coalition ${group} blocks`);
      }
    }
  }
});

test("top trading cycles: lying about your list never gets you something better", () => {
  const next = random(11);
  for (let round = 0; round < 60; round += 1) {
    const n = 4;
    const choices = randomChoices(n, next);
    const honest = receives(topTradingCycles(choices), n);
    for (let who = 0; who < n; who += 1) {
      const others = [0, 1, 2, 3].filter((i) => i !== who);
      const lists: number[][] = [[]];
      for (const a of others) {
        lists.push([a]);
        for (const b of others) {
          if (b === a) continue;
          lists.push([a, b], [a, b, others.find((c) => c !== a && c !== b) as number]);
        }
      }
      for (const lie of lists) {
        const got = receives(topTradingCycles(choices.map((list, i) => (i === who ? lie : list))), n);
        assert.ok(rankOf(choices[who], who, got[who]) >= rankOf(choices[who], who, honest[who]));
      }
    }
  }
});

test("letting everyone choose never beats the best clearing", () => {
  for (let seed = 1; seed <= 25; seed += 1) {
    const market = openMarket(makeBook(seed, lastMonth), { month: lastMonth, tolerance: 0.1, closed: [] });
    const weights = landedWeights(market);
    const rings = topTradingCycles(preferences(market));
    assertLegal(rings, weights, market.book.length);
    const value = rings.reduce((sum, ring) => sum + ringWeight(ring, weights), 0);
    assert.ok(value <= clearRings(weights, market.book.length).value);
  }
});

test("a book is the same every time and a visitor leaves the others alone", () => {
  const book = makeBook(5, lastMonth);
  assert.deepEqual(makeBook(5, lastMonth), book);
  assert.notDeepEqual(makeBook(6, lastMonth), book);
  const joined = withVisitor(book, lastMonth, { port: "santos", holds: "sugar", wants: ["urea"] });
  assert.deepEqual(joined.slice(0, -1), book);
  assert.equal(joined.at(-1)?.you, true);
  assert.ok(book.every((trader) => !trader.wants.includes(trader.holds) && trader.wants.length > 0));
});
