// The open lawns of a village, between and beside the houses: what marks where
// one property ends and the next begins, and what stands about on them in late
// October. All STYLED, set out by hand on a plan of the ground with its trees,
// drives and sheds, so nothing is searched for while the page loads. A piece
// that no longer fits (a new lane, another survey) is left out by itself.
// Beds, paths, seats and heaps go into the cells' detail meshes: there the
// survey of prato.js sees them from above and grows no grass through them.
import {L,C} from './real-casa.js'
import {BROAD} from './real-siepi.js'
import {real,roadPoint,heading} from './route.js'
import {posa,posato} from './lastrico.js'
import {suVia} from './sign-sites.js'
import {catasta} from './cortile.js'
import {bordo} from './real-viali.js'
import {blob,mum,recinto,drum,accosto,ingombro,buche} from './real-yard.js'
import {zucca,mais,balla,spaventapasseri} from './ottobre.js'

const {sin,cos,abs,min,max,floor,round,hypot,PI,sqrt,ceil,sign}=Math,TAU=PI*2
const hsh=(x,k=0)=>{const s=sin(x*12.9898+k*78.233)*43758.5453;return s-floor(s)}

// Road metres d along, l across (right of the driver +). Lines: d,l to d,l and
// a seed; andana: leaves raked to the kerb for the village truck, d to d and
// the side; the rest: d, l, then what the piece asks for.
const PRATI={ny23a:[
  // ---- Palenville, left
  ['rail',562,-7.6,599.5,-7.6,2],['balla',574,-27,.3],['balla',587.5,-33,1.2],
  ['cumulo',677.8,-13.6,1.05,1,2],['aiuola',683.6,-10.4,2.2,1,0,'rosa'],['cumulo',693.4,-14.6,.9,2],['panca',694.6,-10,0],
  ['cumulo',727,-13.6,1.15,1,2],['cumulo',729.6,-16.2,.85,1],['fuoco',735.4,-24,1],['aiuola',737.6,-10.8,2.4,1.05,0,'erbe'],['aiuola',754.6,-10.6,2.1,.95,0,'mum'],['siepe',762.4,-9.2,762.4,-29,3],
  ['rail',786,-7.6,840,-7.6,2],['cumulo',802.8,-12.8,1.1,1],['balla',799,-27,.4],['balla',815,-34,1],['balla',831,-22,.2],
  // ---- right, up to the inn
  ['cumulo',589,12.2,1.1,0,2],['aiuola',597.6,10.4,2.2,1,0,'mum'],['festa',665,11.8,0],['cumulo',680,10.8,1.1,0,1],['cumulo',693.4,11.2,1,2],['andana',698,704,1,2],
  ['cumulo',710,13.8,1.2,0,2],['cumulo',713,16.2,.9,0],['andana',722.5,730,1,0],['panca',724,12.4,0],['dondolo',727.4,23,.1,1],['fuoco',723,32.4,1],['aiuola',729,15.4,2.4,1.05,0,'mum'],['nido',702,20],
  ['aiuola',774.4,10.8,2.2,1,0,'erbe'],['legna',776,26.4,0,3.2,2],['cumulo',829.6,13.4,1.1,1,2],
  // ---- Haines Falls, the green at the turn to North Lake
  ['cumulo',8308.6,12.6,1.1,2,1],['aiuola',8315.6,11.6,2.6,1.1,0,'mum'],['cumulo',8313.4,20,1.2,0,2],['festa',8322.4,13.6,0],['panca',8327.6,18,0],['cumulo',8332.4,13.4,1.05,1],['rail',8340,14.4,8318,33,2],['aiuola',8320.6,24.4,2,.95,.6,'erbe'],
  // ---- Tannersville
  ['cumulo',11274.6,-12.6,1.15,0,2],['aiuola',11281,-10.8,2.3,1,0,'mum'],['dondolo',11277.4,-21,-.1,1],['cumulo',11285.6,-15.4,1,1],['cumulo',11303.6,12.2,1.05,1,1],['aiuola',11314.4,12.4,2.3,1,0,'rosa'],['cumulo',11325.6,12.6,1.15,0,2]
],ny9n:[
  ['rail',3611,-7.8,3672,-7.8,2],['balla',3622,-25,.4],['balla',3636.5,-20.5,1.1],['balla',3652,-28,.2],['balla',3641,-34,.9],
  ['sedie',3620.5,33,3.35,1],['panca',3629.5,17.5,3.1],['fuoco',3640.5,27,1],['sedie',3652,34,2.9,0],['nido',3646.5,18],['aiuola',3657.6,10.4,2.3,1,0,'erbe']
],ny218:[
  // ---- left of the road, out of the village
  ['siepe',332,-9.2,332,-27.5,3],['aiuola',337,-10.2,2.3,1.05,0,'mum'],['panca',340.5,-9.9,0],['cumulo',336,-16,.95,1],
  ['picket',389,-8.4,401.5,-8.4,5],['aiuola',399,-10.4,1.9,.95,.2,'rosa'],['dondolo',394.5,-16.5,.15,0],['cumulo',390.5,-13,1,0,2],
  ['siepe',430,-9,430,-27.5,8],['cumulo',426.5,-12.5,.9,2],['aiuola',433.6,-9.6,1.7,.8,0,'mum'],
  ['aiuola',457.5,-9.8,2.2,1,0,'erbe'],['cumulo',455.4,-15,.85,1],
  ['siepe',488.5,-9.2,488.5,-33.5,12],['cumulo',491.4,-14.8,1.15,0,3],['cumulo',493.6,-16.6,.85,0],['aiuola',499.6,-10,2.5,1.1,0,'mum'],['fuoco',497.5,-24,0],
  ['picket',527.5,-8.4,537.3,-8.4,5],['arco',539.2,-8.5,0],['picket',541,-8.4,550.8,-8.4,5],['sentiero',539.2,-7.1,539.4,-13,541.2,-19.8],['aiuola',536.4,-10.4,1.9,.9,0,'rosa'],['cumulo',546,-13.4,1,2,1],
  ['aiuola',566,-11.2,3.1,1.35,0,'erbe'],['panca',562.4,-9.9,0],['sentiero',575.6,-7.1,575,-20,574,-33],['aiuola',583.4,-10.4,2.6,1.15,0,'mum'],['panca',578.6,-10.1,0],['cumulo',588.8,-13.6,1.15,1,2],['cumulo',591,-14.8,.9,1],['siepe',596.4,-9,596.4,-24.3,3],
  ['cumulo',631,-10.4,1,0],['andana',643.5,652,-1,0],['cumulo',645.4,-11.2,1.1,0],['cumulo',656,-10.6,1.2,2,2],['aiuola',650.4,-11.4,2.2,1,0,'rosa'],['panca',662.4,-9.4,0],['andana',664.5,671,-1,2],
  ['cumulo',674.2,-9.8,1.05,1],['andana',681,690,-1,1],['cumulo',692.4,-8.4,.9,1],['andana',699,706,-1,0],
  // ---- right
  ['aiuola',301,9.6,2.1,.95,0,'mum'],['cumulo',303.6,14.6,1,2],
  ['siepe',426,8.6,426,30,21],['cumulo',422.4,10.8,1,0,2],['dondolo',420.8,18.5,-.2,1],['picket',426.2,8,433.9,8,5],['aiuola',430.6,10.2,2,.9,0,'mum'],['legna',430.6,25.5,.1,2.6,0],
  ['picket',452,7.8,464.2,7.8,5],['arco',466.2,7.9,0],['picket',468.2,7.8,478,7.8,5],['sentiero',466.2,6.3,466.4,14,467.6,22.4],['aiuola',461.4,10.2,2.3,1,0,'mum'],['aiuola',470.6,10,1.9,.9,0,'erbe'],['fuoco',457.4,18.4,1],['cumulo',475.6,12.4,1.05,1,2],
  ['cumulo',498.4,12.4,1.15,2,3],['siepe',503.4,8.6,503.4,33,8],['andana',505.5,512.5,1,1],['dondolo',508.6,17.2,.1,2],['legna',507.6,27.6,0,3.2,1],
  ['cumulo',556,11.6,.9,0],['aiuola',554.4,8.6,1.8,.85,0,'mum'],
  ['andana',580,588,1,0],['cumulo',586.2,11.2,1.05,0,2],['fuoco',583.4,19.4,2],['legna',583.8,27.6,0,3.4,2],['picket',589.6,8.6,589.6,32.8,5],
  ['rail',592,7.4,601.2,7.4,2],['rail',605,7.4,614.2,7.4,2],['cumulo',597,15.6,1.25,1],['cumulo',599.8,17.6,.95,1,2],['dondolo',602.8,13.6,0,1],['aiuola',609.6,10.2,2.6,1.15,0,'erbe'],['nido',611.6,22],
  ['siepe',615.4,8.6,615.4,30,12],['aiuola',620.6,9,2.4,1.05,0,'mum'],
  ['rail',655,7.4,684.5,7.4,2],['cumulo',664.6,10.6,1.2,1,2],['cumulo',655.6,18.4,1,1],['panca',662,9.6,0],['festa',657.4,12.8,0],['nido',663,21],
  ['rail',692.5,7.6,741,7.6,2],['cumulo',699,10.6,1.2,0],['cumulo',717.6,9.8,1,2],['balla',702,29,.4],['balla',712,37,1.1],['balla',725.5,30,.2],['balla',738,35,.8],
  ['balla',772,33,.5],['balla',795,37.5,1.3],['balla',816,31,.1],['balla',838,36,.9],
  ['orto',873.5,899,10.5,26.5]
]}

