// Guado • is there water at this spot of a real road? Rivers at the width
// they are drawn, lakes by their mapped outline. Trees and loose rocks ask
// here before they settle (scatter.js; also in the scenery worker, so no GPU
// and no DOM).
import {real,otherRoad,roadPoint,heading,terrainHeight,farHeight,apron,SPAN} from './route.js'
import {toRoad,rowAt} from './vicinanza.js'
// Height of the ground as it is drawn: the rows beside the road as far as they reach, the
// surveyed grid beyond. Past 32 m from the road a row runs along world x (sidePoint, route.js):
// there the height is that of the row which passes here (they end at 202 m, rilievo.js), not of the nearest stretch of road.
// (Up to 23 m wrong on a hillside before.) Ledges and knobs come on top of it: suolo.js.
const near={},row={}
export function drawn(x,z){
  toRoad(x,z,near)
  if(near.r<32)return terrainHeight(near.d,near.l)
  if(rowAt(x,z,near,202,row))return terrainHeight(row.d,row.l)
  return farHeight(x,z)
}
export const inWater=(()=>{
  if(!real)return ()=>false
  const cells=new Map(),lakes=[]
  for(const r of real.rivers||[])for(let i=1;i<r.pts.length;i++){
    const a=r.pts[i-1],b=r.pts[i],k=Math.floor((a[0]+b[0])/32)*65536+Math.floor((a[2]+b[2])/32)
    if(!cells.has(k))cells.set(k,[]);cells.get(k).push(a[0],a[2],b[0],b[2],r.width/2)
  }
  for(const l of real.lakes||[]){
    let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9
    for(const r of l.rings)for(const p of r.pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}
    lakes.push([x0,z0,x1,z1,l.rings])
  }
  return (x,z,pad=0)=>{
    const i=Math.floor(x/16),j=Math.floor(z/16)
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){
      const s=cells.get((i+a)*65536+j+b);if(!s)continue
      for(let k=0;k<s.length;k+=5){
        const dx=s[k+2]-s[k],dz=s[k+3]-s[k+1],t=Math.max(0,Math.min(1,((x-s[k])*dx+(z-s[k+1])*dz)/(dx*dx+dz*dz||1)))
        if(Math.hypot(x-s[k]-dx*t,z-s[k+1]-dz*t)<s[k+4]+pad)return true
      }
    }
    for(const [x0,z0,x1,z1,rings] of lakes){
      if(x<x0-pad||x>x1+pad||z<z0-pad||z>z1+pad)continue
      let inside=false
      for(const {pts:p} of rings)for(let i=0,j=p.length-1;i<p.length;j=i++){
        const a=p[i],b=p[j],dx=b[0]-a[0],dz=b[1]-a[1]
        if(a[1]>z!==b[1]>z&&x<dx*(z-a[1])/dz+a[0])inside=!inside
        const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
        if(pad>0&&Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<pad)return true
      }
      if(inside)return true
    }
    return false
  }
})()
// Do cars stand within r of here: on a lay-by or a lot? A spruce whose lowest boughs
// reach over the edge of one grew through a window and a rear wheel (scatter.js).
export const sosta=(()=>{
  if(!real)return ()=>false
  const lots=(real.pads||[]).filter(p=>p.p?.length>2&&!p.striscia).map(p=>{const X=p.p.map(q=>q[0]),Z=p.p.map(q=>q[2]);return [Math.min(...X),Math.max(...X),Math.min(...Z),Math.max(...Z),p.p]})
  return (x,z,r)=>{
    const o=otherRoad(x,z,-1e9,0,30)
    if(o.dist<30){const p=roadPoint(o.d,0,0),h=heading(o.d),s=(x-p.x)*Math.cos(h)+(z-p.z)*Math.sin(h)<0?-1:1
      for(const e of [0,-r*.6,r*.6]){const w=apron(o.d+e,s);if(w>1.6&&o.dist-4.585*SPAN-w<r)return true}}
    for(const [x0,x1,z0,z1,P] of lots){if(x<x0-r||x>x1+r||z<z0-r||z>z1+r)continue
      let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j],ex=b[0]-a[0],ez=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*ex+(z-a[2])*ez)/(ex*ex+ez*ez||1)))
        if((x-a[0]-ex*t)**2+(z-a[2]-ez*t)**2<r*r)return true
        if(a[2]>z!==b[2]>z&&x<ex*(z-a[2])/ez+a[0])c=!c}
      if(c)return true}
    return false}
})()
// Views the state keeps open: no crown stands between the road and these
// falls. Ground polygons, x and z in game metres.
const VIEWS={
  ny23a:[[[566,-5008],[604,-5006],[664,-5001],[676,-5018],[664,-5036],[634,-5036],[616,-5050],[602,-5036],[584,-5020]]]
}
export const cleared=(x,z)=>(VIEWS[real?.id]||[]).some(p=>{
  let c=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(a[1]>z!==b[1]>z&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}
  return c
})
