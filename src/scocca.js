// Scocca • the panels of a car that come loose: both bumpers, the bonnet, the boot
// lid, the doors and the front wings. Each is a list of the body's own triangles,
// drawn as a mesh of its own that shares the dented vertices of the shell, so it
// looks exactly like the piece that was there. A blow opens it on its hinges or
// tears off one side; it swings, drags on the road with sparks, and flies off at
// the next blow or in the wind. The bonnet folds: its sheet keeps its length while
// the front edge is pushed back, so it buckles up in the middle (damage.js, piega).
// Behind the panels stand the crash beam, the radiator and the engine (ossatura.js).
// Real roads only; without a crash nothing of this exists on the graphics card.
import * as T from 'three'
import {advance,ballistic,release} from './debris.js'
import {pointVelocity} from './crash-bodies.js'
import {fugheOf} from './fughe.js'
import {modelOf} from './fleet.js'
import {clamp,smooth} from './route.js'
import {ossa,telaio} from './ossatura.js'
import {lamiera} from './poi.js'

const {abs,ceil,max,min,sign,sin,SQRT1_2}=Math
const V=T.Vector3,Q=T.Quaternion
const tables=new WeakMap()
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1)
const a0=new V(),b0=new V(),q0=new Q(),q1=new Q()
const camion=file=>/pickup|hauler/.test(file)

