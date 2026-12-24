import { gateIds, gates, type GateId } from "../engine/lanes.ts";
import type { Market } from "../engine/market.ts";
import { lastMonth, monthName } from "../engine/prices.ts";
import { inspect, marketFor, standsAt, walkRule, type RingView, type Solved } from "../app/solve.ts";
import { capChoices, fromHash, opening, penaltyChoices, rules, toHash, toleranceChoices, type Rule, type Setup } from "../app/state.ts";
import { arrange, button, el, remember, rows, say, set, soon } from "./dom.ts";
import { join } from "./join.ts";
import { months } from "./months.ts";
import { notes } from "./notes.ts";
import { sea } from "./sea.ts";
import { settling } from "./settle.ts";
import { why } from "./why.ts";
import { millions, percent, plural } from "./words.ts";

const ruleNames: { readonly [key in Rule]: string } = {
  hold: "Rings that should hold",
  most: "Rings worth the most",
  choice: "Everyone's first choice",
};

/** The page. `backtest` is the part of it that never changes, printed by the build. */
export function barter(first: Solved, backtest: Element) {
  let setup = opening;
  let solved = first;
  /** What the controls say, which the rings on screen may still have to catch up with. */
  let asked = opening;
  let rule: Rule = "hold";
  let after = 1;
  let chosen: string | null = null;
  let still = false;

  // Solves in a worker, one setup at a time. Dragging the month asks for many, and only the last one matters.
  let worker: Worker | null = null;
  let running: Setup | null = null;
  let next: Setup | null = null;
  const solveNext = () => {
    [running, next] = [next, null];
    if (running) worker?.postMessage(running);
  };
  const ask = (wanted: Setup) => {
    asked = next = wanted;
    if (!worker) {
      worker = new Worker(new URL("../app/worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<Solved>) => {
        if (running) [setup, solved] = [running, data];
        solveNext();
        refresh();
      };
    }
    if (!running) solveNext();
    refresh();
  };

  const wait = (month: number) => {
    after = month;
    refresh();
  };
  const change = (part: Partial<Setup>, keep = after) => {
    const merged = { ...asked, ...part };
    after = Math.min(keep, lastMonth - merged.month);
    ask(merged);
    history.replaceState(null, "", `#${toHash(merged, rule)}`);
  };
  const choose = (key: Rule) => {
    rule = key;
    refresh();
    history.replaceState(null, "", `#${toHash(asked, key)}`);
  };
  const toggle = (gate: GateId) =>
    change({ closed: asked.closed.includes(gate) ? asked.closed.filter((g) => g !== gate) : gateIds.filter((g) => g === gate || asked.closed.includes(g)) });
  const select = (key: string) => {
    chosen = key;
    refresh();
  };

  const markets = remember<Market>();
  const inspected = remember<ReturnType<typeof inspect>>();
  /** Everything on screen that follows from the state above. */
  const read = () => {
    const market = markets([setup], () => marketFor(setup));
    const views = inspected([market, solved], () => inspect(market, solved.picks, walkRule(setup)));
    const shown = views[rule];
    const yours = setup.visitor ? shown.find((view) => view.ring.includes(market.book.length - 1)) : undefined;
    const furthest = Math.min(12, lastMonth - setup.month);
    return { market, views, shown, selected: shown.find((view) => view.key === chosen) ?? yours ?? shown[0], furthest, now: Math.min(after, furthest) };
  };

  // The first screen
  const map = sea(select, toggle);
  const lead = el("p", { class: "lead" });
  const legend = el("legend");
  const choices = rules.map((key) => {
    const input = el("input", { type: "radio", name: "rule" });
    input.addEventListener("change", () => choose(key));
    const sum = el("span", { class: "rule-sum" });
    const marks = el("span", { class: "rings", "aria-hidden": "true" });
    const ringRows = rows((_: RingView) => ({ node: el("i") }));
    return { key, input, sum, marks, ringRows, node: el("label", {}, input, el("span", { class: "rule-name" }, ruleNames[key]), sum, marks) };
  });
  const pass = button({ class: "go" }, () => wait(read().now + 1), "Let a month pass");
  const back = button({ class: "plain" }, () => wait(0), "Back to the handshake");
  const last = el("p", { class: "hint" }, `${monthName(lastMonth)} is the last month published, so there is no later price to test these rings with.`);
  const story = el("div", { class: "story" });
  const told = [
    el("h1", { id: "title" }, "Trading rings that hold when prices move"),
    lead,
    el("p", { class: "basis" }, "The traders and their cargoes are invented. The prices are real World Bank data."),
    el("fieldset", { class: "rules" }, legend, ...choices.map(({ node }) => node)),
    el("div", { class: "pass" }, pass, back),
  ];
  const hero = el("section", { id: "top", "aria-labelledby": "title" }, map.node, story);

  // Month and terms
  const month = months((to) => change({ month: to }, Math.max(1, after)));
  const terms = <K extends "cap" | "tolerance" | "penalty">(key: K, label: string, options: readonly number[], text: (value: number) => string) => {
    const node = el("select", { "aria-label": label }, ...options.map((value) => el("option", { value }, text(value))));
    node.addEventListener("change", () => change({ [key]: Number(node.value) }));
    return { key, node };
  };
  const cap = terms("cap", "Longest ring", capChoices, (value) => `${value} traders`);
  const tolerance = terms("tolerance", "Shortfall a trader accepts", toleranceChoices, (value) => percent(value));
  const penalty = terms("penalty", "Further loss that makes a trader walk", penaltyChoices, (value) => percent(value, value === 0.025 ? 1 : 0));
  const closed = document.createTextNode("");
  const deal = button({ class: "plain" }, () => change({ seed: (asked.seed % 999_999) + 1 }), "Deal new traders");
  const controls = el("section", { class: "controls", "aria-label": "Month and terms" },
    month.node,
    el("p", { class: "terms" },
      "Rings of up to ", cap.node, ". A trader agrees if what lands is worth no more than ", tolerance.node,
      " less than what it gives, and walks if prices cost it another ", penalty.node, closed, deal,
    ),
  );

  // Under it
  const reasons = why(() => {
    const { shown, selected } = read();
    select(shown[(shown.indexOf(selected) + 1) % shown.length].key);
  });
  const none = el("section", { class: "why" }, el("h2", {}, "No ring closes here"), el("p", {}, "At these terms nobody can be matched. Accept a bigger shortfall, open the straits or deal new traders."));
  const joining = join((visitor) => {
    chosen = null;
    change({ visitor }, 0);
  });
  let quay: { key: string; part: ReturnType<typeof settling> } | null = null;
  const facts = notes();
  const main = el("main");

  function show() {
    const { market, views, shown, selected, furthest, now } = read();
    const size = market.book.length;

    set(hero, { class: `hero${asked === setup ? "" : " busy"}` });
    map.update({ market, views: shown, selected, after: now, closed: setup.closed, still });
    say(lead, `${size} traders each have a cargo and want a different one. Nobody has money. A ring settles it: each gives to the next and the last gives to the first. Then prices move before the ships load, and somebody walks.`);
    say(legend, now === 0 ? `Agreed in ${monthName(setup.month)}` : `${plural(now, "month")} later, at ${monthName(setup.month + now)} prices`);
    for (const { key, input, sum, marks, ringRows, node } of choices) {
      const worth = (list: readonly RingView[]) => list.reduce((total, view) => total + view.value, 0);
      const agreed = worth(views[key]);
      set(node, { class: key === rule ? "rule on" : "rule" });
      input.checked = key === rule;
      say(sum, el("b", {}, millions(now === 0 ? agreed : worth(views[key].filter((view) => standsAt(view, now))))), now === 0 ? " agreed" : ` of ${millions(agreed)} stands`);
      arrange(marks, ringRows(views[key], (mark, view) => set(mark.node, { class: !standsAt(view, now) && "parted" })));
    }
    set(pass, { disabled: now >= furthest });
    set(back, { disabled: now === 0 });
    arrange(story, [...told, furthest === 0 && last]);

    month.update(asked.month, rule);
    for (const { key, node } of [cap, tolerance, penalty]) node.value = String(asked[key]);
    closed.data = `. ${asked.closed.length > 0 ? `Closed: ${asked.closed.map((gate) => gates[gate].name).join(", ")}. ` : "Tap a white gate on the map to close a canal or strait. "}`;

    if (selected) reasons.update({ market, view: selected, after: now, total: shown.length, penalty: setup.penalty });
    joining.update({ market, setup: asked, solvedVisitor: setup.visitor, views: shown });
    const key = selected && `${selected.key}@${setup.month}`;
    if (quay?.key !== key) {
      quay?.part.stop();
      quay = selected ? { key, part: settling(market, selected, still) } : null;
    }
    quay?.part.update(market, selected, still);
    facts.update(solved.proved, size);
    arrange(main, [hero, controls, selected ? reasons.node : none, joining.node, ...(quay?.part.nodes ?? []), backtest, facts.node]);
  }
  const refresh = soon(show);

  return {
    main,
    show,
    /** Takes over from the printed page. */
    start() {
      const quiet = matchMedia("(prefers-reduced-motion: reduce)");
      const look = () => {
        still = quiet.matches;
        refresh();
      };
      quiet.addEventListener("change", look);
      still = quiet.matches;
      show();
      // The ropes were already paying out on the printed page. Go on from there.
      const began = document.getAnimations()[0]?.startTime;
      document.querySelector("main")?.replaceWith(main);
      if (began) for (const animation of document.getAnimations()) animation.startTime = began;
      map.start();
      // The page is printed one month on. When it wakes up, go back to the handshake and let the month pass once.
      if (location.hash.length > 1) {
        const link = fromHash(location.hash);
        rule = link.rule;
        ask(link.setup);
      } else if (!still) {
        wait(0);
        window.setTimeout(() => wait(Math.max(after, 1)), 3600);
      }
    },
  };
}
