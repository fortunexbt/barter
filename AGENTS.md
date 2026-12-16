# Barter Protocol Lab

A commodity barter state machine that replays three fixed trades in the browser: copper for coffee, wheat for urea with a counter-offer, and cocoa for rice cancelled after a failed inspection. Each step updates the derived state, both legs, the value gap at World Bank Pink Sheet prices and a SHA-256 hash chain. The prices are real and the trades are invented. It is a public portfolio demo, live at https://fortunexbt.github.io/barter/.

## Commands

Node 20 (CI) and `package-lock.json`.

```sh
npm ci
npm run dev        # http://localhost:5000/lab, no .env or database
npm run verify     # tsc, engine tests, production build
npm audit --omit=dev --audit-level=high
```

CI (`.github/workflows/ci.yml`) runs the audit and then `npm run verify`. Both must pass before merging. `npm run data:prices -- <workbook URL>` rebuilds `pink-sheet.json` from a newer Pink Sheet. The tests then show which values and pinned hashes moved.

## Layout

- `client/src/features/protocol-lab/`: `demo-engine.ts` (the `transitions` table, fixtures, replay), `sha256.ts`, `pink-sheet.json`, `demo-engine.test.ts`. This is the product.
- `client/src/pages/protocol-lab-page.tsx`: the lab UI. Routes `/`, `/lab` and `/demo` render it (`client/src/App.tsx`).
- Everything else in `client/`, `server/`, `shared/` and `documentation/` is the archived Replit marketplace prototype. It is reachable on other routes but not maintained as a product. Do not extend it or describe its escrow, KYC, ZKP or blockchain screens as working.

## Rules

- The engine is the source of truth. The UI only displays what `replayScenario` returns. Changing `transitions`, fixtures or prices changes pinned hashes, and those must be updated in the tests and the README `shasum` example together.
- Keep every caveat the page and README state: invented parties, monthly benchmark prices, no network calls. Fonts are self-hosted so the no-network claim holds. Do not add runtime fetches, analytics or CDN assets.
- The design is a weighbridge (PR #17). Both legs hang from a beam that tilts 3.5° per 1% of value gap, up to 8°. The state is a rubber stamp. The journal is a tractor-feed ledger showing each hash head. Fonts are Archivo and Martian Mono. At 1280x800 the first screen must show both legs, the state and the journal. Keep the beam height fixed across scenarios and steps.
- Do not use stat strips, tracked all-caps eyebrows, one accent word in a headline, identical soft-shadow cards, gradient washes, arrows appended to links, middle-dot joins, or cream backgrounds with a serif display and green or terracotta accent.
- Check UI changes at 1280x800 and 380 px in Chromium and WebKit, with keyboard focus and reduced motion. Retake `assets/barter-protocol-lab.jpg` when the lab's look changes.

## Shipping

Branch from `origin/main`, open a PR and squash-merge once CI is green. There is no Pages workflow. After merging a lab change, deploy by hand:

```sh
npm run build:pages                       # writes dist/pages with base /barter/
cp dist/pages/index.html dist/pages/404.html
```

Replace the contents of the `gh-pages` branch with `dist/pages`. Commit it as `Publish the protocol lab from main <short-sha>` and push. Then confirm the live root serves the new build.

Each meaningful PR gets one `review-evidence` artifact: `gh pr-artifact publish "$PR_URL" --name review-evidence --commit "$TESTED_SHA" --body-file review.md` (`--attach` each screenshot). `TESTED_SHA` is the full 40-character SHA tested. Install with `gh extension install github/gh-pr-artifact` if missing. Never reuse proof for a new SHA. If artifacts are unavailable, note the gap in the PR.
