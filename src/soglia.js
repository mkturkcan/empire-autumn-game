// Real routes: what the trade and the season put on the walk in October. Before the shops: tables of a cafe, a rail of flannel shirts, apples in crates, rakes and snow
// shovels, old things for sale. Before the houses: leaves raked to the kerb, a game in chalk, a tricycle left out. Over the street: the banner of the village's feast.
// Real sizes, built like the rest (suppellettili.js) in three meshes that add up: M far and for the shadow, X near, Y close by. STYLED: no survey knows any of it.
import {L,C} from './real-casa.js'
import {riga,usura,css,SANS,SERIF,FAT,SLAB} from './sign-bottega.js'
import {at,gira,scegli,smalto,nudo,manto,piatto,giro,torre,tubo,nastro,cassa,scatola,asse,lastra,borchia,quadro,stampa,foglia,foglie,mucchio,sporco,curva,ciuffo,piccola,bicchiere,tavola,guanciale,vivo,SU} from './suppellettili.js'
import {rastrello_,sedia} from './cortile.js'

const {sin,cos,hypot,max,min,floor,round,PI,abs,sqrt,exp,sign}=Math,TAU=PI*2,ZINCO=[.42,.43,.435]
const unit=v=>{const m=hypot(v[0],v[1],v[2])||1;return [v[0]/m,v[1]/m,v[2]/m]},piu=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],croce=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const foglio=(o,key,w,h,draw,ppm=220)=>o.atl?.put?.(key,w,h,draw,ppm),su=c=>({code:C.SIGN,col:c.map(v=>v*.95),paint:0,g:-1e4,e:1e4,seed:0})
// a net of points g(a,t) over a list of a and a list of t, its normals out of g itself; verso: which way they look (a vector)
function rete(W,g,A,B,S,uv,verso=SU,e=.01){const N=A.map(a=>B.map(t=>{const x=piu(g(a+e,t),g(a-e,t),-1),z=piu(g(a,t+e),g(a,t-e),-1),c_=croce(x,z),v=typeof verso==='function'?verso(a,t):verso,n=hypot(c_[0],c_[1],c_[2])>1e-11?unit(c_):unit(v);return n[0]*v[0]+n[1]*v[1]+n[2]*v[2]<0?n.map(k=>-k):n}));manto(W,A.map(a=>B.map(t=>g(a,t))),N,A.map(a=>B.map(t=>uv(a,t))),S)}
const passi=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)

// ---- leaves raked into a long heap at the kerb, where the village's vacuum truck will take them: l long, w wide, h high, u along the kerb, o+ to the road. In every
// second one a child has been (CORE: the one leaf stuff that the light game, too, draws leaf by leaf): a hollow, and leaves thrown out of it. The rake lies across. M 20, X 180, Y 5000
// a skin in patches, each with its own turn, one of three scales and its own tint: on one common grid the leaves of CORE all had one size and one direction, like camouflage cloth
const rappezzi=(W,g_,A,B,J,S,H,alza=0)=>{const e=.01,n_=A.length-1,m_=B.length-1,storto=(i,j)=>[A[i]+(i&&i<n_?(J(i*31+j)-.5)*.48*(A[1]-A[0]):0),B[j]+(j&&j<m_?(J(i*31+j+.5)-.5)*.48*(B[1]-B[0]):0)],g=g_,Q=A.map((_,i)=>B.map((_,j)=>storto(i,j))),P=Q.map(r=>r.map(([a,t])=>piu(g(a,t),[0,alza,0]))),N=Q.map(r=>r.map(([a,t])=>{const c_=croce(piu(g(a+e,t),g(a-e,t),-1),piu(g(a,t+e),g(a,t-e),-1)),n=hypot(c_[0],c_[1],c_[2])>1e-11?unit(c_):SU;return n[1]<0?n.map(k=>-k):n}))
  for(let i=0;i+1<A.length;i++)for(let j=0;j+1<B.length;j++){const q=i*31+j,f=TAU*H(q+.3),k=[1,1.45,2][floor(H(q+.5)*3)],c=cos(f)*k,s=sin(f)*k,L_=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),lx=L_(P[i][j],P[i+1][j]),lz=L_(P[i][j],P[i][j+1]),uv=(x,z)=>[x*lx*c-z*lz*s+7*H(q+.7),x*lx*s+z*lz*c+7*H(q+.9)]
    manto(W,[[P[i][j],P[i][j+1]],[P[i+1][j],P[i+1][j+1]]],[[N[i][j],N[i][j+1]],[N[i+1][j],N[i+1][j+1]]],[[uv(0,0),uv(0,1)],[uv(1,0),uv(1,1)]],S[floor(H(q+.1)*S.length)])}}
// one leaf of hundreds, an oval or with lobes, bent along its rib: n where it looks, g its turn, r its size, e how far it has curled
const BORDI=[[[0,-.62],[.3,-.3],[.35,.1],[0,.78],[-.35,.1],[-.3,-.3]],[[0,-.46],[.52,-.4],[.25,-.02],[.54,.36],[0,.8],[-.54,.36],[-.25,-.02],[-.52,-.4]]]
const fogliola=(W,p,n,g,r,S,e,f)=>{const a=unit(croce(abs(n[1])>.9?[1,0,0]:SU,n)),b=croce(n,a),c=cos(g)*r,z=sin(g)*r,i=W.count,q=(x,y,u)=>[0,1,2].map(m=>p[m]+a[m]*(x*c-y*z)+b[m]*(x*z+y*c)+n[m]*u*r)
  W.vtx(q(0,.05,0),n,0,0,S);for(const [x,y] of f)W.vtx(q(x,y,abs(x)*e+y*y*.4*e),n,x*r,y*r,S);for(let k=0,m=f.length;k<m;k++)W.idx.push(i,i+1+k,i+1+(k+1)%m)}
export function andana({M,X,Y},K,F,u,o,y,{seed=0,l=3.6,w=1.1,h=.42,rastrello=1,orlo=[9,0]}={}){ // (orlo: from this o on toward the road the ground lies so much lower, the gutter behind a kerb)
  const H=k=>K.hash(seed*1.83+3.9,k),salto=H(1)<.5?(H(2)-.5)*l*.45:null;F=gira(F,u,o,0)
  const g=(a,t,k=1,z0=1)=>{const x=a*l/2,e=sqrt(max(0,1-abs(a)**3.4)),b=.09*sin(x*1.3+seed)+.045*sin(x*3.1+seed*2),q=w/2*(.12+.88*e)*(1+.13*sin(x*2.3+seed*3)+.07*sin(x*5.7+t*2))
    let z=h*e*(1-abs(t)**2.1)*(1+.17*sin(x*2.1+seed*5)+.1*sin(x*6.1+t*4+seed)+.06*sin(x*11+t*9+seed*2));if(salto!=null&&z0===1){const r=hypot((x-salto)/.4,t*w/2/.36);z*=1-.78*exp(-r*r)}return at(F,x*k,b+t*q*k,y+z*k*z0-.012)}
  if(M)rete(M,(a,t)=>g(a,t,.88,salto==null?.8:.24),passi(-1,1,5),[-1,0,1],K.sty(C.CORE,[.19,.1,.043],{seed:7}),(a,t)=>[a*l*.62,t*.8])
  if(X){const T=[[.196,.102,.042],[.207,.105,.04],[.19,.104,.045]].map(c=>K.sty(C.CORE,c,{seed:floor(H(9)*180)}));rappezzi(X,g,passi(-1,1,15),passi(-1,1,6),k=>K.hash(seed*.7+k,12),T,k=>K.hash(seed*1.3+k,8))}
  if(!Y)return
  // from near: the gaps between the leaves are dark, and over them lie leaves of three sizes, turned as they fell; three in four on the side of the road and on the crest
  const buio=[[.13,.068,.028],[.1,.05,.024],[.16,.085,.03]].map(c=>K.sty(C.CORE,c,{seed:floor(H(8)*180)}));rappezzi(Y,g,passi(-1,1,15),passi(-1,1,6),k=>K.hash(seed*.7+k,12),buio,k=>K.hash(seed*1.9+k,9),.008)
  const TINTE=[[.34,.2,.085],[.28,.15,.06],[.22,.115,.05],[.38,.24,.1],[.3,.18,.08],[.25,.12,.045],[.36,.2,.05],[.43,.28,.06],[.4,.18,.03],[.3,.08,.025]].flatMap(c=>[.4,.62,.85,1.05].map(v=>K.sty(C.LEAF,c.map(x=>x*v))))
  for(let i=0,m=round(135*l);i<m;i++){const s=k=>K.hash(seed*6.7+i*.37,k),a=(s(1)*2-1)*.985,t=s(2)<.75?-.35+1.32*s(3):-.35-.62*s(3),q=g(a,t),d=piu(g(a,min(1,t+.05)),g(a,t-.05),-1),b=piu(g(min(1,a+.02),t),g(a-.02,t),-1);let v=unit(croce(d,b));if(v[1]<0)v=v.map(k=>-k);const z=s(4);fogliola(Y,[q[0],q[1]+.013+.026*s(5),q[2]],unit([v[0]+1.1*(s(6)-.5),v[1]+.12,v[2]+1.1*(s(7)-.5)]),TAU*s(8),z<.38?.038+.012*s(9):z<.8?.055+.014*s(9):.074+.016*s(9),TINTE[floor(s(10)*TINTE.length)],.15+.6*s(11),BORDI[+(s(12)<.5)])}
  const n=round(36*l);for(let i=0;i<n*.45;i++){const s=k=>K.hash(seed*2.1+i*.83,k),a=(s(1)*2-1)*.98,t=(s(2)*2-1)*.96,q=g(a,t),d=piu(g(a,min(1,t+.05)),g(a,t-.05),-1),b=piu(g(min(1,a+.02),t),g(a-.02,t),-1);let v=unit(croce(d,b));if(v[1]<0)v=v.map(k=>-k);foglia(Y,K,[q[0],q[1]+.014+.02*s(3),q[2]],seed+i*2.3,[.042,.058,.08][floor(s(4)*3)],unit([v[0]+.95*(s(5)-.5)*1.7,v[1]+.1,v[2]+.95*(s(6)-.5)*1.7]))}
  // what the rake left, and what the wind has taken back
  for(let i=0;i<n*.45;i++){const s=k=>K.hash(seed*3.7+i*1.31,k),e=s(1)<.5?-1:1,x=(s(2)-.5)*(l+.7),a=min(1,abs(x)*2/l);const o_=.09*sin(x*1.3+seed)+e*(w/2*(.12+.88*sqrt(max(0,1-a**3.4)))-.04+.8*s(3)**2.6),su_=abs(o_-orlo[0]);if(su_<.12)continue;foglia(Y,K,at(F,x,o_,y+.006+.03*s(4)*(s(3)<.4)-(o_>orlo[0]?orlo[1]:0)),seed+i*1.9,.04+.025*s(5),unit([.6*(s(6)-.5),1,.6*(s(7)-.5)]))}
  if(salto!=null)for(let i=0;i<22;i++){const s=k=>K.hash(seed*5.1+i*2.7,k),b=TAU*s(1),r=.45+.75*s(2);const o_=sin(b)*r*.9+.1;if(abs(o_-orlo[0])<.12)continue;foglia(Y,K,at(F,salto+cos(b)*r,o_,y+.012+.02*s(3)+(abs(sin(b)*r)<w*.42?h*.62:0)-(o_>orlo[0]?orlo[1]:0)),seed+i*3.1,.05+.025*s(4),unit([1.2*(s(5)-.5),1,1.2*(s(6)-.5)]))}
  for(let i=0;i<5;i++){const s=k=>K.hash(seed*4.3+i*7.7,k),q=g((s(1)*2-1)*.8,(s(2)*2-1)*.6),a=TAU*s(3),d=.16+.2*s(4),e=.02+.05*s(5);tubo(Y,[piu(q,[-cos(a)*d*.5,.004,-sin(a)*d*.5]),piu(q,[0,e*.5+.018,0]),piu(q,[cos(a)*d*.6,e+.02,sin(a)*d*.6])],[.0045,.0035,.0018],3,K.sty(C.TRIM,[.07,.05,.035]),{tappi:false})}
  if(rastrello&&H(3)<.6){const e=salto==null?(H(4)-.5)*l*.3:salto+(salto>0?-1:1)*.75;rastrello_(Y,K,F,at(F,e+.3,-w/2-.62,y+.02),at(F,e+.02,-.05,y+h*.93),H(5))}
}
andana.piede=[1.6,.42,.4,.55];andana.urto={tipo:'covone',what:'foglie',m:16,hold:0}

