// Real routes: yard and village dressing around the mapped buildings, all
// STYLED (OSM has no barriers, gardens or furniture in the route files):
// foundation plantings (yew, boxwood, burning bush red in October, dried
// hydrangea), small ornamental trees, picket / split-rail fences and dry
// stone walls along the road frontage (sparse), sheds, propane tanks,
// satellite dishes, garden beds, porch rockers, pumpkins and corn stalks,
// a generic US flag, porch and door lamps (lit at dusk); in the village
// cores sidewalks with a kerb, cast-iron street lamps, benches, planters,
// and forecourts before shops and civic buildings with their parking.
// Geometry goes into the building cells' detail meshes (one draw per cell,
// gone with the cell's far LOD); nothing here is instanced separately.
import {L,C} from './real-casa.js'
import {BROAD,ACERO} from './real-siepi.js'
import {real,towns,roadPoint,heading,apron,PAVE} from './route.js'
import {suolo} from './suolo.js'
import {basso,piede} from './calpesto.js' // every leg on its own ground
import {lampioni,varchi,marciapiedi,sedili,pali,copre} from './luoghi-dati.js'
import {ottobre} from './ottobre.js'
import {bordo} from './real-viali.js'
import {posa,posato} from './lastrico.js'
import {scivolo} from './real-fianchi.js'
import {suVia} from './sign-sites.js'
import {crisantemi,sedia,tavolo,barca as scafo,bandiera as asta} from './cortile.js'

let K=null,XN=null
const TAU=Math.PI*2
const hsh=(x,k)=>{const s=Math.sin(x*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)}

