// Set back on the road (key R, or after a real crash) the car is whole: sheet metal, paint, glass, lamps, mirrors, plate, loose and lost pieces, engine,
// tyres (drive.js recover, crash-fx.js rebase, damage.js repair). The others keep what they have got, and the next crash works like the first.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.__route='ny23a';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const {Scene}=await import('three')
const {models}=await import('../src/fleet.js')
const {vehicleData,Motor}=await import('../src/motor.js')
const {LightRig,common}=await import('../src/light.js')
const {CrashFX}=await import('../src/crash-fx.js')
const {Drive}=await import('../src/drive.js')
const {createGlassState}=await import('../src/cockpit-weather.js')

const rig=new LightRig({}),fleet=new Map(),dataOf=async(id,lite)=>{const k=id+','+lite;if(!fleet.has(k))fleet.set(k,await vehicleData(id,lite));return fleet.get(k)}
// The drive, one other car beside it, and the crash effects, joined as main.js joins them.
async function scene(id=0,other=models.findIndex(m=>m.file==='coupe')){
  const s=new Drive();s.trafficEnabled=false;s.select(id);s.reset(900);s.started=true;s.vel=20
  const d=await dataOf(id,false),e=await dataOf(other,true),car=new Motor({...d,body:d.body},rig.u,common,0),mesh=new Motor({...e,body:e.body},rig.u,common,2)
  const one=()=>({id:models[other].physics,variant:other,sign:1,active:true,d:s.d+6,l:s.l,speed:8,yaw:0,rot:0,sideVel:0,tyreDamage:[0,0,0,0],engineDamage:0,wrecked:false});let state=one()
  const fx=new CrashFX(new Scene(),rig.u),lookup=t=>t===state?mesh:undefined,told=[];s.traffic.length=0;s.traffic.push(state);fx.world=null
  s.updateTraffic=()=>{} // (this one car is all the traffic there is; without it recover() would clear the road)
  s.event=(type,data)=>{told.push([type,data]);if(type==='impact')fx.impact(data);if(type==='recover')fx.rebase(s)}
  const step=(n=1)=>{for(let i=0;i<n;i++){s.time+=1/60;car.updateMatrixWorld(true);mesh.updateMatrixWorld(true);fx.update(s,car,lookup)}}
  step(2)
  const blow=(point,normal,dv,more={})=>{s.notifyContact({side:1,point,normal,speed:s.vel,closing:dv*1.8,deltaV:dv,otherDeltaV:dv*.9,normalImpulse:9e3,tangentImpulse:0,slipSpeed:3,energyJ:9e4,force:Math.min(1,dv/13),
    traffic:true,other:state,otherPoint:[-point[0],point[1],-point[2]],otherNormal:normal.map(v=>-v),critical:dv>=15,...more});step(2)}
  // from all sides, hard enough for everything that can break
  const wreck=()=>{blow([.45,.55,-2.2],[0,0,-1],24);step(20);blow([-.5,.6,-2.1],[-.2,0,-.98],19);step(12);blow([.4,.6,2.2],[0,0,1],22);step(12);blow([.98,.8,-.6],[1,0,0],16);step(12);blow([-.98,.8,.1],[-1,0,0],17);step(40)
    s.engineDamage=.8;s.alignment=.04;s.tyreDamage=[1,.4,0,0];if(s.ride)s.ride.burstMask=1}
  const next=()=>{state=one();s.traffic.length=0;s.traffic.push(state);step(2)} // the wreck is far behind and out of the traffic, another car drives there
  return {s,fx,car,mesh,next,step,blow,wreck,told,panel:()=>fx.player,theirs:()=>fx.traffic.get(state)?.panels,done(){fx.dispose();car.material.dispose();mesh.material.dispose()}}
}
const same=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true}
const broken=p=>({events:p.events,glass:p.glass.active,lamps:p.lamps.active,trim:p.trim.active,loose:(p.scocca.moti??[]).filter(m=>m.state).length,torn:(p.scocca.moti??[]).filter(m=>m.state===3).length,hubs:!!p.hubs})

