import { makeBook, withVisitor } from "../engine/book.js";
import { clearRings, landedWeights, preferences, ringWeight, topTradingCycles,           } from "../engine/clear.js";
import { clearToHold, PriceMoves, replayRing, walkerAt,                                       } from "../engine/hold.js";
import { openMarket,             } from "../engine/market.js";
import { lastMonth } from "../engine/prices.js";
import { rules,                       } from "./state.js";

                                                                
                         
               
                                                                                     
                  
 

export const walkRule = (setup       )           => ({ wait: 1, penalty: setup.penalty });

export function marketFor(setup       )         {
  const book = makeBook(setup.seed, setup.month);
  return openMarket(setup.visitor ? withVisitor(book, setup.month, setup.visitor) : book, {
    month: setup.month,
    tolerance: setup.tolerance,
    closed: setup.closed,
  });
}

/** The slow part: runs in a worker in the page and at build time for the opening view. */
export function solve(setup       )         {
  const market = marketFor(setup);
  const rule = walkRule(setup);
  const most = clearRings(landedWeights(market), setup.cap, 300);
  const hold = clearToHold(market, setup.cap, new PriceMoves(setup.month, rule.wait), rule, 300);
  return {
    picks: { most: most.rings, hold: hold.rings, choice: topTradingCycles(preferences(market)) },
    proved: most.proved && hold.proved,
  };
}

                           
              
             
                                                     
                
                   
                                                                                               
                                                                  
 

export const LATEST = 12;

/** Fills in what each chosen ring is worth, how it did in the past, and what really happened next. */
export function inspect(market        , picks       , rule          )                                                  {
  const weights = landedWeights(market);
  const moves = new PriceMoves(market.terms.month, rule.wait);
  const cache = new Map                  ();
  const view = (ring      )           => {
    // The same ring can be listed from any starting trader.
    const low = ring.indexOf(Math.min(...ring));
    const turned = [...ring.slice(low), ...ring.slice(0, low)];
    const key = turned.join("-");
    const known = cache.get(key);
    if (known) return known;
    let snaps                    = null;
    for (let after = 1; after <= LATEST && !snaps && market.terms.month + after <= lastMonth; after += 1) {
      const walker = walkerAt(market, turned, market.terms.month + after, rule);
      if (walker) snaps = { after, trader: turned[walker.position], regret: walker.regret };
    }
    const made = { key, ring: turned, value: ringWeight(turned, weights), history: replayRing(market, turned, moves, rule), snaps };
    cache.set(key, made);
    return made;
  };
  const byValue = (list                 ) => list.map(view).sort((a, b) => b.value - a.value);
  return Object.fromEntries(rules.map((key) => [key, byValue(picks[key])]))                                 ;
}

export const standsAt = (view          , after        ) => !view.snaps || view.snaps.after > after;
