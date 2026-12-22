// Solidi • what stands beside a real road, as a car meets it. Trunks and loose
// boulders come from the records that draw them (scatter.js), rock walls from
// parete.js, rails and parapets from rails.js and luoghi-dati.js, parked cars
// from the bays they stand in. Houses, poles, fences, mailboxes, hydrants, lamps
// and all the rest are read from their own triangles: whatever rises between
// knee and hip height is solid where it is drawn, and what is small enough comes
// off in one piece (birilli.js) with the very look it had.
// A solid is a circle {x,z,r} or a box {x,z,hx,hz,c,s} between the heights y0 and
// y1. hold (N·s) is the blow that breaks it off, Infinity for what stays; m its
// mass in kg; what the matter it is made of, for sparks, dust and sound.
import {STRIDE} from './scatter.js'
import {CHUNK,LENGTH,PAVE,RAIL,SPAN,altitude,apron,bank,bridges,clamp,curve,heading,mix,otherRoad,ranges,real,roadPoint} from './route.js'
import {railKind} from './rails.js'
import {zolla} from './zolla.js'
import {footAt} from './parete.js'
import {muro} from './luoghi-dati.js'
import {setup} from './chassis.js'
import {lineup} from './motor.js'
import {models} from './fleet.js'

const {abs,cos,floor,hypot,max,min,sign,sin}=Math
const CELL=6,CROWN=.00117/(SPAN*SPAN)
// How far from the centreline the car may go. Further out it is set back on the
// road: past this the ground is drawn for the eye, not for wheels.
export const REACH=24
const key=(x,z)=>(floor(x/CELL)+32768)*65536+floor(z/CELL)+32768

// Station and offset of a point of the world, starting from a station near by.
const c0=roadPoint(0)
export function stazione(x,z,d,out){
  let l=0
  for(let i=0;i<3;i++){
    roadPoint(d,0,0,c0)
    const a=heading(d),s=sin(a),c=cos(a),u=x-c0.x,v=z-c0.z
    l=c*u+s*v
    const e=s*u-c*v
    d=clamp(d+e/max(.25,1-l*curve(d)),0,LENGTH)
    if(abs(e)<.002)break
  }
  out.d=d;out.l=l
  return out
}
// The surface under a wheel: the road's own plane as far as the asphalt goes,
// the drawn ground beside it.
export function terra(d,l,x,z){
  const a=abs(l),road=altitude(d)+bank(d)*l-CROWN*l*l
  if(!real||a<PAVE+.1)return road
  if(ranges(d,bridges,.5))return a<4.97*SPAN+.3?road:zolla(d,l,x,z)
  const e=PAVE+.1+apron(d,l<0?-1:1)
  if(a<=e)return road
  const g=zolla(d,l,x,z)
  return a<e+.4?mix(road,max(g,road-.3),(a-e)/.4):g
}
// The rail, parapet or bridge edge of a station: inner and outer face and the
// height of its top above the road. Null where the verge is open.
const cinta={i:0,o:0,top:0,what:''}
export function argine(d,side,rails){
  if(!real)return null
  if(ranges(d,bridges)){cinta.i=PAVE+.057;cinta.o=5.3*SPAN;cinta.top=1;cinta.what='pietra';return cinta}
  if(!railKind(d,side))return null
  const m=muro(d,side)
  cinta.i=RAIL-(m?.22:.033)+(rails?.offset(d,side)??0);cinta.o=RAIL+.32;cinta.top=m?(real.id==='whiteface'?.63:.87):.76;cinta.what=m?'pietra':'ferro'
  return cinta
}
// Foot of the rock face beside the road, or 0.
export const parete=(d,side)=>real?footAt(d,side):0

