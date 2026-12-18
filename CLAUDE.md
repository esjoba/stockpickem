# Working on Ticker League

A fantasy-sports style game for S&P 500 stocks, in the spirit of Sleeper. Expo SDK 58 (iOS, Android, web).

## Game rules (source of truth: `src/domain/`)

- Season = calendar year. Week 1 is the first Monday on or after 1 January; the last week is the last one whose Friday is in November. December is the redraft. A two-season league plays January to May (last week's Friday in May), redrafts in June, plays July to November, and redrafts in December; its season ids are year then half (20271, 20272; `splitSeason` in `src/domain/calendar.ts`), and `seasonWeeks`, `seasonLabel` and `leaguePhaseAt` handle both kinds.
- A week locks and starts on the Sunday before it at 23:59 Central European time (CET, CEST in summer) and ends at the New York close on its last trading day.
- A stock's week return is the first trading day's open to the last trading day's close. Points (`src/domain/points.ts`): 1 per percent, plus 3/2/1 for the top three in its sector and 6/4/2 for the top three in the S&P 500, ranked across the whole index. A lineup scores the sum of its starters, with the week's hero (one starter, picked with a star; the first starter if none is picked) counting `heroMultiplier` times, 2 by default; within 0.01 points is a tie. League tables rank by league score: 50% wins plus 50% average weekly points (`leagueScore`). Admins can change every number, the weighting and 2x gearing on return points.
- 14-stock rosters, 10 starters, snake draft. Created leagues pick 4 to 12 teams, a full-year, ten-month (February) or two-season (Jan–May and Jul–Nov) format, and a top 2, 4 or 8 elimination playoff over the last 1, 2 or 3 weeks; the demo league is 10 teams, top 4. Sector spots are sized by each sector's share of the index (`sectorCapsFor`), for the roster and, separately, for the starters (`starterCaps` in `src/domain/lineup.ts`). A starter can only switch with a stock from its own sector or from a sector with a free starting spot.
- In-season badges (`src/game/badges.ts`): every team can earn each of them any number of times, given out when a week is final and derived from scores, so past seasons show theirs too. Point cut-offs scale with points per percent and gearing.
- A user has at most one public team (any stocks, public leaderboard, a weekly heads-up against a computer opponent holding none of its starters) and one team per league. League rosters are the draft plus adds and drops (`src/domain/roster.ts`) of stocks no other team owns, and trades of any stocks each way (sides stored as comma-joined tickers) that keep both teams within their roster size and caps (computer managers accept when the stocks offered scored at least as many points a week last season together, `src/game/trades.ts`); changes apply from the next week that has not locked. A sale alone leaves an open roster spot that a later buy fills; the manager picks which bench stock, if any, takes a sold starter's spot. Orders placed while a December week is played wait in `SeasonSave.pending` and go through when it ends.

## Code layout

- `src/domain/`: pure rules (calendar, scoring, draft, schedule, stats, grades). Tested in `src/domain/domain.test.ts`.
- `src/data/`: the S&P 500 universe (`npm run data:universe`) and market data behind the `MarketData` interface. Real prices are yearly JSON files on the `data` branch, built from Alpaca by `scripts/sync-prices.ts` in the nightly Prices workflow; simulated prices are the fallback. Caches keyed by price data use `market.id`.
- `src/game/`: the league, season engine (draft, lineups, matchups, standings), clock and hooks. Everything is derived from the clock, market and saved state in `src/state/store.ts`.
- `src/online/`: leagues played online with Supabase: loads them into the store, sends the player's changes back, runs shared drafts and trade offers between managers. A team a person manages is `human`; the viewer's own is also `isUser`, and other managers' seasons reach the engine as `SeasonSave.others`. The schema is `supabase/setup.sql`, built from the migrations by `npm run db:setup`.
- `src/auth/`: accounts behind `AuthClient`. `local.ts` keeps accounts on the device (invite code DEMO); `supabase.ts` is used when `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set. Schema and rules are in `supabase/migrations/`.
- `src/design/`: the design system. `src/features/`: screen parts. `src/app/`: routes.

## Conventions

- Screens and features take every colour, size and space from `@/design`. Add a token or component rather than a raw value.
- At most one primary `Button` per screen. No text above headings. No dot or bullet separators between words.
- A choice between modes is a `Segmented` toggle that shows both states, never a button that flips.
- Use `npx expo install` for packages. Web output is `single`.
- Run `npm run typecheck` and `npm test` before finishing.
