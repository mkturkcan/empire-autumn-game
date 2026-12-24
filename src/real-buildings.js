// Real routes: the mapped buildings, drawn on their OSM footprints at their
// true positions and orientations (tools/real-route.mjs footprints), plus
// the side roads and drives that join the route, parking pads, poles on the
// mapped power lines, and the yards around the houses.
//
// Footprint-real: outline, position, orientation, the ground under it, and
// any OSM levels/height/roof/material/name/use tags. Styled (from general
// knowledge of Upstate New York building): storeys where untagged, the roof
// form (gable on rectangular plans, cross gables on L and T plans, hipped,
// gambrel barns, flat behind a parapet on main-street blocks), siding,
// paint, trim, windows, doors, porches, chimneys, dormers, steeples, signs,
// drives, mailboxes and woodpiles. The Whiteface Castle, the summit
// buildings and the toll house come from src/real-special.js.
//
// Every 160 m cell is one T.LOD of two merged meshes (detail with recessed
// windows, porches and trim; far: shells, flat glass and roofs) in one
// material (src/real-casa.js), plus one ground mesh for drives and pads.
import * as T from 'three'
import {real,roadPoint,sidePoint,heading,towns,PAVE,mix,smooth,otherRoad,realCover} from './route.js'
import * as infissi from './infissi.js'
import * as gronde from './gronde.js'
import * as minuterie from './minuterie.js'
import {buildingMaterial,signAtlas,L,C} from './real-casa.js'
import {suolo} from './suolo.js'
import {platzMaterial} from './platz.js'
import {lite,rich,lavish,apparecchio} from './leggero.js'
import {frei} from './frei.js'
import {satt} from './cantina.js'
import {posto,Elenco} from './elenco.js'
import {calpesta,basso} from './calpesto.js'
import {specialStructure,summitGrounds} from './real-special.js'
import {yardProps,villageStreets,blob,recinti,poi,accosto,primo,buche,passi} from './real-yard.js'
import {giardini} from './real-giardini.js'
import {mostra} from './vetrina.js'
import {dimora} from './real-stile.js'
import {opificio} from './real-opificio.js'
import {fumo} from './real-fumo.js'
import {Siepi,siepeMesh} from './real-siepi.js'
import {fianco,dentro} from './real-fianchi.js'
import {viale,via,stendiVie,capo,presso,bordo,limite,avanti,ritira} from './real-viali.js'
import {posa} from './lastrico.js' // no plant of the survey stays standing there (landscape.js)
import {addLamp} from './lumi.js'
import './luoghi-dati.js'
import {piazzali,stalli} from './piazzali.js'
import {scale} from './ottobre.js'
import {Passaggio,LARGO} from './cambio.js'
import {Quartiere,centro,intero} from './quartiere.js'
import {intera,fette} from './primo.js'

// Yards in the land cover (route.js realCover, 10 m cells), once at load,
// before the ground, grass and trees read it: no tree canopy on or right
// beside a footprint, and mown lawn round the houses where the map has wood,
// field or wetland. The scatter keeps a few yard trees at low canopy.
function carveYards(){
  const c=realCover;if(!c||!real?.footprints)return
  for(const f of real.footprints){
    const p=f.p;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,A=0
    for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);A+=q[0]*r[1]-r[0]*q[1]}
    A=Math.abs(A/2);if(A<5)continue
    const small=A<40||/shed|garage|hut|roof|carport/.test(f.kind||''),ring=small?0:A>300?22:17
    const dist=(x,z)=>{let ins=false,m=1e9
      for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j]
        if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])ins=!ins
        const ex=b[0]-a[0],ez=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1)))
        m=Math.min(m,Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t))}
      return ins?0:m}
    const R=Math.max(9,ring)
    for(let j=Math.floor((z0-R-c.z0)/c.step);j<=Math.floor((z1+R-c.z0)/c.step);j++)for(let i=Math.floor((x0-R-c.x0)/c.step);i<=Math.floor((x1+R-c.x0)/c.step);i++){
      if(i<0||j<0||i>=c.w||j>=c.h)continue
      const k=j*c.w+i,b=c.v[k],cls=b&15,dens=b>>4,dd=dist(c.x0+(i+.5)*c.step,c.z0+(j+.5)*c.step)
      if(dd<9)c.v[k]=(cls===0||cls===2||cls===5||cls===6)&&!small?1:cls
      else if(dd<ring&&(cls===0||cls===2||cls===5||cls===6))c.v[k]=Math.min(dens,3)<<4|1
    }
  }
}
carveYards()

const TAU=Math.PI*2
const hash=(x,k=0)=>{const s=Math.sin(x*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)}
const pick=(arr,h)=>arr[Math.min(arr.length-1,Math.floor(h*arr.length))]
const wpick=(list,h)=>{let t=0;for(const [w] of list)t+=w;let a=h*t;for(const e of list){a-=e[0];if(a<=0)return e[1]}return list[list.length-1][1]}

// ---- packed mesh builder: position f32, normal i8, uv f32 (world metres), tint u8, info u8
export class Mesh{
  // packed as they come, in typed arrays that grow (elenco.js): a village is
  // two million vertices
  // diviso: windows and doors apart, as g.finestre, and the shop panes, as
  // g.vetrine, each for its own program (buildingMaterial in real-casa.js)
  constructor(ox=0,oz=0,diviso=false){this.ox=ox;this.oz=oz;this.count=0;this.idx=new Elenco(Uint32Array);this.cap=0;this.ni=0;this.diviso=diviso}
  grow(){
    const n=this.cap?Math.ceil(this.cap*(this.cap<4096?1.5:1.25)):1024
    if(this.cap){this.pos=posto(this.pos,n*3);this.nrm=posto(this.nrm,n*4);this.uv=posto(this.uv,n*2);this.tint=posto(this.tint,n*4);this.info=posto(this.info,n*4)}
    else{this.pos=new Float32Array(n*3);this.nrm=new Int8Array(n*4);this.uv=new Float32Array(n*2);this.tint=new Uint8ClampedArray(n*4);this.info=new Uint8Array(n*4)}
    this.cap=n
  }
  vtx(p,n,u,v,S,iy,iz){
    const i=this.count++;if(i>=this.cap)this.grow()
    const a=i*3,b=i*4,d=i*2,c=S.col,k=S.k||1,y=p[1]
    this.pos[a]=p[0]-this.ox;this.pos[a+1]=y;this.pos[a+2]=p[2]-this.oz
    this.nrm[b]=n[0]*127;this.nrm[b+1]=n[1]*127;this.nrm[b+2]=n[2]*127
    // (the wall under a window: how far across it this corner lies, 1 to 7, for the runs of dirt below the horns of the sill, real-casa.js. The three bits below are the level, cambio.js, the fourth says shared, quartiere.js)
    this.nrm[b+3]=S.largo?1+Math.round(6*Math.max(0,Math.min(1,(u-S.da)/S.largo)))<<4:0
    // S.k: scale the scan on this style (big rough-cut blocks, fine trim)
    this.uv[d]=u*k;this.uv[d+1]=v*k
    // alpha: paint flag; 254 / 1 mark wall under a window sill (streaks)
    this.tint[b]=c[0]*255;this.tint[b+1]=c[1]*255;this.tint[b+2]=c[2]*255;this.tint[b+3]=S.paint?(S.ua?254:255):(S.ua?1:0)
    // (there the third number says two things: 1 to 15, steps of 20 cm below the sill, and 16 for every half metre from the sill up to the eave)
    this.info[b]=S.code;this.info[b+1]=iy??Math.max(0,Math.min(255,(y-S.g)*10));this.info[b+2]=iz??(S.largo?S.su+1+Math.max(0,Math.min(14,Math.round((S.e-y)*5))):Math.max(0,Math.min(255,(S.e-y)*10)));this.info[b+3]=S.fine?247:(S.seed&255)===250?249:S.seed|0
    // S.fine: a bar thinner than a hand, one of many (seed 247): the picture is marked there with .95 in its fourth number, and air.js lays no contact shade on it.
    // S.neve, the height of its top: a small thing that carries a cushion of snow (real-casa.js). Seed 250 says so, and how many centimetres below the top.
    if(S.neve!=null&&iz==null){this.info[b+2]=Math.max(0,Math.min(255,((S.neve.call?S.neve(p):S.neve)-y)*100+.5));this.info[b+3]=250}
    return i
  }
  // convex polygon (3 or 4 points), normal toward hint
  face(pts,uvs,S,hint,iy,iz){
    if(this.diviso&&(S.code===C.GLASS||S.code===C.DOOR)){const k=S.code===C.GLASS&&(S.seed&15)>4&&(S.seed&15)<8?'vetrine':'finestre';return (this[k]??=new Mesh(this.ox,this.oz)).face(pts,uvs,S,hint,iy,iz)}
    if(iy!=null&&S.code>32.5&&S.code<35.5){iy=Math.min(255,Math.round(iy*5));iz=Math.min(255,Math.round(iz*5))} // panes, doors, shutters: their size in steps of 2 cm (real-casa.js)
    const [a,b,c]=pts
    let nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    let m=Math.hypot(nx,ny,nz);if(m<1e-9){if(pts.length<4)return;const d=pts[3];nx=(c[1]-a[1])*(d[2]-a[2])-(c[2]-a[2])*(d[1]-a[1]);ny=(c[2]-a[2])*(d[0]-a[0])-(c[0]-a[0])*(d[2]-a[2]);nz=(c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0]);m=Math.hypot(nx,ny,nz);if(m<1e-9)return}
    nx/=m;ny/=m;nz/=m
    const flip=hint&&nx*hint[0]+ny*hint[1]+nz*hint[2]<0
    if(flip){nx=-nx;ny=-ny;nz=-nz}
    const n=[nx,ny,nz],i0=this.count
    for(let i=0;i<pts.length;i++)this.vtx(pts[i],n,uvs[2*i],uvs[2*i+1],S,iy,iz)
    // three.js front faces are counter-clockwise: the cross product above
    // points along the normal for a,b,c, so keep that order unless flipped
    if(pts.length===3)flip?this.idx.push(i0,i0+2,i0+1):this.idx.push(i0,i0+1,i0+2)
    else flip?this.idx.push(i0,i0+2,i0+1,i0,i0+3,i0+2):this.idx.push(i0,i0+1,i0+2,i0,i0+2,i0+3)
  }
  // the same with a normal at every corner, for round and leafy things
  dolce(pts,ns,uvs,S){
    const [a,b,c]=pts,n=ns[0],i=this.count,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
    const flip=(uy*vz-uz*vy)*n[0]+(uz*vx-ux*vz)*n[1]+(ux*vy-uy*vx)*n[2]<0
    for(let k=0;k<pts.length;k++)this.vtx(pts[k],ns[k],uvs[2*k],uvs[2*k+1],S)
    flip?this.idx.push(i,i+2,i+1):this.idx.push(i,i+1,i+2);if(pts.length>3)flip?this.idx.push(i,i+3,i+2):this.idx.push(i,i+2,i+3)
  }
  // Porch builders say here where their roof stands: frame, from, to, depth, floor, ceiling, and which ends are open to the side.
  tetto(F,u0,u1,dep,y0,y1,l=1,r=1){this.Y?.tetto(F,u0,u1,dep,y0,y1,l,r);(this.ripari??=[]).push({F,a:u0-(l?.3:.4),b:u1+(r?.3:.4),u0,u1,dep,y0,y1,l,r,k:(this.case??=[0]).length-1})}
  // a new house begins (what stands under a roof is looked for in its own house only)
  casa(){this.Y?.casa();(this.case??=[0]).push(this.count);(this.caseF??=[0]).push(this.finestre?.count||0)}
  // Under such a roof one sees less of the sky: the wall behind is darker than the rail before it. The faces are cut along the edges of that room, and what lies
  // inside carries its shade in the paint flag, which says only 0, 1, 254 and 255: 2–112 and 143–253 were free. No attribute and no program more.
  ombreggia(){
    const S=this.case||[0],I=this.idx.a,N=this.idx.length,per=[],out=new Elenco(Uint32Array),buio=new Map();for(const r of this.ripari)(per[r.k]??=[]).push(r)
    let k=0
    for(let t=0;t<N;){
      const a=I[t],b=I[t+1],c=I[t+2],due=I[t+3]===a&&t+5<N;while(k+1<S.length&&a>=S[k+1])k++
      const p=due&&I[t+4]===c?[a,b,c,I[t+5]]:due&&I[t+5]===b?[a,I[t+4],b,c]:[a,b,c],m=p.length===4?6:3,V=per[k]
      let q=[p];if(V&&!ASCIUTTE.has(this.info[a*4]))for(const r of V)q=q.flatMap(z=>this.taglia(z,r,buio))
      if(q.length===1&&q[0]===p)for(let j=0;j<m;j++)out.push(I[t+j]);else for(const z of q)for(let j=2;j<z.length;j++)out.push(z[0],z[j-1],z[j])
      t+=m
    }
    frei(I);this.idx=out;const T4=this.tint
    for(const [i,s] of buio){const v=Math.round(110*s);if(v)T4[i*4+3]=T4[i*4+3]>127?253-v:2+v}
  }
  // one face against one roof: the same face back, or its pieces
  taglia(p,r,buio){
    const F=r.F,b4=p[0]*4,nx=this.nrm[b4]/127,ny=this.nrm[b4+1]/127,nz=this.nrm[b4+2]/127,fuori=nx*F.nx+nz*F.nz,lato=Math.abs(nx*F.tx+nz*F.tz)>.5,hi=r.dep-.26,E=1e-3
    const lo=fuori>.5?-.3:-.004,y0=ny<-.3?r.y0+.5:r.y0-.03,y1=ny>.3?r.y0+1.4:ny<-.3?r.y1+.04:r.y1,a=lato&&r.l?r.u0-.01:r.a,b=lato&&r.r?r.u1+.01:r.b
    const q=p.map(i=>{const x=this.pos[i*3]+this.ox-F.ox,z=this.pos[i*3+2]+this.oz-F.oz;return [x*F.tx+z*F.tz,x*F.nx+z*F.nz,this.pos[i*3+1],i]}),est=k=>{let u=1e9,v=-1e9;for(const c of q){u=Math.min(u,c[k]);v=Math.max(v,c[k])}return [u,v]}
    const [ua,ub]=est(0);if(ub<a+E||ua>b-E)return [p]
    const [oa,ob]=est(1);if(ob<lo+E&&!(ob>=lo&&fuori>.5)||oa>hi-E)return [p]
    const [ya,yb]=est(2);if(yb<y0+(Math.abs(ny)>.3?0:.03+E)||ya>y1-E)return [p]
    const om=c=>{const t=Math.max(0,(r.y1-c[2])/(r.y1-r.y0)),z=1-Math.min(1,Math.max(0,c[1]/r.dep)),e=Math.max(0,Math.min(1,r.l?(c[0]-r.a)/1.2:1,r.r?(r.b-c[0])/1.2:1));return e*(ny>.3?.08+.85*z:ny<-.3?.4+.45*z:Math.max(.1,1-.72*t)*(.45+.55*z))}
    const scuro=(c,i)=>buio.set(i,Math.max(buio.get(i)||0,Math.min(1,om(c))))
    // (what is shorter than a step goes in or stays out as a whole. Along the open ends the shade fades over a step and a half: long faces are cut there as well)
    const piani=[];if(ub-ua>.7)piani.push([0,a],[0,b]);if(ob-oa>.7)piani.push([1,hi]);if(yb-ya>.7)piani.push([2,y1]);if(ub-ua>1.5&&r.b-r.a>3){if(r.l)piani.push([0,r.a+1.2]);if(r.r)piani.push([0,r.b-1.2])}
    let P=[q],tagliato=false;const nati=new Map()
    for(const [k,v] of piani)P=P.flatMap(z=>{let g=false,h=false;for(const c of z){if(c[k]<v-E)g=true;if(c[k]>v+E)h=true}if(!g||!h)return [z]
      tagliato=true;const A=[],B=[]
      z.forEach((c,j)=>{const d=z[(j+1)%z.length],s=c[k]-v,w=d[k]-v;if(s<=E)A.push(c);if(s>=-E)B.push(c)
        if(s<-E&&w>E||s>E&&w<-E){const [e,f]=c[3]<d[3]?[c,d]:[d,c],key=e[3]+','+f[3]+','+k+','+v;let m=nati.get(key);if(!m){const g=(v-e[k])/(f[k]-e[k]);nati.set(key,m=[0,1,2].map(j=>e[j]+(f[j]-e[j])*g));m.push(this.fra(e[3],f[3],g,buio))}A.push(m);B.push(m)}})
      return [A,B].filter(z=>z.length>2)})
    const dentro=z=>{let u=0,o=0,y=0;for(const c of z){u+=c[0];o+=c[1];y+=c[2]}u/=z.length;o/=z.length;y/=z.length;return u>a&&u<b&&(o>lo||fuori>.5&&o>-.3)&&o<hi&&y>y0&&y<y1+E}
    if(!tagliato){if(dentro(q))for(const c of q)scuro(c,c[3]);return [p]}
    const copie=new Map();return P.map(z=>dentro(z)?z.map(c=>{let i=copie.get(c[3]);if(i==null){copie.set(c[3],i=this.fra(c[3],c[3],0,buio));scuro(c,i)}return i}):z.map(c=>c[3]))
  }
  // a new corner between two others
  fra(i,j,f,buio){
    const n=this.count++;if(n>=this.cap)this.grow()
    for(const [A,k,R] of [[this.pos,3],[this.nrm,4,1],[this.uv,2],[this.tint,4,1],[this.info,4,1]])for(let c=0;c<k;c++){const v=A[i*k+c]+(A[j*k+c]-A[i*k+c])*f;A[n*k+c]=R?A===this.nrm&&c>2?Math.round(v/16)*16:Math.round(v):v}
    const s=(buio.get(i)||0)*(1-f)+(buio.get(j)||0)*f;if(s)buio.set(n,s)
    return n
  }
  geometry(){
    if(!this.idx.length)return null
    if(this.ripari){if(this.finestre){this.finestre.ripari=this.ripari;this.finestre.case=this.caseF}this.ombreggia()}
    const g=new T.BufferGeometry(),n=this.count,I=this.idx.fine()
    g.setAttribute('position',new T.BufferAttribute(posto(this.pos,n*3),3))
    g.setAttribute('nrm',new T.BufferAttribute(posto(this.nrm,n*4),4,true))
    g.setAttribute('wuv',new T.BufferAttribute(posto(this.uv,n*2),2))
    g.setAttribute('tint',new T.BufferAttribute(new Uint8Array(posto(this.tint,n*4).buffer),4,true))
    g.setAttribute('info',new T.BufferAttribute(posto(this.info,n*4),4,false))
    g.setIndex(new T.BufferAttribute(n>65535?I:Uint16Array.from(I),1));if(n<=65535)frei(I)
    g.userData.sola=true // (nobody else has these lists: cantina.js)
    this.pos=this.nrm=this.uv=this.tint=this.info=null;this.idx=new Elenco(Uint32Array)
    g.computeBoundingSphere()
    if(this.diviso){g.divisa=true;g.finestre=this.finestre?.geometry();g.vetrine=this.vetrine?.geometry()}
    return g
  }
}
// (glass, signs, lamps, ground, leaves and poles keep their paint flag: it says other things there)
const ASCIUTTE=new Set([33,37,39,40,43,45,47,48,49,58])
// The third level: what one sees from the pavement only, sills and gutters, handles and bolts. It joins the detail and the near cells under 38 m from the car.
// Cells of 24 m, on roads of 15 km hundreds of them, and all together one draw (quartiere.js; built at the end of real-luoghi.js, with the atlas of the small
// prints). Every near writer X carries the one of the place it stands at as X.Y, or null where the road is too far away for it ever to be seen.
const PASSO=24;export const minuzie=new Map()
export const minuta=(x,z)=>{if(lite&&!lavish)return null;const i=Math.floor(x/PASSO),j=Math.floor(z/PASSO),k=i+','+j;let c=minuzie.get(k);if(!c)minuzie.set(k,c=new Mesh((i+.5)*PASSO,(j+.5)*PASSO));return c}
// What FACADE's carpenters make (infissi.js, gronde.js, minuterie.js) is drawn on top of the plain house, and the finest of it only where the road sees that wall
// from within 38 m: a back wall keeps what it had.
const fa={...infissi,...gronde,...minuterie},{finestra,persiane,porta}=infissi,{canale,pluviale,mensola,rampa,cornice}=gronde
const veduta=(F,u,o=0,giro)=>{const x=F.ox+F.tx*u+F.nx*o,z=F.oz+F.tz*u+F.nz*o,q=toDL(x,z);if(!q||Math.abs(q.l)>40)return false
  for(let t=-36;t<=36;t+=6){const d=q.d+t;if(d<0||d>real.length)continue;const p=roadPoint(d,0,0,vista),a=p.x-x,b=p.z-z;if((giro||a*F.nx+b*F.nz>.6)&&a*a+b*b<1444)return true}return false}
const vista=new T.Vector3();let attrezzi;const mano=()=>attrezzi??=kit()
const strati=(M,X,F,u,o,giro)=>({M,X,Y:X?.Y&&veduta(F,u,o,giro)?X.Y:null}) // (giro: seen from every side, a post, a chimney)
// a frame on the ground: origin, unit axis t, unit side axis n (both in x,z)
export const frame=(ox,oz,tx,tz,nx=tz,nz=-tx)=>({ox,oz,tx,tz,nx,nz})
const at=(F,u,o,y)=>[F.ox+F.tx*u+F.nx*o,y,F.oz+F.tz*u+F.nz*o]
// faces: f front (+n), b back, l (-t), r (+t), t top, d bottom
export function box(M,F,u0,u1,o0,o1,y0,y1,S,faces='fblrtd'){
  const T_=[F.tx,0,F.tz],N_=[F.nx,0,F.nz]
  // the lumber scan's grain runs level: on an upright post it is turned to stand
  const su=S.code===L.LUMBER&&y1-y0>4*Math.max(u1-u0,o1-o0),q=(a,b)=>su?[y0,a,y0,b,y1,b,y1,a]:[a,y0,b,y0,b,y1,a,y1]
  if(faces.includes('f'))M.face([at(F,u0,o1,y0),at(F,u1,o1,y0),at(F,u1,o1,y1),at(F,u0,o1,y1)],q(u0,u1),S,N_)
  if(faces.includes('b'))M.face([at(F,u0,o0,y0),at(F,u1,o0,y0),at(F,u1,o0,y1),at(F,u0,o0,y1)],q(u0,u1),S,[-N_[0],0,-N_[2]])
  if(faces.includes('l'))M.face([at(F,u0,o0,y0),at(F,u0,o1,y0),at(F,u0,o1,y1),at(F,u0,o0,y1)],q(o0,o1),S,[-T_[0],0,-T_[2]])
  if(faces.includes('r'))M.face([at(F,u1,o0,y0),at(F,u1,o1,y0),at(F,u1,o1,y1),at(F,u1,o0,y1)],q(o0,o1),S,T_)
  if(faces.includes('t'))M.face([at(F,u0,o0,y1),at(F,u1,o0,y1),at(F,u1,o1,y1),at(F,u0,o1,y1)],[u0,o0,u1,o0,u1,o1,u0,o1],S,[0,1,0])
  if(faces.includes('d'))M.face([at(F,u0,o0,y0),at(F,u1,o0,y0),at(F,u1,o1,y0),at(F,u0,o1,y0)],[u0,o0,u1,o0,u1,o1,u0,o1],S,[0,-1,0])
}
const sty=(code,col,o={})=>({code,col,paint:0,g:-1e4,e:1e4,seed:0,...o})
// What a porch floor is made of: grey enamel, boards gone silver, the old oxblood and green. Lumber as it came from the photographs lay orange between white railings.
const ASSITI=[[.17,.18,.18],[.215,.2,.17],[.145,.15,.15],[.25,.232,.2],[.1,.03,.022],[.035,.06,.045]]
export const tavolato=(h,o)=>sty(L.LUMBER,ASSITI[Math.min(5,Math.max(0,Math.floor(h*6)))],{paint:1,seed:3,...o})
// icicles hanging from an eave line a -> b (world x,y,z): crossed blades
// whose tips lie at the eave until the vertex shader lets them down when it snows
const ICE={code:C.ICE,col:[1,1,1],paint:0,g:0,e:0,seed:0}
export function icicles(X,a,b,seed){
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);if(len<.5)return
  const tx=dx/len,tz=dz/len,n=Math.floor(len/.36)
  for(let i=0;i<n;i++){
    const r=hash(seed+i*1.37,61);if(r<.36)continue
    const t=(i+.3+.4*r)/n,x=a[0]+dx*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+dz*t
    const L_=Math.min(2.5,.14+Math.pow(hash(seed+i*2.11,62),2)*.85),w=.03+L_*.05,own=1+Math.floor(hash(seed+i*3.7,63)*254)
    ICE.seed=Math.round(w*1000) // mm: without snow the same blades are the drops (real-casa.js)
    for(const [ux,uz] of [[tx,tz],[-tz,tx]]){
      const i0=X.count,nrm=[-uz,0,ux]
      X.vtx([x-ux*w,y,z-uz*w],nrm,0,0,ICE,0,own)
      X.vtx([x+ux*w,y,z+uz*w],nrm,1,0,ICE,0,own)
      X.vtx([x,y,z],nrm,.5,1,ICE,Math.round(L_*100),own) // (it lies folded: only the visible program lets it down in frost. The shadow maps draw what is here, and in dry weather dark drips hung under every eave)
      X.idx.push(i0,i0+1,i0+2,i0,i0+2,i0+1)
    }
  }
}