// The regions, from the cuts that the paint shader draws (fughe.js) or, for the
// three sports cars, from their own gaps. All in metres in the car's frame.
const proprie={0:[[-.7,.62,.62,.25],[1.34,.36,.42,.86],[.66,.66,-.86,.62],[.62,.72,1.5,0]],1:[[-.86,.5,.5,.25],[1.45,.36,.42,.84],[.6,.66,-1.0,.62],[.62,.7,1.6,0]],2:[[-.62,.56,.56,.27],[1.31,.36,.42,.84],[.6,.64,-.86,.62],[.62,.7,1.5,0]]}
export const nomi=['muso','coda','cofano','baule','portaL','portaR','parafL','parafR']
export function regioni(file,box,front,rear,radius){
  const t=fugheOf(file),F=t[0][3]?t:proprie[file]??proprie[0],[D,R,C,L]=F
  const truck=C[0]>1.1,muso=front-radius-.1,coda=rear+radius+.1,w=box.x
  const topF=truck?.8:C[0]<.8?C[0]-.05:C[0]*.66,topR=truck?.76:L[1]&&L[1]<2?(L[1]<.55?.54:L[1]-.03):.62
  // Every region is a box with a few slanting sides, so that the shader can cut along it (taglioGLSL):
  // a: side, inner x, lower y, front z; b: outer x, upper y, rear z, which glass belongs to it;
  // c: how the outer x grows toward the nose from the z after it, how it shrinks above 1.1 m, slope of the upper edge
  const zona=(s,x0,x1,y0,y1,z0,z1,vetro=0,cx=0,cz=0,cy=0,by=0)=>({a:[s,x0,y0,z0],b:[x1,y1,z1,vetro],c:[cx,cz,cy,by]})
  const belt0=R[3]>5?1.1:R[3],belt1=F[4]?.[0]||0,zone=[
    zona(0,-9,9,-9,topF,-9,muso),zona(0,-9,9,-9,topR,coda,9),
    zona(0,-9,C[3]+.01,C[0]-.03,9,box.z0+.06,C[2]+.01,1,C[1]-C[3],C[2]),
    truck?zona(0,-9,.86,.76,1.2,box.z1-.24,9):L[2]>0?zona(0,-9,L[0]+.01,L[1],9,L[2],9,1):zona(0,-9,min(L[0],.8)+.01,L[1],9,box.z1-.62,9,0,0,0,L[3]),
    ...[-1,1].map(s=>zona(s,.5,9,D[3],belt0,D[0],D[1],3,0,0,0,belt1)),
    ...[-1,1].map(s=>zona(s,w-.36,9,.2,C[0]+(truck?.2:.3),muso,D[0],2))]
  return [
    {name:'muso',side:0,hinge:s=>[s*w*.84,topF-.08,muso-.05]},
    {name:'coda',side:0,hinge:s=>[s*w*.84,topR-.08,coda+.05]},
    {name:'cofano',side:0,hinge:()=>[0,C[0]+(truck?.12:.2),C[2]]},
    {name:'baule',side:0,hinge:truck?()=>[0,.78,box.z1-.1]:L[2]>0?()=>[0,L[1]+.25,L[2]]:()=>[0,box.y-.12,box.z1-.6]},
    ...[-1,1].map(s=>({name:s<0?'portaL':'portaR',side:s,hinge:()=>[s*(w-.12),.6,D[0]]})),
    ...[-1,1].map(s=>({name:s<0?'parafL':'parafR',side:s,hinge:()=>[s*(w-.13),.6,D[0]-.02]}))
  ].map((p,k)=>({...p,zona:zone[k]}))
}
// How deep a point of the undented body lies in a region (m), below 0 outside. The same sum as in taglioGLSL.
export function dentro({a,b,c},x,y,z,m){
  if(m===1&&(b[3]===1||b[3]===2)||m===3&&b[3]===2)return -1
  const u=a[0]?x*a[0]:abs(x);let q=min(u-a[1],b[0]+c[0]*clamp((c[1]-z)/1.3,0,1)-c[2]*max(0,y-1.1)-u,y-a[2],z-a[3],b[2]-z)
  if(!(b[3]===3&&m===1))q=min(q,b[1]+c[3]*z-y)
  return q
}
const capo=(parts,x,y,z,m)=>{for(let k=0;k<parts.length;k++)if(dentro(parts[k].zona,x,y,z,m)>0)return k;return -1}
// Triangles, hinge and outline of every loose panel of one body; once per model.
// A crash cannot wait for 150,000 triangles: prepara() sorts them a few at a time
// while the drive is calm; pezzi() finishes what is missing at once.
function inizio(source,file){
  const {rest,front,rear}=source,box={x:0,y:0,z0:9,z1:-9}
  for(let i=0;i<rest.length;i+=3){const x=abs(rest[i]),y=rest[i+1],z=rest[i+2];if(x>box.x&&y<.75&&y>.4)box.x=x;if(y>box.y)box.y=y;if(z<box.z0)box.z0=z;if(z>box.z1)box.z1=z}
  box.x=min(box.x,1.06)
  const parts=file==='bus'?[]:regioni(file,box,front,rear,.335)
  // who owns a vertex: the first region it lies in, 255 none
  return {parts,box,at:0,v:0,di:new Uint8Array(rest.length/3).fill(255),lists:parts.map(()=>[]),pieni:parts.map(()=>[]),done:null}
}
function avanti(t,source,many){
  const {rest,ids,idx}=source,{parts,lists,pieni,di}=t
  if(t.v<di.length){
    const e=min(di.length,t.v+many);for(let v=t.v;v<e;v++){const k=capo(parts,rest[3*v],rest[3*v+1],rest[3*v+2],ids[2*v]);if(k>=0)di[v]=k}
    t.v=e;if(e<di.length||many<1e8)return false
  }
  const end=min(idx.length,t.at+3*many)
  // A triangle on the border belongs to both sides; each side draws its part of it (taglioGLSL),
  // so the edge runs along the gap and not along the teeth of the mesh.
  for(let i=t.at;i<end;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2],p=di[a],q=di[b],r=di[c]
    if(p===q&&q===r){if(p<255){lists[p].push(i);pieni[p].push(i)}else if(max(abs(rest[3*a]-rest[3*b]),abs(rest[3*a+2]-rest[3*b+2]),abs(rest[3*a]-rest[3*c]),abs(rest[3*a+2]-rest[3*c+2]),abs(rest[3*a+1]-rest[3*b+1]))>.2){
      // a big plain sheet of a traffic car may span a region without a corner in it
      const k=capo(parts,(rest[3*a]+rest[3*b]+rest[3*c])/3,(rest[3*a+1]+rest[3*b+1]+rest[3*c+1])/3,(rest[3*a+2]+rest[3*b+2]+rest[3*c+2])/3,ids[2*a]);if(k>=0)lists[k].push(i)
    }continue}
    if(p<255)lists[p].push(i)
    if(q<255&&q!==p)lists[q].push(i)
    if(r<255&&r!==p&&r!==q)lists[r].push(i)
  }
  t.at=end
  if(end<idx.length)return false
  t.done=parts.map((p,k)=>{
    const tri=new Uint32Array(lists[k]),full=new Uint32Array(pieni[k].length?pieni[k]:lists[k]),lo=[9,9,9],hi=[-9,-9,-9],n=full.length,step=ceil(n/900)
    for(let v=0;v<n;v+=step)for(let q=0;q<3;q++){const u=rest[3*idx[full[v]]+q];if(u<lo[q])lo[q]=u;if(u>hi[q])hi[q]=u}
    const center=new V(...lo.map((v,q)=>(v+hi[q])/2)),half=new V(...lo.map((v,q)=>(hi[q]-v)/2))
    return {...p,k,tri,full,center,half,contour:contorno(rest,idx,full,center)}
  })
  t.done.box=t.box;t.lists=t.pieni=t.di=null
  return true
}
// The outermost points of a piece in 26 directions, from its middle: what it lies and rolls on.
function contorno(pos,idx,tri,center){
  const n=tri.length,step=ceil(n/900),pick=new Set()
  if(n)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let l=-1;l<=1;l++){
    if(!i&&!j&&!l)continue
    let best=-1e9,at=0;for(let v=0;v<n;v+=step){const o=3*idx[tri[v]],d=i*pos[o]+j*pos[o+1]+l*pos[o+2];if(d>best){best=d;at=o}}
    pick.add(at)
  }
  const out=new Float32Array(pick.size*3);let c=0;for(const o of pick){out[c++]=pos[o]-center.x;out[c++]=pos[o+1]-center.y;out[c++]=pos[o+2]-center.z}
  return out
}
// One slice of the sorting; true when there is nothing left to do for this body.
export function prepara(source,file,many=9000){
  let t=tables.get(source.rest);if(!t){tables.set(source.rest,t=inizio(source,file));return false}
  if(t.done){if(t.box&&file!=='bus'&&!scheletri.has(file)){scheletro(file,t.box,source,false);return false}return true}
  return avanti(t,source,many)&&(file==='bus'||scheletri.has(file))
}
export function pezzi(source,file){
  let t=tables.get(source.rest);if(!t)tables.set(source.rest,t=inizio(source,file))
  if(!t.done)avanti(t,source,1e9)
  return t.done
}

