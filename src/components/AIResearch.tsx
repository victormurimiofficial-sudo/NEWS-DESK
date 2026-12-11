import React, { useState } from "react";
import { supabase } from "../lib/supabase";

type Source={title?:string;url:string};
type Result={symbol:string;horizon:string;generated_at:string;research:string;sources:Source[];database_news_count:number;model:string};
export default function AIResearch(){
 const [symbol,setSymbol]=useState("EURUSD");
 const [horizon,setHorizon]=useState("1-5 sessions");
 const [question,setQuestion]=useState("");
 const [result,setResult]=useState<Result|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 async function run(){
  if(!supabase)return;
  setBusy(true);setError("");setResult(null);
  const {data,error}=await supabase.functions.invoke("ai-market-research",{body:{symbol,horizon,question}});
  if(error)setError(error.message);
  else if(data?.error)setError(data.error+(data.detail?" — "+data.detail:""));
  else setResult(data as Result);
  setBusy(false);
 }
 return <section className="ai-research">
  <div className="research-controls">
   <label>Instrument<input value={symbol} onChange={e=>setSymbol(e.target.value.toUpperCase())} placeholder="EURUSD, XAUUSD, BTCUSD"/></label>
   <label>Research horizon<select value={horizon} onChange={e=>setHorizon(e.target.value)}><option>Intraday</option><option>1-5 sessions</option><option>1-4 weeks</option><option>1-3 months</option></select></label>
   <label className="research-question">Specific question (optional)<input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="e.g. What could change the outlook before the next central bank meeting?"/></label>
   <button className="button button-primary" disabled={busy||!symbol.trim()} onClick={()=>void run()}>{busy?"Researching current sources…":"Generate research brief"}</button>
  </div>
  {error&&<div className="billing-message" role="alert">{error}</div>}
  {result&&<article className="research-result">
   <div className="research-result-head"><div><span className="eyebrow">AI RESEARCH · {result.symbol}</span><h2>{result.horizon} outlook</h2></div><small>{new Date(result.generated_at).toLocaleString()}</small></div>
   <div className="research-body">{result.research.split("\n").map((line,i)=>line.trim()?<p key={i}>{line}</p>:<div key={i} className="research-spacer"/>)}</div>
   <div className="research-source-list"><b>Sources</b>{result.sources.length?result.sources.map((s,i)=><a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.title||s.url} ↗</a>):<span>No web sources were returned.</span>}</div>
   <small className="research-footnote">Context includes {result.database_news_count} matching database headlines. Web sources are separately linked. Not a trade signal or personalized investment advice.</small>
  </article>}
  <p className="research-disclaimer">Research combines public web sources with licensed headlines stored in NEWS DESK. Market quotes are not sourced from TradingView widgets for AI analysis.</p>
 </section>;
}
