// Lounaspassi ja buffetlippu ilman tiliä: osto (passi.html) ja passin näyttö linkillä (passi.html?t=...)
(function(){
"use strict";
const C=window.MALAKAI||{},app=document.getElementById("psApp");if(!app)return;
const Q=new URLSearchParams(location.search),T=Q.get("t")||"",PAY=Q.get("maksu")||"";
const pub=async b=>{const r=await fetch(C.url+"/functions/v1/public",{method:"POST",headers:{"Content-Type":"application/json",apikey:C.anon,Authorization:"Bearer "+C.anon},body:JSON.stringify(b)});return r.json()};
const esc=t=>String(t==null?"":t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
const eur=n=>(+n).toFixed(2).replace(".",",")+" €",eur0=n=>(+n%1?eur(n):String(+n)+" €");
const fdt=d=>{const x=new Date(d);return x.getDate()+"."+(x.getMonth()+1)+"."+x.getFullYear()};
let QRL=null;const qrLib=()=>QRL||(QRL=new Promise((ok,no)=>{if(window.qrcode)return ok();const s=document.createElement("script");s.src="vendor/qrcode-generator-1.4.4.js";s.onload=ok;s.onerror=no;document.head.append(s)}));

// ---------- Passin näyttö ----------
async function view(tries){
  let r;try{r=await pub({action:"buf_view",t:T,cancel:PAY==="peruttu"&&!tries})}catch(e){r={error:"Yhteysvirhe. Päivitä sivu."}}
  if(r.error){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Passia ei löytynyt</h1><p class="ps-mut">${esc(r.error)}</p><a class="btn y" href="passi.html">Osta lounaspassi</a></div>`;return}
  if(r.status==="peruttu"){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Maksu peruttu</h1><p class="ps-mut">Maksua ei veloitettu. Voit yrittää uudelleen.</p><a class="btn y" href="passi.html">Takaisin ostamaan</a></div>`;return}
  if(r.status==="maksu"){
    if((tries||0)<12){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Vahvistetaan maksua…</h1><p class="ps-mut">Hetki vain, passi tulee näkyviin pian.</p><div class="ps-spin"></div></div>`;setTimeout(()=>view((tries||0)+1),2500);return}
    app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Maksu odottaa vahvistusta</h1><p class="ps-mut">Jos maksoit, passi tulee sähköpostiisi muutaman minuutin sisällä. Kysyttävää? Soita <a href="tel:+358453537000">045 353 7000</a>.</p><button class="btn y" onclick="location.reload()">Päivitä</button></div>`;return}
  const passi=r.kind==="passi",nm=passi?`Lounaspassi ${r.total} buffetia`:("Buffetlippu"+(r.variant==="vkl"?" · kaikki päivät":" · arki ma–pe")),
    exp=r.expires&&Date.parse(r.expires)<Date.now(),used=!(r.left>0),ok=r.status==="aktiivinen"&&!exp&&!used;
  const dots=passi&&r.total<=10?`<div class="ps-dots">${Array.from({length:r.total},(_,k)=>`<i class="${k<r.total-r.left?"u":""}"></i>`).join("")}</div>`:"";
  app.innerHTML=`<div class="ps-card ps-c">${PAY==="ok"?`<p class="ps-okm">✓ Maksu onnistui – lähetimme ${passi?"passin":"lipun"} myös sähköpostiisi.</p>`:""}
    <p class="h-kick">${esc(nm)}</p><h1 class="ps-h">${esc(r.name||"")}</h1>
    <div class="ps-qr${ok?"":" off"}" id="psQr"><b>${esc(r.code||"")}</b></div>
    ${dots}<div class="ps-big">${passi?`${r.left} / ${r.total}`:(used?"Käytetty":"1 buffet")}</div>
    <p class="ps-mut">${passi?"lounasta jäljellä · ":""}${exp?"vanhentunut ":"voimassa "}${r.expires?fdt(r.expires)+(exp?"":" asti"):""}${passi?" · käy arkisin ma–pe":(r.variant==="vkl"?" · käy kaikkina päivinä":" · käy arkisin ma–pe")}</p>
    ${ok?`<div class="ps-hint"><b>Näytä tämä kassalla.</b> Kassa lukee QR-koodin. Tallenna linkki tai sähköposti, niin ${passi?"passi":"lippu"} on aina tallessa.</div>`:`<div class="ps-hint">${used?(passi?"Passi on käytetty loppuun.":"Lippu on käytetty."):"Voimassaolo on päättynyt."} <a href="passi.html">Osta uusi →</a></div>`}
    ${r.guest?`<p class="ps-sm">Haluatko leimat (joka 8. buffet −30 %) ja bonuspisteet? <a href="tili.html">Luo Oma tili samalla sähköpostilla →</a></p>`:`<p class="ps-sm"><a href="tili.html#buffet">Avaa Oma tili →</a></p>`}</div>`;
  if(r.code){try{await qrLib();const q=qrcode(0,"M");q.addData("MALAKAI:"+r.code);q.make();const im=new Image();im.src=q.createDataURL(8,2);im.alt="QR "+r.code;im.width=220;im.height=220;document.getElementById("psQr").prepend(im)}catch(e){}}
  if(PAY)history.replaceState(null,"","passi.html?t="+T);
}

// ---------- Osto ilman tiliä ----------
async function buy(){
  let I;try{I=await pub({action:"buf_info"})}catch(e){I={}}
  const P=I.prices||{p5:60,p10:120,n5:5,n10:10,m5:3,m10:6,arki:13.7,vkl:14.9,days:30};
  if(I.on===false){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Lounaspassi tulee pian</h1><p class="ps-mut">Kysy lisää: <a href="tel:+358453537000">045 353 7000</a></p></div>`;return}
  const B=I.buffet||{},O=[
    {k:"passi",v:"5",t:`${P.n5} buffetia`,p:P.p5,s:`Lounaspassi · voimassa ${P.m5} kk`,n:`Lounaspassi ${P.n5} buffetia`},
    {k:"passi",v:"10",t:`${P.n10} buffetia`,p:P.p10,s:`Lounaspassi · voimassa ${P.m10} kk`,n:`Lounaspassi ${P.n10} buffetia`},
    {k:"lippu",v:"arki",t:"1 buffet arkena",p:P.arki,s:`Ma–pe ${esc((B.arki&&B.arki.aika)||"10.30–15.00")} · ${P.days} pv`,n:"Buffetlippu · arki ma–pe"},
    {k:"lippu",v:"vkl",t:"1 buffet, kaikki päivät",p:P.vkl,s:`Myös viikonloppuna · ${P.days} pv`,n:"Buffetlippu · kaikki päivät"}];
  const pre=Q.get("v");let sel=Math.max(0,O.findIndex(o=>o.v===pre));if(pre==null)sel=1;
  app.innerHTML=`<div class="ps-card">
    <p class="h-kick">Pizzabuffet · lämpimät ruoat · salaattipöytä</p><h1 class="ps-h">Osta lounaspassi tai buffetlippu</h1>
    <p class="ps-mut">Tiliä ei tarvita – saat passin tai lipun sähköpostiisi ja näytät QR-koodin kassalla.</p>
    <p class="ps-lab">Lounaspassi</p><div class="ps-opts" id="o1"></div>
    <p class="ps-lab">Yksittäinen buffet</p><div class="ps-opts" id="o2"></div>
    <form id="psF" novalidate>
      <label>Nimi<input name="n" required autocomplete="name"></label>
      <label>Sähköposti – lähetämme passin tähän<input name="e" type="email" required autocomplete="email" inputmode="email"></label>
      <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <div class="ps-sum"><span id="psN"></span><b id="psP"></b></div>
      <p class="ps-err" id="psE" role="alert" hidden></p>
      <button class="btn y ps-go" type="submit">Siirry maksamaan</button>
      <p class="ps-sm">Turvallinen maksu netissä. Ostamalla hyväksyt <a href="kayttoehdot.html">käyttöehdot</a>.<br>Onko sinulla Oma tili? <a href="tili.html#buffet">Osta tililtä</a>, niin saat myös leimat ja bonuspisteet.</p>
    </form></div>`;
  const draw=()=>{["o1","o2"].forEach((id,g)=>{const el=document.getElementById(id);el.innerHTML="";O.forEach((o,i)=>{if((o.k==="passi")!==(g===0))return;
      const b=document.createElement("button");b.type="button";b.className="ps-o"+(i===sel?" on":"");b.setAttribute("aria-pressed",i===sel);
      b.innerHTML=`<small>${esc(o.t)}</small><b>${eur0(o.p)}</b><span>${esc(o.s)}</span>`;b.onclick=()=>{sel=i;draw()};el.append(b)})});
    document.getElementById("psN").textContent=O[sel].n;document.getElementById("psP").textContent=eur(O[sel].p)};
  draw();
  const f=document.getElementById("psF"),er=document.getElementById("psE");
  f.onsubmit=async e=>{e.preventDefault();er.hidden=true;const n=f.n.value.trim(),em=f.e.value.trim();
    if(n.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){er.textContent="Kirjoita nimesi ja toimiva sähköpostiosoite.";er.hidden=false;return}
    const bt=f.querySelector(".ps-go");bt.disabled=true;bt.textContent="Avataan maksua…";
    try{const o=O[sel],r=await pub({action:"buf_buy",kind:o.k,v:o.v,name:n,email:em,website:f.website.value});if(r.error)throw new Error(r.error);location.href=r.pay_url}
    catch(x){er.textContent=x.message||"Maksun avaaminen epäonnistui. Yritä uudelleen.";er.hidden=false;bt.disabled=false;bt.textContent="Siirry maksamaan"}}
}
if(T)view(0);else buy();
})();
