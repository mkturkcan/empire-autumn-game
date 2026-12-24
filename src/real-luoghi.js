// Real routes: the places a local would look for. Shops, garages, post
// offices, churches, fire houses, motels and lodges stand on their mapped
// footprints (which building is which: luoghi-dati.js); their looks are STYLED
// from general knowledge of New York villages. Street furniture along the
// road comes from arredo.js, the stone parapets from muretti.js.
// Drawn in the houses' own material (real-casa.js) with a second sign atlas,
// merged into 120 m cells: detail, far shells, ground; small things in 60 m
// cells near the camera. One material, a handful of draws per frame.
import * as T from 'three'
import {real,realCover,roadPoint,heading,towns,ranges,apron,PAVE,clamp} from './route.js'
import {Mesh,frame,box,beam,groundAt,nearestD,kit,cantiere,minuta,minuzie} from './real-buildings.js'
import {L,C} from './real-casa.js'
import {aiuola as terriccio,bandiera as pennone_,tavolo as tavolaccio} from './cortile.js'
import {ghiaccio as ghiacciaia,bombole,pompa,cassettaPosta,panchina,manifesto} from './suppellettili.js'
import {apparecchia} from './soglia.js'
import {luoghi,tinte,libero,pali,lampioni,varchi,accanto,davanti} from './luoghi-dati.js'
import {avanti,limite,presso} from './real-viali.js'
import {platzMaterial} from './platz.js'
import {calpesta,basso} from './calpesto.js'
import {arch,adopt} from './real-special.js'
import {arredo} from './arredo.js'
import {banco} from './banco.js'
import {muretti} from './muretti.js'
import {addLamp} from './lumi.js'
import {signAt,suVia} from './sign-sites.js'
import {posa,posato,lastrico} from './lastrico.js'
import {mum,accosto,chair,buche,bidoni,stecche,bandiera as drappo} from './real-yard.js'
import {zucca as zuccona,mais,balla,vaso} from './ottobre.js'
import {fianco,cieco,scivolo,dentro as murato} from './real-fianchi.js'
import {Siepi,siepeMesh} from './real-siepi.js'
import {mostra} from './vetrina.js'
import {css,riga,usura,tavola,spezza,SERIF,SANS,FAT,SLAB} from './sign-bottega.js'
import {nascosto,oscura,recintato} from './cartelli-ny.js'
import {lite,rich,lavish} from './leggero.js'
import {Passaggio,FASCE} from './cambio.js'
import {Quartiere,intero} from './quartiere.js'
import {pareggiando} from './calpesto.js'
import {intera} from './primo.js'
import {satt} from './cantina.js'
export {css,riga,usura,tavola,spezza,SERIF,SANS,FAT,SLAB}

// The open ground in front of a shop or an inn is mown: no saplings and ferns
// between the road and the door. Written into the land cover (10 m cells) like
// the yards in real-buildings.js, before the renderer uploads it.
if(realCover&&real?.footprints)for(const f of luoghi){
  const c=realCover,[d0,d1,l0,l1]=davanti(f),xs=[],zs=[];for(let d=d0-14;;d=Math.min(d1+14,d+10)){for(const l of [l0,l1]){const p=roadPoint(d,l,0);xs.push(p.x);zs.push(p.z)}if(d>=d1+14)break}
  for(let j=Math.floor((Math.min(...zs)-5-c.z0)/c.step);j<=Math.floor((Math.max(...zs)+5-c.z0)/c.step);j++)for(let i=Math.floor((Math.min(...xs)-5-c.x0)/c.step);i<=Math.floor((Math.max(...xs)+5-c.x0)/c.step);i++){
    if(i<0||j<0||i>=c.w||j>=c.h)continue
    const k=j*c.w+i,cls=c.v[k]&15;if(cls!==0&&cls!==2&&cls!==5&&cls!==6)continue
    const [d,l]=accanto(c.x0+(i+.5)*c.step,c.z0+(j+.5)*c.step,f.luogo.at[0],110);if(d>d0-15&&d<d1+15&&l>l0-5&&l<l1+5)c.v[k]=1
  }
}

const TAU=Math.PI*2
export const hash=(x,k=0)=>{const s=Math.sin(x*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)}
export const at=(F,u,o,y)=>[F.ox+F.tx*u+F.nx*o,y,F.oz+F.tz*u+F.nz*o]
export const sty=(code,col,o={})=>({code,col,paint:0,g:-1e4,e:1e4,seed:0,...o})
export const tr=(col,o)=>sty(C.TRIM,col,o)
export const iron=sty(C.DARK,[.03,.03,.032]),steel=tr([.42,.43,.44]),glow=sty(C.LAMP,[1,1,1])
const chrome=tr([.62,.63,.64]),conc=sty(L.CONCRETE,[.95,.93,.9]),WHITE=[.76,.75,.71]
// local stone: grey bluestone in the Catskills, mixed field stone elsewhere
const sasso=o=>real.id==='ny23a'?sty(L.BLUESTONE,[.2,.206,.214],{paint:1,...o}):sty(L.FIELD,[.27,.262,.25],{paint:1,...o})
// potted and bedded chrysanthemums, the October colours of every porch
// (petals throw back half the light at most; brighter, the reds and oranges ran into the top of the
// screen's range in the sun and glowed like lamps)
const fiore=[[.33,.03,.02],[.66,.41,.04],[.3,.07,.2],[.5,.155,.026],[.62,.57,.47]]
const crisantemo=(X,x,y,z,r,h,i,n=84)=>mum(X,x,y,z,r,h,sty(C.LEAF,fiore[Math.floor(i)%5],{seed:(i*31)%200}),(x*1.7+z*.9)%50,n)
const area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1]}return a/2}

// ---- round things. A bar from a to b, radius r0 to r1, smooth round its axis
export function tube(M,a,b,r0,r1,n,S){
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(d[0],d[1],d[2]);if(l<1e-4)return
  const w=d.map(v=>v/l),up=Math.abs(w[1])>.9?[1,0,0]:[0,1,0]
  let p=[up[1]*w[2]-up[2]*w[1],up[2]*w[0]-up[0]*w[2],up[0]*w[1]-up[1]*w[0]];const m=Math.hypot(p[0],p[1],p[2]);p=p.map(v=>v/m)
  const q=[w[1]*p[2]-w[2]*p[1],w[2]*p[0]-w[0]*p[2],w[0]*p[1]-w[1]*p[0]],i0=M.count
  for(let i=0;i<=n;i++){
    const t=TAU*i/n,c=Math.cos(t),s=Math.sin(t),k=[p[0]*c+q[0]*s,p[1]*c+q[1]*s,p[2]*c+q[2]*s]
    M.vtx([a[0]+k[0]*r0,a[1]+k[1]*r0,a[2]+k[2]*r0],k,t*r0,0,S);M.vtx([b[0]+k[0]*r1,b[1]+k[1]*r1,b[2]+k[2]*r1],k,t*r0,l,S)
  }
  for(let i=0;i<n;i++){const k=i0+2*i;M.idx.push(k,k+2,k+3,k,k+3,k+1)}
}
// a turned piece round the vertical through x,z: prof [[radius,height],...]
export function tornio(M,x,z,prof,n,S){
  // where the profile bends gently the two pieces share a ring with one normal
  // between them: round to the eye, and a third fewer vertices; an edge keeps two
  const q=prof.filter((p,i)=>!i||Math.hypot(p[0]-prof[i-1][0],p[1]-prof[i-1][1])>1e-5),w=Math.max(...q.map(p=>p[0]))
  const N=q.slice(1).map((p,i)=>{const dr=p[0]-q[i][0],dy=p[1]-q[i][1],m=Math.hypot(dr,dy);return [dy/m,-dr/m]})
  const anello=(j,k)=>{const i0=M.count,[r,y]=q[j];for(let i=0;i<=n;i++){const t=TAU*i/n,c=Math.cos(t),s=Math.sin(t);M.vtx([x+c*r,y,z+s*r],[c*k[0],k[1],s*k[0]],t*w,y,S)}return i0}
  if(!N.length)return
  let a=anello(0,N[0])
  for(let j=1;j<q.length;j++){
    const k=N[j-1],l=N[j],mite=l&&k[0]*l[0]+k[1]*l[1]>.6;let m=k;if(mite){const h=Math.hypot(k[0]+l[0],k[1]+l[1]);m=[(k[0]+l[0])/h,(k[1]+l[1])/h]}
    const b=anello(j,m);for(let i=0;i<n;i++)M.idx.push(a+i,b+i+1,a+i+1,a+i,b+i,b+i+1)
    a=l&&!mite?anello(j,l):b
  }
}

