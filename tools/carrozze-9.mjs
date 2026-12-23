// Three cars of my first round, brought up to the later ones (Dec 23): the rally hatch Kestrel RS, the electric Volta E, the Stallion 69.
// The kit is in carrozze-2.mjs, lamps, glass and wear in carrozze-5.mjs. Metres in the car's frame: x right, y up, -z ahead.
import {Mesh,curve,smoothstep,mix,rbox,tube} from './coach.mjs'
import {Foglio,fuga,tasca,poligono,rettangolo,linea,rmax,sub,add,cross,dot,norm} from './lamiera.mjs'
import {liscia,breve,calotta,telo,tondino,listello,tratto,alza,due,targa,vani,disco,labbro,sensori,taglia,vetrata,archi,specchio,tergi,scarico,forme,lamiere,tornio,gomma,razze,mozzo,dadi,finito,scritta,calice,proiettore,rete,morbido,tondi,calata,doppio,presa,guide,segno,cornice,senza,sweep,t2} from './carrozze-2.mjs'
import {rotolo,rifinisci,estrai,mezzo,uno,nicchia,ritrova,specchietto,lente,vetroD,stemma,marchio,vita,flauti,vasca} from './carrozze-5.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,atan2,round,floor,ceil}=Math
// ---- what all three share
// A step whose bending begins and ends softly too: smoothstep starts to bend at once, and a mirrored line has a kink there, a ring round every wheel.
const molle=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*t*(t*(6*t-15)+10)}
// Lower and upper edge of an outline drawn on the rolled-out body, at the place s.
const bordi=pts=>s=>{let a=9,b=-9;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [x0,y0]=pts[j],[x1,y1]=pts[i];if(x0<=s!==x1<=s){const y=mix(y0,y1,(s-x0)/(x1-x0));a=min(a,y);b=max(b,y)}}return [a,b]}
// A closed outline with points close enough to follow a bent sheet.
const fitto=(pts,passo=.012)=>pts.flatMap((a,i)=>{const b=pts[(i+1)%pts.length],n=max(1,ceil(hypot(b[0]-a[0],b[1]-a[1])/passo));return Array.from({length:n},(_,k)=>[mix(a[0],b[0],k/n),mix(a[1],b[1],k/n)])})
// A guide of light: a rounded bead that stands out of its slot.
const filo=(w,h)=>[[-.010,-h],[w*.5,-h*.94],[w,-h*.40],[w,h*.40],[w*.5,h*.94],[-.010,h]]
// A projector under a cover: black frame, mirror bowl, ball. It looks straight ahead, so it lies the deeper the more the cover leans back.
const occhio9=(mesh,su,q,y,r,l,{lite,n=2,sx=1,k=.75}={})=>{
  const h=su(q,y),a=su(q-r,y+r*.9),b=su(q+r,y+r*.9);if(!h||!a||!b)return;const sg=lite?14:36,pg=max(-.9,min(1.2,(b.p[2]-a.p[2])/max(.02,b.p[0]-a.p[0])))*l*k,z=max(a.p[2],b.p[2],h.p[2])+.004,c=[l*h.p[0],y,z],o={seg:sg,n,sx,piega:pg}
  calice(mesh,c,[[r*1.30,-.034],[r*1.30,-.0015],[r*1.27,0],[r*1.18,0],[r*1.15,-.0015],[r*1.12,-.010]],57,o);calice(mesh,c,[[r*1.12,-.010],[r*1.09,-.0085],[r*1.02,-.0085],[r,-.010]],55,o)
  calice(mesh,c,lite?[[r,-.010],[r*.6,-.004],[0,-.002]]:[[r,-.010],[r*.94,-.0072],[r*.78,-.0046],[r*.55,-.0026],[r*.28,-.0014],[0,-.0010]],56,o)}
