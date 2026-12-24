import { cargoValue, type Trader } from "./book.ts";
import { commodity, type Handling } from "./commodities.ts";
import { SeaChart, type GateId, type Passage } from "./lanes.ts";

/** Dollars per tonne to load and discharge, and per tonne per 1,000 nautical miles. My round figures. */
export const freightRates: Readonly<Record<Handling, { port: number; haul: number }>> = {
  bulk: { port: 8, haul: 2.6 },
  tank: { port: 7, haul: 2.6 },
  gas: { port: 12, haul: 6 },
  break: { port: 22, haul: 6 },
  box: { port: 35, haul: 9 },
  reefer: { port: 60, haul: 16 },
};

/** Whole dollars to move a trader's cargo along a passage. */
export function freightUsd(trader: Trader, passage: Passage): number {
  const rate = freightRates[commodity(trader.holds).handling];
  return Math.round(trader.tonnes * (rate.port + (rate.haul * passage.nm) / 1000 + passage.toll));
}

export interface Terms {
  month: number;
  /** How far below the value given a trader lets the value received fall, as a share. */
  tolerance: number;
  closed: readonly GateId[];
}

/** One cargo that could go to one trader. */
export interface Offer {
  from: number;
  to: number;
  passage: Passage;
  freight: number;
  /** Value on arrival: the cargo at benchmark, less quality discount, less freight. */
  landed: number;
  /** Position of this commodity in the receiver's list, 0 is the favourite. */
  rank: number;
}

export interface Market {
  book: readonly Trader[];
  terms: Terms;
  /** Value each trader gives up. */
  given: readonly number[];
  /** offers[from][to], null where the receiver would refuse. */
  offers: readonly (readonly (Offer | null)[])[];
}

/** True when what lands is close enough to what was given. */
export const acceptable = (landed: number, given: number, tolerance: number): boolean =>
  landed >= given * (1 - tolerance);

const charts = new Map<string, SeaChart>();
export function chartFor(closed: readonly GateId[]): SeaChart {
  const key = [...closed].sort().join();
  let chart = charts.get(key);
  if (!chart) {
    chart = new SeaChart(closed);
    charts.set(key, chart);
  }
  return chart;
}

export function openMarket(book: readonly Trader[], terms: Terms): Market {
  const chart = chartFor(terms.closed);
  const given = book.map((trader) => cargoValue(trader, terms.month));
  const offers = book.map((from, i) =>
    book.map((to, j): Offer | null => {
      if (i === j) return null;
      const rank = to.wants.indexOf(from.holds);
      if (rank < 0) return null;
      const passage = chart.passage(from.port, to.port);
      if (!passage) return null;
      const freight = freightUsd(from, passage);
      const landed = given[i] - freight;
      if (landed <= 0 || !acceptable(landed, given[j], terms.tolerance)) return null;
      return { from: i, to: j, passage, freight, landed, rank };
    }),
  );
  return { book, terms, given, offers };
}
