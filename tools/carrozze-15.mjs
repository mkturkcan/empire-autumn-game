// The State Trooper: a full-size American saloon with rear drive, built with the sheet and the knife of tools/lamiera.mjs, the parts of tools/carrozze-6.mjs
// and the small things of tools/minuti.mjs.
//   trooper   Ironwood Sentinel in the blue and gold of the State Police: light bar with its modules, push bar with rubber strips, spot lamp, aerials, steel wheels
// Make and badge are invented. Car frame: x right, y up, -z ahead, metres.
// What the class measures (published figures, metres): 5.04 to 5.10 long, 1.90 wide, 1.48 high, wheelbase 3.05, half track .805, tyres 245/55R18 (18 in steel wheels, five nuts on 115 mm).
import {Mesh,rbox,tube,sweep as sweep0} from './coach.mjs'
import {tasca,fuga,poligono,rmax,ombre,sfoltisci,sonde,norm,smoothstep,mix} from './lamiera.mjs'
import {liscia,telo,tondino,listello,tratto,alza,targa,disco,sensori,taglia,tergi,forme,tornio,gomma,razze,scritta,calice,tondi,calata,doppio} from './carrozze-2.mjs'
import {dolce,viso,soffice,lamiereQ,archiQ,vaniQ,vetroQ,sfuma,fugaQ,pezzo,stacca,ordina,dopo,conca,manigliaQ,lenteQ,scaricoQ,modulo,largoA,lama,nome,pinna,specchioQ,sotto,adesivo} from './carrozze-6.mjs'
import {blocco,tubo,lastra,piano,rett,giro,tornio as giro3,asta,grana} from './pressa.mjs'
import * as K from './minuti.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,round}=Math
// The closed back of a lamp: a dark box behind the skin h (point and normal, right side), square to it, two ears with their holes. prof: how deep the bowl reaches.
const scatola=(mesh,s,h,[a,b,c],prof=.072)=>{const l=hypot(h.n[0],h.n[2])||1,nx=h.n[0]/l,nz=h.n[2]/l,q=prof+c+.012,g=nz<0?-1:1,C=[h.p[0]-nx*q,h.p[1],h.p[2]-nz*q],rot=[0,Math.atan2(s*nx,nz),0];rbox(mesh,[s*C[0],C[1],C[2]],[a,b,c],3,{e:.45,ey:.45,seg:[14,8],rot});for(const k of [-1,1]){const u=k*a*.72;rbox(mesh,[s*(C[0]+nz*u*g+nx*c*.55),C[1]+b*1.05,C[2]-nx*u*g+nz*c*.55],[.015,.012,.0022],3,{e:.5,seg:[8,4],rot})}}
// Strips with their normals turned outwards, as in tools/carrozze-6.mjs: the left half of what due() of carrozze-2 lays on both sides had them inwards, and its contact shadow was measured from inside.
const sweep=(mesh,path,prof,m,o)=>{const a=mesh.count,i0=mesh.idx.length,nv=prof.length;sweep0(mesh,path,prof,m,o);let s=0
  for(let r=a;r+nv<=mesh.count;r+=nv)for(let q=0;q<3;q++){let c=0;for(let j=0;j<nv;j++)c+=mesh.pos[3*(r+j)+q]/nv;for(let j=0;j<nv;j++)s+=mesh.nor[3*(r+j)+q]*(mesh.pos[3*(r+j)+q]-c)}
  if(s<0){for(let i=3*a;i<mesh.nor.length;i++)mesh.nor[i]*=-1;for(let t=i0;t<mesh.idx.length;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}return a}
const due=(mesh,probe,pts,prof,m,o=0,altro={})=>{for(const s of altro.uno?[1]:[1,-1]){const path=pts.map(([x,y])=>alza(probe(s*x,y),o)).filter(Boolean);if(path.length>1)sweep(mesh,path,prof,m,altro)}}

export function truppaSpec(){
  const naso=-2.520,coda=2.520,R=.364,axles=[-1.560,1.490],Ra=.402,ya=.374,quadro=2.2
  const W=dolce([[naso,.886],[-2.2,.922],[-1.9,.937],[-1.56,.943],[-1.0,.930],[-.3,.922],[.5,.926],[1.1,.940],[1.49,.952],[2.0,.938],[2.3,.915],[coda,.890]])
  const S={naso,coda,axles,R,Ra,ya,quadro,track:.806,punta:{len:.60,n:2.7},fondo:{len:.50,n:3.1},passo:.027,fitto:.016}
  S.sotto=liscia([[naso,.225],[-2.35,.195],[-2.1,.178],[1.9,.178],[2.2,.220],[coda,.300]])
  S.cinta=dolce([[naso,.808],[-2.35,.848],[-2.1,.880],[-1.8,.905],[-1.56,.917],[-1.2,.930],[-.8,.940],[0,.954],[.6,.971],[1.1,.992],[1.5,1.012],[2.0,1.023],[2.3,1.018],[coda,1.004]])
  S.alto=dolce([[naso,.866],[-2.35,.912],[-2.1,.949],[-1.8,.978],[-1.56,.993],[-1.2,1.010],[-.9,1.020],[-.5,1.010],[0,1.0],[.8,1.012],[1.3,1.050],[1.7,1.080],[2.1,1.091],[2.35,1.084],[coda,1.066]])
  S.cresta=2.2;S.spalla={w:z=>mix(.074,.060,smoothstep(-1.2,-.6,z)),h:z=>mix(.080,.064,smoothstep(-1.2,-.6,z))}
  // A crease from the lamp through the handles to the tail, a second one low on the doors that climbs to the rear wheel.
  S.riga=z=>.776+.010*z+.030*smoothstep(.55,1.5,z);S.fascia=z=>.8135+.0035*max(0,z);S.manico=z=>.8760+.012*z;S.sasso=z=>.372+.070*smoothstep(-.9,1.05,z)
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.62,(y-ya-.26)*.95);b+=(k?.021:.014)*(1-smoothstep(.10,.48,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),y1=S.riga(z),y2=S.sasso(z),vv=smoothstep(-1.22,-.70,z)*smoothstep(2.42,2.15,z),porta=smoothstep(-1.10,-.74,z)*smoothstep(1.06,.70,z),viva=smoothstep(-2.25,-1.90,z)*smoothstep(2.42,2.15,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.10,.215,viva)*u+(.255-.215)*vv*u+.6*u*u}
    else{const t=min(1,max(0,(y-y2)/(y1-y2))),g=y1-y;x-=vv*.0085*(1-exp_(-g/.040))*exp_(-g/.26);x+=.0060*4*t*(1-t)-.005*(1-t)-mix(.045,0,viva)*(1-t)*.1
      if(y<y2){const d=y2-y,q=min(1,d/(y2-yb));x-=porta*.020*(1-exp_(-d/.035))*(1-.35*smoothstep(.10,.22,d))+.040*pow(q,2.4)}}
    return x+gonfio(z,y)}
  S.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:24,spalla:8,tetto:46}
  // The face leans forward above the bumper, the tail falls in from a sharp edge of the boot lid.
  S.F={zona:.62,arco:.0,f:viso([[.16,.110],[.21,.052],[.27,.019],[.35,.003],[.43,0],[.49,.004],[.53,.013],[.60,.014],[.70,.019],[.765,.030],[.802,.046],[.834,.074],[.862,.124],[.888,.20],[.920,.33],[.955,.50]])}
  S.B={zona:.50,arco:.0,f:viso([[.20,.16],[.28,.074],[.36,.028],[.44,.006],[.52,0],[.60,.003],[.655,.010],[.695,.026],[.76,.033],[.84,.036],[.92,.040],[.985,.045],[1.025,.056],[1.052,.080],[1.074,.126],[1.10,.21],[1.13,.34]])}
  // bonnet: a raised field over the engine between two folds
  S.gobba=(x,z)=>{const c=mix(.470,.360,smoothstep(-1.0,-2.3,z)),t=(x-c)/.052;return (.0135*(1-soffice(-.6,1.2,t))-.0026*Math.exp(-((t+1.2)**2)*1.2))*soffice(-2.42,-2.0,z)*soffice(-.66,-1.05,z)}
  S.tetto={n:[18,10,56,18],yE:dolce([[-.35,1.350],[-.1,1.388],[.2,1.409],[.6,1.411],[1.0,1.388],[1.3,1.346]]),
    colmo:dolce([[-.35,1.392],[-.1,1.436],[.2,1.462],[.6,1.464],[1.0,1.438],[1.3,1.394]]),
    base:{zf:-.955,bf:.225,r:.09,w:dolce([[-1,.730],[-.5,.776],[.2,.793],[.9,.784],[1.3,.756],[1.7,.704],[2.0,.66]]),zr:1.760,br:.100,rr:.13},
    tetto:{zf:-.165,bf:.110,r:.07,w:dolce([[-.3,.548],[0,.572],[.4,.580],[.8,.568],[1.1,.547],[1.4,.512]]),zr:1.050,br:.060,rr:.09},
    curva:[[.022,.030],[.020,.028],[.016,.024]],orlo:[.11,.040,.07],radice:(z,t)=>.004+.060*smoothstep(1.15,1.62,z)*(1-smoothstep(1.70,1.76,z)),righe:{vetro:18,orlo:8,tetto:12}}
  return S
}
const exp_=Math.exp