// The leaves of a heap or shrub lie flat on the side each face looks to: one slanted
// projection for all of them drew them out into straw on top of a flat heap.
const fronde=(x,y,z,r,h)=>(...f)=>{
  let a=0,b=0,c=0;for(const q of f){a+=q[0]-x;b+=q[1]-y;c+=q[2]-z}
  a=Math.abs(a)/(r*r);b=Math.abs(b)/(h*h);c=Math.abs(c)/(r*r)
  const o=[],u=a>c&&a>b?2:0,v=b>=a&&b>=c?2:1;for(const q of f)o.push(q[u],q[v]);return o
}
// a lumpy ellipsoid on the ground: shrubs, pumpkins, tree crowns
export function blob(M,x,y,z,r,h,S,seed,lump=.22,la=4,lo=8,sink=.15){
  // What stands on the ground closes with it all round, on a bank as well: the lowest
  // ring used to end a fifth of the height above the lawn, and heaps of leaves hung
  // half in the air. (A crown on its stem stays round.)
  const ring=[],cy=y+h*.42,g=real?suolo(x,z):null,terra=g!=null&&y-g<.4,gx=terra?(suolo(x+r,z)-suolo(x-r,z))/(2*r):0,gz=terra?(suolo(x,z+r)-suolo(x,z-r))/(2*r):0
  for(let i=0;i<la;i++){
    const ph=-.35+(Math.PI/2+.35)*i/la,row=[]
    for(let j=0;j<lo;j++){
      const th=TAU*j/lo+i*.4,n=1+lump*(hsh(seed*7.1+i*3.1+j*1.7,5)-.5)*2
      const e=r*Math.cos(ph)*n*(i?1:S.code===C.CORE?.6:terra?.9:1) /* (a bush stands on a narrow foot, or its smooth inside shows under the leaves) */,dx=Math.cos(th)*e,dz=Math.sin(th)*e
      row.push([x+dx,terra&&!i?Math.max(y-.9,Math.min(y-sink,g+gx*dx+gz*dz-.05)):Math.max(y-sink,cy+Math.sin(ph)*h*.58*n),z+dz,th,ph])
    }
    ring.push(row)
  }
  const top=[x,cy+h*.58*(1+lump*.3*(hsh(seed,9)-.5)),z]
  if(S.code===C.LEAF&&M.dolce){// foliage is round: flat facets turn a bush into crumpled foil
    const nn=p=>{const a=(p[0]-x)/r,b=(p[1]-cy)/(h*.58),c=(p[2]-z)/r,l=Math.hypot(a,b,c)||1;return [a/l,b/l,c/l]},N=ring.map(q=>q.map(nn)),uv=fronde(x,cy,z,r,h*.58)
    for(let i=0;i<la;i++)for(let j=0;j<lo;j++){const e=(j+1)%lo,a=ring[i][j],b=ring[i][e]
      if(i+1<la){const c=ring[i+1][e],d=ring[i+1][j];M.dolce([a,b,c,d],[N[i][j],N[i][e],N[i+1][e],N[i+1][j]],uv(a,b,c,d),S)}
      else M.dolce([a,b,top],[N[i][j],N[i][e],[0,1,0]],uv(a,b,top),S)}
    return
  }
  for(let i=0;i<la;i++)for(let j=0;j<lo;j++){
    const a=ring[i][j],b=ring[i][(j+1)%lo]
    const th=a[3]+TAU/lo/2,ph=a[4],c=i+1<la?ring[i+1][(j+1)%lo]:null,d=i+1<la?ring[i+1][j]:null
    const nrm=[Math.cos(th)*Math.cos(ph+.2),Math.sin(ph+.2),Math.sin(th)*Math.cos(ph+.2)]
    const uv=S.code===C.LEAF?fronde(x,cy,z,r,h*.58):(...f)=>f.flatMap(p=>[p[0]+p[2]*.7,p[1]])
    if(c)M.face([a,b,c,d].map(p=>p.slice(0,3)),uv(a,b,c,d),S,nrm)
    else M.face([a.slice(0,3),b.slice(0,3),top],uv(a,b,top),S,nrm)
  }
}
// a wheeled refuse cart: tapered body, lid with a lip, handle and wheels behind
function carrello(X,G,y,S){
  const {box,at,sty}=K,P=(u,o,h)=>at(G,u,o,y+h),b=[[-.2,-.22],[.2,-.22],[.2,.24],[-.2,.24]],t=[[-.29,-.33],[.29,-.33],[.29,.34],[-.29,.34]],ns=[[0,-1],[1,0],[0,1],[-1,0]],lid={...S,col:S.col.map(c=>c*.8),neve:p=>y+1.06-.1027*((p[0]-G.ox)*G.nx+(p[2]-G.oz)*G.nz+.36)},dark=sty(C.DARK,[.03,.03,.03])
  for(let i=0;i<4;i++){const j=(i+1)%4,n=ns[i];X.face([P(...b[i],.05),P(...b[j],.05),P(...t[j],.96),P(...t[i],.96)],[0,0,.5,0,.6,.95,-.1,.95],S,[G.tx*n[0]+G.nx*n[1],-.05,G.tz*n[0]+G.nz*n[1]])}
  box(X,G,-.305,.305,-.35,.355,y+.93,y+.975,lid,'fblrd')
  X.face([P(-.31,-.36,1.06),P(.31,-.36,1.06),P(.31,.37,.985),P(-.31,.37,.985)],[0,0,.6,0,.6,.7,0,.7],lid,[0,1,0])
  for(const s of [-1,1])X.face([P(s*.31,-.36,.97),P(s*.31,.37,.97),P(s*.31,.37,.985),P(s*.31,-.36,1.06)],[0,0,.7,0,.7,.02,0,.1],lid,[G.tx*s,0,G.tz*s])
  X.face([P(-.31,.37,.95),P(.31,.37,.95),P(.31,.37,.985),P(-.31,.37,.985)],[0,0,.6,0,.6,.04,0,.04],lid,[G.nx,0,G.nz]);X.face([P(-.31,-.36,.97),P(.31,-.36,.97),P(.31,-.36,1.06),P(-.31,-.36,1.06)],[0,0,.6,0,.6,.09,0,.09],lid,[-G.nx,0,-G.nz])
  box(X,G,-.25,.25,-.44,-.4,y+.9,y+.94,S,'fblrtd');for(const s of [-1,1]){box(X,G,s*.24-.02,s*.24+.02,-.42,-.32,y+.88,y+.94,S,'lrtd');drum(X,at(G,s*.25,-.25,y+.12),[G.tx,0,G.tz],.12,.06,dark,16);drum(X,at(G,s*.25,-.25,y+.12),[G.tx,0,G.tz],.05,.075,{...dark,col:[.16,.16,.16]},10)}
  // moulded parts: a panel on side i, s0..s1 of its width, h0..h1 up, d proud
  const lerp=(a,b_,k)=>a+(b_-a)*k,piano=(i,s0,s1,h0,h1,d,Z=S)=>{
    const j=(i+1)%4,n=ns[i],N=[G.tx*n[0]+G.nx*n[1],0,G.tz*n[0]+G.nz*n[1]],q=(s,h,e)=>{const a=h/.91;return P(lerp(lerp(b[i][0],t[i][0],a),lerp(b[j][0],t[j][0],a),s)+n[0]*e,lerp(lerp(b[i][1],t[i][1],a),lerp(b[j][1],t[j][1],a),s)+n[1]*e,h+.05)}
    const uv=[0,0,.1,0,.1,.1,0,.1],e=q(s1,h0,0),f=q(s0,h0,0),w=Math.hypot(e[0]-f[0],e[2]-f[2])||1,L_=[(e[0]-f[0])/w,0,(e[2]-f[2])/w]
    X.face([q(s0,h0,d),q(s1,h0,d),q(s1,h1,d),q(s0,h1,d)],uv,Z,N);X.face([q(s0,h1,0),q(s1,h1,0),q(s1,h1,d),q(s0,h1,d)],uv,Z,[0,1,0]);X.face([q(s0,h0,0),q(s1,h0,0),q(s1,h0,d),q(s0,h0,d)],uv,Z,[0,-1,0])
    X.face([q(s1,h0,0),q(s1,h0,d),q(s1,h1,d),q(s1,h1,0)],uv,Z,L_);X.face([q(s0,h0,0),q(s0,h0,d),q(s0,h1,d),q(s0,h1,0)],uv,Z,L_.map(v=>-v))}
  for(let i=0;i<4;i++)piano(i,-.03,1.03,.78,.9,.018)
  piano(2,.1,.9,.52,.66,.003,dark);piano(2,.06,.94,.565,.605,.024);for(const s of [.1,.47,.84])piano(2,s,s+.06,.05,.46,.012)
  for(const i of [1,3])for(const s of [.2,.47,.74])piano(i,s,s+.06,.08,.7,.012)
  piano(2,.34,.66,.7,.76,.006,sty(C.TRIM,[.56,.56,.53])) // the house number
  const pl=(u,o,e)=>P(u,o,1.06-.075*(o+.36)/.73+e),T4=[[-.23,-.27],[.23,-.27],[.23,.28],[-.23,.28]];X.face(T4.map(q=>pl(...q,.022)),[0,0,.5,0,.5,.6,0,.6],lid,[0,1,0])
  for(let i=0;i<4;i++){const p=T4[i],q=T4[(i+1)%4],n=ns[i];X.face([pl(p[0]+n[0]*.025,p[1]+n[1]*.025,0),pl(q[0]+n[0]*.025,q[1]+n[1]*.025,0),pl(...q,.022),pl(...p,.022)],[0,0,.5,0,.5,.03,0,.03],lid,[G.tx*n[0]+G.nx*n[1],.8,G.tz*n[0]+G.nz*n[1]])}
  box(X,G,-.1,.1,.37,.405,y+.955,y+.975,lid,'flrtd')
}
// October mums in a pot or a bed: a broad dome, a little uneven, that the
// material covers with small blooms edge to edge (real-casa.js, code MUM).
// In green it is a clipped shrub: leaves, each its own card.
// Near by, cards with real heads lie on it (V, real-siepi.js).
const K3={hash:hsh,sty:(code,col,o={})=>({code,col,paint:0,g:-1e4,e:1e4,seed:0,...o})}
export function mum(M,x,y,z,r,h,S,seed=0,n=48){
  if(S.col[1]<S.col[0]||S.col[1]<S.col[2]){
    h=Math.min(h,1.5*r) // broader than high: nobody sells them as balls
    // where the road passes near, its heads and leaves one by one (M.Y, under 38 m)
    if(M.Y){crisantemi({X:M,Y:M.Y},K3,{ox:x,oz:z,tx:1,tz:0,nx:0,nz:1},0,0,y,{seed:seed+(S.seed||0)%37,r,h:Math.min(h,1.2*r),col:S.col});return}
    const V=M.siepi,T_={...S,code:C.MUM,seed:V?.fiorito?220:(S.seed||0)%190},la=6,lo=16,i0=M.count // (seed 220: heads lie on it)
    for(let i=0;i<=la;i++)for(let j=0;j<lo;j++){
      const t=1.98*i/la,a=TAU*(j+.5*(i&1))/lo,s=Math.sin(t),c=Math.cos(t),e=1+.13*(hsh(i*17+j+seed,1)-.5)+.05*Math.sin(3*a+seed)
      M.vtx([x+Math.cos(a)*s*r*e,y+h*(c>0?.4+.6*c**.8*(i?e:1):.4+1.1*c),z+Math.sin(a)*s*r*e],[Math.cos(a)*s,c+.05,Math.sin(a)*s],Math.cos(a)*r*t,Math.sin(a)*r*t,T_)
    }
    for(let i=0;i<la;i++)for(let j=0;j<lo;j++){const a=i0+i*lo+j,b=i0+i*lo+(j+1)%lo,c=a+lo,d=b+lo;i&1?M.idx.push(a,b,d,a,d,c):M.idx.push(a,b,c,b,d,c)}
    V?.fiori(x,y,z,r,h,S.col,seed)
    return
  }
  // A clipped box bush: twigs from the trees' own leaf picture close about a dark core. (A hundred single squares hung in the air round a bare ball before.)
  if(M.siepi?.k){blob(M,x,y,z,r*.84,h*.84,{...S,code:C.CORE},seed,.04,5,11,.02);M.siepi.cespuglio(x,y,z,r*.96,h*.98,S.col,seed*3.7,{l:.075+.27*r,dense:2.5,low:.44,round:1.8,raso:1});return}
  blob(M,x,y,z,r*.9,h*.92,{...S,col:S.col.map((m,i)=>m*.5+[.01,.018,.006][i])},seed,.08,3,7,.02) // in full bloom no green shows
  for(let i=0;i<n;i++){
    const c=1-(i+.5)/n*1.15,s=Math.sqrt(Math.max(0,1-c*c)),a=i*2.39996+seed,j=.88+.24*hsh(i+seed,2),nx=s*Math.cos(a),nz=s*Math.sin(a),e=.6*(hsh(i+seed,3)-.5),g=.6*(hsh(i+seed,4)-.5)
    const p=[x+nx*r*j,y+h*(.42+.56*c*j),z+nz*r*j],q=Math.min(r*.15,.032)*(.75+.6*hsh(i+seed,5)),t=[-Math.sin(a),e,Math.cos(a)],b=[-Math.cos(a)*c,s+.02,-Math.sin(a)*c+g],w=hsh(i+seed,6)*1.57,cw=Math.cos(w)*q,sw=Math.sin(w)*q
    const v=(k,l)=>[0,1,2].map(m=>p[m]+t[m]*k+b[m]*l),u=hsh(i+seed,7)*9,f=.7+.6*hsh(i+seed,8)
    M.face([v(cw,sw),v(-sw,cw),v(-cw,-sw),v(sw,-cw)],[u,u,u+.04,u,u+.04,u+.04,u,u+.04],{...S,col:S.col.map(m=>m*f)},[nx,c+.2,nz])
  }
}
const SHRUBS=[[4,[.05,.1,.045]],[3,[.075,.12,.045]],[1.1,[.16,.033,.036]],[.7,[.19,.06,.032]],[1.5,[.11,.13,.05]],[1,[.19,.06,.04]],[1,[.16,.17,.06]]]
const wpick=(list,h)=>{let t=0;for(const [w] of list)t+=w;let a=h*t;for(const e of list){a-=e[0];if(a<=0)return e[1]}return list[list.length-1][1]}
// a run of posts with rails or pickets, or a dry-stone wall, along a frame
// Fences wait until every house has laid its drive.
const attesa=[]
export const poi=f=>attesa.push(f)
// What stands at the roadside: poles and lamps (luoghi-dati.js), then the
// bins and mailboxes of the houses. The hydrants come last (arredo.js).
let impegni=null
export const buche=[] // where along the road the mailboxes stand; posti: [d, side, x, z, y, which way the road is] of those at a drive
buche.posti=[]
export const bidoni=[],stecche=[] // bins [x,z,r] and runs of fence [x0,z0,x1,z1]: the boards keep clear of them (real-luoghi.js, arredo.js)
export const passi=[] // where the front walks reach it
export const ingombro=(x,z,r)=>{impegni??=[...passi,...lampioni.map(v=>[v[2],v[4]]),...pali().flatMap(v=>v.line.map(p=>[p.x,p.z]))];return impegni.some(q=>Math.hypot(q[0]-x,q[1]-z)<r)}
// the first free place from d on, in steps of e, l metres from the middle
export const primo=(d,e,l,r)=>{for(let i=0;i<9;i++){const p=roadPoint(d+e*i,l,0);if(!ingombro(p.x,p.z,r)&&!suVia(p.x,p.z,.25)&&!posato(p.x,p.z,.12)){impegni.push([p.x,p.z]);return p}}return null}
export function recinti(k,fronts){K=k;impegni=null;buche.length=0;buche.posti=[];passeggio=[-1,1].map(s=>tratti(fronts,s));for(const f of attesa)f();attesa.length=0}
// spans of the village walk along one side of the route: where a shop or a
// civic building fronts it within 30 m, and on past the houses to the next one
// in the same village, so that no walk leads nowhere
let passeggio=[[],[]]
const tratti=(fronts,s)=>{
  const spans=[];for(const d of fronts.filter(f=>f.side===s&&f.dist<34).map(f=>f.d).sort((a,b)=>a-b)){const t=spans[spans.length-1];if(t&&(d-22<t[1]+25||d-22<t[1]+210&&towns.some(([a,b])=>t[1]>a-40&&t[1]<b+5&&d-22>a-5&&d-22<b+40)))t[1]=d+22;else spans.push([d-22,d+22])}
  // each end runs on to the next lane, drive or lot if there is one within 32 m
  const fino=(d,e)=>{for(let i=0;i<=32;i++){const t=d+e*i;if(t<2||t>real.length-2)break;const q=roadPoint(t,s*(PAVE+1.8),0),g=K.groundAt(q.x,q.z);if(K.paved(q.x,q.z,.1))return t+e;if(g==null||Math.abs(g-roadPoint(t,s*(PAVE+.9),0).y)>.45)break}return d}
  return spans.filter(([d0,d1])=>towns.some(([a,b])=>d1>a-40&&d0<b+40)).map(([a,b])=>[fino(a,-1),fino(b,1)])}
