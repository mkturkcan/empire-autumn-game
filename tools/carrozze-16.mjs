// The Stallion GT of 2025, vehicle 3 of the garage: a front-engined V8 coupe as one meets it on every American road. Long flat bonnet, short tail, fastback, wide
// haunches over the driven wheels. Built like the cars of tools/carrozze-6.mjs with tools/lamiera.mjs (sheet, knife, probes). Make, badge and lamps are invented.
// Car frame: x right, y up, -z ahead, metres. What the class measures (published figures, 2024/25): length 4.78 to 4.84, width 1.90 to 1.92, height 1.35 to 1.40,
// wheelbase 2.71 to 2.81, track 1.58 to 1.63 / 1.60 to 1.65, tyres 255/40 to 275/35 on 19 and 20 inch rims, discs of 380 to 390 mm in front.
import {Mesh,rbox,tube,sweep as sweep0} from './coach.mjs'
import * as K from './minuti.mjs'
import {Foglio,scocca,tasca,fuga,poligono,linea,rmax,ombre,sfoltisci,sonde,add,sub,cross,norm,dot,smoothstep,mix} from './lamiera.mjs'
import {liscia,breve,calotta,telo,tondino,listello,tratto,alza,targa,disco,labbro,sensori,taglia,tergi,forme,tornio,gomma,razze,scritta as scritta0,calice,dadi,tondi,calata,doppio,guide} from './carrozze-2.mjs'
import {dolce,viso,soffice,lamiereQ,isolinea,pari,filetto,smin,vano,archiQ,vaniQ,vetroQ,sfuma,fugaQ,pezzo,stacca,scatola,sottocoppa,finitoQ,conca,manigliaQ,lenteQ,scaricoQ,modulo,largoA,lama,nome,pinna,sotto} from './carrozze-6.mjs'
import {rotolo,specchietto,marchio,uno} from './carrozze-5.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,atan2,round,floor,ceil}=Math
// Strips and letters with their normals turned outwards, as at the top of tools/carrozze-6.mjs (the contact shadow is measured along them).
const gira=(mesh,a,i0)=>{for(let i=3*a;i<mesh.nor.length;i++)mesh.nor[i]*=-1;for(let t=i0;t<mesh.idx.length;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}
const sweep=(mesh,path,prof,m,o)=>{const a=mesh.count,i0=mesh.idx.length,nv=prof.length;sweep0(mesh,path,prof,m,o);let s=0
  for(let r=a;r+nv<=mesh.count;r+=nv)for(let q=0;q<3;q++){let c=0;for(let j=0;j<nv;j++)c+=mesh.pos[3*(r+j)+q]/nv;for(let j=0;j<nv;j++)s+=mesh.nor[3*(r+j)+q]*(mesh.pos[3*(r+j)+q]-c)}
  if(s<0)gira(mesh,a,i0);return a}
const due=(mesh,probe,pts,prof,m,o=0,altro={})=>{for(const s of altro.uno?[1]:[1,-1]){const path=pts.map(([x,y])=>alza(probe(s*x,y),o)).filter(Boolean);if(path.length>1)sweep(mesh,path,prof,m,altro)}}
const scritta=(mesh,...a)=>{const n0=mesh.count,i0=mesh.idx.length;scritta0(mesh,...a);let v0=n0,t0=i0;while(v0<mesh.count){let v1=v0+1,t1=t0;for(;t1<mesh.idx.length;t1+=3){const lo=min(mesh.idx[t1],mesh.idx[t1+1],mesh.idx[t1+2]);if(lo>=v1)break;v1=max(v1,mesh.idx[t1]+1,mesh.idx[t1+1]+1,mesh.idx[t1+2]+1)}
  let s=0;for(let q=0;q<3;q++){let c=0;for(let i=v0;i<v1;i++)c+=mesh.pos[3*i+q]/(v1-v0);for(let i=v0;i<v1;i++)s+=mesh.nor[3*i+q]*(mesh.pos[3*i+q]-c)}
  if(s<0){for(let i=3*v0;i<3*v1;i++)mesh.nor[i]*=-1;for(let t=t0;t<t1;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}v0=v1;t0=t1}}
// Lettering on the flank: su(u,v) with u along the way one reads, on both sides of the car.
const fianco=(P,s,zc,yc,o=.0004)=>(u,v)=>{const h=P.lato(zc-s*u,yc+v);return h&&alza(s>0?h:{p:[-h.p[0],h.p[1],h.p[2]],n:[-h.n[0],h.n[1],h.n[2]]},o)}
// Honeycomb that one looks into: walls of the cells `fondo` deep, square to the road, rounded in front; the wall behind it stays visible through them.
function favo(mesh,sd,su,[x0,x1,y0,y1],passo,{o,m=51,t=.0021,fondo=.016,dir=-1}){
  const dx=passo,dy=passo*.866,Rr=passo/sqrt(3),prof=[[-fondo,-t*.75],[-.0010,-t],[.0006,-t*.45],[.0006,t*.45],[-.0010,t],[-fondo,t*.75]]
  const barra=(a,b)=>{const f=q=>sd(q[0],q[1])<.004;if(!f(a)&&!f(b))return;const p=[a,b].map(([x,y])=>su(x,y));if(!p[0]||!p[1])return;sweep(mesh,p.map(h=>({p:[h.p[0],h.p[1],h.p[2]+o*dir],n:[0,0,dir]})),prof,m)}
  for(let j=0,y=y0;y<=y1;y+=dy,j++)for(let x=x0+(j%2)*dx/2;x<=x1;x+=dx){const top=[x,y+Rr],tl=[x-dx/2,y+Rr/2],tr=[x+dx/2,y+Rr/2],bl=[x-dx/2,y-Rr/2];barra(top,tl);barra(top,tr);barra(tl,bl)}
}
// The badge: a black plate with a bright rim, on it a horseshoe, open at the top, its groove and seven nail holes.
function ferro_(mesh,su,[x,y],h,dir,lite){
  const seg=lite?18:44,rg=lite?[[.60,-.004],[.60,.0030],[.55,.0036],[0,.0030]]:[[.615,-.006],[.615,.0026],[.600,.0038],[.575,.0040],[.560,.0028],[0,.0030]],P0=(a,b,o)=>{const q=su(x+a,y+b);return q?[q.p[0],q.p[1],q.p[2]+o*dir]:[x+a,y+b,-2.3]}
  telo(mesh,seg,rg.length-1,(u,v)=>{const q=2*PI*u,[r,o]=rg[round(v*(rg.length-1))],e=pow(pow(abs(cos(q)),2.6)+pow(abs(sin(q)),2.6),-1/2.6);return P0(h*r*1.02*e*cos(q),h*r*e*sin(q),o)},(u,v)=>v*(rg.length-1)<(lite?2:4)?5:2,{chiusa:true,verso:[0,0,dir]})
  const w=h*.325,n=lite?16:40,pts=[];for(let k=0;k<=n;k++){const q=mix(-2.50,2.50,k/n),a=pow(abs(q)/2.50,2.4);pts.push([w*sin(q)*(1+.13*sin(min(PI,abs(q)))-.02*a),-h*.045-h*.405*cos(q)*(cos(q)<0?.98:1),1-.34*a])}
  const Tn=pts.map((p,k)=>{const a=pts[max(0,k-1)],b=pts[min(n,k+1)],l=hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[1]-a[1])/l,-(b[0]-a[0])/l]})
  const sez=lite?[[-1,.0028],[-.8,.0062],[.8,.0062],[1,.0028]]:[[-1,.0024],[-.97,.0058],[-.84,.0072],[-.30,.0074],[-.16,.0060],[.16,.0060],[.30,.0074],[.84,.0072],[.97,.0058],[1,.0024]],lg=h*.105
  telo(mesh,n,sez.length-1,(u,v)=>{const k=round(u*n),[t,o]=sez[round(v*(sez.length-1))],b=lg*pts[k][2];return P0(pts[k][0]+Tn[k][0]*t*b,pts[k][1]+Tn[k][1]*t*b,o)},5,{verso:[0,0,dir]})
  if(!lite)for(const q of [-1.75,-1.2,-.62,0,.62,1.2,1.75]){const k=round((q+2.5)/5*n),c=pts[k],i=mesh.vert(P0(c[0],c[1],.0064),[0,0,dir],19);for(let a=0;a<6;a++)mesh.vert(P0(c[0]+.0016*cos(a*PI/3),c[1]+.0024*sin(a*PI/3),.0064),[0,0,dir],19);for(let a=0;a<6;a++)mesh.idx.push(i,i+1+(dir<0?(a+1)%6:a),i+1+(dir<0?a:(a+1)%6))}
}