// Steel wheel, eighteen inches: a pressed dish in satin black with eight vents by the rim, a ring that stands proud, five bright nuts, a small domed cap.
function ruotaServizio(S,lite){
  const w=new Mesh(),rim=.2432,hw=.1175,n=8,xf=hw*.62,r1=rim-.0180
  const X=(r,q)=>xf-.022+.030*smoothstep(.066,.104,r)-.004*smoothstep(.104,.150,r)-.030*smoothstep(.150,r1+.004,r)+.0022*cos(n*q)*smoothstep(.12,.17,r)
  gomma(w,{R:S.R,rim,hw,lite,passi:68,profondo:.0078,taglio:.18,spalla:.88,inclina:.24})
  const buco=poligono(tondi([[.1455,-.0255],[.1960,-.0365],[.1960,.0365],[.1455,.0255]],.0150,4)),pos=(y,z)=>buco(hypot(y,z),Math.atan2(z,y)*hypot(y,z)*.92)
  const L=lite?2:4,foro={livelli:[{d:.0095,h:0,s:0},{d:.0070,h:.0012,s:.3},...tasca({r:.0034,prof:.014,n:lite?1:3}).livelli.slice(0,L).map(l=>({...l,h:l.h+.0012})),{d:-.0030,h:-.012}],bande:[{},{m:51},{m:51},...Array(L-1).fill({m:51}),{m:43,buio:.7},{m:-1}]}
  razze(w,{n,r0:.030,r1,X,m:51,lite,nr:20,nq:18,tagli:[{sd:p=>pos(p[1],p[2]),...foro}]})
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.026,r1+.0010],[xf-.050,rim-.012],[-hw*.40,rim-.022],[-hw*.84,rim-.013],[-hw*.90,rim-.004]],43,seg,{verso:dentro,buio:.6})
  tornio(w,[[xf-.0262,r1-.0006],[xf-.012,rim-.0165],[hw*.74,rim-.0150],[hw*.80,rim-.0120],[hw*.88,rim-.0060],[hw*.915,rim-.0002],[hw*.92,rim+.005],[hw*.90,rim+.0082],[hw*.86,rim+.0084]],51,lite?56:104,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=.172,xd=-.004
  tornio(w,[[xd-.028,rd],[xd-.018,rd],[xd-.018,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.010,rd-.012],[xd-.010,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.098],[xd-.001,.0965],[xd+.026,.0920],[xd+.030,.088],[xd+.030,0]],k=>k<5?17:34,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  // nuts, cap, valve, a balance weight
  for(let k=0;k<5;k++){const q=2*PI*(k+.5)/5,y=.0575*cos(q),z=.0575*sin(q),x0=X(.0575,q)
    telo(w,lite?6:12,5,(u,v)=>{const a=2*PI*u,i=round(v*5),rr=[.0150,.0142,.0104,.0102,.0070,0][i]*(i>1&&i<4&&!lite?1-.06*(1-abs(cos(3*a))):1);return [x0+[-.001,.0014,.0020,.0200,.0232,.0240][i],y+rr*cos(a),z+rr*sin(a)]},47,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
  tornio(w,[[X(.036,0)-.004,.0400],[X(.036,0)+.0004,.0395],[X(.036,0)+.0140,.0372],[X(.036,0)+.0215,.0322],[X(.036,0)+.0262,.0220],[X(.036,0)+.0280,.0100],[X(.036,0)+.0282,0]],47,lite?24:48)
  if(!lite){const q=.42,r=.2105;tube(w,[xf-.030,r*cos(q),r*sin(q)],[xf+.004,(r-.010)*cos(q),(r-.010)*sin(q)],.0040,40,{seg:12});tube(w,[xf+.004,(r-.010)*cos(q),(r-.010)*sin(q)],[xf+.014,(r-.013)*cos(q),(r-.013)*sin(q)],.0048,3,{seg:12})
    const a=3.6;blocco(w,[hw*.88,(rim-.010)*cos(a),(rim-.010)*sin(a)],[.0050,.0050,.021],.0025,30,{R:[[1,0,0],[0,cos(a),sin(a)],[0,-sin(a),cos(a)]],n:1})}
  return w
}

// ================================================================ the police car's own things
// Heads of the light bar and of the lamps on the push bar: a black frame, a row of diode cups, the coloured lens over them in ribs.
//   c middle of its face, R axes [along, up, out], w h half sizes, m lens (7 red, 12 blue, 10 white, 13 amber)
function testa(mesh,c,R,w,h,m,lite){
  const at=(a,b,d)=>[0,1,2].map(i=>c[i]+R[0][i]*a+R[1][i]*b+R[2][i]*d)
  blocco(mesh,at(0,0,-.012),[w,h,.012],.0035,51,{R,n:lite?1:2})
  if(lite){blocco(mesh,at(0,0,.0004),[w-.006,h-.005,.0016],.001,m,{R,n:1});return}
  // cups behind, the lens as a frame of colour round them: that way one sees both, unlit and lit
  K.fessura(mesh,at(0,0,.0004),R,w-.0065,h-.0055,46)
  const k=max(2,round((w-.006)/.0125));for(let i=0;i<=k;i++)blocco(mesh,at(mix(-w+.0065,w-.0065,i/k),0,.0022),[.0016,h-.0055,.0018],.0008,m,{R,n:1})
  for(const s of [-1,1])blocco(mesh,at(0,s*(h-.0066),.0022),[w-.005,.0018,.0018],.0008,m,{R,n:1})
}
// The bar on the roof: an aluminium tray on two feet, heads all round, clear covers over them, a smoked lid in two halves with its seam.
function barraLuci(mesh,Q,zc,lite){
  const y0=Q.sopra(0,zc).p[1]+.026,L=.610,D=.140,H=.030,yh=y0+.036
  for(const s of [-1,1]){const x=.470,h=Q.sopra(x,zc)?.p[1]??y0-.05;blocco(mesh,[s*x,(h+y0)/2+.002,zc],[.026,(y0-h)/2+.004,.105],.006,51,{n:1});blocco(mesh,[s*x,h+.0022,zc],[.036,.0028,.125],.002,40,{n:1})
    // the strap to the edge of the roof, its hook and screw
    const a=[];for(let k=0;k<=6;k++){const q=Q.sopra(mix(x,.566,k/6),zc);if(q)a.push({p:[s*q.p[0],q.p[1]+.0025,zc],n:[s*q.n[0],q.n[1],q.n[2]]})}if(a.length>2)sweep(mesh,a,[[-.001,-.016],[.0016,-.015],[.0016,.015],[-.001,.016]],51,{flip:s<0});K.bullone(mesh,[s*(x+.030),(Q.sopra(x+.030,zc)?.p[1]??h)+.004,zc],[0,1,0],.012,{mat:36,rond:false})}
  // tray
  const forma=giro([[-L,-D],[L,-D],[L,D],[-L,D]],{r:.080,max:lite?.4:.16}),giroL=(o,y)=>forma.map(q=>[q.p[0]+q.n[0]*o,y,zc+q.p[1]+q.n[1]*o]) // (one ring, moved along its normals: every storey has the same corners)
  const anello=(A,B,m,fuori)=>{const n=A.length,i0=mesh.count;for(let i=0;i<n;i++){const a=A[(i+n-1)%n],b=A[(i+1)%n],t=norm([b[0]-a[0],0,b[2]-a[2]]),up=norm([B[i][0]-A[i][0],B[i][1]-A[i][1],B[i][2]-A[i][2]]),nn=norm([t[1]*up[2]-t[2]*up[1],t[2]*up[0]-t[0]*up[2],t[0]*up[1]-t[1]*up[0]]),s=nn[0]*(A[i][0])+nn[2]*(A[i][2]-zc)+(fuori??0)*nn[1]<0?-1:1;for(const p of [A[i],B[i]])mesh.vert(p,nn.map(v=>v*s),m)}
    for(let i=0;i<n;i++){const a=i0+2*i,b=i0+2*((i+1)%n),P=k=>[0,1,2].map(c=>mesh.pos[3*k+c]),N=[0,1,2].map(c=>mesh.nor[3*a+c]),u=P(b).map((v,c)=>v-P(a)[c]),v=P(a+1).map((w,c)=>w-P(a)[c]),x=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=x[0]*N[0]+x[1]*N[1]+x[2]*N[2];d>0?mesh.idx.push(a,b,b+1,a,b+1,a+1):mesh.idx.push(a,b+1,b,a,a+1,b+1)}}
  const tappo=(A,y,m,su)=>{const c=mesh.vert([0,y,zc],[0,su,0],m),i0=mesh.count;for(const p of A)mesh.vert([p[0],y,p[2]],[0,su,0],m);const n=A.length;for(let i=0;i<n;i++){const a=i0+i,b=i0+(i+1)%n,z=(mesh.pos[3*a]-0)*(mesh.pos[3*b+2]-zc)-(mesh.pos[3*a+2]-zc)*(mesh.pos[3*b]);(z<0)===(su>0)?mesh.idx.push(c,a,b):mesh.idx.push(c,b,a)}}
  tappo(giroL(-.006,y0-.002),y0-.002,51,-1);anello(giroL(-.006,y0-.002),giroL(0,y0+.004),51,-9);anello(giroL(0,y0+.004),giroL(0,y0+.012),51);anello(giroL(0,y0+.012),giroL(-.003,y0+.0145),51,9);anello(giroL(-.003,y0+.0145),giroL(-.034,y0+.0145),51,99)
  // inside: a dark core, the heads stand round it
  anello(giroL(-.040,y0+.014),giroL(-.040,y0+.060),19)
  const X=[1,0,0],U=[0,1,0],Z=[0,0,1],hx=.0475,p=.1015
  for(let k=0;k<5;k++)for(const s of [-1,1]){const x=s*(.052+k*p),m=k===0?10:s<0?7:12;testa(mesh,[x,yh,zc-D+.018],[[-1,0,0],U,[0,0,-1]],hx,.0195,m,lite);testa(mesh,[x,yh,zc+D-.018],[X,U,Z],hx,.0195,k===0?13:s<0?7:12,lite)}
  for(const s of [-1,1]){const q=PI/4;for(const d of [-1,1])testa(mesh,[s*(L-.030),yh,zc+d*(D-.040)],[[d*s*.7071,0,-.7071*(1)*1*s*s],U,norm([s,0,d])].map((v,i)=>i===0?[d*norm([s,0,d])[2]*d,0,-norm([s,0,d])[0]]:v),.034,.0195,s<0?7:12,lite);testa(mesh,[s*(L-.0165),yh,zc],[[0,0,-s],U,[s,0,0]],.030,.0195,10,lite)}
  // lid: smoked, a step at its rim, slightly domed, a seam in the middle and two at the ends
  const yt=y0+.0585;anello(giroL(-.0015,yt),giroL(-.0005,yt+.0035),45);anello(giroL(-.0005,yt+.0035),giroL(-.006,yt+.0105),45,9);anello(giroL(-.006,yt+.0105),giroL(-.030,yt+.0150),45,99);anello(giroL(-.030,yt+.0150),giroL(-.075,yt+.0168),45,999);tappo(giroL(-.075,yt+.0168),yt+.0168,45,1);tappo(giroL(-.0015,yt),yt,51,-1)
  if(!lite)for(const x of [-.305,0,.305]){blocco(mesh,[x,yh+.004,zc-D+.0045],[.0030,.0225,.004],.0015,51,{n:1});blocco(mesh,[x,yh+.004,zc+D-.0045],[.0030,.0225,.004],.0015,51,{n:1});blocco(mesh,[x,yt+.0172,zc],[.0026,.0012,D-.055],.0008,51,{n:1})}
  // the cable into the roof
  if(!lite)K.tubazione(mesh,[[.10,y0+.006,zc+D-.02],[.10,y0-.004,zc+D+.03],[.10,y0-.020,zc+D+.055]],.0042,{R:.02,seg:8,capi:null})
}
// The push bar: two plates with rubber strips, tubes across them, two heads between, struts back to the frame.
function paraurti(mesh,z0,lite){
  const zp=z0-.105,U=[0,1,0]
  const tuboK=(pts,r,m=43,R=.06)=>tubo(mesh,pts,r,m,{seg:lite?10:20,R})
  // (the hoop is one closed tube, its seam lies in the right plate: with two loose feet that bent backwards the whole bar looked crooked)
  tuboK([[.176,.378,zp+.002],[-.262,.378,zp+.002,.080],[-.262,.812,zp+.022,.075],[.262,.812,zp+.022,.075],[.262,.378,zp+.002,.080],[.176,.378,zp+.002]],.0215)
  tuboK([[-.262,.640,zp+.013],[.262,.640,zp+.013]],.0165)
  for(const s of [-1,1]){
    // the plate, with holes that save weight, the rubber on its front edge in three pieces screwed on
    lastra(mesh,(z,y)=>[s*.176,y,z],giro([[zp-.036,.285],[zp+.030,.262],[zp+.098,.300],[zp+.098,.470],[zp+.040,.600],[zp+.040,.782],[zp-.022,.800],[zp-.036,.770]],{r:.016}),{fuori:[s,0,0],r:.0018,giu:.0035,k:1,m:43,dietro:43,holes:lite?[]:[giro([[zp+.018,.350],[zp+.066,.350],[zp+.066,.430],[zp+.018,.430]],{r:.018}),giro([[zp+.004,.520],[zp+.026,.500],[zp+.022,.590],[zp+.004,.590]],{r:.009})],maglia:.12})
    for(const [a,b] of [[.300,.452],[.464,.616],[.628,.776]]){blocco(mesh,[s*.176,(a+b)/2,zp-.043],[.0165,(b-a)/2,.0125],.0065,40);if(!lite)for(const y of [a+.022,b-.022])K.vite(mesh,[s*.176,y,zp-.0558],[0,0,-1],.0052,{mat:47,q:y*9})}
    // the arm that carries it: a flat bar through the lower mouth to the frame, two bolts
    blocco(mesh,[s*.1705,.345,zp+.170],[.0032,.044,.110],.0015,43,{n:1});if(!lite)for(const y of [.319,.371])K.bullone(mesh,[s*.1795,y,zp+.082],[s,0,0],.014,{mat:36,rond:true})
    giro3(mesh,[s*.262,.640,zp+.013],[s,0,0],[{p:[[.0235,-.02],[.0235,.004],[.0195,.008],[0,.009]],m:43}],{seg:lite?12:20})
    // the lead of the head above, in its ribbed sleeve, into the grille
    if(!lite)K.tubazione(mesh,[[s*.088,.7120,zp+.014],[s*.088,.7060,zp+.060],[s*.104,.6860,z0-.010],[s*.104,.6820,z0+.060]],.0046,{R:.020,seg:10,capi:null})
    // two heads on the upper tube, red left, blue right
    testa(mesh,[s*.088,.7135,zp-.0085],[[-1,0,0],U,[0,0,-1]],.062,.0195,s<0?7:12,lite);blocco(mesh,[s*.088,.690,zp+.012],[.040,.006,.022],.002,43,{n:1})
  }
  // the registration plate hangs here, in front of the two lower tubes, on a sheet with four screws
  blocco(mesh,[0,.518,zp-.0165],[.156,.080,.0016],.0012,43,{n:1});for(const s of [-1,1])for(const y of [.395,.640])blocco(mesh,[s*.112,y+(y<.5?.018:-.018),zp-.012],[.012,.030,.0032],.002,43,{n:1})
  targa(mesh,.518,zp-.030,-1)
}
// Spot lamp on the pillar: a round housing on its shaft, bright rim, bowl and bulb behind glass, the handle's tube into the pillar.
function faretto(mesh,Q,P,s,lite){
  const c=[s*.905,1.058,-.700],d=norm([s*.04,.02,-1]),sg=lite?20:40
  tubo(mesh,[[s*.800,1.030,-.640],[s*.868,1.046,-.668],[c[0]-s*.008,c[1]-.004,c[2]+.020]],.0105,47,{seg:lite?8:14,R:.03})
  giro3(mesh,c,d,[{p:[[0,-.0925],[.0085,-.0920],[.0105,-.0895],[.0105,-.0868]],m:47},{p:[[.0105,-.0870],[.022,-.086],[.044,-.074],[.060,-.052],[.0695,-.0235]],m:51},{p:[[.0695,-.0235],[.0672,-.0228],[.0672,-.0200],[.0706,-.0192]],m:3},{p:[[.0706,-.0192],[.0735,.006]],m:51},{p:[[.0735,.006],[.0760,.009],[.0765,.018],[.0745,.0235],[.0690,.0250],[.0655,.0215]],m:47}],{seg:sg})
  giro3(mesh,c,d,[{p:[[.0655,.0215],[.0600,.004],[.0460,-.018],[.0280,-.032],[.0150,-.036]],m:55},{p:[[.0150,-.036],[.0140,-.018],[.0100,-.008],[0,-.005]],m:10}],{seg:sg})
  if(!lite){for(const q of [.9,2.9,5.0])K.vite(mesh,[c[0]+.071*cos(q),c[1]+.071*sin(q),c[2]-.0245],d,.0032,{mat:47,q});giro3(mesh,[s*.808,1.032,-.644],norm([s,.2,-.4]),[{p:[[.022,-.004],[.022,.004],[.016,.008],[.0105,.010]],m:40}],{seg:20})}
}
const baffo=(mesh,su,x,z,l,lite,cade=.10)=>{const h=su(x,z);if(h)K.antenna(mesh,[h.p[0],h.p[1]-.001,h.p[2]],{l,n:[x*.04,1,.10],cade})}

export function trooper({lite=false}={}){
  grana.k=lite?.5:1;grana.fuga=19
  const S=truppaSpec(),{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3
  const davanti=p=>p[2]<-1.6,dietro=p=>p[2]>1.8,F=fugaQ(lite,{w:.0040}),T=o=>tasca({n:n3,...o}),[za,zp]=S.axles
  const P=sonde(tub) // (probes on the pressed sheet, before anything is cut out of it)
  {const u=p=>p[1]-S.fascia(p[2]),capo=p=>max(p[2]-2.128+.20*(p[1]-.82),-2.012-p[2]+.55*(p[1]-.8135)),dove=p=>p[0]>.5&&abs(u(p))<.06&&p[2]<2.16&&p[2]>-2.09
    lin(tub,{sd:p=>max(abs(u(p))-.0262,capo(p)),zona:dove,...taglia(62)});lin(tub,{sd:p=>max(abs(u(p))-.0222,capo(p)+.004),zona:dove,...taglia(63)});lin(tub,{sd:p=>max(abs(u(p))-.0192,capo(p)+.007),zona:dove,...taglia(64)})}
  archiQ(tub,S,fine,{r:.0060,dentro:.050,m:0})
  // ---- sill: a strip of black plastic under the doors, screwed on from below
  lin(tub,{sd:p=>p[1]-.232,zona:p=>p[0]>.4&&p[2]>za+S.Ra-.02&&p[2]<zp-S.Ra+.02&&p[1]<.40,asse:[1,0,0],livelli:[{d:0,h:0,s:0},{d:-.0012,h:-.003},{d:-.0035,h:.0045},{d:-.03,h:.0062,s:0}],bande:[{},{m:3,buio:.55},{m:26},{m:26},{m:26}]})
  // ---- nose: black grille with honeycomb, square lamps, a low wide mouth, pockets at the corners, a black chin
  const gr=tondi(doppio([[0,.512],[.440,.512],[.494,.545],[.528,.680],[.506,.722],[0,.736]]),.014),griglia=poligono(gr),bocca=poligono(tondi(doppio([[0,.262],[.470,.262],[.520,.280],[.562,.392],[.542,.414],[0,.414]]),.014))
  const angolo=poligono(tondi([[.640,.300],[.622,.392],[.655,.424],[.832,.430],[.852,.360],[.816,.290]],.016)),occhi=tondi([[.566,.602],[.590,.706],[.618,.729],[.93,.760],[.93,.648],[.858,.617],[.591,.587]],.012),faro=poligono(occhi)
  lin(tub,{sd:p=>griglia(p[0],p[1]),zona:davanti,asse:A,livelli:lite?[{d:.012,h:0,s:0},{d:.011,h:.0025},{d:.002,h:.0030,s:0},{d:0,h:0},{d:-.0005,h:-.045}]:[{d:.0165,h:0,s:0},{d:.0140,h:-.0012},{d:.0136,h:-.0045},{d:.0128,h:-.0045},{d:.0124,h:.0008},{d:.0105,h:.0034,s:-.35},{d:.0045,h:.0042,s:0},{d:.0014,h:.0026,s:1.1},{d:0,h:-.0012},{d:-.0006,h:-.050}],
    bande:lite?[{},{m:2},{m:2},{m:2},{m:2,buio:.5},{m:67,buio:.7}]:[{},{},{m:3,buio:.4},{m:3,buio:.3},{m:2,buio:.6},{m:2},{m:2},{m:2},{m:2},{m:2,buio:.45},{m:67,buio:.75}]})
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:p=>p[2]<-1.9&&p[1]<.46,asse:A,...T({r:.010,prof:.080,muro:3,m:68,buio:.4,sfondo:.6})})
  lin(tub,{sd:p=>angolo(p[0],p[1]),zona:p=>p[2]<-1.8&&p[1]<.48,asse:A,...T({r:.008,prof:.045,muro:3,m:26,buio:.5,sfondo:.6})})
  lin(tub,{sd:p=>rmax(.012,faro(p[0],p[1]),p[2]+2.055-.25*(p[1]-.68)),zona:p=>p[2]<-1.90&&p[1]>.50,...lite?T({r:.0035,prof:.050,muro:57,m:57,sfondo:.7}):lenteQ({prof:.064})})
  lin(tub,{sd:p=>p[1]-(.236+.030*smoothstep(.55,.92,p[0])),zona:p=>p[2]<za-S.Ra-.03&&p[1]<.36,asse:A,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.004,h:-.004}],bande:[{},{m:3,buio:.6},{m:26},{m:26}]})
  // ---- tail: two lamps, a bar of light between them, the plate in the lid, black valance with two pipes
  const fan=tondi([[.402,.868],[.402,.764],[.520,.744],[.95,.756],[.95,.892],[.560,.888]],.016),fanale=poligono(fan),barra=poligono(doppio([[0,.800],[.4035,.800],[.4035,.850],[0,.850]])),lampo=p=>rmax(.016,fanale(p[0],p[1]),2.172-.20*(p[1]-.82)-p[2])
  lin(tub,{sd:lampo,zona:p=>p[2]>2.05&&p[1]>.68,...lite?T({r:.0035,prof:.022,muro:57,m:57,sfondo:.8}):lenteQ({prof:.032})})
  lin(tub,{sd:p=>barra(p[0],p[1]),zona:p=>p[2]>2.2&&p[1]>.7&&p[0]<.4035,asse:B,...T({r:.0022,prof:.0060,muro:2,m:2,buio:.75,sfondo:.95})})
  const incavo=poligono(tondi(doppio([[0,.548],[.288,.548],[.316,.580],[.316,.706],[.290,.730],[0,.730]]),.022)),catad=poligono(tondi([[.640,.470],[.640,.448],[.828,.456],[.828,.478]],.006))
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:p=>p[2]>2.1&&p[0]<.4&&p[1]<.79,asse:B,...T({r:.012,prof:.030,muro:0,m:0,sfondo:.85,buio:.8})})
  lin(tub,{sd:p=>catad(p[0],p[1]),zona:p=>p[2]>1.95&&p[1]<.56,asse:B,...T({r:.002,prof:.003,muro:2,m:7,sfondo:1})})
  const valA=p=>p[1]-(.392-.085*smoothstep(.62,.94,p[0]));lin(tub,{sd:valA,zona:p=>p[2]>zp+S.Ra+.03&&p[1]<.52,asse:B,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.005},{d:-.006,h:-.007}],bande:[{},{m:3,buio:.6},{m:26},{m:26}]})
  const uscita=poligono(tondi([[.500,.262],[.676,.262],[.690,.352],[.486,.352]],.024));lin(tub,{sd:p=>uscita(p[0],p[1]),zona:p=>p[2]>2.0&&p[1]<.44,asse:B,...T({r:.008,prof:.090,muro:26,m:19,buio:.5})})
  // ---- doors, bonnet, boot lid, bumper seams
  const porte=poligono(tondi([[-.905,1.5],[-.893,.90],[-.884,.60],[-.866,.42],[-.832,.236],[.870,.234],[.905,.34],[.962,.52],[1.040,.68],[1.112,.80],[1.160,.92],[1.215,1.5]],.05))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>.6&&p[1]>.2335&&p[2]>-1.05&&p[2]<1.35,forza:p=>smoothstep(.234,.240,p[1]),...F})
  lin(tub,{sd:p=>p[2]-.115,zona:p=>p[0]>.6&&p[1]>.2335&&abs(p[2]-.115)<.1,forza:p=>smoothstep(.236,.244,p[1]),...F})
  const xs=liscia([[-2.5,.665],[-2.35,.690],[-2.1,.724],[-1.85,.748],[-1.55,.758],[-1.1,.756],[-.6,.750]]),cof=p=>rmax(.08,.7665-.010*smoothstep(.2,.7,p[0])-p[1],p[0]-xs(p[2])),pz=x=>-1.000+.235*(x/.73)**2
  lin(tub,{sd:cof,zona:p=>p[2]<pz(p[0])&&p[1]>.66,...F})
  calata(lin,tub,pz,.742,-.780,{m:26})
  // the lid: across below the window, along both sides, down the tail beside the plate
  const vaso=poligono(tondi(doppio([[0,.520],[.548,.520],[.612,.556],[.652,.700],[.662,.800],[.664,.900],[.664,1.5],[0,1.5]]),.045))
  lin(tub,{sd:p=>rmax(.05,vaso(p[0],p[1]),1.812-.095*(p[0]/.66)**2-p[2]),zona:p=>p[2]>1.60&&p[1]>.46,...F})
  const retta=(z1,y1,z2,y2)=>{const l=hypot(z2-z1,y2-y1);return p=>((p[1]-y1)*(z2-z1)-(p[2]-z1)*(y2-y1))/l}
  lin(tub,{sd:retta(-1.938,.516,-2.080,.634),zona:p=>p[0]>.6&&p[1]>.500&&p[1]<.642&&p[2]>-2.14&&p[2]<-1.90,...F})
  lin(tub,{sd:retta(1.862,.560,2.196,.770),zona:p=>p[0]>.6&&p[1]>.545&&p[1]<.772&&p[2]>1.82&&p[2]<2.23,...F})
  // ---- handles: a bowl in the door
  const zM=[-.045,.985],yM=S.manico
  if(!lite)for(const z of zM)lin(tub,{sd:conca(z-.002,yM(z)-.003,.100,.0285),zona:p=>p[0]>.6&&abs(p[2]-z)<.18,livelli:[{d:.0025,h:0,s:0},{d:-.0015,h:-.0016,s:.85},{d:-.0110,h:-.0110,s:.75},{d:-.0225,h:-.0165,s:.25}],bande:[{},{},{buio:.85},{buio:.7},{buio:.6}]})
  // ---- glass
  const zB=y=>.115+.085*(y-1.0),zC=y=>1.205-.700*(y-.95),punta=poligono(tondi([[-1.8,.9],[.96,.9],[1.075,1.016],[1.078,1.040],[.935,1.235],[.818,1.350],[.70,1.62],[-1.8,1.62]],.030))
  const nera=(p,a)=>rmax(.02,punta(p[2],p[1]),.030-a[0],.026-a[2],.0025-a[3]),v1=(p,a)=>rmax(.022,.054-a[0],.052-a[2],p[2]-zB(p[1])+.040,.014-a[3]),v2=(p,a)=>rmax(.022,zB(p[1])+.040-p[2],.052-a[2],punta(p[2],p[1])+.026,.014-a[3])
  const par=(p,a)=>rmax(.05,a[0]+.034,.036-a[2],.012-a[3]),lun=(p,a)=>rmax(.06,.060-a[1],.052-a[2],.020-a[3]),lato=(p,a)=>p[0]>.3&&a[1]<.02
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<.05&&p[2]<1.25,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:51},{m:51}]})
  lin(cap,{sd:v1,zona:(p,a)=>lato(p,a)&&p[2]<.4,...vetroQ({lite,telaio:51})});lin(cap,{sd:v2,zona:(p,a)=>lato(p,a)&&p[2]>-.1&&p[2]<1.2,...vetroQ({lite,telaio:51})})
  lin(cap,{sd:par,zona:(p,a)=>p[2]<.1,...vetroQ({lite,frit:lite?0:.036})});sfuma(cap,par,.0065,.036)
  lin(cap,{sd:lun,zona:(p,a)=>p[2]>.9&&a[1]>-.1,...vetroQ({lite,frit:lite?0:.034})});sfuma(cap,lun,.0065,.034)
  lin(cap,{sd:(p,a)=>rmax(.03,.012-a[0],.010-a[2],(p[2]-zC(p[1]))*.819),zona:(p,a)=>p[0]>.3&&p[2]<1.3&&a[1]<-.06,...F});lin(cap,{sd:p=>(p[2]-zB(p[1]))*.996,zona:(p,a)=>p[0]>.3&&abs(p[2]-zB(p[1]))<.1&&a[2]>.008,forza:p=>1,...F})
  // ditch of the roof
  const xd=z=>S.tetto.tetto.w(z)-.050
  lin(cap,{sd:p=>p[0]-xd(p[2]),zona:(p,a)=>p[1]>1.30&&p[2]>-.12&&p[2]<1.04&&a[2]<-.004&&abs(p[0]-xd(p[2]))<.07,forza:p=>smoothstep(-.11,-.03,p[2])*smoothstep(1.02,.94,p[2]),livelli:[{d:.0085,h:0,s:0},{d:.0055,h:-.0014},{d:.0048,h:-.0065},{d:-.0048,h:-.0065},{d:-.0055,h:-.0014},{d:-.0085,h:0,s:0}],bande:[{},{},{m:3,buio:.6},{m:40,buio:.55},{m:3,buio:.6},{},{}]})
  // camera and rain sensor behind the windscreen
  {const cam=poligono(tondi(doppio([[0,-.350],[.058,-.350],[.112,-.120],[0,-.120]]),.018));lin(cap,{sd:(p,a)=>max(cam(p[0],p[2]),.0475-a[2]),zona:p=>p[1]>1.15&&p[2]<-.05&&p[0]<.2,...taglia(2)})}
  // the fuel flap is on the left only
  tub.raddoppia();const carico=poligono(tondi([[1.560,.942],[1.560,.812],[1.692,.812],[1.692,.942]],.032))
  lin(tub,{sd:p=>carico(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.44&&p[2]<1.80&&p[1]>.74,...F})
  const da=mesh.idx.length;tub.in(mesh,{specchio:false});const lam=[da,mesh.idx.length];cap.in(mesh);const L=!lite,Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f()
  if(L){
    stacca(mesh,lam,'lampF',[57],c=>c[2]<-1.8&&c[1]>.56,{lati:1,guscio:1});stacca(mesh,lam,'lampR',[57],c=>c[2]>2.0&&c[1]>.70,{lati:1,guscio:1,dir:1})
    stacca(mesh,lam,'grille',[2,67],c=>c[2]<-1.9&&c[1]>.490&&c[1]<.760&&abs(c[0])<.560,{dietro:m=>m===67?68:3,fondo:.012})
    for(const s of [-1,1]){pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.735,.675),[.115,.045,.045]),1);pezzo(mesh,'lampR',()=>scatola(mesh,s,P.dietro(.710,.820),[.115,.050,.036],.052),1)}
    // (its front edge draws in and rises behind the chin: square, its corners stood out below the bumper as two pale triangles)
    pezzo(mesh,'under',()=>telo(mesh,26,20,(u,v)=>{const z=mix(-2.35,-1.50,v),e=1-smoothstep(0,.30,v),x0=.60-.20*e*e,x=mix(-x0,x0,u);return [x,S.sotto(z)-.006+.034*e*e+.0025*cos(x*2*PI/.155)*smoothstep(0,.12,v)*smoothstep(1,.88,v),z]},26,{verso:[0,-1,0]}))
  }
  // ---- parts
  vaniQ(mesh,S,lite);sotto(mesh,S,lite,{x:.588,y:.300})
  Z('grille',()=>{for(const y of [.553,.610,.667])due(mesh,P.davanti,tratto([0,y],[largoA(griglia,y)-.0005,y],lite?7:34),lama(.032,.0070,lite),51,-.0085)})
  for(const y of [.311,.362])due(mesh,P.davanti,tratto([0,y],[largoA(bocca,y),y],lite?6:28),lama(.030,.0065,lite),51,-.018)
  // lamps: two square projectors, a frame of light round each half, amber at the outer end
  Z('lampF',()=>{
    for(const s of [-1,1])for(const [x,y,r] of [[.6460,.6650,.0250],[.7400,.6765,.0250]]){const h=P.davanti(s*x,y);if(h)modulo(mesh,[s*x,y,h.p[2]+.036],r,{lite,sx:1.32})}
    if(!lite)for(const s of [-1,1])for(let k=0;k<5;k++){const x=.806+k*.0140,h=P.davanti(s*x,.688);if(h)rbox(mesh,[s*x,.6925,h.p[2]+.040+.002*k],[.0011,.0235,.022],57,{e:.3,seg:[8,4]})}
    due(mesh,P.davanti,[...tratto([.6010,.7060],[.6320,.7180],4),...tratto([.6320,.7180],[.905,.7455],lite?6:16).slice(1)],[[-.014,-.0050],[-.001,-.0048],[.0022,-.0030],[.0030,0],[.0022,.0030],[-.001,.0048],[-.014,.0050]],10,-.0090)
    if(!lite)due(mesh,P.davanti,tratto([.6100,.6150],[.852,.6335],14),[[-.030,-.0010],[-.004,-.0016],[-.003,0],[-.004,.0016],[-.030,.0010]],57,-.0070)
    due(mesh,P.davanti,tratto([.867,.6580],[.912,.6690],5),lite?[[-.012,-.0110],[0,-.0100],[.0016,0],[0,.0100],[-.012,.0110]]:[[-.012,-.0112],[-.0009,-.0107],[0,-.0099],[0,.0099],[-.0009,.0107],[-.012,.0112]],13,-.0110)
    if(!lite)for(const s of [-1,1])K.prismi(mesh,(u,v)=>{const h=P.davanti(s*u,.6580+(u-.867)*.2444+v);return h&&alza(h,-.0103)},[.8685,.9105,-.0092,.0092],()=>-1,13,{tagli:true,passo:.0037,piega:.55}) // (pressed glass)
  },1)
  // the pockets at the corners: slats and a white head for the kerb side
  for(const y of [.328,.360,.392])due(mesh,P.davanti,tratto([.640,y],[.846,y],lite?4:10),lama(.026,.0045,lite),51,-.014)
  // tail: a racetrack of light in each lamp, brake bars, reversing lamp; the bar between is 18 mm high
  Z('lampR',()=>{
    const giroC=[...tratto([.420,.8020],[.420,.8490],lite?3:5),...tratto([.440,.8560],[.565,.8725],lite?4:9),...tratto([.590,.8755],[.880,.8790],lite?6:14),...tratto([.9020,.8660],[.9020,.7820],lite?4:8),...tratto([.880,.7690],[.540,.7600],lite?6:15),...tratto([.515,.7625],[.432,.7790],lite?3:6)]
    due(mesh,P.dietro,giroC,[[-.018,-.0076],[-.0004,-.0072],[.0008,-.0060],[.0012,0],[.0008,.0060],[-.0004,.0072],[-.018,.0076]],9,-.0075)
    const nr=lite?1:28;for(const s of [-1,1])telo(mesh,lite?8:nr*4,1,(u,v)=>{const y=mix(.7830,.8510,v),x=mix(.560,.8860,u),h=P.dietro(s*x,y),k=lite?0:.0011*(1-abs((u*nr%1)*2-1));return h?alza(h,-.0150+k).p:[s*x,y,2.4]},7,{verso:[0,0,1]})
    for(const y of [.8000,.8330])due(mesh,P.dietro,tratto([.566,y],[.880,y],lite?5:14),[[-.008,-.0076],[.0002,-.0072],[.0014,-.0056],[.0014,.0056],[.0002,.0072],[-.008,.0076]],8,-.0118)
    due(mesh,P.dietro,tratto([.446,.8165],[.545,.8165],lite?4:8),[[-.008,-.0150],[.0002,-.0145],[.0012,-.0125],[.0012,.0125],[.0002,.0145],[-.008,.0150]],10,-.0118)
    {const L=y=>.657+.010*(y-.75)/.13;due(mesh,P.dietro,tratto([L(.748),.748],[L(.890),.890],lite?4:12),lite?[[-.020,-.0062],[.0002,-.0062],[-.0030,0],[.0002,.0062],[-.020,.0062]]:[[-.026,-.0064],[-.0010,-.0064],[.0003,-.0056],[.0003,-.0032],[-.0010,-.0022],[-.0120,-.0020],[-.0120,.0020],[-.0010,.0022],[.0003,.0032],[.0003,.0056],[-.0010,.0064],[-.026,.0064]],2,.0002)}
  },1)
  due(mesh,P.dietro,tratto([0,.8250],[.4000,.8250],lite?8:16),[[-.006,-.0098],[.0002,-.0092],[.0016,-.0070],[.0020,0],[.0016,.0070],[.0002,.0092],[-.006,.0098]],9,-.0050)
  {const zr=P.dietro(0,.640);Z('plateR',()=>targa(mesh,.640,zr.p[2]-.016,1))}
  due(mesh,P.dietro,tratto([0,.7235],[.260,.7235],lite?8:16),[[-.022,-.0055],[.004,-.0055],[.0065,-.0030],[.0068,.002],[.0046,.0050],[-.022,.0055]],51,.0004)
  for(const s of [-1,1]){const zc=P.dietro(s*.588,.306)?.p[2]??2.45;Z('tip',()=>{scaricoQ(mesh,s*.588,.306,zc-.20,zc-.004,.0330,{lite,sx:1.65,n:3.0});if(L)tube(mesh,[s*.588,.304,zc-.17],[s*.510,.286,zc-.52],.0275,42,{seg:14})},1)}
  sensori(mesh,P.dietro,1,[[.300,.440],[.760,.500]],lite)
  const mir=Z('mirror',()=>specchioQ(mesh,(z,y)=>P.lato(z,y),{z:-.610,y:.992,su:.052,w:.110,h:.078,lite}),1)
  Z('wiperL',()=>tergi(mesh,Q.sopra,[.06,-.920],[-.575,-.752],51));Z('wiperR',()=>tergi(mesh,Q.sopra,[.565,-.768],[-.070,-.896],51))
  for(const z of zM)manigliaQ(mesh,(z,y)=>P.lato(z,y),z,yM(z)+.001,{lite})
  Z('spoiler',()=>{const nu=lite?16:44,x0=.655,bordo=x=>{const h=P.sopra(min(abs(x),x0-.004),2.42)??P.sopra(.6,2.42);return h.p[1]};telo(mesh,nu,8,(u,v)=>{const x=mix(-x0,x0,.5-.5*cos(PI*u)),e=smoothstep(1,.86,abs(x)/x0),[z,h]=[[2.330,-.0015],[2.36,.0045],[2.395,.0105],[2.425,.0165],[2.440,.0180],[2.4455,.0150],[2.4460,.0080],[2.4440,-.004],[2.4440,-.010]][round(v*8)],q=P.sopra(min(abs(x),x0-.002),min(z,2.44));return [x,(q?q.p[1]:bordo(x))+h*(.3+.7*e),z-.050*pow(abs(x)/x0,2.4)]},0,{verso:p=>[0,1,p[2]>2.40?.6:-.1]})})
  // high brake lamp behind the rear window
  {const a=[];for(let k=0;k<=10;k++){const h=Q.dietro(mix(-.17,.17,k/10),1.385)??Q.sopra(mix(-.17,.17,k/10),1.155);if(h)a.push(alza(h,.0002))}if(a.length>2)sweep(mesh,a,[[-.001,-.005],[.0008,-.004],[.0008,.004],[-.001,.005]],8)}
  // ---- on duty
  Z('bar',()=>barraLuci(mesh,Q,.105,lite))
  Z('pushbar',()=>paraurti(mesh,S.naso,lite))
  Z('spot',()=>faretto(mesh,Q,P,-1,lite))
  Z('aerial',()=>{baffo(mesh,P.sopra,.30,2.02,.86,lite,.16);baffo(mesh,P.sopra,-.30,2.02,.52,lite,.08);pinna(mesh,Q,.880,{lite,m:51});if(L)giro3(mesh,(()=>{const h=Q.sopra(-.22,.62);return [h.p[0],h.p[1]-.001,h.p[2]]})(),[0,1,.02],[{p:[[.036,0],[.0355,.006],[.031,.026],[.024,.034],[0,.037]],m:51}],{seg:30})})
  // ---- lettering: gold film with a dark edge, laid on the doors, the wings, the lid
  scritte(mesh,S,P,Q,lite)
  const wm=ruotaServizio(S,lite),parts=finito(mesh,wm,S,lite,P)
  if(L&&parts.bar)parts.beacons=parts.bar
  grana.fuga=0
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.464,lip:1.405,hatch:1.10,cowl:-.905,yCowl:1.010,start:-.05,end:.95}),luogo:[.975,.20,.98,-.46,1.40,.735],tergi:[[.06,1.02,-.920,-.575,1.09,-.752],[.565,1.08,-.768,-.070,1.03,-.896]]},rim:[.2432,.1175,8],calipers:true,pinze:15,row:{livery:0}}
}
// Shade, thinning, the normal of the clear cover over whatever lies in a lamp (finitoQ of tools/carrozze-6.mjs), but the film of the words keeps every corner: thinned, the O of TROOPER closed.
// Then the road: a film of dirt low on the flanks, more in the spray behind the wheels, chips and salt along the lower edge.
const sulPratico=new Set([0,3,18,26,34,42,43,50,51])
function finito(mesh,wm,S,lite,P){
  const giri=lite?{}:ordina(mesh)
  if(process.env.BOZZA){for(const g of [mesh,wm])for(let k=0;k<g.count;k++)g.occ[k]=round(235*(g.buio?.[k]??1));return giri}
  ombre(mesh,wm,{axles:S.axles,track:S.track,R:S.R});for(let k=0;k<mesh.count;k++)if(mesh.mat[k]===52)mesh.occ[k]=round(255*(mesh.buio[k]??1))
  const k={fissi:[7,8,9,10,11,12,13,62,63,64],...lite?{pos:.00040,nor:1.6,occ:20,lungo:.30,opaco:3}:{pos:.00020,nor:.50,occ:22,lungo:(x,y,z,m)=>m===0||m===18?S.cella??.058:.18,opaco:6}}
  sfoltisci(mesh,k);sfoltisci(wm,{...k,lungo:.2});const parti=dopo(mesh,giri),n=mesh.mat.length
  for(let i=0;i<n;i++){const m=mesh.mat[i];if(m<55||m>57)continue
    const x=mesh.pos[3*i],y=mesh.pos[3*i+1],z=mesh.pos[3*i+2],h=z<0?P.davanti(x,y):P.dietro(x,y),q=h?.n??[0,0,z<0?-1:1];let a=round(127*q[0]),b=round(127*q[1]);if(!a&&!b)b=1;mesh.mat[i]=m+256*a;mesh.occ[i]=mesh.occ[i]+256*b}
  for(let i=0;i<n;i++){const m=mesh.mat[i];if(m<0||m>255||!sulPratico.has(m))continue
    const x=mesh.pos[3*i],y=mesh.pos[3*i+1],z=mesh.pos[3*i+2];let f=smoothstep(S.ya+.36,S.ya-.16,y)*.35;for(const za of S.axles){const d=hypot(z-za,y-S.ya),r=(d-S.Ra)/.10;f+=.75*Math.exp(-r*r)*(z>za?1:.45)*smoothstep(S.ya+.42,S.ya-.05,y)}
    if(abs(x)<S.track-.16&&y<S.ya+.25)f+=.45;f=min(1,f);const u=m===18?smoothstep(S.sotto(z)+.075,S.sotto(z)+.012,y)*.55:m===43||m===42||m===34?.35:0
    mesh.mat[i]=m+256*round(127*u);mesh.occ[i]=mesh.occ[i]+256*round(f*(m===0?26:m===18?44:70))}
  return parti
}
// Words: gold film with a dark edge, bent to the doors; the badge of the State on the rear door; the number of the car on the wing, the boot lid and the roof.
function scritte(mesh,S,P,Q,lite){
  const o=lite?.0022:.0008,oro=(l=.075)=>lite?[[64,0,o]]:[[63,l,o],[64,0,o+.0003]],bianco=lite?[[62,0,o]]:[[62,0,o]]
  for(const s of [-1,1]){
    const su=(z,y)=>(u,v)=>{const q=P.lato(z-s*u,y+v);return q&&{p:[s*q.p[0],q.p[1],q.p[2]],n:[s*q.n[0],q.n[1],q.n[2]]}},w=(t,z,y,h,g,a)=>K.parola(mesh,su(z,y),t,h,g,lite?{...a,passo:.3}:a)
    w('STATE',-.385,.672,.122,oro(),{penna:.185,passoL:.20,largo:1.0});w('TROOPER',-.385,.517,.122,oro(),{penna:.185,passoL:.17,largo:.98})
    scudo(mesh,su(.555,.598),.118,lite);if(!lite){w('NEW YORK',.555,.742,.026,bianco,{penna:.18,passoL:.24});w('DIAL 911',.555,.452,.030,bianco,{penna:.18,passoL:.24})}
    w('3B27',-1.085,.700,.050,bianco,{penna:.18})
  }
  const dietro=(x0,y)=>(u,v)=>P.dietro(x0+u,y+v),sopra=(x0,z)=>(u,v)=>Q.sopra(x0+u,z-v)
  K.parola(mesh,dietro(0,.932),'STATE POLICE',.058,oro(.09),{penna:.18,passoL:.30});if(!lite){nome(mesh,'SENTINEL',.018,P.dietro,-.500,.700,47,{passo:.36,peso:.095,t:.0026});nome(mesh,'V8',.020,P.dietro,.480,.700,47,{passo:.30,peso:.095,t:.0026});K.parola(mesh,dietro(-.52,.932),'3B27',.034,bianco,{penna:.18})}
  // for the helicopter
  K.parola(mesh,sopra(0,.560),'3B27',.230,[[62,0,lite?.0025:.0009]],{penna:.17,passoL:.22,passo:.045})
  if(!lite){adesivo(mesh,Q.sopra,[-.560,-.700],.044,[[.004,62],[.0025,63],[.004,62],[.0025,63],[.004,62],[.0025,63],[.005,62],[.017,64],[.004,62]],-.0036);adesivo(mesh,Q.sopra,[-.505,-.730],.036,[[.004,62],[.020,12],[.003,62],[.0025,63],[.004,62]],-.0036)}
}
// The badge: a shield edged in gold, a white line, a blue field with a rising sun over two hills, r half its height. Layers a third of a millimetre apart.
function scudo(mesh,su,r,lite){
  const q=[[0,1.02],[.30,.90],[.62,.96],[.82,.86],[.80,.40],[.74,-.10],[.52,-.55],[.22,-.86],[0,-1.02]],D=[...q,...q.slice(1,-1).reverse().map(([x,y])=>[-x,y])],n0=D.length,E=[];for(let i=0;i<n0;i++){const a=D[i],b=D[(i+1)%n0],k=lite?1:3;for(let j=0;j<k;j++)E.push([mix(a[0],b[0],j/k),mix(a[1],b[1],j/k)])}
  const o=lite?.0022:.0008,n=E.length,da0=mesh.count,v=(x,y,m,d)=>{const h=su(x*r,y*r);return h&&mesh.vert([0,1,2].map(i=>h.p[i]+h.n[i]*d),h.n,m)},tri=(a,b,c)=>{if(a==null||b==null||c==null)return;const X=i=>[0,1,2].map(j=>mesh.pos[i*3+j]),A=X(a),B=X(b),C=X(c),u=B.map((w,i)=>w-A[i]),w=C.map((z,i)=>z-A[i]),k=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],N=[0,1,2].map(j=>mesh.nor[a*3+j]);k[0]*N[0]+k[1]*N[1]+k[2]*N[2]>0?mesh.idx.push(a,b,c):mesh.idx.push(a,c,b)}
  const anello=(a,b,m,d)=>{const R=[a,b].map(k=>E.map(([x,y])=>v(x*k,y*k,m,d)));for(let i=0;i<n;i++){const j=(i+1)%n;tri(R[0][i],R[0][j],R[1][j]);tri(R[0][i],R[1][j],R[1][i])}}
  anello(1,.90,64,o);anello(.90,.87,63,o);anello(.87,.83,62,o);anello(.83,.42,12,o);{const c=v(0,0,12,o),R=E.map(([x,y])=>v(x*.42,y*.42,12,o));for(let i=0;i<n;i++)tri(c,R[i],R[(i+1)%n])}
  if(lite)return
  const d=o+.0003;for(let k=0;k<9;k++){const g=PI*(k+.5)/9,e=.075,a=[[cos(g-e)*.23,sin(g-e)*.23-.05],[cos(g+e)*.23,sin(g+e)*.23-.05],[cos(g+e*.45)*.56,sin(g+e*.45)*.56-.05],[cos(g-e*.45)*.56,sin(g-e*.45)*.56-.05]].map(([x,y])=>v(x,y,64,d));tri(a[0],a[1],a[2]);tri(a[0],a[2],a[3])}
  {const c=v(0,-.05,64,d),R=Array.from({length:13},(_,k)=>v(cos(PI*k/12)*.18,sin(PI*k/12)*.18-.05,64,d));for(let k=0;k<12;k++)tri(c,R[k],R[k+1])}
  for(const [x0,x1,h] of [[-.60,.10,.16],[-.10,.60,.11]]){const N=10,R=Array.from({length:N+1},(_,k)=>{const t=k/N,x=mix(x0,x1,t);return [v(x,-.36,62,d),v(x,-.36+h*2*sin(PI*t)**.8*.6+.004,62,d)]});for(let k=0;k<N;k++){tri(R[k][0],R[k+1][0],R[k+1][1]);tri(R[k][0],R[k+1][1],R[k][1])}}
  for(const y of [-.46,-.56,-.66]){const l=.42*(1+y+.12);const a=[v(-l,y,62,d),v(l,y,62,d),v(l*.96,y-.045,62,d),v(-l*.96,y-.045,62,d)];tri(a[0],a[1],a[2]);tri(a[0],a[2],a[3])}
  ;(mesh.fermi??=[]).push([da0,mesh.count])
}
export const prova15=(S,d)=>lamiereQ(S,d<.8)
