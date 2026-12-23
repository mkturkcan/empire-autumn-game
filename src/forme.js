// Forme • reads what stands beside a real road out of the very triangles that draw
// it. Houses, mailboxes, lamps, fences, signs, pumpkins and picnic tables lie
// merged in big meshes, one builder after the other: triangles that follow each
// other and touch belong to one thing. A small thing becomes one solid that can
// come off (birilli.js) with a list of its triangles; a house gives the pieces of
// its walls that a car could reach. Read in slices of a third of a millisecond,
// only near the car, only in frames that have room. No list of objects is kept
// by hand: what is drawn is solid, wherever it is moved to.
import {RAIL,SPAN,bridges,otherRoad,ranges} from './route.js'
import {railKind} from './rails.js'
import {zolla} from './zolla.js'
import {REACH,matter,stazione} from './solidi.js'
// the drawn ground under a point near the station d
const qui={d:0,l:0},suolo=(x,z,d)=>{stazione(x,z,d,qui);return zolla(qui.d,qui.l,x,z)}
// posts and reflectors of the guard rail itself: the beam is the solid there, the car must not catch on them
const guardia=(x,z,d)=>{stazione(x,z,d,qui);const a=Math.abs(qui.l);return a>RAIL-.5&&a<RAIL+.24&&!!railKind(qui.d,qui.l<0?-1:1)}

const {abs,atan2,cos,hypot,max,min,sin,sqrt,PI}=Math
const SLICE=2600,GAP=.24                   // triangles per call; metres between two things
const vivo=c=>c===46||c===50||c===56       // pumpkins, straw, flowers: each one a thing of its own
const sasso=c=>c>=10&&c<=17
const now=()=>performance.now()
// Codes of real-casa.js that are never in the way: ground beds, flags, wires, ice, light.
const niente=new Set([39,40,45,48,49,57])
const crudo=c=>c<10||c===18||c===19||c===44||c===53 // cladding and roofs: a building

