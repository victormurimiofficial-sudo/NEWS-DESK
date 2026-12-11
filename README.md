# NEWS DESK

A React + Vite market-intelligence workspace.

## Run locally

- `npm install`
- `npm run dev`
- `npm run build`

## Deployment

Import this repository into Vercel. Use the Vite preset, `npm run build` as the build command and `dist` as the output directory. No environment variables are required to render the public UI.

## Current integrations

- TradingView hosted chart widgets are embedded in the market terminal.
- News alerts, economic calendar, AI research, authentication, subscription billing and persistent trade plans require their respective licensed/server-side integrations. The UI explicitly identifies these as unconnected rather than showing fabricated live data.

See `docs/TRADINGVIEW_WIDGETS.md` for chart and news-feed integration details.
