import { renderToString } from "preact-render-to-string";
import { solve } from "./app/solve";
import { opening } from "./app/state";
import { App } from "./ui/App";

/** The opening view as HTML, with the solved rings the page needs to pick up from there. */
export function render(): { html: string; opening: string } {
  const first = solve(opening);
  return { html: renderToString(<App first={first} live={false} />), opening: JSON.stringify(first) };
}
