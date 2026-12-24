// The garage page: every choice of officina.js on one car that stands beside the
// road. officina.js says what there is, allestimento.js puts it on the car, the
// parts of the page come from pezzi.js. Here is what happens between them: try,
// see, undo, compare, buy, share, and a camera that walks to what changes.
import {lineup,rimessa,inFila} from './motor.js'
import {parata,posa,scheda,css as parataCss} from './parata.js'
import {tabs,adjust,slider,swatches,tile,meter,hints,topBar,row,held as withPad} from './pezzi.js'
import {Lettere} from './lettere.js'
import {icon} from './icons.js'
import {OrbitGesture} from './orbit.js'
import {interiorFirst,limitView,photoView} from './photo-views.js'
import {Matrix4,Quaternion,Vector3} from 'three'
import {PAVE,smooth,real,roadPoint} from './route.js'
import {Drive} from './drive.js'
import {partsFor} from './accessori.js'
import {chart,allPaints,paintName,finishes,splits,designs,numberStyles,wheels,rimColours,caliperColours,tyres,wings,fronts,skirts,kitFinishes,tints,lampTypes,trims,voices,extras,
  builds,stock,cleanOrder,sameOrder,plateText,plateAllowed,encodeOrder,decodeOrder,randomOrder,tuneOf,keyOf,lockOf} from './officina.js'
import {consegna,archivio,misure} from './allestimento.js'
import {ruota,pannello} from './officina-figure.js'
import {fianco} from './fianco.js'
import {riposo} from './invito.js'
import {stacco} from './stacco.js'

const {sin,cos,tan,atan,exp,max,min,abs,hypot,round,PI}=Math
// More cars than the first six stand in a line-up below the picture (parata.js).
const parade=()=>rimessa.length>6
const clamp=(v,a,b)=>min(b,max(a,v)),now=()=>performance.now()/1e3
const sections=['Cars','Paint','Design','Wheels','Body','Cabin','Setup','Orders']
// Where the camera stands for a part: azimuth (0 behind the car, PI ahead of it),
// pitch, distance, and what it shows, as a box in the car's own measures (left,
// right, foot, top, front, back; m: nose, tail, axles, half width, roof, waist).
// How far the lens opens and where the car sits in the picture follows from the
// room the panel leaves (fit, lens), for every car and every shape of window.
const all=m=>[-m.w,m.w,0,m.h,m.n,m.t]
const stands={
  whole:[2.40,.125,7.7,all],rear:[.72,.17,7.7,all],side:[1.60,.10,8.4,all],roof:[2.25,.46,7.4,all],
  nose:[2.55,.10,5.4,m=>[-m.w,m.w,.05,m.y+.1,m.n,m.f+.3]],tail:[.52,.22,5.4,m=>[-m.w,m.w,.1,m.h,m.r-.1,m.t]],
  wheel:[2.02,.05,4.5,m=>[-m.w,.3,0,m.y+.08,m.n+.1,m.f+.55]],sill:[1.86,.10,5.8,m=>[-m.w,-m.w+.4,0,m.y,m.f-.35,m.r+.35]],
  glass:[1.98,.16,5.4,m=>[-m.w*.8,m.w*.8,m.y-.12,m.h,-1.3,1.35]],seat:[1.62,.20,3.6,m=>[-m.w,.2,m.y-.3,m.h,-.85,.85]],
  plate:[.24,.10,3.6,m=>[-.62,.62,.18,m.y+.06,m.t-.3,m.t]],
}
// Longer than the road is wide (bus, plow truck): seen along the road, from well ahead of the nose or behind the tail.
// (far enough to the side that the truck is not hidden behind its own blade)
const lunghi={whole:[2.76,.12],rear:[.28,.15],side:[2.7,.05],roof:[2.84,.34],glass:[2.72,.1],nose:[2.72,.08],tail:[.36,.15]}
const eyes={paint:'whole',fin:'whole',flake:'glass',pearl:'whole',flip:'whole',second:'roof',split:'roof',design:'side',a:'side',b:'side',num:'side',numStyle:'side',plate:'plate',
  wheel:'wheel',rim:'wheel',lip:'wheel',rimSheen:'wheel',caliper:'wheel',tyre:'wheel',wing:'tail',front:'nose',skirt:'sill',kit:'nose',ride:'side',tint:'glass',lamp:'nose',trim:'seat',voice:'tail',dirt:'side',parts:'roof'}
const wire={wheel:'wheels',wing:'tail',front:'nose'}
// Where the car stands while the page is open: places of the six roads that the
// sun of that hour really reaches, with the open country behind the car. side:
// the flank that has the sun (1 left, -1 right), turn: parked the other way
// round, yaw: a little askew, free: how far from the centre line, left and
// right, the camera may stand.
export const posti={
  ny218:{d:4520,l:.7,style:'sunset'},   // Pitching Point, the cliff of Storm King in the last sun
  ny23a:{d:8280,l:.9,style:'sunset',weather:1}, // Haines Falls: birches, and the road still wet
  whiteface:{d:7760,l:.9,style:'afternoon'},        // the whole valley behind it
  ny86:{d:3720,l:-.9,side:-1,style:'sunset'},       // a bridge, its rails drawn across the road by the sun
  ny73:{d:5540,l:-.9,side:-1,style:'sunset'},       // the cliffs beyond the lake
  ny9n:{d:5440,l:-.9,turn:1,side:-1,style:'afternoon'}, // Bolton Landing, Lake George and the hills on the far side
}
export const posto=posti[real?.id]??null
// What costs a level or credits: field of the order, name of the list, the item behind a value.
const goods={paint:['paint',allPaints,v=>allPaints.find(p=>p.hex===v)],fin:['finish',finishes],split:['split',splits],design:['design',designs,v=>designs.find(d=>d.id===v)],numStyle:['number',numberStyles],
  wheel:['wheel',wheels,v=>wheels.find(w=>w.id===v)],wing:['wing',wings],front:['front',fronts],skirt:['skirt',skirts],voice:['voice',voices]}
const listOf=new Map(Object.values(goods).flatMap(([name,list])=>list.map(item=>[item,name])));for(const e of extras)listOf.set(e,'part')
const itemOf=(k,v)=>goods[k][2]?goods[k][2](v):goods[k][1][v]
const palette=[['Ivory','#e9e3d2'],['Snow','#e6e8e8'],['Ink','#101214'],['Graphite','#2b2e33'],['Silver','#b9bdc2'],['Gold','#b48a3c'],['Goldenrod','#f2a218'],['Hunter orange','#d4570c'],['Vermilion','#ab1e0a'],
  ['Oxblood','#6f1223'],['Balsam fir','#123021'],['Moss','#4c5a25'],['Verdigris','#5d9c89'],['Hudson blue','#184e8a'],['Night','#0e1a33'],['Grape','#3a1745'],['Laurel','#d9a3ab'],['Sand','#c9b48d'],['Bark','#6b3a1d'],['Birch','#cfc8b8']]
