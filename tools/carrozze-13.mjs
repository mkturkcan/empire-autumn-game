// The Volta E of 2027, vehicle 8 of the garage: a low electric saloon with four doors, the eldest of the house of Volta. Built like the Stallion GT of tools/carrozze-16.mjs with
// tools/lamiera.mjs (sheet, knife, probes) and the parts of tools/carrozze-5.mjs and tools/carrozze-6.mjs. Make, badge and lamps are invented.
// Car frame: x right, y up, -z ahead, metres. What the class measures (published figures, 2024 to 2026): length 4.96 to 4.99, width 1.96 to 1.98, height 1.38 to 1.41, wheelbase 2.90
// to 2.96, track 1.69 to 1.71 / 1.67 to 1.70, tyres 245/45 to 305/30 on 20 and 21 inch rims.
import {Mesh,rbox,tube,sweep as sweep0} from './coach.mjs'
import * as K from './minuti.mjs'
import {Foglio,tasca,fuga,poligono,rmax,sonde,add,sub,cross,norm,smoothstep,mix} from './lamiera.mjs'
import {liscia,breve,telo,tondino,listello,tratto,alza,targa,disco,labbro,sensori,taglia,tergi,forme,tornio,gomma,razze,dadi,scritta as scritta0,calice,tondi,morbido,calata,doppio,guide} from './carrozze-2.mjs'
import {dolce,viso,soffice,lamiereQ,archiQ,vaniQ,vetroQ,sfuma,fugaQ,pezzo,stacca,scatola,finitoQ,lenteQ,modulo,largoA,lama,nome,pinna} from './carrozze-6.mjs'
import {rotolo,specchietto,marchio,uno,stemma,flauti,pancia} from './carrozze-5.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,atan2,round,floor,ceil}=Math
// Strip on the sheet whose two ends dive into it (an open end shows its hollow inside).
const tuffo=(mesh,su,pts,prof,m,o,g=1,lungo=.0090,giu=.0085)=>{
  const s=[0];for(let i=1;i<pts.length;i++)s.push(s[i-1]+hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const L=s.at(-1),a=d=>{let i=1;while(i<s.length-1&&s[i]<d)i++;const u=(d-s[i-1])/(s[i]-s[i-1]||1);return [mix(pts[i-1][0],pts[i][0],u),mix(pts[i-1][1],pts[i][1],u)]}
  const d=[0,.2,.5,1].map(v=>v*lungo),D=[...d,...s.filter(v=>v>lungo*1.3&&v<L-lungo*1.3),...d.map(v=>L-v).reverse()],path=D.map(v=>{const e=min(1,min(v,L-v)/lungo),[x,y]=a(v);return alza(su(g*x,y),o-giu*(1-sqrt(max(0,1-(1-e)**2))))}).filter(Boolean)
  if(path.length>1)sweep(mesh,path,prof,m)}
// Strips and letters with their normals turned outwards, as at the top of tools/carrozze-6.mjs (the contact shadow is measured along them).
const gira=(mesh,a,i0)=>{for(let i=3*a;i<mesh.nor.length;i++)mesh.nor[i]*=-1;for(let t=i0;t<mesh.idx.length;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}
const sweep=(mesh,path,prof,m,o)=>{const a=mesh.count,i0=mesh.idx.length,nv=prof.length;sweep0(mesh,path,prof,m,o);let s=0
  for(let r=a;r+nv<=mesh.count;r+=nv)for(let q=0;q<3;q++){let c=0;for(let j=0;j<nv;j++)c+=mesh.pos[3*(r+j)+q]/nv;for(let j=0;j<nv;j++)s+=mesh.nor[3*(r+j)+q]*(mesh.pos[3*(r+j)+q]-c)}
  if(s<0)gira(mesh,a,i0);return a}
const due=(mesh,probe,pts,prof,m,o=0,altro={})=>{for(const s of altro.uno?[1]:[1,-1]){const path=pts.map(([x,y])=>alza(probe(s*x,y),o)).filter(Boolean);if(path.length>1)sweep(mesh,path,prof,m,altro)}}
// A strip of light whose height changes on its way: pts [q, y, half its height, how far its face is turned to the road (0..1)]; dir: -1 nose, 1 tail. (From tools/carrozze-16.mjs.)
function nastro(mesh,su,pts,w,m,o,g,dir=-1){
  const L=pts.map(([q,y,h,a=0])=>{const b=su(g*q,y);return b&&{...alza(b,o),h,a}}).filter(Boolean),n=L.length-1,prof=h=>[[-.010,-h],[w*.5,-h*.94],[w,-h*.40],[w,h*.40],[w*.5,h*.94],[-.010,h]],a0=mesh.count
  const T=L.map((p,i)=>norm(cross(p.n,norm(sub(L[min(n,i+1)].p,L[max(0,i-1)].p))))),i0=mesh.idx.length
  telo(mesh,n,5,(u,v)=>{const i=round(u*n),[k,h]=prof(L[i].h)[round(v*5)];return add(add(L[i].p,L[i].n,k),T[i],h)},m)
  let s=0;for(let i=a0;i<mesh.count;i++){const c=L[min(n,floor((i-a0)/6))];for(let q=0;q<3;q++)s+=mesh.nor[3*i+q]*c.n[q]}if(s<0)gira(mesh,a0,i0)
  for(let i=a0;i<mesh.count;i++){const p=[0,1,2].map(q=>mesh.pos[3*i+q]);let b=0,d=9;L.forEach((c,k)=>{const e=hypot(...sub(c.p,p));if(e<d){d=e;b=k}});const k=L[b].a;if(k){const v=norm(add([0,1,2].map(q=>mesh.nor[3*i+q]*(1-k)),[0,0,dir],k));for(let q=0;q<3;q++)mesh.nor[3*i+q]=v[q]}}
}
// Honeycomb that one looks into (tools/carrozze-16.mjs): walls of the cells `fondo` deep, square to the road.
function favo(mesh,sd,su,[x0,x1,y0,y1],passo,{o,m=51,t=.0021,fondo=.016,dir=-1}){
  const dx=passo,dy=passo*.866,Rr=passo/sqrt(3),prof=[[-fondo,-t*.75],[-.0010,-t],[.0006,-t*.45],[.0006,t*.45],[-.0010,t],[-fondo,t*.75]]
  const barra=(a,b)=>{const f=q=>sd(q[0],q[1])<.004;if(!f(a)&&!f(b))return;const p=[a,b].map(([x,y])=>su(x,y));if(!p[0]||!p[1])return;sweep(mesh,p.map(h=>({p:[h.p[0],h.p[1],h.p[2]+o*dir],n:[0,0,dir]})),prof,m)}
  for(let j=0,y=y0;y<=y1;y+=dy,j++)for(let x=x0+(j%2)*dx/2;x<=x1;x+=dx){const top=[x,y+Rr],tl=[x-dx/2,y+Rr/2],tr=[x+dx/2,y+Rr/2],bl=[x-dx/2,y-Rr/2];barra(top,tl);barra(top,tr);barra(tl,bl)}
}
// Two painted sheets that are one panel (the lid above and below the band of light) hang together by a triangle without area; src/scocca.js takes a panel by what hangs together.
function cuci(mesh,a,b){
  const pos=mesh.pos,vicino=q=>{let best=-1,d=9;for(let t=0;t<mesh.idx.length;t++){const i=mesh.idx[t];if((mesh.mat[i]&255)!==0||mesh.mat[i]<0)continue;const e=hypot(pos[3*i]-q[0],(pos[3*i+1]-q[1])*2,pos[3*i+2]-q[2]);if(e<d){d=e;best=i}}return best}
  const i=vicino(a),j=vicino(b),k=mesh.vert(pos.slice(3*j,3*j+3),mesh.nor.slice(3*j,3*j+3),mesh.mat[j]);mesh.occ[k]=mesh.occ[j];if(mesh.buio)mesh.buio[k]=mesh.buio[j];mesh.idx.push(i,j,k)
}
// Slivers of the raised letters whose normals stand across to their face after the thinning get points of their own with the normal of the face.
function raddrizza(w,m,min_=6e-6,cos_=.30){
  const {pos:P,nor:N}=w,at=i=>P.slice(3*i,3*i+3),lungo=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  // (what is less than a quarter of a millimetre high goes: when the tyre bends it turns over)
  {const I=[];for(let t=0;t<w.idx.length;t+=3){const v=[w.idx[t],w.idx[t+1],w.idx[t+2]];if((w.mat[v[0]]&255)===m){const [a,b,c]=v.map(at),l=hypot(...cross(sub(b,a),sub(c,a)));if(l/max(lungo(a,b),lungo(b,c),lungo(c,a))<.00025)continue}I.push(...v)}w.idx=I}
  const I=w.idx
  for(let t=0;t<I.length;t+=3){if((w.mat[I[t]]&255)!==m)continue
    const p=[0,1,2].map(j=>P.slice(3*I[t+j],3*I[t+j]+3)),c=cross(sub(p[1],p[0]),sub(p[2],p[0])),l=hypot(...c);if(l<min_)continue
    const n=[0,1,2].map(q=>N[3*I[t]+q]+N[3*I[t+1]+q]+N[3*I[t+2]+q]),s=(c[0]*n[0]+c[1]*n[1]+c[2]*n[2])/l/(hypot(...n)||1);if(s>=cos_)continue
    const g=c.map(v=>v/l*(s<0?-1:1));if(s<0){const k=I[t+1];I[t+1]=I[t+2];I[t+2]=k}
    for(let j=0;j<3;j++){const a=I[t+j],b=w.vert(P.slice(3*a,3*a+3),g,w.mat[a]);w.occ[b]=w.occ[a];if(w.buio)w.buio[b]=w.buio[a];I[t+j]=b}}
}
// A thin upright blade: outline in (z,y), th thick, edges rounded.
function pinnetta(mesh,x,pts,th,m,lite){
  const n=pts.length,cz=pts.reduce((a,p)=>a+p[0],0)/n,cy=pts.reduce((a,p)=>a+p[1],0)/n,rg=lite?[[0,1],[1,.6],[1,-.6],[0,-1]]:[[0,1],[.90,1],[.975,.72],[1,0],[.975,-.72],[.90,-1],[0,-1]]
  telo(mesh,n,rg.length-1,(u,v)=>{const p=pts[round(u*n)%n],[k,t]=rg[round(v*(rg.length-1))];return [x+t*th,cy+(p[1]-cy)*k,cz+(p[0]-cz)*k]},m,{chiusa:true,verso:p=>[(p[0]-x)*40,(p[1]-cy)*.6,(p[2]-cz)*.6]})
}

// ================================================================ the form
export function voltaSpec(){
  const naso=-2.40,coda=2.545,R=.356,axles=[-1.50,1.43],Ra=.386,ya=.362,quadro=2.06
  const W=dolce([[naso,.848],[-2.1,.910],[-1.80,.944],[-1.50,.957],[-1.10,.941],[-.70,.922],[-.2,.913],[.3,.915],[.75,.930],[1.10,.953],[1.43,.967],[1.80,.957],[2.15,.922],[coda,.860]],.10)
  const S={naso,coda,axles,R,Ra,ya,quadro,track:.835,punta:{len:.64,n:2.7},fondo:{len:.48,n:2.8},passo:.027,fitto:.0145}
  S.sotto=liscia([[naso,.160],[-2.2,.150],[-1.9,.146],[1.8,.146],[2.1,.172],[2.3,.205],[coda,.235]])
  S.cinta=dolce([[naso,.636],[-2.25,.686],[-2.05,.738],[-1.8,.790],[-1.5,.830],[-1.15,.862],[-.8,.884],[-.4,.898],[.1,.908],[.6,.916],[1.0,.930],[1.4,.944],[1.8,.950],[2.2,.948],[coda,.940]],.10)
  S.alto=dolce([[naso,.648],[-2.25,.706],[-2.05,.758],[-1.8,.806],[-1.5,.852],[-1.15,.892],[-1.0,.909],[-.6,.925],[0,.935],[.8,.945],[1.3,.955],[1.9,.970],[2.2,.976],[coda,.976]],.10)
  S.cresta=2.4
  const anca=z=>soffice(.60,1.32,z)*soffice(2.50,2.08,z)
  S.spalla={w:z=>mix(mix(.074,.046,soffice(-1.25,-.55,z)),.128,anca(z)),h:z=>mix(mix(.070,.044,soffice(-1.25,-.55,z)),.058,anca(z))}
  // One crease from the tip of the front lamp through the handles into the band of light behind
  S.riga=dolce([[naso,.640],[-2.1,.690],[-1.8,.728],[-1.5,.752],[-1.0,.776],[0,.802],[1.0,.828],[1.5,.845],[2.0,.868],[coda,.880]],.10)
  S.sasso=dolce([[naso,.430],[-1.9,.400],[-1.2,.330],[-.6,.318],[.2,.345],[.9,.410],[1.4,.480],[2.0,.560],[coda,.600]],.13)
  S.X=(z,y)=>{
    const yb=S.sotto(z),y1=S.riga(z),y2=S.sasso(z),h=anca(z),viva=soffice(-2.02,-1.62,z)*soffice(2.10,1.70,z),porta=soffice(-1.30,-.30,z)*soffice(1.30,.45,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.10,mix(.330,.44,h),viva)*u+mix(.6,1.4,h)*u*u}
    else{
      const g=y1-y,t=g/(y1-yb)
      x-=viva*.0085*(1-exp(-g/.036)) // the shade under the crease
      x-=mix(.046,.030,porta)*pow(t,2.2) // one even crown down to the sill
      if(y<y2){const d=y2-y;x-=porta*.019*(1-exp(-d/.036))} // the light on the lower door
      x-=soffice(1.80,2.38,z)*.056*pow(soffice(.02,.62,g),1.2) // the corners of the tail draw in towards the road
    }
    for(const za of axles){const rho=hypot((z-za)*.92,y-ya);x+=.0110*(1-soffice(Ra+.002,Ra+.230,rho))*(y>ya-.1?1:soffice(.10,.22,y))}
    return x}
  S.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:38,spalla:10,tetto:54,quote:[.30,.46,.24]}
  S.F={zona:.60,arco:.035,f:viso([[.13,.036],[.17,.014],[.21,.006],[.28,.010],[.36,.014],[.44,.008],[.50,.004],[.56,.008],[.605,.017],[.645,.030],[.680,.054],[.71,.094],[.74,.150],[.78,.240],[.82,.35],[.87,.52]])}
  // The edge of the tail stands out over the band of light like a brow
  S.B={zona:.46,arco:.022,f:viso([[.20,.170],[.27,.105],[.34,.050],[.42,.014],[.50,.000],[.58,.004],[.66,.016],[.74,.034],[.80,.046],[.845,.052],[.895,.048],[.920,.027],[.940,.006],[.955,.000],[.970,.003],[.985,.018]])}
  // the wings higher than the bonnet between them, two fine lines from the badge to the posts
  S.gobba=(x,z)=>.0280*exp(-(((x-.745)/.082)**2))*soffice(-2.24,-1.62,z)*soffice(-.62,-1.22,z)+.0085*(1-soffice(-.9,1.0,(x-mix(.215,.500,soffice(-2.30,-.80,z)))/.034))*soffice(-2.34,-1.95,z)*soffice(-.62,-1.05,z)
    +.0150*pow(soffice(2.24,2.50,z),1.3)*(1-.5*soffice(.55,.85,x))
  S.tetto={n:[20,11,56,20],pTetto:2.4,yE:dolce([[-.1,1.287],[.05,1.306],[.25,1.325],[.5,1.331],[.8,1.316],[1.2,1.258]]),
    colmo:dolce([[-.10,1.334],[.05,1.356],[.2,1.373],[.42,1.386],[.65,1.383],[.9,1.363],[1.2,1.314]]),
    base:{zf:-1.04,bf:.26,r:.10,w:dolce([[-1,.732],[-.4,.772],[.3,.780],[.8,.764],[1.2,.722],[1.6,.652],[2.1,.552]]),zr:2.03,br:.10,rr:.12},
    tetto:{zf:-.06,bf:.13,r:.08,w:dolce([[-.1,.552],[.3,.570],[.8,.556],[1.2,.516]]),zr:1.10,br:.09,rr:.09},
    curva:[[.024,.032],[.020,.026],[.022,.046]],orlo:[.16,.034,.24],radice:(z,t)=>.004+.050*soffice(1.0,1.5,z)*(1-soffice(1.86,2.0,z)),righe:{vetro:20,orlo:9,tetto:13}}
  return S
}
export const guscio=(S,d=1)=>lamiereQ(S,d<.8)

