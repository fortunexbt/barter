import type { Market } from "../engine/market.ts";
import {
  giverOf, LATE_DAYS, LONG_STOP, marketMonth, moves, positionsOn, settle, statesOn, wastedFreight,
  type Fault, type FaultKind, type LegState, type Mode, type Position, type Settlement,
} from "../engine/settle.ts";
import { cargoValue } from "../engine/book.ts";
import { monthName } from "../engine/prices.ts";
import type { RingView } from "../app/solve.ts";
import { arrange, button, el, remember, rows, say, set, soon } from "./dom.ts";
import { journal } from "./journal.ts";
import { ship } from "./ship.ts";
import { cargoName, list, millions, plural, portName } from "./words.ts";

const faults: readonly { kind: FaultKind; name: string; can: (state: LegState) => boolean }[] = [
  { kind: "survey", name: "Fail its survey", can: (s) => s === "agreed" },
  { kind: "late", name: `Hold its ship up ${LATE_DAYS} days`, can: (s) => s === "agreed" || s === "passed" },
  { kind: "walk", name: "Have it walk away", can: (s) => moves[s].includes("walked") },
];

function holding(position: Position, own: string, coming: string): { text: string; tone: string } {
  if (position.holdsOwn && position.holdsIncoming) return { text: `Has the ${coming} and kept its ${own}`, tone: "double" };
  if (position.holdsOwn) return { text: `Owns its ${own}`, tone: "" };
  if (position.holdsIncoming) return { text: `Owns the ${coming}`, tone: "done" };
  return position.lost
    ? { text: `Owns nothing. ${millions(position.exposed)} gone`, tone: "lost" }
    : { text: `Owns nothing yet. ${millions(position.exposed)} at risk`, tone: "risk" };
}

function headline(market: Market, run: Settlement, day: number): string {
  const today = run.moves.filter((move) => move.day === day);
  const who = (leg: number) => portName(run.legs[leg].trader);
  const of = (to: LegState) => today.filter((move) => move.to === to).map((move) => who(move.leg));
  const parts: string[] = [];
  const say = (names: string[], one: string, many: string) => {
    if (names.length > 0) parts.push(`${list(names, "and")} ${names.length === 1 ? one : many}.`);
  };
  say(of("walked"), "walks away", "walk away");
  say(of("rejected"), "fails its survey", "fail their surveys");
  say(of("stood-down"), "keeps its cargo", "keep their cargoes");
  if (run.mode === "together" && of("released").length > 0) parts.push(`All ${run.legs.length} bills are in, so the agent releases them together.`);
  else if (run.mode === "each") say(of("released"), "loads and posts its bill to the receiver", "load and post their bills to the receivers");
  if (run.mode === "together" && of("released").length === 0) say(of("lodged"), "loads and lodges its bill with the agent", "load and lodge their bills with the agent");
  say(of("passed"), "passes its survey", "pass their surveys");
  say(of("landed"), "has its cargo delivered", "have their cargoes delivered");
  if (parts.length > 0) return parts.join(" ");
  if (day === 0) return `Hands are shaken at ${monthName(marketMonth(market, 0))} prices. No ship is loaded yet.`;
  return statesOn(run, day).some((s) => s === "released") ? "Ships are at sea." : "Waiting for surveys and berths.";
}

function ending(market: Market, run: Settlement): string {
  const end = positionsOn(market, run, run.days);
  const name = (test: (p: Position) => boolean) => run.legs.filter((_, i) => test(end[i])).map((leg) => portName(leg.trader));
  if (run.outcome === "settled") return `Settled on day ${run.days}. Every trader has the cargo it wanted.`;
  const waste = wastedFreight(run);
  if (run.outcome === "dissolved") {
    return `Called off on day ${run.days}. Every trader still owns the cargo it started with.${waste > 0 ? ` ${millions(waste)} of freight was booked for nothing.` : ""}`;
  }
  const lost = name((p) => p.lost);
  const kept = name((p) => p.holdsOwn && p.holdsIncoming);
  return `${list(lost, "and")} ${lost.length === 1 ? "gave its cargo and gets" : "gave their cargoes and get"} nothing: ${millions(end.reduce((sum, p) => sum + (p.lost ? p.exposed : 0), 0))} gone. ${list(kept, "and")} ${kept.length === 1 ? "ends" : "end"} up with two.`;
}

