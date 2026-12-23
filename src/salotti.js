// Salotti • the rooms behind the wheel of the cars of today (fleet.js, 17 to 23): three quiet electric ones with a lying screen, four with hooded dials and real buttons.
// Built from a table of measures when such a car is chosen, like the cabs of cabina.js, but every edge is round, every part has its gap and every seam its thread, because
// the eye is 40 to 120 cm away. No page and no renderer in here: tools/salotti.mjs bakes the light of the windows from it and draws it without a graphics card.
// All in metres in the frame of the car: x right, y up, z aft; at the end the whole room moves so that the eye stands where that of the first three cars is (-.345, 1.105, .18).
import * as T from 'three'
import {Pezza,smussa,giro,base,lastra} from './cabina.js'
import {binary} from './asset.js'
import {stemma,scritta} from './stemmi.js'

const {abs,acos,atan2,cos,floor,hypot,max,min,round,sign,sin,sqrt,tan,PI}=Math
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
const mix=(a,b,t)=>a+(b-a)*t,sat=x=>min(1,max(0,x)),liscio=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)}
const tra=(a,b,n)=>Array.from({length:n+1},(_,i)=>mix(a,b,i/n))
// axes of a plate that looks aft: yaw to the driver (+), leaning back
const assi=(yaw,back)=>{const A=[cos(yaw),0,sin(yaw)],n=[-sin(yaw),0,cos(yaw)];return [A,add(Y.map(v=>v*cos(back)),n,-sin(back)),add(n.map(v=>v*cos(back)),Y,sin(back))]}
// A smooth way through points, in n equal steps (Catmull and Rom).
function via(P,n){
  const at=t=>{const k=min(P.length-2,floor(t)),u=t-k,a=P[max(0,k-1)],b=P[k],c=P[k+1],d=P[min(P.length-1,k+2)];return b.map((v,i)=>.5*(2*v+(c[i]-a[i])*u+(2*a[i]-5*v+4*c[i]-d[i])*u*u+(3*v-a[i]-3*c[i]+d[i])*u*u*u))}
  const fine=Array.from({length:P.length*24+1},(_,i)=>at(i/24*(P.length-1)/P.length)),l=[0];for(let i=1;i<fine.length;i++)l.push(l[i-1]+hypot(...sub(fine[i],fine[i-1])))
  const out=[];for(let i=0,k=0;i<=n;i++){const s=l.at(-1)*i/n;while(k<l.length-2&&l[k+1]<s)k++;const u=(s-l[k])/max(1e-9,l[k+1]-l[k]);out.push(fine[k].map((v,j)=>mix(v,fine[k+1][j],u)))}
  return out
}
// A line of corners [a, b, radius, pieces of the straight part after it] made round: always the same number of points, so that sections can be drawn into each other. The normal points to the right of the way.
export function sez(pts,n=3){
  const N=pts.length,dir=(i,j)=>{const x=pts[j][0]-pts[i][0],y=pts[j][1]-pts[i][1],l=hypot(x,y)||1e-9;return [x/l,y/l,l]},teile=[]
  for(let i=0;i<N;i++){
    const p=pts[i];if(i===0||i===N-1){const d=i?dir(i-1,i):dir(0,1);teile.push([{a:p[0],b:p[1],na:d[1],nb:-d[0]}]);continue}
    const u=dir(i-1,i),v=dir(i,i+1),c=max(-1,min(1,u[0]*v[0]+u[1]*v[1])),th=acos(c),r=p[2]??.006,n0=[u[1],-u[0]],n1=[v[1],-v[0]],g=[],side=u[0]*v[1]-u[1]*v[0]>0?1:-1,t=th<1e-4||!r?0:min(r*tan(th/2),.47*u[2],.47*v[2]),rr=t?t/tan(th/2):0,a=[p[0]-u[0]*t,p[1]-u[1]*t],o=[a[0]-n0[0]*rr*side,a[1]-n0[1]*rr*side]
    for(let k=0;k<=n;k++){const w=side*th*(t?k/n:k*2>n?1:0),q=[n0[0]*cos(w)-n0[1]*sin(w),n0[0]*sin(w)+n0[1]*cos(w)];g.push({a:o[0]+q[0]*rr*side,b:o[1]+q[1]*rr*side,na:q[0],nb:q[1]})}
    teile.push(g)
  }
  const out=[];for(let i=0;i<N;i++){out.push(...teile[i]);const k=pts[i][3]??0;if(k&&i<N-1){const a=teile[i].at(-1),b=teile[i+1][0],d=dir(i,i+1);for(let j=1;j<=k;j++)out.push({a:mix(a.a,b.a,j/(k+1)),b:mix(a.b,b.b,j/(k+1)),na:d[1],nb:-d[0]})}}
  return out
}
// The place on such a line where a (or b) has the value v.
const su=(q,k,v,from=0)=>{for(let j=from+1;j<q.length;j++)if((q[j-1][k]-v)*(q[j][k]-v)<=0&&q[j-1][k]!==q[j][k]){const t=(v-q[j-1][k])/(q[j][k]-q[j-1][k]),e={};for(const f of ['a','b','na','nb'])e[f]=mix(q[j-1][f],q[j][f],t);return e}return q[q.length>>1]}
const trave=(x,a,b)=>[x,b,-a]

export class Sala extends Pezza{
  constructor(q=1){super();this.q=q} // q: how finely everything is divided; 1 the full game, about .6 the light one
  N(n,least=1){return max(least,round(n*this.q))}
  tri(a,b,c){const p=this.p,same=(i,j)=>abs(p[3*i]-p[3*j])+abs(p[3*i+1]-p[3*j+1])+abs(p[3*i+2]-p[3*j+2])<2e-6;if(a!==b&&b!==c&&c!==a&&!same(a,b)&&!same(b,c)&&!same(c,a))this.i.push(a,b,c)}
  quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)}
  // rows of {p,n,t?,o?}: points with normals; t: the place on the hide in metres, else measured along the net (gira: the other way round)
  net(rows,m,o=1,role=0,gira=false){
    let t=0;const ids=rows.map((row,i)=>{if(i)t+=hypot(...sub(row[row.length>>1].p,rows[i-1][row.length>>1].p));let s=0;return row.map((q,j)=>{if(j)s+=hypot(...sub(q.p,row[j-1].p));return this.v(q.p,q.n,q.t??(gira?[t,s]:[s,t]),m,q.o??(typeof o==='function'?o(q.p,q.n):o),role)})})
    for(let i=1;i<ids.length;i++)for(let j=1;j<ids[i].length;j++)this.quad(ids[i-1][j-1],ids[i-1][j],ids[i][j],ids[i][j-1])
    return ids
  }
  // A sheet over f(u,v), u and v from 0 to 1, or lists of both; out: where its outer side looks.
  telo(nu,nv,f,m,o=1,{out=Y,chiuso=false,role=0,uv=null,gira=false}={}){
    const U=Array.isArray(nu)?nu:tra(0,1,this.N(nu)),V=Array.isArray(nv)?nv:tra(0,1,this.N(nv)),a=U.length-1,b=V.length-1,P=U.map(u=>V.map(v=>f(u,v)))
    const at=(i,j)=>P[chiuso?(i+a)%a:min(a,max(0,i))][min(b,max(0,j))];let way=0
    const rows=P.map((r,i)=>r.map((p,j)=>{const n=cross(sub(at(i+1,j),at(i-1,j)),sub(at(i,j+1),at(i,j-1))),l=hypot(...n),w=typeof out==='function'?out(p):out,g=l>1e-13?n.map(v=>v/l):null;if(g)way+=dot(g,w);return {p,n:g,w,...uv?{t:uv(U[i],V[j],p)}:{}}}))
    for(const r of rows)for(const q of r)q.n=q.n?way<0?q.n.map(v=>-v):q.n:unit(q.w)
    return this.net(rows,m,o,role,gira)
  }
  // A section drawn along ts: sec(t) gives its corners, pone(t,a,b) their place in the car. capi: how round its two ends are (0: open), so that a gap to the next part shows two lips.
  banda(ts,sec,m,o=1,{pone=trave,passi=3,capi=null,gira=false,role=0}={}){
    const n=this.N(passi),st=[],[r0,r1]=capi??[0,0],k=this.N(3,2),a=ts[0],b=ts.at(-1)
    if(r0){st.push([a,r0+.012,PI/2,-1]);for(let i=k;i>=0;i--){const w=i/k*PI/2;st.push([a+r0*(1-sin(w)),r0*(1-cos(w)),w,-1])}}
    for(const t of ts)if((!r0||t>a+r0*1.05)&&(!r1||t<b-r1*1.05))st.push([t,0,0,0])
    if(r1){for(let i=0;i<=k;i++){const w=i/k*PI/2;st.push([b-r1*(1-sin(w)),r1*(1-cos(w)),w,1])}st.push([b,r1+.012,PI/2,1])}
    const at=(t,e)=>sez(sec(t),n).map(q=>pone(t,q.a-q.na*e,q.b-q.nb*e))
    return this.net(st.map(([t,e,w,d])=>{
      const q=sez(sec(t),n),A=at(t-.002,0),B=at(t+.002,0)
      return q.map((g,j)=>{const c=pone(t,g.a,g.b),s=unit(sub(pone(t,g.a+g.na,g.b+g.nb),c)),v=sub(pone(t,g.a-g.nb,g.b+g.na),c),U=unit(sub(B[j],A[j])),x=cross(U,v),l=hypot(...x);let f=l>1e-6?x.map(z=>z/l):s;if(dot(f,s)<0)f=f.map(z=>-z);return {p:pone(t,g.a-g.na*e,g.b-g.nb*e),n:unit(add(f.map(z=>z*cos(w)),U,d*sin(w)))}})
    }),m,o,role,gira)
  }
  // A section drawn along a way; lato: where its first axis looks. sec: a list of smussa/giro, or one for every place t.
  guida(pts,lato,sec,m,o=1,{chiuso=true,tappi=false,role=0,gira=false}={}){
    const n=pts.length,rows=pts.map((p,i)=>{
      const t=i/(n-1),d=unit(sub(pts[min(n-1,i+1)],pts[max(0,i-1)])),w=typeof lato==='function'?lato(t,p):lato,A=unit(sub(w,d.map(v=>v*dot(w,d)))),B=cross(d,A),q=typeof sec==='function'?sec(t):sec
      return (chiuso?[...q,q[0]]:q).map(s=>({p:add(add(p,A,s.a),B,s.b),n:add(A.map(v=>v*s.na),B,s.nb)}))
    });this.net(rows,m,o,role,gira)
    if(tappi)for(const [r,q] of [[rows[0],rows[1]],[rows[n-1],rows[n-2]]]){const c=r.slice(1).reduce((a,b)=>add(a,b.p,1/(r.length-1)),[0,0,0]),k=unit(sub(r[0].p,q[0].p)),mid=this.v(c,k,[0,0],m,.9,role),ring=r.map(e=>this.v(e.p,k,[e.p[0],e.p[1]],m,.9,role));for(let i=1;i<ring.length;i++)this.tri(mid,ring[i-1],ring[i])}
  }
  // A plate with a round outline and round edges, its face (towards C) a little arched; its back stays open. [x,y]: half sizes, h: how thick, b: radius of the edge.
  placca(c,[x,y],h,r,b,m,o=1,[A,B,C]=[X,Y,Z],{arco=0,passi=3,anelli=1,giri=6,role=0,sagoma=null,gira=false}={}){
    const q=smussa(sagoma??[[-x,-y],[x,-y],[x,y],[-x,y]],r,true,this.N(giri)),L=[...q,q[0]],k=this.N(passi),at=(a,b_,h_)=>add(add(add(c,A,a),B,b_),C,h_),N=(s,w)=>add(add(C.map(v=>v*sin(w)),A,s.na*cos(w)),B,s.nb*cos(w)),T=(a,b)=>gira?[b,a]:[a,b]
    const rows=[L.map(s=>({p:at(s.a,s.b,-h),n:N(s,0),t:T(s.a,s.b-h),o:(typeof o==='number'?o:1)*.4}))];for(let i=0;i<=k;i++){const w=i/k*PI/2,e=b*(1-cos(w));rows.push(L.map(s=>({p:at(s.a-s.na*e,s.b-s.nb*e,-b+b*sin(w)),n:N(s,w),t:T(s.a-s.na*e,s.b-s.nb*e)})))}
    const K=arco?this.N(max(3,anelli)):anelli,E=L.map(s=>[s.a-s.na*b,s.b-s.nb*b]),R=max(...E.map(e=>hypot(...e)))
    for(let i=1;i<K;i++){const u=1-i/K;rows.push(E.map(e=>({p:at(e[0]*u,e[1]*u,arco*(1-u*u)),n:add(add(C,A,2*arco*u*e[0]/(R*R)),B,2*arco*u*e[1]/(R*R)),t:T(e[0]*u,e[1]*u)})))}
    this.net(rows,m,o,role);const last=rows.at(-1),mid=this.v(at(0,0,arco),C,[0,0],m,typeof o==='function'?o(c,C):o,role),ring=last.map(e=>this.v(e.p,e.n,e.t,m,typeof o==='function'?o(e.p,e.n):o,role));for(let i=1;i<ring.length;i++)this.tri(mid,ring[i-1],ring[i])
  }
  // A picture on a plate with round corners; uv: from the place on it (-1..1) to the place in the atlas.
  carta(c,x,y,r,m,[A,B,C],uv=(u,v)=>[.5+.5*u,.5+.5*v],o=1,{n=C,giri=4,role=0,sagoma=null}={}){
    const q=smussa(sagoma??[[-x,-y],[x,-y],[x,y],[-x,y]],r,true,giri),mid=this.v(c,n,uv(0,0),m,o,role),ring=[...q,q[0]].map(s=>this.v(add(add(c,A,s.a),B,s.b),n,uv(s.a/x,s.b/y),m,o,role));for(let i=1;i<ring.length;i++)this.tri(mid,ring[i-1],ring[i])
  }
  // A seam on hide: pts along it with the normal of the hide; the two parts draw together in the middle. The program adds the thread (kind 12: u across, v along, in metres).
  cucito(pts,m,o=.95,w=.0125,fondo=.0009){
    const N=pts.length;let way=0
    this.net(pts.map(({p,n},i)=>{if(i)way+=hypot(...sub(p,pts[i-1].p));const d=unit(sub(pts[min(N-1,i+1)].p,pts[max(0,i-1)].p)),s=unit(cross(n,d))
      return [[-1,-.0004,-.12],[-.62,.0006,-.16],[-.24,.0007,.20],[-.08,.0002-fondo*.5,.80],[0,-fondo,0],[.08,.0002-fondo*.5,-.80],[.24,.0007,-.20],[.62,.0006,.16],[1,-.0004,.12]].map(([k,h,t])=>({p:add(add(p,s,k*w),n,h),n:unit(add(n,s,t)),t:[k*w,way]}))}),m,o)
  }
  // The same along a banda: where its section has a (or b) = val.
  punto(ts,sec,k,val,m,{pone=trave,w,o,passi=3,fondo}={}){
    const n=this.N(passi);this.cucito(ts.map(t=>{const q=su(sez(sec(t),n),k,typeof val==='function'?val(t):val),p=pone(t,q.a,q.b);return {p,n:unit(sub(pone(t,q.a+q.na,q.b+q.nb),p))}}),m,o,w,fondo)
  }
  // a knob: a turned body
  pomello(c,r,h,m,[A,B,C],{b=.0012,n=28,cima=m,o=.95,vita=1}={}){const k=this.N(n,12),g=giro(r,k),at=(q,s,e)=>add(add(add(c,A,q.a*s),B,q.b*s),C,e),L=[...g,g[0]],side=(q,w)=>add(add(C.map(v=>v*sin(w)),A,q.na*cos(w)),B,q.nb*cos(w)),s=1-b/r
    this.net([[0,vita,0],[h-b,1,0]].map(([e,f,w])=>L.map((q,i)=>({p:at(q,f,e),n:side(q,w),t:[i/k*2*PI*r,e],o:e?o:o*.5}))),m,o);this.net([[h-b,1,.15],[h-b*.3,1-b*.3/r,.8],[h,s,1.45]].map(([e,f,w])=>L.map(q=>({p:at(q,f,e),n:side(q,w),t:[q.a,q.b]}))),cima,o)
    const mid=this.v(at(g[0],0,h),C,[0,0],cima,o),ring=L.map(q=>this.v(at(q,s,h),C,[q.a,q.b],cima,o));for(let i=1;i<ring.length;i++)this.tri(mid,ring[i-1],ring[i])}
  // A turned part round an axis: outline [radius, height] from the outside in.
  tornio(c,prof,m,[A,B,C],n=32,o=1,{sx=1}={}){
    const k=this.N(n,10),q=sez(prof,this.N(3)),P=q.map(g=>tra(0,2*PI,k).map(w=>({p:add(add(add(c,A,g.a*cos(w)*sx),B,g.a*sin(w)),C,g.b),n:add(add(C.map(v=>v*g.nb),A,g.na*cos(w)/sx),B,g.na*sin(w))})));this.net(P,m,o)
  }
  geometry(){
    const g=super.geometry();if(this.size>65535)g.setIndex(new T.BufferAttribute(new Uint32Array(this.i),1));return g
  }
}
// ---------------------------------------------------------------- the measures
//   eye     where the driver looks from
//   vetro   foot and top edge of the screen: y, z at its ends, half width; bow: how far its middle stands ahead of its ends
//   W       half width between the doors at the shoulder; yd, zr: height of the dash, z of its rear edge; sill: top of the doors at the front, rising by sale a metre; floor
//   tetto   lining above the front seats; cielo: the pane in the roof, z from and to, half width; coda: z of the wall behind the last seats; tz: the posts between the doors
//   hub     the wheel: how far below and ahead of the eye; lean, R: its radius, b: the lower half against it, p: 2 round, more: squarer; volante: whose rim the hands follow
//   specchi the glass of the outer mirror, and its half sizes; specchio the place of the inner one where the glass reaches so far back that it would hang beside the driver
export const piani={
  trillium:{casa:'volta',eye:[-.37,1.15,.16],vetro:[[.947,-.845,.700],[1.376,.070,.540]],bow:.20,W:.722,yd:.930,zr:-.600,sill:.948,sale:.030,floor:.262,tetto:1.402,cielo:[.150,1.06,.47],coda:1.55,tz:.20,hub:[.300,.480],lean:.36,R:.178,b:.166,p:2.14,volante:2,sterzo:.82,specchi:[.952,1.022,-.648],vetroSpecchio:[.090,.055],schermo:[.030,.872,-.508,.11],giro:.125,vita:{tazza:-1,telefono:-1,occhiali:[.012,null,-.272,.35],foglio:[.345,-.880,.28]},mensola:{y:.500,za:-.560,zb:.310,w:.118,teile:[['vassoio',-.543,-.347],['coperchio',-.337,-.213],['tazze',-.198,-.018],['bracciolo',-.005,.295]]}},
  suv:{casa:'mohawk',eye:[-.37,1.345,.02],vetro:[[1.092,-.830,.742],[1.562,-.200,.566]],bow:.150,W:.735,yd:1.045,zr:-.500,sill:1.070,sale:.035,floor:.445,tetto:1.592,cielo:null,coda:1.75,tz:.145,hub:[.330,.440],lean:.419,R:.185,b:.180,p:2.05,volante:2,sterzo:1.15,specchi:[1.000,1.090,-.600],vetroSpecchio:[.085,.063],schermo:[.012,1.098,-.488,.10],giro:.045,vita:{tazza:-1,occhiali:[-.012,null,-.352,-.30],foglio:[.420,-.870,-.22]},
    schermo2:[.012,1.098,-.488,.148,.0815,.13,.14],quadro:{x:.1400,h:.0525,y:.008,z:.150,back:.32,anelli:[.60,.0475,0]},mensola:{y:.500,za:-.440,zb:.300,w:.122,teile:[['vasca',-.425,-.300],['leva',-.290,-.170],['tazze',-.160,.012],['bracciolo',.022,.285]]}},
  // the wedge: one flat sheet of glass far away, so a long shelf that climbs towards it (yf: its height there), a squared wheel; the crossover: as the sedan, higher, cloth in place of wood
  shale:{casa:'volta',eye:[-.40,1.465,-.15],look:.07,specchio:{x:-.040,z:-.640},vetro:[[1.325,-1.560,.745],[1.752,-.200,.600]],bow:.040,W:.845,yd:1.135,yf:1.268,zr:-.860,sill:1.155,sale:.012,floor:.560,tetto:1.768,cielo:[-.100,.950,.46],coda:1.34,alto:.665,corno:1,tz:.030,hub:[.352,.440],lean:.440,R:.166,b:.131,p:2,volante:1,sterzo:.80,specchi:[1.100,1.262,-1.030],vetroSpecchio:[.082,.066],schermo:[.030,1.088,-.768,.11],giro:.110,vita:{tazza:-1,telefono:1,occhiali:[.012,null,-.520,.35]},mensola:{y:.600,za:-.820,zb:.130,w:.128,teile:[['vassoio',-.800,-.585],['coperchio',-.573,-.420],['tazze',-.405,-.225],['bracciolo',-.212,.115]]}},
  keuka:{casa:'volta',eye:[-.37,1.295,.12],vetro:[[1.066,-.880,.722],[1.548,.005,.562]],bow:.200,W:.732,yd:1.038,zr:-.630,sill:1.048,sale:.030,floor:.400,tetto:1.566,cielo:[.085,1.10,.47],coda:1.62,tz:.170,hub:[.318,.470],lean:.385,R:.178,b:.167,p:2.14,volante:2,sterzo:.90,specchi:[1.000,1.156,-.700],vetroSpecchio:[.086,.047],schermo:[.030,.972,-.538,.11],giro:.120,vita:{tazza:1,telefono:-1,foglio:[.345,-.920,.28]},mensola:{y:.545,za:-.590,zb:.270,w:.118,teile:[['vassoio',-.573,-.377],['coperchio',-.367,-.243],['tazze',-.228,-.048],['bracciolo',-.035,.255]]}},
  // the pickup: everything stands upright and is far apart. yf: height of the dash at the glass, arco: how far its roll arches over the dials; look: how much lower the driver looks;
  // alto, wr: x of the side panes at their top and of the rail over them; dietro: where the last pane ends, the wall behind the seats stands upright; maniglie: where on the post the grips sit
  crew:{casa:'ironwood',eye:[-.42,1.575,-.22],look:.08,vetro:[[1.372,-1.225,.836],[1.876,-.535,.698]],bow:.240,W:.807,yd:1.305,yf:1.352,zr:-.820,arco:.038,sill:1.310,sale:.020,floor:.680,tetto:1.905,volta:.030,cielo:null,coda:1.02,dietro:.80,alto:.720,wr:.655,tz:-.095,hub:[.340,.420],lean:.419,R:.190,b:.190,p:2.02,volante:2,sterzo:1.20,specchi:[1.070,1.436,-.985],vetroSpecchio:[.096,.103],schermo:[-.005,1.288,-.800,.11],giro:.070,maniglie:[.100,.205],cambio:1,lungo:-.300,aux:6,
    quadro:{x:.165,h:.0619,y:-.100,z:.090,back:.25,anelli:[[-.65,0,.0527],[.65,0,.0527],[-.1604,.5278,.0229],[.1604,.5278,.0229],[-.1604,-.2500,.0229],[.1604,-.2500,.0229]]},plancia:{x:-.005,y:1.2585,z:-.800,w:.150,h:.1135,yaw:.07,back:.14,s:.0755},
    vita:{tazza:-1,occhiali:[.016,null,-.632,.30],foglio:[.330,-1.120,.20]},mensola:{y:.485,za:-.740,zb:.100,w:.150,teile:[['vasca',-.725,-.545],['tazze',-.530,-.345],['bracciolo',-.325,.085]]}},
  // the wagon: one long glass on the dash for dials and map; the sedan: lower and closer round the driver
  wagon:{casa:'mohawk',eye:[-.37,1.255,-.06],specchio:{x:-.045,z:-.430},vetro:[[1.012,-.835,.741],[1.500,-.070,.564]],bow:.165,W:.741,yd:.965,zr:-.580,sill:.980,sale:.030,floor:.355,tetto:1.530,cielo:null,coda:1.72,tz:.075,hub:[.322,.443],lean:.405,R:.185,b:.178,p:2.10,volante:2,sterzo:1.10,specchi:[1.012,1.020,-.640],vetroSpecchio:[.087,.060],schermo:[.000,1.010,-.640,.10],giro:.055,vita:{tazza:-1,occhiali:[-.012,null,-.425,-.30],foglio:[.420,-.880,-.22]},
    lastrone:{x:-.190,y:1.033,z:-.657,w:.345,h:.0585,back:.17,a:[-.180,.1500,.05625],b:[.1720,.1600,.0525]},mensola:{y:.490,za:-.515,zb:.220,w:.122,teile:[['vasca',-.500,-.385],['pomo',-.372,-.262],['tazze',-.250,-.078],['bracciolo',-.066,.205]]}},
  berlina:{casa:'mohawk',eye:[-.37,1.175,-.02],vetro:[[.970,-.875,.744],[1.355,-.130,.558]],bow:.205,W:.736,yd:.915,zr:-.545,sill:.920,sale:.022,floor:.285,tetto:1.374,cielo:null,coda:1.50,tz:.110,hub:[.312,.448],lean:.385,R:.184,b:.176,p:2.10,volante:2,sterzo:1.05,specchi:[1.018,.928,-.675],vetroSpecchio:[.086,.058],schermo:[.012,.952,-.533,.10],giro:.060,vita:{tazza:1,occhiali:[-.012,null,-.392,-.30]},
    schermo2:[.012,.953,-.533,.152,.0735,.14,.15],quadro:{x:.1400,h:.0525,y:.004,z:.150,back:.30,anelli:[.60,.0475,0]},mensola:{y:.495,za:-.480,zb:.260,w:.122,teile:[['vasca',-.465,-.340],['leva',-.330,-.210],['tazze',-.200,-.028],['bracciolo',-.018,.245]]}}
}
// Where a car's own frame lies in that of its interior.
export const origine=c=>[c.eye[0]+.345,c.eye[1]-1.105,c.eye[2]-.18]
// For update() in cockpit.js, like posto() of cabina.js. volante: which of the three rims the hands follow, modello: which branch of the program the screens take (1: flat glass).
export function luogo(file){
  const c=piani[file];if(!c)return null
  const o=origine(c),[[y0,z0,w0],[y1,z1,w1]]=c.vetro
  return {root:o,eye:[-.345,1.105,.18],look:c.look??0,wide:c.R-[.171,.166,.178][c.volante],lastra:[[-o[0],y0-o[1],z0-o[2],w0],[y1-o[1],z1-o[2],w1,c.bow]],sterzo:c.sterzo,volante:c.volante,modello:1}
}
const cima=(c,z)=>c.sill+c.sale*(z+.6)
// x of the side window at the height y: it leans in towards the roof.
// z of the rear edge of the dash at x: its ends come aft and embrace the seats
const orlo=(c,x)=>c.zr+c.giro*liscio(c.W*.52,c.W+.05,abs(x))**1.45
const fianco=(c,y)=>mix(c.W+.050,c.alto??c.vetro[1][2]+.075,sat((y-c.sill)/(c.vetro[1][0]-c.sill)))

