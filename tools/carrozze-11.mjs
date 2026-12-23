// The plow truck, second build (version 9): the same truck as in carrozze-1.mjs, drawn again
// from photographs of town trucks in February. What makes one real is not the shape of the cab but
// what hangs on it and what the winter did to it: a blade worn down to bright steel in its lower
// half, a dump body whose sheets bulge between welded ribs, grey boards in their pockets, straps on
// the tanks, hoses with their fittings, chains, rubber, salt. Units metres, y up, -z ahead, x right.
import {curve} from './coach.mjs'
import {Mesh,grana,lerp,passo,piu,meno,un,giro,rett,tondo,stretto,via,linee,piano,lastra,cordone,mezzo,gira,blocco,tornio,asta,tubo,specchia,spezza} from './pressa.mjs'
import {quota,angolare,passaruota,targa,gomma,cerchioCamion,molla,frecce,bordo,proiettore} from './carrozze-1.mjs'
import {sfoltisci} from './lamiera.mjs'
import * as K from './minuti.mjs'
const {abs,sin,cos,min,max,PI,exp}=Math
const DX=[1,0,0],SU=[0,1,0],DIETRO=[0,0,1],AVANTI=[0,0,-1],GIU=[0,-1,0]
const meta=(a,b,t=.5)=>piu(a,meno(b,a),t)
// A damper: slim lower tube, wider cover, an eye at each end.
const ammo=(m,a,b,r=.030)=>{asta(m,a,meta(a,b,.6),r,43,{seg:14});asta(m,meta(a,b,.42),b,r*1.28,43,{seg:14});for(const p of [a,b])asta(m,piu(p,DX,-.026),piu(p,DX,.026),r*.85,40,{seg:12})}
// Box with a lid that overlaps, for tools and batteries.
const cassa=(m,[x,y,z],[w,h,l],mat,{lato=1,cop=mat,r=.012}={})=>{blocco(m,[x,y-.012,z],[w,h-.012,l],r,mat);blocco(m,[x,y+h-.022,z],[w+.007,.024,l+.007],r*.8,cop)}

// ---------------------------------------------------------------- frame, axles, what hangs below
function carro(m,{R,ZA,ZP,TA,mirror,full,pezzo}){
  mirror(()=>{
    blocco(m,[.43,.90,.20],[.035,.125,3.32],.009,43)
    if(full)for(const z of [-1.58,.02,.78,1.36,3.34])for(const y of [.835,.965])for(const d of [-.045,.045])K.bullone(m,[.465,y,z+d],DX,.021,{mat:43,rond:false})
    K.balestra(m,{x:.505,z:ZA,y:.592,L:.72,h:.092,n:4,w:.038,t:.0125,asse:.482,ra:.045,telaioY:.86})
    K.balestra(m,{x:.545,z:ZP,y:.712,L:.76,h:.112,n:full?7:4,w:.042,t:.0135,asse:.515,ra:.072,telaioY:.96,corta:.105})
    ammo(m,[.62,.47,ZA-.16],[.50,.93,ZA-.24]);ammo(m,[.70,.50,ZP-.16],[.50,.93,ZP-.34])
    // king pin, drum plate, brake chamber of the front wheel
    blocco(m,[.80,.515,ZA],[.055,.085,.05],.016,34,{n:2});asta(m,[.80,.40,ZA],[.80,.64,ZA],.032,34,{seg:14});tornio(m,[.835,R,ZA],DX,[{p:[[.06,-.02],[.19,-.012],[.215,.004],[.215,.05]],m:34}],{seg:32})
    K.cilindroFreno(m,[.66,.60,ZA+.13],[-.12,.35,1],{r:.068});K.tubazione(m,[[.64,.76,ZA+.29],[.60,.86,ZA+.32],[.50,.92,ZA+.30],[.46,.93,ZA+.24]],.009,{R:.05,seg:6})
    K.cilindroFreno(m,[.40,.64,ZP+.14],[0,.22,1],{r:.084});K.tubazione(m,[[.44,.76,ZP+.28],[.47,.90,ZP+.34],[.40,.98,ZP+.24]],.009,{R:.05,seg:6})
    blocco(m,[.74,.515,ZP],[.035,.12,.12],.02,34)
  })
  // front axle: a forging, I in section, lower in the middle
  tubo(m,[[-.92,.515,ZA],[-.70,.503,ZA],[-.56,.480,ZA],[.56,.480,ZA],[.70,.503,ZA],[.92,.515,ZA]],0,34,{su:SU,R:.12,prof:giro([[-.046,-.045],[.046,-.045],[.046,-.028],[.016,-.018],[.016,.018],[.046,.028],[.046,.045],[-.046,.045],[-.046,.028],[-.016,.018],[-.016,-.018],[-.046,-.028]],{r:.004,max:1})})
  asta(m,[-.78,.43,ZA+.17],[.78,.43,ZA+.17],.019,43);for(const s of [-1,1])asta(m,[s*.70,.43,ZA+.17],[s*.62,.43,ZA+.17],.027,34,{seg:14});tubo(m,[[-.52,.80,ZA-.62],[-.60,.62,ZA-.40],[-.66,.53,ZA-.14]],.018,43,{seg:10})
  // rear axle: housing with its bolted cover, propeller shaft with joints
  tubo(m,[[-.84,.515,ZP],[.84,.515,ZP]],0,34,{su:SU,prof:K.sez(-.066,-.074,.066,.074,.026)})
  tornio(m,[0,.515,ZP],DIETRO,[{p:[[.07,-.30],[.085,-.285],[.092,-.22],[.15,-.17],[.20,-.075],[.225,-.03]],m:34},{p:[[.225,-.03],[.232,-.026],[.232,.020],[.225,.026]],m:34},{p:[[.225,.026],[.195,.028],[.185,.040],[.168,.105],[.12,.150],[.05,.165],[0,.166]],m:34}],{seg:44});for(let k=0;k<14;k++){const q=2*PI*k/14;K.bullone(m,[.209*cos(q),.515+.209*sin(q),ZP+.027],DIETRO,.021,{mat:34,rond:false})}
  K.bullone(m,[.06,.44,ZP+.160],DIETRO,.026,{mat:36,h:.016});for(const [a,b,r] of [[[0,.555,ZP-.36],[0,.70,.30],.052],[[0,.71,.12],[0,.80,-1.02],.052]]){asta(m,a,b,r,43,{seg:20});for(const p of [a,b]){blocco(m,p,[.030,.064,.030],.010,34);blocco(m,p,[.064,.030,.030],.010,34);tornio(m,piu(p,DIETRO,-.012),DIETRO,[{p:[[.03,-.03],[.072,-.026],[.072,-.004],[.03,0]],m:34}],{seg:20})}}
  blocco(m,[0,.74,.21],[.13,.045,.028],.012,34)
  for(const z of [-2.95,-1.2,.2,1.3,2.8,3.45])blocco(m,[0,.9,z],[.41,.09,.03],.008,43,{n:1,facce:'yzZ'})
  // engine, pan, gearbox; what is above them is dark
  blocco(m,[0,.80,-2.2],[.30,.20,.55],.05,19);blocco(m,[0,.655,-2.42],[.18,.085,.33],.045,43);K.bullone(m,[.10,.575,-2.2],GIU,.026);tornio(m,[0,.80,-1.70],DIETRO,[{p:[[.22,0],[.235,.02],[.235,.05],[.20,.07],[.165,.16],[.150,.42],[.115,.56],[.10,.66],[0,.665]],m:4}],{seg:28})
  lastra(m,(x,z)=>[x,1.03,z],rett(-1.0,-1.62,1.0,-.42,.03),{fuori:GIU,r:0,giu:0,m:19,maglia:.4});tubo(m,[[.16,.60,-2.0],[.24,.52,-1.6],[.42,.55,-1.2],[.58,.70,-.95]],.045,42,{seg:14,R:.16})
  // ---- right: diesel tank in its straps, two tread steps on it, oil tank of the hydraulics with the valve box
  K.serbatoio(m,[.93,.70],-1.42,-.51,.275,{fasce:[-1.24,-.70],tappo:-.62,lato:1,seg:full?60:30})
  for(const [y,x] of [[.80,1.165],[.52,1.150]]){blocco(m,[x,y,-.97],[.072,.012,.235],.004,33);if(full)K.mandorle(m,piano([x,y+.0121,-.97],DX,DIETRO),-.062,.062,-.225,.225);for(const z of [-1.24,-.70])blocco(m,[x-.045,y-.035,z],[.028,.030,.020],.004,47,{n:1})}
  K.targhetta(m,[.93+.2756*sin(1.15),.70+.2756*cos(1.15),-1.06],[sin(1.15),cos(1.15),0],.16,.055,{righe:2,titolo:null,seme:8,f:32,fondo:62,bordo:false})
  cassa(m,[.90,.72,.02],[.21,.21,.25],43,{r:.022});tornio(m,[.80,.93,-.08],SU,[{p:[[.046,0],[.046,.020],[.060,.022],[.060,.048],[.052,.056],[0,.058]],m:36}],{seg:24});tornio(m,[.99,.93,.13],SU,[{p:[[.058,0],[.058,.012],[.046,.014],[.046,.12],[.040,.135],[0,.137]],m:43}],{seg:22})
  blocco(m,[1.113,.74,.17],[.003,.075,.014],.002,45);for(const y of [.665,.815])K.bullone(m,[1.112,y,.17],DX,.017,{f:43});K.targhetta(m,[1.111,.80,-.06],DX,.12,.08,{fondo:28,titolo:63,righe:3,seme:5,f:43,viti:true})
  pezzo('boxR',()=>{cassa(m,[.90,.75,.62],[.20,.18,.24],47,{r:.010});K.cerniera(m,[1.10,.885,.46],DX,{asse:DIETRO,h:.06,ala:.024,r:.006,mat:47,f:47,viti:1});K.cerniera(m,[1.10,.885,.78],DX,{asse:DIETRO,h:.06,ala:.024,r:.006,mat:47,f:47,viti:1});K.paletta(m,[1.1005,.76,.62],DX,{w:.085,h:.045,mat:47,conca:2,f:47,chiave:0})})
  for(let k=0;k<(full?6:2);k++){const z=.46+k*.064,h=.52-.02*(k%3);K.tubazione(m,[[.78+.05*(k%2),.58,z],[.76,h,z+.02],[.60,h-.02+.012*k,z+.16],[.50,.74+.02*k,1.05],[.485,.76+.022*k,1.45]],.0125,{R:.09,seg:7})}
  for(const y of [.70,.72])K.fascetta(m,[.5,.78,1.12],DIETRO,.055,{mat:43})
  // ---- left: battery box under a tread cover, two air tanks, tool box
  cassa(m,[-.93,.72,-1.0],[.23,.19,.40],32,{cop:33});if(full){K.mandorle(m,(u,v)=>[-.93+u,.914,-1.0+v],-.215,.215,-.385,.385,{p:.044});K.mandorle(m,(u,v)=>[-1.1675,.888+u,-1.0+v],-.014,.014,-.385,.385,{fuori:[-1,0,0]})}
  for(const z of [-1.22,-.78]){tubo(m,[[-1.170,.905,z],[-1.176,.86,z],[-1.172,.76,z]],0,40,{su:DIETRO,R:.02,prof:K.sez(-.0035,-.014,.0035,.014,.003)});blocco(m,[-1.166,.745,z],[.008,.016,.024],.003,36);tornio(m,[-1.168,.83,z],[-1,0,0],[{p:[[.011,0],[.011,.010],[.006,.015],[0,.016]],m:40}],{seg:12})}
  K.targhetta(m,[-1.1605,.70,-1.0],[-1,0,0],.13,.09,{fondo:28,titolo:63,righe:3,seme:9,f:32,viti:true});for(const [y,x] of [[.50,-1.135]]){blocco(m,[x,y,-1.0],[.075,.012,.26],.004,33);if(full)K.mandorle(m,piano([x,y+.0121,-1.0],DX,DIETRO),-.065,.065,-.25,.25);for(const z of [-1.2,-.8])blocco(m,[x+.03,y+.03,z],[.020,.040,.018],.004,43,{n:1})}
  for(const [x,y] of [[-.62,.66],[-.90,.66]]){tornio(m,[x,y,-.44],DIETRO,[{p:[[0,-.03],[.07,-.024],[.112,-.004],[.124,.022]],m:43},{p:[[.124,.022],[.1265,.026],[.1265,.040],[.124,.044],[.124,.92],[.1265,.924],[.1265,.938],[.124,.942]],m:43},{p:[[.124,.942],[.112,.968],[.07,.988],[0,.994]],m:43}],{seg:36});for(const z of [-.24,.32]){tornio(m,[x,y,z],DIETRO,[{p:[[.1242,-.018],[.128,-.017],[.128,.017],[.1242,.018]],m:36}],{seg:36});blocco(m,[x,y+.15,z],[.02,.035,.016],.004,43)}K.bullone(m,[x,y-.124,.05],GIU,.020,{mat:39,h:.03})}
  K.tubazione(m,[[-.90,.79,-.20],[-.86,.90,-.18],[-.60,.93,-.10],[-.47,.92,0]],.010,{R:.06,seg:6});K.tubazione(m,[[-.62,.79,.20],[-.58,.88,.24],[-.50,.93,.40],[-.47,.94,.6]],.010,{R:.05,seg:6})
  pezzo('boxL',()=>{cassa(m,[-.90,.74,.92],[.20,.18,.30],32,{r:.010});K.paletta(m,[-1.1005,.76,.92],[-1,0,0],{w:.09,h:.05,mat:47,f:32,chiave:0});for(const z of [.72,1.12])K.cerniera(m,[-1.10,.878,z],[-1,0,0],{asse:DIETRO,h:.07,ala:.026,r:.006,mat:36,f:32,viti:2,dv:.007});for(const z of [.70,1.14])K.saldatura(m,[[-1.099,.58,z>1?1.219:.621],[-1.099,.88,z>1?1.219:.621]],[-1,0,z>1?1:-1],.003,32)})
  // rubber flaps ahead of the rear wheels
  mirror(()=>{K.falda(m,[.92,1.0,1.365],.27,.52,{piega:.012,seme:1});blocco(m,[.92,.985,1.352],[.28,.022,.014],.006,43);for(const x of [.72,.86,1.0,1.12])K.bullone(m,[x,.985,1.366],DIETRO,.016,{f:43})})
}

