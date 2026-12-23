import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { gateIds, gates, type GateId } from "../engine/lanes";
import { lastMonth, monthName } from "../engine/prices";
import { inspect, marketFor, standsAt, walkRule, type Picks, type Solved } from "../app/solve";
import { capChoices, fromHash, opening, penaltyChoices, rules, toHash, toleranceChoices, type Rule, type Setup } from "../app/state";
import { Backtest } from "./Backtest";
import { Join } from "./Join";
import { Months } from "./Months";
import { Notes } from "./Notes";
import { Sea } from "./Sea";
import { Settle } from "./Settle";
import { Why } from "./Why";
import { millions, percent, plural } from "./words";

const ruleNames: { readonly [key in Rule]: string } = {
  hold: "Rings that should hold",
  most: "Rings worth the most",
  choice: "Everyone's first choice",
};

function useSolver(first: { setup: Setup; solved: Solved }) {
  const [state, setState] = useState(first);
  const worker = useRef<Worker | null>(null);
  const ticket = useRef(0);
  const waiting = useRef(new Map<number, Setup>());
  const [asked, setAsked] = useState(first.setup);

  const ask = useCallback((setup: Setup) => {
    setAsked(setup);
    if (!worker.current) {
      worker.current = new Worker(new URL("../app/worker.ts", import.meta.url), { type: "module" });
      worker.current.onmessage = ({ data }: MessageEvent<{ id: number; solved: Solved }>) => {
        const solvedSetup = waiting.current.get(data.id);
        waiting.current.delete(data.id);
        if (solvedSetup && data.id === ticket.current) setState({ setup: solvedSetup, solved: data.solved });
      };
    }
    ticket.current += 1;
    waiting.current.set(ticket.current, setup);
    worker.current.postMessage({ id: ticket.current, setup });
  }, []);
  return { ...state, asked, ask, busy: asked !== state.setup };
}

function RingMarks({ marks }: { marks: readonly boolean[] }) {
  return (
    <span class="rings" aria-hidden="true">
      {marks.map((stands, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the marks have no identity beyond their place
        <i key={i} class={stands ? "" : "parted"} />
      ))}
    </span>
  );
}

