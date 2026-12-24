import assert from "node:assert/strict";
import { test } from "node:test";
import { inspect, marketFor, solve, standsAt, walkRule } from "../src/app/solve.ts";
import { fromHash, opening, toHash, type Setup } from "../src/app/state.ts";
import { monthIndex } from "../src/engine/prices.ts";

test("a link brings back the whole setup", () => {
  const setups: Setup[] = [
    opening,
    { ...opening, seed: 41, month: monthIndex("2008-07") as number, cap: 3, tolerance: 0.05, penalty: 0, closed: ["suez"] },
    { ...opening, closed: ["suez", "panama"], visitor: { port: "santos", holds: "arabica", wants: ["copper", "tin"] } },
  ];
  for (const setup of setups) {
    for (const rule of ["most", "hold", "choice"] as const) assert.deepEqual(fromHash(`#${toHash(setup, rule)}`), { setup, rule });
  }
});

test("a broken link opens the opening setup", () => {
  for (const hash of ["", "#journal", "#month=1850-01&book=-4&ring=99&give=x&closed=moon&you=a.b.c", "#book=1e99&you=santos.gold"]) {
    assert.deepEqual(fromHash(hash), { setup: opening, rule: "hold" });
  }
});

test("the opening view is proved, uses nobody twice, and has a ring that parts", () => {
  const { picks, proved } = solve(opening);
  assert.ok(proved);
  for (const rings of Object.values(picks)) assert.equal(new Set(rings.flat()).size, rings.flat().length);
  const views = inspect(marketFor(opening), picks, walkRule(opening));
  assert.ok(views.hold.some((view) => !standsAt(view, 1)));
  assert.ok(views.hold.every((view) => standsAt(view, 0)));
});
