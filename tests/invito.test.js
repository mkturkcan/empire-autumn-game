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
const {drives,cards,others,driveOf,nextDrive,driven,drove,vicino,hourOf,riposo}=await import('../src/invito.js')
const {Strada}=await import('../src/main.js')
const {LightRig}=await import('../src/light.js'),{Glance}=await import('../src/glance.js')
const {Renderer}=await import('../src/renderer.js'),{WorkTimer}=await import('../src/driving-resolution.js')
const {ospita,congeda,proprie,parti}=await import('../src/ospite.js')
const {lineup,rimessa}=await import('../src/motor.js'),{builds}=await import('../src/officina.js'),{weatherNames}=await import('../src/climate.js'),{roadCards}=await import('../src/road-cards.js')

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
    assert.equal(lineup[v.car].name,v.model);assert(rimessa.includes(v.car),v.model+' does not stand in the garage')
    // (the trooper drives in his own paint)
    if(v.order||!lineup[v.car].not?.includes('design'))assert.equal(builds.find(b=>b.name===v.order)?.car,v.car,v.order)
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
  // A road picked on the page of all roads: its own picture and name, not the cards; and it is remembered.
  const own=open('?route=ny86&own=1',{'empire-autumn-invito':'neve'});assert(!/front/.test(own.state)&&!own.first&&own.on===null,own.state);assert.equal(own.name,'Wilmington Notch')
  assert.match(open('?route=ny86').state,/front/)
  // Tools and invitations go straight on.
  for(const tool of ['?test=1','?diagnostics=1','?route=ny73&play=race'])assert.equal(open(tool).state,'',tool)
  assert.equal(open('?route=ny73',{},true).state,'');assert.equal(open('?route=ny73&title=1',{},true).state,'front')
})
test('A click before any module is there marks the card at once and is kept for it',()=>{
  const page=parseHTML(html),win={},load=page.document.getElementById('load'),click=e=>e.dispatchEvent(new page.window.Event('click',{bubbles:true}))
  class Image{decode(){return Promise.resolve()}}
  Function('location','document','window','localStorage','history','navigator','Image',script)({search:'',hash:''},page.document,win,{getItem:()=>null},{replaceState:empty},{webdriver:false},Image)
  const card=id=>load.querySelector('.iv-card[data-drive='+id+']'),marked=()=>[...load.querySelectorAll('.selected')].map(e=>e.dataset.drive)
  assert.deepEqual(marked(),['neve'])
  click(card('pioggia').querySelector('.iv-text'));assert.equal(win.__scelta,card('pioggia'));assert.deepEqual(marked(),['pioggia'])
  win.__scelta=0;click(card('oro'));assert.equal(win.__scelta,0,'from here on src/invito.js listens');assert.deepEqual(marked(),['pioggia'])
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
test('The letters of the titles come with the first bytes of the page, and they are the ones that carattere.js draws',async()=>{
  const {inflateSync}=await import('node:zlib'),{cuts}=await import('../tools/lettere.mjs'),html=await readFile(new URL('../index.html',import.meta.url),'utf8')
  const kept=[...html.matchAll(/@font-face\{font-family:(\w+);font-weight:([\d ]+);font-display:block;src:url\(data:font\/woff;base64,([^)]+)\)\}/g)]
  assert.deepEqual(kept.map(m=>m[1]+' '+m[2]),cuts.map(c=>c[0]+' '+c[1]))
  kept.forEach(([,name,,data],i)=>{
    const w=Buffer.from(data,'base64'),t=Buffer.from(cuts[i][2]()),n=w.readUInt16BE(12);assert.equal(w.toString('latin1',0,4),'wOFF');assert.equal(w.readUInt32BE(8),w.length);assert.equal(n,t.readUInt16BE(4))
    for(let k=0;k<n;k++){
      const [at,packed,full]=[4,8,12].map(o=>w.readUInt32BE(44+20*k+o)),b=w.subarray(at,at+packed),from=t.readUInt32BE(12+16*k+8)
      // (another version of the packer may write other bytes: what comes out counts. After a change of the letters: node tools/invito.mjs)
      assert(Buffer.compare(packed<full?inflateSync(b):b,t.subarray(from,from+full))===0,name+': index.html has older letters, run node tools/invito.mjs')
    }
  })
})
test('After a drive the next one stands ready on the title page, and a resting mouse does not choose another',()=>{
  const a=app();a.menu.show('pause')
  for(const id of ['neve','pioggia'])drove(driveOf(id))
  a.menu.act('title');assert.equal(a.menu.page,'title');assert.equal(a.menu.items[a.menu.index].dataset.drive,nextDrive('pioggia').id)
  const still=riposo(),e=(x,y)=>({clientX:x,clientY:y})
  assert(still(e(300,400)));assert(still(e(300,400)));assert(still(e(301,401)));assert(!still(e(310,400)));assert(!still(e(300,400)))
  still.again();assert(still(e(300,400)))
})
test('Two cars chosen quickly one after the other: the last one holds, whichever file comes in last',async()=>{
  const a=app(),way=new Map();a.game.model=id=>new Promise(r=>way.set(id,r))
  const first=a.select(3),last=a.select(4)
  way.get(4)();await last;assert.equal(a.state.carId,4)
  way.get(3)();await first;assert.deepEqual([a.state.carId,a.game.id,a.prefs.car],[4,4,4])
})
test('Under the opening film the first card stands open and nothing reaches the page; the curtain gives it back',async()=>{
  const load=document.getElementById('load'),was=[load.className,load.hidden],keys=[],hear=globalThis.addEventListener
  load.hidden=false;load.className='front'
  Object.assign(globalThis,{innerWidth:1920,innerHeight:1080,Image:class{decode(){return Promise.resolve()}},addEventListener:(t,f)=>{if(t==='keydown')keys.push(f)}})
  const {invito}=await import('../src/invito.js?film');globalThis.addEventListener=hear
  const card=id=>load.querySelector('.iv-card[data-drive='+id+']'),click=id=>card(id).dispatchEvent(new window.Event('click',{bubbles:true})),has=(...c)=>c.every(n=>load.classList.contains(n))
  const enter=()=>{let took=false;keys[0]({code:'Enter',preventDefault:()=>{took=true}});return took}
  try{
    assert.equal(await invito.preludio(),card('neve').querySelector('.iv-l'));assert(invito.sleeps&&has('still','quiet','open')&&card('neve').classList.contains('on'))
    assert.equal(await invito.preludio(),null,'one film at a time')
    let world=false;invito.wakes.then(()=>{world=true})
    click('dopo');assert(!enter()&&!invito.chosen&&!invito.leaving);await new Promise(r=>setTimeout(r,20));assert(!world,'the world waits behind the film')
    const curtain=invito.sipario();assert(!invito.sleeps&&!has('open')&&!has('quiet')&&!has('still'))
    // Whoever is quick does not have to wait for the curtain.
    click('dopo');assert.equal(invito.chosen?.id,'dopo');assert(has('open')&&card('dopo').classList.contains('on')&&!card('neve').classList.contains('on'))
    await curtain;assert(world&&has('open')&&card('dopo').classList.contains('on'))
    await invito.sipario();assert.equal(await invito.preludio(),null,'somebody has picked a drive: no film any more')
  }finally{[load.className,load.hidden]=was;for(const e of load.querySelectorAll('.on'))e.classList.remove('on')}
})
test('No car without a body or a drawing, and none that is still being built, can be picked, ordered, met on the road or in a race, or stands in an event',async()=>{
  const [{profili},{models,trafficVariant},{OfficinaPagina},{parata,kinds},race,O]=await Promise.all(['profili','fleet','officina-pagina','parata','race','officina'].map(n=>import('../src/'+n+'.js')))
  const body=n=>existsSync(new URL('../public/models/'+n+'.car',import.meta.url)),later=lineup.map((_,i)=>i).filter(i=>!rimessa.includes(i)),stock=lineup.map((_,i)=>O.stock(i))
  for(const i of rimessa)assert(profili[i]?.w&&body(models[i].file)&&body(models[i].file+'-lite')&&lineup[i].name&&kinds.some(k=>k[0]===lineup[i].kind),lineup[i].name+' is not finished, but stands in the garage')
  // Picked: the page Cars shows the finished ones and nobody else, and no other way leads to the rest.
  const a=app(),html=parata(rimessa,0,stock);a.restart(0,'drive')
  assert.equal([...html.matchAll(/class="parCar/g)].length,rimessa.length)
  for(const i of [...later,lineup.length,-1]){await a.select(i);assert.equal(a.state.carId,a.prefs.car);assert(rimessa.includes(a.state.carId),'car '+i);assert(!html.includes('"car-'+i+'"'))}
  // Ordered: ready-made, by a code, from the kept ones.
  for(const b of builds)assert(rimessa.includes(b.car),b.name)
  const seen=[],bench=Object.assign(Object.create(OfficinaPagina.prototype),{app:a,order:stock[0],tab:7,build(){},swap(i){seen.push(i)}})
  a.officina={orders:stock,owned:new Set(),saved:lineup.map((c,i)=>({name:c.name,car:i,order:stock[i]})),save(){}}
  const kept=bench.orders()
  for(let i=0;i<lineup.length;i++){const has=rimessa.includes(i);bench.load(O.encodeOrder(stock[i],i));assert.equal(bench.said==='',has);bench.act('saved-'+i);assert.equal(seen.splice(0).length,has?2:0,lineup[i].name);assert.equal(kept.includes('"saved-'+i+'"'),has)}
  // Met: on the grid in every weather and strength, and on the road.
  for(const white of [true,false])for(const modern of [false,true])for(const r of race.gridIn(white,modern))assert(rimessa.includes(r.carId),r.name)
  const met=new Set();for(let k=0;k<6000;k++)met.add(trafficVariant(k/6000,k*31,k%2?1:-1))
  for(let d=0;d<9000;d+=150){a.state.reset(d,'drive');for(const t of a.state.traffic)met.add(t.variant)}
  for(const v of met)assert((v>=lineup.length||rimessa.includes(v))&&body(models[v].file+'-lite'),models[v].name)
  // Named: in an event, or as the next thing to do.
  const told=JSON.stringify([a.events(),a.next?.()]);for(const i of later)assert(!told.includes(lineup[i].name),lineup[i].name)
})
test('The words over the cars and the car that stands there: together from the click on, with a slow file, two quick choices, Undo and a resting mouse',async()=>{
  const {OfficinaPagina}=await import('../src/officina-pagina.js'),a=app(),root=document.createElement('div'),gates={},wait=()=>new Promise(r=>setTimeout(r,2))
  document.body.append(root);a.restart(0,'drive');a.game.model=i=>new Promise(r=>gates[i]=r);a.game.lieve=()=>null
  const b=Object.assign(new OfficinaPagina(a),{stage(){},room(){},go(){},wear(){},line(){},keep(){}}),name=()=>root.querySelector('.offName h1').textContent,power=()=>root.querySelector('.parFacts b').textContent
  const say=i=>assert.deepEqual([name(),power().replace(/\D/g,'')],[lineup[i].name,String(lineup[i].power)],'the words say '+name()+' instead of '+lineup[i].name)
  const mouse=(type,i,x,y=0)=>root.querySelector(i==null?'.offPanel':'.parCar[data-action="car-'+i+'"]').dispatchEvent(Object.assign(new window.Event(type,{bubbles:true}),{pointerType:'mouse',clientX:x,clientY:y}))
  const click=i=>{const e=new window.Event('click',{bubbles:true});e.detail=1;root.querySelector('.parCar[data-action="car-'+i+'"]').dispatchEvent(e)}
  b.open(root,{back(){}});say(a.state.carId)
  const [p,q,r]=rimessa.filter(i=>i!==a.state.carId).slice(-3)
  // The hand comes over a car: its words. A click: they stay, before the file is there, also when the hand goes away again.
  mouse('pointerover',p,10);mouse('pointermove',p,20);say(p)
  click(p);await wait();say(p);assert.notEqual(a.state.carId,p)
  mouse('pointermove',p,30);mouse('pointerover',null,400);mouse('pointermove',null,420);say(p)
  gates[p]();await wait();assert.equal(a.state.carId,p);say(p)
  // Two quick ones: the last one counts at once, and the first file changes nothing any more.
  click(q);await wait();click(r);await wait();say(r);gates[q]();await wait();assert.equal(a.state.carId,p);say(r);gates[r]();await wait();assert.equal(a.state.carId,r);say(r)
  // Undo, with the mouse still on the last one.
  b.act('undo');await wait();say(p);gates[p]();await wait();assert.equal(a.state.carId,p);mouse('pointerover',r,50);say(p)
  mouse('pointermove',r,51);say(p);mouse('pointermove',r,60);say(r);mouse('pointerover',null,300);say(p)
  // From outside, without a hand (code, ready-made): the same.
  b.act('car-'+q);await wait();say(q);gates[q]();await wait();assert.equal(a.state.carId,q);say(q)
  // A file that cannot be fetched: the car that stands there keeps its words.
  a.game.model=()=>Promise.reject(Error('offline'));const warn=console.warn;console.warn=empty;click(r);await wait();await wait();console.warn=warn;assert.equal(a.state.carId,q);say(q)
  globalThis.removeEventListener??=empty;b.close(true);root.remove()
})
test('"Watch the intro" stands on the title page exactly when the film is there; behind the film nothing is drawn, and its last key does nothing else',async()=>{
  const {film}=await import('../src/invito.js'),{files,nomi}=await import('../src/prologo.js'),there=[...Object.values(files),nomi].every(v=>existsSync(new URL('../public/'+v.src,import.meta.url)))
  assert.equal(film,there,there?'the film is in public/intro/: set film in src/invito.js to true':'src/invito.js offers a film that is not in public/intro/')
  const a=app();a.restart(0,'drive');a.menu.show('title')
  const links=[...document.querySelectorAll('#overlay .links button')].map(b=>b.dataset.action);assert.deepEqual(links,film?['prologo','credits']:['credits'])
  // (the guard in the frame loop: main.js)
  // (each picture asks for the next one: here nobody answers, or this file would never end)
  const t=a.state.time,ask=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=()=>0
  try{a.menu.close();a.prologo=true;a.last=a.lastDraw=1000;for(let k=1;k<9;k++)a.frame(1000+16*k);assert.equal(a.state.time,t);a.prologo=false}finally{globalThis.requestAnimationFrame=ask}
})
test('The scenery the next click needs is made while the page stands: the featured drive, then the race; after that drive the race first; the garage from the results',async()=>{
  const {routeName,sprints}=await import('../src/route.js'),a=app(),m=a.menu,here=drives.find(v=>v.road===routeName),race=()=>m.startOf(a.next())
  try{
    saved.delete('empire-autumn-invito')
    m.show('title');const l=m.leads();assert(race()>=0);if(here){assert.equal(l[0],here.d);assert.equal(l[1],race());drove(here);m.show('title');assert.deepEqual(m.leads().slice(0,2),[race(),here.d])}else assert.equal(l[0],race())
    a.startCourse(0,'race');a.state.finished=true;a.result={next:{id:'race',course:1,title:'Race'}};m.Bench=Object.assign(class{},{place:1234});m.show('finish');assert.deepEqual(m.leads().slice(0,2),[sprints[1].start,1234])
  }finally{m.Bench=undefined;saved.delete('empire-autumn-invito')}
})