// ---------------------------------------------------------------- bonnet, grille, wings, lamps, bumper
function muso(m,{R,ZA,mirror,full,pezzo}){
  const alto=z=>lerp(1.475,1.735,(z+3.05)/1.4),w1=z=>lerp(.545,.79,(z+3.05)/1.4),w2=z=>lerp(.575,.865,(z+3.05)/1.4)
  const CF0=angolare(z=>[[-w2(z),1.21],[-w1(z),alto(z)-.045,.12],[0,alto(z),4],[w1(z),alto(z)-.045,.12],[w2(z),1.21]],-2.2,(x,y,z)=>[x,y,z]),cc=CF0.L/2,on=K.onde(.0006,.42,11)
  // a raised field down the middle, as the pressing has it, and the sheet a little uneven
  const CF=K.onda(CF0,(s,z)=>.016*passo(.375,.330,abs(s-cc)+.05*(z+1.65))*passo(-3.02,-2.93,z)+on(s,z),SU,[cc,-2.2]),pieghe=[.30,.315,.33,.345,.36,.375,.39].flatMap(d=>[cc-d,cc+d])
  const presa=giro([[.075,-2.36],[.235,-2.36],[.235,-1.90],[.075,-1.90]],{r:.022}),presaL=giro([[CF0.L-.235,-2.36],[CF0.L-.075,-2.36],[CF0.L-.075,-1.90],[CF0.L-.235,-1.90]],{r:.022})
  lastra(m,CF,giro([[0,-3.055],[CF0.L,-3.055],[CF0.L,-1.655],[0,-1.655]],{r:.03}),{holes:[presa,presaL],r:.012,giu:.045,k:5,us:[...CF0.nodi,...pieghe],maglia:[.07,.085],orli:[.012,.034],mf:(a,z)=>abs(z+2.13)<.26&&abs(abs(a-cc)-cc+.155)<.09?19:0,fuori:SU})
  // air intakes in its flanks: a bright frame, slats, dark behind
  for(const [g,s] of [[presa,-1],[presaL,1]]){const f=[s,.4,0],u=s<0?.155:CF0.L-.155;cordone(m,CF0,g,[[-.010,-.004],[-.010,.006],[-.004,.0095],[.006,.0085],[.011,.0005]],5,{fuori:f});lastra(m,CF0,stretto(g,-.004),{fuori:f,w:-.022,r:0,giu:0,m:19,maglia:.12});for(let k=0;k<(full?6:4);k++){const v=k*(full?.026:.04)-.065;tubo(m,linee(-2.35,-1.91,.15).map(z=>{const p=CF0(u+v,z);return [p[0]-s*.006,p[1],p[2]]}),0,51,{su:SU,R:0,prof:K.sez(-.0075,-.0016,.0075,.0016,.001)})}}
  // rubber latches that hold it down, rubber strip towards the cab
  for(const s of [-1,1])for(const z of [-2.74,-1.80]){const p=CF0(s<0?.05:CF0.L-.05,z),n=un([s,.32,0]);blocco(m,piu(p,n,.006),[.007,.017,.026],.004,36,{R:gira(0,0,s*.3)});tubo(m,[piu(p,n,.014),piu([p[0]+s*.022,p[1]-.05,z],n,.010),[p[0]+s*.045,p[1]-.115,z]],0,40,{su:DIETRO,R:.03,prof:K.sez(-.0045,-.013,.0045,.013,.004)});tornio(m,piu([p[0]+s*.014,p[1]-.035,z],n,.012),n,[{p:[[.012,0],[.012,.009],[.007,.013],[0,.014]],m:40}],{seg:12})}
  tubo(m,linee(.02,CF0.L-.02,.12).map(s=>{const p=CF0(s,-1.645);return [p[0],p[1]-.010,p[2]]}),.011,40,{seg:8,R:0})
  for(const s of [-1,1])K.scrivo(m,(z,v)=>CF0(s<0?v:CF0.L-v,z),'HAULER 7600',[-2.70,.165],.046,{m:50,dir:-s,fuori:[s,.4,0],penna:.17,passoL:.24,su:.0022})
  // ---- grille: painted surround, bright inner frame, bars, the cooler behind
  const gr=giro([[-.47,.86],[.47,.86],[.44,1.40],[-.44,1.40]],{r:.06}),PG=piano([0,0,-3.075],DX,SU)
  lastra(m,PG,giro([[-.60,.80],[.60,.80],[.555,1.468],[-.555,1.468]],{r:.07}),{holes:[gr],fuori:AVANTI,r:.012,giu:.05,k:4,m:0,mf:0,maglia:.12,orli:[.012,.03]})
  pezzo('grille',()=>{
  cordone(m,PG,gr,[[-.026,-.034],[-.026,-.004],[-.022,.010],[-.012,.0165],[.004,.0165],[.012,.010],[.0135,-.001]],5,{fuori:AVANTI})
  for(let k=0;k<8;k++){const y=.905+k*.064,w=lerp(.450,.428,k/7);tubo(m,[[-w,y,-3.066],[-w*.4,y,-3.074],[w*.4,y,-3.074],[w,y,-3.066]],0,5,{su:SU,R:.6,prof:K.sez(-.017,-.0095,.017,.0095,.0055)})}
  for(let x=-.42;x<=.421;x+=full?.06:.14)blocco(m,[x,1.13,-3.050],[.003,.262,.010],.002,51,{n:1,facce:'xXz'})
  tornio(m,[0,1.13,-3.088],AVANTI,[{p:[[.077,-.01],[.077,.010],[.073,.0165],[.066,.0135]],m:5},{p:[[.066,.0135],[.03,.0165],[0,.017]],m:63}],{seg:48});K.scrivo(m,(x,y)=>[x,y,-3.1045],'TH',[0,1.13],.062,{m:5,dir:-1,fuori:AVANTI,penna:.16,passoL:.22})
  })
  lastra(m,piano([0,0,-3.022],DX,SU),rett(-.56,.82,.56,1.44,.05),{fuori:AVANTI,r:0,giu:0,m:68,maglia:.3})
  // ---- wings
  const PF=via([[1.185,.70],[1.195,1.0,1.5],[1.165,1.262,.075],[.58,1.30]],{max:.1}),pv=quota(PF),W0=(z,v)=>{const [x,y]=PF.at(v);return [x,y-.03*passo(-2.5,-3.1,z)*passo(1.0,1.25,y),z]},wo=K.onde(.0006,.40,23),arco=d=>[[ZA-.63-d,.70],[ZA-.52-d,1.12+d,.42+d],[ZA+.52+d,1.12+d,.42+d],[ZA+.63+d,.70]]
  mirror(()=>{
    const W=K.onda(W0,wo,DX,[-2.3,.4])
    lastra(m,W,giro([[-3.02,pv(.74)],...bordo(-3.02,pv(.74),PF.L,PF.nodi),[-3.02,PF.L],[-1.64,PF.L],...bordo(-1.64,PF.L,pv(1.30),PF.nodi),[-1.545,pv(1.24),.03],[-1.545,pv(.72)],...arco(0).slice().reverse().map(([z,y,r])=>[z,pv(max(y,.72)),r]).slice(0,3),[ZA-.63,pv(.74)]],{r:.015}),{fuori:DX,vs:PF.nodi,r:.005,giu:.03,mf:z=>z<-2.99?0:19,maglia:[.08,.08],orli:[.012,.034]})
    // rubber flare round the arch, screwed on through a strip; the box behind; the flap that hangs from its end
    tubo(m,arco(.018).map(([z,y,r],i)=>[1.200,i%3?y:.715,z,r]),0,40,{su:DX,prof:giro([[-.030,-.028],[.012,-.028],[.030,.018],[.026,.026],[.010,.012],[-.030,.006]],{r:.004,max:1})});passaruota(m,via(arco(-.002)),1.19,.56)
    {const a=via(arco(.040).map(([z,y,r],i)=>[z,i%3?y:.74,r]));if(full)for(let k=0;k<=11;k++){const [z,y]=a.at(a.L*(.02+.96*k/11));K.bullone(m,[1.198-.0*y,y,z],DX,.013,{mat:36,f:0})}}
    pezzo('flapF*',()=>{K.falda(m,[.95,.815,ZA+.680],.225,.43,{piega:.016});blocco(m,[.95,.80,ZA+.665],[.235,.016,.012],.005,43)})
    // its front face with the lamp
    const M=angolare(y=>[[.60,-3.06],[1.19-.012*passo(1.0,.75,y),-3.06,.075],[1.19,-2.985]].map(p=>p),1.0),fa=tondo(.27,1.02,.104,48)
    lastra(m,M,giro([[0,.74],[M.L,.74],[M.L,1.225],[.53,1.228,.1],[0,1.262]],{r:.02}),{holes:[fa],fuori:[.4,0,-1],us:M.nodi,r:.010,giu:.04,k:4,maglia:[.09,.09],orli:[.012,.032]})
    tornio(m,[.87,1.02,-3.046],DIETRO,[{p:[[0,.125],[.108,.125]],m:19},{p:[[.108,.125],[.113,.0]],m:19}],{seg:full?32:16}) // (a dark cup in the sheet, seen when the lamp is gone)
    pezzo('lampF*',()=>{tornio(m,[.87,1.02,-3.052],DIETRO,[{p:[[.1005,-.012],[.099,.010],[.082,.066],[.046,.090],[0,.094]],m:43}],{seg:full?32:16})
    tornio(m,[.87,1.02,-3.06],AVANTI,[{p:[[.122,-.004],[.1215,.006],[.117,.0125],[.110,.0150],[.103,.0195],[.096,.0195],[.0905,.0125]],m:5}],{seg:full?64:36});proiettore(m,[.87,1.02,-3.0705],.089,{mat:55});for(const q of [.6,2.55,4.7])K.vite(m,[.87+.111*cos(q),1.02+.111*sin(q),-3.0752],AVANTI,.0055,{mat:47,q});K.crosta(m,[.87,1.02,-3.0722],AVANTI,.0905,{seme:4,storta:.12})})
    blocco(m,[1.075,1.02,-3.052],[.047,.056,.018],.012,13);cordone(m,M,giro([[.426,.956],[.525,.956],[.525,1.084],[.426,1.084]],{r:.014}),[[-.006,0],[-.0055,.010],[-.001,.0135],[.006,.0115],[.009,.0005]],40,{fuori:AVANTI})
    K.lucciola(m,[1.1935,1.115,-2.905],DX,{lente:13});
    // plow lamps on their posts: the blade hides the others. Housing with ribs, a hood against the snow, two reflectors, the loom up the post
    pezzo('plow*',()=>{
    tubo(m,[[.90,1.27,-2.86],[.90,1.60,-2.80,.05],[.90,1.72,-2.80]],.017,43,{seg:14});tubo(m,[[.72,1.30,-2.62],[.90,1.58,-2.79]],.011,43,{seg:8});tornio(m,[.90,1.262,-2.862],SU,[{p:[[.040,0],[.040,.010],[.022,.016]],m:43}],{seg:20});for(const q of [0,2.1,4.2])K.bullone(m,[.90+.030*cos(q),1.272,-2.862+.030*sin(q)],SU,.011)
    blocco(m,[.90,1.70,-2.835],[.122,.086,.052],.022,51);for(let k=0;k<(full?6:0);k++)blocco(m,[.90,1.645+k*.022,-2.776],[.095,.0035,.012],.0015,51,{n:1})
    lastra(m,(x,t)=>[.90+x,1.792-.10*x*x-.006*t,-2.84-.085*t],rett(-.118,0,.118,1,.02),{fuori:SU,r:.0015,giu:.003,m:51,dietro:51,maglia:[.06,.4]})
    lastra(m,piano([.90,1.70,-2.8885],DX,SU),rett(-.108,-.072,.108,.072,.016),{fuori:AVANTI,r:.003,giu:.006,m:2,maglia:.3});for(const s of [-1,1])tornio(m,[.90+s*.049,1.70,-2.8895],AVANTI,[{p:[[.0455,0],[.0455,.004],[.042,.0065],[.036,.002]],m:5},{p:[[.036,.002],[.022,.007],[0,.009]],m:10}],{seg:28})
    K.lucciola(m,[.90,1.812,-2.825],[0,.35,-1],{lente:13,w:.07,h:.026,base:51,f:51});for(const s of [-1,1])K.bullone(m,[.90+s*.123,1.70,-2.83],[s,0,0],.020,{mat:36,h:.011})
    if(full)tubo(m,[[.93,1.655,-2.78],[.93,1.60,-2.765],[.918,1.50,-2.79],[.919,1.36,-2.825],[.914,1.285,-2.842]],.0055,40,{seg:6,R:.03})
    })
  })
  // ---- bumper: a steel channel, treads on it, plate and towing eyes
  blocco(m,[0,.70,-3.15],[1.19,.12,.045],.012,43);if(full)K.mandorle(m,(u,v)=>[u,.8201,-3.15+v],-1.15,1.15,-.036,.036,{p:.046,mat:43})
  for(const s of [-1,1]){for(const [x,y] of [[.52,.76],[.52,.64],[.66,.76],[.66,.64]])K.bullone(m,[s*x,y,-3.195],AVANTI,.024,{mat:43,f:43});blocco(m,[s*1.135,.70,-3.1965],[.04,.075,.0012],.0008,28,{n:1})
    tubo(m,[[s*.36,.70,-3.18],[s*.36,.70,-3.245],[s*.36,.64,-3.262],[s*.36,.60,-3.235]],.016,34,{seg:12,R:.03});tornio(m,[s*.36,.70,-3.195],AVANTI,[{p:[[.040,0],[.040,.010],[.020,.013]],m:34}],{seg:18})}
  pezzo('plateF',()=>{targa(m,[0,.70,-3.206],-1);for(const s of [-1,1])K.vite(m,[s*.12,.752,-3.211],AVANTI,.0055,{mat:36,q:.4*s})})
}
// ---------------------------------------------------------------- cab
function cabina(m,{mirror,full,pezzo}){
  const FI=via([[1.02,.95],[1.045,1.35,1.4],[1.036,1.705,.03],[.962,2.512]],{max:.12}),yv=quota(FI),X=y=>FI.at(yv(y))[0],F=(z,v)=>{const [x,y]=FI.at(v);return [x,y,z]},G=(pts,r=.03)=>giro(pts.map(([z,y,q])=>[z,yv(y),q]),{r}),fi={fuori:DX,vs:FI.nodi},FO=K.onda(F,K.onde(.00055,.38,31),DX,[-1.1,.5])
  const nY=y=>{const a=FI.at(yv(y)-.01),b=FI.at(yv(y)+.01);return un([b[1]-a[1],a[0]-b[0],0])},P=(y,z,d=0)=>{const n=nY(y);return [X(y)+n[0]*d,y+n[1]*d,z]}
  const zf=y=>y<1.70?-1.63:lerp(-1.63,-1.43,(y-1.70)/.81)
  const porta_=G([[-1.515,.985],[-.652,.985],[-.652,2.452],[-1.335,2.452,.05],[-1.515,1.72,.05]]),fin=G([[-1.415,1.775],[-.735,1.775],[-.735,2.36],[-1.275,2.36]],.05)
  mirror(()=>{
    lastra(m,FO,porta_,{...fi,holes:[fin],r:.0045,maglia:[.075,.08],orli:[.011,.032]});lastra(m,F,stretto(fin,-.004),{fuori:DX,w:-.006,r:.001,giu:.003,m:1,mb:3,k:1,maglia:.2,vs:FI.nodi});K.guarnizione(m,F,fin,{fuori:DX,filo:null})
    // the bar of the small window, the run of the pane below
    tubo(m,[P(1.785,-1.155,.002),P(2.355,-1.135,.002)],0,40,{su:DIETRO,prof:K.sez(-.0065,-.0045,.0065,.0045,.002)})
    // rubber deep in the gap of the door, dark sheet behind it
    cordone(m,F,stretto(porta_,-.0035),[[-.004,-.011],[-.0025,-.0072],[0,-.0062],[.0025,-.0072],[.004,-.011]],40,{fuori:DX})
    lastra(m,F,G([[-1.56,1.0],[-.60,1.0],[-.60,1.75],[-1.56,1.75]],.02),{...fi,w:-.03,r:0,giu:0,m:19,maglia:.4});for(const p of [[[-.68,1.7],[-.62,1.7],[-.62,2.5],[-.68,2.5]],[[-1.54,1.68],[-1.46,1.68],[-1.29,2.5],[-1.36,2.5]],[[-1.36,2.42],[-.6,2.42],[-.6,2.5],[-1.36,2.5]]])lastra(m,F,G(p,.004),{...fi,w:-.022,r:0,giu:0,m:19,maglia:.4})
    lastra(m,F,G([[-1.33,2.464],[-.655,2.464],[-.655,2.512],[-1.32,2.512]],.004),{...fi,maglia:[.12,.05]})
    // drip rail over the door and down the front pillar
    tubo(m,[P(1.80,-1.545,.004),P(2.30,-1.418,.004),P(2.478,-1.365,.004),P(2.482,-1.05,.004),P(2.482,-.62,.004)],0,0,{su:DX,R:.05,prof:giro([[-.004,-.006],[.010,-.006],[.013,.004],[.010,.010],[.0075,.004],[-.004,.002]],{r:.0012,max:1})})
    // rear corner of the cab
    const A=angolare(y=>[[X(y),-.642],[X(y),-.41,.075],[.62,-.41]],1.3);lastra(m,A,giro([[0,.985],[A.L,.985],[A.L,2.512],[0,2.512]],{r:.006}),{fuori:[1,0,.5],us:A.nodi,vs:FI.nodi.map(v=>FI.at(v)[1]),maglia:[.09,.09],orli:[.012]})
    for(const y of [1.12,1.60])K.cerniera(m,P(y,-1.5165),nY(y),{h:.085,ala:.044,r:.0095,sp:.0055,mat:0,viti:2,dv:.011})
    K.paletta(m,P(1.635,-.775),nY(1.635),{su:SU,w:.12,h:.052,mat:5,conca:2,chiave:0});K.serratura(m,P(1.565,-.735),nY(1.565),{mat:5})
    // grab rail with rubber grip and its feet
    tubo(m,[[1.036,1.12,-.53],[1.095,1.12,-.53,.03],[1.032,2.18,-.53,.03],[.985,2.18,-.53]],.0135,47,{seg:12});asta(m,[1.0885,1.23,-.53],[1.0437,1.98,-.53],.0175,40,{seg:14});for(const [y,x] of [[1.12,1.041],[2.18,.988]]){tornio(m,[x,y,-.53],nY(y),[{p:[[.030,-.002],[.030,.004],[.0145,.007]],m:47}],{seg:18});for(const q of [0,PI])K.bullone(m,[x+.004,y+.0215*cos(q),-.53+.0215*sin(q)],nY(y),.009,{mat:36,rond:false})}
    // side repeater, door sill in tread plate
    K.lucciola(m,P(2.495,-.90,.0),nY(2.495),{lente:13,w:.05,h:.020})
    // mirrors: two arms, a steel head, a round one below
    pezzo('mirror*',()=>{
    for(const y of [1.80,2.22]){tubo(m,[P(y,-1.405,.0),[X(y)+.05,y,-1.43],[1.30,y,-1.50]],.0105,47,{seg:10,R:.03});tornio(m,P(y,-1.405,-.002),nY(y),[{p:[[.026,0],[.026,.005],[.011,.010]],m:47}],{seg:16});for(const q of [.8,.8+PI])K.bullone(m,piu(P(y,-1.405,.005),[0,.018*cos(q),.018*sin(q)]),nY(y),.0085,{mat:36,rond:false});K.fascetta(m,[1.215,y,-1.4735],[.3,0,-.1],.0105,{mat:47})}
    asta(m,[1.30,1.755,-1.508],[1.30,2.262,-1.508],.0095,47,{seg:10});for(const y of [1.80,2.22])tornio(m,[1.30,y,-1.508],SU,[{p:[[.017,-.014],[.017,.014]],m:47}],{seg:14})
    blocco(m,[1.30,2.01,-1.492],[.090,.190,.022],.016,49,{n:3});lastra(m,piano([1.30,2.01,-1.4695],DX,SU),rett(-.086,-.186,.086,.186,.014),{fuori:DIETRO,r:.002,giu:.004,m:40,maglia:.5});lastra(m,piano([1.30,2.01,-1.4680],DX,SU),rett(-.080,-.180,.080,.180,.010),{fuori:DIETRO,r:.001,giu:.001,m:5,maglia:.5});for(const y of [1.90,2.12])K.bullone(m,[1.30,y,-1.5145],AVANTI,.013,{mat:36,f:47})
    tubo(m,[[1.30,1.77,-1.508],[1.30,1.70,-1.508],[1.30,1.675,-1.500]],.008,47,{seg:8,R:.02});tornio(m,[1.30,1.655,-1.478],[0,-.12,1],[{p:[[0,-.031],[.03,-.030],[.070,-.020],[.088,-.004],[.090,.004],[.086,.009]],m:47},{p:[[.086,.007],[.05,.018],[0,.022]],m:5}],{seg:32})
    if(full)tubo(m,[[1.30,1.90,-1.512],[1.255,1.86,-1.505],[1.18,1.812,-1.47],[1.09,1.810,-1.435]],.0035,40,{seg:5,R:.05})
    })
  })
  // windscreen: split pane in rubber, wipers, visor
  const WS=angolare(y=>[[-X(y),zf(y)+.105],[-X(y),zf(y),.055],[X(y),zf(y),.055],[X(y),zf(y)+.105]],2.1),cw=WS.L/2,WO=K.onda(WS,K.onde(.0004,.4,7),AVANTI,[cw,2.1])
  const pv=[-1,1].map(s=>giro([[cw+s*.018,1.785],[cw+s*.90,1.785],[cw+s*.90,2.395],[cw+s*.018,2.395]],{r:.045}))
  {const vs=[1.1,1.2,1.3,1.4,1.5,1.6,1.66,1.695,1.705,1.74,1.8,1.9,2,2.1,2.2,2.3,2.4,2.46];lastra(m,WO,giro([[0,1.0],[WS.L,1.0],...bordo(WS.L,1.0,2.512,vs),[WS.L,2.512],[0,2.512],...bordo(0,2.512,1.0,vs)],{r:.006,max:.12}),{holes:pv,fuori:AVANTI,us:WS.nodi,vs,maglia:[.10,.09],orli:[.012]})}
  for(const g of pv){lastra(m,WS,stretto(g,-.004),{fuori:AVANTI,w:-.006,r:.001,giu:.003,m:1,mb:3,k:1,maglia:.2});K.guarnizione(m,WS,g,{fuori:AVANTI,k:1.15,filo:47})}
  K.tergi(m,WS,{perno:[cw-.40,1.752],lama:[[cw-.83,1.822],[cw-.20,1.895]],fuori:AVANTI,k:1.15});K.tergi(m,WS,{perno:[cw+.46,1.752],lama:[[cw+.05,1.822],[cw+.68,1.895]],fuori:AVANTI,k:1.15})
  // vent of the cowl under the pane, two spray nozzles
  if(full)for(let k=-7;k<=7;k++)K.fessura(m,[k*.062,1.716,zf(1.716)-.0016],K.assi([0,.2,-1]),.024,.0052);for(const x of [-.3,.52])blocco(m,[x,1.735,-1.645],[.012,.006,.011],.004,51)
  const rw=rett(-.52,1.85,.52,2.30,.05),RW=piano([0,0,-.41],DX,SU);lastra(m,K.onda(RW,K.onde(.0008,.4,9),DIETRO),rett(-.605,.985,.605,2.512,.006),{holes:[rw],fuori:DIETRO,maglia:.12,orli:[.012]});lastra(m,RW,stretto(rw,-.004),{fuori:DIETRO,w:-.006,r:.001,giu:.003,m:1,mb:3,k:1,maglia:.3});K.guarnizione(m,RW,rw,{fuori:DIETRO,filo:47})
  lastra(m,piano([0,0,-.44],DX,SU),rett(-.9,1.0,.9,1.8,.02),{fuori:DIETRO,r:0,giu:0,m:19,maglia:.5})
  lastra(m,(x,z)=>[x,2.555+.05*(1-(x/.96)**2)+.02*(1-((z+.92)/.5)**2)+.006*(1-passo(.05,.07,abs(abs(x)-.42))),z],rett(-.968,-1.445,.968,-.402,.09),{r:.06,giu:.085,k:6,us:[-.8,-.65,-.52,-.49,-.47,-.42,-.37,-.35,-.32,-.15,0,.15,.32,.35,.37,.42,.47,.49,.52,.65,.8],vs:linee(-1.35,-.5,.1),maglia:[.04,.06]})
  // visor of dark plastic on three feet, five lamps on the roof, horns with their covers, aerials
  lastra(m,(x,t)=>[x,2.515-.075*t-.02*(x/.9)**2,-1.40-.23*t+.05*(x/.9)**4],rett(-.93,0,.93,1,.05),{r:.003,giu:.007,m:51,dietro:51,us:linee(-.9,.9,.12),vs:[.2,.5,.8],maglia:[.1,.25]});for(const x of [-.6,0,.6]){blocco(m,[x,2.52-.02*(x/.9)**2,-1.455],[.022,.020,.030],.006,51,{R:gira(.3)});K.bullone(m,[x,2.516-.02*(x/.9)**2,-1.535],[0,1,-.35],.012)}
  for(const x of [-.72,-.2,0,.2,.72]){const y=2.592-.05*(x/.96)**2,n=un([.1*x,.62,-1]);tornio(m,[x,y,-1.352],[0,1,.12],[{p:[[.048,-.02],[.046,.004],[.030,.030],[.012,.040],[0,.041]],m:51}],{seg:20});K.lucciola(m,[x,y+.014,-1.375],n,{lente:13,w:.052,h:.026,sp:.014,base:51,f:51,viti:false})}
  for(const x of [-.42,.42]){tornio(m,[x,2.668,-1.25],AVANTI,[{p:[[.010,-.50],[.0125,-.48],[.013,-.2],[.020,-.02],[.034,.05],[.056,.085],[.0595,.091],[.055,.0905]],m:5},{p:[[.055,.0905],[.030,.045],[.012,0]],m:19}],{seg:28});tornio(m,[x,2.668,-.70],DIETRO,[{p:[[.013,-.07],[.036,-.055],[.040,-.03],[.040,.012],[.034,.024],[0,.026]],m:5}],{seg:24});for(const z of [-1.12,-.86]){blocco(m,[x,2.640,z],[.016,.022,.016],.004,5);K.bullone(m,[x+.024,2.626,z],SU,.010)}}
  mirror(()=>K.antenna(m,[.93,2.50,-1.16],{l:1.02,n:[.42,1,.05],cade:.16}))
  // number and name of the town on the door, papers beside them
  for(const s of [1,-1]){const S=(z,v)=>{const [x,y,q]=F(z,v);return [s*x,y,q]},o={fuori:[s,0,0],dir:-s,m:63,penna:.2,passoL:.26,su:.0021}
    K.scrivo(m,S,'TOWN OF TUG HILL',[-1.08,yv(1.50)],.045,o);K.scrivo(m,S,'HIGHWAY DEPT',[-1.08,yv(1.41)],.062,{...o,passoL:.22,largo:.92});K.scrivo(m,S,'14',[-1.07,yv(1.24)],.13,{...o,penna:.19});K.targhetta(m,[s*X(1.07),1.07,-.74],[s,0,0],.10,.035,{righe:2,seme:4+s,fondo:62,mat:63,bordo:false})}
  // steps up to the cab: tread plates on their hangers, scuffed sill
  mirror(()=>{lastra(m,(z,y)=>[X(1.0)+.004-.03*passo(.985,.94,y),y,z],rett(-1.50,.935,-.66,.978,.004),{fuori:DX,r:.001,giu:.004,m:47,maglia:[.12,.02]});if(full)for(const z of [-1.4,-1.08,-.76])K.vite(m,[X(1.0)+.003,.962,z],DX,.005,{mat:47,q:z*3})})
  return {X,zf}
}
// The stack: pipe up behind the cab, a shield with slots round it, clamps, an elbow that is blue and brown from the heat.
function scarico(m,{full,pezzo}){
  tubo(m,[[.60,.75,-.9],[.60,.75,-.25,.1],[1.0,.80,-.25,.1],[1.0,1.35,-.25]],.05,42,{seg:18});K.fascetta(m,[.80,.775,-.25],[1,.12,0],.0505,{mat:36});tornio(m,[1.0,1.3,-.25],SU,[{p:[[.052,0],[.09,.012],[.0955,.022],[.0955,.948],[.09,.958],[.052,.97]],m:47}],{seg:full?48:24})
  if(full)for(let k=0;k<12;k++)for(let j=0;j<14;j++){const q=2*PI*(j+(k%2)/2)/14,y=1.372+k*.075;if(cos(q)*-.6+sin(q)<-1.05||[1.42,1.78,2.14].some(b=>abs(b-y)<.034))continue;const R=K.assi([cos(q),0,sin(q)]),p=[1.0+.0962*cos(q),y,-.25+.0962*sin(q)];K.fessura(m,p,R,.0052,.0235);K.fessura(m,piu(p,R[0],.0056),R,.0008,.0225,3)}
  for(const y of [1.42,1.78,2.14])tornio(m,[1.0,y,-.25],SU,[{p:[[.0957,-.012],[.0978,-.011],[.0978,.011],[.0957,.012]],m:47}],{seg:full?48:24})
  pezzo('tipR',()=>{tubo(m,[[1.0,2.25,-.25],[1.0,2.88,-.25,.12],[1.0,3.03,-.13]],.052,61,{seg:24});tubo(m,[[1.0,2.96,-.187],[1.0,3.031,-.129]],.0475,19,{seg:18})});K.fascetta(m,[1.0,2.31,-.25],SU,.0525,{mat:36,su:DX});for(const y of [1.5,2.1]){blocco(m,[.945,y,-.18],[.030,.030,.075],.005,43);for(const d of [-1,1])K.bullone(m,[.976,y+d*.016,-.16],DX,.012)}
}