let k=null,cella=null,vicino=null
export const messi=[] // what was set out: kind, x, z, radius (temp checks)
const sty=(...a)=>k.sty(...a)

// The spot: a frame whose n looks at the road, turned by g; the ground's height
let rivi=null // (the survey's fourth value is the fall of the water: none, and it is a pool, as wide again)
const bagnato=(x,z)=>(rivi??=(real.rivers||[]).flatMap(r=>r.pts.map(p=>[p[0],p[2],r.width/2+(p[3]<.05?6.6:3)]))).some(([a,b,r])=>abs(a-x)<r&&abs(b-z)<r&&hypot(a-x,b-z)<r)
function posto(d,l,g=0){
  const p=roadPoint(d,l,0),a=heading(d),s=sign(l),y=k.groundAt(p.x,p.z);if(y==null||bagnato(p.x,p.z))return null
  const c=cos(g),e=sin(g),tx=s*sin(a),tz=-s*cos(a),nx=tz,nz=-tx
  return {d,l,x:p.x,y,z:p.z,F:k.frame(p.x,p.z,tx*c+nx*e,tz*c+nz*e,nx*c-tx*e,nz*c-tz*e),M:cella(p.x,p.z),X:vicino(p.x,p.z,abs(l)-3)}
}
// clear of everything paved, of the poles, and level enough for its size
function libero(q,r,salto=.5){
  if(k.paved(q.x,q.z,r+.35)||suVia(q.x,q.z,r+.3)||posato(q.x,q.z,r)||ingombro(q.x,q.z,r+.4)||bordo(q.x,q.z)<r+1.2)return false
  for(let i=0;i<6;i++){const y=k.groundAt(q.x+cos(i)*r,q.z+sin(i)*r);if(y==null||abs(y-q.y)>salto)return false}
  return true
}
// its patch of ground is taken: no tree, fern or stone of the survey stays there
const prendi=(q,a,b,tipo)=>{posa([[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,o])=>{const p=k.at(q.F,u,o,0);return [p[0],p[2]]}),true);messi.push([tipo,q.x,q.z,hypot(a,b)])}
const terra=(F,u,o,h)=>{const p=k.at(F,u,o,0);p[1]=k.groundAt(p[0],p[2])+h;return p}
const giu=(q,a,b)=>min(...[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,o])=>terra(q.F,u,o,0)[1])),su=(q,a,b)=>max(...[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,o])=>terra(q.F,u,o,0)[1]))
const pietra=s=>sty(L.CONCRETE,[[.56,.54,.49],[.5,.5,.48],[.6,.56,.48],[.44,.43,.4],[.6,.6,.55]][floor(hsh(s,21)*4.99)].map(c=>c*(.72+.5*hsh(s,15))),{seed:hsh(s,22)*200,k:.9})

