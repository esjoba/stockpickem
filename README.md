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

## Prices

Real daily prices come from Alpaca's free market data plan. A GitHub Actions job (`.github/workflows/prices.yml`) runs after every New York close, downloads daily bars for the S&P 500 and SPY since 2016, adjusted for splits and spin-offs, and publishes one JSON file per year to the `data` branch. The app downloads those files from GitHub, so no keys are ever in the app. Until they load, or if they cannot be reached, the app uses simulated prices and says so.

Setup: add `ALPACA_KEY_ID` and `ALPACA_SECRET_KEY` as repository secrets, then run the Prices workflow once from the Actions tab.

To build the files locally: `ALPACA_KEY_ID=... ALPACA_SECRET_KEY=... npm run data:prices -- --out out`. To run the app against them, serve `out` with CORS and start it with `EXPO_PUBLIC_PRICE_BASE_URL=http://localhost:PORT`.

Known limits of the data: history before a reused ticker's current company is dropped (DOW before April 2019, for example), and four older spin-offs that Alpaca does not adjust (APTV 2017, EQT 2018, RTX 2020, EXE 2020) show as one-day drops in those years.
