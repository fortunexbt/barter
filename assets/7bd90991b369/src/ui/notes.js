import { commodities } from "../engine/commodities.js";
import { priceSource } from "../engine/prices.js";
import {             el } from "./dom.js";

export function notes() {
  const note = (title        , ...children         ) => el("p", {}, el("b", {}, title), ...children);
  const traders = document.createTextNode("");
  const matching = document.createTextNode("");
  return {
    node: el("section", { class: "notes", id: "notes", "aria-labelledby": "notes-title" },
      el("h2", { id: "notes-title" }, "What is real here"),
      el("div", {},
        note("The prices are real.",
          ` ${commodities.length} monthly series from the `, el("a", { href: priceSource.page }, "World Bank Pink Sheet"),
          ", January 2003 to November 2026, used under ", el("a", { href: priceSource.licenceUrl }, "CC BY 4.0"),
          ". They are benchmark averages, not quotes for a cargo in a port. Conversions to dollars per tonne are mine.",
        ),
        note("The traders are invented.", traders),
        note("The matching is exact.", matching),
        note("Gold, silver and platinum are left out.", " Swapping for gold is close enough to selling that it would defeat the point."),
        note("The map is a Spilhaus projection.", " It cuts the world along the land so the sea stays in one piece. The Panama Canal lies on the cut, so ropes through it leave one edge and return at the other. Coastline from Natural Earth, public domain."),
        note("The journal can't vouch for what it says.", " The hash chain shows whether a line changed after it was sealed. Somebody who lies before sealing gets away with it. The page never contacts another server."),
      ),
    ),
    update(proved         , size        ) {
      traders.data = ` All ${size} of them, with their cargoes and wishes. No real money or goods move. Freight rates, quality discounts, loading times and sea lanes are my own round figures.`;
      matching.data = ` Every possible ring up to your limit is listed, and the best set that uses no trader twice is found by branch and bound. ${proved ? "The answer on screen is proved to be the best there is." : "This book is hard: the search stopped at its limit, so a slightly better answer may exist."}`;
    },
  };
}
