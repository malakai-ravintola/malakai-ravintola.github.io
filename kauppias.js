// Malakai Kauppias – oma tilausportaali. Vain omistajan tunnuksella.
(function(){
"use strict";
const OWNER="hardi7fateh@hotmail.com",C=window.MALAKAI||{},SITE=window.SITE||{},TZ="Europe/Helsinki";
const $=s=>document.querySelector(s);
const mk=(t,a,...k)=>{const e=document.createElement(t);if(a)for(const[x,v]of Object.entries(a)){if(x==="class")e.className=v;else if(x==="text")e.textContent=v;else if(x.startsWith("on"))e[x]=v;else if(v!==false&&v!=null)e.setAttribute(x,v===true?"":v)}k.flat().forEach(c=>c!=null&&c!==false&&e.append(c));return e};
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
let toastT;function toast(t,bad){const e=$("#toast");e.textContent=t;e.className="toast"+(bad?" bad":"");e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,bad?6000:3000)}
const act=(t,fn,c)=>mk("button",{class:"btn "+(c||""),text:t,onclick:async ev=>{const b=ev.currentTarget;b.disabled=true;try{await fn()}catch(e){toast(e.message||String(e),true)}finally{b.disabled=false}}});
const lab=(t,el)=>mk("label",{class:"f"},t,el);
const eur=n=>Number(n||0).toFixed(2).replace(".",",")+" €";
const eur0=n=>Math.round(Number(n||0)).toLocaleString("fi-FI")+" €";
const fe2=n=>Number(n||0).toFixed(2).replace(".",",");
const VATP=13.5,vatOf=t=>Math.round(t*VATP/(100+VATP)*100)/100;
const hm=d=>new Date(d).toLocaleTimeString("fi-FI",{timeZone:TZ,hour:"2-digit",minute:"2-digit"}).replace(".",":");
const hDate=d=>new Date(d).toLocaleDateString("en-CA",{timeZone:TZ});
const hToday=()=>hDate(new Date());
const addDays=(d,n)=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
const fd=d=>{const [y,m,dd]=String(d).split("-");return +dd+"."+ +m+"."+y};
const WD=["su","ma","ti","ke","to","pe","la"],WDL={ma:"Maanantai",ti:"Tiistai",ke:"Keskiviikko",to:"Torstai",pe:"Perjantai",la:"Lauantai",su:"Sunnuntai"};
const wd=d=>WD[new Date(d+"T12:00:00").getDay()];
const pct=(a,b)=>b?Math.round((a-b)/b*100):(a?100:0);
const dl=(name,txt)=>saveFile(new Blob(["\ufeff"+txt],{type:"text/csv;charset=utf-8"}),name);
const q=x=>'"'+String(x??"").replace(/"/g,'""')+'"';

// ---------- Kirjautuminen
let SB=null;
if(!C.url||!window.supabase){$("#m").append(mk("div",{class:"card login"},mk("h2",{text:"Yhteys puuttuu"}),mk("p",{class:"mut",text:"Kirjautumista ei voitu ladata. Tarkista nettiyhteys ja päivitä sivu."})));return}
SB=supabase.createClient(C.url,C.anon);
const isOwner=s=>!!s&&String(s.user?.email||"").toLowerCase()===OWNER;
function loginView(){document.body.classList.remove("in");$("#mn").hidden=true;$("#av").hidden=true;$("#dr").hidden=true;$("#ttl").textContent="Malakai Kauppias";
  const em=mk("input",{type:"email",autocomplete:"username",required:true}),pw=mk("input",{type:"password",autocomplete:"current-password",required:true}),b=mk("button",{class:"btn y",text:"Kirjaudu",style:"width:100%"});
  const f=mk("form",{class:"card login"},mk("h2",{text:"Kirjaudu kauppiasportaaliin"}),mk("p",{class:"mut",text:"Vain Malakai Ravintolan omistajalle."}),lab("Sähköposti",em),lab("Salasana",pw),b);
  f.onsubmit=async e=>{e.preventDefault();b.disabled=true;const {data,error}=await SB.auth.signInWithPassword({email:em.value.trim(),password:pw.value});
    if(error||!isOwner(data?.session)){if(!error)await SB.auth.signOut({scope:"local"});b.disabled=false;pw.value="";return toast("Kirjautuminen epäonnistui",true)}location.reload()};
  $("#m").textContent="";$("#m").append(f);em.focus()}
SB.auth.onAuthStateChange(ev=>{if(ev==="SIGNED_OUT")location.reload()});
SB.auth.getSession().then(async({data})=>{if(!isOwner(data.session)){if(data.session)await SB.auth.signOut({scope:"local"});return loginView()}boot()});

async function api(action,d,again){const{data:{session}}=await SB.auth.getSession();if(!session)throw new Error("Kirjaudu uudelleen");
  const r=await fetch(C.url+"/functions/v1/admin",{method:"POST",headers:{"Content-Type":"application/json",apikey:C.anon,Authorization:"Bearer "+session.access_token},body:JSON.stringify({action,...d})});
  const j=await r.json().catch(()=>({}));
  if(r.status===401&&!again){const{data:rf,error:re}=await SB.auth.refreshSession();if(!re&&rf?.session)return api(action,d,true);await SB.auth.signOut({scope:"local"}).catch(()=>{});location.reload();throw new Error("Kirjaudu uudelleen")}
  if(!r.ok)throw new Error(j.error||"Virhe "+r.status);return j}

// ---------- Tila
let view=(location.hash||"#koti").slice(1),ORD=null,OCFG={},CUS=null,period="d",oSound=ls.get("ord_sound")==="1",oAC=null,oSeen=new Set(),oWake=null,oShowDone=false,repM=null,REP=null,repKey="";
const IC={
 koti:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 tilaukset:'<path d="M6 3h12l1 4H5zM5 7h14v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM9 11h6M9 15h6"/>',
 myynti:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 varaukset:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 buffet:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M15 6v12" stroke-dasharray="2 2"/><path d="M7 10h4M7 14h3"/>',
 tilastot:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 tuotteet:'<path d="M4 6h16M4 12h16M4 18h10"/>',
 lahjakortit:'<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-1.5-3-5-3.5-5-1s3 1 5 1c2 0 5 .5 5-1s-3.5-2-5 1"/>',
 kampanjat:'<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12"/>',
 asiakkaat:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 4 6"/>',
 yritys:'<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/>',
 ext:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'};
const svg=k=>{const s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("fill","none");s.setAttribute("stroke","currentColor");s.setAttribute("stroke-width","1.8");s.setAttribute("stroke-linecap","round");s.setAttribute("stroke-linejoin","round");s.innerHTML=IC[k];return s};
const NAV=[["koti","Koti"],["tilaukset","Tilaukset"],["varaukset","Pöytävaraukset"],["myynti","Myyntiraportit"],["tuotteet","Tuotteet"],["kampanjat","Kampanjat"],["lahjakortit","Lahjakortit"],["asiakkaat","Asiakkaat"],["buffet","Buffetliput"],["tilastot","Kävijätilastot"],["yritys","Yritystiedot"]];
const TITLE={koti:"Hei Hardi!",tilaukset:"Tilaukset",myynti:"Myyntiraportit",tuotteet:"Tuotteet",kampanjat:"Kampanjat",lahjakortit:"Lahjakortit",asiakkaat:"Asiakkaat",buffet:"Buffetliput ja lounaspassit",varaukset:"Pöytävaraukset",tilastot:"Kävijätilastot",yritys:"Yritystiedot"};

function boot(){document.body.classList.add("in");
  $("#mn").onclick=()=>$("#dr").classList.add("open");$("#drx").onclick=()=>$("#dr").classList.remove("open");
  $("#av").onclick=()=>go("yritys");$("#lo").onclick=()=>SB.auth.signOut({scope:"local"});
  addEventListener("hashchange",()=>{const v=location.hash.slice(1);if(v&&v!==view){view=v;render()}});
  ordLoad().then(render).catch(e=>{toast(e.message,true);ORD=[];render()});
  setInterval(()=>{if(!document.hidden||view==="tilaukset")ordLoad().catch(()=>{})},10000);
  setInterval(()=>{if(ORD&&ORD.some(o=>o.status==="uusi"))beep()},4000);
  render()}
function go(v){view=v;if(location.hash!=="#"+v)history.replaceState(null,"","#"+v);$("#dr").classList.remove("open");render();scrollTo(0,0)}
function nav(){const n=$("#nav");n.textContent="";const nw=ORD?ORD.filter(o=>o.status==="uusi").length:0;
  n.append(mk("small",{text:"Malakai Ravintola"}));
  NAV.forEach(([k,t])=>{const a=mk("a",{href:"#"+k,class:k===view?"on":"",onclick:e=>{e.preventDefault();go(k)}},svg(k),t,k==="tilaukset"&&nw?mk("span",{class:"bdg",text:String(nw)}):null);n.append(a)});
  n.append(mk("small",{text:"Muut"}),
    mk("a",{href:"tilaa.html",target:"_blank",rel:"noopener"},svg("ext"),"Tilaussivu asiakkaille"),
    mk("a",{href:"https://merchant.wolt.com/",target:"_blank",rel:"noopener"},svg("ext"),"Wolt Merchant"),
    mk("a",{href:"admin.html",target:"_blank",rel:"noopener"},svg("ext"),"Sivuston ylläpito"))}

// ---------- Data
async function ordLoad(){const since=new Date(Date.now()-16*864e5).toISOString();
  const [a,b]=await Promise.all([SB.from("orders").select("*").or(`created_at.gte."${since}",status.in.(uusi,hyvaksytty,valmis)`).order("created_at",{ascending:false}),SB.from("settings").select("value").eq("key","orders").maybeSingle()]);
  if(a.error)throw new Error(a.error.message);
  const fresh=a.data.filter(o=>o.status==="uusi"&&!oSeen.has(o.id));
  if(ORD&&fresh.length){if("Notification"in window&&Notification.permission==="granted")try{new Notification("Uusi tilaus #"+fresh[0].no,{body:(fresh[0].kind==="kuljetus"?"Kuljetus":"Nouto")+" · "+eur(fresh[0].total)})}catch(e){}beep()}
  ORD=a.data;OCFG=(b.data&&b.data.value)||OCFG||{};ORD.forEach(o=>oSeen.add(o.id));
  const n=ORD.filter(o=>o.status==="uusi").length;document.title=(n?"("+n+") UUSI TILAUS – ":"")+"Malakai Kauppias";
  const busy=document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if((view==="tilaukset"||view==="koti")&&!busy)render();else{nav();newbar()}}
function newbar(){const b=$("#nb"),n=ORD?ORD.filter(o=>o.status==="uusi").length:0;b.hidden=!n||view==="tilaukset";b.textContent="🔔 "+n+(n>1?" uutta tilausta":" uusi tilaus")+" – avaa";b.onclick=()=>go("tilaukset")}
function beep(){if(!oSound)return;try{oAC=oAC||new (window.AudioContext||window.webkitAudioContext)();const t=oAC.currentTime;[0,.25,.5].forEach((d,i)=>{const o=oAC.createOscillator(),g=oAC.createGain();o.frequency.value=i===2?1175:880;o.type="square";g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(.35,t+d+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d+.2);o.connect(g).connect(oAC.destination);o.start(t+d);o.stop(t+d+.22)})}catch(e){}}
async function saveCfg(msg){const {error}=await SB.from("settings").upsert({key:"orders",value:OCFG,updated_at:new Date().toISOString()});if(error)throw new Error(error.message);toast(msg||"Tallennettu");render()}
async function setOrd(o,status,extra={}){const r=await api("order",{id:o.id,status,...extra});Object.assign(o,{status},extra.eta?{eta:extra.eta}:{});
  toast({hyvaksytty:"Hyväksytty",peruttu:"Peruttu",valmis:"Merkitty valmiiksi",luovutettu:"Luovutettu"}[status]+(r.mail?" · asiakkaalle lähti sähköposti":""));await ordLoad();render()}
const live=()=>(ORD||[]).filter(o=>o.status!=="peruttu"&&o.status!=="maksu");
const onDay=(arr,d)=>arr.filter(o=>hDate(o.created_at)===d);
const sumT=a=>Math.round(a.reduce((x,o)=>x+ +o.total,0)*100)/100;

// Tiedoston tallennus: iPhonen kotinäyttösovelluksessa (PWA) lataus ei toimi, joten käytetään jakovalikkoa ("Tallenna tiedostoihin")
async function saveFile(blob,name){const iOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  if(iOS&&navigator.canShare){try{const f=new File([blob],name,{type:blob.type});if(navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return}}catch(e){if(e&&e.name==="AbortError")return}}
  const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
// ---------- Näkymät
function render(){nav();newbar();const m=$("#m");m.textContent="";$("#ttl").textContent=TITLE[view]||(view="koti",TITLE.koti);
  if(ORD===null){m.append(mk("div",{class:"card"},mk("p",{class:"mut",text:"Ladataan…"})));return}
  ({koti:vKoti,tilaukset:vTil,myynti:vRep,tuotteet:vProd,kampanjat:vCamp,lahjakortit:vGift,asiakkaat:vCust,buffet:vBuf,varaukset:vRes,tilastot:vStats,yritys:vYri})[view](m)}

const dl1=(a,b,lbl)=>{const p=pct(a,b);return mk("div",{class:"dl"},mk("i",{class:p>=0?"up":"dn",text:(p>=0?"↑ ":"↓ ")+Math.abs(p)+" %"})," "+lbl)};
function todayHours(){const k=wd(hToday()),h=(SITE.hours||{})[k];return h&&h[0]?h[0].replace(":",".")+"–"+h[1].replace(":","."):"suljettu"}
function vKoti(m){const t=hToday(),y=addDays(t,-1),L=live(),T=onDay(L,t),Y=onDay(L,y),canc=onDay(ORD.filter(o=>o.status==="peruttu"),t);
  const open=ORD.filter(o=>["uusi","hyvaksytty","valmis"].includes(o.status)),c=OCFG;
  // Kauppojen yleiskatsaus
  const sw=(on,fn)=>mk("button",{class:"sw"+(on?" on":""),"aria-pressed":on?"true":"false",onclick:fn});
  const store=(av,name,tag,sub,ctl)=>mk("div",{class:"store"},av,mk("div",null,mk("b",null,name,tag?mk("span",{class:"tag",text:tag}):null),mk("small",{text:sub})),ctl);
  const logo=on=>mk("span",{class:"sav"},mk("img",{src:"media/logo-malakai.svg",alt:""}),mk("i",{class:"dot"+(on?" on":"")}));
  m.append(mk("section",{class:"card"},mk("h2",{text:"Kauppojen yleiskatsaus"}),
    mk("div",{class:"kpis"},
      mk("div",{class:"kpi"},mk("small",{text:"Tilauksia tänään"}),mk("b",{text:String(T.length)}),dl1(T.length,Y.length,"vs eilen")),
      mk("div",{class:"kpi"},mk("small",{text:"Hylätyt tilaukset tänään"}),mk("b",{text:String(canc.length)}),mk("div",{class:"dl",text:canc.length?"Tarkista syyt Tilauksista":"Hienoa, ei hylkäyksiä"}))),
    mk("div",{style:"margin-top:8px"},
      store(logo(c.on),"Malakai Ravintola","Nettitilaus",(c.on?"Online":"Offline")+" · avoinna tänään "+todayHours(),sw(c.on,()=>{OCFG={...c,on:!c.on};saveCfg(OCFG.on?"Nettitilaus on nyt PÄÄLLÄ":"Nettitilaus on nyt POIS").catch(e=>toast(e.message,true))})),
      store(logo(c.on&&c.delivery),"Kotiinkuljetus",c.delivery?"Nouto + kuljetus":"VAIN NOUTO",(c.delivery?"Päällä":"Pois – asiakkaat voivat tilata vain noutona")+" · "+eur(c.fee)+" alle "+(c.delFreeKm??5)+" km, +"+eur(c.delPerKm??1)+"/km"+(c.delCap?", katto "+eur(c.delCap):"")+" · max "+String(c.delMax??10).replace(".",",")+" km"+(c.delCap?" · katto "+eur(c.delCap):"")+(c.delFreeOver?" · yli "+eur0(c.delFreeOver)+" ilmainen":"")+" · min. "+eur0(c.min),sw(c.delivery,()=>{OCFG={...c,delivery:!c.delivery};saveCfg(OCFG.delivery?"Kotiinkuljetus PÄÄLLÄ – nouto ja kuljetus":"VAIN NOUTO – kotiinkuljetus pois").catch(e=>toast(e.message,true))})),
      store(logo(c.on&&!c.delivery),"Pelkkä nouto",!c.delivery?"PÄÄLLÄ":"Pois",!c.delivery?"Asiakkaat voivat tilata vain noutona":"Asiakkaat voivat valita noudon tai kotiinkuljetuksen",sw(!c.delivery,()=>{OCFG={...c,delivery:!c.delivery};saveCfg(OCFG.delivery?"Pelkkä nouto pois – nouto ja kuljetus käytössä":"PELKKÄ NOUTO päällä – kotiinkuljetus pois").catch(e=>toast(e.message,true))})),
      store(mk("span",{class:"sav w",text:"Wolt"}),"Malakai Ravintola","Wolt","Tilaukset ja tila Woltin omassa portaalissa",mk("a",{class:"btn o",href:"https://merchant.wolt.com/",target:"_blank",rel:"noopener",text:"Avaa"})))));
  if(open.length)m.append(mk("section",{class:"card",style:"background:var(--y2)"},mk("h2",{text:open.length+" avointa tilausta"}),
    mk("p",{class:"mut",style:"color:#5b4300",text:open.filter(o=>o.status==="uusi").length+" odottaa hyväksyntää · "+open.filter(o=>o.status!=="uusi").length+" työn alla"}),act("Avaa tilaukset",async()=>go("tilaukset"),"")));
  // Myynnin yleiskatsaus
  const P={d:[[t],[y],"vs eilen"],y:[[y],[addDays(t,-2)],"vs toissapäivä"],w:[[...Array(7)].map((_,i)=>addDays(t,-i)),[...Array(7)].map((_,i)=>addDays(t,-7-i)),"vs edelliset 7 päivää"]}[period];
  const cur=L.filter(o=>P[0].includes(hDate(o.created_at))),prev=L.filter(o=>P[1].includes(hDate(o.created_at))),s=sumT(cur);
  const pb=(k,tx)=>mk("button",{class:period===k?"on":"",text:tx,onclick:()=>{period=k;render()}});
  const days=[...Array(7)].map((_,i)=>addDays(t,i-6)),vals=days.map(d=>sumT(onDay(L,d))),mx=Math.max(1,...vals);
  m.append(mk("section",{class:"card"},mk("h2",{text:"Myynnin yleiskatsaus"}),mk("div",{class:"mut",text:"Malakai Ravintola · nettitilaukset"}),
    mk("div",{class:"pill3"},pb("d","Tänään"),pb("y","Eilen"),pb("w","Viimeiset 7 päivää")),
    mk("div",{class:"big"},eur(s),mk("span",null,dl1(s,sumT(prev),P[2]))),
    mk("div",{class:"tiles",style:"margin-top:16px"},
      mk("div",{class:"tile"},mk("small",{text:"Tilauksia"}),mk("b",{text:String(cur.length)})),
      mk("div",{class:"tile"},mk("small",{text:"Keskiostos"}),mk("b",{text:cur.length?eur(s/cur.length):"–"})),
      mk("div",{class:"tile"},mk("small",{text:"ALV 13,5 %"}),mk("b",{text:eur(vatOf(s))})),
      mk("div",{class:"tile"},mk("small",{text:"Nouto / kuljetus"}),mk("b",{text:cur.filter(o=>o.kind!=="kuljetus").length+" / "+cur.filter(o=>o.kind==="kuljetus").length}))),
    mk("div",{class:"chart","aria-label":"Myynti 7 päivää"},days.map((d,i)=>mk("div",{class:d===t?"now":"",title:wd(d)+" "+fd(d)+": "+eur(vals[i])},mk("small",{text:vals[i]?eur0(vals[i]):""}),mk("i",{style:"height:"+Math.max(4,Math.round(vals[i]/mx*110))+"px"}),mk("small",{text:wd(d)}))))));
  // Suosituimmat
  const pr={};L.filter(o=>hDate(o.created_at)>=addDays(t,-6)).forEach(o=>(o.items||[]).forEach(i=>{pr[i.n]=(pr[i.n]||0)+ +i.q}));
  const top=Object.entries(pr).sort((a,b)=>b[1]-a[1]).slice(0,5);
  m.append(mk("section",{class:"card"},mk("h2",{text:"Suosituimmat tuotteet (7 pv)"}),top.length?top.map(([n,k],i)=>mk("div",{class:"kv"},mk("span",{text:(i+1)+". "+n}),mk("b",{text:k+" kpl"}))):mk("p",{class:"mut",text:"Ei vielä tilauksia viimeisen viikon ajalta."})));
  if(!c.on)m.append(mk("div",{class:"warn"},mk("b",{text:"Nettitilaus on pois päältä. "}),"Asiakkaat eivät voi tilata sivulta. Kytke se päälle yllä olevasta kytkimestä."))}

const preOf=w=>{const m=String(w||"").match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/);return m?{d:m[1],t:m[2]}:null};
const wantTxt=w=>{if(w==="heti")return"Heti";const p=preOf(w);return p?wd(p.d)+" "+fd(p.d)+" klo "+p.t.replace(":","."):"klo "+String(w).replace(":",".")};
function ordCard(o){const del=o.kind==="kuljetus",pre=preOf(o.want),want=wantTxt(o.want);
  const c=mk("div",{class:"oc "+o.status},
    mk("h4",null,"#"+o.no,mk("span",{class:"k"+(del?" del":""),text:del?"KULJETUS":"NOUTO"}),pre?mk("span",{class:"k",style:"background:var(--y2);color:#7A5200",text:"ENNAKKO"}):null,mk("small",{text:hm(o.created_at)+(hDate(o.created_at)!==hToday()?" · "+fd(hDate(o.created_at)):"")})),
    mk("div",{class:"meta"},mk("b",{text:o.name}),"  ",mk("a",{href:"tel:"+o.phone,text:o.phone}),mk("br"),"Toivottu aika: ",mk("b",{text:want}),o.eta?mk("span",null," · Luvattu: ",mk("b",{text:"klo "+o.eta.replace(":",".")})):null,
      del?mk("div",null,"Osoite: ",mk("b",{text:o.address+(o.apt?" "+o.apt:"")+", "+o.zip+" "+(o.city||"")}),o.door?mk("span",null," · Ovikoodi: ",mk("b",{text:o.door})):null,o.dnote?mk("div",null,"Kuljettajalle: ",mk("b",{text:o.dnote})):null," ",o.km!=null?mk("b",{class:"kmb",text:"≈ "+String(o.km).replace(".",",")+" km"}):null," ",mk("a",{class:"mapb",href:"https://www.google.com/maps/dir/?api=1&origin="+encodeURIComponent("Tampereentie 414, 33880 Lempäälä")+"&destination="+encodeURIComponent(o.address+", "+o.zip+" "+(o.city||""))+"&travelmode=driving",target:"_blank",rel:"noopener",text:"Avaa reitti →"})):null),
    mk("ul",null,(o.items||[]).map(i=>mk("li",null,mk("b",{text:i.q+" × "+i.n}),i.opt?mk("small",{text:i.opt}):null,i.m?mk("em",{text:"Toive: "+i.m}):null))),
    o.note?mk("div",{class:"meta"},"Lisätiedot: ",mk("b",{text:o.note})):null,
    mk("div",{class:"tot"},eur(o.total),mk("span",{text:"  sis. ALV "+eur(vatOf(+o.total))+" · "+(o.pay==="lahjakortti"?"LAHJAKORTTI":o.pay==="netti"?"MAKSETTU NETISSÄ":o.pay==="kateinen"?"KÄTEINEN":"KORTTI")+(+o.gift_amt?" (lahjakortti "+eur(+o.gift_amt)+")":"")+(o.fee>0?" · kuljetus "+eur(o.fee):"")+(o.discount>0?" · "+(o.discount_note||"alennus")+" −"+eur(o.discount):"")})));
  if(o.status==="uusi"){const now=new Date();
    c.append(mk("div",{class:"mut",text:"Hyväksy ja valitse "+(del?"toimitusaika":"valmistumisaika")+":"}),
      mk("div",{class:"etas"},(o.want==="heti"?[10,15,20,30,45,60]:[0]).map(mn=>{const t=o.want==="heti"?hm(new Date(now.getTime()+mn*60e3)):(pre?pre.t:o.want);return act(o.want==="heti"?mn+" min":"Vahvista "+wantTxt(o.want),()=>setOrd(o,"hyvaksytty",{eta:t}),"g")})),
      mk("div",{class:"row"},act("Hylkää tilaus",()=>{const r=prompt("Hylkäyksen syy asiakkaalle (esim. tuote loppu, liian kaukana):","");if(r===null)return;return setOrd(o,"peruttu",{reason:r})},"o")))}
  else if(o.status==="hyvaksytty")c.append(mk("div",{class:"row"},act(del?"Lähti kuljetukseen":"Valmis noudettavaksi",()=>setOrd(o,"valmis",{notify:true}),"y"),act(del?"Toimitettu":"Noudettu",()=>setOrd(o,"luovutettu"),"o")));
  else if(o.status==="valmis")c.append(mk("div",{class:"row"},act(del?"Toimitettu":"Noudettu",()=>setOrd(o,"luovutettu"),"g")));
  else c.append(mk("div",{class:"st "+(o.status==="peruttu"?"dn":"up"),text:o.status==="peruttu"?"Hylätty"+(o.reason?": "+o.reason:""):"Luovutettu "+(o.done_at?hm(o.done_at):"")}));
  const bl=OCFG.blocked||{e:[],p:[]},isB=(bl.e||[]).includes(o.email)||(bl.p||[]).includes(o.phone);
  c.append(mk("div",{class:"row",style:"margin-top:8px"},act(isB?"Poista esto":"🚫 Estä asiakas",async()=>{const B={e:[...(bl.e||[])],p:[...(bl.p||[])]};
    if(isB){B.e=B.e.filter(x=>x!==o.email);B.p=B.p.filter(x=>x!==o.phone)}else{if(!confirm("Estetäänkö "+o.name+" ("+o.phone+", "+o.email+")? Hän ei voi enää tilata netistä."))return;B.e.push(o.email);B.p.push(o.phone)}
    OCFG={...OCFG,blocked:B};await saveCfg(isB?"Esto poistettu":"Asiakas estetty")},"o")));
  return c}
function vTil(m){const c=OCFG;
  const sB=act(oSound?"🔔 Äänimerkki päällä":"🔕 Ota äänimerkki käyttöön",async()=>{oSound=!oSound;ls.set("ord_sound",oSound?"1":null);if(oSound){beep();if("Notification"in window&&Notification.permission==="default")Notification.requestPermission()}render()},oSound?"o":"y");
  const wB=act(oWake?"Näyttö pysyy päällä":"Pidä näyttö päällä",async()=>{if(oWake){await oWake.release();oWake=null}else if(navigator.wakeLock){oWake=await navigator.wakeLock.request("screen");oWake.addEventListener("release",()=>{oWake=null})}else toast("Laite ei tue tätä. Säädä näytön lukitus puhelimen asetuksista.",true);render()},"o");
  m.append(mk("section",{class:"card"},mk("div",{class:"row",style:"justify-content:space-between"},mk("div",null,mk("b",{text:c.on?"🟢 Nettitilaus online":"⚪ Nettitilaus offline"}),mk("div",{class:"mut",text:"Päivittyy itsestään 10 sekunnin välein"})),mk("div",{class:"row"},sB,wB))));
  const pk=o=>{const p=preOf(o.want);return p?p.d+" "+p.t:"0"},open=ORD.filter(o=>["uusi","hyvaksytty","valmis"].includes(o.status)).sort((a,b)=>(a.status==="uusi"?0:1)-(b.status==="uusi"?0:1)||pk(a).localeCompare(pk(b))||({uusi:0,hyvaksytty:1,valmis:2}[a.status]-{uusi:0,hyvaksytty:1,valmis:2}[b.status])||new Date(a.created_at)-new Date(b.created_at));
  m.append(open.length?mk("div",{class:"oq",style:"margin-top:16px"},open.map(ordCard)):mk("section",{class:"card"},mk("p",{class:"mut",text:c.on?"Ei avoimia tilauksia.":"Nettitilaus on pois päältä, joten asiakkaat eivät voi tilata. Kytke se päälle Koti-sivulta."})));
  const t=hToday(),done=ORD.filter(o=>["luovutettu","peruttu"].includes(o.status)&&hDate(o.created_at)>=addDays(t,-1)),T=onDay(live(),t),s=sumT(T);
  m.append(mk("p",{class:"mut",style:"margin:16px 4px"},"Tänään "+T.length+" tilausta · "+eur(s)+" (ALV "+eur(vatOf(s))+"). ",done.length?mk("a",{href:"#",text:oShowDone?"Piilota valmiit":"Näytä valmiit ("+done.length+")",onclick:e=>{e.preventDefault();oShowDone=!oShowDone;render()}}):null));
  if(oShowDone)m.append(mk("div",{class:"oq"},done.map(ordCard)))}

async function repLoad(ym){const [y,mo]=ym.split("-").map(Number),a=new Date(y,mo-1,1),b=new Date(y,mo,1);
  const {data,error}=await SB.from("orders").select("*").gte("created_at",new Date(a.getTime()-864e5).toISOString()).lt("created_at",new Date(b.getTime()+864e5).toISOString()).order("created_at");
  if(error)throw new Error(error.message);REP=(data||[]).filter(o=>o.status!=="maksu"&&hDate(o.created_at).slice(0,7)===ym);repKey=ym}
function vRep(m){if(!repM)repM=hToday().slice(0,7);
  const mi=mk("input",{type:"month",value:repM,max:hToday().slice(0,7)});mi.onchange=()=>{repM=mi.value;REP=null;render()};
  m.append(mk("section",{class:"card noprint g2",style:"align-items:end"},lab("Kuukausi",mi),mk("div",{class:"row",style:"margin-bottom:12px;justify-content:flex-end"},act("Tulosta / PDF",async()=>print(),"o"))));
  if(REP===null||repKey!==repM){m.append(mk("p",{class:"mut",text:"Ladataan…"}));repLoad(repM).then(render).catch(e=>toast(e.message,true));return}
  const ok=REP.filter(o=>o.status!=="peruttu"),canc=REP.filter(o=>o.status==="peruttu");
  const sum=(a,k)=>Math.round(a.reduce((x,o)=>x+ +(o[k]||0),0)*100)/100;
  const gross=sum(ok,"total"),vat=Math.round(ok.reduce((x,o)=>x+vatOf(+o.total),0)*100)/100,net=Math.round((gross-vat)*100)/100;
  const nou=ok.filter(o=>o.kind!=="kuljetus"),kul=ok.filter(o=>o.kind==="kuljetus"),kat=ok.filter(o=>o.pay==="kateinen"),kor=ok.filter(o=>o.pay==="kortti"),web=ok.filter(o=>o.pay==="netti");
  const [y,mo]=repM.split("-"),MN=["tammikuu","helmikuu","maaliskuu","huhtikuu","toukokuu","kesäkuu","heinäkuu","elokuu","syyskuu","lokakuu","marraskuu","joulukuu"][+mo-1];
  const kv=(k,v)=>mk("div",{class:"kv"},mk("span",{text:k}),mk("b",{text:v}));
  m.append(mk("section",{class:"card"},mk("h2",{text:"Nettitilaukset – "+MN+" "+y}),mk("p",{class:"mut",text:"Malakai Ravintola · Tampereentie 414, 33880 Lempäälä · Summat sisältävät ALV:n 13,5 %."}),
    mk("div",{class:"tiles"},mk("div",{class:"tile"},mk("small",{text:"Myynti (sis. ALV)"}),mk("b",{text:eur(gross)})),mk("div",{class:"tile"},mk("small",{text:"ALV 13,5 %"}),mk("b",{text:eur(vat)})),mk("div",{class:"tile"},mk("small",{text:"Veroton"}),mk("b",{text:eur(net)})),mk("div",{class:"tile"},mk("small",{text:"Tilauksia · keskiostos"}),mk("b",{text:ok.length+" · "+(ok.length?eur(gross/ok.length):"–")})))));
  m.append(mk("div",{class:"g2"},
    mk("section",{class:"card",style:"margin:0"},mk("h3",{text:"Erittely"}),kv("Tuotemyynti",eur(sum(ok,"subtotal"))),kv("Kuljetusmaksut",eur(sum(ok,"fee"))),kv("Alennukset (uuden asiakkaan etu)","−"+eur(sum(ok,"discount"))),kv("Myynti yhteensä",eur(gross)),kv("josta ALV 13,5 %",eur(vat)),kv("Veroton",eur(net))),
    mk("section",{class:"card",style:"margin:0"},mk("h3",{text:"Tilaukset"}),kv("Nouto",nou.length+" kpl · "+eur(sum(nou,"total"))),kv("Kotiinkuljetus",kul.length+" kpl · "+eur(sum(kul,"total"))),kv("Kortilla",kor.length+" kpl · "+eur(sum(kor,"total"))),kv("Käteisellä",kat.length+" kpl · "+eur(sum(kat,"total"))),kv("Maksettu netissä (Stripe)",web.length+" kpl · "+eur(sum(web,"total"))),kv("Uudet asiakkaat (alennus)",ok.filter(o=>o.discount>0).length+" kpl"),kv("Hylätyt",canc.length+" kpl"))));
  {const K=kul,kmA=K.filter(o=>o.km!=null),kmS=kmA.reduce((x,o)=>x+ +o.km,0),free=K.filter(o=>!(+o.fee)),fees=sum(K,"fee");
   m.append(mk("section",{class:"card"},mk("h3",{text:"Kotiinkuljetus"}),
     K.length?mk("div",{class:"g2"},mk("div",null,kv("Kuljetuksia",K.length+" kpl · "+Math.round(K.length/Math.max(1,ok.length)*100)+" % tilauksista"),kv("Kuljetusmaksut yhteensä",eur(fees)),kv("Keskimääräinen kuljetusmaksu",eur(K.length?fees/K.length:0)),kv("Ilmaiset kuljetukset (yli 60 €)",free.length+" kpl")),
       mk("div",null,kv("Keskimääräinen matka",kmA.length?(kmS/kmA.length).toFixed(1).replace(".",",")+" km":"–"),kv("Pisin matka",kmA.length?Math.max(...kmA.map(o=>+o.km)).toFixed(1).replace(".",",")+" km":"–"),kv("Ajettu yhteensä (edestakaisin, arvio)",kmA.length?Math.round(kmS*2)+" km":"–"),kv("Keskiostos kuljetuksessa",eur(K.length?sum(K,"total")/K.length:0)))):mk("p",{class:"mut",text:"Ei kotiinkuljetuksia tässä kuussa."})))}
  const days={};ok.forEach(o=>{const d=hDate(o.created_at);(days[d]=days[d]||[]).push(o)});
  const tb=(hs,rows)=>mk("div",{class:"scroll"},mk("table",{class:"list"},mk("tr",null,hs.map(h=>mk("th",{text:h}))),rows));
  const pr={};ok.forEach(o=>(o.items||[]).forEach(i=>{const k=i.n+(i.opt&&/Perhe|Normaali/.test(i.opt)?" ("+i.opt.split(" · ")[0]+")":"");pr[k]=pr[k]||{q:0,s:0};pr[k].q+=+i.q;pr[k].s+=i.unit*i.q}));
  m.append(mk("section",{class:"card"},mk("h3",{text:"Myynti päivittäin"}),Object.keys(days).length?tb(["Päivä","Tilauksia","Myynti","ALV","Veroton"],Object.keys(days).sort().map(d=>{const g=sumT(days[d]),v=Math.round(days[d].reduce((x,o)=>x+vatOf(+o.total),0)*100)/100;return mk("tr",null,mk("td",{text:wd(d)+" "+fd(d)}),mk("td",{text:days[d].length}),mk("td",{text:eur(g)}),mk("td",{text:eur(v)}),mk("td",{text:eur(g-v)}))})):mk("p",{class:"mut",text:"Ei myyntiä."})),
    mk("section",{class:"card"},mk("h3",{text:"Myydyt tuotteet"}),Object.keys(pr).length?tb(["Tuote","Kpl","Myynti"],Object.entries(pr).sort((a,b)=>b[1].s-a[1].s).map(([k,v])=>mk("tr",null,mk("td",{text:k}),mk("td",{text:v.q}),mk("td",{text:eur(v.s)})))):mk("p",{class:"mut",text:"Ei myyntiä."})),
    mk("section",{class:"card"},mk("h3",{text:"Kaikki tilaukset"}),REP.length?tb(["Nro","Pvm","Klo","Asiakas","Tapa","Maksu","Yhteensä","ALV","Tila"],REP.map(o=>mk("tr",{class:o.status==="peruttu"?"x":""},mk("td",{text:"#"+o.no}),mk("td",{text:fd(hDate(o.created_at))}),mk("td",{text:hm(o.created_at)}),mk("td",{text:o.name}),mk("td",{text:o.kind==="kuljetus"?"Kuljetus":"Nouto"}),mk("td",{text:o.pay==="lahjakortti"?"Lahjakortti":o.pay==="netti"?"Netti":o.pay==="kateinen"?"Käteinen":"Kortti"}),mk("td",{text:eur(o.total)}),mk("td",{text:eur(vatOf(+o.total))}),mk("td",{text:o.status==="peruttu"?"Hylätty":"Myyty"})))):mk("p",{class:"mut",text:"Ei tilauksia tässä kuussa."})));
  m.append(mk("section",{class:"card noprint"},mk("h3",{text:"Lataa kirjanpitoon"}),mk("p",{class:"mut",text:"Kirjanpitoraportti (PDF tai Excel) sisältää kaiken yhdessä tiedostossa: yhteenvedon, tilaukset, Stripen maksut, kulut ja palautukset sekä tilitykset pankkiin. Lähetä se tilitoimistolle kerran kuussa."}),
    mk("div",{class:"row"},
      act("Kirjanpitoraportti (PDF)",()=>pdfRep(ok,canc,days,pr),"y"),act("Kirjanpitoraportti (Excel)",()=>xlsRep(ok,canc,days,pr),"o"),
      act("Tilaukset (CSV)",async()=>dl(`malakai-tilaukset-${repM}.csv`,["tilausnro;pvm;klo;asiakas;puhelin;sahkoposti;tapa;tuotteet_eur;kuljetus_eur;alennus_eur;yhteensa_eur;alv_13_5_eur;veroton_eur;tila;maksutapa"].concat(REP.map(o=>["#"+o.no,fd(hDate(o.created_at)),hm(o.created_at),q(o.name),q(o.phone),q(o.email),o.kind,fe2(o.subtotal),fe2(o.fee),fe2(o.discount),fe2(o.total),fe2(vatOf(+o.total)),fe2(+o.total-vatOf(+o.total)),o.status==="peruttu"?"hylatty":"myyty",o.pay==="lahjakortti"?"lahjakortti":o.pay==="netti"?"netti":o.pay==="kateinen"?"kateinen":"kortti"].join(";"))).join("\n")),"o"),
      act("Päivittäin (CSV)",async()=>dl(`malakai-myynti-paivittain-${repM}.csv`,["pvm;tilauksia;myynti_sis_alv_eur;alv_13_5_eur;veroton_eur"].concat(Object.keys(days).sort().map(d=>{const g=sumT(days[d]),v=Math.round(days[d].reduce((x,o)=>x+vatOf(+o.total),0)*100)/100;return[fd(d),days[d].length,fe2(g),fe2(v),fe2(g-v)].join(";")})).concat([["YHTEENSA",ok.length,fe2(gross),fe2(vat),fe2(net)].join(";")]).join("\n")),"o"),
      act("Tuotteet (CSV)",async()=>dl(`malakai-tuotteet-${repM}.csv`,["tuote;kpl;myynti_eur"].concat(Object.entries(pr).map(([k,v])=>[q(k),v.q,fe2(v.s)].join(";"))).join("\n")),"o"))))}

// ---------- Kirjanpitoraportti (Excel): yhteenveto, tilaukset, Stripe-tapahtumat, tilitykset, päivittäin, tuotteet
let XLSXP=null;const xlsLib=()=>XLSXP||(XLSXP=new Promise((res,rej)=>{if(window.XLSX)return res(window.XLSX);const s=document.createElement("script");s.src="vendor/xlsx.full.min.js?v=1";s.onload=()=>res(window.XLSX);s.onerror=()=>{XLSXP=null;rej(new Error("Excel-kirjaston lataus epäonnistui"))};document.head.append(s)}));
async function repData(ok,canc,days,pr){const [y,mo]=repM.split("-").map(Number);
  const r2=n=>Math.round((+n||0)*100)/100,V=o=>r2(vatOf(+o.total)),PAY=o=>o.pay==="lahjakortti"?"Lahjakortti":o.pay==="netti"?(+o.gift_amt?"Netti + lahjakortti":"Netti (Stripe)"):o.pay==="kateinen"?"Käteinen":"Kortti";
  const from=Math.floor(new Date(y,mo-1,1).getTime()/1000),to=Math.floor(new Date(y,mo,1).getTime()/1000);
  let S={tx:[],po:[]};try{S=await api("stripe_month",{from,to})}catch(e){S={tx:[],po:[],txErr:e.message}}
  const fI=new Date(from*1000).toISOString(),tI=new Date(to*1000).toISOString();
  const [gs,gu,ga]=await Promise.all([SB.from("gift_cards").select("amount,price,pay").gte("paid_at",fI).lt("paid_at",tI),SB.from("gift_card_uses").select("amount,note").gte("created_at",fI).lt("created_at",tI),SB.from("gift_cards").select("balance,expires_at").eq("status","aktiivinen")]);
  const GS0=gs.data||[],GS=GS0.filter(g=>!g.pay),GY=GS0.filter(g=>g.pay),GU=gu.data||[],GA=(ga.data||[]).filter(g=>!g.expires_at||Date.parse(g.expires_at)>Date.now());
  const gUse=k=>r2(GU.filter(u=>k?/Kassa/.test(u.note||""):!/Kassa/.test(u.note||"")).reduce((s,u)=>s+ +u.amount,0));
  const dt=s=>{const d=new Date(s*1000);return d.toLocaleDateString("fi-FI",{timeZone:"Europe/Helsinki"})},TY={charge:"Maksu",payment:"Maksu",refund:"Palautus",payment_refund:"Palautus",payout:"Tilitys pankkiin",stripe_fee:"Stripen maksu",adjustment:"Oikaisu",application_fee:"Kulu"};
  const tx=S.tx||[],po=S.po||[],chg=tx.filter(x=>x.type==="charge"||x.type==="payment"),rf=tx.filter(x=>/refund/.test(x.type)),oth=tx.filter(x=>!/charge|payment|refund|payout/.test(x.type)||x.type==="payment_refund");
  const sm=(a,k)=>r2(a.reduce((s,x)=>s+(+x[k]||0),0)),fees=r2(tx.filter(x=>x.type!=="payout").reduce((s,x)=>s+(+x.fee||0),0))+r2(-oth.filter(x=>x.type==="stripe_fee").reduce((s,x)=>s+x.amount,0));
  const gross=sm(ok,"total"),vat=r2(ok.reduce((s,o)=>s+V(o),0)),by=k=>ok.filter(o=>o.pay===k),paid=a=>r2(a.reduce((s,o)=>s+ +o.total-(+o.gift_amt||0),0)),giftPaid=sm(ok,"gift_amt");
  const MN=["tammikuu","helmikuu","maaliskuu","huhtikuu","toukokuu","kesäkuu","heinäkuu","elokuu","syyskuu","lokakuu","marraskuu","joulukuu"][mo-1];
  const sum=[["Malakai Ravintola – nettitilausten kirjanpitoraportti"],["Y-tunnus 3305891-1 · Tampereentie 414, 33880 Lempäälä"],["Kausi",MN+" "+y],["Laadittu",new Date().toLocaleString("fi-FI",{timeZone:"Europe/Helsinki"})],[],
    ["MYYNTI (toimitetut tilaukset)","€"],["Tuotemyynti",sm(ok,"subtotal")],["Kuljetusmaksut",sm(ok,"fee")],["Alennukset ja bonuskupongit",-sm(ok,"discount")],["Myynti yhteensä (sis. ALV)",gross],["josta ALV 13,5 %",vat],["Veroton myynti",r2(gross-vat)],["Tilauksia (kpl)",ok.length],["Hylätyt / perutut (kpl)",canc.length],[],
    ["MAKSUTAVAT","kpl","€"],["Maksettu netissä (Stripe)",by("netti").length,paid(by("netti"))],["Kortilla paikan päällä – kirjattu kassaan ✓",by("kortti").length,paid(by("kortti"))],["Käteisellä paikan päällä – kirjattu kassaan ✓",by("kateinen").length,paid(by("kateinen"))],["Lahjakortilla",ok.filter(o=>+o.gift_amt>0).length,giftPaid],[],
    ["KIRJANPITOON","kpl","€"],["Jo kassajärjestelmässä (paikan päällä maksetut) – EI kirjata uudelleen",by("kortti").length+by("kateinen").length,r2(paid(by("kortti"))+paid(by("kateinen")))],["Kirjataan tästä raportista (netissä maksetut + lahjakortit)",ok.length-by("kortti").length-by("kateinen").length,r2(gross-paid(by("kortti"))-paid(by("kateinen")))],[],
    ["KOTIINKULJETUS","kpl","€"],...(()=>{const K=ok.filter(o=>o.kind==="kuljetus"),A=K.filter(o=>o.km!=null),kmS=A.reduce((x,o)=>x+ +o.km,0);return[["Kuljetukset",K.length,sm(K,"fee")],["Ilmaiset kuljetukset (yli 60 €)",K.filter(o=>!(+o.fee)).length,0],["Keskimääräinen matka (km)",A.length?r2(kmS/A.length):"",""],["Ajettu yhteensä edestakaisin, arvio (km)",A.length?Math.round(kmS*2):"",""]]})(),[],["LAHJAKORTIT","kpl","€"],["Myydyt lahjakortit (maksettu Stripellä)",GS.length,r2(GS.reduce((s,g)=>s+ +g.amount,0))],["Yrityksille myydyt lahjakortit (nimellisarvo)",GY.length,r2(GY.reduce((s,g)=>s+ +g.amount,0))],["– yrityksiltä maksettava (lasku / kassa)","",r2(GY.reduce((s,g)=>s+ +(g.price??g.amount),0))],["– yritysalennus","",r2(GY.reduce((s,g)=>s+ +g.amount-(+(g.price??g.amount)),0))],["Käytetty nettitilauksissa","",gUse(false)],["Käytetty kassalla","",gUse(true)],["Voimassa oleva saldo yhteensä",GA.length,r2(GA.reduce((s,g)=>s+ +g.balance,0))],["Huom: lahjakortin myynti ei ole ALV-myyntiä – ALV 13,5 % tilitetään, kun lahjakortti käytetään."],[],
    ["STRIPE (nettimaksut)","€"],["Maksut brutto",sm(chg,"amount")],["Palautukset asiakkaille",sm(rf,"amount")],["Stripen kulut (sis. maksukulut)",-r2(sm(tx.filter(x=>x.type!=="payout"),"fee")+(-sm(oth.filter(x=>x.type==="stripe_fee"),"amount")))],["Netto Stripe-saldoon",r2(sm(tx.filter(x=>x.type!=="payout"),"net"))],["Tilitykset pankkitilille",r2(-sm(tx.filter(x=>x.type==="payout"),"amount"))||sm(po.filter(p=>p.status!=="failed"&&p.status!=="canceled"),"amount")],
    [],["Huom: Stripen kulut laskutetaan Irlannista (Stripe Payments Europe Ltd.) – käännetty verovelvollisuus. Kuukausittainen kululasku löytyy Stripestä: Settings → Documents."]].concat(S.txErr?[["Stripe-tietoja ei saatu: "+S.txErr]]:[]);
  const ord=[["Tilausnro","Pvm","Klo","Asiakas","Tapa","Maksutapa","Tuotteet €","Kuljetus €","Alennus €","Yhteensä €","ALV 13,5 % €","Veroton €","Tila","Palautettu","Kassa","Stripe-viite"]].concat(REP.map(o=>["#"+o.no,fd(hDate(o.created_at)),hm(o.created_at),o.name,o.kind==="kuljetus"?"Kuljetus":"Nouto",PAY(o),r2(o.subtotal),r2(o.fee),r2(o.discount),r2(o.total),V(o),r2(+o.total-V(o)),o.status==="peruttu"?"Hylätty":"Myyty",o.pay_status==="palautettu"?"Kyllä":"",(o.pay==="kortti"||o.pay==="kateinen")&&o.status!=="peruttu"?"Kirjattu kassaan ✓":"",o.stripe_pi||""]));
  const stx=[["Pvm","Tyyppi","Kuvaus","Brutto €","Stripen kulu €","Netto €","Käytettävissä","Viite"]].concat(tx.slice().sort((a,b)=>a.created-b.created).map(x=>[dt(x.created),TY[x.type]||x.type,x.desc,x.amount,-x.fee,x.net,dt(x.available_on),x.src||x.id]));
  const spo=[["Luotu","Pankissa","Summa €","Tila","Viite"]].concat(po.slice().sort((a,b)=>a.created-b.created).map(p=>[dt(p.created),dt(p.arrival),p.amount,{paid:"Maksettu",pending:"Odottaa",in_transit:"Matkalla",failed:"Epäonnistui",canceled:"Peruttu"}[p.status]||p.status,p.id]));
  const dd=[["Päivä","Tilauksia","Myynti €","ALV €","Veroton €"]].concat(Object.keys(days).sort().map(d=>{const g=r2(days[d].reduce((s,o)=>s+ +o.total,0)),v=r2(days[d].reduce((s,o)=>s+V(o),0));return[fd(d),days[d].length,g,v,r2(g-v)]}));
  const pp=[["Tuote","Kpl","Myynti €"]].concat(Object.entries(pr).sort((a,b)=>b[1].s-a[1].s).map(([k,v])=>[k,v.q,r2(v.s)]));
  return {sum,ord,stx,spo,dd,pp,MN,y,gross,vat,ok,canc,by,sm,chg,rf,tx,po,oth,S,r2,paid,giftPaid,GS,GY,GA,gUse}}
async function xlsRep(ok,canc,days,pr){const X=await xlsLib(),D=await repData(ok,canc,days,pr);
  const wb=X.utils.book_new(),add=(rows,name,w)=>{const ws=X.utils.aoa_to_sheet(rows);ws["!cols"]=w.map(c=>({wch:c}));X.utils.book_append_sheet(wb,ws,name)};
  add(D.sum,"Yhteenveto",[42,14,14]);add(D.ord,"Tilaukset",[10,11,7,22,10,15,11,11,10,11,12,11,9,10,17,30]);add(D.stx,"Stripe-tapahtumat",[11,18,30,11,14,11,14,30]);add(D.spo,"Tilitykset pankkiin",[11,11,11,12,30]);add(D.dd,"Myynti päivittäin",[14,10,12,10,12]);add(D.pp,"Tuotteet",[34,8,12]);
  await saveFile(new Blob([X.write(wb,{type:"array",bookType:"xlsx"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),`Malakai-kirjanpito-${repM}.xlsx`);toast("Raportti ladattu")}
// ---------- Kirjanpitoraportti PDF (A4)
let PDFP=null;const pdfLib=()=>PDFP||(PDFP=(async()=>{const ld=src=>new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=()=>rej(new Error("PDF-kirjaston lataus epäonnistui"));document.head.append(s)});
  if(!window.jspdf)await ld("vendor/jspdf.umd.min.js?v=1");if(!window.jspdf.jsPDF.API.autoTable)await ld("vendor/jspdf.plugin.autotable.min.js?v=1");return window.jspdf.jsPDF})().catch(e=>{PDFP=null;throw e}));
async function pdfRep(ok,canc,days,pr){const J=await pdfLib(),D=await repData(ok,canc,days,pr),doc=new J({unit:"mm",format:"a4"}),W=210;
  const E=n=>typeof n==="number"?(n<0?"-":"")+Math.abs(n).toFixed(2).replace(".",",").replace(/\B(?=(\d{3})+(?!\d))/g," ")+" €":String(n??"").replace(/−/g,"-");
  const INK=[11,11,11],YEL=[227,165,28],RED=[179,18,31],MUT=[107,102,96];
  const head=()=>{doc.setFillColor(...INK);doc.rect(0,0,W,22,"F");doc.setFillColor(...YEL);doc.rect(0,22,W,1.2,"F");doc.setTextColor(255);doc.setFont("times","normal");doc.setFontSize(18);doc.text("Malakai",14,12);doc.setFont("helvetica","bold");doc.setFontSize(6.5);doc.setCharSpace(1.6);doc.text("RAVINTOLA",14.3,17);doc.setCharSpace(0);doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text("Y-tunnus 3305891-1 · Tampereentie 414, 33880 Lempäälä",W-14,11,{align:"right"});doc.text("045 353 7000 · malakairavintola.fi",W-14,16,{align:"right"})};
  head();doc.setTextColor(...INK);doc.setFont("helvetica","bold");doc.setFontSize(17);doc.text("Kirjanpitoraportti – "+D.MN+" "+D.y,14,36);
  doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(...MUT);doc.text("Nettitilaukset ja nettimaksut · summat sisältävät ALV:n 13,5 % · laadittu "+new Date().toLocaleString("fi-FI",{timeZone:"Europe/Helsinki"}),14,42);
  // tunnusluvut
  const tiles=[["Myynti (sis. ALV)",E(D.gross)],["ALV 13,5 %",E(D.vat)],["Veroton",E(D.r2(D.gross-D.vat))],["Tilauksia",String(D.ok.length)]];
  tiles.forEach((x,i)=>{const X0=14+i*45.5;doc.setFillColor(250,248,244);doc.setDrawColor(236,232,225);doc.roundedRect(X0,47,43,20,2,2,"FD");doc.setFontSize(7.5);doc.setTextColor(...MUT);doc.text(x[0],X0+4,53);doc.setFont("helvetica","bold");doc.setFontSize(12.5);doc.setTextColor(...INK);doc.text(x[1],X0+4,62);doc.setFont("helvetica","normal")});
  const opts={theme:"grid",margin:{left:14,right:14,top:30},styles:{font:"helvetica",fontSize:8.5,cellPadding:2,lineColor:[236,232,225],lineWidth:.2,textColor:INK},headStyles:{fillColor:INK,textColor:255,fontStyle:"bold"},alternateRowStyles:{fillColor:[250,248,244]},didDrawPage:d=>{if(d.pageNumber>1&&d.cursor&&doc.internal.getNumberOfPages()===d.pageNumber&&!doc.__h){}}};
  let yy=74;const sec=(title,cols,rows,extra={})=>{if(yy>250){doc.addPage();head();yy=32}doc.setFont("helvetica","bold");doc.setFontSize(11);doc.setTextColor(...RED);doc.text(title,14,yy);doc.autoTable({...opts,startY:yy+2.5,head:[cols],body:rows.length?rows:[[{content:"Ei tapahtumia tällä kaudella.",colSpan:cols.length,styles:{textColor:MUT,fontStyle:"italic"}}]],...extra,willDrawPage:()=>{},didDrawPage:d=>{if(d.pageNumber>1&&!doc.__hp?.[d.pageNumber]){doc.__hp=doc.__hp||{};doc.__hp[d.pageNumber]=1;head()}}});yy=doc.lastAutoTable.finalY+9};
  const kv=(rows,b)=>rows.map(r=>[r[0],{content:E(r[1]),styles:{halign:"right",fontStyle:b&&b.includes(r[0])?"bold":"normal"}}]);
  const sm=D.sm,by=D.by,R=D.r2;
  sec("Myynti",["Erä","Summa"],kv([["Tuotemyynti",sm(D.ok,"subtotal")],["Kuljetusmaksut",sm(D.ok,"fee")],["Alennukset ja bonuskupongit",-sm(D.ok,"discount")],["Myynti yhteensä (sis. ALV)",D.gross],["josta ALV 13,5 %",D.vat],["Veroton myynti",R(D.gross-D.vat)]],["Myynti yhteensä (sis. ALV)"]),{columnStyles:{1:{cellWidth:45}}});
  sec("Maksutavat",["Maksutapa","Kpl","Summa"],[["Maksettu netissä (Stripe)",by("netti").length,D.paid(by("netti"))],["Kortilla paikan päällä – kirjattu kassaan",by("kortti").length,D.paid(by("kortti"))],["Käteisellä paikan päällä – kirjattu kassaan",by("kateinen").length,D.paid(by("kateinen"))],["Lahjakortilla",D.ok.filter(o=>+o.gift_amt>0).length,D.giftPaid],["Hylätyt / perutut tilaukset",D.canc.length,""]].map(r=>[r[0],{content:String(r[1]),styles:{halign:"right"}},{content:r[2]===""?"":E(r[2]),styles:{halign:"right"}}]),{columnStyles:{1:{cellWidth:20},2:{cellWidth:45}}});
  {const kas=by("kortti").concat(by("kateinen")),kv=D.r2(D.paid(by("kortti"))+D.paid(by("kateinen")));sec("Kirjanpitoon",["Erä","Kpl","Summa"],[["Jo kassajärjestelmässä (paikan päällä maksetut) – ei kirjata uudelleen",kas.length,kv],["Kirjataan tästä raportista (netissä maksetut + lahjakortit)",D.ok.length-kas.length,D.r2(D.gross-kv)]].map(r=>[r[0],{content:String(r[1]),styles:{halign:"right"}},{content:E(r[2]),styles:{halign:"right"}}]),{columnStyles:{1:{cellWidth:20},2:{cellWidth:45}}})}
  sec("Lahjakortit",["Erä","Kpl","Summa"],[["Myydyt lahjakortit netissä",D.GS.length,R(D.GS.reduce((s,g)=>s+ +g.amount,0))],["Yrityksille myydyt (nimellisarvo)",D.GY.length,R(D.GY.reduce((s,g)=>s+ +g.amount,0))],["– yrityksiltä maksettava (lasku / kassa)","",R(D.GY.reduce((s,g)=>s+ +(g.price??g.amount),0))],["– yritysalennus","",R(D.GY.reduce((s,g)=>s+ +g.amount-(+(g.price??g.amount)),0))],["Käytetty nettitilauksissa","",D.gUse(false)],["Käytetty kassalla","",D.gUse(true)],["Voimassa oleva saldo yhteensä",D.GA.length,R(D.GA.reduce((s,g)=>s+ +g.balance,0))]].map(r=>[r[0],{content:String(r[1]),styles:{halign:"right"}},{content:E(r[2]),styles:{halign:"right"}}]),{columnStyles:{1:{cellWidth:20},2:{cellWidth:45}}});
  doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(...MUT);doc.text("Lahjakortin myynti ei ole ALV-myyntiä – ALV 13,5 % tilitetään, kun lahjakortti käytetään.",14,yy-4);yy+=4;
  const st=D.sum.slice(D.sum.findIndex(r=>r[0]==="STRIPE (nettimaksut)")+1).filter(r=>r.length===2&&typeof r[1]==="number");
  sec("Stripe – nettimaksut",["Erä","Summa"],kv(st,["Netto Stripe-saldoon"]),{columnStyles:{1:{cellWidth:45}}});
  doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(...MUT);doc.text(doc.splitTextToSize("Stripen kulut laskuttaa Stripe Payments Europe Ltd. (Irlanti) – käännetty verovelvollisuus. Kuukausittainen kululasku: Stripe > Settings > Documents."+(D.S.txErr?" Stripe-tietoja ei saatu: "+D.S.txErr:""),182),14,yy-4);yy+=6;
  const num=(rows,ix)=>rows.map(r=>r.map((c,i)=>ix.includes(i)?{content:E(c),styles:{halign:"right"}}:String(c??"")));
  sec("Tilaukset",["Nro","Pvm","Klo","Asiakas","Tapa","Maksu","Yhteensä","ALV","Tila"],num(D.ord.slice(1).map(r=>[r[0],r[1],r[2],r[3],r[4],r[5],r[9],r[10],r[12]+(r[13]?" (palautettu)":"")]),[6,7]),{styles:{...opts.styles,fontSize:7.5}});
  sec("Stripe-tapahtumat",["Pvm","Tyyppi","Kuvaus","Brutto","Kulu","Netto"],num(D.stx.slice(1).map(r=>[r[0],r[1],r[2],r[3],r[4],r[5]]),[3,4,5]),{styles:{...opts.styles,fontSize:7.5}});
  sec("Tilitykset pankkitilille",["Luotu","Pankissa","Summa","Tila"],num(D.spo.slice(1).map(r=>[r[0],r[1],r[2],r[3]]),[2]));
  sec("Myynti päivittäin",["Päivä","Tilauksia","Myynti","ALV","Veroton"],num(D.dd.slice(1),[2,3,4]));
  sec("Myydyt tuotteet",["Tuote","Kpl","Myynti"],num(D.pp.slice(1),[2]));
  const n=doc.internal.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setFontSize(7.5);doc.setTextColor(...MUT);doc.text("Malakai Ravintola · Kirjanpitoraportti "+D.MN+" "+D.y,14,290);doc.text("Sivu "+i+" / "+n,W-14,290,{align:"right"})}
  await saveFile(doc.output("blob"),`Malakai-kirjanpito-${repM}.pdf`);toast("PDF ladattu")}

// ---------- Lahjakortit: haku, käyttö kassalla, lista
let GCL=null,GCQ="";
async function gcLoad(){const{data,error}=await SB.from("gift_cards").select("*,gift_card_uses(amount,note,order_no,created_at)").neq("status","maksu").order("created_at",{ascending:false}).limit(300);if(error)throw new Error(error.message);GCL=data||[]}
// Yrityksen lahjakortit: monta kerralla + tuloste
function gcPrint(cards,co,amt,exp){const w=window.open("","_blank");if(!w){toast("Salli ponnahdusikkunat tulostusta varten",true);return}
  const esc=x=>String(x).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Lahjakortit ${esc(co)}</title><style>@page{size:A4;margin:10mm}body{font-family:Georgia,serif;margin:0}.g{display:grid;grid-template-columns:1fr 1fr;gap:6mm}.c{border:1.5px solid #b8902f;border-radius:4mm;padding:6mm 7mm;height:52mm;box-sizing:border-box;background:#14100c;color:#fff;position:relative;break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}.c small{display:block;letter-spacing:.3em;color:#d6a640;font:700 9pt Arial}.c h2{margin:2mm 0 0;font-size:20pt;font-weight:400}.c b{position:absolute;right:7mm;top:6mm;font:700 24pt Arial}.c code{display:block;margin-top:5mm;font:700 15pt "Courier New",monospace;letter-spacing:.08em;color:#d6a640}.c p{margin:2mm 0 0;font:8.5pt Arial;color:#cfc7bb}h1{font:600 12pt Arial;margin:0 0 5mm}</style>
  <h1>${esc(co)} · ${cards.length} × ${eur(amt)} · voimassa ${exp} asti</h1><div class="g">${cards.map(g=>`<div class="c"><small>LAHJAKORTTI</small><h2>Malakai Ravintola</h2><b>${eur(amt)}</b><code>${g.code}</code><p>Voimassa ${exp} asti · Tampereentie 414, Lempäälä · malakairavintola.fi<br>Näytä koodi kassalla tai käytä nettitilauksessa.</p></div>`).join("")}</div><script>onload=()=>setTimeout(()=>print(),300)<\/script>`);w.document.close()}
function gcBulk(){const co=mk("input",{placeholder:"Esim. Oy Yritys Ab"}),em=mk("input",{type:"email",placeholder:"yhteyshenkilö@yritys.fi"}),
  n=mk("input",{type:"number",min:"1",max:"100",value:"10",style:"max-width:110px"}),a=mk("select",{},[20,30,40,50].map(v=>mk("option",{value:v,text:v+" €",selected:v===30}))),
  pct=mk("input",{type:"number",min:"0",max:"50",value:"10",style:"max-width:110px"}),pay=mk("select",{},mk("option",{value:"lasku",text:"Lasku"}),mk("option",{value:"kassa",text:"Maksettu kassalla"})),
  snd=mk("input",{type:"checkbox",checked:true}),sum=mk("p",{class:"mut",style:"font-weight:600"}),res=mk("div");
  const calc=()=>{const k=Math.max(0,Math.floor(+n.value||0)),v=+a.value,p=Math.max(0,Math.min(50,+pct.value||0)),pr=Math.round(v*(1-p/100)*100)/100;sum.textContent=`${k} × ${eur(v)} = ${eur(k*v)}${p?` · alennus −${p} % (−${eur(k*v-k*pr)})`:""} · maksettava ${eur(k*pr)}`};
  n.oninput=()=>{if((+n.value||0)<10&&+pct.value===10)pct.value=0;else if((+n.value||0)>=10&&+pct.value===0)pct.value=10;calc()};a.onchange=calc;pct.oninput=calc;calc();
  return mk("section",{class:"card"},mk("h3",{text:"Yrityksen lahjakortit"}),mk("p",{class:"mut",text:"Tee yritykselle monta lahjakorttia kerralla. Yritystarjous: vähintään 10 kpl −10 %. Koodit voi lähettää yhteyshenkilölle sähköpostiin ja tulostaa korteiksi."}),
    lab("Yritys",co),lab("Yhteyshenkilön sähköposti",em),mk("div",{class:"row"},lab("Kpl",n),lab("Arvo / kortti",a),lab("Alennus %",pct),lab("Maksutapa",pay)),
    mk("label",{class:"f",style:"flex-direction:row;align-items:center;gap:8px"},snd,"Lähetä koodit yhteyshenkilön sähköpostiin"),sum,
    mk("div",{class:"row"},act("Luo lahjakortit",async()=>{const k=Math.floor(+n.value||0);if(!confirm(`Luodaanko ${k} lahjakorttia (${eur(+a.value)}) yritykselle ${co.value.trim()}?`))return;
      const r=await api("gift_bulk",{company:co.value,email:em.value,count:k,amount:+a.value,pct:+pct.value||0,pay:pay.value,send:snd.checked});
      const exp=fd(hDate(r.expires)),codes=r.cards.map(g=>g.code).join("\n");toast(`Luotu ${r.cards.length} lahjakorttia${r.sent?" · koodit lähetetty":""}`);
      res.textContent="";res.append(mk("div",{class:"card",style:"margin-top:12px"},mk("b",{text:`Erä ${r.batch}: ${r.cards.length} × ${eur(+a.value)} · maksettava ${eur(r.total)} (${pay.value==="lasku"?"laskulla":"kassalla"})`}),
        mk("pre",{style:"white-space:pre-wrap;font-family:Courier New,monospace;margin:10px 0",text:codes}),
        mk("div",{class:"row"},act("Tulosta kortit",async()=>gcPrint(r.cards,co.value.trim(),+a.value,exp),"y"),act("Kopioi koodit",async()=>{await navigator.clipboard.writeText(codes);toast("Koodit kopioitu")},"o"))));
      GCL=null;gcLoad().catch(()=>{})},"y")),res)}
function vGift(m){if(GCL===null){m.append(mk("p",{class:"mut",text:"Ladataan…"}));gcLoad().then(render).catch(e=>{GCL=[];toast(e.message,true);render()});return}
  const st={aktiivinen:"Voimassa",kaytetty:"Käytetty",peruttu:"Peruttu"},now=Date.now(),act0=GCL.filter(g=>g.status==="aktiivinen"&&(!g.expires_at||Date.parse(g.expires_at)>now));
  const sumA=(a,k)=>a.reduce((s,g)=>s+ +g[k],0);
  m.append(mk("div",{class:"tiles"},mk("div",{class:"tile"},mk("small",{text:"Myyty yhteensä"}),mk("b",{text:GCL.length+" kpl · "+eur(sumA(GCL,"amount"))})),mk("div",{class:"tile"},mk("small",{text:"Voimassa oleva saldo"}),mk("b",{text:eur(sumA(act0,"balance"))})),mk("div",{class:"tile"},mk("small",{text:"Käytetty"}),mk("b",{text:eur(sumA(GCL,"amount")-sumA(GCL,"balance"))}))));
  const q=mk("input",{placeholder:"MALA-XXXX-XXXX tai nimi / sähköposti",value:GCQ,autocapitalize:"characters"});q.oninput=()=>{GCQ=q.value;draw()};
  m.append(gcBulk());
  const list=mk("div");m.append(mk("section",{class:"card"},mk("h3",{text:"Hae lahjakortti"}),mk("p",{class:"mut",text:"Kun asiakas maksaa lahjakortilla kassalla, hae koodi ja veloita summa – saldo päivittyy heti."}),lab("Koodi tai nimi",q)),list,
    mk("section",{class:"card"},mk("h3",{text:"Lahjakorttisivu asiakkaille"}),mk("p",{class:"mut",text:"Asiakkaat ostavat lahjakortin osoitteesta malakairavintola.fi/lahjakortti.html – maksu Stripellä, kortti lähetetään sähköpostiin. Saldon voi tarkistaa samalla sivulla."}),mk("div",{class:"row"},mk("a",{class:"btn o",href:"lahjakortti.html",target:"_blank",rel:"noopener",text:"Avaa lahjakorttisivu"}))));
  const card=g=>{const exp=g.expires_at?fd(hDate(g.expires_at)):"–",old=g.expires_at&&Date.parse(g.expires_at)<now;
    const amt=mk("input",{type:"number",min:"0.01",step:"0.01",placeholder:"Summa €",style:"max-width:140px"});
    const uses=(g.gift_card_uses||[]).slice().sort((a,b)=>a.created_at<b.created_at?-1:1);
    return mk("section",{class:"card"},mk("div",{class:"row",style:"justify-content:space-between;align-items:center"},mk("h3",{style:"margin:0;font-family:Courier New,monospace;letter-spacing:.08em",text:g.code}),mk("span",{class:"pill",text:old?"Vanhentunut":st[g.status]||g.status})),
      mk("div",{class:"kv"},mk("span",{text:"Saldo / arvo"}),mk("b",{text:eur(+g.balance)+" / "+eur(+g.amount)})),
      mk("div",{class:"kv"},mk("span",{text:"Ostaja"}),mk("b",{text:(g.buyer_name||"")+" · "+g.buyer_email})),
      g.mode==="gift"?mk("div",{class:"kv"},mk("span",{text:"Lahjan saaja"}),mk("b",{text:(g.recipient_name||"")+" · "+(g.recipient_email||"")})):null,
      mk("div",{class:"kv"},mk("span",{text:"Ostettu · voimassa"}),mk("b",{text:(g.paid_at?fd(hDate(g.paid_at)):"–")+" · "+exp+" asti"})),
      uses.length?mk("div",{class:"mut",style:"margin-top:8px;font-size:.85rem"},uses.map(u=>mk("div",{text:fd(hDate(u.created_at))+" · "+(+u.amount<0?"+"+eur(-u.amount):"−"+eur(+u.amount))+" · "+(u.note||"")+(u.order_no?" #"+u.order_no:"")}))):null,
      g.status==="aktiivinen"&&!old&&+g.balance>0?mk("div",{class:"row",style:"margin-top:10px;align-items:center"},amt,act("Veloita kassalla",async()=>{const v=Math.round(+amt.value*100)/100;if(!(v>0))throw new Error("Kirjoita summa");if(!confirm(`Veloitetaanko ${eur(Math.min(v,+g.balance))} lahjakortilta ${g.code}?`))return;const r=await api("gift_use",{code:g.code,amount:v});toast(`Veloitettu ${eur(r.taken)} · saldoa jäljellä ${eur(r.balance)}`);await gcLoad();render()},"y")):null,
      mk("div",{class:"row",style:"margin-top:8px"},act("Lähetä koodi uudelleen",async()=>{const to=prompt("Sähköpostiosoite:",g.mode==="gift"?g.recipient_email:g.buyer_email);if(!to)return;await api("gift_resend",{id:g.id,to});toast("Lähetetty: "+to)},"o")))};
  const draw=()=>{list.textContent="";const v=GCQ.trim().toLowerCase().replace(/\s+/g,"");const L=v?GCL.filter(g=>[g.code,g.buyer_name,g.buyer_email,g.recipient_name,g.recipient_email].some(x=>String(x||"").toLowerCase().replace(/\s+/g,"").includes(v))):GCL.slice(0,20);
    if(!L.length)list.append(mk("p",{class:"mut",text:v?"Ei osumia.":"Ei vielä myytyjä lahjakortteja."}));else L.forEach(g=>list.append(card(g)))};draw()}

function vProd(m){const out=new Set(OCFG.soldout||[]),hid=new Set(OCFG.hidden||[]),M=SITE.menu||{},sq=mk("input",{type:"search",placeholder:"Hae tuotetta…"}),list=mk("div");
  const save=async(msg)=>{OCFG={...OCFG,soldout:[...out],hidden:[...hid]};try{await saveCfg(msg)}catch(e){toast(e.message,true)}};
  const sw=(on,lab,fn,cls)=>mk("button",{class:"psw"+(on?" on":"")+(cls?" "+cls:""),"aria-pressed":on?"true":"false",onclick:fn},mk("i"),mk("span",{text:lab}));
  const draw=()=>{const v=sq.value.trim().toLowerCase();list.textContent="";Object.entries(M).forEach(([cat,o])=>{const its=(o.items||[]).filter(i=>(+i[2]>0||i[0]==="Oma valinta")&&(!v||i[0].toLowerCase().includes(v)));if(!its.length)return;
    list.append(mk("h3",{text:cat,style:"margin:20px 0 6px"}),mk("div",{class:"plist"},its.map(i=>{const k=cat+"|"+i[0],h=hid.has(k),so=out.has(k);
      return mk("div",{class:"prow"+(h?" hid":"")},mk("div",{class:"pn"},mk("b",{text:i[0]}),mk("small",{text:(+i[2]>0?eur(+i[2]):"")+(h?" · piilotettu":so?" · loppu":"")})),
        sw(!h,h?"Piilossa":"Näkyy",()=>{if(h)hid.delete(k);else hid.add(k);save(h?i[0]+" näkyy taas tilaussivulla":i[0]+" piilotettu tilaussivulta")}),
        sw(so,so?"Loppu":"Myynnissä",()=>{if(so)out.delete(k);else out.add(k);save(so?i[0]+" taas myynnissä":i[0]+" merkitty loppuneeksi")},"red"))})))})};
  sq.oninput=draw;draw();
  m.append(mk("section",{class:"card"},mk("h2",{text:"Tuotteet tilaussivulla"}),
    mk("p",{class:"mut",text:"Näkyy / Piilossa: piilotettu tuote poistuu kokonaan tilaussivulta, eikä sitä voi tilata. Myynnissä / Loppu: tuote näkyy, mutta siinä lukee LOPPU. Paina uudelleen, niin tuote palaa. Hinnat muokataan sivuston ylläpidossa."}),
    mk("div",{class:"kv"},mk("span",{text:"Piilotettuja"}),mk("b",{text:String(hid.size)})),mk("div",{class:"kv"},mk("span",{text:"Loppuneita"}),mk("b",{text:String(out.size)})),
    sq,(out.size||hid.size)?mk("div",{style:"margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"},hid.size?act("Näytä kaikki",async()=>{OCFG={...OCFG,hidden:[]};await saveCfg("Kaikki tuotteet näkyvissä")},"o"):null,out.size?act("Kaikki taas myynnissä",async()=>{OCFG={...OCFG,soldout:[]};await saveCfg("Kaikki tuotteet myynnissä")},"o"):null):null,list))}

function vCamp(m){const c=OCFG,inp=mk("input",{type:"number",min:"0",max:"50",value:c.firstPct??15});
  const mo=hToday().slice(0,7),L=live().filter(o=>hDate(o.created_at).slice(0,7)===mo),fst=L.filter(o=>o.discount>0&&!/^Kanta/.test(o.discount_note||"")),loy=L.filter(o=>/^Kanta/.test(o.discount_note||""));
  m.append(mk("section",{class:"card"},mk("h2",{text:"Uuden asiakkaan etu"}),mk("div",{class:"store"},mk("span",{class:"sav",style:"background:var(--y);color:#111;font:800 1rem Inter"},"−"+(c.firstPct||0)+"%"),mk("div",null,mk("b",null,"Ensimmäinen tilaus",mk("span",{class:"tag",text:(+c.firstPct>0)?"Käynnissä":"Pois"})),mk("small",{text:"Alennus koko tilauksesta, lasketaan automaattisesti kassalla"}))),
    mk("div",{class:"tiles",style:"margin:10px 0 16px"},mk("div",{class:"tile"},mk("small",{text:"Uusia asiakkaita (kk)"}),mk("b",{text:String(fst.length)})),mk("div",{class:"tile"},mk("small",{text:"Annetut alennukset (kk)"}),mk("b",{text:eur(fst.reduce((x,o)=>x+ +o.discount,0))})),mk("div",{class:"tile"},mk("small",{text:"Uusien myynti (kk)"}),mk("b",{text:eur(sumT(fst))})),mk("div",{class:"tile"},mk("small",{text:"Kaikki tilaukset (kk)"}),mk("b",{text:String(L.length)}))),
    lab("Alennus % (0 = pois päältä)",inp),act("Tallenna",async()=>{OCFG={...OCFG,firstPct:Math.max(0,Math.min(50,+inp.value||0))};await saveCfg("Kampanja tallennettu")},"y")),
    mk("section",{class:"card"},mk("h2",{text:"Bonuskupongit"}),mk("p",{class:"mut",text:"Asiakas saa 1 pisteen jokaisesta maksetusta eurosta, kun tilaus on luovutettu. Pisteet ja kupongit näkyvät asiakkaan Oma tili -sivulla, ja kupongin voi käyttää kassalla kirjautuneena."}),
      mk("div",{class:"store"},mk("div",null,mk("b",{text:"Kupongit kierroksella (300 p)"}),mk("p",{class:"mut",text:"50 p −1 € · 90 p −2 € · 120 p −3 € · 150 p −5 € · 200 p −7 € · 250 p −9 € · 300 p −12 €. Sen jälkeen uusi kierros. Yksi kuponki / tilaus, tilauksen oltava väh. 2× kupongin arvo. Perutusta tilauksesta kuponki palautuu."})))),

    mk("section",{class:"card"},mk("h2",{text:"Markkinointimateriaalit"}),mk("p",{class:"mut",text:"Tulostettavat QR-tarrat ja flyerit ohjaavat suoraan tilaussivulle."}),
      mk("div",{class:"row"},mk("a",{class:"btn o",href:"media/Malakai-QR-tarra-tulostus.pdf",target:"_blank",rel:"noopener",text:"QR-tarra (PDF)"}),mk("a",{class:"btn o",href:"media/Malakai-QR-flyer-tulostus.pdf",target:"_blank",rel:"noopener",text:"A5-flyer (PDF)"}),mk("a",{class:"btn o",href:"media/Malakai-lounaspassi-juliste-A4.pdf",target:"_blank",rel:"noopener",text:"Lounaspassi-juliste A4 (PDF)"}),mk("a",{class:"btn o",href:"tilaa.html",target:"_blank",rel:"noopener",text:"Tilaussivu"}))))}

async function cusLoad(){const [a,b]=await Promise.all([SB.from("customers").select("*").order("last_order",{ascending:false}),SB.rpc("owner_accounts")]);if(a.error)throw new Error(a.error.message);CUS=a.data||[];ACC=b.error?[]:(b.data||[])}
let ACC=null;
function vAcc(){const L=ACC||[],dt=d=>d?fd(String(d).slice(0,10)):"",now=Date.now(),w=L.filter(a=>now-new Date(a.created_at)<7*864e5).length;
  const aq=mk("input",{type:"search",placeholder:"Hae tilin luoneista…"}),box=mk("div",{class:"scroll"});
  const draw=()=>{const v=aq.value.trim().toLowerCase(),rows=L.filter(a=>!v||[a.name,a.phone,a.email].join(" ").toLowerCase().includes(v));box.textContent="";
    const tb=mk("table",{class:"list"},mk("tr",null,["Nimi","Sähköposti","Puhelin","Tili luotu","Vahvistettu","Viimeksi kirjautunut","Tilauksia","Pisteet"].map(h=>mk("th",{text:h}))));
    rows.forEach(a=>tb.append(mk("tr",null,mk("td",{text:a.name||"–"}),mk("td",null,mk("a",{href:"mailto:"+a.email,text:a.email})),mk("td",null,a.phone?mk("a",{href:"tel:"+a.phone,text:a.phone}):""),
      mk("td",{text:dt(a.created_at)}),mk("td",{text:a.confirmed_at?"Kyllä":"Ei vielä"}),mk("td",{text:dt(a.last_sign_in_at)}),mk("td",{text:a.orders}),mk("td",null,mk("b",{text:a.points+" p"})))));
    if(!rows.length)tb.append(mk("tr",null,mk("td",{colspan:"8",class:"mut",text:"Ei osumia."})));box.append(tb)};aq.oninput=draw;draw();
  return mk("section",{class:"card"},mk("h2",{text:"Tilin luoneet asiakkaat"}),
    mk("div",{class:"tiles",style:"margin-bottom:16px"},mk("div",{class:"tile"},mk("small",{text:"Tilejä yhteensä"}),mk("b",{text:String(L.length)})),mk("div",{class:"tile"},mk("small",{text:"Uusia 7 pv"}),mk("b",{text:String(w)})),mk("div",{class:"tile"},mk("small",{text:"Vahvistettu"}),mk("b",{text:String(L.filter(a=>a.confirmed_at).length)})),mk("div",{class:"tile"},mk("small",{text:"Tilanneet"}),mk("b",{text:String(L.filter(a=>a.orders>0).length)}))),
    L.length?[aq,mk("div",{style:"height:10px"}),box,mk("div",{class:"row",style:"margin-top:14px"},act("Lataa tilit (CSV)",async()=>dl("malakai-asiakastilit.csv",["nimi;sahkoposti;puhelin;tili_luotu;vahvistettu;viimeksi_kirjautunut;tilauksia;pisteet"].concat(L.map(a=>[q(a.name),q(a.email),q(a.phone),q(dt(a.created_at)),a.confirmed_at?"kylla":"ei",q(dt(a.last_sign_in_at)),a.orders,a.points].join(";"))).join("\n")),"o"))]
      :mk("p",{class:"mut",text:"Kukaan ei ole vielä luonut tiliä. Tilit näkyvät tässä heti, kun asiakas rekisteröityy Oma tili -sivulla."}))}
function vCust(m){if(CUS===null){m.append(mk("p",{class:"mut",text:"Ladataan…"}));cusLoad().then(render).catch(e=>{CUS=[];toast(e.message,true);render()});return}
  const cq=mk("input",{type:"search",placeholder:"Hae nimellä, puhelimella tai sähköpostilla…"}),box=mk("div",{class:"scroll"});
  const draw=()=>{const v=cq.value.trim().toLowerCase(),rows=CUS.filter(c=>!v||[c.name,c.phone,c.email].join(" ").toLowerCase().includes(v));box.textContent="";
    const tb=mk("table",{class:"list"},mk("tr",null,["Nimi","Puhelin","Sähköposti","Osoite","Tilauksia","Ostot","Pisteet","Viimeisin","Palautepyyntö"].map(h=>mk("th",{text:h}))));
    rows.forEach(c=>{const cb=mk("input",{type:"checkbox",style:"width:auto"});cb.checked=c.review_mail!==false;cb.onchange=async()=>{const {error}=await SB.from("customers").update({review_mail:cb.checked}).eq("id",c.id);if(error){toast(error.message,true);cb.checked=!cb.checked}else{c.review_mail=cb.checked;toast(cb.checked?"Palautepyynnöt päällä":"Palautepyynnöt pois tältä asiakkaalta")}};
      tb.append(mk("tr",null,mk("td",{text:c.name||""}),mk("td",null,c.phone?mk("a",{href:"tel:"+c.phone,text:c.phone}):""),mk("td",null,mk("a",{href:"mailto:"+c.email,text:c.email})),mk("td",{text:[c.address,c.zip,c.city].filter(Boolean).join(" ")}),mk("td",{text:c.orders}),mk("td",{text:eur(c.spent)}),mk("td",{text:(c.points||0)+" p"}),mk("td",{text:c.last_order?fd(c.last_order.slice(0,10)):""}),mk("td",null,cb)))});
    box.append(tb)};cq.oninput=draw;draw();
  const tot=CUS.reduce((x,c)=>x+ +c.spent,0),rep=CUS.filter(c=>c.orders>1).length;
  m.append(vAcc());
  m.append(mk("section",{class:"card"},mk("h2",{text:"Asiakasrekisteri (kaikki tilanneet)"}),
    mk("div",{class:"tiles",style:"margin-bottom:16px"},mk("div",{class:"tile"},mk("small",{text:"Asiakkaita"}),mk("b",{text:String(CUS.length)})),mk("div",{class:"tile"},mk("small",{text:"Palaavia"}),mk("b",{text:String(rep)})),mk("div",{class:"tile"},mk("small",{text:"Ostot yhteensä"}),mk("b",{text:eur(tot)})),mk("div",{class:"tile"},mk("small",{text:"Keskim. / asiakas"}),mk("b",{text:CUS.length?eur(tot/CUS.length):"–"}))),
    CUS.length?[cq,mk("div",{style:"height:10px"}),box,mk("div",{class:"row",style:"margin-top:14px"},act("Lataa asiakkaat (CSV)",async()=>dl("malakai-tilausasiakkaat.csv",["nimi;puhelin;sahkoposti;osoite;postinumero;paikkakunta;tilauksia;ostot_eur;ensimmainen;viimeisin"].concat(CUS.map(c=>[q(c.name),q(c.phone),q(c.email),q(c.address),q(c.zip),q(c.city),c.orders,fe2(c.spent),q(c.first_order?fd(c.first_order.slice(0,10)):""),q(c.last_order?fd(c.last_order.slice(0,10)):"")].join(";"))).join("\n")),"o"))]
      :mk("p",{class:"mut",text:"Asiakkaat tallentuvat tähän automaattisesti ensimmäisestä nettitilauksesta lähtien."}),
    mk("p",{class:"mut",style:"margin-top:12px",text:"Palautepyyntö lähtee sähköpostilla 30 min luovutuksen jälkeen. Poista rasti, jos asiakas ei halua niitä."})))}

function vYri(m){const c=OCFG,kv=(k,v)=>mk("div",{class:"kv"},mk("span",{text:k}),mk("b",null,v));
  m.append(mk("section",{class:"card"},mk("div",{class:"store",style:"padding-top:0"},mk("span",{class:"sav"},mk("img",{src:"media/logo-malakai.svg",alt:""})),mk("div",null,mk("b",{text:"Malakai Ravintola"}),mk("small",{text:"Pizza · kebab · buffet · Sääksjärvi"}))),
    kv("Osoite","Tampereentie 414, 33880 Lempäälä"),kv("Puhelin",mk("a",{href:"tel:+358453537000",text:"045 353 7000"})),kv("Verkkosivu",mk("a",{href:"index.html",target:"_blank",rel:"noopener",text:"malakairavintola.fi"})),kv("Tilaussivu",mk("a",{href:"tilaa.html",target:"_blank",rel:"noopener",text:"malakairavintola.fi/tilaa.html"})),kv("Wolt",mk("a",{href:"https://order.site/malakai-ravintola",target:"_blank",rel:"noopener",text:"order.site/malakai-ravintola"})),kv("Kirjautunut",OWNER)));
  const H=SITE.hours||{};m.append(mk("section",{class:"card"},mk("h2",{text:"Aukioloajat"}),Object.keys(WDL).map(k=>kv(WDL[k],H[k]&&H[k][0]?H[k][0].replace(":",".")+"–"+H[k][1].replace(":","."):"Suljettu")),mk("p",{class:"mut",style:"margin-top:10px",text:"Aukioloajat ohjaavat myös nettitilausta."}),mk("a",{class:"btn",href:"admin.html#aukiolo",style:"display:inline-block;margin-top:10px",text:"Muokkaa aukioloaikoja →"})));
  const f=(k,l,a={})=>{const e=mk("input",{value:c[k]??"",...a});e.onchange=()=>{OCFG={...OCFG,[k]:a.type==="number"?+String(e.value).replace(",","."):e.value}};return lab(l,e)};
  const nf=(k,l,def,a={})=>{const e=mk("input",{type:"number",value:c[k]??def,...a});e.onchange=()=>{const v=String(e.value).replace(",",".").trim();OCFG={...OCFG,[k]:v===""?null:+v}};return lab(l,e)};
  m.append(mk("section",{class:"card"},mk("h2",{text:"Tilausajat"}),
    mk("p",{class:"mut",text:"Kuinka monta minuuttia ennen ravintolan sulkemista nettitilaus sulkeutuu."}),
    mk("div",{class:"g3"},nf("ordCut","Nouto päättyy (min ennen sulkemista)",30,{min:"0",max:"180",step:"5"}),nf("delCut","Kotiinkuljetus päättyy (min ennen sulkemista)",30,{min:"0",max:"180",step:"5"})),
    act("Tallenna tilausajat",async()=>saveCfg("Tilausajat tallennettu"),"y")));
  {const H0=SITE.hours||{},cut=t=>{if(!t)return"";const[h,mi]=t.split(":").map(Number),x=h*60+(mi||0)-30;return String(Math.floor(x/60)).padStart(2,"0")+":"+String(x%60).padStart(2,"0")};
   const OH=JSON.parse(JSON.stringify(c.ordHours||Object.fromEntries(Object.keys(WDL).map(k=>[k,H0[k]&&H0[k][0]?[H0[k][0],cut(H0[k][1])]:[]]))));
   const on=mk("input",{type:"checkbox",checked:!!c.ordHoursOn});
   const rows=Object.keys(WDL).map(k=>{const h=OH[k]=OH[k]||[],a=mk("input",{type:"time",value:h[0]||""}),b=mk("input",{type:"time",value:h[1]||""}),cl=mk("input",{type:"checkbox",checked:!h[0]});
     const sync=()=>{OH[k]=cl.checked?[]:[a.value,b.value];a.disabled=b.disabled=cl.checked};cl.onchange=sync;a.onchange=sync;b.onchange=sync;a.disabled=b.disabled=cl.checked;
     return mk("div",{class:"ohr",style:"display:grid;grid-template-columns:130px 1fr 1fr auto;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid #eee"},mk("b",{text:WDL[k]}),a,b,mk("label",{class:"ohc",style:"font-size:.9em;white-space:nowrap"},cl,"Ei tilauksia"))});
   m.append(mk("section",{class:"card"},mk("h2",{text:"Nettitilauksen aukioloajat"}),
     mk("p",{class:"mut",text:"Kun tämä on päällä, nettitilaus (nouto ja kuljetus) on auki vain näinä aikoina ravintolan aukioloista riippumatta. Loppuaika = viimeinen tilausaika. Kun pois, nettitilaus seuraa ravintolan aukioloja ja yllä olevia tilausaikoja."}),
     mk("label",{class:"ohc",style:"font-weight:700;margin:8px 0 10px"},on,"Käytä erillisiä nettitilauksen aukioloja"),
     mk("div",{class:"ohh",style:"display:grid;grid-template-columns:130px 1fr 1fr auto;gap:10px;font-size:.85em;color:#777"},mk("span"),mk("span",{text:"Alkaa"}),mk("span",{text:"Viimeinen tilaus"}),mk("span")),rows,
     act("Tallenna nettitilauksen aukiolot",async()=>{for(const k of Object.keys(OH)){const h=OH[k];if(h.length&&(!h[0]||!h[1]||h[0]>=h[1]))throw new Error(WDL[k]+": tarkista kellonajat")}OCFG={...OCFG,ordHoursOn:on.checked,ordHours:OH};await saveCfg(on.checked?"Nettitilauksen omat aukiolot käytössä":"Nettitilaus seuraa ravintolan aukioloja")},"y")))}
  m.append(mk("section",{class:"card"},mk("h2",{text:"Kotiinkuljetuksen hinnat"}),
    mk("p",{class:"mut",text:"Perushinta alle rajan, sen jälkeen lisähinta per km. Katto = suurin mahdollinen kuljetusmaksu (tyhjä = ei kattoa)."}),
    mk("div",{class:"g3"},nf("fee","Perushinta €",4.9,{step:"0.1",min:"0"}),nf("delFreeKm","Perushinta enintään (km)",5,{step:"0.5",min:"0"}),nf("delPerKm","Lisähinta € / km",1,{step:"0.1",min:"0"})),
    mk("div",{class:"g3"},nf("delCap","Kuljetusmaksun katto €",6.9,{step:"0.1",min:"0"}),nf("delMax","Kuljetus enintään (km)",10,{step:"0.5",min:"1",max:"30"}),nf("delFreeOver","Ilmainen kuljetus yli (€)",60,{step:"1",min:"0"})),
    act("Tallenna kuljetushinnat",async()=>saveCfg("Kuljetushinnat tallennettu"),"y")));
  m.append(mk("section",{class:"card"},mk("h2",{text:"Tilausasetukset"}),
    mk("div",{class:"g3"},f("min","Kuljetuksen vähimmäistilaus €",{type:"number",step:"1",min:"0"}),f("prep","Noudon valmistusaika (min)",{type:"number",min:"5"})),
    mk("div",{class:"g3"},f("dtime","Kuljetuksen toimitusaika (min)",{type:"number",min:"10"}),f("area","Toimitusalue (näkyy asiakkaalle)"),f("note","Ilmoitus tilaussivulle")),
    mk("div",{class:"g3"},f("preDays","Ennakkotilaus päiviä eteenpäin (0 = pois)",{type:"number",min:"0",max:"7"})),
    act("Tallenna asetukset",async()=>saveCfg("Asetukset tallennettu"),"y")),
    mk("section",{class:"card"},mk("h2",{text:"Tili"}),mk("p",{class:"mut",text:"Kauppiasportaaliin ja ylläpitoon pääsee vain omistajan sähköpostilla ja salasanalla. Kirjaudu ulos, jos käytät yhteistä laitetta."}),act("Kirjaudu ulos",async()=>SB.auth.signOut({scope:"local"}),"r")))}


// ---------- Kävijätilastot (ei evästeitä, ei henkilötietoja)
let STATS=null,statsAt=0;
function vStats(m){
  const box=mk("div");m.append(box);
  const draw=V=>{box.textContent="";
    const P=V.periods||{},g=k=>P[k]||{views:0,visits:0},n=x=>Number(x||0).toLocaleString("fi-FI");
    const kpi=(lbl,k,pk,vs)=>mk("div",{class:"kpi"},mk("small",{text:lbl}),mk("b",{text:n(g(k).visits)}),pk&&g(pk).visits?dl1(g(k).visits,g(pk).visits,vs):mk("span",{class:"dl",text:n(g(k).views)+" sivunäyttöä"}));
    box.append(mk("section",{class:"card"},mk("h2",{text:"Kävijät"}),
      mk("div",{class:"kpis st-k"},kpi("Tänään","d1","y1","vs eilen"),kpi("7 päivää","d7","p7","vs edelliset 7 pv"),kpi("30 päivää","d30","p30","vs edelliset 30 pv"),
        mk("div",{class:"kpi"},mk("small",{text:"Sivunäyttöjä 30 pv"}),mk("b",{text:n(g("d30").views)}),mk("span",{class:"dl",text:(g("d30").visits?(g("d30").views/g("d30").visits).toFixed(1).replace(".",","):"0")+" sivua / käynti"})))));
    // Päivittäin
    let D=V.daily||[];{const f=D.findIndex(r=>r.u>0);if(f>0)D=D.slice(f)}const mx=Math.max(1,...D.map(r=>r.u));
    const bars=mk("div",{class:"st-bars",style:"grid-template-columns:repeat("+Math.max(D.length,7)+",1fr)"});
    D.forEach((r,i)=>{const d=new Date(r.d+"T12:00:00");bars.append(mk("div",{class:"st-b"+(i===D.length-1?" now":""),title:d.toLocaleDateString("fi-FI",{weekday:"short",day:"numeric",month:"numeric"})+": "+r.u+" kävijää, "+r.v+" sivunäyttöä"},
      mk("i",{style:"height:"+Math.max(2,r.u/mx*100)+"%"}),mk("span",{text:(i%5===0||i===D.length-1)?d.getDate()+"."+(d.getMonth()+1)+".":""})))});
    box.append(mk("section",{class:"card"},mk("h2",{text:"Kävijät päivittäin"}),bars,mk("p",{class:"mut st-note",text:"Paina tai vie hiiri pylvään päälle, niin näet päivän luvut."})));
    // Napit
    const C=V.clicks||{},ck=(k,lbl,ic)=>{const x=C[k]||{d1:0,d7:0,d30:0};return mk("div",{class:"st-c"},mk("span",{class:"st-ci",text:ic}),mk("div",null,mk("b",{text:lbl}),mk("small",{text:"Tänään "+n(x.d1)+" · 7 pv "+n(x.d7)})),mk("strong",{text:n(x.d30)}))};
    box.append(mk("section",{class:"card"},mk("h2",{text:"Mitä kävijät painavat (30 pv)"}),
      mk("div",{class:"st-cs"},ck("tilaa","Tilaa netistä","🛒"),ck("varaa","Varaa pöytä","📅"),ck("soita","Soita","📞"),ck("reitti","Reittiohjeet","📍"),ck("lahjakortti","Lahjakortti","💳")),
      mk("p",{class:"mut st-note",text:"Painallusten seuranta alkoi 5.12.2026, joten luvut kasvavat tästä eteenpäin."})));
    // Listat
    const PN={"/":"Etusivu","/tilaa":"Tilaa netistä","/tili":"Oma tili","/tarjoukset":"Tarjoukset","/lahjakortti":"Lahjakortti","/pikkujoulut":"Pikkujoulut","/kupongit":"Kupongit","/pizza-lempaala":"Pizza Lempäälä","/kebab-lempaala":"Kebab Lempäälä","/lounas":"Lounas (vanha)","/ruokalista":"Ruokalista (vanha)","/kayttoehdot":"Käyttöehdot","/tietosuoja":"Tietosuoja"};
    const SN={suora:"Suoraan / sovellus / QR",Google:"Google",Facebook:"Facebook",Instagram:"Instagram",TikTok:"TikTok","Muu hakukone":"Muu hakukone","QR-koodi":"QR-koodi"};
    const list=(title,rows,f,unit)=>{const tot=rows.reduce((a,r)=>a+r.n,0)||1;const c=mk("section",{class:"card"},mk("h2",{text:title}));
      if(!rows.length)c.append(mk("p",{class:"mut",text:"Ei vielä tietoja."}));
      rows.forEach(r=>c.append(mk("div",{class:"st-r"},mk("span",{text:f(r.k)}),mk("i",null,mk("em",{style:"width:"+Math.round(r.n/tot*100)+"%"})),mk("b",{text:Math.round(r.n/tot*100)+" %"}),mk("small",{text:n(r.n)+" "+unit}))));return c};
    box.append(mk("div",{class:"g2"},list("Mistä kävijät tulevat",V.sources||[],k=>SN[k]||k,"kävijää"),list("Suosituimmat sivut",V.pages||[],k=>PN[k]||k,"näyttöä")));
    box.append(mk("div",{class:"g2"},list("Laitteet",V.devices||[],k=>k==="puhelin"?"Puhelin":"Tietokone","kävijää"),(()=>{
      const H=V.hours||[],hm=Math.max(1,...H.map(r=>r.n)),hb=mk("div",{class:"st-bars st-h"});
      H.forEach(r=>hb.append(mk("div",{class:"st-b",title:"klo "+r.h+"–"+(r.h+1)+": "+r.n+" sivunäyttöä"},mk("i",{style:"height:"+Math.max(2,r.n/hm*100)+"%"}),mk("span",{text:r.h%3===0?String(r.h):""}))));
      return mk("section",{class:"card"},mk("h2",{text:"Vilkkaimmat kellonajat (30 pv)"}),hb)})()));
    box.append(mk("section",{class:"card"},mk("h3",{text:"Hyvä tietää"}),mk("p",{class:"mut",text:"Kävijä = eri laite päivässä. Sama ihminen lasketaan uudelleen eri päivinä. Tilastot eivät käytä evästeitä eikä niihin tallennu nimiä, IP-osoitteita tai muita henkilötietoja. Botit, admin- ja kauppias-sivut jätetään pois. QR-koodit näkyvät omana lähteenään, kun koodin osoitteen perässä on ?qr (esim. malakairavintola.fi/?qr)."})));
  };
  if(STATS&&Date.now()-statsAt<60000){draw(STATS);return}
  box.append(mk("section",{class:"card"},mk("p",{class:"mut",text:"Ladataan tilastoja…"})));
  SB.rpc("visit_stats2").then(({data,error})=>{if(view!=="tilastot")return;
    if(error||!data){box.textContent="";box.append(mk("section",{class:"card"},mk("p",{class:"mut",text:"Tilastojen lataus epäonnistui. Kirjaudu uudelleen ja yritä hetken päästä."})));return}
    STATS=data;statsAt=Date.now();draw(data)});
}

// ---------- Buffetliput ja lounaspassit
let BST=null,bstAt=0;
function vBuf(m){
  const box=mk("div");m.append(box);
  const n=x=>Number(x||0).toLocaleString("fi-FI"),E=x=>Number(x||0).toLocaleString("fi-FI",{style:"currency",currency:"EUR"});
  const draw=V=>{box.textContent="";const S=V.sales||{},U=V.uses||{},A=V.active||{},g=(o,k)=>o[k]||{};
    const kpi=(lbl,k)=>mk("div",{class:"kpi"},mk("small",{text:lbl}),mk("b",{text:E(g(S,k).eur)}),mk("span",{class:"dl",text:n(g(S,k).passes)+" passia · "+n(g(S,k).tickets)+" lippua"}));
    box.append(mk("section",{class:"card"},mk("h2",{text:"Myynti netissä"}),mk("div",{class:"kpis st-k"},kpi("Tänään","d1"),kpi("7 päivää","d7"),kpi("30 päivää","d30"),kpi("Yhteensä","all"))));
    const uk=(lbl,k)=>mk("div",{class:"kpi"},mk("small",{text:lbl}),mk("b",{text:n(g(U,k).n)}),mk("span",{class:"dl",text:n(g(U,k).pass)+" passista · "+n(g(U,k).reward)+" × −30 %"}));
    box.append(mk("section",{class:"card"},mk("h2",{text:"Käytetyt buffetit kassalla"}),mk("div",{class:"kpis st-k"},uk("Tänään","d1"),uk("7 päivää","d7"),uk("30 päivää","d30"),
      mk("div",{class:"kpi"},mk("small",{text:"Voimassa olevat"}),mk("b",{text:n(A.passes)+" passia"}),mk("span",{class:"dl",text:n(A.left)+" lounasta käyttämättä · "+n(A.tickets)+" lippua"})))));
    const bt=V.byType||[],c1=mk("section",{class:"card"},mk("h2",{text:"Myydyt tuotteet"}));
    if(!bt.length)c1.append(mk("p",{class:"mut",text:"Ei vielä myyntiä. Ensimmäinen myynti näkyy tässä heti."}));
    const tot=bt.reduce((a,r)=>a+r.n,0)||1;bt.forEach(r=>c1.append(mk("div",{class:"st-r"},mk("span",{text:r.k}),mk("i",null,mk("em",{style:"width:"+Math.round(r.n/tot*100)+"%"})),mk("b",{text:n(r.n)+" kpl"}),mk("small",{text:E(r.eur)}))));
    box.append(c1);
    const rc=V.recent||[],c2=mk("section",{class:"card"},mk("h2",{text:"Viimeisimmät ostot"}));
    if(!rc.length)c2.append(mk("p",{class:"mut",text:"Ei vielä ostoja."}));
    rc.forEach(r=>{const nm=r.kind==="passi"?"Lounaspassi "+r.variant:"Lippu "+(r.variant==="vkl"?"vkl":"arki")+(r.reward?" −30 %":"");
      const st=r.status==="palautettu"?"Palautettu":r.kind==="passi"?r.uses_left+"/"+r.uses_total+" jäljellä":(r.uses_left>0&&r.status==="aktiivinen"?"Käyttämättä":"Käytetty");
      c2.append(mk("div",{class:"st-r bf-r"},mk("span",null,mk("b",{text:nm})," ",mk("small",{text:(r.name||r.email||"")+" · "+new Date(r.paid_at).toLocaleString("fi-FI",{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"})})),mk("small",{text:st}),mk("b",{text:E(r.price)}),mk("small",{text:r.code})))});
    box.append(c2,mk("section",{class:"card"},mk("h3",{text:"Hyvä tietää"}),mk("p",{class:"mut",text:"Asiakkaat ostavat liput ja passit Oma tili -sivulta, ja rahat tulevat Stripen kautta samalle tilille kuin nettitilaukset. Kassalla koodi skannataan tabletilla: valikko → Buffetliput ja passit."})))};
  if(BST&&Date.now()-bstAt<30000){draw(BST);return}
  box.append(mk("section",{class:"card"},mk("p",{class:"mut",text:"Ladataan…"})));
  SB.rpc("buffet_stats").then(({data,error})=>{if(view!=="buffet")return;
    if(error||!data){box.textContent="";box.append(mk("section",{class:"card"},mk("p",{class:"mut",text:"Lataus epäonnistui. Kirjaudu uudelleen ja yritä hetken päästä."})));return}
    BST=data;bstAt=Date.now();draw(data)});
}

// ---------- Pöytävaraukset
const RTPL=[["Vahvistus","confirm","Pöytävarauksesi on vahvistettu","Hei {nimi}!\n\nPöytävarauksesi Malakai Ravintolaan on vahvistettu:\n{pvm} klo {klo}, {hlo} hlö.\n\nTervetuloa! Jos suunnitelmat muuttuvat, ilmoitathan meille numeroon 045 353 7000.\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä"],
 ["Täynnä","cancel","Pöytävarauksestasi","Hei {nimi}!\n\nKiitos varauspyynnöstäsi. Valitettavasti meillä on {pvm} klo {klo} jo täyttä, emmekä voi vahvistaa varausta.\n\nSoita meille 045 353 7000, niin etsitään sinulle toinen sopiva aika.\n\nMalakai Ravintola"],
 ["Ehdota toista aikaa","cancel","Pöytävarauksestasi","Hei {nimi}!\n\nKiitos varauspyynnöstäsi. Toivomasi aika {pvm} klo {klo} on valitettavasti täynnä, mutta meillä olisi tilaa samana päivänä klo [kirjoita aika].\n\nSopiiko se? Tee uusi varaus sivuillamme tai soita 045 353 7000.\n\nMalakai Ravintola"],
 ["Ravintola peruu","cancel","Varauksesi on jouduttu perumaan","Hei {nimi}!\n\nJoudumme valitettavasti perumaan pöytävarauksesi {pvm} klo {klo} ({hlo} hlö). Pahoittelemme tilannetta.\n\nSoita meille 045 353 7000, niin sovitaan uusi aika.\n\nMalakai Ravintola"]];
let RES=null,resAt=0,rFilt="tulevat";
const rToday=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Helsinki"});
const rWd=d=>["su","ma","ti","ke","to","pe","la"][new Date(d+"T12:00").getDay()],rFd=d=>{const[y,m,dd]=d.split("-");return +dd+"."+ +m+"."},rTm=t=>String(t||"").slice(0,5).replace(":",".");
const rFill=(t,r)=>t.replace(/\{nimi\}/g,(r.name||"").split(" ")[0]).replace(/\{pvm\}/g,rWd(r.date)+" "+rFd(r.date)).replace(/\{klo\}/g,rTm(r.time)).replace(/\{hlo\}/g,r.guests);
async function resLoad(){const{data,error}=await SB.from("reservations").select("*").order("date").order("time");if(error)throw error;RES=data||[];resAt=Date.now()}
function vRes(m){const box=mk("div");m.append(box);
  const draw=()=>{box.textContent="";const t=rToday(),L=RES||[];
    const up=L.filter(r=>r.date>=t&&r.status!=="peruttu"),wait=L.filter(r=>r.status==="uusi"&&r.date>=t),td=L.filter(r=>r.date===t&&r.status!=="peruttu");
    const g=(lbl,v,sub)=>mk("div",{class:"kpi"},mk("small",{text:lbl}),mk("b",{text:String(v)}),mk("span",{class:"dl",text:sub}));
    box.append(mk("section",{class:"card"},mk("div",{class:"kpis st-k"},g("Odottaa vastausta",wait.length,"hyväksy tai peru"),g("Tänään",td.length,td.reduce((a,r)=>a+(+r.guests||0),0)+" hlö"),g("Tulevat",up.length,up.reduce((a,r)=>a+(+r.guests||0),0)+" hlö yhteensä"),g("Kaikki varaukset",L.length,"koko historia"))));
    const F=[["tulevat","Tulevat"],["odottaa","Odottaa"],["tanaan","Tänään"],["menneet","Menneet"],["perutut","Perutut"]],ch=mk("div",{class:"chips",style:"margin:4px 0 12px"});
    F.forEach(([k,l])=>{const b=mk("button",{class:"chip"+(rFilt===k?" on":""),text:l});b.onclick=()=>{rFilt=k;draw()};ch.append(b)});
    let rows={tulevat:up,odottaa:wait,tanaan:td,menneet:L.filter(r=>r.date<t).reverse(),perutut:L.filter(r=>r.status==="peruttu").reverse()}[rFilt];
    const card=mk("section",{class:"card"},mk("h2",{text:"Pöytävaraukset"}),ch);
    if(!rows.length)card.append(mk("p",{class:"mut",text:"Ei varauksia tässä näkymässä."}));
    let last="";rows.forEach(r=>{if(r.date!==last){last=r.date;card.append(mk("h3",{class:"rv-d",text:(r.date===t?"Tänään · ":"")+rWd(r.date)+" "+rFd(r.date)}))}card.append(resRow(r))});
    box.append(card)};
  const resRow=r=>{const st={uusi:["Odottaa","w"],vahvistettu:["Vahvistettu","ok"],peruttu:["Peruttu","x"]}[r.status]||[r.status,""];
    const row=mk("div",{class:"rv-r "+r.status}),act=mk("div",{class:"rv-a"});
    const open=kind=>{const old=row.querySelector(".rv-f");if(old)old.remove();const tl=RTPL.filter(x=>x[1]===kind),sel=mk("select"),sub=mk("input"),bd=mk("textarea",{rows:8});
      tl.forEach((x,i)=>sel.add(new Option(x[0],i)));const ld=()=>{const x=tl[+sel.value];sub.value=x[2];bd.value=rFill(x[3],r)};sel.onchange=ld;ld();
      const send=mk("button",{class:"btn",text:kind==="confirm"?"Vahvista ja lähetä viesti":"Peru ja lähetä viesti"}),cn=mk("button",{class:"btn o",text:"Sulje"});
      cn.onclick=()=>f.remove();send.onclick=async()=>{send.disabled=true;try{const j=await api("reply",{id:r.id,status:kind==="confirm"?"vahvistettu":"peruttu",subject:sub.value,body:bd.value,email:true,sms:false});
        toast(kind==="confirm"?(j.mail?"Vahvistettu – viesti lähetetty":"Vahvistettu (sähköpostia ei lähetetty)"):(j.mail?"Peruttu – viesti lähetetty":"Peruttu"));await resLoad();draw()}catch(e){toast(e.message,true);send.disabled=false}};
      const f=mk("div",{class:"rv-f"},r.email?null:mk("p",{class:"mut",text:"Asiakas ei antanut sähköpostia – soita hänelle: "+r.phone}),mk("label",{text:"Viestipohja"}),sel,mk("label",{text:"Otsikko"}),sub,mk("label",{text:"Viesti"}),bd,mk("div",{class:"rv-a"},send,cn));row.append(f)};
    if(r.status==="uusi"){const a=mk("button",{class:"btn",text:"Hyväksy"}),p=mk("button",{class:"btn o",text:"Peru"});a.onclick=()=>open("confirm");p.onclick=()=>open("cancel");act.append(a,p)}
    else if(r.status==="vahvistettu"&&r.date>=rToday()){const p=mk("button",{class:"btn o",text:"Peru"});p.onclick=()=>open("cancel");act.append(p)}
    row.append(mk("div",{class:"rv-m"},mk("div",{class:"rv-t"},mk("b",{text:rTm(r.time)})),mk("div",{class:"rv-i"},mk("b",{text:r.name+" · "+r.guests+" hlö"})," ",mk("span",{class:"rv-s "+st[1],text:st[0]}),
      mk("small",null,mk("a",{href:"tel:"+r.phone,text:r.phone}),r.email?" · ":"",r.email?mk("a",{href:"mailto:"+r.email,text:r.email}):""),r.note?mk("small",{class:"rv-n",text:"“"+r.note+"”"}):null),act));return row};
  if(RES&&Date.now()-resAt<20000){draw();return}
  box.append(mk("section",{class:"card"},mk("p",{class:"mut",text:"Ladataan…"})));
  resLoad().then(()=>{if(view==="varaukset")draw()}).catch(()=>{box.textContent="";box.append(mk("section",{class:"card"},mk("p",{class:"mut",text:"Varauksia ei voitu ladata. Yritä hetken päästä uudelleen."})))});
}
})();