// ---- world queries
// The terrain beyond 32 m from the road is laid out by sidePoint(), which
// shifts along world x past that offset; invert that mapping to read the
// game's own ground at a world point.
let roadIndex=null
function index(){
  if(roadIndex)return roadIndex
  const m=new Map(),p=new T.Vector3(),pts=[]
  for(let d=-280;d<=real.length+280;d+=3){roadPoint(d,0,0,p);const k=Math.floor(p.x/40)*8192+Math.floor(p.z/40);if(!m.has(k))m.set(k,[]);m.get(k).push(d,p.x,p.z)}
  return roadIndex=m
}
export function nearestD(x,z,reach=400){
  const m=index(),cx=Math.floor(x/40),cz=Math.floor(z/40)
  let best=1e18,at=0
  for(let r=0;r<=Math.ceil(reach/40);r++){
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
      const list=m.get((cx+i)*8192+cz+j);if(!list)continue
      for(let k=0;k<list.length;k+=3){const q=(list[k+1]-x)**2+(list[k+2]-z)**2;if(q<best){best=q;at=list[k]}}
    }
    if(best<((r)*40)**2)break
  }
  return {d:at,dist:Math.sqrt(best)}
}
const tmp=new T.Vector3(),tmp2=new T.Vector3()
// The lines 32 m to either side of the road, every 2 m. Ground beyond them is
// found by walking 420 of these points; from a table that costs a microsecond,
// through roadPoint it was a quarter of the villages' build time.
let edges=null
const EDGE0=-720
function edge(s){
  if(!edges){const n=Math.ceil((real.length-2*EDGE0)/2)+1;edges={};for(const k of [-1,1]){const x=new Float64Array(n),z=new Float64Array(n);for(let i=0;i<n;i++){sidePoint(EDGE0+2*i,32*k,0,tmp);x[i]=tmp.x;z[i]=tmp.z}edges[k]={x,z,n}}}
  return edges[s]
}
export function toDL(x,z){
  let {d}=nearestD(x,z)
  for(let it=0;it<3;it++){
    roadPoint(d,0,0,tmp);roadPoint(d+1,0,0,tmp2)
    const fx=tmp2.x-tmp.x,fz=tmp2.z-tmp.z,fl=Math.hypot(fx,fz)||1
    d+=((x-tmp.x)*fx+(z-tmp.z)*fz)/fl
  }
  roadPoint(d,0,0,tmp);roadPoint(d,1,0,tmp2)
  const rx=tmp2.x-tmp.x,rz=tmp2.z-tmp.z,l=(x-tmp.x)*rx+(z-tmp.z)*rz
  if(Math.abs(l)<=32)return {d,l}
  const s=Math.sign(l),E=edge(s),i0=Math.max(0,Math.ceil((d-420-EDGE0)/2)),i1=Math.min(E.n-1,Math.floor((d+420-EDGE0)/2));let bestL=null,bestD=d
  for(let i=i0+1,p=E.z[i0]-z;i<=i1;i++){
    const g=E.z[i]-z
    if(Math.sign(g)!==Math.sign(p)){
      const t=p/(p-g),lx=32*s+(x-E.x[i-1]-(E.x[i]-E.x[i-1])*t)
      if(Math.sign(lx)===s&&(bestL==null||Math.abs(lx)<Math.abs(bestL))){bestL=lx;bestD=EDGE0+2*(i-1+t)}
    }
    p=g
  }
  return bestL==null?null:{d:bestD,l:bestL}
}
// The ground as it is DRAWN (suolo.js), not the survey: yards, porches, posts and
// cars stood up to 8 m over or under the slope that is really seen.
// While the villages are built the same corners are asked for again and again.
let ricorda=null
export function groundAt(x,z){
  let k=0
  if(ricorda){k=(Math.imul(Math.round(x*32),73856093)^Math.imul(Math.round(z*32),19349663))>>>19;if(ricorda.x[k]===x&&ricorda.z[k]===z)return ricorda.y[k]}
  const q=toDL(x,z),y=q?suolo(x,z):null
  if(ricorda){ricorda.x[k]=x;ricorda.z[k]=z;ricorda.y[k]=y}
  return y
}

// ---- New York paint, roofs, regional looks
const WHITE=[.74,.73,.69],CREAM=[.72,.66,.5],YELLOW=[.74,.62,.34],RED=[.32,.055,.035],SAGE=[.36,.41,.31],SLATE=[.3,.37,.44],GREY=[.46,.45,.42],
  BROWN=[.17,.11,.065],FOREST=[.07,.14,.09],PALE=[.55,.6,.62],TAN=[.55,.47,.35],CHAR=[.12,.12,.12],BUFF=[.62,.58,.5],MOSS=[.24,.26,.16]
const paints={
  village:[[7,WHITE],[2,CREAM],[1,YELLOW],[1,SAGE],[1,SLATE],[2,GREY],[1,PALE],[1,TAN],[.6,RED],[.5,BUFF]],
  suburb:[[6,WHITE],[3,GREY],[2,BUFF],[2,PALE],[1,SLATE],[1,CREAM],[1,TAN],[.6,SAGE],[.4,RED]],
  adirondack:[[4,BROWN],[2,FOREST],[2,WHITE],[2,GREY],[1,MOSS],[1,TAN],[1,RED],[1,CREAM]],
}
const trims={light:[[6,[.78,.77,.73]],[1,[.7,.66,.55]]],dark:[[3,[.78,.77,.73]],[1,[.06,.07,.06]],[1,[.1,.17,.11]],[1,[.32,.06,.04]]]}
const shutterCols=[[.03,.035,.03],[.05,.1,.06],[.2,.04,.03],[.08,.1,.14],[.32,.3,.27]]
const doorCols=[[.28,.04,.03],[.03,.03,.03],[.05,.11,.07],[.2,.12,.06],[.07,.1,.16],[.72,.71,.68]]
const asphaltCols=[[.13,.13,.13],[.2,.19,.18],[.24,.2,.16],[.16,.17,.18],[.28,.27,.26]]
const metalCols=[[.06,.16,.09],[.3,.05,.035],[.42,.43,.44],[.1,.1,.1],[.2,.12,.07],[.22,.3,.38]]
const look=()=>real?.id==='ny218'?'suburb':/whiteface|ny86|ny73/.test(real?.id)?'adirondack':'village'

// OSM use: anything that has a name and a commercial tag reads as a shop
const SHOP=/^(retail|commercial|shop|restaurant|bar|cafe|ice_cream|supermarket|theatre|hairdresser|dry_cleaning|gallery|furniture|bank|pharmacy|convenience|fuel|pub|fast_food|kiosk|marketplace|office)$/
const CIVIC=/^(civic|public|townhall|library|post_office|museum|information|school|college|government|courthouse)$/
const CHURCH=/^(church|chapel|place_of_worship|cathedral|religious)$/
const SMALL=/^(garage|garages|shed|carport|hut|cabin|kiosk|toilets|shelter|greenhouse|boathouse|outbuilding|storage_tank|roof|pavilion|veranda|quonset_hut|farm_auxiliary)$/
const BRAND=[[/mobil|sunoco|citgo|shell|getty|exxon|valero/i,'GAS'],[/stewart/i,'ICE CREAM · GAS'],[/cumberland/i,'GAS · MARKET'],[/dollar general/i,'GENERAL STORE'],[/^tops$/i,'SUPERMARKET']]

