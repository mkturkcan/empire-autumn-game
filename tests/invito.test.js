// The featured drives: every card is a real road, a place on it, a car that exists; the page itself shows the same cards as the module; the address
// starts the right one and nothing invalid breaks it; whatever the player has chosen for himself stays as it is.
globalThis.__route='ny23a'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {existsSync,statSync} from 'node:fs'
import {parseHTML} from 'linkedom'

const html=await readFile(new URL('../index.html',import.meta.url),'utf8')
const {window,document}=parseHTML(html)
const saved=new Map(),empty=()=>{}
class Pen{constructor(){return new Proxy(this,{get:(t,k)=>k==='measureText'?s=>({width:7*String(s).length}):k==='createLinearGradient'?()=>({addColorStop:empty}):k in t?t[k]:empty,set:(t,k,v)=>(t[k]=v,true)})}}
Object.assign(globalThis,{
  window,document,devicePixelRatio:1,location:{search:'?route=ny23a',hash:'',href:'http://localhost/?route=ny23a'},history:{replaceState:empty},Path2D:Pen,matchMedia:()=>({matches:false}),
  localStorage:{setItem:(k,v)=>saved.set(k,String(v)),getItem:k=>saved.get(k)??null,removeItem:k=>saved.delete(k)},
  addEventListener:empty,requestAnimationFrame:f=>setTimeout(f),getComputedStyle:()=>({gridTemplateColumns:'1px 1px 1px'})
})
window.HTMLElement.prototype.scrollIntoView=empty
window.HTMLCanvasElement.prototype.getContext=()=>new Pen()
globalThis.fetch=async p=>new Response(await readFile(new URL('../public/'+p,import.meta.url)))
const {TextureLoader,Texture}=await import('three')
TextureLoader.prototype.loadAsync=async()=>new Texture()
const {drives,cards,others,driveOf,nextDrive,driven,drove,vicino,hourOf}=await import('../src/invito.js')
const {Strada}=await import('../src/main.js')
const {LightRig}=await import('../src/light.js'),{Glance}=await import('../src/glance.js')
const {Renderer}=await import('../src/renderer.js'),{WorkTimer}=await import('../src/driving-resolution.js')
const {ospita,congeda,proprie,parti}=await import('../src/ospite.js')
const {lineup}=await import('../src/motor.js'),{builds}=await import('../src/officina.js'),{weatherNames}=await import('../src/climate.js'),{roadCards}=await import('../src/road-cards.js')

function app(){
  saved.clear()
  const a=new Strada(),u={...new LightRig({}).u,courseLine:{value:{set:empty}}}
  a.worn=[]
  const game={canvas:{clientWidth:1920,clientHeight:1080},rig:new LightRig({}),look:new Glance(),data:{},cockpit:{repair:empty},
    resize:empty,crashes:{reset:empty,impact:empty},trails:{reset:empty},leaves:{reset:empty},nature:{density:1},draw:empty,refine:empty,
    setFidelity:Renderer.prototype.setFidelity,u,sunCache:{},landscape:{configure:empty},cubeTarget:{setSize:empty},
    async changeCar(id){this.id=id},car:{setPaint:empty,setDesign:empty}}
  a.ready=true;a.game=game;a.workTimer=new WorkTimer({getExtension:()=>null})
  a.applyDesign=()=>a.worn.push(a.ospite?.order??'own') // (no car is painted here)
  a.applyPrefs();a.hud.root.hidden=false;a.menu.close()
  return a
}
const kept=()=>JSON.parse(saved.get('empire-autumn-1'))

