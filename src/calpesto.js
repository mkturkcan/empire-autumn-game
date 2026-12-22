// Calpesto • the top of whatever a wheel or a foot stands on, as it is DRAWN: lots,
// drives and lanes lie a finger to a hand over the lawn, the gravel beside the road
// belongs to the road, and everywhere else it is the ground itself (suolo.js).
// Parked cars settle here on all four wheels. They used to take one height in the
// middle of the lot and the slope of the survey: on a lot in a bend, a drive over
// a bank or 40 m from the road they hung half a metre over the ground that is seen.
import {roadPoint,apron,SPAN,CHUNK} from './route.js'
import {built} from './vicinanza.js'
import {suolo} from './suolo.js'
import {presso} from './real-viali.js'
import {raccordi} from './raccordo.js'
import {intera} from './primo.js'

const {floor,min,max,abs}=Math,E=4.585*SPAN,RIM=-.00117*4.585*4.585
// height of the drawn road and of the gravel beside it over the plane of the road
const quota=l=>l<E?-.00117*(l/SPAN)**2:RIM-.01*(l-E)
// the paved meshes of the road being built; dropped once the cars stand on them
let lastre=[]
export const calpesta=(g,x,z)=>{lastre.push([g.attributes.position.array,g.index.array,x,z,g])}
// where one paving ends on another it comes down to it (once, before the cars settle)
let pari=false
export function* pareggiando(){if(pari)return 0;pari=true;return yield* raccordi(lastre)}
export const pareggia=()=>intera(pareggiando())
export const sgombra=()=>{lastre=[]}
// Q: a list of {x,z}. Every point gets y, the height it stands on, and pad, whether
// that is a paved mesh. All points in one pass over the triangles, so that no grid
// of a whole village's drives is built for them.
const C=4
export function calpesto(Q){
  pareggia()
  const cells=new Map()
  for(const q of Q){
    const n=presso(q.x,q.z),s=n.l<0?-1:1
    q.pad=false;q.via=n.dist<E+apron(n.d,s)&&n.d<(built[1]+1)*CHUNK // (no road is drawn past the last chunk)
    q.y=q.via?roadPoint(n.d,s*n.dist,quota(n.dist)).y:suolo(q.x,q.z)
    const k=floor(q.x/C)*65536+floor(q.z/C),l=cells.get(k);l?l.push(q):cells.set(k,[q])
  }
  for(const [P,I,ox,oz] of lastre)for(let i=0;i<I.length;i+=3){
    const a=3*I[i],b=3*I[i+1],c=3*I[i+2],ax=P[a]+ox,az=P[a+2]+oz,bx=P[b]+ox,bz=P[b+2]+oz,cx=P[c]+ox,cz=P[c+2]+oz
    const i0=floor(min(ax,bx,cx)/C),i1=floor(max(ax,bx,cx)/C),j0=floor(min(az,bz,cz)/C),j1=floor(max(az,bz,cz)/C)
    for(let u=i0;u<=i1;u++)for(let v=j0;v<=j1;v++){const l=cells.get(u*65536+v);if(!l)continue
      for(const q of l){
        const D=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);if(abs(D)<1e-9)break
        const s=((q.x-ax)*(cz-az)-(cx-ax)*(q.z-az))/D;if(s<-1e-4)continue
        const t=((bx-ax)*(q.z-az)-(q.x-ax)*(bz-az))/D;if(t<-1e-4||s+t>1.0001)continue
        const y=P[a+1]+s*(P[b+1]-P[a+1])+t*(P[c+1]-P[a+1]);if(y>q.y-.03&&y<q.y+1.2){q.y=max(q.y,y);q.pad=true}
      }}
  }
  return Q
}

// How far down a flat thing has to reach so that no corner of it hangs over the lawn:
// the lowest drawn ground under u0..u1, o0..o1 of a frame, a metre below y at most.
export const basso=(F,u0,u1,o0,o1,y)=>{let m=y;for(const u of [u0,(u0+u1)/2,u1])for(const o of [o0,o1])m=Math.min(m,suolo(F.ox+F.tx*u+F.nx*o,F.oz+F.tz*u+F.nz*o));return Math.max(m,y-1)}
// The foot of a leg, on its own ground and a little in it. (y: where the thing stands)
export const piede=(F,u,o,y,giu=.05)=>{const x=F.ox+F.tx*u+F.nx*o,z=F.oz+F.tz*u+F.nz*o,g=suolo(x,z);return [x,(Math.abs(g-y)<.9?g:y)-giu,z]}