// Trunk radius at hub height for one metre of girth, and how the species stand.
const tronco=[.3,.27,.19,.27,.2]
const TRONCHI=3e4
function albero(a,i,out){
  const id=a[i+19];if(id>4)return null
  const g=hypot(a[i],a[i+1],a[i+2]),h=hypot(a[i+4],a[i+5],a[i+6]),r=tronco[id]*g
  if(r<.055)return null
  // the stem leans: take it where the bumper is
  const y=a[i+13],up=1.05/max(.2,h)
  return out({kind:'tree',what:'legno',x:a[i+12]+a[i+4]*up*.8,z:a[i+14]+a[i+6]*up*.8,r,y0:y-.5,y1:y+9*h,m:1e9,hold:r<.085?900+TRONCHI*r*r*4:Infinity,id})
}
// (half sizes of the stone models: 1.14 across, 1.07 deep, about .9 up)
function masso(a,i,out){
  const id=a[i+19];if(id<5||id>10)return null
  if(a[i+3]>6){ // broken in code (sassi.js): as detriti.js put it down, or already turned into its place
    const set=a[i+3]>60,s=set?a[i+7]:hypot(a[i],a[i+2]),g=a[i+11],up=set?a[i+13]-g+hypot(a[i+1]*.95,a[i+5]*.6,a[i+9]*.72):s*[.8,.8,.3,.5,.55][Math.floor((a[i+3]-6)/4)%5]
    if(up<.24||s<.2)return null
    const k=hypot(a[i],a[i+2])>hypot(a[i+8],a[i+10])*.7?0:8,L=hypot(a[i+k],a[i+k+2])||1
    return out({kind:'rock',what:'pietra',x:a[i+12],z:a[i+14],hx:s*.88,hz:s*.72,c:a[i+k]/L,s:a[i+k+2]/L,y0:g-.6,y1:g+up,m:min(9e4,s*s*up*2700*2.4),hold:s*s*up<.05?120:Infinity})
  }
  const w=hypot(a[i],a[i+1],a[i+2])*1.02,h=hypot(a[i+4],a[i+5],a[i+6]),t=hypot(a[i+8],a[i+9],a[i+10])*.96,y=a[i+13],g=a[i+3]>2?a[i+11]:y,top=y+h*.86
  if(top-g<.24||w<.2)return null
  const L=hypot(a[i],a[i+2])||1
  return out({kind:'rock',what:'pietra',x:a[i+12],z:a[i+14],hx:w*.86,hz:t*.86,c:a[i]/L,s:a[i+2]/L,y0:g-.6,y1:top,m:min(9e4,w*t*h*2700*3),hold:w*t*h<.05?120:Infinity})
}

// Knee to hip: a thing that rises through this band stops a bumper.
const LOW=.2,HIGH=1.25,STEP=.25
// Codes of the merged meshes (real-casa.js): what the pieces are made of.
const matter=code=>code<6||code===36||code===38||code===53||code===34?'legno':code>=10&&code<=17?'pietra':code===46?'zucca':code===50||code===47?'paglia':code===33||code===43||code===48?'vetro':code===56?'fiore':'ferro'
const peso={legno:520,pietra:2300,ferro:900,zucca:420,paglia:120,vetro:1500,fiore:200}