// ---- sign faces: drawn once on one canvas, whatever their proportions
const AW=2048,AH={ny23a:4864,ny9n:3456,ny86:2944,ny218:2688,whiteface:768,ny73:1280}[real?.id]||2048 // the tests count boards that found no room
class Atlante{
  constructor(){this.y=0;this.shelves=[];this.map=new Map();this.full=0
    if(typeof document!=='undefined'){const q=lite&&!lavish?.35:1;this.cv=document.createElement('canvas');this.cv.width=Math.round(AW*q);this.cv.height=Math.round(AH*q);this.g=this.cv.getContext('2d');if(q<1)this.g.scale(q,q)}}
  put(key,w,h,draw,ppm=135){
    const hit=this.map.get(key);if(hit)return hit
    const k=Math.min(ppm,820/w,470/h),W=Math.max(8,Math.round(w*k)),H=Math.max(8,Math.round(h*k))
    // the tightest open shelf, else a new one, else any that is tall enough
    let s=null;const fit=m=>{for(const q of this.shelves)if(q.h>=H&&q.h<=m&&q.x+W+4<=AW&&(!s||q.h<s.h))s=q}
    fit(H*1.25+6)
    if(!s&&this.y+H+4<=AH){this.shelves.push(s={x:0,y:this.y,h:H});this.y+=H+4}
    if(!s)fit(1e9)
    if(!s){this.full++;const r=[0,0,.001,.001];this.map.set(key,r);return r}
    const x=s.x+2,y=s.y+2,g=this.g;s.x+=W+4
    if(g){g.save();g.translate(x,y);g.beginPath();g.rect(0,0,W,H);g.clip();draw(g,W,H);g.restore()}
    const r=[x/AW,1-(y+H)/AH,(x+W)/AW,1-y/AH];this.map.set(key,r);return r
  }
  texture(){
    if(!this.cv)return new T.DataTexture(new Uint8Array(4),1,1)
    const t=new T.CanvasTexture(this.cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=lite?lavish?8:2:16;t.minFilter=T.LinearMipmapLinearFilter;return t
  }
}
export const signS=sty(C.SIGN,[.5,.5,.5]),neonS=sty(C.NEON,[1,1,1]),cassaS=sty(C.NEON,[1,1,1],{seed:9})
// a printed face on wall frame F, upright and readable from outside
// a sheet cut out along its top, high(x) metres at x, one strip from a to b of it at a time
export const ritaglio=(M,F,u0,u1,o,y0,y1,r,a,b,alta)=>{
  const [p,q]=F.tx*F.nz-F.tz*F.nx>0?[r[0],r[2]]:[r[2],r[0]],u=x=>p+(q-p)*(x-u0)/(u1-u0),v=y=>32*(r[1]+(r[3]-r[1])*(y-y0)/(y1-y0)),A=y0+alta(a),B=y0+alta(b)
  M.face([at(F,a,o,y0),at(F,b,o,y0),at(F,b,o,B),at(F,a,o,A)],[u(a),v(y0),u(b),v(y0),u(b),v(B),u(a),v(A)],signS,[F.nx,0,F.nz],0,0)
}
export function foglio(M,F,u0,u1,o,y0,y1,r,S=signS){
  const [a,b]=F.tx*F.nz-F.tz*F.nx>0?[r[0],r[2]]:[r[2],r[0]],p=r[1]*32,q=r[3]*32
  M.face([at(F,u0,o,y0),at(F,u1,o,y0),at(F,u1,o,y1),at(F,u0,o,y1)],[a,p,b,p,b,q,a,q],S,[F.nx,0,F.nz],0,0)
}

// ---- small fittings, all in the near cells
export function collo(X,F,u,y,P,out=.6){ // gooseneck lamp over a sign board
  beam(X,at(F,u,.02,y),at(F,u,.1,y+.3),.028,iron);beam(X,at(F,u,.1,y+.3),at(F,u,out*.72,y+.36),.028,iron);beam(X,at(F,u,out*.72,y+.36),at(F,u,out,y+.2),.028,iron)
  const c=at(F,u,out,0);tornio(X,c[0],c[2],[[.16,y+.05],[.07,y+.17],[.035,y+.24]],8,iron)
  X.face([at(F,u-.09,out-.09,y+.06),at(F,u+.09,out-.09,y+.06),at(F,u+.09,out+.09,y+.06),at(F,u-.09,out+.09,y+.06)],[0,0,1,0,1,1,0,1],glow,[0,-1,0])
  P?.luci.push({x:c[0],y:y+.05,z:c[2],k:'collo'})
}
const parete=(X,F,u,y,P)=>{box(X,F,u-.16,u+.16,0,.16,y,y+.22,iron,'fblrt');box(X,F,u-.13,u+.13,.02,.155,y-.012,y,glow,'d');const c=at(F,u,.3,0);P?.luci.push({x:c[0],y,z:c[2],k:'parete'})}
export function gomme(X,x,y,z,n){const S=tr([.022,.022,.023]);for(let i=0;i<n;i++){const h=y+i*.21,j=.03*hash(i+x,3);tornio(X,x+j,z-j,[[.2,h+.02],[.31,h],[.33,h+.05],[.33,h+.15],[.31,h+.2],[.2,h+.18]],12,S)}}
export function fusto(X,x,y,z,col){tornio(X,x,z,[[.28,y],[.285,y+.01],[.285,y+.29],[.295,y+.3],[.285,y+.32],[.285,y+.58],[.295,y+.59],[.285,y+.61],[.285,y+.88],[0,y+.88]],12,tr(col))}
// October at the shop doors and lamp posts (ottobre.js); h is any number that
// tells one from the next
export const zucca=(X,x,y,z,r,h,o)=>zuccona(X,x,y,z,r,{seed:h*97+x*.31,...o})
export const granturco=(X,x,y,z,h,o)=>mais(X,x,y,z,{seed:h*53+x*.17,...o})
const seme=(F,u)=>Math.floor(Math.abs(F.ox*1.7+F.oz+u*5.3))%229
export function panca(X,F,u,o,y,S=sty(L.LUMBER,[.5,.38,.27])){if(X.Y){panchina({M:null,X,Y:X.Y},kit(),F,u,o,y,{seed:seme(F,u)});return}
  for(const e of [-.65,.65])for(const [a,b,c,d] of [[.15,.19,-.1,.64],[-.22,-.18,-.1,.86],[-.22,.21,.64,.67],[-.18,.15,.37,.42]])box(X,F,u+e-.022,u+e+.022,o+a,o+b,y+c,y+d,iron,'fblrt');for(let i=0;i<3;i++)box(X,F,u-.8,u+.8,o-.19+i*.13,o-.08+i*.13,y+.43,y+.46,S,'fbtlrd');for(let i=0;i<2;i++)box(X,F,u-.8,u+.8,o-.24,o-.21,y+.56+i*.15,y+.68+i*.15,S,'fbtlrd')}
export function tavolo(X,F,u,o,y,S=sty(L.LUMBER,[.62,.52,.4])){ // a picnic table
  if(X.Y){tavolaccio({M:null,X,Y:X.Y},kit(),F,u,o,y,{seed:seme(F,u),col:S.code===C.TRIM?S.col:undefined});return}
  for(let i=0;i<5;i++)box(X,F,u-.9,u+.9,o-.36+i*.145,o-.23+i*.145,y+.72,y+.76,S,'fbtlrd')
  for(const s of [-1,1]){box(X,F,u-.9,u+.9,o+s*.66-.13,o+s*.66+.13,y+.42,y+.46,S,'fbtlrd')
    for(const e of [-.62,.62])beam(X,at(F,u+e,o+s*.62,y),at(F,u+e,o+s*.2,y+.72),.07,S,.04)}
  for(const e of [-.62,.62])box(X,F,u+e-.03,u+e+.03,o-.72,o+.72,y+.36,y+.43,S,'fbtlrd')
}
// Boards and flag poles are set when all the places stand: only then is it
// known where the ground is paved. What finds no grass nearby gets an island.
const poi=(P,f)=>(P.Q.poi??=[]).push(f)
export const aiuole=[] // x,z,radius (tests/piazzali-check.mjs)
// a planted island in a forecourt: a low kerb round bark mulch
export function aiuola(M,F,hu,hv){
  const g=(u,v)=>{const q=at(F,u,v,0);return groundAt(q[0],q[2])},l=[[-hu,-hv],[hu,-hv],[hu,hv],[-hu,hv]].map(q=>g(...q)),c=at(F,0,0,0);if(l.some(v=>v==null))return 0
  const y0=Math.min(...l)-.15,y1=Math.max(...l)+.23,t=.13;aiuole.push([c[0],c[2],Math.hypot(hu,hv)])
  for(const [a,b,c,d] of [[-hu,hu,-hv,-hv+t],[-hu,hu,hv-t,hv],[-hu,-hu+t,-hv+t,hv-t],[hu-t,hu,-hv+t,hv-t]])box(M,F,a,b,c,d,y0,y1,conc,'fblrt')
  box(M,F,-hu+t,hu-t,-hv+t,hv-t,y1-.1,y1-.04,sty(C.GRAVEL,[.36,.23,.14]),'t')
  return y1-.04
}
export function bandiera(P,x,z,h){poi(P,()=>{
  const ok=(x,z)=>!suVia(x,z,.5)&&!posato(x,z,.35)&&!lastrico(x,z,.4)&&P.Q.free(x,z,.9)&&nearestD(x,z).dist>PAVE+1.6&&groundAt(x,z)!=null
  const p=P.f.asta??=(()=>{for(let r=0;r<7;r+=1.2)for(let a=0;a<(r?12:1);a++){const X=x+r*Math.cos(a*Math.PI/6),Z=z+r*Math.sin(a*Math.PI/6);if(ok(X,Z))return [X,Z]}return [x,z,1]})()
  if(p[2]&&P.X)aiuola(P.M,frame(p[0],p[1],P.F.tx,P.F.tz,P.F.nx,P.F.nz),.75,.75)
  pennone(P,p[0],p[1],h)})}
function pennone(P,x,z,h=7.2){
  const y=groundAt(x,z);if(y==null)return
  const {M,X}=P;if(P.k){pennone_({M,X,Y:X?.Y},P.k,frame(x,z,1,0),0,0,y,{seed:Math.floor(Math.abs(x*3+z))%90,tipo:0,alto:h,atl:P.atl});return}
  tube(M,[x,y-.3,z],[x,y+h,z],.055,.032,8,chrome)
  if(!X)return
  tornio(X,x,z,[[0,y+h-.02],[.07,y+h+.05],[0,y+h+.13]],8,tr([.55,.4,.12]));tornio(X,x,z,[[.2,y-.1],[.2,y+.1],[.06,y+.14]],10,conc)
  drappo(X,[x+.04,y+h-1.17,z],[x+.04,y+h-.15,z],[.825,-.05,.565],1.9,sty(C.FLAG,[1,1,1],{seed:Math.abs(x|0)%7}),Math.abs(Math.sin(x*12.9898+z*78.233))) // (cloth that swings in the wind, as on the porches)
}
// round columns with base and capital, for porticoes
const colonna=(M,X,x,z,y0,y1,r,Z)=>{const S={...Z,g:y0,e:y1,seed:248};tube( // (248: round, its light falls off toward the sides in the shade too)
  M,[x,y0,z],[x,y1,z],r,r*.84,12,S);if(X){tornio(X,x,z,[[r*1.5,y0],[r*1.5,y0+.08],[r*1.2,y0+.16],[r,y0+.2]],12,S);tornio(X,x,z,[[r*.86,y1-.2],[r*1.05,y1-.12],[r*1.35,y1-.08],[r*1.35,y1]],12,S)}}

// ---- a place: its parts, its front, its floor
// A bent plan (a motel in two arms) fills hardly half of its box: cut it where
// the pieces fit their own boxes best, each with its own direction.
function spacca(k,p,n){
  const B=k.obb(p),A=Math.abs(area(p)),R=()=>[k.partFrame(B,{a0:-B.hu,a1:B.hu,b0:-B.hv,b1:B.hv})]
  if(n<2||A/(4*B.hu*B.hv)>.84)return R()
  let b=.93*4*B.hu*B.hv,cut=null
  for(let i=0;i<p.length;i++)for(let j=i+2;j<p.length;j++){
    if(!i&&j===p.length-1)continue
    const a=p.slice(i,j+1),c=[...p.slice(j),...p.slice(0,i+1)],x=(p[i][0]+p[j][0])/2,z=(p[i][1]+p[j][1])/2
    if(area(a)<A*.1||area(c)<A*.1||Math.abs(area(a)+area(c)-A)>.02*A||!dentro(p,x,z))continue
    const q=k.obb(a),r=k.obb(c),s=4*(q.hu*q.hv+r.hu*r.hv);if(s<b){b=s;cut=[a,c]}
  }
  return cut?cut.flatMap((q,i)=>spacca(k,q,n-1-(i?1:0))):R()
}
const dentro=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[d,e]=p[j];if(b>z!==e>z&&x<(d-a)*(z-b)/(e-b)+a)c=!c}return c}
// An outline seen from the air is the roof's: porch, awning and steps stand
// inside it. So near the road the walls step back by what the front needs.
const SERVE={bottega:1.45,mercato:3.1,teatro:2.6,locanda:3.9,gola:3.9,motel:2.7,posta:3.2,biblioteca:3.6,municipio:3.6,banca:3.2,stazione:3,chiesa:2.6,stewart:1.8,gelati:2.6,diner:2.2,officina:1.35,pompieri:.9,marina:1.2,casello:2.6,pensilina:.2,banco:0}
// The side that looks at the road moves first; the flanks are measured along
// what is left of them and need room for gutters only.
function arretra(rects,B,f,serve){
  const lim=limite(f),lato=f.luogo.k==='casello'?serve:Math.min(serve,.6);if(!lim)return rects
  const W=(a,b)=>[B.x+a*B.c-b*B.s,B.z+a*B.s+b*B.c],out=rects.map(r=>({...r}))
  out.forEach((r,i)=>{
    const c=W((r.a0+r.a1)/2,(r.b0+r.b1)/2),p=roadPoint(presso(c[0],c[1]).d,0,0),dx=p.x-c[0],dz=p.z-c[1],m=Math.hypot(dx,dz)||1
    for(const [k,s,nx,nz,w] of [['a1',1,B.c,B.s],['a0',-1,-B.c,-B.s],['b1',1,-B.s,B.c],['b0',-1,B.s,-B.c]].map(v=>[...v,(v[2]*dx+v[3]*dz)/m]).sort((x,y)=>y[4]-x[4])){
      if(w<-.6)continue
      const lungo=k[0]==='a',n0=lungo?r.b0:r.a0,n1=lungo?r.b1:r.a1,g=w>.45?serve:lato,n=Math.max(1,Math.ceil((n1-n0)/1.5));let v=g
      for(let j=0;j<=n;j++){const t=n0+(n1-n0)*j/n,q=W(lungo?r[k]:t,lungo?t:r[k]),e=W(lungo?r[k]+s*.4:t,lungo?t:r[k]+s*.4)
        const u=(e[0]-B.x)*B.c+(e[1]-B.z)*B.s,z=(e[1]-B.z)*B.c-(e[0]-B.x)*B.s;if(rects.some((o,h)=>h!==i&&u>o.a0-.05&&u<o.a1+.05&&z>o.b0-.05&&z<o.b1+.05))continue // another wing stands there
        v=Math.min(v,avanti({ox:q[0],oz:q[1],tx:-nz,tz:nx,nx,nz},0,0,lim,g))}
      if(v<g-.05)r[k]-=s*Math.min(g-v,(lungo?r.a1-r.a0:r.b1-r.b0)*.45)}
  })
  const v=out.filter(r=>r.a1-r.a0>1.6&&r.b1-r.b0>1.6);return v.length?v:out
}
function prepare(f,far,Q){
  const k=Q.k,s=f.luogo,p=f.p.map(q=>q.slice());if(area(p)<0)p.reverse()
  const A=Math.abs(area(p)),B=k.obb(p),plan=k.rectangles(p,B),use=plan&&plan.length&&(A/(4*B.hu*B.hv)<.94||plan.length>1)
  const parts=(!plan?.length&&A/(4*B.hu*B.hv)<.62?spacca(k,p,4):arretra(use?plan:[{a0:-B.hu,a1:B.hu,b0:-B.hv,b1:B.hv}],B,f,s.porch&&s.k==='bottega'?3.2:SERVE[s.k]??1.35).map(r=>k.partFrame(B,r))).sort((a,b)=>b.hu*b.hv-a.hu*a.hv).slice(0,4)
  const d=nearestD(B.x,B.z).d,rp=roadPoint(d,0,0),q=roadPoint(d,1,0),side=(B.x-rp.x)*(q.x-rp.x)+(B.z-rp.z)*(q.z-rp.z)>0?1:-1
  const dx=rp.x-B.x,dz=rp.z-B.z,dl=Math.hypot(dx,dz)||1,seed=hash(B.x*.013+B.z*.007,3)*1000
  return {f,s,k,far,Q,p,A,B,parts,d,side,prese:[],dir:[dx/dl,dz/dl],dist:dl,seed,H:i=>hash(seed,i),luci:far?{push(){}}:Q.luci,atl:Q.atlas,town:!!ranges(d,towns,60)}
}
// The front: the wall that looks at the road, stands nearest to it and is not
// hidden by another wing; its wing becomes parts[0]. Churches keep the nave
// (want 'gable'), the others may ask for a long wall.
function faccia(P,want){
  let b=-1e9,hit=null;const rp=roadPoint(P.d,0,0)
  P.parts.forEach((R,i)=>{if(want==='gable'&&i)return
    P.k.partWalls(R).forEach((w,j)=>{
      if(want==='gable'&&!w.gable)return
      let hid=0;for(let q=0;q<8;q++){const p=at(w.F,w.len*(q+.5)/8,.4,0);if(P.parts.some((o,m)=>m!==i&&P.k.inRect(o,p[0],p[2])))hid++}
      const m=at(w.F,w.len/2,0,0),e=1.5*(w.F.nx*P.dir[0]+w.F.nz*P.dir[1])-Math.hypot(m[0]-rp.x,m[2]-rp.z)/22-hid*.14+.5*Math.min(1,w.len/11)+(w.gable?want==='long'?-.55:-.12:0)
      if(e>b){b=e;hit=[R,w,j]}})})
  // a gable end only makes a front when it does look at the road
  if(want==='gable'&&P.s.k!=='chiesa'&&hit[1].F.nx*P.dir[0]+hit[1].F.nz*P.dir[1]<.72)return faccia(P,null)
  return hit
}
function pianta(P,want,raise=.16){
  const {f,k}=P,[R,w,j]=faccia(P,want),c=at(w.F,w.len/2,1.6,0),gf=groundAt(c[0],c[2])??f.g1
  P.parts=[R,...P.parts.filter(o=>o!==R)]
  P.R=R;P.front=j;P.F=w.F;P.len=w.len;P.gf=gf
  P.floor=clamp(gf+raise,Math.min(f.g0,f.g1)+.1,Math.max(f.g0,f.g1)+Math.max(.45,raise));P.base=Math.min(f.g0,f.g1,gf)-.7
  return P
}
function ctxOf(P,o){return P.C={...P.k,far:P.far,X:P.X,trim:WHITE,sash:WHITE,door:[.2,.04,.03],gutter:WHITE,seed:P.seed,base:P.base,winStyle:1,...o}}
// no window behind an outside chimney
const libera=(P,F,h)=>!cieco(P.k,F,h,P.f)&&!P.pile?.some(c=>{const x=c[0]-F.ox,z=c[1]-F.oz,u=x*F.tx+z*F.tz;return Math.abs(x*F.nx+z*F.nz)<1.1&&u>h.u0-.95&&u<h.u1+.95})
// walls of every part, without the runs another part hides
function corpo(P,S,found,heights,holes,o={}){
  const {k,M,X,far,parts,C:K}=P
  parts.forEach((R,i)=>{
    const top=heights[i],W=k.partWalls(R);R.top=top
    W.forEach((w,j)=>{
      const segs=[]
      for(let u=0;u<w.len-1e-3;u+=.5){
        const u1=Math.min(w.len,u+.5),q=at(w.F,(u+u1)/2,.3,0);let cover=null
        for(let m=0;m<parts.length;m++)if(m!==i&&k.inRect(parts[m],q[0],q[2]))cover=Math.max(cover??-1e9,heights[m])
        const state=cover==null?'open':cover>=top-.05?'hid':'low',l=segs[segs.length-1]
        if(l&&l.state===state&&l.cover===cover)l.u1=u1;else segs.push({u0:u,u1,state,cover})
      }
      for(const s of segs){
        if(s.state==='hid')continue
        const open=s.state==='open',pl=o.plinth??.03,ea=s.u0<.02?1:0,ec=s.u1>w.len-.02?1:0 // round a corner every course runs on by its own thickness, or a slit stays open
        if(open){ // the foundation goes down to where the ground really lies before this wall, not only at the corners
          let b=P.base;for(let q=0,n=Math.max(4,Math.ceil((s.u1-s.u0)/1.2));q<=n;q++){const p=at(w.F,s.u0+(s.u1-s.u0)*q/n,.05,0),g=groundAt(p[0],p[2]);if(g!=null)b=Math.min(b,Math.max(g-.6,P.base-3))}
          box(M,w.F,s.u0-ea*pl,s.u1+ec*pl,-.04,pl,b,P.floor+(o.skirt??0),found,o.skirt?'ft':'f')}
        // above a lower wing (o.sopra: what its roof needs) the upper storey keeps its windows
        const alto=!open&&o.sopra!=null&&(i||j!==P.front)
        let hs=open||alto?(holes(w,j,i,s)||[]).filter(h=>h.u0>s.u0-.02&&h.u1<s.u1+.02&&(open||h.v0>s.cover+o.sopra)&&libera(P,w.F,h)):[]
        // blank flanks: doors, outside stairs, pipes, meters (real-fianchi.js)
        const z=open&&(i||j!==P.front)&&FIANCHI[P.s.k]?fianco(k,fiancata(P,w,s,i,top,S,hs)):null;if(z)hs=z.holes
        k.wall(M,w.F,s.u0,s.u1,open?P.floor:s.cover,top,S,hs,K,j*7.3+i*3.1);z?.posa()
        if(!far&&open)presa(P,w,s,i,j,top,hs)
        if(far||!open&&!alto||o.bare||k.cieca(w.F,s.u0,s.u1))continue
        const T_=tr(K.trim),yb=open?P.floor:s.cover;box(M,w.F,s.u0-ea*.03,s.u1+ec*.03,0,.03,top-.28,top,T_,'fd')
        if(S.code<6){for(const [a,b,c] of [[s.u0-ea*.032,s.u0+.13,ea?'fr':'flr'],[s.u1-.13,s.u1+ec*.032,ec?'fl':'flr']])box(M,w.F,a,b,0,.032,yb,top,T_,c);if(open)box(M,w.F,s.u0-ea*.04,s.u1+ec*.04,0,.04,P.floor-.02,P.floor+.18,T_,'ft')}
      }
    })
  })
}
// Where the electric service may come down (arredo.js): on a flank, a step
// behind its street corner, clear of windows, downspouts and the house next door.
function presa(P,w,s,i,j,top,hs){
  const F=w.F,verso=F.nx*P.dir[0]+F.nz*P.dir[1],e=F.tx*P.dir[0]+F.tz*P.dir[1]<0?1:-1,u=e>0?s.u0:s.u1
  if(!i&&j===P.front||Math.abs(verso)>.8||top-P.floor<2.2||s.u1-s.u0<1.6||(e>0?u:w.len-u)>.02)return
  const c=u+e*.46,q=at(F,c,0,0),v=at(F,c,.9,0);if(hs.some(h=>c>h.u0-.32&&c<h.u1+.32)||(real.footprints||[]).some(o=>o!==P.f&&Math.abs(o.p[0][0]-v[0])<90&&dentro(o.p,v[0],v[2])))return
  P.prese.push({x:q[0],z:q[2],l:s.u1-s.u0,tx:F.tx,tz:F.tz,nx:F.nx,nz:F.nz,top,y:P.floor})
}
// Is a board on a flank, w to each side of u, seen whole from anywhere on the
// road, past the houses next to it?
function inVista(P,F,u,w){
  const a=roadPoint(P.d,0,0),b=roadPoint(P.d+1,0,0),s=F.nx*(b.x-a.x)+F.nz*(b.z-a.z)>0?1:-1
  return [8,14,22,34].some(k=>{const e=roadPoint(P.d+s*k,0,0);return [-w,0,w].every(m=>{const p=at(F,u+m,.25,0),x=e.x-p[0],z=e.z-p[2],l=Math.hypot(x,z);for(let t=0;t<Math.min(l-4,26);t+=.5)if(murato(p[0]+x*t/l,p[2]+z*t/l))return false;return true})})
}
// what a flank needs to know about its house
const FIANCHI={bottega:'bottega',officina:'bottega',pompieri:'bottega',diner:'bottega',stewart:'bottega',gelati:'bottega',locanda:'locanda',motel:'casa',marina:'capannone',mercato:'cinema',teatro:'cinema'}
function fiancata(P,w,s,i,top,S,holes){
  const {M,X,far,C:K,floor}=P,q=P.s.k,h=top-floor,F=w.F,muro=w,e=F.tx*P.dir[0]+F.tz*P.dir[1]<0?1:-1,c0=(e>0?s.u0:s.u1)+e*.46 // the service mast's place (presa)
  return {F,u0:s.u0,u1:s.u1,floor,top,base:P.base,S,holes,far,M,X,d:P.d,trim:K.trim,sash:K.sash,porta:K.door,finestra:K.winStyle,tetto:K.roof,uso:FIANCHI[q],timpano:w.gable,veranda:q==='locanda'&&!P.s.lodge&&!i,colmo:q==='locanda'?top+P.parts[i].hv*.78:null,parapetto:q==='bottega'?i?.35:.95:.7,
    piani:q==='bottega'&&h>6?[floor+4.05]:q==='locanda'&&h>5.5?[floor+2.85]:q==='pompieri'&&h>7?[floor+4.7]:[],piano:/teatro|mercato|officina/.test(q)||q==='bottega'&&P.s.roof!=='gable'||q==='pompieri'&&P.A>300,
    occupato:[...((e>0?s.u0:w.len-s.u1)<.02?[[c0-.14,c0+.14,floor+.5,1e9]]:[]),...(P.pile||[]).filter(c=>Math.abs((c[0]-F.ox)*F.nx+(c[1]-F.oz)*F.nz)<1.1).map(c=>{const u=(c[0]-F.ox)*F.tx+(c[1]-F.oz)*F.tz;return [u-1,u+1,-1e9,1e9]})],
    luce:(x,y,z)=>P.luci.push({x,y,z,k:'parete'}),
    insegna:q==='bottega'&&P.s.t?(M,X,F,u,y)=>{
      if(!inVista(P,F,u,1.7))return
      // under the eave of a low house a smaller board, clear of the overhang and without lamps
      const basso=P.s.roof==='gable'&&!muro.gable&&top-floor<6,w=basso?1.25:1.7,h=basso?.6:.9;if(basso)y=top-.58-h;box(M,F,u-w-.05,u+w+.05,0,.07,y-.05,y+h+.05,tr(K.trim),'flrtd');foglio(M,F,u-w,u+w,.076,y,y+h,firma(P,2*w,h,{id:'lato',bg:P.col[2],ink:P.col[1],bord:P.col[1],font:SLAB}));if(X&&!basso)for(const e of [-.95,.95])collo(X,F,u+e,y+h+.1,P)}:null}
}
const anello=R=>{const P=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v],r=[P(-R.hu,-R.hv),P(R.hu,-R.hv),P(R.hu,R.hv),P(-R.hu,R.hv)];return area(r)<0?r.reverse():r}
const fila=(u0,u1,pitch,w)=>{const n=Math.max(1,Math.floor((u1-u0)/pitch)),o=[];if(u1-u0<w+.3)return o;for(let i=0;i<n;i++)o.push(u0+(u1-u0)*(i+.5)/n);return o}
const finestre=(u0,u1,y,o)=>fila(u0,u1,o.pitch??2.7,o.w??.95).map(c=>({u0:c-(o.w??.95)/2,u1:c+(o.w??.95)/2,v0:y+(o.sill??.85),v1:y+(o.sill??.85)+(o.h??1.6),kind:'win',style:o.style??1,shutter:o.shutter,sash:o.sash,trim:o.trim}))
// a covered walk on posts along the front: porches, motel galleries, store fronts
// (the skirt goes down to the lowest ground under its rim: measured in the middle alone, the ends of a long
// porch on a slope hung half a metre over the lawn)
const sotto=(F,u0,u1,dep,gy)=>{for(let i=0;i<=6;i++)for(const o of [0,dep]){const q=at(F,u0+(u1-u0)*i/6,o,0);gy=Math.min(gy,groundAt(q[0],q[2])??gy)}return gy}
function portico(P,F,u0,u1,dep,o={}){
  const {M,X,far,floor,C:K}=P,y=floor,h=o.h??2.75,T_=tr(o.col??K.trim),n=Math.max(2,Math.round((u1-u0)/(o.pitch??2.6))+1),roof={...(o.roof??K.roof),g:-1e4,e:1e4}
  const g=at(F,o.gap?(o.gap[0]+o.gap[1])/2:(u0+u1)/2,dep+.4,0),gy=Math.min(groundAt(g[0],g[2])??P.gf,y),fondo=sotto(F,u0,u1,dep,gy);for(const W of [M,X])W?.tetto(F,u0,u1,dep,y,y+h+.1)
  box(M,F,u0,u1,0,dep,fondo-.3,y,o.deck??sty(L.LUMBER,[.205,.19,.16],{paint:1,seed:2}),'flrt')
  if(!far&&y-fondo>.35)box(M,F,u0-.01,u1+.01,0,dep+.01,fondo-.2,y-.22,sty(C.LATTICE,K.trim),'flr')
  M.face([at(F,u0-.25,0,y+h+(o.rise??.65)),at(F,u1+.25,0,y+h+(o.rise??.65)),at(F,u1+.25,dep+.4,y+h+.12),at(F,u0-.25,dep+.4,y+h+.12)],[0,dep,u1-u0,dep,u1-u0,0,0,0],roof,[F.nx*.3,1,F.nz*.3])
  M.face([at(F,u0-.25,0,y+h+.1),at(F,u1+.25,0,y+h+.1),at(F,u1+.25,dep+.4,y+h+.02),at(F,u0-.25,dep+.4,y+h+.02)],[0,0,u1-u0,0,u1-u0,dep,0,dep],T_,[0,-1,0])
  box(M,F,u0-.25,u1+.25,dep+.38,dep+.42,y+h-.02,y+h+.16,T_,'flrd')
  for(const e of [u0-.25,u1+.25])M.face([at(F,e,0,y+h),at(F,e,dep+.4,y+h),at(F,e,dep+.4,y+h+.12),at(F,e,0,y+h+(o.rise??.65))],[0,0,1,0,1,1,0,1],T_,e<(u0+u1)/2?[-F.tx,0,-F.tz]:[F.tx,0,F.tz])
  box(M,F,u0,u1,dep-.2,dep-.04,y+h-.22,y+h+.03,T_,'fbd')
  for(let i=0;i<n;i++){const u=u0+.1+(u1-u0-.2)*i/(n-1)
    if(o.log){const a=at(F,u,dep-.12,y),b=at(F,u,dep-.12,y+h-.1);tube(M,a,b,.13,.11,far?5:9,sty(L.LUMBER,[.42,.27,.15],{seed:i}));if(X)for(const s of [-1,1])if(u+s*.7>u0&&u+s*.7<u1)tube(X,at(F,u,dep-.12,y+h-.85),at(F,u+s*.62,dep-.12,y+h-.2),.055,.05,6,sty(L.LUMBER,[.4,.26,.14]))}
    else{box(M,F,u-.065,u+.065,dep-.19,dep-.06,y,y+h-.1,T_,'fblr');if(X){box(X,F,u-.1,u+.1,dep-.22,dep-.03,y,y+.25,T_,'fblrt');for(const s of [-1,1])if(u+s*.5>u0&&u+s*.5<u1)beam(X,at(F,u,dep-.12,y+h-.6),at(F,u+s*.42,dep-.12,y+h-.18),.06,T_)}}}
  if(o.rail&&!far){const g0=o.gap?o.gap[0]:1e9,g1=o.gap?o.gap[1]:1e9
    for(const [a,b] of [[u0+.1,Math.min(g0,u1)],[Math.min(g1,u1),u1-.1]]){if(b-a<.4)continue
      box(M,F,a,b,dep-.16,dep-.09,y+.84,y+.91,T_,'fbtd');box(M,F,a,b,dep-.15,dep-.1,y+.1,y+.15,T_,'fbt')
      for(let u=a+.14;u<b;u+=.15)box(M,F,u-.018,u+.018,dep-.145,dep-.107,y+.14,y+.85,{...T_,fine:1},'fblr')}}
  if(X){for(const u of fila(u0,u1,4.5,.2)){const c=at(F,u,dep*.5,0);box(X,F,u-.1,u+.1,dep*.5-.1,dep*.5+.1,y+h-.2,y+h-.02,glow,'fblrd');P.luci.push({x:c[0],y:y+h-.2,z:c[2],k:'portico'})}}
  // steps down where the deck stands above the ground
  const rise=y-gy;if(rise>.2){const c=o.gap?(o.gap[0]+o.gap[1])/2:(u0+u1)/2,m=Math.max(1,Math.round(rise/.18));for(let i=0;i<m;i++)box(M,F,c-.9,c+.9,dep+.28*i,dep+.28*(i+1),gy-.3,y-rise*(i+1)/(m+1)+.0,conc,'flrt')}
}
// a pediment gable over an entrance on columns
function frontone(P,F,c,w,dep,h,n,o={}){
  const {M,X,far,floor:y,C:K}=P,T_=tr(o.col??WHITE),rise=w*.24,roof={...K.roof,g:-1e4,e:1e4},g=at(F,c,dep+.3,0),gy=Math.min(groundAt(g[0],g[2])??P.gf,y);for(const W of [M,X])W?.tetto(F,c-w/2,c+w/2,dep,y,y+h)
  box(M,F,c-w/2-.15,c+w/2+.15,0,dep+.15,sotto(F,c-w/2-.15,c+w/2+.15,dep+.15,gy)-.3,y,conc,'flrt')
  for(let i=0;i<n;i++){const u=c-w/2+.2+(w-.4)*i/(n-1),q=at(F,u,dep-.22,0);far?box(M,F,u-.14,u+.14,dep-.36,dep-.08,y,y+h,T_,'flr'):colonna(M,X,q[0],q[2],y,y+h,.17,T_)}
  box(M,F,c-w/2-.1,c+w/2+.1,0,dep,y+h,y+h+.5,T_,'flrd')
  box(M,F,c-w/2-.25,c+w/2+.25,0,dep+.15,y+h+.5,y+h+.6,T_,'flrd')
  // the beam is three boards, each a finger further out, with a moulding under the cornice
  if(X){const a=c-w/2-.1,b=c+w/2+.1;for(const [d,p,q] of [[.018,.17,.5],[.036,.34,.5],[.085,.43,.5]])box(X,F,a-d,b+d,.02,dep+d,y+h+p,y+h+q,T_,'flrd')}
  // the field fills the gable up to the roof boards; the ridge runs back into
  // the slope behind, which starts at the eave of the wall
  const y0=y+h+.6,yr=y0+rise+.12,back=P.front%2?0:-Math.max(0,yr-P.R.top)/(o.pend??.62)
  // the field is boarded: as the wall behind it where that is of wood, else in the colour of the columns; dark up under the point
  const Z=o.tymp??K.wall,campo=[L.CLAP,L.BOARD,L.SHIP,L.SHAKE,C.FISH].includes(Z.code)?{...Z,g:-1e4,e:yr}:sty(L.CLAP,o.col??WHITE,{paint:1,e:yr})
  if(o.piatto){ // before a second storey: a flat roof with a balustrade, its windows stay whole
    const a=c-w/2-.2,b=c+w/2+.2,d=dep+.1;box(M,F,a,b,0,d,y0,y0+.05,sty(C.ROOFING,[.2,.2,.2]),'flrt')
    for(const [u,v] of [[a+.12,d-.12],[b-.12,d-.12],[a+.12,.1],[b-.12,.1]]){box(M,F,u-.09,u+.09,v-.09,v+.09,y0+.05,y0+.7,T_,'fblr');if(!far)box(M,F,u-.12,u+.12,v-.12,v+.12,y0+.7,y0+.76,T_,'fblrtd')}
    for(const [p,q] of [[.55,.62],[.12,.17]]){box(M,F,a+.2,b-.2,d-.16,d-.08,y0+p,y0+q,T_,'fbtd');for(const u of [a+.08,b-.16])box(M,F,u,u+.08,.18,d-.2,y0+p,y0+q,T_,'lrtd')}
    if(X){const m=Math.round((b-a-.4)/.17);for(let i=1;i<m;i++){const u=a+.2+(b-a-.4)*i/m;box(X,F,u-.028,u+.028,d-.148,d-.092,y0+.17,y0+.55,{...T_,fine:1},'fblr')}
      const k=Math.round((d-.4)/.17);for(const u of [a+.12,b-.12])for(let i=1;i<k;i++){const v=.2+(d-.4)*i/k;box(X,F,u-.028,u+.028,v-.028,v+.028,y0+.17,y0+.55,{...T_,fine:1},'fblr')}}
  }else{
  M.face([at(F,c-w/2-.27,dep-.02,y0),at(F,c+w/2+.27,dep-.02,y0),at(F,c,dep-.02,yr-.01)],[0,0,w,0,w/2,rise],campo,[F.nx,0,F.nz])
  for(const s of [-1,1]){
    M.face([at(F,c+s*(w/2+.3),0,y0-.02),at(F,c+s*(w/2+.3),dep+.2,y0-.02),at(F,c,dep+.2,yr),at(F,c,back,yr)],[0,0,dep,0,dep,w/2,back,w/2],roof,[F.tx*s*.4,1,F.tz*s*.4])
    if(!far)M.face([at(F,c+s*(w/2+.3),dep-.02,y0-.2),at(F,c+s*(w/2+.3),dep+.2,y0-.2),at(F,c,dep+.2,yr-.18),at(F,c,dep-.02,yr-.18)],[0,0,.2,0,.2,w/2,0,w/2],T_,[-F.tx*s*.4,-1,-F.tz*s*.4])
    M.face([at(F,c+s*(w/2+.3),dep+.2,y0-.2),at(F,c,dep+.2,y0+rise-.06),at(F,c,dep+.2,y0+rise+.12),at(F,c+s*(w/2+.3),dep+.2,y0-.02)],[0,0,1,0,1,1,0,1],T_,[F.nx,0,F.nz])
  }}
  const rs=y-gy,m=Math.max(1,Math.round(rs/.17));if(rs>.12)for(let i=0;i<m;i++)box(M,F,c-w/2+.2,c+w/2-.2,dep+.15+.3*i,dep+.15+.3*(i+1),gy-.3,y-rs*(i+1)/(m+1),conc,'flrt')
  if(X){const q=at(F,c,dep*.5,0);box(X,F,c-.14,c+.14,dep*.5-.14,dep*.5+.14,y+h-.42,y+h-.05,glow,'fblrd');P.luci.push({x:q[0],y:y+h-.4,z:q[2],k:'portico'})}
}
// louvred cupola with a weathervane on a ridge
function cupola(P,x,z,tx,tz,y,s,o={}){
  const {M,X}=P,F=frame(x,z,tx,tz),T_=tr(WHITE),h=s*1.5
  box(M,F,-s,s,-s,s,y-1.6,y+.3,T_,'fblr');box(M,F,-s-.1,s+.1,-s-.1,s+.1,y+.3,y+.42,T_,'fblrtd')
  box(M,F,-s*.82,s*.82,-s*.82,s*.82,y+.42,y+.42+h,T_,'fblr')
  for(const G of [F,frame(x,z,-tx,-tz),frame(x,z,tz,-tx),frame(x,z,-tz,tx)]){const e=s*.55,o1=s*.82+.012
    M.face([at(G,-e,o1,y+.6),at(G,e,o1,y+.6),at(G,e,o1,y+.3+h),at(G,-e,o1,y+.3+h)],[0,0,2*e,0,2*e,h-.3,0,h-.3],o.clock?sty(C.TRIM,[.8,.79,.75]):sty(C.SHUTTER,[.55,.55,.52]),[G.nx,0,G.nz],2*e*10,(h-.3)*10)}
  box(M,F,-s-.06,s+.06,-s-.06,s+.06,y+.42+h,y+.56+h,T_,'fblrtd')
  tornio(M,x,z,[[s*1.05,y+.56+h],[s*.95,y+.56+h+s*.5],[s*.6,y+.56+h+s*.95],[.05,y+.56+h+s*1.2]],P.far?6:14,o.dome??tr([.22,.36,.31]))
  if(X){const t=y+.56+h+s*1.2;tube(X,[x,t,z],[x,t+1.1,z],.02,.012,5,iron);box(X,F,-.4,.4,-.008,.008,t+.72,t+.76,iron,'fbtd');box(X,F,.18,.42,-.006,.006,t+.62,t+.88,iron,'fb')}
}
// The bed under a sign on a lawn: a low mound of bark mulch with an uneven edge, mums in two
// colours before and behind the board, a clipped evergreen at each post. (The flowers stood
// in the turf in a row, seven balls.)
function letto(M,X,F,w,s){
  const a=w/2+.45,b=.66,n=18,R=i=>1+.1*Math.sin(2*TAU*i/n+s)+.06*Math.sin(3*TAU*i/n+s*2.3)
  let vuoto=false;const q=(u,o,h)=>{const p=at(F,u,o,0),g=groundAt(p[0],p[2]);if(g==null)vuoto=true;return [p[0],g+h,p[2]]},P=(i,f,h)=>q(Math.cos(TAU*i/n)*a*R(i)*f,Math.sin(TAU*i/n)*b*R(i)*f,h)
  // (what is seen from afar; near by the bark of cortile.js covers it, laid on the slope as it is there)
  const T=sty(C.CORE,[.05,.031,.019],{seed:240}),c=q(0,0,.035),B=[];for(let i=0;i<n;i++)B.push([P(i,1,-.08),P(i+1,1,-.08),P(i+1,.93,0),P(i,.93,0)],[P(i,.93,0),P(i+1,.93,0),P(i+1,.6,.03),P(i,.6,.03)],[P(i,.6,.03),P(i+1,.6,.03),c])
  const gu=(q(1.2,0,0)[1]-q(-1.2,0,0)[1])/2.4,go=q(0,.5,0)[1]-q(0,-.5,0)[1],gx=gu*F.tx+go*F.nx,gz=gu*F.tz+go*F.nz,su=W=>{if(!W)return W;const I=Object.create(W);I.vtx=(p,...r)=>W.vtx([p[0],p[1]+(p[0]-F.ox)*gx+(p[2]-F.oz)*gz,p[2]],...r);return I}
  if(vuoto)return
  terriccio({X:su(X),Y:su(X.Y)},{hash,sty},F,0,0,c[1]-.035,{seed:s,w:2*a,d:2*b})
  for(const v of B)M.face(v,v.flatMap(p=>[p[0],p[2]]),T,[0,1,0])
  const c1=Math.floor(hash(s,3)*5),c2=c1+1+Math.floor(hash(s,8)*3),m=Math.round(3+1.7*w)
  for(let i=0;i<m;i++){const u=-w/2+w*(i+.5)/m+.14*(hash(s+i,4)-.5),p=q(u,(i%2?1:-1)*(.22+.16*hash(s+i,5)),.045);crisantemo(X,p[0],p[1],p[2],.16+.08*hash(s+i,6),.32,hash(s+i,7)<.62?c1:c2,54)}
  for(const e of [-1,1]){const p=q(e*(w/2+.12),.04,.05),r=.2+.05*hash(s+e,9);mum(X,p[0],p[1],p[2],r,.36,sty(C.LEAF,[.05,.095,.045],{seed:40+e}),s+e,90)}
}
// a sign by the road: 'prato' two posts on the grass, 'palo' a lit box on a pole, 'braccio' a board hung from an arm
// Does a pole, a street lamp or a traffic sign stand before a board of width w at d, l, as the
// driver who comes up in his lane sees it?
export const coperto=(Q,d,l,w)=>{
  for(let t=-18;t<=2;t+=2)if(signAt(2*Math.round((d+t)/2))?.side===Math.sign(l))return true
  const p=roadPoint(d,l,0);for(const back of [15,30,45]){const e=roadPoint(d-back,1.9,0),x=p.x-e.x,z=p.z-e.z,n=Math.hypot(x,z);for(const m of Q.pali){const t=((m[0]-e.x)*x+(m[1]-e.z)*z)/(n*n);if(t>.15&&t<.995&&Math.abs((m[0]-e.x)*z-(m[1]-e.z)*x)/n<w*.5*t+.12)return true}}
  return false
}
// metres from a point to an outline
const dista=(p,x,z)=>{let m=1e9;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],ex=p[j][0]-a[0],ez=p[j][1]-a[1],t=clamp(((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1),0,1);m=Math.min(m,Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t))}return m}
export function cartello(...a){poi(a[0],()=>insegna(...a))}
function insegna(P,kind,w,h,r,o={}){
  const {M,X,far,side}=P,dd=P.d+(o.dd??-9)
  // clear of walls, lanes, poles and other boards; the far model reuses the
  // spot. The near edge of the board stays 1.2 m off the edge line, and beside
  // the house it belongs to it stands no nearer to the road than that house.
  // In a village it stands behind the walk; only a sign on a high pole reaches over it
  const orlo=w/2+(kind==='braccio'?.45:.12),passo=d=>accosto(d,side,0)-apron(d,side)>PAVE+2,elle=d=>side*(PAVE+Math.max(o.l??2.9,kind==='palo'?0:orlo+(passo(d)?2.85:1.3))),vicino=(x,z,l)=>limite(P.f)>Math.abs(l)-PAVE-orlo&&dista(P.f.p,x,z)<orlo+(kind!=='palo'&&passo(d)?1.2:3.1),posti=P.f.posti??={};let [d,l]=posti[kind+dd]??[dd,elle(dd)],q=roadPoint(d,l,0)
  if(posti[kind+dd]==null){
    // on the grass if there is any within 25 m, else at the edge of the forecourt; never in a lane,
    // nor on a bank that falls more than a foot and a half from post to post
    const quota=(d,l)=>{const p=roadPoint(d,l,0);return groundAt(p.x,p.z)??1e4},piano=(d,l)=>Math.abs(quota(d,l-w/2)-quota(d,l+w/2))<.45
    // of all spots within 40 m, along the road and up to 4 m further back, the one that poles, lamps and
    // road signs hide least from the lanes; a few metres of way weigh as much as a few hundredths of the board
    const y1=kind==='palo'?(o.up??3.4)+h/2:kind==='braccio'?1.75+h/2:.85+h/2;let best=null
    for(let i=0;i<25;i++)for(const indietro of [0,1.6,3.6]){
      const D=dd+(i%2?1:-1)*3.2*(i+1>>1),A=elle(D)+side*indietro,g=roadPoint(D,A,0),erba=!(posato(g.x,g.z,w/2)||apron(D,side)>.1)
      if(D<8||D>real.length-8||!piano(D,A)||vicino(g.x,g.z,A)||!P.Q.free(g.x,g.z,1.2)||suVia(g.x,g.z,w/2+.2)||!P.Q.messi.every(m=>Math.hypot(m[0]-g.x,m[1]-g.z)>3+w/2))continue
      // (a neighbour's wall closer than a foot and a half to the board: no)
      if([-.5,-.25,0,.25,.5].some(t=>[-.45,.45].some(v=>{const p=roadPoint(D+v,A+(w+.6)*t,0);return murato(p.x,p.z)})))continue
      const k=nascosto(P.Q,D,A,w,y1)+(oscura(D,A,w/2,1)?.5:0)+(recintato(P.Q,D,A,w)?.4:0)+(erba?0:.12)+i*.006+indietro*.012;if(!best||k<best[0])best=[k,D,A]}
    if(best){[,d,l]=best;q=roadPoint(d,l,0)}
    posti[kind+dd]=[d,l];P.Q.messi.push([q.x,q.z,1]);P.Q.tabelle?.push([d,l,w,y1,P.s.t||P.s.k])}
  const y=groundAt(q.x,q.z);if(y==null)return
  const a=heading(d),sopra=X&&(posato(q.x,q.z,.2)||apron(d,side)>.1)?aiuola(M,frame(q.x,q.z,Math.cos(a),Math.sin(a),Math.sin(a),-Math.cos(a)),kind==='palo'?.8:w/2+(kind==='braccio'?.55:.4),kind==='palo'?.8:.75):0,F=frame(q.x,q.z,Math.cos(a),Math.sin(a),Math.sin(a),-Math.cos(a)),B=frame(q.x,q.z,Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a)),T_=tr(o.post??WHITE)
  const y0=y+(kind==='palo'?o.up??3.4:kind==='braccio'?1.75:.85),S=o.lit?cassaS:signS,t=kind==='palo'?.16:.05
  if(kind==='palo'){tube(M,[q.x,y-.3,q.z],[q.x,y0+.1,q.z],.1,.09,far?5:10,steel)}
  else if(kind==='braccio'){box(M,F,-w/2-.28,-w/2-.14,-.07,.07,y-.3,y0+h+.5,T_,'fblrt');box(M,F,-w/2-.4,w/2+.1,-.045,.045,y0+h+.16,y0+h+.25,{...T_,neve:y0+h+.25},'fblrtd');if(X){beam(X,at(F,-w/2-.18,0,y0+h-.35),at(F,-w/2+.35,0,y0+h+.16),.05,T_);for(const e of [-w/2+.15,w/2-.15])box(X,F,e-.01,e+.01,-.01,.01,y0+h,y0+h+.17,iron,'fblr')}}
  else for(const e of [-w/2-.09,w/2+.09]){box(M,F,e-.06,e+.06,-.06,.06,Math.min(y,groundAt(at(F,e,0,0)[0],at(F,e,0,0)[2])??y)-.35,y0+h+.12,T_,'fblr');if(X)tornio(X,at(F,e,0,0)[0],at(F,e,0,0)[2],[[.085,y0+h+.12],[.085,y0+h+.16],[0,y0+h+.28]],4,T_)}
  box(M,F,-w/2-.03,w/2+.03,-t,t,y0-.03,y0+h+.03,{...tr(o.edge??[.3,.3,.3]),neve:y0+h+.03},'lrtd')
  foglio(M,F,-w/2,w/2,t+.004,y0,y0+h,r,S);foglio(M,B,-w/2,w/2,t+.004,y0,y0+h,r,S)
  if(X&&kind==='prato'&&!sopra)letto(M,X,F,w,Math.floor(P.H(33)*50))
  else if(X&&kind==='prato'){for(let i=0;i<7;i++){const u=-w/2+w*(i+.5)/7,c=at(F,u,.5*(i%2?1:-1),0);const g=sopra||groundAt(c[0],c[2]);if(g!=null&&Math.abs(g-y)<.5)crisantemo(X,c[0],g,c[2],.2,.36,i*3+Math.floor(P.H(33)*5),34)}}
  if(o.lit)P.luci.push({x:q.x,y:y0,z:q.z,k:'insegna'})
}
// lettering must read from a moving car: cream or near black where the two
// colours of the scheme are too close
const lume=c=>Math.cbrt(.21*c[0]+.72*c[1]+.07*c[2])
const leggibile=(ink,bg)=>Math.abs(lume(ink)-lume(bg))>.3?ink:lume(bg)<.62?[.84,.76,.55]:[.05,.045,.04]
// what a small hanging sign says of a long name: all of it if two lines hold it, else whole words, none left dangling
const corto=t=>{const w=t.split(' ');let r=w[0];if(Math.max(...(spezza(t)||[t]).map(q=>q.length))<17)return t;for(let i=1;i<w.length;i++){const a=w.slice(0,i+1).join(' ');if(a.length>21)break;r=a}while(/ (&|and|of|on|the|at|-|·)$/i.test(r))r=r.replace(/ \S+$/,'');return r}
const firma=(P,w,h,o={})=>P.atl.put('b:'+(P.s.t||'')+(P.s.s||'')+w.toFixed(1)+(o.id||''),w,h,tavola(P.s.t||'',o.nosub?null:P.s.s,o.bg&&o.ink?{...o,ink:leggibile(o.ink,o.bg)}:o))