// ---- leaves
const FOGLIE=[[.33,.165,.05],[.27,.14,.055],[.38,.26,.07]]
function mucchio(q,r,h,t,s,n){
  const c=FOGLIE[t]
  blob(q.M,q.x,q.y-.05,q.z,r*.6,h*.8,sty(C.LEAF,c.map(v=>v*.62),{seed:(s*37)%190}),s,.1,5,14,.1)
  q.X.siepi?.mucchio(q.x,q.y,q.z,r,h,c,s,k.groundAt,n)
}
// a tall paper bag, bellied by what is in it, its mouth open and heaped
function sacco(q,u,o,s,t){
  const {F,X}=q,p=terra(F,u,o,-.02),g=.5*(hsh(s,31)-.5),G=k.frame(p[0],p[2],F.tx*cos(g)+F.nx*sin(g),F.tz*cos(g)+F.nz*sin(g),F.nx*cos(g)-F.tx*sin(g),F.nz*cos(g)-F.tz*sin(g)),h=.74+.1*hsh(s,32),S=sty(C.TRIM,[.3,.215,.135].map(c=>c*(.85+.25*hsh(s,33))),{seed:floor(hsh(s,34)*190)}),b=.09*(hsh(s,35)-.5)
  const A=[[.19,.13,0],[.215,.165,.34],[.205,.15,.7],[.2,.145,1]].map(([a,c,y],i)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>k.at(G,x*a+b*y*y+.012*(hsh(s+i+x,36+z)-.5),z*c+.03*y*(hsh(s,37)-.5),p[1]+h*y)))
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){const n=(j+1)%4,a=A[i][j],c=A[i][n];X.face([a,c,A[i+1][n],A[i+1][j]],[0,i*.3,.4,i*.3,.4,i*.3+.3,0,i*.3+.3],S,[(a[0]+c[0])/2-p[0],.05,(a[2]+c[2])/2-p[2]])}
  const c=k.at(G,b,0,p[1]+h-.03);blob(X,c[0],c[1],c[2],.17,.13,sty(C.LEAF,FOGLIE[t].map(v=>v*.7),{seed:(s*11)%190}),s,.16,3,8,.2)
  X.siepi?.mucchio(c[0],c[1]+.01,c[2],.19,.13,FOGLIE[t],s,()=>c[1]-.02,16)
}
function cumulo(q,r,t,sacchi=0){
  if(!libero(q,r+.2))return
  const s=abs(q.d*1.7+q.l);prendi(q,r*.8,r*.8,'cumulo');mucchio(q,r,r*.46,t,s,abs(q.l)>13?120:190)
  for(let i=0;i<sacchi;i++){sacco(q,r+.42+.5*i,-.25+.3*hsh(s+i,2),s+i,t)}
  if(hsh(s,7)<.55){// the rake left on the grass beside it
    const a=terra(q.F,-r-.25,.75,.03),b=terra(q.F,-r-.55,-.7,.05),w=sty(C.TRIM,[.42,.3,.16]),v=sty(C.TRIM,[.05,.2,.08]);k.beam(q.X,a,b,.03,w)
    for(let i=-3;i<4;i++)k.beam(q.X,b,terra(q.F,-r-.6+i*.075,-1.08,.03),.016,v)
  }
}
// raked to the edge of the road for the village truck, low and long
function andana(d0,d1,s,t){
  for(let d=d0,i=0;d<=d1;d+=.82,i++){
    const m=d0+d1,q=posto(d,s*(accosto(d,s,.62)+.22*(hsh(i+m,1)-.5)));if(!q||!libero(q,.45,.4))continue
    const f=sin(PI*min(1,max(.12,(d-d0+.5)/(d1-d0+1))))**.5,r=(.62+.2*hsh(i+m,2))*(.6+.4*f);prendi(q,.5,.4,'andana');mucchio(q,r,(.3+.08*hsh(i+m,3))*f,t,m+i*1.3,80)
  }
}

