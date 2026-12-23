// Three electric cars of today, built like the others with tools/lamiera.mjs (sheet, knife, probes) and the parts of tools/carrozze-2.mjs.
//   trillium  Volta Trillium   saloon under one sweep of glass, closed nose, a hair of light across the tail
//   shale     Volta Shale      wedge of bare steel with a bed
//   keuka     Volta Keuka      the saloon's taller sister, a bar of light at both ends
// Makes and badges are invented. Car frame: x right, y up, -z ahead, metres.
import {Mesh,rbox,tube} from './coach.mjs'
import {Foglio,tasca,fuga,poligono,rmax,add,sub,cross,norm,dot,smoothstep,mix} from './lamiera.mjs'
import {liscia,breve,telo,tondino,listello,tratto,alza,due,targa,vani,disco,labbro,sensori,taglia,vetrata,archi,specchio,tergi,forme,lamiere,tornio,gomma,razze,mozzo,finito,scritta,calice,proiettore,dadi,rete,morbido,tondi,calata,doppio,guide,senza,sweep} from './carrozze-2.mjs'
import {rientra} from './carrozze-4.mjs'
import {vissuto} from './minuti.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,atan2,round,floor,ceil}=Math,KEY=2**26

// Where a field takes the value L on a sheet: chains of {p,n}.
function isolinea(f,sd,L,zona=()=>true){
  const v=new Map(),val=i=>{let x=v.get(i);if(x===undefined)v.set(i,x=zona(f.P[i],f.A[i])?sd(f.P[i],f.A[i],f.N[i])-L:null);return x},pt=new Map(),vicini=new Map()
  const taglio=(i,j)=>{const k=i<j?i*KEY+j:j*KEY+i;if(!pt.has(k)){const t=val(i)/(val(i)-val(j));pt.set(k,{p:f.P[i].map((x,c)=>x+(f.P[j][c]-x)*t),n:norm(f.N[i].map((x,c)=>x+(f.N[j][c]-x)*t))})}return k},lega=(a,b)=>{(vicini.get(a)??vicini.set(a,[]).get(a)).push(b)}
  for(let t=0;t<f.T.length;t+=3){const q=[f.T[t],f.T[t+1],f.T[t+2]],w=q.map(val);if(w.some(x=>x===null))continue;const c=[];for(let e=0;e<3;e++)if(w[e]>=0!==w[(e+1)%3]>=0)c.push(taglio(q[e],q[(e+1)%3]));if(c.length===2){lega(c[0],c[1]);lega(c[1],c[0])}}
  const visti=new Set(),out=[],segui=k=>{const r=[];while(k!==undefined&&!visti.has(k)){visti.add(k);r.push(pt.get(k));k=vicini.get(k).find(q=>!visti.has(q))}return r}
  for(const giro of [1,2])for(const [k,l] of vicini)if(!visti.has(k)&&(giro>1||l.length<2)){const r=segui(k);if(r.length>1){if(l.length>1)r.push(r[0]);out.push(r)}}
  return out
}
// The fine dots with which the black print of a pane fades out into the glass. Rows from its edge inwards, smaller and smaller.
function puntini(mesh,f,sd,bordo,{h=-.0035,zona,passo=.0080,righe=[[.0036,.0021],[.0092,.0016],[.0142,.0011]],specchio=true}={}){
  righe.forEach(([d,r],q)=>{for(const c of isolinea(f,sd,bordo-d,zona)){
    let s=q%2*passo/2;for(let i=0;i+1<c.length;i++){const a=c[i],b=c[i+1],e=sub(b.p,a.p),l=hypot(...e);for(;s<l;s+=passo){const p=add(a.p,e,s/l),n=norm(add(a.n,sub(b.n,a.n),s/l)),t=norm(e),w=cross(n,t),o=add(p,n,h+.0005)
      for(const g of specchio&&abs(p[0])>.004?[1,-1]:[1]){const m0=mesh.count;for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){const x=add(add(o,t,u*r),w,v*r);mesh.vert([x[0]*g,x[1],x[2]],[n[0]*g,n[1],n[2]],2)}g>0?mesh.idx.push(m0,m0+1,m0+2,m0,m0+2,m0+3):mesh.idx.push(m0,m0+2,m0+1,m0,m0+3,m0+2)}}s-=l}}})
}
// ================================================================ Volta Trillium
// A step whose bend begins and ends softly too: at the ends of smoothstep a mirrored trunk gets a kink.
const molle5=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*t*(t*(6*t-15)+10)}
export function trilliumSpec(){
  const naso=-2.285,coda=2.435,R=.334,axles=[-1.44,1.435],Ra=.368,ya=.342
  const W=liscia([[naso,.79],[-2.0,.866],[-1.44,.903],[-.8,.897],[0,.896],[.8,.902],[1.435,.907],[2.0,.878],[coda,.80]])
  const S={naso,coda,axles,R,Ra,ya,punta:{len:.64,n:2.55},fondo:{len:.50,n:2.9},passo:.032,fitto:.017}
  S.sotto=liscia([[naso,.205],[-2.1,.170],[-1.9,.150],[1.7,.150],[2.05,.185],[coda,.27]])
  S.cinta=liscia([[naso,.585],[-2.1,.690],[-1.8,.788],[-1.44,.856],[-1.0,.889],[-.5,.909],[0,.925],[.6,.950],[1.2,.982],[1.7,1.010],[2.1,1.024],[coda,1.018]])
  S.alto=liscia([[naso,.600],[-2.1,.706],[-1.8,.805],[-1.44,.884],[-1.1,.934],[-.8,.955],[0,.960],[.8,.986],[1.4,1.036],[1.92,1.078],[2.2,1.080],[coda,1.066]])
  // the crease from lamp to lamp; the edge of light above the sill, only between the wheels
  const riga=z=>.8198+.0399*z,forte=z=>molle5(-2.02,-1.52,z)*molle5(2.24,1.84,z),orlo=z=>.338+.012*z*z,soglia=z=>molle5(-1.20,-.50,z)*molle5(1.20,.50,z)
  S.cresta=2.1;S.spalla={w:z=>mix(.095,.080,forte(z)),h:z=>mix(.095,.056,forte(z))};S.riga=riga
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.58,(y-ya-.13)*.93);b+=(k?.025:.022)*(1-molle5(.08,.56,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),yc=.60,k=forte(z),e=soglia(z),yr=riga(z),yo=orlo(z),yS=S.cinta(z)-S.spalla.h(z)
    // without the crease: a soft roll, as nose and tail have it
    const molle=y<yc?.058*pow((yc-y)/(yc-yb),2.3):.030*pow((y-yc)/max(.05,yS-yc),2)
    // with it: leaning in above, hollow below, out again to the edge of the sill and under
    let d;if(y>=yr)d=.30*(y-yr)+.6*(y-yr)**2
    else{const u=(yr-y)/(yr-yo),f=.35+.65*e,giu=max(0,(u-1)*(yr-yo));d=u<1?.010*u*u+.0110*sin(PI*u)*f:.010+giu*(.20+.08*e)+.50*giu*giu;d=mix(.058*pow(max(0,(yc-y)/(yc-yb)),2.3)+.025*(yr-max(y,yc)),d,f)}
    return W(z)-mix(molle,d,k)+gonfio(z,y)}
  // the wings rise a little over the bonnet, which is one even crown and nowhere hollow; a small lip ends the tail
  S.gobba=(x,z)=>.0075*exp(-(((x-.725)/.16)**2))*molle5(-2.12,-1.40,z)*molle5(-.70,-1.22,z)+.013*pow(smoothstep(2.10,2.39,z),1.6)*(1-.6*smoothstep(.5,.8,x))
  S.nor=.13;S.opaco=26;S.cupi=4 // (nor: a mirrored trunk is wavy from a fifth of a degree on)
  S.celle=(x,y,z,m)=>m?.26:z<-1.9?.050:.080 // (no cell above that: a dent can only be as sharp as they are)
  S.linee=[{y:orlo},{y:riga}];S.righe={sotto:3,orlo:3,lati:24,spalla:8,tetto:32,quote:[.16,.62,.12]}
  S.F={zona:.82,p:3,f:breve([[.13,.11],[.20,.045],[.27,.016],[.35,.003],[.42,0],[.49,.005],[.545,.0055],[.585,.011],[.618,.033],[.66,.082],[.71,.158],[.78,.28]])}
  S.B={zona:.55,p:3,f:breve([[.16,.22],[.26,.12],[.34,.066],[.42,.028],[.50,.006],[.56,0],[.63,.005],[.69,.022],[.75,.044],[.82,.060],[.90,.064],[.97,.050],[1.02,.022],[1.055,.010],[1.085,.030]])}
  // highest above the front seats, then one long fall to the tail
  S.tetto={n:[18,10,52,18],yE:liscia([[-.15,1.330],[.05,1.374],[.2,1.381],[.45,1.374],[.7,1.354],[.95,1.323],[1.2,1.282]]),
    colmo:liscia([[-.15,1.388],[.05,1.437],[.15,1.441],[.35,1.436],[.6,1.416],[.9,1.378],[1.2,1.327]]),
    base:{zf:-1.045,bf:.27,r:.10,w:liscia([[-1,.722],[-.4,.772],[.3,.786],[.8,.768],[1.2,.722],[1.6,.648],[2.0,.560]]),zr:1.930,br:.13,rr:.12},
    tetto:{zf:-.15,bf:.13,r:.08,w:liscia([[-.15,.548],[.2,.566],[.7,.570],[1.2,.568]]),zr:1.08,br:.09,rr:.065},
    curva:[[.030,.040],[.022,.028],[.026,.046]],orlo:[.22,.034,.30],radice:(z,t)=>.004,righe:{vetro:20,orlo:9,tetto:12}}
  return S
}
// Nineteen inches: five pairs of blades that lean with the turning, turned faces over black, a pocket between the two of a pair, open nuts.
function ruotaTrillium(S,lite){
  const w=new Mesh(),rim=.2545,hw=.1175,n=5,nq=PI/n,xf=hw*.84,r0=.086,r1=rim-.0205
  const X=(r,q)=>{const k=smoothstep(.035,rim-.012,r);return mix(xf-.030,xf+.001,pow(k,.72))}
  gomma(w,{R:S.R,rim,hw,lite,passi:74,profondo:.0062,taglio:.10,spalla:.88,inclina:.32});marchio(w,S.R,rim,hw,'CONDOR E-TOUR  235/40R19',lite)
  const giro=(r,q)=>[r*cos(q),r*sin(q)],ap=r=>mix(.150,.225,(r-.06)/.17),sg=r=>.115*(r-.06)/.17,m=r=>mix(.0096,.0122,(r-.06)/.17)/r,N=9
  const tra=(a,b,qa,qb,c=.0065)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,c,3))}
  const gira=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),due_=f=>{const a=gira(f,2*nq),b=gira(f,-2*nq);return p=>min(f(p[1],p[2]),a(p[1],p[2]),b(p[1],p[2]))}
  const grande=due_(tra(r0,r1,r=>-nq+ap(r)+sg(r)+m(r),r=>nq-ap(r)+sg(r)-m(r),.009)),guscio=due_(tra(.092,r1,r=>nq-ap(r)+sg(r)+m(r),r=>nq+ap(r)+sg(r)-m(r))),fessura=due_(tra(.140,r1-.016,r=>nq-.016+sg(r)-.0018/r,r=>nq+.016+sg(r)+.0018/r,.004))
  const L=lite?2:4,foro={livelli:tasca({r:.0024,prof:.026,n:lite?1:3}).livelli.slice(0,L).concat([{d:-.0010,h:-.028}]),bande:[{},...Array(L-1).fill({m:15}),{m:15,buio:.6},{m:-1}]}
  razze(w,{n,r0:.026,r1:rim-.0125,X,m:53,lite,nr:15,nq:22,tagli:[{sd:grande,...foro},{sd:guscio,...tasca({r:.0016,prof:.0100,muro:54,m:54,buio:.75,sfondo:.85,n:lite?1:2})},{sd:fessura,livelli:[{d:0,h:0,s:0},{d:-.0012,h:-.0014,s:1.5},{d:-.0016,h:-.018}],bande:[{},{},{m:54,buio:.5},{m:-1}]},
    {sd:p=>hypot(p[1],p[2])-.0385,...tasca({r:.0014,prof:.0075,muro:54,m:54,buio:.7,sfondo:.8,n:lite?1:2})},...lite?[]:[{sd:p=>hypot(p[1]-.0585*cos(0),p[2])-.0118,...tasca({r:.0012,prof:.020,muro:54,m:54,buio:.6,sfondo:.4,n:2})}]]})
  mozzo(w,{rim,hw,xf,disco:.78,lite,m:53});if(!lite)dadi(w,5,.0585,X(.0585,0)-.0205,{r:.0090,h:.0125,m:15,lite})
  // cap with the bolt of the make
  const x0=X(.03,0);tornio(w,[[x0-.0070,.0345],[x0+.0002,.0342],[x0+.0014,.0326],[x0+.0010,.0300],[x0+.0016,.020],[x0+.0020,0]],k=>k<3?53:54,lite?24:48)
  if(!lite)sweep(w,[[.0145,.0052],[-.0018,-.0072],[.0018,.0072],[-.0145,-.0052]].map(([y,z])=>({p:[x0+.0014,y*1.05,z*1.05],n:[1,0,0]})),[[-.001,-.0021],[.0012,-.0012],[.0012,.0012],[-.001,.0021]],5)
  return w
}
// The larger of two distances, the corner between them rounded alike at every depth (the dots behind it turn with the edge of the glass).
const dolce=(k,a,b)=>max(a,b)+k*.25*max(0,1-abs(a-b)/k)**2
// A lamp under its clear cover: a fine gap all round, the black print along the edge of the cover flush with the paint, then the housing (finish `fondo`).
const lente=({w=.0022,r=.0014,bordo=.008,prof=.07,n=2,fondo=2}={})=>{
  const g=w/2+r,a=fuga({w,r,prof:.006,n,scalino:-.0002}),A=a.livelli.map(l=>({...l,d:l.d-g})),b=2*g+bordo,k=n+1
  return {livelli:[...A,{d:-b,h:-.0002,s:0},{d:-b-.0007,h:-.0005},{d:-b-.0012,h:-.0016},{d:-b-.0016,h:-prof}],bande:[...a.bande.slice(0,k+2),...Array(n+1).fill({m:2}),{m:2},{m:2},{m:2},{m:fondo,buio:.6},{m:fondo,buio:.6}]}
}
// A pane let in flush: rounded edge of the sheet, seal, black print, and where the program can draw them the dots in which the print ends.
const vetroD=({r=.0025,g=.007,nero=.03,fritta=.026,h=.0035,guarn,lite}={})=>{
  const v=vetrata({r,g,nero,h,guarn,lite});if(lite||!NUOVE)return v
  v.livelli.push({d:-g-nero-fritta,h:-h});v.bande.splice(-1,0,{m:52});return v
}
// What lies under the floor of an electric car: trays with ribs, the lid of the battery with its bolts, four pads for the jack, arms to the wheels.
function pancia(mesh,S,{xb=.66,zb=[-.98,.96],pezzo=(n,f)=>f()}={}){
  const y=S.sotto(0),lastra=(x0,x1,z0,z1,h,m=26)=>rbox(mesh,[(x0+x1)/2,y-h/2+.001,(z0+z1)/2],[(x1-x0)/2,h/2+.001,(z1-z0)/2],m,{e:.06,seg:[16,6]})
  lastra(-xb,xb,zb[0],zb[1],.007);for(let k=0;k<7;k++){const z=mix(zb[0]+.10,zb[1]-.10,k/6);rbox(mesh,[0,y-.0085,z],[xb*.93,.0022,.011],26,{e:.5,seg:[10,6]})}
  for(let k=0;k<9;k++)for(const s of [-1,1]){const z=mix(zb[0]+.03,zb[1]-.03,k/8);telo(mesh,8,2,(u,v)=>{const q=2*PI*u,r=[.0085,.0075,0][round(v*2)];return [s*(xb-.022)+r*cos(q),y-.007-[0,.0035,.0045][round(v*2)],z+r*sin(q)]},30,{chiusa:true,verso:[0,-1,0]})}
  for(const s of [-1,1])for(const z of [-.80,.80])telo(mesh,18,3,(u,v)=>{const q=2*PI*u,i=round(v*3),r=[.034,.034,.030,0][i];return [s*.745+r*cos(q),y-[0,.012,.014,.014][i],z+r*sin(q)]},3,{chiusa:true,verso:p=>[0,-1,0]})
  // below the front end of the battery: a thin sheet of its own with pressed beads, it tears and drags
  pezzo('under',()=>telo(mesh,24,20,(u,v)=>{const x=mix(-.53,.53,u),z=mix(S.naso+.37,zb[0]+.025,v),b=pow(max(0,cos(PI*(((u*5)%1)-.5))),4)*smoothstep(.05,.14,v)*smoothstep(.95,.86,v);return [x,y-.0088+.0035*b+.012*pow(abs(2*u-1),8)+.016*pow(1-v,6),z]},50,{verso:[0,-1,0]}))
  lastra(-.50,.50,zb[1]+.04,S.coda-.52,.005)
  for(const s of [-1,1])for(const [k,za] of S.axles.entries())for(const d of [-.13,.12])tube(mesh,[s*.40,y+.035,za+d*1.4],[s*.70,y+.055,za+d*.35],.016,.013,30,8)
}
// ---- what a crash can take off: every piece keeps its corners in one run of the list, nothing else uses them, and a plain dark well stays behind it.
// Takes the triangles that pass the test out of a sheet; they become a sheet of their own.
const estrai=(f,test)=>{const g=new Foglio(),T=[],M=[];for(const k of ['P','N','A','D'])g[k]=f[k];for(let t=0;t<f.T.length;t+=3){const q=[f.T[t],f.T[t+1],f.T[t+2]],m=f.M[t/3],c=[0,1,2].map(k=>(f.P[q[0]][k]+f.P[q[1]][k]+f.P[q[2]][k])/3),h=test(m,c);(h?g.T:T).push(...q);(h?g.M:M).push(m)}f.T=T;f.M=M;return g}
// One side only of a half sheet.
const mezzo=(f,mesh,s)=>{mesh.buio??=[];const ids=new Map(),id=(i,m)=>{const k=i*128+m;let v=ids.get(k);if(v===undefined){const p=f.P[i],n=f.N[i];v=mesh.vert([p[0]*s,p[1],p[2]],[n[0]*s,n[1],n[2]],m);mesh.buio[v]=f.D[i];ids.set(k,v)}return v};for(let t=0;t<f.T.length;t+=3){const m=f.M[t/3],a=id(f.T[t],m),b=id(f.T[t+1],m),c=id(f.T[t+2],m);s>0?mesh.idx.push(a,b,c):mesh.idx.push(a,c,b)}}
const uno=(mesh,su,pts,prof,m,o,s)=>due(mesh,(x,y)=>su(x*s,y),pts,prof,m,o,{uno:true,flip:s<0})
// The well: pts outline in the plane of su, ins how far inside it the wall stands, h0..h1 from where to where it goes down.
function nicchia(mesh,su,pts,g,{ins=.0045,h0=-.0016,h1=-.064,n=30,da=-9,asse}={}){
  const fetta=s=>{let a=9,b=-9;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [x0,y0]=pts[j],[x1,y1]=pts[i];if(x0<=s!==x1<=s){const y=mix(y0,y1,(s-x0)/(x1-x0));a=min(a,y);b=max(b,y)}}return [a,b]}
  const s0=max(da,min(...pts.map(p=>p[0])))+max(ins,.0008),s1=max(...pts.map(p=>p[0]))-max(ins,.0008),C=[];for(let k=0;k<=n;k++){const s=mix(s0,s1,k/n);let [a,b]=fetta(s);if(b<a)continue;a+=ins;b-=ins;if(a>b)a=b=(a+b)/2;const c=(a+b)/2;if(!C.length)C.push([s,c,c]);C.push([s,a,b])}
  {const [s,a,b]=C.at(-1);C.push([s,(a+b)/2,(a+b)/2])}
  const at=(s,y,h)=>{const e=su(g*s,y);return e?e.p.map((v,i)=>v+(asse??e.n)[i]*h):null},G=C.map(([s,a,b])=>[[a,h0],[a,h1],[(a+b)/2,h1],[b,h1],[b,h0]].map(([y,h])=>at(s,y,h)))
  const ok=G.filter(r=>r.every(Boolean)),nn=su(g*(s0+s1)/2,(C[C.length>>1][1]+C[C.length>>1][2])/2)?.n??[0,0,1]
  telo(mesh,ok.length-1,4,(u,v)=>ok[round(u*(ok.length-1))][round(v*4)],19,{verso:nn,buio:.25})
}
// A lens with upright flutes from s0 to s1; y(s) its middle, h half its height.
const flauti=(mesh,su,s0,s1,y,h,m,g,{o=-.0130,n=60,p=.0011,lite}={})=>{const a=[],nb=lite?6:n;for(let k=0;k<=nb;k++){const s=mix(s0,s1,k/nb),q=alza(su(g*s,y(s)),o-(lite?0:k%2*p));if(q)a.push(q)}if(a.length>2)sweep(mesh,a,[[-.010,-h],[.0018,-h*.95],[.0032,-h*.68],[.0036,0],[.0032,h*.68],[.0018,h*.95],[-.010,h]],m,{flip:g<0})}
// The place of a number plate in a leaning tail. A pocket cut with `tasca` keeps the lean, and the plate, which stands upright, went into its floor with the lower edge:
// here the floor becomes one upright plane at z0, so the pocket is deepest under its upper lip. After the cut, before the sheet is doubled; sd is the one of the cut.
const vasca=(f,sd,zona,z0,prof,{fondo=.07}={})=>{const g=Math.sign(z0);for(let i=0;i<f.P.length;i++){const p=f.P[i];if(!zona(p)||sd(p)>-.0003)continue
  const h=min(1,max(0,((p[2]-z0)*g+prof)/fondo));f.P[i]=[p[0],p[1],z0];f.D[i]=mix(.95,.50,h);if(abs(f.N[i][2])>.6)f.N[i]=[0,0,g]}}
