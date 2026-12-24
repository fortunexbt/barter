import { makeBook, withVisitor } from "../engine/book.ts";
import { clearRings, landedWeights, preferences, ringWeight, topTradingCycles, type Ring } from "../engine/clear.ts";
import { clearToHold, PriceMoves, replayRing, walkerAt, type Record as History, type WalkRule } from "../engine/hold.ts";
import { openMarket, type Market } from "../engine/market.ts";
import { lastMonth } from "../engine/prices.ts";
import { rules, type Rule, type Setup } from "./state.ts";

export type Picks = { readonly [key in Rule]: readonly Ring[] };
export interface Solved {
  picks: Picks;
  /** False when a search stopped at its limit before proving its answer the best. */
  proved: boolean;
}

export const walkRule = (setup: Setup): WalkRule => ({ wait: 1, penalty: setup.penalty });

export function marketFor(setup: Setup): Market {
  const book = makeBook(setup.seed, setup.month);
  return openMarket(setup.visitor ? withVisitor(book, setup.month, setup.visitor) : book, {
    month: setup.month,
    tolerance: setup.tolerance,
    closed: setup.closed,
  });
}

/** The slow part: runs in a worker in the page and at build time for the opening view. */
export function solve(setup: Setup): Solved {
  const market = marketFor(setup);
  const rule = walkRule(setup);
  const most = clearRings(landedWeights(market), setup.cap, 300);
  const hold = clearToHold(market, setup.cap, new PriceMoves(setup.month, rule.wait), rule, 300);
  return {
    picks: { most: most.rings, hold: hold.rings, choice: topTradingCycles(preferences(market)) },
    proved: most.proved && hold.proved,
  };
}

export interface RingView {
  key: string;
  ring: Ring;
  /** Dollars landed if everyone keeps their word. */
  value: number;
  history: History;
  /** Months after the handshake at which somebody first walks, and who. Null if nobody has. */
  snaps: { after: number; trader: number; regret: number } | null;
}

export const LATEST = 12;

/** Fills in what each chosen ring is worth, how it did in the past, and what really happened next. */
export function inspect(market: Market, picks: Picks, rule: WalkRule): { readonly [key in Rule]: readonly RingView[] } {
  const weights = landedWeights(market);
  const moves = new PriceMoves(market.terms.month, rule.wait);
  const cache = new Map<string, RingView>();
  const view = (ring: Ring): RingView => {
    // The same ring can be listed from any starting trader.
    const low = ring.indexOf(Math.min(...ring));
    const turned = [...ring.slice(low), ...ring.slice(0, low)];
    const key = turned.join("-");
    const known = cache.get(key);
    if (known) return known;
    let snaps: RingView["snaps"] = null;
    for (let after = 1; after <= LATEST && !snaps && market.terms.month + after <= lastMonth; after += 1) {
      const walker = walkerAt(market, turned, market.terms.month + after, rule);
      if (walker) snaps = { after, trader: turned[walker.position], regret: walker.regret };
    }
    const made = { key, ring: turned, value: ringWeight(turned, weights), history: replayRing(market, turned, moves, rule), snaps };
    cache.set(key, made);
    return made;
  };
  const byValue = (list: readonly Ring[]) => list.map(view).sort((a, b) => b.value - a.value);
  return Object.fromEntries(rules.map((key) => [key, byValue(picks[key])])) as { [key in Rule]: RingView[] };
}

export const standsAt = (view: RingView, after: number) => !view.snaps || view.snaps.after > after;