// ---- a banner over the street on a wire rope between two tall posts of its own, 8.2 x .95 m, its lower edge su metres over the road (the State wants 4.4, trucks are
// 4.1): vinyl with half moons cut into it for the wind, eyelets, snap hooks, a light rope from each lower corner. u across the road, its middle at u,o; y the road there,
// span between the posts, ya and yb the ground at them, testo: [big, small]. M 160, X 230, Y 1500 (one a village). Read from both sides
const FESTE=[['HARVEST FESTIVAL','SATURDAY & SUNDAY  10 TO 5  ·  ON THE GREEN'],['FALL FOLIAGE WEEKEND','CRAFTS  ·  CIDER  ·  LIVE MUSIC  ·  RAIN OR SHINE'],['APPLE CIDER DAYS','HAYRIDES  ·  PIE CONTEST  ·  FREE PARKING'],['PUMPKIN WALK TONIGHT','500 LANTERNS  ·  6 TO 9 PM  ·  BRING A FRIEND']]
const TELI=[['#efe6d0','#8f2a14','#2c3a22','#c9761d'],['#7d2413','#f0e2bd','#e6b04a','#d9882a'],['#24402c','#f1e6c8','#e4b24e','#c9601f'],['#d8871f','#2a1a10','#4a1c0e','#f3e3bd']]
export function striscione({M,X,Y},K,F,u,o,y,{seed=0,atl,testo,tinta,w=8.2,h=.95,su:alto=5.35,span=15.6,ya=y,yb=y}={}){
  F=gira(F,u,o,0);const H=k=>K.hash(seed*1.31+6.6,k),z1=y+alto+h,u0=-span/2,u1=span/2,a=at(F,u0,0,ya),b=at(F,u1,0,yb),i=floor(H(1)*4),[t1,t2]=testo||FESTE[i],col=TELI[tinta??floor(H(2)*4)]
  const fune=u=>{const s=u<0?u/u0:u/u1;return z1+.05+.3*s**1.8},vento=.05+.13*H(3),z=(x,t)=>vento*t*cos(x*PI/w*.9)*(1+.3*sin(x*1.7+seed))+.035*t*sin(x*4.1+seed*3),q=(x,t)=>at(F,x,z(x,t),fune(x)-.05-h*t-.02*t*(abs(x)/(w/2))**2)
  const disegna=(g_,W,h_)=>{const T=W,k=h_;g_.save();g_.fillStyle=col[0];g_.fillRect(0,0,T,k);g_.strokeStyle=col[1];g_.lineWidth=k*.028;g_.strokeRect(k*.09,k*.09,T-k*.18,k*.82)
    const zucca_=(x,y_,r)=>{g_.fillStyle=col[3];for(const [e,m] of [[-.62,.62],[.62,.62],[-.3,.74],[.3,.74],[0,.8]]){g_.beginPath();g_.ellipse(x+e*r,y_,r*.48,r*m,0,0,7);g_.fill();g_.strokeStyle=col[1];g_.globalAlpha=.35;g_.lineWidth=k*.012;g_.stroke();g_.globalAlpha=1}g_.fillStyle=col[2];g_.fillRect(x-r*.09,y_-r*1.12,r*.2,r*.4)},foglia_=(x,y_,r,a_)=>{g_.save();g_.translate(x,y_);g_.rotate(a_);g_.fillStyle=col[1];g_.beginPath();for(let j=0;j<=22;j++){const e=j/22*TAU,p=r*(.55+.45*abs(cos(e*2.5))**.8)*(1-.25*(sin(e)>.8));g_[j?'lineTo':'moveTo'](cos(e-PI/2)*p,sin(e-PI/2)*p)}g_.fill();g_.fillRect(-r*.04,r*.3,r*.08,r*.9);g_.restore()}
    zucca_(k*.62,k*.55,k*.3);zucca_(T-k*.62,k*.55,k*.3);foglia_(k*1.22,k*.36,k*.17,-.4);foglia_(T-k*1.22,k*.36,k*.17,.5)
    riga(g_,t1,SLAB,T/2,k*(t2?.4:.52),T-k*3.1,k*(t2?.5:.62),col[1]);if(t2)riga(g_,t2,SANS,T/2,k*.77,T-k*2.2,k*.17,col[2])
    g_.strokeStyle='rgba(20,16,12,.55)';g_.lineWidth=k*.014;for(let j=0;j<6;j++){g_.beginPath();g_.arc(T*(j+.5)/6,k*(j%2?.7:.62),k*.075,.15,PI-.15);g_.stroke()} // (the cuts for the wind)
    g_.restore();usura(g_,W,h_,.7,seed)}
  const R=foglio({atl},'festa'+t1+col[0],w,h,disegna,150),dr=F.tx*F.nz-F.tz*F.nx>0?1:-1
  if(M){for(const s of [1,-1]){const S=R?su([.5,.5,.5]):K.sty(C.TRIM,[.5,.45,.36]),X_=passi(0,1,12),v_=p=>s>0?p:1-p;rete(M,(p,t)=>{const x=dr*(p-.5)*w,v=q(x,t);return [v[0]+F.nx*s*.006,v[1],v[2]+F.nz*s*.006]},X_,[0,.5,1],S,(p,t)=>R?[R[0]+(R[2]-R[0])*v_(p),(R[3]+(R[1]-R[3])*t)*32]:[p*w,t*h],[F.nx*s,0,F.nz*s])} // (both sides on one grid: cut along the other diagonal the back came through the front)
    for(const [p,u] of [[a,u0],[b,u1]]){const t=fune(u)+.34,S=K.sty(C.PALO,scegli([[.21,.178,.148],[.27,.255,.235],[.16,.125,.095]],H(4)),{g:p[1],e:t,seed:H(5)*200|0});tubo(M,[[p[0],p[1]-.3,p[2]],[p[0],t,p[2]]],[.125,.085],9,S)}}
  if(X){const f=nudo(K,[.3,.305,.31]),bianca=K.sty(C.TRIM,[.42,.4,.35]);tubo(X,passi(u0,u1,14).map(u=>at(F,u,0,fune(u))),.0065,3,f,{tappi:false})
    for(const s of [-1,1]){const p=q(s*w/2,1),e=s<0?u0:u1,m=at(F,(s*w/2+e)/2,z(s*w/2,1)*.5,p[1]-.22);tubo(X,curva([piu(p,[0,.03,0]),m,at(F,e,.0,p[1]+.1)],3),.0055,3,bianca,{tappi:false});giro(X,at(F,e,0,p[1]+.1),SU,[[.108,-.03],[.112,0],[.108,.03]],9,bianca)}}
  if(Y){const o=nudo(K,[.4,.29,.12],{logoro:.1}),f=nudo(K,ZINCO,{logoro:.4}),n=14;for(let j=0;j<=n;j++){const x=(j/n-.5)*(w-.12),p=q(x,.045),d=at(F,x,z(x,0),fune(x));for(const s of [1,-1])giro(Y,[p[0]+F.nx*s*.0095,p[1],p[2]+F.nz*s*.0095],[F.nx*s,0,F.nz*s],[[.026,0],[.024,.004],[.012,.004]],8,o);tubo(Y,[p,piu(p,[F.nx*.012,.03,F.nz*.012]),d,piu(p,[-F.nx*.012,.03,-F.nz*.012])],.0032,3,f,{chiuso:true})}
    for(const s of [-1,1]){const e=s<0?u0:u1,c_=at(F,e,0,fune(e)),t=[F.tx*-s,0,F.tz*-s];giro(Y,piu(c_,t,.09),t,[[.014,0],[.018,.012],[.018,.03],[0,.034]],6,f);tubo(Y,[piu(c_,t,.16),piu(c_,t,.42)],.013,6,f);giro(Y,piu(c_,t,-.1),t.map(v=>-v),[[.03,0],[.03,.006],[.012,.008],[.012,.024],[0,.026]],6,f)}} // turnbuckle, eye bolt and its nut behind the post
}
striscione.urto={tipo:'palo',what:'legno',m:260,hold:4200}

