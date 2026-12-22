// Kept land. Whoever lives by the road mows from the shoulder to behind the
// house and across to the neighbour; a map of 10 m cells made from satellite
// pictures calls the same lot wood as soon as old maples stand on it.
//
// The corrections go into the one map that grass, ferns, logs, leaves, trees
// and ground already ask (route.js landCover), once at load, on the main
// thread and in the scatter worker, so no module needs a second rule:
//   1 lots: lawn under a thin canopy, the full width of the lot, from the road
//     to ten metres behind the house, and across short gaps between neighbours.
//     real-buildings.js mows a ring round each house, real-luoghi.js the ground
//     in front of the shops; both only run on the main thread.
//   2 what lies open across the road from a house, and in a village, and wide
//     clearings such as a marina: the map calls them paved, rock or field, but no
//     mesh paves them and nobody lets them go.
//   3 the road's own strip: the map paints lawn 30 m wide along every road.
//     Where wood stands behind it, it is the edge of that wood and gets its
//     canopy, as scatter.js already plants it.
// Lawn (class 1) with a canopy up to a third is then kept land, all else is
// not: keptLand() in lettiera.js.
import {real,realCover,otherRoad,roadPoint,sidePoint,heading,farHeight,towns,ranges} from './route.js'
import './luoghi-dati.js' // first the footprints that OSM only has as points

// What nobody mows around: outbuildings, and shelters out in the woods.
const minor=/shed|garage|hut|roof|carport|barn|shelter|toilets|pavilion|ruins|silo|greenhouse|veranda|furniture|information|boathouse|tank/
const THIN=2,BACK=10,DEEP=52
export const kept=realCover?new Uint8Array(realCover.w*realCover.h):null
const cell=(x,z)=>{const c=realCover,i=Math.floor((x-c.x0)/c.step),j=Math.floor((z-c.z0)/c.step);return i<0||j<0||i>=c.w||j>=c.h?-1:j*c.w+i}
export const podere=(x,z)=>{if(!kept)return false;const k=cell(x,z);return k>=0&&kept[k]>0}

