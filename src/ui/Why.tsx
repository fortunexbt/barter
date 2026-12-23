import { useMemo, useState } from "preact/hooks";
import { regret } from "../engine/hold";
import type { Market } from "../engine/market";
import { monthName, usdPerTonne } from "../engine/prices";
import { standsAt, type RingView } from "../app/solve";
import { capital, cargo, cargoName, count, millions, percent, portName } from "./words";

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

/** The chosen ring, delivery by delivery, and every past month replayed over it. */
export function Why({ market, view, after, count: total, penalty, onNext }: Props) {
  const { ring, history } = view;
  const [pointed, setPointed] = useState<number | null>(null);

  // For each past month, whoever has most reason to walk.
  const past = useMemo(
    () =>
      Array.from({ length: history.tried }, (_, start) => {
        let worst = { trader: -1, giver: -1, short: penalty };
        ring.forEach((trader, i) => {
          const giver = ring[(i + ring.length - 1) % ring.length];
          const step = (id: number) => 1 + change(market.book[id].holds, start, start + 1);
          const short = regret(market, giver, trader, step(giver), step(trader));
          if (short > worst.short) worst = { trader, giver, short };
        });
        return worst.trader < 0 ? null : worst;
      }),
    [market, ring, history.tried, penalty],
  );
  const years = Math.ceil(past.length / 12);
  const stands = standsAt(view, after);
  const walks = history.tried - history.held;

  const story = (start: number) => {
    const walker = past[start];
    const when = `${monthName(start)} to ${monthName(start + 1)}`;
    if (!walker) return `${when}: everyone stays.`;
    const out = market.book[walker.trader];
    const coming = market.book[walker.giver];
    return `${when}: ${portName(out)} walks. Its ${cargoName(out.holds)} ${moved(change(out.holds, start, start + 1))} while the ${cargoName(coming.holds)} coming to it ${moved(change(coming.holds, start, start + 1))}.`;
  };

  let real: string;
  if (view.snaps && !stands) {
    const { trader, after: when } = view.snaps;
    const giver = ring[(ring.indexOf(trader) + ring.length - 1) % ring.length];
    const [own, coming] = [market.book[trader].holds, market.book[giver].holds];
    const { month } = market.terms;
    real = `What happened next: by ${monthName(month + when)}, ${cargoName(own)} ${moved(change(own, month, month + when))} and ${cargoName(coming)} ${moved(change(coming, month, month + when))}, so ${portName(market.book[trader])} walked.`;
  } else real = after === 0 ? "" : `What happened next: ${after === 1 ? "a month" : `${after} months`} on, everyone in it still gains by keeping their word.`;

  return (
    <section class="why" id="why" aria-labelledby="why-title">
      <div class="deal">
        <h2 id="why-title">The yellow ring</h2>
        <ol>
          {ring.map((from, i) => {
            const to = ring[(i + 1) % ring.length];
            const offer = market.offers[from][to];
            if (!offer) return null;
            const gone = !stands && view.snaps?.trader === from;
            return (
              <li key={from} class={gone ? "gone" : ""}>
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
          {walks === 0
            ? `It would have held in all ${history.tried} past months`
            : `It would have held in ${history.held} of ${history.tried} past months`}
        </h2>
        <p>
          Every square is a real month of prices before {monthName(market.terms.month)}, replayed over these exact cargoes. An
          open square is a month when somebody here would have walked. That share is what the ring is judged on.
        </p>
        <div class="grid" style={{ "--years": years }} onPointerLeave={() => setPointed(null)}>
          {past.map((walker, start) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: squares are months in order
              key={start}
              type="button"
              tabIndex={start === (pointed ?? 0) ? 0 : -1}
              class={walker ? "broke" : ""}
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
        <p class="tell" aria-live="polite">{pointed === null ? real || capital("point at a square to see who walks and why.") : story(pointed)}</p>
      </div>
    </section>
  );
}
