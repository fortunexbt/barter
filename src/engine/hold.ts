import { packRings, everyRing, landedWeights, ringWeight, type Clearing, type Ring } from "./clear.ts";
import type { Market } from "./market.ts";
import { usdPerTonne } from "./prices.ts";

/**
 * Will a ring still suit everyone in it by the time the ships are loaded?
 *
 * Between handshake and bill of lading prices move. A trader walks when what is
 * coming has become worth so much less than what it is giving that breaking its
 * word is cheaper than keeping it. Instead of assuming a failure rate, this
 * replays every past month of real prices over the ring's own cargoes and counts
 * how often somebody would have walked.
 */
export interface WalkRule {
  /** Months between handshake and loading. */
  wait: number;
  /** What breaking a deal costs a trader, as a share of its own cargo. */
  penalty: number;
}

export const WALK_RULE: WalkRule = { wait: 1, penalty: 0.05 };

/** Price of a commodity after `wait` months relative to before, for every past start month. */
export class PriceMoves {
  private readonly cache = new Map<string, Float64Array>();

  /** The last month whose price may be used. Nothing later is ever read. */
  readonly known: number;
  readonly wait: number;
  readonly first: number;

  constructor(known: number, wait: number, first = 0) {
    this.known = known;
    this.wait = wait;
    this.first = first;
  }

  get count(): number {
    return Math.max(0, this.known - this.wait - this.first + 1);
  }

  of(id: string): Float64Array {
    let moves = this.cache.get(id);
    if (!moves) {
      moves = Float64Array.from({ length: this.count }, (_, i) => {
        const start = this.first + i;
        return usdPerTonne(id, start + this.wait) / usdPerTonne(id, start);
      });
      this.cache.set(id, moves);
    }
    return moves;
  }
}

/**
 * The share of its cargo's value a trader is short after prices move, beyond
 * what it agreed to put up with. It walks when this passes the penalty.
 */
export function regret(market: Market, giver: number, trader: number, giverMove: number, ownMove: number): number {
  const offer = market.offers[giver][trader];
  if (!offer) throw new Error(`Trader ${trader} would refuse the cargo from ${giver}`);
  const own = market.given[trader] * ownMove;
  const incoming = market.given[giver] * giverMove - offer.freight;
  return 1 - market.terms.tolerance - incoming / own;
}

/** Position in the ring of whoever has most reason to walk at one month's real prices, or null if all stay. */
export function walkerAt(market: Market, ring: Ring, month: number, rule: WalkRule): { position: number; regret: number } | null {
  const move = (trader: number) => {
    const { holds } = market.book[trader];
    return usdPerTonne(holds, month) / usdPerTonne(holds, market.terms.month);
  };
  let worst: { position: number; regret: number } | null = null;
  ring.forEach((trader, position) => {
    const giver = ring[(position + ring.length - 1) % ring.length];
    const short = regret(market, giver, trader, move(giver), move(trader));
    if (short > rule.penalty && short > (worst?.regret ?? 0)) worst = { position, regret: short };
  });
  return worst;
}

export interface Record {
  /** Past months replayed and how many of them every trader stayed through. */
  tried: number;
  held: number;
  /** Laplace's rule: (held + 1) / (tried + 2), so a clean record is not a certainty. */
  chance: number;
}

/** For every past month, how far the unhappiest trader in the ring would have been past its limit. */
export function worstRegrets(market: Market, ring: Ring, moves: PriceMoves): Float64Array {
  const worst = new Float64Array(moves.count).fill(Number.NEGATIVE_INFINITY);
  ring.forEach((trader, position) => {
    const giver = ring[(position + ring.length - 1) % ring.length];
    const own = moves.of(market.book[trader].holds);
    const incoming = moves.of(market.book[giver].holds);
    for (let i = 0; i < worst.length; i += 1) worst[i] = Math.max(worst[i], regret(market, giver, trader, incoming[i], own[i]));
  });
  return worst;
}

export function replayRing(market: Market, ring: Ring, moves: PriceMoves, rule: WalkRule): Record {
  const worst = worstRegrets(market, ring, moves);
  const tried = worst.length;
  const held = worst.reduce((sum, short) => sum + (short > rule.penalty ? 0 : 1), 0);
  return { tried, held, chance: (held + 1) / (tried + 2) };
}

/**
 * The deposit, as a share of each trader's own cargo, that would have kept this
 * ring together in `confidence` of past months: a trader who walks loses it, so
 * it stays while its shortfall is smaller. Zero when no deposit was needed. Null
 * when there is too little history to say.
 */
export function bondFor(market: Market, ring: Ring, moves: PriceMoves, confidence: number): number | null {
  const worst = worstRegrets(market, ring, moves).sort();
  const at = Math.ceil((worst.length + 1) * confidence) - 1;
  return at < worst.length ? Math.max(0, worst[at]) : null;
}

export interface HoldClearing extends Clearing {
  /** Landed value if every chosen ring holds. */
  agreed: number;
  records: readonly Record[];
}

/** Rings chosen for the value they are expected to deliver, not the value they promise. */
export function clearToHold(market: Market, cap: number, moves: PriceMoves, rule: WalkRule, nodeLimit?: number): HoldClearing {
  const weights = landedWeights(market);
  const rings = everyRing(weights, cap);
  const values = rings.map((ring) => ringWeight(ring, weights) * replayRing(market, ring, moves, rule).chance);
  const clearing = packRings(market.book.length, rings, values, nodeLimit);
  return {
    ...clearing,
    agreed: clearing.rings.reduce((sum, ring) => sum + ringWeight(ring, weights), 0),
    records: clearing.rings.map((ring) => replayRing(market, ring, moves, rule)),
  };
}
