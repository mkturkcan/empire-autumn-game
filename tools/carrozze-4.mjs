// Two more cars to drive, with the sheet of tools/lamiera.mjs and the parts of tools/carrozze-2.mjs:
//   hyper     Goshawk 12   mid-engined, cabin far forward, twelve cylinders open to the sky behind it
// Marques and badges are invented. Car frame: x right, y up, -z ahead, metres.
import {Mesh,smoothstep,mix,rbox,tube} from './coach.mjs'
import {tasca,fuga,poligono,rmax,add,sub,cross,norm,dot} from './lamiera.mjs'
import {rifinisci,estrai,mezzo,uno,nicchia,ritrova,specchietto,lente as lente5,marchio,vita,flauti} from './carrozze-5.mjs'
import {filo,occhio9,fitto} from './carrozze-9.mjs'
import {liscia,breve,telo,tondino,listello,tratto,alza,due,targa,vani,disco,labbro,sensori,taglia,vetrata,archi,specchio,tergi,scarico,forme,lamiere,tornio,gomma,razze,mozzo,dadi,finito,scritta,calice,proiettore,rete,morbido,tondi,calata,doppio,presa,guide,segno,cornice,senza,sweep} from './carrozze-2.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,atan2,round,floor,ceil}=Math

// ================================================================ Goshawk 12
function hyperSpec(){
  const naso=-2.33,coda=2.40,R=.355,axles=[-1.36,1.34],Ra=.392,ya=.362
  const W=liscia([[naso,.86],[-1.9,.955],[-1.36,.980],[-.9,.950],[-.4,.918],[.2,.918],[.8,.985],[1.34,1.010],[1.9,.980],[coda,.91]])
  const S={naso,coda,axles,R,Ra,ya,punta:{len:.70,n:2.3},fondo:{len:.36,n:3.6},passo:.036,fitto:.018}
  S.sotto=liscia([[naso,.160],[-2.1,.130],[-1.9,.118],[1.5,.118],[1.8,.155],[2.1,.255],[coda,.375]])
  S.cinta=liscia([[naso,.50],[-2.1,.605],[-1.75,.735],[-1.36,.808],[-.95,.785],[-.4,.765],[.2,.785],[.8,.855],[1.34,.905],[1.9,.893],[coda,.865]])
  S.alto=liscia([[naso,.50],[-2.1,.570],[-1.75,.650],[-1.36,.712],[-1.0,.762],[-.5,.79],[0,.80],[.6,.825],[1.2,.852],[1.8,.872],[coda,.880]])
  S.cresta=2.6;S.spalla={w:z=>mix(.15,.12,smoothstep(-1.0,-.4,z)),h:z=>mix(.12,.10,smoothstep(-1.0,-.4,z))}
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.62,(y-ya-.12)*.95);b+=(k?.024:.020)*(1-smoothstep(.12,.46,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),yS=S.cinta(z)-.10,yc=min(.50,yS-.06);let x=W(z)
    if(y<yc)x-=.070*pow((yc-y)/max(.05,yc-yb),2.2);else x-=.026*pow((y-yc)/max(.05,yS-yc),2)
    // the flank is drawn in behind the front wheel and leads the air into the mouth before the rear one
    x-=.078*smoothstep(-.98,.20,z)*smoothstep(1.02,.60,z)*smoothstep(.27,.44,y)*smoothstep(.775,.60,y)
    return x+gonfio(z,y)}
  // two soft lines from the badge out past the nostrils; crests over the wheels
  S.gobba=(x,z)=>.012*(1-smoothstep(-.15,1,(x-.30-.27*smoothstep(-2.2,-1.45,z))/.06))*smoothstep(-2.27,-2.0,z)*smoothstep(-.80,-1.05,z)+.024*exp(-(((x-.72)/.12)**2))*smoothstep(-2.0,-1.45,z)*smoothstep(-.75,-1.15,z)+.022*exp(-(((x-.76)/.13)**2))*smoothstep(.65,1.2,z)*smoothstep(2.35,1.7,z)
  S.linee=[];S.righe={sotto:3,orlo:3,lati:18,spalla:8,tetto:24}
  S.F={zona:.66,f:breve([[.10,.085],[.15,.03],[.20,.004],[.26,0],[.34,.004],[.42,.022],[.48,.055],[.54,.115],[.60,.20],[.68,.32],[.8,.46]])}
  S.B={zona:.40,f:breve([[.14,.30],[.26,.20],[.36,.135],[.44,.088],[.52,.064],[.62,.052],[.72,.040],[.78,.016],[.83,.002],[.865,0],[.89,.006],[.95,.04]])}
  S.tetto={n:[16,10,46,12],yE:liscia([[-.3,1.030],[-.05,1.070],[.2,1.080],[.5,1.062],[.9,1.005]]),
    colmo:liscia([[-.3,1.068],[-.05,1.120],[.15,1.133],[.45,1.120],[.9,1.058]]),
    base:{zf:-1.06,bf:.30,r:.13,w:liscia([[-1,.63],[-.6,.705],[-.1,.720],[.4,.675],[.9,.585],[1.4,.515],[1.85,.465]]),zr:1.86,br:.05,rr:.10},
    tetto:{zf:-.20,bf:.12,r:.08,w:liscia([[-.3,.445],[0,.480],[.4,.465],[.8,.430],[1,.410]]),zr:.80,br:.04,rr:.06},
    curva:[[.020,.030],[.020,.026],[.018,.030]],orlo:[.16,.036,.20],radice:(z,t)=>.004,righe:{vetro:18,orlo:9,tetto:12}}
  return S
}
// Goshawk 12: ten slim spokes that fork before the rim, one nut in the middle.
function ruotaHyper(S,lite){
  const w=new Mesh(),rim=.262,hw=.145,n=10,xf=hw*.80,nq=PI/n
  const X=(r,q)=>{const k=smoothstep(.05,rim-.02,r),s=r*sin(nq-abs(q));return mix(xf-.052,xf+.002,pow(k,.75))-.004*min(1,s/.009)**2*smoothstep(.07,.10,r)-.008*smoothstep(.055,.035,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:78,profondo:.0062,taglio:.09,spalla:.90,inclina:.34})
  const mezzo=(r,ws)=>r*tan(nq)-ws/cos(nq),a=.092,b=rim-.024
  // window between two spokes, and the small one in the fork of each
  const grande=poligono(tondi([[a,-mezzo(a,.0088)],[mix(a,b,.60),-mezzo(mix(a,b,.60),.0092)],[b,-mezzo(b,.0205)],[b,mezzo(b,.0205)],[mix(a,b,.60),mezzo(mix(a,b,.60),.0092)],[a,mezzo(a,.0088)]],.006))
  const r1=b-.052,h1=r1*tan(nq),h2=b*tan(nq),forca=poligono(tondi([[r1,h1-.0005],[b,h2-.0135],[b,h2+.02],[r1,h1+.02]],.003))
  const L=lite?2:4,foro={livelli:tasca({r:.003,prof:.020,n:lite?1:3}).livelli.slice(0,L).concat([{d:-.0010,h:-.022}]),bande:[...Array(L).fill({}),{m:15,buio:.55},{m:-1}]}
  razze(w,{n,r0:.030,r1:rim-.0125,X,m:15,lite,nr:13,nq:10,tagli:[{sd:p=>grande(p[1],p[2]),...foro},{sd:p=>rmax(.002,forca(p[1],abs(p[2])),.0022-(p[1]*sin(nq)-abs(p[2])*cos(nq))*-1-.0022),...foro}]})
  mozzo(w,{rim,hw,xf,disco:.86,lite,m:15})
  // centre lock: six flats, a red ring, the pin
  const e=lite?12:24;tornio(w,[[xf-.050,.0345],[xf-.030,.0335],[xf-.026,.031],[xf-.0255,.025]],15,e*2)
  telo(w,e,3,(u,v)=>{const q=2*PI*u,k=round(v*3),r=[.0245,.0240,.0215,.0135][k]*(k<2?1-.055*(1-abs(cos(3*q))):1);return [xf+[-.030,-.008,-.0055,-.0062][k],r*cos(q),r*sin(q)]},16,{chiusa:true,verso:p=>[.6,p[1]*30,p[2]*30]})
  tornio(w,[[xf-.0062,.0135],[xf-.0150,.0130],[xf-.0150,.0060],[xf-.0095,.0055],[xf-.0095,0]],3,e)
  return w
}
// Twelve cylinders in a V under the open deck: covers in crackle red, trumpets, carbon airbox, pipes.
function motore(mesh,lite){
  const seg=lite?[8,5]:[14,8],R=(c,h,m,e=.25,rot)=>rbox(mesh,c,h,m,{e,seg,rot})
  // the well: four walls and a floor
  const giro=[[-.45,.70],[.45,.70],[.45,1.76],[-.45,1.76],[-.45,.70]]
  telo(mesh,4,2,(u,v)=>{const [x,z]=giro[round(u*4)];return [x,mix(.50,.838,v),z]},3,{verso:p=>[-p[0],0,1.23-p[2]],buio:.5})
  telo(mesh,2,2,(u,v)=>[mix(-.45,.45,u),.50,mix(.70,1.76,v)],3,{verso:[0,1,0],buio:.35})
  R([0,.62,1.22],[.17,.10,.42],15);R([0,.66,.80],[.20,.12,.035],3)
  for(const s of [-1,1]){
    R([s*.215,.775,1.22],[.088,.034,.405],16,.22,[0,0,-s*.62])
    // ribs and bolts along the cover
    for(const k of [-1,0,1])rbox(mesh,[s*(.215+k*.036*cos(.62))+s*.034*sin(.62)*1.02,.775-k*.036*sin(.62)+.034*cos(.62)*1.02,1.22],[.0035,.0045,.36],16,{e:.4,seg:[6,4],rot:[0,0,-s*.62]})
    if(!lite)for(let k=0;k<7;k++)for(const q of [-.074,.074])tube(mesh,[s*(.215+q*cos(.62)),.775-q*sin(.62)+.024,.86+k*.12],[s*(.215+q*cos(.62)+.022*sin(.62)),.775-q*sin(.62)+.046,.86+k*.12],.0062,5,{seg:8})
    for(let k=0;k<6;k++){
      const z=.90+k*.128,sg=lite?12:20
      // trumpet: a rolled lip, bright inside, dark throat
      const f=(rows,m,buio)=>telo(mesh,sg,rows.length-1,(u,v)=>{const q=2*PI*u,[r,y]=rows[round(v*(rows.length-1))];return [s*.098+r*cos(q)+s*(y-.80)*.16,y,z+r*sin(q)]},m,{chiusa:true,verso:p=>[0,1,0],buio})
      f([[.027,.79],[.027,.845],[.031,.862],[.038,.872],[.041,.8745]],4);f([[.041,.8745],[.040,.8765],[.034,.873],[.0275,.858],[.0255,.835]],5);f([[.0255,.835],[.0245,.78],[0,.775]],3,.35)
      // exhaust pipes: out of the head, down and back into one
      const P0=[s*.300,.745,z],P1=[s*.352,.742,z+.012],P2=[s*.383,.700,z+.040],P3=[s*.386,.640,z+.085];let prev=P0
      if(k<6)for(const q of [P1,P2,P3]){tube(mesh,prev,q,.0205,5,{seg:lite?8:14});prev=q}
    }
    tube(mesh,[s*.386,.622,.92],[s*.386,.622,1.70],.034,5,{seg:lite?10:18})
    // brace of carbon tube from the bulkhead to the spine, hoses, tanks
    tube(mesh,[s*.415,.862,.775],[s*.045,.880,1.60],.0135,14,{seg:lite?8:14});rbox(mesh,[s*.415,.862,.775],[.022,.016,.022],15,{e:.4,seg:[8,5]})
    tube(mesh,[s*.36,.80,.76],[s*.33,.815,1.64],.0095,6,{seg:lite?6:10})
    tube(mesh,[s*.355,.70,1.66],[s*.355,.832,1.66],.040,s>0?2:4,{seg:lite?12:22});tube(mesh,[s*.355,.832,1.66],[s*.355,.846,1.66],.026,s>0?28:3,{seg:lite?10:18})
  }
  R([0,.858,1.22],[.052,.020,.40],14,.3)
}
export function hyper({lite=false}={}){
  const S=hyperSpec(),{t,tub,c,cap,P,Q,fine}=lamiere(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),track=.835,xr=guide(c),A=[0,0,-1],B=[0,0,1],L=[1,0,0],n3=lite?1:3
  const davanti=p=>p[2]<-1.35,F=senza(lite,{w:.0034,r:.0026,n:lite?1:2}),T=o=>tasca({n:n3,...o})
  // ---- nose: a slit of light on each wing, tall mouths below, a low one between them
  const fessura=tondi([[.500,.566],[.700,.606],[.905,.652],[.925,.686],[.880,.684],[.690,.640],[.498,.596]],.010),occhio=poligono(fessura)
  const lama=poligono(tondi([[.585,.205],[.850,.225],[.905,.330],[.900,.468],[.735,.418],[.640,.330]],.030)),bocca=tondi(doppio([[0,.168],[.500,.168],[.545,.210],[.520,.262],[0,.262]]),.022),bassa=poligono(bocca)
  lin(tub,{sd:p=>occhio(p[0],p[1]),zona:p=>p[2]<-1.2&&p[1]>.45,asse:A,...lite?T({r:.0035,prof:.075,muro:2,m:2,sfondo:.6}):lente({w:.0016,r:.0010,bordo:.0012,prof:.075})})
  lin(tub,{sd:p=>lama(p[0],p[1]),zona:davanti,asse:A,...T({r:.007,prof:.11,muro:14,m:19})})
  lin(tub,{sd:p=>bassa(p[0],p[1]),zona:davanti,asse:A,...T({r:.009,prof:.10,muro:2,m:19})})
  // ---- bonnet: two nostrils let the air of the nose out again, slots over the wheels, a small lid
  const narice=poligono(tondi([[.120,-1.835],[.395,-1.775],[.440,-1.520],[.175,-1.575]],.034)),feritoia=poligono(tondi([[.690,-1.500],[.838,-1.500],[.846,-1.215],[.698,-1.215]],.020))
  lin(tub,{sd:p=>narice(p[0],p[2]),zona:p=>p[1]>.5&&p[2]<-1.3,asse:[0,1,0],...T({r:.008,prof:.075,muro:2,m:19,buio:.55})})
  lin(tub,{sd:p=>feritoia(p[0],p[2]),zona:p=>p[1]>.7&&p[2]<-1.0&&p[0]>.5,asse:[0,1,0],...T({r:.004,prof:.030,muro:2,m:19})})
  const pz=x=>-1.112+.30*(x/.72)**2,cof=poligono(tondi(doppio([[0,-1.440],[.480,-1.405],[.600,-1.220],[.640,-.92],[.640,-.60],[0,-.60]]),.06))
  lin(tub,{sd:p=>cof(p[0],p[2]),zona:p=>p[2]<pz(p[0])&&p[1]>.55,...F})
  lin(tub,{sd:p=>rmax(.012,(pz(p[0])-p[2])*.95,p[0]-.70,p[2]+.80),zona:p=>p[1]>.60&&p[2]<-.6&&p[2]>-1.4,livelli:[{d:.0022,h:0,s:0},{d:.0006,h:-.0012},{d:0,h:-.007},{d:-.004,h:-.007}],bande:[{},{},{m:3,buio:.35},{m:3,buio:.7},{m:3}]})
  // ---- flanks: doors, the mouth before the rear wheel with the carbon of the tub in it, carbon sills
  const porte=poligono(tondi([[-.905,1.4],[-.885,.60],[-.850,.330],[-.790,.258],[.235,.246],[.315,.300],[.360,.50],[.440,.80],[.470,1.4]],.05))
  const presaL=poligono(tondi([[.410,.410],[.560,.352],[.835,.338],[.925,.520],[1.010,.742],[.720,.752],[.520,.640]],.040))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>.68&&p[1]>.22&&p[2]>-1.0&&p[2]<.6,...F})
  lin(tub,{sd:p=>presaL(p[2],p[1]),zona:p=>p[0]>.6&&p[2]>.2&&p[2]<1.2,asse:L,...T({r:.010,prof:.24,muro:14,m:19,buio:.7})})
  lin(tub,{sd:p=>p[1]-.205,zona:p=>p[0]>.4&&abs(p[2])<1.05&&p[1]<.45,asse:L,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.02,h:.006,s:0},{d:-.05,h:.010,s:0}],bande:[{},{m:3,buio:.6},{m:14},{m:14},{m:14}]})
  lin(tub,{sd:p=>p[1]-(.155+.055*smoothstep(.55,.95,p[0])),zona:p=>p[2]<-1.70&&p[1]<.36,asse:A,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.004,h:-.004}],bande:[{},{m:3,buio:.6},{m:14},{m:14}]})
  archi(tub,S,fine,{r:.005,dentro:.055,dove:p=>p[1]<.5||p[0]>.74}) // (the bonnet dips below the top of the arch between the wheels)
  // rear shell: from the glass down to the arch, and across behind the engine
  lin(tub,{sd:p=>(p[2]-1.875),zona:p=>p[1]>.72&&p[0]<.76&&abs(p[2]-1.875)<.1,...F})
  // ---- tail: one thin line of light, all below it is open
  const riga=poligono(tondi(doppio([[0,.768],[.99,.768],[.99,.800],[0,.800]]),.004)),retro=tondi(doppio([[0,.574],[.262,.574],[.322,.478],[.795,.470],[.880,.590],[.888,.742],[0,.742]]),.030),aperto=poligono(retro)
  lin(tub,{sd:p=>rmax(.014,riga(p[0],p[1]),1.985-p[2]),zona:p=>p[2]>1.88,...T({r:.0025,prof:.012,muro:2,m:2,buio:.7,sfondo:.9})})
  lin(tub,{sd:p=>aperto(p[0],p[1]),zona:p=>p[2]>1.8,asse:B,...T({r:.008,prof:.10,muro:2,m:19})})
  lin(tub,{sd:p=>p[1]-(.430-.030*smoothstep(.55,.95,p[0])),zona:p=>p[2]>1.70&&p[1]<.6,asse:B,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.005},{d:-.006,h:-.007}],bande:[{},{m:3,buio:.6},{m:14},{m:14}]})
  // ---- the deck under the engine's window is cut away
  lin(tub,{sd:p=>rmax(.05,p[0]-.445,.71-p[2],p[2]-1.75),zona:p=>p[1]>.7&&p[2]>.6&&p[2]<1.85,...{livelli:[{d:0,h:0,s:0}],bande:[{},{m:-1}]}})
  // ---- canopy: windscreen, side windows, carbon roof and spine, two openings over the engine in frames of glass
  lin(cap,{sd:(p,a)=>rmax(.06,p[0]-(xr(p[2])-.028),p[2]+.135-.14*p[0]**2,.014-a[3]),zona:p=>p[2]<.1,...vetrata({nero:.026,lite})})
  lin(cap,{sd:(p,a)=>rmax(.03,.008-a[0],.012-a[2],.004-a[3],p[2]-.53+.8*a[3]),zona:(p,a)=>p[0]>.3&&p[2]<.8,...taglia(2)})
  lin(cap,{sd:(p,a)=>rmax(.05,.020-a[0],.022-a[2],.012-a[3],p[2]-.50+.8*a[3]),zona:(p,a)=>p[0]>.3&&p[2]<.8,...vetrata({nero:.010,g:.006,h:.0026,lite})})
  lin(cap,{sd:p=>rmax(.05,p[0]-(xr(p[2])-.050),-.075-p[2]+.14*p[0]**2,p[2]-.742),zona:p=>p[2]>-.2&&p[2]<.9&&p[1]>.95,livelli:[{d:0,h:0,s:0},{d:-.0016,h:-.0030},{d:-.0032,h:-.0005},{d:-.005,h:0,s:0}],bande:[{},{m:3,buio:.6},{m:14},{m:14},{m:14}]})
  lin(cap,{sd:p=>rmax(.01,p[0]-.056,.742-p[2],p[2]-1.80),zona:p=>p[2]>.65&&p[0]<.14,...taglia(14)})
  lin(cap,{sd:p=>rmax(.03,.046-p[0],p[0]-(xr(p[2])-.046),.800-p[2],p[2]-1.665),zona:p=>p[2]>.7&&p[2]<1.8,
    livelli:[{d:0,h:0,s:0},{d:-.0020,h:-.0045},{d:-.0045,h:-.0036,s:0},{d:-.036,h:-.0036,s:0},{d:-.0385,h:-.0060},{d:-.0390,h:-.034}],bande:[{},{m:3,buio:.5},{m:2},{m:2},{m:2},{m:3,buio:.4},{m:-1}]})
  tub.raddoppia();lin(tub,{sd:p=>hypot(p[0]+.715,(p[2]-1.02)*.98)-.058,zona:p=>p[0]<-.55&&p[1]>.72&&abs(p[2]-1.02)<.14,asse:[0,1,0],...senza(lite,{w:.0034,r:.0026,n:2})}) // fuel, on the left
  tub.in(mesh,{specchio:false});cap.in(mesh)
  // ---- parts
  vani(mesh,S,lite,{xi:.665})
  // lamps: a line of light along the lower edge, three small projectors above it
  {const giu=[[.512,.5745],[.700,.6135],[.900,.6580]],lin2=[];for(let k=0;k<=18;k++){const u=k/18*2,i=min(1,floor(u)),f=u-i;lin2.push([mix(giu[i][0],giu[i+1][0],f),mix(giu[i][1],giu[i+1][1],f)])}
  due(mesh,P.davanti,lin2.map(([x,y])=>[x,y+.0030]),[[-.012,-.0040],[.003,-.0037],[.0052,-.0014],[.0052,.0014],[.003,.0037],[-.012,.0040]],10,-.0105)
  due(mesh,P.davanti,lin2.slice(9,18).map(([x,y])=>[x,y+.0118]),listello(.003,.0020),13,-.020)}
  for(const s of [-1,1])for(const [x,y] of [[.592,.6032],[.682,.6226],[.772,.6428]]){const h=P.davanti(s*x,y),k=P.davanti(s*(x+.02),y);if(h)proiettore(mesh,[s*x,y,h.p[2]+.040],.0108,{lite,palla:2,n:4.5,sx:1.8,piega:k?(k.p[2]-h.p[2])/.02*s*.7:0})}
  // carbon in the tall mouths, net and blade in the low one, splitter, small wings at the corners
  for(let k=0;k<2;k++)due(mesh,P.davanti,tratto([.66+.02*k,.300+k*.072],[.90,.318+k*.072],6),listello(.030,.0032),14,-.045)
  if(!lite)rete(mesh,bassa,P.davanti,[-.55,.55,.172,.262],.026,{o:-.05,t:.0020});else for(const y of [.195,.215,.236])due(mesh,P.davanti,tratto([0,y],[.51,y],8),listello(.006,.0025),2,-.05)
  labbro(mesh,P.davanti,{x0:.93,y:.132,su:.24,out:.052,th:.012,m:14,lite})
  for(const s of [-1,1])for(const [y,l] of [[.300,.17],[.395,.13]])telo(mesh,lite?6:12,6,(u,v)=>{const z=mix(-1.80,-1.80-l,u),h=P.lato(z,y),x=(h?h.p[0]:.93),q=[[-.02,-.0035],[.6,-.0035],[1,-.001],[1,.001],[.6,.0035],[-.02,.0035],[-.02,-.0035]][round(v*6)],w=.050*smoothstep(0,.35,1-u*.9)*(1-.25*u);return [s*(x+q[0]*w),y+q[1]*1.3+.030*(1-u)*(1-u)+q[0]*.012,z]},14,{verso:p=>[0,p[1]-y-.012,0]})
  // vanes in the nostrils, slats over the wheels
  const file=(sd,x0,x1,zs,pr,m,o)=>{for(const s of [-1,1])for(const z of zs){const a=[];for(let i=0;i<=14;i++){const x=mix(x0,x1,i/14);if(sd(x,z)>.004)continue;const h=P.sopra(s*x,z);if(h)a.push({p:[h.p[0],h.p[1]+o,h.p[2]],n:h.n})}if(a.length>1)sweep(mesh,a,pr,m,{flip:s<0})}}
  file((x,z)=>narice(x,z),.10,.46,[-1.75,-1.68,-1.61],[[-.030,-.030],[0,.020],[.002,.022],[-.001,.024],[-.032,-.028],[-.030,-.030]],14,-.010)
  file((x,z)=>feritoia(x,z),.68,.86,[-1.462,-1.414,-1.366,-1.318,-1.270],[[-.014,-.016],[0,.012],[.0016,.014],[-.0006,.0155],[-.016,-.0145],[-.014,-.016]],14,-.0015)
  // the duct behind the door: a wall of carbon leads in, a blade stands in the stream
  for(const s of [-1,1]){
    telo(mesh,lite?8:16,lite?5:9,(u,v)=>{const z=mix(.435,.93,u);return [s*(mix(.850,.655,pow(smoothstep(0,1,u),.85))-.02*(2*v-1)**2),mix(.345,.755,v),z]},14,{verso:[s,0,.4],buio:.75})
    telo(mesh,lite?8:16,8,(u,v)=>{const q=2*PI*v,y=mix(.335,.760,u),h=P.lato(.735+.10*(y-.55),y),x=(h?h.p[0]:.9)-.062;return [s*(x+.050*cos(q)),y,.735+.10*(y-.55)+.0085*sin(q)*(1+.4*cos(q))]},14,{verso:p=>[(p[0]-s*.86)*.05,0,p[2]-(.735+.10*(p[1]-.55))]})
    // side skirt: a blade beside the sill
    telo(mesh,lite?14:28,6,(u,v)=>{const z=mix(-.90,.90,u),k=smoothstep(0,.10,u)*smoothstep(1,.90,u),q=[[0,-.006],[.055,-.006],[.062,.004],[.062,.030],[.056,.030],[.052,.006],[0,.006]][round(v*6)],h=P.lato(z,.20);return [s*((h?h.p[0]:.9)-.035+q[0]*(.45+.55*k)),.112+q[1]*(.5+.5*k),z]},14,{verso:p=>[0,-1,0]})
    telo(mesh,lite?14:28,3,(u,v)=>{const z=mix(-.90,.90,u),k=smoothstep(0,.10,u)*smoothstep(1,.90,u),q=[[0,.0062],[.0515,.0062],[.0555,.0302],[.0622,.0302]][round(v*3)],h=P.lato(z,.20);return [s*((h?h.p[0]:.9)-.035+q[0]*(.45+.55*k)),.112+q[1]*(.5+.5*k),z]},14,{verso:p=>[-s*.2,1,0]})
  }
  const zf=P.davanti(0,.365),zr=P.dietro(0,.490);targa(mesh,.365,zf.p[2]-.010,-1);targa(mesh,.492,zr.p[2]+.004,1)
  // badge on the nose: a wing in a shield
  {const zb=-2.02,sg=lite?20:36;disco(mesh,P.sopra,0,zb,[[.026,-.002],[.026,.0016],[.0238,.0030],[.0222,.0020]],5,{seg:sg});disco(mesh,P.sopra,0,zb,[[.0222,.0020],[.012,.0024],[0,.0025]],2,{seg:sg});for(const s of [-1,1])sweep(mesh,[[0,-.012],[.008,.001],[.016,.008]].map(([x,y])=>alza(P.sopra(s*x,zb-y),.0028)),[[-.001,-.0022],[.0014,-.001],[.0014,.001],[-.001,.0022]],5,{flip:s<0})}
  // tail: light, brake blocks, net, two pipes in the middle, name
  due(mesh,P.dietro,tratto([0,.7842],[.965,.7842],lite?26:48),[[-.006,-.0062],[.0030,-.0056],[.0055,-.002],[.0055,.002],[.0030,.0056],[-.006,.0062]],9,-.008)
  for(let k=0;k<(lite?6:12);k++){const w=lite?.060:.030,x=.52+k*w;due(mesh,P.dietro,tratto([x,.7735],[x+w*.78,.7735],2),listello(.0060,.0026,.0008),8,-.0085)}
  if(!lite)rete(mesh,(x,y)=>max(aperto(x,y),.0-(hypot(x,(y-.655)*1.25)-.150)),P.dietro,[-.90,.90,.475,.745],.038,{o:-.062,t:.0024,dir:1});else for(const y of [.505,.54,.575,.61,.645,.68,.715])due(mesh,P.dietro,tratto([y<.56?.33:.16,y],[.80,y],8),listello(.006,.0026),2,-.06)
  {const z0=P.dietro(0,.655).p[2],sg=lite?24:44;telo(mesh,sg,4,(u,v)=>{const q=2*PI*u,k=round(v*4),e=pow(pow(abs(cos(q)),3.2)+pow(abs(sin(q)),3.2),-1/3.2),r=[1,1,.985,.95,.93][k],d=[-.09,.006,.012,.012,-.03][k];return [.158*r*cos(q)*e,.655+.076*r*sin(q)*e,z0+d]},m=>14,{chiusa:true,verso:p=>[p[0]*4,(p[1]-.655)*8,.6]})
  telo(mesh,sg,1,(u,v)=>{const q=2*PI*u,e=pow(pow(abs(cos(q)),3.2)+pow(abs(sin(q)),3.2),-1/3.2);return [.150*cos(q)*e*(1-v),.655+.070*sin(q)*e*(1-v),z0-.030]},3,{chiusa:true,verso:[0,0,1],buio:.5})
  for(const s of [-1,1])scarico(mesh,s*.071,.655,z0-.05,z0+.030,.056,{lite})}
  due(mesh,P.dietro,tratto([.690,.4490],[.800,.4475],5),listello(.0022,.0075,.001),29,0)
  due(mesh,P.dietro,tratto([.530,.4515],[.660,.4495],5),listello(.0022,.0065,.001),10,0)
  // side lamps the law asks for
  for(const [z,y,m] of [[-1.86,.545,13],[1.93,.640,7]])for(const s of [-1,1]){const a=[];for(let k=0;k<=6;k++){const h=P.lato(z+.075*(k/6-.5)*2*.6,y);if(h)a.push({p:[s*(h.p[0]),h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]})}if(a.length>2)sweep(mesh,a,[[-.003,-.0065],[.0014,-.0058],[.0020,0],[.0014,.0058],[-.003,.0065]],m)}
  // diffuser: the floor climbs from the rear axle on, fins and end plates hang in it
  for(const s of [-1,1])for(const [x,z0,z1,giu] of [[.145,1.78,2.372,.140],[.365,1.76,2.362,.140],[.585,1.76,2.335,.140],[.780,1.80,2.270,.128]]){
    const n=lite?8:14,at=(u,v)=>{const z=mix(z0,z1,u),y1=S.sotto(z)+.03,y0=mix(giu,giu+.045,pow(u,2.2));return [z,mix(y0,y1,v)]}
    for(const k of [-1,1])telo(mesh,n,2,(u,v)=>{const [z,y]=at(u,v);return [s*x+k*.0032,y,z]},14,{verso:[k,0,0],buio:.9})
    telo(mesh,n,1,(u,v)=>{const [z,y]=at(u,0);return [s*x+.0032*(2*v-1),y,z]},14,{verso:[0,-1,0]});telo(mesh,1,2,(u,v)=>{const [z,y]=at(1,v);return [s*x+.0032*(2*u-1),y,z]},14,{verso:[0,0,1]})
  }
  // rain lamp between the fins
  rbox(mesh,[0,.350,2.300],[.030,.022,.02],2,{e:.4,seg:[10,6]});rbox(mesh,[0,.350,2.318],[.022,.014,.006],8,{e:.4,seg:[8,5]})
  motore(mesh,lite)
  telo(mesh,lite?10:20,3,(u,v)=>{const x=mix(-1,1,u)*(xr(.76)-.030),y1=(Q.sopra(x,.775)?.p[1]??1.0)-.004;return [x,mix(.80,y1,v),.752]},(u,v)=>abs(u-.5)<.42&&v>.30?1:2,{verso:[0,0,1]})
  for(const s of [-1,1])telo(mesh,lite?8:14,1,(u,v)=>{const z=mix(.75,1.72,u),x=xr(z)-.041;return [s*x,mix(.80,(Q.sopra(x,z)?.p[1]??.95)-.030,v),z]},3,{verso:[-s,0,0],buio:.5})
  // scoop on the roof and the fin behind it
  presa(mesh,(x,z)=>Q.sopra(x,z)?.p[1]??1.12,{x0:.150,z0:.115,z1:.755,h:.072,m:14,lite})
  {const su=z=>Q.sopra(0,z)?.p[1]??.9,n=lite?16:30,H=z=>.060*smoothstep(.34,.62,z)*(1-.55*smoothstep(.8,1.80,z));
  telo(mesh,n,8,(u,v)=>{const z=mix(.36,1.86,u),y0=su(min(z,1.80))-.006,h=H(z)+.006,q=[[-.0060,0],[-.0050,.5],[-.0035,.92],[-.0018,1],[0,1.004],[.0018,1],[.0035,.92],[.0050,.5],[.0060,0]][round(v*8)];return [q[0],y0+h*q[1],z+.05*q[1]*u]},14,{verso:p=>[p[0]*400,.2,0]})}
  // wing on two swords, raised a hand's breadth
  {const zA=2.045,ch=.255,n=lite?20:40,y=x=>.985+.016*smoothstep(.45,.80,abs(x)),prof=[[0,.004],[.03,.0145],[.12,.0230],[.30,.0265],[.55,.0205],[.80,.0110],[1,.0022],[1,-.0006],[.80,.0030],[.55,.0058],[.30,.0052],[.12,.0010],[.03,-.0010],[0,.004]]
  telo(mesh,n,13,(u,v)=>{const x=mix(-.82,.82,u),q=prof[round(v*13)],k=1-.10*(abs(x)/.82)**4;return [x,y(x)+q[1]*k-.028*q[0]*-1*.9,zA+ch*(1-k)*.6+ch*q[0]*k]},14,{verso:p=>[0,p[1]-(y(p[0])+.010+(p[2]-zA)/ch*.025),0]})
  for(const s of [-1,1])rbox(mesh,[s*.823,1.008,zA+.135],[.0045,.050,.150],14,{e:.22,seg:[16,8]})
  sweep(mesh,tratto([-.13,0],[.13,0],8).map(([x])=>({p:[x,y(x)+.0265,zA+ch+.0005],n:[0,0,1]})),[[-.002,-.0032],[.0016,-.0026],[.0016,.0026],[-.002,.0032]],8)
  for(const s of [-1,1]){const x=s*.36;telo(mesh,10,lite?4:8,(u,v)=>{const q=2*PI*u,w=mix(.052,.040,v),yy=mix((P.sopra(x,zA+.10)?.p[1]??.88)-.01,y(x)+.010,v);return [x+.0048*cos(q),yy,zA+.115-.02*v+w*sin(q)]},14,{chiusa:true,verso:p=>[(p[0]-x)*60,0,(p[2]-zA-.105)]})
  tube(mesh,[x-s*.045,(P.sopra(x,zA+.08)?.p[1]??.88)-.02,zA+.07],[x-s*.045,y(x)+.010,zA+.115],.0085,5,{seg:lite?8:14})}}
  const mir=specchio(mesh,(z,y)=>P.lato(z,y),{z:-.74,y:.90,w:.098,h:.044,d:.078,out:.045,lite,piede:-1,sotto:14})
  for(const s of [-1,1])telo(mesh,lite?10:16,lite?5:9,(u,v)=>{const q=2*PI*u,k=pow(v,.85);return [s*mix(.800,.955,k),mix(.768,.892,k)+.0065*sin(q)-.022*sin(PI*v),mix(-.80,-.715,v)+mix(.040,.024,v)*cos(q)]},14,{chiusa:true,verso:p=>[0,p[1]-.83-(abs(p[0])-.88)*.8,(p[2]+.755)*.3]})
  tergi(mesh,Q.sopra,[.07,-1.012],[-.50,-.860])
  sensori(mesh,P.davanti,-1,[[.34,.325],[.52,.40]],lite);sensori(mesh,P.dietro,1,[[.34,.470]],lite)
  scritta(mesh,'GOSHAWK',.030,(x,y)=>alza(P.dietro(x,.826+y),.0004),5,{passo:.9,peso:.075})
  const wm=ruotaHyper(S,lite)
  finito(mesh,wm,S,track,lite)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:forme(mesh,S,mir,{roof:1.133,lip:.885,hatch:1.80,cowl:-1.02,yCowl:.775,start:-.15,end:.80}),rim:[.262,.145,5],calipers:true}
}
// A lamp with its clear cover: a fine gap all round, the black print along the edge of the cover flush with the paint (it carries on the paint's
// highlight, so the eye believes the pane), then the depth of the housing.
const lente=({w=.0022,r=.0014,bordo=.008,prof=.07,n=2}={})=>{
  const g=w/2+r,a=fuga({w,r,prof:.006,n,scalino:-.0002}),A=a.livelli.map(l=>({...l,d:l.d-g})),b=2*g+bordo,k=n+1
  const livelli=[...A,{d:-b,h:-.0002,s:0},{d:-b-.0007,h:-.0005},{d:-b-.0012,h:-.0016},{d:-b-.0016,h:-prof}]
  return {livelli,bande:[...a.bande.slice(0,k+2),...Array(n+1).fill({m:2}),{m:2},{m:2},{m:2},{m:2,buio:.6},{m:2,buio:.6}]}
}
// A closed outline drawn in by d.
const rientra=(pts,d)=>{const n=pts.length;let area=0;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1]}const k=area>0?1:-1,N=pts.map((a,i)=>{const b=pts[(i+1)%n],l=hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l*k,(b[0]-a[0])/l*k]});return pts.map((p,i)=>{const a=N[(i+n-1)%n],b=N[i],q=1+a[0]*b[0]+a[1]*b[1];return [p[0]+d*(a[0]+b[0])/q,p[1]+d*(a[1]+b[1])/q]})}
// ================================================================ Linnet S
const molle4=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*t*(t*(6*t-15)+10)} // (a step without a kink at its ends)
function lineaSpec(){
  const naso=-2.12,coda=1.98,R=.335,axles=[-1.28,1.17],Ra=.370,ya=.342
  const W=liscia([[naso,.80],[-1.75,.885],[-1.28,.912],[-.8,.892],[-.2,.880],[.5,.892],[1.17,.928],[1.6,.905],[coda,.82]])
  const S={naso,coda,axles,R,Ra,ya,punta:{len:.58,n:2.5},fondo:{len:.46,n:2.9},passo:.030,fitto:.016,salda:1}
  S.sotto=liscia([[naso,.200],[-1.95,.165],[-1.7,.150],[1.45,.150],[1.7,.185],[coda,.270]])
  S.cinta=liscia([[naso,.605],[-1.9,.700],[-1.6,.785],[-1.28,.838],[-.8,.846],[-.3,.856],[.3,.872],[.8,.900],[1.17,.918],[1.6,.905],[coda,.872]])
  S.alto=liscia([[naso,.640],[-1.9,.745],[-1.6,.815],[-1.28,.868],[-.8,.918],[-.42,.938],[0,.940],[.6,.948],[1.17,.955],[1.6,.942],[coda,.915]])
  S.cresta=2.1;S.spalla={w:z=>mix(.12,.078,molle4(-1.2,-.4,z))+.035*molle4(.45,1.2,z),h:z=>mix(.10,.072,molle4(-1.2,-.4,z))+.03*molle4(.45,1.2,z)}
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*.60,(y-ya-.12)*.93);b+=(k?.032:.024)*(1-molle4(.08,.56,d))}return b}
  const riga=z=>.700+.050*molle4(-1.2,1.5,z)
  S.X=(z,y)=>{
    const yb=S.sotto(z),yc=riga(z),yS=S.cinta(z)-.09;let x=W(z)
    if(y<yc)x-=.050*pow((yc-y)/(yc-yb),2.3);else x-=.020*pow((y-yc)/max(.05,yS-yc),2)
    // one line from the front wheel to the tail, a hollow below it
    const k=molle4(-1.08,-.56,z)*molle4(1.85,1.15,z),q=1-min(1,abs(y-yc)/.09);x+=.007*q*q*k
    x-=.020*k*molle4(1.1,.3,z)*pow(sin(PI*min(1,max(0,(y-.26)/(yc-.26)))),1.5)
    return x+gonfio(z,y)}
  // (one even crown in front, only the wings rise a little; behind, the haunches)
  S.gobba=(x,z)=>.0085*exp(-(((x-.72)/.16)**2))*molle4(-1.98,-1.28,z)*molle4(-.40,-1.05,z)+.013*exp(-(((x-.76)/.15)**2))*molle4(.55,1.18,z)*molle4(1.96,1.38,z)
  S.nor=.13;S.opaco=26;S.cupi=4;S.celle=(x,y,z,m)=>m?.24:z<-1.6?.050:.075
  S.linee=[{y:riga}];S.righe={sotto:3,orlo:3,lati:20,spalla:9,tetto:30}
  S.F={zona:.76,p:3,f:breve([[.14,.12],[.22,.045],[.31,.010],[.40,0],[.49,.008],[.56,.034],[.63,.10],[.71,.21],[.85,.40]])}
  S.B={zona:.60,p:3,f:breve([[.18,.17],[.30,.075],[.42,.030],[.55,.012],[.70,.004],[.82,0],[.875,-.004],[.915,.002],[.96,.03]])}
  return S
}
// Linnet S: seven pairs of thin spokes, bright.
function ruotaLinea(S,lite){
  const w=new Mesh(),rim=.236,hw=.1125,n=7,xf=hw*.72,nq=PI/n
  const X=(r,q)=>{const k=smoothstep(.05,rim-.02,r);return mix(xf-.026,xf+.002,pow(k,.8))-.003*smoothstep(.10,.18,r)*(1-smoothstep(0,.10,abs(q)*r/.12))-.007*smoothstep(.052,.034,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:74,profondo:.0066,taglio:.11,spalla:.88,inclina:.3});marchio(w,S.R,rim,hw,'CONDOR SPORT  225/45R18',lite)
  // big window between the pairs, slim one inside each
  const a=.078,b=rim-.024,P2=(r,q)=>[r*cos(q),r*sin(q)],largo=poligono(tondi([P2(a+.012,-.17),P2(b,-.265),P2(b,.265),P2(a+.012,.17)],.010)),fesso=poligono(tondi([P2(a+.02,nq-.050),P2(b,nq-.092),P2(b,nq+.092),P2(a+.02,nq+.050)],.004)),L=lite?2:4
  const foro={livelli:tasca({r:.0032,prof:.020,n:lite?1:3}).livelli.slice(0,L).concat([{d:-.0010,h:-.022}]),bande:[...Array(L).fill({}),{m:4,buio:.55},{m:-1}]}
  razze(w,{n,r0:.030,r1:rim-.0125,X,m:4,lite,nr:13,nq:16,tagli:[{sd:p=>largo(p[1],p[2]),...foro},{sd:p=>max(fesso(p[1],abs(p[2])),-9),...foro}]})
  mozzo(w,{rim,hw,xf,disco:.80,lite});dadi(w,5,.0560,xf-.020,{lite,h:.014,m:15,sfasa:.5})
  tornio(w,[[xf-.034,.0300],[xf-.018,.0292],[xf-.0155,.0265],[xf-.0150,.019],[xf-.0158,0]],k=>k<2?4:2,lite?24:40)
  return w
}
// A cushion: a block with soft edges, tilted.
const cuscino=(mesh,c,h,m,rot,e,lite)=>rbox(mesh,c,h,m,{e,seg:lite?[14,8]:[22,12],rot})
// What an open car shows: tub, doors, dash, wheel, console, seats. y of the belt .87
function salotto(mesh,lite,{xg=-.36,bocca,orlo,pelle}={}){
  const n=(a,b)=>lite?b:a
  // floor, bulkhead, front wall
  telo(mesh,4,6,(u,v)=>[mix(-.70,.70,u),.232,mix(-.75,.66,v)],3,{verso:[0,1,0],buio:.7});telo(mesh,n(24,12),4,(u,v)=>{const x=mix(-.668,.668,u);return [x,mix(.23,pelle(x,.654)-.013,v),.654-.05*(1-v)]},3,{verso:[0,0,-1],buio:.8})
  // footwell: walls, front, ceiling under the dash
  for(const s of [-1,1])telo(mesh,4,3,(u,v)=>[s*(.668-.02*v),mix(.23,.72,v),mix(-.76,-.10,u)],3,{verso:[-s,0,0],buio:.6})
  telo(mesh,6,2,(u,v)=>[mix(-.668,.668,u),mix(.23,.62,v),-.755+.06*(1-v)],3,{verso:[0,0,1],buio:.5});telo(mesh,6,2,(u,v)=>[mix(-.668,.668,u),.604,mix(-.76,-.40,v)],3,{verso:[0,-1,0],buio:.4})
  // doors: panel with an armrest, pocket
  for(const s of [-1,1]){
    const prof=[[.676,.884],[.664,.882],[.655,.872],[.650,.850],[.650,.800],[.648,.740],[.622,.716],[.596,.706],[.592,.690],[.604,.672],[.640,.655],[.652,.60],[.650,.48],[.632,.44],[.626,.38],[.640,.33],[.660,.30],[.668,.24]]
    telo(mesh,n(30,14),prof.length-1,(u,v)=>{const z=mix(-.36,.654,u),zb=min(z,.560),j=round(v*(prof.length-1)),x=min(prof[j][0],j<4?bocca(zb)-.024:9),y=j<4?min(prof[j][1],orlo(zb)-.030-.004*j):prof[j][1],k=smoothstep(-.42,-.25,z)*smoothstep(.60,.45,z),bracc=j>4&&j<11?mix(.650,x,k):x;return [s*bracc,y,z]},(u,v)=>{const j=floor(v*(prof.length-1));return j<3?3:j<5?20:j<10?3:j<12?20:3},{verso:[-s,.15,0]})
    // pull handle and loudspeaker
    tube(mesh,[s*.632,.775,-.22],[s*.632,.775,-.06],.0075,5,{seg:n(14,8)});for(const z of [-.22,-.06])tube(mesh,[s*.632,.775,z],[s*.652,.775,z],.0075,5,{seg:n(12,6)})
    const g=[[.066,.004],[.066,.010],[.060,.012],[.056,.009],[0,.009]];telo(mesh,n(32,16),4,(u,v)=>{const q=2*PI*u,[r,d]=g[round(v*4)];return [s*(.650-d),.545+r*cos(q),-.30+r*sin(q)]},(u,v)=>floor(v*4)<2?5:2,{chiusa:true,verso:[-s,0,0]})
  }
  // dash: a cushion from door to door, higher before the driver, a band of leather, a dark fascia
  const cr=[[-.46,.905],[-.38,.920],[-.27,.924],[-.185,.912],[-.140,.892],[-.124,.868],[-.130,.842],[-.150,.828],[-.158,.790],[-.156,.752],[-.170,.722],[-.215,.690],[-.300,.640],[-.42,.60]]
  // hood over the dials: how far each row of the profile moves back and up there; under its lip a dark face stands upright
  const pod=x=>exp(-(((x-xg)/.182)**6)),dz=[0,0,0,.015,.042,.038,.008,.020,.004,0,0,0,0,0],dy=[0,0,.026,.046,.058,.070,.092,.004,0,0,0,0,0,0]
  telo(mesh,n(60,26),cr.length-1,(u,v)=>{const j=round(v*(cr.length-1)),[z,y]=cr[j],giro=.075*pow(abs(2*u-1),3),x=mix(-1,1,u)*(j<5?min(.665,max(.30,bocca(z+giro*(j>2?1:0))-.030)):.665);const k=pod(x);return [x,y+k*dy[j]-.012*pow(abs(x)/.665,4),z+k*dz[j]+giro*(j>2&&j<11?1:0)]},(u,v)=>{const j=floor(v*(cr.length-1)),pd=pod(mix(-1,1,u)*.665)>.4;return j<6?3:j<7?(pd?2:5):j<9?20:3},{verso:p=>[0,p[1]-.74,p[2]+.36]})
  // dial under its hood, round vents, screen
  const quadro=(x,y,z,r,rows,m,dir=1)=>calice(mesh,[x,y,z],rows.map(([a,d])=>[a*r,d]),m,{dir,seg:n(32,16)})
  for(const [x,r] of [[xg-.096,.038],[xg+.096,.038],[xg,.044]]){quadro(x,.881,-.121,r,[[1.12,-.006],[1.12,.006],[1.06,.009],[1,.004]],5);quadro(x,.881,-.121,r,[[1,.004],[.96,-.0015],[0,-.0015]],2);if(!lite)quadranti(mesh,[x,.881,-.1205],r)}
  for(const x of [-.585,-.085,.085,.585]){const z=-.118+.075*pow(abs(x)/.665,3),y=abs(x)>.5?.824:.836,r=abs(x)>.5?.035:.038;quadro(x,y,z,r,[[1.10,-.012],[1.12,.002],[1.04,.006],[.95,.001],[.90,-.014]],5);quadro(x,y,z,r,[[.90,-.014],[0,-.014]],19);if(!lite)for(const k of [-1,0,1])rbox(mesh,[x,y+k*.016,z-.006],[.031-.006*abs(k),.0022,.006],2,{e:.4,seg:[8,4]})}
  cuscino(mesh,[0,.948,-.180],[.118,.050,.0055],3,[-.24,0,0],.12,lite);cuscino(mesh,[0,.949,-.1755],[.111,.043,.0022],2,[-.24,0,0],.10,lite)
  // console, lever, knobs
  telo(mesh,n(26,12),8,(u,v)=>{const z=mix(-.30,.60,u),q=[[-.125,.24],[-.112,.44],[-.100,.485],[-.085,.497],[0,.499],[.085,.497],[.100,.485],[.112,.44],[.125,.24]][round(v*8)],h=.10*smoothstep(-.02,-.26,z)+.055*smoothstep(.16,.26,z);return [q[0],q[1]+(q[1]>.4?h:0),z]},(u,v)=>{const j=floor(v*8);return u>.52&&j>1&&j<6?20:j>2&&j<5&&u<.5?14:3},{verso:p=>[p[0]*3,p[1]-.3,0]})
  tube(mesh,[0,.50,.06],[0,.600,.045],[.011,.008],5,{seg:n(14,8)});cuscino(mesh,[0,.618,.043],[.022,.026,.022],2,null,.9,lite);telo(mesh,n(24,12),3,(u,v)=>{const q=2*PI*u,k=round(v*3);return [[.046,.040,.026,.012][k]*cos(q),[.500,.512,.530,.546][k],.058+[.058,.05,.03,.012][k]*sin(q)]},3,{chiusa:true,verso:[0,1,0]})
  for(const z of [-.115,-.055])for(const x of [-.03,.03])quadroSu(mesh,x,.512+.02,z,lite)
  // wheel: leather rim, three spokes, boss
  volante(mesh,[xg,.800,.055],lite)
  // seats
  for(const s of [-1,1])sedile(mesh,s*.36,lite)
  // carpets, pedals
  for(const s of [-1,1])cuscino(mesh,[s*.37,.240,-.25],[.20,.010,.24],18,null,.2,lite)
}
// Marks round a dial, and its needle.
function quadranti(mesh,[cx,cy,cz],r){
  for(let k=0;k<13;k++){const q=-.70+k*(PI+1.4)/12,a=r*.78,b=r*(k%3?.88:.92),w=k%3?.0007:.0011,c=cos(q),d=sin(q),P=(t,e)=>[cx+t*c-e*d,cy+t*d+e*c,cz+.0004];const i=mesh.count;for(const p of [P(a,-w),P(b,-w),P(b,w),P(a,w)])mesh.vert(p,[0,0,1],27);mesh.idx.push(i,i+1,i+2,i,i+2,i+3)}
  const q=PI*.93,c=cos(q),d=sin(q),i=mesh.count;for(const [t,e] of [[-.012,-.0010],[r*.74,-.0005],[r*.74,.0005],[-.012,.0010]])mesh.vert([cx+t*c-e*d,cy+t*d+e*c,cz+.0022],[0,0,1],16);mesh.idx.push(i,i+1,i+2,i,i+2,i+3)
}
const quadroSu=(mesh,x,y,z,lite)=>telo(mesh,lite?10:18,3,(u,v)=>{const q=2*PI*u,k=round(v*3);return [x+[.018,.017,.015,0][k]*cos(q),y+[-.02,.010,.013,.013][k],z+[.018,.017,.015,0][k]*sin(q)]},5,{chiusa:true,verso:p=>[(p[0]-x)*9,1,(p[2]-z)*9]})
function volante(mesh,[cx,cy,cz],lite){
  const t=.40,ct=cos(t),st=sin(t),R=.178,nu=lite?28:56,nv=lite?6:12
  // in the plane of the wheel: a along x, b up; d along the axis towards the driver
  const at=(a,b,d)=>[cx+a,cy+b*ct+d*st,cz-b*st+d*ct]
  telo(mesh,nu,nv,(u,v)=>{const q=2*PI*u,w=2*PI*v,r=.0152*(1+.10*max(0,cos(2*q))**6);return at((R+r*cos(w))*cos(q),(R+r*cos(w))*sin(q)*(q>PI*1.25&&q<PI*1.75?.94:1),r*sin(w))},(u,v)=>3,{chiusa:true,verso:p=>{const dx=p[0]-cx,q=atan2((p[1]-cy)/ct,dx),c=at(R*cos(q),R*sin(q),0);return [p[0]-c[0],p[1]-c[1],p[2]-c[2]].map(v=>v*50)}})
  for(const [q,w] of [[.12,.020],[PI-.12,.020],[-PI/2,.026]])telo(mesh,8,4,(u,v)=>{const r=mix(.040,R-.008,u),k=[-1,-.8,0,.8,1][round(v*4)],W=w*(1.25-.45*u);const a=r*cos(q)-k*W*sin(q),b=r*sin(q)+k*W*cos(q);return at(a,b,-.020*(1-u)*(1-u)+(abs(k)>.9?-.006:.002)-.010)},4,{verso:[0,st,ct]})
  const g=[[.062,-.050],[.064,-.020],[.060,-.006],[.050,.002],[.024,.005],[0,.005]];telo(mesh,lite?16:32,5,(u,v)=>{const q=2*PI*u,[r,d]=g[round(v*5)];return at(r*1.12*cos(q),r*.92*sin(q),d)},3,{chiusa:true,verso:p=>[(p[0]-cx)*2,st+(p[1]-cy)*2,ct]})
  telo(mesh,lite?10:20,2,(u,v)=>{const q=2*PI*u,k=round(v*2);return at([.017,.016,0][k]*cos(q),[.017,.016,0][k]*sin(q),[.004,.0072,.0075][k])},5,{chiusa:true,verso:[0,st,ct]})
  tube(mesh,at(0,0,-.03),at(0,0,-.24),.030,3,{seg:lite?8:16})
  for(const s of [-1,1])tube(mesh,at(s*.045,.012,-.055),at(s*.155,.030,-.060),.0062,2,{seg:lite?6:10})
}
function sedile(mesh,x,lite){
  const C=(c,h,m,rot,e=.42)=>cuscino(mesh,[x+c[0],c[1],c[2]],h,m,rot,e,lite),r=.33,T=(a,b,c)=>[a,.40+b*cos(r)-c*sin(r),.440+b*sin(r)+c*cos(r)]
  // shell, base with its bolsters, squab with ribs, back with bolsters and ribs, head restraint
  C([0,.345,.24],[.225,.060,.235],3,[.10,0,0],.3);C([0,.405,.215],[.155,.050,.235],20,[.12,0,0]);for(const s of [-1,1])C([s*.190,.425,.225],[.042,.058,.230],3,[.12,0,s*.18])
  C(T(0,.27,.028),[.215,.300,.045],3,[r,0,0],.3);C(T(0,.25,-.030),[.150,.255,.048],20,[r,0,0]);for(const s of [-1,1])C(T(s*.183,.24,-.045),[.045,.245,.058],3,[r,s*.22,0])
  for(const s of [-1,1])C(T(s*.135,.455,-.018),[.075,.075,.050],3,[r,s*.10,0]);C(T(0,.590,-.022),[.118,.078,.052],20,[r,0,0],.5);C(T(0,.590,.010),[.124,.084,.036],3,[r,0,0],.4)
  if(!lite){for(let k=0;k<5;k++)C(T(0,.10+.075*k,-.072),[.135,.006,.008],3,[r,0,0],.6);for(let k=0;k<5;k++)C([0,.452+.002*k,.08+.065*k],[.135,.007,.006],3,[.12,0,0],.6)}
}
// A sleeve or a trouser leg: a tube along a smooth curve through P, radii R, with creases in the crook.
function manica(mesh,P,R,m,{nu=16,nv=26,pieghe=.06,fase=0}={}){
  const n=P.length-1,at=t=>{const k=min(n-1,floor(t*n)),f=t*n-k,p=[P[max(0,k-1)],P[k],P[k+1],P[min(n,k+2)]];return [0,1,2].map(i=>.5*(2*p[1][i]+(p[2][i]-p[0][i])*f+(2*p[0][i]-5*p[1][i]+4*p[2][i]-p[3][i])*f*f+(3*p[1][i]-p[0][i]-3*p[2][i]+p[3][i])*f*f*f))}
  const r=t=>{const k=min(n-1,floor(t*n)),f=t*n-k;return mix(R[k],R[k+1],f*f*(3-2*f))},asse=Array.from({length:33},(_,k)=>at(k/32))
  telo(mesh,nu,nv,(u,v)=>{const w=2*PI*u,c=at(v),T=norm(sub(at(min(1,v+.01)),at(max(0,v-.01)))),B=norm(cross(T,[1,0,0])),A=cross(B,T)
    const g=r(v)*(1+pieghe*(.35+exp(-(((v-.5)/.17)**2)))*sin(v*44+1.5*cos(w+fase)+fase)*(.6+.4*cos(w-1)));return [0,1,2].map(i=>c[i]+(A[i]*cos(w)+B[i]*sin(w))*g)},m,{chiusa:true,verso:p=>{let d=9,q=asse[0];for(const c of asse){const e=hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2]);if(e<d){d=e;q=c}}return sub(p,q)}})
}
// The driver: dark helmet with a white line, tan jacket, gloves on the rim, belt. No face: the visor is shut.
function guidatore(mesh,x,lite){
  const n=(a,b)=>lite?b:a,H=[x,1.052,.300]
  // Helmet. a turns about the axis from ear to ear (0 in front, a quarter turn on top), b goes out to the ears: so the visor narrows
  // towards its pivots and the line over the top keeps its width.
  const A=lite?[-1.05,-.62,-.36,-.31,0,.40,.45,.9,1.35,1.8,2.3,2.8,3.3,3.8,4.4]:[-1.05,-.90,-.75,-.60,-.47,-.365,-.355,-.318,-.310,-.16,0,.16,.30,.400,.408,.440,.450,.60,.78,.98,1.18,1.38,1.58,1.78,1.98,2.18,2.38,2.58,2.78,2.98,3.18,3.38,3.58,3.78,4.0,4.3,4.7]
  const B=(lite?[0,.15,.5,.9,1.22,1.57]:[0,.075,.150,.158,.30,.45,.60,.75,.90,1.04,1.16,1.22,1.24,1.36,1.47,1.5707]),bb=[...B.slice(1).map(v=>-v).reverse(),...B],aa=[...A,A[0]+2*PI]
  const na=aa.length-1,nb=bb.length-1,ga=u=>aa[round(u*na)],gb=v=>bb[round(v*nb)]
  telo(mesh,na,nb,(u,v)=>{const a=ga(u),b=gb(v),c=cos(b),g=a>PI*1.5?a-2*PI:a,visiera=g>-.33&&g<.425&&abs(b)<1.23
    let y=.132*sin(a)*c,z=-.146*cos(a)*c;const giu=smoothstep(-.30,-.42,g)*smoothstep(-1.25,-.85,g)*smoothstep(1.25,.6,abs(b));z-=.017*giu;y+=.006*giu
    const dietro=smoothstep(1.9,2.35,g)*smoothstep(3.0,2.5,g)*smoothstep(1.1,.5,abs(b));z+=.007*dietro
    const k=visiera?1:(g>-.360&&g<.445&&abs(b)<1.23?.982:1.006);return [H[0]+.122*sin(b)*k,H[1]+max(-.116,y*k),H[2]+z*k]},
    (u,v)=>{const i=min(na-1,floor(u*na+1e-6)),j=min(nb-1,floor(v*nb+1e-6)),a=(aa[i]+aa[i+1])/2,b=abs(bb[j]+bb[j+1])/2,g=a>PI*1.5?a-2*PI:a;return g>-.316&&g<.404&&b<1.23?2:g>-.362&&g<.446&&b<1.235?3:b>1.235&&b<1.45&&g>-1&&g<1.2?3:a>4.15||g<-1.0?3:b<.152&&a>.446&&a<4.1?27:14},{verso:p=>sub(p,H)})
  tube(mesh,[x,.90,.350],[x,1.000,.312],[.060,.064],3,{seg:n(20,8)})
  // jacket: trunk with folds, stand-up collar
  const G=[[.158,.116,.45,.335],[.170,.124,.55,.345],[.186,.128,.66,.357],[.203,.125,.76,.367],[.208,.112,.835,.374],[.182,.092,.888,.374],[.118,.078,.922,.367],[.072,.070,.945,.354],[.069,.071,.985,.338],[.060,.061,.988,.337]],ng=G.length-1
  const strato=v=>{const k=min(ng-1,floor(v*ng)),f=v*ng-k;return G[k].map((c,i)=>mix(c,G[k+1][i],k>6?f:f*f*(3-2*f)*.5+f*.5))}
  const petto=(q,v)=>{const [rx,rz,y,z]=strato(v),e=pow(pow(abs(cos(q)),2.5)+pow(abs(sin(q)),2.5),-1/2.5),d=lite?0:.0038*sin(y*118+2.6*sin(2*q+.7))*smoothstep(.74,.58,y)+.0030*sin(y*64+3*q)*smoothstep(.60,.72,y)*smoothstep(.90,.82,y);return [x+(rx+d)*cos(q)*e,y,z+(rz+d)*sin(q)*e]}
  telo(mesh,n(36,16),n(26,9),(u,v)=>petto(2*PI*u,v),20,{chiusa:true,verso:p=>[p[0]-x,.05,p[2]-.355]})
  // zip and belt lie on it
  const su=(q,v,o)=>{const p=petto(q,v),a=petto(q+.03,v),b=petto(q,min(1,v+.01)),m=norm(cross(sub(a,p),sub(b,p))),k=m[2]*sin(q)+m[0]*cos(q)>0?1:-1;return {p:add(p,m,o*k),n:m.map(c=>c*k)}}
  if(!lite)sweep(mesh,Array.from({length:22},(_,k)=>su(-PI/2,mix(.10,.93,k/21),.0008)),[[-.002,-.0035],[.0012,-.0030],[.0012,.0030],[-.002,.0035]],4)
  sweep(mesh,Array.from({length:n(22,8)},(_,k,t=k/(n(22,8)-1))=>su(mix(-PI/2-.62,-PI/2+.95,t),mix(.605,.075,t),.0045)),[[-.004,-.023],[.0004,-.0225],[.0008,0],[.0004,.0225],[-.004,.023]],3)
  for(const s of [-1,1]){
    const gomito=s<0?[x-.212,.745,.222]:[x+.226,.700,.222],polso=[x+s*.186,.806,.100]
    manica(mesh,[[x+s*.140,.866,.376],[x+s*.198,.822,.345],gomito,[x+s*.206,mix(gomito[1],polso[1],.42),.158],polso],[.055,.061,.050,.043,.035],20,{nu:n(18,8),nv:n(34,10),pieghe:n(.055,0),fase:s})
    // glove: cuff, palm, four fingers and the thumb round the rim
    const t=.40,R=.178,q0=s>0?.16:PI-.16,W=(a,b,d)=>[x+a,.80+b*cos(t)+d*sin(t),.055-b*sin(t)+d*cos(t)],mano=W((R+.010)*cos(q0),R*sin(q0)-.004,.026)
    manica(mesh,[polso,[mix(polso[0],mano[0],.5),mix(polso[1],mano[1],.5)+.002,mix(polso[2],mano[2],.5)],mano],[.038,.034,.026],3,{nu:n(16,8),nv:n(10,4),pieghe:n(.03,0)});cuscino(mesh,mano,[.021,.041,.022],3,[-t,0,s*.10],.8,lite)
    if(!lite)for(let k=0;k<5;k++){const q=q0+(k<4?(k-1.5)*.118:-.02)*s,pollice=k===4,e=[cos(q),sin(q)],P=[];for(let i=0;i<=7;i++){const w=pollice?mix(.2,-1.5,i/7):mix(.35,-3.4,i/7),r=.0232+(pollice?.001:0),o=r*(pollice?-cos(w):cos(w)),d=-r*sin(w)*-1;const h=pollice?.030*(i/7)*s:0;P.push(W((R+o)*e[0]-h*e[1],(R+o)*e[1]+h*e[0],d*1))}
      for(let i=0;i<7;i++)tube(mesh,P[i],P[i+1],i<6?.0092:[.0092,.0070],3,{seg:7,caps:i===6})}
    // trousers, shoes
    manica(mesh,[[x+s*.085,.470,.330],[x+s*.105,.530,.120],[x+s*.125,.592,-.050],[x+s*.115,.455,-.200],[x+s*.105,.330,-.330]],[.082,.080,.066,.055,.045],18,{nu:n(16,8),nv:n(24,8),pieghe:n(.045,0),fase:s*2});cuscino(mesh,[x+s*.105,.285,-.380],[.043,.036,.110],3,[-.25,0,0],.5,true)
  }
}
export function roadster({lite=false}={}){
  const S=lineaSpec(),{t,tub,P,fine}=lamiere({...S,tetto:TETTO},lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),track=.785,A=[0,0,-1],B=[0,0,1],L=[1,0,0],n3=lite?1:3
  const davanti=p=>p[2]<-1.35,dietro=p=>p[2]>1.3,F=senza(lite,{w:.0038,r:.0028,n:lite?1:2}),T=o=>tasca({n:n3,...o}),parti={},pezzo=(nome,f)=>{const a=mesh.count;f();if(!lite&&mesh.count>a)parti[nome]=[a,mesh.count]},lati=[[1,'R'],[-1,'L']]
  // ---- nose: a wide mouth, drops of light on the wings, two ducts, black chin
  const bocca=tondi(doppio([[0,.268],[.470,.268],[.545,.330],[.520,.430],[.420,.472],[0,.480]]),.045),gola=poligono(bocca),occhi=tondi([[.560,.560],[.780,.545],[.850,.600],[.845,.690],[.760,.705],[.620,.650]],.040),occhio=poligono(occhi),lato=poligono(tondi([[.625,.262],[.800,.262],[.835,.330],[.815,.425],[.700,.385]],.024))
  lin(tub,{sd:p=>gola(p[0],p[1]),zona:davanti,asse:A,...T({r:.012,prof:.085,muro:2,m:19})})
  lin(tub,{sd:p=>occhio(p[0],p[1]),zona:p=>p[2]<-1.2&&p[1]>.45,asse:A,...lite?T({r:.004,prof:.070,muro:57,m:57,sfondo:.6}):lente5({w:.0022,r:.0014,bordo:.0050,prof:.066,fondo:57})})
  lin(tub,{sd:p=>lato(p[0],p[1]),zona:davanti,asse:A,...T({r:.007,prof:.065,muro:2,m:19})})
  lin(tub,{sd:p=>p[1]-(.232+.05*smoothstep(.55,.9,p[0])),zona:p=>p[2]<-1.62&&p[1]<.40,asse:A,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.004,h:-.004}],bande:[{},{m:3,buio:.6},{m:2},{m:2}]})
  // ---- tail: two loops of light, plate recess, black underside with four pipes
  // (each lamp in two housings, the gap of the lid runs between them)
  const fanA=tondi([[.430,.700],[.6305,.6943],[.6305,.8062],[.455,.800]],.010),fanB=tondi([[.6495,.6937],[.780,.690],[.835,.725],[.835,.790],[.780,.812],[.6495,.8068]],.014),dA=poligono(fanA),dB=poligono(fanB),incavo=poligono(tondi(doppio([[0,.450],[.282,.450],[.315,.493],[.315,.590],[0,.598]]),.026))
  lin(tub,{sd:p=>min(dA(p[0],p[1]),dB(p[0],p[1])),zona:p=>dietro(p)&&p[1]>.62&&p[1]<.88&&p[0]>.36,...T({r:.0024,prof:.028,muro:57,m:57,buio:.75,sfondo:.9})})
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:dietro,asse:B,...T({r:.012,prof:.028,muro:0,m:0,sfondo:.8,buio:.8})})
  lin(tub,{sd:p=>p[1]-(.372-.03*smoothstep(.45,.9,p[0])),zona:p=>p[2]>1.45&&p[1]<.56,asse:B,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.005},{d:-.006,h:-.007}],bande:[{},{m:3,buio:.6},{m:2},{m:2}]})
  const galleria=poligono(tondi(doppio([[0,.19],[.352,.19],[.366,.272],[.338,.338],[0,.344]]),.018));lin(tub,{sd:p=>galleria(p[0],p[1]),zona:p=>p[2]>1.50&&p[1]<.42,asse:B,...T({r:.006,prof:.070,muro:3,m:3,buio:.75,sfondo:.45})})
  lin(tub,{sd:p=>p[1]-.222,zona:p=>p[0]>.4&&abs(p[2])<.95&&p[1]<.45,asse:L,livelli:[{d:0,h:0,s:0},{d:-.0015,h:-.003},{d:-.02,h:.004,s:0},{d:-.05,h:.006,s:0}],bande:[{},{m:3,buio:.6},{m:2},{m:2},{m:2}]})
  // gill behind the front wheel
  const branchia=poligono(tondi([[-.845,.500],[-.770,.480],[-.665,.655],[-.790,.672]],.016))
  lin(tub,{sd:p=>branchia(p[2],p[1]),zona:p=>p[0]>.6&&p[2]<-.5&&p[2]>-1.0,asse:L,...T({r:.004,prof:.030,muro:2,m:19})})
  archi(tub,S,fine,{r:.005,dentro:.055})
  // ---- doors, bonnet, boot lid
  const porte=poligono(tondi([[-.600,1.4],[-.590,.62],[-.560,.36],[-.500,.268],[.350,.262],[.440,.34],[.500,.55],[.535,.80],[.545,1.4]],.06))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>(p[2]<-.3?.6935:.60)&&p[1]>.24&&abs(p[2])<.8,...F})
  const pz=x=>-.492+.135*(x/.68)**2,cof=poligono(tondi(tondi(doppio([[0,-1.915],[.20,-1.908],[.38,-1.878],[.53,-1.795],[.625,-1.62],[.668,-1.35],[.688,-.95],[.684,-.62],[.640,-.33],[.630,-.2],[0,-.2]]),.16),.06))
  lin(tub,{sd:p=>cof(p[0],p[2]),zona:p=>p[2]<pz(p[0])&&p[1]>.58,...F})
  const baule=poligono(tondi(doppio([[0,1.080],[.560,1.080],[.640,1.16],[.640,2.3],[0,2.3]]),.07))
  lin(tub,{sd:p=>rmax(.05,baule(p[0],p[2]),.640-p[1]),zona:p=>p[2]>.95&&p[1]>.62,...F})
  const mani=poligono(tondi([[.255,.800],[.255,.768],[.445,.778],[.445,.810]],.014));lin(tub,{sd:p=>mani(p[2],p[1]),zona:p=>p[0]>.6&&abs(p[2]-.35)<.2,...T({r:.003,prof:.016,muro:0,m:0,sfondo:.6})})
  // ---- the opening: a padded edge all round, then nothing
  const pozzo=poligono(tondi(doppio([[0,-.420],[.420,-.392],[.640,-.300],[.690,-.10],[.694,.30],[.672,.545],[.600,.640],[0,.655]]),.09))
  lin(tub,{sd:p=>pozzo(p[0],p[2]),zona:p=>p[1]>.78&&p[2]>-.6&&p[2]<.85,
    livelli:[{d:0,h:0,s:0},{d:-.002,h:-.004},{d:-.0045,h:.002},{d:-.012,h:.0065,s:0},{d:-.022,h:.004},{d:-.029,h:-.010},{d:-.0295,h:-.040}],bande:[{},{m:3,buio:.5},{m:3},{m:3},{m:3},{m:3},{m:3,buio:.6},{m:-1}]})
  // cowl: black from the bonnet back to the padding
  lin(tub,{sd:p=>rmax(.012,(pz(p[0])-p[2])*.95,p[0]-.645,p[2]+.345),zona:p=>p[1]>.80&&p[2]<-.25&&p[2]>-.7,livelli:[{d:.0022,h:0,s:0},{d:.0006,h:-.0012},{d:0,h:-.007},{d:-.004,h:-.007}],bande:[{},{},{m:3,buio:.35},{m:2,buio:.8},{m:2}]})
  tub.raddoppia();lin(tub,{sd:p=>hypot(p[2]-1.18,(p[1]-.800)*1.02)-.055,zona:p=>p[0]>.6&&abs(p[2]-1.18)<.14&&p[1]>.66,...senza(lite,{w:.0034,r:.0026,n:2})})
  // the bowls of the lamps leave the sheet and go into the pieces that can come off
  const inF=p=>p[2]<-1.35&&p[1]>.50&&p[1]<.76&&abs(p[0])>.52,inB=p=>p[2]>1.3&&p[1]>.66&&p[1]<.84&&abs(p[0])>.640,mia=(m,p)=>(m===57||m===2)&&inF(p)||m===57&&inB(p),guscioF=!lite&&estrai(tub,(m,p)=>p[0]>0&&(m===57||m===2)&&inF(p)),guscioB=!lite&&estrai(tub,(m,p)=>p[0]>0&&m===57&&inB(p));if(!lite)estrai(tub,(m,p)=>p[0]<0&&mia(m,p))
  tub.in(mesh,{specchio:false})
  // ---- parts
  vani(mesh,S,lite,{xi:.52})
  // windscreen: a sheet that is not there; border, frame, mirror and wipers stand on it
  const vetro=(u,v)=>{const b=[.665*u*(1-.05*u*u),.925-.040*abs(u)**2.4,-.425+.125*abs(u)**2.2],a=[.535*u*(1-.02*u*u),1.212-.028*abs(u)**2.6,.010+.060*abs(u)**2.2];return [mix(b[0],a[0],v),mix(b[1],a[1],v),mix(b[2],a[2],v)-.030*sin(PI*v)*(1-.4*u*u)]}
  const nv=(u,v)=>{const e=.004,a=sub(vetro(min(1,u+e),v),vetro(max(-1,u-e),v)),b=sub(vetro(u,min(1,v+e)),vetro(u,max(0,v-e)));const n=norm(cross(a,b));return n[2]>0?n.map(c=>-c):n},su=(u,v,o=0)=>add(vetro(u,v),nv(u,v),o)
  const N=lite?26:52,M=lite?12:22
  // black print along the edge of the glass
  telo(mesh,N,2,(u,v)=>su(2*u-1,.012+.075*v,.001),2,{verso:[0,.4,-1]});telo(mesh,N,1,(u,v)=>su(2*u-1,.955+.035*v,.001),2,{verso:[0,.4,-1]})
  for(const s of [-1,1])telo(mesh,M,1,(u,v)=>su(s*(1-.045*v),u,.001),2,{verso:[0,.4,-1]})
  // frame: posts and bar in one sweep
  {const path=[];for(let k=0;k<=M;k++)path.push([-1,k/M]);for(let k=1;k<N;k++)path.push([-1+2*k/N,1]);for(let k=M;k>=0;k--)path.push([1,k/M])
  const c=path.map(([u,v])=>({p:su(u,v,0),n:nv(u,v)}));for(let r=0;r<3;r++)for(let k=1;k<c.length-1;k++)if(abs(k-M)<4||abs(k-M-N)<4)c[k]={p:c[k].p.map((v,i)=>(c[k-1].p[i]+2*v+c[k+1].p[i])/4),n:norm(c[k].n.map((v,i)=>c[k-1].n[i]+2*v+c[k+1].n[i]))}
  const sez=[];for(let i=0;i<=(lite?8:16);i++){const q=2*PI*i/(lite?8:16),e=pow(pow(abs(cos(q)),2.8)+pow(abs(sin(q)),2.8),-1/2.8);sez.push([-.006+.0125*cos(q)*e,.0215*sin(q)*e])}
  sweep(mesh,c,sez,0);sweep(mesh,c.map(({p,n})=>({p:add(p,n,-.0165),n})),[[-.004,-.020],[-.007,-.010],[-.007,.010],[-.004,.020],[.004,.020],[.004,-.020],[-.004,-.020]],3)
  // what tells of the pane: its bright edge in the frame, the two stickers in the driver's corner
  sweep(mesh,c,[[-.0010,.0222],[.0010,.0227],[.0018,.0240],[.0010,.0253],[-.0010,.0258]],5)
  if(!lite)for(const [u0,u1,v0,v1,m] of [[-.845,-.745,.115,.235,17],[-.836,-.754,.195,.226,17],[-.838,-.790,.128,.182,3],[-.725,-.650,.115,.215,17],[-.716,-.659,.126,.150,3],[-.716,-.659,.176,.204,17]])for(const s of [-1,1])telo(mesh,4,3,(u,v)=>su(mix(u0,u1,u),mix(v0,v1,v),s*(m===17?.0006:.0010)),s<0&&m!==17?17:m,{verso:p=>{const n=nv((u0+u1)/2,(v0+v1)/2);return n.map(q=>q*s)}})}
  rbox(mesh,[0,1.128,-.012],[.108,.030,.014],3,{e:.35,seg:lite?[12,8]:[24,12],rot:[.10,0,0]});rbox(mesh,[0,1.1265,.0030],[.100,.024,.0014],5,{e:.25,seg:[14,6],rot:[.10,0,0]});tube(mesh,[0,1.150,-.018],[0,1.200,-.025],.008,3,{seg:8})
  {const pr=(a,b)=>{const u=a/.665,v=min(1,max(0,b));return {p:su(u,v,0),n:nv(u,v)}};for(const [x0,x1,v1,nome] of [[.06,-.52,.12,'wiperL'],[.52,-.02,.10,'wiperR']])pezzo(nome,()=>{const path=[];for(let k=0;k<=12;k++){const h=pr(mix(x0,x1,k/12),mix(-.02,v1,k/12));path.push(alza(h,mix(.016,.009,k/12)))}
  sweep(mesh,path.slice(0,8),[[0,-.007],[.006,-.006],[.0075,0],[.006,.006],[0,.007],[-.002,0],[0,-.007]],51);sweep(mesh,path.slice(2),[[-.007,-.0012],[-.002,-.005],[.003,-.004],[.0045,0],[.003,.004],[-.002,.005],[-.007,.0012]],3);rbox(mesh,add(path[0].p,[0,-.004,0]),[.014,.016,.014],51,{e:.8,seg:[10,6]})})}
  {const mezza=z=>{let a=0,b=.8;for(let k=0;k<18;k++){const m=(a+b)/2;pozzo(m,z)<0?a=m:b=m}return a};salotto(mesh,lite,{bocca:mezza,orlo:z=>P.sopra(max(.1,mezza(z)),z)?.p[1]??.90,pelle:(x,z)=>P.sopra(x,z)?.p[1]??.90})}
  // hoops behind the seats, a fine net between them, the folded top
  const dq=z=>P.sopra(0,z)?.p[1]??.95
  for(const s of [-1,1]){const a=[],x0=s*.36;for(let k=0;k<=(lite?16:32);k++){const q=PI*k/(lite?16:32),e=pow(pow(abs(cos(q)),3)+pow(abs(sin(q)),3),-1/3);a.push({p:[x0-.170*cos(q)*e,.900+.214*sin(q)*e,.640-.026*sin(q)*e],n:[0,0,1]})}sweep(mesh,a,tondino(.0185,lite?8:14),5)
    // (open: from the chase camera one sees the helmet through and over it)
    tube(mesh,[x0-.166,.975,.631],[x0+.166,.975,.631],.0075,5,{seg:n3>1?12:6})
    rbox(mesh,[x0-.170,.905,.640],[.030,.012,.032],2,{e:.4,seg:[12,6]});rbox(mesh,[x0+.170,.905,.640],[.030,.012,.032],2,{e:.4,seg:[12,6]})}
  {const nu=lite?22:48,nw=lite?18:40,zA=.690,zB=1.035;telo(mesh,nu,nw,(u,v)=>{const x=mix(-1,1,u),fx=pow(max(0,1-pow(abs(x),7)),.5),z=mix(zA,zB,v),e=pow(max(0,1-pow(abs(2*v-1),3.2)),.55),onde=(.016*abs(sin(v*PI*2.5+.30*sin(x*2.6)+.2))-.010+.0035*sin(x*13+v*7)*sin(v*PI*2.5))*e;return [x*.615,(P.sopra(x*.615,z)?.p[1]??dq(z))-.006+fx*e*(.066+onde),z]},18,{verso:[0,1,0]})
  // the front bow lies on top, with its seal
  sweep(mesh,Array.from({length:nu+1},(_,k)=>{const x=mix(-.575,.575,k/nu);return {p:[x,dq(.72)+.050-.010*(x/.575)**2,.705+.020*(x/.575)**2],n:[0,1,0]}}),[[-.012,-.020],[.006,-.020],[.010,-.012],[.010,.012],[.006,.020],[-.012,.020]],2)}
  // lamps: ring of light, two projectors
  const luci=fitto(tondi(rientra(tondi([[.560,.560],[.780,.545],[.850,.600],[.845,.690],[.760,.705],[.620,.650]],.040,2),.0175),.004,2),lite?.03:.010);for(const [l,nome] of lati){pezzo('lampF'+nome,()=>{if(!lite)mezzo(guscioF,mesh,l)
    uno(mesh,P.davanti,[...luci,luci[0]],filo(.0046,.0040),10,-.0100,l);occhio9(mesh,P.davanti,.668,.6120,.0235,l,{lite});occhio9(mesh,P.davanti,.754,.6230,.0275,l,{lite});uno(mesh,P.davanti,tratto([.8065,.5980],[.8080,.6560],5),filo(.0036,.0050),13,-.0170,l)
    if(!lite)for(const [x,a,b] of [[.6050,.5900,.6260],[.6130,.5880,.6300],[.7060,.5760,.5900],[.7060,.6460,.6640],[.7140,.5750,.5850],[.7140,.6520,.6700]])uno(mesh,P.davanti,tratto([x,a],[x+.002,b],3),[[-.012,-.0011],[0,-.0010],[.0007,0],[0,.0010],[-.012,.0011]],57,-.0200,l)});if(!lite)nicchia(mesh,P.davanti,occhi,l,{h1:-.072})}
  pezzo('grille',()=>{for(let k=0;k<4;k++){const y=.305+k*.040;due(mesh,P.davanti,tratto([0,y],[.51-(k===0?.03:0),y],lite?10:20),[[-.030,-.0050],[-.004,-.0060],[.002,-.003],[.0030,0],[.002,.003],[-.004,.0060],[-.030,.0050]],k===3?5:2,-.020)}})
  for(let k=0;k<3;k++)due(mesh,P.davanti,tratto([.66+.015*k,.298+k*.038],[.815,.298+k*.038],4),listello(.012,.0026),2,-.026)
  pezzo('lip',()=>labbro(mesh,P.davanti,{x0:.82,y:.192,su:.26,out:.024,lite,m:51}))
  {const zf=P.davanti(0,.372),zr=P.dietro(0,.524);pezzo('plateF',()=>targa(mesh,.372,zf.p[2]-.016,-1));pezzo('plateR',()=>targa(mesh,.524,zr.p[2]-.014,1))} // (rear plate below y .58: only there damage-core.js keeps it as one board in a crash)
  // side: blades in the gill, handle, lamps the law asks for, mirror
  for(const s of [-1,1])for(const k of [0,1]){const a=[];for(let i=0;i<=8;i++){const y=mix(.50,.660,i/8),z=-.805+.040*k+.55*(y-.50)*.75;if(branchia(z,y)>.002)continue;const h=P.lato(z,y);if(h)a.push({p:[s*(h.p[0]-.007),h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]})}if(a.length>2)sweep(mesh,a,[[-.012,-.010],[.002,.006],[.003,.008],[-.001,.009],[-.014,-.008],[-.012,-.010]],k?5:2)}
  for(const s of [-1,1]){const a=[];for(let i=0;i<=10;i++){const z=mix(.262,.438,i/10),y=.784+.055*(z-.262),h=P.lato(z,y);if(h)a.push({p:[s*(h.p[0]+.004+.010*sin(PI*i/10)),h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]})}sweep(mesh,a,[[-.006,-.008],[.002,-.0075],[.006,-.003],[.006,.003],[.002,.0075],[-.006,.008],[-.006,-.008]],0)}
  for(const [z,y,m] of [[-1.72,.545,13],[1.66,.655,7]])for(const s of [-1,1]){const a=[];for(let k=0;k<=6;k++){const h=P.lato(z+.09*(k/6-.5),y);if(h)a.push({p:[s*h.p[0],h.p[1],h.p[2]],n:[s*h.n[0],h.n[1],h.n[2]]})}if(a.length>2)sweep(mesh,a,[[-.003,-.0075],[.0014,-.0066],[.0022,0],[.0014,.0066],[-.003,.0075]],m)}
  // tail lamps: a loop that glows, blocks inside it, amber, reversing lamps, name, pipes, fins
  {const an=(pts,g)=>uno(mesh,P.dietro,(q=>[...q,q[0]])(fitto(pts,lite?.04:.012)),filo(.0046,.0044),9,-.0100,g),A9=tondi([[.4470,.7130],[.6195,.7080],[.6195,.7925],[.4680,.7870]],.012,4),B9=tondi([[.6605,.7070],[.7760,.7035],[.8210,.7320],[.8210,.7835],[.7745,.7985],[.6605,.7935]],.014,4),ym=()=>.7500
    for(const [l,nome] of lati){an(A9,l);flauti(mesh,P.dietro,.4800,.5200,ym,.0230,10,l,{n:14,lite});flauti(mesh,P.dietro,.5280,.6050,ym,.0250,8,l,{n:26,lite})
      pezzo('lampR'+nome,()=>{if(!lite)mezzo(guscioB,mesh,l);an(B9,l);flauti(mesh,P.dietro,.6755,.7480,ym,.0250,8,l,{n:26,lite});flauti(mesh,P.dietro,.7560,.8060,ym,.0220,13,l,{n:18,lite})});if(!lite)nicchia(mesh,P.dietro,fanB,l,{ins:-.0010,h0:-.0030,h1:-.036})}}
  due(mesh,P.dietro,tratto([.660,.402],[.765,.406],4),listello(.0022,.0075,.001),7,0)
  scritta(mesh,'LINNET',.040,(x,y)=>alza(P.dietro(x,.700+y),.0004),50,{passo:.80,peso:.105,t:.0036})
  for(const [s,nome] of lati)pezzo('tip'+nome,()=>{for(const d of [-.044,.044])scarico(mesh,s*.475+d,.274,1.60,1.950,.037,{lite,m:61})})
  for(const x of [.085,.250])for(const s of [-1,1]){const h=P.dietro(s*x,.350);if(h)for(const k of [-1,1])telo(mesh,lite?3:7,2,(u,v)=>{const z=h.p[2]-.006-.21*(1-u),y=mix(.206+.030*pow(u,2.2),.346,v);return [s*x+k*.0034*(1-.35*u),y,z]},51,{verso:[k,0,0]});if(h){telo(mesh,1,2,(u,v)=>[s*x+.00221*(2*u-1),mix(.236,.346,v),h.p[2]-.006],51,{verso:[0,0,1]});telo(mesh,lite?3:7,1,(u,v)=>{const z=h.p[2]-.006-.21*(1-u);return [s*x+.0034*(1-.35*u)*(2*v-1),.206+.030*pow(u,2.2),z]},51,{verso:[0,-1,0]})}}
  // the lip of the tunnel, and lamps for the plate under the edge of its recess
  if(!lite){due(mesh,P.dietro,tratto([0,.3525],[.336,.3465],14),[[-.004,-.0040],[.0030,-.0036],[.0048,0],[.0030,.0036],[-.004,.0040]],51,0);for(const s of [-1,1]){const h=P.dietro(s*.115,.606);if(h){rbox(mesh,[s*.115,.594,h.p[2]-.012],[.022,.0065,.010],2,{e:.5,seg:[12,6]});rbox(mesh,[s*.115,.5872,h.p[2]-.012],[.017,.0016,.0065],55,{e:.4,seg:[10,5]})}}}
  // third brake lamp in the lip of the lid
  {const a=[];for(let k=0;k<=12;k++){const h=P.dietro(mix(-.16,.16,k/12),.868);if(h)a.push(alza(h,.0002))}sweep(mesh,a,[[-.002,-.0048],[.0014,-.0040],[.0014,.0040],[-.002,.0048]],8)}
  {const zb=-1.998,sg=lite?20:36;disco(mesh,P.sopra,0,zb,[[.029,-.002],[.029,.0018],[.0265,.0034],[.0245,.0022]],5,{seg:sg});disco(mesh,P.sopra,0,zb,[[.0245,.0022],[.012,.0026],[0,.0027]],2,{seg:sg});for(const s of [-1,1])sweep(mesh,[[0,-.012],[.009,.002],[.018,.006]].map(([x,y])=>alza(P.sopra(s*x,zb-y),.003)),[[-.001,-.0022],[.0014,-.001],[.0014,.001],[-.001,.0022]],5,{flip:s<0})}
  sensori(mesh,P.davanti,-1,[[.60,.505]],lite);sensori(mesh,P.dietro,1,[[.36,.440],[.66,.470]],lite)
  const mir=specchietto(mesh,(z,y)=>P.lato(z,y),{c:[.930,.960,-.292],w:.094,h:.056,d:.086,base:[[-.455,.812],[-.322,.804],[-.308,.836]],lite});if(!lite)for(const [k,nome] of [[0,'L'],[1,'R']])parti['mirror'+nome]=[mir[k].from,mir[k].to]
  if(!lite)pezzo('under',()=>telo(mesh,26,20,(u,v)=>{const x=mix(-.46,.46,u),z=mix(-1.80,-.92,v),b=pow(max(0,cos(PI*(((u*5)%1)-.5))),5)*smoothstep(.06,.16,v)*smoothstep(.95,.86,v);return [x,S.sotto(z)-.0085+.0038*b+.016*pow(1-v,7),z]},50,{verso:[0,-1,0]}))
  // The driver comes last, as a run of vertices of his own: the game can leave him out (shapes.parts.driver in the full packet, shapes.pilota in the light one)
  guidatore(mesh,-.36,lite)
  const wm=ruotaLinea(S,lite)
  finito(mesh,wm,S,track,lite);ritrova(mesh,parti)
  // (the thinning numbers the vertices anew in the order of the triangles: his first one is the first of the helmet)
  let primo=0;const casco=i=>hypot(mesh.pos[i*3]+.36,mesh.pos[i*3+1]-1.052,mesh.pos[i*3+2]-.300)<.170;while(!casco(mesh.idx[primo]))primo+=3
  const giro_=[mesh.idx[primo],mesh.count];if(mesh.idx.some((v,k)=>k<primo?v>=giro_[0]:v<giro_[0]))throw Error('driver: run of vertices not closed')
  vita(mesh,S,track,{sporco:.13,eta:.04,alto:.26})
  const cop=p=>{const g=Math.sign(p[0]||1);for(const [a,b] of [[0,0],[0,.008],[0,.02],[0,-.008],[-.01,.01],[-.03,.01],[-.06,.02]]){const h=(p[2]<0?P.davanti:P.dietro)(g*max(.004,abs(p[0])+a),p[1]+b);if(h&&h.n.every(Number.isFinite))return h.n}return null};rifinisci(mesh,{coperchio:cop});rifinisci(wm)
  return {body:mesh,wheel:wm,header:[track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...forme(mesh,S,mir,{roof:1.215,lip:.95,hatch:1.1,cowl:-.42,yCowl:.925,start:0,end:.10}),aperta:1,...lite?{pilota:giro_}:{parts:{...parti,driver:giro_}}}, rim:[.236,.1125,5],calipers:true}
}
// (lamiere() asks for a canopy; the open car has none, this one is never cut or drawn)
const TETTO={n:[6,4,10,6],yE:()=>1.18,colmo:()=>1.21,base:{zf:-.42,bf:.12,r:.05,w:()=>.66,zr:.62,br:.04,rr:.05},tetto:{zf:.0,bf:.05,r:.05,w:()=>.53,zr:.40,br:.04,rr:.05},curva:[[.01,.01],[.01,.01],[.01,.01]],orlo:[.03,.03,.03],radice:()=>.004,righe:{vetro:5,orlo:4,tetto:5}}
export {lente,rientra,cuscino}