// The badge of the make: a bolt in a ring, on the bonnet.
function stemma(mesh,su,zb,lite,k=1){
  const sg=lite?24:44;disco(mesh,su,0,zb,[[.026*k,-.002],[.026*k,.0016],[.0236*k,.0032],[.0216*k,.0020]],5,{seg:sg});disco(mesh,su,0,zb,[[.0216*k,.0020],[.012*k,.0024],[0,.0025]],2,{seg:sg})
  sweep(mesh,[[.005,.0135],[-.007,-.001],[.007,.001],[-.005,-.0135]].map(([x,y])=>alza(su(x*k,zb-y*.93*k),.0028)),[[-.001,-.0021],[.0014,-.0010],[.0014,.0010],[-.001,.0021]],5)
}
// Raised letters on both sides of the tyre's wall, black on black: only the light finds them.
function marchio(w,R,rim,hw,testo,lite){
  if(lite)return
  const s=R-rim,sp=r=>{const k=(r-rim)/s;return hw*(k<.6?mix(.965,1,min(1,max(0,(k-.36)/.24))):mix(1,.965,(k-.6)/.26))+.0002},r0=rim+s*.60
  for(const g of [0,PI])scritta(w,testo,.0135,(x,y)=>{const r=r0+y,q=g+x/r0;return {p:[sp(r),r*cos(q),-r*sin(q)],n:[1,0,0]}},6,{t:.0011,peso:.11,passo:.34})
  // fine ribs where the wall meets the rim and the tread
  for(const [k,h] of [[.30,.0007],[.80,.0009],[.84,.0009]])tornio(w,[[sp(rim+s*k)-.0004,rim+s*k-.0011],[sp(rim+s*k)+h,rim+s*k],[sp(rim+s*k)-.0004,rim+s*k+.0011]],6,96)
}
// The saloon.
export function trillium({lite=false}={}){
  const S=trilliumSpec(),{t,tub,c,cap,P,Q,fine}=lamiere(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),track=.792,xr=guide(c),A=[0,0,-1],B=[0,0,1],n3=lite?1:3
  const davanti=p=>p[2]<-1.5,dietro=p=>p[2]>1.7,F=senza(lite,{w:.0040,r:.0020,n:2}),T=o=>tasca({n:n3,...o}),RF=rotolo(P,-1,.69,-1.3),RB=rotolo(P,1,.895,1.5)
  // ---- nose: closed; slim lamps under one clear cover round the corner, a low mouth, two slots for the air round the wheels
  const occhi=tondi([[.415,.6255],[.600,.6375],[.800,.6640],[.955,.6900],[1.075,.7200],[1.150,.7560],[1.040,.7600],[.880,.7450],[.700,.7140],[.520,.6690]],.012),occhio=poligono(occhi)
  const bocca=tondi(doppio([[0,.212],[.560,.212],[.640,.236],[.655,.286],[.590,.314],[0,.308]]),.022),gola=poligono(bocca),lama=poligono(tondi([[.716,.418],[.694,.300],[.712,.258],[.796,.258],[.822,.410]],.018))
  lin(tub,{sd:p=>occhio(RF.s(p),p[1]),zona:p=>p[2]<-1.50&&p[1]>.57&&p[1]<.84&&p[0]>.25,...lite?T({r:.0035,prof:.045,muro:57,m:57,sfondo:.6}):lente({w:.0018,r:.0012,bordo:.0035,prof:.055,fondo:57})})
  lin(tub,{sd:p=>gola(p[0],p[1]),zona:davanti,asse:A,...T({r:.010,prof:.040,muro:2,m:67,sfondo:.7})})
  lin(tub,{sd:p=>lama(p[0],p[1]),zona:p=>p[2]<-1.62,asse:A,...T({r:.007,prof:.05,muro:2,m:19})})
  lin(tub,{sd:p=>p[1]-(.196+.060*smoothstep(.55,.95,p[0])),zona:p=>p[2]<-1.80&&p[1]<.36,asse:A,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.004,h:-.004}],bande:[{},{m:3,buio:.6},{m:3},{m:3}]})
  // ---- tail: a hair of light from lamp to lamp and round the corner, the plate low down in the black part
  const riga=poligono(doppio([[0,.8965],[.45,.8965],[.45,.9105],[0,.9105]])),fanali=tondi([[.395,.8925],[.620,.8520],[.800,.8410],[.980,.8450],[1.095,.8590],[1.130,.8950],[1.105,.9300],[.980,.9440],[.780,.9400],[.600,.9290],[.395,.9145]],.013),fanale=poligono(fanali)
  const incavo=poligono(tondi(doppio([[0,.408],[.300,.408],[.345,.452],[.345,.578],[.300,.600],[0,.600]]),.020)),catad=poligono([[.60,.352],[.60,.338],[.80,.350],[.80,.364]],.006)
  lin(tub,{sd:p=>{const s=RB.s(p);return min(fanale(s,p[1]),riga(s,p[1]))},zona:p=>p[2]>1.70&&p[1]>.78&&p[1]<1.0,...T({r:.0022,prof:.020,muro:57,m:57,buio:.75,sfondo:.9})})
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:dietro,asse:B,...T({r:.010,prof:.030,muro:2,m:2,sfondo:.8,buio:.8})})
  lin(tub,{sd:p=>p[1]-(.392-.055*smoothstep(.42,.62,p[0])-.045*smoothstep(.62,.95,p[0])),zona:p=>p[2]>1.80&&p[1]<.6,asse:B,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.005},{d:-.006,h:-.007}],bande:[{},{m:3,buio:.6},{m:18},{m:18}]})
  lin(tub,{sd:p=>catad(p[0],p[1]),zona:p=>p[2]>1.85&&p[1]<.45,asse:B,...T({r:.002,prof:.004,muro:2,m:7,sfondo:1})})
  lin(tub,{sd:p=>p[1]-.232,zona:p=>p[0]>.4&&abs(p[2])<1.09&&p[1]<.45,asse:[1,0,0],livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.02,h:.004,s:0},{d:-.05,h:.006,s:0}],bande:[{},{m:3,buio:.6},{m:18},{m:18},{m:18}]})
  archi(tub,S,fine,{r:.005,dentro:.055})
  // (the turned-in lip of the arches is black where the sheet beside it is black)
  lin(tub,{sd:p=>p[1]-(p[2]>1.6?.392-.055*smoothstep(.42,.62,p[0])-.045*smoothstep(.62,.95,p[0]):p[2]<-1.6?.196+.060*smoothstep(.55,.95,p[0]):.232)+.002,zona:p=>p[1]<.40&&p[0]>.6&&min(abs(hypot(p[2]+1.44,p[1]-S.ya)-S.Ra),abs(hypot(p[2]-1.435,p[1]-S.ya)-S.Ra))<.012,...taglia(18)})
  // ---- doors, bonnet, boot lid, bumper seams, flush handles
  const porte=poligono(morbido([[-1.002,1.4],[-.985,1.0],[-.972,.78],[-.958,.58],[-.946,.44],[-.934,.330],[-.905,.268],[-.835,.268],[.845,.262],[.930,.262],[.985,.325],[1.030,.445],[1.088,.590],[1.160,.735],[1.228,.875],[1.275,1.00],[1.320,1.4]],3,.25))
  const volge=p=>{if(p[2]>0||p[1]<.80||p[0]>.880)return porte(p[2],p[1]);const q=.880-p[0];return porte(p[2]-7.1*q*sqrt(q),p[1])/hypot(1,10.65*sqrt(q))}
  lin(tub,{sd:volge,zona:p=>p[0]>(p[2]<-.6?.752:.6)&&p[1]>.24&&p[2]>-1.15&&p[2]<1.45,...F})
  lin(tub,{sd:p=>p[2]-.118,zona:p=>p[0]>.6&&p[1]>.262&&abs(p[2]-.118)<.1,forza:p=>smoothstep(.268,.275,p[1]),...F})
  const cof=poligono(morbido(doppio([[0,-2.130],[.160,-2.126],[.320,-2.104],[.460,-2.050],[.570,-1.955],[.648,-1.820],[.696,-1.640],[.719,-1.420],[.725,-1.200],[.724,-.98],[.722,-.80],[.715,-.55],[0,-.55]]),3,.25)),pz=x=>-1.088+.272*(x/.715)**2
  lin(tub,{sd:p=>rmax(.028,cof(p[0],p[2]),p[2]-pz(p[0])),zona:p=>p[2]<-.74&&p[1]>.60,forza:p=>p[2]<-1.15?1:smoothstep(.664,.668,p[0]),...F})
  calata(lin,tub,pz,.669,-.790)
  const baule=poligono(morbido(doppio([[0,.652],[.420,.652],[.510,.654],[.575,.676],[.608,.735],[.628,.820],[.641,.920],[.647,1.02],[.650,1.5],[0,1.5]]),3,.25))
  lin(tub,{sd:p=>rmax(.05,baule(p[0],p[1]),1.975-.11*(p[0]/.6)**2-p[2]),zona:p=>p[2]>1.70&&p[1]>.58,...F})
  lin(tub,{sd:p=>(p[1]-.5686-(p[2]-1.725)*.95)*.725,zona:p=>p[0]>.7&&p[1]>.53&&p[1]<.87&&p[2]>1.68&&p[2]<2.08,forza:p=>smoothstep(.848,.840,p[1]),...F})
  lin(tub,{sd:p=>(p[1]-.690+(p[2]+1.800)*.9)*.743,zona:p=>p[0]>.7&&p[1]>.55&&p[1]<.72&&p[2]>-1.86&&p[2]<-1.62,forza:p=>smoothstep(.700,.690,p[1]),...F})
  // handles in the colour of the car: a shadow all round, a hollow at the rear end where the thumb goes
  for(const z of [-.350,.800]){const y=S.riga(z)-.036,k=S.riga(1)-S.riga(0),q=p=>[p[2]-z,p[1]-y-k*(p[2]-z)],m=poligono(tondi([[-.110,.0145],[-.110,-.0135],[.110,-.0165],[.110,.0165]],.0125)),dito=poligono(tondi([[.034,.0095],[.034,-.0095],[.099,-.0110],[.099,.0110]],.0092)),zona=p=>p[0]>.6&&abs(p[2]-z)<.16&&abs(p[1]-y)<.08
    lin(tub,{sd:p=>m(...q(p)),zona,...lite?{livelli:[{d:.0018,h:0,s:0},{d:-.0018,h:0,s:0}],bande:[{},{m:3,buio:.5},{}]}:fuga({w:.0026,r:.0013,prof:.011,n:2})})
    if(!lite)lin(tub,{sd:p=>dito(...q(p)),zona,...tasca({r:.0045,prof:.0048,n:3,muro:0,m:0,buio:.9,sfondo:.92,piega:.0035})})}
  // ---- glass: one sweep from the cowl to the tail between two rails, with two fine joints; black round the side windows
  const vetro=(p,a)=>dolce(.085,p[0]-(xr(p[2])-.040),.012-a[3]),fianco=(p,a)=>rmax(.02,.014-a[0],.016-a[2],a[1]+.030,.003-a[3]),lato=[[-2,.092],[.142,1.035],[1.068,3]].map(([z0,z1])=>(p,a)=>rmax(.03,.026-a[0],.028-a[2],a[1]+.045,.010-a[3],p[2]-z1,z0-p[2]))
  const giunti=[x=>-.030-.115*x*x,x=>.640+.05*x*x],semi=[.046,.034],giunto=(k,p)=>{const d=(p[2]-giunti[k](p[0]))*(k?1:-1);return max(d-semi[k],-d-semi[k]*1.15)}
  if(!lite&&!NUOVE){const intero=cap.copia();puntini(mesh,intero,vetro,-.037,{h:-.0035,zona:p=>giunto(0,p)>0&&giunto(1,p)>0});for(const k of [0,1])puntini(mesh,intero,p=>-giunto(k,p),0,{h:-.0035,zona:p=>p[1]>1.2&&p[0]<xr(p[2])-.077&&abs(p[2]-giunti[k](p[0]))<.12})}
  lin(cap,{sd:vetro,...vetroD({nero:.030,lite})})
  for(const [k,f] of giunti.entries()){
    lin(cap,{sd:p=>rmax(.012,giunto(k,p),p[0]-(xr(p[2])-.044)),zona:p=>p[1]>1.2,...taglia(2)})
    if(!lite)lin(cap,{sd:p=>p[2]-f(p[0]),zona:p=>p[1]>1.2&&p[0]<xr(p[2])-.043&&abs(p[2]-f(p[0]))<.08,forza:p=>1-smoothstep(-.052,-.046,p[0]-xr(p[2])),...fuga({w:.0030,r:.0012,prof:.005,n:1})})}
  if(!lite)lin(cap,{sd:fianco,zona:(p,a)=>p[0]>.3&&a[1]<.05,...fuga({w:.0022,r:.0012,prof:.004,n:1})})
  lin(cap,{sd:fianco,zona:(p,a)=>p[0]>.3&&a[1]<.05,...taglia(51)})
  for(const f of lato)lin(cap,{sd:f,zona:(p,a)=>p[0]>.3&&a[1]<.05,...vetrata({nero:.007,g:.0068,h:.0036,lite})})
  // under the edge of the screen: the black of the cowl goes on, no strip of paint
  lin(cap,{sd:(p,a)=>rmax(.01,a[3]-.0125,p[0]-.669),zona:(p,a)=>p[2]<-.72&&a[3]<.06,...taglia(3,{buio:.7})})
  // cameras behind the windscreen
  {const cam=poligono(tondi(doppio([[0,-.330],[.060,-.330],[.120,-.110],[0,-.110]]),.02));lin(cap,{sd:p=>cam(p[0],p[2]),zona:p=>p[1]>1.05&&p[2]<.0&&p[0]<.2,...taglia(2)})
    if(!lite)for(const x of [-.030,.005,.034]){const h=Q.sopra(x,-.268);if(h)disco(mesh,Q.sopra,x,-.268,[[.0085,-.0032],[.0080,-.0029],[.0050,-.0030],[0,-.0029]],19,{seg:14})}}
  tub.raddoppia();const carica=poligono(tondi([[1.690,.888],[1.690,.798],[1.808,.798],[1.808,.888]],.016))
  lin(tub,{sd:p=>carica(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.6&&p[2]<1.9&&p[1]>.72,...F})
  const parti={},pezzo=(nome,f)=>{const a=mesh.count;f();if(!lite&&mesh.count>a)parti[nome]=[a,mesh.count]},lati=[[1,'R'],[-1,'L']]
  const guscioF=!lite&&estrai(tub,(m,p)=>p[0]>0&&(m===57||m===2)&&p[2]<-1.5&&p[1]>.57),guscioB=!lite&&estrai(tub,(m,p)=>p[0]>0&&m===57&&p[2]>1.5&&RB.s(p)>.392),reteF=!lite&&estrai(tub,(m,p)=>p[0]>0&&(m===67||m===2)&&p[2]<-1.9&&p[1]<.34&&p[0]<.668)
  if(!lite)for(const [t,m] of [[guscioF,1],[guscioB,1],[reteF,1]])estrai(tub,(k,p)=>p[0]<0&&((k===57||k===2)&&p[2]<-1.5&&p[1]>.57||k===57&&p[2]>1.5&&RB.s(p)>.392||(k===67||k===2)&&p[2]<-1.9&&p[1]<.34&&p[0]>-.668))
  tub.in(mesh,{specchio:false});cap.in(mesh)
  const fritta=new Map();if(NUOVE&&!lite){const visti=new Set();for(let k=0;k<cap.M.length;k++)if(cap.M[k]===52)for(const i of [cap.T[3*k],cap.T[3*k+1],cap.T[3*k+2]])if(!visti.has(i)){visti.add(i);const p=cap.P[i];fritta.set([p[0],p[1],p[2]].map((v,c)=>round((c?v:abs(v))*5e4)).join(),min(1,max(0,(vetro(p,cap.A[i])+.007+.030+.026)/.026)))}}
  // ---- parts
  vani(mesh,S,lite);if(!lite)pancia(mesh,S,{pezzo})
  // lamps: a line of light along the lower edge that turns up at the outer end, three projectors deep under the cover, three leaves of light beside them
  {const giu=liscia([[.415,.6255],[.600,.6375],[.800,.6640],[.955,.6900],[1.075,.7200],[1.15,.752]],.05),su=liscia([[.415,.6300],[.520,.6690],[.700,.7140],[.880,.7450],[1.040,.7600],[1.15,.757]],.05),filo=(w,h)=>[[-.010,-h],[w*.5,-h*.94],[w,-h*.40],[w,h*.40],[w*.5,h*.94],[-.010,h]]
    const linea1=[];for(let k=0;k<=(lite?14:34);k++){const s=mix(.452,1.074,k/(lite?14:34));linea1.push([s,giu(s)+.0085])}for(const [s,y] of [[1.092,.7385],[1.098,.7455],[1.088,.7500],[1.060,.7505],[1.010,.7480],[.955,.7415]])linea1.push([s,y])
    const faro=l=>{
      if(!lite)mezzo(guscioF,mesh,l)
      uno(mesh,RF.su,linea1,filo(.0045,.0042),10,-.0085,l)
      // frames of the projectors: their faces look straight ahead, so they lie the deeper the more the cover leans back
      for(const [q,r] of [[.606,.0112],[.696,.0148],[.797,.0168]]){const y0=giu(q)+.0075,y=y0+r,h=RF.su(q,y),a=RF.su(q-.022,y+r),b=RF.su(q+.022,y+r);if(!h||!a||!b)continue;const x=h.p[0],pg=max(-.9,min(1.2,(b.p[2]-a.p[2])/max(.02,b.p[0]-a.p[0])))*l*.75,z=max(a.p[2],b.p[2],h.p[2])+.004
        calice(mesh,[l*x,y,z],[[r*1.34,-.034],[r*1.34,-.0015],[r*1.31,0],[r*1.22,0],[r*1.19,-.0015],[r*1.16,-.010]],57,{seg:lite?16:40,n:5,sx:1.32,piega:pg});calice(mesh,[l*x,y,z],[[r*1.16,-.010],[r*1.13,-.0085],[r*1.04,-.0085],[r*1.02,-.010]],55,{seg:lite?16:40,n:5,sx:1.32,piega:pg})
        calice(mesh,[l*x,y,z],lite?[[r*1.02,-.010],[r*.6,-.004],[0,-.002]]:[[r*1.02,-.010],[r*.94,-.0072],[r*.78,-.0046],[r*.55,-.0026],[r*.28,-.0014],[0,-.0010]],56,{seg:lite?16:40,n:4,sx:1.32,piega:pg})}
      for(let k=0;k<3;k++){const q=.905+k*.044,y0=giu(q)+.018,y1=su(q+.012)-.009;uno(mesh,RF.su,tratto([q,y0],[q+.014,y1],3),filo(.0040,.0034),k===2?13:10,-.016,l)}
      if(!lite){for(let k=0;k<9;k++){const q=.472+k*.0105;uno(mesh,RF.su,tratto([q,giu(q)+.0165],[q+.005,su(q)-.0035],3),[[-.012,-.0010],[0,-.0009],[.0006,0],[0,.0009],[-.012,.0010]],57,-.018,l)}}}
    for(const [l,n] of lati){pezzo('lampF'+n,()=>faro(l));if(!lite)nicchia(mesh,RF.su,occhi,l)}}
  if(!lite)nicchia(mesh,P.davanti,bocca,1,{ins:-.0015,h0:-.006,h1:-.050,n:40,asse:A})
  pezzo('grille',()=>{if(!lite)for(const l of [1,-1])mezzo(reteF,mesh,l)
  due(mesh,P.davanti,tratto([0,.258],[.640,.262],lite?14:28),[[-.022,-.0035],[-.004,-.0055],[.001,-.003],[.0022,0],[.001,.003],[-.004,.0055],[-.022,.0035]],51,-.016)})
  labbro(mesh,P.davanti,{x0:.84,y:.168,su:.24,out:.022,m:3,lite})
  for(let k=0;k<3;k++)due(mesh,P.davanti,tratto([.712+k*.004,.294+k*.040],[.806+k*.006,.294+k*.040],4),listello(.012,.0024),2,-.024)
  const zf=P.davanti(0,.435),zr=P.dietro(0,.505);pezzo('plateF',()=>targa(mesh,.432,zf.p[2]-.010,-1));pezzo('plateR',()=>targa(mesh,.505,zr.p[2]-.016,1))
  stemma(mesh,P.sopra,-2.060,lite)
  // tail: the line runs through both lamps and round the corner; below it brake lamps in cells, three leaves again above it
  {const giu=liscia([[.395,.8925],[.620,.8520],[.800,.8410],[.980,.8450],[1.095,.8590]],.05),filo=h=>[[-.008,-h],[.0022,-h*.95],[.0044,-h*.38],[.0044,h*.38],[.0022,h*.95],[-.008,h]]
    due(mesh,RB.su,tratto([0,.9035],[.392,.9035],lite?10:22),filo(.0044),9,-.0110)
    // brake lamp: one long lens with fine ribs, a dark red reflector above it
    const s0=.606,s1=1.078,nb=lite?14:118,luce=g=>{
      if(!lite)mezzo(guscioB,mesh,g)
      uno(mesh,RB.su,tratto([.392,.9035],[1.102,.9035],lite?16:40),filo(.0044),9,-.0110,g)
      const a=[];for(let k=0;k<=nb;k++){const s=mix(s0,s1,k/nb),h=alza(RB.su(g*s,giu(s)+.0150),-.0120-(lite?0:k%2*.0011));if(h)a.push(h)}sweep(mesh,a,[[-.010,-.0088],[.0020,-.0084],[.0034,-.0060],[.0038,0],[.0034,.0060],[.0020,.0084],[-.010,.0088]],8,{flip:g<0})
      uno(mesh,RB.su,Array.from({length:lite?9:25},(_,k)=>{const s=mix(s0+.012,s1-.004,k/(lite?8:24));return [s,giu(s)+.0322]}),[[-.010,-.0056],[.0016,-.0052],[.0024,-.0036],[.0024,.0036],[.0016,.0052],[-.010,.0056]],7,-.0140,g)
      uno(mesh,RB.su,tratto([.505,.8860],[.590,.8705],4),[[-.008,-.0046],[.0020,-.0044],[.0032,-.0024],[.0032,.0024],[.0020,.0044],[-.008,.0046]],10,-.0135,g)
      for(let k=0;k<3;k++){const s=.905+k*.054;uno(mesh,RB.su,tratto([s,.9130],[s+.026,.9325],4),filo(.0036),9,-.0110,g)}
      uno(mesh,RB.su,tratto([.620,.9200],[.880,.9285],lite?5:12),filo(.0034),7,-.0135,g)}
    for(const [l,n] of lati){pezzo('lampR'+n,()=>luce(l));if(!lite)nicchia(mesh,RB.su,fanali,l,{ins:-.0012,h0:-.0030,h1:-.034,da:.392})}}
  scritta(mesh,'VOLTA',.030,(x,y)=>alza(P.dietro(x,.800+y),.0004),50,{passo:1.2,peso:.085,t:.0030,faccia:4})
  // fins under the tail, inside the black part
  for(const x of [.15,.32,.49])for(const s of [-1,1]){const h=P.dietro(s*x,.315);if(!h)continue;telo(mesh,8,6,(u,v)=>{const q=2*PI*u;return [s*x+.0035*cos(q),mix(.356,.262,v),h.p[2]-.020+(.026+.010*v)*sin(q)-.020*v]},18,{chiusa:true,verso:p=>[(p[0]-s*x)*30,0,p[2]-h.p[2]]})}
  const mir=specchietto(mesh,(z,y)=>P.lato(z,y),{c:[.952,1.022,-.655],w:.094,h:.058,d:.088,base:[[-.800,.884],[-.652,.862],[-.636,.900]],lite})
  if(!lite)for(const [k,n] of [[0,'L'],[1,'R']])parti['mirror'+n]=[mir[k].from,mir[k].to]
  pezzo('wiper',()=>{tergi(mesh,Q.sopra,[-.52,-.945],[.10,-.985],51);tergi(mesh,Q.sopra,[.02,-1.020],[.50,-.925],51)})
  spiona(mesh,P,{z0:-1.082,z1:-.998,y0:.8090,y1:.8055,lite})
  // third brake lamp: a row of cells in a black strip behind the glass, right under the joint
  {const riga3=(l,w,o,m,n=lite?6:14)=>{const a=[];for(let k=0;k<=n;k++){const h=Q.sopra(mix(-l,l,k/n),.742+.05*mix(-l,l,k/n)**2);if(h)a.push(alza(h,o))}sweep(mesh,a,[[-.001,-w],[.0007,-w*.92],[.0007,w*.92],[-.001,w]],m)};riga3(.190,.0125,-.0036,51);riga3(.165,.0046,-.0030,8)}
  sensori(mesh,P.davanti,-1,[[.33,.372],[.635,.392]],lite);sensori(mesh,P.dietro,1,[[.42,.470],[.76,.480]],lite)
  const wm=ruotaTrillium(S,lite)
  finito(mesh,wm,S,track,lite);ritrova(mesh,parti)
  const cop=p=>{const R=p[2]<0?RF:RB,g=p[0]<0?-1:1,s=R.s(p);for(const [a,b] of [[0,0],[0,.004],[0,-.004],[-.01,0],[.01,0],[-.02,.006],[-.02,-.006],[-.04,0]]){const h=R.su(g*max(.004,s+a),p[1]+b);if(h&&h.n.every(Number.isFinite))return h.n}return null};rifinisci(mesh,{fritta,coperchio:cop});rifinisci(wm)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...forme(mesh,S,mir,{roof:1.441,lip:1.378,hatch:1.92,cowl:-1.005,yCowl:.945,start:-.09,end:1.12}),luogo:[.945,.42,1.15,-.55,1.395,.715],tergi:[[-.52,.985,-.945,.66,84,-6,1],[.02,.968,-1.02,.50,80,-8,1]],...lite?{}:{parts:parti}},rim:[.2545,.1175,5],calipers:true}
}
// Camera on the wing: a drop that grows out of the sheet, black, a bright hair along its back edge, the lens in its cut end looks to the rear.
function spiona(mesh,P,{z0,z1,y0,y1,h=.0092,o=.0135,lite}){
  const nu=lite?6:18,nq=lite?8:20
  for(const s of [-1,1]){
    const at=(u,q,k=1)=>{const w=h*(.10+.90*pow(u,.62))*k,y=mix(y0,y1,u)+w*Math.sign(sin(q))*pow(abs(sin(q)),.75),t=P.lato(mix(z0,z1,u),y);if(!t)return [s*.88,y,mix(z0,z1,u)];const e=-.002+(.0025+(o-.0005)*pow(u,1.35))*k*pow(max(0,cos(q)),.55);return [s*(t.p[0]+t.n[0]*e),y+t.n[1]*e,mix(z0,z1,u)]}
    telo(mesh,nq,nu,(u,v)=>at(v,PI*(u-.5)*1.0),2,{verso:p=>[s,0,-.2]})
    const c=at(1,0,.42),g=.0042
    telo(mesh,nq,3,(u,v)=>{const i=round(v*3),q=PI*(u-.5),p=at(1,q,[1,.93,.90,.90][i]),e=[0,.0004,-.0012,-.0012][i];return i<3?[p[0],p[1],p[2]+e]:[c[0],c[1]+.0002*sin(q),p[2]+e]},(u,v)=>v<.3?50:2,{verso:[0,0,1]})
    if(!lite)telo(mesh,16,3,(u,v)=>{const q=2*PI*u,i=round(v*3);return [c[0]+[g,g*.92,g*.5,0][i]*cos(q)*.8,c[1]+[g,g*.92,g*.5,0][i]*sin(q),z1+[-.0011,.0006,.0014,.0017][i]]},19,{chiusa:true,verso:[0,0,1]})
  }
}
// A corner of the body rolled out flat. s runs from the middle of the nose (dir -1) or the tail (1) round the corner and along the flank as far as zf,
// measured at the height y0. R.s(p): where a point of the sheet lies; R.su(s,y): the point of the sheet there. Lamps that run round a corner are
// drawn in (s,y) and keep their shape.
function rotolo(P,dir,y0,zf){
  const di=dir<0?P.davanti:P.dietro,G=[]
  for(let x=0;x<1.1;x+=.01){const h=di(x,y0);if(!h||abs(h.n[0])>abs(h.n[2])*1.05)break;G.push([x,h.p[2]])}
  for(let z=G.at(-1)[1]-dir*.007;dir<0?z<zf:z>zf;z-=dir*.01){const h=P.lato(z,y0);if(h)G.push([h.p[0],z])}
  const L=G.map((p,i)=>i<2||i>G.length-3?p:[0,1].map(c=>(G[i-2][c]+2*G[i-1][c]+3*p[c]+2*G[i+1][c]+G[i+2][c])/9)),S=[0],n=L.length;for(let i=1;i<n;i++)S[i]=S[i-1]+hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1])
  const N=L.map((p,i)=>{const a=L[max(0,i-1)],b=L[min(n-1,i+1)],l=hypot(b[0]-a[0],b[1]-a[1]),t=i?[(b[0]-a[0])/l,(b[1]-a[1])/l]:[1,0];return dir<0?[t[1],-t[0]]:[-t[1],t[0]]})
  const s=p=>{const x=abs(p[0]),z=p[2];let d=1e9,o=0;for(let i=0;i<n-1;i++){const a=L[i],b=L[i+1],ex=b[0]-a[0],ez=b[1]-a[1],t=max(0,min(1,((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez))),q=(a[0]+ex*t-x)**2+(a[1]+ez*t-z)**2;if(q<d){d=q;o=mix(S[i],S[i+1],t)}}return o}
  const su=(s0,y)=>{const g=s0<0?-1:1,q=min(abs(s0),S[n-1]);let i=1;while(i<n-1&&S[i]<q)i++;const t=(q-S[i-1])/(S[i]-S[i-1]),x0=mix(L[i-1][0],L[i][0],t),z0=mix(L[i-1][1],L[i][1],t),[nx,nz]=[0,1].map(c=>mix(N[i-1][c],N[i][c],t));let k=0,h=null,k0=0,f0=null
    // (secant: plain steps swung to and fro where the sheet runs at 45 degrees, and the slot of a lamp had a notch there)
    for(let e=0;e<9;e++){const av=abs(nz)>abs(nx),w=av?di(max(0,x0+nx*k),y):P.lato(z0+nz*k,y);if(!w)break;h=w;const f=av?(w.p[2]-z0)/nz-k:(w.p[0]-x0)/nx-k;if(abs(f)<1e-6)break;const g=f0===null||abs(f0-f)<1e-9?f:f*(k-k0)/(f0-f);k0=k;f0=f;k+=max(-.15,min(.15,g))}
    return h&&{p:[g*h.p[0],h.p[1],h.p[2]],n:[g*h.n[0],h.n[1],h.n[2]]}}
  return {s,su,fine:S[n-1]}
}
// Mirror of an electric car: a cap drawn over a rounded wedge, a seam below it, black foot and chin, the glass let into its frame.
// c: middle of the frame at the back [x,y,z]; w,h half width and height; d depth; base: corners [z,y] of the three-cornered foot on the door.
function specchietto(mesh,lato,{c:[xm,ym,zm],w,h,d,base,lite,cappa=0,nero=51}){
  const parts=[],nu=lite?28:72,nt=lite?7:18,m=nu
  // outline at the back: high and full towards the car, lower and drawn back at the tip, the chin rising outwards
  const giro=q=>{const c=cos(q),s=sin(q),e=pow(pow(abs(c),3.1)+pow(abs(s),2.7),-1/2.9),u=c*e,v=s*e;return [w*u,h*(v>0?v*(1-.20*(u*.5+.5)**1.6):v*(1-.42*(u*.5+.5)**1.3))+.006*u]}
  const indietro=u=>.030*(u*.5+.5)**2,C=Array.from({length:m},(_,i)=>giro(2*PI*i/m)),N=C.map((p,i)=>{const a=C[(i+m-1)%m],b=C[(i+1)%m],l=hypot(b[0]-a[0],b[1]-a[1]);return [(b[1]-a[1])/l,-(b[0]-a[0])/l]})
  for(const s of [-1,1]){
    const from=mesh.count,f=new Foglio(),G=[]
    for(let i=0;i<=nu;i++){const [x,y]=giro(2*PI*i/nu+PI);G[i]=[];for(let j=0;j<=nt;j++){const t=j/nt,a=t*PI/2,r=pow(max(0,cos(a)),.62),k=pow(sin(a),.86),x1=x*r,y1=y*r+.004*k;G[i][j]=[xm+x1,ym+y1,zm+indietro(x/w)*(1-k)-d*(1-.30*(x1/w*.5+.5)**1.5)*k+.012*k]}}
    // arm: a blade that leaves the door flat and turns up into the chin
    const cz=(base[0][0]+base[1][0]+base[2][0])/3,cy=(base[0][1]+base[1][1]+base[2][1])/3,hd=lato(cz,cy),xd=hd?hd.p[0]:.85,arco=v=>[mix(xd-.004,xm-w*.26,v),mix(cy,ym-h*.72,pow(v,1.45)),mix(cz,zm-d*.34,v)]
    // the foot: how far its rounded edge lies from the middle in the direction q
    const spigoli=base.map((a,i)=>{const b=base[(i+1)%3],l=hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/l,-(b[0]-a[0])/l],k=n[0]*(a[0]-cz)+n[1]*(a[1]-cy);return k>0?[n[0],n[1],k]:[-n[0],-n[1],-k]}),fuori=q=>pow(spigoli.reduce((v,[a,b,k])=>v+pow(max(0,(a*cos(q)+b*sin(q))/k),5),0),-1/5)
    const pianta=(q,k,o)=>{const r=fuori(q)*k,h=lato(cz+r*cos(q),cy+r*sin(q));return h?[h.p[0]+h.n[0]*o,h.p[1]+h.n[1]*o,h.p[2]+h.n[2]*o]:[xd+o,cy+r*sin(q),cz+r*cos(q)]}
    const gradi=lite?[[1.02,-.002,0],[1,.0030,0],[.90,.0075,0],[0,0,.30],[0,0,.65],[0,0,1]]:[[1.05,-.002,0],[1.05,.0010,0],[1.015,.0018,0],[1.0,.0030,0],[.985,.0052,0],[.93,.0080,0],[.84,.0110,.02],[0,0,.13],[0,0,.24],[0,0,.38],[0,0,.54],[0,0,.70],[0,0,.86],[0,0,1]],nq=lite?14:36
    const anello=(q,[k,o,v])=>{const c=arco(v),g=mix(1.02,.94,v),a=[c[0],c[1]+.0100*g*sin(q),c[2]+.031*g*cos(q)],b=1-pow(1-min(1,v/.62),2.2);if(b>=1)return a;const p=pianta(q,k||mix(.80,.55,min(1,v/.62)),k?o:.0125+.016*v);return p.map((x,i)=>mix(x,a[i],b))}
    {const R=gradi.map(g=>Array.from({length:nq},(_,i)=>anello(2*PI*i/nq,g))),C=R.map(r=>[0,1,2].map(k=>r.reduce((v,p)=>v+p[k],0)/nq))
      telo(mesh,nq,gradi.length-1,(u,v)=>{const p=R[round(v*(gradi.length-1))][round(u*nq)%nq];return [s*p[0],p[1],p[2]]},(u,v)=>!lite&&v*(gradi.length-1)<2?6:nero,{chiusa:true,verso:p=>{let j=0,d=1e9;C.forEach((c,i)=>{const e=hypot(p[0]*s-c[0],p[1]-c[1],p[2]-c[2]);if(e<d){d=e;j=i}});const c=C[j],a=C[max(0,j-1)],b=C[min(C.length-1,j+1)],t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...t)||1,e=[p[0]*s-c[0],p[1]-c[1],p[2]-c[2]],k=(e[0]*t[0]+e[1]*t[1]+e[2]*t[2])/l/l;const n=j<5?[hd?hd.n[0]:1,0,0]:[0,0,0];return [s*(e[0]-t[0]*k+n[0]*.02),e[1]-t[1]*k,e[2]-t[2]*k]}})}
    const housing=mesh.count
    f.stendi(G,{m:()=>cappa,verso:1,normali:undefined});{let v=0;for(let t=0;t<f.T.length;t+=3){const p=f.P[f.T[t]],n=f.N[f.T[t]];v+=(p[0]-xm)*n[0]+(p[1]-ym)*n[1]+(p[2]-zm)*n[2]}if(v<0){f.N=f.N.map(n=>n.map(c=>-c));for(let t=0;t<f.T.length;t+=3){const a=f.T[t+1];f.T[t+1]=f.T[t+2];f.T[t+2]=a}}}
    const fine=lite?{fine:.008,largo:.04,tol:.0008}:{fine:.004,largo:.03,tol:.0003},cuce=p=>p[1]-(ym-h*.36+.10*(p[0]-xm)-.10*(p[2]-zm))
    if(!lite)f.incidi({...fine,sd:cuce,...fuga({w:.0018,r:.0012,prof:.004,n:1})})
    f.incidi({...fine,sd:cuce,...taglia(nero)})
    // repeater: a slit of light round the nose of the cap
    const slit=p=>rmax(.002,abs(p[1]-(ym+h*.06+.03*(p[0]-xm)))-.0026,abs(p[0]-(xm+w*.18))-w*.66);f.incidi({...fine,sd:slit,zona:p=>p[2]<zm-.012,...tasca({r:.0008,prof:.0016,n:1,muro:2,m:13,sfondo:1,buio:.8})})
    // a camera below it, a lens in a small black well that looks ahead
    if(!lite){const xc=xm+w*.30,yc=ym-h*.155,r0=.0068;let zc=9;for(let k=0;k<f.P.length;k++){const p=f.P[k];if(p[2]<zm-.02&&hypot(p[0]-xc,p[1]-yc)<.012)zc=min(zc,p[2])}
      if(zc<9){f.incidi({...fine,fine:.0025,sd:p=>hypot((p[0]-xc)*.9,p[1]-yc)-r0,zona:p=>p[2]<zm-.02&&hypot(p[0]-xc,p[1]-yc)<.03,asse:[0,0,-1],...tasca({r:.0008,prof:.0030,n:1,muro:2,m:2,sfondo:.8,buio:.6})})
        telo(mesh,18,3,(u,v)=>{const q=2*PI*u,i=round(v*3);return [s*(xc+[.0050,.0044,.0026,0][i]*cos(q)),yc+[.0050,.0044,.0026,0][i]*sin(q),zc+[.0034,.0014,.0006,.0004][i]]},(u,v)=>v<.3?51:19,{chiusa:true,verso:[0,0,-1]})}}
    mesh.buio??=[];const ids=new Map(),id=(i,mm)=>{const k=i*128+mm;let v=ids.get(k);if(v===undefined){const p=f.P[i],n=f.N[i];v=mesh.vert([p[0]*s,p[1],p[2]],[n[0]*s,n[1],n[2]],mm);mesh.buio[v]=f.D[i];ids.set(k,v)}return v}
    for(let t=0;t<f.T.length;t+=3){const mm=f.M[t/3],a=id(f.T[t],mm),b=id(f.T[t+1],mm),c=id(f.T[t+2],mm);s>0?mesh.idx.push(a,b,c):mesh.idx.push(a,c,b)}
    // frame and glass
    const righe=[[0,0],[.0012,.0022],[.0042,.0026],[.0056,.0014],[.0062,-.0030]],R=(i,[o,a])=>{const k=(i+(m>>1))%m,p=C[k],n=N[k];return [s*(xm+p[0]-n[0]*o),ym+p[1]-n[1]*o,zm+indietro(p[0]/w)+a]}
    telo(mesh,m,righe.length-1,(u,v)=>R(round(u*m)%m,righe[round(v*(righe.length-1))]),nero,{chiusa:true,verso:[0,0,1]})
    telo(mesh,m,2,(u,v)=>{const k=1-round(v*2)/2,p=R(round(u*m)%m,[.0062,-.0030]);return [s*xm+(p[0]-s*xm)*k,ym+(p[1]-ym)*k,p[2]*k+(zm+indietro(0)-.0022)*(1-k)]},1,{chiusa:true,verso:[0,0,1]})
    parts.push({from,housing,to:mesh.count,box:mesh.bounds(housing,mesh.count)})
  }
  return parts
}
// Where the runs of the pieces lie after the thinning; a run with foreign corners in it would tear a hole.
function ritrova(mesh,parti){
  const via=mesh.mappa;for(const k in parti){const [a,b]=parti[k];let lo=1e9,hi=-1;for(let i=a;i<b;i++)if(via[i]>=0){lo=min(lo,via[i]);hi=max(hi,via[i])}for(let i=0;i<via.length;i++)if((i<a||i>=b)&&via[i]>=lo&&via[i]<=hi)throw Error('foreign corner in '+k);parti[k]=[lo,hi+1]}
  for(let t=0;t<mesh.idx.length;t+=3)for(const k in parti){const [a,b]=parti[k],n=[0,1,2].filter(e=>mesh.idx[t+e]>=a&&mesh.idx[t+e]<b).length;if(n&&n<3)throw Error('shared triangle in '+k)}
}
// Finishes from 32 on. NUOVE=0 puts the older ones in their place, for a look with an older program.
const NUOVE=process.env.NUOVE!=='0',VECCHIE={49:0,50:4,51:18,52:2,53:4,54:2,55:5,56:2,57:2,60:2}
// Last touch: how far a corner of the dotted strip lies from the frame, the clear cover over everything inside a lamp.
function rifinisci(g,{fritta,coperchio}={}){
  const q=(x,y,z)=>round(abs(x)*5e4)+','+round(y*5e4)+','+round(z*5e4)
  for(let k=0;k<g.mat.length;k++){const m=g.mat[k]&255;if(m<32)continue;if(!NUOVE){g.mat[k]=VECCHIE[m]??m;continue}
    const x=g.pos[3*k],y=g.pos[3*k+1],z=g.pos[3*k+2]
    if(m===52&&fritta){const w=fritta.get(q(x,y,z));g.mat[k]=52;g.occ[k]=round(255*(w??.5))}
    if(m>54&&m<58&&coperchio){const n=coperchio([x,y,z]);if(n){g.mat[k]=m+256*round(127*n[0]);g.occ[k]=(g.occ[k]&255)+256*round(127*n[1])}}}
}
// A cared-for car that is driven every day: road dust low down, behind the wheels and over their openings, a little on what looks up. Comes after the thinning, before rifinisci.
const vita=(mesh,S,track,{sporco=.16,eta=.05,alto=.30,extra,...o}={})=>vissuto(mesh,{sporco,eta,alto,ruote:S.axles.map(z=>[track,z,S.R]),extra,...o})
// A flat pane mirrors one small patch of the world and flares as a whole when the sun stands right. Its normals are bent as if it were cut from a barrel: how much per metre.
// (che: glass alone. A flat windscreen gives its black border along with it, else the border mirrors the wood ten times as large, a row of coloured blots beside the pane)
const bomba=(mesh,test,[cx,cy,cz],[kx,ky,kz],che=[1])=>{for(let k=0;k<mesh.count;k++){if(!che.includes(mesh.mat[k]&255))continue;const x=mesh.pos[3*k],y=mesh.pos[3*k+1],z=mesh.pos[3*k+2];if(!test(abs(x),y,z))continue;const g=x<0?-1:1,n=[mesh.nor[3*k]+g*(abs(x)-cx)*kx,mesh.nor[3*k+1]+(y-cy)*ky,mesh.nor[3*k+2]+(z-cz)*kz],l=hypot(...n);for(let i=0;i<3;i++)mesh.nor[3*k+i]=n[i]/l}}
export {vita,bomba,flauti,vasca,isolinea,puntini,rotolo,rifinisci,estrai,mezzo,uno,nicchia,ritrova,specchietto,spiona,pancia,dolce,lente,vetroD,stemma,marchio}
export const prova5=(S,dens=1)=>lamiere(S,dens<1)
