import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// The places, poles and stone parapets of the real roads (src/real-luoghi.js,
// arredo.js, muretti.js), one process per road as in real-routes.test.js.
// (with the farm stand on four of them)
const places={ny23a:51,ny9n:25,ny86:19,ny73:0,ny218:14,whiteface:1}
for(const id of Object.keys(places))test('places of '+id,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/luoghi-check.mjs',id],{encoding:'utf8',maxBuffer:1e8}))
  assert.deepEqual(r.warnings,[])
  assert.equal(r.places,places[id],'every listed place finds its building')
  assert.equal(r.broken,0,'finite geometry')
  assert.equal(r.lost,0,'every sign fits the atlas')
  assert.ok(r.vertices<2.8e6,'vertex budget '+r.vertices) // (Palenville and Tannersville hold the most. Half of it is the third level of all houses and street things, drawn within 38 m of the car only: 1,512,000 on Dec 22)
  assert.ok(r.lampsOk)
  assert.equal(r.trees,0,'trees keep off the poles')
  assert.ok(r.near>5,'poles stand clear of the pavement '+r.near)
  assert.ok(r.low>4.7,'wires clear the road '+r.low)
  if(id==='whiteface'||id==='ny218')assert.ok(r.masonry>4000,'stone parapets')
})