// ---------------------------------------------------------------- parts that all of them have
// Posts, rail over the doors, header with its lining, posts between the doors.
function guscio(S,c){
  const [[y0,z0,w0],[y1,z1,w1]]=c.vetro,mezzo=mix(z1,c.coda,.45)
  // the line over the door: up along the glass, round over the window, down behind the last one
  const wr=c.wr??w1,arco=s=>via([[s*(w0+.026),y0-.060,z0-.010],[s*(mix(w0,w1,.5)+.024),mix(y0,y1,.5)+.004,mix(z0,z1,.5)+.026],[s*(w1+.026),y1-.012,z1+.036],[s*(wr+.044),y1+.014,z1+.21],[s*(wr+.042),y1+.012,mezzo],...c.dietro?[[s*(wr+.040),y1+.004,c.coda-.17],[s*(wr+.034),y1-.07,c.coda-.075],[s*(c.W-.01),y1-.34,c.coda-.055]]:[[s*(w1+.012),y1-.036,mix(mezzo,c.coda,.62)],[s*(w1-.04),y1-.165,c.coda-.06],[s*(w1-.01),y1-.34,c.coda+.10]]],S.N(25))
  for(const s of [-1,1]){
    const P=arco(s),dentro=t=>unit([-s*(.62+.25*liscio(.30,.45,t)),mix(-.10,-.85,liscio(.25,.45,t)),mix(.72,0,liscio(.18,.42,t))]),giusto=q=>s>0?q:q.reverse()
    // the post, dressed in the cloth of the roof: broad where the bag for the head lies, narrow towards the pane
    S.guida(P,dentro,t=>smussa(giusto([[-.012,-.034*s],[.012,-.029*s],[.019,.0],[.011,.031*s],[-.014,.037*s]].map(([a,b])=>[a,b*(1+.15*liscio(.35,.5,t))])),.012,true,S.N(3)),2,1)
    // a grip to climb in by: a bar as thick as a thumb, covered, on two feet
    if(c.maniglie){const at=t=>{const f=t*(P.length-1),i=min(P.length-2,floor(f));return P[i].map((v,j)=>mix(v,P[i+1][j],f-i))},n=dentro(.1),[a,b]=c.maniglie.map(at),d=unit(sub(b,a)),q=(p,k,l)=>add(add(p,n,k),d,l),way=via([q(a,.008,0),q(a,.040,.010),q(a,.052,.036),q(b,.052,-.036),q(b,.040,-.010),q(b,.008,0)],S.N(12));S.guida(way,()=>cross(d,n),t=>sez([[-.0125,0],[-.0125,.0085,.0085],[.0125,.0085,.0085],[.0125,-.0085,.0085],[-.0125,-.0085,.0085],[-.0125,0]].map(([u,v,r])=>[u,v,...r?[r]:[]]),S.N(2)),75,1);S.cucito(way.slice(2,-2).map(p=>({p:add(p,n,-.0086),n:n.map(v=>-v)})),34,.9,.0062)
      for(const p of [a,b])S.placca(add(p,n,.0195),[.0165,.026],.012,.012,.004,30,1,[unit(cross(d,n)),d,n],{giri:4})}
    // the black edge of the glass runs on behind the post, so that no light stands between the two
    S.telo(7,2,(t,v)=>[s*(mix(w0,w1,t)-.006+.058*v),mix(y0-.012,y1+.012,t),mix(z0,z1,t)+.0035+.030*v],30,.7,{out:[-s*.4,-.1,1]})
    // the corner of the window before the pane is black: behind it stands the arm of the mirror
    {const ym=mix(y0,y1,.5)+.01,ys=cima(c,z0+.1)-.02,zv=y=>mix(z0,z1,(y-y0)/(y1-y0))-.004,zl=y=>mix(z0+.10,mix(z0,z1,.5)+.05,(y-ys)/(ym-ys))+.010;S.telo(6,3,(t,v)=>{const y=mix(ys-.01,mix(ys,ym,.62),t);return [s*(fianco(c,y)-.006-.003*sin(PI*v)),y,mix(zv(y),zl(y),v*(1-(c.corno??0)*t))]},30,.9,{out:[-s,0,0]})}
    // seal along the opening of the door
    S.guida(P.map((p,i)=>{const d=unit(sub(P[min(P.length-1,i+1)],P[max(0,i-1)])),a=dentro(i/(P.length-1)),A=unit(sub(a,d.map(v=>v*dot(a,d)))),B=cross(d,A);return add(add(p,A,-.005),B,s*.0405)}),dentro,giro(.0066,S.N(8,5)),17,1)
    // post between the doors, its loop for the belt and the belt down to the floor
    const xb=y=>s*(fianco(c,y)-.030),B=via([[xb(y1),y1+.01,c.tz+.05],[xb(mix(c.sill,y1,.5)),mix(c.sill,y1,.5),c.tz+.012],[s*(c.W+.012),c.sill+.03,c.tz],[s*(c.W-.004),mix(c.floor,c.sill,.5),c.tz],[s*(c.W-.02),c.floor,c.tz+.02]],S.N(12))
    S.guida(B,()=>[-s,0,-.12],t=>smussa(giusto([[-.02,-.050*s],[.012,-.040*s],[.019,0],[.012,.040*s],[-.02,.050*s]]),.014,true,S.N(3)),2,1)
    const an=[xb(y1-.10)-s*.024,y1-.115,c.tz+.034],ax=[[0,0,s],Y,[-s,0,0]];S.placca(an,[.016,.036],.012,.014,.005,30,1,ax,{giri:4});S.placca(add(an,[-s*.004,-.004,0]),[.022,.008],.004,.006,.002,64,1,ax,{giri:3})
    const cin=via([add(an,[-s*.006,-.012,0]),[xb(c.sill+.12)-s*.026,c.sill+.12,c.tz+.020],[s*(c.W-.028),mix(c.floor,c.sill,.5),c.tz+.01],[s*(c.W-.05),c.floor+.10,c.tz+.05]],S.N(14));S.guida(cin,()=>[-s,0,-.1],sez([[0,-.0225],[.0011,-.0215,.0006],[.0011,.0215,.0006],[0,.0225]],1),19,1,{chiuso:false})
  }
  // a cab: its corners behind the last pane, and the wall with the window in it
  if(c.dietro){const h=v=>mix(c.sill-.02,y1+.022,v),zp=v=>mix(c.coda+.035,c.coda-.03,v);for(const s of [-1,1]){S.telo(4,5,(u,v)=>[s*(fianco(c,h(v))-.010-.05*u*u),h(v),mix(c.dietro-.015,zp(v),u)],2,1,{out:[-s,0,0]});S.telo(3,5,(u,v)=>[s*mix(.50,fianco(c,h(v))-.055,u),h(v),zp(v)],2,1,{out:[0,0,-1]})}S.telo(6,1,(u,v)=>[(2*u-1)*.52,mix(y1-.055,y1+.022,v),zp(.95)],2,1,{out:[0,0,-1]})}
  // header: the lining comes forward to the pane and rolls down to it
  const zc=x=>z1-c.bow*(1-min(1,(x/w1)**2)),za=c.cielo?.[0]??z1+.30,g=x=>-(c.volta??.022)*(x/w1)**2
  S.banda(tra(-(w1+.012),w1+.012,S.N(18)),x=>[[-(zc(x)+.004),y1+.012],[-(zc(x)+.010),y1-.012+g(x),.006],[-(zc(x)+.060),y1-.014+g(x),.03],[-(za-.030),c.tetto-.008+g(x),.03,2],[-(za-.004),c.tetto-.006+g(x),.010],[-(za+.004),c.tetto+.016+g(x)]],2)
}
// The lining of the roof round a pane, or a plain one.
function soffitto(S,c){
  const [,[y1,z1,w1]]=c.vetro,h=(x,z)=>c.tetto-(c.volta??.022)*(x/w1)**2-.085*liscio(.45,1.6,z)**1.4,giu={out:[0,-1,0],uv:(u,v,p)=>[p[0],p[2]]}
  if(!c.cielo){S.telo(16,14,(u,v)=>{const x=(2*u-1)*((c.wr??w1)+.04),z=mix(z1+.29,c.coda,v);return [x,h(x,z)-.006,z]},2,1,giu);return}
  const [za,zb,wp]=c.cielo
  for(const s of [-1,1])S.telo(3,16,(u,v)=>{const x=mix(wp,w1+.05,u),z=mix(za-.02,c.coda,v);return [s*x,h(x,z)-.006-.010*sin(PI*u),z]},2,1,giu)
  S.telo(12,3,(u,v)=>{const x=(2*u-1)*wp,z=mix(zb,c.coda,v);return [x,h(x,z)-.006-.010*sin(PI*v),z]},2,1,giu)
  const e=smussa([[-wp,za],[wp,za],[wp,zb],[-wp,zb]],.05,true,S.N(6)),L=[...e,e[0]];S.net([[0,-.010,.2],[-.004,-.004,1],[-.004,.030,1]].map(([k,d,w])=>L.map(q=>({p:[q.a+q.na*k,h(q.a,q.b)+d,q.b+q.nb*k],n:unit([-q.na*w,-(1-w)-.05,-q.nb*w])}))),3,1)
}
// The pane in the roof and those of the doors, for the program of the glass; and as polygons for the light of the windows.
function vetrate(K,c,L,donor){
  const [[y0,z0],[y1,z1]]=c.vetro,gn=unit([0,z1-z0,-(y1-y0)]).map(v=>-v),o=origine(c)
  K.copy(donor.glass,(p,m)=>m===26,(p,[u,v])=>add(lastra(L,(u-.5)*1.63,v*.974),o),()=>gn)
  const lato=[[[z0+.02,cima(c,z0+.1)-.02],[c.tz-.01,cima(c,c.tz)-.02],[c.tz+.02,y1+.005],[z1+.04,y1+.004],[z1-.09,y1-.03],[mix(z0,z1,.5)-.03,mix(y0,y1,.5)+.01]],c.dietro?[[c.tz+.045,cima(c,c.tz)-.02],[c.dietro,cima(c,c.dietro)-.02],[c.dietro-.02,y1-.03],[c.tz+.075,y1+.005]]:[[c.tz+.045,cima(c,c.tz)-.02],[c.coda-.45,cima(c,c.coda-.45)-.02],[c.coda-.36,cima(c,1)+.10],[c.coda-.55,y1-.03],[c.tz+.075,y1+.005]]]
  for(const s of [-1,1])for(const f of lato){const q=f.map(([z,y])=>[s*fianco(c,y),y,z]),n=unit(cross(sub(q[1],q[0]),sub(q[3],q[0]))),N=n[0]*-s<0?n.map(v=>-v):n,id=q.map(p=>K.v(p,N,[.12+.70*(p[2]-z0)/(c.coda-z0),.15+.60*(p[1]-c.sill)/(y1-c.sill)],27,1));for(let i=2;i<id.length;i++)K.tri(id[0],id[i-1],id[i])}
  if(c.cielo){const [za,zb,wp]=c.cielo,h=(x,z)=>c.tetto+.018-.022*(x/c.vetro[1][2])**2-.085*liscio(.45,1.6,z)**1.4;K.telo(8,10,(u,v)=>{const x=(2*u-1)*(wp+.01),z=mix(za-.01,zb+.01,v);return [x,h(x,z),z]},28,1,{out:[0,-1,0],uv:(u,v,p)=>[p[0],p[2]]})}
}
// The mirror in the middle: a bare glass in a black shell, on a stem that comes out of the housing of the cameras.
function specchietto(S,c,{x=-.020,w=.120,h=.031,z=null}={}){
  const [[y0,z0],[y1,z1]]=c.vetro,vetro=(z,x=0)=>mix(y0,y1,sat((z+c.bow-z0)/(z1-z0))),zm=z??mix(z0,z1,.845)-c.bow+.012,p=[x,vetro(zm)-.064,zm+.012],n=unit(add(unit(sub(c.eye,p)),[.04,.02,1])),A=unit(cross(Y,n)),B=cross(n,A),ax=[A,B,n]
  S.placca(add(p,n,-.0004),[w,h],.011,h*.80,.0032,30,1,ax,{giri:9});S.placca(add(p,n,.0009),[w-.0020,h-.0020],.0016,(h-.0020)*.82,.0010,79,1,ax,{giri:9});S.carta(add(p,n,.0014),w-.0036,h-.0036,(h-.0036)*.83,24,ax,undefined,1,{giri:9})
  const gu=[[1,0],[.985,.007],[.93,.013],[.78,.019],[.45,.023],[0,.024]];S.telo(26,tra(0,5,5),(u,v)=>{const q=u*2*PI,[r,g]=gu[round(v)];return add(add(add(p,A,w*r*sign(cos(q))*abs(cos(q))**.55),B,h*r*sign(sin(q))*abs(sin(q))**.62),n,-.010-g)},30,1,{out:n.map(v=>-v),chiuso:true})
  const top=[0,vetro(zm-.022)-.004,zm-.022];S.guida(via([add(p,n,-.030),add(add(p,n,-.046),[0,.018,-.004]),top],S.N(8,4)),X,giro(.0080,S.N(12,7)),30,1)
  // housing behind the glass: a flat tent of black plastic with slots, the cameras look out in front
  const H=(u,v)=>{const xx=(2*u-1)*mix(.034,.050,v),zz=mix(zm-.085,c.specchio?zm+.110:z1-c.bow+.010,v);return [xx,vetro(zz)-.002-.024*sqrt(max(0,1-(2*u-1)**6))*liscio(0,.30,v)*(1-.45*liscio(.7,1,v)),zz]}
  S.telo(12,8,H,30,1,{out:[0,-1,.3]});for(let k=0;k<6;k++){const q=H(.5,.50+k*.055);S.placca(add(q,[0,-.0004,0]),[.020,.0010],.001,.001,.0004,3,.2,[X,unit([0,-.45,1]),unit([0,-1,-.45])],{giri:2,passi:1})}
}
// Folded up against the header: board in the cloth of the roof, its rod, a clip at the inner end, a small label.
function parasole(S,c,s){
  const [,[y1,z1,w1]]=c.vetro,x=s*.31,z=z1-c.bow*(1-(x/w1)**2)+.105,y=y1-.026,ax=[X,unit([0,.22,1]),unit([0,-1,.22])]
  S.placca([x,y,z],[.170,.068],.012,.020,.0062,13,1,ax,{arco:.003,giri:5});S.placca([x,y+.0098,z],[.171,.069],.004,.020,.003,13,.9,ax,{giri:5})
  S.tube([[x-s*.172,y+.003,z-.052],[x-s*.140,y+.003,z-.055],[x+s*.14,y+.003,z-.055],[x+s*.176,y+.008,z-.050]],.0040,30,1,S.N(8,6));S.placca([x-s*.182,y-.001,z-.050],[.010,.012],.010,.005,.002,30,1,ax,{giri:3})
}
// The outer mirror: a shell in the paint of the car, the glass in it, turned to the driver, its foot on the door.
function retrovisore(S,c,s){
  const [x,y,z]=c.specchi,[w,h]=c.vetroSpecchio,p=[s*x,y,z],n=unit(add(unit(sub(c.eye,p)),unit([s*.10,-.02,1]))),A=unit(cross(Y,n)),B=cross(n,A) // A runs to the right; q.a grows to the car's middle
  const forma=smussa(s>0?[[-w,-h*.80],[w*.94,-h],[w,h*.82],[-w*.95,h]]:[[-w*.94,-h],[w,-h*.80],[w*.95,h],[-w,h*.82]],h*.60,true,S.N(12,9)),R=[...forma,forma[0]],at=(q,k,e)=>add(add(add(p,A,q.a*k),B,q.b*k),n,e)
  S.net([[1.10,.000,.5],[1.112,-.006,.05],[1.105,-.022,-.15],[1.04,-.050,-.5],[.88,-.078,-1.1],[.56,-.100,-2.4],[.20,-.110,-6]].map(([k,e,g])=>R.map(q=>({p:at(q,k,e),n:unit(add(add(n.map(v=>v*g),A,q.na),B,q.nb))}))),18,1)
  S.net([[1.10,0,.8,1],[1.060,.0018,2,-.2],[1.030,-.004,.2,-1],[1.020,-.012,0,-1]].map(([k,e,g,f])=>R.map(q=>({p:at(q,k,e),n:unit(add(add(n.map(v=>v*g),A,q.na*f),B,q.nb*f))}))),30,1)
  const mid=S.v(add(p,n,-.0065),n,[.5,.5],25,1),ring=R.map(q=>S.v(at(q,1.018,-.0065),n,[.5+.5*q.a/w/1.02,.5+.5*q.b/h/1.02],25,1));for(let i=1;i<ring.length;i++)S.tri(mid,ring[i-1],ring[i])
  S.guida(via([[s*(c.W+.070),c.sill-.012,z+.055],[s*(c.W+.105),c.sill-.004,z+.040],[s*(x-w*.6),y-h*1.02,z+.004],[s*(x-w*.1),y-h*1.05,z-.020]],S.N(9)),[0,.2,1],smussa([[-.030,-.010],[.026,-.008],[.026,.008],[-.030,.010]],.007,true,2),78,1) // (dull: with the sun ahead smooth plastic here was a white plank)
}
// The blades of the packet, laid onto this screen (as in copie(), cabina.js). They lie outside, at the foot of the glass.
function tergi(S,donor,L,o){
  const first=S.size;S.copy(donor.cabin,(p,m)=>m>=40&&m<=43);const F=S.f
  for(let i=first;i<S.size;i++){const m=F[3*i],driver=m===40||m===42,a=driver?.037:.012,ax=driver?[-.652,.012]:[-.042,.002],u=S.t[2*i],v=S.t[2*i+1],q=[ax[0]+cos(a)*u-sin(a)*v,ax[1]+sin(a)*u+cos(a)*v],was=base(...q),now=add(lastra(L,...q),o);for(let j=0;j<3;j++)S.p[3*i+j]+=now[j]-was[j]}
}
// Accelerator and brake hang from the axis that the program turns them about (cockpit.js: role 11, 12), a rest for the left foot.
function pedali(S,c){
  const o=origine(c),P=(x,y,z)=>[x+o[0],y+o[1],z+o[2]],L=[X,unit([0,.80,-.60]),unit([0,.60,.80])]
  for(const [x,w,h,role] of [[-.235,.026,.082,11],[-.345,.044,.030,12]]){
    const q=P(x,.345,-.655);S.placca(q,[w,h],.012,.008,.003,76,1,L,{role,giri:3});for(let j=role===11?-3:-1;j<=(role===11?3:1);j++)S.placca(add(add(q,L[1],j*.021),L[2],.0016),[w*.80,.0034],.002,.0030,.0012,10,1,L,{role,giri:2,passi:1})
    S.guida(via([P(x,.475,-.611),P(x,.43,-.655),P(x,.36,-.672)],S.N(6,3)),X,smussa([[-.006,-.010],[.006,-.010],[.006,.010],[-.006,.010]],.003,true,2),76,1,{role})
  }
  S.placca(P(-.545,.335,-.70),[.040,.11],.02,.010,.004,10,1,[X,unit([0,.75,-.66]),unit([0,.66,.75])],{giri:3})
}
// Floor, bulkhead, the sides below the doors, the wall behind: carpet that keeps the light in.
function fondo(S,c){
  const W=c.W+.03,f=c.floor,zp=c.zr-.36
  S.telo(10,22,(u,v)=>[(2*u-1)*W,f,mix(zp+.08,c.coda,v)],15,1,{uv:(u,v,p)=>[p[0],p[2]]});S.telo(10,8,(u,v)=>[(2*u-1)*W,mix(f,c.yd-.12,v),mix(zp+.08,zp-.10,sqrt(v))],15,1,{out:Z,uv:(u,v,p)=>[p[0],p[1]]})
  for(const s of [-1,1]){S.telo(12,5,(u,v)=>[s*(W-.012*(1-v)),mix(f,c.yd-.06,v),mix(zp-.05,orlo(c,c.W)+.06,u)],15,1,{out:[-s,0,0],uv:(u,v,p)=>[p[2],p[1]]});S.telo(16,2,(u,v)=>[s*(W-.05*v),f+.055*(1-v)**2+.03,mix(-.56,c.coda-.5,u)],3,1,{out:[-s,1,0]})}
  S.telo(10,8,(u,v)=>[(2*u-1)*(W-.02),mix(f,c.sill+.02,v),mix(c.coda-.12,c.coda+.05,v)],14,1,{out:[0,0,-1],uv:(u,v,p)=>[p[0],p[1]]})
}

