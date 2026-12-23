// Filare • the far tree line in static blocks, one per 80 m of road.
// The cards of a chunk never change, so they go to the GPU once, when the
// chunk comes into reach. The single list this replaces was filtered, written
// and copied again every 5.5 m: 23 000 cards in a buffer made for 80 000,
// about 1.5 ms of a frame each time (2 of 3 slow frames were these).
// The filters were only culling: distance, rear and near-tree limits are
// faded to nothing in the vertex shader (vegetation.js, proxy), so the image
// is the same. Blocks are culled by their sphere and drawn front to back, and
// inside a block from the road outward, so near crowns hide far ones early.
import * as T from 'three'
import {STRIDE} from './scatter.js'
import {CHUNK,roadPoint,real} from './route.js'
import {Riparo} from './riparo.js'
import {anzitempo} from './cambio.js'
// A half-grown hardwood: its card bends between foot and top, slim with a leader (crescita, vegetation.js). Drawn with two triangles it was a board cut off flat.
const giovane=(M,k)=>M[k+7]<12&&M[k+10]<.67

const NEAR=135 // reach of the cards in the cube map, the near shadow and the real roads' mirror
const STEP=2.5,RINGS=512,SMALL=150 // the light game: width of a ring of trees (m), their number, and from where on a card is a plain rectangle
export class Filare{
  constructor(host){
    this.host=host // the InstancedMesh whose geometry, material and order apply
    // {pre,color}: far crowns lay their depth first, like the near ones
    // (grove-view.js); overlapping cards then shade each pixel once.
    this.depth=null
    this.root=new T.Group()
    this.root.name='Filare • tree line'
    this.blocks=new Map()
    this.spare=[]
    this.total=0
    this.stamp=0 // changes with the blocks
  }
  // The light game (carte.js): the main view draws no blocks but one list of the trees that stand in it, nearest first. A card is cut out and coloured in the
  // same step, so what a nearer one hides must come later or it is coloured for nothing; and of the fourteen thousand trees in the blocks a third is in view.
  // Two draws with one program: cards with an outline drawn in to the painted crown, and farther out, where a crown is small, plain ones of two triangles.
  // pair {pre,color}: the same list with two programs, all depth first, as the blocks have it.
  schiera(carta,pair=null){
    this.carta=carta;this.seen={x:1e9,z:1e9,a:9,b:9,stamp:-1,snow:-1}
    const g=this.host.geometry,far=new T.BufferGeometry(),near=new T.BufferGeometry()
    near.setAttribute('position',new T.Float32BufferAttribute(g.attributes.position.array.slice(),3));near.setIndex(g.index)
    far.setAttribute('position',new T.Float32BufferAttribute([-.5,0,1,.5,0,1,.5,1,1,-.5,1,1],3));far.setIndex([0,1,2,0,2,3]) // (z 1: no outline)
    // (with two programs the far ones have two triangles as well: the first and the last row of the card, z 1 says that it goes round the whole crown, vegetation.js)
    const flat=pair?new T.BufferGeometry():null
    if(flat){
      for(const k in g.attributes){const a=g.attributes[k],n=a.itemSize,q=new a.array.constructor(4*n);q.set(a.array.subarray(0,2*n));q.set(a.array.subarray((a.count-2)*n,a.count*n),2*n);flat.setAttribute(k,new T.BufferAttribute(q,n,a.normalized))}
      flat.setIndex([0,1,2,2,1,3]);for(let i=0;i<4;i++)flat.attributes.position.setZ(i,1)
      flat.boundingSphere=g.boundingSphere;flat.boundingBox=g.boundingBox
    }
    this.list=(pair?[g,flat]:[near,far]).map((geo,i)=>{
      const m=new T.InstancedMesh(geo,pair?pair.color:carta,1);m.name=this.host.name+(i?' far':'');m.layers.mask=this.host.layers.mask;m.renderOrder=this.host.renderOrder+.1*i
      m.frustumCulled=m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.count=0;this.root.add(m)
      if(pair){const p=m.pre=new T.InstancedMesh(geo,pair.pre,1);p.name=m.name+' depth';p.layers.mask=m.layers.mask;p.renderOrder=1.6+.01*i;p.frustumCulled=p.matrixAutoUpdate=p.matrixWorldAutoUpdate=p.visible=false;this.root.add(p)}
      this.room(m,i?5000:2000);return m
    })
    this.at=new Uint32Array(RINGS+1);this.who=new Uint32Array(1<<15);this.ring=new Uint16Array(1<<15);this.order=new Uint32Array(1<<15);this.riparo=new Riparo()
  }
  room(m,n){
    m.instanceMatrix=new T.InstancedBufferAttribute(new Float32Array(16*n),16);m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*n),3)
    for(const a of [m.instanceMatrix,m.instanceColor])a.setUsage(T.DynamicDrawUsage)
    if(m.pre){m.pre.instanceMatrix=m.instanceMatrix;m.pre.instanceColor=m.instanceColor}
  }
  // cam: the camera of the main view. Its margins allow for 3 m and two degrees; after 2.6 m or one and a half the list is made anew. now: in any case.
  // (Half a millisecond on a free computer, 3 to 5 where the woods are dense and the processor is busy. After 2 m along the axes of the map it came in nearly
  // every picture of a fast drive.)
  // The angle of view breathes with the speed, by a hundredth of a degree in every picture: compared to the last digit it had this list made anew 45 times a
  // second, 3 to 5 ms each (Dec 22). Three tenths of a degree move the edge of the picture by a fifth of one, and the margin has room for half a degree more.
  gather(cam,now=false){
    if(!this.carta||!cam)return
    const e=cam.matrixWorld.elements,S=this.seen,u=this.carta.uniforms,x=e[12],z=e[14],l=Math.sqrt(e[8]*e[8]+e[10]*e[10])||1,fx=-e[8]/l,fz=-e[10]/l,steep=Math.abs(e[9])>.6
    if(!now&&S.stamp===this.stamp&&Math.abs(S.fov-cam.fov)<.3&&S.aspect===cam.aspect&&(x-S.x)*(x-S.x)+(z-S.z)*(z-S.z)<6.8&&fx*S.a+fz*S.b>.99966)return
    S.x=x;S.z=z;S.a=fx;S.b=fz;S.stamp=this.stamp;S.fov=cam.fov;S.aspect=cam.aspect
    const half=Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect/Math.max(.35,Math.sqrt(1-e[9]*e[9])))+.035,c=Math.cos(half),s=Math.sin(half)
    const range=u.woodRange.value,p=u.playerPos.value,last=range.w+3,odo=u.odometer.value,rear=u.woodRear.value+4,{at,ring}=this
    let n=0,b=0,yo=0;at.fill(0);this.stack??=[]
    for(const {mesh} of this.blocks.values()){
      if(!mesh.total)continue
      this.stack[b]=mesh
      const q=mesh.boundingSphere,o=q.center,ox=o.x-x,oz=o.z-z,r=q.radius+3
      if(!steep&&(Math.abs(ox*fz-oz*fx)*c-(ox*fx+oz*fz)*s>r||ox*fx+oz*fz<-r))continue
      const M=mesh.instanceMatrix.array
      for(let i=0,k=0;i<mesh.total;i++,k+=16){
        const X=M[k+12],Z=M[k+14],dx=X-x,dz=Z-z,f=dx*fx+dz*fz
        if(!steep&&(f<-12||Math.abs(dx*fz-dz*fx)*c-f*s>14))continue
        const px=X-p.x,pz=Z-p.z,near=Math.sqrt(px*px+pz*pz),delta=M[k+15]-odo
        if(near>last||delta>last||delta<-rear||M[k+11]<=.5&&near+3<(range.y-M[k+3])*anzitempo(M[k+10],M[k+11]))continue
        if(n>=this.who.length){const w=new Uint32Array(n*2),v=new Uint16Array(n*2);w.set(this.who);v.set(ring);this.who=w;this.ring=v;this.order=new Uint32Array(n*2);S.stamp=-1;return this.gather(cam)}
        const t=Math.min(RINGS-1,Math.sqrt(dx*dx+dz*dz)/STEP|0);this.who[n]=b<<20|i;ring[n++]=t;at[t+1]++;if(t>=SMALL/STEP&&giovane(M,k))yo++
      }
      b++
    }
    for(let t=0;t<RINGS;t++)at[t+1]+=at[t]
    const edge=at[SMALL/STEP],[A,B]=this.list,order=this.order,R=this.riparo,snow=(u.snowCover?.value??0)>.2,far=range.w*.8;let na=0,nb=0
    if((edge+yo)*16>A.instanceMatrix.array.length)this.room(A,Math.ceil((edge+yo)*1.4))
    if((n-edge)*16>B.instanceMatrix.array.length)this.room(B,Math.ceil((n-edge)*1.4))
    const am=A.instanceMatrix.array,ac=A.instanceColor.array,bm=B.instanceMatrix.array,bc=B.instanceColor.array
    for(let q=0;q<n;q++)order[at[ring[q]]++]=q
    R.aim(cam)
    for(let o=0;o<n;o++){
      const w=this.who[order[o]],mesh=this.stack[w>>>20],i=w&1048575,M=mesh.instanceMatrix.array,C=mesh.instanceColor.array,close=o<edge||giovane(M,i*16),m=close?am:bm,k=close?ac:bc
      let v=i*16;const X=M[v+12],Z=M[v+14]
      if(R.hides(X,M[v+13]-.84*M[v+10],Z,M[v+5]*1.04,M[v]))continue // (behind four crowns: riparo.js)
      // It covers others itself if it is there entirely and has its leaves.
      const code=M[v+11]>.5?M[v+11]-1:M[v+11],needle=M[v+7]>=12,px=X-p.x,pz=Z-p.z,near=Math.sqrt(px*px+pz*pz)
      if((M[v+11]>.5||near+M[v+3]>range.z)&&near<far&&(needle||!snow&&code<.39))R.stands(needle)
      let d=(close?na:nb)*16;for(let r=0;r<16;r++)m[d+r]=M[v+r]
      d=(close?na++:nb++)*3;v=i*3;k[d]=C[v];k[d+1]=C[v+1];k[d+2]=C[v+2]
    }
    A.count=na;B.count=nb;this.seenOf=n;R.open=S;for(const m of this.list)if(m.pre)m.pre.count=m.count
    for(const m of this.list)for(const a of [m.instanceMatrix,m.instanceColor])if(m.count){a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize);a.needsUpdate=true}
  }
  slot(n){
    // Reuse a block that fell behind; geometry objects are never disposed,
    // they share the vertex buffers of the host.
    let i=this.spare.findIndex(m=>m.instanceMatrix.count>=n)
    if(i>=0)return this.spare.splice(i,1)[0]
    const host=this.host,geo=new T.BufferGeometry()
    geo.index=host.geometry.index
    Object.assign(geo.attributes,host.geometry.attributes)
    const m=new T.InstancedMesh(geo,host.material,Math.max(1,Math.ceil(n/256)*256))
    m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count*3),3)
    m.name=host.name
    m.layers.mask=host.layers.mask
    m.renderOrder=host.renderOrder
    m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false
    m.boundingSphere=new T.Sphere()
    this.root.add(m)
    if(this.depth){
      const p=m.pre=new T.InstancedMesh(geo,this.depth.pre,1)
      p.instanceMatrix=m.instanceMatrix;p.instanceColor=m.instanceColor
      p.boundingSphere=m.boundingSphere
      p.name=host.name+' depth'
      p.layers.mask=host.layers.mask
      p.renderOrder=1.6
      p.matrixAutoUpdate=p.matrixWorldAutoUpdate=p.visible=false
      this.root.add(p)
    }
    return m
  }
  // rows: the id 17 records of one scatter packet (nature.js silhouettes).
  fill(k,rows){
    const n=rows.length/STRIDE,m=this.slot(n)
    const a=roadPoint(k*CHUNK),b=roadPoint((k+1)*CHUNK),ux=b.x-a.x,uz=b.z-a.z,ul=Math.hypot(ux,uz)||1
    const order=Array.from({length:n},(_,i)=>i),off=new Float32Array(n)
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity
    for(let i=0;i<n;i++){
      const j=i*STRIDE,x=rows[j+12],y=rows[j+13],z=rows[j+14]
      off[i]=Math.abs((x-a.x)*uz-(z-a.z)*ux)/ul
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z
    }
    order.sort((p,q)=>off[p]-off[q])
    const dst=m.instanceMatrix.array,col=m.instanceColor.array
    let tall=0
    for(let i=0;i<n;i++){
      const j=order[i]*STRIDE
      for(let r=0;r<16;r++)dst[i*16+r]=rows[j+r]
      col[i*3]=rows[j+16];col[i*3+1]=rows[j+17];col[i*3+2]=rows[j+18]
      tall=Math.max(tall,Math.hypot(rows[j],rows[j+1],rows[j+2]),Math.hypot(rows[j+4],rows[j+5],rows[j+6]))
    }
    for(const f of [m.instanceMatrix,m.instanceColor]){f.clearUpdateRanges();f.addUpdateRange(0,n*f.itemSize);f.needsUpdate=true}
    m.count=m.total=n
    if(m.pre)m.pre.count=n
    // Roots plus the crown above, its lean, and the card's half width.
    m.boundingSphere.center.set((x0+x1)/2,(y0+y1+tall)/2,(z0+z1)/2)
    m.boundingSphere.radius=n?Math.hypot(x1-x0,y1-y0+tall,z1-z0)/2+tall:0
    return m
  }
  // Keep the blocks begin..end; get(k) returns the scatter packet of a chunk.
  hold(begin,end,get,rows,eye){
    for(const [k,b] of this.blocks)if(k<begin||k>end||b.raw!==get(k)){
      b.mesh.visible=false;b.mesh.count=0
      if(b.mesh.pre)b.mesh.pre.visible=false
      this.spare.push(b.mesh);this.blocks.delete(k);this.stamp++
    }
    this.total=0
    for(let k=begin;k<=end;k++){
      let b=this.blocks.get(k)
      if(!b){const raw=get(k);this.blocks.set(k,b={raw,mesh:this.fill(k,rows(raw))});this.stamp++}
      const s=b.mesh.boundingSphere
      b.near=Math.hypot(s.center.x-eye.x,s.center.z-eye.z)-s.radius<NEAR
      this.total+=b.mesh.total
    }
  }
  // 0 main view, 1 road mirror, 2 cube map, 3 near shadow; far: every block.
  // Reflections of real roads end at 126 m (vegetation.js, CHIOMA). In the road mirror and on the car, too, the crowns
  // lay their depth first: shaded once per card they were half of what the wet road costs.
  select(pass,far=false){
    const all=far||pass===0||pass===1&&!real,lit=(pass===0||pass<3&&real)&&this.depth
    for(const {mesh,near} of this.blocks.values()){
      mesh.visible=mesh.total>0&&(all||near)
      mesh.material=lit?this.depth.color:this.host.material
      if(mesh.pre)mesh.pre.visible=!!lit&&mesh.visible
    }
    if(this.carta){
      const main=pass===0&&!far
      for(const m of this.list){m.visible=main&&m.count>0;if(m.pre)m.pre.visible=m.visible}
      if(main)for(const {mesh} of this.blocks.values()){mesh.visible=false;if(mesh.pre)mesh.pre.visible=false}
    }
  }
}