// ---- a table before a cafe, .6 m across, with two folding chairs of steel and slats; u along the wall. Somebody has left a cup, a plaid lies over one back. ombrello 1:
// its umbrella is tied up for the year. M 50, X 560, Y 1500
const VERNICI=[[.025,.06,.035],[.2,.022,.018],[.035,.037,.04],[.05,.11,.13],[.34,.33,.29]]
function sediola(X,Y,M,K,G,y,S,V,seed){
  const q=(a,b,z)=>at(G,a,b,y+z),dietro=z=>.02-.19*(z-.4)/.44
  if(M)scatola(M,G,-.17,.17,-.14,.17,y+.413,y+.417,V,'td')
  if(X){for(const s of [-1,1]){tubo(X,[q(s*.2,.21,0),q(s*.195,.02,.4),q(s*.19,-.17,.84)],.0088,4,S);tubo(X,[q(s*.176,-.21,0),q(s*.176,.19,.452)],.0088,4,S)}
    for(let i=0;i<6;i++){const b=.178-.067*i;scatola(X,G,-.186,.186,b-.027,b+.027,y+.455-.004*i,y+.468-.004*i,V,i?'fbtd':'fblrtd')}
    for(const z of [.69,.79])asse(X,q(-.205,dietro(z)+.012,z),q(.205,dietro(z)+.012,z),unit([G.nx,.4,G.nz]),.058,.011,V,0)}
  if(Y){for(const [a,b,z] of [[.186,-.2,.012],[.19,.2,.02],[.182,-.02,.215]])tubo(Y,[q(-a,b,z),q(a,b,z)],.0065,5,S);for(const s of [-1,1]){for(const z of [.69,.79])borchia(Y,q(s*.19,dietro(z)+.0185,z),unit([G.nx,.4,G.nz]),.0065,.004,S,6);borchia(Y,q(s*.206,.055,.33),[G.tx*s,0,G.tz*s],.011,.007,S,6);for(const [b,z] of [[.21,0],[-.21,0]])torre(Y,G,s*(b>0?.2:.176),b,y,[[.0135,-.002],[.0135,.028],[.0095,.032]],7,K.sty(C.TRIM,[.018,.018,.018]))}}
}
export function caffe({M,X,Y},K,F,u,o,y,{seed=0,atl,ombrello,col}={}){
  const h=k=>K.hash(seed*1.47+8.3,k),c=col||scegli(VERNICI,h(1)),S=smalto(K,c,{g:y,basso:[y,.1,.4],logoro:.1}),V=K.sty(C.TRIM,h(2)<.5?c:[.23,.15,.085],{seed:3}),om=ombrello??(h(3)<.4?1:0);F=gira(F,u,o,.12*(h(4)-.5))
  if(M)torre(M,F,0,0,y,[[0,.722],[.26,.722],[.26,.736],[0,.736]],6,S)
  if(X){torre(X,F,0,0,y,[[om?.02:0,.715],[.285,.715],[.3,.717],[.3,.739],[.288,.744],[om?.02:0,.744]],16,S);torre(X,F,0,0,y,[[.022,.03],[.022,.715]],7,S);for(let i=0;i<3;i++){const a=TAU*i/3+.4,p=(r,z)=>at(F,cos(a)*r,sin(a)*r,y+z);tubo(X,[p(.02,.2),p(.12,.13),p(.27,.008)],[.014,.013,.011],4,S)}}
  for(const [s,k] of [[-1,5],[1,6]]){const a=(h(k)-.5)*.7,r=.5+.12*h(k+2),G=gira(F,s*r,.05*(h(k+4)-.5),s*(PI/2)*-1*-1+a);sediola(X,Y,M,K,verso(G,F,-s),y,S,V,seed+s)}
  if(Y){giro(Y,at(F,0,0,y+.7115),SU,[[.27,-.012],[.284,-.006],[.27,0]],24,S);const p=(a,b)=>at(F,a,b,y+.7445),cer=K.sty(C.TRIM,scegli([[.55,.53,.48],[.05,.09,.12],[.24,.07,.03]],h(20)))
    for(const [a,b,k] of [[-.15,.09,21],[.16,-.07,22]])if(h(k)<.72){const v=p(a,b);giro(Y,v,SU,[[.035,.001],[.07,.008],[.073,.012],[.035,.006],[0,.006]],14,cer);giro(Y,piu(v,[0,.006,0]),SU,[[.024,0],[.034,.02],[.039,.062],[.036,.062],[.033,.05],[0,.05]],12,cer);giro(Y,piu(v,[0,.0565,0]),SU,[[.0335,0],[0,.0005]],10,K.sty(C.TRIM,[.03,.014,.006]));const m=TAU*h(k+3),e=[cos(m),0,sin(m)];tubo(Y,[[.036,.056],[.057,.05],[.056,.03],[.034,.022]].map(([r,z])=>piu(piu(v,e,r),[0,z,0])),.0042,5,cer,{tappi:false})}
    if(!om)piccola(Y,p(.02,.13),.055+.02*h(24),K.sty(C.PUMPKIN,scegli([[.42,.13,.012],[.5,.44,.33],[.2,.16,.05]],h(25)),{seed:9}),12,6)
    foglie(Y,K,F,-.24,.24,-.2,.2,y+.746,3,seed+3,.045);foglie(Y,K,F,-.95,.95,-.6,.6,y+.005,9,seed+7);foglia(Y,K,at(F,-.52,.03,y+.472),seed+5,.05)}
  if(om)parasole({M,X,Y},K,F,0,0,y,{seed})
}
// the frame G turned by quarters until its front looks along s times the wall's own way
const verso=(G,F,s)=>({ox:G.ox,oz:G.oz,...((a)=>({tx:-a.nz*1,tz:a.nx*1,nx:a.nx,nz:a.nz}))((()=>{const k=G.nx*F.tx+G.nz*F.tz;return sign(k)===sign(s)?{nx:G.nx,nz:G.nz}:{nx:-G.nx,nz:-G.nz}})())})
caffe.piede=[.8,.3,.7,.4];caffe.urto={tipo:'sedia',what:'ferro',m:26,hold:0}

// ---- a market umbrella, folded and tied, in a foot of cast iron, 2.45 m. M 20, X 410, Y 160
const TENDE=[[.035,.075,.04],[.16,.018,.02],[.38,.33,.24],[.045,.055,.09]]
export function parasole({M,X,Y},K,F,u,o,y,{seed=0,col,piede=1}={}){
  const h=k=>K.hash(seed*2.9+1.7,k),c=col||scegli(TENDE,h(1)),S=K.sty(C.TRIM,c,{seed:4}),n=8,R=[[1.0,.06],[1.05,.098],[1.4,.088],[1.44,.07],[1.48,.086],[1.95,.075],[2.28,.05],[2.38,.02]],legno=K.sty(L.LUMBER,[.36,.23,.12],{seed:2});F=gira(F,u,o,TAU*h(2))
  if(M)torre(M,F,0,0,y,[[0,1.06],[.052,1.06],[.045,1.9],[0,2.3]],5,S)
  if(X){torre(X,F,0,0,y,[[.019,.03],[.019,1.1]],7,legno);if(piede)torre(X,F,0,0,y,[[.23,0],[.235,.03],[.2,.055],[.05,.075],[.04,.2],[.02,.21]],12,smalto(K,[.03,.031,.033],{g:y,logoro:.2}))
    rete(X,(z,a)=>{const j=min(R.length-2,max(0,floor(z))),k=z-j,r=R[j][1]+(R[j+1][1]-R[j][1])*k,q=r*(1+.24*cos(a*n+z*.5)),b=a+.09*z;return at(F,cos(b)*q,sin(b)*q,y+R[j][0]+(R[j+1][0]-R[j][0])*k)},passi(0,R.length-1,R.length-1),passi(0,TAU,n*2),S,(z,a)=>[a*.1,R[min(R.length-1,round(z))][0]],(z,a)=>[F.tx*cos(a+.09*z)+F.nx*sin(a+.09*z),0,F.tz*cos(a+.09*z)+F.nz*sin(a+.09*z)],.02);torre(X,F,0,0,y,[[.018,2.36],[.024,2.39],[.026,2.42],[.012,2.45],[0,2.455]],7,legno)}
  if(Y){giro(Y,at(F,0,0,y+1.44),SU,[[.083,-.016],[.086,0],[.083,.016]],16,K.sty(C.TRIM,c.map(v=>v*.7)));for(let i=0;i<4;i++){const a=TAU*i/4;tubo(Y,[at(F,cos(a)*.03,sin(a)*.03,y+.99),at(F,cos(a)*.05,sin(a)*.05,y+1.06)],.005,4,legno)}tubo(Y,[at(F,.02,0,y+.36),at(F,.055,0,y+.36)],.006,5,nudo(K,ZINCO));giro(Y,at(F,.055,0,y+.36),[F.tx,0,F.tz],[[.006,0],[.018,.004],[.018,.012],[0,.014]],7,K.sty(C.TRIM,[.02,.02,.02]))}
}
parasole.piede=[.24,-.24,1.2,.5]

