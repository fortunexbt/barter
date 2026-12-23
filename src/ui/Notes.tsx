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
          <b>The traders are invented.</b> All {size} of them, with their cargoes, wishes, samples and nerves. Nothing here moves money,
          title or goods. Freight rates, quality discounts, loading times and sea lanes are my own round figures.
        </p>
        <p>
          <b>The matching is exact.</b> Every possible ring up to your limit is listed, and the best set that uses no trader twice is
          found by branch and bound. {proved ? "The answer on screen is proved to be the best there is." : "This book is hard: the search stopped at its limit, so a slightly better answer may exist."}
        </p>
        <p>
          <b>Gold, silver and platinum are left out.</b> A swap for gold is a sale.
        </p>
        <p>
          <b>The map is a Spilhaus projection,</b> which cuts the world along the land so the sea stays in one piece. The Panama Canal
          lies on the cut, so ropes through it leave one edge and return at the other. Coastline from Natural Earth, public domain.
        </p>
        <p>
          <b>A hash chain proves order, not honesty.</b> It shows that a line changed after it was sealed. It cannot show that the line
          was true. The page makes no network calls after it loads.
        </p>
      </div>
    </section>
  );
}
