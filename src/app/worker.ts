import { solve } from "./solve";
import type { Setup } from "./state";

addEventListener("message", (event: MessageEvent<Setup>) => postMessage(solve(event.data)));
