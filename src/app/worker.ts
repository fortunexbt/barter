import { solve } from "./solve.ts";
import type { Setup } from "./state.ts";

addEventListener("message", (event: MessageEvent<Setup>) => postMessage(solve(event.data)));
