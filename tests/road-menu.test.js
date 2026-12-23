// The menus, the opening titles and the race rules of a real road. The other
// interface tests run on the fictional one; a process holds one road only.
globalThis.__route='ny23a'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {parseHTML} from 'linkedom'

const {window,document}=parseHTML(await readFile(new URL('../index.html',import.meta.url),'utf8'))
const saved=new Map(),listeners=new Map(),empty=()=>{}
class Pen{constructor(){return new Proxy(this,{get:(t,k)=>k==='measureText'?s=>({width:7*String(s).length}):k==='createLinearGradient'?()=>({addColorStop:empty}):k in t?t[k]:empty,set:(t,k,v)=>(t[k]=v,true)})}}
Object.assign(globalThis,{
  window,document,devicePixelRatio:1,location:{search:'?route=ny23a',hash:''},Path2D:Pen,matchMedia:()=>({matches:false}),
  localStorage:{setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)??null,removeItem:k=>saved.delete(k)},
  addEventListener:(type,fn)=>listeners.set(type,fn),requestAnimationFrame:empty,getComputedStyle:()=>({gridTemplateColumns:'1px 1px 1px'})
})
window.HTMLElement.prototype.scrollIntoView=empty
window.HTMLCanvasElement.prototype.getContext=()=>new Pen()
globalThis.fetch=async p=>new Response(await readFile(new URL('../public/'+p,import.meta.url)))
const {TextureLoader,Texture}=await import('three')
TextureLoader.prototype.loadAsync=async()=>new Texture()
const {Strada}=await import('../src/main.js')
const {LightRig}=await import('../src/light.js'),{Glance}=await import('../src/glance.js')
const {Renderer}=await import('../src/renderer.js'),{WorkTimer}=await import('../src/driving-resolution.js')
const {sprints,LENGTH,PAVE}=await import('../src/route.js'),{Drive,TICK}=await import('../src/drive.js')
const {allRoads,skyNames,bestLook,openings}=await import('../src/itinerary.js')
const {roadWidth,verge}=await import('../src/contact.js'),{railKind}=await import('../src/rails.js')
const {Records}=await import('../src/trial.js')

