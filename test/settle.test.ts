import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { makeBook } from "../src/engine/book.ts";
import { clearRings, landedWeights, type Ring } from "../src/engine/clear.ts";
import { chain, journalTexts, seal, verify } from "../src/engine/journal.ts";
import { openMarket, type Market } from "../src/engine/market.ts";
import { monthIndex } from "../src/engine/prices.ts";
import { giverOf, moves, positionsOn, settle, statesOn, type Fault, type FaultKind, type LegState, type Mode } from "../src/engine/settle.ts";
import { sha256 } from "../src/engine/sha256.ts";

const modes: readonly Mode[] = ["together", "each"];
const cases: { market: Market; ring: Ring }[] = ["2008-07", "2015-06", "2022-03", "2026-08"].flatMap((key) =>
  [1, 2, 3].flatMap((seed) => {
    const month = monthIndex(key) as number;
    const market = openMarket(makeBook(seed, month), { month, tolerance: 0.1, closed: [] });
    return clearRings(landedWeights(market), 5).rings.map((ring) => ({ market, ring }));
  }),
);

const everyFault = (size: number): Fault[] =>
  (["survey", "late", "walk"] as FaultKind[]).flatMap((kind) =>
    Array.from({ length: size }, (_, leg) => [0, 4, 8, 12].map((day) => ({ kind, leg, day }))).flat(),
  );

test("there are enough rings here to mean something", () => {
  assert.ok(cases.length > 40, `${cases.length} rings`);
  assert.ok(new Set(cases.map(({ ring }) => ring.length)).size === 4);
});

test("a ring with no trouble settles in both modes and everyone ends with the cargo they wanted", () => {
  for (const { market, ring } of cases) {
    for (const mode of modes) {
      const run = settle(market, ring, mode);
      assert.equal(run.outcome, "settled");
      assert.ok(statesOn(run, run.days).every((state) => state === "landed"));
      assert.ok(positionsOn(market, run, run.days).every((p) => p.holdsIncoming && !p.holdsOwn && p.exposed === 0));
    }
  }
});

test("delivery versus delivery: nobody is ever exposed, on any day, under any single or double fault", () => {
  let runs = 0;
  for (const { market, ring } of cases) {
    const faults = everyFault(ring.length);
    const sets = [...faults.map((f) => [f]), ...faults.map((f, i) => [f, faults[(i * 7 + 3) % faults.length]])];
    for (const set of sets) {
      const run = settle(market, ring, "together", set);
      runs += 1;
      assert.notEqual(run.outcome, "broken");
      for (let day = 0; day <= run.days; day += 1) {
        for (const p of positionsOn(market, run, day)) {
          assert.equal(p.exposed, 0);
          assert.ok(p.holdsOwn !== p.holdsIncoming, "everyone owns exactly one cargo");
        }
      }
    }
  }
  assert.ok(runs > 3000, `${runs} runs`);
});

test("posting bills one by one: a walk-out leaves losers and winners in equal number", () => {
  let broken = 0;
  for (const { market, ring } of cases) {
    for (const fault of everyFault(ring.length)) {
      const run = settle(market, ring, "each", [fault]);
      const end = positionsOn(market, run, run.days);
      const empty = end.filter((p) => !p.holdsOwn && !p.holdsIncoming);
      const double = end.filter((p) => p.holdsOwn && p.holdsIncoming);
      assert.equal(empty.length, double.length, "cargoes do not appear or vanish");
      assert.ok(empty.every((p) => p.lost && p.exposed > 0));
      if (empty.length > 0) {
        broken += 1;
        assert.equal(run.outcome, "broken");
      }
    }
  }
  assert.ok(broken > 100, `${broken} broken rings`);
});