// ---------------------------------------------------------------- dump body
const y0=1.20,y1=2.06,zb=-.10,ze=3.22,PASSO=(ze-zb-.12)/7
// A pressed rib with sloping ends, welded on along both sides.
function costa(m,z,x0,a,b,d=.062,w=.060){
  K.griglia(m,(u,v)=>[x0+d*passo(w,w-.024,abs(u))*passo(a,a+.055,v)*passo(b,b-.055,v),v,z+u],(fine()?[-.060,-.0545,-.0505,-.047,-.0435,-.0395,-.036,0,.036,.0395,.0435,.047,.0505,.0545,.060]:[-.060,-.050,-.044,-.036,.036,.044,.050,.060]).map(u=>u*w/.060),fine()?[a,a+.010,a+.020,a+.030,a+.041,a+.056,a+.16,...linee(a+.28,b-.28,.22),b-.16,b-.056,b-.041,b-.030,b-.020,b-.010,b]:[a,a+.02,a+.056,b-.056,b-.02,b],{fuori:DX})
  for(const s of [-1,1])K.saldatura(m,[[x0+.0005,a+.012,z+s*(w+.001)],[x0+.0005,b-.012,z+s*(w+.001)]],[1,0,s],.0044,0,{seme:round7(z*31+s)})
}
const round7=v=>Math.round(abs(v)*7)+1
function tavola(m,z0,z1,y,h,x,seme,pezzo=(s,f)=>f()){const R=K.caso(seme),n=3;let z=z0;for(let i=0;i<n;i++){const e=i===n-1?z1:lerp(z0,z1,(i+1)/n)+(R()-.5)*.0,q=(R()-.5)*.012;pezzo('board#',()=>blocco(m,[x+(R()-.5)*.005,y+(R()-.5)*.006,(z+e)/2],[.0215,h,(e-z)/2-.0018],.0055,41,{R:gira((R()-.5)*.006,q*.4,(R()-.5)*.02),n:2}));z=e}}
function cassone(m,{mirror,full,pezzo}){
  const R=K.caso(41),conche=Array.from({length:full?26:0},()=>[lerp(zb+.2,ze-.2,R()),lerp(y0+.12,y1-.1,R()),.03+.06*R(),(R()-.42)*.0065]),bozze=K.bolli(conche),mosse=K.onde(.0011,.33,17)
  const gonfia=(z,y)=>{const t=(z-zb-.06)/PASSO,q=t-Math.floor(t);return .0085*sin(PI*q)**2*sin(PI*max(0,min(1,(y-y0)/(y1-y0))))} // (years of stone from inside: full between the ribs)
  mirror(()=>{
    lastra(m,K.onda((z,y)=>[1.165,y,z],(z,y)=>gonfia(z,y)+mosse(z,y)+bozze(z,y),DX,[1,1.6]),rett(zb,y0,ze,y1,.01),{fuori:DX,r:.004,giu:.02,maglia:[.075,.08]})
    lastra(m,K.onda((z,y)=>[1.13,y,z],(z,y)=>-gonfia(z,y)*.8+mosse(z,y)*2,[-1,0,0],[1,1.6]),rett(zb,y0,ze,y1+.02,.01),{fuori:[-1,0,0],r:0,giu:0,m:42,maglia:[.16,.16]})
    for(let k=0;k<8;k++)costa(m,zb+.06+k*PASSO,1.166,y0+.035,y1-.035)
    // top rail; below a rail with a sloping top, so that sand slides off it
    blocco(m,[1.165,y1,(zb+ze)/2],[.062,.055,(ze-zb)/2],.012,0,{n:3});tubo(m,[[1.165,y0,zb],[1.165,y0,ze]],0,0,{su:SU,R:0,prof:giro([[-.050,-.055],[.055,-.055],[.055,.024],[.010,.066],[-.050,.066]],{r:.010})})
    K.saldatura(m,[[1.2195,y1-.0555,zb+.02],[1.2195,y1-.0555,ze-.02]].map(([x,y,z])=>[1.1665,y,z]),[1,-1,0],.0046,0,{seme:5})
    // two boards on top, grey from the weather, in their pockets
    tavola(m,zb+.02,ze-.02,y1+.129,.071,1.165,3,pezzo);tavola(m,zb+.02,ze-.02,y1+.275,.071,1.165,8,pezzo)
    for(let k=0;k<5;k++){const z=zb+.10+k*(ze-zb-.2)/4;blocco(m,[1.193,y1+.20,z],[.0065,.165,.035],.0025,43);blocco(m,[1.137,y1+.20,z],[.0065,.165,.035],.0025,43);for(const y of [y1+.10,y1+.16,y1+.245,y1+.31])K.bullone(m,[1.1995,y,z+(k%2?.008:-.008)],DX,.016,{mat:36,f:43});K.saldatura(m,[[1.1995,y1+.056,z-.034],[1.1995,y1+.056,z+.034]],[1,1,0],.004,43,{seme:k+3})}
    // lamps in the top rail, tape along the lower one
    for(let k=0;k<4;k++)K.lucciola(m,[1.2272,y1,.35+k*.80],DX,{lente:k<3?13:9,w:.066,h:.026,base:51,sp:.013})
    K.nastro(m,(z,y)=>[1.2202,y,z],zb+.03,ze-.03,y0-.016,{fuori:DX,h:.050})
    // corner post at the tail: lamps in rubber rings, the strobe, the lamp for the work behind
    blocco(m,[1.165,1.76,ze+.03],[.06,.62,.05],.009,0,{n:2});K.saldatura(m,[[1.105,1.16,ze+.081],[1.105,2.36,ze+.081]],[-1,0,.4],.004,0,{seme:9});for(const [y,l] of [[1.50,9],[1.64,13]])K.fanale(m,[1.166,y,ze+.0802],DIETRO,.0425,{lente:l,f:0})
    blocco(m,[1.165,2.395,ze+.03],[.052,.016,.040],.006,51);blocco(m,[1.165,2.425,ze+.03],[.044,.018,.030],.010,13)
    tubo(m,[[1.165,2.17,ze+.075],[1.165,2.17,ze+.150]],.010,43,{seg:10});for(const s of [-1,1])blocco(m,[1.165+s*.060,2.165,ze+.185],[.0025,.026,.024],.002,43,{R:gira(-.35)});blocco(m,[1.165,2.15,ze+.19],[.056,.043,.028],.010,51,{R:gira(-.35)});if(full)for(let k=0;k<4;k++)blocco(m,[1.165,2.128+k*.017,ze+.156-k*.006],[.046,.0025,.010],.001,51,{R:gira(-.35),n:1})
    lastra(m,piano([1.165,2.143,ze+.2215],DX,un([0,1,.36])),rett(-.046,-.034,.046,.034,.007),{fuori:DIETRO,r:.002,giu:.004,m:10,maglia:.3});cordone(m,piano([1.165,2.143,ze+.2215],DX,un([0,1,.36])),rett(-.046,-.034,.046,.034,.007),[[-.002,-.001],[-.001,.0025],[.003,.0028],[.005,-.001]],51,{fuori:DIETRO});tubo(m,[[1.165,2.13,ze+.158],[1.150,2.08,ze+.12],[1.140,2.05,ze+.083]],.004,40,{seg:6,R:.03})
  })
  // floor, its beams, the long sills, the hinge; ram behind the cab
  lastra(m,(x,z)=>[x,y0-.03,z],rett(-1.16,zb,1.16,ze,.01),{fuori:GIU,r:0,giu:0,m:43,maglia:.4});for(let k=0;k<9;k++)blocco(m,[0,y0-.07,zb+.15+k*.38],[1.12,.05,.03],.008,43,{n:1,facce:'xXyzZ'});for(const s of [-1,1])blocco(m,[s*.43,y0-.11,1.55],[.05,.06,1.68],.010,43)
  tornio(m,[0,.93,-.255],SU,[{p:[[.115,0],[.118,.010],[.118,.52],[.112,.53]],m:43},{p:[[.100,.52],[.100,.96],[.096,.965]],m:47},{p:[[.082,.96],[.082,1.40],[.078,1.405]],m:47}],{seg:32});for(const y of [1.18,1.40])tornio(m,[0,y,-.255],SU,[{p:[[.118,-.02],[.126,-.016],[.126,.016],[.118,.02]],m:43}],{seg:32});blocco(m,[0,2.34,-.20],[.12,.05,.09],.012,0);K.tubazione(m,[[.10,1.0,-.27],[.20,1.0,-.27],[.30,.95,-.22],[.38,.92,-.05]],.016,{R:.06})
  // bulkhead with its ribs, the guard over the cab
  const T=K.onde(.0011,.5,27);lastra(m,K.onda(piano([0,0,zb-.012],DX,SU),T,AVANTI,[0,2]),rett(-1.2,y0,1.2,2.86,.02),{fuori:AVANTI,r:.005,giu:.03,maglia:.13});lastra(m,piano([0,0,zb+.03],DX,SU),rett(-1.18,y0,1.18,2.84,.02),{fuori:DIETRO,r:0,giu:0,m:42,maglia:.2})
  for(const x of [-.9,-.45,.45,.9]){blocco(m,[x,2.03,zb-.04],[.042,.80,.03],.006,0,{n:2});for(const s of [-1,1])K.saldatura(m,[[x+s*.043,1.25,zb-.0125],[x+s*.043,2.80,zb-.0125]],[s,0,-1],.004,0,{seme:round7(x*9+s)})}
  lastra(m,K.onda((x,z)=>[x,2.845+.02*(1-(x/1.2)**2),z],K.onde(.0012,.45,33),SU,[0,-.5]),rett(-1.2,-1.06,1.2,.03,.05),{r:.008,giu:.05,k:4,maglia:.12,dietro:43});for(const x of [-.8,-.4,0,.4,.8])blocco(m,[x,2.795,-.5],[.03,.02,.5],.006,0,{n:1})
  mirror(()=>{lastra(m,(z,y)=>[1.196,y,z],giro([[-1.0,2.80],[-.10,2.35],[-.10,2.80]],{r:.03}),{fuori:DX,r:.004,giu:.02,maglia:.14,dietro:43,holes:full?[tondo(-.30,2.655,.055,24),tondo(-.52,2.705,.035,20)]:[]})})
  // rolled tarpaulin on the edge of the guard, its arms along the body
  const rollo=q=>.066+.006*sin(q*3)+.004*sin(q*7);tornio(m,[-1.02,2.955,.005],DX,[{p:[[0,0],[.045,.002],[.062,.010]],m:58},{p:[[.062,.010],...linee(.1,1.94,full?.09:.3).map(h=>[.066+.0035*sin(h*17)+.002*sin(h*41),h]),[.062,2.03]],m:58},{p:[[.062,2.03],[.045,2.038],[0,2.04]],m:58}],{seg:full?22:12,forma:q=>1+.05*sin(q*3+.4)});for(const x of [-.62,.1,.70]){tornio(m,[x,2.955,.005],DX,[{p:[[.070,-.012],[.0735,-.011],[.0735,.011],[.070,.012]],m:40}],{seg:22,forma:q=>1+.045*sin(q*3+.4)})}asta(m,[-1.12,2.955,.005],[1.12,2.955,.005],.017,36)
  mirror(()=>{for(const [y,z] of [[2.90,.005]])blocco(m,[1.13,y,z],[.012,.075,.03],.005,43);tubo(m,[[1.255,2.955,.005],[1.262,2.50,.62],[1.262,2.44,1.55],[1.262,2.438,2.55]],0,36,{su:SU,R:.5,prof:K.sez(-.0075,-.019,.0075,.019,.0025)});tornio(m,[1.245,2.955,.005],DX,[{p:[[.045,-.12],[.045,.018],[.040,.024],[0,.025]],m:43}],{seg:24});blocco(m,[1.235,2.438,2.50],[.03,.03,.022],.006,43)})
  // ladder on the left, first rung behind the cab
  pezzo('ladderL',()=>{for(const z of [.16,.50])tubo(m,[[-1.235,1.30,z],[-1.285,1.30,z],[-1.285,2.02,z],[-1.235,2.02,z]],.0115,36,{seg:10,R:.02});for(let k=0;k<4;k++){const y=1.36+k*.20;asta(m,[-1.285,y,.16],[-1.285,y,.50],.0125,36,{seg:10})}})
  // the load: sand with salt, heaped where the loader dropped it
  const H=(x,z)=>1.86+.36*exp(-(((x-.05)/.72)**2+((z-1.1)/.85)**2))+.30*exp(-(((x+.1)/.7)**2+((z-2.35)/.6)**2))+.022*sin(x*9+z*5)*sin(z*8-x*4)+.008*sin(x*31+z*17)*sin(z*27-x*19)
  lastra(m,(x,z)=>[x,H(x,z),z],rett(-1.125,zb+.05,1.125,ze-.03,.01),{r:0,giu:0,m:48,maglia:.066,freccia:.004})
}
// ---------------------------------------------------------------- tail: gate, spreader, hitch
// The screw in the trough: a ribbon of steel wound round its shaft.
function coclea(m,x0,x1,[y,z],r0,r,p,mat=35){
  asta(m,[x0,y,z],[x1,y,z],r0,mat,{seg:10});const n=Math.ceil((x1-x0)/p*(fine()?14:7));let prima
  for(let i=0;i<=n;i++){const x=lerp(x0,x1,i/n),q=2*PI*(x-x0)/p,c=cos(q),s=sin(q),riga=[1,-1].flatMap(d=>[r0*.9,r].map(a=>m.vert([x+d*.0018,y+a*c,z+a*s],[d,s*p/(2*PI*a)*-d*.0,0],mat)));if(prima)for(const o of [0,2]){m.idx.push(...(o?[prima[2],riga[2],riga[3],prima[2],riga[3],prima[3]]:[prima[0],riga[1],riga[0],prima[0],prima[1],riga[1]]))}prima=riga}
}
const fine=K.fine
function coda(m,{mirror,full,pezzo}){
  const TG=K.onda(piano([0,0,ze+.03],DX,SU),K.onde(.0007,.42,51),DIETRO,[0,1.6])
  lastra(m,TG,rett(-1.09,1.30,1.09,2.02,.012),{fuori:DIETRO,r:.004,giu:.03,maglia:.09,orli:[.012]});frecce(m,(x,y)=>[x,y,ze+.0325],-1.06,1.06,1.33,1.99,.215,29,28)
  for(const y of [1.275,2.045])blocco(m,[0,y,ze+.025],[1.10,.034,.04],.007,0,{n:2});for(const x of [-.36,.36]){blocco(m,[x,1.66,ze+.040],[.030,.345,.022],.005,0,{n:2});for(const s of [-1,1])K.saldatura(m,[[x+s*.031,1.33,ze+.0325],[x+s*.031,1.99,ze+.0325]],[s,0,1],.0038,0,{seme:round7(x*9+s)})}
  asta(m,[-1.145,2.112,ze+.02],[1.145,2.112,ze+.02],.021,43,{seg:18});mirror(()=>{
    blocco(m,[1.06,2.09,ze+.03],[.018,.055,.045],.008,34);tornio(m,[1.145,2.112,ze+.02],DX,[{p:[[.034,-.02],[.034,.006],[.028,.012],[0,.013]],m:34}],{seg:18});blocco(m,[1.165,2.112,ze+.055],[.045,.035,.018],.006,34);K.bullone(m,[1.165,2.112,ze+.074],DIETRO,.024,{mat:36,f:34})
    // latch below, chain that holds the gate at the width of the spread
    blocco(m,[1.02,1.262,ze+.070],[.022,.050,.018],.007,34);asta(m,[1.045,1.255,ze+.062],[1.125,1.255,ze+.062],.012,43);tornio(m,[1.02,1.285,ze+.09],DIETRO,[{p:[[.017,0],[.015,.007],[0,.008]],m:36}],{seg:14})
    if(full){K.catena(m,K.pende([1.125,1.995,ze+.088],[1.045,1.34,ze+.076],.055,12).map(([x,y,z],i)=>[x+.010*sin(i*.7),y,z+.006*sin(i*.5)]),{filo:.0050,passo:.033});for(const [x,y,z] of [[1.125,1.995,ze+.083],[1.045,1.34,ze+.070]]){tubo(m,Array.from({length:10},(_,i)=>{const q=2*PI*i/10;return [x+.018*cos(q),y+.018*sin(q),z+.004]}),.0045,36,{closed:true,seg:6});blocco(m,[x,y+.016,z-.003],[.016,.012,.005],.002,43)}}
  })
  lastra(m,piano([0,0,ze+.0655],DX,SU),rett(-.62,2.020,.62,2.072,.004),{fuori:DIETRO,r:0,giu:0,m:62,maglia:.3});K.scrivo(m,piano([0,0,ze+.0657],DX,SU),'STAY BACK 100 FEET',[0,2.046],.034,{m:63,dir:1,fuori:DIETRO,penna:.19,passoL:.3});lastra(m,piano([0,0,ze-.01],DX,SU),rett(-1.12,1.25,1.12,2.05,.01),{fuori:AVANTI,r:0,giu:0,m:42,maglia:.2})
  // spreader: stainless trough with its screw, motor and hoses, chute, the disc with its fins
  const xs=.445,zs=ze+.36;pezzo('spreader',()=>{
  {const T=via([[.165,.14],[.103,-.103,.07],[-.103,-.103,.07],[-.165,.14]],{max:.06});lastra(m,(x,t)=>{const [a,b]=T.at(t);return [x,1.10+b,ze+.20+a]},rett(-1.085,0,1.085,T.L,.002),{fuori:DIETRO,r:0,giu:.004,m:32,dietro:32,us:linee(-1.08,1.08,.2),vs:T.nodi,maglia:[.2,.05]})}for(const s of [-1,1]){blocco(m,[0,1.246,ze+.20+s*.166],[1.088,.008,.010],.003,32,{n:1})}
  coclea(m,-1.05,1.05,[1.118,ze+.20],.020,.078,.17);for(const s of [-1,1]){blocco(m,[s*1.09,1.12,ze+.20],[.006,.15,.175],.004,32);for(const [y,z] of [[1.24,.05],[1.24,.35],[1.03,.12],[1.03,.28]])K.bullone(m,[s*1.0965,y,ze+z],[s,0,0],.016,{f:32})}
  tornio(m,[1.096,1.118,ze+.20],DX,[{p:[[.074,0],[.074,.014],[.058,.018],[.058,.085],[.066,.089],[.066,.110],[.060,.116],[0,.118]],m:43}],{seg:26});for(const [k,z] of [[0,.165],[1,.235]])K.tubazione(m,[[1.165,1.175,ze+z],[1.17,1.26,ze+z],[1.08,1.29,ze+z-.05],[.72,1.05,ze+.03],[.52,.98,ze-.10],[.48,.95,ze-.42]],.0125,{R:.07,seg:7})
  for(const x of [-.9,-.3,.3,.9])blocco(m,[x,1.175,ze+.375],[.020,.055,.006],.003,32,{n:1})
  lastra(m,(x,y)=>[xs+x*lerp(.72,1,(y-.76)/.25),y,ze+.245+.105*lerp(.75,1,(y-.76)/.25)],rett(-.145,.76,.145,1.01,.01),{fuori:DIETRO,r:.004,giu:.012,m:32,maglia:.2});blocco(m,[xs,.89,ze+.235],[.135,.12,.10],.008,32);blocco(m,[xs,.745,ze+.335],[.135,.045,.004],.002,40);for(const x of [-.11,0,.11])K.bullone(m,[xs+x,.785,ze+.333],DIETRO,.014,{f:32})
  tornio(m,[xs,.505,zs],SU,[{p:[[.050,.10],[.052,.115],[.052,.20],[.046,.21],[.022,.215]],m:43},{p:[[.022,.21],[.022,.32]],m:36}],{seg:22});for(const s of [-1,1])tubo(m,[[xs+s*.14,.93,ze+.24],[xs+s*.155,.74,ze+.30],[xs+s*.075,.665,zs]],0,32,{su:DX,R:.06,prof:K.sez(-.004,-.016,.004,.016,.002)});for(const s of [-1,1])K.tubazione(m,[[xs+s*.024,.70,zs-.045],[xs+s*.03,.70,zs-.16],[xs+s*.05-.06,.84,zs-.30],[.40,.93,zs-.46]],.0105,{R:.06,seg:7})
  tornio(m,[xs,.50,zs],SU,[{p:[[0,-.006],[.235,-.004],[.241,.001],[.239,.006]],m:32},{p:[[.239,.006],[.20,.009],[.06,.011],[.05,.020],[0,.022]],m:32}],{seg:full?56:30});for(let k=0;k<6;k++){const q=2*PI*k/6;blocco(m,[xs+.145*cos(q),.533,zs+.145*sin(q)],[.088,.022,.003],.0015,32,{R:gira(0,-q),n:1});blocco(m,[xs+.145*cos(q)-.009*sin(q),.512,zs+.145*sin(q)+.009*cos(q)],[.088,.002,.009],.0012,32,{R:gira(0,-q),n:1});for(const r of [.09,.19])K.bullone(m,[xs+r*cos(q)-.010*sin(q),.514,zs+r*sin(q)+.010*cos(q)],SU,.011,{rond:false})}
  K.falda(m,[xs,.80,ze+.135],.30,.40,{seme:2});blocco(m,[xs,.80,ze+.125],[.30,.018,.010],.004,43)
  // wetting nozzle over the disc with its thin blue line
  tubo(m,[[-.30,.90,ze+.18],[-.05,.86,ze+.26],[.20,.80,ze+.33],[xs-.10,.735,zs+.02]],.007,40,{seg:6,R:.08});tornio(m,[xs-.10,.735,zs+.02],[.4,-1,0],[{p:[[.010,-.01],[.010,.012],[.005,.022],[0,.022]],m:39}],{seg:10})
  })
  mirror(()=>{
    // rear lamps: a steel box, three lamps in rubber; flaps with their spring rod
    pezzo('lampR*',()=>{blocco(m,[.815,.92,3.495],[.205,.078,.030],.007,43,{n:2});for(const [x,l] of [[.685,8],[.815,9],[.945,10]])K.fanale(m,[x,.92,3.525],DIETRO,.0500,{lente:l,f:43});for(const x of [.62,1.01])for(const y of [.865,.975])K.bullone(m,[x,y,3.525],DIETRO,.012,{f:43})});tubo(m,[[.70,.90,3.465],[.60,.86,3.42],[.49,.88,3.36]],.007,40,{seg:6,R:.04})
    K.lucciola(m,[1.0205,.92,3.495],DX,{lente:9,w:.036,h:.024,base:51,f:43,viti:false});asta(m,[.90,1.0,3.30],[.90,1.0,3.46],.026,43)
    pezzo('flapR*',()=>{const S=K.falda(m,[.91,.94,2.7455],.30,.68,{spess:.011,piega:.024,seme:.6});tubo(m,[[.46,.965,2.728],[1.215,.965,2.728],[1.222,.90,2.735],[1.222,.72,2.75]],.012,43,{seg:10,R:.04});for(const x of [.68,.83,.98,1.13])K.bullone(m,[x,.925,2.7455],DIETRO,.014,{f:40});blocco(m,[.91,.914,2.749],[.29,.020,.003],.001,43,{n:1});lastra(m,S,rett(-.13,-.615,.13,-.545,.004),{fuori:DIETRO,w:.0014,r:.0004,giu:.0018,k:1,m:62,maglia:.06});lastra(m,S,rett(-.262,-.664,.262,-.632,.005),{fuori:DIETRO,w:.0048,r:.0014,giu:.0056,k:2,m:36,maglia:.10})})
  })
  // hitch: plate with bolts, pintle hook, eyes for the chains, air and light sockets
  blocco(m,[0,.88,3.46],[.20,.03,.02],.006,43);pezzo('plateR',()=>{targa(m,[0,.765,3.478],1);for(const s of [-1,1])K.vite(m,[s*.12,.817,3.4833],DIETRO,.0055,{q:s*.5})});tornio(m,[0,.862,3.482],[0,-.6,1],[{p:[[.022,0],[.020,.012],[0,.014]],m:51}],{seg:12})
  blocco(m,[0,.575,3.455],[.175,.095,.012],.008,43);for(const s of [-1,1]){for(const y of [.51,.64])K.bullone(m,[s*.145,y,3.467],DIETRO,.023,{mat:34,f:43});tubo(m,Array.from({length:12},(_,i)=>{const q=2*PI*i/12;return [s*.105+.030*cos(q),.545+.032*sin(q)-.02,3.478+.012*sin(q)]}),.0085,34,{closed:true,seg:8})}
  blocco(m,[0,.595,3.477],[.052,.058,.014],.008,34);tubo(m,[[0,.595,3.48],[0,.580,3.545],[0,.565,3.592],[0,.600,3.612],[0,.632,3.602]],.021,34,{seg:14,R:.035});tubo(m,[[0,.655,3.485],[0,.668,3.545],[0,.655,3.598],[0,.632,3.606]],0,34,{su:SU,R:.03,prof:K.sez(-.016,-.010,.016,.010,.005)})
  for(const [x,l] of [[-.27,29],[-.36,12]]){tornio(m,[x,.86,3.465],DIETRO,[{p:[[.030,-.01],[.030,.012],[.022,.018],[0,.019]],m:4}],{seg:20});blocco(m,[x,.892,3.482],[.020,.010,.004],.002,l===12?63:l);K.tubazione(m,[[x,.86,3.455],[x,.84,3.38],[x+.05,.87,3.28],[-.44,.90,3.1]],.008,{R:.05,seg:6,dado:false})}
  tornio(m,[.27,.86,3.465],DIETRO,[{p:[[.034,-.01],[.034,.022],[.030,.026],[0,.027]],m:51}],{seg:20});blocco(m,[.27,.895,3.482],[.026,.006,.014],.002,51);blocco(m,[-.60,1.02,3.44],[.045,.035,.028],.008,43);K.targhetta(m,[-.60,1.02,3.4685],DIETRO,.06,.04,{fondo:28,mat:63,righe:3,f:43,bordo:false})
}

