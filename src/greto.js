// Greto • the banks of a mapped river: how far a spot lies from the water's
// edge (metres, negative in the water) and how high the water stands there.
// The relief, the rock and the boulders of a bank ask here (rilievo.js,
// parete.js, detriti.js). So far for the West Branch of the Ausable beside
// NY-86, which runs through Wilmington Notch right under the road. No DOM.
import {real,routeName,realCover,sidePoint,terrainHeight,farHeight,ranges,towns} from './route.js'
import {kept} from './podere.js' // (first the lots, then the banks)
import {drawn} from './guado.js'

const SIZE=16,PAD=15
export const onRiver=routeName==='ny86'
const cells=new Map()
if(onRiver)for(const r of real?.rivers??[]){
  if((r.width??3)<8)continue
  const half=p=>(p[4]??r.width)/2 // (a point may carry a width of its own)
  for(let i=1;i<r.pts.length;i++){
    const a=r.pts[i-1],b=r.pts[i],q=[a[0],a[1],a[2],b[0]-a[0],b[1]-a[1],b[2]-a[2],half(a),half(b)-half(a)],w=Math.max(half(a),half(b))+PAD
    for(let u=Math.floor((Math.min(a[0],b[0])-w)/SIZE);u<=Math.floor((Math.max(a[0],b[0])+w)/SIZE);u++)for(let v=Math.floor((Math.min(a[2],b[2])-w)/SIZE);v<=Math.floor((Math.max(a[2],b[2])+w)/SIZE);v++){
      const k=u*65536+v;let l=cells.get(k);if(!l)cells.set(k,l=[]);l.push(q)
    }
  }
}
// e: metres from the edge (99: no river near), y: level of the water.
const out={e:99,y:0}
export function greto(x,z){
  out.e=99;out.y=0
  const l=cells.get(Math.floor(x/SIZE)*65536+Math.floor(z/SIZE))
  if(l)for(const q of l){
    const X=x-q[0],Z=z-q[2],t=Math.max(0,Math.min(1,(X*q[3]+Z*q[5])/(q[3]*q[3]+q[5]*q[5]||1))),e=Math.hypot(X-q[3]*t,Z-q[5]*t)-q[6]-q[7]*t
    if(e<out.e){out.e=e;out.y=q[1]+q[4]*t}
  }
  return out
}

// The land cover is drawn from squares of 30 m: in the gorge it calls both banks
// water, cliffs and forest included, and nothing grew there. What stands well
// above the river becomes land again, in the one map that trees, ground, grass
// and litter ask (as podere.js does for the lots): across the water the wood of
// the slope behind it, on the road's side brush, so that the river stays in view.
if(onRiver&&realCover){
  const c=realCover,v=c.v,cell=(x,z)=>{const i=Math.floor((x-c.x0)/c.step),j=Math.floor((z-c.z0)/c.step);return i<0||j<0||i>=c.w||j>=c.h?-1:j*c.w+i}
  const seen=new Set(),strip=[],OUT=70
  for(let d=0;d<=real.length;d+=8)for(const s of [-1,1]){
    let over=false,level=null
    const row=[]
    for(let l=6;l<=OUT;l+=5){const p=sidePoint(d,s*l),g=greto(p.x,p.z);if(g.e<0){if(level==null)over=l;level=g.y}row.push([l,cell(p.x,p.z)])}
    if(level==null)continue
    // the wood behind: how closed is it up there?
    let wood=12
    for(let l=OUT;l<=OUT+40;l+=10){const p=sidePoint(d,s*l),k=cell(p.x,p.z);if(k>=0&&(v[k]&15)===0){wood=Math.max(10,v[k]>>4);break}}
    for(const [l,k] of row){
      if(k<0||seen.has(k))continue
      const was=v[k]&15,far=l>over
      // (over there it also paints the strip of a road that is not there)
      if(was!==4&&!(far&&(was===1||was===2||was===6)&&!kept[k]&&!ranges(d,towns,7)&&terrainHeight(d,s*(l+6))-terrainHeight(d,s*l)>2.1))continue
      seen.add(k)
      const x=c.x0+(k%c.w+.5)*c.step,z=c.z0+(Math.floor(k/c.w)+.5)*c.step
      if(greto(x,z).e<1.5||drawn(x,z)<level+.7)continue
      v[k]=far?wood<<4:0x23
      // (scatter.js lends the road's strip the crowns of what stands 32 m
      // behind it: not across a river)
      if(far)strip.push([d,s,l])
    }
  }
  for(const [d,s,l] of strip)for(const b of [28,32,36]){if(l-b<7||ranges(d,towns,7))continue;const p=sidePoint(d,s*(l-b)),k=cell(p.x,p.z);if(k>=0&&!kept[k]&&[1,2,6].includes(v[k]&15)&&greto(p.x,p.z).e>0)v[k]=v[k]&0xf0|3}
}

// The same squares call the steep far shore of the Cascade Lakes marsh and hay
// meadow: no tree stood there, and slopes of thirty degrees lay in the sun as
// pale as dunes. What rises well above the lake, away from the road, is wood.
if(routeName==='ny73'&&realCover){
  const c=realCover,v=c.v,road=[],todo=[]
  for(let d=0;d<=real.length;d+=20){const p=sidePoint(d,0);road.push([p.x,p.z])}
  for(const lake of real.lakes??[]){
    if(!/Cascade/.test(lake.name??''))continue
    const o=lake.rings.find(r=>!r.hole)?.pts??[],xs=o.map(p=>p[0]),zs=o.map(p=>p[1]),at=(a,o)=>Math.floor((a-o)/c.step)
    if(o.length<3)continue
    for(let j=Math.max(0,at(Math.min(...zs)-60,c.z0));j<=Math.min(c.h-1,at(Math.max(...zs)+60,c.z0));j++)for(let i=Math.max(0,at(Math.min(...xs)-60,c.x0));i<=Math.min(c.w-1,at(Math.max(...xs)+60,c.x0));i++){
      const k=j*c.w+i,was=v[k]&15
      if(kept[k]||![2,3,4,5,7].includes(was))continue
      const x=c.x0+(i+.5)*c.step,z=c.z0+(j+.5)*c.step,up=farHeight(x,z)-lake.level
      if(up<3)continue
      let e=1e9,wet=false
      for(let a=0,b=o.length-1;a<o.length;b=a++){
        const [px,pz]=o[b],dx=o[a][0]-px,dz=o[a][1]-pz,t=Math.max(0,Math.min(1,((x-px)*dx+(z-pz)*dz)/(dx*dx+dz*dz||1)))
        e=Math.min(e,Math.hypot(x-px-dx*t,z-pz-dz*t));if((o[a][1]>z)!==(pz>z)&&x<dx*(z-o[a][1])/dz+o[a][0])wet=!wet
      }
      if(wet||e>60||up<.3*e||road.some(p=>Math.hypot(p[0]-x,p[1]-z)<60))continue
      // as closed as the wood next to it
      let wood=11;search:for(let r=1;r<8;r++)for(let q=-r;q<=r;q++)for(const n of [k+q-r*c.w,k+q+r*c.w,k-r+q*c.w,k+r+q*c.w])if((v[n]&15)===0&&v[n]>>4>5){wood=v[n]>>4;break search}
      todo.push([k,wood])
    }
  }
  for(const [k,wood] of todo)v[k]=wood<<4
}