// ---- beds
function arbusto(q,u,o,r,h,col,s,cells){
  const p=terra(q.F,u,o,.05);blob(q.M,p[0],p[1],p[2],r*.84,h*.84,sty(C.CORE,col,{seed:(s*31)%200}),s,.14,4,9)
  q.X.siepi?.cespuglio(p[0],p[1],p[2],r,h,col,s,cells?{cells}:{})
}
// a clump of ornamental grass gone to straw, plumes above it
function ciuffo(q,u,o,h,s){
  const p=terra(q.F,u,o,.02),X=q.X,A=[[.5,.4,.2],[.42,.36,.17],[.33,.32,.13]].map(c=>sty(C.STRAW,c,{seed:(s*13)%190})),P=sty(C.STRAW,[.66,.57,.43],{seed:(s*7)%190})
  const foglia=(R,w,S,n)=>{const i0=X.count,v=[];R.forEach((c,i)=>{const e=w[i];v.push([c[0]-n[1]*e,c[1],c[2]+n[0]*e],[c[0]+n[1]*e,c[1],c[2]-n[0]*e])});for(const c of v)X.vtx(c,[n[0]*.45,.8,n[1]*.45],.1,.1,S);for(let i=0;i+1<R.length;i++){const a=i0+2*i;X.idx.push(a,a+1,a+3,a,a+3,a+2,a,a+3,a+1,a,a+2,a+3)}}
  // (near by the blades and plumes are those of real-siepi.js; a few of these stay between them and throw the shadow)
  const V=X.siepi?.k?X.siepi:null;V?.miscanto(p[0],p[1],p[2],h,s)
  for(let i=0;i<(V?16:46);i++){
    const a=i*2.39996+s,r0=.11*h*sqrt(i/46),n=[cos(a),sin(a)],w=.12+.62*hsh(s+i,1)*sqrt((i+8)/54),H=h*(.62+.38*hsh(s+i,2)),b=(f,y)=>[p[0]+n[0]*(r0+f*H),p[1]+y*H,p[2]+n[1]*(r0+f*H)]
    foglia([b(0,0),b(w*.3,.6),b(w*.72,.93),b(w*1.05,.82)],V?[.005,.006,.004,.001]:[.009,.011,.007,.001],A[i%3],n)
    if(!V&&i%5===1){const z=b(w*.22,1.22);foglia([b(0,.3),z],[.004,.003],A[0],n);foglia([z,[z[0]+n[0]*.05,z[1]+.13,z[2]+n[1]*.05],[z[0]+n[0]*.13,z[1]+.24,z[2]+n[1]*.13]],[.008,.03,.004],P,n)}
  }
}
const FIORI=[[.33,.03,.02],[.66,.41,.04],[.5,.155,.026],[.3,.07,.2],[.62,.57,.47]] // (as in real-luoghi.js)
function aiuola(q,a,b,gusto){
  if(!libero(q,b+.25))return
  const {F,M,X}=q,s=abs(q.d*2.3+q.l),n=20,R=i=>1+.12*sin(2*TAU*i/n+s)+.07*sin(3*TAU*i/n+s*2.3),P=(i,f,h)=>terra(F,cos(TAU*i/n)*a*R(i)*f,sin(TAU*i/n)*b*R(i)*f,h),T=sty(C.CORE,[.1,.062,.038],{seed:240}),c=terra(F,0,0,.13)
  prendi(q,a*.8,b*.8,'aiuola')
  const w=(...p)=>p.flatMap(v=>[v[0],v[2]])
  for(let i=0;i<n;i++)for(const v of [[P(i,1.05,-.08),P(i+1,1.05,-.08),P(i+1,1,.035),P(i,1,.035)],[P(i,1,.035),P(i+1,1,.035),P(i+1,.76,.1),P(i,.76,.1)],[P(i,.76,.1),P(i+1,.76,.1),c]])M.face(v,w(...v),T,[0,1,0])
  // a rim of field stones, each its own size
  if(hsh(s,3)<.7)for(let i=0,m=round(TAU*sqrt((a*a+b*b)/2)/.33);i<m;i++){
    const t=TAU*(i+.3*hsh(s+i,4))/m,j=t/TAU*n,z=1+.12*sin(2*t+s)+.07*sin(3*t+s*2.3),p=terra(F,cos(t)*a*z*1.03,sin(t)*b*z*1.03,0),g=t+PI/2+(hsh(s+i,5)-.5)*.5,l=.11+.07*hsh(s+i,6),x=F.tx*cos(g)*a+F.nx*sin(g)*b,y=F.tz*cos(g)*a+F.nz*sin(g)*b,e=hypot(x,y)||1
    k.box(M,k.frame(p[0],p[2],x/e,y/e,y/e,-x/e),-l,l,-.075,.075,p[1]-.08,p[1]+.09+.07*hsh(s+i,8),pietra(s+i),'fblrt')}
  const giro=(m,f)=>i=>{const t=i*2.39996+s,r=f*sqrt((i+.5)/m);return [cos(t)*a*r,sin(t)*b*r]}
  const crisantemi=(m,f,i0=0)=>{const g=giro(m,f),c1=floor(hsh(s,9)*5);for(let i=i0;i<m;i++){const [u,o]=g(i),p=terra(F,u,o,.06),r=.155+.085*hsh(s+i,10);mum(X??M,p[0],p[1],p[2],r,r*1.15,sty(C.LEAF,FIORI[(c1+(i%3)*2)%5],{seed:floor(hsh(s+i,11)*190)}),s+i,54)}}
  if(gusto==='mum'){
    arbusto(q,0,0,.42,.62,[.055,.1,.045],s);crisantemi(round(7+5*a),.84,2)
    for(let i=0;i<3;i++){const p=terra(F,a*(.55+.17*i)*(hsh(s,12)<.5?-1:1),b*(.75-.3*i),.05);zucca(M,p[0],p[1]-.02,p[2],.13+.07*hsh(s+i,13),{povera:1})}
  }else if(gusto==='erbe'){
    for(const [u,o,h] of [[-.55*a,-.1*b,1.05],[.02*a,-.22*b,1.35],[.52*a,.05*b,.95]])ciuffo(q,u,o,h,s+u)
    arbusto(q,-.2*a,.42*b,.3,.36,[.19,.042,.036],s+1);arbusto(q,.28*a,.45*b,.27,.33,[.075,.12,.045],s+2);crisantemi(5,.82,2)
  }else{
    arbusto(q,-.45*a,0,.36,.55,[.055,.1,.045],s);arbusto(q,.42*a,-.05*b,.34,.5,[.055,.1,.045],s+1);arbusto(q,0,-.15*b,.42,.95,[.18,.04,.038],s+2,BROAD)
    ciuffo(q,.12*a,.35*b,.55,s+3);crisantemi(4,.8,2)
  }
}