test('Every card is a real road, a place on it, a real car and its own pictures',async()=>{
  assert.deepEqual(drives.slice(0,2).map(v=>weatherNames[v.weather]),['Snow','Rain'])
  for(const key of ['id','road','car','order'])assert.equal(new Set(drives.map(v=>v[key])).size,drives.length,'each its own '+key)
  for(const v of drives){
    const c=roadCards.find(c=>c.id===v.road),j=JSON.parse(await readFile(new URL('../public/real/'+v.road+'.json',import.meta.url),'utf8'))
    assert(c&&v.title.split(' ').every(w=>c.title.includes(w)),v.title)
    // Room for more than a kilometre and a half of road, and the picture was taken on it.
    assert(v.d>=0&&v.d<c.length-1500&&v.shot>=v.d&&v.shot<c.length,v.id)
    const near=[...j.features.map(f=>[f.name,f.d,f.d]),...j.sections.map((s,i)=>[s.name,s.start,j.sections[i+1]?.start??c.length]),...c.sprints.flatMap(s=>[[s.from,s.start,s.start],[s.to,s.finish,s.finish]])].filter(([n,a,b])=>n===v.place&&b>v.d-900&&a<v.shot+900)
    assert(near.length||j.lakes?.some(l=>l.name===v.place),v.place+' beside '+v.road+' at '+v.d)
    assert.equal(lineup[v.car].name,v.model);assert.equal(builds.find(b=>b.name===v.order)?.car,v.car,v.order)
    assert.match(hourOf(v),/^\d+:\d\d [AP]M$/)
    for(const [k,most] of [['',255],['-s',70],['-w',560]]){const f=new URL('../public/invito/'+v.id+k+'.webp',import.meta.url);assert(existsSync(f)&&statSync(f).size<most*1024,v.id+k)}
  }
  // One leads to the next, all the way round.
  let v=drives[0];const seen=[];for(let i=0;i<drives.length;i++){seen.push(v.id);v=nextDrive(v.id)}
  assert.equal(v,drives[0]);assert.equal(new Set(seen).size,drives.length);assert.equal(driveOf('nowhere'),null)
})
test('The page shows the same cards before any module is there',()=>{
  assert(html.includes('<div class="iv">'+cards()+'</div>')&&html.includes('<nav class="iv-rest" aria-label="More">'+others()+'</nav>'),'index.html is older than src/invito.js: node tools/invito.mjs')
  for(const v of drives)assert(html.includes(v.id+":'"+v.road+"'"),v.id)
})
// The script in the page, with an address and a memory of its own.
const script=html.match(/<script>\n(\/\* The picture and the name of the road[\s\S]*?)<\/script>/)[1]
function open(search,store={},webdriver=false){
  const {document}=parseHTML(html),put=[],location={search,hash:''}
  class Image{decode(){return Promise.resolve()}}
  Function('location','document','window','localStorage','history','navigator','Image',script)(location,document,{},{getItem:k=>store[k]??null},{replaceState:(a,b,u)=>put.push(u)},{webdriver},Image)
  const load=document.getElementById('load')
  return {state:load.className,first:!!load.dataset.first,url:put.at(-1)??search,on:load.querySelector('.iv-card.on')?.dataset.drive??null,name:load.querySelector('.routeName').textContent}
}
test('The address starts the right drive and nothing invalid breaks the page',()=>{
  // Nobody has been here: the road of the first card loads behind the cards.
  assert.deepEqual(open(''),{state:'front',first:true,url:'?route=whiteface',on:null,name:'Whiteface Memorial Highway'})
  // Somebody who has driven one: his own last road, or the one he asks for.
  assert.equal(open('',{'empire-autumn-invito':'neve','empire-autumn-road':'ny86'}).url,'?route=ny86')
  assert.equal(open('',{'empire-autumn-invito':'neve'}).name,'Kaaterskill Clove')
  assert.deepEqual(open('?route=ny9n',{'empire-autumn-invito':'neve'}),{state:'front',first:false,url:'?route=ny9n',on:null,name:'Lake Shore Drive'})
  // A card of another road: its picture at once.
  for(const v of drives)assert.deepEqual(open('?lite=1&route='+v.road+'&drive='+v.id),{state:'front still open',first:false,url:'?lite=1&route='+v.road+'&drive='+v.id,on:v.id,name:v.name})
  for(const bad of ['?route=ny73&drive=neve','?drive=neve','?route=whiteface&drive=nowhere','?route=whiteface&drive=__proto__','?drive=']){const r=open(bad);assert.equal(r.state,'front',bad);assert.equal(r.on,null,bad)}
  assert.equal(open('?route=nowhere').state,'')
  // Tools and invitations go straight on.
  for(const tool of ['?test=1','?diagnostics=1','?route=ny73&play=race'])assert.equal(open(tool).state,'',tool)
  assert.equal(open('?route=ny73',{},true).state,'');assert.equal(open('?route=ny73&title=1',{},true).state,'front')
})
test('A featured drive leaves car, weather, light and saved place of the player alone',async()=>{
  const a=app(),v=driveOf('dopo'),s=a.state
  await a.select(1);a.prefs.weather=4;a.prefs.sky=2;a.applyPrefs();a.save()
  saved.set('empire-autumn-road-bookmark@ny23a','2600');a.journey.saved=2600
  const before=saved.get('empire-autumn-1')
  await parti(a,v)
  assert(!a.menu.page&&s.autopilot&&s.vel>10&&Math.abs(s.d-v.d)<1);assert.equal(s.carId,v.car);assert.equal(a.game.rig.weather,v.weather)
  // (what is written meanwhile is the player's own)
  a.prefs.fps=true;a.save();assert.deepEqual({...kept(),fps:false},{...JSON.parse(before),fps:false})
  s.started=true;s.d+=900;a.journey.checkpoint(s,true);assert.equal(saved.get('empire-autumn-road-bookmark@ny23a'),'2600')
  // The pause offers the next one, the title and the start again.
  a.menu.show('pause')
  const has=n=>a.menu.items.some(b=>b.dataset.action===n)
  assert(has('drive-'+nextDrive(v.id).id)&&has('title'));assert.doesNotMatch(a.menu.root.innerHTML,/undefined|NaN|null|\[object/)
  a.menu.close()
  // At the end of the road too, as the first thing.
  s.finished=true;a.menu.show('finish');assert.equal(a.menu.items[0].dataset.action,'drive-'+nextDrive(v.id).id);a.menu.close()
  // Then his own again.
  await congeda(a)
  assert.deepEqual([a.prefs.car,s.carId,a.prefs.weather,a.prefs.sky,a.game.rig.weather],[1,1,4,2,4]);assert.deepEqual({...kept(),fps:false},{...JSON.parse(before),fps:false})
  // Anything else that begins sends the guest away as well.
  ospita(a,v);a.restart(0,'drive');await new Promise(r=>setTimeout(r));assert(!a.ospite&&a.prefs.car===1&&a.prefs.weather===4)
  assert.equal(proprie(a),a.prefs)
})
test('Under cruise control a featured drive keeps its own pace and overtakes nobody',async()=>{
  const {cruiseControls}=await import('../src/traffic.js'),a=app(),s=a.state,v=driveOf('dopo')
  await parti(a,v);assert.equal(s.calm,v.pace);assert(drives.every(v=>v.pace>17&&v.pace<25))
  // A slow car ahead on a free road.
  const slow={active:true,sign:1,d:s.d+30,l:1.9,speed:11,wrecked:false},drive=calm=>{Object.assign(s,{calm,vel:27,time:s.time+1,passing:null,traffic:[slow],nearby:[slow]});cruiseControls(s,1/60);return s.cruiseTarget}
  const kept=drive(v.pace);assert.equal(s.passing,null);assert(kept<v.pace)
  slow.d=s.d+400;assert(drive(v.pace)<=v.pace)
  // One that stands across the lane is still driven round, and the player's own drives know nothing of all this.
  Object.assign(slow,{d:s.d+30,speed:0,wrecked:true});drive(v.pace);assert.equal(s.passing,slow)
  s.traffic=[];s.nearby=[];await congeda(a);assert.equal(s.calm,0)
})
test('The cards are the first thing on the title page and lead to the tiles below',()=>{
  const a=app()
  a.sigla.begin();a.menu.show('title')
  assert.deepEqual(a.menu.items.slice(0,4).map(b=>b.dataset.action),drives.map(v=>'drive-'+v.id))
  for(const n of ['roads','garage','settings','controls','driveNow','events'])assert(a.menu.items.some(b=>b.dataset.action===n),n)
  assert(a.menu.items[0].classList.contains('selected'));assert(!a.menu.root.querySelector('.iv-last'))
  // The one driven last is marked, whatever came before.
  for(const id of ['neve','pioggia','neve'])drove(driveOf(id))
  assert.deepEqual(driven(),['pioggia','neve']);a.menu.show('title');assert.deepEqual([...a.menu.root.querySelectorAll('.iv-last')].map(e=>e.dataset.drive),['neve'])
  // By what the eye sees: two large above two small and a tile.
  const at=(left,top,width,height)=>({getBoundingClientRect:()=>({left,top,width,height,right:left+width,bottom:top+height})})
  const list=[at(60,500,560,240),at(940,500,480,240),at(90,900,300,90),at(510,900,300,90),at(1000,830,300,80),at(1400,830,300,80),at(1000,920,300,80)]
  assert.equal(vicino(list,0,'right'),1);assert.equal(vicino(list,1,'left'),0);assert.equal(vicino(list,0,'down'),2);assert.equal(vicino(list,2,'up'),0)
  assert.equal(vicino(list,2,'right'),3);assert.equal(vicino(list,1,'down'),4);assert.equal(vicino(list,4,'down'),6);assert.equal(vicino(list,4,'right'),5);assert.equal(vicino(list,0,'left'),null)
})
