// Ribalta • trees the wind has thrown, here and there along the wooded banks. The
// whole mat of roots stands up on its edge with the soil and the stones in it, the
// trunk lies behind it on the forest floor, and before it is the hole where it
// stood, with water after rain. Always with the roots towards the road. No DOM:
// made in the scenery worker, one mesh with the torn edges over the cuts (tela.js).
import {CHUNK,real,routeName,sidePoint} from './route.js'
import {lite} from './leggero.js'
import {suolo} from './suolo.js'
import {Tela,clamp,mix,smooth,random} from './tela.js'
import {orlo} from './orlo.js'

const {sin,cos,PI,hypot,max,min,abs,floor,round,exp,sqrt}=Math,TAU=2*PI
const unit=v=>{const l=hypot(...v)||1;return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const add=(p,...q)=>{const o=p.slice();for(const [v,k] of q)for(let i=0;i<3;i++)o[i]+=v[i]*k;return o}
// A net of rows x (cols+1) points: normals by its own slopes, turned to the side of face(k,j).
function net(tela,G,kind,open,tone,uv,face,largo=()=>0){
  const n=G.length,m=G[0].length,base=tela.n
  for(let k=0;k<n;k++)for(let j=0;j<m;j++){
    const a=G[max(0,k-1)][j],b=G[min(n-1,k+1)][j],c=G[k][j?j-1:m-2],d=G[k][j<m-1?j+1:1]
    let N=cross([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[d[0]-c[0],d[1]-c[1],d[2]-c[2]]);const f=face(k,j);if(hypot(...N)<1e-9)N=f.slice();if(N[0]*f[0]+N[1]*f[1]+N[2]*f[2]<0)N=N.map(x=>-x)
    const [u,v]=uv(k,j);tela.put(G[k][j],N,u,v,kind.call?kind(k,j):kind,open(k,j),largo(k),tone(k,j))
    if(k&&j){const e=base+k*m+j,q=e-m;tela.parts[0].push(q-1,e-1,q,q,e-1,e)}
  }
}
// One of them at B (on the ground), fallen towards angle a.
export function schianto(tela,R,{x,z,a,r,len,sp}){
  const g0=suolo(x,z),Rp=clamp(r*(5.4+1.8*R()),.75,1.9),hc=Rp*(.5+.14*R()),ca=cos(a),sa=sin(a)
  const end=suolo(x+ca*len,z+sa*len)+r*.35,T=unit([ca,(end-g0-hc)/len,sa]),S=[-sa,0,ca],V=cross(S,T),C=[x,g0+hc,z],back=T.map(v=>-v)
  const p1=R()*TAU,p2=R()*TAU,p3=R()*TAU,p4=R()*TAU,rim=t=>Rp*(1+.13*sin(2*t+p1)+.08*sin(3*t+p2)+.06*sin(7*t+p3)+.045*sin(13*t+p4)+.03*sin(23*t+p1))
  // clods, and hollows where stones have dropped out (by place, not by angle: no star)
  const lump=(t,q)=>{const u=cos(t)*q*3.1,v=sin(t)*q*3.1;return .5*sin(u*2.3+1.3*sin(v*1.9+p2)+p1)+.4*sin(v*3.4+1.1*sin(u*2.7+p3)+p4)+.35*sin(u*6.1+p3)*sin(v*5.3+p2)+.3*sin(u*11.3+p1+3*sin(v*4.1))+.2*sin(v*17.+p4+2.5*sin(u*7.7))}
  const deep=(t,q)=>Rp*(.27*(1-q*q)**.7+.085*(1-q**8)*lump(t,q)),on=(t,q,out=0)=>{const k=q*rim(t);return add(C,[S,cos(t)*k],[V,sin(t)*k],[T,-deep(t,min(1,q))-out])}
  // 1. the soil that has come up with the roots, and behind it the old forest floor on edge
  const J=60,I=12,face=[],rear=[]
  for(let i=0;i<=I;i++){const q=(i/I)**.85;face.push(Array.from({length:J+1},(_,j)=>on(j%J/J*TAU,q)))}
  for(let i=0;i<=4;i++){const q=1-.84*i/4;rear.push(Array.from({length:J+1},(_,j)=>{const t=j%J/J*TAU,k=q*rim(t);return add(C,[S,cos(t)*k],[V,sin(t)*k],[T,.1*sqrt(1-q)+(i?.02*lump(t*1.3,q):0)])}))}
  net(tela,face,1,(i,j)=>.62+.3*i/I+.2*lump(j/J*TAU,(i/I)**.85)-.25*smooth(.2,-.7,sin(j/J*TAU)),(i,j)=>.8+.2*lump(j/J*TAU+1,i/I),(i,j)=>{const q=(i/I)**.85*Rp,t=j/J*TAU;return [cos(t)*q,sin(t)*q]},()=>back)
  net(tela,rear,0,i=>i?.75:.95,()=>.4,(i,j)=>[j/J*TAU*Rp,Rp*(1+i/4)],()=>T)
  // (stones of every size are still caught in it)
  for(let i=0,k=10+floor(R()*9);i<k;i++){const t=R()*TAU,q=.12+.8*R(),s=(.02+.085*R()**2.6)*sqrt(Rp/1.2);tela.sasso(on(t,q,s*(.1+.3*R())),s,R,.9)}
  // 2. thick roots, spread like fingers over it, broken off beyond its rim
  const m=10+floor(R()*5)
  for(let i=0;i<m;i++){
    const t0=(i+.7*(R()-.5))/m*TAU;if(sin(t0)<-.62)continue
    const ext=(.12+.85*R()**1.3)*sqrt(Rp/1.3),r0=(.03+.045*R())*sqrt(Rp/1.2),L=.9*Rp+ext,n=max(10,round(L/.09)),pts=[],w=R()*TAU,bend=(R()-.5)*.9,lean=(R()-.35)*.7,tone=.2+.7*R()
    for(let k=0;k<=n;k++){
      const s=k/n*L,q=.04+s/Rp,t=t0+.16*sin(3.1*q+w)*smooth(.1,.5,q)+.07*sin(8*q+w*2),e=max(0,s-.9*Rp),rr=r0*(1-.95*(s/L)**.9)
      // (they come together under the soil in the middle, and dip into it here and there)
      const p=on(t,min(q,1),rr*(mix(-2.2,.4,smooth(.04,.55+.12*sin(w),q))-.9*max(0,sin(q*7+w*3)-.45)));if(e>0){const c=cos(t+bend*e),f=sin(t+bend*e);for(let h=0;h<3;h++)p[h]+=(S[h]*c+V[h]*f)*e-T[h]*lean*e*e;p[1]-=.32*e*e}
      p[3]=rr;pts.push(p)
    }
    tela.tube(pts,7,1,tone,{open:.92,cap:true,shape:(k,b)=>1+.1*sin(3*b+k*.5)+.07*sin(k*1.9+b)})
    for(let b=0;b<2;b++)if(R()<.75){
      const j=3+floor(R()*(n-5)),o=pts[j],q=pts[j-1],d=unit([o[0]-q[0],o[1]-q[1],o[2]-q[2]]),sd=cross(d,T),sg=R()<.5?-1:1,l=.25+.6*R(),k2=7,b2=[]
      for(let k=0;k<=k2;k++){const u=k/k2,g=l*u;b2.push([...add(o,[d,g*(.8-.2*u)],[sd,sg*g*(.75-.25*u)],[T,-.05*sin(u*5+w)]).map((v,h)=>h===1?v-.3*g*g:v),max(.0015,o[3]*.6*(1-.95*u))])}
      tela.tube(b2,5,1,tone,{open:.9})
    }
  }
  // 3. thin ones everywhere, hanging where nothing holds them
  for(let i=0;i<54;i++){
    const t=R()*TAU,q=.25+.8*R();if(sin(t)*q<-.35)continue
    const p=on(t,min(q,1),-.02),l=.1+.62*R()**1.6,r0=.0025+.0065*R()**2,dir=unit(add([0,0,0],[S,cos(t)*.8+(R()-.5)*1.4],[V,sin(t)*.5+(R()-.6)],[T,-.35-.9*R()])),w=R()*TAU,pts=[],k=7
    for(let h=0;h<=k;h++){const u=h/k,g=l*u;pts.push([p[0]+dir[0]*g+.02*sin(u*9+w),p[1]+dir[1]*g-.95*g*g,p[2]+dir[2]*g+.02*sin(u*7+w*2),max(.0011,r0*(1-.8*u))])}
    tela.tube(pts,4,2,R(),{open:.9})
  }
  // 4. hair roots along the rim and over the face
  for(const [q,from,to,l0] of [[.99,-.25,PI+.25,.2],[.72,.1,PI-.1,.13],[.42,PI+.2,TAU-.2,.12]]){
    const line=[];for(let t=from;t<=to;t+=.13/Rp){const p=on(t,q,.015),l=l0*(.5+1.1*max(0,sin(5*t+p3)+.35*sin(13*t+p1)));line.push({x:p[0],y:p[1],z:p[2],nx:back[0],nz:back[2],w:t*Rp,l})}
    tela.hair(line,q*31,w=>.5+.5*sin(w*3+p2))
  }
  // 5. the trunk, broken off somewhere among the ferns
  const giri=.8*max(1,round(7.854*r)),pts=[],N=17,f=R()*TAU
  for(let k=0;k<=N;k++){const s=-.06+(len+.06)*(k/N)**1.7,p=add(C,[T,s]);p[1]=max(p[1]-.012*r*s*sin(s*.6),suolo(p[0],p[2])+(s>1.5*Rp?.3*r:-9));p[3]=r*(1+1.15*exp(-max(0,s)/(2.3*r)))*(1-.5*s/len);pts.push(p)}
  tela.tube(pts,16,0,R(),{open:.95,kind:4,mark:.08*(sp+.5)/10,giri,cap:true,shape:(k,b,s)=>1+.2*exp(-s/(3*r))*sin(6*b+f)+.03*sin(3*b+k)})
  for(let i=0;i<9;i++){
    const s=len*(.32+.62*R()),o=add(C,[T,s]),b=R()*TAU,c=cos(b),d=sin(b);if(d<-.25)continue
    const rr=r*(1-.5*s/len),l=.2+1.2*R()**1.5,r1=.01+.018*R(),dir=unit(add([0,0,0],[S,c],[V,d],[T,.45])),q=[];for(let k=0;k<=5;k++){const u=k/5,g=rr*.6+l*u;q.push([o[0]+dir[0]*g,o[1]+dir[1]*g+.1*u*u*l,o[2]+dir[2]*g,r1*(1-.6*u)])}
    tela.tube(q,5,1,R(),{open:.95,kind:4,mark:.08*(sp+.5)/10,giri:.2,cap:true})
  }
  // 6. the hole: a wall of thrown-up soil round a dark floor, water in it after rain
  const O=[x-ca*Rp*.78,z-sa*Rp*.78],H=[[0,.05,.4],[.3,.05,.42],[.58,.06,.55],[.78,.11,.75],[.93,.17,.95],[1.1,.12,1],[1.34,.04,1]],pit=[],Jp=26
  const heap=t=>clamp(.1+.75*sin(t+p1)*sin(2*t+p2)+.35*sin(5*t+p4),-.15,1),spot=(q,t,h)=>{const k=1+.12*sin(2*t+p3)+.08*sin(5*t+p1),u=cos(t)*q*Rp*.98*k,v=sin(t)*q*Rp*.78*k,X=O[0]-sa*u+ca*v,Z=O[1]+ca*u+sa*v;return [X,suolo(X,Z)+h,Z]}
  for(const [q,h] of H)pit.push(Array.from({length:Jp+1},(_,j)=>{const t=j%Jp/Jp*TAU;return spot(q,t,h>.05?h*heap(t):h)}))
  net(tela,pit,1,k=>H[k][2],()=>.75,(k,j)=>{const p=pit[k][j];return [p[0]-O[0],p[2]-O[1]]},()=>[0,1,0],k=>(.3+H[k][0])*.04)
  const pool=[];let low=1e9;for(let j=0;j<12;j++)low=min(low,spot(.5,j/12*TAU,0)[1]);const level=max(low,suolo(...O)-.03)+.045
  for(const q of [0,.34,.68])pool.push(Array.from({length:Jp+1},(_,j)=>{const p=spot(q,j%Jp/Jp*TAU,0);p[1]=level;return p}))
  net(tela,pool,5,()=>1,()=>.5,(k,j)=>[pool[k][j][0],pool[k][j][2]],()=>[0,1,0])
}
// One or two to the mile, each where it has room to lie (found once by a search over the forest):
// [metres of road, metres from its middle, bearing it fell to, radius, length, kind of bark].
const CADUTI={
  ny23a:[[497.1,19.5,-1.48,0.2,11.7,0],[1421.2,-13.7,-2.61,0.21,8,4],[2306,21,0.04,0.28,12.4,4],[3729.5,19.8,-1.06,0.2,10.6,4],[4145,19,0.31,0.18,13,4],[4893.3,-21,-3.46,0.18,9.3,0],[6277.5,15.8,-0.45,0.21,11.8,2],[6930.1,18.9,0.55,0.18,9.9,6],[7552.6,15,0.55,0.21,8.2,4],[8738.3,-21.5,2.49,0.19,10.3,4],[9214.8,-14.5,-2.31,0.23,11.8,0],[9806.2,13,0.26,0.18,12.8,2],[10695,-19.6,3.85,0.23,10.3,2]],
  whiteface:[[497.1,19.5,-0.4,0.2,11.7,4],[1403.7,-14.4,-1.96,0.2,5.6,6],[2277.2,-21.5,2.59,0.26,10.8,9],[2859.8,22.6,0.03,0.26,11.6,9],[4102.3,-22.5,2.41,0.18,10.6,9],[4905,-13.4,-2.91,0.24,6.4,9]],
  ny86:[[1373.3,-12.6,3.74,0.16,8.4,6],[2306,21,-0.3,0.28,8,6],[2845.6,-14.6,3.43,0.27,12,2],[3732,-22.5,2.78,0.24,11.8,6],[4103.8,16.2,-1.15,0.16,11.8,6],[4893.3,-21,2.15,0.18,9.3,4],[6285.3,-21.3,-1.9,0.25,5,9],[6897.4,-17.6,-1.2,0.24,11.5,9],[7545.4,-17.7,-2.44,0.22,12,4],[8774.3,-16.5,-1.89,0.16,4.7,6],[9241.3,-19.1,-2.11,0.18,5.7,9],[9799.7,-14.2,3.79,0.2,6.2,9],[10678.6,-13.1,3.06,0.2,11.4,6],[11774.4,-22.7,3.1,0.23,10.6,9]],
  ny9n:[[511.8,-19.5,3.63,0.26,12.7,9],[1396.8,-15,-3.84,0.22,8.5,9],[2845.6,-14.6,2.54,0.27,8.7,2],[3729.5,19.8,-0.11,0.2,11.2,6],[4102.3,-22.5,-2.56,0.18,10.6,4],[6258,-11.5,3.85,0.18,11.2,4],[6934.2,11.7,0.03,0.24,12.4,2],[7565.6,12.7,-1,0.28,10.9,4],[8774.3,-16.5,-3.43,0.16,9.6,2]],
  ny73:[[511.8,-19.5,3.69,0.26,12.7,9],[1421.2,-13.7,2.13,0.21,5.4,4],[2296.7,-21.3,3.58,0.26,11.9,9],[2862.6,20,-0.72,0.2,12.8,4],[3701.3,12.2,0.7,0.24,10,6],[4103.8,16.2,-1.4,0.16,9.3,4],[4900.1,21.2,-0.84,0.15,8.8,4],[6276,16.5,-0.07,0.23,5.3,4],[6897.4,-17.6,-2.19,0.24,8.4,9]],
  ny218:[[2273.8,21.4,-0.82,0.24,10,0],[3732,-22.5,1.72,0.24,8.6,0],[4102.3,-22.5,2.3,0.18,10.6,4],[6296.6,-18.4,1.98,0.21,11.6,6],[6919.6,11.7,-0.16,0.27,9.2,0],[7565.6,12.7,2.27,0.28,5.2,6],[8738.1,11.8,-0.07,0.27,4.8,2],[9239.9,16.7,1.12,0.27,11.6,2]],
}
export function ribalta(start,tela){
  for(const [d,l,a,r,len,sp] of CADUTI[routeName]??[])if(d>=start&&d<start+CHUNK){const {x,z}=sidePoint(d,l);schianto(tela,random(round(d)*53+4111),{x,z,a,r,len,sp})}
}
// Everything of this kind for one chunk (road.js).
// (the light game goes without)
let via=false
export const senza=on=>{via=on}
export function radicame(start){
  if(!real||via||lite)return null
  const tela=new Tela();orlo(start,tela);ribalta(start,tela)
  return tela.pack()
}
