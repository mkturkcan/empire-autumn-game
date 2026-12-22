// The water of the real roads (acqua, torrente, cascate, ormeggi), built
// without a GPU: one process per road, because route.js reads the road once.
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'

const build=route=>new Promise((done,fail)=>execFile(process.execPath,['--input-type=module','-e',`
globalThis.__route=${JSON.stringify(route)};globalThis.location={search:'',href:'http://x/'};console.warn=()=>{}
const {loadAcqua}=await import('./src/acqua.js'),{real,farHeight}=await import('./src/route.js')
const a=loadAcqua({clock:{value:3}}),out={none:!a}
if(a){
  let bad=0,meshes=0
  a.root.traverse(o=>{const g=o.geometry;if(!g)return;meshes++;for(const k in g.attributes)for(const v of g.attributes[k].array)if(!Number.isFinite(v)){bad++;break}})
  const c=a.streams?.courses||[]
  Object.assign(out,{bad,meshes,lakes:a.lakes.length,wanted:real.lakes?.length||0,courses:c.length,falls:a.streams?.falls.groups.length||0,
    uphill:c.filter(r=>r.p.some((p,i)=>i&&p[1]>r.p[i-1][1]+.06)).length,
    back:c.filter(r=>r.tau.some((t,i)=>i&&!(t>=r.tau[i-1]))).length,
    aground:(a.boats?.lane?.p||[]).filter(([x,z])=>farHeight(x,z)>-1).length,ships:a.boats?.ships.length||0,docks:a.boats?.docks||0,
    fast:0})
  if(a.boats){a.boats.update({x:0,z:0},40);const p=a.boats.navi.map(v=>v.toArray());a.boats.update({x:0,z:0},41);out.fast=a.boats.navi.filter((v,i)=>Math.hypot(v.x-p[i][0],v.y-p[i][1])>14).length}
}
console.log('@'+JSON.stringify(out))`],{cwd:new URL('..',import.meta.url),maxBuffer:1<<24},(e,o)=>e?fail(e):done(JSON.parse(o.split('@').at(-1)))))

test('Every real road builds sound water: lakes, downhill rivers, falls, boats afloat',async()=>{
  const ids=['ny9n','ny218','ny73','ny86','ny23a'],all=await Promise.all(ids.map(build))
  all.forEach((w,i)=>{
    const id=ids[i]
    assert.equal(w.bad,0,id+': a vertex is not a number')
    assert.equal(w.uphill,0,id+': a river runs uphill')
    assert.equal(w.back,0,id+': time runs backward along a river')
    assert.equal(w.lakes,w.wanted,id+': a lake is missing')
    assert.equal(w.aground,0,id+': the boat lane crosses land')
    assert.equal(w.fast,0,id+': a boat outruns a speedboat')
    assert.ok(w.courses>0&&w.falls>0,id+': no running water')
  })
  assert.ok(all[0].docks>20&&all[0].ships===3,'Lake George has its docks and boats')
  assert.equal(all[1].ships,3,'the Hudson has its traffic')
})
test('The fictional road keeps its own water',async()=>{assert.equal((await build('strada')).none,true)})
// OSM draws the Ausable through solid rock there; tools/real-water.mjs moves it
// back into the channel of the survey. Before, a gorge began 8 m from the lane.
test('In Wilmington Notch the river keeps to its bed and leaves the car park level ground',async()=>{
  const w=await new Promise((done,fail)=>execFile(process.execPath,['--input-type=module','-e',`
globalThis.__route='ny86'
const {real,terrainHeight,altitude,otherRoad}=await import('./src/route.js'),at={}
for(const r of real.rivers)if(r.width>9)for(const q of r.pts){const o=otherRoad(q[0],q[2],-1e9,0,60),d=Math.round(o.d/20)*20;if(o.dist<59&&d>=9360&&d<=9620)(at[d]??=[]).push(o.dist)}
const drop=[];for(let d=9582;d<=9600;d+=3)for(const l of [7,10,13])drop.push(altitude(d)-terrainHeight(d,l))
console.log('@'+JSON.stringify({at,drop:Math.max(...drop)}))`],{cwd:new URL('..',import.meta.url),maxBuffer:1<<24},(e,o)=>e?fail(e):done(JSON.parse(o.split('@').at(-1)))))
  const mid=d=>w.at[d].reduce((a,b)=>a+b,0)/w.at[d].length
  assert.ok(mid(9400)>13&&mid(9400)<20,'at d 9400 the river runs 16 m from the road, not '+mid(9400).toFixed(0))
  assert.ok(mid(9600)>33&&mid(9600)<44,'at d 9600 it runs 39 m from the road, not '+mid(9600).toFixed(0))
  assert.ok(w.drop<1.2,'the car park at d 9590 lies '+w.drop.toFixed(1)+' m below the road')
})
