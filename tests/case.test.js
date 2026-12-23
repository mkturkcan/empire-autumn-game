import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// The houses and yards of the real roads (src/real-stile.js, real-dimora.js,
// real-opificio.js, real-yard.js, real-siepi.js), one process per road.
const roads={ny23a:{houses:140,kinds:15},ny9n:{houses:80,kinds:14},ny86:{houses:100,kinds:12},ny218:{houses:400,kinds:18}}
for(const [id,least] of Object.entries(roads))test('houses of '+id,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/case-check.mjs',id],{encoding:'utf8',maxBuffer:1e8,stdio:['ignore','pipe','ignore']}).trim().split('\n').pop())
  assert.equal(r.broken,0,'finite geometry')
  assert.equal(r.uv,0,'leaf sprays stay in the atlas and off the shadow layers')
  assert.equal(r.buried,0,'no floor under the ground')
  assert.equal(r.floating,0,'no house in the air')
  assert.equal(r.flat,0,'walls have a height')
  assert.equal(r.strada,0,'drives stop at the edge of the road')
  // no porch, step, pot or fence nearer to the edge line than the outline on
  // the map, nor than 1.2 m; the same for the shops and inns
  assert.equal(r.sporge.case,0,'houses keep to their outline '+r.sporge.dove.join(', '))
  assert.equal(r.sporge.cortili,0,'yards keep 1.2 m clear of the edge line '+r.sporge.dove.join(', '))
  assert.equal(r.sporge.luoghi,0,'places keep to their outline '+r.sporge.dove.join(', '))
  assert.ok(r.camini<=24,'chimneys smoking '+r.camini)
  assert.ok(r.houses>=least.houses,'houses '+r.houses)
  assert.ok(r.kinds>=least.kinds,'different styles '+r.kinds)
  assert.ok(r.lamps>r.houses*.8,'porch lamps '+r.lamps)
  assert.ok(r.smoke,'some chimneys smoke')
  // drawn within 200 m, beyond, and within 110 m of a cell. The simple form of
  // the houses past 150 m gave up a third of the detail; the hedges and heaps
  // on the lawns (real-giardini.js) took a little of it back. Cornwall-on-Hudson has 441 houses; gutters, vents,
  // roof pipes and doors with panels (gronde.js, infissi.js) brought its near level from .89 to 1.07 million.
  const t=r.tri;assert.ok(t.detail<1e6&&t.far<.15e6&&t.near<1.2e6&&t['Shrubs and hedges']<1.25e5,'triangle budget '+JSON.stringify(t))
})
