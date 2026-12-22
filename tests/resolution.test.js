import test from 'node:test'
import assert from 'node:assert/strict'
import {profiles,pixelBudget,screenScale} from '../src/fidelity.js'
import {resolutionPlan,nextScale,urgentScale,WorkTimer} from '../src/driving-resolution.js'
import {reflectionBand} from '../src/reflection-band.js'
import {Matrix4} from 'three'
import {readFileSync} from 'node:fs'

test('Adaptive never changes the chosen landscape or photo detail',()=>{
  for(const [i,p] of profiles.entries())for(const w of [530,1080,1920,3900])for(const d of [1,2.4]){
    const h=w*.625,plan=resolutionPlan(p,w,h,d)
    assert(plan.floor<=plan.initial&&plan.initial<=plan.maxScale&&plan.floor>0)
    const open=pixelBudget(i,plan.floor,true,true),moving=pixelBudget(i,plan.floor,false,true)
    assert.equal(open.view,p)
    assert.equal(moving.view,p)
    assert.equal(open.scale,p.scale||1)
    assert.equal(moving.scale,plan.floor)
    assert(open.mirrorScale>=moving.mirrorScale)
    const fixed=pixelBudget(i,plan.floor,false,false)
    assert.equal(fixed.scale,p.scale||1)
    assert.equal(fixed.driving,false)
    assert.equal(moving.driving,true)
    for(const part of [open,moving]){
      const r=screenScale(w,h,d,part.scale,p.pixels)
      assert(w*h*r*r<=p.pixels+2)
    }
  }
})
test('Adaptive measures actual cost and avoids softening during CPU-limited play',()=>{
  const plan=resolutionPlan(profiles[5],1920,1200,1)
  const late={seconds:1,lag:18,steady:35,fast:15},ok={seconds:1,lag:0,steady:60,fast:60}
  assert.equal(nextScale(.78,plan,late,60,8),.78)
  assert.equal(nextScale(.78,plan,ok,60,13),.78)
  assert(nextScale(.78,plan,ok,60,9)>.78)
  assert(nextScale(.78,plan,late,30,18)>=.78)
  assert(nextScale(.78,plan,late,60,18)<.78)
  assert.equal(nextScale(plan.floor,plan,late,60,42),plan.floor)
  assert(nextScale(.78,plan,late,60,0)<.78)
  assert(nextScale(.78,plan,ok,60,0)>.78)
})
test('Disjoint, delayed or unavailable hardware queries cannot block the frame',()=>{
  const no=new WorkTimer({getExtension:()=>null})
  assert.equal(no.begin(),false)
  let live=0,stale=false,available=false
  const gl={getExtension:()=>({TIME_ELAPSED_EXT:60}),getParameter:()=>stale,
    QUERY_RESULT_AVAILABLE:11,QUERY_RESULT:12,
    getQueryParameter:(q,k)=>k===11?available:13230000,
    createQuery:()=>({n:++live}),beginQuery(){},endQuery(){},deleteQuery:()=>--live,
    isContextLost:()=>false}
  const tick=()=>{for(let i=0;i<42;i++)if(m.begin())m.end()}
  const m=new WorkTimer(gl)
  tick();assert.equal(live,4);assert.equal(m.cost(),0)
  available=true;tick();assert.equal(live,1);assert.equal(m.cost(),13.23)
  stale=true;tick();assert.equal(m.cost(),0)
  stale=false;tick();assert.equal(m.cost(),13.23)
})
test('Mirror guard band encloses every projected asphalt triangle, including eye crossings',()=>{
  const h=880,m=new Matrix4()
  m.elements[15]=0;m.elements[11]=1
  const band=p=>reflectionBand([{visible:true,userData:{asphalt:new Float32Array(p)}}],m,h)
  assert(band([1,-.314,1,-1,.27,1,0,.1,1])>=Math.ceil(.635*h))
  assert(band([1,-.314,1,-1,.27,1,0,.1,1])<h)
  assert.equal(band([1,.41,1,1,.2,-1,-1,-.6,1]),h)
  assert.equal(band([1,.41,1,1,.003,0,-1,-.6,1]),h)
  assert.equal(band([0,.999,1]),h)
})
test('First-run speed units are imperial, with a saved metric choice restored separately',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  assert.match(main,/imperial:true/)
  assert.match(main,/typeof value==='boolean'&&typeof p\[key\]==='boolean'/)
})

test('Cinematic sheds only supersampling under GPU load, smoothly and with a dead band',()=>{
  const cine=profiles.find(p=>p.label==='Cinematic')
  assert(cine.locked)
  const plan=resolutionPlan(cine,3840,2160,1)
  assert.equal(plan.budgetMs,11.5)
  assert(plan.initial>=plan.floor&&plan.initial<=plan.maxScale)
  assert(plan.maxScale>1.1&&3840*2160*plan.maxScale**2<=cine.pixels+2)
  // Never below the display's own pixels.
  assert.equal(plan.floor,1)
  const ok={seconds:1,steady:60,lag:0,fast:0}
  const down=nextScale(plan.maxScale,plan,ok,60,16)
  assert(down<plan.maxScale&&down>=plan.maxScale*.85)
  assert.equal(nextScale(plan.floor,plan,ok,60,40),plan.floor)
  // Dead band between ~9.2 and 11.5 ms holds the scale.
  assert.equal(nextScale(1.2,plan,ok,60,11.5),1.2)
  const up=nextScale(1.2,plan,ok,60,7)
  assert(up>1.2&&up<=1.2*1.05+.01)
  assert.equal(nextScale(plan.maxScale,plan,ok,60,5),plan.maxScale)
  // A sudden load sheds before the one-second window closes; one slow frame does not.
  const timer=(...ms)=>({surge:WorkTimer.prototype.surge,latest:ms})
  assert.equal(urgentScale(1.3,plan,timer(10,30,10.5)),1.3)
  assert.equal(urgentScale(1.3,plan,timer(14,14)),1.3)
  const cut=urgentScale(1.3,plan,timer(14,14.5,13.8))
  assert(cut<1.3&&cut>=1.3*.86-.01)
  assert(urgentScale(1.3,plan,timer(12.2,12.2,12.2))>cut)
  assert.equal(urgentScale(1.01,plan,timer(30,30,30)),plan.floor)
  assert.equal(urgentScale(plan.floor,plan,timer(30,30,30)),plan.floor)
  // World-space budgets never follow the pixel scale.
  const moving=pixelBudget(profiles.indexOf(cine),plan.floor,false,true)
  assert.equal(moving.view,cine)
  assert.equal(moving.scale,plan.floor)
  assert.equal(moving.mirrorScale,cine.mirror)
})
