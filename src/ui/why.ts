import { bondFor, PriceMoves, regret } from "../engine/hold.ts";
import type { Market } from "../engine/market.ts";
import { lastMonth, monthName, usdPerTonne } from "../engine/prices.ts";
import type { RingView } from "../app/solve.ts";
import { arrange, button, el, remember, rows, say, set, soon } from "./dom.ts";
import { cargo, cargoName, count, millions, percent, portName } from "./words.ts";

const change = (id: string, from: number, to: number) => usdPerTonne(id, to) / usdPerTonne(id, from) - 1;
const moved = (share: number) => (Math.abs(share) < 0.005 ? "stayed put" : `${share > 0 ? "rose" : "fell"} ${percent(Math.abs(share))}`);

interface Shown {
  market: Market;
  view: RingView;
  after: number;
  /** How many rings there are to look at. */
  total: number;
  penalty: number;
}

const CONFIDENCE = 0.95;
const MOST_BOND = 0.4;

interface Walker {
  trader: number;
  giver: number;
  short: number;
}

/** Whoever has most reason to walk when prices go from one month to another. */
function unhappiest(market: Market, { ring }: RingView, from: number, to: number): Walker {
  let worst: Walker = { trader: -1, giver: -1, short: Number.NEGATIVE_INFINITY };
  ring.forEach((trader, i) => {
    const giver = ring[(i + ring.length - 1) % ring.length];
    const step = (id: number) => 1 + change(market.book[id].holds, from, to);
    const short = regret(market, giver, trader, step(giver), step(trader));
    if (short > worst.short) worst = { trader, giver, short };
  });
  return worst;
}

/** The chosen ring, delivery by delivery, and every past month replayed over it. */
export function why(onNext: () => void) {
  let now: Shown;
  let pointed: number | null = null;
  let bond = 0;
  const pasts = remember<Walker[]>();
  const needs = remember<number | null>();
  const point = (start: number | null) => {
    pointed = start;
    refresh();
  };
  const stake = (share: number) => {
    bond = share;
    refresh();
  };

  const deal = el("ol");
  const next = button({ class: "plain" }, onNext, "Show the next ring");
  const dealt = el("div", { class: "deal" });
  const title = el("h2", { id: "why-title" }, "The yellow ring");
  const [held, before, deposit] = [el("h2"), el("p"), el("b")];
  const input = el("input", { id: "bond", type: "range", min: 0, max: MOST_BOND, step: 0.005 });
  input.addEventListener("input", () => stake(Number(input.value)));
  const mark = el("i");
  const track = el("div", { class: "bond-track" });
  let enough = 0;
  const hold = button({ class: "go" }, () => stake(Math.min(MOST_BOND, enough)));
  const label = el("label", { for: "bond" }, "Deposit ", deposit, " of each cargo");
  const bonding = el("div", { class: "bond" });
  const grid = el("div", { class: "grid" });
  grid.addEventListener("pointerleave", () => point(null));
  const squares = rows((_: Walker, start) => {
    const node = button({}, () => {});
    node.addEventListener("pointerenter", () => point(start));
    node.addEventListener("focus", () => point(start));
    node.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 12, ArrowLeft: -12, ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (step === undefined) return;
      event.preventDefault();
      (grid.children[Math.max(0, Math.min(grid.children.length - 1, start + step))] as HTMLElement).focus();
    });
    return { node };
  });
  const until = el("span");
  const tell = el("p", { class: "tell", "aria-live": "polite" });

  const show = () => {
    const { market, view, after, total, penalty } = now;
    const { ring, history } = view;
    const { month } = market.terms;
    const { book } = market;
    const past = pasts([market, ring, history.tried], () => Array.from({ length: history.tried }, (_, start) => unhappiest(market, view, start, start + 1)));
    const needed = needs([market, ring, month], () => bondFor(market, ring, new PriceMoves(month, 1), CONFIDENCE));
    if (pointed !== null && pointed >= past.length) pointed = null;

    const reason = ({ trader, giver }: Walker, from: number, to: number) => {
      const [own, coming] = [book[trader].holds, book[giver].holds];
      return `${portName(book[trader])}${book[trader].you ? "," : ""} gave ${cargoName(own)}, which ${moved(change(own, from, to))}, for ${cargoName(coming)}, which ${moved(change(coming, from, to))}`;
    };
    const story = (start: number) => {
      const when = monthName(start + 1);
      return past[start].short <= bond ? `${when}: everyone stays.` : `${when}: somebody walks. ${reason(past[start], start, start + 1)}.`;
    };
    let real = "";
    if (after > 0 && month + after <= lastMonth) {
      const walker = unhappiest(market, view, month, month + after);
      const when = monthName(month + after);
      real =
        walker.short <= bond
          ? `${bond > penalty ? `With a ${percent(bond, 1)} deposit, at` : "At"} ${when} prices everyone still keeps their word.`
          : `What really happened: by ${when} somebody walks. ${reason(walker, month, month + after)}.`;
    }
    const gone = view.snaps && view.snaps.after <= after && view.snaps.regret > bond ? view.snaps.trader : -1;

    say(deal,
      ...ring.map((from, i) => {
        const to = ring[(i + 1) % ring.length];
        const offer = market.offers[from][to];
        const { you } = book[to];
        return (
          offer &&
          el("li", { class: gone === from && "gone" },
            el("b", {}, portName(book[from])),
            ` gives ${cargo(book[from])} to ${you ? "you" : portName(book[to])}.`,
            el("span", {}, `${count(offer.passage.nm)} nautical miles. ${millions(offer.landed)} lands, against ${millions(market.given[to])} that ${you ? "you give" : `${portName(book[to])} gives`}.`),
          )
        );
      }),
    );
    arrange(dealt, [title, deal, total > 1 && next]);
    say(held, `Held in ${past.filter(({ short }) => short <= bond).length} of ${history.tried} past months`);
    say(before, `Each square is one real month of prices before ${monthName(month)}, replayed over these exact cargoes. An open square is a month when somebody here would have walked. A deposit they would lose keeps them in.`);
    say(deposit, percent(bond, 1));
    input.value = String(bond);
    set(input, { "aria-valuetext": percent(bond, 1) });
    if (needed !== null) {
      enough = Math.ceil(needed * 200) / 200;
      set(mark, { style: `left:${(100 * needed) / MOST_BOND}%` });
      say(hold, `Hold 95% of months: ${percent(enough, 1)}`);
    }
    arrange(track, [input, needed !== null && needed <= MOST_BOND && mark]);
    arrange(bonding, [label, track, needed !== null && hold]);
    set(grid, { style: `--years:${Math.ceil(past.length / 12)}` });
    const months = squares(past, ({ node }, { short }, start) => set(node, { tabindex: start === (pointed ?? 0) ? 0 : -1, class: short > bond && "broke", "aria-label": story(start) }));
    arrange(grid, months);
    say(until, monthName(history.tried - 1).split(" ")[1]);
    say(tell, pointed === null ? real || "Point at a square to see who walks and why." : story(pointed));
  };
  const refresh = soon(show);

  return {
    node: el("section", { class: "why", id: "why", "aria-labelledby": "why-title" }, dealt, el("div", { class: "replay" }, held, before, bonding, grid, el("div", { class: "span" }, el("span", {}, "2003"), until), tell)),
    update(next: Shown) {
      if (next.view !== now?.view || next.penalty !== now.penalty) bond = next.penalty;
      now = next;
      show();
    },
  };
}