// ---- footprint geometry
const area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1]}return a/2}
function obb(p){
  let best=null
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],ang=Math.atan2(b[1]-a[1],b[0]-a[0]),c=Math.cos(ang),s=Math.sin(ang)
    let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity
    for(const [x,z] of p){const u=x*c+z*s,v=-x*s+z*c;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
    const A=(u1-u0)*(v1-v0)
    if(!best||A<best.A-1e-6)best={A,ang,u0,u1,v0,v1}
  }
  let {ang,u0,u1,v0,v1}=best
  if(v1-v0>u1-u0){ang+=Math.PI/2;[u0,u1,v0,v1]=[v0,v1,-u1,-u0]}
  const c=Math.cos(ang),s=Math.sin(ang),u=(u0+u1)/2,v=(v0+v1)/2
  return {ang,c,s,x:u*c-v*s,z:u*s+v*c,hu:(u1-u0)/2,hv:(v1-v0)/2,A:best.A}
}
// A crooked outline hard by the road: its box turns to the side that looks at
// the road. Laid along another side it would stick a corner out over the verge,
// and the set-back (real-viali.js, ritira) would take half of the house with it
function diFronte(f,p,A,B){
  if(p.length>7||!limite(f)||rectangles(p,B))return B
  const n=nearestD(B.x,B.z),q=roadPoint(n.d,0,0),dx=q.x-B.x,dz=q.z-B.z,m=Math.hypot(dx,dz)||1;let b=null
  for(let i=0;i<p.length;i++){// the corners run counter-clockwise: outwards is (ez,-ex)
    const a=p[i],c=p[(i+1)%p.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<3.5)continue
    const ex=(c[0]-a[0])/l,ez=(c[1]-a[1])/l,w=(ez*dx-ex*dz)/m;if(w>.75&&(!b||w*l>b.w))b={w:w*l,x:(a[0]+c[0])/2,z:(a[1]+c[1])/2,ex,ez,l}}
  if(!b)return B
  let t=Math.abs(Math.atan2(b.ez,b.ex)-B.ang)%(Math.PI/2);t=Math.min(t,Math.PI/2-t);if(t<.14)return B
  let fondo=0;for(const [x,z] of p)fondo=Math.max(fondo,(z-b.z)*b.ex-(x-b.x)*b.ez)
  const dep=Math.min(A/b.l,fondo),w=A/dep,x=b.x-b.ez*dep/2,z=b.z+b.ex*dep/2,g=w>=dep
  return {ang:Math.atan2(b.ez,b.ex)+(g?0:Math.PI/2),c:g?b.ex:-b.ez,s:g?b.ez:b.ex,x,z,hu:Math.max(w,dep)/2,hv:Math.min(w,dep)/2,A:w*dep}
}
// Rectilinear plans become up to five rectangles (main block and wings):
// cells between the snapped vertex coordinates, merged greedily.
function rectangles(p,B){
  const loc=p.map(([x,z])=>{const dx=x-B.x,dz=z-B.z;return [dx*B.c+dz*B.s,-dx*B.s+dz*B.c]})
  for(let i=0;i<loc.length;i++){
    const a=loc[i],b=loc[(i+1)%loc.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
    if(len<.6)continue
    const ang=Math.abs(Math.atan2(dz,dx))%(Math.PI/2)
    if(Math.min(ang,Math.PI/2-ang)>.21)return null
  }
  const snap=vals=>{const s=[...vals].sort((a,b)=>a-b),o=[];for(const v of s)if(!o.length||v-o[o.length-1]>.7)o.push(v);return o}
  const xs=snap(loc.map(q=>q[0])),zs=snap(loc.map(q=>q[1]))
  if(xs.length>8||zs.length>8)return null
  const inside=(x,z)=>{let c=false;for(let i=0,j=loc.length-1;i<loc.length;j=i++){const a=loc[i],b=loc[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
  const nx=xs.length-1,nz=zs.length-1,cell=[]
  for(let i=0;i<nx;i++){cell.push([]);for(let j=0;j<nz;j++)cell[i].push(inside((xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2))}
  const rects=[]
  for(let n=0;n<5;n++){
    let best=null
    for(let i0=0;i0<nx;i0++)for(let i1=i0;i1<nx;i1++)for(let j0=0;j0<nz;j0++)for(let j1=j0;j1<nz;j1++){
      let ok=true
      for(let i=i0;i<=i1&&ok;i++)for(let j=j0;j<=j1;j++)if(!cell[i][j]){ok=false;break}
      if(!ok)continue
      const A=(xs[i1+1]-xs[i0])*(zs[j1+1]-zs[j0])
      if(!best||A>best.A)best={A,i0,i1,j0,j1}
    }
    if(!best||best.A<6)break
    for(let i=best.i0;i<=best.i1;i++)for(let j=best.j0;j<=best.j1;j++)cell[i][j]=false
    rects.push({a0:xs[best.i0],a1:xs[best.i1+1],b0:zs[best.j0],b1:zs[best.j1+1]})
  }
  return rects
}
// a rectangle of the plan as its own frame, u along its long side
function partFrame(B,r){
  const ca=(r.a0+r.a1)/2,cb=(r.b0+r.b1)/2,x=B.x+ca*B.c-cb*B.s,z=B.z+ca*B.s+cb*B.c
  let hu=(r.a1-r.a0)/2,hv=(r.b1-r.b0)/2,tx=B.c,tz=B.s
  if(hv>hu){[hu,hv]=[hv,hu];[tx,tz]=[-B.s,B.c]}
  return {x,z,hu,hv,tx,tz,nx:-tz,nz:tx}
}
const inRect=(R,x,z,pad=0)=>{const dx=x-R.x,dz=z-R.z,u=dx*R.tx+dz*R.tz,v=dx*R.nx+dz*R.nz;return Math.abs(u)<R.hu-pad&&Math.abs(v)<R.hv-pad}
// the four walls of a part, counter-clockwise so the outward side is n of
// each wall frame: corners (-hu,-hv) (hu,-hv) (hu,hv) (-hu,hv) in (u,v)
function partWalls(R){
  const P=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v]
  const c=[P(-R.hu,-R.hv),P(R.hu,-R.hv),P(R.hu,R.hv),P(-R.hu,R.hv)]
  const out=[]
  for(let i=0;i<4;i++){
    const a=c[i],b=c[(i+1)%4],len=Math.hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/len,tz=(b[1]-a[1])/len
    // outward: away from the part centre
    let nx=tz,nz=-tx
    if((a[0]+b[0])/2*nx+(a[1]+b[1])/2*nz-(R.x*nx+R.z*nz)<0){nx=-nx;nz=-nz}
    out.push({F:frame(a[0],a[1],tx,tz,nx,nz),len,gable:i%2===1})
  }
  return out
}

// ---- openings: a wall with real holes, reveals, casings, sills, sashes
// holes: [{u0,u1,v0,v1,kind:'win'|'door'|'shop'|'bay'|'garage'|'barn'|'attic',style}]
// Where the slope climbs behind a house it buries what is cut into the wall. A
// sill keeps a hand over the soil, a window half in the ground is cut shorter,
// and one with less than two feet of glass left is not made; nor is a door
// whose threshold lies under the ground.
// (above) — and before that: does the outside of a wall face any place on the
// road at all? Past 300 m the far shell stands there anyway. The back of a
// house gets its plain wall, without windows, frames and boards.
let posti=null
export function cieca(F,u0,u1){
  if(F.cieca!=null)return F.cieca
  if(!real?.length)return F.cieca=false
  if(!posti){posti=new Map();for(let d=0;d<=real.length;d+=10){const p=roadPoint(d,0,0),k=Math.floor(p.x/150)+','+Math.floor(p.z/150);if(!posti.has(k))posti.set(k,[]);posti.get(k).push(p.x,p.z)}}
  const u=(u0+u1)/2,x=F.ox+F.tx*u,z=F.oz+F.tz*u,i=Math.floor(x/150),j=Math.floor(z/150)
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const l=posti.get((i+a)+','+(j+b));if(l)for(let q=0;q<l.length;q+=2){const dx=l[q]-x,dz=l[q+1]-z;if(dx*F.nx+dz*F.nz>-5&&dx*dx+dz*dz<9e4)return F.cieca=false}}
  return F.cieca=true
}
function sopraTerra(F,h){
  let g=-1e9;for(const t of [0,.5,1]){const u=h.u0+(h.u1-h.u0)*t,y=groundAt(F.ox+F.tx*u+F.nx*.3,F.oz+F.tz*u+F.nz*.3);if(y>g)g=y}
  if(h.kind==='win'||h.kind==='shop'){if(g<h.v0-.08)return true;const su=h.kind==='win'&&h.alza?.(g+.25);if(su){Object.assign(h,su);return true}if(h.custom||h.v1-g<.72)return false;h.v0=g+.12;return true}
  return g<h.v0+.26
}
function wall(M,F,u0,u1,y0,y1,S,holes,ctx,uoff=0){
  if(u1-u0<.02||y1-y0<.02)return
  if(y1>S.e+.3)S={...S,e:y1} // (a wall that goes up past its eave - a false front, a tower, a dormer - does not lie in the shade of it)
  const W=(a,b,c,d,S2=S)=>M.face([at(F,a,0,c),at(F,b,0,c),at(F,b,0,d),at(F,a,0,d)],[a+uoff,c,b+uoff,c,b+uoff,d,a+uoff,d],S2,[F.nx,0,F.nz])
  const hs=!holes.length||cieca(F,u0,u1)?[]:holes.filter(h=>h.u1>u0&&h.u0<u1&&h.v1>y0&&h.v0<y1&&sopraTerra(F,h)).sort((a,b)=>a.u0-b.u0)
  if(ctx.far||!hs.length){
    W(u0,u1,y0,y1)
    if(ctx.far)for(const h of hs)opening(M,F,h,S,ctx,uoff)
    return
  }
  // columns between every hole edge; in each, the wall between the holes
  // that cover it (storeys of windows stack in one column)
  // (the piece under a window reaches a hand past the horns of its sill, half way to the next opening at most: there the program draws what runs off them.
  // Beside the window a strip on either side fills up what is missing)
  const R=hs.map(h=>{const m=s=>{if(h.kind!=='win'||h.casing===false)return 0;let t=Math.min((S.code>9&&S.code<18?.08:(h.cw??.1)+.04)+.1,s<0?h.u0-u0:u1-h.u1);for(const o of hs)if(o!==h&&o.v0<h.v1+.1&&o.v1>h.v0-.1){const g=s<0?h.u0-o.u1:o.u0-h.u1;if(g>-1e-4)t=Math.min(t,o.kind==='win'?g/2:g)}return t<.06?0:t};return {h,u0:h.u0-m(-1),u1:h.u1+m(1),v0:h.v0,v1:h.v1}})
  const xs=[...new Set([u0,u1,...R.flatMap(h=>[Math.max(u0,h.u0),Math.min(u1,h.u1)])])].sort((p,q)=>p-q)
  for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i];if(b-a<1e-4)continue
    const cover=R.filter(h=>h.u0<=a+1e-4&&h.u1>=b-1e-4).sort((p,q)=>p.v0-q.v0)
    let y=y0
    // the wall under a window measures its streaks from the sill
    for(const r of cover){if(r.v0>y)W(a,b,y,Math.min(r.v0,y1),r.h.kind==='win'&&r.v0-y>.3?{...S,e:r.v0-.05,su:16*Math.max(0,Math.min(15,Math.round(2*(S.e-r.v0)))),ua:1,da:r.u0+uoff,largo:r.u1-r.u0}:S);y=Math.max(y,r.v1)}
    if(y<y1)W(a,b,y,y1)
  }
  for(const {h,u0:a,u1:b} of R){const c=Math.max(y0,h.v0),d=Math.min(y1,h.v1);if(h.u0-a>.01)W(a,h.u0,c,d);if(b-h.u1>.01)W(h.u1,b,c,d)}
  // (how much wall there is under it down to the next opening: rain's streaks from a sill hung as cloths of clapboard before the doors and shop panes below)
  for(const h of hs)if(h.kind==='win')h.sotto=Math.min(99,...hs.map(o=>o!==h&&o.u0<h.u1+.1&&o.u1>h.u0-.1&&o.v0<h.v0?h.v0-o.v1:99))
  for(const h of hs)opening(M,F,h,S,ctx,uoff)
}
function opening(M,F,h,S,ctx,uoff=0){
  // special openings (arched heads, src/real-special.js) draw themselves
  if(h.custom)return h.custom(M,F,h,S,ctx,uoff)
  const w=h.u1-h.u0,ht=h.v1-h.v0,trim=sty(C.TRIM,h.trim??ctx.trim,{g:S.g,e:S.e,seed:S.seed})
  const kind=h.kind
  const isDoor=kind==='door'||kind==='garage'||kind==='barn'||kind==='bay'
  const code=isDoor?C.DOOR:C.GLASS
  const col=isDoor?h.col??ctx.door:h.sash??ctx.sash
  const style=h.style??0
  // glass: a lit room carries the paint flag, a dark one the streak mark
  const lit=isDoor?0:h.lit??hash(h.u0*2.7+h.v0*5.1+h.u1,11)<.42,P=sty(code,col,isDoor?{seed:style}:{seed:style,paint:lit?1:0,ua:lit?0:1})
  if(ctx.far){
    M.face([at(F,h.u0,.02,h.v0),at(F,h.u1,.02,h.v0),at(F,h.u1,.02,h.v1),at(F,h.u0,.02,h.v1)],[0,0,w,0,w,ht,0,ht],P,[F.nx,0,F.nz],w*10,ht*10)
    return
  }
  const dep=h.depth??(isDoor?.16:.13)
  // reveals: jambs, head, sill board
  // (a window without a casing in a brick or stone wall: the wall itself goes round the corner)
  const J=h.casing===false&&kind==='win'&&(S.code===L.BRICK||S.code===L.PBRICK||S.code===L.BLOCK||S.code===L.GRANITE)?S:sty(C.TRIM,kind==='barn'||kind==='garage'?S.col:trim.col,{g:S.g,e:S.e})
  // (they start at the face of the casing, which stands proud of the wall: from
  // the wall on, a strip of siding looked out between frame and reveal)
  const mas=S.code===L.BRICK||S.code===L.PBRICK||S.code===L.BLOCK||S.code===L.BLUESTONE||S.code===L.FIELD,po=h.casing===false||kind==='garage'||kind==='bay'||mas&&kind==='win'?0:.028
  M.face([at(F,h.u0,po,h.v0),at(F,h.u0,-dep,h.v0),at(F,h.u0,-dep,h.v1),at(F,h.u0,po,h.v1)],[-po,h.v0,dep,h.v0,dep,h.v1,-po,h.v1],J,[F.tx,0,F.tz])
  M.face([at(F,h.u1,po,h.v0),at(F,h.u1,-dep,h.v0),at(F,h.u1,-dep,h.v1),at(F,h.u1,po,h.v1)],[-po,h.v0,dep,h.v0,dep,h.v1,-po,h.v1],J,[-F.tx,0,-F.tz])
  M.face([at(F,h.u0,po?po+.02:0,h.v1),at(F,h.u1,po?po+.02:0,h.v1),at(F,h.u1,-dep,h.v1),at(F,h.u0,-dep,h.v1)],[h.u0,0,h.u1,0,h.u1,dep,h.u0,dep],J,[0,-1,0])
  M.face([at(F,h.u0,0,h.v0),at(F,h.u1,0,h.v0),at(F,h.u1,-dep,h.v0),at(F,h.u0,-dep,h.v0)],[h.u0,0,h.u1,0,h.u1,dep,h.u0,dep],J,[0,1,0])
  M.face([at(F,h.u0,-dep,h.v0),at(F,h.u1,-dep,h.v0),at(F,h.u1,-dep,h.v1),at(F,h.u0,-dep,h.v1)],[0,0,w,0,w,ht,0,ht],P,[F.nx,0,F.nz],w*10,ht*10)
  if(isDoor&&dep>.45&&ht>2)for(const [u,e] of [[h.u0,1],[h.u1,-1]]){
    // a shop's entrance: the sides of the recess are glass over a panel
    const G=sty(C.GLASS,h.sash??ctx.sash??trim.col,{seed:6,paint:1}),a=h.v0+.62,b=h.v1-.12,o=e*.012,N=[F.tx*e,0,F.tz*e],d=dep-.12
    M.face([at(F,u+o,-.06,a),at(F,u+o,-.06-d,a),at(F,u+o,-.06-d,b),at(F,u+o,-.06,b)],e>0?[0,0,d,0,d,b-a,0,b-a]:[d,0,0,0,0,b-a,d,b-a],G,N,d*10,(b-a)*10)
    M.face([at(F,u+o,-.1,h.v0+.12),at(F,u+o,-.02-d,h.v0+.12),at(F,u+o,-.02-d,a-.1),at(F,u+o,-.1,a-.1)],[0,0,d,0,d,a-h.v0-.22,0,a-h.v0-.22],sty(C.DOOR,h.col??trim.col,{seed:0}),N,d*10,(a-h.v0-.22)*10)
  }
  const X=ctx.X
  // the carpenter's window or door (infissi.js): its sashes, sill, mouldings and storm window lie over the plain one
  const cw=h.cw??(kind==='shop'?.14:.1),fino=X&&dep<.4&&h.casing!==false&&(kind==='win'&&style<4.5&&dep>.09&&w>.3&&w<2.2||kind==='door'&&style<1.5&&w<1.25&&ht>1.85),neg=X&&kind==='door'&&style===1&&dep>.45&&dep<.95&&ht>2&&w<1.3,uc=(h.u0+h.u1)/2
  if(fino){const q={w,h:ht,dep,po,cw,stile:style,trim:trim.col,anni:S.seed,seed:Math.floor(hash(h.u0*3.7+h.v0*1.3+F.ox,5)*229),g:S.g,e:S.e,muro:h.sotto>1.25?S:null,uoff},W=strati(M,X,F,uc,0)
    if(kind==='win')finestra(W,mano(),F,uc,0,h.v0,{...q,vetro:P,sash:col,mas,capo:h.hood&&h.hood!=='arch'?'cornice':'goccia',davanzale:!h.lume&&!(h.sotto<.3)}),h.ac&&ht>1&&w>.62&&fa.condizionatore(W,mano(),F,uc,0,h.v0,{vano:w,w:Math.min(.52,w-.14),dep,muro:q.muro,uoff,seed:q.seed})
    else porta(W,mano(),F,uc,0,h.v0,{...q,col})}
  else if(neg||X&&dep>.08&&(kind==='garage'||kind==='barn'&&w>.8)){const W=strati(X,X,F,uc,0),q={w,h:ht,dep,col,trim:kind==='garage'?trim.col:h.trim||trim.col,seed:Math.floor(hash(h.u0*3.7+h.v0*1.3+F.ox,5)*229),g:S.g}
    if(neg)fa.bottega(W,mano(),F,uc,0,h.v0,{...q,cw,casing:h.casing!==false,e:S.e})
    else if(kind==='garage'){fa.saracinesca(W,mano(),F,uc,0,h.v0,q);if(!mas)for(const [a,b] of [[h.u0-.1,h.u0],[h.u1,h.u1+.1]])box(X,F,a,b,0,.026,h.v0,h.v1,trim,'flr')}
    else fa.portone(W,mano(),F,uc,-dep,h.v0+.01,{...q,w:w-.03,h:ht-.01,ante:w>1.7?2:1,tipo:'battente'})}
  else if(X&&kind==='win'&&style<4&&ht>.7&&w<1.6){
    // double-hung: the lower sash stands 4.5 cm proud of the upper one (near
    // detail); sometimes raised a hand's width, a window air conditioner in
    // a few
    const mid=h.v0+ht*.5,fw_=.045,d2=-dep+fw_,N=[F.nx,0,F.nz],sc=sty(C.TRIM,col)
    const lift=h.ac?.32:hash(h.u0*3.1+h.v0*7.7,9)<.08?.12:0
    X.face([at(F,h.u0+.012,d2,h.v0+lift),at(F,h.u1-.012,d2,h.v0+lift),at(F,h.u1-.012,d2,mid+lift),at(F,h.u0+.012,d2,mid+lift)],[0,0,w,0,w,ht*.5,0,ht*.5],P,N,w*10,ht*10)
    box(X,F,h.u0+.012,h.u1-.012,-dep,d2+.006,mid+lift-.05,mid+lift,sc,'tf') // the meeting rail, a hair before its pane: in one plane the two flickered
    if(lift)box(X,F,h.u0,h.u1,-dep,d2-.002,h.v0,h.v0+lift,sty(C.DARK,[.03,.03,.03]),'f')
    if(h.ac){
      const c=(h.u0+h.u1)/2,aw=Math.min(.33,w/2-.03),AC=sty(C.TRIM,[.7,.7,.67]),y0=h.v0-.12
      box(X,F,c-aw,c+aw,-dep+.06,.42,y0,h.v0+lift-.01,AC,'fblrt')
      box(X,F,c-aw+.04,c+aw-.04,.42,.425,y0+.05,h.v0+lift-.06,sty(C.LATTICE,[.45,.45,.43],{seed:1}),'f')
      box(X,F,c-.02,c+.02,0,.36,y0-.4,y0,sty(C.DARK,[.2,.2,.2]),'fblr')
    }
  }
  if(h.casing===false)return
  // flat casing boards, a drip cap and a sill; on masonry a stone lintel
  // and sill instead
  const pr=.028
  if(mas&&kind==='win'){
    const stone=sty(L.CONCRETE,[.98,.95,.88],{k:.6,seed:S.seed}) // smooth: the granite scan is coursed, its joints broke the lintel up
    box(M,F,h.u0-.1,h.u1+.1,-.005,.03,h.v1,h.v1+.24,stone,fino?'f':'flrtd')
    box(M,F,h.u0-.08,h.u1+.08,0,.07,h.v0-.09,h.v0,stone,fino?'ft':'flrtd')
  }else if(kind!=='garage'&&kind!=='bay'){
    // (their faces in the cell's mesh, the 3 cm returns only in the near one)
    const E=X||M
    for(const [S1,s0,s1,s2,s3] of fino||neg?[[M,'f','f','f','ft']]:X?[[M,'f','f','f','ft'],[E,'l','r','lrt','d']]:[[M,'fl','fr','flrt','ftd']]){
      box(S1,F,h.u0-cw,h.u0,0,pr,h.v0-(isDoor?0:.02),h.v1,trim,s0)
      box(S1,F,h.u1,h.u1+cw,0,pr,h.v0-(isDoor?0:.02),h.v1,trim,s1)
      box(S1,F,h.u0-cw-.03,h.u1+cw+.03,0,pr+.02,h.v1,h.v1+cw+.05,trim,s2)
      if(!isDoor)box(S1,F,h.u0-cw-.04,h.u1+cw+.04,-.03,.065,h.v0-.05,h.v0,trim,s3)}
    // a crown on the head of the better houses' windows; Italianate arches
    if(h.hood){const a=h.u0-cw-.03,b=h.u1+cw+.03,y=h.v1+cw+.05
      if(h.hood==='arch'){const c=(a+b)/2,n=6,r=(b-a)/2,q=(i,k)=>{const t=Math.PI*i/n;return [c-Math.cos(t)*(r+.05-k),y-.03+Math.sin(t)*(.3-k)]}
        for(let i=0;i<n;i++){const p=q(i,0),s=q(i+1,0),m=(i+.5)*Math.PI/n;M.face([at(F,p[0],0,p[1]),at(F,s[0],0,s[1]),at(F,s[0],.13,s[1]),at(F,p[0],.13,p[1])],[0,0,.2,0,.2,.13,0,.13],trim,[-Math.cos(m)*F.tx,1,-Math.cos(m)*F.tz])
          M.face([at(F,p[0],.13,p[1]),at(F,s[0],.13,s[1]),at(F,c+(s[0]-c)*.8,.13,y-.03),at(F,c+(p[0]-c)*.8,.13,y-.03)],[0,0,.2,0,.2,.2,0,.2],trim,[F.nx,0,F.nz])}
        for(const e of [a-.02,b-.06])box(M,F,e,e+.08,0,.1,y-.32,y,trim,'flrd')
      }else{box(M,F,a,b,0,.05,y,y+.1,trim,'f');box(M,F,a-.07,b+.07,0,.13,y+.1,y+.16,trim,X?'ft':'flrtd');if(X){box(X,F,a,b,0,.05,y,y+.1,trim,'lr');box(X,F,a-.07,b+.07,0,.13,y+.1,y+.16,trim,'lrd')}}}
  }else box(M,F,h.u0-.08,h.u1+.08,0,.03,h.v1,h.v1+.12,trim,'frltd')
  if(h.shutter&&X)persiane(strati(M,X,F,uc,0),mano(),F,uc,0,h.v0,{w,h:ht,cw,col:h.shutter,seed:Math.floor(hash(h.u0*5.3+h.v0*2.9+F.oz,43)*229),g:S.g,e:S.e})
  else if(h.shutter){
    const sw=Math.min(.45,w*.5),sc=sty(C.SHUTTER,h.shutter,{seed:S.seed})
    // one in twenty gone, a few hanging out of true, the odd one standing off
    // the wall on a loose hinge
    let k=0
    for(const [a,b] of [[h.u0-cw-sw-.02,h.u0-cw-.02],[h.u1+cw+.02,h.u1+cw+sw+.02]]){
      const r=hash(h.u0*5.3+h.v0*2.9+k++*.71,43)
      if(r<.05)continue
      const sk=r>.94?(r-.94)*2.2*(k===1?1:-1):0,o=r>.9&&r<.94?.09:.04
      M.face([at(F,a,o,h.v0),at(F,b,o,h.v0),at(F,b+sk,o,h.v1),at(F,a+sk,o,h.v1)],[0,0,b-a,0,b-a,ht,0,ht],sc,[F.nx,0,F.nz],(b-a)*10,ht*10)
      if(!sk)box(M,F,a,b,0,o,h.v0,h.v1,sty(C.TRIM,h.shutter),'lrtd')
    }
  }
}
// windows along a run of wall, one storey: evenly spaced, clear of corners
function windowRow(run0,run1,y,opt,h){
  const holes=[],len=run1-run0,w=opt.w,m=opt.margin??.75
  const avail=len-2*m
  if(avail<w)return holes
  if(opt.group>1&&avail>opt.group*(w+.22)+1){
    // masonry fronts: windows ganged in pairs or threes between brick piers
    const gw=opt.group*w+(opt.group-1)*.22,ng=Math.max(1,Math.round(avail/(gw+1.7)))
    for(let g=0;g<ng;g++){const c=run0+m+avail*(g+.5)/ng
      for(let k=0;k<opt.group;k++){const x=c-gw/2+k*(w+.22)
        holes.push({u0:x,u1:x+w,v0:y+opt.sill,v1:y+opt.sill+opt.h,kind:'win',style:opt.style,shutter:null,cw:k?.06:.1})}}
    return holes
  }
  let n=Math.max(1,Math.round(avail/opt.pitch))
  if(n*w+(n-1)*.5>avail)n=Math.max(1,Math.floor((avail+.5)/(w+.5)))
  for(let i=0;i<n;i++){
    if(opt.skip&&hash(h+i*1.7,21)<opt.skip)continue
    const c=run0+m+avail*(i+.5)/n
    holes.push({u0:c-w/2,u1:c+w/2,v0:y+opt.sill,v1:y+opt.sill+opt.h,kind:'win',style:opt.style,shutter:opt.shutter,ac:!!opt.ac&&hash(h+i*3.3,77)<opt.ac})
  }
  return holes
}

// ---- roofs. R: part frame; top: wall plate height; returns ridge height
function gableRoof(M,R,top,pitch,ctx,o={}){
  const {hu,hv}=R,ov=o.eave??.38,rk=o.rake??.28,th=.2
  const rise=Math.min(o.maxRise??7,hv*pitch),ridge=top+rise;pitch=rise/hv // (a capped roof is flatter: eaves, soffits and returns lie in the slope that is built)
  const P=(u,v,y)=>[R.x+R.tx*u+R.nx*v,y,R.z+R.tz*u+R.nz*v]
  const RS=ctx.roof,TR=sty(C.TRIM,ctx.trim,{seed:1}),U=hu+rk
  for(const s of [-1,1]){
    const ve=s*(hv+ov),ye=top-ov*pitch,len=Math.hypot(hv+ov,rise+ov*pitch)
    const hint=[R.nx*s*pitch,1,R.nz*s*pitch]
    M.face([P(-U,ve,ye),P(U,ve,ye),P(U,0,ridge),P(-U,0,ridge)],[-U,0,U,0,U,len,-U,len],{...RS,g:-1e4,e:1e4},hint)
    if(ctx.far)continue
    // underside of the overhang, fascia, gutter and soffit
    M.face([P(-U,ve,ye-.02),P(U,ve,ye-.02),P(U,s*hv,top-.02),P(-U,s*hv,top-.02)],[-U,0,U,0,U,1,-U,1],TR,[-R.nx*s*pitch*.5,-1,-R.nz*s*pitch*.5])
    M.face([P(-U,ve,ye-th),P(U,ve,ye-th),P(U,ve,ye),P(-U,ve,ye)],[-U,0,U,0,U,th,-U,th],TR,[R.nx*s,0,R.nz*s])
    if(o.gutter!==false){
      const G=frame(...(([a,,b])=>[a,b])(P(0,ve,0)),R.tx,R.tz,R.nx*s,R.nz*s)
      const Z=strati(M,ctx.X,G,0,0),tondo=hash(ctx.seed,57)<.16,tubi={col:tondo?undefined:ctx.gutter,seed:Math.floor(hash(ctx.seed,58)*229)}
      canale(Z,mano(),G,0,0,ye-.02,{l:2*U-.1,tipo:tondo?'mezzo':'K',...tubi})
      for(const e of [-1,1])if(hash(ctx.seed+e,31)<.8||e<0){
        const D=frame(...(([a,,b])=>[a,b])(P(e*(hu-.16),s*hv,0)),R.tx,R.tz,R.nx*s,R.nz*s),g=Math.max(ctx.base+.35,groundAt(D.ox+D.nx*.25,D.oz+D.nz*.25)??ctx.base+.5)
        if(ye-.11-g>1.6)pluviale(strati(M,ctx.X,D,0,.1),mano(),D,0,0,g,{h:ye-.11-g,sporto:ov+.06,tipo:tondo?'tondo':'quadro',piede:hash(ctx.seed+e*3+s,59)<.7?'blocco':'tubo',...tubi})
      }
    }
    if(ctx.X){
      const iy=o.gutter!==false?ye-th-.02:ye-.05,iv=s*(hv+ov+(o.gutter!==false?.07:0))
      icicles(ctx.X,P(-U+.1,iv,iy),P(U-.1,iv,iy),ctx.seed*3.1+s)
      // exposed rafter tails under the eave (camps, bungalows)
      if(o.tails){
        const G=frame(...(([a,,b])=>[a,b])(P(0,s*hv,0)),R.nx*s,R.nz*s,R.tx,R.tz),wood=sty(C.TRIM,o.tails)
        for(let u=-hu+.25;u<hu-.1;u+=.6){
          const y=k=>top-.06-k*pitch,q=(k,l,dy)=>at(G,k,u+l,y(k)+dy)
          ctx.X.face([q(0,-.035,0),q(ov,-.035,0),q(ov,-.035,-.15),q(0,-.035,-.15)],[0,0,ov,0,ov,.15,0,.15],wood,[-R.tx,0,-R.tz])
          ctx.X.face([q(0,.035,0),q(ov,.035,0),q(ov,.035,-.15),q(0,.035,-.15)],[0,0,ov,0,ov,.15,0,.15],wood,[R.tx,0,R.tz])
          ctx.X.face([q(0,-.035,-.15),q(ov,-.035,-.15),q(ov,.035,-.15),q(0,.035,-.15)],[0,0,ov,0,ov,.07,0,.07],wood,[0,-1,0])
          ctx.X.face([q(ov,-.035,0),q(ov,.035,0),q(ov,.035,-.15),q(ov,-.035,-.15)],[0,0,.07,0,.07,.15,0,.15],wood,[G.tx,0,G.tz])
        }
      }
    }
  }
  // gable ends: siding up to the ridge, rake boards, the underside of the rake
  for(const e of [-1,1]){
    if(o.skipEnd?.(e))continue
    const S={...(ctx.gableWall??ctx.wall),e:ridge+.6},a=P(e*hu,-e*hv,top),b=P(e*hu,e*hv,top),c=P(e*hu,0,ridge)
    const F=frame(a[0],a[2],(b[0]-a[0])/(2*hv),(b[2]-a[2])/(2*hv),R.tx*e,R.tz*e)
    const holes=[]
    // a wide gable holds a floor of rooms: a row of windows, and one under the peak
    const fila=o.attic&&rise>3.4?Math.min(7,Math.floor((2*hv*(1-2.35/rise)-1)/2.4)):0
    if(fila>1){
      for(let i=0;i<fila;i++){const c=hv+(i-(fila-1)/2)*2.4;holes.push({u0:c-.42,u1:c+.42,v0:top+.75,v1:top+2.15,kind:'win',style:ctx.winStyle})}
      if(rise>4.6)holes.push({u0:hv-.36,u1:hv+.36,v0:top+2.9,v1:top+3.9,kind:'win',style:ctx.winStyle})
    }else if(o.attic&&rise>2.2&&!ctx.far){
      const ww=Math.min(.75,hv*.4),hh=Math.min(1.1,rise*.42),y=top+rise*.28
      holes.push({u0:hv-ww/2,u1:hv+ww/2,v0:y,v1:y+hh,kind:'win',style:ctx.winStyle})
    }
    // the triangle, split around an attic window
    if(holes.length){
      if(ctx.far){
        M.face([at(F,0,0,top),at(F,2*hv,0,top),at(F,hv,0,ridge)],[0,top,2*hv,top,hv,ridge],S,[F.nx,0,F.nz])
        const F2=frame(F.ox+F.nx*.03,F.oz+F.nz*.03,F.tx,F.tz,F.nx,F.nz);for(const h of holes)opening(M,F2,{...h,depth:.02},S,ctx)
      }else{
        // the triangle in strips between the edges of its windows; in each the wall under, between and over them
        const yo=u=>top+rise*(1-Math.abs(u-hv)/hv),xs=[...new Set([0,hv,2*hv,...holes.flatMap(h=>[h.u0,h.u1])])].sort((p,q)=>p-q),pezzo=(a,b,y0,ya,yb)=>{const p=[[a,y0],[b,y0]];if(yb-y0>1e-3)p.push([b,yb]);if(ya-y0>1e-3)p.push([a,ya]);if(p.length>2)M.face(p.map(([u,y])=>at(F,u,0,y)),p.flat(),S,[F.nx,0,F.nz])}
        for(let i=1;i<xs.length;i++){const p=xs[i-1],q=xs[i];if(q-p<1e-4)continue;let y=top
          for(const h of holes.filter(h=>h.u0<=p+1e-4&&h.u1>=q-1e-4).sort((g,h)=>g.v0-h.v0)){if(h.v0-y>1e-3)pezzo(p,q,y,h.v0,h.v0);y=h.v1}
          pezzo(p,q,y,yo(p),yo(q))}
        for(const h of holes)opening(M,F,h,S,ctx)
      }
    }else{
      M.face([at(F,0,0,top),at(F,2*hv,0,top),at(F,hv,0,ridge)],[0,top,2*hv,top,hv,ridge],S,[F.nx,0,F.nz])
      // a louvred vent high in the gable
      if(!ctx.far&&rise>1.5&&o.vent!==false){
        const vw=Math.min(.32,hv*.2),vy=top+rise*.5,vh=Math.min(.8,rise*.28),TR2=sty(C.TRIM,ctx.trim)
        M.face([at(F,hv-vw,.035,vy),at(F,hv+vw,.035,vy),at(F,hv+vw,.035,vy+vh),at(F,hv-vw,.035,vy+vh)],[0,0,2*vw,0,2*vw,vh,0,vh],sty(C.SHUTTER,ctx.trim),[F.nx,0,F.nz],vw*20,vh*10)
        box(M,F,hv-vw-.07,hv+vw+.07,0,.05,vy-.07,vy,TR2,'ftd');box(M,F,hv-vw-.07,hv+vw+.07,0,.05,vy+vh,vy+vh+.07,TR2,'ftd')
        box(M,F,hv-vw-.07,hv-vw,0,.05,vy,vy+vh,TR2,'flr');box(M,F,hv+vw,hv+vw+.07,0,.05,vy,vy+vh,TR2,'flr')
      }
    }
    // Greek Revival eave returns: the cornice turns the corner a short way
    if(!ctx.far&&o.returns){
      const TR2=sty(C.TRIM,ctx.trim),cal=Math.min(ov*pitch,.42),fuori=Math.max(0,cal-.2)/pitch,yt=top-cal
      for(const [u0,u1] of [[-fuori,.6],[2*hv-.6,2*hv+fuori]]){
        box(M,F,u0,u1,0,rk+.02,yt-.3,yt-.02,TR2,'fbdlr')
        const y0=yt-.02,y1=yt+.18
        M.face([at(F,u0,0,y1),at(F,u1,0,y1),at(F,u1,rk+.06,y0),at(F,u0,rk+.06,y0)],[u0,0,u1,0,u1,.3,u0,.3],{...ctx.roof,g:-1e4,e:1e4},[F.nx,1,F.nz])
        for(const [w,d] of [[u0,-1],[u1,1]])M.face([at(F,w,0,y1),at(F,w,rk+.06,y0),at(F,w,0,y0)],[0,0,1,0,0,1],TR2,[F.tx*d,0,F.tz*d])
      }
    }
    if(ctx.far){ // (only the two boards: this copy throws the shadows, and a closed triangle out here kept every gable that looks at the sun in the shade)
      const y0=top-ov*pitch,q1=P(e*U,0,ridge),b1=P(e*U,0,ridge-th)
      for(const s of [-1,1])M.face([P(e*U,s*(hv+ov),y0-th),b1,q1,P(e*U,s*(hv+ov),y0)],[0,0,1,0,1,th,0,th],TR,[R.tx*e,0,R.tz*e])
      continue
    }
    for(const s of [-1,1]){
      const y0=top-ov*pitch
      const q0=P(e*U,s*(hv+ov),y0),q1=P(e*U,0,ridge)
      M.face([[q0[0],q0[1]-th,q0[2]],[q1[0],q1[1]-th,q1[2]],q1,q0],[0,0,1,0,1,th,0,th],TR,[R.tx*e,0,R.tz*e])
      if(ctx.X){const v=s*e<0?1:-1;rampa(strati(null,ctx.X,F,hv,rk),mano(),F,v>0?-ov:2*hv+ov,rk,y0,{l:v*(hv+ov),pend:v*pitch,d:th,tetto:RS,col:ctx.trim,seed:Math.floor(hash(ctx.seed,61)*229)})}
      const w0=P(e*hu,s*(hv+ov),y0-.02),w1=P(e*hu,0,ridge-.02)
      M.face([w0,w1,[q1[0],q1[1]-th,q1[2]],[q0[0],q0[1]-th,q0[2]]],[0,0,1,0,1,1,0,1],TR,[0,-1,0])
    }
  }
  // ridge cap
  if(!ctx.far){const F=frame(R.x,R.z,R.tx,R.tz,R.nx,R.nz);box(M,F,-U,U,-.1,.1,ridge-.04,ridge+.05,{...RS,g:-1e4,e:1e4},'fbtlr')}
  return ridge
}
function hipRoof(M,R,top,pitch,ctx,o={}){
  const ov=o.eave??.45,hu=R.hu+ov,hv=R.hv+ov,ye=top-ov*pitch,rise=Math.min(o.maxRise??6,hv*pitch),ridge=ye+rise
  const P=(u,v,y)=>[R.x+R.tx*u+R.nx*v,y,R.z+R.tz*u+R.nz*v]
  const r=Math.max(0,hu-hv),RS={...ctx.roof,g:-1e4,e:1e4}
  const c=[P(-hu,-hv,ye),P(hu,-hv,ye),P(hu,hv,ye),P(-hu,hv,ye)],k0=P(-r,0,ridge),k1=P(r,0,ridge)
  const sl=Math.hypot(hv,rise)
  M.face([c[0],c[1],k1,k0],[-hu,0,hu,0,r,sl,-r,sl],RS,[-R.nx*pitch,1,-R.nz*pitch])
  M.face([c[2],c[3],k0,k1],[-hu,0,hu,0,r,sl,-r,sl],RS,[R.nx*pitch,1,R.nz*pitch])
  M.face([c[1],c[2],k1],[-hv,0,hv,0,0,sl],RS,[R.tx*pitch,1,R.tz*pitch])
  M.face([c[3],c[0],k0],[-hv,0,hv,0,0,sl],RS,[-R.tx*pitch,1,-R.tz*pitch])
  if(!ctx.far){
    const TR=sty(C.TRIM,ctx.trim),th=.2
    for(let i=0;i<4;i++){
      const a=c[i],b=c[(i+1)%4],w0=P(...[[-R.hu,-R.hv],[R.hu,-R.hv],[R.hu,R.hv],[-R.hu,R.hv]][i],top-.02),w1=P(...[[-R.hu,-R.hv],[R.hu,-R.hv],[R.hu,R.hv],[-R.hu,R.hv]][(i+1)%4],top-.02)
      const mx=(a[0]+b[0])/2-R.x,mz=(a[2]+b[2])/2-R.z
      M.face([[a[0],a[1]-th,a[2]],[b[0],b[1]-th,b[2]],b,a],[0,0,1,0,1,th,0,th],TR,[mx,0,mz])
      M.face([[a[0],a[1]-th,a[2]],[b[0],b[1]-th,b[2]],w1,w0],[0,0,1,0,1,1,0,1],TR,[0,-1,0])
      // Italianate: paired scroll brackets under the deep eave, a frieze
      if(o.brackets){
        const len=Math.hypot(w1[0]-w0[0],w1[2]-w0[2]),tx=(w1[0]-w0[0])/len,tz=(w1[2]-w0[2])/len
        let nx=tz,nz=-tx;if(nx*mx+nz*mz<0){nx=-nx;nz=-nz}
        const G=frame(w0[0],w0[2],tx,tz,nx,nz),n=Math.max(1,Math.round((len-.6)/1.5))
        box(M,G,0,len,0,.03,top-.75,top-.02,TR,'f')
        for(let k=0;k<=n;k++)for(const dd of [-.14,.14]){const u=.3+(len-.6)*k/n+dd
          mensola(strati(M,ctx.X,G,u,.03),mano(),G,u,.03,top-.02,{w:.09,sporto:ov-.09,alto:.6,tipo:1,col:ctx.trim,seed:k*2+(dd>0?1:0)})}
      }
      if(ctx.X)icicles(ctx.X,[a[0],a[1]-th,a[2]],[b[0],b[1]-th,b[2]],ctx.seed*1.9+i)
    }
  }
  return ridge
}
function gambrelRoof(M,R,top,ctx){
  const ov=.35,hv=R.hv,hu=R.hu+.3,k=hv*.42,y1=top+hv*.62*1.65,ridge=y1+(hv-k)*.45
  const P=(u,v,y)=>[R.x+R.tx*u+R.nx*v,y,R.z+R.tz*u+R.nz*v]
  const RS={...ctx.roof,g:-1e4,e:1e4},W=ctx.gableWall??ctx.wall
  for(const s of [-1,1]){
    const e0=P(-hu,s*(hv+ov),top-ov*1.65),e1=P(hu,s*(hv+ov),top-ov*1.65),m0=P(-hu,s*k,y1),m1=P(hu,s*k,y1),r0=P(-hu,0,ridge),r1=P(hu,0,ridge)
    M.face([e0,e1,m1,m0],[-hu,0,hu,0,hu,hv,-hu,hv],RS,[R.nx*s*1.6,1,R.nz*s*1.6])
    M.face([m0,m1,r1,r0],[-hu,0,hu,0,hu,k,-hu,k],RS,[R.nx*s*.45,1,R.nz*s*.45])
  }
  for(const e of [-1,1]){
    const pts=[P(e*R.hu,-hv,top),P(e*R.hu,-k,y1),P(e*R.hu,0,ridge),P(e*R.hu,k,y1),P(e*R.hu,hv,top)]
    const n=[R.tx*e,0,R.tz*e]
    const uvOf=q=>{const dx=q[0]-pts[0][0],dz=q[2]-pts[0][2];return [Math.hypot(dx,dz),q[1]]}
    M.face([pts[0],pts[1],pts[3],pts[4]],[...uvOf(pts[0]),...uvOf(pts[1]),...uvOf(pts[3]),...uvOf(pts[4])],W,n)
    M.face([pts[1],pts[2],pts[3]],[...uvOf(pts[1]),...uvOf(pts[2]),...uvOf(pts[3])],W,n)
  }
  return ridge
}
function shedRoof(M,R,top,pitch,ctx){
  const ov=.3,hu=R.hu+ov,hv=R.hv+ov,lo=top-ov*pitch,hi=top+2*R.hv*pitch+ov*pitch
  const P=(u,v,y)=>[R.x+R.tx*u+R.nx*v,y,R.z+R.tz*u+R.nz*v]
  M.face([P(-hu,-hv,hi),P(hu,-hv,hi),P(hu,hv,lo),P(-hu,hv,lo)],[-hu,0,hu,0,hu,2*hv,-hu,2*hv],{...ctx.roof,g:-1e4,e:1e4},[R.nx*pitch,1,R.nz*pitch])
  const hiWall=top+2*R.hv*pitch
  for(const e of [-1,1]){
    const a=P(e*R.hu,-R.hv,top),b=P(e*R.hu,R.hv,top),c=P(e*R.hu,-R.hv,hiWall)
    M.face([a,b,c],[0,top,2*R.hv,top,0,hiWall],ctx.wall,[R.tx*e,0,R.tz*e])
  }
  const F=frame(...(([a,,b])=>[a,b])(P(0,-R.hv,0)),R.tx,R.tz,-R.nx,-R.nz)
  M.face([at(F,-R.hu,0,top),at(F,R.hu,0,top),at(F,R.hu,0,hiWall),at(F,-R.hu,0,hiWall)],[-R.hu,top,R.hu,top,R.hu,hiWall,-R.hu,hiWall],ctx.wall,[-R.nx,0,-R.nz])
  if(!ctx.far){const T_=sty(C.TRIM,ctx.trim);M.face([P(-hu,-hv,hi-.18),P(hu,-hv,hi-.18),P(hu,-hv,hi),P(-hu,-hv,hi)],[0,0,1,0,1,1,0,1],T_,[-R.nx,0,-R.nz])
    M.face([P(-hu,hv,lo-.18),P(hu,hv,lo-.18),P(hu,hv,lo),P(-hu,hv,lo)],[0,0,1,0,1,1,0,1],T_,[R.nx,0,R.nz]);M.face([P(-hu,-hv,hi-.18),P(hu,-hv,hi-.18),P(hu,hv,lo-.18),P(-hu,hv,lo-.18)],[0,0,1,0,1,1,0,1],T_,[0,-1,0])
    for(const e of [-1,1])M.face([P(e*hu,-hv,hi-.18),P(e*hu,hv,lo-.18),P(e*hu,hv,lo),P(e*hu,-hv,hi)],[0,0,1,0,1,1,0,1],T_,[R.tx*e,0,R.tz*e])}
  return hi
}
// flat roof behind a parapet with a coping (and a bracketed cornice on
// older main-street blocks)
function flatRoof(M,ring,top,ctx,o={}){
  const par=o.parapet??.7,cap=sty(C.TRIM,o.coping??[.5,.49,.46]),muro={...ctx.wall,e:top+par+.3}
  const tri=T.ShapeUtils.triangulateShape(ring.map(q=>new T.Vector2(q[0],q[1])),[])
  const RF=sty(C.ROOFING,[.2,.2,.2])
  for(const t of tri)M.face(t.map(i=>[ring[i][0],top+.05,ring[i][1]]),t.flatMap(i=>[ring[i][0],ring[i][1]]),RF,[0,1,0])
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue
    const F=edgeFrame(a,b,ring);if(o.senza&&F.nx*o.senza[0]+F.nz*o.senza[1]>.9)continue // (a front that goes up as a parapet of its own)
    box(M,F,0,len,-.25,0,top,top+par,muro,'fb')
    if(ctx.far){box(M,F,-.05,len+.05,-.3,.05,top+par,top+par+.08,cap,'t');continue}
    box(M,F,-.05,len+.05,-.3,.06,top+par,top+par+.1,cap,'fbtd')
    if(o.cornice)cornice(strati(M,ctx.X,F,len/2,0),mano(),F,len/2,0,top-.1,{l:len+.02,tipo:'bottega',alto:.56,sporto:.36,col:o.cornice})
  }
}
function edgeFrame(a,b,ring){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/len,tz=(b[1]-a[1])/len
  // outward for a counter-clockwise ring (positive shoelace in x,z)
  return frame(a[0],a[1],tx,tz,tz,-tx)
}