// ---- a rail on castors with flannel shirts, coats and jeans at a third off, before the outfitter's door: 1.5 x .5 m, 1.62 high, u along the wall. A card on top, tags,
// a carton of hats below. M 20, X 700, Y 1900
const STOFFE=[[.018,.028,.062],[.22,.06,.018],[.02,.052,.028],[.36,.31,.235],[.27,.155,.026],[.055,.09,.15],[.1,.013,.018],[.13,.135,.145],[.07,.045,.03]]
const QUADRI=[['#7d1f1a','#1a1718','#c9b48c'],['#24402f','#141c22','#c9a03c'],['#28406a','#6d221c','#ddd2bb'],['#a8642a','#3d2415','#e8dcc0']]
const flanella=(o,i)=>foglio(o,'flanella'+i,.34,.34,(g,W,H)=>{const [a,b,c]=QUADRI[i];g.fillStyle=a;g.fillRect(0,0,W,H);g.globalAlpha=.6;g.fillStyle=b;for(const x of [0,.5]){g.fillRect(W*x,0,W*.25,H);g.fillRect(0,H*x,W,H*.25)}g.globalAlpha=.75;g.fillStyle=c;for(const x of [.115,.365,.615,.865]){g.fillRect(W*x,0,W*.02,H);g.fillRect(0,H*x,W,H*.02)}g.globalAlpha=1},300)
export function abiti({M,X,Y},K,F,u,o,y,{seed=0,atl,n=12}={}){
  const h=k=>K.hash(seed*1.91+2.8,k),f=nudo(K,[.5,.51,.52],{logoro:.12}),w=.72,zr=1.6;F=gira(F,u,o,.14*(h(1)-.5))
  if(M)scatola(M,F,-.52,.52,-.11,.11,y+.9,y+1.4,K.sty(C.TRIM,[.03,.022,.02]),'fblrtd')
  if(X){for(const s of [-1,1]){tubo(X,[at(F,s*w,0,y+.1),at(F,s*w,0,y+zr)],.013,6,f);tubo(X,[at(F,s*w,-.25,y+.095),at(F,s*w,.25,y+.095)],.013,5,f)}tubo(X,[at(F,-w,0,y+zr),at(F,w,0,y+zr)],.013,6,f);tubo(X,[at(F,-w,0,y+.2),at(F,w,0,y+.2)],.011,5,f)}
  for(let i=0;i<n;i++){const s=k=>K.hash(seed*3.3+i*5.9,k),a=(i-(n-1)/2)*(1.2/n)+.02*(s(1)-.5),t=.16*(s(2)-.5),G=gira(F,a,.02*(s(3)-.5),PI/2+t),lungo=.66+.3*s(4)**2,mezzo=.215+.03*s(5),p=s(6)<.55?floor(s(7)*4):-1,r=p<0?null:flanella({atl},p),S=r?su([.5,.5,.5]):K.sty(C.TRIM,p<0?scegli(STOFFE,s(8)):[.12,.04,.03]),z0=y+zr-.085
    // the cloth hangs from the hanger: neck, slope of the shoulders, chest, hem
    const R=[[0,.062,.018],[.016,.082,.026],[.072,mezzo-.022,.032],[.105,mezzo,.036],[.34,mezzo+.004,.042],[min(.68,lungo*.96),mezzo+.009,.044],[lungo,mezzo+.012,.046]],g=(z,b)=>{const j=min(R.length-2,max(0,floor(z))),k=z-j,q=e=>R[j][e]+(R[j+1][e]-R[j][e])*k,c=cos(b),e=sin(b);return at(G,sign(c)*abs(c)**.8*q(1),e*q(2)*(1+.25*sin(b*3+i*2+z)),z0-q(0))},N=6
    if(X)rete(X,g,[0,2,4,5,6],passi(PI/2,PI/2+TAU,N),S,(z,b)=>{const v=R[round(z)][0]/.34,m=v%2>1?2-v%2:v%2,k=.5+.5*cos(b);return r?[r[0]+(r[2]-r[0])*(.02+.96*k),(r[1]+(r[3]-r[1])*(.02+.96*m))*32]:[b*.05,v]},(z,b)=>[G.tx*cos(b)*.2+G.nx*sin(b),.05,G.tz*cos(b)*.2+G.nz*sin(b)],.04)
    if(Y){const wire=nudo(K,[.4,.4,.4]);rete(Y,(z,b)=>at(G,cos(b)*(.066+.012*z),sin(b)*(.026+.012*z),z0+.012-.034*z),[0,1],passi(0,TAU,8),S,(z,b)=>r?[r[0]+(r[2]-r[0])*(.5+.4*cos(b)),(r[1]+(r[3]-r[1])*(.2+.15*z))*32]:[b*.05,z*.03],(z,b)=>[G.tx*cos(b)+G.nx*sin(b)*2,.3,G.tz*cos(b)+G.nz*sin(b)*2],.04);tubo(Y,[at(G,0,0,z0-.02),at(G,0,0,z0+.03),at(G,.018,0,z0+.06),at(G,.016,0,z0+.092),at(G,-.006,0,z0+.1),at(G,-.016,0,z0+.085)],.0022,3,wire,{tappi:false})
      if(s(9)<.8)for(const e of [-1,1]){const m=.47+.08*s(10),P=[at(G,e*(mezzo-.035),0,z0-.075),at(G,e*(mezzo+.012),.008,z0-.17),at(G,e*(mezzo+.02),.016*e,z0-m)],Q=[.03,.044,.036];tubo(Y,P,Q,6,r?K.sty(C.TRIM,[[.1,.02,.015],[.02,.05,.03],[.022,.045,.1],[.24,.09,.025]][p]):S)}
      if(s(11)<.5){const q=at(G,mezzo+.03,.03,z0-.42);quadro(Y,q,[F.nx,0,F.nz],SU,.035,.06,foglio({atl},'cartellino',.035,.06,(g_,W,H_)=>{g_.fillStyle='#f4efe2';g_.fillRect(0,0,W,H_);riga(g_,'$24',FAT,W/2,H_*.58,W*.8,H_*.32,'#8f1f14')},500))}}}
  if(Y){for(const s of [-1,1])for(const b of [-.24,.24]){giro(Y,at(F,s*w-.012,b,y+.04),[F.tx,0,F.tz],[[0,0],[.036,.002],[.04,.006],[.04,.018],[.036,.022],[0,.024]],12,K.sty(C.TRIM,[.02,.02,.021]));tubo(Y,[at(F,s*w,b,y+.095),at(F,s*w,b,y+.055)],.009,5,f)}
    const r=foglio({atl},'saldi'+floor(h(6)*3),.36,.26,(g,W,H)=>{const i=floor(h(6)*3);g.fillStyle=['#f3ecd8','#b3271b','#f3d25a'][i];g.fillRect(0,0,W,H);const c=['#9c1f14','#fff4e0','#1f1a14'][i];riga(g,['ALL FLANNELS','FALL SALE','SWEATERS & COATS'][i],FAT,W/2,H*.3,W*.86,H*.26,c);riga(g,['30% OFF','1/2 PRICE','$20 & UP'][i],FAT,W/2,H*.68,W*.8,H*.36,c);usura(g,W,H,.8,3)},330),e=.34*(h(7)-.5)
    if(r){for(const s of [1,-1]){const G=s>0?F:{...F,tx:-F.tx,tz:-F.tz,nx:-F.nx,nz:-F.nz};stampa(Y,G,s*e-.18,s*e+.18,.003,y+zr+.05,y+zr+.31,r)}tubo(Y,[at(F,e,0,y+zr),at(F,e,0,y+zr+.06)],.008,5,f)}
    foglie(Y,K,F,-.8,.8,-.45,.5,y+.005,8,seed+4)}
}
abiti.piede=[.75,.24,.8,.45];abiti.urto={tipo:'sedia',what:'telo',m:34,hold:0}

