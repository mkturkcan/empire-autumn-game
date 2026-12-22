import test from 'node:test'
import assert from 'node:assert/strict'
import {FramePacer,resolutionDelta} from '../src/pacing.js'
test('Every picture stays for the same number of refreshes, at the rate closest to the limit',()=>{
  const wanted={60:{144:72,165:55,120:60,240:60,100:50,200:200/3,90:90,75:75},30:{144:28.8,120:30,60:30,59.94:29.97,90:30,75:37.5,240:30,45:45,165:27.5}}
  for(const limit of [60,0,30])for(const frequency of [21,29,30,45,59.94,60,75,90,120,144,165,240]){
    const p=new FramePacer(),gaps=new Set(),warm=Math.ceil(frequency)+40
    let count=0,last=-1
    for(let i=0;i<Math.round(frequency*18);i++){
      const now=i*1000/frequency+Math.sin(i*1.168)*.543
      if(!p.present(now,limit)||i<warm)continue
      if(last>=0)gaps.add(i-last)
      count++
      last=i
    }
    const delivered=count/(18-warm/frequency),rate=wanted[limit]?.[frequency]??Math.min(limit||Infinity,frequency)
    assert(Math.abs(delivered-rate)<.26,frequency+' to '+limit+' produced '+delivered)
    assert(gaps.size===1,frequency+' to '+limit+' has pictures of '+[...gaps]+' refreshes')
    assert(Math.abs(p.rate(limit)-rate)<1.1)
  }
})
test('The screen is measured through the late callbacks of a busy computer, and a steady 30 can be held',()=>{
  const p=new FramePacer()
  let now=0,seed=7
  for(let i=0;i<400;i++){
    seed=seed*16807%2147483647
    now+=1000/60*(seed%100<55?1:2)+Math.sin(i)*.2
    p.present(now,60)
  }
  assert.equal(p.hz,60)
  assert.equal(p.rate(60),60)
  p.hold=2
  assert.equal(p.rate(60),30)
})
test('Pictures made ahead go out with every second refresh of 120 Hz, never sooner after a late one, and time goes on in whole refreshes',()=>{
  for(const busy of [0,37]){
    const p=new FramePacer(),gaps=new Map()
    let last=0,seen=0,shown=-1,waiting=false,odd=0
    for(let i=0;i<4000;i++){
      if(busy&&i>400&&i%busy===0)continue // (the page was busy and missed one)
      const now=Math.round(i*10000/120)/10,step=p.seconds(now-last)*120 // (browsers tell the time to a tenth of a millisecond)
      if(i>200&&Math.abs(step-(i-seen))>1e-9)odd++
      last=now;seen=i
      if(waiting&&p.due(now,60)){if(i>200&&shown>=0)gaps.set(i-shown,(gaps.get(i-shown)||0)+1);shown=i;waiting=false}
      if(p.present(now,60))waiting=true
    }
    assert.equal(odd,0)
    assert(gaps.get(2)>1700)
    assert.deepEqual([...gaps.keys()].sort(),busy?[2,3]:[2])
  }
})
test('A computer remembered as slow gets a steady 30 on every screen, also when its window moves to another one',()=>{
  for(const [hz,every,then,after] of [[120,4,60,2],[60,2,120,4],[144,5,60,2]]){
    const p=new FramePacer();p.hold=2 // (main.js, before the screen is known)
    let t=0;for(let i=0;i<200;i++)p.present(t+=1000/hz,60)
    assert.equal(p.hz,hz);assert.equal(p.every(60),every)
    for(let i=0;i<200;i++)p.present(t+=1000/then,60)
    assert.equal(p.hz,then);assert.equal(p.every(60),after)
  }
})
test('Pausing, reopening the page and cutting cameras invalidate the pacing history immediately',()=>{
  const p=new FramePacer()
  assert(p.present(10,30));assert(!p.present(20,30))
  assert(p.present(21,30,true));assert(!p.present(31,30))
  assert(p.present(10240,30));assert(!p.present(10248,30))
  assert(p.present(10255,60));p.reset()
  assert(p.present(10256,60))
})
test('Auto resolution recovers quality when a 30 Hz cap is being met',()=>{
  assert(resolutionDelta({steady:30,seconds:1,lag:30,fast:0},60)<0)
  assert(resolutionDelta({steady:30,seconds:1,lag:0,fast:30},30)>0)
  assert(resolutionDelta({steady:60,seconds:1,lag:0,fast:60},60)>0)
  assert(resolutionDelta({steady:24,seconds:1,lag:20,fast:8},30)<0)
  assert.equal(resolutionDelta({steady:8,seconds:.51,lag:8,fast:0},60),0)
})
