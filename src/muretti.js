// Real routes: the masonry parapets. Whiteface's Veterans' Memorial Highway
// (local anorthosite, 1930s), the Storm King Highway (granite rubble, 1922),
// the two old bridges of Kaaterskill Clove (bluestone) and the granite-faced
// Wilmington bridge on NY 86 (1935). Which sections
// carry a wall is muro() in luoghi-dati.js, read by the road builder too
// (road.js leaves its steel or plain wall out there); where a wall runs is the
// surveyed drop beside the road (rails.js), the masonry is STYLED.
// What is built here is the core: mortar, set back a finger behind the faces. The
// stones in front of it are real ones, laid one by one (conci.js, sassi.js). On weak
// machines there are none: there the faces are scanned stone, the coping laid stone
// by stone, so that the top line is broken, and a few face stones stand proud.
import {real,roadPoint,RAIL,clamp} from './route.js'
import {suolo} from './suolo.js'
import {muro} from './luoghi-dati.js'
import {L} from './real-casa.js'
import {lite,rich} from './leggero.js'
import {RECESS} from './conci.js'
import {fila} from './stampa.js'

const hash=(x,k=0)=>{const s=Math.sin(x*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)}
// layer, tint of the scan, tint of the coping, coping height and its spread
const cave={
  // (Whiteface: knee high, so that one looks out over it from the car)
  whiteface:{f:L.GRANITE,c:[.86,.88,.92],t:[.27,.275,.285],h:.13,v:.1,H:.5},
  ny218:{f:L.FIELD,c:[.262,.256,.247],p:1,b:.3,t:[.25,.25,.245],h:.15,v:.05},
  ny23a:{f:L.BLUESTONE,c:[.185,.191,.2],p:1,t:[.18,.19,.2],h:.13,v:.05},
  ny86:{f:L.GRANITE,c:[.8,.8,.8],t:[.27,.27,.265],h:.16,v:.02}
}
export function* muretti(Q){ // (in pieces: primo.js)
  const m=cave[real.id];if(!m)return
  if((!lite||rich)&&nuovi)return yield* nucleo(Q,m)
  const I=RAIL-.22,O=RAIL+.32,H=m.H??.72,V=(d,l,h)=>{const p=roadPoint(d,l,h);return [p.x,p.y,p.z]}
  const F={code:m.f,col:m.c,paint:m.p||0,g:-1e4,e:1e4,seed:3},cap={code:L.CONCRETE,col:m.t,paint:1,k:.9,g:-1e4,e:1e4,seed:5} // no coursed scan: its joints ran across every coping stone
  const far={...cap,k:1}
  let run=0
  for(const s of [-1,1]){
    let next=null
    for(let d=0;d+2<=real.length;d+=2){
      if(!muro(d,s)){next=null;continue}
      yield
      const p=roadPoint(d+1,s*RAIL,0),c=Q.cell(p.x,p.z),a=roadPoint(d,s*I,0),in_=[roadPoint(d,0,0),0],nx=in_[0].x-a.x,nz=in_[0].z-a.z,hint=[nx,0,nz],out=[-nx,0,-nz]
      // above-ground distances for the shader's splash and moss: from the verge
      const g=p.y-.05,Sf={...F,g,e:g+H+.2},y0=(q,l)=>{const p=roadPoint(q,s*l,0);return suolo(p.x,p.z)},toe=q=>clamp(Math.min(y0(q,O),y0(q,O+.35))-roadPoint(q,s*O,0).y-.3,-5.5,-.55),t0=toe(d),t1=toe(d+2)
      for(const M of [c.D,c.F]){
        M.face([V(d,s*I,-.25),V(d+2,s*I,-.25),V(d+2,s*I,H),V(d,s*I,H)],[d,-.25,d+2,-.25,d+2,H,d,H],Sf,hint)
        M.face([V(d,s*O,t0),V(d+2,s*O,t1),V(d+2,s*O,H),V(d,s*O,H)],[d+31,t0,d+33,t1,d+33,H,d+31,H],Sf,out)
      }
      // far: one plain coping course
      const y=H+m.h+m.v*.4;c.F.face([V(d,s*(I-.04),H),V(d+2,s*(I-.04),H),V(d+2,s*(I-.04),y),V(d,s*(I-.04),y)],[d,0,d+2,0,d+2,.2,d,.2],far,hint)
      c.F.face([V(d,s*(I-.04),y),V(d+2,s*(I-.04),y),V(d+2,s*(O+.04),y),V(d,s*(O+.04),y)],[d,0,d+2,0,d+2,.6,d,.6],far,[0,1,0])
      c.F.face([V(d,s*(O+.04),H),V(d+2,s*(O+.04),H),V(d+2,s*(O+.04),y),V(d,s*(O+.04),y)],[d,0,d+2,0,d+2,.2,d,.2],far,out)
      const end=e=>{for(const M of [c.D,c.F])M.face([V(e,s*I,-.25),V(e,s*O,e===d?t0:t1),V(e,s*O,H),V(e,s*I,H)],[0,-.25,.54,e===d?t0:t1,.54,H,0,H],Sf,[(e===d?-1:1)*(roadPoint(d+2,0,0).x-roadPoint(d,0,0).x),0,(e===d?-1:1)*(roadPoint(d+2,0,0).z-roadPoint(d,0,0).z)])}
      if(!muro(d-2,s))end(d);if(!muro(d+2,s))end(d+2)
      // near: the coping, stone by stone across the 2 m sections
      if(next===null||next<d)next=d
      while(next<d+2){
        const r=hash(next*1.7+s*9.1,1),len=.5+.72*r,e=Math.min(next+len,muro(d+2,s)?1e9:d+2);if(e-next<.12){next=e;break}
        pietra(c.D,V,next+.008,e-.008,s,I,O,H,m,cap,g);next=e;run++
      }
      // a few face stones standing proud of the bed
      const X=Q.near(p.x,p.z);for(let i=0;i<3;i++){const h=hash(d+i*.37,s+4);if(h<.35)continue
        const w=.2+.32*hash(d+i,s+5),q=d+.1+(1.8-w)*hash(d+i,s+6),z0=.03+.42*hash(d+i,s+7),z1=Math.min(H-.03,z0+.13+.16*hash(d+i,s+8)),b=(.018+.035*hash(d+i,s+9))*(m.b??1),l=s*(I-b),T={...Sf,k:.8+.5*h}
        X.face([V(q+.02,l,z0+.015),V(q+w-.02,l,z0+.02),V(q+w-.03,l,z1-.02),V(q+.03,l,z1-.015)],[q+7*h,z0,q+w+7*h,z0,q+w+7*h,z1,q+7*h,z1],T,hint)
        X.face([V(q+.03,l,z1-.015),V(q+w-.03,l,z1-.02),V(q+w,s*I,z1),V(q,s*I,z1)],[q,0,q+w,0,q+w,.05,q,.05],T,[nx,2,nz]);X.face([V(q+.02,l,z0+.015),V(q+w-.02,l,z0+.02),V(q+w,s*I,z0),V(q,s*I,z0)],[q,0,q+w,0,q+w,.05,q,.05],T,[nx,-2,nz])
        const f=[roadPoint(d+2,0,0).x-roadPoint(d,0,0).x,0,roadPoint(d+2,0,0).z-roadPoint(d,0,0).z];X.face([V(q+.02,l,z0+.015),V(q+.03,l,z1-.015),V(q,s*I,z1),V(q,s*I,z0)],[0,z0,0,z1,.05,z1,.05,z0],T,f.map(v=>-v));X.face([V(q+w-.02,l,z0+.02),V(q+w-.03,l,z1-.02),V(q+w,s*I,z1),V(q+w,s*I,z0)],[0,z0,0,z1,.05,z1,.05,z0],T,f)
      }
    }
  }
  return run
}
// The core behind real stones: raked mortar on all sides and a bed of it under the
// coping. Far off, where the stones end, it has their mean colour.
const nuovi=!/[?&]sassi=0/.test(globalThis.location?.search||'')
function* nucleo(Q,m){
  const r=rich?.055:RECESS,I=RAIL-.22+r,O=RAIL+.32-r,H=m.H??.72,V=(d,l,h)=>{const p=roadPoint(d,l,h);return [p.x,p.y,p.z]} // (the strong Mac: so far back that the stones are seen down to their widest, and a joint is a joint)
  const malta={ny218:[.2,.186,.165],whiteface:[.24,.235,.225],ny23a:[.15,.143,.13],ny86:[.24,.235,.22]}[real.id]
  const near={code:L.CONCRETE,col:malta,paint:1,k:1.6,seed:5},far={code:m.f,col:m.c,paint:m.p||0,seed:3},cap={code:L.CONCRETE,col:m.t,paint:1,k:1,seed:5}
  let da=-1,piede=0 // where the piece before ended, and its foot there: each was looked up twice
  for(const s of [-1,1])for(let d=0;d+2<=real.length;d+=2){
    if(!muro(d,s))continue
    yield
    const p=roadPoint(d+1,s*RAIL,0),c=Q.cell(p.x,p.z),a=roadPoint(d,s*I,0),z=roadPoint(d,0,0),hint=[z.x-a.x,0,z.z-a.z],out=hint.map(v=>-v),g=p.y-.05
    // the foot stands .3 m below the lower of the two heights as drawn (PLACEMENT's measurement)
    const y0=(q,l)=>{const p=roadPoint(q,s*l,0);return suolo(p.x,p.z)},toe=q=>clamp(Math.min(y0(q,O),y0(q,O+.35))-roadPoint(q,s*O,0).y-.3,-5.5,-.55),t0=da===s*d?piede:toe(d),t1=toe(d+2);da=s*(d+2);piede=t1
    for(const [M,F,C,y] of [rich?[c.D,{...far,seed:249},cap,H+m.h*.62]:[c.D,near,near,H+m.h*.28],[c.F,far,cap,H+m.h-.01]]){ // (rich: the stones end between 163 and 214 m, there the printed ones stand; seed 249: real-casa.js draws mortar up to there)
      const S={...F,g,e:g+H+.2},K={...C,g,e:g+H+.4},x=rich?fila(d,s):d // (rich: where these two metres stand in the picture of the stones)
      M.face([V(d,s*I,-.25),V(d+2,s*I,-.25),V(d+2,s*I,y),V(d,s*I,y)],[x,-.25,x+2,-.25,x+2,y,x,y],S,hint)
      M.face([V(d,s*O,t0),V(d+2,s*O,t1),V(d+2,s*O,y),V(d,s*O,y)],[d+31,t0,d+33,t1,d+33,y,d+31,y],{...far,g,e:g+H+.2},out)
      M.face([V(d,s*I,y),V(d+2,s*I,y),V(d+2,s*O,y),V(d,s*O,y)],[d,0,d+2,0,d+2,.6,d,.6],K,[0,1,0])
      for(const f of [d,d+2])if(!muro(f===d?d-2:d+2,s)){const k=f===d?-1:1,e=rich?f-k*.045:f,q=roadPoint(d+2,0,0),o=roadPoint(d,0,0);M.face([V(e,s*I,-.25),V(e,s*O,f===d?t0:t1),V(e,s*O,y),V(e,s*I,y)],[0,-.25,.54,f===d?t0:t1,.54,y,0,y],S,[k*(q.x-o.x),0,k*(q.z-o.z)])}
    }
  }
}
// one coping stone: eight jittered corners, a chipped bevel round the top
function pietra(M,V,d0,d1,s,I,O,H,m,S,g){
  const k=d0*3.3+s,j=(i,a)=>(hash(k,i)-.5)*2*a,h=m.h+m.v*hash(k,20)*hash(k,21),over=.05,b=.035+.02*hash(k,22),tone=.82+.36*hash(k,23),T={...S,col:S.col.map(v=>v*tone),g,e:g+H+.4}
  const c=(d,l,y,i)=>V(d,s*l,y+j(i+3,.008)),A=I-over+j(1,.022),B=O+over+j(2,.022),y0=H-.01,y1=H+h-b
  const lo=[c(d0,A,y0,0),c(d1,A+j(4,.012),y0,1),c(d1,B,y0,2),c(d0,B+j(5,.012),y0,3)],mi=[V(d0+j(6,.006),s*A,y1+j(7,.012)),V(d1+j(8,.006),s*(A+j(4,.012)),y1+j(9,.012)),V(d1,s*B,y1+j(10,.012)),V(d0,s*(B+j(5,.012)),y1+j(11,.012))]
  const y2=H+h,hi=[V(d0+b,s*(A+b),y2+j(12,.014)),V(d1-b,s*(A+b),y2+j(13,.014)),V(d1-b,s*(B-b),y2+j(14,.014)),V(d0+b,s*(B-b),y2+j(15,.014))]
  const mid=[0,1,2].map(i=>(hi[0][i]+hi[1][i]+hi[2][i]+hi[3][i])/4),u=(1.2*Math.floor(hash(k,24)*8)+.04)/S.k // each stone between two joints of the walk pattern (real-casa.js, layer 13)
  for(let i=0;i<4;i++){const n=(i+1)%4,x=(lo[i][0]+lo[n][0])/2-mid[0],z=(lo[i][2]+lo[n][2])/2-mid[2],w=i%2?B-A:d1-d0
    M.face([lo[i],lo[n],mi[n],mi[i]],[u,0,u+w,0,u+w,h,u,h],T,[x,0,z]);M.face([mi[i],mi[n],hi[n],hi[i]],[u,h,u+w,h,u+w-b,h+b*1.4,u+b,h+b*1.4],T,[x,Math.hypot(x,z),z])}
  M.face(hi,[u,0,u+d1-d0,0,u+d1-d0,B-A,u,B-A],T,[0,1,0])
}