// How heavy, how firmly planted (N·s), and what it is, by looks alone.
// w, n: longer and shorter side in metres; h: height over the ground; c: count of
// triangles by code; y: how high over the ground it begins.
export function indovina(w,n,h,c,tris,sign){
  const of=(...k)=>k.reduce((s,q)=>s+(c.get(q)||0),0)/max(1,tris),stone=of(10,11,12,13,14,15,16,17),metal=of(8,9,41,57,59),wood=of(0,1,3,4,36,38,53),zucca=of(46),paglia=of(50),fiore=of(56),foglia=of(47,55)
  if(sign)return w<.5&&h<1.45?{tipo:'paletto',what:'plastica',m:3,hold:30}:{tipo:'cartello',what:'ferro',m:9+14*w*h*.5,hold:170+130*w}
  if(zucca>.5)return {tipo:'zucca',what:'zucca',m:clamp(420*.5*w*n*h,1.5,90),hold:0}
  if(paglia>.5)return h>1.05?{tipo:'covone',what:'paglia',m:14,hold:45}:{tipo:'balla',what:'paglia',m:clamp(120*w*n*h,6,240),hold:20}
  if(foglia>.45)return {tipo:'siepe',what:'foglie',m:clamp(26*w*n*h,3,120),hold:0}
  if(fiore>.35)return {tipo:'vaso',what:'fiore',m:clamp(120*w*n*h,2,30),hold:0}
  // told by their make: a hydrant with its flag, a mailbox on its post, a litter bin, a bench
  const ghisa=of(59);if(ghisa>.5&&w<.55&&(h>.72&&h<.95||h>1.2&&h<1.65&&w<.45))return {tipo:'idrante',what:'ferro',m:90,hold:1250} // (suppellettili.js: enamelled iron, some with a rod for the plough)
  if(ghisa>.5&&h>1.15&&h<1.5&&w>.45&&w<.75)return {tipo:'cassetta',what:'latta',m:62,hold:900} // the blue one of the post office, bolted down
  if(ghisa>.4&&h>.85&&h<1.25&&w>.5&&w<1.3)return {tipo:'bidone',what:'latta',m:48,hold:260}
  if(c.get(4)&&c.get(32)&&c.get(37)&&h>.8&&h<1.6&&w<.8)return {tipo:'cassetta',what:'latta',m:15,hold:170}
  if(tris>400&&of(32,41)===1&&h>.85&&h<1.25&&w>.6&&w<.95)return {tipo:'bidone',what:'latta',m:32,hold:110}
  if(c.get(33)&&h<4&&of(33,32,35,34)>.8)return {tipo:'finestra',what:'vetro',m:clamp(22*w*(h-.6),6,45),hold:90}
  if(of(34)>.5)return {tipo:'porta',what:'legno',m:34,hold:280}
  if(stone>.45)return h<.75&&w<.9?{tipo:'sasso',what:'pietra',m:2000*w*n*h,hold:4200*w*n*h+60}:{tipo:'muro',what:'pietra',m:1e9,hold:Infinity}
  if(h>4.6)return n<.7||w<3?{tipo:h>6.2?'palo':'lampione',what:wood>metal?'legno':'ferro',m:h>6.2?420:110,hold:h>6.2&&wood>.2?Infinity:2600}:{tipo:'casa',what:'legno',m:1e9,hold:Infinity}
  if(h<1.55&&n<.26&&w>1.2&&metal<.4)return {tipo:'recinto',what:'legno',m:clamp(8*w,9,60),hold:clamp(70*w,90,300)}
  if(w<.16&&h>.45&&h<1.7)return {tipo:'paletto',what:wood>.5?'legno':'ferro',m:5,hold:85}
  if(h>2.7&&(w<1.5||w<2.3&&n<.9))return {tipo:'lampione',what:wood>metal?'legno':'ferro',m:70,hold:2100} // (painted iron counts as neither: taken for wood it flew apart in staves)
  const v=w*n*h
  if(metal>.4){
    if(w>1.1&&n>.5)return {tipo:'serbatoio',what:'ferro',m:clamp(120*v,40,480),hold:clamp(700*v,200,3600)}
    return {tipo:'lamiera',what:'ferro',m:clamp(90*v,4,160),hold:clamp(700*v,60,1800)}
  }
  return {tipo:v>.45?'mobile':'legno',what:of(32)>.6&&v<.02?'plastica':'legno',m:clamp(75*v,3,420),hold:clamp(520*v,40,4200)}
}
const clamp=(x,a,b)=>min(b,max(a,x))
// Raked leaves: the core of a heap (real-giardini.js, real-yard.js).
const foglia=(c,n)=>(c.get(47)||0)>.6*n