// ---- the main-street shop: display windows between pilasters, a recessed
// door, transom lights, a sign fascia under a cornice, painted upper floor
const perVia=(P,F)=>{const verso=F.tx*Math.sin(heading(P.d))-F.tz*Math.cos(heading(P.d))>0;return P.s.fila.slice().sort((a,b)=>verso?a[2]-b[2]:b[2]-a[2])}
function vetrine(P,F,len,o={}){
  const {floor:y,H,s}=P,n=Math.max(1,Math.round(len/7.2)),holes=[],U=len/n
  // what the windows show follows from the name over them
  const fila=s.fila&&perVia(P,F),che=i=>{const q=fila?fila[Math.floor((i+.5)*fila.length/n)]:[s.t||'',s.s||''];return mostra((q[0]||'')+' '+(q[1]||''),...at(F,(i+.5)*U,0,0).filter((_,k)=>k!==1))}
  P.porte=[];P.vetri=[]
  for(let i=0;i<n;i++){
    const a=U*i+.42,b=U*(i+1)-.42,w=b-a,dw=1.05
    const door=w<4.2?b-dw-.05:a+w/2-dw/2
    holes.push({u0:door,u1:door+dw,v0:y,v1:y+2.3,kind:'door',style:1,depth:.85,casing:false,col:P.s.c?.[2]});P.porte.push(door+dw/2)
    for(const [p,q] of [[a,door-.22],[door+dw+.22,b]]){
      if(q-p<.9)continue
      holes.push({u0:p,u1:q,v0:y+.62,v1:y+2.42,kind:'shop',style:che(i)+(P.vetri.length&&H(i+30)<.45?1:0),depth:.14,casing:false,sash:o.sash??[.05,.05,.05]});P.vetri.push([p,q])
      holes.push({u0:p,u1:q,v0:y+2.56,v1:y+2.96,kind:'shop',style:che(i),depth:.1,casing:false,sash:o.sash??[.05,.05,.05]})
    }
  }
  return holes
}
function negozio(P,F,len,o={}){ // the woodwork and fittings on that front
  const {M,X,far,floor:y,H,s}=P,[wall,trim,acc]=P.col,T_=tr(trim),A_=tr(acc),yb=y+3.08,hb=.72
  box(M,F,.05,len-.05,0,.13,yb,yb+hb,A_,'flrd');box(M,F,-.06,len+.06,0,.36,yb+hb,yb+hb+.12,T_,'flrtd')
  // a row of shops under one roof: a board for each, in the order they stand along the road
  if(s.fila){const v=perVia(P,F),n=v.length
    v.forEach(([t,sub],i)=>{const c=len*(i+.5)/n,w=Math.min(len/n-.5,Math.max(2.6,t.length*.3+.5)),po=/post office/i.test(t),bg=po?[.74,.73,.69]:i%2?trim:acc,ink=po?[.022,.024,.022]:leggibile(i%2?acc:trim,bg);foglio(M,F,c-w/2,c+w/2,.15,yb+.04,yb+hb-.13,P.atl.put('fila'+t,w,hb-.17,tavola(t,sub,{bg,ink,bord:po?[.045,.13,.08]:ink,font:po?SERIF:[SERIF,SLAB,SANS][i%3]})))})}
  // (a shop with a porch has its name on the porch, once)
  else if(s.t&&!s.porch){const w=Math.min(len-.7,Math.max(2.4,(s.t.length*.36+(s.s?0:.4)))),c=len/2;foglio(M,F,c-w/2,c+w/2,.15,yb+.04,yb+hb-.13,firma(P,w,hb-.17,{bg:acc,ink:trim,bord:trim,font:[SERIF,SLAB,SANS][Math.floor(H(41)*3)]}))}
  if(far)return
  box(M,F,.0,len,0,.22,yb+hb-.1,yb+hb,T_,'fd')
  // where the street falls away along the front, the lower doors have steps
  if(!s.porch)for(const c of P.porte){
    const g=Math.min(...[-.5,0,.5].map(e=>{const q=at(F,c+e,.4,0);return (groundAt(q[0],q[2])??y)+(posato(q[0],q[2])?.09:.02)})),h=y-g;if(h<.24||h>1.6)continue
    P.k.scalini(M,X,F,c,y,g,P.seed)}
  const n=Math.max(1,Math.round(len/7.2)),U=len/n
  for(let i=0;i<=n;i++){const u=i===0?.17:i===n?len-.17:U*i;box(M,F,u-.17,u+.17,0,.1,y-.02,yb,T_,'flr');box(M,F,u-.2,u+.2,0,.14,y-.02,y+.32,A_,'flrt');box(M,F,u-.2,u+.2,0,.15,yb-.2,yb,T_,'flrd');if(X&&P.k.fa)P.k.fa.lesena(P.k.strati(null,X,F,u,0),P.k,F,u,0,y,{h:yb-y,w:.34,dep:.1,piede:.32,testa:.2,col:trim,tipo:H(43)<.5?0:1,seed:Math.floor(H(44)*200)+i,g:P.gf})}
  for(const [a,b] of P.vetri){
    // bulkhead panels, stall sill, mullions
    box(M,F,a,b,0,.05,y+.03,y+.56,tr(acc),'ft');box(M,F,a-.03,b+.03,-.02,.1,y+.56,y+.62,T_,'flrtd')
    const m=Math.max(1,Math.round((b-a)/1.7)),V=X&&P.k.fa;if(V)V.vetrina(P.k.strati(null,X,F,(a+b)/2,0),P.k,F,(a+b)/2,0,y,{w:b-a,n:m,m:.06,y0:.62,h:1.8,sopra:2.56,hs:.4,dep:.14,zb:.56,zs:.62,db:.05,ps:.1,eb:0,es:.03,oc:-.02,col:acc,trim,sash:o.sash??[.05,.05,.05],seed:Math.floor(H(45)*200),g:P.gf})
    for(let i=0;i<m;i++){const u0=a+(b-a)*i/m+.1,u1=a+(b-a)*(i+1)/m-.1;if(!V){box(M,F,u0,u1,.05,.065,y+.12,y+.48,T_,'flrtd');box(M,F,u0+.07,u1-.07,.064,.067,y+.18,y+.42,A_,'f')}if(i)box(M,F,a+(b-a)*i/m-.03,a+(b-a)*i/m+.03,-.13,-.02,y+.62,y+2.42,T_,'flr')}
    box(M,F,a,b,-.1,.03,y+2.42,y+2.56,T_,'ftd');box(M,F,a,b,-.02,.05,y+2.96,yb,T_,'fd')
  }
  if(!X)return
  const lamps=Math.max(2,Math.round(len/3.4));for(let i=0;i<lamps;i++)collo(X,F,len*(i+.5)/lamps,yb+hb+.14,P)
  P.vetri.forEach(([a,b],i)=>{
    const c=(a+b)/2;if(b-a>1.4){const q=at(F,c,.3,0);P.luci.push({x:q[0],y:y+1.7,z:q[2],k:'vetrina',dir:[F.nx,F.nz]})}
    if(i===0){const r=P.atl.put('open'+(H(8)<.6),.62,.26,(g,W,h)=>{riga(g,'OPEN','700 %px "Arial Rounded MT Bold", Arial, sans-serif',W/2,h/2,W*.9,h*.8,H(8)<.6?'#ff4128':'#3fd0ff')},220),m=Math.max(1,Math.round((b-a)/1.7)),c=a+(b-a)*((m>>1)+.5)/m;foglio(X,F,c-.31,c+.31,-.1,y+1.75,y+2.01,r,neonS)}
    else if(b-a>1.3){const r=P.atl.put('foglio'+(i%4),.42,.56,(g,W,h)=>{g.fillStyle=['#e9e2cc','#f3f0e6','#d9b64a','#b9cfd6'][i%4];g.fillRect(0,0,W,h);g.fillStyle=['#7b1f18','#24415e','#3a2a12','#1d3b2a'][i%4];g.fillRect(W*.1,h*.08,W*.8,h*.16);for(let q=0;q<6;q++)g.fillRect(W*.14,h*(.34+.09*q),W*(.4+.3*hash(q,i)),h*.025);usura(g,W,h,.6,i)},190);foglio(X,F,a+.16,a+.5,-.105,y+1.2,y+1.66,r)}
  })
  // (the canvas stands in the M level: in the near one alone half of it was a grid from 62 m on)
  if(o.awning){const aw=sty(C.AWNING,acc,{seed:H(9)<.6?255:0}),K=P.k;for(const [a,b] of P.vetri){const y1=y+2.98
    if(K.fa){K.fa.tenda(K.strati(M,X,F,(a+b)/2,.6),K,F,(a+b)/2,0,y1,{w:Math.round((b-a+.2)*4)/4,alt:.62,sporto:1.12,vol:.24,col:acc,righe:aw.seed>.5,seed:Math.floor(H(9)*200)});continue}
    X.face([at(F,a-.1,.03,y1),at(F,b+.1,.03,y1),at(F,b+.1,1.15,y1-.62),at(F,a-.1,1.15,y1-.62)],[a,0,b,0,b,1.3,a,1.3],aw,[F.nx,1,F.nz]);X.face([at(F,a-.1,.03,y1-.02),at(F,b+.1,.03,y1-.02),at(F,b+.1,1.15,y1-.64),at(F,a-.1,1.15,y1-.64)],[a,0,b,0,b,1.3,a,1.3],aw,[-F.nx,-1,-F.nz])
    box(X,F,a-.1,b+.1,1.14,1.16,y1-.84,y1-.62,aw,'fb')}}
  // a blade sign on a bracket, October at the door
  // (at the end where no neighbour stands forward of the front, above an awning, not under a porch)
  const chiuso=u=>[.5,1.2].some(o=>[-1.4,-.7,.7,1.4].some(k=>{const q=at(F,u+k,o,0);return murato(q[0],q[2])})),lato=[.35,len-.35].find(u=>!chiuso(u))
  // (a marina has its name on two posts by the road and over the door: no third time)
  if(s.t&&!s.fila&&!s.porch&&s.k!=='marina'&&lato&&H(10)<.75){const u=lato,w=.95,h=.62,by=y+(o.awning?3.04:2.55),G=frame(...at(F,u,.2+w/2,0).filter((_,i)=>i!==1),F.nx,F.nz,F.tx,F.tz),G2=frame(G.ox,G.oz,F.nx,F.nz,-F.tx,-F.tz),r=P.atl.put('lama'+s.t,w,h,tavola(corto(s.t),null,{bg:trim,ink:leggibile(acc,trim),bord:acc}))
    const K=P.k,o_={w:w+.08,h:h+.08,sporto:w+.33,col:trim,seed:P.seed%200},q=K.fa.insegna.faccia(o_),yb_=by+h+.12,cu=(q.o0+q.o1)/2-.2-w/2;K.fa.insegna(K.strati(X,X,F,u,.5,1),K,F,u,0,yb_,o_);foglio(X,G,cu-w/2,cu+w/2,q.s+.011,yb_+q.y0+.04,yb_+q.y1-.04,r);foglio(X,G2,-cu-w/2,-cu+w/2,q.s+.011,yb_+q.y0+.04,yb_+q.y1-.04,r)}
  // (what stands before the front stands on the paving, which has the fall of the street: real-yard.js)
  const giu=q=>s.porch?y:(groundAt(q[0],q[2])??y-.1)+(posato(q[0],q[2])?.09:.02)
  const door=P.porte[0],q=at(F,door+1.05,.55,0),q2=at(F,door-1.05,.55,0),b2=giu(q2)
  if(H(11)<.7){granturco(X,q[0],giu(q),q[2],H(12));for(let i=0;i<3;i++){const z=at(F,door+1.4+.36*i,.6+.18*(i%2),0);zucca(X,z[0],giu(z),z[2],.13+.07*H(13+i),H(16+i))}}
  if(H(17)<.6)tornio(X,q2[0],q2[2],[[.16,b2],[.24,b2+.42],[.26,b2+.46],[.2,b2+.46]],10,tr([.32,.13,.07])),crisantemo(X,q2[0],b2+.4,q2[2],.32,.42,H(18)*5,56)
  if(len>8&&H(19)<.6)panca(X,F,len*.78,.45,giu(at(F,len*.78,.45,0)))
  // and what the trade carries out in the morning: apples, tables, a rail of shirts, rakes and snow shovels (soglia.js), clear of all that
  if(X&&P.k.strati){const v=s.fila&&perVia(P,F),pieno=[];if(H(11)<.7)pieno.push([door+.6,door+2.5]);if(H(17)<.6)pieno.push([door-1.4,door-.7]);if(len>8&&H(19)<.6)pieno.push([len*.78-1,len*.78+1])
    apparecchia(P.k.strati(M,X,F,len/2,.6),P.k,F,v?v.map((q,i)=>[len*i/v.length,len*(i+1)/v.length,(q[0]||'')+' '+(q[1]||'')]):[[0,len,(s.t||'')+' '+(s.s||'')]],(u,o)=>giu(at(F,u,o,0)),{seed:P.seed%200,atl:P.atl,porte:P.porte,occupato:pieno,fondo:s.porch?2:9})}
}
function bottega(P){
  const {s,H,far,M,X,k}=P,[cw,ct,ca]=P.col=s.c||[tinte.bianco,tinte.bianco,tinte.bosco],brick=s.mat==='brick',gable=s.roof==='gable'
  pianta(P,gable&&P.parts[0].hv>3.4&&H(1)<.6?'gable':null)
  const two=!s.porch&&P.A>140&&(!gable||H(2)<.5),y=P.floor,top=y+(two?7.15:gable?3.95:4.5),{F,len}=P
  const S=brick?sty(L.BRICK,[1,.92,.88],{g:P.gf,e:top,seed:P.seed%255}):sty(H(3)<.75||gable?L.CLAP:L.SHIP,cw,{paint:1,g:P.gf,e:top,seed:(P.seed*3)%180})
  ctxOf(P,{trim:ct,sash:H(4)<.6?ct:ca,door:ca,wall:S,roof:gable?sty(H(5)<.4?L.METAL:L.SLATE,H(5)<.4?ca.map(v=>v*.9+.02):[.2,.19,.18],{paint:1,seed:9}):sty(C.ROOFING,[.2,.2,.2]),gutter:ct,winStyle:H(6)<.5?1:0})
  const hs=P.parts.map((R,i)=>i&&R.hu*R.hv<P.parts[0].hu*P.parts[0].hv*.4?Math.min(top,y+3.6):top)
  corpo(P,S,brick?sty(L.CONCRETE,[1,1,1],{g:P.gf-.3,e:y}):sasso({g:P.gf-.3,e:y}),hs,(w,j,i,g)=>{
    if(i===0&&j===P.front)return [...vetrine(P,F,len),...(two?finestre(.5,len-.5,y+4.05,{w:.98,h:1.75,sill:.62,pitch:2.45,trim:ct}):[])]
    return [...(H(50+j+i*4)<.65?finestre(g.u0+.8,g.u1-.8,y,{pitch:3.6,w:.9,h:1.5,sill:1}):[]),...(two&&hs[i]===top?finestre(g.u0+.8,g.u1-.8,y+4.05,{pitch:3.2,w:.9,h:1.6,sill:.62}):[])]
  },gable?{}:{sopra:.55})
  P.parts.forEach((R,i)=>{
    if(gable){const rf=k.gableRoof(M,R,hs[i],i?.6:.72,P.C,{eave:.35,rake:.32,returns:!i,attic:true,gutter:true});R.ridge=rf;return}
    k.flatRoof(M,anello(R),hs[i],P.C,{parapet:i?.35:.95,coping:ct})
  })
  // bracketed cornice in the trim colours along the parapet of the front
  if(!gable){
    box(M,F,-.1,len+.1,0,.5,top+.72,top+.86,tr(ct),'flrtd');box(M,F,-.05,len+.05,0,.12,top+.02,top+.72,tr(ca),'flrd')
    if(!far){box(M,F,-.05,len+.05,0,.24,top+.58,top+.72,tr(ct),'fd');const n=Math.max(3,Math.round(len/.95));for(let i=0;i<=n;i++){const u=.1+(len-.2)*i/n;box(M,F,u-.06,u+.06,.12,.42,top+.4,top+.72,tr(ct),'flrd');box(M,F,u-.05,u+.05,.12,.22,top+.12,top+.4,tr(ct),'flrd')}
      if(two)for(const c of fila(.5,len-.5,2.45,.98)){box(M,F,c-.68,c+.68,.02,.18,y+6.5,y+6.62,tr(ca),'flrtd');box(M,F,c-.62,c+.62,.02,.07,y+6.46,y+6.78,tr(ca),'f')}}
  }
  if(s.porch){portico(P,F,.1,len-.1,2.3,{roof:gable?P.C.roof:sty(L.METAL,[.2,.06,.045],{paint:1}),deck:sty(L.LUMBER,[.205,.19,.16],{paint:1})});const w=Math.min(len-.6,4.6);foglio(M,F,len/2-w/2,len/2+w/2,2.75,y+2.95,y+3.7,firma(P,w,.75,{bg:ca,ink:ct,bord:ct,font:SLAB}));box(M,F,len/2-w/2-.04,len/2+w/2+.04,2.69,2.745,y+2.91,y+3.74,tr(ct),'lrtd');box(M,F,len/2-w/2-.04,len/2+w/2+.04,2.69,2.745,y+2.91,y+3.74,sty(L.LUMBER,[.3,.25,.2],{seed:5}),'b');P.porch=1} // bare boards behind
  negozio(P,F,len,{awning:!s.porch&&H(7)<.5})
  if(s.fila){prato(P,{o:1.1,u:.96,h:7.5});if(X)buca(P,F,len*.9,.7)}
  camino(P)
  if(X&&s.porch){ghiaccio(P,F,len-1.1,.45);panca(X,F,1.6,.4,y);for(let i=0;i<7;i++)box(X,F,2.8+i*.05,3.4-i*.03,.15,.5,y+.12*i,y+.12*i+.11,sty(C.LOGS,[1,1,1]),'fblrt')}
}
// the merchandiser with ICE on its door
function ghiaccio(P,F,u,o){const {X,floor:y}=P;if(!X)return;if(P.k){ghiacciaia({M:P.M,X,Y:X.Y},P.k,F,u,o-.42,y,{seed:P.seed%60,atl:P.atl});return}
  box(X,F,u-.65,u+.65,o-.35,o+.35,y+.14,y+1.85,tr([.6,.62,.63]),'fblrt');box(X,F,u-.62,u+.62,o-.32,o+.32,y,y+.14,iron,'fblr');const r=P.atl.put('ice',1.1,.5,(g,W,H)=>{g.fillStyle='#e8eef2';g.fillRect(0,0,W,H);riga(g,'ICE',FAT,W/2,H/2,W*.9,H*.86,'#1c5a9c');usura(g,W,H,.5,3)});foglio(X,F,u-.55,u+.55,o+.356,y+1.3,y+1.78,r)
  for(const e of [-1,1]){const q=at(F,u+e*.65,o,0),G=frame(q[0],q[2],-e*F.nx,-e*F.nz,e*F.tx,e*F.tz);foglio(X,G,-.33,.33,.006,y+1.42,y+1.72,r);box(X,G,-.33,.33,0,.004,y+.3,y+.46,tr([.05,.13,.3]),'f')}
  box(X,F,u-.6,u-.02,o+.35,o+.37,y+.15,y+1.25,tr([.7,.72,.73]),'ftlr');box(X,F,u+.02,u+.6,o+.35,o+.37,y+.15,y+1.25,tr([.7,.72,.73]),'ftlr')}
