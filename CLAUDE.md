# Working on Stock Pick'em

A fantasy-sports style game for S&P 500 stocks, in the spirit of Sleeper. Expo SDK 58 (iOS, Android, web).

## Game rules (source of truth: `src/domain/`)

- Season = calendar year. Week 1 is the first Monday on or after 1 January; the last week is the last one whose Friday is in November. December is the redraft.
- A week locks and starts at the Tokyo open on Monday (09:00 JST = 00:00 UTC) and ends at the New York close on its last trading day.
- A stock's week return is the first trading day's open to the last trading day's close. Lineup score = plain average of the starters. Higher score wins; within 0.01% is a tie.
- 10 teams, 14-stock rosters, 10 starters, at most 3 stocks per GICS sector, snake draft, top 4 make a two-week playoff.

## Code layout

- `src/domain/`: pure rules (calendar, scoring, draft, schedule, stats, grades). Tested in `src/domain/domain.test.ts`.
- `src/data/`: the S&P 500 universe (`npm run data:universe`) and market data behind the `MarketData` interface. Real prices are yearly JSON files on the `data` branch, built from Alpaca by `scripts/sync-prices.ts` in the nightly Prices workflow; simulated prices are the fallback. Caches keyed by price data use `market.id`.
- `src/game/`: the league, season engine (draft, lineups, matchups, standings), clock and hooks. Everything is derived from the clock, market and saved state in `src/state/store.ts`.
- `src/design/`: the design system. `src/features/`: screen parts. `src/app/`: routes.

## Conventions

- Screens and features take every colour, size and space from `@/design`. Add a token or component rather than a raw value.
- At most one primary `Button` per screen. No text above headings. No dot or bullet separators between words.
- A choice between modes is a `Segmented` toggle that shows both states, never a button that flips.
- Use `npx expo install` for packages. Web output is `single`.
- Run `npm run typecheck` and `npm test` before finishing.