// ---- seats
const ferro=()=>sty(C.DARK,[.035,.04,.035]),doga=t=>t===1?sty(C.TRIM,[.72,.71,.67]):t===2?sty(C.TRIM,[.07,.15,.09]):sty(L.LUMBER,[.55,.42,.3],{seed:5})
function panca(q){
  if(!libero(q,.9,.25))return
  const {F,M}=q,y=su(q,.75,.25),g=giu(q,.75,.25)-.05,I=ferro(),D=doga(0);prendi(q,1,.45,'panca')
  for(const e of [-.72,.72]){k.box(M,F,e-.025,e+.025,.2,.25,g,y+.62,I,'fblr');k.box(M,F,e-.025,e+.025,-.25,-.19,g,y+.88,I,'fblr');k.box(M,F,e-.025,e+.025,-.25,.25,y+.36,y+.41,I,'lrtd');k.box(M,F,e-.03,e+.03,-.22,.27,y+.6,y+.64,I,'flrtd')}
  for(let i=0;i<4;i++)k.box(M,F,-.85,.85,-.18+.105*i,-.095+.105*i,y+.41,y+.445,D,'fblrtd')
  for(let i=0;i<3;i++)k.box(M,F,-.85,.85,-.25+.012*(2-i)-.01,-.215+.012*(2-i)-.01,y+.52+.125*i,y+.61+.125*i,D,'fblrt')
}
function sedia(M,G,y,S){
  k.box(M,G,-.3,.3,-.3,.32,y+.33,y+.37,S,'fblrtd')
  for(const e of [-1,1]){k.box(M,G,e*.36-.05,e*.36+.05,-.4,.36,y+.56,y+.6,S,'fblrtd');k.beam(M,k.at(G,e*.33,.28,y-.05),k.at(G,e*.33,.28,y+.57),.05,S);k.beam(M,k.at(G,e*.31,-.42,y-.05),k.at(G,e*.31,.3,y+.36),.05,S)}
  for(let i=0;i<5;i++){const u=-.25+.125*i;k.beam(M,k.at(G,u,-.24,y+.34),k.at(G,u*1.16,-.56,y+1.02-.06*abs(i-2)),.1,S,.022)}
}
// two of them half turned to each other, a small table between
function sedie(q,t){
  if(!libero(q,1.3,.45))return
  const {F,M}=q,S=sty(C.TRIM,[[.5,.09,.05],[.72,.7,.65],[.08,.2,.1]][t%3]);prendi(q,1.3,.7,'sedie')
  for(const e of [-1,1]){const p=terra(F,e*.78,0,0),c=cos(.24),s=-e*sin(.24),nx=F.nx*c+F.tx*s,nz=F.nz*c+F.tz*s;sedia(M,k.frame(p[0],p[2],-nz*(F.tx*F.nz-F.tz*F.nx>0?-1:1),nx*(F.tx*F.nz-F.tz*F.nx>0?-1:1),nx,nz),p[1],S)}
  const y=terra(F,0,.05,0)[1];k.box(M,F,-.24,.24,-.19,.29,y+.4,y+.43,S,'fblrtd');for(const [u,o] of [[-.2,-.15],[.2,-.15],[-.2,.25],[.2,.25]])k.box(M,F,u-.02,u+.02,o-.02,o+.02,y-.06,y+.4,S,'fblr')
}
// a ring of stones with last night's ashes, chairs drawn up round it
function fuoco(q,t){
  if(!libero(q,2.5,.6))return
  const {F,M}=q,s=abs(q.d+q.l),A=sty(C.TRIM,[.05,.047,.045]),n=11;prendi(q,1,1,'fuoco')
  for(let i=0;i<n;i++){const a=TAU*i/n,b=TAU*(i+1)/n,v=[terra(F,0,0,.05),terra(F,cos(a)*.95,sin(a)*.95,.03),terra(F,cos(b)*.95,sin(b)*.95,.03)];M.face(v,v.flatMap(c=>[c[0],c[2]]),A,[0,1,0])
    const p=terra(F,cos(a)*.55,sin(a)*.55,0),g=a+PI/2+(hsh(s+i,1)-.5)*.4,x=F.tx*cos(g)+F.nx*sin(g),z=F.tz*cos(g)+F.nz*sin(g),l=.13+.03*hsh(s+i,2);k.box(M,k.frame(p[0],p[2],x,z,z,-x),-l,l,-.09,.09,p[1]-.05,p[1]+.17+.06*hsh(s+i,3),pietra(s+i),'fblrt')}
  for(let i=0;i<3;i++){const a=i*2.1+s;k.beam(M,terra(F,cos(a)*.32,sin(a)*.32,.08),terra(F,-cos(a)*.22,-sin(a)*.22,.2),.09,sty(C.TRIM,[.04,.033,.03]))}
  const S=sty(C.TRIM,[[.5,.09,.05],[.72,.7,.65],[.08,.2,.1]][t%3])
  for(let i=0;i<4;i++){const a=.45+i*1.45+.3*(hsh(s+i,4)-.5),r=1.85+.35*hsh(s+i,5),p=terra(F,cos(a)*r,sin(a)*r,0),nx=-(F.tx*cos(a)+F.nx*sin(a)),nz=-(F.tz*cos(a)+F.nz*sin(a));sedia(M,k.frame(p[0],p[2],-nz,nx,nx,nz),p[1],S)}
}
// the garden swing under its frame of posts
function dondolo(q,t){
  if(!libero(q,1.5,.4))return
  const {F,M,X}=q,y=su(q,1.35,.7),S=doga(t),c=sty(C.DARK,[.12,.12,.12]),H=y+2.02,p=(u,o,h)=>k.at(F,u,o,h);prendi(q,1.4,.8,'dondolo')
  for(const e of [-1.3,1.3]){for(const o of [-.72,.72])k.beam(M,terra(F,e,o,-.08),p(e*.98,o*.06,H),.09,S);k.beam(M,p(e,-.42,y+.86),p(e,.42,y+.86),.07,S)}
  k.beam(M,p(-1.5,0,H+.03),p(1.5,0,H+.03),.1,S,.12)
  // leaning a little, somebody has just left it
  const a=.13*(hsh(q.d,1)-.3)*2,O=-.02+a
  for(let i=0;i<4;i++)k.box(M,F,-.72,.72,O-.2+.115*i,O-.105+.115*i,y+.45,y+.48,S,'fblrtd')
  for(let i=0;i<4;i++)k.box(M,F,-.72,.72,O-.25-.022*i,O-.222-.022*i,y+.54+.115*i,y+.63+.115*i,S,'fblrt')
  for(const e of [-.72,.72]){k.box(M,F,e-.03,e+.03,O-.24,O+.25,y+.41,y+.45,S,'fblrd');k.box(M,F,e-.035,e+.035,O-.24,O+.26,y+.68,y+.71,S,'fblrtd');k.beam(M,p(e,O+.2,y+.45),p(e,O+.2,y+.7),.04,S);for(const o of [-.24,.22])k.beam(X,p(e,O+o,y+.7),p(e*1.02,0,H),.014,c)}
}