test("bad news travels round the ring until it reaches someone who has already delivered", () => {
  const { market, ring } = cases.find(({ ring: r }) => r.length === 5) as (typeof cases)[number];
  const clean = settle(market, ring, "each");
  const last = clean.legs.reduce((a, b) => (b.loadDay > a.loadDay ? b : a));
  const run = settle(market, ring, "each", [{ kind: "walk", leg: last.position, day: last.loadDay - 1 }]);
  const end = positionsOn(market, run, run.days);
  const states = statesOn(run, run.days);
  // Follow the ring from the one who walked: everyone stands down until the first who had posted its bill.
  let at = (last.position + 1) % 5;
  while (states[at] === "stood-down") at = (at + 1) % 5;
  assert.ok(end[at].lost);
  assert.equal(end.filter((p) => p.lost).length, 1);
});

test("a fault never changes a move from an earlier day", () => {
  for (const { market, ring } of cases.slice(0, 12)) {
    for (const mode of modes) {
      const clean = settle(market, ring, mode);
      for (const fault of everyFault(ring.length)) {
        const before = (m: { day: number }) => m.day < fault.day;
        assert.deepEqual(settle(market, ring, mode, [fault]).moves.filter(before), clean.moves.filter(before));
      }
    }
  }
});

test("no path through the rules reaches a delivery without a survey, a loaded ship and a released bill", () => {
  const walk = (state: LegState, path: LegState[]): LegState[][] =>
    moves[state].length === 0 ? [path] : moves[state].flatMap((next) => walk(next, [...path, next]));
  const paths = walk("agreed", ["agreed"]);
  for (const path of paths) {
    if (path.at(-1) !== "landed") continue;
    assert.deepEqual(path.filter((s) => s !== "lodged"), ["agreed", "passed", "loaded", "released", "landed"]);
  }
  assert.ok(!moves.lodged.includes("walked"));
});

test("the giver of leg 0 is the last trader in the ring", () => {
  assert.equal(giverOf(0, 4), 3);
  assert.equal(giverOf(3, 4), 2);
});

test("SHA-256 matches the FIPS 180-4 examples and Node", () => {
  assert.equal(sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(sha256(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  for (let length = 0; length < 200; length += 1) {
    const text = "Odesa é ".repeat(30).slice(0, length);
    assert.equal(sha256(text), createHash("sha256").update(text).digest("hex"));
  }
});

test("a journal verifies, and changing any one entry breaks it at that entry", () => {
  const { market, ring } = cases[0];
  const entries = chain(journalTexts(market, settle(market, ring, "together")));
  assert.deepEqual(verify(entries), { ok: true });
  entries.forEach((entry, at) => {
    const forged = entries.map((e) => ({ ...e }));
    forged[at].text = `${entry.text.slice(0, -1)}X`;
    const verdict = verify(forged);
    assert.ok(!verdict.ok && verdict.at === at && verdict.reason === "hash");
  });
  const missing = entries.filter((_, i) => i !== 3);
  assert.equal(verify(missing).ok, false);
});

test("a forger who recomputes every hash is still caught by an illegal move, but not by a plausible one", () => {
  const { market, ring } = cases[0];
  const texts = journalTexts(market, settle(market, ring, "together"));
  const illegal = texts.map((t, i) => (i === 1 ? t.replace("agreed>passed", "agreed>released") : t));
  const verdict = verify(chain(illegal));
  assert.ok(!verdict.ok && verdict.at === 1 && verdict.reason === "move");
  const plausible = chain(texts.map((t, i) => (i === 1 ? t.replace(/day \d+/, "day 1") : t)));
  assert.deepEqual(verify(plausible), { ok: true });
  assert.notEqual(plausible.at(-1)?.head, chain(texts).at(-1)?.head);
});

test("heads can be reproduced with nothing but SHA-256 and a newline", () => {
  const [first, second] = chain(["a", "b"]);
  assert.equal(first.head, createHash("sha256").update("a").digest("hex"));
  assert.equal(second.head, createHash("sha256").update(`${first.head}\nb`).digest("hex"));
  assert.equal(seal(null, "a"), first.head);
});