test('After the recovery the car is whole, inside and out, and nothing of it is sent to the card again',async()=>{
  for(const id of [0,1,2,models.findIndex(m=>m.file==='hauler')]){
    const w=await scene(id),{s,fx,car,told}=w,p=w.panel(),name=models[id].file,paint=car.shell.material,children=car.shell.children.length,stay=fx.stay.children.length
    w.wreck();const b=broken(p)
    assert(b.events>=4&&b.glass&&b.lamps&&b.loose>=2&&b.hubs&&p.damaged,name+' is a wreck before it: '+JSON.stringify(b))
    assert(s.wrecked&&s.bodyWear>.5&&!same(p.geometry.attributes.position.array,p.source.rest)&&car.shell.geometry===p.geometry)
    s.recover()
    assert.equal(told.at(-1)[0],'recover');assert(!p.damaged,name+' is whole: '+JSON.stringify(broken(p)))
    assert(Object.values(broken(p)).every(v=>!v),name+': '+JSON.stringify(broken(p)))
    // drawn is the sheet it came with, in its own paint: those points and that program are on the card already
    // (never assert.equal on a mesh or a geometry: when it fails, printing two whole bodies takes 19 GB)
    assert(car.shell.geometry===p.pristine,name);assert(car.shell.material===paint);assert.equal(car.shell.children.length,children,name+': nothing hangs from it');assert.equal(fx.stay.children.length,stay,'no piece of it is left')
    const a=p.geometry.attributes
    assert(same(a.position.array,p.pristine.attributes.position.array)&&same(a.normal.array,p.pristine.attributes.normal.array)&&a.crease.array.every(v=>!v),name+': the copy for the next crash is sound, too')
    assert(same(p.geometry.index.array,p.source.idx),name+': every triangle is back')
    assert(p.glass.scars.every(v=>!v.w)&&p.glass.uniforms.brokenGlass.value===0);assert.deepEqual(car.lampHealth.toArray(),[1,1,1,1])
    assert(p.trim.folds.every(v=>v.y===0)&&!p.trim.detached,'mirrors and plate')
    assert(!fx.fire&&fx.heat.w===0&&!fx.plumes.active.length&&!fx.wreck,'no smoke, no steam');assert(!fx.traces.sources.has(p))
    assert.equal(s.engineDamage,0);assert.equal(s.bodyWear,0);assert.equal(s.alignment,0);assert.deepEqual([...s.tyreDamage],[0,0,0,0]);assert(!s.wrecked&&!s.volo&&!s.ride.burstMask)
    assert(s.vel>=14&&s.vel<=20&&s.gear>0&&s.rpm>955,'it rolls, in a gear that fits')
    w.step(30);assert(!p.damaged&&car.shell.geometry===p.pristine,name+' stays whole');assert(fx.player===p)
    w.done()
  }
})

test('The other car keeps its dents, in a race and out of one, and so does the glass on the road',async()=>{
  for(const race of [null,{order:[],player:{},entries:[]}]){
    const w=await scene(0),{s,fx}=w;if(race){s.mode='race';Object.defineProperty(s,'race',{value:race,configurable:true})}
    w.step(1);w.wreck();const theirs=w.theirs(),before=broken(theirs),dents=theirs.geometry.attributes.position.array.slice(),glass=fx.vetri.mesh.count??fx.vetri.mesh.geometry.instanceCount
    assert(theirs.damaged&&before.events>=3)
    s.recover();w.step(5)
    assert(w.theirs()===theirs,race?'race':'free drive');assert.deepEqual(broken(theirs),before);assert(same(theirs.geometry.attributes.position.array,dents))
    assert.equal(fx.vetri.mesh.count??fx.vetri.mesh.geometry.instanceCount,glass,'what lies there stays')
    w.done()
  }
})

test('Ten crashes in a row: each one like the first, and nothing piles up',async()=>{
  const w=await scene(0),{s,fx,car}=w,p=w.panel(),count=()=>({shell:car.shell.children.length,stay:fx.stay.children.length,root:fx.root.children.length,jobs:fx.jobs.panels.size,pieces:p.scocca.geo.filter(Boolean).length})
  const material=p.material,geometry=p.geometry;let first=null,sizes=null,bones=null
  for(let k=0;k<10;k++){
    s.vel=20;w.blow([.45,.55,-2.2],[0,0,-1],24);w.step(4)
    const dents=p.geometry.attributes.position.array.slice(),b=broken(p);assert(car.shell.geometry===p.geometry,'the dented sheet is on')
    if(!first){first=dents;bones=p.scocca.tela}else assert(same(dents,first),'crash '+(k+1)+' dents the car like the first')
    assert(b.glass&&b.lamps&&b.loose>=2,'crash '+(k+1)+': '+JSON.stringify(b))
    w.step(30);assert(count().stay>=(sizes?.stay??0));s.recover();w.step(3);w.next()
    const now=count();sizes??=now;assert.deepEqual(now,sizes,'after crash '+(k+1));assert(p.scocca.tela===bones,'the skeleton keeps its paint, or its program would be linked again')
    assert(p.material===material&&p.geometry===geometry&&!p.disposed)
  }
  w.done()
})

