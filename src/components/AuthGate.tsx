import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

type AuthValue={session:Session|null;loading:boolean};
const AuthContext=createContext<AuthValue>({session:null,loading:true});
export const useNewsDeskAuth=()=>useContext(AuthContext);

export function AuthGate({children}:{children:React.ReactNode}) {
 const [session,setSession]=useState<Session|null>(null);
 const [loading,setLoading]=useState(true);
 const [mode,setMode]=useState<"signin"|"signup">("signin");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 useEffect(()=>{
  if(!supabase){setLoading(false);return;}
  supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false);});
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);setLoading(false);});
  return()=>subscription.unsubscribe();
 },[]);
 const value=useMemo(()=>({session,loading}),[session,loading]);
 async function submit(e:React.FormEvent){
  e.preventDefault();if(!supabase)return;
  setBusy(true);setMessage("");
  try{
   if(mode==="signup"){
    const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin}});
    if(error)throw error;
    setMessage(data.session?"Account created.":"Check your email to confirm your account, then sign in.");
   }else{
    const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
    if(error)throw error;
   }
  }catch(err){setMessage(err instanceof Error?err.message:"Authentication failed.");}
  finally{setBusy(false);}
 }
 if(loading)return <div className="auth-loading">Loading secure workspace…</div>;
 if(!supabase)return <div className="auth-screen"><section className="auth-card"><img className="auth-logo" src="/news-desk-logo.svg" alt="NEWS DESK"/><div className="eyebrow">SECURE WORKSPACE</div><h1>Connect NEWS DESK</h1><p>Supabase is not configured for this deployment. Add the public project URL and publishable key as Vercel environment variables.</p><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_ANON_KEY</code></section></div>;
 if(!session)return <div className="auth-screen"><form className="auth-card" onSubmit={submit}><img className="auth-logo" src="/news-desk-logo.svg" alt="NEWS DESK"/><div className="eyebrow">GLOBAL MARKET INTELLIGENCE</div><h1>{mode==="signin"?"Welcome back.":"Create your workspace."}</h1><p>Sign in securely to access your NEWS DESK terminal.</p><label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" autoComplete={mode==="signin"?"current-password":"new-password"} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="button button-primary auth-submit" disabled={busy}>{busy?"Please wait…":mode==="signin"?"Sign in":"Create account"}</button>{message&&<p className="auth-message" role="status">{message}</p>}<button type="button" className="auth-switch" onClick={()=>{setMode(mode==="signin"?"signup":"signin");setMessage("");}}>{mode==="signin"?"New to NEWS DESK? Create an account":"Already registered? Sign in"}</button></form></div>;
 return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
