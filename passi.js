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
const pName=r=>r.kind==="passi"?`Lounaspassi ${r.total} buffetia`:(r.variant==="vkl"?"Viikonloppubuffet":"Arkibuffet");
const pWhen=r=>r.kind==="passi"?"Pizzabuffet arkisin ma–pe":(r.variant==="vkl"?"Pizzabuffet kaikkina päivinä":"Pizzabuffet arkisin ma–pe");
// Tulostettavat passit: lounaskortin koko 85×55 mm, 8 per A4, leikkausviivat
async function printCards(list){let el=document.getElementById("psPrint");if(!el){el=document.createElement("div");el.id="psPrint";document.body.append(el)}
  const qs=await Promise.all(list.map(r=>r.code?qrUrl(r.code):Promise.resolve("")));
  el.innerHTML=list.map((r,i)=>`<div class="pp-cut"><div class="pp">
    <div class="pp-l">
      <div class="pp-logo"><b>Malakai</b><small>RAVINTOLA</small><i>— EST. 2025 —</i></div>
      <p class="pp-k">${r.kind==="passi"?"Lounaspassi":"Buffetlippu"}</p>
      <h2 class="pp-h">${r.kind==="passi"?`${r.total} × <em>pizzabuffet</em>`:`1 × <em>pizzabuffet</em>`}</h2>
      <p class="pp-w">${r.kind==="passi"||r.variant!=="vkl"?"Arkisin ma–pe":"Kaikkina päivinä"} buffetaikana · pizzat, lämpimät ruoat ja salaattipöytä</p>
      <div class="pp-rows">${r.gift?`<div><span>Lahja</span><b>${esc(r.from||"")}</b></div><div><span>Saajalle</span><b>${esc(r.name||"")}</b></div>`:`<div><span>Ostaja</span><b>${esc(r.name||"")}</b></div>`}${r.gift?"":`<div><span>Käyttäjä</span><b class="pp-line"></b></div>`}<div><span>Voimassa</span><b>${r.expires?fdt(r.expires)+" asti":""}</b></div></div>
    </div>
    <div class="pp-r"><div class="pp-q">${qs[i]?`<img src="${qs[i]}" alt="">`:""}</div><b class="pp-c">${esc(r.code||"")}</b><small>Näytä kassalla</small></div>
    <p class="pp-a">Tampereentie 414, Lempäälä · 045 353 7000 · malakairavintola.fi</p>
  </div></div>`).join("")}
const doPrint=async list=>{await printCards(list);try{await document.fonts.ready}catch(e){}setTimeout(()=>window.print(),250)};