// ---------------------------------------------------------------- the blade
function attacco(m){
  for(const s of [-1,1]){blocco(m,[s*.44,.62,-3.20],[.02,.22,.10],.006,43);for(const y of [.70,.79])K.bullone(m,[s*.4605,y,-3.215],[s,0,0],.020,{mat:36,f:43});tubo(m,[[s*.16,.70,-3.22],[s*.16,1.12,-3.24]],0,43,{su:DIETRO,prof:K.sez(-.02,-.03,.02,.03,.004)})}
  blocco(m,[0,1.12,-3.24],[.18,.03,.035],.006,43);for(const s of [-1,1])for(const [d,l] of [[.05,29],[.10,12],[.15,28]]){tornio(m,[s*(.20+d),.835,-3.17],[0,.25,-1],[{p:[[.012,-.02],[.012,.020],[.017,.022],[.017,.040],[.012,.044]],m:36},{p:[[.0175,.026],[.019,.030],[.019,.044],[.012,.050],[0,.051]],m:l===12?63:l}],{seg:14});K.tubazione(m,[[s*(.20+d),.835,-3.155],[s*(.20+d),.80,-3.10],[s*(.18+d),.72,-3.02]],.0105,{R:.04,seg:7,capi:null})}
}
// orlo: where the paint ends and the bright steel begins, height along the curved board at the place x.
const ARCO=via([[-4.30,.235],[-3.985,.47,.42],[-3.965,.88,.42],[-4.30,1.165]],{max:.05}),W=1.37,g1=K.onde(.055,.62,5),g2=K.onde(.020,.13,6),orlo=x=>ARCO.L*.47+g1(x,0)+g2(x,.3)+.09*exp(-(((abs(x)-W)/.20)**2))
function lama(m,{full,pezzo}){
  const C=ARCO,S=(x,s)=>{const [z,y]=C.at(s);return [x,y,z]},R=K.caso(77),colpi=K.bolli(Array.from({length:full?18:0},()=>[(R()-.5)*2.5,.15+R()*.8,.04+.08*R(),(R()-.35)*.006])),SO=K.onda(S,(x,s)=>colpi(x,s),AVANTI,[0,.5])
  lastra(m,SO,rett(-W,0,W,C.L,.03),{fuori:AVANTI,r:.0025,giu:.011,k:2,m:0,mf:0,dietro:0,us:linee(-W,W,.11),vs:C.nodi,maglia:[.11,.05]})
  // years of gravel have taken the paint off the lower half; chips above that line, islands below it, long scratches
  const n=full?120:34,cima=Array.from({length:n+1},(_,i)=>{const x=lerp(W-.012,-W+.012,i/n);return [x,orlo(x)+(R()-.5)*.016]}),piatta={fuori:AVANTI,r:0,giu:0,vs:C.nodi,maglia:[.09,.05]}
  lastra(m,SO,K.poligono([...linee(-W+.012,W-.012,.18).map(x=>[x,.010]),...linee(.05,orlo(W)-.03,.05).map(s=>[W-.012,s]),...cima,...linee(.05,orlo(-W)-.03,.05).map(s=>[-W+.012,s]).reverse()]),{...piatta,w:.0012,m:35,us:linee(-W,W,.15)})
  if(full)for(let k=0;k<74;k++){const x=(R()-.5)*2.55,d=(R()-.42)*.26*(.35+R()),s=orlo(x)+d,sopra=d>0,r=.005+.024*R()*R()*(1-min(.7,abs(d)*4)),q=1.2+2.4*R(),N=7;if(s<.03||s>C.L-.03||abs(x)>W-.06||r<.004)continue;lastra(m,SO,K.poligono(Array.from({length:N},(_,i)=>{const a=2*PI*i/N,l=r*(.65+.6*R());return [x+l*q*cos(a),s+l*sin(a)]})),{...piatta,w:sopra?.0012:.0022,m:sopra?35:0,punti:[]})}
  if(full)for(let k=0;k<20;k++){const x=(R()-.5)*2.2,l=.05+.22*R(),s=orlo(x)+.03+.30*R()*R(),h=.0012+.0014*R(),p=(R()-.5)*.06;if(s>C.L-.03||abs(x)+l>W-.03)continue;lastra(m,SO,K.poligono([[x-l,s-p*l],[x-l*.4,s-p*l*.4-h],[x+l*.5,s+p*l*.5-h],[x+l,s+p*l],[x+l*.4,s+p*l*.4+h],[x-l*.6,s-p*l*.6+h]]),{...piatta,w:.0012,m:35,punti:[]})}
  for(let k=0;k<7;k++){const x=-W+.07+k*(2*W-.14)/6;tubo(m,C.nodi.filter((_,i)=>i%(full?2:3)===0||i===C.nodi.length-1).map(s=>{const [z,y]=C.at(s);return [x,y,z+.012]}),0,0,{su:DIETRO,R:0,prof:K.sez(-.007,0,.007,.075,.0025)})}
  asta(m,[-W,1.172,-4.30],[W,1.172,-4.30],.022,0);for(const [y,z] of [[.40,-3.935],[.95,-3.94]])blocco(m,[0,y,z+.05],[W-.02,.04,.035],.007,0,{n:2})
  // rubber apron over the top under its flat bar, edge of hard steel below in two lengths
  lastra(m,(x,t)=>[x,1.16+.19*t,-4.312-.07*t-.03*t*t+.010*sin(x*5.1)*t*t+.006*sin(x*13)*t*t],rett(-W+.01,0,W-.01,1,.06),{fuori:AVANTI,r:.002,giu:.009,k:1,m:40,dietro:40,us:linee(-W,W,.1),vs:[.25,.5,.75],maglia:[.1,.3]});blocco(m,[0,1.19,-4.326],[W-.03,.018,.0035],.0015,36,{n:1});if(full)for(let k=0;k<15;k++)K.bullone(m,[-W+.09+k*(2*W-.18)/14,1.19,-4.3295],AVANTI,.016,{mat:36,f:36})
  for(const s of [-1,1]){blocco(m,[s*W/2,.222,-4.325],[W/2-.0015,.068,.009],.0025,35,{R:gira(.62),n:2});for(let k=0;k<(full?9:0);k++)tornio(m,[s*(.075+k*(W-.15)/8),.236,-4.322],un([0,.58,-.82]),[{p:[[.0175,0],[.0155,.0055],[.009,.0085],[0,.009]],m:35}],{seg:12})}
  for(const s of [-1,1]){
    asta(m,[s*.98,.60,-3.90],[s*.98,.19,-3.90],.022,43);tornio(m,[s*.98,.155,-3.90],SU,[{p:[[0,0],[.075,.004],[.095,.018],[.09,.03],[.03,.045]],m:35}],{seg:28});blocco(m,[s*.98,.52,-3.92],[.05,.09,.04],.007,43,{n:2});K.bullone(m,[s*.98+s*.05,.55,-3.92],[s,0,0],.022,{mat:36,f:43});tubo(m,Array.from({length:10},(_,i)=>{const q=2*PI*i/10;return [s*.98+.022*cos(q),.625,-3.90+.022*sin(q)]}),.004,36,{closed:true,seg:6})
    // marker rod with red and white rings, end plate
    pezzo('marker'+(s<0?'L':'R'),()=>{asta(m,[s*(W-.01),1.10,-4.26],[s*(W-.01),1.25,-4.26],.014,43);for(let k=0;k<6;k++)asta(m,[s*(W-.01),1.24+k*.1,-4.26],[s*(W-.01),1.34+k*.1,-4.26],.0085,k%2?37:29,{seg:8});tornio(m,[s*(W-.01),1.84,-4.26],SU,[{p:[[0,0],[.018,.008],[.022,.022],[.018,.036],[0,.044]],m:29}],{seg:14});K.fascetta(m,[s*(W-.01),1.20,-4.26],SU,.0145,{mat:36,su:DIETRO})})
    // push frame, trip springs over their rods, angling rams with bright rods and two hoses each
    tubo(m,[[s*.72,.42,-3.88],[s*.44,.50,-3.42],[s*.44,.55,-3.16]],0,43,{su:SU,prof:K.sez(-.035,-.05,.035,.05,.008),R:.1});for(const x of [.32,.86]){molla(m,[s*x,.50,-3.80],[s*x,.86,-3.86],.034,full?8:4,.0078,43);asta(m,[s*x,.44,-3.79],[s*x,.92,-3.87],.012,36);for(const [y,z] of [[.49,-3.798],[.872,-3.862]])tornio(m,[s*x,y,z],[0,1,-.16],[{p:[[.030,-.004],[.046,-.004],[.046,.004],[.030,.004]],m:43}],{seg:20});K.bullone(m,[s*x,.905,-3.8675],[0,1,-.16],.022)}
    asta(m,[s*.36,.60,-3.32],[s*.62,.60,-3.60],.034,43,{seg:18});tornio(m,[s*.60,.60,-3.578],un([s*.26,0,-.28]),[{p:[[.034,-.03],[.039,-.026],[.039,.022],[.030,.028]],m:43}],{seg:20});asta(m,[s*.62,.60,-3.60],[s*.80,.60,-3.80],.019,47,{seg:14});for(const [x,z] of [[.36,-3.32],[.80,-3.80]]){asta(m,[s*x,.545,z],[s*x,.655,z],.021,34,{seg:14});K.bullone(m,[s*x,.655,z],SU,.020)}
    K.tubazione(m,[[s*.39,.64,-3.35],[s*.39,.72,-3.35],[s*.34,.84,-3.31],[s*.27,.84,-3.226]],.0105,{R:.06,seg:7});K.tubazione(m,[[s*.575,.64,-3.55],[s*.575,.72,-3.55],[s*.47,.88,-3.36],[s*.33,.84,-3.226]],.0105,{R:.09,seg:7})
    tornio(m,[s*.44,.55,-3.255],DX,[{p:[[0,-.044],[.026,-.044],[.028,-.041],[.028,.041],[.026,.044],[0,.044]],m:36}],{seg:16})
  }
  tornio(m,[0,.47,-3.34],SU,[{p:[[.52,-.012],[.52,.012]],m:43},{p:[[.52,.012],[.40,.012]],m:43},{p:[[.40,.012],[.40,-.012]],m:43},{p:[[.40,-.012],[.52,-.012]],m:43}],{seg:64,su:DIETRO,arco:PI,da:PI/2});for(let k=0;k<7;k++){const q=PI/2+PI*(k+.5)/7;tornio(m,[.46*-cos(q)*0+.46*sin(q-PI/2)*0+.46*cos(PI*(k+.5)/7),.4822,-3.34-.46*sin(PI*(k+.5)/7)],SU,[{p:[[.022,.0004],[0,.0004]],m:19}],{seg:14})}
  blocco(m,[0,.47,-3.83],[.78,.05,.045],.008,43,{n:2});blocco(m,[0,.47,-3.42],[.42,.045,.04],.008,43,{n:2});asta(m,[0,.40,-3.83],[0,.57,-3.83],.034,34);K.bullone(m,[0,.57,-3.83],SU,.046,{mat:36,h:.024})
  // lift: tower with gussets, arm, ram, chain with its hook
  tubo(m,[[0,1.102,-3.262],[0,1.18,-3.66]],0,43,{su:SU,prof:K.sez(-.030,-.035,.030,.035,.006)});asta(m,[0,.76,-3.272],[0,.92,-3.38],.042,43,{seg:18});asta(m,[0,.92,-3.38],[0,1.13,-3.55],.024,47,{seg:16});for(const [y,z] of [[1.10,-3.25],[1.135,-3.55],[.76,-3.262]])asta(m,[-.055,y,z],[.055,y,z],.018,36,{seg:14})
  if(full){K.catena(m,[[0,1.150,-3.675],[0,1.02,-3.70],[.003,.80,-3.715]],{filo:.0062,passo:.040});tubo(m,[[0,.80,-3.715],[0,.765,-3.70],[0,.735,-3.72],[0,.755,-3.745],[0,.775,-3.738]],.008,34,{seg:8,R:.02});tubo(m,Array.from({length:12},(_,i)=>{const q=2*PI*i/12;return [.024*cos(q),1.165+.028*sin(q),-3.665]}),.0075,34,{closed:true,seg:8})}
  blocco(m,[0,.715,-3.72],[.03,.03,.03],.006,43)
}

