import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// Pull-offs and lots (route.js pianta, src/piazzali.js): one smooth edge on the
// ground, no ground through the pavement, cars wholly on it; and no village
// walk ends in the air (src/real-yard.js, src/cordoli.js). One process per road.
for(const id of ['ny23a','ny9n','ny86','ny73','ny218','whiteface'])test('pull-offs and lots of '+id,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/piazzali-check.mjs',id],{encoding:'utf8',maxBuffer:1e8}).trim().split('\n').pop()),dove=r.where.join('; ')
  assert.ok(r.places>=4,'pull-offs found')
  assert.ok(r.turn<16,'the edge is one smooth curve: '+dove)
  assert.ok(r.over<.035&&r.under>-.03,'the edge lies on the ground: '+dove)
  assert.ok(r.through<=0,'no ground through the pavement: '+dove)
  assert.equal(r.patches,0,'concrete and asphalt lie in each other: '+dove)
  assert.equal(r.wheels,0,'parked with a wheel off the lot: '+dove)
  assert.equal(r.askew,0,'parked askew')
  assert.equal(r.tilted,0,'parked on a slope')
  assert.equal(r.steep,0,'parked on a bank: '+dove)
  assert.equal(r.high,0,'walks that end in the air: '+dove)
})