// ---- the street a building faces
let streets=null
function streetIndex(){
  if(streets)return streets
  const m=new Map(),add=(x,z,kind)=>{const k=Math.floor(x/30)*8192+Math.floor(z/30);if(!m.has(k))m.set(k,[]);m.get(k).push(x,z,kind)}
  const p=new T.Vector3()
  for(let d=-250;d<=real.length+250;d+=3){roadPoint(d,0,0,p);add(p.x,p.z,0)}
  for(const s of real.stubs||[])if(s.kind!=='service'&&s.kind!=='track')for(const q of s.pts)add(q[0],q[2],1)
  return streets=m
}
function nearestStreet(x,z,reach=90){
  const m=streetIndex(),cx=Math.floor(x/30),cz=Math.floor(z/30),n=Math.ceil(reach/30)
  let best=reach*reach,bx=0,bz=0,kind=-1
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const l=m.get((cx+i)*8192+cz+j);if(!l)continue
    for(let k=0;k<l.length;k+=3){const q=(l[k]-x)**2+(l[k+1]-z)**2;if(q<best){best=q;bx=l[k];bz=l[k+1];kind=l[k+2]}}}
  return kind<0?null:{x:bx,z:bz,dist:Math.sqrt(best),route:kind===0}
}

// ---- the kit handed to src/real-special.js and the village props
const summitState={}
let roadEnd=null
// steps down from a door in a street wall: c the middle of the door, y its sill,
// g the walk before it. From four risers on a rail at each side.
function scalini(M,X,F,c,y,g,seed=0){
  const h=y-g;if(h<.24||h>1.25)return
  const r=Math.max(2,Math.round(h/.17)),S=sty(L.CONCRETE,[.98,.96,.92],{g:g-1,e:y+9,seed:seed%200|0}),I=sty(C.DARK,[.04,.042,.045]),a=.3*(r-1)-.08
  for(let i=1;i<r;i++)box(M,F,c-.68,c+.68,.3*(i-1),.3*i,g-.5,y-h*i/r,S,'flrt')
  if(X&&r>3)for(const e of [-.63,.63]){beam(X,at(F,c+e,.05,y+.92),at(F,c+e,a,g+.92),.042,I);for(const [o,b,t] of [[.05,y-.02,y+.92],[a,g-.05,g+.92]])beam(X,at(F,c+e,o,b),at(F,c+e,o,t),.036,I)}
}
export function kit(){
  if(!roadEnd){const p=new T.Vector3();roadPoint(real.length-1,0,0,p);roadEnd={x:p.x,z:p.z}}
  return {frame,box,at,sty,wall,opening,flatRoof,gableRoof,hipRoof,groundAt,partFrame,partWalls,rectangles,inRect,obb,beam,cieca,paved,corsia:sullaVia,nearestD,tavolato,summit:summitState,end:roadEnd,icicles,steps,scalini,blob,hash,strati,fa}
}
// is a ground point on the route's pavement and shoulder, a mapped lot or a drive?
function paved(x,z,pad=1.5){
  const q=toDL(x,z);if(q&&Math.abs(q.l)<PAVE+pad)return true
  for(const p of real.pads||[]){const r=p.p;let c=false,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9
    for(const v of r){x0=Math.min(x0,v[0]);x1=Math.max(x1,v[0]);z0=Math.min(z0,v[2]);z1=Math.max(z1,v[2])}
    if(x<x0-pad||x>x1+pad||z<z0-pad||z>z1+pad)continue
    for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])c=!c}
    if(c)return true}
  return sulViale(x,z,pad)||sullaVia(x,z,pad)||sulVialetto(x,z,pad)
}
// on the front walk of the house whose yard is being furnished
let camminata=null
function sulVialetto(x,z,pad){
  if(!camminata)return false
  const r=.6+Math.min(.7,Math.max(0,pad-.95)*.8)
  for(let i=1;i<camminata.length;i++){const a=camminata[i-1],b=camminata[i],dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t)<r)return true}
  return false
}
// on a drive laid so far, on a mapped lane or side street
const solchi=new Map(),quadro=(x,z)=>Math.floor(x/8)*8192+Math.floor(z/8)
function solco(q){const [a,b,c,d]=q;for(let i=Math.floor((Math.min(a,c)-5)/8);i<=Math.floor((Math.max(a,c)+5)/8);i++)for(let j=Math.floor((Math.min(b,d)-5)/8);j<=Math.floor((Math.max(b,d)+5)/8);j++){const k=i*8192+j;solchi.has(k)?solchi.get(k).push(q):solchi.set(k,[q])}}
export function sulViale(x,z,pad){
  const l=solchi.get(quadro(x,z));if(!l)return false
  for(const [sx,sz,ex,ez] of l){const dx=ex-sx,dz=ez-sz,t=Math.max(0,Math.min(1,((x-sx)*dx+(z-sz)*dz)/(dx*dx+dz*dz||1)));if((x-sx-dx*t)**2+(z-sz-dz*t)**2<(1.5+pad)**2)return true}
  return false
}
let corsie=null
function sullaVia(x,z,pad){
  if(!corsie){corsie=new Map();for(const s of real.stubs||[])for(const q of s.pts){const k=Math.floor(q[0]/8)*8192+Math.floor(q[2]/8);if(!corsie.has(k))corsie.set(k,[]);corsie.get(k).push(q[0],q[2],s.w/2+.3)}}
  const i=Math.floor(x/8),j=Math.floor(z/8)
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=corsie.get((i+a)*8192+j+b);if(l)for(let k=0;k<l.length;k+=3)if(Math.hypot(x-l[k],z-l[k+1])<l[k+2]+pad)return true}
  return false
}

// ---- one building
function classify(f,A,B,rect){
  const kind=f.kind||'yes',name=f.name||''
  if(/castle|observatory/i.test(name)||real?.id==='whiteface'&&f.g0>780&&!/veranda/.test(kind))return 'special'
  if(real?.id==='whiteface'&&f.d<120&&f.g0<200)return 'toll'
  if(kind==='roof'||kind==='carport')return 'canopy'
  if(kind==='quonset_hut')return 'quonset'
  if(kind==='ruins')return 'ruin'
  if(/veranda|pavilion|shelter/.test(kind))return 'pavilion'
  if(CHURCH.test(kind)||/church|chapel|temple|maetreum/i.test(name))return 'church'
  if(kind==='fire_station'||/fire|engine company|rescue/i.test(name))return 'fire'
  if(kind==='barn'||kind==='stable'||kind==='farm_auxiliary'||/barn/i.test(name))return 'barn'
  if(/shed|coop|run-in/i.test(name)||kind==='shed'||kind==='hut'||kind==='toilets'||A<22)return 'shed'
  if(kind==='garage'||kind==='garages'||/garage/i.test(kind))return 'garage'
  if(kind==='boathouse')return 'boathouse'
  if(f.bottega||SHOP.test(kind)||/market|store|shop|pizz|tavern|cafe|bazaar|beans|brewing|auto|gallery|tap house|dairy bar|fly shop|restaurant|apartments/i.test(name))return A>900?'big':'shop'
  if(CIVIC.test(kind)||/hall|library|post office|school|museum|historical|visitor center|centre/i.test(name))return A>900?'big':'civic'
  if(kind==='hotel'||/inn|lodge|hotel|motel|mansion/i.test(name))return 'inn'
  if(kind==='industrial'||kind==='warehouse')return 'big'
  if(A>650)return 'big'
  if(A<55&&rect>.85&&B.hv<4.2)return 'garage'
  // STYLED: the unnamed buildings fronting the road in a main-street core
  // (Bolton Landing's Lake Shore Drive, Tannersville's Main Street) are
  // mostly storefronts, cafes and inns; generic names on their sign bands
  const core=MAIN[real?.id]
  if(core&&kind==='yes'&&!f.name&&A>90&&A<800&&core.some(([a,b])=>f.d>a&&f.d<b)){
    const q=toDL(B.x,B.z),h=hash(B.x*.37+B.z*.11,5)
    if(q&&Math.abs(q.l)<34&&h<.72){
      // (the same trade never twice on one road, nor one that a real shop there has)
      const n=GENERIC.length,i=Math.floor(hash(B.x,B.z*.7)*n),preso=t=>real.footprints.some(o=>o.name===t||o.luogo?.t?.includes(t));let k=0;while(k<n-1&&preso(GENERIC[(i+7*k)%n]))k++
      f.name=GENERIC[(i+7*k)%n];return 'shop'}
  }
  return 'house'
}
const MAIN={ny9n:[[4690,5070]],ny23a:[[11330,11720]]}
const GENERIC=['General Store','Cafe','Antiques','Gifts','Outfitters','Bakery','Deli','Books','Ice Cream','Pizza','Hardware','Gallery','Diner',{ny9n:'Marine Supply',ny218:'Florist'}[real?.id]??'Ski Shop','Realty','Pharmacy','Bait & Tackle','Trading Post','Coffee','Sweets']