const scheletri=new Map(),cantieri=new Map()
// The skeleton of a body, once per model: a slice at a time (subito false) or finished at once.
function scheletro(file,box,source,subito=true){
  let g=scheletri.get(file);if(g)return g
  let c=cantieri.get(file);if(!c)cantieri.set(file,c=ossa(box,source.front,source.rear,camion(file)))
  let r;do r=c.next();while(subito&&!r.done)
  if(r.done){scheletri.set(file,g=r.value);cantieri.delete(file)}
  return g
}

const moto=()=>({state:0,load:0,a:0,w:0,side:1,rest:0,since:0,mesh:null,body:null,pivot:new V()})
// How a panel gives way: loose at this change of speed (m/s), off at that one.
const soglie={muso:[4.4,12],coda:[4.4,12],cofano:[6.5,21],baule:[7,20],portaL:[6.5,14],portaR:[6.5,14],parafL:[8,17],parafR:[8,17]}
const orizzontale=name=>name==='muso'||name==='coda'

export class Scocca{
  constructor(panel){
    this.panel=panel;this.moti=null;this.loose=0;this.free=0;this.scrape=0;this.geo=[]
    this.spinta=0;this.fold=0;this.avanti=this.dietro=this.doveA=this.doveD=0
    // the bonnet's sheet: hinge z, length, how far its front is pushed back, crease;
    // and where the push is, how the crease runs, whether it is being drawn
    this.uniforms={piega:{value:new T.Vector4(-.9,1.2,0,.46)},piegaX:{value:new V()},
      // the regions, which of them are open, and the piece that is being drawn (-1 the shell)
      zonaA:{value:[...Array(8)].map(()=>new T.Vector4(0,9,9,9))},zonaB:{value:[...Array(8)].map(()=>new T.Vector4())},zonaC:{value:[...Array(8)].map(()=>new T.Vector4())},
      aperto:{value:new Float32Array(8)},aperti:{value:0},quale:{value:-1}}
  }
  get active(){return this.loose+this.free>0}
  // How much shorter the body is at its nose (0) or its tail (1): pushed in, or without its bumper. The dark under the car follows (impronta.js).
  corto(end){return (end?this.dietro:this.avanti)+(this.moti&&this.moti[end]?.state===3?.2:0)}
  parts(){
    if(this.list)return this.list
    const p=this.panel,d=p.car.data
    this.file=modelOf(d.model??d.variant??d.id).file
    this.list=pezzi(p.source,this.file)
    const {zonaA,zonaB,zonaC}=this.uniforms;this.list.forEach(({zona:{a,b,c}},k)=>{zonaA.value[k].set(...a);zonaB.value[k].set(...b);zonaC.value[k].set(...c)})
    return this.list
  }
  // A blow in the car's frame, after the shell has been dented.
  strike(f,hit,settled=false){
    if(!this.panel.car)return
    const dv=f.dv,parts=this.parts();if(!parts.length||dv<.3)return
    this.moti??=parts.map(moto);this.settled=settled
    const end=abs(f.nz),flank=abs(f.nx),nose=f.pz<-1.1&&f.nz<-.2,back=f.pz>1.1&&f.nz>.2
    const take=(k,dose,side)=>{
      const m=this.moti[k],p=parts[k];if(m.state>2||!p.tri.length)return
      const [a,b]=soglie[p.name];m.load+=dose
      if(m.state===0&&m.load>a)this.apri(k,side,dose)
      else if(m.state&&(m.load>b||dose>a*1.1&&m.since>.3))this.stacca(k,hit,f)
    }
    if(hit.scrape){
      // a long rub along a rail wears the corner of a bumper loose
      if(f.pz<-1.3)take(0,dv*.55+.02*min(20,abs(f.slip)),sign(f.px)||1);else if(f.pz>1.3)take(1,dv*.55+.02*min(20,abs(f.slip)),sign(f.px)||1)
      return
    }
    if(nose){
      const off=abs(f.px)>.3
      take(0,dv*(.6+.4*end),off?sign(f.px):f.px>=0?1:-1)
      if(end>.45){
        this.spinta=min(.5,this.spinta+f.crush*.9*end);this.uniforms.piegaX.value.x=clamp(f.px,-.7,.7)
        take(2,dv*end*(1-.35*smooth(.5,1,abs(f.px))),1)
        if(off||dv>14)take(f.px<0?6:7,dv*(off?1:.7),1)
        if(dv>17)take(f.px<0?7:6,dv*.62,1)
      }else if(flank>.5)take(f.px<0?6:7,dv*flank,1)
    }
    if(back){take(1,dv*(.6+.4*end),abs(f.px)>.3?sign(f.px):f.px>=0?1:-1);if(end>.45)take(3,dv*end,1)}
    if(flank>.6&&f.pz>-1.2&&f.pz<1)take(f.nx<0?4:5,dv*flank,1)
    if(flank>.6&&f.pz<=-.9&&!nose)take(f.nx<0?6:7,dv*flank,1)
    // a car that lands on its roof or its nose shakes everything open
    if(hit.ground&&dv>5)for(let k=2;k<6;k++)take(k,dv*.45*(.5+((k*7+Math.round(dv*10))%5)/5),1)
    this.schiaccia(f)
  }
  // The skeleton under the skin, as soon as something opens.
  shell(){
    if(this.telaio)return
    const {car,source}=this.panel,box=this.list.box,file=this.file
    const g=scheletro(file,box,source)
    if(!this.ossa){this.ossa=g.clone();this.ossa.boundingSphere=new T.Sphere(new V(0,.8,0),3.2);this.rest=g.attributes.position.array}
    if(this.avanti>0)this.piega(-1);if(this.dietro>0)this.piega(1)
    this.tela=telaio(this.panel.original.uniforms)
    this.telaio=new T.Mesh(this.ossa,this.tela);this.telaio.name='Under the panels'
    this.dress(this.telaio,car);car.shell.add(this.telaio);this.telaio.updateMatrixWorld(true)
  }
  vesti(material){for(const m of this.moti)if(m.mesh&&m.mesh.material!==material)m.mesh.material=material}
  dress(mesh,car){mesh.layers.mask=car.shell.layers.mask;mesh.renderOrder=car.shell.renderOrder;mesh.receiveShadow=mesh.castShadow=false}
  // The front (or the rear) is shorter now: the parts in it are pushed together, most where it was hit.
  schiaccia(f){
    const end=abs(f.nz);if(end<.4||f.crush<.03)return
    const s=sign(f.nz);if(s<0){this.avanti=min(.56,this.avanti+f.crush*.92*end);this.doveA=f.px}else{this.dietro=min(.56,this.dietro+f.crush*.92*end);this.doveD=f.px}
    if(this.ossa)this.piega(s)
  }
  piega(s){
    const {z0,z1}=this.list.box,a=this.ossa.attributes.position,r=this.rest,p=a.array,L=1.25,push=s<0?this.avanti:this.dietro,px=s<0?this.doveA:this.doveD
    for(let i=0;i<p.length;i+=3){
      const x=r[i],y=r[i+1],depth=s<0?r[i+2]-z0:z1-r[i+2];if(depth>L)continue
      const k=push*(1-.62*smooth(.1,1.5,abs(x-px)))*(1-max(0,depth)/L)
      // no two parts give way alike: each hand's breadth goes its own way, sheets come to lie in folds
      p[i+2]=r[i+2]-s*k*(1+.07*sin(x*13+y*17+depth*9));p[i+1]=y+k*(.13*sin(x*8+depth*6)+.035*sin(depth*27+x*5));p[i]=x+k*.045*sin(y*15+depth*21)
    }
    a.needsUpdate=true
  }
  apri(k,side,dose){
    const {panel}=this,p=this.list[k],m=this.moti[k],{geometry,car}=panel
    this.shell()
    // its triangles leave the shell's list and get one of their own
    const main=geometry.index,a=main.array,own=new Uint32Array(p.tri.length*3)
    // (from the untouched list: a neighbour may have taken a border triangle's place already)
    const src=panel.source.idx;let n=0;for(const i of p.tri){own[n++]=src[i];own[n++]=src[i+1];own[n++]=src[i+2]}
    for(const i of p.full)a[i+1]=a[i+2]=a[i]
    this.uniforms.aperto.value[k]=1;this.uniforms.aperti.value=1
    main.clearUpdateRanges();main.needsUpdate=true
    let g=this.geo[k];if(!g){g=this.geo[k]=new T.BufferGeometry();g.attributes=geometry.attributes;g.boundingSphere=geometry.boundingSphere;g.setIndex(new T.BufferAttribute(own,1))}
    else{g.index.array.set(own);g.index.needsUpdate=true}
    const mesh=m.mesh=new T.Mesh(g,lamiera.fit(panel.material)?panel.material:panel.original);mesh.name='Loose '+p.name;mesh.frustumCulled=false;this.dress(mesh,car)
    const {piegaX,quale}=this.uniforms
    mesh.onBeforeRender=()=>{piegaX.value.z=.25;quale.value=k;panel.material.uniformsNeedUpdate=true}
    mesh.onAfterRender=()=>{piegaX.value.z=0;quale.value=-1;panel.material.uniformsNeedUpdate=true}
    if(p.name==='cofano'){
      const {piega}=this.uniforms,h=p.hinge(1)
      piega.value.set(h[2],p.half.z*2-.02,0,.44+.05*sin(dose));piegaX.value.y=.1*sin(dose*3.1)
      // drawn with the fold, the shell without: the same program and material
      mesh.onBeforeRender=()=>{piegaX.value.z=1;quale.value=k;panel.material.uniformsNeedUpdate=true}
      this.fold=0
    }
    car.shell.add(mesh);this.corredo(k,mesh)
    m.state=1;m.since=0;m.side=side||1;m.pivot.set(...p.hinge(-m.side))
    // how far it hangs or stands open
    const reach=2*p.half.x*.86,floor=p.center.y-p.half.y
    m.rest=orizzontale(p.name)?clamp(Math.asin(min(.6,(floor-.015)/reach)),.05,.45):p.name==='cofano'?clamp(.05+dose*.012,.08,.3):p.name==='baule'?.5:p.name[0]==='p'&&p.name[1]==='a'?.2+.012*dose:.34
    m.a=this.settled?m.rest:.02
    m.w=this.settled?0:p.name==='cofano'||p.name==='baule'?1+dose*.2:2+dose*.12
    this.loose++;this.pose(k)
  }
  // Wing, lip and skirts that were bolted on in the garage go with the panel they sit on.
  corredo(k,mesh){
    const kit=this.panel.car.kit,name=this.list[k].name,parti=kit?.geometry.userData.parti,want=name==='muso'?'lip':name==='baule'?'wing':null
    if(!parti||!want)return
    const q=parti.find(e=>e.name===want);if(!q||q.via)return
    const g=kit.geometry,index=g.index,own=index.array.slice(q.start,q.start+q.count)
    this.kit??=[];this.kit.push({g,q,own});q.via=true
    index.array.fill(index.array[q.start]??0,q.start,q.start+q.count);index.needsUpdate=true
    const h=new T.BufferGeometry();h.attributes=g.attributes;h.setIndex(new T.BufferAttribute(own.slice(),1));h.boundingSphere=g.boundingSphere
    const m=new T.Mesh(h,kit.material);m.name='Loose '+want;m.frustumCulled=false;this.dress(m,this.panel.car);mesh.add(m)
  }
  pose(k){
    const p=this.list[k],m=this.moti[k],{mesh,pivot,a,side}=m
    if(!mesh)return
    if(orizzontale(p.name)){
      // hangs by the other corner: down, and swung out in front or behind
      const s=side,aft=p.name==='muso'?-1:1
      q0.setFromAxisAngle(Z,-s*a);q1.setFromAxisAngle(Y,-s*aft*a*.85);q0.premultiply(q1)
    }else if(p.name==='cofano')q0.setFromAxisAngle(X,a)
    else if(p.name==='baule')q0.setFromAxisAngle(X,camion(this.file)?a*2.2:-a)
    else q0.setFromAxisAngle(Y,-p.side*a)
    mesh.quaternion.copy(q0)
    mesh.position.copy(pivot).sub(a0.copy(pivot).applyQuaternion(q0))
  }
  // From the hinge into the open.
  stacca(k,hit,f){
    const {panel,fx}=this,p=this.list[k],m=this.moti[k],{car}=panel;if(!fx?.stay)return
    if(m.state===0)this.apri(k,1,6)
    const mesh=m.mesh;car.shell.updateWorldMatrix(true,false);mesh.updateMatrix()
    const at=a0.copy(p.center).applyMatrix4(mesh.matrix).clone(),state=this.state,flat=p.name==='cofano'||p.name==='baule',b=m.body={...ballistic(),q:new Q(),axis:new V(),part:p,
      // as it is bent now, and it comes to rest on its flat side
      contour:contorno(panel.geometry.attributes.position.array,panel.source.idx,p.full,p.center),piatto:orizzontale(p.name)?Z:p.side?X:Y,
      width:p.half.x,length:p.half.z,thickness:p.half.y,gravity:9.81,drag:flat?.42:.24,elastic:.24,friction:.5,finish:.3,life:1e9,age:0,big:true,
      chip:{at:new V(),normal:new V(),tangent:new V(),left:9,power:0,ready:.05}}
    const speed=state?.vel??state?.speed??0,v=state?pointVelocity(car,state,at.x,at.z,hit?.speed!=null&&f?.dv>9?hit.speed*.5+speed*.5:undefined,at.y):new V()
    b.p.copy(at).applyMatrix4(car.shell.matrixWorld)
    b.q.setFromRotationMatrix(car.shell.matrixWorld).multiply(mesh.quaternion)
    b.v.copy(v).multiplyScalar(.86)
    const out=b0.set(p.side||(orizzontale(p.name)?m.side*.7:.2),p.name==='cofano'?1.5:.55,p.name==='coda'||p.name==='baule'?.8:p.name==='muso'?-.35:.1).transformDirection(car.shell.matrixWorld),force=clamp((f?.dv??6)*.16,.8,3.6)
    b.v.addScaledVector(out,force)
    b.axis.set(p.name==='cofano'?1:.3,p.side||.4,p.name==='cofano'?.15:.7).normalize();b.spin=(p.name==='cofano'?4.5:2.4)+force*1.3
    b.ground.rails=fx.rails;release(b,state?.d??0)
    mesh.removeFromParent();fx.stay.add(mesh);mesh.layers.mask=car.shell.layers.mask;m.state=3;this.loose--;this.free++
    if(k===2&&this.tela)this.tela.uniforms.scoperto.value=1 // the sky looks in where the bonnet was
    this.place(m)
  }
  place(m){
    const b=m.body,c=b.part.center;m.mesh.quaternion.copy(b.q);m.mesh.position.copy(b.p).sub(a0.copy(c).applyQuaternion(b.q))
  }
  // Swinging, dragging and flying. s: the state of the car it belongs to.
  step(fx,s,dt,field){
    this.fx=fx;this.state=s
    if(!this.moti||dt<=0)return
    if(this.fold<this.spinta){this.fold=min(this.spinta,this.fold+dt*(1.2+9*this.spinta));this.uniforms.piega.value.z=this.fold}
    if(!this.loose&&!this.free)return
    const car=this.panel.car,go=s.vel??s.speed??0,speed=abs(go),ax=clamp(s.ax||0,-25,25),ay=clamp(s.ay||0,-25,25),shake=sin(fx.time*47)*smooth(3,25,speed),inside=!!fx.dentro&&car===fx.player?.car
    for(let k=0;k<this.moti.length;k++){
      const m=this.moti[k],p=this.list[k]
      if(m.state===3){
        const b=m.body;if(b.settled)continue
        b.age+=dt;advance(b,dt,field);if(b.age>9||b.age>=b.life)b.settled=true
        this.place(m);continue
      }
      if(!m.state||!car)continue
      m.since+=dt
      const n=ceil(dt/.009),h=dt/n,name=p.name
      for(let i=0;i<n;i++){
        let acc
        if(orizzontale(name))acc=(m.rest-m.a)*90-m.w*7+shake*9
        // under the sheet the wind lifts it, more the further it stands open
        else if(name==='cofano')acc=(m.rest-m.a)*(m.a>.9?6:26)-m.w*2.6+(go>0?.024*speed*speed*min(1,m.a*4):0)-ax*.5+shake*5
        else if(name==='baule')acc=(m.rest-m.a)*16-m.w*2.2+ax*.5-(go>0?.006*speed*speed:0)+shake*4
        else if(k>5)acc=(m.rest-m.a)*70-m.w*5+shake*16
        else acc=(m.rest-m.a)*5-m.w*1.6+p.side*ay*.55-ax*.7-(go>0?.012*speed*speed*m.a:0)+shake*3
        m.w+=acc*h;m.a+=m.w*h
        // seen from behind the wheel an open bonnet must not blind the driver
        const top=name==='cofano'?inside?.2:1.22:name==='baule'?1.1:k>5?.75:p.side?1.15:m.rest+.03
        if(m.a<.015){m.a=.015;m.w*=-.3}else if(m.a>top){m.a=top;m.w*=-.28}
      }
      this.pose(k)
      // the end that touches the road grinds
      if(orizzontale(name)&&speed>4&&m.a>m.rest*.8){this.scrape+=dt*speed*1.6;if(this.scrape>1){this.scrape%=1;fx.sfrega?.(car,s,m.side*p.half.x*.8,.03,p.center.z)}}
      // the wind takes an open bonnet, the road a bumper that drags too long
      if(name==='cofano'&&m.a>1.12&&speed>16&&m.since>.6||orizzontale(name)&&m.since>5+3*k&&speed>9||(k===4||k===5)&&m.since>9&&speed>12)this.stacca(k,null,null)
    }
  }
  // Nobody watched it break: on a rival out of sight everything hangs as it would by now.
  repair(){
    if(this.kit){for(const {g,q,own} of this.kit){g.index.array.set(own,q.start);g.index.needsUpdate=true;q.via=false}this.kit=null}
    if(this.moti){
      for(const m of this.moti)if(m.mesh){m.mesh.removeFromParent();m.mesh=null}
      if(this.loose||this.free){const index=this.panel.geometry.index;index.array.set(this.panel.source.idx);index.clearUpdateRanges();index.needsUpdate=true}
    }
    this.telaio?.removeFromParent();this.telaio=null;this.tela?.dispose();this.tela=null;this.moti=null;this.loose=this.free=0
    this.spinta=this.fold=this.avanti=this.dietro=0;this.uniforms.piega.value.z=0;this.uniforms.aperto.value.fill(0);this.uniforms.aperti.value=0
    if(this.ossa){this.ossa.attributes.position.array.set(this.rest);this.ossa.attributes.position.needsUpdate=true}
  }
  // The car mesh goes to somebody else, or comes back to this one.
  detach(){this.telaio?.removeFromParent();if(this.moti)for(const m of this.moti)if(m.mesh&&m.state<3)m.mesh.removeFromParent()}
  attach(car){
    if(this.telaio){for(const k in this.tela.uniforms)if(this.panel.original.uniforms[k])this.tela.uniforms[k]=this.panel.original.uniforms[k];car.shell.add(this.telaio)}
    if(this.moti)for(const m of this.moti)if(m.mesh&&m.state<3)car.shell.add(m.mesh)
  }
  // The attributes belong to the shell's geometry, which frees them itself.
  dispose(){this.repair();for(const g of this.geo)if(g){g.attributes={};g.dispose()}this.geo.length=0;this.ossa?.dispose();this.ossa=null}
}

