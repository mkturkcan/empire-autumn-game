// Volta Shale: a pickup folded out of flat sheets of bare steel, a wedge with one bar of light at both ends and a bed under a roller cover.
// The body is no smooth loft like the others but six flat faces with sharp folds between them (piega), cut with the same knife as the rest.
// Make and badge are invented. Car frame: x right, y up, -z ahead, metres.
import {Mesh,rbox,tube} from './coach.mjs'
import {Foglio,tasca,fuga,poligono,rmax,sonde,add,sub,cross,norm,dot,smoothstep,mix} from './lamiera.mjs'
import {telo,listello,tratto,alza,due,targa,sensori,taglia,vetrata,forme,tornio,gomma,razze,mozzo,finito,scritta,calice,dadi,morbido,tondi,doppio,senza,sweep} from './carrozze-2.mjs'
import {estrai,mezzo,uno,nicchia,ritrova,rifinisci,dolce,vetroD,marchio,lente,vita,bomba,flauti,vasca} from './carrozze-5.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,round,floor,ceil}=Math
const PL=40 // the cladding: black plastic with a grain, grey where hands and stones rub it

// ================================================================ folding
// max(0,v) with a tiny round, and its slope
const piu=(v,k=.0022)=>v<=-k?0:v>=k?v:(v+k)*(v+k)/(4*k),piuD=(v,k=.0022)=>v<=-k?0:v>=k?1:(v+k)/(2*k)
// A point on the round between two faces that would meet in C: q 0 on the first, 1 on the second.
const arco=(C,a,b,q,r)=>{const n=norm([0,1,2].map(i=>a[i]*(1-q)+b[i]*q)),k=r/(1+dot(a,b));return {p:C.map((c,i)=>c-(a[i]+b[i])*k+n[i]*r),n}}
// D: zp where the roof has its peak; yc,xc height and half width of the fold along the flank; kl,ku how far the sheets lean in below and above it;
// T height of the top over z; yb floor; zF,zB front and rear face over y; fa,ka and fb,kb where their corners are folded back and how much; onda waves.
function piega(D,{passo=.05,lite}={}){
  const {zp,yc,xc,T,kl,ku,yb,zF,zB,fa,ka,fb,kb,r=.0028,onda}=D,e=1e-4,d=(f,z)=>(f(z+e)-f(z-e))/(2*e),colmo=x=>.010*(x/.9)**2
  const spigolo=z=>{let y=T(z),x=0;for(let k=0;k<7;k++){x=xc(z)-ku*(y-yc(z));y=T(z)-colmo(x)}return [x,y,z]},piede=z=>[xc(z)-kl*(yc(z)-yb(z)),yb(z),z]
  const nT=(x,z)=>norm([.020*x/.81,1,-d(T,z)]),nU=z=>norm([1,ku,-d(xc,z)-ku*d(yc,z)]),nL=z=>norm([1,-kl,-d(xc,z)+kl*d(yc,z)]),nG=[0,-1,0]
  const lato=(y,z)=>y<yc(z)?xc(z)-kl*(yc(z)-y):xc(z)-ku*(y-yc(z)),za=D.zn+.17,zc=D.zc-.07,piegaF=y=>fa*lato(y,za),piegaB=y=>fb*lato(y,zc)
  const zf=(x,y)=>zF(y)+ka*piu(x-piegaF(y)),zb=(x,y)=>zB(y)-kb*piu(x-piegaB(y)),nF=(x,y)=>norm([ka*piuD(x-piegaF(y)),(zf(x,y+e)-zf(x,y-e))/(2*e),-1]),nB=(x,y)=>norm([kb*piuD(x-piegaB(y)),-(zb(x,y+e)-zb(x,y-e))/(2*e),1])
  // where these two folds cross the roof and the floor, as a share of the half width there: the columns must lie on them exactly. (Beside them the light turned
  // over five centimetres instead of five millimetres, and the corner looked soft.)
  const quota=(giu,davanti)=>{let x=.7,z=davanti?D.zn:D.zc;for(let k=0;k<14;k++){const y=giu?yb(z):T(z)-colmo(x);x=(davanti?piegaF:piegaB)(y);z=(davanti?zf:zb)(x,y)}return x/(giu?piede(z)[0]:spigolo(z)[0])}
  // the outline of half a section, from the middle of the roof over the two folds to the middle of the floor
  const colonne=(a,b)=>lite?[0,.18,.36,.54,a-.0038,a+.0038,b-.0038,b+.0038,.955]:[0,.09,.18,.27,.36,.45,.54,.63,.70,a-.0045,a-.0018,a+.0018,a+.0045,.80,.84,b-.0045,b-.0018,b+.0018,b+.0045,.93,.965,.988],FT=[quota(0,true),quota(0,false)],FG=[quota(1,true),quota(1,false)],FA=colonne(...FT),FB=colonne(...FG),K=FA.length+2
  const A=[...FA.map(f=>({k:'T',f})),...[0,.25,.5].map(q=>({k:'TU',q}))],B0=[A[K],...[.75,1].map(q=>({k:'TU',q})),...(lite?[.10,.35,.65,.92]:[.06,.14,.26,.38,.50,.62,.74,.86,.94]).map(g=>({k:'U',g})),...(lite?[0,.5,1]:[0,.33,.67,1]).map(q=>({k:'UL',q})),
    ...(lite?[.05,.22,.42,.62,.82,.96]:[.012,.04,.09,.16,.24,.32,.40,.48,.56,.64,.72,.80,.88,.945,.985]).map(g=>({k:'L',g})),...[0,.25,.5].map(q=>({k:'LG',q}))],CF=[...FB.map(f=>({k:'G',f})),{k:'LG',q:1},{k:'LG',q:.75},{k:'LG',q:.5}]
  const sez=(v,z)=>{const R=spigolo(z),F=[xc(z),yc(z),z],G=piede(z)
    switch(v.k){
      case 'T':{const x=R[0]*v.f;return {p:[x,T(z)-colmo(x),z],n:nT(x,z),b:[1,0,0],o:min(v.f*9,(1-v.f)*R[0])}}
      case 'TU':return arco(R,nT(R[0],z),nU(z),v.q,r)
      case 'U':{const b=sub(F,R),l=hypot(...b);return {p:R.map((c,i)=>mix(c,F[i],v.g)),n:nU(z),b:b.map(c=>c/l),o:min(v.g,1-v.g)*l}}
      case 'UL':return arco(F,nU(z),nL(z),v.q,r*.85)
      case 'L':{const b=sub(G,F),l=hypot(...b);return {p:F.map((c,i)=>mix(c,G[i],v.g)),n:nL(z),b:b.map(c=>c/l),o:min(v.g,1-v.g)*l}}
      case 'LG':return arco(G,nL(z),nG,v.q,.016)
      default:return {p:[G[0]*v.f,yb(z),z],n:norm([0,-1,d(yb,z)])}}}
  const capo=(v,davanti)=>{let z=davanti?D.zn:D.zc,s;for(let k=0;k<14;k++){s=sez(v,z);z=davanti?zf(s.p[0],s.p[1]):zb(s.p[0],s.p[1])}s=sez(v,z);return {...s,z,m:(davanti?nF:nB)(s.p[0],s.p[1])}}
  // rows of the flanks that end exactly at the folds of the two faces, so that these stay sharp
  const pieghe=[];for(const [y0,dv] of [[D.yF,true],[D.yB,false]])for(const o of lite?[-.003,.003]:[-.0052,-.0021,.0021,.0052]){let a=.001,b=.999;for(let k=0;k<30;k++){const m=(a+b)/2;capo({k:'L',g:m},dv).p[1]>y0+o?a=m:b=m}pieghe.push({k:'L',g:(a+b)/2})}
  const L0=B0.filter(v=>v.k==='L'&&pieghe.every(q=>abs(q.g-v.g)>.014)),B=[...B0.slice(0,B0.findIndex(v=>v.k==='L')),...[...L0,...pieghe].sort((a,b)=>a.g-b.g),...B0.filter(v=>v.k==='LG')],J=B.length-1,C=CF
  // columns: the round at the front, close rows behind it, even steps, the peak of the roof, and the same at the rear
  const zA=D.zn+.28,zE=D.zc-.17,uni=[];for(let z=zA;z<zE+1e-6;z+=(zE-zA)/round((zE-zA)/passo))uni.push(z)
  const mitte=[...uni.filter(z=>abs(z-zp)>.02),...(lite?[-.004,.004]:[-.0085,-.004,0,.004,.0085]).map(o=>zp+o)].sort((a,b)=>a-b)
  const mosso=(s,z,z0,z1)=>{ // slight waves of the sheet, still at the folds
    if(!onda||lite||s.o===undefined)return s
    const f=smoothstep(.004,.11,s.o)*smoothstep(.0,.14,z-z0)*smoothstep(.0,.14,z1-z)*onda.dove(s.p);if(f<=0)return s
    const u=s.b[0]*s.p[0]+s.b[1]*s.p[1],w=(a,b)=>onda.h(a,b)*f,h=w(z,u),hz=(w(z+.002,u)-h)/.002,hu=(w(z,u+.002)-h)/.002
    return {p:s.p.map((c,i)=>c+s.n[i]*h),n:norm(s.n.map((c,i)=>c-s.b[i]*hu-(i===2?hz:0)))}}
  const giro=[...A,...B.slice(1),...C.slice(0,-1).reverse()],V=giro.map(v=>{
    const a=capo(v,true),b=capo(v,false),L=[];for(const q of lite?[.5,1]:[.5,.75,1])L.push(arco(a.p,a.m,a.n,q,r))
    const zz=[...(lite?[.03]:[.012,.036]).map(o=>a.z+o),...(lite?[.5]:[.25,.5,.75]).map(q=>mix(a.z+.036,zA,q)),...mitte,...(lite?[.5]:[.25,.5,.75]).map(q=>mix(zE,b.z-.036,q)),...(lite?[.03]:[.036,.012]).map(o=>b.z-o)]
    for(const z of zz)L.push(mosso(sez(v,z),z,a.z,b.z));for(const q of lite?[1,.5]:[1,.75,.5])L.push(arco(b.p,b.m,b.n,q,r));return {L,a,b}})
  const f=new Foglio(),ni=V[0].L.length,G=[],N=[];for(let i=0;i<ni;i++){G[i]=V.map(v=>v.L[i].p);N[i]=V.map(v=>v.L[i].n)}
  f.stendi(G,{normali:N,m:(i,j)=>j>=K+J?3:0})
  // front and rear face: rows from the roof's edge down, columns from the middle out; their borders are the very points of the sheet above
  for(const davanti of [true,false]){
    const q=davanti?'a':'b',fronte=davanti?zf:zb,nor=davanti?nF:nB,O=k=>V[k],EA=k=>O(k),EB=j=>O(K+j),EC=k=>O(K+J+(K-k)),bordo=v=>v.L[davanti?0:ni-1],dentro=(v,t)=>arco(v[q].p,v[q].m,v[q].n,t,r)
    const g=[],n=[],y0=davanti?D.yF:D.yB,yK=EA(K)[q].p[1]
    for(let j=0;j<=J;j++){g[j]=[];n[j]=[];for(let k=0;k<=K;k++){let s
      if(k===K)s=bordo(EB(j));else if(j===0)s=bordo(EA(k));else if(j===J)s=bordo(EC(k))
      else if(k>K-3)s=dentro(EB(j),k===K-1?.25:0);else if(j<3)s=dentro(EA(k),j===1?.25:0);else if(j>J-3)s=dentro(EC(k),j===J-1?.25:0)
      else{const R=EB(j)[q].p,y=R[1]+max(0,min(1,(R[1]-y0)/(yK-y0)))*(EA(k)[q].p[1]-yK),f=FA[k],f0=FT[davanti?0:1],xp=(davanti?piegaF:piegaB)(y),x=f<f0?xp*f/f0:xp+(R[0]-xp)*(f-f0)/(1-f0);s={p:[x,y,fronte(x,y)],n:nor(x,y)}}
      g[j][k]=s.p;n[j][k]=s.n}}
    f.stendi(g,{normali:n,m:()=>0})
  }
  return {f,spigolo,zf,zb,lato,xr:z=>spigolo(z)[0],yr:z=>spigolo(z)[1]}
}
// ================================================================ Volta Shale
export function shaleSpec(){
  const zp=-.15,T1=z=>1.060+.3060*(z+2.54),T2=z=>T1(zp)-.158*(z-zp),S={naso:-2.64,coda:3.04,axles:[-1.815,1.82],R:.44,ya:.44,Ra:.52,zp,T1,T2}
  S.T=z=>-dolce(.0035,-T1(z),-T2(z));S.yc=z=>1.022+.0345*(z+2.55);S.xc=z=>.998-.0042*(z-.2)**2;S.cinta=S.yc
  S.D={zp,yc:S.yc,xc:S.xc,T:S.T,kl:.085,ku:.55,yb:z=>.33+.28*piu(-2.30-z)+.21*piu(z-2.42),yF:.87,yB:1.165,zn:-2.60,zc:3.0,zF:y=>-2.64+.50*piu(y-.87)+.12*piu(.87-y),zB:y=>3.04-.42*piu(y-1.165)-.14*piu(1.165-y),fa:.758,ka:.50,fb:.885,kb:.45,
    onda:{h:(a,b)=>.00013*(sin(4.1*a+1.1)*sin(5.3*b+.6)+.45*sin(7.7*a-2.4*b+2)),dove:p=>p[1]>S.T(p[2])-.02?(p[2]<-1.72?.35:0):p[1]>S.yc(p[2])?(p[2]<-1.62||p[2]>1.40?1:0):1}}
  S.celle=(x,y,z,m)=>m?.18:z<-2.1?.045:.062;S.opaco=5
  return S
}
// ---------------------------------------------------------------- wheels
// Sidewall of a tyre for mud: blocks over the shoulder, long and short in turn, a rib round the rim, tall raised letters.
function spallaGrossa(w,R,rim,hw,n){
  const s=R-rim,sp=r=>{const k=(r-rim)/s;return hw*(k<.6?mix(.965,1,min(1,max(0,(k-.36)/.24))):k<.86?mix(1,.965,(k-.6)/.26):mix(.965,.90,(k-.86)/.10))},su=(r,q,h)=>[sp(r)+h,r*cos(q),r*sin(q)]
  for(let i=0;i<n;i++){const q0=2*PI*(i+.15)/n,l=i%2,a=rim+s*(l?.735:.80),b=R-.0125,c=.30*2*PI/n,h=.0032,giro=[[a,-c],[a+.006,-c*1.06],[b,-c],[b,c],[a+.006,c*1.06],[a,c]]
    telo(w,6,3,(u,v)=>{const k=round(u*6)%6,[r,q]=giro[k],j=round(v*3),f=[1.08,1,.88,0][j];return su(mix((a+b)/2,r,f),q0+q*f,[-.0006,h*.92,h,h][j])},6,{chiusa:true,verso:[1,0,0]})}
  for(const [k,h] of [[.30,.0009],[.345,.0007]])tornio(w,[[sp(rim+s*k)-.0004,rim+s*k-.0014],[sp(rim+s*k)+h,rim+s*k],[sp(rim+s*k)-.0004,rim+s*k+.0014]],6,72)
  const r0=rim+s*.475,arco=(testo,h,q0,o)=>scritta(w,testo,h,(x,y)=>{const r=r0+y,q=q0+x/r0;return {p:[sp(r)+.0002,r*cos(q),-r*sin(q)],n:[1,0,0]}},6,{t:.0015,passo:.30,...o})
  arco('CONDOR',.0235,0,{peso:.17});arco('CONDOR',.0235,PI,{peso:.17});arco('285/65 R20',.0125,PI/2,{peso:.12});arco('MUD SNOW',.0125,-PI/2,{peso:.12})
}
function ruotaShale(S,lite){
  const w=new Mesh(),rim=.2545,hw=.14,n=6,nq=PI/n,xf=hw*.80,r1=rim-.020
  // broad blades folded along their middle, like the body
  const X=(r,q)=>{const k=smoothstep(.05,rim-.012,r),c=min(1,abs(q)/(nq*.62));return mix(xf-.026,xf+.004,pow(k,.8))-.011*pow(c,1.15)*smoothstep(.06,.13,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:46,profondo:.0115,taglio:.24,spalla:.84,inclina:.5,sfasa:[.0,.5,.25,.75,.12]});if(!lite)spallaGrossa(w,S.R,rim,hw,46)
  const giro=(r,q)=>[r*cos(q),r*sin(q)],fin=(a,b,qa,qb,c)=>{const N=8,L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,-qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return tondi(L,c,3)}
  // the six windows between the blades: narrow at the hub, wide at the rim
  const v=poligono(fin(.108,r1-.004,r=>.020/r+.62*(nq-.036/r)*smoothstep(.09,.23,r),r=>.020/r+.62*(nq-.036/r)*smoothstep(.09,.23,r),.010).map(([y,z])=>[y*cos(nq)-z*sin(nq),y*sin(nq)+z*cos(nq)])),gira=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),v2=gira(v,2*nq)
  const L=lite?2:4,foro={livelli:tasca({r:.0022,prof:.024,n:lite?1:3}).livelli.slice(0,L).concat([{d:-.0010,h:-.030}]),bande:[{},...Array(L-1).fill({m:54}),{m:54,buio:.6},{m:-1}]}
  razze(w,{n,r0:.030,r1:rim-.0125,X,m:54,lite,nr:13,nq:18,tagli:[{sd:p=>min(v(p[1],p[2]),v2(p[1],p[2])),...foro},...lite?[]:[{sd:p=>max(abs(abs(p[2])-.0125*hypot(p[1],p[2])/.2)-.0016,.120-hypot(p[1],p[2]),hypot(p[1],p[2])-.222),livelli:[{d:0,h:0,s:0},{d:-.0006,h:-.0010},{d:-.0012,h:-.0012}],bande:[{},{m:53},{m:53},{m:53}]}],
    {sd:p=>hypot(p[1],p[2])-.056,...tasca({r:.0016,prof:.0070,muro:54,m:54,buio:.7,sfondo:.8,n:lite?1:2})}]})
  mozzo(w,{rim,hw,xf,disco:.82,lite,m:54});if(!lite)dadi(w,6,.0430,X(.043,0)-.0150,{r:.0085,h:.0120,m:15,lite})
  const x0=X(.04,0);tornio(w,[[x0-.0060,.0275],[x0+.0030,.0272],[x0+.0045,.0255],[x0+.0050,.020],[x0+.0055,0]],k=>k<3?53:54,lite?6:6)
  return w
}
// ---------------------------------------------------------------- parts
const lungoil=(pts,passo)=>{const L=[];for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],n=max(1,ceil(hypot(b[0]-a[0],b[1]-a[1])/passo));for(let k=0;k<n;k++)L.push([mix(a[0],b[0],k/n),mix(a[1],b[1],k/n)])}L.push(pts.at(-1));return L}
const apertura=za=>[[-.603,-.20],[-.555,.50],[-.335,.955],[.335,.955],[.555,.50],[.603,-.20]].map(([z,y])=>[za+z,y])
// Black flare round a wheel opening: chamfered, its inner lip turned in; the well behind it.
function parafango(mesh,S,za,lite){
  const D=S.D,xl=(y,z)=>D.xc(z)-D.kl*(D.yc(z)-y),nl=norm([1,-D.kl,0]),tutti=tondi(apertura(za),.045,lite?3:6).filter(p=>p[1]>.42),piedi=z=>D.yb(z)+.010,cap=[[za-.5657,piedi(za-.61)],...tutti,[za+.5657,piedi(za+.61)]],L=[],yt=.845
  // (three mouldings: two legs and the beam over the wheel, with a gap of a few millimetres between them)
  lungoil(cap,lite?.12:.05).forEach((p,i,B)=>{const q=B[i-1];if(q&&!lite&&(q[1]-yt)*(p[1]-yt)<0)L.push([mix(q[0],p[0],(yt-q[1])/(p[1]-q[1])),yt]);L.push(p)})
  const n=L.length-1,tagli=[0,...L.map((_,i)=>i).filter(i=>!lite&&L[i][1]===yt),n]
  const m=L.map((p,i)=>{const a=L[max(0,i-1)],b=L[min(n,i+1)],l=hypot(b[0]-a[0],b[1]-a[1]);return [-(b[1]-a[1])/l,(b[0]-a[0])/l]})
  const sez=lite?[[.062,-.003],[.060,.008],[.030,.0335],[.006,.0370],[0,.0310],[-.001,-.050]]:[[.0625,-.003],[.0625,.0045],[.0590,.0090],[.0560,.0118],[.0330,.0312],[.0290,.0340],[.0240,.0355],[.0080,.0378],[.0030,.0368],[.0005,.0335],[-.0005,.0270],[-.0010,.004],[-.0010,-.055]],k=sez.length-1
  for(const s of [1,-1]){
    for(let t=0;t<tagli.length-1;t++){const a0=tagli[t],b0=tagli[t+1],C=[];for(let i=a0;i<=b0;i++)if(i===a0&&i)C.push([i,.0015,.0070],[i,.0015,.0007],[i,.0030,0]);else if(i===b0&&i<n)C.push([i,-.0030,0],[i,-.0015,.0007],[i,-.0015,.0070]);else C.push([i,0,0])
      const nc=C.length-1;telo(mesh,nc,k,(u,v)=>{const [i,g,giu]=C[round(u*nc)],[a,o0]=sez[round(v*k)],o=o0>.005?max(.004,o0-giu):o0,z=L[i][0]+m[i][0]*a+m[i][1]*g,y=max(D.yb(z)+.003,L[i][1]+m[i][1]*a-m[i][0]*g),e=(i===0||i===n)&&o>0?.35:1;return [s*(xl(y,z)+nl[0]*o*e),y+nl[1]*o*e,z]},PL,{verso:p=>{const c=[za,.45];return [s*4,(p[1]-c[1]),(p[2]-c[0])]}})}
    // screws in the lip that looks at the wheel, and one through the foot of each leg
    if(!lite)for(const q of [.11,.30,.5,.70,.89]){const i=round(q*n),y=L[i][1]-m[i][1]*.0008,z=L[i][0]-m[i][0]*.0008;vite(mesh,[s*(xl(y,z)+.016),y,z],[0,-m[i][1],-m[i][0]],.0072)}
    if(!lite)for(const [i,g] of [[0,1],[n,-1]]){const a=.0445,o=.0216,y=L[i][1]+.034+m[i][1]*a,z=L[i][0]+(g*.0165)+m[i][0]*a;if(!(za<0?i===0:i===n))vite(mesh,[s*(xl(y,z)+nl[0]*o),y+nl[1]*o,z],norm([s*.76,m[i][1]*.65,m[i][0]*.65]),.0078)}
    // the well
    telo(mesh,n,3,(u,v)=>{const [z,y]=L[round(u*n)];return [s*mix(xl(y,z)-.050,.50,v),y,z]},3,{verso:p=>[0,.40-p[1],za-p[2]],buio:.35})
    telo(mesh,n,2,(u,v)=>{const [z,y]=L[round(u*n)];return [s*.50,mix(y,.42,v),mix(z,za,v)]},3,{verso:[s,0,0],buio:.3})
    // marker on the chamfer: amber ahead, red behind
    const z1=za<0?za-.565:za+.565,g=za<0?-1:1;telo(mesh,2,4,(u,v)=>{const i=round(v*4),y=mix(.405,.478,u),a=[.0545,.0530,.0450,.0370,.0355][i],o=mix(.0312,.0118,(a-.0330)/.0230)+[0,.0022,.0028,.0022,0][i],z=z1+g*a-g*(y-.342)*.065;return [s*(xl(y,z)+nl[0]*o),y+nl[1]*o,z]},za<0?13:7,{verso:[s,0,g*.6]})
  }
}
// Black screw with a six-pointed socket.
function vite(mesh,c,n,r=.0075,m=43){
  const a=norm(cross(n,abs(n[1])<.9?[0,1,0]:[1,0,0])),b=cross(n,a),righe=[[1.30,-.0010],[1.30,.0008],[1.04,.0010],[.98,.0024],[.70,.0033],[.50,.0034],[.47,.0008],[0,.0006]]
  telo(mesh,24,7,(u,v)=>{const j=round(v*7),q=2*PI*u,[k,h]=righe[j],t=r*k*(j>4&&j<7?1+.17*cos(6*q):1);return c.map((w,i)=>w+a[i]*t*cos(q)+b[i]*t*sin(q)+n[i]*h)},(u,v)=>v>.72?19:m,{chiusa:true,verso:n})
}
// Mirror with flat faces: a folded housing on a blade, a line of light, a camera.
function specchioPiano(mesh,lato,{c:[xm,ym,zm],w,h,d,base,lite}){
  const parts=[],P=tondi([[-1,-.50],[-.78,-1],[.66,-.80],[1,-.26],[.90,.76],[-.80,1],[-1,.66]].map(([x,y])=>[x*w,y*h]),.011,lite?2:4),n=P.length
  const righe=lite?[[.92,-.0045],[.95,.003],[1,0],[1,-.034],[.72,-.078],[0,-.080]]:[[.905,-.0050],[.925,-.0050],[.930,.0020],[.950,.0034],[.985,.0030],[1,-.0010],[1.002,-.004],[1.002,-.028],[1,-.031],[.985,-.0345],[.960,-.0386],[.765,-.0704],[.74,-.0745],[.71,-.0775],[.68,-.0787],[.655,-.0792],[.30,-.0797],[0,-.0800]],k=righe.length-1
  for(const s of [-1,1]){const from=mesh.count,hd=lato(base[0],base[1]),a=[hd?hd.p[0]-.012:.93,base[1],base[0]],b=[xm-w*.62,ym-h*.62,zm-d*.42]
    const nq=lite?8:20,nv=lite?2:6;telo(mesh,nq,nv,(u,v)=>{const q=2*PI*u,e=pow(pow(abs(cos(q)),5)+pow(abs(sin(q)),5),-.2),p=[0,1,2].map(i=>mix(a[i],b[i],v)),l=mix(.046,.030,v);return [s*p[0],p[1]+mix(.0215,.0150,v)*e*sin(q),p[2]+l*e*cos(q)]},51,{chiusa:true,verso:p=>[0,(p[1]-(a[1]+b[1])/2)*20,(p[2]-(a[2]+b[2])/2)*20]})
    const housing=mesh.count
    telo(mesh,n,k,(u,v)=>{const p=P[round(u*n)%n],[q,o]=righe[round(v*k)],r=max(0,-o)/d;return [s*(xm+p[0]*q-r*.012),ym+p[1]*q+r*.010,zm+o-.0216*(p[0]*q/w*.5+.5)]},51,{chiusa:true,verso:p=>[p[0]-s*xm,p[1]-ym,p[2]>zm-.012?.2:p[2]-zm]})
    {const j=lite?0:1,[q,o]=righe[j];telo(mesh,n,1,(u,v)=>{const p=P[round(u*n)%n],g=q*(1-v);return [s*(xm+p[0]*g),ym+p[1]*g,zm+o-.030*(p[0]*g/w*.5+.5)*.72]},1,{chiusa:true,verso:[0,0,1]})}
    // line of light along the fold of the housing, and the lens below it
    const riga=[];for(let i=0;i<=(lite?3:8);i++){const x=mix(-.56,.60,i/(lite?3:8))*w;riga.push({p:[s*(xm+x),ym+h*.06,zm-.0797-.0216*(x/w*.5+.5)],n:norm([s*.10,0,-1])})}sweep(mesh,riga,[[-.004,-.0040],[.0016,-.0034],[.0022,0],[.0016,.0034],[-.004,.0040]],13,{flip:s>0})
    if(!lite)telo(mesh,16,3,(u,v)=>{const q=2*PI*u,i=round(v*3),r=[.0085,.0075,.0052,0][i];return [s*(xm+w*.12+r*cos(q)),ym-h*.34+r*sin(q),zm-.0921-[-.006,.0010,-.0004,.0008][i]]},(u,v)=>v<.5?2:19,{chiusa:true,verso:[0,0,-1]})
    parts.push({from,housing,to:mesh.count,box:mesh.bounds(housing,mesh.count)})}
  return parts
}
// ---------------------------------------------------------------- the pickup
export function shale({lite=false}={}){
  const S=shaleSpec(),g=piega(S.D,{lite}),tub=g.f,mesh=new Mesh(),P=sonde(tub),A=[0,0,-1],B=[0,0,1],track=.86,n3=lite?1:2,fine=lite?{fine:.014,largo:.10,tol:.001}:{fine:.006,largo:.07,tol:.0004}
  const lin=a=>a.salta||tub.incidi({...fine,...a}),F=senza(lite,{w:.0066,r:.0030,n:3,prof:.026}),T=o=>tasca({n:n3,...o}),{yc}=S.D,xr=g.xr,xs=z=>xr(z)-.045
  const inPiano=p=>p[1]>S.T(p[2])-.016&&p[2]>-2.56&&p[2]<2.975,su=p=>(p[1]-yc(p[2]))*1.141,V=z=>(g.yr(z)-yc(z))*1.141,fianco=p=>p[0]>.56&&p[2]>-2.42&&p[2]<2.90
  // ---- wheel openings, black cladding: sill, bumpers
  for(const za of S.axles){const o=poligono(tondi(apertura(za),.045,6));lin({sd:p=>rmax(.001,o(p[2],p[1]),.53-p[0]),zona:p=>p[0]>.42&&abs(p[2]-za)<.72&&p[1]<1.02,livelli:[{d:0,h:0,s:0}],bande:[{},{m:-1}]})}
  const nero=z=>z<-1.815?.700:z<1.82?.475:.680;lin({sd:p=>p[1]-nero(p[2]),zona:p=>p[1]<.78&&p[1]>S.D.yb(p[2])+.001,livelli:[{d:.0010,h:0,s:0},{d:.0002,h:-.0030},{d:-.0008,h:.0090},{d:-.0030,h:.0135},{d:-.0070,h:.0150,s:0}],bande:[{},{m:3,buio:.6},{m:PL,buio:.6},{m:PL},{m:PL},{m:PL}]})
  if(!lite){lin({sd:p=>rmax(.002,abs(p[1]-.4085)-.0042,abs(p[2])-1.16),zona:p=>p[0]>.8&&p[1]<.45&&p[1]>.37&&abs(p[2])<1.2,livelli:[{d:.0008,h:0,s:0},{d:-.0022,h:-.0036}],bande:[{},{m:PL,buio:.6},{m:PL,buio:.75}]});for(const z0 of [-.42,.42])lin({sd:p=>p[2]-z0,zona:p=>p[0]>.8&&p[1]<.470&&p[1]>.334&&abs(p[2]-z0)<.02,...fuga({w:.0026,r:.0008,prof:.006,n:1})})}
  // ---- nose: the bar of light under the edge of the bonnet, a dark eye for camera and radar, the driving lamps low in the bumper
  const ytop=(x,z,f)=>{let y=S.T(z);for(let k=0;k<9;k++)y=S.T(f(x,y))-.010*(x/.9)**2;return y},yF=[],yB=[];for(let k=0;k<=48;k++){yF.push(ytop(k*.02,-2.54,g.zf)-.050);yB.push(ytop(k*.02,2.98,g.zb)-.054)}
  const leggi=(L,x)=>{const q=min(46.999,abs(x)/.02),i=floor(q);return mix(L[i],L[i+1],q-i)},barra=(x,y)=>rmax(.006,abs(y-leggi(yF,x))*.97-.0165,x-.906),retro=(x,y)=>rmax(.006,abs(y-leggi(yB,x))*.97-.0195,x-.925)
  lin({sd:p=>barra(p[0],p[1]),zona:p=>p[2]<-2.36&&p[1]>.95&&p[1]<1.075&&p[0]<.97,...T({r:.0014,prof:.022,muro:57,m:57,buio:.7,sfondo:.85})})
  const occhio=tondi([[.470,.588],[.452,.662],[.824,.662],[.846,.588]],.012),bocca=tondi(doppio([[0,.448],[.370,.448],[.402,.474],[.402,.516],[0,.516]]),.010),oF=poligono(occhio),bF=poligono(bocca),mirino=poligono(tondi(doppio([[0,.900],[.084,.900],[.100,.938],[0,.938]]),.008)),giunta=fuga({w:.0034,r:.0010,prof:.007,n:1})
  if(!lite){lin({sd:p=>p[0]-.4275,zona:p=>p[2]<-2.3&&p[1]<.6975&&p[1]>S.D.yb(p[2])+.002&&abs(p[0]-.4275)<.02,...giunta});lin({sd:p=>p[0]-.560-.16*(p[1]-.45),zona:p=>p[2]>2.7&&p[1]<.6775&&p[1]>S.D.yb(p[2])+.002&&abs(p[0]-.58)<.06,...giunta})}
  lin({sd:p=>oF(p[0],p[1]),zona:p=>p[2]<-2.3&&p[1]<.70&&p[1]>.55,asse:A,...T({r:.0025,prof:.060,muro:57,m:57,buio:.6,sfondo:.6})})
  lin({sd:p=>bF(p[0],p[1]),zona:p=>p[2]<-2.3&&p[1]<.57,asse:A,...T({r:.006,prof:.045,muro:PL,m:67,sfondo:.7})})
  lin({sd:p=>mirino(p[0],p[1]),zona:p=>p[2]<-2.5&&p[1]>.86&&p[1]<.97&&p[0]<.14,...T({r:.0010,prof:.0022,muro:3,m:2,sfondo:1,n:1})})
  // ---- tail: one bar again, tailgate, plate in the bumper
  lin({sd:p=>retro(p[0],p[1]),zona:p=>p[2]>2.80&&p[1]>1.17&&p[1]<1.29&&p[0]<.98,...T({r:.0014,prof:.022,muro:57,m:57,buio:.7,sfondo:.9})})
  const targhe=poligono(tondi(doppio([[0,.480],[.196,.480],[.214,.498],[.214,.656],[0,.656]]),.010)),rifl=poligono(tondi([[.640,.585],[.640,.560],[.790,.560],[.790,.585]],.006)),retroluce=poligono(tondi([[.262,.612],[.262,.584],[.380,.584],[.380,.612]],.006))
  lin({sd:p=>targhe(p[0],p[1]),zona:p=>p[2]>2.6&&p[1]<.70,asse:B,...T({r:.004,prof:.030,muro:PL,m:PL,sfondo:.7,buio:.7})});const zN=P.dietro(0,.484).p[2];vasca(tub,p=>targhe(p[0],p[1]),p=>p[2]>2.6&&p[1]<.70,zN,.015,{fondo:.05})
  lin({sd:p=>rifl(p[0],p[1]),zona:p=>p[2]>2.6&&p[1]<.70,...T({r:.0015,prof:.004,muro:2,m:7,sfondo:1,n:1})});lin({sd:p=>retroluce(p[0],p[1]),zona:p=>p[2]>2.6&&p[1]<.70,...T({r:.0015,prof:.010,muro:57,m:57,sfondo:1,n:1})})
  const portello=p=>rmax(.03,p[0]-.792,p[1]>S.T(p[2])-.014&&p[2]<2.978?2.902-p[2]:.712-p[1]),cofano=p=>rmax(.016,p[0]-xs(p[2]),p[2]+1.700)
  lin({sd:portello,zona:p=>p[2]>2.82&&p[1]>.66&&p[0]<.90,...F})
  // ---- top: bonnet, black strip with the wiper, one pane up to the peak, one behind it, cover of the bed
  lin({sd:cofano,zona:p=>inPiano(p)&&p[2]<-1.60||p[2]<-2.36&&p[1]>leggi(yF,p[0])+.008&&p[0]<xr(p[2])-.012,...F})
  if(lite)lin({sd:p=>rmax(.004,p[0]-xs(p[2]),p[2]+1.590,-1.700-p[2]),zona:p=>inPiano(p)&&p[2]<-1.5&&p[2]>-1.8,...taglia(51)});else lin({sd:p=>rmax(.004,p[0]-xs(p[2]),p[2]+1.590,-1.6960-p[2]),zona:p=>inPiano(p)&&p[2]<-1.5&&p[2]>-1.8,...taglia(51)})
  if(!lite)lin({sd:p=>rmax(.004,abs(p[2]+1.652)-.0135,p[0]-.47),zona:p=>inPiano(p)&&abs(p[2]+1.652)<.04,...T({r:.0012,prof:.012,muro:51,m:3,sfondo:.45,buio:.5,n:1})})
  const vetro=p=>rmax(.105,p[0]-(xr(p[2])-.030),(-1.600-p[2])*1.045,(p[2]-.900)*1.012),tetto=p=>inPiano(p)&&p[2]>-1.70&&p[2]<1.06
  lin({sd:p=>rmax(.004,p[0]-(xr(p[2])-.030),.880-p[2],p[2]-.986),zona:tetto,...taglia(51)})
  lin({sd:vetro,zona:tetto,...vetroD({r:.0016,g:.0105,nero:.036,fritta:.026,h:.0030,guarn:40,lite})})
  lin({sd:p=>rmax(.004,abs(p[2]-(S.zp+.020))-.032,p[0]-(xr(p[2])-.040)),zona:p=>inPiano(p)&&abs(p[2]-S.zp)<.12,...taglia(2)})
  if(!lite)lin({sd:p=>p[2]-(S.zp+.020),zona:p=>inPiano(p)&&abs(p[2]-S.zp-.02)<.05&&p[0]<xr(p[2])-.034,...fuga({w:.0036,r:.0012,prof:.005,n:1})})
  const letto=p=>rmax(.020,p[0]-(xr(p[2])-.070),1.000-p[2],p[2]-2.880);lin({sd:letto,zona:p=>inPiano(p)&&p[2]>.96,...T({r:.0016,prof:.024,muro:51,m:3,sfondo:.6,n:1})})
  // ---- flanks: the black of the windows is one field from the wing to the sail behind the cab; doors run through it
  const zd=p=>p[1]<yc(p[2])?-1.160+.106*(yc(p[2])-p[1]):-1.160+.42*su(p),zq=p=>p[1]<yc(p[2])?1.040-.085*(yc(p[2])-p[1]):1.040-.55*su(p),campo=p=>rmax(.016,.010-su(p),(su(p)-V(p[2]))*.955+.052,(zd(p)-p[2])*.92,(p[2]-(1.360-.55*su(p)))*.876),alto=p=>fianco(p)&&p[1]>yc(p[2])-.004&&p[2]>-1.5&&p[2]<1.7&&p[1]<g.yr(p[2])+.001
  if(!lite)lin({sd:campo,zona:alto,...fuga({w:.0034,r:.0010,prof:.006,n:1})});lin({sd:campo,zona:alto,...taglia(51)})
  const w1=p=>rmax(.016,campo(p)+.017,(zd(p)+.120-p[2])*.92,p[2]+.060),w2=p=>rmax(.016,campo(p)+.017,.020-p[2],(p[2]-(zq(p)-.022))*.876),w3=p=>rmax(.012,campo(p)+.017,(zq(p)+.030-p[2])*.876)
  for(const f of [w1,w2])lin({sd:f,zona:alto,...vetrata({nero:.007,g:.0125,h:.0024,guarn:40,lite})})
  lin({sd:w3,zona:alto,...T({r:.0020,prof:.016,muro:51,m:19,sfondo:.6,buio:.7,n:1})})
  const porta=p=>rmax(.012,(zd(p)-p[2])*.95,(p[2]-zq(p))*.95,.505-p[1]),sotto=p=>fianco(p)&&p[1]>.49&&p[2]>-1.4&&p[2]<1.3
  // (its front edge runs on over the fold and across the rail of the roof, which is a piece of its own, to the pane)
  lin({sd:porta,zona:p=>sotto(p)&&(p[1]<g.yr(p[2])-.02||p[2]<-.6&&p[0]>xr(p[2])-.031),forza:p=>p[2]<-.6?smoothstep(xr(p[2])-.030,xr(p[2])-.027,p[0]):smoothstep(.050,.056,-(su(p)-V(p[2]))*.955),...F});lin({sd:p=>p[2]+.020,zona:p=>sotto(p)&&abs(p[2]+.02)<.10&&p[1]>.506&&p[1]<g.yr(p[2])-.02,forza:p=>smoothstep(.050,.056,-(su(p)-V(p[2]))*.955)*smoothstep(.506,.512,p[1]),...F})
  tub.raddoppia();{const c=poligono(tondi([[1.330,1.090],[1.330,.985],[1.455,.985],[1.455,1.090]],.008));lin({sd:p=>c(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.2&&p[2]<1.6&&p[1]>.9&&p[1]<yc(p[2])-.01,...F})}
  // ================ parts
  const parti={},pezzo=(nome,f)=>{const a=mesh.count;f();if(!lite&&mesh.count>a)parti[nome]=[a,mesh.count]},lati=[[1,'R'],[-1,'L']],dentroF=(m,p)=>m===57&&p[2]<-2&&p[1]>.9,dentroB=(m,p)=>m===57&&p[2]>2&&p[1]>1,faroF=(m,p)=>m===57&&p[2]<-2&&p[1]<.8,reteF=(m,p)=>(m===67||m===PL&&bF(abs(p[0]),p[1])<.0004)&&p[2]<-2&&p[1]<.57
  const cava=!lite&&[dentroF,dentroB,faroF,reteF].map(q=>{const f=estrai(tub,(m,p)=>p[0]>0&&q(m,p));estrai(tub,(m,p)=>p[0]<=0&&q(m,p));return f})
  tub.in(mesh,{specchio:false});for(const za of S.axles)parafango(mesh,S,za,lite)
  const filo=(h,t=.0030)=>[[-.012,-h],[t*.5,-h*.94],[t,-h*.5],[t,h*.5],[t*.5,h*.94],[-.012,h]],fitti=b=>{const L=[];for(let x=0;x<b;x+=lite?.08:.03)L.push(x);for(const q of [.690,.697,.704,.711,.7875,.7965,.800,.806,.812,.818])if(q<b)L.push(q);L.push(b);return [...new Set(L)].sort((a,b)=>a-b)}
  const lungo=(su2,L,b,dy)=>{const X=fitti(b),pts=[...X.slice(1).reverse().map(x=>[-x,leggi(L,x)+dy]),...X.map(x=>[x,leggi(L,x)+dy])];return pts.map(([x,y])=>su2(x,y)).filter(Boolean)}
  const nastro=(su2,L,b,dy,prof,m,o,salto)=>{const a=lungo(su2,L,b,dy).map(h=>alza(h,o));if(!salto)return sweep(mesh,a,prof,m);for(const f of [h=>h.p[0]<-salto-.003,h=>abs(h.p[0])<salto-.003,h=>h.p[0]>salto+.003])sweep(mesh,a.filter(f),prof,m)}
  const tacca=(L,b,h)=>{const X=fitti(b);return [...X.map(x=>[x,leggi(L,x)-h]),...X.slice().reverse().map(x=>[x,leggi(L,x)+h]),...X.slice(1).map(x=>[-x,leggi(L,x)+h]),...X.slice(1).reverse().map(x=>[-x,leggi(L,x)-h])]}
  pezzo('barF',()=>{if(!lite)for(const [l] of lati)mezzo(cava[0],mesh,l);nastro(P.davanti,yF,.896,.0015,filo(.0068),10,-.0080);if(!lite){{const a=[];for(let k=0;k<=300;k++){const x=mix(-.894,.894,k/300),h=P.davanti(x,leggi(yF,abs(x))-.0104);if(h)a.push(alza(h,-.0135-k%2*.0016))}sweep(mesh,a,[[-.006,-.0040],[.0010,-.0036],[.0020,0],[.0010,.0036],[-.006,.0040]],55)}nastro(P.davanti,yF,.896,.0122,[[-.010,-.0011],[0,-.0010],[.0007,0],[0,.0010],[-.010,.0011]],55,-.0110)}})
  if(!lite)nicchia(mesh,P.davanti,tacca(yF,.906,.0165),1,{ins:-.0010,h0:-.003,h1:-.032,n:56})
  pezzo('barR',()=>{if(!lite)for(const [l] of lati)mezzo(cava[1],mesh,l);nastro(P.dietro,yB,.915,.0082,filo(.0048),9,-.0090,lite?0:.792);nastro(P.dietro,yB,.915,-.0056,filo(.0068),8,-.0110,lite?0:.792)})
  if(!lite)nicchia(mesh,P.dietro,tacca(yB,.925,.0195),1,{ins:-.0010,h0:-.003,h1:-.032,n:56})
  // driving lamps: three square lenses in a dark box, a leaf of amber at the outer end
  for(const [l,n] of lati){pezzo('lampF'+n,()=>{if(!lite)mezzo(cava[2],mesh,l)
      for(const [k,x] of [.512,.602,.692].entries()){const r=.0215,y=.6255,h=P.davanti(l*x,y);if(!h)continue;const z=h.p[2]-.012;calice(mesh,[l*x,y,z],[[r*1.25,-.045],[r*1.25,-.0020],[r*1.22,0],[r*1.12,0],[r*1.09,-.0015],[r*1.05,-.012]],57,{seg:lite?16:36,n:6});calice(mesh,[l*x,y,z],[[r*1.05,-.012],[r*1.02,-.0105],[r*.93,-.0105],[r*.90,-.012]],55,{seg:lite?16:36,n:6});calice(mesh,[l*x,y,z],lite?[[r*.92,-.012],[r*.6,-.005],[0,-.003]]:[[r*.92,-.012],[r*.85,-.0085],[r*.66,-.0052],[r*.42,-.0034],[0,-.0026]],56,{seg:lite?16:36,n:5})}
      uno(mesh,P.davanti,tratto([.772,.602],[.764,.648],3),filo(.0052),13,-.012,l)})
    if(!lite)nicchia(mesh,P.davanti,occhio,l,{ins:-.0010,h0:-.0045,h1:-.076,asse:A})
    uno(mesh,P.dietro,tratto([.272,.598],[.370,.598],4),filo(.0085),10,-.0045,l)}
  if(!lite)nicchia(mesh,P.davanti,bocca,1,{ins:-.0010,h0:.004,h1:-.050,n:30,asse:A});pezzo('grille',()=>{if(!lite)for(const [l] of lati)mezzo(cava[3],mesh,l);due(mesh,P.davanti,tratto([0,.482],[.398,.482],lite?6:14),[[-.030,-.0045],[-.003,-.0065],[.002,-.003],[.002,.003],[-.003,.0065],[-.030,.0045]],PL,-.012)})
  // eye of the camera, letters stamped into the tailgate
  if(!lite)for(const x of [-.052,0,.052]){const h=P.davanti(x,.919);telo(mesh,16,3,(u,v)=>{const q=2*PI*u,i=round(v*3),r=[.0100,.0090,.0055,0][i];return [x+r*cos(q),.919+r*sin(q),h.p[2]+[.0010,-.0006,.0004,-.0004][i]]},(u,v)=>v<.4?51:19,{chiusa:true,verso:[0,0,-1]})}
  scritta(mesh,'VOLTA',.092,(x,y)=>alza(P.dietro(x,.875+y),.0002),51,{passo:.72,peso:.115,t:.0030,faccia:6})
  const zf=P.davanti(0,.606),zr=P.dietro(0,.568);pezzo('plateF',()=>targa(mesh,.606,zf.p[2]-.024,-1));pezzo('plateR',()=>targa(mesh,.568,zN+.010,1))
  // tow hooks of steel under the mouth, a cover for the hitch behind
  if(!lite)for(const s of [-1,1]){const x=s*.330,z=P.davanti(x,.45).p[2];const L=[];for(let k=0;k<=12;k++){const q=PI*k/12;L.push({p:[x+.032*cos(q),.392-.0*sin(q),z-.004-.034*sin(q)],n:[0,1,0]})}L.unshift({p:[x+.032,.392,z+.05],n:[0,1,0]});L.push({p:[x-.032,.392,z+.05],n:[0,1,0]});sweep(mesh,L,Array.from({length:9},(_,i)=>{const q=2*PI*i/8;return [.0088*cos(q),.0088*sin(q)]}),30)}
  rbox(mesh,[0,.425,zr.p[2]-.030],[.052,.030,.020],3,{e:.2,seg:lite?[8,4]:[16,8]})
  // roller cover: a slat every 62 mm (narrower ones shimmer from behind)
  {const pz=.0621,z0=1.006,ns=floor((2.876-z0)/pz),sl=lite?[[0,-.010],[.004,-.0030],[.0575,-.0030]]:[[0,-.0066],[.0018,-.0046],[.0044,-.0032],[.0085,-.0028],[.0535,-.0028],[.0576,-.0032],[.0602,-.0046]],k=sl.length,nr=ns*k,nx=lite?6:14
    pezzo('tonneau',()=>telo(mesh,nx,nr,(u,v)=>{const i=round(v*nr),q=floor(i/k),[dz,o]=i===nr?[pz-.0002,-.0066]:sl[i%k],z=z0+(i===nr?q-1:q)*pz+dz,X=(xr(z)-.0725)*(2*u-1);return [X,S.T(z)-.010*(X/.9)**2+o,z]},51,{verso:[0,1,0]}))
    rbox(mesh,[0,S.T(2.862)-.001,2.862],[.090,.0050,.010],51,{e:.4,seg:lite?[8,4]:[16,6]})}
  // slats in the corner behind the rear door
  for(const s of [1,-1])for(let k=0;k<(lite?4:8);k++){const v=.052+k*(lite?.086:.043),pts=[];for(let i=0;i<=60;i++){const z=mix(.75,1.45,i/60),y=yc(z)+v/1.141;if(w3([0,y,z])<-.011)pts.push([z,y])}if(pts.length<4)continue;const L=[0,1,2,3,4].map(i=>pts[round(i*(pts.length-1)/4)])
    due(mesh,(z,y)=>{const h=P.lato(z,y);return h&&{p:[s*h.p[0],h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]}},L,[[-.013,-.005],[-.0035,-.0105],[.0004,-.0085],[.0004,-.0045],[-.0060,.0100],[-.013,.012]],51,0,{uno:true,flip:s<0})}
  if(!lite){const n=58,W=.462;telo(mesh,n*4,1,(u,v)=>{const i=round(u*n*4),k=floor(i/4),q=i%4,x=-W+2*W*(k+[0,.5,.5,1][q])/n,z=-1.652+(v-.5)*.0262,h=P.sopra(.55*Math.sign(x||1),z);return [x,S.T(z)-.010*(x/.9)**2-[.0045,.0045,.0105,.0105][q],z]},51,{verso:[0,1,0]})
    for(const s of [1,-1])scritta(mesh,'SHALE',.0235,(x,y)=>{const h=P.lato(-1.262-s*x,.918+y);return {p:[s*(h.p[0]+h.n[0]*.0002),h.p[1]+h.n[1]*.0002,h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]}},51,{passo:.55,peso:.125,t:.0018,faccia:6})}
  // third brake lamp at the end of the roof
  {const L=[];for(let k=0;k<=(lite?4:12);k++){const h=P.sopra(mix(-.13,.13,k/(lite?4:12)),.946);if(h)L.push(alza(h,.0004))}sweep(mesh,L,[[-.004,-.0065],[.0010,-.0060],[.0016,0],[.0010,.0060],[-.004,.0065]],8)}
  // buttons of the doors on the black posts: a pill that glows faintly round its edge
  for(const s of [1,-1])for(const [z,y] of [[-.0205+.0,yc(0)+.062],[1.040-.55*.071+.004-.030,yc(1)+.062]]){const h=P.lato(z-.012,y);if(h&&!lite)telo(mesh,20,3,(u,v)=>{const q=2*PI*u,i=round(v*3),r=[1,.94,.80,0][i],o=[-.0004,.0012,.0008,.0006][i],dz=r*(.0095*cos(q)),dy=r*(.0095*sin(q)+.015*Math.sign(sin(q)));return [s*(h.p[0]+h.n[0]*o-.55*dy*.876),h.p[1]+h.n[1]*o+dy*.876,h.p[2]+dz]},(u,v)=>v<.34?50:2,{chiusa:true,verso:[s,.5,0]})}
  const mir=specchioPiano(mesh,(z,y)=>P.lato(z,y),{c:[1.080,1.262,-.955],w:.108,h:.078,d:.080,base:[-1.000,1.150],lite});if(!lite)for(const [k,n] of [[0,'L'],[1,'R']])parti['mirror'+n]=[mir[k].from,mir[k].to]
  // one huge wiper, at rest along the left post
  pezzo('wiper',()=>{const a=[-.700,-1.655],b=[-.545,-.52],pt=(t,o,dx=0)=>alza(P.sopra(mix(a[0],b[0],t)+dx,mix(a[1],b[1],t)),o),n=lite?8:20,br=[],la=[];for(let k=0;k<=n;k++){const t=k/n;if(t<.62)br.push(pt(t,mix(.030,.020,t/.62),.029*(1-smoothstep(.44,.60,t))));if(t>.06)la.push(pt(t,.0125))}
    sweep(mesh,br.filter(Boolean),[[0,-.0180],[.0085,-.0155],[.0125,-.0060],[.0125,.0060],[.0085,.0155],[0,.0180],[-.0020,0],[0,-.0180]],51);sweep(mesh,la.filter(Boolean),[[-.0095,-.0014],[-.0030,-.0110],[.0010,-.0145],[.0075,-.0080],[.0115,.0020],[.0060,.0110],[-.0025,.0095],[-.0095,.0014]],PL)
    const h=pt(0,.012,.016);if(h)rbox(mesh,h.p,[.028,.023,.034],51,{e:.4,seg:lite?[8,4]:[14,8]})})
  if(!lite){sotto7(mesh,S,pezzo)}
  sensori(mesh,(x,y)=>alza(P.davanti(x,y),.015),-1,[[.465,.545],[.80,.520]],lite);sensori(mesh,(x,y)=>alza(P.dietro(x,y),.015),1,[[.44,.500],[.82,.500]],lite)
  const wm=ruotaShale(S,lite)
  finito(mesh,wm,S,track,lite);ritrova(mesh,parti)
  bomba(mesh,(x,y,z)=>x>.6&&y>yc(z)&&y<g.yr(z)-.02&&z<-.03,[0,1.33,-.52],[0,.95,.29]);bomba(mesh,(x,y,z)=>x>.6&&y>yc(z)&&y<g.yr(z)-.02&&z>-.03,[0,1.36,.50],[0,.95,.29]);for(const [a,b] of [[-1.7,S.zp],[S.zp,1]])bomba(mesh,(x,y,z)=>y>S.T(z)-.03&&z>a&&z<b,[0,0,(a+b)/2],[.36,0,.30],[1,2,52])
  if(!lite)onde(mesh,[[p=>p[2]<-1.6&&p[1]>S.T(p[2])-.03,cofano],[p=>p[2]>2.8&&p[0]<.86,portello],[p=>p[0]>.62&&p[2]>-1.55&&p[2]<1.5,porta],[p=>p[0]>.62&&porta(p)<0,p=>p[2]+.020]],p=>cofano(p)<0&&p[2]<-1.6?1:p[2]>2.6&&portello(p)<0?2:p[0]>.62&&porta(p)<0?p[2]<-.020?3:4:0)
  vita(mesh,S,track,{sporco:.20,eta:.07,alto:.26,extra:(x,y,z,n,m,o)=>{const a=abs(x);if(m===PL)o.F=.62*o.F+.07*smoothstep(.62,.38,y)+.12*max(0,n[1]);if(m===0&&a>.8&&z>-1.15&&z<1.05)o.U+=.13*smoothstep(.80,.52,y)+.16*exp(-(((z+.03)/.07)**2)-((y-1.10)/.09)**2)+.16*exp(-(((z-1.0)/.07)**2)-((y-1.13)/.09)**2);for(const za of S.axles){const d=hypot((z-za)*.95,y-.62);if(a>.8&&y>.5)o.F+=.24*smoothstep(.62,.36,d)};if(z>2.9)o.F+=.12*smoothstep(1.15,.60,y)}})
  const cop=p=>{const y=p[1],r=p[2]<0?P.davanti:P.dietro;for(const [a,b] of [[0,0],[.01,0],[.02,.004],[.02,-.004]]){const h=r(p[0]*(1-a),y+b);if(h)return h.n}return null}
  const fritta=new Map();rifinisci(mesh,{fritta:{get:k=>{const [x,,z]=k.split(',').map(Number);return min(1,max(0,(vetro([x/5e4,0,z/5e4])+.0105+.036+.026)/.026))}},coperchio:cop});rifinisci(wm)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...forme(mesh,S,mir,{roof:1.79,lip:1.70,hatch:2.90,cowl:-1.600,yCowl:+S.T(-1.6).toFixed(3),start:-.98,end:.90}),luogo:[1.150,.24,1.02,-.95,1.735,.80],tergi:[[-.700,+(S.T(-1.655)+.01).toFixed(3),-1.655,1.15,84,-2,1]],...lite?{}:{parts:parti}},rim:[.2545,.14,6],calipers:true}
}
// No sheet lies quite flat: along a shut line it falls off by a degree, and it swells and sinks a little as one follows the line. Only the normals know of it.
// L: [where, distance to the line]. And each large sheet swells as a whole, under a millimetre on half a metre to a metre and a half, so that a trunk mirrored in it bends:
// quale(p) numbers the sheets, each has its own swell. W: wave length, direction, slope.
function onde(mesh,L,quale){
  const W=[[1.45,[.45,.80,.40],.0060],[.98,[.25,.30,.92],.0062],[.61,[.35,-.45,.82],.0042],[.47,[.80,.25,-.55],.0022]].map(([l,d,a])=>[norm(d),2*PI/l,a])
  const e=.001;for(let k=0;k<mesh.count;k++){if((mesh.mat[k]&255)!==0)continue
    const g=mesh.pos[3*k]<0?-1:1,p=[abs(mesh.pos[3*k]),mesh.pos[3*k+1],mesh.pos[3*k+2]]
    {const f=quale(p)*2.13+(g<0?1.9:0),n=[g*mesh.nor[3*k],mesh.nor[3*k+1],mesh.nor[3*k+2]],G=[0,0,0];W.forEach(([d,q,a],i)=>{const c=a*cos(q*dot(d,p)+f*(1+.37*i)+i);for(let j=0;j<3;j++)G[j]+=d[j]*c})
      const t=dot(G,n),r=norm(n.map((c,i)=>c-(G[i]-n[i]*t)));mesh.nor[3*k]=g*r[0];mesh.nor[3*k+1]=r[1];mesh.nor[3*k+2]=r[2]}
    let best=null
    for(const [dove,sd] of L){if(!dove(p))continue;const d=sd(p);if(!best||abs(d)<abs(best[0]))best=[d,sd]}
    if(!best||abs(best[0])<.0050||abs(best[0])>.30)continue
    const [d,sd]=best,n=[g*mesh.nor[3*k],mesh.nor[3*k+1],mesh.nor[3*k+2]],G=[0,1,2].map(i=>{const a=p.slice(),b=p.slice();a[i]+=e;b[i]-=e;return (sd(a)-sd(b))/(2*e)}),t=dot(G,n);let v=G.map((c,i)=>c-n[i]*t);const l=hypot(...v);if(l<1e-6)continue
    v=v.map(c=>-Math.sign(d)*c/l);const w=cross(n,v),q=abs(d),s=dot(p,w)*17.4+(d<0?.8:2.9),f=exp(-q/.075),su=-.013*exp(-q/.032)+.0085*sin(s)*f,lungo=.0105*cos(s)*f
    // (v looks towards the line)
    const r=norm(n.map((c,i)=>c-v[i]*su-w[i]*lungo));mesh.nor[3*k]=g*r[0];mesh.nor[3*k+1]=r[1];mesh.nor[3*k+2]=r[2]}
}
// Under the floor: a flat lid with beads over the battery, a sheet of aluminium ahead of it that tears and drags, arms to the wheels.
function sotto7(mesh,S,pezzo){
  const y=.33,lastra=(x0,x1,z0,z1,h,m=26)=>rbox(mesh,[(x0+x1)/2,y-h/2+.001,(z0+z1)/2],[(x1-x0)/2,h/2+.001,(z1-z0)/2],m,{e:.06,seg:[16,6]})
  lastra(-.78,.78,-1.16,1.16,.012);for(let k=0;k<8;k++)rbox(mesh,[0,y-.0135,mix(-1.05,1.05,k/7)],[.73,.0026,.013],26,{e:.5,seg:[10,6]})
  pezzo('under',()=>telo(mesh,26,24,(u,v)=>{const x=mix(-.60,.60,u),z=mix(S.naso+.10,-1.13,v),b=pow(max(0,cos(PI*(((u*6)%1)-.5))),4)*smoothstep(.10,.18,v)*smoothstep(.95,.86,v);return [x,S.D.yb(z)-.012+.004*b+.014*pow(abs(2*u-1),9),z]},50,{verso:[0,-1,0]}))
  lastra(-.55,.55,1.20,2.40,.006)
  for(const s of [-1,1])for(const za of S.axles)for(const d of [-.15,.14])tube(mesh,[s*.42,y+.03,za+d*1.5],[s*.74,y+.075,za+d*.35],.021,.017,30,8)
}
export const provaShale=(lite)=>piega(shaleSpec().D,{lite})