export function App({ first, live }: { first: { picks: Picks; proved: boolean }; live: boolean }) {
  const { setup, solved, asked, ask, busy } = useSolver({ setup: opening, solved: first });
  const [rule, setRule] = useState<Rule>("hold");
  const [after, setAfter] = useState(1);
  const [chosen, setChosen] = useState<string | null>(null);
  const [still, setStill] = useState(false);

  // The page is printed one month on. When it wakes up, go back to the handshake and let the month pass once.
  useEffect(() => {
    if (!live) return;
    const quiet = matchMedia("(prefers-reduced-motion: reduce)");
    setStill(quiet.matches);
    const change = () => setStill(quiet.matches);
    quiet.addEventListener("change", change);
    let timer = 0;
    if (location.hash.length > 1) {
      const link = fromHash(location.hash);
      setRule(link.rule);
      ask(link.setup);
    } else if (!quiet.matches) {
      setAfter(0);
      timer = window.setTimeout(() => setAfter((now) => Math.max(now, 1)), 3600);
    }
    return () => {
      clearTimeout(timer);
      quiet.removeEventListener("change", change);
    };
  }, [live, ask]);

  const market = useMemo(() => marketFor(setup), [setup]);
  const views = useMemo(() => inspect(market, solved.picks, walkRule(setup)), [market, solved, setup]);
  const shown = views[rule];
  const yours = setup.visitor ? shown.find((view) => view.ring.includes(market.book.length - 1)) : undefined;
  const selected = shown.find((view) => view.key === chosen) ?? yours ?? shown[0];
  const furthest = Math.min(12, lastMonth - setup.month);
  const now = Math.min(after, furthest);

  const change = (next: Partial<Setup>, keep = after) => {
    const merged = { ...asked, ...next };
    setAfter(Math.min(keep, lastMonth - merged.month));
    ask(merged);
    history.replaceState(null, "", `#${toHash(merged, rule)}`);
  };
  const choose = (next: Rule) => {
    setRule(next);
    history.replaceState(null, "", `#${toHash(asked, next)}`);
  };
  const toggle = (gate: GateId) =>
    change({ closed: asked.closed.includes(gate) ? asked.closed.filter((g) => g !== gate) : gateIds.filter((g) => g === gate || asked.closed.includes(g)) });

  const size = market.book.length;
  return (
    <>
      <header class="top">
        <a class="name" href="#top" onClick={(event) => { event.preventDefault(); scrollTo({ top: 0, behavior: still ? "auto" : "smooth" }); }}>
          Barter
        </a>
        <nav aria-label="Page">
          <a href="#join">Add your cargo</a>
          <a href="#settle">Settle a ring</a>
          <a href="#backtest">Backtest</a>
          <a href="https://github.com/fortunexbt/barter">Source</a>
        </nav>
      </header>
      <main>
        <section class={`hero${busy ? " busy" : ""}`} id="top" aria-labelledby="title">
          <Sea
            market={market}
            views={shown}
            selected={selected}
            after={now}
            closed={setup.closed}
            still={still}
            onSelect={setChosen}
            onGate={toggle}
          />
          <div class="story">
            <h1 id="title">Barter rings that hold when prices move</h1>
            <p class="lead">
              {size} traders each have a cargo and want a different one. Nobody has money. A ring settles it: each gives to the
              next and the last gives to the first. Then prices move before the ships load, and somebody walks.
            </p>
            <fieldset class="rules">
              <legend>{now === 0 ? `Agreed in ${monthName(setup.month)}` : `${plural(now, "month")} later, at ${monthName(setup.month + now)} prices`}</legend>
              {rules.map((key) => {
                const list = views[key];
                const standing = list.filter((view) => standsAt(view, now));
                const agreed = list.reduce((sum, view) => sum + view.value, 0);
                const left = standing.reduce((sum, view) => sum + view.value, 0);
                return (
                  <label key={key} class={key === rule ? "rule on" : "rule"}>
                    <input type="radio" name="rule" checked={key === rule} onChange={() => choose(key)} />
                    <span class="rule-name">{ruleNames[key]}</span>
                    <span class="rule-sum">
                      <b>{millions(now === 0 ? agreed : left)}</b> {now === 0 ? "agreed" : `of ${millions(agreed)} stands`}
                    </span>
                    <RingMarks marks={list.map((view) => standsAt(view, now))} />
                  </label>
                );
              })}
            </fieldset>
            <div class="pass">
              <button type="button" class="go" disabled={now >= furthest} onClick={() => setAfter(now + 1)}>
                Let a month pass
              </button>
              <button type="button" class="plain" disabled={now === 0} onClick={() => setAfter(0)}>
                Back to the handshake
              </button>
            </div>
            {furthest === 0 && <p class="hint">{monthName(lastMonth)} is the last month published, so there is no later price to test these rings with.</p>}
          </div>
        </section>

        <section class="controls" aria-label="Month and terms">
          <Months month={asked.month} rule={rule} onMonth={(month) => change({ month }, Math.max(1, after))} />
          <p class="terms">
            Rings of up to{" "}
            <select aria-label="Longest ring" value={asked.cap} onChange={(e) => change({ cap: Number(e.currentTarget.value) })}>
              {capChoices.map((cap) => <option key={cap} value={cap}>{cap} traders</option>)}
            </select>
            . A trader agrees if what lands is worth no more than{" "}
            <select aria-label="Shortfall a trader accepts" value={asked.tolerance} onChange={(e) => change({ tolerance: Number(e.currentTarget.value) })}>
              {toleranceChoices.map((share) => <option key={share} value={share}>{percent(share)}</option>)}
            </select>{" "}
            less than what it gives, and walks if prices cost it another{" "}
            <select aria-label="Further loss that makes a trader walk" value={asked.penalty} onChange={(e) => change({ penalty: Number(e.currentTarget.value) })}>
              {penaltyChoices.map((share) => <option key={share} value={share}>{percent(share, share === 0.025 ? 1 : 0)}</option>)}
            </select>
            .{" "}
            {asked.closed.length > 0
              ? `Closed: ${asked.closed.map((gate) => gates[gate].name).join(", ")}. `
              : "Tap a yellow gate on the map to close a canal or strait. "}
            <button type="button" class="plain" onClick={() => change({ seed: (asked.seed % 999_999) + 1 })}>
              Deal new traders
            </button>
          </p>
        </section>

        {selected ? <Why market={market} view={selected} after={now} count={shown.length} onNext={() => setChosen(shown[(shown.indexOf(selected) + 1) % shown.length].key)} penalty={setup.penalty} /> : (
          <section class="why"><h2>No ring closes here</h2><p>At these terms nobody can be matched. Accept a bigger shortfall, open the straits or deal new traders.</p></section>
        )}
        <Join market={market} setup={asked} solvedVisitor={setup.visitor} views={views} rule={rule} onJoin={(visitor) => { setChosen(null); change({ visitor }, 0); }} />
        {selected && <Settle key={`${selected.key}@${setup.month}`} market={market} view={selected} still={still} />}
        <Backtest />
        <Notes proved={solved.proved} size={size} />
      </main>
    </>
  );
}
