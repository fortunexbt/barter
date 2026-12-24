import study from "../../data/study.json" with { type: "json" };
import { monthIndex, monthName } from "../engine/prices.ts";
import { el } from "./dom.ts";
import { count } from "./words.ts";

const names = {
  hold: "Rings that should hold",
  most: "Rings worth the most",
  flat: "Same failure rate for every trader",
  choice: "Everyone's first choice",
  short: "Rings of three at most",
} as const;
type Key = keyof typeof names;
const order: readonly Key[] = ["hold", "flat", "most", "choice", "short"];
const { strategies, lead, duel, books } = study.main;
const top = Math.max(...order.map((key) => strategies[key].agreed));
const span = (key: string) => monthName(monthIndex(key) as number);
const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value)}%`;
const interval = ({ low, high }: { low: number; high: number }) => `${signed(low)} to ${signed(high)}`;
const { deposit } = study;
/** Bars hang from the 95% the deposits aim at: up is better than promised, down is worse. */
const AIM = 100 * deposit.confidence;
const floor = Math.floor(Math.min(...deposit.yearly.map((year) => year.held))) - 3;
const height = (held: number) => (100 * (held - floor)) / (100 - floor);
const worst = deposit.yearly.reduce((a, b) => (b.held < a.held ? b : a));

/** What the backtest found. Never changes, so only the build runs this. */
export function backtest() {
  const p = (text: string) => el("p", {}, text);
  const bar = (key: Key) => {
    const { agreed, delivered, broken } = strategies[key];
    return el("div", { class: `bar ${key}` },
      el("span", { class: "bar-name" }, names[key]),
      el("span", { class: "bar-track", style: `width:${(100 * agreed) / top}%` }, el("i", { style: `width:${(100 * delivered) / agreed}%` })),
      el("span", { class: "bar-sum" }, el("b", {}, `$${delivered.toFixed(1)}M`), ` of $${agreed.toFixed(1)}M. ${Math.round(broken)}% of rings broke.`),
    );
  };
  const stem = ({ year, held }: { year: number; held: number }) =>
    el("div", { class: "year", title: `${year}: ${held}%` },
      el("span", { class: held < AIM ? "stem low" : "stem", style: `bottom:${height(Math.min(held, AIM))}%;height:${Math.abs(height(held) - height(AIM))}%` }),
      held === worst.held && el("span", { class: "value", style: `top:${100 - height(held)}%` }, `${Math.round(held)}%`),
      el("span", { class: "tick" }, year % 4 === 0 && String(year)),
    );

  return el("section", { class: "backtest", id: "backtest", "aria-labelledby": "backtest-title" },
    el("div", { class: "intro" },
      el("h2", { id: "backtest-title" }, "The deposits work and the picking helps a little"),
      p(`I invented ${count(books)} books of traders, four for every month from ${span(study.from)} to ${span(study.to)}, and cleared each with only the prices published by then. Then I checked the next month's real prices.`),
      p(`With the deposit its own replay asked for, ${deposit.held}% of ${count(deposit.rings)} rings held. The aim was 95%. The average deposit was ${deposit.mean}% of the cargo. With no deposit and no other cost to walking, ${deposit.none}% held.`),
      p(`Where walking costs a flat 5%, rings picked by replay delivered ${lead.most.gain}% more than the most valuable rings (95% interval ${interval(lead.most)}).`),
    ),
    el("figure", { class: "bars" }, el("figcaption", {}, "Average value per book. The outline was agreed, the solid part still stood a month later."), ...order.map(bar)),
    el("figure", { class: "years" },
      el("figcaption", {}, "Rings that held for a month when each put down the deposit its own replay asked for, by year. Bars start from the 95% it aims at."),
      el("div", { class: "plot" }, el("span", { class: "aim", style: `bottom:${height(AIM)}%` }), ...deposit.yearly.map(stem)),
    ),
    el("div", { class: "limits" },
      p(`In ${worst.year} the deposits held only ${Math.round(worst.held)}% of rings. The replay learns from the past, and the prices it had then, from 2003 on, held nothing like that crash.`),
      p(`Asking everybody for the same ${deposit.mean}% would have held ${deposit.flat}%, so sizing each ring by itself adds little. The replay is useful because it finds that figure before anyone knows how things turn out.`),
      p(`Book by book, picking by replay delivered more in ${duel[0]}, the same in ${duel[1]} and less in ${duel[2]}. It comes out ahead because it wins by more than it loses. The book this page opens with is one of its better ones.`),
      p(`About half of the gain comes from preferring shorter rings, which you get by charging every trader the same failure rate. Replaying each ring's own cargoes adds ${lead.flat.gain}% on top of that (${interval(lead.flat)}).`),
    ),
  );
}