// (?case=0 draws them the old way, for comparison)
const CASE=/[?&]case=0/.test(globalThis.location?.search||'')?/^$/:/^(house|inn|barn|garage|shed|boathouse)$/
export const conteggio={},catasto=[],fari=[]
// whose geometry is being made: the footprint, and whether house or yard (for
// tests/case-check.mjs, which measures how near the road it comes)
export const cantiere={f:null,cortile:false}
function casa(ctx,f,o){
  const Q=dimora(kit(),ctx,f,o),{type,H,st,region,town,B,lod}=o
  if(lod&&!ctx.sola)return
  conteggio[Q.kind]=(conteggio[Q.kind]||0)+1
  const R=Q.R
  if(lod&&!Q.lamps.length&&(type==='house'||type==='inn'))Q.lamps.push([R.x+Q.HF.nx*(R.hv+.2),Q.floor+2,R.z+Q.HF.nz*(R.hv+.2)])
  // the register: what was built where, for tools and for the lamps
  if(Q.prese?.length)f.prese=Q.prese // src/arredo.js brings the wires here
  const tb=Q.blocks.filter(b=>b.roof==='gable').map(b=>(b.ridge==='x'?b.z1-b.z0:b.x1-b.x0)),span=Math.max(0,...tb)
  catasto.push({kind:Q.kind,type,d:f.d,A:o.A,span,rise:span/2*Q.m.pitch,x:R.x,z:R.z,nx:Q.HF.nx,nz:Q.HF.nz,w:R.hu*2,dep:R.hv*2,floor:Q.floor,top:R.top,g:Q.g0,foot:Q.base,dist:st?.dist??99,lamps:Q.lamps,panes:Q.panes,stacks:Q.stacks})
  if(lod)return
  if((type==='inn'||type==='shop')&&f.name)signBoard(ctx,ctx.M,R,f,{...Q.ctx,...ctx,floor:Q.floor})
  if(ctx.fronts&&st?.route&&(type==='inn'||type==='shop')){
    const w=partWalls(R)[R.front],P=type==='shop'&&Q.porchAt?.dep||0,rp=roadPoint(f.d,0,0),rl=roadPoint(f.d,1,0),side=Math.sign((B.x-rp.x)*(rl.x-rp.x)+(B.z-rp.z)*(rl.z-rp.z))||1,dn=(st.x-w.F.ox)*w.F.nx+(st.z-w.F.oz)*w.F.nz
    ctx.fronts.push({d:f.d,side,dist:dn-P,dn:dn-P,F:type==='shop'?frame(w.F.ox+w.F.nx*P,w.F.oz+w.F.nz*P,w.F.tx,w.F.tz,w.F.nx,w.F.nz):null,len:w.len})
  }
  if(ctx.yard&&(type==='house'||type==='inn')){cantiere.cortile=true;yard(ctx,R,{B,st,H,floor:Q.floor,g:Q.g0,region,town,f,type});cantiere.cortile=false}
}
// mills, works, West Point's granite, schools: src/real-opificio.js
function opera(ctx,f,o){
  const Q=opificio(kit(),ctx,f,o),B=o.B,F=Q.front?.F;if(o.lod&&!ctx.sola)return
  conteggio[Q.kind]=(conteggio[Q.kind]||0)+1
  catasto.push({kind:Q.kind,type:o.type,d:f.d,A:o.A,x:B.x,z:B.z,nx:F?.nx??0,nz:F?.nz??1,w:B.hu*2,dep:B.hv*2,floor:Q.floor,top:Q.top,g:f.g0,foot:Q.base,dist:o.st?.dist??99,lamps:Q.lamps,panes:Q.panes,stacks:Q.stacks})
}
function building(ctx,f,k,lod){
  let p=f.p.map(q=>q.slice())
  if(area(p)<0)p.reverse()
  const A=Math.abs(area(p));if(A<5)return
  ctx.M.casa?.();ctx.X?.casa?.()
  const B=diFronte(f,p,A,obb(p)),rect=A/(4*B.hu*B.hv)
  let type=f.tipo??=classify(f,A,B,rect) // once: the name it hands out would make another kind of house of the far shell
  const alpine=type==='toll'
  if(alpine)type='house'
  const seed=k
  const H=(i)=>hash(seed,i)
  const region=look()
  const town=towns.some(([a,b])=>f.d>a-80&&f.d<b+80)
  if(type==='special'){specialStructure(ctx.M,f,{...kit(),...ctx,far:lod>0,B,st:nearestStreet(B.x,B.z)},p);return}
  let st=nearestStreet(B.x,B.z)
  // a shop on the corner of a lane faces the road all the same
  if(type==='shop'&&st&&!st.route){const q=nearestD(B.x,B.z,80);if(q.dist<46){const p=roadPoint(q.d,0,0);st={x:p.x,z:p.z,dist:q.dist,route:true}}}
  // ordinary houses, inns, barns, garages and sheds: src/real-stile.js
  // a big unnamed roof by a lake or a mountain road is a resort, not a works
  if(type==='big'&&CASE.test('inn')&&!f.name&&(f.kind||'yes')==='yes'&&real?.id!=='ny218')type='inn'
  if(type==='big'&&CASE.test('inn')){opera(ctx,f,{type,p,B,rect,A,seed,H,region,town,st,lod,levels:f.levels,id:real?.id});return}
  if(CASE.test(type)){casa(ctx,f,{type,p,B,rect,A,seed,H,region,town,st,lod,levels:f.levels,alpine,id:real?.id});return}
  // shops and stores without a picture of their own: src/real-negozi.js
  if(type==='shop'&&CASE.test('inn')&&!/^(fuel|supermarket|kiosk)$/.test(f.kind||'')&&!BRAND.some(([re])=>re.test(f.name||''))){casa(ctx,f,{type,p,B,rect,A,seed,H,region,town,st,lod,levels:f.levels,id:real?.id});return}
  // ground: the footprint's surveyed span; the house steps into a slope
  const g0=f.g0,g1=f.g1
  const lev=f.levels
  const T_={house:1,garage:2,shed:3,barn:4,shop:5,civic:6,church:7,fire:8,inn:9,big:10,canopy:11,quonset:12,ruin:13,pavilion:14,boathouse:15}[type]
  void T_
  // --- materials of this building
  const paintList=paints[region]
  let wallCol=wpick(paintList,H(1)),wallLayer=L.CLAP,paint=true
  const r2=H(2)
  if(region==='adirondack'&&r2<.3){wallLayer=L.LUMBER;paint=true;wallCol=pick([BROWN,[.26,.17,.1],[.2,.16,.12]],H(3))}
  else if(r2<.08)wallLayer=L.SHAKE,paint=false,wallCol=[1,.95,.9]
  else if(r2<.12&&region!=='suburb')wallLayer=L.INSUL,paint=false,wallCol=[1,1,1]
  else if(r2<.2)wallLayer=L.SHIP
  let foundLayer=pick(region==='adirondack'?[L.FIELD,L.MOSSY,L.CONCRETE,L.BLOCK]:real?.id==='ny23a'?[L.BLUESTONE,L.FIELD,L.CONCRETE,L.BLOCK]:[L.CONCRETE,L.BLOCK,L.FIELD,L.BRICK],H(4))
  let roofLayer=L.SLATE,roofCol=pick(asphaltCols,H(5)),roofPaint=true
  const metalShare=region==='adirondack'?.45:region==='suburb'?.08:.25
  if(H(6)<metalShare){roofLayer=L.METAL;roofCol=pick(metalCols,H(7));roofPaint=true}
  else if(H(6)<metalShare+.15)roofLayer=L.SLATE,roofCol=pick(asphaltCols,H(8)).map(v=>v*2.6),roofPaint=true
  else if(H(6)>.97)roofLayer=L.SHAKE,roofCol=[1,1,1]
  const dark=wallCol[0]+wallCol[1]+wallCol[2]<1.2
  let trim=wpick(dark?[[1,[.78,.77,.73]]]:trims.light,H(9))
  if(!dark&&H(10)<.2)trim=[.78,.77,.73]
  const shutter=wallLayer===L.CLAP&&H(11)<(region==='suburb'?.55:.4)?pick(shutterCols,H(12)):null
  let brick=/brick/.test(f.mat||''),stone=/stone/.test(f.mat||'')
  if(type==='shop'&&town&&H(13)<.45)brick=true
  if(type==='civic'&&H(13)<.6)brick=true
  if(type==='fire'&&H(13)<.75)brick=true
  if(type==='big')brick=H(13)<.4
  if(brick){wallLayer=H(14)<.15?L.PBRICK:L.BRICK;paint=wallLayer===L.PBRICK;wallCol=paint?pick([WHITE,CREAM,[.52,.5,.46]],H(15)):[1,.92,.88]}
  if(stone){wallLayer=real?.id==='ny23a'?L.BLUESTONE:L.FIELD;paint=false;wallCol=[1,1,1]}
  if(type==='big'&&!brick&&H(14)<.5){wallLayer=L.METAL;paint=true;wallCol=pick([[.55,.55,.53],[.62,.6,.55],[.3,.33,.35]],H(15))}
  if(type==='barn'){
    const old=H(14)<.45
    wallLayer=old?L.BARN:L.BOARD;paint=!old;wallCol=old?[1,1,1]:pick([RED,RED,[.42,.08,.05],WHITE],H(15))
    roofLayer=H(16)<.6?L.METAL:L.CORR;roofPaint=roofLayer===L.METAL;roofCol=roofLayer===L.METAL?pick([[.42,.43,.44],[.3,.05,.035],[.06,.16,.09]],H(17)):[1,1,1]
    trim=[.78,.77,.73]
  }
  if(type==='shed'){
    const r=H(14)
    if(r<.35){wallLayer=L.BARN;paint=false;wallCol=[1,1,1]}
    else if(r<.5){wallLayer=L.LUMBER;paint=false;wallCol=[.9,.85,.8]}
    if(H(16)<.5){roofLayer=L.CORR;roofPaint=false;roofCol=[1,1,1]}
  }
  if(type==='quonset'){wallLayer=L.CORR;paint=false;wallCol=[1,1,1]}
  if(type==='church'){
    const stoneChurch=H(14)<(real?.id==='ny23a'?.35:.25)
    if(stoneChurch){wallLayer=real?.id==='ny23a'?L.BLUESTONE:L.GRANITE;paint=false;wallCol=[1,1,1];roofLayer=L.SLATE;roofCol=[.55,.55,.58];roofPaint=true}
    else{wallLayer=L.CLAP;paint=true;wallCol=WHITE;roofLayer=H(15)<.5?L.SLATE:L.ASPHALT;roofCol=H(15)<.5?[.32,.33,.36]:[.13,.13,.13];roofPaint=roofLayer===L.SLATE}
    trim=[.78,.77,.73]
  }
  if(alpine){wallLayer=L.BOARD;paint=true;wallCol=[.2,.115,.06];foundLayer=L.FIELD;roofLayer=L.METAL;roofPaint=true;roofCol=[.05,.13,.075];trim=[.8,.78,.72]}
  const M=ctx.M
  const far=lod>0
  const masonry=wallLayer===L.BRICK||wallLayer===L.PBRICK||wallLayer===L.BLOCK||wallLayer===L.CONCRETE||wallLayer===L.BLUESTONE||wallLayer===L.FIELD||wallLayer===L.GRANITE||wallLayer===L.METAL&&type==='big'
  // --- heights
  const storey=type==='shop'||type==='civic'||type==='big'?3.6:type==='church'?7.2:type==='barn'?4.4:type==='fire'?4.6:2.7
  let levels=lev??(type==='house'?(A<75?(H(20)<.6?1:1.5):A<140?(H(20)<.45?1.5:2):H(20)<.25?1.5:2)
    :type==='inn'?(A>400?3:2):type==='shop'?(town?(A>140&&H(20)<.6?2:1):1):type==='civic'?(H(20)<.5?2:1):type==='big'?1:1)
  if(type==='house'&&region==='suburb'&&!lev)levels=A<90?(H(20)<.5?1:1.5):2
  if(type==='house'&&lev&&lev>=3&&A<200)levels=2.5
  if(alpine)levels=1.5
  const full=Math.max(1,Math.floor(levels)),half=levels-full>=.4
  const floorRaise=type==='garage'||type==='shed'||type==='barn'||type==='big'||type==='quonset'?.12:type==='shop'?.25:.6
  const floor=Math.min(g1+floorRaise,g0+(type==='house'||type==='inn'?3:1.6)+floorRaise)
  const base=Math.min(g0,g1)-.5
  let eave=floor+full*storey+(half?.9:0)
  if(f.height&&!lev)eave=floor+f.height*.7
  const wallS=sty(wallLayer,wallCol,{paint,g:Math.min(g0,g1),e:eave,seed:H(22)*255})
  const roofS=sty(roofLayer,roofCol,{paint:roofPaint,seed:H(23)*255})
  const sash=pick([[.78,.77,.73],[.78,.77,.73],[.04,.04,.04],trim],H(24))
  const C_={...ctx,alpine,far,trim,sash,door:pick(doorCols,H(25)),wall:wallS,roof:roofS,gutter:H(26)<.7?trim:[.25,.2,.16],seed,base,winStyle:Math.floor(H(27)*3)}
  // --- type geometry
  const plan=type==='quonset'?null:rectangles(p,B)
  const useRects=plan&&plan.length&&(rect<.94||plan.length>1)
  const lim=limite(f),parts=ritira(useRects?plan:[{a0:-B.hu,a1:B.hu,b0:-B.hv,b1:B.hv}],B,f,/shed|barn|canopy|pavilion/.test(type)?.7:1.35).map(r=>partFrame(B,r))
  const polygon=!useRects&&rect<.84
  C_.flatAll=f.roof==='flat'||masonry&&(type==='shop'||type==='civic')&&town&&A>150&&H(83)<.75||type==='big'&&A>500
  C_.masonryFront=masonry&&(type==='shop'||type==='civic'||type==='big')
  // which wall faces the street
  const sx=st?st.x-B.x:0,sz=st?st.z-B.z:0,sl=Math.hypot(sx,sz)||1
  const fdx=sx/sl,fdz=sz/sl
  // foundation
  const found=sty(foundLayer,[1,1,1],{g:Math.min(g0,g1),e:floor,seed:H(28)*255})
  if(type==='canopy'||type==='pavilion'){openRoof(M,parts[0],{type,floor:Math.max(g0,g1)+.05,base,C_,H,f});return}
  if(polygon||type==='quonset'){polyBuilding(M,p,{type,floor,base,eave,found,wallS,C_,far,H,levels,storey,B,fdx,fdz,f,ctx});return}
  const K_=kit(),fianchi=/shop|civic|big|fire|inn|house/.test(type)
  // main part = the largest; wings lower when small
  const heights=parts.map((R,i)=>{
    if(i===0)return eave
    const small=R.hu*R.hv<parts[0].hu*parts[0].hv*.4
    return small&&full>1&&H(40+i)<.6?floor+storey+(half?0:.0):eave
  })
  for(let i=0;i<parts.length;i++){
    const R=parts[i],top=heights[i]
    const walls=partWalls(R)
    // street side of this part
    let front=-1,bd=-2
    walls.forEach((w,j)=>{const dd=w.F.nx*fdx+w.F.nz*fdz+(w.gable?-.15:0);if(dd>bd){bd=dd;front=j}})
    if(type==='church'||type==='fire'||type==='barn'||type==='shop'&&!masonry&&i===0){
      // gable to the street
      let g=-2;walls.forEach((w,j)=>{if(!w.gable)return;const dd=w.F.nx*fdx+w.F.nz*fdz;if(dd>g){g=dd;front=j}})
    }
    R.front=front;R.top=top
    walls.forEach((w,j)=>{
      // exposure along the wall against the other parts
      const segs=[],step=.5,F=w.F
      for(let u=0;u<w.len-1e-3;u+=step){
        const u1=Math.min(w.len,u+step),mu=(u+u1)/2,q=at(F,mu,.3,0)
        let cover=null
        for(let m=0;m<parts.length;m++)if(m!==i&&inRect(parts[m],q[0],q[2]))cover=Math.max(cover??-1e9,heights[m])
        const state=cover==null?'open':cover>=top-.05?'hid':'low'
        if(segs.length&&segs[segs.length-1].state===state&&segs[segs.length-1].cover===cover)segs[segs.length-1].u1=u1
        else segs.push({u0:u,u1,state,cover})
      }
      // foundation course all round, siding above
      for(const s of segs){
        if(s.state!=='open')continue
        let b=base;for(let q=0,n=Math.max(4,Math.ceil((s.u1-s.u0)/1.2));q<=n;q++){const p=at(F,s.u0+(s.u1-s.u0)*q/n,.05,0),g=groundAt(p[0],p[2]);if(g!=null)b=Math.min(b,Math.max(g-.6,base-3))} // down to the ground as it is drawn there
        box(M,F,s.u0-(s.u0<.02?.02:0),s.u1+(s.u1>w.len-.02?.02:0),-.04,.02,b,floor,found,'f') // round the corner, or a slit stays open there
      }
      let uo=j*7.31
      for(const s of segs){
        if(s.state==='hid')continue
        if(s.state==='low'){wall(M,F,s.u0,s.u1,s.cover,top,wallS,[],C_,uo);continue}
        let holes=far&&lod>1?[]:openings(type,{w,j,front,full,half,storey,floor,top,H,i,s,C_,shutter,R,levels,town,A,f})
        // a blank flank gets its doors, stairs and pipes (src/real-fianchi.js)
        const z=fianchi&&!(j===front&&i===0)?fianco(K_,{F,u0:s.u0,u1:s.u1,floor,top,base,S:wallS,holes,far,M,X:C_.X,d:f.d,trim,sash,porta:C_.door,finestra:C_.winStyle,tetto:roofS,uso:type==='big'&&wallLayer===L.METAL?'capannone':/civic|house|inn/.test(type)?'casa':'bottega',piani:Array.from({length:full-1},(_,k)=>floor+storey*(k+1)),piano:C_.flatAll,parapetto:.7,timpano:w.gable&&!C_.flatAll,scritta:far?null:(a,b,y0,y1)=>muraria(ctx,M,F,a,b,y0,y1,wallS,H),luce:(x,y,z)=>fari.push([x,y,z])}):null
        if(z)holes=z.holes
        wall(M,F,s.u0,s.u1,floor,top,w.gable&&!C_.flatAll?{...wallS,e:top+2.5}:wallS,holes,C_,uo)
        z?.posa()
        if(holes.awning&&!far){
          const a=s.u0+.3,b=s.u1-.3,y=floor+3.05,aw=sty(C.AWNING,pick([[.3,.05,.04],[.05,.2,.1],[.06,.08,.2],[.4,.33,.2]],H(131)),{seed:H(132)<.5?0:255})
          M.face([at(F,a,0,y),at(F,b,0,y),at(F,b,1.3,y-.6),at(F,a,1.3,y-.6)],[a,0,b,0,b,1.4,a,1.4],aw,[F.nx,1,F.nz])
          box(M,F,a,b,1.27,1.3,y-.85,y-.6,aw,'fblrd')
          for(const e of [a,b])M.face([at(F,e,0,y),at(F,e,1.3,y-.6),at(F,e,1.3,y-.85),at(F,e,0,y-.25)],[0,0,1,0,1,1,0,1],aw,e===a?[-F.tx,0,-F.tz]:[F.tx,0,F.tz])
        }
        if(j===front&&i===0)R.shopHoles=holes.filter(h=>h.kind==='shop'),R.tenda=holes.awning,R.gronda=w.gable||C_.flatAll?null:top
        if(j===front&&i===0&&holes.door){
          // how far the steps may run before the sidewalk or the street
          let room=st?(st.x-F.ox)*F.nx+(st.z-F.oz)*F.nz-(st.route?PAVE+1.6:2.6):99
          {const dc=(holes.door.u0+holes.door.u1)/2;if(lim)room=Math.min(room,avanti(F,Math.max(0,dc-1.2),Math.min(w.len,dc+1.2),lim,9));for(let oo=.5;oo<Math.min(room,9);oo+=.35){const q=at(F,dc,oo,0);if(paved(q[0],q[2],0)){room=oo-.4;break}}}
          stoop(M,F,holes.door,{...C_,floor,g:Math.min(g0,g1),H,type,front:true,porch:type==='house'||type==='inn',room},R,w)
        }
      }
      // metal sheds: a darker wainscot panel and a trim band at the eave
      if(!far&&type==='big'&&wallLayer===L.METAL&&!town)for(const s of segs){if(s.state!=='open')continue
        box(M,F,s.u0,s.u1,0,.05,floor,floor+.9,sty(L.METAL,[.2,.22,.23],{paint:1,g:Math.min(g0,g1),e:top}),'ft')
        box(M,F,s.u0,s.u1,0,.06,top-.35,top,sty(C.TRIM,trim),'fd')}
      // corner boards
      if(!far&&(wallLayer===L.CLAP||wallLayer===L.SHAKE||wallLayer===L.BOARD||wallLayer===L.LUMBER)&&segs[0].state==='open'){
        const TR=sty(C.TRIM,trim)
        box(M,F,-.03,.13,0,.03,floor,top,TR,'flr')
      }
      if(!far&&(wallLayer===L.CLAP||wallLayer===L.SHAKE||wallLayer===L.BOARD||wallLayer===L.LUMBER)&&segs[segs.length-1].state==='open')box(M,F,w.len-.13,w.len+.03,0,.03,floor,top,sty(C.TRIM,trim),'flr')
      // a water table at the foundation top, a frieze board under the eave
      if(!far&&wallLayer!==L.BRICK)box(M,F,-.035,w.len+.035,0,.035,floor-.02,floor+.17,sty(C.TRIM,trim),'ft')
      if(!far&&!masonry&&type!=='shed'&&type!=='barn')for(const s of segs)if(s.state==='open')box(M,F,s.u0,s.u1,0,.03,top-.26,top,sty(C.TRIM,trim),'fd')
    })
    // --- roof
    roofFor(M,R,top,type,{...C_,H,i,parts,levels,half,full,storey,floor,A,f,town,masonry,walls})
  }
  // chimney
  if(!far&&(type==='house'||type==='inn')&&H(50)<.7){
    const R=parts[0],e=H(51)<.5?-1:1,outside=H(52)<.35
    const P=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v]
    const pitch=R.pitch??.75,ridge=R.top+Math.min(7,R.hv*pitch)
    const cs=sty(region==='adirondack'&&H(53)<.6?L.FIELD:L.BRICK,[1,.95,.9],{g:base,e:ridge+1})
    if(outside){
      const c=P(e*(R.hu+.35),(H(54)-.5)*R.hv*.6),F=frame(c[0],c[1],R.tx,R.tz,R.nx,R.nz)
      box(M,F,-.36,.36,-.62,.62,base,R.top+.2,cs,'fblrt')
      box(M,F,-.32,.32,-.34,.34,R.top+.2,ridge+.9,cs,'fblr')
      box(M,F,-.38,.38,-.4,.4,ridge+.9,ridge+1.02,sty(C.TRIM,[.42,.41,.39]),'fblrtd')
      // the weathered stepped shoulder where the stack narrows
      box(M,F,-.37,.37,-.63,.63,R.top+.2,R.top+.26,sty(C.TRIM,[.4,.39,.37]),'fblrt')
      flues(C_.X,F,ridge+1.02,H(56))
    }else{
      const c=P(e*R.hu*(.35+.3*H(55)),0),F=frame(c[0],c[1],R.tx,R.tz,R.nx,R.nz)
      box(M,F,-.3,.3,-.38,.38,R.top+.5,ridge+.85,cs,'fblr')
      box(M,F,-.36,.36,-.44,.44,ridge+.85,ridge+.97,sty(C.TRIM,[.42,.41,.39]),'fblrtd')
      // lead flashing where the stack leaves the roof, flue pots
      if(C_.X)box(C_.X,F,-.33,.33,-.41,.41,ridge-.05,ridge+.12,sty(C.DARK,[.22,.23,.24]),'fblrt')
      flues(C_.X,F,ridge+.97,H(56))
    }
  }
  // roof furniture: a plumbing vent, a box vent or two, a stovepipe on camps
  if(C_.X&&(type==='house'||type==='inn')&&parts[0].roofKind==='gable'){
    const R=parts[0],pitch=R.pitch??.75,rise=Math.min(7,R.hv*pitch),s=R.front===0?1:-1
    const yAt=v=>R.top+rise*(1-Math.abs(v)/R.hv)
    const P=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v],pipe=sty(C.DARK,[.06,.06,.06])
    {const v=s*R.hv*.45,c=P((H(57)-.5)*R.hu,v),F=frame(c[0],c[1],R.tx,R.tz,R.nx,R.nz);box(C_.X,F,-.05,.05,-.05,.05,yAt(v)-.2,yAt(v)+.45,sty(C.DARK,[.12,.12,.12]),'fblrt')}
    for(let k=0;k<(H(58)<.5?2:1);k++){const v=s*R.hv*.18,c=P(-R.hu*.5+R.hu*k*.6,v),F=frame(c[0],c[1],R.tx,R.tz,R.nx,R.nz);box(C_.X,F,-.25,.25,-.25,.25,yAt(v)-.3,yAt(v)+.22,sty(C.TRIM,[.15,.15,.15]),'fblrt')}
    if(region==='adirondack'&&H(59)<.55){const v=s*R.hv*.55,c=P(R.hu*(.2+.4*H(60)),v),F=frame(c[0],c[1],R.tx,R.tz,R.nx,R.nz),y=yAt(v)
      box(C_.X,F,-.09,.09,-.09,.09,y-.3,y+1.3,pipe,'fblr');box(C_.X,F,-.2,.2,-.2,.2,y+1.3,y+1.36,pipe,'fblrtd');box(C_.X,F,-.11,.11,-.11,.11,y+1.36,y+1.5,pipe,'fblrt')
      box(C_.X,F,-.25,.25,-.25,.25,y-.05,y+.05,sty(C.DARK,[.2,.2,.2]),'fblrt')}
  }
  // services on the side wall: meter and conduit, a condenser, the cellar's
  // bulkhead doors at the back
  if(C_.X&&(type==='house'||type==='inn')&&ctx.yard){
    const R=parts[0],walls=partWalls(R),sw=walls[(R.front+(H(61)<.5?1:3))%4],F=sw.F,X=C_.X
    const u=sw.len*(.2+.2*H(62)),grey=sty(C.TRIM,[.55,.56,.55])
    box(X,F,u-.16,u+.16,0,.13,floor+.9,floor+1.35,grey,'fblrtd')
    box(X,F,u-.09,u+.09,0,.16,floor+1.02,floor+1.2,sty(C.DARK,[.22,.24,.25]),'f')
    box(X,F,u-.025,u+.025,0,.05,floor+1.35,R.top-.3,grey,'flr')
    if(H(63)<(region==='suburb'?.75:.4)){const uc=sw.len*(.55+.25*H(64)),q=at(F,uc,.85,0),y=groundAt(q[0],q[2])
      if(y!=null){box(X,F,uc-.4,uc+.4,.4,1.3,y-.08,y+.03,sty(L.CONCRETE,[.9,.88,.85]),'fblrt')
        box(X,F,uc-.36,uc+.36,.48,1.22,y+.03,y+.8,sty(C.TRIM,[.62,.62,.6]),'fblrt')
        box(X,F,uc-.34,uc+.34,.47,1.23,y+.08,y+.72,sty(C.LATTICE,[.25,.25,.25],{seed:1}),'fblr')
        box(X,F,uc-.18,uc+.18,1.22,1.24,y+.81,y+.82,sty(C.DARK,[.05,.05,.05]),'t')}}
    const bw=walls[(R.front+2)%4],bu=bw.len*(.3+.4*H(65))
    if(region!=='suburb'&&H(66)<.45&&floor-Math.min(g0,g1)<1.4){
      const q=at(bw.F,bu,1.5,0),y=groundAt(q[0],q[2])
      if(y!=null&&floor-y>.25&&floor-y<1.5){
        const F=bw.F,yt=floor-.05,d=sty(C.DOOR,pick([[.24,.3,.22],[.32,.07,.05],[.3,.3,.3]],H(67)),{seed:3}),cheek=sty(L.CONCRETE,[.85,.83,.8])
        for(const [a,b] of [[bu-.75,bu],[bu,bu+.75]])X.face([at(F,a,0,yt),at(F,b,0,yt),at(F,b,1.5,y+.2),at(F,a,1.5,y+.2)],[0,0,.75,0,.75,1.6,0,1.6],d,[F.nx,1.2,F.nz],7.5,16)
        for(const e of [-1,1]){const uu=bu+e*.78
          X.face([at(F,uu,0,yt+.02),at(F,uu,1.52,y+.22),at(F,uu,1.52,y-.1),at(F,uu,0,y-.1)],[0,0,1.5,0,1.5,.4,0,.4],cheek,[F.tx*e,0,F.tz*e])}
        X.face([at(F,bu-.78,1.52,y+.22),at(F,bu+.78,1.52,y+.22),at(F,bu+.78,1.52,y-.1),at(F,bu-.78,1.52,y-.1)],[0,0,1.5,0,1.5,.3,0,.3],cheek,[F.nx,0,F.nz])
      }
    }
  }
  // steeple
  if(type==='church'&&!far){steeple(M,parts[0],{...C_,H,floor,base})}
  // shop sign over the storefront
  if((type==='shop'||type==='civic'||type==='inn'||type==='fire')&&f.name&&!far)signBoard(ctx,M,parts[0],f,{...C_,floor})
  // fronts on the route: sidewalks, forecourts (src/real-yard.js)
  if(!far&&ctx.fronts&&st?.route&&/shop|civic|fire|inn|big/.test(type)){
    const R=parts[0],w=partWalls(R)[R.front],rp=roadPoint(f.d,0,0),rl=roadPoint(f.d,1,0)
    const side=Math.sign((B.x-rp.x)*(rl.x-rp.x)+(B.z-rp.z)*(rl.z-rp.z))||1,dn=(st.x-w.F.ox)*w.F.nx+(st.z-w.F.oz)*w.F.nz
    ctx.fronts.push({d:f.d,side,dist:dn,dn,F:type==='fire'||type==='inn'?null:w.F,len:w.len})
  }
  // yards
  if(!far&&ctx.yard&&(type==='house'||type==='inn')){cantiere.cortile=true;yard(ctx,parts[0],{B,st,H,floor,g:Math.min(g0,g1),region,town,f,type});cantiere.cortile=false}
}

function openings(type,o){
  const {w,j,front,full,half,storey,floor,top,H,i,s,C_,shutter,R,levels,town,A}=o
  const holes=[],isFront=j===front,run0=s.u0,run1=s.u1,len=run1-run0
  const win={w:.82,h:1.45,sill:.82,pitch:2.6,style:C_.winStyle,shutter:isFront||H(60+j)<.4?shutter:null,skip:isFront?0:.08,ac:type==='house'||type==='inn'?.06:0}
  if(type==='garage'){
    if(isFront&&len>2.8){const n=len>6.2?2:1,gw=n===2&&len<7.5?len-1:2.7;for(let k=0;k<n;k++){const c=run0+len*(k+.5)/n,ww=n===2&&len<7.5?gw:gw;holes.push({u0:c-Math.min(ww,len/n-.5)/2,u1:c+Math.min(ww,len/n-.5)/2,v0:floor,v1:floor+2.15,kind:'garage',style:2,col:H(61)<.6?[.74,.73,.7]:C_.door})}}
    else if(len>3&&H(62+j)<.5)holes.push(...windowRow(run0,run1,floor,{...win,w:.7,h:.9,sill:1.1,shutter:null},H(63)*9))
    if(j===(front+2)%4&&len>2.5){const c=run0+len*.7;holes.push({u0:c-.45,u1:c+.45,v0:floor,v1:floor+2.03,kind:'door',style:1})}
    return holes
  }
  if(type==='shed'){
    if(isFront&&len>1.5){const c=run0+len/2,ww=Math.min(1.6,len-.5);holes.push({u0:c-ww/2,u1:c+ww/2,v0:floor,v1:floor+Math.min(1.95,top-floor-.15),kind:'barn',style:3,col:C_.wall.paint?C_.wall.col:[.45,.4,.34],casing:false})}
    else if(len>2.5&&H(64+j)<.4)holes.push({u0:run0+len/2-.35,u1:run0+len/2+.35,v0:floor+1.1,v1:floor+1.7,kind:'win',style:0,casing:true})
    return holes
  }
  if(type==='barn'){
    if(isFront){const ww=Math.min(4,len*.45),c=run0+len/2;holes.push({u0:c-ww/2,u1:c+ww/2,v0:floor,v1:floor+Math.min(3.9,top-floor-.3),kind:'barn',style:3,col:C_.wall.paint?C_.wall.col:[.5,.45,.4],trim:[.78,.77,.73]})}
    else holes.push(...windowRow(run0,run1,floor,{w:.7,h:.7,sill:1.9,pitch:4.5,style:3,skip:.3,margin:1.2},H(65)*9))
    return holes
  }
  if(type==='fire'){
    if(isFront&&len>4){const n=Math.max(1,Math.min(3,Math.floor((len-1.5)/4.6)));for(let k=0;k<n;k++){const c=run0+len*(k+.5)/n;holes.push({u0:c-1.75,u1:c+1.75,v0:floor,v1:floor+3.9,kind:'bay',style:4,col:[.74,.73,.7]})}}
    else holes.push(...windowRow(run0,run1,floor,{...win,shutter:null,sill:1.2},H(66)*9))
    for(let st=1;st<full;st++)holes.push(...windowRow(run0,run1,floor+storey*st-(storey-2.9)*0,{...win,shutter:null},H(67+st)*9))
    return holes
  }
  if(type==='church'){
    holes.push(...windowRow(run0,run1,floor,{w:1.05,h:3.6,sill:1.6,pitch:3.6,style:4,margin:1.4,skip:0},H(68)*9).map(h=>({...h,sash:[.78,.77,.73]})))
    if(isFront){const c=run0+len/2;const dd=holes.findIndex(h=>Math.abs((h.u0+h.u1)/2-c)<1.6);if(dd>=0)holes.splice(dd,1);const door={u0:c-.95,u1:c+.95,v0:floor,v1:floor+2.8,kind:'door',style:0};holes.push(door);holes.door=door}
    return holes
  }
  const shopFront=(type==='shop'||type==='big'&&isFront&&town||type==='civic'&&H(69)<.3)&&isFront
  const st0=shopFront?1:0
  if(shopFront){
    // storefront: big lights on a low bulkhead, a recessed door in the middle
    const c=run0+len*(H(70)<.5?.5:.3),dw=1.0
    const door={u0:c-dw/2,u1:c+dw/2,v0:floor,v1:floor+2.25,kind:'door',style:1,depth:.5}
    holes.push(door);holes.door=door
    for(const [a,b] of [[run0+.5,door.u0-.35],[door.u1+.35,run1-.5]]){
      if(b-a<1)continue
      const n=Math.max(1,Math.round((b-a)/2.6))
      for(let k=0;k<n;k++){const x0=a+(b-a)*k/n+.08,x1=a+(b-a)*(k+1)/n-.08;holes.push({u0:x0,u1:x1,v0:floor+.55,v1:floor+2.55,kind:'shop',style:mostra(o.f?.name,o.R.x,o.R.z)+(H(140+k)<.4?1:0),depth:.22,sash:[.06,.06,.06]})}
    }
    if(type==='shop'&&H(71)<.5)holes.awning=true
  }
  const sh=type==='shop'||type==='civic'||type==='big'?3.6:storey
  for(let k=st0;k<full;k++){
    const y=floor+k*sh-(k>0&&sh>3?.0:0)
    const row=windowRow(run0,run1,y,{...win,h:sh>3?1.7:1.45,sill:sh>3?.95:.82,pitch:type==='big'?3.2:win.pitch,group:C_.masonryFront?(H(76+j)<.5?2:3):0},H(72+k)*9+j)
    holes.push(...row)
  }
  if(half&&j%2===0&&!o.R.noKnee){/* knee wall: no windows under the eave */}
  // front door on the ground floor of houses and inns
  if(isFront&&i===0&&!shopFront&&(type==='house'||type==='inn'||type==='civic')&&len>2.6){
    const centre=H(73)<.6
    const c=centre?run0+len/2:run0+len*(H(74)<.5?.28:.72)
    for(let k=holes.length-1;k>=0;k--)if(holes[k].v0<floor+storey&&Math.abs((holes[k].u0+holes[k].u1)/2-c)<1.3)holes.splice(k,1)
    const door={u0:c-.48,u1:c+.48,v0:floor,v1:floor+2.06,kind:'door',style:H(75)<.5?0:1}
    holes.push(door);holes.door=door
  }
  return holes
}

