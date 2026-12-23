import { useMemo, useState } from "preact/hooks";
import { chain, journalTexts, verify, type Entry } from "../engine/journal";
import type { Market } from "../engine/market";
import type { Settlement } from "../engine/settle";
import { plural } from "./words";

const reasons = {
  hash: "its hash no longer matches its words",
  order: "its number is out of order",
  move: "the rules do not allow that move",
} as const;

/** The run as a hash chain anyone can edit and check. */
export function Journal({ market, run, day }: { market: Market; run: Settlement; day: number }) {
  const honest = useMemo(() => {
    const all = chain(journalTexts(market, run));
    return all.slice(0, 1 + run.moves.filter((move) => move.day <= day).length);
  }, [market, run, day]);
  const [forged, setForged] = useState<{ base: readonly Entry[]; entries: readonly Entry[] } | null>(null);
  const entries = forged && forged.base === honest ? forged.entries : honest;
  const verdict = verify(entries);
  const head = entries[entries.length - 1].head;
  const agreed = honest[honest.length - 1].head;
  const put = (next: readonly Entry[]) => setForged({ base: honest, entries: next });
  const edit = (at: number, text: string) => put(entries.map((entry, i) => (i === at ? { ...entry, text } : entry)));

  const tamper = () => {
    const at = Math.min(entries.length - 1, 2);
    edit(at, entries[at].text.replace(/day \d+/, "day 1"));
  };

  let result: string;
  if (!verdict.ok) result = `Entry ${verdict.at} breaks the chain: ${reasons[verdict.reason]}.`;
  else if (head !== agreed) result = "The chain adds up again, but it ends on a different hash from the one every trader wrote down.";
  else result = `${plural(entries.length, "entry", "entries")}, checked here just now. The chain is whole.`;

  return (
    <section class="journal" id="journal" aria-labelledby="journal-title">
      <div class="intro">
        <h2 id="journal-title">The journal of this run</h2>
        <p>
          Every line is sealed with the SHA-256 of the line before it. Click a line and change anything, a tonnage or a date, and see
          where the chain breaks.
        </p>
        <p class={verdict.ok && head === agreed ? "verdict" : "verdict bad"} aria-live="polite">{result}</p>
        <div class="acts">
          {entries === honest ? (
            <button type="button" class="go" disabled={entries.length < 3} onClick={tamper}>
              Backdate an entry
            </button>
          ) : (
            <>
              {!verdict.ok && (
                <button type="button" class="go" onClick={() => put(chain(entries.map(({ text }) => text)))}>
                  Reseal every line after it
                </button>
              )}
              <button type="button" class="plain" onClick={() => setForged(null)}>
                Put it back
              </button>
            </>
          )}
        </div>
      </div>
      <ol start={0}>
        {entries.map((entry, at) => (
          <li key={honest[at].head} class={!verdict.ok && at >= verdict.at ? "bad" : entry.head !== honest[at].head ? "new" : ""}>
            <textarea rows={1} spellcheck={false} aria-label={`Entry ${at}`} value={entry.text} onInput={(event) => edit(at, event.currentTarget.value)} />
            <code>{entry.head.slice(0, 16)}</code>
          </li>
        ))}
      </ol>
    </section>
  );
}