function lots(){
  const list=[]
  for(const f of real.footprints||[]){
    if(minor.test(f.kind||''))continue
    const p=f.p,n=p.length;let A=0,x=0,z=0
    for(let i=0;i<n;i++){const q=p[i],r=p[(i+1)%n];A+=q[0]*r[1]-r[0]*q[1];x+=q[0]/n;z+=q[1]/n}
    if(Math.abs(A/2)<40)continue
    const o=otherRoad(x,z,-1e9,0,96);if(o.dist>90)continue
    const a=heading(o.d),c=roadPoint(o.d,0,0),s=(x-c.x)*Math.cos(a)+(z-c.z)*Math.sin(a)<0?-1:1
    let d0=1e9,d1=-1e9,l0=1e9,l1=0
    // In a bend every corner has its own station; one on another leg does not count.
    for(const q of p){const e=otherRoad(q[0],q[1],-1e9,0,112);if(Math.abs(e.d-o.d)>70)continue
      d0=Math.min(d0,e.d);d1=Math.max(d1,e.d);l0=Math.min(l0,e.dist);l1=Math.max(l1,e.dist)}
    // Far back in the trees a house keeps its trees, and only its own ring is mown.
    if(l0<=DEEP)list.push({s,d0,d1,l:l1+BACK,m:ranges((d0+d1)/2,towns,10)?12:15})
  }
  // Neighbours share a hedge or a drive, not a strip of wilderness.
  for(const s of [-1,1]){
    let a=null
    for(const b of list.filter(v=>v.s===s&&!v.gap).sort((v,w)=>v.d0-w.d0)){
      if(a&&b.d0>a.d1&&b.d0-a.d1<(ranges((a.d1+b.d0)/2,towns,10)?75:48))list.push({s,d0:a.d1,d1:b.d0,l:Math.min(a.l,b.l),m:0,gap:true})
      if(!a||b.d1>a.d1)a=b
    }
  }
  return list
}
const steep=(x,z)=>Math.hypot(farHeight(x+6,z)-farHeight(x-6,z),farHeight(x,z+6)-farHeight(x,z-6))>6.6
function mow(list){
  const v=realCover.v
  for(const {s,d0,d1,l,m} of list)for(let d=d0-m;d<=d1+m;d+=4)for(let w=5;w<=l;w+=4){
    const p=roadPoint(d,s*w,0),k=cell(p.x,p.z);if(k<0||kept[k])continue
    const b=v[k]&15;if(b===3||b===4||b===7||steep(p.x,p.z))continue
    kept[k]=1;v[k]=Math.min(v[k]>>4,THIN)<<4|1
  }
}
// Wide open ground beyond the shoulder, up to a lawn, a lot or the water.
const wide=(d,l)=>{const p=roadPoint(d,l,0),k=cell(p.x,p.z);if(k<0)return false;const b=realCover.v[k]&15;return b===4||(b===1||b===6)&&realCover.v[k]>>4<=THIN+1}
const hay=(d,l)=>{const p=roadPoint(d,l,0),k=cell(p.x,p.z);return k>=0&&!kept[k]&&(realCover.v[k]&15)===2}
const narrow=(d,l)=>{const s=Math.sign(l)*14;return !(hay(d,l+s)&&hay(d,l+2*s))||!(hay(d-16,l)&&hay(d-32,l)||hay(d+16,l)&&hay(d+32,l))}
function facing(list){
  const v=realCover.v,n=Math.ceil(real.length/4)+1,lived=new Uint8Array(2*n)
  for(const {s,d0,d1} of list)lived.fill(1,(s>0?n:0)+Math.max(0,Math.floor((d0-12)/4)),(s>0?n:0)+Math.max(0,Math.min(n,Math.ceil((d1+12)/4))))
  for(const s of [-1,1])for(let d=0;d<=real.length;d+=4){
    const town=ranges(d,towns,120),home=town||lived[(s>0?0:n)+d/4]
    for(let w=5;w<=66;w+=4){
      const p=roadPoint(d,s*w,0),k=cell(p.x,p.z);if(k<0||kept[k])continue
      const b=v[k]&15,C=v[k]>>4
      // (Between the legs of a mountain hairpin "paved" only means the other leg.)
      if(!(home&&w<=30)&&(b!==6||real.treeline||!wide(d,s*(w+13))))continue
      if(b===1){if(C<=THIN+1)kept[k]=1;continue}
      // Woods, water and hay stay; hay ends at the mown strip of the village,
      // and a patch of it a few steps across is no field.
      if(b===4||b===5||b===7||C>THIN||(b===2&&w>16&&!(town&&narrow(d,s*w)))||(b===2&&!town)||steep(p.x,p.z))continue
      kept[k]=1;v[k]=C<<4|1
    }
  }
}
// Whatever open patch of up to eight cells is left between kept land and woods.
function islands(){
  const c=realCover,v=c.v,W=c.w,seen=new Set(),open=k=>!kept[k]&&v[k]>>4<=THIN&&[0,2,3,6].includes(v[k]&15)
  for(let k=0;k<kept.length;k++)if(kept[k]===1)for(const n of [k-1,k+1,k-W,k+W]){
    if(n<0||n>=kept.length||seen.has(n)||!open(n))continue
    const isle=[n];seen.add(n)
    for(let i=0;i<isle.length&&isle.length<9;i++)for(const m of [isle[i]-1,isle[i]+1,isle[i]-W,isle[i]+W])if(m>=0&&m<kept.length&&!seen.has(m)&&open(m)){seen.add(m);isle.push(m)}
    if(isle.length>8||isle.some(m=>steep(c.x0+(m%W+.5)*c.step,c.z0+(Math.floor(m/W)+.5)*c.step)))continue
    for(const m of isle){kept[m]=2;v[m]=v[m]&0xf0|1}
  }
}
function edge(){
  const v=realCover.v,old=v.slice(),length=real.length
  for(let d=0;d<=length;d+=5)for(const s of [-1,1])for(let l=6;l<48;l+=5){
    const p=sidePoint(d,s*l),k=cell(p.x,p.z);if(k<0||kept[k]||(old[k]&15)!==1||ranges(d,towns,7))continue
    const q=sidePoint(d,s*(l+32)),j=cell(q.x,q.z);if(j<0||kept[j]||(old[j]&15)!==0)continue
    if((old[j]>>4)>(v[k]>>4))v[k]=old[j]&0xf0|1
  }
}
if(real&&realCover){const l=lots();mow(l);facing(l);islands();edge()}
