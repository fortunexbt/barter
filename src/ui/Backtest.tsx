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
const worstYear = Math.max(...study.yearly.map((year) => year.most));

export function Backtest() {
  const losing = study.yearly.filter((year) => year.gain < 0).map((year) => year.year);
  return (
    <section class="backtest" id="backtest" aria-labelledby="backtest-title">
      <div class="intro">
        <h2 id="backtest-title">Does picking for strength pay?</h2>
        <p>
          Yes, by a little. Over {count(books)} invented books from {span(study.from)} to {span(study.to)}, rings picked by replay
          delivered {lead.most.gain}% more than the most valuable rings (95% interval {interval(lead.most)}). Each choice saw only
          prices already published, then met the next month's real ones.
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
        <figcaption>Share of rings broken within a month, by year. Hollow: worth the most. Solid: picked to hold.</figcaption>
        <div class="plot">
          {study.yearly.map(({ year, most, hold }) => (
            <div key={year} class="year" title={`${year}: ${most}% against ${hold}%`}>
              <span class="stem" style={{ bottom: `${(100 * Math.min(most, hold)) / worstYear}%`, height: `${(100 * Math.abs(most - hold)) / worstYear}%` }} />
              <span class="dot most" style={{ bottom: `${(100 * most) / worstYear}%` }} />
              <span class="dot hold" style={{ bottom: `${(100 * hold) / worstYear}%` }} />
              <span class="tick">{year % 4 === 0 ? year : ""}</span>
            </div>
          ))}
        </div>
      </figure>

      <div class="limits">
        <p>
          <b>It often loses.</b> Book by book it delivered more in {duel[0]}, the same in {duel[1]} and less in {duel[2]}.
          {losing.length > 0 && ` Over the whole of ${losing.join(" and ")} it came out behind.`}
        </p>
        <p>
          <b>Most of the gain is simple.</b> Charging every trader the same failure rate, which only favours shorter rings, gets
          part of the way. Replaying each ring's own cargoes adds {lead.flat.gain}% on top ({interval(lead.flat)}).
        </p>
        <p>
          <b>It depends on nerve.</b> The gain is {signed(study.sensitivity[0].lead.most.gain)} when traders walk at the first extra loss and{" "}
          {signed(study.sensitivity[2].lead.most.gain)} when it takes a further 10% ({interval(study.sensitivity[2].lead.most)}). With loyal traders there is nothing to fix.
        </p>
        <p>
          <b>Longer waits make it worse.</b> Over three months {Math.round(study.sensitivity[4].strategies.most.broken)}% of the most valuable rings broke, and {Math.round(study.sensitivity[4].strategies.hold.broken)}% of the ones picked to hold.
        </p>
      </div>
    </section>
  );
}
