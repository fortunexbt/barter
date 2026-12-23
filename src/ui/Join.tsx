import { useState } from "preact/hooks";
import type { Visitor } from "../engine/book";
import { commodities } from "../engine/commodities";
import type { Market } from "../engine/market";
import { ports } from "../engine/ports";
import type { RingView } from "../app/solve";
import type { Rule, Setup } from "../app/state";
import { capital, cargo, cargoName, list, plural, portName } from "./words";

const goods = [...commodities].sort((a, b) => a.name.localeCompare(b.name));
const harbours = [...ports].sort((a, b) => a.name.localeCompare(b.name));

interface Props {
  market: Market;
  setup: Setup;
  solvedVisitor: Visitor | null;
  views: { readonly [key in Rule]: readonly RingView[] };
  rule: Rule;
  onJoin: (visitor: Visitor | null) => void;
}

/** Says what happened to the visitor's cargo, or exactly why nothing did. */
function verdict(market: Market, views: readonly RingView[]): string {
  const you = market.book.length - 1;
  const view = views.find((entry) => entry.ring.includes(you));
  const coming = market.offers.map((row) => row[you]).filter((offer) => offer !== null);
  const takers = market.offers[you].filter((offer) => offer !== null);
  const direct = coming.filter((offer) => market.offers[you][offer.from]);
  const pairs = direct.length === 0 ? "Nobody here wants a straight swap with you" : `${plural(direct.length, "trader")} would swap with you directly`;
  if (view) {
    const at = view.ring.indexOf(you);
    const giver = market.book[view.ring[(at + view.ring.length - 1) % view.ring.length]];
    const taker = market.book[view.ring[(at + 1) % view.ring.length]];
    return `${pairs}. A ring of ${view.ring.length} clears you: ${portName(giver)} sends you ${cargo(giver)} and yours goes to ${portName(taker)}. It held in ${view.history.held} of ${view.history.tried} past months.`;
  }
  if (takers.length === 0) return `You are not in a ring. Nobody here would take your ${cargoName(market.book[you].holds)} at these terms once freight is paid.`;
  if (coming.length === 0) return "You are not in a ring. Nobody here has what you want at a price that covers the freight.";
  return `You are not in a ring. ${plural(coming.length, "trader")} could supply you and ${plural(takers.length, "trader")} would take your cargo, but no chosen ring joins the two ends.`;
}

export function Join({ market, setup, solvedVisitor, views, rule, onJoin }: Props) {
  const [form, setForm] = useState<Visitor>(setup.visitor ?? { port: "santos", holds: "sugar", wants: ["urea", "potash"] });
  const set = (next: Partial<Visitor>) => {
    const merged = { ...form, ...next };
    setForm(merged);
    if (setup.visitor) onJoin(merged);
  };
  const choice = (label: string, value: string, options: readonly { id: string; name: string }[], onPick: (id: string) => void) => (
    <select aria-label={label} value={value} onChange={(event) => onPick(event.currentTarget.value)}>
      {options.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );
  const others = goods.filter(({ id }) => id !== form.holds);
  const joined = solvedVisitor !== null && market.book.at(-1)?.you;
  return (
    <section class="join" id="join" aria-labelledby="join-title">
      <h2 id="join-title">Put your own cargo in</h2>
      <p class="sentence">
        I have $5M of {choice("Cargo you have", form.holds, goods, (holds) => set({ holds, wants: form.wants.map((want) => (want === holds ? (holds === "urea" ? "copper" : "urea") : want)) }))} in{" "}
        {choice("Port", form.port, harbours, (port) => set({ port }))} and I would take {choice("First choice", form.wants[0], others, (id) => set({ wants: [id, form.wants[1]] }))}, or failing that{" "}
        {choice("Second choice", form.wants[1], others, (id) => set({ wants: [form.wants[0], id] }))}.
      </p>
      {joined ? (
        <div class="result">
          <p aria-live="polite">{verdict(market, views[rule])}</p>
          <button type="button" class="plain" onClick={() => onJoin(null)}>
            Take my cargo out
          </button>
        </div>
      ) : (
        <div class="result">
          <p>{capital(`you would be trader ${market.book.length + 1}. ${list(["Every ring is worked out again with you in it", "you may land in one"], "and")}.`)}</p>
          <button type="button" class="go" onClick={() => onJoin(form)}>
            Join the traders
          </button>
        </div>
      )}
    </section>
  );
}
