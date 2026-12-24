import type { Visitor } from "../engine/book.ts";
import { commodities } from "../engine/commodities.ts";
import type { Market } from "../engine/market.ts";
import { ports } from "../engine/ports.ts";
import type { RingView } from "../app/solve.ts";
import type { Setup } from "../app/state.ts";
import { button, el, say, set, soon } from "./dom.ts";
import { cargo, cargoName, plural, portName } from "./words.ts";

const goods = [...commodities].sort((a, b) => a.name.localeCompare(b.name));
const harbours = [...ports].sort((a, b) => a.name.localeCompare(b.name));
type Option = { id: string; name: string };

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

function choice(label: string, onPick: (id: string) => void) {
  const node = el("select", { "aria-label": label });
  node.addEventListener("change", () => onPick(node.value));
  return {
    node,
    update(value: string, options: readonly Option[]) {
      say(node, ...options.map(({ id, name }) => el("option", { value: id }, name)));
      node.value = value;
    },
  };
}

export function join(onJoin: (visitor: Visitor | null) => void) {
  let form: Visitor = { port: "santos", holds: "sugar", wants: ["urea", "potash"] };
  let now: { market: Market; setup: Setup; solvedVisitor: Visitor | null; views: readonly RingView[] };
  const pick = (next: Partial<Visitor>) => {
    form = { ...form, ...next };
    if (now.setup.visitor) onJoin(form);
    refresh();
  };
  const holds = choice("Cargo you have", (id) => pick({ holds: id, wants: form.wants.map((want) => (want === id ? (id === "urea" ? "copper" : "urea") : want)) }));
  const port = choice("Port", (id) => pick({ port: id }));
  const first = choice("First choice", (id) => pick({ wants: [id, form.wants[1]] }));
  const second = choice("Second choice", (id) => pick({ wants: [form.wants[0], id] }));
  let joined = false;
  const result = el("p");
  const act = button({}, () => onJoin(joined ? null : form));

  const show = () => {
    const { market, solvedVisitor, views } = now;
    const others = goods.filter(({ id }) => id !== form.holds);
    holds.update(form.holds, goods);
    port.update(form.port, harbours);
    first.update(form.wants[0], others);
    second.update(form.wants[1], others);
    joined = solvedVisitor !== null && Boolean(market.book.at(-1)?.you);
    set(result, { "aria-live": joined && "polite" });
    say(result, joined ? verdict(market, views) : `You would be trader ${market.book.length + 1}. The rings are worked out again with your cargo in the book.`);
    set(act, { class: joined ? "plain" : "go" });
    say(act, joined ? "Take my cargo out" : "Join the traders");
  };
  const refresh = soon(show);

  return {
    node: el("section", { class: "join", id: "join", "aria-labelledby": "join-title" },
      el("h2", { id: "join-title" }, "Put your own cargo in"),
      el("p", { class: "sentence" }, "I have $5M of ", holds.node, " in ", port.node, " and I would take ", first.node, ", or failing that ", second.node, "."),
      el("div", { class: "result" }, result, act),
    ),
    update(next: typeof now) {
      now = next;
      show();
    },
  };
}
