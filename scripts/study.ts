// The backtest behind the claim. Usage: npm run study -- [books per month]
//
// Every month from January 2008, invent some books at that month's prices, clear
// each one several ways using only prices already published, then look at the
// real prices one month later and count which rings still have everyone in them.
import { writeFileSync } from "node:fs";
import { makeBook } from "../src/engine/book.ts";
import { everyRing, landedWeights, packRings, preferences, ringWeight, topTradingCycles, type Ring } from "../src/engine/clear.ts";
import { bondFor, PriceMoves, replayRing, walkerAt, type WalkRule } from "../src/engine/hold.ts";
import { openMarket } from "../src/engine/market.ts";
import { lastMonth, monthIndex, monthKey } from "../src/engine/prices.ts";
import { random } from "../src/engine/random.ts";

const perMonth = Number(process.argv[2] ?? 4);
const CAP = 5;
const TOLERANCE = 0.1;
const FROM = monthIndex("2008-01") as number;
const strategies = ["most", "short", "flat", "choice", "hold"] as const;
type Strategy = (typeof strategies)[number];

interface Tally {
  agreed: number;
  delivered: number;
  rings: number;
  broken: number;
}
const empty = (): { [key in Strategy]: Tally } =>
  Object.fromEntries(strategies.map((s) => [s, { agreed: 0, delivered: 0, rings: 0, broken: 0 }])) as { [key in Strategy]: Tally };

let unproved = 0;
/** Every agreed ring with the deposit the replay asks for, and the shortfall that really came. */
const bonds: { month: number; bond: number; short: number; value: number }[] = [];
const CONFIDENCE = 0.95;

function backtest(rule: WalkRule, books: number, sizeBonds = false) {
  const months: { month: number; tally: ReturnType<typeof empty>; duel: { better: number; same: number; worse: number } }[] = [];
  // Past fate of every ring that could have been agreed, by length, for the flat-rate rival.
  const past = { traders: 0, walks: 0 };
  for (let month = FROM; month + rule.wait <= lastMonth; month += 1) {
    const tally = empty();
    const duel = { better: 0, same: 0, worse: 0 };
    const moves = new PriceMoves(month, rule.wait);
    const fresh = { traders: 0, walks: 0 };
    for (let k = 0; k < books; k += 1) {
      const market = openMarket(makeBook(month * 1000 + k, month), { month, tolerance: TOLERANCE, closed: [] });
      const weights = landedWeights(market);
      const rings = everyRing(weights, CAP);
      const promised = rings.map((ring) => ringWeight(ring, weights));
      const records = rings.map((ring) => replayRing(market, ring, moves, rule));
      // The flat rate comes from the same history, but forgets which cargoes are in the ring.
      for (const [i, ring] of rings.entries()) {
        fresh.traders += ring.length * records[i].tried;
        fresh.walks += records[i].tried - records[i].held;
      }
      const stay = 1 - (past.walks + fresh.walks + 1) / (past.traders + fresh.traders + 2);
      const pick = (list: readonly Ring[], values: number[]) => {
        const clearing = packRings(market.book.length, list, values, 400);
        if (!clearing.proved) unproved += 1;
        return clearing.rings;
      };
      const shortRings = rings.filter((ring) => ring.length <= 3);
      const chosen: { [key in Strategy]: readonly Ring[] } = {
        most: pick(rings, promised),
        short: pick(shortRings, shortRings.map((ring) => ringWeight(ring, weights))),
        flat: pick(rings, promised.map((value, i) => value * stay ** rings[i].length)),
        choice: topTradingCycles(preferences(market)),
        hold: pick(rings, promised.map((value, i) => value * records[i].chance)),
      };
      const delivered = { most: 0, hold: 0 };
      for (const strategy of strategies) {
        const sum = tally[strategy];
        for (const ring of chosen[strategy]) {
          const value = ringWeight(ring, weights);
          const broke = walkerAt(market, ring, month + rule.wait, rule) !== null;
          sum.agreed += value;
          sum.rings += 1;
          if (broke) sum.broken += 1;
          else {
            sum.delivered += value;
            if (strategy === "most" || strategy === "hold") delivered[strategy] += value;
          }
        }
      }
      if (sizeBonds) {
        for (const ring of chosen.most) {
          const bond = bondFor(market, ring, moves, CONFIDENCE);
          if (bond === null) continue;
          const short = walkerAt(market, ring, month + rule.wait, { ...rule, penalty: 0 })?.regret ?? 0;
          bonds.push({ month, bond, short, value: ringWeight(ring, weights) });
        }
      }
      duel[delivered.hold > delivered.most ? "better" : delivered.hold < delivered.most ? "worse" : "same"] += 1;
    }
    past.traders += fresh.traders;
    past.walks += fresh.walks;
    months.push({ month, tally, duel });
  }
  return months;
}