// roof furniture: brick stack, vents, condensers
function camino(P){const {M,X,far,k,R,H}=P,P2=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v],c=P2(R.hu*(H(70)-.5)*1.2,R.hv*.35*(H(71)<.5?1:-1)),F=frame(c[0],c[1],R.tx,R.tz),t=(R.ridge??R.top+1)+.85
  // (it stands before the sky: in the near level alone it melted away from 62 m on)
  box(M,F,-.3,.3,-.38,.38,R.top-.4,t,sty(L.BRICK,[1,.9,.85],{g:R.top-2,e:t+1}),'fblr')
  if(far)box(M,F,-.36,.36,-.44,.44,t,t+.12,tr([.42,.41,.39]),'fblrt')
  else k.fa.comignolo(k.strati(M,X,F,0,0,1),k,F,0,0,t,{a:.3,b:.38,n:2,mat:L.BRICK,col:[1,.9,.85],seed:Math.floor(P.seed)%229})}

// a paved lot from the front wall out to the road, column by column, ending
// where another building stands in between; stalls along the front, some taken
function piazzale(P,o={}){
  if(P.far)return
  const {F,len,G,Q,H}=P,b=o.side??8,c0=at(F,len/2,0,0),near=real.footprints.filter(f=>f!==P.f&&f.p.some(q=>Math.hypot(q[0]-c0[0],q[1]-c0[2])<110)).map(f=>f.p)
  const chiuso=(x,z)=>near.some(p=>{let ins=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],c=p[j];if((a[1]>z)!==(c[1]>z)&&x<(c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0])ins=!ins
    const ex=c[0]-a[0],ez=c[1]-a[1],t=clamp(((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1),0,1);if(Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t)<2.4)return true}return ins})
  // the front line of an L shaped house may hang in the air: no lot there
  if(P.f.p.every((q,i)=>{const s=P.f.p[(i+1)%P.f.p.length],ex=s[0]-q[0],ez=s[1]-q[1],t=clamp(((c0[0]-q[0])*ex+(c0[2]-q[1])*ez)/(ex*ex+ez*ez||1),0,1);return Math.hypot(c0[0]-q[0]-ex*t,c0[2]-q[1]-ez*t)>6}))return
  const n=Math.max(2,Math.round((len+2*b)/2.6)),U=i=>-b+(len+2*b)*i/n,ends=[],giunto=[]
  for(let i=0;i<=n;i++){let v=.2,ok=false;while(v<85){const q=at(F,U(i),v+.6,0);if(nearestD(q[0],q[2]).dist<PAVE+.55){ok=true;break}if(chiuso(q[0],q[2]))break;v+=.6}ends.push(v);giunto.push(ok)}
  const apri=(i0,i1)=>{const ds=[i0,i1].map(i=>{const q=at(F,U(i),ends[i]+.6,0);return nearestD(q[0],q[2]).d}).sort((x,y)=>x-y),[x,y]=ds,w=y-x;if(w<9)Q.varchi.push([x,y,P.side]);else if(w<30)Q.varchi.push([(x+y)/2-4.5,(x+y)/2+4.5,P.side]);else Q.varchi.push([x+3,x+12,P.side],[y-12,y-3,P.side])}
  if(!o.max)for(let i=0;i<=n;i++)if(giunto[i]){let j=i;while(j<n&&giunto[j+1])j++;if(j>i)apri(i,j);i=j}
  // a shallow lot far from the road: one drive, 8 m wide, where the way is shortest
  let via=-9;if(o.max){let best=1e9;for(let i=0;i+3<=n;i++)if(giunto[i]&&giunto[i+1]&&giunto[i+2]&&giunto[i+3]){const e=Math.max(...ends.slice(i,i+4));if(e<best){best=e;via=i}}if(via>=0)apri(via,via+3)}
  const fine=(i,k)=>o.max&&!(i>=via&&i<via+3)?Math.min(ends[k],o.max):ends[k]
  const tar=sty(C.TAR,[1,1,1]),y=(u,v)=>{const q=at(F,u,v,0),g=groundAt(q[0],q[2]);return g==null?null:[q[0],g+.09,q[2]]}
  for(let i=0;i<n;i++){const e0=fine(i,i),e1=fine(i,i+1);if(Math.min(e0,e1)<3)continue
    const m=Math.max(1,Math.ceil(Math.max(e0,e1)/2.6)),V=(e,j)=>.2+(e-.2)*j/m
    for(let j=0;j<m;j++){const q=[[U(i),V(e0,j)],[U(i+1),V(e1,j)],[U(i+1),V(e1,j+1)],[U(i),V(e0,j+1)]],p=q.map(v=>y(...v));if(p.some(v=>!v)||Math.max(...p.map(v=>v[1]))-Math.min(...p.map(v=>v[1]))>1.1)continue
      posa(p.map(v=>[v[0],v[2]]));G.face(p,q.flatMap(([u,v])=>[u+F.ox,v]),tar,[0,1,0])}}
  // stalls: white lines square to the front, cars nose in
  const s0=o.walk??1.9,L_=5,w=2.75,m=Math.floor((len-.6)/w),u0=(len-m*w)/2,riga_=tr([.5,.5,.47]),largo=u=>{const i=clamp(Math.floor((u+b)/(len+2*b)*n),0,n-1);return Math.min(ends[i],ends[i+1])>=s0+L_+3}
  for(let i=0;i<=m;i++){const u=u0+i*w;if(!largo(u))continue;const p=[[u-.05,s0],[u+.05,s0],[u+.05,s0+L_],[u-.05,s0+L_]].map(v=>y(...v));if(p.some(v=>!v))continue;G.face(p.map(v=>[v[0],v[1]+.014,v[2]]),[0,0,.1,0,.1,L_,0,L_],riga_,[0,1,0])
    if(i<m&&largo(u+w)&&H(400+i)<(o.busy??.4)){const c=y(u+w/2,s0+L_/2);if(c)Q.cars.push({x:c[0],y:c[1],z:c[2],yaw:Math.atan2(-F.nx,F.nz)+(H(430+i)<.2?Math.PI:0),busy:1})}}
}
// how far the front stands inside the centre of the footprint
const R_=P=>{const m=at(P.F,P.len/2,0,0);return Math.hypot(m[0]-P.B.x,m[2]-P.B.z)}
// the apron round a fuel canopy
function intorno(P,F,hu,hv,m=6){
  const {G,Q}=P,tar=sty(C.TAR,[1,1,1]),n=Math.round((2*hu+2*m)/2.6),k=Math.round((2*hv+2*m)/2.6),y=(u,v)=>{const q=at(F,u,v,0),g=groundAt(q[0],q[2]);return g==null||nearestD(q[0],q[2]).dist<PAVE+.5?null:[q[0],g+.085,q[2]]};void Q
  for(let i=0;i<n;i++)for(let j=0;j<k;j++){const U=i=>-hu-m+(2*hu+2*m)*i/n,V=j=>-hv-m+(2*hv+2*m)*j/k,q=[[U(i),V(j)],[U(i+1),V(j)],[U(i+1),V(j+1)],[U(i),V(j+1)]],p=q.map(v=>y(...v));if(p.some(v=>!v)||Math.max(...p.map(v=>v[1]))-Math.min(...p.map(v=>v[1]))>1.1)continue;posa(p.map(v=>[v[0],v[2]]));G.face(p,q.flatMap(([u,v])=>[u+F.ox,v]),tar,[0,1,0])}
}
// ---- garages: block walls, overhead doors, one bay open on a lit shop
function officina(P){
  const {s,H,far,M,X,k}=P,[cw,ct,ca]=P.col=s.c;pianta(P,s.old||P.R?.hu?'long':null,.1)
  const {F,len,floor:y}=P,dealer=s.dealer,top=y+(dealer?5.2:4.5),bw=3.15,off=dealer?len*.5:Math.min(5.2,len*.36),n=Math.max(1,Math.floor((len-off-.6)/(bw+.75)))
  const S=sty(dealer?L.METAL:L.BLOCK,cw,{paint:1,g:P.gf,e:top,seed:(P.seed*2)%255});ctxOf(P,{trim:ct,sash:[.1,.1,.1],door:ca,wall:S,roof:sty(C.ROOFING,[.2,.2,.2])})
  const bays=[];for(let i=0;i<n;i++){const c=off+.3+(len-off-.6)*(i+.5)/n;bays.push([c-bw/2,c+bw/2])}
  const open=n>1&&!far?Math.floor(H(5)*n):-1
  corpo(P,S,sty(L.CONCRETE,[1,1,1]),P.parts.map((_,i)=>i?top-.9:top),(w,j,i,g)=>{
    if(i===0&&j===P.front){
      const h=bays.map(([a,b],q)=>q===open?{u0:a,u1:b,v0:y,v1:y+3.2,kind:'bay',custom:aperto(P)}:{u0:a,u1:b,v0:y,v1:y+3.2,kind:'bay',style:4,col:s.old?[.66,.66,.62]:ca})
      if(dealer){const m=Math.max(2,Math.round(off/3));for(let q=0;q<m;q++)h.push({u0:.4+(off-.7)*q/m+.05,u1:.4+(off-.7)*(q+1)/m-.05,v0:y+(q===1?0:.3),v1:y+3.4,kind:'shop',style:69,casing:false,depth:.12,sash:[.12,.12,.12]})}
      else h.push({u0:1.6,u1:2.6,v0:y,v1:y+2.15,kind:'door',style:1,col:ca},{u0:Math.min(3.1,off-1.3),u1:off-.25,v0:y+.85,v1:y+2.2,kind:'shop',style:70,depth:.12,sash:[.12,.12,.12]})
      return h}
    return H(60+j)<.7?finestre(g.u0+1,g.u1-1,y,{pitch:3.4,w:1.3,h:.9,sill:1.6,style:2,sash:[.3,.3,.29]}):[]
  },{bare:1})
  P.parts.forEach((R,i)=>k.flatRoof(M,anello(R),i?top-.9:top,P.C,{parapet:i?.3:.75,coping:[.45,.45,.43]}))
  // the painted band and the name across the parapet
  box(M,F,-.02,len+.02,0,.03,top-.55,top-.25,tr(ca),'ftd');box(M,F,-.02,len+.02,0,.025,y,y+.5,tr(ca.map(v=>v*.8)),'ft')
  if(s.t){const w=Math.min(len*.62,6.5),h=.95;box(M,F,len/2-w/2-.05,len/2+w/2+.05,0,.09,top-.18,top+.87,tr(ct),'flrt');foglio(M,F,len/2-w/2,len/2+w/2,.11,top-.13,top+.82,firma(P,w,h,{bg:dealer?[.7,.7,.68]:WHITE,ink:ca,font:dealer?FAT:SLAB,bord:ca,worn:s.old?2.2:1}))}
  if(!s.old||dealer)cartello(P,'palo',2.1,1.25,firma(P,2.1,1.25,{id:'p',bg:WHITE,ink:ca,bord:ca,font:SANS}),{lit:dealer,dd:-len*.6-3})
  if(!X)return
  for(const [a,b] of bays)parete(X,F,(a+b)/2,y+3.5,P);collo(X,F,len/2-1.2,top+.9,P);collo(X,F,len/2+1.2,top+.9,P)
  const q=(u,o)=>{const c=at(F,u,o,0);return [c[0],groundAt(c[0],c[2])??y,c[2]]}
  if(!dealer){gomme(X,...q(off-.1,.5),4);gomme(X,...q(off+.0,1.2),3);gomme(X,...q(len+.6,-.6),5);gomme(X,...q(len+.7,-1.4),2);fusto(X,...q(len+.5,-2.6),[.05,.1,.3]);fusto(X,...q(len+.6,-3.3),[.35,.06,.03])
    // a drinks machine by the office door, against the wall (it stood in the open past the corner)
    if(off>4.5)box(X,F,2.68,2.96,0,.05,y+1,y+1.5,tr([.7,.68,.6]),'ftlr')
    const v=P.atl.put('bibite',.9,1.7,bibite,290)
    // (level with the forecourt before it, on a slab of its own where the ground falls away)
    {const a=.42,b=1.32,e=[a,(a+b)/2,b].flatMap(u=>[q(u,.4)[1],q(u,.8)[1]]),z=Math.max(y,...e.map(v=>v+.09)),giu=Math.min(...e);if(giu<z-.12)box(X,F,a-.08,b+.08,.02,.88,giu-.1,z,sty(L.CONCRETE,[.9,.88,.84]),'flrt')
      box(X,F,a,b,.05,.72,z+.06,z+1.77,tr([.09,.095,.1]),'blrt');box(X,F,a+.02,b-.02,.08,.7,z-.02,z+.06,tr([.03,.03,.03]),'flr');box(X,F,a,b,.735,.8,z+.06,z+1.77,tr([.34,.045,.035]),'fblrt');foglio(X,F,a+.02,b-.02,.806,z+.08,z+1.75,v,cassaS)}}
  for(const [a,b] of bays)for(const u of [a-.22,b+.22]){const c=q(u,.35);tornio(X,c[0],c[2],[[.075,c[1]-.1],[.075,c[1]+.95],[.05,c[1]+1.02],[0,c[1]+1.04]],8,tr([.62,.42,.03]))}
}
// The front of a drinks machine: five lit shelves of bottles behind glass, the price tags under
// them, on the right the display, the keys, the slots for bills and coins, below the flap.
function bibite(g,W,H){
  const r=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x*W,y*H,w*W,h*H)}
  r('#a81d17',0,0,1,1);r('#7c120e',0,.965,1,.035);r('#c92a20',0,0,1,.105);riga(g,'COLD DRINKS',SANS,W/2,H*.055,W*.84,H*.062,'#fff')
  r('#1a2026',.05,.12,.69,.66);const L=g.createLinearGradient(W*.05,0,W*.74,0);L.addColorStop(0,'rgba(236,244,255,.95)');L.addColorStop(.07,'rgba(226,238,255,.42)');L.addColorStop(.5,'rgba(214,230,250,.2)');L.addColorStop(.93,'rgba(226,238,255,.42)');L.addColorStop(1,'rgba(236,244,255,.95)');g.fillStyle=L;g.fillRect(W*.05,H*.12,W*.69,H*.66)
  const K=['#5a120e','#c4351f','#2867a4','#357f45','#cf9b22','#5f3780','#dedacb']
  for(let i=0;i<5;i++){const y=.245+.128*i
    for(let j=0;j<7;j++){const c=K[(i*3+(j>>1))%7],x=.075+.0945*j,k=i>3?.075:.1;r(c,x,y-k*.8,.068,k*.8);r(c,x+.02,y-k,.028,k*.24);r('#f2f0ea',x+.02,y-k-.004,.028,.007);r('rgba(255,255,255,.8)',x,y-k*.52,.068,k*.2);r('rgba(255,255,255,.4)',x+.01,y-k*.78,.011,k*.74);r('rgba(0,0,0,.3)',x+.056,y-k*.8,.012,k*.8)}
    r('#aeb5ba',.05,y,.69,.008);for(let j=0;j<7;j++)r('#f6f1dc',.082+.0945*j,y+.0095,.05,.011)}
  const V=g.createLinearGradient(W*.05,H*.12,W*.62,H*.78);V.addColorStop(0,'rgba(255,255,255,.16)');V.addColorStop(.32,'rgba(255,255,255,.03)');V.addColorStop(.33,'rgba(255,255,255,.13)');V.addColorStop(.5,'rgba(255,255,255,0)');g.fillStyle=V;g.fillRect(W*.05,H*.12,W*.69,H*.66)
  r('#16181b',.78,.12,.17,.66);r('#59d07a',.8,.155,.13,.026);for(let i=0;i<4;i++)for(let j=0;j<3;j++)r('#c3c8cc',.803+.046*j,.205+.032*i,.036,.022)
  r('#2f3439',.8,.36,.13,.06);r('#070809',.815,.385,.1,.009);r('#3f8fd0',.8,.44,.13,.035);r('#2f3439',.83,.5,.07,.04);r('#070809',.86,.507,.008,.026);r('#0a0b0c',.82,.7,.09,.05)
  r('#0c0d0f',.09,.825,.6,.095);r('#23272b',.1,.832,.58,.05);riga(g,'PUSH',SANS,W*.39,H*.857,W*.2,H*.026,'#9aa0a5')
}
// an open bay: a lit concrete room with a lift, tool chest and bench
const aperto=P=>(M,F,h)=>{const d=5.5,{u0,u1,v0,v1}=h,wl=sty(L.BLOCK,[.34,.34,.32],{paint:1}),dk=tr([.05,.05,.05]),X=P.X||M
  M.face([at(F,u0,-d,v0),at(F,u1,-d,v0),at(F,u1,-d,v1),at(F,u0,-d,v1)],[u0,v0,u1,v0,u1,v1,u0,v1],wl,[F.nx,0,F.nz])
  for(const [u,s] of [[u0,1],[u1,-1]])M.face([at(F,u,0,v0),at(F,u,-d,v0),at(F,u,-d,v1),at(F,u,0,v1)],[0,v0,d,v0,d,v1,0,v1],wl,[F.tx*s,0,F.tz*s])
  M.face([at(F,u0,0,v0+.01),at(F,u1,0,v0+.01),at(F,u1,-d,v0+.01),at(F,u0,-d,v0+.01)],[u0,0,u1,0,u1,d,u0,d],sty(L.CONCRETE,[.5,.48,.45]),[0,1,0])
  M.face([at(F,u0,0,v1),at(F,u1,0,v1),at(F,u1,-d,v1),at(F,u0,-d,v1)],[u0,0,u1,0,u1,d,u0,d],dk,[0,-1,0])
  for(const o of [-1.6,-3.8])box(X,F,u0+.6,u1-.6,o-.08,o+.08,v1-.12,v1-.06,glow,'fbd')
  for(const u of [u0+.45,u1-.45])box(X,F,u-.12,u+.12,-2.6,-2.3,v0,v1-.3,tr([.04,.1,.32]),'fblr')
  box(X,F,u0+.3,u0+1.2,-d+.05,-d+.6,v0,v0+1.15,tr([.4,.03,.02]),'flrt');for(let i=0;i<4;i++)box(X,F,u0+.34,u0+1.16,-d+.6,-d+.615,v0+.2+.23*i,v0+.22+.23*i,chrome,'f')
  box(X,F,u1-1.4,u1-.2,-d+.05,-d+.6,v0+.8,v0+.88,sty(L.LUMBER,[.5,.4,.3]),'flrtd')
  const c=at(F,(u0+u1)/2,-1.6,0);P.luci.push({x:c[0],y:v1-.2,z:c[2],k:'officina'})}

