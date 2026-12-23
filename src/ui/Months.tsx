import study from "../../data/study.json";
import { monthIndex, monthName } from "../engine/prices";
import type { Rule } from "../app/state";
import { newestTestable } from "../app/state";

const from = monthIndex(study.from) as number;
const events = [
  ["2008-07", "Oil peak"],
  ["2014-10", "Oil slump"],
  ["2020-03", "Lockdown"],
  ["2022-03", "Ukraine war"],
] as const;

/** The agreed month, chosen on a chart of how much agreed value the backtest lost within a month. */
export function Months({ month, rule, onMonth }: { month: number; rule: Rule; onMonth: (month: number) => void }) {
  const lost = study.monthly.map(([most, hold]) => (rule === "most" ? most : hold));
  const width = lost.length;
  const share = (100 * (month - from + 0.5)) / width;
  const here = lost[month - from];
  return (
    <div class="months">
      <label for="month">
        Agreed in <b>{monthName(month)}</b>
        {here !== undefined && <span>In the backtest, {here}% of what was agreed that month fell through by the next.</span>}
      </label>
      <div class="track">
        <svg viewBox={`0 0 ${width} 100`} preserveAspectRatio="none" aria-hidden="true">
          {lost.map((value, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: bars are months in order
            <rect key={i} x={i + 0.12} width={0.76} y={100 - value} height={value} class={i === month - from ? "now" : ""} />
          ))}
        </svg>
        <input
          id="month"
          type="range"
          min={from}
          max={newestTestable}
          value={month}
          aria-valuetext={monthName(month)}
          onInput={(event) => onMonth(Number(event.currentTarget.value))}
        />
        <i class="needle" style={{ left: `${share}%` }} />
      </div>
      <div class="events">
        {events.map(([key, name]) => {
          const at = monthIndex(key) as number;
          return (
            <button key={key} type="button" style={{ left: `${(100 * (at - from + 0.5)) / width}%` }} onClick={() => onMonth(at)}>
              {name}
              <span>{monthName(at)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
