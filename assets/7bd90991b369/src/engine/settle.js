import { cargoValue, traderFactor,             } from "./book.js";
                                       
import { commodity, qualityFactor, readingAt } from "./commodities.js";
import { acceptable, freightUsd,                         } from "./market.js";
import { random } from "./random.js";

                      
            
            
            
            
              
            
              
            
                 

/**
 * Every legal move for one cargo. Title passes on "released" and only there.
 * A lodged bill of lading is out of its owner's hands, so nobody can walk away
 * from "lodged".
 */
export const moves                                                  = {
  agreed: ["passed", "rejected", "walked", "stood-down"],
  passed: ["loaded", "walked", "stood-down"],
  loaded: ["lodged", "released", "walked", "stood-down"],
  lodged: ["released", "stood-down"],
  released: ["landed"],
  landed: [],
  rejected: [],
  walked: [],
  "stood-down": [],
};

/**
 * "together": every bill of lading goes to one agent, who releases all of them
 * at once or hands all of them back. Delivery versus delivery.
 * "each": every trader posts its bill straight to the receiver when the ship is loaded.
 */
                                       
                                                   
                        
                  
                              
              
              
 

export const LATE_DAYS = 21;
/** In "together" mode the agent hands the bills back if one is still missing on this day. */
export const LONG_STOP = 35;
const DAYS_PER_MONTH = 30.44;
const KNOTS = 13;
const LOAD_RATE = 12_000;

                      
                   
                 
                   
               
                    
                  
                      
 

                       
                   
              
              
                 
               
               
 

                             
             
                       
                         
                                                                           
                             
                                       
               
                                              
 

export const giverOf = (leg        , size        ) => (leg + size - 1) % size;

export function planLegs(market        , ring      )        {
  return ring.map((from, position) => {
    const to = ring[(position + 1) % ring.length];
    const offer = market.offers[from][to];
    if (!offer) throw new Error(`Trader ${to} would refuse the cargo from ${from}`);
    const trader = market.book[from];
    const next = random(from * 7919 + trader.tonnes);
    const surveyDay = 2 + Math.floor(next() * 5);
    const berthDays = 1 + Math.floor(next() * 6);
    const loadDays = Math.max(1, Math.ceil(trader.tonnes / LOAD_RATE));
    return {
      position,
      trader,
      receiver: market.book[to],
      offer,
      surveyDay,
      loadDay: surveyDay + berthDays + loadDays,
      transitDays: Math.max(1, Math.ceil(offer.passage.nm / (KNOTS * 24))) + offer.passage.gates.filter((g) => g === "suez" || g === "panama").length,
    };
  });
}

/** Steps off spec that a failed inspection reports: enough to cost about 15% of value. */
const failedSteps = (trader        ) => Math.ceil(0.15 / commodity(trader.holds).quality.discount);

/**
 * Runs one ring from handshake to last discharge, day by day. The result is a
 * pure function of its inputs, and a fault on day d never changes a move before
 * day d, so the page can replay any day and inject a fault into the present.
 */
