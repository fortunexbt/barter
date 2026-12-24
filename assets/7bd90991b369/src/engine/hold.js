import { packRings, everyRing, landedWeights, ringWeight,                          } from "./clear.js";
                                          
import { usdPerTonne } from "./prices.js";

/**
 * Will a ring still suit everyone in it by the time the ships are loaded?
 *
 * Between handshake and bill of lading prices move. A trader walks when what is
 * coming has become worth so much less than what it is giving that breaking its
 * word is cheaper than keeping it. Instead of assuming a failure rate, this
 * replays every past month of real prices over the ring's own cargoes and counts
 * how often somebody would have walked.
 */
                           
                                              
               
                                                                          
                  
 

export const WALK_RULE           = { wait: 1, penalty: 0.05 };

/** Price of a commodity after `wait` months relative to before, for every past start month. */
export class PriceMoves {
                   cache = new Map                      ();

  /** The last month whose price may be used. Nothing later is ever read. */
           known        ;
           wait        ;
           first        ;

  constructor(known        , wait        , first = 0) {
    this.known = known;
    this.wait = wait;
    this.first = first;
  }

  get count()         {
    return Math.max(0, this.known - this.wait - this.first + 1);
  }

  of(id        )               {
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
export function regret(market        , giver        , trader        , giverMove        , ownMove        )         {
  const offer = market.offers[giver][trader];
  if (!offer) throw new Error(`Trader ${trader} would refuse the cargo from ${giver}`);
  const own = market.given[trader] * ownMove;
  const incoming = market.given[giver] * giverMove - offer.freight;
  return 1 - market.terms.tolerance - incoming / own;
}

/** Position in the ring of whoever has most reason to walk at one month's real prices, or null if all stay. */
export function walkerAt(market        , ring      , month        , rule          )                                              {
  const move = (trader        ) => {
    const { holds } = market.book[trader];
    return usdPerTonne(holds, month) / usdPerTonne(holds, market.terms.month);
  };
  let worst                                              = null;
  ring.forEach((trader, position) => {
    const giver = ring[(position + ring.length - 1) % ring.length];
    const short = regret(market, giver, trader, move(giver), move(trader));
    if (short > rule.penalty && short > (worst?.regret ?? 0)) worst = { position, regret: short };
  });
  return worst;
}

                         
                                                                               
                
               
                                                                                        
                 
 

/** For every past month, how far the unhappiest trader in the ring would have been past its limit. */
export function worstRegrets(market        , ring      , moves            )               {
  const worst = new Float64Array(moves.count).fill(Number.NEGATIVE_INFINITY);
  ring.forEach((trader, position) => {
    const giver = ring[(position + ring.length - 1) % ring.length];
    const own = moves.of(market.book[trader].holds);
    const incoming = moves.of(market.book[giver].holds);
    for (let i = 0; i < worst.length; i += 1) worst[i] = Math.max(worst[i], regret(market, giver, trader, incoming[i], own[i]));
  });
  return worst;
}

export function replayRing(market        , ring      , moves            , rule          )         {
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
export function bondFor(market        , ring      , moves            , confidence        )                {
  const worst = worstRegrets(market, ring, moves).sort();
  const at = Math.ceil((worst.length + 1) * confidence) - 1;
  return at < worst.length ? Math.max(0, worst[at]) : null;
}

                                                
                                                 
                 
                             
 

/** Rings chosen for the value they are expected to deliver, not the value they promise. */
export function clearToHold(market        , cap        , moves            , rule          , nodeLimit         )               {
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