// ---- apples of New York before the market: a slanted stand of boards, n crates wide and two deep, a card with name and price at each, cider in jugs beside it, a board
// over it. 1.8 x .8 m, 1.4 high. M 12, X 440, Y 3000
const colma=(V,k)=>(g,W,H)=>{g.fillStyle=css(V[2].map(v=>v*.12));g.fillRect(0,0,W,H);const r=W*.082;for(let j=0;j<6;j++)for(let i=0;i<8;i++){const x=(i+(j%2)*.5)*r*1.78+r*.4*sin(i*7+j*3+k),y=j*r*1.52+r*.4*cos(i*5+j*11+k),t=.75+.4*abs(sin(i*3.7+j*5.1+k)),G=g.createRadialGradient(x-r*.25,y-r*.3,r*.1,x,y,r);G.addColorStop(0,css(V[2].map(v=>min(1,v*t*1.35+.03))));G.addColorStop(.6,css(V[2].map(v=>v*t)));G.addColorStop(1,css(V[3].map(v=>v*t*.45)));g.fillStyle=G;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillStyle=css([.05,.03,.012]);g.beginPath();g.arc(x+r*.12,y-r*.1,r*.11,0,7);g.fill()}}
// the skin of an apple as one sees it from above: dark at the stem, its colour, stripes, freckles, the green or gold that shows toward the flower end
const buccia=(V,k)=>(g,W,H)=>{const [,,a,b]=V,G=g.createLinearGradient(0,0,0,H);G.addColorStop(0,css([.045,.03,.012]));G.addColorStop(.07,css(mista_(a,b,.55).map(v=>v*.7)));G.addColorStop(.2,css(a));G.addColorStop(.62,css(a.map(v=>v*1.12)));G.addColorStop(1,css(b));g.fillStyle=G;g.fillRect(0,0,W,H);const h=j=>{const s=sin(j*12.9898+k*7.31)*43758.5453;return s-floor(s)};const forte=V[0]==='GOURDS'?1:.45;for(let j=0;j<26;j++){g.globalAlpha=(.1+.22*h(j))*forte;g.fillStyle=css((j%3?b:a).map(v=>min(1,v*(j%3?1.1:.5))));g.fillRect(W*h(j+40),H*(.08+.2*h(j+80)),W*(.01+.022*h(j+120)),H*(.4+.5*h(j+160)))}for(let j=0;j<40;j++){g.globalAlpha=.35;g.fillStyle=css(mista_(a,[.62,.55,.36],.6));g.fillRect(W*h(j+200),H*(.15+.8*h(j+240)),W*.014,H*.018)}g.globalAlpha=1}
const mista_=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
const VARIETA=[['McINTOSH','2.49 lb',[.3,.035,.02],[.22,.2,.04]],['EMPIRE','2.29 lb',[.2,.016,.014],[.26,.06,.03]],['CORTLAND','1.99 lb',[.34,.05,.03],[.3,.24,.06]],['GOLDEN','2.49 lb',[.5,.37,.06],[.38,.33,.08]],['MUTSU','2.79 lb',[.28,.33,.06],[.3,.32,.09]],['MACOUN','2.99 lb',[.13,.012,.018],[.2,.03,.03]],['GOURDS','3 for $5',[.46,.2,.03],[.2,.26,.06]]]
export function mele({M,X,Y},K,F,u,o,y,{seed=0,atl,n=3}={}){
  const h=k=>K.hash(seed*1.53+9.1,k),w=n*.57;F=gira(F,u,o,.05*(h(1)-.5));const a0=.56,c=cos(a0),s=sin(a0),q=(a,b,z)=>at(F,a,.03+b*c+z*s,y+.68-b*s+z*c),su_=unit([F.nx*s,c,F.nz*s]),B=(i,l=.6,col=[.3,.23,.16])=>tavola(K,col.map(v=>v*(.8+.4*h(40+i))),l,.08,seed*2.7+i,{paint:1,seed:floor(h(70+i)*200)})
  if(M)asse(M,q(-w/2+.07,0,.047),q(w/2-.07,0,.047),su_,.6,.05,K.sty(C.TRIM,[.2,.05,.025]),0,'fblrtd')
  if(X){for(const e of [-1,1]){const l=e*(w/2-.03);asse(X,at(F,l,.42,y),at(F,l,.42,y+.44),[F.nx,0,F.nz],.045,.045,B(1),0,'fblr');asse(X,at(F,l,-.34,y),at(F,l,-.34,y+1.42),[F.nx,0,F.nz],.045,.045,B(2,1.4),0,'fblrtd');asse(X,q(l,-.44,-.02),q(l,.46,-.02),su_,.04,.05,B(3,.9),0,'fblrtd')}
    for(const b of [-.36,-.12,.12,.36])asse(X,q(-w/2-.02,b,.012),q(w/2+.02,b,.012),su_,.13,.018,B(4+b*10,w),0,'fblrtd');asse(X,q(-w/2,.462,.03),q(w/2,.462,.03),su_,.02,.07,B(9,w),0,'fblrtd')}
  for(let j=0;j<2;j++)for(let i=0;i<n;i++){const k=j*n+i,V=VARIETA[(floor(h(3)*7)+k*(1+floor(h(4)*3)*2))%7],a=(i-(n-1)/2)*.57,b=j?-.2:.21,piena=.55+.45*h(20+k),P=(p,r,z)=>q(a+p,b+r,z),zc=.09+.06*piena
    if(X){for(const e of [-1,1])asse(X,P(e*.247,-.17,.11),P(e*.247,.17,.11),su_,.014,.17,B(10+k,.36),0,'fblrt');asse(X,P(-.254,.177,.11),P(.254,.177,.11),su_,.012,.17,B(20+k,.55),0,'fblrtd');asse(X,P(-.254,-.177,.11),P(.254,-.177,.11),su_,.012,.17,B(30+k,.55),0,'fbt')
      const R_=foglio({atl},'colma'+V[0],.47,.33,colma(V,k),250);rete(X,(p,r)=>P(p*.24,r*.17,zc-.03+.05*(1-p*p)*(1-r*r)),passi(-1,1,3),passi(-1,1,2),R_?su([.5,.5,.5]):K.sty(C.TRIM,V[2].map(v=>v*.45)),(p,r)=>R_?[R_[0]+(R_[2]-R_[0])*(p+1)/2,(R_[1]+(R_[3]-R_[1])*(r+1)/2)*32]:[p*.24,r*.17],su_)}
    if(Y){const m=k=>K.hash(seed*4.1+a*7+b*3,k),B_=foglio({atl},'buccia'+V[0],.16,.09,buccia(V,k),760);for(let e=0;e<15;e++){const p=((e%5)-2)*.093+.022*(m(e)-.5)+(floor(e/5)%2?.028:-.012),r=(floor(e/5)-1)*.098+.02*(m(e+20)-.5);if(m(e+40)>.62+.6*piena)continue;const R=(V[0]==='GOURDS'?.046:.039)*(.9+.2*m(e+60)),t=.8+.45*m(e+80),z=zc-.03+.05*(1-(p/.236)**2)*(1-(r/.166)**2)
        const n=unit(piu(su_,[m(e+90)-.5,0,m(e+95)-.5],.6)),e0=unit(croce(n,[m(e+30),.2,.7])),e1=croce(n,e0),c_=P(p,r,z),S=B_?su([.5*t,.5*t,.5*t]):smalto(K,V[2].map(v=>v*t),{logoro:0});rete(Y,(b,a)=>piu(piu(piu(c_,e0,cos(b)*cos(a)*R),e1,cos(b)*sin(a)*R),n,sin(b)*R*(.93-.16*max(0,sin(b))**8)),[-.08,.72,PI/2],passi(0,TAU,8),S,(b,a)=>B_?[B_[0]+(B_[2]-B_[0])*(.03+.94*a/TAU),(B_[1]+(B_[3]-B_[1])*(.03+.94*max(0,b)/(PI/2)))*32]:[a*.05,b*.05],(b,a)=>[e0[0]*cos(a)*cos(b)+e1[0]*sin(a)*cos(b)+n[0]*sin(b),e0[1]*cos(a)*cos(b)+e1[1]*sin(a)*cos(b)+n[1]*sin(b),e0[2]*cos(a)*cos(b)+e1[2]*sin(a)*cos(b)+n[2]*sin(b)],.04)}
      const r_=foglio({atl},'mela'+V[0],.17,.11,(g,W,H)=>{g.fillStyle='#f6f1e2';g.fillRect(0,0,W,H);g.fillStyle='#2d5a34';g.fillRect(0,0,W,H*.12);riga(g,V[0],FAT,W/2,H*.38,W*.9,H*.32,'#2a1d14');riga(g,V[1],FAT,W/2,H*.74,W*.84,H*.32,'#a52a1a')},470);if(r_){const t=unit([F.nx,.35,F.nz]),p=P(.09*(m(90)-.5),-.15,.29);quadro(Y,p,t,SU,.17,.11,r_);quadro(Y,piu(p,t,-.003),t.map(v=>-v),SU,.17,.11,null);tubo(Y,[P(.09*(m(90)-.5),-.155,.1),piu(p,t,-.006)],.0022,3,nudo(K,ZINCO),{tappi:false})}}}
  const R=foglio({atl},'mele'+floor(h(5)*2),1.5,.27,(g,W,H)=>{const i=floor(h(5)*2);g.fillStyle=['#efe5cb','#2b4a2f'][i];g.fillRect(0,0,W,H);g.strokeStyle=['#7d2a1c','#e9dcb4'][i];g.lineWidth=H*.05;g.strokeRect(H*.08,H*.08,W-H*.16,H*.84);riga(g,['NEW YORK APPLES','APPLES  ·  CIDER  ·  PIES'][i],SLAB,W/2,H*.53,W*.88,H*.62,['#8c2416','#f0e4bf'][i]);usura(g,W,H,1.4,6)},210)
  if(X){const L_=min(1.5,w-.06);cassa(X,F,-L_/2,L_/2,-.317,-.297,y+1.125,y+1.395,B(35,1.5,[.24,.2,.15]),0,'fblrtd');if(R)stampa(X,F,-L_/2,L_/2,-.285,y+1.125,y+1.395,R)}
  if(Y){const amb=K.sty(C.TRIM,[.16,.055,.012]),latte=K.sty(C.TRIM,[.5,.48,.42]);for(let i=0;i<4;i++){const e=h(8)<.5?1:-1,p=at(F,e*(w/2+.12+.17*(i>>1))+.02*h(60+i),.12+.19*(i&1),y);giro(Y,p,SU,[[.066,0],[.074,.012],[.074,.15],[.06,.19],[.022,.225],[.02,.24]],10,amb);giro(Y,p,SU,[[.024,.236],[.024,.258],[0,.26]],8,i&2?K.sty(C.TRIM,[.03,.1,.05]):latte);tubo(Y,[[.02,.232],[.05,.24],[.062,.2]].map(([r,z])=>piu(p,[F.tx*r,z,F.tz*r])),.008,5,amb,{tappi:false})}
    foglie(Y,K,F,-w/2,w/2,.35,.7,y+.005,7,seed+4);sporco(Y,K,F,-w/2+.03,.42,.03,y,seed);sporco(Y,K,F,w/2-.03,.42,.03,y,seed+1)}
}
mele.piede=[.85,.38,.8,.55];mele.urto={tipo:'mobile',what:'legno',m:75,hold:0}