// Where the corners of the dotted strips lie between the black and the clear glass (rifinisci wants it). L: [zone, distance field, width of the black]
const stampe=(cap,L)=>{const m=new Map();for(let k=0;k<cap.M.length;k++)if(cap.M[k]===52)for(const i of [cap.T[3*k],cap.T[3*k+1],cap.T[3*k+2]]){const p=cap.P[i];for(const [zona,sd,nero] of L)if(zona(p)){m.set(p.map((v,c)=>round((c?v:abs(v))*5e4)).join(),min(1,max(0,(sd(p,cap.A[i])+.007+nero+.026)/.026)));break}}return m}
// The normal of the clear cover over a place inside a lamp.
const copre=(R,p)=>{const g=p[0]<0?-1:1,s=R.s(p);for(const [a,b] of [[0,0],[0,.006],[0,.014],[0,.026],[0,-.006],[-.01,.01],[.01,.01],[-.02,.02],[-.04,.02],[0,.04]]){const h=R.su(g*max(.004,s+a),p[1]+b);if(h&&h.n.every(Number.isFinite))return h.n}return null}
// A sheet of rubber that hangs behind a wheel: 6 mm thick, a strip of aluminium with three bolts on top.
function lembo(mesh,s,{x,z,y0,y1,w=.1025,m=16,testo,lite}){
  const t=.003,at=(u,v,g)=>[s*(x+(u-.5)*2*w*(1-.05*pow(v,9))),mix(y0,y1,v),z+.032*v*v+.006*sin(PI*u)*v+g*t],nu=lite?3:8,nv=lite?4:12,giro=[]
  for(const g of [1,-1])telo(mesh,nu,nv,(u,v)=>at(u,v,g),m,{verso:[0,0,g]})
  for(let i=0;i<=nv;i++)giro.push([0,i/nv]);for(let i=1;i<=nu;i++)giro.push([i/nu,1]);for(let i=nv-1;i>=0;i--)giro.push([1,i/nv])
  telo(mesh,giro.length-1,1,(u,v)=>{const [a,b]=giro[round(u*(giro.length-1))];return at(a,b,v>.5?1:-1)},m,{verso:p=>[p[0]-s*x,p[1]-(y0+y1)/2-.05,0]})
  for(const g of lite?[1]:[1,-1]){rbox(mesh,[s*x,y0-.014,z+g*(t+.0012)],[w*.96,.0100,.0015],50,{e:.15,seg:lite?[8,4]:[20,6]});if(!lite)for(const d of [-.75,0,.75])calice(mesh,[s*x+d*w,y0-.014,z+g*(t+.0026)],[[.0068,-.001],[.0068,.0010],[.0050,.0012],[.0050,.0040],[.0040,.0048],[0,.0048]],36,{dir:g,seg:12})}
  if(testo&&!lite)scritta(mesh,testo,.0245,(a,b)=>{const v=.80-b/(y0-y1),u=.5+a/(2*w);return {p:at(s*(u-.5)+.5,v,1).map((c,i)=>i===0?s*x+a:c),n:[0,0,1]}},62,{t:.0005,peso:.10,passo:.30})
}
// ================================================================ Kestrel RS
function rallySpec(){
  const naso=-2.07,coda=1.93,R=.325,axles=[-1.28,1.28],Ra=.372,ya=.338
  const W=liscia([[naso,.80],[-1.75,.855],[-1.28,.868],[-.75,.848],[0,.842],[.6,.848],[1.28,.872],[1.7,.862],[coda,.80]])
  const S={naso,coda,axles,R,Ra,ya,punta:{len:.42,n:3.1},fondo:{len:.34,n:3.6},passo:.030,fitto:.016}
  S.sotto=liscia([[naso,.215],[-1.85,.185],[-1.6,.175],[1.6,.175],[1.75,.21],[coda,.26]])
  S.cinta=liscia([[naso,.675],[-1.85,.755],[-1.5,.815],[-1.28,.84],[-.92,.885],[-.5,.915],[0,.935],[.7,.96],[1.28,.975],[1.7,.965],[coda,.955]])
  S.alto=liscia([[naso,.70],[-1.9,.80],[-1.7,.845],[-1.28,.905],[-.95,.955],[-.5,.965],[0,.975],[1.0,.985],[1.7,.975],[coda,.965]])
  S.cresta=2.15;S.spalla={w:z=>mix(.075,.06,molle(-1.3,-.5,z)),h:z=>mix(.085,.07,molle(-1.3,-.5,z))}
  // Box wings: square-shouldered blisters over both wheels, running into the bumpers.
  const blister=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){
    const out=k?z>za:z<za,dz=abs(z-za)*(out?.55:1),dy=max(0,y-ya),p=3.4,rho=pow(pow(dz,p)+pow(dy*.98,p),1/p)
    b=max(b,(k?.024:.020)*(1-molle(Ra+.035,Ra+.165,rho)))}
    return b*molle(naso+.0,naso+.34,z)*molle(coda-.0,coda-.32,z)}
  S.X=(z,y)=>{
    const yb=S.sotto(z),yc=.735+.045*z*.4,yS=S.cinta(z)-.07,porta=molle(-.90,-.60,z)*molle(.90,.60,z)
    let x=W(z)
    if(y<yc){const t=(yc-y)/(yc-yb);x-=.045*pow(t,2.4)}else{const t=(y-yc)/max(.05,yS-yc);x-=.022*t*t}
    // the crease under the windows and the hollow of the door below it
    const t=1-min(1,abs(y-yc)/.12);x+=.006*t*t
    x-=porta*.014*sin(PI*min(1,max(0,(y-.33)/(yc-.33))))**2.2
    return x+blister(z,y)}
  S.linee=[{y:z=>.735+.045*z*.4}];S.righe={sotto:3,orlo:3,lati:22,spalla:8,tetto:30}
  S.F={zona:.68,p:3,arco:.0,f:breve([[.12,.085],[.2,.05],[.28,.02],[.38,.003],[.46,0],[.55,.012],[.62,.035],[.68,.075],[.73,.13],[.8,.24]])}
  S.B={zona:.54,p:3,arco:.0,f:breve([[.15,.10],[.26,.045],[.36,.012],[.46,0],[.56,.004],[.62,.03],[.7,.055],[.85,.085],[.96,.12],[1.0,.16]])}
  // power bulge with its scoop, and a crease along each side of the bonnet
  S.gobba=(x,z)=>.013*(1-molle(.12,.56,x))*molle(-2.08,-1.30,z)*molle(-.80,-1.20,z)
  S.tetto={n:[16,8,44,16],yE:liscia([[-.3,1.318],[.2,1.338],[.8,1.332],[1.4,1.305]]),
    colmo:liscia([[-.32,1.352],[0,1.398],[.4,1.418],[.9,1.408],[1.42,1.352]]),
    base:{zf:-.955,bf:.17,r:.07,w:liscia([[-.95,.70],[-.4,.735],[.2,.745],[.8,.735],[1.3,.70],[1.8,.655]]),zr:1.735,br:.07,rr:.08},
    tetto:{zf:-.255,bf:.075,r:.055,w:liscia([[-.3,.545],[.2,.56],[.8,.553],[1.4,.525]]),zr:1.385,br:.045,rr:.06},
    curva:[[.012,.014],[.016,.018],[.02,.03]],orlo:[.05,.032,.05],radice:(z,t)=>.004+.05*smoothstep(1.0,1.35,z)*(1-smoothstep(1.6,1.7,z)),righe:{vetro:16,orlo:8,tetto:15}}
  S.nor=.13;S.opaco=24;S.cupi=4;S.celle=(x,y,z,m)=>m?.22:.070
  return S
}
function ruotaRally(S,lite){
  const w=new Mesh(),rim=.226,hw=.1075,n=12,xf=hw*.60,nq=PI/n,X=(r,q)=>{const s=r*sin(nq-abs(q)),k=smoothstep(.055,rim-.03,r);return mix(xf-.040,xf+.004,pow(k,.8))-.0035*min(1,s/.011)**2*smoothstep(.07,.10,r)-.006*smoothstep(.05,.03,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:48,profondo:.0095,taglio:.34,spalla:.90});marchio(w,S.R,rim,hw,'CONDOR RALLYE  225/40R18',lite)
  const mezzo=(r,ws)=>r*tan(nq)-ws/cos(nq),a=.082,b=rim-.027,fin=poligono([[a,-mezzo(a,.0092)],[b,-mezzo(b,.0068)],[b,mezzo(b,.0068)],[a,mezzo(a,.0092)]],.0065)
  razze(w,{n,r0:.030,r1:rim-.0125,X,lite,nr:12,nq:8,tagli:[{sd:p=>fin(p[1],p[2]),livelli:tasca({r:.0032,prof:.020,n:lite?1:3}).livelli.slice(0,lite?2:4).concat([{d:-.0010,h:-.022}]),bande:[...Array(lite?2:4).fill({}),{m:4,buio:.55},{m:-1}]}]})
  mozzo(w,{rim,hw,xf,disco:.83,lite});dadi(w,5,.0572,xf-.044,{lite,h:.016,m:15,sfasa:.1})
  tornio(w,[[xf-.045,.0315],[xf-.030,.0305],[xf-.027,.028],[xf-.0262,.020],[xf-.0275,0]],k=>k<2?4:2,lite?24:40)
  return w
}
// Volta E: five broad blades, bright faces over black, slots to let the brakes breathe.
function ruotaVolta(S,lite){
  const w=new Mesh(),rim=.262,hw=.125,n=5,xf=hw*.74,X=(r,q)=>{const k=smoothstep(.03,rim-.02,r);return xf-.012+.012*k-.006*smoothstep(rim*.55,rim-.02,r)*(1-smoothstep(.0,.5,abs(q)))-.004*smoothstep(.055,.03,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:78,profondo:.0065,taglio:.10,spalla:.88,inclina:.3})
  const giro=(r,q)=>[r*cos(q),r*sin(q)],L=[],D=[]
  for(let i=0;i<=8;i++)L.push(giro(mix(.066,rim-.022,i/8),mix(-.34,-.44,i/8)));for(let i=8;i>=0;i--)L.push(giro(mix(.066,rim-.022,i/8),mix(-.02,.16,pow(i/8,.8))))
  for(let i=0;i<=8;i++)D.push(giro(mix(.098,rim-.034,i/8),mix(-.20,-.345,i/8)));for(let i=8;i>=0;i--)D.push(giro(mix(.098,rim-.034,i/8),mix(-.10,-.13,i/8)))
  const nero=poligono(L,0),buco=poligono(D,0),fine=poligono([[.085,.26],[rim-.032,.375],[rim-.032,.420],[.085,.350]].map(([r,q])=>giro(r,q)),0)
  razze(w,{n,r0:.028,r1:rim-.0125,X,lite,nr:14,nq:22,tagli:[
    {sd:p=>nero(p[1],p[2]),...tasca({r:.0022,prof:.0075,muro:2,m:2,buio:.8,sfondo:.9,n:2})},
    {sd:p=>buco(p[1],p[2]),zona:p=>true,livelli:[{d:0,h:0,s:0},{d:-.0012,h:-.0016,s:1.6},{d:-.0016,h:-.02}],bande:[{},{},{m:2,buio:.5},{m:-1}]},
    {sd:p=>fine(p[1],p[2]),...tasca({r:.0012,prof:.003,muro:2,m:2,buio:.8,sfondo:.9,n:1})}]})
  mozzo(w,{rim,hw,xf,disco:.80,lite})
  tornio(w,[[xf-.018,.0285],[xf-.0105,.0282],[xf-.0095,.026],[xf-.009,.018],[xf-.0095,0]],k=>k<2?4:2,lite?24:40)
  return w
}
// Stallion 69: five pressed spokes in chrome over black, a trim ring, tall tyre.
function ruotaFast(S,lite){
  const w=new Mesh(),rim=.200,hw=.1125,n=5,xf=hw*.66,nq=PI/n,X=(r,q)=>{const s=r*sin(nq-abs(q)),k=smoothstep(.05,rim-.03,r);return xf-.004+.010*sin(PI*min(1,max(0,(r-.05)/(rim-.075))))*(1-smoothstep(.012,.03,s))-.012*k-.006*smoothstep(.052,.040,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:72,profondo:.006,taglio:.16,spalla:.84,inclina:.5,sfasa:[0,.5,0,.5,0]})
  const s_=S.R-rim,sp=r=>{const k=(r-rim)/s_;return hw*(k<.6?mix(.965,1,min(1,(k-.36)/.24)):mix(1,.965,(k-.6)/.26))+.0004}
  if(!lite)for(const g of [0,PI])scritta(w,'CONDOR GT-70',.030,(x,y)=>{const r=rim+s_*.585+y,q=g+x/(rim+s_*.585);return {p:[sp(r),r*cos(q),-r*sin(q)],n:[1,0,0]}},27,{t:.0012,peso:.095,passo:.36})
  const mezzo=(r,ws)=>r*tan(nq)-ws/cos(nq),a=.072,b=rim-.026,F=k=>poligono([[a+k,-mezzo(a,.024)-.003+k],[mix(a,b,.55),-mezzo(mix(a,b,.55),.0195)+k*.9],[b-k,-mezzo(b,.028)+k*.6],[b-k,mezzo(b,.028)-k*.6],[mix(a,b,.55),mezzo(mix(a,b,.55),.0195)-k*.9],[a+k,mezzo(a,.024)+.003-k]],.007),largo=F(0),stretto=F(.0085)
  razze(w,{n,r0:.038,r1:rim-.0125,X,m:5,lite,nr:12,nq:16,tagli:[
    {sd:p=>largo(p[1],p[2]),...tasca({r:.003,prof:.009,muro:2,m:2,buio:.75,sfondo:.85,n:lite?1:3})},
    {sd:p=>stretto(p[1],p[2]),livelli:[{d:0,h:0,s:0},{d:-.0014,h:-.0014,s:1.6},{d:-.0018,h:-.018}],bande:[{},{},{m:3,buio:.5},{m:-1}]}]})
  mozzo(w,{rim,hw,xf,disco:.78,lite,cromo:5});dadi(w,5,.0572,xf-.006,{lite,h:.018,sfasa:.5})
  tornio(w,[[xf-.012,.041],[xf+.010,.0395],[xf+.018,.035],[xf+.021,.026],[xf+.0205,.022],[xf+.0225,.0205],[xf+.0232,0]],k=>k<4?5:k<5?3:2,lite?28:48)
  return w
}
// Pull handle in a shallow bowl.
function maniglia(mesh,lato,z,y,{l=.085,m=0,lite,h=.0125,fuori=.018,conca=true}={}){
  for(const s of [-1,1]){const nu=lite?8:14,nv=lite?8:12
    telo(mesh,nu,nv,(u,v)=>{const t=2*u-1,q=2*PI*v,a=lato(z+t*l,y);const x=(a?a.p[0]:.85)+fuori*(1-pow(abs(t),5))-.004,k=1-pow(abs(t),8)*.55;return [s*(x+.0062*k*cos(q)),y+h*k*sin(q),z+t*l]},m,{verso:p=>{const a=lato(p[2],y),x=(a?a.p[0]:.85)+fuori-.004;return [s*(abs(p[0])-x)*40,(p[1]-y)*40,0]}})
    const a=conca&&lato(z+l*.86,y);if(a)calice2(mesh,[s*(a.p[0]+.0006),y+.001,z-l*.45],s)
  }
}
const calice2=(mesh,[x,y,z],s)=>telo(mesh,14,2,(u,v)=>{const q=2*PI*u,r=[.024,.022,0][round(v*2)];return [x+s*[0,-.0002,-.0006][round(v*2)],y+r*.62*sin(q),z+r*1.6*cos(q)]},3,{chiusa:true,verso:[s,0,0],buio:.35})
// ================================================================ Kestrel RS, the car
export function rally({lite=false}={}){
  const S=rallySpec(),{t,tub,c,cap,P,Q,fine}=lamiere(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),track=.785,A=[0,0,-1],B=[0,0,1],n3=lite?1:2
  const davanti=p=>p[2]<-1.45,dietro=p=>p[2]>1.4,F=senza(lite,{w:.0042,r:.0032,n:lite?1:2}),T=o=>tasca({n:n3,...o})
  // lamps are drawn on the body rolled out flat, so they keep their shape round the corner; a loose piece keeps its corners in one run of the list
  const RF=rotolo(P,-1,.675,-1.2),RB=rotolo(P,1,.845,1.2),sF=x=>RF.s(P.davanti(x,.675).p),sB=x=>RB.s(P.dietro(x,.845).p),parti={},pezzo=(nome,f)=>{const a=mesh.count;f();if(!lite&&mesh.count>a)parti[nome]=[a,mesh.count]},lati=[[1,'R'],[-1,'L']]
  // ---- box wings: pressed out of the flank, a crisp edge all round
  const ala=[poligono(morbido([[-.862,.02],[-.862,.60],[-.915,.740],[-.990,.776],[-1.50,.776],[-1.645,.71],[-1.735,.56],[-1.765,.02]],2,.18)),poligono(morbido([[.845,.02],[.845,.60],[.895,.735],[.970,.771],[1.52,.771],[1.665,.71],[1.745,.56],[1.775,.02]],2,.18))]
  for(const [k,w] of ala.entries())lin(tub,{sd:p=>w(p[2],p[1]),zona:p=>p[0]>.5&&(k?p[2]>.6:p[2]<-.6),asse:[1,0,0],livelli:[{d:.015,h:0,s:0},{d:.0085,h:.004,s:-1.1},{d:-.002,h:.0205,s:-1.1},{d:-.0095,h:.026,s:0}],bande:[{},{},{},{},{}]})
  // ---- nose: big intake, slim grille between the lamps, fog lamps, lamps
  const bocca=poligono(morbido(doppio([[0,.258],[.385,.258],[.425,.300],[.468,.470],[.448,.508],[0,.508]]),2)),griglia=poligono([[-.405,.694],[-.392,.632],[.392,.632],[.405,.694]],.010)
  const pod=poligono(morbido([[.535,.520],[.500,.300],[.560,.285],[.770,.310],[.812,.440],[.790,.520]],2)),occhi=morbido([[.425,.700],[.418,.622],[.480,.606],[.800,.634],[.845,.668],[.842,.716],[.640,.744]],2,.2).map(([x,y])=>[sF(x),y]),faro=poligono(occhi),bF=bordi(occhi)
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:davanti,asse:A,...T({r:.012,prof:.075,muro:2,m:19})})
  lin(tub,{sd:p=>griglia(p[0],p[1]),zona:davanti,asse:A,...T({r:.005,prof:.034,muro:2,m:19})})
  lin(tub,{sd:p=>pod(p[0],p[1]),zona:davanti,asse:A,...T({r:.009,prof:.045,muro:2,m:18,sfondo:.6})})
  lin(tub,{sd:p=>faro(RF.s(p),p[1]),zona:p=>p[2]<-1.35&&p[1]>.56&&p[1]<.79&&p[0]>.36,...lite?T({r:.0032,prof:.045,muro:57,m:57,sfondo:.6}):lente({w:.0022,r:.0014,bordo:.0045,prof:.060,fondo:57})})
  // ---- tail: lamps, plate recess, lower black part, reflectors
  const incavo=poligono(morbido(doppio([[0,.590],[.300,.590],[.325,.735],[0,.742]]),2,.12)),catad=poligono([[.60,.452],[.60,.428],[.775,.436],[.775,.460]],.008)
  const port=poligono(morbido(doppio([[0,.552],[.555,.552],[.615,.60],[.648,.88],[.632,.965],[.630,1.4],[0,1.4]]),3,.14))
  // (each tail lamp in two housings: the gap of the hatch runs between them)
  const xG=y=>{let a=.5,b=.76;for(let i=0;i<30;i++){const c=(a+b)/2;port(c,y)<0?a=c:b=c}return (a+b)/2},g9=.0088,gA=sB(xG(.789)),gB=sB(xG(.903)),fanA=tondi([[.505,.812],[.556,.790],[gA-g9,.7885],[gB-g9,.9035],[.601,.9050],[.520,.8930]],.008),fanB=tondi([[gA+g9,.7884],[.962,.7865],[.982,.8920],[gB+g9,.9030]],.010),dA=poligono(fanA),dB=poligono(fanB),sM=y=>mix(gA,gB,(y-.789)/.114)
  lin(tub,{sd:p=>{const s=RB.s(p);return min(dA(s,p[1]),dB(s,p[1]))},zona:p=>p[2]>1.50&&p[1]>.76&&p[1]<.93&&p[0]>.45,...T({r:.0022,prof:.026,muro:57,m:57,buio:.75,sfondo:.9})})
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:dietro,asse:B,...T({r:.012,prof:.034,muro:0,m:0,sfondo:.8,buio:.8})})
  lin(tub,{sd:p=>p[1]-(.402-.10*smoothstep(.45,.80,p[0])),zona:p=>p[2]>1.70&&p[1]<.6,asse:B,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.004},{d:-.006,h:-.006}],bande:[{},{m:3,buio:.6},{m:18},{m:18}]})
  lin(tub,{sd:p=>catad(p[0],p[1]),zona:p=>p[2]>1.6,asse:B,...T({r:.002,prof:.004,muro:2,m:7,sfondo:1})})
  lin(tub,{sd:p=>p[1]-.262,zona:p=>p[0]>.4&&abs(p[2])<1.0&&p[1]<.45,asse:[1,0,0],livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.02,h:.006,s:0},{d:-.05,h:.008,s:0}],bande:[{},{m:3,buio:.6},{m:18},{m:18},{m:18}]})
  {const dita=poligono(morbido([[.243,.774],[.377,.774],[.386,.802],[.377,.830],[.243,.830],[.234,.802]],2,.2)),spia=poligono([[-1.678,.590],[-1.596,.594],[-1.592,.614],[-1.670,.612]],.004)
    lin(tub,{sd:p=>dita(p[2],p[1]),zona:p=>p[0]>.6&&abs(p[2]-.31)<.13&&abs(p[1]-.802)<.075,asse:[1,0,0],...T({r:.009,prof:.013,muro:0,m:0,sfondo:.72,buio:.80})})
    lin(tub,{sd:p=>spia(p[2],p[1]),zona:p=>p[0]>.6&&abs(p[2]+1.635)<.08&&abs(p[1]-.602)<.05,asse:[1,0,0],...lite?{livelli:[{d:0,h:0,s:0},{d:-.0014,h:.0035}],bande:[{},{m:13},{m:13}]}:{livelli:[{d:0,h:0,s:0},{d:-.0012,h:-.0030},{d:-.0024,h:-.0030},{d:-.0027,h:.0026,s:-1.4},{d:-.0062,h:.0052,s:0}],bande:[{},{m:2,buio:.6},{m:2,buio:.6},{m:13},{m:13},{m:13}]}})}
  archi(tub,S,fine,{r:.007,dentro:.078})
  // ---- bonnet: two louvred vents; behind the front wheel a slot for the hot air
  const sfogo=poligono(tondi([[.300,-1.52],[.500,-1.44],[.520,-1.17],[.335,-1.22]],.026)),branchia=poligono(morbido([[-.862,.66],[-.875,.56],[-.822,.50],[-.812,.665]],2,.18))
  lin(tub,{sd:p=>sfogo(p[0],p[2]),zona:p=>p[1]>.6&&p[2]<-.95,asse:[0,1,0],...T({r:.006,prof:.030,muro:2,m:19})})
  // ---- shut lines
  const porta=poligono(morbido([[-.812,1.3],[-.800,.62],[-.785,.30],[-.70,.284],[.33,.284],[.415,.34],[.455,.80],[.475,1.3]],3,.12))
  lin(tub,{sd:p=>porta(p[2],p[1]),zona:p=>p[0]>.55&&p[1]>.27&&abs(p[2])<1,...F})
  const cof=poligono(morbido(doppio([[0,-1.905],[.35,-1.890],[.58,-1.825],[.700,-1.62],[.735,-1.2],[.742,-.60],[0,-.60]]),3,.2)),pz=x=>-1.018+.185*(x/.74)**2
  lin(tub,{sd:p=>cof(p[0],p[2]),zona:p=>p[2]<pz(p[0])&&p[1]>.66,...F})
  calata(lin,tub,pz,.722,-.805)
  lin(tub,{sd:p=>port(p[0],p[1]),zona:p=>p[2]>1.5&&p[1]>.5,...F})
  lin(tub,{sd:p=>p[2]+1.50-.35*(p[1]-.6),zona:p=>p[0]>.7185&&p[1]>S.ya+.3&&p[2]<-1.3&&p[2]>-1.6,...F}) // bumper to wing, as far as the bonnet
  lin(tub,{sd:p=>(p[1]-.62-(p[2]-1.515)*1.05)*.69,zona:p=>p[0]>.72&&p[1]>.58&&p[1]<.792&&p[2]>1.45&&p[2]<1.74,...F})
  // ---- glass: black band, door glass, small rear quarter with a kink, screens
  const zB=y=>.425+.03*(1.2-y),zD=y=>1.00+.55*(y-1.0),kink=(p,a)=>rmax(.03,zB(p[1])+.022-p[2],.036-a[2],(p[2]-zD(p[1]))*.87,.014-a[3])
  lin(cap,{sd:(p,a)=>rmax(.02,.016-a[0],.020-a[2],(p[2]-zD(p[1])-.030)*.87,.003-a[3]),zona:(p,a)=>p[0]>.2&&a[1]<.05,...taglia(51)})
  lin(cap,{sd:(p,a)=>rmax(.02,.032-a[0],.034-a[2],p[2]-zB(p[1])+.022,.012-a[3]),zona:(p,a)=>p[0]>.3&&a[1]<-.1,...vetrata({nero:.008,lite})})
  lin(cap,{sd:kink,zona:(p,a)=>p[0]>.3&&a[1]<.02,...vetrata({nero:.008,lite})})
  const parabrezza=(p,a)=>rmax(.085,a[0]+.040,.032-a[2],.010-a[3]),lunotto=(p,a)=>rmax(.06,.085-a[1],.055-a[2],.045-a[3])
  lin(cap,{sd:parabrezza,zona:(p,a)=>p[2]<.1,...vetroD({nero:.022,lite})})
  lin(cap,{sd:lunotto,zona:(p,a)=>p[2]>.9&&a[1]>-.1,...vetroD({nero:.025,lite})})
  lin(cap,{sd:(p,a)=>rmax(.03,.010-a[0],.014-a[2],p[2]-zB(p[1])),zona:(p,a)=>p[0]>.3&&a[1]<-.2,...F})
  lin(cap,{sd:(p,a)=>rmax(.03,.030-a[1],.020-a[2]),zona:(p,a)=>p[2]>.95&&a[1]>-.15&&a[2]>-.1,...F})
  // the fuel flap is on the right only
  tub.raddoppia();lin(tub,{sd:p=>hypot(p[2]-1.27,(p[1]-.850)*1.02)-.056,zona:p=>p[0]>.6&&abs(p[2]-1.27)<.14&&p[1]>.72,...senza(lite,{w:.0036,r:.0026,n:lite?1:2})})
  // what can come off: the bowls of the lamps leave the sheet and go into the pieces
  const inF=p=>p[2]<-1.4&&p[1]>.545&&p[1]<.79&&abs(p[0])>.4085,inB=p=>p[2]>1.45&&p[1]>.74&&p[1]<.94&&RB.s(p)>sM(p[1]),buca=(m,p)=>(m===57||m===2)&&inF(p)||m===57&&inB(p)
  const guscioF=!lite&&estrai(tub,(m,p)=>p[0]>0&&(m===57||m===2)&&inF(p)),guscioB=!lite&&estrai(tub,(m,p)=>p[0]>0&&m===57&&inB(p));if(!lite)estrai(tub,(m,p)=>p[0]<0&&buca(m,p))
  tub.in(mesh,{specchio:false});cap.in(mesh)
  const fritta=lite?new Map():stampe(cap,[[p=>p[2]<.1,parabrezza,.022],[p=>p[2]>.9,lunotto,.025]])
  // ---- parts
  vani(mesh,S,lite)
  const giu=(h,z,x,y)=>h&&[x,y,h.p[2]+z]
  if(lite)for(let y=.295;y<.49;y+=.036)due(mesh,P.davanti,tratto([0,y],[.40+(y-.3)*.25,y],10),listello(.008,.003),2,-.045)
  else pezzo('grille',()=>{rete(mesh,bocca,P.davanti,[-.47,.47,.262,.51],.036,{o:-.040});rete(mesh,griglia,P.davanti,[-.41,.41,.636,.70],.024,{o:-.016,t:.0022});for(const [pts,o,g] of [[morbido(doppio([[0,.2625],[.383,.2625],[.421,.303],[.4625,.470],[.4435,.5035],[0,.5035]]),2),-.040,.0052],[tondi([[-.4005,.6900],[-.3885,.6360],[.3885,.6360],[.4005,.6900]],.006),-.016,.0034]])sweep(mesh,fitto(pts,.02).map(([x,y])=>{const h=P.davanti(x,y);return h&&{p:[x,y,h.p[2]-o],n:[0,0,-1]}}).filter(Boolean),[[-.012,-g],[.0020,-g*.9],[.0034,0],[.0020,g*.9],[-.012,g]],51,{closed:true})})
  // splitter: a blade under the bumper, on two stays
  pezzo('lip',()=>telo(mesh,lite?20:36,8,(u,v)=>{const x=mix(-.80,.80,u),k=pow(abs(x)/.80,3.2),z0=-2.115+.30*k,q=[[.30,.203],[.02,.203],[.004,.201],[0,.197],[.004,.193],[.02,.190],[.30,.188],[.301,.195],[.30,.203]][round(v*8)];return [x,q[1],z0+q[0]]},51,{verso:p=>[0,(p[1]-.196)*99,p[2]<-2.0?-1:-.2]}))
  // head lamps: a brow of light that turns down at the outer end, two round projectors deep under the cover, a strip of amber along the lower edge, ribs between them
  const ciglio=[];for(let k=0;k<=(lite?12:30);k++){const s=mix(.446,.852,k/(lite?12:30));ciglio.push([s,bF(s)[1]-.0105])}for(const [s,d] of [[.866,.0125],[.874,.0190],[.877,.0290],[.875,.0390]])ciglio.push([s,bF(.852)[1]-d])
  for(const [l,n] of lati){
    pezzo('lampF'+n,()=>{if(!lite)mezzo(guscioF,mesh,l)
      uno(mesh,RF.su,ciglio,filo(.0048,.0048),10,-.0095,l);occhio9(mesh,RF.su,.548,.660,.0285,l,{lite});occhio9(mesh,RF.su,.702,.668,.0255,l,{lite})
      const am=[];for(let k=0;k<=(lite?6:20);k++){const s=mix(.470,.842,k/(lite?6:20));am.push([s,bF(s)[0]+.0100])}uno(mesh,RF.su,am,filo(.0036,.0034),13,-.0170,l)
      if(!lite)for(let k=0;k<17;k++){const s=[.446,.4545,.463,.4715,.480,.612,.6205,.629,.6375,.646,.758,.7665,.775,.7835,.792,.8005,.809][k],[a,b]=bF(s);uno(mesh,RF.su,tratto([s,a+.019],[s+.004,b-.021],4),[[-.012,-.0011],[0,-.0010],[.0007,0],[0,.0010],[-.012,.0011]],57,-.0200,l)}})
    if(!lite)nicchia(mesh,RF.su,occhi,l,{h1:-.066})
    // fog lamps: rim, bright ring, mirror bowl, ball
    const h=P.davanti(l*.645,.405);if(h)pezzo('fog'+n,()=>{const c=[l*.645,.405,h.p[2]+.010],o=q=>({seg:q,piega:l*.10});calice(mesh,c,[[.086,-.034],[.084,.004],[.080,.010],[.074,.010],[.070,.004]],51,o(lite?24:48));calice(mesh,c,[[.070,.004],[.0665,.0065],[.064,.004]],50,o(lite?24:48))
      calice(mesh,c,[[.064,.004],[.060,-.010],[.052,-.019],[.041,-.026],[.030,-.030],[.026,-.030]],55,o(lite?18:44));calice(mesh,c,[[.0265,-.031],[.0260,-.020],[.0245,-.018],[.0235,-.020]],57,o(lite?14:32));calice(mesh,c,[[.0235,-.020],[.021,-.0125],[.016,-.0085],[.009,-.0060],[0,-.0052]],56,o(lite?14:32))})}
  const zf=P.davanti(0,.563),zr=P.dietro(0,.665);pezzo('plateF',()=>targa(mesh,.568,zf.p[2]-.010,-1));pezzo('plateR',()=>targa(mesh,.665,zr.p[2]-.018,1))
  // hawk on the grille, name on the tail
  calice(mesh,[0,.664,P.davanti(0,.664).p[2]+.006],[[.032,-.004],[.032,.006],[.029,.009],[.025,.008]],5,{n:3,seg:lite?20:36,sy:.92});calice(mesh,[0,.664,P.davanti(0,.664).p[2]+.006],[[.025,.008],[0,.0095]],2,{n:3,seg:lite?20:36,sy:.92})
  for(const s of [-1,1])sweep(mesh,[[0,-.012],[s*.010,.004],[s*.020,.011]].map(([x,y])=>({p:[x,.664+y,P.davanti(0,.664).p[2]-.0032],n:[0,0,-1]})),[[-.001,-.0028],[.002,-.0014],[.002,.0014],[-.001,.0028]],5,{})
  scritta(mesh,'KESTREL',.030,(x,y)=>alza(P.dietro(x+.01,.808+y),.0004),50,{passo:.55,t:.0030});scritta(mesh,'RS',.040,(x,y)=>alza(P.dietro(x+.385,.700+y),.0004),50,{passo:.35,peso:.115,t:.0042,faccia:16})
  // tail lamps: a ring of light in each housing; between them reversing lamp inside, brake lamp and indicator outside, all with flutes
  {const an=(pts,g)=>due(mesh,(x,y)=>RB.su(x*g,y),fitto(pts,lite?.04:.012),filo(.0044,.0042),9,-.0100,{uno:true,flip:g<0,closed:true}),A9=tondi([[.5195,.8185],[.5605,.8010],[gA-g9-.0110,.7998],[gB-g9-.0110,.8922],[.6040,.8937],[.5315,.8840]],.010,4),B9=tondi([[gA+g9+.0110,.7997],[.9520,.7980],[.9695,.8812],[gB+g9+.0110,.8917]],.012,4),ym=s=>.8455
    for(const [l,n] of lati){an(A9,l);flauti(mesh,RB.su,.5560,gA-g9-.0235,ym,.0225,10,l,{n:22,lite})
      pezzo('lampR'+n,()=>{if(!lite)mezzo(guscioB,mesh,l);an(B9,l);flauti(mesh,RB.su,gA+g9+.0235,.8680,ym,.0225,8,l,{n:64,lite});flauti(mesh,RB.su,.8780,.9440,s=>.8455-.03*(s-.87),.0205,13,l,{n:22,lite})});if(!lite)nicchia(mesh,RB.su,fanB,l,{ins:-.0012,h0:-.0030,h1:-.034})}}
  const mir=specchietto(mesh,(z,y)=>P.lato(z,y),{c:[.912,1.000,-.560],w:.098,h:.062,d:.092,base:[[-.735,.882],[-.592,.866],[-.578,.902]],lite});if(!lite)for(const [k,n] of [[0,'L'],[1,'R']])parti['mirror'+n]=[mir[k].from,mir[k].to]
  for(const [s,n] of lati){
    pezzo('tip'+n,()=>scarico(mesh,s*.50,.265,1.55,1.945,.048,{lite,m:61}));rbox(mesh,[s*.42,.275,1.60],[.20,.075,.12],30,{e:.35,seg:lite?[12,6]:[20,10]})
    pezzo('flapF'+n,()=>lembo(mesh,s,{x:.785,z:-.905,y0:.40,y1:.092,lite}));pezzo('flapR'+n,()=>lembo(mesh,s,{x:.785,z:1.660,y0:.40,y1:.092,testo:'KESTREL',lite}))
  }
  // under the floor: a plate of aluminium below the engine, ribs, the exhaust with its boxes, arms to the wheels
  if(!lite){
    pezzo('under',()=>{const zA=-1.955,zB=-1.090,at=(u,v)=>{const x=mix(-.42,.42,u),z=mix(zA,zB,v),r=pow(max(0,cos(PI*(((u*4)%1)-.5))),6)*smoothstep(.10,.18,v)*smoothstep(.95,.88,v);return [x,S.sotto(z)-.013+.0045*r+.030*pow(1-v,8),z]};telo(mesh,40,24,at,32,{verso:[0,-1,0]});for(const u of [.04,.35,.65,.96])for(const v of [.20,.93]){const [x,y,z]=at(u,v);telo(mesh,10,2,(a,b)=>{const q=2*PI*a,r=[.0095,.0080,0][round(b*2)];return [x+r*cos(q),y-[0,.0050,.0058][round(b*2)],z+r*sin(q)]},36,{chiusa:true,verso:[0,-1,0]})}})
    telo(mesh,30,44,(u,v)=>{const x=mix(-.62,.62,u),z=mix(-1.02,1.18,v);return [x,S.sotto(z)-.0035-.0040*pow(max(0,cos(PI*(((u*7)%1)-.5))),2)*smoothstep(0,.06,v)*smoothstep(1,.94,v),z]},43,{verso:[0,-1,0]})
    const y=.168,g=(a,b,r=.030)=>tube(mesh,a,b,r,30,{seg:14});g([.04,y+.02,-1.12],[.04,y,-.62]);rbox(mesh,[.04,y+.002,-.42],[.070,.040,.20],30,{e:.5,seg:[16,8]});g([.04,y,-.24],[.04,y,.36]);rbox(mesh,[.04,y+.004,.62],[.105,.042,.27],30,{e:.45,seg:[18,8]});g([.04,y,.88],[.02,y+.03,1.12]);g([.02,y+.03,1.12],[.02,y+.09,1.50]);g([-.24,y+.10,1.54],[.24,y+.10,1.54],.026)
    for(const s of [-1,1])for(const [k,za] of S.axles.entries())for(const d of [-.13,.12])tube(mesh,[s*.36,.215,za+d*1.5],[s*.66,.255,za+d*.35],.015,30,{seg:8})}
  maniglia(mesh,(z,y)=>P.lato(z,y),.31,.802,{lite,l:.102,h:.0145,fuori:.021,conca:false})
  // bonnet pins, tow loops, parking eyes
  if(!lite)for(const s of [-1,1]){disco(mesh,P.sopra,s*.43,-1.745,[[.021,-.001],[.021,.0016],[.019,.0026],[.008,.0026],[.0075,.0095],[.005,.0115],[0,.012]],4,{seg:26});const h=P.sopra(s*.43,-1.745);if(h)tube(mesh,add(h.p,[-.017,.0062,.004]),add(h.p,[.019,.0062,-.004]),.0016,5,{seg:8})}
  {const h=P.davanti(-.395,.292),z=(h?.p[2]??-2.0)-.012,g=[];for(let k=0;k<=22;k++){const q=2*PI*k/22;g.push({p:[-.395+.021*cos(q),.292+.021*sin(q),z],n:[cos(q),sin(q),0]})}sweep(mesh,g,tondino(.0068,lite?6:10),16,{closed:true});tube(mesh,[-.395,.292,z+.018],[-.395,.292,z+.085],.009,16,{seg:lite?8:14})}
  pezzo('wiperL',()=>tergi(mesh,Q.sopra,[.05,-.915],[-.50,-.80],51));pezzo('wiperR',()=>tergi(mesh,Q.sopra,[.47,-.86],[-.03,-.875],51))
  { // rear wiper on the glass, high brake lamp, aerial
    const z=(x,y)=>Q.dietro(x,y),a=[];for(let k=0;k<=8;k++){const h=alza(z(mix(.02,-.36,k/8),mix(1.045,1.075,k/8)),.012);if(h)a.push(h)}if(a.length>3){sweep(mesh,a,[[-.009,-.0015],[0,-.005],[.004,0],[0,.005],[-.009,.0015]],40);rbox(mesh,a[0].p,[.018,.018,.012],51,{e:.8,seg:[12,6]})}
  }
  // roof wing: a base that follows the edge of the roof, over it a blade on two stands with end plates
  const cT=(x,z)=>t2(Q,x,z),pala=(x0,z0,z1,y,th,arco,m,su)=>telo(mesh,lite?20:36,lite?14:26,(u,w)=>{const v=.5-.5*cos(PI*w),q=2*PI*u,cz=(1-cos(q))/2,k=5*sqrt(max(0,1-pow(abs(2*v-1),18)))*th*(.2969*sqrt(cz)-.126*cz-.3516*cz*cz+.2843*cz**3-.1015*cz**4)*(z1-z0),x=mix(-x0,x0,v);return [x,y(x)+(sin(q)>0?1:-1)*k+arco*cz*cz,mix(z0,z1,cz)+.05*(abs(x)/x0)**3]},m,{chiusa:true,verso:p=>[0,(p[1]-y(p[0])-arco*((p[2]-z0)/(z1-z0))**2)*50,0]})
  pala(.555,1.325,1.560,x=>1.372-.030*(x/.555)**2,.12,.022,0);pezzo('spoiler',()=>{pala(.600,1.445,1.700,x=>1.452-.004*(x/.6)**2,.085,.030,14)
  for(const s of [-1,1]){
    // stands and end plates down to the edge of the roof
    telo(mesh,16,6,(u,v)=>{const q=2*PI*u;return [s*(.30+.008*cos(q)),mix(1.375,1.455,v),mix(1.47,1.53,v)+.045*sin(q)]},2,{chiusa:true,verso:p=>[(p[0]-s*.30)*40,0,(p[2]-1.5)]})
    const pl=poligono(morbido([[1.40,1.345],[1.405,1.385],[1.44,1.490],[1.725,1.500],[1.745,1.470],[1.62,1.360]],2,.2)),g=new Foglio(),G=[];for(let i=0;i<=16;i++){G[i]=[];for(let j=0;j<=10;j++)G[i][j]=[.606,mix(1.33,1.515,j/10),mix(1.38,1.76,i/16)]}
    g.stendi(G,{normali:G.map(r=>r.map(()=>[1,0,0]))});g.incidi({...fine,sd:p=>pl(p[2],p[1]),asse:[1,0,0],livelli:[{d:0,h:-.0045},{d:-.0012,h:-.0012,s:1.2},{d:-.004,h:0,s:0}],bande:[{m:-1},{},{},{}]})
    for(const k of [1,-1]){const from=mesh.count,ids=g.P.map((p,i)=>i);const base=mesh.count;g.P.forEach((p,i)=>mesh.vert([s*(.606-.0045+(p[0]-.606+.0045)*k),p[1],p[2]],[g.N[i][0]*k*s,g.N[i][1],g.N[i][2]],14));for(let q=0;q<g.T.length;q+=3){const [a,b,c]=[g.T[q],g.T[q+1],g.T[q+2]];k*s>0?mesh.idx.push(base+a,base+b,base+c):mesh.idx.push(base+a,base+c,base+b)}}
  }
  })
  pezzo('aerial',()=>{const h=Q.sopra(0,1.08);if(h){tube(mesh,add(h.p,[0,-.004,0]),add(h.p,[0,.016,.006]),.0095,3,{seg:lite?8:14});tube(mesh,add(h.p,[0,.012,.005]),add(h.p,[0,.150,.105]),.0032,3,{seg:lite?6:10})}})
  {const y=1.386,z=1.558;rbox(mesh,[0,y,z],[.13,.008,.006],8,{e:.3,seg:[14,6]})}
  // bonnet scoop, roof scoop
  presa(mesh,(x,z)=>P.sopra(x,z)?.p[1]??.9,{x0:.205,z0:-1.47,z1:-1.02,h:.040,lite});presa(mesh,(x,z)=>Q.sopra(x,z)?.p[1]??1.4,{x0:.15,z0:.06,z1:.36,h:.040,lite,m:2})
  sfoghi(mesh,(x,z)=>P.sopra(x,z),sfogo,lite)
  for(const s of [-1,1]){const q=[];for(let k=0;k<=6;k++){const h=P.lato(-.848+.004*k,mix(.655,.52,k/6));if(h)q.push({p:[s*(h.p[0]+.0012),h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]})}}
  const wm=ruotaRally(S,lite)
  finito(mesh,wm,S,track,lite);ritrova(mesh,parti)
  // (a car that is driven hard: mud behind the wheels, dust up to the windows)
  vita(mesh,S,track,{sporco:.42,eta:.09,alto:.44})
  const cop=p=>{const g=p[0]<0?-1:1;if(p[2]<0&&p[1]<.53)return norm([g*(.42*(abs(p[0])-.645)/.066+.14),.42*(p[1]-.405)/.066,-1]);return copre(p[2]<0?RF:RB,p)};rifinisci(mesh,{fritta,coperchio:cop});rifinisci(wm)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...forme(mesh,S,mir,{roof:1.418,lip:1.36,hatch:1.70,cowl:-.92,yCowl:.965,start:-.25,end:1.34}),...lite?{}:{parts:parti}},rim:[.226,.1075,12],calipers:.86}
}
// Slats across the vents of the bonnet.
function sfoghi(mesh,su,sd,lite){for(const s of [-1,1])for(let k=0;k<5;k++){const z=mix(-1.46,-1.21,k/4),a=[];for(let i=0;i<=12;i++){const x=mix(.29,.53,i/12);if(sd(x,z)>.004)continue;const h=su(s*x,z);if(h)a.push({p:[h.p[0],h.p[1]-.006,h.p[2]],n:h.n})}if(a.length>1)sweep(mesh,a,[[-.016,-.016],[0,.014],[.002,.016],[-.001,.018],[-.018,-.014],[-.016,-.016]],2,{flip:s<0})}}
// ================================================================ Volta E
function voltaSpec(){
  const naso=-2.40,coda=2.55,R=.356,axles=[-1.50,1.43],Ra=.396,ya=.366
  const W=liscia([[naso,.86],[-2.0,.935],[-1.5,.952],[-.8,.930],[0,.926],[.8,.942],[1.43,.966],[2.0,.945],[coda,.86]])
  const S={naso,coda,axles,R,Ra,ya,punta:{len:.62,n:2.5},fondo:{len:.50,n:2.9},passo:.036,fitto:.019}
  S.sotto=liscia([[naso,.215],[-2.15,.175],[-1.9,.155],[1.8,.155],[2.2,.20],[coda,.30]])
  S.cinta=liscia([[naso,.60],[-2.1,.70],[-1.5,.80],[-1.0,.850],[-.4,.878],[.4,.90],[1.2,.93],[1.9,.94],[2.3,.93],[coda,.905]])
  S.alto=liscia([[naso,.625],[-2.1,.745],[-1.5,.86],[-1.0,.915],[-.4,.93],[.4,.935],[1.2,.95],[1.9,.965],[2.3,.968],[coda,.955]])
  S.cresta=2.3;S.spalla={w:z=>.10,h:z=>.10}
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.62,(y-ya-.12)*.95);b+=(k?.026:.020)*(1-smoothstep(.12,.46,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),yc=.60,yS=S.cinta(z)-.10;let x=W(z)
    if(y<yc)x-=.062*pow((yc-y)/(yc-yb),2.3);else x-=.030*pow((y-yc)/max(.05,yS-yc),2)
    x-=.016*smoothstep(-.95,-.5,z)*smoothstep(1.0,.6,z)*pow(sin(PI*min(1,max(0,(y-.26)/(.40)))),1.4)
    return x+gonfio(z,y)}
  S.gobba=(x,z)=>{const c=mix(.615,.400,smoothstep(-.95,-2.2,z)),t=(x-c)/.085;return (.0125*(1-smoothstep(-.12,1,t))-.004*exp(-((t+.75)**2)*3))*smoothstep(-2.26,-1.95,z)*smoothstep(-.70,-.95,z)}
  S.linee=[];S.righe={sotto:3,orlo:3,lati:18,spalla:8,tetto:32}
  S.F={zona:.6,f:breve([[.15,.13],[.24,.055],[.33,.018],[.42,.002],[.48,0],[.55,.012],[.61,.045],[.68,.12],[.76,.25],[.85,.45]])}
  S.B={zona:.5,f:breve([[.2,.16],[.32,.07],[.42,.026],[.52,.008],[.62,.010],[.72,.024],[.8,.022],[.87,.004],[.91,0],[.95,.006],[1.0,.03]])}
  S.tetto={n:[16,9,48,16],yE:liscia([[-.1,1.288],[.2,1.322],[.5,1.332],[.8,1.318],[1.2,1.262]]),
    colmo:liscia([[-.1,1.335],[.2,1.376],[.5,1.389],[.85,1.372],[1.2,1.318]]),
    base:{zf:-1.04,bf:.26,r:.10,w:liscia([[-1,.735],[-.4,.775],[.4,.785],[1.1,.755],[1.6,.69],[2.1,.60]]),zr:2.03,br:.10,rr:.12},
    tetto:{zf:-.06,bf:.13,r:.08,w:liscia([[-.1,.555],[.3,.572],[.8,.56],[1.2,.525]]),zr:1.10,br:.09,rr:.09},
    curva:[[.030,.040],[.022,.028],[.030,.055]],orlo:[.22,.034,.30],radice:(z,t)=>.004,righe:{vetro:18,orlo:9,tetto:12}}
  return S
}
export function volta({lite=false}={}){
  const S=voltaSpec(),{t,tub,c,cap,P,Q,fine}=lamiere(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),track=.835,xr=guide(c),A=[0,0,-1],B=[0,0,1],n3=lite?1:3
  const davanti=p=>p[2]<-1.5,dietro=p=>p[2]>1.7,F=senza(lite,{w:.0034,r:.0028,n:lite?1:2}),T=o=>tasca({n:n3,...o})
  // ---- nose: one bar of light from wing to wing, the main lamps in a black pocket below it, a low mouth, air curtains
  const barra=poligono(morbido(doppio([[0,.578],[.80,.578],[.99,.584],[.99,.622],[.80,.624],[0,.624]]),1,.1)),occhi=morbido([[.520,.560],[.505,.515],[.540,.458],[.800,.450],[.872,.486],[.884,.558]],3,.2),occhio=poligono(occhi)
  const bocca=morbido(doppio([[0,.222],[.575,.222],[.660,.250],[.682,.318],[.610,.346],[0,.338]]),3,.2),fessura=poligono(bocca),lama=poligono(morbido([[.782,.425],[.756,.290],[.772,.246],[.868,.246],[.892,.425]],2,.2))
  lin(tub,{sd:p=>rmax(.018,barra(p[0],p[1]),p[2]+1.965),zona:p=>p[2]<-1.86,...T({r:.0035,prof:.018,muro:2,m:2,sfondo:.85,buio:.6})})
  lin(tub,{sd:p=>occhio(p[0],p[1]),zona:p=>p[2]<-1.62,asse:A,...T({r:.0040,prof:.062,muro:2,m:2,sfondo:.55})}) // (lamps)
  lin(tub,{sd:p=>fessura(p[0],p[1]),zona:davanti,asse:A,...T({r:.012,prof:.09,muro:2,m:19})})
  lin(tub,{sd:p=>lama(p[0],p[1]),zona:p=>p[2]<-1.62,asse:A,...T({r:.007,prof:.07,muro:2,m:19})})
  lin(tub,{sd:p=>p[1]-(.205+.06*smoothstep(.55,.95,p[0])),zona:p=>p[2]<-1.85&&p[1]<.36,asse:A,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.004,h:-.004}],bande:[{},{m:3,buio:.6},{m:2},{m:2}]})
  // ---- tail: one bar again, plate recess, black underside with fins, reflectors
  const coda=poligono(morbido(doppio([[0,.834],[.78,.834],[.99,.842],[.99,.892],[.80,.896],[0,.896]]),1,.1)),incavo=poligono(morbido(doppio([[0,.545],[.290,.545],[.325,.60],[.335,.70],[0,.706]]),3,.16)),catad=poligono([[.66,.442],[.66,.424],[.84,.434],[.84,.452]],.007)
  lin(tub,{sd:p=>rmax(.018,coda(p[0],p[1]),1.925-p[2]),zona:p=>p[2]>1.83,...T({r:.003,prof:.012,muro:2,m:2,buio:.7,sfondo:.9})})
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:dietro,asse:B,...T({r:.014,prof:.034,muro:0,m:0,sfondo:.8,buio:.8})})
  lin(tub,{sd:p=>catad(p[0],p[1]),zona:p=>p[2]>1.9,asse:B,...T({r:.002,prof:.004,muro:2,m:7,sfondo:1})})
  lin(tub,{sd:p=>p[1]-(.402-.11*smoothstep(.50,.93,p[0])),zona:p=>p[2]>1.88&&p[1]<.6,asse:B,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.005},{d:-.006,h:-.007}],bande:[{},{m:3,buio:.6},{m:2},{m:2}]})
  lin(tub,{sd:p=>p[1]-.236,zona:p=>p[0]>.4&&abs(p[2])<1.15&&p[1]<.45,asse:[1,0,0],livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.02,h:.004,s:0},{d:-.05,h:.006,s:0}],bande:[{},{m:3,buio:.6},{m:2},{m:2},{m:2}]})
  archi(tub,S,fine,{r:.005,dentro:.055})
  // ---- doors, bonnet, boot lid, bumper lines, flush handles
  const porte=poligono(morbido([[-1.03,1.4],[-1.005,.70],[-.985,.42],[-.93,.275],[.80,.268],[.93,.33],[1.03,.60],[1.19,.80],[1.27,1.4]],3,.16))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>(p[2]<-.8?.7965:.6)&&p[1]>.24&&p[2]>-1.15&&p[2]<1.45,...F})
  lin(tub,{sd:p=>p[2]-.115,zona:p=>p[0]>.6&&p[1]>.262&&abs(p[2]-.115)<.1,forza:p=>smoothstep(.268,.275,p[1]),...F})
  const cof=poligono(morbido(doppio([[0,-2.235],[.42,-2.205],[.70,-2.08],[.80,-1.80],[.815,-1.45],[.775,-.60],[0,-.60]]),3,.2)),pz=x=>-1.082+.272*(x/.735)**2
  lin(tub,{sd:p=>cof(p[0],p[2]),zona:p=>p[2]<pz(p[0])&&p[1]>.60,...F})
  calata(lin,tub,pz,.752,-.800)
  const baule=poligono(morbido(doppio([[0,.500],[.600,.500],[.665,.56],[.700,.80],[.705,1.5],[0,1.5]]),3,.14))
  lin(tub,{sd:p=>rmax(.05,baule(p[0],p[1]),2.068-.108*(p[0]/.6)**2-p[2]),zona:p=>p[2]>1.86&&p[1]>.45,...F})
  // bumper seams: from the opening of the wheel up to the lamp
  lin(tub,{sd:p=>(p[1]-.62-(p[2]-1.74)*.92)*.736,zona:p=>p[0]>.7&&p[1]>.56&&p[1]<.838&&p[2]>1.68&&p[2]<2.02,...F})
  lin(tub,{sd:p=>(p[1]-.612-(p[2]+1.95)*.30)*.958,zona:p=>p[0]>.7&&p[1]>.58&&p[1]<.74&&p[2]>-1.958&&p[2]<-1.70,...F})
  for(const z of [-.40,.74]){const m=poligono(morbido([[z-.105,.801],[z-.105,.766],[z+.105,.766],[z+.105,.801]],4,.22));lin(tub,{sd:p=>m(p[2],p[1]),zona:p=>p[0]>.6&&abs(p[2]-z)<.16,...senza(lite,{w:.0032,r:.002,prof:.010,n:lite?1:2})})}
  // ---- glass: one pane from the cowl to the tail between two rails, black round the side windows
  lin(cap,{sd:(p,a)=>rmax(.05,p[0]-(xr(p[2])-.040),.012-a[3]),...vetrata({nero:.030,lite})})
  lin(cap,{sd:(p,a)=>rmax(.02,.014-a[0],.016-a[2],a[1]+.030,.003-a[3]),zona:(p,a)=>p[0]>.3&&a[1]<.05,...taglia(2)})
  for(const [z0,z1] of [[-2,.092],[.138,3]])lin(cap,{sd:(p,a)=>rmax(.03,.026-a[0],.028-a[2],a[1]+.045,.010-a[3],p[2]-z1,z0-p[2]),zona:(p,a)=>p[0]>.3&&a[1]<.05,...vetrata({nero:.007,g:.006,h:.0026,lite})})
  // camera behind the windscreen
  {const cam=poligono(morbido(doppio([[0,-.300],[.045,-.300],[.095,-.110],[0,-.110]]),2,.12));lin(cap,{sd:p=>min(cam(p[0],p[2]),abs(p[2]+.085-.20*p[0]*p[0])-.040),zona:p=>p[1]>1.05&&p[2]<.2&&p[0]<xr(p[2])-.05,...taglia(2)})}
  tub.raddoppia();const carica=poligono(morbido([[1.585,.862],[1.585,.772],[1.715,.772],[1.715,.862]],3,.2))
  lin(tub,{sd:p=>carica(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.5&&p[2]<1.80&&p[1]>.68,...F})
  tub.in(mesh,{specchio:false});cap.in(mesh)
  // ---- parts
  vani(mesh,S,lite)
  // the bar: a rib of light over its dark bed, brighter blocks at the ends
  due(mesh,P.davanti,tratto([0,.6015],[.955,.6015],lite?26:48),[[-.006,-.0072],[.005,-.0066],[.0078,-.003],[.0078,.003],[.005,.0066],[-.006,.0072]],10,-.016)
  for(const s of [-1,1])for(const [x,r] of [[.592,.0375],[.694,.0375]]){const h=P.davanti(s*x,.504),k=P.davanti(s*(x+.02),.504);if(h){const pg=k?(k.p[2]-h.p[2])/.02*s*.8:0,z=h.p[2]+.044;proiettore(mesh,[s*x,.504,z],r,{lite,n:4.5,piega:pg});calice(mesh,[s*x,.504,z],[[r*1.24,-.002],[r*1.24,.012],[r*1.19,.0145],[r*1.13,.012],[r*1.12,.002]],15,{seg:lite?18:36,n:5.5,piega:pg})}}
  // fins beside the projectors, step by step deeper; amber light under the brow
  for(let k=0;k<(lite?4:7);k++){const x=.765+k*(lite?.026:.0145);due(mesh,P.davanti,tratto([x,.462+.004*k],[x+.004,.543],3),listello(.016,.0017,.0005),15,-.030-.0022*k)}
  due(mesh,P.davanti,tratto([.535,.5475],[.866,.5455],12),listello(.005,.0026),13,-.022)
  if(lite)for(const y of [.250,.268,.286])due(mesh,P.davanti,tratto([0,y],[.60,y],10),listello(.006,.0025),2,-.05)
  else rete(mesh,fessura,P.davanti,[-.69,.69,.226,.343],.030,{o:-.045,t:.0022})
  due(mesh,P.davanti,tratto([0,.283],[.655,.287],lite?14:28),[[-.030,-.0035],[-.004,-.0055],[.001,-.003],[.0022,0],[.001,.003],[-.004,.0055],[-.030,.0035]],2,-.026)
  labbro(mesh,P.davanti,{x0:.875,y:.176,su:.25,out:.030,lite})
  for(let k=0;k<3;k++)due(mesh,P.davanti,tratto([.775,.288+k*.044],[.88,.288+k*.044],4),listello(.012,.0024),2,-.028)
  const zf=P.davanti(0,.435),zr=P.dietro(0,.625);targa(mesh,.432,zf.p[2]-.010,-1);targa(mesh,.625,zr.p[2]-.018,1)
  // badge: a bolt in a ring
  {const zb=-2.135,sg=lite?24:40;disco(mesh,P.sopra,0,zb,[[.027,-.002],[.027,.0018],[.0245,.0034],[.0225,.0022]],5,{seg:sg});disco(mesh,P.sopra,0,zb,[[.0225,.0022],[.012,.0026],[0,.0027]],2,{seg:sg});sweep(mesh,[[.005,.014],[-.007,-.001],[.007,.001],[-.005,-.014]].map(([x,y])=>alza(P.sopra(x,zb-y*.93),.003)),[[-.001,-.0022],[.0014,-.001],[.0014,.001],[-.001,.0022]],5)}
  due(mesh,P.dietro,tratto([0,.872],[.945,.874],lite?26:48),[[-.006,-.0085],[.0030,-.0080],[.0060,-.003],[.0060,.003],[.0030,.0080],[-.006,.0085]],9,-.009)
  due(mesh,P.dietro,tratto([0,.8495],[.945,.854],lite?26:48),listello(.0045,.0062,.0016),7,-.0105)
  for(let k=0;k<(lite?7:14);k++){const w=lite?.052:.026,x=.50+k*w;due(mesh,P.dietro,tratto([x,.8505],[x+w*.80,.8505],2),listello(.0058,.0045,.001),8,-.0095)}
  // reversing lamps low down in the black part
  due(mesh,P.dietro,tratto([.545,.343],[.660,.335],5),listello(.0022,.0075,.001),10,0)
  scritta(mesh,'VOLTA',.034,(x,y)=>alza(P.dietro(x,.778+y),.0004),5,{passo:1.1,peso:.075});scritta(mesh,'E',.026,(x,y)=>alza(P.dietro(x+.60,.578+y),.0004),5,{peso:.08})
  // fins of the underside
  for(const x of [.14,.30,.46])for(const s of [-1,1]){const h=P.dietro(s*x,.33);if(!h)continue;telo(mesh,8,8,(u,v)=>{const q=2*PI*u;return [s*x+.004*cos(q),mix(.362,.262,v),h.p[2]-.016+.040*sin(q)*(.6+.4*v)-.022*v]},2,{chiusa:true,verso:p=>[(p[0]-s*x)*30,0,p[2]-h.p[2]]})}
  const mir=specchio(mesh,(z,y)=>P.lato(z,y),{z:-.68,y:.965,w:.102,h:.054,d:.082,out:.026,lite,sotto:2})
  tergi(mesh,Q.sopra,[.05,-1.005],[-.56,-.885]);tergi(mesh,Q.sopra,[.53,-.945],[-.03,-.975])
  // high brake lamp behind the glass
  {const a=[];for(let k=0;k<=10;k++){const h=Q.sopra(mix(-.17,.17,k/10),1.52);if(h)a.push(alza(h,.0002))}sweep(mesh,a,[[-.001,-.005],[.0008,-.004],[.0008,.004],[-.001,.005]],8)}
  sensori(mesh,P.davanti,-1,[[.33,.372],[.70,.385]],lite);sensori(mesh,P.dietro,1,[[.27,.470],[.74,.475]],lite)
  const wm=ruotaVolta(S,lite)
  finito(mesh,wm,S,track,lite)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:forme(mesh,S,mir,{roof:1.389,lip:1.33,hatch:2.0,cowl:-1.0,yCowl:.915,start:-.02,end:1.10}),rim:[.262,.125,5],calipers:true}
}
// ================================================================ Stallion 69
function fastSpec(){
  const naso=-2.30,coda=2.44,R=.335,axles=[-1.36,1.38],Ra=.372,ya=.345
  const W=liscia([[naso,.80],[-2.0,.850],[-1.36,.875],[-.6,.868],[0,.862],[.6,.868],[1.38,.892],[2.0,.868],[coda,.80]])
  const S={naso,coda,axles,R,Ra,ya,punta:{len:.20,n:4.6},fondo:{len:.22,n:4.6},passo:.036,fitto:.016}
  S.sotto=liscia([[naso,.33],[-2.1,.28],[-1.9,.245],[-1.7,.22],[1.7,.22],[2.0,.27],[coda,.37]])
  S.cinta=liscia([[naso,.755],[-2.0,.79],[-1.4,.825],[-.6,.855],[0,.862],[.6,.872],[1.0,.90],[1.4,.925],[2.0,.93],[coda,.915]])
  S.alto=liscia([[naso,.775],[-2.0,.82],[-1.4,.875],[-.6,.925],[-.4,.93],[.5,.93],[1.0,.94],[1.6,.955],[2.1,.955],[coda,.955]])
  S.cresta=2.8;S.spalla={w:z=>.055,h:z=>.055}
  const riga=liscia([[naso,.655],[-1.36,.67],[0,.665],[.9,.69],[1.5,.73],[coda,.76]])
  S.riga=riga
  S.X=(z,y)=>{
    const yb=S.sotto(z),yc=riga(z),yS=S.cinta(z)-.055,fianco=smoothstep(.35,1.1,z);let x=W(z)
    if(y<yc)x-=.070*pow((yc-y)/(yc-yb),1.7);else x-=mix(.020,.012,fianco)*(y-yc)/max(.05,yS-yc)
    const t=1-min(1,abs(y-yc)/.10);x+=.007*t*t
    x-=.014*(1-fianco)*pow(sin(PI*min(1,max(0,(y-yc)/(yS-yc+.03)))),1.2)
    // haunch over the rear wheel
    x+=.022*fianco*smoothstep(2.35,1.8,z)*pow(sin(PI*min(1,max(0,(y-yc+.10)/(yS-yc+.16)))),1.3)
    for(const za of axles){const rho=hypot(z-za,y-ya);x+=.012*(1-smoothstep(Ra+.004,Ra+.045,rho))}
    return x}
  S.linee=[{y:riga}];S.righe={sotto:3,orlo:3,lati:18,spalla:7,tetto:14}
  S.F={zona:.34,f:breve([[.28,.10],[.38,.05],[.48,.03],[.6,.014],[.7,.002],[.74,0],[.78,.008],[.84,.04]])}
  S.B={zona:.34,f:breve([[.3,.12],[.4,.06],[.5,.034],[.6,.026],[.72,.030],[.84,.014],[.91,0],[.95,.004],[1,.03]])}
  S.tetto={n:[14,8,44,14],yE:liscia([[-.05,1.215],[.3,1.243],[.6,1.243],[.95,1.215]]),
    colmo:liscia([[-.05,1.248],[.2,1.286],[.45,1.298],[.7,1.292],[.95,1.262]]),
    base:{zf:-.63,bf:.22,r:.075,w:liscia([[-.6,.705],[0,.73],[.6,.732],[1.1,.70],[1.7,.61]]),zr:1.68,br:.05,rr:.10},
    tetto:{zf:.02,bf:.09,r:.055,w:liscia([[0,.525],[.4,.54],[.9,.515]]),zr:.86,br:.05,rr:.07},
    curva:[[.016,.018],[.016,.018],[.010,.03]],orlo:[.055,.034,.12],radice:(z,t)=>.004+.045*smoothstep(.7,1.05,z)*(1-smoothstep(1.5,1.6,z)),righe:{vetro:16,orlo:7,tetto:12}}
  return S
}
// Mirror of the time: a chromed shell, wide as a hand, on a short foot.
function specchioClassico(mesh,lato,{z,y,w=.074,h=.047,lite}){
  const parts=[]
  for(const s of [-1,1]){
    const from=mesh.count,hd=lato(z,y-.045),xd=hd?hd.p[0]:.84,cx=xd+.062,nu=lite?20:36,nv=lite?10:16,cz=z+.02
    telo(mesh,16,5,(u,v)=>{const q=2*PI*u,k=mix(1,.55,smoothstep(0,.8,v));return [s*(mix(xd-.004,cx-.012,v)+.012*k*cos(q)*.6),mix(hd?hd.p[1]-.004:y-.045,y-.022,v),cz+.002-.012*v+.030*k*sin(q)]},5,{chiusa:true,verso:p=>[(p[0]-s*(xd+.02))*9,-.2,(p[2]-cz)*9]})
    const housing=mesh.count,at=(u,v)=>{const q=2*PI*u,c=cos(q),d=sin(q),e=pow(pow(abs(c),3.4)+pow(abs(d),3.4),-1/3.4),t=v,r=t<.62?sin(PI/2*t/.62):t<.80?1:t<.86?.95:.90*(1-(t-.86)/.14),dz=t<.62?-.052*cos(PI/2*t/.62):t<.80?.012*(t-.62)/.18:t<.86?.012:.0085;return [s*(cx+w*.5+w*r*c*e),y+h*r*d*e,cz+dz+.10*0]}
    telo(mesh,nu,nv,at,(u,v)=>v>.86?1:5,{chiusa:true,verso:p=>[p[0]-s*(cx+w*.5),p[1]-y,(p[2]-cz)+.0]})
    parts.push({from,housing,to:mesh.count,box:mesh.bounds(housing,mesh.count)})
  }
  return parts
}
export function fast69({lite=false}={}){
  const S=fastSpec(),{t,tub,c,cap,P,Q,fine}=lamiere(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),track=.765,A=[0,0,-1],B=[0,0,1],n3=lite?1:3
  const F=senza(lite,{w:.0052,r:.0036,prof:.014,n:lite?1:2}),T=o=>tasca({n:n3,...o})
  // ---- the whole face is one opening, the lamps stand in it; the tail panel lies back a finger's breadth
  const bg=morbido(doppio([[0,.508],[.690,.512],[.738,.545],[.742,.690],[.705,.718],[0,.712]]),2,.2),griglia=poligono(bg),bp=morbido(doppio([[0,.622],[.700,.628],[.735,.655],[.735,.835],[.700,.858],[0,.862]]),2,.2),pannello=poligono(bp)
  lin(tub,{sd:p=>griglia(p[0],p[1]),zona:p=>p[2]<-2.0,asse:A,...T({r:.006,prof:.12,muro:3,m:19,buio:.45,orlo:5})})
  lin(tub,{sd:p=>pannello(p[0],p[1]),zona:p=>p[2]>2.0,asse:B,...T({r:.007,prof:.014,muro:5,m:2,buio:.8,sfondo:.95,orlo:5})})
  // side markers of the year, turn signals in the valance
  const lum=(z,y,hx,hy)=>poligono([[z-hx,y-hy],[z+hx,y-hy],[z+hx,y+hy],[z-hx,y+hy]],.005)
  for(const [z,y,m] of [[-2.02,.585,13],[2.10,.655,7]]){const q=lum(z,y,.050,.019);lin(tub,{sd:p=>q(p[2],p[1]),zona:p=>p[0]>.5&&abs(p[2]-z)<.16,asse:[1,0,0],...T({r:.0035,prof:.005,muro:2,m,buio:.7,sfondo:1,orlo:5})})}
  const frec=lum(.50,.375,.062,.021);lin(tub,{sd:p=>frec(p[0],p[1]),zona:p=>p[2]<-1.95&&p[1]<.5,asse:A,...T({r:.0035,prof:.006,muro:2,m:13,buio:.7,sfondo:1,orlo:5})})
  archi(tub,S,fine,{r:.006,dentro:.05})
  // ---- stripe along the crease, thicker in front, open at its lower edge
  const st=p=>rmax(.004,abs(p[1]-(S.riga(p[2])+.036))-mix(.021,.013,smoothstep(-1.8,1.2,p[2])),-1.93-p[2],p[2]-1.18),st2=p=>rmax(.002,abs(p[1]-(S.riga(p[2])+.004+.004*smoothstep(-1.8,1.2,p[2])))-.0035,-1.93-p[2],p[2]-1.18)
  for(const f of [st,st2])lin(tub,{sd:f,zona:p=>p[0]>.6&&p[2]>-2.02&&p[2]<1.28,...taglia(3)})
  // ---- air scoop high on the rear wing, as a dark mouth behind the door
  const boccone=poligono(morbido([[.80,.858],[.815,.792],[.93,.800],[1.02,.836],[.96,.862]],2,.18));lin(tub,{sd:p=>boccone(p[2],p[1]),zona:p=>p[0]>.6&&p[2]>.7&&p[2]<1.15,asse:[1,0,0],...T({r:.005,prof:.030,muro:2,m:19})})
  // ---- shut lines, wide as they were then
  const porta=poligono(morbido([[-.525,1.4],[-.520,.80],[-.520,.33],[-.47,.262],[.53,.262],[.605,.34],[.650,.80],[.680,1.4]],3,.14))
  lin(tub,{sd:p=>porta(p[2],p[1]),zona:p=>p[0]>.55&&p[1]>.24&&p[2]>-.7&&p[2]<.85,...F})
  const pz=x=>-.735+.235*(x/.70)**2,cof=poligono(tondi(doppio([[0,-2.215],[.690,-2.200],[.722,-2.05],[.716,pz(.716)],[.60,pz(.60)],[.45,pz(.45)],[.30,pz(.30)],[.15,pz(.15)],[0,pz(0)]]),.045))
  lin(tub,{sd:p=>cof(p[0],p[2]),zona:p=>p[2]<-.45&&p[1]>.74,...F})
  const griglie=[.18,.43].map(x=>{const a=[],w=.095;for(const [i,s] of [[-1,-1],[0,-1],[1,-1],[1,1],[0,1],[-1,1]])a.push([x+i*w,pz(x+i*w)+.053+s*.019]);return poligono(tondi(a,.012))})
  for(const [k,g] of griglie.entries())lin(tub,{sd:p=>g(p[0],p[2]),zona:p=>p[1]>.8&&p[2]<-.45&&p[2]>-.8&&abs(p[0]-[.18,.43][k])<.13,asse:[0,1,0],...tasca({r:.003,prof:.009,n:1,muro:0,m:19,buio:.5,sfondo:.4})})
  const baule=poligono(morbido(doppio([[0,1.80],[.702,1.80],[.702,2.36],[.690,2.408],[0,2.415]]),1,.02))
  lin(tub,{sd:p=>baule(p[0],p[2]),zona:p=>p[2]>1.70&&p[1]>.87,...F})
  lin(tub,{sd:p=>p[2]+2.115+.10*(p[1]-.6),zona:p=>p[0]>.6&&p[2]<-2.0&&p[1]<.772&&p[1]>.30,forza:p=>smoothstep(.770,.752,p[1]),...F}) // fender extension
  // ---- glass in bright frames
  const cromo=(o={})=>vetrata({g:.011,nero:.005,guarn:5,bordo:3,lite,...o}),zB=y=>.600+.12*(1.2-y),zQ=y=>.985-.80*(y-.95)
  lin(cap,{sd:(p,a)=>rmax(.035,a[0]+.034,.034-a[2],.012-a[3]),zona:(p,a)=>p[2]<.25,...cromo()})
  lin(cap,{sd:(p,a)=>rmax(.018,.036-a[0],.032-a[2],.014-a[3],p[2]-zB(p[1])+.026),zona:(p,a)=>p[0]>.3&&a[1]<-.05,...cromo()})
  lin(cap,{sd:(p,a)=>rmax(.03,zB(p[1])+.030-p[2],.040-a[2],.034-a[3],(p[2]-zQ(p[1]))*.78),zona:(p,a)=>p[0]>.3&&a[1]<-.02,...cromo()})
  lin(cap,{sd:(p,a)=>rmax(.045,.075-a[1],.055-a[2],.035-a[3]),zona:(p,a)=>p[2]>.6&&a[1]>-.1,...cromo()})
  lin(cap,{sd:(p,a)=>rmax(.022,.012-a[0],.015-a[2],p[2]-zB(p[1])),zona:(p,a)=>p[0]>.3&&a[1]<-.05,...F})
  tub.in(mesh);cap.in(mesh)
  // ---- parts
  vani(mesh,S,lite)
  // grille: fine bars across, a heavier one in the middle, lamps at the ends in bright shells
  const zg=P.davanti(0,.61).p[2],LX=.605,LY=.613
  for(let y=.524,k=0;y<.706;y+=lite?.026:.0125,k++){const xm=x=>x;due(mesh,P.davanti,tratto([0,y],[abs(y-LY)<.10?LX-sqrt(max(0,.108**2-(y-LY)**2)):.735,y],lite?4:8),[[-.012,-.0020],[0,-.0024],[.0028,0],[0,.0024],[-.012,.0020]],4,-.052)}
  for(const x of [.12,.24,.36,.47])due(mesh,P.davanti,tratto([x,.52],[x,.706],4),[[-.010,-.0014],[0,-.0014],[.001,0],[0,.0014],[-.010,.0014]],2,-.058)
  for(const s of [-1,1]){
    const q=P.davanti(s*LX,LY),z=q.p[2]+.004,seg=lite?30:60
    calice(mesh,[s*LX,LY,z],[[.112,-.075],[.112,-.012],[.109,-.004],[.104,-.002],[.099,-.006],[.0955,-.014]],5,{seg})
    calice(mesh,[s*LX,LY,z],[[.0955,-.014],[.0935,-.0095],[.090,-.0085],[.0885,-.012]],5,{seg})
    // sealed beam: a bulging lens with upright flutes
    const nx=lite?24:58,ny=lite?6:12,r0=.0885;telo(mesh,nx,ny,(u,v)=>{const x=(2*u-1)*r0*.9999,yy=(2*v-1)*sqrt(max(0,r0*r0-x*x)),rr=(x*x+yy*yy)/(r0*r0),fl=lite?0:.0009*cos(x*2*PI/.0122)*(1-rr**6);return [s*LX+x,LY+yy,z-(-.013+.017*(1-rr)+fl)]},10,{verso:A})
    // three guides moulded on the glass
    for(const [a,b] of [[90,.062],[210,.062],[330,.062]]){const x=b*cos(a*PI/180),y=b*sin(a*PI/180);rbox(mesh,[s*LX+x,LY+y,z-.0095],[.0045,.0045,.0035],10,{e:.9,seg:[8,5]})}
  }
  // galloper on a bar in the middle, made up of three strokes
  {const p=(x,y)=>({p:[x,.613+y,zg+.036],n:A});for(const l of [[[-.042,-.012],[-.020,.004],[.012,.006],[.034,.018],[.050,.010]],[[-.020,.004],[-.030,-.020]],[[.012,.006],[.030,-.018]]])sweep(mesh,l.map(([x,y])=>p(x,y)),[[-.004,-.005],[.004,-.0042],[.006,0],[.004,.0042],[-.004,.005]],5);sweep(mesh,[[-.075,-.030],[.075,-.030]].map(([x,y])=>p(x,y)),[[-.004,-.003],[.003,-.003],[.003,.003],[-.004,.003]],5)}
  // bumpers: one pressed blade each that turns round the corner
  const paraurti=(dir,y,h,z0,x0,rag)=>{const path=[],n=lite?28:60;for(let k=0;k<=n;k++){const u=k/n*2-1,s=segno(u),w=abs(u),a=min(1,w/.74),b=max(0,(w-.74)/.26),q=min(1,b/.62)*1.42,l=max(0,(b-.62)/.38)*.15;path.push({p:[s*(x0*a+rag*sin(q)+l*.10),y,z0-dir*(.040*a*a+rag*(1-cos(q))+l)],n:norm([s*sin(q),0,dir*cos(q)])})}
    sweep(mesh,path,[[-.016,-h*.90],[.000,-h],[.010,-h*.93],[.018,-h*.62],[.0225,-h*.2],[.0235,h*.15],[.021,h*.5],[.014,h*.82],[.004,h*.97],[-.016,h*.90]],5,{flip:dir>0})
    // back of the blade, dark
    sweep(mesh,path,[[-.016,h*.90],[-.018,0],[-.016,-h*.90]],3,{flip:dir>0})}
  paraurti(-1,.452,.043,-2.352,.700,.150);paraurti(1,.548,.044,2.478,.700,.150)
  // (each on two brackets: between blade and body one looks down on them)
  for(const s of [-1,1]){rbox(mesh,[s*.43,.452,-2.295],[.026,.017,.045],3,{e:.3,seg:[8,5]});rbox(mesh,[s*.43,.548,2.405],[.026,.017,.045],3,{e:.3,seg:[8,5]})}
  for(const s of [-1,1])for(const x of [.26,.60]){calice(mesh,[s*x,.452,-2.352+.040*(x/.7)**2-.023],[[.011,-.002],[.010,.003],[.006,.006],[0,.007]],5,{seg:12});calice(mesh,[s*x,.548,2.478-.040*(x/.7)**2+.0235],[[.011,-.002],[.010,.003],[.006,.006],[0,.007]],5,{seg:12,dir:1})}
  const zf=P.davanti(0,.36),zr=P.dietro(0,.42);targa(mesh,.352,zf.p[2]-.030,-1);targa(mesh,.425,zr.p[2]+.006,1)
  // three lamps a side in one bright frame each; cap of the tank between them
  for(const s of [-1,1])for(let k=0;k<3;k++){const x=.405+k*.108,h=P.dietro(s*x,.742);if(!h)continue;const z=h.p[2]-.014,sg=lite?16:28
    calice(mesh,[s*x,.742,z],[[1.16,0],[1.15,.014],[1.10,.018],[1.03,.018],[1.0,.013]],5,{dir:1,seg:sg,n:7,sx:.040,sy:.087})
    calice(mesh,[s*x,.742,z],[[1.0,.013],[.93,.0205],[.80,.0225],[0,.0235]],k===2?8:8,{dir:1,seg:sg,n:7,sx:.040,sy:.087})
    for(const o of [-.016,0,.016])rbox(mesh,[s*x+o,.742,z+.0236],[.0018,.066,.0022],9,{e:.5,seg:[8,5]})}
  {const zc=P.dietro(0,.742).p[2]-.014;calice(mesh,[0,.742,zc],[[.078,0],[.078,.012],[.075,.018],[.068,.0195],[.062,.017]],5,{dir:1,seg:lite?28:52});calice(mesh,[0,.742,zc],[[.062,.017],[.058,.021],[.052,.0215],[.050,.020]],2,{dir:1,seg:lite?28:52});calice(mesh,[0,.742,zc],[[.050,.020],[.046,.026],[.034,.029],[0,.0305]],5,{dir:1,seg:lite?28:52})
    scritta(mesh,'69',.030,(x,y)=>({p:[x,.742+y,zc+.0302],n:B}),2,{t:.0012,peso:.09})}
  scritta(mesh,'STALLION',.026,(x,y)=>alza(P.dietro(x+.50,.900+y),.0004),5,{passo:.34})
  for(const s of [-1,1])scritta(mesh,'STALLION 69',.024,(x,y)=>{const h=P.lato(-.80-x*s*1,.795+y);return h&&{p:[s*(h.p[0]+.0004),h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]}},5,{passo:.32})
  // bars of the cowl grilles
  if(!lite)for(const s of [-1,1])for(const x0 of [.18,.43])for(let k=-6;k<7;k++){const x=x0+k*.0132,z=pz(x)+.053,h=P.sopra(s*x,z);if(h)rbox(mesh,[s*x,h.p[1]-.0036,z],[.0022,.0026,.0185],3,{e:.3,seg:[6,3]})}
  // bonnet scoop with its dark mouth
  presa(mesh,(x,z)=>P.sopra(x,z)?.p[1]??.9,{x0:.215,z0:-1.46,z1:-.80,h:.056,lite})
  const mir=specchioClassico(mesh,(z,y)=>P.lato(z,y),{z:-.36,y:.955,lite})
  for(const s of [-1,1]){
    scarico(mesh,s*.52,.284,2.25,2.462,.031,{lite});tube(mesh,[s*.50,.272,1.62],[s*.52,.284,2.27],.0265,3,{seg:lite?10:18})
    // door handle: a bow with its button; bright strip on the sill
    const L=P.lato(.44,.790);if(L){telo(mesh,14,8,(u,v)=>{const t2_=2*u-1,q=2*PI*v,a=P.lato(.44+t2_*.072,.790);const x=(a?a.p[0]:.86)+.016*(1-pow(abs(t2_),6));return [s*(x+.0052*cos(q)),.790+.0085*sin(q),.44+t2_*.072]},5,{verso:p=>{const a=P.lato(p[2],.79);return [s*(abs(p[0])-(a?a.p[0]:.86)-.012)*40,(p[1]-.79)*40,0]}});tube(mesh,[s*(L.p[0]-.004),.790,.535],[s*(L.p[0]+.010),.790,.535],.0105,5,{seg:lite?10:18})}
    const so=[];for(let k=0;k<=30;k++){const h=P.lato(mix(-.945,.965,k/30),.243);if(h)so.push({p:[s*(h.p[0]+.001),h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]})}sweep(mesh,so,[[-.003,-.014],[.004,-.011],[.0055,0],[.004,.011],[-.003,.014]],5,{flip:s>0})
    // rain gutter over the doors
    const [nf,nc,ns]=c.nn,gr=[];for(let i=nf+(nc>>1);i<nf+nc+ns-2;i++){const p=c.gronda[i];gr.push({p:[s*(p[0]+.004),p[1]-.010,p[2]],n:norm([s*.85,.5,0])})}sweep(mesh,gr,[[-.004,-.006],[.006,-.005],[.0085,0],[.006,.004],[-.004,.006]],5,{flip:s>0})
  }
  // slats over the rear window, in a frame
  const zl0=1.02,zl1=1.585,xl=z=>mix(.415,.485,(z-zl0)/(zl1-zl0))
  for(let k=0;k<9;k++){const z=mix(zl0,zl1,k/8),pts=[];for(let i=0;i<=(lite?8:16);i++){const x=mix(-1,1,i/(lite?8:16))*xl(z),h=Q.sopra(x,z);if(h)pts.push(alza(h,.024))}if(pts.length>4)sweep(mesh,pts,[[-.018,-.040],[-.0155,-.041],[.006,.020],[.0075,.026],[.0045,.027],[.003,.021],[-.018,-.040]],2)}
  for(const s of [-1,1]){const pts=[];for(let k=0;k<=14;k++){const z=mix(zl0-.045,zl1+.03,k/14),h=Q.sopra(s*(xl(z)+.004),z);if(h)pts.push(alza(h,.004))}sweep(mesh,pts,[[-.004,-.004],[.026,-.004],[.028,0],[.026,.004],[-.004,.004]],2)}
  tergi(mesh,Q.sopra,[.10,-.575],[-.44,-.49],5);tergi(mesh,Q.sopra,[.48,-.525],[-.02,-.545],5)
  const wm=ruotaFast(S,lite)
  finito(mesh,wm,S,track,lite)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:forme(mesh,S,mir,{roof:1.298,lip:1.25,hatch:1.66,cowl:-.60,yCowl:.925,start:.05,end:.86}),rim:[.200,.1125,5],calipers:.76}
}
// (for the second editions of the Volta E, carrozze-13.mjs, and the Stallion 69, carrozze-12.mjs: the generator takes the first file in the order of their names)
export {bordi,fitto,filo,occhio9,stampe,copre,lembo,maniglia}
export const prova9={rallySpec,voltaSpec,fastSpec,ruotaRally,ruotaVolta,ruotaFast}