// how far out (from the middle of the road) a thing m metres deep to its
// middle stands: behind the walk, else clear of the edge line
export const accosto=(d,s,m)=>PAVE+(passeggio[s>0?1:0].some(([a,b])=>d>a-1&&d<b+1)?2.8:1.24)+apron(d,s)+m
function fence(M,F,u0,u1,off,kind,gaps,seed,R_in){
  const {box,sty,at,groundAt}=K
  const white=sty(C.TRIM,[.78,.77,.73],{seed:2}),lista={...white,fine:1},wood=sty(L.BARN,[1,1,1],{seed:3}),blu=real?.id==='ny23a',stone=blu?sty(L.BLUESTONE,[.2,.2,.195],{paint:1,seed:4,k:.9}):sty(L.FIELD,[.25,.242,.226],{paint:1,seed:4,k:1.1})
  // (dry-laid: flat bluestone in the Catskills, field stones elsewhere, the caps from the same ledge)
  const sasso=v=>{const k=.78+.42*hsh(v+seed,15),c=(blu?[[.2,.2,.2],[.17,.178,.185],[.215,.205,.185],[.15,.155,.155],[.23,.23,.222]]:[[.25,.24,.222],[.21,.21,.205],[.27,.25,.215],[.19,.185,.172],[.29,.285,.27]])[Math.floor(hsh(v+seed,21)*4.99)];return sty(L.GRANITE,c.map(q=>q*k),{paint:1,seed:hsh(v,22)*200,k:.5})}
  // open where the front walk goes through: the middle of one section
  const step=kind==='rail'?3:kind==='wall'||kind==='hedge'?1.5:2.4,vc=gaps.varco,chiusa=u=>vc==null||Math.abs(u-vc)>.4;if(vc!=null)u0=vc-step/2-Math.floor((vc-step/2-u0)/step)*step
  const rosso=hsh(seed,1)>=.78,leaf=kind==='hedge'&&sty(C.CORE,rosso?[.15,.045,.032]:[.055,.095,.04],{seed:9})
  const free=u=>!gaps.some(([a,b])=>u>a&&u<b)&&!(q=>K.paved(q[0],q[2],.45)||bordo(q[0],q[2])<1.75)(at(F,u,off,0))
  // no stumps: where the gaps leave less than seven metres nothing is built, nor four metres beside a walk
  const lib=[];for(let u=u0;u<=u1+1e-3;u+=step){const q=at(F,u,off,0);lib.push(groundAt(q[0],q[2])!=null&&free(u)&&free(u+step*.5))}
  for(let i=0,j;i<lib.length;i=j){j=i+1;if(!lib[i])continue;while(lib[j])j++;if((j-i-1)*step<6.5){lib.fill(false,i,j);continue}
    let k=i;while(k<j-1&&chiusa(u0+(k+.5)*step))k++;if(k<j-1){if((k-i)*step<4)lib.fill(false,i,k+1);if((j-k-2)*step<4)lib.fill(false,k+1,j)}}
  for(let i=0,j;i<lib.length;i=j){j=i+1;if(!lib[i])continue;while(lib[j])j++;const a=at(F,u0+i*step,off,0),b=at(F,u0+(j-1)*step,off,0);stecche.push([a[0],a[2],b[0],b[2]])}
  // a dry wall runs out into the lawn: from its free ends it gains height over
  // two metres; only beside a walk it stands whole to the end
  const pezzo=i=>i>0&&i<lib.length&&lib[i-1]&&lib[i]&&chiusa(u0+(i-.5)*step)
  const calo=v=>{const t=(v-u0)/step;let a=Math.max(1,Math.min(lib.length-1,Math.ceil(t-1e-6))),b=a;while(pezzo(a-1))a--;while(pezzo(b+1))b++
    const q=Math.min(chiusa(u0+(a-1.5)*step)?t-a+1:9,chiusa(u0+(b+.5)*step)?b-t:9)*step/2.2;return q>=1?1:.2+.8*(1-(1-Math.max(0,q))**1.6)}
  let prev=null,run=0,idx=0
  for(let u=u0;u<=u1+1e-3;u+=step){
    const q=at(F,u,off,0),y=groundAt(q[0],q[2])
    if(!lib[idx++]){prev=null;run=0;continue}
    const G=K.frame(q[0],q[2],F.tx,F.tz,F.nx,F.nz)
    if(kind==='hedge'){// clipped, a little uneven, a gap where the winter took a plant; its dark inside follows the ground and stays under the leaves
      if(prev!=null&&chiusa(u-step/2)&&hsh(u*.7+seed,8)>.05&&!R_in?.(q[0],q[2],.6)){const h=.88+.35*hsh(seed,2),w=.34+.06*hsh(seed,4),g0=prev,onda=v=>1+.05*Math.sin(v*1.3+seed)+.03*Math.sin(v*3.7+seed*2)
        const P=(t,o,v)=>at(F,u-step+t,off+o,g0+(y-g0)*t/step+v*(v>0?onda(u-step+t):1)),last=u+step>u1+1e-3||!chiusa(u+step/2)||!free(u+step)||!free(u+step*1.5)||hsh((u+step)*.7+seed,8)<=.05,a=run?0:.12,b=last?step-.12:step,t=h*.88
        for(const e of [-1,1])M.face([P(a,e*w*.8,-.2),P(b,e*w*.8,-.2),P(b,e*w*.62,t),P(a,e*w*.62,t)],[u+a,0,u+b,0,u+b,t+.2,u+a,t+.2],leaf,[F.nx*e,.2,F.nz*e])
        M.face([P(a,-w*.62,t),P(b,-w*.62,t),P(b,w*.62,t),P(a,w*.62,t)],[u+a,0,u+b,0,u+b,w*1.24,u+a,w*1.24],leaf,[0,1,0])
        for(const [x,e,si] of [[a,-1,!run],[b,1,last]])if(si)M.face([P(x,-w*.8,-.2),P(x,w*.8,-.2),P(x,w*.62,t),P(x,-w*.62,t)],[0,0,w*1.6,0,w*1.42,t+.2,w*.18,t+.2],leaf,[F.tx*e,.1,F.tz*e])
        XN?.siepi?.siepe(P,step,h,w,rosso?[.2,.045,.036]:leaf.col,u+seed,[F.nx,0,F.nz],[!run,last]);run=1}else run=0
      prev=y;continue
    }
    if(kind==='wall'){
      // dry stone: battered faces that follow the ground, a wandering top, loose
      // cap stones, and a tumbled end where the wall stops
      if(prev!=null&&chiusa(u-step/2)&&Math.abs(y-prev)<1.2){
        const hh=v=>(.66+.12*hsh(seed,4)+.07*Math.sin(v*1.7+seed)+.04*Math.sin(v*4.3+seed*2))*calo(v),sec=[0,1,2,3].map(i=>{const v=u-step+step*i/3,p=at(F,v,off,0),g=groundAt(p[0],p[2])??prev+(y-prev)*i/3;return {v,g,t:g+hh(v)}}),pt=(s,o,h)=>at(F,s.v,off+o,h)
        const stein=(v,g,l,w,h,t,o=0,r=1)=>{const p=at(F,v,off+o+(hsh(v+seed,12)-.5)*.1,0),a=(hsh(v+seed,13)-.5)*.3*r,c=Math.cos(a),s=Math.sin(a);box(M,K.frame(p[0],p[2],F.tx*c+F.nx*s,F.tz*c+F.nz*s,F.nx*c-F.tx*s,F.nz*c-F.tz*s),-l/2,l/2,-w,w,g+t,g+t+h,sasso(v),'fblrt')}
        for(let i=0;i<3;i++){const a=sec[i],b=sec[i+1]
          for(const e of [-1,1])M.face([pt(a,.34*e,a.g-.25),pt(b,.34*e,b.g-.25),pt(b,.25*e,b.t),pt(a,.25*e,a.t)],[a.v,0,b.v,0,b.v,b.t-b.g+.25,a.v,a.t-a.g+.25],stone,[F.nx*e,.15,F.nz*e])
          M.face([pt(a,-.25,a.t),pt(b,-.25,b.t),pt(b,.25,b.t),pt(a,.25,a.t)],[a.v,0,b.v,0,b.v,.5,a.v,.5],stone,[0,1,0])}
        for(let v=u-step;v<u-.12;){const l=Math.min(u-v,.32+.44*hsh(v+seed,11)),m=v+l/2,cima=w=>{const q=Math.max(0,Math.min(2.999,(w-u+step)/step*3)),i=Math.floor(q);return sec[i].t+(sec[i+1].t-sec[i].t)*(q-i)},t0=cima(v),t1=cima(v+l);stein(m,Math.min(t0,t1),l-.03,.25+.07*hsh(m,16),.06+.08*hsh(m+seed,14)+.7*Math.abs(t1-t0),-.03);v+=l}
        const fine=(s,d,sana)=>{// the end closed, and stones that have slid off it; whole beside a walk
          M.face([pt(s,-.34,s.g-.25),pt(s,.34,s.g-.25),pt(s,.25,s.t),pt(s,-.25,s.t)],[0,0,.68,0,.59,s.t-s.g+.25,.09,s.t-s.g+.25],stone,[F.tx*d,.1,F.tz*d])
          for(let i=sana?7:0;i<7;i++){const a=hsh(s.v*3+i+seed,17),b=hsh(s.v*3+i+seed,18);stein(s.v+d*(-.4+.17*i*(.7+.6*a)),s.g,.2+.3*b,.1+.11*a,.12+.17*b*(1-i*.1),-.07,(a-.5)*.7,3.5)}}
        if(!run)fine(sec[0],-1,!chiusa(u-step*1.5));run=1;if(u+step>u1+1e-3||!chiusa(u+step/2)||!free(u+step)||!free(u+step*1.5))fine(sec[3],1,!chiusa(u+step/2))
      }else run=0
      prev=y;continue
    }
    // a post only where a section begins or ends, never one by itself
    const q2=at(F,u+step,off,0),y2=u+step<=u1+1e-3&&free(u+step)&&free(u+step*1.5)?groundAt(q2[0],q2[2]):null,goes=y2!=null&&Math.abs(y2-y)<=1&&chiusa(u+step/2)
    if(goes||run){const t=y+(kind==='picket'?1.05:1.15);box(M,G,-.05,.05,-.05,.05,y-.3,t,{...(kind==='picket'?{...white,g:y}:wood),neve:t},kind==='picket'?'fblr':'fblrt')
      if(kind==='picket'){box(M,G,-.066,.066,-.066,.066,t,t+.022,white,'fblrd');const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>at(G,a*.066,b*.066,t+.022)),c=at(G,0,0,t+.066);for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];M.face([a,b,c],[0,0,.13,0,.065,.08],white,[(a[0]+b[0])/2-c[0],.1,(a[2]+b[2])/2-c[2]])}}}
    run=goes?1:0
    if(goes){
      const palo=wood
      if(kind==='rail'){
        for(const h of [.45,.9]){const a=at(F,u,off,y+h),b=at(F,u+step,off,y2+h),d=.06,wood={...palo,neve:p=>a[1]+d+(b[1]-a[1])*((p[0]-a[0])*F.tx+(p[2]-a[2])*F.tz)/step}
          M.face([[a[0],a[1]-d,a[2]],[b[0],b[1]-d,b[2]],[b[0],b[1]+d,b[2]],[a[0],a[1]+d,a[2]]],[0,0,step,0,step,.12,0,.12],wood,[F.nx,0,F.nz])
          M.face([[a[0],a[1]+d,a[2]],[b[0],b[1]+d,b[2]],[b[0]+F.nx*.08,b[1]+d,b[2]+F.nz*.08],[a[0]+F.nx*.08,a[1]+d,a[2]+F.nz*.08]],[0,0,step,0,step,.1,0,.1],wood,[0,1,0])}
      }else{
        // (boards all alike and as close as their own shade drew arcs in the picture where the raster met them)
        for(const h of [.29,.84])K.beam(M,at(G,0,.05,y+h),at(G,step,.05,y2+h),.04,white,.085)
        for(let i=0,n=Math.round((step-.17)/.156);i<=n;i++){
          const a=hsh(u*7.1+i*1.37+seed,31),b=hsh(u*3.3+i*2.71+seed,32);if(b>.988)continue // (one is gone here and there)
          const p=.085+i*(step-.17)/n+.012*(b-.5),yy=y+(y2-y)*p/step,w=.041+.004*a,d=(hsh(i+u*2.9+seed,33)-.5)*.026,t=.885+.03*a,S={...lista,g:yy,col:lista.col.map(v=>v*(.92+.09*b))},P=(x,o,z)=>at(G,p+x+d*z,o,yy+z)
          for(const [o,s] of [[.095,1],[.07,-1]]){const n=[F.nx*s,0,F.nz*s];M.face([P(-w,o,-.05),P(w,o,-.05),P(w,o,t),P(-w,o,t)],[0,0,.08,0,.08,t,0,t],S,n);M.face([P(-w,o,t),P(w,o,t),P(0,o,t+.075)],[0,t,.08,t,.04,t+.07],S,n)}
          for(const s of [-1,1])M.face([P(s*w,.07,-.05),P(s*w,.095,-.05),P(s*w,.095,t),P(s*w,.07,t)],[0,0,.025,0,.025,t,0,t],S,[F.tx*s,0,F.tz*s])}
      }
    }
    prev=y
  }
}
// a length of it on the open lawns, from p to q (real-giardini.js)
export function recinto(k,X,M,p,q,kind,seed){
  const x=XN,l=Math.hypot(q.x-p.x,q.z-p.z),tx=(q.x-p.x)/l,tz=(q.z-p.z)/l;K=k;XN=X
  fence(M,k.frame(p.x,p.z,tx,tz,tz,-tx),0,l+.01,0,kind,[],seed);XN=x
}
function capsule(M,F,u,o,y,len,r,S){
  const {at}=K,n=10
  for(let i=0;i<n;i++){const a=TAU*i/n,b=TAU*(i+1)/n,P=(t,ang,rr=r)=>at(F,t,o+Math.cos(ang)*rr,y+r+Math.sin(ang)*rr)
    M.face([P(u-len/2,a),P(u+len/2,a),P(u+len/2,b),P(u-len/2,b)],[0,0,len,0,len,1,0,1],S,[F.nx*Math.cos((a+b)/2),Math.sin((a+b)/2),F.nz*Math.cos((a+b)/2)])
    for(const e of [-1,1]){const tip=at(F,u+e*(len/2+r*.6),o,y+r);M.face([P(u+e*len/2,a),P(u+e*len/2,b),tip],[0,0,1,0,.5,1],S,[F.tx*e,0,F.tz*e])}}
}
// a porch rocker: slats for a seat and a back that leans, posts, flat arms, bent runners
export function chair(M,F,u,o,y,S,k=K){
  if(M.Y){sedia({M:null,X:M,Y:M.Y},{...k,...K3},F,u,o,y,{seed:Math.abs(u*7.3+F.ox+F.oz)%97,tipo:1,col:S.col});return}
  const {box,beam,at}=k,A=(x,z,h)=>at(F,u+x,o+z,y+h)
  for(let i=0;i<4;i++)box(M,F,u-.27,u+.27,o-.23+.13*i,o-.12+.13*i,y+.36+.012*i,y+.38+.012*i,S,'flrtd')
  for(let i=-2;i<3;i++)beam(M,A(i*.112,-.25,.37),A(i*.126,-.46,1.08-.02*i*i),.088,S,.02)
  beam(M,A(-.29,-.43,.92),A(.29,-.43,.92),.03,S,.05)
  for(const s of [-1,1]){
    beam(M,A(s*.29,.25,.06),A(s*.29,.24,.6),.045,S);beam(M,A(s*.28,-.25,.06),A(s*.3,-.45,.97),.045,S)
    beam(M,A(s*.31,-.4,.62),A(s*.31,.31,.61),.1,S,.024);beam(M,A(s*.29,-.24,.2),A(s*.29,.25,.2),.03,S)
    const c=[[-.6,.11],[-.25,.035],[.15,.03],[.42,.09]];for(let i=1;i<4;i++)beam(M,A(s*.29,...c[i-1]),A(s*.29,...c[i]),.035,S,.05)
  }
}
function lamp(M,F,u,y){
  const {box,sty}=K,iron=sty(C.DARK,[.04,.04,.04])
  box(M,F,u-.07,u+.07,0,.16,y-.02,y+.26,iron,'fblrt')
  box(M,F,u-.05,u+.05,.03,.14,y+.02,y+.22,sty(C.LAMP,[1,1,1]),'flr')
}
// the flag as a cloth of 10 x 3, held along h0-h1, its fly running off by
// dir*len; the building shader moves it (info.y = distance from the hoist)
export function bandiera(M,h0,h1,dir,len,S,phase){
  const nx=5*2,ny=3,l=Math.hypot(...dir),d=dir.map(v=>v/l),e=[0,1,2].map(i=>h1[i]-h0[i])
  let n=[e[1]*d[2]-e[2]*d[1],e[2]*d[0]-e[0]*d[2],e[0]*d[1]-e[1]*d[0]];const m=Math.hypot(...n)||1;n=n.map(v=>v/m)
  const i0=M.count
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny;M.vtx([0,1,2].map(a=>h0[a]+e[a]*v+d[a]*len*u),n,u*1.52,v*.8,S,Math.round(u*255),Math.floor(phase*240))}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=i0+j*(nx+1)+i,b=a+1,c=a+nx+1,f=c+1;M.idx.push(a,b,f,a,f,c,a,f,b,a,c,f)}
}
// a white pole on the lawn, the flag out in the wind
export function pennone(k,M,x,z,y,h,seed){
  const {sty,box,frame}=k,S=sty(C.TRIM,[.7,.7,.68]),G=frame(x,z,1,0,0,1)
  for(const [a,b,r] of [[-.2,h*.5,.05],[h*.5,h,.034]])box(M,G,-r,r,-r,r,y+a,y+b,S,'fblr')
  blob(M,x,y+h-.03,z,.07,.1,sty(C.DARK,[.5,.36,.1]),1,0,3,6,0);box(M,G,-.3,.3,-.3,.3,y-.2,y+.12,sty(L.CONCRETE,[1,1,1]),'fblrt')
  bandiera(M,[x+.05,y+h-1.12,z],[x+.05,y+h-.14,z],[.887,-.06,.462],1.8,sty(C.FLAG,[1,1,1],{seed:seed*255}),seed)
}
function flag(M,base,dir,F,seed){
  // a generic US flag on a short staff angled out from a porch post
  const {sty}=K,len=1.5,up=.7,tip=[base[0]+dir[0]*len,base[1]+up*len*.7,base[2]+dir[2]*len]
  const staff=sty(C.TRIM,[.7,.62,.4]),d=.02
  M.face([[base[0],base[1]-d,base[2]],[tip[0],tip[1]-d,tip[2]],[tip[0],tip[1]+d,tip[2]],[base[0],base[1]+d,base[2]]],[0,0,1,0,1,1,0,1],staff,[F.tx,0,F.tz])
  // the fly hangs from the staff: 1.52 x 0.8 m, drooping a little
  const a=[base[0]+dir[0]*.15,base[1]+.1,base[2]+dir[2]*.15],b=[tip[0]-dir[0]*.05,tip[1]-.04,tip[2]-dir[2]*.05]
  // hoisted along the staff's outer half, the fly hanging and drifting
  const q=t=>a.map((v,i)=>v+(b[i]-v)*t);bandiera(M,q(.32),q(1),[.3,-1,.16],1.3,sty(C.FLAG,[1,1,1],{seed:seed*255|0}),seed)
}