// ---- before the hardware store, the week the first snow was in the forecast: rakes and snow shovels in a galvanized can, sacks of ice melt on a pallet, a card. 1.6 x .6 m
// M 38, X 560, Y 1500
const PALE=[[.02,.05,.16],[.25,.02,.018],[.02,.021,.023],[.03,.09,.05]]
function sacco(W,F,u,o,y,w,d,h,S,seed,na=10){rete(W,(b,a)=>{const e=v=>sign(v)*abs(v)**.42,c=e(cos(b)),k=1+.035*sin(a*3+seed)+.03*sin(b*4+a*2+seed*2);return at(F,u+e(cos(a))*c*w/2*k,o+e(sin(a))*c*d/2*k,y+h/2+e(sin(b))*h/2*(1+.12*sin(a*2+seed)))},[-PI/2+.02,-.75,0,.75,PI/2-.02],passi(0,TAU,na),S,(b,a)=>[a*.1,b*.1],(b,a)=>[F.tx*cos(a)*cos(b)+F.nx*sin(a)*cos(b),sin(b),F.tz*cos(a)*cos(b)+F.nz*sin(a)*cos(b)],.03)}
export function attrezzi({M,X,Y},K,F,u,o,y,{seed=0,atl}={}){
  const h=k=>K.hash(seed*1.21+4.7,k),Z=nudo(K,ZINCO,{g:y,basso:[y,.12,.35],logoro:.18}),e=h(1)<.5?1:-1,G=gira(F,u-e*.42,o,.2*(h(2)-.5)),P=gira(F,u+e*.42,o,.1*(h(3)-.5)),lg=K.sty(L.LUMBER,[.42,.31,.18],{seed:5})
  if(M){torre(M,G,0,0,y,[[.2,.02],[.21,.56],[0,.56]],6,Z);scatola(M,P,-.21,.21,-.1,.1,y+.13,y+.39,K.sty(C.TRIM,[.22,.24,.27]),'fblrt')}
  if(X){torre(X,G,0,0,y,[[.215,0],[.222,.03],[.245,.66],[.253,.665],[.253,.68],[.236,.68],[.23,.6]],14,Z);piatto(X,passi(0,TAU,8).slice(1).map(a=>at(G,cos(a)*.235,sin(a)*.235,y+.6)),SU,K.sty(C.TRIM,[.02,.02,.02]))
    for(let i=0;i<4;i++)asse(X,at(P,-.42,-.21+i*.14,y+.105),at(P,.42,-.21+i*.14,y+.105),SU,.09,.016,tavola(K,[.33,.27,.19],.84,.09,i+seed),0,'fblrtd');for(const a of [-.36,0,.36])scatola(X,P,a-.03,a+.03,-.26,.26,y,y+.096,K.sty(L.LUMBER,[.26,.21,.15],{seed:3}),'fblr')
    for(let i=0;i<3;i++)for(let j=0;j<(i<2?1:1);j++){const S=K.sty(C.TRIM,i%2?[.5,.5,.48]:[.42,.45,.5],{seed:2});sacco(X,P,.02*(h(20+i)-.5)+(i===2?.05:0),.02*(h(24+i)-.5),y+.112+i*.112,.68-.02*i,.42,.125,S,seed+i)}}
  // the shovels, blades up
  for(let i=0;i<3;i++){const s=k=>K.hash(seed*2.3+i*4.9,k),a=TAU*(i/3+.12*s(1)),r=.1,p=at(G,-cos(a)*r,-sin(a)*r,y+.05),d=unit([(G.tx*cos(a)+G.nx*sin(a))*.17,1,(G.tz*cos(a)+G.nz*sin(a))*.17]),lat=unit(croce(d,[F.nx,0,F.nz])),n=croce(lat,d),l=1.0+.08*s(2),q=(x,z,b)=>piu(piu(piu(p,d,l+z),lat,x),n,b),col=PALE[floor(s(3)*4)],S=K.sty(C.TRIM,col)
    if(X){tubo(X,[p,q(0,.1,0)],.0145,5,lg);for(const v of [1,-1])rete(X,(z,x)=>q(x*(.235-.015*z),z*.36,.05-.055*(1-x*x)-.03*sin(z*PI)+.0015*v),[0,.5,1],passi(-1,1,4),S,(z,x)=>[x*.2,z*.3],n.map(k=>k*v))}
    if(Y){tubo(Y,[q(0,-.02,.008),q(0,.14,.004),q(0,.24,-.012)],[.021,.021,.008],7,S);tubo(Y,[q(-.215,.362,.052),q(-.1,.362,.01),q(0,.362,-.002),q(.1,.362,.01),q(.215,.362,.052)],.0045,4,nudo(K,ZINCO));if(s(4)<.6){const c_=q(.06,.18,.03);quadro(Y,piu(c_,n,.004),n,d,.07,.09,foglio({atl},'badile',.07,.09,(g,W,H)=>{g.fillStyle='#f2d94e';g.fillRect(0,0,W,H);riga(g,'$19',FAT,W/2,H*.42,W*.8,H*.46,'#1a1a1a');riga(g,'99',FAT,W/2,H*.8,W*.5,H*.24,'#1a1a1a')},420))}}}
  if(Y){for(let i=0;i<2;i++){const a=TAU*(i/2+.2+.1*h(30+i)),p=at(G,-cos(a)*.13,-sin(a)*.13,y+.06),b=piu(p,unit([(G.tx*cos(a)+G.nx*sin(a))*.24,1,(G.tz*cos(a)+G.nz*sin(a))*.24]),1);rastrello_(Y,K,G,p,b,h(33+i))}
    for(const z of [.2,.4])giro(Y,at(G,0,0,y+z),SU,[[.2235+z*.034,-.012],[.231+z*.034,0],[.2235+z*.034,.012]],20,Z);for(const s of [-1,1]){const p=(a,z)=>at(G,s*(.247+a),0,y+z);giro(Y,p(0,.5),[G.tx*s,0,G.tz*s],[[.03,0],[.03,.004],[.022,.008],[0,.008]],8,Z);tubo(Y,[at(G,s*.258,-.055,y+.5),at(G,s*.268,-.05,y+.45),at(G,s*.268,.05,y+.45),at(G,s*.258,.055,y+.5)],.0045,5,Z)}
    const r=foglio({atl},'ghiaccio50',.4,.24,(g,W,H)=>{g.fillStyle='#1f4f8f';g.fillRect(0,0,W,H);g.fillStyle='#eef3f7';g.fillRect(0,H*.6,W,H*.4);riga(g,'ICE MELT',FAT,W/2,H*.32,W*.88,H*.4,'#fff');riga(g,'50 LB  ·  WORKS TO 5°F',SANS,W/2,H*.8,W*.86,H*.2,'#1f4f8f')},300);for(let i=0;i<3;i++)quadro(Y,at(P,.0,.216+.004*i,y+.176+i*.112),[P.nx,.05,P.nz],SU,.36,.085,r&&[r[0],r[1],r[2],r[3]])
    foglie(Y,K,F,u-.8,u+.8,o+.2,o+.6,y+.005,8,seed+4);sporco(Y,K,G,0,0,.215,y,seed)}
}
attrezzi.piede=[.8,.24,.6,.5];attrezzi.urto={tipo:'lamiera',what:'latta',m:70,hold:0}

// ---- what the antique shop carries out every morning: two milk cans, a wagon wheel against the wall, a crate of old bottles, a sled. o 0 = the wall. 1.9 x .6 m. M 40, X 640,
// Y 1300
export function anticaglie({M,X,Y},K,F,u,o,y,{seed=0,atl}={}){
  const h=k=>K.hash(seed*1.67+3.3,k),e=h(1)<.5?1:-1;F=gira(F,u,o,0);const lato=e>0?F:{...F,tx:-F.tx,tz:-F.tz},V=nudo(K,[.24,.235,.225],{g:y,logoro:.3,basso:[y,.2,.35],eta:1}),rosso=smalto(K,[.14,.03,.02],{g:y,logoro:.34,basso:[y,.2,.35],eta:1}),W_=(i,l=1,c=[.24,.2,.16])=>tavola(K,c.map(v=>v*(.75+.5*h(50+i))),l,.07,seed*3.1+i,{paint:1,seed:floor(h(80+i)*200)})
  // milk cans
  for(const [i,a,b,S] of [[0,.35,.34,V],[1,.68,.27,h(2)<.5?rosso:V]]){const p=[[.142,0],[.15,.012],[.15,.36],[.14,.42],[.095,.5],[.085,.56]];if(M)torre(M,lato,a,b,y,[[.12,.02],[.12,.38],[0,.52]],5,S);if(X){torre(X,lato,a,b,y,p,12,S);torre(X,lato,a,b,y,[[.108,.56],[.112,.575],[.112,.6],[.06,.62],[0,.625]],12,S)}
    if(Y){for(const s of [-1,1]){const c=TAU*h(4+i)+(s>0?PI:0),q=(r,z,t=0)=>at(lato,a+cos(c)*r-sin(c)*t,b+sin(c)*r+cos(c)*t,y+z);tubo(Y,[q(.118,.44,-.045),q(.165,.47,-.045),q(.17,.5,0),q(.165,.47,.045),q(.118,.44,.045)],.0065,5,S)}torre(Y,lato,a,b,y,[[.151,.1],[.1545,.106],[.1545,.118],[.151,.124]],16,S);posa_(Y,K,lato,a,b,.15,y,seed+i)}}
  // the wheel leans on the wall: rim, twelve spokes, hub with its iron band
  {const R=.46,c0=-.42,t=.17,g=(r,a,z=0)=>{const v=r*sin(a)+R+.012;return at(lato,c0+r*cos(a),.055+(2*R-v)*t+z,y+v*cos(t))},S=W_(1,1,[.21,.155,.11]),n=[F.nx,t,F.nz],fe=nudo(K,RUGGINE_,{logoro:.8});
    if(M)manto(M,[R-.05,R-.012].map(r=>passi(0,TAU,10).map(a=>g(r,a))),[0,1].map(()=>passi(0,TAU,10).map(()=>unit(n))),[0,1].map(j=>passi(0,TAU,10).map(a=>[a*R,j*.05])),S)
    if(X){tubo(X,passi(0,TAU,18).slice(1).map(a=>g(R-.03,a)),.03,5,S,{chiuso:true});for(let i=0;i<12;i++){if(i===floor(h(9)*20))continue;const a=TAU*i/12+.13;tubo(X,[g(.05,a),g(R-.045,a)],[.017,.013],4,S,{tappi:false})}giro(X,g(0,0,-.05),unit(n),[[.05,0],[.062,.03],[.062,.1],[.045,.13],[.03,.145],[0,.146]],9,S)}
    if(Y){for(const z of [-.017,.017])tubo(Y,passi(0,TAU,28).slice(1).map(a=>g(R-.0005,a,z)),.0035,4,fe,{chiuso:true});giro(Y,g(0,0,-.05),unit(n),[[.0625,.04],[.0655,.043],[.0655,.057],[.0625,.06]],14,fe);giro(Y,g(0,0,-.05),unit(n),[[.032,.144],[.034,.15],[.026,.156],[.012,.157]],10,fe)}}
  // crate of bottles, and over it the sled against the wall
  {const a=-1.0+.0,b=.27,w=.23,d=.155,z=.24;if(M)scatola(M,lato,a-w+.02,a+w-.02,b-d+.02,b+d-.02,y+.02,y+z-.06,W_(2),'fblrt');if(X){for(const s of [-1,1]){scatola(X,lato,a-w,a+w,b+s*d-.007,b+s*d+.007,y+.125,y+z,W_(3+s),'fbtd');scatola(X,lato,a-w,a+w,b+s*d-.007,b+s*d+.007,y,y+.112,W_(5+s),'fbt');scatola(X,lato,a+s*w-.009,a+s*w+.009,b-d-.007,b+d+.007,y,y+z+.01,W_(7+s),'fblrtd')}}
    if(Y){for(let i=0;i<8;i++){const p=at(lato,a-.16+.105*(i%4)+.015*h(20+i),b+(i<4?-.065:.07),y+.06),c=scegli([[.02,.055,.04],[.1,.045,.012],[.2,.26,.27],[.03,.06,.1]],h(30+i)),l=.8+.35*h(40+i);giro(Y,p,SU,[[.034,0],[.034,.14*l],[.026,.18*l],[.0125,.215*l],[.0125,.26*l],[.0155,.262*l],[.0155,.275*l],[.009,.276*l]],7,smalto(K,c,{logoro:0}))}
      const r=foglio({atl},'cassa'+floor(h(6)*2),.36,.09,(g,W,H)=>{g.clearRect(0,0,W,H);g.fillStyle='#8d7a5e';g.fillRect(0,0,W,H);riga(g,['SPRING WATER  ·  12 QTS','MILK  ·  RETURN THIS CRATE'][floor(h(6)*2)],SLAB,W/2,H*.5,W*.94,H*.62,'#4a1c14');usura(g,W,H,2.4,7)},330);if(r)stampa(Y,lato,a-.18,a+.18,b+d+.0105,y+.013,y+.103,r)}}
  {const a=1.12,q=(x,z,k=0)=>at(lato,a+x,.05+.2*(1-z/1.05)+k,y+z),S=W_(12,1,[.3,.1,.06]);if(X){for(const x of [-.1,0,.1])asse(X,q(x,.12,.03),q(x,.98,.03),[F.nx,.19,F.nz],.07,.012,W_(13+x*10,1,[.32,.2,.11]),0,'fblrtd');for(const s of [-1,1])tubo(X,curva([q(s*.16,.02,.0),q(s*.16,.5,-.005),q(s*.15,.92,.005),q(s*.13,1.05,.05),q(s*.1,1.06,.09)],2),.008,4,nudo(K,RUGGINE_,{logoro:.7}))}
    if(Y){for(const z of [.25,.55,.85]){asse(Y,q(-.17,z,.014),q(.17,z,.014),[F.nx,.19,F.nz],.03,.016,S);for(const x of [-.1,0,.1])borchia(Y,q(x,z,.0365),unit([F.nx,.19,F.nz]),.006,.003,nudo(K,ZINCO),6)}asse(Y,q(-.24,.97,.04),q(.24,.97,.04),[F.nx,.19,F.nz],.035,.016,S);tubo(Y,curva([q(-.22,.97,.055),q(-.12,.7,.075),q(.02,.62,.08),q(.13,.72,.075),q(.22,.97,.055)],4),.004,4,K.sty(C.TRIM,[.4,.36,.28]),{tappi:false})}}
  if(Y){const p=at(lato,.35,.34,y+.627),r=foglio({atl},'cartellino2',.075,.05,(g,W,H)=>{g.fillStyle='#efe6cf';g.fillRect(0,0,W,H);riga(g,'$45',SERIF,W/2,H*.55,W*.7,H*.62,'#2a2320')},420);if(r)quadro(Y,at(lato,.35,.494,y+.33),[F.nx,.15,F.nz],SU,.075,.05,r);foglie(Y,K,lato,-1.2,1.3,.1,.65,y+.005,12,seed+3);mucchio(Y,K,lato,0,.02,y,2,10,seed+9,1)}
}
const RUGGINE_=[.13,.055,.025],posa_=(W,K,F,u,o,r,y,s)=>{sporco(W,K,F,u,o,r,y,s);mucchio(W,K,F,u,o-r*.95,y,r*2,3,s+11)}
anticaglie.piede=[1.2,.28,.6,.5];anticaglie.urto={tipo:'lamiera',what:'latta',m:60,hold:0}