function roofFor(M,R,top,type,C_){
  const {H,i,f}=C_
  const shape=f.roof
  const pitch=C_.alpine?1.35:type==='barn'?1.2:type==='church'?1.05:type==='shed'||type==='garage'?.5+.2*H(80):type==='shop'||type==='civic'?.55:type==='big'?.25:.62+.35*H(81)
  R.pitch=pitch
  if(type==='barn'&&(H(82)<.6||shape==='gambrel'))return gambrelRoof(M,R,top,C_)
  // flat roofs only where OSM says so, on masonry blocks in town and on big sheds
  // one decision for the whole plan, so a flat block never wears a stray
  // little gable on its wing
  if(C_.flatAll){
    const P=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v]
    let ring=[P(-R.hu,-R.hv),P(R.hu,-R.hv),P(R.hu,R.hv),P(-R.hu,R.hv)]
    if(area(ring)<0)ring.reverse()
    const brickCornice=C_.masonry&&type!=='big'
    flatRoof(M,ring,top,C_,{parapet:type==='big'?.5:i===0?.95:.6,cornice:brickCornice||type==='shop'&&H(84)<.7?(C_.wall.code===L.BRICK&&H(85)<.5?[.3,.12,.08]:C_.trim):null})
    if(i===0&&(brickCornice||type==='shop'&&H(84)<.7))R.cornicione=top // (the shop's board keeps clear of it)
    // rooftop units: condensers and a vent stack, set back from the street
    if(!C_.far&&R.hu*R.hv*4>90){
      const n=1+Math.floor(H(140+i)*Math.min(3,R.hu*R.hv/60))
      for(let k=0;k<n;k++){
        const u=(H(141+k)-.5)*(R.hu-2)*1.4,v=(H(142+k)-.5)*(R.hv-2),F=frame(...P(u,v),R.tx,R.tz,R.nx,R.nz)
        const w=.6+.6*H(143+k),d=.5+.4*H(144+k),h=.6+.5*H(145+k)
        box(M,F,-w,w,-d,d,top+.05,top+h,sty(C.TRIM,[.55,.56,.56]),'fblrt')
        box(M,F,-w+.1,w-.1,-d-.01,d+.01,top+.15,top+h-.1,sty(C.LATTICE,[.3,.3,.3],{seed:1}),'fb')
      }
      const F=frame(...P(-R.hu*.4,R.hv*.3),R.tx,R.tz,R.nx,R.nz)
      box(M,F,-.08,.08,-.08,.08,top,top+1.1,sty(C.DARK,[.18,.18,.18]),'fblrt')
    }
    return top+1
  }
  if(type==='shed'&&H(85)<.5||shape==='skillion')return shedRoof(M,R,top,.3,C_)
  if(type==='shop'&&!C_.masonry&&i===0&&R.front%2===1&&H(89)<.8){
    // a false front: the street gable hidden behind a square parapet, cornice on top
    const ridge=gableRoof(M,R,top,Math.min(pitch,.5),C_,{eave:.3,rake:.15,skipEnd:e=>false})
    const w=C_.walls[R.front],F=w.F,hgt=ridge+.7,T_=sty(C.TRIM,C_.trim)
    box(M,F,-.06,w.len+.06,0,.16,top-.1,hgt,C_.wall,'fblrt')
    box(M,F,-.2,w.len+.2,0,.42,hgt,hgt+.14,T_,'fblrtd')
    if(C_.far){R.frontone=[top-.1,hgt-.45];return ridge}
    box(M,F,-.12,w.len+.12,-.03,.3,hgt-.45,hgt,T_,'fblrd')// its back stands proud of the wall's: in one plane the two flickered
    for(const u of [-.06,w.len-.12])box(M,F,u,u+.18,.16,.22,top-.1,hgt-.45,T_,'flr')
    R.frontone=[top-.1,hgt-.45]
    return ridge
  }
  if(shape==='hipped'||shape==='pyramidal'||(type==='house'||type==='inn'||type==='civic')&&!C_.alpine&&R.hu<R.hv*1.45&&H(86)<.3){
    const ital=(type==='house'||type==='inn')&&C_.full>=2&&look()!=='adirondack'&&H(93)<.65
    return hipRoof(M,R,top,ital?Math.min(pitch*.85,.5):pitch*.85,C_,{brackets:ital,eave:ital?.7:.45})
  }
  const homey=type==='house'||type==='inn'
  const camp=homey&&(look()==='adirondack'||C_.alpine)&&H(91)<.6
  const ridge=gableRoof(M,R,top,pitch,C_,{attic:homey||type==='barn'||type==='church',eave:C_.alpine?.85:camp?.6:type==='shed'?.2:type==='church'?.25:.38,rake:C_.alpine?.7:.28,
    returns:(homey&&!camp&&!C_.alpine&&pitch<.9&&H(92)<.5)||type==='church'||type==='civic',tails:camp?[.16,.1,.06]:null,vent:type!=='shed'&&type!=='garage'})
  R.roofKind='gable'
  // dormers on the street slope of 1.5-storey capes and big old houses
  if(!C_.far&&i===0&&(type==='house'||type==='inn')&&(C_.half||C_.levels>=2.5)&&R.hu>4){
    const side=R.front===0?-1:R.front===2?1:(H(87)<.5?-1:1),n=Math.max(1,Math.min(3,Math.floor(R.hu*2/4)))
    const shed=H(88)<.25
    for(let k=0;k<(shed?1:n);k++){
      const uc=shed?0:-R.hu+2*R.hu*(k+.5)/n,w=shed?Math.min(R.hu*1.2,5):1.5
      dormer(M,R,top,pitch,side,uc,w,ridge,C_,shed)
    }
  }
  // porch on houses comes from the door stoop
  return ridge
}
function dormer(M,R,top,pitch,s,uc,w,ridge,C_,shed){
  const P=(u,v,y)=>[R.x+R.tx*u+R.nx*v,y,R.z+R.tz*u+R.nz*v]
  const vf=s*(R.hv-.9),yb=top+(R.hv-.9-R.hv)*-pitch*0+.9*pitch*0
  const roofY=v=>top+(R.hv-Math.abs(v))*pitch
  const y0=roofY(vf)-.25,wallH=1.45,y1=y0+.25+wallH
  if(y1>ridge-.2)return
  const F=frame(...(([a,,b])=>[a,b])(P(uc,vf,0)),R.tx,R.tz,R.nx*s,R.nz*s)
  const depthTo=Math.max(.6,Math.min(R.hv-.9,(y1-top)/pitch>R.hv?R.hv:R.hv-(y1-top)/pitch))
  // dormer cheeks run back until they meet the main slope
  const back=-(R.hv-.9-Math.max(0,R.hv-(y1-top)/pitch))-.2
  const W=C_.wall
  const win={u0:-.42,u1:.42,v0:y0+.4,v1:y0+.4+1.05,kind:'win',style:C_.winStyle}
  if(shed)wall(M,F,-w/2,w/2,y0,y1,W,[{...win,u0:-w/2+.4,u1:-w/2+1.2},{...win,u0:w/2-1.2,u1:w/2-.4}],C_)
  else wall(M,F,-w/2,w/2,y0,y1,W,[win],C_)
  box(M,F,-w/2,w/2,back,0,y0,y1,W,'lr')
  void depthTo;void yb
  const ov=.2
  if(shed){
    const p=.25
    M.face([at(F,-w/2-ov,ov,y1),at(F,w/2+ov,ov,y1),at(F,w/2+ov,back,y1-back*p+.3),at(F,-w/2-ov,back,y1-back*p+.3)],[-w/2,0,w/2,0,w/2,1,-w/2,1],{...C_.roof,g:-1e4,e:1e4},[F.nx*.3,1,F.nz*.3])
    box(M,F,-w/2-ov,w/2+ov,ov-.03,ov,y1-.18,y1,sty(C.TRIM,C_.trim),'flrd')
    return
  }
  const rise=w/2*1.0
  for(const e of [-1,1]){
    M.face([at(F,e*(w/2+ov),ov,y1-ov),at(F,e*(w/2+ov),back,y1-ov),at(F,0,back,y1+rise),at(F,0,ov,y1+rise)],[0,0,1,0,1,1,0,1],{...C_.roof,g:-1e4,e:1e4},[F.tx*e,1,F.tz*e])
  }
  M.face([at(F,-w/2,0,y1),at(F,w/2,0,y1),at(F,0,0,y1+rise-.05)],[-w/2,y1,w/2,y1,0,y1+rise],W,[F.nx,0,F.nz])
  for(const e of [-1,1])M.face([at(F,e*(w/2+ov),ov,y1-ov-.16),at(F,0,ov,y1+rise-.16),at(F,0,ov,y1+rise),at(F,e*(w/2+ov),ov,y1-ov)],[0,0,1,0,1,1,0,1],sty(C.TRIM,C_.trim),[F.nx,0,F.nz])
}
// stoop or porch at the front door
function stoop(M,F,door,o,R,w){
  const {floor,g,H,type}=o
  const T_=sty(C.TRIM,o.trim),deck=tavolato(H(97)),ground=g
  const rise=floor-ground
  const porch=o.porch&&H(90)<(look()==='suburb'?.35:.65)&&w.len>5.5&&rise>.15&&(o.room??99)>3.9
  const c=(door.u0+door.u1)/2
  const so={X:o.X,room:o.room,wlen:w.len}
  if(o.far){
    if(porch){const pw=Math.min(w.len-.6,Math.max(4,w.len*(.5+.45*H(91)))),u0=Math.max(.3,Math.min(w.len-.3-pw,c-pw/2)),dep=2.3
      box(M,F,u0,u0+pw,0,dep,floor-.25,floor,deck,'ft');M.tetto(F,u0,u0+pw,dep,floor,floor+2.95)
      const roofS={...o.roof,g:-1e4,e:1e4}
      M.face([at(F,u0-.2,0,floor+3.05),at(F,u0+pw+.2,0,floor+3.05),at(F,u0+pw+.2,dep+.35,floor+2.7),at(F,u0-.2,dep+.35,floor+2.7)],[0,0,pw,0,pw,dep,0,dep],roofS,[F.nx*.3,1,F.nz*.3])
    }
    return
  }
  if(porch){
    const pw=Math.min(w.len-.6,Math.max(4,w.len*(.5+.45*H(91)))),u0=Math.max(.3,Math.min(w.len-.3-pw,c-pw/2)),u1=u0+pw,dep=2.2+.5*H(92)
    R.porch={F,u0,u1,dep,floor,c,ground,door};for(const W of [M,o.X])W?.tetto(F,u0,u1,dep,floor,floor+3.07)
    // deck, skirt, posts, rails, roof
    box(M,F,u0,u1,0,dep,floor-.22,floor,deck,'ft')
    box(M,F,u0,u1,0,dep,Math.min(ground,floor-.22)-.3,floor-.22,sty(C.LATTICE,o.trim),'flr')
    const ph=2.65,posts=Math.max(2,Math.round(pw/2.3)+1)
    // posts with a plinth and a capital; on village houses sawn brackets
    // into the beam, on camps peeled log posts
    const vic=look()!=='adirondack'&&H(94)<.55,X=o.X
    for(let k=0;k<posts;k++){const u=u0+.1+(pw-.2)*k/(posts-1)
      if(X){fa.colonna(strati(M,X,F,u,dep,1),mano(),F,u,dep-.13,floor,{h:ph,tipo:vic?'tornita':'smussata',col:o.trim,mensole:vic?(u-u0>.5?'l':'')+(u1-u>.5?'r':''):'',seed:k});continue}
      box(M,F,u-.07,u+.07,dep-.2,dep-.06,floor,floor+ph,T_,'fblr');if(!X)continue
      box(X,F,u-.1,u+.1,dep-.23,dep-.03,floor,floor+.22,T_,'fblrt')
      box(X,F,u-.1,u+.1,dep-.23,dep-.03,floor+ph-.16,floor+ph-.06,T_,'fblrd')
      if(vic)for(const s of [-1,1])if((s<0?u-u0:u1-u)>.5){
        const a=at(F,u+s*.07,dep-.13,floor+ph-.55),b=at(F,u+s*.5,dep-.13,floor+ph),cc=at(F,u+s*.07,dep-.13,floor+ph)
        for(const side of [-.035,.035]){const sh=[F.nx*side,0,F.nz*side];X.face([a,b,cc].map(p=>[p[0]+sh[0],p[1],p[2]+sh[2]]),[0,0,.43,.55,0,.55],T_,[F.nx*side,0,F.nz*side])}
        X.face([[a[0]-F.nx*.035,a[1],a[2]-F.nz*.035],[a[0]+F.nx*.035,a[1],a[2]+F.nz*.035],[b[0]+F.nx*.035,b[1],b[2]+F.nz*.035],[b[0]-F.nx*.035,b[1],b[2]-F.nz*.035]],[0,0,.07,0,.07,.7,0,.7],T_,[F.tx*s*.55,-.43,F.tz*s*.55])
      }}
    box(M,F,u0,u1,dep-.24,dep-.02,floor+ph,floor+ph+.24,T_,'fbd')
    // a ceiling lamp over the door
    if(X)box(X,F,c-.12,c+.12,.6,.84,floor+ph+.25,floor+ph+.36,sty(C.LAMP,[1,1,1]),'fblrd')
    // railings each side of the steps
    const sw=1.5,gap0=c-sw/2,gap1=c+sw/2
    for(const [a,b] of [[u0+.17,gap0],[gap1,u1-.17]]){
      if(b-a<.4)continue
      if(X){fa.ringhiera(strati(M,X,F,(a+b)/2,dep,1),mano(),F,(a+b)/2,dep-.13,floor,{l:b-a,h:.93,col:o.trim,montanti:a===gap1?'a':'b'});continue}
      box(M,F,a,b,dep-.17,dep-.09,floor+.86,floor+.93,T_,'fbt')
      box(M,F,a,b,dep-.16,dep-.1,floor+.08,floor+.14,T_,'fbt')
      const nb=Math.floor((b-a)/.14)
      for(let q=1;q<nb;q++){const u=a+(b-a)*q/nb;box(M,F,u-.02,u+.02,dep-.15,dep-.11,floor+.14,floor+.86,T_,'fblr')}
    }
    for(const [u,a,b] of [[u0+.07,.1,dep-.2],[u1-.07,.1,dep-.2]]){
      if(X){const p=at(F,u,0,0),G=frame(p[0],p[2],F.nx,F.nz,F.tx,F.tz);fa.ringhiera(strati(M,X,F,u,dep/2,1),mano(),G,(a+b)/2,0,floor,{l:b-a,h:.93,col:o.trim,montanti:''});continue}
      box(M,F,u-.035,u+.035,a,b,floor+.86,floor+.93,T_,'lrt')
      const nb=Math.floor((b-a)/.14)
      for(let q=1;q<nb;q++){const v=a+(b-a)*q/nb;box(M,F,u-.02,u+.02,v-.02,v+.02,floor+.14,floor+.86,T_,'fblr')}
    }
    const roofS={...o.roof,g:-1e4,e:1e4}
    M.face([at(F,u0-.2,0,floor+ph+.6),at(F,u1+.2,0,floor+ph+.6),at(F,u1+.2,dep+.3,floor+ph+.2),at(F,u0-.2,dep+.3,floor+ph+.2)],[0,dep+.3,pw,dep+.3,pw,0,0,0],roofS,[F.nx*.3,1,F.nz*.3])
    if(X)icicles(X,at(F,u0-.2,dep+.3,floor+ph+.18),at(F,u1+.2,dep+.3,floor+ph+.18),o.seed*.7)
    // the porch ceiling: beadboard, haint blue on a third of them
    M.face([at(F,u0-.2,0,floor+ph+.42),at(F,u1+.2,0,floor+ph+.42),at(F,u1+.2,dep+.3,floor+ph+.02),at(F,u0-.2,dep+.3,floor+ph+.02)],[0,0,pw,0,pw,dep,0,dep],H(95)<.33?sty(C.TRIM,[.5,.64,.66]):T_,[0,-1,0])
    box(M,F,u0-.2,u1+.2,dep+.28,dep+.32,floor+ph,floor+ph+.22,T_,'flr')
    for(const e of [u0-.2,u1+.2])M.face([at(F,e,0,floor+ph+.42),at(F,e,dep+.3,floor+ph+.02),at(F,e,dep+.3,floor+ph+.22),at(F,e,0,floor+ph+.6)],[0,0,1,0,1,1,0,1],T_,e<c?[-F.tx,0,-F.tz]:[F.tx,0,F.tz])
    steps(M,F,c,1.4,dep,floor,ground,deck,T_,so)
    return
  }
  R.stoop={F,c,floor,ground,ld:rise<.12?0:1.1,door}
  if(rise<.12)return
  // a small landing and steps
  const lw=1.5,ld=1.1
  box(M,F,c-lw/2,c+lw/2,0,ld,ground-.3,floor-.02,sty(type==='house'&&H(93)<.5?L.CONCRETE:L.BRICK,[1,1,1]),'flrt')
  steps(M,F,c,1.2,ld,floor-.02,ground,sty(L.CONCRETE,[1,1,1]),[.06,.06,.06],{...so,lw})
}
// a square rod between two world points (rails, legs, chains, poles)
// Lettering from the days before neon, painted on the bricks themselves; no
// firm that ever was. The material lets the courses show through (real-casa.js).
const MESTIERI=['HARDWARE & STOVES','FLOUR · FEED · GRAIN','DRY GOODS & NOTIONS','FURNITURE · CARPETS','GENERAL MERCHANDISE','HARNESS & SADDLERY','COAL · ICE · WOOD','BOOTS & SHOES','LIVERY & FEED STABLE','CROCKERY · TINWARE']
function muraria(ctx,M,F,a,b,y0,y1,S,H){
  const row=ctx.signs.length;if(row>=32)return
  const v=Math.floor(H(133)*2),k=Math.floor(H(134)*MESTIERI.length),t=MESTIERI.map((_,i)=>MESTIERI[(i+k)%MESTIERI.length]).find(t=>!ctx.signs.some(s=>s[0]===t));if(!t)return
  ctx.signs.push([t,v===1?'#26221d':'#e9e2cd',(b-a)/(y1-y0),'700 46px "Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif'])
  M.face([at(F,a,.012,y0),at(F,b,.012,y0),at(F,b,.012,y1),at(F,a,.012,y1)],[1,0,0,0,0,1,1,1],sty(C.SIGN,S.col,{seed:200+10*v}),[F.nx,0,F.nz],31-row,0)
}
export function beam(M,p,q,wd,S,ht=wd){
  const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],l=Math.hypot(dx,dy,dz)||1
  let lx=-dz,lz=dx,ll=Math.hypot(lx,lz);if(ll<1e-6){lx=1;lz=0;ll=1}
  lx/=ll;lz/=ll
  const ux=-lz*dy/l,uy=(lz*dx-lx*dz)/l,uz=lx*dy/l
  const c=(a,s,t)=>[a[0]+lx*s*wd/2+ux*t*ht/2,a[1]+uy*t*ht/2,a[2]+lz*s*wd/2+uz*t*ht/2]
  for(const [s0,t0,s1,t1,n] of [[-1,1,1,1,[ux,uy,uz]],[1,-1,-1,-1,[-ux,-uy,-uz]],[1,1,1,-1,[lx,0,lz]],[-1,-1,-1,1,[-lx,0,-lz]]])
    M.face([c(p,s0,t0),c(p,s1,t1),c(q,s1,t1),c(q,s0,t0)],[0,0,wd,0,wd,l,0,l],S,n)
}
// steps from a landing (offset o0 out from the wall, at top) down to the
// ground; where the run would reach the street they turn and run along the
// wall instead; handrails in the near detail
function steps(M,F,c,w,o0,top,ground,S,rail,o={}){
  let g=ground
  const foot=at(F,c,o0+1.2,0),gy=groundAt(foot[0],foot[2]);if(gy!=null&&gy<top-.05&&gy>ground-1)g=gy
  const rise=top-g;if(rise<.1)return
  const n=Math.max(1,Math.round(rise/.18)),r=rise/n,run=n*.28
  const X=o.X,rs=rail&&sty(C.TRIM,rail.col??rail)
  if(o.room!=null&&(o0+run>o.room||run>2.5)){
    // a stoop's stair turns against the wall off the landing's side; a
    // porch's runs along the porch front from a landing at the steps
    const dir=o.wlen&&c>o.wlen/2?-1:1,lw=o.lw
    const q=Math.min(w,Math.max(.8,o.room-o0)),v0=lw?Math.max(0,o0-1.1):o0,v1=lw?o0:o0+q,hw=lw?lw/2:w/2
    if(!lw)box(M,F,c-w/2,c+w/2,o0,o0+q,g-.2,top,S,'flrt')
    for(let i=0;i<n;i++){const y=top-r*(i+1),a=c+dir*(hw+.28*i),b=a+dir*.28;box(M,F,Math.min(a,b),Math.max(a,b),v0,v1,g-.2,y,S,'flrt')}
    if(X&&rs&&rise>.5){const a=c+dir*hw,b=a+dir*run
      for(const [u,y] of [[c-dir*hw,top],[a,top],[b,g]])beam(X,at(F,u,v1-.05,y),at(F,u,v1-.05,y+.9),.05,rs)
      beam(X,at(F,a,v1-.05,top+.9),at(F,b,v1-.05,g+.9),.06,rs,.05)
      beam(X,at(F,c-dir*hw,v1-.05,top+.9),at(F,a,v1-.05,top+.9),.06,rs,.05)}
    return
  }
  scale.push({F,c,w,o0,n,r,top}) // where the pumpkins stand
  if(X&&n>1){const legno=S.code===L.LUMBER,Z=strati(M,X,F,c,o0+run/2),seed=Math.floor(hash(c*3.1+F.ox,71)*200)
    if(!legno)box(M,F,c-w/2,c+w/2,o0,o0+.28*(n-1)-.01,g-1.2,g-.02,S,'flr')
    fa.gradini(Z,mano(),F,c,o0+.004,top-n*r,{w,n,alz:r,ped:.28,tipo:legno?'legno':S.code===L.CONCRETE?'cemento':'pietra',...(legno&&S.paint?{col:S.col}:{}),alzata:rail?.col??undefined,mat:legno?undefined:S,seed})
    if(rs&&rise>.45)for(const s of [-1,1]){const p=at(F,c+s*(w/2-.06),0,0),G=frame(p[0],p[2],F.nx,F.nz,F.tx,F.tz),l=run-.2;fa.ringhiera(strati(M,X,F,c,o0+run/2,1),mano(),G,o0+.06+l/2,0,top,{l,dy:-(rise-r*.6),montanti:'ab',tipo:legno?'quadri':'ferro',col:rs.col,seed})}
    return}
  for(let i=0;i<n;i++){const y=top-r*(i+1),oo=o0+.28*i;box(M,F,c-w/2,c+w/2,oo,oo+.28,g-1.2,y,S,'flrt')}
  if(X&&rs&&rise>.45)for(const s of [-1,1]){const u=c+s*(w/2-.04)
    beam(X,at(F,u,o0+.05,top),at(F,u,o0+.05,top+.9),.06,rs);beam(X,at(F,u,o0+run-.1,g),at(F,u,o0+run-.1,g+.9),.06,rs)
    beam(X,at(F,u,o0+.05,top+.9),at(F,u,o0+run-.1,g+.9),.06,rs,.05)}
}
// clay flue liners standing out of a chimney crown
function flues(X,F,y,h){
  if(!X)return
  const clay=sty(C.TRIM,[.42,.2,.11]),n=h<.6?1:2
  for(let k=0;k<n;k++){const v=n>1?(k?.15:-.15):0;box(X,F,-.1,.1,v-.1,v+.1,y,y+.28+.1*h,clay,'fblrt')}
}
function steeple(M,R,o){
  const e=R.front===1?1:R.front===3?-1:1
  const P=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v]
  const s=Math.min(2.2,R.hv*.55),c=P(e*(R.hu-s*.6),0),F=frame(c[0],c[1],R.tx,R.tz,R.nx,R.nz)
  const ridge=R.top+R.hv*(R.pitch??1),W=o.wall,tower=ridge+2.2
  box(M,F,-s,s,-s,s,o.base,tower,W,'fblr')
  // belfry with louvres
  const b=s*.8,by=tower,bt=tower+3
  const F2=frame(c[0],c[1],R.tx,R.tz,R.nx,R.nz)
  box(M,F2,-b,b,-b,b,by,bt,sty(C.TRIM,o.trim),'fblr')
  for(const [fx,fz,nx,nz] of [[R.tx,R.tz,R.nx,R.nz],[R.nx,R.nz,-R.tx,-R.tz],[-R.tx,-R.tz,-R.nx,-R.nz],[-R.nx,-R.nz,R.tx,R.tz]]){
    const Fs=frame(c[0]-fx*b*.6+nx*(b+.005),c[1]-fz*b*.6+nz*(b+.005),fx,fz,nx,nz)
    M.face([at(Fs,0,0,by+.5),at(Fs,b*1.2,0,by+.5),at(Fs,b*1.2,0,bt-.4),at(Fs,0,0,bt-.4)],[0,0,b*1.2,0,b*1.2,bt-by-.9,0,bt-by-.9],sty(C.SHUTTER,[.12,.12,.11]),[nx,0,nz],b*12,(bt-by-.9)*10)
  }
  box(M,F2,-b-.15,b+.15,-b-.15,b+.15,bt,bt+.25,sty(C.TRIM,o.trim),'fblrtd')
  // spire
  const sh=s*4.2,top=bt+.25+sh,k=[[-b,-b],[b,-b],[b,b],[-b,b]].map(([u,v])=>{const q=at(F2,u,v,bt+.25);return q})
  for(let i=0;i<4;i++){const a=k[i],bb=k[(i+1)%4];M.face([a,bb,[c[0],top,c[1]]],[0,0,2*b,0,b,sh],{...o.roof,g:-1e4,e:1e4},[(a[0]+bb[0])/2-c[0],.3,(a[2]+bb[2])/2-c[1]])}
}
function signBoard(ctx,M,R,f,C_){
  let text=f.name.replace(/\s*\(\d+\)/,'')
  for(const [re,g] of BRAND)if(re.test(text))text=g
  // (a long name loses whole words, and no "and" or "of" stays behind)
  while(text.length>34&&/\s/.test(text))text=text.replace(/\s+\S+$/,'')
  text=text.replace(/\s+(&|and|of|the|at|-|·)$/i,'')
  const walls=partWalls(R),w=walls[R.front];if(!w)return
  const I=R.insegna,h=I?I.h:.62,len=I?Math.min(I.w,Math.max(1.7,text.length*h*.5)):Math.min(w.len-1,Math.max(2.5,text.length*.26))
  // on a false front the board hangs in the middle of it, a hand proud of the wall
  const fr=R.frontone,c=I?I.c:w.len/2
  let oo=I?I.o:fr?.16:0,y=I?I.y:fr?fr[0]+Math.max(.12,(fr[1]-fr[0]-h)*.42):C_.floor+(f.kind==='fire_station'?4.5:3.05)
  // behind an eave nobody could read it: there it stands on the edge of the roof, on two struts
  if(!I&&!fr&&R.gronda&&y+h>R.gronda-.4&&y<R.gronda+.3){y=R.gronda+.24;oo=.14;for(const s of [-1,1])for(const [a,b] of [[y-.3,y+h-.08]])box(M,w.F,c+s*(len/2-.3)-.03,c+s*(len/2-.3)+.03,.06,.13,a,b,sty(C.DARK,[.05,.05,.05]),'flrb'),beam(M,at(w.F,c+s*(len/2-.3),.08,b-.1),at(w.F,c+s*(len/2-.3),-.62,y+.12),.04,sty(C.DARK,[.05,.05,.05]))}
  // under a cornice at that height it would lose its upper half: it goes up on the parapet
  if(!I&&!fr&&R.cornicione&&y<R.cornicione+.05&&y+h>R.cornicione-.5)y=R.cornicione+.14
  const row=ctx.signs.length;if(row>=32)return
  const scura=I?.bg&&I.bg[0]+I.bg[1]+I.bg[2]<.75,bg=scura?I.bg:pick([[.05,.12,.07],[.25,.05,.04],[.04,.05,.09],[.74,.72,.66],[.08,.06,.05]],hash(row,4)),ink=bg[0]>.5?'#1a1a1a':'#e9dfc4'
  ctx.signs.push([text.toUpperCase(),ink,len/h])
  const F=w.F
  // (a moulding all round with the board sunk 2 cm into it: nothing lies plane on plane)
  {const S=sty(C.TRIM,C_.trim),a=c-len/2,b=c+len/2;for(const [u0,u1,y0,y1,k] of [[a-.05,b+.05,y+h,y+h+.05,'flrtd'],[a-.05,b+.05,y-.05,y,'flrtd'],[a-.05,a,y,y+h,'flr'],[b,b+.05,y,y+h,'flr']])box(M,F,u0,u1,oo,oo+.065,y0,y1,S,k);if(I?.dietro)M.face([at(F,a,oo,y),at(F,b,oo,y),at(F,b,oo,y+h),at(F,a,oo,y+h)],[0,0,len,0,len,h,0,h],S,[-F.nx,0,-F.nz])}
  M.face([at(F,c-len/2,oo+.045,y),at(F,c+len/2,oo+.045,y),at(F,c+len/2,oo+.045,y+h),at(F,c-len/2,oo+.045,y+h)],[1,0,0,0,0,1,1,1],sty(C.SIGN,bg),[F.nx,0,F.nz],31-row,0)
  const X=C_.X;if(!X)return
  // an OPEN sign glowing in a shop window
  const sh=R.shopHoles?.[0]
  if(sh&&!sh.tubi&&hash(row,7)<.8){ // (tubi: src/real-negozi.js has the sign drawn by the window itself)
    let r2=ctx.signs.findIndex(s=>s[0]==='OPEN')
    if(r2<0&&ctx.signs.length<32){r2=ctx.signs.length;ctx.signs.push(['OPEN',hash(row,8)<.7?'#ff4a32':'#4ad8ff',.62/.24,'700 46px "Arial Rounded MT Bold", Arial, sans-serif'])}
    if(r2>=0){const cu=(sh.u0+sh.u1)/2,dd=-(sh.depth??.22)+.03,y0=sh.v0+1.1
      X.face([at(F,cu-.31,dd,y0),at(F,cu+.31,dd,y0),at(F,cu+.31,dd,y0+.24),at(F,cu-.31,dd,y0+.24)],[1,0,0,0,0,1,1,1],sty(C.NEON,[1,1,1]),[F.nx,0,F.nz],31-r2,0)}
  }
  // a hanging blade sign on an iron bracket by the door, on shops
  // (not in an awning, and at the end where no neighbour stands forward of the wall)
  const chiuso=u=>[.5,1.2].some(o=>[-1.4,-.7,.7,1.4].some(k=>{const q=at(F,u+k,o,0);return dentro(q[0],q[2])}))
  let u=sh?Math.max(.4,sh.u0-.35):w.len*.15;if(chiuso(u))u=w.len-.4
  if(sh&&f.kind!=='fire_station'&&hash(row,9)<.6&&ctx.signs.length<32&&!R.tenda&&!chiuso(u)){
    const word=text.toUpperCase().split(/\s+/).filter(x=>x.length>2&&!/^(THE|AND)$/.test(x))[0]||text.toUpperCase().slice(0,10)
    const br=ctx.signs.length,bg2=pick([[.05,.12,.07],[.25,.05,.04],[.04,.05,.09],[.74,.72,.66]],hash(row,10)),ink2=bg2[0]>.5?'#1a1a1a':'#eadfc2'
    const bw=Math.max(.7,Math.min(1.1,word.length*.11)),bh=.5
    ctx.signs.push([word,ink2,bw/bh])
    const y1=C_.floor+2.75,iron=sty(C.DARK,[.04,.04,.04])
    box(X,F,u-.03,u+.03,0,bw+.25,y1,y1+.05,iron,'fblrtd')
    box(X,F,u-.05,u+.05,0,.03,y1-.35,y1+.1,iron,'fblr')
    beam(X,at(F,u,.02,y1-.3),at(F,u,bw*.6,y1),.025,iron)
    const o0=.2,o1=.2+bw
    box(X,F,u-.03,u+.03,o0-.03,o1+.03,y1-bh-.1,y1-.08,sty(C.TRIM,C_.trim),'td')
    for(const s of [-1,1])X.face([at(F,u+s*.032,s>0?o1:o0,y1-bh-.08),at(F,u+s*.032,s>0?o0:o1,y1-bh-.08),at(F,u+s*.032,s>0?o0:o1,y1-.1),at(F,u+s*.032,s>0?o1:o0,y1-.1)],[1,0,0,0,0,1,1,1],sty(C.SIGN,bg2),[F.tx*s,0,F.tz*s],31-br,0)
    for(const o_ of [o0+.05,o1-.05])box(X,F,u-.008,u+.008,o_-.008,o_+.008,y1-.1,y1,iron,'fblr')
  }
}

