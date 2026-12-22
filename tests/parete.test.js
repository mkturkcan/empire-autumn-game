import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// Rock walls (src/parete.js, src/rupe.js), one process per road as in lastrico.test.js.
for(const id of ['ny218','ny73','ny23a','ny86'])test('rock walls of '+id,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/parete-check.mjs',id],{encoding:'utf8',maxBuffer:1e8}).trim().split('\n').pop())
  assert.ok(r.chunks>3,'this road has walls')
  assert.equal(r.broken,0,'chunks with numbers that are not finite or indices out of range')
  assert.equal(r.reach,0,'rock within the reach of a car: '+r.where.join('; '))
  assert.ok(r.open<8,'open edges in the skin: '+r.open)
  assert.ok(r.seams>100&&r.missing<4,r.missing+' of '+r.seams+' points at the seams between chunks do not meet')
  assert.ok(r.most<135000,'heaviest chunk '+r.most+' triangles')
  assert.ok(r.rims>100,'the soil has an edge above the rock')
  assert.ok(r.drawn>r.feet*.9,'where a wall has a foot it is drawn')
  assert.ok(r.chips>100,'small stones lie on its ledges')
  assert.equal(r.loose,0,'stones that lie nearer to the road than the wall')
  assert.ok(r.feet>20&&r.again<r.feet*.1,'the strip at the foot belongs to a wall')
})