// ---------- Useita passeja (ryhmä) ----------
const DEMO=Q.get("demo")==="1";
async function group(tries){
  let r;
  if(DEMO){const ex=new Date();ex.setMonth(ex.getMonth()+6);const e=ex.toISOString(),b={name:"Zahra",gift:true,from:"Matti Virtanen",expires:e,t:""};
    r={status:"aktiivinen",items:[{...b,kind:"passi",variant:"10",code:"PTESTI1",left:10,total:10,price:120},{...b,kind:"lippu",variant:"arki",code:"BTESTI2",left:1,total:1,price:13.7}]}}
  else try{r=await pub({action:"buf_group",g:G,cancel:PAY==="peruttu"&&!tries})}catch(e){r={error:"Yhteysvirhe. Päivitä sivu."}}
  if(r.error){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Passeja ei löytynyt</h1><p class="ps-mut">${esc(r.error)}</p><a class="btn y" href="passi.html">Osta lounaspassi</a></div>`;return}
  if(r.status==="peruttu"){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Maksu peruttu</h1><p class="ps-mut">Maksua ei veloitettu. Voit yrittää uudelleen.</p><a class="btn y" href="passi.html">Takaisin ostamaan</a></div>`;return}
  if(r.status==="maksu"){
    if((tries||0)<12){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Vahvistetaan maksua…</h1><p class="ps-mut">Hetki vain, passit tulevat näkyviin pian.</p><div class="ps-spin"></div></div>`;setTimeout(()=>group((tries||0)+1),2500);return}
    app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Maksu odottaa vahvistusta</h1><p class="ps-mut">Jos maksoit, koodit tulevat sähköpostiisi muutaman minuutin sisällä.</p><button class="btn y" onclick="location.reload()">Päivitä</button></div>`;return}
  const L=r.items||[],f=L[0]||{},mix=new Set(L.map(x=>x.kind+x.variant)).size>1,passi=mix||f.kind==="passi";
  app.innerHTML=`<div class="ps-card ps-c">${PAY==="ok"?`<p class="ps-okm">✓ Maksu onnistui – ${f.gift?`lahja lähetettiin saajan sähköpostiin (${esc(f.name||"")}). Voit myös tulostaa passit.`:"lähetimme koodit myös sähköpostiisi."}</p>`:""}${f.gift?`<p class="ps-gift">Lahja${f.from?" – lähettäjä "+esc(f.from):""}</p>`:""}
    ${DEMO?'<p class="ps-okm">Esimerkki – testikoodit eivät käy kassalla.</p>':""}<p class="h-kick">${mix?L.length+" kpl · passit ja liput":L.length+" × "+esc(pName(f))}</p><h1 class="ps-h">${esc(f.name||"")}</h1>
    <p class="ps-mut">Jokaisella ${passi?"passilla":"lipulla"} on oma koodi. Tulosta ne tai jaa linkit eteenpäin.</p>
    ${f.acct&&!f.gift?`<p class="ps-okm ps-acct">✓ Löytyvät myös Oma tililtäsi – saat leimat ja bonuspisteet. <a href="tili.html#buffet">Avaa Oma tili →</a></p>`:""}
    <button type="button" class="btn y ps-go" id="psPr">Tulosta kaikki (${L.length})</button></div>
    <div class="ps-list">${L.map((x,i)=>`<div class="ps-item"><div class="ps-iq" data-i="${i}"></div><div><small class="ps-in">${esc(pName(x))}</small><b>${esc(x.code||"")}</b><span>${x.kind==="passi"?`${x.left} / ${x.total} jäljellä`:(x.left>0?"Käyttämättä":"Käytetty")} · ${x.expires?fdt(x.expires)+" asti":""}</span>${x.t?`<a href="passi.html?t=${esc(x.t)}">Avaa oma linkki →</a>`:""}</div></div>`).join("")}</div>`;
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
  const passi=r.kind==="passi",nm=pName(r),
    exp=r.expires&&Date.parse(r.expires)<Date.now(),used=!(r.left>0),ok=r.status==="aktiivinen"&&!exp&&!used;
  const dots=passi&&r.total<=10?`<div class="ps-dots">${Array.from({length:r.total},(_,k)=>`<i class="${k<r.total-r.left?"u":""}"></i>`).join("")}</div>`:"";
  app.innerHTML=`<div class="ps-card ps-c">${PAY==="ok"?`<p class="ps-okm">✓ Maksu onnistui – ${r.gift?`lahja lähetettiin saajan sähköpostiin (${esc(r.name||"")}). Voit myös tulostaa sen.`:`lähetimme ${passi?"passin":"lipun"} myös sähköpostiisi.`}</p>`:""}${r.gift?`<p class="ps-gift">Lahja${r.from?" – lähettäjä "+esc(r.from):""}</p>`:""}
    <p class="h-kick">${esc(nm)}</p><h1 class="ps-h">${esc(r.name||"")}</h1>
    <div class="ps-qr${ok?"":" off"}" id="psQr"><b>${esc(r.code||"")}</b></div>
    ${dots}<div class="ps-big">${passi?`${r.left} / ${r.total}`:(used?"Käytetty":"1 buffet")}</div>
    <p class="ps-mut">${passi?"lounasta jäljellä · ":""}${exp?"vanhentunut ":"voimassa "}${r.expires?fdt(r.expires)+(exp?"":" asti"):""}${passi?" · käy arkisin ma–pe":(r.variant==="vkl"?" · käy kaikkina päivinä":" · käy arkisin ma–pe")}</p>
    ${ok?`<div class="ps-hint"><b>Näytä tämä kassalla.</b> Kassa lukee QR-koodin. Tallenna linkki tai sähköposti, niin ${passi?"passi":"lippu"} on aina tallessa.</div>`:`<div class="ps-hint">${used?(passi?"Passi on käytetty loppuun.":"Lippu on käytetty."):"Voimassaolo on päättynyt."} <a href="passi.html">Osta uusi →</a></div>`}
    ${ok?`<button type="button" class="btn o2 ps-prt" id="psPr">Tulosta ${passi?"passi":"lippu"}</button>`:""}
    ${r.acct&&!r.gift?`<p class="ps-okm ps-acct">✓ Löytyy myös Oma tililtäsi – saat leimat ja bonuspisteet. <a href="tili.html#buffet">Avaa Oma tili →</a></p>`:r.guest&&!r.gift?`<p class="ps-sm">Haluatko leimat (joka 8. buffet −30 %) ja bonuspisteet? <a href="tili.html">Luo Oma tili samalla sähköpostilla →</a></p>`:`<p class="ps-sm"><a href="tili.html#buffet">Avaa Oma tili →</a></p>`}</div>`;
  if(r.code){try{await qrLib();const q=qrcode(0,"M");q.addData("MALAKAI:"+r.code);q.make();const im=new Image();im.src=q.createDataURL(8,2);im.alt="QR "+r.code;im.width=220;im.height=220;document.getElementById("psQr").prepend(im)}catch(e){}}
  const pb=document.getElementById("psPr");if(pb)pb.onclick=()=>doPrint([r]);
  if(PAY)history.replaceState(null,"","passi.html?t="+T);
}

// ---------- Osto ilman tiliä ----------
// Kirjautunut käyttäjä (Supabase-istunto selaimessa)
const sess=()=>{try{for(const k of Object.keys(localStorage)){if(!/^sb-.*-auth-token$/.test(k))continue;const o=JSON.parse(localStorage.getItem(k)||"null");const x=o&&(o.currentSession||o);
  if(x&&x.access_token&&x.user&&x.user.email&&(!x.expires_at||x.expires_at*1000>Date.now()+60000))return{at:x.access_token,email:x.user.email}}}catch(e){}return null};
function choose(){
  const li=!!sess();
  app.innerHTML=`<div class="ps-top"><p class="h-kick">Lounaspassi · buffetlippu</p><h1 class="ps-h ps-h2">Miten haluat ostaa?</h1></div>
    <div class="ps-ch">
      <div class="ps-cho">
        <div class="ps-chh"><div class="ps-ci"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="m3.5 7 8.5 6 8.5-6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg></div>
        <div><h2>Osta ilman tiliä</h2><p>Passi sähköpostiin · monta kerralla · tulostettava</p></div></div>
        <button type="button" class="btn y ps-cb" id="psG">Jatka ilman tiliä →</button>
      </div>
      <div class="ps-cho">
        <div class="ps-chh"><div class="ps-ci"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.2" r="4.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M4.2 20.2a8.6 8.6 0 0 1 15.6 0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></div>
        <div><h2>${li?"Osta Oma tilille":"Oma tili"}</h2><p>Passit tallessa tilillä · leimat ja bonuspisteet · joka 8. buffet −30 %</p></div></div>
        <a class="btn o2 ps-cb" href="${li?"passi.html?osto=tili":"tili.html#buffet"}">${li?"Osta tilille →":"Kirjaudu ja osta →"}</a>
      </div>
    </div>`;
  document.getElementById("psG").onclick=()=>{history.replaceState(null,"","passi.html?osto=vieras"+(Q.get("v")?"&v="+encodeURIComponent(Q.get("v")):""));buy()};
}
async function buy(){
  const TL=Q.get("osto")==="tili",SS=TL?sess():null;
  if(TL&&!SS){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Kirjaudu ensin</h1><p class="ps-mut">Kirjaudu Oma tiliin ja palaa sitten ostamaan – tai osta ilman tiliä.</p><a class="btn y ps-go" href="tili.html#buffet">Kirjaudu Oma tiliin</a><p class="ps-sm"><a href="passi.html?osto=vieras">Osta ilman tiliä →</a></p></div>`;return}
  let I;try{I=await pub({action:"buf_info"})}catch(e){I={}}
  const P=I.prices||{p5:60,p10:120,n5:5,n10:10,m5:3,m10:6,arki:13.7,vkl:14.9,days:30};
  if(I.on===false){app.innerHTML=`<div class="ps-card ps-c"><h1 class="ps-h">Lounaspassi tulee pian</h1><p class="ps-mut">Kysy lisää: <a href="tel:+358453537000">045 353 7000</a></p></div>`;return}
  const B=I.buffet||{},O=[
    {k:"passi",v:"5",t:`Lounaspassi ${P.n5}`,u:`${P.n5}×`,p:P.p5,was:Math.round(P.arki*P.n5*100)/100,s:`${P.n5} arkibuffetia · ${P.m5} kk`},
    {k:"passi",v:"10",t:`Lounaspassi ${P.n10}`,u:`${P.n10}×`,p:P.p10,was:Math.round(P.arki*P.n10*100)/100,s:`${P.n10} arkibuffetia · ${P.m10} kk`,best:1},
    {k:"lippu",v:"arki",t:"Arkibuffet",u:"1×",p:P.arki,s:`Ma–pe ${esc((B.arki&&B.arki.aika)||"10.30–15.00")} · ${P.days} pv`},
    {k:"lippu",v:"vkl",t:"Viikonloppubuffet",u:"1×",p:P.vkl,s:`La–su, käy myös arkisin · ${P.days} pv`}];
  const qty=O.map(()=>0);const pre=Q.get("v");{const i=O.findIndex(o=>o.v===pre);qty[i>=0?i:1]=1}
  app.innerHTML=`<div class="ps-card">
    <button type="button" class="ps-back" id="psBk">← Takaisin</button><p class="h-kick">${TL?"Osta Oma tilille":"Osta ilman tiliä"}</p><h1 class="ps-h ps-h2">Valitse passit ja liput</h1>
    
    <div class="ps-prods" id="psL"></div>
    <form id="psF" novalidate>
      <div class="ps-cart" id="psC"></div>
      <label class="ps-gt"><input type="checkbox" id="psGift"><span><b>Osta lahjaksi</b><small>Lähetetään saajan sähköpostiin – kuten lahjakortti</small></span></label>
      <div class="ps-gf" id="psGF" hidden>
        <label>Saajan nimi<input name="gn" autocomplete="off"></label>
        <label>Saajan sähköposti<input name="ge" type="email" autocomplete="off" inputmode="email"></label>
        <label>Saajan sähköposti uudelleen<input name="ge2" type="email" autocomplete="off" inputmode="email"></label>
        <label>Viesti saajalle (valinnainen)<textarea name="gm" maxlength="300" rows="2" placeholder="Hyvää joulua! Nauti lounaista."></textarea></label>
      </div>
      ${TL?`<p class="ps-acct ps-okm" id="psTL">Passit tallennetaan Oma tilillesi <b>${esc(SS.email)}</b> – saat leimat ja bonuspisteet.</p>`:`<label><span id="lbN">Nimi tai yritys</span><input name="n" required autocomplete="name"></label>
      <label><span id="lbE">Sähköposti – lähetämme passit tähän</span><input name="e" type="email" required autocomplete="email" inputmode="email"></label>
      <label>Sähköposti uudelleen<input name="e2" type="email" required autocomplete="off" inputmode="email"></label>
      <p class="ps-note" id="psNt">Jos tällä sähköpostilla on jo Oma tili, passit lisätään sinne automaattisesti.</p>`}
      <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <p class="ps-err" id="psE" role="alert" hidden></p>
      <button class="btn y ps-go" type="submit" id="psGo">Siirry maksamaan</button>
      <p class="ps-sm">Turvallinen maksu netissä. Ostamalla hyväksyt <a href="kayttoehdot.html">käyttöehdot</a>.${TL?"":`<br>Onko sinulla Oma tili? <a href="tili.html#buffet">Kirjaudu</a>, niin saat myös leimat ja bonuspisteet.`}</p>
    </form></div>`;
  const L=document.getElementById("psL");
  L.innerHTML=O.map((o,i)=>`${i===0?'<p class="ps-lab">Lounaspassit</p>':i===2?'<p class="ps-lab">Yksittäiset buffetit</p>':""}
    <div class="ps-pr" data-i="${i}">
    <div class="ps-pt"><b>${esc(o.t)}${o.best?' <span class="ps-badge">Edullisin</span>':""}</b><em>${eur(o.p)}${o.was?` <s>${eur(o.was)}</s>`:""}</em><span>${esc(o.s)}</span></div>
    <div class="ps-pb"><div class="ps-st"><button type="button" data-d="-1" aria-label="Vähemmän ${esc(o.t)}">−</button><output>0</output><button type="button" data-d="1" aria-label="Lisää ${esc(o.t)}">+</button></div></div></div>`).join("");
  const tot=()=>qty.reduce((a,q)=>a+q,0);
  const draw=()=>{L.querySelectorAll(".ps-pr").forEach(r=>{const i=+r.dataset.i;r.classList.toggle("on",qty[i]>0);r.querySelector("output").textContent=qty[i];
      r.querySelector('[data-d="-1"]').disabled=qty[i]<=0;r.querySelector('[data-d="1"]').disabled=tot()>=30});
    const sel=O.map((o,i)=>[o,qty[i]]).filter(x=>x[1]>0),sum=sel.reduce((a,[o,q])=>a+o.p*q,0);
    document.getElementById("psC").innerHTML=sel.length?`<p class="ps-lab">Ostoskori</p>${sel.map(([o,q])=>`<div class="ps-cl"><span>${q} × ${esc(o.t)}</span><b>${eur(o.p*q)}</b></div>`).join("")}<div class="ps-ct"><span>Yhteensä${tot()>1?` · ${tot()} kpl`:""}</span><b>${eur(sum)}</b></div>`:`<p class="ps-empty">Valitse vähintään yksi passi tai lippu.</p>`;
    const g=document.getElementById("psGo");g.disabled=!sel.length;g.textContent=sel.length?`Siirry maksamaan · ${eur(sum)}`:"Siirry maksamaan"};
  L.onclick=e=>{const b=e.target.closest("button[data-d]");if(!b)return;const i=+b.closest(".ps-pr").dataset.i;qty[i]=Math.max(0,Math.min(30,qty[i]+ +b.dataset.d));if(tot()>30)qty[i]--;draw()};
  draw();
  document.getElementById("psBk").onclick=()=>{history.replaceState(null,"","passi.html");choose()};
  const f=document.getElementById("psF"),er=document.getElementById("psE"),gb=document.getElementById("psGift");
  gb.onchange=()=>{const on=gb.checked;document.getElementById("psGF").hidden=!on;
    const set=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t};
    if(TL){document.getElementById("psTL").innerHTML=on?`Lahja lähetetään saajan sähköpostiin. Kuitti ja tulostettavat passit tulevat sinulle <b>${esc(SS.email)}</b>.`:`Passit tallennetaan Oma tilillesi <b>${esc(SS.email)}</b> – saat leimat ja bonuspisteet.`}
    set("lbN",on?"Sinun nimesi (näkyy lahjassa)":"Nimi tai yritys");set("lbE",on?"Sinun sähköpostisi – kuitti ja tulostettavat passit":"Sähköposti – lähetämme passit tähän");
    set("psNt",on?"Jos saajalla on Oma tili samalla sähköpostilla, lahja lisätään sinne automaattisesti.":"Jos tällä sähköpostilla on jo Oma tili, passit lisätään sinne automaattisesti.");
    if(on)f.gn.focus()};
  const giftOf=()=>{if(!gb.checked)return{};const gn=f.gn.value.trim(),ge=f.ge.value.trim();
    if(gn.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ge))return{err:"Kirjoita lahjan saajan nimi ja toimiva sähköpostiosoite."};
    if(ge.toLowerCase()!==f.ge2.value.trim().toLowerCase())return{err:"Saajan sähköpostiosoitteet eivät täsmää – tarkista ne."};
    return{gift:{name:gn,email:ge,msg:f.gm.value.trim()}}};
  f.onsubmit=async e=>{e.preventDefault();er.hidden=true;const n=TL?"":f.n.value.trim(),em=TL?SS.email:f.e.value.trim();
    if(!tot()){er.textContent="Valitse vähintään yksi passi tai lippu.";er.hidden=false;return}
    const G0=giftOf();if(G0.err){er.textContent=G0.err;er.hidden=false;return}
    if(TL){const bt=document.getElementById("psGo"),bt0=bt.textContent;bt.disabled=true;bt.textContent="Avataan maksua…";
      try{const items=O.map((o,i)=>({kind:o.k,v:o.v,q:qty[i]})).filter(x=>x.q>0);const r=await pub({action:"buf_buy",at:SS.at,items,gift:G0.gift});if(r.error)throw new Error(r.error);location.href=r.pay_url}
      catch(x){er.textContent=x.message||"Maksun avaaminen epäonnistui. Yritä uudelleen.";er.hidden=false;bt.disabled=false;bt.textContent=bt0}return}
    if(n.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){er.textContent="Kirjoita nimesi ja toimiva sähköpostiosoite.";er.hidden=false;return}
    if(em.toLowerCase()!==f.e2.value.trim().toLowerCase()){er.textContent="Sähköpostiosoitteet eivät täsmää – tarkista ne.";er.hidden=false;f.e2.focus();return}
    const bt=document.getElementById("psGo"),bt0=bt.textContent;bt.disabled=true;bt.textContent="Avataan maksua…";
    try{const items=O.map((o,i)=>({kind:o.k,v:o.v,q:qty[i]})).filter(x=>x.q>0);const r=await pub({action:"buf_buy",items,name:n,email:em,website:f.website.value,gift:G0.gift});if(r.error)throw new Error(r.error);location.href=r.pay_url}
    catch(x){er.textContent=x.message||"Maksun avaaminen epäonnistui. Yritä uudelleen.";er.hidden=false;bt.disabled=false;bt.textContent=bt0}}
}
if(G||DEMO)group(0);else if(T)view(0);else if(Q.get("osto")==="vieras"||Q.get("osto")==="tili")buy();else choose();
})();