const flips=[['Dusk blue','#2f5fc4'],['Violet','#8a3fd1'],['Amber','#e8a23a'],['Fir','#1f8f6a'],['Blossom','#e6b6c8'],['Copper','#c4602a'],['Ice','#a9d4e6'],['Lime','#a8c832']]
const lips=[['As the rim',null],['Polished','#d2d5d8'],['Gold','#c79a45'],['Bronze','#8a5f33'],['Black','#0c0d0f'],['White','#e4e3de'],['Red','#a5160f']]
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const coins=n=>icon('coin',13)+n.toLocaleString('en-US')
const kick=(t,more='')=>'<div class="offKick"><span class="kicker">'+t+'</span>'+(more?'<small>'+more+'</small>':'')+'</div>'
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)
const hexOf=c=>'#'+c.map(v=>round(clamp(v,0,1)*255).toString(16).padStart(2,'0')).join('')
function hsl(hex){
  const [r,g,b]=rgb(hex),hi=max(r,g,b),lo=min(r,g,b),d=hi-lo,l=(hi+lo)/2
  const h=!d?0:hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4
  return [h/6,d?d/(1-abs(2*l-1)):0,l]
}
const unhsl=([h,s,l])=>{const a=s*min(l,1-l),f=n=>{const k=(n+h*12)%12;return l-a*max(-1,min(k-3,9-k,1))};return hexOf([f(0),f(8),f(4)])}
const css=`
.officina{position:absolute;inset:0}.officina>.page{gap:var(--s2)}
.officina .offMain{display:flex;justify-content:space-between;align-items:stretch;gap:var(--s4);min-height:0}
.officina .offPanel{width:min(100%,calc(37*var(--u) + 70px));display:flex;flex-direction:column;gap:var(--s2);min-height:0;cursor:default}
.officina .offName{display:grid;gap:.12em;margin-top:var(--s1)}.officina .offName h1{font-size:var(--t5)}
.officina .offName p{margin:0;font-size:var(--t3);color:#e6eee8}.officina .offName i{display:inline-block;width:.86em;height:.86em;margin:0 .45em -.08em 0;background:var(--color);border:1px solid #ffffff5c;transform:skewX(-9deg)}
.officina .offBody{overflow:auto;min-height:0;flex:1;display:flex;flex-direction:column;gap:max(6px,calc(.6*var(--u)));padding:2px .9em .8em .5em;margin-left:-.5em;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent;overscroll-behavior:contain}
.officina .offKick{display:flex;align-items:baseline;justify-content:space-between;gap:1em;margin-top:var(--s1)}.officina .offKick small{font-size:var(--t1);color:var(--dim)}
.officina .tabs{flex-wrap:nowrap}.officina .tab{padding:.6em .82em .5em;font-size:max(13px,calc(1*var(--u)))}
.officina .offGrid{display:grid;gap:max(4px,calc(.36*var(--u)));grid-template-columns:repeat(3,minmax(0,1fr));padding:0 .4em}.officina .offGrid.two{grid-template-columns:repeat(2,minmax(0,1fr))}
.officina .offGrid .tile{min-height:0;padding:.55em 1em .5em;gap:.6em}.officina .offGrid .tile .tileText b{font-size:max(14px,calc(1.16*var(--u)));overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.officina .offGrid .tile .tileText small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}.officina .offGrid .tileText{min-width:0}
.officina .offGrid.pics .tile{grid-template-columns:1fr;justify-items:center;gap:.35em;padding:.6em .5em .45em}.officina .offGrid.pics .tileText{justify-items:center;width:100%}
.officina .tile .price{right:1em;top:.62em;bottom:auto}.officina .pics .tile .price{position:static;grid-column:1/-1;justify-self:center}.officina .tile.on:not(.locked) .price{display:none}
.officina .tile.locked.selected :is(.tilePic,.tileText),.officina .tile.locked:focus-visible :is(.tilePic,.tileText){opacity:1}.officina .row.slide:is(.selected,:focus-visible) :is(span,output){color:var(--ink)}.officina .row:is(.selected,:focus-visible),.officina .row:is(.selected,:focus-visible) :is(b,small,span,output,em,i,.price,.value){color:#14181a}.officina .row:is(.selected,:focus-visible) .tileText small{opacity:.86}.officina .tile.on:not(.selected):before{background:linear-gradient(90deg,#ffb52e3d,#ffb52e14);box-shadow:inset 2px 0 var(--gold)}
.officina .offRim{width:max(44px,calc(4.4*var(--u)));height:auto;display:block}.officina .offDraw{width:max(74px,calc(7.6*var(--u)));height:auto;display:block;transform:skewX(-9deg)}
.officina .two .offDraw{width:max(50px,calc(4.6*var(--u)))}.officina .offCar{display:block;width:max(74px,calc(7.8*var(--u)));height:auto}.officina .two .tile .tileText small{white-space:normal;line-height:1.18;text-wrap-style:balance}
.officina .two .tile.locked .price{position:static;grid-column:2;justify-self:start}.officina .two .tile.locked{row-gap:.1em;align-content:center}.officina .two .tile.locked .tilePic{grid-row:1/3}.officina .two .tile.locked .tileText{align-self:end}.officina .two .tile.locked .price{align-self:start}.officina .two .tile.locked .tileText small{display:none}.officina .tile.locked :is(.tilePic,.tileText){opacity:.92}
.officina .swatch{position:relative}.officina .swatch.none:after{content:"";position:absolute;inset:45% -6% auto;height:2px;background:var(--bad);transform:rotate(-34deg)}
.officina .swatch.shut:after{content:"";position:absolute;right:3px;top:3px;width:7px;height:7px;border-radius:50%;background:var(--gold);box-shadow:0 0 0 1.5px #0008}
.officina .hue input{background:linear-gradient(90deg,#c22,#cc2 17%,#2b2 33%,#2bb 50%,#22c 67%,#b2b 83%,#c22)!important}
.officina .offText{display:flex;align-items:center;gap:.7em}.officina input[type=text]{font:600 var(--t4)/1.2 var(--type-text);letter-spacing:.08em;color:#1b3478;background:#eef0ea;border:0;border-bottom:4px solid #f2a218;border-radius:.24em;padding:.34em .5em .2em;width:8.6em;text-transform:uppercase;text-align:center;outline:none;user-select:text}
.officina input[type=text]:focus{box-shadow:0 0 0 3px var(--gold)}.officina input.offCode{width:100%;font-size:var(--t2);letter-spacing:.03em;color:var(--white);background:#ffffff14;border-bottom:2px solid var(--gold);text-align:left;font-weight:500}
.officina .offNote{font-size:var(--t2);color:var(--dim);margin:0;padding:0 .5em;line-height:1.4}.officina .offNote.bad{color:var(--bad)}
.officina .offSide{align-self:flex-end;display:grid;gap:var(--s2);justify-items:end;width:min(46%,calc(27*var(--u)));pointer-events:none}.officina .offSide>*{pointer-events:auto}
.officina .offEffect{margin:-.35em 0 .5em 1.45em;font-size:var(--t1);color:#c9d4cd}.officina .offMeters{width:min(100%,calc(24*var(--u)));padding:1.1em 0 1.1em 3.4em;background:linear-gradient(90deg,transparent,#06120eb0 30%);display:grid;gap:max(6px,calc(.6*var(--u)))}
.officina .offBill{display:grid;gap:var(--s1);width:100%;text-align:right}.officina .offBill p{margin:0;font-size:var(--t2);color:#e6eee8;text-shadow:0 1px 6px #000a}.officina .offBill .row{justify-content:center}
.officina .offBefore{position:absolute;right:var(--side);top:calc(var(--s6)*1.7);font:400 var(--t5)/1 var(--type-show);text-transform:uppercase;color:var(--gold);text-shadow:0 2px 18px #0009}
.officina .foot{justify-content:flex-end}.officina .hints{gap:1.35em}.officina .hints button[disabled]{opacity:.35}
.officina.dragging{cursor:grabbing}
@media (min-aspect-ratio:1/1){.officina:before{content:"";position:absolute;left:0;top:0;bottom:0;width:calc(var(--side) + 40*var(--u) + 150px);z-index:-1;pointer-events:none;background:linear-gradient(90deg,#06120e90,#06120e90 68%,transparent)}}
.officina:after{content:"";position:absolute;right:0;top:0;width:min(46%,calc(38*var(--u)));height:calc(9*var(--u));z-index:-1;pointer-events:none;background:radial-gradient(120% 100% at 100% 0,#06120ed9 0,#06120e80 45%,transparent 75%)}
@media (max-aspect-ratio:1/1){.officina .offMain{flex-direction:column;justify-content:flex-end}.officina>.page{grid-template-columns:minmax(0,1fr)}.officina .offPanel{width:100%;max-height:50vh;order:2}.officina .two .tile:has(.offCar){grid-template-columns:1fr;gap:.28em;padding:.6em .8em .5em}.officina .two .tile .offCar{width:min(100%,132px)}.officina .two .tile.locked :is(.price,.tilePic){grid-column:1;grid-row:auto}.officina .offSide{width:100%}.officina .tabs{overflow-x:auto}.officina .offName{position:absolute;top:calc(var(--s6)*1.5);left:var(--side)}.officina .hints{flex-wrap:wrap}}
`
export class OfficinaPagina{
  static place=posto?.d // menu.js has its scenery made beforehand
  constructor(app){
    this.app=app;this.tab=0;this.past=[];this.next=[];this.stand='whole';this.tried=null
    this.orbit={azimuth:2.4,pitch:.135,radius:7.3,height:.5,fov:33,shift:.235,garage:true,film:false,aperture:0,focus:0,lens:(cam,s,p)=>this.lens(cam,s,p)}
    this.box=[-1,1,0,1.3,-2.2,2.2];this.free={x0:.44,x1:.97,y0:.14,y1:.86};this.goal=null;this.touched=now();this.gesture=new OrbitGesture()
  }
  get book(){return archivio(this.app)}
  get car(){return this.app.state.carId}
  // The car that was chosen, also while it is still on its way.
  get chosen(){return this.under??this.car}
  get level(){return this.app.progress?.level??1}
  get credits(){return this.app.progress?.credits??0}

