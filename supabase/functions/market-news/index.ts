import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: cors });

  const authorization = req.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!authorization || !url || !anonKey) return new Response(JSON.stringify({ error: "Authenticated session required" }), { status: 401, headers: cors });

  let body: { symbols?: unknown; action?: unknown };
  try { body = await req.json(); } catch { return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400, headers: cors }); }

  if (body.action === "calendar") {
    try {
      const upstream = await fetch("https://nfs.faireconomy.media/ff_calendar_thisweek.json", { headers: { "Accept": "application/json" }, signal: AbortSignal.timeout(12000) });
      if (!upstream.ok) throw new Error(`Forex Factory feed returned ${upstream.status}`);
      const raw = await upstream.json();
      if (!Array.isArray(raw)) throw new Error("Unexpected Forex Factory calendar response");
      const events = raw.flatMap((item: Record<string, unknown>, index: number) => {
        if (typeof item.title !== "string" || typeof item.date !== "string" || typeof item.country !== "string") return [];
        const timestamp = Date.parse(item.date);
        if (!Number.isFinite(timestamp)) return [];
        return [{ id: `${timestamp}-${item.country}-${index}`, title: item.title, currency: item.country, impact: typeof item.impact === "string" ? item.impact : "Low", date: new Date(timestamp).toISOString(), forecast: typeof item.forecast === "string" ? item.forecast : "", previous: typeof item.previous === "string" ? item.previous : "", actual: typeof item.actual === "string" ? item.actual : "", url: "https://www.forexfactory.com/calendar" }];
      }).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
      const newest = events.reduce((max,event)=>Math.max(max,Date.parse(event.date)),0);
      const oldest = events.reduce((min,event)=>Math.min(min,Date.parse(event.date)),Number.POSITIVE_INFINITY);
      const stale = !events.length || newest < Date.now()-24*60*60*1000;
      return new Response(JSON.stringify({ provider:"Forex Factory",events,retrievedAt:new Date().toISOString(),eventWindowStart:Number.isFinite(oldest)?new Date(oldest).toISOString():null,eventWindowEnd:newest?new Date(newest).toISOString():null,stale,status:stale?"feed_may_be_outdated":"ok" }),{status:200,headers:{...cors,"Cache-Control":"public, max-age=60"}});
    } catch(error) {
      return new Response(JSON.stringify({error:"Forex Factory calendar temporarily unavailable",detail:error instanceof Error?error.message:"Unknown upstream error"}),{status:502,headers:cors});
    }
  }

  const symbols = Array.isArray(body.symbols)
    ? [...new Set(body.symbols.filter((s): s is string => typeof s === "string" && /^[A-Z0-9:_!./-]{1,40}$/.test(s)))].slice(0, 32)
    : [];
  if (!symbols.length) return new Response(JSON.stringify({ items: [], status: "no_symbols", retrievedAt: new Date().toISOString() }), { status: 200, headers: cors });

  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await client.from("market_news")
    .select("id,symbol,symbols,headline,source,source_url,published_at,importance,summary")
    .gte("published_at", since).order("published_at", { ascending: false }).limit(250);
  if (error) return new Response(JSON.stringify({ error: "Unable to load market news", detail: error.message }), { status: 502, headers: cors });

  const items = (data ?? []).flatMap((row) => symbols
    .filter((symbol) => row.symbol === symbol || (row.symbols ?? []).includes(symbol))
    .map((symbol) => ({
      id: row.id + ":" + symbol, symbol, headline: row.headline,
      source: row.source ?? undefined, url: row.source_url ?? undefined,
      publishedAt: row.published_at, importance: row.importance,
      summary: row.summary ?? undefined,
    })));

  return new Response(JSON.stringify({ items, status: items.length ? "ok" : "no_news_available", retrievedAt: new Date().toISOString() }), { status: 200, headers: cors });
});
