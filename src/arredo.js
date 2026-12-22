// Real routes: street furniture. Wooden utility poles with crossarms,
// insulators, transformers, sagging conductors, cable and service drops;
// village lamps with their October banners; hydrants, STOP signs and stop
// bars where side roads join, trail-head kiosks with register boxes, the
// State's blue and yellow historic markers, brown and yellow Forest Preserve
// boards, the West Point gate.
import * as T from 'three'
import {real,roadPoint,heading,curve,terrainHeight,towns,bridges,ranges,apron,PAVE,RAIL,LENGTH,mix,smooth,clamp} from './route.js'
import {railKind} from './rails.js'
import {signAt,suVia} from './sign-sites.js'
import {posato} from './lastrico.js'
import {dentro as murato} from './real-fianchi.js'
import {rientro} from './piazzali.js'
import {frame,box,beam,groundAt,nearestD,sulViale} from './real-buildings.js'
import {barre,presso} from './real-viali.js'
import {L,C} from './real-casa.js'
import {common} from './light.js'
import {ventoGLSL} from './vento.js'
import {culvertSites,bocca} from './road.js'
import {lampioni,pali,tipoRail,corsa,muro,marciapiedi} from './luoghi-dati.js'
import {cordoli} from './cordoli.js'
import {ingombro,buche} from './real-yard.js'
import {aiuole,coperto,at,sty,tr,iron,steel,glow,tube,tornio,foglio,ritaglio,riga,usura,hash,tavolo,granturco,zucca,SERIF,SANS} from './real-luoghi.js'
import {footAt} from './parete.js'
import {cartelli,comune,civico,oscura,nascosto,recintato,ruba,cupola,cresta,nomeVia,lama,fermo,tergo,legno,fuso,stendardo,mappa,registro} from './cartelli-ny.js'

const TAU=Math.PI*2,WHITE=[.76,.75,.71]
export function* arredo(Q){ // (in pieces: primo.js)
  Q.wires=[];Q.registro=[];Q.cavi=[]
  for(const f of [linea,lampade,incroci,cassette,tigri,luoghiAperti]){f(Q);yield}
  if(real.id==='ny218')leeGate(Q)
  tombini(Q);yield;funi(Q);yield;yield* cordoli(Q);if(Q.cavi.length)Q.wires.push(...fili(Q,Q.cavi))
}

