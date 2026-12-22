import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.__route='ny73';globalThis.location={search:''}
const {Orme}=await import('../src/orme.js')
// The belt of pressed grass (src/orme.js) is wrapped round: a texel must know for which square of the world it was written.
const strips=o=>Array.from({length:o.n},(_,i)=>({u:[...o.pos.slice(24*i,24*i+24)].filter((_,k)=>k%4===0),v:[...o.pos.slice(24*i,24*i+24)].filter((_,k)=>k%4===1),id:o.how[24*i+3],way:o.how[24*i+1],at:o.how[24*i+2]}))
test('a strip in the open lies once on the belt',()=>{
  const o=new Orme();o.now=100;o.press(10,20,11,20)
  const [s,...more]=strips(o);assert.equal(more.length,0);assert.equal(s.id,0);assert.ok(Math.abs(s.way)<1e-6);assert.equal(s.at,100)
  assert.ok(Math.min(...s.u)>9/64&&Math.max(...s.u)<12/64&&Math.min(...s.v)>19/64&&Math.max(...s.v)<21/64)
})
test('over the seam it is drawn on both sides, each with the number of its own square',()=>{
  const o=new Orme();o.now=1;o.press(-.4,5,.4,5)
  const s=strips(o);assert.equal(s.length,2);assert.deepEqual(s.map(q=>q.id),[(-1*3)&63,0])
  assert.ok(Math.abs(s[0].u[0]-s[1].u[0]-1)<1e-6)
})
test('nothing is pressed by a jump, by standing still or without weight',()=>{
  const o=new Orme();o.now=1;o.press(0,0,40,0);o.press(3,3,3,3);o.press(1,1,2,1,.14,0);assert.equal(o.n,0)
})
test('more strips than fit are dropped, not written past the end',()=>{
  const o=new Orme();o.now=1;for(let i=0;i<400;i++)o.press(10+i*.01,20,11+i*.01,20)
  assert.ok(o.n*24<=o.pos.length)
})
