import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// Nothing grows on pavement: the road, pull-offs, lots, side streets, drives, sidewalks
// (src/lastrico.js). One process per road, as in luoghi.test.js.
for(const id of ['ny23a','ny9n','ny86','ny73','ny218','whiteface'])test('bare pavement of '+id,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/lastrico-check.mjs',id],{encoding:'utf8',maxBuffer:1e8}).trim().split('\n').pop())
  assert.equal(r.plants,0,'plants or stones on pavement: '+r.where.join('; '))
  assert.equal(r.open,0,'soil that ferns could root in under pavement')
  assert.ok(r.points>1e4,'soil lattice surveyed')
  assert.equal(r.aprons,0,'every pull-off counts as pavement')
})
