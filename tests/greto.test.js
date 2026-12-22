import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// The banks of the Ausable in Wilmington Notch (src/greto.js), in a process of
// its own because the road is chosen at import.
test('the far bank in the Notch is wood, the river is not',()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/greto-check.mjs'],{encoding:'utf8',maxBuffer:1e8}).trim().split('\n').pop())
  assert.ok(r.river,'the module knows the river')
  assert.equal(r.odd,0,'spots without a finite distance or water level')
  assert.ok(r.far>200&&r.wood>r.far*.6,'wood on '+r.wood+' of '+r.far+' spots across the water')
  assert.ok(r.wet>100&&r.wetAsWood<r.wet*.1,'the river itself counted as wood on '+r.wetAsWood+' of '+r.wet+' spots')
})
