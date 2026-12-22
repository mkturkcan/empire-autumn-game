import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
// Where asphalt ends on asphalt there is a joint, not a step: streets, drives, lay-bys, lots and forecourts within 75 m of the road lie
// flush with what they run onto (src/raccordo.js, and the mouths in src/real-viali.js). Metres of edge that still stand higher than
// two and four centimetres, and the highest step within 25 m, for each road. Before Dec 22 there were up to 220 m over two centimetres.
// And no slab of a walk hangs free: under every edge that stands over what lies beside it there is a face (src/cordoli.js, src/real-yard.js).
// Before Dec 22 up to 540 m of them were open. One process per road, three at a time.
const run=promisify(execFile),most={ny9n:[45,14],ny73:[20,5],ny23a:[50,14],ny86:[40,12],ny218:[80,28],whiteface:[20,5]}
test('joints and slab edges of the pavings',{concurrency:3},async t=>{
  await Promise.all(Object.entries(most).map(([id,[two,four]])=>t.test(id,async()=>{
    const {stdout}=await run(process.execPath,['tests/gradini-check.mjs',id],{encoding:'utf8',maxBuffer:1e8}),r=JSON.parse(stdout.trim().split('\n').pop())
    assert.ok(r.over2<=two&&r.over4<=four&&r.near<=13,`${r.over2} m over 2 cm (${two}), ${r.over4} m over 4 cm (${four}), ${r.near} cm near the road (13): ${r.where.join('; ')}`)
    assert.ok(r.slabs>30&&r.free<=12&&r.slit<=5,`${r.free} m of slab edges without a face below them (12, most of them beyond the ends of the route), ${r.slit} m of slits (5): ${r.edges.join('; ')}`)
  })))
})
