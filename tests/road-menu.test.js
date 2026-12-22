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
  return a
}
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
  }
})
test('After a race the run plays back behind the results, and on its own, without touching the game',async()=>{
  const {racer}=await import('../tools/racer.js')
  const a=app(),drawn=[]
  a.startCourse(1,'race')
  const s=a.state,bot=racer({polite:true}),path=[]
  while(!s.finished){
    s.tick(s.countdown>0?{}:bot.controls(s,TICK));a.moviola.tick(s)
    if(s.started)path.push(s.d)
    // A rival who is through stays as far ahead as he was, up to the line.
    const r=s.race,front=r.order[r.place-2]
    if(s.started&&!s.finished&&front?.finishTime!=null)assert(r.secondsAhead>=s.runTime-front.finishTime-.1)
  }
  assert.equal(a.menu.page,'finish');assert.match(page(a),/Watch replay/);assert.doesNotMatch(page(a),/ left/)
  const behind=s.race.order.slice(s.race.place)
  behind.forEach((o,i)=>assert(o.finishTime!=null||o.interval>0&&(!i||behind[i-1].finishTime!=null||o.interval>=behind[i-1].interval)))
  const m=a.moviola,end=s.d,before=JSON.stringify([s.d,s.l,s.vel,s.time,s.finished,s.race.place,s.traffic.map(t=>[t.d,t.l,t.finished])])
  // What was written down is what was driven.
  assert(Math.abs(m.at(m.length,0).d-end)<.6);assert(m.at(0,0).vel<1)
  for(let i=0;i<path.length;i+=600)assert(Math.min(...[0,1,2,3].map(k=>Math.abs(m.at(m.length-(path.length-1-i)*TICK+(k-1.5)*TICK,0).d-path[i])))<.4)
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
  a.startCourse(1,'race');const bot=racer({polite:true})
  while(!s.finished){s.tick(s.countdown>0?{}:bot.controls(s,TICK));m.tick(s)}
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