// ---------------------------------------------------------------- wheels
function pneumatici({R,lite,full}){
  const rim=.2858,a=new Mesh(),b=new Mesh(),o={mat:27,mm:36}
  gomma(a,{R,rim,hw:.14,tipo:'strada',seg:lite?52:76,scrive:['CATSKILL HAULER','11 R22.5']});const fA=cerchioCamion(a,{rim,hw:.14,dir:1,...o})
  // hub with its oil window
  tornio(a,[0,0,0],DX,[{p:[[.108,fA-.05],[.108,fA+.016],[.104,fA+.022],[.094,fA+.026]],m:34},{p:[[.094,fA+.024],[.080,fA+.028],[.077,fA+.034],[.077,fA+.072],[.072,fA+.080],[.056,fA+.084]],m:4},{p:[[.056,fA+.083],[.050,fA+.088],[.018,fA+.091]],m:45},{p:[[.018,fA+.090],[.017,fA+.098],[0,fA+.099]],m:29}],{seg:40});for(let k=0;k<6;k++){const q=2*PI*k/6;K.bullone(a,[fA+.026,.0875*cos(q),.0875*sin(q)],DX,.011,{rond:false,gira:q,h:.007})}
  gomma(b,{R,rim,hw:.137,tipo:'neve',x:.17,seg:lite?52:76,scrive:['CATSKILL SNOW','11 R22.5']});gomma(b,{R,rim,hw:.137,tipo:lite?'strada':'neve',x:-.17,seg:lite?36:48});const fP=cerchioCamion(b,{rim,hw:.137,x:.17,dir:-1,...o})
  tornio(b,[0,0,0],DX,[{p:[[.108,fP-.05],[.108,fP+.05],[.102,fP+.058],[.100,fP+.125],[.096,fP+.134],[.09,fP+.137]],m:34},{p:[[.09,fP+.137],[.088,fP+.141],[.05,fP+.142],[.045,fP+.147],[0,fP+.148]],m:34}],{seg:40});for(let k=0;k<8;k++){const q=2*PI*k/8;K.bullone(b,[fP+.1405,.070*cos(q),.070*sin(q)],DX,.018,{gira:q,mat:36,h:.013})}
  tornio(b,[0,0,0],[-1,0,0],[{p:[[.285,-.05],[.27,.03],[.27,.17]],m:19}],{seg:40})
  // valve with its cap, a lead weight on the rim, yellow pointers on the nuts that show a loose one
  for(const [w,f,x,dir] of [[a,fA,0,1],[b,fP,.17,-1]]){
    if(!full)continue
    const y=.238,z=.02;tubo(w,[[f-.05,y,z],[f+(dir>0?.0:.055),y+.004,z],[f+(dir>0?.03:.085),y+.020,z]],.0042,39,{seg:7,R:.02});tornio(w,[f+(dir>0?.028:.083),y+.019,z],[1,.5,0],[{p:[[.0062,0],[.0062,.014],[.004,.017],[0,.0172]],m:51}],{seg:9});{const q=2.3,x1=x+.137*.93;blocco(w,[x1+.010,.277*cos(q),.277*sin(q)],[.007,.009,.030],.004,4,{R:gira(q),n:1})}
    const fn=dir>0?f+.0225:f+.0225;for(let k=0;k<10;k++){const q=2*PI*(k+.5)/10,g=q+PI/2+(k%2?.18:-.18);const c=[fn+.004,.143*cos(q),.143*sin(q)],u=[0,cos(g),sin(g)],v=[0,-sin(g),cos(g)],i=w.vert(piu(piu(c,u,.040),DX,.002),un([1,u[1]*.4,u[2]*.4]),64),j=w.vert(piu(piu(c,v,.019),u,.004),un([1,v[1]*.4,v[2]*.4]),64),l=w.vert(piu(piu(c,v,-.019),u,.004),un([1,-v[1]*.4,-v[2]*.4]),64);w.idx.push(i,j,l);const P=n=>[0,1,2].map(e=>w.pos[n*3+e]),e1=meno(P(j),P(i)),e2=meno(P(l),P(i));if(e1[1]*e2[2]-e1[2]*e2[1]<0){w.idx.splice(-3,3,i,l,j)}}
  }
  return {a,b,rim}
}
// Dirt and rust on a wheel lie round it in rings: brake dust in the dish, salt on the wall of the tyre, rust under the nuts.
export function ruotaVissuta(w,{R,rim,sporco=.5,eta=.4,bullonata=.143}){
  const c=K.caso(9),f=Array.from({length:5},()=>[1+Math.floor(c()*6),c()*6.3])
  for(let i=0;i<w.count;i++){const mat=w.mat[i]&255,y=w.pos[i*3+1],z=w.pos[i*3+2],r=Math.hypot(y,z),q=Math.atan2(z,y),oc=(w.occ[i]&255)/255;let g=.5;for(const [k,p] of f)g+=.09*sin(k*q+p)
    const gommaF=r>rim?.45+.55*passo(R,rim+.02,r):1,F=sporco*gommaF*(.55+.8*g)*(.75+.5*(1-oc)),U=r>rim+.004?0:eta*(.35+.7*g)*(1+1.1*exp(-(((r-bullonata)/.028)**2))+.8*exp(-(((r-rim+.012)/.014)**2)))*(.7+.7*(1-oc))
    w.mat[i]=mat|round(127*max(0,min(1,U)))<<8;w.occ[i]=(w.occ[i]&255)|round(127*max(0,min(1,F)))<<8}
}
const round=Math.round

