// Invito (invitation). The featured drives: snow, rain, first light, after the
// rain. Each one is a road, a place on it, its weather, its light and its own
// car, one click away from the first second on. The cards stand in the page
// itself (index.html, the text of cards() below) so that they are there with its
// first bytes; this module makes them answer, and later they are the upper part
// of the title page (pagine.js), of the same HTML in the same place.
//
// Whoever chooses before the world is ready sees the card open to the whole
// screen and the loading go on beneath it: on the same page if it is the road
// that is loading, else on the page of the other road (?route=..&drive=..). The
// drive then begins by itself (ospite.js puts car, weather and light in place).
//
// Nothing here may import what knows the road (route.js): the road is fixed the
// moment that module is read, and the choice comes before it.
import './carattere.js'
import {roadCards} from './road-cards.js'
import {skyLabel} from './meridiana.js'
import {stacco} from './stacco.js'
import {presa} from './impugnatura.js'

const {abs}=Math
const skies=['journey','afternoon','sunset'],words=['','After rain','Rain','','Snow','Storm']
// d: where the drive begins. shot: where its picture was taken, a little farther along. pace: m/s under cruise control, 45 to 50 mph.
// sky, weather, car: as in the settings (itinerary.js, climate.js, motor.js); order: the ready-made car of the garage (officina.js).
export const drives=[
  {id:'neve',name:'Snow',road:'whiteface',title:'Whiteface Memorial Highway',place:'Whiteface Mountain',d:5300,shot:7085,pace:20,sky:1,weather:4,car:10,model:'Ridgeback',order:'Fire Tower'},
  {id:'pioggia',name:'Rain',road:'ny73',title:'Cascade Lakes',place:'Lower Cascade Lake',d:4400,shot:5100,pace:22.5,sky:1,weather:2,car:6,model:'State Trooper',lamps:1},
  {id:'oro',name:'First light',road:'ny218',title:'Storm King Highway',place:'Pitching Point',d:4480,shot:4520,pace:22,sky:2,weather:3,car:9,model:'Stallion 69',order:'Drive-In'},
  {id:'dopo',name:'After the rain',road:'ny23a',title:'Kaaterskill Clove',place:'Bastion Falls',d:5560,shot:6018,pace:21,sky:1,weather:1,car:8,model:'Volta E',order:'Quiet Hours'}
]
export const driveOf=id=>drives.find(v=>v.id===id)??null
// The opening film (prologo.js) lies in public/intro/: then the title page offers it once more. (tests/invito.test.js looks whether this is true)
export const film=true
// Who made it: at the foot of the title page, first line of the credits (licenze.js), and in the film.
export const makers='A game by Mehmet Kerem Turkcan and Katherine Rodriguez'
export const shieldOf=v=>'NY '+roadCards.find(c=>c.id===v.road).shield
// "Snow, afternoon 3:41 PM"; the name of a dry one says the light already.
export const hourOf=v=>skyLabel(v.road,skies[v.sky]).replace(/^.*?(?=\d)/,'')
export const lookOf=v=>[words[v.weather],hourOf(v)].filter(Boolean).join(', ')
export const pictureOf=(v,small)=>'./invito/'+v.id+(small?'-s':'')+'.webp'
// After one comes the next: from the snow to the rain to the light.
export const nextDrive=id=>drives[(drives.findIndex(v=>v.id===id)+1)%drives.length]
// Which ones the player has driven on this computer, the last one at the end.
const KEY='empire-autumn-invito'
export const driven=()=>{try{return (localStorage.getItem(KEY)||'').split(',').filter(driveOf)}catch{return []}}
export const drove=v=>{try{localStorage.setItem(KEY,[...driven().filter(id=>id!==v.id),v.id].join(','))}catch{}}
// The sharpest picture of each that is there already (large screens get one of 2560).
const best={}
// The four cards. ready: their large pictures are in the browser's memory already.
export const cards=(ready,last)=>drives.map((v,i)=>{
  const big=i<2
  return '<button type="button" class="iv-card '+(big?'iv-big':'iv-small')+(i===0?' selected':'')+(v.id===last?' iv-last':'')+'" data-action="drive-'+v.id+'" data-drive="'+v.id+'">'+
    '<span class="iv-win"><span class="iv-pic"><span class="iv-zoom"><span class="iv-move"><img class="iv-s" alt="" src="'+pictureOf(v,true)+'"'+(big?' fetchpriority="high"':'')+'>'+
      (big?'<img class="iv-l'+(ready?' on':'')+'" alt="" src="'+(ready&&best[v.id]||pictureOf(v))+'" onload="this.classList.add(\'on\')">':'<img class="iv-l" alt="" onload="this.classList.add(\'on\')">')+'</span></span></span>'+
      (v.weather===4||v.weather===2?'<span class="iv-fall '+(v.weather===4?'iv-snow':'iv-rain')+'"><i></i><i></i></span>':'')+'</span>'+
    '<span class="iv-text"><b class="iv-name">'+v.name+'</b><span class="iv-where"><em>'+shieldOf(v)+'</em>'+v.title+'</span><span class="iv-look">'+(big?v.place+stacco:'')+hourOf(v)+stacco+v.model+'</span></span>'+(big?'<span class="iv-go">Drive</span>':'')+'</button>'
}).join('')+'<span class="iv-floor"></span>'
// Beside them while the game is loading: the way to everything else, in the words of the title page (pagine.js).
export const rest=[['roads','Roads',roadCards.length+' real roads'],['garage','Garage','Your cars'],['settings','Settings','Graphics'],['controls','Controls','Keys, controller']]
export const others=()=>rest.map(([id,name,line])=>'<button type="button" data-wish="'+id+'"><b>'+name+'</b><small>'+line+'</small></button>').join('')
// The slow drift of a picture runs by the clock on the wall, so every copy of a card stands exactly where the one before it stood, on the next page too.
export const phase=()=>'--phase:-'+Date.now()%52e3+'ms'

