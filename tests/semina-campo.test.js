// The far forest of the light game reads the four noises of `fields` on the processor. The picture's own points are emptied once it has gone to the graphics card
// (sgombero.js): in version 11.4 the forest read those, and on some roads not one tree stood on the far slopes.
import test from 'node:test'
import assert from 'node:assert/strict'
import {campo} from '../src/semina.js'
import {frei} from '../src/frei.js'

test('the forest keeps its own copy of the noises',()=>{
  assert.equal(campo(null),null)
  assert.equal(campo({image:{width:1,height:1,data:new Uint8Array(4)}}),null) // (the placeholder)
  const w=16,h=16,data=Uint8Array.from({length:4*w*h},(_,i)=>(i*37)%251),read=campo({flipY:false,image:{data,width:w,height:h}}),before=Array.from(read(.31,.47))
  assert.ok(before.every(v=>v>0&&v<1),String(before))
  frei(data);assert.equal(data.length,0)
  assert.deepEqual(Array.from(read(.31,.47)),before)
  assert.equal(campo(null),read) // (there for whoever asks later)
})
