import study from "../../data/study.json" with { type: "json" };
import { newestTestable, type Rule } from "../app/state.ts";
import { monthIndex, monthName } from "../engine/prices.ts";
import { arrange, button, el, say, set, svg } from "./dom.ts";

const from = monthIndex(study.from) as number;
const width = study.monthly.length;
const spot = (month: number) => `left:${(100 * (month - from + 0.5)) / width}%`;
const events = [
  ["2008-07", "Oil peak"],
  ["2014-10", "Oil slump"],
  ["2020-03", "Lockdown"],
  ["2022-03", "Ukraine war"],
] as const;

/** The agreed month, chosen on a chart of how much agreed value the backtest lost within a month. */
export function months(onMonth: (month: number) => void) {
  const [name, lost] = [el("b"), el("span")];
  const label = el("label", { for: "month" });
  const agreed = document.createTextNode("Agreed in ");
  const bars = study.monthly.map((_, i) => svg("rect", { x: i + 0.12, width: 0.76 }));
  const input = el("input", { id: "month", type: "range", min: from, max: newestTestable });
  const needle = el("i", { class: "needle" });
  input.addEventListener("input", () => onMonth(Number(input.value)));

  return {
    node: el("div", { class: "months" },
      label,
      el("div", { class: "track" }, svg("svg", { viewBox: `0 0 ${width} 100`, preserveAspectRatio: "none", "aria-hidden": "true" }, ...bars), input, needle),
      el("div", { class: "events" },
        ...events.map(([key, event]) => {
          const at = monthIndex(key) as number;
          return button({ style: spot(at) }, () => onMonth(at), event, el("span", {}, monthName(at)));
        }),
      ),
    ),
    update(month: number, rule: Rule) {
      const share = study.monthly.map(([most, hold]) => (rule === "most" ? most : hold));
      const here = share[month - from];
      say(name, monthName(month));
      say(lost, `In the backtest, ${here}% of what was agreed that month fell through by the next.`);
      arrange(label, [agreed, name, here !== undefined && lost]);
      for (const [i, bar] of bars.entries()) set(bar, { y: 100 - share[i], height: share[i], class: i === month - from && "now" });
      input.value = String(month);
      set(input, { "aria-valuetext": monthName(month) });
      set(needle, { style: spot(month) });
    },
  };
}
