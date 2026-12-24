# Barter

Sixty traders each have a cargo and want a different one. Nobody has money. This finds the rings that clear them, works out how big a deposit each ring needs so that nobody walks when prices move, and tests both against 24 years of real commodity prices.

[![CI](https://github.com/fortunexbt/barter/actions/workflows/ci.yml/badge.svg)](https://github.com/fortunexbt/barter/actions/workflows/ci.yml)

![A map of the world ocean cut into a red steel deck. A yellow rope joins the ports of one trading ring, and dark ropes join seven others](docs/desktop.png)

[Open it](https://fortunexbt.github.io/barter/). It runs in the browser without a sign-in.

**Zero dependencies.** The page is plain TypeScript on the browser's own features: no framework, no third-party packages, nothing loaded from another server. Node builds it on its own. TypeScript and Biome check the code, and nothing of theirs ships.

## What it does

In a ring each trader gives to the next and the last gives to the first. Rings clear far more than straight swaps, because two traders who want exactly what the other has are rare. They also break more easily. Prices move between the handshake and the day the ships are loaded, and one trader who would rather keep its cargo stops the whole ring.

The barter matching I've found either ignores that or takes the failure rate as given. This one replays every past month of World Bank prices over the exact cargoes in a ring and counts the months in which somebody would have walked. From that count it gets a deposit and a choice.

The deposit is the share of its cargo each trader would have to stake for the ring to have held in 95% of past months. The choice is which rings to agree at all, picked by what they're likely to deliver.

You can pick any month since 2008, let the next months happen and watch the ropes part. You can also close Suez, add your own cargo, settle a ring bill by bill, make someone fail and edit the journal to break its hash chain.

## Does it work?

`npm run study` invents four books for every month from January 2008 to October 2026, clears each one with only the prices published by then, and checks the next month's real prices. The prices and this run are renewed each month by [a scheduled job](.github/workflows/prices.yml), and the page always shows the newest. These are the numbers of December 2026, from [`data/study.json`](data/study.json): 904 books, with rings of up to five and a 10% tolerance.

| Deposit | Rings that held, of 5,256 |
| --- | --- |
| None | 26.7% |
| Sized by replay to hold 95% (average 15.9% of the cargo) | **94.8%** |
| The same 15.9% from everybody | 94.4% |

The replay lands on its target without seeing the future. Sizing each ring separately adds little once you know the right average. In 2008 the deposits held only 78.8% of rings, because the history they had learned from starts in 2003.

The second test has no deposit. Walking costs a flat 5%.

| How rings are picked | Agreed per book | Still standing a month later | Rings broken |
| --- | --- | --- | --- |
| Replay, value times the share of months held | $92.6M | **$61.0M** | 31.6% |
| Same failure rate for every trader | $95.4M | $59.9M | 34.1% |
| Most valuable | $96.1M | $58.5M | 36.1% |
| Rings of three at most | $69.4M | $49.6M | 27.8% |
| Top trading cycles | $78.6M | $48.3M | 33.2% |

Picking by replay delivered 4.4% more than picking the most valuable rings (95% interval 3.0% to 5.6%, resampling whole years) and 1.9% more than a flat failure rate (0.8% to 3.1%). It delivered less in 327 books, more in 280 and the same in 297. It came out ahead because it won by more than it lost.

The settings were fixed before the first run. `data/study.json` also has five other combinations of penalty and waiting time. The gain grows when traders walk easily and disappears when it takes a 10% loss to move them.

## How it works

| Part | Method | Checked by |
| --- | --- | --- |
| [`clear.ts`](src/engine/clear.ts) | Lists every ring up to the limit, solves the packing relaxation with a small revised simplex, then branch and bound. Unlimited rings use the Hungarian method. Top trading cycles for comparison. | Brute force on 1,200 small markets. For top trading cycles, every coalition and every possible lie on small markets. |
| [`hold.ts`](src/engine/hold.ts) | Replays past monthly moves over a ring's cargoes. A trader walks when what lands is worth less than it agreed to by more than the penalty. | The same counts worked out independently from dollars, and a check that no later price is ever read. |
| [`settle.ts`](src/engine/settle.ts) | One state machine per cargo. Title passes only when a bill of lading is released. | Every single fault and a set of double faults on real rings: with bills released together, nobody is exposed on any day. |
| [`journal.ts`](src/engine/journal.ts) | SHA-256 chain over plain text lines, plus a check that each move was legal. | Every entry changed in turn. A forger who reseals the chain is caught on illegal moves and missed on plausible ones, and the page says so. |
| [`lanes.ts`](src/engine/lanes.ts) | Shortest passages over a hand-drawn graph of sea lanes, with six gates you can close. | Every open lane is sampled against the coastline. |
| [`spilhaus.ts`](src/engine/spilhaus.ts) | The Spilhaus projection in closed form, through the lemniscate sine. | Round trips over the sphere, equal scale and right angles, and a cut that runs mostly over land. |

You can check the first journal line of any run with `shasum`. Copy the text and compare the first 16 characters.

```sh
printf '%s' '<line 0>' | shasum -a 256
printf '%s\n%s' '<full hash of line 0>' '<line 1>' | shasum -a 256
```

## What is real

The prices are real, 52 monthly series, January 2003 to November 2026, from the [World Bank Pink Sheet](https://www.worldbank.org/en/research/commodity-markets), [CC BY 4.0](https://datacatalog.worldbank.org/public-licenses#cc-by). They're benchmark averages, some of them delivered prices and some not, so don't read them as quotes for a cargo in a port.

The rest is mine. The traders, their wishes and their samples are invented from a seed. Freight rates, quality discounts, parcel sizes, loading times, timber densities and the trade lists of the 47 ports are round figures from general knowledge. I haven't checked the sea distances against a published distance table. I also made up the rule for when a trader walks. It isn't measured from real defaults. No real money or goods move.

| File | Source | Rebuild |
| --- | --- | --- |
| `data/prices.json` | World Bank workbook updated 2 December 2026, URL and SHA-256 inside the file | `npm run data:prices -- <workbook URL>` |
| `public/sea.png`, `public/deck.webp` | Natural Earth 1:50m land v5.1.2, public domain, SHA-256 in [`scripts/coast.ts`](scripts/coast.ts) | `npm run data:coast`, needs `cwebp` |
| `data/study.json` | The backtest above | `npm run study` |

## Run it

Node 24.

```sh
npm ci
npm run dev      # http://localhost:5273/barter/
npm run verify   # lint, types, tests, build
```

## Related work

[Failure-aware kidney exchange](https://pubsonline.informs.org/doi/10.1287/mnsc.2018.3026) (Dickerson, Procaccia and Sandholm) discounts exchange cycles by failure probabilities that are given as inputs. The same-rate row above is that idea. [US patent 7,925,541](https://patents.google.com/patent/US7925541) describes a barter engine for trading circles that weighs the chance of a match. [BarterMachine](https://ledger.pitt.edu/ojs/ledger/article/view/148) finds multi-party token trades that settle at once, so nobody has time to walk. Here the chance of failure comes from the price history of the goods in the ring.

## Licence

MIT, see [LICENSE](LICENSE). The typeface, Saira, is a file in [`src/ui/fonts`](src/ui/fonts) under the SIL Open Font License.
