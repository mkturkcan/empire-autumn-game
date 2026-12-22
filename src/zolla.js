// Zolla • the ground beside a real road as the wheels and the wreckage meet it.
// suolo.js works it out from the survey, and a row it has not met yet costs up to
// ninety milliseconds: far too much in the moment of an impact. But the bank is
// drawn already, its points lie in memory row by row (bankPacket in rilievo.js),
// and reading three of them costs a microsecond. suolo.js stays the answer for
// ground whose chunk is not there.
import {CHUNK,LENGTH,SPAN,real} from './route.js'
import {COLS,EDGE,LAST,short} from './rilievo.js'
import {lastrico,posato} from './lastrico.js'
import {materia,suolo} from './suolo.js'

const {abs,floor,max,min}=Math
const ROWS=CHUNK+1,PER=ROWS*COLS+(CHUNK/2+1)*(LAST-EDGE)
let chunks=null
// The streamed chunks of the renderer: a map from the number of a chunk to its group.
export const semina=map=>{chunks=map}
const bancata=k=>{
  const g=chunks?.get(k);if(!g)return null
  const u=g.userData;if(u.zolla===undefined){const h=g.children.find(o=>o.name==='hill')?.geometry.attributes;u.zolla=h?.position&&h.uv&&h.position.count>=2*PER?{p:h.position.array,u:h.uv.array,t:h.terra?.array}:null}
  return u.zolla
}
const P=[0,0,0,0].map(()=>({x:0,y:0,z:0})),[A,B,C,E]=P
const get=(p,v,o)=>{o.x=p[3*v];o.y=p[3*v+1];o.z=p[3*v+2];return o}
function over(x,z,a,b,c){
  const u=b.x-a.x,v=b.z-a.z,w=c.x-a.x,t=c.z-a.z,q=u*t-w*v
  if(abs(q)<1e-9)return -1e9
  const i=((x-a.x)*t-(z-a.z)*w)/q,j=(u*(z-a.z)-v*(x-a.x))/q
  return i<-1e-3||j<-1e-3||i+j>1.001?-1e9:a.y+i*(b.y-a.y)+j*(c.y-a.y)
}
// column of a row whose outer edge lies past the offset a
const colonna=(u,o,a)=>{let lo=1,hi=COLS-1;while(lo<hi){const m=lo+hi>>1;if(abs(u[2*(o+m)])<a)lo=m+1;else hi=m}return lo}
// Height of the ground at a point of the world whose station and offset are known.
export function zolla(d,l,x,z){
  if(!real)return 0
  const s=l>0?1:0,a=abs(l)
  for(let n=0;n<5;n++){
    const r=floor(d)+(n===0?0:n===1?-1:n===2?1:n===3?-2:2);if(r<0||r>=LENGTH)continue
    const k=floor(r/CHUNK),m=bancata(k);if(!m)return suolo(x,z)
    const o=s*PER+(r-k*CHUNK)*COLS,c=colonna(m.u,o,a);let y=-1e9
    for(let j=max(1,c-2);j<=min(COLS-1,c+2);j++){
      get(m.p,o+j-1,A);get(m.p,o+j,B);get(m.p,o+COLS+j-1,C);get(m.p,o+COLS+j,E)
      y=short(B,C,A,E)?max(y,over(x,z,A,B,C),over(x,z,B,E,C)):max(y,over(x,z,A,B,E),over(x,z,A,E,C))
    }
    if(y>-1e8)return y
  }
  return suolo(x,z)
}
// What lies there, by the same rule as materia() in suolo.js and from the same
// bytes the ground is painted by.
export function stoffa(d,l,x,z){
  const k=floor(d/CHUNK),m=bancata(k);if(!m?.t)return materia(x,z)
  if(posato(x,z)||lastrico(x,z))return 'road'
  const o=(l>0?PER:0)+min(CHUNK,Math.round(d-k*CHUNK))*COLS,a=abs(l);let j=colonna(m.u,o,a)
  if(a-abs(m.u[2*(o+j-1)])<abs(m.u[2*(o+j)])-a)j--
  const v=4*(o+j),hollow=m.t[v]/127.5-1,rock=m.t[v+1]/255,soil=m.t[v+2]/255,wood=m.t[v+3]/255
  if(rock>.5)return 'rock'
  if(hollow>.75&&soil>.7&&wood<.3||a<5.1*SPAN)return 'gravel'
  if(soil>.6)return 'earth'
  return wood<.5||a<7.1*SPAN?'grass':'leaves'
}
