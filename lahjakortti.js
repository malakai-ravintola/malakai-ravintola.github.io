// Malakai: lahjakortin osto (Stripe) – lahjakortti lähetetään sähköpostiin ostajalle tai lahjan saajalle
(function(){
"use strict";
const $=s=>document.querySelector(s),C=window.MALAKAI||{};
const eur=n=>Number(n||0).toFixed(2).replace(".",",")+" €",esc=t=>String(t??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
async function call(body){let r=null;for(const n of window.__PFN?[window.__PFN]:["public","Public"]){try{r=await fetch(C.url+"/functions/v1/"+n,{method:"POST",headers:{"Content-Type":"application/json",apikey:C.anon,Authorization:"Bearer "+C.anon},body:JSON.stringify(body)})}catch(e){r=null;continue}if(r.status!==404){window.__PFN=n;break}}
  if(!r)throw new Error("Yhteys ei toimi. Tarkista netti tai soita 045 353 7000.");const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||"Virhe "+r.status);return j}
const F=$("#gcForm");let AMT=50,TH="klassinen",SHOWN=50;
const HI={klassinen:"Lahjakortti",joulu:"Hyvää joulua",synttarit:"Paljon onnea",kiitos:"Kiitos",ystavalle:"Sinulle",pizza:"Pizzaa sinulle"};
const CARD=$("#gcCard"),RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
function setTheme(t){if(t===TH)return;TH=t;document.querySelectorAll("#gcThemes button").forEach(b=>{const on=b.dataset.t===t;b.classList.toggle("on",on);b.setAttribute("aria-checked",on)});
  const swap=()=>{CARD.className="gc-card gt-"+t+" shine";CARD.dataset.t=t;$("#gcHi").textContent=HI[t];setTimeout(()=>CARD.classList.remove("shine"),1200)};
  if(RM){swap();return}CARD.classList.add("flip-out");setTimeout(()=>{swap();CARD.classList.add("flip-in");setTimeout(()=>CARD.classList.remove("flip-in"),360)},180)}
function countTo(n){if(RM||!n||!SHOWN){$("#gcAmt").textContent=n?n:"–";SHOWN=n;return}const a=SHOWN,t0=performance.now();SHOWN=n;
  const st=t=>{const k=Math.min(1,(t-t0)/380),v=Math.round(a+(n-a)*(1-Math.pow(1-k,3)));$("#gcAmt").textContent=v;if(k<1)requestAnimationFrame(st)};requestAnimationFrame(st);
  const e=$("#gcAmt").parentNode;e.classList.remove("gc-pulse");void e.offsetWidth;e.classList.add("gc-pulse")}
$("#gcThemes").addEventListener("click",e=>{const b=e.target.closest("button");if(b)setTheme(b.dataset.t)});
$("#gcThemes").addEventListener("keydown",e=>{const L=[...document.querySelectorAll("#gcThemes button")],i=L.findIndex(b=>b.dataset.t===TH);let k=-1;
  if(e.key==="ArrowRight"||e.key==="ArrowDown")k=(i+1)%L.length;else if(e.key==="ArrowLeft"||e.key==="ArrowUp")k=(i-1+L.length)%L.length;if(k<0)return;e.preventDefault();L[k].focus();setTheme(L[k].dataset.t)});
const mode=()=>(F.querySelector('input[name="mode"]:checked')||{}).value||"self";
function upd(){const oth=$("#gcChips .on")?.dataset.a==="muu";$("#gcOther").hidden=!oth;if(oth)AMT=Math.round(+$("#gcOA").value||0);
  const g=mode()==="gift";$("#gcGift").hidden=!g;F.elements.re.required=g;
  if(AMT!==SHOWN)countTo(AMT);const rn=F.elements.rn.value.trim(),msg=F.elements.msg.value.trim();
  $("#gcFor").textContent=g&&rn?"Sinulle, "+rn:"Tampereentie 414 · Lempäälä";const m=$("#gcMsg");m.hidden=!(g&&msg);m.textContent=msg?"“"+msg+"”":"";
  $("#gcRcpt").textContent=g?"Saat kuitin tähän osoitteeseen. Lahjakortti lähetetään lahjan saajalle.":"Lahjakortti ja kuitti lähetetään tähän osoitteeseen.";
  const ok=AMT>=20&&AMT<=500;$("#gcSend").disabled=!ok;$("#gcSend").textContent=ok?"Siirry maksamaan · "+eur(AMT):"Valitse summa 20–500 €";const bo=new Date().toISOString().slice(0,10)<="2026-12-31";$("#gcBonus").hidden=!bo;$("#gcBon2").hidden=!(bo&&AMT>=50)}
$("#gcChips").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;document.querySelectorAll("#gcChips button").forEach(x=>x.classList.toggle("on",x===b));if(b.dataset.a!=="muu")AMT=+b.dataset.a;else setTimeout(()=>$("#gcOA").focus(),50);upd()});
F.addEventListener("input",upd);F.addEventListener("change",upd);
const err=t=>{const e=$("#gcErr");e.hidden=!t;e.textContent=t||""};
F.onsubmit=async e=>{e.preventDefault();err("");if(!F.reportValidity())return;const v=k=>F.elements[k].value.trim(),b=$("#gcSend");b.disabled=true;b.textContent="Avataan maksua…";
  try{const r=await call({action:"gift_buy",amount:AMT,theme:TH,mode:mode(),n:v("n"),e:v("e"),rn:v("rn"),re:v("re"),msg:v("msg")});try{localStorage.setItem("mk_gift",JSON.stringify({g:r.g,a:AMT}))}catch(_){}location.href=r.pay_url}
  catch(x){err(x.message);upd()}};
