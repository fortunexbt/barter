import { priceSource } from "../engine/prices";
import { commodities } from "../engine/commodities";

export function Notes({ proved, size }: { proved: boolean; size: number }) {
  return (
    <section class="notes" id="notes" aria-labelledby="notes-title">
      <h2 id="notes-title">What is real here</h2>
      <div>
        <p>
          <b>The prices are real.</b> {commodities.length} monthly series from the{" "}
          <a href={priceSource.page}>World Bank Pink Sheet</a>, January 2003 to November 2026, used under{" "}
          <a href={priceSource.licenceUrl}>CC BY 4.0</a>. They are benchmark averages, not quotes for a cargo in a port. Conversions to
          dollars per tonne are mine.
        </p>
        <p>
          <b>The traders are invented.</b> All {size} of them, with their cargoes and wishes. No real money or goods move. Freight rates, quality discounts,
          loading times and sea lanes are my own round figures.
        </p>
        <p>
          <b>The matching is exact.</b> Every possible ring up to your limit is listed, and the best set that uses no trader twice is
          found by branch and bound. {proved ? "The answer on screen is proved to be the best there is." : "This book is hard: the search stopped at its limit, so a slightly better answer may exist."}
        </p>
        <p>
          <b>Gold, silver and platinum are left out.</b> Swapping for gold is close enough to selling that it would defeat the point.
        </p>
        <p>
          <b>The map is a Spilhaus projection.</b> It cuts the world along the land so the sea stays in one piece. The Panama Canal
          lies on the cut, so ropes through it leave one edge and return at the other. Coastline from Natural Earth, public domain.
        </p>
        <p>
          <b>The journal can't vouch for what it says.</b> The hash chain shows whether a line changed after it was sealed. Somebody who
          lies before sealing gets away with it. The page never contacts another server.
        </p>
      </div>
    </section>
  );
}
