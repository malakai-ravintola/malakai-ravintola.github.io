// Tilauksen tila asiakkaalle: tilaus.html?t=<tilauksen id>. Lähtölaskenta valmistumiseen, päivittyy itsestään.
(()=>{const C=window.MALAKAI||{},app=document.getElementById("trApp"),Q=new URLSearchParams(location.search),t=Q.get("t")||"";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const eur=n=>(+n||0).toFixed(2).replace(".",",")+" €";
const R=62,L=2*Math.PI*R;
async function call(b){for(const n of ["public","Public"]){try{const r=await fetch(C.url+"/functions/v1/"+n,{method:"POST",headers:{"Content-Type":"application/json",apikey:C.anon,Authorization:"Bearer "+C.anon},body:JSON.stringify(b)});const j=await r.json().catch(()=>({}));if(r.status===404&&!j.error)continue;return{ok:r.ok,j}}catch(e){}}return{ok:false,j:{error:"Yhteys ei toimi. Tarkista netti."}}}
function etaDate(o){if(!o.eta)return null;const m=String(o.want||"").match(/^(\d{4})-(\d{2})-(\d{2})/),[h,mi]=o.eta.split(":").map(Number);
  const d=m?new Date(+m[1],+m[2]-1,+m[3],h,mi):new Date();if(!m){d.setHours(h,mi,0,0);const base=new Date(o.handled_at||o.created_at||Date.now());if(d-base<-6*3600e3)d.setDate(d.getDate()+1)}return d}
function ring(frac,big,small){const off=L*(1-Math.max(0,Math.min(1,frac)));
  return `<svg class="tr-ring" viewBox="0 0 150 150" role="img" aria-label="${esc(big+" "+small)}"><circle cx="75" cy="75" r="${R}" fill="none" stroke="#2a2621" stroke-width="6"/><circle class="tr-arc" cx="75" cy="75" r="${R}" fill="none" stroke="#d6a640" stroke-width="6" stroke-linecap="round" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 75 75)"/><text x="75" y="${small?82:88}" text-anchor="middle" class="tr-big">${esc(big)}</text>${small?`<text x="75" y="104" text-anchor="middle" class="tr-small">${esc(small)}</text>`:""}</svg>`}
let O=null,timer=null,tick=null,last="",CD=null;
const mmss=x=>{const h=Math.floor(x/3600),m=Math.floor(x%3600/60),s=x%60,p=n=>String(n).padStart(2,"0");return h?h+":"+p(m)+":"+p(s):p(m)+":"+p(s)};
function sec1(){if(!CD)return;const now=Date.now(),x=Math.floor((CD.E-now)/1000);if(x<=0){draw();return}
  const b=app.querySelector(".tr-big"),a=app.querySelector(".tr-arc");if(b)b.textContent=mmss(x);
  if(a){const f=CD.E>CD.st?Math.max(0,Math.min(1,(now-CD.st)/(CD.E-CD.st))):.5;a.setAttribute("stroke-dashoffset",(L*(1-f)).toFixed(1))}}
setInterval(()=>{if(!document.hidden)sec1()},1000);
function draw(){const o=O;if(!o)return;CD=null;const del=o.kind==="kuljetus",done=o.status==="luovutettu",off=o.status==="peruttu",now=Date.now(),E=etaDate(o);
  const at=E?String(o.eta).replace(":","."):"";let big="",small="",frac=0,head="",sub="";
  if(off){head="Tilaus on peruttu";sub=o.reason?esc(o.reason):"Jos maksoit netissä, rahat palautetaan."}
  else if(o.status==="uusi"){big="–";small="odottaa";frac=0;head="Odottaa hyväksyntää";sub="Saat valmistumisajan heti, kun ravintola on hyväksynyt tilauksen."}
  else if(o.status==="hyvaksytty"||(del&&o.status==="valmis")){const st=new Date(o.handled_at||o.created_at).getTime(),left=E?Math.ceil((E-now)/60000):null;
    frac=E&&E>st?(now-st)/(E-st):.5;
    const sec=E?Math.floor((E-now)/1000):null;
    if(sec!=null&&sec>0){big=mmss(sec);small="jäljellä";CD={E,st}}else{big="Pian";small="";frac=1;CD=null}
    if(left!=null&&left>90){CD=null;big=at;small=E.toDateString()!==new Date().toDateString()?E.toLocaleDateString("fi-FI",{weekday:"short",day:"numeric",month:"numeric"}):"valmis";frac=0}
    head=del&&o.status==="valmis"?"Ruoka on matkalla":"Tilaustasi valmistetaan";sub=at?(del?"Perillä noin klo ":"Valmis noin klo ")+at:""}
  else if(o.status==="valmis"){big="Valmis";small="";frac=1;head="Valmis noudettavaksi";sub="Tervetuloa noutamaan: Tampereentie 414, Lempäälä"}
  else if(done){big="Kiitos";small="";frac=1;head=del?"Toimitettu":"Noudettu";sub="Hyvää ruokahalua!"}
  app.innerHTML=`${Q.get("uusi")&&!done&&!off?`<p class="tr-thx">Kiitos tilauksesta! Vahvistus on lähetetty sähköpostiisi.</p>`:""}<p class="tr-k">Tilaus #${esc(o.no)} · ${del?"Kotiinkuljetus":"Nouto"}</p>
  ${off?"":ring(frac,big,small)}
  <h1 class="tr-h">${head}</h1>${sub?`<p class="tr-sub">${sub}</p>`:""}
  <div class="tr-box"><p class="tr-bh">Tilauksesi</p><ul class="tr-items">${(o.items||[]).map(i=>`<li><span class="tr-th">${i.img?`<img src="media/tilaa/s/${esc(i.img)}.webp" alt="" loading="lazy">`:"<i>M</i>"}</span><span class="tr-nm"><b>${esc(i.n)}</b>${i.opt?`<small>${esc(String(i.opt).slice(0,80))}</small>`:""}</span><span class="tr-qt">${esc(i.q)} kpl</span></li>`).join("")}</ul><p class="tr-tot"><span>Yhteensä</span><b>${eur(o.total)}</b></p></div>
  ${!del&&!off&&!done?`<p class="tr-mut">Nouto: Tampereentie 414, Lempäälä · <a href="https://www.google.com/maps/dir/?api=1&destination=Malakai+Ravintola+Tampereentie+414+Lemp%C3%A4%C3%A4l%C3%A4" target="_blank" rel="noopener">Reitti</a></p>`:""}
  ${done&&!Q.get("demo")?`<a class="tr-again" href="tilaa.html?uudelleen=${esc(t)}">Tilaa sama uudelleen</a>`:""}
  <p class="tr-mut">Kysyttävää? Soita <a href="tel:+358453537000">045 353 7000</a></p>`;
  if(done||off){clearInterval(timer);clearInterval(tick);timer=tick=null}}
async function load(){const r=await call({action:"track",t});
  if(!r.ok){if(!last)app.innerHTML=`<h1 class="tr-h">Tilausta ei löytynyt</h1><p class="tr-sub">${esc(r.j.error||"")}</p><p class="tr-mut">Tarkista linkki sähköpostista tai soita <a href="tel:+358453537000">045 353 7000</a>.</p>`;return}
  const k=JSON.stringify(r.j);if(k!==last){last=k;O=r.j;draw()}}
if(Q.get("demo")){const now=new Date(),eta=new Date(now.getTime()+23*60000),hm=d=>String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
  O={no:123,kind:"nouto",status:"hyvaksytty",eta:hm(eta),handled_at:new Date(now.getTime()-12*60000).toISOString(),total:32.8,items:[{q:1,n:"Malakai Special",opt:"Normaali",img:"malakai-special"},{q:1,n:"Kebab ranskalaisilla",opt:"Tomaattikastike mieto",img:"kebab-ranskalaiset"},{q:2,n:"Juoma 0,33 l",opt:"Coca-Cola",img:"juomat-033"}]};
  const tag=()=>app.insertAdjacentHTML("afterbegin",'<p class="tr-demo">Esimerkki</p>');
  if(Q.get("uusi")){const H=O;O={...H,status:"uusi",eta:null};draw();tag();setTimeout(()=>{const n=new Date();O={...H,handled_at:n.toISOString(),eta:hm(new Date(n.getTime()+20*60000))};draw();tag()},6000);return}
  draw();tag();return}
if(!/^[0-9a-f-]{36}$/.test(t)){app.innerHTML=`<h1 class="tr-h">Tilausta ei löytynyt</h1><p class="tr-mut">Avaa linkki tilausvahvistuksen sähköpostista.</p>`;return}
load();timer=setInterval(()=>{if(!document.hidden)load()},15000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&timer)load()});
})();
