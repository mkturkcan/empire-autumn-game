// How much a bump has to be worth before something hangs from the car (scocca.js). Every touch used to be added up: two light bumps in a race, 4.7 and
// 3.8 m/s, stood the Corsa's rear lid up half a metre, with the blade of its wing on it and the wing's feet still on the body, in front of the rear window.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.__route='ny23a';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const {Group,Vector4}=await import('three')
const {models}=await import('../src/fleet.js')
const {vehicleData,Motor}=await import('../src/motor.js')
const {LightRig,common}=await import('../src/light.js')
const {PanelDamage}=await import('../src/damage.js')

const rig=new LightRig({}),bodies=new Map()
const dataOf=async file=>{if(!bodies.has(file))bodies.set(file,await vehicleData(models.findIndex(m=>m.file===file),true));return bodies.get(file)}
// blows: [second, change of speed in m/s], at the tail (end 1) or the nose (-1) of a car that drives 20 m/s. What hangs, stands open or is gone at the end,
// and how wide each piece stood open at the most.
async function drive(file,end,blows,seconds=3){
  const d=await dataOf(file),car=new Motor({...d,body:d.body.clone()},rig.u,common,0),panel=new PanelDamage(car,null,new Vector4()),fx={stay:new Group(),time:0},s={d:500,l:1,vel:20,ax:0,ay:0},q=panel.scocca
  const todo=blows.slice(),last=blows.at(-1)[0],widest={};car.updateMatrixWorld(true)
  while(fx.time<last+seconds){
    while(todo.length&&todo[0][0]<=fx.time+1e-9)panel.strike({point:[.1,.5,2.2*end],normal:[0,0,end],speed:20,deltaV:todo.shift()[1],traffic:true})
    fx.time+=1/60;if(q.moti)q.step(fx,s,1/60,null) // (as crash-fx.js does it: only when there was a blow)
    for(const [k,m] of (q.moti??[]).entries())if(m.state===1)widest[q.list[k].name]=Math.max(widest[q.list[k].name]??0,m.a)
  }
  const now={};for(const [k,m] of (q.moti??[]).entries())if(m.state)now[q.list[k].name]=m.state===3?'off':m.a
  panel.dispose();car.material.dispose()
  return {now,widest}
}
const sports=['0','1','2'],others=['coupe','hauler','summit','3','sedan','pickup']

test('A light bump leaves scratches and a dent, nothing that hangs, however often it comes',async()=>{
  for(const file of [...sports,...others])for(const end of [1,-1]){
    for(const [what,blows] of [['one of 4.7',[[0,4.7]]],['three touches of one bump',[[0,2.6],[.1,2.6],[.2,2.6]]],['six of 2.5, one every second',[0,1,2,3,4,5].map(t=>[t,2.5])]])
      assert.deepEqual((await drive(file,end,blows,1)).widest,{},`${file}, ${end>0?'tail':'nose'}: ${what}`)
  }
})

test('Two bumps of a race open neither the lid nor the bonnet of any car',async()=>{
  for(const file of [...sports,...others])for(const end of [1,-1]){
    const {widest}=await drive(file,end,[[0,4.7],[2.9,3.8]],1.5)
    assert.deepEqual(Object.keys(widest).filter(name=>name!=='coda'&&name!=='muso'),[],file+': one corner of a bumper at the most')
  }
})

test('The touches of one crash count as its strongest, a second crash counts again',async()=>{
  const once=await drive('2',1,[[0,6],[.12,5.5],[.3,6]],1),twice=await drive('2',1,[[0,6],[1,6]],1)
  assert(!('baule' in once.widest),'6 m/s do not break the lock of the lid');assert('baule' in twice.widest,'the second blow of 6 does')
  const {now}=await drive('2',-1,[[0,13]],1);assert('muso' in now&&'cofano' in now,'a hard hit takes bumper and bonnet as before: '+JSON.stringify(now))
})

test('A lid that has lost its lock nods, it does not stand up in front of the rear window',async()=>{
  for(const file of ['2','coupe','sedan','3']){
    const {now,widest}=await drive(file,1,[[0,13]],4)
    if(!('baule' in now))continue // (this body has no lid of its own)
    assert(now.baule<=.2,`${file}: ${now.baule.toFixed(2)} rad to stay`);assert(widest.baule<.6,`${file}: ${widest.baule.toFixed(2)} rad for a moment`)
  }
  assert('baule' in (await drive('2',1,[[0,13]],1)).now,'and it does open')
})

test('The lid under a wing whose feet stand on the body stays shut, or goes whole, with the very first blow too',async()=>{
  for(const file of ['0','1']){
    for(const dv of [8,13,18])assert(!('baule' in (await drive(file,1,[[0,dv]],1)).widest),`${file} at ${dv} m/s`)
    const hard=await drive(file,1,[[0,24]],1);assert.equal(hard.now.baule,'off',file);assert(!('baule' in hard.widest),file+': it never hangs')
  }
})
