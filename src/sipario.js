// Sipario • what lies outside a view is not walked.
// three.js visits every object of the scene in every pass: it asks each LOD for
// its distance and tests the sphere of each mesh. The houses and landmarks along
// 13 km of road are 1500 objects, and with six passes a frame that was a quarter
// of the main thread's frame; renewing their matrices, which never change, was
// almost as much again.
// Here each direct child of such a root has one sphere and one layer mask. For
// every pass the root shows three.js only the children the camera may see; those
// then go through the usual tests. Same draws in the same order, same picture.
// If something in there ever moves, set userData.moves=true on the root's child.
import * as T from 'three'

const one=new T.Sphere()
export class Sipario{
  constructor(scene,roots){
    this.frustum=new T.Frustum()
    this.vp=new T.Matrix4()
    this.roots=roots.filter(Boolean).map(root=>{
      const q={root,all:root.children,n:-1,list:[],seen:[],shut:false}
      const walk=root.updateMatrixWorld
      root.updateMatrixWorld=()=>{
        this.open()
        if(q.all!==root.children||q.n!==root.children.length){walk.call(root,true);this.survey(q)}
        else for(const c of q.list)if(c.moves)c.o.updateMatrixWorld(true)
      }
      return q
    })
    // three.js calls these two around the walk (WebGLRenderer.render).
    scene.onBeforeRender=(r,s,camera)=>this.draw(camera)
    scene.onAfterRender=()=>this.open()
  }
  survey(q){
    q.all=q.root.children;q.n=q.all.length
    q.list=q.all.map(o=>{
      const sphere=new T.Sphere().makeEmpty(),moves=!!o.userData.moves
      let mask=0,free=moves
      o.traverse(m=>{
        if(m.isLight||m.isSprite){mask=-1;free=true}
        if(!(m.isMesh||m.isLine||m.isPoints))return
        mask|=m.layers.mask
        if(!m.frustumCulled){free=true;return}
        const b=m.boundingSphere===undefined?m.geometry:m
        if(!b.boundingSphere)b.computeBoundingSphere()
        sphere.union(one.copy(b.boundingSphere).applyMatrix4(m.matrixWorld))
      })
      // A hair of room, so that rounding never hides what three.js would draw.
      sphere.radius+=.01+.0001*Math.abs(sphere.radius)
      return {o,sphere,mask,free,moves}
    })
  }
  draw(camera){
    this.open()
    const f=this.frustum,mask=camera.layers.mask
    f.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),T.WebGLCoordinateSystem,camera.reversedDepth)
    for(const q of this.roots){
      if(!q.root.visible)continue
      if(q.all!==q.root.children||q.n!==q.root.children.length)q.root.updateMatrixWorld()
      const seen=q.seen
      let n=0
      for(const c of q.list)if(c.mask&mask&&(c.free||f.intersectsSphere(c.sphere)))seen[n++]=c.o
      seen.length=n
      q.root.children=seen
      q.shut=true
    }
  }
  open(){for(const q of this.roots)if(q.shut){q.root.children=q.all;q.shut=false}}
}
