import { commodity, qualityFactor, readingAt } from "./commodities.js";
import { ports } from "./ports.js";
import { usdPerTonne } from "./prices.js";
import { random, shuffled } from "./random.js";

/** One trader with one cargo that cannot be split, and a ranked list of what would do instead. */
                         
             
               
                
                 
                                                       
                  
                                   
                           
                
 

export const BOOK_SIZE = 60;
const TARGET_USD = 5_000_000;

                          
               
                
                           
 

/** Grades a buyer takes in place of each other, in the order listed. */
const substitutes = [
  ["wheat-hrw", "wheat-srw"],
  ["brent", "wti", "dubai"],
  ["coal-au", "coal-za"],
  ["tea-ke", "tea-lk", "tea-in"],
  ["rubber-tsr", "rubber-rss"],
  ["arabica", "robusta"],
  ["logs-cm", "logs-my"],
  ["sawn-cm", "sawn-my"],
  ["sunflower-oil", "rapeseed-oil", "soybean-oil"],
  ["dap", "tsp"],
];

function withSubstitutes(needs                   , holds        )           {
  const wants = needs.flatMap((need) => [need, ...(substitutes.find((group) => group.includes(need)) ?? [])]);
  return [...new Set(wants)].filter((id) => id !== holds);
}

/** The whole number of parcels closest to a dollar value at one month's prices. */
export function tonnesFor(holds        , usd        , month        )         {
  const { parcel } = commodity(holds);
  return Math.max(1, Math.round(usd / usdPerTonne(holds, month) / parcel)) * parcel;
}

/**
 * Invents a book from a seed. Ports and what they ship and need are fixed; the
 * seed picks who turned up, with what, how good it is, and what they want back.
 * Every cargo is cut to roughly five million dollars at the prices of `sized`
 * and keeps that tonnage whatever prices do afterwards.
 */
export function makeBook(seed        , sized        , size = BOOK_SIZE)           {
  const next = random(seed);
  const offers = shuffled(
    ports.flatMap((port) => port.ships.map((holds) => ({ port, holds }))),
    next,
  );
  const perPort = new Map                ();
  const book           = [];
  for (const { port, holds } of offers) {
    if (book.length === size) break;
    const berthed = perPort.get(port.id) ?? 0;
    if (berthed === 2) continue;
    perPort.set(port.id, berthed + 1);
    const needs = shuffled(port.needs.filter((id) => id !== holds), next);
    const value = TARGET_USD * (0.85 + 0.3 * next());
    // About one cargo in three samples a step or more off spec.
    const steps = Math.max(0, Math.floor(next() * 6) - 2);
    book.push({
      id: book.length,
      port: port.id,
      holds,
      tonnes: tonnesFor(holds, value, sized),
      reading: readingAt(commodity(holds).quality, steps),
      wants: withSubstitutes(needs.slice(0, 3 + Math.floor(next() * 3)), holds),
    });
  }
  return book;
}

/** Adds the visitor to the end of the book with a five million dollar cargo on spec. */
export function withVisitor(book                   , sized        , visitor         )           {
  const { port, holds, wants } = visitor;
  return [
    ...book,
    {
      id: book.length,
      port,
      holds,
      tonnes: tonnesFor(holds, TARGET_USD, sized),
      reading: commodity(holds).quality.spec,
      wants: withSubstitutes(wants, holds),
      you: true,
    },
  ];
}

export const traderFactor = (trader        )         => qualityFactor(commodity(trader.holds).quality, trader.reading);

/** What the cargo is worth where it lies, after the quality discount, in whole dollars. */
export function cargoValue(trader        , month        , factor = traderFactor(trader))         {
  return Math.round(trader.tonnes * usdPerTonne(trader.holds, month) * factor);
}
