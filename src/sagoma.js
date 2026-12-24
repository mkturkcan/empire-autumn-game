import * as T from 'three'
import {castDirection} from './light.js'
import {shadowTarget} from './sun-cache.js'
import {lite,apparecchio} from './leggero.js'

// The car's own shadow on itself: the wing on the deck, the mirrors on the
// doors, the body on its wheels. The road's shadow atlas has texels of a few
// centimetres and lifts its receivers clear of them, so it never sees these.
// This map is drawn in the car's own frame and rides with it: a straight road
// costs nothing, a bend one depth pass each time the sun has moved by a third
// of a degree against the car.
const HALF=2.75,SIZE=lite?apparecchio.maps[1]:1024,TURN=Math.cos(.35*Math.PI/180)
export const sagomaUniforms=()=>({sagomaMap:{value:null},sagomaVP:{value:new T.Matrix4()},sagomaOn:{value:0}})
export class Sagoma{
  constructor(u,r){
    this.u=u
    this.map=shadowTarget();this.map.setSize(SIZE,SIZE)
    // Clear it now: a car that starts under a bridge never draws the map, and
    // an unbound shadow sampler makes the whole body fail to draw.
    const old=r.getRenderTarget()
    r.setRenderTarget(this.map);r.clear();r.setRenderTarget(old)
    this.camera=new T.OrthographicCamera(-HALF,HALF,HALF,-HALF,1,13)
    this.material=new T.MeshDepthMaterial({side:T.DoubleSide});this.material.colorWrite=false
    this.mesh=new T.Mesh(new T.BufferGeometry(),this.material)
    this.mesh.frustumCulled=false;this.mesh.matrixAutoUpdate=false
    this.stage=new T.Scene();this.stage.add(this.mesh)
    this.sun=new T.Vector3();this.seen=new T.Vector3();this.lean=new T.Matrix4()
    this.local=new T.Matrix4();this.q=new T.Quaternion()
    u.sagomaMap.value=this.map.depthTexture
  }
  // Every frame, after the car has been posed. A dented shell is another mesh.
  update(r,car){
    const u=this.u,shell=car.shell,key=u.keyLight.value
    const on=car.visible&&shell.visible&&u.under.value<.5&&key.x+key.y+key.z>.35
    u.sagomaOn.value=on?1:0
    if(!on)return
    this.sun.copy(castDirection(u)).normalize().applyQuaternion(this.q.copy(car.quaternion).invert())
    const e=shell.matrix.elements,l=this.lean.elements
    const leaned=Math.abs(e[4]-l[4])+Math.abs(e[6]-l[6])+Math.abs(e[13]-l[13])
    const moto=shell.geometry.attributes.position.version // the lamp lids of the Strale (palpebre.js)
    if(this.shell!==shell||this.sun.dot(this.seen)<TURN||leaned>.012||moto!==this.moto){
      this.moto=moto;this.shell=shell;this.seen.copy(this.sun);this.lean.copy(shell.matrix)
      const c=this.camera
      c.position.copy(this.sun).multiplyScalar(7);c.position.y+=.62
      c.up.set(0,Math.abs(this.sun.y)>.95?0:1,Math.abs(this.sun.y)>.95?1:0)
      c.lookAt(0,.62,0);c.updateMatrixWorld()
      this.local.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
      this.mesh.geometry=shell.geometry;this.mesh.matrix.copy(shell.matrix);this.mesh.matrixWorldNeedsUpdate=true
      const old=r.getRenderTarget()
      r.setRenderTarget(this.map);r.clear();r.render(this.stage,c);r.setRenderTarget(old)
      this.drawn=(this.drawn??0)+1
    }
    u.sagomaVP.value.copy(car.matrixWorld).invert().premultiply(this.local)
  }
}
