// Career, contests and proposals on a real road, without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
globalThis.__route='ny73'
const net=globalThis.fetch
globalThis.fetch=async(p,...a)=>/^https?:/.test(String(p))?net(p,...a):new Response(readFileSync('public/'+String(p).replace(/^\.\//,'')))
const {Carriera,cleanCareer,xpFor,levelAt,LEVELS,sprintCount}=await import('../src/carriera.js')
const {Sfide,dailyFor,driftTargets,slalomTargets,marksFor,tourLegs,dayKey}=await import('../src/sfide.js')
const {Drive,TICK}=await import('../src/drive.js')
const {Brio}=await import('../src/brio.js')
const {Primi}=await import('../src/primi.js')
const {sprints}=await import('../src/route.js')
const {roadCards}=await import('../src/road-cards.js')
const {racer}=await import('../tools/racer.js')
const {parFor}=await import('../src/race.js')

function box(d){let v=d;return {getItem:()=>v,setItem:(_,x)=>{v=x},get value(){return v}}}
function game(store){
  const events=[],s=new Drive((type,data)=>events.push([type,data]))
  s.brio=new Brio(s);s.weather=3;s.trafficEnabled=false
  const app={state:s,events,prefs:{difficulty:0,sky:1,weather:3},progress:new Carriera(!store,store),menu:{page:'title',go(p){this.page=p}},hud:{toast(){}},input:{},
    startCourse(course,mode,sfida=null){s.sfida=sfida;s.form=app.progress.data.form??1.36;s.difficulty=app.prefs.difficulty;s.weather=app.prefs.weather;s.reset(sprints[course].start,mode,course);app.started=[course,mode]},
    fair:i=>parFor(i)}
  app.sfide=new Sfide(app)
  return app
}
function drive(app,limit=200){
  // (he does not know the slalom's rules and drives into its cars at any speed; with the four-wheel model he goes slowly enough there not to end as a wreck)
  const s=app.state,me=racer({polite:true,lane:1,top:s.fisica&&s.sfida?.kind==='slalom'?22:60})
  while(!s.finished&&s.runTime<limit)s.tick(s.countdown>0?{throttle:.6}:me.controls(s,TICK))
  assert.ok(s.finished,'the run ends')
  const r={course:s.course,time:s.timing,previous:0,fresh:true,targets:[1,2,3],medal:0,place:s.race?.place||0}
  return app.sfide.finish(r)
}

const {abs,sign}=Math
test('levels grow, storage survives and rubbish in it does not matter',()=>{
  assert.equal(sprintCount,19)
  for(let n=2;n<=LEVELS;n++)assert.ok(xpFor(n)-xpFor(n-1)>(n>2?xpFor(n-1)-xpFor(n-2):0)-1)
  assert.equal(levelAt(1e9),LEVELS)
  const store=box(null),c=new Carriera(false,store),heard=[]
  c.on(e=>heard.push(e.type))
  c.earn(400,'x')
  assert.equal(c.level,2);assert.deepEqual(heard,['credits','level'])
  assert.equal(c.spend(500),false);assert.equal(c.spend(300),true)
  assert.equal(c.credits,100);assert.equal(c.xp,400)
  assert.ok(c.award('ny23a',3,2));assert.ok(!c.award('ny23a',3,1));assert.ok(!c.award('ny23a',9,3))
  c.save()
  const again=new Carriera(false,store)
  assert.equal(again.credits,100);assert.equal(again.medal('ny23a',3),2);assert.equal(again.medals.silver,1)
  for(const bad of ['{','null','{"v":1,"xp":"many","medals":{"ny23a":[9,-4,"x"]},"tour":{"points":[1]},"daily":{"day":5},"spots":{"ny73":"no"}}'])
    assert.ok(new Carriera(false,box(bad)).level===1)
  assert.deepEqual(cleanCareer({v:1,medals:{ny23a:[9,-4,'x']}}).medals.ny23a,[3,0,0,0])
})
test('the first evening: every proposal can be started and finished, and each run pays',()=>{
  const app=game(),kinds=[]
  assert.equal(app.sfide.next().title,'Drive')
  let next=null
  for(let n=0;n<5;n++){
    if(next)app.sfide.play(next.id,next);else app.sfide.play('quick')
    const f=app.state.sfida;kinds.push(f?.kind??app.started[1])
    const r=drive(app)
    assert.ok(r.sum>=130&&r.sum<2500,'pay '+r.sum);assert.equal(r.sum,r.earned.reduce((a,e)=>a+e.amount,0))
    assert.ok(r.next?.id&&r.next.title&&r.next.line);assert.ok(r.level.to>=r.level.from)
    next=r.next
    if(next.road&&next.road!=='ny73'||next.id==='tour'||next.id==='daily')break
  }
  assert.deepEqual(kinds.slice(0,4),['race','race','drift','slalom'])
  assert.ok(app.progress.level>=3);assert.equal(app.progress.data.runs,4)
  assert.equal(next.id,'tour')
  for(const e of app.sfide.events())assert.ok(e.title&&e.line&&typeof e.locked==='boolean')
})
test('elimination: one car leaves at every mark and the last mark leaves two',()=>{
  const app=game()
  app.progress.earn(5000)
  app.sfide.play('elimination',{course:0})
  assert.deepEqual(app.state.sfida.marks,marksFor(sprints[0]))
  const r=drive(app),order=app.state.race.order
  assert.equal(new Set(order.map(o=>o.name)).size,6)
  const out=order.filter(o=>o.out).map(o=>o.out)
  assert.deepEqual(out,[...out].sort((a,b)=>a-b))
  assert.equal(app.events.filter(e=>e[0]==='cut').length+(r.place>2?1:0),r.place>2?7-r.place:4)
  assert.equal(r.medal,r.place<=3?4-r.place:0)
})
test('the tour counts six legs once each and crowns somebody',()=>{
  const app=game()
  assert.equal(new Set(tourLegs.map(l=>l[0])).size,6)
  for(const [road,course] of tourLegs)assert.ok(roadCards.find(c=>c.id===road).sprints[course])
  app.progress.data.runs=9
  app.progress.data.tour={leg:3,points:[10,7,5,3,2,1],level:0};app.sfide.refresh()
  app.sfide.play('tour')
  let r=drive(app)
  assert.equal(app.progress.data.tour.leg,4);assert.equal(app.progress.data.tour.points.reduce((a,b)=>a+b),56);assert.equal(r.tour.leg,4)
  assert.equal(app.state.sfida,null)
  app.progress.data.tour.leg=5
  app.state.sfida={kind:'tour',title:'x',key:'x'};app.state.reset(0,'race',1)
  r=drive(app)
  assert.equal(app.progress.data.tour,null);assert.ok(r.tour.place>=1);assert.ok(r.earned.some(e=>/tour|Tour/.test(e.label)))
})
test('the challenge of the day is the same for everybody and changes',()=>{
  const days=Array.from({length:60},(_,i)=>dayKey(new Date(2026,11,1+i))),list=days.map(dailyFor)
  assert.equal(new Set(days).size,60)
  assert.deepEqual(dailyFor('2026-12-22'),dailyFor('2026-12-22'))
  assert.ok(new Set(list.map(t=>t.road)).size===6&&new Set(list.map(t=>t.kind)).size>=5)
  for(const t of list)assert.ok(roadCards.find(c=>c.id===t.road).sprints[t.course])
  for(let i=0;i<sprints.length;i++)for(const l of [driftTargets(i),slalomTargets(i)])assert.ok(l[0]>0&&l[1]>l[0]&&l[2]>l[1])
})
test('hints come one at a time and go for good once understood',()=>{
  const app=game(),hints=[]
  globalThis.matchMedia??=()=>({matches:false})
  app.state.event=(t,d)=>{if(t==='hint')hints.push(d)}
  const p=new Primi(app),me=racer({polite:true,lane:1,stop:.95}) // (late and hard on the brakes, as the hint wants to see it)
  app.sfide.play('quick')
  const s=app.state
  while(!s.finished&&s.runTime<90){const c=s.countdown>.3?{throttle:0}:s.countdown>0?{throttle:1}:{...me.controls(s,TICK)};s.tick(c);p.tick(s,{...c,turn:abs(c.turn||0)>.08?sign(c.turn):0,brake:c.brake||0})} // (with keys every correction is a whole one)
  assert.equal(hints[0].id,'go');assert.equal(hints[1].done,true)
  for(let i=1;i<hints.length;i++)assert.notEqual(hints[i].done,hints[i-1].done)
  assert.ok(app.progress.hint('go')&&app.progress.hint('steer')&&app.progress.hint('brake'))
  const n=hints.length;app.startCourse(0,'race')
  while(s.runTime<4)s.tick(s.countdown>0?{throttle:0}:{throttle:1}),p.tick(s,{throttle:1,turn:0,brake:0})
  assert.equal(hints.slice(n).filter(h=>h.id==='go').length,0)
})
test('the first start of a new player: somebody sleeps at the lights and is passed at once; nobody sleeps for a quick player or on Pro',()=>{
  const launch=(form,level,last=0)=>{
    const said=[],s=new Drive((t,d)=>{if(t==='style')said.push([s.runTime,d.kind,d.label])})
    s.brio=new Brio(s);s.weather=3;s.form=form;s.difficulty=level;s.lastPlace=last;s.reset(sprints[0].start,'race',0)
    const from=s.race.place
    while(s.runTime<3)s.tick(s.countdown>0?{throttle:s.countdown<.35?1:0}:{throttle:1,brake:0,turn:0,hand:0},TICK)
    return {from,late:Math.max(...s.traffic.map(t=>t.reaction)),pass:said.find(x=>x[1]==='pass')}
  }
  const fresh=launch(1.5,0),quick=launch(1.05,0),pro=launch(1.5,1)
  assert.equal(fresh.from,6);assert.ok(fresh.late>1.3);assert.ok(fresh.pass&&fresh.pass[0]<2.6&&/^Passed /.test(fresh.pass[2]))
  assert.ok(quick.late<.6);assert.ok(pro.late<.6);assert.equal(pro.from,4)
  assert.equal(launch(1.5,1,6).from,2);assert.equal(launch(1.5,0,1).from,6)
})
test('the tail brushes the rail in a slide: points, once every few seconds; not without a slide and not for a hit',()=>{
  const app=game(),s=app.state,b=s.brio,said=[];app.startCourse(0,'race');s.event=(t,d)=>said.push(t==='style'?d.label:t)
  const tap={deltaV:.6,scrape:true}
  b.angle=3;b.contact(tap);assert.deepEqual(said,[])
  b.angle=24;b.contact(tap);b.contact(tap);assert.deepEqual(said,['Wall tap'])
  s.time+=4;b.contact({...tap,other:{}});b.contact({...tap,soft:true});assert.equal(said.length,1)
  b.contact({...tap,deltaV:2.4});assert.deepEqual(said,['Wall tap','spill'])
})
test('a parked car is no target: it costs the combo and nothing that comes of it pays',()=>{
  const app=game(),s=app.state,b=s.brio,events=[],hit={deltaV:3,solid:{kind:'parked'}}
  app.startCourse(0,'race');s.event=(t,d)=>events.push([t,d])
  b.style('near','Near miss',80);assert.ok(b.chain>0)
  b.contact(hit);assert.equal(b.chain,0)
  b.smash({kind:'idrante',mass:80,speed:12});b.tumble({turns:1,air:1});assert.equal(b.chain,0)
  assert.deepEqual(events.map(e=>e[0]),['style','spill'])
  // Without a combo there is a word for it, once.
  events.length=0;s.time+=30;b.quiet=0;b.contact(hit);b.contact(hit);assert.deepEqual(events.map(e=>e[0]),['news'])
  s.time+=30;b.quiet=0;b.smash({kind:'idrante',mass:80,speed:12});assert.ok(b.chain>0)
})
test('points that are open when the autopilot takes over are banked and leave the display',()=>{
  const app=game(),s=app.state,b=s.brio,events=[]
  s.reset(600,'drive');s.started=true;s.vel=20
  for(let i=0;i<30;i++)s.tick({throttle:.4,brake:0,turn:0,hand:0},TICK)
  s.event=(t,d)=>events.push([t,d]);b.style('near','Near miss',80);assert.ok(s.toggleCruise())
  for(let i=0;i*TICK<6;i++)s.tick({},TICK)
  assert.ok(s.autopilot);assert.equal(b.chain,0);assert.equal(b.run,0);assert.equal(b.times,1)
  assert.deepEqual(events.filter(e=>e[0]==='bank').map(e=>e[1].points),[80])
  // The same for something that falls over at the roadside while the autopilot drives.
  s.time+=30;b.quiet=0;b.smash({kind:'mucchio',mass:10,speed:10});assert.ok(b.chain>0)
  for(let i=0;i*TICK<6;i++)s.tick({},TICK)
  assert.equal(b.chain,0)
})
test('the gusts of a storm push the car aside and no other weather does',()=>{
  const peak=w=>{
    let most=0
    for(const d of [900,2600,4300,6100]){
      const s=new Drive(()=>{});s.trafficEnabled=false;s.weather=w;s.reset(d,'drive');s.started=true;s.vel=30
      for(let i=0;i<240;i++){s.tick({throttle:.4,brake:0,turn:0,hand:0},TICK);most=Math.max(most,Math.abs(s.wind))}
      assert.ok(Math.abs(s.l)<4.5)
    }
    return most
  }
  assert.ok(peak(5)>.05);for(const w of [0,1,2,3,4])assert.equal(peak(w),0)
})
