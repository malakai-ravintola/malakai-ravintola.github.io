(function(){
"use strict";
var S=window.SITE||{},$=function(s){return document.querySelector(s)};
var eur=function(n){return (+n).toFixed(2).replace(".",",")+" €"};
var DK=["su","ma","ti","ke","to","pe","la"],DN={ma:"Maanantai",ti:"Tiistai",ke:"Keskiviikko",to:"Torstai",pe:"Perjantai",la:"Lauantai",su:"Sunnuntai"};
var now=new Date(),dk=DK[now.getDay()];
var pizzas=((S.menu||{}).Pizza||{}).items||[];
var find=function(n){for(var i=0;i<pizzas.length;i++)if(pizzas[i][0]===n)return pizzas[i];return null};

/* Auki nyt -merkki */
try{
  var h=(S.hours||{})[dk],t=now.getHours()*60+now.getMinutes(),m=function(s){var p=s.split(":");return +p[0]*60+ +p[1]};
  var el=$("#live"),tx=$("#liveT");
  if(h&&h[0]){
    var o=m(h[0]),c=m(h[1]),f=function(s){return s.replace(":",".")};
    if(t<o){tx.textContent="Avataan tänään klo "+f(h[0]);el.classList.add("cl")}
    else if(t<c){tx.textContent="Auki nyt · klo "+f(h[1])+" asti"}
    else{el.classList.add("cl");var nk=DK[(now.getDay()+1)%7],nh=(S.hours||{})[nk];tx.textContent=nh&&nh[0]?"Suljettu · huomenna klo "+f(nh[0]):"Suljettu nyt"}
  }
}catch(e){}

/* Juokseva nauha */
var words=["Pizzabuffet","Kebab","Burgerit","Hot Wings","Lounas","Nouto","Kotiinkuljetus","Sääksjärvi"];
var one=words.map(function(w){return "<span>"+w+"</span><i>✦</i>"}).join("");
$("#mqt").innerHTML=one+one+one+one;

/* Buffet */
var B=S.buffet||{};
["arki","vkl"].forEach(function(k){var b=B[k];if(!b)return;
  var q=function(s){return document.querySelector(s)};
  if(b.aika)q('[data-t="'+k+'"]').textContent=b.aika;
  if(b.pizza)q('[data-p="'+k+'"]').textContent=eur(b.pizza);
  if(b.salaatti)q('[data-s="'+k+'"]').textContent=eur(b.salaatti);
});
if(B.lapset&&B.lapset.length){$("#kids").textContent="Lapset "+B.lapset.map(function(l){return l[0].replace("-vuotiaat"," v")+" "+eur(l[1])}).join(" · ")+" · alle 3 v maksutta";}

/* Punainen kisko */
var RAIL=[["Mio Special","mio-special"],["Rolex","rolex"],["Chicken Hawai","chicken-hawai"],["Romeo","romeo"],["Pepperoni Pizza","pepperoni"],["Kebab Pizza","kebab"],["Americano","americano-v2"],["Opera Special","opera"],["Margarita Mozzarella","margarita-uusi"],["Barbeque","bbq"]];
$("#rail").innerHTML=RAIL.map(function(r){var it=find(r[0]);if(!it)return "";
  return '<a class="pz" href="tilaa.html"><div class="pi"><img src="media/tilaa/t/'+r[1]+'.webp?v=18" alt="'+r[0]+'" loading="lazy"></div><h3>'+r[0].replace(" Pizza","")+'</h3><p>'+it[1]+'</p><b>'+eur(it[2])+'</b></a>'}).join("");

/* Päivän pizza */
var D=S.daily||{},order=["ma","ti","ke","to","pe","la","su"];
function showDay(k){var d=D[k];if(!d)return;var it=find(d.name);
  $("#dName").textContent=k===dk?"tänään":DN[k].toLowerCase();
  $("#dPizza").textContent=d.name;$("#dDesc").textContent=it?it[1]:"";
  $("#dPrice").textContent=eur(S.dailyPrice||9.9);
  var img=$("#dImg");img.style.opacity=0;setTimeout(function(){img.src=d.img;img.alt=d.name;img.style.opacity=1},200);
  [].forEach.call(document.querySelectorAll("#days button"),function(b){b.classList.toggle("on",b.dataset.k===k)});
}
$("#days").innerHTML=order.map(function(k){return '<button type="button" data-k="'+k+'">'+(k===dk?"Tänään":k)+"</button>"}).join("");
$("#days").addEventListener("click",function(e){var b=e.target.closest("button");if(b)showDay(b.dataset.k)});
showDay(dk);

/* Arvostelut vaihtuvat */
var Q=[["”Pitsoissa ohut pohja ja hyvä maku! Erityismaininta herkullisista siivistä ja kebabista!”","Salla L. · Google"],["”Hyvä oli pizza ja siisti paikka kaikinpuolin.”","Jarkko L. · Google"]],qi=0;
setInterval(function(){var bq=$("#qt");bq.style.opacity=0;setTimeout(function(){qi=(qi+1)%Q.length;bq.textContent=Q[qi][0];$("#qc").textContent=Q[qi][1];bq.style.opacity=1},400)},7000);

/* Aukioloajat */
$("#hrs").innerHTML=order.map(function(k){var h=(S.hours||{})[k];return '<div class="'+(k===dk?"now":"")+'"><span>'+DN[k]+'</span><b>'+(h&&h[0]?h[0].replace(":",".")+"–"+h[1].replace(":","."):"Suljettu")+"</b></div>"}).join("");

/* Vieritys: palkki, pikapalkki, pyörivä pizza */
var tb=$("#tb"),mb=document.querySelector(".mb"),spin=document.querySelector(".spin"),ticking=false;
function onS(){var y=scrollY;tb.classList.toggle("sc",y>40);mb.classList.toggle("on",y>innerHeight*.7);
  if(spin){var r=spin.getBoundingClientRect();spin.style.transform="rotate("+((r.top-innerHeight/2)*-.12).toFixed(1)+"deg)"}
  ticking=false}
addEventListener("scroll",function(){if(!ticking){ticking=true;requestAnimationFrame(onS)}},{passive:true});onS();

/* Esiintulo */
var els=document.querySelectorAll(".sec .w>*,.red .w>*,.pz,.atx>*,.tk");
[].forEach.call(els,function(e){e.classList.add("rv")});
if("IntersectionObserver" in window){var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}})},{rootMargin:"0px 0px -8% 0px"});[].forEach.call(els,function(e){io.observe(e)})}
else [].forEach.call(els,function(e){e.classList.add("in")});
})();
