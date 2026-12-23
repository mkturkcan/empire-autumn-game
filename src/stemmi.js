// stemmi.js : the sign of the maker in the middle of a steering wheel. The three old cabins serve cars of many makes, and until version 9 every one of them showed
// the V of Thorne in the hub. The shapes are those on the bodies (tools/carrozze-*.mjs): a plate with a bright rim, a black ground and raised strokes, in millimetres.
import * as T from 'three'
import {smussa} from './cabina.js'
import {ritocca} from './ritocchi.js'
const {PI,sin,cos,abs,max,min,hypot,round,sign,sqrt}=Math,TAU=2*PI,mix=(a,b,t)=>a+(b-a)*t,X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
const unit=v=>{const l=hypot(...v)||1;return v.map(a=>a/l)}
// A smooth line through its points (for the strokes).
const linea=(p,n)=>Array.from({length:n+1},(_,j)=>{const f=j/n*(p.length-1),i=min(p.length-2,Math.floor(f)),t=f-i,q=k=>p[max(0,min(p.length-1,k))];return [0,1].map(e=>{const a=q(i-1)[e],b=q(i)[e],c=q(i+1)[e],d=q(i+2)[e];return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)})})
// Outlines: half width, half height, how square (2 round); or corners with a small radius.
const ovale=(a,b,p=2)=>n=>Array.from({length:n},(_,i)=>{const q=TAU*i/n,c=cos(q),s=sin(q),e=(abs(c)**p+abs(s)**p)**(-1/p),x=a*c*e,y=b*s*e,N=unit([sign(x)*(abs(x)/a)**(p-1)/a,sign(y)*(abs(y)/b)**(p-1)/b]);return {a:x,b:y,na:N[0],nb:N[1]}})
const spigoli=(pts,r)=>n=>smussa(pts,r,true,max(2,round(n/14)))
const due=l=>l.flatMap(([p,...r])=>[[p,...r],[p.map(([x,y])=>[-x,y]),...r]])
const ferro=(()=>{const h=28,w=h*.325,p=[];for(let k=0;k<=24;k++){const q=mix(-2.5,2.5,k/24),a=(abs(q)/2.5)**2.4;p.push([w*sin(q)*(1+.13*sin(min(PI,abs(q)))-.02*a),-h*.045-h*.405*cos(q)*(cos(q)<0?.98:1)+1.9])}return p})()
const esagono=Array.from({length:6},(_,i)=>[17.4*sin(i*PI/3),17.4*cos(i*PI/3)]).reverse()
// tratti: [points, half width in its middle, how much of it is left at the start, at the end, how smooth (0: with corners)]
export const segni={
  // the oval with the two waves of the river
  mohawk:{bordo:ovale(20.6,14.2),tratti:[-1,1].map(s=>[Array.from({length:9},(_,i)=>{const t=i/4-1;return [t*15.2*(1-.10*(s>0)),s*4.1+2.8*sin(t*PI*1.02)]}),1.55,.35,.35,1])},
  // a bolt in a ring
  volta:{bordo:ovale(17,17),tratti:[[[[3.9,10.8],[-5.6,-.8],[5.6,.8],[-3.9,-10.8]],1.45,.55,.55,0]]},
  // a horseshoe, open at the top, with its groove and seven nails
  stallion:{bordo:ovale(17.4,17.0,2.6),tratti:[[ferro,2.6,.62,.62,1]],solco:[ferro.slice(3,-3),.48],chiodi:[3,6,9,12,15,18,21].map(k=>ferro[k])},
  // a hawk that stoops: long pointed wings, a second row of feathers, the tail
  kestrel:{bordo:ovale(18,16.6,3),tratti:[...due([[[[0,-7.2],[3.4,-1.6],[7.0,2.8],[12.6,7.2]],1.70,.75,.10,1],[[[2.6,-7.2],[6.0,-2.6],[10.4,1.0]],1.05,.45,.10,1]]),[[[0,-7.0],[0,-11.6]],1.15,1,.25,1]]},
  // a broad wing of three feathers on either side
  goshawk:{bordo:ovale(17,17),tratti:due([[[[0,-9.4],[4.6,-1.4],[12.4,6.6]],1.55,.7,.12,1],[[[3.4,-8.2],[7.4,-2.6],[13.4,1.6]],1.25,.4,.12,1],[[[6.6,-8.4],[9.4,-5.4],[12.8,-3.4]],1.0,.4,.12,1]])},
  // a small bird on the wing: one thin stroke
  linnet:{bordo:ovale(17,17),tratti:due([[[[0,-8.0],[4.4,-1.0],[8.0,2.4],[13.0,3.6]],1.25,.8,.10,1]])},
  // an iron beam seen from its end, as on the caps of its wheels, in a nut with six corners
  ironwood:{bordo:spigoli(esagono,2.2),tratti:[[[[0,-7.6],[0,7.6]],2.1,1,1,0],[[[-7.0,8.2],[7.0,8.2]],1.75,1,1,0],[[[-7.0,-8.2],[7.0,-8.2]],1.75,1,1,0]]}
}
// Which car wears which. (The Thornes keep the V that is on the old wheels; bus, plow and the two Kinderhooks have a plain button.)
export const marche={coupe:'stallion',fast69:'stallion',trooper:'mohawk',rally:'kestrel',volta:'volta',hyper:'goshawk',roadster:'linnet',ridge:'ironwood',crew:'ironwood',trillium:'volta',shale:'volta',keuka:'volta',suv:'mohawk',wagon:'mohawk',berlina:'mohawk'}