export function settle(market        , ring      , mode      , faults                   = [])             {
  const legs = planLegs(market, ring);
  const size = legs.length;
  const state             = legs.map(() => "agreed");
  const factors = legs.map((leg) => traderFactor(leg.trader));
  const surveyDay = legs.map((leg) => leg.surveyDay);
  const loadDay = legs.map((leg) => leg.loadDay);
  const releasedOn = legs.map(() => -1);
  const log         = [];
  let failed = false;

  const move = (day        , leg        , to          , note = "") => {
    const from = state[leg];
    if (!moves[from].includes(to)) throw new Error(`Illegal move ${from} to ${to}`);
    log.push({ sequence: log.length + 1, day, leg, from, to, note });
    state[leg] = to;
    if (to === "released") releasedOn[leg] = day;
  };
  const dead = (leg        ) => state[leg] === "rejected" || state[leg] === "walked" || state[leg] === "stood-down";

  /** Everyone who can still keep their cargo does so. */
  const unwind = (day        ) => {
    failed = true;
    if (mode === "together") {
      for (let leg = 0; leg < size; leg += 1) {
        if (moves[state[leg]].includes("stood-down")) {
          move(day, leg, "stood-down", state[leg] === "lodged" ? "bill handed back" : "ring dissolved");
        }
      }
      return;
    }
    // Paid one by one: a trader stops only when it learns nothing is coming, and that news travels round the ring.
    for (let changed = true; changed; ) {
      changed = false;
      for (let leg = 0; leg < size; leg += 1) {
        if (dead(giverOf(leg, size)) && moves[state[leg]].includes("stood-down")) {
          move(day, leg, "stood-down", "nothing is coming");
          changed = true;
        }
      }
    }
  };

  for (let day = 0; day < 400; day += 1) {
    for (const fault of faults) {
      if (fault.day !== day || dead(fault.leg)) continue;
      const { leg } = fault;
      if (fault.kind === "late" && (state[leg] === "agreed" || state[leg] === "passed")) loadDay[leg] = Math.max(loadDay[leg], day) + LATE_DAYS;
      if (fault.kind === "walk" && moves[state[leg]].includes("walked")) {
        move(day, leg, "walked", "kept the cargo");
        unwind(day);
      }
    }
    for (let leg = 0; leg < size; leg += 1) {
      if (state[leg] !== "agreed" || day < surveyDay[leg]) continue;
      const { trader } = legs[leg];
      const { quality } = commodity(trader.holds);
      const fails = faults.some((fault) => fault.kind === "survey" && fault.leg === leg && fault.day <= day);
      const reading = fails ? readingAt(quality, failedSteps(trader)) : trader.reading;
      const printed = `${quality.measure} ${reading}${quality.unit ? ` ${quality.unit}` : ""}`;
      factors[leg] = qualityFactor(quality, reading);
      const landed = cargoValue(trader, market.terms.month, factors[leg]) - legs[leg].offer.freight;
      const given = market.given[ring[(leg + 1) % size]];
      if (!fails || acceptable(landed, given, market.terms.tolerance)) {
        move(day, leg, "passed", printed);
      } else {
        move(day, leg, "rejected", printed);
        unwind(day);
      }
    }
    for (let leg = 0; leg < size; leg += 1) {
      if (state[leg] === "passed" && day >= loadDay[leg]) {
        move(day, leg, "loaded", "bill of lading signed");
        if (mode === "together") move(day, leg, "lodged", "bill with the agent");
        else move(day, leg, "released", "bill sent to the receiver");
      }
    }
    if (mode === "together" && !failed) {
      if (state.every((s) => s === "lodged")) {
        for (let leg = 0; leg < size; leg += 1) move(day, leg, "released", "all bills in");
      } else if (day >= LONG_STOP && state.some((s) => moves[s].includes("stood-down"))) unwind(day);
    }
    for (let leg = 0; leg < size; leg += 1) {
      if (state[leg] === "released" && day >= Math.max(releasedOn[leg], loadDay[leg] + legs[leg].transitDays)) {
        move(day, leg, "landed", "discharged");
      }
    }
    if (state.every((s) => moves[s].length === 0)) break;
  }

  const outcome = !failed ? "settled" : releasedOn.some((day) => day >= 0) ? "broken" : "dissolved";
  return { mode, legs, moves: log, factors, days: log.at(-1)?.day ?? 0, outcome };
}

/** Leg states at the end of a day, rebuilt from the move list alone. */
export function statesOn(settlement            , day        )             {
  const state             = settlement.legs.map(() => "agreed");
  for (const move of settlement.moves) {
    if (move.day > day) break;
    if (state[move.leg] !== move.from) throw new Error(`Move ${move.sequence} starts from ${move.from}`);
    state[move.leg] = move.to;
  }
  return state;
}

                           
                                         
                    
                                  
                         
                                                                                              
                  
                                                 
                
                                                                                           
                     
 

export const marketMonth = (market        , day        ) => market.terms.month + Math.floor(day / DAYS_PER_MONTH);

/** Where each trader stands at the end of a day, valued at that day's month. */
export function positionsOn(market        , settlement            , day        )             {
  const state = statesOn(settlement, day);
  const month = marketMonth(market, day);
  const { legs, factors } = settlement;
  const passed = (s          ) => s === "released" || s === "landed";
  return legs.map((leg, position) => {
    const giver = giverOf(position, legs.length);
    const holdsOwn = !passed(state[position]);
    const holdsIncoming = passed(state[giver]);
    const own = cargoValue(leg.trader, month, factors[position]);
    const incoming = cargoValue(legs[giver].trader, month, factors[giver]) - legs[giver].offer.freight;
    return {
      holdsOwn,
      holdsIncoming,
      exposed: !holdsOwn && !holdsIncoming ? own : 0,
      lost: !holdsOwn && !holdsIncoming && moves[state[giver]].length === 0,
      temptation: own - incoming,
    };
  });
}

/** Freight already spent on ships whose cargo never changed hands. */
export function wastedFreight(settlement            )         {
  return settlement.legs.reduce((sum, leg, position) => {
    const mine = settlement.moves.filter((move) => move.leg === position);
    const loaded = mine.some((move) => move.to === "loaded");
    const released = mine.some((move) => move.to === "released");
    return loaded && !released ? sum + freightUsd(leg.trader, leg.offer.passage) : sum;
  }, 0);
}
