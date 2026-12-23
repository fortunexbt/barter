import { useEffect, useMemo, useState } from "preact/hooks";
import type { Market } from "../engine/market";
import {
  giverOf, LATE_DAYS, LONG_STOP, marketMonth, moves, positionsOn, settle, statesOn, wastedFreight,
  type Fault, type FaultKind, type LegState, type Mode, type Position, type Settlement,
} from "../engine/settle";
import { cargoValue } from "../engine/book";
import { monthName } from "../engine/prices";
import type { RingView } from "../app/solve";
import { Journal } from "./Journal";
import { Ship } from "./Ship";
import { cargoName, list, millions, plural, portName } from "./words";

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

export function Settle({ market, view, still }: { market: Market; view: RingView; still: boolean }) {
  const [mode, setMode] = useState<Mode>("each");
  const [injected, setInjected] = useState<readonly Fault[]>([]);
  // Open on the first day somebody has given away a cargo and has nothing back.
  const [day, setDay] = useState(() => {
    const opening = settle(market, view.ring, "each", []);
    const days = Array.from({ length: opening.days }, (_, d) => d);
    return days.find((d) => positionsOn(market, opening, d).some((p) => p.exposed > 0)) ?? 0;
  });
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState(() => Math.max(0, view.ring.indexOf(view.snaps?.trader ?? -1)));
  const run = useMemo(() => settle(market, view.ring, mode, injected), [market, view, mode, injected]);
  const states = statesOn(run, day);
  const positions = positionsOn(market, run, day);
  const peak = useMemo(
    () => Math.max(...Array.from({ length: run.days + 1 }, (_, d) => positionsOn(market, run, d).reduce((sum, p) => sum + p.exposed, 0))),
    [market, run],
  );
  const worst = peak > 0 ? `${mode === "together" ? "The most anyone was owed" : "Most given away at one time"} in this run: ${millions(peak)}.` : "Nobody was exposed on any day of this run.";
  const risk = positions.reduce((sum, p) => sum + p.exposed, 0);
  const size = run.legs.length;

  useEffect(() => {
    if (!playing) return;
    if (day >= run.days) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setDay(day + 1), still ? 420 : 260);
    return () => clearTimeout(timer);
  }, [playing, day, run.days, still]);

  const restart = (next: Mode) => {
    setMode(next);
    setInjected([]);
    setDay(0);
    setPlaying(true);
  };
  const inject = (kind: FaultKind) => {
    setInjected([...injected, { kind, leg: picked, day: day + 1 }]);
    setPlaying(true);
  };

  const leg = run.legs[picked];
  const giver = run.legs[giverOf(picked, size)];
  const month = marketMonth(market, day);
  const own = cargoValue(leg.trader, month, run.factors[picked]);
  const tempt = positions[picked].temptation;
  const slot = (i: number) => `${(100 * (i + 0.5)) / size}%`;
  const shelf = (i: number) => `calc(50% + ${(i - (size - 1) / 2) * 2.1}rem)`;

  return (
    <>
      <section class="settle" id="settle" aria-labelledby="settle-title">
        <div class="intro">
          <h2 id="settle-title">Settle it, then break it</h2>
          <p>
            Whoever holds a bill of lading owns the cargo. Traders can post their bills to each other as each ship loads, or lodge
            them all with one agent who releases them at the same moment. Run both and make someone fail.
          </p>
          <fieldset class="modes">
            <legend>How the bills change hands</legend>
            {(["each", "together"] as const).map((key) => (
              <label key={key} class={mode === key ? "on" : ""}>
                <input type="radio" name="mode" checked={mode === key} onChange={() => restart(key)} />
                {key === "each" ? "Post them one by one" : "Release them together"}
              </label>
            ))}
          </fieldset>
        </div>

        <div class="now">
          <p class="day">Day {day}</p>
          <p class="event" aria-live="polite">{day >= run.days ? ending(market, run) : headline(market, run, day)}</p>
          <p class={risk > 0 ? "risk hot" : "risk"}>{risk > 0 ? `${millions(risk)} given away with nothing back yet` : "Nobody is exposed today"}</p>
        </div>

        <div class={`quay ${mode}`} style={{ "--size": size }}>
          {mode === "together" && <div class="agent"><span>The agent's safe</span></div>}
          <div class="bills" aria-hidden="true">
            {run.legs.map((entry, i) => {
              const state = states[i];
              const free = state === "released" || state === "landed";
              const lodged = state === "lodged";
              const born = !["agreed", "passed", "rejected"].includes(state) && run.moves.some((m) => m.leg === i && m.to === "loaded" && m.day <= day);
              return (
                <i
                  key={entry.position}
                  class={`bill${born ? " born" : ""}${free ? " free" : ""}${lodged ? " lodged" : ""}`}
                  style={{ left: free ? slot((i + 1) % size) : lodged ? shelf(i) : slot(i) }}
                >
                  <b />
                </i>
              );
            })}
          </div>
          <div class="ships">
            {run.legs.map((entry, i) => {
              const p = positions[i];
              const coming = run.legs[giverOf(i, size)].trader.holds;
              const { text, tone } = holding(p, cargoName(entry.trader.holds), cargoName(coming));
              const load = Number(p.holdsOwn) + Number(p.holdsIncoming);
              const out = states[i] === "walked" || states[i] === "rejected";
              return (
                <button
                  key={entry.position}
                  type="button"
                  class={`party ${tone}${i === picked ? " picked" : ""}${out ? " out" : ""}`}
                  aria-pressed={i === picked}
                  onClick={() => setPicked(i)}
                >
                  <span class={`float load-${load}`}>
                    <Ship holds={p.holdsOwn ? entry.trader.holds : p.holdsIncoming ? coming : null} extra={load === 2 ? coming : null} />
                  </span>
                  <span class="plate">
                    <b>{entry.trader.you ? "You" : portName(entry.trader)}</b>
                    <span>{text}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div class="swell" aria-hidden="true" />
        </div>

        <div class="helm">
          <button type="button" class="go" onClick={() => { if (day >= run.days) { setInjected([]); setDay(0); setPlaying(true); } else setPlaying(!playing); }}>
            {playing ? "Pause" : day >= run.days ? "Start over" : day === 0 ? "Start the clock" : "Carry on"}
          </button>
          <input type="range" min={0} max={run.days} value={day} aria-label="Day" aria-valuetext={`Day ${day}`} onInput={(event) => { setPlaying(false); setDay(Number(event.currentTarget.value)); }} />
          <span>{plural(run.days, "day")}</span>
        </div>

        <div class="trouble">
          <p>
            <b>{portName(leg.trader)}</b>{" "}
            {states[picked] === "agreed" || states[picked] === "passed"
              ? tempt > 0
                ? `is due ${cargoName(giver.trader.holds)} worth ${millions(tempt)} less than its own ${millions(own)} cargo today.`
                : `is due ${cargoName(giver.trader.holds)} worth ${millions(-tempt)} more than its own ${millions(own)} cargo today.`
              : moves[states[picked]].length === 0 && states[picked] !== "landed"
                ? "is out of the ring."
                : "has handed over its bill, so it can no longer back out."}
          </p>
          <div>
            {faults.map(({ kind, name, can }) => (
              <button key={kind} type="button" class="fault" disabled={!can(states[picked]) || day >= run.days || injected.some((f) => f.kind === kind && f.leg === picked)} onClick={() => inject(kind)}>
                {name}
              </button>
            ))}
          </div>
          <p class="hint">
            {mode === "together"
              ? `The agent hands every bill back if one is still missing on day ${LONG_STOP}. ${worst}`
              : worst}
          </p>
        </div>
      </section>
      <Journal market={market} run={run} day={day} />
    </>
  );
}