// Foot of the screen: rubber lip, black board with the slot that clears the glass.
function labbro(S,c,xs,fx){
  const yd=c.yf??c.yd,[[y0]]=c.vetro,su=y0-yd>.010?y0-.0045:yd // (where the foot of the glass stands higher than the board, a black wall goes up to it)
  if(su>yd)S.banda(xs,x=>{const f=fx(x);return [[f+.0020,su+.0015],[f+.0040,yd-.012]]},30,1)
  S.banda(xs,x=>{const f=fx(x);return [[f+.030,yd-.050],[f+.004,yd-.006,.004],[f-.006,yd-.013,.004],[f-.034,yd-.0105,.003],[f-.0365,yd-.034]]},1)
  S.guida(xs.map(x=>[x,su+.0015,-fx(x)-.001]),Y,giro(.0042,S.N(8,5)),17);S.banda(xs,x=>{const f=fx(x);return [[f-.034,yd-.036],[f-.049,yd-.036]]},3,.4)
}
// ---------------------------------------------------------------- the quiet house: one board from door to door, the air comes out of a dark slot above it
function volta(S,c){
  const {W,yd,zr}=c,[[y0,z0,w0]]=c.vetro,xs=tra(-(W+.014),W+.014,S.N(50)),fx=x=>-(z0-c.bow*(1-min(1,(x/w0)**2))),R=x=>-orlo(c,x)
  labbro(S,c,xs,fx)
  // the long top, one hide with a seam a hand's breadth before its rear edge
  const yf=c.yf??yd,top=x=>{const f=fx(x),r=R(x);return [[f-.0475,yf-.040],[f-.0485,yf-.0095,.0035,1],[mix(f,r,.34),mix(yf,yd,.36)+.0015,.30,2],[r+.075,mix(yd,yf,.10)+.0035,.20,3],[r+.0005,yd-.0010,.0135],[r+.0010,yd-.0265,.0040],[r+.026,yd-.0285]]}
  S.banda(xs,top,36,1,{passi:4});S.punto(xs,top,'a',x=>R(x)+.036,33,{passi:4})
  // the slot: dark, with leaves that steer the air
  S.banda(xs,x=>{const r=R(x);return [[r+.0035,yd-.0280],[r+.036,yd-.0280,0],[r+.036,yd-.0440,0],[r+.0040,yd-.0440]]},3,.6)
  if(S.q>.8)for(let x=-.66;x<=.6601;x+=.022){const r=R(x);S.quad(...[[r+.020,yd-.0285],[r+.035,yd-.0285],[r+.035,yd-.0435],[r+.020,yd-.0435]].map(([a,b])=>S.v([x,b,-a],[x>0?-1:1,0,.3],[a,b],30,.5)))}
  // the board
  const asse=x=>{const r=R(x);return [[r+.030,yd-.0445],[r+.0010,yd-.0445,.0024],[r-.0030,yd-.0720,.30,1],[r+.0030,yd-.1025,.0024],[r+.030,yd-.1025]]}
  S.banda(xs,asse,9,1,{passi:3,gira:true})
  // under it a hair of metal, and in the gap the line of light
  S.banda(xs,x=>{const r=R(x);return [[r+.030,yd-.1040],[r+.0006,yd-.1040,.0007],[r+.0010,yd-.1066,.0007],[r+.030,yd-.1066]]},58);S.banda(xs,x=>{const r=R(x);return [[r+.0060,yd-.1066],[r+.0060,yd-.1100]]},31)
  // the soft lower part: driver, middle, the lid before the passenger
  const basso=x=>{const r=R(x);return [[r+.030,yd-.1100],[r+.0010,yd-.1100,.0060,1],[r-.0135,yd-.150,.050,2],[r-.0010,yd-.208,.045,1],[r+.050,yd-.240,.020],[r+.130,yd-.250]]},teil=(a,b,n)=>{const t=tra(a,b,S.N(n));S.banda(t,basso,59,1,{capi:[.0026,.0026],passi:3});S.punto(t.map(x=>mix(a+.004,b-.004,(x-a)/(b-a))),basso,'b',yd-.1255,34,{passi:3,w:.0125})}
  teil(-(W+.014),-.1615,26);teil(-.158,.158,16);teil(.1615,W+.014,26)
  S.banda(xs,x=>{const r=R(x);return [[r+.034,yd-.106],[r+.018,yd-.112,.004],[r+.012,yd-.150,.03],[r+.024,yd-.206,.03],[r+.080,yd-.236]]},3,.5)
  // below it the grained plastic of the knees
  S.banda(tra(-(W+.014),W+.014,S.N(30)),x=>{const r=R(x);return [[r+.024,yd-.238],[r+.026,yd-.266,.012,2],[r+.105,yd-.430,.03,1],[r+.26,yd-.500]]},1)
  schermo(S,c,{x:.030,y:yd-.058,z:zr+.092,w:.165,h:.103,yaw:.16,back:.13})
}
// The lying screen: one sheet of black glass with a round edge, 7 mm thick, a shell of soft plastic behind, a short arm to the dash.
function schermo(S,c,{x,y,z,w,h,yaw,back,solo}){
  const ax=assi(yaw,back),[A,B,C]=ax,p=[x,y,z],r=.0095
  S.placca(p,[w,h],.0052,r,.0022,79,1,ax,{giri:8});S.placca(add(p,C,-.0036),[w-.0012,h-.0012],.0046,r-.001,.0008,58,1,ax,{giri:8})
  // the shell: falls off to the middle of the back
  const q=smussa([[-w,-h],[w,-h],[w,h],[-w,h]],r,true,S.N(6)),L=[...q,q[0]];S.net([[1,-.0055,0],[.985,-.0085,-.5],[.93,-.0125,-2],[.72,-.0215,-4],[.40,-.0265,-9],[.05,-.0275,-40]].map(([k,e,g])=>L.map(s=>({p:add(add(add(p,A,s.a*k),B,s.b*k),C,e),n:unit(add(add(C.map(v=>v*g),A,s.na),B,s.nb))}))),30)
  S.guida(via([add(p,C,-.020),add(p,C,-.055),[x,y-.012,c.zr-.05]],S.N(6,3)),Y,smussa([[-.028,-.045],[.028,-.045],[.028,.045],[-.028,.045]],.018,true,S.N(4)),30)
  // two pictures side by side: speed, gear, range and the car from one atlas, the map from the other; both paint their own black rim
  const W=w-.0020,H=h-.0020,rr=r-.0020,taglio=-w+.104,f=add(p,C,.0002),L1=(taglio+W)/2,m1=(taglio-W)/2,L2=(W-taglio)/2,m2=(W+taglio)/2
  if(solo){S.carta(f,W,H,rr,21,ax,undefined,1,{giri:S.N(6)});return}
  S.carta(add(f,A,m1),L1,H,0,20,ax,(u,v)=>[(.5+.5*u)*c.colonna,.5+.5*v],1,{sagoma:[[-L1,-H,rr],[L1,-H,0],[L1,H,0],[-L1,H,rr]],giri:S.N(6)})
  S.carta(add(f,A,m2),L2,H,0,21,ax,(u,v)=>[.5+.5*u,.5+.5*v],1,{sagoma:[[-L2,-H,0],[L2,-H,rr],[L2,H,rr],[-L2,H,0]],giri:S.N(6)})
}

