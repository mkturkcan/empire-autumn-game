// Parata (parade). All cars of the garage on one ground line, in true proportion and in groups: the page "Cars" of officina-pagina.js. The chosen one
// stands in the world above them, beside it what it is and what it can do. The drawings are the side views of the models in the paint of the player
// (fianco.js, profili.js, in cm), so a bus is as long beside a sports car as on the road.
import {lineup} from './motor.js'
import {profili} from './profili.js'
import {fianco} from './fianco.js'
import {figure} from './figure-dati.js'

const {min,max,round}=Math
export const kinds=[['sport','Sport'],['daily','Everyday'],['classic','Classic'],['rough','Rough roads'],['duty','On duty']]
const kindOf=i=>lineup[i].kind??(i===2?'classic':i===4||i===5?'rough':'sport')
// (the drawing has a margin of 4 cm at each end; a car without a drawing yet gets the room of an ordinary one)
const long=i=>(profili[i]?.w??480)+8,tall=i=>profili[i]?.h??140

export function parata(ids,car,orders){
  return '<nav class="parata" aria-label="Cars">'+kinds.map(([kind,title])=>ids.filter(i=>kindOf(i)===kind).map((i,n)=>
    (n?'':'<i class="parCut" data-kind="'+kind+'"></i>')+'<button type="button" class="parCar'+(i===car?' on':'')+(n?'':' first')+'" data-action="car-'+i+'"'+(n?'':' data-title="'+title+'"')+' style="--cm:'+long(i)+'" data-h="'+tall(i)+'" aria-label="'+lineup[i].name+', '+lineup[i].year+', '+lineup[i].type+'">'+
      fianco(i,orders[i])+'<b><span>'+lineup[i].name+'</span></b></button>').join('')).join('')+'</nav>'
}
// How large? One row if the cars are not too small in it, else two, parted between two groups where both can be drawn largest. Never higher than a good quarter of
// the window: above them stands the real one. A narrow window keeps one row and lets it run. (Two rows may be smaller than one that runs: there everybody is seen.)
const ENOUGH=.27,MOST=.46,LEAST=.2,TWO=.165
export function posa(nav){
  const W=nav?.clientWidth;if(!W)return
  const cars=[...nav.querySelectorAll('.parCar')],n=cars.length,px=(e,k)=>parseFloat(getComputedStyle(e)[k])||0
  const cm=cars.map(b=>+b.style.getPropertyValue('--cm')),h=cars.map(b=>+b.dataset.h),heads=cars.map((b,i)=>b.classList.contains('first')?i:-1).filter(i=>i>=0),sum=(l,a,b)=>l.slice(a,b).reduce((s,v)=>s+v,0)
  for(const b of cars)b.classList.remove('head')
  // (what stands above and below a drawing, between two of them and between two groups, as the style sheet has it for this window)
  const gap=px(nav,'columnGap'),wide=heads[1]?px(cars[heads[1]],'marginLeft'):0,text=px(cars[0],'paddingTop')+cars[0].querySelector('b').offsetHeight+4
  const unit=max(.75,min(innerWidth,innerHeight*16/9)/1920),room=innerHeight*.3
  const across=(a,b)=>(W-(b-a-1)*gap-heads.filter(i=>i>a&&i<b).length*wide-4)/sum(cm,a,b),down=(...rows)=>(room-rows.length*text)/rows.reduce((s,[a,b])=>s+max(...h.slice(a,b)),0)
  let k=min(across(0,n),down([0,n])),cut=0
  if(k<ENOUGH*unit&&W>900)for(const i of heads.slice(1)){const two=min(across(0,i),across(i,n),down([0,i],[i,n]));if(two>k*1.12&&two>=TWO*unit){k=two;cut=i}}
  k=max((cut?TWO:LEAST)*unit,min(MOST*unit,k))
  nav.style.setProperty('--k',k.toFixed(4))
  // The names of two neighbours never touch: with many cars in a small window all of them are set a little smaller.
  nav.style.removeProperty('--name')
  const name=cars.map(b=>b.querySelector('b span')),size=px(name[0],'fontSize'),wideOf=e=>e.offsetWidth-1.2*size
  let fit=1;for(let i=1;i<n;i++)if(i!==cut)fit=min(fit,((cm[i-1]+cm[i])/2*k+gap+(heads.includes(i)?wide:0))/((wideOf(name[i-1])+wideOf(name[i]))/2+.7*size))
  if(fit<1&&size)nav.style.setProperty('--name',max(11,size*fit).toFixed(2)+'px')
  cars.forEach((b,i)=>b.classList.toggle('head',i===0||i===cut&&cut>0))
  for(const c of nav.querySelectorAll('.parCut'))c.classList.toggle('here',cut>0&&c.nextElementSibling===cars[cut])
  nav.classList.toggle('runs',!cut&&across(0,n)<k)
}
// What it is, large and short; under it what it does. Those figures are measured in this game (tools/figure.mjs drives every car through the driving model), on a dry road
// or, with snow in the settings, on plowed snow.
export function scheda(i,imperial,snow=false){
  const c=lineup[i],m=figure[i],d=m?.[snow?'snow':'dry'],n=v=>v.toLocaleString('en-US'),s=v=>v==null?'–':v<20?v.toFixed(1):round(v)
  const say=l=>l.map(([v,unit,what])=>'<div><b>'+v+'<small>'+unit+'</small></b><span>'+what+'</span></div>').join('')
  return '<div class="parFacts">'+say([[n(c.power),'hp','Power'],imperial?[n(round(c.weight*2.20462/10)*10),'lb','Weight']:[n(c.weight),'kg','Weight'],[round((m?.top??c.speed*.621371)*(imperial?1:1.609344)),imperial?'mph':'km/h','Top speed']])+
    (d?'<i></i>'+say([[s(d.s60),'s','0 to 60 mph'],imperial?[n(d.stop),'ft','60 to 0 mph']:[round(d.stop*.3048),'m','60 to 0 mph'],[d.g.toFixed(2),'g','Side grip']])+'<p>Measured in this game, '+(snow?'plowed snow':'dry road')+', driving help on Sport</p>':'')+'</div>'
}
export const css=`
.officina .page.cars{grid-template-rows:auto minmax(0,1fr) auto auto}
.officina .offMade{display:grid;gap:max(6px,calc(.6*var(--u)));transition:opacity .16s linear}.officina .other .offMade{opacity:0;pointer-events:none}
.officina .parFacts{display:grid;grid-template-columns:repeat(3,auto);justify-content:start;gap:max(7px,calc(.8*var(--u))) max(18px,calc(2.6*var(--u)));margin:var(--s1) 0 0}
.officina .parFacts>i{grid-column:1/-1;height:1px;background:linear-gradient(90deg,#dcefe44d,#dcefe41a 70%,transparent)}.officina .parFacts>p{grid-column:1/-1;margin:0;font-size:var(--t1);color:var(--faint)}.officina .parFacts>i~div b{font-size:max(17px,calc(1.75*var(--u)))}
@media (max-height:640px){.officina .parFacts>:is(i,p),.officina .parFacts>i~div{display:none}}.officina .parFacts div{display:grid;gap:.1em}
.officina .parFacts b{font:400 max(22px,calc(2.5*var(--u)))/1 var(--type-show)}.officina .parFacts b small{font:500 var(--t2)/1 var(--type-text);margin-left:.3em;color:#e6eee8}.officina .parFacts span{font-size:var(--t1);color:var(--dim)}
.parata{--k:.3;--text:max(40px,calc(3.5*var(--u)));--between:max(18px,calc(2.2*var(--u)));--lineup:max(20px,calc(1.7*var(--u)));display:flex;flex-wrap:wrap;align-items:flex-end;column-gap:max(5px,calc(.62*var(--u)));row-gap:0;min-width:0;padding:0 1px}
.parata.runs{flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;margin-inline:calc(-1*var(--side));padding-inline:var(--side);touch-action:pan-x}
.parCut{display:none}.parCut.here{display:block;flex:0 0 100%;height:max(4px,calc(.5*var(--u)))}
.parCar{position:relative;flex:none;box-sizing:border-box;width:calc(var(--cm)*var(--k)*1px);margin:0;padding:var(--lineup) 0 0;border:0;background:none;color:#d3dfd7;display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;cursor:pointer;outline:none;font:inherit;-webkit-tap-highlight-color:transparent}
.parCar.first:not(.head){margin-left:var(--between)}
.parCar .offCar{width:100%;height:auto;display:block;overflow:visible;transform-origin:50% 100%;transition:transform var(--swift) var(--out)}
/* (one column as wide as the car, whatever its name: a long name made the drawing larger than the others and pushed it into the next car) */
/* A thin light edge: half of the cars are nearly as dark as the ground they stand on. */
.parCar .offCar>path:first-of-type{stroke:#dcefe470;stroke-width:4px;stroke-linejoin:round}.parCar:is(.selected,:focus-visible,.on) .offCar>path:first-of-type{stroke:#ffd27a}
/* The ground under the wheels; gold where the chosen one is parked. */
.parCar b{position:relative;display:grid;grid-template-columns:minmax(0,1fr);place-items:start center;width:100%;height:calc(var(--text) - var(--lineup));box-sizing:border-box;padding-top:.5em;font:400 var(--name,max(13px,calc(1.14*var(--u))))/1 var(--type-show);text-transform:uppercase;white-space:nowrap}
.parCar b:before{content:"";position:absolute;top:0;left:calc(-.5*max(5px,calc(.62*var(--u))));right:calc(-.5*max(5px,calc(.62*var(--u))));height:2px;background:#dcefe45e}
.parCar.on b{color:var(--gold)}.parCar.on b:before{background:var(--gold);height:4px}
.parCar b span{position:relative;padding:.24em .6em .14em;z-index:0}.parCar b span:before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,var(--gold),#ffc766);transform:skewX(calc(-1*var(--lean))) scaleX(0);transform-origin:0 50%;transition:transform var(--swift) var(--out)}
.parCar:is(.selected,:focus-visible) b span{color:var(--ink)}.parCar:is(.selected,:focus-visible) b span:before{transform:skewX(calc(-1*var(--lean))) scaleX(1)}
.parCar:is(.selected,:focus-visible,:hover) .offCar{transform:scale(1.07)}
.parCar.first:after{content:attr(data-title);position:absolute;left:0;bottom:calc(100% - var(--lineup) + .45em);font-size:var(--t1);font-weight:600;letter-spacing:.13em;line-height:1;text-transform:uppercase;white-space:nowrap;color:var(--gold)}
.parCar.coming b{color:var(--gold)}.parCar.coming b:before{background:var(--gold);height:4px;animation:parCome .5s ease-in-out infinite alternate}@keyframes parCome{from{opacity:.25}to{opacity:1}}
.officina:has(.parata) .page.cars:after{content:"";position:absolute;left:0;right:0;bottom:0;height:max(210px,calc(23*var(--u)));z-index:-1;pointer-events:none;background:linear-gradient(0deg,#06120ef0 0,#06120ecc 58%,transparent)}
@media (prefers-reduced-motion:reduce){.parCar .offCar,.parCar b span:before{transition:none}}
`
