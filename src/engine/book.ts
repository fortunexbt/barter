import { commodity, qualityFactor, readingAt } from "./commodities.ts";
import { ports } from "./ports.ts";
import { usdPerTonne } from "./prices.ts";
import { random, shuffled } from "./random.ts";

/** One trader with one cargo that cannot be split, and a ranked list of what would do instead. */
export interface Trader {
  id: number;
  port: string;
  holds: string;
  tonnes: number;
  /** Surveyor's reading on the pre-shipment sample. */
  reading: number;
  /** Commodity ids, best first. */
  wants: readonly string[];
  you?: boolean;
}

export const BOOK_SIZE = 60;
const TARGET_USD = 5_000_000;

export interface Visitor {
  port: string;
  holds: string;
  wants: readonly string[];
}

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

function withSubstitutes(needs: readonly string[], holds: string): string[] {
  const wants = needs.flatMap((need) => [need, ...(substitutes.find((group) => group.includes(need)) ?? [])]);
  return [...new Set(wants)].filter((id) => id !== holds);
}

/** The whole number of parcels closest to a dollar value at one month's prices. */
export function tonnesFor(holds: string, usd: number, month: number): number {
  const { parcel } = commodity(holds);
  return Math.max(1, Math.round(usd / usdPerTonne(holds, month) / parcel)) * parcel;
}

/**
 * Invents a book from a seed. Ports and what they ship and need are fixed; the
 * seed picks who turned up, with what, how good it is, and what they want back.
 * Every cargo is cut to roughly five million dollars at the prices of `sized`
 * and keeps that tonnage whatever prices do afterwards.
 */
export function makeBook(seed: number, sized: number, size = BOOK_SIZE): Trader[] {
  const next = random(seed);
  const offers = shuffled(
    ports.flatMap((port) => port.ships.map((holds) => ({ port, holds }))),
    next,
  );
  const perPort = new Map<string, number>();
  const book: Trader[] = [];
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
export function withVisitor(book: readonly Trader[], sized: number, visitor: Visitor): Trader[] {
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

export const traderFactor = (trader: Trader): number => qualityFactor(commodity(trader.holds).quality, trader.reading);

/** What the cargo is worth where it lies, after the quality discount, in whole dollars. */
export function cargoValue(trader: Trader, month: number, factor = traderFactor(trader)): number {
  return Math.round(trader.tonnes * usdPerTonne(trader.holds, month) * factor);
}