function app(){
  saved.clear()
  const a=new Strada()
  const u={...new LightRig({}).u,courseLine:{value:{set:empty}}}
  const game={canvas:{clientWidth:1920,clientHeight:1080},rig:new LightRig({}),look:new Glance(),data:{},cockpit:{repair:empty},
    resize:empty,crashes:{reset:empty,impact:empty},trails:{reset:empty},leaves:{reset:empty},nature:{density:1},draw:empty,refine:empty,
    setFidelity:Renderer.prototype.setFidelity,u,sunCache:{},landscape:{configure:empty},cubeTarget:{setSize:empty},
    async changeCar(id){this.id=id},car:{setPaint:empty,setDesign:empty}}
  a.ready=true;a.game=game;a.workTimer=new WorkTimer({getExtension:()=>null})
  a.applyPrefs();a.hud.root.hidden=false;a.menu.close()
  a.state.raceSeed=7 // (or every run drives another race: the luck of the director comes from the clock, duello.js)
  return a
}
// To the finish without a picture, and to the page of results: after a photo finish (src/main.js) that one comes a moment later.
async function drive(a,bot,each){
  const s=a.state,lens=a.game.camera
  a.game.camera=null // (nobody looks: no photo finish, it has its own test)
  while(!s.finished){s.tick(s.countdown>0?{}:bot.controls(s,TICK));a.moviola.tick(s);each?.(s)}
  await soon()
  a.game.camera=lens
}
const soon=async()=>{for(let i=0;i<9;i++)await null}
const page=a=>a.menu.root.textContent.replace(/\s+/g,' ')
const sound=(a,where)=>{
  assert.doesNotMatch(a.menu.root.innerHTML,/undefined|NaN|null|\[object/,where)
  const ids=[...document.querySelectorAll('[id]')].map(e=>e.id)
  assert.equal(ids.length,new Set(ids).size,where)
}

test('The title page names the road that is loaded and its light, and leads everywhere',async()=>{
  const a=app()
  a.menu.fetching=Promise.resolve() // (without the workshop: its page draws the car)
  a.sigla.begin();a.menu.show('title');sound(a,'title')
  const t=page(a)
  assert.match(t,/23A ?Kaaterskill Clove ?7\.2 mi/)
  assert(t.includes(skyNames[bestLook[0]]))
  assert.equal(document.querySelectorAll('.stateMap circle').length,allRoads.length)
  assert.equal(document.querySelectorAll('.stateMap .here').length,1)
  // Five shots of road lie ahead of the start on every road.
  for(const r of allRoads)assert(openings[r.id]>=0&&openings[r.id]<r.length-1400,r.id)
  for(const p of ['routes','roads','garage','settings','controls']){
    await a.menu.act(p);assert.equal(a.menu.page,p);sound(a,p)
    a.menu.key('Escape');assert.equal(a.menu.page,'title')
  }
  a.menu.key('Escape');assert.equal(a.menu.page,'title')
  assert.equal(a.state.traffic.filter(t=>t.active).length,0,'an empty road in the titles')
  a.menu.act('driveNow')
  assert(a.state.traffic.length&&!a.menu.page&&!a.sigla.on&&a.state.d===0&&!a.state.autopilot&&!a.state.started)
})
test('The title page has two sides, the featured drives and the road with its own film, and one button leads across each way',async()=>{
  const {fronte,ownOf}=await import('../src/fronte.js'),a=app(),root=a.menu.root,on=()=>a.menu.items.map(e=>e.getAttribute('data-action')),has=n=>on().includes(n)
  a.menu.fetching=Promise.resolve();a.sigla.begin();a.menu.show('title')
  assert(!fronte.road&&!root.classList.contains('road'));assert(has('drive-neve')&&has('ownRoad')&&!has('featured')&&!has('route')&&!has('set-weather'))
  // Everything on it belongs to one side or to both, and what lies on the other side cannot be reached.
  const reach=()=>{for(const [k,css] of Object.entries(ownOf))for(const e of root.querySelectorAll(css))assert.equal(!!e.inert,(k==='road')!==fronte.road,k+' '+e.className)}
  reach();await a.menu.act('ownRoad');reach()
  assert(fronte.road&&root.classList.contains('road'));assert.equal(on()[0],'driveNow');assert.equal(a.menu.index,0);assert(has('featured')&&has('route')&&has('roads')&&!has('drive-neve')&&!has('ownRoad'))
  assert.match(root.querySelector('.viaRoad').textContent,/Kaaterskill Clove/);assert(a.sigla.on,'the film runs on');sound(a,'road')
  // Light and weather change without the page being made anew: the film shows them.
  const box=root.querySelector('.viaRoad'),word=k=>root.querySelector('.viaRoad [data-action="set-'+k+'"]').textContent
  for(const k of ['weather','sky']){const was=a.prefs[k],said=word(k);await a.menu.act('set-'+k);assert.notEqual(a.prefs[k],was);assert.notEqual(word(k),said);assert.equal(root.querySelector('.viaRoad'),box)}
  // Out of another page one comes back to the side one left; Escape turns back to the cards.
  await a.menu.act('garage');a.menu.key('Escape');assert(a.menu.page==='title'&&root.classList.contains('road'))
  a.menu.key('Escape');await soon();assert(!fronte.road&&!root.classList.contains('road')&&has('drive-neve'));reach()
  // The road that stands already, picked on the page of all roads, shows its side at once.
  await a.menu.act('roads');await a.menu.act('road-ny23a');assert(a.menu.page==='title'&&fronte.road&&a.sigla.on)
  await a.menu.act('featured');assert(!fronte.road)
  // A featured drive waits behind the cards with its own car and weather; on the road's side stand the player's.
  const {ospita}=await import('../src/ospite.js'),{driveOf}=await import('../src/invito.js'),mine=a.prefs.weather
  ospita(a,driveOf('dopo'));a.prefs.weather=driveOf('dopo').weather===mine?mine:driveOf('dopo').weather
  await a.menu.act('ownRoad');assert(!a.ospite&&fronte.road);assert.equal(a.prefs.weather,mine);await a.menu.act('featured')
})
test('The opening drive stays on the road, cuts through black and never leaves its stretch',()=>{
  const a=app(),s=a.state
  a.sigla.begin();a.menu.show('title')
  const from=s.d
  let cuts=0,last=a.sigla.shot,dark=0
  for(let i=0;i<120*60;i++){
    a.sigla.tick(TICK)
    if(i%2===0){a.sigla.step(2*TICK);dark=Math.max(dark,Number(a.menu.root.style.getPropertyValue('--curtain'))||0)}
    if(a.sigla.shot!==last){cuts++;last=a.sigla.shot}
    assert(Number.isFinite(s.d+s.l+s.vel+a.sigla.orbit.azimuth+a.sigla.orbit.radius))
    assert(Math.abs(s.l)+.95<PAVE+.3&&!s.wrecked)
  }
  assert(cuts>=5&&dark>.98);assert(s.d-from>500)
  a.menu.close();assert(!a.sigla.on)
})
test('Six roads stand side by side and the arrow keys walk them',()=>{
  const a=app()
  a.menu.show('title');a.menu.act('roads')
  assert.equal(a.menu.items.length,6)
  for(const c of allRoads)assert(page(a).includes(c.title.replace(/^NY-\S+ /,'')))
  a.menu.key('ArrowRight');assert.equal(a.menu.index,1)
  a.menu.key('ArrowDown');assert.equal(a.menu.index,2)
  a.menu.key('ArrowLeft');a.menu.key('ArrowUp');assert.equal(a.menu.index,0)
})
test('A click on Garage waits for the workshop, and only as long as the player does',async()=>{
  const a=app(),m=a.menu,button=()=>m.root.querySelector('[data-action="garage"]')
  let come
  class Bench{constructor(){this.orbit={bench:true}}open(root){root.innerHTML='<p>workshop</p>';this.el=root.firstChild}close(){this.el=null}}
  const later=()=>{m.Bench=m.bench=null;m.fetching=new Promise(done=>{come=there=>{if(there)m.Bench=Bench;done()}})}
  later();m.show('title')
  const first=m.act('garage');m.act('garage')
  assert.equal(m.page,'title');assert(button().classList.contains('waiting'))
  come(true);await first
  assert.equal(m.page,'garage');assert(m.orbit.bench);assert.match(m.root.textContent,/workshop/)
  // Gone on to another page in the meantime: nothing opens.
  m.workbench=null;later();m.show('title')
  const second=m.act('garage');m.show('settings');come(true);await second
  assert.equal(m.page,'settings')
  // It cannot be fetched: the plain page.
  later();m.show('title')
  const third=m.act('garage');come(false);await third
  assert.equal(m.page,'garage');assert(!m.workbench);sound(a,'plain garage')
})

test('The gamepad stick walks the menus, repeats while held and first has to be let go',()=>{
  const a=app(),pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0}))}
  const old=Object.getOwnPropertyDescriptor(navigator,'getGamepads'),clock=performance.now.bind(performance);let t=1e5
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});performance.now=()=>t
  try{
    const read=(ms=16)=>{t+=ms;a.input.read()}
    pad.axes[1]=.9;read();a.menu.show('title');read();read(900);assert.equal(a.menu.index,0,'still held from the race')
    pad.axes[1]=0;read();pad.axes[1]=.9;read();assert.equal(a.menu.index,1);read(200);assert.equal(a.menu.index,1)
    read(300);read(130);assert.equal(a.menu.index,3)
    pad.axes[1]=0;read();assert.match(page(a),/A ?Select/)
    // The cross counts once per press, then repeats as well.
    pad.buttons[12].value=1;read();assert.equal(a.menu.index,2);read(200);assert.equal(a.menu.index,2);read(300);assert.equal(a.menu.index,1)
  }finally{performance.now=clock;if(old)Object.defineProperty(navigator,'getGamepads',old);else delete navigator.getGamepads}
})
test('Every sprint page and result reads clean, with its best look marked',()=>{
  const a=app()
  for(const c of sprints){
    a.menu.show('title');a.menu.act('routes');sound(a,'routes')
    a.menu.act('course-'+c.index);sound(a,'course '+c.index)
    assert.equal(document.querySelectorAll('.tag').length,2)
    a.menu.act('courseTrial');assert.equal(a.state.course,c.index)
    const s=a.state
    while(s.countdown>0)s.tick({})
    s.tick({throttle:1})
    for(const d of [...s.gates,c.finish]){s.d=d-.4;s.yaw=0;s.vel=40;for(let i=0;i<4;i++)s.tick({throttle:1})}
    assert.equal(a.menu.page,'finish');sound(a,'finish '+c.index)
    // Behind the medal stands what it was given for: against the clock the time that had to be beaten.
    const got=a.result.medal,said=document.querySelector('.medalLabel')?.textContent??''
    assert.equal(got,3);assert.match(said,/^Gold: under \d+:\d\d\.\d$/)
    const [m,sec]=said.split(' ').at(-1).split(':').map(Number);assert(Math.abs(m*60+sec-a.result.targets[0])<.051,said+', gold asks for '+a.result.targets[0])
  }
})
test('After a race the run plays back behind the results, and on its own, without touching the game',async()=>{
  const {racer}=await import('../tools/racer.js')
  const a=app(),drawn=[]
  a.startCourse(1,'race')
  const s=a.state,bot=racer({polite:true}),path=[]
  await drive(a,bot,()=>{
    if(s.started)path.push(s.d)
    // A rival who is through stays as far ahead as he was, up to the line.
    const r=s.race,front=r.order[r.place-2]
    if(s.started&&!s.finished&&front?.finishTime!=null)assert(r.secondsAhead>=s.runTime-front.finishTime-.1)
  })
  assert.equal(a.menu.page,'finish');assert.match(page(a),/Watch replay/);assert.doesNotMatch(page(a),/ left/)
  // In a race the place gives the medal, whatever the time was.
  assert.equal(document.querySelector('.medalLabel')?.textContent??'',['','Gold: first place','Silver: second place','Bronze: third place'][s.race.place]??'')
  assert.equal(a.result.medal,Math.max(0,4-s.race.place))
  const behind=s.race.order.slice(s.race.place)
  behind.forEach((o,i)=>assert(o.finishTime!=null||o.interval>0&&(!i||behind[i-1].finishTime!=null||o.interval>=behind[i-1].interval)))
  const m=a.moviola,end=s.d,before=JSON.stringify([s.d,s.l,s.vel,s.time,s.finished,s.race.place,s.traffic.map(t=>[t.d,t.l,t.finished])])
  // What was written down is what was driven.
  // (the last 80 seconds of it: of a longer race the start is missing)
  const kept=Math.max(0,path.length+2-Math.floor(m.length/TICK))
  assert(Math.abs(m.at(m.length,0).d-end)<.6);assert(kept||m.at(0,0).vel<1);assert(kept<path.length/4)
  for(let i=kept;i<path.length;i+=600)assert(Math.min(...[0,1,2,3].map(k=>Math.abs(m.at(m.length-(path.length-1-i)*TICK+(k-1.5)*TICK,0).d-path[i])))<.4)
  // Past the line everybody rolls on in slow motion, then the film starts by itself.
  a.last=a.lastDraw=0;a.game.draw=(x,time,orbit,still)=>drawn.push({d:x.d,own:x===s,time,orbit:{...orbit},still,near:x.nearby.length,yaw:x.yaw})
  a.game.camera={position:{distanceTo:()=>9}};a.game.car.position={}
  let now=1e4,places=new Set(),posts=0
  for(let i=0;i<60*75;i++){a.frame(now+=1e3/60);places.add(m.place);if(m.on&&m.orbit.post)posts++}
  const film=drawn.filter(x=>!x.own)
  const roll=drawn.slice(0,3.3*60)
  assert(roll.every((x,i)=>!x.own&&!x.still&&x.d>=end-.6&&(!i||x.d>=roll[i-1].d))&&roll.at(-1).d-end>8);assert(film.length>3e3);assert(film.every(x=>!x.still&&Number.isFinite(x.d+x.yaw+x.time+(x.orbit.post?x.orbit.post.d+x.orbit.post.l+x.orbit.post.y:x.orbit.azimuth+x.orbit.radius))))
  assert(Math.max(...film.map(x=>x.near))>=3&&places.size>1&&posts>600)
  // From the lights to the flag, in order; only the loop jumps back.
  assert(film.filter((x,i)=>i&&x.d<film[i-1].d-2).length<=2)
  for(const q of m.list){assert(q.post||q.move);if(q.move)assert(m.hidden(q.move,q.flip,q.from,q.to-q.from)<.16);if(q.post)assert(Math.abs(q.post.l)<PAVE+.5&&q.post.y>.9&&q.post.y<2.7&&q.post.share>.5)}
  assert.equal(JSON.stringify([s.d,s.l,s.vel,s.time,s.finished,s.race.place,s.traffic.map(t=>[t.d,t.l,t.finished])]),before)
  // The engine is heard with it, low behind the results.
  assert(!a.audio.pause&&a.audio.level<.4);assert(a.audio.sonic.packet[0]>600&&Number.isFinite(a.audio.sonic.packet.reduce((x,y)=>x+y)))
  // On its own: C shows it, C cuts to the next camera, Esc leads back.
  a.menu.key('KeyC');assert.equal(a.menu.page,'replay');sound(a,'replay');a.frame(now+=17)
  assert.match(page(a),/(1st|2nd|3rd|4th|5th|6th) of 6 {1,2}· {1,2}\d+ mph {1,2}· {1,2}\d+:\d\d/)
  const shot=m.no;a.menu.key('KeyC');for(let i=0;i<40;i++)a.frame(now+=1e3/60);assert.notEqual(m.no,shot);assert(a.audio.level>.4)
  a.menu.key('Escape');assert.equal(a.menu.page,'finish');a.menu.key('Escape');assert.equal(a.menu.page,'routes')
  a.frame(now+=17);assert(!m.on&&!Number(a.menu.root.style.getPropertyValue('--curtain')))
  assert(a.audio.pause&&a.audio.level===1)
  // Straight from the film into the next race: full volume again.
  a.menu.show('finish');for(let i=0;i<300;i++)a.frame(now+=1e3/60)
  assert(m.on&&a.audio.level<.4)
  a.startCourse(1,'race');a.frame(now+=17);assert(!m.ready&&!m.on&&!a.audio.pause&&a.audio.level===1)
})
test('Title and replay are drawn as film, every cut starts without the old picture, a photograph stands alone',async()=>{
  const {racer}=await import('../tools/racer.js')
  const a=app(),s=a.state,m=a.moviola,seen=[]
  a.game.camera={position:{distanceTo:()=>9}};a.game.car.position={}
  a.game.draw=(x,time,orbit,still)=>{seen.push({at:x===s?'title '+a.sigla.shot:'film '+(m.rest>0?'end':m.no),orbit,still,force:!!a.game.force});a.game.force=false}
  const check=(name,least)=>{
    const cuts=seen.filter((x,i)=>i&&x.at!==seen[i-1].at)
    assert(seen.length>600&&cuts.length>=least,name+' '+cuts.length);assert(seen.every(x=>x.orbit.film===true&&!x.still));assert(cuts.every(x=>x.force),name)
    assert(seen.filter(x=>x.force).length<=cuts.length+3,name);seen.length=0
  }
  let now=1e4
  a.sigla.begin();a.menu.show('title');a.last=a.lastDraw=now
  for(let i=0;i<60*24;i++)a.frame(now+=1e3/60)
  check('title',2)
  a.startCourse(1,'race');await drive(a,racer({polite:true}))
  a.last=a.lastDraw=now;seen.length=0
  for(let i=0;i<60*75;i++)a.frame(now+=1e3/60)
  check('replay',10)
  a.menu.show('photo');a.dirty=true;a.frame(now+=17);assert(seen.length&&seen.every(x=>x.still&&!x.orbit.film))
})
test('On film the car crosses the line at full speed, whichever tick ends the race',async()=>{
  const {racer}=await import('../tools/racer.js')
  for(const half of [0,1]){
    const a=app(),s=a.state,bot=racer({polite:true}),m=a.moviola
    a.startCourse(1,'race');m.half=half
    let v=0
    while(!s.finished){v=s.vel;s.tick(s.countdown>0?{}:bot.controls(s,TICK));m.tick(s)}
    const p=m.at(m.length,0)
    assert(s.vel===0&&v>20&&Math.abs(p.vel-v)<1&&p.rpm>1500&&p.gear>1)
  }
})
test('A time trial plays back as well, alone on the road',async()=>{
  const {racer}=await import('../tools/racer.js')
  const a=app(),s=a.state,bot=racer({polite:true}),m=a.moviola,seen=[]
  a.startCourse(2,'trial')
  while(!s.finished){s.tick(s.countdown>0?{}:bot.controls(s,TICK));m.tick(s)}
  assert.equal(a.menu.page,'finish');assert.match(page(a),/Watch replay/);assert.equal(m.cars.length,1)
  a.last=a.lastDraw=0;a.game.draw=x=>seen.push([x.d,x.rival,x.nearby.length])
  let now=1e4
  a.menu.key('KeyC');assert.equal(a.menu.page,'replay')
  for(let i=0;i<60*70;i++)a.frame(now+=1e3/60)
  assert(seen.length>3e3&&seen.every(([d,rival,near])=>Number.isFinite(d)&&!rival&&!near))
  assert(m.list.some(q=>q.post)&&m.list.some(q=>q.move));assert.doesNotMatch(page(a),/ of 1/);assert.match(page(a),/\d+ mph/)
  a.menu.key('Escape');assert.equal(a.menu.page,'finish')
})
test('The last call, one line about the race, and the last moment before the line once more',async()=>{
  const {racer}=await import('../tools/racer.js'),{racconto}=await import('../src/cronaca.js')
  const a=app(),s=a.state,m=a.moviola,bot=racer({polite:true}),calls=[],gate=a.hud.gate,seen=[]
  a.hud.gate=function(x,...more){calls.push(x);return gate.call(this,x,...more)}
  a.startCourse(1,'race');a.robot=x=>x.countdown>0?{}:bot.controls(x,TICK);a.warp=6
  let now=1e4;a.last=a.lastDraw=now
  for(let i=0;i<60*60&&!s.finished;i++)a.frame(now+=1e3/60)
  await soon()
  assert.equal(a.menu.page,'finish');assert.equal(calls.filter(x=>/^Final/.test(x.label)).length,1)
  const told=racconto(s,a.prefs.imperial);assert(told.length>10);assert(page(a).includes(told),told)
  // From behind the line, by a camera that does not move: slower and slower up to the moment at which he crosses it.
  a.warp=1;a.game.camera={position:{distanceTo:()=>9}};a.game.car.position={}
  a.game.draw=(x,time,orbit,still)=>seen.push({d:x.d,own:x===s,orbit,still})
  m.arrive((s.race.order[s.race.place-2]??s.race.order[s.race.place]).car)
  let n=0;while(!m.stands&&n++<600)a.frame(now+=1e3/60)
  assert(n>50&&n<130,'pictures '+n);assert(seen.every((x,i)=>!x.own&&!x.still&&x.orbit.film&&x.orbit.aim&&x.orbit.post===seen[0].orbit.post&&(!i||x.d>=seen[i-1].d-1e-6)))
  assert(Math.abs(seen.at(-1).d-s.d)<.6);assert(seen[9].d-seen[1].d>2.5*(seen.at(-2).d-seen.at(-10).d))
  assert(seen[0].orbit.post.d>s.d+6&&Math.abs(seen[0].orbit.post.l)<PAVE)
  for(let i=0;i<30;i++)a.frame(now+=1e3/60);assert(m.stands&&Math.abs(seen.at(-1).d-s.d)<.6,'it stands until the results have taken over')
  a.taglio.cala();a.frame(now+=17);assert(!m.close&&!m.stands);for(let i=0;i<20;i++)a.frame(now+=1e3/60);assert(m.on&&!m.orbit.aim,'then the run plays back as ever')
  a.robot=null
})
test('Sprints are timed at two gates; reversing is called out; a reset returns to the lane',()=>{
  const events=[],s=new Drive((type,data)=>events.push([type,data]))
  s.trafficEnabled=false;s.weather=3
  s.reset(0,'race',0)
  assert.equal(s.gates.length,2)
  while(s.countdown>0)s.tick({})
  for(const g of s.gates){s.d=g-.2;s.yaw=0;s.vel=30;s.tick({throttle:1})}
  const gates=events.filter(e=>e[0]==='gate').map(e=>e[1])
  assert.deepEqual(gates.map(g=>g.i),[0,1]);assert(gates[1].time>=gates[0].time)
  assert.equal(s.race.order.find(r=>r.player).gates.length,2)
  assert(!s.wrongWay)
  s.vel=-4;for(let i=0;i<500;i++)s.tick({brake:1})
  assert(s.wrongWay)
  s.recover();s.tick({});assert(!s.wrongWay&&Math.abs(s.l)<PAVE-1)
})
test('A soft shoulder lies beside the asphalt where nothing solid stands',()=>{
  let open=0
  for(let d=20;d<LENGTH-20;d+=6)for(const side of [-1,1]){
    const w=roadWidth(d,side),v=verge(d,side)
    assert(w>=PAVE+.05&&w<=PAVE+.88,`${d} ${side} ${w}`)
    if(railKind(2*Math.floor(d/2),side))assert(v<.13,`rail at ${d}`)
    else if(v>.86)open++
  }
  assert(open>400)
})
test('Best times are kept by weather and by car',()=>{
  saved.clear()
  const r=new Records()
  assert(r.submit(0,'trial',3,60,1));assert(r.submit(0,'trial',3,62,0));assert(!r.submit(0,'trial',3,63,0))
  assert(r.submit(0,'trial',4,75,0))
  assert.equal(r.best(0,'trial',3,0),62);assert.equal(r.best(0,'trial',3,1),60);assert.equal(r.best(0,'trial',3),60)
  assert.equal(r.best(0,'trial',4,1),0);assert.equal(r.best(0,'trial'),60)
  const again=new Records()
  assert.equal(again.best(0,'trial',3,0),62)
})

