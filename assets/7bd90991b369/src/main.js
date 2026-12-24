                                             
import { barter } from "./ui/app.js";

// The opening view is already printed. This replaces it with the same view, alive.
const [printed, backtest] = [document.querySelector("#opening"), document.querySelector("#backtest")];
if (printed && backtest) barter(JSON.parse(printed.textContent)          , backtest).start();
