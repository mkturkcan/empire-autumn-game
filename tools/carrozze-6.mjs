// Four cars with engines that one meets every day in New York State, built like the others with tools/lamiera.mjs (sheet, knife, probes) and the parts of
// tools/carrozze-2.mjs.
//   suv      Mohawk Trailside     compact SUV, squared arches in cladding, floating roof
//   crew     Ironwood 250 Crew    full-size pickup with four doors
//   wagon    Mohawk Highpeaks     all-wheel wagon with cladding and roof rails
//   berlina  Mohawk Otsego        mid-size saloon
// Makes and badges are invented. Car frame: x right, y up, -z ahead, metres.
// What the classes measure (published figures, metres: length, width, height, wheelbase, track front/rear, clearance, tyres):
//   compact SUV, 2024        4.60 to 4.69   1.855 to 1.866   1.68 to 1.70   2.690 to 2.700   1.60 / 1.62   .20 to .21   225/60R18, 235/60R18, 235/55R19
//   crew cab pickup, 2024    5.88 to 5.91   2.03 to 2.06     1.92 to 1.96   3.69 to 3.75     1.72 / 1.72   .22 to .24   275/65R18, 275/60R20
//   all-wheel wagon, 2024    4.86 to 4.87   1.855            1.68 (rails)   2.745            1.57 / 1.60   .22          225/65R17, 225/60R18
//   mid-size saloon, 2025    4.91 to 4.97   1.84 to 1.86     1.445 to 1.45  2.825 to 2.830   1.60 / 1.61   .145         235/45R18, 235/40R19
import {Mesh,rbox,tube,sweep as sweep0} from './coach.mjs'
import {Foglio,scocca,tasca,fuga,poligono,linea,rmax,ombre,sfoltisci,sonde,add,sub,cross,norm,dot,smoothstep,mix} from './lamiera.mjs'
import {liscia,breve,calotta,telo,tondino,listello,tratto,alza,targa,disco,labbro,sensori,taglia,specchio,tergi,forme,lamiere,tornio,gomma,razze,scritta as scritta0,calice,rete,morbido,tondi,calata,doppio,guide} from './carrozze-2.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,atan2,round,floor,ceil}=Math,KEY=2**26,segno=v=>v>0?1:v<0?-1:0
// Strips and letters with their normals turned outwards. (The left half of everything that due() of carrozze-2 lays on both sides had them inwards: the light
// did not show it, both sides are drawn, but its contact shadow was measured from inside, and half of the grille came out one third darker.)
const gira=(mesh,a,i0)=>{for(let i=3*a;i<mesh.nor.length;i++)mesh.nor[i]*=-1;for(let t=i0;t<mesh.idx.length;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}
const sweep=(mesh,path,prof,m,o)=>{const a=mesh.count,i0=mesh.idx.length,nv=prof.length;sweep0(mesh,path,prof,m,o);let s=0
  for(let r=a;r+nv<=mesh.count;r+=nv)for(let q=0;q<3;q++){let c=0;for(let j=0;j<nv;j++)c+=mesh.pos[3*(r+j)+q]/nv;for(let j=0;j<nv;j++)s+=mesh.nor[3*(r+j)+q]*(mesh.pos[3*(r+j)+q]-c)}
  if(s<0)gira(mesh,a,i0);return a}
// The same points on both sides of the car: probe(x,y) is asked at +-x.
const due=(mesh,probe,pts,prof,m,o=0,altro={})=>{for(const s of altro.uno?[1]:[1,-1]){const path=pts.map(([x,y])=>alza(probe(s*x,y),o)).filter(Boolean);if(path.length>1)sweep(mesh,path,prof,m,altro)}}
// (each stroke of a letter is a bit of its own: turned by its own middle)
const scritta=(mesh,...a)=>{const n0=mesh.count,i0=mesh.idx.length;scritta0(mesh,...a);let v0=n0,t0=i0;while(v0<mesh.count){let v1=v0+1,t1=t0;for(;t1<mesh.idx.length;t1+=3){const lo=min(mesh.idx[t1],mesh.idx[t1+1],mesh.idx[t1+2]);if(lo>=v1)break;v1=max(v1,mesh.idx[t1]+1,mesh.idx[t1+1]+1,mesh.idx[t1+2]+1)}
  let s=0;for(let q=0;q<3;q++){let c=0;for(let i=v0;i<v1;i++)c+=mesh.pos[3*i+q]/(v1-v0);for(let i=v0;i<v1;i++)s+=mesh.nor[3*i+q]*(mesh.pos[3*i+q]-c)}
  if(s<0){for(let i=3*v0;i<3*v1;i++)mesh.nor[i]*=-1;for(let t=t0;t<t1;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}v0=v1;t0=t1}}

// ------------------------------------------------------------ parts of all four
// Long lines of a body: the curve through the given points, then smoothed by hand's breadth w, so that its bending has no steps and reflections run through.
const dolce=(p,w=.085)=>{
  const f=liscia(p),a=p[0][0],b=p.at(-1)[0],n=ceil((b-a)/(w*.35)),d=(b-a)/n,e=(b-a)*.004,sa=(f(a+e)-f(a))/e,sb=(f(b)-f(b-e))/e,g=x=>x<a?f(a)+(x-a)*sa:x>b?f(b)+(x-b)*sb:f(x),q=[]
  for(let i=-3;i<=n+3;i++){let s=0,t=0;for(let k=-12;k<=12;k++){const u=k/4,h=exp(-u*u/2);s+=h*g(a+i*d+u*w);t+=h}q.push(s/t)}
  return x=>{if(x<a)return q[3]+(x-a)*sa;if(x>b)return q[n+3]+(x-b)*sb;const t=(x-a)/d+3,i=min(n+3,floor(t)),u=t-i,v=1-u;return (v*v*v*q[i-1]+(3*u*u*u-6*u*u+4)*q[i]+(3*v*v*v-6*v*v+4)*q[i+1]+u*u*u*(q[i+2]??q[i+1]))/6}
}
const viso=k=>dolce(k,.011),soffice=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*t*(t*(t*6-15)+10)}
// The two sheets and probes, as lamiere() does it, but the canopy stands on the skin where it really is: nose and tail lean back (S.F, S.B), and what the
// tub measures at the station z lies there a little further in.
function lamiereQ(S,lite){
  const dens=lite?.6:1,t=scocca(S,dens),T0=t.T,vero=(x,z)=>{let s=z;for(let k=0;k<14;k++){const y=T0(x,s);let o=0;const u=(s-S.naso)/-S.F.zona+1,v=(s-S.coda)/S.B.zona+1;if(u>0)o+=S.F.f(y)*min(1,u)**2;if(v>0)o-=S.B.f(y)*min(1,v)**2;s=s+(z-(s+o))*.7}return T0(x,s)}
  t.T=vero;const tub=new Foglio();tub.stendi(t.G,{sim:{i0:1,i1:1,j0:1,j1:1},verso:-1,m:(i,j)=>t.tag[j+1]==='sotto'?3:0})
  const c=calotta(t,S.tetto,dens),cap=new Foglio()
  // (posa: where the body rounds down under the foot of the rear window the foot hung up to 2 cm above it, and from low down one looked in: the last hand's
  //  breadth of the skin goes down to the metal that really lies there)
  if(S.tetto.posa){const giu=sonde(tub),l=S.tetto.posa;for(const r of c.G){if(r[1][2]<1)continue;const h=giu.sopra(r[1][0],r[1][2]),d=h?r[1][1]-h.p[1]:0;if(d<.0006||d>.05)continue;let s=0;const q=r.map(p=>[...p]);for(let j=0;j<r.length&&s<l;j++){if(j>1)s+=hypot(...sub(q[j],q[j-1]));r[j]=[q[j][0],q[j][1]-(d+.002)*(1-soffice(0,l,s)),q[j][2]]}}}
  cap.stendi(c.G,{sim:{i0:1,i1:1,j1:1},verso:-1,attr:c.attr})
  return {t,tub,c,cap,P:sonde(tub),Q:sonde(cap),fine:lite?{fine:.014,largo:.08,tol:.001}:{fine:.007,largo:.06,tol:.0004}}
}
// Where a field takes the value L on a sheet: chains of {p,n}.
function isolinea(f,sd,L,zona=()=>true){
  const v=new Map(),val=i=>{let x=v.get(i);if(x===undefined)v.set(i,x=zona(f.P[i],f.A[i])?sd(f.P[i],f.A[i],f.N[i])-L:null);return x},pt=new Map(),vicini=new Map()
  const taglio=(i,j)=>{const k=i<j?i*KEY+j:j*KEY+i;if(!pt.has(k)){const t=val(i)/(val(i)-val(j));pt.set(k,{p:f.P[i].map((x,c)=>x+(f.P[j][c]-x)*t),n:norm(f.N[i].map((x,c)=>x+(f.N[j][c]-x)*t))})}return k},lega=(a,b)=>{(vicini.get(a)??vicini.set(a,[]).get(a)).push(b)}
  for(let t=0;t<f.T.length;t+=3){const q=[f.T[t],f.T[t+1],f.T[t+2]],w=q.map(val);if(w.some(x=>x===null))continue;const c=[];for(let e=0;e<3;e++)if(w[e]>=0!==w[(e+1)%3]>=0)c.push(taglio(q[e],q[(e+1)%3]));if(c.length===2){lega(c[0],c[1]);lega(c[1],c[0])}}
  const visti=new Set(),out=[],segui=k=>{const r=[];while(k!==undefined&&!visti.has(k)){visti.add(k);r.push(pt.get(k));k=vicini.get(k).find(q=>!visti.has(q))}return r}
  for(const giro of [1,2])for(const [k,l] of vicini)if(!visti.has(k)&&(giro>1||l.length<2)){const r=segui(k);if(r.length>1){if(l.length>1)r.push(r[0]);out.push(r)}}
  return out
}
// Points of a chain at even steps (the sheet's own grid gives steps of a hair and of a hand).
const pari=(c,passo)=>{const s=[0];for(let i=1;i<c.length;i++)s.push(s[i-1]+hypot(...sub(c[i].p,c[i-1].p)));const tot=s.at(-1),n=max(2,round(tot/passo)),out=[];let k=0;for(let q=0;q<=n;q++){const w=tot*q/n;while(k<c.length-2&&s[k+1]<w)k++;const f=min(1,(w-s[k])/(s[k+1]-s[k]||1));out.push({p:c[k].p.map((v,i)=>mix(v,c[k+1].p[i],f)),n:norm(c[k].n.map((v,i)=>mix(v,c[k+1].n[i],f)))})}return out}
// A trim strip along such a line, on both sides of the car.
function filetto(mesh,f,sd,L,zona,prof,m,{passo=.03,o=0,min:corto=.05}={}){
  for(const c of isolinea(f,sd,L,zona)){let l=0;for(let i=1;i<c.length;i++)l+=hypot(...sub(c[i].p,c[i-1].p));if(l<corto)continue
    for(const s of [1,-1])sweep(mesh,pari(c,passo).map(h=>({p:[s*(h.p[0]+h.n[0]*o),h.p[1]+h.n[1]*o,h.p[2]+h.n[2]*o],n:[s*h.n[0],h.n[1],h.n[2]]})),prof,m,{flip:s<0})}
}
// A sticker behind the glass: bands [width, finish] from the lower edge up, side by side (nothing lies on anything else, so nothing flickers).
const adesivo=(mesh,su,[x,z],w,fasce,o)=>{const tot=fasce.reduce((s,f)=>s+f[0],0);let a=z-tot/2;for(const [l,m] of fasce){const z0=a,z1=a+l;a=z1;telo(mesh,2,1,(u,v)=>alza(su(x+(u-.5)*w,mix(z0,z1,v)),o).p,m,{verso:[0,1,-1]})}}
// The cowl: a step down behind the bonnet (zr its rear edge, xw half width, zl where it ends beside the posts), black plastic from there to the glass. The foot of the
// windscreen frame is black with it: with a painted rim between the two the glass seemed to stand on the bonnet.
const calataQ=(lin,tub,zr,xw,zl,{h=.006,m=26}={})=>lin(tub,{sd:p=>rmax(.005,(zr(p[0])-p[2])*.95,p[0]-xw,p[2]-zl),zona:p=>p[1]>.78&&p[2]<zl+.15&&p[2]>zr(0)-.12,livelli:[{d:.0022,h:0,s:0},{d:.0006,h:-.0012},{d:0,h:-h},{d:-.004,h:-h}],bande:[{},{},{m:3,buio:.35},{m,buio:.7},{m}]})
const piedeQ=(lin,cap,{m=26,y=.0165,x=.004}={})=>lin(cap,{sd:(p,a)=>rmax(.004,a[3]-y,a[0]+x),zona:(p,a)=>p[2]<-.2&&a[3]<.05&&a[0]<.05,livelli:[{d:.0004,h:0,s:0},{d:-.0004,h:0,s:0}],bande:[{},{m,buio:.8},{m,buio:.75}]})
const minuzie=(mesh,P,[x,z],[xc,yc])=>{for(const s of [-1,1]){const h=P.sopra(s*x,z);if(h){rbox(mesh,[s*x,h.p[1]+.0016,h.p[2]],[.0120,.0036,.0085],26,{e:.45,seg:[14,6]});calice(mesh,[s*x,h.p[1]+.0034,h.p[2]+.0070],[[.0022,.0004],[.0012,.0012],[0,.0006]],3,{dir:1,seg:8})}}
  const h=yc&&P.dietro(xc,yc);if(h){rbox(mesh,[xc,yc,h.p[2]-.001],[.0150,.0100,.0095],2,{e:.35,seg:[16,8]});calice(mesh,[xc,yc-.001,h.p[2]+.0084],[[.0062,-.001],[.0062,.0006],[.0052,.0011],[.0044,.0004]],51,{dir:1,seg:18});calice(mesh,[xc,yc-.001,h.p[2]+.0084],[[.0044,.0004],[.0026,.0016],[0,.0021]],56,{dir:1,seg:18})}}
const smin=(k,a,b)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k/4}
// Opening over a wheel, a little squared: distance to its edge.
const vano=(S,z,y,za,piu=0,n=S.quadro)=>pow(pow(abs(z-za),n)+pow(abs(y-S.ya),n),1/n)-S.Ra-piu
// Wheel openings with a rolled lip in cladding (or paint), and the dark bowls behind them.
function archiQ(f,S,fine,{r=.006,dentro=.05,m=18}={}){
  for(const za of S.axles){
    const A=[0,1,2,3].map(k=>{const q=74*PI/180*k/3;return {d:r*(1-sin(q)),h:-r*(1-cos(q)),s:k?tan(q):0}});A[3].s=undefined
    f.incidi({...fine,sd:p=>vano(S,p[2],p[1],za),zona:p=>p[0]>.46&&abs(p[2]-za)<S.Ra+.16&&p[1]<S.ya+S.Ra+.12,asse:[1,0,0],livelli:[...A,{d:-.0004,h:-dentro*.4},{d:-.0008,h:-dentro}],bande:[{},{},{},{},{m,buio:.7},{m:3,buio:.3},{m:-1}]})}
}
function vaniQ(mesh,S,lite,{xi=.47}={}){
  for(const z0 of S.axles)for(const s of [-1,1]){
    const n=S.quadro,r=S.Ra+.005,y0=min(S.sotto(z0),S.sotto(z0-r*.9),S.sotto(z0+r*.9))-.003,at=u=>{ // round the opening, from its lower edge to its lower edge
      const q0=-Math.asin(min(.98,(S.ya-y0)/r)),q=mix(q0,PI-q0,u),c=cos(q),w=sin(q),k=r*pow(pow(abs(c),n)+pow(abs(w),n),-1/n);return [z0+k*c,max(y0,S.ya+k*w)]},nu=lite?18:34
    telo(mesh,nu,3,(u,v)=>{const [z,y]=at(u);return [s*mix(S.X(z,max(y,S.sotto(z)+.03))-.028,xi,v),y,z]},3,{verso:p=>[0,S.ya-p[1],z0-p[2]],buio:.35})
    telo(mesh,nu,3,(u,v)=>{const [z,y]=at(u);return [s*xi,mix(y,y0,v),z]},3,{verso:[s,0,0],buio:.3})
  }
}
// Glass 4 mm deep in a round frame, a rubber lip, and (frit) the black print along its border: material 52, whose shade says how far across it one is.
const vetroQ=({r=.0030,g=.0065,frit=0,h=.0040,telaio,guarn=40,lite}={})=>{
  const fine=frit?[{d:-g-frit,h:-h}]:[],b=frit?[{m:52},{m:1}]:[{m:1}]
  if(lite)return {livelli:[{d:0,h:0,s:0},{d:-.0014,h:-h-.0003},{d:-g,h:-h},...fine],bande:[{},{m:guarn,buio:.6},{m:guarn},...b]}
  const n=3,A=Array.from({length:n+1},(_,k)=>{const q=72*PI/180*k/n;return {d:r*(1-sin(q)),h:-r*(1-cos(q)),s:k?tan(q):0}});A[n].s=undefined
  return {livelli:[...A,{d:-.0004,h:-h-.0015},{d:-.0012,h:-h+.0002},{d:-g*.5,h:-h+.0016,s:0},{d:-g+.0006,h:-h+.0002},{d:-g,h:-h-.0008},{d:-g-.0004,h:-h},...fine],
    bande:[{},...Array(n).fill(telaio==null?{}:{m:telaio}),{m:3,buio:.45},{m:3,buio:.6},{m:guarn},{m:guarn},{m:3,buio:.6},{m:3,buio:.6},...b]}
}
// (after the cut: the shade of the print, 1 at the frame, 0 where the clear glass begins)
const sfuma=(f,sd,g,frit)=>{const fatto=new Set();for(let t=0;t<f.M.length;t++)if(f.M[t]===52)for(let k=0;k<3;k++){const i=f.T[3*t+k];if(fatto.has(i))continue;const v=(sd(f.P[i],f.A[i],f.N[i])+g+frit)/frit;if(v>-.4&&v<1.6){fatto.add(i);f.D[i]=min(1,max(.004,v))}}}
// Two slips low in the corner of the windscreen, the backs of the registration and of the inspection: gray paper, three centimetres, a few dark lines.
const bollini=(mesh,su,[x,z])=>{adesivo(mesh,su,[x,z],.030,[[.003,30],[.0016,43],[.003,30],[.0016,43],[.003,30],[.007,43],[.003,30]],-.0036);adesivo(mesh,su,[x+.040,z-.012],.024,[[.004,30],[.010,41],[.002,30],[.0016,43],[.003,30]],-.0036)}
// A shut line with rows of corners beside it for the contact shadow.
const vu=a=>{const i=a.bande.findIndex(b=>b.buio===.1);if(i<1)return a;const L=[...a.livelli],B=[...a.bande];L.splice(i-1,2,{d:0,h:(L[i-1].h+L[i].h)/2});B.splice(i,1);return {...a,livelli:L,bande:B.map(b=>b.m===3?{m:3,buio:.22}:b)}}
const fugaQ=(lite,o={})=>{
  if(lite)return {salta:1};const w=o.w??.0038,r=o.r??.0030,a=vu(fuga({w,r,n:2,...o})),e=w/2+r,su=[{d:e+.0095,h:0,s:0},{d:e+.0025,h:0,s:0}]
  return {livelli:[...su,...a.livelli,...su.map(l=>({...l,d:-l.d,h:o.scalino??0})).reverse()],bande:[{},{},...a.bande.slice(0),{},{}],vero:true}
}
// ------------------------------------------------------------ pieces that can come off (src/ finds them in shapes.parts, near packet only)
// Every triangle carries the name of its piece in mesh.segni. pezzo(): what fn builds; lati: one piece on each side, L for x below 0.
const lato_=(mesh,t)=>mesh.pos[3*mesh.idx[t]]+mesh.pos[3*mesh.idx[t+1]]+mesh.pos[3*mesh.idx[t+2]]<0?'L':'R'
const pezzo=(mesh,nome,fn,lati)=>{const a=mesh.idx.length,r=fn(),s=mesh.segni??=[];for(let t=a;t<mesh.idx.length;t+=3)s[t/3]=nome+(lati?lato_(mesh,t):'');return r}
// Triangles of the pressed sheet that go with a piece (finish in `mm`, middle in `test`). A copy of finish `dietro` stays in the body a little deeper, so that
// nobody looks into nothing when the piece is gone; guscio: a dark shell on the back of the piece.
function stacca(mesh,[da,a],nome,mm,test,{lati,dietro=3,fondo=.004,dir=-1,guscio}={}){
  const s=mesh.segni??=[],P=mesh.pos,N=mesh.nor,gia=new Map(),copie=new Map(),copia=(t,o,dz,m,giro,tag)=>{const w=copie.get(tag??'')??new Mesh();copie.set(tag??'',w);const v=[0,1,2].map(k=>{const i=mesh.idx[t+(giro?2-k:k)],ky=i+':'+m+(tag??''),c0=gia.get(ky);if(c0!==undefined)return c0;const q=w.vert([0,1,2].map(c=>P[3*i+c]-N[3*i+c]*o+(c===2?-dir*dz:0)),[0,1,2].map(c=>N[3*i+c]*(giro?-1:1)),m);gia.set(ky,q);return q});w.idx.push(...v)}
  for(let t=da;t<a;t+=3){const m=mesh.mat[mesh.idx[t]];if(!mm.includes(m))continue;const c=[0,1,2].map(k=>(P[3*mesh.idx[t]+k]+P[3*mesh.idx[t+1]+k]+P[3*mesh.idx[t+2]+k])/3);if(!test(c))continue
    const tag=nome+(lati?(c[0]<0?'L':'R'):'');s[t/3]=tag;copia(t,.0035,fondo,typeof dietro==='function'?dietro(m):dietro,false);if(guscio)copia(t,.0014,.0016,3,true,tag)}
  for(const [tag,w] of copie){if(!w.idx.length)continue;for(let i=0;i<w.count;i++)w.occ[i]=100;sfoltisci(w,{pos:.0011,nor:30,occ:255,lungo:.075,opaco:1});const n0=mesh.count;for(let i=0;i<w.count;i++){const q=mesh.vert([w.pos[3*i],w.pos[3*i+1],w.pos[3*i+2]],[w.nor[3*i],w.nor[3*i+1],w.nor[3*i+2]],w.mat[i]);(mesh.buio??=[])[q]=.4}
    for(let t=0;t<w.idx.length;t+=3){if(tag)s[mesh.idx.length/3]=tag;mesh.idx.push(n0+w.idx[t],n0+w.idx[t+1],n0+w.idx[t+2])}}
}
// Body first, then piece after piece, no corner shared between two of them. Returns the runs of corners.
function ordina(mesh){
  const s=mesh.segni??[],nT=mesh.idx.length/3,nomi=[];for(let t=0;t<nT;t++)if(s[t]&&!nomi.includes(s[t]))nomi.push(s[t]);nomi.sort()
  const o={pos:[],nor:[],mat:[],occ:[],idx:[]},buio=[],runs={}
  for(const n of [undefined,...nomi]){const da=o.mat.length,id=new Map();for(let t=0;t<nT;t++)if(s[t]===n)for(let k=0;k<3;k++){const i=mesh.idx[3*t+k];let v=id.get(i);if(v===undefined){id.set(i,v=o.mat.length);for(let c=0;c<3;c++){o.pos.push(mesh.pos[3*i+c]);o.nor.push(mesh.nor[3*i+c])}o.mat.push(mesh.mat[i]);o.occ.push(mesh.occ[i]);if(mesh.buio?.[i]!==undefined)buio[v]=mesh.buio[i]}o.idx.push(v)};if(n)runs[n]=[da,o.mat.length]}
  Object.assign(mesh,o);mesh.buio=buio;mesh.segni=undefined;return runs
}
const dopo=(mesh,runs)=>{const m=mesh.mappa,o={};for(const [n,[a,b]] of Object.entries(runs)){let lo=1e9,hi=-1;for(let i=a;i<b;i++){const v=m?m[i]:i;if(v>=0){lo=min(lo,v);hi=max(hi,v)}}if(hi>=0)o[n]=[lo,hi+1]}return o}
// The closed back of a lamp: a dark box behind it, two ears with their holes.
// h: the skin over the middle of the lamp (point and normal, right side), prof: how deep the bowl reaches; the box stands square to the skin and wholly behind the bowl.
const scatola=(mesh,s,h,[a,b,c],prof=.072)=>{const l=hypot(h.n[0],h.n[2])||1,nx=h.n[0]/l,nz=h.n[2]/l,q=prof+c+.012,C=[h.p[0]-nx*q,h.p[1],h.p[2]-nz*q],rot=[0,atan2(s*nx,nz),0];rbox(mesh,[s*C[0],C[1],C[2]],[a,b,c],3,{e:.45,ey:.45,seg:[14,8],rot});for(const k of [-1,1]){const u=k*a*.72;rbox(mesh,[s*(C[0]+nz*u*segno(nz)+nx*c*.55),C[1]+b*1.05,C[2]-nx*u*segno(nz)+nz*c*.55],[.015,.012,.0022],3,{e:.5,seg:[8,4],rot})}}
// The cover of soft black plastic under the nose, from the bumper to the axle.
const sottocoppa=(mesh,S,x0,z0,z1,giu=.006)=>telo(mesh,ceil(2*x0/.05),ceil((z1-z0)/.05),(u,v)=>{const x=mix(-x0,x0,u),z=mix(z0+.13*pow(abs(x)/x0,2.2),z1,v);return [x,S.sotto(z)-giu*smoothstep(0,.07,v)+.006*(1-smoothstep(0,.07,v))+.0025*cos(x*2*PI/.155)*smoothstep(0,.12,v)*smoothstep(1,.88,v),z]},26,{verso:[0,-1,0]})
// Shade, the print of the panes, thinning, then the normal of the clear cover over whatever lies in a lamp (two free bytes, see MATERIALS.md (a trial script, not in this repository)).
function finitoQ(mesh,wm,S,lite,P){
  const giri=lite?{}:ordina(mesh)
  if(process.env.BOZZA){for(const g of [mesh,wm])for(let k=0;k<g.count;k++)g.occ[k]=round(235*(g.buio?.[k]??1));return giri}
  ombre(mesh,wm,{axles:S.axles,track:S.track,R:S.R})
  for(let k=0;k<mesh.count;k++)if(mesh.mat[k]===52)mesh.occ[k]=round(255*(mesh.buio[k]??1))
  const k=lite?{pos:.00040,nor:1.6,occ:20,lungo:.30,opaco:3}:{pos:.00024,nor:.50,occ:26,lungo:(x,y,z,m)=>m===0||m===18?S.cella??.058:.18,opaco:9}
  globalThis.primaSfoltire?.(mesh,k);sfoltisci(mesh,k);sfoltisci(wm,{...k,lungo:.2});const parti=dopo(mesh,giri)
  const n=mesh.mat.length;for(let i=0;i<n;i++){const m=mesh.mat[i];if(m<55||m>57)continue
    const x=mesh.pos[3*i],y=mesh.pos[3*i+1],z=mesh.pos[3*i+2],h=z<0?P.davanti(x,y):P.dietro(x,y),q=h?.n??[0,0,z<0?-1:1]
    let a=round(127*q[0]),b=round(127*q[1]);if(!a&&!b)b=1;mesh.mat[i]=m+256*a;mesh.occ[i]=mesh.occ[i]+256*b}
  // A car that is driven every day: a film of road dirt low on the flanks, more in the spray behind the wheels, and stone chips along the lower edge of the cladding.
  for(let i=0;i<n;i++){const m=mesh.mat[i];if(m<0||m>255||!pratico.has(m))continue
    const x=mesh.pos[3*i],y=mesh.pos[3*i+1],z=mesh.pos[3*i+2];let f=smoothstep(S.ya+.36,S.ya-.16,y)*.35;for(const za of S.axles){const d=hypot(z-za,y-S.ya),r=(d-S.Ra)/.10;f+=.75*exp(-r*r)*(z>za?1:.45)*smoothstep(S.ya+.42,S.ya-.05,y)}
    if(abs(x)<S.track-.16&&y<S.ya+.25)f+=.45;f=min(1,f);const u=m===18?smoothstep(S.sotto(z)+.075,S.sotto(z)+.012,y)*.55:m===43||m===42||m===34?.35:0
    mesh.mat[i]=m+256*round(127*u);mesh.occ[i]=mesh.occ[i]+256*round(f*(m===0?26:m===18?44:70))}
  return parti
}
const pratico=new Set([0,3,18,26,34,42,43,50,51])
// Pull handle: a bar with turned ends before a bowl that is pressed into the door.
const conca=(z,y,l,a)=>{const f=poligono(tondi([[z-l,y-a],[z+l,y-a*1.02],[z+l,y+a*.96],[z-l,y+a]],a*.94,6));return p=>f(p[2],p[1])}
function manigliaQ(mesh,lato,z,y,{l=.108,h=.0135,fuori=.0235,m=0,lite}={}){
  for(const s of [-1,1]){
    const nu=lite?12:30,nv=lite?8:16,su=t=>{const a=lato(z+t*l,y);return a?a.p[0]:.88},alza_=t=>fuori*(1-pow(abs(t),7))-.006*pow(abs(t),14)
    telo(mesh,nu,nv,(u,v)=>{const t=-cos(PI*u),q=2*PI*v,c=cos(q),w=sin(q),k=1-.30*pow(abs(t),6),e=pow(pow(abs(c),3)+pow(abs(w),3),-1/3);return [s*(su(t)+alza_(t)-.0062+.0066*c*e),y+h*k*w*e*(1-.10*(t+1)/2),z+t*l]},m,{chiusa:false,verso:p=>{const t=(p[2]-z)/l;return [s*(abs(p[0])-su(t)-alza_(t)+.0062)*60,(p[1]-y)*60,0]}})
  }
}
// The gap round a lamp and the edge of its clear cover; behind it a deep black housing.
const lenteQ=({w=.0024,r=.0016,bordo=.0035,prof=.07,n=2}={})=>{
  const g=w/2+r,a=fuga({w,r,prof:.007,n,scalino:-.0002}),K=a.livelli.map(l=>({...l,d:l.d-g})),b=2*g+bordo,k=n+1
  const livelli=[{d:.0100,h:0,s:0},...K,{d:-b,h:-.0002,s:0},{d:-b-.0007,h:-.0006},{d:-b-.0012,h:-.0018},{d:-b-.0017,h:-prof}]
  return {livelli,bande:[{},...a.bande.slice(0,k+2),...Array(n+1).fill({m:2}),{m:2},{m:2},{m:2},{m:57,buio:.55},{m:57,buio:.75}]}
}
// Exhaust: a rolled tip and a dark pipe in it, cut square to the car.
function scaricoQ(mesh,x,y,z0,z1,r,{m=61,lite,sx=1.35,n=2.6}={}){
  const c=[x,y,z1],o={dir:1,seg:lite?20:44,n,sx}
  calice(mesh,c,[[r*.96,z0-z1],[r,-.020],[r,-.004],[r-.0010,-.0006],[r-.0030,.0004],[r-.0050,-.0012]],m,o)
  telo(mesh,o.seg,3,(u,v)=>{const q=2*PI*u+.19*sin(8*PI*u),c=cos(q),s=sin(q),e=pow(pow(abs(c),n)+pow(abs(s),n),-1/n),a=[r-.0050,r-.0056,r-.0060,0][round(v*3)];return [x+a*sx*c*e,y+a*s*e,z1+[-.0012,-.030,-.150,-.150][round(v*3)]]},(u,v)=>v<.34?m:19,{chiusa:true,verso:p=>[x-p[0],y-p[1],.02],buio:.35})
}
// A blade that carries the roof on over the rear window.
function spoiler(mesh,Q,{x0,z0,z1,giu,lite,m=0,th=.021}){
  const nu=lite?16:44,su=(x,z)=>{const h=Q.sopra(x,min(z,z0+.02)),k=Q.sopra(x,z0-.06);if(!h||!k)return 1.55;const pend=(h.p[1]-k.p[1])/(min(z,z0+.02)-z0+.06);return z<=z0+.02?h.p[1]:h.p[1]+pend*(z-z0-.02)*.62}
  const coda=x=>z1-.062*pow(abs(x)/x0,2.6),e=x=>smoothstep(1,.90,abs(x)/x0)
  // upper side, rounded rear edge, lower side
  const sez=[[0,.0005,0],[.18,.0030,0],[.45,.0050,0],[.78,.0060,0],[.93,.0052,0],[.982,.0018,0],[1,-.0045,0],[1,-.0110,0],[.985,-.0160,0],[.93,-.0190,0],[.55,-.0230,0],[.25,-.0260,0]]
  telo(mesh,nu,sez.length-1,(u,v)=>{const x=mix(-x0,x0,.5-.5*cos(PI*u)),[t,h]=sez[round(v*(sez.length-1))],z=mix(z0,coda(x),t);return [x,su(x,z)+h*(.35+.65*e(x))-giu*pow(abs(x)/x0,5)*.8*t,z]},(u,v)=>v*(sez.length-1)>8?51:m,{verso:p=>{const y=su(p[0],p[2])-.008-giu*pow(abs(p[0])/x0,5)*.8*max(0,(p[2]-z0)/(z1-z0));return [0,(p[1]-y)*90,p[2]>coda(p[0])-.004?1:0]}})
  // high brake lamp in the edge
  const a=[];for(let k=0;k<=(lite?6:16);k++){const x=mix(-.165,.165,k/(lite?6:16)),z=coda(x);a.push({p:[x,su(x,z)-.0085,z],n:[0,0,1]})}
  sweep(mesh,a,[[-.004,-.0052],[.0008,-.0046],[.0014,0],[.0008,.0046],[-.004,.0052]],8)
}
// A lamp module that looks straight ahead: black bezel, bright ring, ball of glass.
function modulo(mesh,c,r,{lite,n=4.6,sx=1,sy=1,dir=-1}={}){
  const seg=lite?14:36,o={dir,seg,n,sx,sy},[x,y,z]=c,P=r*.66,k=lite?2:7,a=mix(1,sx,.35),b=mix(1,sy,.35)
  calice(mesh,c,[[r*1.40,-.045],[r*1.38,-.003],[r*1.34,.0015],[r*1.28,.0018],[r*1.25,.0002]],57,o)
  // (a hollow mirror shows the world upside down: sky below, road above. That, and not its brightness, tells the eye that something is behind glass there.)
  telo(mesh,seg,k,(u,v)=>{const q=2*PI*u+(n>2?.19*sin(8*PI*u)*(1-v):0),C=cos(q),S=sin(q),m=mix(n,2,smoothstep(0,.8,v)),e=pow(pow(abs(C),m)+pow(abs(S),m),-1/m),R=mix(1.25,.80,v)*r;return [x+R*mix(sx,a,v)*C*e,y+R*mix(sy,b,v)*S*e,z+dir*(.0002-P*(1-pow(1-v,2.1)))]},55,{chiusa:true,verso:p=>[x-p[0],y-p[1],dir*r]})
  const g=[],h=lite?2:7,O={dir,seg,n:2,sx:a,sy:b};if(!lite)calice(mesh,c,[[r*.84,-P-.0004],[r*.84,-P+.0016],[r*.80,-P+.0022],[r*.765,-P+.0014]],50,O)
  for(let i=0;i<=h;i++){const w=PI/2*i/h;g.push([r*.78*cos(w),-P+r*.62*sin(w)])}calice(mesh,c,g,56,O)
}
// A light guide that crosses the gap of the gate, x = L(y), ends under the walls on both sides of it.
const spezza=(pts,L,lite,w=.0034)=>{
  if(lite)return [pts];const out=[[]],m=(q,p,t)=>out.at(-1).push([mix(q[0],p[0],t),mix(q[1],p[1],t)])
  pts.forEach((p,i)=>{const d=p[0]-L(p[1]);if(i){const q=pts[i-1],e=q[0]-L(q[1]),a=e<d?-w:w;if((e-a)*(d-a)<0&&(e-a)*a>0)m(q,p,(a-e)/(d-e));if((e+a)*(d+a)<0&&(d+a)*a<0){out.push([]);m(q,p,(-a-e)/(d-e))}}if(abs(d)>=w)out.at(-1).push(p)})
  return out.filter(a=>a.length>1)}