export class Forme{
  // solidi: the register. sources(): [{mesh, code: 'info'|null, sign}]
  constructor(solidi,sources){this.solidi=solidi;this.sources=sources;this.letti=new Map();this.job=null;this.resto=null;this.coda=[];this.pausa=0;this.lista=null}
  // One slice of work near the point (x,z); false when there is nothing to do.
  step(x,z){
    if(!this.job){
      // nothing to read the last time: look again after a while
      if(this.pausa>0){this.pausa--;return false}
      let best=null,m=74
      for(const s of this.lista=this.sources()){
        if(this.letti.has(s.mesh))continue
        const d=this.dist(s,x,z);if(d<m){m=d;best=s}
      }
      // a road chunk that was let go takes its signs with it
      for(const [mesh,list] of this.letti)if(list.s.sign&&!mesh.parent?.parent){this.solidi.drop(list);this.letti.delete(mesh);return true}
      // what lies far behind is forgotten, it can be read again
      if(!best){for(const [mesh,list] of this.letti)if(this.dist(list.s,x,z)>230){this.solidi.drop(list);this.letti.delete(mesh);return true}this.pausa=20;return false}
      if(!this.apri(best))return true
    }
    this.leggi(SLICE)
    return true
  }
  dist(s,x,z){
    const m=s.mesh,g=m.geometry;if(!g?.index)return 1e9
    const b=g.boundingSphere??(g.computeBoundingSphere(),g.boundingSphere),e=m.matrixWorld.elements
    return max(0,hypot(b.center.x+e[12]-x,b.center.z+e[14]-z)-b.radius*.8)
  }
  apri(s){
    const g=s.mesh.geometry,e=s.mesh.matrixWorld.elements,list=[];list.s=s;this.letti.set(s.mesh,list)
    if(!g.index||!g.attributes.position)return false
    this.job={s,list,mesh:s.mesh,pos:g.attributes.position.array,idx:g.index.array,info:s.code?g.attributes[s.code]?.array:null,tint:g.attributes.tint?.array,t:0,ox:e[12],oy:e[13],oz:e[14],run:null,end:g.index.count}
    return true
  }
  apriRun(t){return {a:t,b:t,x0:1e9,y0:1e9,z0:1e9,x1:-1e9,y1:-1e9,z1:-1e9,c:new Map(),n:0,muri:0,code:-1,ora:{x0:1e9,x1:-1e9,y0:1e9,y1:-1e9,z0:1e9,z1:-1e9,a0:1e9,a1:-1e9,b0:1e9,b1:-1e9,c0:1e9,c1:-1e9}}}
  leggi(many){
    // the walls of a big house take several slices
    if(this.resto){const r=this.resto,e=min(r.R.b,r.t+3*many);this.pareti(r.R,r.t,e,r.seen);r.t=e;if(e>=r.R.b)this.resto=this.coda.shift()??null;if(!this.resto&&this.job?.t>=this.job?.end)this.job=null;return}
    const J=this.job,{pos,idx,info}=J,end=min(J.end,J.t+3*many);let R=J.run
    for(let t=J.t;t<end;t+=3){
      const a=idx[t]*3,b=idx[t+1]*3,c=idx[t+2]*3;if(a===b&&b===c)continue
      const x0=min(pos[a],pos[b],pos[c]),x1=max(pos[a],pos[b],pos[c]),y0=min(pos[a+1],pos[b+1],pos[c+1]),y1=max(pos[a+1],pos[b+1],pos[c+1]),z0=min(pos[a+2],pos[b+2],pos[c+2]),z1=max(pos[a+2],pos[b+2],pos[c+2])
      const code=info?info[a/3*4]:8,own=vivo(code)
      if(R){
        // pumpkins, bales and pots stand close together: each one is a thing of its own
        const gap=own?.012:GAP,far=(b,g)=>x0>b.x1+g||x1<b.x0-g||z0>b.z1+g||z1<b.z0-g||y0>b.y1+g||y1<b.y0-g
        // the box of a long kerb or fence has room for a hydrant: there only the last pieces count
        const lungo=max(R.x1-R.x0,R.z1-R.z0)>3.3
        if(own!==R.own||own&&code!==R.code||far(R,gap)||lungo&&(sasso(code)!==sasso(R.code)&&far(R.ora,.3)||far(R.ora,1.2))){this.chiudi(R);R=null}
      }
      if(!R){R=this.apriRun(t);R.own=own}
      if(R.n%14===0){R.ora.x0=min(R.ora.a0,x0);R.ora.x1=max(R.ora.a1,x1);R.ora.z0=min(R.ora.c0,z0);R.ora.z1=max(R.ora.c1,z1);R.ora.y0=min(R.ora.b0,y0);R.ora.y1=max(R.ora.b1,y1);R.ora.a0=R.ora.b0=R.ora.c0=1e9;R.ora.a1=R.ora.b1=R.ora.c1=-1e9}
      {const o=R.ora;if(x0<o.x0)o.x0=x0;if(x1>o.x1)o.x1=x1;if(y0<o.y0)o.y0=y0;if(y1>o.y1)o.y1=y1;if(z0<o.z0)o.z0=z0;if(z1>o.z1)o.z1=z1
        if(x0<o.a0)o.a0=x0;if(x1>o.a1)o.a1=x1;if(y0<o.b0)o.b0=y0;if(y1>o.b1)o.b1=y1;if(z0<o.c0)o.c0=z0;if(z1>o.c1)o.c1=z1}
      if(x0<R.x0)R.x0=x0;if(x1>R.x1)R.x1=x1;if(y0<R.y0)R.y0=y0;if(y1>R.y1)R.y1=y1;if(z0<R.z0)R.z0=z0;if(z1>R.z1)R.z1=z1
      R.c.set(code,(R.c.get(code)||0)+1);R.n++;R.b=t+3;R.code=code
    }
    J.t=end;J.run=R
    if(end>=J.end){if(R)this.chiudi(R);if(!this.resto)this.job=null}
  }
  // The end of a thing: is it in reach, and what is it?
  chiudi(R){
    const J=this.job,cx=(R.x0+R.x1)/2+J.ox,cz=(R.z0+R.z1)/2+J.oz,span=max(R.x1-R.x0,R.z1-R.z0)
    if(R.n<4||span>70)return
    const o=otherRoad(cx,cz,-1e9,0,48);if(o.dist-span*.7>REACH+1)return
    const g=suolo(cx,cz,o.d),top=R.y1+J.oy-g,low=R.y0+J.oy-g
    // kerbs, slabs and steps are for the wheels, a parapet is known already (solidi.js, argine)
    if(top<(R.own?.12:low<.2&&foglia(R.c,R.n)?.1:.36)||o.dist<5.7*SPAN&&ranges(o.d,bridges,1.5))return
    if(span<3.3){
      if(low>1.05)return
      let soft=0;for(const k of niente)soft+=R.c.get(k)||0;if(soft>R.n*.6)return
      this.cosa(R.a,R.b,R.c,R.n,g,R.own);return
    }
    // a house, a wall, a fence, or a row of things that touch
    let casa=0;for(const [k,n] of R.c)if(crudo(k))casa+=n
    if(top<1.75&&(casa<R.n*.5||top<1.35))for(let t=R.a;t<R.b;t+=3600)this.sezioni({a:t,b:min(R.b,t+3600)},g)
    else{const r={R,t:R.a,seen:new Set()};if(this.resto)this.coda.push(r);else this.resto=r}
  }
  // Which way the edges of a stretch of triangles run (they come from boxes), and its extent
  // between knee and hip in those axes.
  assi(a,b,g){
    const {pos,idx,ox,oy,oz}=this.job;let u=0,v=0
    for(let t=a;t<b;t+=3)for(let k=0;k<3;k++){const i=idx[t+k]*3,j=idx[t+(k+1)%3]*3,x=pos[j]-pos[i],z=pos[j+2]-pos[i+2],l=hypot(x,z);if(l<.02)continue;const n=4*atan2(z,x);u+=l*cos(n);v+=l*sin(n)}
    const w=atan2(v,u)/4,c=cos(w),s=sin(w),e={c,s,u0:1e9,u1:-1e9,v0:1e9,v1:-1e9,y0:1e9,y1:-1e9,n:0,big:0}
    for(let t=a;t<b;t+=3){
      const i=idx[t]*3,j=idx[t+1]*3,k=idx[t+2]*3,lo=min(pos[i+1],pos[j+1],pos[k+1])+oy,hi=max(pos[i+1],pos[j+1],pos[k+1])+oy
      if(lo<e.y0)e.y0=lo;if(hi>e.y1)e.y1=hi
      if(lo>g+1.05||hi<g+.2)continue
      e.n++
      for(const q of [i,j,k]){const x=pos[q]+ox,z=pos[q+2]+oz,p=x*c+z*s,r=-x*s+z*c;if(p<e.u0)e.u0=p;if(p>e.u1)e.u1=p;if(r<e.v0)e.v0=r;if(r>e.v1)e.v1=r}
    }
    return e
  }
  cosa(a,b,c,n,g,own=false){
    const J=this.job,e=this.assi(a,b,g);if(!e.n)return
    let hx=(e.u1-e.u0)/2,hz=(e.v1-e.v0)/2;const mu=(e.u0+e.u1)/2,mv=(e.v0+e.v1)/2,x=mu*e.c-mv*e.s,z=mu*e.s+mv*e.c
    const o=otherRoad(x,z,-1e9,0,32);if(o.dist-hypot(hx,hz)>REACH+1||guardia(x,z,o.d))return
    // parts of one thing may lie in two meshes: the register's box on the post of a trail board
    if(!own)for(const q of this.solidi.near(x,z,.5))if(q.kind==='cosa'&&!q.own&&hypot(q.x-x,q.z-z)<q.r+min(hx,hz)*.5&&q.y1>e.y0-.05&&q.y0<e.y1+.05){
      for(const [k,v] of c)q.codici.set(k,(q.codici.get(k)||0)+v)
      q.pezzi.push({mesh:J.mesh,a,b});q.y0=min(q.y0,e.y0);q.y1=max(q.y1,e.y1);q.tris+=n;return
    }
    const w=2*max(hx,hz),k=2*min(hx,hz),q=indovina(w,k,e.y1-max(g,e.y0),c,n,J.s.sign)
    q.kind='cosa';q.own=own;q.x=x;q.z=z;q.y0=e.y0;q.y1=e.y1;q.g=g;q.d=o.d;q.codici=c;q.tris=n;q.pezzi=[{mesh:J.mesh,a,b}]
    // slim and square things are round to a bumper
    if(w/max(.02,k)<1.7&&w<1.5)q.r=max(.035,(hx+hz)/2*1.05);else{q.hx=max(.03,hx);q.hz=max(.03,hz);q.c=e.c;q.s=e.s}
    if(q.tipo==='siepe'){q.soffice=true;if(foglia(c,n)&&e.y0<g+.2&&e.y1-g<min(.7,.6*k))q.tipo='mucchio'}
    J.list.push(this.solidi.put(q))
  }
  // A long low thing in lengths of two and a half metres: fences break bay by bay.
  sezioni(R,g){
    const J=this.job,{pos,idx,ox,oz}=J
    let u=0,v=0;for(let t=R.a;t<R.b;t+=3)for(let k=0;k<3;k++){const i=idx[t+k]*3,j=idx[t+(k+1)%3]*3,x=pos[j]-pos[i],z=pos[j+2]-pos[i+2],l=hypot(x,z);if(l<.3)continue;const n=2*atan2(z,x);u+=l*l*cos(n);v+=l*l*sin(n)}
    const w=atan2(v,u)/2,c=cos(w),s=sin(w),bay=new Map()
    for(let t=R.a;t<R.b;t+=3){
      const i=idx[t]*3,j=idx[t+1]*3,k=idx[t+2]*3,x=(pos[i]+pos[j]+pos[k])/3,z=(pos[i+2]+pos[j+2]+pos[k+2])/3
      const n=Math.floor((x*c+z*s)/2.6)*4096+Math.floor((-x*s+z*c)/2.6);let e=bay.get(n);if(!e)bay.set(n,e=[]);e.push(t)
    }
    if(bay.size>90)return
    for(const list of bay.values()){
      if(list.length<3)continue
      // a bay is a list of triangles, not one stretch: kept as stretches
      const pezzi=[];let a=list[0],p=a;for(const t of list.slice(1)){if(t!==p+3){pezzi.push([a,p+3]);a=t}p=t}pezzi.push([a,p+3])
      this.campata(pezzi,list.length,c,s)
    }
  }
  campata(pezzi,n,c,s){
    const J=this.job,{pos,idx,info,ox,oy,oz}=J,cod=new Map();let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9,y0=1e9,y1=-1e9
    for(const [a,b] of pezzi)for(let t=a;t<b;t++){const i=idx[t],q=i*3,x=pos[q]+ox,y=pos[q+1]+oy,z=pos[q+2]+oz,p=x*c+z*s,r=-x*s+z*c;if(p<u0)u0=p;if(p>u1)u1=p;if(r<v0)v0=r;if(r>v1)v1=r;if(y<y0)y0=y;if(y>y1)y1=y;if(t%3===0){const k=info?info[i*4]:8;cod.set(k,(cod.get(k)||0)+1)}}
    const mu=(u0+u1)/2,mv=(v0+v1)/2,x=mu*c-mv*s,z=mu*s+mv*c,o=otherRoad(x,z,-1e9,0,32);if(o.dist>REACH+2||guardia(x,z,o.d))return
    const g=suolo(x,z,o.d),h=y1-g;if(h<(foglia(cod,n)?.1:.36)||y0>g+1)return
    const hx=max(.03,(u1-u0)/2),hz=max(.03,(v1-v0)/2),q=indovina(2*max(hx,hz),2*min(hx,hz),h,cod,n,J.s.sign)
    if(q.what==='legno'&&q.hold<Infinity&&h<1.6){q.tipo='recinto';q.m=clamp(8+6*max(hx,hz)*2,8,50);q.hold=220}
    Object.assign(q,{kind:'cosa',x,z,hx,hz,c,s,y0,y1,g,d:o.d,codici:cod,tris:n,pezzi:pezzi.map(([a,b])=>({mesh:J.mesh,a,b}))})
    if(q.tipo==='siepe'){q.soffice=true;if(foglia(cod,n)&&h<min(.7,1.2*min(hx,hz)))q.tipo='mucchio'}
    J.list.push(this.solidi.put(q))
  }
  // The walls of a house, a barn or a high stone wall: every upright face that crosses
  // the height of a car, as a flat box along it.
  pareti(R,from,to,seen){
    const J=this.job,{pos,idx,info,ox,oy,oz}=J
    for(let t=from;t<to;t+=3){
      const i=idx[t]*3,j=idx[t+1]*3,k=idx[t+2]*3,lo=min(pos[i+1],pos[j+1],pos[k+1]),hi=max(pos[i+1],pos[j+1],pos[k+1]);if(hi-lo<.3)continue
      const ax=pos[j]-pos[i],ay=pos[j+1]-pos[i+1],az=pos[j+2]-pos[i+2],bx=pos[k]-pos[i],by=pos[k+1]-pos[i+1],bz=pos[k+2]-pos[i+2]
      let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const m=sqrt(nx*nx+ny*ny+nz*nz);if(m<.02||abs(ny)>.34*m)continue
      const f=hypot(nx,nz);nx/=f;nz/=f
      const tx=-nz,tz=nx;let u0=1e9,u1=-1e9;for(const q of [i,j,k]){const u=pos[q]*tx+pos[q+2]*tz;if(u<u0)u0=u;if(u>u1)u1=u}
      if(u1-u0<.3)continue
      const w=pos[i]*nx+pos[i+2]*nz,mu=(u0+u1)/2,key=Math.round(mu*4)+','+Math.round(w*8)+','+Math.round(nx*9)+','+Math.round((u1-u0)*3);if(seen.has(key))continue
      const x=mu*tx+(w-.11)*nx+ox,z=mu*tz+(w-.11)*nz+oz,o=otherRoad(x,z,-1e9,0,32);if(o.dist-(u1-u0)/2>REACH+1)continue
      const g=suolo(x,z,o.d);if(lo+oy>g+1.05||hi+oy<g+.3)continue
      seen.add(key);const code=info?info[i/3*4]:8
      J.list.push(this.solidi.put({kind:'casa',what:matter(code),x,z,hx:(u1-u0)/2,hz:.12,c:tx,s:tz,y0:max(lo+oy,g-1),y1:hi+oy,m:1e9,hold:Infinity,d:o.d}))
      if(J.list.length>2600)return
    }
  }
}
export {now,PI}
