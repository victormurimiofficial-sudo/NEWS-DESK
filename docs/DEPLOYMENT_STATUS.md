# NEWS DESK deployment status

## Supabase

- Project: `news-desk-production`
- Region: `eu-central-1` (Frankfurt)
- Project ref: `tjgedqmtjrywesnyonku`
- Public API URL: `https://tjgedqmtjrywesnyonku.supabase.co`
- Publishable key: configured in Vercel as `VITE_SUPABASE_ANON_KEY`; do not commit it.
- Database migrations: core schema, security/signup defaults, TRC20 invoice workflow, admin role lookup.
- Edge Functions: `market-news`, `verify-tron-payment`, and `ai-market-research` (JWT verification enabled).

## Vercel

- Project: `news-desk`
- Framework: Vite
- Build: `npm run build`
- Output: `dist`
- Node: 24.x
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set for production, preview and development.
- Deployment protection is disabled so the production domain can be reached by public users.

## Access and security

- New accounts receive a user role; the configured administrator email receives the admin role through the database signup trigger.
- `private.user_roles` has RLS enabled and is not directly exposed through the public API.
- Payment invoice creation and transaction submission use guarded SECURITY DEFINER RPCs. The admin approval RPC checks the private admin role before activating a subscription.
- No service-role key is stored in the browser or Vercel public variables.

## Payment workflow

- Plans: Starter 39 USDT / 14 days; Monthly 69 USDT / 30 days; Two months 120 USDT / 60 days; Annual 1,699 USDT / 365 days.
- Network: TRON, USDT TRC20.
- Invoice validity: 30 minutes.
- Customers submit the 64-character transaction hash.
- Admin must independently verify token contract, recipient, amount, success and confirmation on TRONSCAN before approving. Approval activates the subscription.

**Automatic on-chain verification is not implemented yet.** The current workflow is intentionally manual so an unverified transaction cannot activate paid access.

## Outstanding integrations

- Licensed news ingestion provider and API credential.
- AI provider/model and market-data source for research.
- SMTP configuration and final auth redirect allowlist.
- TradingView commercial-use approval/data entitlements for paid distribution.
- Broker execution (Phase 2).
