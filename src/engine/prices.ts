import data from "../../data/prices.json" with { type: "json" };
import { commodities, commodity, perTonne } from "./commodities.ts";

/** Months are counted from January 2003, the first month every series has a price. */
export const priceSource = data.source;
const series = data.series as Readonly<Record<string, readonly number[]>>;
export const monthCount = series.brent.length;
export const lastMonth = monthCount - 1;

const FIRST_YEAR = Number(data.firstMonth.slice(0, 4));
const NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const converted = new Map(
  commodities.map((item) => [item.id, series[item.id].map((published) => perTonne(item, published))]),
);

/** US dollars per tonne in a month. After the last published month the price stands still. */
export function usdPerTonne(id: string, month: number): number {
  const values = converted.get(id);
  if (!values) throw new Error(`No prices for ${id}`);
  return values[Math.max(0, Math.min(lastMonth, month))];
}

export function publishedPrice(id: string, month: number): string {
  return `${series[id][month]} ${commodity(id).unit}`;
}

export const monthKey = (month: number): string =>
  `${FIRST_YEAR + Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, "0")}`;

export const monthName = (month: number): string => `${NAMES[month % 12]} ${FIRST_YEAR + Math.floor(month / 12)}`;

export function monthIndex(key: string): number | null {
  const match = /^(\d{4})-(\d{2})$/.exec(key);
  if (!match) return null;
  const month = (Number(match[1]) - FIRST_YEAR) * 12 + Number(match[2]) - 1;
  return Number(match[2]) >= 1 && Number(match[2]) <= 12 && month >= 0 && month <= lastMonth ? month : null;
}
