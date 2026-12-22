import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roads,skies,roadSuns,skyLabel} from '../src/meridiana.js'
import {addLamp,clearLamps,lamps,lampLevel} from '../src/lumi.js'
import {filmGLSL,filmSet} from '../src/pellicola.js'
import * as T from 'three'
import {raggiGLSL,raggiUniforms,aimRays} from '../src/raggi.js'

const rad=180/Math.PI
test('every real road has three suns above the horizon, the golden hour low',()=>{
  for(const id of Object.keys(roads)){
    const {rot}=JSON.parse(readFileSync(new URL(`../public/real/${id}.json`,import.meta.url),'utf8')),suns=roadSuns(id,rot)
    for(const sky of skies){
      const s=suns[sky],el=s.el*rad
      assert.ok(el>5&&el<36,`${id} ${sky}: ${el.toFixed(1)} degrees up`)
      assert.match(skyLabel(id,sky),/^[A-Z][a-z -]+ \d{1,2}:\d{2} [AP]M$/)
      assert.ok(!/\d/.test(s.label),'the name carries no time, the menu adds it')
    }
    assert.ok(suns.sunset.el*rad<15,`${id}: golden hour`)
    assert.ok(suns.sunset.el<suns.afternoon.el)
  }
})
test('lamps: usual values per kind, bad positions are refused, off in sunshine',()=>{
  clearLamps()
  const post=addLamp({x:1,y:4,z:2}),win=addLamp({x:0,y:2,z:0,kind:'window',dir:[0,3],power:2})
  assert.equal(addLamp({x:NaN,y:0,z:0}),null)
  assert.equal(lamps.length,2)
  assert.ok(post.radius>win.radius&&post.power>0)
  assert.deepEqual([win.dx,win.dz],[0,1])
  assert.equal(lampLevel(0,0),0)
  assert.equal(lampLevel(1,0),1)
  assert.ok(lampLevel(.3,0)<.4&&lampLevel(0,1)>.4)
  clearLamps();assert.equal(lamps.length,0)
})
test('film: the leaks between the layers keep greys grey',()=>{
  const rows=[...filmGLSL.matchAll(/dot\(c,vec3\(([.\d]+),([.\d]+),([.\d]+)\)\)/g)].map(m=>m.slice(1).map(Number)).slice(-3)
  assert.equal(rows.length,3)
  for(const r of rows)assert.ok(Math.abs(r[0]+r[1]+r[2]-1)<1e-9,r.join())
  assert.ok(rows[1][0]>rows[2][0]*2,'red leaks into green, not into blue: orange, never pink')
  assert.ok(filmSet.saturation<1.3)
})
test('rays: every uniform has a value, and beams stand only in air that holds something',()=>{
  const names='shadeFar shadeFarVP shadeFarPixel sun sunPick lightTile terrainLightMap terrainLightRect terrainLightSize mistLift'.split(' '),sun=new T.Vector3(.4,.35,-.7).normalize(),pick=new T.Vector3(0,1,0),car=new T.Object3D()
  const rig=Object.fromEntries(names.map(k=>[k,{value:k==='sun'?sun:k==='sunPick'?pick:k==='shadeFarVP'?new T.Matrix4():0}])),u=raggiUniforms(rig)
  for(const [,,list] of raggiGLSL.matchAll(/uniform (\w+) ([\w,]+);/g))for(const k of list.split(','))assert.ok(u[k],k)
  const cam=new T.PerspectiveCamera();cam.position.set(3210,512,-4870);cam.lookAt(3210,511,-4879);cam.updateMatrixWorld();car.position.copy(cam.position).y-=1.3;car.updateMatrixWorld()
  const air=()=>{aimRays(u,cam,car);return u.bruma.value.toArray()}
  assert.deepEqual(air(),[0,0,0],'a dry afternoon has none')
  assert.ok(Math.abs(u.eyeOver.value-1.3)<1e-6)
  pick.set(0,0,1);assert.deepEqual(air(),[0,0,0],'nor has the evening')
  pick.set(1,0,0);const dawn=air();assert.ok(dawn.every(v=>v>0&&v<=1),'the misty morning')
  pick.set(0,1,0);rig.mistLift.value=1;assert.ok(air().every(v=>v>0&&v<=.3601),'faint after rain')
})