// ---- one civic shell for post offices, libraries, banks, town halls
function civico(P,o){
  const {s,H,far,M,X,k}=P,[cw,ct,ca]=P.col=s.c||[tinte.bianco,tinte.bianco,tinte.bosco];pianta(P,o.want??'long',o.raise??.35)
  const {F,len,floor:y}=P,fl=o.floors||1,sh=o.sh||3.3,top=y+fl*sh+.35,mat=s.mat==='stone'?'stone':s.mat==='brick'?'brick':o.mat
  const S=mat==='brick'?sty(L.BRICK,[1,.9,.85],{g:P.gf,e:top,seed:P.seed%255}):mat==='stone'?sasso({g:P.gf,e:top}):mat==='log'?sty(L.LUMBER,cw,{paint:1,g:P.gf,e:top,k:1.3}):mat==='board'?sty(L.BOARD,cw,{paint:1,g:P.gf,e:top}):sty(L.CLAP,cw,{paint:1,g:P.gf,e:top,seed:40})
  ctxOf(P,{trim:ct,sash:ct,door:ca,wall:S,roof:o.roof??sty(L.SLATE,[.19,.19,.2],{paint:1,seed:5}),gutter:ct,winStyle:2})
  const c=len/2,win={w:1.02,h:fl>1?1.75:1.85,sill:.72,pitch:o.pitch??2.9,style:2,shutter:o.shutter?ca:null},pw=o.portico?o.pw??Math.min(len*.5,2.4+1.5*(o.portico-1)):2
  corpo(P,S,mat==='brick'?sty(L.CONCRETE,[.9,.9,.9],{g:P.gf-.3,e:y}):sasso({g:P.gf-.3,e:y}),P.parts.map((R,i)=>i&&fl>1&&R.hu*R.hv<P.R.hu*P.R.hv*.4?top-sh:top),(w,j,i,g)=>{
    const out=[]
    for(let q=0;q<fl;q++){if(i&&q&&P.parts[i].hu*P.parts[i].hv<P.R.hu*P.R.hv*.4)continue
      let r=finestre(g.u0+.6,g.u1-.6,y+q*sh+(q?.2:0),win);if(i===0&&j===P.front&&!q)r=r.filter(h=>Math.abs((h.u0+h.u1)/2-c)>1.5);out.push(...r)}
    if(i===0&&j===P.front)out.push({u0:c-.95,u1:c+.95,v0:y,v1:y+2.25,kind:'win',style:4,sash:ca,depth:.2},{u0:c-.95,u1:c+.95,v0:y+2.35,v1:y+2.8,kind:'win',style:3,sash:ct,depth:.2,casing:false})
    return out})
  P.parts.forEach((R,i)=>{R.ridge=o.hip?k.hipRoof(M,R,R.top,.62,P.C,{eave:o.eave??.5,brackets:!!o.brackets}):k.gableRoof(M,R,R.top,o.pitchR??.68,P.C,{eave:o.eave??.4,rake:.35,returns:true,attic:!i&&!(o.portico&&P.front%2),tails:o.tails});void i}) // (no attic window where the porch's own gable would cut it in half)
  if(o.portico)frontone(P,F,c,pw,o.dep??2.1,o.ph??2.95,o.portico,{piatto:fl>1,col:ct,tymp:S,pend:o.hip?.62:o.pitchR??.68})
  if(o.cupola)cupola(P,P.R.x,P.R.z,P.R.tx,P.R.tz,P.R.ridge??top+3,o.cupola,{clock:o.clock})
  if(o.letters){const w=Math.min(pw+.1,o.letters.length*.24),yb=y+(o.ph??2.95),d=o.portico?o.dep??2.1:0;if(!far)box(M,F,c-w/2,c+w/2,d,d+.045,yb+.045,yb+.425,tr(ct),'lrtd');foglio(M,F,c-w/2,c+w/2,d+.045,yb+.045,yb+.425,P.atl.put('l:'+o.letters,w,.38,tavola(o.letters,null,{bg:ct,ink:leggibile([.03,.03,.03],ct),font:SERIF})))}
  camino(P);if(!X)return
  for(const e of [-1,1]){const q=at(F,c+e*(pw/2+.9),.9,0);mum(X,q[0],P.gf-.05,q[2],.55,.95,sty(C.LEAF,[.07,.12,.045],{seed:e+3}),e+3,110)}
}
const prato=(P,o={})=>{const g=at(P.F,P.len*(o.u??.12),o.o??4.5,0);bandiera(P,g[0],g[2],o.h)}
function posta(P){
  civico(P,{mat:P.H(1)<.6?'brick':'clap',hip:P.H(2)<.45,portico:2,pw:3.4,dep:1.6,letters:'UNITED STATES POST OFFICE'})
  const {F,len,X,floor:y}=P;prato(P,{o:3.6})
  const w=3.2;cartello(P,'prato',w,.95,P.atl.put('po'+P.s.t,w,.95,tavola('United States Post Office',P.s.t,{bg:[.74,.73,.69],ink:[.022,.024,.022],font:SERIF,bord:[.045,.13,.08]})),{dd:-6})
  if(!X)return
  buca(P,F,len/2+3,2.4);panca(X,F,len/2-3.2,.6,basso(F,len/2-4.1,len/2-2.3,.35,.85,y)+.02)
}
// the collection box: a barrel top on four feet, olive green as they were until 1955
function buca(P,F,c,o){
  const {X,floor:y}=P,g=at(F,c,o,0),gy=groundAt(g[0],g[2])??y,G=frame(g[0],g[2],F.tx,F.tz,F.nx,F.nz),b=tr([.05,.064,.022])
  if(P.k){cassettaPosta({M:P.M,X,Y:X.Y},P.k,F,c,o,gy,{seed:P.seed%50,atl:P.atl});return}
  box(X,G,-.27,.27,-.3,.3,gy+.18,gy+1.02,b,'fblr');for(const u of [-.22,.22])for(const o of [-.25,.25])box(X,G,u-.03,u+.03,o-.03,o+.03,gy-.16,gy+.18,b,'fblr')
  for(let i=0;i<6;i++){const a0=Math.PI*i/6,a1=Math.PI*(i+1)/6,q=(a,u)=>at(G,u,-Math.cos(a)*.3,gy+1.02+Math.sin(a)*.3);X.face([q(a0,-.27),q(a0,.27),q(a1,.27),q(a1,-.27)],[0,0,1,0,1,1,0,1],b,[-G.nx*Math.cos((a0+a1)/2),Math.sin((a0+a1)/2),-G.nz*Math.cos((a0+a1)/2)]);for(const e of [-.27,.27])X.face([at(G,e,0,gy+1.02),q(a0,e),q(a1,e)],[0,0,1,0,1,1],b,[G.tx*e,0,G.tz*e])}
  box(X,G,-.2,.2,.3,.31,gy+.72,gy+.92,tr(WHITE),'f')
}
function biblioteca(P){
  const l=P.s.lodge||P.s.small
  civico(P,{mat:l?'log':'clap',portico:l?0:P.A>190?4:2,pw:P.A>190?5.2:3.2,shutter:!l,cupola:!l&&P.A>200?.62:0,letters:l?null:'LIBRARY',tails:l?[.12,.07,.04]:null,eave:l?.7:.4,roof:l?sty(L.METAL,[.05,.13,.08],{paint:1}):undefined,pitch:2.6})
  const {F,len}=P;if(l){portico(P,F,len*.2,len*.8,2.2,{log:1,gap:[len/2-.9,len/2+.9],rail:1,rise:1})}
  prato(P,{o:4.2,h:6});cartello(P,'prato',2.8,1,firma(P,2.8,1,{bg:P.col[2],ink:[.78,.68,.4],bord:[.78,.68,.4]}),{dd:-7,post:l?[.12,.07,.04]:WHITE})
  if(P.X){const q=at(F,len*.82,1.8,0),y=groundAt(q[0],q[2])??P.floor,G=frame(q[0],q[2],F.tx,F.tz,F.nx,F.nz);box(P.X,G,-.35,.35,-.3,.3,y,y+1.25,tr([.05,.14,.3]),'fblrt');box(P.X,G,-.26,.26,.3,.32,y+.85,y+1.02,iron,'f')}
}
function municipio(P){
  const n=P.k.kitchen;void n
  civico(P,{mat:'clap',floors:P.A>380?2:1,portico:4,pw:7,dep:2.6,ph:P.A>380?3.4:3,cupola:1,clock:1,letters:/village/i.test(P.s.t)?'VILLAGE HALL':'TOWN HALL',shutter:P.s.mat!=='brick',hip:P.A>700})
  prato(P,{o:5,h:9});prato(P,{o:5,h:7.4,u:.2});cartello(P,'prato',3.2,1.1,firma(P,3.2,1.1,{bg:P.col[2],ink:[.78,.68,.4],bord:[.78,.68,.4]}),{dd:-10})
}
function banca(P){civico(P,{mat:'brick',portico:4,pw:5,letters:'BANK',hip:1});cartello(P,'palo',1.7,1,P.atl.put('banca'+P.s.t,1.7,1,tavola(P.s.t.toUpperCase(),null,{bg:P.s.c[0],ink:[.045,.05,.045],bord:[.045,.05,.045],font:SERIF})),{lit:1,up:2.6})}
function stazione(P){ // the rebuilt railroad station: board and batten, deep bracketed eaves
  civico(P,{mat:'board',eave:1.5,hip:1,brackets:1,pitch:2.4,roof:sty(L.SLATE,[.3,.13,.1],{paint:1})})
  prato(P,{o:5});cartello(P,'prato',3.6,1.05,firma(P,3.6,1.05,{bg:P.col[1],ink:[.8,.72,.48],bord:[.8,.72,.48]}),{dd:-12})
}

// ---- churches: a steep nave, arched windows, a tower with belfry and spire
// a round window of leaded glass in a turned ring, flat on the wall
function tondo(P,F,u,y,r,ct){
  const {M,far}=P,N=far?8:18,V=sty(C.GLASS,[.07,.065,.06],{seed:14,paint:1}),T_=tr(ct),R=r+.15,NV=[0,0,.2,0,.2,.15,0,.15],n=[F.nx,0,F.nz],q=(a,k,o)=>at(F,u+Math.cos(a)*k,o,y+Math.sin(a)*k)
  for(let i=0;i<N;i++){const a=TAU*i/N,b=TAU*(i+1)/N,m=(a+b)/2,fuori=[F.tx*Math.cos(m),Math.sin(m),F.tz*Math.cos(m)]
    M.face([at(F,u,.02,y),q(a,r,.02),q(b,r,.02)],[r,r,r+Math.cos(a)*r,r+Math.sin(a)*r,r+Math.cos(b)*r,r+Math.sin(b)*r],V,n,r*20,r*20)
    M.face([q(a,r,.07),q(a,R,.07),q(b,R,.07),q(b,r,.07)],NV,T_,n)
    if(far)continue
    M.face([q(a,r,.02),q(b,r,.02),q(b,r,.07),q(a,r,.07)],NV,T_,fuori.map(v=>-v));M.face([q(a,R,0),q(b,R,0),q(b,R,.07),q(a,R,.07)],NV,T_,fuori)}
}
function chiesa(P){
  const {s,H,far,M,X,k}=P,[cw,ct,ca]=P.col=s.c,stone=s.mat==='stone';adopt(k);pianta(P,'gable',.55)
  const {F,len,floor:y,R}=P,top=y+5.4,S=stone?sty(L.GRANITE,[.85,.85,.86],{g:P.gf,e:top}):sty(L.CLAP,cw,{paint:1,g:P.gf,e:top,seed:30})
  const roof=sty(L.SLATE,stone?[.24,.25,.28]:[.15,.15,.16],{paint:1,seed:7});ctxOf(P,{trim:ct,sash:ct,door:ca,wall:S,roof,gutter:ct,winStyle:2})
  const vous=stone?[.6,.6,.58]:ct,tw=clamp(len*.19,1.35,2.1)
  const luce=(c,w=1.05,h=2.3)=>arch(c,w,y+1.35,y+1.35+h,{depth:.22,n:stone?9:7,vous,wood:!stone,sash:[.07,.065,.06],piombo:1})
  corpo(P,S,stone?sty(L.GRANITE,[.8,.8,.8],{g:P.gf-.3,e:y}):sasso({g:P.gf-.3,e:y}),P.parts.map((r,i)=>i?y+4.2:top),(w,j,i,g)=>{
    if(i){ // (a wing against the slope: one sill line for the whole wall, clear of the highest ground before it)
      const us=fila(g.u0+.5,g.u1-.5,2.6,.9),v=Math.max(y+1.2,...us.flatMap(u=>[-.4,.4].map(e=>{const q=at(w.F,u+e,.3,0);return (groundAt(q[0],q[2])??-1e9)+.65}))),sp=Math.min(v+1.5,y+3.4)
      return sp-v<.4?[]:us.map(c=>arch(c,.9,v,sp,{depth:.2,n:7,vous,wood:!stone,sash:[.07,.065,.06],piombo:1}))}
    if(j===P.front)return len>7.5?[luce(len/2-tw-(len/2-tw)/2),luce(len/2+tw+(len/2-tw)/2)]:[]
    const file=fila(g.u0+.7,g.u1-.7,3.3,1.05)
    if(stone&&j%2!==P.front%2){const D=w.F,cap=sty(L.CONCRETE,[.92,.9,.86],{k:.6}),stadio=(u,l,o0,o1,y0,y1,dy)=>{box(M,D,u-l,u+l,0,o1,y0,y1,S,'flr');M.face([at(D,u-l,o1,y1),at(D,u+l,o1,y1),at(D,u+l,o0,y1+dy),at(D,u-l,o0,y1+dy)],[0,0,2*l,0,2*l,dy,0,dy],cap,[D.nx,1,D.nz]);if(!far)for(const e of [-1,1])M.face([at(D,u+e*l,o1,y1),at(D,u+e*l,o0,y1+dy),at(D,u+e*l,o0,y1)],[0,0,o1-o0,dy,o1-o0,0],S,[D.tx*e,0,D.tz*e])}
      for(let q=0;q<=file.length;q++){const u=!file.length?null:q===0?Math.max(g.u0+.32,file[0]-1.55):q===file.length?Math.min(g.u1-.32,file[q-1]+1.55):(file[q-1]+file[q])/2;if(u==null)continue;stadio(u,.31,.34,.66,P.base,y+1.95,.5);stadio(u,.27,0,.36,y+1.95,y+4,.62)}}
    return file.map(c=>luce(c))
  })
  P.parts.forEach((r,i)=>{r.ridge=k.gableRoof(M,r,r.top,i?.85:1.12,P.C,{eave:.35,rake:.3,returns:!stone&&!i,maxRise:9,vent:false})
    // a round leaded window high in every gable that no other wing hides
    k.partWalls(r).forEach((w,j)=>{const h=r.ridge-r.top,ra=Math.min(.85,w.len*.085,h*.16),yo=r.top+h*.3,m=at(w.F,w.len/2,.4,0);if(w.gable&&(i||j!==P.front)&&ra>.24&&!P.parts.some((o,q)=>q!==i&&k.inRect(o,m[0],m[2])))tondo(P,w.F,w.len/2,yo,ra,stone?[.6,.6,.58]:ct)})})
  // the tower stands proud of the gable, its door at the foot
  const c=at(F,len/2,.5,0),G=frame(c[0],c[2],F.tx,F.tz,F.nx,F.nz),t1=Math.max(R.ridge+1.1,y+9.4),t2=t1+3.1,sides=[G,frame(c[0],c[2],-F.tx,-F.tz,-F.nx,-F.nz),frame(c[0],c[2],F.nx,F.nz,-F.tx,-F.tz),frame(c[0],c[2],-F.nx,-F.nz,F.tx,F.tz)]
  sides.forEach((f,q)=>{const O=frame(...at(f,-tw,tw,0).filter((_,i)=>i!==1),f.tx,f.tz,f.nx,f.nz)
    box(M,O,-.05,2*tw+.05,-.04,.05,P.base,y,stone?sty(L.GRANITE,[.8,.8,.8]):sasso(),'ft')
    k.wall(M,O,0,2*tw,y,t1,S,q===1?[]:q===0?[arch(tw,1.75,y,y+2.25,{kind:'door',depth:.3,col:ca,n:9,vous,wood:!stone}),arch(tw,.95,y+5.1,y+6.9,{depth:.22,n:7,vous,wood:!stone,sash:[.07,.065,.06],piombo:1})]:[arch(tw,.8,y+5.1,y+6.7,{depth:.22,n:7,vous,wood:!stone,sash:[.07,.065,.06],piombo:1})],P.C,q*5)
    if(far)return
    const T_=tr(ct);if(!stone)for(const u of [0,2*tw-.16])box(M,O,u,u+.16,0,.04,y,t1,T_,'flr') // (tower corners)
    box(M,O,-.12,2*tw+.12,0,.14,y+4.35,y+4.5,T_,'flrtd');box(M,O,-.2,2*tw+.2,0,.26,t1-.12,t1+.1,T_,'flrtd');box(M,O,-.1,2*tw+.1,0,.12,t1-.42,t1-.12,T_,'fd')
  })
  const b=tw*.84,bc=stone?S:sty(L.CLAP,cw,{paint:1,seed:30});box(M,G,-tw-.1,tw+.1,-tw-.1,tw+.1,t1,t1+.12,tr(ct),'fblrt')
  sides.forEach(f=>{const O=frame(...at(f,-b,b,0).filter((_,i)=>i!==1),f.tx,f.tz,f.nx,f.nz);k.wall(M,O,0,2*b,t1+.1,t2,bc,[{u0:b-.55,u1:b+.55,v0:t1+.6,v1:t2-.55,kind:'win',custom:persiana(ct)}],P.C,3)
    if(!far){for(const u of [0,2*b-.2])box(M,O,u,u+.2,0,.06,t1+.1,t2,tr(ct),'flr');box(M,O,-.22,2*b+.22,0,.3,t2-.06,t2+.14,tr(ct),'flrtd');M.face([at(O,.12,.1,t2+.14),at(O,2*b-.12,.1,t2+.14),at(O,b,.1,t2+1.0)],[0,0,2*b,0,b,1],tr(ct),[O.nx,0,O.nz])}})
  // an eight-sided spire with a cross
  const sh=tw*4.6,N=8;for(let i=0;i<N;i++){const a0=TAU*(i+.5)/N,a1=TAU*(i+1.5)/N,am=(a0+a1)/2,rr=b*1.1,q=a=>at(G,Math.cos(a)*rr,Math.sin(a)*rr,t2+.14),n=[G.tx*Math.cos(am)+G.nx*Math.sin(am),.22,G.tz*Math.cos(am)+G.nz*Math.sin(am)];M.face([q(a0),q(a1),[c[0],t2+sh,c[2]]],[0,0,.8*rr,0,.4*rr,sh],roof,n)}
  {const t=t2+sh;box(M,G,-.045,.045,-.045,.045,t-.3,t+1.25,tr([.55,.42,.15]),'fblrt');box(M,G,-.36,.36,-.04,.04,t+.72,t+.81,tr([.55,.42,.15]),'fbtdlr')}
  const m=at(F,len/2,.5+tw+1.2,0),gy=groundAt(m[0],m[2])??P.gf,rs=y-gy,n=Math.max(1,Math.round(rs/.17));if(rs>.1)for(let i=0;i<n;i++)box(M,G,-1.35-.12*i,1.35+.12*i,tw,tw+1.1+.3*i,gy-.3,y-rs*i/n-.01,sty(L.CONCRETE,[1,1,1]),'flrt')
  // (the name and the street it stands on; set back behind other houses its board stands at the lane: segno)
  if(s.t)cartello(P,'prato',2.5,1.35,P.atl.put('ch'+s.t,2.5,1.35,tavola(s.t,s.s,{bg:WHITE,ink:[.02,.035,.028],bord:lume(ca)<.62?ca:[.05,.08,.06]})),{dd:s.segno!=null?s.segno-P.d:-8})
  if(X){for(const e of [-1,1])parete(X,frame(...at(G,0,tw,0).filter((_,i)=>i!==1),G.tx,G.tz,G.nx,G.nz),e*1.18,y+2.6,P)}
}
const persiana=col=>(M,F,h)=>{const w=h.u1-h.u0,t=h.v1-h.v0;M.face([at(F,h.u0,-.12,h.v0),at(F,h.u1,-.12,h.v0),at(F,h.u1,-.12,h.v1),at(F,h.u0,-.12,h.v1)],[0,0,w,0,w,t,0,t],sty(C.SHUTTER,[.32,.32,.3]),[F.nx,0,F.nz],w*10,t*10);const T_=tr(col);for(const u of [h.u0-.1,h.u1])box(M,F,u,u+.1,-.13,.05,h.v0-.08,h.v1+.1,T_,'flr');box(M,F,h.u0-.1,h.u1+.1,-.13,.05,h.v1,h.v1+.1,T_,'fd');box(M,F,h.u0-.14,h.u1+.14,-.13,.09,h.v0-.1,h.v0,T_,'ftd')}

// ---- fire houses: tall bay doors, a hose tower, a siren, the apron
function pompieri(P){
  const {s,H,far,M,X,k}=P;P.col=[tinte.crema,WHITE,tinte.rosso];pianta(P,P.R0,.08)
  const {F,len,floor:y,R}=P,n=clamp(Math.floor((len-1.2)/4.7),1,4),two=P.A>420,top=y+(two?7.4:5.2),S=sty(L.BRICK,[1,.86,.8],{g:P.gf,e:top,seed:P.seed%255}),red=[.33,.03,.02]
  ctxOf(P,{trim:WHITE,sash:WHITE,door:red,wall:S,roof:sty(L.SLATE,[.17,.17,.18],{paint:1}),winStyle:1})
  const off=len-n*4.7>3.6?len-n*4.7:0,bay=[];for(let i=0;i<n;i++){const c=off+(len-off)*(i+.5)/n;bay.push(c)}
  corpo(P,S,sty(L.CONCRETE,[1,1,1]),P.parts.map((_,i)=>i?Math.min(top,y+4.6):top),(w,j,i,g)=>{
    if(i===0&&j===P.front)return [...bay.map(c=>({u0:c-1.85,u1:c+1.85,v0:y,v1:y+3.75,kind:'bay',style:4,col:red})),...(off?[{u0:off/2-.5,u1:off/2+.5,v0:y,v1:y+2.2,kind:'door',style:1,col:red}]:[]),...(two?finestre(.6,len-.6,y+4.7,{w:.95,h:1.5,sill:.55,pitch:2.7}):[])]
    return [...finestre(g.u0+1,g.u1-1,y,{pitch:3.6,w:1,h:1.3,sill:1.5}),...(two&&!i?finestre(g.u0+1,g.u1-1,y+4.7,{pitch:3.2,w:.95,h:1.5,sill:.55}):[])]})
  P.parts.forEach((r,i)=>{if(two||P.A>300)k.flatRoof(M,anello(r),r.top,P.C,{parapet:i?.5:1.1,coping:[.62,.6,.55]});else r.ridge=k.gableRoof(M,r,r.top,.45,P.C,{eave:.35,rake:.3})})
  // limestone band with the company's name, a red line under it
  const w=Math.min(len-.8,Math.max(5,(s.t||'').length*.3)),yb=two?y+3.98:top+.02,piatto=two||P.A>300,yy=piatto?(two?yb:top-.7):y+4.0 // (on a low house between the doors' lintel and the eave)
  box(M,F,.1,len-.1,0,.05,yy,yy+.62,tr([.62,.6,.54]),'ftd');foglio(M,F,len/2-w/2,len/2+w/2,.07,yy+.04,yy+.58,firma(P,w,.54,{bg:[.62,.6,.54],ink:[.25,.02,.015],font:SLAB,nosub:1}))
  for(const c of bay)box(M,F,c-2.05,c+2.05,0,.08,y+3.735,y+3.97,sty(L.CONCRETE,[1.15,1.12,1.05]),'flrd')
  const q=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v],c=q(R.hu-1.7,0),G=frame(c[0],c[1],R.tx,R.tz)
  if(two){box(M,G,-1.4,1.4,-1.4,1.4,top,top+4.2,S,'fblr');box(M,G,-1.6,1.6,-1.6,1.6,top+4.2,top+4.45,tr(WHITE),'fblrtd');if(!far)for(const f of [G,frame(c[0],c[1],-R.tx,-R.tz)])persiana(WHITE)(M,frame(f.ox+f.nx*1.41,f.oz+f.nz*1.41,f.tx,f.tz,f.nx,f.nz),{u0:-.5,u1:.5,v0:top+2,v1:top+3.6})}
  // paving out to the street
  P.apron=1;prato(P,{o:5,u:off?.08:-.12,h:8})
  if(!X)return
  // the lamps: over the doors, on a low house on the piers between them, clear of the letters
  if(!piatto)for(let i=off?0:1;i<n;i++)parete(X,F,bay[i]-(len-off)/n/2,y+3.05,P)
  for(const b of bay){if(piatto)parete(X,F,b,y+4.05,P);for(const e of [-2.15,2.15]){const g=at(F,b+e,.5,0);tornio(X,g[0],g[2],[[.08,y-.2],[.08,y+1],[0,y+1.06]],8,tr([.62,.42,.03]))}}
  const t=two?top+4.45:(R.ridge??top+1.1);tube(X,[c[0],t,c[1]],[c[0],t+1.4,c[1]],.05,.05,6,steel);tornio(X,c[0],c[1],[[.1,t+1.4],[.34,t+1.5],[.34,t+1.62],[.12,t+1.8],[.28,t+1.95],[.05,t+2.05]],10,tr([.4,.05,.03]))
  const r=P.atl.put('corsia',1.6,.5,tavola('NO PARKING','FIRE LANE',{bg:WHITE,ink:[.35,.03,.02],font:SANS,piano:true}));foglio(X,F,off?off-.9:.05,off?off-.1:.75,.02,y+1.7,y+1.95,r)
}