// ---- the wood for the winter, split and stacked between two posts
function legna(q,len,t){
  if(!libero(q,1.2,.6))return
  const {F,M}=q,a=len/2,y=su(q,a,.25)+.1,g=giu(q,a,.25)-.08,h=1.05+.2*hsh(q.d,1),G=sty(C.LOGS,[1,1,1]),W=sty(L.LUMBER,[.5,.42,.34],{seed:9}),s=q.d;prendi(q,a+.2,.5,'legna')
  if(q.X?.Y&&y-g<.3){catasta({M,X:q.X,Y:q.X.Y},k,F,0,0,g+.1,{seed:abs(s)%97,w:len,h});return} // (on a steeper lawn the old one, it stands on legs of its own length)
  for(const o of [-.14,.14])k.beam(M,terra(F,-a-.1,o,.05),terra(F,a+.1,o,.05),.09,W)
  for(const e of [-a-.05,a+.05])for(const o of [-.17,.17])k.box(M,F,e-.045,e+.045,o-.045,o+.045,g,y+h+.12,W,'fblrt')
  // the top of a stack is never level
  const n=ceil(len/.4),T=i=>y+h*(.86+.14*hsh(s+i,2))-(i===0||i===n?.08:0)
  for(let i=0;i<n;i++){const u=-a+len*i/n,v=-a+len*(i+1)/n,t0=T(i),t1=T(i+1);for(const e of [-1,1])M.face([k.at(F,u,e*.21,y),k.at(F,v,e*.21,y),k.at(F,v,e*.21,t1),k.at(F,u,e*.21,t0)],[u,0,v,0,v,t1-y,u,t0-y],G,[F.nx*e,0,F.nz*e]);M.face([k.at(F,u,-.21,t0),k.at(F,v,-.21,t1),k.at(F,v,.21,t1),k.at(F,u,.21,t0)],[u,0,v,0,v,.42,u,.42],G,[0,1,0])}
  for(const e of [-1,1])M.face([k.at(F,e*a,-.21,y),k.at(F,e*a,.21,y),k.at(F,e*a,.21,T(e<0?0:n)),k.at(F,e*a,-.21,T(e<0?0:n))],[0,0,.42,0,.42,h,0,h],G,[F.tx*e,0,F.tz*e])
  if(t){// a tarpaulin over the older half of it
    const Z=sty(C.TRIM,t===1?[.045,.11,.3]:[.2,.15,.09]),u0=-a-.12,u1=t===1?a+.12:a*.35,m=ceil((u1-u0)/.45),Y=i=>T(max(0,min(n,round((u0+(u1-u0)*i/m+a)/len*n))))+.035
    for(let i=0;i<m;i++){const u=u0+(u1-u0)*i/m,v=u0+(u1-u0)*(i+1)/m,b=j=>.2+.12*hsh(s+j,5);M.face([k.at(F,u,-.25,Y(i)),k.at(F,v,-.25,Y(i+1)),k.at(F,v,.25,Y(i+1)),k.at(F,u,.25,Y(i))],[u,0,v,0,v,.5,u,.5],Z,[0,1,0]);for(const e of [-1,1])M.face([k.at(F,u,e*.25,Y(i)),k.at(F,v,e*.25,Y(i+1)),k.at(F,v,e*(.28+.05*hsh(s+i+1,6)),Y(i+1)-b(i+1)),k.at(F,u,e*(.28+.05*hsh(s+i,6)),Y(i)-b(i))],[u,0,v,0,v,.3,u,.3],Z,[F.nx*e,.25,F.nz*e])}
  }
  // the block, and what was split last
  const b=terra(F,a+.95,.35,.19);drum(M,b,[0,1,0],.23,.42,sty(C.LOGS,[.9,.85,.8]),10);for(let i=0;i<6;i++){const c=terra(F,a+.75+.75*hsh(s+i,8),-.15+1.1*hsh(s+i,9),.06),g_=hsh(s+i,10)*PI,x=cos(g_)*.2,z=sin(g_)*.2;k.beam(M,[c[0]-x,c[1],c[2]-z],[c[0]+x,c[1]+.02,c[2]+z],.1,sty(C.TRIM,[.44,.31,.17].map(v=>v*(.75+.5*hsh(s+i,11)))))}
}