  open(root,{back,tab=this.tab}={}){
    this.close(true)
    if(!document.getElementById('officinaStyle')){const e=document.createElement('style');e.id='officinaStyle';e.textContent=css+parataCss;document.head.append(e)}
    this.back=back;this.root=root;this.tab=tab
    const el=this.el=document.createElement('div');el.className='officina'
    root.append(el)
    this.order={...this.book.orders[this.car]};this.first={...this.order};this.past=[];this.next=[];this.compare=false
    const on=(type,fn,opt)=>{el.addEventListener(type,fn,opt)}
    on('click',e=>{const b=e.target.closest('[data-action]');if(!b||b.tagName==='LABEL'||b.tagName==='INPUT')return;e.stopPropagation();this.touch();this.act(b.dataset.action,b.querySelector('.end')?.firstElementChild?.contains(e.target)?-1:1);if(e.detail)this.mark(b.dataset.action)})
    on('input',e=>{const t=e.target;e.stopPropagation();this.touch();if(t.type==='range')this.slide(t.dataset.action,+t.value/100,t);else if(t.dataset.action==='plate')this.write(t)})
    on('change',e=>{e.stopPropagation();if(e.target.type==='range')this.build()})
    on('keydown',e=>{
      if(e.target.type!=='text')return
      e.stopPropagation()
      if(e.key==='Enter'||e.key==='Escape'){if(e.target.dataset.action==='code'&&e.key==='Enter')this.load(e.target.value);e.target.blur();e.preventDefault()}
    })
    on('pointerdown',e=>{if(e.target.closest('button,input,label,.offPanel,.hints,.offBill,.parata'))return;this.touch();if(!this.gesture.start(e.pointerId,e.clientX,e.clientY))return;el.setPointerCapture(e.pointerId);el.classList.add('dragging');this.goal=null})
    on('pointermove',e=>{if(!this.gesture.points.has(e.pointerId))return;const o=this.orbit,p=o.pitch;if(this.gesture.move(o,e.pointerId,e.clientX,e.clientY)){if(o.seat)limitView(o);else o.pitch=clamp(o.pitch,.02,1.2);this.touch();this.app.invalidate()}})
    for(const t of ['pointerup','pointercancel','lostpointercapture'])on(t,e=>{if(this.gesture.end(e.pointerId))el.classList.remove('dragging')})
    // (a mouse that rests points at nothing: after every change of the page the car under it counts only when the hand moves)
    this.resting=riposo();const point=e=>{if(e.pointerType!=='mouse'||this.gesture.points.size||this.resting(e))return;const b=e.target.closest?.('.parCar');this.tell(b?+b.dataset.action.slice(4):this.chosen)}
    on('pointerover',point);on('pointermove',point)
    on('wheel',e=>{const row=e.target.closest('.parata.runs');if(row&&!e.deltaX){row.scrollLeft+=e.deltaY;e.preventDefault();e.stopPropagation();return} // (cars that do not fit side by side: a wheel moves them along)
      if(e.target.closest('.offPanel,.parata'))return;e.preventDefault();e.stopPropagation();this.touch();this.goal=null;const o=this.orbit;if(o.seat)o.fov=clamp(o.fov*exp(e.deltaY*.0006),30,66);else o.radius=clamp(o.radius*exp(e.deltaY*.0011),2.2,11);this.app.invalidate()},{passive:false})
    this.hear=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.target?.closest?.('input[type=text],textarea'))return
      if(this.key(e.code,e.repeat)){e.preventDefault();e.stopImmediatePropagation()}
    }
    addEventListener('keydown',this.hear,true);addEventListener('resize',this.sized=()=>this.line())
    this.stage()
    this.touch()
    this.wear(this.order)
    this.build(true)
    this.room();this.go('whole',true)
  }
  close(quiet=false){
    if(!this.el)return
    removeEventListener('keydown',this.hear,true);removeEventListener('resize',this.sized)
    this.el.remove();this.el=null
    if(this.compare||!sameOrder(this.order,this.paid()))this.wear(this.paid())
    if(this.scene){this.scene=null;this.app.applyPrefs();this.app.game.force=true}
    if(!quiet)this.app.invalidate()
  }
  // A second drive of its own that stands still at the view point: the one that
  // was interrupted is not touched, and goes on where it was (main.js, scene).
  stage(at=posto){
    const {app}=this,g=app.game,s=app.state
    if(!at||s.pair||!g.rig){this.scene=null;return}
    const b=this.drive??=new Drive()
    b.trafficEnabled=false;b.carId=s.carId;b.weather=at.weather??3
    b.reset(at.d);b.l=at.l;b.yaw=(at.turn?PI:0)+(at.yaw??0);b.traffic=[];b.nearby=[];b.film=true;b.lamps=at.lamps??1;b.vel=0;b.time=20
    // The body lies in the plane of the road under it, whichever way it points.
    const p=(d,l)=>roadPoint(at.d+d,at.l+l,.009-.00117*(at.l+l)**2,new Vector3()),T=p(1.35,0).sub(p(-1.35,0)).normalize(),L=p(0,.8).sub(p(0,-.8)).normalize()
    const up=new Vector3().crossVectors(L,T).normalize(),right=L.clone().multiplyScalar(cos(b.yaw)).addScaledVector(T,-sin(b.yaw)).normalize()
    b.volo={o:p(0,0),q:new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right,up,new Vector3().crossVectors(right,up)))}
    g.rig.style=at.style;g.rig.weather=b.weather;g.force=true
    this.rise();this.scene=b;this.place=at;this.orbit.film=false;this.orbit.azimuth=2.4*(at.side??1)
  }
  leave(){this.app.audio.cue('back');this.close();this.back?.()}
  touch(){this.touched=now()}
  // The right stick and the triggers of a controller (menu.js): round the car and nearer, as far as they are pushed.
  stroll(turn,tilt,near,dt){
    if(!this.el||this.letters||!turn&&!tilt&&!near)return false
    const o=this.orbit;this.touch();this.goal=null;this.stirred=now()
    if(o.seat){o.azimuth+=turn*dt*1.5;o.pitch+=tilt*dt*.8;o.fov=clamp(o.fov*exp(-near*dt*.9),30,66);limitView(o)}
    else{o.azimuth+=turn*dt*2.1;o.pitch=clamp(o.pitch+tilt*dt*1.1,.02,1.2);o.radius=clamp(o.radius*exp(-near*dt*1.1),2.2,max(11,o.radius))}
    this.app.invalidate();return true
  }

  // --- camera -------------------------------------------------------------------
  go(stand,at_once=false){
    const s=stands[stand]??stands.whole,o=this.orbit,side=this.scene?this.place.side??1:1
    this.stand=stand
    if(stand==='seat')return this.sit()
    if(this.rise())at_once=true
    const m=this.measures,L=m.t-m.n,way=L>6.5&&lunghi[stand],near=stand==='nose'||stand==='tail'
    const g={azimuth:(way||s)[0]*side,pitch:(way||s)[1],radius:way?(near?2:L/2)+7.5:s[2]*(this.car===4?1.2:this.car===5?1.06:this.car>5?clamp(L/4.6,1,1.3):1),fov:34,box:s[3](m)}
    if(side<0)g.box=[-g.box[1],-g.box[0],...g.box.slice(2)]
    this.fit(g)
    // The short way round.
    g.azimuth+=2*PI*round((o.azimuth-g.azimuth)/(2*PI))
    if(at_once||this.app.reducedMotion?.matches){Object.assign(o,{azimuth:g.azimuth,pitch:g.pitch,radius:g.radius,fov:g.fov});this.box=g.box;this.goal=null;this.app.invalidate()}
    else this.goal=g
  }
  // For the leather the lens goes inside: on the passenger's seat of the photo mode, looking across at the wheel.
  sit(){
    const o=this.orbit,p=photoView(interiorFirst+1,this.car)
    if(!o.seat)this.outside={azimuth:o.azimuth,pitch:o.pitch,radius:o.radius,fov:o.fov}
    this.goal=null
    Object.assign(o,{seat:p.seat,x:p.x,y:p.y,z:p.z,azimuth:p.azimuth,pitch:p.pitch,fov:p.fov,film:false,aside:()=>{
      if(this.el&&this.app.game.camera.aspect!==this.aspect){this.aspect=this.app.game.camera.aspect;this.room()}
      const F=this.free;return F&&[(F.x0+F.x1)/2-.5,(F.y0+F.y1)/2-.5]
    }})
    this.app.game.force=true;this.app.invalidate()
  }
  rise(){
    const o=this.orbit;if(!o.seat)return false
    Object.assign(o,this.outside,{seat:0,aside:null});this.app.game.force=true;return true
  }
  get measures(){const q=misure[this.car]??misure[0],c=this.app.game.car.data;return {n:q[0],t:q[1],y:q[2],w:q[4],h:q[5]+max(0,this.app.game.car.lift||0),f:c.front,r:c.rear}}
  // The part of the screen that is free, in shares of it: beside the panel, or above it in a tall window.
  room(){
    const r=this.el?.querySelector('.offPanel')?.getBoundingClientRect(),W=innerWidth,H=innerHeight,p=this.el?.querySelector('.parata')?.getBoundingClientRect()
    if(r?.width)this.free=r.right<W*.72?{x0:r.right/W+.012,x1:.978,y0:p?.height?.09:.13,y1:p?.height?max(.4,p.top/H+.01):.86}:{x0:.03,x1:.97,y0:.1,y1:max(.3,r.top/H-.02)}
    return this.free
  }
  // Eye, target and the edges of the box as tangents, all in the car's own frame. The
  // eye stays above the road: where the tarmac ends it comes closer instead.
  view(o,b,l=this.scene?.l??this.app.state.l){
    const c=cos(o.pitch),dir=[-sin(o.azimuth)*c,sin(o.pitch),cos(o.azimuth)*c],to=[(b[0]+b[1])/2,(b[2]+b[3])/2,(b[4]+b[5])/2]
    // sideways from the centre line, for a car that may stand the other way round
    const yaw=this.scene?this.scene.yaw||0:0,free=this.scene&&this.place.free,from=to[0]*cos(yaw)-to[2]*sin(yaw)+l,way=dir[0]*cos(yaw)-dir[2]*sin(yaw)
    const edge=way<0?-(free?.[0]??PAVE-.45):free?.[1]??PAVE-.45
    let r=o.radius
    if(way<0?from+way*r<edge:from+way*r>edge)r=max(2.4,(edge-from)/way)
    const eye=[to[0]+dir[0]*r,max(.17,to[1]+dir[1]*r),to[2]+dir[2]*r]
    // Eleven metres on, a road that climbs or dips no longer lies in the plane of the car.
    if(this.scene){
      const {o,q}=this.scene.volo,w=(this.foot??=new Vector3()).set(...eye).applyQuaternion(q).add(o)
      const road=roadPoint(this.place.d-eye[2]*cos(yaw)-eye[0]*sin(yaw),from+way*r,0,this.sole??=new Vector3())
      eye[1]+=max(0,.17-(w.y-road.y))
    }
    let f=to.map((v,i)=>v-eye[i]);const n=hypot(...f);f=f.map(v=>v/n)
    const h=hypot(f[0],f[2]),x=[-f[2]/h,0,f[0]/h],u=[x[1]*f[2]-x[2]*f[1],x[2]*f[0]-x[0]*f[2],x[0]*f[1]-x[1]*f[0]],e=[9,-9,9,-9]
    for(let i=0;i<8;i++){
      const p=[b[i&1]-eye[0],b[2+(i>>1&1)]-eye[1],b[4+(i>>2)]-eye[2]],z=max(.4,p[0]*f[0]+p[1]*f[1]+p[2]*f[2]),X=(p[0]*x[0]+p[2]*x[2])/z,Y=(p[0]*u[0]+p[1]*u[1]+p[2]*u[2])/z
      e[0]=min(e[0],X);e[1]=max(e[1],X);e[2]=min(e[2],Y);e[3]=max(e[3],Y)
    }
    return {eye,to,r,e}
  }
  fit(g){
    const {e,r}=this.view(g,g.box),F=this.free,aspect=this.aspect=this.app.game.camera.aspect
    g.fov=2*atan(max((e[1]-e[0])/(2*aspect*(F.x1-F.x0)),(e[3]-e[2])/(2*(F.y1-F.y0)))*r/g.radius)*180/PI
  }
  get roaming(){return !this.orbit.seat&&now()-this.touched>14&&!this.app.reducedMotion?.matches&&document.activeElement?.type!=='text'}
  get moving(){return !!this.el&&(!!this.goal||this.roaming||now()-(this.stirred??-9)<.25||!!this.app.game.filo?.busy)}
  step(dt){
    const o=this.orbit,g=this.goal
    o.film=true
    if(g){
      const k=1-exp(-dt*4.6);let far=0
      for(const n of ['azimuth','pitch','radius','fov']){const d=g[n]-o[n];o[n]+=d*k;far=max(far,abs(d)*(n==='fov'?.02:n==='radius'?.2:1))}
      this.box=this.box.map((v,i)=>{const d=g.box[i]-v;far=max(far,abs(d));return v+d*k})
      if(far<.0025){Object.assign(o,{azimuth:g.azimuth,pitch:g.pitch,radius:g.radius,fov:g.fov});this.box=g.box;this.goal=null;o.film=false;this.app.invalidate()}
    }else if(this.roaming)o.azimuth+=dt*.085
    if(this.scene)this.scene.time+=dt // grass and leaves go on moving with the camera
    if(!this.moving){o.film=false;this.app.invalidate()}
  }
  // Turned towards the box, and the picture shifted until the box lies in the middle of the free part.
  lens(cam,s,p){
    const o=this.orbit,q=this.app.game.car.quaternion,aspect=cam.aspect
    if(!this.moving)o.film=false
    if(aspect!==this.aspect&&this.el){this.line();this.room();this.go(this.stand,true)}
    const {eye,to,r,e}=this.view(o,this.box,s.l),F=this.free,t=min(.9,tan(o.fov*PI/360)*o.radius/r)
    cam.position.set(...eye).applyQuaternion(q).add(p)
    cam.up.set(0,1,0);cam.lookAt((this.at??=cam.position.clone()).set(...to).applyQuaternion(q).add(p))
    cam.fov=2*atan(t)*180/PI
    const side=(F.x0+F.x1)/2-.5-(e[0]+e[1])/(4*t*aspect),down=(F.y0+F.y1)/2+.015-.5+(e[2]+e[3])/(4*t)
    cam.setViewOffset(aspect,1,-clamp(side,-.45,.45)*aspect,-clamp(down,-.4,.4),aspect,1)
  }

  // --- the order ------------------------------------------------------------------
  lock(k,v){const item=itemOf(k,v);return item?lockOf(goods[k][0],item,this.app.progress,this.book.owned):null}
  lacking(o=this.order){
    const list=[]
    for(const k in goods){const item=itemOf(k,o[k]),l=item&&lockOf(goods[k][0],item,this.app.progress,this.book.owned);if(l)list.push({k,item,name:goods[k][0],...l})}
    extras.forEach((e,i)=>{if(o.parts>>i&1){const l=lockOf('part',e,this.app.progress,this.book.owned);if(l)list.push({k:'parts',bit:1<<i,item:e,name:'part',...l})}})
    return list
  }
  // The order without what is not earned yet; that part stays as it was.
  paid(o=this.order){
    const kept=this.book.orders[this.car],r={...o}
    for(const l of this.lacking(o)){if(l.bit)r.parts&=~l.bit;else r[l.k]=this.lock(l.k,kept[l.k])?stock(this.car)[l.k]:kept[l.k]}
    return r
  }
  wear(o){consegna(this.app,o);this.app.invalidate()}
  keep(){const b=this.book;b.orders[this.car]=cleanOrder(this.paid(),this.car);b.save()}
  set(change,eye){
    const keys=Object.keys(change).join(),t=now()
    if(Object.entries(change).every(([k,v])=>this.order[k]===v))return false
    if(!(this.lastKeys===keys&&t-this.lastAt<.8)){this.past.push({car:this.car,order:{...this.order}});if(this.past.length>80)this.past.shift()}
    this.lastKeys=keys;this.lastAt=t;this.next=[];this.compare=false
    Object.assign(this.order,change)
    this.wear(this.order);this.keep()
    const first=Object.keys(change)[0]
    if(eye!==false)this.go(eye??eyes[first]??'whole')
    if(wire[first])this.app.game.filo?.car?.({seconds:.75,part:wire[first]})
    return true
  }
  async swap(car,order,quiet=false){
    if(!quiet)this.past.push({car:this.car,order:{...this.order}}),this.next=[]
    for(const b of this.el?.querySelectorAll('.parCar.coming')??[])b.classList.remove('coming')
    if(car===this.car)this.app.wunsch=car // (another one that is still on its way is not wanted any more)
    const point=i=>{if(/^car-/.test(this.held??''))this.held='car-'+i}
    point(car);this.under=null
    if(car!==this.car){
      this.el?.querySelector('.parCar[data-action=car-'+car+']')?.classList.add('coming')
      this.under=car;this.resting?.again();this.tell(car)
      this.keep();await this.app.select(car).catch(e=>console.warn('car',car,e))
      if(this.under===car)this.under=null
      if(this.car!==car){if(this.under==null){point(this.car);this.build()}return} // not in the middle of an event, not without its file; or another one was chosen since
      this.scene?.select(car)
      this.first={...this.book.orders[car]}
    }
    this.order=order?cleanOrder(order,car):{...this.book.orders[car]}
    this.lastKeys='';this.compare=false
    this.wear(this.order);this.keep();this.go(this.stand in stands&&this.stand!=='seat'?this.stand:'whole')
    this.app.game.filo?.car?.({seconds:.95})
    this.build()
  }
  undo(from=this.past,to=this.next){
    const last=from.pop();if(!last)return
    to.push({car:this.car,order:{...this.order}})
    this.app.audio.cue('tap');this.swap(last.car,last.order,true)
  }
  buy(){
    const list=this.lacking().filter(l=>!l.level),cost=list.reduce((s,l)=>s+l.cost,0) // what a level keeps back is not for sale
    if(!list.length)return this.app.audio.cue('back')
    if(cost&&!this.app.progress?.spend?.(cost))return this.app.audio.cue('back')
    for(const l of list)this.book.owned.add(keyOf(l.name,l.item))
    this.app.audio.cue('confirm');this.keep();this.build()
  }

  // --- what the buttons do -----------------------------------------------------------
  act(id,way=1){
    const o=this.order,[,name,num]=id.match(/^([a-zA-Z]+)(?:-(.+))?$/)??[],i=+num,cue=()=>this.app.audio.cue('tap')
    const turn=(list,k,start=0)=>{let v=o[k];const n=list.length;v=start+(v-start+way+n-start)%(n-start);if(this.set({[k]:v}))cue();this.build()}
    const pick=(k,v)=>{if(this.set({[k]:v}))cue();this.build()}
    if(name==='tab'){
      const stand=['whole','whole','side','wheel','whole','seat','side','whole'][i];this.tab=i;cue()
      // (the line-up of the cars takes room below: first the page, then the way of the camera)
      if(parade()){this.build(true);this.room();return this.go(stand)}
      this.go(stand);return this.build(true)
    }
    if(name==='back')return this.leave()
    if(name==='undo')return this.undo()
    if(name==='redo')return this.undo(this.next,this.past)
    if(name==='compare'){this.compare=!this.compare;cue();this.wear(this.compare?this.first:this.order);return this.build()}
    if(name==='front'){this.go({whole:'rear',rear:'side',side:'whole'}[this.stand]??'whole');return cue()}
    if(name==='random'){cue();const free=item=>!lockOf(listOf.get(item)??'',item,this.app.progress,this.book.owned);return this.swap(this.car,{...randomOrder(Math.random,this.car,{open:free}),plate:o.plate})}
    if(name==='stock'){cue();return this.swap(this.car,stock(this.car))}
    if(name==='buy')return this.buy()
    if(name==='car'){this.app.audio.cue('confirm');return this.swap(i,null)}
    if(name==='build'){this.app.audio.cue('confirm');return this.swap(builds[i].car,{...stock(builds[i].car),...builds[i].o})}
    if(name==='saved'){this.app.audio.cue('confirm');const s=this.book.saved[i];return s&&rimessa.includes(s.car)&&this.swap(s.car,s.order)}
    if(name==='drop'){cue();this.book.saved.splice(i,1);this.book.save();return this.build()}
    if(name==='save'){this.app.audio.cue('confirm');this.book.saved.unshift({name:paintName(o.paint)+' '+lineup[this.car].name,car:this.car,order:{...o}});this.book.saved.length=min(24,this.book.saved.length);this.book.save();return this.build()}
    if(name==='copy'){const t=encodeOrder(o,this.car);navigator.clipboard?.writeText(t).then(()=>{this.said='Copied. Paste it to a friend.';this.build()},()=>{});return this.app.audio.cue('confirm')}
    if(name==='paint'){const p=allPaints[i];if(this.set({paint:p.hex,fin:p.fin,flake:p.flake,...(p.flip?{flip:p.flip,pearl:.75}:{})},'whole'))cue();return this.build()}
    if(name==='design')return pick('design',i)
    if(name==='wheel')return pick('wheel',i)
    if(name==='a'||name==='b'||name==='second')return pick(name,palette[i][1])
    if(name==='flip')return pick('flip',flips[i][1])
    if(name==='rim')return pick('rim',rimColours[i][1])
    if(name==='lip')return pick('lip',lips[i][1])
    if(name==='caliper')return pick('caliper',caliperColours[i][1])
    if(name==='trim')return pick('trim',trims[i][1])
    if(name==='tyre')return Number.isInteger(i)?pick('tyre',i):turn(tyres,'tyre')
    if(name==='part')return pick('parts',o.parts^1<<i)
    if(name==='num'){const v=(o.num<0?23:o.num)+way;if(this.set({num:(v+100)%100}))cue();return this.build()}
    if(name==='numStyle'){turn(numberStyles,'numStyle');if(this.order.numStyle&&this.order.num<0)this.set({num:23});return this.build()}
    const lists={fin:finishes,split:splits,wing:wings,front:fronts,skirt:skirts,kit:kitFinishes,tint:tints,lamp:lampTypes,voice:voices}
    if(lists[name])return turn(this.fits(name),name)
  }
  // Trucks and estates take no tall wing.
  get truck(){return !!lineup[this.car].truck}
  can(...keys){const no=lineup[this.car].not;return !no||keys.some(k=>!no.includes(k))}
  // A page on which this car leaves nothing to choose is not there.
  shut(tab){return tab===2?!this.can('design','num','split'):tab===3?!this.can('wheel','rim','lip','caliper'):false}
  get pages(){return sections.map((label,i)=>({id:'tab-'+i,label,i})).filter(t=>!this.shut(t.i))}
  fits(k){return k==='wing'?this.truck?wings.slice(0,3):wings:k==='front'?this.truck?fronts.slice(0,2):fronts:k==='skirt'?this.truck?skirts.slice(0,2):skirts:({fin:finishes.filter(f=>(f.only??this.car)===this.car),split:splits,kit:kitFinishes,tint:tints,lamp:lampTypes,voice:voices})[k]}
  slide(id,v,input){
    const o=this.order
    if(/^(hue|sat|lum)$/.test(id)){
      const c=this.mix??=hsl(o.paint);c[{hue:0,sat:1,lum:2}[id]]=id==='lum'?.02+v*.9:v
      this.set({paint:unhsl(c),...o.fin===5?{fin:1}:{}},false) // (a colour on bare steel is paint)
    }else this.set({[id]:id==='ride'?abs(v*2-1)<.06?0:v*2-1:v},eyes[id]??false)
    const out=input.parentElement.querySelector('output');if(out)out.textContent=this.told(id)
    const line=this.el.querySelector('[data-effect="'+id+'"]');if(line)line.textContent=this.effect(id)
    input.style.setProperty('--volume',round(v*100)+'%')
    this.label()
  }
  told(id){
    const o=this.order,t=tuneOf(o,this.car),[h,s,l]=this.mix??hsl(o.paint),sign=v=>(v>0?'+':v<0?'−':'')+abs(v)
    return {hue:round(h*360)+'°',sat:round(s*100)+'%',lum:round(l*100)+'%',flake:o.flake<.02?'None':o.flake<.35?'Fine':o.flake<.7?'Medium':'Coarse',pearl:round(o.pearl*100)+'%',
      rimSheen:o.rimSheen<.2?'Bare metal':o.rimSheen<.62?'Satin':'Gloss',ride:o.ride?sign(round(t.ride*1000/25.4*10)/10)+' in':'Factory',dirt:o.dirt<.04?'Washed':o.dirt<.35?'Dusty':o.dirt<.7?'Back roads':'Rally',
      power:round((t.power-1)*100)?sign(round((t.power-1)*100))+'% power':'Factory',brakes:round(58+(o.brakes-.5)*16)+'% front',drift:o.drift<.05?'Planted':o.drift<.4?'Loose':o.drift<.75?'Sideways':'Drift'}[id]??''
  }
  write(input){
    const t=plateText(input.value)
    if(input.value!==t)input.value=t
    this.refused=!plateAllowed(t)
    if(!this.refused)this.set({plate:t},'plate')
    const n=this.el.querySelector('.offPlateNote');if(n){n.textContent=this.plateLine(t);n.classList.toggle('bad',this.refused)}
  }
  plateLine(t=this.order.plate){return this.refused?'Albany would send this one back.':t?t.trim().length+' of 8 characters':'Empty: the plate it came with'}
  load(text){
    const r=decodeOrder(text),here=!!r&&rimessa.includes(r.car)
    this.said=here?'':r?'That car is not in this garage.':'That code has a mistake in it.'
    if(here)this.swap(r.car,r.order);else this.build()
  }

  // --- the page ------------------------------------------------------------------------
  tag(k,v){
    const l=this.lock(k,v)
    // What the last level has opened says so until the next one.
    return l?{locked:true,price:l.level?'Level '+l.level:coins(l.cost)}:this.level>1&&itemOf(k,v)?.level===this.level?{badge:'New'}:{}
  }
  cars(){
    // (above the line-up: what the chosen one is and can do, and how it can be had ready-made)
    if(parade()){const made=builds.map((b,i)=>b.car===this.car?this.made(b,i):'').join('');return scheda(this.car,this.app.prefs.imperial,this.app.prefs.weather===4)+(made?'<div class="offMade">'+kick('Ready-made','Take one as it is, or start from it')+'<div class="offGrid two">'+made+'</div></div>':'')}
    return '<div class="offGrid two">'+lineup.slice(0,6).map((c,i)=>{const o=i===this.car?this.order:this.book.orders[i];return tile({id:'car-'+i,title:c.name,line:c.type,pic:fianco(i,o),on:i===this.car})}).join('')+'</div>'+
      kick('Ready-made','Take one as it is, or start from it')+'<div class="offGrid two">'+builds.map((b,i)=>rimessa.includes(b.car)?this.made(b,i):'').join('')+'</div>'
  }
  made(b,i){
    const o={...stock(b.car),...b.o},lack=this.lacking(o),level=max(0,...lack.map(l=>l.level)),cost=lack.reduce((s,l)=>s+l.cost,0)
    return tile({id:'build-'+i,title:b.name,line:b.note,pic:fianco(b.car,o),on:b.car===this.car&&sameOrder(cleanOrder(o,b.car),this.order),...(lack.length?{locked:true,price:level?'Level '+level:coins(cost)}:{})})
  }
  // The car under the pointer or the mark in words, before it is fetched: name, year, type, power, weight, speed.
  tell(i){
    const n=this.el?.querySelector('.offName'),f=this.el?.querySelector('.parFacts');if(!n||!f||this.spoken===i)return
    this.spoken=i;n.innerHTML=this.title(i);f.outerHTML=scheda(i,this.app.prefs.imperial,this.app.prefs.weather===4);n.parentElement.classList.toggle('other',i!==this.car)
    // Who rests on a car will probably want it: its model is fetched now, not after the click.
    clearTimeout(this.soon);if(i!==this.car)this.soon=setTimeout(()=>{const g=this.app.game;g.model?.(i)?.catch(()=>{});g.lieve?.(i)?.catch(()=>{})},140)
  }
  dye(list,value,prefix){return swatches(list,list.findIndex(([,h])=>h===value),prefix).replace(/style="--color:null"/g,'style="--color:#59625d"')}
  paint(){
    const o=this.order;let n=0,s=''
    for(const g of chart){
      const from=n;n+=g.list.length
      s+=kick(g.season,g.list.find(p=>p.hex===o.paint)?.name??'')+'<div class="swatches">'+g.list.map((p,i)=>'<button data-action="paint-'+(from+i)+'" aria-label="'+p.name+'" title="'+p.name+'" class="swatch'+(p.hex===o.paint?' on':'')+(this.lock('paint',p.hex)?' shut':'')+'" style="--color:'+p.hex+'"></button>').join('')+'</div>'
    }
    const [h,sat,l]=this.mix=hsl(o.paint)
    return s+'<div class="rows">'+adjust('fin','Finish',finishes[o.fin].name)+(o.fin===1||o.fin===2||o.fin===3?slider('flake','Flake',max(0,o.flake),this.told('flake')):'')+(o.fin===2?slider('pearl','Pearl',o.pearl,this.told('pearl')):'')+slider('dirt','Dust',o.dirt,this.told('dirt'))+'</div>'+
      (o.fin===2?kick('Turns to')+this.dye(flips,o.flip,'flip-'):'')+
      kick('Own mix',o.paint.toUpperCase())+'<div class="rows">'+slider('hue','Hue',h,this.told('hue')).replace('row slide','row slide hue')+slider('sat','Strength',sat,this.told('sat'))+slider('lum','Lightness',(l-.02)/.9,this.told('lum'))+'</div>'
  }
  design(){
    const o=this.order,d=designs.find(d=>d.id===o.design)
    return (this.can('design')?'<div class="offGrid pics">'+designs.map(x=>tile({id:'design-'+x.id,title:x.name,pic:pannello(x.id,o.paint,o.a,o.b),on:x.id===o.design,...this.tag('design',x.id)})).join('')+'</div>':'')+
      (d.use?kick('First color')+this.dye(palette,o.a,'a-'):'')+(d.use>1?kick('Second color')+this.dye(palette,o.b,'b-'):'')+
      (this.can('split')?'<div class="rows">'+adjust('split','Two-tone',splits[o.split].name)+'</div>':'')+(o.split&&this.can('split')?this.dye(palette,o.second,'second-'):'')+
      (this.can('num')?'<div class="rows">'+adjust('numStyle','Start number',numberStyles[o.numStyle].name)+(o.numStyle?adjust('num','Number',o.num<0?23:o.num):'')+'</div>':'')
  }
  wheels(){
    const o=this.order
    return (this.can('wheel')?'<div class="offGrid pics">'+wheels.map(w=>tile({id:'wheel-'+w.id,title:w.name,line:w.note??'As it left the factory',pic:ruota(w.id,o.rim,o.lip,o.caliper??undefined),on:w.id===o.wheel,...this.tag('wheel',w.id)})).join('')+'</div>':'')+
      (this.can('rim')?kick('Rim')+this.dye(rimColours,o.rim,'rim-'):'')+(o.wheel&&this.can('lip')?kick('Lip')+this.dye(lips,o.lip,'lip-'):'')+
      (this.can('rimSheen')?'<div class="rows">'+slider('rimSheen','Rim finish',o.rimSheen,this.told('rimSheen'))+'</div>':'')+(this.can('caliper')?kick('Brake calipers')+this.dye(caliperColours,o.caliper,'caliper-'):'')
  }
  body(){
    const o=this.order,truck=this.truck,can=k=>this.can(k),fit=Object.entries(partsFor(this.app.game.car.data.model??this.car)).filter(e=>e[1]).map(e=>e[0])
    return '<div class="rows">'+(can('front')?adjust('front','Front',fronts[o.front].name):'')+(can('skirt')?adjust('skirt',truck?'Running boards':'Side skirts',skirts[o.skirt].name):'')+(can('wing')?adjust('wing',truck?'Roof spoiler':'Wing',wings[o.wing].name):'')+
      ((o.front||o.skirt||o.wing)&&can('kit')?adjust('kit','Parts in',kitFinishes[o.kit].name):'')+(can('ride')?slider('ride','Ride height',(o.ride+1)/2,this.told('ride')):'')+
      adjust('tint','Glass',tints[o.tint].name)+(can('lamp')?adjust('lamp','Headlights',lampTypes[o.lamp].name):'')+'</div>'+
      kick('To carry')+'<div class="offGrid">'+extras.map((e,i)=>!fit||fit.includes(e.id)?tile({id:'part-'+i,title:e.name,on:!!(o.parts>>i&1),...(lockOf('part',e,this.app.progress,this.book.owned)?{locked:true,price:'Level '+e.level}:{})}):'').join('')+'</div>'+
      kick('License plate','New York allows eight characters')+'<div class="offText"><input type="text" data-action="plate" maxlength="8" spellcheck="false" autocomplete="off" aria-label="License plate" placeholder="EMPIRE" value="'+esc(o.plate)+'"><p class="offNote offPlateNote'+(this.refused?' bad':'')+'">'+this.plateLine()+'</p></div>'
  }
  cabin(){
    const o=this.order
    return kick('Leather and stitching')+this.dye(trims,o.trim,'trim-')+'<p class="offNote">'+(trims.find(t=>t[1]===o.trim)?.[0]??'Factory')+'</p>'+(this.can('voice')?'<div class="rows">'+adjust('voice','Exhaust',voices[o.voice].name)+'</div><p class="offNote">'+['As the factory tuned it.','Leaves the neighbors asleep.','Speaks up from four thousand.','Nobody on this road will miss you.'][o.voice]+'</p>':'')
  }
  // One line a slider: what it does to the way the car drives (tuneOf, chassis.js).
  effect(id){
    const o=this.order,v=o[id]
    return {power:v<.46?'More grip in bends, less pull and top speed':v>.54?'More pull and top speed, less grip in bends':'The balance of the factory',
      brakes:v<.46?'Turns in while you brake, and the tail gets light':v>.54?'Brakes in a straight line, turns in later':'Steady under braking',
      drift:v<.05?'The tail follows the front wheels':v<.4?'The tail comes round when you provoke it':'Slides early and stays there on the throttle'}[id]??''
  }
  setup(){
    const o=this.order,says=id=>'<p class="offEffect" data-effect="'+id+'">'+this.effect(id)+'</p>'
    return kick('Tires')+'<div class="offGrid">'+tyres.map((t,i)=>tile({id:'tyre-'+i,title:t.name,on:i===o.tyre})).join('')+'</div><p class="offNote">'+tyres[o.tyre].note+'.</p>'+
      kick('Balance')+'<div class="rows">'+slider('power','Grip or power',o.power,this.told('power'))+says('power')+slider('brakes','Brakes, rear to front',o.brakes,this.told('brakes'))+says('brakes')+slider('drift','Tail',o.drift,this.told('drift'))+says('drift')+'</div>'
  }
  orders(){
    const o=this.order,code=encodeOrder(o,this.car),list=this.book.saved
    return '<div class="rows">'+row('save','Keep this car','save')+row('random','Surprise me','slalom')+row('stock','Back to factory','restart')+'</div>'+
      kick('Share code','Everything on this car in one line')+'<input type="text" class="offCode" readonly value="'+code+'" aria-label="Share code" onfocus="this.select()"><div class="rows">'+row('copy','Copy the code','duoCopy')+'</div>'+
      kick('Have a code?')+'<input type="text" class="offCode" data-action="code" maxlength="120" spellcheck="false" autocomplete="off" placeholder="Paste it and press Enter" aria-label="Load a code">'+(this.said?'<p class="offNote">'+this.said+'</p>':'')+
      (list.length?kick('Kept cars',list.length+' of 24')+'<div class="offGrid two">'+list.map((s,i)=>rimessa.includes(s.car)?tile({id:'saved-'+i,title:esc(s.name),line:lineup[s.car].name,pic:fianco(s.car,s.order)}):'').join('')+'</div>':'')
  }
  meters(){
    const line=o=>{const t=tuneOf(o,this.car);return [(t.power-.82)/.36,(t.grip*t.dry-.84)/.3,(t.grip*t.wet-.84)/.3,(t.grip*t.snow-.6)/.82]}
    const a=line(this.order),b=line(this.first)
    return '<div class="offMeters">'+['Pull','Grip on dry road','Grip in the rain','Grip in snow'].map((n,i)=>meter(n,a[i],'',b[i])).join('')+'</div>'
  }
  bill(){
    const all=this.lacking(),shut=all.filter(l=>l.level),open=all.filter(l=>!l.level),key=shut.map(l=>l.k+l.item.name).join()
    if(key!==this.shutKey){this.shutKey=key;this.shutTab=this.tab} // a level is named where the part was chosen, not on every page
    const here=this.tab===this.shutTab?shut:[];if(!here.length&&!open.length)return ''
    const names=list=>{const n=list.map(l=>l.item.name);return n.length>3?n.slice(0,2).join(', ')+' and '+(n.length-2)+' more':n.join(', ').replace(/, ([^,]*)$/,' and $1')}
    const level=max(0,...here.map(l=>l.level)),cost=open.reduce((s,l)=>s+l.cost,0),short=cost-this.credits
    return '<div class="offBill">'+(here.length?'<p>'+names(here)+'. Level '+level+': '+(level<3?'drive a sprint or two':level<6?'win races and medals':'win races, medals and the tour')+'.</p>':'')+
      (open.length?'<p>'+names(open)+'</p>'+(short>0?'<p>'+short.toLocaleString('en-US')+' credits short. Every sprint pays.</p>':'<button class="row go" data-action="buy"><span>Fit</span><span class="end">'+coins(cost)+'</span></button>'):'')+'</div>'
  }
  title(i=this.car){
    const o=this.order,c=lineup[i],d=designs.find(d=>d.id===o.design),head='<div class="kicker">'+(c.make??'Thorne')+stacco+c.year+'</div><h1>'+c.name+'</h1>'
    if(!this.tab&&parade())return head+'<p>'+c.type+'</p>'
    return head+'<p><i style="--color:'+o.paint+'"></i>'+paintName(o.paint)+stacco+finishes[o.fin].name+(d.id?stacco+d.name:'')+'</p>'
  }
  label(){const n=this.el?.querySelector('.offName');if(n)n.innerHTML=this.title()}
  build(fresh=false){
    const el=this.el;if(!el)return
    this.letters=null
    if(this.shut(this.tab))this.tab=0
    const pages=this.pages,wide=!this.tab&&parade();this.spoken=this.car
    this.resting?.again()
    const body=el.querySelector('.offBody'),top=fresh?0:body?.scrollTop??0,held=fresh?null:this.held
    const inside=[this.cars,this.paint,this.design,this.wheels,this.body,this.cabin,this.setup,this.orders][this.tab].call(this)
    el.innerHTML='<div class="page'+(wide?' cars':'')+'">'+topBar(this.app)+'<div class="offMain"><section class="offPanel">'+tabs(pages,pages.findIndex(t=>t.i===this.tab))+'<div class="offName">'+this.title()+'</div><div class="offBody">'+inside+'</div></section>'+
      '<aside class="offSide">'+(this.tab===6?this.meters():'')+this.bill()+'</aside></div>'+(wide?parata(inFila,this.car,lineup.map((c,i)=>i===this.car?this.order:this.book.orders[i])):'')+(this.compare?'<div class="offBefore">Before</div>':'')+
      '<div class="foot">'+hints(['compare',this.compare?'Now':'Before','B'],['undo','Undo','Z'],['random','Surprise me','R'],['front','Walk round','C'],...(withPad()?[['','Turn','turn']]:[]),['back','Done','Esc'])+'</div></div>'
    if(wide)this.line()
    if(!this.past.length)el.querySelector('[data-action=undo]')?.setAttribute('disabled','')
    el.querySelectorAll('.swatches').forEach(s=>{const f=s.firstElementChild;if(f&&/^(rim|lip|caliper|trim)-0$/.test(f.dataset.action))f.classList.add('none')})
    if(held)this.mark(held,true) // before anything is measured: no fading from white to dark
    const b=el.querySelector('.offBody');if(top)b.scrollTop=top
    this.said=''
  }
  // The cars below in the size this window has room for; in a narrow one the row runs, and the chosen one stands in the middle.
  line(){const n=this.el?.querySelector('.parata');if(!n)return;posa(n);if(n.classList.contains('runs')){const b=n.querySelector('.on');if(b)n.scrollLeft=b.offsetLeft+b.offsetWidth/2-n.clientWidth/2}}
  // --- keys and pad: the nearest button in the direction pressed ---------------------------
  get spots(){return [...this.el.querySelectorAll('.offPanel .offBody [data-action],.parata [data-action],.offBill [data-action]')].filter(b=>b.tagName!=='INPUT'||b.type==='text'&&(b.dataset.action==='plate'||!this.app.input?.controller))}
  mark(id,quiet=false){
    this.held=id
    for(const b of this.el.querySelectorAll('.selected'))b.classList.remove('selected')
    const b=this.spots.find(b=>b.dataset.action===id)
    if(!b)return
    b.classList.add('selected');if(!quiet)b.scrollIntoView({block:'nearest',inline:'nearest'})
    this.tell(b.classList.contains('parCar')?+id.slice(4):this.car)
    return b
  }
  // The plate with a controller: letter by letter (lettere.js).
  spell(field){this.letters=new Lettere(field,{signs:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ',places:8,end:()=>{this.letters=null;this.app.audio.cue('confirm')}})}
  key(code){
    if(!this.el)return false
    this.touch()
    if(this.letters){this.letters.key(code);return true}
    const letters={KeyB:'compare',KeyP:'compare',KeyZ:'undo',KeyV:'undo',KeyY:'redo',KeyR:'random',KeyX:'random',KeyC:'front',Escape:'back',Backspace:'back'}
    if(letters[code]){this.act(letters[code]);return true}
    if(code==='KeyQ'||code==='KeyE'||code==='PageUp'||code==='PageDown'||code==='Tab'){const l=this.pages,n=l.length;this.held=null;this.act(l[(l.findIndex(t=>t.i===this.tab)+(code==='KeyQ'||code==='PageUp'?n-1:1))%n].id);return true}
    if(/^Digit[1-8]$/.test(code)){const t=this.pages[+code[5]-1];if(t){this.held=null;this.act(t.id)}return true}
    const now_=this.spots.find(b=>b.dataset.action===this.held&&b.classList.contains('selected'))
    if(code==='Enter'||code==='Space'){if(now_){if(now_.type==='text'){if(this.app.input?.controller)this.spell(now_);else now_.focus()}else this.act(now_.dataset.action)}else this.step1();return true}
    const [dx,dy]={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]}[code]??[0,0]
    if(!dx&&!dy)return false
    if(!now_){this.step1();return true}
    if(dx&&now_.classList.contains('choice')){this.act(now_.dataset.action,dx);return true}
    if(dx&&now_.classList.contains('slide')){const r=now_.querySelector('input');r.value=clamp(+r.value+dx*5,0,100);this.slide(r.dataset.action,+r.value/100,r);return true}
    const box=now_.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2;let best=null,low=1e9
    if(dx&&now_.classList.contains('parCar')){const l=[...this.el.querySelectorAll('.parCar')];best=l[l.indexOf(now_)+dx]} // along the whole line, from one row into the next
    else for(const b of this.spots){
      if(b===now_)continue
      const q=b.getBoundingClientRect(),u=q.left+q.width/2-x,v=q.top+q.height/2-y,ahead=dx?dx*u:dy*v,off=dx?abs(v):max(0,abs(u)-(q.width+box.width)/2+4)
      if(ahead<4||dx&&off>q.height*.7)continue
      const cost=ahead+off*(dx?4:2.2);if(cost<low){low=cost;best=b}
    }
    if(best){this.app.audio.cue('tap');this.mark(best.dataset.action);if(/swatch/.test(best.className))this.act(best.dataset.action)}
    return true
  }
  step1(){const on=this.el.querySelector('.parata .on')??this.el.querySelector('.offBody .on')??this.spots[0];if(on)this.mark(on.dataset.action)}
}
