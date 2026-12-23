import { solve } from "./solve";
import type { Setup } from "./state";

addEventListener("message", (event: MessageEvent<{ id: number; setup: Setup }>) => {
  postMessage({ id: event.data.id, solved: solve(event.data.setup) });
});
