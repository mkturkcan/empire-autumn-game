import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// The wide 20 m ground (real-far.js) waits under the ground beside the road. At
// Storm King it came out in front of the rock wall as one smooth plane.
for(const [id,a,b] of [['ny218',2880,3120],['whiteface',6560,6720]])test('no wide ground in front of the hill, '+id+' d'+a,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/tiefe-check.mjs',id,a,b],{encoding:'utf8',maxBuffer:1e8}).trim().split('\n').pop())
  assert.ok(r.points>10000)
  assert.ok(r.worst<-5,'it lies only '+(-r.worst)+' m down at '+r.where)
})