// ---- one house's yard. R: the front part (R.front, R.porch / R.stoop
// from the stoop), o: {H,region,town,type,st,drive,occ,top}
export function yardProps(k,M,R,o){
  K=k;XN=o.X||null
  const {box,sty,at,groundAt,frame}=K,{H,region,town,st}=o
  const walls=K.partWalls(R),w=walls[R.front];if(!w)return
  const F=w.F,seed=H(149)
  const P=R.porch,S_=R.stoop,door=(P||S_)?.door
  const dc=door?(door.u0+door.u1)/2:w.len/2
  // foundation plantings along the front, clear of the steps
  if(H(150)<.88){
    const n=2+Math.floor(H(151)*5),col=wpick(SHRUBS,H(152)),col2=wpick(SHRUBS,H(153))
    for(let k=0;k<n;k++){
      const u=.6+(w.len-1.2)*(k+.5)/n+(H(154+k)-.5)*.5
      if(Math.abs(u-dc)<1.3)continue
      const inPorch=P&&u>P.u0-.3&&u<P.u1+.3,off=(inPorch?P.dep:0)+.55+.25*H(160+k)
      const q=at(F,u,off,0),y=groundAt(q[0],q[2]);if(y==null||K.paved?.(q[0],q[2],2.9)||R.inside?.(q[0],q[2],.25))continue
      const r=.38+.32*H(165+k),c=H(170+k)<.75?col:col2
      const S=sty(C.LEAF,c,{seed:(H(180+k)*255)|0}),hh=r*(1.2+.6*H(175+k))
      // a dark core, and the leaves round it near the road (real-siepi.js)
      const s=seed*100+k,x2=q[0]+F.tx*r*.55,z2=q[2]+F.tz*r*.55,o2=H(183+k)<.3?{cells:BROAD}:{};S.code=C.CORE
      blob(M,q[0],y,q[2],r*.84,hh*.84,S,s,.14,4,9)
      blob(M,x2,y+hh*.18,z2,r*.5,hh*.58,S,s+.5,.16,3,7)
      XN?.siepi?.cespuglio(q[0],y,q[2],r,hh,c,s,o2);XN?.siepi?.cespuglio(x2,y+hh*.1,z2,r*.62,hh*.72,c,s+.5,o2)
    }
  }
  // an ornamental tree in the side yard: crabapple, Japanese maple
  if(H(190)<.3){
    const side=walls[(R.front+(H(191)<.5?1:3))%4],u=side.len*(.3+.4*H(192)),q=at(side.F,u,4+3*H(193),0),y=groundAt(q[0],q[2])
    if(y!=null&&!o.occ?.(q[0],q[2],3)){
      const G=frame(q[0],q[2],1,0,0,1),bark=sty(C.TRIM,[.12,.09,.07]),th=1.3+.6*H(194)
      box(M,G,-.07,.07,-.07,.07,y-.2,y+th+.4,bark,'fblr')
      const col=H(195)<.5?[.55,.07,.03]:H(195)<.8?[.62,.3,.05]:[.55,.45,.08]
      for(let k=0;k<3;k++){const a=TAU*k/3+H(196),r=.9+.5*H(197+k)
        const S=sty(C.LEAF,col,{seed:k*40}),x=q[0]+Math.cos(a)*.6,z=q[2]+Math.sin(a)*.6
        S.code=C.CORE;blob(M,x,y+th-.2+.4*k,z,r*.76,r*.9,S,seed*50+k,.26);XN?.siepi?.cespuglio(x,y+th-.3+.4*k,z,r,r*1.2,col,seed*50+k,{cells:H(195)<.5?ACERO:BROAD,l:.62,dense:1.7,low:.42,round:1.85})}
    }
  }
  // frontage fence or wall (sparse)
  if(st){
    const dn=(st.x-F.ox)*F.nx+(st.z-F.oz)*F.nz,off=dn-(st.route?PAVE+3.2:3.2) // behind the walk
    const r=H(200),kind=region!=='suburb'&&!town&&r<.12?'rail':(region==='adirondack'||real?.id==='ny23a'||real?.id==='ny218')&&r>.86?'wall':r>.2&&r<.36?'picket':R.own&&r>.36&&r<(region==='adirondack'?.4:.52)?'hedge':null
    if(kind&&off>3&&off<28){
      const gaps=[]
      if(o.drive){let [sx,sz]=o.drive // open where the drive crosses the line of the fence
        const q=o.viale?.linea.find(p=>(p[0]-F.ox)*F.nx+(p[2]-F.oz)*F.nz>off);if(q)[sx,,sz]=q
        const ud=(sx-F.ox)*F.tx+(sz-F.oz)*F.tz;gaps.push([ud-2.3,ud+2.3])}
      const via=R.vialetto?.map(p=>[(p[0]-F.ox)*F.tx+(p[2]-F.oz)*F.tz,(p[0]-F.ox)*F.nx+(p[2]-F.oz)*F.nz]),passa=via?.find(p=>p[1]>off-.7)
      gaps.varco=passa?passa[0]:via||kind==='rail'?null:dc
      const x=XN;attesa.push(()=>{XN=x;fence(M,F,-3-3*H(201),w.len+3+3*H(202),off,kind,gaps,seed*30,R.inside)})
    }
  }
  // porch life: rockers, a flag
  const floor=(P||S_)?.floor
  if(P){
    const chairS=sty(C.TRIM,H(210)<.5?[.75,.74,.7]:[.08,.14,.09])
    if(H(211)<.6)for(const u of [P.u0+.75,P.u1-.75])if(Math.abs(u-dc)>1.2)XN?.Y?sedia({M,X:XN,Y:XN.Y},{...K,...K3},F,u,.8,floor,{seed:Math.abs(u*7+F.ox)%97}):chair(M,F,u,.8,floor,chairS)
    if(H(221)<.18){const base=at(F,P.u1-.1,P.dep-.13,floor+2.1);flag(M,base,[F.nx*.8+F.tx*.3,0,F.nz*.8+F.tz*.3],F,H(222))}
  }
  ottobre(K,o.X,R,F,P,S_,dc,o) // pumpkins, corn, mums, Halloween
  // the lamp by the door, lit at dusk
  if(door&&floor!=null&&!R.own)lamp(M,F,door.u1+.3,floor+1.75)
  // propane tank and satellite dish on the side walls (rural more often)
  const side=walls[(R.front+1)%4],other=walls[(R.front+3)%4]
  if(H(230)<(town?R.own?0:.12:.45)){const u=side.len*(.25+.3*H(231)),q=at(side.F,u,1.1,0),y=groundAt(q[0],q[2])
    if(y!=null){const white=sty(C.TRIM,[.76,.76,.74]);capsule(M,side.F,u,1.1,y+.12,1.3,.36,white)
      for(const e of [-.5,.4])box(M,side.F,u+e,u+e+.1,.9,1.3,basso(side.F,u+e,u+e+.1,.9,1.3,y)-.08,y+.2,white,'fblr')}}
  if(H(232)<.28&&o.top&&!R.own){const u=other.len*.2,y=o.top-.7,c=at(other.F,u,.45,y),G=other.F
    box(M,G,u-.03,u+.03,0,.45,y-.03,y+.03,sty(C.DARK,[.2,.2,.2]),'fblrt')
    const dish=sty(C.TRIM,[.62,.62,.6]),n=10,rr=.32,ax=[G.nx*.7,.7,G.nz*.7],ex=[G.tx,0,G.tz],ey=[-G.nx*.7,.7,-G.nz*.7]
    for(let i=0;i<n;i++){const a=TAU*i/n,b=TAU*(i+1)/n,p=t=>[c[0]+(ex[0]*Math.cos(t)+ey[0]*Math.sin(t))*rr+ax[0]*.1,c[1]+(ey[1]*Math.sin(t))*rr+ax[1]*.1,c[2]+(ex[2]*Math.cos(t)+ey[2]*Math.sin(t))*rr+ax[2]*.1]
      M.face([c,p(a),p(b)],[0,0,1,0,.5,1],dish,ax)}}
  // a garden bed of dark soil and spent plants
  if(H(240)<.2&&!town){const u=side.len*.6,q=at(side.F,u,2.5,0),y=groundAt(q[0],q[2])
    if(y!=null){const G=frame(q[0],q[2],side.F.tx,side.F.tz,side.F.nx,side.F.nz)
      const lo=basso(G,-1.7,1.7,-.7,.7,y)-.1;box(M,G,-1.6,1.6,-.6,.6,y-.2,y+.12,sty(C.DARK,[.06,.045,.03]),'fblrt')
      box(M,G,-1.7,1.7,-.7,.7,lo,y+.18,sty(L.LUMBER,[.2,.185,.155],{paint:1}),'fblr')
      for(let k=0;k<4;k++){const p=at(G,-1.2+.8*k,(H(241+k)-.5)*.6,y+.12);blob(M,...p,.17,.27,sty(C.CORE,[.3,.24,.12]),seed+k);XN?.siepi?.cespuglio(...p,.24,.38,[.34,.26,.12],seed+k,{cells:BROAD,l:.27})}}}
  // a shed out back
  if(H(250)<(town?.12:.3)){
    const back=walls[(R.front+2)%4],u=back.len*(.2+.6*H(251)),off=6+5*H(252),q=at(back.F,u,off,0)
    const ys=[[-1.3,-1.1],[1.3,-1.1],[1.3,1.1],[-1.3,1.1]].map(([a,b])=>{const p=at(frame(q[0],q[2],back.F.tx,back.F.tz,back.F.nx,back.F.nz),a,b,0);return groundAt(p[0],p[2])})
    if(ys.every(v=>v!=null)&&Math.max(...ys)-Math.min(...ys)<.9&&!o.occ?.(q[0],q[2],4)){
      const v=[1,-1].map(e=>Math.abs((groundAt(q[0]+back.F.nx*2.6*e,q[2]+back.F.nz*2.6*e)??-99)-Math.max(...ys))),e=v[1]<v[0]-.15?-1:1 // the door where one walks in, not over the drop
      if(Math.min(...v)<.75){
      const G=frame(q[0],q[2],back.F.tx*e,back.F.tz*e,back.F.nx*e,back.F.nz*e),y=Math.max(...ys)+.1,lo=Math.min(...ys)
      const r=H(253),wallS=r<.4?sty(L.BARN,[1,1,1],{g:lo,e:y+2.1}):sty(L.BOARD,r<.7?[.32,.055,.035]:[.55,.52,.45],{paint:1,g:lo,e:y+2.1})
      const roofS=H(254)<.5?sty(L.CORR,[1,1,1]):sty(L.METAL,[.08,.16,.09],{paint:1})
      box(M,G,-1.3,1.3,-1.1,1.1,lo-.2,y+2.1,wallS,'fblr')
      box(M,G,-.55,.55,1.1,1.12,y,y+1.85,sty(C.DOOR,[.3,.27,.22],{seed:3}),'f')
      {const r=scivolo(K,M,frame(q[0]+G.nx*1.1,q[2]+G.nz*1.1,G.tx,G.tz,G.nx,G.nz),0,1.25,y-.01,sty(L.LUMBER,[.2,.185,.155],{paint:1,seed:6}));if(r)posa(r)}
      for(const s of [-1,1])M.face([at(G,-1.45,0,y+2.85),at(G,1.45,0,y+2.85),at(G,1.45,s*1.3,y+1.95),at(G,-1.45,s*1.3,y+1.95)],[0,0,2.9,0,2.9,1.6,0,1.6],roofS,[G.nx*s,1.2,G.nz*s])
      for(const e of [-1,1])M.face([at(G,e*1.3,-1.1,y+2.1),at(G,e*1.3,1.1,y+2.1),at(G,e*1.3,0,y+2.85)],[0,0,2.2,0,1.1,.75],wallS,[G.tx*e,0,G.tz*e])
      }
    }
  }
  if(o.X){yardLife(o.X,R,walls,o,F,P,dc,M);if(R.own)autunno(M,o.X,R,walls,o,F,P,dc)}
}
// STYLED, new houses only: raked leaves, a grill, the boat put up for winter
function autunno(M,X,R,walls,o,F,P,dc){
  const {box,sty,at,frame,beam}=K,{H,region,town,st}=o,free=(q,r)=>q&&!o.occ?.(q[0],q[2],r)&&!R.inside?.(q[0],q[2],r)
  const dn=st?(st.x-F.ox)*F.nx+(st.z-F.oz)*F.nz:20
  if(H(360)<.34&&dn>7){// two or three piles raked together on the front lawn
    const len=walls[R.front].len,col=pick2([[.34,.16,.045],[.42,.22,.05],[.26,.11,.04]],H(361))
    for(let k=0;k<2+(H(362)<.4);k++){const q=lawn(F,len*(.1+.8*H(363+k)),Math.min(dn-4.6,(P?P.dep:0)+2.6+4*H(366+k)),.9);if(!free(q,.6))continue
      const r=.6+.5*H(369+k);blob(X,q[0],q[1]-.05,q[2],r*.58,r*.33,sty(C.LEAF,col.map(c=>c*.7),{seed:k*60}),H(361)*50+k,.1,4,11,.1);X.siepi?.mucchio(q[0],q[1],q[2],r,r*.42,col,H(361)*50+k,K.groundAt)}}
  if(H(390)<(o.type==='inn'?.6:.045)&&dn>9){const q=lawn(F,walls[R.front].len*(H(391)<.5?.12:.88),Math.min(dn-5,(P?P.dep:0)+4.5),.6);if(free(q,.8))X.Y?asta({M,X,Y:X.Y},{...K,...K3},frame(q[0],q[2],1,0,0,1),0,0,q[1],{seed:Math.floor(H(393)*90),tipo:0,alto:6.5+2*H(392)}):pennone(K,M,q[0],q[2],q[1],6.5+2*H(392),H(393))}
  if(!town&&H(372)<.4||town&&H(372)<.2){// the kettle grill by the back corner
    const b=walls[(R.front+2)%4],q=lawn(b.F,b.len*(.12+.7*H(373)),1.8+1.4*H(374),.5)
    if(free(q,.4)){const S=sty(C.DARK,pick2([[.02,.02,.02],[.02,.02,.02],[.2,.03,.02]],H(375)));blob(X,q[0],q[1]+.62,q[2],.29,.36,S,3,.02,4,9,0);for(let k=0;k<3;k++){const a=TAU*k/3;beam(X,[q[0]+Math.cos(a)*.3,Math.min(q[1],suolo(q[0]+Math.cos(a)*.3,q[2]+Math.sin(a)*.3))-.02,q[2]+Math.sin(a)*.3],[q[0]+Math.cos(a)*.14,q[1]+.7,q[2]+Math.sin(a)*.14],.03,sty(C.DARK,[.3,.31,.32]))}}}
  if(/ny9n|ny73|ny86/.test(o.route||'')&&H(380)<(o.route==='ny9n'?.2:.08)){
    const s=walls[(R.front+(H(381)<.5?1:3))%4],q=lawn(s.F,s.len*(.35+.3*H(382)),2.6+1.2*H(383),2.4,.3)
    const e=s.F.tx*F.nx+s.F.tz*F.nz<0?-1:1 // (the tongue toward the road)
    if(free(q,1.4)){if(X.Y)scafo({M,X,Y:X.Y},{...K,...K3},frame(q[0],q[2],s.F.tx*e,s.F.tz*e,s.F.nx*e,s.F.nz*e),0,0,q[1],{seed:Math.floor(H(384)*229)});else barca(M,X,frame(q[0],q[2],s.F.tx,s.F.tz,s.F.nx,s.F.nz),q[1],H)}}
}
// a runabout on its trailer, shrink-wrapped white or blue over a ridge pole
function barca(M,X,G,y,H){
  const {box,sty,at,beam}=K,L_=2.7+.8*H(384),wrap=sty(C.TRIM,H(385)<.65?[.72,.73,.73]:[.07,.2,.42]),hull=sty(C.TRIM,pick2([[.7,.7,.68],[.05,.09,.2],[.3,.04,.035],[.7,.7,.68]],H(386))),steel=sty(C.DARK,[.36,.37,.38])
  // stations from stern to bow: half beam, keel height, gunwale height
  const st=[[-L_,1.08,.62,1.42],[-L_*.2,1.12,.6,1.45],[L_*.45,.86,.64,1.55],[L_*.82,.42,.86,1.68],[L_,.03,1.2,1.76]],p=(i,s,k)=>{const [u,b,kl,gn]=st[i];return k===0?at(G,u,0,y+kl):k===1?at(G,u,s*b*.82,y+kl+.3):at(G,u,s*b,y+gn)}
  for(let i=0;i<4;i++)for(const s of [-1,1]){const n=[G.nx*s,0,G.nz*s];M.face([p(i,s,0),p(i+1,s,0),p(i+1,s,1),p(i,s,1)],[0,0,1,0,1,1,0,1],hull,[n[0],-1,n[2]]);M.face([p(i,s,1),p(i+1,s,1),p(i+1,s,2),p(i,s,2)],[0,0,1,0,1,1,0,1],hull,n)
    const r=(u)=>at(G,u,0,y+2.25-.5*Math.max(0,(u+L_*.3)/(1.3*L_))**2);M.face([p(i,s,2),p(i+1,s,2),r(st[i+1][0]),r(st[i][0])],[0,0,1,0,1,1,0,1],wrap,[G.nx*s,1.4,G.nz*s])}
  for(const s of [-1,1])M.face([p(0,s,0),p(0,s,1),p(0,s,2),at(G,-L_,0,y+2.25)],[0,0,1,0,1,1,0,1],hull,[-G.tx,0,-G.tz])
  for(const s of [-1,1]){beam(M,at(G,-L_*.9,s*.62,y+.5),at(G,L_*.6,s*.5,y+.5),.09,steel);beam(M,at(G,L_*.6,s*.5,y+.5),at(G,L_+1.1,0,y+.48),.09,steel);drum(M,piede(G,-L_*.35,s*1.02,y,-.31),[G.nx,0,G.nz],.32,.2,sty(C.DARK,[.025,.025,.025]),12);box(X,G,-L_*.35-.42,-L_*.35+.42,s*1.02-.13,s*1.02+.13,y+.66,y+.7,steel,'fblrtd')}
  beam(X,at(G,L_+.9,0,y+.48),piede(G,L_+.9,0,y,.03),.07,steel);drum(X,at(G,-L_-.18,0,y+1.02),[0,1,0],.16,.8,sty(C.DARK,[.04,.04,.045]),8)
}