// A raised stroke with corners: both edges run on to where they meet the next ones. at(x,y,h): the place, in millimetres; w: half its width, a, b: what is left of it at the ends, alto: how high.
export function striscia(S,at,P,w,m,{a=1,b=1,alto=1.17}={}){
  const n=P.length-1,chiusa=n>2&&hypot(P[0][0]-P[n][0],P[0][1]-P[n][1])<1e-6,N=j=>{const i=chiusa?(j+n)%n:max(0,min(n-1,j)),d=unit([P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]]);return [-d[1],d[0]]}
  const lato=(i,v)=>{const p=N(i-1),q=N(i),k=1+p[0]*q[0]+p[1]*q[1];return [P[i][0]+(p[0]+q[0])/k*v,P[i][1]+(p[1]+q[1])/k*v]},meta=(p,q)=>p.map((v,e)=>(v+q[e])/2),meno=(p,q)=>p.map((v,e)=>v-q[e])
  const su=unit(meno(at(P[0][0],P[0][1],1),at(P[0][0],P[0][1],0))),profilo=[[1,-.5],[.94,.47*alto],[.42,alto],[-.42,alto],[-.94,.47*alto],[-1,-.5]],row=i=>{const v=w*(chiusa?1:i===0?a:i===n?b:1);return profilo.map(([f,h])=>at(...lato(i,f*v),h))}
  for(let i=0;i<n;i++){
    const A=row(i),B=row(i+1),c=meta(A[2],A[3]);for(let e=0;e<5;e++)S.telo([0,1],[0,1],(u,v)=>(u?B:A)[e+v],m,1,{out:e===2?su:meno(meta(A[e],A[e+1]),c).map((v,j)=>v+su[j]*.0004)})
    if(!chiusa&&(i===0||i===n-1)){const E=i?B:A,d=unit(meno(at(...P[i+1],0),at(...P[i],0))).map(v=>i?v:-v),mid=S.v(E[2],d,[0,0],m,.8);for(let e=0;e<5;e++)S.tri(mid,S.v(E[e],d,[0,0],m,.8),S.v(E[e+1],d,[0,0],m,.8))}
  }
}
// Raised letters of metal, as makers set them on a dashboard. p: middle of the word, [A,B,C]: its axes, h: height of a letter in millimetres, largo: how far apart.
const O_=[[.15,0],[.57,0],[.72,.15],[.72,.85],[.57,1],[.15,1],[0,.85],[0,.15],[.15,0]],lettere={I:[0,[[0,0],[0,1]]],R:[.64,[[0,0],[0,1],[.50,1],[.62,.88],[.62,.60],[.50,.48],[0,.48]],[[.36,.48],[.64,0]]],O:[.72,O_],N:[.64,[[0,0],[0,1],[.64,0],[.64,1]]],W:[.96,[[0,1],[.24,0],[.48,.84],[.72,0],[.96,1]]],D:[.66,[[0,0],[0,1],[.48,1],[.66,.82],[.66,.18],[.48,0],[0,0]]],
  M:[.76,[[0,0],[0,1],[.38,.34],[.76,1],[.76,0]]],H:[.64,[[0,0],[0,1]],[[.64,0],[.64,1]],[[0,.5],[.64,.5]]],A:[.76,[[0,0],[.38,1],[.76,0]],[[.13,.34],[.63,.34]]],K:[.62,[[0,0],[0,1]],[[.60,1],[.02,.46]],[[.20,.60],[.64,0]]],T:[.62,[[0,1],[.62,1]],[[.31,1],[.31,0]]],L:[.52,[[0,1],[0,0],[.52,0]]],V:[.70,[[0,1],[.35,0],[.70,1]]],E:[.54,[[.54,0],[0,0],[0,1],[.54,1]],[[0,.52],[.46,.52]]],U:[.68,[[0,1],[0,.16],[.15,0],[.53,0],[.68,.16],[.68,1]]],S:[.62,[[0,.10],[.10,0],[.52,0],[.62,.12],[.62,.40],[.52,.50],[.10,.50],[0,.62],[0,.90],[.10,1],[.52,1],[.62,.90]]],G:[.70,[[.70,.84],[.55,1],[.15,1],[0,.85],[0,.15],[.15,0],[.55,0],[.70,.15],[.70,.48],[.40,.48]]],P:[.62,[[0,0],[0,1],[.50,1],[.62,.88],[.62,.58],[.50,.46],[0,.46]]],Y:[.68,[[0,1],[.34,.46],[.68,1]],[[.34,.46],[.34,0]]]}
