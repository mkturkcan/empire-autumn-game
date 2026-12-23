import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {models,indexOf,localTint,fetchFleet,fleetKey,modelOf} from '../src/fleet.js'
import {lineup,rimessa} from '../src/motor.js'
import {setup} from '../src/chassis.js'
import {resetTraffic} from '../src/traffic.js'

const file=name=>new URL('../public/models/'+name+'.car',import.meta.url)

test('The catalog maps every body to a physics class, a cockpit and packets on disk',()=>{
  // Player cars share their index with the lineup and setup tables.
  for(let i=0;i<lineup.length;i++){
    const m=models[i]
    assert.equal(m.physics,i)
    assert.ok(setup[i])
    assert.ok(m.base>=0&&m.base<3)
    if(rimessa.includes(i))assert.ok(existsSync(file(m.file)),m.file)
  }
  for(const [i,m] of models.entries()){
    if(!m.tardi||rimessa.includes(i))assert.ok(existsSync(file(m.file+'-lite')),m.file)
    assert.ok(lineup[m.physics]&&setup[m.physics])
    assert.ok(m.donor>=0&&m.donor<6)
    assert.ok(m.engine>=0&&m.engine<20)
  }
  assert.equal(modelOf(99),models[0])
})

test('Traffic draws American bodies most often and keeps the collision class of each',()=>{
  const count=models.map(()=>0)
  for(let d=0;d<23100;d+=43){
    const a={},b={}
    resetTraffic(a,d);resetTraffic(b,d)
    assert.deepEqual(a.traffic,b.traffic)
    for(const t of a.traffic){
      assert.equal(t.id,models[t.variant].physics)
      assert.equal(fleetKey(t),t.variant)
      assert.ok(typeof t.tint==='string'||t.tint>=0&&t.tint<=7)
      count[t.variant]++
    }
  }
  const total=count.reduce((a,b)=>a+b)
  for(const [i,m] of models.entries())if(m.traffic)assert.ok(count[i]>0,m.name)
  // Sports cars are a rare sight; pickups, crossovers and sedans dominate.
  assert.ok((count[0]+count[1]+count[2])/total<.08)
  const common=['sedan','suv','crew','trillium'].map(f=>count[models.findIndex(m=>m.file===f)])
  assert.ok(common.reduce((a,b)=>a+b)/total>.5,count.join(' '))
  for(let n=0;n<8;n++)assert.equal(localTint(0,0,n),n)
})

test('Traffic caching is indexed by the body shell and independent of the physics class',async()=>{
  const fleet=await fetchFleet((id,lite)=>({id,lite}))
  assert.equal(fleet.length,models.length)
  // (what comes late is asked for when somebody chooses it or meets it: renderer.js, lieve)
  assert(fleet.every((v,i)=>models[i].tardi?v===undefined:v.id===i&&v.lite))
  const a={id:0,variant:indexOf('3')},b={id:0,variant:0}
  assert.notEqual(fleet[fleetKey(a)],fleet[fleetKey(b)])
})