// ---- motels: a row of doors under a walk, a lamp and two chairs at each
function motel(P){
  const {s,H,far,M,X,k}=P,[cw,ct,ca]=P.col=s.c;pianta(P,'long',.22)
  const {F,len,floor:y}=P,two=s.alpine||P.A>1000,sh=2.75,top=y+(two?2:1)*sh,wood=cw[0]<.16,S=sty(wood?L.LUMBER:s.alpine?L.SHIP:L.CLAP,cw,{paint:1,g:P.gf,e:top,seed:22})
  ctxOf(P,{trim:ct,sash:ct,door:ca,wall:S,roof:sty(wood||s.alpine?L.METAL:L.SLATE,wood?[.05,.13,.08]:[.2,.17,.15],{paint:1}),gutter:ct,winStyle:4})
  const n=Math.max(2,Math.floor(len/4.1)),U=len/n,dietro=[]
  corpo(P,S,sty(L.CONCRETE,[1,1,1]),P.parts.map(()=>top),(w,j,i,g)=>{
    const o=[];if(i===0&&j===P.front)for(let q=0;q<(two?2:1);q++)for(let r=0;r<n;r++){const a=U*r,f=r%2,Y=y+q*sh;o.push({u0:a+(f?U-1.35:.45),u1:a+(f?U-.45:1.35),v0:Y+(q?.02:0),v1:Y+2.04,kind:'door',style:0,col:ca},{u0:a+(f?.4:1.75),u1:a+(f?U-1.75:U-.4),v0:Y+.75,v1:Y+1.98,kind:'win',style:4,ac:!q&&H(r)<.0})}
    else if(g.u1-g.u0<12)for(let q=0;q<(two?2:1);q++)o.push(...finestre(g.u0+1,g.u1-1,y+q*sh,{pitch:4.1,w:1.2,h:1.1,sill:.95,style:4}))
    else{ // the long back: a bedroom and a small bathroom window to each unit, mirrored two by two, here and there a cooler in the sash
      const m=Math.round((g.u1-g.u0)/U),W=(g.u1-g.u0)/m;dietro.push([w.F,g.u0,g.u1])
      for(let q=0;q<(two?2:1);q++)for(let r=0;r<m;r++){const f=r%2,Y=y+q*sh,c=g.u0+W*(r+(f?.64:.36)),b=g.u0+W*(r+(f?.17:.83));o.push({u0:c-.6,u1:c+.6,v0:Y+.9,v1:Y+2,kind:'win',style:4,ac:H(40+r+q*23)<.3},{u0:b-.27,u1:b+.27,v0:Y+1.42,v1:Y+2,kind:'win',style:4})}}
    return o})
  // leaders every eight metres or so, a belt board between the floors
  if(!far)for(const [G,a,b] of dietro){const m=Math.max(2,Math.round((b-a)/(2*U))),T=tr(ct);if(two)box(M,G,a,b,0,.035,y+sh-.22,y+sh-.02,T,'ftd')
    for(let i=0;i<=m;i++){const u=a+.16+(b-a-.32)*i/m,p=at(G,u,.12,0),z=groundAt(p[0],p[2])??P.gf;box(M,G,u-.05,u+.05,.036,.12,z+.16,top-.08,T,'flr');k.beam(M,at(G,u,.08,z+.2),at(G,u,.34,z+.06),.09,T,.07)}}
  P.parts.forEach(R=>{R.ridge=k.gableRoof(M,R,top,s.alpine?.62:.36,P.C,{eave:s.alpine?1.1:.5,rake:s.alpine?.9:.4,tails:wood||s.alpine?[.12,.07,.04]:null})})
  portico(P,F,0,len,1.9,{log:wood,pitch:4.1,h:2.45,rise:.45,deck:sty(L.CONCRETE,[1,.98,.94])})
  // a step before each door where the lot falls away from the walk
  if(!far)for(let q=0;q<n;q++){const u=U*q+(q%2?U-.9:.9),p=at(F,u,2.3,0),h=y-(groundAt(p[0],p[2])??y)-.1,m=Math.ceil(h/.19)-1;for(let i=1;i<=m;i++)box(M,F,u-.7,u+.7,1.88,1.9+.3*i,y-h-.4,y-h*i/(m+1),conc,'flrt')}
  if(two){box(M,F,0,len,0,1.75,y+sh-.16,y+sh,sty(L.LUMBER,[.5,.4,.3]),'flrtd');if(!far){box(M,F,0,len,1.68,1.75,y+sh+.92,y+sh+1,tr(ct),'fbtd');for(let u=.1;u<len;u+=.16)box(M,F,u-.018,u+.018,1.69,1.73,y+sh,y+sh+.92,tr(ct),'fblr')
    for(const e of [0,len-.07]){box(M,F,e,e+.07,0,1.68,y+sh+.92,y+sh+1,tr(ct),'lrtd');for(let v=.12;v<1.66;v+=.16)box(M,F,e+.015,e+.055,v-.018,v+.018,y+sh,y+sh+.92,tr(ct),'fblr')}}}
  // the pole sign: name over MOTEL, a neon vacancy line
  const w=2.5,r=P.atl.put('mt'+s.t,w,1.75,(g,W,h)=>{g.fillStyle=css(ca);g.fillRect(0,0,W,h);g.strokeStyle='#f0e8cc';g.lineWidth=h*.02;g.strokeRect(h*.04,h*.04,W-h*.08,h*.92);const giu=s.s||(/motel|birch/i.test(s.t)?'MOTEL':null),su=s.t.replace(/ Motel$/,''),due=su.length>13&&spezza(su);if(due)due.forEach((t,i)=>riga(g,t,SLAB,W/2,h*(giu?.23+.22*i:.33+.34*i),W*.86,h*(giu?.2:.27),'#f4ecd4'));else riga(g,su,SLAB,W/2,h*(giu?.32:.5),W*.86,h*.3,'#f4ecd4');if(giu)riga(g,giu,FAT,W/2,h*.73,W*.8,h*.25,'#ffd35a');usura(g,W,h,.6,su.length)})
  cartello(P,'palo',w,1.75,r,{lit:1,up:2.7,dd:-len/2-5})
  if(!X)return
  piazzale(P,{side:3,walk:2.6,busy:.4,max:P.dist-R_(P)<24?85:15})
  for(let q=0;q<n;q++){const f=q%2,a=U*q,c=a+(f?U-1.6:1.6);parete(X,F,c,y+1.95,P);const G=(u)=>at(F,u,.75,0);for(const e of [.0,.75]){const u=a+U/2-.35+e,p=G(u),Y=Math.max(y,(groundAt(p[0],p[2])??y)+.1);if(hash(q,e*9)<.8){box(X,F,u-.24,u+.24,.45,.9,Y+.36,Y+.4,tr(hash(q,3)<.5?WHITE:[.06,.2,.12]),'fblrtd');box(X,F,u-.24,u+.24,.42,.46,Y+.4,Y+.88,tr(hash(q,3)<.5?WHITE:[.06,.2,.12]),'fblrt');for(const [du,dv] of [[-.2,.5],[.2,.5],[-.2,.86],[.2,.86]])box(X,F,u+du-.015,u+du+.015,dv-.015,dv+.015,Y,Y+.36,steel,'fblr')}void p}
    const t=P.atl.put('n'+(q+1),.16,.14,(g,W,h)=>{g.fillStyle='#e8dfc4';g.fillRect(0,0,W,h);riga(g,String(q+1),SERIF,W/2,h/2,W*.8,h*.8,'#22180c')},260);foglio(X,F,c-.08,c+.08,.02,y+1.55,y+1.69,t)}
}

// ---- inns and lodges: porch across the front, cross gable, big stacks
function abbaino(P,R,top,pitch,s,uc,w){ // a gabled dormer on slope s
  const {M,far,k,C:K}=P,q=(u,v)=>[R.x+R.tx*u+R.nx*v,R.z+R.tz*u+R.nz*v],vf=R.hv-.7,y0=top+.7*pitch-.2,h=1.65,y1=y0+h,rise=w*.42,c=q(uc,s*vf),F=frame(c[0],c[1],R.tx,R.tz,R.nx*s,R.nz*s),back=-Math.min(vf,(y1+rise-top)/pitch-.7+.3)
  if(y1+rise>(R.ridge??1e9)-.1)return
  k.wall(M,F,-w/2,w/2,y0,y1,K.wall,[{u0:-.42,u1:.42,v0:y0+.42,v1:y1-.12,kind:'win',style:K.winStyle}],K)
  box(M,F,-w/2,w/2,back,0,y0-.3,y1,K.wall,'lr')
  M.face([at(F,-w/2,0,y1),at(F,w/2,0,y1),at(F,0,0,y1+rise)],[0,0,w,0,w/2,rise],K.wall,[F.nx,0,F.nz])
  for(const e of [-1,1]){M.face([at(F,e*(w/2+.2),.25,y1-.2*rise/(w/2)),at(F,e*(w/2+.2),back,y1-.2*rise/(w/2)),at(F,0,back,y1+rise),at(F,0,.25,y1+rise)],[0,0,-back,0,-back,w*.65,0,w*.65],{...K.roof,g:-1e4,e:1e4},[F.tx*e,1,F.tz*e]);if(!far)M.face([at(F,e*(w/2+.2),.25,y1-.2*rise/(w/2)-.15),at(F,0,.25,y1+rise-.15),at(F,0,.25,y1+rise),at(F,e*(w/2+.2),.25,y1-.2*rise/(w/2))],[0,0,1,0,1,1,0,1],tr(K.trim),[F.nx,0,F.nz])}
}
function locanda(P){
  const {s,H,far,M,X,k}=P,[cw,ct,ca]=P.col=s.c,lodge=s.lodge;pianta(P,'long',lodge?.45:.6)
  const {F,len,floor:y,R}=P,fl=P.A<120?1:lodge&&P.A<260?1:2,sh=2.85,top=y+fl*sh+.3,S=lodge?sty(H(1)<.6?L.LUMBER:L.BOARD,cw,{paint:1,g:P.gf,e:top,k:H(1)<.6?.9:1,seed:20}):sty(L.CLAP,cw,{paint:1,g:P.gf,e:top,seed:(P.seed*3)%150})
  const pitch=lodge?.85:.78;ctxOf(P,{trim:ct,sash:lodge?ca:ct,door:ca,wall:S,roof:lodge&&H(2)<.65?sty(L.METAL,[.05,.13,.08],{paint:1}):sty(L.SLATE,[.2,.18,.16],{paint:1,seed:4}),gutter:ct,winStyle:lodge?2:1})
  const c=len/2,win={w:.95,h:1.55,sill:.75,pitch:2.45,style:P.C.winStyle,shutter:lodge?null:ca},stone=sasso({g:P.gf-.3,e:y+.9})
  const hs=P.parts.map((r,i)=>i&&r.hu*r.hv<R.hu*R.hv*.45&&fl>1?top-sh:top)
  // outside stacks on the gable ends, never on the front
  let lati=(P.A>200?[-1,1]:[1]).filter(e=>(R.tx*F.nx+R.tz*F.nz)*e<.5);if(!lati.length)lati=[-1]
  P.pile=lati.map(e=>[R.x+R.tx*e*(R.hu+.3)+R.nx*R.hv*.15,R.z+R.tz*e*(R.hu+.3)+R.nz*R.hv*.15])
  corpo(P,S,stone,hs,(w,j,i,g)=>{const o=[]
    for(let q=0;q<fl;q++){if(y+(q+1)*sh>hs[i]+.1)continue;let r=finestre(g.u0+.6,g.u1-.6,y+q*sh+(lodge&&!q?.25:0),win);if(i===0&&j===P.front&&!q)r=r.filter(h=>Math.abs((h.u0+h.u1)/2-c)>1.45);o.push(...r)}
    if(i===0&&j===P.front)o.push({u0:c-.55,u1:c+.55,v0:y+(lodge?0:0),v1:y+2.12,kind:'door',style:1,col:ca})
    return o})
  if(lodge&&!far)k.partWalls(R).forEach((w,j)=>{if(j===P.front){for(const [a,b] of [[0,c-.7],[c+.7,len]])box(M,w.F,a,b,0,.14,P.base,y+.78,stone,'flrt')}else box(M,w.F,0,w.len,0,.14,P.base,y+.78,stone,'flrt')})
  P.parts.forEach((r,i)=>{r.ridge=k.gableRoof(M,r,hs[i],pitch,P.C,{eave:lodge?.85:.45,rake:lodge?.7:.35,attic:true,returns:!lodge,tails:lodge?[.1,.06,.035]:null})})
  const sl=P.front===0?-1:P.front===2?1:0,croci=!lodge&&R.hu>8&&R.hv*pitch>2.4
  // a long side is broken up by cross gables, as on the old boarding houses
  if(croci){const n=R.hu>12?3:2,hv=Math.min(2.4,R.hv*pitch-.35),dp=hv*1.02/pitch+.25;for(const e of [-1,1])for(let i=0;i<n;i++){const u=R.hu*((2*i+1)/n-1),v=R.hv+.03-dp/2
    k.gableRoof(M,{x:R.x+R.tx*u+R.nx*v*e,z:R.z+R.tz*u+R.nz*v*e,hu:dp/2,hv,tx:R.nx*e,tz:R.nz*e,nx:-R.nz*e,nz:R.nx*e},top,1.02,P.C,{eave:.3,rake:.32,attic:true,gutter:false,skipEnd:q=>q<0})}}
  if(sl&&R.hu>4&&!croci)for(const u of fila(-R.hu+1,R.hu-1,4.2,1.6))abbaino(P,R,top,pitch,sl,u,1.7)
  if(!(s.porch===0))portico(P,F,.25,len-.25,2.5,{log:lodge,rail:1,gap:[c-.9,c+.9],rise:.8,h:2.5})
  // stacks: river stone on the lodges, brick in the villages
  for(const q of P.pile){const G=frame(q[0],q[1],R.tx,R.tz),cs=lodge?stone:sty(L.BRICK,[1,.9,.85],{g:P.gf,e:R.ridge+1});box(M,G,-.42,.42,-.75,.75,P.base,top+.3,{...cs,e:R.ridge+1},'fblrt');box(M,G,-.36,.36,-.45,.45,top+.3,R.ridge+1.1,{...cs,e:R.ridge+1},'fblr');box(M,G,-.44,.44,-.53,.53,R.ridge+1.1,R.ridge+1.24,tr([.4,.39,.37]),'fblrtd')}
  if(s.t){const w=clamp(s.t.length*.2,2,3.4);if(s.k!=='gola')cartello(P,'braccio',w,1.05,firma(P,w,1.05,{bg:lodge?[.11,.065,.035]:ca,ink:lodge?[.8,.6,.2]:[.85,.8,.66],bord:lodge?[.8,.6,.2]:[.85,.8,.66],font:lodge?SLAB:SERIF}),{post:lodge?[.13,.08,.045]:WHITE,dd:-8})
    if(lodge){const w2=Math.min(len*.5,5);foglio(M,F,c-w2/2,c+w2/2,2.97,y+2.55,y+3.2,firma(P,w2,.65,{id:'2',nosub:1,bg:[.11,.065,.035],ink:[.8,.6,.2],font:SLAB}));box(M,F,c-w2/2-.05,c+w2/2+.05,2.93,2.965,y+2.5,y+3.25,tr([.07,.04,.02]),'flrtdb')}}
  if(!X)return
  // rocking chairs, October at the steps
  for(let i=0;i<Math.min(6,len/2.6);i++){const u=i<3?1.1+i*1.05:len-1.1-(i-3)*1.05;if(Math.abs(u-c)<1.6)continue;const o=1.05,W=tr(lodge?[.16,.1,.06]:WHITE);chair(X,F,u,o,y,W,P.k)}
  for(const e of [-1,1]){const q=at(F,c+e*1.25,2.95,0),gy=(groundAt(q[0],q[2])??y)+(posato(q[0],q[2])?.03:0);granturco(X,q[0],gy,q[2],H(e+4));zucca(X,q[0]+.4,gy,q[2]+.2,.2,H(5));zucca(X,q[0]-.35,gy,q[2]+.35,.15,H(6))}
}
function gola(P){ // High Falls Gorge: a long rustic visitor hall under a green roof
  locanda(P);cartello(P,'prato',4.4,1.7,P.atl.put('gola',4.4,1.7,(g,W,h)=>{tavola('High Falls Gorge','Waterfalls',{bg:[.1,.055,.03],ink:[.82,.6,.16],bord:[.82,.6,.16],font:SLAB})(g,W,h)}),{dd:-42,post:[.13,.08,.045],l:3.4})
  if(P.X)for(let i=0;i<3;i++){const q=at(P.F,P.len+3+i*3,3+i,0),y=groundAt(q[0],q[2]);if(y!=null)tavolo(P.X,frame(q[0],q[2],P.F.tx,P.F.tz,P.F.nx,P.F.nz),0,0,y)}
}

// ---- roadside food: the dairy bar and the drive-in, the stainless diner
function gelati(P){
  const {s,H,far,M,X,k}=P,[cw,ca]=P.col=[s.c[0],s.c[1]];pianta(P,'long',.12)
  const {F,len,floor:y,R}=P,top=y+3,S=sty(L.BOARD,cw,{paint:1,g:P.gf,e:top});ctxOf(P,{trim:WHITE,sash:WHITE,door:ca,wall:S,roof:sty(L.METAL,ca,{paint:1})})
  const n=Math.max(2,Math.floor(len/2.6))
  corpo(P,S,sty(L.CONCRETE,[1,1,1]),P.parts.map(()=>top),(w,j,i,g)=>i===0&&j===P.front?Array.from({length:n},(_,q)=>({u0:len*(q+.5)/n-.75,u1:len*(q+.5)/n+.75,v0:y+1.02,v1:y+2.15,kind:'shop',style:22,depth:.1,sash:WHITE})):[{u0:g.u0+.6,u1:g.u0+1.5,v0:y,v1:y+2.05,kind:'door',style:1,col:ca}])
  P.parts.forEach(r=>{r.ridge=k.hipRoof(M,r,top,.6,P.C,{eave:1.15})})
  // sign board standing on the eave, a counter shelf, menus between the hatches
  const w=Math.min(len-1,6);box(M,F,len/2-w/2,len/2+w/2,.7,.85,top-.15,top+1.05,tr(WHITE),'fblrt');foglio(M,F,len/2-w/2+.04,len/2+w/2-.04,.87,top-.1,top+1,firma(P,w,1.1,{bg:WHITE,ink:ca,font:SLAB,bord:ca}))
  box(M,F,.3,len-.3,0,.4,y+.94,y+1.0,tr([.6,.61,.6]),'flrtd')
  cartello(P,'palo',1.9,1.35,P.atl.put('gel'+s.t,1.9,1.35,tavola(s.t,s.s||'Ice Cream',{bg:ca,ink:WHITE,font:FAT,bord:WHITE,piano:true})),{lit:1,up:2.6})
  if(!X)return
  piazzale(P,{side:5,walk:3,busy:.35})
  for(let q=0;q<n;q++){const c=len*(q+.5)/n;const r=P.atl.put('menu'+(q%3),.62,1.0,(g,W,h)=>{g.fillStyle=['#fbf6e6','#fff','#f7ead0'][q%3];g.fillRect(0,0,W,h);riga(g,['CONES','SHAKES','GRILL'][q%3],FAT,W/2,h*.1,W*.8,h*.12,css(ca));for(let i=0;i<9;i++){g.fillStyle='#3a3228';g.fillRect(W*.1,h*(.22+.08*i),W*(.35+.25*hash(i,q)),h*.028);g.fillRect(W*.78,h*(.22+.08*i),W*.12,h*.028)}});if(q<n-1)foglio(X,F,c+len/n/2-.3,c+len/n/2+.3,.03,y+1.05,y+2.05,r)}
  for(const u of fila(.4,len-.4,2.2,.3)){box(X,F,u-.3,u+.3,.6,.75,top-.2,top-.16,glow,'d')}{const q=at(F,len/2,1,0);P.luci.push({x:q[0],y:top-.2,z:q[2],k:'portico'})}
  for(let i=0;i<4;i++){const q=at(F,-1+i*3.2,4.6+(i%2)*1.6,0),g=groundAt(q[0],q[2]);if(g!=null)tavolo(X,frame(q[0],q[2],F.tx,F.tz,F.nx,F.nz),0,0,g,tr(i%2?ca:[.55,.5,.4]))}
}
function diner(P){
  const {s,H,far,M,X,k}=P,ca=s.c[1];P.col=[[.6,.61,.62],WHITE,ca];pianta(P,'long',.55)
  const {F,len,floor:y,R}=P,top=y+3.3,S=sty(L.METAL,[.55,.56,.57],{paint:1,g:P.gf,e:top,k:2.2});ctxOf(P,{trim:[.6,.61,.62],sash:[.55,.56,.57],door:ca,wall:S,roof:sty(C.ROOFING,[.5,.5,.5])})
  const n=Math.max(3,Math.floor(len/1.9)),mid=n>>1,acc=[.6,.61,.62],nastro=(u0,u1)=>{const m=Math.max(1,Math.round((u1-u0)/1.7));return Array.from({length:m},(_,q)=>({u0:u0+(u1-u0)*q/m+.07,u1:u0+(u1-u0)*(q+1)/m-.07,v0:y+.95,v1:y+2.4,kind:'shop',style:q===1?22:21,depth:.07,casing:false,sash:acc}))}
  corpo(P,S,sty(L.BLOCK,[.6,.6,.58],{paint:1}),P.parts.map((_,i)=>i?y+3:top),(w,j,i,g)=>i===0&&j===P.front?Array.from({length:n},(_,q)=>q===mid?{u0:len*(q+.5)/n-.5,u1:len*(q+.5)/n+.5,v0:y,v1:y+2.15,kind:'door',style:1,col:[.6,.61,.62]}:{u0:len*(q+.5)/n-.8,u1:len*(q+.5)/n+.8,v0:y+.95,v1:y+2.35,kind:'shop',style:q===1?22:21,depth:.06,casing:false,sash:[.6,.61,.62]}):w.F.nx*P.dir[0]+w.F.nz*P.dir[1]>-.5&&g.u1-g.u0>2.2?nastro(g.u0+.5,g.u1-.5):[],{bare:1})
  P.parts.forEach((r,i)=>k.flatRoof(M,anello(r),r.top,P.C,{parapet:.35,coping:[.6,.61,.62]}))
  // bright skirt, enamel stripes and a rounded steel cornice on every side
  for(const [i,r] of P.parts.entries())for(const w of k.partWalls(r)){for(const [a,b] of [[.3,.46],[.56,.62],[2.55,2.71],[2.8,2.86]])if(y+b<r.top)box(M,w.F,-.03,w.len+.03,0,.035,y+a,y+b,tr(ca),'ftdlr')
    box(M,w.F,-.05,w.len+.05,0,.06,y-.02,y+.24,tr(acc),'ftlr');for(const [o,h,t] of [[.05,.1,.12],[.11,.14,.2],[.05,.1,.12]].map((v,q)=>[v[0],v[1],[.0,.1,.24][q]]))box(M,w.F,-o,w.len+o,0,o,r.top+t,r.top+t+h,tr(acc),'flrtd');void i}
  const w=Math.min(len-1,7);box(M,F,len/2-w/2,len/2+w/2,.05,.25,top+.1,top+1.15,tr(ca),'fblrt');foglio(M,F,len/2-w/2+.05,len/2+w/2-.05,.27,top+.15,top+1.1,P.atl.put('diner',w,.95,(g,W,h)=>{g.fillStyle=css(ca);g.fillRect(0,0,W,h);riga(g,s.t,'italic 700 %px Georgia, serif',W/2,h/2,W*.9,h*.7,'#fff3d8')}),neonS)
  const q=at(F,len*(mid+.5)/n,1.1,0),gy=groundAt(q[0],q[2])??P.gf,rs=y-gy;for(let i=0;i<3;i++)box(M,F,len*(mid+.5)/n-1,len*(mid+.5)/n+1,.3+.3*i,1.1+.3*i,gy-.3,y-rs*i/3,conc,'flrt')
  piazzale(P,{side:7,busy:.5})
  if(X){for(const u of fila(.5,len-.5,3.2,.4)){box(X,F,u-.5,u+.5,.04,.08,top-.04,top,glow,'fd')}const c=at(F,len/2,.8,0);P.luci.push({x:c[0],y:top,z:c[2],k:'insegna'});panca(X,F,len*.2,.6,gy)}
}

