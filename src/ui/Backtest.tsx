import study from "../../data/study.json";
import { monthIndex, monthName } from "../engine/prices";
import { count } from "./words";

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

export function Backtest() {
  return (
    <section class="backtest" id="backtest" aria-labelledby="backtest-title">
      <div class="intro">
        <h2 id="backtest-title">The deposits work and the picking helps a little</h2>
        <p>
          I invented {count(books)} books of traders, four for every month from {span(study.from)} to {span(study.to)}, and cleared each with
          only the prices published by then. Then I checked the next month's real prices.
        </p>
        <p>
          With the deposit its own replay asked for, {deposit.held}% of {count(deposit.rings)} rings held. The aim was 95%. The average deposit
          was {deposit.mean}% of the cargo. With no deposit and no other cost to walking, {deposit.none}% held.
        </p>
        <p>
          Where walking costs a flat 5%, rings picked by replay delivered {lead.most.gain}% more than the most valuable rings (95%
          interval {interval(lead.most)}).
        </p>
      </div>

      <figure class="bars">
        <figcaption>Average value per book. The outline was agreed, the solid part still stood a month later.</figcaption>
        {order.map((key) => {
          const { agreed, delivered, broken } = strategies[key];
          return (
            <div key={key} class={`bar ${key}`}>
              <span class="bar-name">{names[key]}</span>
              <span class="bar-track" style={{ width: `${(100 * agreed) / top}%` }}>
                <i style={{ width: `${(100 * delivered) / agreed}%` }} />
              </span>
              <span class="bar-sum">
                <b>${delivered.toFixed(1)}M</b> of ${agreed.toFixed(1)}M. {Math.round(broken)}% of rings broke.
              </span>
            </div>
          );
        })}
      </figure>

      <figure class="years">
        <figcaption>
          Rings that held for a month when each put down the deposit its own replay asked for, by year. Bars start from the 95% it aims at.
        </figcaption>
        <div class="plot">
          <span class="aim" style={{ bottom: `${height(AIM)}%` }} />
          {deposit.yearly.map(({ year, held }) => (
            <div key={year} class="year" title={`${year}: ${held}%`}>
              <span
                class={held < AIM ? "stem low" : "stem"}
                style={{ bottom: `${height(Math.min(held, AIM))}%`, height: `${Math.abs(height(held) - height(AIM))}%` }}
              />
              {held === worst.held && <span class="value" style={{ top: `${100 - height(held)}%` }}>{Math.round(held)}%</span>}
              <span class="tick">{year % 4 === 0 ? year : ""}</span>
            </div>
          ))}
        </div>
      </figure>

      <div class="limits">
        <p>
          In {worst.year} the deposits held only {Math.round(worst.held)}% of rings. The replay learns from the past, and the prices it had
          then, from 2003 on, held nothing like that crash.
        </p>
        <p>
          Asking everybody for the same {deposit.mean}% would have held {deposit.flat}%, so sizing each ring by itself adds little. The replay
          is useful because it finds that figure before anyone knows how things turn out.
        </p>
        <p>
          Book by book, picking by replay delivered more in {duel[0]}, the same in {duel[1]} and less in {duel[2]}. It comes out ahead because it
          wins by more than it loses. The book this page opens with is one of its better ones.
        </p>
        <p>
          About half of the gain comes from preferring shorter rings, which you get by charging every trader the same failure rate.
          Replaying each ring's own cargoes adds {lead.flat.gain}% on top of that ({interval(lead.flat)}).
        </p>
      </div>
    </section>
  );
}
