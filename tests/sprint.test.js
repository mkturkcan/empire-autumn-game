import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Drive,TICK,COUNTDOWN} from '../src/drive.js'
import {sprints,sections,bridges,LENGTH} from '../src/route.js'
import {GhostLine,Recorder,Segment,Records,Trial} from '../src/trial.js'
import {medalTargets,medalFor} from '../src/classification.js'

const pace=new GhostLine(await readFile(new URL('../public/models/pace.bin',import.meta.url)))

test('Twelve sprints, two per region, about a minute each and never ending on a bridge',()=>{
  assert.equal(sprints.length,12)
  sections.forEach((_,r)=>assert.equal(sprints.filter(c=>c.region===r).length,2))
  for(const [i,c] of sprints.entries()){
    assert.equal(c.index,i)
    assert.ok(c.finish>c.start&&c.start>=0&&c.finish<=LENGTH)
    if(i)assert.equal(c.start,sprints[i-1].finish)
    assert.ok(!bridges.some(([a,b])=>c.finish>a-30&&c.finish<b+30),c.name+' finishes on a bridge')
    const seconds=new Segment(pace,c.start,c.finish).duration
    assert.ok(seconds>50&&seconds<90,c.name+' takes '+seconds)
  }
})

function sprint(mode,course=4){
  const events=[]
  const s=new Drive((kind)=>events.push({kind,d:s.d,t:s.runTime}))
  s.trafficEnabled=false
  s.assist='tour'
  s.difficulty=0
  s.reset(0,mode,course)
  return {s,events}
}

test('A sprint race starts on its own line after the lights and finishes at the sprint finish',()=>{
  const {s,events}=sprint('race')
  const c=sprints[4]
  assert.equal(s.d,c.start)
  assert.equal(s.start,c.start)
  assert.equal(s.finishLine,c.finish)
  assert.equal(s.valid,true)
  assert.ok(s.traffic.every(t=>t.d>=c.start&&t.d<=c.start+35&&t.finishLine===c.finish))
  // No jump start: full throttle during the lights does not move the car.
  for(let i=0;i<Math.round((COUNTDOWN-.5)/TICK);i++)s.tick({throttle:1})
  assert.equal(s.started,false)
  assert.equal(s.d,c.start)
  assert.equal(s.runTime,0)
  while(!s.started)s.tick({throttle:1})
  assert.equal(events.filter(e=>e.kind==='start').length,1)
  for(let i=0;i<240;i++)s.tick({throttle:1})
  assert.ok(s.d>c.start+5)
  assert.ok(s.race.player.finishTime==null)
  // Jump to the run-in and keep the car straight on the centre of the lane.
  s.d=c.finish-25;s.vel=25;s.l=1.67;s.yaw=0;s.lat=0;s.rot=0
  for(let i=0;i<600&&!s.finished;i++)s.tick({throttle:.5})
  assert.ok(s.finished,'finished at '+s.d)
  assert.ok(s.d>=c.finish&&s.d<c.finish+60)
  assert.equal(events.filter(e=>e.kind==='finish').length,1)
  assert.ok(s.race.player.finishTime>2&&s.race.player.finishTime<10)
  assert.ok(s.race.order.every(row=>row.d<=c.finish))
})

test('A sprint time trial times only the sprint and keeps the full road for the Grand Tour',()=>{
  const {s,events}=sprint('trial',0)
  assert.equal(s.finishLine,sprints[0].finish)
  while(!s.started){
    s.tick({throttle:1})
    assert.equal(s.vel,0)
  }
  assert.equal(s.runTime,0)
  for(let i=0;i<120;i++)s.tick({throttle:1})
  s.d=sprints[0].finish-25;s.vel=25;s.l=1.67;s.yaw=0;s.lat=0;s.rot=0
  for(let i=0;i<600&&!s.finished;i++)s.tick({throttle:.5})
  assert.ok(s.finished)
  assert.equal(events.filter(e=>e.kind==='finish').length,1)
  assert.equal(s.valid,true)
  assert.ok(s.d<sprints[0].finish+60)
  s.reset(0,'trial')
  assert.equal(s.start,0)
  assert.equal(s.finishLine,LENGTH)
  assert.equal(s.course,-1)
  s.reset(9000,'drive',3)
  assert.equal(s.d,9000)
  assert.equal(s.finishLine,LENGTH)
  assert.equal(s.countdown,0)
})

test('Sprint ghosts carry their course and are refused on any other course',()=>{
  const s=new Drive();s.reset(0,'trial',2)
  const c=sprints[2]
  const recorder=new Recorder(s)
  s.started=true
  for(let k=0;k<=60;k++){
    Object.assign(s,{d:c.start+(c.finish-c.start)*k/60,runTime:k,l:1.5})
    recorder.tick(s)
  }
  const bytes=recorder.bytes(7)
  const ghost=new GhostLine(bytes,c)
  assert.equal(ghost.id,7)
  assert.equal(ghost.duration,60)
  assert.equal(ghost.split(c.start),0)
  assert.ok(Math.abs(ghost.split((c.start+c.finish)/2)-30)<.01)
  assert.throws(()=>new GhostLine(bytes))
  assert.throws(()=>new GhostLine(bytes,sprints[3]))
  assert.throws(()=>new GhostLine(bytes,{...c,index:5}))
  // The full-road ghost is refused on a sprint, too.
  assert.throws(()=>new GhostLine(new Uint8Array(pace.v.buffer,pace.v.byteOffset,pace.v.byteLength),c))
})

test('Reference pace, medal targets and per-course records',()=>{
  const c=sprints[6]
  const seg=new Segment(pace,c.start,c.finish)
  assert.ok(Math.abs(seg.duration-(pace.split(c.finish)-pace.split(c.start)))<1e-9)
  assert.ok(Math.abs(seg.sample(0).d-c.start)<.2)
  assert.equal(seg.sample(seg.duration+1).ended,true)
  const [gold,silver,bronze]=medalTargets(seg.duration,0)
  assert.ok(gold<silver&&silver<bronze)
  assert.equal(medalFor(gold-.1,[gold,silver,bronze]),3)
  assert.equal(medalFor(silver,[gold,silver,bronze]),2)
  assert.equal(medalFor(bronze+.1,[gold,silver,bronze]),0)
  const r=new Records(true)
  assert.equal(r.submit(6,'trial',3,70.5),true)
  assert.equal(r.submit(6,'trial',3,71),false)
  assert.equal(r.submit(6,'trial',2,74),true)
  assert.equal(r.best(6,'trial'),70.5)
  assert.equal(r.best(6,'trial',2),74)
  assert.equal(r.best(6,'race'),0)
  // Trial targets the sprint slice of the reference run.
  const trial=new Trial()
  trial.pace=pace
  trial.offline=true
  const s=new Drive();s.reset(0,'trial',6)
  trial.start(s)
  assert.equal(trial.target(1).duration,seg.duration)
})
