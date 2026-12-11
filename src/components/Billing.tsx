import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Plan = { id:string; name:string; price_usdt:number; duration_days:number|null; description:string|null };
type Invoice = {
  invoice_id:string; plan_id:string; plan_name:string; amount_usdt:number; transaction_hash?:string|null;
  network:string; token_contract:string; receiving_address:string; expires_at:string; status:string;
};
type SavedInvoice = { id:string; plan_id:string; amount_usdt:number; transaction_hash:string|null; status:string; created_at:string; expires_at:string|null };

export default function Billing() {
  const [plans,setPlans]=useState<Plan[]>([]);
  const [invoices,setInvoices]=useState<SavedInvoice[]>([]);
  const [active,setActive]=useState<Invoice|null>(null);
  const [hash,setHash]=useState("");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");

  async function refresh() {
    if(!supabase){setLoading(false);return;}
    const [p,i]=await Promise.all([
      supabase.from("subscription_plans").select("id,name,price_usdt,duration_days,description").eq("active",true).order("sort_order"),
      supabase.from("payment_invoices").select("id,plan_id,amount_usdt,transaction_hash,status,created_at,expires_at").order("created_at",{ascending:false}).limit(10)
    ]);
    if(p.data)setPlans(p.data as Plan[]);
    if(i.data)setInvoices(i.data as SavedInvoice[]);
    setLoading(false);
  }
  useEffect(()=>{void refresh();},[]);

  async function createInvoice(planId:string) {
    if(!supabase)return;
    setBusy(true);setMessage("");setActive(null);setHash("");
    const {data,error}=await supabase.rpc("create_payment_invoice",{p_plan_id:planId});
    if(error)setMessage(error.message);
    else setActive(data as Invoice);
    setBusy(false);await refresh();
  }

  async function verifyPayment(invoiceId:string, transactionHash:string) {
    if(!supabase)return;
    setBusy(true);setMessage("Checking the confirmed TRON blockchain…");
    const {data,error}=await supabase.functions.invoke("verify-tron-payment",{body:{invoice_id:invoiceId,transaction_hash:transactionHash}});
    if(error)setMessage(error.message);
    else if(data?.status==="confirmed"){setMessage("USDT TRC20 payment verified. Your subscription is active.");if(active?.invoice_id===invoiceId)setActive({...active,status:"confirmed"});}
    else setMessage(data?.message??"Transfer is not confirmed yet. Try again shortly.");
    setBusy(false);await refresh();
  }

  async function submitHash() {
    if(!supabase||!active)return;
    setBusy(true);setMessage("");
    const {data,error}=await supabase.rpc("submit_payment_transaction",{p_invoice_id:active.invoice_id,p_tx_hash:hash.trim()});
    if(error)setMessage(error.message);
    else {setMessage("Transaction hash submitted. Checking the TRON blockchain now…");setActive({...active,status:"submitted",transaction_hash:hash.trim()});setHash("");await verifyPayment(active.invoice_id,hash.trim());}
    setBusy(false);await refresh();
  }

  if(loading)return <div className="empty-state">Loading subscription plans…</div>;
  return <section className="billing-module">
    <div className="billing-intro"><span className="eyebrow">MEMBERSHIP</span><h2>Choose your access</h2><p>Payments are accepted in USDT on the TRON network (TRC20) only. Your subscription activates after the transfer is verified.</p></div>
    <div className="billing-plans">{plans.map(plan=><article className="billing-plan" key={plan.id}><span className="plan-duration">{plan.duration_days===365?"1 YEAR":plan.duration_days?plan.duration_days+" DAYS":"LIFETIME"}</span><h3>{plan.name}</h3><div className="plan-price">{Number(plan.price_usdt).toFixed(2)} <small>USDT</small></div><p>{plan.description}</p><button className="button button-primary" disabled={busy} onClick={()=>void createInvoice(plan.id)}>{busy?"Please wait…":"Create payment invoice"}</button></article>)}</div>
    {message&&<p className="billing-message" role="status">{message}</p>}
    {active&&<article className="invoice-card"><div className="invoice-head"><div><span className="eyebrow">PAYMENT INVOICE</span><h3>{active.plan_name} · {Number(active.amount_usdt).toFixed(2)} USDT</h3></div><span className={"invoice-status "+active.status}>{active.status}</span></div>
      <dl><div><dt>Network</dt><dd>TRON · TRC20</dd></div><div><dt>USDT contract</dt><dd>{active.token_contract}</dd></div><div><dt>Send exact amount</dt><dd>{Number(active.amount_usdt).toFixed(2)} USDT</dd></div><div><dt>Receiving address</dt><dd className="wallet-address">{active.receiving_address}<button type="button" className="copy-inline" onClick={()=>void navigator.clipboard.writeText(active.receiving_address)}>Copy</button></dd></div><div><dt>Expires</dt><dd>{new Date(active.expires_at).toLocaleString()}</dd></div></dl>
      {active.status==="submitted"&&active.invoice_id&&<button className="button button-outline" disabled={busy} onClick={()=>void verifyPayment(active.invoice_id,active.transaction_hash??"")}>Verify transfer on TRON</button>}\n      {active.status==="pending"&&<div className="submit-hash"><label>After sending, paste the TRON transaction hash<input value={hash} onChange={e=>setHash(e.target.value)} placeholder="64-character transaction hash" spellCheck={false}/></label><button className="button button-primary" disabled={busy||hash.trim().length!==64} onClick={()=>void submitHash()}>{busy?"Submitting…":"Submit transaction hash"}</button></div>}
      <p className="billing-warning">Send only USDT (TRC20) to this address. Do not send TRX or tokens on another network. A submitted hash is not proof of payment; an administrator must verify the transfer before access is activated.</p>
    </article>}
    <div className="invoice-history"><div className="section-heading"><div><h2>Recent invoices</h2><p>Invoices for this account</p></div></div>{invoices.length===0?<p className="muted-copy">No invoices yet.</p>:<div className="invoice-list">{invoices.map(item=><div className="invoice-row" key={item.id}><span>{item.plan_id}</span><b>{Number(item.amount_usdt).toFixed(2)} USDT</b><span className={"invoice-status "+item.status}>{item.status}</span><small>{new Date(item.created_at).toLocaleString()}</small>{item.status==="submitted"&&item.transaction_hash&&<button className="copy-inline" disabled={busy} onClick={()=>void verifyPayment(item.id,item.transaction_hash!)}>Verify on-chain</button>}</div>)}</div>}</div>
  </section>;
}
