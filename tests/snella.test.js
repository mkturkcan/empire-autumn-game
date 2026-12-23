import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'

// (the light game on a strong Mac: the address says so, before the modules are read)
globalThis.document={createElement:()=>({getContext:()=>null}),documentElement:{}}
globalThis.location={search:'?route=ny23a&lite=1&rich=1',hostname:'localhost'}
const {chioma}=await import('../src/chioma2.js')
const {cespo}=await import('../src/cespo.js')
const {GroveView,snello}=await import('../src/grove-view.js')
const {FRONDA,LEGNA,AGHI,RESTO,LEGNO,PIEGA,stretta,AMPIA,STUOIA,CESPI,folla,ampio,fronde,resta}=await import('../src/cambio.js'),{spesa}=await import('../src/borsa.js')
const leafy=[0,1,2].map(chioma),mat=new T.MeshBasicMaterial(),VIEW={limbs:18.3,crown:64,density:.935,stone:188,verge:1.16}

test('A slim leaf tree has two triangles per spray, both sides of every twig and no corner of its own',()=>{
  assert(snello.on)
  for(const g of leafy){
    const slim=g.userData.snella,all=g.index.array,info=g.attributes.info,vento=g.attributes.vento,legno=g.userData.legno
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
    // leaves alone, all of them; then fewer and fewer twigs, by their numbers
    assert.equal(slim.foglie.length,sprays*6)
    assert(slim.foglie.every(i=>info.getX(i)>1.5))
    let last=slim.foglie.length
    for(const l of slim.rade){
      assert(l.length<last&&l.length>0);last=l.length
      const has=new Set(l)
      for(const i of slim.foglie)assert.equal(has.has(i),vento.getW(i)%1<=l.fino)
    }
  }
})

test('A crown thins out in one order: nothing comes back, and what is gone stays gone',()=>{
  for(const leaf of [true,false]){
    let last=resta(0,leaf);assert(last>=1)
    for(let u=.01;u<=1;u+=.01){const k=resta(u,leaf);assert(k<=last+1e-9,`${leaf} at ${u}`);last=k}
    assert(resta(1,leaf)<1e-6)
  }
})

// a straight road with trees on both sides, and a car that drives along it
function wood(ids,n,wide,geometry=(id,mid)=>mid?leafy[id].userData.middle:leafy[id]){
  let seed=7;const R=()=>(seed=seed*16807%2147483647)/2147483647
  const parent=new T.Group(),sets=Array(26).fill(null)
  for(const id of ids){
    const at=Array.from({length:n},()=>[(R()<.5?-1:1)*(5+wide*R()),-160*R(),.3+R(),(R()-.5)*6])
    for(const mid of [0,1]){
      const m=new T.InstancedMesh(geometry(id,mid),mat,n);m.setColorAt(0,new T.Color());m.name='tree'
      at.forEach(([x,z,s,phase],i)=>{const e=m.instanceMatrix.array,k=i*16;e[k]=e[k+5]=e[k+10]=s;e[k+3]=phase;e[k+7]=mid?1:2;e[k+11]=.5;e[k+12]=x;e[k+14]=z;e[k+15]=1})
      m.count=m.total=m.short=n;parent.add(m);sets[id+(mid?18:0)]=m
    }
  }
  return sets
}
const player={value:new T.Vector3()},cam=new T.PerspectiveCamera(52,16/9,.1,2000),eye=new T.Frustum()
function drive(sets,to,each){
  const view=new GroveView(sets,player,{depth:mat,color:mat})
  for(let z=0;z>-to;z-=.45){
    player.value.set(1.8,0,z);cam.position.set(1.8,2.1,z+6.2);cam.lookAt(1.8,1.6,z-8);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    view.update(cam,VIEW,z===0,false)
    eye.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    each(view,z)
  }
}
const triangles=view=>view.streams.reduce((n,b)=>n+(b?.liste??[]).reduce((n,l)=>n+(l?l.mesh.count*l.tri:0),0),0)