// ---- a game in chalk on the slabs before a house where children live: hopscotch, a sun, a pumpkin with a face, BOO, and the box of chalk left out. u along the walk, 4.2 x 1.3 m.
// Lines of a centimetre and a half, worn where feet went. Y 620
const CIFRE=[0,[[.5,0,.5,1],[.5,1,.25,.8]],[[.1,.8,.4,1],[.4,1,.85,.75],[.85,.75,.1,0],[.1,0,.9,0]],[[.1,1,.85,1],[.85,1,.45,.58],[.45,.58,.88,.3],[.88,.3,.5,0],[.5,0,.1,.12]],[[.7,0,.7,1],[.7,1,.1,.35],[.1,.35,.95,.35]],[[.85,1,.2,1],[.2,1,.15,.55],[.15,.55,.7,.6],[.7,.6,.85,.3],[.85,.3,.5,0],[.5,0,.1,.1]],[[.75,1,.25,.5],[.25,.5,.2,.15],[.2,.15,.55,0],[.55,0,.85,.25],[.85,.25,.6,.5],[.6,.5,.25,.42]],[[.1,1,.9,1],[.9,1,.4,0]],[[.5,.52,.2,.75],[.2,.75,.5,1],[.5,1,.8,.75],[.8,.75,.5,.52],[.5,.52,.15,.25],[.15,.25,.5,0],[.5,0,.85,.25],[.85,.25,.5,.52]]],GESSI=[[.5,.485,.47],[.5,.27,.31],[.27,.38,.48],[.5,.45,.22],[.32,.46,.3]]
export function gesso({M,X,Y},K,F,u,o,y,{seed=0}={}){
  if(!Y)return
  const dr=F.tx*F.nz-F.tz*F.nx>0?1:-1,h=k=>K.hash(seed*2.03+1.9,k),q=(a,b)=>at(F,u+a,o+b,y+.0056),Z=GESSI.map(c=>K.sty(C.LEAF,c,{seed:3}));let n=0
  const linea=(a,b,c,d,S,w=.015)=>{const l=hypot(c-a,d-b)||1,ex=-(d-b)/l*w/2,ey=(c-a)/l*w/2,k=n++,j=t=>K.hash(seed+k*1.7,t)-.5,m=[a+(c-a)*(.4+.2*j(1))+ex*j(2)*1.4,b+(d-b)*(.4+.2*j(1))+ey*j(2)*1.4],P=[[a+.012*j(3),b+.012*j(4)],m,[c+.012*j(5),d+.012*j(6)]];if(j(7)>.46)return;manto(Y,P.map((p,i)=>{const z=i===1?.7+.5*(j(8)+.5):.75+.4*(j(9)+.5);return [q(p[0]-ex*z,p[1]-ey*z),q(p[0]+ex*z,p[1]+ey*z)]}),P.map(()=>[SU,SU]),P.map((_,i)=>[[i*.1,0],[i*.1,.02]]),S)}
  const giro_=(a,b,r,S,m=11,k=1)=>{for(let i=0;i<m;i++){const t=TAU*i/m,e=TAU*(i+1)/m;linea(a+cos(t)*r,b+sin(t)*r*k,a+cos(e)*r,b+sin(e)*r*k,S)}}
  const l=.36,S0=Z[floor(h(1)*3)],caselle=[[0,0,1],[1,0,2],[2,0,3],[3,-.5,4],[3,.5,5],[4,0,6],[5,-.5,7],[5,.5,8]],x0=-2.05
  for(const [i,j,c] of caselle){const a=x0+i*l,b=j*l-l/2+.1,S=h(2)<.5?S0:Z[(i+floor(h(3)*5))%5];linea(a,b,a+l,b,S);linea(a,b+l,a+l,b+l,S);if(j<=0)linea(a,b,a,b+l,S);if(j>0)linea(a,b,a,b+l,S);if(i===5||i===2&&j===0||i===4)linea(a+l,b,a+l,b+l,S)
    for(const [p,r,s,t] of CIFRE[c])linea(a+l*.28+r*l*.44,b+l*.5+dr*(p-.5)*l*.42,a+l*.28+t*l*.44,b+l*.5+dr*(s-.5)*l*.42,Z[(c+floor(h(4)*5))%5],.012)} // (the figures are read from where one begins)
  {const a=.62,b=.14,r=.2;giro_(a,b,r,Z[3],10);for(let i=0;i<9;i++){const t=TAU*i/9;linea(a+cos(t)*r*1.25,b+sin(t)*r*1.25,a+cos(t)*r*1.65,b+sin(t)*r*1.65,Z[3])}linea(a-.07,b-.05,a-.07,b-.08,Z[3]);linea(a+.07,b-.05,a+.07,b-.08,Z[3]);linea(a-.09,b+.05,a,b+.09,Z[3]);linea(a,b+.09,a+.09,b+.05,Z[3])}
  {const a=1.32,b=.1,r=.23,S=Z[1];giro_(a,b,r,S,12,.82);giro_(a,b,r*.5,S,8,1.6);linea(a,b-r*.82,a+.03,b-r*1.15,Z[4],.022);for(const s of [-1,1]){linea(a+s*.05,b-.03,a+s*.12,b-.03,Z[3]);linea(a+s*.12,b-.03,a+s*.085,b-.1,Z[3]);linea(a+s*.085,b-.1,a+s*.05,b-.03,Z[3])}for(let i=0;i<4;i++)linea(a-.12+.06*i,b+.07+(i&1)*.04,a-.06+.06*i,b+.07+(i&1?0:1)*.04,Z[3])}
  {const H=.2,W=.13,S=Z[2],m=1.93,p=(x,z)=>[m+dr*(x-W*1.6),.2-z*H],T=(x,z,x1,z1)=>linea(...p(x,z),...p(x1,z1),S,.018);T(0,0,0,1);for(const z of [0,.5]){T(0,z,W*.8,z+.12);T(W*.8,z+.12,W*.8,z+.4);T(W*.8,z+.4,0,z+.5)}for(const x of [1.55,2.75])giro_(...p(W*x,.5),H*.48,S,8,1)}
  {const G=gira(F,u+.3+1.2*h(6),o-.42,TAU*h(7));cassa(Y,G,-.055,.055,-.035,.035,y,y+.028,K.sty(C.TRIM,[.42,.3,.05]),.002);for(let i=0;i<4;i++){const a=TAU*h(10+i),p=at(G,.12+.1*h(14+i),.09*(h(18+i)-.5)*2,y+.009);tubo(Y,[p,piu(p,[cos(a)*.05,0,sin(a)*.05])],.0085,6,Z[i%5])}}
}