export function scritta(S,testo,p,[A,B,C],h,m,{largo=.55,w=.075,alto=.8}={}){
  const giri=[...testo].map(t=>lettere[t]??[.3]),tot=giri.reduce((s,g)=>s+g[0]+largo,-largo);let x=-tot/2
  for(const g of giri){for(const q of g.slice(1))striscia(S,(u,v,k)=>p.map((e,j)=>e+.001*(A[j]*u+B[j]*v+C[j]*k)),q.map(([u,v])=>[(x+u)*h,(v-.5)*h]),w*h,m,{alto});x+=g[0]+largo}
}
// Builds a sign with the builder S. c: its middle on the pad, k: size, piede(x,y): how high the pad lies there (its rim goes down to it), m: rim, ground, strokes, groove.
export function stemma(S,nome,c,{k=1,piede=null,m=[79,63,79,3],nudo=false,fine=1}={}){
  const q0=S.q;S.q*=fine // (nudo: no plate, a thin ring and the strokes stand on the pad itself)
  const g=segni[nome],u=.001*k,q=g.bordo(S.N(48,20)),L=[...q,q[0]],at=(x,y,h)=>[c[0]+x*u,c[1]+y*u,c[2]+h*u]
  const R=max(...q.map(s=>hypot(s.a,s.b))),arco=(x,y)=>.75*(1-(x*x+y*y)/(R*R)) // (the ground is a little arched)
  const giro_=(e,h,na,nh)=>L.map(s=>{const p=at(s.a+s.na*e,s.b+s.nb*e,h);if(h<0)p[2]=min(p[2],piede?piede(p[0],p[1])-.0006:p[2]);return {p,n:unit([s.na*na,s.nb*na,nh]),t:[(s.a+s.na*e)*u,(s.b+s.nb*e)*u]}})
  if(nudo)S.net([giro_(0,-1.4,1,0),giro_(-.18,.62,.7,.7),giro_(-.75,.95,0,1),giro_(-1.32,.62,-.7,.7),giro_(-1.5,-1.4,-1,0)],m[0],.95)
  else S.net([giro_(0,-2,1,0),giro_(0,1.55,1,0),giro_(-.28,2.15,.72,.7),giro_(-.95,2.45,0,1),giro_(-1.62,2.15,-.72,.7),giro_(-1.95,1.1,-1,.2)],m[0],.95)
  // ground
  if(!nudo){const E=q.map(s=>[s.a-s.na*1.9,s.b-s.nb*1.9]),row=f=>[...E,E[0]].map(([x,y])=>{const a=x*f,b=y*f;return {p:at(a,b,1.15+arco(a,b)),n:unit([1.5*a/(R*R),1.5*b/(R*R),1]),t:[a*u,b*u]}});S.net([row(1),row(.55),row(0)],m[1],(p,n)=>.9)}
  const h0=nudo?()=>0:(x,y)=>1.15+arco(x,y)
  // strokes: flat on top, with a broad bevel; they grow thin towards their ends
  const tratto=([pts,w,a,b,dolce],mm,alto=1)=>{
    const P=dolce?linea(pts,S.N(max(8,pts.length*3),pts.length)):pts,n=P.length-1
    const sec=t=>{const v=w*min(1,mix(a,1,min(1,t*2.6)),mix(b,1,min(1,(1-t)*2.6)));return {v}}
    if(dolce)S.guida(P.map(([x,y])=>at(x,y,h0(x,y))),Z,t=>{const {v}=sec(t);return smussa([[-.5*u,-v*u],[.55*alto*u,-v*u*.94],[(.55+.62*min(1,v))*alto*u,-v*u*.42],[(.55+.62*min(1,v))*alto*u,v*u*.42],[.55*alto*u,v*u*.94],[-.5*u,v*u]],.00006,true,1)},mm,1,{tappi:true})
    else striscia(S,(x,y,h)=>at(x,y,h0(x,y)+h),P,w,mm,{a,b})
  }
  for(const t of g.tratti)tratto(t,m[2])
  if(g.solco){const [p,w]=g.solco,P=linea(p,S.N(26,12));S.net([-1,1].map(s=>P.map(([x,y],i)=>{const a=P[max(0,i-1)],b=P[min(P.length-1,i+1)],l=hypot(b[0]-a[0],b[1]-a[1])||1,n=[(b[1]-a[1])/l,-(b[0]-a[0])/l],X_=x+n[0]*s*w,Y_=y+n[1]*s*w;return {p:at(X_,Y_,h0(x,y)+1.24),n:Z}})),m[3],.6)}
  for(const [x,y] of g.chiodi??[])S.carta(at(x,y,h0(x,y)+1.30),.00062*k,.00095*k,.0005*k,m[3],[X,Y,Z],undefined,.3,{giri:2})
  S.q=q0
}

