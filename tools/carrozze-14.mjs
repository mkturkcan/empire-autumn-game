// Goshawk 12, second edition (Dec 23): the car of carrozze-4.mjs with a body in which mirrored trees run clean, lamps with a housing under a clear cover,
// seals round the panes, letters on the tyres, and pieces that a crash can take off. (14 is loaded before 4: this `hyper` is the one tools/garage.mjs builds.)
// Marques and badges are invented. Car frame: x right, y up, -z ahead, metres.
import {Mesh,smoothstep,mix,rbox,tube} from './coach.mjs'
import {tasca,fuga,poligono,rmax,add,sub,cross,norm,dot} from './lamiera.mjs'
import {liscia,breve,telo,tondino,listello,tratto,alza,due,targa,vani,disco,labbro,sensori,taglia,vetrata,archi,tergi,scarico,forme,lamiere,tornio,gomma,razze,mozzo,finito,scritta,calice,rete,morbido,tondi,doppio,presa,guide,senza,sweep} from './carrozze-2.mjs'
import {rifinisci,estrai,mezzo,uno,nicchia,ritrova,specchietto,lente,vetroD,marchio,vita,flauti,vasca} from './carrozze-5.mjs'
import {filo,occhio9,stampe,bordi,fitto} from './carrozze-9.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,round,floor}=Math
// A step that begins and ends without a kink in its bending.
const molle=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*t*(t*(6*t-15)+10)}