// ---------------------------------------------------------------- the wheel, in its own frame: z towards the driver
// Its middle line at the angle w: a circle a little flat below, or the squared one that the hands know (cockpit-hands.js, hoop 1).
const orlatura=c=>{
  if(c.volante===1)return w=>{const u=cos(w),v=sin(w),r=(abs(u/.166)**3.52+abs(v/(v<0?.135:.149))**3.52)**(-1/3.52);return [r*u*c.R/.166,r*v+(v<0?.008:.015)*v*v,.002*v]}
  const ex=2/c.p;return w=>{const a=cos(w),d=sin(w);return [c.R*sign(a)*abs(a)**ex,(d>0?c.R:c.b)*sign(d)*abs(d)**ex,0]}
}
function volante(G,c){
  const {R,b}=c,n=G.N(98),pt=orlatura(c),k=G.N(16,10)
  // the rim: an egg on its side, fuller where the thumbs lie
  G.net(Array.from({length:n+1},(_,i)=>{const w=-PI/2+2*PI*i/n,P=pt(w),d=unit(sub(pt(w+.004),pt(w-.004))),N=[d[1],-d[0],0],pol=Math.exp(-(((abs(atan2(P[1],abs(P[0])))-.50)/.30)**2));return Array.from({length:k+1},(_,j)=>{const g=2*PI*j/k,u=cos(g),v=sin(g),a=.0164+.0010*pol,z=.0172+.0008*pol;return {p:add(add(P,N,u*a-(v>0?0:.0008*v)),Z,v*z),n:unit(add(N.map(e=>e*u/a),Z,v/z))}})}),80)
  // spokes left and right, black between two fine lines of metal; the rollers for the thumbs sit in a well
  for(const s of [-1,1]){
    const way=via([[s*.050,-.010,-.026],[s*.092,-.010,-.022],[s*.135,-.007,-.013],[s*(R-.006),-.002,-.004]],G.N(12)),w=t=>mix(.0300,.0195,liscio(0,.55,t))+.006*liscio(.72,1,t)
    G.guida(way,Y,t=>smussa((s>0?q=>q:q=>q.map(([a,b])=>[a,-b]).reverse())([[-w(t),-.008],[w(t),-.008],[w(t),.0065],[-w(t),.0065]]),.0045,true,G.N(3)),63,1)
    for(const g of [-1,1])G.tube(way.map((q,i)=>{const t=i/(way.length-1);return [q[0],q[1]+g*(w(t)-.0035),q[2]+.0068]}),.0009,64,1,G.N(7,5))
    const q=[s*.0985,-.0095,-.0140],ax=[X,Y,Z];G.placca(add(q,Z,.0012),[.0125,.0165],.004,.0055,.0012,64,1,ax,{giri:4});G.placca(add(q,Z,.0020),[.0112,.0152],.003,.0045,.0006,3,.3,ax,{giri:4})
    // the roller: a small barrel with ribs across
    {const m=G.N(22,12),r=.0085,l=.0075,z0=-.0052;G.net([-1,-.86,-.5,0,.5,.86,1].map(t=>Array.from({length:m+1},(_,i)=>{const g=2*PI*i/m,k=r*(1-.10*t*t-(abs(t)===1?.12:0));return {p:add(q,[t*l,k*cos(g),z0+k*sin(g)]),n:unit([t*.25+(abs(t)===1?sign(t)*1.2:0),cos(g),sin(g)]),t:[t*l,g*r]}})),7)}
    // two small keys beside it, only their edge to feel
    for(const y of [-1,1])G.placca([s*.0745,-.0100+y*.0095,-.0148],[.0070,.0070],.004,.0032,.0010,30,1,[X,Y,Z],{giri:3,arco:-.0006})
  }
  // the lower spoke: two legs with an opening between them
  for(const s of [-1,1])G.guida(via([[s*.026,-.042,-.028],[s*.030,-.085,-.022],[s*.042,-(b-.006),-.004]],G.N(9)),X,t=>smussa([[-mix(.0125,.0095,t),-.0075],[mix(.0125,.0095,t),-.0075],[mix(.0125,.0095,t),.0055],[-mix(.0125,.0095,t),.0055]],.0042,true,G.N(3)),64,1)
  // the pad with the bag in it, a dark gap all round, the sign of the make: a bolt in a ring
  const forma=[[-.050,-.052],[.050,-.052],[.0665,.030],[.0600,.0385],[-.0600,.0385],[-.0665,.030]],ax=[X,Y,Z];G.placca([0,-.004,-.0205],[.07,.05],.020,.020,.004,3,.6,ax,{sagoma:forma.map(([a,b])=>[a*1.035,b*1.04]),giri:6});G.placca([0,-.004,-.0065],[.07,.05],.018,.019,.0085,0,1,ax,{sagoma:forma,arco:.0105,anelli:6,giri:7,passi:5})
  G.placca([0,-.0455,-.0030],[.0400,.0088],.010,.0060,.0022,63,1,[X,unit([0,1,.20]),unit([0,-.20,1])],{giri:4,arco:.0008});G.tube(via([[-.0440,-.0330,-.0012],[-.0220,-.0337,.0022],[0,-.0340,.0033],[.0220,-.0337,.0022],[.0440,-.0330,-.0012]],G.N(10)),.0008,64,1,G.N(6,4))
  stemma(G,'volta',[0,.004,.0036],{k:.86,m:[64,79,64,3],nudo:true,fine:.7})
  // behind it all: the housing of the wheel, dark
  G.tornio([0,0,-.040],[[.062,-.012],[.062,.004,.006],[.045,.013,.006],[0,.013]],30,ax,44)
}
// From the wheel's frame into the car: the point (x,y,z) of the column.
const colonna=c=>{const s=sin(c.lean),k=cos(c.lean),h=[c.eye[0],c.eye[1]-c.hub[0],c.eye[2]-c.hub[1]];return (x,y,z)=>[h[0]+x,h[1]+y*k+z*s,h[2]-y*s+z*k]}
// Shell of the column and its two levers.
function piantone(S,c,{leve=1}={}){
  const P=colonna(c),up=sub(P(0,1,0),P(0,0,0)),way=tra(-.052,c.lungo??-.235,S.N(8)).map(z=>P(0,-.004-(z+.052)*.05,z))
  S.guida(way,X,t=>smussa([[-mix(.047,.066,t),-mix(.043,.060,t)],[mix(.047,.066,t),-mix(.043,.060,t)],[mix(.050,.070,t),mix(.034,.050,t)],[-mix(.050,.070,t),mix(.034,.050,t)]].map(([a,b])=>[a,b]),.020,true,S.N(5)),30,1,{tappi:true})
  for(const s of [-1,1])S.guida(tra(-.053,-.23,2).map(z=>P(s*(.0485+.0195*(-.053-z)/.18),-.008,z)),up,smussa([[-.0008,-.0009],[.0008,-.0009],[.0008,.0009],[-.0008,.0009]],0,true,1),3,.2)
  if(c.cambio){ // selector on the column: a strong bent lever with a fluted grip, the button for towing at its end
    const way=via([P(.040,.010,-.165),P(.095,.052,-.155),P(.158,.078,-.137),P(.205,.086,-.118)],S.N(12,6));S.guida(way,up,t=>giro(mix(.0098,.0078,t),S.N(12,7)),30,1);const e=way.at(-1),d=unit(sub(e,way.at(-2))),A=unit(cross(d,up)),B=cross(d,A),ax=[A,B,d];S.tornio(add(e,d,-.004),[[.0085,-.002],[.0128,.002,.004],[.0150,.020,.012,1],[.0142,.044,.010,1],[.0118,.058,.006],[0,.0600]],80,ax,24);S.pomello(add(e,d,.0585),.0072,.0036,64,ax,{n:18,b:.0010})}
  if(leve)for(const s of c.cambio?[-1]:[-1,1]){
    const way=via([P(s*.040,.004,-.078),P(s*.085,.008,-.076),P(s*.135,.016,-.068),P(s*.172,.024,-.060)],S.N(10,5)),r=t=>mix(.0088,.0066,t);S.guida(way,up,t=>smussa([[-r(t),-r(t)*1.25],[r(t),-r(t)*1.25],[r(t),r(t)*1.25],[-r(t),r(t)*1.25]],r(t)*.9,true,S.N(4)),30,1)
    const e=way.at(-1),d=unit(sub(e,way.at(-2))),A=unit(cross(d,up)),B=cross(d,A),ax=[A,B,d];S.pomello(add(e,d,-.0015),.0082,.0030,64,ax,{n:20,b:.0006});S.pomello(add(e,d,.0016),.0078,.0155,s>0?7:30,ax,{n:22,b:.0022,cima:30})
  }
}
// ---------------------------------------------------------------- doors of the quiet house: hide over the top, the board goes on, a line of light, a soft field, an armrest that grows out of it
function porta(S,c,s,za,zb,davanti){
  const {W,yd,zr}=c,T=z=>cima(c,z),ys=z=>yd-.0445+.020*liscio(-.62,.3,z),n=S.N((zb-za)*(davanti?13:6)),zs=tra(za,zb,n),pone=(z,a,b)=>[s*(W+a),b,z],giu=q=>q.map(([a,...r])=>[-a,...r]),capi=davanti?[.0022,.0022]:null,B=(sec,m,o,opt={})=>S.banda(opt.zs??zs,z=>giu(sec(z)),m,o,{pone,...opt})
  B(z=>[[-.044,T(z)-.060],[-.040,T(z)-.004,.004],[-.002,T(z)-.001,.024,1],[.017,mix(T(z),ys(z),.50),.034,1],[.0125,ys(z)+.0065,.009],[-.008,ys(z)+.0045]],36,1,{capi,passi:davanti?4:2})
  S.guida(zs.map(z=>[s*(W+.0405),T(z)-.001,z]),Y,giro(.0046,S.N(8,5)),17)
  // (before the dash there is only the top; from its rear edge on the door carries the same board)
  const da=max(za,orlo(c,W)-.020),zz=tra(da,zb,S.N((zb-da)*(davanti?16:7))),o={zs:zz},pa=davanti?3:2
  B(z=>[[-.004,ys(z)+.004],[-.004,ys(z)-.074]],3,.4,o)
  B(z=>[[-.010,ys(z)],[.0100,ys(z),.0024],[.0132,ys(z)-.0275,.30,1],[.0088,ys(z)-.0580,.0024],[-.010,ys(z)-.0580]],9,1,{...o,gira:true,capi})
  B(z=>[[-.010,ys(z)-.0595],[.0108,ys(z)-.0595,.0007],[.0106,ys(z)-.0621,.0007],[-.010,ys(z)-.0621]],58,1,o);B(z=>[[.0040,ys(z)-.0621],[.0040,ys(z)-.0655]],31,1,o)
  const basso=z=>[[-.012,ys(z)-.0655],[.0110,ys(z)-.0655,.0060,1],[.0290,ys(z)-.108,.060,2],[.0300,ys(z)-.190,.060,2],[.0200,ys(z)-.275,.020],[-.004,ys(z)-.278]];B(basso,68,1,{...o,capi,passi:pa})
  if(davanti)S.punto(zz.map(z=>mix(da+.004,zb-.004,(z-da)/(zb-da))),z=>giu(basso(z)),'b',z=>ys(z)-.081,34,{pone,passi:pa})
  // below: grained plastic with a pocket
  B(z=>[[-.010,ys(z)-.280],[.0170,ys(z)-.280,.004,1],[.026,ys(z)-.335,.03,1],[.030+.045*liscio(da+.02,da+.12,z)*(1-liscio(zb-.14,zb-.03,z)),ys(z)-.390,.012],[.030+.050*liscio(da+.02,da+.12,z)*(1-liscio(zb-.14,zb-.03,z)),ys(z)-.500,.03,1],[-.01,c.floor+.05]],1,1,o)
  // the armrest
  const z0=davanti?-.40:da+.10,z1=zb-.045,ya=z=>yd-.212+.012*(z-z0),k=z=>mix(.30,1,liscio(z0,z0+.17,z))*(1-.25*liscio(z1-.05,z1,z)),za_=tra(z0,z1,S.N(davanti?18:8)),arm=z=>[[.012,ya(z)+.012],[.030,ya(z)+.002,.012,1],[.030+.060*k(z),ya(z),.011,1],[.030+.066*k(z),ya(z)-.030,.016,1],[.030+.030*k(z),ya(z)-.074,.030],[.010,ya(z)-.092]]
  B(arm,75,1,{zs:za_,capi:davanti?[.012,.012]:null,passi:pa});if(davanti)S.punto(tra(z0+.05,z1-.016,S.N(16)),z=>giu(arm(z)),'a',z=>-(.030+.060*k(z)-.0155),34,{pone,passi:pa})
  // switches on a black plate, their ends turned up to the finger; the handle: a bar in a bowl
  const N=davanti&&s<0?4:1,zc=davanti?-.205:za+.32,q=[s*(W-.0575),ya(zc)+.0018,zc],ax=[[0,0,-s],[s,0,0].map(v=>-v*1),Y];S.placca(q,[.050,.0200],.003,.010,.0012,79,1,ax,{giri:4});for(let i=0;i<N;i++){const p=add(q,[N>1?s*(i%2?.0097:-.0097):0,.0016,N>1?(i<2?-.021:.019):0]);S.placca(p,[.0145,.0082],.003,.003,.0014,30,1,ax,{giri:3});S.placca(add(p,[0,.0014,-.0125]),[.0022,.0080],.002,.001,.0008,64,1,ax,{giri:2,passi:1})}
  if(davanti){const h=[s*(W-.0315),ys(-.30)-.128,-.300];S.placca(h,[.058,.017],.006,.016,.003,64,1,[[0,0,s],Y,[-s,0,0]],{giri:7});S.placca(add(h,[-s*.0012,0,0]),[.0555,.0145],.003,.0137,.001,3,.4,[[0,0,s],Y,[-s,0,0]],{giri:7})
    const lev=via([add(h,[-s*.004,0,-.046]),add(h,[-s*.0115,.001,-.020]),add(h,[-s*.0125,.001,.030])],S.N(8,4));S.guida(lev,Y,smussa([[-.0088,-.0026],[.0088,-.0026],[.0088,.0026],[-.0088,.0026]],.0024,true,3),64,1,{tappi:true})
    // speaker low in front: fine holes behind a ring
    const sp=[s*(W-.0812),c.floor+.205,-.285],bx=[[0,0,s],Y,[-s,0,0]];S.placca(sp,[.088,.088],.004,.088,.0015,58,1,bx,{giri:12});S.carta(add(sp,[-s*.0006,0,0]),.084,.084,.084,6,bx,undefined,1,{giri:12})
  }
}
// ---------------------------------------------------------------- between the seats: walls in hide, and in them, from front to back, what the car's plan names
// c.mensola: {y: its top below the eye, za, zb, w: half width, teile: [[name, z from, to]...]}
const parti={
  // two phones on cloth, tilted to the seats, a rib of metal between them
  vassoio(S,c,yt,o,za,zb){
    const l=[X,unit([0,.36,-1]),unit([0,1,.36])],p=[0,yt+.012,(za+zb)/2],h=(zb-za)/2;S.placca(p,[o,h],.008,.010,.002,30,1,l,{giri:4})
    for(const s of [-1,1]){S.placca(add(p,[s*o*.5,.0012,0]),[o*.45,h-.008],.002,.012,.001,13,1,l,{giri:5});S.placca(add(add(p,[s*o*.5,.0016,0]),l[1],-(h-.015)),[.030,.0014],.003,.001,.0006,64,1,l,{giri:2,passi:1})}
    S.placca(add(p,[0,.004,0]),[.0030,h-.008],.006,.003,.0015,58,1,l,{giri:3});S.telo(10,6,(u,v)=>[(2*u-1)*o,mix(yt+.046,yt+.135,v),mix(za+.005,c.zr,v**.7)],1,1,{out:[0,.3,1]})
  },
  // a lid of the same board as the dash
  coperchio(S,c,yt,o,za,zb){const z=(za+zb)/2,h=(zb-za)/2;S.placca([0,yt-.0012,z],[o,h],.012,.006,.0024,9,1,[Z,X,Y],{sagoma:[[-h,-o],[h,-o],[h,o],[-h,o]],giri:3});S.placca([0,yt+.0002,zb-.010],[.030,.0022],.001,.002,.0005,3,.5,[X,[0,0,-1],Y],{giri:2,passi:1})},
  // a plate with two holes for cups
  tazze(S,c,yt,o,za,zb){
    const zc=(za+zb)/2,H=(zb-za)/2,r=.0385,L=[X,[0,0,-1],Y];for(const s of [-1,1]){const C=[s*o*.5,yt-.0022,zc],n=S.N(28,20),qu=g=>{const a=cos(g),b=sin(g),e=min(o*.5/max(1e-6,abs(a)),H/max(1e-6,abs(b)));return [a*e,b*e]}
      S.net([0,.35,1].map(t=>Array.from({length:n+1},(_,i)=>{const g=2*PI*i/n,[x,y]=qu(g);return {p:[C[0]+mix((r+.0035)*cos(g),x,t),C[1],C[2]+mix((r+.0035)*sin(g),y,t)],n:Y}})),30)
      S.tornio(C,[[r+.0036,-.004],[r+.0036,.0006,.0008],[r+.0008,.0006,.0010],[r,-.012,.002],[r-.0015,-.066,.006],[r-.008,-.071,.004],[0,-.071]],64,L,24);S.tornio(add(C,Y,-.0705),[[r-.004,0],[r-.004,.003,.001],[r-.012,.0035,.001],[r-.013,.001,.001],[0,.001]],10,L,16)
      for(let i=0;i<3;i++){const g=i*2*PI/3+.5,d=[cos(g),0,sin(g)];S.placca(add(add(C,d,r-.0035),Y,-.030),[.006,.012],.006,.003,.002,10,1,[cross(Y,d).map(v=>-v),Y,d.map(v=>-v)],{giri:2,passi:2})}}
  },
  // two halves with a double seam
  bracciolo(S,c,yt,o,za,zb){
    const h=(zb-za)/2,p=[0,yt+.030,(za+zb)/2],L=[X,[0,0,-1],Y];for(const s of [-1,1])S.placca(add(p,X,s*(o*.5+.0072)),[o*.5+.0063,h],.045,.020,.013,75,1,L,{arco:.005,anelli:3,giri:5,passi:4})
    S.placca(add(p,Y,-.0445),[o+.0075,h-.006],.03,.018,.003,3,.4,L,{giri:4});for(const s of [-1,1])S.cucito(tra(-h+.025,h-.025,S.N(12)).map(z=>({p:add(p,[s*(o-.003),.0010,z]),n:unit([s*.10,1,0])})),34,.95,.0070)
  },
  // lever in a hide boot on a black gloss plate, a scale of letters beside it
  leva(S,c,yt,o,za,zb){
    const z=(za+zb)/2,h=(zb-za)/2,L=[X,[0,0,-1],Y],x=-.030;S.placca([0,yt+.0010,z],[o,h],.010,.009,.0016,79,1,L,{giri:5});S.placca([x,yt+.0026,z],[.0335,.0455],.004,.020,.0016,64,1,L,{giri:7})
    // the boot: folds that close towards the lever
    const n=S.N(32,20);S.net([[1,0],[.97,.010],[.80,.022],[.70,.030],[.50,.043],[.42,.050],[.30,.062],[.27,.070]].map(([k,e],i)=>Array.from({length:n+1},(_,j)=>{const g=2*PI*j/n,w=pow4(cos(g),sin(g)),f=1+.045*sin(4*g+.8)*(i%2?1:-.4)*(i?1:0);return {p:[x+.0305*k*w[0]*f,yt+.003+e,z+.0425*k*w[1]*f],n:unit([w[0],.55+(i%2?.5:-.2),w[1]])}})),14)
    S.tornio([x,yt+.071,z],[[.0088,0],[.0088,.012,.002],[.0066,.014,.001],[.0066,.030]],64,L,20,1);S.tornio([x,yt+.098,z],[[.0080,-.004],[.0180,.004,.010,1],[.0235,.030,.014,1],[.0205,.047,.010],[.0125,.0525,.006],[0,.0530]],80,L,30,1,{sx:.86});S.tornio([x,yt+.1470,z],[[.0125,0],[.0118,.0042,.0012],[0,.0046]],64,L,24,1)
    S.placca([x-.0155,yt+.133,z],[.0032,.0085],.003,.003,.0012,64,1,[[0,0,1],Y,[-1,0,0]],{giri:3})
    'PRND'.split('').forEach((t,i)=>S.card([x+.049,yt+.0032,z-.027+i*.018],X,[0,0,-1],.0052,.0052,22,1,cella(56+i),Y))
  },
  // a turning knob, knurled, that rises from the plate
  pomo(S,c,yt,o,za,zb){const z=(za+zb)/2,h=(zb-za)/2,L=[X,[0,0,-1],Y];S.placca([0,yt+.0010,z],[o,h],.010,.009,.0016,79,1,L,{giri:5});S.tornio([0,yt+.0022,z],[[.0355,-.004],[.0355,.0016,.001],[.0315,.0016,.001],[.0310,-.002]],64,L,40);S.pomello([0,yt,z],.0300,.0265,7,L,{n:44,b:.0020,cima:64});S.pomello([0,yt+.0262,z],.0225,.0012,79,L,{n:32,b:.0005});'PRND'.split('').forEach((t,i)=>S.card([.0475,yt+.0032,z-.0255+i*.017],X,[0,0,-1],.0050,.0050,22,1,cella(56+i),Y))},
  // an open bin with a ribbed mat
  vasca(S,c,yt,o,za,zb){const z=(za+zb)/2,h=(zb-za)/2;S.telo(tra(0,1,6),tra(0,1,6),(u,v)=>{const a=2*u-1,b=2*v-1,e=max(abs(a),abs(b));return [a*o,yt-.004-.046*liscio(1,.80,e),z+b*h]},1);S.placca([0,yt-.0485,z],[o*.80,h*.80],.004,.008,.0015,10,1,[X,[0,0,-1],Y],{giri:3});for(let i=-5;i<=5;i++)S.placca([0,yt-.0470,z+i*h*.13],[o*.72,.0012],.001,.001,.0006,10,1,[X,[0,0,-1],Y],{giri:2,passi:1})}
}
const pow4=(a,b)=>{const k=(abs(a)**3.2+abs(b)**3.2)**(-1/3.2);return [a*k,b*k]}
// cell i of the engraved legends (cockpit-dials.js, engravings)
const cella=i=>[i%8/8,1-(floor(i/8)+1)/8,(i%8+1)/8,1-floor(i/8)/8]
function mensola(S,c){
  const f=c.floor,{y,za,zb,w,teile}=c.mensola,yt=c.eye[1]-y,pone=(z,a,b)=>[a,b,z],zs=tra(za,zb,S.N(14)),muro=s=>[[w,f],[w+.002,yt-.120,.05,1],[w,yt-.004,.011],[w-.0165,yt-.0005,.0035],[w-.018,yt-.040]].map(([a,b,...r])=>[s*a,b,...r])[s>0?'slice':'reverse']()
  for(const s of [-1,1]){S.banda(zs,()=>muro(s),75,1,{pone,passi:3,capi:[0,.012]});S.punto(tra(za+.02,zb-.02,S.N(18)),()=>muro(s),'b',yt-.030,34,{pone,passi:3})}
  S.telo(6,3,(u,v)=>[(2*u-1)*w,mix(f,yt+.01,v),zb+.005],30,1,{out:Z});S.telo([0,1],tra(0,1,8),(u,v)=>[(2*u-1)*(w-.01),yt-.060,mix(za,zb,v)],3,.3)
  for(const [n,a,b] of teile)parti[n](S,c,yt,w-.0195,a,b)
}
// ---------------------------------------------------------------- a seat in one piece, its middle with fine holes, bolsters and back in plain hide
function poltrona(S,c,x,{dietro=false}={}){
  const q0=S.q;if(x===c.eye[0])S.q*=.6 // (the driver sits on his own)
  const h=c.eye[1]-.640,z0=c.eye[2]-.16,sp=q=>q.map(([a,...r])=>[-a,...r]).reverse()
  const cus=via([[x,h-.105,z0-.200],[x,h+.010,z0-.222],[x,h+.040,z0-.165],[x,h+.020,z0+.05],[x,h-.004,z0+.26],[x,h-.010,z0+.37]],S.N(16)),lo=t=>1-.05*liscio(.25,0,t)
  const mezzo=[[.152,.0045],[.076,-.002,.2,1],[-.076,-.002,.2],[-.152,.0045]],fuori=[[.262,-.130],[.264,-.030,.030,1],[.232,.040,.030,1],[.196,.042,.020],[.152,.0045]],due_=(P,sc,m,mm)=>{S.guida(P,X,t=>sez(mezzo.map(([a,...r])=>[a*sc(t),...r]),S.N(2)),m,1,{chiuso:false});for(const s of [-1,1])S.guida(P,X,t=>{const q=fuori.map(([a,b,...r])=>[a*sc(t),b,...r]);return sez(s>0?q:sp(q),S.N(3))},mm,1,{chiuso:false})
    for(const s of [-1,1]){const pts=P.map((p,i)=>{const d=unit(sub(P[min(P.length-1,i+1)],P[max(0,i-1)])),B=cross(d,X),t=i/(P.length-1);return {p:add(add(p,X,s*.1545*sc(t)),B,.0065),n:unit(add(B,X,-s*.35))}});S.cucito(pts,34,.95,.0070)}}
  due_(cus,lo,38,59)
  // the back: up from the hip, round over the head
  const k=.375,B=[x,h+.015,z0+.335],su_=(l,o=0)=>[x,B[1]+l*cos(k)-o*sin(k)*-1*0,B[2]+l*sin(k)+o],back=via([su_(-.03,-.03),su_(.12,-.022),su_(.30,-.008),su_(.47,.0),su_(.58,-.006),su_(.70,-.020),su_(.775,-.008),su_(.795,.030)],S.N(20)),stretto=t=>mix(.93,.80,liscio(.35,.68,t))*mix(1,.72,liscio(.68,.82,t))
  due_(back,stretto,38,59)
  // the shell behind, plain
  S.guida(back.map((p,i)=>{const t=i/(back.length-1);return add(p,[0,.02,.075-.045*liscio(.7,1,t)])}),X,t=>sez([[.258,.030],[.262,-.010,.02],[.235,-.050,.03,1],[-.235,-.050,.03],[-.262,-.010,.02],[-.258,.030]].map(([a,...r])=>[a*stretto(t),...r]).reverse(),S.N(3)),14,1,{chiuso:false})
  S.placca([x,h-.13,z0+.08],[.235,.045],.26,.03,.01,3,.6,[X,Y,Z],{giri:3})
  // buckle on the inner side
  const q=[x-sign(x)*.285,h+.030,z0+.30],d=unit([0,.95,-.25]),ax=[X,cross(d,X).map(v=>-v),d];S.placca(q,[.014,.024],.055,.006,.003,30,1,[[0,0,1],[-sign(x)*-1,0,0],Y].map((v,i)=>i===2?Y:v),{giri:3});S.placca(add(q,Y,.0008),[.008,.016],.001,.002,.0006,77,1,[[0,0,1],[sign(x),0,0],Y],{giri:2,passi:1});S.q=q0
}
// The bench behind, for the light and for a look over the shoulder.
function divano(S,c){
  const h=c.eye[1]-.64,z=c.coda-.72,pone=(x,a,b)=>[x,b,-a],xs=tra(-(c.W-.03),c.W-.03,S.N(16)),onda=x=>.010*cos(x/.225*PI)
  S.banda(xs,x=>[[-(z-.02),h-.16],[-(z-.03),h-.02,.03],[-(z+.03),h+.035+onda(x)*.4,.05,1],[-(z+.42),h-.005+onda(x),.05]].map(([a,b,...r])=>[a,b,...r]),59,1,{pone,capi:[.02,.02]})
  S.banda(xs,x=>[[-(z+.40),h-.02],[-(z+.62),h+.50+onda(x)*.6,.05,1],[-(z+.70),h+.53,.03],[-(z+.76),h+.40]].reverse(),59,1,{pone,capi:[.02,.02]})
  for(const x of [-.38,0,.38])S.placca([x,h+.585,z+.655],[.120,.060],.06,.045,.026,59,1,assi(0,.30),{arco:.006,anelli:3,giri:5,passi:4})
}
// ---------------------------------------------------------------- the house Mohawk: a soft top, a band with vents, a field of hide, a stack of real keys, dials under a hood, a screen that stands free
// An air vent: a frame of metal, a dark well, five leaves lying, three standing behind them, a tab to turn them by.
function bocchetta(S,p,[w,h],ax,{n=5}={}){
  const [A,B,C]=ax,P=(a,b,c)=>add(add(add(p,A,a),B,b),C,c);S.placca(p,[w,h],.012,.0075,.0016,64,1,ax,{giri:4});S.placca(P(0,0,.0004),[w-.0022,h-.0022],.004,.0058,.0009,3,.45,ax,{giri:4})
  const H=h-.0036,W=w-.0040;for(let i=0;i<n;i++){const y=-H+(2*H)*(i+.5)/n;S.net(tra(-W,W,S.N(3)).map(x=>[[.0098,.0006,0,1,.2],[.0112,0,0,.2,1],[.0098,-.0008,0,-1,.2],[.0006,-.0030,0,-1,0]].map(([c,b,na,nb,nc])=>({p:P(x,y+b+.0010,c-.0085),n:unit(add(add([0,0,0],B,nb),C,nc))}))),30)}
  for(const x of w<.04?[-.5,0,.5]:[-.66,-.33,0,.33,.66])S.quad(...[[-H,-.0095],[H,-.0095],[H,-.0040],[-H,-.0040]].map(([b,d])=>S.v(P(x*W,b,d),add(A,C,.6),[b,d],30,.5)))
  S.placca(P(0,-H+(2*H)*(n/2)/n,.0046),[.0068,.0042],.005,.0016,.0010,64,1,ax,{giri:3})
}
// A key with its sign: soft plastic with round edges, a hair of a gap round it.
function tasto(S,p,[w,h],ax,i,{m=30,k=.62,r=.0022}={}){S.carta(add(p,ax[2],-.0003),w+.0008,h+.0008,r+.0006,3,ax,undefined,.3,{giri:2});S.placca(add(p,ax[2],.0017),[w,h],.003,r,.0011,m,1,ax,{giri:3,passi:1,arco:.0003});if(i!=null){const e=min(w,h*1.25)*k;S.card(add(p,ax[2],.0022),ax[0],ax[1],e,e,22,1,cella(i),ax[2])}}
function mohawk(S,c){
  const {W,yd,zr}=c,[[y0,z0,w0]]=c.vetro,x0=c.eye[0],largo=c.quadro?c.quadro.x+.026:-1,xs=[...tra(-(W+.014),W+.014,S.N(30)),...(c.quadro?[-1,1]:[]).flatMap(s=>[.034,.012,-.010,-.030].map(e=>x0+s*(largo+e)))].sort((a,b)=>a-b).filter((x,i,l)=>!i||x-l[i-1]>.004),fx=x=>-(z0-c.bow*(1-min(1,(x/w0)**2))),R=x=>-orlo(c,x),buca=x=>c.quadro?liscio(largo+.034,largo-.030,abs(x-x0)):0
  labbro(S,c,xs,fx)
  // the top: rises a little towards the seats and rolls over the band
  const top=x=>{const f=fx(x),r=R(x);return [[f-.0475,yd-.040],[f-.0485,yd-.0095,.0035,1],[mix(f,r,.36),yd+.004-.046*buca(x),.30,2],[r+.080,yd+.0085-.041*buca(x),.20,2],[r+.0010,yd+.0005-.010*buca(x),.0170,0],[r+.0005,yd-.0275,.0050],[r+.026,yd-.0300]]}
  S.banda(xs,top,36,1,{passi:3});S.punto(xs,top,'a',x=>R(x)+.040,33,{passi:4})
  // the band: black, between the vents the strip of the car
  const banda=x=>{const r=R(x);return [[r+.024,yd-.0315],[r+.0050,yd-.0330,.0030],[r+.0085,yd-.0835,.0030],[r+.024,yd-.0850]]},pezzo=(a,b,m=30,n=8,g=false)=>S.banda(tra(a,b,S.N(n)),banda,m,1,{capi:[.0016,.0016],gira:g}),yv=yd-.0580,bk=(x,w,yaw)=>{const ax=assi(yaw,-.06);bocchetta(S,add([x,yv,-R(x)-.0045],ax[2],.0008),[w,.0235],ax)}
  const e=W-.028,v=.0600,lc=-(e-v),rc=e-v;for(const x of [lc,rc])bk(x,v,Math.atan((orlo(c,x+.01)-orlo(c,x-.01))/.02));for(const t of [-1,1])bk(t*.066,.0615,0)
  pezzo(-(W+.014),lc-v-.0012,30,3);pezzo(lc+v+.0012,-.1295,30,10);pezzo(.1295,rc-v-.0012,9,10,true);pezzo(rc+v+.0012,W+.014,30,3);S.placca([0,yv,-R(0)-.012],[.13,.026],.01,.003,.001,30,1,[X,Y,Z],{giri:2})
  const radi=xs.filter((_,i)=>i%3===0||i===xs.length-1);S.banda(radi,x=>{const r=R(x);return [[r+.040,yd-.0290],[r+.030,yd-.0300],[r+.030,yd-.0860],[r+.040,yd-.0880]]},3,.4)
  // a line of metal, under it the field of hide with its seam
  S.banda(xs,x=>{const r=R(x);return [[r+.030,yd-.0862],[r+.0020,yd-.0862,.0008],[r+.0025,yd-.0892,.0008],[r+.030,yd-.0892]]},58)
  const campo=x=>{const r=R(x);return [[r+.030,yd-.0915],[r+.0040,yd-.0915,.0060,1],[r-.0110,yd-.130,.050,2],[r+.0020,yd-.182,.035,1],[r+.048,yd-.203,.015]]},sotto=x=>{const r=R(x);return [[r+.040,yd-.205],[r+.0155,yd-.2065,.0060,1],[r+.0060,yd-.258,.060,2],[r+.0560,yd-.352,.035,1],[r+.150,yd-.372]]}
  for(const [a,b,n] of [[-(W+.014),-.1665,14],[.1665,W+.014,14]]){const t=tra(a,b,S.N(n));S.banda(t,campo,37,1,{capi:[.0024,.0024],passi:2});S.punto(t.map(x=>mix(a+.004,b-.004,(x-a)/(b-a))),campo,'b',yd-.1060,34,{passi:3})}
  // below: the lid before the passenger with its latch, the shell round the column
  for(const [a,b,n] of [[-(W+.014),-.1665,11],[.1665,.1985,2],[.2010,W-.030,10],[W-.0275,W+.014,2]])S.banda(tra(a,b,S.N(n)),sotto,1,1,{capi:[.0018,.0018],passi:2});{const x=.44,r=R(x);S.placca([x,yd-.232,-r-.0095],[.030,.0090],.006,.004,.0018,30,1,assi(0,-.18),{giri:4});S.placca([x,yd-.2345,-r-.0080],[.022,.0042],.002,.002,.0008,3,.3,assi(0,-.18),{giri:3})}
  S.banda(radi,x=>{const r=R(x);return [[r+.045,yd-.090],[r+.030,yd-.100],[r+.030,yd-.260],[r+.110,yd-.400],[r+.30,yd-.450]]},3,.4)
  clima(S,c);if(c.lastrone){lastrone(S,c);return}
  strumenti(S,c);const q=c.schermo2;schermo(S,c,{x:q[0],y:q[1],z:q[2],w:q[3],h:q[4],yaw:q[5],back:q[6],solo:true})
}
// One glass from the driver's door to the middle of the car, thin and with round corners, standing on a low foot; dials and map lie side by side in it.
function lastrone(S,c){
  const q=c.lastrone,ax=assi(q.yaw??0,q.back),[A,B,C]=ax,P=(a,b,d=0)=>add(add(add([q.x,q.y,q.z],A,a),B,b),C,d),r=.016
  S.placca(P(0,0),[q.w,q.h],.0058,r,.0024,79,1,ax,{giri:8});S.placca(P(0,0,-.0040),[q.w-.0012,q.h-.0012],.0050,r-.001,.0008,58,1,ax,{giri:8})
  const g=smussa([[-q.w,-q.h],[q.w,-q.h],[q.w,q.h],[-q.w,q.h]],r,true,S.N(6)),L=[...g,g[0]];S.net([[1,1,-.0060,0],[.992,.96,-.0100,-.5],[.97,.86,-.0165,-2],[.86,.60,-.0280,-4],[.40,.30,-.0330,-9],[.05,.05,-.0340,-40]].map(([k,j,e,n])=>L.map(s=>({p:P(s.a*k,s.b*j,e),n:unit(add(add(C.map(v=>v*n),A,s.na),B,s.nb))}))),30)
  for(const [m,[a,x,y]] of [[20,q.a],[21,q.b]])S.carta(P(a,0,.0003),x,y,.0070,m,ax,undefined,1,{giri:S.N(5)})
  S.placca(P(0,-q.h-.0060,-.022),[q.w-.060,.0130],.030,.008,.004,30,1,ax,{giri:4}) // its foot
}
// The middle: keys and two knobs on a black plate, below it a niche for the telephone with its sockets.
function clima(S,c){
  const {yd,zr}=c,k=.115,ax=assi(0,k),[A,B,C]=ax,p=[0,yd-.1310,zr+.0065],P=(a,b,d=0)=>add(add(add(p,A,a),B,b),C,d);S.placca(p,[.1620,.0405],.030,.0075,.0022,79,1,ax,{giri:5})
  for(const s of [-1,1]){S.tornio(P(s*.1250,0,.0003),[[.0268,-.002],[.0268,.0014,.0009],[.0246,.0014,.0009],[.0242,-.001]],64,ax,32);S.pomello(P(s*.1250,0),.0232,.0205,7,ax,{n:32,b:.0016,cima:30});S.tornio(P(s*.1250,0,.0204),[[.0172,-.0004],[.0166,.0007,.0005],[0,.0007]],79,ax,24);S.placca(P(s*.1250,.0194,.0208),[.0009,.0030],.001,.0006,.0004,64,1,ax,{giri:1,passi:1})}
  // keys: seats and heat outside, air and glass inside, the triangle in the middle
  const w=.0138,h=.0092,r1=.0132,r2=-.0132;for(const [i,x,y] of [[33,-.0735,r1],[36,-.0415,r1],[34,.0415,r1],[37,.0735,r1],[51,-.0735,r2],[38,-.0415,r2],[52,.0415,r2],[47,.0735,r2]])tasto(S,P(x,y),[w,h],ax,i);S.placca(P(0,0,.0016),[.0215,.0215],.003,.0045,.0012,30,1,ax,{giri:4,arco:.0004});S.card(P(0,.0004,.0024),A,B,.0125,.0125,22,1,cella(35),C)
  // niche: floor with a rubber mat, back wall, two sockets, a lip of metal
  const y=yd-.1760;S.banda(tra(-.1640,.1640,S.N(8)),()=>[[-(zr+.010),y],[-(zr+.006)+.010,y-.004,.004],[-(zr-.110),y-.006,.012],[-(zr-.112),y-.075,.012],[-(zr+.018),y-.082,.004],[-(zr+.022),y-.110]],1,1);S.placca([0,y-.0755,zr-.045],[.135,.052],.004,.012,.0015,10,1,[X,[0,0,-1],Y],{giri:4})
  for(const x of [-.045,.045]){S.placca([x,y-.036,zr-.1085],[.0085,.0055],.003,.0015,.0008,58,1,[X,Y,Z],{giri:3});S.placca([x,y-.036,zr-.1080],[.0062,.0030],.002,.001,.0004,3,.2,[X,Y,Z],{giri:2,passi:1})}
}
// Dials under a hood. c.quadro: {x: half width, h: half height, y above the dash, z ahead of its rear edge, back, anelli: two rings of metal round the dials}
function strumenti(S,c){
  const {yd,zr}=c,q=c.quadro,x0=c.eye[0],ax=assi(0,q.back),[A,B,C]=ax,p=[x0,yd+q.y,zr-q.z],P=(a,b,d=0)=>add(add(add(p,A,a),B,b),C,d),W=q.x+.026
  // glass and mask, the picture on it: the whole of the dials' canvas
  S.placca(P(0,0,-.0016),[q.x+.009,q.h+.009],.012,.010,.0014,79,1,ax,{giri:6});S.carta(P(0,0,.0002),q.x,q.h,.006,20,ax,undefined,1,{giri:4})
  if(q.anelli)for(const s of [-1,1])S.tornio(P(s*q.x*q.anelli[0],q.h*q.anelli[2],.0002),[[q.anelli[1]+.0045,0],[q.anelli[1]+.0040,.0035,.0015],[q.anelli[1]+.0014,.0050,.0012],[q.anelli[1]-.0006,.0010,.0006],[q.anelli[1]-.0008,-.001]],64,ax,32)
  // the frame round it, falls back to the glass
  const giu=smussa([[-q.x-.009,-q.h-.009],[q.x+.009,-q.h-.009],[q.x+.009,q.h+.009],[-q.x-.009,q.h+.009]],.010,true,S.N(6)),L=[...giu,giu[0]];S.net([[0,-.0016,-.6],[.010,.030,-.5],[.017,.052,-.2],[.020,.056,.8]].map(([e,d,n])=>L.map(g=>({p:P(g.a+g.na*e,g.b+g.nb*e*(g.nb>0?.55:1),d*(g.nb<-.5?.5:1)),n:unit(add(add(C.map(v=>v*(n+.7)),A,-g.na*(1-max(0,n))),B,-g.nb*(1-max(0,n))))}))),30)
  // the hood: soft like the top, a seam along its front edge
  const H=(x,k)=>{const u=min(1,abs((x-x0)/W));return k*(1-u**3.4)**(1/3.4)},zf=c.zr-q.z+.072*cos(q.back)+q.h*-sin(q.back),yt=yd+q.y+(q.h+.012)*cos(q.back)+.006,hood=x=>{const u=min(1,abs((x-x0)/W)),t=yd-(q.piede??.012)+H(x,yt-yd+(q.piede??.012)+.012),z=-(zf-.020*u*u);return [[z+.200,min(yd-.030,t)],[z+.110,mix(yd-.010,t,.62),.06,2],[z+.040,t-.002,.05,2],[z,t-.0005,.0065],[z+.0010,t-.0135,.0055],[z+.060,t-.018,.02,1],[z+.110,t-.026]]},xx=[...tra(-1,1,S.N(22,12))].map(t=>x0+W*sin(t*PI/2)*.9995);S.banda(xx,hood,36,1,{passi:3});S.punto(xx.slice(2,-2),hood,'a',x=>-(zf-.020*min(1,abs((x-x0)/W))**2)+.0170,33,{passi:4,w:.0070})
}
// Three spokes, a round pad, keys on both sides that glow at night.
function volante2(G,c){
  const {R,b}=c,n=G.N(98),pt=orlatura(c),k=G.N(16,10),ax=[X,Y,Z],giusto=s=>q=>s>0?q:q.map(([a,...r])=>[-a,...r]).reverse()
  G.net(Array.from({length:n+1},(_,i)=>{const w=-PI/2+2*PI*i/n,P=pt(w),d=unit(sub(pt(w+.004),pt(w-.004))),N=[d[1],-d[0],0],pol=Math.exp(-(((abs(atan2(P[1],abs(P[0])))-.52)/.24)**2));return Array.from({length:k+1},(_,j)=>{const g=2*PI*j/k,u=cos(g),v=sin(g),a=.0164+.0012*pol,z=.0172+.0008*pol;return {p:add(add(P,N,u*a),Z,v*z),n:unit(add(N.map(e=>e*u/a),Z,v/z))}})}),80)
  // the arms: a fork of satin metal, in it a black field with keys
  for(const s of [-1,1]){
    G.guida(via([[s*.046,-.012,-.030],[s*.085,-.013,-.024],[s*.130,-.010,-.014],[s*(R-.005),-.004,-.004]],G.N(12)),Y,t=>smussa((s>0?q=>q:q=>q.map(([a,b])=>[a,-b]).reverse())([[-mix(.0400,.0230,t),-.0085],[mix(.0380,.0215,t),-.0085],[mix(.0380,.0215,t),.0060],[-mix(.0400,.0230,t),.0060]]),.0070,true,G.N(4)),63,1)
    for(const g of [-1,1])G.tube(tra(.06,.97,G.N(5)).map(t=>{const q=[[s*.046,-.012,-.030],[s*.085,-.013,-.024],[s*.130,-.010,-.014],[s*(R-.005),-.004,-.004]],k=min(2,Math.floor(t*3)),e=t*3-k,p=add(q[k].map(v=>v*(1-e)),q[k+1],e);return [p[0],p[1]+g*(mix(.0390,.0222,t)-.0052),p[2]+.0062]}),.00085,64,1,G.N(7,5))
    const f=smussa(giusto(s)([[.058,-.040],[.098,-.034],[.126,-.0245],[.1275,.0055],[.098,.0150],[.058,.0185]].map(([a,b])=>[a,b])),.008,true,G.N(4)).map(q=>[q.a*s*s,q.b]),zf=x=>-.0185+.110*max(0,abs(x)-.085)*.42
    {const L=[...f,f[0]],mz=[s*.092,-.010];G.net([[1,-.006],[1,.0012],[.975,.0026]].map(([e,d],i)=>L.map(([a,b])=>({p:[mz[0]+(a-mz[0])*e,mz[1]+(b-mz[1])*e,zf(a)+d],n:unit([(a-mz[0])*(i<2?1:.2),(b-mz[1])*(i<2?1:.2),i<1?0:i<2?.02:.05])}))),79);const m=G.v([mz[0],mz[1],zf(mz[0])+.0028],Z,[0,0],79,1),r=L.map(([a,b])=>G.v([mz[0]+(a-mz[0])*.975,mz[1]+(b-mz[1])*.975,zf(a)+.0026],Z,[a,b],79,1));for(let i=1;i<r.length;i++)G.tri(m,r[i-1],r[i])}
    const K=(x,y,w,h,i)=>tasto(G,[s*x,y,zf(x)+.0026],[w,h],ax,i,{k:.70});K(.0720,.0060,.0080,.0062,s<0?20:24);K(.0720,-.0265,.0080,.0062,s<0?21:23);K(.1110,-.0035,.0085,.0060,s<0?29:30);K(.1110,-.0195,.0085,.0060,s<0?28:16)
    G.tornio([s*.0915,-.0100,zf(.0915)+.0026],[[.0118,-.002],[.0118,.0022,.0010],[.0074,.0026,.0008],[.0070,.0014,.0006],[0,.0016]],30,ax,28);for(const [i,a] of [[s<0?26:18,-1],[s<0?27:19,1]])G.card([s*.0915+a*.0094,-.0100,zf(.0915)+.0052],X,Y,.0020,.0020,22,1,cella(i),Z)
  }
  G.guida(via([[0,-.040,-.032],[0,-.085,-.024],[0,-(b-.005),-.004]],G.N(8)),X,t=>smussa([[-mix(.028,.020,t),-.0085],[mix(.028,.020,t),-.0085],[mix(.028,.020,t),.0055],[-mix(.028,.020,t),.0055]],.0050,true,G.N(3)),8,1);G.placca([0,-.098,-.0150],[.0095,.026],.004,.0095,.0010,30,1,[X,unit([0,1,-.22]),unit([0,.22,1])],{giri:5})
  // the pad: a soft shield, its gap, the sign of the make (an oval with two waves)
  const truck=c.casa==='ironwood',forma=truck?[[-.044,-.056],[.044,-.056],[.0610,-.034],[.0610,.032],[.046,.0465],[-.046,.0465],[-.0610,.032],[-.0610,-.034]]:[[-.034,-.052],[.034,-.052],[.0560,-.018],[.0560,.026],[.036,.0405],[-.036,.0405],[-.0560,.026],[-.0560,-.018]];G.placca([0,-.004,-.0215],[.07,.05],.020,.022,.004,3,.6,ax,{sagoma:forma.map(([a,b])=>[a*1.035,b*1.04]),giri:5});G.placca([0,-.004,-.0055],[.07,.05],.020,.021,.0085,0,1,ax,{sagoma:forma,arco:.0085,anelli:6,giri:5,passi:4})
  if(truck)stemma(G,'ironwood',[0,.000,.0028],{k:1.12,m:[64,79,64,3]});else stemma(G,'mohawk',[0,.001,.0026],{k:.80,m:[64,79,64,3],fine:.62})
  G.tornio([0,0,-.044],[[.058,-.014],[.058,.004,.006],[.042,.015,.006],[0,.015]],30,ax,44)
}
// Doors: soft top, a line of metal, a field of cloth, an armrest from end to end with a grip and the keys of the windows, a pocket and a speaker below.
function porta2(S,c,s,za,zb,davanti){
  const {W}=c,T=z=>cima(c,z),pone=(z,a,b)=>[s*(W+a),b,z],giu=q=>q.map(([a,...r])=>[-a,...r]),n=S.N((zb-za)*(davanti?13:4)),zs=tra(za,zb,n),pa=davanti?2:1,capi=davanti?[.0022,.0022]:null,B=(sec,m,o,opt={})=>S.banda(opt.zs??zs,z=>giu(sec(z)),m,o,{pone,passi:pa,...opt}),da=max(za,orlo(c,W)-.020),zz=tra(da,zb,S.N((zb-da)*(davanti?13:4))),o={zs:zz}
  B(z=>[[-.044,T(z)-.060],[-.040,T(z)-.004,.004],[.002,T(z)+.001,.020,1],[.0235,T(z)-.030,.030,1],[.0270,T(z)-.088,.012],[.004,T(z)-.0915]],36,1,{capi,passi:davanti?4:2});S.guida(zs.map(z=>[s*(W+.0405),T(z)-.001,z]),Y,giro(.0046,S.N(8,5)),17)
  if(davanti)S.punto(zz.map(z=>mix(da+.004,zb-.004,(z-da)/(zb-da))),z=>giu([[-.044,T(z)-.060],[-.040,T(z)-.004,.004],[.002,T(z)+.001,.020,1],[.0235,T(z)-.030,.030,1],[.0270,T(z)-.088,.012],[.004,T(z)-.0915]]),'b',z=>T(z)-.0740,33,{pone,passi:4})
  B(z=>[[.000,T(z)-.0915],[.000,T(z)-.215]],3,.4,o)
  B(z=>[[.002,T(z)-.0930],[.0215,T(z)-.0930,.0010],[.0225,T(z)-.1030,.0010],[.002,T(z)-.1030]],9,1,{...o,gira:true,capi})
  B(z=>[[.002,T(z)-.1055],[.0160,T(z)-.1055,.0040,1],[.0240,T(z)-.150,.060,2],[.0180,T(z)-.2090,.0040],[.002,T(z)-.2095]],32,1,{...o,capi})
  // armrest: rises forward to the keys, a deep grip in it
  const ya=z=>T(z)-.216+.028*liscio(-.05,-.42,z)*(davanti?1:0),k=z=>mix(.55,1,liscio(da,da+.12,z)),arm=z=>[[.002,ya(z)+.004],[.030,ya(z)+.002,.012,1],[.030+.054*k(z),ya(z),.0125,1],[.030+.058*k(z),ya(z)-.034,.018,1],[.030+.020*k(z),ya(z)-.085,.028],[.002,ya(z)-.100]];B(arm,75,1,{...o,capi:davanti?[.010,.010]:null});if(davanti)S.punto(tra(da+.03,zb-.016,S.N(18)),z=>giu(arm(z)),'a',z=>-(.030+.054*k(z)-.0150),34,{pone,passi:pa})
  const L=[[0,0,-s],[-s,0,0],Y]
  if(davanti){
    const zc=-.275,pe=(ya(zc+.02)-ya(zc-.02))/.04,q=[s*(W-.0530),ya(zc)+.0018,zc],nx=unit([0,1,-pe]),l=[unit([0,-s*pe,-s]),[-s,0,0],nx];S.placca(q,[.070,.0205],.004,.008,.0014,79,1,l,{giri:4})
    const N=s<0?4:1;for(let i=0;i<N;i++){const e=add(add(q,l[0],N>1?(i<2?.026:-.012):.0),l[1],N>1?(i%2?.0100:-.0100):0);S.placca(add(e,nx,.0016),[.0150,.0084],.003,.0028,.0014,30,1,l,{giri:3});S.placca(add(add(e,nx,.0030),l[0],s*-.0120),[.0024,.0082],.002,.001,.0008,30,1,l,{giri:2,passi:1})}
    if(s<0){S.pomello(add(add(q,l[0],-.048),nx,.0002),.0100,.0100,30,[l[0],l[1],nx],{n:24,b:.0014});tasto(S,add(add(q,l[0],-.030),l[1],.0125),[.0058,.0052],l,null)}
    // grip: a well in the armrest with a bridge over it
    const g=[s*(W-.0560),0,-.105];g[1]=ya(g[2])+.0006;S.placca(g,[.056,.0215],.002,.0200,.0008,3,.35,L,{giri:7})
    // lever of the lock in a bowl
    const h=[s*(W-.0245),T(-.33)-.152,-.345],bx=[[0,0,s],Y,[-s,0,0]];S.placca(h,[.052,.0190],.006,.017,.003,30,1,bx,{giri:7});S.placca(add(h,[-s*.0012,0,0]),[.0495,.0165],.003,.0155,.001,3,.4,bx,{giri:7});S.guida(via([add(h,[-s*.004,0,-.042]),add(h,[-s*.0115,.001,-.018]),add(h,[-s*.0125,.001,.030])],S.N(8,4)),Y,smussa([[-.0100,-.0026],[.0100,-.0026],[.0100,.0026],[-.0100,.0026]],.0024,true,3),64,1,{tappi:true})
  }
  // below
  B(z=>[[.002,ya(z)-.100],[.0230,ya(z)-.102,.004,1],[.028,ya(z)-.150,.03,1],[.032+.045*liscio(da+.02,da+.12,z)*(1-liscio(zb-.14,zb-.03,z)),ya(z)-.215,.012],[.032+.050*liscio(da+.02,da+.12,z)*(1-liscio(zb-.14,zb-.03,z)),ya(z)-.330,.03,1],[-.01,c.floor+.05]],1,1,o)
  if(davanti){const sp=[s*(W-.0835),c.floor+.168,-.285],bx=[[0,0,s],Y,[-s,0,0]];S.placca(sp,[.086,.086],.004,.086,.0015,58,1,bx,{giri:12});S.carta(add(sp,[-s*.0006,0,0]),.082,.082,.082,6,bx,undefined,1,{giri:12})}
}
// Over the mirror: two lamps for reading, a case for glasses; grips over the doors.
function cielino(S,c){
  const [,[y1,z1,w1]]=c.vetro,z=z1-c.bow+.150,y=c.tetto-.012,L=[X,unit([0,.10,1]),unit([0,-1,.10])],p=[0,y,z],P=(a,b,d=0)=>add(add(add(p,L[0],a),L[1],b),L[2],d);S.placca(p,[.075,.095],.012,.018,.005,13,1,L,{giri:5});for(const s of [-1,1]){S.placca(P(s*.040,-.050,.0012),[.024,.018],.003,.006,.0012,30,1,L,{giri:4});S.tornio(P(s*.040,-.050,.0012),[[.0125,0],[.0120,.0012,.0006],[0,.0024]],79,L,24)};S.placca(P(0,.030,.0010),[.055,.040],.002,.008,.0010,30,1,L,{giri:4})
  if(c.aux){S.placca(P(0,.128),[.092,.024],.010,.008,.004,30,1,L,{giri:4});for(let i=0;i<c.aux;i++){const e=P((i-(c.aux-1)/2)*.0290,.128,.0022);S.placca(e,[.0118,.0165],.004,.0030,.0014,63,1,L,{giri:3});S.placca(add(e,L[1],-.0100),[.0050,.0009],.0008,.0006,.0004,60,1,L,{giri:1,passi:1})}}
  for(const s of [-1,1]){const x=s*((c.wr??w1)+.018),g=via([[x,y1+.004,.10],[x-s*.022,y1-.024,.125],[x-s*.026,y1-.030,.20],[x-s*.022,y1-.024,.275],[x,y1+.004,.30]].map(([a,b,d])=>[a,b,d+z1+.10]),S.N(10));S.guida(g,Y,smussa([[-.0060,-.0085],[.0060,-.0085],[.0060,.0085],[-.0060,.0085]],.0048,true,S.N(2)),30,1)}
}
// ---------------------------------------------------------------- the house Ironwood: upright and square. A roll of saddle hide runs from door to door and arches over the dials like the front of a saddle; under it a wall of dark
// wood into which vents, dials and the middle are let, framed in metal; below a second roll. Everything is big enough for gloves.
const gobba=(c,x)=>c.arco*(1-liscio(.17,.27,abs(x-c.eye[0]))),rett=(x,y0,y1)=>[[-x,y0],[x,y0],[x,y1],[-x,y1]]
// A knob with ribs on a ring, its cap of black glass with a line that points.
function manopola(S,P,r,h,ax,{giu=0,m=7}={}){
  S.tornio(P(0,0,.0003),[[r+.0036,-.002],[r+.0036,.0014,.0009],[r+.0012,.0014,.0009]],64,ax,24);S.pomello(P(0,0),r,h,m,ax,{n:28,b:.0018,cima:30});S.tornio(P(0,0,h-.0001),[[r*.74,-.0004],[r*.715,.0007,.0005],[0,.0007]],79,ax,20)
  const a=giu;S.placca(P(sin(a)*r*.84,cos(a)*r*.84,h+.0002),[.0009,.0030],.001,.0006,.0004,64,1,[add(ax[0].map(v=>v*cos(a)),ax[1],-sin(a)),add(ax[1].map(v=>v*cos(a)),ax[0],sin(a)),ax[2]],{giri:1,passi:1})
}
function ironwood(S,c){
  const {W,yd,yf,zr}=c,[[,z0,w0]]=c.vetro,x0=c.eye[0],E=c.quadro.x+.029,xs=[...tra(-(W+.014),W+.014,S.N(42)),...[-1,1].flatMap(s=>tra(.164,.276,S.N(9,7)).map(e=>x0+s*e))].sort((a,b)=>a-b).filter((x,i,l)=>!i||x-l[i-1]>.0085),fx=x=>-(z0-c.bow*(1-min(1,(x/w0)**2))),R=x=>-orlo(c,x),H=x=>gobba(c,x),yaw=x=>Math.atan((orlo(c,x+.01)-orlo(c,x-.01))/.02)
  labbro(S,c,xs,fx)
  // black hide up to the glass, then the roll with its seam
  const top=x=>{const f=fx(x),r=R(x),h=H(x);return [[f-.0475,yf-.040],[f-.0485,yf-.0095,.0035,1],[mix(f,r+.23,.55),mix(yf,yd+.018,.55)+.004,.30,2],[r+.200,yd+.0165+h*.35,.20,2],[r+.069,yd+.0085+h,.0040],[r+.066,yd+.0010+h]]}
  const rullo=x=>{const r=R(x),h=H(x);return [[r+.0665,yd+.0005+h],[r+.0640,yd+.0080+h,.0045,1],[r+.010,yd+.0060+h,.026,2],[r-.0060,yd-.0200+h,.020,2],[r+.0010,yd-.0425+h,.0065],[r+.034,yd-.0450+h]]}
  S.banda(xs,top,36,1,{passi:2});S.banda(xs,rullo,37,1,{passi:3});S.punto(xs,rullo,'a',x=>R(x)+.046,34,{passi:4})
  // the wall of wood between two lines of metal, open before the dials; dark behind it
  const muro=x=>{const r=R(x),h=H(x);return [[r+.034,yd-.0492+h],[r+.0085,yd-.0492+h,.0030],[r+.0070,yd-.115,.30,1],[r+.0085,yd-.1845,.0030],[r+.030,yd-.1845]]},pezzo=(a,b,n)=>S.banda(tra(a,b,S.N(n)),muro,9,1,{capi:[.0012,.0012],gira:true});pezzo(-(W+.014),x0-E-.0030,9);pezzo(x0+E+.0030,W+.014,24)
  S.banda(xs,x=>{const r=R(x),h=H(x);return [[r+.034,yd-.0455+h],[r+.0042,yd-.0455+h,.0007],[r+.0046,yd-.0478+h,.0007],[r+.034,yd-.0478+h]]},58)
  for(const [a,b,n] of [[-(W+.014),x0-E-.003,9],[x0+E+.003,W+.014,22]])S.banda(tra(a,b,S.N(n)),x=>{const r=R(x);return [[r+.034,yd-.1862],[r+.0030,yd-.1862,.0007],[r+.0034,yd-.1890,.0007],[r+.034,yd-.1890]]},58)
  const radi=xs.filter((_,i)=>i%3===0||i===xs.length-1);for(const l of [radi.filter(x=>x<x0-E).concat(x0-E),[x0+E,...radi.filter(x=>x>x0+E)]])S.banda(l,x=>{const r=R(x);return [[r+.050,yd-.0400],[r+.0320,yd-.0420],[r+.0320,yd-.1900],[r+.050,yd-.1950]]},3,.4)
  // four standing vents
  for(const x of [-(W-.048),x0+E+.036,c.plancia.x+c.plancia.w+.036,W-.048]){const [A,B,C]=assi(yaw(x),-.02);bocchetta(S,add([x,yd-.1165,-R(x)-.0072],C,.0008),[.0260,.0535],[A,B,C],{n:9})}
  // left of the dials: the lamps, the four driven wheels, the brake of the trailer
  {const ax=assi(yaw(-.675),0),q=[-.675,yd-.0980,-R(-.675)-.0068],P=(d)=>(a,b,e=0)=>add(add(add(q,ax[0],a+d),ax[1],b),ax[2],e);manopola(S,P(-.0265),.0160,.0190,ax,{giu:.6});manopola(S,P(.0265),.0160,.0190,ax,{giu:-.5});const T=P(0);S.placca(T(0,-.0470,.0010),[.0440,.0130],.004,.0040,.0014,30,1,ax,{giri:4});S.placca(T(0,-.0470,.0016),[.0330,.0042],.002,.0030,.0008,3,.3,ax,{giri:3});S.placca(T(.008,-.0470,.0085),[.0080,.0062],.009,.0030,.0018,64,1,ax,{giri:4})}
  quadri(S,c);centro(S,c)
  // before the passenger: a bar to hold on to, and the name in the wood
  {const x=.470,y=yd-.0935,z=-R(x)-.0070,g=via([[x-.150,y,z],[x-.150,y,z+.026],[x-.128,y,z+.040],[x+.128,y,z+.040],[x+.150,y,z+.026],[x+.150,y,z]],S.N(18,10));S.guida(g,Y,giro(.0118,S.N(14,9)),75,1);for(const s of [-1,1])S.placca([x+s*.150,y,z+.0050],[.0200,.0240],.006,.0100,.0024,64,1,[X,Y,Z],{giri:5});S.cucito(tra(x-.112,x+.112,S.N(8)).map(v=>({p:[v,y-.0104,z+.0452],n:unit([0,-.88,.48])})),34,.95,.0052)
    scritta(S,'IRONWOOD',[x,yd-.1500,-R(x)-.0070],[X,Y,Z],12.5,64,{largo:.62,w:.085,alto:.9})}
  // the second roll, open before the column; under it the lids
  const grad=x=>{const r=R(x);return [[r+.030,yd-.1905],[r-.0140,yd-.1905,.0150,2],[r-.0300,yd-.2200,.030,2],[r-.0270,yd-.2620,.045,1],[r+.0080,yd-.2960,.020],[r+.060,yd-.3030]]},sotto=x=>{const r=R(x);return [[r+.040,yd-.300],[r+.0060,yd-.3035,.006,1],[r+.0030,yd-.372,.060,2],[r+.0560,yd-.468,.035,1],[r+.150,yd-.488]]}
  for(const [a,b,n] of [[-(W+.014),x0-.2050,6],[x0+.2050,W+.014,17]]){const t=tra(a,b,S.N(n));S.banda(t,grad,37,1,{capi:[.0060,.0060],passi:3});S.punto(t.map(x=>mix(a+.008,b-.008,(x-a)/(b-a))),grad,'b',yd-.2130,34,{passi:3});S.banda(t,sotto,1,1,{capi:[.0018,.0018],passi:2})}
  // the shell round the column and the knees' side
  S.banda(tra(x0-.2020,x0+.2020,S.N(10)),()=>[[-(zr-.0110),yd-.1820],[-(zr+.0120),yd-.1880,.0080],[-(zr+.0160),yd-.260,.05,2],[-(zr+.0060),yd-.352,.05,1],[-(zr-.110),yd-.470]],1,1,{passi:2})
}
// The dials of the truck: one glass with four small instruments between two big ones, at the bottom of a frame that falls back from the wall.
function quadri(S,c){
  const {yd,zr}=c,q=c.quadro,x0=c.eye[0],ax=assi(0,q.back),[A,B,C]=ax,p=[x0,yd+q.y,zr-q.z],P=(a,b,d=0)=>add(add(add(p,A,a),B,b),C,d)
  S.placca(P(0,0,-.0016),[q.x+.009,q.h+.009],.012,.010,.0014,79,1,ax,{giri:6});S.carta(P(0,0,.0002),q.x,q.h,.006,20,ax,undefined,1,{giri:4})
  for(const [u,v,r] of q.anelli)S.tornio(P(q.x*u,q.h*v,.0002),r>.03?[[r+.0048,0],[r+.0042,.0042,.0015],[r+.0016,.0062,.0012],[r-.0006,.0012,.0006],[r-.0008,-.001]]:[[r+.0026,0],[r+.0020,.0030,.0010],[r-.0004,.0010,.0005]],64,ax,r>.03?46:28)
  const n=S.N(6),E=q.x+.027,ym=yd+c.arco/2-.0935,hy=.0905,zf=zr-.0070,L0=smussa(rett(q.x+.009,-q.h-.009,q.h+.009),.010,true,n),L1=smussa(rett(E,-hy,hy),.030,true,n),N=L0.length
  S.telo(tra(0,1,N),[0,.05,.35,.7,.93,1],(u,v)=>{const i=round(u*N)%N,a=P(L0[i].a,L0[i].b,-.0010),b=[x0+L1[i].a,ym+L1[i].b,zf],k=v**1.25;return a.map((e,j)=>mix(e,b[j],j<2?k:v))},1,1,{out:Z,chiuso:true})
  S.guida([...L1,L1[0]].map(g=>[x0+g.a+g.na*.0010,ym+g.b+g.nb*.0010,zf+.0016]),t=>{const g=L1[round(t*N)%N];return [g.na,g.nb,0]},smussa([[-.0022,-.0016],[.0022,-.0016],[.0022,.0016],[-.0022,.0016]],.0010,true,1),64,1)
}
// The middle: a slab that stands out of the wall, above the screen, below two big knobs and eight keys.
function centro(S,c){
  const q=c.plancia,ax=assi(q.yaw,q.back),[A,B,C]=ax,P=(a,b,d=0)=>add(add(add([q.x,q.y,q.z],A,a),B,b),C,d)
  S.placca(P(0,0),[q.w,q.h],.085,.015,.0060,63,1,ax,{giri:6,passi:4});S.placca(P(0,0,.0004),[q.w-.0045,q.h-.0045],.003,.0110,.0010,58,1,ax,{giri:6});S.placca(P(0,0,.0009),[q.w-.0058,q.h-.0058],.003,.0100,.0012,79,1,ax,{giri:6})
  S.carta(P(0,q.h-.0085-q.s,.0011),q.w-.0085,q.s,.0070,21,ax,undefined,1,{giri:S.N(6)})
  const y=-q.h+.0350;for(const s of [-1,1])manopola(S,(a,b,d=0)=>P(s*.1170+a,y+b,.0009+d),.0205,.0230,ax,{giu:s*.9})
  ;[33,36,34,51,38,37,52,35].forEach((i,k)=>tasto(S,P(-.0660+.0440*(k%4),y+(k<4?.0130:-.0130),.0009),[.0195,.0105],ax,i,{k:.78,r:.0028}))
}
// ---------------------------------------------------------------- somebody lives with this car: a cup, sunglasses, a telephone, the slip of a parking machine, the two stickers that New York wants on the glass
// How high the top of the dash lies at (x,z).
function piano(S,x,z){let y=-9;const p=S.p,f=S.f,I=S.i;for(let i=0;i<I.length;i+=3){const a=3*I[i],b=3*I[i+1],c=3*I[i+2];if(f[a]!==36)continue;const x1=p[b]-p[a],z1=p[b+2]-p[a+2],x2=p[c]-p[a],z2=p[c+2]-p[a+2],D=x1*z2-x2*z1;if(abs(D)<1e-10)continue;const u=((x-p[a])*z2-x2*(z-p[a+2]))/D,v=(x1*(z-p[a+2])-(x-p[a])*z1)/D;if(u>-.001&&v>-.001&&u+v<1.002)y=max(y,p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]))}return y}
const inPiano=(yaw=0)=>{const s=sin(yaw),k=cos(yaw);return [[k,0,-s],[-s,0,-k],Y]} // (lying flat, turned by yaw)
function vita(S,c,L,o){
  const v=c.vita??{},yt=c.eye[1]-c.mensola.y
  if(v.tazza){const t=c.mensola.teile.find(q=>q[0]==='tazze'),C=[v.tazza*(c.mensola.w-.0195)*.5,yt-.0022,(t[1]+t[2])/2],l=inPiano(.5)
    S.tornio(C,[[.0290,-.068],[.0394,.0462]],74,l,28);S.tornio(C,[[.0355,.0040],[.0371,.0042,.0004],[.0400,.0350,.0004],[.0384,.0352]],65,l,28)
    S.tornio(C,[[.0392,.0445],[.0426,.0450,.0010],[.0426,.0500,.0014],[.0396,.0515,.0010],[.0380,.0580,.0015],[.0354,.0590,.0012],[.0338,.0548,.0015],[0,.0546]],60,l,30);S.carta(add(C,[.0110,.0551,.0225]),.0048,.0019,.0019,3,inPiano(-.45),undefined,.3,{giri:3})}
  if(v.occhiali){const [x,y,z,yaw]=v.occhiali,l=inPiano(yaw),[A,B]=l,P=(a,b,h)=>add(add(add([x,(y??yt)+.0125,z],A,a),B,b),Y,h)
    for(const s of [-1,1]){const f=smussa([[-.0255,-.0190],[.0240,-.0200],[.0265,.0190],[-.0250,.0205]].map(([a,b])=>[a*s,b])[s>0?'slice':'reverse'](),.0125,true,S.N(6)),R=[...f,f[0]],at=(q,e,h)=>P(s*.0335+q.a+q.na*e,q.b+q.nb*e,h-.0016*((q.a*s+.0255)/.05)**2)
      S.net([[.0026,-.0022,1,0],[.0030,.0004,1,.3],[.0018,.0018,.3,1],[-.0002,.0014,-.5,1],[-.0006,-.0004,-1,.2]].map(([e,h,a,n])=>R.map(q=>({p:at(q,e,h),n:unit(add(add(Y.map(k=>k*n),A,q.na*a),B,q.nb*a))}))),78)
      const m=S.v(P(s*.0335,0,.0010),Y,[0,0],79,1),r=R.map(q=>S.v(at(q,0,.0002),unit(add(add(Y,A,q.a*5),B,q.b*5)),[q.a,q.b],79,1));for(let i=1;i<r.length;i++)S.tri(m,r[i-1],r[i])
      S.guida([P(s*.0610,.0120,-.0010),P(s*.0600,.0100,-.0055),P(-s*.0200,.0060-s*.003,-.0075),P(-s*.0560,-.0040-s*.003,-.0082)],Y,smussa([[-.0011,-.0024],[.0011,-.0024],[.0011,.0024],[-.0011,.0024]],.0008,true,1),78,1)}
    S.guida(via([P(-.0085,.0085,0),P(0,.0105,.0012),P(.0085,.0085,0)],S.N(5,3)),Y,smussa([[-.0016,-.0018],[.0016,-.0018],[.0016,.0018],[-.0016,.0018]],.0009,true,1),78,1)}
  if(v.telefono){const t=c.mensola.teile.find(q=>q[0]==='vassoio'),s=v.telefono,l=[unit([1,.02,.05]),unit([-.05,.36,-1]),Y];l[2]=cross(l[0],l[1]);l[1]=cross(l[2],l[0]);const p=add([s*(c.mensola.w-.0195)*.5,yt+.0148,(t[1]+t[2])/2+.012],l[2],.0072)
    S.placca(add(p,l[2],-.0010),[.0364,.0752],.0062,.0110,.0016,58,1,l,{giri:5});S.placca(p,[.0354,.0742],.004,.0100,.0010,79,1,l,{giri:5})}
  if(v.foglio){const [x,z,yaw,w=.072,h=.112]=v.foglio,[A,B]=inPiano(yaw);S.telo([0,.5,1],[0,.25,.5,.75,1],(a,b)=>{const q=add(add([x,0,z],A,(a-.5)*w),B,(b-.5)*h);q[1]=piano(S,q[0],q[2])+.0013+.0150*sat((b-.55)/.45)**2+.0040*sat((.4-a)/.4)*b;return q},67,1,{uv:(a,b)=>[(a-.5)*w,(b-.5)*h]})}
  if(v.bolli!==false)for(const [i,w,h,g] of [[0,.056,.076,.008],[1,.064,.076,-.030]]){ // (paper against the light: its corners look out to the road and gather the day behind it, the colour is what of that comes through)
    const [[,y0,z0,w0],[y1,z1]]=L,l=hypot(y1-y0,z1-z0),n=unit([0,-(z1-z0),y1-y0]).map(k=>-k),u=-.945+(i?.062+.5*.064:.5*.056)/w0,t=.040+.5*h/l;const q=(a,b)=>add(add(lastra(L,.815*(u+a/w0),.974*(t+b/l)),o),n,.0022*(n[1]<0?1:-1)),A0=unit(sub(q(.02,0),q(-.02,0))),D=unit(cross(A0,unit(sub(q(0,.02),q(0,-.02))))),B0=cross(D,A0),A=add(A0.map(v=>v*cos(g)),B0,sin(g));S.carta(q(0,0),w/2,h/2,.0046,5,[A,cross(D,A),D],(x,y)=>[x*w/2,y*h/2],1,{giri:S.N(4,3),n:unit([0,1,-1])})}
}
// donor: one of the packet's interiors (unpackCockpits), for blades and pane. Gives the same four parts as cabina(); lite: the light game, about half the triangles.
export function salotto(file,donor,{lite=false}={}){
  const c=piani[file];if(!c)return null
  const o=origine(c),L=luogo(file).lastra,q=lite?.6:1,S=new Sala(q),K=new Sala(q),G=new Sala(q),teile={},conta=(n,f)=>{const a=S.i.length+G.i.length;f();teile[n]=(S.i.length+G.i.length-a)/3}
  c.colonna=.1893
  conta('guscio',()=>guscio(S,c));conta('soffitto',()=>soffitto(S,c));vetrate(K,c,L,donor);conta('fondo',()=>fondo(S,c))
  const quieta=c.casa==='volta',P=quieta?porta:porta2;conta('cruscotto',()=>(quieta?volta:c.casa==='ironwood'?ironwood:mohawk)(S,c));conta('volante',()=>quieta?volante(G,c):volante2(G,c));conta('piantone',()=>piantone(S,c))
  conta('porte',()=>{for(const s of [-1,1]){P(S,c,s,c.vetro[0][1]-.02,c.tz-.012,true);P(S,c,s,c.tz+.012,c.dietro??c.coda-.42,false)}});if(!quieta)conta('cielino',()=>cielino(S,c))
  S.q*=c.casa==='ironwood'?.77:.86;conta('mensola',()=>mensola(S,c));conta('poltrone',()=>{poltrona(S,c,c.eye[0]);poltrona(S,c,-c.eye[0])});conta('divano',()=>divano(S,c));conta('vita',()=>vita(S,c,L,o));S.q=q // (low and at the side: a little coarser than what stands before the eye)
  conta('specchi',()=>{specchietto(S,c,c.specchio);for(const s of [-1,1]){parasole(S,c,s);retrovisore(S,c,s)}});conta('tergi',()=>tergi(S,donor,L,o));conta('pedali',()=>pedali(S,c))
  S.shift(o);K.shift(o)
  return {x:-.345,y:1.105-c.hub[0],z:.18-c.hub[1],phi:-c.lean,cabin:S.geometry(),wheel:G.geometry(),glass:K.geometry(),gloves:null,teile}
}
// ---------------------------------------------------------------- what they are made of: number: [colour (part of the light it gives back), kind, mirror head on, roughness, metal, grain a metre]
// Kinds 0 to 11 as in sellaio.js; from 12 on the ones of the salotti: 12 seam, 13 wood with open pores, 14 woven cloth, 15 board of stone, 16 hide with fine holes, 17 a line of light.
// Numbers: 0 pad of the wheel, 1 grained plastic, 2 roof, 3 gaps, 6 grille, 7 ribs, 9 the board, 10 rubber, 13 visor and tray, 14 sides of the seats, 15 carpet, 17 seals, 19 belts, 30 black shells,
// 31 line of light, 33 and 34 seams on dark and light hide, 36 top of the dash, 38 middle of the seats, 48 thread, 58 fine lines of metal, 59 seats, 63 spokes, 64 metal, 68 doors, 75 armrest, 76 pedals, 79 black glass, 80 rim.
const hide=(c,rough=.5,grain=25)=>[c,1,.045,rough,0,grain],plastica=(c,rough=.5,grain=24)=>[c,0,.04,rough,0,grain],metallo=(c,rough=.3)=>[c,3,.04,rough,1,7],cucita=(c,rough=.55)=>[c,12,.045,rough,0,25],guanti=(r,g,b,k=.62)=>({45:[[r,g,b],1,.045,.42,0,15],46:[[r*1.06,g*1.06,b*1.06],1,.045,.46,0,15],47:[[r*k,g*k,b*k],1,.045,.40,0,15],52:[[r*k,g*k,b*k],1,.045,.42,0,15]}),lana=(r,g,b)=>({69:[[r,g,b],9,.03,.95,0,20]}),tela=(c,filo=.8)=>[c,14,.03,.92,0,filo],forata=(c,rough=.55)=>[c,16,.045,rough,0,25]
const comune={0:hide([.040,.041,.043],.54,22),8:metallo([.27,.27,.28],.34),1:plastica([.043,.043,.045],.60),3:plastica([.012,.012,.013],.70),4:plastica([.018,.018,.019],.45),6:[[.030,.030,.032],6,.04,.5,0,7],7:[[.42,.42,.43],7,.04,.34,.9,7],10:[[.022,.022,.022],10,.035,.80,0,7],15:[[.055,.054,.053],9,.03,.95,0,26],17:[[.016,.016,.017],10,.035,.72,0,7],19:tela([.050,.050,.053]),
  30:plastica([.020,.020,.022],.46),48:[[.33,.32,.30],11,.04,.7,0,7],58:metallo([.66,.66,.67],.30),63:plastica([.017,.017,.018],.36),64:metallo([.70,.70,.71],.24),76:metallo([.52,.52,.53],.36),77:[[.42,.022,.016],0,.045,.35,0,14],79:[[.0065,.0065,.0075],8,.045,.06,0,7],80:hide([.046,.047,.049],.50,20),60:plastica([.56,.555,.54],.34),65:[[.27,.165,.085],0,.03,.92,0,20],67:[[.60,.59,.555],18,.035,.80,0,7],5:[[.46,.435,.375],18,.02,.85,0,7],74:plastica([.070,.022,.018],.50),78:[[.030,.014,.007],8,.05,.12,0,7]}