test('Pressed twice, in the middle of a crash, or on a sound car, the key breaks nothing',async()=>{
  const w=await scene(2),{s,fx,car}=w,p=w.panel()
  s.recover();s.recover();w.step(2);assert(!p.damaged)
  w.blow([.45,.55,-2.2],[0,0,-1],24);s.recover();s.recover();w.step(1);assert(!p.damaged&&car.shell.geometry===p.pristine)
  // a mere scratch right after it: the dented copy goes on again, and off with the next recovery
  w.blow([.98,.6,.2],[1,0,0],2.4,{scrape:true});assert(p.damaged&&car.shell.geometry===p.geometry);s.recover();assert(car.shell.geometry===p.pristine)
  // a car that leaves the picture whole goes back as it came
  p.detach();assert(car.shell.geometry===p.pristine&&car.panelDamage==null)
  fx.player=null;p.dispose();w.done()
})

test('The place: 18 m free in front, nobody who would be there within two seconds behind, never further on along the road',async()=>{
  const free=(s,cars)=>{for(const t of cars){const ahead=t.d-s.d;if(Math.abs(t.l-s.l)>2.57||!t.active)continue;if(ahead>=0?ahead<18:-ahead<8+Math.max(0,(t.wrecked?0:t.speed)-s.vel)*2-.01)return false}return true}
  const {roadWidth}=await import('../src/contact.js').catch(()=>({}));void roadWidth
  let seed=5;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  let full=0
  for(let n=0;n<200;n++){
    const s=new Drive();s.trafficEnabled=false;s.reset(1500);s.started=true;s.vel=40*rnd();s.wrecked=rnd()<.5;const d0=s.d,lane=1.786*(await import('../src/route.js')).SPAN
    const cars=[...Array(1+Math.floor(rnd()*4))].map(()=>({active:true,sign:1,d:d0-90+130*rnd(),l:lane+(rnd()-.5)*2,speed:34*rnd(),wrecked:rnd()<.3,yaw:0,rot:0,sideVel:0}))
    s.traffic.length=0;s.traffic.push(...cars);Object.defineProperty(s,'nearby',{value:cars,configurable:true})
    s.updateTraffic=()=>{};s.recover()
    assert(s.d<=d0+1e-9&&s.d>=d0-64);assert(s.vel>=14&&s.vel<=20&&Math.abs(s.l-lane)<1e-9);if(!free(s,cars))full++
  }
  assert(full<30,'in '+full+' of 200 crowded roads no such place lay within 64 m')
})

test('The cracks before the driver go with the glass of the car, do not come back, and the next crash makes new ones',async()=>{
  const w=await scene(0),{s,car}=w
  globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true})})}
  const glass=createGlassState({}),look=()=>{for(let i=0;i<5;i++){s.time+=.02;glass.update(s,car.panelDamage,0)}return glass.uniforms.cracks.value} // (as cockpit.js asks in every picture)
  assert.equal(look(),0)
  for(let k=0;k<3;k++){
    w.wreck();assert.equal(look(),1,'cracked after crash '+(k+1))
    s.recover();glass.repair() // (main.js, at the event)
    assert.equal(look(),0,'clear after recovery '+(k+1))
  }
  w.done()
})