// ================================================================ the car
export function volta13({lite=false}={}){
  const S=voltaSpec(),{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3,xr=guide(c),L=!lite
  const davanti=p=>p[2]<-1.7,dietro=p=>p[2]>1.8,F=fugaQ(lite,{w:.0040}),T=o=>tasca({n:n3,...o}),[za,zp]=S.axles,arco=p=>min(hypot(p[2]-za,p[1]-S.ya),hypot(p[2]-zp,p[1]-S.ya))-S.Ra
  const P=sonde(tub),RF=rotolo(P,-1,.640,-1.3),RP=rotolo(P,-1,.400,-1.8),RB=rotolo(P,1,.872,1.5),RL=rotolo(P,1,.450,1.7) // (probes on the pressed sheet; the corners of nose and tail rolled out flat at the height of the lamps and of the slots below them)
  // ---- sill: black, set back 13 mm, from wheel to wheel
  lin(tub,{sd:p=>p[1]-.2380,zona:p=>p[0]>.5&&p[2]>za&&p[2]<zp&&p[1]<.36,asse:[1,0,0],livelli:lite?[{d:0,h:0,s:0},{d:-.0015,h:-.013}]:[{d:.0045,h:0,s:0},{d:.0016,h:-.0010,s:.75},{d:.0004,h:-.0030},{d:0,h:-.0135},{d:-.0060,h:-.0135,s:0},{d:-.060,h:-.0060,s:0}],bande:lite?[{},{m:3,buio:.6},{m:26}]:[{},{},{},{m:3,buio:.45},{m:26,buio:.6},{m:26},{m:26}]})
  archiQ(tub,S,fine,{r:.0050,dentro:.050,m:0})
  lin(tub,{sd:p=>p[1]-.2385,zona:p=>p[0]>.6&&p[1]<.30&&p[2]>za&&p[2]<zp,...taglia(26)})
  // (A crash takes a panel along its real gap only if its paint hangs together with nothing else: so no paint under the floor, and none below the glass from door to door.)
  lin(tub,{sd:p=>p[1]-S.sotto(p[2])-.0120,zona:p=>p[1]<.29,...taglia(26)})
  {const piede=liscia([[-.90,.500],[-.85,.590],[-.80,.655],[-.75,.697],[-.70,.718],[-.4,.727],[.3,.735],[.8,.719],[1.2,.677],[1.6,.607],[1.9,.545]],.05);lin(tub,{sd:p=>rmax(.01,p[0]-piede(p[2]),-.800-p[2],p[2]-1.880),zona:p=>p[1]>.78&&p[2]>-.86&&p[2]<1.95&&p[0]<.80,...taglia(3)})}
  // ---- nose: one clear cover from wing to wing in a black frame; a wide low mouth; an upright slot at each corner that leads the air past the wheel
  const giu=liscia([[-.1,.598],[0,.598],[.30,.598],[.42,.594],[.52,.582],[.62,.572],[.75,.566],[.88,.571],[.98,.586],[1.08,.618],[1.15,.660],[1.20,.706]],.05),sup=liscia([[-.1,.634],[0,.634],[.30,.6352],[.45,.642],[.60,.653],[.75,.6645],[.90,.678],[1.00,.688],[1.10,.7005],[1.20,.7155]],.05)
  const fila=(f,a,b,n)=>Array.from({length:n+1},(_,k)=>{const q=mix(a,b,k/n);return [q,f(q)]}),visiera=poligono(tondi([[-.1,giu(0)],...fila(giu,0,1.190,40),...fila(sup,1.198,0,40),[-.1,sup(0)]],.004)),cornice_=p=>visiera(RF.s(p),p[1])-.0065
  const bocca=poligono(tondi(doppio([[0,.349],[.400,.3465],[.545,.335],[.602,.300],[.648,.226],[.634,.203],[.300,.1985],[0,.1980]]),.012)),presa_=poligono(tondi([[.795,.236],[.874,.236],[.892,.262],[.892,.478],[.868,.500],[.812,.462],[.795,.430]],.012))
  lin(tub,{sd:cornice_,zona:p=>p[2]<-1.6&&p[1]>.50&&p[1]<.80,...lite?taglia(2):{livelli:[{d:.0030,h:0,s:0},{d:.0010,h:-.0008},{d:.0002,h:-.0030},{d:-.0008,h:-.0030},{d:-.0014,h:-.0006},{d:-.0030,h:0,s:0}],bande:[{},{},{m:3,buio:.5},{m:3,buio:.4},{m:3,buio:.5},{m:2},{m:2}]}})
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:p=>p[2]<-1.8&&p[1]<.44,asse:A,...T({r:.0085,prof:.095,muro:51,m:68,buio:.45,sfondo:.40})})
  lin(tub,{sd:p=>presa_(RP.s(p),p[1]),zona:p=>p[2]<-1.75&&p[1]<.60&&p[1]>.17&&p[0]>.5,asse:A,...T({r:.0070,prof:.070,muro:51,m:19,buio:.5,sfondo:.4})})
  lin(tub,{sd:p=>visiera(RF.s(p),p[1]),zona:p=>p[2]<-1.6&&p[1]>.52&&p[1]<.78,...lite?T({r:.0035,prof:.045,muro:57,m:57,sfondo:.7}):lenteQ({prof:.060,bordo:.0015})})
  // ---- tail: the same band in red under the brow of the lid, plate in the lid, upright slots at the corners, black underside
  const giuB=liscia([[-.1,.838],[0,.838],[.5,.8385],[.8,.841],[1.0,.8465],[1.12,.855],[1.20,.8650]],.05),supB=liscia([[-.1,.902],[0,.902],[.5,.9015],[.8,.8985],[1.0,.892],[1.12,.8835],[1.20,.8720]],.05),fanale=poligono(tondi([[-.1,giuB(0)],...fila(giuB,0,1.190,36),...fila(supB,1.196,0,36),[-.1,supB(0)]],.004))
  const incavo=poligono(tondi(doppio([[0,.548],[.226,.548],[.258,.578],[.258,.690],[.230,.716],[0,.716]]),.018)),sfogo=poligono(tondi([[.822,.300],[.858,.300],[.872,.330],[.872,.520],[.856,.548],[.838,.520],[.822,.470]],.010)),neroB=x=>.378-.012*soffice(.30,.56,x)-.072*soffice(.62,.86,x)
  lin(tub,{sd:p=>fanale(RB.s(p),p[1])-.0060,zona:p=>p[2]>1.7&&p[1]>.76&&p[1]<.98,...lite?taglia(2):{livelli:[{d:.0030,h:0,s:0},{d:.0010,h:-.0008},{d:.0002,h:-.0030},{d:-.0008,h:-.0030},{d:-.0014,h:-.0006},{d:-.0030,h:0,s:0}],bande:[{},{},{m:3,buio:.5},{m:3,buio:.4},{m:3,buio:.5},{m:2},{m:2}]}})
  lin(tub,{sd:p=>fanale(RB.s(p),p[1]),zona:p=>p[2]>1.7&&p[1]>.78&&p[1]<.96,...lite?T({r:.0035,prof:.030,muro:57,m:57,sfondo:.8}):lenteQ({prof:.048,bordo:.0015})})
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:p=>p[2]>1.95&&p[1]<.80,asse:B,...T({r:.010,prof:.026,muro:0,m:0,sfondo:.85,buio:.8})})
  lin(tub,{sd:p=>sfogo(RL.s(p),p[1]),zona:p=>p[2]>1.8&&p[1]<.65&&p[1]>.2&&p[0]>.5,...T({r:.0050,prof:.034,muro:51,m:2,buio:.5,sfondo:.6})})
  lin(tub,{sd:p=>p[1]-neroB(p[0]),zona:p=>p[2]>1.70&&p[1]<.52,asse:B,livelli:[{d:.0010,h:0,s:0},{d:0,h:-.0012},{d:-.0012,h:-.006},{d:-.006,h:-.010}],bande:[{},{},{m:3,buio:.6},{m:26},{m:26}]})
  const retro=poligono(tondi([[.4180,.3030],[.5420,.3000],[.5465,.3215],[.4225,.3260]],.0060))
  lin(tub,{sd:p=>retro(p[0],p[1]),zona:p=>p[2]>1.9&&p[0]>.38&&p[0]<.58&&p[1]>.27&&p[1]<.35,asse:B,...T({r:.0022,prof:.014,muro:57,m:57,buio:.75,sfondo:.85})})
  // ---- bonnet, doors, lid, bumper seams, handles, a gill behind the front wheel
  const cof=poligono(tondi(doppio([[0,-2.268],[.200,-2.264],[.380,-2.244],[.520,-2.200],[.610,-2.120],[.648,-2.000],[.656,-1.800],[.662,-1.500],[.668,-1.200],[.676,-.950],[.690,-.60],[0,-.60]]),.10,10)),pz=x=>-1.080+.262*(x/.70)**2
  lin(tub,{sd:p=>rmax(.020,cof(p[0],p[2]),p[2]-pz(p[0])),zona:p=>p[2]<-.74&&p[1]>.655,...F})
  const porte=poligono(tondi([[-1.010,1.5],[-1.004,.90],[-.990,.62],[-.972,.40],[-.945,.268],[.880,.268],[.930,.330],[.985,.460],[1.050,.610],[1.130,.755],[1.200,.880],[1.260,1.5]],.05))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>.6&&p[1]>.252&&p[2]>-1.2&&p[2]<1.45&&arco(p)>.006&&!(p[2]<-.74&&p[1]>.655&&cof(p[0],p[2])<-.0010),...F})
  lin(tub,{sd:p=>p[2]-.115-.030*soffice(.30,.85,p[1]),zona:p=>p[0]>.6&&p[1]>.250&&abs(p[2]-.13)<.1&&porte(p[2],p[1])<-.0020,...F})
  calata(lin,tub,pz,.735,-.790,{m:26})
  // two short joints of the front wing: from the corner of the bonnet to the frame of the lamp, and below the corner of the door
  lin(tub,{sd:p=>((p[0]-.625)+(p[2]+2.095))*.7071,zona:p=>p[2]<-2.02&&p[2]>-2.31&&p[0]>.58&&p[0]<.82&&p[1]>.62&&cof(p[0],p[2])>.0030&&cornice_(p)>.0016,...F})
  lin(tub,{sd:p=>p[2]+.900,zona:p=>p[0]>.6&&p[1]>.2392&&p[1]<.2672&&abs(p[2]+.900)<.04,...F})
  const xh=.655,baule=poligono(tondi(doppio([[0,.520],[.560,.520],[.618,.552],[.640,.640],[.655,.780],[.660,1.02],[.664,1.5],[0,1.5]]),.030)),inFan=p=>fanale(RB.s(p),p[1])
  lin(tub,{sd:p=>rmax(.05,baule(p[0],p[1]),2.092-.10*(p[0]/.6)**2-p[2]),zona:p=>p[2]>1.86&&p[1]>.50&&inFan(p)>.0076,...F})
  lin(tub,{sd:p=>(p[1]-.700-(p[2]-1.800)*.62)*.850,zona:p=>p[0]>.7&&p[1]>.60&&p[1]<.864&&p[2]>1.62&&p[2]<2.060&&inFan(p)>.0076,...F})
  lin(tub,{sd:p=>(p[1]-.612-(p[2]+1.93)*.20)*.980,zona:p=>p[0]>.7&&p[1]>.55&&p[1]<.70&&p[2]>-2.06&&p[2]<-1.70&&cornice_(p)>.0016,...F})
  const zM=[-.330,.800],yM=z=>S.riga(z)-.0370,kM=z=>(S.riga(z+.1)-S.riga(z-.1))/.2
  for(const z of zM){const y=yM(z),k=kM(z),q=p=>[p[2]-z,p[1]-y-k*(p[2]-z)],m=poligono(tondi([[-.112,.0150],[-.112,-.0150],[.112,-.0150],[.112,.0150]],.0145)),dito=poligono(tondi([[.030,.0100],[.030,-.0100],[.101,-.0100],[.101,.0100]],.0096)),zona=p=>p[0]>.6&&abs(p[2]-z)<.17&&abs(p[1]-y)<.09
    lin(tub,{sd:p=>m(...q(p)),zona,...lite?{livelli:[{d:.0018,h:0,s:0},{d:-.0018,h:0,s:0}],bande:[{},{m:3,buio:.5},{}]}:fugaQ(false,{w:.0026,r:.0015})})
    if(L)lin(tub,{sd:p=>dito(...q(p)),zona,...tasca({r:.0045,prof:.0050,n:3,muro:0,m:0,buio:.88,sfondo:.9,piega:.0035})})}
  const branchia=poligono(tondi([[-1.086,.655],[-1.050,.655],[-1.030,.420],[-1.062,.405]],.009))
  lin(tub,{sd:p=>branchia(p[2],p[1]),zona:p=>p[0]>.7&&p[2]>-1.14&&p[2]<-.99&&p[1]>.36&&p[1]<.70,...T({r:.0038,prof:.024,muro:51,m:19,buio:.6,sfondo:.5})})
  // ---- glass: one sweep from the cowl to the lid between two rails, black bands where the panes meet; black round the side windows
  const lungo=(p,a)=>rmax(.06,p[0]-(xr(p[2])-.040),.012-a[3]),nera=(p,a)=>rmax(.02,.014-a[0],.016-a[2],a[1]+.030,.003-a[3]),lato=[[-2,.088],[.150,3]].map(([z0,z1])=>(p,a)=>rmax(.03,.026-a[0],.028-a[2],a[1]+.046,.011-a[3],p[2]-z1,z0-p[2]))
  lin(cap,{sd:lungo,...vetroQ({lite,g:.0090,frit:lite?0:.036})});sfuma(cap,lungo,.0090,.036)
  lin(cap,{sd:(p,a)=>rmax(.004,a[3]-.0165,a[0]+.004),zona:(p,a)=>p[2]<-.5&&a[3]<.05&&a[0]<.05,livelli:[{d:.0004,h:0,s:0},{d:-.0004,h:0,s:0}],bande:[{},{m:26,buio:.8},{m:26,buio:.75}]})
  const giunti=[x=>-.020-.115*x*x,x=>1.030+.050*x*x],semi=[.044,.036],giunto=(k,p)=>abs(p[2]-giunti[k](p[0]))-semi[k]
  for(const [k,f] of giunti.entries()){lin(cap,{sd:p=>rmax(.012,giunto(k,p),p[0]-(xr(p[2])-.047)),zona:p=>p[1]>1.2,...taglia(2)})
    if(L)lin(cap,{sd:p=>p[2]-f(p[0]),zona:p=>p[1]>1.2&&p[0]<xr(p[2])-.047&&abs(p[2]-f(p[0]))<.08,...fuga({w:.0034,r:.0012,prof:.005,n:1})})}
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<.05,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:51},{m:51}]})
  for(const f of lato)lin(cap,{sd:f,zona:(p,a)=>p[0]>.3&&a[1]<.05,...vetroQ({lite,telaio:51,g:.0075})})
  {const cam=poligono(tondi(doppio([[0,-.320],[.058,-.320],[.116,-.085],[0,-.085]]),.02));lin(cap,{sd:p=>cam(p[0],p[2]),zona:p=>p[1]>1.05&&p[2]<.0&&p[0]<.2,...taglia(2)})
    if(L)for(const x of [-.030,.005,.034]){const h=Q.sopra(x,-.258);if(h)disco(mesh,Q.sopra,x,-.258,[[.0085,-.0032],[.0080,-.0029],[.0050,-.0030],[0,-.0029]],19,{seg:14})}}
  tub.raddoppia();const carica=poligono(tondi([[1.660,.898],[1.660,.806],[1.782,.806],[1.782,.898]],.018)),gancio=poligono(tondi([[.300,.468],[.300,.422],[.346,.422],[.346,.468]],.010))
  lin(tub,{sd:p=>carica(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.58&&p[2]<1.86&&p[1]>.74,...F})
  if(L)lin(tub,{sd:p=>gancio(p[0],p[1]),zona:p=>p[0]>.24&&p[0]<.41&&p[1]>.405&&p[1]<.485&&p[2]<-2.0,asse:A,...fugaQ(lite,{w:.0014})})
  const da=mesh.idx.length;tub.in(mesh,{specchio:false});const lam=[da,mesh.idx.length];cap.in(mesh);const Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f()
  const xb=.462 // (where the bar of the nose ends and the lamp begins)
  if(L){
    stacca(mesh,lam,'barF',[57],c=>c[2]<-1.6&&c[1]>.54&&abs(c[0])<xb,{guscio:1});stacca(mesh,lam,'lampF',[57],c=>c[2]<-1.6&&c[1]>.54&&abs(c[0])>=xb,{lati:1,guscio:1})
    stacca(mesh,lam,'barR',[57],c=>c[2]>1.6&&c[1]>.80&&abs(c[0])<xh,{guscio:1,dir:1});stacca(mesh,lam,'lampR',[57],c=>c[2]>1.6&&c[1]>.80&&abs(c[0])>=xh,{lati:1,guscio:1,dir:1})
    stacca(mesh,lam,'grille',[51,68],c=>c[2]<-1.6&&c[1]<.36&&abs(c[0])<.660,{dietro:m=>m===68?68:3,fondo:.012})
    for(const s of [-1,1])pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.700,.615),[.130,.036,.034]),1)
  }
  // ---- parts
  vaniQ(mesh,S,lite);if(L){const a=mesh.count;pancia(mesh,S,{xb:.70,zb:[-1.02,.96],pezzo:(n,f)=>pezzo(mesh,n,f)});for(let i=a;i<mesh.count;i++)if(mesh.mat[i]>0&&mesh.mat[i]<1)mesh.mat[i]=30} // (the links of the axles came in the colour of the paint)
  const filo=(w,h)=>[[-.010,-h],[w*.5,-h*.94],[w,-h*.40],[w,h*.40],[w*.5,h*.94],[-.010,h]]
  // the line of light: across the nose, then along the upper edge of the lamp to its tip
  const mezza=q=>mix(.0050,.0062,soffice(.30,.60,q))*mix(1,.58,soffice(.92,1.12,q)),yl=q=>mix((giu(q)+sup(q))/2,sup(q)-.0092-mezza(q),soffice(.30,.56,q))
  {const n=lite?14:40,r=[];for(let k=-n;k<=n;k++){const q=xb*k/n;r.push([q,yl(abs(q)),mezza(abs(q)),0])}Z('barF',()=>nastro(mesh,RF.su,r,.0044,10,-.0080,1))}
  for(const g of [1,-1])Z('lampF'+(g>0?'R':'L'),()=>{
    const nq=lite?12:34,r=[];for(let k=0;k<=nq;k++){const q=mix(xb,1.128,k/nq);r.push([q,yl(q),mezza(q),.65*soffice(.86,1.06,q)])}nastro(mesh,RF.su,r,.0044,10,-.0080,g)
    for(const [q,rr] of [[.570,.0176],[.668,.0192],[.766,.0196]]){const a=giu(q)+.0100,b=sup(q)-.0092-2*mezza(q)-.0040,y=(a+b)/2,h=RF.su(g*q,y);if(!h)continue
      const c=[h.p[0],y,h.p[2]+.019];modulo(mesh,c,rr,{lite,sx:1.14,n:4.2});calice(mesh,c,lite?[[rr*1.44,.0004],[rr*1.42,.0034],[rr*1.26,.0030]]:[[rr*1.455,-.0020],[rr*1.450,.0020],[rr*1.425,.0033],[rr*1.330,.0035],[rr*1.290,.0024],[rr*1.275,.0002]],50,{dir:-1,seg:lite?14:40,n:4.2,sx:1.14})}
    if(L){for(const q of [.4900,.6200,.7185])uno(mesh,RF.su,tratto([q,giu(q)+.0092],[q,yl(q)-mezza(q)-.0016],4),[[-.040,-.0011],[-.002,-.0013],[-.0008,0],[-.002,.0013],[-.040,.0011]],57,-.0100,g)
      // (behind the last unit: fins, step by step deeper, that end in the tip)
      for(let k=0;k<6;k++){const q=.862+.030*k;uno(mesh,RF.su,tratto([q,giu(q)+.0290],[q+.012,sup(q)-.0225],3),[[-.030,-.0010],[-.002,-.0014],[0,0],[-.002,.0014],[-.030,.0010]],50,-.0150-.0012*k,g)}}
    uno(mesh,RF.su,fila(q=>giu(q)+.0150,.872,1.085,lite?8:20),filo(.0036,.0043),13,-.0105,g)
  })
  // mouth: honeycomb deep inside, three shutters before it, a flat window for the radar; blades in the slots
  if(L)Z('grille',()=>favo(mesh,bocca,P.davanti,[-.66,.66,.186,.362],.0330,{o:-.034,t:.0024,fondo:.018}))
  Z('grille',()=>{for(const [k,y] of [.2360,.2720,.3080].entries())due(mesh,P.davanti,tratto([0,y],[largoA(bocca,y)-.004,y-.002],lite?7:30),lama(.030,.0072,lite),51,-.0100-.003*(2-k))})
  Z('grille',()=>rbox(mesh,[0,.273,P.davanti(0,.273).p[2]+.012],[.074,.044,.005],2,{e:.16,seg:lite?[10,4]:[28,8]}))
  for(let k=0;k<4;k++){const y=.283+k*.050;for(const g of [1,-1])uno(mesh,RP.su,tratto([.8135,y],[.888,y+.004],lite?3:8),lama(.030,.0046,lite),51,-.0160,g)}
  for(const g of [1,-1])uno(mesh,RP.su,tratto([.8110,.2440],[.8110,.4530],lite?5:14),[[-.016,-.0032],[.0004,-.0034],[.0020,-.0018],[.0020,.0018],[.0004,.0034],[-.016,.0032]],51,-.0070,g)
  labbro(mesh,P.davanti,{x0:.890,y:.156,su:.23,out:.034,th:.015,m:51,lite})
  tuffo(mesh,P.davanti,Array.from({length:(lite?16:60)+1},(_,k)=>{const x=-.600+1.2*k/(lite?16:60);return [x,.1815+.0042*abs(x)]}),[[-.010,-.0060],[.0050,-.0054],[.0066,-.0030],[.0066,.0030],[.0050,.0054],[-.010,.0060]],50,.0010)
  for(const s of [-1,1]){const h=P.davanti(s*.868,.20),z=h?h.p[2]:-2.05,xe=(P.lato(z+.075,.190)?.p[0]??.90)+.0030;pinnetta(mesh,s*xe,tondi([[z-.026,.150],[z+.160,.150],[z+.140,.186],[z+.030,.214],[z-.002,.210]],.012,lite?2:4),.0055,51,lite)}
  // band behind: a line of light under the brow, below it ribs for the brakes, white blocks for going back; a slit where the lid opens
  {const n=lite?18:46,k0=xh*1.000-.0042,riga=(s0,s1,f,h,m,o,nn,g)=>{const r=[];for(let k=0;k<=nn;k++){const q=mix(s0,s1,k/nn);r.push([q,f(abs(q)),h(abs(q)),.6*soffice(.86,1.08,abs(q))])}nastro(mesh,RB.su,r,.0042,m,o,g,1)}
    const s1=RB.s(P.dietro(k0,.872).p),s2=RB.s(P.dietro(xh+.0042,.872).p),su_=q=>supB(q)-.0094-hu(q),hu=q=>mix(.0068,.0036,soffice(.90,1.12,q)),gi=q=>giuB(q)+.0100+hg(q),hg=q=>mix(.0082,.0034,soffice(.90,1.12,q))
    Z('barR',()=>{riga(-s1,s1,su_,hu,9,-.0080,2*n,1);for(const g of [1,-1])flauti(mesh,RB.su,lite?.004:.0,s1,gi,.0080,8,g,{o:-.0125,n:lite?6:96,p:.0013,lite})})
    for(const g of [1,-1])Z('lampR'+(g>0?'R':'L'),()=>{riga(s2,1.120,su_,hu,9,-.0080,lite?8:24,g);flauti(mesh,RB.su,s2+.003,1.000,gi,.0079,8,g,{o:-.0125,n:46,p:.0013,lite});riga(1.001,1.116,gi,hg,8,-.0105,lite?4:12,g)})
    if(L)for(const g of [1,-1])for(const s of [s1+.0010,s2-.0010])uno(mesh,RB.su,tratto([s,giuB(s)+.0050],[s,supB(s)-.0050],6),[[-.044,-.0009],[-.0010,-.0010],[.0002,0],[-.0010,.0010],[-.044,.0009]],2,-.0006,g)}
  nome(mesh,'VOLTA',.036,P.dietro,0,.762,50,{passo:1.15,peso:.100,t:.0034});nome(mesh,'E',.032,P.dietro,.500,.600,50,{passo:.36,peso:.120,t:.0032})
  for(const g of [1,-1])uno(mesh,RL.su,tratto([.838,.336],[.846,.430],lite?3:8),[[-.004,-.0090],[.0012,-.0088],[.0034,-.0060],[.0040,0],[.0034,.0060],[.0012,.0088],[-.004,.0090]],7,-.0150,g)
  if(L)for(const g of [1,-1])for(let k=0;k<3;k++)uno(mesh,RL.su,tratto([.840,.452+.026*k],[.868,.454+.026*k],3),lama(.022,.0030,lite),51,-.0100,g)
  // diffuser: five fins, a strip of aluminium above them, the reversing lamps between the outer ones
  for(const x of [0,.17,.34])for(const s of x?[-1,1]:[1]){const h=P.dietro(s*x,.32),z=h?h.p[2]:2.44;pinnetta(mesh,s*x,tondi([[z-.170,.290],[z-.190,.226],[z-.022,.226],[z+.018,.252],[z+.010,.342],[z-.050,.346]],.012,lite?2:4),.0072,26,lite)}
  for(const g of [1,-1])tuffo(mesh,P.dietro,tratto([.4245,.3142],[.5405,.3110],lite?4:10),[[-.006,-.0082],[.0010,-.0080],[.0030,-.0056],[.0036,0],[.0030,.0056],[.0010,.0080],[-.006,.0082]],10,-.0062,g,.0050,.0050)
  tuffo(mesh,P.dietro,fila(x=>neroB(abs(x))-.0165,-.600,.600,lite?18:52),[[-.010,-.0060],[.0046,-.0054],[.0062,-.0030],[.0062,.0030],[.0046,.0054],[-.010,.0060]],50,.0010)
  // plates, lamps over the rear one, camera
  const zf=P.davanti(0,.440),zr=P.dietro(0,.636);Z('plateF',()=>targa(mesh,.440,zf.p[2]-.012,-1));Z('plateR',()=>targa(mesh,.628,zr.p[2]-.010,1))
  rbox(mesh,[0,.7075,zr.p[2]-.004],[.150,.0085,.022],26,{e:.12,seg:lite?[8,4]:[24,8]})
  if(L){for(const s of [-1,1])rbox(mesh,[s*.092,.6985,zr.p[2]-.001],[.0165,.0018,.0085],10,{e:.25,seg:[10,6]})
    calice(mesh,[0,.7075,zr.p[2]+.018],[[.0085,-.001],[.0085,.0008],[.0070,.0012],[.0058,.0002]],51,{dir:1,seg:20});calice(mesh,[0,.7075,zr.p[2]+.018],[[.0058,.0002],[.0034,.0018],[0,.0024]],56,{dir:1,seg:20})}
  stemma(mesh,P.sopra,-2.186,lite,1.2)
  // blade in the gill
  for(const g of [1,-1]){const n=lite?4:10,a=[];for(let k=0;k<=n;k++){const u=k/n,h=P.lato(mix(-1.0610,-1.0460,1-u),mix(.424,.636,u));if(h)a.push({p:[g*(h.p[0]-.0060),h.p[1],h.p[2]],n:[g*h.n[0],h.n[1],h.n[2]]})}sweep(mesh,a,[[-.016,-.0016],[.0010,-.0022],[.0020,0],[.0010,.0022],[-.016,.0016]],50)}
  const mir=Z('mirror',()=>specchietto(mesh,(z,y)=>P.lato(z,y),{c:[.982,.988,-.672],w:.100,h:.0580,d:.102,base:[[-.778,.874],[-.650,.868],[-.660,.906]],lite}),1)
  const vetro=(x,z)=>(Q.sopra(x,z)??Q.sopra(x,z+.03)??{p:[x,.92,z]}).p
  if(L){Z('wiperL',()=>K.tergi(mesh,vetro,{perno:[.105,-1.008],lama:[[.050,-.992],[-.590,-.780]],fuori:[0,1,-.3]}));Z('wiperR',()=>K.tergi(mesh,vetro,{perno:[.610,-.812],lama:[[.560,-.822],[-.050,-.962]],fuori:[0,1,-.3]}))
    for(const s of [-1,1]){const z=pz(.30)-.030,h=P.sopra(s*.30,z);if(h){rbox(mesh,[s*.30,h.p[1]+.004,z],[.017,.0065,.010],51,{e:.5,ey:.7,seg:[14,8]});for(const d of [-.006,.006])rbox(mesh,[s*.30+d,h.p[1]+.0070,z+.0095],[.0020,.0016,.0018],19,{e:.9,seg:[6,4]})}}
  }else{tergi(mesh,Q.sopra,[.08,-1.010],[-.58,-.795],51);tergi(mesh,Q.sopra,[.580,-.830],[-.040,-.975],51)}
  // the high brake lamp in the black band over the rear window
  {const a=[],n=lite?6:16;for(let k=0;k<=n;k++){const x=mix(-.170,.170,k/n),h=Q.sopra(x,1.088+.05*x*x);if(h)a.push(alza(h,.0002))}sweep(mesh,a,[[-.001,-.0046],[.0009,-.0040],[.0009,.0040],[-.001,.0046]],8)}
  Z('aerial',()=>pinna(mesh,Q,1.000,{lite,h:.034,l:.074,m:2}))
  sensori(mesh,P.davanti,-1,[[.37,.400],[.700,.425]],lite);sensori(mesh,P.dietro,1,[[.36,.455],[.720,.455]],lite)
  const wm=ruotaVolta(S,lite),parts=finitoQ(mesh,wm,S,lite,P);raddrizza(wm,6);if(L)cuci(mesh,[0,.914,2.53],[0,.826,2.53])
  // (the road film of finitoQ is that of a truck: a quarter stays on the black trim, half on the paint, as on the Stallion)
  if(!process.env.BOZZA)for(let i=0;i<mesh.mat.length;i++){const m=mesh.mat[i]&255,k=m===26||m===51?.25:m===0||m===50?.5:0;if(k&&mesh.mat[i]>=0){const o=mesh.occ[i];mesh.occ[i]=(o&255)+256*Math.round((o>>8)*k)}}
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.386,lip:1.33,hatch:2.0,cowl:-1.0,yCowl:.915,start:-.02,end:1.10})},rim:[.262,.125,5],calipers:true}
}
// Twenty-one inches: five broad blades that sweep back, one half of each turned bright, the other black and let in; behind the gaps five narrow black ones.
export function ruotaVolta(S,lite){
  const w=new Mesh(),rim=.2675,hw=.125,n=5,nq=PI/n,xf=hw*.84,r1=rim-.0200
  const X=(r,q)=>{const k=smoothstep(.04,rim-.012,r);return mix(xf-.030,xf+.001,pow(k,.8))-.0060*smoothstep(.09,.16,r)*min(1,abs(q)/(nq*.6))**2}
  gomma(w,{R:S.R,rim,hw,lite,passi:74,profondo:.0062,taglio:.11,spalla:.89,inclina:.32});marchio(w,S.R,rim,hw,'CONDOR E-MOTION  265/35R21',lite)
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=10,tra=(a,b,qa,qb,c=.0065)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=1;i<6;i++)L.push(giro(b,mix(qa(b),qb(b),i/6)));for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,c,3))}
  const gira_=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),sg=r=>.30*pow(max(0,(r-.06)/.19),1.35),mz=r=>mix(.330,.185,pow(max(0,(r-.086)/.160),.70))
  const finestra=tra(.096,r1,r=>mz(r)+sg(r),r=>2*nq-mz(r)+sg(r),.011),f2=gira_(finestra,2*nq),nera=tra(.110,r1-.006,r=>.0036/r+sg(r),r=>mz(r)+sg(r)-.0066/r,.005),filetto=tra(.124,r1-.011,r=>sg(r)-.0019/r,r=>sg(r)+.0019/r,.0016)
  const L=lite?2:4,foro={livelli:tasca({r:.0024,prof:.026,n:lite?1:3}).livelli.slice(0,L).concat([{d:-.0010,h:-.032}]),bande:[{},...Array(L-1).fill({m:54}),{m:54,buio:.6},{m:-1}]}
  razze(w,{n,r0:.026,r1:rim-.0125,X,m:53,lite,nr:15,nq:22,tagli:[{sd:p=>min(finestra(p[1],p[2]),f2(p[1],p[2])),...foro},{sd:p=>nera(p[1],p[2]),...tasca({r:.0014,prof:.0050,muro:54,m:54,buio:.85,sfondo:.95,n:lite?1:2})},...lite?[]:[{sd:p=>filetto(p[1],p[2]),livelli:[{d:0,h:0,s:0},{d:-.0010,h:-.0014,s:1.5},{d:-.0013,h:-.011}],bande:[{},{},{m:54,buio:.4},{m:54,buio:.3}]}],
    {sd:p=>hypot(p[1],p[2])-.0400,...tasca({r:.0014,prof:.0075,muro:54,m:54,buio:.7,sfondo:.8,n:lite?1:2})},...lite?[]:[{sd:p=>hypot(p[1]-.0600,p[2])-.0118,...tasca({r:.0012,prof:.020,muro:54,m:54,buio:.6,sfondo:.4,n:2})}]]})
  // the narrow blades in the gaps, 15 mm further in
  for(let k=0;k<n;k++){const nr=lite?5:16,q0=(2*k+1)*nq,rg=lite?[[-1,-.006],[-1,.001],[1,.001],[1,-.006]]:[[-1,-.012],[-1,-.001],[-.86,.0010],[0,.0014],[.86,.0010],[1,-.001],[1,-.012]];telo(w,nr,rg.length-1,(u,v)=>{const r=mix(.080,rim-.014,u),[a,h]=rg[round(v*(rg.length-1))],q=q0+sg(r)+a*mix(.0088,.0066,u)/r;return [xf-.030+.010*u+h,r*cos(q),r*sin(q)]},54,{verso:[1,0,0]})}
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.002,rim-.0140],[-hw*.40,rim-.031],[-hw*.84,rim-.014],[-hw*.90,rim-.004]],54,seg,{verso:dentro,buio:.6})
  tornio(w,[[xf-.0026,rim-.0170],[hw*.80,rim-.0135],[hw*.845,rim-.0112],[hw*.90,rim-.0062],[hw*.930,rim-.0005],[hw*.935,rim+.005],[hw*.918,rim+.0086],[hw*.875,rim+.0088]],k=>k<2?54:53,lite?56:110,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=.196,xd=-.004
  tornio(w,[[xd-.030,rd],[xd-.0185,rd],[xd-.0185,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.0115,rd-.012],[xd-.0115,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.1080],[xd+.0022,.1064],[xd+.0060,.1052],[xd+.030,.1040],[xd+.034,.100],[xd+.034,0]],k=>k<5?17:30,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  if(!lite){dadi(w,5,.0600,X(.0600,0)-.0205,{r:.0090,h:.0125,m:15,lite})
    for(let k=0;k<45;k++){const q=2*PI*k/45+(k%3)*.012,r=[.122,.147,.172][k%3],c=[r*cos(q),r*sin(q)],i=w.vert([xd+.0017,...c],[1,0,0],19),e=6;for(let j=0;j<e;j++){const a=2*PI*j/e;w.vert([xd+.0017,c[0]+.0052*cos(a),c[1]+.0052*sin(a)],[1,0,0],19)}for(let j=0;j<e;j++)w.idx.push(i,i+1+j,i+1+(j+1)%e)}
    {const q=nq*1.02,r=rim-.026,a=[hw*.55,r*cos(q),r*sin(q)],b=[hw*.55+.030,(r-.006)*cos(q),(r-.006)*sin(q)];tube(w,a,b,.0032,3,{seg:8});tube(w,b,[b[0]+.007,b[1],b[2]],.0040,5,{seg:8})}}
  const x0=X(.03,0);tornio(w,[[x0-.0070,.0355],[x0+.0002,.0352],[x0+.0014,.0336],[x0+.0010,.0310],[x0+.0016,.020],[x0+.0020,0]],k=>k<3?53:54,lite?24:48)
  if(!lite)sweep(w,[[.0145,.0052],[-.0018,-.0072],[.0018,.0072],[-.0145,-.0052]].map(([y,z])=>({p:[x0+.0014,y*1.05,z*1.05],n:[1,0,0]})),[[-.001,-.0021],[.0012,-.0012],[.0012,.0012],[-.001,.0021]],5)
  return w
}
// (accepted by main on Dec 23: from here on tools/garage.mjs builds this one instead of the older volta of carrozze-9)
export {volta13 as volta}
