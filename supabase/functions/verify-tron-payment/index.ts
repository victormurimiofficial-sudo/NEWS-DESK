import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const USDT_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });

  const authorization = req.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const tronKey = Deno.env.get("TRONGRID_API_KEY");
  if (!authorization || !url || !anonKey || !serviceKey) {
    return new Response(JSON.stringify({ error: "Authenticated session or server configuration missing" }), { status: 401, headers });
  }
  if (!tronKey) {
    return new Response(JSON.stringify({ error: "TRON verification provider is not configured. Add TRONGRID_API_KEY to Supabase Edge Function secrets." }), { status: 503, headers });
  }

  let body: { invoice_id?: unknown; transaction_hash?: unknown };
  try { body = await req.json(); } catch { return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400, headers }); }
  const invoiceId = typeof body.invoice_id === "string" ? body.invoice_id : "";
  const txHash = typeof body.transaction_hash === "string" ? body.transaction_hash.trim().toLowerCase() : "";
  if (!/^[0-9a-f]{64}$/.test(txHash) || !/^[0-9a-f-]{36}$/i.test(invoiceId)) {
    return new Response(JSON.stringify({ error: "Valid invoice ID and 64-character TRON transaction hash are required." }), { status: 400, headers });
  }

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return new Response(JSON.stringify({ error: "Your session is not valid. Sign in again." }), { status: 401, headers });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: invoice, error: invoiceError } = await admin.from("payment_invoices")
    .select("id,user_id,plan_id,amount_usdt,network,token_contract,receiving_address,transaction_hash,status,expires_at")
    .eq("id", invoiceId).eq("user_id", user.id).maybeSingle();
  if (invoiceError || !invoice) return new Response(JSON.stringify({ error: "Invoice not found for this account." }), { status: 404, headers });
  if (invoice.status === "confirmed") return new Response(JSON.stringify({ status: "confirmed", message: "This invoice is already verified." }), { status: 200, headers });
  if (invoice.status !== "submitted" || (invoice.transaction_hash ?? "").toLowerCase() !== txHash) {
    return new Response(JSON.stringify({ error: "Submit this transaction hash against the invoice before verification." }), { status: 409, headers });
  }
  if (invoice.network !== "TRON" || invoice.token_contract !== USDT_CONTRACT) {
    return new Response(JSON.stringify({ error: "Invoice network or token contract does not match USDT TRC20 mainnet." }), { status: 409, headers });
  }

  const endpoint = new URL("https://api.trongrid.io/v1/accounts/" + encodeURIComponent(invoice.receiving_address) + "/transactions/trc20");
  endpoint.searchParams.set("only_confirmed", "true");
  endpoint.searchParams.set("limit", "200");
  endpoint.searchParams.set("contract_address", USDT_CONTRACT);
  const chainResponse = await fetch(endpoint, { headers: { "TRON-PRO-API-KEY": tronKey, "Accept": "application/json" } });
  if (!chainResponse.ok) {
    return new Response(JSON.stringify({ error: "TRON provider request failed.", provider_status: chainResponse.status }), { status: 502, headers });
  }
  const chainPayload = await chainResponse.json();
  const records = Array.isArray(chainPayload?.data) ? chainPayload.data : [];
  const transfer = records.find((item: any) =>
    String(item.transaction_id ?? "").toLowerCase() === txHash &&
    item.type === "Transfer" &&
    String(item.token_info?.address ?? "") === USDT_CONTRACT &&
    String(item.to ?? "") === invoice.receiving_address
  );

  if (!transfer) {
    return new Response(JSON.stringify({
      status: "pending",
      message: "No confirmed USDT transfer to this invoice was found yet. Check the transaction hash and try again after the network confirms it.",
      checked_at: new Date().toISOString(),
    }), { status: 202, headers });
  }

  const expected = BigInt(Math.round(Number(invoice.amount_usdt) * 1_000_000));
  let received: bigint;
  try { received = BigInt(String(transfer.value)); } catch {
    return new Response(JSON.stringify({ error: "The provider returned an invalid token amount." }), { status: 502, headers });
  }
  if (received !== expected || Number(transfer.token_info?.decimals ?? 6) !== 6) {
    return new Response(JSON.stringify({
      error: "The confirmed transfer does not match the invoice amount.",
      expected_usdt: Number(invoice.amount_usdt),
      received_base_units: String(received),
    }), { status: 409, headers });
  }
  if (!Number.isFinite(Number(transfer.block_timestamp)) || Number(transfer.block_timestamp) <= 0) {
    return new Response(JSON.stringify({ error: "The confirmed transfer is missing its block timestamp." }), { status: 502, headers });
  }

  const { data: confirmed, error: confirmError } = await admin.rpc("system_confirm_verified_payment", {
    p_invoice_id: invoice.id,
    p_tx_hash: txHash,
    p_block_timestamp: Number(transfer.block_timestamp),
  });
  if (confirmError) return new Response(JSON.stringify({ error: "Chain transfer matched, but subscription activation failed safely.", detail: confirmError.message }), { status: 500, headers });

  return new Response(JSON.stringify({
    status: "confirmed",
    message: "USDT TRC20 transfer verified on-chain. Subscription activated.",
    invoice: confirmed,
    transaction_hash: txHash,
    block_timestamp: transfer.block_timestamp,
  }), { status: 200, headers });
});