test('Driven hard into something the driver is set back within 1.0 to 1.7 s, whether one blow made a wreck of the car or not; light blows interrupt nothing',async()=>{
  const {colpo}=await import('../src/colpo.js'),{SPAN}=await import('../src/route.js'),variant=models.findIndex(m=>m.file==='sedan')
  const run=(v,off,gap,foot)=>{ // into a car that stands off metres beside our middle
    const hits=[],s=new Drive((n,q)=>{if(n==='impact'){hits.push(q);colpo.hit(s,q)}});s.assist='sport';s.select(0);s.reset(2600);s.started=true;s.vel=v; // (Sport: Tour brakes for a car that stands ahead, and 22 m/s are 12 when they meet)
    s.l=1.6*SPAN;s.gear=3;s.setRatio(true);colpo.clear();s.traffic.length=0
    s.traffic.push({id:models[variant].physics,variant,plate:1,sign:1,tint:0,desired:0,travel:0,brake:0,coast:0,phase:1,delay:60,passed:true,active:true,wrecked:false,sideVel:0,yaw:0,rot:0,steer:0,roll:0,pitch:0,engineDamage:0,tyreDamage:[0,0,0,0],throttle:0,targetSpeed:0,targetLane:s.l+off,d:s.d+gap,l:s.l+off,speed:0});s.nextTrafficPlan=1e9
    let first=null,acc=0;for(let i=0;i<420;i++){acc+=colpo.tempo(s,1/60);while(acc>=1/120){acc-=1/120;s.tick({throttle:foot,brake:0,turn:0,hand:0},1/120);if(hits.length)first??=i/60;if(colpo.dopo(s))return {after:i/60-first,hits,wrecked:s.wrecked}}}
    return {after:null,hits,wrecked:s.wrecked}
  }
  const said=(v,off,r)=>v+' m/s, '+off+' m beside: '+r.after+'; '+r.hits.slice(0,4).map(q=>q.deltaV.toFixed(1)+'/'+q.closing.toFixed(1))
  let without=0
  for(const v of [22,26,32,40])for(const off of [0,.8,1.4]){const r=run(v,off,22,1);assert(r.after!=null&&r.after>=.95&&r.after<1.75,said(v,off,r));if(!r.wrecked)without++}
  assert(without>=3,'some of them without one blow of 15 m/s: '+without)
  for(const v of [6,9,12])for(const off of [0,.8,1.4]){const r=run(v,off,9,0);assert(r.hits.length&&r.after==null,'no reason to interrupt: '+said(v,off,r))}
  // and Tour takes the worst out of it before they meet
  const met=help=>{const hits=[],s=new Drive((n,q)=>{if(n==='impact')hits.push(q)});s.assist=help;s.select(0);s.reset(2600);s.started=true;s.vel=22;s.l=1.6*SPAN;s.gear=3;s.setRatio(true);s.traffic.length=0
    s.traffic.push({id:models[variant].physics,variant,plate:1,sign:1,tint:0,desired:0,travel:0,brake:0,coast:0,phase:1,delay:60,passed:true,active:true,wrecked:false,sideVel:0,yaw:0,rot:0,steer:0,roll:0,pitch:0,engineDamage:0,tyreDamage:[0,0,0,0],throttle:0,targetSpeed:0,targetLane:s.l,d:s.d+22,l:s.l,speed:0});s.nextTrafficPlan=1e9
    for(let i=0;i<240&&!hits.length;i++)s.tick({throttle:1,brake:0,turn:0,hand:0},1/120);return hits[0]?.closing??0}
  const helped=met('tour'),alone=met('sport');assert(helped<.7*alone,'met at '+helped.toFixed(1)+' m/s with the help of Tour, '+alone.toFixed(1)+' without')
  // a rub along the rail, however long, is none either
  colpo.clear();const s=new Drive();s.reset(900);for(let i=0;i<200;i++){s.time+=.05;colpo.hit(s,{deltaV:3.5,closing:4,scrape:true,normal:[1,0,0]});assert(!colpo.dopo(s))}
  colpo.clear()
})

test('A crack in the driver\'s pane only grows, line for line, and nothing is drawn that the pane itself does not know of',async()=>{
  const {fissures}=await import('../src/cockpit-weather.js'),far=p=>p.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),0)
  for(const [x,y,side,door] of [[850,700,1,false],[72,682,-1,false],[1250,492,-1,true]])for(const seed of [12345,-99871,7]){
    let before=[];for(const w of [.115,.2,.3,.45,.7,1]){
      const now=fissures(x,y,w,side,seed,door),by=new Map(now.map(l=>[l.pts[0].join()+l.pts[1].join(),l.pts]))
      for(const {pts} of before){const p=by.get(pts[0].join()+pts[1].join());assert(p&&far(p)>=far(pts)-1e-9,'a crack became shorter at '+w);assert(pts.slice(0,p.length).every((q,i)=>Math.hypot(q[0]-p[i][0],q[1]-p[i][1])<1e-9),'or moved')}
      const sum=l=>l.reduce((n,{pts})=>n+far(pts),0);assert(now.length>=before.length&&sum(now)>sum(before)*1.1,'more load, more cracks');before=now
    }
  }
  // the picture of the blow itself is made before the body hears of it
  const w=await scene(0),{s,car}=w,g=createGlassState({}),drawn=()=>{g.update(s,car.panelDamage,0);return g.uniforms.cracks.value}
  assert.equal(drawn(),0);s.contact={point:[.45,.55,-2.2],normal:[0,0,-1],side:1,deltaV:24}
  for(let i=0;i<4;i++)assert.equal(drawn(),0,'a guess, that shrank a picture later')
  w.blow([.45,.55,-2.2],[0,0,-1],24);assert(car.panelDamage.glass.active);assert.equal(drawn(),1)
  // a car without such a body shows what the contact says, one picture later
  const h=createGlassState({});h.update(s,null,0);h.update(s,null,0);assert.equal(h.uniforms.cracks.value,1)
  w.done()
})

test('At the recovery the prints of the car end where they are, and what lies on the road stays',async()=>{
  const {ContactTrails}=await import('../src/contact-trails.js'),t=Object.create(ContactTrails.prototype),print=valid=>({valid});let cleared=0
  Object.assign(t,{prints:[print(true),print(true),print(false),print(true)],solchi:[print(true)],tracks:{clear(){cleared++},attributes:[0,0,0,{array:new Float32Array(16)}],cursor:0,limit:9},spray:{clear(){cleared++}},wakes:new WeakMap(),previousTime:3,lastD:900})
  t.stacca({time:4,d:870});assert(t.prints.every(f=>!f.valid)&&!t.solchi[0].valid);assert.equal(cleared,0);assert.equal(t.previousTime,4);assert.equal(t.lastD,870)
})
