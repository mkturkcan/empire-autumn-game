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

const {abs}=Math
const skies=['journey','afternoon','sunset'],words=['','After rain','Rain','','Snow','Storm']
// d: where the drive begins. shot: where its picture was taken, a little farther along. pace: m/s under cruise control, 45 to 50 mph.
// sky, weather, car: as in the settings (itinerary.js, climate.js, motor.js); order: the ready-made car of the garage (officina.js).
export const drives=[
  {id:'neve',name:'Snow',road:'whiteface',title:'Whiteface Memorial Highway',place:'Whiteface Mountain',d:5300,shot:7050,pace:20,sky:1,weather:4,car:5,model:'Summit GTS',order:'First Chair'},
  {id:'pioggia',name:'Rain',road:'ny73',title:'Cascade Lakes',place:'Upper Cascade Lake',d:4400,shot:5100,pace:22.5,sky:1,weather:2,car:0,model:'Corsa 6S',order:'Clove Runner'},
  {id:'oro',name:'First light',road:'ny218',title:'Storm King Highway',place:'Pitching Point',d:4480,shot:4520,pace:22,sky:2,weather:3,car:2,model:'Strale 82',order:'Special Stage 82'},
  {id:'dopo',name:'After the rain',road:'ny23a',title:'Kaaterskill Clove',place:'Bastion Falls',d:5560,shot:6010,pace:21,sky:1,weather:1,car:3,model:'Stallion GT',order:'Concord'}
]
export const driveOf=id=>drives.find(v=>v.id===id)??null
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
    '<span class="iv-win"><span class="iv-pic"><span class="iv-move"><img class="iv-s" alt="" src="'+pictureOf(v,true)+'"'+(big?' fetchpriority="high"':'')+'>'+
      (big?'<img class="iv-l'+(ready?' on':'')+'" alt="" src="'+(ready&&best[v.id]||pictureOf(v))+'" onload="this.classList.add(\'on\')">':'<img class="iv-l" alt="" onload="this.classList.add(\'on\')">')+'</span></span>'+
      (v.weather===4||v.weather===2?'<span class="iv-fall '+(v.weather===4?'iv-snow':'iv-rain')+'"><i></i><i></i></span>':'')+'</span>'+
    '<span class="iv-text"><b class="iv-name">'+v.name+'</b><span class="iv-where"><em>'+shieldOf(v)+'</em>'+v.title+'</span><span class="iv-look">'+(big?v.place+' &nbsp;·&nbsp; ':'')+hourOf(v)+' &nbsp;·&nbsp; '+v.model+'</span></span>'+(big?'<span class="iv-go">Drive</span>':'')+'</button>'
}).join('')+'<span class="iv-floor"></span>'
// Beside them while the game is loading: the way to everything else, in the words of the title page (pagine.js).
export const rest=[['roads','Roads',roadCards.length+' real roads'],['garage','Garage','Your cars'],['settings','Settings','Graphics'],['controls','Controls','Keys']]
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
const WIDE=620 // ms the card takes to become the screen (index.html, .iv-win)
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
    const cardOf=e=>e.dataset.drive===v.id
    load.hidden=false
    own.style.cssText=phase()
    load.className='front'+(fade||still()?' still':'')+(fade?' rise':'')+(here?' here':'')
    for(const e of list())e.classList.toggle('on',cardOf(e))
    const card=list().find(cardOf),big=card?.querySelector('.iv-l')
    if(big&&!big.getAttribute('src'))big.src=best[v.id]??pictureOf(v)
    const put=(s,t)=>{const e=load.querySelector(s);if(e)e.textContent=t}
    if(here||fade){put('#loadMessage',here?'':'Opening the road');put('.loadNumber','');put('#loadBytes','')}
    put('.av-no',shieldOf(v));put('.routeName',v.name);put('.av-way',v.title+' · '+hourOf(v)+' · '+v.model)
    void own.offsetWidth // (the cards stand where they stood on the title page; from here they move)
    load.classList.add('open')
    // (not an animation of the style sheet: the sheets of the game that arrive meanwhile would start that one again)
    if(!still())load.querySelector('.av-foot')?.animate?.([{opacity:0},{opacity:1}],{duration:380,delay:fade?0:260,fill:'backwards'})
  },
  // A card was picked before the world is ready.
  pick(v){
    if(!v||this.chosen||this.leaving)return
    this.index=drives.indexOf(v)
    this.open(v)
    if(v.road===params.get('route')){this.chosen=v;return}
    this.leaving=v
    setTimeout(()=>this.leave(v),still()?0:WIDE-90)
  },
  // The road of another card is another page; everything else in the address stays.
  leave(v){
    const q=new URLSearchParams(location.search)
    q.set('route',v.road);q.set('drive',v.id);q.delete('play')
    location.search=q.toString()
  },
  // The drive has begun: the address no longer asks for it (a reload is a visit like any other).
  arrived(){
    this.chosen=null
    try{const u=new URL(location.href);if(u.searchParams.has('drive')){u.searchParams.delete('drive');history.replaceState(null,'',u)}}catch{}
  },
  // The picture goes: the road is there.
  lift(){
    if(!load)return
    load.classList.add('done')
    setTimeout(()=>{if(load.classList.contains('done')){load.hidden=true;load.classList.remove('front','open','still','rise','here')}},480)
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
  load.addEventListener('pointerover',e=>{const b=e.target.closest?.('.iv-card,.iv-rest button');if(b&&up()&&e.pointerType!=='touch')mark(all.indexOf(b))})
  load.addEventListener('focusin',e=>{const b=e.target.closest?.('.iv-card,.iv-rest button');if(b&&up())mark(all.indexOf(b))})
  load.addEventListener('pointerdown',e=>{const b=e.target.closest?.('.iv-card,.iv-rest button');if(b&&up())mark(all.indexOf(b))})
  load.addEventListener('click',e=>{const b=e.target.closest?.('.iv-card,.iv-rest button');if(b&&up()){mark(all.indexOf(b));choose()}})
  addEventListener('keydown',e=>{
    if(!up()||e.ctrlKey||e.altKey||e.metaKey)return
    const way={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down'}[e.code]
    if(way){e.preventDefault();go(way)}
    else if((e.code==='Enter'||e.code==='NumpadEnter'||e.code==='Space')&&!e.repeat){e.preventDefault();choose()}
  })
  // The game reads the pad itself as soon as it runs (input.js).
  let held='x'
  const pad=()=>{
    if(!up())return
    const p=[...(navigator.getGamepads?.()??[])].find(p=>p?.connected)
    if(p){
      const b=i=>p.buttons[i]?.pressed,[x=0,y=0]=p.axes,now=b(0)?'a':b(14)||x<-.55?'left':b(15)||x>.55?'right':b(12)||y<-.55?'up':b(13)||y>.55?'down':''
      if(now!==held){if(held!=='x'){if(now==='a')choose();else if(now)go(now)}held=now}
    }
    setTimeout(pad,p?16:400)
  }
  pad()
  // The large pictures of the small cards, once the two big ones are there: they open sharp.
  const wide=Math.max(innerWidth,1.6*innerHeight)*(devicePixelRatio||1)>2150
  const sharp=async()=>{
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
