import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// The grass is sent to the card by an estimate (src/stima.js); where that says
// nothing, nothing grows. One process per road, as in luoghi.test.js.
for(const id of ['ny23a','ny9n','ny86','ny73','ny218','whiteface'])test('estimate of the grass on '+id,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/stima-check.mjs',id],{encoding:'utf8',maxBuffer:1e8}).trim().split('\n').pop())
  assert.equal(r.onRoad,0,'blades sent to the middle of the road')
  assert.ok(r.beside>1e3);assert.deepEqual(r.bare,[],'ground beside the road given up')
  assert.ok(r.kept>0);assert.equal(r.thin,0,'kept lawns are closed')
  assert.ok(r.wild>1e3);assert.equal(r.tidy,0,'room for weeds in fields and woods')
  assert.ok(r.same,'the remembered patches are the estimated ones')
})