// ---- a tricycle somebody was called in from: 12-inch front wheel, red frame, a step behind, streamers at the grips. u the way it looks. .72 m long, .55 high. M 30, X 520, Y 1100
export function triciclo({M,X,Y},K,F,u,o,y,{seed=0,col}={}){
  const h=k=>K.hash(seed*1.39+5.5,k),c=col||scegli([[.3,.018,.014],[.3,.018,.014],[.03,.09,.2],[.33,.12,.2]],h(1)),S=smalto(K,c,{g:y,logoro:.16}),B=smalto(K,[.5,.49,.45],{g:y,logoro:.12}),N=K.sty(C.TRIM,[.018,.018,.019]),cr=nudo(K,[.5,.51,.52],{logoro:.15}),G=gira(F,u,o,TAU*h(2)),v=.5*(h(3)-.5),q=(a,b,z)=>at(G,a,b,y+z),fr=(a,b,z)=>{const x=a-.2,k=cos(v),s=sin(v);return q(.2+x*k-b*s,x*s+b*k,z)} // (fr: what turns with the handlebar)
  const asse_=(p,r)=>unit(piu(r,p,-1))
  if(M){scatola(M,G,-.29,-.14,-.155,.155,y+.131,y+.139,S,'fblrtd');for(const s of [1,-1])manto(M,[.133,.14].map(r=>passi(0,TAU,10).map(a=>fr(.26+cos(a)*r,0,.152+sin(a)*r))),[0,1].map(()=>passi(0,TAU,10).map(()=>[G.nx*s,0,G.nz*s])),[0,1].map(j=>passi(0,TAU,10).map(a=>[a*.1,j*.01])),N)}
  const ruota=(P,r,rg)=>{const n=16,A=passi(0,TAU,n).slice(1);if(X){tubo(X,A.map(a=>P(cos(a)*(r-rg),0,r+sin(a)*(r-rg))),rg,5,N,{chiuso:true});giro(X,P(0,-.016,r),asse_(P(0,0,r),P(0,.05,r)),[[.02,0],[.02,.032],[0,.033]],8,cr)}if(Y){tubo(Y,passi(0,TAU,20).slice(1).map(a=>P(cos(a)*(r-rg*2.05),0,r+sin(a)*(r-rg*2.05))),.0055,4,B,{chiuso:true});for(let i=0;i<10;i++){const a=TAU*i/10,s=i%2?.01:-.01;tubo(Y,[P(cos(a)*.016,s,r+sin(a)*.016),P(cos(a+.12)*(r-rg*2),0,r+sin(a+.12)*(r-rg*2))],.0016,3,cr,{tappi:false})}}}
  ruota((a,b,z)=>fr(.26+a,b,z),.152,.0155);for(const s of [-1,1])ruota((a,b,z)=>q(-.22+a,s*.205+b,z),.102,.014)
  if(X){tubo(X,curva([q(-.2,0,.125),q(-.05,0,.17),q(.09,0,.32),q(.185,0,.395)],2),.0165,7,S);for(const s of [-1,1])tubo(X,[fr(.26,s*.032,.152),fr(.225,s*.032,.31),fr(.205,s*.016,.36)],.009,5,S);tubo(X,[fr(.2,0,.35),fr(.185,0,.5)],.012,6,S);tubo(X,[fr(.13,-.19,.52),fr(.18,-.1,.525),fr(.185,0,.5),fr(.18,.1,.525),fr(.13,.19,.52)],.0085,5,cr);tubo(X,[q(-.22,-.2,.102),q(-.22,.2,.102)],.009,5,cr)
    cassa(X,G,-.3,-.13,-.165,.165,y+.128,y+.142,S,.004);rete(X,(a,b)=>q(-.03+a*.1*(1-.12*b*b),b*(.085-.045*max(0,a)),.352+.018*a*a+(a<-.6?.015:0)-.022*b*b),passi(-1,1,4),passi(-1,1,4),S,(a,b)=>[a*.1,b*.1]);tubo(X,[q(-.03,0,.345),q(-.045,0,.2)],.011,6,cr)}
  if(Y){for(const s of [-1,1]){tubo(Y,[fr(.125,s*.21,.519),fr(.155,s*.15,.5225)],.0145,7,N);for(let i=0;i<7;i++){const k=j=>K.hash(seed+i*3.3+s,j),p=fr(.123,s*.213,.518),a=[G.tx*(-.3+.5*k(1))+G.nx*s*.5,0,G.tz*(-.3+.5*k(1))+G.nz*s*.5];nastro(Y,[p,piu(p,[a[0]*.05,-.01,a[2]*.05]),piu(p,[a[0]*.1,-.06-.02*k(2),a[2]*.1]),piu(p,[a[0]*.12,-.13-.04*k(3),a[2]*.12])],[.6,.2,.7],.0035,K.sty(C.TRIM,scegli([[.5,.48,.45],[.35,.02,.03],[.03,.1,.3]],k(4))))}
      const t=s*.075,z=.152+s*.055;tubo(Y,[fr(.26,s*.034,.152),fr(.26,t,.152),fr(.3,t,z),fr(.3,s*.13,z)],.0065,5,cr);cassa(Y,gira(G,...(p=>[(p[0]-G.ox)*G.tx+(p[2]-G.oz)*G.tz,(p[0]-G.ox)*G.nx+(p[2]-G.oz)*G.nz])(fr(.3,s*.128,z)),v),-.028,.028,-.036,.036,y+z-.011,y+z+.011,N,.004)}
    const p=fr(.18,.06,.535);giro(Y,p,SU,[[.021,0],[.021,.008],[.014,.018],[0,.021]],10,cr);for(const a of [-.28,-.24,-.2,-.16])tubo(Y,[q(a,-.14,.1435),q(a,.14,.1435)],.0022,3,B);foglia(Y,K,q(-.02,.01,.375),seed+2,.05);foglie(Y,K,G,-.36,.36,-.34,.34,y+.006,5,seed+6)}
}
triciclo.piede=[.3,.2,.35,.5];triciclo.urto={tipo:'sedia',what:'ferro',m:6,hold:0}

// ---- what a shop carries out before its front, by its trade: one to three of these things, clear of its doors and of what stands there already. u runs from 0 to len along the
// front, o+ to the street; tratti: [from,to,all that its board says] of each shop; giu(u,o): the paving there; porte: the middles of the doors; occupato: [from,to] along the front;
// fondo: how deep the porch is, if there is one. Gives back [what, u, o] of all it has put there
const MESTIERI=[[/hardware|feed|garden/i,['attrezzi','mele']],[/antique|gallery|bazaar|second hand/i,['anticaglie','sedia']],[/general store/i,['mele','attrezzi','anticaglie']],[/market|grocery|deli|convenience|pantry|farm/i,['mele','caffe']],
  [/cafe|coffee|beans|pizz|restaurant|margarit|brew|tap ?house|diner|bak|ice cream|chocolat|wolf|tavern/i,['caffe','caffe','caffe']],[/outfit|gift|souvenir|fly shop|book|craft|square/i,['abiti','sedia']]]
const COSE={caffe:[caffe,.98,1.02,1.6],mele:[mele,1.14,.58,1.1],attrezzi:[attrezzi,.92,.46,.95],anticaglie:[anticaglie,1.36,.03,.7],abiti:[abiti,.86,.62,1.1],sedia:[(W,K,F,u,o,y,a)=>sedia(W,K,F,u,o,y,{...a,tipo:1}),.42,.62,1.1]}
const sul=(W,F,a,b)=>{if(!W)return W;const Q=Object.create(W);Q.vtx=(p,...r)=>W.vtx([p[0],p[1]+((p[0]-F.ox)*F.tx+(p[2]-F.oz)*F.tz)*a+((p[0]-F.ox)*F.nx+(p[2]-F.oz)*F.nz)*b,p[2]],...r);return Q}
export function apparecchia({M,X,Y},K,F,tratti,giu,{seed=0,atl,porte=[],occupato=[],fondo=9}={}){
  const messi=[];for(const [n,[u0,u1,nome]] of tratti.entries()){
  const H=k=>K.hash(seed*1.07+2.3+n*5.9,k),voci=MESTIERI.find(v=>v[0].test(nome))?.[1];if(!voci)continue
  let liberi=[[u0+.3,u1-.3]];const via=(a,b)=>{liberi=liberi.flatMap(([p,q])=>b<=p||a>=q?[[p,q]]:[[p,a],[b,q]]).filter(([p,q])=>q-p>.8)}
  for(const d of porte)via(d-.82,d+.82);for(const [a,b] of occupato)via(a,b)
  for(const [i,v] of voci.entries()){const [f,w,o,fuori]=COSE[v],L=liberi.filter(([p,q])=>q-p>=2*w).sort((a,b)=>b[1]-b[0]-a[1]+a[0])[0];if(!L||fuori>fondo)continue
    const u=L[0]+w+(L[1]-L[0]-2*w)*(v==='caffe'?(H(10+i)<.5?.04:.96):.15+.7*H(10+i)),e=w*.75,b=min(o,.35),[c,l,r,d,z]=[[u,o],[u-e,o],[u+e,o],[u,o-b],[u,o+b]].map(([a,b])=>giu(a,b));via(u-w,u+w)
    if([c,l,r,z].some(v=>v==null||!isFinite(v)))continue
    const G=gira(F,u,o,0),a=(r-l)/(2*e),g=d!=null&&abs(d+z-2*c)<.04?(z-d)/(2*b):(z-c)/b;if(abs(l+r-2*c)>.05||d>c+.05||abs(a)>.08||abs(g)>.07)continue // (a step, a bank or a steep place under it)
    f({M:sul(M,G,a,g),X:sul(X,G,a,g),Y:sul(Y,G,a,g)},K,F,u,o,c,{seed:floor(seed+i*37+n*53)%229,atl});messi.push([v,u,o])}}
  return messi
}
