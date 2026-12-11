# Production connection checklist

## Deployment environment (Vercel)

Set these for Production, Preview, and Development, then redeploy:

- `VITE_SUPABASE_URL`: URL of the dedicated NEWS DESK Supabase project.
- `VITE_SUPABASE_ANON_KEY`: that project's publishable key (or legacy anon key). Never use a service-role key in the browser.

## Supabase Edge Function secrets

The `market-news` Edge Function is deployed with JWT verification. It requires:

- `MARKETAUX_API_TOKEN`
- `MARKETAUX_COMMERCIAL_REUSE_APPROVED=true` only after Marketaux confirms in writing that the intended paid-platform display/redistribution is permitted.

Marketaux's published Terms describe a limited personal, non-commercial content licence unless a commercial use is specifically endorsed or approved. Do not enable this feed for paid subscribers based only on an API token. See https://www.marketaux.com/tos and https://www.marketaux.com/documentation.

## Other production services still requiring provider credentials/approval

- AI research: a server-side AI provider key and documented usage limits.
- On-chain USDT TRC20 payment verification: a TronGrid/provider key, verified USDT contract, confirmation/finality policy, and server-side invoice verifier. Never activate a subscription from a user-submitted transaction hash alone.
- TradingView: confirm the applicable commercial/widget terms for the subscription service and markets shown.

## Data isolation

The Supabase project previously connected in this workspace contains unrelated application tables and data. It was used only to deploy the initial `market-news` adapter and inspect the NEWS DESK tables. Do not onboard paying customers or store customer production data in that shared project. Create a dedicated NEWS DESK project, apply the schema there, and point Vercel to that project before launch.

## Current status

The app includes email/password Supabase Auth, authenticated trade-plan inserts, TradingView chart slots, a TradingView economic calendar embed, and a server-side instrument-news adapter. News remains disabled until commercial rights and the provider secret are configured. Payment verification, AI research, and admin subscription operations are not live yet.