// ---- stepping stones, sunk into the grass
function sentiero(...v){
  const P=[];for(let i=0;i<v.length;i+=2){const p=roadPoint(v[i],v[i+1],0);P.push([p.x,p.z])}
  let resto=.2,n=0
  for(let i=1;i<P.length;i++){const [a,b]=[P[i-1],P[i]],l=hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l
    for(let t=resto;;t+=.7){if(t>l){resto=t-l;break}
      const s=v[0]+n++*1.7,o=.1*(hsh(s,1)-.5)+.05*sin(t*.7),x=a[0]+tx*t-tz*o,z=a[1]+tz*t+tx*o,y=k.groundAt(x,z);if(y==null||k.paved(x,z,.2)||posato(x,z,.1))continue
      const M=cella(x,z),S=sty(L.CONCRETE,[.37,.4,.42].map(c=>c*(.75+.4*hsh(s,2))),{seed:floor(hsh(s,3)*200),k:.8}),g=hsh(s,4)*TAU,R=j=>{const a=g+TAU*j/6,r=.2+.07*hsh(s+j%6,5);return [x+cos(a)*r*(1+.25*abs(tz)),z+sin(a)*r*(1+.25*abs(tx))]},H=(q,h)=>[q[0],(k.groundAt(q[0],q[1])??y)+h,q[1]]
      for(let j=0;j<6;j++){const p=R(j),q=R(j+1);M.face([H([x,z],.04),H(p,.035),H(q,.035)],[x,z,p[0],p[1],q[0],q[1]],S,[0,1,0]);M.face([H(p,-.06),H(q,-.06),H(q,.035),H(p,.035)],[0,0,.25,0,.25,.09,0,.09],S,[p[0]+q[0]-2*x,.1,p[1]+q[1]-2*z])}
    }
  }
}
// ---- an arbour over the gate, the last leaves of its vine
function arco(q){
  const {F,M,X}=q,S=sty(C.TRIM,[.76,.75,.71],{seed:2}),y=q.y,w=.66,h=1.92,p=(u,o,v)=>k.at(F,u,o,y+v)
  if(bordo(q.x,q.z)<1.8||k.groundAt(...(a=>[a[0],a[2]])(k.at(F,w,0,0)))==null)return
  messi.push(['arco',q.x,q.z,.8])
  for(const e of [-1,1]){for(const o of [-.3,.3])k.box(M,F,e*w-.035,e*w+.035,o-.035,o+.035,y-.3,y+h,S,'fblr');for(let i=0;i<6;i++)k.box(M,F,e*w-.012,e*w+.012,-.3,.3,y+.25+.3*i,y+.285+.3*i,S,'lrtd');k.box(M,F,e*w-.012,e*w+.012,-.018,.018,y,y+h,S,'fblr')}
  const n=6,A=(i,o,r)=>p(-cos(PI*i/n)*r,o,h+sin(PI*i/n)*r*.72)
  for(let i=0;i<n;i++)for(const o of [-.3,.3])k.beam(M,A(i,o,w),A(i+1,o,w),.05,S,.07)
  for(let i=0;i<=n;i++)k.beam(M,A(i,-.38,w+.04),A(i,.38,w+.04),.03,S,.045)
  // it climbs one side and goes over the top, still green at the foot
  for(let i=0;i<13;i++){const s=q.d*3.1+i*1.7,t=i/12,su=t<.6,o=(hsh(s,1)-.5)*.5,c=su?p(w+(hsh(s,2)-.5)*.1,o,.04+1.7*t/.6):A(6-3.2*(t-.6)/.4,o,w+.03);X.siepi?.cespuglio(c[0],c[1]-(su?0:.13),c[2],.1+.09*hsh(s,3),.3+.16*hsh(s,4),t<.36&&hsh(s,5)<.75?[.06,.085,.03]:[.2,.042,.036],s,{l:.2,dense:1.25,cells:BROAD})}
}
// ---- a nesting box on its pole
function nido(q){
  if(!libero(q,.4))return
  const {F,M}=q,y=q.y,W=sty(L.BOARD,[.5,.47,.42],{seed:4}),R=sty(L.CORR,[.8,.8,.8]);prendi(q,.25,.25,'nido')
  k.box(M,F,-.045,.045,-.045,.045,y-.2,y+1.75,sty(L.LUMBER,[.6,.52,.44]),'fblr');k.box(M,F,-.09,.09,-.09,.11,y+1.55,y+1.84,W,'fblrd');k.box(M,F,-.02,.02,.11,.113,y+1.71,y+1.75,ferro(),'f')
  M.face([k.at(F,-.13,-.12,y+1.9),k.at(F,.13,-.12,y+1.9),k.at(F,.13,.19,y+1.8),k.at(F,-.13,.19,y+1.8)],[0,0,.26,0,.26,.3,0,.3],R,[F.nx*.3,1,F.nz*.3])
}
// ---- the last cut of the meadow, rolled up and left where the baler dropped it
// (it was a smooth cream drum with a dark end like a sawn log: now round shoulders, a girth that is not
// quite a circle and lies flat where it rests, the turns of the winding on its ends, wisps standing off,
// and the grey tan of hay that has had a month of rain)
function rotolo(q){
  if(!libero(q,1,.55))return
  const {F,M,X}=q,s=q.d,r=.7+.05*hsh(s,1),l=1.2,tinta=.8+.3*hsh(s,2),paglia=(k,z)=>sty(C.STRAW,[.33,.262,.145].map(c=>c*tinta*k),{seed:floor(s*3+z)%190}),S=paglia(1,0),A=[paglia(.92,20),paglia(.72,40)];prendi(q,.7,.8,'balla')
  const y=q.y+r*.9,n=26,T=[-l/2,-l/2+.04,-l/2+.12,-l/6,l/6,l/2-.12,l/2-.04,l/2],K=[.9,.97,1,1.01,1,1.005,.97,.9]
  const R=(a,j)=>r*K[j]*(1+.016*sin(3*a+s)+.01*sin(7*a+2.3*s+j)),P=(a,j,t=T[j],f=1)=>k.at(F,t,cos(a)*R(a,j)*f,max(q.y-.03,y+sin(a)*R(a,j)*f*.97)),N=(a,t)=>[F.nx*cos(a)+F.tx*t,sin(a),F.nz*cos(a)+F.tz*t]
  for(let j=0;j<7;j++)for(let i=0;i<n;i++){const a=TAU*i/n,b=TAU*(i+1)/n,t=j<2?-.6:j>4?.6:0;M.face([P(a,j),P(a,j+1),P(b,j+1),P(b,j)],[T[j]+1,a*r,T[j+1]+1,a*r,T[j+1]+1,b*r,T[j]+1,b*r],S,N((a+b)/2,t))}
  // the ends: the layers as they were wound, some a finger further out than others
  for(const e of [-1,1]){const j=e>0?7:0,F_=[1,.86,.7,.52,.33,.14,0],O=[0,.012,.002,.016,.004,.014,.006]
    for(let g=0;g<6;g++)for(let i=0;i<n;i++){const a=TAU*i/n,b=TAU*(i+1)/n,w=(i,f)=>f&&f<1?f+.035*(i/n)+.012*sin(i*2.1+s):f,p=(i,a,g)=>P(a,j,T[j]+e*O[g],w(i,F_[g])),u=(i,a,g)=>[a*r*max(.12,F_[g]),F_[g]*r],Q=g<5?[p(i,a,g),p(i+1,b,g),p(i+1,b,g+1),p(i,a,g+1)]:[p(i,a,g),p(i+1,b,g),p(i,a,g+1)]
      M.face(Q,(g<5?[u(i,a,g),u(i+1,b,g),u(i+1,b,g+1),u(i,a,g+1)]:[u(i,a,g),u(i+1,b,g),u(i,a,g+1)]).flat(),A[g%2],[F.tx*e,.08,F.tz*e])}}
  if(X)for(let i=0;i<150;i++){const a=TAU*hsh(s+i,21),e=i%3?(i%3)*2-3:0,t=e?e*(l/2-.03*hsh(s+i,22)):(hsh(s+i,22)-.5)*l,b=r*(e?.95:1),p=k.at(F,t,cos(a)*b,y+sin(a)*b*.97);if(p[1]<q.y+.04)continue
    const o=.05+.09*hsh(s+i,24),v=(hsh(s+i,25)-.5)*.24,z=k.at(F,t+(hsh(s+i,23)-.5)*.2+e*.05,cos(a)*(b+o)-sin(a)*v,y+(sin(a)*(b+o)+cos(a)*v)*.97-.03),i0=X.count
    for(const w of [p,[p[0]+.011,p[1]+.009,p[2]+.007],z])X.vtx(w,N(a,0),hsh(s+i,26),0,S);X.idx.push(i0,i0+1,i0+2,i0,i0+2,i0+1)}
}