/** One ring settled day by day, and its journal. Made again for every ring and month. */
export function settling(market: Market, view: RingView, still: boolean) {
  let mode: Mode = "each";
  let injected: readonly Fault[] = [];
  // Open on the first day somebody has given away a cargo and has nothing back.
  const opening = settle(market, view.ring, "each", []);
  let day = Math.max(0, Array.from({ length: opening.days }, (_, d) => d).findIndex((d) => positionsOn(market, opening, d).some((p) => p.exposed > 0)));
  let playing = false;
  let picked = Math.max(0, view.ring.indexOf(view.snaps?.trader ?? -1));
  let gone = false;
  const runs = remember<Settlement>();
  const run = () => runs([market, view, mode, injected], () => settle(market, view.ring, mode, injected));
  const peaks = remember<number>();

  const go = (from: number, faults: readonly Fault[]) => {
    [day, injected, playing] = [from, faults, true];
    refresh();
  };
  // A day passes a little after the last one was shown, unless something else changed it first.
  let timer = 0;
  let clocked: unknown[] = [];
  const tick = () => {
    const now = [playing, day, run().days, still];
    if (gone || now.every((value, i) => value === clocked[i])) return;
    clocked = now;
    clearTimeout(timer);
    if (!playing) return;
    if (day >= run().days) {
      playing = false;
      refresh();
    } else {
      timer = window.setTimeout(() => {
        day += 1;
        refresh();
      }, still ? 420 : 260);
    }
  };

  const modes = (["each", "together"] as const).map((key) => {
    const input = el("input", { type: "radio", name: "mode" });
    input.addEventListener("change", () => {
      mode = key;
      go(0, []);
    });
    return { key, input, node: el("label", {}, input, key === "each" ? "Post them one by one" : "Release them together") };
  });
  const [today, event, risk] = [el("p", { class: "day" }), el("p", { class: "event", "aria-live": "polite" }), el("p")];
  const agent = el("div", { class: "agent" }, el("span", {}, "The agent's safe"));
  const bills = el("div", { class: "bills", "aria-hidden": "true" });
  const ships = el("div", { class: "ships" });
  const swell = el("div", { class: "swell", "aria-hidden": "true" });
  const quay = el("div");
  const billRows = rows((_: Settlement["legs"][number]) => ({ node: el("i", {}, el("b")) }));
  const parties = rows((_: Settlement["legs"][number], i) => {
    const [vessel, float, name, text] = [ship(), el("span"), el("b"), el("span")];
    float.append(vessel.node);
    const node = button({}, () => {
      picked = i;
      refresh();
    }, float, el("span", { class: "plate" }, name, text));
    return { node, vessel, float, name, text };
  });
  const start = button({ class: "go" }, () => {
    if (day >= run().days) return go(0, []);
    playing = !playing;
    refresh();
  });
  const slider = el("input", { type: "range", min: 0, "aria-label": "Day" });
  slider.addEventListener("input", () => {
    playing = false;
    day = Number(slider.value);
    refresh();
  });
  const length = el("span");
  const [plight, hint] = [el("p"), el("p", { class: "hint" })];
  const breaks = faults.map(({ kind, name, can }) => ({ kind, can, node: button({ class: "fault" }, () => go(day, [...injected, { kind, leg: picked, day: day + 1 }]), name) }));
  const log = journal();

  const show = () => {
    const now = run();
    const states = statesOn(now, day);
    const positions = positionsOn(market, now, day);
    const peak = peaks([market, now], () => Math.max(...Array.from({ length: now.days + 1 }, (_, d) => positionsOn(market, now, d).reduce((sum, p) => sum + p.exposed, 0))));
    const worst = peak > 0 ? `${mode === "together" ? "The most anyone was owed" : "Most given away at one time"} in this run: ${millions(peak)}.` : "Nobody was exposed on any day of this run.";
    const exposed = positions.reduce((sum, p) => sum + p.exposed, 0);
    const size = now.legs.length;
    const over = day >= now.days;
    const leg = now.legs[picked];
    const giver = now.legs[giverOf(picked, size)];
    const own = cargoValue(leg.trader, marketMonth(market, day), now.factors[picked]);
    const tempt = positions[picked].temptation;
    const state = states[picked];
    const slot = (i: number) => `${(100 * (i + 0.5)) / size}%`;
    const shelf = (i: number) => `calc(50% + ${(i - (size - 1) / 2) * 2.1}rem)`;

    for (const { key, input, node } of modes) {
      input.checked = mode === key;
      set(node, { class: mode === key && "on" });
    }
    say(today, `Day ${day}`);
    say(event, over ? ending(market, now) : headline(market, now, day));
    set(risk, { class: exposed > 0 ? "risk hot" : "risk" });
    say(risk, exposed > 0 ? `${millions(exposed)} given away with nothing back yet` : "Nobody is exposed today");

    set(quay, { class: `quay ${mode}`, style: `--size:${size}` });
    const papers = billRows(now.legs, ({ node }, _, i) => {
      const free = states[i] === "released" || states[i] === "landed";
      const lodged = states[i] === "lodged";
      const born = !["agreed", "passed", "rejected"].includes(states[i]) && now.moves.some((m) => m.leg === i && m.to === "loaded" && m.day <= day);
      set(node, { class: `bill${born ? " born" : ""}${free ? " free" : ""}${lodged ? " lodged" : ""}`, style: `left:${free ? slot((i + 1) % size) : lodged ? shelf(i) : slot(i)}` });
    });
    arrange(bills, papers);
    const moored = parties(now.legs, (row, { trader }, i) => {
      const p = positions[i];
      const coming = now.legs[giverOf(i, size)].trader.holds;
      const { text, tone } = holding(p, cargoName(trader.holds), cargoName(coming));
      const load = Number(p.holdsOwn) + Number(p.holdsIncoming);
      const out = states[i] === "walked" || states[i] === "rejected";
      set(row.node, { class: `party ${tone}${i === picked ? " picked" : ""}${out ? " out" : ""}`, "aria-pressed": String(i === picked) });
      set(row.float, { class: `float load-${load}` });
      row.vessel.update(p.holdsOwn ? trader.holds : p.holdsIncoming ? coming : null, load === 2 ? coming : null);
      say(row.name, trader.you ? "You" : portName(trader));
      say(row.text, text);
    });
    arrange(ships, moored);
    arrange(quay, [mode === "together" && agent, bills, ships, swell]);

    say(start, playing ? "Pause" : over ? "Start over" : day === 0 ? "Start the clock" : "Carry on");
    set(slider, { max: now.days, "aria-valuetext": `Day ${day}` });
    slider.value = String(day);
    say(length, plural(now.days, "day"));

    const due = `is due ${cargoName(giver.trader.holds)} worth ${millions(Math.abs(tempt))} ${tempt > 0 ? "less" : "more"} than its own ${millions(own)} cargo today.`;
    const out = moves[state].length === 0 && state !== "landed" ? "is out of the ring." : "has handed over its bill, so it can no longer back out.";
    say(plight, el("b", {}, portName(leg.trader)), ` ${state === "agreed" || state === "passed" ? due : out}`);
    for (const { kind, can, node } of breaks) set(node, { disabled: !can(state) || over || injected.some((fault) => fault.kind === kind && fault.leg === picked) });
    say(hint, mode === "together" ? `The agent hands every bill back if one is still missing on day ${LONG_STOP}. ${worst}` : worst);
    log.update(market, now, day);
  };
  const refresh = soon(() => {
    show();
    tick();
  });

  const node = el("section", { class: "settle", id: "settle", "aria-labelledby": "settle-title" },
    el("div", { class: "intro" },
      el("h2", { id: "settle-title" }, "Settle it, then break it"),
      el("p", {}, "Whoever holds a bill of lading owns the cargo. Traders can post their bills to each other as each ship loads, or lodge them all with one agent who releases them at the same moment. Run both and make someone fail."),
      el("fieldset", { class: "modes" }, el("legend", {}, "How the bills change hands"), ...modes.map((entry) => entry.node)),
    ),
    el("div", { class: "now" }, today, event, risk),
    quay,
    el("div", { class: "helm" }, start, slider, length),
    el("div", { class: "trouble" }, plight, el("div", {}, ...breaks.map((entry) => entry.node)), hint),
  );
  return {
    nodes: [node, log.node],
    update(nextMarket: Market, nextView: RingView, nextStill: boolean) {
      [market, view, still] = [nextMarket, nextView, nextStill];
      show();
      tick();
    },
    stop() {
      gone = true;
      clearTimeout(timer);
    },
  };
}