// ---- open structures: fuel canopies, porches mapped on their own, pavilions
function openRoof(M,R,o){
  const {type,floor,C_,H,f}=o,far=C_.far
  const P=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v],F=frame(R.x,R.z,R.tx,R.tz,R.nx,R.nz)
  if(type==='canopy'&&/^roof$/.test(f.kind)){
    // a flat fuel canopy: white fascia with a coloured band, square columns
    const h=floor+4.7,white=sty(C.TRIM,[.78,.78,.76]),band=sty(C.TRIM,pick([[.32,.05,.04],[.05,.12,.3],[.06,.2,.1]],H(130)))
    box(M,F,-R.hu,R.hu,-R.hv,R.hv,h,h+.9,white,far?'fblrt':'fblr')
    if(!far){
      box(M,F,-R.hu-.01,R.hu+.01,-R.hv-.01,R.hv+.01,h+.55,h+.75,band,'fblr')
      M.face([at(F,-R.hu,-R.hv,h+.85),at(F,R.hu,-R.hv,h+.85),at(F,R.hu,R.hv,h+.85),at(F,-R.hu,R.hv,h+.85)],[0,0,1,0,1,1,0,1],sty(C.ROOFING,[.3,.3,.3]),[0,1,0])
      M.face([at(F,-R.hu,-R.hv,h),at(F,R.hu,-R.hv,h),at(F,R.hu,R.hv,h),at(F,-R.hu,R.hv,h)],[0,0,1,0,1,1,0,1],white,[0,-1,0])
      const nu=Math.max(1,Math.round(R.hu*2/7)),nv=R.hv>4?2:1
      for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
        const u=-R.hu+2*R.hu*(i+.5)/nu,v=nv>1?(j?1:-1)*R.hv*.45:0
        box(M,F,u-.22,u+.22,v-.22,v+.22,floor-.1,h,white,'fblr')
        box(M,F,u-.6,u+.6,v-1.1,v+1.1,floor-.1,floor+.18,sty(L.CONCRETE,[1,1,1]),'fblrt')
        // the pump on its island
        box(M,F,u-.35,u+.35,v-.28,v+.28,floor+.18,floor+1.85,sty(C.TRIM,[.75,.74,.72]),'fblrt')
        box(M,F,u-.36,u+.36,v-.29,v+.29,floor+1.3,floor+1.75,band,'fblr')
        for(const s of [-1,1])for(let k=0;k<2;k++){const lu=u-R.hu*.25+R.hu*.5*k;M.face([at(F,lu-.5,s*R.hv*.3-.5,h-.01),at(F,lu+.5,s*R.hv*.3-.5,h-.01),at(F,lu+.5,s*R.hv*.3+.5,h-.01),at(F,lu-.5,s*R.hv*.3+.5,h-.01)],[0,0,1,0,1,1,0,1],sty(C.LAMP,[1,1,1]),[0,-1,0])}
      }
    }else{
      const nu=Math.max(1,Math.round(R.hu*2/7))
      for(let i=0;i<nu;i++){const u=-R.hu+2*R.hu*(i+.5)/nu;box(M,F,u-.22,u+.22,-.22,.22,floor-.1,h,white,'fblr')}
    }
    return
  }
  // pavilion / veranda / shelter: posts round the edge under a low gable
  const top=floor+(type==='canopy'?2.6:2.9),post=sty(C.TRIM,type==='canopy'?C_.trim:[.35,.25,.16])
  const nu=Math.max(1,Math.round(R.hu*2/3)),nv=Math.max(1,Math.round(R.hv*2/3))
  for(let i=0;i<=nu;i++)for(const v of [-R.hv+.12,R.hv-.12]){const u=-R.hu+.12+(2*R.hu-.24)*i/nu;box(M,F,u-.08,u+.08,v-.08,v+.08,floor-.2,top,post,'fblr')}
  for(let j=1;j<nv;j++)for(const u of [-R.hu+.12,R.hu-.12]){const v=-R.hv+.12+(2*R.hv-.24)*j/nv;box(M,F,u-.08,u+.08,v-.08,v+.08,floor-.2,top,post,'fblr')}
  box(M,F,-R.hu,R.hu,-R.hv,R.hv,floor-.25,floor,sty(L.LUMBER,[.8,.76,.7]),'fblrt')
  if(R.hu<=2.2&&R.hv<=2.2){hipRoof(M,R,top,.7,{...C_,trim:post.col});return}
  const ridge=gableRoof(M,R,top,.5,{...C_,gableWall:sty(C.TRIM,post.col),trim:post.col},{gutter:false,eave:.3})
  if(far)return
  // from below: boards under both slopes, the inside of the gables, ties across
  const sotto=sty(L.LUMBER,[.62,.52,.4],{seed:4}),q=(u,v,y)=>{const p=P(u,v);return [p[0],y,p[1]]},sl=Math.hypot(R.hv,ridge-top)
  for(const s of [-1,1]){
    M.face([q(-R.hu,s*R.hv,top-.03),q(R.hu,s*R.hv,top-.03),q(R.hu,0,ridge-.03),q(-R.hu,0,ridge-.03)],[0,0,2*R.hu,0,2*R.hu,sl,0,sl],sotto,[-R.nx*s*.5,-1,-R.nz*s*.5])
    M.face([q(s*(R.hu-.02),-R.hv,top),q(s*(R.hu-.02),R.hv,top),q(s*(R.hu-.02),0,ridge-.03)],[0,0,2*R.hv,0,R.hv,ridge-top],sotto,[-R.tx*s,0,-R.tz*s])
    M.face([q(-R.hu-.28,s*(R.hv+.28),top-.35),q(R.hu+.28,s*(R.hv+.28),top-.35),q(R.hu+.28,s*(R.hv+.28),top-.15),q(-R.hu-.28,s*(R.hv+.28),top-.15)],[0,0,1,0,1,.2,0,.2],post,[-R.nx*s,0,-R.nz*s])
    box(M,F,-R.hu,R.hu,s*(R.hv-.12)-.07,s*(R.hv-.12)+.07,top-.22,top,post,'fbd')}
  for(let i=0;i<=nu;i++){const u=-R.hu+.12+(2*R.hu-.24)*i/nu;box(M,F,u-.06,u+.06,-R.hv+.12,R.hv-.12,top-.18,top-.02,post,'lrdt')}
}

// ---- polygons that are not rectangles: true outline, hipped or flat
function polyBuilding(M,p,o){
  const {type,floor,base,found,wallS,C_,far,H,storey}=o
  let eave=o.eave
  const round=p.length>=10&&(()=>{const cx=p.reduce((s,q)=>s+q[0],0)/p.length,cz=p.reduce((s,q)=>s+q[1],0)/p.length;const r=p.map(q=>Math.hypot(q[0]-cx,q[1]-cz)),m=r.reduce((a,b)=>a+b)/r.length;return r.every(v=>Math.abs(v-m)<m*.15)})()
  if(type==='quonset'){
    const B=o.B,R=partFrame(B,{a0:-B.hu,a1:B.hu,b0:-B.hv,b1:B.hv}),seg=10,P=(u,v,y)=>[R.x+R.tx*u+R.nx*v,y,R.z+R.tz*u+R.nz*v]
    const S=sty(L.CORR,[1,1,1],{g:floor,e:floor+R.hv})
    for(let i=0;i<seg;i++){const a0=Math.PI*i/seg,a1=Math.PI*(i+1)/seg,v0=-Math.cos(a0)*R.hv,v1=-Math.cos(a1)*R.hv,y0=floor+Math.sin(a0)*R.hv,y1=floor+Math.sin(a1)*R.hv
      M.face([P(-R.hu,v0,y0),P(R.hu,v0,y0),P(R.hu,v1,y1),P(-R.hu,v1,y1)],[-R.hu,R.hv*a0,R.hu,R.hv*a0,R.hu,R.hv*a1,-R.hu,R.hv*a1],S,[R.nx*-Math.cos((a0+a1)/2),Math.sin((a0+a1)/2),R.nz*-Math.cos((a0+a1)/2)])}
    for(const e of [-1,1]){const pts=[];for(let i=0;i<=seg;i++){const a=Math.PI*i/seg;pts.push(P(e*R.hu,-Math.cos(a)*R.hv,floor+Math.sin(a)*R.hv))}
      const c=P(e*R.hu,0,floor)
      const q=i=>{const a=Math.PI*i/seg;return [-Math.cos(a)*R.hv,Math.sin(a)*R.hv]} // (the sheets of the end wall at their true size)
      for(let i=0;i<seg;i++)M.face([c,pts[i],pts[i+1]],[0,0,...q(i),...q(i+1)],sty(L.CORR,[.8,.8,.8]),[R.tx*e,0,R.tz*e])
      // sliding doors under their rail in the middle of the end, a vent above
      if(!far&&R.hv>2.6){const F=frame(c[0],c[2],R.nx,R.nz,R.tx*e,R.tz*e),h=Math.min(3,R.hv*.62),w=Math.min(1.7,R.hv*.42),D=sty(L.CORR,[.52,.56,.55],{paint:1,seed:9}),t=sty(C.TRIM,[.34,.35,.35])
        for(const s of [-1,1])box(M,F,s<0?-w:.02,s<0?-.02:w,0,.07,floor,floor+h,D,'flrt');box(M,F,-w-.7,w+.7,.02,.13,floor+h,floor+h+.12,t,'flrtd');box(M,F,-.35,.35,0,.06,floor+h+.45,floor+h+.95,t,'flrtd')}}
    return
  }
  if(round&&type!=='house')eave=floor+Math.max(storey,o.levels*3)
  const ring=p
  let uo=0
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue
    const F=edgeFrame(a,b,ring)
    box(M,F,-.02,len+.02,-.04,.02,base,floor,found,'f')
    const holes=[]
    if(len>2.2)for(let k=0;k<Math.max(1,Math.floor(o.levels));k++)holes.push(...windowRow(0,len,floor+k*storey,{w:.82,h:1.45,sill:.85,pitch:2.8,style:C_.winStyle,skip:.2},H(100+i)*9+k))
    wall(M,F,0,len,floor,eave,wallS,holes,C_,uo)
    uo+=len
  }
  const A=Math.abs(area(ring))
  if(round||type==='big'||A>260||type==='shop'||type==='civic'){flatRoof(M,ring,eave,C_,{parapet:round?1:.7});return}
  // hipped: eave ring pushed out, ridge ring drawn in
  const cx=ring.reduce((s,q)=>s+q[0],0)/ring.length,cz=ring.reduce((s,q)=>s+q[1],0)/ring.length
  const rise=Math.min(4.5,Math.sqrt(A)*.28),out=ring.map(q=>{const dx=q[0]-cx,dz=q[1]-cz,l=Math.hypot(dx,dz)||1;return [q[0]+dx/l*.45,q[1]+dz/l*.45]}),inn=ring.map(q=>[cx+(q[0]-cx)*.35,cz+(q[1]-cz)*.35])
  const RS={...C_.roof,g:-1e4,e:1e4}
  for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length,a=out[i],b=out[j],c=inn[j],d=inn[i]
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue
    const mx=(a[0]+b[0])/2-cx,mz=(a[1]+b[1])/2-cz
    M.face([[a[0],eave-.3,a[1]],[b[0],eave-.3,b[1]],[c[0],eave+rise,c[1]],[d[0],eave+rise,d[1]]],[0,0,len,0,len,rise+1,0,rise+1],RS,[mx,2,mz])
    {const p=ring[i],q=ring[j],T_=sty(C.TRIM,C_.trim);M.face([[a[0],eave-.48,a[1]],[b[0],eave-.48,b[1]],[b[0],eave-.3,b[1]],[a[0],eave-.3,a[1]]],[0,0,len,0,len,.18,0,.18],T_,[mx,0,mz]);if(!far)M.face([[a[0],eave-.48,a[1]],[b[0],eave-.48,b[1]],[q[0],eave-.48,q[1]],[p[0],eave-.48,p[1]]],[0,0,len,0,len,.45,0,.45],T_,[0,-1,0])}
  }
  const tri=T.ShapeUtils.triangulateShape(inn.map(q=>new T.Vector2(q[0],q[1])),[])
  for(const t of tri)M.face(t.map(i=>[inn[i][0],eave+rise,inn[i][1]]),t.flatMap(i=>[inn[i][0],inn[i][1]]),RS,[0,1,0])
}

