import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type PendingInvoice = {id:string;user_id:string;plan_id:string;amount_usdt:number;transaction_hash:string|null;status:string;created_at:string;receiving_address:string};
export default function AdminPayments() {
  const [rows,setRows]=useState<PendingInvoice[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState<string|null>(null);
  const [message,setMessage]=useState("");
  async function load(){
    if(!supabase){setLoading(false);return;}
    const {data,error}=await supabase.from("payment_invoices").select("id,user_id,plan_id,amount_usdt,transaction_hash,status,created_at,receiving_address").eq("status","submitted").order("created_at",{ascending:true});
    if(error)setMessage(error.message);else setRows((data??[]) as PendingInvoice[]);
    setLoading(false);
  }
  useEffect(()=>{void load();},[]);
  async function approve(id:string){
    if(!supabase)return;
    setBusy(id);setMessage("");
    const {error}=await supabase.rpc("admin_confirm_payment",{p_invoice_id:id});
    if(error)setMessage(error.message);else setMessage("Subscription activated after manual verification.");
    setBusy(null);await load();
  }
  if(loading)return <div className="empty-state">Loading payment submissions…</div>;
  return <section className="admin-payments"><div className="billing-intro"><span className="eyebrow">ADMINISTRATION</span><h2>Payment verification</h2><p>Open each transaction on TRONSCAN and verify the successful USDT TRC20 transfer, exact amount, receiving address and transaction status before approving.</p></div>
    {message&&<p className="billing-message" role="status">{message}</p>}
    {rows.length===0?<div className="empty-state"><h2>No submitted payments</h2><p>New transaction hashes will appear here after a customer submits them.</p></div>:rows.map(row=><article className="admin-invoice" key={row.id}><div className="invoice-head"><div><span className="eyebrow">{row.plan_id}</span><h3>{Number(row.amount_usdt).toFixed(2)} USDT · TRC20</h3></div><span className="invoice-status submitted">SUBMITTED</span></div><p className="admin-user-id">Customer ID: {row.user_id}</p><p className="admin-hash">{row.transaction_hash}</p><div className="admin-actions"><a href={"https://tronscan.org/#/transaction/"+row.transaction_hash} target="_blank" rel="noreferrer">Verify on TRONSCAN ↗</a><button className="button button-primary" disabled={busy===row.id} onClick={()=>void approve(row.id)}>{busy===row.id?"Approving…":"Approve verified payment"}</button></div><small>Submitted {new Date(row.created_at).toLocaleString()}</small></article>)}
  </section>;
}
