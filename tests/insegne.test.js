import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// Every sign of the six real roads: the lettering measured against its board
// (inside it, legible against it, not squeezed, no phrase cut off, no board
// left out), and the board against what it hangs on: something behind all of
// it, and from somewhere on the road nothing before it. One process per road.
for(const [id,texts,looked] of [['ny23a',220,140],['ny9n',130,75],['ny86',100,50],['ny73',14,6],['ny218',95,55],['whiteface',12,4]])test('signs of '+id,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/insegne-check.mjs',id],{encoding:'utf8',maxBuffer:1e8}).trim().split('\n').pop()),where=': '+r.where.join('; ')
  assert.ok(r.texts>=texts&&r.looked>=looked,'signs found: '+r.texts+' texts, '+r.looked+' boards by the road')
  assert.equal(r.full,0,'boards left out for want of room')
  assert.equal(r.text,0,'lettering that does not fit'+where)
  assert.equal(r.loose,0,'boards that hang on nothing'+where)
  assert.equal(r.hidden,0,'boards covered by their own house'+where)
})