// one hide everywhere: seats, seams, armrest, doors
const chiaro=(r,g,b)=>({59:hide([r,g,b]),37:hide([r,g,b]),14:hide([r*.92,g*.92,b*.91]),75:hide([r*.86,g*.86,b*.85],.48),68:hide([r*.92,g*.92,b*.91]),38:forata([r*.96,g*.96,b*.96]),34:cucita([r*.95,g*.95,b*.95])}),scuro=(r,g,b)=>({36:hide([r,g,b],.56),33:cucita([r,g,b],.58)}),tetto=(r,g,b)=>({2:tela([r,g,b],.5),13:tela([r*.94,g*.94,b*.94],.62)})
export const vestiti=file=>piani[file]&&({...comune,20:[[piani[file].casa==='volta'?.345:.46,0,0],8,.044,.05,0,7],21:[[.345,0,0],8,.044,.05,0,7],...{ // (20 and 21, the screens: the first number is how bright they shine by day)
  trillium:{...chiaro(.50,.475,.43),...scuro(.040,.041,.044),...tetto(.40,.385,.36),9:[[.31,.190,.102],13,.04,.50,0,7],31:[[1,.56,.25],17,.04,.4,0,7],...guanti(.13,.068,.034),...lana(.15,.14,.12)},
  suv:{...chiaro(.052,.052,.054),...scuro(.034,.034,.036),...tetto(.36,.355,.34),36:plastica([.036,.036,.038],.62,22),32:tela([.085,.086,.090]),38:tela([.105,.106,.110]),37:tela([.125,.126,.130]),9:metallo([.40,.41,.42],.34),31:[[0,0,0],17,.04,.4,0,7],48:[[.42,.17,.05],11,.04,.7,0,7],...guanti(.040,.040,.041),...lana(.050,.062,.048)},
  crew:{...chiaro(.265,.112,.044),...scuro(.036,.034,.032),...tetto(.36,.345,.32),1:plastica([.036,.034,.032],.60),32:hide([.265,.112,.044]),9:[[.120,.064,.034],13,.04,.46,0,7],15:[[.050,.041,.034],9,.03,.95,0,26],31:[[0,0,0],17,.04,.4,0,7],48:[[.56,.46,.32],11,.04,.7,0,7],...guanti(.33,.205,.100,.66),...lana(.150,.034,.026)},
  shale:{...chiaro(.40,.405,.405),...scuro(.036,.038,.041),...tetto(.36,.365,.37),9:[[.150,.172,.190],15,.04,.44,0,7],31:[[.72,.86,1],17,.04,.4,0,7],...guanti(.052,.054,.056),...lana(.060,.066,.074)},
  keuka:{...chiaro(.47,.455,.42),...scuro(.038,.040,.042),...tetto(.42,.41,.385),9:tela([.060,.118,.128],1.15),31:[[.55,.92,1],17,.04,.4,0,7],...guanti(.115,.060,.030),...lana(.300,.285,.250)},
  // slate cloth and pale ash wood; light gray hide and cloth
  wagon:{...chiaro(.060,.068,.078),...scuro(.034,.036,.039),...tetto(.37,.37,.36),36:plastica([.036,.038,.041],.62,22),32:tela([.110,.130,.150]),38:tela([.120,.142,.164]),37:tela([.150,.172,.195]),9:[[.300,.215,.135],13,.04,.52,0,7],31:[[0,0,0],17,.04,.4,0,7],48:[[.40,.46,.50],11,.04,.7,0,7],...guanti(.050,.048,.046),...lana(.115,.105,.085)},
  berlina:{...chiaro(.40,.385,.355),...scuro(.037,.037,.039),...tetto(.42,.41,.385),36:plastica([.038,.038,.040],.60,22),32:tela([.36,.35,.325]),38:tela([.40,.39,.36]),37:hide([.36,.345,.315]),9:metallo([.20,.205,.215],.30),31:[[0,0,0],17,.04,.4,0,7],48:[[.30,.29,.27],11,.04,.7,0,7],...guanti(.060,.034,.020),...lana(.045,.052,.075)}
}[file]})
// Where panes, screen and line of light are, for the program (stoffe.js), in the frame of the interior; [place in the table, four numbers].
export function pianta(file){
  const c=piani[file];if(!c)return null
  const o=origine(c),[[y0,z0],[y1,z1,w1]]=c.vetro,[sx,sy,sz,sr]=c.schermo,r=c.cielo
  return [[40,[1,c.yd-.1083-o[1],c.zr-.006-o[2],c.W]],[41,[sx-o[0],sy-o[1],sz-o[2],sr]],[42,[c.W+.03,cima(c,-.2)-o[1],y1-o[1],0]],[43,[z0+.10-o[2],(z1-z0-.04)/(y1-c.sill),c.coda-.40-o[2],c.tetto+.01-o[1]]],
    [44,r?[r[0]-o[2],r[1]-o[2],r[2],.20]:[9,9,0,0]],[45,[c.sill+.03-o[1],y1-.07-o[1],.48,c.coda-.05-o[2]]]]
}
// Middle line of the rim: half axes and power, for the seam that the program draws on it.
export const cerchio=file=>{const c=piani[file];return c&&(c.volante===1?[c.R,.158,.13,3.52]:[c.R,c.R,c.b,c.p])}
// A room ready for cockpit.js: its place, and its light as soon as it has come (until then a plain guess, sellaio.js).
export function stanza(file,donor,lite,illumina,sciogli){
  const f=salotto(file,donor,{lite});if(!f)return null
  f.cab=luogo(file);f.luce=binary(`./models/salotto-${file}${lite?'-lite':''}.bin`).then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&sciogli(b)).then(d=>{if(d){for(const g of [f.cabin,f.wheel])g.deleteAttribute('luce');illumina([f],d,file)}}).catch(()=>{})
  return f
}
