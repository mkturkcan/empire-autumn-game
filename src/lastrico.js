// Lastrico • where the ground is paved, as it is mapped and drawn: the road
// with its pull-off aprons (route.js, road.js), the lots (real.pads), the side
// streets and lanes (real.stubs). The soil lattice, the scatter and the tests
// all ask here, so no fern comes up between parked cars. Drives and walks that
// the houses lay later are kept clear by the grass survey (prato.js, hardAt).
import {real,apron,pullOffs,roadPoint,otherRoad,PAVE,SPAN} from './route.js'
import './luoghi-dati.js' // adds lanes to real.stubs

const {min,max,floor,abs,hypot}=Math,CELL=16
let pezzi=null,griglia=null
// A lane between two of its points: a strip with round ends.
const corsia=(a,b,r)=>{
  const ex=b[0]-a[0],ez=b[2]-a[2],n=ex*ex+ez*ez||1
  return {x0:min(a[0],b[0])-r,x1:max(a[0],b[0])+r,z0:min(a[2],b[2])-r,z1:max(a[2],b[2])+r,
    su:(x,z,pad)=>{const t=max(0,min(1,((x-a[0])*ex+(z-a[2])*ez)/n));return hypot(x-a[0]-ex*t,z-a[2]-ez*t)<r+pad}}
}
// Any outline [x,z][]; pad counts from its edges, outward or inward.
const area=p=>{
  const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
  return {x0:min(...xs),x1:max(...xs),z0:min(...zs),z1:max(...zs),su:(x,z,pad)=>{
    let c=false,m=1e18
    for(let i=0,j=p.length-1;i<p.length;j=i++){
      const a=p[j],b=p[i],ex=b[0]-a[0],ez=b[1]-a[1]
      if(a[1]>z!==b[1]>z&&x<ex*(z-a[1])/ez+a[0])c=!c
      if(pad){const t=max(0,min(1,((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1)));m=min(m,(x-a[0]-ex*t)**2+(z-a[1]-ez*t)**2)}
    }
    return pad>0?c||m<pad*pad:pad<0?c&&m>pad*pad:c
  }}
}
// The course of a side street or lane: a point every 1.6 m or so. The map draws a bend with two or three corners, a car drives
// an arc: they are rounded up to the edge of the road, on a county road, which carries a yellow line, over a longer way.
// The strip (real-viali.js) and this mask take the same one. nodi: where the points of the map have gone.
const corsi=new WeakMap()
export function corso(s){
  let c=corsi.get(s);if(c)return c
  const pts=[],nodi=[],giri=/primary|secondary|tertiary/.test(s.kind)?40:9
  for(let i=0;i<s.pts.length;i++){const q=s.pts[i],p=s.pts[i-1];if(p){const m=hypot(q[0]-p[0],q[2]-p[2]),n=max(1,Math.round(m/1.6));for(let k=1;k<n;k++){const t=k/n;pts.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t])}}nodi.push(pts.length);pts.push(q)}
  const via=pts.map(p=>otherRoad(p[0],p[2],-1e9,0,24).dist>PAVE)
  for(let n=0;n<giri;n++){let a=pts[0];for(let i=1;i<pts.length-1;i++){const p=pts[i],b=pts[i+1];if(via[i])pts[i]=p.map((v,j)=>(a[j]+2*v+b[j])/4);a=p}}
  corsi.set(s,c={pts,nodi});return c
}
function rileva(){
  pezzi=[];griglia=new Map()
  if(!real)return
  for(const s of real.stubs||[]){
    const r=s.w/2+.15,far=s.pts.map(q=>otherRoad(q[0],q[2],-1e9,0,24).dist-PAVE-1),n=far.length
    const {pts,nodi}=corso(s);for(let i=1;i<n;i++)pezzi.push(corsia(pts[nodi[i-1]],pts[nodi[i]],r))
    // The mouth, flared onto the edge of the road (real-viali.js via).
    const bocca=q=>pezzi.push(corsia(q,q,r+(s.kind==='service'||s.kind==='track'?1.7:3.4)))
    for(let i=1;i<n;i++)if(far[i-1]>0!==far[i]>0){const t=far[i-1]/(far[i-1]-far[i]),a=s.pts[i-1],b=s.pts[i];bocca([a[0]+(b[0]-a[0])*t,0,a[2]+(b[2]-a[2])*t])}
    for(const i of [0,n-1])if(far[i]>0&&far[i]<1.2)bocca(s.pts[i])
  }
  for(const p of real.pads||[])if(p.p?.length>2)pezzi.push(area(p.p.map(q=>[q[0],q[2]])))
  // Aprons: the strips of road.js with their skirt.
  const E=4.585*SPAN
  for(const o of pullOffs)for(let d=2*floor((o.d0-12)/2);d<o.d1+12;d+=2){
    const w0=apron(d,o.side),w1=apron(d+2,o.side);if(max(w0,w1)<.05)continue
    const q=(d,l)=>{const p=roadPoint(d,o.side*l,0);return [p.x,p.z]}
    pezzi.push({...area([q(d,E-.3),q(d+2,E-.3),q(d+2,E+w1+.35),q(d,E+w0+.35)]),orlo:.1})
  }
  pezzi.forEach((p,k)=>{for(let i=floor((p.x0-4)/CELL);i<=floor((p.x1+4)/CELL);i++)for(let j=floor((p.z0-4)/CELL);j<=floor((p.z1+4)/CELL);j++){const g=i*65536+j;griglia.has(g)?griglia.get(g).push(k):griglia.set(g,[k])}})
}
// Forecourts that the houses lay (real-yard.js), known on the main thread alone.
const posti=new Map()
// (prato: a bed or a heap on the lawn: nothing grows there either, but it is no pavement)
export function posa(p,prato=false){
  const a=area(p);a.prato=prato
  for(let i=floor((a.x0-4)/CELL);i<=floor((a.x1+4)/CELL);i++)for(let j=floor((a.z0-4)/CELL);j<=floor((a.z1+4)/CELL);j++){const g=i*65536+j;posti.has(g)?posti.get(g).push(a):posti.set(g,[a])}
}
export function posato(x,z,pad=0,duro=false){
  const l=posti.get(floor(x/CELL)*65536+floor(z/CELL))
  if(l)for(const a of l)if(!(duro&&a.prato)&&a.su(x,z,pad))return true
  return false
}
// Is this point paved, or nearer than pad (up to 4 m) to a lot or a lane? Along
// the road and its aprons the margin stays narrow: the cobbles of the ditch and
// the rubble under the rock walls (detriti.js) lie from .75 m beside them.
export function lastrico(x,z,pad=0){
  if(!real)return false
  if(!griglia)rileva()
  const l=griglia.get(floor(x/CELL)*65536+floor(z/CELL))
  if(l)for(const k of l)if(pezzi[k].su(x,z,min(pad,pezzi[k].orlo??9)))return true
  return otherRoad(x,z,-1e9,0,24).dist<PAVE+min(pad,.3)
}
// Takes the paved points out of a lattice (soil.js): f(j) for each of them.
export function lastricato(n,scale,originX,originZ,f){
  if(!real)return
  if(!griglia)rileva()
  for(const p of pezzi){
    const i0=max(0,Math.ceil(p.x0*scale-originX)),i1=min(n-1,floor(p.x1*scale-originX)),j0=max(0,Math.ceil(p.z0*scale-originZ)),j1=min(n-1,floor(p.z1*scale-originZ))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(p.su((i+originX)/scale,(j+originZ)/scale,0))f(j*n+i)
  }
}
// The records of a chunk (scatter.js) without what stands on pavement: trees
// with their crown cards, shrubs, ferns, stones. Last of all, so that no draw
// of the random survey moves.
export function libera(items,su=(x,z)=>lastrico(x,z,2),stride=20){
  let k=0
  for(let a=0;a<items.length;a+=stride){
    if(su(items[a+12],items[a+14]))continue
    if(k<a)items.copyWithin(k,a,a+stride)
    k+=stride
  }
  return k<items.length?items.slice(0,k):items
}