// ---- October
// a scarecrow with bales, corn and pumpkins about him
function festa(q){
  if(!libero(q,1.6,.6))return
  const {F,M,X}=q,s=q.d,h=(u,o)=>terra(F,u,o,0)[1];prendi(q,1.7,1,'festa')
  balla(M,F,-.85,-.1,h(-.85,-.1),s,.12);balla(M,F,.85,.05,h(.85,.05),s+1,-.3);balla(M,F,-.78,-.12,h(-.8,-.1)+.36,s+2,.5);spaventapasseri(X,F,0,-.35,h(0,-.35),s)
  for(const [u,o,r] of [[-.3,.55,.24],[.25,.62,.19],[.62,.5,.15],[-1.25,.42,.21],[1.35,.45,.23],[1.62,.1,.14]]){const p=terra(F,u,o,0);zucca(M,p[0],p[1]-.02,p[2],r)}
  {const p=terra(F,-1.62,-.2,0);mais(X,p[0],p[1],p[2])}{const p=k.at(F,.9,.02,h(.85,.05)+.36);zucca(M,p[0],p[1],p[2],.2,{face:1,yaw:Math.atan2(F.nz,F.nx)-PI})}
}
// what is left of the pumpkin field across from the stand: worked soil in
// rows, withered vines, shocks of corn, the scarecrow in the middle
function orto(d0,d1,l0,l1){
  const s=sign(l0),T=sty(C.GRAVEL,[.34,.225,.145],{paint:1}),nd=round((d1-d0)/2.6),nl=round(abs(l1-l0)/2.7),g=new Map(),V=(i,j)=>{const m=i*99+j;if(!g.has(m)){const p=roadPoint(d0+(d1-d0)*i/nd,l0+(l1-l0)*j/nl,0),y=k.groundAt(p.x,p.z);g.set(m,y==null?null:[p.x,y+.035,p.z])}return g.get(m)}
  const orlo=(i,j)=>min(i*(d1-d0)/nd,(nd-i)*(d1-d0)/nd,j*abs(l1-l0)/nl,(nl-j)*abs(l1-l0)/nl)
  const m=posto((d0+d1)/2,(l0+l1)/2);if(!m||bordo(m.x,m.z)<8)return
  for(let i=0;i<nd;i++)for(let j=0;j<nl;j++){const c=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],v=c.map(c=>V(...c));if(v.some(c=>!c))continue;cella(v[0][0],v[0][2]).face(v,c.flatMap(c=>[orlo(...c),0]),T,[0,1,0],0,200)}
  {const c=[[0,0],[nd,0],[nd,nl],[0,nl]].map(c=>V(...c));if(c.every(Boolean))posa(c.map(c=>[c[0],c[2]]));messi.push(['orto',m.x,m.z,9])}
  for(let l=l0+s*1.1,r=0;s*l<s*l1-.7;l+=s*1.75,r++)for(let d=d0+.9+.7*(r%2);d<d1-.7;d+=1.25){
    const e=d*3.1+l;if(hsh(e,1)<.3)continue
    const p=roadPoint(d+.5*(hsh(e,2)-.5),l+.5*(hsh(e,3)-.5),0),y=k.groundAt(p.x,p.z);if(y==null)continue
    const M=cella(p.x,p.z);zucca(M,p.x,y+.02,p.z,.13+.13*hsh(e,4),{povera:1,seed:e,rare:.06})
    const X=vicino(p.x,p.z,abs(l)-3);if(hsh(e,5)<.55)for(let i=0;i<3;i++){const a=hsh(e+i,6)*TAU,b=[p.x+cos(a)*.42,y+.09,p.z+sin(a)*.42];X.siepi?.rametto(b,[cos(a),.1,sin(a)],[.1,.98,.1],.42,.24,BROAD[i%3],[[.13,.12,.045],[.2,.15,.06],[.09,.11,.035]][i],.8,e+i)}
  }
  const z=posto((d0+d1)/2-1.2,l0+s*5);if(z)spaventapasseri(z.X,z.F,0,0,z.y,d0)
  for(const [d,l] of [[d0+.4,l0-s*.2],[d1-.4,l0-s*.2],[d0+(d1-d0)*.5,l1-s*.4]]){const q=posto(d,l);if(q&&bordo(q.x,q.z)>2)mais(q.X,q.x,q.y,q.z,{h:2.2})}
  const b=posto(d0+3.4,l0-s*.9);if(b&&bordo(b.x,b.z)>2.4){balla(b.M,b.F,0,0,b.y,3,.1);balla(b.M,b.F,1.1,.1,b.y,4,-.2);balla(b.M,b.F,.5,.02,b.y+.36,5,.05);for(let i=0;i<4;i++){const p=terra(b.F,-.9+.75*i,.62,0);zucca(b.M,p[0],p[1]-.02,p[2],.17+.06*hsh(i,3))}}
}

const FA={panca,sedie,fuoco,dondolo,legna,cumulo,aiuola,arco,nido,balla:rotolo,festa}
// kit_: the building kit; cella(x,z) the detail mesh, vicino(x,z,dist) the near one
export function giardini(kit_,cella_,vicino_){
  messi.length=0;const lista=PRATI[real?.id];if(!lista)return
  k=kit_;cella=cella_;vicino=vicino_
  for(const [tipo,...a] of lista){
    if(tipo==='andana')andana(...a)
    else if(tipo==='orto')orto(...a)
    else if(tipo==='sentiero')sentiero(...a)
    else if(FA[tipo]){const [d,l,...r]=a,gira=/panca|sedie|dondolo|legna|aiuola|arco|balla|festa/.test(tipo),q=posto(d,l,gira?(tipo==='aiuola'?r.splice(2,1)[0]:r.shift())||0:0);if(q)FA[tipo](q,...r)}
    else{// a line of 12 m lengths: every kind of post and plant divides it evenly
      const [d0,l0,d1,l1,seme]=a,P=t=>roadPoint(d0+(d1-d0)*t,l0+(l1-l0)*t,0),e={x:0,z:0},passo=tipo==='rail'?3:tipo==='picket'?2.4:1.5;{const p=P(0);e.x=p.x;e.z=p.z}
      const n=200;let p={...e}
      for(let i=1;i<=n;i++){const q=P(i/n),l=hypot(q.x-p.x,q.z-p.z);if(l<12&&i<n)continue
        const m=i<n?12:floor(l/passo+.02)*passo;if(m<6.5)break
        const o={x:p.x+(q.x-p.x)*m/l,z:p.z+(q.z-p.z)*m/l},c={x:(p.x+o.x)/2,z:(p.z+o.z)/2};if([p,c,o].some(v=>bagnato(v.x,v.z))){p=o;continue}recinto(k,vicino(c.x,c.z,abs(l0+l1)/2-3),cella(c.x,c.z),p,o,tipo==='siepe'?'hedge':tipo,seme);messi.push([tipo,c.x,c.z,m/2]);p=o}
    }
  }
  // corn stalks tied to a few of the mailbox posts, pumpkins at their feet
  for(const b of buche){if(hsh(b,31)>.42)continue
    const s=sign(b),d=abs(b),q=posto(d+.42,s*accosto(d,s,.62));if(!q||bordo(q.x,q.z)<1.35||k.paved(q.x,q.z,.55)||suVia(q.x,q.z,.4))continue
    mais(q.X,q.x,q.y,q.z,{h:1.5,n:11,r:.75});for(let i=0;i<2;i++){const p=terra(q.F,.36+.32*i,.02-.2*i,0);if(bordo(p[0],p[2])>1.25&&!k.paved(p[0],p[2],.4))zucca(q.M,p[0],p[1]-.02,p[2],.19-.05*i)}}
}