// A lamp in a slanting pocket: turned outwards with the sheet by k of its slope, d behind it.
const faretto=(mesh,h,s,r,d,o,k=.88)=>{
  const c=h.p.map((v,i)=>v-h.n[i]*d),a=mesh.count;modulo(mesh,c,r,o);const q=k*atan2(h.n[0],-h.n[2]),C=cos(q),W=sin(q)
  for(let i=a;i<mesh.count;i++)for(const [A,x0,z0] of [[mesh.pos,c[0],c[2]],[mesh.nor,0,0]]){const x=A[3*i]-x0,z=A[3*i+2]-z0;A[3*i]=x0+x*C-z*W;A[3*i+2]=z0+x*W+z*C}}
// The furthest x at which an outline still holds at height y (from the middle outwards).
const largoA=(sd,y,x1=1)=>{let a=0,b=x1;for(let k=0;k<22;k++){const m=(a+b)/2;sd(m,y)<0?a=m:b=m}return a}
const lama=(prof,alto,lite)=>lite?[[-prof,-alto*.35],[-prof*.18,-alto],[0,0],[-prof*.18,alto],[-prof,alto*.35]]:lamaQ(prof,alto),lamaQ=(prof,alto,r=.0012)=>[[-prof,-alto*.35],[-prof*.18,-alto],[-r*.6,-alto*.55],[0,0],[-r*.6,alto*.55],[-prof*.18,alto],[-prof,alto*.35]]
// Badge of the make: two waves of a river in an oval. su(x,y): the sheet it lies on.
function stemmaMohawk(mesh,su,[cx,cy],k,dir,lite,piede=.006){
  const h=su(cx,cy);if(!h)return;const o={dir,seg:lite?22:48,sx:1.42},c=[cx,cy,h.p[2]]
  calice(mesh,c,[[.0310*k,-piede],[.0310*k,.0030],[.0296*k,.0048],[.0272*k,.0050],[.0262*k,.0036]],5,o);calice(mesh,c,[[.0262*k,.0036],[.014*k,.0044],[0,.0047]],2,o)
  for(const y of [-.0075,.0075])sweep(mesh,Array.from({length:lite?9:25},(_,i)=>{const t=i/(lite?4:12)-1;return {p:[cx+t*.0275*k*(1-.12*(y>0)),cy+(y+.0052*sin(t*PI*1.02))*k,h.p[2]+dir*.0043],n:[0,0,dir]}}),[[-.001,-.0034*k],[.0012,-.0020*k],[.0012,.0020*k],[-.001,.0034*k]],5,{flip:dir>0})
}
// Raised letters that lie on the sheet; faccia: finish of the flat top.
const nome=(mesh,t,h,su,x,y,m,o={})=>scritta(mesh,t,h,(u,v)=>alza(su(x+u,y+v),.0004),m,{passo:.42,peso:.078,t:.0026,...o})
// Rails on the roof: a bar on three feet that comes down to the sheet at both ends.
function mancorrenti(mesh,Q,x,z0,z1,{h=.040,m=50,lite}={}){
  const n=lite?16:40
  for(const s of [-1,1]){
    const path=[];for(let k=0;k<=n;k++){const t=k/n,z=mix(z0,z1,t),e=min(t,1-t)*(z1-z0),q=Q.sopra(x(z),z);if(!q)continue;path.push({p:[s*q.p[0],q.p[1]+h*smoothstep(0,.17,e)-.004*(1-smoothstep(0,.05,e)),z],n:[0,1,0]})}
    sweep(mesh,path,lite?[[-.012,-.013],[.006,-.013],[.0125,0],[.006,.013],[-.012,.013],[-.012,-.013]]:Array.from({length:17},(_,k)=>{const q=2*PI*k/16,c=cos(q),w=sin(q),e=pow(pow(abs(c),2.8)+pow(abs(w),2.8),-1/2.8);return [.0125*c*e,.0150*w*e]}),m,{flip:s<0})
    for(const t of [.045,.5,.955]){const z=mix(z0,z1,t),q=Q.sopra(x(z),z);if(q)rbox(mesh,[s*q.p[0],q.p[1]+h*.35,z],[.0125,h*.55,t===.5?.045:.075],51,{e:.35,seg:lite?[8,4]:[16,8]})}
  }
}
// Shark fin of the aerial.
function pinna(mesh,Q,z,{m=0,l=.105,h=.060,lite}={}){
  const y0=Q.sopra(0,z).p[1];telo(mesh,lite?14:30,lite?6:12,(u,v)=>{const q=2*PI*u,k=1-pow(v,1.5)*.93,c=cos(q),w=sin(q),zz=z+.055*v*v+(c>0?.75:1)*l*c*k*(c>0?1-.35*v:1),yb=Q.sopra(0,zz)?.p[1]??y0;return [.0245*w*pow(1-v,.72)*(1-.25*c)+.0022*w*v,mix(yb-.002,y0+h,v),zz]},m,{chiusa:true,verso:p=>[p[0]*20,.12,(p[2]-z)*1.5]})
}
// Mirror of a modern car. A triangular foot lies on the door, a short neck rises from it; the housing is a cap in body colour over a black frame, a groove
// between the two, the glass set back in the frame, a line of amber light in the nose. Returns the boxes that forme() asks for.
function specchioQ(mesh,lato,{z,y,w=.106,h=.080,d=.098,out=.050,su=.045,forte=1,lite}={}){
  const parti=[]
  for(const s of [-1,1]){
    const da=mesh.count,hd=lato(z+.03,y-su),xd=hd?hd.p[0]:.86,cx=xd+out+w,cy=y,cz=z+.012,P3=(x,y,z)=>[s*x,y,z]
    // foot: a triangle with round corners on the skin of the door, eight millimetres thick, its skirt turned down to the sheet
    const pie=tondi([[z-.098,y-su-.022*forte],[z+.076,y-su-.026*forte],[z+.030+.022*(forte-1),y-su+.030*forte],[z-.030-.022*(forte-1),y-su+.030*forte]],.020,lite?3:6),n=pie.length,mz=z-.006,my=y-su-.002,sk=(q,o)=>{const a=lato(q[0],q[1]);return a?[s*(a.p[0]+a.n[0]*o),q[1]+a.n[1]*o,q[0]+a.n[2]*o]:P3(xd+o,q[1],q[0])}
    const rg=[[1.05,-.004],[1.03,.0015],[.98,.0062],[.90,.0082],[.55,.0098],[0,.0104]]
    telo(mesh,n,rg.length-1,(u,v)=>{const q=pie[round(u*n)%n],[k,o]=rg[round(v*(rg.length-1))];return sk([mz+(q[0]-mz)*k,my+(q[1]-my)*k],o)},51,{chiusa:true,verso:[s,.15,0]})
    // neck: from the foot outwards and up into the housing, flat like a wing
    telo(mesh,lite?12:24,lite?4:8,(u,v)=>{const q=2*PI*u,c=cos(q),b=sin(q),x=mix(xd-.004,cx-w*.30,v),k=mix(1.15,.88,smoothstep(0,.5,v)),yy=mix(y-su+.002,cy-h*.60,smoothstep(0,1,v))-.006*sin(PI*v);return P3(x,yy+.0105*forte*forte*k*b*(1+.25*c),cz-.012+.040*mix(1,forte,.6)*k*c+.010*v)},51,{chiusa:true,verso:p=>{const v=min(1,max(0,(abs(p[0])-xd)/(cx-w*.3-xd)));return [0,p[1]-mix(y-su+.002,cy-h*.60,smoothstep(0,1,v))+.006*sin(PI*v),(p[2]-cz+.012-.010*v)*.4]}})
    // housing. u round the long axis, v from the inner end to the tip; e: how square it is
    const nu=lite?20:56,nv=lite?10:34,at=(u,v,g=0)=>{
      const q=2*PI*u,cy_=cos(q),cz_=sin(q),V=-cos(PI*v),o=(V+1)/2,fin=pow(max(0,1-pow(abs(V),V<0?3.2:4.2)),V<0?1/3.2:1/4.2)
      const H=(h-g)*(1-.20*pow(o,2.0))*fin,avanti=cz_<0,ez=avanti?-(d-g)*(1-.10*o)*pow(-cz_,.86):(d*.30-g*.4)*pow(cz_,.16),yy=segno(cy_)*pow(abs(cy_),avanti?.70:.52)
      return P3(cx+(w-g)*V+.004*(1-abs(V))*(avanti?0:1),cy+H*(yy*(avanti?1-.10*pow(-cz_,2):1)-(avanti?.10*pow(-cz_,1.5):0))+.010*o,cz+ez*(.35+.65*fin)+.030*o*o)}
    const casa=mesh.count,Cz=p=>[p[0]-s*cx,(p[1]-cy)*1.1,p[2]-cz+.018]
    const mat=(u,v)=>{const q=2*PI*u,V=-cos(PI*v),b=cos(q),r=sin(q);return r>.52&&abs(V)<.955?1:r>.16||b<-.50||V<-.80?51:0}
    telo(mesh,nu,nv,(u,v)=>{const q=2*PI*u,r=sin(q),V=-cos(PI*v),p=at(u,v);if(r>.52&&abs(V)<.96)p[2]-=.0065*smoothstep(.52,.60,r)*smoothstep(.96,.90,abs(V));return p},mat,{chiusa:true,verso:Cz})
    // groove between cap and frame, light in the nose
    const giro=(u0,v0,v1,k)=>Array.from({length:k+1},(_,i)=>{const v=mix(v0,v1,i/k),p=at(u0,v),a=at(u0-.012,v),b=at(u0+.012,v),t=norm(sub(b,a)),l=norm(sub(at(u0,min(1,v+.01)),at(u0,max(0,v-.01)))),m=norm(cross(t,l)),g=dot(m,Cz(p))<0?-1:1;return {p,n:m.map(c=>c*g)}})
    if(!lite){sweep(mesh,giro(.026,.10,.95,26),[[-.001,-.0014],[.0003,-.0012],[.0003,.0012],[-.001,.0014]],3,{flip:s<0});sweep(mesh,giro(-.334+1,.10,.95,26),[[-.001,-.0014],[.0003,-.0012],[.0003,.0012],[-.001,.0014]],3,{flip:s<0})}
    sweep(mesh,giro(.700,.50,.955,lite?7:18),[[-.001,-.0034],[.0010,-.0028],[.0015,0],[.0010,.0028],[-.001,.0034]],13,{flip:s<0})
    parti.push({from:da,housing:casa,to:mesh.count,box:mesh.bounds(casa,mesh.count)})
  }
  return parti
}
// ================================================================ Mohawk Trailside
function trailsideSpec(){
  const naso=-2.262,coda=2.338,R=.370,axles=[-1.345,1.345],Ra=.418,ya=.384,quadro=2.5
  const W=dolce([[naso,.852],[-2.0,.892],[-1.7,.906],[-1.345,.909],[-.8,.896],[0,.893],[.7,.898],[1.345,.912],[1.9,.902],[2.2,.880],[coda,.858]])
  const S={naso,coda,axles,R,Ra,ya,quadro,track:.803,punta:{len:.56,n:2.65},fondo:{len:.38,n:3.3},passo:.027,fitto:.016,cella:.071}
  S.sotto=liscia([[naso,.250],[-2.1,.222],[-1.9,.208],[1.75,.208],[2.05,.250],[coda,.330]])
  S.cinta=dolce([[naso,.918],[-2.15,.950],[-2.0,.974],[-1.7,1.004],[-1.345,1.026],[-1.0,1.042],[-.5,1.056],[0,1.070],[.6,1.090],[1.2,1.114],[1.7,1.132],[2.1,1.138],[coda,1.134]])
  S.alto=dolce([[naso,.950],[-2.15,.996],[-2.0,1.024],[-1.7,1.060],[-1.345,1.088],[-1.0,1.106],[-.5,1.106],[0,1.104],[.6,1.110],[1.2,1.128],[1.7,1.146],[2.1,1.152],[coda,1.146]])
  S.cresta=2.2;S.spalla={w:z=>mix(.070,.056,smoothstep(-1.2,-.6,z)),h:z=>mix(.080,.066,smoothstep(-1.2,-.6,z))}
  // Two creases: one through the handles from lamp to lamp, one low on the doors that climbs to the rear wheel.
  S.riga=z=>.906+.030*z;S.sasso=z=>.470+.060*smoothstep(-.9,1.0,z)
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.70,(y-ya-.22)*.95);b+=(k?.013:.010)*(1-smoothstep(.10,.46,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),y1=S.riga(z),y2=S.sasso(z),porta=smoothstep(-.98,-.66,z)*smoothstep(1.02,.70,z),viva=smoothstep(-2.02,-1.70,z)*smoothstep(2.26,2.02,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.10,.270,viva)*u+.6*u*u}
    else{const t=min(1,max(0,(y-y2)/(y1-y2))),g=y1-y;x-=viva*.0065*(1-exp(-g/.045))*exp(-g/.30);x+=.0075*4*t*(1-t)-.006*(1-t)-mix(.05,0,viva)*(1-t)*.1
      if(y<y2){const d=y2-y,q=min(1,d/(y2-yb));x-=porta*.024*(1-exp(-d/.040))*(1-.35*smoothstep(.10,.24,d))+.046*pow(q,2.4)}}
    return x+gonfio(z,y)}
  S.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:24,spalla:8,tetto:46}
  // An upright face, the bonnet's edge high above the grille
  S.F={zona:.60,arco:.0,f:viso([[.16,.13],[.24,.060],[.30,.026],[.38,.008],[.48,0],[.60,.002],[.72,.011],[.82,.024],[.88,.036],[.92,.051],[.95,.074],[.975,.112],[1.0,.175],[1.03,.28],[1.07,.44]])}
  S.B={zona:.46,arco:.0,f:viso([[.24,.14],[.32,.066],[.40,.026],[.48,.005],[.56,0],[.63,.003],[.675,.012],[.715,.036],[.76,.046],[.86,.049],[.95,.056],[1.02,.072],[1.07,.094],[1.11,.122],[1.14,.158],[1.17,.23]])}
  // bonnet: two ridges that run from the lamps to the posts, a shallow hollow between
  S.gobba=(x,z)=>{const c=mix(.560,.430,smoothstep(-1.0,-2.1,z)),t=(x-c)/.070;return (.0120*(1-soffice(-.6,1.2,t))-.0030*exp(-((t+1.2)**2)*1.2))*soffice(-2.20,-1.75,z)*soffice(-.60,-1.05,z)}
  S.tetto={n:[18,10,56,18],yE:dolce([[-.35,1.546],[-.1,1.590],[.2,1.614],[.6,1.621],[1.1,1.606],[1.6,1.572],[2.05,1.522]]),
    colmo:dolce([[-.35,1.590],[-.1,1.642],[.2,1.669],[.6,1.677],[1.1,1.662],[1.6,1.627],[2.05,1.571]]),
    base:{zf:-1.030,bf:.235,r:.09,w:dolce([[-1,.742],[-.5,.792],[.2,.812],[.9,.808],[1.4,.788],[1.9,.756],[2.3,.716]]),zr:2.188,br:.078,rr:.12},
    tetto:{zf:-.300,bf:.115,r:.07,w:dolce([[-.35,.566],[0,.590],[.6,.594],[1.2,.578],[1.7,.556],[2.1,.532]]),zr:2.022,br:.055,rr:.085},
    curva:[[.022,.030],[.020,.026],[.014,.022]],orlo:[.12,.040,.05],radice:(z,t)=>.004+.050*smoothstep(1.45,1.95,z)*(1-smoothstep(2.08,2.16,z)),righe:{vetro:18,orlo:8,tetto:12},posa:.060}
  return S
}
// Nineteen inches: five pairs of spokes, faces turned bright, black pockets between.
function ruotaTrailside(S,lite){
  const w=new Mesh(),rim=.2560,hw=.1175,n=5,nq=PI/n,xf=hw*.80,r0=.078,r1=rim-.0235
  const X=(r,q)=>{const k=smoothstep(.04,rim-.014,r);return mix(xf-.026,xf+.003,pow(k,.8))+.0050*sin(PI*min(1,max(0,(r-.06)/.17)))-.008*smoothstep(.056,.036,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:70,profondo:.0078,taglio:.16,spalla:.88,inclina:.24})
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=8
  const tra=(a,b,qa,qb,rr=.007)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,rr,3))}
  // a pair of spokes stands at +-ap round the middle of the sector and opens towards the rim like a Y
  const ap=r=>mix(.0225,.0575,smoothstep(.09,rim-.02,r))/r,ms=r=>mix(.0165,.0142,(r-.07)/.17)/r
  const largo=tra(r0,r1,r=>-nq*2+ap(r)+ms(r),r=>-ap(r)-ms(r)),stretto=tra(.120,r1,r=>-ap(r)+ms(r)*.95,r=>ap(r)-ms(r)*.95,.0060)
  const gira=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),largo2=gira(largo,-2*nq),grande=p=>min(largo(p[1],p[2]),largo2(p[1],p[2])),piccolo=p=>stretto(p[1],p[2])
  const L=lite?2:4,foro=(r,m,pr)=>({livelli:[{d:r*2.2,h:0,s:0},{d:r*1.9,h:-.0011,s:.4},...tasca({r,prof:.020,n:lite?1:3}).livelli.slice(0,L).map(l=>({...l,h:l.h-.0011})),{d:-.0030,h:-pr}],bande:[{},{m},{m},...Array(L-1).fill({m}),{m:54,buio:.75},{m:-1}]})
  razze(w,{n,r0:.031,r1:rim-.0130,X,m:53,lite,nr:15,nq:22,tagli:[{sd:grande,...foro(.0030,54,.034)},{sd:piccolo,...foro(.0026,54,.030)}]})
  // shell behind the faces, disc, caliper place and hub
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.002,rim-.0140],[-hw*.40,rim-.031],[-hw*.84,rim-.014],[-hw*.90,rim-.004]],54,seg,{verso:dentro,buio:.6})
  tornio(w,[[xf-.0026,rim-.0170],[hw*.80,rim-.0135],[hw*.845,rim-.0112],[hw*.90,rim-.0062],[hw*.930,rim-.0005],[hw*.935,rim+.005],[hw*.918,rim+.0086],[hw*.875,rim+.0088]],k=>k<2?54:53,lite?56:110,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=.160,xd=-.002 // (discs of 320 mm)
  tornio(w,[[xd-.026,rd],[xd-.0165,rd],[xd-.0165,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.0095,rd-.012],[xd-.0095,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.094],[xd-.001,.0925],[xd+.030,.0900],[xd+.034,.086],[xd+.034,0]],k=>k<5?17:30,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  // hub: five nuts in their wells, a cap with two waves (the river)
  for(let k=0;k<5;k++){const q=2*PI*(k+.5)/5,y=.0572*cos(q),z=.0572*sin(q),x0=X(.0572,0);calicione(w,x0,y,z,[[.0150,.0003],[.0140,-.0008],[.0132,-.012],[0,-.012]],54,lite?10:18)
    telo(w,lite?6:12,3,(u,v)=>{const a=2*PI*u,i=round(v*3),rr=[.0102,.0100,.0062,0][i]*(i<2&&!lite?1-.06*(1-abs(cos(3*a))):1);return [x0-.012+[0,.0115,.0145,.0149][i],y+rr*cos(a),z+rr*sin(a)]},5,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
  tornio(w,[[X(.033,0)-.010,.0325],[X(.033,0)+.0002,.0318],[X(.033,0)+.0012,.0300],[X(.033,0)+.0016,.0220],[X(.033,0)+.0018,0]],k=>k<2?53:54,lite?24:44)
  if(!lite){const xc=X(.033,0)+.0018;for(const o of [-.0046,.0046])sweep(w,Array.from({length:15},(_,k)=>{const t=k/7-1;return {p:[xc,o+.0032*sin(t*PI*1.05),-t*.0165],n:[1,0,0]}}),[[-.0006,-.0021],[.0010,-.0013],[.0010,.0013],[-.0006,.0021]],53)
    {const q=.62,r=rim-.0195;tube(w,[xf-.006,r*cos(q),r*sin(q)],[xf+.017,(r-.012)*cos(q),(r-.012)*sin(q)],.0038,3,{seg:12});tube(w,[xf+.017,(r-.012)*cos(q),(r-.012)*sin(q)],[xf+.026,(r-.0165)*cos(q),(r-.0165)*sin(q)],.0046,3,{seg:12})}}
  return w
}
// A cup in the face of a wheel, open to the outside: rows [radius, depth].
const calicione=(w,x,y,z,rows,m,seg)=>telo(w,seg,rows.length-1,(u,v)=>{const q=2*PI*u,[r,d]=rows[round(v*(rows.length-1))];return [x+d,y+r*cos(q),z+r*sin(q)]},m,{chiusa:true,verso:[1,0,0],buio:.6})
// What hangs under the floor and is seen from behind, low down: exhaust, silencer, arms, springs.
function sotto(mesh,S,lite,{x=.52,y=.318,tubi=2,zc=S.coda}={}){
  const [za,zp]=S.axles,sg=lite?8:16
  tube(mesh,[.10,.232,za+.55],[.10,.232,zp-.55],.030,42,{seg:sg});tube(mesh,[.10,.232,zp-.55],[.06,.250,zp+.32],.030,42,{seg:sg})
  rbox(mesh,[0,.292,zp+.52],[.36,.066,.115],42,{e:.45,ey:.8,seg:lite?[14,6]:[28,12]})
  for(const s of tubi>1?[-1,1]:[1])tube(mesh,[s*.30,.292,zp+.52],[s*x,y,zc-.16],.027,42,{seg:sg})
  for(const s of [-1,1]){
    tube(mesh,[s*.24,.262,zp+.06],[s*.70,.262,zp+.02],[.024,.020],43,{seg:sg});tube(mesh,[s*.24,.262,zp-.20],[s*.70,.300,zp-.02],[.020,.018],43,{seg:sg});tube(mesh,[s*.22,.250,za+.10],[s*.70,.262,za],[.026,.020],43,{seg:sg})
    if(!lite){const m=[];for(let k=0;k<=70;k++){const q=k/70*2*PI*4.5;m.push({p:[s*(.52+.052*cos(q)),.30+.24*k/70,zp+.05+.052*sin(q)],n:[s*cos(q),0,sin(q)]})}sweep(mesh,m,tondino(.0070,8),43)}
    tube(mesh,[s*.60,.26,zp-.09],[s*.57,.66,zp-.07],[.024,.020],43,{seg:sg})
  }
  tube(mesh,[-.24,.268,zp],[.24,.268,zp],.052,34,{seg:sg});rbox(mesh,[0,.275,zp],[.12,.085,.13],34,{e:.7,ey:.8,seg:lite?[12,6]:[22,12]})
}
export function suv({lite=false}={}){
  const S=trailsideSpec(),{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3,FR=lite?0:.034
  const davanti=p=>p[2]<-1.5,dietro=p=>p[2]>1.75,F=fugaQ(lite,{w:.0038}),T=o=>tasca({n:n3,...o}),[za,zp]=S.axles
  // ---- cladding: sills, lower edges of the bumpers and squared flares in one piece, 15 mm proud of the paint, a groove between
  const alto=p=>{const z=p[2];return z<0?mix(.400,.352,smoothstep(-1.72,-1.98,z)):mix(.400,.470,smoothstep(1.72,1.98,z))},arco=(p,za)=>vano(S,p[2],p[1],za,.076,3.6)
  const fascia=p=>{let d=p[1]-alto(p);if(p[0]>.5)d=smin(.09,d,min(arco(p,za),arco(p,zp)));return d}
  lin(tub,{sd:fascia,zona:p=>p[1]>S.sotto(p[2])+.003&&p[1]<.96,forza:p=>smoothstep(.0,.045,p[1]-S.sotto(p[2])),
    livelli:lite?[{d:.0015,h:0,s:0},{d:0,h:-.003},{d:-.0015,h:.003},{d:-.045,h:.015,s:0}]:[{d:.0125,h:0,s:0},{d:.0028,h:0,s:0},{d:.0019,h:-.0009},{d:.0013,h:-.0058},{d:-.0013,h:-.0058},{d:-.0018,h:.0010},{d:-.0040,h:.0052,s:-.75},{d:-.014,h:.0100,s:-.24},{d:-.048,h:.0150,s:0}],
    bande:lite?[{},{m:3,buio:.5},{m:18},{m:18},{m:18}]:[{},{},{},{m:3,buio:.45},{m:3,buio:.3},{m:18,buio:.6},{m:18},{m:18},{m:18},{m:18}]})
  const P=sonde(tub) // (probes on the pressed sheet, before anything is cut out of it)
  archiQ(tub,S,fine,{r:.0065,dentro:.055,m:18})
  // ---- nose: tall grille in a frame, slim lamps from its upper corners round to the wings, a second mouth, pockets with the fog lamps
  const gr=tondi(doppio([[0,.600],[.398,.600],[.442,.626],[.507,.836],[.492,.874],[.458,.886],[0,.886]]),.016),griglia=poligono(gr),bocca=poligono(tondi(doppio([[0,.322],[.428,.322],[.466,.340],[.500,.440],[.484,.462],[0,.462]]),.014))
  const tascaF=tondi([[.606,.578],[.582,.452],[.620,.374],[.792,.378],[.832,.432],[.842,.560],[.818,.602],[.640,.602]],.018),pod=poligono(tascaF),occhi=tondi([[.536,.806],[.600,.794],[.866,.828],[.93,.846],[.93,.912],[.868,.922],[.700,.910],[.532,.884]],.012),faro=poligono(occhi)
  lin(tub,{sd:p=>griglia(p[0],p[1]),zona:davanti,asse:A,livelli:lite?[{d:.017,h:0,s:0},{d:.016,h:.0025},{d:.002,h:.0030,s:0},{d:0,h:0},{d:-.0005,h:-.045}]:[{d:.0205,h:0,s:0},{d:.0180,h:-.0012},{d:.0176,h:-.0045},{d:.0168,h:-.0045},{d:.0164,h:.0008},{d:.0140,h:.0036,s:-.35},{d:.0050,h:.0044,s:0},{d:.0014,h:.0026,s:1.1},{d:0,h:-.0012},{d:-.0006,h:-.052}],
    bande:lite?[{},{m:51},{m:51},{m:51},{m:2,buio:.5},{m:67,buio:.7}]:[{},{},{m:3,buio:.4},{m:3,buio:.3},{m:51,buio:.6},{m:51},{m:51},{m:51},{m:51},{m:2,buio:.45},{m:67,buio:.75}]})
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:p=>p[2]<-1.8,asse:A,...T({r:.009,prof:.075,muro:3,m:68,buio:.4,sfondo:.6})})
  lin(tub,{sd:p=>pod(p[0],p[1]),zona:p=>p[2]<-1.66,asse:A,...T({r:.007,prof:.050,muro:51,m:51,buio:.6,sfondo:.6})})
  lin(tub,{sd:p=>rmax(.012,faro(p[0],p[1]),p[2]+1.835-.30*(p[1]-.87)),zona:p=>p[2]<-1.70&&p[1]>.6,...lite?T({r:.0035,prof:.050,muro:57,m:57,sfondo:.7}):lenteQ({prof:.062})})
  // skid plate: satin, two millimetres proud, three grooves
  const slitta=poligono(tondi(doppio([[0,.236],[.330,.236],[.392,.300],[.376,.312],[0,.312]]),.010))
  lin(tub,{sd:p=>slitta(p[0],p[1]),zona:p=>p[2]<-1.9&&p[1]>.22,asse:A,livelli:[{d:.0010,h:0,s:0},{d:0,h:-.003},{d:-.0008,h:.002},{d:-.0050,h:.0055,s:0}],bande:[{},{m:3,buio:.5},{m:50,buio:.8},{m:50},{m:50}]})
  // ---- tail: lamps round the corners, a black bar with the name between them, plate in the gate, reflectors, skid plate
  const fan=tondi([[.402,1.044],[.402,.998],[.606,.984],[.664,.904],[.700,.880],[.95,.872],[.95,1.052],[.872,1.064],[.560,1.060]],.014),fanale=poligono(fan),barra=poligono(doppio([[0,1.000],[.4035,1.000],[.4035,1.042],[0,1.042]])),lampo=p=>rmax(.016,fanale(p[0],p[1]),2.020-.30*(p[1]-.97)-p[2])
  lin(tub,{sd:lampo,zona:p=>p[2]>1.92&&p[1]>.76,...lite?T({r:.0035,prof:.022,muro:57,m:57,sfondo:.8}):lenteQ({prof:.030})})
  lin(tub,{sd:p=>barra(p[0],p[1]),zona:p=>p[2]>1.95&&p[1]>.9&&p[0]<.4035,asse:B,...T({r:.0022,prof:.0035,muro:2,m:2,buio:.75,sfondo:.95})})
  const incavo=poligono(tondi(doppio([[0,.742],[.288,.742],[.322,.776],[.322,.916],[.292,.944],[0,.944]]),.022)),catad=poligono(tondi([[.612,.560],[.612,.538],[.796,.542],[.796,.564]],.006)),pedana=poligono(tondi(doppio([[0,.338],[.386,.338],[.428,.424],[.414,.436],[0,.436]]),.010))
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:dietro,asse:B,...T({r:.011,prof:.026,muro:0,m:0,sfondo:.85,buio:.8})})
  lin(tub,{sd:p=>catad(p[0],p[1]),zona:p=>p[2]>1.9&&p[1]<.7,asse:B,...T({r:.002,prof:.003,muro:2,m:7,sfondo:1})})
  lin(tub,{sd:p=>pedana(p[0],p[1]),zona:p=>p[2]>1.9&&p[1]<.6,asse:B,livelli:[{d:.0010,h:0,s:0},{d:0,h:-.003},{d:-.0008,h:.002},{d:-.0050,h:.0055,s:0}],bande:[{},{m:3,buio:.5},{m:50,buio:.8},{m:50},{m:50}]})
  const bocchetta=poligono(tondi([[.482,.350],[.606,.350],[.628,.424],[.470,.424]],.018));lin(tub,{sd:p=>bocchetta(p[0],p[1]),zona:p=>p[2]>1.9&&p[1]<.6,asse:B,...T({r:.007,prof:.095,muro:3,m:19,buio:.5})})
  // ---- doors, bonnet, gate, bumper seams
  const porte=poligono(tondi([[-.838,1.5],[-.827,.90],[-.819,.60],[-.803,.44],[-.772,.266],[.800,.262],[.822,.42],[.828,.62],[.866,.750],[.955,.856],[1.065,.940],[1.112,1.060],[1.230,1.5]],.05))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>(p[2]<-.6&&p[1]>1.0?.7775:.6)&&p[1]>.24&&p[2]>-1.0&&p[2]<1.35,...F})
  lin(tub,{sd:p=>p[2]-.145,zona:p=>p[0]>.6&&p[1]>.258&&abs(p[2]-.145)<.1,forza:p=>smoothstep(.264,.272,p[1]),...F})
  const xs=liscia([[-2.25,.690],[-2.1,.716],[-1.95,.744],[-1.7,.772],[-1.4,.784],[-1.0,.780],[-.5,.770]]),cof=p=>rmax(.11,.9465-.012*smoothstep(.2,.7,p[0])-p[1],p[0]-xs(p[2])),pz=x=>-1.074+.2151*(x/.73)**2
  lin(tub,{sd:cof,zona:p=>p[2]<pz(p[0])&&p[1]>.80,...F})
  calataQ(lin,tub,pz,.7775,-.790)
  const port=poligono(tondi(doppio([[0,.700],[.612,.700],[.664,.742],[.692,.900],[.702,1.040],[.713,1.150],[.713,1.5],[0,1.5]]),.045))
  lin(tub,{sd:p=>port(p[0],p[1]),zona:p=>p[2]>1.95&&p[1]>.6,...F})
  const retta=(z1,y1,z2,y2)=>{const l=hypot(z2-z1,y2-y1);return p=>((p[1]-y1)*(z2-z1)-(p[2]-z1)*(y2-y1))/l}
  const fine_=p=>smoothstep(.003,.014,fascia(p));lin(tub,{sd:retta(-1.800,.712,-1.915,.842),forza:fine_,zona:p=>p[0]>.6&&p[1]>.695&&p[1]<.846&&p[2]>-2.05&&p[2]<-1.70,...F})
  lin(tub,{sd:retta(1.800,.712,2.060,.884),forza:fine_,zona:p=>p[0]>.6&&p[1]>.695&&p[1]<.888&&p[2]>1.72&&p[2]<2.12,...F})
  // ---- handles: a bowl in the door
  const zM=[-.030,.900],yM=z=>S.riga(z)+.0225
  if(!lite)for(const z of zM)lin(tub,{sd:conca(z-.002,yM(z)-.003,.100,.0285),zona:p=>p[0]>.6&&abs(p[2]-z)<.18,livelli:[{d:.0025,h:0,s:0},{d:-.0015,h:-.0016,s:.85},{d:-.0110,h:-.0110,s:.75},{d:-.0225,h:-.0165,s:.25}],bande:[{},{},{buio:.85},{buio:.7},{buio:.6}]})
  // ---- glass
  const zB=y=>.145+.085*(y-1.1),zC=y=>1.092+.27*(y-1.12),pinnaC=poligono(tondi([[-1.7,.9],[1.25,.9],[1.345,1.136],[1.800,1.335],[1.836,1.395],[1.725,1.75],[-1.7,1.75]],.035))
  const nera=(p,a)=>rmax(.02,pinnaC(p[2],p[1]),.030-a[0],.026-a[2],.0025-a[3]),v1=(p,a)=>rmax(.022,.054-a[0],.052-a[2],p[2]-zB(p[1])+.040,.014-a[3]),v2=(p,a)=>rmax(.022,zB(p[1])+.040-p[2],.052-a[2],(p[2]-zC(p[1]))*.967,.014-a[3]),v3=(p,a)=>rmax(.022,(zC(p[1])+.056-p[2])*.967,pinnaC(p[2],p[1])+.026,.052-a[2],.014-a[3])
  const par=(p,a)=>rmax(.05,a[0]+.034,.036-a[2],.012-a[3]),lun=(p,a)=>rmax(.06,.070-a[1],.060-a[2],.034-a[3]),lato=(p,a)=>p[0]>.3&&a[1]<.02
  const intero=cap.copia()
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<.05,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:51},{m:51}]})
  lin(cap,{sd:v1,zona:(p,a)=>lato(p,a)&&p[2]<.4,...vetroQ({lite,telaio:51})});lin(cap,{sd:v2,zona:(p,a)=>lato(p,a)&&p[2]>-.1&&p[2]<1.5,...vetroQ({lite,telaio:51})});lin(cap,{sd:v3,zona:(p,a)=>lato(p,a)&&p[2]>.9,...vetroQ({lite,telaio:51,frit:lite?0:.018})});sfuma(cap,v3,.0065,.018)
  piedeQ(lin,cap);lin(cap,{sd:par,zona:(p,a)=>p[2]<.1,...vetroQ({lite,frit:lite?0:.036})});sfuma(cap,par,.0065,.036)
  lin(cap,{sd:lun,zona:(p,a)=>p[2]>1.6&&a[1]>-.1,...vetroQ({lite,frit:lite?0:.034})});sfuma(cap,lun,.0065,.034)
  // gaps of the door frames and of the gate
  lin(cap,{sd:(p,a)=>rmax(.03,.012-a[0],.010-a[2],(p[2]-zC(p[1])-.030)*.967),zona:(p,a)=>p[0]>.3&&p[2]<1.5&&a[1]<-.1,...F});lin(cap,{sd:p=>(p[2]-zB(p[1]))*.996,zona:(p,a)=>p[0]>.3&&abs(p[2]-zB(p[1]))<.1&&a[2]>.008,forza:p=>1,...F})
  lin(cap,{sd:(p,a)=>rmax(.03,mix(p[0]-.7125,.030-a[1],soffice(.004,.090,a[3])),.016-a[2]),zona:(p,a)=>p[2]>1.6&&a[1]>-.15&&a[2]>-.1,...F})
  // ditch of the roof
  const xd=z=>S.tetto.tetto.w(z)-.050
  lin(cap,{sd:p=>p[0]-xd(p[2]),zona:(p,a)=>p[1]>1.45&&p[2]>-.25&&p[2]<2.02&&a[2]<-.004&&abs(p[0]-xd(p[2]))<.07,forza:p=>smoothstep(-.24,-.16,p[2])*smoothstep(2.0,1.92,p[2]),livelli:[{d:.0085,h:0,s:0},{d:.0055,h:-.0014},{d:.0048,h:-.0065},{d:-.0048,h:-.0065},{d:-.0055,h:-.0014},{d:-.0085,h:0,s:0}],bande:[{},{},{m:3,buio:.6},{m:40,buio:.55},{m:3,buio:.6},{},{}]})
  // a satin strip under the side windows, up to the tip of the last one
  filetto(mesh,intero,nera,-.0075,(p,a)=>p[0]>.3&&a[1]<.05&&a[0]>.044&&(p[2]<1.30?a[3]<.09:p[1]<1.325),[[-.002,-.0062],[.0030,-.0058],[.0046,-.0030],[.0046,.0030],[.0030,.0058],[-.002,.0062]],50,{passo:lite?.09:.035})
  // camera and rain sensor behind the windscreen
  {const cam=poligono(tondi(doppio([[0,-.485],[.058,-.485],[.112,-.250],[0,-.250]]),.018));lin(cap,{sd:(p,a)=>max(cam(p[0],p[2]),.0475-a[2]),zona:p=>p[1]>1.3&&p[2]<-.2&&p[0]<.2,...taglia(2)})
    if(!lite)for(const x of [-.036,.036]){const h=Q.sopra(x,-.440);if(h)disco(mesh,Q.sopra,x,-.440,[[.0105,-.0042],[.0098,-.0036],[.0060,-.0037],[0,-.0036]],56,{seg:18})}}
  // the fuel flap is on the left only, as is the cover of the tow eye
  tub.raddoppia();const carico=poligono(tondi([[1.520,1.036],[1.520,.900],[1.660,.900],[1.660,1.036]],.032)),gancio=poligono(tondi([[.300,.598],[.300,.548],[.350,.548],[.350,.598]],.010))
  lin(tub,{sd:p=>carico(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.4&&p[2]<1.78&&p[1]>.80,...F})
  if(!lite)for(const d of [davanti,dietro])lin(tub,{sd:p=>gancio(p[0],p[1]-(d===davanti?-.052:.04)),zona:p=>p[0]>.2&&p[0]<.45&&d(p)&&p[1]<.75,...fuga({w:.0022,r:.0016,prof:.006,n:1})})
  const da=mesh.idx.length;tub.in(mesh,{specchio:false});const lam=[da,mesh.idx.length];cap.in(mesh);const L=!lite,Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f()
  if(L){
    stacca(mesh,lam,'lampF',[57],c=>c[2]<-1.6&&c[1]>.70,{lati:1,guscio:1});stacca(mesh,lam,'lampR',[57],c=>c[2]>1.7&&c[1]>.80,{lati:1,guscio:1,dir:1})
    stacca(mesh,lam,'grille',[51,2,67],c=>c[2]<-1.6&&c[1]>.578&&c[1]<.91&&abs(c[0])<.535,{dietro:m=>m===67?68:3,fondo:.012})
    for(const s of [-1,1]){pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.700,.858),[.115,.038,.040]),1);pezzo(mesh,'lampR',()=>scatola(mesh,s,P.dietro(.745,.975),[.085,.050,.032]),1)}
    pezzo(mesh,'under',()=>sottocoppa(mesh,S,.60,-2.12,-1.30))
  }
  // ---- parts: grille bars, badge
  vaniQ(mesh,S,lite);sotto(mesh,S,lite,{x:.548,y:.372})
  const barre=[.6480,.6970,.7950,.8440];Z('grille',()=>{for(const y of barre)due(mesh,P.davanti,tratto([0,y],[largoA(griglia,y)-.0005,y],lite?7:34),lama(.034,.0088,lite),51,-.0085)
  due(mesh,P.davanti,tratto([0,.746],[largoA(griglia,.746)-.0005,.746],lite?14:34),[[-.036,-.007],[-.006,-.0155],[.0015,-.0125],[.0040,-.004],[.0040,.004],[.0015,.0125],[-.006,.0155],[-.036,.007]],51,-.0050);if(!lite)due(mesh,P.davanti,tratto([.078,.7635],[largoA(griglia,.7635)-.002,.7635],30),[[-.004,-.0016],[.0016,-.0014],[.0022,0],[.0016,.0014],[-.004,.0016]],50,-.0062)
  stemmaMohawk(mesh,(x,y)=>alza(P.davanti(x,y),.0005),[0,.746],1.12,-1,lite)})
  for(const y of [.368,.413])due(mesh,P.davanti,tratto([0,y],[largoA(bocca,y),y],lite?6:28),lama(.030,.0070,lite),51,-.016)
  {const h=P.davanti(0,.391);rbox(mesh,[0,.391,h.p[2]+.030],[.062,.044,.012],2,{e:.18,seg:lite?[10,5]:[24,10]})} // radar behind its flat cover
  // lamps: three square projectors one behind the other, the light guide along the upper edge and down the inner end, amber outside
  Z('lampF',()=>{
  for(const s of [-1,1]){
    for(const [x,y,r] of lite?[[.630,.846,.0215],[.722,.856,.0215]]:[[.618,.8445,.0205],[.690,.8525,.0205],[.762,.8605,.0205]]){const h=P.davanti(s*x,y);if(h)modulo(mesh,[s*x,y,h.p[2]+.030],r,{lite,sx:1.18})}
    if(!lite)for(let k=0;k<5;k++){const x=.812+k*.0135,h=P.davanti(s*x,.866);if(h)rbox(mesh,[s*x,.866,h.p[2]+.052+.003*k],[.0011,.024,.018],57,{e:.3,seg:[8,4]})}
  }
  const guida=[...tratto([.898,.9020],[.868,.9075],3),...tratto([.868,.9075],[.700,.8975],lite?6:14).slice(1),...tratto([.700,.8975],[.562,.8745],lite?5:12).slice(1),...tratto([.5530,.8640],[.5545,.8220],4)]
  due(mesh,P.davanti,guida,[[-.014,-.0052],[-.001,-.0050],[.0022,-.0032],[.0030,0],[.0022,.0032],[-.001,.0050],[-.014,.0052]],10,-.0085)
  if(!lite)due(mesh,P.davanti,[...tratto([.868,.8965],[.700,.8868],12),...tratto([.700,.8868],[.572,.8655],10).slice(1)],[[-.030,-.0010],[-.004,-.0016],[-.003,0],[-.004,.0016],[-.030,.0010]],57,-.0070)
  due(mesh,P.davanti,tratto([.834,.8488],[.8985,.8612],6),[[-.012,-.0046],[0,-.0040],[.0016,0],[0,.0040],[-.012,.0046]],13,-.0100)},1)
  // fog lamps in their pockets: three cells of light over slats, a blade in satin along the outer edge
  Z('fog',()=>{
  for(const s of [-1,1])for(let k=0;k<3;k++){const x=.668+k*.050,h=P.davanti(s*x,.522);if(!h)continue;const c=[s*x,.522,h.p[2]+.020];calice(mesh,c,[[.0225,-.020],[.0222,.0005],[.0205,.0030],[.0185,.0008]],51,{seg:lite?12:28,n:4.4});calice(mesh,c,[[.0185,.0008],[.0145,-.0090],[.0110,-.0110]],5,{seg:lite?12:28,n:4.4});calice(mesh,c,[[.0110,-.0110],[.0085,-.0065],[.0045,-.0045],[0,-.0040]],10,{seg:lite?10:20,n:3})}
  for(const y of [.420,.452,.484])due(mesh,P.davanti,tratto([.612,y],[.836,y],lite?4:10),lama(.026,.0050,lite),51,-.016)
  due(mesh,P.davanti,[...tratto([.612,.590],[.800,.590],lite?5:9),...tratto([.818,.580],[.8285,.440],lite?4:7)],[[-.030,-.0040],[-.002,-.0040],[.0010,-.0022],[.0010,.0022],[-.002,.0040],[-.030,.0040]],50,-.0030)},1)
  // tail lamps: a C of light, three brake bars inside, amber, reversing lamp; name on the bar between
  Z('lampR',()=>{
  const CC=[...tratto([.418,1.0310],[.600,1.0450],lite?5:10),...tratto([.600,1.0450],[.868,1.0480],lite?6:14).slice(1),...tratto([.8890,1.0380],[.8890,.9050],lite?4:9),...tratto([.8720,.8950],[.7160,.8950],lite?5:9)]
  const Lp=k=>.692+(.704-.692)*(k-.900)/.140;for(const q of spezza(CC,Lp,lite))due(mesh,P.dietro,q,[[-.018,-.0080],[-.0004,-.0076],[.0008,-.0064],[.0012,0],[.0008,.0064],[-.0004,.0076],[-.018,.0080]],9,-.0075)
  // behind the brake bars a red lens with fine upright ribs, amber above
  const rosso=(x,y)=>P.dietro(x,y),nr=lite?1:26;for(const s of [-1,1])telo(mesh,lite?8:nr*4,1,(u,v)=>{const y=mix(.9085,.9665,v),x=mix(mix(.708,.655,v),.8660,u),h=rosso(s*x,y),k=lite?0:.0011*(1-abs((u*nr%1)*2-1));return h?alza(h,-.0150+k).p:[s*x,y,2.2]},7,{verso:[0,0,1]})
  for(const y of [.9235,.9515])for(const q of spezza(tratto([mix(.700,.660,(y-.9235)/.054),y],[.864,y],lite?5:12),Lp,lite))due(mesh,P.dietro,q,[[-.008,-.0072],[.0002,-.0068],[.0014,-.0052],[.0014,.0052],[.0002,.0068],[-.008,.0072]],8,-.0118)
  for(const q of spezza(tratto([.648,.9815],[.864,.9815],lite?5:12),Lp,lite))due(mesh,P.dietro,q,[[-.010,-.0062],[.0002,-.0058],[.0012,-.0044],[.0012,.0044],[.0002,.0058],[-.010,.0062]],13,-.0118)
  due(mesh,P.dietro,tratto([.440,1.0110],[.585,1.0125],lite?4:9),listello(.0042,.0068,.0018),10,-.0140)
  if(!lite)for(let k=0;k<9;k++){const x=.650+k*.026;due(mesh,P.dietro,tratto([x,1.004],[x,1.032],2),listello(.006,.0012,.0004),55,-.0160)}
  // the lamp is cut in two by the gate: the walls of both halves, a gap between them
  {const y0=.879,y1=1.0615,L=k=>.692+(.704-.692)*(k-.900)/.140;due(mesh,P.dietro,tratto([L(y0),y0],[L(y1),y1],lite?4:12),lite?[[-.020,-.0062],[.0002,-.0062],[-.0030,0],[.0002,.0062],[-.020,.0062]]:[[-.026,-.0064],[-.0010,-.0064],[.0003,-.0056],[.0003,-.0032],[-.0010,-.0022],[-.0120,-.0020],[-.0120,.0020],[-.0010,.0022],[.0003,.0032],[.0003,.0056],[-.0010,.0064],[-.026,.0064]],2,.0002)}},1)
  nome(mesh,'MOHAWK',.0235,P.dietro,0,1.021,50,{passo:1.05,peso:.085,t:.0030});nome(mesh,'TRAILSIDE',.0195,P.dietro,.500,.778,50,{passo:.36,peso:.095,t:.0030});nome(mesh,'AWD',.0195,P.dietro,-.555,.778,50,{passo:.36,peso:.095,t:.0030})
  // plates, lamps over the rear one
  const zf=P.davanti(0,.520),zr=P.dietro(0,.838);Z('plateF',()=>targa(mesh,.516,zf.p[2]-.012,-1));Z('plateR',()=>targa(mesh,.836,zr.p[2]-.012,1))
  due(mesh,P.dietro,tratto([0,.9400],[.268,.9400],lite?8:16),[[-.022,-.0060],[.004,-.0060],[.0072,-.0035],[.0076,.002],[.0050,.0056],[-.022,.0060]],5,.0010)
  for(const s of [-1,1]){const zc=P.dietro(s*.548,.387)?.p[2]??2.3;Z('tip',()=>{scaricoQ(mesh,s*.548,.386,zc-.20,zc-.006,.0285,{lite,sx:1.95,n:3.4});if(L)tube(mesh,[s*.548,.384,zc-.17],[s*.470,.340,zc-.52],.0275,42,{seg:14})},1)}
  sensori(mesh,P.davanti,-1,[[.300,.548],[.745,.690]],lite);sensori(mesh,P.dietro,1,[[.250,.618],[.700,.632]],lite)
  if(!lite)for(const x of [-.250,-.125,0,.125,.250])for(const [su,y0,y1] of [[P.davanti,.250,.300],[P.dietro,.352,.424]])due(mesh,su,tratto([x,y0],[x*1.04,y1],5),[[-.002,-.0070],[.0016,-.0052],[.0016,.0052],[-.002,.0070]],50,.0045,{uno:true})
  // mirrors, wipers, washers
  const mir=Z('mirror',()=>specchioQ(mesh,(z,y)=>P.lato(z,y),{z:-.640,y:1.090,su:.056,lite}),1)
  Z('wiperL',()=>tergi(mesh,Q.sopra,[.06,-1.004],[-.59,-.838],51));Z('wiperR',()=>tergi(mesh,Q.sopra,[.575,-.856],[-.065,-.980],51));if(L)minuzie(mesh,P,[.34,-1.062],[0,.9190])
  for(const z of zM)manigliaQ(mesh,(z,y)=>P.lato(z,y),z,yM(z)+.001,{lite})
  // roof: rails, aerial, blade over the rear window with the high brake lamp under its edge
  Z('rail',()=>mancorrenti(mesh,Q,z=>xd(z)+.004,-.060,1.800,{lite}),1);Z('aerial',()=>pinna(mesh,Q,1.700,{lite}))
  Z('spoiler',()=>spoiler(mesh,Q,{x0:.530,z0:1.905,z1:2.150,giu:.030,lite}))
  // rear wiper, sticker of the inspection
  {const su=(x,y)=>Q.dietro(x,y),a=[];for(let k=0;k<=8;k++){const h=alza(su(mix(.015,-.330,k/8),mix(1.205,1.225,k/8)),.013);if(h)a.push(h)}if(a.length>3){sweep(mesh,a.slice(0,5),[[0,-.0085],[.007,-.006],[.0085,0],[.007,.006],[0,.0085],[-.003,0],[0,-.0085]],51);sweep(mesh,a.slice(2),[[-.0115,-.0014],[-.002,-.0055],[.003,-.004],[.0045,0],[.003,.004],[-.002,.0055],[-.0115,.0014]],40);rbox(mesh,[a[0].p[0],a[0].p[1],a[0].p[2]-.004],[.026,.022,.016],51,{e:.8,seg:[14,8]})}}
  if(!lite)bollini(mesh,Q.sopra,[-.590,-.752])
  const wm=ruotaTrailside(S,lite)
  const parts=finitoQ(mesh,wm,S,lite,P)
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.677,lip:1.62,hatch:2.03,cowl:-1.0,yCowl:1.09,start:-.25,end:1.98}),cofano:[.674,.778,.045,.404],luogo:[1.085,.17,1.10,-.50,1.60,.735],tergi:[[.06,1.115,-1.004,-.59,1.10,-.838],[.575,1.10,-.856,-.065,1.115,-.980],[.015,1.205,2.14,-.335,1.225,2.13]]},rim:[.256,.1175,5],calipers:true,pinze:15}
}
// ================================================================ Ironwood 250 Crew
// Cab and bed are two bodies on one frame: front clip with cab (S, and its canopy), bed (S.letto), 28 mm of air between them.
function ironwoodSpec(){
  const naso=-2.795,coda=1.130,R=.419,axles=[-1.8465,1.8465],Ra=.482,ya=.436,quadro=2.9,B0=1.158,B1=2.962
  const S={naso,coda,axles:[axles[0]],R,Ra,ya,quadro,track:.862,punta:{len:.36,n:3.9},fondo:{len:.046,n:3.6},passo:.030,fitto:.016}
  const T={...S,naso:B0,coda:B1,axles:[axles[1]],punta:{len:.030,n:4},fondo:{len:.150,n:3.8}};S.letto=T
  const W=dolce([[naso,.940],[-2.55,.966],[-2.2,.980],[-1.8465,.984],[-1.4,.976],[-1.0,.968],[-.4,.964],[.4,.965],[1.1,.968],[1.5,.976],[1.8465,.984],[2.4,.978],[B1,.956]])
  S.sotto=dolce([[naso,.395],[-2.6,.374],[-2.42,.376],[-2.3,.42],[-1.35,.470],[0,.470],[coda,.470]]);T.sotto=dolce([[B0,.470],[1.4,.470],[2.2,.492],[2.6,.560],[B1,.640]])
  S.cinta=dolce([[naso,1.176],[-2.6,1.214],[-2.3,1.244],[-1.85,1.272],[-1.5,1.288],[-1.1,1.300],[0,1.310],[.6,1.316],[coda,1.320]])
  S.alto=dolce([[naso,1.212],[-2.6,1.274],[-2.3,1.312],[-1.85,1.347],[-1.5,1.367],[-1.25,1.374],[-.75,1.370],[0,1.360],[coda,1.345]])
  T.cinta=z=>1.408+.0055*(z-B0);T.alto=z=>T.cinta(z)+.003
  S.cresta=2.3;S.spalla={w:z=>mix(.080,.060,smoothstep(-1.65,-1.15,z)),h:z=>mix(.094,.070,smoothstep(-1.65,-1.15,z))};T.cresta=2;T.spalla={w:.032,h:.040}
  // Creases: one under the handles from the lamps to the tailgate, one low on the doors. Square-shouldered blisters stand over the wheels.
  S.riga=T.riga=z=>1.128+.018*z;S.sasso=T.sasso=z=>.700+.010*z
  const X=(Q,letto)=>(z,y)=>{
    const yb=Q.sotto(z),y1=S.riga(z),y2=S.sasso(z),porta=letto?0:soffice(-1.40,-1.24,z)*soffice(1.10,.92,z),viva=soffice(-2.52,-2.10,z)*soffice(2.94,2.72,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.10,letto?.115:.21,viva)*u+(letto?.12:.5)*u*u}
    else{const t=min(1,max(0,(y-y2)/(y1-y2))),g=y1-y;x-=viva*.0085*(1-exp(-g/.05))*exp(-g/.36);x+=.0060*4*t*(1-t)-.004*(1-t)
      if(y<y2){const d=y2-y,q=min(1,d/(y2-yb));x-=porta*.020*(1-exp(-d/.035))*(1-.3*smoothstep(.08,.2,d))+.034*pow(q,2.4)}}
    for(const za of axles)x+=.026*(1-soffice(.040,.175,vano(S,z,y,za,0,3.4)))*(y>ya?soffice(1.30,1.10,y):1)
    if(!letto)x+=.010*soffice(-2.34,-2.42,z)*soffice(.83,.79,y)
    return x}
  S.X=X(S,false);T.X=X(T,true)
  const cresta=[{y:z=>mix(.806,S.sasso(z),soffice(-2.45,-1.5,z))},{y:S.riga}];S.linee=cresta;T.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:27,spalla:8,tetto:42};T.righe={sotto:3,orlo:3,lati:26,spalla:5,tetto:26}
  // The bumper stands seven centimetres before the face; the bonnet ends high and upright.
  S.F={zona:.46,arco:.0,f:viso([[.33,.130],[.40,.080],[.46,.036],[.50,.012],[.56,.002],[.64,0],[.72,.002],[.775,.009],[.798,.020],[.812,.068],[.85,.074],[.95,.080],[1.05,.088],[1.10,.097],[1.13,.106],[1.155,.121],[1.18,.146],[1.205,.187],[1.235,.265],[1.28,.40]])}
  S.B={zona:.08,arco:.0,f:()=>0};T.F={zona:.05,arco:.0,f:()=>0}
  T.B={zona:.18,arco:.0,f:viso([[.60,.030],[.80,.012],[.87,.004],[.95,.009],[1.05,.013],[1.22,.012],[1.29,.003],[1.33,0],[1.375,.004],[1.40,.016],[1.42,.036]])}
  S.gobba=(x,z)=>.022*(1-soffice(.33,.47,x))*soffice(-2.80,-2.30,z)*soffice(-1.27,-1.65,z)
  S.tetto={n:[18,10,50,16],yE:dolce([[-.70,1.836],[-.42,1.873],[-.05,1.889],[.45,1.880],[1.05,1.849]]),colmo:dolce([[-.70,1.876],[-.42,1.918],[-.05,1.939],[.45,1.930],[1.05,1.899]]),
    base:{zf:-1.465,bf:.240,r:.10,w:dolce([[-1.45,.836],[-.8,.864],[.2,.872],[1.1,.866]]),zr:1.082,br:.020,rr:.10},
    tetto:{zf:-.640,bf:.105,r:.08,w:dolce([[-.68,.698],[-.25,.716],[.4,.720],[1.05,.712]]),zr:1.000,br:.018,rr:.09},
    curva:[[.020,.028],[.018,.022],[.012,.014]],orlo:[.10,.045,.045],radice:()=>.004,righe:{vetro:18,orlo:8,tetto:12}}
  return S
}
// Twenty inches, six bolts: six broad spokes with a black slot down each, on a tyre with deep blocks.
function ruotaIronwood(S,lite){
  const w=new Mesh(),rim=.2660,hw=.1375,n=6,nq=PI/n,xf=hw*.72,r1=rim-.0265
  const X=(r,q)=>{const k=smoothstep(.05,rim-.012,r);return mix(xf-.020,xf+.004,pow(k,.9))+.0060*sin(PI*min(1,max(0,(r-.07)/.17)))-.012*smoothstep(.070,.046,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:58,profondo:.0115,taglio:.24,spalla:.90,inclina:.14})
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=8,tra=(a,b,qa,qb,rr=.007)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,rr,3))}
  // the opening between two spokes lies in the middle of the sector border; the spoke is broad at the rim and has a slot in its middle
  const mez=r=>mix(.0365,.0520,smoothstep(.10,rim-.02,r))/r,finestra=tra(.102,r1,r=>mez(r),r=>2*nq-mez(r),.012),fessura=tra(.128,r1-.006,r=>-mix(.0065,.0150,(r-.128)/.11)/r,r=>mix(.0065,.0150,(r-.128)/.11)/r,.0055)
  const gira=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),f2=gira(finestra,2*nq),grande=p=>min(finestra(p[1],p[2]),f2(p[1],p[2])),piccolo=p=>fessura(p[1],p[2])
  const L=lite?2:4,foro=(r,m,pr,via)=>({livelli:[{d:r*2.2,h:0,s:0},{d:r*1.9,h:-.0012,s:.4},...tasca({r,prof:.020,n:lite?1:3}).livelli.slice(0,L).map(l=>({...l,h:l.h-.0012})),{d:-.0030,h:-pr}],bande:[{},{m},{m},...Array(L-1).fill({m}),{m:54,buio:.75},{m:via?-1:54,buio:.6}]})
  razze(w,{n,r0:.034,r1:rim-.0130,X,m:53,lite,nr:15,nq:22,tagli:[{sd:grande,...foro(.0034,54,.040,1)},{sd:piccolo,...foro(.0026,54,.012,0)}]})
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.002,rim-.0140],[-hw*.40,rim-.034],[-hw*.84,rim-.014],[-hw*.90,rim-.004]],54,seg,{verso:dentro,buio:.6})
  tornio(w,[[xf-.0026,rim-.0170],[hw*.82,rim-.0135],[hw*.865,rim-.0112],[hw*.905,rim-.0062],[hw*.932,rim-.0005],[hw*.936,rim+.005],[hw*.920,rim+.0086],[hw*.875,rim+.0088]],k=>k<2?54:53,lite?56:110,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=.175,xd=-.004
  tornio(w,[[xd-.030,rd],[xd-.0195,rd],[xd-.0195,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.0105,rd-.012],[xd-.0105,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.105],[xd-.001,.1035],[xd+.032,.1000],[xd+.036,.096],[xd+.036,0]],k=>k<5?17:30,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  // six nuts, a tall black cap with the I of the make
  for(let k=0;k<6;k++){const q=2*PI*(k+.5)/6,y=.0675*cos(q),z=.0675*sin(q),x0=X(.0675,0);calicione(w,x0,y,z,[[.0165,.0003],[.0155,-.0008],[.0146,-.010],[0,-.010]],54,lite?10:18)
    telo(w,lite?6:12,3,(u,v)=>{const a=2*PI*u,i=round(v*3),rr=[.0112,.0110,.0070,0][i]*(i<2&&!lite?1-.06*(1-abs(cos(3*a))):1);return [x0-.010+[0,.0165,.0205,.0210][i],y+rr*cos(a),z+rr*sin(a)]},5,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
  const xc=X(.036,0);tornio(w,[[xc-.012,.0435],[xc+.010,.0425],[xc+.0145,.0390],[xc+.0160,.0300],[xc+.0165,0]],k=>k<1?53:54,lite?24:44)
  if(!lite){const pr=[[-.0006,-.0030],[.0011,-.0022],[.0011,.0022],[-.0006,.0030]];for(const L of [[[0,-.015],[0,.015]],[[-.0100,-.0165],[.0100,-.0165]],[[-.0100,.0165],[.0100,.0165]]])sweep(w,L.map(([z,y])=>({p:[xc+.0165,y,z],n:[1,0,0]})),pr,53)
    const q=.52,r=rim-.0205;tube(w,[xf-.006,r*cos(q),r*sin(q)],[xf+.019,(r-.012)*cos(q),(r-.012)*sin(q)],.0040,3,{seg:12});tube(w,[xf+.019,(r-.012)*cos(q),(r-.012)*sin(q)],[xf+.028,(r-.0165)*cos(q),(r-.0165)*sin(q)],.0048,3,{seg:12})}
  return w
}
// ---- parts of a pickup with sizes (GARAGE-5's Granite TR uses them too)
// Open bed: ribbed floor and walls in rough black lining, wheel boxes, eyes for ropes. xi half width inside, za..zb inside length, asse: rear axle,
// cinta(z): height of the rail, y: floor, vano: [half width of a wheel box, height, half length].
function cassoneQ(mesh,{lite,xi=.846,za=1.206,zb=2.898,asse=1.8465,cinta,y=.888,vano=[.112,.150,.450]}){
  const L=!lite,H=cinta((za+zb)/2),k0=xi-.846,sez=[[xi+.0015,H-.0150],[xi-.0030,H-.052],[xi-.013,H-.212],[xi-.022,y+.112],[xi-.025,y+.057],[xi-.034,y+.017],[xi-.054,y+.002]]
  if(lite)sez.push([.40,y+.006]);else for(let k=6;k>=0;k--){const c=k*.113;for(const [d,h] of [[.0800,0],[.0700,0],[.0610,.0085],[.0520,.0098],[.0350,.0098]].slice(k===6?1:0))if(c+d<xi-.058)sez.push([c+d,y+h]);if(k)sez.push([c-.0350,y+.0098])}
  const lista=[...sez.sort((a,b)=>b[0]-a[0]||b[1]-a[1])],tutto=[...lista,...[...lista].reverse().map(([x,y])=>[-x,y])]
  telo(mesh,tutto.length-1,lite?3:10,(u,v)=>{const [x,yy]=tutto[round(u*(tutto.length-1))],z=mix(za,zb,v);return [x,yy+(yy>H-.06?cinta(z)-H+.0035:0),z]},26,{verso:p=>[-p[0],y+.362-p[1],0],buio:.85})
  // front wall and the inner side of the tailgate, pressed in upright waves
  const parete=(z,s)=>telo(mesh,lite?6:18,lite?3:9,(u,v)=>{const yy=mix(y-.004,cinta(z)-.011,v),w=min(xi+.002,xi-.024+(yy-y-.057)*.053);return [mix(-w,w,u),yy,z+s*(.0002+(L?.0045*(.5+.5*cos(u*2*PI*9))*smoothstep(0,.12,v)*smoothstep(1,.88,v):0))]},26,{verso:[0,0,s],buio:.85})
  parete(za,1);if(L)pezzo(mesh,'tailgate',()=>parete(zb,-1));else parete(zb,-1)
  for(const s of [-1,1]){rbox(mesh,[s*(xi+.018-vano[0]),y+.097,asse],vano,26,{e:.30,ey:.35,seg:lite?[14,6]:[34,14]});if(L)for(const z of [za+.584,zb-.098]){rbox(mesh,[s*(xi-.012),H-.112,z],[.006,.024,.030],43,{e:.5,seg:[12,6]});sweep(mesh,Array.from({length:17},(_,k)=>{const q=2*PI*k/16;return {p:[s*(xi-.028),H-.124+.019*sin(q),z+.021*cos(q)],n:[s,0,0]}}),tondino(.0042,8),5,{flip:s<0})}}
}
// Tool box of tread plate behind the cab: a tub between the rails, a crowned lid that lies on them, two paddle latches. y: top of the rails.
function cassettaQ(mesh,{lite,z0=1.224,z1=1.700,xi=.846,y=1.4210}){
  const zm=(z0+z1)/2,hz=(z1-z0)/2,w=xi+.026,q=[[-1,0],[-1,.029],[-.994,.036],[-.975,.040],[-.5,.048],[0,.052],[.5,.048],[.975,.040],[.994,.036],[1,.029],[1,0]]
  rbox(mesh,[0,y-.226,zm],[xi-.046,.180,hz-.012],33,{e:.07,ey:.07,seg:lite?[16,8]:[44,20]})
  telo(mesh,lite?10:26,q.length-1,(u,v)=>{const [a,b]=q[round(v*(q.length-1))],e=abs(2*u-1);return [mix(-w,w,u),y+b-(e>.985?.010*(e-.985)/.015:0),zm+a*(hz+.004)]},33,{verso:p=>[0,.4,p[2]-zm]})
  for(const s of [-1,1])telo(mesh,2,lite?6:12,(u,v)=>{const a=mix(-1,1,v);return [s*w,mix(y,y+.042-.014*pow(abs(a),4)-.010,u),zm+a*(hz+.004)]},33,{verso:[s,0,0]})
  for(const s of [-1,1]){rbox(mesh,[s*xi*.662,y-.109,z1-.010],[.056,.030,.010],51,{e:.3,seg:lite?[10,5]:[20,10]});rbox(mesh,[s*xi*.662,y-.111,z1+.002],[.034,.016,.006],5,{e:.4,seg:[14,6]})}
}
// Rear bumper: two halves round the corners (finish m), black middle with the plate, step pads, hitch, exhaust. z: where the corners begin, y: middle of it.
function paraurtiQ(mesh,{lite,Z=(n,f)=>f(),z=2.795,y=.690,xm=.983,x0=.176,dz=.283,m=5,scarico=[.640,.462]}){
  const L=!lite,sg=lite?8:16,n=5.5,Y=y-.690,dZ=z-2.795,piano=q=>[x0+(xm-x0)*pow(sin(q),2/n),z+dz*pow(max(0,cos(q)),2/n)-.010*pow((x0+(xm-x0)*pow(sin(q),2/n))/xm,2)],nor=q=>{const e=.004,a=piano(max(0,q-e)),b=piano(min(PI/2,q+e)),l=hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l]}
  const cr=[[-.062,.590],[-.016,.5865],[-.005,.5935],[0,.606],[.0040,.692],[.0020,.762],[-.0050,.780],[-.0170,.7895]],pad=[[-.0170,.7895],[-.0190,.7930],[-.0230,.7955],[-.0600,.7985],[-.1350,.8010]],arco=(prof,mm,buio)=>{for(const s of [-1,1])telo(mesh,lite?18:44,prof.length-1,(u,v)=>{const q=PI/2*(u<.5?.5*pow(2*u,1.9):1-.5*pow(2-2*u,1.9)),[x,zz]=piano(q),[a,b]=nor(q),[o,yy]=prof[round(v*(prof.length-1))];return [s*(x+a*o),yy+Y,zz+b*o]},mm,{verso:p=>mm===m?[p[0]*.6,(p[1]-y)*3,p[2]-z+.395]:[0,1,0],buio})}
  arco(cr,m);arco(pad,26);rbox(mesh,[0,y,z+.209],[x0+.0015,.1035,.046],26,{e:.14,ey:.14,seg:lite?[14,6]:[34,16]})
  if(L)for(const s of [-1,1])for(const x of [.30,.48,.66,.82])rbox(mesh,[s*x,y+.1110,z+.211-.02*(x>.8)],[.060,.0022,.030],40,{e:.35,seg:[16,6]})
  Z('plateR',()=>targa(mesh,y+.010,z+.2635,1));for(const s of [-1,1])rbox(mesh,[s*.105,y+.0840,z+.257],[.020,.0070,.012],10,{e:.5,seg:[10,5]})
  Z('hitch',()=>{tube(mesh,[-.52,y-.185,z+.045],[.52,y-.185,z+.045],.034,43,{seg:sg});rbox(mesh,[0,y-.183,z+.165],[.037,.037,.125],43,{e:.16,seg:lite?[10,5]:[20,8]});rbox(mesh,[0,y-.183,z+.2902],[.026,.026,.0012],19,{e:.12,seg:[8,4]})
    if(L)for(const s of [-1,1])sweep(mesh,Array.from({length:15},(_,k)=>{const q=PI*k/14;return {p:[s*(.075+.030*sin(q)),y-.193+.024*cos(q),z+.190],n:[0,0,1]}}),tondino(.0055,8),42,{flip:s<0})})
  if(scarico){const [x,ys]=scarico;Z('tipR',()=>{scaricoQ(mesh,x,ys,z-.195,z+.095,.0440,{lite,sx:1,n:2});tube(mesh,[x,ys,z-.155],[x-.050,ys+.038,z-.595],.0400,42,{seg:sg})})
    tube(mesh,[x-.050,ys+.038,z-.595],[.300,ys-.032,z-1.595],.034,42,{seg:sg});tube(mesh,[.300,ys-.032,z-1.595],[.300,ys-.032,-1.10],.034,42,{seg:sg});rbox(mesh,[.300,ys-.037,.35],[.130,.075,.42],42,{e:.6,ey:.8,seg:lite?[12,6]:[26,12]})}
}
// Steps along the cab with a bright edge and rubber treads, brackets to the frame.
function pedaneQ(mesh,{lite,Z=(n,f)=>f(),z0=-1.135,z1=1.015,x=.925,y=.428}){
  const L=!lite,sg=lite?8:16,zm=(z0+z1)/2,h=(z1-z0)/2
  Z('step',()=>{for(const s of [-1,1]){rbox(mesh,[s*x,y,zm],[.080,.0200,h],26,{e:.10,ey:.45,seg:lite?[14,6]:[36,12]});rbox(mesh,[s*(x+.0805),y+.001,zm],[.0040,.0120,h-.025],50,{e:.3,seg:lite?[8,4]:[16,8]});if(L)for(const k of [-1,1])rbox(mesh,[s*(x+.005),y+.0195,zm+k*h*.465],[.056,.0035,h*.307],40,{e:.16,seg:[24,6]});for(const k of [-.78,0,.80])tube(mesh,[s*(x-.045),y-.004,zm+k*h],[s*.560,y+.072,zm+k*h],.0200,43,{seg:sg})}},1)
}
// Rubber flaps behind the wheels.
function flapQ(mesh,{lite,Z=(n,f)=>f(),x=.862,zA=-1.8465,zP=1.8465,y=.385}){
  Z('flapF',()=>{for(const s of [-1,1])rbox(mesh,[s*x,y,zA+.512],[.142,.140,.0035],40,{e:.16,ey:.2,seg:lite?[8,4]:[20,10]})},1);Z('flapR',()=>{for(const s of [-1,1])rbox(mesh,[s*x,y+.015,zP+.518],[.150,.170,.0035],40,{e:.16,ey:.2,seg:lite?[8,4]:[20,10]})},1)
}
// Frame rails with cross members, live rear axle on leaf springs, arms and coil struts in front, propeller shafts, spare wheel under the bed.
// zA, zP: axles; z0..z1: length of the rails; x, y: middle of a rail; alza: lift of an off-road truck; ruotino: false leaves the spare wheel out.
function telaioQ(mesh,{lite,Z=(n,f)=>f(),zA=-1.8465,zP=1.8465,R=.419,z0=-2.43,z1=2.93,x=.430,y=.490,alza:su=0,ruotino=true}){
  const sg=lite?8:16,L=!lite;y+=su
  for(const s of [-1,1]){
    rbox(mesh,[s*x,y,(z0+z1)/2],[.038,.070,(z1-z0)/2],43,{e:.12,seg:lite?[10,5]:[16,8]})
    if(L)for(const [k,dy] of [[0,.021],[1,.007],[2,-.007],[3,-.021]])telo(mesh,16,3,(u,v)=>{const w=mix(-1,1,u)*(1-.16*k),q=v*4;return [s*.560+[-.032,.032,.032,-.032][round(v*3)],R+.075+dy+.085*w*w-.03+[.0055,.0055,-.0055,-.0055][round(v*3)],zP+.62*w]},34,{verso:p=>[p[0]-s*.560,p[1]-(R+.075+dy-.03+.085*pow((p[2]-zP)/.62,2)),0]})
    else rbox(mesh,[s*.560,R+.04,zP],[.034,.020,.62],34,{e:.3,ey:.6,seg:[10,4]})
    tube(mesh,[s*.50,R+.02,zP+.10],[s*.44,R+.32,zP+.20],[.030,.026],43,{seg:sg})
    tube(mesh,[s*.25,R-.090,zA+.02],[s*.74,R-.090,zA],[.030,.024],43,{seg:sg});tube(mesh,[s*.25,R-.090,zA+.28],[s*.74,R-.090,zA+.03],[.028,.022],43,{seg:sg});tube(mesh,[s*.32,R+.215,zA+.05],[s*.72,R+.205,zA+.01],[.022,.018],43,{seg:sg})
    tube(mesh,[s*.60,R-.075,zA+.01],[s*.52,R+.36,zA+.03],[.024,.030],30,{seg:sg});tube(mesh,[s*.17,R,zA],[s*.76,R,zA],.021,43,{seg:sg});tube(mesh,[s*.24,R-.03,zA-.16],[s*.76,R-.03,zA-.14],.014,30,{seg:sg})
    if(L){const p=[];for(let k=0;k<=60;k++){const a=2*PI*k/10,t=k/60;p.push({p:[s*mix(.592,.532,t)+.058*cos(a),mix(R+.02,R+.33,t),zA+.015+.058*sin(a)],n:[cos(a),0,sin(a)]})}sweep(mesh,p,tondino(.0088,5),43,{})}}
  for(const z of [z0+.10,-.55,.62,zP-.75,z1-.09])tube(mesh,[-x,y,z],[x,y,z],.036,43,{seg:sg})
  tube(mesh,[-.72,R,zP],[.72,R,zP],.044,34,{seg:sg});rbox(mesh,[0,R+.005,zP+.01],[.165,.130,.150],34,{e:.75,ey:.8,seg:lite?[14,7]:[30,16]});rbox(mesh,[.10,R-.015,zA+.01],[.14,.105,.13],34,{e:.75,ey:.8,seg:lite?[12,6]:[24,12]})
  tube(mesh,[0,R+.01,zP-.14],[0,.480+su,.40],.038,43,{seg:sg});tube(mesh,[.10,R,zA+.13],[.09,.470+su,-.52],.028,43,{seg:sg});rbox(mesh,[0,.500+su,-.10],[.19,.115,.46],34,{e:.55,ey:.7,seg:lite?[12,6]:[26,12]});rbox(mesh,[0,.415+su,zA+.05],[.21,.085,.24],34,{e:.5,ey:.7,seg:lite?[12,6]:[24,12]})
  rbox(mesh,[-.30,.470+su,.95],[.16,.095,.44],43,{e:.35,ey:.45,seg:lite?[12,6]:[26,12]})
  if(ruotino){const z=2.420;telo(mesh,lite?20:44,lite?8:16,(u,v)=>{const a=2*PI*u,b=2*PI*v;return [cos(a)*(.300+.100*cos(b)),.500+su+.095*sin(b),z+sin(a)*(.300+.100*cos(b))]},6,{chiusa:true,verso:p=>{const r=hypot(p[0],p[2]-z);return [p[0]/r*(r-.3),p[1]-.5-su,(p[2]-z)/r*(r-.3)]}});telo(mesh,lite?16:30,2,(u,v)=>{const a=2*PI*u,r=mix(.225,0,v);return [cos(a)*r,.470+su,z+sin(a)*r]},43,{chiusa:true,verso:[0,-1,0]})}
}
// Everything that is not sheet: grille, lamps, bumper, names.
function crewPezzi(mesh,{S,T,P,Q,R,lite,Z,griglia,bocca,xi,za,zb,larga,zM,yM,xd}){
  const L=!lite,sg=lite?8:16,ZP=T.axles[0],ZA=S.axles[0],muso=(x,y)=>P.davanti(x,y),culo=(x,y)=>R.dietro(x,y)
  // ---- grille: a broad bar with the name, a bright one under it, slats, four uprights
  Z('grille',()=>{
    for(const y of [.874,.958,1.074])due(mesh,muso,tratto([0,y],[largoA(griglia,y)-.0005,y],lite?7:28),lama(.034,.0066,lite),51,-.0150)
    if(L)for(const x of [.215,.430])due(mesh,muso,tratto([x,.850],[x*1.012,1.118],10),[[-.030,-.0060],[-.002,-.0055],[.0010,0],[-.002,.0055],[-.030,.0060]],51,-.0120)
    due(mesh,muso,tratto([0,1.016],[largoA(griglia,1.016)-.0005,1.016],lite?9:34),[[-.040,-.018],[-.006,-.0335],[.0030,-.0300],[.0062,-.0180],[.0062,.0180],[.0030,.0300],[-.006,.0335],[-.040,.018]],51,-.0060)
    due(mesh,muso,tratto([0,.915],[largoA(griglia,.915)-.0005,.915],lite?9:34),[[-.040,-.006],[-.006,-.0140],[.0020,-.0110],[.0042,-.0040],[.0042,.0040],[.0020,.0110],[-.006,.0140],[-.040,.006]],50,-.0070)
    scritta(mesh,'IRONWOOD',.0385,(u,v)=>alza(muso(-u,1.016+v),.0004),50,{passo:.82,peso:.10,t:.0036})})
  // ---- lamps: two upright blades of light like trunks beside the grille, four square projectors, amber round the corner
  Z('lampF',()=>{
    for(const s of [-1,1])for(const [x,y] of [[.792,1.054],[.880,1.050],[.792,.950],[.880,.948]]){const h=muso(s*x,y);if(h)modulo(mesh,[s*x,y,h.p[2]+.042],.0300,{lite,sx:1.12})}
    for(const x of [.7025,.7300])due(mesh,muso,tratto([x+(x>.71?.002:0),.8900],[x,1.1040],lite?5:12),[[-.018,-.0072],[-.001,-.0070],[.0022,-.0045],[.0030,0],[.0022,.0045],[-.001,.0070],[-.018,.0072]],10,-.0100)
    due(mesh,muso,tratto([.9430,.9080],[.9470,1.0900],lite?5:10),[[-.014,-.0080],[0,-.0072],[.0018,0],[0,.0072],[-.014,.0080]],13,-.0120)},1)
  // ---- bumper: slats in its mouth, round fog lamps, hooks under it, plate
  for(const y of [.570,.603])due(mesh,muso,tratto([0,y],[largoA(bocca,y),y],lite?6:26),lama(.030,.0065,lite),51,-.0160)
  Z('fog',()=>{for(const s of [-1,1]){const h=muso(s*.752,.653);if(h)faretto(mesh,h,s,.0285,.026,{lite,n:2})}},1)
  Z('towhook',()=>{for(const s of [-1,1]){const h=muso(s*.433,.442);if(!h)continue;const z=h.p[2],p=[[.413,.06],[.413,.004],[.424,-.020],[.442,-.028],[.460,-.020],[.471,.004],[.471,.06]].map(([y,d])=>({p:[s*.433,y,z+d],n:[s,0,0]}));sweep(mesh,p,tondino(.0115,lite?6:12),29,{flip:s<0})}},1)
  {const h=muso(0,.722);Z('plateF',()=>targa(mesh,.722,h.p[2]-.012,-1))}
  // ---- roof: five amber marker lamps, aerial, brake lamp with two work lamps over the rear window
  for(const x of [-.505,-.170,0,.170,.505]){const h=Q.sopra(x,-.548);if(!h)continue;const [px,py,pz]=h.p;rbox(mesh,[px,py+.003,pz],[.044,.0065,.028],51,{e:.55,seg:lite?[10,4]:[18,8]});rbox(mesh,[px,py+.011,pz-.002],[.034,.0105,.020],13,{e:.6,ey:.7,seg:lite?[8,4]:[14,8]})}
  Z('aerial',()=>pinna(mesh,Q,.800,{lite}))
  {const y=1.846,d=(a,b,h,m,o)=>due(mesh,Q.dietro,tratto([a,y],[b,y],lite?4:9),[[-.012,-h],[.001,-h+.0012],[.0022,-h+.003],[.0022,h-.003],[.001,h-.0012],[-.012,h]],m,o);d(0,.225,.0215,2,.0020);d(0,.092,.0140,8,.0042);d(.108,.208,.0140,10,.0042)}
  if(L)due(mesh,Q.dietro,tratto([.236,1.425],[.232,1.752],8),[[-.002,-.0090],[.0016,-.0072],[.0016,.0072],[-.002,.0090]],51,-.0040)
  // ---- tail lamps: the two trunks again in red, a ribbed lens with three brake bars beside them, reversing lamp below
  Z('lampR',()=>{
    for(const x of [.8310,.8620])due(mesh,culo,tratto([x,1.0340],[x,1.3200],lite?6:14),[[-.018,-.0095],[-.0004,-.0090],[.0010,-.0070],[.0015,0],[.0010,.0070],[-.0004,.0090],[-.018,.0095]],9,-.0080)
    // (round the corner: rays from an upright line inside it, q 0 straight back, PI/2 straight out)
    const xc=.905,zc=2.868,ang=(y,q)=>{const a=sin(q),b=cos(q);let lo=0,hi=.16;for(let i=0;i<22;i++){const t=(lo+hi)/2,x=xc+a*t,z=zc+b*t,h=q<PI/4?R.dietro(x,y):R.lato(z,y),fuori=!h||(q<PI/4?z>h.p[2]:x>h.p[0]);if(fuori)hi=t;else lo=t}return lo},giro=(s,y,q,o)=>{const t=ang(y,q)-o;return [s*(xc+sin(q)*t),y,zc+cos(q)*t]}
    const nr=lite?1:26,q0=-.42,q1=1.50,Y=lite?4:nr*2,nu=lite?9:13
    for(const s of [-1,1])telo(mesh,nu,Y,(u,v)=>{const q=mix(q0,q1,u),y=mix(1.0380,1.3180,v),k=lite?0:.0012*(1-abs((v*nr%1)*2-1));return giro(s,y,q,.0105-k)},7,{verso:p=>[p[0]-s*xc,0,p[2]-zc]})
    for(const s of [-1,1])for(const y of [1.086,1.178,1.270]){const pr=[[.020,-.0150],[.0086,-.0145],[.0074,-.0120],[.0074,.0120],[.0086,.0145],[.020,.0150]];telo(mesh,nu,pr.length-1,(u,v)=>{const [o,d]=pr[round(v*(pr.length-1))];return giro(s,y+d,mix(q0+.03,q1-.03,u),o)},8,{verso:p=>[(p[0]-s*xc)*.4,(p[1]-y)*1.6,(p[2]-zc)*.4]})}
    due(mesh,culo,tratto([.8240,1.0080],[.9340,1.0080],lite?4:9),[[-.012,-.0110],[.0004,-.0105],[.0016,-.0080],[.0016,.0080],[.0004,.0105],[-.012,.0110]],10,-.0100)},1)
  // ---- tailgate: name across it, handle with the camera, inner side
  Z('tailgate',()=>{
    nome(mesh,'IRONWOOD',.098,culo,0,1.080,51,{passo:.70,peso:.086,t:.0030});nome(mesh,'250',.054,culo,.650,.925,50,{passo:.36,peso:.135,t:.0036});nome(mesh,'CREW 4X4',.0360,culo,-.590,.922,50,{passo:.34,peso:.150,t:.0034})
    const h=culo(0,1.284);rbox(mesh,[0,1.290,h.p[2]-.006],[.108,.0135,.0105],51,{e:.35,seg:lite?[10,5]:[24,10]});if(L){calice(mesh,[0,1.262,h.p[2]-.016],[[.0105,-.004],[.0105,.004],[.0085,.0062],[.0060,.0050]],3,{dir:1,seg:20});calice(mesh,[0,1.262,h.p[2]-.016],[[.0060,.0050],[.0035,.0066],[0,.0072]],56,{dir:1,seg:16})}})
  // ---- bed, box, bumper, steps, frame
  cassoneQ(mesh,{lite,xi,za,zb,asse:ZP,cinta:T.cinta});Z('bedbox',()=>cassettaQ(mesh,{lite,z0:za+.018,z1:za+.494,xi}))
  paraurtiQ(mesh,{lite,Z,z:2.795,y:.690});pedaneQ(mesh,{lite,Z,z0:-1.255,z1:1.015});flapQ(mesh,{lite,Z,x:S.track,zA:ZA,zP:ZP})
  telaioQ(mesh,{lite,Z,zA:ZA,zP:ZP,R:S.R,z0:-2.43,z1:2.93})
  // ---- handles, names on the wings, wipers, stickers
  for(const z of zM)manigliaQ(mesh,(z,y)=>P.lato(z,y),z,yM(z)+.001,{lite,l:.118,h:.0160,fuori:.0275,m:5})
  if(L)for(const s of [-1,1])scritta(mesh,'250',.054,fianco(P,s,-1.470,1.090),50,{passo:.36,peso:.105,t:.0034})
  Z('wiperL',()=>tergi(mesh,Q.sopra,[.06,-1.426],[-.66,-1.262],51));Z('wiperR',()=>tergi(mesh,Q.sopra,[.62,-1.272],[-.08,-1.408],51));if(!lite)minuzie(mesh,P,[.36,-1.514],[])
  if(L)bollini(mesh,Q.sopra,[-.655,-1.205])
}
// Letters on the flank, read from outside: z of their middle, height of their middle.
const fianco=(P,s,zc,yc,o=.0004)=>(u,v)=>{const h=P.lato(zc-s*u,yc+v);return h&&alza(s>0?h:{p:[-h.p[0],h.p[1],h.p[2]],n:[-h.n[0],h.n[1],h.n[2]]},o)}
export function crew({lite=false}={}){
  const S=ironwoodSpec(),T=S.letto,{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3,F=fugaQ(lite,{w:.0040}),TT=o=>tasca({n:n3,...o})
  const dens=lite?.6:1,bt=scocca(T,dens),bed=new Foglio();bed.stendi(bt.G,{sim:{i0:1,i1:1,j0:1,j1:1},verso:-1,m:(i,j)=>bt.tag[j+1]==='sotto'?3:0})
  const P=sonde(tub),R=sonde(bed),muso=p=>p[2]<-2.30,tutti={...S,cella:.076,axles:[S.axles[0],T.axles[0]],sotto:z=>z<1.144?S.sotto(z):T.sotto(z)}
  archiQ(tub,S,fine,{r:.0070,dentro:.055,m:0});archiQ(bed,T,fine,{r:.0070,dentro:.055,m:0})
  // ---- nose: chrome bumper with a black valance under it, a tall frame round honeycomb, lamps to its sides
  lin(tub,{sd:p=>p[1]-.502,zona:p=>muso(p)&&p[1]<.62&&p[1]>S.sotto(p[2])-.012,livelli:lite?[{d:0,h:0,s:0}]:[{d:.0035,h:0,s:0},{d:.0012,h:-.0012},{d:.0006,h:-.007},{d:-.0006,h:-.007},{d:-.0012,h:-.0012},{d:-.0045,h:0,s:0}],bande:lite?[{},{m:18}]:[{},{},{m:3,buio:.5},{m:3,buio:.3},{m:3,buio:.5},{m:18},{m:18}]})
  lin(tub,{sd:p=>rmax(.010,.5005-p[1],p[1]-.7985),zona:p=>muso(p)&&p[1]>.44&&p[1]<.90,livelli:lite?[{d:0,h:0,s:0}]:[{d:.0060,h:0,s:0},{d:.0020,h:-.0010},{d:.0012,h:-.0120},{d:-.0012,h:-.0120},{d:-.0020,h:-.0010},{d:-.0060,h:0,s:0}],bande:lite?[{},{m:5}]:[{},{},{m:3,buio:.4},{m:3,buio:.25},{m:3,buio:.4},{m:5},{m:5}]})
  const griglia=poligono(tondi(doppio([[0,.844],[.588,.844],[.640,.884],[.652,1.040],[.624,1.106],[.566,1.122],[0,1.122]]),.018)),faro=poligono(tondi([[.686,.874],[.900,.880],[.966,.904],[1.02,.940],[1.02,1.082],[.955,1.114],[.704,1.120],[.677,1.098]],.016))
  lin(tub,{sd:p=>griglia(p[0],p[1]),zona:muso,asse:A,livelli:lite?[{d:.022,h:0,s:0},{d:.021,h:.004},{d:.003,h:.0055,s:0},{d:0,h:0},{d:-.0005,h:-.050}]:[{d:.0265,h:0,s:0},{d:.0238,h:-.0012},{d:.0232,h:-.0050},{d:.0222,h:-.0050},{d:.0217,h:.0010},{d:.0190,h:.0056,s:-.35},{d:.0060,h:.0068,s:0},{d:.0016,h:.0040,s:1.1},{d:0,h:-.0012},{d:-.0006,h:-.056}],
    bande:lite?[{},{m:50},{m:50},{m:50},{m:2,buio:.5},{m:67,buio:.7}]:[{},{},{m:3,buio:.4},{m:3,buio:.3},{m:50,buio:.6},{m:50},{m:50},{m:50},{m:50},{m:2,buio:.45},{m:67,buio:.75}]})
  lin(tub,{sd:p=>rmax(.014,faro(p[0],p[1]),p[2]+2.470),zona:p=>p[2]<-2.30&&p[1]>.82,...lite?TT({r:.0035,prof:.060,muro:57,m:57,sfondo:.7}):lenteQ({prof:.072})})
  const bocca=poligono(tondi(doppio([[0,.540],[.402,.540],[.436,.574],[.424,.634],[0,.634]]),.014)),nebbia=poligono(tondi([[.668,.602],[.832,.610],[.846,.640],[.834,.702],[.690,.698],[.664,.672]],.016)),gancio=poligono(tondi([[.386,.404],[.480,.404],[.480,.478],[.386,.478]],.014))
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:muso,asse:A,...TT({r:.010,prof:.070,muro:5,m:68,buio:.4,sfondo:.6})});lin(tub,{sd:p=>nebbia(p[0],p[1]),zona:muso,asse:A,...TT({r:.008,prof:.046,muro:51,m:51,buio:.6,sfondo:.6})})
  if(!lite)lin(tub,{sd:p=>gancio(p[0],p[1]),zona:p=>muso(p)&&p[1]<.52,asse:A,...TT({r:.006,prof:.060,muro:3,m:3,buio:.4,sfondo:.5})})
  // ---- the gap to the bed: body colour only on the corners
  lin(tub,{sd:p=>p[0]-S.X(1.02,p[1])+.017,zona:p=>p[2]>1.084,livelli:[{d:.0004,h:0,s:0},{d:-.0004,h:0,s:0}],bande:[{},{m:43,buio:.5},{m:43,buio:.35}]})
  lin(bed,{sd:p=>p[0]-T.X(1.24,p[1])+.017,zona:p=>p[2]<1.188,livelli:[{d:.0004,h:0,s:0},{d:-.0004,h:0,s:0}],bande:[{},{m:43,buio:.5},{m:43,buio:.35}]})
  // ---- bonnet, doors
  const xs=liscia([[-2.8,.760],[-2.6,.790],[-2.3,.815],[-1.9,.828],[-1.3,.832],[-.9,.824]]),pz=x=>-1.518+.2105*(x/.84)**2
  lin(tub,{sd:p=>rmax(.10,1.166-.010*smoothstep(.2,.75,p[0])-p[1],p[0]-xs(p[2])),zona:p=>p[2]<pz(p[0])&&p[1]>1.02,...F});calataQ(lin,tub,pz,.832,-1.222)
  const porte=poligono(tondi([[-1.316,1.7],[-1.308,1.10],[-1.296,.72],[-1.262,.512],[.962,.512],[.988,.566],[.992,1.30],[.992,1.7]],.045))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>(p[2]<-1.1&&p[1]>1.26?.832:.6)&&p[1]>.48&&p[2]>-1.5&&p[2]<1.08,...F})
  lin(tub,{sd:p=>p[2]+.115,zona:p=>p[0]>.6&&p[1]>.506&&abs(p[2]+.115)<.1,forza:p=>smoothstep(.508,.516,p[1]),...F})
  // ---- bed: gaps of the tailgate, lamps on its corners, black caps on the rails, then the opening
  const sponda=p=>rmax(.030,p[0]-.782,.846-p[1]);lin(bed,{sd:sponda,zona:p=>p[2]>2.80&&p[1]>.70,...F})
  const fan=poligono(tondi([[.806,.984],[1.10,.984],[1.10,1.342],[.806,1.342]],.014)),lampo=p=>rmax(.014,fan(p[0],p[1]),2.812-p[2])
  lin(bed,{sd:lampo,zona:p=>p[2]>2.70&&p[1]>.90,...lite?TT({r:.0035,prof:.022,muro:57,m:57,sfondo:.8}):lenteQ({prof:.034})})
  const larga=liscia(Array.from({length:14},(_,i)=>{const z=1.24+i*.12;let w=.9;for(const r of [1])w=T.X(z,1.36)-.030;return [z,w]}));
  lin(bed,{sd:p=>rmax(.03,p[0]-larga(p[2])+.014,1.172-p[2],p[2]-2.944),zona:p=>p[1]>1.392,livelli:lite?[{d:.0004,h:0,s:0},{d:0,h:.003},{d:-.004,h:.004,s:0}]:[{d:.0020,h:0,s:0},{d:.0006,h:-.0020},{d:-.0002,h:-.0018},{d:-.0006,h:.0020},{d:-.0050,h:.0050,s:0}],bande:lite?[{},{m:26},{m:26},{m:26}]:[{},{},{m:3,buio:.4},{m:26,buio:.6},{m:26},{m:26}]})
  const maniT=poligono(tondi(doppio([[0,1.248],[.128,1.248],[.140,1.262],[.140,1.306],[.128,1.318],[0,1.318]]),.010));lin(bed,{sd:p=>maniT(p[0],p[1]),zona:p=>p[2]>2.8&&p[1]>1.1&&p[1]<1.36,asse:B,...TT({r:.004,prof:.024,muro:2,m:2,buio:.6,sfondo:.75})})
  const xi=.846,za=1.206,zb=2.898;lin(bed,{sd:p=>rmax(.035,p[0]-xi,za-p[2],p[2]-zb),zona:p=>p[1]>1.38,livelli:[{d:.0030,h:.0040,s:0},{d:.0008,h:.0030},{d:0,h:-.0010},{d:-.0008,h:-.030}],bande:[{m:26},{m:26},{m:26},{m:26},{m:-1}]})
  // ---- handles: a bowl in each door
  const zM=[-.242,.858],yM=z=>S.riga(z)+.026
  if(!lite)for(const z of zM)lin(tub,{sd:conca(z-.002,yM(z)-.003,.108,.0315),zona:p=>p[0]>.6&&abs(p[2]-z)<.19,livelli:[{d:.0025,h:0,s:0},{d:-.0015,h:-.0016,s:.85},{d:-.0110,h:-.0110,s:.75},{d:-.0240,h:-.0175,s:.25}],bande:[{},{},{buio:.85},{buio:.7},{buio:.6}]})
  // ---- glass
  const zB=y=>-.115+.030*(y-1.32),calcio=z=>.085*soffice(.24,.80,z),pinnaC=poligono(tondi([[-1.95,1.05],[.850,1.05],[.932,1.34],[.918,1.80],[.850,2.05],[-1.95,2.05]],.045))
  const nera=(p,a)=>rmax(.02,pinnaC(p[2],p[1]),.032-a[0],.028-a[2],.0025+calcio(p[2])-a[3]),v1=(p,a)=>rmax(.026,.060-a[0],.058-a[2],p[2]-zB(p[1])+.046,.016-a[3]),v2=(p,a)=>rmax(.026,zB(p[1])+.046-p[2],.058-a[2],p[2]-.722,.016+calcio(p[2])-a[3]),v3=(p,a)=>rmax(.022,.754-p[2],pinnaC(p[2],p[1])+.030,.058-a[2],.016+calcio(p[2])-a[3])
  const par=(p,a)=>rmax(.06,a[0]+.038,.042-a[2],.014-a[3]),lun=(p,a)=>rmax(.06,.135-a[1],.118-a[2],.066-a[3]),lato=(p,a)=>p[0]>.3&&a[1]<-.02,intero=cap.copia()
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<-.01,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:51},{m:51}]})
  for(const [v,z0,z1] of [[v1,-9,.25],[v2,-.45,.95],[v3,.60,1.1]])lin(cap,{sd:v,zona:(p,a)=>lato(p,a)&&p[2]>z0&&p[2]<z1,...vetroQ({lite,telaio:51})})
  piedeQ(lin,cap);lin(cap,{sd:par,zona:(p,a)=>p[2]<-.2,...vetroQ({lite,frit:lite?0:.038})});sfuma(cap,par,.0065,.038)
  lin(cap,{sd:lun,zona:(p,a)=>p[2]>.85&&a[1]>-.05,...vetroQ({lite,telaio:51,frit:lite?0:.030})});sfuma(cap,lun,.0065,.030)
  lin(cap,{sd:(p,a)=>rmax(.03,.012-a[0],.010-a[2],p[2]-.985),zona:(p,a)=>p[0]>.3&&p[2]<1.05&&a[1]<.02,...F});lin(cap,{sd:p=>p[2]-zB(p[1]),zona:(p,a)=>p[0]>.3&&abs(p[2]-zB(p[1]))<.1&&a[2]>.008,forza:()=>1,...F})
  const xd=z=>S.tetto.tetto.w(z)-.060
  lin(cap,{sd:p=>p[0]-xd(p[2]),zona:(p,a)=>p[1]>1.7&&p[2]>-.58&&p[2]<1.0&&a[2]<-.004&&abs(p[0]-xd(p[2]))<.07,forza:p=>smoothstep(-.58,-.50,p[2])*smoothstep(.985,.90,p[2]),livelli:[{d:.0085,h:0,s:0},{d:.0055,h:-.0014},{d:.0048,h:-.0065},{d:-.0048,h:-.0065},{d:-.0055,h:-.0014},{d:-.0085,h:0,s:0}],bande:[{},{},{m:3,buio:.6},{m:40,buio:.55},{m:3,buio:.6},{},{}]})
  filetto(mesh,intero,nera,-.0075,(p,a)=>p[0]>.3&&a[1]<-.01&&a[0]>.046&&a[3]<.052+calcio(p[2])&&p[2]<.898,[[-.002,-.0070],[.0034,-.0064],[.0052,-.0034],[.0052,.0034],[.0034,.0064],[-.002,.0070]],5,{passo:lite?.09:.035})
  // fuel flap on the left, tow cover none; then everything goes into one mesh
  bed.raddoppia();const carico=poligono(tondi([[1.236,1.155],[1.236,.990],[1.400,.990],[1.400,1.155]],.030));lin(bed,{sd:p=>carico(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.18&&p[2]<1.46&&p[1]>.94&&p[1]<1.2,...F})
  const L=!lite,Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f(),i0=mesh.idx.length;tub.in(mesh);const i1=mesh.idx.length;cap.in(mesh);const i2=mesh.idx.length;bed.in(mesh,{specchio:false});const i3=mesh.idx.length
  if(L){
    stacca(mesh,[i0,i1],'lampF',[57],c=>c[2]<-2.2&&c[1]>.82,{lati:1,guscio:1});stacca(mesh,[i2,i3],'lampR',[57],c=>c[2]>2.6&&c[1]>.9,{lati:1,guscio:1,dir:1})
    stacca(mesh,[i0,i1],'grille',[50,2,67],c=>c[2]<-2.2&&c[1]>.81&&c[1]<1.16&&abs(c[0])<.69,{dietro:m=>m===67?68:3,fondo:.012})
    for(const s of [-1,1]){pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.815,.998),[.095,.082,.045]),1);pezzo(mesh,'lampR',()=>scatola(mesh,s,R.dietro(.868,1.163),[.046,.130,.030],.040),1)}
    // the tailgate is a piece of its own, skin and handle; its inner side follows below
    const st=mesh.segni??=[];for(let k=i2;k<i3;k+=3){const c=[0,1,2].map(q=>(mesh.pos[3*mesh.idx[k]+q]+mesh.pos[3*mesh.idx[k+1]+q]+mesh.pos[3*mesh.idx[k+2]+q])/3);if(!st[k/3]&&c[2]>2.86&&abs(c[0])<.7815&&c[1]>.847)st[k/3]='tailgate'}
    pezzo(mesh,'under',()=>sottocoppa(mesh,S,.62,-2.62,-1.86))
  }
  vaniQ(mesh,S,lite);vaniQ(mesh,T,lite,{xi:.655})
  crewPezzi(mesh,{S,T,P,Q,R,lite,Z,griglia,bocca,xi,za,zb,larga,zM,yM,xd})
  const mir=Z('mirror',()=>specchioQ(mesh,(z,y)=>P.lato(z,y),{z:-1.040,y:1.432,w:.112,h:.122,d:.104,out:.066,su:.136,forte:1.55,lite}),1),wm=ruotaIronwood(S,lite)
  const prob={davanti:P.davanti,dietro:R.dietro},parts=finitoQ(mesh,wm,tutti,lite,prob)
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,T.axles[0],S.axles[0],3.080],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.938,lip:1.875,hatch:1.06,cowl:-1.46,yCowl:1.36,start:-.60,end:.95}),cofano:[.762,.829,.025,.298],luogo:[1.312,-.05,.66,-.97,1.86,.80],tergi:[[.06,1.392,-1.426,-.66,1.350,-1.262],[.62,1.360,-1.272,-.08,1.392,-1.408]]},rim:[.266,.1375,6],calipers:true,pinze:15}
}
// ================================================================ Mohawk Highpeaks
// All-wheel-drive wagon: 4.87 m long, 1.855 wide, 1.69 with its rails, wheelbase 2.746, 22 cm of air under it, 225/60R18.
function highpeaksSpec(){
  const naso=-2.353,coda=2.515,R=.363,axles=[-1.373,1.373],Ra=.408,ya=.376,quadro=2.35
  const W=dolce([[naso,.836],[-2.1,.884],[-1.8,.904],[-1.373,.909],[-.8,.896],[0,.893],[.7,.897],[1.373,.910],[1.95,.902],[2.3,.880],[coda,.850]])
  const S={naso,coda,axles,R,Ra,ya,quadro,track:.791,punta:{len:.58,n:2.55},fondo:{len:.36,n:3.1},passo:.027,fitto:.016,cella:.066}
  S.sotto=liscia([[naso,.262],[-2.2,.236],[-2.0,.222],[1.85,.222],[2.2,.262],[coda,.352]])
  S.cinta=dolce([[naso,.806],[-2.25,.842],[-2.1,.868],[-1.8,.902],[-1.373,.934],[-1.0,.956],[-.5,.974],[0,.986],[.6,1.002],[1.2,1.022],[1.8,1.042],[2.2,1.050],[coda,1.046]])
  S.alto=dolce([[naso,.840],[-2.25,.888],[-2.1,.918],[-1.8,.962],[-1.373,1.000],[-1.0,1.021],[-.5,1.022],[0,1.019],[.6,1.022],[1.2,1.037],[1.8,1.056],[2.2,1.064],[coda,1.058]])
  S.cresta=2.2;S.spalla={w:z=>mix(.074,.054,smoothstep(-1.2,-.6,z)),h:z=>mix(.078,.062,smoothstep(-1.2,-.6,z))}
  // One long crease through the handles, a second one that climbs from the front wheel over the rear one: the ridge line of the car.
  S.riga=z=>.842+.028*z;S.sasso=z=>.440+.085*smoothstep(-.95,1.05,z)
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.70,(y-ya-.22)*.95);b+=(k?.014:.011)*(1-smoothstep(.10,.46,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),y1=S.riga(z),y2=S.sasso(z),porta=smoothstep(-1.00,-.68,z)*smoothstep(1.04,.72,z),viva=smoothstep(-2.10,-1.76,z)*smoothstep(2.42,2.14,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.10,.285,viva)*u+.6*u*u}
    else{const t=min(1,max(0,(y-y2)/(y1-y2))),g=y1-y;x-=viva*.0068*(1-exp(-g/.045))*exp(-g/.28);x+=.0070*4*t*(1-t)-.006*(1-t)-mix(.05,0,viva)*(1-t)*.1
      if(y<y2){const d=y2-y,q=min(1,d/(y2-yb));x-=porta*.026*(1-exp(-d/.040))*(1-.35*smoothstep(.10,.24,d))+.046*pow(q,2.4)}}
    return x+gonfio(z,y)}
  S.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:24,spalla:8,tetto:46}
  S.F={zona:.62,arco:.0,f:viso([[.18,.13],[.25,.062],[.31,.026],[.38,.007],[.46,0],[.56,.003],[.64,.012],[.71,.027],[.76,.043],[.795,.063],[.825,.096],[.855,.155],[.885,.25],[.93,.42]])}
  S.B={zona:.44,arco:.0,f:viso([[.26,.14],[.34,.066],[.42,.024],[.50,.004],[.57,0],[.625,.003],[.665,.013],[.70,.038],[.745,.050],[.83,.055],[.91,.064],[.965,.082],[1.005,.110],[1.035,.145],[1.065,.20]])}
  S.gobba=(x,z)=>{const c=mix(.560,.430,smoothstep(-1.0,-2.2,z)),t=(x-c)/.070;return (.0115*(1-soffice(-.6,1.2,t))-.0030*exp(-((t+1.2)**2)*1.2))*soffice(-2.30,-1.85,z)*soffice(-.62,-1.08,z)}
  S.tetto={n:[18,10,58,18],yE:dolce([[-.22,1.496],[.02,1.541],[.3,1.565],[.7,1.573],[1.2,1.562],[1.7,1.532],[2.1,1.489]]),
    colmo:dolce([[-.22,1.541],[.02,1.594],[.3,1.621],[.7,1.632],[1.2,1.620],[1.7,1.588],[2.1,1.540]]),
    base:{zf:-1.045,bf:.240,r:.09,w:dolce([[-1.05,.738],[-.5,.792],[.2,.814],[.9,.811],[1.5,.791],[2.0,.757],[2.4,.717]]),zr:2.310,br:.088,rr:.12},
    tetto:{zf:-.165,bf:.120,r:.07,w:dolce([[-.22,.562],[.1,.586],[.7,.592],[1.3,.576],[1.8,.552],[2.2,.526]]),zr:2.036,br:.058,rr:.085},
    curva:[[.022,.030],[.020,.026],[.014,.022]],orlo:[.12,.040,.05],radice:(z,t)=>.004+.046*smoothstep(1.62,2.08,z)*(1-smoothstep(2.20,2.28,z)),righe:{vetro:18,orlo:8,tetto:12}}
  return S
}
// Eighteen inches: five broad spokes, turned bright, each split by a pointed slot like a fir.
function ruotaHighpeaks(S,lite){
  const w=new Mesh(),rim=.2433,hw=.1125,n=5,nq=PI/n,xf=hw*.80,r1=rim-.0225
  const X=(r,q)=>{const k=smoothstep(.04,rim-.014,r);return mix(xf-.022,xf+.003,pow(k,.8))+.0055*sin(PI*min(1,max(0,(r-.06)/.17)))-.008*smoothstep(.056,.036,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:68,profondo:.0088,taglio:.18,spalla:.88,inclina:.22})
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=8,tra=(a,b,qa,qb,rr=.007)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,rr,3))}
  const mez=r=>mix(.0300,.0560,smoothstep(.085,rim-.02,r))/r,finestra=tra(.084,r1,r=>mez(r),r=>2*nq-mez(r),.010),punta=r=>max(.0011,.0275*pow(max(0,(r-.112)/(r1-.112)),1.15))/r,fessura=tra(.112,r1-.004,r=>-punta(r),punta,.0040)
  const gira_=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),f2=gira_(finestra,2*nq),grande=p=>min(finestra(p[1],p[2]),f2(p[1],p[2])),piccolo=p=>fessura(p[1],p[2])
  const L=lite?2:4,foro=(r,m,pr)=>({livelli:[{d:r*2.2,h:0,s:0},{d:r*1.9,h:-.0011,s:.4},...tasca({r,prof:.020,n:lite?1:3}).livelli.slice(0,L).map(l=>({...l,h:l.h-.0011})),{d:-.0030,h:-pr}],bande:[{},{m},{m},...Array(L-1).fill({m}),{m:54,buio:.75},{m:-1}]})
  razze(w,{n,r0:.031,r1:rim-.0130,X,m:53,lite,nr:15,nq:22,tagli:[{sd:grande,...foro(.0030,54,.034)},{sd:piccolo,...foro(.0024,54,.028)}]})
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.002,rim-.0140],[-hw*.40,rim-.030],[-hw*.84,rim-.014],[-hw*.90,rim-.004]],54,seg,{verso:dentro,buio:.6})
  tornio(w,[[xf-.0026,rim-.0165],[hw*.80,rim-.0132],[hw*.845,rim-.0110],[hw*.90,rim-.0060],[hw*.930,rim-.0005],[hw*.935,rim+.005],[hw*.918,rim+.0086],[hw*.875,rim+.0088]],k=>k<2?54:53,lite?56:110,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=.158,xd=-.002
  tornio(w,[[xd-.026,rd],[xd-.0165,rd],[xd-.0165,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.0095,rd-.012],[xd-.0095,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.094],[xd-.001,.0925],[xd+.030,.0900],[xd+.034,.086],[xd+.034,0]],k=>k<5?17:30,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  for(let k=0;k<5;k++){const q=2*PI*(k+.5)/5,y=.0572*cos(q),z=.0572*sin(q),x0=X(.0572,0);calicione(w,x0,y,z,[[.0150,.0003],[.0140,-.0008],[.0132,-.012],[0,-.012]],54,lite?10:18)
    telo(w,lite?6:12,3,(u,v)=>{const a=2*PI*u,i=round(v*3),rr=[.0102,.0100,.0062,0][i]*(i<2&&!lite?1-.06*(1-abs(cos(3*a))):1);return [x0-.012+[0,.0115,.0145,.0149][i],y+rr*cos(a),z+rr*sin(a)]},5,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
  tornio(w,[[X(.033,0)-.010,.0325],[X(.033,0)+.0002,.0318],[X(.033,0)+.0012,.0300],[X(.033,0)+.0016,.0220],[X(.033,0)+.0018,0]],k=>k<2?53:54,lite?24:44)
  if(!lite){const xc=X(.033,0)+.0018;for(const o of [-.0046,.0046])sweep(w,Array.from({length:15},(_,k)=>{const t=k/7-1;return {p:[xc,o+.0032*sin(t*PI*1.05),-t*.0165],n:[1,0,0]}}),[[-.0006,-.0021],[.0010,-.0013],[.0010,.0013],[-.0006,.0021]],53)
    {const q=.62,r=rim-.0190;tube(w,[xf-.006,r*cos(q),r*sin(q)],[xf+.017,(r-.012)*cos(q),(r-.012)*sin(q)],.0038,3,{seg:12});tube(w,[xf+.017,(r-.012)*cos(q),(r-.012)*sin(q)],[xf+.026,(r-.0165)*cos(q),(r-.0165)*sin(q)],.0046,3,{seg:12})}}
  return w
}
export function wagon({lite=false}={}){
  const S=highpeaksSpec(),{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3,FR=lite?0:.034
  const davanti=p=>p[2]<-1.5,dietro=p=>p[2]>1.85,F=fugaQ(lite,{w:.0038}),T=o=>tasca({n:n3,...o}),[za,zp]=S.axles
  // ---- cladding: broad flares with a flat top, sills, the lower half of both bumpers
  const alto=p=>{const z=p[2];return z<0?mix(.392,.372,smoothstep(-1.76,-2.02,z)):mix(.392,.505,smoothstep(1.78,2.06,z))},arco=(p,za)=>vano(S,p[2],p[1],za,.080,3.1)
  const fascia=p=>{let d=p[1]-alto(p);if(p[0]>.5)d=smin(.08,d,min(arco(p,za),arco(p,zp)));return d}
  lin(tub,{sd:fascia,zona:p=>p[1]>S.sotto(p[2])+.003&&p[1]<.94,forza:p=>smoothstep(.0,.045,p[1]-S.sotto(p[2])),
    livelli:lite?[{d:.0015,h:0,s:0},{d:0,h:-.003},{d:-.0015,h:.003},{d:-.045,h:.015,s:0}]:[{d:.0125,h:0,s:0},{d:.0028,h:0,s:0},{d:.0019,h:-.0009},{d:.0013,h:-.0058},{d:-.0013,h:-.0058},{d:-.0018,h:.0010},{d:-.0040,h:.0052,s:-.75},{d:-.014,h:.0100,s:-.24},{d:-.048,h:.0150,s:0}],
    bande:lite?[{},{m:3,buio:.5},{m:18},{m:18},{m:18}]:[{},{},{},{m:3,buio:.45},{m:3,buio:.3},{m:18,buio:.6},{m:18},{m:18},{m:18},{m:18}]})
  const P=sonde(tub)
  archiQ(tub,S,fine,{r:.0065,dentro:.055,m:18})
  // ---- nose: a broad six-sided grille, slim lamps that end in a point over the wheel, black corners with the fog lamps
  const griglia=poligono(tondi(doppio([[0,.496],[.352,.496],[.408,.526],[.476,.668],[.448,.744],[.420,.756],[0,.756]]),.016)),bocca=poligono(tondi(doppio([[0,.300],[.420,.300],[.462,.322],[.492,.400],[.474,.418],[0,.418]]),.013))
  const tascaF=tondi([[.600,.596],[.566,.486],[.600,.402],[.780,.404],[.826,.452],[.840,.566],[.812,.612],[.640,.618]],.020),pod=poligono(tascaF),occhi=tondi([[.500,.690],[.560,.664],[.850,.706],[.96,.742],[.96,.798],[.86,.800],[.690,.780],[.494,.752]],.012),faro=poligono(occhi)
  lin(tub,{sd:p=>griglia(p[0],p[1]),zona:davanti,asse:A,livelli:lite?[{d:.015,h:0,s:0},{d:.014,h:.0025},{d:.002,h:.0030,s:0},{d:0,h:0},{d:-.0005,h:-.045}]:[{d:.0185,h:0,s:0},{d:.0160,h:-.0012},{d:.0156,h:-.0045},{d:.0148,h:-.0045},{d:.0144,h:.0008},{d:.0122,h:.0036,s:-.35},{d:.0046,h:.0044,s:0},{d:.0014,h:.0026,s:1.1},{d:0,h:-.0012},{d:-.0006,h:-.052}],
    bande:lite?[{},{m:51},{m:51},{m:51},{m:2,buio:.5},{m:67,buio:.7}]:[{},{},{m:3,buio:.4},{m:3,buio:.3},{m:51,buio:.6},{m:51},{m:51},{m:51},{m:51},{m:2,buio:.45},{m:67,buio:.75}]})
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:p=>p[2]<-1.85,asse:A,...T({r:.009,prof:.075,muro:3,m:68,buio:.4,sfondo:.6})})
  lin(tub,{sd:p=>pod(p[0],p[1]),zona:p=>p[2]<-1.70,asse:A,livelli:lite?[{d:.012,h:0,s:0},{d:.010,h:.004},{d:0,h:.004},{d:-.0008,h:-.045}]:[{d:.0170,h:0,s:0},{d:.0150,h:-.0010},{d:.0146,h:-.0040},{d:.0138,h:-.0040},{d:.0134,h:.0010},{d:.0112,h:.0046,s:-.35},{d:.0044,h:.0058,s:0},{d:.0012,h:.0036,s:1.1},{d:-.0004,h:-.0010},{d:-.0012,h:-.050}],
    bande:lite?[{},{m:18},{m:18},{m:18,buio:.7},{m:18,buio:.6}]:[{},{},{m:3,buio:.4},{m:3,buio:.3},{m:18,buio:.6},{m:18},{m:18},{m:18},{m:18,buio:.8},{m:18,buio:.6},{m:18,buio:.6}]})
  lin(tub,{sd:p=>rmax(.010,faro(p[0],p[1]),p[2]+1.905-.55*(p[1]-.77)),zona:p=>p[2]<-1.74&&p[1]>.55,...lite?T({r:.0035,prof:.050,muro:57,m:57,sfondo:.7}):lenteQ({prof:.058})})
  const slitta=poligono(tondi(doppio([[0,.240],[.320,.240],[.380,.282],[.366,.292],[0,.292]]),.009))
  lin(tub,{sd:p=>slitta(p[0],p[1]),zona:p=>p[2]<-1.9&&p[1]>.225,asse:A,livelli:[{d:.0010,h:0,s:0},{d:0,h:-.003},{d:-.0008,h:.002},{d:-.0050,h:.0055,s:0}],bande:[{},{m:3,buio:.5},{m:50,buio:.8},{m:50},{m:50}]})
  // ---- tail: lamps like a hook round the corner, plate in the gate, black lower half
  const fan=tondi([[.436,.962],[.424,.916],[.560,.900],[.640,.826],[.690,.806],[.96,.802],[.96,.974],[.860,.990],[.560,.976]],.014),fanale=poligono(fan),lampo=p=>rmax(.016,fanale(p[0],p[1]),2.150-.42*(p[1]-.90)-p[2])
  lin(tub,{sd:lampo,zona:p=>p[2]>2.02&&p[1]>.72,...lite?T({r:.0035,prof:.022,muro:57,m:57,sfondo:.8}):lenteQ({prof:.030})})
  const incavo=poligono(tondi(doppio([[0,.690],[.300,.690],[.336,.724],[.336,.846],[.304,.874],[0,.874]]),.022)),catad=poligono(tondi([[.640,.470],[.640,.448],[.800,.452],[.800,.474]],.006)),pedana=poligono(tondi(doppio([[0,.356],[.372,.356],[.410,.428],[.396,.440],[0,.440]]),.010))
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:dietro,asse:B,...T({r:.011,prof:.024,muro:0,m:0,sfondo:.85,buio:.8})})
  lin(tub,{sd:p=>catad(p[0],p[1]),zona:p=>p[2]>2.0&&p[1]<.6,asse:B,...T({r:.002,prof:.003,muro:2,m:7,sfondo:1})})
  lin(tub,{sd:p=>pedana(p[0],p[1]),zona:p=>p[2]>2.0&&p[1]<.6,asse:B,livelli:[{d:.0010,h:0,s:0},{d:0,h:-.003},{d:-.0008,h:.002},{d:-.0050,h:.0055,s:0}],bande:[{},{m:3,buio:.5},{m:50,buio:.8},{m:50},{m:50}]})
  // ---- doors, bonnet, gate, bumper seams
  const porte=poligono(tondi([[-.878,1.5],[-.867,.84],[-.858,.58],[-.842,.43],[-.812,.262],[.812,.258],[.838,.41],[.846,.60],[.886,.722],[.975,.822],[1.085,.900],[1.135,1.00],[1.250,1.5]],.05))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>(p[2]<-.6&&p[1]>.92?.7785:.6)&&p[1]>.24&&p[2]>-1.05&&p[2]<1.40,...F})
  lin(tub,{sd:p=>p[2]-.120,zona:p=>p[0]>.6&&p[1]>.258&&abs(p[2]-.120)<.1,forza:p=>smoothstep(.264,.272,p[1]),...F})
  const xs=liscia([[-2.34,.706],[-2.2,.722],[-2.05,.746],[-1.8,.772],[-1.45,.785],[-1.0,.780],[-.5,.770]]),cof=p=>rmax(.060,.7870+.0330*smoothstep(.30,.64,p[0])-p[1],p[0]-xs(p[2])),pz=x=>-1.090+.1940*(x/.73)**2
  lin(tub,{sd:cof,zona:p=>p[2]<pz(p[0])&&p[1]>.70,...F})
  calataQ(lin,tub,pz,.7785,-.801)
  const port=poligono(tondi(doppio([[0,.628],[.610,.628],[.664,.668],[.692,.820],[.702,.955],[.713,1.065],[.713,1.5],[0,1.5]]),.045))
  lin(tub,{sd:p=>port(p[0],p[1]),zona:p=>p[2]>2.05&&p[1]>.55,...F})
  const retta=(z1,y1,z2,y2)=>{const l=hypot(z2-z1,y2-y1);return p=>((p[1]-y1)*(z2-z1)-(p[2]-z1)*(y2-y1))/l},fine_=p=>smoothstep(.003,.014,fascia(p))
  lin(tub,{sd:retta(-1.815,.640,-1.935,.728),forza:p=>fine_(p)*smoothstep(-.004,.001,rmax(.010,faro(p[0],p[1]),p[2]+1.905-.55*(p[1]-.77))),zona:p=>p[0]>.6&&p[1]>.615&&p[1]<.732&&p[2]>-1.945&&p[2]<-1.70,...F})
  lin(tub,{sd:retta(1.830,.690,2.180,.836),forza:fine_,zona:p=>p[0]>.6&&p[1]>.66&&p[1]<.840&&p[2]>1.74&&p[2]<2.24,...F})
  // ---- handles
  const zM=[-.055,.925],yM=z=>S.riga(z)+.0225
  if(!lite)for(const z of zM)lin(tub,{sd:conca(z-.002,yM(z)-.003,.100,.0285),zona:p=>p[0]>.6&&abs(p[2]-z)<.18,livelli:[{d:.0025,h:0,s:0},{d:-.0015,h:-.0016,s:.85},{d:-.0110,h:-.0110,s:.75},{d:-.0225,h:-.0165,s:.25}],bande:[{},{},{buio:.85},{buio:.7},{buio:.6}]})
  // ---- glass: three long panes in one black band, the last one ends in a point under the leaning rear post
  const zB=y=>.120+.085*(y-1.02),zC=y=>1.115+.27*(y-1.04),pinnaC=poligono(tondi([[-1.9,.8],[1.60,.8],[1.70,1.062],[1.990,1.182],[2.012,1.222],[1.850,1.62],[-1.9,1.62]],.032))
  const nera=(p,a)=>rmax(.02,pinnaC(p[2],p[1]),.030-a[0],.026-a[2],.0025-a[3]),v1=(p,a)=>rmax(.022,.054-a[0],.052-a[2],p[2]-zB(p[1])+.040,.014-a[3]),v2=(p,a)=>rmax(.022,zB(p[1])+.040-p[2],.052-a[2],(p[2]-zC(p[1]))*.967,.014-a[3]),v3=(p,a)=>rmax(.022,(zC(p[1])+.056-p[2])*.967,pinnaC(p[2],p[1])+.026,.052-a[2],.014-a[3])
  const par=(p,a)=>rmax(.05,a[0]+.034,.036-a[2],.012-a[3]),lun=(p,a)=>rmax(.06,.070-a[1],.060-a[2],.034-a[3]),lato=(p,a)=>p[0]>.3&&a[1]<.02
  const intero=cap.copia()
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<.05,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:51},{m:51}]})
  lin(cap,{sd:v1,zona:(p,a)=>lato(p,a)&&p[2]<.4,...vetroQ({lite,telaio:51})});lin(cap,{sd:v2,zona:(p,a)=>lato(p,a)&&p[2]>-.1&&p[2]<1.5,...vetroQ({lite,telaio:51})});lin(cap,{sd:v3,zona:(p,a)=>lato(p,a)&&p[2]>.9,...vetroQ({lite,telaio:51,frit:lite?0:.018})});sfuma(cap,v3,.0065,.018)
  piedeQ(lin,cap);lin(cap,{sd:par,zona:(p,a)=>p[2]<.2,...vetroQ({lite,frit:lite?0:.036})});sfuma(cap,par,.0065,.036)
  lin(cap,{sd:lun,zona:(p,a)=>p[2]>1.7&&a[1]>-.1,...vetroQ({lite,frit:lite?0:.034})});sfuma(cap,lun,.0065,.034)
  lin(cap,{sd:(p,a)=>rmax(.03,.012-a[0],.010-a[2],(p[2]-zC(p[1])-.030)*.967),zona:(p,a)=>p[0]>.3&&p[2]<1.5&&a[1]<-.1,...F});lin(cap,{sd:p=>(p[2]-zB(p[1]))*.996,zona:(p,a)=>p[0]>.3&&abs(p[2]-zB(p[1]))<.1&&a[2]>.008,forza:p=>1,...F})
  lin(cap,{sd:(p,a)=>rmax(.03,mix(p[0]-.7125,.030-a[1],soffice(.004,.090,a[3])),.016-a[2]),zona:(p,a)=>p[2]>1.7&&a[1]>-.15&&a[2]>-.1,...F})
  const xd=z=>S.tetto.tetto.w(z)-.050
  lin(cap,{sd:p=>p[0]-xd(p[2]),zona:(p,a)=>p[1]>1.40&&p[2]>-.11&&p[2]<2.03&&a[2]<-.004&&abs(p[0]-xd(p[2]))<.07,forza:p=>smoothstep(-.10,-.02,p[2])*smoothstep(2.01,1.93,p[2]),livelli:[{d:.0085,h:0,s:0},{d:.0055,h:-.0014},{d:.0048,h:-.0065},{d:-.0048,h:-.0065},{d:-.0055,h:-.0014},{d:-.0085,h:0,s:0}],bande:[{},{},{m:3,buio:.6},{m:40,buio:.55},{m:3,buio:.6},{},{}]})
  filetto(mesh,intero,nera,-.0075,(p,a)=>p[0]>.3&&a[1]<.05&&a[0]>.044&&(p[2]<1.60?a[3]<.09:p[1]<1.202),[[-.002,-.0062],[.0030,-.0058],[.0046,-.0030],[.0046,.0030],[.0030,.0058],[-.002,.0062]],50,{passo:lite?.09:.035})
  // two cameras behind the windscreen, a hand's breadth beside the mirror
  {const cam=poligono(tondi(doppio([[0,-.345],[.190,-.345],[.210,-.290],[.112,-.110],[0,-.110]]),.018));lin(cap,{sd:(p,a)=>max(cam(p[0],p[2]),.0475-a[2]),zona:p=>p[1]>1.25&&p[2]<-.06&&p[0]<.3,...taglia(2)})
    if(!lite)for(const x of [-.150,.150]){const h=Q.sopra(x,-.302);if(h)disco(mesh,Q.sopra,x,-.302,[[.0125,-.0042],[.0116,-.0036],[.0070,-.0037],[0,-.0036]],56,{seg:18})}}
  tub.raddoppia();const carico=poligono(tondi([[1.575,1.000],[1.575,.876],[1.705,.876],[1.705,1.000]],.030)),gancio=poligono(tondi([[.300,.500],[.300,.450],[.350,.450],[.350,.500]],.010))
  lin(tub,{sd:p=>carico(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.45&&p[2]<1.83&&p[1]>.80,...F})
  if(!lite)for(const d of [davanti,dietro])lin(tub,{sd:p=>gancio(p[0],p[1]-(d===davanti?-.012:.090)),zona:p=>p[0]>.2&&p[0]<.45&&d(p)&&p[1]<.70,...fuga({w:.0022,r:.0016,prof:.006,n:1})})
  const da=mesh.idx.length;tub.in(mesh,{specchio:false});const lam=[da,mesh.idx.length];cap.in(mesh);const L=!lite,Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f()
  if(L){
    stacca(mesh,lam,'lampF',[57],c=>c[2]<-1.6&&c[1]>.62,{lati:1,guscio:1});stacca(mesh,lam,'lampR',[57],c=>c[2]>1.9&&c[1]>.75,{lati:1,guscio:1,dir:1})
    stacca(mesh,lam,'grille',[51,2,67],c=>c[2]<-1.6&&c[1]>.476&&c[1]<.780&&abs(c[0])<.500,{dietro:m=>m===67?68:3,fondo:.012})
    for(const s of [-1,1]){pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.690,.734),[.120,.034,.038],.066),1);pezzo(mesh,'lampR',()=>scatola(mesh,s,P.dietro(.745,.900),[.085,.050,.030],.040),1)}
    pezzo(mesh,'under',()=>sottocoppa(mesh,S,.60,-2.18,-1.34))
  }
  vaniQ(mesh,S,lite);sotto(mesh,S,lite,{x:.500,y:.372,tubi:1})
  // ---- grille: two broad wings out from the badge, fine upright bars above and below them like a stand of pines
  Z('grille',()=>{
    const ala=[...tratto([0,.632],[.150,.632],lite?3:8),...tratto([.150,.632],[.330,.654],lite?4:10).slice(1),...tratto([.330,.654],[largoA(griglia,.668)-.0005,.668],lite?3:8).slice(1)]
    due(mesh,P.davanti,ala,[[-.036,-.013],[-.006,-.0210],[.0025,-.0185],[.0050,-.0080],[.0050,.0080],[.0025,.0185],[-.006,.0210],[-.036,.013]],51,-.0040)
    if(L)due(mesh,P.davanti,ala.filter(([x])=>x>.090).map(([x,y])=>[x,y+.0225]),[[-.004,-.0017],[.0018,-.0015],[.0025,0],[.0018,.0015],[-.004,.0017]],50,-.0050)
    const passo=lite?.066:.033,cima=(x,s)=>{let a=.630,b=s>0?.760:.490;for(let k=0;k<20;k++){const m=(a+b)/2;griglia(x,m)<0?a=m:b=m}return a}
    for(let k=lite?1:0;k*passo<.455;k++){const x=(k+(lite?0:.5))*passo;for(const s of [1,-1]){const y1=cima(x,s);if(abs(y1-.632)>.03)due(mesh,P.davanti,tratto([x,.632+s*.012],[x,y1],lite?3:7),lite?[[-.026,-.0030],[-.002,-.0040],[0,0],[-.002,.0040],[-.026,.0030]]:[[-.030,-.0022],[-.010,-.0036],[-.0024,-.0032],[0,0],[-.0024,.0032],[-.010,.0036],[-.030,.0022]],51,-.0105)}}
    stemmaMohawk(mesh,(x,y)=>alza(P.davanti(x,y),.0005),[0,.632],1.08,-1,lite)})
  for(const y of [.338,.378])due(mesh,P.davanti,tratto([0,y],[largoA(bocca,y),y],lite?6:28),lama(.030,.0068,lite),51,-.016)
  {const h=P.davanti(0,.358);rbox(mesh,[0,.358,h.p[2]+.030],[.060,.040,.012],2,{e:.18,seg:lite?[10,5]:[24,10]})}
  // ---- lamps: two projectors, the light guide draws two peaks along the lower edge, amber at the point outside
  Z('lampF',()=>{
    for(const s of [-1,1]){
      for(const [x,y,r] of [[.572,.7205,.0225],[.656,.7330,.0225]]){const h=P.davanti(s*x,y);if(h)modulo(mesh,[s*x,y,h.p[2]+.030],r,{lite,sx:1.25})}
      if(L)for(let k=0;k<6;k++){const x=.716+k*.0165,h=P.davanti(s*x,.7535);if(h)rbox(mesh,[s*x,.7515+.002*k,h.p[2]+.052+.0035*k],[.0011,.022,.018],57,{e:.3,seg:[8,4]})}}
    const cime=[...tratto([.514,.7395],[.5205,.6965],lite?3:5),...tratto([.5205,.6965],[.566,.6795],lite?3:6).slice(1),...tratto([.566,.6795],[.690,.6970],lite?4:9).slice(1),...tratto([.690,.6970],[.730,.7205],lite?3:5).slice(1),...tratto([.730,.7205],[.770,.7085],lite?3:5).slice(1),...tratto([.770,.7085],[.818,.7350],lite?3:6).slice(1),...tratto([.818,.7350],[.858,.7230],lite?3:5).slice(1)]
    due(mesh,P.davanti,cime,[[-.014,-.0046],[-.001,-.0044],[.0022,-.0028],[.0030,0],[.0022,.0028],[-.001,.0044],[-.014,.0046]],10,-.0085)
    due(mesh,P.davanti,tratto([.700,.7690],[.905,.7885],lite?6:12),[[-.012,-.0046],[0,-.0040],[.0016,0],[0,.0040],[-.012,.0046]],13,-.0100)
    if(L)due(mesh,P.davanti,tratto([.508,.7450],[.690,.7690],12),[[-.030,-.0012],[-.004,-.0018],[-.003,0],[-.004,.0018],[-.030,.0012]],55,-.0110)},1)
  // fog lamps: a round one in each black corner, two slats under it
  Z('fog',()=>{for(const s of [-1,1]){const h=P.davanti(s*.706,.5450);if(h)faretto(mesh,h,s,.0340,.024,{lite,n:2})}
    for(const y of [.436,.466])due(mesh,P.davanti,tratto([.600,y],[.822,y],lite?4:10),lama(.026,.0055,lite),51,-.014)},1)
  // ---- tail lamps: a hook of light, the same two peaks in the middle, brake bars, amber, reversing lamp
  Z('lampR',()=>{
    const CC=[...tratto([.452,.9480],[.580,.9615],lite?5:9),...tratto([.580,.9615],[.856,.9745],lite?6:14).slice(1),...tratto([.8800,.9630],[.8800,.8360],lite?4:9),...tratto([.8620,.8240],[.7000,.8210],lite?5:9)]
    const Lp=k=>.6915+(.7035-.6915)*(k-.820)/.135;for(const q of spezza(CC,Lp,lite))due(mesh,P.dietro,q,[[-.018,-.0076],[-.0004,-.0072],[.0008,-.0060],[.0012,0],[.0008,.0060],[-.0004,.0072],[-.018,.0076]],9,-.0075)
    const cime=[...tratto([.706,.8470],[.746,.8930],lite?3:5),...tratto([.746,.8930],[.776,.8640],lite?3:5).slice(1),...tratto([.776,.8640],[.812,.9040],lite?3:5).slice(1),...tratto([.812,.9040],[.858,.8480],lite?3:6).slice(1)]
    due(mesh,P.dietro,cime,[[-.010,-.0066],[.0002,-.0062],[.0014,-.0046],[.0014,.0046],[.0002,.0062],[-.010,.0066]],8,-.0118)
    const nr=lite?1:26;for(const s of [-1,1])telo(mesh,lite?8:nr*2,1,(u,v)=>{const y=mix(.8340,.9180,v),x=mix(mix(.690,.630,v),.8580,u),h=P.dietro(s*x,y),k=lite?0:.0011*(1-abs((u*nr%1)*2-1));return h?alza(h,-.0155+k).p:[s*x,y,2.4]},7,{verso:[0,0,1]})
    for(const q of spezza(tratto([.628,.9340],[.856,.9400],lite?5:12),Lp,lite))due(mesh,P.dietro,q,[[-.010,-.0058],[.0002,-.0054],[.0012,-.0040],[.0012,.0040],[.0002,.0054],[-.010,.0058]],13,-.0118)
    due(mesh,P.dietro,tratto([.462,.9300],[.592,.9330],lite?4:9),listello(.0042,.0072,.0018),10,-.0140)
    {const y0=.809,y1=.9860,L=k=>.6915+(.7035-.6915)*(k-.820)/.135;due(mesh,P.dietro,tratto([L(y0),y0],[L(y1),y1],lite?4:12),lite?[[-.020,-.0062],[.0002,-.0062],[-.0030,0],[.0002,.0062],[-.020,.0062]]:[[-.026,-.0064],[-.0010,-.0064],[.0003,-.0056],[.0003,-.0032],[-.0010,-.0022],[-.0120,-.0020],[-.0120,.0020],[-.0010,.0022],[.0003,.0032],[.0003,.0056],[-.0010,.0064],[-.026,.0064]],2,.0002)}},1)
  // a satin bar over the plate that joins the lamps, the name of the maker in it as raised letters
  due(mesh,P.dietro,tratto([0,.9240],[.418,.9280],lite?8:26),[[-.004,-.0190],[.0024,-.0180],[.0038,-.0160],[.0044,0],[.0038,.0160],[.0024,.0180],[-.004,.0190]],51,.0004)
  nome(mesh,'MOHAWK',.0210,(x,y)=>alza(P.dietro(x,y),.0044),0,.926,50,{passo:1.15,peso:.088,t:.0026});nome(mesh,'HIGHPEAKS',.0190,P.dietro,.492,.752,50,{passo:.34,peso:.095,t:.0030});nome(mesh,'AWD',.0190,P.dietro,-.555,.752,50,{passo:.36,peso:.095,t:.0030})
  const zf=P.davanti(0,.448),zr=P.dietro(0,.782);Z('plateF',()=>targa(mesh,.452,zf.p[2]-.012,-1));Z('plateR',()=>targa(mesh,.780,zr.p[2]-.010,1))
  due(mesh,P.dietro,tratto([0,.8700],[.272,.8700],lite?8:16),[[-.022,-.0060],[.004,-.0060],[.0072,-.0035],[.0076,.002],[.0050,.0056],[-.022,.0060]],50,.0010)
  {const zc=P.dietro(.500,.330)?.p[2]??2.46;Z('tipR',()=>{scaricoQ(mesh,.500,.318,zc-.22,zc-.018,.0340,{lite,sx:1,n:2});if(L)tube(mesh,[.500,.318,zc-.19],[.440,.330,zc-.56],.0300,42,{seg:14})})}
  sensori(mesh,P.davanti,-1,[[.300,.470],[.720,.640]],lite);sensori(mesh,P.dietro,1,[[.250,.560],[.700,.575]],lite)
  // ---- mirrors, wipers, handles, rails with two cross bars, aerial, blade
  const mir=Z('mirror',()=>specchioQ(mesh,(z,y)=>P.lato(z,y),{z:-.660,y:1.004,su:.054,lite}),1)
  Z('wiperL',()=>tergi(mesh,Q.sopra,[.06,-1.018],[-.59,-.838],51));Z('wiperR',()=>tergi(mesh,Q.sopra,[.575,-.862],[-.065,-.990],51));if(L)minuzie(mesh,P,[.34,-1.078],[0,.8500])
  for(const z of zM)manigliaQ(mesh,(z,y)=>P.lato(z,y),z,yM(z)+.001,{lite})
  const rx=z=>xd(z)+.004;Z('rail',()=>mancorrenti(mesh,Q,rx,.080,1.930,{lite,h:.036}),1)
  Z('rackbars',()=>{for(const z of [.560,1.350]){const q=Q.sopra(rx(z),z),y=q.p[1]+.050,x1=rx(z)-.004,nu=lite?6:14;telo(mesh,nu,lite?6:12,(u,v)=>{const a=2*PI*v,x=mix(-x1,x1,u);return [x,y+.0065+.006*(1-(x/x1)**2)+.0085*sin(a)*(1-.25*cos(a)),z+.0310*cos(a)]},51,{verso:p=>[0,p[1]-y-.0065-.006*(1-(p[0]/x1)**2),(p[2]-z)*.2]});for(const s of [-1,1])rbox(mesh,[s*x1,y-.002,z],[.026,.017,.040],51,{e:.4,seg:lite?[8,4]:[16,8]})}})
  Z('aerial',()=>pinna(mesh,Q,1.780,{lite}));Z('spoiler',()=>spoiler(mesh,Q,{x0:.522,z0:1.918,z1:2.172,giu:.028,lite}))
  {const su=(x,y)=>Q.dietro(x,y),a=[];for(let k=0;k<=8;k++){const h=alza(su(mix(.015,-.330,k/8),mix(1.120,1.140,k/8)),.013);if(h)a.push(h)}if(a.length>3){sweep(mesh,a.slice(0,5),[[0,-.0085],[.007,-.006],[.0085,0],[.007,.006],[0,.0085],[-.003,0],[0,-.0085]],51);sweep(mesh,a.slice(2),[[-.0115,-.0014],[-.002,-.0055],[.003,-.004],[.0045,0],[.003,.004],[-.002,.0055],[-.0115,.0014]],40);rbox(mesh,[a[0].p[0],a[0].p[1],a[0].p[2]-.004],[.026,.022,.016],51,{e:.8,seg:[14,8]})}}
  if(L)bollini(mesh,Q.sopra,[-.585,-.778])
  const wm=ruotaHighpeaks(S,lite),parts=finitoQ(mesh,wm,S,lite,P)
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.632,lip:1.575,hatch:2.06,cowl:-1.015,yCowl:1.005,start:-.12,end:2.0}),cofano:[.694,.780,.037,.364],luogo:[1.010,.17,1.12,-.50,1.555,.735],tergi:[[.06,1.030,-1.018,-.59,1.010,-.838],[.575,1.012,-.862,-.065,1.030,-.990],[.015,1.120,2.27,-.335,1.140,2.26]]},rim:[.2433,.1125,5],calipers:true,pinze:15}
}
// ================================================================ Mohawk Otsego
// Mid-size sedan: 4.915 m long, 1.84 wide, 1.445 high, wheelbase 2.824, 235/40R19. Named after the lake: its tail lamps are lines of water.
function otsegoSpec(){
  const naso=-2.392,coda=2.523,R=.335,axles=[-1.412,1.412],Ra=.374,ya=.350,quadro=2.15
  const W=dolce([[naso,.812],[-2.15,.868],[-1.85,.895],[-1.412,.903],[-.9,.891],[-.2,.887],[.5,.892],[1.0,.902],[1.412,.910],[1.9,.900],[2.25,.874],[coda,.836]])
  const S={naso,coda,axles,R,Ra,ya,quadro,track:.803,punta:{len:.66,n:2.40},fondo:{len:.42,n:2.8},passo:.027,fitto:.016,cella:.056}
  S.sotto=liscia([[naso,.205],[-2.25,.178],[-2.05,.160],[1.9,.160],[2.25,.205],[coda,.292]])
  S.cinta=dolce([[naso,.706],[-2.30,.738],[-2.15,.770],[-1.85,.818],[-1.412,.862],[-1.0,.892],[-.5,.911],[0,.925],[.6,.944],[1.2,.972],[1.7,1.002],[2.2,1.026],[coda,1.030]])
  S.alto=dolce([[naso,.728],[-2.30,.774],[-2.15,.812],[-1.85,.870],[-1.412,.931],[-1.1,.965],[-.9,.972],[-.5,.956],[0,.953],[.6,.974],[1.2,1.010],[1.55,1.042],[1.8,1.060],[2.1,1.069],[2.35,1.077],[coda,1.080]])
  S.cresta=2.2;S.spalla={w:z=>mix(.080,.052,smoothstep(-1.15,-.6,z)),h:z=>mix(.066,.058,smoothstep(-1.15,-.6,z))}
  // One crease from the lamp through both handles to the tail, one low on the doors that climbs towards the rear wheel.
  S.riga=z=>.788+.034*z;S.sasso=z=>.365+.100*smoothstep(-1.0,1.10,z)
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.62,(y-ya-.24)*1.0);b+=(k?.015:.010)*(1-smoothstep(.08,.46,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),y1=S.riga(z),y2=S.sasso(z),porta=smoothstep(-1.02,-.70,z)*smoothstep(1.04,.74,z),viva=smoothstep(-2.12,-1.72,z)*smoothstep(2.44,2.16,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.10,.31,viva)*u+.6*u*u}
    else{const t=min(1,max(0,(y-y2)/(y1-y2))),g=y1-y;x-=viva*.0074*(1-exp(-g/.040))*exp(-g/.26);x+=.0070*4*t*(1-t)-.006*(1-t)-mix(.05,0,viva)*(1-t)*.1
      if(y<y2){const d=y2-y,q=min(1,d/(y2-yb));x-=porta*.028*(1-exp(-d/.040))*(1-.35*smoothstep(.10,.24,d))+.050*pow(q,2.4)}}
    return x+gonfio(z,y)}
  S.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:24,spalla:8,tetto:46}
  S.F={zona:.62,arco:.0,f:viso([[.16,.15],[.215,.074],[.27,.032],[.34,.008],[.42,0],[.51,.004],[.575,.014],[.63,.027],[.68,.045],[.715,.070],[.745,.120],[.775,.20],[.82,.36]])}
  S.B={zona:.44,arco:.0,f:viso([[.20,.17],[.27,.085],[.35,.030],[.42,.007],[.50,0],[.59,.003],[.645,.014],[.69,.036],[.75,.046],[.84,.048],[.92,.042],[.99,.030],[1.025,.028],[1.050,.040],[1.070,.072],[1.09,.13]])}
  S.gobba=(x,z)=>{const c=mix(.545,.400,smoothstep(-1.05,-2.25,z)),t=(x-c)/.062;return (.0100*(1-soffice(-.6,1.2,t))-.0026*exp(-((t+1.2)**2)*1.2))*soffice(-2.32,-1.88,z)*soffice(-.66,-1.12,z)}
  S.tetto={n:[18,10,58,18],yE:dolce([[-.33,1.325],[-.10,1.371],[.15,1.392],[.50,1.389],[.80,1.363],[1.05,1.320],[1.2,1.287]]),
    colmo:dolce([[-.33,1.361],[-.10,1.417],[.15,1.443],[.50,1.441],[.80,1.413],[1.05,1.366],[1.2,1.331]]),
    base:{zf:-1.100,bf:.265,r:.085,w:dolce([[-1.10,.742],[-.6,.788],[.1,.805],[.7,.802],[1.2,.776],[1.55,.730],[1.9,.664]]),zr:1.865,br:.105,rr:.13},
    tetto:{zf:-.275,bf:.125,r:.07,w:dolce([[-.33,.556],[0,.590],[.5,.596],[.9,.568],[1.1,.538]]),zr:1.030,br:.050,rr:.085},
    curva:[[.020,.028],[.018,.024],[.012,.020]],orlo:[.12,.040,.06],radice:(z,t)=>.004+.044*smoothstep(1.15,1.52,z)*(1-smoothstep(1.76,1.84,z)),righe:{vetro:18,orlo:8,tetto:12}}
  return S
}
// Nineteen inches: ten blades, turned bright, leaning like the paddles of a lake steamer.
function ruotaOtsego(S,lite){
  const w=new Mesh(),rim=.2560,hw=.1175,n=10,nq=PI/n,xf=hw*.80,r1=rim-.0225,piega=r=>.17*smoothstep(.075,.235,r)
  const X=(r,q)=>{const k=smoothstep(.04,rim-.014,r);return mix(xf-.024,xf+.003,pow(k,.8))+.0050*sin(PI*min(1,max(0,(r-.06)/.17)))-.008*smoothstep(.056,.036,r)-.0024*smoothstep(.09,.15,r)*(1+cos(n*(q-piega(r))))/2}
  gomma(w,{R:S.R,rim,hw,lite,passi:72,profondo:.0072,taglio:.15,spalla:.89,inclina:.26})
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=8,tra=(a,b,qa,qb,rr=.007)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,rr,3))}
  const ms=r=>mix(.0142,.0118,smoothstep(.09,.22,r))/r,finestra=tra(.084,r1,r=>-nq+ms(r)+piega(r),r=>nq-ms(r)+piega(r),.0070),gira_=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),f1=gira_(finestra,2*nq),f2=gira_(finestra,-2*nq),vuoto=p=>min(finestra(p[1],p[2]),f1(p[1],p[2]),f2(p[1],p[2]))
  const L=lite?2:4,foro=(r,m,pr)=>({livelli:[{d:r*2.2,h:0,s:0},{d:r*1.9,h:-.0011,s:.4},...tasca({r,prof:.020,n:lite?1:3}).livelli.slice(0,L).map(l=>({...l,h:l.h-.0011})),{d:-.0030,h:-pr}],bande:[{},{m},{m},...Array(L-1).fill({m}),{m:54,buio:.75},{m:-1}]})
  razze(w,{n,r0:.031,r1:rim-.0130,X,m:53,lite,nr:14,nq:12,tagli:[{sd:vuoto,...foro(.0026,54,.034)}]})
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.002,rim-.0140],[-hw*.40,rim-.031],[-hw*.84,rim-.014],[-hw*.90,rim-.004]],54,seg,{verso:dentro,buio:.6})
  tornio(w,[[xf-.0026,rim-.0165],[hw*.80,rim-.0132],[hw*.845,rim-.0110],[hw*.90,rim-.0060],[hw*.930,rim-.0005],[hw*.935,rim+.005],[hw*.918,rim+.0086],[hw*.875,rim+.0088]],k=>k<2?54:53,lite?56:110,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=.164,xd=-.002
  tornio(w,[[xd-.026,rd],[xd-.0165,rd],[xd-.0165,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.0095,rd-.012],[xd-.0095,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.094],[xd-.001,.0925],[xd+.030,.0900],[xd+.034,.086],[xd+.034,0]],k=>k<5?17:30,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  for(let k=0;k<5;k++){const q=2*PI*(k+.5)/5,y=.0572*cos(q),z=.0572*sin(q),x0=X(.0572,0);calicione(w,x0,y,z,[[.0150,.0003],[.0140,-.0008],[.0132,-.012],[0,-.012]],54,lite?10:18)
    telo(w,lite?6:12,3,(u,v)=>{const a=2*PI*u,i=round(v*3),rr=[.0102,.0100,.0062,0][i]*(i<2&&!lite?1-.06*(1-abs(cos(3*a))):1);return [x0-.012+[0,.0115,.0145,.0149][i],y+rr*cos(a),z+rr*sin(a)]},5,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
  tornio(w,[[X(.033,0)-.010,.0325],[X(.033,0)+.0002,.0318],[X(.033,0)+.0012,.0300],[X(.033,0)+.0016,.0220],[X(.033,0)+.0018,0]],k=>k<2?53:54,lite?24:44)
  if(!lite){const xc=X(.033,0)+.0018;for(const o of [-.0046,.0046])sweep(w,Array.from({length:15},(_,k)=>{const t=k/7-1;return {p:[xc,o+.0032*sin(t*PI*1.05),-t*.0165],n:[1,0,0]}}),[[-.0006,-.0021],[.0010,-.0013],[.0010,.0013],[-.0006,.0021]],53)
    {const q=.62,r=rim-.0190;tube(w,[xf-.006,r*cos(q),r*sin(q)],[xf+.017,(r-.012)*cos(q),(r-.012)*sin(q)],.0038,3,{seg:12});tube(w,[xf+.017,(r-.012)*cos(q),(r-.012)*sin(q)],[xf+.026,(r-.0165)*cos(q),(r-.0165)*sin(q)],.0046,3,{seg:12})}}
  return w
}
export function berlina({lite=false}={}){
  const S=otsegoSpec(),{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3
  const davanti=p=>p[2]<-1.5,dietro=p=>p[2]>1.80,F=fugaQ(lite,{w:.0036}),T=o=>tasca({n:n3,...o}),[za,zp]=S.axles
  // ---- the black foot of the body: a blade under the nose, thin sills, a broad diffuser behind
  const alto=p=>{const z=p[2];return z<0?mix(.224,.250,smoothstep(-1.95,-2.25,z)):mix(.224,.384+.050*soffice(.74,.62,p[0]),smoothstep(1.78,2.16,z))},fascia=p=>p[1]-alto(p)
  lin(tub,{sd:fascia,zona:p=>p[1]>S.sotto(p[2])+.003&&p[1]<.50,forza:p=>smoothstep(.0,.040,p[1]-S.sotto(p[2])),
    livelli:lite?[{d:.0015,h:0,s:0},{d:0,h:-.003},{d:-.0015,h:-.0015},{d:-.030,h:.002,s:0}]:[{d:.0100,h:0,s:0},{d:.0026,h:0,s:0},{d:.0018,h:-.0009},{d:.0012,h:-.0052},{d:-.0012,h:-.0052},{d:-.0017,h:-.0030},{d:-.0036,h:-.0006,s:-.6},{d:-.011,h:.0012,s:-.06},{d:-.034,h:.0020,s:0}],
    bande:lite?[{},{m:3,buio:.5},{m:26},{m:26},{m:26}]:[{},{},{},{m:3,buio:.45},{m:3,buio:.3},{m:26,buio:.6},{m:26},{m:26},{m:26},{m:26}]})
  const P=sonde(tub)
  archiQ(tub,S,fine,{r:.0060,dentro:.050,m:0})
  // ---- nose: a slim black band that joins the lamps, under it a broad mouth, tall slits at the corners
  const bocca=poligono(tondi(doppio([[0,.268],[.575,.268],[.646,.322],[.604,.488],[.560,.528],[0,.528]]),.020)),banda=poligono(tondi(doppio([[0,.624],[.052,.624],[.092,.640],[.447,.640],[.447,.681],[.092,.681],[.052,.697],[0,.697]]),.006)),presa=poligono(tondi([[.716,.548],[.768,.566],[.812,.318],[.750,.300]],.012))
  const occhi=tondi([[.458,.640],[.528,.612],[.800,.634],[.94,.690],[.94,.744],[.850,.744],[.655,.708],[.458,.682]],.010),faro=poligono(occhi),lf=p=>rmax(.010,faro(p[0],p[1]),p[2]+1.985-.55*(p[1]-.69))
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:davanti,asse:A,livelli:lite?[{d:.013,h:0,s:0},{d:.012,h:.002},{d:.002,h:.0024,s:0},{d:0,h:0},{d:-.0005,h:-.050}]:[{d:.0165,h:0,s:0},{d:.0142,h:-.0012},{d:.0138,h:-.0042},{d:.0130,h:-.0042},{d:.0126,h:.0006},{d:.0106,h:.0030,s:-.35},{d:.0044,h:.0038,s:0},{d:.0014,h:.0022,s:1.1},{d:0,h:-.0012},{d:-.0006,h:-.056}],
    bande:lite?[{},{m:2},{m:2},{m:2},{m:2,buio:.5},{m:67,buio:.7}]:[{},{},{m:3,buio:.4},{m:3,buio:.3},{m:2,buio:.6},{m:2},{m:2},{m:2},{m:2},{m:2,buio:.45},{m:67,buio:.75}]})
  const piatta=m=>({livelli:lite?[{d:.0010,h:0,s:0},{d:0,h:-.003},{d:-.0008,h:0,s:0}]:[{d:.0010,h:0,s:0},{d:0,h:-.003},{d:-.0008,h:-.0004},{d:-.0032,h:.0008,s:0}],bande:lite?[{},{m:3,buio:.5},{m,buio:.8},{m}]:[{},{m:3,buio:.5},{m,buio:.8},{m},{m}]})
  lin(tub,{sd:p=>banda(p[0],p[1]),zona:p=>p[2]<-1.95&&p[1]>.56,asse:A,...piatta(2)})
  lin(tub,{sd:p=>presa(p[0],p[1]),zona:p=>p[2]<-1.70&&p[0]>.5,asse:A,...T({r:.010,prof:.060,muro:3,m:3,buio:.4,sfondo:.5})})
  lin(tub,{sd:lf,zona:p=>p[2]<-1.80&&p[1]>.52,...lite?T({r:.0030,prof:.044,muro:57,m:57,sfondo:.7}):lenteQ({prof:.050})})
  // ---- tail: one band of light from side to side, the plate in the lid
  const fan=tondi([[.398,.898],[.555,.884],[.660,.828],[.95,.806],[.95,.964],[.800,.980],[.398,.956]],.012),fanale=poligono(fan),lampo=p=>rmax(.016,fanale(p[0],p[1]),2.176-.42*(p[1]-.88)-p[2]),riga2=poligono(tondi(doppio([[0,.898],[.386,.898],[.386,.955],[0,.955]]),.004))
  lin(tub,{sd:lampo,zona:p=>p[2]>1.98&&p[1]>.72,...lite?T({r:.0030,prof:.022,muro:57,m:57,sfondo:.8}):lenteQ({prof:.030})})
  lin(tub,{sd:p=>riga2(p[0],p[1]),zona:p=>p[2]>2.1&&p[1]>.8,asse:B,...piatta(2)})
  const incavo=poligono(tondi(doppio([[0,.676],[.296,.676],[.324,.706],[.324,.842],[.300,.866],[0,.866]]),.020)),catad=poligono(tondi([[.650,.470],[.650,.452],[.796,.456],[.796,.474]],.005)),sbocco=poligono(tondi([[.446,.312],[.606,.312],[.622,.392],[.430,.392]],.016))
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:dietro,asse:B,...T({r:.010,prof:.020,muro:0,m:0,sfondo:.85,buio:.8})})
  lin(tub,{sd:p=>catad(p[0],p[1]),zona:p=>p[2]>2.0&&p[1]<.6,asse:B,...T({r:.002,prof:.003,muro:2,m:7,sfondo:1})})
  lin(tub,{sd:p=>sbocco(p[0],p[1]),zona:p=>p[2]>2.0&&p[1]<.45,asse:B,...T({r:.007,prof:.060,muro:3,m:3,buio:.4,sfondo:.4})})
  // ---- doors, bonnet, boot lid, bumper seams
  const porte=poligono(tondi([[-.905,1.5],[-.893,.78],[-.882,.52],[-.866,.36],[-.832,.240],[.800,.236],[.826,.36],[.838,.52],[.878,.640],[.962,.735],[1.058,.812],[1.104,.92],[1.20,1.5]],.05))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>(p[2]<-.6&&p[1]>.86?.7675:.6)&&p[1]>.228&&p[2]>-1.10&&p[2]<1.36,...F})
  lin(tub,{sd:p=>p[2]-.155,zona:p=>p[0]>.6&&p[1]>.236&&abs(p[2]-.155)<.1,forza:p=>smoothstep(.242,.250,p[1]),...F})
  const xs=liscia([[-2.39,.640],[-2.25,.664],[-2.1,.696],[-1.9,.732],[-1.7,.754],[-1.4,.769],[-1.0,.768],[-.5,.760]]),cof=p=>rmax(.060,.7160+.026*smoothstep(.30,.66,p[0])-p[1],p[0]-xs(p[2])),pz=x=>-1.145+.2288*(x/.735)**2
  lin(tub,{sd:cof,zona:p=>p[2]<pz(p[0])&&p[1]>.60,...F})
  calataQ(lin,tub,pz,.7675,-.831)
  const xl=p=>mix(.700,.668,smoothstep(1.95,2.42,p[2]))-.022*smoothstep(.95,.66,p[1]),pz2=x=>1.915-.112*(x/.67)**2,baule=p=>rmax(.040,p[0]-xl(p),.640-p[1],pz2(p[0])-p[2])
  lin(tub,{sd:baule,zona:p=>p[2]>1.66&&p[1]>.60,...F})
  const retta=(z1,y1,z2,y2)=>{const l=hypot(z2-z1,y2-y1);return p=>((p[1]-y1)*(z2-z1)-(p[2]-z1)*(y2-y1))/l},fuori_=f=>p=>smoothstep(-.004,.001,f(p)),arco=(p,za)=>vano(S,p[2],p[1],za,.006)
  lin(tub,{sd:retta(-1.772,.505,-2.000,.690),forza:p=>fuori_(lf)(p)*smoothstep(.0,.008,arco(p,za)),zona:p=>p[0]>.6&&p[1]>.48&&p[1]<.694&&p[2]>-2.03&&p[2]<-1.70,...F})
  lin(tub,{sd:retta(1.768,.520,2.140,.838),forza:p=>fuori_(lampo)(p)*smoothstep(.0,.008,arco(p,zp)),zona:p=>p[0]>.6&&p[1]>.49&&p[1]<.845&&p[2]>1.70&&p[2]<2.20,...F})
  // ---- handles
  const zM=[-.020,.872],yM=z=>S.riga(z)+.0225
  if(!lite)for(const z of zM)lin(tub,{sd:conca(z-.002,yM(z)-.003,.100,.0285),zona:p=>p[0]>.6&&abs(p[2]-z)<.18,livelli:[{d:.0025,h:0,s:0},{d:-.0015,h:-.0016,s:.85},{d:-.0110,h:-.0110,s:.75},{d:-.0225,h:-.0165,s:.25}],bande:[{},{},{buio:.85},{buio:.7},{buio:.6}]})
  // ---- glass: two doors and a long pointed pane in the leaning rear post
  const zB=y=>.155+.060*(y-.95),zC=y=>1.066-.46*(y-.95),kc=.908,pinnaC=poligono(tondi([[-1.9,.7],[1.335,.7],[1.395,.982],[1.548,1.020],[1.560,1.038],[.870,1.345],[.80,1.60],[-1.9,1.60]],.026))
  const nera=(p,a)=>rmax(.02,pinnaC(p[2],p[1]),.030-a[0],.026-a[2],.0025-a[3]),v1=(p,a)=>rmax(.022,.054-a[0],.052-a[2],p[2]-zB(p[1])+.038,.014-a[3]),v2=(p,a)=>rmax(.022,zB(p[1])+.038-p[2],.052-a[2],(p[2]-zC(p[1]))*kc,pinnaC(p[2],p[1])+.026,.014-a[3]),v3=(p,a)=>rmax(.014,(zC(p[1])+.056-p[2])*kc,pinnaC(p[2],p[1])+.026,.052-a[2],.014-a[3])
  const par=(p,a)=>rmax(.05,a[0]+.034,.036-a[2],.012-a[3]),lun=(p,a)=>rmax(.06,.064-a[1],.040-a[2],.030-a[3]),lato=(p,a)=>p[0]>.3&&a[1]<.02
  const intero=cap.copia()
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<.05,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:51},{m:51}]})
  lin(cap,{sd:v1,zona:(p,a)=>lato(p,a)&&p[2]<.4,...vetroQ({lite,telaio:51})});lin(cap,{sd:v2,zona:(p,a)=>lato(p,a)&&p[2]>-.1&&p[2]<1.35,...vetroQ({lite,telaio:51})});lin(cap,{sd:v3,zona:(p,a)=>lato(p,a)&&p[2]>.7,...vetroQ({lite,telaio:51,frit:lite?0:.014})});sfuma(cap,v3,.0065,.014)
  piedeQ(lin,cap);lin(cap,{sd:par,zona:(p,a)=>p[2]<.2,...vetroQ({lite,frit:lite?0:.036})});sfuma(cap,par,.0065,.036)
  lin(cap,{sd:lun,zona:(p,a)=>p[2]>.8&&a[1]>-.1,...vetroQ({lite,frit:lite?0:.034})});sfuma(cap,lun,.0065,.034)
  lin(cap,{sd:(p,a)=>rmax(.03,.012-a[0],.010-a[2],(p[2]-zC(p[1])-.030)*kc),zona:(p,a)=>p[0]>.3&&p[2]<1.35&&a[1]<-.1,...F});lin(cap,{sd:p=>(p[2]-zB(p[1]))*.998,zona:(p,a)=>p[0]>.3&&abs(p[2]-zB(p[1]))<.1&&a[2]>.008,forza:p=>1,...F})
  // the roof: a dark pane in two halves between two ditches
  const xd=z=>S.tetto.tetto.w(z)-.044,cielo=poligono(tondi(doppio([[0,-.176],[.400,-.150],[.448,-.105],[.456,.30],[.440,.690],[.400,.730],[0,.738]]),.030))
  lin(cap,{sd:p=>p[0]-xd(p[2]),zona:(p,a)=>p[1]>1.22&&p[2]>-.22&&p[2]<1.02&&a[2]<-.004&&abs(p[0]-xd(p[2]))<.07,forza:p=>smoothstep(-.20,-.12,p[2])*smoothstep(1.00,.93,p[2]),livelli:[{d:.0075,h:0,s:0},{d:.0048,h:-.0014},{d:.0042,h:-.0055},{d:-.0042,h:-.0055},{d:-.0048,h:-.0014},{d:-.0075,h:0,s:0}],bande:[{},{},{m:3,buio:.6},{m:40,buio:.55},{m:3,buio:.6},{},{}]})
  lin(cap,{sd:p=>cielo(p[0],p[2]),zona:(p,a)=>p[1]>1.25&&a[2]<-.02,asse:[0,1,0],livelli:lite?[{d:.0015,h:0,s:0},{d:0,h:-.004},{d:-.0015,h:0,s:0}]:[{d:.0060,h:0,s:0},{d:.0026,h:-.0010},{d:.0020,h:-.0050},{d:-.0020,h:-.0050},{d:-.0025,h:-.0006},{d:-.0060,h:.0004,s:0}],bande:lite?[{},{m:3,buio:.5},{m:2},{m:2}]:[{},{},{m:3,buio:.6},{m:40,buio:.5},{m:2,buio:.8},{m:2},{m:2}]})
  if(!lite)lin(cap,{sd:p=>p[2]-.262,zona:(p,a)=>p[1]>1.3&&p[0]<.450&&abs(p[2]-.262)<.08,...fuga({w:.0032,r:.0014,prof:.005,n:1})})
  filetto(mesh,intero,nera,-.0075,(p,a)=>p[0]>.3&&a[1]<.05&&a[0]>.044&&(p[2]<1.33?a[3]<.09:p[1]<1.020),[[-.002,-.0062],[.0030,-.0058],[.0046,-.0030],[.0046,.0030],[.0030,.0058],[-.002,.0062]],50,{passo:lite?.09:.035})
  {const cam=poligono(tondi(doppio([[0,-.420],[.085,-.420],[.100,-.370],[.072,-.200],[0,-.200]]),.014));lin(cap,{sd:(p,a)=>max(cam(p[0],p[2]),.0475-a[2]),zona:p=>p[1]>1.10&&p[2]<-.15&&p[0]<.3,...taglia(2)})
    if(!lite){const h=Q.sopra(0,-.372);if(h)disco(mesh,Q.sopra,0,-.372,[[.0125,-.0042],[.0116,-.0036],[.0070,-.0037],[0,-.0036]],56,{seg:18})}}
  tub.raddoppia();const carico=poligono(tondi([[1.560,.945],[1.560,.822],[1.690,.822],[1.690,.945]],.030)),gancio=y=>poligono(tondi([[.330,y+.050],[.330,y],[.380,y],[.380,y+.050]],.010))
  lin(tub,{sd:p=>carico(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.45&&p[2]<1.80&&p[1]>.76&&p[1]<1.0,...F})
  if(!lite)for(const [d,g] of [[davanti,gancio(.558)],[dietro,gancio(.500)]])lin(tub,{sd:p=>g(p[0],p[1]),zona:p=>p[0]>.25&&p[0]<.46&&d(p)&&p[1]<.66&&p[1]>.42,...fuga({w:.0022,r:.0016,prof:.006,n:1})})
  const da=mesh.idx.length;tub.in(mesh,{specchio:false});const lam=[da,mesh.idx.length];cap.in(mesh);const L=!lite,Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f()
  if(L){
    stacca(mesh,lam,'lampF',[57],c=>c[2]<-1.6&&c[1]>.58,{lati:1,guscio:1});stacca(mesh,lam,'lampR',[57],c=>c[2]>1.9&&c[1]>.75,{lati:1,guscio:1,dir:1})
    stacca(mesh,lam,'grille',[2,67],c=>c[2]<-1.6&&c[1]>.250&&c[1]<.548&&abs(c[0])<.670,{dietro:m=>m===67?68:3,fondo:.012})
    for(const s of [-1,1]){pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.690,.672),[.120,.026,.030],.058),1);pezzo(mesh,'lampR',()=>scatola(mesh,s,P.dietro(.760,.890),[.080,.044,.026],.040),1)}
    pezzo(mesh,'under',()=>sottocoppa(mesh,S,.58,-2.16,-1.36))
  }
  vaniQ(mesh,S,lite);sotto(mesh,S,lite,{x:.490,y:.300,tubi:1})
  // ---- grille: seven fins, each a little shorter towards the bottom edge of the light, three of them with a bright lip
  Z('grille',()=>{for(let k=0;k<7;k++){const y=.294+k*.0335,x1=largoA(bocca,y)-.002,o=-.010-.0022*k;due(mesh,P.davanti,tratto([0,y],[x1,y],lite?7:30),lite?lama(.034,.0080,lite):[[-.042,-.0030],[-.012,-.0052],[-.0022,-.0044],[0,-.0010],[-.0006,.0030],[-.012,.0046],[-.042,.0032]],51,o)
      if(L&&k>3)due(mesh,P.davanti,tratto([.070,y-.0010],[x1-.012,y-.0010],28),[[-.0016,-.0016],[.0014,-.0012],[.0018,0],[.0014,.0012],[-.0016,.0016]],50,o+.0004)}
    const h=P.davanti(0,.480);if(h)rbox(mesh,[0,.480,h.p[2]+.016],[.052,.034,.012],2,{e:.18,seg:lite?[10,5]:[24,10]})})
  stemmaMohawk(mesh,(x,y)=>alza(P.davanti(x,y),.0105),[0,.6605],.98,-1,lite,.024)
  // the light line across the nose, broken by the badge
  due(mesh,P.davanti,tratto([.066,.6480],[.440,.6485],lite?8:22),[[-.004,-.0026],[.0014,-.0024],[.0022,0],[.0014,.0024],[-.004,.0026]],10,.0004)
  // blades in the slits at the corners
  for(const [a,b] of [[[.742,.548],[.778,.318]],[[.762,.552],[.800,.330]]])due(mesh,P.davanti,tratto(a,b,lite?4:10),lama(.030,.0050,lite),51,-.016)
  // ---- lamps: three lenses in a row, the light guide under them, amber along the upper edge
  Z('lampF',()=>{
    for(const s of [-1,1])for(const [x,y,r] of [[.552,.6620,.0180],[.628,.6680,.0180],[.704,.6750,.0170]]){const h=P.davanti(s*x,y);if(h)modulo(mesh,[s*x,y,h.p[2]+.026],r,{lite,sx:1.45})}
    const guida=[...tratto([.470,.6760],[.474,.6485],lite?3:5),...tratto([.474,.6485],[.532,.6235],lite?3:6).slice(1),...tratto([.532,.6235],[.796,.6455],lite?6:16).slice(1),...tratto([.796,.6455],[.892,.6900],lite?3:7).slice(1)]
    due(mesh,P.davanti,guida,[[-.014,-.0042],[-.001,-.0040],[.0022,-.0026],[.0030,0],[.0022,.0026],[-.001,.0040],[-.014,.0042]],10,-.0075)
    due(mesh,P.davanti,tratto([.690,.7040],[.888,.7330],lite?6:12),[[-.012,-.0040],[0,-.0036],[.0016,0],[0,.0036],[-.012,.0040]],13,-.0090)
    if(L)due(mesh,P.davanti,tratto([.484,.6860],[.735,.7000],14),[[-.030,-.0012],[-.004,-.0018],[-.003,0],[-.004,.0018],[-.030,.0012]],55,-.0100)},1)
  // ---- tail lamps: a line of light along the top, waves under it, two of them the brake
  const onda=(x0,x1,y,k,n)=>Array.from({length:n+1},(_,i)=>{const x=mix(x0,x1,i/n);return [x,y+.0034*sin((x-.60)*k)*smoothstep(x0,x0+.05,x)]})
  Z('lampR',()=>{
    const Lp=k=>xl([0,k,9]);for(const q of spezza([...tratto([.408,.9385],[.800,.9560],lite?7:19),[.826,.9555],[.850,.9530]],Lp,lite))due(mesh,P.dietro,q,[[-.012,-.0046],[-.0004,-.0044],[.0010,-.0030],[.0012,0],[.0010,.0030],[-.0004,.0044],[-.012,.0046]],9,-.0070)
    for(const [x0,y,m] of [[.595,.9180,9],[.622,.8960,8],[.690,.8740,9],[.700,.8520,8]])for(const q of spezza(onda(x0,.852,y,62,lite?12:40),Lp,lite))due(mesh,P.dietro,q,[[-.012,-.0050],[0,-.0046],[.0012,-.0030],[.0012,.0030],[0,.0046],[-.012,.0050]],m,-.0095)
    const nr=lite?1:22;for(const s of [-1,1])telo(mesh,lite?6:nr*2,1,(u,v)=>{const y=mix(.8260,.9300,v),x=mix(mix(.688,.560,v),.8460,u),h=P.dietro(s*x,y),k=lite?0:.0011*(1-abs((u*nr%1)*2-1));return h?alza(h,-.0190+k).p:[s*x,y,2.2]},7,{verso:[0,0,1]})
    due(mesh,P.dietro,tratto([.418,.9150],[.560,.9060],lite?4:9),listello(.0042,.0066,.0018),10,-.0120)
    due(mesh,P.dietro,tratto([.700,.8345],[.846,.8300],lite?4:9),[[-.010,-.0038],[.0002,-.0036],[.0012,0],[.0002,.0036],[-.010,.0038]],13,-.0110)
    {const L_=k=>xl([0,k,9]),y0=.8375,y1=.9670;due(mesh,P.dietro,tratto([L_(y0),y0],[L_(y1),y1],lite?4:12),lite?[[-.020,-.0058],[.0002,-.0058],[-.0030,0],[.0002,.0058],[-.020,.0058]]:[[-.026,-.0060],[-.0010,-.0060],[.0003,-.0052],[.0003,-.0030],[-.0010,-.0020],[-.0120,-.0018],[-.0120,.0018],[-.0010,.0020],[.0003,.0030],[.0003,.0052],[-.0010,.0060],[-.026,.0060]],2,.0002)}},1)
  due(mesh,P.dietro,tratto([0,.9385],[.380,.9385],lite?8:26),[[-.004,-.0032],[.0012,-.0030],[.0020,0],[.0012,.0030],[-.004,.0032]],9,.0004)
  nome(mesh,'MOHAWK',.0190,(x,y)=>alza(P.dietro(x,y),.0008),0,.9150,50,{passo:1.15,peso:.088,t:.0024});nome(mesh,'OTSEGO',.0190,P.dietro,.500,.796,50,{passo:.36,peso:.095,t:.0028});nome(mesh,'AWD',.0190,P.dietro,-.520,.796,50,{passo:.36,peso:.095,t:.0028})
  const zf=P.davanti(0,.384),zr=P.dietro(0,.766);Z('plateF',()=>targa(mesh,.384,zf.p[2]-.012,-1));Z('plateR',()=>targa(mesh,.764,zr.p[2]-.008,1))
  due(mesh,P.dietro,tratto([0,.8620],[.262,.8620],lite?8:16),[[-.018,-.0050],[.003,-.0050],[.0058,-.0030],[.0062,.0018],[.0040,.0046],[-.018,.0050]],2,.0004)
  for(const s of [-1,1])Z(s<0?'tipL':'tipR',()=>{const zc=P.dietro(s*.526,.352)?.p[2]??2.42;scaricoQ(mesh,s*.526,.352,zc-.16,zc+.002,.0300,{lite,sx:2.20,n:3.4})})
  // the diffuser's three fins
  for(const x of [0,.150,.300]){const f=s=>{const h=P.dietro(s*x,.350);if(h)rbox(mesh,[s*x,.346,h.p[2]-.022],[.0046,.036,.034],26,{e:.35,seg:lite?[8,4]:[12,8]})};f(1);if(x)f(-1)}
  sensori(mesh,P.davanti,-1,[[.250,.578],[.690,.590]],lite);sensori(mesh,P.dietro,1,[[.250,.560],[.700,.560]],lite)
  // ---- mirrors, wipers, handles, aerial, high brake lamp
  const mir=Z('mirror',()=>specchioQ(mesh,(z,y)=>P.lato(z,y),{z:-.690,y:.912,su:.052,lite}),1)
  Z('wiperL',()=>tergi(mesh,Q.sopra,[.06,-1.073],[-.60,-.868],51));Z('wiperR',()=>tergi(mesh,Q.sopra,[.585,-.892],[-.065,-1.045],51));if(L)minuzie(mesh,P,[.34,-1.128],[0,.8425])
  for(const z of zM)manigliaQ(mesh,(z,y)=>P.lato(z,y),z,yM(z)+.001,{lite})
  Z('aerial',()=>pinna(mesh,Q,.790,{lite}))
  telo(mesh,lite?4:14,1,(u,v)=>{const x=mix(-.150,.150,u),z=mix(1.128,1.112,v),h=Q.sopra(x,z);return h?alza(h,-.0034).p:[x,1.33,z]},8,{verso:[0,1,1]})
  if(L)bollini(mesh,Q.sopra,[-.590,-.815])
  const wm=ruotaOtsego(S,lite),parts=finitoQ(mesh,wm,S,lite,P)
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.443,lip:1.385,hatch:1.88,cowl:-1.070,yCowl:.972,start:-.22,end:1.04}),cofano:[.620,.769,.048,.424],luogo:[.945,.14,1.00,-.56,1.375,.720],tergi:[[.06,.985,-1.073,-.60,.965,-.868],[.585,.967,-.892,-.065,.985,-1.045]]},rim:[.2560,.1175,5],calipers:true,pinze:15}
}
// ================================================================ Thorne Breakneck
// Sports coupe with the engine in front: 4.79 m long, 1.89 wide, 1.39 high, wheelbase 2.857, 275/30R20. Named after the mountain with the road in its face.
function breakneckSpec(){
  const naso=-2.290,coda=2.504,R=.340,axles=[-1.4285,1.4285],Ra=.374,ya=.352,quadro=2.06
  const W=dolce([[naso,.842],[-2.05,.894],[-1.75,.922],[-1.4285,.926],[-1.0,.900],[-.5,.878],[0,.871],[.5,.880],[1.0,.912],[1.4285,.934],[1.85,.920],[2.2,.884],[coda,.834]])
  const S={naso,coda,axles,R,Ra,ya,quadro,track:.800,punta:{len:.60,n:2.55},fondo:{len:.40,n:2.9},passo:.027,fitto:.016,cella:.050}
  S.sotto=liscia([[naso,.176],[-2.15,.150],[-1.95,.136],[1.85,.136],[2.2,.184],[coda,.270]])
  S.cinta=dolce([[naso,.680],[-2.2,.710],[-2.05,.740],[-1.75,.788],[-1.4285,.824],[-1.0,.847],[-.5,.863],[0,.879],[.6,.908],[1.1,.944],[1.5,.968],[1.9,.982],[2.3,.987],[coda,.984]])
  S.alto=dolce([[naso,.704],[-2.2,.746],[-2.05,.784],[-1.75,.840],[-1.4285,.884],[-1.1,.917],[-.85,.930],[-.5,.916],[0,.912],[.6,.938],[1.1,.978],[1.45,1.012],[1.7,1.034],[2.0,1.048],[2.3,1.061],[coda,1.067]])
  S.cresta=2.2;S.spalla={w:z=>mix(.092,.058,smoothstep(-1.15,-.5,z))+.044*smoothstep(.45,1.35,z)*(1-smoothstep(1.9,2.4,z)),h:z=>mix(.070,.058,smoothstep(-1.15,-.5,z))+.012*smoothstep(.45,1.35,z)}
  S.riga=z=>.736+.034*z+.030*smoothstep(.5,1.6,z);S.sasso=z=>.335+.120*smoothstep(-.9,1.02,z)
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*(k?.60:.70),(y-ya-(k?.26:.23))*1.0);b+=(k?.036:.020)*(1-smoothstep(.05,k?.43:.45,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),y1=S.riga(z),y2=S.sasso(z),porta=smoothstep(-1.00,-.62,z)*smoothstep(1.00,.66,z),viva=smoothstep(-2.02,-1.62,z)*smoothstep(2.42,2.10,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.10,.30,viva)*u+.6*u*u}
    else{const t=min(1,max(0,(y-y2)/(y1-y2))),g=y1-y;x-=viva*.0104*(1-exp(-g/.036))*exp(-g/.24);x+=.0070*4*t*(1-t)-.007*(1-t)-mix(.05,0,viva)*(1-t)*.1
      if(y<y2){const d=y2-y,q=min(1,d/(y2-yb));x-=porta*.034*(1-exp(-d/.040))*(1-.35*smoothstep(.10,.24,d))+.046*pow(q,2.4)}}
    return x+gonfio(z,y)}
  S.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:24,spalla:9,tetto:46}
  // A nose that leans forward like the rock over the road.
  S.F={zona:.56,arco:.0,f:viso([[.14,.17],[.19,.070],[.24,.026],[.31,.012],[.40,.012],[.50,.008],[.59,.001],[.635,0],[.665,.008],[.692,.034],[.72,.090],[.755,.18],[.80,.34]])}
  S.B={zona:.42,arco:.0,f:viso([[.18,.20],[.25,.10],[.33,.040],[.41,.010],[.49,0],[.58,.004],[.64,.018],[.69,.042],[.76,.054],[.84,.052],[.92,.040],[.97,.026],[1.005,.016],[1.035,.018],[1.056,.045],[1.08,.11]])}
  S.gobba=(x,z)=>{const c=mix(.500,.330,smoothstep(-1.0,-2.12,z)),t=(x-c)/.082;return (.0150*(1-soffice(-.6,1.2,t))-.0024*exp(-((t+1.2)**2)*1.2))*soffice(-2.22,-1.70,z)*soffice(-.56,-1.04,z)}
  S.tetto={n:[18,10,58,18],yE:dolce([[-.16,1.266],[.05,1.313],[.30,1.333],[.60,1.327],[.90,1.299],[1.14,1.260],[1.30,1.224]]),
    colmo:dolce([[-.16,1.305],[.05,1.359],[.30,1.389],[.60,1.383],[.90,1.351],[1.14,1.307],[1.30,1.269]]),
    base:{zf:-.985,bf:.270,r:.085,w:dolce([[-.98,.722],[-.5,.768],[.1,.787],[.6,.780],[1.1,.744],[1.5,.690],[1.86,.612]]),zr:1.845,br:.115,rr:.14},
    tetto:{zf:-.110,bf:.120,r:.07,w:dolce([[-.16,.546],[.1,.574],[.5,.576],[.9,.546],[1.20,.500]]),zr:1.130,br:.055,rr:.090},
    curva:[[.018,.026],[.016,.022],[.012,.020]],orlo:[.11,.038,.06],radice:(z,t)=>.004+.062*smoothstep(.88,1.36,z)*(1-smoothstep(1.73,1.82,z)),righe:{vetro:18,orlo:8,tetto:12}}
  return S
}
// Twenty inches, forged and dark: five pairs of thin spokes that open like thorns, a bright edge at the rim.
function ruotaBreakneck(S,lite){
  const w=new Mesh(),rim=.2687,hw=.1300,n=5,nq=PI/n,xf=hw*.80,r0=.074,r1=rim-.0215
  const X=(r,q)=>{const k=smoothstep(.04,rim-.014,r);return mix(xf-.040,xf+.003,pow(k,.75))+.0040*sin(PI*min(1,max(0,(r-.06)/.19)))-.008*smoothstep(.056,.036,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:74,profondo:.0066,taglio:.12,spalla:.90,inclina:.30})
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=8,tra=(a,b,qa,qb,rr=.007)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,rr,3))}
  const ap=r=>mix(.0170,.0530,smoothstep(.075,rim-.02,r))/r,ms=r=>mix(.0128,.0098,(r-.07)/.18)/r
  const largo=tra(r0,r1,r=>-nq*2+ap(r)+ms(r),r=>-ap(r)-ms(r)),stretto=tra(.112,r1,r=>-ap(r)+ms(r),r=>ap(r)-ms(r),.0050)
  const gira_=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),largo2=gira_(largo,-2*nq),grande=p=>min(largo(p[1],p[2]),largo2(p[1],p[2])),piccolo=p=>stretto(p[1],p[2])
  const L=lite?2:4,foro=(r,m,pr)=>({livelli:[{d:r*2.2,h:0,s:0},{d:r*1.9,h:-.0011,s:.4},...tasca({r,prof:.020,n:lite?1:3}).livelli.slice(0,L).map(l=>({...l,h:l.h-.0011})),{d:-.0030,h:-pr}],bande:[{},{m},{m},...Array(L-1).fill({m}),{m:54,buio:.75},{m:-1}]})
  razze(w,{n,r0:.031,r1:rim-.0130,X,m:51,lite,nr:15,nq:22,tagli:[{sd:grande,...foro(.0028,51,.040)},{sd:piccolo,...foro(.0024,51,.036)}]})
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.002,rim-.0140],[-hw*.40,rim-.033],[-hw*.84,rim-.014],[-hw*.90,rim-.004]],54,seg,{verso:dentro,buio:.6})
  tornio(w,[[xf-.0026,rim-.0160],[hw*.80,rim-.0130],[hw*.845,rim-.0108],[hw*.90,rim-.0060],[hw*.930,rim-.0005],[hw*.935,rim+.005],[hw*.918,rim+.0086],[hw*.875,rim+.0088]],k=>k<2?51:53,lite?56:110,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=.190,xd=-.008
  tornio(w,[[xd-.030,rd],[xd-.0190,rd],[xd-.0190,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.0095,rd-.012],[xd-.0095,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.108],[xd-.001,.1065],[xd+.024,.1040],[xd+.028,.098],[xd+.028,0]],k=>k<5?17:30,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  for(let k=0;k<5;k++){const q=2*PI*(k+.5)/5,y=.0560*cos(q),z=.0560*sin(q),x0=X(.0560,0);calicione(w,x0,y,z,[[.0145,.0003],[.0136,-.0008],[.0128,-.012],[0,-.012]],54,lite?10:18)
    telo(w,lite?6:12,3,(u,v)=>{const a=2*PI*u,i=round(v*3),rr=[.0100,.0098,.0060,0][i]*(i<2&&!lite?1-.06*(1-abs(cos(3*a))):1);return [x0-.012+[0,.0115,.0140,.0144][i],y+rr*cos(a),z+rr*sin(a)]},50,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
  tornio(w,[[X(.033,0)-.010,.0325],[X(.033,0)+.0002,.0318],[X(.033,0)+.0012,.0300],[X(.033,0)+.0016,.0220],[X(.033,0)+.0018,0]],k=>k<2?53:2,lite?24:44)
  if(!lite){const xc=X(.033,0)+.0019;spina(w,(u,v)=>({p:[xc,v*.0165,-u*.0165],n:[1,0,0]}),.0014,50)
    {const q=.60,r=rim-.0185;tube(w,[xf-.006,r*cos(q),r*sin(q)],[xf+.015,(r-.012)*cos(q),(r-.012)*sin(q)],.0036,3,{seg:12})}}
  return w
}
// A round badge that lies in the sheet: the point on the car's middle line, the way up along the sheet (over 2r) and what stands square on both.
const posato=(f,x,y,r)=>{const p=f(x,y).p,a=f(x,y-r).p,b=f(x,y+r).p,l=hypot(b[1]-a[1],b[2]-a[2]),t=[0,(b[1]-a[1])/l,(b[2]-a[2])/l],n=[0,t[2],-t[1]];return {p,t,n:n[2]*p[2]>0?n:n.map(v=>-v)}}
const medaglia=(mesh,{p,t,n},prof,m,seg)=>telo(mesh,seg,prof.length-1,(u,v)=>{const [r,h]=prof[round(v*(prof.length-1))],a=2*PI*u;return p.map((c,i)=>c+(i?0:r*cos(a))+t[i]*r*sin(a)+n[i]*h)},m,{chiusa:true,verso:q=>{const d=q.map((c,i)=>c-p[i]);return n.map((c,i)=>c*.02+d[i])}})
// The sign of the maker: a thorn, one upright blade with two short ones that point back from it. su(u,v) in units of its half height.
function spina(mesh,su,alto,m){
  for(const [a,b,w0,w1] of [[[0,-.95],[0,.98],.17,.02],[[-.10,-.30],[-.66,.42],.15,.02],[[.10,-.30],[.66,.42],.15,.02]]){
    const l=hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/l,(b[1]-a[1])/l],t=[-d[1],d[0]],n=8,at=(s,q)=>{const w=mix(w0,w1,s)*min(1,.35+s*6);return su(a[0]+d[0]*l*s+t[0]*w*q,a[1]+d[1]*l*s+t[1]*w*q)}
    const h0=at(.5,0);if(!h0)continue
    telo(mesh,n,4,(u,v)=>{const q=[-1,-.72,0,.72,1][round(v*4)],h=at(u,q);return h?alza(h,[0,.8,1.25,.8,0][round(v*4)]*alto).p:h0.p},m,{verso:h0.n})}
}
export function breakneck({lite=false}={}){
  const S=breakneckSpec(),{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3
  const davanti=p=>p[2]<-1.5,dietro=p=>p[2]>1.80,F=fugaQ(lite,{w:.0036}),T=o=>tasca({n:n3,...o}),[za,zp]=S.axles
  // ---- black foot: splitter, side blades, diffuser
  const alto=p=>{const z=p[2];return z<0?mix(.214,.232,smoothstep(-1.90,-2.18,z)):mix(.214,.436+.052*soffice(.74,.60,p[0]),smoothstep(1.79,2.12,z))},fascia=p=>p[1]-alto(p)
  lin(tub,{sd:fascia,zona:p=>p[1]>S.sotto(p[2])+.003&&p[1]<.56,forza:p=>smoothstep(.0,.040,p[1]-S.sotto(p[2])),
    livelli:lite?[{d:.0015,h:0,s:0},{d:0,h:-.003},{d:-.0015,h:.006},{d:-.030,h:.012,s:0}]:[{d:.0100,h:0,s:0},{d:.0026,h:0,s:0},{d:.0018,h:-.0009},{d:.0012,h:-.0052},{d:-.0012,h:-.0052},{d:-.0018,h:.0030},{d:-.0042,h:.0086,s:-.7},{d:-.013,h:.0130,s:-.18},{d:-.040,h:.0150,s:0}],
    bande:lite?[{},{m:3,buio:.5},{m:51},{m:51},{m:51}]:[{},{},{},{m:3,buio:.45},{m:3,buio:.3},{m:51,buio:.6},{m:51},{m:51},{m:51},{m:51}]})
  const P=sonde(tub)
  archiQ(tub,S,fine,{r:.0060,dentro:.050,m:0})
  // ---- nose: one low mouth with six corners, a deep triangular duct on each side, slim lamps that end in a thorn
  const bocca=poligono(tondi(doppio([[0,.262],[.330,.262],[.436,.360],[.402,.520],[.366,.552],[0,.552]]),.016)),canale=poligono(tondi([[.520,.292],[.548,.270],[.800,.304],[.800,.520],[.764,.538],[.500,.392]],.016))
  const occhi=tondi([[.452,.618],[.520,.590],[.815,.618],[.94,.690],[.94,.734],[.850,.722],[.640,.682],[.452,.668]],.010),faro=poligono(occhi),lf=p=>rmax(.010,faro(p[0],p[1]),p[2]+1.830-.60*(p[1]-.68))
  const cornice=(m,r=1)=>({livelli:lite?[{d:.012*r,h:0,s:0},{d:.010*r,h:.002},{d:.002,h:.0024,s:0},{d:0,h:0},{d:-.0005,h:-.050}]:[{d:.0140*r,h:0,s:0},{d:.0120*r,h:-.0012},{d:.0116*r,h:-.0040},{d:.0108*r,h:-.0040},{d:.0104*r,h:.0004},{d:.0088*r,h:.0024,s:-.35},{d:.0040,h:.0030,s:0},{d:.0014,h:.0018,s:1.1},{d:0,h:-.0012},{d:-.0006,h:-.058}],
    bande:lite?[{},{m:51},{m:51},{m:51},{m:2,buio:.5},{m,buio:.7}]:[{},{},{m:3,buio:.4},{m:3,buio:.3},{m:51,buio:.6},{m:51},{m:51},{m:51},{m:51},{m:2,buio:.45},{m,buio:.75}]})
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:p=>p[2]<-1.6,asse:A,...cornice(67)})
  lin(tub,{sd:p=>canale(p[0],p[1]),zona:p=>p[2]<-1.55&&p[0]>.4,asse:A,...cornice(68,.9)})
  lin(tub,{sd:lf,zona:p=>p[2]<-1.64&&p[1]>.50,...lite?T({r:.0030,prof:.044,muro:57,m:57,sfondo:.7}):lenteQ({prof:.050})})
  // ---- tail: slim lamps with a hook, plate in the lid, two pairs of round pipes in the diffuser
  const fan=tondi([[.372,.890],[.560,.878],[.655,.812],[.96,.784],[.96,.930],[.810,.948],[.372,.938]],.012),fanale=poligono(fan),lampo=p=>rmax(.014,fanale(p[0],p[1]),2.088-.46*(p[1]-.87)-p[2])
  lin(tub,{sd:lampo,zona:p=>p[2]>1.92&&p[1]>.70,...lite?T({r:.0030,prof:.022,muro:57,m:57,sfondo:.8}):lenteQ({prof:.030})})
  const incavo=poligono(tondi(doppio([[0,.664],[.292,.664],[.318,.694],[.318,.822],[.294,.846],[0,.846]]),.018)),catad=poligono(tondi([[.690,.412],[.690,.396],[.830,.400],[.830,.416]],.005)),sbocco=poligono(tondi([[.366,.246],[.660,.258],[.672,.380],[.352,.372]],.020))
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:dietro,asse:B,...T({r:.010,prof:.020,muro:0,m:0,sfondo:.85,buio:.8})})
  lin(tub,{sd:p=>catad(p[0],p[1]),zona:p=>p[2]>2.0&&p[1]<.6,asse:B,...T({r:.002,prof:.003,muro:2,m:7,sfondo:1})})
  lin(tub,{sd:p=>sbocco(p[0],p[1]),zona:p=>p[2]>1.95&&p[1]<.45,asse:B,...T({r:.008,prof:.075,muro:3,m:3,buio:.4,sfondo:.4})})
  // ---- door, bonnet, lid, bumper seams, the slot behind the front wheel, two vents in the bonnet
  const porte=poligono(tondi([[-.772,1.5],[-.762,.76],[-.750,.50],[-.732,.35],[-.690,.232],[.500,.226],[.560,.300],[.606,.52],[.628,.74],[.632,.90],[.640,1.5]],.055))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>(p[2]<-.5&&p[1]>.82?.7605:.6)&&p[1]>.218&&p[2]>-.95&&p[2]<.85,...F})
  const xs=liscia([[-2.29,.640],[-2.15,.664],[-2.0,.698],[-1.8,.738],[-1.6,.760],[-1.3,.772],[-1.0,.768],[-.5,.752]]),cof=p=>rmax(.060,.6930+.026*smoothstep(.30,.66,p[0])-p[1],p[0]-xs(p[2])),pz=x=>-1.030+.2354*(x/.715)**2
  lin(tub,{sd:cof,zona:p=>p[2]<pz(p[0])&&p[1]>.58,...F})
  calataQ(lin,tub,pz,.7605,-.711)
  const xl=p=>mix(.670,.640,smoothstep(1.85,2.38,p[2]))-.020*smoothstep(.92,.64,p[1]),pz2=x=>1.890-.120*(x/.63)**2,baule=p=>rmax(.040,p[0]-xl(p),.628-p[1],pz2(p[0])-p[2])
  lin(tub,{sd:baule,zona:p=>p[2]>1.54&&p[1]>.59,...F})
  const retta=(z1,y1,z2,y2)=>{const l=hypot(z2-z1,y2-y1);return p=>((p[1]-y1)*(z2-z1)-(p[2]-z1)*(y2-y1))/l},fuori_=f=>p=>smoothstep(-.004,.001,f(p)),arco=(p,za)=>vano(S,p[2],p[1],za,.006)
  lin(tub,{sd:retta(-1.784,.500,-1.850,.672),forza:p=>fuori_(lf)(p)*smoothstep(.0,.008,arco(p,za)),zona:p=>p[0]>.6&&p[1]>.47&&p[1]<.690&&p[2]>-1.95&&p[2]<-1.68,...F})
  lin(tub,{sd:retta(1.784,.512,2.130,.792),forza:p=>fuori_(lampo)(p)*smoothstep(.0,.008,arco(p,zp)),zona:p=>p[0]>.6&&p[1]>.48&&p[1]<.822&&p[2]>1.70&&p[2]<2.16,...F})
  const branchia=poligono(tondi([[-1.002,.648],[-.950,.470],[-.912,.470],[-.842,.648]],.010))
  lin(tub,{sd:p=>branchia(p[2],p[1]),zona:p=>p[0]>.6&&p[2]<-.80&&p[2]>-1.05&&p[1]>.42&&p[1]<.70,...T({r:.008,prof:.034,muro:51,m:3,buio:.5,sfondo:.45})})
  const sfogo=poligono(tondi([[.180,-1.560],[.318,-1.520],[.336,-1.436],[.198,-1.470]],.012));lin(tub,{sd:p=>sfogo(p[0],p[2]),zona:p=>p[1]>.70&&p[2]<-1.36&&p[2]>-1.64&&p[0]<.45,asse:[0,1,0],...T({r:.007,prof:.026,muro:51,m:3,buio:.45,sfondo:.35})})
  // ---- handles
  const zM=[.455],yM=z=>S.riga(z)+.0225
  if(!lite)for(const z of zM)lin(tub,{sd:conca(z-.002,yM(z)-.003,.100,.0285),zona:p=>p[0]>.6&&abs(p[2]-z)<.18,livelli:[{d:.0025,h:0,s:0},{d:-.0015,h:-.0016,s:.85},{d:-.0110,h:-.0110,s:.75},{d:-.0225,h:-.0165,s:.25}],bande:[{},{},{buio:.85},{buio:.7},{buio:.6}]})
  // ---- glass: one long door pane without a frame, a pointed one behind it
  const zB=y=>.572-.12*(y-.92),pinnaC=poligono(tondi([[-1.9,.7],[1.790,.7],[.712,1.294],[.62,1.6],[-1.9,1.6]],.024))
  const nera=(p,a)=>rmax(.02,pinnaC(p[2],p[1]),.020-a[0],.018-a[2],.0025-a[3]),v1=(p,a)=>rmax(.022,.036-a[0],.034-a[2],p[2]-zB(p[1])+.010,.012-a[3]),v2=(p,a)=>rmax(.014,zB(p[1])+.034-p[2],.034-a[2],pinnaC(p[2],p[1])+.020,.012-a[3])
  const par=(p,a)=>rmax(.05,a[0]+.030,.034-a[2],.012-a[3]),lun=(p,a)=>rmax(.06,.060-a[1],.038-a[2],.030-a[3]),lato=(p,a)=>p[0]>.3&&a[1]<.02
  const intero=cap.copia()
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<.05,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:51},{m:51}]})
  lin(cap,{sd:v1,zona:(p,a)=>lato(p,a)&&p[2]<.75,...vetroQ({lite,telaio:51})});lin(cap,{sd:v2,zona:(p,a)=>lato(p,a)&&p[2]>.35,...vetroQ({lite,telaio:51,frit:lite?0:.012})});sfuma(cap,v2,.0065,.012)
  piedeQ(lin,cap);lin(cap,{sd:par,zona:(p,a)=>p[2]<.3,...vetroQ({lite,frit:lite?0:.036})});sfuma(cap,par,.0065,.036)
  lin(cap,{sd:lun,zona:(p,a)=>p[2]>.8&&a[1]>-.1,...vetroQ({lite,frit:lite?0:.034})});sfuma(cap,lun,.0065,.034)
  // the roof: one dark skin between two ditches
  const xd=z=>S.tetto.tetto.w(z)-.040
  lin(cap,{sd:p=>p[0]-xd(p[2]),zona:(p,a)=>p[1]>1.16&&p[2]>-.05&&p[2]<1.12&&a[2]<-.004&&abs(p[0]-xd(p[2]))<.07,forza:p=>smoothstep(-.04,.03,p[2])*smoothstep(1.10,1.03,p[2]),livelli:[{d:.0075,h:0,s:0},{d:.0048,h:-.0014},{d:.0042,h:-.0055},{d:-.0042,h:-.0055},{d:-.0048,h:-.0014},{d:-.0075,h:0,s:0}],bande:[{},{},{m:3,buio:.6},{m:40,buio:.55},{m:3,buio:.6},{},{}]})
  const pelle=poligono(tondi(doppio([[0,-.062],[.420,-.030],[.498,.020],[.514,.30],[.500,.70],[.454,1.024],[.418,1.058],[0,1.077]]),.030))
  lin(cap,{sd:p=>pelle(p[0],p[2]),zona:(p,a)=>p[1]>1.18&&a[2]<-.016,asse:[0,1,0],livelli:lite?[{d:.0012,h:0,s:0},{d:0,h:-.002},{d:-.0012,h:0,s:0}]:[{d:.0040,h:0,s:0},{d:.0016,h:-.0006},{d:.0010,h:-.0030},{d:-.0010,h:-.0030},{d:-.0016,h:-.0004},{d:-.0050,h:.0002,s:0}],bande:lite?[{},{m:3,buio:.5},{m:2},{m:2}]:[{},{},{m:3,buio:.6},{m:3,buio:.5},{m:2,buio:.8},{m:2},{m:2}]})
  filetto(mesh,intero,nera,-.0060,(p,a)=>p[0]>.3&&a[1]<.05&&a[0]>.034&&(p[2]<1.0?a[3]<.07:p[1]<.988),[[-.002,-.0048],[.0024,-.0044],[.0036,-.0022],[.0036,.0022],[.0024,.0044],[-.002,.0048]],51,{passo:lite?.09:.035})
  if(!lite){const cam=poligono(tondi(doppio([[0,-.268],[.085,-.268],[.100,-.215],[.072,-.050],[0,-.050]]),.014));lin(cap,{sd:(p,a)=>max(cam(p[0],p[2]),.0455-a[2]),zona:p=>p[1]>1.06&&p[2]<-.02&&p[0]<.3,...taglia(2)})
    const h=Q.sopra(0,-.222);if(h)disco(mesh,Q.sopra,0,-.222,[[.0125,-.0042],[.0116,-.0036],[.0070,-.0037],[0,-.0036]],56,{seg:18})}
  tub.raddoppia();const carico=poligono(tondi([[1.360,.930],[1.360,.806],[1.488,.806],[1.488,.930]],.030)),gancio=(x,y)=>poligono(tondi([[x,y+.048],[x,y],[x+.048,y],[x+.048,y+.048]],.010))
  lin(tub,{sd:p=>carico(p[2],p[1]),zona:p=>p[0]>.6&&p[2]>1.26&&p[2]<1.60&&p[1]>.74&&p[1]<.98,...F})
  if(!lite)for(const [d,g] of [[davanti,gancio(.330,.590)],[dietro,gancio(.330,.530)]])lin(tub,{sd:p=>g(p[0],p[1]),zona:p=>p[0]>.25&&p[0]<.46&&d(p)&&p[1]<.68&&p[1]>.48,...fuga({w:.0022,r:.0016,prof:.006,n:1})})
  const da=mesh.idx.length;tub.in(mesh,{specchio:false});const lam=[da,mesh.idx.length];cap.in(mesh);const L=!lite,Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f()
  if(L){
    stacca(mesh,lam,'lampF',[57],c=>c[2]<-1.5&&c[1]>.56,{lati:1,guscio:1});stacca(mesh,lam,'lampR',[57],c=>c[2]>1.85&&c[1]>.74,{lati:1,guscio:1,dir:1})
    stacca(mesh,lam,'grille',[51,2,67],c=>c[2]<-1.6&&c[1]>.246&&c[1]<.570&&abs(c[0])<.456,{dietro:m=>m===67?68:3,fondo:.012})
    for(const s of [-1,1]){pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.680,.650),[.120,.026,.030],.058),1);pezzo(mesh,'lampR',()=>scatola(mesh,s,P.dietro(.740,.870),[.080,.044,.026],.040),1)}
    pezzo(mesh,'under',()=>sottocoppa(mesh,S,.58,-2.06,-1.38))
  }
  vaniQ(mesh,S,lite);sotto(mesh,S,lite,{x:.480,y:.280,tubi:1})
  // ---- grille: four thin blades that bend up at their ends, the thorn in the middle; two blades in each duct
  Z('grille',()=>{for(let k=0;k<4;k++){const y=.316+k*.0560,x1=largoA(bocca,y+.010)-.002;due(mesh,P.davanti,[...tratto([0,y],[x1*.62,y+.001],lite?4:14),...tratto([x1*.62,y+.001],[x1,y+.012],lite?3:9).slice(1)],lama(.036,.0062,lite),51,-.014)
      if(L&&k===3)due(mesh,P.davanti,tratto([.060,y-.0005],[x1*.60,y+.0005],14),[[-.0016,-.0014],[.0014,-.0011],[.0018,0],[.0014,.0011],[-.0016,.0014]],50,-.0136)}})
  {const h=posato(P.davanti,0,.628,.028),k=lite?16:40;medaglia(mesh,h,[[.0290,-.012],[.0290,.0024],[.0279,.0036],[.0262,.0036]],50,k);medaglia(mesh,h,[[.0262,.0036],[.014,.0041],[0,.0043]],2,k);if(L)spina(mesh,(u,v)=>({p:h.p.map((c,i)=>c+(i?0:u*.0215)+h.t[i]*v*.0215+h.n[i]*.0043),n:h.n}),.0014,50)}
  for(const [a,b] of [[[.509,.3477],[.801,.3722]],[[.544,.4150],[.801,.4443]]])due(mesh,P.davanti,tratto(a,b,lite?4:15),lama(.040,.0060,lite),51,-.020)
  // ---- lamps: two lenses, the light guide runs along the lower edge and ends in a thorn
  Z('lampF',()=>{
    for(const s of [-1,1])for(const [x,y,r] of [[.560,.6370,.0200],[.660,.6460,.0200]]){const h=P.davanti(s*x,y);if(h)modulo(mesh,[s*x,y,h.p[2]+.028],r,{lite,sx:1.55})}
    const guida=[...tratto([.464,.6600],[.468,.6260],lite?3:5),...tratto([.468,.6260],[.524,.6015],lite?3:6).slice(1),...tratto([.524,.6015],[.806,.6290],lite?6:16).slice(1),...tratto([.806,.6290],[.888,.6880],lite?3:7).slice(1)]
    due(mesh,P.davanti,guida,[[-.014,-.0040],[-.001,-.0038],[.0022,-.0024],[.0030,0],[.0022,.0024],[-.001,.0038],[-.014,.0040]],10,-.0075)
    due(mesh,P.davanti,[...tratto([.735,.6280],[.800,.6780],lite?3:8),...tratto([.800,.6780],[.880,.7060],lite?3:8).slice(1)],[[-.014,-.0034],[-.001,-.0032],[.0022,-.0020],[.0028,0],[.0022,.0020],[-.001,.0032],[-.014,.0034]],10,-.0085)
    due(mesh,P.davanti,tratto([.660,.6780],[.846,.7130],lite?6:12),[[-.012,-.0036],[0,-.0032],[.0016,0],[0,.0032],[-.012,.0036]],13,-.0100)},1)
  // ---- tail lamps: a line along the top that turns down and back like a hook, the brake as a row of blades
  Z('lampR',()=>{
    // (round the corner: up to x = .80 seen from behind, from there on so many metres forward along the flank)
    const gira=(x,y)=>{const a=abs(x),s=x<0?-1:1;if(a<=.80)return P.dietro(x,y);const h=P.dietro(s*.80,y);return h&&P.lato(h.p[2]-(a-.80),y,s)}
    const CC=[...tratto([.384,.9230],[.800,.9310],lite?7:18),...tratto([.800,.9310],[1.010,.9200],lite?5:14).slice(1),...tratto([1.010,.9200],[1.052,.9000],lite?2:4).slice(1),...tratto([1.052,.9000],[1.012,.8190],lite?3:7).slice(1),...tratto([1.012,.8190],[.800,.8230],lite?5:14).slice(1),...tratto([.800,.8230],[.690,.8330],lite?3:7).slice(1)]
    const Lp=k=>xl([0,k,9]);for(const q of spezza(CC,Lp,lite))due(mesh,gira,q,[[-.014,-.0050],[-.0004,-.0048],[.0010,-.0034],[.0012,0],[.0010,.0034],[-.0004,.0048],[-.014,.0050]],9,-.0070)
    for(let k=0;k<(lite?9:16);k++){const x=mix(.688,.988,k/(lite?8:15));due(mesh,gira,tratto([x,.8480],[x+.012,.9040],lite?3:6),[[-.010,-.0044],[.0002,-.0042],[.0012,-.0026],[.0012,.0026],[.0002,.0042],[-.010,.0044]],8,-.0105)}
    const nr=lite?1:38;for(const s of [-1,1])telo(mesh,lite?12:nr*2,1,(u,v)=>{const y=mix(.8370,.9110,v),x=mix(mix(.672,.592,v),mix(1.000,1.036,v),u),h=gira(s*x,y),k=lite?0:.0011*(1-abs((u*nr%1)*2-1));return h?alza(h,-.0190+k).p:[s*x,y,2.2]},7,{verso:p=>[p[0]*.6,0,1]})
    due(mesh,P.dietro,tratto([.392,.9030],[.540,.8980],lite?4:9),listello(.0042,.0062,.0018),10,-.0120)
    for(const q of spezza(tratto([.556,.9110],[.668,.9130],lite?3:7),Lp,lite))due(mesh,P.dietro,q,[[-.010,-.0038],[.0002,-.0036],[.0012,0],[.0002,.0036],[-.010,.0038]],13,-.0110)
    {const L_=k=>xl([0,k,9]),y0=.8330,y1=.9385;due(mesh,P.dietro,tratto([L_(y0),y0],[L_(y1),y1],lite?4:12),lite?[[-.020,-.0058],[.0002,-.0058],[-.0030,0],[.0002,.0058],[-.020,.0058]]:[[-.026,-.0060],[-.0010,-.0060],[.0003,-.0052],[.0003,-.0030],[-.0010,-.0020],[-.0120,-.0018],[-.0120,.0018],[-.0010,.0020],[.0003,.0030],[.0003,.0052],[-.0010,.0060],[-.026,.0060]],2,.0002)}},1)
  // (metal alone is as dark as the lid in the shade, a light film alone is lost on a white car: letters of metal with a light core on the flat)
  for(const [s,h,x,y,passo] of [['THORNE',.0235,0,.906,1.05],['BREAKNECK',.0185,.470,.762,.34]])for(const o of [{peso:.108,t:.0028},{peso:.056,t:.0032,faccia:62}])nome(mesh,s,h,P.dietro,x,y,50,{passo,...o})
  const zf=P.davanti(0,.330),zr=P.dietro(0,.750);Z('plateF',()=>targa(mesh,.292,zf.p[2]-.018,-1));Z('plateR',()=>targa(mesh,.748,zr.p[2]-.008,1))
  for(const s of [-1,1])Z(s<0?'tipL':'tipR',()=>{for(const x of [.440,.574]){const zc=P.dietro(s*x,.312)?.p[2]??2.42;scaricoQ(mesh,s*x,.312,zc-.18,zc+.012,.0480,{lite,sx:1,n:2})}})
  for(const x of [0,.115,.230]){const f=s=>{const h=P.dietro(s*x,.368);if(h)rbox(mesh,[s*x,.368,h.p[2]-.014],[.0046,.074,.034],51,{e:.35,seg:lite?[8,4]:[12,8]})};f(1);if(x)f(-1)}
  sensori(mesh,P.davanti,-1,[[.250,.590],[.690,.572]],lite);sensori(mesh,P.dietro,1,[[.250,.560],[.700,.560]],lite)
  // ---- a black lip on the lid, mirrors, wipers, handle, aerial, high brake lamp
  Z('spoiler',()=>{const n=lite?14:56,ala=lite?[[-.0010,-.036],[.010,-.014],[.027,.021],[.0250,.0250],[-.0010,.0200]]:[[-.0010,-.041],[.0014,-.038],[.0060,-.026],[.0135,-.008],[.0230,.012],[.0287,.0225],[.0286,.0248],[.0264,.0258],[.0190,.0225],[.0070,.0198],[-.0010,.0192]]
    telo(mesh,n,ala.length-1,(u,v)=>{const x=mix(-.664,.664,u),e=pow(max(0,1-abs(2*u-1)**9),.6),[y,z]=ala[round(v*(ala.length-1))],z0=2.392-.108*(x/.66)**2,h=P.sopra(x,z0+z*mix(.45,1,e));return [x,(h?h.p[1]:1.05)+y*e-.0010*(1-e),z0+z*mix(.45,1,e)]},51,{verso:p=>[0,1,.2]})})
  const mir=Z('mirror',()=>specchioQ(mesh,(z,y)=>P.lato(z,y),{z:-.575,y:.866,su:.052,lite}),1)
  Z('wiperL',()=>tergi(mesh,Q.sopra,[.06,-.958],[-.58,-.760],51));Z('wiperR',()=>tergi(mesh,Q.sopra,[.565,-.784],[-.065,-.930],51));if(L)minuzie(mesh,P,[.34,-1.008],[0,.8270])
  for(const z of zM)manigliaQ(mesh,(z,y)=>P.lato(z,y),z,yM(z)+.001,{lite})
  Z('aerial',()=>pinna(mesh,Q,.800,{lite,m:2}))
  telo(mesh,lite?4:14,1,(u,v)=>{const x=mix(-.140,.140,u),z=mix(1.224,1.208,v),h=Q.sopra(x,z);return h?alza(h,-.0034).p:[x,1.28,z]},8,{verso:[0,1,1]})
  if(L)bollini(mesh,Q.sopra,[-.572,-.708])
  const wm=ruotaBreakneck(S,lite),parts=finitoQ(mesh,wm,S,lite,P)
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.388,lip:1.33,hatch:1.86,cowl:-.955,yCowl:.930,start:-.06,end:1.11}),cofano:[.622,.770,.053,.460],luogo:[.905,.30,.98,-.46,1.320,.700],tergi:[[.06,.945,-.958,-.58,.925,-.760],[.565,.927,-.784,-.065,.945,-.930]]},rim:[.2687,.1300,5],calipers:true}
}
export const spec={suv:trailsideSpec,crew:ironwoodSpec,wagon:highpeaksSpec,berlina:otsegoSpec,breakneck:breakneckSpec},prove={ruotaTrailside,ruotaIronwood,ruotaHighpeaks,ruotaOtsego,ruotaBreakneck}
export const prova6=(S,d)=>lamiereQ(S,d<.8)
// (used by tools/carrozze-15.mjs too)
export {dolce,viso,soffice,lamiereQ,isolinea,pari,filetto,adesivo,smin,vano,archiQ,vaniQ,vetroQ,sfuma,fugaQ,pezzo,stacca,ordina,dopo,scatola,sottocoppa,finitoQ,conca,manigliaQ,lenteQ,scaricoQ,spoiler,modulo,largoA,lama,nome,pinna,specchioQ,sotto,bollini,ironwoodSpec,ruotaIronwood,cassoneQ,cassettaQ,paraurtiQ,pedaneQ,flapQ,telaioQ}
