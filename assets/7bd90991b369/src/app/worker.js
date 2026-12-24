import { solve } from "./solve.js";
                                        

addEventListener("message", (event                     ) => postMessage(solve(event.data)));
