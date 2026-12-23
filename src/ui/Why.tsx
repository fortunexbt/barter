import { useEffect, useMemo, useState } from "preact/hooks";
import { bondFor, PriceMoves, regret } from "../engine/hold";
import type { Market } from "../engine/market";
import { lastMonth, monthName, usdPerTonne } from "../engine/prices";
import type { RingView } from "../app/solve";
import { cargo, cargoName, count, millions, percent, portName } from "./words";

const change = (id: string, from: number, to: number) => usdPerTonne(id, to) / usdPerTonne(id, from) - 1;
const moved = (share: number) => (Math.abs(share) < 0.005 ? "stayed put" : `${share > 0 ? "rose" : "fell"} ${percent(Math.abs(share))}`);

interface Props {
  market: Market;
  view: RingView;
  after: number;
  count: number;
  penalty: number;
  onNext: () => void;
}

const CONFIDENCE = 0.95;
const MOST_BOND = 0.4;

interface Walker {
  trader: number;
  giver: number;
  short: number;
}

/** The chosen ring, delivery by delivery, and every past month replayed over it. */
export function Why({ market, view, after, count: total, penalty, onNext }: Props) {
  const { ring, history } = view;
  const { month } = market.terms;
  const [pointed, setPointed] = useState<number | null>(null);
  const [bond, setBond] = useState(penalty);
  useEffect(() => setBond(penalty), [view, penalty]);

  // Whoever has most reason to walk when prices go from one month to another.
  const unhappiest = (from: number, to: number): Walker => {
    let worst: Walker = { trader: -1, giver: -1, short: Number.NEGATIVE_INFINITY };
    ring.forEach((trader, i) => {
      const giver = ring[(i + ring.length - 1) % ring.length];
      const step = (id: number) => 1 + change(market.book[id].holds, from, to);
      const short = regret(market, giver, trader, step(giver), step(trader));
      if (short > worst.short) worst = { trader, giver, short };
    });
    return worst;
  };
  const past = useMemo(
    () => Array.from({ length: history.tried }, (_, start) => unhappiest(start, start + 1)),
    [market, ring, history.tried],
  );
  const needed = useMemo(() => bondFor(market, ring, new PriceMoves(month, 1), CONFIDENCE), [market, ring, month]);
  const years = Math.ceil(past.length / 12);
  const held = past.filter(({ short }) => short <= bond).length;

  const reason = ({ trader, giver }: Walker, from: number, to: number) => {
    const [own, coming] = [market.book[trader].holds, market.book[giver].holds];
    return `${portName(market.book[trader])}${market.book[trader].you ? "," : ""} gave ${cargoName(own)}, which ${moved(change(own, from, to))}, for ${cargoName(coming)}, which ${moved(change(coming, from, to))}`;
  };
  const story = (start: number) => {
    const walker = past[start];
    const when = monthName(start + 1);
    return walker.short <= bond ? `${when}: everyone stays.` : `${when}: somebody walks. ${reason(walker, start, start + 1)}.`;
  };

  const staked = bond > penalty ? `With a ${percent(bond, 1)} deposit, at` : "At";
  let real = "";
  if (after > 0 && month + after <= lastMonth) {
    const walker = unhappiest(month, month + after);
    const when = monthName(month + after);
    real =
      walker.short <= bond
        ? `${staked} ${when} prices everyone still keeps their word.`
        : `What really happened: by ${when} somebody walks. ${reason(walker, month, month + after)}.`;
  }
  const gone = view.snaps && view.snaps.after <= after && view.snaps.regret > bond ? view.snaps.trader : -1;

  return (
    <section class="why" id="why" aria-labelledby="why-title">
      <div class="deal">
        <h2 id="why-title">The yellow ring</h2>
        <ol>
          {ring.map((from, i) => {
            const to = ring[(i + 1) % ring.length];
            const offer = market.offers[from][to];
            if (!offer) return null;
            return (
              <li key={from} class={gone === from ? "gone" : ""}>
                <b>{portName(market.book[from])}</b> gives {cargo(market.book[from])} to {market.book[to].you ? "you" : portName(market.book[to])}.
                <span>
                  {count(offer.passage.nm)} nautical miles. {millions(offer.landed)} lands, against {millions(market.given[to])} that{" "}
                  {market.book[to].you ? "you give" : `${portName(market.book[to])} gives`}.
                </span>
              </li>
            );
          })}
        </ol>
        {total > 1 && (
          <button type="button" class="plain" onClick={onNext}>
            Show the next ring
          </button>
        )}
      </div>
      <div class="replay">
        <h2>
          Held in {held} of {history.tried} past months
        </h2>
        <p>
          Each square is one real month of prices before {monthName(month)}, replayed over these exact cargoes. An open square is a
          month when somebody here would have walked. A deposit they would lose keeps them in.
        </p>
        <div class="bond">
          <label for="bond">
            Deposit <b>{percent(bond, 1)}</b> of each cargo
          </label>
          <div class="bond-track">
            <input id="bond" type="range" min={0} max={MOST_BOND} step={0.005} value={bond} aria-valuetext={percent(bond, 1)} onInput={(event) => setBond(Number(event.currentTarget.value))} />
            {needed !== null && needed <= MOST_BOND && <i style={{ left: `${(100 * needed) / MOST_BOND}%` }} />}
          </div>
          {needed !== null && (
            <button type="button" class="go" onClick={() => setBond(Math.min(MOST_BOND, Math.ceil(needed * 200) / 200))}>
              Hold 95% of months: {percent(Math.ceil(needed * 200) / 200, 1)}
            </button>
          )}
        </div>
        <div class="grid" style={{ "--years": years }} onPointerLeave={() => setPointed(null)}>
          {past.map((walker, start) => (
            <button
              key={start}
              type="button"
              tabIndex={start === (pointed ?? 0) ? 0 : -1}
              class={walker.short > bond ? "broke" : ""}
              aria-label={story(start)}
              onPointerEnter={() => setPointed(start)}
              onFocus={() => setPointed(start)}
              onKeyDown={(event) => {
                const step = { ArrowRight: 12, ArrowLeft: -12, ArrowDown: 1, ArrowUp: -1 }[event.key];
                if (step === undefined) return;
                event.preventDefault();
                const next = Math.max(0, Math.min(past.length - 1, start + step));
                (event.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
              }}
            />
          ))}
        </div>
        <div class="span"><span>2003</span><span>{monthName(history.tried - 1).split(" ")[1]}</span></div>
        <p class="tell" aria-live="polite">{pointed === null ? real || "Point at a square to see who walks and why." : story(pointed)}</p>
      </div>
    </section>
  );
}
