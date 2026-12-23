import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {BoxGeometry,Mesh,MeshBasicMaterial,Object3D,PerspectiveCamera,Vector3} from 'three'
import {Passaggio,portata,misura} from '../src/cambio.js'
import {profiles} from '../src/fidelity.js'
import {apparecchio} from '../src/leggero.js'

const source=f=>fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8')

test('both levels of a house stand only inside the band, and one of them always does',()=>{
  const car={value:new Vector3()},cam=new PerspectiveCamera(),box=()=>new Mesh(new BoxGeometry(20,6,30),new MeshBasicMaterial())
  const fine=box(),coarse=box(),l=new Passaggio({playerPos:car}).pair(fine,coarse,118,165);l.updateMatrixWorld()
  portata.value=1
  let both=0
  for(let d=0;d<400;d+=1){
    car.value.x=d;l.update(cam)
    assert.ok(fine.visible||coarse.visible,`nothing stands at ${d} m`)
    // every point nearer than the band is covered by the fine level, every point beyond it by the coarse one
    if(d<118-l.r)assert.ok(!coarse.visible,`two levels at ${d} m`)
    if(d>165+l.r)assert.ok(!fine.visible,`two levels at ${d} m`)
    both+=fine.visible&&coarse.visible
  }
  assert.ok(both>=165-118&&both<=165-118+2*l.r+2,`${both} m with two levels`)
})

test('what comes after nothing is an empty place, and the reflection takes the coarse level',()=>{
  const car={value:new Vector3(10,0,0)},l=new Passaggio({playerPos:car}).pair(new Mesh(new BoxGeometry(4,2,4)),null,62,95),cube=new Object3D(),face=new PerspectiveCamera()
  Object.defineProperty(cube,'type',{value:'CubeCamera'});cube.add(face);l.updateMatrixWorld()
  l.update(new PerspectiveCamera());assert.ok(l.levels[0].object.visible)
  l.update(face);assert.ok(!l.levels[0].object.visible)
})

test('the bands get shorter with the preset, never to nothing',()=>{
  let last=0
  for(const p of profiles.slice(1)){misura(p);assert.ok(portata.value>=last,p.label);assert.ok(portata.value>=.6&&portata.value<=1,p.label);last=portata.value}
  portata.value=1
})

test('a phone keeps the fine parts of a house on the card only while the car is near',()=>{
  const was=apparecchio.leave,car={value:new Vector3()},m=new Mesh(new BoxGeometry(20,4,20)),l=new Passaggio({playerPos:car}).pair(m,null,62,95),eye=new PerspectiveCamera();let gone=0
  m.geometry.addEventListener('dispose',()=>gone++);l.position.set(1000,0,0);l.updateMatrixWorld(true)
  const at=x=>{car.value.x=x;l.update(eye);l.update(eye)}
  try{
    at(1000);at(0);assert.equal(gone,0,'a computer keeps them')
    apparecchio.leave=150
    assert.ok(!(car.value.x=0,l.presso()),'far away it is not sent at the start');assert.ok((car.value.x=950,l.presso()))
    at(1000);assert.equal(gone,0);at(1200);assert.equal(gone,0,'just out of sight it stays');at(1400);assert.equal(gone,1);at(1500);assert.equal(gone,1,'once is enough')
    at(1000);at(1400);assert.equal(gone,2,'it comes back and leaves again')
    const index=m.geometry.index,all=index.array;index.array=new all.constructor(0);at(1000);at(1400);assert.equal(gone,2,'what the page no longer has cannot be sent again');index.array=all
  }finally{apparecchio.leave=was}
})

test('every program that changes its level by dots has all of it',()=>{
  // (left out in one place, a wall would stand twice or not at all, or its dots would stand still and show)
  for(const f of ['real-casa.js','real-siepi.js']){
    const t=source(f),n=s=>t.split(s).length-1
    assert.ok(n('vCambio=cambia(')>=1,f+': the vertex program')
    assert.equal(n('${cambioFragment}'),n('\n  cambia();'),f+': a fragment program that never asks')
    assert.ok(/uniforms[=:]\{\.\.\.u,trapasso,portata/.test(t),f+': its uniforms')
  }
})

test('leaves and needles of near trees come and go whole, not in dots',()=>{
  assert.match(source('fogliame.js'),/bool pezzo\(float n\)/)
  assert.match(source('fogliame.js'),/pezzo\(fract\(seed/)
  // (a shoot has one number: the mesh lets it go in the vertex program at the moment the picture of the bough shows it)
  const needles=source('aghi.js')
  assert.equal(needles.split('${turno}').length-1,2,'both programs count the shoots alike')
  assert.match(needles,/turno\(fract\(vento\.w\),info\.z,pick\)/)
  assert.match(needles,/pezzo\([^\n]*turno\(/)
  // Two patterns that know nothing of each other: with shares 1-u and u a crown keeps its density through the change.
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,N=2e5,a=.6
  const cover=u=>{let n=0;for(let i=0;i<N;i++){let open=1;for(let k=0;k<4;k++){if(rnd()<a*(1-u)/4)open=0;if(rnd()<a*u/4)open=0}n+=1-open}return n/N}
  const ends=cover(0);for(const u of [.25,.5,.75,1])assert.ok(Math.abs(cover(u)-ends)<.02,`a crown at ${u} covers ${cover(u).toFixed(3)} instead of ${ends.toFixed(3)}`)
})
