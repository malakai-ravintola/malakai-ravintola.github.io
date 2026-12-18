// Lounaspassi ja buffetlippu ilman tiliä: osto (passi.html) ja passin näyttö linkillä (passi.html?t=...)
(function(){
"use strict";
const C=window.MALAKAI||{},app=document.getElementById("psApp");if(!app)return;
const Q=new URLSearchParams(location.search),T=Q.get("t")||"",G=Q.get("g")||"",PAY=Q.get("maksu")||"";
const pub=async b=>{const r=await fetch(C.url+"/functions/v1/public",{method:"POST",headers:{"Content-Type":"application/json",apikey:C.anon,Authorization:"Bearer "+C.anon},body:JSON.stringify(b)});return r.json()};
const esc=t=>String(t==null?"":t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
const eur=n=>(+n).toFixed(2).replace(".",",")+" €",eur0=n=>(+n%1?eur(n):String(+n)+" €");
const fdt=d=>{const x=new Date(d);return x.getDate()+"."+(x.getMonth()+1)+"."+x.getFullYear()};
let QRL=null;const qrLib=()=>QRL||(QRL=new Promise((ok,no)=>{if(window.qrcode)return ok();const s=document.createElement("script");s.src="vendor/qrcode-generator-1.4.4.js";s.onload=ok;s.onerror=no;document.head.append(s)}));

const qrUrl=async code=>{await qrLib();const q=qrcode(0,"M");q.addData("MALAKAI:"+code);q.make();return q.createDataURL(8,2)};
const pName=r=>r.kind==="passi"?`Lounaspassi ${r.total} buffetia`:("Buffetlippu"+(r.variant==="vkl"?" · kaikki päivät":" · arki ma–pe"));
const pWhen=r=>r.kind==="passi"?"Pizzabuffet arkisin ma–pe":(r.variant==="vkl"?"Pizzabuffet kaikkina päivinä":"Pizzabuffet arkisin ma–pe");
// Tulostettavat passit (A4, 2 per sivu, leikkausviivat)
async function printCards(list){let el=document.getElementById("psPrint");if(!el){el=document.createElement("div");el.id="psPrint";document.body.append(el)}
  const qs=await Promise.all(list.map(r=>r.code?qrUrl(r.code):Promise.resolve("")));
  el.innerHTML=list.map((r,i)=>`<div class="pp-cut"><div class="pp">
    <div class="pp-l">
      <div class="pp-logo"><b>Malakai</b><small>RAVINTOLA</small><i>— EST. 2025 —</i></div>
      <p class="pp-k">${r.kind==="passi"?"Lounaspassi":"Buffetlippu"}</p>
      <h2 class="pp-h">${r.kind==="passi"?`${r.total} × <em>pizzabuffet</em>`:`1 × <em>pizzabuffet</em>`}</h2>
      <p class="pp-w">${r.kind==="passi"||r.variant!=="vkl"?"Arkisin ma–pe":"Kaikkina päivinä"} buffetaikana · pizzat, lämpimät ruoat ja salaattipöytä</p>
      <div class="pp-rows"><div><span>Ostaja</span><b>${esc(r.name||"")}</b></div><div><span>Käyttäjä</span><b class="pp-line"></b></div><div><span>Voimassa</span><b>${r.expires?fdt(r.expires)+" asti":""}</b></div></div>
    </div>
    <div class="pp-r"><div class="pp-q">${qs[i]?`<img src="${qs[i]}" alt="">`:""}</div><b class="pp-c">${esc(r.code||"")}</b><small>Näytä kassalla</small></div>
    <p class="pp-a">Tampereentie 414, Lempäälä · 045 353 7000 · malakairavintola.fi</p>
  </div></div>`).join("")}
const doPrint=async list=>{await printCards(list);try{await document.fonts.ready}catch(e){}setTimeout(()=>window.print(),250)};

// ---------- Useita passeja (ryhmä) ----------
async function group(tries){
  let r;try{r=await pub({action:"buf_group",g:G,cancel:PAY==="peruttu"&&!tries})}catch(e){r={error:"Yhteysvirhe. Päivitä sivu."}}
  if(r.error){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Passeja ei löytynyt</h1><p class="ps-mut">${esc(r.error)}</p><a class="btn y" href="passi.html">Osta lounaspassi</a></div>`;return}
  if(r.status==="peruttu"){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Maksu peruttu</h1><p class="ps-mut">Maksua ei veloitettu. Voit yrittää uudelleen.</p><a class="btn y" href="passi.html">Takaisin ostamaan</a></div>`;return}
  if(r.status==="maksu"){
    if((tries||0)<12){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Vahvistetaan maksua…</h1><p class="ps-mut">Hetki vain, passit tulevat näkyviin pian.</p><div class="ps-spin"></div></div>`;setTimeout(()=>group((tries||0)+1),2500);return}
    app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Maksu odottaa vahvistusta</h1><p class="ps-mut">Jos maksoit, koodit tulevat sähköpostiisi muutaman minuutin sisällä.</p><button class="btn y" onclick="location.reload()">Päivitä</button></div>`;return}
  const L=r.items||[],f=L[0]||{},passi=f.kind==="passi";
  app.innerHTML=`<div class="ps-card ps-c">${PAY==="ok"?`<p class="ps-okm">✓ Maksu onnistui – lähetimme koodit myös sähköpostiisi.</p>`:""}
    <p class="h-kick">${L.length} × ${esc(pName(f))}</p><h1 class="ps-h">${esc(f.name||"")}</h1>
    <p class="ps-mut">Jokaisella ${passi?"passilla":"lipulla"} on oma koodi. Tulosta ne tai jaa linkit eteenpäin.</p>
    ${f.acct?`<p class="ps-okm ps-acct">✓ Lisätty myös Oma tilillesi – sähköpostiosoitteellasi on jo tili. <a href="tili.html#buffet">Avaa Oma tili →</a></p>`:""}
    <button type="button" class="btn y ps-go" id="psPr">Tulosta kaikki (${L.length})</button></div>
    <div class="ps-list">${L.map((x,i)=>`<div class="ps-item"><div class="ps-iq" data-i="${i}"></div><div><b>${esc(x.code||"")}</b><span>${passi?`${x.left} / ${x.total} jäljellä`:(x.left>0?"Käyttämättä":"Käytetty")} · ${x.expires?fdt(x.expires)+" asti":""}</span><a href="passi.html?t=${esc(x.t)}">Avaa oma linkki →</a></div></div>`).join("")}</div>`;
  document.getElementById("psPr").onclick=()=>doPrint(L);
  for(const e of app.querySelectorAll(".ps-iq")){const x=L[+e.dataset.i];if(x.code){const im=new Image();im.src=await qrUrl(x.code);im.alt="QR "+x.code;e.append(im)}}
  if(PAY)history.replaceState(null,"","passi.html?g="+G);
}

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
    ${ok?`<button type="button" class="btn o2 ps-pr" id="psPr">Tulosta ${passi?"passi":"lippu"}</button>`:""}
    ${r.acct?`<p class="ps-okm ps-acct">✓ Lisätty myös Oma tilillesi – sähköpostiosoitteellasi on jo tili. Saat leimat ja bonuspisteet. <a href="tili.html#buffet">Avaa Oma tili →</a></p>`:r.guest?`<p class="ps-sm">Haluatko leimat (joka 8. buffet −30 %) ja bonuspisteet? <a href="tili.html">Luo Oma tili samalla sähköpostilla →</a></p>`:`<p class="ps-sm"><a href="tili.html#buffet">Avaa Oma tili →</a></p>`}</div>`;
  if(r.code){try{await qrLib();const q=qrcode(0,"M");q.addData("MALAKAI:"+r.code);q.make();const im=new Image();im.src=q.createDataURL(8,2);im.alt="QR "+r.code;im.width=220;im.height=220;document.getElementById("psQr").prepend(im)}catch(e){}}
  const pb=document.getElementById("psPr");if(pb)pb.onclick=()=>doPrint([r]);
  if(PAY)history.replaceState(null,"","passi.html?t="+T);
}

// ---------- Osto ilman tiliä ----------
function choose(){
  let li=false;try{li=Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k)&&localStorage.getItem(k))}catch(e){}
  app.innerHTML=`<div class="ps-card">
    <p class="h-kick">Lounaspassi · buffetlippu</p><h1 class="ps-h">Miten haluat ostaa?</h1>
    <div class="ps-ch">
      <a class="ps-cho" href="tili.html#buffet"><b>${li?"Osta Oma tililtä":"Kirjaudu ja osta Oma tililtä"}</b><span>Passi tallessa tililläsi · leimat (joka 8. buffet −30 %) ja bonuspisteet</span><i>→</i></a>
      <button type="button" class="ps-cho" id="psG"><b>Osta ilman tiliä</b><span>Passi sähköpostiisi · voit ostaa useita kerralla ja tulostaa ne</span><i>→</i></button>
    </div></div>`;
  document.getElementById("psG").onclick=()=>{history.replaceState(null,"","passi.html?osto=vieras"+(Q.get("v")?"&v="+encodeURIComponent(Q.get("v")):""));buy()};
}
async function buy(){
  let I;try{I=await pub({action:"buf_info"})}catch(e){I={}}
  const P=I.prices||{p5:60,p10:120,n5:5,n10:10,m5:3,m10:6,arki:13.7,vkl:14.9,days:30};
  if(I.on===false){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Lounaspassi tulee pian</h1><p class="ps-mut">Kysy lisää: <a href="tel:+358453537000">045 353 7000</a></p></div>`;return}
  const B=I.buffet||{},O=[
    {k:"passi",v:"5",t:`${P.n5} buffetia`,p:P.p5,s:`Lounaspassi · voimassa ${P.m5} kk`,n:`Lounaspassi ${P.n5} buffetia`},
    {k:"passi",v:"10",t:`${P.n10} buffetia`,p:P.p10,s:`Lounaspassi · voimassa ${P.m10} kk`,n:`Lounaspassi ${P.n10} buffetia`},
    {k:"lippu",v:"arki",t:"1 buffet arkena",p:P.arki,s:`Ma–pe ${esc((B.arki&&B.arki.aika)||"10.30–15.00")} · ${P.days} pv`,n:"Buffetlippu · arki ma–pe"},
    {k:"lippu",v:"vkl",t:"1 buffet, kaikki päivät",p:P.vkl,s:`Myös viikonloppuna · ${P.days} pv`,n:"Buffetlippu · kaikki päivät"}];
  let qty=Math.min(Math.max(+Q.get("q")||1,1),30);const pre=Q.get("v");let sel=Math.max(0,O.findIndex(o=>o.v===pre));if(pre==null)sel=1;
  app.innerHTML=`<div class="ps-card">
    <button type="button" class="ps-back" id="psBk">← Takaisin</button><p class="h-kick">Osta ilman tiliä</p><h1 class="ps-h">Osta lounaspassi tai buffetlippu</h1>
    <p class="ps-mut">Tiliä ei tarvita – saat passin tai lipun sähköpostiisi ja näytät QR-koodin kassalla.</p>
    <p class="ps-lab">Lounaspassi</p><div class="ps-opts" id="o1"></div>
    <p class="ps-lab">Yksittäinen buffet</p><div class="ps-opts" id="o2"></div>
    <form id="psF" novalidate>
      <label>Nimi tai yritys<input name="n" required autocomplete="name"></label>
      <label>Sähköposti – lähetämme passin tähän<input name="e" type="email" required autocomplete="email" inputmode="email"></label>
      <label>Sähköposti uudelleen<input name="e2" type="email" required autocomplete="off" inputmode="email"></label>
      <p class="ps-note">Jos tällä sähköpostilla on jo Oma tili, passi lisätään sinne automaattisesti.</p>
      <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <div class="ps-qty"><span>Määrä<small>Jokainen saa oman koodin – voit tulostaa ne</small></span><div class="ps-st"><button type="button" id="qM" aria-label="Vähemmän">−</button><output id="qN">1</output><button type="button" id="qP" aria-label="Enemmän">+</button></div></div>
      <div class="ps-sum"><span id="psN"></span><b id="psP"></b></div>
      <p class="ps-err" id="psE" role="alert" hidden></p>
      <button class="btn y ps-go" type="submit">Siirry maksamaan</button>
      <p class="ps-sm">Turvallinen maksu netissä. Ostamalla hyväksyt <a href="kayttoehdot.html">käyttöehdot</a>.<br>Onko sinulla Oma tili? <a href="tili.html#buffet">Osta tililtä</a>, niin saat myös leimat ja bonuspisteet.</p>
    </form></div>`;
  const draw=()=>{["o1","o2"].forEach((id,g)=>{const el=document.getElementById(id);el.innerHTML="";O.forEach((o,i)=>{if((o.k==="passi")!==(g===0))return;
      const b=document.createElement("button");b.type="button";b.className="ps-o"+(i===sel?" on":"");b.setAttribute("aria-pressed",i===sel);
      b.innerHTML=`<small>${esc(o.t)}</small><b>${eur0(o.p)}</b><span>${esc(o.s)}</span>`;b.onclick=()=>{sel=i;draw()};el.append(b)})});
    document.getElementById("qN").textContent=qty;document.getElementById("qM").disabled=qty<=1;document.getElementById("qP").disabled=qty>=30;
    document.getElementById("psN").textContent=(qty>1?qty+" × ":"")+O[sel].n;document.getElementById("psP").textContent=eur(O[sel].p*qty)};
  draw();
  document.getElementById("psBk").onclick=()=>{history.replaceState(null,"","passi.html");choose()};
  document.getElementById("qM").onclick=()=>{qty=Math.max(1,qty-1);draw()};document.getElementById("qP").onclick=()=>{qty=Math.min(30,qty+1);draw()};
  const f=document.getElementById("psF"),er=document.getElementById("psE");
  f.onsubmit=async e=>{e.preventDefault();er.hidden=true;const n=f.n.value.trim(),em=f.e.value.trim();
    if(n.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){er.textContent="Kirjoita nimesi ja toimiva sähköpostiosoite.";er.hidden=false;return}
    if(em.toLowerCase()!==f.e2.value.trim().toLowerCase()){er.textContent="Sähköpostiosoitteet eivät täsmää – tarkista ne.";er.hidden=false;f.e2.focus();return}
    const bt=f.querySelector(".ps-go");bt.disabled=true;bt.textContent="Avataan maksua…";
    try{const o=O[sel],r=await pub({action:"buf_buy",kind:o.k,v:o.v,q:qty,name:n,email:em,website:f.website.value});if(r.error)throw new Error(r.error);location.href=r.pay_url}
    catch(x){er.textContent=x.message||"Maksun avaaminen epäonnistui. Yritä uudelleen.";er.hidden=false;bt.disabled=false;bt.textContent="Siirry maksamaan"}}
}
if(G)group(0);else if(T)view(0);else if(Q.get("osto")==="vieras")buy();else choose();
})();