// The neighbour of a card or tile in a direction, by what the eye sees; null where nothing lies there (or nothing can be measured).
export function vicino(list,i,way){
  const box=e=>{const r=(e?.querySelector?.('.iv-text')??e)?.getBoundingClientRect?.();return r?.width?r:null},a=box(list[i]),flat=way==='left'||way==='right',sign=way==='left'||way==='up'?-1:1
  if(!a)return null
  let best=null,low=1e9
  list.forEach((e,k)=>{
    const b=k===i?null:box(e)
    if(!b)return
    // How far on, from edge to edge, and how far beside the way.
    const on=flat?sign>0?b.left-a.right:a.left-b.right:sign>0?b.top-a.bottom:a.top-b.bottom,mid=flat?(b.left+b.right-a.left-a.right)/2:(b.top+b.bottom-a.top-a.bottom)/2
    if(sign*mid<6||on<-.5*(flat?a.width:a.height))return
    const lo=flat?Math.max(a.top,b.top):Math.max(a.left,b.left),hi=flat?Math.min(a.bottom,b.bottom):Math.min(a.right,b.right),side=flat?abs(b.top+b.bottom-a.top-a.bottom)/2:abs(b.left+b.right-a.left-a.right)/2
    const cost=Math.max(0,on)+(hi>lo?.35:3)*side
    if(cost<low){low=cost;best=k}
  })
  return best
}