async function back(){const q=new URLSearchParams(location.search),g=q.get("g"),m=q.get("maksu");if(!g||!m)return;history.replaceState(null,"","lahjakortti.html");
  if(m==="peruttu"){try{await call({action:"gift_cancel",g})}catch(_){}err("Maksu keskeytyi, joten lahjakorttia ei ostettu. Voit yrittää uudelleen.");return}
  const D=$("#gcDone");$("#gcMain").hidden=true;D.hidden=false;D.innerHTML='<div class="gc-ok"><h2>Tarkistetaan maksua…</h2></div>';
  let r=null;for(let i=0;i<12;i++){try{r=await call({action:"gift_status",g})}catch(_){}if(r&&r.status!=="maksu")break;await new Promise(z=>setTimeout(z,1500))}
  if(r&&(r.status==="aktiivinen"||r.status==="kaytetty"))D.innerHTML=`<div class="gc-ok"><div class="gc-ic">✓</div><h2>Kiitos! Lahjakortti on matkalla</h2><p>${r.gift?`Lähetimme ${eur(r.amount)} lahjakortin osoitteeseen <b>${esc(r.to)}</b>. Saat kuitin omaan sähköpostiisi.`:`Lähetimme ${eur(r.amount)} lahjakortin osoitteeseen <b>${esc(r.to)}</b>.`}</p><p class="gc-small">Viesti saapuu yleensä minuutin sisällä – tarkista tarvittaessa roskaposti.</p><div class="gc-row"><a class="btn r" href="tilaa.html">Tilaa ruokaa</a><a class="btn" href="lahjakortti.html">Osta toinen lahjakortti</a></div></div>`;
  else D.innerHTML=`<div class="gc-ok"><h2>Maksu käsittelyssä</h2><p>Lahjakortti lähetetään sähköpostiin heti, kun maksu on vahvistunut. Älä osta uudelleen – soita tarvittaessa 045 353 7000.</p></div>`}
async function bal(){const i=$("#gcBalIn"),o=$("#gcBalRes"),c=i.value.trim().toUpperCase().replace(/\s+/g,"");if(!c)return;o.hidden=false;o.className="gc-balres";o.textContent="Tarkistetaan…";
  try{const r=await call({action:"gift_check",code:c});o.innerHTML=`Saldo <b>${eur(r.balance)}</b>${r.expires?` · voimassa ${new Date(r.expires).toLocaleDateString("fi-FI")} asti`:""}<br><a href="tilaa.html?lahjakortti=${encodeURIComponent(r.code)}">Käytä nettitilauksessa →</a> · <a href="#" id="gcQrL">Näytä QR-koodi kassalle</a>`;const L=$("#gcQrL");if(L)L.onclick=e=>{e.preventDefault();showQR(r.code)}}
  catch(x){o.className="gc-balres bad";o.textContent=x.message}}
$("#gcBalBtn").onclick=bal;$("#gcBalIn").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();bal()}});
{const q=new URLSearchParams(location.search).get("saldo");if(q){$("#gcBalIn").value=q;bal();setTimeout(()=>$("#saldo").scrollIntoView({block:"center"}),300)}}
// Lahjakortin QR-koodi kassalle: lahjakortti.html?qr=MALA-XXXX-XXXX (myös saldo-napin vieressä)
async function showQR(code){code=String(code||"").trim().toUpperCase().replace(/\s+/g,"");if(!/^MALA-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code))return;
  if(!window.qrcode)await new Promise((ok,no)=>{const sc=document.createElement("script");sc.src="vendor/qrcode-generator-1.4.4.js";sc.onload=ok;sc.onerror=no;document.head.append(sc)});
  const q=qrcode(0,"M");q.addData("MALAKAI:"+code);q.make();
  const w=document.createElement("div");w.className="gcq-bg";w.innerHTML=`<div class="gcq" role="dialog" aria-modal="true"><button class="gcq-x" aria-label="Sulje">×</button>
<p class="gcq-k">MALAKAI · LAHJAKORTTI</p><h2>Näytä kassalla</h2><div class="gcq-im"><img alt="QR-koodi" src="${q.createDataURL(8,2)}"></div>
<p class="gcq-c">${esc(code)}</p><p class="gcq-s" id="gcqS">Haetaan saldoa…</p><p class="gcq-n">Kassa skannaa koodin ja veloittaa ostoksen – loppusaldo jää kortille.</p></div>`;
  document.body.append(w);const cl=()=>w.remove();w.onclick=e=>{if(e.target===w||e.target.closest(".gcq-x"))cl()};
  try{const r=await call({action:"gift_check",code});$("#gcqS").innerHTML=`Saldo <b>${eur(r.balance)}</b>${r.expires?` · voimassa ${new Date(r.expires).toLocaleDateString("fi-FI")} asti`:""}`}catch(x){$("#gcqS").textContent=x.message}}
{const q=new URLSearchParams(location.search).get("qr");if(q)showQR(q)}
upd();back();
})();