// a drum (hay bales, canoe hulls, bins): centre c, unit axis a, radius r
export function drum(M,c,a,r,len,S,seg=10,caps=true,squash=1){
  let ux=-a[2],uz=a[0],ul=Math.hypot(ux,uz);if(ul<1e-6){ux=1;uz=0;ul=1}ux/=ul;uz/=ul
  const vx=a[1]*uz,vy=a[2]*ux-a[0]*uz,vz=-a[1]*ux
  const P=(t,ang)=>{const cs=Math.cos(ang)*r,sn=Math.sin(ang)*r*squash;return [c[0]+a[0]*t+ux*cs+vx*sn,c[1]+a[1]*t+vy*sn,c[2]+a[2]*t+uz*cs+vz*sn]}
  for(let i=0;i<seg;i++){const a0=TAU*i/seg,a1=TAU*(i+1)/seg,m=(a0+a1)/2
    const nrm=[ux*Math.cos(m)+vx*Math.sin(m),vy*Math.sin(m),uz*Math.cos(m)+vz*Math.sin(m)]
    M.face([P(-len/2,a0),P(len/2,a0),P(len/2,a1),P(-len/2,a1)],[0,a0*r,len,a0*r,len,a1*r,0,a1*r],S,nrm)
    if(caps)for(const e of [-1,1]){const cc=[c[0]+a[0]*e*len/2,c[1]+a[1]*e*len/2,c[2]+a[2]*e*len/2];M.face([cc,P(e*len/2,a0),P(e*len/2,a1)],[0,0,Math.cos(a0)*r,Math.sin(a0)*r,Math.cos(a1)*r,Math.sin(a1)*r],S,[a[0]*e,a[1]*e,a[2]*e])}}
}
// a spot on open lawn: w along wall side s, off metres out; null when paved,
// built on, or too steep
function lawn(Fw,u,off,r=1.2,salto=.6){
  const q=K.at(Fw,u,off,0),y=K.groundAt(q[0],q[2]);if(y==null)return null
  if(K.paved(q[0],q[2],1.25+r))return null
  for(const [a,b] of [[r,0],[-r,0],[0,r],[0,-r]]){const p=K.at(Fw,u+a,off+b,0),g=K.groundAt(p[0],p[2]);if(g==null||Math.abs(g-y)>salto)return null}
  return [q[0],y,q[2]]
}
// STYLED: the things in American yards in late October
function yardLife(X,R,walls,o,F,P,dc,M){
  const {box,sty,at,frame,beam}=K,{H,region,town,st}=o
  const occ=(x,z,p)=>o.occ?.(x,z,p)
  const rural=!town&&region!=='suburb'
  // trash and recycling out at the end of the drive
  if(o.viale&&st?.route&&H(300)<.4){
    const {d,side,dir,bidoni:s}=o.viale,F={nx:dir[0],nz:dir[1],tx:-dir[1],tz:dir[0]} // they face the truck
    for(let k=0;k<(H(302)<.6?2:1);k++)attesa.push(()=>{
      const q=d+s*(2.55+.78*k),p=primo(q,s*.4,side*accosto(q,side,.42),.7);if(!p)return
      const {x,z}=p,y=K.groundAt(x,z);if(y==null)return;bidoni.push([x,z,.36])
      const col=k?[.02,.055,.16]:H(303)<.5?[.022,.06,.034]:[.045,.045,.048],S=sty(C.TRIM,col)
      const t=(hsh(x+z,3)-.5)*.5,c=Math.cos(t),e=Math.sin(t) // never quite square to the road
      carrello(X,frame(x,z,F.tx*c+F.nx*e,F.tz*c+F.nz*e,F.nx*c-F.tx*e,F.nz*c-F.tz*e),y,S)
    })
  }
  const back=walls[(R.front+2)%4],side=walls[(R.front+(H(320)<.5?1:3))%4]
  // a picnic table out back
  if(!town&&H(321)<.3){const q=lawn(back.F,back.len*(.3+.4*H(322)),4+3*H(323),1.4)
    const p=q&&sulPrato(M,X,q[0],q[2]);if(p&&!occ(q[0],q[2],2))tavolo(p.W,p.K,frame(q[0],q[2],back.F.tx,back.F.tz,back.F.nx,back.F.nz),0,0,p.y,{seed:Math.floor(H(324)*229)});else if(q&&!occ(q[0],q[2],2)){const G=frame(q[0],q[2],back.F.tx,back.F.tz,back.F.nx,back.F.nz),wd=sty(L.LUMBER,H(324)<.5?[.55,.45,.35]:[.35,.3,.26],{seed:11}),y=q[1]
      box(X,G,-.9,.9,-.38,.38,y+.72,y+.77,{...wd,neve:y+.77},'fblrtd')
      for(const s of [-1,1])box(X,G,-.9,.9,s*.55-.13,s*.55+.13,y+.42,y+.46,{...wd,neve:y+.46},'fblrtd')
      for(const e of [-.65,.65])for(const s of [-1,1]){beam(X,piede(G,e,s*.68,y),at(G,e,s*.05,y+.72),.08,wd,.04)}}}
  // a swing set
  if(region!=='adirondack'&&H(325)<.15){const q=lawn(back.F,back.len*(.3+.4*H(326)),5+3*H(327),2)
    if(q&&!occ(q[0],q[2],2.5)){const G=frame(q[0],q[2],back.F.tx,back.F.tz,back.F.nx,back.F.nz),y=q[1],steel=sty(C.TRIM,[.45,.47,.5]),chain=sty(C.DARK,[.15,.15,.15])
      for(const e of [-1.5,1.5]){for(const s of [-.8,.8])beam(X,piede(G,e,s,y,.1),at(G,e,0,y+2.2),.06,steel)}
      beam(X,at(G,-1.6,0,y+2.2),at(G,1.6,0,y+2.2),.07,steel)
      for(const e of [-.6,.6]){const sw=(H(328+e)-.5)*.3
        for(const s of [-.22,.22])beam(X,at(G,e+s,0,y+2.18),at(G,e+s,sw,y+.5),.015,chain)
        box(X,frame(...((p)=>[p[0],p[2]])(at(G,e,sw,0)),G.tx,G.tz,G.nx,G.nz),-.25,.25,-.1,.1,y+.45,y+.5,sty(C.DARK,[.05,.05,.05]),'fblrt')}}}
  // a basketball hoop at the head of the drive
  if(o.drive&&!town&&region!=='adirondack'&&H(330)<.16){const [sx,sz]=o.drive,y=K.groundAt(sx,sz)
    if(y!=null){const pole=sty(C.DARK,[.08,.08,.08]),G=frame(sx,sz,F.tx,F.tz,F.nx,F.nz)
      const b=piede(G,-1.9,1.5,y,.2);beam(X,b,[b[0],y+3.05,b[2]],.11,pole)
      box(X,G,-2.5,-1.3,1.3,1.33,y+2.9,y+3.95,sty(C.TRIM,[.8,.8,.78]),'fblrtd')
      box(X,G,-2.08,-1.72,1.335,1.34,y+3.06,y+3.35,sty(C.DARK,[.4,.05,.03]),'f')
      const rim=sty(C.DARK,[.6,.12,.03]);for(let k=0;k<8;k++){const a0=TAU*k/8,a1=TAU*(k+1)/8,c=at(G,-1.9,1.58,y+3.05),rr=.23
        beam(X,[c[0]+Math.cos(a0)*rr*G.tx+Math.sin(a0)*rr*G.nx,c[1],c[2]+Math.cos(a0)*rr*G.tz+Math.sin(a0)*rr*G.nz],[c[0]+Math.cos(a1)*rr*G.tx+Math.sin(a1)*rr*G.nx,c[1],c[2]+Math.cos(a1)*rr*G.tz+Math.sin(a1)*rr*G.nz],.02,rim)}
    }}
  // canoes and kayaks by the lakes, upturned on sawhorses or on the grass
  if(/ny9n|ny73|ny86/.test(o.route||'')&&H(340)<.28){const q=lawn(side.F,side.len*(.3+.4*H(341)),2.5+2*H(342),2)
    if(q&&!occ(q[0],q[2],2.5)){const G=frame(q[0],q[2],side.F.nx,side.F.nz,side.F.tx,side.F.tz),y=q[1],kayak=H(343)<.4
      const hull=sty(C.TRIM,pick2(kayak?[[.75,.3,.02],[.05,.35,.4],[.62,.55,.05]]:[[.42,.06,.04],[.1,.25,.12],[.7,.68,.6],[.45,.32,.18]],H(344)))
      const len=kayak?3.4:4.8,hy=y+(H(345)<.6?.78:.2)
      if(hy>y+.5)for(const e of [-len*.3,len*.3]){const wd=sty(C.TRIM,[.5,.42,.3]);box(X,G,e-.04,e+.04,-.45,.45,hy-.1,hy-.02,wd,'fblrt');for(const s of [-1,1])beam(X,piede(G,e,s*.4,y),at(G,e,s*.1,hy-.1),.05,wd)}
      drum(X,at(G,0,0,hy+.17),[G.tx,0,G.tz],kayak?.3:.42,len,hull,10,false,.45)
      for(const e of [-1,1]){const t=at(G,e*len/2,0,hy+.17),r=kayak?.3:.42;const tip=at(G,e*(len/2+(kayak?.5:.7)),0,hy+.27)
        for(let i=0;i<10;i++){const a0=TAU*i/10,a1=TAU*(i+1)/10,p=a=>[t[0]+side.F.tx*Math.cos(a)*r,t[1]+Math.sin(a)*r*.45,t[2]+side.F.tz*Math.cos(a)*r]
          X.face([p(a0),p(a1),tip],[0,0,1,0,.5,1],hull,[G.tx*e,.2,G.tz*e])}}}}
  // Adirondack chairs on the lawn, angled at each other
  if((region==='adirondack'||/ny9n/.test(o.route||''))&&H(350)<.3){const q=lawn(F,Math.max(1,dc+3+2*H(351)),3+2*H(352),1.6)
    if(q&&!occ(q[0],q[2],2)){const col=pick2([[.08,.2,.1],[.55,.1,.05],[.72,.7,.65],[.3,.42,.5],[.55,.45,.3]],H(353)),S=sty(C.TRIM,col)
      for(const s of [-1,1]){const a=s*.45,cs=Math.cos(a),sn=Math.sin(a),tx=F.tx*cs+F.nx*sn,tz=F.tz*cs+F.nz*sn,c=0
        const base=K.at(frame(q[0],q[2],F.tx,F.tz,F.nx,F.nz),s*.8,0,0),G=frame(base[0],base[2],tx,tz,F.nx*cs-F.tx*sn,F.nz*cs-F.tz*sn),y=q[1],p=sulPrato(M,X,base[0],base[2],.4,.25)
        if(p){sedia(p.W,p.K,G,0,0,p.y,{seed:Math.floor(H(354)*90)+s*3+3,tipo:0,col:pick2([[.62,.61,.57],[.3,.035,.025],[.03,.12,.07],[.1,.24,.27],[.52,.33,.05]],H(353))});continue}
        box(X,G,-.33,.33,-.35,.35,y+.32,y+.37,S,'fblrt')
        for(const e of [-1,1]){box(X,G,e*.38-.04,e*.38+.04,-.4,.38,y+.58,y+.62,S,'fblrt');beam(X,piede(G,e*.33,.3,y,.02),at(G,e*.33,.3,y+.6),.05,S);beam(X,piede(G,e*.33,-.3,y,.02),at(G,e*.33,-.3,y+.37),.05,S)}
        for(let k=0;k<5;k++){const u=-.28+.14*k;beam(X,at(G,u,-.3,y+.37),at(G,u,-.62,y+1.08),.11,S,.025)}
        void c}}}
}
// What stands on four legs leans as the lawn does: the same writers, every height goes with the slope round x, z. null where it is too steep for the thing
const sulPrato=(M,X,x,z,r=.8,max=.2)=>{
  const h=(a,b)=>K.groundAt(x+a,z+b),a=h(r,0),b=h(-r,0),c=h(0,r),d=h(0,-r);if(!X?.Y||[a,b,c,d].some(v=>v==null))return null
  const gx=(a-b)/(2*r),gz=(c-d)/(2*r);if(Math.hypot(gx,gz)>max)return null
  const su=W=>{if(!W)return W;const I=Object.create(W);I.vtx=(p,...q)=>W.vtx([p[0],p[1]+(p[0]-x)*gx+(p[2]-z)*gz,p[2]],...q);return I}
  return {W:{M:su(M),X:su(X),Y:su(X.Y)},y:(a+b+c+d)/4,K:{...K,...K3}}}
