import test from 'node:test'
import assert from 'node:assert/strict'
import {CREST,FOOT,FACE,straggleGLSL,bankLift} from '../src/neve.js'
import {PAVE} from '../src/route.js'

test('the ploughed bank begins at the edge of the pavement and rises outward',()=>{
  assert.ok(FOOT<PAVE&&PAVE<CREST)
  assert.ok(FACE>0&&FACE<3)
  // the mesh of the verge starts a hand inside the edge: flush with the road there
  const from=+bankLift.match(/smoothstep\((\d+\.\d+)/)[1]
  assert.ok(from>=PAVE-.06&&from<PAVE)
})
test('its foot strays by whole waves in 1024 m and by less than a hand',()=>{
  const waves=[...straggleGLSL.matchAll(/s\*(\d*\.\d+)/g)].map(m=>+m[1]*1024/(2*Math.PI))
  assert.equal(waves.length,4)
  for(const n of waves)assert.ok(Math.abs(n-Math.round(n))<1e-3,'cut at the wrap: '+n)
  // the two outer waves only: the sines inside them merely shift the phase
  const reach=[...straggleGLSL.matchAll(/(?<!\d)(\.\d+)\*sin\(s/g)].reduce((a,m)=>a+ +m[1],0)
  assert.ok(reach>.1&&reach<.25)
})