const page=globalThis.document,params=new URLSearchParams(globalThis.location?.search??''),still=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const load=page?.getElementById?.('load')??null,own=load?.querySelector('.iv')??null
const list=()=>own?[...own.querySelectorAll('.iv-card')]:[]
// The screen of a phone, by its points.
const hand=()=>Math.min(globalThis.innerWidth,globalThis.innerHeight)<600
const WIDE=620 // ms the card takes to become the screen (index.html, .iv-win)
// Does the mouse only rest where a page has opened under it? The browser says "over" for the card there as if somebody had pointed at it. The answer is
// yes until it has moved from the place where it was first seen (seen: where the hand clicked last, if somebody knows).
export function riposo(){
  let x=null,y=0,awake=false
  const f=e=>{if(awake)return false;if(x===null){x=e.clientX;y=e.clientY;return true}if(Math.abs(e.clientX-x)+Math.abs(e.clientY-y)<3)return true;awake=true;return false}
  f.again=()=>{x=null;awake=false}
  return f
}
export const invito={
  // The drive the world is made for: the one in the address, or on the first visit the first card, before anybody has picked it.
  via:null,
  // The one that was picked, as soon as it is on the road of this page: it begins by itself when the world is ready.
  chosen:null,
  // A page of the menu that somebody asked for before there was a game.
  wish:'',
  index:0,
  get front(){return !!own&&load.classList.contains('front')&&!load.hidden},
  // The card of a drive over the whole screen. fade: from a page that shows no cards.
  open(v,{fade=false,here=false}={}){
    if(!own)return
    const cardOf=e=>e.dataset.drive===v.id,fresh=load.hidden // (from the title page of the game: the words of the last start still stand there)
    load.hidden=false
    own.style.cssText=phase()
    load.className='front'+(fade||still()?' still':'')+(fade?' rise':'')+(here?' here':'')+(load.classList.contains('sipario')?' sipario':'')
    for(const e of list())e.classList.toggle('on',cardOf(e))
    const card=list().find(cardOf),big=card?.querySelector('.iv-l')
    if(big&&!big.getAttribute('src'))big.src=best[v.id]??pictureOf(v)
    const put=(s,t)=>{const e=load.querySelector(s);if(e)e.textContent=t}
    if(here||fade||fresh){put('#loadMessage',here?'':'Opening the road');put('.loadNumber','');put('#loadBytes','')}
    put('.av-no',shieldOf(v));put('.routeName',v.name);put('.av-way',v.title+stacco+hourOf(v)+stacco+v.model)
    void own.offsetWidth // (the cards stand where they stood on the title page; from here they move)
    load.classList.add('open')
    // (not an animation of the style sheet: the sheets of the game that arrive meanwhile would start that one again)
    if(!still())load.querySelector('.av-foot')?.animate?.([{opacity:0},{opacity:1}],{duration:380,delay:fade?0:260,fill:'backwards'})
    // (it has arrived: index.html takes away what lies behind it)
    clearTimeout(this.settles)
    this.settles=setTimeout(()=>{if(load.classList.contains('open')&&!load.classList.contains('done')){load.classList.add('still');load.classList.remove('rise')}},WIDE+160);this.settles.unref?.()
  },
  // A card was picked before the world is ready.
  pick(v){
    if(!v||this.chosen||this.leaving)return
    this.index=drives.indexOf(v)
    this.open(v)
    if(v.road===params.get('route')){this.chosen=v;return}
    this.leaving=v;this.farewell()
    setTimeout(()=>this.leave(v),still()?0:WIDE-90)
  },
  // From this click on the old page begins no work that the new one would have to wait for (anticipo.js hears it).
  // The line at the bottom sets out already; the new page takes it up at three hundredths.
  farewell(){
    globalThis.dispatchEvent?.(new Event('partenza'))
    const line=load?.hidden===false||!load?.querySelector?null:load.querySelector('#bar i')
    if(line)for(const e of [line.parentNode,load.querySelector('.loadNumber')])e?.style?.setProperty('--loaded','.03')
    if(line?.animate){for(const a of line.getAnimations?.()??[])a.cancel();line.animate([{transform:'scaleX(0)'},{transform:'scaleX(.03)'}],{duration:12e3,easing:'cubic-bezier(.1,.7,.4,1)',fill:'forwards'})}
  },
  // The road of another card is another page; everything else in the address stays.
  leave(v){
    this.farewell()
    const q=new URLSearchParams(location.search)
    q.set('route',v.road);q.set('drive',v.id);q.delete('play');q.delete('own')
    location.search=q.toString()
  },
  // The drive has begun: the address no longer asks for it (a reload is a visit like any other).
  arrived(){
    this.chosen=null
    try{const u=new URL(location.href);if(u.searchParams.has('drive')){u.searchParams.delete('drive');history.replaceState(null,'',u)}}catch{}
  },
  // The opening film (prologo.js) ends on the picture of the first card. Under the film that card stands open over the whole screen, quite still, and the page
  // sleeps: no key, no click, and a world that is ready meanwhile waits behind it (wakes, main.js). The answer is the picture, ready to be looked at.
  sleeps:false,wakes:null,
  async preludio(){
    if(this.sleeps||!this.front||this.chosen||this.leaving||load.classList.contains('open')||load.classList.contains('done'))return null
    const card=list()[0],picture=card.querySelector('.iv-l')
    this.sleeps=true;this.wakes=new Promise(r=>this.rouse=r);this.alarm=setTimeout(()=>this.sipario(),12e4) // (a film that never ends)
    load.classList.add('still','quiet','open');card.classList.add('on')
    try{await picture.decode()}catch{}
    return picture
  },
  // The curtain: the card goes back into its window, the words and the others come, and everything answers again.
  // now: somebody had enough of the film. The page stands there finished with the next picture, and only after that does a world that is ready go on.
  async sipario(now=false){
    if(!this.sleeps)return
    this.sleeps=false;clearTimeout(this.alarm)
    const card=list()[0],move=card.querySelector('.iv-move')
    card.style.setProperty('--phase','-'+Date.now()%52e3+'ms')
    if(now){
      load.classList.add('sipario');load.classList.remove('quiet','open');card.classList.remove('on');this.desta?.()
      let first=true;const on=()=>{if(first){first=false;load.classList.remove('still');this.rouse()}}
      requestAnimationFrame(()=>requestAnimationFrame(on));setTimeout(on,400);return
    }
    load.classList.add('sipario');load.classList.remove('still','quiet')
    void own.offsetWidth // (from here on things move, and from where they stand)
    load.classList.remove('open')
    if(!still()){
      // From the still picture to where the clock on the wall has the slow drift.
      const to=getComputedStyle(move).transform
      if(to&&to!=='none')move.animate?.([{transform:'scale(1.002)'},{transform:to}],{duration:WIDE,easing:'cubic-bezier(.3,.7,.1,1)'})
      for(const e of load.querySelectorAll('.av-foot,.iv-rest'))e.animate?.([{opacity:0},{opacity:1}],{duration:320,delay:300,fill:'backwards'})
      await new Promise(r=>setTimeout(r,WIDE))
    }
    if(!load.classList.contains('open'))card.classList.remove('on') // (somebody may have picked it on the way)
    this.desta?.();this.rouse()
  },
  // The picture goes: the road is there.
  lift(){
    if(!load)return
    load.classList.add('done')
    setTimeout(()=>{if(load.classList.contains('done')){
      load.hidden=true;load.classList.remove('front','open','still','rise','here','sipario')
      if(hand())for(const i of load.querySelectorAll('.iv-l')){i.removeAttribute('src');i.classList.remove('on')} // (open() brings back the one that it needs)
    }},480)
  }
}
if(load?.classList.contains('front'))try{localStorage.setItem('empire-autumn-road',params.get('route'))}catch{}
if(load){
  const v=driveOf(params.get('drive'))
  if(v&&v.road===params.get('route')&&load.classList.contains('open'))invito.via=invito.chosen=v
  else if(load.classList.contains('front')&&load.dataset.first)invito.via=drives.find(v=>v.road===params.get('route'))??null
}