// Takes out what no eye misses. parts: runs of corners [from,to] that move or shine by themselves keep their place in the list, so they are found again.
export function snella(m,parts,lite,o){
  const prima=m.idx.length/3,vecchi=Object.entries(parts).map(([k,[a,b]])=>[k,a,b]);sfoltisci(m,{pos:lite?.0032:.00022,nor:lite?9.5:.45,occ:lite?60:13,lungo:lite?.6:.24,opaco:lite?2:5,fissi:[7,8,9,10,11,12,13,45,46],fermi:m.fermi??[],...o})
  for(const [k,a,b] of vecchi){let lo=1e9,hi=-1;for(let i=a;i<b;i++){const j=m.mappa[i];if(j>=0){lo=min(lo,j);hi=max(hi,j)}}parts[k]=[lo,hi+1];let n=0;for(let i=0;i<m.mappa.length;i++)if((i<a||i>=b)&&m.mappa[i]>=lo&&m.mappa[i]<=hi)n++;if(n)console.warn('snella: '+n+' strange corners in the run of '+k)}
  console.log('  thinned',prima,'to',m.idx.length/3)
}
// ---------------------------------------------------------------- the whole truck
export function plow({lite=false}={}){
  grana.k=lite?.5:1;grana.fuga=19
  const m=new Mesh(),R=.515,ZA=-2.25,ZP=2.05,TA=1.02,TP=.91,full=!lite,{pezzo,mirror,parti}=K.pezzi(m),parts={},o={R,ZA,ZP,TA,TP,full,mirror,pezzo}
  carro(m,o);muso(m,o);const {zf}=cabina(m,o);scarico(m,o);cassone(m,o);coda(m,o)
  // amber beacons on the guard: a black foot, a ribbed dome; a bar of four heads between them in its frame
  for(const x of [-.86,.86]){tornio(m,[x,2.868,-.62],SU,[{p:[[.108,-.02],[.108,.004],[.100,.012],[.096,.022],[.080,.028]],m:51}],{seg:36});for(const q of [.5,2.6,4.7])K.bullone(m,[x+.102*cos(q),2.872,-.62+.102*sin(q)],SU,.009,{rond:false})}
  blocco(m,[0,2.895,-.72],[.52,.018,.070],.006,51);for(const x of [-.495,-.32,-.155,.155,.32,.495])blocco(m,[x,2.955,-.72],[.006,.044,.068],.003,51,{n:1});blocco(m,[0,3.002,-.72],[.505,.005,.068],.003,51);for(const s of [-1,1])blocco(m,[s*.32,2.875,-.72],[.03,.012,.06],.004,43);blocco(m,[0,2.95,-.72],[.150,.038,.050],.006,51);K.scrivo(m,piano([0,0,-.7705],DX,SU),'TUG HILL',[0,2.95],.030,{m:64,dir:-1,fuori:AVANTI,penna:.18});K.scrivo(m,piano([0,0,-.6695],DX,SU),'TUG HILL',[0,2.95],.030,{m:64,dir:1,fuori:DIETRO,penna:.18});tubo(m,[[.30,2.89,-.66],[.42,2.876,-.50],[.70,2.862,-.30],[.92,2.858,-.10]],.006,40,{seg:6,R:.1})
  attacco(m);parts.beacons=[m.count];for(const x of [-.86,.86])tornio(m,[x,2.89,-.62],SU,[{p:[[.077,0],[.0775,.03],[.075,.09],[.066,.122],[.045,.141],[0,.149]],m:13}],{seg:36,forma:q=>1+.018*cos(q*16)})
  for(const x of [-.4075,-.2375,.2375,.4075])blocco(m,[x,2.955,-.72],[.078,.036,.062],.012,13);parts.beacons.push(m.count)
  parts.blade=[m.count];lama(m,o);parts.blade.push(m.count)
  Object.assign(parts,parti());const {a:ruota,b:dietroR,rim}=pneumatici(o)
  // (muso is the plow with its push frame, coda the spreader)
  const pezzi={muso:[0,-9,9,-9,9,-9,-3.21],coda:[0,-9,9,-9,1.244,3.262,9],cofano:[0,-9,.876,1.206,1.85,-3.06,-1.65,-.29,-1.65],baule:[0,-9,1.105,1.244,2.085,3.2,9],portaL:[-1,.9,9,.98,2.458,-1.5165,-.648],portaR:[1,.9,9,.98,2.458,-1.5165,-.648],parafL:[-1,.57,9,.68,1.32,-3.09,-1.538],parafR:[1,.57,9,.68,1.32,-3.09,-1.538]}
  const pz=Object.values(pezzi);spezza(m,pz)
  if(grana.bozza){K.senzaRaggi(m);K.senzaRaggi(ruota);K.senzaRaggi(dietroR)}else{K.buiare(m,{raggi:lite?24:36,taglia:lite?[.25,.16]:[.10,.045],parts});snella(m,parts,lite);K.buiare(ruota,{suolo:false,cielo:false,lungo:.35,raggi:24});K.buiare(dietroR,{suolo:false,cielo:false,lungo:.35,raggi:24})}
  const s2=[-1,1],colature=[
    ...s2.flatMap(s=>[[[s*1.17,y1-.05,zb],[s*1.17,y1-.05,ze],.34,.33],[[s*1.22,y0+.03,zb],[s*1.22,y0+.03,ze],.12,.34],...Array.from({length:8},(_,k)=>[[s*1.21,y0+.12,zb+.06+k*PASSO-.05],[s*1.21,y0+.12,zb+.06+k*PASSO+.05],.10,.46]),[[s*1.04,.985,-1.5],[s*1.04,.985,-.66],.05,.6],[[s*1.19,1.23,-3.0],[s*1.19,1.23,-1.6],.08,.18]]),
    [[-1.1,1.30,ze+.04],[1.1,1.30,ze+.04],.07,.46],[[-1.1,2.01,ze+.04],[1.1,2.01,ze+.04],.25,.22],[[-1.15,2.84,-.12],[1.15,2.84,-.12],.5,.20]]
  K.vissuto(m,{ruote:[[TA,ZA,R],[TP,ZP,R]],sporco:.40,eta:.26,alto:.50,colature,coperchi:[[.87,1.02,-3.0705,.089,.26],[-.87,1.02,-3.0705,.089,.26]],extra:(x,y,z,n,mat,o)=>{
    if(z<-3.7){const s=max(0,min(1,(y-.235)/.93))*ARCO.L,d=s-orlo(max(-W,min(W,x)));o.F*=.45;if(n[2]<-.2&&mat===0)o.U=.28+.62*exp(-((d/.07)**2));else if(mat===35)o.U=.10+.42*exp(-((d/.05)**2))+.25*(y<.30&&n[2]>0?1:0);else if(mat===0)o.U+=.22}
    else if(z<-3.2){o.U+=.22;o.F*=.8}
    if(mat===42)o.U=max(o.U,.62);if(mat===43)o.U*=.8
    if(z>3.0&&y<2.0)o.F+=.20*passo(2.0,.9,y);if(y>1.9&&z<-.4)o.F*=.45;if(mat===1){o.F=abs(n[2])>.8&&z<0?.07:.12;o.U=0}
    if(mat===32)o.U=.06+.30*o.U+(z>3.1?.05:0);if(mat===47)o.U*=.28;if(mat===36)o.U=.10+.40*o.U;if(mat===41)o.U=.25+.2*o.U;if(mat===61)o.U=.5;if(mat===48)o.U=o.F=0;if(mat===13&&z<-2.8&&y<1.2)o.F=.30+.55*passo(1.06,.97,y);if(mat===0&&z>-.2&&z<3.3&&y>1.1)o.U+=.05}})
  for(const w of [ruota,dietroR])ruotaVissuta(w,{R,rim,sporco:.55,eta:.42})
  grana.fuga=0
  return {body:m,wheel:ruota,wheelRear:dietroR,header:[TP,R,R,ZP,ZA,3.25],rim:[.2858,.14,5],
    shapes:{cabin:{roof:2.62,lip:2.55,glass:-1.63,cowl:1.72,start:-1.43,end:-.42,hatch:-.41,shoulder:3.4},housing:[.76,.92,1.12,-3.14,-3.02],glass:[1.76,2.40,-.45,1.1,.4],offsetFront:TA,mirrorsAt:[-1.62,-1.36],
      luogo:[1.76,-.74,-.50,-1.36,2.50,.93],tergi:[[-.40,1.752,+zf(1.752).toFixed(3),.62,-1.36,1.05,1],[.46,1.752,+zf(1.752).toFixed(3),.62,-1.36,1.05,1]],pezzi,...lite?{}:{parts}}}
}