// ---- Stewart's: brick piers and glass under a broad shingled mansard with
// a gable over the door, benches, ice, propane; the pumps stand separately
// (a chain's shop carries its name in plain capitals on dark green, never in the look of the company's own sign)
function stewart(P){
  const {H,far,M,X,k}=P,vin=[.022,.07,.042],tan=[.6,.52,.38];P.col=[tan,WHITE,vin];P.s={...P.s,t:"STEWART'S",s:'Shops'};pianta(P,'long',.14)
  const {F,len,floor:y,R}=P,top=y+3.15,S=sty(L.BRICK,[1.25,1.05,.92],{g:P.gf,e:top,seed:60});ctxOf(P,{trim:WHITE,sash:[.2,.17,.14],door:vin,wall:S,roof:sty(L.SLATE,[.13,.085,.065],{paint:1,seed:8}),gutter:tan})
  const c=len/2,n=Math.max(2,Math.floor((len/2-1.8)/2.3))
  corpo(P,S,sty(L.CONCRETE,[1,1,1]),P.parts.map(()=>top),(w,j,i,g)=>{if(i||j!==P.front)return H(j+3)<.5?finestre(g.u0+1.5,g.u1-1.5,y,{pitch:5,w:1.5,h:1.2,sill:1,style:4}):[]
    const o=[{u0:c-1,u1:c+1,v0:y,v1:y+2.35,kind:'win',style:4,sash:[.25,.22,.18],casing:false,depth:.1}]
    for(const e of [-1,1])for(let q=0;q<n;q++){const a=c+e*(1.5+(len/2-1.9)*q/n),b=c+e*(1.5+(len/2-1.9)*(q+1)/n-.35);o.push({u0:Math.min(a,b),u1:Math.max(a,b),v0:y+.55,v1:y+2.4,kind:'shop',style:69+(q===1?1:0),depth:.12,casing:false,sash:[.2,.17,.14]})}
    return o},{bare:1})
  // the mansard: a steep skirt all round, flat behind; a gable over the door
  P.parts.forEach(r=>{const q=(u,v,h)=>[r.x+r.tx*u+r.nx*v,h,r.z+r.tz*u+r.nz*v],a=1.05,h=1.75,i=-.35,rf={...P.C.roof,g:-1e4,e:1e4}
    const o=[[-r.hu-a,-r.hv-a],[r.hu+a,-r.hv-a],[r.hu+a,r.hv+a],[-r.hu-a,r.hv+a]],n_=[[-r.hu-i,-r.hv-i],[r.hu+i,-r.hv-i],[r.hu+i,r.hv+i],[-r.hu-i,r.hv+i]]
    for(let e=0;e<4;e++){const f=(e+1)%4,L_=Math.hypot(o[f][0]-o[e][0],o[f][1]-o[e][1]),mx=(o[e][0]+o[f][0])/2,mz=(o[e][1]+o[f][1])/2,hint=[r.tx*mx+r.nx*mz,Math.hypot(mx,mz)*.7,r.tz*mx+r.nz*mz]
      M.face([q(...o[e],top-.05),q(...o[f],top-.05),q(...n_[f],top+h),q(...n_[e],top+h)],[0,0,L_,0,L_-1.4,2.3,1.4,2.3],rf,hint);M.face([q(...o[e],top-.3),q(...o[f],top-.3),q(...o[f],top-.05),q(...o[e],top-.05)],[0,0,L_,0,L_,.25,0,.25],tr(tan),[hint[0],0,hint[2]])
      const b=[[-r.hu,-r.hv],[r.hu,-r.hv],[r.hu,r.hv],[-r.hu,r.hv]];M.face([q(...o[e],top-.3),q(...o[f],top-.3),q(...b[f],top-.3),q(...b[e],top-.3)],[0,0,1,0,1,1,0,1],tr(WHITE),[0,-1,0])}
    M.face(n_.map(v=>q(...v,top+h)),[0,0,1,0,1,1,0,1],sty(C.ROOFING,[.24,.24,.23]),[0,1,0])})
  const gw=3.4,gh=2.3,y0=top-.05;box(M,F,c-gw,c+gw,.95,1.15,y0-.27,y0+.05,tr(tan),'flrd')
  M.face([at(F,c-gw,1.12,y0),at(F,c+gw,1.12,y0),at(F,c,1.12,y0+gh)],[0,0,2*gw,0,gw,gh],sty(L.CLAP,tan,{paint:1}),[F.nx,0,F.nz])
  for(const e of [-1,1]){M.face([at(F,c+e*(gw+.25),1.35,y0-.17),at(F,c+e*(gw+.25),-1.2,y0-.17),at(F,c,-1.2,y0+gh),at(F,c,1.35,y0+gh)],[0,0,2.5,0,2.5,4,0,4],{...P.C.roof,g:-1e4,e:1e4},[F.tx*e*.7,1,F.tz*e*.7]);M.face([at(F,c+e*(gw+.25),1.35,y0-.39),at(F,c,1.35,y0+gh-.22),at(F,c,1.35,y0+gh),at(F,c+e*(gw+.25),1.35,y0-.17)],[0,0,1,0,1,1,0,1],tr(WHITE),[F.nx,0,F.nz])}
  const r=P.atl.put('stw',3,.86,(g,W,h)=>{g.fillStyle=css(vin);g.fillRect(0,0,W,h);g.strokeStyle='#d9cfae';g.lineWidth=h*.02;g.strokeRect(h*.06,h*.06,W-h*.12,h*.88);riga(g,"STEWART'S",SANS,W/2,h*.43,W*.8,h*.46,'#efe6cc');riga(g,'MILK · BREAD · COFFEE',SANS,W/2,h*.79,W*.62,h*.15,'#efe6cc')});box(M,F,c-1.54,c+1.54,1.12,1.2,y0+.02,y0+.96,tr(WHITE),'flrtd');foglio(M,F,c-1.5,c+1.5,1.22,y0+.06,y0+.92,r,neonS)
  cartello(P,'palo',2.9,.83,r,{lit:1,up:3,dd:-20})
  if(!X)return
  piazzale(P,{side:12,walk:2.2,busy:.4})
  for(const e of [-.27,.27]){const q=at(F,c+len*e,.3,0);P.luci.push({x:q[0],y:y+1.7,z:q[2],k:'vetrina',dir:[F.nx,F.nz]})}
  box(M,F,.15,len-.15,0,1.35,basso(F,.15,len-.15,.3,1.4,y)-.12,y,sty(L.CONCRETE,[.9,.9,.88]),'flrt') // the raised walk before the shop: all of this stands on it
  ghiaccio(P,F,c+3.4,.55);panca(X,F,c-3.2,.55,y);bombole({M,X,Y:X.Y},P.k,F,c+5.45,.1,y,{seed:3,atl:P.atl})
  for(const e of [-1,1]){const q=at(F,c+e*1.7,.8,0);tornio(X,q[0],q[2],[[.26,y],[.28,y+.85],[.3,y+.88],[.22,y+1.1],[0,y+1.12]],10,tr([.2,.13,.09]));for(const u of [c+e*4,c+e*8])if(u>.5&&u<len-.5){box(X,F,u-.3,u+.3,.35,.75,top-.31,top-.295,glow,'d');const w=at(F,u,.6,0);P.luci.push({x:w[0],y:top-.3,z:w[2],k:'portico'})}}
  for(let i=0;i<5;i++){const q=at(F,c-6.5+.5*i,.7+.2*(i%2),0);if(Math.abs(c-6.5)<len/2)zucca(X,q[0],y,q[2],.14+.08*H(i+20),H(i+30))}
}
// a fuel canopy with its pumps: lit soffit, coloured band, islands
function pensilina(P){
  const {far,M,X}=P,s={...P.s,t:P.s.t?.toUpperCase()},[cb,ca]=s.c;pianta(P,'long',.03);const R=P.R,F=frame(R.x,R.z,R.tx,R.tz,R.nx,R.nz),y=Math.max(P.f.g0,P.f.g1)+.03,h=y+4.6,W=tr(WHITE),A_=tr(ca)
  box(M,F,-R.hu,R.hu,-R.hv,R.hv,h,h+.95,tr(cb),'fblr');box(M,F,-R.hu-.02,R.hu+.02,-R.hv-.02,R.hv+.02,h+.18,h+.62,A_,'fblr');M.face([at(F,-R.hu,-R.hv,h+.9),at(F,R.hu,-R.hv,h+.9),at(F,R.hu,R.hv,h+.9),at(F,-R.hu,R.hv,h+.9)],[0,0,1,0,1,1,0,1],sty(C.ROOFING,[.34,.34,.33]),[0,1,0])
  M.face([at(F,-R.hu,-R.hv,h),at(F,R.hu,-R.hv,h),at(F,R.hu,R.hv,h),at(F,-R.hu,R.hv,h)],[0,0,1,0,1,1,0,1],W,[0,-1,0])
  if(!far)intorno(P,F,R.hu,R.hv)
  const nu=Math.max(1,Math.round(R.hu*2/7.5)),nv=R.hv>4.5?2:1
  if(s.t)for(const w of P.k.partWalls(R)){const l=Math.min(w.len-1,2.9);foglio(M,w.F,w.len/2-l/2,w.len/2+l/2,.035,h+.14,h+.66,P.atl.put('can'+s.t,2.9,.52,(g,W_,h_)=>{g.fillStyle=css(ca);g.fillRect(0,0,W_,h_);riga(g,s.t,SANS,W_/2,h_*.52,W_*.8,h_*.68,'#efe6cc')}),neonS)}
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const u=-R.hu+2*R.hu*(i+.5)/nu,v=nv>1?(j?1:-1)*R.hv*.45:0
    for(const e of [-1.7,1.7])box(M,F,u+e-.15,u+e+.15,v-.15,v+.15,y-.2,h,W,'fblr')
    if(far){box(M,F,u-.5,u+.5,v-.3,v+.3,y,y+1.9,A_,'fblrt');continue}
    box(M,F,u-2.4,u+2.4,v-.6,v+.6,y-.2,y+.16,conc,'fblrt');box(M,F,u-2.42,u+2.42,v-.62,v+.62,y+.02,y+.15,tr([.6,.42,.04]),'fblr')
    for(const e of [-.75,.75])pompa({M,X,Y:X?.Y},P.k,F,u+e,v,y+.16,{seed:Math.floor(P.seed%40+7*i+3*j+(e>0?1:0)),atl:P.atl,col:ca,nome:s.t,n:1+2*(i*nv+j)+(e>0?1:0)})
    for(const e of [-1,1])for(const g of [-1.2,1.2])M.face([at(F,u+g-.45,v+e*1.4-.45,h-.01),at(F,u+g+.45,v+e*1.4-.45,h-.01),at(F,u+g+.45,v+e*1.4+.45,h-.01),at(F,u+g-.45,v+e*1.4+.45,h-.01)],[0,0,1,0,1,1,0,1],glow,[0,-1,0])
    const c=at(F,u,v,0);P.luci.push({x:c[0],y:h-.05,z:c[2],k:'pensilina'})
    // a customer at every other pump (real-parked.js stands the cars there)
    if(P.H(20+i*2+j)<.6){const o=P.H(30+i*2+j)<.5?1:-1,q=at(F,u,v+o*1.95,0);P.Q.cars?.push({x:q[0],y:y+.02,z:q[2],yaw:Math.atan2(F.tx*o,-F.tz*o),busy:1})}
  }
}
// Shopping carts pushed into one another along the wall (u: the nose of the first, o: their middle).
// Each is a wire basket, narrow and low in front, on a bent frame with four castors and a red handle.
function carrelli(X,F,u,o,y,n){
  const W=sty(C.LATTICE,[.52,.53,.54]),R=tr([.45,.05,.04]),G=tr([.04,.04,.045])
  for(let i=0;i<n;i++){
    const q=(p,e,h)=>at(F,u+.31*i+p,o+e*(.2+.07*Math.max(0,p)),y+h),B=.3
    for(const e of [-1,1]){
      // (the uv at three times the size: wire, not a garden trellis)
      X.face([q(.02,e,.5),q(.86,e,.42),q(.9,e,.96),q(-.03,e,.86)],[0,0,2.6,0,2.6,1.7,0,1.2],W,[F.nx*e,.1,F.nz*e])
      beam(X,q(.06,e*.8,.13),q(.84,e*.95,.15),.022,steel);beam(X,q(.84,e*.95,.15),q(.93,e,1),.022,steel);beam(X,q(.06,e*.8,.13),q(.3,e*.9,.47),.02,steel)
      for(const p of [.06,.82])tornio(X,...(c=>[c[0],c[2]])(q(p,e*.85,0)),[[0,y+.005],[.05,y+.02],[.06,y+.06],[.05,y+.1],[0,y+.115]],7,G)
      beam(X,q(-.03,e,.86),q(.9,e,.96),.012,steel)}
    X.face([q(-.03,-1,.86),q(-.03,1,.86),q(.02,1,.5),q(.02,-1,.5)],[0,1.1,B*4,1.1,B*4,0,0,0],W,[-F.tx,0,-F.tz])
    X.face([q(.02,-1,.5),q(.02,1,.5),q(.86,1,.42),q(.86,-1,.42)],[0,0,B*4,0,B*4,2.5,0,2.5],W,[0,-1,0])
    beam(X,q(.95,-1.06,1.01),q(.95,1.06,1.01),.03,R)
  }
}
// ---- big sheds: the supermarket, the marina's storage halls
// What a supermarket carries on its front: a band of sheet metal in the colour of the house round the parapet, darker blocks at the foot, sliding doors with their housing,
// this week's prices taped to the panes, gas cage, ice chest and apples beside the canopy behind steel posts, and on the roof the machine that cools the milk.
const OFFERTE=[['SWEET CIDER','5.99','HALF GALLON',[.5,.03,.02],[.86,.62,.1]],['MACOUNS','1.49','A POUND',[.03,.17,.05],[.88,.85,.74]],['TURKEYS','.99','A POUND · ORDER NOW',[.42,.13,.02],[.88,.82,.62]],['FIREWOOD','7.99','A BUNDLE',[.03,.06,.22],[.86,.62,.1]]]
const offerta=([a,p,b,c,fo],i)=>(g,W,h)=>{g.fillStyle=css(fo);g.fillRect(0,0,W,h);g.fillStyle=css(c);g.fillRect(0,0,W,h*.27);riga(g,a,FAT,W/2,h*.14,W*.9,h*.15,css(fo));riga(g,p,FAT,W/2,h*.55,W*.9,h*.36,css(c));riga(g,b,SANS,W/2,h*.87,W*.84,h*.08,css([.04,.04,.04]));usura(g,W,h,.4,20+i)}
function spesa(P,top,ca){
  const {M,X,far,k,F,len,floor:y,parts}=P,fa=sty(L.METAL,ca,{paint:1}),zo=sty(L.BLOCK,[.21,.185,.15],{paint:1,g:P.gf,e:y+9}),al=tr([.4,.41,.42]),n=Math.round(len*.5/2.6),q=n>>1,a=len*(.25+.5*q/n)+.05,b=len*(.25+.5*(q+1)/n)-.05
  parts.forEach((r,i)=>k.partWalls(r).forEach(({F:G,len:l})=>{const m=at(G,l/2,.3,0);if(!parts.some((o,j)=>j!==i&&k.inRect(o,m[0],m[2])))box(M,G,-.05,l+.05,0,.05,top+.27,top+.66,fa,'ftd')}))
  for(const [c,d,f] of [[-.045,len*.25,'flt'],[len*.75,len+.045,'frt']])box(M,F,c,d,0,.045,P.base,y+.95,zo,f)
  // (the machine stands back from the edge: from the lot one sees its upper half)
  const u=len*.3,z=at(F,u,-5.2,0);if(k.inRect(parts[0],z[0],z[2])){const w=tr([.47,.48,.46]),s=tr([.05,.052,.055]);box(M,F,u-1.35,u+1.35,-4.3,-2.4,top+.05,top+.4,tr([.2,.2,.19]),'fblr');box(M,F,u-1.3,u+1.3,-4.25,-2.45,top+.4,top+2.15,w,'fblrt')
    box(M,F,u-1.2,u+.15,-2.45,-2.435,top+.55,top+2.02,s,'f');if(!far)for(let i=0;i<12;i++)box(M,F,u-1.2,u+.15,-2.45,-2.41,top+.57+.12*i,top+.62+.12*i,w,'fdt')
    if(X){const c=at(F,u+.5,-3.35,0);tornio(M,c[0],c[2],[[.6,top+2.15],[.6,top+2.36],[.54,top+2.36],[.52,top+2.2],[0,top+2.2]],18,s);box(M,F,u+.3,u+1.18,-2.45,-2.43,top+.55,top+2,w,'flrtd')}
    tornio(M,...(c=>[c[0],c[2]])(at(F,u+3.1,-1.7,0)),[[.11,top],[.11,top+.95],[.2,top+.97],[.2,top+1.05],[0,top+1.16]],9,steel)}
  if(far)return
  box(M,F,a,b,-.1,.03,y+2.12,y+2.34,al,'fdt');for(const t of [.012,.26,.5,.74,.988])box(M,F,a+(b-a)*t-.028,a+(b-a)*t+.028,-.1,-.035,y,y+2.12,al,'flr')
  if(!X)return
  const T_=k.strati(M,X,F,len/2,.6),giu=(u,o)=>{const p=at(F,u,o,0);return (groundAt(p[0],p[2])??y-.1)+(posato(p[0],p[2])?.09:.02)},c0=len*.25+.5
  OFFERTE.forEach((v,i)=>{const u=i<3?c0+.74*i:a+(b-a)*.13,h=i<3?1.42+.05*(i%2):1.2;if(i<3&&u>a-.45)return;manifesto(X,F,u,-.07,y+h,.6,.84,P.atl.put('offerta'+i,.6,.84,offerta(v,i),260),.1+.008*i,.02*(i-1))})
  const r=len*.22-.3,palo=(u,o)=>{const p=at(F,u,o,0),g=giu(u,o);tornio(X,p[0],p[2],[[.13,g-.02],[.13,g+.015],[.075,g+.02],[.075,g+.98],[.05,g+1.05],[0,g+1.07]],9,tr([.5,.25,.004]))}
  if(r>2){const g=giu(r-.95,.45);ghiacciaia(k.strati(M,X,F,r-.95,.45),k,F,r-.95,.04,g,{seed:P.seed%60,atl:P.atl});if(r>3.3)bombole(k.strati(M,X,F,r-2.65,.45),k,F,r-2.65,.1,giu(r-2.65,.45),{seed:3,atl:P.atl,w:1.3});for(const u of [r-.2,r-1.6,r-3])if(u>.1)palo(u,1.35)}
  apparecchia(T_,k,F,[[len*.78+.25,len,'farm market']],giu,{seed:P.seed%200,atl:P.atl});for(const t of [-.18,.33,.67,1.18])palo(a+(b-a)*t,2.95)
}
function capannone(P){
  const marina=P.s.k==='marina';if(!marina)P.s={...P.s,t:P.s.t?.toUpperCase(),s:P.s.s?.toUpperCase()}
  const {s,H,far,M,X,k}=P,[cw,ca]=[s.c[0],s.c[1]];P.col=[cw,WHITE,ca];pianta(P,marina?'gable':'long',.12)
  const {F,len,floor:y,R}=P,top=y+(marina?P.A>900?7:4.2:5),S=sty(marina?L.METAL:L.BLOCK,cw,{paint:1,g:P.gf,e:top});ctxOf(P,{trim:WHITE,sash:[.15,.15,.15],door:ca,wall:S,roof:marina?sty(L.METAL,[.4,.42,.43],{paint:1}):sty(C.ROOFING,[.22,.22,.22])})
  corpo(P,S,sty(L.CONCRETE,[1,1,1]),P.parts.map(()=>top),(w,j,i,g)=>{if(i||j!==P.front)return []
    if(marina&&P.A>900){const n=Math.max(1,Math.floor(len/8));return Array.from({length:n},(_,q)=>({u0:len*(q+.5)/n-2.6,u1:len*(q+.5)/n+2.6,v0:y,v1:y+5.4,kind:'garage',style:2,col:[.7,.7,.68]}))}
    if(marina)return vetrine(P,F,len)
    const a=len*.25,b=len*.75,n=Math.round((b-a)/2.6);return Array.from({length:n},(_,q)=>({u0:a+(b-a)*q/n+.05,u1:a+(b-a)*(q+1)/n-.05,v0:y+(q===n>>1?0:.45),v1:y+2.9,kind:'shop',style:69+(q===1?1:0),depth:.1,casing:false,sash:[.3,.3,.3]}))},{bare:1})
  P.parts.forEach((r,i)=>{if(marina)r.ridge=k.gableRoof(M,r,top,.32,P.C,{eave:.3,rake:.3});else k.flatRoof(M,anello(r),top,P.C,{parapet:.8,coping:[.6,.6,.58]})})
  // (a small marina has its name on the shop front below: a board in the gable would stand behind that cornice)
  const w=Math.min(len*.6,marina?6:7.5),h=marina?.9:1.3,yb=marina?top-.6:top-.7;if(!marina||P.A>900)box(M,F,len/2-w/2-.06,len/2+w/2+.06,0,.1,yb-.06,yb+h+.06,tr(WHITE),'flrtd'),foglio(M,F,len/2-w/2,len/2+w/2,.122,yb,yb+h,firma(P,w,h,{bg:marina?WHITE:ca,ink:marina?ca:WHITE,font:FAT,worn:.6}),marina?signS:cassaS)
  if(!marina){portico(P,F,len*.22,len*.78,2.4,{h:3.1,rise:.3,roof:sty(L.METAL,ca,{paint:1}),deck:sty(L.CONCRETE,[1,.98,.94]),pitch:5});if(X)carrelli(X,F,len*.24,.75,y,8);spesa(P,top,ca)}
  if(!s.riva)marina?cartello(P,'prato',2.6,1.2,firma(P,2.6,1.2,{id:'p',bg:ca,ink:WHITE,bord:WHITE})):cartello(P,'palo',2.4,1.4,firma(P,2.4,1.4,{id:'p',bg:ca,ink:WHITE,font:FAT,bord:WHITE}),{lit:1,up:3})
  if(marina&&P.A<900)negozio(P,F,len)
  if(marina&&P.A>900&&!far){const n=Math.max(1,Math.floor(len/8));for(let q=0;q<n;q++){const p=scivolo(k,M,F,len*(q+.5)/n,5.4,y,sty(L.CONCRETE,[.85,.84,.8]));if(p)posa(p)}}
  // what the store sells, on a board across the flank that meets the traffic
  if(!marina){const a=heading(P.d),muri=P.parts.flatMap((q,i)=>k.partWalls(q).map(w=>({...w,i}))).filter(({F:G,len:l,i})=>l>7&&G.nx*Math.sin(a)-G.nz*Math.cos(a)<-.6&&[.1,.5,.9].every(t=>{const p=at(G,l*t,1,0);return !P.parts.some((o,m)=>m!==i&&k.inRect(o,p[0],p[2]))})).sort((v,w)=>w.len-v.len)
   for(const {F:G,len:l} of muri.slice(0,1)){const rd=roadPoint(P.d,0,0),e=q=>{const p=at(G,q,0,0);return Math.hypot(p[0]-rd.x,p[2]-rd.z)},m=Math.min(5.6,l/2),c=e(0)<e(l)?m:l-m,t=s.s?[s.t,s.s]:spezza(s.t)??[s.t]
    box(M,G,c-2.56,c+2.56,.12,.2,y+3.22,y+4.48,tr(WHITE),'flrtd');foglio(M,G,c-2.5,c+2.5,.222,y+3.28,y+4.42,P.atl.put('merci',5,1.14,(g,W,h)=>{g.fillStyle=css(WHITE);g.fillRect(0,0,W,h);g.fillStyle=css(ca);g.fillRect(0,h*.86,W,h*.14);t.forEach((v,i)=>riga(g,v,FAT,W/2,h*(.26+.34*i),W*.92,h*.28,css(ca)));usura(g,W,h,1,9)}))}}
  if(!marina)piazzale(P,{side:6,walk:P.dist>45?9.5:3.4,busy:.5})
}
// ---- the Orpheum: a plain hall behind a stepped front and a lit marquee
function teatro(P){
  P.col=P.s.c;const {s,far,M,X,k}=P,[cw,ca]=s.c;pianta(P,null,.12);const {F,len,floor:y}=P,top=y+6.6,S=sty(L.PBRICK,cw,{paint:1,g:P.gf,e:top});ctxOf(P,{trim:WHITE,sash:[.5,.38,.12],door:ca,wall:S,roof:sty(C.ROOFING,[.2,.2,.2])})
  const c=len/2;corpo(P,S,sty(L.CONCRETE,[1,1,1]),P.parts.map(()=>top),(w,j,i)=>i===0&&j===P.front?[-1.5,0,1.5].map(e=>({u0:c+e-.7,u1:c+e+.7,v0:y,v1:y+2.3,kind:'win',style:4,sash:ca,depth:.5,casing:false})):[],{bare:1})
  P.parts.forEach(r=>k.flatRoof(M,anello(r),top,P.C,{parapet:.9,coping:WHITE}))
  const w=Math.min(len+.4,7),d=2.3,y0=y+3;box(M,F,c-w/2,c+w/2,0,d,y0,y0+1.35,tr(ca),'flrtd')
  const r=P.atl.put('marq',w-.3,1.05,(g,W,h)=>{g.fillStyle='#fbf3dc';g.fillRect(0,0,W,h);riga(g,'TANNERSVILLE NY',SANS,W/2,h*.18,W*.9,h*.2,'#b01c14');riga(g,'THE ORPHEUM',FAT,W/2,h*.5,W*.92,h*.32,'#111');riga(g,'PERFORMING ARTS CENTER',SANS,W/2,h*.83,W*.8,h*.22,'#111')});foglio(M,F,c-w/2+.15,c+w/2-.15,d+.01,y0+.15,y0+1.2,r,cassaS)
  const v=P.atl.put('orph',.9,4,(g,W,h)=>{g.fillStyle=css(ca);g.fillRect(0,0,W,h);[...'ORPHEUM'].forEach((t,i)=>riga(g,t,FAT,W/2,h*(.09+.137*i),W*.8,h*.12,'#ffd86a'))});for(const [G,sg] of [[frame(...at(F,c,.75,0).filter((_,i)=>i!==1),F.nx,F.nz,F.tx,F.tz),1],[frame(...at(F,c,.75,0).filter((_,i)=>i!==1),F.nx,F.nz,-F.tx,-F.tz),-1]]){box(M,G,-.45,.45,0,.12,y0+1.5,y0+5.5,tr(ca),'lrt');foglio(M,G,-.45,.45,.125,y0+1.5,y0+5.5,v,neonS);void sg}
  if(X){for(let i=0;i<w/.3;i++)box(X,F,c-w/2+.15+i*.3-.04,c-w/2+.15+i*.3+.04,d,d+.06,y0+.03,y0+.11,glow,'ftd');for(const u of fila(c-w/2,c+w/2,1.2,.3))box(X,F,u-.12,u+.12,d/2-.12,d/2+.12,y0-.02,y0,glow,'d');const q=at(F,c,1.2,0);P.luci.push({x:q[0],y:y0,z:q[2],k:'pensilina'})}
}
// ---- Whiteface toll house: field-stone ground floor, dark timber above, a
// steep roof with deep eaves and carved bargeboards, a gate across the lane
function casello(P){
  const {far,M,X,k,H}=P;pianta(P,'long',.3)
  const {F,len,floor:y,R}=P,mid=y+2.75,top=mid+2.05,wood=[.105,.058,.03],pl=[.66,.6,.48],st=sty(L.GRANITE,[.72,.73,.75],{g:P.gf,e:mid,seed:20}),S=sty(L.SHIP,pl,{paint:1,g:mid-3,e:top,seed:12}),B=sty(L.LUMBER,wood,{paint:1}),green=[.04,.1,.055]
  ctxOf(P,{trim:wood,sash:[.7,.66,.55],door:green,wall:S,roof:sty(L.SHAKE,[.5,.46,.42],{seed:3}),gutter:wood,winStyle:2})
  const base=P.floor
  P.parts.forEach((r,i)=>k.partWalls(r).forEach((w,j)=>{
    const front=i===0&&j===P.front,c=w.len/2,hide=(u)=>{const q=at(w.F,u,.3,0);return P.parts.some((o,m)=>m!==i&&k.inRect(o,q[0],q[2]))};if(hide(c))return
    box(M,w.F,0,w.len,-.04,.06,P.base,base,st,'f')
    k.wall(M,w.F,0,w.len,base,mid,st,front?[{u0:c-.5,u1:c+.5,v0:base,v1:base+2.1,kind:'door',style:1,col:green},...finestre(.6,c-1.1,base,{w:1.1,h:1.2,sill:.9,style:2,pitch:2.2}),...finestre(c+1.1,w.len-.6,base,{w:1.1,h:1.2,sill:.9,style:2,pitch:2.2})]:finestre(.8,w.len-.8,base,{w:.9,h:1.1,sill:.95,style:2,pitch:3}),P.C,j*5)
    const F2=frame(w.F.ox+w.F.nx*.18,w.F.oz+w.F.nz*.18,w.F.tx,w.F.tz,w.F.nx,w.F.nz);box(M,F2,-.18,w.len+.18,-.2,.1,mid-.12,mid+.14,B,'flrtd')
    k.wall(M,F2,-.18,w.len+.18,mid+.14,top,S,finestre(.7,w.len-.7,mid,{w:1,h:1.15,sill:.5,style:2,pitch:2.3,shutter:green}),P.C,j*5)
    if(!far){ // timbers, braces, a flower box under each upper window
      // (the posts stand between the windows, never across one)
      const cw=fila(.7,w.len-.7,2.3,1);for(const u of [-.1,...cw.slice(1).map((v,q)=>(v+cw[q])/2),w.len+.1])box(M,F2,u-.09,u+.09,0,.05,mid+.14,top,B,'flr');box(M,F2,-.18,w.len+.18,0,.05,top-.2,top,B,'fd')
      for(const u of fila(.7,w.len-.7,2.3,1)){box(M,F2,u-.62,u+.62,.02,.28,mid+.22,mid+.42,B,'flrd');if(X)for(let q=0;q<5;q++){const p=at(F2,u-.48+.24*q,.16,0);crisantemo(X,p[0],mid+.36,p[2],.14,.26,q%2?0:1,22)}}}
  }))
  P.parts.forEach((r,i)=>{r.ridge=k.gableRoof(M,{...r,hu:r.hu+.18,hv:r.hv+.18},top,1.12,P.C,{eave:1.15,rake:1,attic:true,gutter:false,tails:wood,maxRise:7});void i})
  // the name over the door, the gate: a booth lamp, striped arms, the rates
  const w=Math.min(len*.8,5.2),yb=mid-.02;box(M,F,len/2-w/2-.06,len/2+w/2+.06,.28,.36,yb-.44,yb+.16,B,'flrtd');foglio(M,F,len/2-w/2,len/2+w/2,.38,yb-.4,yb+.12,P.atl.put('vmh',w,.52,tavola("Whiteface Veterans' Memorial Highway",null,{bg:[.09,.05,.026],ink:[.82,.6,.16],font:SLAB,bord:[.82,.6,.16]})))
  for(const s of [-1,1]){const d=P.d+len/2+1.6,q=roadPoint(d,s*(PAVE+2.4),0),y1=groundAt(q.x,q.z)??q.y,a=heading(d),G=frame(q.x,q.z,-s*Math.cos(a),-s*Math.sin(a),Math.sin(a),-Math.cos(a))
    box(M,G,-.45,.45,-.45,.45,y1-.4,y1+1.15,st,'fblr');box(M,G,-.55,.55,-.55,.55,y1+1.15,y1+1.32,sty(L.GRANITE,[.5,.5,.5],{paint:1,k:.4}),'fblrtd')
    // the arm stands open, tipped up beside the lane
    const p0=at(G,0,0,y1+1.4),p1=at(G,.7,0,y1+4.7);for(let i=0;i<6;i++){const m=t=>p0.map((v,j)=>v+(p1[j]-v)*t);beam(M,m(i/6),m((i+1)/6),.11,tr(i%2?WHITE:[.38,.04,.03]))}
    if(X){box(X,G,-.14,.14,-.14,.14,y1+1.32,y1+1.72,glow,'fblr');box(X,G,-.2,.2,-.2,.2,y1+1.72,y1+1.78,iron,'fblrtd');P.luci.push({x:q.x,y:y1+1.6,z:q.z,k:'lampione'})}}
  // a landing and steps of granite up to the door
  if(!far){const c=len/2,q=at(F,c,1.2,0),gy=Math.min(y,groundAt(q[0],q[2])??P.gf),n=Math.max(0,Math.ceil((y-.03-gy)/.18)-1);if(y-gy>.1)for(let i=0;i<=n;i++)box(M,F,c-.85,c+.85,.06,1+.32*i,gy-.4,y-.03-.18*i,sty(L.GRANITE,[.6,.6,.61],{k:.5}),'flrt')}
  cartello(P,'prato',2.6,1.9,P.atl.put('rates',2.6,1.9,(g,W,h)=>{g.fillStyle=css([.1,.055,.03]);g.fillRect(0,0,W,h);g.strokeStyle=css([.82,.6,.16]);g.lineWidth=h*.015;g.strokeRect(h*.03,h*.03,W-h*.06,h*.94);const i=css([.86,.64,.2]);riga(g,"WHITEFACE VETERANS'",SLAB,W/2,h*.15,W*.86,h*.13,i);riga(g,'MEMORIAL HIGHWAY',SLAB,W/2,h*.29,W*.86,h*.13,i);riga(g,'Summit 4,867 ft · 5 miles',SERIF,W/2,h*.47,W*.8,h*.1,i);riga(g,'STOP AT TOLL HOUSE',SANS,W/2,h*.65,W*.86,h*.09,i);riga(g,'25 MPH · USE LOW GEAR ON DESCENT',SANS,W/2,h*.8,W*.86,h*.09,i);usura(g,W,h,1,6)}),{dd:-16,post:[.1,.06,.035],l:3})
  prato(P,{o:4,h:8,u:-.1})
}
const costruttori={bottega,officina,posta,biblioteca,municipio,banca,stazione,chiesa,pompieri,motel,locanda,gola,gelati,diner,stewart,pensilina,mercato:capannone,marina:capannone,teatro,casello,banco}