// ---- The cards before the game is there: mouse, finger, keys, pad ----
if(invito.front&&!invito.chosen){
  const all=[...list(),...load.querySelectorAll('.iv-rest button')],up=()=>invito.front&&!load.classList.contains('open')&&!load.classList.contains('done')
  const mark=i=>{if(i==null||!all[i])return;invito.index=i;all.forEach((e,k)=>e.classList.toggle('selected',k===i))}
  const go=way=>mark(vicino(all,invito.index,way)),choose=()=>{
    const v=drives[invito.index],b=all[invito.index]
    if(v){invito.pick(v);return}
    invito.wish=b.dataset.wish
    for(const e of all)e.classList.toggle('asked',e===b)
    const t=b.querySelector('small');if(t)t.textContent='Opens in a moment'
  }
  // Who comes back finds the last one marked and the next one chosen.
  const was=driven().at(-1)
  if(was){mark(drives.indexOf(nextDrive(was)));list()[drives.findIndex(v=>v.id===was)]?.classList.add('iv-last')}
  // (a page that opens under a resting mouse says "over" too: only a hand that moves chooses)
  const ruhe=riposo()
  const over=e=>{const b=e.target.closest?.('.iv-card,.iv-rest button');if(b&&up()&&e.pointerType!=='touch'&&!ruhe(e))mark(all.indexOf(b))}
  load.addEventListener('pointerover',over);load.addEventListener('pointermove',over,{passive:true})
  load.addEventListener('focusin',e=>{const b=e.target.closest?.('.iv-card,.iv-rest button');if(b&&up())mark(all.indexOf(b))})
  load.addEventListener('pointerdown',e=>{const b=e.target.closest?.('.iv-card,.iv-rest button');if(b&&up())mark(all.indexOf(b))})
  // (the second click of two belongs to the first, which may have ended the opening film)
  load.addEventListener('click',e=>{const b=e.target.closest?.('.iv-card,.iv-rest button');if(b&&up()&&!(e.detail>1)){mark(all.indexOf(b));choose()}})
  addEventListener('keydown',e=>{
    if(!up()||e.ctrlKey||e.altKey||e.metaKey)return
    const way={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down'}[e.code]
    if(way){e.preventDefault();go(way)}
    else if((e.code==='Enter'||e.code==='NumpadEnter'||e.code==='Space')&&!e.repeat){e.preventDefault();choose()}
  })
  // A click that came before this file was here: index.html has kept it.
  const early=globalThis.__scelta;globalThis.__scelta=0
  if(early&&up()){mark(all.indexOf(early));choose()}
  // The game reads the pad itself as soon as it runs (input.js).
  let held='x'
  const pad=()=>{
    if(!up())return
    let p=null;try{p=presa.look(navigator.getGamepads?.()??[])}catch{return}
    if(p){
      const b=i=>p.force[i]>.5,[x,y]=p.wheel?[0,0]:p.axes,now=b(0)?'a':b(14)||x<-.55?'left':b(15)||x>.55?'right':b(12)||y<-.55?'up':b(13)||y>.55?'down':''
      if(now!==held){if(held!=='x'){if(now==='a')choose();else if(now)go(now)}held=now}
    }
    setTimeout(pad,p?16:250)
  }
  pad()
  // (after the opening film: a button that is down already belongs to the film, and a mouse that only rests chooses nothing)
  invito.desta=()=>{held='x';ruhe.again();pad()}
  // The large pictures of the small cards, once the two big ones are there: they open sharp.
  // (a phone: two of them are enough, and the others come when they are asked for. Each is eight megabytes of its memory, the largest ones fifteen, while a road is being built)
  const wide=!hand()&&Math.max(innerWidth,1.6*innerHeight)*(devicePixelRatio||1)>2150
  const sharp=async()=>{
    if(hand())return
    for(const e of list()){
      const v=driveOf(e.dataset.drive),i=e.querySelector('.iv-l'),src=wide?pictureOf(v).replace('.webp','-w.webp'):pictureOf(v),n=new Image()
      if(i.getAttribute('src')===src)continue
      n.src=src
      try{await n.decode();best[v.id]=src;i.src=src}catch{}
    }
  }
  const big=list().filter(e=>e.classList.contains('iv-big')).map(e=>e.querySelector('.iv-l'))
  Promise.all(big.map(i=>i.complete?0:new Promise(r=>{i.addEventListener('load',r,{once:true});i.addEventListener('error',r,{once:true})}))).then(()=>setTimeout(sharp,300))
}