// ---- the pole line, where luoghi-dati.js has set the poles
function linea(Q){
  // road signs in the blacktop of a forecourt stand in a hole of their own too
  for(let d=0;d<=real.length;d+=2){const s=signAt(d);if(!s)continue;const p=roadPoint(d,s.x,0);if(posato(p.x,p.z,-.2,1))pozzetto(Q.cell(p.x,p.z).G,p.x,p.z,hash(d,5),.34)}
  const W=Q.cavi,wood=[.62,.56,.5]
  for(const {line,ph} of pali()){
    tratta(Q,line,ph,W,wood)
  }
}
// A pole that a forecourt was laid round: the blacktop is cut back, and
// gravel fills the hole. (Only in real pavement, and flush with it: a flower
// bed nearby counted as one, and the disc hung over the lawn.)
function pozzetto(G,x,z,h,R=.62){
  const p=[];for(let i=0;i<9;i++){const a=i*Math.PI*2/9,r=R*(.82+.36*hash(h*97+i,3)),X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r,y=groundAt(X,Z);if(y==null)return;p.push([X,y+(posato(X,Z,0,1)?.112:.03),Z])}
  const y=p.reduce((s,q)=>s+q[1],0)/9+.01,S=sty(C.GRAVEL,[.3,.268,.222]);aiuole.push([x,z,R])
  for(let i=0;i<9;i++){const a=p[i],b=p[(i+1)%9];G.face([[x,y,z],a,b],[0,0,a[0]-x,a[2]-z,b[0]-x,b[2]-z],S,[0,1,0])}
}
function tratta(Q,line,ph,W,wood){
  const n=line.length;if(n<2)return
  // A telephone cable that would hang lower than 5.2 m over the pavement (a long span, the inside of a bend) is
  // fixed higher on both its poles, as a line crew does it, and still a metre below the power wires.
  line.forEach((p,i)=>{
    p.su=0;const q=line[i-1],l=q?Math.hypot(p.x-q.x,p.z-q.z):999;if(l>120)return
    const y=o=>Math.max(o.y,o.r-.1)+5.8,drop=.78*Math.min(1.6,(l/45)**2);let manca=0
    for(let k=1;k<20;k++){const t=k/20,e=nearestD(q.x+(p.x-q.x)*t,q.z+(p.z-q.z)*t);if(e.dist<PAVE+.6)manca=Math.max(manca,5.2-(y(q)+(y(p)-y(q))*t-4*drop*t*(1-t)-roadPoint(e.d,0,0).y))}
    if(manca)for(const o of [q,p])o.su=Math.max(o.su,Math.min(manca,Math.max(0,o.y+o.h-3.55-y(o))))
  })
  line.forEach((p,i)=>{
    const a=line[Math.max(0,i-1)],b=line[Math.min(n-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,m=Math.hypot(dx,dz)||1,H=k=>hash(p.d*.37+k*1.7,k),town=!!ranges(p.d,towns,30)
    // t along the line, n across it, toward the road
    const tx=dx/m,tz=dz/m,s=p.l>0?1:-1,F=frame(p.x,p.z,tx,tz,tz*s*(1),-tx*s);p.F=F;p.town=town
    const c=Q.cell(p.x,p.z),X=Q.near(p.x,p.z),y=p.y,t=y+p.h,lean=.012*(H(1)-.5),M=c.D,P=sty(L.BARN,wood.map(v=>v*(.8+.4*H(2))),{g:y,e:t,seed:H(3)*255|0}),top=[p.x+lean*p.h,t,p.z+lean*p.h*.6]
    p.t=t;if(posato(p.x,p.z,-.1,1)&&!marciapiedi.some(w=>w[1]===s&&w[0]<=p.d+.6&&w[0]+w[4]>=p.d-.6))pozzetto(c.G,p.x,p.z,H(9))
    tube(M,[p.x,y-.4,p.z],top,.165,.105,9,P);tornio(M,top[0],top[2],[[.105,t],[.09,t+.03],[0,t+.05]],8,P)
    tube(c.F,[p.x,y-.4,p.z],top,.17,.12,4,P)
    // hardware: pole top pin, crossarm on V braces, porcelain
    const arm=t-.42,I=(o,h)=>{const q=at(F,0,o,0);tornio(X,q[0],q[2],[[.02,h],[.07,h+.14],[.052,h+.24],[0,h+.29]],5,tr(H(4)<.6?[.2,.11,.07]:[.4,.42,.43]))}
    p.pr=ph===3?[[-1.08,arm+.33],[0,t+.32],[1.08,arm+.33]]:[[0,t+.32]]
    I(0,t+.03)
    if(ph===3){box(M,F,-.06,.05,-1.22,1.22,arm-.06,arm+.06,sty(L.BARN,[.7,.62,.54],{seed:7}),'fblrtd');box(c.F,F,-.06,.06,-1.22,1.22,arm-.06,arm+.06,P,'lrtd')
      for(const e of [-1,1]){beam(M,at(F,.08,e*.62,arm-.05),at(F,.08,e*.1,arm-.68),.035,steel,.012);I(e*1.08,arm+.05)}}
    p.nu=[[.16,t-1.75]];box(X,F,-.05,.05,.1,.2,t-1.8,t-1.7,tr([.4,.42,.43]),'fblrtd')
    const can=town?i%3===1:i%6===2
    if(can){const o=.46,q=at(F,.0,o,0);tornio(M,q[0],q[2],[[0,t-3],[.2,t-3],[.225,t-2.96],[.225,t-2.12],[.24,t-2.1],[.2,t-2.04],[0,t-2.02]],12,tr([.36,.38,.385]));tornio(c.F,q[0],q[2],[[.225,t-3],[.225,t-2.05],[0,t-2.05]],5,tr([.36,.38,.385]))
      box(X,F,-.05,.05,.1,.26,t-2.35,t-2.2,steel,'fblrtd');box(X,F,-.05,.05,.1,.26,t-2.9,t-2.75,steel,'fblrtd')
      for(const e of [-.09,.09]){const r=at(F,e,o,0);tornio(X,r[0],r[2],[[.03,t-2.03],[.05,t-1.98],[.03,t-1.93],[.05,t-1.88],[.015,t-1.8]],7,tr([.2,.11,.07]))}
      const f=at(F,-.3,.3,0);tube(X,[f[0],arm-.28,f[2]],[f[0],arm-.02,f[2]],.03,.03,6,tr([.35,.33,.3]));beam(X,at(F,0,.1,t-1.05),at(F,.25,o,t-1.05),.05,steel)}
    // cable and telephone: strand, a splice case now and then
    const yc=Math.max(y,p.r-.1)+p.su;p.yc=yc
    p.co=[[.17,yc+6.25],[.17,yc+5.8]];for(const [o,h] of p.co)box(X,F,-.04,.04,.12,o+.03,h-.05,h+.06,steel,'fblrtd')
    if(H(7)<.3){const a_=at(F,.6,.17,0),b_=at(F,1.15,.17,0);tube(X,[a_[0],yc+5.72,a_[2]],[b_[0],yc+5.7,b_[2]],.075,.075,8,tr([.03,.03,.03]))}
    box(X,F,-.05,.05,.15,.16,y+1.75,y+1.9,tr([.6,.6,.57]),'f');for(let q=0;q<3;q++)box(X,F,-.012,.012,.13,.17,y+2.2+q*.02,y+2.21+q*.02,steel,'f')
    // cobra-head street light toward the road in the villages
    if(town&&i%2===0){const r=2.3,a0=at(F,0,.1,y+7.7),a1=at(F,0,r*.55,y+8.35),a2=at(F,0,r,y+8.45);beam(M,a0,a1,.055,steel);beam(M,a1,a2,.055,steel);const G=F;box(M,G,-.13,.13,r-.05,r+.62,y+8.38,y+8.53,tr([.42,.43,.44]),'fblrt');box(M,G,-.1,.1,r+.1,r+.52,y+8.355,y+8.38,glow,'fblrd');const e=at(F,0,r+.3,0);Q.luci.push({x:e[0],y:y+8.35,z:e[2],k:'stradale'})
      // a small flag on a staff, as Main Streets have them
      if(H(8)<.55){const u0=at(F,.02,.16,y+4.6),u1=at(F,.02,1.25,y+5.55);tube(X,u0,u1,.014,.012,5,tr([.55,.45,.3]));bandierina(X,u0,u1,H(9))}}
    // down guys at the ends of a run and on the outside of sharp corners
    const prev=line[i-1],nx=line[i+1];let pull=null
    if(!prev||!nx)pull=!prev?[-tx,-tz]:[tx,tz]
    else{const ax=prev.x-p.x,az=prev.z-p.z,bx=nx.x-p.x,bz=nx.z-p.z,la=Math.hypot(ax,az),lb=Math.hypot(bx,bz),gx=ax/la+bx/lb,gz=az/la+bz/lb,g=Math.hypot(gx,gz);if(g>.42)pull=[-gx/g,-gz/g]}
    // (in a village the anchor sits behind the walk, not in it)
    if(pull){const via=town?1.5:0,gx=p.x+pull[0]*4.4-F.nx*via,gz=p.z+pull[1]*4.4-F.nz*via,q=roadPoint(p.d,0,0);const gy=groundAt(gx,gz);if(gy!=null&&Math.hypot(gx-q.x,gz-q.z)>PAVE+1){const A=[p.x,t-1.9,p.z],B=[gx,gy,gz];W.push([A,B,.013,0]);const k=v=>A.map((a,j)=>a+(B[j]-a)*v);tube(X,k(.76),k(1.012),.035,.035,6,tr([.68,.5,.03]))}}
    // service drops: to a mast on the nearest wall of the houses in reach
    if(town||i%2)scende(Q,p,W,X,H)
    if(i){const q=line[i-1],w=(a_,b_,da,sag)=>{for(let e=0;e<Math.min(a_.length,b_.length);e++)W.push([punto(q,a_[e]),punto(p,b_[e]),da,sag])};if(Math.hypot(q.x-p.x,q.z-p.z)<120){w(q.pr,p.pr,.012,.5);w(q.nu,p.nu,.02,.62);w([[.2,q.t-2.05]],[[.2,p.t-2.05]],.026,.72);w([q.co[0]],[p.co[0]],.032,.62);w([q.co[1]],[p.co[1]],.045,.78)}}
  })
}
const punto=(p,[o,y])=>at(p.F,0,o,y)
const serviti=new Set()
// The wall as it was built on the line through a point along n at height y:
// metres outward from the point, null where there is none.
function tocca(Q,x,z,nx,nz,y){
  if(!Q.muri){Q.muri=[];Q.houses?.traverse?.(m=>{if(m.isMesh&&m.name==='detail'&&m.geometry.index){m.updateWorldMatrix(true,false);const g=m.geometry,e=m.matrixWorld.elements,s=g.boundingSphere??(g.computeBoundingSphere(),g.boundingSphere);Q.muri.push({p:g.attributes.position.array,I:g.index.array,x:e[12],y:e[13],z:e[14],cx:s.center.x+e[12],cz:s.center.z+e[14],r:s.radius})}})}
  if(!Q.muri.length)return 0
  let best=null
  for(const m of Q.muri){if(Math.hypot(m.cx-x,m.cz-z)>m.r+3)continue
    const {p,I}=m,X=x-m.x,Y=y-m.y,Z=z-m.z
    for(let i=0;i<I.length;i+=3){const a=I[i]*3,dx=p[a]-X,dz=p[a+2]-Z;if(dx>12||dx<-12||dz>12||dz<-12)continue
      let n=0,ax=0,az=0,bx=0,bz=0;for(let j=0;j<3;j++){const u=I[i+j]*3,v=I[i+(j+1)%3]*3,h=p[u+1],k=p[v+1];if(h>Y===k>Y)continue;const t=(Y-h)/(k-h),qx=p[u]+(p[v]-p[u])*t-X,qz=p[u+2]+(p[v+2]-p[u+2])*t-Z;if(n++){bx=qx;bz=qz}else{ax=qx;az=qz}}
      if(n!==2)continue
      const ex=bx-ax,ez=bz-az,det=nx*ez-nz*ex;if(ex*ex+ez*ez<.09||Math.abs(det)<.2*Math.hypot(ex,ez))continue
      const s=(nz*ax-nx*az)/det,t=(ax*ez-az*ex)/det;if(s>=0&&s<=1&&t>-3&&t<1.6&&(best==null||t>best))best=t}}
  return best
}
// near the corners of the four walls of a house in the register (real-buildings.js)
function quadro(Q,f){
  const x=f.p.reduce((s,q)=>s+q[0],0)/f.p.length,z=f.p.reduce((s,q)=>s+q[1],0)/f.p.length,e=c=>Math.hypot(c.x-x,c.z-z);let b=null
  for(const c of Q.catasto)if(c.d===f.d&&e(c)<9&&(!b||e(c)<e(b)))b=c
  if(!b||!(b.w>2&&b.dep>2))return null
  const o=[];for(const [nx,nz,h,w] of [[b.nx,b.nz,b.dep/2,b.w/2],[-b.nx,-b.nz,b.dep/2,b.w/2],[b.nz,-b.nx,b.w/2,b.dep/2],[-b.nz,b.nx,b.w/2,b.dep/2]])for(const s of [-1,1])o.push({x:b.x+nx*h-nz*w*.8*s,z:b.z+nz*h+nx*w*.8*s,l:2*w,tx:-nz,tz:nx,nx,nz})
  return o
}
function scende(Q,p,W,X,H){
  let n=0
  for(const f of real.footprints||[]){
    if(serviti.has(f)||n>1||/shed|hut|roof|garage|carport|ruins|veranda|pavilion/.test(f.kind||''))continue
    const a=f.p[0];if(Math.abs(a[0]-p.x)>60||Math.abs(a[1]-p.z)>60)continue
    // a built house names its own spots, clear of its windows (real-dimora.js, muri)
    let b=null;if(f.prese)for(const q of f.prese){const e=Math.hypot(q.x-p.x,q.z-p.z);if(!b||e<b.e)b={...q,e}}
    // a plain one is built square, whatever its outline: the walls as they stand
    else if(quadro(Q,f))for(const q of quadro(Q,f)){const e=Math.hypot(q.x-p.x,q.z-p.z);if(!b||e<b.e)b={...q,e}}
    else for(let i=0;i<f.p.length;i++){const u=f.p[i],v=f.p[(i+1)%f.p.length],l=Math.hypot(v[0]-u[0],v[1]-u[1]);if(l<2.5)continue;for(const t of [.12,.88]){const x=u[0]+(v[0]-u[0])*t,z=u[1]+(v[1]-u[1])*t,e=Math.hypot(x-p.x,z-p.z);if(!b||e<b.e)b={e,x,z,l,tx:(v[0]-u[0])/l,tz:(v[1]-u[1])/l}}}
    if(!b||b.e>34||b.e<7)continue
    if(b.nx==null){const cx=f.p.reduce((s,q)=>s+q[0],0)/f.p.length,cz=f.p.reduce((s,q)=>s+q[1],0)/f.p.length,k=(b.x-cx)*b.tz-(b.z-cz)*b.tx<0?-1:1;b.nx=b.tz*k;b.nz=-b.tx*k}
    if(!f.prese){const t=tocca(Q,b.x,b.z,b.nx,b.nz,(f.g1??0)+2.2);if(t==null)continue;b.x+=b.nx*t;b.z+=b.nz*t}
    // the mast stands just off the wall, its weatherhead turned to the pole
    const {nx,nz}=b
    const x=b.x+nx*.09,z=b.z+nz*.09,g1=b.y??f.g1??0,y0=g1+1.1
    // a drop over the road needs a tall mast: 5.2 m clear, or none at all
    const e=nearestD(b.x,b.z),c0=roadPoint(e.d,0,0),c1=roadPoint(e.d,1,0),over=((b.x-c0.x)*(c1.x-c0.x)+(b.z-c0.z)*(c1.z-c0.z)>0)!==(p.l>0),alto=g1+(b.top!=null?clamp(b.top+.75-g1,4.1,5.5):5.5),y1=over?Math.max(g1+5.5,c0.y+6.1):alto
    if(y1-g1>7.2)continue
    // the meter sits on the wall, its glass to the yard; straps hold the mast, and below the pipe goes into the ground
    const G=tr([.36,.37,.365]),w=frame(x,z,b.tx,b.tz,nx,nz),giu=(groundAt(x,z)??g1)-.12,v=(k,r,o)=>at(w,Math.cos(k*TAU/6)*r,o,y0-.16+Math.sin(k*TAU/6)*r)
    tube(X,[x,y0,z],[x,y1,z],.03,.03,6,G);tornio(X,x,z,[[.035,y1],[.07,y1+.03],[.06,y1+.12],[0,y1+.15]],7,G);box(X,w,-.13,.13,-.09,.06,y0-.42,y0+.04,G,'flrtd')
    for(let k=0;k<6;k++)X.face([v(k,.085,.06),v(k+1,.085,.06),v(k+1,.075,.15),v(k,.075,.15)],[0,0,.1,0,.1,.1,0,.1],G,[b.tx*Math.cos((k+.5)*TAU/6),Math.sin((k+.5)*TAU/6),b.tz*Math.cos((k+.5)*TAU/6)])
    for(const k of [0,3])X.face([v(k,.075,.15),v(k+1,.075,.15),v(k+2,.075,.15),v(k+3,.075,.15)],[0,0,.1,0,.1,.1,0,.1],sty(C.DARK,[.1,.11,.12]),[nx,0,nz])
    for(const h of [y0+.75,b.top!=null?b.top-.5:y0+1.9])if(h<y1-.3)box(X,w,-.055,.055,-.09,.035,h-.02,h+.02,G,'flr')
    if(y0-.42-giu>.2)tube(X,[x,giu,z],[x,y0-.42,z],.02,.02,5,G)
    W.push([at(p.F,0,.2,p.t-2.05),[x,y1-.1,z],.02,over?.2:.45]);if(H(20+n)<.8)W.push([at(p.F,0,.17,p.yc+6.2),[x,y1-(over?.35:.7),z],.011,over?.2:.4])
    serviti.add(f);n++
  }
}
function bandierina(X,a,b,h){const S=sty(C.FLAG,[1,1,1],{seed:h*7|0}),dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l,p=t=>a.map((v,i)=>v+(b[i]-v)*t),q0=p(.28),q1=p(.98)
  for(const s of [-1,1]){const o=s*.004;X.face([[q1[0]+nx*o,q1[1],q1[2]+nz*o],[q1[0]+nx*o,q1[1]-1.15,q1[2]+nz*o],[q0[0]+nx*o,q0[1]-.95,q0[2]+nz*o],[q0[0]+nx*o,q0[1],q0[2]+nz*o]],[0,.8,1.52,.8,1.52,0,0,0],S,[nx*s,0,nz*s])}}

// ---- conductors: ribbons turned to the eye in the vertex shader, never
// thinner than a pixel; what is thinner fades instead of breaking up
function fili(Q,W){
  const cells=new Map(),N=10
  for(const [a,b,dia,sag,zn] of W){
    const k=Math.floor(a[0]/240)+','+Math.floor(a[2]/240);if(!cells.has(k))cells.set(k,{pos:[],dir:[],dat:[],mid:[],idx:[]});const c=cells.get(k),l=Math.hypot(b[0]-a[0],b[2]-a[2]),drop=sag*Math.min(1.6,(l/45)**2),n=sag?N:1,ph=hash(a[0]*.1+b[2]*.07,5)*TAU
    const p=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*drop*t*(1-t),a[2]+(b[2]-a[2])*t],i0=c.pos.length/3
    for(let i=0;i<=n;i++){const t=i/n,q=p(t),u=p(Math.min(1,t+.02)),v=p(Math.max(0,t-.02)),d=[u[0]-v[0],u[1]-v[1],u[2]-v[2]],m=Math.hypot(...d)||1
      for(const s of [-1,1]){c.pos.push(...q);c.dir.push(d[0]/m,d[1]/m,d[2]/m);c.dat.push(s,dia,zn?-1:sag?4*t*(1-t)*drop:0,ph);c.mid.push((a[0]+b[0])/2,(a[2]+b[2])/2,drop)}
      if(i<n){const e=i0+2*i;c.idx.push(e,e+1,e+3,e,e+3,e+2)}}
  }
  const u=Q.u,px={value:.0005},mat=new T.ShaderMaterial({name:'Wires',transparent:true,side:T.DoubleSide,uniforms:{...u,wirePixel:px},
    vertexShader:/*glsl*/`attribute vec3 dir,mid;attribute vec4 dat;uniform float wirePixel,clock,snowCover;varying vec3 P;varying float A,S,Z,U;
${ventoGLSL}
void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;
  // a span hangs in the wind like a pendulum, all of it together (vento.js)
  if(dat.z>0.){vec2 n=normalize(vec2(dir.z,-dir.x)+1e-5);float w=ventoFilo(mid.xy,mid.z,n);p+=dat.z*vec3(n.x*sin(w),1.-cos(w),n.y*sin(w));}
  vec3 v=cameraPosition-p;float r=length(v),full=dat.y+.011*snowCover*step(-.5,dat.z),w=max(full,r*wirePixel*1.15);vec3 q=cross(dir,v/max(r,.01));q/=max(length(q),.05);
  U=q.y*dat.x;A=full/w;S=dat.x;Z=step(dat.z,-.5);P=p+q*dat.x*w*.5;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:common+/*glsl*/`varying vec3 P;varying float A,S,Z,U;
void main(){vec3 c=mix(vec3(.028,.027,.026),vec3(.2,.198,.19),Z)*(ambientLight(vec3(0.,1.,0.),P)*(.75+.5*S*S)+keyLight*.3);
  // a ridge of wet snow along the top
  // (what of it is seen from below is its shaded underside; in the wind stretches of it have fallen off)
  float cresta=smoothstep(-.1,.45,U)*smoothstep(.36,.46,texture2D(fields,vec2((P.x+P.z)*.043,P.y*.05+.3)).g);
  c=mix(c,vec3(.8,.84,.9)*(ambientLight(vec3(0.,1.,0.),P)*mix(.62,.95,smoothstep(0.,.8,U))+keyLight*.3*smoothstep(.1,.8,U)),snowCover*cresta);gl_FragColor=vec4(aerial(c,P),A*(1.-smoothstep(420.,560.,length(cameraPosition-P))));}`})
  const v=new T.Vector2()
  return [...cells].map(([k,c])=>{
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(c.pos,3));g.setAttribute('dir',new T.Float32BufferAttribute(c.dir,3));g.setAttribute('dat',new T.Float32BufferAttribute(c.dat,4));g.setAttribute('mid',new T.Float32BufferAttribute(c.mid,3));g.setIndex(c.idx);g.computeBoundingSphere();g.boundingSphere.radius+=1
    const m=new T.Mesh(g,mat);m.name='Wires • '+k;m.layers.set(7) // main camera only: no shadow, no mirror
    m.onBeforeRender=(r,s,cam)=>{const rt=r.getRenderTarget(),h=rt?rt.viewport.w:r.getDrawingBufferSize(v).y,w=2*Math.tan(cam.fov*Math.PI/360)/Math.max(1,h);if(Math.abs(w-px.value)>1e-7){px.value=w;mat.uniformsNeedUpdate=true}}
    // the shader has faded them out by 560 m: past that they are not drawn
    const l=new T.LOD(),q=g.boundingSphere;l.name='Wire cell • '+k;l.position.copy(q.center);m.position.copy(q.center).negate();l.addLevel(m,0);l.addLevel(new T.Object3D(),560+q.radius)
    return l})
}

// ---- village lamps: fluted iron, an acorn globe, a banner, corn shocks
function lampade(Q){
  const grn=tr([.022,.04,.03]),glb=sty(C.LAMP,[1,1,1])
  for(const [d,s,x,y,z] of lampioni){
    const c=Q.cell(x,z),X=Q.near(x,z),M=c.D,h=hash(d,s+3)
    tornio(M,x,z,[[.21,y],[.21,y+.07],[.17,y+.13],[.15,y+.42],[.1,y+.55],[.075,y+.62],[.06,y+2],[.052,y+3.35],[.085,y+3.4],[.05,y+3.48],[.11,y+3.6],[.13,y+3.68]],10,grn)
    tornio(M,x,z,[[.12,y+3.68],[.2,y+3.86],[.215,y+4.02],[.18,y+4.2],[.1,y+4.34]],10,glb);tornio(M,x,z,[[.115,y+4.32],[.09,y+4.4],[.03,y+4.46],[.03,y+4.52],[0,y+4.58]],8,grn)
    tube(c.F,[x,y,z],[x,y+3.7,z],.08,.06,4,grn);tornio(c.F,x,z,[[.12,y+3.68],[.21,y+4],[.05,y+4.45]],5,glb)
    Q.luci.push({x,y:y+4,z,k:'lampione'})
    const a=heading(d),R=frame(x,z,Math.cos(a)*s,Math.sin(a)*s,Math.sin(a),-Math.cos(a)),B=frame(x,z,Math.cos(a)*s,Math.sin(a)*s,-Math.sin(a),Math.cos(a)),n=comune?.find(v=>d<v[0])
    // (no banner in front of a shop's own sign)
    if(n&&h<.7&&!Q.messi.some(m=>m[2]&&Math.hypot(m[0]-x,m[1]-z)<10)){const r=Q.atlas.put('ban'+(h<.35)+n[1],.6,1.35,stendardo(n,h<.35),190)
      for(const e of [y+1.95,y+3.3])box(X,R,.05,.78,-.01,.01,e-.01,e+.01,grn,'fbtd');foglio(M,R,.12,.72,.004,y+1.95,y+3.3,r);foglio(M,B,.12,.72,.004,y+1.95,y+3.3,r)}
    if(h>.62){granturco(X,x,y,z,h);for(let i=0;i<2;i++){const q=at(R,.3-.7*i,.32*(i?-1:1),0);zucca(X,q[0],y,q[2],.15+.05*hash(d,i),hash(d,i+4))}}
  }
}

// ---- where side roads join: STOP sign, stop bar; hydrants in the villages
function incroci(Q){
  const r=Q.atlas.put('stop',.76,.76,fermo().draw,210),dietro=Q.atlas.put('tergo',.76,.76,tergo,150)
  const seen=[],usate=new Set();Q.fermate=[]
  const palo=(x,z,r)=>Q.pali.some(o=>Math.hypot(o[0]-x,o[1]-z)<r) // no plate in the shadow of a utility pole or a lamp
  // beside a stop bar: 5 to 7 feet from the edge of the street, level with it or a step behind; in a
  // village the corner may be all pavement, then the post stands in the walk
  const accanto=([x,z,rx,rz,ox,oz])=>{for(const lastra of [0,1])for(const [e,k] of [[1.5,.5],[1.9,.5],[1.2,.5],[1.5,1.2],[2.3,.5],[1.9,1.6],[1.3,2.2],[.8,.5],[2.6,1.4],[.8,1.6],[2.6,2.8],[1.5,0],[1.9,0],[2.4,0],[1.2,0],[3,0]]){const X=x+rx*(.3+e)+ox*k,Z=z+rz*(.3+e)+oz*k;if(!suVia(X,Z,lastra?.1:.6)&&!sulViale(X,Z,lastra?.3:.95)&&(lastra||!posato(X,Z,.1)&&!palo(X,Z,1.9))&&offRoute(X,Z)&&!stretto(X,Z)&&groundAt(X,Z)!=null)return [X,Z]}}
  for(const s of real.stubs||[]){
    if(!/primary|secondary|tertiary|residential|unclassified/.test(s.kind))continue
    for(const rev of [0,1]){
      const p=rev?[...s.pts].reverse():s.pts;if(p.length<4)continue
      const q=nearestD(p[0][0],p[0][2]);if(q.dist>PAVE+7||q.d<12||q.d>real.length-12||!p[1])continue
      // walk out along the side road to the edge of the main pavement
      const off=v=>nearestD(v[0],v[2]).dist;let i=0;while(i<p.length-2&&off(p[i])<PAVE+2.4)i++
      const a=p[i],b=p[Math.min(p.length-1,i+3)],m=Math.hypot(b[0]-a[0],b[2]-a[2]);if(m<1||off(a)>PAVE+9)continue
      const ox=(b[0]-a[0])/m,oz=(b[2]-a[2])/m,rx=oz,rz=-ox // out along the side road; the right hand of a driver coming in
      const lato=Math.sign(ox*Math.cos(heading(q.d))+oz*Math.sin(heading(q.d)))||1;if(seen.some(([d,l])=>l===lato&&Math.abs(d-q.d)<9))continue
      seen.push([q.d,lato])
      const via_=(X,Z)=>!suVia(X,Z,.1)&&!posato(X,Z,.1)&&!sulViale(X,Z,.95)&&!stretto(X,Z)&&!palo(X,Z,1.3)
      const riga_=barre.map(v=>[Math.hypot(v[0]-a[0]-rx*s.w/2,v[1]-a[2]-rz*s.w/2),v]).filter(v=>v[0]<7&&!usate.has(v[1])).sort((u,v)=>u[0]-v[0])[0]?.[1],accanto_=riga_&&accanto(riga_);if(accanto_)usate.add(riga_)
      // (a step aside or back where another lane, a drive or its flare takes the corner)
      const posto=([e,b])=>[a[0]+rx*(s.w/2+e)+ox*b,a[2]+rz*(s.w/2+e)+oz*b],k_=[[1,.6],[1.5,.6],[2.1,.6],[1,2.2],[1.5,2.2],[1,3.8],[1.5,3.8],[2.1,2.2],[1,5.4],[1,7],[2.8,.6],[.7,.6]].find(k=>via_(...posto(k)))??[1,.6],[x,z]=accanto_||posto(k_),y=groundAt(x,z);if(y==null)continue
      const c=Q.cell(x,z),X=Q.near(x,z),F=frame(x,z,rx,rz,ox,oz),k=.38,y0=y+2.1
      if(offRoute(x,z)){Q.fermate.push([x,z]);ottagono(c.D,F,y0+k,k,r,dietro);box(c.D,F,-.03,.03,-.035,-.005,y-.3,y0+2*k+.06,tr([.13,.17,.14]),'fblrt')
        const nome=nomeVia(q.d,lato)
        if(nome){const L=lama(nome),r=Q.atlas.put('via'+nome,L.w,L.h,L.draw,300),grigio=tr([.2,.205,.21])
          // on the STOP sign if the road sees it there; else it goes along the kerb, on a post of its own, until no house stands before it
          let at_=letta(x,z,ox,oz,L.w,q.d)?[x,y0+2*k+.07,z]:null
          for(let i=0;!at_&&i<9;i++)for(const e of [1,-1])for(const o of [1,1.7,2.5]){
            const d=q.d+e*(s.w/2+1.2+1.5*i),p=roadPoint(d,lato*(PAVE+o),0),g=groundAt(p.x,p.z);if(at_||g==null||Math.abs(g-p.y)>1.2||d<12||d>real.length-12||suVia(p.x,p.z,.15)||sulViale(p.x,p.z,.6)||!Q.free(p.x,p.z,.35)||ingombro(p.x,p.z,.6)||railKind(d,lato)||[-2,0,2].some(t=>signAt(2*Math.round(d/2)+t)?.side===lato)||!letta(p.x,p.z,ox,oz,L.w,q.d))continue
            at_=[p.x,g+2.45,p.z];box(Q.cell(p.x,p.z).D,frame(p.x,p.z,ox,oz,rx,rz),-.03,.03,-.03,.03,g-.35,g+2.47,grigio,'fblrt');Q.messi.push([p.x,p.z])}
          if(at_){const [u,yb,v]=at_,D=Q.cell(u,v).D;for(const n of [1,-1])foglio(D,frame(u,v,ox,oz,rx*n,rz*n),-L.w/2,L.w/2,.004,yb,yb+L.h,r);box(Q.near(u,v),frame(u,v,ox,oz,rx,rz),-.03,.03,-.014,.014,yb-.05,yb+.02,grigio,'fblrt')}}}
      // (the bar across the incoming lane: real-viali.js, barra)
    }
  }
  // two streets in one mouth, a street at the very start of the road: no bar without its sign
  for(const v of barre){if(usate.has(v))continue;const q=accanto(v);if(!q||Q.fermate.some(f=>Math.hypot(f[0]-q[0],f[1]-q[1])<3))continue
    const [x,z]=q,y=groundAt(x,z),c=Q.cell(x,z),k=.38;usate.add(v);Q.fermate.push([x,z]);ottagono(c.D,frame(x,z,v[2],v[3],v[4],v[5]),y+2.1+k,k,r,dietro);box(c.D,frame(x,z,v[2],v[3],v[4],v[5]),-.03,.03,-.035,-.005,y-.3,y+2.16+2*k,tr([.13,.17,.14]),'fblrt')}
  let last=-1e9
  for(const [a,b] of towns)for(let d=a+30;d<b;d+=6){
    if(d-last<130)continue
    const s=hash(d,2)<.5?-1:1,l=s*(PAVE+1.15+(rientro(d,s)?.42:0)),p=roadPoint(d,l,0);if(!Q.free(p.x,p.z,.6)||suVia(p.x,p.z)||posato(p.x,p.z)||apron(d,s)>.1||ingombro(p.x,p.z,1.4)||signAt(2*Math.round(d/2)))continue
    const y=groundAt(p.x,p.z);if(y==null)continue;last=d
    idrante(Q.near(p.x,p.z),p.x,y,p.z,heading(d)+(s>0?Math.PI:0),hash(d,5)<.55?[.4,.035,.025]:[.62,.42,.03])
  }
  // slim steel delineators on the outside of sharper bends, clear of rails
  for(let d=60;d<real.length-60;d+=22){
    const k=curve(d);if(Math.abs(k)<.0052||ranges(d,towns,20)||ranges(d,bridges,14))continue
    const s=k>0?-1:1;if(railKind(d,s)||apron(d,s)>.1||[-2,0,2].some(t=>signAt(2*Math.round(d/2)+t)?.side===s))continue
    const l=s*(PAVE+.95),p=roadPoint(d,l,0),y=terrainHeight(d,l),X=Q.near(p.x,p.z),a=heading(d);if(!Q.free(p.x,p.z,.3)||suVia(p.x,p.z)||posato(p.x,p.z))continue
    const F=frame(p.x,p.z,Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a));box(X,F,-.028,.028,-.012,.012,y-.2,y+1.22,tr([.2,.21,.2]),'fblrt');box(X,F,-.04,.04,.012,.02,y+1.06,y+1.2,tr(s>0?[.85,.83,.75]:[.8,.45,.04]),'fblrtd');box(X,F,-.04,.04,-.02,-.012,y+1.06,y+1.2,tr([.8,.45,.04]),'fblrtd')
  }
}
const offRoute=(x,z)=>{const q=presso(x,z);return q.dist>PAVE+1.3+apron(q.d,Math.sign(q.l))} // (the road is wider where a lot or a street joins it)
// a wall less than two feet from the post: no room for the plate
const stretto=(x,z)=>[[0,0],[.6,0],[-.6,0],[0,.6],[0,-.6],[.42,.42],[-.42,.42],[.42,-.42],[-.42,-.42]].some(([u,v])=>murato(x+u,z+v))
// Can the name on a blade over x,z (w long, along ox,oz) be read from the road, whichever way one
// comes: from 12, 20 or 30 m before the corner a free line to its middle and to both its ends?
const letta=(x,z,ox,oz,w,d)=>[1,-1].every(v=>[12,20,30].some(k=>{const e=roadPoint(d-v*k,v*1.53,0);return [-.5,0,.5].every(t=>{const X=x+ox*w*t,Z=z+oz*w*t,l=Math.hypot(e.x-X,e.z-Z);for(let s=0;s<l;s+=.4)if(murato(X+(e.x-X)*s/l,Z+(e.z-Z)*s/l))return false;return true})}))
function ottagono(M,F,y,k,r,retro){
  const a=k*.4142,U=v=>(v/k+1)/2,R=F.tx*F.nz-F.tz*F.nx>0,uv=(r,v,u,h)=>[v?r[0]+(r[2]-r[0])*U(u):r[2]-(r[2]-r[0])*U(u),32*(r[1]+(r[3]-r[1])*U(h))],q=(n,o,r,l)=>M.face(n.map(([u,h])=>at(F,u,o,y+h)),n.flatMap(([u,h])=>uv(r,R===l>0,u,h)),S,[F.nx*l,0,F.nz*l],0,0)
  const three=[[[-k,-a],[k,-a],[k,a],[-k,a]],[[-k,a],[k,a],[a,k],[-a,k]],[[-a,-k],[a,-k],[k,-a],[-k,-a]]],S=sty(C.SIGN,[.5,.5,.5]);for(const t of three){q(t,0,r,1);q(t,-.004,retro,-1)}
}
function idrante(X,x,y,z,a,col){
  const S=tr(col),W=tr([.6,.6,.57]),F=frame(x,z,Math.cos(a),Math.sin(a));tornio(X,x,z,[[.17,y-.05],[.17,y+.05],[.115,y+.08],[.11,y+.52],[.15,y+.54],[.15,y+.58]],10,S);tornio(X,x,z,[[.15,y+.58],[.13,y+.67],[.07,y+.74],[.035,y+.76],[.035,y+.82],[0,y+.82]],10,W)
  for(const [u,o,r] of [[1,0,.055],[-1,0,.055],[0,1,.075]]){const p=at(F,u*.1,o*.1,y+.42),q=at(F,u*.21,o*.21,y+.42),e=at(F,u*.225,o*.225,y+.42);tube(X,p,q,r,r,8,S);tube(X,q,e,r*1.15,r*1.15,8,W);tube(X,e,at(F,u*.24,o*.24,y+.42),r*1.15,0,8,W)}
  tube(X,[x+.24,y-.1,z+.1],[x+.24,y+1.5,z+.1],.008,.008,4,tr([.5,.05,.03]))
}

// ---- rural mailboxes: the arched box on a post at the shoulder, door to
// the road, one for every house outside the villages
function cassette(Q){
  const used=[]
  for(const f of real.footprints||[]){
    if(f.luogo||/shed|hut|roof|garage|carport|ruins|veranda|pavilion|barn|industrial|school|church/.test(f.kind||''))continue
    let cx=0,cz=0,A=0;f.p.forEach((q,i)=>{const r=f.p[(i+1)%f.p.length];cx+=q[0]/f.p.length;cz+=q[1]/f.p.length;A+=q[0]*r[1]-r[0]*q[1]});if(Math.abs(A/2)<55)continue
    const e=nearestD(cx,cz);if(e.dist>80||e.dist<PAVE+5||e.d<20||e.d>real.length-20||ranges(e.d,towns))continue
    const c0=roadPoint(e.d,0,0),c1=roadPoint(e.d,1,0),s=(cx-c0.x)*(c1.x-c0.x)+(cz-c0.z)*(c1.z-c0.z)>0?1:-1
    if(buche.some(b=>b*s>0&&Math.abs(b*s-e.d)<16))continue // it has one at its drive
    for(const o of [7,11,-7,15,-12]){
      const d=e.d+o,l=s*(PAVE+1.12),p=roadPoint(d,l,0);if(used.some(u=>Math.abs(u-d)<9)||railKind(d,s)||apron(d,s)>.1||!Q.free(p.x,p.z,.4)||suVia(p.x,p.z)||posato(p.x,p.z)||[-2,0,2].some(t=>signAt(2*Math.round(d/2)+t)?.side===s))continue
      const y=groundAt(p.x,p.z);if(y==null||Math.abs(y-p.y)>.7)continue
      used.push(d);Q.bassi.push([p.x,p.z,.3]);const X=Q.near(p.x,p.z),a=heading(d),F=frame(p.x,p.z,Math.sin(a),-Math.cos(a),-s*Math.cos(a),-s*Math.sin(a)),h=hash(d,9),col=[[.03,.03,.032],[.5,.51,.5],[.62,.61,.57],[.05,.09,.16],[.05,.1,.06]][Math.floor(h*5)],S=tr(col),y0=Math.max(y,p.y-.1)+1.02,w=.095,z0=-.24,z1=.27,H=.12
      box(X,F,-.05,.05,-.05,.05,y-.3,y0-.02,sty(L.LUMBER,[.5,.42,.33],{seed:h*200|0}),'fblr');box(X,F,-.06,.06,-.22,.22,y0-.03,y0,sty(L.LUMBER,[.5,.42,.33]),'fblrtd')
      box(X,F,-w,w,z0,z1,y0,y0+H,S,'fblr')
      S.neve=y0+H+w*1.05;const v=(t,o)=>at(F,Math.cos(t)*w,o,y0+H+Math.sin(t)*w*1.05),n=7;for(let i=0;i<n;i++){const t0=Math.PI*i/n,t1=Math.PI*(i+1)/n,m=(t0+t1)/2;X.face([v(t0,z0),v(t0,z1),v(t1,z1),v(t1,z0)],[0,0,.5,0,.5,.04,0,.04],S,[F.tx*Math.cos(m),Math.sin(m),F.tz*Math.cos(m)]);for(const [o,g] of [[z0,-1],[z1,1]])X.face([at(F,0,o,y0+H),v(t0,o),v(t1,o)],[0,0,.1,0,.1,.1],S,[F.nx*g,0,F.nz*g])}
      box(X,F,w,w+.012,.02,.05,y0+.04,y0+(h<.25?.3:.1),tr([.45,.04,.03]),'fblrt');if(h>=.25)box(X,F,w,w+.012,-.12,.05,y0+.07,y0+.1,tr([.45,.04,.03]),'fblrt')
      const num=civico(d,s);if(num==null)break
      const r=Q.atlas.put('n'+num,.3,.09,(g,W,H_)=>{riga(g,String(num),SANS,W/2,H_/2,W*.95,H_*.95,h<.2||h>=.6?'#e9e6da':'#1b1b1b')},150)
      foglio(X,frame(...at(F,w+.013,0,0).filter((_,i)=>i!==1),F.nx,F.nz,F.tx,F.tz),-.2,.0,0,y0+.015,y0+.075,r,sty(C.SIGN,col))
      break
    }
  }
}
// yellow and black stripes that fall toward the lane
const strisce=(Q,right,w=.3,h=.9)=>Q.atlas.put('om3'+right+h,w,h,(g,W,H)=>{g.fillStyle='#e0aa1c';g.fillRect(0,0,W,H);g.fillStyle='#16140f';for(let i=-3;i<9;i++){const u=i*W*.6,k=right?1:-1,x0=right?0:W;g.beginPath();g.moveTo(x0,u+W);g.lineTo(x0+k*W,u);g.lineTo(x0+k*W,u+W*.3);g.lineTo(x0,u+W*1.3);g.closePath();g.fill()}usura(g,W,H,.7,5)},220)
// ---- laid stone headwalls round the culvert pipes (road.js draws the pipe):
// from the car a low capped wall at the edge of the shoulder
function tombini(Q){
  const st=real.id==='ny23a'?sty(L.BLUESTONE,[.19,.195,.2],{paint:1}):sty(L.FIELD,[.26,.255,.245],{paint:1}),cap=sty(L.CONCRETE,[.74,.77,.8],{k:.6}),buio=tr([.012,.012,.013]),ferro=tr([.1,.085,.075])
  for(const [d,size] of culvertSites())for(const s of [-1,1]){
    const g=l=>{const p=roadPoint(d,s*l,0);return groundAt(p.x,p.z)??p.y};if(muro(d,s))continue
    const R=size/2,b=bocca(d,s,size)
    if(!b){ // uphill: the brook runs into a drop inlet in the ditch, bars over a dark shaft
      const p=roadPoint(d,s*6.45,0),a=heading(d),F=frame(p.x,p.z,Math.sin(a),-Math.cos(a),s*Math.cos(a),s*Math.sin(a)),y=Math.max(g(5.9),g(6.45),g(7)),M=Q.cell(p.x,p.z).D
      if(suVia(p.x,p.z,.6)||posato(p.x,p.z,.6)||apron(d,s)>.1)continue // under a lane or a lot the pipe runs on
      box(M,F,-.62,.62,-.42,.42,y-.2,y+.035,buio,'t')
      box(M,F,-.8,.8,-.62,-.42,y-.5,y+.13,cap,'fblrt');for(const e of [-1,1])box(M,F,e*.71-.09,e*.71+.09,-.42,.42,y-.5,y+.13,cap,'fblrt');box(M,F,-.8,.8,.42,.6,y-.5,y+.05,cap,'fblrt')
      for(let i=0;i<9;i++)box(M,F,-.54+.135*i-.012,-.54+.135*i+.012,-.42,.42,y+.06,y+.1,ferro,'lrt');for(const o of [-.2,.2])box(M,F,-.62,.62,o-.012,o+.012,y+.05,y+.09,ferro,'fbt')
      continue}
    const {l,y,top}=b,p=roadPoint(d,s*(l-.05),0),a=heading(d),F=frame(p.x,p.z,Math.sin(a),-Math.cos(a),s*Math.cos(a),s*Math.sin(a)),w=R+.75+.5*hash(d,s+3),M=Q.cell(p.x,p.z).D
    if(!Q.free(p.x,p.z,.6))continue
    box(M,F,-w,w,-.2,.2,y-R-.5,top,{...st,g:y-R,e:top+.2},'fblr');box(M,F,-w-.07,w+.07,-.27,.27,top,top+.13,cap,'fblrtd')
  }
}
// ---- the old three-strand cable rail, and the striped faces on the ends of
// the W-beam. Which run is which: tipoRail() in luoghi-dati.js
function funi(Q){
  const ruggine=tr([.13,.085,.06]),zinco=tr([.4,.41,.41]),visti=new Set()
  for(const s of [-1,1])for(let d=0;d<real.length;d+=2){
    const t=tipoRail(d,s);if(t!=='w'&&t!=='fune')continue
    const c=corsa(d,s);if(visti.has(c))continue;visti.add(c)
    const [a,b]=c,V=(q,l,h)=>{const p=roadPoint(q,s*l,h);return [p.x,p.y,p.z]}
    if(t==='w'){ // the end that meets the traffic of its lane
      const e=s>0?a-.34:b+.34,h=heading(e),p=roadPoint(e,s*(RAIL+.12+1.4*apron(e,s)),0),F=frame(p.x,p.z,Math.cos(h),Math.sin(h),-s*Math.sin(h),s*Math.cos(h)),M=Q.cell(p.x,p.z).D
      if(e>4&&e<real.length-4){const y=groundAt(p.x,p.z)??p.y;foglio(M,F,-.17,.17,.02,p.y+.43,p.y+.83,strisce(Q,true,.34,.4));box(M,F,-.18,.18,-.16,.015,p.y+.42,p.y+.84,zinco,'fblrtd');box(M,F,-.07,.07,-.31,-.16,y-.5,p.y+.8,sty(L.LUMBER,[.42,.33,.24]),'fblrt')} // on a post of its own
      continue}
    const n=Math.max(2,Math.round((b-a-10)/4)),posti=[];for(let i=0;i<=n;i++)posti.push(a+5+(b-a-10)*i/n)
    posti.forEach((q,i)=>{const p=roadPoint(q,s*(RAIL+.02),0),h=heading(q),y=Math.min(p.y,groundAt(p.x,p.z)??p.y),F=frame(p.x,p.z,Math.sin(h),-Math.cos(h),-s*Math.cos(h),-s*Math.sin(h)),M=Q.cell(p.x,p.z).D,X=Q.near(p.x,p.z)
      for(const o of [-.038,.032])box(M,F,-.03,.03,o,o+.006,y-.4,p.y+.76,ruggine,'fblrt');box(M,F,-.003,.003,-.032,.032,y-.4,p.y+.76,ruggine,'lr')
      for(const z of [.52,.6,.69])box(X,F,-.012,.012,.038,.062,p.y+z-.02,p.y+z+.015,zinco,'fblrtd')
      if(i%5===2){const r=s>0?[.8,.78,.7]:[.8,.45,.04];box(M,F,-.004,.004,-.04,.04,p.y+.755,p.y+.855,tr(r),'fblrt')}
      if(i)for(const z of [.52,.6,.69])Q.cavi.push([V(posti[i-1],RAIL-.035,z),V(q,RAIL-.035,z),.021,0,1])})
    for(const [q,e] of [[posti[0],a],[posti[n],b]]){const p=roadPoint(e,s*(RAIL+.25),0),y=groundAt(p.x,p.z)??p.y,h=heading(e);for(const z of [.52,.6,.69])Q.cavi.push([V(q,RAIL-.035,z),[p.x,y+.12,p.z],.021,0,1]);box(Q.cell(p.x,p.z).D,frame(p.x,p.z,Math.sin(h),-Math.cos(h),-Math.cos(h),-Math.sin(h)),-.35,.35,-.3,.3,y-.4,y+.1,sty(L.CONCRETE,[.9,.88,.84]),'fblrt')}
  }
}
// ---- striped object markers (OM-3) at the corners of the bridges
function tigri(Q){
  for(const [a,b] of bridges)for(const s of [-1,1])for(const [d,to] of [[a-3,-1],[b+3,1]]){
    if(d<4||d>real.length-4||apron(d,s)>.1)continue
    const l=s*(RAIL+.5),p=roadPoint(d,l,0),y=groundAt(p.x,p.z);if(y==null||y<p.y-2.5)continue
    // seen by the driver who comes to it: the lane lies left of a marker on his right
    const h=heading(d),F=frame(p.x,p.z,Math.cos(h),Math.sin(h),to*Math.sin(h),-to*Math.cos(h)),right=s*(to<0?1:-1)>0,r=strisce(Q,right)
    const M=Q.cell(p.x,p.z).D;foglio(M,F,-.15,.15,.03,p.y+.75,p.y+1.65,r);box(M,F,-.15,.15,.022,.028,p.y+.75,p.y+1.65,tr([.2,.205,.21]),'blrtd');box(M,F,-.03,.03,-.02,.02,y-.3,p.y+1.6,tr([.12,.16,.13]),'fblrt')
  }
}

// ---- boards, markers, kiosks: what they say and where stands in cartelli-ny.js
// level, free ground at the shoulder near d: no cliff, no rail, no other sign
// (nor on a parking apron, where the cars would hide it, unless lot)
// and never in front of a rail; oltre: behind it, where the rail runs on and on
// Of all spots within 90 m the best: what stands before the board (nascosto, 0 to 1), or a shop's board behind
// it (ruba), weighs against the way from where it belongs, 25 m as much as a tenth of the board.
function posto(Q,d0,s,pad,from=-1e9,lot=false,oltre=false){
  let best=null
  for(let i=0;i<60;i++){const d=d0+(i%2?1:-1)*3*(i+1>>1),via=Math.abs(d-d0)*.004;if(best&&best.k<=via)break
    if(d<from||d<6||d>real.length-6||!!railKind(d,s)!==oltre||ranges(d,bridges,9)||!lot&&apron(d,s)>.1)continue
    // not in the rock either, where a wall stands beside the road
    const roccia=footAt(d,s);if(roccia&&PAVE+2.6+pad+.6>roccia)continue
    if([4,6].some(t=>signAt(2*Math.round(d/2)+t)?.side===s))continue
    for(const o of oltre?[RAIL-PAVE+1.6,RAIL-PAVE+1.3,RAIL-PAVE+2.3]:[2.6,1.8,3.7]){const l=s*(PAVE+o+apron(d,s)),p=roadPoint(d,l,0),y=groundAt(p.x,p.z)
      if(y==null||Math.abs(y-p.y)>=(oltre?2:.95)||Math.abs((groundAt(p.x+.9,p.z)??y)-(groundAt(p.x-.9,p.z)??y))>=(oltre?1.8:.8)||!Q.free(p.x,p.z,pad)||suVia(p.x,p.z,.6)||posato(p.x,p.z,.6)||Q.messi.some(m=>Math.hypot(m[0]-p.x,m[1]-p.z)<3)||oscura(d,l,pad,lot)||recintato(Q,d,l,2*pad)||[-1,0,1].some(t=>[-.5,.5].some(v=>{const q=roadPoint(d+v,l+(pad+.2)*t,0);return murato(q.x,q.z)})))continue
      const k=via+(lot?0:nascosto(Q,d,l,2*pad,1.7)+(ruba(Q,d,l,2*pad)?.4:0));if(!best||k<best.k-1e-6)best={k,d,l,p,y};if(best.k<=via)break}}
  if(!best)return null
  const {d,l,p,y}=best;Q.messi.push([p.x,p.z]);Q.registro.push([d0,d,l]);return {d,l,p,y}
}
function luoghiAperti(Q){
  for(const [k,d0,s,t,sub,altro] of cartelli){const gr=typeof altro==='number'?altro:k==='quota'?.72:1
    const pad=k==='dec'||k==='via'?1.4*Math.max(1,gr):.9,hit=k==='tavoli'?null:posto(Q,d0,s,pad);const hit2=hit||posto(Q,d0,s,pad,-1e9,true)||posto(Q,d0,s,pad,-1e9,false,true);if(!hit2)continue
    const {d,l,p,y}=hit2
    const a=heading(d),M=Q.cell(p.x,p.z).D,X=Q.near(p.x,p.z),A=frame(p.x,p.z,Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a)),B=frame(p.x,p.z,Math.cos(a),Math.sin(a),Math.sin(a),-Math.cos(a)),post=sty(L.LUMBER,[.3,.19,.1])
    if(k==='dec'||k==='via'||k==='quota'){
      // routed brown board, yellow letters, on two chamfered posts; A faces the driver coming
      const w=2.1*gr,h=.92*gr,y0=Math.max(y+.95,p.y+.75),r=Q.atlas.put('dec'+t+sub,w,h,legno(t,sub),200)
      for(const e of [-.82*gr,.82*gr]){box(M,A,e-.075,e+.075,-.115,.035,y-.4,y0+h+.16,{...post,neve:y0+h+.16},'fblrt')}
      box(M,A,-w/2-.03,w/2+.03,-.03,.05,y0-.03,y0+h+.03,{...sty(L.LUMBER,[.24,.14,.07]),neve:y0+h+.03},'fblrtd');foglio(M,A,-w/2,w/2,.054,y0,y0+h,r)
      if(k==='via'){const b=posto(Q,d0+7,s,1.5,d0+1,true);if(b&&b.d<d0+40){const e=heading(b.d);bacheca(Q,b.p.x,b.y,b.p.z,frame(b.p.x,b.p.z,-Math.sin(e),Math.cos(e),-Math.cos(e)*s,-Math.sin(e)*s),t)}}
    }else if(k==='blu'||k==='rosso'){
      // cast iron, blue field, raised yellow letters, a crest on top
      const w=1.07,h=.72,y0=Math.max(y+1.45,p.y+1.2),r=Q.atlas.put('blu'+t,w,h,fuso(t,sub,altro,k==='rosso'),260)
      tornio(M,p.x,p.z,[[.055,y-.3],[.055,y0-.02],[.075,y0-.02],[.075,y0]],9,k==='rosso'?tr([.2,.012,.014]):tr([.012,.045,.17]));box(M,A,-w/2-.015,w/2+.015,-.03,.03,y0,y0+h,tr([.6,.4,.05]),'lrtd');foglio(M,A,-w/2,w/2,.032,y0,y0+h,r);foglio(M,B,-w/2,w/2,.032,y0,y0+h,r)
      const rc=Q.atlas.put('cresta'+k,.6,.24,cresta(k==='rosso'),260);for(const G of [A,B])for(let i=0;i<10;i++)ritaglio(M,G,-.3,.3,.03,y0+h,y0+h+.24,rc,-.3+.06*i,-.24+.06*i,cupola)
    }else for(let i=0,k=0;i<3&&k<40;k++){ // on level ground, or none: over its two metres the lawn falls a hand at most
      const q=roadPoint(d-5+i*5+1.3*(k%5-2),l+s*(1.6+1.4*(i%2)+1.2*(k/5|0)),0),g=groundAt(q.x,q.z);if(g==null||!Q.free(q.x,q.z,1.2)||Math.abs(g-q.y)>1.6||[[1,.8],[1,-.8],[-1,.8],[-1,-.8]].some(([u,v])=>Math.abs((groundAt(q.x+u,q.z+v)??1e4)-g)>.08))continue
      k=0;i++;tavolo(Q.near(q.x,q.z),frame(q.x,q.z,Math.sin(a+.3*i),-Math.cos(a+.3*i)),0,0,g-.015,sty(L.LUMBER,[.42,.28,.17],{seed:i}))}
    void X
  }
}
// a trail-head kiosk: map board under a shake roof, the register on its post
function bacheca(Q,x,y,z,F,t){
  const M=Q.cell(x,z).D,X=Q.near(x,z),w=sty(L.LUMBER,[.27,.16,.085]),r=Q.atlas.put('mappa'+t,1.25,.95,mappa(t),200)
  for(const e of [-.75,.75])box(M,F,e-.07,e+.07,-.07,.07,y-.4,y+2.35,w,'fblr');box(M,F,-.68,.68,-.04,.04,y+.95,y+2.0,w,'fblrtd');foglio(M,F,-.625,.625,.045,y+1.0,y+1.95,r)
  for(const s of [-1,1])M.face([at(F,-1.05,s*.72,y+2.2),at(F,1.05,s*.72,y+2.2),at(F,1.05,0,y+2.72),at(F,-1.05,0,y+2.72)],[0,0,2.1,0,2.1,.9,0,.9],sty(L.SHAKE,[.8,.76,.7]),[F.nx*s*.6,1,F.nz*s*.6]);for(const s of [-1,1])M.face([at(F,-1.05,s*.72,y+2.17),at(F,1.05,s*.72,y+2.17),at(F,1.05,0,y+2.69),at(F,-1.05,0,y+2.69)],[0,0,2.1,0,2.1,.9,0,.9],w,[-F.nx*s*.6,-1,-F.nz*s*.6])
  for(const e of [-1.02,1.02])M.face([at(F,e,-.72,y+2.17),at(F,e,.72,y+2.17),at(F,e,0,y+2.7)],[0,0,1.4,0,.7,.5],w,[F.tx*e,0,F.tz*e])
  // the register: a sloped lid box at writing height
  box(X,F,1.75,1.87,-.06,.06,y-.3,y+1.05,w,'fblr');box(X,F,1.55,2.07,-.2,.2,y+1.05,y+1.25,sty(L.LUMBER,[.2,.12,.06]),'fblrd');X.face([at(F,1.51,.24,y+1.23),at(F,2.11,.24,y+1.23),at(F,2.11,-.24,y+1.42),at(F,1.51,-.24,y+1.42)],[0,0,.6,0,.6,.5,0,.5],sty(L.LUMBER,[.2,.12,.06]),[F.nx*.4,1,F.nz*.4])
  const g=Q.atlas.put('reg',.4,.12,registro,260);foglio(X,F,1.61,2.01,.203,y+1.09,y+1.21,g)
}
// ---- Lee Gate, West Point: stone piers, a guard booth, the name boards
function leeGate(Q){
  const c=roadPoint(6472,-29,0);let b=null
  for(const s of real.stubs||[])for(let i=1;i<s.pts.length;i++){const p=s.pts[i],e=Math.hypot(p[0]-c.x,p[2]-c.z),r=nearestD(p[0],p[2]).dist;if(r>PAVE+7&&(!b||e<b.e))b={e,s,i,r}}
  if(!b||b.e>60)return
  // n looks back up the lane to where it leaves the public road
  const P=b.s.pts,end=v=>nearestD(v[0],v[2]).dist,to=end(P[0])<end(P[P.length-1])?-1:1,p=P[b.i],q=P[Math.max(0,Math.min(P.length-1,b.i+to))];let ox=q[0]-p[0],oz=q[2]-p[2];const m=Math.hypot(ox,oz)||1;ox/=m;oz/=m
  const F=frame(p[0],p[2],oz,-ox,ox,oz),M=Q.cell(p[0],p[2]).D,X=Q.near(p[0],p[2]),Y=Q.cell(p[0],p[2]).F,w=b.s.w/2+1.1,st=sty(L.GRANITE,[.72,.73,.75]),cap=sty(L.GRANITE,[.3,.3,.3],{paint:1,k:.4}),g=u=>{const v=at(F,u,0,0);return groundAt(v[0],v[2])??p[1]}
  for(const s of [-1,1]){const u=s*(w+.6),y=g(u);for(const m of [M,Y])box(m,F,u-.6,u+.6,-.6,.6,y-.5,y+2.7,st,'fblr');box(M,F,u-.72,u+.72,-.72,.72,y+2.7,y+2.92,cap,'fblrtd');M.face([at(F,u-.6,.6,y+2.92),at(F,u+.6,.6,y+2.92),at(F,u,0,y+3.35)],[0,0,1,0,.5,1],cap,[F.nx,1,F.nz]);M.face([at(F,u-.6,-.6,y+2.92),at(F,u+.6,-.6,y+2.92),at(F,u,0,y+3.35)],[0,0,1,0,.5,1],cap,[-F.nx,1,-F.nz]);for(const e of [-1,1])M.face([at(F,u+e*.6,-.6,y+2.92),at(F,u+e*.6,.6,y+2.92),at(F,u,0,y+3.35)],[0,0,1,0,.5,1],cap,[F.tx*e,1,F.tz*e])
    // wing walls falling away from the piers
    for(let i=0;i<4;i++){const a=s*(w+1.2+i*1.6),e=s*(w+1.2+(i+1)*1.6),y1=g((a+e)/2);box(M,F,Math.min(a,e),Math.max(a,e),-.28,.28,y1-.6,y1+1.55-.16*i,st,'fblrt');box(M,F,Math.min(a,e),Math.max(a,e),-.34,.34,y1+1.55-.16*i,y1+1.68-.16*i,cap,'fblrtd')}
    box(X,F,u-.16,u+.16,-.16,.16,y+3.3,y+3.75,glow,'fblr');const v=at(F,u,0,0);Q.luci.push({x:v[0],y:y+3.5,z:v[2],k:'lampione'})}
  const mouth=nearestD(...(to<0?P[0]:P[P.length-1]).filter((_,i)=>i!==1)).d,r=Q.atlas.put('lee',2.7,.95,(h,W,H)=>{h.fillStyle='#101010';h.fillRect(0,0,W,H);h.strokeStyle='#c9a23a';h.lineWidth=H*.025;h.strokeRect(H*.05,H*.05,W-H*.1,H*.9);riga(h,'UNITED STATES MILITARY ACADEMY',SERIF,W/2,H*.28,W*.88,H*.17,'#d9b24a');riga(h,'WEST POINT',SERIF,W/2,H*.52,W*.8,H*.24,'#d9b24a');riga(h,'LEE GATE',SERIF,W/2,H*.79,W*.5,H*.16,'#d9b24a');usura(h,W,H,.5,2)})
  const u=w+3.6,y=g(u);foglio(M,F,u-1.35,u+1.35,.3,y+.4,y+1.35,r)
  // the same board on two stone posts where the lane turns off the road
  const t=posto(Q,mouth-14,-1,1.6);if(t){const a=heading(t.d),A=frame(t.p.x,t.p.z,Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a)),B=frame(t.p.x,t.p.z,Math.cos(a),Math.sin(a),Math.sin(a),-Math.cos(a)),M2=Q.cell(t.p.x,t.p.z).D
    for(const e of [-1.6,1.6]){box(M2,A,e-.24,e+.24,-.24,.24,t.y-.4,t.y+1.75,st,'fblr');box(M2,A,e-.3,e+.3,-.3,.3,t.y+1.75,t.y+1.88,cap,'fblrtd')}
    box(M2,A,-1.36,1.36,-.05,.05,t.y+.65,t.y+1.63,tr([.02,.02,.02]),'lrtd');foglio(M2,A,-1.35,1.35,.054,t.y+.67,t.y+1.61,r);foglio(M2,B,-1.35,1.35,.054,t.y+.67,t.y+1.61,r)}
  // the booth stands in the middle of the lane pair a little inside
  const G=frame(p[0]-ox*7,p[2]-oz*7,F.tx,F.tz,F.nx,F.nz),v=groundAt(G.ox,G.oz)??p[1],bw=w+1.9;const H=(o)=>frame(...at(G,bw,o,0).filter((_,i)=>i!==1),F.tx,F.tz,F.nx,F.nz),K=H(0)
  box(M,K,-1.1,1.1,-1.3,1.3,v-.3,v+1.05,st,'fblr');for(const [a,b_] of [[-1.1,-.95],[.95,1.1]])for(const [o,e] of [[-1.3,-1.15],[1.15,1.3]])box(M,K,a,b_,o,e,v+1.05,v+2.5,tr(WHITE),'fblr');const gl=(A,W)=>M.face([at(A,-W,0,v+1.05),at(A,W,0,v+1.05),at(A,W,0,v+2.4),at(A,-W,0,v+2.4)],[0,0,2*W,0,2*W,1.35,0,1.35],sty(C.GLASS,WHITE,{seed:4}),[A.nx,0,A.nz],2*W*10,13.5);gl(frame(...at(K,0,1.22,0).filter((_,i)=>i!==1),F.tx,F.tz,F.nx,F.nz),.95);gl(frame(...at(K,0,-1.22,0).filter((_,i)=>i!==1),F.tx,F.tz,-F.nx,-F.nz),.95);gl(frame(...at(K,1.02,0,0).filter((_,i)=>i!==1),F.nx,F.nz,F.tx,F.tz),1.15);gl(frame(...at(K,-1.02,0,0).filter((_,i)=>i!==1),F.nx,F.nz,-F.tx,-F.tz),1.15)
  box(M,K,-1.55,1.55,-1.75,1.75,v+2.5,v+2.72,tr(WHITE),'fblrtd');for(const [a,o,n] of [[0,1,[F.nx,1,F.nz]],[0,-1,[-F.nx,1,-F.nz]]])M.face([at(K,-1.55,o*1.75,v+2.72),at(K,1.55,o*1.75,v+2.72),at(K,.0+a,0,v+3.6)],[0,0,3,0,1.5,2],sty(L.SLATE,[.2,.2,.21],{paint:1}),n);for(const e of [-1,1])M.face([at(K,e*1.55,-1.75,v+2.72),at(K,e*1.55,1.75,v+2.72),at(K,0,0,v+3.6)],[0,0,3.5,0,1.7,2],sty(L.SLATE,[.2,.2,.21],{paint:1}),[F.tx*e,1,F.tz*e])
  box(X,K,-.3,.3,-.3,.3,v+2.46,v+2.5,glow,'d');for(let i=0;i<7;i++)beam(M,at(K,-1.3-i*.62,.6,v+1.15),at(K,-1.3-(i+1)*.62,.6,v+1.15),.1,tr(i%2?WHITE:[.4,.03,.03]))
}
