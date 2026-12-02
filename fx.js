// Malakai – vuorovaikutusefektit: magneettinapit, valokeila, kallistuvat kortit, vierityspaljastus,
// kiinteä yläpalkki, hover-palaute, pudotusvalikko, oma kursori, pehmeä vieritys ja "takaisin ylös".
(()=>{
  const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE=matchMedia("(hover: hover) and (pointer: fine)").matches;
  const page=(location.pathname.split("/").pop()||"index.html");
  const APP=/^(tilaa|tili|kupongit)\.html$/.test(page); // sovellusmaiset sivut: kevyemmät efektit
  const $$=(s,r=document)=>[...r.querySelectorAll(s)];

  // 1) Pudotusvalikko: "Ravintola" kokoaa Meistä, Arvostelut ja Pikkujoulut
  const nav=document.getElementById("nav");
  if(nav&&!nav.querySelector(".fx-dd")){
    const pick=$$(":scope > a",nav).filter(a=>/^(Meistä|Arvostelut|Pikkujoulut)$/.test(a.textContent.trim()));
    if(pick.length>=2){
      const dd=document.createElement("div");dd.className="fx-dd";
      const b=document.createElement("button");b.type="button";b.className="fx-dd-b";b.setAttribute("aria-expanded","false");b.setAttribute("aria-haspopup","true");
      b.innerHTML='Ravintola <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
      const m=document.createElement("div");m.className="fx-dd-m";m.setAttribute("role","menu");
      pick[0].before(dd);pick.forEach(a=>{a.setAttribute("role","menuitem");m.append(a)});dd.append(b,m);
      // Napin fontti samaksi kuin muissa valikon linkeissä
      const ref=$$(":scope > a:not(.btn)",nav)[0];
      const sync=()=>{if(!ref)return;const c=getComputedStyle(ref);for(const k of ["fontFamily","fontSize","fontWeight","letterSpacing","textTransform","color","lineHeight"])b.style[k]=c[k]};
      sync();addEventListener("resize",sync);
      const set=o=>{dd.classList.toggle("open",o);b.setAttribute("aria-expanded",String(o))};
      b.addEventListener("click",e=>{e.stopPropagation();set(!dd.classList.contains("open"))});
      document.addEventListener("click",e=>{if(!dd.contains(e.target))set(false)});
      dd.addEventListener("keydown",e=>{if(e.key==="Escape"){set(false);b.focus()}});
      m.addEventListener("click",()=>set(false));
    }
  }

  // 2) Kiinteä yläpalkki: pysyy aina näkyvissä ja kutistuu vierittäessä
  const top=document.getElementById("topbar");let lastY=scrollY;
  // 3) Takaisin ylös -nappi
  const up=document.createElement("button");up.type="button";up.className="fx-top";up.setAttribute("aria-label","Takaisin ylös");
  up.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  up.addEventListener("click",()=>scrollTo({top:0,behavior:RM?"auto":"smooth"}));document.body.append(up);
  let tick=false;
  const onScroll=()=>{tick=false;const y=scrollY;
    if(top){top.classList.toggle("fx-small",y>80);
}
    up.classList.toggle("show",y>700);lastY=y};
  addEventListener("scroll",()=>{if(!tick){tick=true;requestAnimationFrame(onScroll)}},{passive:true});onScroll();

  // 4) Pehmeä vieritys sivun sisäisiin linkkeihin (yläpalkin korkeus huomioiden)
  document.addEventListener("click",e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const id=a.getAttribute("href").slice(1);if(!id)return;
    const t=document.getElementById(id);if(!t)return;e.preventDefault();const h=(top?.offsetHeight||70)+10;
    scrollTo({top:t.getBoundingClientRect().top+scrollY-h,behavior:RM?"auto":"smooth"});history.replaceState(null,"","#"+id)});

  // 5) Vierityksessä paljastuminen
  if(!RM&&!APP&&"IntersectionObserver" in window){
    const els=$$("main section .h-head, main section h2, main section .h-card, main section .h-lcard, main section .h-ord-g > *, main section .h-rev, main section .card, .gcb, .gc-prev, .gc-form, main section .btns, main section .h-lead, main section figure");
    const uniq=els.filter(el=>!el.closest(".h-hero,.hx,.fx-rv")&&el.getBoundingClientRect().top>innerHeight*.9);
    if(uniq.length){document.documentElement.classList.add("fx-on");
      const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add("in");io.unobserve(en.target)}}),{rootMargin:"0px 0px -8% 0px",threshold:.08});
      const seen=new Map();uniq.forEach(el=>{const p=el.parentElement;const i=seen.get(p)||0;seen.set(p,i+1);el.style.setProperty("--d",Math.min(i,5)*0.08+"s");el.classList.add("fx-rv");io.observe(el)});
      setTimeout(()=>uniq.forEach(el=>el.classList.add("in")),6000); // varmistus: mitään ei jää piiloon
    }
  }

  if(!FINE||RM)return; // loput vain hiirelle

  // 6) Magneettinapit
  const mag=el=>{let r=null;
    el.addEventListener("mouseenter",()=>{r=el.getBoundingClientRect()});
    el.addEventListener("mousemove",e=>{r=r||el.getBoundingClientRect();const x=e.clientX-(r.left+r.width/2),y=e.clientY-(r.top+r.height/2);
      el.style.transform=`translate(${x*.22}px,${y*.32}px)`});
    el.addEventListener("mouseleave",()=>{el.style.transform="";r=null})};
  $$(".btn,.hx-link,.fx-top").forEach(mag);

  // 7) Kallistuvat kortit
  const tilt=el=>{el.classList.add("fx-tilt");
    el.addEventListener("mousemove",e=>{const r=el.getBoundingClientRect(),px=(e.clientX-r.left)/r.width-.5,py=(e.clientY-r.top)/r.height-.5;
      el.style.transform=`perspective(900px) rotateX(${(-py*7).toFixed(2)}deg) rotateY(${(px*8).toFixed(2)}deg) translateY(-4px)`});
    el.addEventListener("mouseleave",()=>{el.style.transform=""})};
  $$(".h-card,.h-lcard,.h-ord-g > *,.gc-card,.gcb-c,.h-rev").forEach(tilt);

  // 8) Oma kursori + valokeila
  const dot=document.createElement("div"),ring=document.createElement("div"),spot=document.createElement("div");
  dot.className="fx-dot";ring.className="fx-ring";spot.className="fx-spot";document.body.append(spot,ring,dot);
  document.documentElement.classList.add("fx-cur");
  let mx=-100,my=-100,rx=-100,ry=-100,raf=0;
  const loop=()=>{rx+=(mx-rx)*.2;ry+=(my-ry)*.2;ring.style.transform=`translate(${rx}px,${ry}px)`;raf=Math.abs(mx-rx)+Math.abs(my-ry)>.3?requestAnimationFrame(loop):0};
  addEventListener("mousemove",e=>{mx=e.clientX;my=e.clientY;dot.style.transform=`translate(${mx}px,${my}px)`;
    spot.style.setProperty("--mx",mx+"px");spot.style.setProperty("--my",my+"px");if(!raf)raf=requestAnimationFrame(loop)},{passive:true});
  document.addEventListener("mouseover",e=>ring.classList.toggle("big",!!e.target.closest("a,button,[role=button],label,.fx-tilt,select,summary")));
  addEventListener("mousedown",()=>ring.classList.add("down"));addEventListener("mouseup",()=>ring.classList.remove("down"));
  document.addEventListener("mouseleave",()=>{dot.style.opacity=ring.style.opacity="0"});
  document.addEventListener("mouseenter",()=>{dot.style.opacity=ring.style.opacity=""});
  // Kirjoituskentissä tavallinen kursori, oma kursori piiloon
  document.addEventListener("focusin",e=>{if(e.target.matches("input,textarea,select"))ring.style.opacity="0"});
  document.addEventListener("focusout",()=>{ring.style.opacity=""});
})();
