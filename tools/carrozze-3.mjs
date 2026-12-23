// Two more working vehicles, pressed with the same tools (tools/pressa.mjs):
//   farm  the pickup of an orchard, early 1950s: round bonnet and wings, chrome bars, bed of planks
//   fire  the engine of a small fire company on the heavy chassis of the same maker: pump, hose, ladder, bell
// Units metres, y up, -z ahead, x right, ground at 0. Orchard, maker and village are invented.
import {curve} from './coach.mjs'
import {Mesh,grana,lerp,passo,piu,meno,cr,un,giro,rett,tondo,ellisse,stretto,via,linee,piano,lastra,cordone,mezzo,gira,porta,blocco,tornio,asta,tubo,dado,specchia,spezza,telaio,segno} from './pressa.mjs'
import {quota,angolare,vetro,passaruota,targa,gomma,cerchioCamion,proiettore} from './carrozze-1.mjs'
import {snella,ruotaVissuta} from './carrozze-11.mjs'
import * as MI from './minuti.mjs'
const {abs,sqrt,sin,cos,min,max,PI,hypot,floor,round,atan2}=Math
const DX=[1,0,0],SU=[0,1,0],DIETRO=[0,0,1],AVANTI=[0,0,-1],GIU=[0,-1,0]
// Where a rising or falling function reaches x between a and b.
const trova=(f,x,a,b)=>{const su=f(b)>f(a);for(let i=0;i<44;i++){const c=(a+b)/2;(f(c)<x)===su?a=c:b=c}return (a+b)/2}
// Lines in order, none closer than d to the one before.
const fila=(L,d=.004)=>[...L].sort((a,b)=>a-b).filter((v,i,A)=>!i||v-A[i-1]>d)
// An outline from u0 to u1 and from v0 to v1 with its points exactly on the lines inside: only then a reflection runs through to the edge.
const quadro=(us,vs,u0,u1,v0,v1,r=.004)=>{
  const U=fila(us).filter(u=>u>u0+.008&&u<u1-.008),V=fila(vs).filter(v=>v>v0+.008&&v<v1-.008)
  return giro([[u0,v0],...U.map(u=>[u,v0]),[u1,v0],...V.map(v=>[u1,v]),[u1,v1],...[...U].reverse().map(u=>[u,v1]),[u0,v1],...[...V].reverse().map(v=>[u0,v])],{r,max:9})
}
// A sheet as the place for letters: u the way one reads, v up, from the point a,b on T(a,b). s: 1 if a falls while one reads (right flank, front), else -1.
const foglio=(T,fuori,a,b,s)=>{let g=0;return (u,v)=>{g||=segno(T,a,b,fuori);const q=telaio(T,a-s*u,b+v,g);return {p:q.p,n:q.n}}}
// The end of a pipe: a wall with an edge, black inside.
const bocchetta=(m,p,d,r,mat=42)=>tornio(m,p,un(d),[{p:[[r,-.05],[r*1.004,-.004],[r*.985,.0004],[r*.93,.0012],[r*.88,-.001]],m:mat},{p:[[r*.88,-.001],[r*.87,-.046]],m:19},{p:[[r*.87,-.046],[0,-.046]],m:19}],{seg:MI.fine()?28:14})
// Lamp of those years: a chrome ring with three screws, a glass pressed in rings of prisms.
function vetroTondo(m,p,n,r,mm){
  const N=r>.045?7:5,q=[];for(let k=N;k>0;k--){const a=r*.955*k/N,h=.0150-.0080*(k/N)**2;q.push([a,h-.0008],[a-r*.955*.36/N,h+.0014],[a-r*.955*.80/N,h+.0002])}
  MI.alonePunto(m,p,n,r*1.2,{f:0,w:.014})
  tornio(m,p,n,[{p:[[r*1.2,-.003],[r*1.2,.005],[r*1.155,.0105],[r*1.06,.0118],[r*.99,.0095],[r*.965,.0050]],m:65},{p:MI.fine()?[...q,[0,.0168]]:[[r*.97,.0072],[r*.6,.0125],[0,.0155]],m:mm}],{seg:MI.fine()?40:20})
  if(r>.04)for(let k=0;k<3;k++){const R=MI.assi(n),a=2*PI*k/3+.5;MI.vite(m,MI.da(p,R,r*1.095*cos(a),r*1.095*sin(a),.0108),n,.0036,{mat:65,q:k})}
}
// A wing of those years: the sheet rises from the lip of the arch, rolls over the crest and goes down again inside.
// cresta: the crest in the side view [z,y,r] from front to back; every section stands on the ray from the wheel c to the crest.
function parafango(cresta,c,lip,xo,xi,r){
  const A=via(cresta,{max:.05}),S=angolare(q=>{const [z,y]=A.at(q),R=hypot(z-c[0],y-c[1]),x=xo(q/A.L);return [[lip,x-.006],[R-.004,x,r],[R+.004,(x+xi(q/A.L))/2,1.6],[R-.012,xi(q/A.L),.055],[R-.2,xi(q/A.L)-.012]]},A.L*.42,(a,x,q)=>{const [z,y]=A.at(q),R=hypot(z-c[0],y-c[1]);return [x,c[1]+(y-c[1])*a/R,c[0]+(z-c[0])*a/R]})
  return {S,A}
}
// A crate of slats, full of apples.
function cassetta(m,[x,y,z],ry,full,seme=1,mele=false){
  const R=gira(0,ry,0),P=(a,b,c)=>piu([x,y,z],porta(R,[a,b,c])),o={R,n:1}
  if(!mele){for(const s of [-1,1]){
    for(let k=0;k<3;k++){blocco(m,P(0,.040+k*.083,s*.15),[.232,.035,.006],.003,20,o);blocco(m,P(s*.222,.040+k*.083,0),[.006,.035,.144],.003,20,o)}
    for(const t of [-1,1])blocco(m,P(s*.21,.122,t*.138),[.010,.122,.010],.003,20,o)
    if(full){for(let k=0;k<3;k++)for(const e of [-1,1])for(const d of [-.014,.013])MI.rivetto(m,P(e*.211,.040+k*.083+d,s*.156),porta(R,[0,0,s]),.0026,{mat:42,ombra:false,seg:6})
      MI.scrivo(m,piano(P(0,.1235,s*.1562),porta(R,[1,0,0]),SU),'TANNERKILL',[0,0],.036,{m:63,dir:s,fuori:porta(R,[0,0,s]),penna:.19,passoL:.2,su:.0006})}
  }
  blocco(m,P(0,.012,0),[.22,.006,.145],.003,20,o);blocco(m,P(0,.165,0),[.214,.004,.142],.002,19,o);return}
  let q=seme*7919;const caso=()=>(q=(q*16807)%2147483647)/2147483647-.5
  const mela=(a,b,c,r)=>tornio(m,P(a,b,c),un([caso()*.8,1,caso()*.8]),[{p:full?[[r*.5,-r*.86],[r*.88,-r*.5],[r*1.0,r*.02],[r*.90,r*.5],[r*.62,r*.8],[r*.28,r*.84],[0,r*.62]]:[[r*.6,-r*.8],[r*.98,-r*.1],[r*.75,r*.65],[0,r*.78]],m:caso()>.36?64:16}],{seg:full?16:7})
  for(let i=0;i<5;i++)for(let k=0;k<3;k++)mela((i-2)*.083+caso()*.012,.208+caso()*.022,(k-1)*.087+caso()*.012,.039+caso()*.004)
  for(let i=0;i<4;i++)mela((i-1.5)*.095+caso()*.03,.262+caso()*.012,caso()*.11,.038)
}
// Steel wheel of the time: a pressed disc with eight holes, a chrome cap with the maker's red dot.
function cerchioFarm(m,{rim,hw}){
  const f=hw*.42,ri=rim-.010,rm=.169,F=curve([[0,f+.004],[.10,f+.004],[.118,f-.004],[.134,f-.005],[.152,f+.005],[.172,f+.003],[ri,f-.026]]),S=(u,v)=>[F(v),v*sin(u/rm),v*cos(u/rm)],a=PI/4*rm,vs=[.095,.106,.114,.122,.130,.138,.146,.154,.1615,.169,.1765,.184,ri],w=a/(grana.k<.8?4:9)
  for(let k=0;k<8;k++){const us=linee(k*a,k*a+a,w*grana.k*1.001);lastra(m,S,quadro(us,vs,k*a,k*a+a,.095,ri,0),{holes:[ellisse(k*a+a/2,rm,.0128,.0128,18)],fuori:DX,r:0,giu:.007,mf:15,us,vs,maglia:[w,.008]})} // eight equal pieces, a hole in each: the points lie on circles, so its highlight is a circle too
  tornio(m,[0,0,0],DX,[{p:[[ri+.001,f-.034],[ri+.002,hw*.62],[ri+.006,hw*.78],[rim-.001,hw*.86],[rim+.006,hw*.98],[rim+.013,hw*1.02],[rim+.0155,hw*.97],[rim+.013,hw*.9]],m:27}],{seg:grana.k>.8?108:48})
  tornio(m,[0,0,0],[-1,0,0],[{p:[[rim+.01,hw*.9],[rim-.004,hw*.84],[ri,hw*.6],[ri,-f+.034]],m:27}],{seg:48})
  tornio(m,[0,0,0],DX,[{p:[[.117,f-.008],[.1215,f+.006],[.119,f+.017],[.110,f+.0235],[.092,f+.028],[.060,f+.037],[.036,f+.0415]],m:65},{p:[[.036,f+.0415],[.033,f+.039],[.030,f+.0405]],m:65},{p:[[.030,f+.0405],[.018,f+.0435],[0,f+.0445]],m:16}],{seg:56});MI.tubazione(m,[[f-.012,.150,.032],[f+.012,.158,.034],[f+.026,.168,.036]],.0042,{mat:40,capi:null,seg:8,R:.01});tornio(m,[f+.026,.168,.036],un([.8,.6,.1]),[{p:[[.0056,-.004],[.0056,.006],[.004,.008],[0,.008]],m:51}],{seg:10})
  tornio(m,[0,0,0],DX,[{p:[[0,f-.035],[.176,f-.035]],m:19},{p:[[.176,f-.035],[.184,f-.045],[.184,f-.10]],m:19}],{seg:26})
}
// Head lamp in its pod on the wing, the small amber one below it. k: size.
function fanale(m,p,q,k){
  const P=v=>v.map(([r,h])=>[r*k,h*k])
  tornio(m,p,AVANTI,[{p:P([[.116,-.10],[.115,.02],[.111,.075],[.107,.092]]),m:0},{p:P([[.107,.092],[.1085,.101],[.105,.112],[.097,.1165],[.0905,.113],[.088,.105]]),m:65},],{seg:64});proiettore(m,[p[0],p[1],p[2]-.105*k],.088*k,{mat:55});for(const a of [.6,2.55,4.7])MI.vite(m,[p[0]+.1005*k*cos(a),p[1]+.1005*k*sin(a),p[2]-.1158*k],AVANTI,.0046*k,{mat:65,q:a})
  tornio(m,q,AVANTI,[{p:P([[.036,-.03],[.036,.008],[.033,.014],[.028,.012]]),m:65},{p:P([[.028,.012],[.022,.018],[.010,.022],[0,.0225]]),m:13}],{seg:30})
}
// The head of a Kinderhook truck: cab, bonnet, cowl and grille. Pickup and fire engine wear the same one, as the makers of those years did it:
// one cab for the light and the heavy trucks. tetto: finish of a roof in a second colour, barre: bars of the grille, porte: signs on the doors.
function testa(m,{full,fr,tetto=0,barre=5,porte,d=.055,P}){
  const {pezzo,mirror}=P,nomeK=(su,h,o)=>MI.parola(m,su,'KINDERHOOK',h,full?[[51,.075,.0004],[50,0,.0024]]:[[50,0,.0020]],{penna:.18,largo:1.15,...o}) // (satin letters on a dark edge: polished ones showed the dark wood and could not be read)
  // ---- cab: one skin like the real pressing. In plan the line PL from the middle of the tail to the middle of the screen,
  // drawn in towards the roof after the profile GU; the front leans back with the screen.
  const PL=via([[0,.735],[.838,.712,.17],[.846,.10,7],[.832,-.545,.13],[0,-.655]],{max:d}),H=PL.L
  const GU=via([[.806,.50],[.840,.90,.9],[.834,1.23,1.6],[.712,1.70,.20],[.30,1.824,1.8],[.03,1.824]],{max:d}),yg=quota(GU)
  const CU=(s,v)=>{let f=1,q=s;if(q<0){q=-q;f=-1}if(q>H){q=2*H-q;f=-f}const [px,pz0]=PL.at(q),[gx,y]=GU.at(v),ro=.34*passo(1.596,1.715,y),pz=pz0+.1322*(hypot(px,ro)-abs(px))*passo(-.42,-.54,pz0),k=gx/.84,t=(y-1.2)/.415,a=.15*(t<=0?0:t<.2?t*t/.4:t-.1)*min(1,k/.86),th=atan2((pz-.04)/.70,px/.84),e=passo(.86,.30,k);return [f*lerp(px,.87*cos(th),e)*k,y,.05+lerp(pz-.05,.72*sin(th)-.01,e)*k+a*passo(.35,-.42,pz)]} // (towards the crown the plan turns into an ellipse, else the corners would run up the roof as on a tent)
  const sL=z=>trova(q=>PL.at(q)[1],z,0,H),sF=x=>trova(q=>PL.at(q)[0],x,H*.8,H),sD=x=>trova(q=>PL.at(q)[0],x,0,H*.25)
  const L=(z,y)=>[sL(z),yg(y)],SL=(z,y)=>CU(sL(z),yg(y))
  const vs=fila([...GU.nodi,...[.6,.72,1.02,1.12,1.3,1.38,1.46,1.54].map(yg)],.012),us=fila([...PL.nodi,...linee(.05,H-.05,d)],.012)
  mirror(()=>{
    const [a,v0]=L(.447,.50),b=sL(-.462),vd=yg(1.609),vr=yg(1.636),vt=tetto?vr:GU.L,U=(p,q)=>us.filter(u=>u>p+.01&&u<q-.01),V=(p,q)=>vs.filter(v=>v>p+.01&&v<q-.01)
    const dietro=giro([[.048,yg(1.268)],[.43,yg(1.268)],[.43,yg(1.556)],[.048,yg(1.556)]],{r:.055}),davanti=giro([[H-.655,yg(1.272)],[H-.026,yg(1.272)],[H-.026,yg(1.572)],[H-.655,yg(1.572)]],{r:.045})
    const guscio=giro([[0,v0],...U(0,a).map(u=>[u,v0]),[a,v0],...V(v0,vd).map(v=>[a,v]),[a,vd,.055],...U(a+.06,b-.06).map(u=>[u,vd]),[b,vd,.055],...V(v0,vd).reverse().map(v=>[b,v]),[b,v0],...U(b,H).map(u=>[u,v0]),[H,v0],...V(v0,vt).map(v=>[H,v]),[H,vt],...U(0,H).reverse().map(u=>[u,vt]),[0,vt],...V(v0,vt).reverse().map(v=>[0,v])],{r:0,max:9})
    lastra(m,CU,guscio,{holes:[dietro,davanti],fuori:[.3,0,1],r:0,giu:0,us,vs,maglia:[.05,.05],freccia:fr})
    if(tetto){lastra(m,CU,quadro(us,vs,0,H,vr,GU.L,0),{fuori:SU,m:tetto,r:0,giu:0,us,vs,maglia:[.05,.05],freccia:fr});cordone(m,CU,us.concat(H).filter((u,i,A)=>!i||u>A[i-1]).map(u=>({p:[u,vr],n:[0,1]})),mezzo(.008,.007,4),65,{fuori:[.3,0,1],closed:false})}
    vetro(m,CU,dietro,{fuori:DIETRO,cordone:null});vetro(m,CU,davanti,{fuori:AVANTI,cordone:null});MI.guarnizione(m,CU,dietro,{fuori:DIETRO,k:1.1});MI.guarnizione(m,CU,davanti,{fuori:AVANTI,k:1.15,filo:65})
    // door in its opening, the edge of the opening goes in
    const buco=giro([[...L(.447,.50)],[...L(-.462,.50)],[b,vd,.055],[a,vd,.055]],{r:.012});cordone(m,CU,buco,[[0,0],[0,-.03]],0,{fuori:DX});if(full)cordone(m,CU,buco,[[-.0050,-.018],[-.0044,-.0100],[-.0014,-.0085],[.0006,-.0105]],40,{fuori:DX})
    const p0=sL(.442),p1=sL(-.457),porta_=giro([[p0,yg(.508)],...U(p0,p1).map(u=>[u,yg(.508)]),[p1,yg(.508)],...V(yg(.508),yg(1.604)-.05).map(v=>[p1,v]),[p1,yg(1.604),.052],[p0,yg(1.604),.052],...V(yg(.508),yg(1.604)-.05).reverse().map(v=>[p0,v])],{r:.02,max:.12})
    const fin=giro([[...L(.372,1.252)],[...L(-.386,1.252)],[...L(-.386,1.566)],[...L(.372,1.566)]],{r:.045})
    lastra(m,CU,porta_,{holes:[fin],fuori:DX,r:.0045,giu:.016,k:3,us,vs,maglia:[.09,.08],freccia:fr});vetro(m,CU,fin,{fuori:DX,cordone:null});MI.guarnizione(m,CU,fin,{fuori:DX,k:.95})
    lastra(m,CU,giro([[...L(.50,.505)],[...L(-.51,.505)],[...L(-.51,1.235)],[...L(.50,1.235)]],{r:.02}),{fuori:DX,w:-.03,r:0,giu:0,m:19,maglia:.3,vs})
    for(const [z0,z1,y0,y1] of [[.50,.395,1.2,1.62],[-.41,-.505,1.2,1.62],[.48,-.49,1.575,1.625]])lastra(m,CU,giro([[...L(z0,y0)],[...L(z1,y0)],[...L(z1,y1)],[...L(z0,y1)]],{r:.004}),{fuori:DX,w:-.024,r:0,giu:0,m:19,maglia:.3,vs})
    asta(m,SL(-.175,1.247),SL(-.175,1.570),.0058,65,{seg:8})
    // rain gutter, handle, hinges, mirror
    tubo(m,linee(-.43,.47,.09).reverse().map(z=>{const p=SL(z,1.634);return [p[0]+.006,p[1],p[2]]}),0,tetto,{su:SU,R:0,prof:[[-.012,-.004],[.008,-.004],[.011,.0],[.011,.007],[.007,.007],[.005,.001],[-.012,.001]]})
    {const [x,y]=SL(.335,1.075);tornio(m,[x-.002,y,.335],DX,[{p:[[.021,0],[.020,.006],[.013,.009],[.010,.012]],m:65}],{seg:24});MI.alonePunto(m,[x,y,.335],DX,.021,{f:0,w:.014});tubo(m,[[x+.004,y,.335],[x+.036,y,.335,.012],[x+.036,y+.002,.215]],0,65,{su:SU,prof:rett(-.007,-.0115,.007,.0115,.006)});MI.serratura(m,[x-.0005,y-.075,.335],DX,{r:.0095,mat:65})}
    for(const y of [.66,1.12]){const p=SL(-.4595,y),q=SL(-.4595,y+.03),r=SL(-.4595,y-.03);MI.cerniera(m,p,[1,0,-.06],{asse:un(meno(q,r)),h:.082,ala:.018,r:.0066,mat:0,nodi:3,viti:0,f:0})}
    pezzo('mirror*',()=>{blocco(m,SL(-.445,1.165),[.0045,.030,.013],.0035,65);for(const e of [-.018,.018])MI.vite(m,piu(SL(-.445,1.165+e),DX,.0045),DX,.0045,{mat:65,q:e*50});tubo(m,[[.832,1.165,-.445],[.90,1.21,-.43,.03],[.985,1.285,-.405]],.0075,65,{seg:10});blocco(m,[.988,1.288,-.418],[.011,.014,.012],.005,65);tornio(m,[1.0,1.30,-.405],DIETRO,[{p:[[0,-.038],[.030,-.032],[.054,-.014],[.064,.002],[.063,.010],[.058,.012]],m:65},{p:[[.058,.0095],[.03,.0100],[0,.0102]],m:5}],{seg:40})})
    // wipers: from the cowl over each pane
    MI.tergi(m,MI.onda(CU,()=>-.0045,AVANTI,[sF(.2),yg(1.4)]),{perno:[sF(.47),yg(1.252)],lama:[[sF(.075),yg(1.302)],[sF(.40),yg(1.302)]],fuori:AVANTI,k:.88})
  })
  lastra(m,(x,z)=>[x,1.8238,z],ellisse(0,.052,.034,.031,20),{m:tetto,r:0,giu:0});lastra(m,CU,rett(H-.012,yg(1.262),H+.012,yg(1.582),.006),{fuori:AVANTI,w:.005,r:.004,giu:.009,k:2,maglia:[.012,.06]});
  {const c=[.812,1.0,.60];tornio(m,[.832,1.02,.585],un([1,0,.28]),[{p:[[.042,-.006],[.042,.004],[.036,.008],[.034,.018],[.026,.022],[0,.023]],m:65}],{seg:32,forma:(a,h)=>h>.004&&h<.020?1+.02*sin(a*10):1})}
  // ---- bonnet: rolled over to both sides, its nose bends down to the grille; behind it the cowl on the same surface
  const AH=via([[-2.080,.795],[-1.935,1.085,.40],[-1.35,1.205,4],[-.52,1.238]],{max:d}),wh=q=>lerp(.93,1.03,passo(-.1,AH.L,q))
  const CF=angolare(q=>{const w=wh(q),d=.34+.05*passo(.5,AH.L,q);return [[-.545*w,-d],[-.514*w,-.095,.17],[-.28*w,-.010,1.3],[0,0,3],[.28*w,-.010,1.3],[.514*w,-.095,.17],[.545*w,-d]]},AH.L*.6,(x,h,q)=>{const [z,y]=AH.at(q),[a,b]=AH.at(q+1e-4),[c,d]=AH.at(q-1e-4),l=hypot(a-c,b-d)||1;return [x,y+h*(a-c)/l,z-h*(b-d)/l]})
  const qz=z=>trova(q=>AH.at(q)[0],z,0,AH.L),q1=qz(-.80),q2=qz(-.575),uh=fila([...CF.nodi,...linee(.04,CF.L-.04,d)],.010),vh=fila([...AH.nodi,...linee(.02,AH.L,d)],.010)
  lastra(m,CF,quadro(uh,vh,.002,CF.L-.002,.004,q1,.012),{r:.010,giu:.03,k:4,us:uh,vs:vh,maglia:[.05,.05],mf:0,freccia:fr})
  lastra(m,CF,quadro(uh,vh,.002,CF.L-.002,q1+.0055,q2),{r:.003,giu:.02,k:2,us:uh,vs:vh,maglia:[.06,.05],freccia:fr});lastra(m,CF,quadro(uh,vh,.02,CF.L-.02,q1-.05,q1+.05),{w:-.022,r:0,giu:0,m:19,us:uh,vs:vh,maglia:[.06,.05]})
  // air inlet of the cowl, name and strip on the bonnet's sides
  {const c=CF.L/2,q=qz(-.70);lastra(m,CF,rett(c-.17,q-.035,c+.17,q+.035,.02),{w:.0012,r:.001,giu:.002,k:1,m:19,maglia:.1});for(let k=0;k<(full?9:5);k++){const p=CF(c-.15+k*(full?.0375:.075),q);blocco(m,[p[0],p[1]+.003,p[2]],[.006,.003,.034],.002,0,{n:1})}cordone(m,CF,rett(c-.178,q-.043,c+.178,q+.043,.026),mezzo(.006,.005,4),0,{})}
  for(const s of [1,-1]){const T=(z,y)=>{const q=qz(z);return CF(CF.L/2+s*(CF.L/2-y),q)};nomeK(foglio(T,[s,0,0],-1.085,.180,s),.043,{passoL:.32});lastra(m,T,rett(-1.40,.134,-.89,.145,.005),{fuori:[s,0,0],w:.0045,r:.0035,giu:.007,k:2,m:65,maglia:[.06,.05]})}
  // ---- grille: chrome bars bent round the nose between the wings, a painted apron below, everything dark behind
  const yq=.530-(barre-5)*.0555,zb=x=>-2.118+.085*(x/.5)**2
  lastra(m,piano([0,0,-1.955],[1,0,0],SU),rett(-.50,yq-.04,.50,.80,.02),{fuori:AVANTI,r:0,giu:0,m:68,maglia:.3});pezzo('grille',()=>{for(let x=-.45;x<=.451;x+=full?.03:.06)blocco(m,[x,(yq+.77)/2,-1.975],[.0025,(.77-yq)/2,.012],.0015,2,{n:1,facce:'xXz'})
  for(let k=5-barre;k<5;k++){const y=.556+k*.0555,w=.528;tubo(m,linee(-w,w,.1).map(x=>[x,y,zb(x)]),0,65,{su:SU,R:0,prof:giro([[-.013,-.017],[.010,-.017],[.010,.017],[-.013,.017]],{r:.0095})})}
  for(const x of [-.30,0,.30])blocco(m,[x,(yq+.792)/2,zb(x)+.020],[.010,(.792-yq)/2,.010],.004,51,{n:1})})
  lastra(m,(x,y)=>[x,y,zb(x)-.004+.05*(.52-y)],rett(-.53,yq-.105,.53,yq,.012),{fuori:AVANTI,r:.005,giu:.02,maglia:[.09,.06]});nomeK(foglio((x,q)=>CF(trova(u=>CF(u,q)[0],x,CF.L*.2,CF.L*.8),q),[0,.5,-1],0,.075,1),.032,{passoL:.46,largo:1.2})
  porte?.(SL)
  return {SL,CU,L,H,yg,CF,AH,qz}
}
// ------------------------------------------------------------------ FARM
export function farm({lite=false}={}){
  grana.k=lite?.5:1;grana.pari=.0012;grana.fuga=19
  const m=new Mesh(),R=.368,HW=.085,ZA=-1.50,ZP=1.45,TR=.765,full=!lite,P=MI.pezzi(m),{pezzo,mirror}=P,parts={},fr=full?.0005:.002
  // sign on the doors
  const porte=SL=>{for(const s of [1,-1]){
    const T=(z,y)=>{const p=SL(z,y);return [s*p[0],p[1],p[2]]},sc_=(t,y,h,o)=>MI.parola(m,foglio(T,[s,0,0],-.055,y,s),t,h,full&&h>.04?[[63,.06,.0004,.07,-.07],[62,0,.0012]]:[[62,0,.0010]],{penna:.18,passoL:.24,...o})
    sc_('TANNERKILL',.988,.056);sc_('ORCHARD',.900,.060,{passoL:.42});sc_('APPLES - CIDER',.826,.032) // (clear of the door handle, as a sign painter would do it)
    const z=-.055,y=1.095,q={fuori:[s,0,0],w:.0011,r:0,giu:0,maglia:.1} // the apple over it
    lastra(m,T,giro([[z,y-.032],[z+.020,y-.043,.014],[z+.043,y-.008,.030],[z+.030,y+.032,.020],[z,y+.020,.008],[z-.030,y+.032,.020],[z-.043,y-.008,.030],[z-.020,y-.043,.014]],{r:.012}),{...q,m:16});lastra(m,T,giro([[z-.001,y+.026],[z-.006,y+.052,.016],[z-.034,y+.060],[z-.026,y+.034,.016]],{r:.002}),{...q,m:62})
  }}
  testa(m,{full,fr,porte,P})
  // ---- wings
  const fronte=parafango([[-2.095,.46],[-2.160,.72,.38],[-2.035,.985,.26],[-1.46,1.012,1.5],[-1.03,.855,.8],[-.62,.485,.5],[-.485,.432]],[ZA,R],.452,t=>.936-.035*(1-passo(0,.22,t))-.006*passo(.75,1,t),t=>lerp(.524,.585,t),.155)
  const coda=parafango([[.800,.432],[.905,.76,.42],[1.17,.995,.30],[1.56,1.005,.9],[1.93,.80,.45],[2.085,.46]],[ZP,R],.452,t=>.940-.012*passo(.8,1,t),t=>.669,.15) // (its inner edge ends between the two sheets of the bed's side; at .655 a strip of it came through inside)
  mirror(()=>{
    for(const {S,A} of [fronte,coda]){const u=fila([...S.nodi,...linee(.03,S.L-.03,.05)],.010),v=fila([...A.nodi,...linee(.02,A.L-.02,.05)],.010);lastra(m,S,quadro(u,v,0,S.L,0,A.L),{fuori:[.6,1,0],r:.006,giu:.02,k:3,us:u,vs:v,maglia:[.06,.05],freccia:fr})}
    for(const [z,x1,qa,qb] of [[ZA,.535,.948,.024],[ZP,.672,.966,.050]]){const a=[];for(let k=0;k<=12;k++){const q=PI*lerp(qa,qb,k/12);a.push([z+.450*cos(q),R+.450*sin(q),.3])}passaruota(m,via(a),.925,x1)}
    // lamp in its pod, park lamp below it
    pezzo('lampF*',()=>fanale(m,[.690,.800,-2.05],[.690,.605,-2.125],1))
    // running board: pressed edge, rubber with ribs; apron between it and the cab
    blocco(m,[.850,.418,.155],[.092,.014,.70],.010,0);blocco(m,[.935,.402,.155],[.008,.030,.70],.007,0);blocco(m,[.846,.4335,.155],[.074,.003,.66],.002,40,{n:1});if(full)for(const z of [-.44,.05,.55])for(const x of [.772,.920])MI.vite(m,[x,.4368,z],SU,.0048,{mat:36,q:z*9+x})
    for(let k=0;k<(full?9:5);k++)blocco(m,[.782+k*(full?.016:.032),.4372,.155],[.0034,.0022,.65],.0015,40,{n:1,facce:'xXY'})
    lastra(m,(z,y)=>[.768,y,z],rett(-.495,.40,.95,.53,.01),{fuori:DX,r:0,giu:0,maglia:.3});lastra(m,(z,y)=>[.532,y,z],rett(-1.055,.40,-.56,.97,.01),{fuori:DX,r:0,giu:0,maglia:.25});lastra(m,piano([0,0,-.495],DX,SU),rett(.52,.40,.77,.56,.01),{fuori:AVANTI,r:0,giu:0,dietro:0,maglia:.3})
  })
  // bumpers: a chrome blade with two horns, plates in the middle
  const lama_=giro([[-.012,-.064],[.002,-.064,.010],[.020,0,.11],[.002,.064,.010],[-.012,.064]],{r:.003}) // bowed: sky in its upper half, road in the lower one
  tubo(m,[[.915,.485,-2.05],[.850,.485,-2.235,.10],[.45,.485,-2.272,2],[0,.485,-2.283,3],[-.45,.485,-2.272,2],[-.850,.485,-2.235,.10],[-.915,.485,-2.05]],0,65,{su:SU,prof:lama_});tubo(m,[[-.880,.495,2.44],[-.815,.495,2.560,.09],[.815,.495,2.560,.09],[.880,.495,2.44]],0,65,{su:SU,prof:lama_})
  const schiena=rett(-.0135,-.059,-.004,.059,.002) // (only the face of a bumper is polished: chrome on its back mirrored the wood as a brown board under the bed)
  tubo(m,[[.9137,.485,-2.0538],[.850,.485,-2.235,.10],[.45,.485,-2.272,2],[0,.485,-2.283,3],[-.45,.485,-2.272,2],[-.850,.485,-2.235,.10],[-.9137,.485,-2.0538]],0,43,{su:SU,prof:schiena});tubo(m,[[-.8781,.495,2.4435],[-.815,.495,2.560,.09],[.815,.495,2.560,.09],[.8781,.495,2.4435]],0,43,{su:SU,prof:schiena})
  for(const s of [-1,1]){blocco(m,[s*.36,.500,-2.300],[.024,.092,.022],.021,65);blocco(m,[s*.45,.50,2.582],[.024,.085,.020],.0195,65);blocco(m,[s*.40,.465,-2.15],[.022,.022,.11],.008,43);blocco(m,[s*.40,.495,2.48],[.025,.03,.075],.008,43)
    for(const x of [.52,.745]){tornio(m,[s*x,.486,-2.2895+.0275*((x-.45)/.4)**2+(x>.6?.010:0)],un([s*.05,0,-1]),[{p:[[.0165,-.012],[.0165,.002],[.0135,.0062],[.006,.0082],[0,.0085]],m:65}],{seg:20})};tornio(m,[s*.66,.496,2.5785],DIETRO,[{p:[[.0165,-.012],[.0165,.002],[.0135,.0062],[.006,.0082],[0,.0085]],m:65}],{seg:20})}
  pezzo('plateF',()=>targa(m,[0,.500,-2.322],-1));blocco(m,[0,.622,2.535],[.03,.03,.02],.006,43);pezzo('plateR',()=>{targa(m,[0,.618,2.558],1);blocco(m,[0,.712,2.545],[.035,.012,.028],.008,65);tornio(m,[0,.6995,2.552],[0,-1,.2],[{p:[[.020,0],[.018,.003],[0,.004]],m:10}],{seg:14})})
  // ---- bed: sides with rolled rail and stake pockets, planks with steel strips between them
  const y0=.665,y1=1.075,z0=.792,z1=2.445,xb=.668,zc=(z0+z1)/2,lz=(z1-z0)/2
  mirror(()=>{
    lastra(m,(z,y)=>[xb-.005*passo(.80,.83,y)*(1-passo(.95,.98,y)),y,z],rett(z0,y0,z1,y1,.004),{fuori:DX,r:.002,giu:.008,maglia:[.2,.1],vs:[.72,.80,.81,.82,.83,.89,.95,.96,.97,.98,1.03]});lastra(m,(z,y)=>[xb-.016,y,z],rett(z0,y0,z1,y1,.004),{fuori:[-1,0,0],r:0,giu:0,maglia:.25})
    asta(m,[xb+.010,y1+.010,z0-.012],[xb+.010,y1+.010,z1+.012],.0255,0,{seg:20});for(const [z,a] of [[z0+.045,y0],[zc-.05,.86],[z1-.045,y0]]){blocco(m,[xb+.013,(a+y1)/2,z],[.018,(y1-a)/2-.004,.034],.009,0,{facce:'XyzZ'});if(full)for(const e of [a+.045,y1-.055])MI.bullone(m,[xb+.031,e,z],DX,.0125,{mat:36,f:0,gira:z*7+e})}
    blocco(m,[xb-.02,(y0+y1)/2,z1-.012],[.026,(y1-y0)/2,.014],.006,0)
    // tail lamp on its stalk, reflector, chain of the tailgate
    pezzo('lampR*',()=>{tubo(m,[[.660,.640,2.36],[.735,.640,2.40,.03],[.748,.640,2.455]],.013,43,{seg:12});tornio(m,[.748,.640,2.50],DIETRO,[{p:[[.018,-.070],[.040,-.052],[.052,-.022],[.0545,.0],[.0535,.0055],[.0495,.0085],[.0462,.0060],[.0455,.002]],m:65},{p:full?[[.0452,.0045],[.0420,.0082],[.0385,.0068],[.0352,.0112],[.0318,.0098],[.0285,.0140],[.0250,.0126]]:[[.0455,.005],[.040,.012],[.025,.0126]],m:9},{p:full?[[.0250,.0126],[.0215,.0166],[.0180,.0150],[.0145,.0186],[.0110,.0172],[.006,.0196],[0,.0202]]:[[.025,.0126],[.014,.0205],[0,.0215]],m:8}],{seg:48});if(full)for(let k=0;k<3;k++){const q=2*PI*k/3+.5;MI.vite(m,[.748+.0505*cos(q),.640+.0505*sin(q),2.5078],DIETRO,.0032,{mat:65,q:k})}})
    tornio(m,[.560,.590,2.470],DIETRO,[{p:[[.028,-.012],[.028,.003],[.025,.005]],m:65},{p:[[.025,.005],[.012,.008],[0,.0085]],m:7}],{seg:24});blocco(m,[.56,.60,2.45],[.012,.05,.008],.003,43)
    if(full)MI.catena(m,MI.pende([xb-.006,y1-.012,z1+.050],[xb-.040,.905,z1+.034],.016,8),{filo:.0034,passo:.024,mat:36});for(const p of [[xb-.006,y1-.012,z1+.046],[xb-.040,.905,z1+.030]])tornio(m,p,DIETRO,[{p:[[.012,-.02],[.012,.001],[.0085,.0055],[0,.0062]],m:36}],{seg:12})
  })
  lastra(m,piano([0,0,z0],[1,0,0],SU),rett(-xb,y0,xb,y1,.004),{fuori:AVANTI,r:.002,giu:.008,m:43,maglia:.2});lastra(m,piano([0,0,z0+.016],[1,0,0],SU),rett(-xb,y0,xb,y1,.004),{fuori:DIETRO,r:0,giu:0,maglia:.25});asta(m,[-xb,y1+.010,z0],[xb,y1+.010,z0],.0255,0,{seg:20})
  for(let k=0;k<8;k++){const x=(k-3.5)*.164;pezzo('board#',()=>blocco(m,[x,.700,zc],[.0765,.011,lz-.01],.003,41,{n:1}));if(k<7){blocco(m,[x+.082,.7125,zc],[.0125,.0028,lz-.012],.002,30,{n:1,facce:'xXY'});if(full)for(let j=0;j<6;j++)tornio(m,[x+.082,.7152,z0+.10+j*.29],SU,[{p:[[.0075,0],[.006,.003],[0,.004]],m:36}],{seg:10})}}
  // tailgate: field pressed in, the maker's letters, rolled rim
  const tg=piano([0,0,z1+.0135],[1,0,0],SU)
  lastra(m,piano([0,0,z1+.022],[1,0,0],SU),rett(-.648,y0+.004,.648,y1-.012,.010),{holes:[rett(-.604,.714,.604,1.018,.022)],fuori:DIETRO,r:.0045,giu:.0095,mf:0,maglia:[.2,.1]});lastra(m,tg,rett(-.61,.708,.61,1.024,.02),{fuori:DIETRO,r:0,giu:0,maglia:[.2,.1]});lastra(m,piano([0,0,z1+.004],[1,0,0],SU),rett(-.645,y0+.004,.645,y1-.012,.004),{fuori:AVANTI,r:0,giu:0,maglia:.3})
  asta(m,[-.652,y1+.004,z1+.025],[.652,y1+.004,z1+.025],.021,0,{seg:18});MI.parola(m,(u,v)=>({p:[u,.866+v,z1+.0135],n:DIETRO}),'KINDERHOOK',.120,full?[[63,.035,.0004,.045,-.045],[27,0,.0014]]:[[27,0,.0014]],{penna:.19,passoL:.22,largo:.92,passo:.2})
  for(const s of [-1,1]){MI.cerniera(m,[s*.40,y0+.002,z1+.024],DIETRO,{asse:DX,h:.11,ala:.030,r:.0085,mat:0,viti:2,f:0});blocco(m,[s*.640,.985,z1+.032],[.011,.030,.007],.003,36,{n:2});MI.bullone(m,[s*.640,.985,z1+.039],DIETRO,.013,{mat:36,f:null})}
  // the load
  const casse=[[-.415,1.005,.03,3],[.085,1.010,-.05,5],[.445,1.12,PI/2+.04,9],[-.40,1.345,-.06,11]];for(const [x,z,r,s] of casse)pezzo('crate#',()=>cassetta(m,[x,.7115,z],r,full,s))
  pezzo('apples',()=>{for(const [x,z,r,s] of casse)cassetta(m,[x,.7115,z],r,full,s,true)})
  // ---- below: frame, axles on leaves, engine pan, exhaust, floors
  mirror(()=>{
    blocco(m,[.40,.535,.215],[.028,.055,2.125],.010,43);if(full)for(let z=-1.75;z<2.3;z+=.31)MI.rivetto(m,[.4282,.535+(round(z*10)%2?.03:-.03),z],DX,.0085,{mat:43,ombra:false})
    MI.balestra(m,{x:.47,z:ZA,y:.405,L:.46,h:.055,n:4,w:.024,t:.0075,asse:.355,ra:.030,telaioY:.55});MI.balestra(m,{x:.47,z:ZP,y:.425,L:.58,h:.060,n:6,w:.026,t:.0080,asse:R,ra:.042,telaioY:.56})
    asta(m,[.52,.38,ZA+.10],[.47,.50,ZA+.11],.024,51,{seg:14});asta(m,[.47,.49,ZA+.11],[.465,.62,ZA+.115],.0095,47,{seg:10});asta(m,[.52,.38,ZP+.10],[.455,.50,ZP+.12],.024,51,{seg:14});asta(m,[.46,.49,ZP+.12],[.45,.63,ZP+.125],.0095,47,{seg:10})
    for(const z of [ZA,ZP])tornio(m,[TR-.075,R,z],[-1,0,0],[{p:[[.150,-.04],[.152,.004],[.146,.012],[.080,.018],[.045,.034],[0,.036]],m:34}],{seg:28})
  })
  asta(m,[-.70,.355,ZA],[.70,.355,ZA],.03,34);asta(m,[-.70,R,ZP],[.70,R,ZP],.042,34,{seg:20});tornio(m,[0,R,ZP],DIETRO,[{p:[[.05,-.16],[.10,-.13],[.135,-.05],[.138,.050],[.138,.062]],m:34},{p:[[.138,.062],[.118,.066],[.108,.090],[.070,.118],[0,.128]],m:34}],{seg:30});if(full)for(let k=0;k<10;k++){const q=2*PI*k/10;MI.bullone(m,[.127*cos(q),R+.127*sin(q),ZP+.063],DIETRO,.014,{mat:34,rond:false,gira:q})}asta(m,[0,.37,ZP-.15],[0,.44,-.55],.032,43);tornio(m,[0,.372,ZP-.17],DIETRO,[{p:[[.05,-.05],[.052,-.02],[.052,.02],[.05,.05]],m:34}],{seg:18})
  for(const z of [-1.9,-.7,.2,1.0,2.2])blocco(m,[0,.535,z],[.38,.04,.025],.008,43,{n:1,facce:'yzZ'});blocco(m,[0,.44,-1.25],[.15,.11,.36],.05,34);blocco(m,[0,.42,-.62],[.13,.10,.26],.05,34)
  for(const [y,a,b,x] of [[.485,-.60,.76,.79],[.60,-1.98,-.55,.50],[.655,.78,2.44,.66]])lastra(m,(X,z)=>[X,y,z],rett(-x,a,x,b,.02),{fuori:GIU,r:0,giu:0,m:19,maglia:.4});for(let k=0;k<5;k++)blocco(m,[0,.638,.95+k*.33],[.64,.022,.028],.006,41,{n:1,facce:'xXyzZ'})
  tubo(m,[[-.22,.36,-1.1],[-.24,.32,-.5,.1],[-.27,.31,.5,.1],[-.27,.31,.62]],.022,42,{seg:14});asta(m,[-.27,.315,.60],[-.27,.315,1.02],.062,42,{seg:24});for(const z of [.612,1.008])tornio(m,[-.27,.315,z],DIETRO,[{p:[[.062,-.008],[.0655,-.005],[.0655,.005],[.062,.008]],m:42}],{seg:24})
  pezzo('tipL',()=>{tubo(m,[[-.27,.32,1.0],[-.29,.46,1.45,.12],[-.54,.42,1.98,.12],[-.5585,.3785,2.455]],.021,42,{seg:14});bocchetta(m,[-.560,.3743,2.503],[-.0014,-.0042,.048],.021)})
  // ---- wheels
  const ruota=new Mesh();gomma(ruota,{R,rim:.2032,hw:HW,tipo:'strada',seg:lite?48:108,scrive:['CATSKILL CORD','6.00-16 6 PLY']});cerchioFarm(ruota,{rim:.2032,hw:HW})
  const pezzi={muso:[0,-9,9,-9,.60,-9,-2.19],coda:[0,-9,9,-9,.73,2.53,9],cofano:[0,-9,.557,.793,1.3,-2.095,-.803,-.045,-.80],baule:[0,-9,.655,.655,1.105,2.4485,2.53],portaL:[-1,.62,9,.503,1.608,-.462,.447],portaR:[1,.62,9,.503,1.608,-.462,.447],parafL:[-1,.512,.96,.395,1.03,-2.19,-.5465],parafR:[1,.512,.96,.395,1.03,-2.19,-.5465]}
  Object.assign(parts,P.parti());spezza(m,Object.values(pezzi));rifinisci(m,parts,[ruota],lite)
  const s2=[-1,1];MI.vissuto(m,{ruote:[[TR,ZA,R],[TR,ZP,R]],sporco:.34,eta:.12,alto:.34,coperchi:s2.map(s=>[s*.690,.800,-2.155,.088,.26]),colature:[...s2.flatMap(s=>[[[s*.68,.68,.80],[s*.68,.68,2.44],.05,.30],[[s*.95,.40,-.5],[s*.95,.40,.80],.03,.34],[[s*.84,.52,-.46],[s*.84,.52,.44],.05,.22]]),[[-.62,.70,2.468],[.62,.70,2.468],.04,.34]],extra:(x,y,z,n,mat,o)=>{
    if(mat===1){o.F=n[2]<-.6?.06:.09;o.U=0}if(mat===20)o.U=.1;if(mat===16||mat===64||mat===62&&y<1.2&&z>.7){o.U=0;o.F*=.35}if(mat===41){o.U=.3;o.F*=.7}if(mat===36)o.U=.10+.4*o.U;if(mat===42)o.U=max(o.U,.55);if(mat===34)o.U=max(o.U,.32);if(mat===65)o.U=.10+.5*o.U;if(mat===30)o.U=.35;if(mat===47||mat===5)o.U*=y>.86?0:.3;if(mat===27)o.U*=.5;if(z>2.4&&y<1.1)o.F+=.16*passo(1.1,.6,y);if(mat===0&&z>.78&&y>1.05&&y<1.12)o.U+=.16}})
  ruotaVissuta(ruota,{R,rim:.2032,sporco:.42,eta:.16,bullonata:.12})
  grana.pari=grana.fuga=0
  return {body:m,wheel:ruota,header:[TR,R,R,ZP,ZA,2.46],rim:[.2032,HW,8],
    shapes:{cabin:{roof:1.79,lip:1.62,glass:-.60,cowl:1.24,start:-.43,end:.64,hatch:.71,shoulder:3.4},housing:[.58,.69,.91,-2.185,-2.03],glass:[1.24,1.58,.72,1.1,.4],mirrorsAt:[-.47,-.35],
      luogo:[1.24,.42,.60,-.50,1.76,.76],tergi:[[.445,1.252,-.62,.30,-1.36,.10,1],[-.445,1.252,-.62,.30,1.36,-.10,-1]],pezzi,...lite?{}:{parts}}}
}
// Shade by rays, then the thinning: the same end for both.
function rifinisci(m,parts,ruote,lite){
  if(grana.bozza){for(const w of [m,...ruote])MI.senzaRaggi(w);return}
  MI.buiare(m,{raggi:lite?24:36,taglia:lite?[.25,.16]:[.10,.045],parts});(m.fermi??=[]).push(...MI.orliVivi(m,lite?.0012:.00025));snella(m,parts,lite);for(const w of ruote)MI.buiare(w,{suolo:false,cielo:false,lungo:.35,raggi:24})
}
// ------------------------------------------------------------------ FIRE
// A mesh of its own, k times as large, set down at p.
const posa=(m,o,k,p)=>{const b=m.count;for(let i=0;i<o.count;i++){const j=m.vert([p[0]+o.pos[i*3]*k,p[1]+o.pos[i*3+1]*k,p[2]+o.pos[i*3+2]*k],[o.nor[i*3],o.nor[i*3+1],o.nor[i*3+2]],o.mat[i]);m.occ[j]=o.occ[i]}for(const i of o.idx)m.idx.push(i+b);if(o.fermi)(m.fermi??=[]).push(...o.fermi.map(([x,y])=>[x+b,y+b]));return b}
// Gold leaf as a sign painter lays it: a black shade to the lower right, a thin black outline, the leaf. The line round a panel: a broad one and a hair line inside it.
const oro=(m,su,testo,h,o)=>MI.parola(m,su,testo,h,!MI.fine()?[[31,0,.0014]]:h>.05?[[63,.05,.0004,.085,-.085],[63,.085,.0009],[31,0,.0016]]:[[63,.10,.0005],[31,0,.0014]],{penna:.18,passoL:.24,passo:.06,...o})
const filo=(m,S,ring,fuori,w=.0034)=>{const da=m.count;cordone(m,S,ring,[[-w,.0010],[w,.0010]],31,{fuori});if(MI.fine())cordone(m,S,stretto(ring,.0125),[[-.0011,.0009],[.0011,.0009]],31,{fuori});(m.fermi??=[]).push([da,m.count])} // (its bends stay: thinned, the two lines ran together into a golden wedge)
// Hose as it lies in the bed: flat lengths of canvas, folded at the tail one on the other, every second fold a hand further in. Each fold is a cushion, not a pipe:
// flat above and below, round at the nose, thinner towards the woven edges. n stacks from x0 to x1, z1: the tail.
function manichette(m,x0,x1,n,y0,strati,z0,z1,mat,seme){
  const R=MI.caso(seme),caso=()=>R()-.5,w=(x1-x0)/n,h=.0272,fin=MI.fine(),N=fin?8:4,X=fin?[-1,-.965,-.84,-.45,.45,.84,.965,1]:[-1,-.8,.8,1]
  const striscia=(righe)=>{for(let g=0;g<righe.length-1;g++)for(let j=0;j<X.length-1;j++){const [a,b,c,d]=[righe[g][j],righe[g][j+1],righe[g+1][j+1],righe[g+1][j]];m.idx.push(a,b,c,a,c,d)}}
  for(let i=0;i<n;i++){
    const c=x0+w*(i+.5),lar=w/2-.0012;let cima=y0
    for(let j=0;j<strati;j++){
      const y=y0+h*(j+.5),dentro=(j+i)%2?.009+.007*R():.002+.006*R(),z=z1-dentro,sag=caso()*.0026,storto=caso()*.012,e=.0140+.003*R(),g0=caso()*.008,righe=[];cima=y+h*.5
      const bordo=q=>sqrt(max(0,1-abs(q)**7)) // half thickness across the width
      for(let g=-1;g<=N+1;g++){const dietro=g<0||g>N?.055:0,t=PI*(min(N,max(0,g))/N-.5),c_=cos(t),s_=sin(t),cz=Math.sign(c_)*abs(c_)**.72,cy=Math.sign(s_)*abs(s_)**.80;righe.push(X.map(q=>{const k=.12+.88*bordo(q),r=h*.515*k;return m.vert([c+q*lar,y+sag*(1-q*q)+r*cy+q*g0*.12,z-dietro+e*cz*(.35+.65*k)+storto*q*.35],un([abs(q)>.9?Math.sign(q)*(abs(q)-.88)*7:0,s_,c_*1.15]),mat)}))}
      striscia(righe)
    }
    // the length on top runs forward in shallow waves
    const M=fin?18:6,f=R()*6.3,righe=[];for(let g=0;g<=M;g++){const z=lerp(z1-.030,z0,g/M),d=.0045*sin(g*1.15+f)+.0030*sin(g*2.7+2*f)+.004;righe.push(X.map(q=>m.vert([c+q*lar+.004*sin(g*.7+f),cima+d*min(1,g*.6)-(abs(q)>.9?.0075*(abs(q)-.9)*10:0),z],un([abs(q)>.9?Math.sign(q)*(abs(q)-.88)*6:0,1,0]),mat)))}
    striscia(righe)
  }
}
// Fittings of the pump panel, all looking out to the right. An outlet: flange with its bolts, valve body of brass, cap with lugs, the cap on its chain.
function bocca(m,[x,y,z],r,cap=65){
  const f=MI.fine();tornio(m,[x,y,z],DX,[{p:[[r*1.38,0],[r*1.38,.007],[r*1.30,.0105],[r*1.02,.0110]],m:65},{p:[[r*.96,.010],[r*.93,.030],[r*.98,.044],[r*1.02,.052]],m:39}],{seg:f?40:18})
  tornio(m,[x,y,z],DX,[{p:[[r*1.02,.050],[r*1.13,.054],[r*1.15,.060],[r*1.15,.082],[r*1.11,.091],[r*.98,.0965],[r*.92,.0940],[r*.55,.0985],[r*.50,.1025],[0,.1035]],m:cap}],{seg:f?48:18,forma:(a,h)=>f&&h>.058&&h<.084?1+.010*cos(a*28):1})
  for(let k=0;k<3;k++){const q=PI/2+2*PI*k/3;blocco(m,[x+.071,y+r*1.25*sin(q),z+r*1.25*cos(q)],[.0105,r*.19,r*.15],.004,cap,{n:2,R:gira(PI/2-q,0,0)})}
  if(f){for(let k=0;k<6;k++){const q=2*PI*(k+.5)/6;MI.bullone(m,[x+.0080,y+r*1.24*sin(q),z+r*1.24*cos(q)],DX,r>.06?.0125:.0085,{mat:36,rond:false,gira:q})}
    if(r>.03)MI.catena(m,MI.pende([x+.088,y-r*.5,z+r*.92],[x+.004,y-r*1.75,z+r*1.30],.012,6),{filo:.0013,passo:.0090,mat:47,seg:4})}
}
// A gauge: chrome bezel, white dial with its scale, red sector, a needle under the glass.
function orologio(m,[x,y,z],r,q){
  tornio(m,[x,y,z],DX,[{p:[[r*1.18,0],[r*1.20,.010],[r*1.15,.0190],[r*1.06,.0215],[r*.98,.0190],[r*.95,.0125]],m:65},{p:[[r*.955,.0125],[0,.0125]],m:27}],{seg:MI.fine()?40:18})
  if(!MI.fine())return
  const P=(a,b)=>[x+.0129,y+a,z+b],tacca=(t,r0,r1,w,mat)=>{const c=cos(t),s=sin(t),v=[[r0,-w],[r1,-w],[r1,w],[r0,w]].map(([e,d])=>m.vert(P(e*c-d*s,e*s+d*c),DX,mat));m.idx.push(v[0],v[1],v[2],v[0],v[2],v[3])}
  const da0=m.count;for(let k=0;k<=20;k++){const t=-2.36+4.72*k/20;tacca(t,r*(k%5?.80:.70),r*.90,k%5?.00035:.0008,63)}for(let k=0;k<7;k++)tacca(1.60+.76*k/7+.05,r*.62,r*.67,r*.037,16)
  for(let k=0;k<4;k++)tacca(PI+.0+(k-1.5)*.16,r*.42,r*.49,r*.026,63);const c=cos(q),s=sin(q),n=[[-.20,-.022],[.74,-.006],[.74,.006],[-.20,.022]].map(([e,d])=>m.vert([x+.0145,y+r*(e*c-d*s),z+r*(e*s+d*c)],DX,63));m.idx.push(n[0],n[1],n[2],n[0],n[2],n[3]);(m.fermi??=[]).push([da0,m.count])
  tornio(m,[x+.0125,y,z],DX,[{p:[[r*.11,0],[r*.10,.003],[0,.0036]],m:63}],{seg:14});for(const e of [.7,2.8,4.9])MI.vite(m,[x+.0202,y+r*1.075*cos(e),z+r*1.075*sin(e)],DX,.0024,{mat:65,q:e})
}
// Pull handle of a valve: rod in its bushing, a knob of black bakelite or red.
const leva=(m,[x,y,z],mat=2,l=.052)=>{tornio(m,[x,y,z],DX,[{p:[[.0125,0],[.0125,.005],[.0085,.008],[.0075,.010]],m:65}],{seg:16});asta(m,[x+.004,y,z],[x+l,y,z],.0048,47,{seg:10});tornio(m,[x+l-.004,y,z],DX,[{p:[[.0075,0],[.0100,.004],[.0165,.012],[.0185,.020],[.0165,.028],[.0095,.033],[0,.034]],m:mat}],{seg:MI.fine()?22:10})}
// Fire extinguisher in its bracket on the step board.
function estintore(m,[x,y,z]){
  const r=.0635,l=.40;tornio(m,[x,y,z],SU,[{p:[[0,.004],[r*.9,.004],[r*.98,.010],[r,.022],[r,l*.5],[r,l],[r*.94,l+.030],[r*.70,l+.052],[r*.34,l+.062],[r*.30,l+.070]],m:16}],{seg:36});tornio(m,[x,y+l+.066,z],SU,[{p:[[.021,0],[.021,.012],[.016,.018],[.016,.040],[.012,.046],[0,.047]],m:39}],{seg:20})
  tubo(m,[[x+.012,y+l+.098,z],[x+.030,y+l+.118,z+.010],[x+.085,y+l+.122,z+.030]],0,47,{su:SU,R:.012,prof:rett(-.009,-.0016,.009,.0016,.001)});tubo(m,[[x+.012,y+l+.090,z],[x+.075,y+l+.094,z+.030]],0,47,{su:SU,R:0,prof:rett(-.008,-.0014,.008,.0014,.001)})
  tubo(m,[[x-.010,y+l+.095,z],[x-.040,y+l+.095,z+.028,.02],[x-.030,y+l-.02,z+.062,.05],[x-.022,y+.16,z+.064]],.0085,40,{seg:10});tornio(m,[x+.004,y+l+.094,z-.012],AVANTI,[{p:[[.014,0],[.014,.008],[.012,.010],[0,.0102]],m:65}],{seg:18})
  for(const h of [.10,.31]){tornio(m,[x,y+h,z],SU,[{p:[[r+.0004,-.012],[r+.0024,-.011],[r+.0024,.011],[r+.0004,.012]],m:47}],{seg:36});blocco(m,[x+r+.008,y+h,z],[.010,.010,.007],.002,47,{n:1})}
  const S=(u,v)=>[x+(r+.0008)*cos(u/r),y+.205+v,z-(r+.0008)*sin(u/r)];lastra(m,S,rett(-.052,-.045,.052,.045,.004),{fuori:DX,r:0,giu:0,m:62,maglia:.012});if(MI.fine()){MI.parola(m,(u,v)=>{const q=(u)/r;return {p:[x+(r+.0010)*cos(q),y+.232+v,z-(r+.0010)*sin(q)],n:[cos(q),0,-sin(q)]}},'FIRE',.020,[[16,0,.0003]],{penna:.2,passo:.01});for(let k=0;k<4;k++){const q=.05,v=y+.212-k*.011;const i=[-1,1].flatMap(s=>[-1,1].map(d=>m.vert([x+(r+.0016),v+d*.0022,z+s*(.030-.004*(k%2))],DX,63)));m.idx.push(i[0],i[1],i[3],i[0],i[3],i[2])}}
}
export function fire({lite=false}={}){
  grana.k=lite?.5:1;grana.pari=.0012;grana.fuga=19
  const m=new Mesh(),R=.48,HW=.105,ZA=-2.15,ZP=1.92,TA=.90,TP=.865,K=1.14,DY=.28,DZ=-.42,full=!lite,P=MI.pezzi(m),{pezzo,mirror}=P,parts={},fr=full?.0006:.002
  // ---- the head, as on the pickup and an eighth larger; roof white, two bars more
  const testa_=new Mesh(),PT=MI.pezzi(testa_)
  testa(testa_,{P:PT,full,fr:full?.0012:.0024,tetto:27,barre:7,d:.068,porte:SL=>{for(const s of [1,-1]){
    const T=(z,y)=>{const p=SL(z,y);return [s*p[0],p[1],p[2]]},f=[s,0,0]
    oro(testa_,foglio(T,f,-.055,.984,s),'TANNERKILL',.054);oro(testa_,foglio(T,f,-.055,.900,s),'FIRE COMPANY',.043);oro(testa_,foglio(T,f,-.045,.752,s),'NO. 1',.108,{passoL:.2});filo(testa_,T,giro([[.405,.560],[-.425,.560],[-.425,1.195],[.405,1.195]],{r:.06}),f)
  }}});{const b=posa(m,testa_,K,[0,DY,DZ]);for(const [k,[x,y]] of Object.entries(PT.parti()))parts[k]=[x+b,y+b]}
  // ---- wings, step boards of tread plate
  const fronte=parafango([[-2.86,.70],[-2.965,.98,.42],[-2.80,1.315,.28],[-2.13,1.365,1.9],[-1.55,1.15,.95],[-1.06,.70,.55],[-.90,.63]],[ZA,R],.585,t=>1.095-.045*(1-passo(0,.2,t))-.01*passo(.75,1,t),t=>lerp(.605,.69,t),.17)
  mirror(()=>{
    {const {S,A}=fronte,u=fila([...S.nodi,...linee(.03,S.L-.03,.075)],.012),v=fila([...A.nodi.filter((_,i)=>i%2===0),...linee(.02,A.L-.02,.075)],.020);lastra(m,S,quadro(u,v,0,S.L,0,A.L),{fuori:[.6,1,0],r:.007,giu:.022,k:3,us:u,vs:v,maglia:[.07,.07],freccia:full?.0014:.0025})}
    for(const [z,x1,r,qa,qb] of [[ZA,.585,.583,.900,.040],[ZP,.575,.578,.925,.075]]){const a=[];for(let k=0;k<=12;k++){const q=PI*lerp(qa,qb,k/12);a.push([z+r*cos(q),R+r*sin(q),.4])}passaruota(m,via(a),1.085,x1)}
    pezzo('lampF*',()=>fanale(m,[.835,1.125,-2.825],[.835,.885,-2.925],K))
    blocco(m,[.985,.575,-.24],[.125,.012,.675],.006,33);blocco(m,[1.104,.562,-.24],[.007,.030,.675],.005,33);MI.mandorle(m,(x,z)=>[x,.5872,z],.875,1.09,-.90,.42,{p:full?.034:.09});if(full)for(const z of [-.85,-.24,.38])MI.bullone(m,[1.1115,.556,z],DX,.013,{mat:36,f:33,gira:z})
    lastra(m,(z,y)=>[.872,y,z],rett(-.875,.54,.46,.90,.01),{fuori:DX,r:0,giu:0,maglia:.3});{const S=(z,y)=>[lerp(.578,.632,min(1,(z+2.79)/1.45))-.014,y,z];lastra(m,S,rett(-1.56,.60,-.86,1.36,.01),{fuori:DX,r:0,giu:0,maglia:.25});lastra(m,S,rett(-2.54,1.045,-1.55,1.30,.01),{fuori:DX,r:0,giu:0,maglia:.25})}lastra(m,piano([0,0,-.875],DX,SU),rett(.60,.55,.885,.94,.01),{fuori:AVANTI,r:0,giu:0,dietro:0,maglia:.3})
    tubo(m,[[.945,1.02,.255],[1.005,1.02,.255,.03],[.985,1.66,.255,.03],[.915,1.66,.255]],.0125,65,{seg:14});for(const [x,y] of [[.940,1.02],[.916,1.66]]){tornio(m,[x,y,.255],DX,[{p:[[.026,0],[.026,.005],[.020,.010],[.0135,.012]],m:65}],{seg:20});if(full)for(const q of [.6,2.7,4.8])MI.vite(m,[x+.0065,y+.0205*cos(q),.255+.0205*sin(q)],DX,.0034,{mat:65,q})}
  })
  // ---- bumper with its deck: bell on the right, siren on the left
  const lama_=giro([[-.015,-.082],[.003,-.082,.013],[.025,0,.15],[.003,.082,.013],[-.015,.082]],{r:.004})
  tubo(m,[[1.115,.655,-2.86],[1.045,.655,-3.09,.12],[.55,.655,-3.135,2.4],[0,.655,-3.147,3.6],[-.55,.655,-3.135,2.4],[-1.045,.655,-3.09,.12],[-1.115,.655,-2.86]],0,65,{su:SU,prof:lama_});tubo(m,[[1.1138,.655,-2.8638],[1.045,.655,-3.09,.12],[.55,.655,-3.135,2.4],[0,.655,-3.147,3.6],[-.55,.655,-3.135,2.4],[-1.045,.655,-3.09,.12],[-1.1138,.655,-2.8638]],0,43,{su:SU,prof:rett(-.0165,-.077,-.005,.077,.002)})
  blocco(m,[0,.722,-2.935],[.80,.009,.140],.006,33);MI.mandorle(m,(x,z)=>[x,.7312,z],-.78,.78,-3.065,-2.81,{p:full?.034:.10});for(const s of [-1,1]){blocco(m,[s*.42,.66,-2.93],[.035,.05,.19],.010,43);for(const x of [.42,.80])tornio(m,[s*x,.656,-3.1590+.046*((x-.1)/.95)**2.6],un([s*.05*x,0,-1]),[{p:[[.019,-.014],[.019,.002],[.0155,.0070],[.007,.0092],[0,.0095]],m:65}],{seg:20})}pezzo('plateF',()=>targa(m,[0,.655,-3.190],-1))
  {const campana=new Mesh(),m_=m,x=0,z=0,y=0;{const m=campana // the bell in its fork
  tornio(m,[x,y,z],SU,[{p:[[.050,0],[.050,.010],[.030,.016],[.018,.03],[.018,.06]],m:65}],{seg:28});tubo(m,[[x-.118,y+.225,z],[x-.118,y+.075,z,.07],[x,y+.055,z,.2],[x+.118,y+.075,z,.07],[x+.118,y+.225,z]],.0105,65,{seg:12})
  for(const s of [-1,1])tornio(m,[x+s*.104,y+.225,z],[s,0,0],[{p:[[.017,0],[.017,.026],[.012,.032],[0,.033]],m:65}],{seg:18});if(full)MI.tubazione(m,[[x+.014,y+.09,z-.012],[x+.030,y+.035,z-.055],[x+.075,y+.004,z-.075]],.0042,{mat:38,capi:null,seg:8,R:.03})
  tornio(m,[x,y+.085,z],SU,[{p:[[.092,.006],[.101,0],[.1035,.004],[.1015,.012],[.089,.030],[.075,.060],[.067,.095],[.063,.125],[.055,.148],[.038,.163],[.018,.170],[.016,.178],[.013,.190],[0,.195]],m:39}],{seg:64});for(const [a,h] of [[.0985,.0165],[.0705,.080],[.0612,.130]])tornio(m,[x,y+.085+h,z],SU,[{p:[[a-.0012,-.0030],[a+.0012,-.0014],[a+.0012,.0014],[a-.0016,.0030]],m:39}],{seg:64});tornio(m,[x,y+.085,z],SU,[{p:[[0,.12],[.055,.11],[.092,.006]],m:39}],{seg:28});tornio(m,[x,y+.080,z],SU,[{p:[[0,-.012],[.014,-.006],[.018,.006],[.012,.018],[0,.022]],m:34}],{seg:16})}pezzo('bell',()=>posa(m_,campana,1.28,[.45,.731,-2.965]))}
  {const sirena=new Mesh(),m_=m,x=0,z=0,y=.131;{const m=sirena // the siren, its front a grille of slats
  tornio(m,[x,0,z],SU,[{p:[[.050,0],[.050,.010],[.030,.016],[.022,.03],[.022,.05]],m:65}],{seg:28});tornio(m,[x,y,z],AVANTI,[{p:[[0,-.165],[.020,-.163],[.052,-.142],[.075,-.10],[.085,-.05],[.088,0],[.088,.055],[.097,.064],[.1015,.078],[.1015,.098],[.096,.106],[.087,.106],[.083,.098]],m:65},{p:[[.083,.098],[.082,.070]],m:19},{p:[[.082,.070],[0,.070]],m:19}],{seg:64});if(full)for(const q of [.8,2.4,3.9,5.5])MI.vite(m,[x+.0925*cos(q),y+.0925*sin(q),z-.1062],AVANTI,.0032,{mat:65,q})
  for(let k=0;k<(full?12:6);k++){const q=2*PI*k/(full?12:6);blocco(m,[x+.052*cos(q),y+.052*sin(q),z-.097],[.030,.0035,.004],.002,65,{R:gira(0,0,q),n:1})}tornio(m,[x,y,z-.092],AVANTI,[{p:[[.024,0],[.023,.008],[.014,.013],[0,.014]],m:65}],{seg:24})}pezzo('siren',()=>posa(m_,sirena,1.22,[-.45,.731,-2.93]))}
  // ---- red lamps on the roof: two domes, the loudspeaker between them
  parts.beacon=[m.count];blocco(m,[0,2.388,-.36],[.50,.010,.062],.006,65);for(const s of [-1,1]){blocco(m,[s*.33,2.365,-.36],[.03,.03,.045],.010,65);if(full)for(const z of [-.395,-.325])MI.bullone(m,[s*.33,2.3985,z],SU,.011,{mat:36,f:65,rond:false})}
  mirror(()=>tornio(m,[.165,2.468,-.36],DX,[{p:[[.066,-.004],[.072,.004],[.072,.018]],m:65},{p:[[.066,.016],[.071,.024],[.0725,.06],[.0725,.27],[.069,.305],[.058,.333],[.038,.350],[0,.357]],m:7}],{seg:36,forma:full?q=>1+.012*cos(q*24):null}))
  blocco(m,[0,2.468,-.36],[.166,.070,.070],.022,65);for(let k=0;k<7;k++)blocco(m,[0,2.468+(k-3)*.0155,-.4315],[.125,.0042,.004],.002,51,{n:1});parts.beacon.push(m.count)
  // ---- pump behind the cab: a black panel with its chrome in a red frame
  const B=1.10,p0=.52,p1=1.08,y0=.62,yt=1.92,z1=3.46
  mirror(()=>{
    const S=(z,y)=>[B,y,z],quadroP=rett(p0+.035,.80,p1-.035,1.665,.022)
    lastra(m,S,rett(p0,y0,p1,yt-.03,.014),{holes:[quadroP],fuori:DX,r:.006,giu:.026,maglia:.15,orli:[.012,.034]});lastra(m,(z,y)=>[B-.02,y,z],rett(p0+.02,.78,p1-.02,1.68,.01),{fuori:DX,r:0,giu:0,m:51,maglia:.12,orli:[.03]});cordone(m,S,quadroP,mezzo(.008,.006,4),65,{fuori:DX});if(full)for(const z of [p0+.052,p1-.052])for(let y=.83;y<1.66;y+=.115)MI.vite(m,[B-.02,y,z],DX,.0042,{mat:65,f:51,q:y*9})
    const x=B-.02;pezzo('cap*',()=>bocca(m,[x,.945,.80],.078));bocca(m,[x,1.165,.665],.042,39);bocca(m,[x,1.165,.935],.042,39);for(const [z,q] of [[.665,.7],[.80,-.6],[.935,.2]])orologio(m,[x,1.555,z],.047,q);for(const [z,q] of [[.73,-1],[.87,.9]])orologio(m,[x,1.430,z],.035,q);for(let k=0;k<4;k++)leva(m,[x,1.318,.62+k*.12],k===1?16:2)
    if(full)for(let k=0;k<4;k++)MI.targhetta(m,[x,1.276,.62+k*.12],DX,.058,.016,{fondo:k%2?16:62,mat:k%2?62:63,righe:1,seme:k+3,bordo:false,f:51});if(full){MI.targhetta(m,[x,1.052,.80],DX,.105,.050,{fondo:39,mat:63,righe:3,seme:9,f:51,viti:true});for(const z of [.605,.995]){tornio(m,[x,.985,z],DX,[{p:[[.013,0],[.013,.004],[.009,.008],[.0085,.020]],m:39},{p:[[.0145,.019],[.0145,.031],[.012,.034],[0,.034]],m:39}],{seg:14,forma:(a,h)=>h>.018?1+.05*cos(a*6):1});MI.tubazione(m,[[x+.012,.970,z],[x+.014,.90,z],[x+.004,.845,z]],.0046,{mat:39,capi:null,seg:8,R:.02})}}
    lastra(m,piano([0,0,p0-.0011],DX,SU),rett(.42,y0,B-.0075,yt-.03,.006),{fuori:AVANTI,r:.003,giu:.01,maglia:.3}) // (laid over the flange of the side sheet, a millimetre in front of it: in one plane the two flickered)
    if(full)for(let y=y0+.05;y<yt-.06;y+=.105)for(const z of [p0+.016,p1-.014])MI.rivetto(m,[B,y,z],DX,.0052,{f:0})
  })
  estintore(m,[.990,.5878,.385])
  lastra(m,(x,z)=>[x,yt-.0325,z],rett(-B+.010,p0+.006,B-.010,p1+.03,.01),{r:0,giu:0,m:33,maglia:.3});MI.mandorle(m,(x,z)=>[x,yt-.0325,z],-1.06,1.06,p0+.02,p1,{p:full?.040:.12});lastra(m,piano([0,0,p0],DX,SU),rett(-.42,.95,.42,yt-.03,.01),{fuori:AVANTI,r:0,giu:0,m:19,maglia:.4})
  // reel with the thin red hose
  {const giriR=full?9:5,p=[],x0=-.33,l=.66;for(let k=0;k<giriR;k++)for(let j=k?1:0;j<=(full?5:3);j++){const q=PI*j/(full?5:3);p.push([.150+.036*sin(q),(k+.5-.5*cos(q))*l/giriR])}
  tornio(m,[x0,2.085,.80],DX,[{p:p.reverse(),m:16}],{seg:30});for(const s of [-1,1]){tornio(m,[s*(l/2+.004),2.085,.80],[s,0,0],[{p:[[.215,-.012],[.219,-.004],[.215,.004],[.200,.006],[.190,.0]],m:65},{p:[[.190,0],[.07,0],[.055,.012],[.03,.02],[0,.021]],m:32}],{seg:56});tornio(m,[s*(l/2+.003),2.085,.80],[-s,0,0],[{p:[[.215,.010],[.10,.010]],m:32}],{seg:40});if(full)for(let k=0;k<5;k++){const q=2*PI*k/5+.3;tornio(m,[s*(l/2+.0045),2.085+.128*sin(q),.80+.128*cos(q)],[s,0,0],[{p:[[.034,.0008],[0,.0008]],m:19}],{seg:20});tornio(m,[s*(l/2+.0045),2.085+.128*sin(q),.80+.128*cos(q)],[s,0,0],[{p:[[.037,0],[.036,.002],[.034,.0006]],m:32}],{seg:20})}blocco(m,[s*(l/2+.055),1.98,.80],[.008,.115,.045],.005,43);MI.bullone(m,[s*(l/2+.063),2.085,.80],[s,0,0],.026,{mat:36,h:.014})}}
  // ---- body: arch, locker, corner posts, open bed with the hose
  const ar=.585,q0=Math.asin((y0-R)/ar),arcoZ=Array.from({length:15},(_,k)=>{const q=PI-q0-k*(PI-2*q0)/14;return [ZP+ar*cos(q),R+ar*sin(q),k%14?.45:.004]})
  mirror(()=>{
    const S=(z,y)=>[B,y,z],v=rett(2.62,.70,3.36,1.235,.030)
    lastra(m,S,giro([[p1+.005,y0],...arcoZ,[z1,y0],[z1,yt],[p1+.005,yt]],{r:.006,max:.12}),{holes:[v],fuori:DX,r:.004,giu:.020,maglia:.16,orli:[.012,.036]})
    lastra(m,S,rett(2.6272,.7072,3.3528,1.2278,.025),{fuori:DX,r:.005,giu:.018,k:3,maglia:.2,orli:[.012,.036]});if(full)cordone(m,S,v,[[-.0066,-.016],[-.0060,-.0065],[-.0016,-.0050],[.0008,-.0065]],40,{fuori:DX});lastra(m,(z,y)=>[B-.03,y,z],rett(2.58,.66,3.40,1.27,.02),{fuori:DX,r:0,giu:0,m:19,maglia:.4})
    for(const y of [.80,1.135])MI.cerniera(m,[B+.0005,y,2.6235],DX,{asse:SU,h:.085,ala:.026,r:.0068,mat:65,nodi:3,viti:2,f:0,dv:.0085});tornio(m,[B,.985,3.27],DX,[{p:[[.041,0],[.0395,.0055],[.033,.0070],[.031,.001]],m:65},{p:[[.031,.001],[.030,-.0045]],m:65},{p:[[.030,-.0045],[0,-.0045]],m:47}],{seg:40});MI.alonePunto(m,[B,.985,3.27],DX,.041,{f:0,w:.016});tubo(m,[[B+.004,.968,3.252],[B+.012,.960,3.252,.006],[B+.012,.960,3.288,.006],[B+.004,.968,3.288]],.0036,65,{seg:8});MI.serratura(m,[B,.905,3.27],DX,{r:.0085,mat:65})
    filo(m,S,rett(2.66,.74,3.32,1.195,.05),DX)
    tubo(m,arcoZ.map(([z,y,r])=>{const l=hypot(z-ZP,y-R),k=(ar+.012)/l;return [B+.006,R+(y-R)*k,ZP+(z-ZP)*k,.45]}),0,65,{su:DX,prof:rett(-.016,-.012,.016,.010,.007)})
    blocco(m,[B-.022,yt+.004,(p1+z1)/2],[.030,.016,(z1-p1)/2],.012,47);if(full){for(let z=p1+.06;z<z1-.02;z+=.12)MI.vite(m,[B-.022,yt+.0198,z],SU,.0042,{mat:47,q:z*11});for(let y=y0+.05;y<yt-.05;y+=.105)MI.rivetto(m,[B,y,p1+.022],DX,.0052,{f:0});for(let z=p1+.08;z<z1-.03;z+=.105)MI.rivetto(m,[B,yt-.022,z],DX,.0052,{f:0})}
    lastra(m,(z,y)=>[B-.045,y,z],rett(p1,1.44,z1,yt,.004),{fuori:[-1,0,0],r:0,giu:0,m:30,maglia:.4})
    blocco(m,[B-.046,(y0+yt)/2,z1+.006],[.046,(yt-y0)/2,.046],.040,0,{n:4})
    // tail: grab rail, lamps, step
    tubo(m,[[.985,.96,z1+.045],[.985,.96,z1+.118,.03],[.985,1.80,z1+.118,.03],[.985,1.80,z1+.045]],.0145,65,{seg:16});for(const y of [.96,1.80]){tornio(m,[.985,y,z1+.046],DIETRO,[{p:[[.032,0],[.032,.006],[.024,.012],[.0155,.015]],m:65}],{seg:24});if(full)for(const q of [.5,2.6,4.7])MI.vite(m,[.985+.0245*cos(q),y+.0245*sin(q),z1+.0565],DIETRO,.0036,{mat:65,q})}
    pezzo('lampR*',()=>{for(const [y,mm,r] of [[.735,8,.054],[.866,13,.046]])vetroTondo(m,[.845,y,z1+.046],DIETRO,r,mm);vetroTondo(m,[.733,.735,z1+.046],DIETRO,.041,10);vetroTondo(m,[.733,.846,z1+.046],DIETRO,.038,9)});vetroTondo(m,[.845,1.405,z1+.046],DIETRO,.058,7)
    for(const z of [z1+.10,z1+.36])blocco(m,[.62,.515,z],[.03,.03,.10],.008,43);tubo(m,[[.62,.64,z1-.05],[.62,.50,z1+.05,.05],[.62,.50,z1+.45]],0,43,{su:SU,prof:rett(-.025,-.035,.025,.035,.008)})
  })
  blocco(m,[0,.590,z1+.030],[1.06,.034,.012],.004,43);const zt=z1+.045,T=piano([0,0,zt],DX,SU),vt=rett(-.42,.74,.42,1.345,.030)
  lastra(m,T,rett(-B+.07,y0,B-.07,1.50,.004),{holes:[vt],fuori:DIETRO,r:.002,giu:.014,maglia:.18,orli:[.012,.036]});lastra(m,T,rett(-.4128,.7472,.4128,1.3378,.025),{fuori:DIETRO,r:.005,giu:.018,k:3,maglia:.2,orli:[.012,.036]});if(full)cordone(m,T,vt,[[-.0066,-.016],[-.0060,-.0065],[-.0016,-.0050],[.0008,-.0065]],40,{fuori:DIETRO});if(full)for(const s of [-1,1])for(let y=y0+.05;y<1.49;y+=.105)MI.rivetto(m,[s*(B-.088),y,zt],DIETRO,.0052,{f:0});lastra(m,piano([0,0,zt-.03],DX,SU),rett(-.46,.70,.46,1.38,.02),{fuori:DIETRO,r:0,giu:0,m:19,maglia:.4});filo(m,T,rett(-.375,.785,.375,1.30,.05),DIETRO)
  {const su=(x,y)=>(u,v)=>({p:[x+u,y+v,zt],n:DIETRO});oro(m,su(.03,1.105),'TANNERKILL',.062,{passo:.2});oro(m,su(.03,.965),'ENGINE 1',.092,{passo:.2});oro(m,su(0,1.422),'KEEP BACK 300 FEET',.056,{passoL:.28,passo:.2})}
  for(const y of [.86,1.22])MI.cerniera(m,[.4164,y,zt+.0005],DIETRO,{asse:SU,h:.095,ala:.030,r:.0072,mat:65,nodi:3,viti:2,f:0,dv:.0085});tornio(m,[-.355,1.04,zt],DIETRO,[{p:[[.030,0],[.029,.005],[.022,.008],[0,.009]],m:65}],{seg:28});MI.alonePunto(m,[-.355,1.04,zt],DIETRO,.030,{f:0,w:.016});tubo(m,[[-.355,1.04,zt+.006],[-.355,1.04,zt+.030,.01],[-.355,.955,zt+.030]],.0065,65,{seg:12});MI.serratura(m,[-.355,1.115,zt],DIETRO,{r:.0085,mat:65})
  asta(m,[-1.0,yt+.075,z1+.02],[1.0,yt+.075,z1+.02],.0155,65,{seg:18});for(const x of [-1.0,-.35,.35,1.0]){asta(m,[x,yt-.02,z1+.02],[x,yt+.075,z1+.02],.011,65,{seg:12});tornio(m,[x,yt+.075,z1+.02],DX,[{p:[[.0155,-.022],[.020,-.017],[.020,.017],[.0155,.022]],m:65}],{seg:18})}
  // the bed: floor, front wall, two dividers, three kinds of hose
  const f0=1.505,zf=z1-.03;lastra(m,(x,z)=>[x,f0,z],rett(-B+.04,p1,B-.04,z1+.04,.004),{r:0,giu:0,m:4,maglia:.4});lastra(m,piano([0,0,p1+.032],DX,SU),rett(-B+.04,1.44,B-.04,yt,.004),{fuori:DIETRO,r:0,giu:0,m:30,maglia:.4})
  for(const x of [-.35,.35])blocco(m,[x,1.73,(p1+z1)/2+.02],[.004,.235,(z1-p1)/2-.03],.003,32,{n:1})
  pezzo('hose1',()=>manichette(m,-1.045,-.358,6,f0+.002,12,p1+.05,zf,38,3));pezzo('hose2',()=>manichette(m,-.342,.342,4,f0+.002,13,p1+.05,zf,38,5));pezzo('hose3',()=>manichette(m,.358,1.045,6,f0+.002,11,p1+.05,zf,64,9));lastra(m,piano([0,0,zf-.070],DX,SU),rett(-1.045,f0,1.045,f0+.29,.004),{fuori:DIETRO,r:0,giu:0,m:19,maglia:.5})
  for(const [x,y,z,g] of [[.52,1.835,3.24,.12],[-.62,1.868,3.10,-.2]])tornio(m,[x,y,z],un([sin(g),.03,cos(g)]),[{p:[[0,-.02],[.038,-.018],[.042,-.010],[.042,.030],[.034,.040],[.030,.075],[.024,.17],[.021,.20],[.026,.206],[.026,.232],[.019,.236]],m:39},{p:[[.019,.236],[.016,.18],[0,.175]],m:19}],{seg:32,forma:(a,h)=>h>-.012&&h<.032?1+.025*cos(a*9):1})
  // ---- step of tread plate, plate below it
  blocco(m,[0,.545,z1+.265],[1.10,.013,.215],.006,33);blocco(m,[0,.528,z1+.476],[1.10,.034,.009],.006,33);MI.mandorle(m,(x,z)=>[x,.5582,z],-1.08,1.08,z1+.06,z1+.465,{p:full?.034:.10});for(const s of [-1,1])blocco(m,[s*1.095,.528,z1+.265],[.008,.032,.215],.005,33);if(full)for(const x of [-.62,.62])for(const z of [z1+.10,z1+.36])for(const d of [-.018,.018])MI.bullone(m,[x+d,.5582,z],SU,.013,{mat:36,f:33,rond:false,gira:x+z+d})
  pezzo('plateR',()=>{targa(m,[0,.432,z1+.455],1);blocco(m,[0,.50,z1+.44],[.05,.03,.012],.005,43)});for(const x of [-.95,-.62,.62,.95])tornio(m,[x,.528,z1+.485],DIETRO,[{p:[[.027,-.002],[.027,.004],[.0235,.0055]],m:65},{p:[[.0235,.0045],[.020,.0075],[0,.0085]],m:7}],{seg:24})
  // ---- ladder on the right, two suction hoses on the left
  pezzo('ladder',()=>{for(const [x,ya,yb,za,zb_] of [[1.150,1.335,1.715,1.17,3.74],[1.192,1.375,1.675,1.30,3.62]]){
    for(const y of [ya,yb])blocco(m,[x,y,(za+zb_)/2],[.0155,.032,(zb_-za)/2],.007,20);const n=full?9:9;for(let k=0;k<n;k++){const z=lerp(za+.14,zb_-.14,k/(n-1));asta(m,[x,ya,z],[x,yb,z],.0135,20,{seg:10})}
    for(const y of [ya,yb])for(const z of [za,zb_]){blocco(m,[x,y,z],[.0175,.034,.020],.006,36,{n:1});if(full)MI.bullone(m,[x+.0175,y,z],DX,.010,{mat:36,rond:false})}
    if(full)for(const y of [ya,yb])for(let k=0;k<n;k++)tornio(m,[x+.0155,y,lerp(za+.14,zb_-.14,k/(n-1))],DX,[{p:[[.0075,0],[.006,.0022],[0,.0028]],m:36}],{seg:10})
  }})
  for(const z of [1.55,3.10]){tubo(m,[[B-.002,1.295,z],[1.232,1.295,z,.02],[1.232,1.372,z]],0,65,{su:DIETRO,prof:rett(-.004,-.020,.004,.020,.003)});tubo(m,[[B-.002,1.760,z],[1.232,1.760,z,.02],[1.232,1.655,z]],0,65,{su:DIETRO,prof:rett(-.004,-.020,.004,.020,.003)});if(full)MI.tubazione(m,[[1.236,1.665,z],[1.241,1.52,z+.002],[1.236,1.365,z]],.0085,{mat:40,capi:null,seg:8,R:.1})}
  for(const y of [1.375,1.600])pezzo('suction#',()=>{
    const x=-B-.076,za=1.16,l=2.48,n=full?20:0,p=[[.056,0]];for(let k=0;k<n;k++)p.push([.0570,(k+.10)*l/n],[.0620,(k+.42)*l/n],[.0620,(k+.68)*l/n]);if(!n)p.push([.061,.02],[.061,l-.02]);p.push([.056,l])
    tornio(m,[x,y,za],DIETRO,[{p:[...p].reverse(),m:40}],{seg:full?28:16});for(const [z,s] of [[za+.02,-1],[za+l-.02,1]]){tornio(m,[x,y,z],[0,0,s],[{p:[[.064,-.09],[.070,-.082],[.070,.020],[.078,.026],[.078,.062],[.070,.068]],m:39},{p:[[.070,.068],[.056,.066],[.052,.020],[0,.018]],m:s>0?19:39}],{seg:40});for(let k=0;k<3;k++){const q=2*PI*k/3+.4;blocco(m,[x+.082*cos(q),y+.082*sin(q),z+s*.044],[.010,.007,.014],.003,39,{n:1,R:gira(0,0,q)})}}
    for(const z of [1.55,3.10])tubo(m,Array.from({length:9},(_,k)=>{const q=PI*(-.5+k/8);return [x-.072*cos(q),y+.072*sin(q),z,.03]}),0,65,{su:DIETRO,prof:rett(-.003,-.018,.003,.018,.002)})
  })
  for(const z of [1.55,3.10]){blocco(m,[-B-.010,1.4875,z],[.012,.20,.022],.004,65);if(full)for(const y of [1.4875-.118,1.4875+.118,1.4875])MI.bullone(m,[-B-.022,y,z],[-1,0,0],.013,{mat:36,f:65,rond:false,gira:y})}
  // ---- gold on the flanks
  for(const s of [1,-1]){const S=(z,y)=>[s*B,y,z];oro(m,(u,v)=>({p:[s*B,1.844+v,2.27-s*u],n:[s,0,0]}),'TANNERKILL FIRE COMPANY',.078,{passoL:.30,passo:.2});filo(m,S,rett(p1+.06,1.285,z1-.06,1.785,.05),[s,0,0])}
  // ---- frame, axles, springs, floors, tank and exhaust
  mirror(()=>{
    blocco(m,[.42,.745,.27],[.035,.095,3.05],.012,43);if(full)for(let z=-2.6;z<3.3;z+=.26)MI.rivetto(m,[.4552,.745+(round(z*50)%2?.055:-.055),z],DX,.0105,{mat:43,ombra:false})
    MI.balestra(m,{x:.51,z:ZA,y:.565,L:.62,h:.075,n:7,w:.031,t:.0085,asse:.455,ra:.045,telaioY:.76});MI.balestra(m,{x:.53,z:ZP,y:.620,L:.70,h:.085,n:9,w:.034,t:.0092,asse:R,ra:.070,telaioY:.80})
    asta(m,[.60,.47,ZA+.14],[.52,.62,ZA+.15],.030,51,{seg:16});asta(m,[.52,.61,ZA+.15],[.50,.80,ZA+.155],.0115,47,{seg:12})
    tornio(m,[TA-.10,R,ZA],[-1,0,0],[{p:[[.205,-.05],[.208,.004],[.200,.014],[.10,.022],[.06,.044],[0,.047]],m:34}],{seg:32})
  })
  asta(m,[-.84,.455,ZA],[.84,.455,ZA],.045,34);asta(m,[-.75,R,ZP],[.75,R,ZP],.07,34,{seg:24});tornio(m,[0,R,ZP],DIETRO,[{p:[[.08,-.22],[.16,-.18],[.20,-.07],[.205,.070],[.205,.088]],m:34},{p:[[.205,.088],[.172,.092],[.158,.128],[.10,.175],[0,.190]],m:34}],{seg:36});if(full)for(let k=0;k<12;k++){const q=2*PI*k/12;MI.bullone(m,[.188*cos(q),R+.188*sin(q),ZP+.0885],DIETRO,.018,{mat:34,rond:false,gira:q})}for(let k=0;k<(full?8:0);k++){const q=PI/4*k;blocco(m,[.135*cos(q),R+.135*sin(q),ZP+.140],[.045,.005,.028],.003,34,{n:1,R:gira(0,0,q)})}asta(m,[0,.53,ZP-.2],[0,.66,-1.0],.045,43)
  for(const z of [-2.7,-1.1,.2,1.3,2.6,3.25])blocco(m,[0,.745,z],[.40,.07,.03],.008,43,{n:1,facce:'yzZ'});blocco(m,[0,.66,-1.95],[.24,.17,.50],.05,34);blocco(m,[0,.62,-1.15],[.17,.14,.34],.05,34);blocco(m,[0,.74,.80],[.34,.20,.22],.05,34)
  for(const [y,a,b,x] of [[.835,-1.05,.47,.87],[.90,-2.62,-.95,.60],[.64,.53,1.33,1.07],[.64,2.50,3.48,1.07],[1.10,1.30,2.52,1.07]])lastra(m,(X,z)=>[X,y,z],rett(-x,a,x,b,.02),{fuori:GIU,r:0,giu:0,m:19,maglia:.4})
  tubo(m,[[-.20,.55,-1.7],[-.24,.50,-.9,.12],[-.30,.48,.1,.2],[-.30,.48,.62]],.030,42,{seg:14});asta(m,[-.30,.48,.60],[-.30,.48,1.12],.085,42,{seg:26});tubo(m,[[-.30,.48,1.10],[-.32,.50,1.22,.1],[-1.018,.5287,1.2582]],.036,42,{seg:18});pezzo('tipL',()=>{tubo(m,[[-.98,.5272,1.2561],[-1.025,.5290,1.2586]],.0375,61,{seg:20});bocchetta(m,[-1.073,.5309,1.2613],[-1,.0411,.0548],.0375,61)})
  // ---- wheels
  const ruota=new Mesh(),dietroR=new Mesh(),rim=.2858;gomma(ruota,{R,rim,hw:HW,tipo:'strada',seg:lite?48:70,scrive:['CATSKILL CORD','8.25-20 10 PLY']});const fA=cerchioCamion(ruota,{rim,hw:HW,dir:1,mat:0,mm:65})
  tornio(ruota,[0,0,0],DX,[{p:[[.108,fA-.05],[.108,fA+.010],[.104,fA+.018],[.094,fA+.024],[.086,fA+.040],[.080,fA+.066],[.066,fA+.084],[.040,fA+.094],[0,fA+.097]],m:65}],{seg:48})
  gomma(dietroR,{R,rim,hw:HW,tipo:'neve',x:.125,seg:lite?48:64,scrive:['CATSKILL SNOW','8.25-20 10 PLY']});gomma(dietroR,{R,rim,hw:HW,tipo:'strada',x:-.125,seg:lite?36:52});const fP=cerchioCamion(dietroR,{rim,hw:HW,x:.125,dir:-1,mat:0,mm:65})
  tornio(dietroR,[0,0,0],DX,[{p:[[.108,fP-.05],[.108,fP+.05],[.1,fP+.06],[.1,fP+.105],[.09,fP+.115]],m:0},{p:[[.09,fP+.115],[.05,fP+.120],[0,fP+.121]],m:65}],{seg:48});for(let k=0;k<8;k++){const q=2*PI*k/8;dado(dietroR,[fP+.1145,.077*cos(q),.077*sin(q)],DX,.016,.010,65,{gira:q})}
  tornio(dietroR,[0,0,0],[-1,0,0],[{p:[[.285,-.05],[.27,.03],[.27,.13]],m:19}],{seg:40})
  const Z=z=>z*K+DZ,Y=y=>y*K+DY,porta_=s=>[s,.707,9,Y(.503),Y(1.608),Z(-.462),Z(.447)],par=s=>[s,.615,1.12,.60,1.385,-2.99,-.925]
  const pezzi={muso:[0,-9,9,-9,.79,-9,-3.075],coda:[0,-9,9,-9,.585,z1+.055,9],cofano:[0,-9,.557*K,Y(.793),Y(1.3),Z(-2.095),Z(-.803),-.045*K,Z(-.80)],baule:[0,-9,.4175,.7425,1.3425,z1+.022,z1+.10],portaL:porta_(-1),portaR:porta_(1),parafL:par(-1),parafR:par(1)}
  Object.assign(parts,P.parti());spezza(m,Object.values(pezzi));rifinisci(m,parts,[ruota,dietroR],lite)
  // a cared-for engine: road dust below, wax above; the hose is soiled length by length
  const s2=[-1,1],tinta=MI.caso(31),T0=Array.from({length:16},()=>.10+.42*tinta()**2)
  MI.vissuto(m,{ruote:[[TA,ZA,R],[TP,ZP,R]],sporco:.17,eta:.05,alto:.30,coperchi:s2.map(s=>[s*.835,1.125,-2.825-.105*K,.088*K,.26]),colature:[...s2.map(s=>[[s*1.10,.63,-2.5],[s*1.10,.63,3.4],.03,.14]),[[-1.0,.66,3.51],[1.0,.66,3.51],.04,.12]],extra:(x,y,z,n,mat,o)=>{
    if(mat===38){o.U=0;o.F=T0[floor((x+1.05)/.1145)%16]*(.7+.5*sin(y*61+x*9)**2)+.05}if(mat===64||mat===31||mat===62||mat===63||mat===27||mat===16){o.U=0;o.F*=.4}if(mat===1){o.F=.06;o.U=0}if(mat===39)o.U=.12;if(mat===65)o.U=.05+.4*o.U;if(mat===47||mat===5)o.U*=.3;if(mat===36)o.U=.10+.3*o.U;if(mat===42)o.U=max(o.U,.50);if(mat===61)o.U=.5;if(mat===34)o.U=max(o.U,.22);if(mat===20)o.U=.1;if(z>3.4&&y<1.2)o.F+=.10*passo(1.2,.6,y)}})
  for(const w of [ruota,dietroR])ruotaVissuta(w,{R,rim,sporco:.26,eta:.07})
  grana.pari=grana.fuga=0
  return {body:m,wheel:ruota,wheelRear:dietroR,header:[TP,R,R,ZP,ZA,3.46],rim:[.2858,HW,5],
    shapes:{cabin:{roof:Y(1.79),lip:Y(1.62),glass:Z(-.60),cowl:Y(1.24),start:Z(-.43),end:Z(.64),hatch:Z(.71),shoulder:3.4},housing:[.71,1.0,1.25,-2.96,-2.77],glass:[Y(1.24),Y(1.58),Z(.72),1.1,.4],offsetFront:TA,mirrorsAt:[Z(-.47),Z(-.35)],
      luogo:[Y(1.24),Z(.42),Z(.60),Z(-.50),Y(1.76),.76*K],tergi:[[.445*K,Y(1.252),Z(-.62),.30*K,-1.36,.10,1],[-.445*K,Y(1.252),Z(-.62),.30*K,1.36,-.10,-1]],pezzi,...lite?{}:{parts}}}
}
