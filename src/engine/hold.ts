import { packRings, everyRing, landedWeights, ringWeight, type Clearing, type Ring } from "./clear";
import type { Market } from "./market";
import { usdPerTonne } from "./prices";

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

  constructor(
    /** The last month whose price may be used. Nothing later is ever read. */
    readonly known: number,
    readonly wait: number,
    readonly first = 0,
  ) {}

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

export function replayRing(market: Market, ring: Ring, moves: PriceMoves, rule: WalkRule): Record {
  const n = moves.count;
  const broken = new Uint8Array(n);
  ring.forEach((trader, position) => {
    const giver = ring[(position + ring.length - 1) % ring.length];
    const offer = market.offers[giver][trader];
    if (!offer) throw new Error(`Trader ${trader} would refuse the cargo from ${giver}`);
    const own = moves.of(market.book[trader].holds);
    const incoming = moves.of(market.book[giver].holds);
    const floor = (1 - market.terms.tolerance - rule.penalty) * market.given[trader];
    const value = market.given[giver];
    for (let i = 0; i < n; i += 1) if (value * incoming[i] - offer.freight < floor * own[i]) broken[i] = 1;
  });
  let held = n;
  for (let i = 0; i < n; i += 1) held -= broken[i];
  return { tried: n, held, chance: (held + 1) / (n + 2) };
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
