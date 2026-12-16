# Stock Pick'em

Fantasy football for the S&P 500. Draft fourteen stocks with friends in a December snake draft, start ten each week, and beat the manager across from you.

## Run it

```bash
npm install
npm run web
```

Without Supabase configured, accounts live on the device. Sign-up is invite only: open `/invite/DEMO` to sign up and join the demo league. No email goes out; the welcome screen offers the confirmation link instead, and Forgot password offers the reset link the same way.

Settings has a clock toggle: **Live** follows today's date; **Mid-season demo** stops on a Wednesday in June 2026 so a live matchup can be tried during the offseason.

## Checks

```bash
npm run typecheck
npm test
```

## Accounts and invites (Supabase)

1. Create a Supabase project. In Authentication, URL configuration, set the site URL to where the app is served (the Vercel URL) and add `<site>/auth/callback`, `<site>/reset-password`, `stockpickem://auth/callback` and `stockpickem://reset-password` to the redirect URLs. Players sign in with email and password (the Email provider, on by default), or with a one-time link; reset links must be opened in the browser that asked for them.
2. Apply the schema: `supabase link --project-ref <ref>` then `supabase db push`, or paste `supabase/migrations/*.sql` into the SQL editor. It creates the tables with row level security, refuses any new account without an unused invite (the very first account is exempt: it is the owner), and refuses lineup changes for weeks that have locked.
3. Deploy the invite function: `supabase functions deploy send-invite`, with the secret `SITE_URL`. To email invites, also set `RESEND_API_KEY` and `INVITE_FROM`; without them the inviter gets the link to share.
4. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`; `EXPO_PUBLIC_SUPABASE_KEY` works too). The anon key is safe in the app. The service role key never leaves Supabase.

Accounts, invites and league membership run through Supabase once it is set. Game state (public teams, lineups, swaps, draft picks) is still saved on the device; the tables for it are in the schema, ready for that move.

## Deploy the web app (Vercel)

Import the repository in Vercel. `vercel.json` builds with `npx expo export --platform web` into `dist` and sends every path to `index.html`, since the app is a single-page app. Add the two `EXPO_PUBLIC_SUPABASE_*` variables in the project's environment settings.

## Prices

Real daily prices come from Alpaca's free market data plan. A GitHub Actions job (`.github/workflows/prices.yml`) runs after every New York close, downloads daily bars for the S&P 500 and SPY since 2016, adjusted for splits and spin-offs, and publishes one JSON file per year to the `data` branch. The app downloads those files from GitHub, so no keys are ever in the app. Until they load, or if they cannot be reached, the app uses simulated prices and says so.

Setup: add `ALPACA_KEY_ID` and `ALPACA_SECRET_KEY` as repository secrets, then run the Prices workflow once from the Actions tab.

To build the files locally: `ALPACA_KEY_ID=... ALPACA_SECRET_KEY=... npm run data:prices -- --out out`. To run the app against them, serve `out` with CORS and start it with `EXPO_PUBLIC_PRICE_BASE_URL=http://localhost:PORT`.

Known limits of the data: history before a reused ticker's current company is dropped (DOW before April 2019, for example), and four older spin-offs that Alpaca does not adjust (APTV 2017, EQT 2018, RTX 2020, EXE 2020) show as one-day drops in those years.
