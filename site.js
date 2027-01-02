(function(){
// Jos jokin tyylitiedosto ei latautunut (heikko yhteys, rikki välimuisti), ladataan se uudelleen
try{const fixCss=()=>{document.querySelectorAll('link[rel="stylesheet"]').forEach(l=>{if(!/^https?:\/\/(malakairavintola\.fi|localhost|[^/]*github\.io)/.test(l.href)&&!/^\//.test(l.getAttribute("href")||"")&&/^https?:/.test(l.getAttribute("href")||""))return;let ok=false;try{ok=!!(l.sheet&&l.sheet.cssRules&&l.sheet.cssRules.length)}catch(e){ok=false}if(!ok&&!l.dataset.rt){const n=l.cloneNode();n.dataset.rt="1";n.href=l.href.split("?")[0]+"?r="+Date.now();n.onload=()=>l.remove();l.parentNode.insertBefore(n,l.nextSibling)}})};if(document.readyState==="complete")fixCss();else addEventListener("load",fixCss);setTimeout(fixCss,4000)}catch(e){}
// Uusin versio: jos sivu on vanha, ladataan uudelleen kerran
try{const b=document.querySelector('meta[name="build"]');if(b)fetch("version.txt?"+Date.now(),{cache:"no-store"}).then(r=>r.ok?r.text():"").then(v=>{v=v.trim();if(v&&v!==b.content&&sessionStorage.getItem("rl")!==v){sessionStorage.setItem("rl",v);location.reload()}}).catch(()=>{})}catch(e){}

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const C=window.MALAKAI||{},API=C.url?C.url+"/functions/v1/public":"";
// Virheiden kirjaus: jos sivulla tapahtuu virhe asiakkaan laitteella, se tallentuu ylläpidon nähtäväksi
try{let sent=0;const rep=(msg,src)=>{if(!API||sent>=5)return;sent++;fetch(API,{method:"POST",headers:{"Content-Type":"application/json",apikey:C.anon||"",Authorization:"Bearer "+(C.anon||"")},body:JSON.stringify({action:"jserr",page:location.pathname+location.hash,msg:String(msg||"").slice(0,500),src:String(src||"").slice(0,300)}),keepalive:true}).catch(()=>{})};
  addEventListener("error",e=>{if(e&&e.message)rep(e.message,(e.filename||"")+":"+(e.lineno||"")+":"+(e.colno||"")+" "+(e.error&&e.error.stack||"").slice(0,200))});
  addEventListener("unhandledrejection",e=>{const r=e&&e.reason;rep("Promise: "+(r&&r.message||r),r&&r.stack||"")})}catch(e){}
const f=n=>n.toFixed(2).replace(".",",")+"\u00a0€";
const fi=()=>{const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Helsinki",year:"numeric",month:"2-digit",day:"2-digit",weekday:"short",hour:"numeric",minute:"numeric",hour12:false}).formatToParts(new Date()),g=t=>p.find(x=>x.type===t).value;
  return{date:`${g("year")}-${g("month")}-${g("day")}`,dow:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(g("weekday")),t:(+g("hour")%24)+(+g("minute"))/60}};
const S=window.SITE||{},DK=["su","ma","ti","ke","to","pe","la"],DN={ma:"Maanantai",ti:"Tiistai",ke:"Keskiviikko",to:"Torstai",pe:"Perjantai",la:"Lauantai",su:"Sunnuntai"},
  DS={ma:"Ma",ti:"Ti",ke:"Ke",to:"To",pe:"Pe",la:"La",su:"Su"};
const hn=s=>{if(!s)return null;const[a,b]=s.split(":");return +a+(+b||0)/60};
const H={};DK.forEach((k,i)=>{const h=(S.hours||{})[k];H[i]=h&&h[0]&&h[1]?[hn(h[0]),hn(h[1])]:null});
const now=fi();
// Itsenäisyyspäivä: ennakko 6.12. asti, su 6.12. "Hyvää itsenäisyyspäivää", poistuu 6.12. klo 22
const ITD=now.date==="2026-12-06"&&now.t<22,ITP=now.date<"2026-12-06"||ITD;
// Malakai 2 vuotta: synttäribuffet la 2.1.2027 klo 11–19, 12,90 €. Poistuu itsestään klo 19.
const SYN=now.date==="2027-01-02"&&now.t<19;
let EN=false;
const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
const until=o=>o&&o.on&&(!o.until||now.date<=o.until);
const CLO=S.closed||{},CLK=Object.keys(CLO).sort(),CLL=CLK[CLK.length-1]||"",CLX=!!CLL&&now.date<=CLL,fdm=d=>{const x=d.split("-");return (+x[2])+"."+(+x[1])+"."};

// --- Sisältö data.js:stä (muokataan admin.html:ssä)
if(S.hours){const order=["ma","ti","ke","to","pe","la","su"],g=[];
  order.forEach(k=>{const v=(S.hours[k]||[]).join("–"),l=g[g.length-1];if(l&&l.v===v)l.e=k;else g.push({s:k,e:k,v,h:S.hours[k]})});
  const tm=t=>t.replace(":","."),sh=t=>t.replace(":00","").replace(":",".");
  const lab=(x,m)=>x.s===x.e?m[x.s]:m[x.s]+"–"+m[x.e],val=(x,f)=>x.h&&x.h[0]?f(x.h[0])+"–"+f(x.h[1]):"Suljettu";
  const exr=CLX?`<tr class="hx-ex"><td>${CLK.length>1?(CLK[0].slice(5,7)===CLL.slice(5,7)?(+CLK[0].slice(8))+".":fdm(CLK[0]))+"–"+fdm(CLL):fdm(CLL)} (joulu)</td><td>Suljettu</td></tr>`:"";
  $$("table.hrs").forEach(t=>{t.innerHTML=g.map(x=>`<tr><td>${lab(x,DN)}</td><td>${val(x,tm)}</td></tr>`).join("")+exr});
  $$(".hline").forEach(e=>e.textContent=g.map(x=>lab(x,DS)+" "+val(x,sh)).join(", ")+".");
  const L=$('script[type="application/ld+json"]'),EK={ma:"Mo",ti:"Tu",ke:"We",to:"Th",pe:"Fr",la:"Sa",su:"Su"};
  if(L)try{const o=JSON.parse(L.textContent);o.openingHours=g.filter(x=>x.h&&x.h[0]).map(x=>(x.s===x.e?EK[x.s]:EK[x.s]+"-"+EK[x.e])+" "+x.h[0]+"-"+x.h[1]);L.textContent=JSON.stringify(o)}catch(x){}}
const B=S.buffet;
if(B){const en=a=>a.replace(/\./g,":");
  $$("table.pt").forEach(t=>{t.innerHTML=`<tr class="h"><td colspan="2" data-en="Weekdays ${esc(en(B.arki.aika))}">Arkisin klo ${esc(B.arki.aika)}</td></tr><tr><td>Pizzabuffet</td><td>${f(B.arki.pizza)}</td></tr><tr><td>Salaattibuffet</td><td>${f(B.arki.salaatti)}</td></tr>`+
    `<tr class="h"><td colspan="2" data-en="Weekends ${esc(en(B.vkl.aika))}">Viikonloppuna klo ${esc(B.vkl.aika)}</td></tr><tr><td>Pizzabuffet</td><td>${f(B.vkl.pizza)}</td></tr><tr><td>Salaattibuffet</td><td>${f(B.vkl.salaatti)}</td></tr>`+
    (B.lapset&&B.lapset.length?`<tr class="h"><td colspan="2" data-en="Children">Lapset</td></tr>`+B.lapset.map(l=>`<tr><td>${esc(l[0])}</td><td>${f(l[1])}</td></tr>`).join(""):"")});
  $$("[data-b]").forEach(e=>{const[k,p]=e.dataset.b.split(".");if(B[k]&&B[k][p]!=null)e.textContent=f(B[k][p])});
  $$("[data-bt]").forEach(e=>{const k=e.dataset.bt;if(B[k])e.textContent=B[k].aika});
  $$(".kidsrows").forEach(e=>{e.innerHTML="";(B.lapset||[]).forEach(l=>{const d=document.createElement("div");d.innerHTML="<span></span><b></b>";d.firstChild.textContent="Lapset "+l[0].replace("-vuotiaat"," v");d.lastChild.textContent=f(l[1]);e.appendChild(d)});const d=document.createElement("div");d.innerHTML="<span>Alle 3 v</span><b>maksuton</b>";e.appendChild(d)});
  {const kp=$("#kidsPrices");if(kp){if(B.lapset&&B.lapset.length)kp.textContent="Lapset: "+B.lapset.map(l=>l[0]+" "+f(l[1])).join(" · ")+(B.huom?" · "+B.huom:"");else kp.hidden=true}}
  $$('[data-k="arki"]').forEach(e=>e.textContent=f(B.arki.pizza));$$('[data-k="vkl"]').forEach(e=>e.textContent=f(B.vkl.pizza));
  const bn=$("#bufNote");if(bn){bn.textContent=B.huom||"";bn.hidden=!B.huom}}
if(SYN)$$(".h-lcard").forEach(c=>{const t=c.querySelector('[data-bt="vkl"]');if(!t)return;const q=x=>c.querySelector(x);
  t.textContent="11.00–19.00";q(".h-lday").textContent="Tänään la 2.1.";q("h3").textContent="Synttäribuffet";
  q(".h-lmain b").textContent=f(12.9);q(".h-lmain small").innerHTML="norm. <s>"+f(14.9)+"</s>";
  const d=q(".h-ldrink");if(d)d.lastChild.textContent="Sisältää hanajuoman, kahvin ja jälkiruoan";
  const w=c.parentNode;w.style.overflowAnchor="none";w.insertBefore(c,w.firstChild);w.scrollLeft=0;requestAnimationFrame(()=>w.scrollLeft=0)});
if(SYN){const k=$(".hx-kick span");if(k)k.textContent="Malakai 2 vuotta"}
if(S.dailyPrice)$$(".dp").forEach(e=>e.textContent=f(S.dailyPrice));
{const a=$("#ann");if(a){
  const I={fork:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3v6a3 3 0 0 0 3 3v9M10 3v6M7 3v6M14 3l7 7M21 3l-7 7M17.5 6.5 9 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    heart:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    tag:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="7.5" cy="7.5" r="1.5" fill="currentColor"/></svg>',
    star:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6zM18 13l.8 2.2L21 16l-2.2.8L18 19l-.8-2.2L15 16l2.2-.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'};
  const L=[],h=H[now.dow],wk=now.dow===0||now.dow===6,b=S.buffet&&S.buffet[wk?"vkl":"arki"];
  if(SYN)L.push({i:"star",t:"Malakai 2 vuotta! Buffet tänään klo 11–19 · 12,90 €",l:"index.html#lounas"});
  else if(b)L.push({i:"fork",t:"Pizzabuffet "+(wk?"la–su":"ma–pe")+" klo "+b.aika+" · "+f(b.pizza),l:"index.html#lounas"});
  (S.offers||[]).filter(o=>o.on&&(!o.until||now.date<=o.until)&&(!o.from||now.date>=o.from)).forEach(o=>{const d=o.until?o.until.split("-"):null;L.push({i:"tag",t:o.title+(o.price?" "+o.price:"")+(d?" · "+(+d[2])+"."+(+d[1])+". asti":""),l:"index.html#tarjoukset"})});
  if(S.ann&&until(S.ann)&&!(document.body.classList.contains("home")&&/pikkujoulu/i.test(S.ann.text||"")))L.push({i:"heart",t:S.ann.text.replace(/\s*·?\s*Varaa pöytä\s*→?\s*$/,""),l:S.ann.link||"index.html#lounas"});
  if(now.date>="2026-12-01"&&now.date<="2026-12-31"&&!document.body.classList.contains("home"))L.unshift({i:"star",t:"Joulukuu: pääruuat −10 % nettitilauksissa · Tilaa netistä",l:"tilaa.html"}); // etusivulla etu näkyy nauhassa ja pallossa
  if(ITP&&!document.body.classList.contains("home"))L.unshift({i:"star",t:ITD?"Hyvää itsenäisyyspäivää! Tänään pizzabuffet klo 12–19 · 13,90 € · Varaa pöytä":"Itsenäisyyspäivä su 6.12. · Pizzabuffet klo 12–19 · 13,90 € (norm. 14,90 €) · Varaa pöytä",l:"index.html#varaa"});
  if(now.date<="2026-12-23"&&!document.body.classList.contains("home"))L.push({i:"star",t:"Pikkujoulut Malakaissa · pienille ja isoille porukoille",l:"pikkujoulut.html"});
  if(CLX&&S.closedNote)L.unshift({i:"star",t:S.closedNote,l:"index.html#aukiolo"});
  if(!L.length){a.hidden=true}else{let k=0;const show=()=>{const x=L[k%L.length];a.classList.remove("in");setTimeout(()=>{a.innerHTML='<span class="annin">'+I[x.i]+'<span></span></span>';a.querySelector(".annin span").textContent=x.t;a.href=x.l;a.classList.add("in")},L.length>1?250:0);k++};
    show();if(L.length>1&&!matchMedia("(prefers-reduced-motion: reduce)").matches)setInterval(show,4500)}}}
{const ev=$("#isanpaiva");if(ev&&S.event){if(until(S.event)){$("#evT").textContent=S.event.title;$("#evX").textContent=S.event.text}else ev.hidden=true}}
{const ol=$("#offerList"),os=$("#tarjoukset");if(ol&&os){const L=(S.offers||[]).filter(o=>o.on&&(!o.until||now.date<=o.until)&&(!o.from||now.date>=o.from));
  const E=t=>String(t??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  L.forEach(o=>{const pz=/\d+\s*pizza/i.test(o.title+" "+(o.text||"")),img=pz?"media/tilaa/tarjous-3-pizzaa.webp?v=13":(o.image||""),u=o.until?(+o.until.slice(8))+"."+(+o.until.slice(5,7))+".":"";
    const href=pz?"tilaa.html?tarjous="+encodeURIComponent(o.title)+"#tarjoukset":(o.link||"tel:+358453537000");
    const c=document.createElement("div");c.className="h-off2";
    c.innerHTML=`<a class="ho-img" href="${E(href)}" tabindex="-1" aria-hidden="true">${img?`<img src="${E(img)}" alt="" loading="lazy">`:""}</a><div class="ho-tx"><b>${E(o.title)}</b>${o.price?`<span class="ho-pr">${E(o.price)}</span>`:""}${o.was?`<s>${E(o.was)}</s>`:""}${u||/nouto/i.test(o.text||"")?`<small>${u?"Voimassa "+u+" asti":""}${u&&/nouto/i.test(o.text||"")?" · ":""}${/nouto/i.test(o.text||"")?"vain nouto":""}</small>`:""}${o.text?`<p>${E(o.text)}</p>`:""}</div><a class="ho-btn" href="${E(href)}">Tilaa <span aria-hidden="true">→</span></a>`;
    ol.appendChild(c)});
  os.hidden=!L.length}}
{const pi=$("#popImg");if(pi&&S.popup&&S.popup.card){pi.src=S.popup.card}}
// Ponnahduskortti: itsenäisyyspäivän ja pikkujoulujen kortit vuorottelevat 6.12. klo 22 asti, sen jälkeen vain pikkujoulut
let popRot=null;
{const pop=$("#pop");if(pop){const q=c=>pop.querySelector(c),pi=$("#popImg"),b=$("#popB");
  const get=()=>({src:pi&&pi.getAttribute("src"),w:pi&&pi.width,alt:pi&&pi.alt,lab:pop.getAttribute("aria-label"),k:q(".pjk")&&q(".pjk").textContent,h:q("h2")&&q("h2").innerHTML,t:q(".pjt")&&q(".pjt").textContent,href:b&&b.getAttribute("href"),bh:b&&b.innerHTML});
  const set=o=>{if(pi){pi.src=o.src;if(o.w)pi.width=o.w;pi.alt=o.alt}pop.setAttribute("aria-label",o.lab);if(q(".pjk"))q(".pjk").textContent=o.k;if(q("h2"))q("h2").innerHTML=o.h;if(q(".pjt"))q(".pjt").textContent=o.t;if(b){b.href=o.href;b.innerHTML=o.bh}};
  if(SYN)set({src:"media/kuvat/buffet-lamminruoat.jpg?hq=1",alt:"Malakai Ravintolan pizzabuffet",lab:"Malakai 2 vuotta – synttäribuffet tänään",k:"Malakai 2 vuotta",h:"Synttäribuffet <em>12,90 €</em>",t:"Tänään klo 11–19 · norm. 14,90 €. Mukana hanajuoma, kahvi ja jälkiruoka.",href:"index.html#varaa",bh:'Varaa pöytä <span aria-hidden="true">→</span>'});
  if(ITP){const pj=get(),it={src:"media/itsenaisyyspaiva.jpg?v=10",w:960,alt:"Itsenäisyyspäivä su 6.12.2026 Malakai Ravintolassa: pizzabuffet klo 12–19, 13,90 € (norm. 14,90 €). Varaa pöytäsi: 045 353 7000.",lab:"Itsenäisyyspäivä 6.12.",k:ITD?"🇫🇮 Hyvää itsenäisyyspäivää!":"🇫🇮 Itsenäisyyspäivä su 6.12.",h:"Pizzabuffet <em>13,90 €</em>",t:(ITD?"Tänään klo 12–19":"Klo 12–19")+" · norm. 14,90 €. Varaa netissä tai soita 045 353 7000.",href:"index.html#varaa",bh:'Varaa pöytä <span aria-hidden="true">→</span>'};
    const S2=[it];let i=0;new Image().src=pj.src;set(it);
    const dots=document.createElement("div");dots.style.cssText="display:flex;gap:6px;margin-top:8px";
    const ds=S2.map((_,k)=>{const d=document.createElement("button");d.type="button";d.setAttribute("aria-label","Kortti "+(k+1));d.style.cssText="width:8px;height:8px;border-radius:50%;border:0;padding:0;cursor:pointer;background:"+(k?"#555":"#E3A51C");d.onclick=()=>go(k,true);dots.appendChild(d);return d});
    if(q(".pjb")&&S2.length>1)q(".pjb").appendChild(dots);pop.style.transition="opacity .25s";
    let tm=null;const go=(k,user)=>{if(k===i)return;i=k;pop.style.opacity="0";setTimeout(()=>{set(S2[i]);ds.forEach((d,n)=>d.style.background=n===i?"#E3A51C":"#555");pop.style.opacity="1"},250);if(user)stop()};
    const stop=()=>{if(tm){clearInterval(tm);tm=null}};
    popRot={start:()=>{if(!tm)tm=setInterval(()=>go((i+1)%S2.length),7000)},stop};}}}

// --- Yläpalkki, valikko
const tb=$("#topbar");if(tb){const sc=()=>tb.classList.toggle("solid",scrollY>40||document.body.dataset.solid);addEventListener("scroll",sc,{passive:true});sc()}
try{const k=Object.keys(localStorage).find(k=>/^sb-.*-auth-token$/.test(k));const a=document.getElementById("acc");if(a&&k&&JSON.parse(localStorage.getItem(k)||"null")){a.classList.add("in");a.setAttribute("aria-label","Oma tili (kirjautunut)")}}catch(e){}
const bg=$("#burger"),nav=$("#nav");if(bg){bg.onclick=()=>{const o=nav.classList.toggle("open");bg.setAttribute("aria-expanded",o)};nav.addEventListener("click",e=>{if(e.target.tagName==="A")nav.classList.remove("open")})}

// --- Kielenvaihto FI/EN
function setLang(en){EN=en;document.documentElement.lang=en?"en":"fi";
  $$("[data-en]").forEach(e=>{if(!e.dataset.fi)e.dataset.fi=e.innerHTML;e.innerHTML=en?e.dataset.en:e.dataset.fi});
  $$(".lang button").forEach(b=>b.classList.toggle("on",(b.dataset.l==="en")===en));
  try{localStorage.setItem("lang",en?"en":"fi")}catch(x){}}
$$(".lang button").forEach(b=>b.onclick=()=>setLang(b.dataset.l==="en"));
try{if(localStorage.getItem("lang")==="en")setLang(true)}catch(x){}

// --- Yrityksille / seuroille: avautuvat kortit lounaan alla
(function(){const bs=$$(".bz-t");if(!bs.length)return;const set=id=>bs.forEach(b=>{const on=b.dataset.bz===id,p=document.getElementById(b.dataset.bz);b.setAttribute("aria-expanded",on);if(p)p.hidden=!on});
  bs.forEach(b=>b.onclick=()=>set(b.getAttribute("aria-expanded")==="true"?"":b.dataset.bz));
  if(location.hash==="#yritykset")set("bzYr")})();

// --- Aukiolo
(function(){const d=$("#dot");if(!d)return;const h=CLO[now.date]?null:H[now.dow],on=!!h&&now.t>=h[0]&&now.t<h[1];d.classList.toggle("on",on);
  $("#open").textContent=on?"Avoinna nyt":CLO[now.date]?"Suljettu tänään ("+CLO[now.date]+")":"Suljettu juuri nyt"})();

// --- Ponnahdusikkuna (asetukset data.js:ssä)
const pop=$("#pop");
let popSeen=false;try{popSeen=sessionStorage.getItem("popSeen")==="1";sessionStorage.setItem("popSeen","1")}catch(e){}
if(pop&&(SYN||until(S.popup)&&ITP)&&!popSeen){ // pikkujoulut poistettu etusivulta: kortti vain itsenäisyyspäivälle
const close=()=>{pop.hidden=true;if(popRot)popRot.stop()};
  // Kortti nousee alakulmaan 6 s jälkeen tai kun sivua vieritetään. Se ei peitä sivua eikä estä vierittämistä.
  let shown=false;const show=()=>{if(shown)return;shown=true;removeEventListener("scroll",onSc);pop.hidden=false;if(popRot)popRot.start()};
  const onSc=()=>{if(scrollY>innerHeight*.9)show()};addEventListener("scroll",onSc,{passive:true});setTimeout(show,SYN?2000:6000);
  $("#popX").onclick=close;$("#popB").addEventListener("click",close);
  addEventListener("keydown",e=>{if(e.key==="Escape"&&!pop.hidden)close()})}

// --- Ruokalista
const M=window.MENU,SL={"Pizza":"pizza","Kebab":"kebab","Kana":"kana","Sticky Fingers":"sticky-fingers","Wings":"wings","Burgerit":"burgerit","Lisukkeet":"lisukkeet","Dipit ja juomat":"dipit-juomat"};
const price=i=>i[4]||f(i[2])+(i[3]?" / "+f(i[3]):"");
function rows(k,el){const s=M[k];el.textContent="";
  s.items.forEach(i=>{const r=document.createElement("div");r.className="row";r.innerHTML="<div><strong></strong>"+(i[1]?"<span></span>":"")+"</div><em></em>";
    r.querySelector("strong").textContent=i[0];if(i[1])r.querySelector("span").textContent=i[1];r.querySelector("em").textContent=price(i);el.appendChild(r)});
  return s.note}
const mAll=$("#menuAll");
if(mAll){const keys=(mAll.dataset.keys||Object.keys(M).join(",")).split(",");
  keys.forEach(k=>{const sec=document.createElement("section");sec.className="msec";sec.id=SL[k];sec.innerHTML='<h2></h2><p class="lead"></p><div class="lst"></div><div class="note" hidden></div>';
    sec.querySelector("h2").textContent=k==="Wings"?"Hot Wings":k;const n=rows(k,sec.querySelector(".lst"));
    const nt=sec.querySelector(".note");if(n){nt.hidden=false;nt.textContent=n}sec.querySelector(".lead").remove();mAll.appendChild(sec)});
  const q=$("#q");if(q)q.oninput=()=>{const v=q.value.trim().toLowerCase();$$("#menuAll .row").forEach(r=>r.hidden=v&&!r.textContent.toLowerCase().includes(v));
    $$("#menuAll .msec").forEach(s=>s.hidden=v&&![...s.querySelectorAll(".row")].some(r=>!r.hidden))}}

// --- Päivän pizza
const D=DK.map(k=>{const x=(S.daily||{})[k]||{};return[k,DN[k],x.name||"",x.img||"media/pizza-"+k+".png"]});
const wk=$("#week");
if(wk){[1,2,3,4,5,6,0].forEach(i=>{const d=D[i],a=document.createElement("div");a.className="day"+(i===now.dow?" now":"");
    a.innerHTML='<img alt="" width="78" height="78" loading="lazy"><small></small><b></b>';a.querySelector("img").src=d[3];a.querySelector("small").textContent=d[1];a.querySelector("b").textContent=d[2];wk.appendChild(a)});
  const t=D[now.dow],x=M.Pizza.items.find(i=>i[0].toLowerCase()===t[2].toLowerCase());
  $("#tdName").textContent=t[2];$("#tdDesc").textContent=x?x[1]:"";$("#tdImg").src=t[3];$("#tdImg").alt=t[2]+"-pizza";$("#tdLbl").textContent="Tänään · "+t[1]}

// --- Galleria
const gl=$("#gal");if(gl)gl.addEventListener("click",e=>{if(e.target.tagName!=="IMG")return;const l=document.createElement("div");l.className="lb";l.innerHTML="<img>";l.firstChild.src=e.target.src;l.firstChild.alt=e.target.alt;l.onclick=()=>l.remove();document.body.appendChild(l)});
addEventListener("keydown",e=>{if(e.key==="Escape")$$(".lb").forEach(l=>l.remove())});

// --- Varaus
let FN=null;
const post=async body=>{if(!API)throw new Error("Ei yhteyttä");let r,last;
  for(const n of FN?[FN]:["public","Public"]){try{r=await fetch(C.url+"/functions/v1/"+n,{method:"POST",headers:{"Content-Type":"application/json",apikey:C.anon,Authorization:"Bearer "+C.anon},body:JSON.stringify(body)})}catch(x){last=x;r=null;continue}
    if(r.status!==404){FN=n;break}}
  if(!r)throw last||new Error("Failed to fetch");
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error((j.error||j.message||j.msg||"Virhe")+" · koodi "+r.status);return j};
// Kävijälaskuri (ei evästeitä)
if(API&&/malakairavintola\.fi$/.test(location.hostname)&&navigator.doNotTrack!=="1"&&!/admin|tulostus/.test(location.pathname))
  {let q="";try{const u=new URLSearchParams(location.search);q=u.get("qr")!==null?"qr":(u.get("utm_source")||u.get("src")||"")}catch(e){}
  setTimeout(()=>post({action:"hit",p:location.pathname,r:document.referrer,q}).catch(()=>{}),800);}
  // Nappien painallukset tilastoihin (Tilaa, Varaa pöytä, Soita, Reitti, Lahjakortti) – ei henkilötietoja
  {const sentK={};document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a[href]");if(!a)return;const h=a.getAttribute("href")||"";
    const k=/^tel:/.test(h)?"soita":/tilaa\.html/.test(h)?"tilaa":/#varaa|pikkujoulut\.html#varaa/.test(h)?"varaa":/maps|google\.[a-z]+\/maps|maps\.app/.test(h)?"reitti":/lahjakortti\.html/.test(h)?"lahjakortti":"";
    if(!k||sentK[k]>=3)return;sentK[k]=(sentK[k]||0)+1;
    try{fetch(API,{method:"POST",keepalive:true,headers:{"Content-Type":"application/json",apikey:C.anon||"",Authorization:"Bearer "+(C.anon||"")},body:JSON.stringify({action:"click",k,p:location.pathname})}).catch(()=>{})}catch(err){}},{capture:true,passive:true})}
const busy=(f,on,txt)=>{const b=f.querySelector("button[type=submit]");if(!b.dataset.t)b.dataset.t=b.innerHTML;b.disabled=on;b.innerHTML=on?txt:b.dataset.t};
const rf=$("#resForm");
const PJ=rf&&rf.dataset.kind==="pikkujoulu";
if(rf){const g=rf.g;if(PJ){for(let i=2;i<=30;i++)g.add(new Option(i+" henkilöä",i));g.add(new Option("Yli 30 henkilöä","31"));g.value=10}else{for(let i=1;i<=20;i++)g.add(new Option(i+(i==1?" vieras":" vierasta"),i));g.value=2}
  rf.d.min=now.date;
  const slots=()=>{const t=rf.t;t.textContent="";t.add(new Option("Valitse aika",""));if(!rf.d.value)return;
    const dow=new Date(rf.d.value+"T12:00:00").getDay();if(CLO[rf.d.value]){t.options[0].text="Suljettu ("+CLO[rf.d.value]+")";return}if(!H[dow]){t.options[0].text="Suljettu tänä päivänä";return}const[a,b]=H[dow],min=rf.d.value===now.date?now.t+.5:0;
    for(let x=a;x<=b-1;x+=.5){if(x<min)continue;const h=Math.floor(x),m=x%1?"30":"00",v=`${String(h).padStart(2,"0")}:${m}`;t.add(new Option(v,v))}
    if(t.options.length===1)t.options[0].text="Ei vapaita aikoja tänään"};
  rf.d.onchange=slots;slots();
  const err=$("#resErr");
  rf.onsubmit=async e=>{e.preventDefault();const v=e.target;err.hidden=true;busy(rf,true,"Lähetetään…");
    const big=v.g.value==="31",note=PJ?["PIKKUJOULUT",v.c&&v.c.value.trim(),big?"yli 30 hlö":"",v.m.value.trim()].filter(Boolean).join(" · "):v.m.value;
    try{await post({action:"reserve",n:v.n.value,e:v.e.value,p:v.p.value,g:big?30:v.g.value,d:v.d.value,t:v.t.value,m:note.slice(0,300),news:v.news.checked,website:v.website.value});
      const dd=v.d.value.split("-").reverse().join("."),d=$("#resDone");
      $("#resTxt").textContent=PJ?`Kiitos ${v.n.value.split(" ")[0]}! Pikkujoulujen tarjouspyyntö ${dd} klo ${v.t.value} (${big?"yli 30":v.g.value} hlö) on vastaanotettu. Otamme yhteyttä puhelimitse tai sähköpostilla ${v.e.value}.`:`Kiitos ${v.n.value.split(" ")[0]}! Varauspyyntösi ${dd} klo ${v.t.value} (${v.g.value} hlö) on vastaanotettu. Saat vahvistuksen sähköpostiisi ${v.e.value}, kun olemme käsitelleet varauksen.`;
      rf.hidden=true;d.hidden=false;d.scrollIntoView({block:"center",behavior:"smooth"})}
    catch(x){err.textContent="Varauksen lähetys ei onnistunut. Yritä uudelleen tai soita 045 353 7000. ("+(x.message==="Failed to fetch"||x.message==="Load failed"?"ei yhteyttä palvelimeen":x.message)+")";err.hidden=false}
    finally{busy(rf,false)}}}

// --- Uutiskirje
const nf=$("#nlForm");
if(nf)nf.onsubmit=async e=>{e.preventDefault();const v=e.target,d=$("#nlDone");busy(nf,true,"Lähetetään…");
  try{await post({action:"subscribe",e:v.e.value,n:v.n.value,website:v.website.value});nf.hidden=true;d.textContent="Kiitos! Olet nyt uutiskirjeen tilaaja.";d.hidden=false}
  catch(x){d.textContent="Tilaus ei onnistunut. Yritä hetken päästä uudelleen.";d.hidden=false}finally{busy(nf,false)}};

// --- Pääkuvan diaesitys
{const sl=$$(".hx-s"),dw=$(".hx-dots");if(sl.length>1&&dw){let k=0,t;const go=n=>{sl[k].classList.remove("on");dw.children[k].classList.remove("on");k=(n+sl.length)%sl.length;sl[k].classList.add("on");dw.children[k].classList.add("on")};
  sl.forEach((_,n)=>{const b=document.createElement("button");b.type="button";b.setAttribute("aria-label","Kuva "+(n+1));if(!n)b.className="on";b.onclick=()=>{go(n);re()};dw.appendChild(b)});
  const re=()=>{clearInterval(t);if(!matchMedia("(prefers-reduced-motion: reduce)").matches)t=setInterval(()=>go(k+1),6000)};
  $(".hx-prev").onclick=()=>{go(k-1);re()};$(".hx-next").onclick=()=>{go(k+1);re()};re()}}

// --- Vuosiluku alatunnisteeseen
$$(".cy").forEach(e=>e.textContent=new Date().getFullYear());

// --- Videot
// Kaikki videot pyörivät jatkuvasti loopilla (äänettä).
{const vids=$$("video");
const go=v=>{v.muted=true;v.loop=true;if(v.paused){const p=v.play();if(p&&p.catch)p.catch(()=>{})}};
vids.forEach(v=>{v.muted=true;v.setAttribute("muted","");v.loop=true;v.playsInline=true;
v.addEventListener("ended",()=>{v.currentTime=0;go(v)});
v.addEventListener("pause",()=>{if(!document.hidden)setTimeout(()=>go(v),300)});
v.addEventListener("canplay",()=>go(v),{once:true});go(v)});
const all=()=>vids.forEach(go);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)all()});
["touchstart","click","scroll"].forEach(e=>addEventListener(e,all,{passive:true,once:true}));
addEventListener("pageshow",all);}
})();

// --- Tilaa uudelleen (kirjautunut asiakas, etusivu)
(function(){const el=document.getElementById("reord");if(!el)return;let L=null,inn=false;
  try{inn=!!Object.keys(localStorage).find(k=>/^sb-.*-auth-token$/.test(k)&&localStorage.getItem(k));L=JSON.parse(localStorage.getItem("mk_last")||"null")}catch(e){}
  if(!L||!L.items||!L.items.length)return;
  const esc=t=>String(t??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  const d=new Date(L.date),days=Math.round((Date.now()-d)/864e5),when=days<1?"tänään":days===1?"eilen":days+" päivää sitten";
  const imgs=L.items.slice(0,3).map(i=>i.img?`<img src="${esc(i.img)}" alt="" loading="lazy">`:`<span class="ph"><img src="media/logo-malakai.svg" alt=""></span>`).join("");
  const names=L.items.map(i=>(i.q>1?i.q+" × ":"")+i.n).join(", ");
  el.innerHTML=`<div class="wrap"><div class="ro-card"><div class="ro-img">${imgs}</div><div class="ro-tx"><small>${L.name?"Tervetuloa takaisin, "+esc(L.name)+"!":"Tervetuloa takaisin!"}</small><b>Tilaa sama uudelleen?</b><span>${esc(names)}</span><em>Edellinen tilaus ${when}</em></div><div class="ro-act"><button class="btn r" type="button" id="roGo">Tilaa uudelleen</button><a href="tili.html">Omat tilaukset →</a></div></div></div>`;
  el.hidden=false;
  document.getElementById("roGo").onclick=()=>{try{const c=JSON.parse(localStorage.getItem("mk_cart")||"[]");L.items.forEach(i=>{const x={...i};delete x.img;c.push(x)});localStorage.setItem("mk_cart",JSON.stringify(c))}catch(e){}location.href="tilaa.html"};
})();

// --- Joulun aukiolo -ponnahdus: näkyy 25.12. loppuun asti, kerran istunnossa
(function(){const now={date:new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Helsinki"}).format(new Date())};if(now.date>"2026-12-25"||/admin|kauppias|tabletti|passi/.test(location.pathname)||/[?&]qr=/.test(location.search))return;
  try{if(sessionStorage.getItem("xmasPop")==="1")return;sessionStorage.setItem("xmasPop","1")}catch(e){}
  const day=now.date==="2026-12-24"||now.date==="2026-12-25";
  const st=document.createElement("style");st.textContent=`
.xm-bg{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:18px;opacity:0;transition:opacity .35s}
.xm-bg.on{opacity:1}
.xm{position:relative;width:100%;max-width:360px;max-height:calc(100dvh - 36px);overflow:auto;background:radial-gradient(120% 70% at 50% 0%,rgba(125,74,30,.45),transparent 60%),#0d0b08;border:1px solid rgba(214,166,64,.55);border-radius:22px;padding:22px 22px 18px;color:#fff;text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.7);transform:translateY(24px) scale(.96);transition:transform .45s cubic-bezier(.2,.9,.25,1.1);font-family:Inter,system-ui,sans-serif}
.xm-bg.on .xm{transform:none}
.xm::before{content:"";position:absolute;inset:7px;border:1px solid rgba(214,166,64,.22);border-radius:16px;pointer-events:none}
.xm-x{position:absolute;top:6px;right:8px;width:38px;height:38px;border:0;background:none;color:#bdb3a2;font-size:28px;line-height:1;cursor:pointer;z-index:2}
.xm-lg b{display:block;font-family:"Playfair Display",Georgia,serif;font-weight:500;font-size:20px;line-height:1}
.xm-lg i{display:block;font-style:normal;font-size:9px;letter-spacing:.45em;color:#d6a640;font-weight:700;margin-top:4px}
.xm-k{margin:14px 0 0;font-size:11px;font-weight:700;letter-spacing:.32em;color:#d6a640}
.xm h2{margin:4px 0 0;white-space:nowrap;font-variant-numeric:lining-nums;font-family:"Playfair Display",Georgia,serif;font-style:italic;font-weight:500;font-size:clamp(22px,6.4vw,27px);color:#efe3cb;line-height:1.2}
.xm-t{list-style:none;margin:14px 0 0;padding:0;border-top:1px solid rgba(255,255,255,.1)}
.xm-t li{display:flex;justify-content:space-between;align-items:center;padding:9px 2px;border-bottom:1px solid rgba(255,255,255,.1);font-size:14px;text-align:left;line-height:1.25}
.xm-t small{display:block;color:#9d968c;font-size:11.5px;margin-top:1px}
.xm-t .c{font-family:Anton,Impact,sans-serif;font-size:17px;letter-spacing:.04em;color:#e2574c}
.xm-t .o{font-family:Anton,Impact,sans-serif;font-size:17px;letter-spacing:.04em;color:#fff}
.xm-p{margin:12px 0 0;font-size:13px;color:#cfc6b8;line-height:1.45}
.xm-a{display:flex;gap:10px;margin-top:14px}
.xm-a a,.xm-a button{flex:1;border-radius:12px;padding:11px 10px;font:700 14px Inter,system-ui,sans-serif;cursor:pointer;text-decoration:none;text-align:center}
.xm-a button{background:#d6a640;color:#140f08;border:0}
.xm-a a{background:transparent;color:#efe3cb;border:1px solid rgba(214,166,64,.55)}`;
  document.head.appendChild(st);
  const bg=document.createElement("div");bg.className="xm-bg";bg.innerHTML=`<div class="xm" role="dialog" aria-modal="true" aria-labelledby="xmH">
<button class="xm-x" aria-label="Sulje">×</button>
<div class="xm-lg"><b>Malakai</b><i>RAVINTOLA</i></div>
<p class="xm-k">JOULUN AUKIOLO</p>
<h2 id="xmH">${day?"Hyvää joulua!":"Jouluna olemme kiinni"}</h2>
<ul class="xm-t">
<li><span>To 24.12.<small>Jouluaatto</small></span><span class="c">SULJETTU</span></li>
<li><span>Pe 25.12.<small>Joulupäivä</small></span><span class="c">SULJETTU</span></li>
<li><span>La 26.12.<small>Tapaninpäivä</small></span><span class="o">11–21</span></li>
<li><span>Su 27.12.</span><span class="o">12–20</span></li>
</ul>
<p class="xm-p">${day?"Olemme kiinni tänään. ":""}Tapaninpäivästä lähtien palvelemme taas normaalisti – buffet, nettitilaus ja pöytävaraus.<br>Kiitos ja rauhallista joulua! 🎄</p>
<div class="xm-a"><button type="button">Selvä</button><a href="lahjakortti.html">Lahjakortti →</a></div></div>`;
  const close=()=>{bg.classList.remove("on");setTimeout(()=>bg.remove(),350)};
  bg.addEventListener("click",e=>{if(e.target===bg||e.target.closest(".xm-x")||e.target.matches(".xm-a button"))close()});
  addEventListener("keydown",e=>{if(e.key==="Escape")close()});
  setTimeout(()=>{document.body.appendChild(bg);requestAnimationFrame(()=>requestAnimationFrame(()=>bg.classList.add("on")))},1200);
})();
