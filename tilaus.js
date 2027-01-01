// Tilauksen tila asiakkaalle: tilaus.html?t=<tilauksen id>. Päivittyy itsestään.
(()=>{const C=window.MALAKAI||{},app=document.getElementById("trApp"),t=new URLSearchParams(location.search).get("t")||"";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const eur=n=>(+n||0).toFixed(2).replace(".",",")+" €";
const STEP={uusi:0,hyvaksytty:1,valmis:2,luovutettu:3};
async function call(b){for(const n of ["public","Public"]){try{const r=await fetch(C.url+"/functions/v1/"+n,{method:"POST",headers:{"Content-Type":"application/json",apikey:C.anon,Authorization:"Bearer "+C.anon},body:JSON.stringify(b)});const j=await r.json().catch(()=>({}));if(r.status===404&&!j.error)continue;return{ok:r.ok,j}}catch(e){}}return{ok:false,j:{error:"Yhteys ei toimi. Tarkista netti."}}}
let timer=null,last="";
function draw(o){const del=o.kind==="kuljetus",st=STEP[o.status],done=o.status==="luovutettu",off=o.status==="peruttu";
  const head=off?"Tilaus on peruttu":{uusi:"Odottaa ravintolan hyväksyntää",hyvaksytty:"Tilaustasi valmistetaan",valmis:del?"Ruoka on matkalla":"Valmis noudettavaksi",luovutettu:del?"Toimitettu – hyvää ruokahalua!":"Noudettu – hyvää ruokahalua!"}[o.status]||"";
  const sub=off?(o.reason?esc(o.reason):"Jos maksoit netissä, rahat palautetaan."):o.status==="uusi"?"Saat valmistumisajan heti, kun tilaus on hyväksytty. Sivu päivittyy itsestään.":o.eta&&!done?(o.status==="valmis"&&!del?"Valmistui klo ":del&&o.status==="valmis"?"Perillä arviolta klo ":"Valmis arviolta klo ")+esc(o.eta).replace(":","."):done?"Kiitos, että tilasit Malakaista.":"";
  const lbl=["Vastaanotettu","Hyväksytty",del?"Matkalla":"Valmis",del?"Perillä":"Noudettu"];
  app.innerHTML=`<p class="tr-k">Tilaus #${esc(o.no)} · ${del?"Kotiinkuljetus":"Nouto"}</p>
  <h1 class="tr-h">${head}</h1>${sub?`<p class="tr-sub">${sub}</p>`:""}
  ${off?"":`<ol class="tr-steps">${lbl.map((l,i)=>`<li class="${i<st?"ok":i===st?"now":""}"><i></i><span>${l}</span></li>`).join("")}</ol>`}
  <div class="tr-box"><ul class="tr-items">${(o.items||[]).map(i=>`<li><span>${esc(i.q)} ×</span> ${esc(i.n)}</li>`).join("")}</ul><p class="tr-tot"><span>Yhteensä</span><b>${eur(o.total)}</b></p></div>
  ${!del&&!off&&!done?`<p class="tr-mut">Nouto: Tampereentie 414, Lempäälä · <a href="https://www.google.com/maps/dir/?api=1&destination=Malakai+Ravintola+Tampereentie+414+Lemp%C3%A4%C3%A4l%C3%A4" target="_blank" rel="noopener">Reitti</a></p>`:""}
  <p class="tr-mut">Kysyttävää? Soita <a href="tel:+358453537000">045 353 7000</a></p>`;
  if(done||off){clearInterval(timer);timer=null}}
async function load(){const r=await call({action:"track",t});
  if(!r.ok){if(!last)app.innerHTML=`<h1 class="tr-h">Tilausta ei löytynyt</h1><p class="tr-sub">${esc(r.j.error||"")}</p><p class="tr-mut">Tarkista linkki sähköpostista tai soita <a href="tel:+358453537000">045 353 7000</a>.</p>`;return}
  const k=JSON.stringify(r.j);if(k!==last){last=k;draw(r.j)}}
if(new URLSearchParams(location.search).get("demo")){const seq=["uusi","hyvaksytty","valmis","luovutettu"];let i=0;
  const show=()=>{draw({no:123,kind:"nouto",status:seq[i],eta:i?"18:30":null,total:32.8,items:[{q:1,n:"Malakai Special"},{q:1,n:"Kebab ranskalaisilla"},{q:2,n:"Juoma 0,33 l"}]});
    app.insertAdjacentHTML("afterbegin",'<p class="tr-demo">Esimerkki – tila vaihtuu 4 sekunnin välein</p>');i=(i+1)%seq.length};show();setInterval(show,4000);return}
if(!/^[0-9a-f-]{36}$/.test(t)){app.innerHTML=`<h1 class="tr-h">Tilausta ei löytynyt</h1><p class="tr-mut">Avaa linkki tilausvahvistuksen sähköpostista.</p>`;return}
load();timer=setInterval(()=>{if(!document.hidden)load()},15000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&timer)load()});
})();