type Months = ReturnType<typeof backtest>;
const total = (months: Months, strategy: Strategy, key: keyof Tally) =>
  months.reduce((sum, { tally }) => sum + tally[strategy][key], 0);

/** Percent more delivered than a rival, with a 95% interval from resampling whole years. */
function lead(months: Months, rival: Strategy) {
  const gain = (sample: Months) => 100 * (total(sample, "hold", "delivered") / total(sample, rival, "delivered") - 1);
  const blocks: Months[] = [];
  for (let i = 0; i < months.length; i += 12) blocks.push(months.slice(i, i + 12));
  const next = random(42);
  const draws = Array.from({ length: 4000 }, () =>
    gain(Array.from({ length: blocks.length }, () => blocks[Math.floor(next() * blocks.length)]).flat()),
  ).sort((a, b) => a - b);
  return { gain: one(gain(months)), low: one(draws[100]), high: one(draws[3899]) };
}
const one = (value: number) => Number(value.toFixed(1));

const describe = (months: Months, books: number) => ({
  books: months.length * books,
  strategies: Object.fromEntries(
    strategies.map((s) => [
      s,
      {
        agreed: one(total(months, s, "agreed") / 1e6 / months.length / books),
        delivered: one(total(months, s, "delivered") / 1e6 / months.length / books),
        rings: total(months, s, "rings"),
        broken: one((100 * total(months, s, "broken")) / total(months, s, "rings")),
      },
    ]),
  ),
  duel: (["better", "same", "worse"] as const).map((key) => months.reduce((sum, { duel }) => sum + duel[key], 0)),
  lead: Object.fromEntries(strategies.slice(0, 4).map((s) => [s, lead(months, s)])),
});

const main = backtest({ wait: 1, penalty: 0.05 }, perMonth, true);
const yearly = Array.from({ length: Math.ceil(main.length / 12) }, (_, i) => {
  const months = main.slice(i * 12, i * 12 + 12);
  return {
    year: Number(monthKey(months[0].month).slice(0, 4)),
    most: one((100 * total(months, "most", "broken")) / total(months, "most", "rings")),
    hold: one((100 * total(months, "hold", "broken")) / total(months, "hold", "rings")),
    gain: one(100 * (total(months, "hold", "delivered") / total(months, "most", "delivered") - 1)),
  };
});
const heldWith = (size: (row: (typeof bonds)[number]) => number, rows = bonds) =>
  one((100 * rows.filter((row) => row.short <= size(row)).length) / rows.length);
const meanBond = bonds.reduce((sum, row) => sum + row.bond, 0) / bonds.length;
const deposit = {
  confidence: CONFIDENCE,
  rings: bonds.length,
  mean: one(100 * meanBond),
  low: one(100 * [...bonds].sort((a, b) => a.bond - b.bond)[Math.floor(bonds.length * 0.1)].bond),
  high: one(100 * [...bonds].sort((a, b) => a.bond - b.bond)[Math.floor(bonds.length * 0.9)].bond),
  /** Share of rings that held with their own deposit, and with the same average deposit for all. */
  held: heldWith((row) => row.bond),
  flat: heldWith(() => meanBond),
  none: heldWith(() => 0),
  yearly: yearly.map(({ year }, i) => ({
    year,
    held: heldWith((row) => row.bond, bonds.filter((row) => Math.floor((row.month - FROM) / 12) === i)),
  })),
};
const result = {
  from: monthKey(FROM),
  to: monthKey(lastMonth - 1),
  perMonth,
  cap: CAP,
  tolerance: TOLERANCE,
  main: describe(main, perMonth),
  yearly,
  deposit,
  /** Percent of agreed value lost within a month, for each start month. */
  monthly: main.map(({ tally }) => [tally.most, tally.hold].map((t) => Math.round(100 * (1 - t.delivered / (t.agreed || 1))))),
  sensitivity: [
    { wait: 1, penalty: 0 },
    { wait: 1, penalty: 0.025 },
    { wait: 1, penalty: 0.1 },
    { wait: 2, penalty: 0.05 },
    { wait: 3, penalty: 0.05 },
  ].map((rule) => ({ ...rule, ...describe(backtest(rule, Math.max(1, Math.floor(perMonth / 2))), Math.max(1, Math.floor(perMonth / 2))) })),
  unproved,
};
writeFileSync(new URL("../data/study.json", import.meta.url), `{\n${Object.entries(result).map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(",\n")}\n}\n`);
console.log(JSON.stringify({ main: result.main, deposit, unproved }, null, 1));
