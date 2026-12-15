# Stock Pick'em

Fantasy football for the S&P 500. Draft fourteen stocks with friends in a December snake draft, start ten each week, and beat the manager across from you.

## Run it

```bash
npm install
npm run web
```

Settings has a clock toggle: **Live** follows today's date; **Mid-season demo** stops on a Wednesday in June 2026 so a live matchup can be tried during the offseason.

## Checks

```bash
npm run typecheck
npm test
```

## Status

Prices are simulated (deterministic, shaped on the real index's yearly path). Real prices from Alpaca are next; see `src/data/market/types.ts` for the interface a real source implements.
