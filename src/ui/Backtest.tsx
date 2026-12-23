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
/** The chart starts at 70% so the misses can be seen. */
const height = (held: number) => (100 * (held - 70)) / 30;
const worst = deposit.yearly.reduce((a, b) => (b.held < a.held ? b : a));

export function Backtest() {
  return (
    <section class="backtest" id="backtest" aria-labelledby="backtest-title">
      <div class="intro">
        <h2 id="backtest-title">The deposits work. The picking helps a little.</h2>
        <p>
          I invented {count(books)} books, one set for every month from {span(study.from)} to {span(study.to)}, and cleared each with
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
          Rings that held for a month when each put down the deposit its own replay asked for, by year. The line is the 95% it aims at.
        </figcaption>
        <div class="plot">
          <span class="aim" style={{ bottom: `${height(95)}%` }} />
          {deposit.yearly.map(({ year, held }) => (
            <div key={year} class="year" title={`${year}: ${held}%`}>
              <span class={held < 90 ? "stem low" : "stem"} style={{ height: `${height(held)}%` }} />
              {(held < 90 || year === 2026) && <span class="value" style={{ bottom: `${height(held)}%` }}>{Math.round(held)}%</span>}
              <span class="tick">{year % 4 === 0 ? year : ""}</span>
            </div>
          ))}
        </div>
      </figure>

      <div class="limits">
        <p>
          <b>It failed when it mattered most.</b> In {worst.year} the deposits held {Math.round(worst.held)}% of rings, not 95%. The replay only
          knows the past, and nothing since 2003 had looked like that crash.
        </p>
        <p>
          <b>One size nearly does as well.</b> The same {deposit.mean}% from everybody would have held {deposit.flat}%. The replay's real use is
          finding that number without knowing the answer in advance.
        </p>
        <p>
          <b>Picking loses more often than it wins.</b> Book by book it delivered more in {duel[0]}, the same in {duel[1]} and less in {duel[2]}. Its
          wins are bigger than its losses.
        </p>
        <p>
          <b>Most of that gain is from shorter rings.</b> Charging every trader one failure rate gets part of the way. Replaying each
          ring's own cargoes adds {lead.flat.gain}% on top ({interval(lead.flat)}).
        </p>
      </div>
    </section>
  );
}
