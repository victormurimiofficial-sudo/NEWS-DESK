# NEWS DESK

NEWS DESK is a React + Vite market-intelligence workspace for FX, metals, crypto, indices, energy and equities.

## Local development

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the dedicated NEWS DESK Supabase project's URL and publishable key.
3. Run `npm install`, `npm run dev`, then `npm run build`.

Never place a Supabase service-role key, TRON provider key, news-provider key or AI-provider key in a `VITE_*` variable or browser bundle.

## Deployment

The Vercel project uses the Vite preset, `npm run build`, `dist`, and Node.js 24.x. The Supabase URL and publishable key are configured in Vercel for production, preview and development.

## Implemented

- Responsive white-first marketing page and authenticated terminal shell.
- Supabase email/password authentication.
- Dedicated Supabase production project in Frankfurt.
- Profile and role foundations; the configured administrator email is assigned its admin role by the database signup trigger.
- RLS-protected profiles, settings, watchlists, trade plans, alerts, subscription plans, invoices, subscriptions and market news.
- Avatar storage bucket with owner-scoped writes.
- TradingView hosted chart widgets with 1/2/4/6 panels, per-panel instrument selection and local-time news alert presentation.
- TradingView economic calendar embed.
- Persistent trade-plan creation.
- USDT TRC20 plan catalogue, invoice creation, transaction-hash submission and admin-only manual payment approval.
- Authenticated `market-news` Edge Function that reads instrument-tagged items from the database without inventing news.

## Not yet live / production gates

- The market-news function is a secure database feed endpoint; no licensed external news ingestion provider has been connected. It returns an empty feed until an approved source populates `public.market_news`.
- AI research/scenario generation is not connected to a model provider or licensed market/news data.
- Payment transaction hashes are submitted but **not automatically verified on-chain**. Admin approval must happen only after checking the USDT TRC20 transfer on TRONSCAN. Do not treat a submitted hash as payment.
- Configure production SMTP and email redirect URLs in Supabase Auth before inviting customers.
- Confirm TradingView widget commercial-use terms for paid distribution and ensure any delayed/real-time data claims match the applicable exchange/provider agreements.
- Broker execution is not implemented; it remains a separate Phase 2 integration.

## Database migrations

Versioned SQL migrations are in `supabase/migrations`. The Edge Function source is in `supabase/functions/market-news`.

See `docs/TRADINGVIEW_WIDGETS.md` and `docs/DEPLOYMENT_STATUS.md` for integration notes and operational gates.
