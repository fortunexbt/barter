                                        
import { monthKey, priceSource } from "./prices.js";
                                          
import { moves,                                } from "./settle.js";
import { sha256 } from "./sha256.js";

                        
               
                                                                                                      
               
 

export const seal = (previous               , text        )         =>
  sha256(previous === null ? text : `${previous}\n${text}`);

export function chain(texts                   )          {
  const entries          = [];
  for (const text of texts) entries.push({ text, head: seal(entries.at(-1)?.head ?? null, text) });
  return entries;
}

const traderText = (trader        ) =>
  `${trader.port}:${trader.holds}:${trader.tonnes}:${trader.reading}:${trader.wants.join("+")}`;

export const bookDigest = (book                   )         => sha256(book.map(traderText).join("\n"));

/** One plain-text line per event. The genesis line pins the book, the prices and the terms. */
export function journalTexts(market        , settlement            )           {
  const { terms } = market;
  const genesis = [
    "barter/3",
    `book=${bookDigest(market.book).slice(0, 16)}`,
    `prices=${monthKey(terms.month)}@${priceSource.sha256.slice(0, 16)}`,
    `tolerance=${terms.tolerance}`,
    `closed=${[...terms.closed].sort().join("+") || "none"}`,
    `settle=${settlement.mode}`,
    `ring=${settlement.legs.map((leg) => `${leg.trader.port}:${leg.trader.holds}:${leg.trader.tonnes}`).join(">")}`,
  ].join("|");
  return [
    genesis,
    ...settlement.moves.map(({ sequence, day, leg, from, to, note }) => {
      const { trader, receiver } = settlement.legs[leg];
      return `${sequence}|day ${day}|${trader.port}>${receiver.port}|${trader.holds} ${trader.tonnes} t|${from}>${to}|${note}`;
    }),
  ];
}

                     
                
                                                                                    

/**
 * Checks a journal without trusting the engine that wrote it: every head, then
 * every sequence number, then that each cargo only ever made a legal move.
 */
export function verify(entries                  )          {
  const state = new Map                  ();
  let previous                = null;
  for (const [at, { text, head }] of entries.entries()) {
    const expected = seal(previous, text);
    if (expected !== head) return { ok: false, at, reason: "hash", expected };
    previous = head;
    if (at === 0) continue;
    const [sequence, , lane, cargo, step] = text.split("|");
    if (Number(sequence) !== at) return { ok: false, at, reason: "order" };
    const [from, to] = (step ?? "").split(">")              ;
    const key = `${lane}|${cargo}`;
    if ((state.get(key) ?? "agreed") !== from || !moves[from]?.includes(to)) return { ok: false, at, reason: "move" };
    state.set(key, to);
  }
  return { ok: true };
}
