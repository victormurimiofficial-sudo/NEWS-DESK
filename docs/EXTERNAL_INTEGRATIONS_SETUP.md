# External integration activation checklist

The application code and authenticated Edge Functions are deployed. Live external services require credentials and commercial rights; never commit secrets to GitHub or put them in browser-visible `VITE_*` variables.

## 1. AI market research

Deployed function: `ai-market-research`
Model: `gpt-6.2-sol`
API: OpenAI Responses API with web search and links to returned sources.

Add this Edge Function secret in the NEWS DESK Supabase project:
- `OPENAI_API_KEY`

Open: https://supabase.com/dashboard/project/tjgedqmtjrywesnyonku/settings/functions

The API key is separate from a ChatGPT subscription. Enable API billing and set a usage budget before enabling it for paid users. The AI module uses current public web sources and any matching licensed headlines in the NEWS DESK database. It does not read TradingView widget internals or invent a quote feed.

## 2. Automatic USDT TRC20 verification

Deployed function: `verify-tron-payment`
- JWT required.
- Reads the user's own submitted invoice.
- Queries confirmed TRC20 transfers through TronGrid.
- Checks transaction hash, official Tether contract, receiving wallet and exact six-decimal amount.
- Calls a database function executable only by `service_role`.
- Activates the 365-day Annual plan only after a matching confirmed transfer.

Add this Edge Function secret:
- `TRONGRID_API_KEY`

The canonical Tether USDT contract on TRON mainnet is `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t`. The invoice RPC now uses this contract. Do not send funds to a token contract; the invoice displays the separate receiving wallet.

The service-role key is provided to Supabase Edge Functions by the platform and is not exposed to the browser. The payment confirmation RPC is granted to `service_role` only; privilege checks were verified.

## 3. Licensed financial news

The `market-news` read function and the `market_news` storage table are deployed. The table is currently empty. No third-party provider has been connected or ingested yet.

Before connecting a provider, obtain written rights for:
- Commercial use inside a paid multi-user SaaS.
- Headline and summary display to subscribers.
- Any caching, storage, derived analysis and redistribution.
- FX, crypto, metals, indices and equity coverage needed by NEWS DESK.

A personal API subscription is not sufficient. Finnhub states its listed plans are personal-use unless expressly approved otherwise. FMP's current individual terms prohibit commercial use and its pricing page says display/redistribution needs a separate data-display and licensing agreement.

After a provider and commercial licence are selected, implement its ingestion adapter and add the provider API key as an Edge Function secret. Do not scrape news websites or TradingView.

## 4. Production authentication email

Supabase's built-in email sender is for testing only and is limited to 2 emails/hour. Configure a custom SMTP provider before opening public signup.

Recommended straightforward option: Resend.
1. Create a Resend account.
2. Add a domain you own (for example, `auth.yourdomain.com`).
3. Publish the exact SPF/DKIM DNS records Resend provides and wait for verification.
4. In Supabase > Authentication > Emails > SMTP Settings, enter:
   - Host: `smtp.resend.com`
   - Port: `465` (or `587` with STARTTLS)
   - Username: `resend`
   - Password: your Resend API key (enter directly in Supabase; do not send it in chat)
   - Sender: a verified address on your domain, e.g. `no-reply@auth.yourdomain.com`
5. Set the NEWS DESK site URL and allowed redirect URLs to the actual production domain.

Use a separate authentication sending subdomain and keep SPF, DKIM and DMARC configured.

## 5. TradingView widgets and data rights

The current terminal embeds TradingView's public widgets. Those widgets supply their own displayed chart data; they do not provide a data API for AI analysis, alerts, risk calculations or execution.

Before paid-member launch, confirm the written agreement covers commercial embedding in a subscription product, audience/user counts, attribution/logo treatment, supported instruments and exchange-specific real-time entitlements. TradingView's public widget FAQ says an upgraded personal plan does not make website widget data real-time; real-time website data requires exchange arrangements. Do not scrape widgets or reuse their displayed data outside the widget.

## 6. Environment boundaries

Supabase Edge Function secrets belong in Supabase Function Secrets. Only public Supabase URL and publishable key belong in Vercel's `VITE_*` variables. Never put OpenAI, TronGrid, news-provider, SMTP or Supabase service-role secrets in frontend variables.