function pick2(a,h){return a[Math.min(a.length-1,Math.floor(h*a.length))]}
function blobK(M,p,y,r,S,seed){blob(M,p[0],y,p[2],r,r*1.4,S,seed,.06,3,8,0)}

// ---- village cores: sidewalks with a kerb along the route where shops and
// civic buildings front it, lamps, benches and planters; forecourts
export function* villageStreets(k,cell,fronts,spots,near){ // (in pieces: primo.js)
  K=k
  const {sty,groundAt,nearestD}=K
  const walk=sty(L.CONCRETE,[.9,.95,1.03],{k:.8}),kerb=sty(L.CONCRETE,[.84,.89,.95],{k:.9})
  const p=roadPoint(0,0,0),q=roadPoint(0,0,0)
  // spans of d along each side with a shop or civic front within 30 m
  for(const s of [-1,1]){
    for(const [d0,d1] of tratti(fronts,s)){
      yield
      const l0=s*(PAVE+.9),l1=s*(PAVE+2.7)
      let li=0,lampada=0
      // The walk runs up to the edge of a side street or a mapped lane and dips
      // to the ground there; where it simply ends it runs out into the lawn. In
      // quarters of a metre: a lane or not, metres to the nearest one
      const N=Math.ceil((d1-d0)/2)*8,lane=[],lungi=new Float32Array(N+17).fill(9)
      for(let j=0;j<N+16;j++){const m=roadPoint(d0-2+j/4+.125,s*(PAVE+1.8),0);if(lane[j]=K.corsia(m.x,m.z,.1)||d0+j/4<2&&K.paved(m.x,m.z,.05))lungi[j]=lungi[j+1]=0}
      for(let j=1;j<N+17;j++)lungi[j]=Math.min(lungi[j],lungi[j-1]+.25);for(let j=N+15;j>=0;j--)lungi[j]=Math.min(lungi[j],lungi[j+1]+.25)
      yield
      const alza=j=>Math.min(1,lungi[j]/1.8),pezzi=[]
      for(let j=8;j<N+8;j+=8)for(let a=j,b;a<j+8;a=b+1){while(a<j+8&&lane[a])a++;b=a;while(b<j+8&&!lane[b])b++;if(b-a>1)pezzi.push([a,b])}
      // a cut across it: both edges, the ground under them, the slab's heights
      const tagli=new Map(),taglio=j=>{
        let t=tagli.get(j);if(t)return t
        const D=d0-2+j/4,a=roadPoint(D,l0,0),A=[a.x,a.y,a.z],b=roadPoint(D,l1,0),O=[b.x,b.y,b.z],ga=groundAt(A[0],A[2]),go=groundAt(O[0],O[2]),k=alza(j)
        t={A,O,ga,go,calo:99,ok:ga!=null&&go!=null&&go-ga<.8&&ga-go<.5&&Math.max(ga,A[1])-go<.55}
        if(t.ok){t.ya=(ga+.03)*(1-k)+(Math.max(ga,A[1])+.14)*k;t.yo=(go+.02)*(1-k)+Math.max(go+.01,t.ya-.05)*k}
        tagli.set(j,t);return t}
      for(const [i,[a,b]] of pezzi.entries()){taglio(a);taglio(b);if(!(i&15))yield}
      const buoni=pezzi.filter(([a,b])=>taglio(a).ok&&taglio(b).ok),libero=j=>lungi[j]>.3?0:99
      buoni.forEach(([a,b],i)=>{const t=taglio(a);if(buoni[i-1]?.[1]!==a)t.calo=libero(a);taglio(b).calo=Math.min(99,t.calo+(b-a)/4)})
      for(let i=buoni.length-1;i>=0;i--){const [a,b]=buoni[i],t=taglio(b);if(buoni[i+1]?.[0]!==b)t.calo=Math.min(t.calo,libero(b));const u=taglio(a);u.calo=Math.min(u.calo,t.calo+(b-a)/4)}
      for(const t of tagli.values())if(t.ok){const k=t.k=Math.min(1,t.calo/2.2);t.ya=t.ga+.02+(t.ya-t.ga-.02)*k;t.yo=t.go+.02+(t.yo-t.go-.02)*k}
      for(const [ja,jb] of pezzi){
        const d=d0-2+ja/4,e=(jb-ja)/4,ta=taglio(ja),tb=taglio(jb);if(e<2)li=0
        if(!ta.ok||!tb.ok){li=0;continue}
        roadPoint(d,l0,0,p)
        const a=ta.A,b=tb.A,ya=ta.ya,yb=tb.ya
        const c=cell(p.x,p.z),A=[a[0],ya,a[2]],B_=[b[0],yb,b[2]],O=[ta.O[0],ta.yo,ta.O[2]],O2=[tb.O[0],tb.yo,tb.O[2]],inizio=ta.calo===0,fine=tb.calo===0
        // cordoli.js paves the way from here to the kerb
        marciapiedi.push([d,s,ya,yb,e,inizio,fine,ta.k,tb.k,ta.yo,tb.yo])
        c.D.face([A,B_,O2,O],[d,0,d+e,0,d+e,1.8,d,1.8],walk,[0,1,0])
        c.F.face([A,B_,O2,O],[d,0,d+e,0,d+e,1.8,d,1.8],walk,[0,1,0])
        // its back edge, where the lawn lies lower
        if(ta.yo-ta.go>.012||tb.yo-tb.go>.012)c.D.face([O,O2,[O2[0],O2[1]-.6,O2[2]],[O[0],O[1]-.6,O[2]]],[d,.6,d+e,.6,d+e,0,d,0],kerb,[O[0]-A[0],0,O[2]-A[2]])
        // the sawn end of the slab
        for(const [si,V,W,w] of [[inizio||lungi[ja]<.3,A,O,-1],[fine||lungi[jb]<.3,B_,O2,1]])if(si)c.D.face([V,W,[W[0],W[1]-.35,W[2]],[V[0],V[1]-.35,V[2]]],[0,.35,1.8,.35,1.8,0,0,0],kerb,[(b[0]-a[0])*w,0,(b[2]-a[2])*w])
        if(e<2)continue
        // lamps every ~32 m, benches and planters between
        li+=2
        const h=hsh(d,s),case_=!fronts.some(f=>f.side===s&&Math.abs(f.d-d)<30) // past ordinary houses: fewer lamps, no benches
        // the lamp posts themselves: arredo.js (none at the corner of a street, where the STOP sign stands, none before a board)
        if(li%(case_?64:32)===0)lampada=1
        const L_=roadPoint(d,s*(PAVE+1.4),0)
        const bocca=Math.min(ta.calo,tb.calo)<2.6||fronts.some(f=>f.side===s&&f.F&&f.dist<=30&&(f.sgombro||f.dn-(PAVE+.6)>7.5)&&Math.abs(f.d-d-1)<(f.sgombro?f.len/2+1:3.2)+1.5)
        if(bocca);else if(lampada&&!suVia(L_.x,L_.z,3.2)&&!posato(L_.x,L_.z,.3)&&copre(L_.x,L_.z,d)<3){lampada=0;lampioni.push([d,s,L_.x,ta.ya+(ta.yo-ta.ya)*.28-.02,L_.z])}
        else if(li%32===14&&h<.6&&!case_){const B=roadPoint(d,s*(PAVE+2.3),0),y=ta.ya+(ta.yo-ta.ya)*.78
          sedili.push([d,s,B.x,B.z,y,h<.35?'panchina':'fioriera',h])}
      }
    }
  }
  // forecourts: asphalt from the front wall out to the road edge, a few
  // nose-in spots on it
  for(const f of fronts){
    if(!f.F||f.dist>30)continue
    yield
    const F=f.F,u0=-1.5,u1=f.len+1.5,dn=f.dn,v1=dn-(PAVE+.6)
    if(v1<1.2)continue
    // a narrow strip is a concrete apron and walk, a deep one an asphalt lot
    // with a way in over the kerb; a fire house needs all of its front
    if(v1>7.5||f.sgombro){const w=f.sgombro?f.len/2+1:3.2;varchi.push([f.d-w,f.d+w,f.side])}
    const c=cell(F.ox,F.oz),tar=v1<6?sty(L.CONCRETE,[.95,.93,.9],{k:.8}):sty(C.TAR,[1,1,1])
    // no tree of the survey stays standing on it (landscape.js), nor on the four metres before it, which are grass
    for(const [a0,a1] of [[.2,v1],[v1,v1+4]])posa([[u0,a0],[u1,a0],[u1,a1],[u0,a1]].map(([a,b])=>{const t=K.at(F,a,b,0);return [t[0],t[2]]}),a0===v1)
    // a front stands askew, a road bends: corners that would lie on the pavement
    // are drawn back to its edge, a tile wholly on it is left out
    // (up to the walk; where none runs, up to the road itself and level with it)
    const via=tratti(fronts,f.side).some(([a,b])=>f.d>a-2&&f.d<b+2),orlo=PAVE+(via?.6:.03);let presi=0
    const riva=t=>{const {d,dist}=nearestD(t[0],t[2]);if(dist>orlo+.3)return t;const c=roadPoint(d,0,0),a=heading(d);if(((t[0]-c.x)*Math.cos(a)+(t[2]-c.z)*Math.sin(a))*f.side>=orlo)return t;presi++;const q=roadPoint(d,f.side*orlo,0);return [q.x,0,q.z]}
    // where the ground of a nearer front lies already, this one dives under it:
    // two pavings at one height show through each other in patches
    const sotto=t=>fronts.some(g=>g!==f&&g.F&&g.dist<=30&&(g.dn<f.dn||g.dn===f.dn&&g.d<f.d)&&g.dn-(PAVE+.6)>=1.2&&(G=>{const x=t[0]-G.ox,z=t[2]-G.oz,a=x*G.tx+z*G.tz,b=x*G.nx+z*G.nz;return a>-1.5&&a<g.len+1.5&&b>-.5&&b<g.dn-(PAVE+.6)+4})(g.F))
    for(let u=u0;u<u1;u+=2.5)for(let v=.2;v<v1+4;v+=2.5){
      const vv=v+2.5,uu=Math.min(u+2.5,u1);presi=0
      const pts=[[u,v],[uu,v],[uu,vv],[u,vv]].map(([a,b])=>{const t=riva(K.at(F,a,b,0));const y=groundAt(t[0],t[2]);return y==null?null:[t[0],y+(sotto(t)?.02:via?.09:.045+.045*Math.min(1,Math.max(0,(nearestD(t[0],t[2]).dist-PAVE-.4)/2))),t[2]]})
      if(presi>3)continue
      if(pts.some(x=>!x)||Math.max(...pts.map(x=>x[1]))-Math.min(...pts.map(x=>x[1]))>.9)continue
      c.G.face(pts,[u,v,uu,v,uu,vv,u,vv].map((x,i)=>i%2?x:x+F.ox),tar,[0,1,0])
    }
    if(v1>7.5&&spots&&!f.sgombro)for(let u=1.6;u<f.len-1.2;u+=2.9){
      if(hsh(u+f.d,3)>.55)continue
      const t=K.at(F,u,3.1,0),y=groundAt(t[0],t[2]);if(y==null)continue
      spots.push({x:t[0],y:y+.09,z:t[2],yaw:Math.atan2(-F.nx,F.nz)+(hsh(u,f.d)<.2?Math.PI:0),busy:1})
    }
  }
}