// ---- yards: drive to the street, mailbox, woodpile
// the front walk: flagstones, brick or concrete from the steps to the street
// in the village, round to the drive elsewhere
function vialetto(ctx,R,st,H,drive,town){
  const P=R.porch||R.stoop;if(!P||!ctx.G)return
  // it starts at the foot of the flight that was built there (ottobre.js keeps
  // the list), or at the porch's edge where there is no step, and runs on to
  // the back of the kerb, under the village walk where there is one
  const F=P.F,q0=at(F,P.c,R.porch?P.dep:0,0);let V=null,vm=6
  for(const v of scale){const q=at(v.F,v.c,v.o0,0),e=Math.hypot(q[0]-q0[0],q[2]-q0[2]);if(e<vm&&v.F.nx*F.nx+v.F.nz*F.nz>-.3){vm=e;V=v}}
  const q1=V&&at(V.F,V.c,V.o0+V.n*.28,0),c=V?(q1[0]-F.ox)*F.tx+(q1[2]-F.oz)*F.tz:P.c,o0=V?(q1[0]-F.ox)*F.nx+(q1[2]-F.oz)*F.nz-.03:(R.porch?P.dep:1.2)+.05
  const dn=st.route?avanti(F,c-.5,c+.5,.3,24):Math.min((st.x-F.ox)*F.nx+(st.z-F.oz)*F.nz-2.9,avanti(F,c-.55,c+.55,.5,24))
  const S=H(126)<.75?sty(L.CONCRETE,H(126)<.5?[.62,.69,.76].map(v=>v*(.85+.25*H(127))):[.95,.94,.9],{k:1.2}):sty(C.COTTO,[.215,.075,.046].map(v=>v*(.85+.3*H(127)))),pts=[[c,o0]]
  if(dn>o0+.8&&dn<16&&(town||!drive))for(let v=o0+1.4;v<dn+1.3;v+=1.4)pts.push([c,Math.min(v,dn)])
  else if(drive){const ud=(drive[0]-F.ox)*F.tx+(drive[1]-F.oz)*F.tz,e=ud>c?ud-1.5:ud+1.5,n=Math.ceil(Math.abs(e-c)/1.4),v=Math.min(o0+.7,dn-.6);if(Math.abs(e-c)>14||v<o0)return;pts.push([c,v]);for(let i=1;i<=n;i++)pts.push([c+(e-c)*i/n,v])}
  if(pts.length<2||pts.some(([u,v])=>{const q=at(F,u,v,0);return bordo(q[0],q[2])<.2}))return
  const hw=.52,ys=pts.map(([u,v])=>{const q=at(F,u,v,0);return groundAt(q[0],q[2])});if(ys.some(y=>y==null))return
  R.vialetto=pts.map(([u,v])=>at(F,u,v,0))
  if(st.route&&pts[pts.length-1][0]===c)for(let k=0;k<8;k++){const q=at(F,c,dn-.5*k,0);passi.push([q[0],q[2]])}
  let l=0,ultimo=null
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],du=b[0]-a[0],dv=b[1]-a[1],m=Math.hypot(du,dv);if(m<.05)continue
    const x=du/m,z=dv/m,e=i<pts.length-1?hw*.0:0,s=Math.abs(du)>.01&&i===2?hw:0,q=(p,k,w,y)=>at(F,p[0]+x*k-z*w,p[1]+z*k+x*w,y+.055)
    const Q=[q(a,-s,-hw,ys[i-1]),q(a,-s,hw,ys[i-1]),q(b,e,hw,ys[i]),q(b,e,-hw,ys[i])];posa(Q.map(p=>[p[0],p[2]]))
    ctx.G.face(Q,[0,l,2*hw,l,2*hw,l+m,0,l+m],S,[0,1,0]);l+=m;ultimo=Q}
  if(ultimo&&!st.route&&pts[pts.length-1][0]===c)capo({G:ctx.G,S,a:ultimo[3],b:ultimo[2],l,dir:[F.nx,F.nz]})
}
function yard(ctx,R,o){
  const {st,H,g,region,town}=o
  if(!st||st.dist>70)return
  const G=ctx.G
  // the drive: from the house side to the street, gravel in the
  // mountains, asphalt in Cornwall
  const walls=partWalls(R),w=walls[R.front]
  if(!w)return
  const side=H(110)<.5?-1:1
  // to the garage doors where the house has a garage, else past its side
  const [sx,sz]=R.garage||[R.x+side*R.tx*(R.hu+1.8),R.z+side*R.tz*(R.hu+1.8)]
  const cut=st.route?PAVE+.2:2.9,dl=Math.hypot(st.x-sx,st.z-sz)||1,ex=st.x-(st.x-sx)/dl*cut,ez=st.z-(st.z-sz)/dl*cut,len=Math.hypot(ex-sx,ez-sz)
  const hasDrive=!town||H(111)<.6
  let D=null,s0=[sx,sz]
  if(hasDrive&&len>4&&len<70&&!ctx.near(sx,sz,ex,ez)){
    const gravel=region==='adirondack'||real?.id==='ny23a'&&H(112)<.6||region==='village'&&H(112)<.35
    // blacktop fresh or grey with age; crusher run, bank-run tan, red Catskill shale
    const tinta=gravel?(real?.id==='ny23a'&&H(118)<.4?[.6,.47,.45]:H(118)<.7?[.62,.62,.62]:[.7,.61,.5]):[0,0,0].fill(.42+.34*H(118))
    const S=sty(gravel?C.GRAVEL:C.TAR,tinta,{paint:1}),o={route:st.route,S,cell:()=>G,seed:sx+sz,urta:(x,z)=>dentro(x,z)||sulViale(x,z,-.2),sfrangia:gravel?.3:.12}
    // out of the garage, else past the side of the house that has the room
    for(const c of R.garage?[R.garage]:[s0,[R.x-side*R.tx*(R.hu+1.8),R.z-side*R.tz*(R.hu+1.8)]])for(const hw of [1.5,1.25])if(!D&&(c===s0||!ctx.near(c[0],c[1]))){D=viale(c,[w.F.nx,w.F.nz],{...o,hw});if(D)s0=c}
    if(D){
      const q=D.linea;ctx.drives.push([q[0][0],q[0][2],...D.fine]);D.bidoni=H(301)<.5?-1:1
      for(let i=0;i<q.length-1;i+=2){const a=q[i],b=i+2<q.length-1?q[i+2]:[D.fine[0],0,D.fine[1]];solco([a[0],a[2],b[0],b[2]])}
      // the mailbox beside its mouth, clear of the plough; the bins go to the other side
      if(st.route&&!ctx.far){const D_=D,d=D.d-D.bidoni*2.5;poi(()=>{const p=primo(d,-D_.bidoni*.7,D_.side*accosto(d,D_.side,.25),.6),y=p&&groundAt(p.x,p.z);if(y==null)return;buche.push(D_.side*d);buche.posti.push([d,D_.side,p.x,p.z,y,...D_.dir])})} // (arredo.js puts it up: there are the prints for the numbers)
      if(ctx.cars&&H(114)<.55&&q.length>4){
        const i=Math.min(q.length-3,Math.max(1,Math.round((q.length-1)*(.18+.3*H(115))))),a=q[i-1],b=q[i+1]
        ctx.cars.push({x:q[i][0],y:q[i][1]-.005,z:q[i][2],yaw:Math.atan2(b[0]-a[0],-(b[2]-a[2]))+(H(116)<.5?Math.PI:0),seed:H(117)})
      }
    }
  }
  if(R.own)vialetto(ctx,R,st,H,hasDrive?s0:null,town)
  camminata=R.vialetto||null
  yardProps(kit(),ctx.M,R,{H,region,town,st,drive:hasDrive?s0:null,viale:D,occ:ctx.occ,top:R.top,X:ctx.X,route:real?.id,type:o.type})
  camminata=null
  // woodpile against the back or side wall, rural houses
  if((region!=='suburb')&&!town&&H(118)<.55){
    const back=walls[(R.front+2)%4]
    const F=back.F,u=back.len*(.2+.5*H(119)),q=at(F,u,1.4,0),y=groundAt(q[0],q[2])
    if(y!=null){
      const L_=1.8+1.4*H(120),F2=frame(q[0],q[2],F.tx,F.tz,F.nx,F.nz)
      box(ctx.M,F2,-L_/2,L_/2,-.4,.4,basso(F2,-L_/2,L_/2,-.4,.4,y)-.1,y+1.05,sty(C.LOGS,[1,1,1]),'fblrt')
      // the tarp over it, weighed down and hanging a little at the ends
      if(R.own&&H(121)<.55){const t=sty(C.TRIM,pick([[.03,.12,.34],[.05,.15,.08],[.2,.15,.1],[.03,.12,.34]],H(122)));box(ctx.M,F2,-L_/2-.05,L_/2+.05,-.47,.47,y+1.05,y+1.09,t,'fblrt');for(const s of [-1,1])ctx.M.face([at(F2,-L_/2-.05,s*.47,y+1.08),at(F2,L_/2+.05,s*.47,y+1.08),at(F2,L_/2*.9,s*.5,y+.62+.2*H(123)),at(F2,-L_/2*.8,s*.5,y+.7)],[0,0,2,0,2,.5,0,.5],t,[F2.nx*s,0,F2.nz*s])}
    }
  }
}

// ---- side roads, pads, poles
function ribbon(cell,s,i){
  const gravel=s.kind==='track'||/gravel|dirt|unpaved|ground|compacted/.test(s.surface||''),h=hash(s.pts[0][0],i)
  via(cell,s,sty(gravel?C.GRAVEL:C.TAR,gravel?[.62,.6,.57]:[0,0,0].fill(.5+.2*h),{paint:1}))
}
function poles(M,line,wires,drops){
  const tallLine=line.kind==='line',h=tallLine?14:10.5,wood=sty(C.TRIM,[.2,.15,.1])
  for(let i=0;i<line.pts.length;i++){
    const [x,y,z]=line.pts[i],a=line.pts[Math.min(line.pts.length-1,i+1)],b=line.pts[Math.max(0,i-1)],ang=Math.atan2(a[2]-b[2],a[0]-b[0])+Math.PI/2
    const F=frame(x,z,Math.cos(ang),Math.sin(ang))
    box(M,F,-.14,.14,-.14,.14,y-.5,y+h,wood,'fblr')
    box(M,F,-(tallLine?2.4:1.1),tallLine?2.4:1.1,-.06,.06,y+h-1.2,y+h-1.06,wood,'fbtd')
    if(!tallLine&&i%3===1){const T2=frame(x+Math.cos(ang+Math.PI/2)*.38,z+Math.sin(ang+Math.PI/2)*.38,Math.cos(ang),Math.sin(ang));box(M,T2,-.25,.25,-.25,.25,y+h-3,y+h-2,sty(C.DARK,[.32,.33,.33]),'fblrtd')}
    drops.push([x,y+h-1.4,z])
    if(i){const [px,py,pz]=line.pts[i-1]
      for(const off of tallLine?[-2,0,2]:[-.9,.9]){
        const c=Math.cos(ang),s=Math.sin(ang)
        for(let k=0;k<8;k++){const t0=k/8,t1=(k+1)/8,sag=t=>-4*1.2*t*(1-t)
          wires.push(px+(x-px)*t0+c*off,py+h-1.1+(y-py)*t0+sag(t0),pz+(z-pz)*t0+s*off,px+(x-px)*t1+c*off,py+h-1.1+(y-py)*t1+sag(t1),pz+(z-pz)*t1+s*off)}
      }}
  }
}

// ---- assembly: cells of 160 m, each a LOD of detail and far meshes
// the LOD measures to the cell centre: 120 m to the nearest building means
// about 120 + 0.7 cell to the centre
// a builder that builds nothing
class Niente extends Mesh{vtx(){return 0}face(){}dolce(){}}
const NIENTE=new Niente()
// The car's reflection probe is a cube of 256 px a side: it takes the far
// shells at any distance, or it would shade every baluster for nothing.
const CELL=120,NEAR_CELL=60
const FAR_BAND=[118,165],NEAR_BAND=[62,95] // metres from the car over which a point changes its level (cambio.js)
// Near parts are built only where a car can get close enough to see them, 15 m off the road included. (Until Dec 23 up to 177 m from the road, for every machine:
// on a phone they end at 62 m from the car.) SEMPLICE: from there on a house has the simple form for both levels.
const VICINI=apparecchio.houses?NEAR_BAND[1]*LARGO+15:-1e3,SEMPLICE=apparecchio.houses?150*Math.min(1,LARGO):-1
// a house of the map in the way of the straight run past the road's ends
const sulTratto=p=>p.some((a,i)=>{const b=p[(i+1)%p.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5)||1
  for(let k=0;k<n;k++){const q=presso(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n);if((q.d<1||q.d>real.length-1)&&q.dist<PAVE+1.2)return true}return false})
export const loadRealBuildings=u=>intera(erigiCase(u))
// (in pieces: primo.js)
export function* erigiCase(u){
  if(!real||!(real.footprints?.length||real.stubs?.length))return null
  const root=new T.Group();root.name='Real buildings'
  ricorda={x:new Float64Array(8192).fill(NaN),z:new Float64Array(8192),y:new Array(8192)}
  const signs=[]
  const cells=new Map()
  const cellOf=(x,z)=>{const i=Math.floor(x/CELL),j=Math.floor(z/CELL),key=i+','+j
    if(!cells.has(key)){const ox=(i+.5)*CELL,oz=(j+.5)*CELL;cells.set(key,{ox,oz,D:new Mesh(ox,oz,true),F:new Mesh(ox,oz),G:new Mesh(ox,oz)})}
    return cells.get(key)}
  // near detail (sashes, rafter tails, icicles, yard things) in 60 m cells
  const nears=new Map()
  const nearOf=(x,z)=>{const i=Math.floor(x/NEAR_CELL),j=Math.floor(z/NEAR_CELL),key=i+','+j
    if(!nears.has(key)){const ox=(i+.5)*NEAR_CELL,oz=(j+.5)*NEAR_CELL;const X=new Mesh(ox,oz);X.siepi=new Siepi(ox,oz);nears.set(key,{ox,oz,X})}
    return nears.get(key)}
  // shrubs: fewer and larger sprays in the yards away from the road, only the
  // core where single leaves can never show. (r: how far the thing reaches from its middle)
  const vicino=(x,z,d,r=0)=>{if(d-r>VICINI)return NIENTE;const X=nearOf(x,z).X;X.siepi.k=d<45?1:d<95?.55:0;X.Y=d>46?null:minuta(x,z);return X}
  const drives=[]
  catasto.length=0;fari.length=0;solchi.clear()
  const stubNear=[]
  for(const s of real.stubs||[])for(const q of s.pts)stubNear.push(q[0],q[2])
  // a drive is skipped where a mapped service road already serves the house
  const near=(sx,sz)=>{for(let i=0;i<stubNear.length;i+=2)if((stubNear[i]-sx)**2+(stubNear[i+1]-sz)**2<64)return true;return false}
  const cars=[],fronts=[]
  const fps=real.footprints||[]
  // footprint occupancy (centre + radius in 40 m buckets) for yard sheds and trees
  const occIdx=new Map()
  for(const f of fps){let cx=0,cz=0;for(const q of f.p){cx+=q[0];cz+=q[1]}cx/=f.p.length;cz/=f.p.length;let r=0;for(const q of f.p)r=Math.max(r,Math.hypot(q[0]-cx,q[1]-cz))
    const k=Math.floor(cx/40)*65536+Math.floor(cz/40);if(!occIdx.has(k))occIdx.set(k,[]);occIdx.get(k).push(cx,cz,r)}
  const occ=(x,z,pad)=>{const i=Math.floor(x/40),j=Math.floor(z/40);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=occIdx.get((i+a)*65536+j+b);if(l)for(let k=0;k<l.length;k+=3)if(Math.hypot(x-l[k],z-l[k+1])<l[k+2]+pad)return true}return false}
  for(let k=0;k<fps.length;k++){
    const f=fps[k],cx=f.p.reduce((s,q)=>s+q[0],0)/f.p.length,cz=f.p.reduce((s,q)=>s+q[1],0)/f.p.length
    const c=cellOf(cx,cz),dd=nearestD(cx,cz)
    yield
    f.d=dd.d
    if(!f.luogo&&(dd.d<20||dd.d>real.length-20)&&sulTratto(f.p))continue
    // places with a look of their own are drawn by real-luoghi.js; it says
    // where the village walk and the forecourt meet the front
    if(f.luogo){const q=f.luogo.fronte?.(kit(),f);if(q)fronts.push(q);continue}
    const seed=hash(cx*.0131+cz*.0071,k%7)*1000
    const base={signs,drives,near,yard:true,cars,G:c.G,occ,fronts};cantiere.f=f
    // Never nearer than that: its cell shows it from the road as it shows the
    // near edge of any far one, in the simple form. Both meshes get that.
    if(dd.dist>SEMPLICE&&!f.name&&CASE.test('house'))building({...base,M:c.D,X:null,far:true,sola:true,yard:false,signs:[],cars:null,G:new Mesh()},f,seed,1)
    else building({...base,M:c.D,X:vicino(cx,cz,dd.dist,4+Math.max(...f.p.map(q=>Math.hypot(q[0]-cx,q[1]-cz)))),far:false},f,seed,0)
    building({...base,M:c.F,X:null,far:true,yard:false,signs:[],cars:null,G:new Mesh()},f,seed,1)
  }
  yield
  // the fences last, they stop at every drive, the neighbours' too; and what
  // is put out for the road, behind the village walk where there is one
  cantiere.cortile=true;recinti(kit(),fronts);cantiere.cortile=false;cantiere.f=null
  if(real.id==='whiteface'&&summitState.front){
    // the stairway runs from the castle's back to the round summit house
    const cen=f=>[f.p.reduce((s,q)=>s+q[0],0)/f.p.length,f.p.reduce((s,q)=>s+q[1],0)/f.p.length]
    const castle=fps.find(f=>/castle/i.test(f.name||'')),house=fps.filter(f=>!f.name&&f.g0>780&&!/veranda/.test(f.kind||'')).sort((a,b)=>b.p.length-a.p.length)[0]
    if(castle&&house){
      const t=cen(house),c=cen(castle)
      const far=castle.p.reduce((b,q)=>((q[0]-c[0])*(t[0]-c[0])+(q[1]-c[1])*(t[1]-c[1]))>((b[0]-c[0])*(t[0]-c[0])+(b[1]-c[1])*(t[1]-c[1]))?q:b,castle.p[0])
      const dl=Math.hypot(t[0]-far[0],t[1]-far[1])
      const r=house.p.reduce((s,q)=>s+Math.hypot(q[0]-t[0],q[1]-t[1]),0)/house.p.length
      summitState.back=[far[0]+(t[0]-far[0])/dl*1.5,far[1]+(t[1]-far[1])/dl*1.5]
      summitState.top=[t[0]-(t[0]-far[0])/dl*(r+1),t[1]-(t[1]-far[1])/dl*(r+1)]
    }
    summitGrounds(kit(),cellOf,cars)
  }
  yield
  cantiere.cortile=true;yield* villageStreets(kit(),cellOf,fronts,cars,vicino);cantiere.cortile=false
  yield
  for(const [i,s] of (real.stubs||[]).entries()){ribbon((x,z)=>cellOf(x,z).G,s,i);yield}
  stendiVie();yield
  yield* piazzali((x,z)=>cellOf(x,z).G);yield
  // the open lawns come last, when every lane, lot and walk is known
  if(CASE.test('house')){cantiere.cortile=true;giardini(kit(),(x,z)=>cellOf(x,z).D,vicino);cantiere.cortile=false}
  const wires=[],drops=[]
  for(const l of real.poles||[]){const c=cellOf(l.pts[0][0],l.pts[0][2]);poles(c.D,l,wires,drops);poles(c.F,l,[],[])}
  yield
  const atlas=signAtlas(signs)
  yield
  const {material,muri,vetro,ready}=buildingMaterial(u,atlas)
  // Without its uniforms: clone() would copy every texture and warn about the render targets.
  const own=material.uniforms;let ground
  if(lite&&!rich){
    material.uniforms={};ground=material.clone()
    material.uniforms=ground.uniforms=own
    ground.polygonOffset=true;ground.polygonOffsetFactor=-2;ground.polygonOffsetUnits=-4
    ground.name='Real drives and pads'
  }else ground=platzMaterial(own,u) // of the grain of the road (platz.js)
  const meshes=[],gusci=[],piazze=[]
  if(lite&&cells.size){ // (where the shared arrays of the light game count from)
    const X=[...cells.values()].map(c=>c.ox),Z=[...cells.values()].map(c=>c.oz);centro.set(Math.round((Math.min(...X)+Math.max(...X))/2),0,Math.round((Math.min(...Z)+Math.max(...Z))/2))
  }
  for(const [key,c] of cells){
    yield satt()
    let gd=c.D.geometry(),gf=c.F.geometry(),gg=c.G.geometry()
    // The light game draws the far shells of the whole road at once, and its drives (quartiere.js).
    if(lite){
      gd=intero(gd)
      if(gf)gusci.push({g:gf,x:c.ox,z:c.oz,k:2})
      if(gg){calpesta(gg,c.ox,c.oz);piazze.push({g:gg,x:c.ox,z:c.oz})}
      gf=gg=null
    }
    if(gd||gf){
      // T.LOD measures in 3D to its own position: it stands at the height of
      // its buildings (the vertices keep their absolute height), or the
      // villages above the clove never come nearer than their altitude
      const lod=new Passaggio(u),y0=(gd||gf).boundingSphere.center.y;lod.name='Buildings • '+key;lod.position.set(c.ox,y0,c.oz)
      const a=gd?new T.Mesh(gd,muri):new T.Object3D(),b=gf?new T.Mesh(gf,material):new T.Object3D()
      a.name='detail';b.name='far';a.position.y=b.position.y=-y0
      root.add(lod);if(gd)meshes.push(a);if(gf)meshes.push(b)
      for(const [g,m] of [[gd?.finestre,material],[gd?.vetrine,vetro]])if(g){const v=new T.Mesh(g,m);v.name='detail';a.add(v);meshes.push(v)}
      lod.pair(a,b,...FAR_BAND)
    }
    if(gg){calpesta(gg,c.ox,c.oz);const m=new T.Mesh(gg,ground);m.position.set(c.ox,0,c.oz);m.name='Drives and pads • '+key;m.layers.set(7);root.add(m);meshes.push(m)} // flat ground: main camera only, no mirror, probe or shadow
  }
  for(const [key,c] of nears){
    yield satt()
    const gx=c.X.geometry();if(!gx)continue
    const lod=new Passaggio(u),y0=gx.boundingSphere.center.y;lod.name='Building detail • '+key;lod.position.set(c.ox,y0,c.oz)
    const a=new T.Mesh(gx,material);a.name='near';a.position.y=-y0
    root.add(lod);meshes.push(a)
    const v=siepeMesh(c.X.siepi,u);if(v){a.add(v);meshes.push(v)}
    lod.pair(a,null,...NEAR_BAND)
  }
  if(wires.length){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(wires,3))
    const w=new T.LineSegments(g,new T.LineBasicMaterial({color:0x1a1a1a}));w.name='Power lines';root.add(w)
  }
  // glass samples the car's reflection probe, except while drawing into it
  const dummy=new T.WebGLCubeRenderTarget(4).texture,uni=material.uniforms
  const probe=(r,s,c,g,m)=>{const rt=r.getRenderTarget(),want=rt?.isWebGLCubeRenderTarget?dummy:u.probe.value;if(uni.bProbe.value!==want){uni.bProbe.value=want;m.uniformsNeedUpdate=true}}
  if(!lite)for(const m of meshes)if(m.material.uniforms===uni&&m.material!==ground)m.onBeforeRender=probe
  // (light game, once the lots and lanes have been laid level with each other: at the end of real-luoghi.js)
  root.userData.unisci=()=>{
    for(const [name,m,list] of [['Real far shells',material,gusci],['Drives and pads',ground,piazze]])if(list.length){
      const q=new Quartiere(name,u,m,list);if(m===ground)q.layers.set(7);root.add(q);meshes.push(q);list.length=0}
  }
  root.userData.ready=ready;ricorda=null
  root.userData.meshes=meshes
  root.userData.cars=cars
  root.userData.posti=stalli()
  root.userData.material=material
  root.userData.catasto=catasto
  // what the evening needs: porch lamps, the light out of the lit front rooms
  // (src/lumi.js), and smoke over a few chimneys (src/real-fumo.js)
  const stacks=[],share=look()==='adirondack'?.36:look()==='suburb'?.13:.24
  catasto.forEach((c,i)=>{
    for(const p of c.lamps)addLamp({x:p[0],y:p[1],z:p[2],kind:'porch'})
    if(c.dist<80)for(const p of c.panes.map(p=>[p[3]*c.nx+p[4]*c.nz,p]).sort((a,b)=>b[0]-a[0]).slice(0,3))addLamp({x:p[1][0],y:p[1][1],z:p[1][2],kind:'window',dir:[p[1][3],p[1][4]]})
    if(c.stacks.length&&c.type!=='barn'&&hash(c.x*.13+c.z*.07,i%5)<share)stacks.push({p:c.stacks[0],size:.85+.5*hash(i,3),strength:.4+.28*hash(i,4),dist:c.dist})
  })
  // two dozen on a road at most, those nearest to it
  stacks.sort((a,b)=>a.dist-b.dist);stacks.length=Math.min(24,stacks.length)
  for(const p of fari)addLamp({x:p[0],y:p[1],z:p[2],kind:'porch'})
  const smoke=fumo(u,stacks);if(smoke)root.add(smoke)
  return root
}

// Pre-warm (src/warmup.js): link the program and push every cell's buffers
// and the scan arrays to the GPU before the first drive, a few per tick.
export async function warmRealBuildings(root,r,camera){
  if(!root)return
  await root.userData.ready
  root.updateMatrixWorld(true)
  const target=new T.WebGLRenderTarget(4,4),scene=new T.Scene(),back=r.getRenderTarget()
  scene.matrixWorldAutoUpdate=false
  try{
    // (in pieces by the clock, primo.js: with a timer behind every six of them the start stood still for a second, nine tenths of it waiting)
    // (a phone sends only what stands near the start; the rest goes up when it comes into reach, cambio.js)
    const list=root.userData.meshes.filter(m=>{while(m&&!m.presso)m=m.parent;return !m||m.presso()})
    await fette(function*(){
      for(let i=0;i<list.length;i+=6){
        r.setRenderTarget(target)
        for(const m of list.slice(i,i+6)){const p=Object.create(m);p.frustumCulled=false;p.visible=true;p.children=[];scene.children=[p];r.render(scene,camera)}
        r.setRenderTarget(back)
        yield
      }
    }())
  }finally{scene.children=[];r.setRenderTarget(back);target.dispose()}
}