export class Solidi{
  // world: {grove(k) -> records of a chunk, meshes -> the merged meshes, parked -> {list}}
  constructor(world={}){
    this.world=world;this.solidi=this;this.map=new Map();this.chunks=new Map();this.cells=new Map();this.found=[]
    this.todo=[];this.at=NaN;this.parked=false;this.done=0
  }
  put(q){
    // big things lie in every cell they touch
    const r=q.r??hypot(q.hx,q.hz);q.r=r;q.gone=false
    const i0=floor((q.x-r)/CELL),i1=floor((q.x+r)/CELL),j0=floor((q.z-r)/CELL),j1=floor((q.z+r)/CELL);q.keys=[]
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=(i+32768)*65536+j+32768;let l=this.map.get(k);if(!l)this.map.set(k,l=[]);l.push(q);q.keys.push(k)}
    return q
  }
  drop(list){for(const q of list)for(const k of q.keys){const l=this.map.get(k),i=l?l.indexOf(q):-1;if(i>=0){l[i]=l[l.length-1];l.pop();if(!l.length)this.map.delete(k)}}}
  // Everything within reach metres of a point (one shared list, read it at once).
  near(x,z,reach=3.2){
    const o=this.found;o.length=0
    const i0=floor((x-reach)/CELL),i1=floor((x+reach)/CELL),j0=floor((z-reach)/CELL),j1=floor((z+reach)/CELL)
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
      const l=this.map.get((i+32768)*65536+j+32768);if(!l)continue
      for(let n=0;n<l.length;n++){const q=l[n];if(!q.gone&&hypot(q.x-x,q.z-z)<reach+q.r&&!o.includes(q))o.push(q)}
    }
    return o
  }
  // Records of one road chunk: trunks and boulders within the reach of a car.
  chunk(k){
    const list=[],a=this.world.grove?.(k);if(!a)return false
    const out=q=>{const o=otherRoad(q.x,q.z,-1e9,0,32);if(o.dist-q.r>REACH+2)return null;q.d=o.d;list.push(this.put(q));return q}
    for(let i=0;i<a.length;i+=STRIDE){const id=a[i+19];if(id<5)albero(a,i,out);else if(id<=10)masso(a,i,out)}
    // the ends of the rails: a post to run into, not a wall in the air
    for(const side of [-1,1])for(let d=max(2,k*CHUNK);d<(k+1)*CHUNK&&d<LENGTH-2;d+=2){
      const on=railKind(d,side);if(on===railKind(d-2,side))continue
      const e=on?d:d-2;if(ranges(e,bridges,3))continue
      const m=muro(e,side),p=roadPoint(e,side*(RAIL+(m?.05:.1)));list.push(this.put({kind:'end',what:m?'pietra':'ferro',x:p.x,z:p.z,r:m?.27:.16,y0:p.y-1,y1:p.y+.76,m:1e9,hold:Infinity,d:e}))
    }
    this.chunks.set(k,list);return true
  }
  bays(){
    const list=this.world.parked?.list;if(!list)return
    this.parked=true
    for(const t of list){
      const f=models[t.variant]?.physics??0,cfg=setup[f],c=cos(t.yaw),s=sin(t.yaw),mid=(cfg.nose-cfg.tail)/2
      const o=otherRoad(t.x,t.z,-1e9,0,48);if(o.dist>REACH+4)continue
      // axes: hx across the car, hz along it; (c,s) is the direction of its right side
      this.put({kind:'parked',what:'auto',x:t.x+s*mid,z:t.z-c*mid,hx:lineup[f].edge,hz:(cfg.nose+cfg.tail)/2,c,s,y0:t.y-.3,y1:t.y+1.45,m:lineup[f].weight,hold:Infinity,d:o.d,spot:t,id:f})
    }
  }
  // Called once per frame with the station of the car; does at most one small
  // piece of work. calm: no other heavy job runs in this frame.
  update(d,calm=true){
    if(!real)return false
    if(!this.parked)this.bays()
    const k=floor(d/CHUNK)
    if(k!==this.at){
      const jump=!(abs(k-this.at)<3);this.at=k
      for(const [i,l] of this.chunks)if(i<k-2||i>k+3){this.drop(l);this.chunks.delete(i)}
      if(jump)for(const i of [k,k+1,k-1])if(i>=0&&!this.chunks.has(i))this.chunk(i)
    }
    if(!calm)return false
    for(const i of [k,k+1,k+2,k-1])if(i>=0&&i*CHUNK<LENGTH&&!this.chunks.has(i)&&this.chunk(i))return true
    return this.forme?.step(d)??false
  }
  // The nearest one of a kind, for the crash tests.
  trova(kind,d,side){
    let best=null,m=1e9
    for(const l of this.map.values())for(const q of l){
      if(q.gone||q.kind!==kind&&q.what!==kind&&q.tipo!==kind)continue
      const o=stazione(q.x,q.z,q.d??d,{}),e=abs(o.d-d)+(abs(o.l)>13?40:0)
      if(side&&sign(o.l)!==side)continue
      if(e<m){m=e;best={...q,d:o.d,l:o.l,ref:q}}
    }
    return m<160?best:null
  }
  restore(){for(const l of this.map.values())for(const q of l)q.gone=false}
}
export {matter,peso,LOW,HIGH,STEP}
