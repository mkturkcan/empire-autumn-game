// The woods beside a real road reach as far where it heads east or west as where it heads north, and nothing is sown twice where two stretches lie side by side.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.__route='whiteface';globalThis.location={search:''}
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const {CHUNK,LENGTH,roadPoint,heading,offRoad}=await import('../src/route.js')
const {scatter,STRIDE}=await import('../src/scatter.js')
const {suolo}=await import('../src/suolo.js')
const {away}=await import('../src/vicinanza.js')

const TREES=[0,1,2,3,4,17] // (17: a tree that exists as a card only)
const trees=c=>{const r=scatter(c),out=[];for(let k=0;k<r.length;k+=STRIDE){const id=Math.round(r[k+19]);if(TREES.includes(id))out.push({id,x:r[k+12],y:r[k+13],z:r[k+14]})}return out}
// metres to the road, measured, not looked up
const far=(p,c)=>{let m=1e9;for(let d=Math.max(0,c*CHUNK-160);d<=Math.min(LENGTH,(c+1)*CHUNK+160);d+=4){const q=roadPoint(d,0);m=Math.min(m,Math.hypot(q.x-p.x,q.z-p.z))}return m}
const dense=(list,a,b)=>{let n=0;for(const c of list)for(const p of trees(c)){const m=far(p,c);if(m>=a&&m<b)n++}return n/(2*list.length*CHUNK*(b-a))*1000}

test('A slope beside a road that heads east is as densely wooded as one beside a road that heads north',()=>{
  // Two groups of pieces at the same height above the sea, in the closed fir forest.
  const all=[...Array(Math.floor(LENGTH/CHUNK)).keys()].slice(40,82),east=all.filter(c=>Math.abs(Math.sin(heading((c+.5)*CHUNK)))>.8).slice(0,6),north=all.filter(c=>Math.abs(Math.sin(heading((c+.5)*CHUNK)))<.45).slice(0,6)
  assert(east.length>=4&&north.length>=4,'whiteface has both')
  for(const [a,b] of [[60,100],[100,145]]){
    const e=dense(east,a,b),n=dense(north,a,b)
    assert(e>.6*n&&e>25,`${a} to ${b} m: ${e.toFixed(0)} trees on 1000 square metres beside a road to the east, ${n.toFixed(0)} beside one to the north`)
  }
})

test('A tree far from the road stands on the drawn ground, off every stretch of road, and belongs to the stretch it is nearest to',()=>{
  for(const c of [66,79]){
    const list=trees(c).filter(p=>far(p,c)>40);assert(list.length>300)
    for(const p of list.filter((_,i)=>i%5===0)){
      const sunk=suolo(p.x,p.z)-p.y
      assert(sunk>-.2&&sunk<3.2,`foot ${sunk.toFixed(2)} m under the ground`)
      assert(offRoad(p.x,p.z,3))
      assert(far(p,c)<away(p.x,p.z)+12,'nearer to another stretch')
    }
  }
})
