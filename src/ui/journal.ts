import { chain, journalTexts, verify, type Entry } from "../engine/journal.ts";
import type { Market } from "../engine/market.ts";
import type { Settlement } from "../engine/settle.ts";
import { arrange, button, el, remember, rows, say, set, soon } from "./dom.ts";
import { plural } from "./words.ts";

const reasons = {
  hash: "its hash no longer matches its words",
  order: "its number is out of order",
  move: "the rules do not allow that move",
} as const;

/** The run as a hash chain anyone can edit and check. */
export function journal() {
  let honest: readonly Entry[] = [];
  let entries = honest;
  const sealed = remember<readonly Entry[]>();
  const put = (next: readonly Entry[]) => {
    entries = next;
    refresh();
  };
  const edit = (at: number, text: string) => put(entries.map((entry, i) => (i === at ? { ...entry, text } : entry)));

  const result = el("p", { "aria-live": "polite" });
  const acts = el("div", { class: "acts" });
  const tamper = button({ class: "go" }, () => {
    const at = Math.min(entries.length - 1, 2);
    edit(at, entries[at].text.replace(/day \d+/, "day 1"));
  }, "Backdate an entry");
  const reseal = button({ class: "go" }, () => put(chain(entries.map(({ text }) => text))), "Reseal every line after it");
  const back = button({ class: "plain" }, () => put(honest), "Put it back");
  const list = el("ol", { start: 0 });
  const lines = rows((_: Entry, at) => {
    const text = el("textarea", { rows: 1, spellcheck: "false", "aria-label": `Entry ${at}` });
    text.addEventListener("input", () => edit(at, text.value));
    const code = el("code");
    return { node: el("li", {}, text, code), text, code };
  }, (_, at) => honest[at].head);

  const show = () => {
    const verdict = verify(entries);
    const { head } = entries[entries.length - 1];
    const agreed = honest[honest.length - 1].head;
    set(result, { class: verdict.ok && head === agreed ? "verdict" : "verdict bad" });
    if (!verdict.ok) say(result, `Entry ${verdict.at} breaks the chain: ${reasons[verdict.reason]}.`);
    else if (head !== agreed) say(result, "The chain adds up again, but it ends on a different hash from the one every trader wrote down.");
    else say(result, `${plural(entries.length, "entry", "entries")}, checked here just now. The chain is whole.`);
    set(tamper, { disabled: entries.length < 3 });
    arrange(acts, entries === honest ? [tamper] : [!verdict.ok && reseal, back]);
    const written = lines(entries, ({ node, text, code }, entry, at) => {
      set(node, { class: !verdict.ok && at >= verdict.at ? "bad" : entry.head !== honest[at].head && "new" });
      if (text.value !== entry.text) text.value = entry.text;
      say(code, entry.head.slice(0, 16));
    });
    arrange(list, written);
  };
  const refresh = soon(show);

  return {
    node: el("section", { class: "journal", id: "journal", "aria-labelledby": "journal-title" },
      el("div", { class: "intro" },
        el("h2", { id: "journal-title" }, "The journal of this run"),
        el("p", {}, "Every line is sealed with the SHA-256 of the line before it. Click a line and change anything, a tonnage or a date, and see where the chain breaks."),
        result,
        acts,
      ),
      list,
    ),
    /** Another run, or another day of it, drops whatever was forged. */
    update(market: Market, run: Settlement, day: number) {
      const next = sealed([market, run, day], () => chain(journalTexts(market, run)).slice(0, 1 + run.moves.filter((move) => move.day <= day).length));
      if (next !== honest) entries = honest = next;
      show();
    },
  };
}