test('What the vertex program still shows of a near leaf tree is always in its list, and its middle form is there',()=>{
  const sets=wood([0,1,2],320,22),used=Array(7).fill(0);let least=9,most=0
  drive(sets,120,(view,z)=>{
    least=Math.min(least,folla.value.y);if(folla.value.y>stretta()+.04)most=Math.max(most,triangles(view)) // (at its floor the share cannot give way any more)
    for(const id of [0,1,2]){
      const has=new Map(),middle=new Set(),rade=leafy[id].userData.snella.rade
      view.streams[id].liste.forEach((l,c)=>{const a=l.mesh.instanceMatrix.array;for(let i=0;i<l.mesh.count;i++){has.set(a[i*16+12]+'|'+a[i*16+14],c);used[c]++}})
      for(const l of view.streams[id+18].liste)if(l){const a=l.mesh.instanceMatrix.array;for(let i=0;i<l.mesh.count;i++)middle.add(a[i*16+12]+'|'+a[i*16+14])}
      const m=sets[id].instanceMatrix.array
      for(let i=0;i<sets[id].total;i++){
        const k=i*16,s=m[k+5],r=Math.min(1,Math.max(.32,s*2.6)),d=Math.hypot(m[k+12]-1.8,m[k+14]-z)
        if(!eye.containsPoint(new T.Vector3(m[k+12],6*s,m[k+14])))continue
        // (the same shares of the way as in vegetation.js: of the leaves and of the wood)
        const u=([a,b],f)=>(d+.39*m[k+3]*r-a*r*f)/((b-a)*r*f),leaves=u(FRONDA,folla.value.y),limbs=u(LEGNA,folla.value.x),key=m[k+12]+'|'+m[k+14],list=has.get(key)
        if(view.streams[id].via?.[i]||view.streams[id+18].via?.[i])continue // (behind others)
        if(leaves<1-1e-6)assert(list!==undefined,'a near tree is missing at '+d)
        if(list===1||list===2)assert(d>=PIEGA[1],'without its fold too near')
        if(list>2)assert(limbs>=RESTO-1e-6,'only leaves, but its wood is still seen')
        if(list>3)assert(resta(Math.min(1,Math.max(0,leaves)),true)<=rade[list-4].fino+1e-6,'a twig is missing that still has leaves')
        if(limbs>0&&leaves<1)assert(middle.has(key),'no middle form')
      }
    }
  })
  assert(used.slice(1).every(n=>n>20),used.join(' '))
  assert(RESTO>=LEGNO[1])
  // so many trees do not fit: their detail ends nearer, and not one triangle more than the picture may have (but for the last metres while the border creeps)
  assert(least>=stretta()&&least<1,'share '+least)
  assert(most>.8*spesa.value&&most<1.15*spesa.value,'triangles '+most)
})

test('Where few trees stand they keep their form as far as the table allows, and never nearer than before where many do',()=>{
  drive(wood([0,1,2],12,40),20,()=>{})
  assert.equal(folla.value.y,AMPIA);assert.equal(ampio.value,AMPIA);assert.equal(fronde.value.w,AMPIA)
  drive(wood([0,1,2],900,30),40,()=>assert(ampio.value>=1&&folla.value.y>=stretta()))
  assert.equal(ampio.value,1)
  // (the last of a near crown is gone before its card begins, vegetation.js woodRange)
  assert(FRONDA[1]<.8*VIEW.crown&&AGHI[1]<.8*VIEW.crown)
})

test('A shrub stands in the list as far as it is drawn, beyond the border of the trees',()=>{
  const n=400,g=cespo(0),m=new T.InstancedMesh(g,mat,n),sets=Array(26).fill(null),parent=new T.Group();m.setColorAt(0,new T.Color());m.name='shrub'
  for(let i=0;i<n;i++){const e=m.instanceMatrix.array,k=i*16;e[k]=e[k+5]=e[k+10]=1;e[k+12]=i&1?4:-4;e[k+14]=-i;e[k+15]=1}
  m.count=m.total=m.short=n;parent.add(m);sets[14]=m
  drive(sets,10,(view,z)=>{const a=view.streams[14].mesh,far=Math.max(...Array.from({length:a.count},(_,i)=>z-a.instanceMatrix.array[i*16+14]));assert(far>CESPI[1]-2,'last shrub at '+far)})
  assert(CESPI[0]>VIEW.crown*AMPIA)
})

test('A mat of spruce near the summit is every second bough, wider, with the same attributes',()=>{
  const g=chioma(4).userData.middle,m=g.userData.stuoia
  assert(m.index.count/3<320&&m.index.count/3>150)
  assert.deepEqual(Object.keys(m.attributes),Object.keys(g.attributes))
  for(const k in m.attributes)assert.equal(m.attributes[k].itemSize,g.attributes[k].itemSize)
  for(let i=0;i<m.attributes.vento.count;i++)assert.equal(Math.floor(m.attributes.vento.getZ(i)+1e-4)%2,0)
  assert(STUOIA>60)
})