export function goshawkSpec(){
  const naso=-2.33,coda=2.40,R=.355,axles=[-1.36,1.34],Ra=.392,ya=.362
  const W=liscia([[naso,.86],[-1.9,.955],[-1.36,.980],[-.9,.950],[-.4,.918],[.2,.918],[.8,.985],[1.34,1.010],[1.9,.980],[coda,.91]])
  const S={naso,coda,axles,R,Ra,ya,punta:{len:.70,n:2.3},fondo:{len:.36,n:3.6},passo:.030,fitto:.016}
  S.sotto=liscia([[naso,.160],[-2.1,.130],[-1.9,.118],[1.5,.118],[1.8,.155],[2.1,.255],[coda,.375]])
  S.cinta=liscia([[naso,.50],[-2.1,.605],[-1.75,.735],[-1.36,.812],[-.95,.792],[-.4,.768],[.2,.785],[.8,.860],[1.34,.912],[1.9,.898],[coda,.865]])
  S.alto=liscia([[naso,.505],[-2.1,.575],[-1.75,.656],[-1.36,.720],[-1.0,.766],[-.5,.79],[0,.80],[.6,.825],[1.2,.852],[1.8,.872],[coda,.880]])
  S.cresta=2.1;S.spalla={w:z=>mix(.15,.12,molle(-1.05,-.35,z)),h:z=>mix(.12,.10,molle(-1.05,-.35,z))}
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.60,(y-ya-.12)*.93);b+=(k?.026:.022)*(1-molle(.08,.56,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),yS=S.cinta(z)-.10,yc=min(.50,yS-.06);let x=W(z)
    if(y<yc)x-=.070*pow((yc-y)/max(.05,yc-yb),2.3);else x-=.026*pow((y-yc)/max(.05,yS-yc),2)
    // the flank is drawn in behind the front wheel and leads the air into the mouth before the rear one
    x-=.080*molle(-1.06,.26,z)*molle(1.08,.56,z)*molle(.24,.47,y)*molle(.80,.58,y)
    return x+gonfio(z,y)}
  // Bonnet and deck: one even crown in the middle; out of it the wings rise in a single soft step up to the shoulder. Said as the difference to what the
  // shoulder's height alone gives (a bowl from side to side, it mirrored the wood in rings).
  S.gobba=(x,z)=>{const yB=S.cinta(z),h=S.spalla.h(z),xB=S.X(z,yB-h)-S.spalla.w(z),t=S.alto(z),u=min(1,x/xB),base=yB+(t-yB)*(1-pow(u,2.1)),giu=.034*molle(naso,naso+.35,z),cima=q=>t-giu*pow(q,2.1)
    return cima(u)+(yB-cima(1))*molle(xB-mix(.40,.46,molle(-1.7,-1.1,z)),xB-.012,x)-base+.010*pow(molle(2.16,2.39,z),1.4)*(1-.7*molle(.55,.85,x))}
  S.nor=.13;S.opaco=26;S.cupi=4;S.celle=(x,y,z,m)=>m?.26:z<-1.7?.050:.080
  S.linee=[];S.righe={sotto:3,orlo:3,lati:20,spalla:9,tetto:30}
  S.F={zona:.90,p:3,f:breve([[.10,.085],[.15,.03],[.20,.004],[.26,0],[.34,.004],[.42,.022],[.48,.055],[.54,.115],[.60,.20],[.68,.32],[.8,.46]])}
  S.B={zona:.54,p:3,f:breve([[.14,.30],[.26,.20],[.36,.135],[.44,.088],[.52,.064],[.62,.052],[.72,.040],[.78,.018],[.83,.003],[.865,0],[.89,.006],[.95,.04]])}
  S.tetto={n:[16,10,46,12],yE:liscia([[-.3,1.030],[-.05,1.070],[.2,1.080],[.5,1.062],[.9,1.005]]),
    colmo:liscia([[-.3,1.068],[-.05,1.120],[.15,1.133],[.45,1.120],[.9,1.058]]),
    base:{zf:-1.06,bf:.30,r:.13,w:liscia([[-1,.63],[-.6,.705],[-.1,.720],[.4,.675],[.9,.585],[1.4,.515],[1.85,.465]]),zr:1.86,br:.05,rr:.10},
    tetto:{zf:-.20,bf:.12,r:.08,w:liscia([[-.3,.445],[0,.480],[.4,.465],[.8,.430],[1,.410]]),zr:.80,br:.04,rr:.06},
    curva:[[.020,.030],[.020,.026],[.018,.030]],orlo:[.16,.036,.20],radice:(z,t)=>.004,righe:{vetro:18,orlo:9,tetto:14}}
  return S
}
// Twenty inches: ten slim spokes that fork before the rim, a machined lip, one nut in the middle.
function ruotaGoshawk(S,lite){
  const w=new Mesh(),rim=.262,hw=.145,n=10,xf=hw*.80,nq=PI/n
  const X=(r,q)=>{const k=smoothstep(.05,rim-.02,r),s=r*sin(nq-abs(q));return mix(xf-.052,xf+.002,pow(k,.75))-.004*min(1,s/.009)**2*smoothstep(.07,.10,r)-.008*smoothstep(.055,.035,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:78,profondo:.0062,taglio:.09,spalla:.90,inclina:.34});marchio(w,S.R,rim,hw,'CONDOR CORSA  305/30R20',lite)
  const mezza=(r,ws)=>r*tan(nq)-ws/cos(nq),a=.092,b=rim-.024
  const grande=poligono(tondi([[a,-mezza(a,.0088)],[mix(a,b,.60),-mezza(mix(a,b,.60),.0092)],[b,-mezza(b,.0205)],[b,mezza(b,.0205)],[mix(a,b,.60),mezza(mix(a,b,.60),.0092)],[a,mezza(a,.0088)]],.006))
  const r1=b-.052,h1=r1*tan(nq),h2=b*tan(nq),forca=poligono(tondi([[r1,h1-.0005],[b,h2-.0135],[b,h2+.02],[r1,h1+.02]],.003))
  const L=lite?2:4,foro={livelli:tasca({r:.003,prof:.020,n:lite?1:3}).livelli.slice(0,L).concat([{d:-.0010,h:-.022}]),bande:[...Array(L).fill({}),{m:15,buio:.55},{m:-1}]}
  razze(w,{n,r0:.030,r1:rim-.0125,X,m:15,lite,nr:13,nq:10,tagli:[{sd:p=>grande(p[1],p[2]),...foro},{sd:p=>rmax(.002,forca(p[1],abs(p[2])),.0022-(p[1]*sin(nq)-abs(p[2])*cos(nq))*-1-.0022),...foro}]})
  mozzo(w,{rim,hw,xf,disco:.86,lite,m:15,cromo:53})
  // centre lock: six flats, a red ring, the pin
  const e=lite?12:24;tornio(w,[[xf-.050,.0345],[xf-.030,.0335],[xf-.026,.031],[xf-.0255,.025]],15,e*2)
  telo(w,e,3,(u,v)=>{const q=2*PI*u,k=round(v*3),r=[.0245,.0240,.0215,.0135][k]*(k<2?1-.055*(1-abs(cos(3*q))):1);return [xf+[-.030,-.008,-.0055,-.0062][k],r*cos(q),r*sin(q)]},16,{chiusa:true,verso:p=>[.6,p[1]*30,p[2]*30]})
  tornio(w,[[xf-.0062,.0135],[xf-.0150,.0130],[xf-.0150,.0060],[xf-.0095,.0055],[xf-.0095,0]],3,e)
  return w
}
// Twelve cylinders in a V under the open deck: covers in crackle red with their coils and leads, trumpets in clamps, carbon airbox, pipes, hoses.
function motore(mesh,lite){
  const seg=lite?[8,5]:[14,8],R=(c,h,m,e=.25,rot)=>rbox(mesh,c,h,m,{e,seg,rot}),K=.62
  // the well: four walls and a floor
  const giro=[[-.45,.70],[.45,.70],[.45,1.76],[-.45,1.76],[-.45,.70]]
  telo(mesh,4,2,(u,v)=>{const [x,z]=giro[round(u*4)];return [x,mix(.50,.838,v),z]},3,{verso:p=>[-p[0],0,1.23-p[2]],buio:.5})
  telo(mesh,2,2,(u,v)=>[mix(-.45,.45,u),.50,mix(.70,1.76,v)],3,{verso:[0,1,0],buio:.35})
  R([0,.62,1.22],[.17,.10,.42],15);R([0,.66,.80],[.20,.12,.035],3)
  for(const s of [-1,1]){
    // a point on the cover: a across, z along, o above it
    const su=(a,z,o=0)=>[s*(.215+a*cos(K)+(.034+o)*sin(K)),.775-a*sin(K)+(.034+o)*cos(K),z]
    R([s*.215,.775,1.22],[.088,.034,.405],16,.22,[0,0,-s*K])
    if(!lite)for(const k of [-1,1])rbox(mesh,su(k*.040,1.22),[.0035,.0045,.36],16,{e:.4,seg:[6,4],rot:[0,0,-s*K]})
    if(!lite)for(let k=0;k<7;k++)for(const q of [-.074,.074])tube(mesh,su(q,.86+k*.12,-.010),su(q,.86+k*.12,.012),.0062,5,{seg:8})
    if(!lite){
      // coils in a row between the ribs, the loom beside them
      for(let k=0;k<6;k++){const z=.90+k*.128,c=su(.004,z,.004);rbox(mesh,c,[.021,.007,.030],3,{e:.35,seg:[10,6],rot:[0,0,-s*K]});for(const d of [-.022,.022])tube(mesh,su(.004,z+d,.008),su(.004,z+d,.0145),.0036,36,{seg:6})
        const P=[su(.024,z,.004),su(.040,z+.012,.014),su(.058,z+.022,.010)];tube(mesh,P[0],P[1],.0040,40,{seg:6});tube(mesh,P[1],P[2],.0040,40,{seg:6})}
      const l=[];for(let k=0;k<=24;k++){const z=mix(.84,1.60,k/24);l.push({p:su(.060+.002*sin(k*1.7),z,.012+.0015*sin(k*2.3)),n:[0,1,0]})}sweep(mesh,l,tondino(.0068,8),40,{});for(let k=0;k<5;k++)rbox(mesh,su(.060,.92+k*.15,.012),[.0085,.0085,.0040],51,{e:.6,seg:[8,5],rot:[0,0,-s*K]})
    }
    for(let k=0;k<6;k++){
      const z=.90+k*.128,sg=lite?10:20
      // trumpet: a rolled lip, bright inside, dark throat, a clamp at its foot
      const f=(rows,m,buio)=>telo(mesh,sg,rows.length-1,(u,v)=>{const q=2*PI*u,[r,y]=rows[round(v*(rows.length-1))];return [s*.098+r*cos(q)+s*(y-.80)*.16,y,z+r*sin(q)]},m,{chiusa:true,verso:p=>[0,1,0],buio})
      f([[.027,.79],[.027,.845],[.031,.862],[.038,.872],[.041,.8745]],50);f([[.041,.8745],[.040,.8765],[.034,.873],[.0275,.858],[.0255,.835]],5);f([[.0255,.835],[.0245,.78],[0,.775]],3,.35)
      if(!lite){f([[.0272,.8060],[.0290,.8066],[.0290,.8144],[.0272,.8150]],36);rbox(mesh,[s*(.098+.030),.8105,z+.006],[.0055,.0045,.0045],36,{e:.4,seg:[6,4]})}
      // exhaust pipes: out of the head, down and back into one
      const P0=[s*.300,.745,z],P1=[s*.352,.742,z+.012],P2=[s*.383,.700,z+.040],P3=[s*.386,.640,z+.085];let prev=P0
      for(const q of [P1,P2,P3]){tube(mesh,prev,q,.0205,65,{seg:lite?8:14});prev=q}
    }
    tube(mesh,[s*.386,.622,.92],[s*.386,.622,1.70],.034,65,{seg:lite?10:18})
    // brace of carbon tube from the bulkhead to the spine, hoses, tanks
    tube(mesh,[s*.415,.862,.775],[s*.045,.880,1.60],.0135,14,{seg:lite?8:14});rbox(mesh,[s*.415,.862,.775],[.022,.016,.022],15,{e:.4,seg:[8,5]})
    if(!lite)for(const [a,b] of [[.06,.10],[.90,.94]])tube(mesh,[mix(s*.415,s*.045,a),mix(.862,.880,a),mix(.775,1.60,a)],[mix(s*.415,s*.045,b),mix(.862,.880,b),mix(.775,1.60,b)],.0165,50,{seg:14})
    tube(mesh,[s*.36,.80,.76],[s*.33,.815,1.64],.0095,40,{seg:lite?6:10});if(!lite)for(let k=0;k<4;k++){const t=.12+k*.25,c=[s*mix(.36,.33,t),mix(.80,.815,t),mix(.76,1.64,t)];tube(mesh,add(c,[0,0,-.006]),add(c,[0,0,.006]),.0118,36,{seg:10})}
    tube(mesh,[s*.355,.70,1.66],[s*.355,.832,1.66],.040,s>0?2:50,{seg:lite?12:22});tube(mesh,[s*.355,.832,1.66],[s*.355,.846,1.66],.026,s>0?13:3,{seg:lite?10:18})
  }
  R([0,.858,1.22],[.052,.020,.40],14,.3)
  if(!lite){for(const s of [-1,1])for(let k=0;k<4;k++)tube(mesh,[s*.044,.874,.88+k*.227],[s*.044,.8815,.88+k*.227],.0048,36,{seg:8})}
}
export function hyper({lite=false}={}){
  const S=goshawkSpec(),{t,tub,c,cap,P,Q,fine}=lamiere(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),track=.835,xr=guide(c),A=[0,0,-1],B=[0,0,1],L=[1,0,0],n3=lite?1:3
  const davanti=p=>p[2]<-1.35,F=senza(lite,{w:.0036,r:.0026,n:2}),T=o=>tasca({n:n3,...o}),lati=[[1,'R'],[-1,'L']],parti={},pezzo=(nome,f)=>{const a=mesh.count;f();if(!lite&&mesh.count>a)parti[nome]=[a,mesh.count]}
  // ---- nose: a lamp on the slope of each wing, tall mouths below, a low one between them
  const occhi=tondi([[.468,.5565],[.640,.5890],[.830,.6320],[.908,.6560],[.920,.6790],[.862,.6900],[.700,.6560],[.560,.6215],[.466,.5960]],.011),occhio=poligono(occhi),bF=bordi(occhi)
  const lama=poligono(tondi([[.592,.205],[.850,.225],[.905,.330],[.900,.462],[.735,.412],[.640,.330]],.030)),bocca=tondi(doppio([[0,.164],[.505,.164],[.556,.208],[.530,.276],[0,.276]]),.022),bassa=poligono(bocca)
  lin(tub,{sd:p=>occhio(p[0],p[1]),zona:p=>p[2]<-1.2&&p[1]>.45,...lite?T({r:.0035,prof:.050,muro:57,m:57,sfondo:.6}):lente({w:.0018,r:.0012,bordo:.0035,prof:.055,fondo:57})})
  lin(tub,{sd:p=>lama(p[0],p[1]),zona:davanti,asse:A,...T({r:.007,prof:.085,muro:14,m:67,sfondo:.55})})
  lin(tub,{sd:p=>bassa(p[0],p[1]),zona:davanti,asse:A,...T({r:.009,prof:lite?.050:.085,muro:2,m:lite?67:19})})
  // ---- bonnet: two nostrils let the air of the nose out again, slots over the wheels, a small lid
  const narice=poligono(tondi([[.120,-1.835],[.395,-1.775],[.440,-1.520],[.175,-1.575]],.034)),feritoia=poligono(tondi([[.690,-1.500],[.838,-1.500],[.846,-1.215],[.698,-1.215]],.020))
  lin(tub,{sd:p=>narice(p[0],p[2]),zona:p=>p[1]>.5&&p[2]<-1.3,asse:[0,1,0],...T({r:.006,prof:.075,muro:2,m:19,buio:.55})})
  lin(tub,{sd:p=>feritoia(p[0],p[2]),zona:p=>p[1]>.7&&p[2]<-1.0&&p[0]>.5,asse:[0,1,0],...T({r:.004,prof:.030,muro:2,m:19})})
  const pz=x=>-1.112+.30*(x/.72)**2,cof=poligono(tondi(doppio([[0,-1.440],[.480,-1.405],[.600,-1.220],[.640,-.92],[.640,-.60],[0,-.60]]),.06))
  lin(tub,{sd:p=>cof(p[0],p[2]),zona:p=>p[2]<pz(p[0])&&p[1]>.55,...F})
  lin(tub,{sd:p=>rmax(.012,(pz(p[0])-p[2])*.95,p[0]-.70,p[2]+.80),zona:p=>p[1]>.60&&p[2]<-.6&&p[2]>-1.4,livelli:[{d:.0022,h:0,s:0},{d:.0006,h:-.0012},{d:0,h:-.007},{d:-.004,h:-.007}],bande:[{},{},{m:3,buio:.35},{m:3,buio:.7},{m:3}]})
  // ---- flanks: doors, the mouth before the rear wheel with the carbon of the tub in it, carbon sills
  const porte=poligono(tondi([[-.905,1.4],[-.885,.60],[-.850,.330],[-.790,.258],[.235,.246],[.315,.300],[.360,.50],[.440,.80],[.470,1.4]],.05))
  const presaL=poligono(tondi([[.410,.410],[.560,.352],[.835,.338],[.925,.520],[1.010,.742],[.720,.752],[.520,.640]],.040))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>.68&&p[1]>.22&&p[2]>-1.0&&p[2]<.6,...F})
  lin(tub,{sd:p=>presaL(p[2],p[1]),zona:p=>p[0]>.6&&p[2]>.2&&p[2]<1.2,asse:L,...T({r:.010,prof:.24,muro:14,m:67,buio:.7,sfondo:.5})})
  lin(tub,{sd:p=>p[1]-.205,zona:p=>p[0]>.4&&abs(p[2])<1.05&&p[1]<.45,asse:L,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.02,h:.006,s:0},{d:-.05,h:.010,s:0}],bande:[{},{m:3,buio:.6},{m:14},{m:14},{m:14}]})
  lin(tub,{sd:p=>p[1]-(.155+.055*smoothstep(.55,.95,p[0])),zona:p=>p[2]<-1.70&&p[1]<.36,asse:A,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.004,h:-.004}],bande:[{},{m:3,buio:.6},{m:14},{m:14}]})
  archi(tub,S,fine,{r:.005,dentro:.055,dove:p=>p[1]<.5||p[0]>.74}) // (the bonnet dips below the top of the arch between the wheels)
  // a flap flush with the door, a hollow for the fingers at its rear end
  {const z=.215,y=.662,q=p=>[p[2]-z,p[1]-y-.10*(p[2]-z)],m=poligono(tondi([[-.088,.0150],[-.080,-.0150],[.082,-.0165],[.090,.0165]],.0110)),dito=poligono(tondi([[.022,.0098],[.022,-.0098],[.076,-.0112],[.078,.0112]],.0088)),zona=p=>p[0]>.6&&abs(p[2]-z)<.13&&abs(p[1]-y)<.07
    if(!lite){lin(tub,{sd:p=>m(...q(p)),zona,...fuga({w:.0026,r:.0013,prof:.011,n:2})});lin(tub,{sd:p=>dito(...q(p)),zona,...tasca({r:.0045,prof:.0050,n:3,muro:0,m:0,buio:.9,sfondo:.92,piega:.0035})})}else lin(tub,{sd:p=>m(...q(p)),zona,livelli:[{d:.0018,h:0,s:0},{d:-.0018,h:0,s:0}],bande:[{},{m:3,buio:.5},{}]})}
  // rear shell: from the glass down to the arch, and across behind the engine
  lin(tub,{sd:p=>(p[2]-1.875),zona:p=>p[1]>.72&&p[0]<.76&&abs(p[2]-1.875)<.1,...F})
  // ---- tail: a slot from flank to flank, a line of light along its upper edge and lamps with flutes under it; all below is open
  const fessB=poligono(tondi(doppio([[0,.7530],[.985,.7530],[.985,.8050],[0,.8050]]),.005)),retro=tondi(doppio([[0,.574],[.262,.574],[.322,.478],[.795,.470],[.880,.590],[.886,.722],[.872,.7345],[0,.7345]]),.016),aperto=poligono(retro)
  lin(tub,{sd:p=>rmax(.014,fessB(p[0],p[1]),1.985-p[2]),zona:p=>p[2]>1.88,...T({r:.0025,prof:.022,muro:57,m:57,buio:.75,sfondo:.9})})
  lin(tub,{sd:p=>aperto(p[0],p[1]),zona:p=>p[2]>1.8,asse:B,...T({r:.007,prof:lite?.062:.10,muro:2,m:lite?67:19})})
  lin(tub,{sd:p=>p[1]-(.430-.030*smoothstep(.55,.95,p[0])),zona:p=>p[2]>1.70&&p[1]<.6,asse:B,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.005},{d:-.006,h:-.007}],bande:[{},{m:3,buio:.6},{m:14},{m:14}]})
  // ---- the deck under the engine's window is cut away
  lin(tub,{sd:p=>rmax(.05,p[0]-.445,.71-p[2],p[2]-1.75),zona:p=>p[1]>.7&&p[2]>.6&&p[2]<1.85,...{livelli:[{d:0,h:0,s:0}],bande:[{},{m:-1}]}})
  // ---- canopy: windscreen, side windows, carbon roof and spine, two openings over the engine in frames of glass
  const parabrezza=(p,a)=>rmax(.075,p[0]-(xr(p[2])-.028),p[2]+.135-.14*p[0]**2,.014-a[3])
  lin(cap,{sd:parabrezza,zona:p=>p[2]<.1,...vetroD({nero:.028,guarn:40,lite})})
  lin(cap,{sd:(p,a)=>rmax(.03,.008-a[0],.012-a[2],.004-a[3],p[2]-.53+.8*a[3]),zona:(p,a)=>p[0]>.3&&p[2]<.8,...taglia(51)})
  lin(cap,{sd:(p,a)=>rmax(.05,.020-a[0],.022-a[2],.012-a[3],p[2]-.50+.8*a[3]),zona:(p,a)=>p[0]>.3&&p[2]<.8,...vetrata({nero:.010,g:.007,h:.0030,guarn:40,lite})})
  lin(cap,{sd:p=>rmax(.05,p[0]-(xr(p[2])-.050),-.075-p[2]+.14*p[0]**2,p[2]-.742),zona:p=>p[2]>-.2&&p[2]<.9&&p[1]>.95,livelli:[{d:0,h:0,s:0},{d:-.0016,h:-.0030},{d:-.0032,h:-.0005},{d:-.005,h:0,s:0}],bande:[{},{m:3,buio:.6},{m:14},{m:14},{m:14}]})
  lin(cap,{sd:p=>rmax(.01,p[0]-.056,.742-p[2],p[2]-1.80),zona:p=>p[2]>.65&&p[0]<.14,...taglia(14)})
  lin(cap,{sd:p=>rmax(.03,.046-p[0],p[0]-(xr(p[2])-.046),.800-p[2],p[2]-1.665),zona:p=>p[2]>.7&&p[2]<1.8,
    livelli:[{d:0,h:0,s:0},{d:-.0020,h:-.0045},{d:-.0045,h:-.0036,s:0},{d:-.036,h:-.0036,s:0},{d:-.0385,h:-.0060},{d:-.0390,h:-.034}],bande:[{},{m:40,buio:.6},{m:2},{m:2},{m:2},{m:3,buio:.4},{m:-1}]})
  tub.raddoppia();lin(tub,{sd:p=>hypot(p[0]+.715,(p[2]-1.02)*.98)-.058,zona:p=>p[0]<-.55&&p[1]>.72&&abs(p[2]-1.02)<.14,asse:[0,1,0],...senza(lite,{w:.0034,r:.0026,n:2})}) // fuel, on the left
  // the bowls of the head lamps leave the sheet and go into the pieces
  const inF=p=>p[2]<-1.45&&p[1]>.53&&p[1]<.72&&abs(p[0])>.44,guscioF=!lite&&estrai(tub,(m,p)=>p[0]>0&&(m===57||m===2)&&inF(p));if(!lite)estrai(tub,(m,p)=>p[0]<0&&(m===57||m===2)&&inF(p))
  tub.in(mesh,{specchio:false});cap.in(mesh)
  const fritta=lite?new Map():stampe(cap,[[p=>p[2]<.1,parabrezza,.028]])
  // ---- parts
  vani(mesh,S,lite,{xi:.665})
  // head lamps: a thread of light along the lower edge that turns back round the outer end, three projectors, amber along the upper edge, ribs between them
  {const giu=[],su=[],n=lite?14:38;for(let k=0;k<=n;k++){const x=mix(.486,.894,k/n);giu.push([x,bF(x)[0]+.0085])}for(const [x,y] of [[.9025,.6660],[.9065,.6720],[.9055,.6772],[.8990,.6808],[.8860,.6818]])giu.push([x,y])
    for(let k=0;k<=(lite?3:8);k++){const x=mix(.826,.880,k/(lite?3:8)),[a,b]=bF(x);su.push([x,mix(a,b,.60)])}
    for(const [l,nm] of lati){pezzo('lampF'+nm,()=>{if(!lite)mezzo(guscioF,mesh,l)
      uno(mesh,P.davanti,giu,filo(.0045,.0040),10,-.0085,l);uno(mesh,P.davanti,su,filo(.0036,.0058),13,-.0130,l)
      for(const [x,r] of [[.562,.0140],[.660,.0162],[.764,.0168]]){const [a,b]=bF(x);occhio9(mesh,P.davanti,x,mix(a,b,.55),r,l,{lite,n:4,sx:1.30,k:.6})}
      if(!lite)for(const x of [.500,.508,.516,.607,.615,.707,.715,.723,.806,.813]){const [a,b]=bF(x);uno(mesh,P.davanti,tratto([x,a+.017],[x+.004,b-.016],4),[[-.012,-.0011],[0,-.0010],[.0007,0],[0,.0010],[-.012,.0011]],57,-.0200,l)}})
      if(!lite)nicchia(mesh,P.davanti,occhi,l,{h1:-.064})}}
  // carbon in the tall mouths, net and blade in the low one, splitter, small wings at the corners
  for(let k=0;k<2;k++)due(mesh,P.davanti,tratto([.66+.02*k,.300+k*.072],[.90,.318+k*.072],6),listello(.030,.0032),14,-.045)
  pezzo('grille',()=>{if(!lite){rete(mesh,bassa,P.davanti,[-.57,.57,.160,.286],.024,{o:-.046,t:.0019});sweep(mesh,fitto(tondi(doppio([[0,.1685],[.503,.1685],[.5505,.2090],[.5265,.2715],[0,.2715]]),.018),.02).map(([x,y])=>{const h=P.davanti(x,y);return h&&{p:[x,y,h.p[2]+.046],n:[0,0,-1]}}).filter(Boolean),[[-.012,-.0046],[.0020,-.0042],[.0034,0],[.0020,.0042],[-.012,.0046]],51,{closed:true})}
    due(mesh,P.davanti,tratto([0,.222],[.536,.222],lite?12:26),[[-.030,-.0040],[-.006,-.0062],[.001,-.0036],[.0024,0],[.001,.0036],[-.006,.0062],[-.030,.0040]],14,-.020)})
  pezzo('lip',()=>labbro(mesh,P.davanti,{x0:.93,y:.132,su:.24,out:.052,th:.012,m:14,lite}))
  for(const s of [-1,1])for(const [y,l] of [[.300,.17],[.395,.13]])telo(mesh,lite?6:12,6,(u,v)=>{const z=mix(-1.80,-1.80-l,u),h=P.lato(z,y),x=(h?h.p[0]:.93),q=[[-.02,-.0035],[.6,-.0035],[1,-.001],[1,.001],[.6,.0035],[-.02,.0035],[-.02,-.0035]][round(v*6)],w=.050*smoothstep(0,.35,1-u*.9)*(1-.25*u)*sqrt(smoothstep(-.004,.24,u));return [s*(x+q[0]*w),y+q[1]*1.3+.030*(1-u)*(1-u)+q[0]*.012,z]},14,{verso:p=>[0,p[1]-y-.012,0]})
  // vanes in the nostrils, slats over the wheels
  const file=(sd,x0,x1,zs,pr,m,o)=>{for(const s of [-1,1])for(const z of zs){const a=[];for(let i=0;i<=14;i++){const x=mix(x0,x1,i/14);if(sd(x,z)>.004)continue;const h=P.sopra(s*x,z);if(h)a.push({p:[h.p[0],h.p[1]+o,h.p[2]],n:h.n})}if(a.length>1)sweep(mesh,a,pr,m,{flip:s<0})}}
  file((x,z)=>narice(x,z),.10,.46,[-1.75,-1.68,-1.61],[[-.030,-.030],[0,.020],[.002,.022],[-.001,.024],[-.032,-.028],[-.030,-.030]],14,-.010)
  file((x,z)=>feritoia(x,z),.68,.86,[-1.462,-1.414,-1.366,-1.318,-1.270],[[-.014,-.016],[0,.012],[.0016,.014],[-.0006,.0155],[-.016,-.0145],[-.014,-.016]],14,-.0015)
  // the duct behind the door: a wall of carbon leads in, a blade stands in the stream, the cooler behind it shows as a honeycomb
  for(const s of [-1,1]){
    telo(mesh,lite?8:16,lite?5:9,(u,v)=>{const z=mix(.435,.93,u);return [s*(mix(.850,.655,pow(smoothstep(0,1,u),.85))-.02*(2*v-1)**2),mix(.345,.755,v),z]},14,{verso:[s,0,.4],buio:.75})
    telo(mesh,lite?8:16,8,(u,v)=>{const q=2*PI*v,y=mix(.335,.760,u),h=P.lato(.735+.10*(y-.55),y),x=(h?h.p[0]:.9)-.062;return [s*(x+.050*cos(q)),y,.735+.10*(y-.55)+.0085*sin(q)*(1+.4*cos(q))]},14,{verso:p=>[(p[0]-s*.86)*.05,0,p[2]-(.735+.10*(p[1]-.55))]})
    // side skirt: a blade beside the sill
    telo(mesh,lite?14:28,6,(u,v)=>{const z=mix(-.90,.90,u),k=smoothstep(0,.10,u)*smoothstep(1,.90,u),q=[[0,-.006],[.055,-.006],[.062,.004],[.062,.030],[.056,.030],[.052,.006],[0,.006]][round(v*6)],h=P.lato(z,.20);return [s*((h?h.p[0]:.9)-.035+q[0]*(.45+.55*k)),.112+q[1]*(.5+.5*k),z]},14,{verso:p=>[0,-1,0]})
    telo(mesh,lite?14:28,3,(u,v)=>{const z=mix(-.90,.90,u),k=smoothstep(0,.10,u)*smoothstep(1,.90,u),q=[[0,.0062],[.0515,.0062],[.0555,.0302],[.0622,.0302]][round(v*3)],h=P.lato(z,.20);return [s*((h?h.p[0]:.9)-.035+q[0]*(.45+.55*k)),.112+q[1]*(.5+.5*k),z]},14,{verso:p=>[-s*.2,1,0]})
  }
  const zf=P.davanti(0,.365),zr=P.dietro(0,.490);pezzo('plateF',()=>targa(mesh,.365,zf.p[2]-.010,-1));pezzo('plateR',()=>targa(mesh,.492,zr.p[2]+.004,1))
  // badge on the nose: a wing in a shield
  {const zb=-2.02,sg=lite?20:36;disco(mesh,P.sopra,0,zb,[[.026,-.002],[.026,.0016],[.0238,.0030],[.0222,.0020]],5,{seg:sg});disco(mesh,P.sopra,0,zb,[[.0222,.0020],[.012,.0024],[0,.0025]],2,{seg:sg});for(const s of [-1,1])sweep(mesh,[[0,-.012],[.008,.001],[.016,.008]].map(([x,y])=>alza(P.sopra(s*x,zb-y),.0028)),[[-.001,-.0022],[.0014,-.001],[.0014,.001],[-.001,.0022]],5,{flip:s<0})}
  // tail: the line of light in the middle stays, its ends belong to the lamps; brake lamp, indicator and reversing lamp in flutes below it
  due(mesh,P.dietro,tratto([0,.7945],[.436,.7945],lite?12:24),filo(.0046,.0044),9,-.0095)
  for(const [l,nm] of lati)pezzo('lampR'+nm,()=>{uno(mesh,P.dietro,tratto([.4385,.7945],[.970,.7945],lite?14:30),filo(.0046,.0044),9,-.0095,l)
    const y=()=>.7712;flauti(mesh,P.dietro,.448,.516,y,.0092,10,l,{n:14,lite,o:-.0115});flauti(mesh,P.dietro,.526,.818,y,.0092,8,l,{n:64,lite,o:-.0115});flauti(mesh,P.dietro,.828,.958,y,.0092,13,l,{n:28,lite,o:-.0115})})
  if(!lite)rete(mesh,(x,y)=>max(aperto(x,y),-(hypot(x,(y-.655)*1.25)-.150)),P.dietro,[-.90,.90,.475,.735],.038,{o:-.062,t:.0024,dir:1})
  {const z0=P.dietro(0,.655).p[2],sg=lite?24:44;telo(mesh,sg,4,(u,v)=>{const q=2*PI*u,k=round(v*4),e=pow(pow(abs(cos(q)),3.2)+pow(abs(sin(q)),3.2),-1/3.2),r=[1,1,.985,.95,.93][k],d=[-.09,.006,.012,.012,-.03][k];return [.158*r*cos(q)*e,.655+.076*r*sin(q)*e,z0+d]},m=>14,{chiusa:true,verso:p=>[p[0]*4,(p[1]-.655)*8,.6]})
  telo(mesh,sg,1,(u,v)=>{const q=2*PI*u,e=pow(pow(abs(cos(q)),3.2)+pow(abs(sin(q)),3.2),-1/3.2);return [.150*cos(q)*e*(1-v),.655+.070*sin(q)*e*(1-v),z0-.030]},3,{chiusa:true,verso:[0,0,1],buio:.5})
  for(const [s,nm] of lati)pezzo('tip'+nm,()=>scarico(mesh,s*.071,.655,z0-.05,z0+.030,.056,{lite,m:61}))}
  due(mesh,P.dietro,tratto([.690,.4490],[.800,.4475],5),listello(.0022,.0075,.001),7,0)
  // side lamps the law asks for: a lens in a rim, standing a hair out of the sheet
  for(const [z,y,m] of [[-1.86,.545,13],[1.93,.640,7]])for(const s of [-1,1]){const g=(d,o,mm)=>{const a=[];for(let k=0;k<=8;k++){const h=P.lato(z+d*(k/4-1),y);if(h)a.push({p:[s*(h.p[0]),h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]})}if(a.length>2)sweep(mesh,a,o,mm,{flip:s<0})};g(.0465,[[-.003,-.0098],[.0008,-.0094],[.0012,-.0080],[.0012,.0080],[.0008,.0094],[-.003,.0098]],51);g(.0435,[[-.003,-.0072],[.0020,-.0066],[.0034,-.0040],[.0038,0],[.0034,.0040],[.0020,.0066],[-.003,.0072]],m)}
  // diffuser: the floor climbs from the rear axle on, fins and end plates hang in it
  for(const s of [-1,1])for(const [x,z0,z1,giu] of [[.145,1.78,2.372,.140],[.365,1.76,2.362,.140],[.585,1.76,2.335,.140],[.780,1.80,2.270,.128]]){
    const n=lite?8:14,at=(u,v)=>{const z=mix(z0,z1,u),y1=S.sotto(z)+.03,y0=mix(giu,giu+.045,pow(u,2.2));return [z,mix(y0,y1,v)]}
    for(const k of [-1,1])telo(mesh,n,2,(u,v)=>{const [z,y]=at(u,v);return [s*x+k*.0032,y,z]},14,{verso:[k,0,0],buio:.9})
    telo(mesh,n,1,(u,v)=>{const [z,y]=at(u,0);return [s*x+.0032*(2*v-1),y,z]},14,{verso:[0,-1,0]});telo(mesh,1,2,(u,v)=>{const [z,y]=at(1,v);return [s*x+.0032*(2*u-1),y,z]},14,{verso:[0,0,1]})
  }
  // rain lamp between the fins, a tow eye in its lid
  rbox(mesh,[0,.350,2.300],[.030,.022,.02],2,{e:.4,seg:[10,6]});for(let k=0;k<(lite?1:5);k++)rbox(mesh,[lite?0:-.0176+k*.0088,.350,2.318],[lite?.022:.0036,.014,.006],8,{e:.4,seg:[8,5]})
  motore(mesh,lite)
  telo(mesh,lite?10:20,3,(u,v)=>{const x=mix(-1,1,u)*(xr(.76)-.030),y1=(Q.sopra(x,.775)?.p[1]??1.0)-.004;return [x,mix(.80,y1,v),.752]},(u,v)=>abs(u-.5)<.42&&v>.30?1:2,{verso:[0,0,1]})
  for(const s of [-1,1])telo(mesh,lite?8:14,1,(u,v)=>{const z=mix(.75,1.72,u),x=xr(z)-.041;return [s*x,mix(.80,(Q.sopra(x,z)?.p[1]??.95)-.030,v),z]},3,{verso:[-s,0,0],buio:.5})
  // scoop on the roof and the fin behind it
  presa(mesh,(x,z)=>Q.sopra(x,z)?.p[1]??1.12,{x0:.150,z0:.115,z1:.755,h:.072,m:14,lite})
  {const su=z=>Q.sopra(0,z)?.p[1]??.9,n=lite?16:30,H=z=>.060*smoothstep(.34,.62,z)*(1-.55*smoothstep(.8,1.80,z));
  telo(mesh,n,8,(u,v)=>{const z=mix(.36,1.86,u),y0=su(min(z,1.80))-.006,h=H(z)+.006,q=[[-.0060,0],[-.0050,.5],[-.0035,.92],[-.0018,1],[0,1.004],[.0018,1],[.0035,.92],[.0050,.5],[.0060,0]][round(v*8)];return [q[0],y0+h*q[1],z+.05*q[1]*u]},14,{verso:p=>[p[0]*400,.2,0]})}
  // wing on two swords, raised a hand's breadth: main blade, a lip along its back edge, end plates with a bent foot
  pezzo('spoiler',()=>{const zA=2.045,ch=.255,n=lite?20:44,y=x=>.985+.016*molle(.40,.84,abs(x)),prof=[[0,.004],[.03,.0145],[.12,.0230],[.30,.0265],[.55,.0205],[.80,.0110],[1,.0022],[1,-.0006],[.80,.0030],[.55,.0058],[.30,.0052],[.12,.0010],[.03,-.0010],[0,.004]]
  telo(mesh,n,13,(u,v)=>{const x=mix(-.82,.82,u),q=prof[round(v*13)],k=1-.10*(abs(x)/.82)**4;return [x,y(x)+q[1]*k-.028*q[0]*-1*.9,zA+ch*(1-k)*.6+ch*q[0]*k]},14,{verso:p=>[0,p[1]-(y(p[0])+.010+(p[2]-zA)/ch*.025),0]})
  if(!lite)telo(mesh,n,4,(u,v)=>{const x=mix(-.815,.815,u),k=1-.10*(abs(x)/.82)**4,q=[[-.0022,-.002],[-.0022,.0115],[0,.0125],[.0022,.0115],[.0022,-.002]][round(v*4)];return [x,y(x)+.0262+q[1],zA+ch*(1-k)*.6+ch*k-.0024+q[0]]},14,{verso:p=>[0,.2,p[2]-(zA+ch*(1-(abs(p[0])/.82)**4*.04)-.0024)]})
  for(const s of [-1,1]){rbox(mesh,[s*.823,1.008,zA+.135],[.0045,.050,.150],14,{e:.22,seg:lite?[16,8]:[28,12]});if(!lite)for(const [dy,dz] of [[.012,.06],[.012,.20],[-.006,.13]])tube(mesh,[s*.8272,.997+dy,zA+dz],[s*.8294,.997+dy,zA+dz],.0058,36,{seg:12})}
  sweep(mesh,tratto([-.13,0],[.13,0],8).map(([x])=>({p:[x,y(x)+.0235,zA+ch+.0028],n:[0,0,1]})),[[-.002,-.0032],[.0016,-.0026],[.0016,.0026],[-.002,.0032]],8)
  for(const s of [-1,1]){const x=s*.36;telo(mesh,10,lite?4:8,(u,v)=>{const q=2*PI*u,w=mix(.052,.040,v),yy=mix((P.sopra(x,zA+.10)?.p[1]??.88)-.01,y(x)+.010,v);return [x+.0048*cos(q),yy,zA+.115-.02*v+w*sin(q)]},14,{chiusa:true,verso:p=>[(p[0]-x)*60,0,(p[2]-zA-.105)]})
  tube(mesh,[x-s*.045,(P.sopra(x,zA+.08)?.p[1]??.88)-.02,zA+.07],[x-s*.045,y(x)+.010,zA+.115],.0085,50,{seg:lite?8:14})
  // foot of the sword: a black shoe with two screws
  if(!lite){const h=P.sopra(x,zA+.105);if(h){rbox(mesh,[x,h.p[1]+.002,h.p[2]],[.014,.0052,.066],51,{e:.5,seg:[14,6]});for(const d of [-.050,.050]){const g=P.sopra(x+s*.009,zA+.105+d);if(g)tube(mesh,add(g.p,[0,.004,0]),add(g.p,[0,.0092,0]),.0042,36,{seg:10})}}}}})
  const mir=specchietto(mesh,(z,y)=>P.lato(z,y),{c:[1.012,.930,-.655],w:.096,h:.047,d:.086,base:[[-.800,.735],[-.655,.722],[-.640,.752]],lite,cappa:14});if(!lite)for(const [k,nm] of [[0,'L'],[1,'R']])parti['mirror'+nm]=[mir[k].from,mir[k].to]
  pezzo('wiper',()=>tergi(mesh,Q.sopra,[.07,-1.012],[-.50,-.860],51))
  sensori(mesh,P.davanti,-1,[[.34,.325],[.52,.40]],lite);sensori(mesh,P.dietro,1,[[.34,.450]],lite)
  scritta(mesh,'GOSHAWK',.030,(x,y)=>alza(P.dietro(x,.832+y),.0004),50,{passo:.9,peso:.080,t:.0030});if(!lite)scritta(mesh,'V12',.026,(x,y)=>alza(P.dietro(x+.660,.829+y),.0004),50,{passo:.30,peso:.100,t:.0030})
  // pins in the bonnet, plate under the nose
  if(!lite){for(const s of [-1,1]){disco(mesh,P.sopra,s*.330,-1.375,[[.0205,-.001],[.0205,.0016],[.0185,.0026],[.0080,.0026],[.0075,.0080],[.005,.0100],[0,.0105]],50,{seg:26});const h=P.sopra(s*.330,-1.375);if(h)tube(mesh,add(h.p,[-.016,.0056,.004]),add(h.p,[.018,.0056,-.004]),.0015,5,{seg:8})}
    pezzo('under',()=>telo(mesh,28,20,(u,v)=>{const x=mix(-.56,.56,u),z=mix(-1.99,-.98,v),b=pow(max(0,cos(PI*(((u*5)%1)-.5))),5)*smoothstep(.06,.16,v)*smoothstep(.95,.86,v);return [x,S.sotto(z)-.0085+.0038*b+.016*pow(1-v,7),z]},51,{verso:[0,-1,0]}))}
  const wm=ruotaGoshawk(S,lite)
  finito(mesh,wm,S,track,lite);ritrova(mesh,parti)
  vita(mesh,S,track,{sporco:.13,eta:.04,alto:.26})
  // the clear cover over a place in a lamp is the sheet as it was before the cut
  const cop=p=>{for(const [a,b] of [[0,0],[0,.008],[0,.02],[0,-.008],[-.01,.01],[-.03,.01],[-.06,.02]]){const h=p[2]<0?P.davanti(Math.sign(p[0]||1)*max(.004,abs(p[0])+a),p[1]+b):P.dietro(Math.sign(p[0]||1)*max(.004,abs(p[0])+a),p[1]+b);if(h&&h.n.every(Number.isFinite)&&abs(h.p[2])>abs(p[2])-.004)return h.n}return null}
  rifinisci(mesh,{fritta,coperchio:cop});rifinisci(wm)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...forme(mesh,S,mir,{roof:1.133,lip:.885,hatch:1.80,cowl:-1.02,yCowl:.775,start:-.15,end:.80}),...lite?{}:{parts:parti}},rim:[.262,.145,5],calipers:true}
}