// what the village streets need to know of a front (real-yard.js): where the
// walk runs and how deep the forecourt is
function fronte(k,f){
  const P=prepare(f,true,{k,luci:[]}),s=f.luogo;if(/pensilina|casello|banco/.test(s.k))return null
  pianta(P,s.k==='chiesa'||s.k==='marina'?'gable':/motel|locanda|gola|posta|biblioteca|municipio|banca|stazione|stewart|gelati|diner|mercato|officina/.test(s.k)?'long':null)
  const r=roadPoint(P.d,0,0),dn=(r.x-P.F.ox)*P.F.nx+(r.z-P.F.oz)*P.F.nz
  return {d:P.d,side:P.side,dist:dn,dn,sgombro:s.k==='pompieri',F:/chiesa|biblioteca|municipio|locanda|stewart|mercato|gelati|diner|motel/.test(s.k)?null:P.F,len:P.len}
}
for(const f of luoghi)f.luogo.fronte=k=>fronte(k,f)

// what each lamp throws on the ground around it at dusk (lumi.js)
const luce={stradale:{kind:'post',power:1.25,radius:20,color:[1,.85,.62]},lampione:{kind:'post'},portico:{kind:'porch'},parete:{kind:'porch'},collo:{kind:'porch',power:.7,radius:6},
  insegna:{kind:'sign',power:1.2,color:[1,.8,.6]},pensilina:{kind:'shop',power:1.8,radius:16,color:[1,.95,.84]},officina:{kind:'shop',power:.7,color:[1,.92,.78]},vetrina:{kind:'shop'}}
const CELL=120,NEAR=60,BLOCK=480,FAR=[125,170],CLOSE=[52,75] // metres from the car over which a point changes its level (cambio.js)
// the car's reflection probe (256 px a side) gets the far shells at any distance
class Blocco extends T.LOD{update(cam){super.update(cam);if(cam.parent?.type==='CubeCamera'){this.levels[0].object.visible=false;this.levels[1].object.visible=true}}}
// several cell meshes in one, their corners moved to the block's centre
function fondi(list,ox,oz){
  const n=list.reduce((s,[g])=>s+g.attributes.position.count,0),m=list.reduce((s,[g])=>s+g.index.count,0),out=new T.BufferGeometry(),idx=n>65535?new Uint32Array(m):new Uint16Array(m)
  for(const key of ['position','nrm','wuv','tint','info']){const a=list[0][0].attributes[key],b=new a.array.constructor(n*a.itemSize);let at=0;for(const [g,c] of list){const v=g.attributes[key].array;b.set(v,at);if(key==='position')for(let i=at;i<at+v.length;i+=3){b[i]+=c.ox-ox;b[i+2]+=c.oz-oz}at+=v.length}out.setAttribute(key,new T.BufferAttribute(b,a.itemSize,a.normalized))}
  let at=0,v=0;for(const [g] of list){const a=g.index.array;for(let i=0;i<a.length;i++)idx[at++]=a[i]+v;v+=g.attributes.position.count}
  out.setIndex(new T.BufferAttribute(idx,1));out.computeBoundingSphere();return out
}
export const loadLuoghi=(u,houses)=>intera(erigiLuoghi(u,houses))
export function* erigiLuoghi(u,houses){ // (in pieces: primo.js)
  if(!real||!houses?.userData.material)return null
  const root=new T.Group();root.name='Real places'
  const k=kit(),cells=new Map(),nears=new Map(),luci=[],atlas=new Atlante()
  const cell=(x,z)=>{const i=Math.floor(x/CELL),j=Math.floor(z/CELL),key=i+','+j;let c=cells.get(key);if(!c){const ox=(i+.5)*CELL,oz=(j+.5)*CELL;cells.set(key,c={ox,oz,D:new Mesh(ox,oz,true),F:new Mesh(ox,oz),G:new Mesh(ox,oz)})}return c}
  const near=(x,z)=>{const i=Math.floor(x/NEAR),j=Math.floor(z/NEAR),key=i+','+j;let c=nears.get(key);if(!c){const ox=(i+.5)*NEAR,oz=(j+.5)*NEAR;nears.set(key,c={ox,oz,X:new Mesh(ox,oz)});c.X.siepi=new Siepi(ox,oz)}c.X.Y=minuta(x,z);return c.X}
  const cars=houses.userData.cars||[]
  const Q={k,cell,near,atlas,luci,cars,varchi,tabelle:[],posti:houses.userData.posti,catasto:houses.userData.catasto??[],houses,free:libero,messi:pali().flatMap(v=>v.line.map(p=>[p.x,p.z])),pali:[...pali().flatMap(v=>v.line.map(p=>[p.x,p.z])),...lampioni.map(v=>[v[2],v[4]])],stecche,bassi:[...bidoni,...buche.map(b=>{const d=Math.abs(b),s=Math.sign(b),p=roadPoint(d,s*accosto(d,s,.25),0);return [p.x,p.z,.3]})],u}
  for(const f of luoghi){
    const make=costruttori[f.luogo.k];if(!make)continue
    yield
    let cx=0,cz=0;for(const q of f.p){cx+=q[0]/f.p.length;cz+=q[1]/f.p.length}
    const c=cell(cx,cz)
    for(const far of [false,true]){yield;const P=prepare(f,far,Q);P.M=far?c.F:c.D;P.X=far?null:near(cx,cz);P.G=c.G;P.M.casa();P.X?.casa()
      cantiere.f=f;try{make(P)}catch(e){console.warn('luogo',f.luogo.k,f.luogo.t,e)}cantiere.f=null;if(!far)f.prese=P.prese}
    // a car or two left on the drive
    if(f.luogo.via){const [d,l]=f.luogo.via,s=Math.sign(l),a=heading(d);for(const [q,h] of [[l-3*s,1],[l-9.4*s,hash(d,2)]])if(h>.4){const p=roadPoint(d+1.35,q,0),y=groundAt(p.x,p.z);if(y!=null)cars.push({x:p.x,y:y+.1,z:p.z,yaw:Math.atan2(s*Math.cos(a),-s*Math.sin(a)),busy:1})}}
  }
  for(const f of Q.poi||[])try{f()}catch(e){console.warn('luogo',e)}
  yield;yield* arredo(Q);yield;yield* muretti(Q);yield
  for(const l of luci)addLamp({x:l.x,y:l.y,z:l.z,dir:l.dir,...luce[l.k]})
  // the houses' program with this module's own signs
  const src=houses.userData.material,map=atlas.texture();map.needsUpdate=true
  const material=new T.ShaderMaterial({name:'Real places',vertexShader:src.vertexShader,fragmentShader:src.fragmentShader,uniforms:{...src.uniforms,bSigns:{value:map},bProbe:{value:null}}})
  const ground=lite&&!rich?new T.ShaderMaterial({name:'Real forecourts',vertexShader:src.vertexShader,fragmentShader:src.fragmentShader,uniforms:material.uniforms,polygonOffset:true}):platzMaterial(material.uniforms,u) // (platz.js)
  ground.polygonOffsetFactor=-3;ground.polygonOffsetUnits=-6
  // near by: walls without glass, and the shop panes with the room behind them
  // (buildingMaterial in real-casa.js says why); windows and doors keep material
  const con=(name,D)=>lite&&!(rich&&D==='VETRINA')?material:new T.ShaderMaterial({name,vertexShader:src.vertexShader,fragmentShader:src.fragmentShader,uniforms:material.uniforms,defines:{[D]:1}})
  const muri=con('Real places / walls and roofs','MURI'),vetro=con('Real places / shop windows','VETRINA')
  const dummy=new T.WebGLCubeRenderTarget(4).texture,uni=material.uniforms,meshes=[]
  const probe=(r,s,c,g,m)=>{const rt=r.getRenderTarget(),want=rt?.isWebGLCubeRenderTarget?dummy:u.probe?.value??dummy;if(uni.bProbe.value!==want){uni.bProbe.value=want;m.uniformsNeedUpdate=true}}
  const add=(g,name)=>{const una=(g,q)=>{const m=new T.Mesh(g,q);m.name=name;if(!lite)m.onBeforeRender=probe;meshes.push(m);return m},m=una(g,g.divisa?muri:material);if(g.finestre)m.add(una(g.finestre,material));if(g.vetrine)m.add(una(g.vetrine,vetro));return m}
  // T.LOD measures to its own position in 3D: put it at the height of the
  // things it holds, or no detail is ever drawn on a mountain road
  // A draw costs the CPU 8 microseconds however small it is, and a straight
  // village road shows seventy far shells at once. So the cells hang in blocks
  // of 480 m; a block whose cells are all past their detail is one mesh.
  const blocks=new Map(),blockOf=c=>{const i=Math.floor(c.ox/BLOCK),j=Math.floor(c.oz/BLOCK),key=i+','+j;let b=blocks.get(key);if(!b)blocks.set(key,b={ox:(i+.5)*BLOCK,oz:(j+.5)*BLOCK,g:new T.Group(),lods:[],far:[]});return b}
  const lodAt=(c,name,g,reach)=>{g.computeBoundingBox();const l=new Passaggio(u),y=(g.boundingBox.min.y+g.boundingBox.max.y)/2,b=blockOf(c);l.name=name;l.position.set(c.ox,y,c.oz);l.lift=o=>{o.position.y=-y;return o};b.g.add(l);b.lods.push([l.position,reach]);return l}
  const gusci=[],piazze=[]
  for(const [key,c] of cells){
    yield satt()
    let gd=c.D.geometry(),gf=c.F.geometry(),gg=c.G.geometry()
    if(lite){ // (as in real-buildings.js)
      gd=intero(gd)
      if(gf)gusci.push({g:gf,x:c.ox,z:c.oz,k:5})
      if(gg){calpesta(gg,c.ox,c.oz);piazze.push({g:gg,x:c.ox,z:c.oz})}
      gf=gg=null
    }
    if(gf)blockOf(c).far.push([gf,c])
    if(gd||gf){const l=lodAt(c,'Places • '+key,gd||gf,FAR[1]+CELL);l.pair(gd&&l.lift(add(gd,'detail')),gf&&l.lift(add(gf,'far')),...FAR)}
    if(gg){calpesta(gg,c.ox,c.oz);const m=new T.Mesh(gg,ground);m.position.set(c.ox,0,c.oz);m.name='Drives • '+key;m.layers.set(7);m.onBeforeRender=probe;blockOf(c).g.add(m);meshes.push(m)} // flat ground: main camera only
  }
  for(const [key,c] of nears){yield satt();const g=c.X.geometry();if(!g)continue;const l=lodAt(c,'Fittings • '+key,g,CLOSE[1]+NEAR),m=add(g,'near'),v=siepeMesh(c.X.siepi,u);if(v){m.add(v);meshes.push(v)}l.pair(l.lift(m),null,...CLOSE)}
  if(lite){
    for(const [key,b] of blocks){b.g.name='Block • '+key;root.add(b.g)}
    yield* pareggiando();yield;houses.userData.unisci();yield
    for(const [name,m,list] of [['Real far shells • places',material,gusci],['Drives • places',ground,piazze]])if(list.length){const q=new Quartiere(name,u,m,list);if(m===ground)q.layers.set(7);root.add(q);meshes.push(q)}
  }else for(const [key,b] of blocks){
    const l=new Blocco(),ys=b.lods.map(v=>v[0].y),y=ys.length?(Math.min(...ys)+Math.max(...ys))/2:0;l.name='Block • '+key;l.position.set(b.ox,y,b.oz);b.g.position.set(-b.ox,-y,-b.oz)
    // by the triangle inequality no cell is nearer than its own switch
    const reach=b.lods.reduce((m,[p,r])=>Math.max(m,p.distanceTo(l.position)+r),0)+1
    l.addLevel(b.g,0);const far=b.far.length?add(fondi(b.far,b.ox,b.oz),'far'):new T.Object3D();far.position.y=-y;l.addLevel(far,reach);root.add(l)
  }
  // the third level (minuta, real-buildings.js) of houses, places and streets together
  {const terzo=[],[da,a]=FASCE.at(-1);for(const c of minuzie.values()){const g=c.geometry();if(!g)continue;yield
    if(lite){terzo.push({g,x:c.ox,z:c.oz,k:FASCE.length});continue}
    const l=new Passaggio(u),y=g.boundingSphere.center.y,m=add(g,'close');l.name='Close fittings';l.position.set(c.ox,y,c.oz);m.position.y=-y;m.layers.set(7);root.add(l);l.pair(m,null,da,a)}
  minuzie.clear();if(terzo.length){const q=new Quartiere('Close fittings',u,material,terzo);q.layers.set(7);root.add(q);meshes.push(q)}} // main camera only: too fine for shadows and mirrors
  for(const w of Q.wires||[])root.add(w)
  // the grass keeps off these too, and the warm-up links and uploads them
  houses.userData.meshes?.push(...meshes)
  root.userData={meshes,luci,material,atlas,registro:Q.registro,tabelle:Q.tabelle,fermate:Q.fermate}
  return root
}