// A wet road showed no reflections in the left third of the title: the camera
// of the mirror image had its shifted lens on the wrong side (renderer.js mirror()).
test('the mirror image covers the whole shifted picture',async()=>{
  const {PerspectiveCamera,Vector3}=await import('three'),{flipped}=await import('../src/orbit.js')
  const aspect=16/9,cam=new PerspectiveCamera(40,aspect,.1,1000),up=new Vector3(0,1,0)
  cam.position.set(0,1.6,0);cam.lookAt(1,1.2,-10);cam.setViewOffset(aspect,1,-.17*aspect,0,aspect,1);cam.updateMatrixWorld()
  const c=new PerspectiveCamera(44,aspect,.1,1000);c.position.set(0,-1.6,0)
  c.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(up);c.lookAt(cam.getWorldDirection(new Vector3()).reflect(up).add(c.position))
  c.view=flipped(cam.view);c.updateProjectionMatrix();c.updateMatrixWorld()
  let seen=0
  for(const x of [-.99,-.6,0,.6,.99])for(const y of [-.95,-.5,-.2]){
    const p=new Vector3(x,y,.5).unproject(cam).sub(cam.position);assert.ok(p.y<0)
    p.multiplyScalar(-1.6/p.y).add(cam.position) // where this pixel meets the road
    const q=p.project(c);seen++
    assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1,`pixel ${x} ${y} lies outside the mirror image: ${q.x.toFixed(2)} ${q.y.toFixed(2)}`)
  }
  assert.equal(seen,15);assert.equal(flipped(null),null);cam.clearViewOffset();assert.equal(flipped(cam.view),null)
})
test('The pause names what belongs to the moment: a way on in a free drive, once more and the way out in a race, and every row does something',async()=>{
  const a=app(),m=a.menu,list=()=>m.items.map(b=>b.dataset.action),only=['lobby','bookmark','splits']
  a.restart(300,'drive');m.show('pause');assert.deepEqual(list().filter(n=>!only.includes(n)),['resume','routes','garage','route','photo','settings','controls','restart','title'])
  a.startCourse(0,'race');m.show('pause');assert.deepEqual(list().filter(n=>!only.includes(n)),['resume','restartNow','standings','routes','photo','settings','controls','endRace','title'])
  // Once more from the grid at once, without a question in between.
  a.state.time=20;a.state.d+=200;await m.act('restartNow');assert.equal(m.page,'');assert(a.state.competing&&a.state.course===0&&a.state.d<=a.state.start+1)
  a.startCourse(1,'trial');m.show('pause');assert.deepEqual(list().filter(n=>!only.includes(n)),['resume','restartNow','routes','photo','settings','controls','trial','title'])
  await m.act('trial');assert.equal(m.page,'endTrial');await m.act('endTrialNow');assert(!a.state.racing&&!a.state.sfida&&!m.page)
})
test('A mouse that only rests chooses nothing: a page opens on its first row, the keys keep theirs, and the hand that moves takes over',async()=>{
  const a=app(),m=a.menu,mouse=(type,b,x,y=100)=>b.dispatchEvent(Object.assign(new window.Event(type,{bubbles:true}),{pointerType:'mouse',clientX:x,clientY:y})),at=()=>m.items[m.index].dataset.action
  a.restart(300,'drive')
  for(const page of ['pause','routes','settings','title']){
    m.show(page);const first=at(),b=m.items[4],c=m.items[2]
    // What the browser says for the row that opened under the pointer, and again whenever the page draws itself anew.
    mouse('pointerover',b,500);mouse('pointermove',b,500);mouse('pointerover',b,500);assert.equal(at(),first,page)
    mouse('pointermove',b,512);assert.equal(at(),b.dataset.action,page);mouse('pointerover',c,520);assert.equal(at(),c.dataset.action,page)
    // The keys: the list scrolls under the resting mouse, and the row they came to stays.
    m.move(1);const now=at();mouse('pointerover',m.items[0],520);mouse('pointermove',m.items[0],521);assert.equal(at(),now,page)
    mouse('pointermove',m.items[0],530);assert.equal(at(),m.items[0].dataset.action,page)
    assert.equal(m.items.filter(i=>i.classList.contains('selected')).length,1)
  }
})
test('The results keep the car that drove the race, when another one is picked for the next',async()=>{
  const a=app(),s=a.state,m=a.menu,row=()=>m.root.querySelector('.playerRow').outerHTML,swatch=h=>h.match(/--paint:([^";]+)/)[1]
  a.startCourse(0,'race');s.finished=true;s.race.player.finishTime=70;m.show('finish');const was=row(),{lineup}=await import('../src/motor.js')
  assert(was.includes(lineup[s.carId].name));const other=s.carId===7?9:7
  s.select(other);assert.equal(s.carId,other);m.show('finish');assert(row().includes(lineup[0].name)&&!row().includes(lineup[other].name));assert.equal(swatch(row()),swatch(was))
  assert(m.root.querySelector('[data-action="garage"]').innerHTML.includes(lineup[other].name)||/New in the garage/.test(m.root.innerHTML))
  // The next race: the new car.
  a.startCourse(0,'race');m.show('standings');assert(row().includes(lineup[other].name))
})
test('The page Controls draws every key the game listens to, once and with its word, and the buttons as they are set; what is pressed lights up as long as the page stands',async()=>{
  const a=app(),m=a.menu,src=await readFile(new URL('../src/input.js',import.meta.url),'utf8'),names=t=>[...src.match(new RegExp('const '+t+'=\\{([\\s\\S]*?)\\}'))[1].matchAll(/(\w+):'/g)].map(x=>x[1])
  const heard=[...names('commands'),...names('directions')].filter(c=>!['KeyJ','ShiftRight'].includes(c)),hear=globalThis.addEventListener,drop=globalThis.removeEventListener,on=new Map()
  globalThis.addEventListener=(t,fn)=>on.set(t,fn);globalThis.removeEventListener=(t,fn)=>{if(on.get(t)===fn)on.delete(t)}
  try{
    a.restart(300,'drive');m.show('controls');const keys=()=>[...m.root.querySelectorAll('.k')],text=e=>e.textContent.replace(/\s+/g,' ')
    assert.deepEqual(keys().map(k=>k.dataset.code).sort(),[...heard].sort())
    for(const k of keys())assert(k.querySelector('.w').textContent&&k.dataset.word,k.dataset.code)
    const pad=()=>text(m.root.querySelector('.pad'))
    assert(/Boost ?LB/.test(pad())&&/RB ?Look back/.test(pad())&&/Y ?Change view/.test(pad()));a.prefs.gearbox=1;m.build();assert(/Gear down ?LB/.test(pad())&&/RB ?Gear up/.test(pad())&&/down: back/.test(pad()));a.prefs.gearbox=0;m.build()
    // Pressed, drawn anew while it is held (from the controller to the keys), let go.
    const lit=()=>keys().filter(k=>k.classList.contains('lit')).map(k=>k.dataset.code),tell=()=>text(m.root.querySelector('.tell'))
    on.get('keydown')({code:'KeyC'});assert.deepEqual(lit(),['KeyC']);assert(/^C ?Change view: chase/.test(tell()));m.build();assert.deepEqual(lit(),['KeyC']);assert(/Change view/.test(tell()))
    on.get('keydown')({code:'ShiftRight'});assert.deepEqual(lit().sort(),['KeyC','ShiftLeft']);on.get('keyup')({code:'KeyC'});on.get('blur')();assert.deepEqual(lit(),[])
    // Another page: nothing listens any more.
    const down=on.get('keydown');m.show('settings');down({code:'KeyC'});assert.equal(on.get('keydown'),undefined)
  }finally{globalThis.addEventListener=hear;globalThis.removeEventListener=drop}
})
