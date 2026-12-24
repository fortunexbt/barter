                                                 
import { commodities } from "../engine/commodities.js";
import { gateIds,             } from "../engine/lanes.js";
import { ports } from "../engine/ports.js";
import { lastMonth, monthIndex, monthKey } from "../engine/prices.js";

/** How rings are picked from all the rings the book allows. */
                                              
export const rules                  = ["most", "hold", "choice"];

                        
               
                                                                              
                
              
                    
                  
                            
                          
 

export const capChoices = [2, 3, 4, 5, 6]         ;
export const toleranceChoices = [0.05, 0.08, 0.1, 0.12]         ;
export const penaltyChoices = [0, 0.025, 0.05, 0.1]         ;

/** The newest month that still has a later month to test it against. */
export const newestTestable = lastMonth - 1;

export const opening        = {
  seed: 1,
  month: lastMonth - 3,
  cap: 5,
  tolerance: 0.1,
  penalty: 0.05,
  closed: [],
  visitor: null,
};

/** A link carries the whole setup, so a shared link shows the same rings. */
export function toHash(setup       , rule      )         {
  const params = new URLSearchParams({ month: monthKey(setup.month), book: String(setup.seed) });
  if (rule !== "hold") params.set("rule", rule);
  if (setup.cap !== opening.cap) params.set("ring", String(setup.cap));
  if (setup.tolerance !== opening.tolerance) params.set("give", String(setup.tolerance));
  if (setup.penalty !== opening.penalty) params.set("penalty", String(setup.penalty));
  if (setup.closed.length > 0) params.set("closed", setup.closed.join("."));
  if (setup.visitor) params.set("you", [setup.visitor.port, setup.visitor.holds, ...setup.visitor.wants].join("."));
  return params.toString();
}

const pick =                   (choices              , text               , fallback        ) =>
  text !== null && choices.includes(Number(text)     ) ? Number(text) : fallback;

/** Reads a link. Anything unknown or malformed falls back to the opening setup. */
export function fromHash(hash        )                               {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const seed = Number(params.get("book") ?? opening.seed);
  const [port, holds, ...wants] = (params.get("you") ?? "").split(".");
  const known = (id        ) => commodities.some((item) => item.id === id);
  const visitor =
    ports.some(({ id }) => id === port) && known(holds) && wants.length > 0 && wants.length <= 3 && wants.every(known)
      ? { port, holds, wants }
      : null;
  return {
    setup: {
      seed: Number.isInteger(seed) && seed > 0 && seed < 1e6 ? seed : opening.seed,
      month: monthIndex(params.get("month") ?? "") ?? opening.month,
      cap: pick(capChoices, params.get("ring"), opening.cap),
      tolerance: pick(toleranceChoices, params.get("give"), opening.tolerance),
      penalty: pick(penaltyChoices, params.get("penalty"), opening.penalty),
      closed: gateIds.filter((gate) => (params.get("closed") ?? "").split(".").includes(gate)),
      visitor,
    },
    rule: rules.find((rule) => rule === params.get("rule")) ?? "hold",
  };
}