// Sheet metal keeps its length: when the front edge of the bonnet is pushed back it
// buckles up along a crease. Vertex shader part for the damage material.
// Cuts the shell and the loose pieces along the gaps between the panels. orlo: 0 at the cut edge.
export const taglioGLSL=/*glsl*/`
  uniform vec4 zonaA[8],zonaB[8],zonaC[8];
  uniform float aperto[8],aperti,quale;
  float orlo;
  float zona(int k,vec3 p,float m){
    vec4 a=zonaA[k],b=zonaB[k],c=zonaC[k];
    if((m==1.&&b.w>.5&&b.w<2.5)||(m==3.&&b.w>1.5&&b.w<2.5))return -1.;
    float x=a.x==0.?abs(p.x):p.x*a.x;
    float q=min(min(x-a.y,b.x+c.x*clamp((c.y-p.z)/1.3,0.,1.)-c.z*max(0.,p.y-1.1)-x),min(min(p.y-a.z,p.z-a.w),b.z-p.z));
    return b.w>2.5&&m==1.?q:min(q,b.y+c.w*p.z-p.y);
  }
  void taglio(){
    orlo=1.;if(aperti<.5)return;
    float m=floor(vFinish.x+.5),e=1.;int di=-1;
    for(int k=0;k<8;k++){
      float q=zona(k,vLocal,m);
      if(q>0.){di=k;e=min(e,q);break;}
      if(aperto[k]>.5||quale>-.5)e=min(e,-q);
    }
    if(quale<-.5){if(di>=0&&aperto[di]>.5)discard;}
    else if(di!=int(quale+.5))discard;
    orlo=smoothstep(.001,.0075,e);
  }
`
export const piegaGLSL=/*glsl*/`
  uniform vec4 piega;
  uniform vec3 piegaX;
  void piegaCofano(){
    float back=piega.z*(1.-.45*smoothstep(.1,1.3,abs(restPoint.x-piegaX.x)));
    float L=piega.y,c=clamp(piega.w+piegaX.y*restPoint.x,.3,.65),s=(piega.x-restPoint.z)/L;
    float A=c*L,B=L-A,D=L-back;
    float ca=clamp((A*A+D*D-B*B)/(2.*A*D),0.,1.),cb=clamp((B*B+D*D-A*A)/(2.*B*D),0.,1.);
    float a=acos(ca),b=acos(cb),t=max(s,0.);
    float over=smoothstep(c-.035,c+.035,t),first=min(t,c)*L,second=max(t-c,0.)*L;
    vec3 dent=(position-restPoint)*vec3(.7,.3,.12);
    // small waves run across the sheet beside the crease
    float wave=.018*min(1.,back*4.)*sin(restPoint.x*11.+t*9.)*(1.-smoothstep(0.,.3,abs(t-c)));
    vec3 p=restPoint+dent;
    p.y+=first*sin(a)-second*sin(b)+wave;
    p.z=mix(restPoint.z,piega.x-first*cos(a)-second*cos(b),step(0.,s))+dent.z;
    float w=mix(a,-b,over);
    vec3 n=normal;n.yz=vec2(n.y*cos(w)-n.z*sin(w),n.y*sin(w)+n.z*cos(w));
    n.x+=.2*min(1.,back*4.)*cos(restPoint.x*11.+t*9.)*(1.-smoothstep(0.,.3,abs(t-c)));
    vFace=n;vNormal=mat3(modelMatrix)*n;
    vWorld=(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
    // bare metal and cracked lacquer along the crease
    float bent=(1.-smoothstep(.0,.09,abs(t-c)))*min(1.,back*5.);
    vCrease=max(vCrease,vec4(.75*bent,.9*bent,0.,0.));
    vCrease.zw=mix(vCrease.zw,vec2(restPoint.x*.9+.5,t)*vCrease.x,step(.01,bent));
  }
`
export {SQRT1_2}
