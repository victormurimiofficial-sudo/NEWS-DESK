import React, { useEffect, useRef } from "react";
export default function EconomicCalendar(){
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!host.current)return;
  host.current.innerHTML="";
  const frame=document.createElement("div");frame.className="tradingview-widget-container";frame.style.width="100%";frame.style.height="680px";
  const widget=document.createElement("div");widget.className="tradingview-widget-container__widget";widget.style.width="100%";widget.style.height="calc(100% - 32px)";
  const script=document.createElement("script");script.src="https://s3.tradingview.com/external-embedding/embed-widget-events.js";script.async=true;
  script.innerHTML=JSON.stringify({colorTheme:"dark",isTransparent:false, width:"100%",height:"100%",locale:"en",importanceFilter:"-1,0,1",countryFilter:"us,eu,gb,jp,cn,ca,au,nz,ch"});
  frame.append(widget,script);host.current.appendChild(frame);
  return()=>{if(host.current)host.current.innerHTML="";};
 },[]);
 return <div className="calendar-widget"><div className="calendar-widget-head"><div><span className="eyebrow">GLOBAL MACRO EVENTS</span><h2>Economic calendar</h2><p>TradingView event embed, with Forex Factory as the external forex calendar reference.</p></div><div className="calendar-source-links"><a href="https://www.forexfactory.com/calendar" target="_blank" rel="noreferrer">Forex Factory calendar ↗</a><a href="https://www.tradingview.com/economic-calendar/" target="_blank" rel="noreferrer">TradingView calendar ↗</a></div></div><div ref={host}/><small className="calendar-disclaimer">Third-party calendar embed. Event schedules can change; verify high-impact events with the original source.</small></div>;
}
