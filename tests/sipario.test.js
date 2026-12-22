import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Sipario} from '../src/sipario.js'

// What WebGLRenderer.projectObject would put into its render list.
const walk=(scene,camera)=>{
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),T.WebGLCoordinateSystem,camera.reversedDepth)
  const drawn=[];let visits=0
  const visit=o=>{
    visits++
    if(!o.visible)return
    if(o.layers.test(camera.layers)){
      if(o.isLOD)o.update(camera)
      else if((o.isMesh||o.isLine||o.isPoints)&&(!o.frustumCulled||frustum.intersectsObject(o)))drawn.push(o.id)
    }
    for(const c of o.children)visit(c)
  }
  scene.onBeforeRender?.(null,scene,camera)
  visit(scene)
  scene.onAfterRender?.()
  return {drawn,visits}
}
const village=random=>{
  const root=new T.Group(),mat=new T.MeshBasicMaterial(),box=new T.BoxGeometry(12,6,9),far=new T.BoxGeometry(11,5,8)
  for(let i=0;i<160;i++){
    const lod=new T.LOD(),y=random()*300
    lod.position.set((random()-.5)*9000,y,(random()-.5)*9000)
    for(const [g,at] of [[box,0],[far,200]]){const m=new T.Mesh(g,mat);m.position.y=-y+random()*300;lod.addLevel(m,at)}
    lod.addLevel(new T.Object3D(),900)
    root.add(lod)
    if(i%3===0){const m=new T.Mesh(box,mat);m.position.set((random()-.5)*9000,random()*80,(random()-.5)*9000);m.layers.set(7);root.add(m)}
    if(i%40===0){const m=new T.Mesh(box,mat);m.position.set((random()-.5)*9000,0,0);m.frustumCulled=false;root.add(m)}
  }
  return root
}
const seeded=n=>()=>(n=Math.imul(n^n>>>15,2246822519)+1|0,(n>>>0)/4294967296)

test('The curtain leaves every pass the same draws in the same order and walks far fewer objects',()=>{
  const plain=new T.Scene(),scene=new T.Scene(),a=village(seeded(7)),b=village(seeded(7))
  plain.add(a);scene.add(b)
  new Sipario(scene,[b,null])
  scene.matrixWorldAutoUpdate=plain.matrixWorldAutoUpdate=false
  const shift=b.children[0].id-a.children[0].id,random=seeded(3)
  let full=0,less=0,draws=0
  for(let i=0;i<300;i++){
    const camera=i%5===4?new T.OrthographicCamera(-60,60,40,-40,1,400):new T.PerspectiveCamera([24,50,90][i%3],1.78,.2,[250,6600][i%2])
    if(i%4!==1)camera.layers.enable(7)
    if(i%29===28)camera.layers.set(3)
    camera.position.set((random()-.5)*8000,random()*200,(random()-.5)*8000)
    camera.lookAt((random()-.5)*8000,random()*100,(random()-.5)*8000)
    camera.updateMatrixWorld()
    plain.updateMatrixWorld();scene.updateMatrixWorld()
    const p=walk(plain,camera),q=walk(scene,camera)
    assert.deepEqual(q.drawn.map(id=>id-shift),p.drawn)
    full+=p.visits;less+=q.visits;draws+=p.drawn.length
  }
  assert(draws>2000)
  assert(less<full*.45,`${less} of ${full}`)
})

test('New children, moving children and a pass that broke off are all noticed',()=>{
  const scene=new T.Scene(),root=village(seeded(11)),mat=new T.MeshBasicMaterial(),box=new T.BoxGeometry()
  scene.add(root);new Sipario(scene,[root])
  const camera=new T.PerspectiveCamera(50,1.78,.2,900)
  camera.updateMatrixWorld();scene.updateMatrixWorld()
  const n=root.children.length
  scene.onBeforeRender(null,scene,camera)
  assert(root.children.length<n)
  // The pass threw before onAfterRender: the next update finds the whole list.
  scene.updateMatrixWorld()
  assert.equal(root.children.length,n)
  const late=new T.Mesh(box,mat);late.position.set(0,0,-20);root.add(late)
  const flag=new T.Mesh(box,mat);flag.position.set(0,0,500);flag.userData.moves=true;root.add(flag)
  scene.updateMatrixWorld()
  assert(walk(scene,camera).drawn.includes(late.id))
  assert(!walk(scene,camera).drawn.includes(flag.id))
  flag.position.z=-30
  scene.updateMatrixWorld()
  assert(walk(scene,camera).drawn.includes(flag.id))
  assert.equal(root.children.length,n+2)
})
