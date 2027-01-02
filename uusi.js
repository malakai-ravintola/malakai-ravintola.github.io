/* Uudet etusivun toiminnot – esikatselu */
(function(){
"use strict";
var S=window.SITE||{},$=function(s){return document.querySelector(s)};
var eur=function(n){return (+n).toFixed(2).replace(".",",")+" €"};
var DK=["su","ma","ti","ke","to","pe","la"],ORD=["ma","ti","ke","to","pe","la","su"];
var DN={ma:"maanantai",ti:"tiistai",ke:"keskiviikko",to:"torstai",pe:"perjantai",la:"lauantai",su:"sunnuntai"};
var IMG={"Tropicana":"tropicana-uusi","Kebab Pizza":"kebab-uusi","Mexicana":"mexicana","Americano":"americano-v2","Mamma Mia":"mammamia-v2","Julia":"julia-v2","Dillinger":"dillinger","Inferno Pizza":"inferno","Romeo":"romeo","Pepperoni Pizza":"pepperoni","Kana-pesto":"kana-pesto-v3","Chicken Hawai":"chicken-hawai","Mio Special":"mio-special","Rolex":"rolex","Opera Special":"opera","Barbeque":"bbq","Margarita Mozzarella":"margarita-uusi","Finlandia":"finlandia","Tonnikala Pizza":"tonnikala-v2","Malakai Special":"malakai-special","Kebab ranskalaisilla":"kebab-ranskalaiset","Rullakebab":"kebabrulla","Calzone aurajuustolla":"calzone-aura-v3","Kebab riisillä":"kebab-riisi","Pekoniburgeri":"pekoniburgeri","Hotwings-ateria":"wings","Iskender":"iskender","Kanakori":"kanakori"};
var M=S.menu||{},all=[];Object.keys(M).forEach(function(c){(M[c].items||[]).forEach(function(i){all.push(i)})});
var find=function(n){for(var i=0;i<all.length;i++)if(all[i][0]===n)return all[i];return null};

/* Suomen aika */
var now=(function(){try{var p={};new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Helsinki",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",weekday:"short",hour12:false}).formatToParts(new Date()).forEach(function(x){p[x.type]=x.value});
  var wd={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[p.weekday];return{date:p.year+"-"+p.month+"-"+p.day,dow:wd,min:(+p.hour%24)*60+ +p.minute}}catch(e){var d=new Date();return{date:d.toISOString().slice(0,10),dow:d.getDay(),min:d.getHours()*60+d.getMinutes()}}})();
var dk=DK[now.dow];
var hm=function(s){var a=s.split(":");return +a[0]*60+ +a[1]},dot=function(s){return s.replace(":",".")};

/* 1. Auki / suljettu */
try{
  var h=(S.hours||{})[dk],box=document.createElement("p");box.className="nx-live";
  var txt;
  if(h&&h[0]){var o=hm(h[0]),c=hm(h[1]);
    if(now.min<o){txt="Avataan tänään klo "+dot(h[0])}
    else if(now.min<c){txt="Avoinna tänään "+dot(h[0])+"–"+dot(h[1])}
    else{var nh=(S.hours||{})[DK[(now.dow+1)%7]];txt=nh&&nh[0]?"Huomenna avoinna "+dot(nh[0])+"–"+dot(nh[1]):"Suljettu tänään"}
  }else{txt="Suljettu tänään"}
  box.innerHTML='<span></span>';box.querySelector("span").textContent=txt;
  var hb=$(".hx-btns"),hl=$(".hx-btns .hx-link"),hin=$(".hx-in");if(hl)hb.insertBefore(box,hl);else if(hb&&hb.parentNode)hb.parentNode.insertBefore(box,hb.nextSibling);else if(hin)hin.insertBefore(box,hin.firstChild);
}catch(e){}

/* 1b. Pyöreä tarjousmerkki yläosaan: vuorottelee −20 %, −10 % (joulukuu) ja lahjakortit (24.12. asti) */
try{
  var hero=$(".hx");
  if(hero){
    var dec=now.date>="2027-01-02"&&now.date<="2027-01-31",xm=now.date<="2026-12-24";
    var F=[{b:"−20 %",s:"ensi-<br>tilauksesta",h:"tilaa.html",l:"−20 % ensimmäisestä nettitilauksesta"}];
    if(dec)F.push({b:"−10 %",s:"tammikuun<br>etu",h:"tilaa.html",l:"Tammikuussa kaikki normaalihintaiset tuotteet −10 % nettitilauksissa"});
    if(xm)F.push({b:'<span class="gc">Lahja-<br>kortti</span>',s:"joulu-<br>lahjaksi",h:"lahjakortti.html",l:"Lahjakortit joululahjaksi 20–500 €"});
    var face=function(f){return '<b>'+f.b+'</b><small>'+f.s+'</small>'};
    var bd=document.createElement("a");bd.className="nx-badge";bd.href=F[0].h;bd.setAttribute("aria-label",F[0].l);
    bd.innerHTML='<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><defs><path id="nxC" d="M50,50 m-43,0 a43,43 0 1,1 86,0 a43,43 0 1,1 -86,0"/></defs><text><textPath href="#nxC" textLength="268" lengthAdjust="spacing">Tilaa netistä ✦ Tilaa netistä ✦ </textPath></text></svg>'
      +'<span class="core"><span class="face a">'+face(F[0])+'</span><span class="face b">'+(F[1]?face(F[1]):"")+'</span></span>';
    var hb2=$(".hx-btns"),hin2=$(".hx-in");if(hb2){var ref=hb2.querySelector(".btn.r");hb2.insertBefore(bd,ref?ref.nextSibling:null);hb2.classList.add("nx-hb")}else if(hin2)hin2.insertBefore(bd,hin2.firstChild);else hero.appendChild(bd);
    if(F.length>1&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
      var fi=0,fa=bd.querySelector(".face.a"),fb=bd.querySelector(".face.b"),txt=bd.querySelector("textPath");
      setInterval(function(){fi=(fi+1)%F.length;var f=F[fi],back=!bd.classList.contains("flip");
        (back?fb:fa).innerHTML=face(f);bd.classList.toggle("flip");bd.href=f.h;bd.setAttribute("aria-label",f.l);
        if(txt)txt.textContent=f.h==="lahjakortti.html"?"Lahjakortit ✦ Lahjakortit ✦ ":"Tilaa netistä ✦ Tilaa netistä ✦ ";
      },3200);
    }
  }
}catch(e){}

/* 2. Juokseva nauha: jokainen kohta = oma merkki + lyhyt teksti */
try{
  var B=S.buffet||{},items=[],wk=now.dow===0||now.dow===6;
  var ITD=now.date==="2026-12-06"&&now.min<22*60,ITP=now.date<"2026-12-06";
  var sh=function(t){return String(t||"").replace(/\.00/g,"")};
  if(ITD)items.push(["Itsenäisyyspäivä","Pizzabuffet tänään klo 12–19 · 13,90 €","index.html#varaa"]);
  else if(now.date==="2027-01-02"&&now.min<19*60)items.push(["Malakai 2 vuotta","Synttäribuffet tänään klo 11–19 · 12,90 €","#lounas"]);
  else{var b=wk?B.vkl:B.arki;if(b)items.push(["Tänään","Pizzabuffet klo "+sh(b.aika)+" · "+eur(b.pizza),"#lounas"])}
  if(ITP)items.push(["Su 6.12.","Itsenäisyyspäivän pizzabuffet 13,90 €","index.html#varaa"]);
  var dp=(S.daily||{})[dk];if(dp&&dp.name)items.push(["Päivän pizza",dp.name+" "+eur(S.dailyPrice||9.9),"#paivanpizza"]);
  if(now.date>="2027-01-02"&&now.date<="2027-01-31")items.push(["Tammikuun etu","Koko lista −10 % nettitilauksissa","tilaa.html"]);
  if(now.date<="2026-12-24")items.push(["Joululahjaksi","Lahjakortit 20–500 € · heti sähköpostiin","lahjakortti.html"]);
  items.push(["Uutuus","Lounaspassi 5 buffetia 60 € · 10 buffetia 120 €","passi.html"]);
  items.push(["Ensitilaus","−20 % netistä","tilaa.html"]);
  items.push(["Kotiinkuljetus","0 € yli 60 € tilauksiin","tilaa.html"]);
  var cl=function(t){return String(t).replace(/[<>&"]/g,"")};
  var one=items.map(function(x){return '<a href="'+x[2]+'"><i>'+cl(x[0])+'</i><span>'+cl(x[1])+'</span></a>'}).join("");
  var mq=$("#nxMq");if(mq){mq.innerHTML=one+one;
    requestAnimationFrame(function(){var w=mq.scrollWidth/2;mq.style.animationDuration=Math.max(30,w/60)+"s"});}
}catch(e){}

/* 3. Päivän pizza: alkuperäinen ulkoasu, paremmat kuvat, pyörii ja vaihtuu päivää painamalla */
try{
  var wkEl=$("#week"),tdImg=$("#tdImg"),SH={ma:"Ma",ti:"Ti",ke:"Ke",to:"To",pe:"Pe",la:"La",su:"Su"};
  var src=function(n,d,t){return IMG[n]?"media/tilaa/"+(t?"t/":"")+IMG[n]+".webp?v=18":d.img};
  var show=function(k,first){var d=(S.daily||{})[k];if(!d)return;var it=find(d.name);
    $("#tdLbl").textContent=k===dk?"Tänään · "+DN[k].charAt(0).toUpperCase()+DN[k].slice(1):DN[k].charAt(0).toUpperCase()+DN[k].slice(1);
    $("#tdName").textContent=d.name;$("#tdDesc").textContent=it?it[1]:"";
    var u=src(d.name,d,false);
    if(first){tdImg.src=u}else{tdImg.classList.remove("nx-pop");var im=new Image();im.onload=im.onerror=function(){tdImg.src=u;void tdImg.offsetWidth;tdImg.classList.add("nx-pop")};im.src=u}
    tdImg.alt=d.name+"-pizza";
    [].forEach.call(wkEl.querySelectorAll(".day"),function(x){x.classList.toggle("now",x.dataset.k===k)});
  };
  if(wkEl&&tdImg){
    wkEl.innerHTML=ORD.map(function(k){var d=(S.daily||{})[k]||{};return '<button type="button" class="day" data-k="'+k+'"><img alt="" width="64" height="64" loading="lazy" src="'+src(d.name,d,true)+'"><small>'+(k===dk?"Tänään":SH[k])+'</small><b>'+(d.name||"")+'</b></button>'}).join("");
    wkEl.addEventListener("click",function(e){var x=e.target.closest(".day");if(x){show(x.dataset.k);var t=$(".h-daily .today");if(t&&t.getBoundingClientRect().top<0)t.scrollIntoView({behavior:"smooth",block:"start"})}});
    show(dk,true);
  }
}catch(e){}

/* 4. Talon suosikit */
try{
  var FAV=[["Malakai Special","Pizza"],["Kebab ranskalaisilla","Kebab"],["Rullakebab","Rulla"],["Pekoniburgeri","Burgeri"],["Hotwings-ateria","Hot Wings"],["Iskender","Kebab"],["Rolex","Pizza"]];
  var rail=$("#nxRail");
  if(rail)rail.innerHTML=FAV.map(function(f){var it=find(f[0]);if(!it||!IMG[f[0]])return "";
    return '<a class="nx-it" href="tilaa.html?ruoka='+encodeURIComponent(f[0])+'"><div class="pi"><img src="media/tilaa/t/'+IMG[f[0]]+'.webp?v=18" alt="'+f[0]+'" decoding="async" width="150" height="150"></div><small>'+f[1]+'</small><h3>'+f[0].replace("Hotwings-ateria","Hot wings -ateria")+'</h3><b>'+eur(it[2])+'</b></a>'}).join("");
}catch(e){}

/* 4b. Suosikit liikkuvat itsestään: jokainen ruoka kerran, ensimmäisestä viimeiseen ja takaisin alkuun.
   Sormella / hiirellä selatessa liike pysähtyy ja jatkuu 3 s kuluttua siitä kohdasta. */
try{
  var R=$("#nxRail");
  if(R&&R.children.length&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
    var touching=false,hover=false,idleAt=0,pos=0,last=0,vis=true,mine=0,wait=1200,back=false,synced=false;
    var busy=function(){idleAt=performance.now()+3000};
    R.addEventListener("touchstart",function(){touching=true;busy()},{passive:true});
    R.addEventListener("touchmove",busy,{passive:true});
    R.addEventListener("touchend",function(){touching=false;busy()},{passive:true});
    R.addEventListener("mouseenter",function(){hover=true});R.addEventListener("mouseleave",function(){hover=false;busy()});
    R.addEventListener("scroll",function(){if(!back&&performance.now()-mine>80)busy()},{passive:true});
    if("IntersectionObserver" in window)new IntersectionObserver(function(e){vis=e[0].isIntersecting}).observe(R);
    var step=function(t){var dt=last?Math.min(50,t-last):16;last=t;var max=R.scrollWidth-R.clientWidth;
      if(touching||hover||t<idleAt){synced=false}
      else if(vis&&max>4){
        if(!synced){pos=R.scrollLeft;synced=true}
        if(back){if(R.scrollLeft<=2){back=false;pos=0;wait=1500}}
        else if(wait>0){wait-=dt}
        else if(pos>=max-1){back=true;mine=t;R.scrollTo({left:0,behavior:"smooth"})}
        else{pos=Math.min(max,pos+dt*0.045);var nl=Math.round(pos);if(nl!==R.scrollLeft){mine=t;R.scrollLeft=nl}if(pos>=max-1)wait=1500}
      }
      requestAnimationFrame(step)};
    requestAnimationFrame(step);
  }
}catch(e){}

/* 5. Arvostelut vaihtuvat */
try{
  var Q=[
    ["”Todella hyvää ruokaa! Ristikkoperunat ihanan rapeat. Palvelu todella iloista ja asiakasta huomioivaa!”","Mai T. · Google",5],
    ["”5/5 ihan mahtava paikka, hyvä ruoka ja asiakaspalvelu.”","Peetu K. · Google",5],
    ["”5/5 kokemus ja asiakaspalvelu parasta mahdollista! Suosittelen ihan kaikille!”","Olli P. · Google",5],
    ["”Pitsoissa ohut pohja ja hyvä maku! Erityismaininta herkullisista siivistä ja kebabista!”","Salla L. · Google",5],
    ["”Todella hyvä pizzeria, myös tosi hyvä buffa!”","Paul S. · Google",5],
    ["”Huippu palvelu! Maku ja hinta kohdillaan 💪”","Aaron Y. · Google",5],
    ["”Hyvä oli pizza ja siisti paikka kaikinpuolin.”","Jarkko L. · Google",4]
  ],qi=0,bq=$("#nxQ"),st=$(".nx-st");
  var putQ=function(){bq.textContent=Q[qi][0];$("#nxQC").textContent=Q[qi][1];if(st)st.textContent="★★★★★".slice(0,Q[qi][2])+"☆☆☆☆☆".slice(0,5-Q[qi][2])};
  if(bq){putQ();setInterval(function(){bq.style.opacity=0;setTimeout(function(){qi=(qi+1)%Q.length;putQ();bq.style.opacity=1},400)},6500);}
}catch(e){}

/* 6. Pyörivä pizza + esiintulo vierittäessä */
var spin=$("#tdImg"),tk=false;
if(spin&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
  var rot=function(){var r=spin.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)spin.style.transform="rotate("+((r.top-innerHeight/2)*-.12).toFixed(1)+"deg)";tk=false};
  addEventListener("scroll",function(){if(!tk){tk=true;requestAnimationFrame(rot)}},{passive:true});rot();
}
try{
  if("IntersectionObserver" in window&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
    var sel=["main section:not(.hx):not([hidden]) .wrap > *",".h-lcards > *",".nx-og > div"].join(",");
    var els=[].slice.call(document.querySelectorAll(sel)).filter(function(e){return !e.closest(".hx")&&e.getBoundingClientRect().top>innerHeight*.9});
    els.forEach(function(e){e.classList.add("nx-rv")});
    var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}})},{rootMargin:"0px 0px -6% 0px",threshold:.01});
    els.forEach(function(e){io.observe(e)});
  }
}catch(e){}
})();
