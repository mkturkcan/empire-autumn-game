// Volta Keuka: the crossover beside the saloon Trillium. One sweep of glass from the bonnet to the hatch, a bar of light across nose and tail, the driving
// lamps low in the bumper, black arches. Built with the sheets of tools/carrozze-2.mjs and the lamps, pieces and panes of tools/carrozze-5.mjs.
// Make and badge are invented. Car frame: x right, y up, -z ahead, metres.
import {Mesh,tube,rbox} from './coach.mjs'
import {tasca,fuga,poligono,rmax,norm,smoothstep,mix} from './lamiera.mjs'
import {liscia,breve,telo,listello,tratto,alza,due,targa,vani,disco,labbro,sensori,taglia,vetrata,archi,tergi,forme,lamiere,tornio,gomma,razze,mozzo,finito,scritta,calice,dadi,morbido,tondi,calata,doppio,guide,senza,sweep} from './carrozze-2.mjs'
import {rotolo,rifinisci,estrai,mezzo,uno,nicchia,ritrova,specchietto,spiona,pancia,dolce,lente,vetroD,stemma,marchio,vita,flauti,vasca} from './carrozze-5.mjs'
const {abs,sqrt,max,min,PI,cos,sin,hypot,pow,exp,round}=Math
// (a step that bends softly at both ends: with smoothstep a mirrored line has a kink there, and there were rings round the wheels)
const molle_=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*t*(t*(6*t-15)+10)}