// ================================================================ the form
export function stallionSpec(){
  const naso=-2.385,coda=2.432,R=.364,axles=[-1.30,1.42],RA=[.377,.385],YA=[.359,.367],Ra=.381,ya=.363,quadro=2.08
  const W=dolce([[naso,.838],[-2.1,.896],[-1.75,.930],[-1.30,.940],[-.88,.908],[-.45,.880],[.05,.870],[.42,.876],[.75,.908],[1.08,.944],[1.42,.954],[1.80,.944],[2.12,.908],[coda,.842]],.10)
  const S={naso,coda,axles,R,RF:.356,RA,YA,Ra,ya,quadro,track:.816,punta:{len:.52,n:3.3},fondo:{len:.46,n:2.6},passo:.026,fitto:.014}
  S.sotto=liscia([[naso,.152],[-2.2,.142],[-1.9,.138],[1.75,.142],[2.05,.166],[2.25,.200],[coda,.228]])
  // Edge of the bonnet and belt; behind the door the belt drops a little and rises over the rear wheel into a wide shoulder
  S.cinta=dolce([[naso,.716],[-2.2,.748],[-2.0,.780],[-1.7,.822],[-1.30,.864],[-.9,.898],[-.5,.920],[-.1,.927],[.3,.920],[.62,.918],[.90,.944],[1.15,.978],[1.42,1.002],[1.7,1.012],[2.0,1.012],[coda,1.006]],.10)
  S.alto=dolce([[naso,.732],[-2.2,.774],[-2.0,.810],[-1.7,.856],[-1.30,.902],[-.9,.940],[-.6,.960],[-.3,.964],[.3,.964],[.6,.966],[.95,.988],[1.2,1.010],[1.6,1.036],[1.85,1.044],[2.1,1.047],[coda,1.050]],.10)
  S.cresta=2.3
  const anca=z=>soffice(.55,1.22,z)*soffice(2.44,2.02,z) // how much of the haunch there is
  S.spalla={w:z=>mix(mix(.066,.044,soffice(-1.15,-.55,z)),.138,anca(z)),h:z=>mix(mix(.066,.042,soffice(-1.15,-.55,z)),.056,anca(z))}
  // The crease: hard from the lamp over the front wing to the handle, where it dies; the shoulder over the rear wheel has its own.
  S.riga=dolce([[naso,.648],[-2.1,.684],[-1.6,.730],[-1.0,.768],[-.4,.790],[.2,.806],[.55,.816],[.85,.846],[1.15,.898],[1.45,.926],[1.8,.924],[2.15,.908],[coda,.896]],.10)
  S.sasso=dolce([[naso,.450],[-2.0,.440],[-1.3,.390],[-.8,.330],[0,.352],[.7,.400],[1.1,.450],[1.6,.540],[2.0,.600],[coda,.620]],.13)
  S.X=(z,y)=>{
    const yb=S.sotto(z),y1=S.riga(z),y2=S.sasso(z),porta=soffice(-.98,-.60,z)*soffice(1.02,.62,z),h=anca(z),viva=soffice(-2.16,-1.84,z)*soffice(2.36,2.14,z),taglio=viva*(1-soffice(.18,.80,z)+.80*soffice(.86,1.26,z)),cod=soffice(1.75,2.25,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.12,mix(.300,.46,h),mix(.35,1,taglio)*viva)*u+mix(.7,1.8,h)*u*u}
    else{
      const g=y1-y,t=min(1,max(0,(y-y2)/(y1-y2)))
      x-=taglio*.0120*(1-exp(-g/.034)) // the shade under the crease; from there one even crown down to the lower crease (with a hollow in the door the trees curled in it like water)
      x-=porta*.0105*pow(1-t,1.9)
      if(y<y2){const d=y2-y,q=min(1,d/max(.05,y2-yb));x-=porta*.022*(1-exp(-d/.034))*(1-.25*soffice(.08,.20,d))+mix(.040,.018,porta)*pow(q,2.2)}
      x-=cod*.060*pow(soffice(.02,.62,g),1.2) // the corners of the tail draw in towards the road
    }
    // wings drawn out over the wheels, a flat lip round each opening
    for(const [k,za] of axles.entries()){const rho=hypot((z-za)*.92,y-YA[k]);x+=.0115*(1-soffice(RA[k]+.002,RA[k]+.215,rho))*(y>ya-.1?1:soffice(.10,.22,y))}
    return x}
  S.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:38,spalla:10,tetto:56,quote:[.30,.46,.24]}
  // The bonnet hangs over the face like a brow; under it the face stands back, the bar comes out again, the chin farthest.
  S.F={zona:.60,arco:.040,f:viso([[.12,.020],[.16,.006],[.20,.006],[.28,.016],[.36,.024],[.44,.022],[.50,.026],[.56,.038],[.64,.046],[.685,.040],[.708,.012],[.722,.000],[.737,.004],[.755,.026],[.785,.088],[.82,.175],[.86,.28],[.91,.42]])}
  // Bumper out, above it the panel leans forward by nine degrees, a kick at the top
  S.B={zona:.44,arco:.020,f:viso([[.20,.175],[.27,.110],[.34,.052],[.41,.016],[.48,.002],[.56,.000],[.64,.004],[.695,.016],[.722,.040],[.80,.053],[.88,.066],[.94,.075],[.972,.070],[1.000,.046],[1.020,.034],[1.040,.032],[1.055,.044]])}
  // bonnet: a power dome between two hard edges, the wings higher than the sheet beside it
  S.dorso=z=>mix(.262,.352,soffice(-2.25,-.70,z))
  S.gobba=(x,z)=>{const c=S.dorso(z),t=(x-c)/.036,k=soffice(-2.34,-1.90,z)*mix(1,.62,soffice(-1.30,-.66,z))*soffice(.05,-.45,z);
    return k*(.0300*(1-soffice(-.9,1.0,t))-.0040*exp(-((t-1.7)**2)*.7))+.0150*exp(-(((x-.725)/.075)**2))*soffice(-2.12,-1.50,z)*soffice(-.45,-1.0,z)}
  // a break in the nose from the inner end of the lamp down to the corner of the lower mouth: the cheeks lie behind the middle
  S.piega=p=>{const [x,y,z]=p;if(z<-1.75)p[2]+=.026*soffice(.530,.640,x)*(1-soffice(.72,.90,x))*(1-soffice(.640,.715,y))*soffice(.160,.230,y)}
  // highest over the front seats, then one fall to the tail
  S.tetto={n:[20,11,56,20],pTetto:2.4,yE:dolce([[-.10,1.276],[.1,1.305],[.35,1.314],[.6,1.303],[.85,1.274],[1.1,1.232]]),
    colmo:dolce([[-.10,1.332],[.05,1.357],[.25,1.372],[.45,1.368],[.7,1.346],[.95,1.306],[1.2,1.254]]),
    base:{zf:-.680,bf:.250,r:.085,w:dolce([[-.6,.690],[-.2,.720],[.3,.718],[.8,.668],[1.2,.592],[1.6,.498],[1.95,.412]]),zr:1.905,br:.070,rr:.12},
    tetto:{zf:-.035,bf:.105,r:.070,w:dolce([[-.1,.522],[.25,.541],[.6,.531],[.95,.496],[1.2,.462]]),zr:.880,br:.070,rr:.075},
    curva:[[.018,.022],[.018,.022],[.012,.026]],orlo:[.085,.036,.14],radice:(z,t)=>.004+.070*soffice(.80,1.20,z)*(1-soffice(1.70,1.84,z)),righe:{vetro:20,orlo:9,tetto:13}}
  return S
}
// A blade on the trailing edge of the lid: it leaves the sheet flat and ends in a sharp edge 34 mm higher.
function ciglio(mesh,P,{x0,m=2,lite,alto=.034,lungo=.150}){
  const nu=lite?18:64,ze=x=>{let z=2.44;for(let k=0;k<50;k++){const h=P.sopra(x,z);if(h&&h.n[1]>.82)return z;z-=.003}return z},x1=x0*.86,z0=ze(0),k2=(ze(x1)-z0)/(x1*x1),L=Array.from({length:nu+1},(_,i)=>{const x=x0*sin(PI*(i/nu-.5));return {x,z:z0+k2*x*x-.030*pow(max(0,abs(x)/x0-.80)/.20,2)}})
  const sez=[[-1,-.0030,0],[-.985,.0008,0],[-.72,.10,1],[-.40,.36,1],[-.16,.70,1],[-.045,.93,1],[-.008,1,1],[0,.985,1],[.004,.93,1],[.000,.80,1],[-.022,.35,1],[-.034,-.22,1]]
  telo(mesh,nu,sez.length-1,(u,v)=>{const {x,z}=L[round(u*nu)],t=abs(x)/x0,k=soffice(1,.62,t),[a,h,on]=sez[round(v*(sez.length-1))],l=lungo*(.30+.70*k),q=z+a*l*(a>0?k:1),y=P.sopra(x,min(q,z-.002))?.p[1]??1.05;return [x,y+h*(on?alto:1)*k-.0045*(1-k)**1.5,q]},m,{verso:p=>[0,.4,p[2]>2.36?1:.1]})
}
// A strip of light whose height changes on its way: pts [q, y, half its height, how far its face is turned to the road ahead (0..1): at the end of the lamp the sheet
// looks to the side, and the light went out for who stands in front].
function nastro(mesh,su,pts,w,m,o,g){
  const L=pts.map(([q,y,h,a=0])=>{const b=su(g*q,y);return b&&{...alza(b,o),h,a}}).filter(Boolean),n=L.length-1,prof=h=>[[-.010,-h],[w*.5,-h*.94],[w,-h*.40],[w,h*.40],[w*.5,h*.94],[-.010,h]],a0=mesh.count
  const T=L.map((p,i)=>norm(cross(p.n,norm(sub(L[min(n,i+1)].p,L[max(0,i-1)].p))))),i0=mesh.idx.length
  telo(mesh,n,5,(u,v)=>{const i=round(u*n),[k,h]=prof(L[i].h)[round(v*5)];return add(add(L[i].p,L[i].n,k),T[i],h)},m)
  let s=0;for(let i=a0;i<mesh.count;i++){const c=L[min(n,floor((i-a0)/6))];for(let q=0;q<3;q++)s+=mesh.nor[3*i+q]*c.n[q]}if(s<0)gira(mesh,a0,i0)
  for(let i=a0;i<mesh.count;i++){const p=[0,1,2].map(q=>mesh.pos[3*i+q]);let b=0,d=9;L.forEach((c,k)=>{const e=hypot(...sub(c.p,p));if(e<d){d=e;b=k}});const k=L[b].a;if(k){const v=norm(add([0,1,2].map(q=>mesh.nor[3*i+q]*(1-k)),[0,0,-1],k));for(let q=0;q<3;q++)mesh.nor[3*i+q]=v[q]}}
}
// A block of light: a slanted field of the unrolled corner, its face in upright ribs, its edges turned back into the housing.
function blocco(mesh,su,[s0,s1],[y0,y1],k,m,g,{o=-.014,n=8,alto=.0014,lite}={}){
  const nu=lite?3:2*n+4,nv=lite?3:6,U=lite?[0,.04,.96,1]:[0,.012,.05,...Array.from({length:2*n-1},(_,i)=>.05+.90*(i+1)/(2*n)),.95,.988,1],V=lite?[0,.08,.92,1]:[0,.03,.12,.5,.88,.97,1]
  telo(mesh,U.length-1,V.length-1,(u,v)=>{const i=round(u*(U.length-1)),j=round(v*(V.length-1)),a=U[i],b=V[j],e=min(1,min(a,1-a)/.05),f=min(1,min(b,1-b)/.12),d=-.010*(1-sqrt(1-(1-e)**2))-.010*(1-sqrt(1-(1-f)**2))+(lite||i<2||i>U.length-3||j<2||j>V.length-3?0:i%2*alto),h=su(g*(mix(s0,s1,a)+k*b),mix(y0,y1,b));return h?alza(h,o+d).p:[g*.8,y0,2.3]},m,{verso:[g*.3,0,1]})
}
export const prova16=(S,d=1)=>lamiereQ(S,d<.8)
// One axle alone, for the wheel openings: the tyres behind are a little taller.
const asse_=(S,k)=>({...S,axles:[S.axles[k]],Ra:S.RA[k],ya:S.YA[k]})
// A thin upright blade (fin of the diffuser, end of the splitter): outline in (z,y), th thick, edges rounded.
function pinnetta(mesh,x,pts,th,m,lite){
  const n=pts.length,cz=pts.reduce((a,p)=>a+p[0],0)/n,cy=pts.reduce((a,p)=>a+p[1],0)/n,rg=lite?[[0,1],[1,.6],[1,-.6],[0,-1]]:[[0,1],[.90,1],[.975,.72],[1,0],[.975,-.72],[.90,-1],[0,-1]]
  telo(mesh,n,rg.length-1,(u,v)=>{const p=pts[round(u*n)%n],[k,t]=rg[round(v*(rg.length-1))];return [x+t*th,cy+(p[1]-cy)*k,cz+(p[0]-cz)*k]},m,{chiusa:true,verso:p=>[(p[0]-x)*40,(p[1]-cy)*.6,(p[2]-cz)*.6]})
}
export function stallion16({lite=false}={}){
  const S=stallionSpec(),{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],G=[0,1,0],n3=lite?1:3
  const davanti=p=>p[2]<-1.7,dietro=p=>p[2]>1.8,F=fugaQ(lite,{w:.0042}),T=o=>tasca({n:n3,...o}),[za,zp]=S.axles
  const P=sonde(tub),RF=rotolo(P,-1,.655,-1.4),RB=rotolo(P,1,.87,1.6) // (probes on the pressed sheet, before anything is cut out of it; the corners of nose and tail rolled out flat)
  // ---- sill: black, set back 13 mm, from wheel to wheel
  lin(tub,{sd:p=>p[1]-.2320,zona:p=>p[0]>.5&&p[2]>za&&p[2]<zp&&p[1]<.36,asse:[1,0,0],livelli:lite?[{d:0,h:0,s:0},{d:-.0015,h:-.013}]:[{d:.0045,h:0,s:0},{d:.0016,h:-.0010,s:.75},{d:.0004,h:-.0030},{d:0,h:-.0135},{d:-.0060,h:-.0135,s:0},{d:-.060,h:-.0060,s:0}],bande:lite?[{},{m:3,buio:.6},{m:26}]:[{},{},{},{m:3,buio:.45},{m:26,buio:.6},{m:26},{m:26}]})
  for(const k of [0,1])archiQ(tub,asse_(S,k),fine,{r:.0050,dentro:.050,m:0})
  lin(tub,{sd:p=>p[1]-.2325,zona:p=>p[0]>.6&&p[1]<.30&&p[2]>za&&p[2]<zp,...taglia(26)})
  // (A crash takes a panel along its real gap only if its paint hangs together with nothing else: so no paint under the floor, and none below the glass from door to door.)
  lin(tub,{sd:p=>p[1]-S.sotto(p[2])-.0120,zona:p=>p[1]<.29,...taglia(26)})
  {const piede=liscia([[-.62,.370],[-.55,.518],[-.50,.598],[-.45,.654],[-.40,.686],[-.35,.698],[-.25,.706],[.30,.706],[.55,.686],[.75,.662],[.90,.646],[1.10,.662],[1.30,.630],[1.50,.582],[1.75,.514],[1.85,.400]],.05);lin(tub,{sd:p=>rmax(.01,p[0]-piede(p[2]),-.440-p[2],p[2]-1.830),zona:p=>p[1]>.80&&p[2]>-.50&&p[2]<1.90&&p[0]<.78,...taglia(3)})}
  // ---- nose: black round the whole face, the net deep in it, the lamps under the brow, a mouth that grows wider towards the road
  const griglia=poligono(tondi(doppio([[0,.516],[.300,.514],[.452,.508],[.474,.524],[.470,.660],[.452,.694],[.250,.7015],[0,.7030]]),.010)),occhi=tondi([[.500,.5835],[.620,.5935],[.780,.6215],[.930,.6620],[1.045,.7075],[1.100,.762],[.950,.7355],[.800,.7075],[.640,.6790],[.500,.6560]],.009),occhio=poligono(occhi)
  const maschera=poligono(tondi([[.440,.5030],[.4860,.5170],[.4900,.5725],[.620,.5840],[.780,.6125],[.930,.6530],[1.052,.7000],[1.112,.7690],[.950,.7440],[.800,.7160],[.640,.6875],[.490,.6620],[.4680,.7000],[.440,.7030]],.004))
  const bocca=poligono(tondi(doppio([[0,.396],[.300,.3945],[.505,.388],[.532,.372],[.606,.232],[.590,.206],[.300,.2085],[0,.2095]]),.012)),presa_=poligono(tondi([[.716,.226],[.836,.236],[.858,.262],[.868,.500],[.846,.524],[.742,.468],[.668,.398],[.662,.366]],.014))
  lin(tub,{sd:p=>maschera(RF.s(p),p[1]),zona:p=>p[2]<-1.6&&p[1]>.46&&p[1]<.86&&p[0]>.43,...taglia(2)})
  lin(tub,{sd:p=>griglia(p[0],p[1]),zona:davanti,asse:A,...T({r:.0075,prof:.085,muro:51,m:lite?67:68,buio:.55,sfondo:.34,orlo:2})})
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:p=>p[2]<-1.8,asse:A,...T({r:.0085,prof:.095,muro:51,m:68,buio:.45,sfondo:.45})})
  lin(tub,{sd:p=>presa_(p[0],p[1]),zona:p=>p[2]<-1.7&&p[1]<.60,asse:A,...T({r:.0070,prof:.085,muro:51,m:19,buio:.5,sfondo:.4})})
  lin(tub,{sd:p=>occhio(RF.s(p),p[1]),zona:p=>p[2]<-1.6&&p[1]>.54&&p[1]<.84&&p[0]>.3,...lite?T({r:.0035,prof:.050,muro:57,m:57,sfondo:.7}):lenteQ({prof:.060,bordo:.0015})})
  // ---- tail
  const fan=tondi([[.490,.796],[.860,.796],[1.000,.826],[1.120,.880],[1.128,.930],[1.000,.934],[.490,.928]],.011),fanale=poligono(fan),fascia=poligono(tondi(doppio([[0,.796],[.458,.796],[.458,.928],[0,.928]]),.008))
  const incavo=poligono(tondi(doppio([[0,.492],[.232,.492],[.268,.524],[.268,.650],[.236,.680],[0,.680]]),.020)),codaN=x=>.462+.048*soffice(.32,.46,x)-.150*soffice(.74,.97,x)
  lin(tub,{sd:p=>fanale(RB.s(p),p[1]),zona:p=>p[2]>1.7&&p[1]>.74&&p[1]<1.0&&p[0]>.3,...lite?T({r:.0035,prof:.026,muro:57,m:57,sfondo:.8}):lenteQ({prof:.058})})
  lin(tub,{sd:p=>fascia(p[0],p[1]),zona:p=>p[2]>1.95&&p[1]>.7&&p[1]<1.0&&p[0]<.52,asse:B,...T({r:.0030,prof:.012,muro:2,m:2,buio:.75,sfondo:.9})})
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:p=>p[2]>1.95&&p[1]<.76,asse:B,...T({r:.010,prof:.026,muro:0,m:0,sfondo:.85,buio:.8})})
  lin(tub,{sd:p=>p[1]-codaN(p[0]),zona:p=>p[2]>1.60&&p[1]<.60,asse:B,livelli:[{d:.0010,h:0,s:0},{d:0,h:-.0012},{d:-.0012,h:-.006},{d:-.006,h:-.010}],bande:[{},{},{m:3,buio:.6},{m:26},{m:26}]})
  const nido=poligono(tondi([[.408,.262],[.676,.262],[.690,.300],[.672,.404],[.640,.420],[.440,.420],[.410,.400]],.022))
  lin(tub,{sd:p=>nido(p[0],p[1]),zona:p=>p[2]>1.9&&p[1]<.52&&p[0]>.3,asse:B,...T({r:.006,prof:.110,muro:26,m:19,buio:.5,sfondo:.35})})
  const catad=poligono(tondi([[.738,.362],[.738,.344],[.872,.342],[.872,.360]],.006)),gancio=poligono(tondi([[.300,.476],[.300,.430],[.346,.430],[.346,.476]],.010))
  lin(tub,{sd:p=>catad(p[0],p[1]),zona:p=>p[2]>1.8&&p[1]<.5&&p[0]>.6,asse:B,...T({r:.002,prof:.003,muro:2,m:7,sfondo:1})})
  // ---- doors, bonnet, lid, bumper seams
  const porte=poligono(tondi([[-.700,1.5],[-.690,.92],[-.676,.62],[-.655,.38],[-.625,.262],[.560,.262],[.602,.38],[.638,.60],[.690,.78],[.740,.93],[.780,1.5]],.05))
  const cof=poligono(tondi(doppio([[0,-2.330],[.200,-2.328],[.400,-2.312],[.560,-2.272],[.680,-2.200],[.748,-2.080],[.776,-1.880],[.784,-1.500],[.776,-1.150],[.748,-.800],[.730,-.40],[0,-.40]]),.10)),pz=x=>-.718+.240*(x/.70)**2
  lin(tub,{sd:p=>rmax(.020,cof(p[0],p[2]),p[2]-pz(p[0])),zona:p=>p[2]<-.42&&p[1]>.70,...F})
  // (after the bonnet: the front gap of the door ends at the bonnet's edge and does not run on into its sheet)
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>.6&&p[1]>.245&&p[2]>-.9&&p[2]<.95&&!(p[2]<-.42&&p[1]>.70&&cof(p[0],p[2])<-.0010),...F})
  calata(lin,tub,pz,.690,-.43,{m:26})
  // two short joints of the front wing: from the corner of the bonnet to the frame of the lamp, and below the corner of the door
  lin(tub,{sd:p=>((p[0]-.680)+(p[2]+2.200))*.7071,zona:p=>p[2]<-2.10&&p[2]>-2.36&&p[0]>.60&&p[0]<.84&&p[1]>.66&&cof(p[0],p[2])>.0030&&maschera(RF.s(p),p[1])>.0004,...F})
  lin(tub,{sd:p=>p[2]+.585,zona:p=>p[0]>.6&&p[1]>.2332&&p[1]<.2612&&abs(p[2]+.585)<.04,...F})
  const baule=poligono(tondi(doppio([[0,.754],[.474,.754],[.474,.932],[.560,.968],[.590,1.02],[.598,1.5],[0,1.5]]),.016))
  lin(tub,{sd:p=>rmax(.05,baule(p[0],p[1]),1.960-.07*(p[0]/.6)**2-p[2]),zona:p=>p[2]>1.80&&p[1]>.70,...F})
  const giunto=s=>.7555-.215*soffice(1.00,1.62,s)
  lin(tub,{sd:p=>p[1]-giunto(RB.s(p)),zona:p=>p[2]>1.76&&p[1]>.5&&p[1]<.80&&p[0]>.474,...F})
  lin(tub,{sd:p=>((p[1]-.545)*(-.405)-(p[2]+1.625)*(.165))/hypot(.405,.165),zona:p=>p[0]>.6&&p[1]>.50&&p[1]<.712&&p[2]>-2.04&&p[2]<-1.58&&(p[1]<.60||occhio(RF.s(p),p[1])>.0004),...F}) // (as far as the frame of the lamp, not into it)
  const zM=[.470],yM=z=>S.riga(z)+.010
  if(!lite)for(const z of zM)lin(tub,{sd:conca(z-.002,yM(z)-.003,.100,.0285),zona:p=>p[0]>.6&&abs(p[2]-z)<.18,livelli:[{d:.0025,h:0,s:0},{d:-.0015,h:-.0016,s:.85},{d:-.0110,h:-.0110,s:.75},{d:-.0225,h:-.0165,s:.25}],bande:[{},{},{buio:.85},{buio:.7},{buio:.6}]})
  // bonnet vents on both sides of the dome
  const sfogo=poligono(tondi([[.348,-1.620],[.436,-1.560],[.470,-1.240],[.376,-1.290]],.016))
  lin(tub,{sd:p=>sfogo(p[0],p[2]),zona:p=>p[2]<-1.15&&p[2]>-1.75&&p[1]>.75&&p[0]<.6,asse:G,...T({r:.0045,prof:.042,muro:26,m:19,buio:.6,sfondo:.4})})
  // ---- glass
  const zB=y=>.668+.10*(y-1.0),arcoF=(()=>{const a=[1.186,1.074],b=[1.118,1.196],c=[.900,1.262],d=[.520,1.345];return Array.from({length:lite?9:27},(_,i)=>{const t=i/(lite?8:26),u=1-t;return [0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k])})})(),finestra=poligono([[-1.7,.88],[.900,.88],...tondi([[.900,.88],[.985,.894],[1.196,1.046],[1.186,1.074]],.026,lite?3:7).slice(lite?4:8,lite?-4:-8),...arcoF,[-1.7,1.75]])
  const nera=(p,a)=>rmax(.02,rmax(.040,finestra(p[2],p[1]),.024-a[2]),.030-a[0],.0025-a[3]),v1=(p,a)=>rmax(.020,.052-a[0],.046-a[2],p[2]-zB(p[1])+.022,.012-a[3]),v2=(p,a)=>rmax(.016,zB(p[1])+.030-p[2],rmax(.040,finestra(p[2],p[1])+.022,.046-a[2]),.012-a[3])
  const par=(p,a)=>rmax(.05,a[0]+.034,.036-a[2],.012-a[3]),lun=(p,a)=>rmax(.06,.085-a[1],.060-a[2],.030-a[3]),lato=(p,a)=>p[0]>.3&&a[1]<.02
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<.05,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:51},{m:51}]})
  lin(cap,{sd:v1,zona:(p,a)=>lato(p,a)&&p[2]<.8,...vetroQ({lite,telaio:51,g:.0080})});lin(cap,{sd:v2,zona:(p,a)=>lato(p,a)&&p[2]>.55,...vetroQ({lite,telaio:51,frit:lite?0:.014})});sfuma(cap,v2,.0065,.014)
  lin(cap,{sd:par,zona:(p,a)=>p[2]<.3,...vetroQ({lite,g:.0095,frit:lite?0:.036})});sfuma(cap,par,.0095,.036)
  lin(cap,{sd:lun,zona:(p,a)=>p[2]>.8&&a[1]>-.1,...vetroQ({lite,g:.0095,frit:lite?0:.034})});sfuma(cap,lun,.0095,.034)
  tub.raddoppia();const carico=poligono(tondi([[1.300,.955],[1.300,.840],[1.425,.840],[1.425,.955]],.030))
  lin(tub,{sd:p=>carico(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.2&&p[2]<1.55&&p[1]>.78,...F})
  if(!lite)lin(tub,{sd:p=>gancio(p[0],p[1]),zona:p=>p[0]>.24&&p[0]<.41&&p[1]>.415&&p[1]<.492&&p[2]<-2.0,asse:A,...fugaQ(lite,{w:.0014})})
  const da=mesh.idx.length;tub.in(mesh,{specchio:false});const lam=[da,mesh.idx.length];cap.in(mesh);const L=!lite,Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f()
  if(L){
    stacca(mesh,lam,'lampF',[57],c=>c[2]<-1.6&&c[1]>.56,{lati:1,guscio:1});stacca(mesh,lam,'lampR',[57],c=>c[2]>1.6&&c[1]>.76,{lati:1,guscio:1,dir:1})
    stacca(mesh,lam,'grille',[51,68],c=>c[2]<-1.6&&c[1]>.505&&c[1]<.712&&abs(c[0])<.482,{dietro:m=>m===68?68:3,fondo:.012})
    for(const s of [-1,1]){pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.760,.655),[.150,.040,.040]),1);pezzo(mesh,'lampR',()=>scatola(mesh,s,P.dietro(.740,.862),[.130,.056,.030]),1)}
    pezzo(mesh,'under',()=>sottocoppa(mesh,S,.62,-2.16,-1.30))
  }
  // ---- parts
  for(const k of [0,1])vaniQ(mesh,asse_(S,k),lite);sotto(mesh,S,lite,{x:.545,y:.334,tubi:2,zc:S.coda-.27})
  if(!lite){Z('grille',()=>favo(mesh,griglia,P.davanti,[-.49,.49,.500,.714],.0270,{o:-.020,t:.0020,fondo:.015}));favo(mesh,bocca,P.davanti,[-.63,.63,.196,.408],.0350,{o:-.026,t:.0025,fondo:.018})}
  due(mesh,P.davanti,tratto([0,.6150],[largoA(griglia,.6150),.6100],lite?7:30),lama(.020,.0042,lite),50,-.0100);Z('grille',()=>ferro_(mesh,(x,y)=>{const h=P.davanti(x,y);return h&&{p:[h.p[0],h.p[1],h.p[2]+.0070],n:[0,0,-1]}},[0,.6120],.082,-1,lite))
  due(mesh,P.davanti,tratto([0,.302],[largoA(bocca,.302),.300],lite?6:28),lama(.034,.0085,lite),51,-.022)
  for(const y of [.292,.344,.396,.448])due(mesh,P.davanti,tratto([y<.38?.676:.700+.9*(y-.396),y],[.862,y+.006],lite?4:10),lama(.036,.0050,lite),51,-.020)
  labbro(mesh,P.davanti,{x0:.880,y:.150,su:.23,out:.036,th:.015,m:51,lite})
  for(const s of [-1,1]){const h=P.davanti(s*.868,.20),z=h?h.p[2]:-2.1;const xb=(P.lato(z+.075,.185)?.p[0]??.89)+.0030;pinnetta(mesh,s*xb,tondi([[z-.030,.144],[z+.190,.144],[z+.175,.196],[z+.030,.232],[z-.004,.226]],.012,lite?2:4),.0055,51,lite)}
  // lamps: a line of light under the brow that turns round the outer end, three units below it
  const giu=liscia([[.500,.5835],[.620,.5935],[.780,.6215],[.930,.6620],[1.045,.7075],[1.100,.748]],.05),sup=liscia([[.500,.6560],[.640,.6790],[.800,.7075],[.950,.7355],[1.100,.762]],.05)
  const filo=(w,h)=>[[-.010,-h],[w*.5,-h*.94],[w,-h*.40],[w,h*.40],[w*.5,h*.94],[-.010,h]]
  for(const g of [1,-1])Z('lampF'+(g>0?'R':'L'),()=>{
    // (the gap round the lamp takes 5.6 mm of the opening, its rim ends at 8.8 mm: everything that shines keeps clear of them, measured square to the outline)
    const nq=lite?12:34,riga=[],alto=q=>mix(.0080,.0043,soffice(.84,1.03,q)),entro=(q,d,su_)=>{let a=su_?sup(q)+.012:giu(q)-.012,b=(sup(q)+giu(q))/2;for(let k=0;k<26;k++){const m=(a+b)/2;occhio(q,m)<-d?b=m:a=m}return b}
    for(let k=0;k<=nq;k++){const q=mix(.5150,1.038,k/nq);riga.push([q,entro(q,.0092+alto(q),true),alto(q),.6*soffice(.90,1.03,q)])}
    {const yu=riga.at(-1)[1],yl=entro(1.036,.0104);for(let k=1;k<(lite?3:7);k++){const w=PI*k/(lite?3:7);riga.push([1.038+.0105*sin(w),mix(yl,yu,.5+.5*cos(w)),.0042,.7])}for(let k=0;k<=(lite?3:9);k++){const q=mix(1.036,.930,k/(lite?3:9));riga.push([q,entro(q,.0104),.0042,.8])}}
    nastro(mesh,RF.su,riga,.0042,10,-.0080,g)
    // (each unit stands free between strip and ledge: the bright foot of its bowl and the ring round it are what one sees of a lamp by day)
    for(const [q,r] of [[.574,.0143],[.668,.0155],[.763,.0158]]){const y=(sup(q)-.0268+giu(q)+.0106)/2,h=RF.su(g*q,y);if(!h)continue
      const c=[h.p[0],y,h.p[2]+.018];modulo(mesh,c,r,{lite,sx:1.16,n:3.4});calice(mesh,c,lite?[[r*1.44,.0004],[r*1.42,.0034],[r*1.26,.0030]]:[[r*1.455,-.0020],[r*1.450,.0022],[r*1.425,.0036],[r*1.300,.0038],[r*1.262,.0026],[r*1.250,.0002]],50,{dir:-1,seg:lite?14:36,n:3.4,sx:1.16})}
    if(!lite){uno(mesh,RF.su,tratto([.520,giu(.520)+.0092],[.835,giu(.835)+.0092],14),[[-.040,-.0012],[-.001,-.0016],[.0004,0],[-.001,.0016],[-.040,.0012]],50,-.0110,g);for(const q of [.6215,.7165])uno(mesh,RF.su,tratto([q,giu(q)+.011],[q,sup(q)-.027],4),[[-.038,-.0011],[-.002,-.0013],[-.0008,0],[-.002,.0013],[-.038,.0011]],57,-.0120,g)}
    uno(mesh,RF.su,tratto([.850,giu(.850)+.0285],[.985,giu(.985)+.0255],8),filo(.0036,.0046),13,-.0130,g)
  })
  for(const g of [1,-1])Z('lampR'+(g>0?'R':'L'),()=>{
    const ferro=[...tratto([.508,.9115],[1.010,.9170],lite?10:26),...[[1.044,.9162],[1.068,.9130],[1.084,.9060],[1.090,.8965],[1.086,.8860],[1.070,.8755],[1.044,.8645]],...tratto([1.010,.8515],[.850,.8145],lite?4:9),...tratto([.820,.8125],[.508,.8125],lite?5:14)]
    uno(mesh,RB.su,ferro,[[-.026,-.0062],[.0020,-.0060],[.0042,-.0034],[.0042,.0034],[.0020,.0060],[-.026,.0062]],9,-.0080,g)
    for(let k=0;k<5;k++){const a=.530+k*.0955;blocco(mesh,RB.su,[a,a+.079],[.8355+.0035*max(0,k-3)*2.2,.8930],.020,k?8:10,g,{o:-.0110,n:lite?1:9,lite});if(!lite)blocco(mesh,RB.su,[a-.0035,a+.0825],[.8320+.0035*max(0,k-3)*2.2,.8965],.020,57,g,{o:-.0300,n:1,lite})}
  })
  nome(mesh,'STALLION',.042,P.dietro,0,.862,50,{passo:1.25,peso:.105,t:.0034})
  nome(mesh,'GT',.030,P.dietro,.392,.846,5,{passo:.36,peso:.130,t:.0040})
  if(L){for(const s of [-1,1]){scritta(mesh,'V8',.036,fianco(P,s,-.790,.700),50,{t:.0034,peso:.125,passo:.34})
      for(const [z,y,m] of [[-2.020,.520,13],[2.090,.560,7]]){const n=12,f=fianco(P,s,z,y,.0002),a=[];for(let k=0;k<=n;k++)a.push(f(mix(-.044,.044,k/n),0));const w=a.filter(Boolean);if(w.length>4){sweep(mesh,w,[[-.003,-.0092],[.0010,-.0090],[.0034,-.0060],[.0040,0],[.0034,.0060],[.0010,.0090],[-.003,.0092]],m)}}
    }
    for(const x of [-.62,-.31,0,.31,.62]){const h=P.davanti(x,.178);if(h)K.vite(mesh,[h.p[0],.1665,h.p[2]-.020],[0,1,0],.0055,{q:x*3})}
    // heating wires of the rear window, from side to side of the clear glass (until 9.1 they ran on over the paint)
    for(let k=0;k<13;k++){const z=1.02+k*.050,w=.451-.080*z,n=16;telo(mesh,n,1,(u,v)=>{const x=mix(-w,w,u),h=Q.sopra(x,z+v*.0014);return h?alza(h,.0004).p:[x,1.1,z]},42,{verso:[0,1,.2]})}}
  const zf=P.davanti(0,.440),zr=P.dietro(0,.586);Z('plateF',()=>targa(mesh,.440,zf.p[2]-.012,-1));Z('plateR',()=>targa(mesh,.585,zr.p[2]-.010,1))
  for(const s of [-1,1])for(const x of [.480,.610]){const zc=P.dietro(s*x,.335)?.p[2]??2.38;Z('tip',()=>{scaricoQ(mesh,s*x,.334,zc-.24,zc+.016,.0530,{lite,sx:1,n:2});if(L)tube(mesh,[s*x,.334,zc-.23],[s*.545,.334,zc-.42],[.044,.034],42,{seg:14})},1)}
  for(const x of [.070,.190,.310])for(const s of [-1,1]){const h=P.dietro(s*x,.36),z=h?h.p[2]:2.38;pinnetta(mesh,s*x,tondi([[z-.120,.300],[z-.150,.212],[z-.020,.214],[z+.016,.236],[z+.004,.425],[z-.050,.425]],.012,lite?2:4),.0050,26,lite)}
  for(let k=0;k<5;k++){const z=-1.560+k*.062,a=.352+.026*k*.9;due(mesh,(x,z)=>P.sopra(x,z),tratto([a+.006,z-.004],[a+.090,z+.036],lite?4:10),[[-.016,-.012],[-.001,.008],[.0008,.010],[.0002,.012],[-.018,-.008]],26,-.007)}
  Z('spoiler',()=>ciglio(mesh,P,{x0:.640,lite}))
  const mir=Z('mirror',()=>{const r=specchietto(mesh,(z,y)=>P.lato(z,y),{c:[.944,.984,-.418],w:.102,h:.0600,d:.104,base:[[-.512,.884],[-.392,.876],[-.398,.914]],lite});if(L)for(const s of [-1,1])rbox(mesh,[s*.893,.921,-.462],[.034,.0105,.036],51,{e:.5,ey:.6,seg:[18,10],rot:[0,0,s*.72]});return r},1)
  for(const z of zM)manigliaQ(mesh,(z,y)=>P.lato(z,y),z,yM(z)+.001,{lite})
  const vetro=(x,z)=>(Q.sopra(x,z)??Q.sopra(x,z+.03)??{p:[x,.97,z]}).p
  if(L){Z('wiperL',()=>K.tergi(mesh,vetro,{perno:[.105,-.648],lama:[[.050,-.632],[-.560,-.428]],fuori:[0,1,-.3]}));Z('wiperR',()=>K.tergi(mesh,vetro,{perno:[.590,-.462],lama:[[.530,-.470],[-.050,-.602]],fuori:[0,1,-.3]}))
    for(const s of [-1,1]){const z=pz(.30)-.030,h=P.sopra(s*.30,z);if(h){rbox(mesh,[s*.30,h.p[1]+.004,z],[.017,.0065,.010],51,{e:.5,ey:.7,seg:[14,8]});for(const d of [-.006,.006])rbox(mesh,[s*.30+d,h.p[1]+.0070,z+.0095],[.0020,.0016,.0018],19,{e:.9,seg:[6,4]})}}
  }else{tergi(mesh,Q.sopra,[.08,-.650],[-.55,-.445],51);tergi(mesh,Q.sopra,[.560,-.480],[-.040,-.620],51)}
  Z('aerial',()=>pinna(mesh,Q,.760,{lite,h:.044,l:.085,m:2}))
  const wm=ruotaStallion(S,lite),parts=finitoQ(mesh,wm,S,lite,P)
  // (the road film of finitoQ is that of a truck: on Dec 23 sill and diffuser stood brown beside the Corsa. A quarter stays on the black trim, half on the paint.)
  if(!process.env.BOZZA)for(let i=0;i<mesh.mat.length;i++){const m=mesh.mat[i]&255,k=m===26||m===51?.25:m===0||m===50?.5:0;if(k&&mesh.mat[i]>=0){const o=mesh.occ[i];mesh.occ[i]=(o&255)+256*Math.round((o>>8)*k)}}
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.RF,S.axles[1],S.axles[0],S.coda],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.372,lip:1.28,hatch:1.86,cowl:-.680,yCowl:.965,start:.0,end:.90})},rim:[.2755,.1375,5],calipers:true}
}
// Twenty inches: five spokes, each a fork of two blades, turned faces over satin black.
export function ruotaStallion(S,lite){
  const w=new Mesh(),rim=.2745,hw=.1375,n=5,nq=PI/n,xf=hw*.80,r0=.074,r1=rim-.0205
  const X=(r,q)=>{const k=smoothstep(.04,rim-.014,r);return mix(xf-.034,xf+.002,pow(k,.75))+.0045*sin(PI*min(1,max(0,(r-.06)/.18)))-.008*smoothstep(.056,.036,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:76,profondo:.0064,taglio:.10,spalla:.89,inclina:.34});marchio(w,S.R,rim,hw,'CONDOR GT-S  285/35R20',lite)
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=8,tra=(a,b,qa,qb,rr=.007)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,rr,3))}
  const ap=r=>mix(.0200,.0640,pow(smoothstep(.085,rim-.01,r),.9))/r,ms=r=>mix(.0150,.0112,(r-.07)/.17)/r
  const largo=tra(r0,r1,r=>-nq*2+ap(r)+ms(r),r=>-ap(r)-ms(r)),stretto=tra(.108,r1,r=>-ap(r)+ms(r)*.95,r=>ap(r)-ms(r)*.95,.0055)
  const gira=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),largo2=gira(largo,-2*nq),grande=p=>min(largo(p[1],p[2]),largo2(p[1],p[2])),piccolo=p=>stretto(p[1],p[2])
  const L=lite?2:4,foro=(r,m,pr)=>({livelli:[{d:r*2.0,h:0,s:0},{d:r*1.8,h:-.0010,s:.4},...tasca({r,prof:.020,n:lite?1:3}).livelli.slice(0,L).map(l=>({...l,h:l.h-.0010})),{d:-.0030,h:-pr}],bande:[{},{m},{m},...Array(L-1).fill({m}),{m:54,buio:.75},{m:-1}]})
  razze(w,{n,r0:.031,r1:rim-.0130,X,m:53,lite,nr:15,nq:22,tagli:[{sd:grande,...foro(.0028,54,.036)},{sd:piccolo,...foro(.0024,54,.032)}]})
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.002,rim-.0140],[-hw*.40,rim-.031],[-hw*.84,rim-.014],[-hw*.90,rim-.004]],54,seg,{verso:dentro,buio:.6})
  tornio(w,[[xf-.0026,rim-.0170],[hw*.80,rim-.0135],[hw*.845,rim-.0112],[hw*.90,rim-.0062],[hw*.930,rim-.0005],[hw*.935,rim+.005],[hw*.918,rim+.0086],[hw*.875,rim+.0088]],k=>k<2?54:53,lite?56:110,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=.196,xd=-.004
  tornio(w,[[xd-.030,rd],[xd-.0185,rd],[xd-.0185,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.0115,rd-.012],[xd-.0115,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.1080],[xd+.0022,.1064],[xd+.0060,.1052],[xd+.030,.1040],[xd+.034,.100],[xd+.034,0]],k=>k<5?17:30,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  if(!lite){dadi(w,5,.0560,X(.0560,0)-.0060,{r:.0092,h:.0100,m:15,sfasa:.5})
    for(let k=0;k<45;k++){const q=2*PI*k/45+(k%3)*.012,r=[.122,.147,.172][k%3],c=[r*cos(q),r*sin(q)],i=w.vert([xd+.0017,...c],[1,0,0],19),e=6;for(let j=0;j<e;j++){const a=2*PI*j/e;w.vert([xd+.0017,c[0]+.0052*cos(a),c[1]+.0052*sin(a)],[1,0,0],19)}for(let j=0;j<e;j++)w.idx.push(i,i+1+j,i+1+(j+1)%e)}
    {const q=nq*1.02,r=rim-.026,a=[hw*.55,r*cos(q),r*sin(q)],b=[hw*.55+.030,(r-.006)*cos(q),(r-.006)*sin(q)];tube(w,a,b,.0032,3,{seg:8});tube(w,b,[b[0]+.007,b[1],b[2]],.0040,5,{seg:8})}}
  tornio(w,[[X(.033,0)-.010,.0325],[X(.033,0)+.0002,.0318],[X(.033,0)+.0012,.0300],[X(.033,0)+.0016,.0220],[X(.033,0)+.0018,0]],k=>k<2?53:54,lite?24:44)
  return w
}
export {ferro_,ciglio,stallion16 as stallion} // (stallion: node tools/garage.mjs coupe; the other two for the trials)
