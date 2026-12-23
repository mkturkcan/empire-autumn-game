import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'

// (the light game on a strong Mac: the address says so, before the modules are read)
globalThis.document={createElement:()=>({getContext:()=>null}),documentElement:{}}
globalThis.location={search:'?route=ny23a&lite=1&rich=1',hostname:'localhost'}
const {chioma}=await import('../src/chioma2.js')
const {GroveView,snello}=await import('../src/grove-view.js')
const {VICINO,LEGNO,FOGLIE,RESTO,QUARTO,PIEGA,STRETTA,STUOIA,folla}=await import('../src/cambio.js')
const leafy=[0,1,2].map(chioma)

test('A slim leaf tree has two triangles per spray, both sides of every twig and no corner of its own',()=>{
  assert(snello.on)
  for(const g of leafy){
    const slim=g.userData.snella,all=g.index.array,info=g.attributes.info,legno=g.userData.legno
    assert(slim.length<.64*all.length,'at least a third less')
    const corners=new Set(all);assert(slim.every(i=>corners.has(i)))
    // the four outer corners of every spray are still there
    const slimmed=new Set(slim)
    let sprays=0
    for(let i=legno;i<all.length;){
      const a=all[i],folded=all[i+6]===a+1;sprays++
      for(const c of folded?[0,2,3,5]:[0,1,2,3])assert(slimmed.has(a+c))
      i+=folded?12:6
    }
    // the last list: leaves only, of the boughs that go last
    const last=slim.foglie
    assert(last.length>.5*sprays*6&&last.length<.9*sprays*6)
    assert(last.every(i=>info.getX(i)>1.5&&(info.getZ(i)-.9)*5>=QUARTO-1e-6))
  }
})

test('What the vertex program still shows of a near leaf tree is always in its list, and its middle form is there',()=>{
  const parent=new T.Group(),mat=new T.MeshBasicMaterial(),sets=Array(24).fill(null),view={limbs:18.3,crown:64,density:.935,stone:188,verge:1.16}
  let seed=7;const R=()=>(seed=seed*16807%2147483647)/2147483647
  // a dense wood on both sides of a straight road
  for(const id of [0,1,2]){
    const n=260,at=Array.from({length:n},()=>[(R()<.5?-1:1)*(5+22*R()),-160*R(),.3+R(),(R()-.5)*6])
    for(const mid of [0,1]){
      const m=new T.InstancedMesh(mid?leafy[id].userData.middle:leafy[id],mat,n);m.setColorAt(0,new T.Color());m.name='tree'
      at.forEach(([x,z,s,phase],i)=>{const e=m.instanceMatrix.array,k=i*16;e[k]=e[k+5]=e[k+10]=s;e[k+3]=phase;e[k+7]=mid?1:2;e[k+12]=x;e[k+14]=z;e[k+15]=1})
      m.count=m.total=m.short=n;parent.add(m);sets[id+(mid?18:0)]=m
    }
  }
  const player={value:new T.Vector3()},view3=new GroveView(sets,player,{depth:mat,color:mat}),cam=new T.PerspectiveCamera(52,16/9,.1,2000),eye=new T.Frustum()
  const used=[0,0,0];let least=1
  for(let z=0;z>-120;z-=.45){
    player.value.set(1.8,0,z);cam.position.set(1.8,2.1,z+6.2);cam.lookAt(1.8,1.6,z-8);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    view3.update(cam,view,false,false);least=Math.min(least,folla.value)
    eye.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    for(const id of [0,1,2]){
      const has=new Map(),middle=new Set(),near=view3.streams[id],far=view3.streams[id+18]
      ;[near,near.far,near.fine].forEach((l,c)=>{const a=l.mesh.instanceMatrix.array;for(let i=0;i<l.mesh.count;i++){has.set(a[i*16+12]+'|'+a[i*16+14],c);used[c]++}})
      for(const l of [far,far.far]){const a=l.mesh.instanceMatrix.array;for(let i=0;i<l.mesh.count;i++)middle.add(a[i*16+12]+'|'+a[i*16+14])}
      const m=sets[id].instanceMatrix.array
      for(let i=0;i<sets[id].total;i++){
        const k=i*16,s=m[k+5],r=Math.min(1,Math.max(.32,s*2.6))*folla.value,d=Math.hypot(m[k+12]-1.8,m[k+14]-z)
        if(d>26||!eye.containsPoint(new T.Vector3(m[k+12],6*s,m[k+14])))continue
        // (the same share of the way as in vegetation.js)
        const cu=(d+.39*m[k+3]*r-VICINO[0]*view.limbs*r)/((VICINO[1]-VICINO[0])*view.limbs*r),key=m[k+12]+'|'+m[k+14],list=has.get(key)
        if(cu<FOGLIE[0]+FOGLIE[1]+FOGLIE[2])assert(list!==undefined,'a near tree is missing at '+d)
        if(list===2)assert(cu>=Math.max(LEGNO[1],FOGLIE[0]+FOGLIE[2]+FOGLIE[1]*QUARTO)-1e-6,'only leaves, but more is still seen')
        if(list===1)assert(d>=PIEGA[1],'without its fold too near')
        if(cu>0)assert(middle.has(key),'no middle form')
      }
    }
  }
  assert(used.every(n=>n>50),used.join(' '))
  assert(least>=STRETTA&&least<1,'in such a wood the border comes nearer')
  // no jump: from one list to the next at most a few hands' breadth
  assert(RESTO>=LEGNO[1])
})

test('A mat of spruce near the summit is every second bough, wider, with the same attributes',()=>{
  const g=chioma(4).userData.middle,m=g.userData.stuoia
  assert(m.index.count/3<320&&m.index.count/3>150)
  assert.deepEqual(Object.keys(m.attributes),Object.keys(g.attributes))
  for(const k in m.attributes)assert.equal(m.attributes[k].itemSize,g.attributes[k].itemSize)
  for(let i=0;i<m.attributes.vento.count;i++)assert.equal(Math.floor(m.attributes.vento.getZ(i)+1e-4)%2,0)
  assert(STUOIA>60)
})