export function keukaSpec(){
  const naso=-2.30,coda=2.49,R=.356,axles=[-1.445,1.445],Ra=.396,ya=.366
  const W=liscia([[naso,.820],[-2.0,.905],[-1.445,.946],[-.8,.939],[0,.938],[.8,.945],[1.445,.952],[2.0,.928],[coda,.850]])
  const S={naso,coda,axles,R,Ra,ya,punta:{len:.62,n:2.7},fondo:{len:.50,n:3.0},passo:.034,fitto:.017}
  S.sotto=liscia([[naso,.262],[-2.1,.220],[-1.9,.198],[1.7,.198],[2.05,.242],[coda,.350]])
  S.cinta=liscia([[naso,.725],[-2.1,.830],[-1.8,.920],[-1.445,.982],[-1.0,1.008],[-.5,1.022],[0,1.036],[.6,1.060],[1.2,1.092],[1.7,1.120],[2.1,1.132],[coda,1.122]])
  S.alto=liscia([[naso,.740],[-2.1,.858],[-1.8,.967],[-1.445,1.041],[-1.1,1.077],[-.8,1.085],[0,1.080],[.8,1.100],[1.4,1.140],[1.92,1.172],[2.25,1.184],[coda,1.176]])
  // crease from lamp to lamp, the edge of the sill between the wheels
  const riga=z=>.922+.0405*z,forte=z=>molle_(-2.02,-1.52,z)*molle_(2.28,1.86,z),orlo=z=>.402+.012*z*z,soglia=z=>molle_(-1.20,-.50,z)*molle_(1.20,.50,z)
  S.cresta=2.1;S.spalla={w:z=>mix(.100,.086,forte(z)),h:z=>mix(.095,.060,forte(z))};S.riga=riga
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.58,(y-ya-.14)*.93);b+=(k?.027:.023)*(1-molle_(.08,.56,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),yc=.70,k=forte(z),e=soglia(z),yr=riga(z),yo=orlo(z),yS=S.cinta(z)-S.spalla.h(z)
    const molle=y<yc?.056*pow((yc-y)/(yc-yb),2.3):.030*pow((y-yc)/max(.05,yS-yc),2)
    let d;if(y>=yr)d=.34*(y-yr)+.6*(y-yr)**2
    else{const u=(yr-y)/(yr-yo),f=.35+.65*e,giu=max(0,(u-1)*(yr-yo));d=u<1?.010*u*u+.0110*sin(PI*u)*f:.010+giu*(.17+.08*e)+.45*giu*giu;d=mix(.056*pow(max(0,(yc-y)/(yc-yb)),2.3)+.025*(yr-max(y,yc)),d,f)}
    return W(z)-mix(molle,d,k)+gonfio(z,y)}
  // (one even crown, nowhere hollow: between raised wings the bonnet mirrored the wood in rings, conca.mjs (a trial script, not in this repository) measures it)
  S.gobba=(x,z)=>.0060*exp(-(((x-.76)/.17)**2))*molle_(-2.14,-1.40,z)*molle_(-.72,-1.22,z)+.015*pow(smoothstep(2.28,2.44,z),1.6)*(1-.6*smoothstep(.55,.85,x))
  S.nor=.13;S.opaco=26;S.cupi=4; // (nor: a mirrored trunk is wavy from a fifth of a degree on)
  S.celle=(x,y,z,m)=>m?.26:z<-1.9?.050:.080
  S.linee=[{y:orlo},{y:riga}];S.righe={sotto:3,orlo:3,lati:25,spalla:8,tetto:32,quote:[.16,.62,.12]}
  S.F={zona:.84,p:3,f:breve([[.17,.115],[.25,.048],[.33,.018],[.42,.004],[.52,0],[.62,.004],[.68,.0055],[.725,.011],[.758,.033],[.80,.082],[.85,.158],[.92,.28]])}
  S.B={zona:.56,p:3,f:breve([[.19,.23],[.29,.125],[.38,.062],[.47,.024],[.55,.004],[.62,0],[.70,.009],[.78,.033],[.86,.060],[.94,.081],[1.02,.092],[1.08,.086],[1.125,.066],[1.160,.054],[1.192,.078]])}
  S.tetto={n:[18,10,56,18],yE:liscia([[-.15,1.505],[.05,1.557],[.25,1.577],[.5,1.579],[.8,1.570],[1.1,1.551],[1.4,1.522],[1.75,1.476]]),
    colmo:liscia([[-.15,1.572],[.05,1.630],[.22,1.650],[.42,1.654],[.7,1.648],[1.0,1.631],[1.3,1.601],[1.75,1.537]]),
    base:{zf:-1.120,bf:.28,r:.10,w:liscia([[-1.1,.742],[-.45,.800],[.3,.822],[.8,.814],[1.2,.792],[1.6,.754],[2.0,.700],[2.34,.640]]),zr:2.318,br:.10,rr:.12},
    tetto:{zf:-.13,bf:.13,r:.08,w:liscia([[-.15,.590],[.2,.612],[.7,.618],[1.2,.610],[1.75,.584]]),zr:1.735,br:.08,rr:.075},
    curva:[[.030,.040],[.024,.030],[.024,.040]],orlo:[.22,.036,.30],radice:(z,t)=>.004,righe:{vetro:20,orlo:9,tetto:12}}
  return S
}
// Twenty inches: five broad blades, one half of each turned bright, the other black and let in, a slit between the halves.
function ruotaKeuka(S,lite){
  const w=new Mesh(),rim=.267,hw=.1275,n=5,nq=PI/n,xf=hw*.84,r1=rim-.0205
  const X=(r,q)=>{const k=smoothstep(.04,rim-.012,r);return mix(xf-.026,xf+.001,pow(k,.8))-.0055*smoothstep(.09,.16,r)*min(1,abs(q)/(nq*.6))**2}
  gomma(w,{R:S.R,rim,hw,lite,passi:70,profondo:.0070,taglio:.13,spalla:.88,inclina:.30});marchio(w,S.R,rim,hw,'CONDOR CROSSWAY  255/40R20',lite)
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=9,tra=(a,b,qa,qb,c=.0065)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,c,3))}
  const gira=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),sg=r=>.10*(r-.07)/.17,mezza=r=>mix(.345,.200,pow(max(0,(r-.088)/.158),.75))
  const finestra=tra(.098,r1,r=>mezza(r)+sg(r),r=>2*nq-mezza(r)+sg(r),.013),f2=gira(finestra,2*nq),nera=tra(.112,r1-.007,r=>.0042/r+sg(r),r=>mezza(r)+sg(r)-.0072/r,.006),fessura=tra(.126,r1-.012,r=>sg(r)-.0021/r,r=>sg(r)+.0021/r,.0018)
  const L=lite?2:4,foro={livelli:tasca({r:.0024,prof:.026,n:lite?1:3}).livelli.slice(0,L).concat([{d:-.0010,h:-.030}]),bande:[{},...Array(L-1).fill({m:15}),{m:15,buio:.6},{m:-1}]}
  razze(w,{n,r0:.026,r1:rim-.0125,X,m:53,lite,nr:14,nq:21,tagli:[{sd:p=>min(finestra(p[1],p[2]),f2(p[1],p[2])),...foro},{sd:p=>nera(p[1],p[2]),...tasca({r:.0014,prof:.0048,muro:54,m:54,buio:.85,sfondo:.95,n:lite?1:2})},...lite?[]:[{sd:p=>fessura(p[1],p[2]),livelli:[{d:0,h:0,s:0},{d:-.0010,h:-.0014,s:1.5},{d:-.0014,h:-.012}],bande:[{},{},{m:54,buio:.4},{m:54,buio:.3}]}],
    {sd:p=>hypot(p[1],p[2])-.0400,...tasca({r:.0014,prof:.0075,muro:54,m:54,buio:.7,sfondo:.8,n:lite?1:2})},...lite?[]:[{sd:p=>hypot(p[1]-.0600,p[2])-.0118,...tasca({r:.0012,prof:.020,muro:54,m:54,buio:.6,sfondo:.4,n:2})}]]})
  mozzo(w,{rim,hw,xf,disco:.77,lite,m:53});if(!lite)dadi(w,5,.0600,X(.0600,0)-.0205,{r:.0090,h:.0125,m:15,lite})
  const x0=X(.03,0);tornio(w,[[x0-.0070,.0355],[x0+.0002,.0352],[x0+.0014,.0336],[x0+.0010,.0310],[x0+.0016,.020],[x0+.0020,0]],k=>k<3?53:54,lite?24:48)
  if(!lite)sweep(w,[[.0145,.0052],[-.0018,-.0072],[.0018,.0072],[-.0145,-.0052]].map(([y,z])=>({p:[x0+.0014,y*1.05,z*1.05],n:[1,0,0]})),[[-.001,-.0021],[.0012,-.0012],[.0012,.0012],[-.001,.0021]],5)
  return w
}
export function keuka({lite=false}={}){
  const S=keukaSpec(),{t,tub,c,cap,P,Q,fine}=lamiere(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),track=.822,xr=guide(c),A=[0,0,-1],B=[0,0,1],n3=lite?1:3
  const davanti=p=>p[2]<-1.5,dietro=p=>p[2]>1.7,F=senza(lite,{w:.0040,r:.0020,n:2}),T=o=>tasca({n:n3,...o}),RF=rotolo(P,-1,.725,-1.3),RG=rotolo(P,-1,.555,-1.3),RB=rotolo(P,1,1.010,1.5),RD=rotolo(P,1,.575,1.5)
  const [za,zb]=S.axles,arco=p=>min(hypot(p[2]-za,p[1]-S.ya),hypot(p[2]-zb,p[1]-S.ya))-S.Ra
  // ---- nose: a slit with the bar of light round both corners, the lamps in dark glass below, a low mouth, two slots for the air
  const giuF=liscia([[0,.7000],[.45,.7015],[.75,.7130],[.95,.7300],[1.10,.7520],[1.19,.7740]],.05),suF=liscia([[0,.7235],[.45,.7265],[.75,.7425],[.92,.7605],[1.05,.7790],[1.19,.7980]],.05),orloF=(f,a,b,n)=>Array.from({length:n+1},(_,k)=>{const s=mix(a,b,k/n);return [s,f(s)]})
  const barra=tondi(doppio([[0,.7000],...orloF(giuF,.15,1.150,12),...orloF(suF,1.128,.15,12),[0,.7235]]),.006),barF=poligono(barra)
  const occhi=tondi([[.590,.4960],[.606,.5900],[.780,.6010],[.985,.6070],[1.050,.5960],[1.048,.5560],[.985,.5140],[.800,.4990]],.014),occhio=poligono(occhi)
  const bocca=tondi(doppio([[0,.268],[.540,.268],[.632,.290],[.650,.348],[.585,.388],[0,.380]]),.022),gola=poligono(bocca),lama=poligono(tondi([[.742,.462],[.728,.336],[.746,.300],[.828,.300],[.846,.452]],.018))
  lin(tub,{sd:p=>barF(RF.s(p),p[1]),zona:p=>p[2]<-1.50&&p[1]>.66&&p[1]<.84,...T({r:.0022,prof:.020,muro:57,m:57,buio:.75,sfondo:.9})})
  lin(tub,{sd:p=>occhio(RG.s(p),p[1]),zona:p=>p[2]<-1.55&&p[1]>.45&&p[1]<.66&&p[0]>.35,...lite?T({r:.0035,prof:.045,muro:57,m:57,sfondo:.6}):lente({w:.0018,r:.0012,bordo:.0040,prof:.058,fondo:57})})
  lin(tub,{sd:p=>gola(p[0],p[1]),zona:davanti,asse:A,...T({r:.010,prof:.045,muro:2,m:67,sfondo:.7})})
  lin(tub,{sd:p=>lama(p[0],p[1]),zona:p=>p[2]<-1.62&&p[1]<.50,asse:A,...T({r:.007,prof:.05,muro:2,m:19})})
  const neroF=x=>.236+.066*smoothstep(.55,.95,x),neroB=x=>.452-.030*smoothstep(.42,.62,x)-.040*smoothstep(.62,.95,x)
  lin(tub,{sd:p=>p[1]-neroF(p[0]),zona:p=>p[2]<-1.80&&p[1]<.42,asse:A,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.004,h:-.004}],bande:[{},{m:3,buio:.6},{m:18},{m:18}]})
  // ---- tail: the same bar in red, plate under it, the lower half of the bumper black
  const giuB=liscia([[0,.9840],[.5,.9850],[.80,.9920],[1.0,1.0040],[1.10,1.0140],[1.19,1.0270]],.05),suB=liscia([[0,1.0290],[.5,1.0310],[.80,1.0400],[1.0,1.0495],[1.10,1.0555],[1.19,1.0600]],.05)
  const fanali=tondi(doppio([[0,.9840],...orloF(giuB,.15,1.150,12),...orloF(suB,1.122,.15,12),[0,1.0290]]),.008),fanale=poligono(fanali)
  const incavo=poligono(tondi(doppio([[0,.716],[.182,.716],[.216,.750],[.206,.886],[.178,.912],[0,.912]]),.014)),retro=tondi([[.590,.5700],[.604,.5980],[.860,.6080],[.985,.6060],[.975,.5860],[.850,.5780]],.007),retroP=poligono(retro)
  lin(tub,{sd:p=>fanale(RB.s(p),p[1]),zona:p=>p[2]>1.70&&p[1]>.94&&p[1]<1.10,...T({r:.0022,prof:.024,muro:57,m:57,buio:.75,sfondo:.9})})
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:dietro,asse:B,...T({r:.008,prof:.014,muro:0,m:0,sfondo:.8,buio:.8})});const zN=P.dietro(0,.716).p[2]-.020;vasca(tub,p=>incavo(p[0],p[1]),p=>p[2]>2,zN,.014)
  lin(tub,{sd:p=>retroP(RD.s(p),p[1]),zona:p=>p[2]>1.7&&p[1]>.53&&p[1]<.65&&p[0]>.4,...T({r:.0020,prof:.014,muro:57,m:57,buio:.7,sfondo:.9})})
  lin(tub,{sd:p=>p[1]-neroB(p[0]),zona:p=>p[2]>1.80&&p[1]<.62,asse:B,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.005},{d:-.006,h:-.007}],bande:[{},{m:3,buio:.6},{m:18},{m:18}]})
  // ---- black sills and black rings round the wheels
  lin(tub,{sd:p=>p[1]-.322,zona:p=>p[0]>.4&&abs(p[2])<1.12&&p[1]<.52,asse:[1,0,0],livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.010,h:.005,s:0},{d:-.05,h:.008,s:0}],bande:[{},{m:3,buio:.6},{m:18},{m:18},{m:18}]})
  lin(tub,{sd:p=>arco(p)-.044,zona:p=>p[0]>.55&&arco(p)<.085&&arco(p)>-.03,livelli:[{d:.0012,h:0,s:0},{d:.0003,h:-.0024},{d:-.0006,h:.0024},{d:-.0030,h:.0052},{d:-.0200,h:.0060,s:0}],bande:[{},{m:3,buio:.6},{m:18,buio:.7},{m:18},{m:18},{m:18}]})
  archi(tub,S,fine,{r:.005,dentro:.055});lin(tub,{sd:p=>arco(p)-.0002,zona:p=>p[0]>.5&&abs(arco(p))<.02,...taglia(18)})
  // ---- doors, bonnet, hatch, joints of the bumpers, flush handles
  const porte=poligono(morbido([[-1.046,1.6],[-1.030,1.12],[-1.018,.90],[-1.004,.70],[-.990,.55],[-.976,.420],[-.945,.362],[-.875,.354],[.850,.350],[.935,.354],[.990,.415],[1.030,.520],[1.076,.655],[1.142,.800],[1.216,.950],[1.272,1.10],[1.330,1.6]],3,.25))
  const volge=p=>{if(p[2]>0||p[1]<.88||p[0]>.918)return porte(p[2],p[1]);const q=.918-p[0];return porte(p[2]-7.1*q*sqrt(q),p[1])/hypot(1,10.65*sqrt(q))}
  lin(tub,{sd:volge,zona:p=>p[0]>(p[2]<-.6?.790:.6)&&p[1]>.326&&p[2]>-1.20&&p[2]<1.50&&arco(p)>.049,...F})
  lin(tub,{sd:p=>p[2]-.125,zona:p=>p[0]>.6&&p[1]>.350&&abs(p[2]-.125)<.1,forza:p=>smoothstep(.356,.363,p[1]),...F})
  const cof=poligono(morbido(doppio([[0,-2.232],[.160,-2.228],[.320,-2.206],[.470,-2.150],[.590,-2.050],[.676,-1.910],[.730,-1.720],[.756,-1.500],[.764,-1.260],[.764,-1.06],[.762,-.88],[.755,-.60],[0,-.60]]),3,.25)),pz=x=>-1.163+.272*(x/.755)**2
  lin(tub,{sd:p=>rmax(.028,cof(p[0],p[2]),p[2]-pz(p[0])),zona:p=>p[2]<-.80&&p[1]>.735,forza:p=>p[2]<-1.22?1:smoothstep(.700,.704,p[0]),...F})
  calata(lin,tub,pz,.705,-.860)
  const xh=.676,baule=poligono(morbido(doppio([[0,.640],[.440,.640],[.535,.643],[.600,.668],[.634,.730],[.654,.82],[.668,.92],[.676,1.01],[.680,1.09],[.682,1.5],[0,1.5]]),3,.25))
  lin(tub,{sd:p=>rmax(.05,baule(p[0],p[1]),2.356-.11*(p[0]/.6)**2-p[2]),zona:p=>p[2]>1.98&&p[1]>.60,...F})
  lin(tub,{sd:p=>(p[1]-.655-(p[2]-1.800)*.85)*.762,zona:p=>p[0]>.7&&p[1]>.64&&p[1]<1.01&&p[2]>1.76&&p[2]<2.20&&arco(p)>.049,forza:p=>smoothstep(.984,.976,p[1]),...F})
  lin(tub,{sd:p=>(p[1]-.700+(p[2]+1.830)*.9)*.743,zona:p=>p[0]>.7&&p[1]>.62&&p[1]<.765&&p[2]>-1.92&&p[2]<-1.70&&arco(p)>.049,forza:p=>smoothstep(.756,.748,p[1]),...F})
  for(const z of [-.395,.795]){const y=S.riga(z)-.037,k=S.riga(1)-S.riga(0),q=p=>[p[2]-z,p[1]-y-k*(p[2]-z)],m=poligono(tondi([[-.110,.0145],[-.110,-.0135],[.110,-.0165],[.110,.0165]],.0125)),dito=poligono(tondi([[.034,.0095],[.034,-.0095],[.099,-.0110],[.099,.0110]],.0092)),zona=p=>p[0]>.6&&abs(p[2]-z)<.16&&abs(p[1]-y)<.08
    lin(tub,{sd:p=>m(...q(p)),zona,...lite?{livelli:[{d:.0018,h:0,s:0},{d:-.0018,h:0,s:0}],bande:[{},{m:3,buio:.5},{}]}:fuga({w:.0026,r:.0013,prof:.011,n:2})})
    if(!lite)lin(tub,{sd:p=>dito(...q(p)),zona,...tasca({r:.0045,prof:.0048,n:3,muro:0,m:0,buio:.9,sfondo:.92,piega:.0035})})}
  // ---- glass: windscreen, roof and hatch between two rails; the second joint is broad, the hinge of the hatch and a lip of black lie there
  const vetro=(p,a)=>dolce(.085,p[0]-(xr(p[2])-.042),.012-a[3]),fianco=(p,a)=>rmax(.02,.014-a[0],.016-a[2],a[1]+.032,.003-a[3]),lato=[[-2,.099],[.149,1.105],[1.138,3]].map(([z0,z1])=>(p,a)=>rmax(.03,.026-a[0],.028-a[2],a[1]+.047,.010-a[3],p[2]-z1,z0-p[2]))
  const giunti=[x=>.004-.115*x*x,x=>1.588+.06*x*x],semi=[.046,.070],giunto=(k,p)=>{const d=(p[2]-giunti[k](p[0]))*(k?1:-1);return max(d-semi[k],-d-semi[k]*(k?.55:1.15))}
  lin(cap,{sd:vetro,...vetroD({nero:.030,lite})})
  for(const [k,f] of giunti.entries()){
    lin(cap,{sd:p=>rmax(.012,giunto(k,p),p[0]-(xr(p[2])-.046)),zona:p=>p[1]>1.3,...taglia(2)})
    if(!lite)lin(cap,{sd:p=>p[2]-f(p[0]),zona:p=>p[1]>1.3&&p[0]<xr(p[2])-.045&&abs(p[2]-f(p[0]))<.08,forza:p=>1-smoothstep(-.054,-.048,p[0]-xr(p[2])),...fuga({w:k?.0052:.0030,r:.0012,prof:k?.010:.005,n:1})})}
  if(!lite)lin(cap,{sd:fianco,zona:(p,a)=>p[0]>.3&&a[1]<.05,...fuga({w:.0022,r:.0012,prof:.004,n:1})})
  lin(cap,{sd:fianco,zona:(p,a)=>p[0]>.3&&a[1]<.05,...taglia(51)})
  for(const f of lato)lin(cap,{sd:f,zona:(p,a)=>p[0]>.3&&a[1]<.05,...vetrata({nero:.007,g:.0068,h:.0036,lite})})
  lin(cap,{sd:(p,a)=>rmax(.01,a[3]-.0125,p[0]-.705),zona:(p,a)=>p[2]<-.78&&a[3]<.06,...taglia(3,{buio:.7})})
  {const cam=poligono(tondi(doppio([[0,-.318],[.060,-.318],[.120,-.100],[0,-.100]]),.02));lin(cap,{sd:p=>cam(p[0],p[2]),zona:p=>p[1]>1.15&&p[2]<.0&&p[0]<.2,...taglia(2)})
    if(!lite)for(const x of [-.030,.005,.034]){const h=Q.sopra(x,-.256);if(h)disco(mesh,Q.sopra,x,-.256,[[.0085,-.0032],[.0080,-.0029],[.0050,-.0030],[0,-.0029]],19,{seg:14})}}
  tub.raddoppia();const carica=poligono(tondi([[1.760,.940],[1.760,.850],[1.878,.850],[1.878,.940]],.016))
  lin(tub,{sd:p=>carica(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.68&&p[2]<1.96&&p[1]>.78,...F})
  // ================ parts
  const parti={},pezzo=(nome,f)=>{const a=mesh.count;f();if(!lite&&mesh.count>a)parti[nome]=[a,mesh.count]},lati=[[1,'R'],[-1,'L']]
  const inBarF=(m,p)=>m===57&&p[2]<-1.5&&p[1]>.66,inOcchio=(m,p)=>(m===57||m===2)&&p[2]<-1.5&&p[1]>.48&&p[1]<.64&&abs(p[0])>.5,inBarB=(m,p)=>m===57&&p[2]>1.5&&p[1]>.95,inRetro=(m,p)=>m===57&&p[2]>1.5&&p[1]<.66,inRete=(m,p)=>(m===67||m===2)&&p[2]<-1.9&&p[1]<.41&&abs(p[0])<.664
  const cava=!lite&&[inBarF,inOcchio,inBarB,inRetro,inRete].map(q=>{const f=estrai(tub,(m,p)=>p[0]>0&&q(m,p));estrai(tub,(m,p)=>p[0]<=0&&q(m,p));return f})
  tub.in(mesh,{specchio:false});cap.in(mesh)
  const fritta=new Map();if(!lite){const visti=new Set();for(let k=0;k<cap.M.length;k++)if(cap.M[k]===52)for(const i of [cap.T[3*k],cap.T[3*k+1],cap.T[3*k+2]])if(!visti.has(i)){visti.add(i);const p=cap.P[i];fritta.set([p[0],p[1],p[2]].map((v,c)=>round((c?v:abs(v))*5e4)).join(),min(1,max(0,(vetro(p,cap.A[i])+.007+.030+.026)/.026)))}}
  vani(mesh,S,lite);if(!lite)pancia(mesh,S,{xb:.70,zb:[-1.0,.98],pezzo})
  const filo=(w,h,d=.010)=>[[-d,-h],[w*.5,-h*.94],[w,-h*.40],[w,h*.40],[w*.5,h*.94],[-d,h]],spezza=(s0,s1,f,n)=>Array.from({length:n+1},(_,k)=>{const s=mix(s0,s1,k/n);return [s,f(s)]})
  // bar in front: one line of light, at each end three leaves that also blink
  pezzo('barF',()=>{if(!lite)for(const [l] of lati)mezzo(cava[0],mesh,l)
    due(mesh,RF.su,spezza(0,1.005,s=>giuF(s)+.0100,lite?20:52),filo(.0050,.0054),10,-.0090)
    for(const [l] of lati){flauti(mesh,RF.su,1.018,1.124,s=>(giuF(s)+suF(s))/2-.0012*smoothstep(1.05,1.124,s),.0064,13,l,{o:-.0085,n:44,p:.0012,lite})
      if(!lite)uno(mesh,RF.su,spezza(.02,1.0,s=>suF(s)-.0042,40),[[-.012,-.0010],[0,-.0009],[.0006,0],[0,.0009],[-.012,.0010]],55,-.0120,l)}})
  if(!lite)nicchia(mesh,RF.su,barra,1,{ins:-.0012,h0:-.0030,h1:-.030,n:64})
  // driving lamps: two square projectors in frames, a grille of fins beside them
  for(const [l,n] of lati){pezzo('lampF'+n,()=>{if(!lite)mezzo(cava[1],mesh,l)
      for(const [q,y,r] of [[.6575,.5465,.0222],[.7545,.5510,.0222],[.8500,.5545,.0214]]){const h=RG.su(q,y),a=RG.su(q-.026,y+r),b=RG.su(q+.026,y+r);if(!h||!a||!b)continue;const x=h.p[0],pg=max(-.9,min(1.2,(b.p[2]-a.p[2])/max(.02,b.p[0]-a.p[0])))*l*.75,z=max(a.p[2],b.p[2],h.p[2])+.006
        calice(mesh,[l*x,y,z],[[r*1.34,-.036],[r*1.34,-.0015],[r*1.31,0],[r*1.22,0],[r*1.19,-.0015],[r*1.16,-.010]],57,{seg:lite?16:40,n:6,sx:1.45,piega:pg});calice(mesh,[l*x,y,z],[[r*1.16,-.010],[r*1.13,-.0085],[r*1.04,-.0085],[r*1.02,-.010]],55,{seg:lite?16:40,n:6,sx:1.45,piega:pg})
        calice(mesh,[l*x,y,z],lite?[[r*1.02,-.010],[r*.6,-.004],[0,-.002]]:[[r*1.02,-.010],[r*.94,-.0072],[r*.78,-.0046],[r*.55,-.0026],[r*.28,-.0014],[0,-.0010]],56,{seg:lite?16:40,n:5,sx:1.45,piega:pg})}
      flauti(mesh,RG.su,.908,1.026,s=>.5835-.012*(s-.908),.0080,13,l,{o:-.0150,n:50,p:.0013,lite});flauti(mesh,RG.su,.908,1.012,s=>.5440+.10*(s-.908),.0215,57,l,{o:-.0165,n:44,p:.0016,lite})})
    if(!lite)nicchia(mesh,RG.su,occhi,l)}
  if(!lite)nicchia(mesh,P.davanti,bocca,1,{ins:-.0015,h0:-.006,h1:-.055,n:40,asse:A})
  pezzo('grille',()=>{if(!lite)for(const l of [1,-1])mezzo(cava[4],mesh,l);for(const y of [.306,.342])due(mesh,P.davanti,tratto([0,y],[.630,y+.004],lite?14:28),[[-.022,-.0035],[-.004,-.0055],[.001,-.003],[.0022,0],[.001,.003],[-.004,.0055],[-.022,.0035]],51,-.018)})
  labbro(mesh,P.davanti,{x0:.86,y:.208,su:.27,out:.020,m:18,lite})
  due(mesh,P.davanti,tratto([0,.226],[.520,.226],lite?10:24),[[-.010,-.0110],[.0060,-.0100],[.0078,-.0070],[.0078,.0070],[.0060,.0095],[-.010,.0105]],50,.002)
  for(let k=0;k<3;k++)due(mesh,P.davanti,tratto([.744+k*.004,.336+k*.040],[.836+k*.006,.336+k*.040],4),listello(.012,.0024),2,-.024)
  const zf=P.davanti(0,.480);pezzo('plateF',()=>targa(mesh,.478,zf.p[2]-.010,-1));pezzo('plateR',()=>targa(mesh,.804,zN+.010,1))
  rbox(mesh,[0,.9005,zN+.021],[.150,.0085,.022],26,{e:.12,seg:lite?[8,4]:[24,8]});if(!lite)for(const s of [-1,1])rbox(mesh,[s*.092,.8915,zN+.024],[.0165,.0018,.0085],10,{e:.25,seg:[10,6]})
  if(!lite){rbox(mesh,[0,.8985,zN+.042],[.0125,.0098,.0060],2,{e:.4,seg:[12,6]});telo(mesh,20,4,(u,v)=>{const q=2*PI*u,i=round(v*4),r=[.0062,.0054,.0050,.0030,0][i];return [r*cos(q),.8985+r*sin(q),zN+.048+[.0006,.0010,-.0004,.0006,.0010][i]]},(u,v)=>v<.45?51:19,{chiusa:true,verso:B})}
  stemma(mesh,P.sopra,-2.168,lite)
  // bar behind: split where the hatch opens; brake lamps in the outer parts, a red reflector below
  const gola2=RB.s(P.dietro(xh,1.008)?.p??[xh,1.008,2.4]),tagliaS=lite?[0,0]:[gola2-.0045,gola2+.0045]
  pezzo('barR',()=>{if(!lite)for(const [l] of lati)mezzo(cava[2],mesh,l)
    const fila=(s0,s1,f,prof,m,o,n)=>{const a=tagliaS[0],b=tagliaS[1];if(lite||s0>b||s1<a){if(s0<=0)due(mesh,RB.su,spezza(0,s1,f,n),prof,m,o);else for(const [l] of lati)uno(mesh,RB.su,spezza(s0,s1,f,n),prof,m,o,l);return}
      if(s0<=0)due(mesh,RB.su,spezza(0,a,f,round(n*.62)),prof,m,o);else for(const [l] of lati)uno(mesh,RB.su,spezza(s0,a,f,max(2,round(n*(a-s0)/(s1-s0)))),prof,m,o,l);for(const [l] of lati)uno(mesh,RB.su,spezza(b,s1,f,max(3,round(n*(s1-b)/(s1-s0)))),prof,m,o,l)}
    fila(0,1.118,s=>suB(s)-.0100,filo(.0050,.0050),9,-.0110,lite?20:54)
    fila(.455,1.112,s=>giuB(s)+.0215,[[-.010,-.0066],[.0020,-.0062],[.0034,-.0042],[.0038,0],[.0034,.0042],[.0020,.0062],[-.010,.0066]],8,-.0125,lite?12:34)
    fila(0,1.106,s=>giuB(s)+.0082,[[-.010,-.0044],[.0016,-.0040],[.0024,-.0026],[.0024,.0026],[.0016,.0040],[-.010,.0044]],7,-.0140,lite?16:40)})
  if(!lite)nicchia(mesh,RB.su,fanali,1,{ins:-.0012,h0:-.0030,h1:-.034,n:64})
  for(const [l,n] of lati){pezzo('lampR'+n,()=>{if(!lite)mezzo(cava[3],mesh,l);uno(mesh,RD.su,tratto([.622,.5850],[.760,.5905],5),filo(.0034,.0070),10,-.0080,l);uno(mesh,RD.su,tratto([.776,.5912],[.955,.5955],7),filo(.0034,.0068),7,-.0080,l)});if(!lite)nicchia(mesh,RD.su,retro,l,{ins:-.0010,h0:-.0028,h1:-.026})}
  scritta(mesh,'VOLTA',.034,(x,y)=>alza(P.dietro(x,.9475+y),.0004),50,{passo:1.15,peso:.095,t:.0030,faccia:50})
  scritta(mesh,'KEUKA',.0165,(x,y)=>alza(P.dietro(.545+x,.716+y),.0004),50,{passo:.5,peso:.11,t:.0022,faccia:50})
  // fins of the diffuser, a strip of aluminium across it
  for(const x of [.15,.32,.49])for(const s of [-1,1]){const h=P.dietro(s*x,.375);if(!h)continue;telo(mesh,8,6,(u,v)=>{const q=2*PI*u;return [s*x+.0035*cos(q),mix(.416,.318,v),h.p[2]-.020+(.026+.010*v)*sin(q)-.020*v]},18,{chiusa:true,verso:p=>[(p[0]-s*x)*30,0,p[2]-h.p[2]]})}
  due(mesh,P.dietro,tratto([0,.436],[.560,.436],lite?10:24),[[-.010,-.0085],[.0050,-.0078],[.0066,-.0050],[.0066,.0050],[.0050,.0074],[-.010,.0080]],50,.003)
  const mir=specchietto(mesh,(z,y)=>P.lato(z,y),{c:[1.000,1.142,-.698],w:.098,h:.064,d:.092,base:[[-.846,1.000],[-.694,.978],[-.678,1.017]],lite})
  if(!lite)for(const [k,n] of [[0,'L'],[1,'R']])parti['mirror'+n]=[mir[k].from,mir[k].to]
  pezzo('wiper',()=>{tergi(mesh,Q.sopra,[-.54,-1.018],[.12,-1.060],51);tergi(mesh,Q.sopra,[.03,-1.094],[.53,-.998],51)})
  spiona(mesh,P,{z0:-1.146,z1:-1.060,y0:S.riga(-1.10)+.030,y1:S.riga(-1.10)+.0265,lite})
  // third brake lamp in the black joint above the hatch
  {const riga3=(l,w,o,m,n=lite?6:14)=>{const a=[];for(let k=0;k<=n;k++){const x=mix(-l,l,k/n),h=Q.sopra(x,1.634+.06*x*x);if(h)a.push(alza(h,o))}sweep(mesh,a,[[-.001,-w],[.0007,-w*.92],[.0007,w*.92],[-.001,w]],m)};riga3(.210,.0125,-.0004,51);riga3(.180,.0046,.0002,8)}
  sensori(mesh,P.davanti,-1,[[.33,.425],[.700,.440]],lite);sensori(mesh,P.dietro,1,[[.40,.530],[.76,.520]],lite)
  const wm=ruotaKeuka(S,lite)
  finito(mesh,wm,S,track,lite);ritrova(mesh,parti);vita(mesh,S,track,{sporco:.13,eta:.04,alto:.24})
  const cop=p=>{const R=p[2]<0?p[1]>.66?RF:RG:p[1]>.7?RB:RD,g=p[0]<0?-1:1,s=R.s(p);for(const [a,b] of [[0,0],[0,.004],[0,-.004],[-.01,0],[.01,0],[-.02,.006],[-.02,-.006],[-.04,0]]){const h=R.su(g*max(.004,s+a),p[1]+b);if(h&&h.n.every(Number.isFinite))return h.n}return null};rifinisci(mesh,{fritta,coperchio:cop});rifinisci(wm)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...forme(mesh,S,mir,{roof:1.654,lip:1.548,hatch:2.31,cowl:-1.080,yCowl:1.062,start:-.06,end:1.68}),luogo:[1.055,.50,1.20,-.60,1.596,.765],tergi:[[-.54,1.102,-1.018,.70,84,-6,1],[.03,1.085,-1.094,.52,80,-8,1]],...lite?{}:{parts:parti}},rim:[.267,.1275,5],calipers:true}
}
export const provaKeuka=lite=>lamiere(keukaSpec(),lite)