// An old wheel with the sign of its maker in place of the V: the corners of the new sign follow behind those of the wheel, the triangles of the old one are left out.
// (Every attribute is copied, so that the wheel that several cars share stays as it is.)
const vecchio=[[.0470,-.0008],[.0435,.0001],[.0301,-.0013]] // where the old sign begins, and its middle
export function conStemma(shape,file,S,base=null){
  const nome=marche[file];if(!nome||shape.cab?.modello!=null)return shape // (a salotto has its own already)
  shape=ritocca(shape,file,new S.constructor(S.q)) // (three cars have doors and colours of their own)
  const g=shape.wheel,P=g.attributes.position.array,F=g.attributes.finish.array,I=g.index.array,own=base!=null,[z0,ym]=own?vecchio[base]:[9,0],via=[],qui=[]
  for(let k=0;k<I.length;k+=3){
    const t=[I[k],I[k+1],I[k+2]],old=own&&t.every(v=>abs(P[3*v])<.0157&&abs(P[3*v+1]+.0009)<.0145&&P[3*v+2]>=z0&&[3,8,58,63,64,74,76,77].includes(F[3*v]))
    if(old)continue;via.push(...t);if(t.some(v=>hypot(P[3*v],P[3*v+1])<.034))qui.push(t)
  }
  // how high the hub stands at a place: the first triangle that a ray from the driver's side meets
  const alto=(x,y)=>{let z=-1,w=null;for(const [a,b,c] of qui){const x0=P[3*a]-x,y0=P[3*a+1]-y,x1=P[3*b]-x,y1=P[3*b+1]-y,x2=P[3*c]-x,y2=P[3*c+1]-y,d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(abs(d)<1e-13)continue;const u=(x1*y2-x2*y1)/d,v=(x2*y0-x0*y2)/d,s=1-u-v;if(u<-1e-6||v<-1e-6||s<-1e-6)continue;const h=u*P[3*a+2]+v*P[3*b+2]+s*P[3*c+2];if(h>z){z=h;w=a}}return {z,w}}
  const mezzo=alto(.0005,ym+.0007);if(mezzo.w==null)return shape
  const orlo=Array.from({length:16},(_,i)=>alto(.017*cos(i*PI/8),ym+.017*sin(i*PI/8)).z).filter(z=>z>-1),cima=max(mezzo.z,...orlo)
  stemma(S,nome,[0,ym,cima-.0004],{piede:(x,y)=>{const h=alto(x,y).z;return h>-1?h:cima-.004}})
  // (the Corsa's cabin wears the V on the caps of its two loudspeakers as well; only a Thorne keeps them)
  let cabin=shape.cabin;if(base===0&&nome!=='stallion'){
    const p=cabin.attributes.position.array,f=cabin.attributes.finish.array,i=cabin.index.array,out=new i.constructor(i.length),dentro=v=>hypot(abs(p[3*v])-.7308,p[3*v+1]-.8618,p[3*v+2]+.4481)<.0078;let n=0
    for(let k=0;k<i.length;k+=3)if(f[3*i[k]]!==64||!dentro(i[k])||!dentro(i[k+1])||!dentro(i[k+2]))for(let j=0;j<3;j++)out[n++]=i[k+j]
    if(n<i.length){cabin=new T.BufferGeometry();for(const [k,a] of Object.entries(shape.cabin.attributes))cabin.setAttribute(k,a);cabin.setIndex(new T.BufferAttribute(out.subarray(0,n),1))}
  }
  const n=S.size,from=g.attributes.position.count,q=S.geometry(),w=new T.BufferGeometry(),luce=g.attributes.luce?.array.slice(4*mezzo.w,4*mezzo.w+4)
  for(const [k,a] of Object.entries(g.attributes)){
    const all=new a.array.constructor(a.array.length+n*a.itemSize);all.set(a.array)
    if(k==='luce')for(let i=0;i<n;i++)all.set(luce,4*(from+i))
    else{const b=q.attributes[k];for(let i=0;i<n;i++)for(let j=0;j<a.itemSize;j++)all[a.itemSize*(from+i)+j]=k==='finish'&&j===2?20:(a.normalized?127:1)*(b.normalized?b.array[b.itemSize*i+j]/127:b.array[b.itemSize*i+j])}
    w.setAttribute(k,new T.BufferAttribute(all,a.itemSize,a.normalized))
  }
  const J=q.index.array,all=new (from+n>65535?Uint32Array:I.constructor)(via.length+J.length);all.set(via);for(let i=0;i<J.length;i++)all[via.length+i]=J[i]+from
  w.setIndex(new T.BufferAttribute(all,1));return {...shape,cabin,wheel:w,depth:null}
}
