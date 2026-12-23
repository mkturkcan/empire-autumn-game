// Three working vehicles pressed out of sheet metal (tools/pressa.mjs):
//   ridge  the Ridgeback, a boxy off-roader with everything bolted on outside
//   plow   the plow truck of a New York road crew
//   bus    the school bus that stands in the villages, as a car of the garage
// Units metres, y up, -z ahead, x right, ground at 0. Every panel has its gap,
// its rolled edge and something dark behind it. All of it is invented.
import {occlusion,curve,VIA} from './coach.mjs'
import {Mesh,grana,lerp,passo,piu,meno,cr,sc,un,giro,rett,tondo,ellisse,stretto,via,linee,piano,lastra,cordone,mezzo,gira,porta,blocco,tornio,asta,piega,tubo,dado,scritta,specchia,spezza} from './pressa.mjs'
import {telaio,segno} from './pressa.mjs'
import * as K from './minuti.mjs'
import {snella,ruotaVissuta} from './carrozze-11.mjs'
const {abs,sqrt,sin,cos,min,max,PI,hypot,ceil,round,atan2,tan,exp}=Math
const DX=[1,0,0],SU=[0,1,0],DIETRO=[0,0,1],AVANTI=[0,0,-1],GIU=[0,-1,0]
// ------------------------------------------------------------------ helpers
// The place on a path [x,y] (rising in y) where it has the height y.
const quota=p=>{const memo=new Map();return y=>{let v=memo.get(y);if(v!=null)return v;let a=0,b=p.L;const [,y0]=p.at(0),[,y1]=p.at(p.L);if(y<=y0)v=(y-y0)/max(1e-6,(p.at(.01)[1]-y0)/.01);else if(y>=y1)v=p.L+(y-y1)/max(1e-6,(y1-p.at(p.L-.01)[1])/.01);else{for(let i=0;i<44;i++){const c=(a+b)/2;p.at(c)[1]<y?a=c:b=c}v=(a+b)/2}memo.set(y,v);return v}}
// A sheet bent round upright corners: way(y) is its line in plan at the height
// y ([x,z,r] corners); s runs along that line as measured at the height y0.
function angolare(way,y0,f3=(x,z,y)=>[x,y,z]){
  const A=via(way(y0)),memo=new Map(),at=y=>{const k=y.toFixed(6);let p=memo.get(k);if(!p){if(memo.size>4e4)memo.clear();memo.set(k,p=via(way(y)))}return p}
  const S=(s,y)=>{const B=at(y);let i=0;while(i<A.T.length-1&&s>A.T[i+1].s)i++;const f=(s-A.T[i].s)/A.T[i].l,[x,z]=B.at(B.T[i].s+B.T[i].l*f);return f3(x,z,y)}
  return Object.assign(S,{L:A.L,nodi:A.nodi,A})
}
// A sheet that follows the line A [z,y] of the flank, from front to back, with the section B [x,h] across it.
const spazza=(A,B)=>(s,t)=>{const [z,y]=A.at(s),[a,b]=A.at(s+1e-4),[c,d]=A.at(s-1e-4),l=hypot(a-c,b-d)||1,[x,h]=B.at(t);return [x,y+h*(a-c)/l,z-h*(b-d)/l]}
// A turned face seen along +x, and an opening in it between two angles and radii.
const disco=f=>(a,b)=>[f(hypot(a,b)),a,b]
const spicchio=(q0,q1,r0,r1,R,n=4)=>{const p=[];for(let i=0;i<=n;i++){const q=lerp(q0,q1,i/n);p.push([r0*cos(q),r0*sin(q),i%n?.2:R])}for(let i=0;i<=n;i++){const q=lerp(q1,q0,i/n);p.push([r1*cos(q),r1*sin(q),i%n?.2:R])}return giro(p,{r:R,max:.05})}
const giraMesh=(o,R,p)=>{const m=new Mesh();for(let k=0;k<o.count;k++)m.vert(piu(p,porta(R,[o.pos[k*3],o.pos[k*3+1],o.pos[k*3+2]])),porta(R,[o.nor[k*3],o.nor[k*3+1],o.nor[k*3+2]]),o.mat[k]);m.idx.push(...o.idx);if(o.fermi)m.fermi=o.fermi;return m}
const unisci=(m,o)=>{const b=m.count;for(let k=0;k<o.count;k++){m.vert([o.pos[k*3],o.pos[k*3+1],o.pos[k*3+2]],[o.nor[k*3],o.nor[k*3+1],o.nor[k*3+2]],o.mat[k]);m.occ[b+k]=o.occ[k]}for(const i of o.idx)m.idx.push(i+b);if(o.fermi)(m.fermi??=[]).push(...o.fermi.map(([x,y])=>[x+b,y+b]));return b}
// Glass in an opening of a surface: the pane a little below, a black cord round it.
function vetro(m,S,ring,{fuori,w=-.006,cordone:c=[.011,.006],mc=40,vs,us,maglia=.2}={}){
  lastra(m,S,stretto(ring,-.004),{fuori,w,r:.001,giu:.003,m:1,mb:3,k:1,maglia,vs,us})
  if(c)cordone(m,S,ring,mezzo(c[0],c[1],grana.k<.8?3:5),mc,{fuori})
}
// The dark box behind a wheel arch. arco: its outline [z,y] from front to back.
function passaruota(m,arco,x0,x1,mat=19){
  const v=arco.nodi.map(s=>arco.at(s)),n=v.length,b=m.count
  v.forEach(([z,y],i)=>{const a=v[max(0,i-1)],c=v[min(n-1,i+1)],l=hypot(c[0]-a[0],c[1]-a[1])||1,N=[0,-(c[0]-a[0])/l,(c[1]-a[1])/l];m.vert([x0,y,z],N,mat);m.vert([x1,y,z],N,mat)})
  for(let i=0;i<n-1;i++){const a=b+i*2;x0>x1?m.idx.push(a,a+3,a+1,a,a+2,a+3):m.idx.push(a,a+1,a+3,a,a+3,a+2)}
  const c=m.vert([x1,v[0][1],(v[0][0]+v[n-1][0])/2],DX,mat),k=v.map(([z,y])=>m.vert([x1,y,z],DX,mat));for(let i=0;i<n-1;i++)m.idx.push(c,k[i+1],k[i])
}
// The line of an arch [z,y,r] between two places along the car, for a panel that ends at it.
function lungo(P,z0,z1,ymin){
  const v=via(P),cerca=(f,x)=>{let a=0,b=v.L;for(let i=0;i<40;i++){const c=(a+b)/2;f(v.at(c))<x?a=c:b=c}return v.at((a+b)/2)},o=[]
  const avanti=v.nodi.map(s=>v.at(s)).filter(([z,y])=>z>z0+.004&&z<z1-.004&&y>ymin+.004).map(([z,y])=>[z,y,.3])
  const zm=v.at(v.L/2)[0],su=z=>[z,cerca(p=>p[0],z)[1],.004],giu=davanti=>{let a=davanti?0:v.L,b=v.L/2;for(let i=0;i<40;i++){const c=(a+b)/2;v.at(c)[1]<ymin?a=c:b=c}return [v.at(a)[0],ymin,.012]}
  o.push(z0<v.at(0)[0]||su(z0)[1]<ymin?giu(true):su(z0),...avanti,z1>v.at(v.L)[0]||su(z1)[1]<ymin?giu(false):su(z1));return o
}
// New York plate, as findPlates of the game looks for it: white, two blue ends. s: 1 behind, -1 ahead.
function targa(m,[x,y,z],s){
  blocco(m,[x,y,z],[.164,.084,.004],.003,3)
  const q=(x0,x1,h,mm)=>{const i=m.vert([x+s*x0,y-h,z+s*.0052],[0,0,s],mm);m.vert([x+s*x1,y-h,z+s*.0052],[0,0,s],mm);m.vert([x+s*x1,y+h,z+s*.0052],[0,0,s],mm);m.vert([x+s*x0,y+h,z+s*.0052],[0,0,s],mm);m.idx.push(i,i+1,i+2,i,i+2,i+3)}
  q(-.21,.21,.054,11);q(-.258,-.21,.054,12);q(.21,.258,.054,12)
}
// ------------------------------------------------------------------ wheels
// One block of a tread: profile [x,r] across, standing on r0, between two angles.
function tassello(m,prof,r0,q0,q1,sk=0,mat=6){
  const P=(x,r,q)=>{const a=q+sk*x;return [x,r*cos(a),r*sin(a)]},n=prof.length
  const quad=(a,b,c,d)=>{const N=un(cr(meno(c,a),meno(d,b))),i=m.vert(a,N,mat);m.vert(b,N,mat);m.vert(c,N,mat);m.vert(d,N,mat);m.idx.push(i,i+1,i+2,i,i+2,i+3)}
  for(let i=0;i<n-1;i++){const [a,r]=prof[i],[b,s]=prof[i+1];quad(P(a,r,q0),P(b,s,q0),P(b,s,q1),P(a,r,q1))
    if(b-a<1e-5)continue
    quad(P(a,r0(a),q0),P(b,r0(b),q0),P(b,s,q0),P(a,r,q0));quad(P(b,r0(b),q1),P(a,r0(a),q1),P(a,r,q1),P(b,s,q1))}
}
// Sealed beam: a domed glass with upright flutes over a silver bowl, the shield of the bulb in the middle. One closed skin in the shape of the glass, but every point of it
// looks where the bowl behind it would (inward: the sky stands below, the ground above) and every flute spreads that sideways. By day it is silver and dark; at night the
// fine lines between the flutes shine (white lamp glass). z: plane of the rim, r: radius of the glass, n: flutes.
export function proiettore(m,[x,y,z],r,{full=grana.k>.8,cupola=.26,n=full?15:9,mat=5}={}){
  const P=v=>v.map(([a,h])=>[a*r,h*r]),N=full?8:6,sub=full?3:2,am=.955,h=(a,b)=>cupola*(1-a*a-b*b),L=a=>sqrt(.9425-a*a)
  tornio(m,[x,y,z],AVANTI,[{p:P([[1.03,.005],[1,-.004],[.93,-.02]]),m:2}],{seg:full?56:28})
  const nastro=(A,su,normale,f)=>{ // a strip from foot to head of the glass through the columns A
    const righe=A.map((a,j)=>Array.from({length:N+1},(_,i)=>{const b=L(max(-am,min(am,a)))*(2*i/N-1);return m.vert([x+a*r,y+b*r,z-(h(a,b)+su)*r],un(normale(a,b,j)),f)}))
    for(let j=1;j<A.length;j++)for(let i=0;i<N;i++){const p=righe[j-1],q=righe[j];m.idx.push(p[i],q[i+1],q[i],p[i],p[i+1],q[i+1])}
  }
  for(let k=0;k<n;k++)nastro(Array.from({length:sub+1},(_,j)=>am*(2*(k+j/sub)/n-1)),0,(a,b,j)=>[-.72*a+.62*(2*j/sub-1),-.72*b,-1],mat)
  tornio(m,[x,y,z-cupola*r],AVANTI,[{p:P([[.215,-.02],[.205,.002],[.18,.004]]),m:19},{p:P([[.18,.004],[.13,.009],[.06,.0115],[0,.012]]),m:4}],{seg:full?28:12})
  const w=.016;for(let k=1;k<n;k++){const a=am*(2*k/n-1);nastro([a-w,a+w],.0215,(a,b,j)=>[2*cupola*a+(j?.5:-.5),2*cupola*b,-1],10)}
}
// Tyres. tipo: 'terra' all-terrain blocks, 'strada' ribs of a truck, 'neve' drive lugs.
function gomma(m,{R,rim,hw,tipo,x=0,seg=72,scrive=null,ms=3}){
  const h=R-rim,fondo=tipo==='strada'?0:.0115,L=[[.8,rim-.007],[.885,rim-.003],[.915,rim+.008],[.925,rim+.016],[.96,rim+h*.24],[.99,rim+h*.44],[1,rim+h*.6],[.99,rim+h*.76],[.965,R-.028-fondo*.4],[.925,R-.0125-fondo*.6],[.86,R-.004-fondo*.9],[.78,R-.0006-fondo]]
  const meta=L.map(([a,r])=>[r,a*hw]);let mezzoP=[]
  if(tipo==='strada')for(const g of [.46,.155])mezzoP.push([R,(g+.055)*hw],[R-.001,(g+.045)*hw],[R-.011,(g+.032)*hw],[R-.011,(g-.032)*hw],[R-.001,(g-.045)*hw],[R,(g-.055)*hw])
  else mezzoP=[[R-fondo,.3*hw]]
  // three fine rings on the wall, the words between them
  if(grana.k>.8)for(const q of [.70,.52,.29]){const r=rim+h*q,i=meta.findIndex(([b])=>b>r),[r0,a0]=meta[i-1],[r1,a1]=meta[i],a=lerp(a0,a1,(r-r0)/(r1-r0));meta.splice(i,0,[r-.0034,a],[r-.0012,a+.0019],[r+.0012,a+.0019],[r+.0034,a])}
  if(scrive&&grana.k>.8){
    const quale=v=>{const i=max(1,meta.findIndex(([b])=>b>v)),[r0,a0]=meta[i-1],[r1,a1]=meta[i];return lerp(a0,a1,(v-r0)/(r1-r0||1))},rc=rim+h*.405,S=(u,v)=>[x+quale(v),v*cos(u/rc),-v*sin(u/rc)],o={m:ms,fuori:DX,penna:ms===3?.17:.21,passoL:.42,su:.0013}
    scrive.forEach((t,k)=>(ms===3?scritta:K.scrivo)(m,S,t,[(k*2/scrive.length+.5)*PI*rc,rc],h*.135,o))
  }
  const fuori=[...meta,...mezzoP],P=[...fuori.map(([r,a])=>[r,-a]),...[...fuori].reverse()].map(([r,a])=>[r,a+x])
  tornio(m,[0,0,0],DX,[{p:P,m:6}],{seg})
  if(tipo==='strada'||grana.k<.3)return
  const r0=a=>R-fondo-.001-(abs(a-x)>.8*hw?.03*passo(.8*hw,.98*hw,abs(a-x)):0)
  const N=tipo==='terra'?(grana.k<.8?30:42):grana.k<.8?26:36,T=2*PI/N,S=v=>v.map(([a,r])=>[a*hw+x,r]),M=v=>v.map(([a,r])=>[-a*hw+x,r]).reverse()
  for(let k=0;k<N;k++){
    const q=k*T
    if(tipo==='terra'){
      const fine=grana.k>.8,sp=fine?[[.6,R-.011],[.6,R-.0012],[.615,R],[.8,R-.0008],[.9,R-.0055],[.965,R-.019],[.992,R-.05]]:[[.6,R-.011],[.6,R],[.82,R-.0014],[.94,R-.012],[.992,R-.05]]
      tassello(m,S(sp),r0,q,q+T*(k%2?.66:.58),0);tassello(m,M(sp),r0,q+T*.5,q+T*(k%2?1.16:1.08),0)
      for(const [a,b,d,s] of [[-.55,-.2,.1,2.2],[-.165,.165,.55,-2.6],[.2,.55,.3,2.2]])tassello(m,S(fine?[[a,R-.011],[a,R-.001],[a+.012,R],[b-.012,R],[b,R-.001],[b,R-.011]]:[[a,R-.011],[a,R],[b,R],[b,R-.011]]),r0,q+T*d,q+T*(d+.7),s*(.12/hw)*.6)
    }else{
      const sp=[[.33,R-.011],[.33,R-.001],[.345,R],[.82,R-.0006],[.93,R-.007],[.985,R-.03]]
      tassello(m,S(sp),r0,q,q+T*.6,.9);tassello(m,M(sp),r0,q+T*.5,q+T*1.1,.9)
      tassello(m,S([[-.26,R-.011],[-.26,R],[.26,R],[.26,R-.011]]),r0,q+T*.2,q+T*.9,-1.6)
    }
  }
}
// Rim of an off-roader: a dished face with eight windows and a bolted outer ring.
function cerchioRidge(m,{rim,hw}){
  const f=hw*.70,F=curve([[0,f-.012],[.06,f-.012],[.075,f-.018],[.1,f-.034],[.15,f-.03],[.185,f-.008],[.205,f-.002]]),S=disco(F),ri=rim-.02,holes=[]
  for(let k=0;k<8;k++){const q=2*PI*k/8+PI/8;holes.push(spicchio(q-.25,q+.25,.112,.178,.012))}
  const anelli=[.075,.086,.1,.112,.13,.15,.165,.178,.186,.194],punti=anelli.flatMap((r,i)=>Array.from({length:48},(_,k)=>{const q=2*PI*(k+(i%2)/2)/48;return [r*cos(q),r*sin(q)]}))
  lastra(m,S,tondo(0,0,ri,96),{holes:[...holes,tondo(0,0,.066,40)],fuori:DX,r:.004,giu:.022,m:4,mb:4,mf:2,punti,maglia:.02,k:3})
  // lip, barrel
  tornio(m,[0,0,0],DX,[{p:[[ri+.001,f-.03],[ri+.001,f-.002]],m:2},{p:[[ri,f-.004],[ri+.006,f+.004],[rim-.006,f+.012],[rim+.002,f+.024],[rim+.006,f+.029],[rim+.008,f+.024],[rim+.006,f+.012]],m:4}],{seg:80})
  tornio(m,[0,0,0],[-1,0,0],[{p:[[rim-.012,-f],[rim-.03,-f+.03],[rim-.03,hw*.6],[rim-.006,hw*.82],[rim+.006,hw*.86]].reverse(),m:3}],{seg:56})
  for(let k=0;k<16;k++){const q=2*PI*(k+.5)/16,r=.1975;dado(m,[f-.001,r*cos(q),r*sin(q)],DX,.0105,.006,47,{rondella:false,gira:q})}
  // hub: cap, five wells with nuts
  tornio(m,[0,0,0],DX,[{p:[[.067,f-.05],[.067,f-.012],[.064,f-.006]],m:2},{p:[[.064,f-.006],[.06,f-.004],[.047,f-.004]],m:4},{p:[[.047,f-.004],[.047,f+.008],[.044,f+.013],[.03,f+.0165],[0,f+.018]],m:51}],{seg:44})
  tornio(m,[0,0,0],DX,[{p:[[.024,f+.0176],[.022,f+.0192],[0,f+.0196]],m:50}],{seg:28});if(grana.k>.8){const q=2*PI/8,y=(rim-.016)*cos(q),z=(rim-.016)*sin(q),e=[.86,-.5*cos(q),-.5*sin(q)];tornio(m,[f-.006,y,z],un(e),[{p:[[.0062,-.004],[.0060,.010],[.0044,.013],[.0044,.026]],m:40},{p:[[.0050,.024],[.0050,.036],[.0036,.038],[0,.038]],m:51}],{seg:12})}
  for(let k=0;k<6;k++){const q=2*PI*k/6,y=.088*cos(q),z=.088*sin(q);dado(m,[f-.026,y,z],DX,.021,.022,47,{gira:q})}
  freno(m,.165,-.012)
}
// Brake disc with its hub, seen between the spokes.
function freno(m,r,x){
  tornio(m,[x,0,0],DX,[{p:[[r,-.012],[r,.012]],m:17},{p:[[r,.012],[r*.62,.012]],m:17},{p:[[r*.62,.012],[r*.58,.03],[r*.5,.045],[0,.045]],m:15}],{seg:48})
  tornio(m,[x,0,0],[-1,0,0],[{p:[[r,.012],[r*.6,.012]],m:17},{p:[[r*.6,.012],[r*.5,.03],[0,.03]],m:15}],{seg:32})
}
// Pressed disc wheel of a truck. dir: 1 the disc stands out (steering wheel), -1 it lies deep (outer wheel of a pair).
function cerchioCamion(m,{rim,hw,x=0,dir=1,mat=11,dadi=10,mm=24}){
  const f=x+dir*hw*.62,ri=rim-.012,F=dir>0?curve([[0,f-.012],[.105,f-.012],[.12,f],[.172,f],[.2,f-.018],[.235,f-.06],[.262,f-.075],[ri,f-.075]]):curve([[0,f],[.17,f],[.2,f+.006],[.235,f+.03],[.262,f+.046],[ri,f+.05]]),S=disco(F),holes=[]
  for(let k=0;k<(dir>0?5:5);k++){const q=2*PI*k/5+.31;holes.push(tondo(.222*cos(q),.222*sin(q),.03,20))}
  const punti=[.112,.122,.135,.15,.165,.178,.19,.2,.212,.225,.238,.25,.262].flatMap((r,i)=>Array.from({length:44},(_,k)=>{const q=2*PI*(k+(i%2)/2)/44;return [r*cos(q),r*sin(q)]}))
  lastra(m,S,tondo(0,0,ri,80),{holes:[...holes,tondo(0,0,.104,40)],fuori:DX,r:.002,giu:.011,m:mat,mb:mat,mf:mat,punti,maglia:.02,k:2})
  const fo=x+hw*.8
  tornio(m,[0,0,0],DX,[{p:[[ri+.001,min(F(ri)-.004,fo-.02)],[ri+.001,fo-.03],[ri+.004,fo-.016],[rim-.002,fo-.006],[rim+.004,fo+.006],[rim+.013,fo+.013],[rim+.0155,fo+.008],[rim+.013,fo]],m:mat}],{seg:72})
  tornio(m,[0,0,0],[-1,0,0],[{p:[[rim+.01,-x+hw*.86],[rim-.004,-x+hw*.8],[ri,-x+hw*.6],[ri,-F(ri)+.004]],m:mat===11?3:mat}],{seg:56})
  for(let k=0;k<dadi;k++){const q=2*PI*(k+.5)/dadi;dado(m,[F(.143),.143*cos(q),.143*sin(q)],DX,.031,.026,mm,{gira:q});asta(m,[F(.143)+.02,.143*cos(q),.143*sin(q)],[F(.143)+.042,.143*cos(q),.143*sin(q)],.0105,mm,{seg:8})}
  // the brake drum behind the hand holes: without it the lit road shone through them
  const a=f-(dir>0?.09:.03),b=a-(dir>0?.12:.22);tornio(m,[0,0,0],DX,[{p:[[0,a],[.25,a]],m:19},{p:[[.25,a],[.258,a-.01],[.258,b]],m:19}],{seg:28})
  return f
}
// Points of an outline along an edge u = const from v=a to v=b, exactly at the lines v inside: points between the lines make long triangles over the bend, the reflection gets teeth.
const bordo=(u,a,b,L)=>L.filter(v=>(v-a)*(v-b)<0&&abs(v-a)>.012&&abs(v-b)>.012).sort((x,y)=>(x-y)*(b>a?1:-1)).map(v=>[u,v])
// ------------------------------------------------------------------ RIDGE
export function ridge({lite=false}={}){
  grana.k=lite?.5:1;grana.fuga=19
  const m=new Mesh(),P=K.pezzi(m),{pezzo,mirror}=P,parts={},R=.415,HW=.143,ZA=-1.40,ZP=1.35,TR=.80,full=!lite
  // The flank: a barrel of two centimetres; above the arches a step of five millimetres that runs from the lamps to the tail and catches the sky; a crisp shoulder, the glasshouse leaning in.
  const PIEGA=[[.8671,.990,.005],[.8618,.9965,.005]],FI=via([[.846,.5],[.868,.86,.7],...PIEGA,[.861,1.168,.03],[.772,1.742]],{max:.11}),yv=quota(FI),X=y=>FI.at(yv(y))[0],F=(z,v)=>{const [x,y]=FI.at(v);return [x,y,z]}
  const G=(pts,r=.028)=>giro(pts.map(([z,y,q])=>[z,yv(y),q]),{r}),fi={fuori:DX,vs:FI.nodi,r:.003,k:2}
  // Arches: squared, with round shoulders. d: how far outside the edge.
  const arcoP=(zc,d=0)=>[[zc-.5-d,.5],[zc-.43-d*.92,.9+d,.31+d],[zc+.43+d*.92,.9+d,.31+d],[zc+.5+d,.5]]
  const PF=via([[.846,.5],[.868,.86,.7],...PIEGA,[.8612,1.106,.034],[.704,1.119]],{max:.11}),pq=quota(PF),pv=pq,W=(z,v)=>{const [x,y]=PF.at(v);return [x-.012*passo(-1.5,-2.06,z),y,z]}
  // A field pressed into a sheet: 5.5 mm deep, its wall 14 mm wide, the corners round. h(u,v): how deep; us, vs: the lines where the light turns.
  const campo=(u0,u1,v0,v1,r=.045,giu=.0055)=>{
    const righe=full?[0,.0025,.005,.0075,.0105,.014,.022,.032,.045]:[0,.007,.014],h=(u,v)=>{const a=abs(u-(u0+u1)/2)-(u1-u0)/2+r,b=abs(v-(v0+v1)/2)-(v1-v0)/2+r;return -giu*passo(0,.014,r-hypot(max(0,a),max(0,b))-min(0,max(a,b)))}
    const angoli={punti:[],via:[]};for(const [cu,cv,a] of [[u0+r,v0+r,PI],[u1-r,v0+r,PI*1.5],[u1-r,v1-r,0],[u0+r,v1-r,PI/2]]){const su=cos(a+PI/4)>0?1:-1,sv=sin(a+PI/4)>0?1:-1,e=.0004;angoli.via.push([su>0?cu+e:cu-r-e,su>0?cu+r+e:cu-e,sv>0?cv+e:cv-r-e,sv>0?cv+r+e:cv-e])
      for(const d of righe){const q=r-d;if(q<.002)continue;const n=max(2,ceil(q*PI/2/.009));for(let k=1;k<n;k++)angoli.punti.push([cu+q*cos(a+PI/2*k/n),cv+q*sin(a+PI/2*k/n)])}angoli.punti.push([cu+su*(r-.004),cv+sv*(r-.004)])}
    return {h,angoli,us:righe.flatMap(d=>[u0+d,u1-d]),vs:righe.flatMap(d=>[v0+d,v1-d])}}
  const unite=(a,b)=>[...b,...a.filter(x=>!b.some(y=>abs(x-y)<.012))],preme=(S,c,fuori)=>K.onda(S,c.h,fuori,[c.us[0],c.vs[0]])
  for(const s of [1,-1])K.parola(m,(u,v)=>{const p=W(-.916-s*u,pq(1.049+v));return {p:[s*p[0],p[1],p[2]],n:[s,.01,0]}},'RIDGEBACK',.040,full?[[50,.11,.0006],[2,0,.0026]]:[[2,0,.0020]],{penna:.21,passoL:.30,largo:1.12})
  mirror(()=>{
    // front wing: side and top out of one sheet
    const pa=arcoP(ZA,.025).map(([z,y,r])=>[z,pv(y),r])
    lastra(m,W,giro([[-2.03,pv(.70)],[-2.03,pv(1.096),.006],[-2.053,pv(1.096)+.016,.012],[-2.080,pv(1.096)+.050,.014],[-2.080,PF.L,.012],[-.633,PF.L,.006],[-.633,pv(.615),.012],[pa[3][0],pv(.615),.012],pa[2],pa[1],[pa[0][0]+.03,pv(.70),.02]],{r:.012}),{fuori:DX,vs:PF.nodi,mf:(z,v)=>z<-2.025&&v>pv(1.09)?0:19,maglia:[.07,.06],orli:[.014,.036],fitte:.03})
    // doors, each with its field, the rubber in the gap and round the pane
    const porte=[
      [[[-.625,.615],[.288,.615],[.288,1.722],[-.418,1.722,.03],[-.574,1.2,.06],[-.625,1.155,.03]],[[-.512,1.222],[.236,1.222],[.236,1.672],[-.368,1.672]],campo(-.505,.218,yv(.668),yv(.938)),-.625,.288],
      [[[.297,.615],...lungo(arcoP(ZP,.046),.3,1.036,.615),[1.036,1.722],[.297,1.722]],[[.352,1.222],[.982,1.222],[.982,1.672],[.352,1.672]],campo(.398,.742,yv(.668),yv(.938)),.297,1.036]]
    for(const [o,w,c,za,zb] of porte){const buco=G(w,.045),b=G(o,.026);lastra(m,preme(F,c,DX),b,{...fi,vs:unite(FI.nodi,c.vs),us:unite(linee(za,zb,.09),c.us),holes:[buco],maglia:[.09,.07],orli:[.014,.036],fitte:.03,angoli:c.angoli});vetro(m,F,buco,{fuori:DX,vs:FI.nodi,cordone:null});K.guarnizione(m,F,buco,{fuori:DX,k:.9})
      if(full)cordone(m,F,b,[[-.0008,-.0065],[.0012,-.0050],[.0034,-.0060],[.0040,-.015]],40,{fuori:DX})}
    // quarter panel, its window
    const buco=G([[1.1,1.222],[1.838,1.222],[1.838,1.672],[1.1,1.672]],.045)
    lastra(m,K.onda(F,K.onde(.00035,.42,5),DX,[1.3,.5]),G([[1.045,1.722],...lungo(arcoP(ZP,.046),1.045,9,.66),[1.895,.66],[1.895,1.722]],.02),{...fi,holes:[buco],maglia:[.07,.06],orli:[.014,.036],fitte:.03});vetro(m,F,buco,{fuori:DX,vs:FI.nodi,cordone:null});K.guarnizione(m,F,buco,{fuori:DX,k:.9})
    // dark behind the gaps
    lastra(m,F,G([[-.66,.6],[ZP-.6,.6],[.8,.9],[1.05,1.05],[1.05,1.19],[-.66,1.19]],.02),{...fi,w:-.03,r:0,giu:0,m:19,maglia:.3})
    for(const [z0,z1,y0] of [[.27,.315,1.1],[1.02,1.062,.868],[1.875,1.915,1.1]])lastra(m,F,G([[z0,y0],[z1,y0],[z1,1.735],[z0,1.735]],.004),{...fi,w:-.022,r:0,giu:0,m:19,maglia:.4})
    lastra(m,F,G([[-.64,1.12],[-.56,1.12],[-.385,1.735],[-.44,1.735]],.004),{...fi,w:-.022,r:0,giu:0,m:19,maglia:.4})
    lastra(m,F,G([[-.44,1.69],[1.92,1.69],[1.92,1.74],[-.44,1.74]],.004),{...fi,w:-.022,r:0,giu:0,m:19,maglia:.4})
    // flares of grained plastic, bolted through, a rubber lip where they meet the paint
    for(const zc of [ZA,ZP]){
      const a=arcoP(zc,.028),prof=rett(-.036,-.03,.036,.098,.017)
      tubo(m,a.map(([z,y,r],i)=>[.862,i%3?y:.505,z,r]),0,26,{su:DX,prof})
      passaruota(m,via(arcoP(zc,.004)),.872,zc<0?.43:.5)
      if(full){const p=via(a);for(let k=0;k<9;k++){const [z,y]=p.at(p.L*(k+.5)/9);tornio(m,[.9545,y,z],DX,[{p:[[.0150,.0058],[.0125,.0040],[.0120,-.001]],m:19}],{seg:14});K.bullone(m,[.9590,y,z],DX,.013,{mat:51,f:26,gira:k*2})}
        const q=via(arcoP(zc,.0655));tubo(m,q.nodi.map(s=>q.at(s)).map(([z,y])=>[X(max(.51,y))+.0008,max(.51,y),z]),.0042,40,{seg:6,R:0})}
    }
    // sill, side step on brackets, with rubber strips and its bolts
    blocco(m,[.80,.563,-.04],[.045,.045,.8],.012,43)
    blocco(m,[.888,.432,-.03],[.068,.019,.79],.014,26)
    for(const x of [.85,.875,.9,.925])blocco(m,[x,.4515,-.03],[.0055,.0025,.74],.002,40,{n:1})
    for(const z of [-.68,-.03,.62]){blocco(m,[.83,.47,z],[.055,.05,.018],.008,43);if(full)for(const x of [.8625,.9125])K.bullone(m,[x,.4508,z],SU,.011,{mat:36,f:26,rond:false,gira:x*40})}
    // hinges, bolted from outside
    for(const z of [-.629,.2925])for(const y of [.772,1.083])K.cerniera(m,[X(y)+.0008,y,z],DX,{asse:SU,h:.074,ala:.050,r:.0098,sp:.006,mat:51,nodi:3,viti:2,f:0,dv:.0115})
    // fuel flap in its ring, with a lock
    {const o={...fi,w:.0015,r:.003,giu:.006,maglia:.1};lastra(m,F,tondo(1.62,yv(1.085),.062,40),o);cordone(m,F,tondo(1.62,yv(1.085),.0655,40),[[-.0035,-.004],[-.003,.0004],[.003,.0004],[.0035,-.004]],40,{fuori:DX});K.serratura(m,[X(1.085)+.0016,1.085,1.588],DX,{r:.0085,mat:51})}
    // door handles: paddles in a frame
    for(const z of [.1560,.9060])K.paletta(m,[X(1.075)+.0006,1.0745,z],DX,{su:SU,w:.110,h:.042,mat:51,conca:2,f:0,chiave:-1})
    // mirror on its arm, a lamp of the indicator in its cap
    pezzo('mirror*',()=>{blocco(m,[X(1.243)+.005,1.243,-.533],[.0085,.034,.023],.006,51);tubo(m,[[.858,1.243,-.533],[.925,1.262,-.524,.03],[.992,1.300,-.502]],0,51,{su:SU,prof:K.sez(-.013,-.010,.013,.010,.005)})
      blocco(m,[1.045,1.325,-.495],[.062,.1,.034],.024,26,{n:full?5:2});blocco(m,[1.045,1.325,-.4615],[.0535,.0885,.003],.0018,51,{n:1});blocco(m,[1.045,1.325,-.4592],[.0505,.0855,.0014],.001,5,{n:1});K.lucciola(m,[1.045,1.292,-.5290],AVANTI,{w:.060,h:.011,sp:.006,lente:13,base:26,viti:false,f:26})})
    // side markers
    {const p=W(-1.93,pv(1.050));K.lucciola(m,[p[0]+.0006,1.050,-1.93],DX,{w:.082,h:.027,sp:.012,lente:13,base:51,f:0})}
    // rear corner post with its three round lamps: rings of prisms under a dark bezel
    const T=angolare(y=>{const q=.0053*passo(.9895,.9970,y);return [[X(y),1.904],[X(y),1.985-q,.045],[.748,1.985-q]]},1.0)
    lastra(m,T,giro([[0,.66],[T.L,.66],[T.L,1.722],[0,1.722]],{r:.008}),{fuori:[1,0,1],us:T.nodi,vs:FI.nodi.map(v=>FI.at(v)[1]),freccia:full?.00022:.0016,fitte:.02});blocco(m,[.80,.662,1.93],[.046,.028,.04],.004,19,{n:1})
    pezzo('lampR*',()=>{blocco(m,[.803,.965,1.994],[.0455,.162,.022],.013,51,{n:full?4:2})
      for(const [y,mm] of [[1.070,8],[.965,9],[.860,13]]){const r=.0345,N=6,q=[];for(let k=N;k>0;k--){const a=r*k/N,h=.0118-.0050*(k/N)**2;q.push([a,h-.0006],[a-r*.36/N,h+.0011],[a-r*.80/N,h+.0001])}
        tornio(m,[.803,y,2.016],DIETRO,[{p:[[.0410,-.004],[.0410,.0045],[.0390,.0080],[.0362,.0076],[.0347,.0042]],m:2},{p:full?[...q,[0,.0126]]:[[r,.006],[r*.6,.010],[0,.0122]],m:mm}],{seg:full?40:18});if(full)for(let k=0;k<3;k++){const a=2*PI*k/3+.5;K.vite(m,[.803+.0375*cos(a),y+.0375*sin(a),2.0234],DIETRO,.0027,{mat:36,q:k})}}})
    K.lucciola(m,[.803,.768,1.9852],DIETRO,{w:.050,h:.022,sp:.007,lente:29,base:51,viti:false,f:0})
    // tow hooks with their shackle bolts, fog lamps let into the bumper
    tubo(m,[[.34,.53,-2.2],[.34,.50,-2.27,.02],[.34,.55,-2.29,.02],[.34,.57,-2.215]],.0125,16,{seg:14});blocco(m,[.34,.550,-2.2235],[.030,.036,.0045],.003,43);if(full)for(const x of [-.019,.019])K.bullone(m,[.34+x,.572,-2.228],AVANTI,.013,{mat:36,f:43})
    tornio(m,[.60,.592,-2.222],AVANTI,[{p:[[.058,-.02],[.058,.006],[.054,.010],[.048,.007],[.046,.001]],m:57},{p:[[.046,.001],[.034,-.012],[.016,-.018]],m:55},{p:[[.016,-.018],[.016,-.004],[.011,.001],[0,.003]],m:10}],{seg:full?36:18});if(full)for(const q of [.8,2.4,3.9,5.5])K.vite(m,[.60+.0525*cos(q),.592+.0525*sin(q),-2.2316],AVANTI,.0030,{mat:36,q})
    tubo(m,[[.36,.545,2.09],[.36,.50,2.15,.02],[.36,.55,2.175,.02],[.36,.575,2.09]],.0125,16,{seg:14})
    // mud flaps on a strip of aluminium
    for(const [n,z,y0,y1] of [['flapF*',ZA+.507,.250,.515],['flapR*',ZP+.505,.262,.530]])pezzo(n,()=>{K.falda(m,[.845,y1,z+.0032],.108,y1-y0,{spess:.0064,r:.020,piega:.010,onda:.002});blocco(m,[.845,y1-.018,z+.0050],[.106,.015,.0018],.001,49,{n:1});if(full)for(const x of [.765,.845,.925])K.bullone(m,[x,y1-.018,z+.0068],DIETRO,.012,{mat:36,f:49,rond:false,gira:x*9})})
  })
  // front mask with its opening
  const M=angolare(y=>[[-X(y)+.013,-2.038],[-X(y)+.013,-2.09,.036],[X(y)-.013,-2.09,.036],[X(y)-.013,-2.038]],.9),c=M.L/2,ap=giro([[c-.765,.752],[c+.765,.752],[c+.765,1.036],[c-.765,1.036]],{r:.075})
  lastra(m,M,giro([[0,.70],[M.L,.70],[M.L,1.098],[0,1.098]],{r:.01}),{holes:[ap],fuori:AVANTI,us:M.nodi,vs:FI.nodi.map(v=>FI.at(v)[1]).filter(y=>y>.72&&y<1.08),giu:.045,r:.006,mf:19,freccia:full?.00025:.0016,fitte:.02})
  cordone(m,M,stretto(ap,-.004),[[-.012,-.03],[-.012,.001],[-.009,.004],[-.002,.004],[.001,.0015]],51,{fuori:AVANTI})
  lastra(m,piano([0,0,-2.046],[1,0,0],SU),rett(-.80,.73,.80,1.06,.05),{fuori:AVANTI,r:0,giu:0,m:3,maglia:.3});lastra(m,piano([0,0,-2.0465],[1,0,0],SU),rett(-.462,.768,.462,1.020,.01),{fuori:AVANTI,r:0,giu:0,m:68,maglia:.3})
  // grille: three broad slats before a fine upright grid; the name in satin metal on a dark edge
  pezzo('grille',()=>{for(let x=-.462;x<=.4621;x+=lite?.044:.022)blocco(m,[x,.894,-2.054],[.0032,.137,.009],.002,51,{n:1,facce:'xXz'})
    for(const y of [.798,.99])blocco(m,[0,y,-2.076],[.487,.0165,.016],.007,26)
    blocco(m,[0,.894,-2.080],[.487,.044,.018],.009,26);K.parola(m,(u,v)=>({p:[-u,.894+v,-2.0981],n:AVANTI}),'RIDGEBACK',.049,full?[[51,.09,.0004],[50,0,.0034]]:[[50,0,.0030]],{penna:.20,passoL:.52,largo:1.18})
    if(full)for(const s of [-1,1])for(const y of [.798,.878,.910,.99])K.vite(m,[s*.472,y,y>.8&&y<.95?-2.0981:-2.0921],AVANTI,.0038,{mat:36,f:26,q:y*30*s})})
  mirror(()=>pezzo('lampF*',()=>faro(m,[.628,.894,-2.05],.128,full)))
  // bonnet: a raised middle between two ridges
  const yb=(x,z)=>1.127+.012*passo(-2.05,-.8,z)+.026*(1-passo(.27,.345,abs(x)))*passo(-2.0,-1.86,z)-.012*(x/.7)**2,us=[0,.06,.12,.18,.23,.262,.275,.287,.299,.311,.323,.335,.35,.4,.46,.52,.6,.67].flatMap(v=>v?[-v,v]:[0]),zs=[-2.05,-2.025,-2.0,-1.98,-1.96,-1.94,-1.92,-1.9,-1.88,-1.86,-1.83,-1.75,-1.6,-1.45,-1.3,-1.21,-1.165,-1.12,-1.075,-1.03,-.985,-.94,-.895,-.85,-.79],BO=(x,z)=>[x,yb(x,z),z]
  const sfiati=[-1,1].map(s=>rett(s*.5-.09,-1.13,s*.5+.09,-.9,.02))
  lastra(m,BO,giro([[-.697,-2.082,.03],[.697,-2.082,.03],[.697,-.772],[-.697,-.772]],{r:.022}),{r:.016,giu:.042,k:5,us,vs:zs,maglia:[.03,.03],holes:sfiati,mf:(x,z)=>abs(abs(x)-.5)<.13&&z>-1.2&&z<-.84?51:0})
  sfiati.forEach((v,i)=>{const s=i?1:-1
    // An insert of black plastic lies over the edge of the vent, its wall goes down into the pocket; a sloping ledge runs round inside it and the slats end in that slope. (They ended before the painted roll
    // of the opening: from the seat a row of bright teeth. Then they ended at the bare wall, and steep: with snow on them their ends stood there as a flight of stairs. They lie in the slope of the bonnet, all in one plane.)
    cordone(m,BO,v,[[-.0150,-.0240],[-.0147,-.0152],[-.0082,-.0062],[-.0068,-.0054],[-.0036,-.0052],[-.0025,-.0043],[-.0025,-.0005],[-.0008,.0024],[.0025,.0034],[.0165,.0034],[.0190,.0022],[.0200,-.0008]],26,{fuori:SU})
    lastra(m,(x,z)=>[x,yb(x,z)-.021,z],rett(s*.5-.092,-1.132,s*.5+.092,-.898,.02),{r:0,giu:0,m:19,maglia:.3});const pe=-Math.atan((yb(.5,-.9)-yb(.5,-1.13))/.23);for(let k=0;k<7;k++){const z=-1.112+k*.0325;blocco(m,[s*.5,yb(.5,z)-.0120,z],[.0895,.0022,.0140],.002,51,{R:gira(pe),n:1,facce:'YzZ'})}
    if(full)for(const a of [-1,1])for(const z of [-1.1395,-1.015,-.8905])K.vite(m,[s*.5+a*(z===-1.015?.0995:.078),yb(s*.5+a*.09,z)+.0036,z],SU,.0036,{mat:36,f:26,q:z*20+a})
    // rubber latches at the front corners, their hook
    blocco(m,[s*.62,yb(.62,-1.955)+.0030,-1.945],[.023,.003,.066],.0025,51,{n:1});blocco(m,[s*.62,yb(.62,-1.96)+.0095,-1.955],[.0155,.0058,.044],.005,40);asta(m,[s*.62-.026,yb(.62,-1.96)+.011,-1.908],[s*.62+.026,yb(.62,-1.96)+.011,-1.908],.0062,47,{seg:12});if(full)K.bullone(m,[s*.62,yb(.62,-1.89)+.0058,-1.889],SU,.011,{mat:36,f:51,rond:false})
    // washer jets
    tornio(m,[s*.215,yb(.215,-.86),-.86],un([0,1,.12]),[{p:[[.0125,-.002],[.0120,.0035],[.0085,.0085],[.0040,.0105],[0,.0108]],m:51}],{seg:14})})
  // dark under the gaps of the bonnet
  for(const s of [-1,1])blocco(m,[s*.70,1.075,-1.41],[.03,.012,.63],.004,19,{n:1});blocco(m,[0,1.066,-2.04],[.70,.012,.03],.004,19,{n:1})
  // cowl with its louvres
  lastra(m,(x,z)=>[x,1.118+.006*(1-(x/.8)**2)+.12*max(0,z+.75)*.2,z],rett(-.852,-.764,.852,-.63,.01),{r:.004,giu:.02,m:26,maglia:[.2,.05]})
  for(let k=0;k<(lite?0:24);k++)blocco(m,[-.52+k*.0452,1.1245,-.728],[.017,.0016,.019],.0012,19,{n:1,facce:'Y'})
  // windscreen frame, its pane in rubber, the wipers, the two stickers every car in this State wears
  const zf=y=>lerp(-.662,-.474,(y-1.168)/(1.742-1.168)),WS=angolare(y=>[[-X(max(y,1.19)),zf(y)+.052+.02*(1.742-y)],[-X(max(y,1.19)),zf(y),.042],[X(max(y,1.19)),zf(y),.042],[X(max(y,1.19)),zf(y)+.052+.02*(1.742-y)]],1.45),cw=WS.L/2
  const pv_=giro([[cw-.752,1.196],[cw+.752,1.196],[cw+.752,1.688],[cw-.752,1.688]],{r:.055})
  lastra(m,WS,giro([[0,1.116],[WS.L,1.116],[WS.L,1.742],[0,1.742]],{r:.006}),{holes:[pv_],fuori:AVANTI,us:WS.nodi,maglia:[.12,.09],freccia:full?.00025:.0016})
  vetro(m,WS,pv_,{fuori:AVANTI,cordone:null});K.guarnizione(m,WS,pv_,{fuori:AVANTI,k:1.15})
  for(const [a,b] of [[-.30,.17],[.25,.70]])K.tergi(m,WS,{perno:[cw+a,1.152],lama:[[cw+a-.045,1.217],[cw+b,1.231]],fuori:AVANTI,k:1.05})
  {const n=un([0,.311,-1]),q=(x,y)=>piu([x,y,zf(y)],n,-.0052);K.targhetta(m,q(.655,1.262),n,.060,.052,{fondo:62,mat:63,righe:3,titolo:12,seme:4,bordo:false});K.targhetta(m,q(.585,1.258),n,.052,.044,{fondo:64,mat:63,righe:2,seme:7,bordo:false})}
  // rain gutter round both sides and the tail, the roof with five swages, rolled down all round
  tubo(m,[[.774,1.7365,-.425],[.774,1.7365,1.984,.05],[-.774,1.7365,1.984,.05],[-.774,1.7365,-.425]],0,0,{su:SU,prof:[[-.010,-.0065],[.017,-.0065],[.0185,-.005],[.0185,.0095],[.0155,.0095],[.0145,-.0005],[-.010,-.0005]].map(p=>[-p[0],p[1]])})
  const oni=[-.46,-.23,0,.23,.46],yr=(x,z)=>1.772+.036*(1-(x/.768)**2)*(1-((z-.752)/1.224)**4)+.0055*oni.reduce((a,o)=>a+(1-passo(.03,.055,abs(x-o))),0)*passo(-.33,-.2,z)*(1-passo(1.7,1.83,z))
  lastra(m,(x,z)=>[x,yr(x,z),z],rett(-.768,-.472,.768,1.976,.055),{r:.034,giu:.052,k:6,us:[...oni.flatMap(o=>[-.068,-.055,-.046,-.0375,-.03,0,.03,.0375,.046,.055,.068].map(d=>o+d)),-.62,.62,-.7,.7],vs:[-.42,-.36,-.33,-.29,-.25,-.2,0,.25,.5,.75,1,1.25,1.5,1.7,1.75,1.79,1.83,1.88,1.93],maglia:[.012,.06]})
  // tailgate: the step of the flank goes on round the corner, a field below it; its glass, hinges, handle, a wiper
  const ct=campo(-.668,.668,.712,.940,.045,.0055),TG0=(x,y)=>[x,y,1.985-.006*((y-1.2)/.5)**2-.0053*passo(.9895,.9970,y)],TG=(x,y)=>{const p=TG0(x,y);p[2]+=ct.h(x,y);return p},vl=rett(-.575,1.235,.575,1.655,.05),passiY=[.9880,.9895,.9915,.9933,.9952,.9970,.9985]
  const bt=rett(-.739,.665,.739,1.722,.028);lastra(m,TG,bt,{holes:[vl],fuori:DIETRO,us:unite(linee(-.739,.739,.13),ct.us),vs:unite(linee(.665,1.722,.13),[...ct.vs,...passiY]),maglia:.1,orli:[.014,.036],fitte:.03,angoli:ct.angoli});vetro(m,TG0,vl,{fuori:DIETRO,cordone:null});K.guarnizione(m,TG0,vl,{fuori:DIETRO,k:1.05});if(full)cordone(m,TG0,bt,[[-.0008,-.0065],[.0012,-.0050],[.0040,-.0060],[.0048,-.015]],40,{fuori:DIETRO})
  lastra(m,piano([0,0,1.955],[1,0,0],SU),rett(-.77,.64,.77,1.23,.02),{fuori:DIETRO,r:0,giu:0,m:19,maglia:.4});for(const s of [-1,1])lastra(m,piano([0,0,1.958],[1,0,0],SU),giro([[s*.70,1.2],[s*.80,1.2],[s*.752,1.722],[s*.70,1.722]],{r:.004}),{fuori:DIETRO,r:0,giu:0,m:19,maglia:.2});lastra(m,piano([0,0,1.958],[1,0,0],SU),rett(-.745,1.69,.745,1.757,.01),{fuori:DIETRO,r:0,giu:0,m:19,maglia:.2})
  for(const y of [.815,1.12])K.cerniera(m,[.7435,y,TG0(.74,y)[2]+.0008],DIETRO,{asse:SU,h:.078,ala:.046,r:.0100,sp:.006,mat:51,nodi:3,viti:2,f:0,dv:.0115})
  K.paletta(m,[-.622,1.052,TG0(0,1.052)[2]+.0006],DIETRO,{su:SU,w:.105,h:.042,mat:51,conca:2,f:0,chiave:1})
  K.parola(m,(u,v)=>{const y=.826+v,x=-.560+u;return {p:[x,y,TG(x,y)[2]],n:DIETRO}},'RIDGEBACK',.0230,full?[[50,.13,.0005],[2,0,.0020]]:[[2,0,.0018]],{penna:.21,passoL:.32,largo:1.1})
  K.tergi(m,TG0,{perno:[.02,1.688],lama:[[-.42,1.600],[-.02,1.612]],fuori:DIETRO,k:.85})
  // spare wheel on its carrier: three legs, the stalk with the lamp over it
  const ruota=new Mesh();gomma(ruota,{R,rim:.216,hw:HW,tipo:'terra',seg:lite?56:80,scrive:['CATSKILL TRAIL','255 70 R17'],ms:62});cerchioRidge(ruota,{rim:.216,hw:HW})
  pezzo('spare',()=>{blocco(m,[.02,1.10,2.006],[.15,.17,.020],.014,51);asta(m,[.02,1.115,2.02],[.02,1.115,2.16],.05,43);if(full)for(const x of [-.105,.145])for(const y of [.955,1.245])K.bullone(m,[x,y,2.026],DIETRO,.017,{mat:36,f:51,gira:x*7+y})
    tubo(m,[[.02,1.24,2.020],[.02,1.50,2.050,.06],[.02,1.560,2.062]],0,51,{su:DIETRO,prof:K.sez(-.011,-.004,.011,.004,.002)});K.lucciola(m,[.02,1.572,2.066],DIETRO,{w:.150,h:.026,sp:.010,lente:8,base:51,viti:false,f:null})
    unisci(m,giraMesh(ruota,gira(0,-PI/2,0),[.02,1.115,2.187]))})
  // rear bumper of steel: step pads, reflectors, reversing lamps, hitch with its chain eyes, socket for the trailer
  const pr=rett(-.062,-.05,.062,.05,.014)
  tubo(m,[[-.925,.592,1.845],[-.85,.592,2.06,.05],[.85,.592,2.06,.05],[.925,.592,1.845]],0,51,{su:SU,prof:pr.map(({p,n})=>({p:[p[1],p[0]],n:[n[1],n[0]]}))});blocco(m,[0,.575,2.14],[.11,.05,.034],.008,43)
  pezzo('plateR',()=>{targa(m,[0,.575,2.178],1);blocco(m,[0,.668,2.156],[.05,.008,.03],.004,51)})
  for(const s of [-1,1]){for(let k=0;k<(full?4:0);k++)blocco(m,[s*(.36+k*.115),.6565,2.06],[.045,.003,.03],.0025,40,{n:1})
    K.lucciola(m,[s*.755,.592,2.1106],DIETRO,{w:.105,h:.030,sp:.006,lente:29,base:51,viti:false,f:51});K.lucciola(m,[s*.505,.592,2.1106],DIETRO,{w:.062,h:.034,sp:.007,lente:10,base:51,f:51});if(full)for(const y of [.565,.619])K.bullone(m,[s*.630,y,2.1102],DIETRO,.014,{mat:36,f:51,gira:y*30})
    if(full)tubo(m,Array.from({length:9},(_,k)=>{const q=PI*k/8;return [s*.078+.017*cos(q),.505-.024*sin(q),2.085]}),.0042,47,{seg:7,R:0})}
  blocco(m,[0,.462,2.06],[.04,.036,.09],.008,43);blocco(m,[0,.462,2.12],[.028,.026,.045],.004,19);if(full){asta(m,[-.052,.462,2.105],[.052,.462,2.105],.0065,47,{seg:10});tornio(m,[.175,.500,2.092],DIETRO,[{p:[[.030,-.02],[.030,.014],[.026,.018]],m:51},{p:[[.0265,.017],[.0265,.021],[.022,.024],[0,.0245]],m:26}],{seg:22})}
  // front bumper, tread plate on top, its plate, the skid plate
  tubo(m,[[-.93,.592,-1.955],[-.80,.592,-2.158,.09],[.80,.592,-2.158,.09],[.93,.592,-1.955]],0,51,{su:SU,prof:rett(-.062,-.072,.062,.072,.018)});pezzo('plateF',()=>{blocco(m,[0,.600,-2.2212],[.175,.050,.0022],.0015,43,{n:1});targa(m,[0,.60,-2.226],-1)})
  blocco(m,[0,.673,-2.115],[.70,.012,.05],.006,33);if(full)K.mandorle(m,(x,z)=>[x,.6852,z],-.685,.685,-2.160,-2.070,{p:.030});if(full)for(const s of [-1,1]){for(const x of [.215,.455])for(const y of [.562,.622])K.bullone(m,[s*x,y,-2.2202],AVANTI,.0145,{mat:36,f:51,gira:x*17+y});for(const x of [.08,.62])K.bullone(m,[s*x,.6852,-2.094],SU,.011,{mat:36,f:33,rond:false,gira:x*9})}
  lastra(m,(x,t)=>[x,.522-t*.62,-2.13+t*.78],rett(-.40,0,.40,.36,.04),{fuori:[0,-.6,-1],r:.005,giu:.012,m:32,maglia:.1,holes:[-.2,0,.2].map(x=>rett(x-.028,.1,x+.028,.2,.026)),mf:32});lastra(m,(x,t)=>[x,.535-t*.62,-2.11+t*.78],rett(-.40,0,.40,.36,.04),{fuori:[0,-.6,-1],r:0,giu:0,m:19,maglia:.3})
  if(full)for(const x of [-.34,-.11,.11,.34])for(const t of [.035,.325])K.bullone(m,[x,.522-t*.62,-2.13+t*.78],un([0,-.78,-.62]),.014,{mat:36,f:32,gira:x*9+t})
  // roof rack: rim, slats, feet, two sand boards strapped down; the light bar before it
  const yk=1.885,ring=piega([[0,yk,-.27],[.70,yk,-.27,.12],[.70,yk,1.86,.12],[-.70,yk,1.86,.12],[-.70,yk,-.27,.12],[0,yk,-.27]]).slice(0,-1)
  pezzo('rack',()=>{tubo(m,ring,.0145,51,{closed:true,seg:full?14:8});tubo(m,ring.map(([x,y,z])=>[x,y-.05,z]),.0095,51,{closed:true,seg:full?10:6})
    for(let k=0;k<11;k++)blocco(m,[0,yk-.047,-.17+k*.193],[.69,.0055,.026],.004,51)
    for(const s of [-1,1])for(const z of [-.12,.45,1.05,1.7]){blocco(m,[s*.745,yk-.075,z],[.009,.05,.022],.005,51,{R:gira(0,0,s*.55)});blocco(m,[s*.78,yk-.123,z],[.013,.016,.026],.005,26);asta(m,[s*.70,yk-.05,z+.07],[s*.70,yk,z+.07],.007,51,{seg:8});if(full)K.bullone(m,[s*.7935,yk-.121,z],[s,0,0],.012,{mat:36,f:26,gira:z})}
    // sand boards: a tray with cleats, eight slots, handles; they lie on the left half of the rack
    for(const j of [0,1]){const xs=-.36,ys=yk-.031+j*.030,z0=.42,z1=1.56,zm=(z0+z1)/2;blocco(m,[xs,ys,zm],[.158,.0095,(z1-z0)/2],.008,64,{n:2});for(const s of [-1,1])blocco(m,[xs+s*.150,ys+.008,zm],[.010,.014,(z1-z0)/2-.03],.007,64,{n:2})
      if(full&&j)for(let k=0;k<13;k++)for(const x of [-.088,-.030,.030,.088])tornio(m,[xs+x,ys+.0092,z0+.12+k*.075],SU,[{p:[[.0135,0],[.0105,.0095],[.0085,.0105],[0,.0100]],m:64}],{seg:6});if(full&&j)for(const z of [z0+.045,z1-.045])blocco(m,[xs,ys+.0096,z],[.070,.0008,.016],.0005,19,{n:1})}
    for(const z of [.62,1.36]){tubo(m,[[-.545,yk-.044,z],[-.532,yk+.030,z,.02],[-.188,yk+.030,z,.02],[-.176,yk-.044,z]],0,63,{su:DIETRO,prof:K.sez(-.0012,-.013,.0012,.013,.0006)});if(full)blocco(m,[-.245,yk+.0345,z],[.021,.0045,.016],.003,47,{n:2})}})
  parts.roofbar=[m.count];barra(m,[0,yk+.004,-.335],.56,full);parts.roofbar.push(m.count)
  // below: floor, frame, axles, tank, exhaust
  telaioRidge(m,{ZA,ZP,TR,full,pezzo})
  pezzo('aerial',()=>K.antenna(m,[.758,1.112,-.79],{l:.62,cade:.05,mat:51,molla:full}))
  // the panels a crash can open or tear off, along the gaps of this mesh (src/scocca.js)
  const pezzi={muso:[0,-9,9,-9,.692,-9,-1.93],coda:[0,-9,9,-9,.657,1.82,9],cofano:[0,-9,.7005,1.1,1.3,-2.0895,-.768],baule:[0,-9,.7435,.66,1.729,1.93,9],portaL:[-1,.7,9,.613,1.729,-.629,.2925],portaR:[1,.7,9,.613,1.729,-.629,.2925],parafL:[-1,.7005,9,.6,1.125,-2.034,-.629],parafR:[1,.7005,9,.6,1.125,-2.034,-.629]}
  Object.assign(parts,P.parti());spezza(m,Object.values(pezzi))
  if(grana.bozza){K.senzaRaggi(m);K.senzaRaggi(ruota)}else{K.buiare(m,{raggi:lite?24:36,taglia:lite?[.25,.16]:[.10,.045],parts});snella(m,parts,lite);K.buiare(ruota,{suolo:false,cielo:false,lungo:.35,raggi:24})}
  // it comes from a dirt road: spray behind the wheels and on the doors, wiped where hands and wipers go; plastic that has gone grey
  const s2=[-1,1];K.vissuto(m,{ruote:[[TR,ZA,R],[TR,ZP,R]],sporco:.34,eta:.06,alto:.40,coperchi:[...s2.flatMap(s=>[[s*.628,.894,-2.092,.108,.20],[s*.60,.592,-2.216,.046,.22]]),...[-.5,-.25,0,.25,.5].map(x=>[x,yk+.004,-.363,.2,0,AVANTI])],colature:s2.map(s=>[[s*.868,.62,-.60],[s*.868,.62,1.0],.04,.20]),extra:(x,y,z,n,mat,o)=>{
    if(mat===1){o.F=n[2]>.6?.09:.05;o.U=0}if(mat===26)o.U=.20+.5*o.U+.20*max(0,n[1]);if(mat===40)o.U=.15+.4*o.U;if(mat===47||mat===5||mat===50)o.U*=.3;if(mat===36)o.U=.10+.4*o.U;if(mat===42)o.U=max(o.U,.42);if(mat===61)o.U=.45;if(mat===34)o.U=max(o.U,.25);if(mat===32||mat===33)o.U=.10+.3*o.U;if(mat===43)o.U+=.08;if(mat===62||mat===64||mat===16){o.U=0;o.F*=.8}
    if(z>1.9&&y<1.15)o.F+=.12*passo(1.15,.6,y);if(y>1.75)o.F*=.6}})
  ruotaVissuta(ruota,{R,rim:.216,sporco:.42,eta:.10})
  grana.fuga=0
  return {body:m,wheel:ruota,header:[TR,R,R,ZP,ZA,1.985],rim:[.216,HW,8],
    shapes:{cabin:{roof:1.80,lip:1.76,glass:-.66,cowl:1.19,start:-.47,end:1.93,hatch:1.98,shoulder:3.4},housing:[.52,.77,1.02,-2.18,-2.04],glass:[1.2,1.70,1.92,1.1,.4],luogo:[1.222,.36,1.16,-.42,1.73,.775],tergi:[-.30,.25].map(x=>[x,1.152,+zf(1.152).toFixed(3),.45,1.42,-.18,-1]),pezzi,...lite?{}:{parts}}}
}
const ombra=w=>occlusion(w,{ground:false,reach:.4,cell:.02,rays:24})
// Round lamp behind a clear cover: ring with four screws, a halo in two halves, a bright bowl, an ounce of a projector above and one below a bar.
function faro(m,[x,y,z],r,full){
  tornio(m,[x,y,z],AVANTI,[{p:[[r,-.01],[r,.040],[r-.004,.046],[r-.011,.046],[r-.016,.041],[r-.018,.03]],m:51},{p:[[r-.018,.03],[r-.022,.012]],m:57},{p:[[r-.022,.012],[r-.05,-.004],[.02,-.02],[0,-.02]],m:55}],{seg:full?72:32})
  if(full)for(const q of [.6,2.55,3.75,5.7])K.vite(m,[x+(r-.0075)*cos(q),y+(r-.0075)*sin(q),z-.0458],AVANTI,.0032,{mat:36,q})
  for(const k of [0,1])tornio(m,[x,y,z],AVANTI,[{p:[[r-.019,.022],[r-.0195,.034],[r-.025,.0375],[r-.0305,.034],[r-.032,.02]],m:10}],{seg:full?60:28,arco:PI-.34,da:.17+k*PI,su:SU})
  blocco(m,[x,y,z-.018],[r-.02,.0085,.017],.004,57)
  for(const k of [1,-1]){tornio(m,[x,y+k*.048,z],AVANTI,[{p:[[.041,-.012],[.041,.018],[.0385,.0215],[.0352,.020],[.0345,.016]],m:57},{p:[[.0345,.016],[.031,.0245],[.020,.0315],[0,.0345]],m:56}],{seg:full?40:18})
    if(full){for(let j=0;j<7;j++){const q=(j-3)*.16+PI/2*k;blocco(m,[x+(r-.043)*cos(q),y+(r-.043)*sin(q),z-.004],[.0012,.0070,.0050],.0006,57,{R:gira(0,0,q-PI/2),n:1})}for(const e of [-1,1]){blocco(m,[x+e*.066,y+k*.036,z-.012],[.014,.017,.008],.004,55);blocco(m,[x+e*.066,y+k*.036,z-.021],[.0085,.0100,.0016],.0010,10,{n:1})}}}
}
// Light bar: finned housing, a row of cells behind one clear cover, end plates with their bolts.
function barra(m,[x,y,z],h,full){
  blocco(m,[x,y,z],[h,.031,.026],.008,51);if(full)for(let k=0;k<6;k++)blocco(m,[x,y-.024+k*.0096,z+.034],[h-.02,.0018,.014],.0015,51,{n:1})
  lastra(m,piano([x,y,z-.0265],[1,0,0],SU),rett(-h+.018,-.0225,h-.018,.0225,.006),{fuori:AVANTI,r:.0015,giu:.004,m:57,maglia:.3})
  const n=full?20:10,d=(2*h-.05)/n;for(let k=0;k<n;k++)for(const j of [-1,1])tornio(m,[x-h+.025+d*(k+.5),y+j*.0105,z-.0275],AVANTI,[{p:[[.0098,0],[.0092,.002],[.0075,.001],[.005,-.0005]],m:55},{p:[[.0055,0],[.004,.0022],[0,.003]],m:10}],{seg:full?14:8})
  for(const s of [-1,1]){blocco(m,[x+s*(h+.004),y,z],[.007,.036,.031],.004,51);if(full)for(const e of [-.020,.020])K.vite(m,[x+s*(h+.011),y+e,z],[s,0,0],.0040,{mat:36,q:e*90});blocco(m,[x+s*(h-.1),y-.03,z+.03],[.02,.02,.05],.006,51);if(full)K.bullone(m,[x+s*(h-.1),y-.0095,z+.062],SU,.012,{mat:36,f:51,rond:false})}
  if(full)K.tubazione(m,[[x-.42,y-.018,z+.040],[x-.43,y-.045,z+.075],[x-.50,y-.066,z+.12]],.0046,{mat:40,capi:null,seg:8,R:.03})
}
function telaioRidge(m,{ZA,ZP,TR,full,pezzo}){
  lastra(m,(x,z)=>[x,.525,z],rett(-.80,-.86,.80,.82,.02),{fuori:GIU,r:.004,giu:.02,m:43,maglia:.3});lastra(m,(x,z)=>[x,.53,z],rett(-.44,-2.0,.44,-.8,.02),{fuori:GIU,r:0,giu:0,m:19,maglia:.4});lastra(m,(x,z)=>[x,.6,z],rett(-.5,.78,.5,1.93,.02),{fuori:GIU,r:0,giu:0,m:43,maglia:.4});lastra(m,(x,z)=>[x,.6,z],rett(-.80,1.84,.80,1.96,.02),{fuori:GIU,r:0,giu:0,m:43,maglia:.4})
  for(const s of [-1,1]){blocco(m,[s*.40,.475,-.05],[.035,.055,2.0],.01,43);if(full)for(let z=-1.75;z<1.9;z+=.30)K.rivetto(m,[s*.4352,.475+(round(z*10)%2?.022:-.022),z],[s,0,0],.0085,{mat:43,ombra:false})}
  for(const z of [-1.95,-.5,.6,1.88])blocco(m,[0,.475,z],[.4,.04,.03],.008,43)
  for(const [z,x] of [[ZA,.16],[ZP,0]]){
    // solid axles: the housing with its bolted cover, coil springs in their seats, dampers in the colour of their maker, trailing arms, a track rod
    asta(m,[-TR+.1,.415,z],[TR-.1,.415,z],.043,34,{seg:22});tornio(m,[x,.415,z],DIETRO,[{p:[[.05,-.14],[.12,-.115],[.15,-.05],[.155,.050],[.155,.064]],m:34},{p:[[.155,.064],[.128,.068],[.115,.098],[.07,.128],[0,.138]],m:34}],{seg:32});tornio(m,[x,.415,z],AVANTI,[{p:[[.06,.135],[0,.14]],m:34}],{seg:16});if(full)for(let k=0;k<10;k++){const q=2*PI*k/10;K.bullone(m,[x+.1415*cos(q),.415+.1415*sin(q),z+.0645],DIETRO,.014,{mat:36,rond:false,gira:q})}
    const g=z<0?.08:0 // (in front clear of the turned tyre)
    for(const s of [-1,1]){tubo(m,[[s*(.5-g*.4),.36,z+(z<0?.05:-.05)],[s*(.43-g*.4),.44,z+(z<0?.72:-.72)]],.026,43,{seg:14});asta(m,[s*(.62-g),.42,z+.1],[s*(.55-g),.84,z+.13],.0125,47,{seg:12});asta(m,[s*(.62-g),.42,z+.1],[s*(.585-g),.63,z+.115],.034,64,{seg:18});if(full){asta(m,[s*(.622-g),.408,z+.0995],[s*(.6165-g),.440,z+.1010],.0365,51,{seg:18});K.fascetta(m,[s*(.5875-g),.615,z+.1140],un([s*-.035,.21,.015]),.034,{mat:51,su:DIETRO})}
      if(full){const e=[];for(let k=0;k<=72;k++){const q=k/72*2*PI*6;e.push([s*.5+.062*cos(q),.47+k/72*.3,z+.062*sin(q)])}tubo(m,e,.0085,43,{seg:7,R:0});tornio(m,[s*.5,.462,z],SU,[{p:[[.078,-.012],[.078,.006],[.040,.010]],m:43}],{seg:20})}}
    asta(m,[-.52,.385,z+(z<0?-.13:.15)],[.46,.365,z+(z<0?-.13:.15)],.0165,43,{seg:12})
  }
  tubo(m,[[-.1,.44,-1.2],[-.1,.44,-.5],[0,.42,.1],[0,.43,1.2]],.03,43,{seg:14});if(full)for(const z of [-.48,.12])tornio(m,[z<0?-.1:0,z<0?.44:.42,z],DIETRO,[{p:[[.03,-.05],[.052,-.045],[.052,.045],[.03,.05]],m:34}],{seg:18})
  blocco(m,[-.04,.45,-.25],[.2,.1,.22],.04,32);blocco(m,[-.52,.46,.45],[.2,.08,.36],.03,26);if(full)for(const z of [.22,.66])tubo(m,[[-.725,.53,z],[-.725,.378,z,.03],[-.315,.378,z,.03],[-.315,.53,z]],0,36,{su:DIETRO,prof:K.sez(-.0015,-.014,.0015,.014,.0007)})
  // exhaust: pipe, muffler, tail with an open end
  tubo(m,[[.26,.42,-1.1],[.26,.40,.1],[.56,.42,.35,.1],[.58,.42,.6]],.027,42,{seg:14,R:.1});asta(m,[.6,.45,.3],[.6,.45,.78],.075,42,{seg:28});if(full)for(const z of [.315,.765])tornio(m,[.6,.45,z],DIETRO,[{p:[[.075,-.006],[.079,-.004],[.079,.004],[.075,.006]],m:42}],{seg:28})
  pezzo('tipR',()=>{tubo(m,[[.6,.45,.78],[.60,.53,1.0,.1],[.60,.66,1.35,.12],[.62,.44,1.72,.1],[.62,.42,1.975]],.027,42,{seg:16,R:.1})
    tornio(m,[.62,.42,2.035],DIETRO,[{p:[[.0275,-.075],[.0325,-.066],[.0330,-.004],[.0322,.0006],[.0308,.0012],[.0296,-.001]],m:61},{p:[[.0296,-.001],[.0290,-.050]],m:19},{p:[[.0290,-.050],[0,-.050]],m:19}],{seg:full?30:14})})
}
// ------------------------------------------------------------------ PLOW
// Stripes at 45 degrees that climb to the middle: the tail of a road crew's truck.
function frecce(m,S,x0,x1,y0,y1,w,ma,mb){
  const taglia=(P,a,b,c)=>{const o=[];P.forEach((p,i)=>{const q=P[(i+1)%P.length],d=a*p[0]+b*p[1]-c,e=a*q[0]+b*q[1]-c;if(d>=0)o.push(p);if(d*e<0){const t=d/(d-e);o.push([lerp(p[0],q[0],t),lerp(p[1],q[1],t)])}});return o}
  const xm=(x0+x1)/2;for(const s of [-1,1])for(let k=-20;k<40;k++){
    let P=[[0,k*w],[2,k*w-2],[2,(k+1)*w-2],[0,(k+1)*w]].map(([a,b])=>[a,b+y0])
    P=taglia(P,0,1,y0);P=taglia(P,0,-1,-y1);P=taglia(P,-1,0,-(x1-xm));if(P.length<3)continue
    const v=P.map(([a,b])=>m.vert(S(xm+s*a,b),DIETRO,k&1?ma:mb));for(let i=1;i<v.length-1;i++)s>0?m.idx.push(v[0],v[i],v[i+1]):m.idx.push(v[0],v[i+1],v[i])
  }
}
const foglia=(a,b)=>[[-a,-b],[a,-b],[a,b],[-a,b]] // leaf of a spring
const molla=(m,a,b,r,giri,d,mat)=>{const n=giri*10,X=un(meno(b,a)),t=un(cr(X,abs(X[1])<.9?SU:DX)),s=cr(X,t),p=[];for(let k=0;k<=n;k++){const q=2*PI*giri*k/n;p.push(piu(piu(piu(a,meno(b,a),k/n),t,r*cos(q)),s,r*sin(q)))}tubo(m,p,d,mat,{seg:6,R:0})}
// (the truck itself: tools/carrozze-11.mjs)
// ------------------------------------------------------------------ BUS
export function bus({lite=false}={}){
  grana.k=lite?.5:1;grana.fuga=19
  const m=new Mesh(),R=.52,ZA=-4.02,ZP=1.90,TA=1.02,TP=.93,full=!lite,{pezzo,mirror:doppio,parti}=K.pezzi(m),parts={},ZF=-3.42,ZB=5.15
  const chiodo=(S,u,v,f,r=.0058,mat=0,h=0)=>{const q=telaio(S,u,v,segno(S,u,v,f));K.rivetto(m,h?piu(q.p,q.n,h):q.p,q.n,r,{f:mat,mat,ombra:!h})}
  // Section of the body from the right skirt over the roof to the left one; the
  // ends of the shell bend round onto the front and the rear wall.
  const mezza=[[1.198,.68],[1.222,1.40,4],[1.207,2.66,.27],[1.0,2.985,.30]],SEZ=via([...mezza,[0,3.06,9],...[...mezza].reverse().map(([x,y,r])=>[-x,y,r])],{max:.1}),yv=quota(via([...mezza,[0,3.06]]))
  const TL=via([[ZF,.17],[ZF,0,.12],[ZB,0,.13],[ZB,.17]],{max:.3}),dr=TL.T.reduce((a,b)=>b.l>a.l?b:a),tz=z=>dr.s+(z-dr.a[0]),t0=.012,t1=TL.L-.012
  const pend=y=>.27*max(0,y-1.62)/1.24,Q=([x,y,z])=>[x,y,z+pend(y)*(1-passo(-3.35,-2.35,z))]
  const lato=s=>{const [x,y]=SEZ.at(s),[a,b]=SEZ.at(s+1e-4),[c,d]=SEZ.at(s-1e-4),l=hypot(a-c,b-d);return {x,y,nx:(b-d)/l,ny:-(a-c)/l}}
  const memo=new Map(),latoM=s=>{let v=memo.get(s);if(!v){if(memo.size>2e5)memo.clear();memo.set(s,v=lato(s))}return v}
  const G=sg=>(s,t)=>{const p=latoM(s),[z,i]=TL.at(t),q=Q([p.x-p.nx*i,p.y-p.ny*i,z]);return sg<0?[-q[0],q[1],q[2]]:q},gd=G(1),gs=G(-1)
  const sv=SEZ.nodi.filter(s=>s<yv(2.5)),A=(y,z)=>[yv(y),tz(z)],anello=(pts,r=.01,lungo=.13)=>giro(pts.map(([y,z,q])=>[yv(y),typeof z==='string'?+z:tz(z),q]),{r,max:lungo})
  const riga=[-3.3,-3.2,-3.1,-3,-2.9,-2.8,-2.7,-2.6,-2.5,-2.4,-2.3]
  const lamiera=(S,ring,o)=>lastra(m,S,ring,{fuori:S===gs?[-1,0,.001]:[1,0,.001],r:.0025,giu:.016,k:1,maglia:[.12,.22],freccia:full?.0009:.002,...o}) // (outward: right or left)
  // ---- roof in five sheets, the seams with a lap; a dark skin below
  const tagli=[t0,tz(-2.52),tz(-.2),tz(2.2),tz(4.62),t1],sR=yv(2.478)
  // (first and last bend down to the face: their outline has its points exactly at the lines inside, else long triangles there broke the reflection into teeth)
  for(let k=0;k<5;k++){
    const a=tagli[k]+(k?.0012:0),b=tagli[k+1]-(k<4?.0012:0),z=SEZ.L-sR,us=SEZ.nodi.filter(s=>s>sR&&s<z),vs=[...TL.nodi,...k%4?[]:linee(-3.3,5.05,.075).map(tz)].filter(t=>t>tagli[k]&&t<tagli[k+1]),cs=us.filter(s=>s>sR+.012&&s<z-.012),rs=[...vs].sort((x,y)=>x-y).filter((t,i,L)=>t>a+.012&&t<b-.012&&(!i||t-L[i-1]>.004))
    lastra(m,gd,k%4?rett(sR,a,z,b,.003):giro([[sR,a],...cs.map(s=>[s,a]),[z,a],...rs.map(t=>[z,t]),[z,b],...[...cs].reverse().map(s=>[s,b]),[sR,b],...[...rs].reverse().map(t=>[sR,t])],{r:.003,max:9}),{fuori:SU,r:.0022,giu:.014,k:2,us,freccia:full?.0009:.002,vs,maglia:k%4?[.05,.3]:[.035,.05]})
  }
  for(const t of tagli.slice(1,5))lastra(m,gd,rett(sR,t-.03,SEZ.L-sR,t+.03,.003),{fuori:SU,r:0,giu:0,w:-.012,m:19,us:SEZ.nodi,vs:[t],maglia:[.05,.05]})
  if(full)for(const t of tagli.slice(1,5))for(const d of [-.015,.015])for(let s=sR+.07;s<SEZ.L-sR-.05;s+=.105)chiodo(gd,s,t+d,SU)
  if(full)for(const s of [sR+.012,SEZ.L-sR-.012])for(let z=-2.44;z<4.55;z+=.12)if(tagli.every(t=>abs(tz(z)-t)>.03))chiodo(gd,s,tz(z),SU,.005)
  // ---- flanks
  const finestre=Array.from({length:9},(_,k)=>-2.47+k*.81),arco=(d=0)=>[[ZP-.62-d,.70],[ZP-.53-d,1.105+d,.40+d],[ZP+.53+d,1.105+d,.40+d],[ZP+.62+d,.70]]
  for(const [S,sg] of [[gd,1],[gs,-1]]){
    const f={fuori:[sg,0,.001]},w1=K.onde(.0011,.55,sg>0?4:9),w2=K.bolli(sg>0?[[yv(1.17),tz(.05),.07,.0022],[yv(1.50),tz(3.35),.05,.0016]]:[[yv(.86),tz(-1.35),.06,.0026],[yv(1.19),tz(3.9),.08,.0020]]),Sw=full?K.onda(S,(u,v)=>w1(u,v)*passo(yv(1.735),yv(1.66),u)+w2(u,v),f.fuori,[yv(1.2),tz(-1)]):S
    // band of windows: posts of sheet, black frames, two sashes
    const buchi=finestre.map(z=>anello([[1.80,z],[1.80,z+.70],[2.415,z+.70],[2.415,z]],.045,.35))
    lamiera(S,anello([[1.742,-2.532],[1.742,4.80],[2.474,4.80],[2.474,-2.532]],.004),{holes:buchi,us:sv,maglia:[.12,.2],m:0})
    lastra(m,S,anello([[1.765,-2.505],[1.765,4.745],[2.45,4.745],[2.45,-2.505]],.06),{...f,holes:buchi,w:.0012,r:.0012,giu:.0022,k:1,m:51,us:sv,maglia:[.12,.2]})
    if(full)for(let z=-2.47;z<4.77;z+=.115)for(const y of [1.7535,2.4625])chiodo(S,yv(y),tz(z),f.fuori,.0048)
    finestre.forEach((z,k)=>{const b=buchi[k]
      cordone(m,S,b,[[-.030,-.014],[-.030,.001],[-.027,.0045],[-.002,.0045],[.001,.0015],[.001,-.001]],51,f)
      if(full)cordone(m,S,stretto(b,-.0295),[[-.0050,-.010],[-.0044,-.0045],[-.0016,-.0030],[.0006,-.0045]],40,f)
      lastra(m,S,anello([[2.105,z+.022],[2.105,z+.678],[2.398,z+.678],[2.398,z+.022]],.03,.35),{...f,w:-.008,r:.001,giu:.003,m:1,mb:3,k:1,us:sv,maglia:.4});lastra(m,S,anello([[1.822,z+.022],[1.822,z+.678],[2.10,z+.678],[2.10,z+.022]],.03,.35),{...f,w:-.015,r:.001,giu:.003,m:1,mb:3,k:1,us:sv,maglia:.4})
      tubo(m,[S(yv(2.108),tz(z+.02)),S(yv(2.108),tz(z+.68))],0,51,{su:[sg,0,0],prof:rett(-.013,-.02,.013,.002,.003)});for(const e of [.12,.58]){blocco(m,S(yv(2.128),tz(z+e)),[.004,.010,.03],.003,47,{facce:sg>0?'XyYzZ':'xyYzZ'});if(full){const q=S(yv(2.128),tz(z+e));blocco(m,[q[0]+sg*.005,q[1]-.002,q[2]],[.0035,.0035,.011],.0015,51,{n:1})}}
    })
    // lower side: four sheets, the third with the arch
    const giuS=[-2.532,-.60,1.215,2.585,4.80];for(let k=0;k<4;k++){const a=giuS[k]+.0012,b=giuS[k+1]-.0012,ring=k===2?anello([[.70,a],...arco().map(([z,y,r])=>[y,z,r]),[.70,b],[1.736,b],[1.736,a]],.004):anello([[.70,a],[.70,b],[1.736,b],[1.736,a]],.004);lamiera(Sw,ring,{us:sv,maglia:full?[.10,.13]:[.12,.3],fuori:[sg,0,.001],freccia:.002})
      if(full)for(const t of [tz(a)+.016,tz(b)-.016])for(let y=.76;y<1.72;y+=.078)if([1.665,1.325,.985,.735].every(q=>abs(q-y)>.044)&&!(k===2&&y<1.2&&abs(t-tz(ZP))<.7))chiodo(Sw,yv(y),t,f.fuori)}
    lastra(m,S,anello([[.72,-2.6],[.72,ZP-.64],[1.14,ZP-.55],[1.14,ZP+.55],[.72,ZP+.64],[.72,4.9],[1.80,4.9],[1.80,-2.6]],.004),{...f,r:0,giu:0,w:-.013,m:19,us:sv,maglia:.5})
    // rear quarter, bent onto the rear wall
    lastra(m,S,giro([[yv(.90),tz(4.803)],[yv(2.474),tz(4.803)],[yv(2.474),t1],[yv(.90),t1]],{r:.004,max:.09}),{...f,r:.0035,giu:.016,k:2,us:sv,vs:TL.nodi,maglia:[.12,.05]})
    // rub rails: black, pressed with two beads
    const pro=[[-.034,0],[-.034,.008],[-.030,.016],[-.022,.0165],[-.016,.012],[-.006,.012],[0,.0165],[.006,.012],[.016,.012],[.022,.0165],[.030,.016],[.034,.008],[.034,0]]
    for(const [y,tratti] of [[1.665,[[-2.50,5.03]]],[1.325,[[-2.50,5.03]]],[.985,[[-2.50,ZP-.60],[ZP+.60,5.03]]],[.735,[[-2.50,ZP-.66],[ZP+.66,4.78]]]])for(const [a,b] of tratti){
      const path=[];for(const z of linee(a,b,1.2))path.push(z);const n=path.length,rows=path.map((z,i)=>({p:A(y,z),n:[1,0]}));cordone(m,S,rows,pro,51,{...f,closed:false});if(full)for(let z=a+.09;z<b-.05;z+=.205)chiodo(S,yv(y),tz(z),f.fuori,.0066,51,.0118)
      for(const z of [a,b])blocco(m,S(yv(y),tz(z)),[.0165,.034,.006],.003,51,{facce:(sg>0?'XyY':'xyY')+(z===a?'z':'Z')})}
    // drip rail over the windows
    const orlo=linee(-3.2,4.98,.6).map(z=>S(yv(2.487),tz(z)));tubo(m,orlo,0,0,{su:[sg,0,0],R:0,prof:[[-.007,-.004],[.007,-.004],[.007,.016],[.003,.016],[.002,.004],[-.007,.004]]})
    // lip of the arch, its box
    tubo(m,arco(.004).map(([z,y,r])=>[sg*1.219,y,z,r]),0,40,{su:[sg,0,0],prof:rett(-.016,-.03,.016,.012,.006)});const pw=m.count;passaruota(m,via(arco(-.002)),1.2,.50);if(sg<0)specchioSolo(m,pw)
    // tape along the floor, letters
    for(const [a,b] of [[-2.48,ZP-.64],[ZP+.64,4.76]])lastra(m,Sw,anello([[.835,a],[.835,b],[.868,b],[.868,a]],.003),{...f,w:.001,r:0,giu:0,m:28,maglia:full?.13:.25})
    const o={fuori:[sg,0,0],m:63,su:.0012};const SL=(z,y)=>Sw(yv(y),tz(z)),scritta=K.scrivo;scritta(m,SL,'NORTH RIVER CENTRAL SCHOOL DISTRICT',[1.12,1.495],.125,{...o,dir:-sg,penna:.17,passoL:.2,largo:.92});scritta(m,SL,'47',[4.35,1.495],.15,{...o,dir:-sg,penna:.18});scritta(m,SL,'47',[sg>0?-2.05:-1.45,1.495],.15,{...o,dir:-sg,penna:.18})
    for(const [z,mm] of [[-2.42,13],[1.0,13],[4.93,7]])if(full)K.lucciola(m,S(yv(1.165),tz(z)),[sg,0,0],{w:.078,h:.034,sp:.016,lente:mm,base:51});else blocco(m,S(yv(1.165),tz(z)),[.014,.02,.045],.008,mm,{n:1});
    // fuel door between the rails
    if(sg>0){const d=anello([[1.055,.38],[1.055,.66],[1.265,.66],[1.265,.38]],.02);lastra(m,S,d,{...f,w:.002,r:.003,giu:.006,maglia:.2});cordone(m,S,stretto(d,-.004),[[-.0035,-.003],[-.003,.0004],[.003,.0004],[.0035,-.003]],19,f);K.cerniera(m,S(yv(1.16),tz(.665)),[1,0,0],{asse:SU,h:.13,ala:.020,mat:0,viti:3,lati:[1,-1],r:.006});K.serratura(m,S(yv(1.16),tz(.405)),[1,0,0],{r:.012,mat:47})
      K.targhetta(m,S(yv(1.005),tz(.52)),[1,0,0],.10,.030,{fondo:62,mat:63,righe:2,seme:8,bordo:false})}
  }
  // ---- front corners: the folding door on the right, the driver's window on the left
  const angolo=[[.70,-2.562],[.70,-2.534],[2.474,-2.534],[2.474,String(t0)],[1.0,String(t0)],[1.0,-3.338],[.70,-3.338],[.70,-3.292],[2.375,-3.292,.04],[2.375,-2.562,.04]]
  lamiera(gd,anello(angolo,.004),{us:sv,vs:[...TL.nodi.filter(t=>t<tz(-3.2)),...riga.map(tz)],maglia:[.12,.05]})
  lastra(m,gd,anello([[.66,-3.3],[.66,-2.55],[2.40,-2.55],[2.40,-3.3]],.004),{fuori:DX,r:0,giu:0,w:-.045,m:19,us:sv,vs:riga.map(tz),maglia:.4})
  for(const [a,b] of [[-3.284,-2.931],[-2.923,-2.570]]){
    const v1=anello([[.86,a+.055],[.86,b-.055],[1.60,b-.055],[1.60,a+.055]],.03),v2=anello([[1.68,a+.055],[1.68,b-.055],[2.30,b-.055],[2.30,a+.055]],.03)
    lastra(m,gd,anello([[.655,a],[.655,b],[2.366,b],[2.366,a]],.018),{fuori:DX,holes:[v1,v2],w:-.012,r:.005,giu:.026,m:51,us:sv,vs:riga.map(tz),maglia:[.12,.07]});for(const v of [v1,v2]){vetro(m,gd,v,{fuori:DX,w:-.020,cordone:null,us:sv,vs:riga.map(tz)});K.guarnizione(m,K.onda(gd,()=>-.0125,DX,[yv(1.2),tz(-2.9)]),v,{fuori:DX,k:.9})}
    if(full)for(const y of [.74,1.64,2.335])for(const e of [a+.02,b-.02])K.vite(m,gd(yv(y),tz(e)).map((v,i)=>i?v:v-.0118),DX,.0055,{mat:47,q:y*7+e})
  }
  tubo(m,linee(.67,2.35,.14).map(y=>gd(yv(y),tz(-2.927)).map((v,i)=>i?v:v-.012)),0,40,{su:DX,R:0,prof:rett(-.0085,-.012,.0085,.006,.005)})
  if(full)for(const [z,l] of [[-3.314,-1],[-2.548,1]])for(const y of [.86,1.50,2.18]){const a=gd(yv(y-.05),tz(z)),b=gd(yv(y+.05),tz(z));K.cerniera(m,gd(yv(y),tz(z)).map((v,i)=>i?v:v+.001),DX,{asse:un(meno(b,a)),h:.115,ala:.022,mat:0,nodi:3,viti:2,lati:[l],r:.0062})}
  const gv=anello([[1.80,-3.215],[1.80,-2.62],[2.40,-2.62],[2.40,-3.215]],.05);lamiera(gs,anello([[.70,-3.338],[.70,-2.534],[2.474,-2.534],[2.474,String(t0)],[1.0,String(t0)],[1.0,-3.338]],.004),{holes:[gv],us:sv,vs:[...TL.nodi.filter(t=>t<tz(-3.2)),...riga.map(tz)],maglia:[.12,.05]});vetro(m,gs,gv,{fuori:[-1,0,0],cordone:[.02,.007],us:sv,vs:riga.map(tz)})
  tubo(m,[gs(yv(1.81),tz(-2.92)),gs(yv(2.39),tz(-2.92))],0,51,{su:[-1,0,0],prof:rett(-.012,-.01,.012,.006,.003)})
  // ---- front and rear walls: the section drawn in by the bend
  const parete=(y0,i)=>{const s0=yv(y0),n=SEZ.nodi.filter(s=>s>s0+.02&&s<SEZ.L-s0-.02),L=[s0,...n,SEZ.L-s0].map(s=>{const p=lato(s);return {p:[p.x-p.nx*i,p.y-p.ny*i],n:[p.nx,p.ny]}}),a=L.at(-1).p,b=L[0].p,k=grana.k<.8?12:24;for(let j=1;j<k;j++)L.push({p:[lerp(a[0],b[0],j/k),lerp(a[1],b[1],j/k)],n:[0,-1]});return L}
  const FR=(x,y)=>Q([x,y,ZF]),RE=(x,y)=>[x,y,ZB],lam=[[.86,7],[.69,13]],yl=2.742
  const par=[-1,1].map(s=>giro([[s*.035,1.79],[s*1.02,1.79],[s*1.02,2.52],[s*.035,2.52]],{r:.075}))
  lastra(m,FR,parete(1.0,.168),{holes:par,fuori:AVANTI,r:.003,giu:.014,k:2,maglia:[.14,.12],orli:[.012,.036],vs:[1.1,1.2,1.35,1.5,1.6,1.62,1.64,1.7,1.77,2.55,2.62,2.7,2.78,2.86]});for(const p of par)vetro(m,FR,p,{fuori:AVANTI,cordone:[.018,.009]})
  lastra(m,(x,y)=>{const p=FR(x,y);return [p[0],p[1],p[2]+.034]},parete(1.02,.095),{fuori:AVANTI,r:0,giu:0,m:19,maglia:.5}) // (dark behind the seams of the corners)
  {
    const ed=rett(-.43,.98,.43,2.585,.05),fi=[-1,1].map(s=>giro([[s*.53,1.86],[s*.98,1.86],[s*.98,2.44],[s*.53,2.44]],{r:.06}))
    lastra(m,RE,parete(.90,.168),{holes:[ed,...fi],fuori:DIETRO,r:.003,giu:.02,k:2,maglia:[.14,.14],orli:[.012,.036]});for(const p of fi)vetro(m,RE,p,{fuori:DIETRO,cordone:[.02,.009]})
    // emergency door with its two windows, its black outline
    const e1=rett(-.32,1.86,.32,2.44,.06),e2=rett(-.32,1.12,.32,1.56,.06);lastra(m,(x,y)=>[x,y,ZB+.004],stretto(ed,.007),{holes:[e1,e2],fuori:DIETRO,r:.006,giu:.03,maglia:.13,orli:[.012,.036]});for(const e of [e1,e2])vetro(m,(x,y)=>[x,y,ZB+.004],e,{fuori:DIETRO,cordone:[.02,.009]})
    cordone(m,RE,ed,[[-.004,-.002],[-.004,.003],[.026,.003],[.028,-.001]],29,{fuori:DIETRO});if(full)cordone(m,RE,ed,[[-.0062,-.012],[-.0050,-.0035],[-.0012,-.0022],[.0010,-.004]],40,{fuori:DIETRO})
    if(full){for(const s of [-1,1])for(let y=.965;y<2.45;y+=.092)if([1.665,.985].every(q=>abs(q-y)>.046)){chiodo(RE,s*.472,y,DIETRO,.0052);if(y<1.80||y>2.5)chiodo(RE,s*1.034,y,DIETRO,.0052)}for(let x=-.98;x<1;x+=.10)chiodo(RE,x,2.622,DIETRO,.0052)}
    // reflecting tape round the tail
    for(const s of [-1,1]){lastra(m,RE,rett(s*.988-.022,.93,s*.988+.022,1.60,.003),{fuori:DIETRO,w:.001,r:0,giu:0,m:28,maglia:.2});lastra(m,RE,rett(s*.745-.245,.918,s*.745+.245,.948,.003),{fuori:DIETRO,w:.001,r:0,giu:0,m:28,maglia:.2})}
    lastra(m,(x,y)=>[x,y,ZB-.03],parete(.915,.095),{fuori:DIETRO,r:0,giu:0,m:19,maglia:.5})
    K.scrivo(m,(x,y)=>[x,y,ZB+.004],'EMERGENCY DOOR',[-.012,1.715],.053,{m:63,dir:1,fuori:DIETRO,penna:.18,passoL:.2})
    for(const y of [1.02,1.70,2.50])K.cerniera(m,[.4365,y,ZB+.0045],DIETRO,{asse:SU,h:.115,ala:.046,r:.0105,sp:.005,mat:43,nodi:3,viti:2,dv:.013})
    // handle: a lever on its plate with a lock, the warning beside it
    blocco(m,[-.318,1.62,ZB+.0068],[.085,.030,.0028],.0022,47,{n:1});tubo(m,[[-.375,1.62,ZB+.008],[-.375,1.62,ZB+.052,.014],[-.255,1.606,ZB+.052,.02],[-.240,1.604,ZB+.036]],.0088,5,{seg:full?14:8,R:.014});if(full){for(const x of [-.395,-.241])for(const d of [-.021,.021])K.vite(m,[x,1.62+d,ZB+.0096],DIETRO,.0042,{mat:47,q:x*9+d});K.serratura(m,[-.205,1.62,ZB+.004],DIETRO,{r:.0095,mat:47});K.targhetta(m,[.27,1.625,ZB+.004],DIETRO,.13,.062,{fondo:62,titolo:29,mat:63,righe:3,seme:6})}
    for(const s of [-1,1]){
      for(const [x,y,r,mm] of [[.80,1.53,.095,9],[.80,1.30,.095,13],[.62,1.10,.055,8],[.78,1.10,.055,10],[.60,1.47,.05,7]])lampada(m,[s*x,y,ZB],r,mm,1,full)
      for(const y of [1.665,.985]){tubo(m,[[s*1.052,y,ZB+.002],[s*.476,y,ZB+.002]],0,51,{su:DIETRO,prof:rett(-.034,-.004,.034,.0165,.006)});if(full)for(const x of [.52,.70,.87,1.01])K.rivetto(m,[s*x,y,ZB+.0185],DIETRO,.0066,{mat:51,ombra:false})}
    }
  }
  const lampi=[m.count]
  for(const [S,d] of [[FR,-1],[RE,1]]){
    lastra(m,S,rett(-.588,yl-.105,.588,yl+.105,.018),{fuori:[0,0,d],w:.010,r:.003,giu:.012,m:28,mb:51,maglia:.15});K.scrivo(m,S,'SCHOOL BUS',[0,yl],.152,{m:63,dir:d,fuori:[0,0,d],penna:.19,passoL:.14,largo:.74,su:.0112})
    for(const s of [-1,1])for(const [x,mm] of lam){const p=S(s*x,yl);blocco(m,[p[0],p[1],p[2]+d*.004],[.084,.098,.007],.004,51,{R:d<0?gira(-.215):gira()});lampada(m,[p[0],p[1],p[2]+d*.008],.072,mm,d,full);tornio(m,[p[0],p[1],p[2]+d*.008],[0,0,d],[{p:[[.079,0],[.081,.10]],m:51},{p:[[.081,.10],[.078,.10]],m:51},{p:[[.078,.10],[.076,0]],m:19}],{seg:36,arco:PI*1.16,da:-PI*.58,su:SU})}
  }
  lampi.push(m.count)
  // ---- windscreen wipers, marker lamps, hatches, strobe
  for(const s of [-1,1])K.tergi(m,FR,{perno:[s*.86,1.752],lama:[[s*.22,1.852],[s*.80,1.866]],fuori:AVANTI,k:1.2})
  for(const [z,mm] of [[-2.95,13],[4.9,7]])for(const x of [-.16,0,.16,-.80,.80]){const s=SEZ.L/2-x,p=gd(s,tz(z));if(full){const q=telaio(gd,s,tz(z),segno(gd,s,tz(z),SU));K.lucciola(m,q.p,q.n,{su:[0,0,1],w:.092,h:.034,sp:.022,lente:mm,base:51})}else blocco(m,[p[0],p[1]+.008,p[2]],[.05,.016,.022],.01,mm,{n:1})}
  for(const z of [-.75,2.95]){lastra(m,(x,q)=>[x,3.098-.006*(x*x+(q-z)**2)*4,q],rett(-.32,z-.32,.32,z+.32,.07),{r:.022,giu:.045,k:4,maglia:.12,m:0});tubo(m,[[-.34,3.056,z-.34],[.34,3.056,z-.34],[.34,3.056,z+.34],[-.34,3.056,z+.34]].flatMap(p=>[p]),0,40,{closed:true,su:SU,prof:rett(-.012,-.02,.012,.012,.004)})}
  tornio(m,[0,3.055,4.25],SU,[{p:[[.085,-.01],[.085,.012],[.075,.02]],m:51},{p:[[.066,.018],[.066,.06],[.05,.085],[0,.095]],m:45}],{seg:32});if(full)for(const q of [.4,2.5,4.6])K.bullone(m,[.079*cos(q),3.0735,4.25+.079*sin(q)],SU,.010,{rond:false})
  musoBus(m,{ZA,full,pezzo})
  // ---- below
  for(const s of [-1,1]){blocco(m,[s*.43,.82,-.05],[.035,.12,5.0],.012,43);if(full){K.balestra(m,{x:s*.52,z:ZA,y:.585,L:.72,h:.075,n:5,w:.036,t:.0085,asse:.46,ra:.05,telaioY:.70});K.balestra(m,{x:s*.58,z:ZP,y:.665,L:.80,h:.085,n:7,w:.040,t:.0090,asse:R,ra:.075,telaioY:.78})}else for(let k=0;k<4;k++){tubo(m,[[s*.5,.70-k*.016,ZA-.72+k*.11],[s*.5,.61-k*.016,ZA],[s*.5,.70-k*.016,ZA+.72-k*.11]],0,18,{su:SU,prof:foglia(.035,.007),R:1.6});tubo(m,[[s*.56,.76-k*.017,ZP-.8+k*.11],[s*.56,.66-k*.017,ZP],[s*.56,.76-k*.017,ZP+.8-k*.11]],0,18,{su:SU,prof:foglia(.04,.0075),R:1.8})}
    pezzo('flapR'+(s<0?'L':'R'),()=>{K.falda(m,[s*.905,.82,2.6275],.295,.60,{spess:.013,piega:.018,seme:s});if(full){blocco(m,[s*.905,.795,2.632],[.290,.022,.0035],.002,36,{n:1});for(const x of [.655,.815,.995,1.155])K.bullone(m,[s*x,.795,2.6355],DIETRO,.017,{f:36})}})
    blocco(m,[s*1.0,.60,-.95],[.16,.22,.55],.02,43)
    if(full){const S=(z,y)=>[s*1.1605,y,z],d=rett(-1.46,.415,-.44,.785,.02);lastra(m,S,d,{fuori:[s,0,0],w:.002,r:.004,giu:.006,m:43,maglia:.2});K.cerniera(m,[s*1.1625,.792,-.95],[s,0,0],{asse:DIETRO,h:.96,ala:.016,mat:43,nodi:9,viti:7,r:.006,lati:[1]});for(const z of [-1.25,-.65])K.paletta(m,[s*1.1625,.47,z],[s,0,0],{w:.09,h:.045,mat:47,f:43,chiave:0});K.targhetta(m,[s*1.163,.66,-.95],[s,0,0],.16,.05,{fondo:28,mat:63,righe:2,seme:3})}}
  {const a=ZP-.632,b=ZP+.632;lastra(m,(x,z)=>[x,.955,z],giro([[-1.19,-3.35],[1.19,-3.35],[1.19,a],[.505,a],[.505,b],[1.19,b],[1.19,5.05],[-1.19,5.05],[-1.19,b],[-.505,b],[-.505,a],[-1.19,a]],{r:0}),{fuori:GIU,r:0,giu:0,m:43,maglia:.8})};for(const z of [-4.9,-3.1,-1.6,0,1.2,2.7,4.0,4.9])blocco(m,[0,.82,z],[.41,.09,.03],.008,43,{n:1,facce:'yzZ'})
  blocco(m,[0,.66,-4.0],[.32,.2,.7],.05,19);asta(m,[-.95,.46,ZA],[.95,.46,ZA],.05,34);asta(m,[-.8,R,ZP],[.8,R,ZP],.075,34,{seg:20});tornio(m,[0,R,ZP],DIETRO,[{p:[[.08,-.24],[.17,-.2],[.215,-.08],[.215,.08],[.19,.13]],m:34},{p:[[.205,.128],[.205,.142],[.19,.150],[.15,.185],[.08,.215],[0,.222]],m:34}],{seg:28});asta(m,[0,.56,ZP-.2],[0,.66,-3.2],.05,43)
  if(full){for(let k=0;k<12;k++){const q=2*PI*k/12;K.bullone(m,[.192*cos(q),R+.192*sin(q),ZP+.147],DIETRO,.018,{mat:34,rond:false})}for(const s of [-1,1])for(const [za,y] of [[ZA+.10,.60],[ZP-.13,.70]])K.cilindroFreno(m,[s*(za<0?.70:.40),y,za+(za<0?.0:-.10)],[0,0,za<0?1:-1],{r:.072});for(const s of [-1,1])tubo(m,[[s*.385,.90,-3.0],[s*.385,.90,1.2],[s*.385,.86,2.4]],.0085,40,{seg:6,R:.2})}
  tubo(m,[[-.62,.60,-3.0],[-.62,.60,.66,.1],[-.33,.65,1.06,.1],[-.33,.65,2.64,.1],[-.75,.46,3.14,.1],[-.75,.42,5.06]],.05,42,{seg:full?20:12,caps:false});asta(m,[-.62,.60,-.6],[-.62,.60,.6],.12,42,{seg:22});if(full)for(const z of [-.42,.42])K.fascetta(m,[-.62,.60,z],DIETRO,.1205,{mat:36})
  // the end: a cut pipe with its wall, soot inside, one hanger
  pezzo('tipL',()=>{tornio(m,[-.75,.42,5.05],DIETRO,[{p:[[.0500,0],[.0502,.196],[.0496,.2105],[.0480,.2125],[.0462,.2105],[.0456,.200]],m:61},{p:[[.0456,.200],[.0450,.06],[.0440,-.04]],m:19}],{seg:full?36:16});K.fessura(m,[-.75,.42,5.02],[DX,SU,DIETRO],.034,.034,19)})
  if(full){K.fascetta(m,[-.75,.42,5.03],DIETRO,.0515,{mat:36});blocco(m,[-.75,.505,5.03],[.012,.045,.004],.002,43,{n:1})}
  // rear bumper
  tubo(m,[[-1.215,.655,4.86],[-1.215,.655,5.235,.10],[1.215,.655,5.235,.10],[1.215,.655,4.86]],0,43,{su:SU,prof:rett(-.05,-.125,.05,.125,.018)});pezzo('plateR',()=>targa(m,[0,.67,5.292],1));if(full)for(const s of [-1,1])for(const x of [.46,1.10])for(const y of [.585,.725])K.bullone(m,[s*x,y,5.285],DIETRO,.022,{mat:43,h:.010,f:43});for(const [t,x] of [['STOPS AT ALL',-.76],['R.R. CROSSINGS',.76]])K.scrivo(m,piano([0,0,5.2852],[1,0,0],SU),t,[x,.67],.062,{m:28,dir:1,fuori:DIETRO,penna:.18,passoL:.2})
  // ---- mirrors: flat ones on the pillars, round ones over the wings
  for(const s of [-1,1]){
    const nome='frame'+(s<0?'L':'R');pezzo(nome,()=>{
    tubo(m,[[s*1.13,2.32,-3.20],[s*1.38,2.30,-3.52,.05],[s*1.40,1.66,-3.60,.05],[s*1.16,1.55,-3.42]],.0125,51,{seg:full?14:10})
    blocco(m,[s*1.40,2.05,-3.575],[.09,.19,.03],.022,51,{n:full?4:2});blocco(m,[s*1.40,2.05,-3.5445],[.078,.176,.002],.0015,5,{n:1});blocco(m,[s*1.40,1.755,-3.585],[.085,.08,.03],.022,51,{n:full?4:2});blocco(m,[s*1.40,1.755,-3.5545],[.072,.066,.002],.0015,5,{n:1})
    if(full){for(const [y,h,w] of [[2.05,.1795,.0815],[1.755,.0695,.0755]])cordone(m,piano([s*1.40,y,-3.5447],DX,SU),rett(-w,-h,w,h,.014),[[-.0042,-.001],[-.0034,.0030],[.0010,.0036],[.0042,.0018],[.0046,-.001]],40,{fuori:DIETRO})
      for(const y of [2.18,1.93,1.755]){blocco(m,[s*1.398,y,-3.607+(2.3-y)*.0],[.017,.012,.012],.004,43,{n:1});K.bullone(m,[s*1.398,y,-3.620],AVANTI,.011,{mat:36,rond:false})}
      for(const [x,y,z] of [[1.142,2.318,-3.215],[1.176,1.556,-3.434]]){const n=un([s*.8,0,-.6]);tornio(m,[s*x,y,z],n,[{p:[[.034,-.012],[.034,.0],[.030,.004],[.0135,.006]],m:51}],{seg:20});const R=K.assi(n);for(const q of [-.022,.022])K.bullone(m,K.da([s*x,y,z],R,0,q,.0045),n,.010,{mat:36,rond:false})}}})
    pezzo('mirror'+(s<0?'L':'R'),()=>{tubo(m,[[s*.86,1.26,-4.98],[s*1.10,1.52,-5.30,.05],[s*1.10,1.80,-5.36]],.0125,51,{seg:full?14:10});tubo(m,[[s*.90,1.27,-4.62],[s*1.09,1.56,-5.30]],.010,51,{seg:full?12:8});if(full){for(const [x,y,z] of [[.865,1.268,-4.982],[.902,1.274,-4.622]]){tornio(m,[s*x,y,z],SU,[{p:[[.030,-.014],[.030,.004],[.026,.008],[.013,.010]],m:51}],{seg:20});for(const q of [-.02,.02])K.bullone(m,[s*x+q,y+.0085,z],SU,.009,{mat:36,rond:false})}K.fascetta(m,[s*1.094,1.545,-5.292],un([s*.6,1,-.9]),.0135,{mat:36})}
    tornio(m,[s*1.10,1.74,-5.35],un([s*-.1,-.12,1]),[{p:[[0,-.046],[.012,-.045],[.07,-.035],[.112,-.008],[.118,.004],[.114,.010]],m:51},{p:[[.114,.010],[.09,.040],[.05,.060],[0,.068]],m:5}],{seg:40,su:SU,forma:q=>1/hypot(cos(q)/1.32,sin(q)/.95)})})
  }
  // ---- stop arm, folded back along the left side; the arm before the bumper
  blocco(m,[-1.236,1.525,-2.365],[.03,.11,.05],.012,51,{n:full?3:2});if(full){for(const y of [1.435,1.615])for(const z of [-2.40,-2.33])K.vite(m,[-1.2665,y,z],[-1,0,0],.0045,{mat:47,q:y+z});K.tubazione(m,[[-1.232,1.42,-2.365],[-1.232,1.36,-2.37],[-1.222,1.33,-2.375]],.007,{R:.03,capi:null})}
  pezzo('stop',()=>stopArm(m,full))
  pezzo('arm',()=>{tubo(m,[[1.05,.79,-5.462],[1.05,.79,-5.505,.02],[-.86,.79,-5.505,.035],[-.91,.755,-5.505,.035],[-.86,.72,-5.505,.035],[1.05,.72,-5.505,.02],[1.05,.72,-5.462]],.0125,28,{seg:10});for(const x of [.6,.1,-.4])asta(m,[x,.72,-5.505],[x,.79,-5.505],.008,28,{seg:8});asta(m,[1.05,.60,-5.462],[1.05,.83,-5.462],.018,43);if(full){for(const y of [.71,.80])tornio(m,[1.05,y,-5.462],SU,[{p:[[.018,0],[.026,.001],[.026,.022],[.018,.023]],m:43}],{seg:18});blocco(m,[-.905,.755,-5.505],[.018,.026,.017],.007,40)}})
  if(full){blocco(m,[1.05,.715,-5.447],[.05,.12,.006],.003,43,{n:1});for(const y of [.63,.80])for(const x of [1.018,1.082])K.bullone(m,[x,y,-5.453],AVANTI,.013,{mat:36})}
  // ---- wheels
  const ruota=new Mesh(),coppia=new Mesh();gomma(ruota,{R,rim:.2858,hw:.14,tipo:'strada',seg:lite?52:76,scrive:['CATSKILL HAULER','11 R22.5']});const fA=cerchioCamion(ruota,{rim:.2858,hw:.14,dir:1,mat:full?43:3})
  tornio(ruota,[0,0,0],DX,[{p:[[.108,fA-.05],[.108,fA+.02],[.1,fA+.03]],m:18},{p:[[.1,fA+.03],[.075,fA+.035],[.075,fA+.075],[.066,fA+.085],[0,fA+.088]],m:34}],{seg:40});if(full)for(let k=0;k<6;k++){const q=2*PI*k/6;dado(ruota,[fA+.0325,.0865*cos(q),.0865*sin(q)],DX,.013,.007,36,{gira:q})}
  for(const x of [.17,-.17])gomma(coppia,{R,rim:.2858,hw:.137,tipo:'strada',x,seg:x>0?(lite?52:76):lite?28:40,scrive:x>0?['CATSKILL HAULER','11 R22.5']:null});const fP=cerchioCamion(coppia,{rim:.2858,hw:.137,x:.17,dir:-1,mat:full?43:3})
  tornio(coppia,[0,0,0],DX,[{p:[[.108,fP-.05],[.108,fP+.05],[.1,fP+.06],[.1,fP+.13],[.09,fP+.14]],m:18},{p:[[.09,fP+.14],[.05,fP+.145],[0,fP+.145]],m:34}],{seg:40});for(let k=0;k<8;k++){const q=2*PI*k/8;dado(coppia,[fP+.139,.077*cos(q),.077*sin(q)],DX,.018,.012,36,{gira:q})}
  tornio(coppia,[0,0,0],[-1,0,0],[{p:[[.285,-.05],[.27,.03],[.27,.17]],m:19}],{seg:40})
  // (baule is the emergency door, portaR the folding door)
  const pezzi={muso:[0,-9,9,-9,.765,-9,-5.0],coda:[0,-9,9,-9,.79,4.84,9],cofano:[0,-9,.95,1.196,1.8,-5.225,-3.447,-.27,-3.447],baule:[0,-9,.4365,.973,2.592,5.09,9],portaR:[1,.9,9,.64,2.371,-3.289,-2.565],parafL:[-1,.66,9,.68,1.32,-5.215,-3.345],parafR:[1,.66,9,.68,1.32,-5.215,-3.345]}
  Object.assign(parts,parti());spezza(m,Object.values(pezzi))
  if(grana.bozza){K.senzaRaggi(m);K.senzaRaggi(ruota);K.senzaRaggi(coppia)}else{K.buiare(m,{raggi:lite?24:36,taglia:lite?[.25,.16]:[.10,.045],parts});snella(m,parts,lite);K.buiare(ruota,{suolo:false,cielo:false,lungo:.35,raggi:24});K.buiare(coppia,{suolo:false,cielo:false,lungo:.35,raggi:24})}
  const s2=[-1,1];K.vissuto(m,{ruote:[[TA,ZA,R],[TP,ZP,R]],sporco:.36,eta:.16,alto:.42,coperchi:[[.868,1.06,-5.2035,.0465,.26],[-.868,1.06,-5.2035,.0465,.26]],colature:[...s2.flatMap(s=>[...finestre.flatMap(z=>[[[s*1.22,1.775,z+.02],[s*1.22,1.775,z+.06],.13,.42],[[s*1.22,1.775,z+.64],[s*1.22,1.775,z+.68],.10,.34]]),[[s*1.222,.71,-2.5],[s*1.222,.71,4.8],.05,.55],[[s*1.222,1.29,-2.5],[s*1.222,1.29,5.0],.10,.20],[[s*1.222,.95,-2.5],[s*1.222,.95,5.0],.12,.26]]),[[-1.0,1.63,5.155],[1.0,1.63,5.155],.14,.22],[[-1.2,.53,-5.4],[1.2,.53,-5.4],.05,.42]],extra:(x,y,z,n,mat,o)=>{
    if(mat===1){o.F=n[2]<-.7?.05:n[2]>.7?.09:.06;o.U=0}if(z>5.0&&y<2.4)o.F+=.20*passo(2.4,.9,y);if(y>1.9&&z<4.9)o.F*=.5;if(mat===47||mat===5)o.U*=.3;if(mat===36)o.U=.10+.45*o.U;if(mat===42)o.U=max(o.U,.60);if(mat===61)o.U=.6;if(mat===43&&y<.75)o.U+=.16;if(mat===34)o.U=max(o.U,.40);if(mat===27||mat===45)o.U=0;if(mat===51)o.U*=.7}})
  if(full)for(const w of [ruota,coppia])ruotaVissuta(w,{R,rim:.2858,sporco:.55,eta:.30})
  grana.fuga=0
  return {body:m,wheel:ruota,wheelRear:coppia,header:[TP,R,R,ZP,ZA,ZB],rim:[.2858,.14,5],
    shapes:{cabin:{roof:3.06,lip:2.95,glass:-3.42,cowl:1.69,start:-3.12,end:ZB,hatch:5.1,shoulder:3.4},housing:[.70,.92,1.15,-5.24,-5.1],glass:[1.78,2.45,ZB-.05,1.1,.4],offsetFront:TA,mirrorsAt:[-3.70,-3.44],luogo:[1.80,-2.30,4.72,-3.12,2.93,1.12],tergi:[[.86,1.752,+FR(.86,1.752)[2].toFixed(3),.64,-1.52,.30,1],[-.86,1.752,+FR(.86,1.752)[2].toFixed(3),.64,1.52,-.30,-1]],pezzi,...lite?{}:{parts}}}
}
// Turns what was made from `from` to the other side, in place.
function specchioSolo(m,from){for(let k=from;k<m.count;k++){m.pos[k*3]*=-1;m.nor[k*3]*=-1}for(let t=0;t<m.idx.length;t+=3)if(m.idx[t]>=from){const a=m.idx[t+1];m.idx[t+1]=m.idx[t+2];m.idx[t+2]=a}}
// Round lamp on a wall: rubber ring, lens in rings of prisms. d: 1 looks back, -1 ahead.
function lampada(m,[x,y,z],r,mm,d,full){
  if(grana.k>.8&&r>.04){
    const fondo=mm===13?28:mm===10?37:29,X=[0,0,d]
    tornio(m,[x,y,z],X,[{p:[[r*1.14,-.004],[r*1.14,.007],[r*1.10,.0125],[r*1.03,.0135],[r*.985,.0095],[r*.98,.004]],m:40},{p:[[r*.985,.0060],[r*.96,.0125],[r*.93,.0145],[r*.90,.0125],[r*.895,.0085]],m:mm},{p:[[r*.90,.0088],[r*.45,.0096],[0,.0098]],m:fondo}],{seg:44})
    // one dome in the middle, six, twelve, eighteen ... round it
    const n=r>.06?4:3,p=r*.74/n;for(let k=0;k<=n;k++)for(let i=0,c=k?k*6:1;i<c;i++){const q=2*PI*(i+(k%2)*.5)/c,a=k*p;tornio(m,[x+a*cos(q),y+a*sin(q),z],X,[{p:[[r*.074,.0088],[r*.066,.0135],[r*.040,.0162],[0,.0172]],m:mm}],{seg:7})}
    return
  }
  tornio(m,[x,y,z],[0,0,d],[{p:[[r*1.12,-.004],[r*1.12,.006],[r*1.06,.0125],[r*.98,.010]],m:3},{p:[[r*.98,.010],[r*.93,.0165],[r*.6,.024],[r*.25,.0275],[0,.028]],m:mm}],{seg:r>.06?34:24})
  if(full&&r>.06)for(const k of [.76,.5,.25])tornio(m,[x,y,z],[0,0,d],[{p:[[r*k+.0022,.0265-.011*k*k-.0012],[r*k,.0265-.011*k*k+.0022],[r*k-.0022,.0265-.011*k*k-.0004]],m:mm}],{seg:26})
}
function stopArm(m,full){
  const x=-1.272,z=-2.075,y=1.525,o=(k,r)=>giro(Array.from({length:8},(_,i)=>{const q=PI/8+i*PI/4;return [k*cos(q),k*sin(q)]}),{r}),S=sg=>(a,b)=>[x+sg*.007,y+b,z+a],C=1/cos(PI/8)
  for(const sg of [-1,1]){const f=[sg,0,0];lastra(m,S(sg),o(.232*C,.012),{fuori:f,r:.002,giu:.007,m:grana.k>.8?37:27,k:1,maglia:.2});lastra(m,S(sg),o(.215*C,.01),{fuori:f,w:.0012,r:0,giu:0,m:29,k:1,maglia:.2});K.scrivo(m,(a,b)=>S(sg)(a,b),'STOP',[0,0],.142,{m:grana.k>.8?37:27,dir:-sg,fuori:f,penna:.155,passoL:.13,su:.0022,largo:.62})
    for(const h of [.158,-.158])tornio(m,[x+sg*.007,y+h,z],f,[{p:[[.042,0],[.042,.012],[.037,.018]],m:40},{p:[[.037,.018],[.03,.026],[0,.031]],m:7}],{seg:28})
    if(grana.k>.8)for(let k=0;k<8;k++){const q=PI/8+k*PI/4;K.rivetto(m,[x+sg*.0085,y+.222*sin(q),z+.222*cos(q)],f,.0042,{mat:36,ombra:false})}}
  for(const h of [.07,-.07]){blocco(m,[x+.012,y+h,-2.27],[.008,.016,.09],.004,43);if(grana.k>.8)for(const z of [-2.21,-2.335])K.bullone(m,[x+.0035,y+h,z],[-1,0,0],.012,{mat:36,rond:false})}asta(m,[-1.256,y-.12,-2.352],[-1.256,y+.12,-2.352],.013,43)
}
// The nose: bonnet and wings, grille, lamps, bumper.
function musoBus(m,{ZA,full,pezzo:pezzo2}){
  const alto=z=>lerp(1.475,1.70,(z+5.2)/1.75),w1=z=>lerp(.62,.84,(z+5.2)/1.75),w2=z=>lerp(.68,.94,(z+5.2)/1.75),mirror=f=>{const a=m.count;f();specchia(m,a)}
  const CF=angolare(z=>[[-w2(z),1.20],[-w1(z),alto(z)-.05,.15],[0,alto(z),4],[w1(z),alto(z)-.05,.15],[w2(z),1.20]],-4.3,(x,y,z)=>[x,y,z])
  lastra(m,CF,giro([[0,-5.215],[CF.L,-5.215],[CF.L,-3.45],[0,-3.45]],{r:.03}),{r:.018,giu:.045,k:5,us:CF.nodi,maglia:[.09,.14],mf:0})
  // front: surround with the grille, bars, a black mesh behind
  const P=(x,y)=>[x,y,-5.235-.05*(1-(x/.75)**2)+.10*(y-1.1)],gr=giro([[-.50,.86],[.50,.86],[.47,1.33],[-.47,1.33]],{r:.05})
  lastra(m,P,giro([[-.70,.80],[.70,.80],[.635,1.462],[-.635,1.462]],{r:.08}),{holes:[gr],fuori:AVANTI,r:.016,giu:.05,k:4,mf:0,maglia:.1});cordone(m,P,gr,[[-.014,-.03],[-.014,.004],[-.008,.009],[.006,.009],[.011,.004],[.011,-.001]],51,{fuori:AVANTI})
  lastra(m,(x,y)=>{const p=P(x,y);return [p[0],p[1],p[2]+.075]},rett(-.6,.83,.6,1.38,.05),{fuori:AVANTI,r:0,giu:0,m:68,maglia:.2})
  if(full){for(const x of [-.60,.60])for(const y of [.90,1.12,1.34])K.vite(m,P(x*(1-(y-.9)*.10),y),AVANTI,.0065,{mat:47,f:0,q:x+y*5});for(let k=0;k<4;k++)blocco(m,[0,.905+k*.012,P(0,.9)[2]+.066],[.44,.0028,.004],.0012,36,{n:1})}
  for(let k=0;k<9;k++){const y=.90+k*.049,w=lerp(.49,.468,k/8);tubo(m,linee(-w,w,.2).map(x=>{const p=P(x,y);return [p[0],p[1],p[2]+.006]}),0,51,{su:SU,R:0,prof:rett(-.016,-.0085,.016,.0085,.004)})}
  for(let x=-.45;x<=.451;x+=.09)blocco(m,[x,1.095,P(x,1.095)[2]+.03],[.004,.235,.008],.002,51,{n:1,facce:'xXz'});if(full)for(const [mm,w,su] of [[63,.225,.0011],[5,.150,.0034]])K.scrivo(m,(x,y)=>P(x,y),'SARANAC',[0,1.398],.046,{m:mm,dir:-1,fuori:AVANTI,penna:w,passoL:.5-(w-.2),su});else scritta(m,(x,y)=>{const p=P(x,y);return [p[0],p[1],p[2]]},'SARANAC',[0,1.398],.042,{m:63,dir:-1,fuori:AVANTI,penna:.2,passoL:.5,su:.0015})
  mirror(()=>{
    const PF=via([[1.17,.70],[1.185,1.0,1.5],[1.15,1.262,.085],[.66,1.30]],{max:.1}),pv=quota(PF),W=(z,v)=>{const [x,y]=PF.at(v);return [x-.03*passo(-4.6,-5.2,z)*passo(.7,1.0,x),y-.05*passo(-4.6,-5.2,z)*passo(1.0,1.25,y),z]},arco=d=>[[ZA-.63-d,.70],[ZA-.53-d,1.115+d,.42+d],[ZA+.53+d,1.115+d,.42+d],[ZA+.63+d,.70]]
    lastra(m,W,giro([[-5.135,pv(.76)],...bordo(-5.135,pv(.76),PF.L,PF.nodi),[-5.135,PF.L],[-3.44,PF.L],...bordo(-3.44,PF.L,pv(1.30),PF.nodi),[-3.352,pv(1.24),.03],[-3.352,pv(.72)],...arco(0).slice().reverse().map(([z,y,r])=>[z,pv(max(y,.72)),r]).slice(0,3),[ZA-.63,pv(.76)]],{r:.015}),{fuori:DX,vs:PF.nodi,r:.006,giu:.03,mf:z=>z<-5.105?0:19,maglia:[.1,.1]})
    tubo(m,arco(.012).map(([z,y,r],i)=>[1.182,i%3?y:.725,z,r]),0,40,{su:DX,prof:rett(-.020,-.03,.020,.026,.010)});passaruota(m,via(arco(-.002)),1.18,.56)
    // front face of the wing with the two lamps in one black frame
    const M=angolare(y=>[[.70,-5.205],[1.155-.012*passo(1.0,.75,y),-5.175,.085],[1.155,-5.10]],1.0),zM=x=>lerp(-5.205,-5.175,(x-.70)/.455),bo=giro([[.055,.955],[.405,.955],[.405,1.165],[.055,1.165]],{r:.03})
    lastra(m,M,giro([[0,.76],[M.L,.76],[M.L,1.212],[0,1.212]],{r:.02}),{holes:[bo],fuori:[.3,0,-1],us:M.nodi,r:.014,giu:.05,k:4,mf:(s,y)=>y>1.19?0:19,maglia:[.1,.1]});cordone(m,M,bo,[[-.012,-.03],[-.012,.003],[-.008,.007],[.004,.007],[.008,.003],[.008,-.001]],51,{fuori:AVANTI})
    blocco(m,[.93,1.06,-5.155],[.18,.11,.01],.004,2);const C=[.868,1.06,-5.19]
    // head lamp: a square bowl with a round lens; beside it the amber one
    lastra(m,(a,b)=>[a,b,C[2]+.028-.9*((a-C[0])**2+(b-C[1])**2)],rett(C[0]-.098,C[1]-.085,C[0]+.098,C[1]+.085,.018),{fuori:AVANTI,r:.003,giu:.006,m:5,maglia:.03});tornio(m,[C[0],C[1],C[2]+.02],AVANTI,[{p:[[.054,-.006],[.054,.016],[.05,.022],[.046,.018]],m:51}],{seg:36});proiettore(m,[C[0],C[1],C[2]+.0035],.0465,{n:full?9:7,mat:full?55:5})
    for(const [dx,dy] of [[-.076,.062],[.076,.062],[-.076,-.062],[.076,-.062]])K.vite(m,[C[0]+dx,C[1]+dy,C[2]+.0165],AVANTI,.0095,{mat:47,f:19,q:dx*31+dy*17})
    blocco(m,[1.045,1.06,-5.172],[.055,.088,.016],.012,13);for(let k=0;k<(full?6:0);k++)blocco(m,[1.045,.995+k*.026,-5.188],[.045,.003,.004],.002,13,{n:1});if(full)for(const y of [.968,1.152])K.vite(m,[1.045,y,-5.1885],AVANTI,.0042,{mat:47,q:y*20})
    // cowl beside the bonnet, latch of the bonnet
    if(full){ // rubber strap over its steel hook, front and rear of the bonnet's side
      for(const z of [-4.05,-4.86]){const a=w1(z),b=w2(z),y=1.300,x=lerp(b,a,(y-1.20)/(alto(z)-1.25)),R=gira(0,0,atan2(b-a,alto(z)-1.25));blocco(m,[x+.010,y+.020,z],[.0055,.052,.017],.0045,40,{R,n:2});blocco(m,[x+.019,y+.066,z],[.007,.010,.027],.005,40,{R,n:2});blocco(m,[x+.013,y-.040,z],[.006,.016,.021],.003,36,{R,n:1});for(const d of [-.011,.011])K.bullone(m,[x+.020,y-.040,z+d],un([1,.3,0]),.008,{mat:36,rond:false})}
    }else blocco(m,[.87,1.36,-4.05],[.012,.05,.022],.006,51,{R:gira(0,0,.42)})
    // tow eye, wing marker
    if(full)K.lucciola(m,[1.171,1.06,-4.80],DX,{w:.078,h:.034,sp:.016,lente:13,base:51});else blocco(m,[1.17,1.06,-4.80],[.012,.02,.045],.008,13)
  })
  tubo(m,[[-1.20,.62,-5.05],[-1.17,.62,-5.38,.12],[1.17,.62,-5.38,.12],[1.20,.62,-5.05]],0,43,{su:SU,prof:rett(-.055,-.13,.055,.13,.02)})
  // carriage bolts, two tow loops, the plate on its sheet
  if(full){for(const s of [-1,1]){for(const x of [.36,.92])for(const y of [.55,.69])K.bullone(m,[s*x,y,-5.4355],AVANTI,.024,{mat:43,h:.011,f:43});tubo(m,[[s*.60,.535,-5.40],[s*.60,.535,-5.475,.03],[s*.68,.535,-5.475,.03],[s*.68,.535,-5.40]],.0125,34,{seg:12});K.fessura(m,[s*.64,.535,-5.4365],[[1,0,0],SU,AVANTI],.062,.024,19)}blocco(m,[0,.62,-5.4365],[.178,.094,.0022],.0015,43,{n:1});for(const x of [-.168,.168])for(const y of [.545,.695])K.vite(m,[x,y,-5.4388],AVANTI,.0055,{mat:36,q:x*9+y})}
  lastra(m,(x,z)=>[x,.755,z],rett(-1.10,-5.30,1.10,-4.95,.02),{r:.003,giu:.01,m:26,maglia:.3})
  pezzo2('plateF',()=>targa(m,[0,.62,-5.443],-1))
  lastra(m,(x,z)=>[x,1.625,z],rett(-.76,-3.6,.76,-3.40,.02),{r:.004,giu:.02,m:26,maglia:.2})
}
// The pickup and the fire engine (tools/carrozze-3.mjs) use these helpers and hang on this module, so the garage tool finds them here.
export {quota,angolare,disco,vetro,passaruota,targa,gomma,cerchioCamion,ombra,foglia,molla,frecce,unisci,giraMesh,bordo,lampada}
export * from './carrozze-3.mjs'
