// Real routes: front yards and what people put out before their doors, in October. Real sizes, screwed and split and worn as they are; built like the street
// furniture (suppellettili.js) in three meshes that add up: M far and for the shadow, X near, Y close by. STYLED: who owns what is not in the survey.
import {L,C} from './real-casa.js'
import {riga,usura,css,SANS,SERIF,FAT,SLAB} from './sign-bottega.js'
import {at,gira,scegli,smalto,nudo,manto,piatto,giro,torre,tubo,piattina,nastro,cassa,scatola,asse,lastra,bullone,borchia,catena,quadro,stampa,foglia,foglie,mucchio,posato as posato0,sporco as sporco0,curva,telo,cuscino,ciuffo,piccola,bicchiere,tavola,guanciale,cumulo,vivo,SU} from './suppellettili.js'

const {sin,cos,hypot,max,min,floor,round,PI,abs,sqrt,atan2}=Math,TAU=PI*2,ZINCO=[.42,.43,.435]
const unit=v=>{const m=hypot(v[0],v[1],v[2])||1;return [v[0]/m,v[1]/m,v[2]/m]},piu=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const foglio=(o,key,w,h,draw,ppm=220)=>o.atl?.put?.(key,w,h,draw,ppm),su=c=>({code:C.SIGN,col:c.map(v=>v*.95),paint:0,g:-1e4,e:1e4,seed:0})
// (on a lawn the dirt round a foot is earth)
const sporco=(W,K,F,u,o,r,y,s)=>sporco0(W,K,F,u,o,r,y,s,1),posato=(W,K,F,L_,y,s,n,l)=>posato0(W,K,F,L_,y,s,n,l,1)
// the wood of things that stand out all year: silver, brown stain, green or red paint gone thin
const VECCHI=[[.3,.31,.32],[.27,.27,.27],[.28,.23,.18],[.2,.16,.13]]

// ---- a picnic table as every park and yard has it, 1.83 x 1.5 m, 0.75 high: planks on two crossed frames. u along it. Somebody has eaten here, or cut two
// letters and a heart into it. M 64, X 560, Y 900
export function tavolo({M,X,Y},K,F,u,o,y,{seed=0,atl,col}={}){
  const h=k=>K.hash(seed*1.7+2.6,k);F=gira(F,u,o,.05*(h(1)-.5));const c=col||scegli(VECCHI,h(2)),P=(i,l=.9,w_=.1)=>tavola(K,c.map(v=>v*(.8+.4*h(40+i))),l,w_,seed*3.3+i,{paint:1,seed:floor(h(20+i%17)*200)}),du=P,q=(a,b,z)=>at(F,a,b,y+z),w=.915,f=[F.nx,0,F.nz],t=[F.tx,0,F.tz],fe=nudo(K,ZINCO,{logoro:.75})
  const assi=[-.294,-.147,0,.147,.294].map(b=>[b,.731,.14]),sedili=[-.7,.7].map(b=>[b,.432,.235])
  for(const [i,[b,z,l]] of [...assi,...sedili].entries()){const g=.012*(h(30+i)-.5);M&&asse(M,q(-w+.014,b,z),q(w-.014,b,z),SU,l-.03,.012,P(i),0,'td');X&&asse(X,q(-w+g,b,z),q(w+g,b,z),SU,l,.038,du(i,1.83,l),.005,i<5?'fblrt':'fblrtd')}
  for(const [i,e] of [-.62,.62].entries()){
    for(const s of [-1,1]){M&&asse(M,q(e,s*.67,.0),q(e,s*.25,.7),t,.1,.014,P(7),0,'tdfb');X&&asse(X,q(e,s*.685,-.02),q(e,s*.245,.712),t,.14,.038,du(8+i+(s>0?6:0),.85,.14),.005,'fbtd')}
    if(X){const k=e>0?-.04:.04;asse(X,q(e+k,-.36,.668),q(e+k,.36,.668),t,.088,.038,du(10+i),.004);asse(X,q(e+k,-.81,.369),q(e+k,.81,.369),t,.088,.038,du(12+i,1.62,.09),.004);asse(X,q(e+k*2,0,.36),q(e*.32,0,.7),f,.088,.036,du(14+i),.004,'fbtd')}
    if(Y){const k=e>0?.02:-.02;for(const s of [-1,1])for(const [b,z] of [[.4+.0,.455],[.445,.4],[.27,.66]])bullone(Y,q(e+k,s*b,z),t.map(v=>v*Math.sign(k)),.0105,.007,fe);for(const [b,z,l] of assi)for(const g of [-.035,.035])borchia(Y,q(e-k*2,b+g,z+.019),SU,.0055,.0022,fe,6)}}
  if(Y){const z=y+.7515;foglie(Y,K,F,-.85,.85,-.32,.32,z,5,seed+6,.05);foglie(Y,K,F,-.8,.8,-.78,-.62,y+.452,2,seed+8,.05);foglie(Y,K,F,-1.1,1.1,-.9,.9,y+.005,7,seed+9,.055)
    if(h(3)<.6){const o0=-.147,a0=.4-.7*h(4),S=K.sty(C.TRIM,c.map(v=>v*.2)),v=(P,k=1)=>{const L_=P.map(([a,b])=>at(F,a0-a*k,o0-b*k,z+.0017));for(let i=0;i+1<L_.length;i++){const d=unit(piu(L_[i+1],L_[i],-1)),n=[-d[2]*.0021,0,d[0]*.0021];piatto(Y,[piu(piu(L_[i],n,-1),d,-.0012),piu(piu(L_[i],n),d,-.0012),piu(piu(L_[i+1],n),d,.0012),piu(piu(L_[i+1],n,-1),d,.0012)],SU,S)}};v([[0,-.048],[.03,-.02],[.05,.008],[.049,.03],[.035,.043],[.016,.041],[.003,.024],[0,.018],[-.004,.026],[-.018,.042],[-.036,.041],[-.05,.029],[-.05,.006],[-.029,-.022],[0,-.049]]);v([[-.012,.022],[-.012,-.003],[-.018,-.01],[-.027,-.008],[-.03,-.001]]);v([[-.004,.008],[.007,.0075]]);v([[.0015,.014],[.002,.001]]);v([[.014,.022],[.0145,-.01]]);v([[.029,.021],[.015,.005],[.03,-.01]])}
    const s=h(5);if(s<.4){bicchiere(Y,K,at(F,.3,.12,z),seed);const p=at(F,.12,.16,z);giro(Y,p,SU,[[.042,0],[.045,.006],[.045,.2],[.038,.225],[.03,.235]],14,smalto(K,[.02,.09,.05],{logoro:.1}));giro(Y,p,SU,[[.034,.232],[.034,.285],[.028,.292],[0,.292]],12,nudo(K,[.5,.51,.52],{logoro:.05}))}
    else if(s<.65){piccola(Y,at(F,-.1,.02,z-.003),.11,K.sty(C.PUMPKIN,[.52,.17,.025],{seed:floor(h(6)*190)}),16,7);piccola(Y,at(F,.12,-.08,z-.003),.06,K.sty(C.PUMPKIN,[.55,.5,.38],{seed:floor(h(7)*190)}),12,6)}
    else if(s<.8){const e=gira(F,.2,.05,.4),b=K.sty(C.TRIM,[.36,.24,.13]);cassa(Y,e,-.09,.09,-.055,.055,z,z+.25,b,.006,'fblr');lastra(Y,e,[[-.09,.24],[.09,.24],[.075,.3],[-.075,.3]],-.052,-.048,b,{y:z});bicchiere(Y,K,at(e,.17,.02,z),seed+2)}
    posato(Y,K,F,[[.62,-.68,[.02,.075]],[-.62,-.68,[.02,.075]],[.62,.68,[.02,.075]],[-.62,.68,[.02,.075]]],y,seed,3);for(let i=0;i<6;i++)ciuffo(Y,K,q((i&1?1:-1)*.62+.1*(h(70+i)-.5),(i%3-1)*.7,0),.08,.13+.08*h(76+i),6,seed+i*5,[.11,.12,.045],.04)}
}
tavolo.piede=[.92,.72,.75,.35];tavolo.urto={tipo:'mobile',what:'legno',m:60,hold:400}

// ---- a sandwich board on the walk: a slate in a wooden frame, written on this morning, or a painted one. .61 wide, 1.08 high; one face to o+, one to o-
// testo: [big line, small line]. M 8, X 180, Y 500
const LAVAGNA='%px "Chalkboard SE", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',GESSI=['#f2efe4','#f5d267','#f0a35a','#a9d6c4','#eeb7b2']
const PAROLE=[['HOT CIDER','& donuts'],['FRESH PIE','apple · pumpkin'],['SOUP TODAY','butternut squash'],['OPEN','come on in!'],['FALL SALE','20% off wool'],['ANTIQUES','upstairs & barn'],['LEAF PEEPERS','WELCOME'],['LIVE MUSIC','Friday 7 PM']]
const disegni=[(g,x,y,r)=>{g.beginPath();g.moveTo(x-r*.6,y-r*.3);g.lineTo(x-r*.45,y+r*.6);g.lineTo(x+r*.35,y+r*.6);g.lineTo(x+r*.5,y-r*.3);g.closePath();g.moveTo(x+r*.48,y-r*.1);g.quadraticCurveTo(x+r*.95,y+r*.05,x+r*.4,y+r*.35);for(const e of [-.3,0,.3]){g.moveTo(x+e*r,y-r*.45);g.quadraticCurveTo(x+(e+.18)*r,y-r*.7,x+e*r,y-r*.95)}g.stroke()},
  (g,x,y,r)=>{g.beginPath();for(const e of [-.5,0,.5]){g.ellipse(x+e*r*.6,y,r*.42,r*.55,0,0,7)}g.moveTo(x,y-r*.55);g.lineTo(x+r*.12,y-r*.9);g.stroke()},(g,x,y,r)=>{g.beginPath();[[0,-1],[.2,-.5],[.55,-.7],[.45,-.25],[1,-.2],[.6,.1],[.7,.4],[.1,.35],[0,1]].forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](x+a*r,y+b*r));[[-.1,.35],[-.7,.4],[-.6,.1],[-1,-.2],[-.45,-.25],[-.55,-.7],[-.2,-.5],[0,-1]].forEach(([a,b])=>g.lineTo(x+a*r,y+b*r));g.stroke()}]
const gesso=(t,s)=>(g,W,H)=>{g.fillStyle='#23282a';g.fillRect(0,0,W,H);for(let i=0;i<16;i++){g.fillStyle=`rgba(210,215,210,${.02+.035*((i*37)%7)/7})`;g.save();g.translate(W*((i*.37)%1),H*((i*.61)%1));g.rotate(-.5+.13*(i%5));g.fillRect(-W*.3,-H*.03,W*.6,H*(.03+.02*(i%3)));g.restore()}
  g.strokeStyle='rgba(240,238,225,.8)';g.lineWidth=max(1,W*.008);g.strokeRect(W*.05,H*.035,W*.9,H*.93);const a=GESSI[s%5],b=GESSI[(s*3+1)%5],w=t[0].split(' ');if(w.length>1&&t[0].length>7){riga(g,w[0],LAVAGNA,W/2,H*.17,W*.84,H*.19,a);riga(g,w.slice(1).join(' '),LAVAGNA,W/2,H*.35,W*.84,H*.19,a)}else riga(g,t[0],LAVAGNA,W/2,H*.25,W*.86,H*.25,a)
  g.strokeStyle=b;g.lineWidth=max(1.2,W*.014);g.lineCap=g.lineJoin='round';disegni[s%3](g,W*.5,H*.58,W*.16);riga(g,t[1],LAVAGNA,W/2,H*.8,W*.84,H*.1,GESSI[0]);g.strokeStyle=GESSI[0];g.lineWidth=max(1,W*.009);g.beginPath();g.moveTo(W*.24,H*.89);g.quadraticCurveTo(W*.5,H*.93,W*.76,H*.885);g.moveTo(W*.7,H*.865);g.lineTo(W*.77,H*.885);g.lineTo(W*.71,H*.915);g.stroke()}
const dipinto=(t,s)=>(g,W,H)=>{const [f,i]=[['#efe8d4','#7a1f17'],['#1f3f33','#f0e6c4'],['#7d2317','#f3e7c6'],['#e8b13c','#2a1a10']][s%4];g.fillStyle=f;g.fillRect(0,0,W,H);g.strokeStyle=i;g.lineWidth=W*.02;g.strokeRect(W*.05,H*.035,W*.9,H*.93);const w=t[0].split(' ');if(w.length>1){riga(g,w[0],SLAB,W/2,H*.2,W*.82,H*.2,i);riga(g,w.slice(1).join(' '),SLAB,W/2,H*.4,W*.82,H*.2,i)}else riga(g,t[0],SLAB,W/2,H*.3,W*.82,H*.26,i);g.fillStyle=i;g.fillRect(W*.2,H*.545,W*.6,H*.012);riga(g,t[1],SERIF,W/2,H*.65,W*.82,H*.11,i);g.beginPath();g.moveTo(W*.24,H*.84);g.lineTo(W*.62,H*.84);g.lineTo(W*.62,H*.79);g.lineTo(W*.78,H*.86);g.lineTo(W*.62,H*.93);g.lineTo(W*.62,H*.88);g.lineTo(W*.24,H*.88);g.fill();usura(g,W,H,1.5,s)}
export function cavalletto({M,X,Y},K,F,u,o,y,{seed=0,atl,testo,tipo}={}){
  const h=k=>K.hash(seed*2.2+4.9,k),t=testo||scegli(PAROLE,h(1)),d=tipo??(h(2)<.68?0:1),s=floor(h(3)*20),f=[F.nx,0,F.nz],W_=[F.tx,0,F.tz];F=gira(F,u,o,.3*(h(4)-.5))
  const c=d?scegli([[.62,.6,.54],[.02,.06,.04],[.24,.04,.03]],h(5)):scegli([[.33,.27,.21],[.12,.08,.055],[.27,.28,.28]],h(5)),S=i=>d?K.sty(C.TRIM,c.map(v=>v*(.92+.16*h(20+i)))):K.sty(L.LUMBER,c.map(v=>v*(.85+.3*h(20+i))),{seed:floor(h(30+i)*200)}),q=(e,a,z)=>at(F,a,e*(.27-.235*(z/1.08)),y+z),fe=nudo(K,[.42,.32,.14],{logoro:.3})
  const r=foglio({atl},(d?'dip':'ges')+t.join('')+s,.5,.86,(d?dipinto:gesso)(t,s),290)
  for(const e of [-1,1]){const n=unit([F.nx*e*1.08,.235,F.nz*e*1.08]),pt=(a,z,k=0)=>piu(q(e,a,z),n,k)
    if(M)asse(M,pt(0,.14),pt(0,1.03),n,.5,.003,K.sty(C.TRIM,d?c:[.02,.022,.023]),0,'td')
    if(X){for(const g of [-1,1])asse(X,pt(g*.283,0),pt(g*.283,1.08),n,.045,.022,S(g+2),.004,'fblrtd');for(const [i,z] of [1.055,.115].entries())asse(X,pt(-.26,z),pt(.26,z),n,.05,.0205,S(i+4),.004,'fbtd');asse(X,pt(0,.13),pt(0,1.04),n,.525,.006,K.sty(C.TRIM,d?c:[.02,.022,.023]),0,'td');quadro(X,pt(0,.585,.0135),n,SU,.5,.86,r)}
    if(Y){for(const g of [-.2,.2]){const p=pt(g,1.07,.012);cassa(Y,{ox:p[0],oz:p[2],tx:F.tx,tz:F.tz,nx:F.nx,nz:F.nz},-.025,.025,-.004,.004,p[1]-.02,p[1]+.014,fe,.001)}for(const g of [-.283,.283])for(const z of [.115,1.055])borchia(Y,pt(g,z,.011),n,.005,.002,fe,6)
      if(!d){scatola(Y,F,-.12,.12,e*(.27-.235*.13)+(e>0?.011:-.029),e*(.27-.235*.13)+(e>0?.029:-.011),y+.142,y+.15,S(7),'fblrtd');for(let i=0;i<2;i++)tubo(Y,[at(F,-.06+i*.09,e*.263,y+.156),at(F,-.01+i*.09,e*.262,y+.157)],.005,5,K.sty(C.TRIM,[[.75,.74,.7],[.72,.5,.12]][i]))}}}
  if(Y){for(const g of [-.283,.283])catena(Y,q(1,g*1.04,.42),q(-1,g*1.04,.42),.05,.003,fe,14,3);tubo(Y,[at(F,-.24,0,y+1.085),at(F,.24,0,y+1.085)],.006,5,fe)
    if(h(6)<.3){const g=gira(F,.1,0,.5*(h(7)-.5));cassa(Y,g,-.1,.1,-.049,.049,y,y+.062,K.sty(C.COTTO??C.TRIM,[.26,.08,.045]),.004)}else if(h(6)<.55)piccola(Y,at(F,-.44,.12,y-.004),.11,K.sty(C.PUMPKIN,[.5,.16,.025],{seed:floor(h(8)*190)}),16,7)
    foglie(Y,K,F,-.5,.5,-.4,.45,y+.004,4,seed+3,.05);for(const e of [-1,1])for(const g of [-1,1])sporco0(Y,K,F,g*.283,e*.268,[.024,.014],y,seed+e+g*2);mucchio(Y,K,F,0,-.29,y,.6,5,seed+5)}
}
cavalletto.piede=[.31,.27,1.05,.4];cavalletto.urto={tipo:'legno',what:'legno',m:11,hold:0}

// ---- pumpkins. [colour, height to width, depth of the ribs, half width in metres]
const ZUCCHE=[[[.52,.165,.024],.8,.1,.17],[[.47,.13,.02],.92,.08,.15],[[.6,.55,.44],.68,.1,.13],[[.21,.25,.22],.56,.17,.17],[[.4,.075,.02],.52,.2,.17],[[.55,.2,.03],.72,.09,.1]]
// one of them, p its foot, r half its width; yaw: where a carved face looks (viso 0..3), molle 0..1: how far it has sunk into itself since the first frost
export function zuccona({M,X,Y},K,p,r,tipo,seed,{viso,yaw=0,molle=0,carico}={}){
  const h=k=>K.hash(seed*2.9+tipo,k),[c0,alto,sol]=ZUCCHE[tipo],c=c0.map((v,i)=>v*(.85+.3*h(1))*(1-molle*[.35,.5,.3][i])),S=K.sty(C.PUMPKIN,c,{seed:viso!=null?200+viso:floor(h(2)*190)}),a0=viso!=null?yaw-PI:h(3)*TAU,H=2*r*alto,lx=.16*(h(4)-.5)+.3*molle*(h(5)-.5),lz=.16*(h(6)-.5)+.3*molle*(h(7)-.5)
  const f=(t,a,k,s_)=>{const s=sin(t),q=1-s_*sol*(1-abs(sin(a*5)))**1.6*(.35+.65*s),b=(1-cos(t))/2,e=s*(1+molle*.16*(1-b))*q,z=H*(b*(1-.13*(1-min(1,s*1.35))**2*(b>.5?1:.4))-molle*.42*b*b*(1.1-.35*sin(a+seed)))+k*(1-2*(b<.5?1-b:0))*.7,A=a+a0;return [p[0]+(cos(A)*e*(r+k)+lx*z),p[1]+max(0,z),p[2]+(sin(A)*e*(r+k)+lz*z)]}
  const palla=(W,n,m,k,s_)=>{const P=[],N=[],T=[];for(let j=0;j<=m;j++){const t=.02+(PI-.04)*(1-j/m),a_=[],b_=[],t_=[];for(let i=0;i<=n;i++){const a=TAU*i/n,q=f(t,a,k,s_),x=piu(f(t,a+.03,k,s_),f(t,a-.03,k,s_),-1),y=piu(f(max(.01,t-.04),a,k,s_),f(min(PI-.01,t+.04),a,k,s_),-1);let v=unit([x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]]);if(v[0]*cos(a+a0)*sin(t)+v[1]*-cos(t)+v[2]*sin(a+a0)*sin(t)<0)v=v.map(g=>-g);a_.push(q);b_.push(j===m?[0,-1,0]:v);t_.push([10*i/n,(1-cos(t))/2])}P.push(a_);N.push(b_);T.push(t_)}manto(W,P.reverse(),N.reverse(),T.reverse(),S)}
  if(M&&!carico)palla(M,6,3,-.022,0);if(X)palla(X,carico?8:10,carico?4:5,-.004,.35);if(Y){palla(Y,r>.11&&!carico?30:20,r>.11&&!carico?9:6,.0035,1)
    const top=f(PI-.03,0,0,1),b=h(8)*TAU,l=r*(.34+.3*h(9))*(1-.3*molle),V=K.sty(C.TRIM,molle>.4?[.05,.045,.03]:[.15,.13,.05]);tubo(Y,curva([[top[0],top[1]-.015,top[2]],[top[0]+cos(b)*r*.05,top[1]+l*.5,top[2]+sin(b)*r*.05],[top[0]+cos(b)*r*.28,top[1]+l,top[2]+sin(b)*r*.28]],2),[r*.19,r*.12,r*.09,r*.085,r*.11],5,V)}
}
// a heap of n on the ground; or on steps: passi=[[o of the front edge, height over y],…], w how wide they are: then they stand at both ends of the treads.
// viso:1 the biggest is carved and looks to o+. The oldest has begun to sink. M 24n, X 100n, Y 420n
export function zucche(W3,K,F,u,o,y,{seed=0,n=3,passi,w=1.5,viso}={}){
  const h=k=>K.hash(seed*1.45+3.8,k),{Y}=W3,su_=a=>atan2(F.nz*cos(a)+F.tz*sin(a),F.nx*cos(a)+F.tx*sin(a)),L_=[];F=gira(F,u,o,0)
  for(let i=0;i<n;i++){const t=i?floor(h(10+i)*6):floor(h(10)*2),r=ZUCCHE[t][3]*(i?.72+.35*h(20+i):1+.2*h(20)),face=viso??(h(3)<.35)
    let q;if(passi){const [a,z]=passi[i%passi.length],l=(i+(i/passi.length|0))&1?1:-1;q=[l*(w/2-.2-.05*h(30+i)-(i>=passi.length*2?.3:0)),a-r-.02,z]}else if(!i)q=[0,0,0];else{const a=-.35+PI*(.9*(i-1)/max(1,n-2)+.1*h(30+i))+(n<3?.6:0),d=L_[0][3]+r+.012+(i>4?.2:0);q=[cos(a)*d,sin(a)*d*.9+.02,0]}
    const p=at(F,q[0],q[1],y+q[2]),molle=i===n-1&&n>1&&h(4)<.55?.35+.55*h(5):0;L_.push([q[0],q[1],q[2],r]);zuccona(W3,K,p,r,t,seed+i*5.3,{viso:!i&&face&&t<2?floor(h(6)*4):undefined,yaw:su_(.35*(h(7)-.5)),molle})}
  if(Y&&!passi){for(const [i,[a,b,,r]] of L_.entries())sporco(Y,K,F,a,b,r*.45,y,seed+i*2.1);for(let i=0;i<2;i++){const a=.4+2.2*h(40+i),d=L_[0][3]*2.2+.12,p=at(F,cos(a)*d,sin(a)*d,y-.002);giro(Y,p,unit([cos(a*3),.12,sin(a*3)]),[[0,-.05],[.026,-.035],[.034,-.005],[.022,.03],[.011,.055],[.013,.08],[.006,.095],[0,.1]].map(([r,l])=>[r,l]),9,K.sty(C.TRIM,scegli([[.5,.34,.04],[.1,.16,.03],[.45,.12,.03]],h(44+i))))}foglie(Y,K,F,-.5,.5,-.3,.55,y+.005,7,seed+3,.055);mucchio(Y,K,F,0,-.12,y,.7,6,seed+7)}
}
zucche.piede=[.3,-.3,.3,.6];zucche.urto={tipo:'zucca',what:'zucca',m:9,hold:0}

// ---- corn stalks bound to a post of the porch or a lamp: bleached leaves that hang and rattle, a few ears, a bow round them. r: the post in their middle.
// M 24, X 420, Y 1500
const SECCHI=[[.42,.31,.145],[.36,.26,.115],[.47,.38,.21],[.3,.24,.1],[.4,.28,.11]]
export function mais({M,X,Y},K,F,u,o,y,{seed=0,alto,r=0,fiocco=1}={}){
  const h=k=>K.hash(seed*1.85+6.6,k),A=alto||1.95+.35*h(1),n=16,lg=A*.5,F0=F;F=gira(F,u,o,TAU*h(2));const q=(a,d,z)=>at(F,cos(a)*d,sin(a)*d,y+z)
  if(M)torre(M,F,0,0,y,[[r+.075,0],[r+.03,lg],[r+.05,A*.8]],6,K.sty(C.STRAW,[.13,.095,.045],{seed:3}))
  for(let i=0;i<n;i++){const s=k=>h(k+i*7.3+20),a=TAU*(i+.6*s(1))/n,b=a+.7*(s(2)-.5),H=A*(.84+.2*s(3)),d0=r+.1+.09*s(4),d1=r+.045+.035*s(5),d2=r+.13+.2*s(6),S=K.sty(C.STRAW,SECCHI[i%5].map(v=>v*(.8+.4*s(7))),{seed:floor(s(8)*190)}),st=z=>{const t=z/A;return t<.5?q(a,d0+(d1-d0)*sin(t*PI),z):q(a+(b-a)*(t-.5)*2,d1+(d2-d1)*(1-cos((t-.5)*PI)),z)}
    if(X&&i%2===0||Y&&i%2){const W=i%2?Y:X;tubo(W,[st(0),st(lg*.55),st(lg),st(A*.74),st(H)],[.0135,.0125,.0115,.0095,.005],W===Y?5:4,S,{tappi:false})}
    // leaves: up from the stalk, over, and down again; each is torn or folded somewhere
    const m=Y?5:2;for(let j=0;j<m;j++){const W=j<2&&i%2===0?X:Y;if(!W)continue;const g=k=>K.hash(seed+i*3.1+j*17.7,k),z=A*(.2+.68*(j+.7*g(1))/m),p=st(z),e=a+(j&1?1.3:-1.3)+1.1*(g(2)-.5),c=cos(e),s_=sin(e),l=.3+.32*g(3),d=[F.tx*c+F.nx*s_,0,F.tz*c+F.nz*s_],lat=[-d[2],.25*(g(4)-.5),d[0]],P=[[0,0],[.22,.16*(1-z/A*.4)],[.52,.12-.16*g(5)],[.78,-.16-.24*g(6)],[.9+.1*g(7),-.42-.38*g(8)]].map(([x,v])=>piu(piu(p,d,x*l),SU,v*l));nastro(W,P,lat,.05+.02*g(9),K.sty(C.TRIM,SECCHI[(i+j)%5].map(v=>v*(.68+.5*g(10)))))}
    if(Y&&s(9)<.75){const p=st(H*.985);for(let k=0;k<5;k++){const e=TAU*k/5+s(10)*6,l=.12+.06*s(11);nastro(Y,[p,piu(p,[cos(e)*.03,l*.6,sin(e)*.03]),piu(p,[cos(e)*.09,l*.85,sin(e)*.09])],[-sin(e),0,cos(e)],.009,K.sty(C.TRIM,[.33,.22,.11]))}}
    if(Y&&i%4===1){const p=st(A*(.52+.1*s(12))),e=a+.3,d=unit([F.tx*cos(e)+F.nx*sin(e),.9,F.tz*cos(e)+F.nz*sin(e)]),c=piu(p,d,.03);giro(Y,c,d,[[.012,0],[.024,.03],[.025,.1],[.018,.16],[0,.19]],8,K.sty(C.TRIM,s(13)<.5?[.5,.3,.04]:[.2,.05,.03]));for(let k=0;k<5;k++){const g=TAU*k/5,x=unit(piu(d,[cos(g)*.8,-.5,sin(g)*.8],.9));nastro(Y,[c,piu(piu(c,d,.08),x,.05),piu(piu(c,d,.06),x,.17)],unit([-sin(g),.1,cos(g)]),.036,K.sty(C.TRIM,[.46,.37,.2]))}}}
  if(fiocco){const c=scegli([[.5,.13,.015],[.3,.025,.018],[.38,.28,.16],[.5,.13,.015]],h(3)),S=K.sty(C.TRIM,c),R=r+.112;if(X)torre(X,F,0,0,y,[[R,lg-.03],[R+.004,lg],[R,lg+.03]],10,S)
    if(Y){const G=gira(F0,u,o,.3*(h(4)-.5)),p=(a,d,z)=>at(G,a,R+d,y+lg+z);for(const s of [-1,1]){piattina(Y,curva([p(0,.012,0),p(s*.07,.05,.055),p(s*.145,.055,.04),p(s*.15,.04,-.02),p(s*.075,.03,-.03),p(0,.014,-.004)],2),unit([G.nx*.2,1,G.nz*.2]),.055,.003,S,{tappi:false});piattina(Y,curva([p(0,.012,-.01),p(s*.05,.03,-.12),p(s*.08,.02,-.24),p(s*.12,.035,-.35)],2),[G.tx,s*.25,G.tz],.05,.003,S,{tappi:false})}giro(Y,p(0,.012,0),[G.nx,0,G.nz],[[.03,-.012],[.033,.008],[.02,.022],[0,.025]],9,S)}}
  if(Y){sporco(Y,K,F,0,0,r+.12,y,seed);foglie(Y,K,F,-.5,.5,-.5,.5,y+.005,6,seed+5,.05);for(let i=0;i<9;i++){const a=TAU*h(50+i),d=.2+.35*h(60+i),e=TAU*h(70+i),p=q(a,d,.006);nastro(Y,[p,piu(p,[cos(e)*.09,.02,sin(e)*.09]),piu(p,[cos(e)*.19,.002,sin(e)*.19])],[-sin(e),0,cos(e)],.035,K.sty(C.TRIM,scegli(SECCHI,h(80+i))))}}
}
mais.piede=[.18,-.18,2,.5];mais.urto={tipo:'covone',what:'paglia',m:9,hold:30}

// ---- bales of straw, .92 x .46 x .36, tied with two strings: one, two or three of them, with a pumpkin on top. M 10n, X 44n, Y 420n
export function fieno({M,X,Y},K,F,u,o,y,{seed=0,n}={}){
  const h=k=>K.hash(seed*2.15+1.3,k),m=n||1+floor(h(1)*3),pos=m===1?[[0,0,0,.2*(h(2)-.5)]]:m===2?[[0,0,0,0],[.06,.02,.35,.5*(h(2)-.5)]]:[[-.47,0,0,.05],[.47,.02,0,-.06],[0,.02,.35,.35*(h(2)-.5)]],W3={M,X,Y};F=gira(F,u,o,0);let cima=.35*(m===1?1:2)
  const stelo=(p,d,l,w,c)=>{const a=unit(croce(d,[.31,.52,.79])),n_=croce(a,d),e=piu(p,d,l),S=K.sty(C.TRIM,[.42,.32,.135].map(v=>v*c));for(const s of [1,-1])piatto(Y,[piu(p,a,-w),piu(p,a,w),e],n_.map(v=>v*s),S)}
  for(const [i,[a,b,z,g]] of pos.entries()){const G=gira(F,a,b,g),k=j=>K.hash(seed+i*9.7,j),S=K.sty(C.STRAW,[.35,.255,.1].map(v=>v*(.84+.3*k(1))),{seed:floor(k(2)*190),g:z?undefined:y}),yy=y+z,sopra=z||m!==3
    if(M)K.box(M,G,-.43,.43,-.2,.2,yy+(z?.012:0),yy+.325,S,'fblrt')
    // the bale: pressed square, but it sags between its ends, bulges between the strings and the strings bite in
    const A=[-.46,-.445,-.3,-.165,-.15,-.135,0,.135,.15,.165,.3,.445,.46],gonfia=[-.03,0,.012,.004,-.012,.004,.016,.004,-.012,.004,.012,0,-.03],R=[[1,-.86],[1,0],[1,.8],[.9,1],[.45,1],[-.45,1],[-.9,1],[-1,.8],[-1,0],[-1,-.86],[-.9,-1],[.9,-1]],q=(j,c)=>{const [e,f]=R[c%12],w=gonfia[j],x=A[j],s=(1-(x/.46)**2)*(sopra?.014:.022);return at(G,x*(1+.012*sin(c*2+i)),e*(.23+w+.004*sin(j*3+c*5+seed)),yy+.175+f*(.175+(f>0?w*.8:0))-(f>0?s*(1-.4*e*e):0)+(z&&f<-.9?-(1-(x/.46)**2)*.01:0))}
    if(X){const P=[],N=[],T=[];for(let j=0;j<A.length;j++){if(!Y&&(j===3||j===5||j===7||j===9))continue;const a_=[],b_=[],t_=[];for(let c=0;c<=12;c++){a_.push(q(j,c));const [e,f]=R[c%12];b_.push(unit([G.nx*e*(abs(e)>.8?1:.12)+G.tx*(j===0?-1:j===12?1:0),f*(abs(f)>.85?1:.1),G.nz*e*(abs(e)>.8?1:.12)+G.tz*(j===0?-1:j===12?1:0)]));t_.push([A[j],c*.115])}P.push(a_);N.push(b_);T.push(t_)}manto(X,P,N,T,S);for(const j of [0,12])piatto(X,Array.from({length:12},(_,c)=>q(j,c)),[G.tx*(j?1:-1),0,G.tz*(j?1:-1)],S)}
    if(Y){const f=K.sty(C.TRIM,k(3)<.6?[.42,.1,.02]:[.04,.13,.25]);for(const j of [4,8])tubo(Y,[9,8,7,6,5,4,3,2,1,0].map(c=>{const p=q(j,c),[e,v]=R[c];return piu(piu(p,[G.nx*Math.sign(e)*(abs(e)>.8?1:0),0,G.nz*Math.sign(e)*(abs(e)>.8?1:0)],.002),SU,v>.9?.002:0)}),.0034,3,f,{tappi:false})
      // the cut faces: ends of straw stand out of them; on the others it lies flat and a few stick up
      for(let j=0;j<190;j++){const s=v=>K.hash(seed+i*31+j*1.7,v),lato=j<80?1:j<110?-1:j<150?2:3,x=(s(1)-.5)*.88,v=(s(2)-.5)*.31,t=lato===3?at(G,x,(s(2)-.5)*.42,yy+.336):abs(lato)===1?at(G,x,lato*.226,yy+.175+v):at(G,(s(3)<.5?-1:1)*.452,(s(2)-.5)*.42,yy+.175+.31*(s(4)-.5)),d=lato===3?[0,.5,0]:abs(lato)===1?[G.nx*lato,0,G.nz*lato]:[G.tx*(s(3)<.5?-1:1),0,G.tz*(s(3)<.5?-1:1)],lungo=j%7===0,l=lungo?.07+.09*s(5):.016+.022*s(5),e=unit([d[0]+(lungo?1.6:.7)*(s(6)-.5),d[1]+(lungo?.9:.6)*(s(7)-.5)-(lungo?.35:0),d[2]+(lungo?1.6:.7)*(s(8)-.5)]);stelo(t,e,l,lungo?.0026:.0034,.6+.75*s(9))}}}
  if(Y){for(let j=0;j<90;j++){const s=q=>K.hash(seed+j*2.3+400,q),a=TAU*s(1),d=.28+(m===3?.85:.5)*sqrt(s(2)),p=at(F,cos(a)*d*1.3,sin(a)*d*.85,y+.006+.012*s(3)),e=TAU*s(4);stelo(p,[cos(e),.12*(s(6)-.3),sin(e)],.06+.12*s(5),.003,.5+.7*s(7))}foglie(Y,K,F,-.7,.7,-.4,.5,y+.006,5,seed+4,.05)}
  if(h(4)<.75)zuccona(W3,K,at(F,.1*(h(5)-.5),0,y+cima-.02),.12+.04*h(6),h(7)<.7?0:2,seed+3,{});if(h(8)<.5&&m<3)zuccona(W3,K,at(F,.62,.12,y),.1,floor(h(9)*6),seed+8,{})
}
fieno.piede=[.62,.26,.5,.5];fieno.urto={tipo:'balla',what:'paglia',m:36,hold:20}

// ---- firewood: split logs of 16 inches in w metres and h high, their ends to o+, under a tarpaulin with stones on it; before it the block with the axe and the
// chips of this afternoon. M 30, X 9 for a log, Y 10 for a log
const SPACCHI=[[.43,.31,.18],[.36,.28,.2],[.27,.245,.22],[.47,.37,.24],[.33,.21,.12]],CORTECCE=[[.09,.07,.055],[.12,.1,.085],[.5,.48,.44],[.07,.05,.04]]
export function catasta({M,X,Y},K,F,u,o,y,{seed=0,w=2.4,h:alta=1.15,ceppo=1}={}){
  const h=k=>K.hash(seed*1.65+7.7,k),D=.205,y0=y+.09,righe=max(2,floor((alta-.09)/.118));F=gira(F,u,o,0);const f=[F.nx,0,F.nz],B=K.sty(L.LUMBER,[.27,.26,.25],{g:y,seed:9}),telone=h(1)<.72
  if(M)K.box(M,F,-w/2+.05,w/2-.05,-D+.02,D-.05,y0-.02,y0+righe*.118-.05,K.sty(C.LOGS,[.55,.55,.55]),'fblrt') // (alone beyond the reach of X: log ends, not a black box)
  if(X){for(const b of [-.12,.12])cassa(X,F,-w/2-.05,w/2+.05,b-.045,b+.045,y-.02,y0,B,.005,'fblrt');for(const s of [-1,1])for(const b of [-.13,.13])cassa(X,F,s*(w/2+.03)-.02,s*(w/2+.03)+.02,b-.045,b+.045,y-.05,y0+righe*.118+.02,B,.004,'fblrt')}
  if(X)for(const s of [-1,1])for(let r=0;r<righe;r++){const e=k=>K.hash(seed+r*7.7+s*3.3,k),a=s*(w/2-.034-.01*e(1)),b=a+s*(.022+.012*e(2)),z=y0+r*.118,m=z+.035+.05*e(3),k=e(4)<.55?K.sty(C.TRIM,scegli(CORTECCE,e(5)).map(v=>v*(.8+.4*e(6)))):K.sty(L.LUMBER,SPACCHI[floor(e(5)*5)].map(v=>v*(.7+.4*e(6))),{seed:floor(e(7)*200)}),u_=(p,q,n)=>piatto(X,[at(F,p[0],-D+.01,p[1]),at(F,p[0],D-.03,p[1]),at(F,q[0],D-.03,q[1]),at(F,q[0],-D+.01,q[1])],unit([F.tx*s*n[0],n[1],F.tz*s*n[0]]),k);u_([a,z],[b,m],[1,-.45]);u_([b,m],[a,z+.114],[1,.45])}
  if(X)for(let r=0;r<righe;r++){let x=-w/2+.03;for(let i=0;x<w/2-.05;i++){const s=k=>K.hash(seed+r*41.3+i*3.7,k),R=.056+.026*s(1),c=x+R,z=y0+r*.118+.056+.012*(s(2)-.5),g=TAU*s(3),v=s(4),n=v<.6?1.5:v<.85?PI:TAU,p=[];x+=R*(v<.85?1.75:1.95)
    if(n<6)p.push(n<2?[0,0]:[R*.35,0].map((e,k)=>k?0:e*0));const m=n<2?4:n<4?5:7;for(let k=0;k<(n>6?m:m+1);k++){const a=g+n*k/m,q=R*(1+.12*(s(5+k)-.5))*(n<2?1.35:1);p.push([cos(a)*q,sin(a)*q])}
    const mx=n<2?cos(g+n/2)*R*.62:n<4?cos(g+n/2)*R*.3:0,my=n<2?sin(g+n/2)*R*.62:n<4?sin(g+n/2)*R*.3:0,O=D-.022+.019*((i*2+r*3)%4)+.004*s(13),L_=p.map(([a,b])=>[c+a-mx,z+b-my]),S=K.sty(L.LUMBER,SPACCHI[floor(s(14)*5)].map(e=>e*(.75+.5*s(15))),{seed:floor(s(16)*200)})
    piatto(X,L_.map(([a,b])=>at(F,a,O,b)),f,S,L_.flatMap(([a,b])=>[(a-c)*.6+s(17)*3,(b-z)*.6+s(18)*3]))
    if(Y){const cor=K.sty(C.TRIM,scegli(CORTECCE,s(19)).map(e=>e*(.8+.4*s(20)))),k_=L_.length;for(let k=0;k<k_;k++){const a=L_[k],b=L_[(k+1)%k_],taglio=n<6&&(k===0||k===k_-1),nn=[b[1]-a[1],a[0]-b[0]],nv=unit([F.tx*nn[0],nn[1],F.tz*nn[0]]);piatto(Y,[at(F,a[0],O-.0005,a[1]),at(F,b[0],O-.0005,b[1]),at(F,b[0],O-.085,b[1]),at(F,a[0],O-.085,a[1])],nv,taglio?S:cor)}}}}
  const top=y0+righe*.118+.02;if(X&&telone){const c=scegli([[.02,.085,.25],[.03,.08,.045],[.17,.12,.075],[.3,.31,.32]],h(2)),S=K.sty(C.TRIM,c),m=9,P=[],N=[],T=[],bordo=[[-D-.06,-.2],[-D-.05,-.03],[-.09,.012],[.09,.014],[D+.05,-.03],[D+.075,-.22]],g=(a,j)=>{const [b,z]=bordo[j],q=.5+.5*sin(a*9+seed+j*1.3);return at(F,a,b+(j===0||j===5?.022*sin(a*13+seed):0),top+z-(j===0||j===5?.05*q:0)+.016*sin(a*6.5+j+seed)+(j===2||j===3?.012*q:0))}
    for(let j=0;j<6;j++){const a_=[],b_=[],t_=[];for(let i=0;i<=m*2;i++){const a=(w/2+.09)*(i/m-1),p=g(a,j),x=piu(g(a+.01,j),g(a-.01,j),-1),v=piu(g(a,min(5,j+1)),g(a,max(0,j-1)),-1);let n=unit([x[1]*v[2]-x[2]*v[1],x[2]*v[0]-x[0]*v[2],x[0]*v[1]-x[1]*v[0]]);if(n[1]<0)n=n.map(e=>-e);a_.push(p);b_.push(n);t_.push([a%1,j*.12])}P.push(a_);N.push(b_);T.push(t_)}manto(X,P,N,T,S)
    if(Y){for(let i=0;i<4;i++){const a=(i-1.5)*w*.27+.15*(h(5+i)-.5),p=at(F,a,.04*(h(10+i)-.5),0);if(h(15+i)<.6)K.blob?.(Y,p[0],top+.01,p[2],.075+.03*h(20+i),.06,K.sty(L.GRANITE,[.42,.41,.39]),seed+i,.18,4,7);else asse(Y,at(F,a-.02,-.2,top+.045),at(F,a+.05,.2,top+.05),SU,.09,.075,K.sty(L.LUMBER,SPACCHI[i]),.012)}foglie(Y,K,F,-w/2,w/2,-.15,.15,top+.03,6,seed+9,.05)}}
  if(ceppo&&X){const p=[w*.28,.72],S=K.sty(C.PALO,[.115,.09,.068],{seed:40}),V=K.sty(L.LUMBER,[.4,.3,.2],{seed:4});torre(X,F,p[0],p[1],y,[[.215,-.02],[.2,.05],[.19,.38]],11,S);torre(X,F,p[0],p[1],y,[[.19,.38],[.182,.388],[0,.388]],11,V);if(M)torre(M,F,p[0],p[1],y,[[.165,0],[.16,.36]],6,S)
    if(Y){const a=at(F,p[0]+.02,p[1],y+.39),d=unit([F.tx*-.62+F.nx*.25,.62,F.tz*-.62+F.nz*.25]),g=smalto(K,[.3,.03,.02],{logoro:.2});asse(Y,piu(a,d,.0),piu(a,d,.8),[F.nx,0,F.nz],.034,.024,K.sty(L.LUMBER,[.5,.38,.22],{seed:8}),.008);const e=unit([F.tx*.62,.62*1,F.tz*.62]),c=piu(a,d,.012);asse(Y,piu(c,e,.07),piu(c,e,-.055),[F.nx,0,F.nz],.075,.03,g,.006);asse(Y,piu(c,e,-.05),piu(c,e,-.095),[F.nx,0,F.nz],.09,.012,nudo(K,[.5,.51,.52],{logoro:.1}),.004)
      for(let i=0;i<26;i++){const s=k=>K.hash(seed+i*1.9+60,k),g=TAU*s(1),r=.24+.4*s(2)**1.4,q=at(F,p[0]+cos(g)*r,p[1]+sin(g)*r,y+.006),e_=TAU*s(3),l=.02+.045*s(4);nastro(Y,[q,piu(q,[cos(e_)*l,.008*s(5),sin(e_)*l])],[-sin(e_),.2*s(6),cos(e_)],.018,K.sty(C.TRIM,SPACCHI[i%5].map(v=>v*1.1)))}sporco(Y,K,F,p[0],p[1],.215,y,seed+2);for(let i=0;i<3;i++){const g=gira(F,p[0]-.45-.17*i,p[1]+.1*(h(30+i)-.5),.5*(h(33+i)-.5));asse(Y,at(g,0,-.2,y+.045),at(g,.01,.2,y+.05),unit([g.tx*.4,1,g.tz*.4]),.1,.08,K.sty(L.LUMBER,SPACCHI[(i+2)%5],{seed:i*31}),.02)}}}
  if(Y){foglie(Y,K,F,-w/2-.1,w/2+.1,.25,.7,y+.006,9,seed+4,.05);mucchio(Y,K,F,0,-D-.02,y,w,9,seed+6);for(let i=0;i<7;i++)ciuffo(Y,K,at(F,-w/2+w*(i+h(40+i))/7,.25,y),.1,.16+.1*h(50+i),6,seed+i*3,[.12,.12,.045],.04)}
}
catasta.piede=[1.2,.24,1.1,.65];catasta.urto={tipo:'mobile',what:'legno',m:420,hold:1500}

// ---- leaf bags of brown paper on the kerb, filled to the top, the rake leans on them; beside them what is still to be done. M 12n, X 130n, Y 480n + 500
const scrittaSacco=(g,W,H)=>{g.clearRect(0,0,W,H);riga(g,'LAWN & LEAF',SANS,W/2,H*.2,W*.94,H*.24,'rgba(28,62,34,.92)');g.strokeStyle='rgba(28,62,34,.9)';g.lineWidth=max(1,W*.014);g.lineJoin='round';disegni[2](g,W/2,H*.62,W*.2);riga(g,'30 GAL · COMPOSTABLE',SANS,W/2,H*.93,W*.9,H*.1,'rgba(28,62,34,.85)')}
// a leaf rake: a the end of its handle, b where it would reach at that length (1.24 m on comes the fan)
export function rastrello_(Y,K,F,a,b,t3=.5){const d=unit(piu(b,a,-1)),c=scegli([[.02,.12,.05],[.45,.12,.015],[.42,.3,.13]],t3),S=K.sty(C.TRIM,c),lg=K.sty(L.LUMBER,[.46,.35,.2],{seed:5}),q=l=>piu(a,d,l),lat=unit([F.tx+d[0]*-.1,0,F.tz+d[2]*-.1]),nn=unit([d[1]*lat[2]-d[2]*lat[1],d[2]*lat[0]-d[0]*lat[2],d[0]*lat[1]-d[1]*lat[0]])
  tubo(Y,[q(0),q(1.18)],.0125,8,lg);tubo(Y,[q(1.1),q(1.24)],[.019,.015],8,S);const m=19,punte=[];for(let i=0;i<m;i++){const t=(i/(m-1)-.5)*2,p=g=>piu(piu(piu(q(1.2),d,.33*g*(1-.13*t*t)),lat,t*.27*g),nn,(g>.8?-.05*(g-.8)*5:0));nastro(Y,[p(.06),p(.5),p(.86),p(1)],lat,.0075,S);punte.push(p(.52))}tubo(Y,punte.filter((_,i)=>i%3===0),.004,4,S)}
export function sacchi({M,X,Y},K,F,u,o,y,{seed=0,n=3,rastrello=1,atl}={}){
  sacchi.piede=[.225*(n-1)+.17,.13,.8,.55]
  const h=k=>K.hash(seed*1.95+2.4,k);F=gira(F,u,o,0);const W3={M,X,Y},carta=[.31,.205,.115]
  for(let i=0;i<n;i++){const s=k=>K.hash(seed+i*6.1,k),G=gira(F,(i-(n-1)/2)*.45+.06*(s(1)-.5),(i%2?.06:-.05)+.05*(s(2)-.5),.5*(s(3)-.5)),H=.74+.13*s(4),chiuso=s(5)<.35,lx=.07*(s(6)-.5),lz=.07*(s(7)-.5),S=K.sty(C.TRIM,carta.map(v=>v*(.88+.22*s(8))),{g:y}),a0=.2,b0=.145
    const f=(t,v,k=0)=>{const c=cos(t),e=sin(t),q=(abs(c)**5+abs(e)**5)**-.2,g=.012*sin(t*2+v*7+seed+i*2)+.016*sin(t*5+v*3+i)+.022*sin(v*PI)-(chiuso&&v>.9?.07*(abs(e)>.4?1.4:0):0);return at(G,c*q*(a0+g+k)+lx*v,e*q*(b0+g+k)+lz*v,y+v*H)}
    const giri=(W,nn,V,k)=>{const P=V.map(v=>Array.from({length:nn+1},(_,j)=>f(TAU*j/nn+PI/4,v,k))),N=V.map(v=>Array.from({length:nn+1},(_,j)=>{const t=TAU*j/nn+PI/4,x=piu(f(t+.05,v),f(t-.05,v),-1),z=piu(f(t,min(1,v+.05)),f(t,max(0,v-.05)),-1);let m=unit([x[1]*z[2]-x[2]*z[1],x[2]*z[0]-x[0]*z[2],x[0]*z[1]-x[1]*z[0]]);const c=at(G,cos(t),sin(t),0);if(m[0]*(c[0]-G.ox)+m[2]*(c[2]-G.oz)<0)m=m.map(e=>-e);return m}));manto(W,P,N,V.map(v=>Array.from({length:nn+1},(_,j)=>[j*.07%1,v*H])),S)}
    if(M)giri(M,4,[0,.94],-.02);if(X)giri(X,12,[0,.12,.45,.8,1],0)
    if(!chiuso&&X){const c=at(G,lx,lz,y+H-.03),V=K.sty(C.CORE,[.38,.21,.08],{seed:floor(s(9)*190)});giro(X,c,SU,[[.185,-.03],[.14,.05],[.06,.085],[0,.09]],9,V);if(Y)for(let j=0;j<20;j++){const g=TAU*s(30+j),r=.16*sqrt(s(50+j));foglia(Y,K,piu(c,[cos(g)*r,.09*(1-(r/.19)**2)+.004,sin(g)*r]),seed+i*50+j,.055,unit([cos(g)*r*4+.6*(s(70+j)-.5),1,sin(g)*r*4+.6*(s(90+j)-.5)]))}}
    else if(Y){const p=v=>at(G,v*.15+lx,lz,y+H+.012);tubo(Y,[p(-1),p(-.3),p(.4),p(1)],[.024,.03,.027,.022],7,S)}
    const r=foglio({atl},'sacco',.27,.34,scrittaSacco,240);if(Y&&r){const P=[],N=[],T=[],dr=F.tx*F.nz-F.tz*F.nx>0,cx=p=>(p[0]-G.ox)*G.tx+(p[2]-G.oz)*G.tz,suv=(x,v)=>{let e=null;for(let j=0;j<12;j++){const p=f(TAU*j/12+PI/4,v),r=f(TAU*(j+1)/12+PI/4,v),u0=cx(p),u1=cx(r);if((x-u0)*(x-u1)<=0&&abs(u1-u0)>1e-5&&(p[0]-G.ox)*G.nx+(p[2]-G.oz)*G.nz>0){const k=(x-u0)/(u1-u0);e=[0,1,2].map(m=>p[m]+(r[m]-p[m])*k)}}return e||f(PI/2,v)},V=[.12,.45,.8],su2=(x,v)=>{const i=v<.45?0:1,k=(v-V[i])/(V[i+1]-V[i]),p=suv(x,V[i]),r=suv(x,V[i+1]);return piu([0,1,2].map(m=>p[m]+(r[m]-p[m])*k),[G.nx,0,G.nz],.006)};for(let b=0;b<=4;b++){const a_=[],n_=[],t_=[];for(let a=0;a<=6;a++){const x=lx*.5+(a/6-.5)*.25,z=.29+.42*b/4,q=su2(x,z);a_.push(q);n_.push([G.nx,.05,G.nz]);const g=a/6;t_.push([dr?r[0]+(r[2]-r[0])*g:r[2]+(r[0]-r[2])*g,(r[1]+(r[3]-r[1])*b/4)*32])}P.push(a_);N.push(n_.map(unit));T.push(t_)}manto(Y,P,N,T,su(S.col))}
    }
  if(rastrello&&Y){ // it leans on the first bag, its fan up, or the wind has thrown it down
    const e=(n>1?-(n-1)/2*.45:0)+.16;rastrello_(Y,K,F,at(F,e+.2,.62,y+.012),at(F,e-.02,.13,y+1.28),h(3))
  }
  if(X&&h(4)<.7)cumulo({X,Y},K,at(F,(n+.4)*.24+.45,.12,y),.5,.26,seed,125)
  if(Y){foglie(Y,K,F,-n*.3-.3,n*.3+.3,-.5,.6,y+.005,12,seed+8,.055);mucchio(Y,K,F,0,-.24,y,n*.45,8,seed+9)}
}
sacchi.piede=[.62,.13,.8,.55];sacchi.urto={tipo:'covone',what:'foglie',m:14,hold:0}

// ---- a writer that turns all that goes through it by a round the axis d through c: the back of a chair, a wheel turned in, a lid that stands open
const croce=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export function storto(W,c,d,a){if(!W)return W;const k=cos(a),s=sin(a),R=v=>{const t=(v[0]*d[0]+v[1]*d[1]+v[2]*d[2])*(1-k),x=croce(d,v);return [0,1,2].map(i=>v[i]*k+x[i]*s+d[i]*t)},Q=Object.create(W);Q.vtx=(p,n,...r)=>W.vtx(piu(c,R(piu(p,c,-1))),R(n),...r);return Q}
// a cloth in checks for blankets and cushions, a tile of the atlas
const SCOZZESI=[['#7d1f1a','#1f2a22','#d9c9a0'],['#24402f','#16202a','#c9a03c'],['#28406a','#7c241d','#e2d9c4'],['#b9852f','#5a2d18','#efe4c8']]
const plaid=(o,i)=>foglio(o,'plaid'+i,.42,.42,(g,W,H)=>{const [a,b,c]=SCOZZESI[i];g.fillStyle=a;g.fillRect(0,0,W,H);g.globalAlpha=.55;g.fillStyle=b;for(const x of [.08,.58]){g.fillRect(W*x,0,W*.24,H);g.fillRect(0,H*x,W,H*.24)}g.globalAlpha=.8;g.fillStyle=c;for(const x of [.02,.2,.52,.7]){g.fillRect(W*x,0,W*.018,H);g.fillRect(0,H*x,W,H*.018)}g.globalAlpha=1},300)
// a blanket laid over an edge: along the path P, w wide on the way lat, folds of a finger; the pattern repeats every .6 m
function coperta(W,P,lat,w,r,seed,K){
  const m=P.length,n=8,L_=[0];for(let j=1;j<m;j++)L_.push(L_[j-1]+hypot(...piu(P[j],P[j-1],-1)));const Q=P.map((p,j)=>unit(croce(lat,unit(piu(P[min(m-1,j+1)],P[max(0,j-1)],-1))))),t=(i,j)=>.013*sin(i*1.9+seed)*(.3+.7*abs(j/(m-1)*2-1))+.004*sin(i*4.1+j*1.3),q=(i,j)=>piu(piu(P[j],lat,(i/n-.5)*w*(1+.05*sin(j+seed))),Q[j],.008+t(i,j))
  const tile=L_[m-1]/ceil(L_[m-1]/.6);let a=0;const passi=ceil(L_[m-1]/.6),pt=[],no=[],uv=[],col=r?su([.5,.5,.5]):K.sty(C.TRIM,[.3,.05,.04])
  for(let c=0;c<passi;c++)for(let b=0;b<2;b++){const G=[],N=[],T=[],z0=c*tile,z1=z0+tile,js=[];for(let j=0;j<m;j++)if(L_[j]>z0-1e-6&&L_[j]<z1+1e-6)js.push(j);if(js.length<2)continue
    for(const j of js){const g=[],h=[],k=[];for(let i=b*n/2;i<=(b+1)*n/2;i++){g.push(q(i,j));const x=piu(q(min(n,i+1),j),q(max(0,i-1),j),-1),y=piu(q(i,min(m-1,j+1)),q(i,max(0,j-1)),-1);let v=unit(croce(x,y));if(v[0]*Q[j][0]+v[1]*Q[j][1]+v[2]*Q[j][2]<0)v=v.map(e=>-e);h.push(v);const f=(i-b*n/2)/(n/2),e=(L_[j]-z0)/tile;k.push(r?[r[0]+(r[2]-r[0])*f,(r[1]+(r[3]-r[1])*e)*32]:[f,e])}G.push(g);N.push(h);T.push(k)}manto(W,G,N,T,col)}
}
const ceil=Math.ceil
// ---- a chair before the house, its front to o+. tipo 0 of planks for the lawn (Adirondack: low, leaning back, arms like tables), 1 a rocker for the porch.
// Painted or grey with age; a mug on the arm, a blanket over the back, a pumpkin on the seat. M 24, X 460, Y 650
const VERNICI=[[.62,.61,.57],[.3,.035,.025],[.03,.12,.07],[.1,.24,.27],[.52,.33,.05],[.05,.1,.2]]
export function sedia({M,X,Y},K,F,u,o,y,{seed=0,tipo,col,atl}={}){
  const h=k=>K.hash(seed*2.45+8.1,k),t=tipo??(h(1)<.6?0:1),grigia=!col&&h(2)<.35,c=col||(t?scegli([VERNICI[0],[.02,.02,.021],[.12,.065,.035],VERNICI[2]],h(3)):scegli(VERNICI,h(3)));F=gira(F,u,o,.16*(h(4)-.5))
  const S=i=>grigia?K.sty(L.LUMBER,scegli(VECCHI,h(5)).map(v=>v*(.85+.3*h(30+i))),{seed:floor(h(50+i)*200)}):K.sty(C.TRIM,c.map(v=>v*(.92+.14*h(30+i)))),q=(a,b,z)=>at(F,a,b,y+z),T=[F.tx,0,F.tz],N=[F.nx,0,F.nz],fe=nudo(K,ZINCO,{logoro:.7}),storia=h(6)
  let cima,schiena,dietro=Y
  if(!t){
    const an=.42,c0=q(0,-.14,.27),gi=W=>storto(W,c0,T.map(v=>-v),(F.tx*F.nz-F.tz*F.nx>0?1:-1)*-an) // (the back: built upright, then leaned)
    if(M){const G=gi(M);asse(M,q(0,.262,.3636),q(0,-.1,.2313),unit([N[0]*-.35,1,N[2]*-.35]),.5,.004,S(0),0,'td');for(const s of [-1,1]){asse(M,q(s*.3,.27,0),q(s*.3,.25,.53),T,.07,.004,S(1),0,'td');asse(M,q(s*.315,.3,.555),q(s*.315,-.33,.555),SU,.1,.004,S(4),0,'td')}for(const i of [-2,0,2]){const a=i*.1,b=i*.122;asse(G,q(a,-.133,.27),q(b,-.133,.24+.72-.045*i*i),N,.075,.004,S(12+i),0,'td')}}
    if(X){for(const s of [-1,1]){asse(X,q(s*.3,.27,0),q(s*.3,.25,.545),T,.095,.024,S(1),.004,'fblrt');asse(X,q(s*.268,.3,.335),q(s*.268,-.52,.035),T,.125,.024,S(2),0);asse(X,q(s*.3,-.3,.12),q(s*.3,-.345,.545),T,.07,.024,S(3),0)
        lastra(storto(X,q(0,0,.555),T,PI/2*(F.tx*F.nz-F.tz*F.nx>0?1:1)),F,[[s*.255,-.36],[s*.245,.2],[s*.235,.3],[s*.27,.345],[s*.36,.345],[s*.395,.3],[s*.385,.1],[s*.345,-.36]].map(p=>s>0?p:p).map(([a,b])=>[a,-b]),-.012,.012,S(4),{b:.004,y:y+.555,vivo:.6})}
      for(let i=0;i<6;i++){const b=.285-.078*i,z=.372-.0285*i;asse(X,q(-.29,b,i?z:z-.016),q(.29,b,i?z:z-.016),i?unit([N[0]*-.35,1,N[2]*-.35]):unit([N[0]*.9,1,N[2]*.9]),i?.072:.06,.02,S(5+i),i<2?.005:0)}
      const G=gi(X);for(let i=-2;i<=2;i++){const w=.047,a=i*.1,b=i*.122,H=.78-.045*i*i;lastra(G,F,[[a-w,0],[a+w,0],[b+w+.004,H-.04],[b+w*.5,H-.008],[b,H],[b-w*.5,H-.008],[b-w-.004,H-.04]],-.143,-.123,S(12+i),{y:y+.24,vivo:.6})}
      for(const z of [.52,.9])asse(G,q(-.29,-.158,z-.03),q(.29,-.158,z-.03),N,.07,.022,S(18),0)}
    if(Y){const G=gi(Y);for(const s of [-1,1]){for(const z of [.2,.3])borchia(Y,q(s*.312,.27-.02*z,z),T.map(v=>v*s),.006,.0025,fe,6);for(const b of [.1,.27])borchia(Y,q(s*.31,b,.567),SU,.0055,.002,fe,6)}for(let i=-2;i<=2;i++)for(const z of [.52,.9])borchia(G,q(i*.1+i*.022*(z-.27)/.78,-.123,z-.03),N,.0055,.002,fe,6);for(let i=1;i<6;i++)for(const s of [-1,1])borchia(Y,q(s*.268,.285-.078*i,.383-.0285*i),SU,.005,.002,fe,6)
      posato(Y,K,F,[[.3,.27,[.012,.047]],[-.3,.27,[.012,.047]]],y,seed,3);for(let i=0;i<5;i++)ciuffo(Y,K,q((i&1?1:-1)*(.29+.06*h(60+i)),.27-.7*h(65+i),0),.06,.1+.07*h(70+i),6,seed+i*4,[.11,.13,.045],.03)}
    cima=[.31,.2,.567];schiena=[[-.113,.56],[-.113,.72],[-.113,.9],[-.114,1.0],[-.133,1.032],[-.16,1.0],[-.176,.88],[-.178,.74]].map(([b,z])=>q(-.04,b,z));dietro=gi(Y)
  }else{
    const lato=s=>[[.4,.055],[.2,.012],[-.05,.0],[-.3,.022],[-.52,.075]].map(([b,z])=>q(s*.25,b,z+.02))
    if(M){K.box(M,F,-.23,.23,-.2,.2,y+.38,y+.41,S(0),'fblrtd');for(const i of [-2,0,2])asse(M,q(i*.058,-.2372,.565),q(i*.058,-.3418,.995),unit([N[0],.24,N[2]]),.033,.003,S(20+i+3),0,'td')}
    if(X){for(const s of [-1,1]){piattina(X,curva(lato(s),1),T,.032,.045,S(1));tubo(X,[q(s*.25,.21,.03),q(s*.25,.22,.42),q(s*.262,.22,.64)],[.018,.022,.017],7,S(2));tubo(X,[q(s*.25,-.22,.02),q(s*.25,-.215,.42),q(s*.235,-.27,.75),q(s*.23,-.37,1.1)],[.017,.022,.02,.016],7,S(3));asse(X,q(s*.275,.29,.655),q(s*.25,-.27,.67),SU,.075,.022,S(4),.006)
        }for(const z of [.2,.27])for(const b of [.215,-.215])tubo(X,[q(-.25,b,z),q(.25,b,z)],.0095,5,S(5),{tappi:false})
      for(let i=0;i<6;i++)asse(X,q(-.265,.215-.08*i,.433-.008*i),q(.265,.215-.08*i,.433-.008*i),SU,.07,.018,S(6+i),i?0:.006);for(const [z,b,l] of [[.53,-.232,.07],[1.045,-.352,.13]])asse(X,q(-.23,b,z),q(.23,b,z),unit([N[0],.28,N[2]]),l,.022,S(13),.005)}
    if(Y)for(let i=0;i<7;i++){const a=(i-3)*.058;asse(Y,q(a,-.236,.56),q(a,-.343,1.0),unit([N[0],.24,N[2]]),.038,.011,S(20+i),.002)}
    cima=[.262,.12,.667];schiena=[[-.215,.52],[-.235,.66],[-.28,.84],[-.322,1.03],[-.352,1.115],[-.385,1.05],[-.35,.86],[-.32,.7]].map(([b,z])=>q(-.03,b,z))
  }
  if(!Y)return
  if(storia<.4)coperta(dietro,curva(schiena,2),T,.36,plaid({atl},floor(h(7)*4)),seed,K)
  if(storia>.3&&storia<.65){const p=q(cima[0]*(h(8)<.5?1:-1),cima[1],cima[2]),e=smalto(K,scegli([[.5,.49,.45],[.06,.12,.22],[.3,.04,.03]],h(9)),{logoro:.03}),a=TAU*h(10);giro(Y,p,SU,[[.034,0],[.04,.006],[.041,.088],[.0385,.092],[.0365,.086],[.036,.07]],14,e);giro(Y,p,SU,[[.0364,.071],[0,.071]],12,K.sty(C.TRIM,[.05,.022,.01]));const d=[cos(a),0,sin(a)];tubo(Y,curva([piu(p,[d[0]*.039,.074,d[2]*.039]),piu(p,[d[0]*.066,.07,d[2]*.066]),piu(p,[d[0]*.068,.036,d[2]*.068]),piu(p,[d[0]*.04,.02,d[2]*.04])],2),.0055,5,e)}
  else if(storia>.65&&storia<.85)zuccona({Y},K,q(.02,t?.02:.08,t?.44:.315),.105,floor(h(11)*3),seed+4,{});else if(storia>.85){const z=t?.443:.33;cassa(Y,gira(F,.0,t?0:.06,.3),-.19,.19,-.17,.17,y+z,y+z+.075,K.sty(C.TRIM,scegli([[.33,.05,.04],[.09,.15,.22],[.4,.27,.08]],h(12))),.03)}
  foglie(Y,K,F,-.25,.25,-.05,.25,y+(t?.445:.36),2,seed+6,.05);foglie(Y,K,F,-.7,.7,-.6,.7,y+.005,t?3:6,seed+7,.055)
}
sedia.piede=[.33,.42,.55,.4];sedia.urto={tipo:'sedia',what:'legno',m:14,hold:0}

// ---- a porch swing: a bench of slats on four chains from the ceiling, alto metres over the boards; cushions, a blanket. u along it, its front to o+
export function dondolo({M,X,Y},K,F,u,o,y,{seed=0,w=1.35,alto=2.45,atl}={}){
  const h=k=>K.hash(seed*3.05+2.2,k),c=scegli([VERNICI[0],[.13,.07,.04],VERNICI[0],[.03,.12,.07]],h(1)),S=i=>K.sty(C.TRIM,c.map(v=>v*(.92+.14*h(20+i)))),q=(a,b,z)=>at(F,a,b,y+z),l=w/2,fe=nudo(K,ZINCO,{logoro:.45}),T=[F.tx,0,F.tz],N=[F.nx,0,F.nz];F=gira(F,u,o,.02*(h(2)-.5))
  if(M){K.box(M,F,-l+.02,l-.02,-.2,.2,y+.41,y+.43,S(0),'fblrtd');for(let i=0;i<4;i++){const z=.56+.115*i,b=-.238-.033*i;asse(M,q(-l+.02,b,z),q(l-.02,b,z),unit([N[0],.28,N[2]]),.07,.004,S(7+i),0,'td')}}
  if(X){for(let i=0;i<5;i++)asse(X,q(-l,.205-.098*i,.452-.007*i),q(l,.205-.098*i,.452-.007*i),SU,.085,.02,S(1+i),i?0:.006);for(let i=0;i<4;i++){const z=.56+.115*i,b=-.238-.033*i;asse(X,q(-l,b,z),q(l,b,z),unit([N[0],.28,N[2]]),i===3?.105:.085,.019,S(7+i),i===3?.006:0)}
    for(const s of [-1,1]){asse(X,q(s*(l-.05),.26,.425),q(s*(l-.05),-.3,.385),SU,.05,.05,S(12),0);asse(X,q(s*(l-.05),-.235,.42),q(s*(l-.05),-.375,.96),T,.055,.035,S(13),0);asse(X,q(s*(l-.045),.27,.7),q(s*(l-.045),-.3,.69),SU,.075,.024,S(14),.006);asse(X,q(s*(l-.05),.2,.43),q(s*(l-.05),.2,.69),T,.05,.035,S(15),0)
      asse(X,q(-l*.0+s*(l-.02),0,alto-.06),q(s*(l-.12),0,alto-.06),SU,.09,.1,K.sty(C.TRIM,[.6,.59,.55]),0)}}
  if(Y)for(const s of [-1,1]){const a=s*(l-.005),g=q(a,-.02,1.34),t=q(a,-.02,alto-.09),tratto=(p,e,n)=>{for(let i=0;i<n;i++){const f=i/n,k=(i+1)/n,x=[0,1,2].map(j=>p[j]+(e[j]-p[j])*(f-.12/n)),z=[0,1,2].map(j=>p[j]+(e[j]-p[j])*(k+.12/n));const d=unit(piu(z,x,-1)),la=i&1?T:unit(croce(d,T));for(const w_ of [-1,1])tubo(Y,[piu(x,d,.0),piu(piu(x,piu(z,x,-1),.5),la,w_*.0075),z],.0026,3,fe,{tappi:false})}};tratto(q(a,.25,.44),g,16);tratto(q(a,-.3,.69),g,14);tratto(g,t,20);bullone(Y,q(a,.25,.42),T.map(v=>v*s),.012,.008,fe)}
  if(Y){const f=scegli([[.33,.05,.04],[.09,.15,.22],[.42,.3,.1],[.5,.47,.4]],h(3)),p=K.sty(C.TRIM,f);cassa(Y,F,-l+.09,l-.09,-.18,.24,y+.462,y+.53,p,.026);for(const s of h(4)<.6?[-1,1]:[1]){const G=gira(F,s*(l-.27),0,s*-.35),i=floor(h(5+s)*5),k=.16*(h(6+s)-.5);guanciale(Y,at(G,0,-.13,y+.72),[G.nx,.36,G.nz],unit([G.tx*k,1,G.tz*k]),.42,.4,.15,K.sty(C.TRIM,[[.5,.2,.03],[.5,.47,.4]][i]||[.4,.1,.05]),i>1?plaid({atl},i-2):null)}
    if(h(8)<.6)coperta(Y,curva([[-.2,.55],[-.235,.7],[-.29,.88],[-.345,.98],[-.38,.93],[-.36,.75]].map(([b,z])=>q(-l*.45,b,z)),2),T,.4,plaid({atl},floor(h(9)*4)),seed,K);foglie(Y,K,F,-l,l,-.6,.6,y+.005,4,seed+3,.05)}
}
dondolo.piede=[.68,.26,.4,.25]

// ---- a hook of iron rod in the lawn with a feeder on each arm: a little house of cedar full of seed, a cage of suet or a tube; under it what the birds have
// thrown out. One of them is there. M 12, X 180, Y 1300
export function uccello(W,K,p,a,s,tipo){ // about 20 cm of a cardinal (0), 13 of a chickadee (1), 27 of a jay (2); a: the way it looks
  const k=[1,.62,1.2][tipo],d=[cos(a),0,sin(a)],l=[-d[2],0,d[0]],B=[[.33,.02,.015],[.24,.235,.21],[.07,.16,.34]][tipo],T=[[.3,.02,.015],[.012,.012,.013],[.06,.14,.36]][tipo],V=[[.3,.03,.02],[.5,.47,.4],[.45,.45,.44]][tipo],S=c=>K.sty(C.TRIM,c),q=(x,z,e=0)=>piu(piu(piu(p,d,x*k),SU,z*k),l,e*k),as=unit(piu(d.map(v=>v*.62),SU,.78))
  giro(W,q(-.028,.022),as,[[0,-.012],[.022,0],[.034,.026],[.036,.05],[.029,.076],[.021,.09]],10,S(B));giro(W,q(.012,.034),unit(piu(d,SU,.55)),[[0,.03],[.02,.026],[.028,.012],[.03,0]],9,S(V));giro(W,q(.029,.095),SU,[[0,-.024],[.019,-.014],[.0235,0],[.019,.013],[0,.022]],9,S(T))
  if(tipo!==1)giro(W,q(.021,.112),unit(piu(d.map(v=>-v*.55),SU,.85)),[[.012,0],[.008,.018],[0,.034]],6,S(T));giro(W,q(.05,.094),unit(piu(d,SU,-.12)),[[.0075,0],[0,tipo===0?.019:.014]],6,S(tipo===0?[.5,.14,.02]:[.02,.02,.021]))
  for(const e of [-1,1]){borchia(W,q(.041,.1,e*.0155),unit(piu(l.map(v=>v*e),d,.5)),.0036,.002,S([.006,.006,.006]),6);nastro(W,[q(.012,.066,e*.034),q(-.03,.046,e*.036),q(-.085,.014,e*.012)],unit(piu(SU,l,e*.5)),.036*k,S(B.map(v=>v*.72)));tubo(W,[q(-.004,.028,e*.01),q(.006,.0,e*.011)],.0022*k,4,S([.05,.035,.025]))}
  nastro(W,[q(-.045,.03),q(-.1,-.004),q(-.155,-.03)],l,.024*k,S(B.map(v=>v*.8)))
}
export function mangiatoia({M,X,Y},K,F,u,o,y,{seed=0}={}){
  const h=k=>K.hash(seed*1.95+9.2,k),fe=nudo(K,[.025,.026,.028],{logoro:.35}),A=2.05,q=(a,b,z)=>at(F,a,b,y+z);F=gira(F,u,o,.6*(h(1)-.5));const cedro=i=>K.sty(L.LUMBER,[.3,.19,.1].map(v=>v*(.8+.4*h(20+i))),{seed:floor(h(30+i)*200)}),lx=.03*(h(2)-.5)
  const br=s=>curva([[0,A-.42],[s*.03,A-.2],[s*.13,A-.015],[s*.25,A-.03],[s*.29,A-.12],[s*.27,A-.17]].map(([a,z])=>q(a+lx*z,0,z)),Y?4:3)
  if(M)tubo(M,[q(0,0,0),q(lx*(A-.32),0,A-.32)],.0055,3,fe);if(X){tubo(X,[q(0,0,-.05),q(lx*A,0,A-.3)],.0078,6,fe);for(const s of [-1,1])tubo(X,br(s),.0065,5,fe)}
  if(X){ // the little house on the left arm, a tube or a cage on the right
    const G=gira(F,-.27+lx*A,0,.5*(h(3)-.5)),z=y+A-.62;cassa(X,G,-.125,.125,-.1,.1,z,z+.018,cedro(1),.003);for(const s of [-1,1]){lastra(X,{...G,ox:G.ox,oz:G.oz},[[s*.09-.007,.018],[s*.09+.007,.018],[s*.09+.007,.2],[s*.09-.007,.2]],-.05,.05,cedro(2),{y:z});asse(X,at(G,-.15,s*.062,z+.222),at(G,.15,s*.062,z+.222),unit([G.nx*s*.62,1,G.nz*s*.62]),.155,.012,cedro(3+s),.002)}
    K.box(X,G,-.082,.082,-.032,.032,z+.018,z+.15,K.sty(C.GRAVEL,[.25,.16,.07],{seed:3}),'fbt')
    if(Y){const v=K.sty(C.GLASS,[.3,.3,.28]);for(const s of [-1,1]){piatto(Y,[at(G,-.083,s*.036,z+.03),at(G,.083,s*.036,z+.03),at(G,.083,s*.046,z+.195),at(G,-.083,s*.046,z+.195)],[G.nx*s,0,G.nz*s],K.sty(C.TRIM,[.33,.24,.13]));asse(Y,at(G,-.125,s*.095,z+.026),at(G,.125,s*.095,z+.026),SU,.012,.018,cedro(6),.002)}for(const s of [-1,1])tubo(Y,[at(G,s*.1,0,z+.24),q(-.27+lx*A,0,A-.165)],.0022,4,fe);uccello(Y,K,at(G,.06,.098,z+.034),atan2(-G.nz*.5+G.tz*.8,-G.nx*.5+G.tx*.8),seed,floor(h(4)*3))
      for(let i=0;i<14;i++){const p=at(G,-.1+.2*h(100+i),(h(120+i)<.5?-1:1)*(.045+.04*h(140+i)),z+.02);borchia(Y,p,SU,.0045,.003,K.sty(C.TRIM,i%3?[.05,.045,.04]:[.42,.36,.24]),5)}
      const R=[.27+lx*A,0];if(h(5)<.5){const c=q(R[0],0,A-.62);giro(Y,c,SU,[[0,-.01],[.034,0],[.034,.06],[.0325,.062]],12,smalto(K,[.03,.1,.05],{logoro:.1}));giro(Y,c,SU,[[.0315,.06],[.0315,.29]],12,K.sty(C.GRAVEL,[.23,.17,.08],{seed:7}));giro(Y,c,SU,[[.06,.288],[.058,.296],[.034,.33],[.012,.352],[0,.355]],12,smalto(K,[.03,.1,.05],{logoro:.1}));for(const z_ of [.1,.2])for(const s of [-1,1]){tubo(Y,[q(R[0]+s*.03,0,A-.62+z_),q(R[0]+s*.085,0,A-.62+z_)],.004,5,cedro(7))}tubo(Y,[q(R[0],0,A-.27),q(R[0],0,A-.17)],.002,4,fe);if(h(6)<.6)uccello(Y,K,q(R[0]+.065,0,A-.516),PI*h(7)*2,seed+1,1)}
      else{const g=gira(F,R[0],0,.7*h(7)),z_=y+A-.36;cassa(Y,g,-.052,.052,-.02,.02,z_,z_+.11,K.sty(C.TRIM,[.5,.43,.3]),.004);for(let i=0;i<=5;i++){const a=-.06+.024*i;for(const s of [-1,1])tubo(Y,[at(g,a,s*.028,z_-.008),at(g,a,s*.028,z_+.13)],.0016,3,smalto(K,[.02,.12,.05],{logoro:.1}),{tappi:false})}for(let i=0;i<=5;i++)for(const s of [-1,1])tubo(Y,[at(g,-.06,s*.028,z_-.008+.0276*i),at(g,.06,s*.028,z_-.008+.0276*i)],.0016,3,smalto(K,[.02,.12,.05],{logoro:.1}),{tappi:false});tubo(Y,[at(g,0,0,z_+.13),q(R[0],0,A-.165)],.002,4,fe)}}}
  if(X){tubo(X,[q(-.09,0,.14),q(.09,0,.14)],.006,5,fe);for(const s of [-1,1])tubo(X,[q(s*.09,0,.14),q(s*.095,0,-.05)],.006,5,fe)}
  if(Y){for(let i=0;i<22;i++){const a=TAU*h(200+i),r=.42*sqrt(h(230+i)),p=q(-.18+cos(a)*r,sin(a)*r*.8,.004);borchia(Y,p,SU,.008,.004,K.sty(C.TRIM,i%3?[.045,.04,.035]:[.36,.3,.2]),5)}foglie(Y,K,F,-.7,.7,-.5,.5,y+.005,5,seed+3,.055);for(let i=0;i<4;i++)ciuffo(Y,K,q(.05*(h(80+i)-.5),.05*(h(85+i)-.5),0),.05,.13+.06*h(90+i),7,seed+i,[.11,.14,.045],.03)}
}
mangiatoia.piede=[.1,-.1,.4,.25];mangiatoia.urto={tipo:'palo',what:'ferro',m:4,hold:0}

// ---- wheels, for what is pulled: a tyre with a dished steel rim, its axle along lat (unit), c its middle, r half its height. 16 sided near, 26 close
function ruota({M,X,Y},K,c,lat,r,w,seed=0){const g=K.sty(C.TRIM,[.021,.021,.022]),s=smalto(K,[.46,.46,.45],{logoro:.3}),k=.6;if(M)giro(M,c,lat,[[0,-w*.3],[r*.93,-w*.3],[r*.93,w*.3],[r*.62,w*.3],[r*.56,-w*.08],[0,-w*.08]],8,g)
  if(X)giro(X,c,lat,[[r*k,-w*.44],[r*.95,-w*.45],[r,-w*.28],[r,w*.28],[r*.95,w*.45],[r*k,w*.42],[r*k-.004,w*.415],[r*.47,w*.12],[r*.36,w*.2],[0,w*.22]].map((p,i)=>i>5?[...p,s]:p),14,g)
  if(Y){const [a,b]=[unit(croce(lat,SU)),SU];for(let i=0;i<5;i++){const t=TAU*(i/5+K.hash(seed,3)),d=[0,1,2].map(j=>a[j]*cos(t)+b[j]*sin(t));bullone(Y,piu(piu(c,d,r*.29),lat,w*.215),lat,r*.036,.012,nudo(K,ZINCO,{logoro:.5}),6,false)}giro(Y,piu(c,lat,w*.24),lat,[[r*.115,0],[r*.11,.02],[r*.05,.03],[0,.031]],10,nudo(K,[.5,.51,.52],{logoro:.25}))
    for(let i=0;i<22;i++){const t=TAU*i/22,d=[0,1,2].map(j=>a[j]*cos(t)+b[j]*sin(t)),e=[0,1,2].map(j=>-a[j]*sin(t)+b[j]*cos(t));for(const z of [-1,1]){const p=piu(piu(c,d,r+.0012),lat,z*w*.17);piatto(Y,[piu(piu(p,lat,-w*.12),e,-r*.105),piu(piu(p,lat,w*.12),e,-r*.105),piu(piu(p,lat,w*.12),e,r*.105),piu(piu(p,lat,-w*.12),e,r*.105)],d,K.sty(C.TRIM,[.034,.034,.034]))}}}}
// where the ground lies under a point of F, if the caller's K knows it (what stands on wheels adapts to the lawn)
const PUMPKINS=(g,W,H)=>{g.fillStyle='#e9e2cc';g.fillRect(0,0,W,H);riga(g,'PUMPKINS',SLAB,W/2,H*.27,W*.9,H*.36,'#c4560f');riga(g,'$5 EACH · BIG ONES $8',SANS,W/2,H*.58,W*.88,H*.16,'#2a2017');riga(g,'pay in the box · thank you!',LAVAGNA,W/2,H*.8,W*.8,H*.17,'#2a2017');usura(g,W,H,1.2,4)}
// ---- a utility trailer, 1.5 x 2.45 m of planks on angle iron, its tongue to u+. carico: 0 pumpkins and straw for sale with a box for the money, 1 a load of
// brush and leaves, 2 empty but for a spade and what blew in. M 90, X 560, Y 2400
export function rimorchio(W3,K,F,u,o,y,{seed=0,carico,atl}={}){
  const {M,X,Y}=W3,h=k=>K.hash(seed*2.65+4.4,k),tipo=carico??floor(h(1)*3),fe=smalto(K,scegli([[.025,.026,.028],[.2,.03,.02],[.03,.07,.05]],h(2)),{logoro:.4,seed}),zi=nudo(K,ZINCO,{logoro:.3}),l=1.22,w=.76,z=.5,q=(a,b,c)=>at(F,a,b,y+c),T=[F.tx,0,F.tz],N=[F.nx,0,F.nz];F=gira(F,u-.2,o,0);const legno=i=>K.sty(L.LUMBER,[.27,.24,.21].map(v=>v*(.75+.5*h(20+i))),{seed:floor(h(30+i)*200)})
  if(M){K.box(M,F,-l+.02,l-.02,-w+.02,w-.02,y+z-.035,y+z-.012,legno(0),'fblrtd');for(const s of [-1,1])scatola(M,F,-l+.02,l-.02,s*(w-.02)-.006,s*(w-.02)+.006,y+z+.3,y+z+.33,fe,'fbtd')}
  for(const s of [-1,1])ruota(W3,K,q(-.12,s*(w+.15),.315),N.map(v=>v*s),.315,.19,seed+s)
  if(X){for(let i=0;i<8;i++){const b=-w+.1+(2*w-.2)*i/7;asse(X,q(-l+.01+.012*h(50+i),b,z),q(l-.01,b,z),SU,(2*w-.2)/7-.008,.032,legno(1+i),0,'tdfblr')}
    for(const s of [-1,1]){asse(X,q(-l,s*w,z-.02),q(l,s*w,z-.02),N,.075,.02,fe,.003);asse(X,q(-l,s*w,z+.315),q(l,s*w,z+.315),N,.035,.035,fe,.004);for(const a of [-l+.02,-.42,.42,l-.02])asse(X,q(a,s*(w+.004),z-.05),q(a,s*(w+.004),z+.31),N,.045,.018,fe,0)
      // mudguard: a strip of plate bent over the wheel
      piattina(X,curva([[-.56,.44],[-.5,.62],[-.34,.725],[-.12,.745],[.1,.725],[.26,.62],[.32,.44]].map(([a,c])=>q(a,s*(w+.15),c)),1),N,.235,.006,fe,{tappi:true});asse(X,q(-.12,s*(w-.04),.315),q(-.12,s*(w+.06),.315),T,.06,.06,fe,0)}
    asse(X,q(l,-w,z-.02),q(l,w,z-.02),T,.075,.02,fe,.003);asse(X,q(l,-w,z+.315),q(l,w,z+.315),T,.035,.035,fe,.004);asse(X,q(-l,-w,z-.02),q(-l,w,z-.02),T,.09,.02,fe,.003);asse(X,q(-.12,-w,.33),q(-.12,w,.33),SU,.055,.055,fe,0)
    for(const s of [-1,1])asse(X,q(l-.4,s*(w-.06),z-.1),q(l+1.02,s*.035,z-.1),SU,.05,.075,fe,.004);const G=gira(F,l+1.14,0,0);cassa(X,G,-.15,.12,-.034,.034,y+z-.11,y+z-.045,zi,.012);tubo(X,[q(l+.86,.0,.02),q(l+.86,0,z+.18)],.024,9,zi);torre(X,F,l+.86,0,y,[[.07,0],[.07,.012],[.026,.03]],10,zi)}
  if(Y){const G=gira(F,l+1.14,0,0);tubo(Y,[q(l+.86,0,z+.17),q(l+.86,.0,z+.21),q(l+.86,.12,z+.21),q(l+.86,.12,z+.28)],.008,6,zi);piattina(Y,[at(G,-.12,0,y+z-.035),at(G,-.02,0,y+z-.028),at(G,.04,0,y+z-.0)],[G.nx,0,G.nz],.03,.008,zi);for(const s of [-1,1])catena(Y,q(l+.72,s*.09,z-.13),q(l+1.02,s*.03,z-.14),.16,.0055,zi,16,4);tubo(Y,curva([q(l+.3,.35,z-.09),q(l+.7,.12,z-.17),q(l+1.0,.0,z-.13),q(l+1.3,.05,z-.3),q(l+1.36,.06,z-.36)],2),.0065,5,K.sty(C.TRIM,[.02,.02,.02]))
    for(const s of [-1,1]){const r=smalto(K,[.36,.012,.01],{logoro:0}),e=gira(F,-l,s*(w-.12),0);cassa(Y,e,-.047,-.012,-.055,.055,y+z-.065,y+z+.015,r,.006);for(const a of [-l+.02,-.42,.42,l-.02])for(const c of [z-.03,z+.02])bullone(Y,q(a,s*(w+.013),c),N.map(v=>v*s),.0105,.008,zi)
      cassa(Y,gira(F,l-.25,s*(w+.012),0),-.05,.05,s>0?0:-.006,s>0?.006:0,y+z-.045,y+z-.005,K.sty(C.TRIM,[.62,.24,.02]),.001)}
    const t=foglio({atl},'targa'+floor(h(3)*4),.3,.15,(g,W,H)=>{g.fillStyle='#d9b64a';g.fillRect(0,0,W,H);g.strokeStyle='#1c2a4a';g.lineWidth=H*.05;g.strokeRect(H*.05,H*.05,W-H*.1,H*.9);riga(g,'TRAILER',SANS,W/2,H*.17,W*.5,H*.16,'#1c2a4a');riga(g,'B'+(floor(h(4)*9)+1)+floor(h(5)*9)+' '+(100+floor(h(6)*899)),FAT,W/2,H*.57,W*.86,H*.52,'#1c2a4a')});quadro(Y,q(-l-.0145,.32,z-.05),T.map(v=>-v),SU,.3,.15,t)
    for(const s of [-1,1])for(const a of [-.4,.16]){asse(Y,q(-.12+a+(a<0?-.07:.07)*0,s*(w+.15)-.11,.045),q(-.12+a,s*(w+.15)+.11,.045),SU,.12,.085,legno(12),.004)}
    foglie(Y,K,F,-l,l,-w,w,y+z+.018,10,seed+3,.055);foglie(Y,K,F,-1.6,2.6,-1.2,1.2,y+.006,14,seed+5,.055);for(let i=0;i<9;i++)ciuffo(Y,K,q(-1+2*h(60+i),(i&1?1:-1)*(w+.1+.2*h(70+i)),0),.07,.13+.09*h(80+i),6,seed+i,[.11,.13,.045],.04)}
  const y1=y+z+.016
  if(tipo===0){fieno({M,X,Y},K,F,-.62,-.32,y1,{seed:seed+2,n:1});const Z=[[.1,-.35,.17,0],[.45,-.28,.16,1],[.78,-.38,.17,0],[.28,.08,.13,2],[.62,.1,.16,0],[.95,.05,.1,5],[-.1,.3,.17,4],[.25,.42,.15,0],[.72,.47,.17,3],[1.0,.44,.1,5],[-.45,.4,.16,1],[-.85,.42,.14,0]];for(const [i,[a,b,r,t]] of Z.entries())if(h(100+i)<.86)zuccona(W3,K,at(F,a+.05*(h(110+i)-.5),b+.05*(h(120+i)-.5),y1-.003),r*(.88+.2*h(130+i)),t,seed+i*3.7,{carico:1})
    const r=foglio({atl},'zucche5',.86,.41,PUMPKINS,340);if(X){cassa(X,F,.36,1.2,w+.026,w+.04,y+z-.33,y+z+.07,K.sty(C.TRIM,[.62,.59,.5]),.002);quadro(X,q(.78,w+.0515,z-.13),N,SU,.82,.38,r)}
    if(Y){const G=gira(F,-.88,w+.075,0),S=K.sty(C.TRIM,[.03,.1,.05]);cassa(Y,G,-.1,.1,-.055,.055,y+z+.07,y+z+.24,S,.006);cassa(Y,G,-.045,.045,-.006,.006,y+z+.2405,y+z+.2425,K.sty(C.DARK,[.01,.01,.01]),0,'t');quadro(Y,at(G,0,.0582,y+z+.15),N,SU,.17,.075,foglio({atl},'cassa',.17,.075,(g,W,H)=>{g.clearRect(0,0,W,H);riga(g,'HONOR BOX',SLAB,W/2,H*.5,W*.92,H*.6,'#efe8d0')},420),su(S.col));for(const a of [.45,1.11])tubo(Y,[q(a,w+.043,z+.05),q(a,w+.03,z+.2),q(a,w+.0,z+.335),q(a,w-.022,z+.325)],.0022,4,zi)}}
  else if(tipo===1){for(const [a,b,r,e] of [[-.58,-.06,.6,.4],[.42,.05,.63,.5]])cumulo({X,Y},K,at(F,a,b,y1),r,e,seed+a*9,95)
    if(Y){
      for(let i=0;i<9;i++){const a=-1+2*h(360+i),b=-.4+.8*h(370+i),e=TAU*h(380+i),p0=at(F,a,b,y1+.2),v=[cos(e)*.5,.35+.3*h(390+i),sin(e)*.5],B=K.sty(C.TRIM,[.1,.075,.055].map(c=>c*(.7+.7*h(400+i)))),c=curva([p0,piu(p0,v,.7),piu(p0,[v[0]*1.7,v[1]*1.15,v[2]*1.7]),piu(p0,[v[0]*2.3,v[1]*1.35,v[2]*2.3])],1);tubo(Y,c,c.map((_,j)=>.014*(1-j/c.length*.8)),5,B,{tappi:false});for(let j=2;j<c.length;j+=2){const d=unit([cos(e+(j&2?1:-1)),.7,sin(e+(j&2?1:-1))]);tubo(Y,[c[j],piu(c[j],d,.16),piu(piu(c[j],d,.28),SU,.05)],[.006,.004,.002],4,B,{tappi:false})}}}}
  else if(Y){const a=q(-.7,.35,z+.03),b=q(.45,.5,z+.05),d=unit(piu(b,a,-1)),V=smalto(K,[.09,.095,.1],{logoro:.5});tubo(Y,[a,b],.016,8,legno(16));piattina(Y,[piu(a,d,.02),piu(a,d,-.1),piu(piu(a,d,-.3),SU,.0),piu(piu(a,d,-.36),SU,.012)],unit([-d[2],0,d[0]]),.21,.005,V);const s=q(.2,-.3,z+.016);cassa(Y,gira(F,.2,-.3,.4),-.19,.19,-.13,.13,s[1],s[1]+.27,K.sty(C.TRIM,[.03,.09,.2]),.02);mucchio(Y,K,F,0,-w+.05,y1,2.2,14,seed+9,1)}
}
rimorchio.piede=[1.25,.95,.6,.55];rimorchio.urto={tipo:'rimorchio',what:'ferro',m:320,hold:60}

// ---- a boat laid up for the winter beside the house: 5.5 m of hull on its trailer, the bow to u+, wrapped tight in white film over a ridge (or under a
// tan or blue tarpaulin with cords), the motor tilted up behind. M 230, X 1100, Y 1700
const NOMI_BARCHE=['LAKE EFFECT','REEL TIME','SECOND WIND','KNOT TODAY','MISS BEHAVIN','LAZY DAYS']
export function barca(W3,K,F,u,o,y,{seed=0,atl,telo:t_}={}){
  const {M,X,Y}=W3,h=k=>K.hash(seed*2.95+1.7,k),t=t_??(h(1)<.6?0:1),l=2.62+.25*h(2),scafo=scegli([[.62,.62,.6],[.03,.07,.17],[.27,.03,.025],[.62,.62,.6]],h(3)),fascia=scegli([[.05,.12,.3],[.55,.54,.5],[.55,.54,.5],[.3,.03,.03]],h(3)),zi=nudo(K,[.4,.41,.415],{logoro:.25}),q=(a,b,c)=>at(F,a,b,y+c),T=[F.tx,0,F.tz],N=[F.nx,0,F.nz];F=gira(F,u-.35,o,0)
  // the hull at s 0 stern .. 1 bow: half beam at the rail, at the chine, height of keel, chine, rail
  const mezzo=s=>1.06*(s<.45?.94+.06*sin(s/.45*PI/2):cos((s-.45)/.55*PI/2)**.72),chiglia=s=>.6+.95*max(0,s-.62)**2*3.1,bordo_=s=>1.3+.24*s*s,cresta=s=>bordo_(s)+(t?.32:.5)*(1-.62*max(0,s-.25)/.75)*(s<.02?.82:1)
  const P=(s,k)=>{const a=-l+2*l*s,b=max(.012,mezzo(s)),kl=min(chiglia(s),bordo_(s)-.03),gn=bordo_(s),ch=kl+(gn-kl)*.36;return [[0,kl],[b*.42,kl+(ch-kl)*.52],[b*.84,ch],[b*.86,ch+.022],[b*.955,ch+(gn-ch)*.55],[b,gn]][k].concat(a)}
  const nm=(f,i,j,s)=>{const e=.012,x=piu(f(i+e,j),f(i-e,j),-1),v=piu(f(i,j+.05),f(i,j-.05),-1);let n=unit(croce(x,v));const w=n[0]*N[0]+n[2]*N[2];if(w*s<0||abs(w)<1e-3&&n[1]<0)n=n.map(c=>-c);return n}
  const S=K.sty(C.TRIM,scafo),film=K.sty(C.TRIM,t?scegli([[.3,.24,.16],[.03,.09,.24],[.08,.1,.09]],h(4)):[.66,.67,.67])
  for(const lato of [-1,1]){
    const hu=(s,k)=>{const i=max(0,min(4.999,k)),a=floor(i),f=i-a,p=P(max(0,min(1,s)),a),r=P(max(0,min(1,s)),a+1);return q(p[2],lato*(p[0]+(r[0]-p[0])*f),p[1]+(r[1]-p[1])*f)}
    const rete=(W,m,S_,d=0)=>{for(const [k0,k1] of [[0,2],[2,3],[3,5]]){const Z=[],B=[],U=[];for(let k=k0;k<=k1;k++){const a=[],b=[],c=[];for(let i=0;i<=m;i++){const s=(i/m)**.9;const n=nm(hu,s,k===k0?k+.4:k===k1?k-.4:k,lato);a.push(piu(hu(s,k),n,d));b.push(n);c.push([2*l*s,k*.2])}Z.push(a);B.push(b);U.push(c)}manto(W,Z,B,U,k0===2?K.sty(C.TRIM,fascia):S_)}}
    if(M)rete(M,5,S,-.03);if(X)rete(X,18,S)
    // the cover: from the rail up to the ridge, drawn in between the ribs beneath it; it reaches a hand below the rail
    const co=(s,k)=>{const f=max(0,min(1,k/4)),b=mezzo(s),z0=bordo_(s)-.1,z1=cresta(s),bb=max(.03,b+.018),costa=abs(sin(s*PI*4.5)),x=bb*(1-f)**(t?.8:.92)*(f<.12?1:1),z=z0+(z1-z0)*(f<.14?f/.14*.12:.12+(f-.14)/.86*.88),v=(t?.05:.028)*sin(PI*f)*(1-costa);return q(-l-.03+(2*l+.07)*s,lato*max(0,x-(v*.4)),z-v)}
    const tela=(W,m,d)=>{const Z=[],B=[],U=[];for(let k=0;k<=5;k++){const a=[],b=[],c=[],kk=[0,.56,1.4,2.4,3.4,4][k];for(let i=0;i<=m;i++){const s=i/m;let n=nm(co,max(.012,min(.985,s)),k===0?.3:k===5?3.7:kk,lato);if(k===5)n=unit(piu(n,SU,.9));a.push(piu(co(s,kk),n,d));b.push(n);c.push([(2*l*s)%8,kk*.3])}Z.push(a);B.push(b);U.push(c)}manto(W,Z,B,U,film)}
    if(M)tela(M,4,-.03);if(X)tela(X,27,.004)
    if(Y){ // the rail in black rubber, the strap that holds the film, the seams
      tubo(Y,Array.from({length:20},(_,i)=>{const s=i/19,p=P(s,5);return q(p[2],lato*(p[0]+.012),p[1]-.125)}),.013,6,K.sty(C.TRIM,[.03,.03,.032]));if(t)for(let i=1;i<9;i++){const s=i/9.5,a=co(s,0),b=P(s,2),c=q(b[2],lato*b[0]*.98,b[1]);borchia(Y,piu(a,SU,.02),N.map(v=>v*lato),.012,.004,zi,8);tubo(Y,[piu(a,N,lato*.006),c],.0035,3,K.sty(C.TRIM,[.5,.5,.46]))}
      else for(const s of [.24,.5,.76]){const L_=[];for(let k=0;k<=8;k++)L_.push(piu(co(s,k/2),nm(co,s,max(.3,min(3.7,k/2)),lato),.0065));piattina(Y,L_,T,.055,.0015,K.sty(C.TRIM,[.7,.71,.71]),{tappi:false})}}
  }
  // the transom, the motor on it, the name
  const spec=[[0,chiglia(0)],[P(0,2)[0],P(0,2)[1]],[P(0,5)[0],1.3],[-P(0,5)[0],1.3],[-P(0,2)[0],P(0,2)[1]]],m=T.map(v=>-v);if(M)piatto(M,spec.map(([b,c])=>q(-l+.03,b*.96,c)),m,S);if(X){piatto(X,spec.map(([b,c])=>q(-l,b,c)),m,S);const Z=[[-mezzo(0)-.018,1.2],[mezzo(0)+.018,1.2],[mezzo(0)*.8,1.36],[0,cresta(0)],[-mezzo(0)*.8,1.36]];piatto(X,Z.map(([b,c])=>q(-l-.035,b,c)),m,film)
    const c=q(-l-.2,0,1.16),W=storto(X,c,N,(F.tx*F.nz-F.tz*F.nx>0?-1:1)*-.5),G=gira(F,-l-.2,0,0),g=K.sty(C.TRIM,h(5)<.5?[.02,.02,.022]:[.42,.43,.44]);cassa(W,G,-.21,.14,-.15,.15,y+1.18,y+1.62,g,.055);cassa(W,G,-.09,.08,-.06,.06,y+.62,y+1.2,g,.02,'fblr');cassa(W,G,-.17,.06,-.012,.012,y+.36,y+.62,g,.004);giro(W,at(G,-.13,0,y+.56),T,[[.045,-.06],[.05,.06],[.02,.2],[0,.21]],9,g)
    if(Y){for(let i=0;i<3;i++){const a=TAU*i/3,p=at(G,-.2,0,y+.56),d=[N[0]*cos(a),sin(a),N[2]*cos(a)],e=unit(croce(T,d));piatto(storto(Y,c,N,(F.tx*F.nz-F.tz*F.nx>0?-1:1)*-.5),[piu(p,d,.03),piu(piu(piu(p,d,.09),e,.05),T,.02),piu(p,d,.15),piu(piu(piu(p,d,.09),e,-.05),T,-.02)],m,nudo(K,[.3,.3,.31]))}
      const nome=scegli(NOMI_BARCHE,h(6)),r=foglio({atl},'barca'+nome+(scafo[0]>.5?1:0),1.15,.17,(g,W,H)=>{g.fillStyle=scafo[0]>.5?'#22365c':'#e6e1d0';g.fillRect(0,0,W,H);riga(g,nome,SERIF,W/2,H*.53,W*.92,H*.66,scafo[0]>.5?'#efe9d8':'#22365c')},220);if(r)for(const e of [-1,1]){const Z=[],B=[],U=[],giusto=(SU[1]*N[2]*e*T[0]-SU[1]*N[0]*e*T[2])>0;for(let j=0;j<=1;j++){const a=[],b=[],c=[];for(let i=0;i<=6;i++){const s=.05+.215*i/6,p0=P(s,2),p1=P(s,4),f=.42+.52*j,t0=q(p0[2],e*(p0[0]+(p1[0]-p0[0])*f),p0[1]+(p1[1]-p0[1])*f),nn=unit(piu(N.map(v=>v*e),SU,-.28)),g=giusto?i/6:1-i/6;a.push(piu(t0,nn,.008));b.push(nn);c.push([r[0]+(r[2]-r[0])*g,(r[1]+(r[3]-r[1])*j)*32])}Z.push(a);B.push(b);U.push(c)}manto(Y,Z,B,U,su([.5,.5,.5]))}}}
  // the trailer: two long beams that meet in the tongue, bunks, winch with its strap to the bow, wheels, a jack on a block
  const zt=.42;if(X){for(const s of [-1,1]){asse(X,q(-l+.35,s*.62,zt),q(l*.35,s*.62,zt),N,.1,.055,zi,.006);asse(X,q(l*.35,s*.62,zt),q(l+.95,s*.02,zt),N,.1,.055,zi,.006);asse(X,q(-l+.45,s*.42,.6),q(l*.2,s*.42,.6),SU,.09,.07,K.sty(C.TRIM,[.07,.075,.07]),.01);for(const a of [-l+.7,-.1])asse(X,q(a,s*.42,zt),q(a,s*.42,.57),T,.05,.04,zi,0);piattina(X,curva([[-.98,.45],[-.92,.62],[-.76,.73],[-.55,.75],[-.34,.73],[-.18,.62],[-.12,.45]].map(([a,c])=>q(a,s*.98,c)),1),N,.23,.006,zi)}
    for(const a of [-l+.4,-.55,l*.3])asse(X,q(a,-.62,zt-.03),q(a,.62,zt-.03),SU,.06,.07,zi,0);asse(X,q(l+.12,0,zt),q(l-.02,0,1.18),N,.07,.06,zi,.005);cassa(X,gira(F,l+.05,0,0),-.09,.09,-.07,.07,y+1.13,y+1.28,smalto(K,[.03,.05,.12],{logoro:.2}),.015);cassa(X,gira(F,l+1.02,0,0),-.12,.12,-.035,.035,y+zt-.03,y+zt+.045,zi,.012);tubo(X,[q(l+.62,.075,.12),q(l+.62,.075,.78)],.025,9,zi)
    K.box(X,gira(F,l+.62,.075,.1),-.2,.2,-.1,.1,y-.02,y+.095,K.sty(L.BLOCK,[.95,.94,.9],{seed:2}),'fblrt')}
  for(const s of [-1,1])ruota(W3,K,q(-.55,s*.98,.31),N.map(v=>v*s),.31,.18,seed+s);if(M)for(const s of [-1,1])asse(M,q(-l+.4,s*.62,zt),q(l+.9,s*.02,zt),N,.05,.03,zi,0,'fbtd')
  if(Y){const a=P(1,4);piattina(Y,[q(l+.05,0,1.22),q(l-.03,0,1.2),q(a[2]-.07,0,1.12)],N,.045,.003,K.sty(C.TRIM,[.5,.22,.03]));tubo(Y,[q(l+.05,.07,1.2),q(l+.05,.12,1.2),q(l+.05,.12,1.36),q(l+.05,.2,1.36)],.008,5,zi);tubo(Y,[q(l+.62,.075,.77),q(l+.62,.075,.82),q(l+.62,.2,.82),q(l+.62,.2,.9)],.009,5,zi);for(const s of [-1,1]){catena(Y,q(l+.7,s*.07,zt-.04),q(l+.98,s*.03,zt-.03),.17,.006,zi,16,4);cassa(Y,gira(F,-l+.36,s*.62,0),-.05,-.012,-.085,.085,y+zt-.05,y+zt+.05,smalto(K,[.36,.012,.01],{logoro:0}),.006);for(const e of [-1,1])asse(Y,q(-.55+e*.33,s*.98-.1,.05),q(-.55+e*.33,s*.98+.1,.05),SU,.13,.095,K.sty(L.LUMBER,[.3,.24,.17],{seed:e*3+9}),.005)
      sporco(Y,K,F,-.55,s*.98,[.09,.07],y,seed+s)}
    foglie(Y,K,F,-l,l*.6,-.35,.35,y+cresta(.4)-.02,0,seed);foglie(Y,K,F,-l-.4,l+1,-1.5,1.5,y+.006,20,seed+4,.058);mucchio(Y,K,F,0,-.62,y,3.6,16,seed+5);for(let i=0;i<16;i++)ciuffo(Y,K,q(-l+2*l*h(60+i),(i&1?1:-1)*(.7+.5*h(80+i)),0),.09,.15+.12*h(100+i),7,seed+i,[.11,.13,.045],.04)}
}
barca.piede=[2.6,.95,1.1,.6];barca.urto={tipo:'barca',what:'legno',m:900,hold:400}

// ---- a flag. tipo 0: on a white pole of alto metres in the lawn, ball on top, halyard to a cleat, a ring of stones and chrysanthemums at its foot; tipo 1: on a
// staff in a bracket on a post or wall (u,o,y the bracket, slanting to o+); tipo 2: a small banner of the season on a stand of wire by the path
const STAGIONE=[(g,W,H)=>{g.fillStyle='#e6cf9c';g.fillRect(0,0,W,H);g.fillStyle='#b5480f';g.fillRect(0,H*.8,W,H*.2);g.fillStyle='#d9731a';for(const [x,r] of [[.32,.17],[.68,.17],[.5,.22]]){g.beginPath();g.ellipse(W*x,H*.66,W*r,W*r*.82,0,0,7);g.fill();g.strokeStyle='#8a3a0c';g.lineWidth=W*.012;for(const e of [-.5,0,.5]){g.beginPath();g.ellipse(W*x,H*.66,W*r*abs(e)+.5,W*r*.82,0,0,7);g.stroke()}}g.fillStyle='#3f5a26';g.fillRect(W*.48,H*.47,W*.05,H*.07);riga(g,'Happy',LAVAGNA,W/2,H*.16,W*.7,H*.17,'#7a2a12');riga(g,'FALL',SLAB,W/2,H*.34,W*.8,H*.17,'#7a2a12')},
  (g,W,H)=>{g.fillStyle='#2f4a38';g.fillRect(0,0,W,H);g.lineWidth=W*.02;for(const [x,y,r,c] of [[.3,.28,.2,'#d9731a'],[.7,.4,.18,'#c9a02c'],[.36,.6,.15,'#a82f1c']]){g.fillStyle=g.strokeStyle=c;disegni[2](g,W*x,H*y,W*r);g.fill()}riga(g,'WELCOME',SERIF,W/2,H*.86,W*.84,H*.12,'#efe4c6')},
  (g,W,H)=>{g.fillStyle='#1d1b26';g.fillRect(0,0,W,H);g.fillStyle='#e8a42c';g.beginPath();g.arc(W*.64,H*.28,W*.25,0,7);g.fill();g.fillStyle='#1d1b26';for(const [x,y,r] of [[.5,.2,.07],[.62,.34,.06],[.8,.23,.05]]){g.beginPath();g.moveTo(W*(x-r*1.5),H*(y-.02));g.quadraticCurveTo(W*(x-r*.6),H*(y-.035),W*x,H*y);g.quadraticCurveTo(W*(x+r*.6),H*(y-.035),W*(x+r*1.5),H*(y-.02));g.lineWidth=W*.022;g.strokeStyle='#1d1b26';g.stroke()}g.fillStyle='#4c6a2c';g.fillRect(W*.47,H*.47,W*.06,H*.07);g.fillStyle='#d9731a';for(const [x,r] of [[.35,.19],[.65,.19],[.5,.22]]){g.beginPath();g.ellipse(W*x,H*.66,W*r,W*.24,0,0,7);g.fill()}g.fillStyle='#1d1b26';for(const e of [-1,1]){g.beginPath();g.moveTo(W*(.5+e*.17),H*.65);g.lineTo(W*(.5+e*.05),H*.65);g.lineTo(W*(.5+e*.1),H*.6);g.fill()}g.beginPath();g.moveTo(W*.34,H*.69);g.lineTo(W*.42,H*.71);g.lineTo(W*.5,H*.69);g.lineTo(W*.58,H*.71);g.lineTo(W*.66,H*.69);g.lineTo(W*.5,H*.76);g.fill();riga(g,'BOO!',FAT,W/2,H*.9,W*.7,H*.12,'#e8a42c')}]
function drappo(W,p0,p1,d,len,S,fase,nx,ny){ // the cloth between p0 (low) and p1 on the hoist, out along d
  const l=unit(d),e=piu(p1,p0,-1),n=unit(croce(e,l)),i0=W.count;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny;W.vtx(piu(piu(p0,e,v),l,len*u),n,u*1.52,v*.8,S,Math.round(u*255),fase)}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=i0+j*(nx+1)+i,b=a+1,c=a+nx+1,f=c+1;W.idx.push(a,b,f,a,f,c,a,f,b,a,c,f)}}
export function bandiera(W3,K,F,u,o,y,{seed=0,tipo=0,alto=6.4,atl,vento}={}){
  const {M,X,Y}=W3,h=k=>K.hash(seed*1.35+6.1,k),q=(a,b,z)=>at(F,a,b,y+z),S=K.sty(C.FLAG,[1,1,1],{seed:floor(h(1)*200)}),ot=nudo(K,[.5,.33,.09],{logoro:.02}),d=vento||unit([.825,-.05,.565]);if(tipo<2)F=gira(F,u,o,0);const fase=floor(h(2)*230)
  if(tipo===0){const b=smalto(K,[.66,.66,.64],{logoro:.08});if(M)torre(M,F,0,0,y,[[.034,0],[.018,alto]],5,b);if(X){torre(X,F,0,0,y-.2,[[.044,0],[.044,.3],[.024,alto+.2],[.0,alto+.2]],9,b);const p=q(0,0,alto-1.28),e=q(0,0,alto-.22);for(const r of [p,e]){r[0]+=d[0]*.05;r[2]+=d[2]*.05}drappo(X,p,e,d,1.85,S,fase,12,4)
      giro(X,q(0,0,alto),SU,[[.02,0],[.028,.012],[.022,.024],[.052,.05],[.063,.084],[.052,.12],[.024,.142],[0,.146]],10,ot)}
    if(Y){const f=K.sty(C.TRIM,[.6,.6,.57]),e=d;for(const s of [-1,1]){const g=[e[0]*.045-e[2]*s*.012,0,e[2]*.045+e[0]*s*.012];tubo(Y,[piu(q(0,0,1.25),g),piu(q(0,0,alto*.5),g,.8),piu(q(0,0,alto-.02),g,.7)],.0035,4,f,{tappi:false})}const c=piu(q(0,0,1.25),e,.034);tubo(Y,[piu(c,SU,.09),piu(piu(c,SU,.06),e,.028),piu(piu(c,SU,-.06),e,.028),piu(c,SU,-.09)],.008,6,ot);for(let i=0;i<3;i++)tubo(Y,[piu(piu(c,SU,.055-.02*i),e,.012),piu(piu(piu(c,SU,.0),e,.04),[e[2],0,-e[0]],.012),piu(piu(c,SU,-.05+.015*i),e,.012)],.0035,4,f)
      for(const z of [alto-.24,alto-1.26]){const p=q(0,0,z);tubo(Y,[piu(p,e,.03),piu(p,e,.062)],.0045,5,nudo(K,ZINCO))}torre(Y,F,0,0,y,[[.075,.0],[.07,.03],[.046,.05]],12,nudo(K,ZINCO,{logoro:.3}))
      for(let i=0;i<11;i++){const a=TAU*(i+.4*h(20+i))/11,p=q(cos(a)*.42,sin(a)*.42,-.03);K.blob?.(Y,p[0],p[1],p[2],.085+.035*h(35+i),.1+.04*h(50+i),K.sty(L.GRANITE,[.45,.44,.42].map(v=>v*(.8+.4*h(65+i)))),i+seed,.16,4,7)}}
    if(X||Y){const S0=K.sty(C.TRIM,[.05,.036,.025]);if(X)torre(X,F,0,0,y,[[.42,-.02],[.38,.045],[.0,.06]],11,S0);for(let i=0;i<3;i++){const a=TAU*(i/3+h(80)),p=q(cos(a)*.22,sin(a)*.22,.06);cuscino({M:null,X,Y},K,p,.14,.16,scegli([[.5,.27,.02],[.33,.03,.02],[.5,.48,.4],[.27,.05,.2]],h(83+i)),seed+i)}}
    if(Y)foglie(Y,K,F,-.8,.8,-.8,.8,y+.005,8,seed+7,.055)}
  else if(tipo===1){const a=unit([F.nx*.78,.62,F.nz*.78]),p=q(0,.05,0),b=smalto(K,[.55,.54,.5],{logoro:.1}),l=1.5;if(X){tubo(X,[p,piu(p,a,l)],.0125,7,K.sty(C.TRIM,h(3)<.5?[.62,.61,.57]:[.38,.25,.13]));drappo(X,piu(p,a,l-1.0),piu(p,a,l-.03),[F.tx*.12,-1,F.tz*.12],1.35,S,fase,10,4);giro(X,piu(p,a,l),a,[[.014,0],[.026,.02],[.03,.038],[.022,.058],[0,.066]],9,ot)}
    if(Y){giro(Y,piu(p,a,-.05),a,[[.021,0],[.021,.13],[.018,.135]],10,b);lastra(Y,F,[[-.035,-.06],[.035,-.06],[.035,.06],[-.035,.06]],0,.008,b,{b:.002,y});for(const e of [-.042,.042])borchia(Y,q(0,.008,e),[F.nx,0,F.nz],.007,.003,b);asse(Y,q(0,.004,-.005),q(0,.06,.02),[F.tx,0,F.tz],.03,.02,b,.003)}}
  else{F=gira(F,u,o,.3*(h(4)-.5));const w=.3,z=.98,fe=smalto(K,[.02,.021,.022],{logoro:.2}),r=foglio({atl},'stagione'+floor(h(5)*3),.3,.44,STAGIONE[floor(h(5)*3)],420);if(X){tubo(X,[q(-.2,0,-.05),q(-.2,0,z),q(-.17,0,z+.03),q(.17,0,z+.03)],.0075,5,fe);const f=(a,b)=>.028*(1-b)*sin(a*5+seed)+.012*sin(a*9+b*4);for(const s of [1,-1])telo(X,s>0?F:{...F,tx:-F.tx,tz:-F.tz,nx:-F.nx,nz:-F.nz},-w/2+(s>0?.0:.0),w/2,y+z-.42,y+z+.02,(a,b)=>s*f(s*a,b)+.0035,6,5,r)}
    if(Y){giro(Y,q(.17,0,z+.03),[F.tx,0,F.tz],[[.008,0],[.013,.008],[.009,.018],[0,.021]],8,fe);tubo(Y,[q(-.2,0,.12),q(-.09,0,.12),q(-.09,0,-.04)],.006,5,fe);sporco(Y,K,F,-.2,0,.012,y,seed);for(let i=0;i<4;i++)ciuffo(Y,K,q(-.2+.08*(h(60+i)-.5),.08*(h(65+i)-.5),0),.05,.11+.07*h(70+i),6,seed+i,[.11,.14,.045],.03);foglie(Y,K,F,-.5,.5,-.4,.5,y+.005,4,seed+2,.05)}}
}
bandiera.piede=[.42,-.42,.2,.45];bandiera.urto={tipo:'palo',what:'ferro',m:18,hold:900}

// ---- a chrysanthemum plant in the bed, r its radius: a flattened cushion, no two alike. M 18, X 96, Y 1000-1700
const FIORI=[[.33,.03,.02],[.66,.41,.04],[.3,.07,.2],[.5,.155,.026],[.62,.57,.47],[.42,.07,.02]]
export function crisantemi(W3,K,F,u,o,y,{seed=0,r,h,col}={}){
  const H=k=>K.hash(seed*1.71+8.3,k),R=r??.2+.16*H(1),c=Array.isArray(col)?col:scegli(FIORI,col!=null?(floor(col)%6+.5)/6:H(2))
  cuscino(W3,K,at(F,u,o,y-.012),R,h??R*(.92+.3*H(3)),c.map(v=>v*(.88+.24*H(4))),seed,{n:floor(32+840*R*R),capo:.02+.004*H(5)})
}
crisantemi.piede=[.27,-.27,.3,.7];crisantemi.urto={tipo:'covone',what:'foglie',m:3,hold:0}

// ---- the bed under them, w x d, its middle at (u,o): shredded bark heaped 6 cm on dug earth, the lawn cut off round it with a spade. X 230, Y 1100
export function aiuola({M,X,Y},K,F,u,o,y,{seed=0,w=2.4,d=.9,foglie:nf=9}={}){
  const H=(i,k)=>K.hash(seed*1.37+i*.71+4,k),n=max(18,round((w+d)*7)),f0=H(0,1)*TAU,F0=F;F=gira(F,u,o,0)
  // an oblong with round ends, cut by eye: every spade width a little in or out
  const g=(a,k,z)=>{const c=cos(a),s=sin(a),e=1+.035*sin(3*a+f0)+.03*sin(5*a+f0*2)+(k>.9?.05*(H(round(a/TAU*n)%n,2)-.5):0);return at(F,Math.sign(c)*abs(c)**.62*w/2*k*e,Math.sign(s)*abs(s)**.62*d/2*k*e,y+z)}
  const alto=(a,k)=>{const p=g(a,k,0),x=p[0]*5,z=p[2]*5;return .012+.05*(1-k**3)*(1+.28*sin(x+z*.6+f0)+.24*sin(z*1.7-x*.8+f0*2)+.16*sin(x*2.3+z*1.9))}
  const col=[.043,.0265,.0165].map(v=>v*(.8+.5*H(0,4))),S=(k,m=1)=>({...K.sty(C.STRAW,col.map((v,i)=>v*k),{seed:floor(H(0,5)*190)}),ku:m,kv:m}),R=[[1,.006,.38],[.985,-.02,.26],[.95,.0,.6],[.84,null,.95],[.6,null,1.1],[.3,null,1.05],[0,null,1]]
  if(X){const P=R.map(([k,z])=>Array.from({length:n+1},(_,i)=>{const a=TAU*(i%n)/n;return g(a,k,z??alto(a,k))})),N=P.map((Q,j)=>Q.map((p,i)=>{const v=j===6?SU:unit(((a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]])(piu(Q[(i+1)%n],Q[(i+n-1)%n],-1),piu(P[min(6,j+1)][i],P[max(0,j-1)][i],-1)));return v[1]<0?v.map(x=>-x):v}))
    // (no two hands of bark alike: wet and dry, old and new)
    manto(X,P,N,P.map(Q=>Q.map(p=>[p[0]%64,p[2]%64])),R.map(([,,k],j)=>P[j].map((_,i)=>S(k*(.6+.8*H(i%n+j*31,6))))))}
  if(!Y)return
  // shreds and chips of bark on it, each its own brown, some thrown out on the lawn
  const m=floor(70+260*w*d);for(let i=0;i<m;i++){const a=TAU*H(i,10),k=i%14?sqrt(H(i,11))*.93:1.02+.14*H(i,11),p=g(a,k,k<.95?alto(a,k)+.004:.012),e=TAU*H(i,12),l=.014+.03*H(i,13),b=.0045+.008*H(i,14),x=[cos(e)*l,.5*l*(H(i,15)-.35),sin(e)*l],v=unit([.7*(H(i,16)-.5),1,.7*(H(i,17)-.5)]),z=[-sin(e)*b,.6*b*(H(i,18)-.5),cos(e)*b],c=scegli([[.09,.042,.02],[.048,.025,.014],[.125,.062,.03],[.07,.04,.024],[.045,.026,.016],[.18,.115,.07]],H(i,19))
    piatto(Y,[piu(piu(p,x),z,-.6),piu(piu(p,x),z,.8),piu(piu(p,x,-1),z),piu(piu(p,x,-.8),z,-1)],v,K.sty(C.TRIM,c.map(q=>q*(.7+.6*H(i,20)))))}
  foglie(Y,K,F,-w*.42,w*.42,-d*.36,d*.36,y+.066,nf,seed+3,.055);foglie(Y,K,F,-w*.5,w*.5,d*.42,d*.55,y+.02,3,seed+8,.05)
  // the grass that the spade left standing leans in over the cut
  for(let i=0;i<n;i++)if(H(i,21)<.7){const p=g(TAU*(i+H(i,22))/n,1.01,.0);ciuffo(Y,K,p,.045,.06+.05*H(i,23),3,seed+i*5.3,[.1,.115,.035],0)}
}

// ---- a wreath on a door, (u,y) its middle, o the face of the door: twisted vines, maple leaves, bittersweet, three small gourds, a bow. X 330, Y 1500
const ACERO=[[.4,.05,.012],[.5,.16,.012],[.52,.3,.025],[.26,.03,.02],[.3,.13,.03],[.14,.13,.03]].map(c=>vivo(c).map(v=>v*.68))
export function ghirlanda({X,Y},K,F,u,o,y,{seed=0,r=.24}={}){
  const H=(i,k)=>K.hash(seed*1.93+i*.57+6,k),f=[F.nx,0,F.nz],q=(a,d,z)=>at(F,u+cos(a)*d,o+z,y+sin(a)*d),V=[[.1,.055,.03],[.15,.09,.05],[.075,.045,.028],[.19,.125,.075]],vite=(k,g,e,m)=>Array.from({length:m},(_,i)=>{const a=TAU*i/m,t=a*k+g;return q(a,r*(1+.03*sin(a*2+seed))+cos(t)*e,.036+sin(t)*e*.75)})
  const t=[F.tx,0,F.tz],fuori=(a,k=1,z=.9)=>unit([0,1,2].map(i=>(t[i]*cos(a)+(i===1?sin(a):0))*k+f[i]*z))
  if(X){tubo(X,vite(0,0,.0,16).map(p=>p),.03,6,K.sty(C.STRAW,V[0],{seed:9}),{chiuso:true});for(let i=0;i<15;i++){const a=TAU*(i+.5*H(i,1))/15,k=i%3-1;foglia(X,K,q(a,r+k*.036,.058+.012*H(i,2)),seed+i*2.7,.07+.024*H(i,3),fuori(a,k*.9+.3*(H(i,4)-.5),1),ACERO)}}
  if(!Y)return
  for(let i=0;i<4;i++)tubo(Y,vite([3,-4,5,-3][i],i*1.7+seed,.032+.004*(i&1),i<2?28:20),[.0062,.005,.0045,.007][i],3,K.sty(C.TRIM,V[i]),{chiuso:true})
  for(let i=0;i<9;i++){const a=TAU*H(i,30),v=fuori(a+.9*(H(i,31)-.5)*2,1.6,.5),p=q(a,r+.025,.05),e=piu(p,v,.05+.06*H(i,32));tubo(Y,[p,piu(piu(p,v,.03),f,.012),e],[.0028,.002,.0012],3,K.sty(C.TRIM,V[i%4]),{tappi:false})}
  for(let i=0;i<34;i++){const a=i*2.39996,k=2*H(i,6)-1;foglia(Y,K,q(a,r+k*.056,.062+.034*H(i,7)),seed+i*1.9+60,.036+.028*H(i,8),fuori(a+.8*(H(i,5)-.5),k*1.1+.5*(H(i,9)-.5),.8),ACERO)}
  // bittersweet: orange berries in their yellow husks
  for(let j=0;j<5;j++){const a0=TAU*(j+.6*H(j,10))/5+.5;for(let i=0;i<5;i++){const a=a0+.2*(H(i+j*7,11)-.5)*1.6,p=q(a,r+.07*(H(i+j*7,12)-.5),.075+.02*H(i+j*7,13)),v=unit(piu(f,[H(i+j*7,14)-.5,H(i+j*7,15)-.5,H(i+j*7,16)-.5],.8));giro(Y,p,v,[[.0088,.0],[.0066,.009],[0,.0118]],5,K.sty(C.TRIM,[.6,.11,.012].map(c=>c*(.8+.4*H(i+j*7,17)))));if(i<3)giro(Y,piu(p,v,-.002),v,[[.016,.006],[.006,.0]],4,K.sty(C.TRIM,[.5,.3,.04]))}}
  // gourds at the lower left, wired on
  for(const [i,a] of [3.75,4.08,3.45].entries()){const p=q(a,r+.01*i,.07),v=unit([0,1,2].map(k=>t[k]*(cos(a)*.8+.5*(H(i,20)-.5))+(k===1?sin(a)*.8-.2:0)+f[k]*.75)),s=.8+.35*H(i,21),[c,c1]=[[[.05,.085,.022],[.55,.36,.03]],[[.5,.13,.01],[.42,.1,.012]],[[.5,.32,.03],[.55,.38,.05]],[[.05,.08,.03],[.1,.14,.04]]][floor(H(i,22)*4)].map(vivo);giro(Y,p,v,[[.012,-.03],[.031,-.018],[.036,.0],[.029,.02],[.015,.036],[.012,.052],[.006,.064],[0,.066]].map(([a,b],k)=>[a*s,b*s,K.sty(C.TRIM,k<3?c:c1)]),7,K.sty(C.TRIM,c));tubo(Y,[piu(p,v,.064*s),piu(piu(p,v,.08*s),SU,.004)],.0032,4,K.sty(C.TRIM,[.14,.11,.05]))}
  // the bow, wired on below: two loops, a knot, two tails cut in a notch
  const c=vivo(scegli([[.22,.15,.08],[.26,.026,.014],[.33,.09,.012]],H(0,23))),S=K.sty(C.TRIM,c),b=(a,d,z)=>at(F,u+.02+a,o+.082+d,y-r+z);for(const s of [-1,1]){for(const [l,g] of [[1,0],[.74,.3]])piattina(Y,curva([b(0,.012,0),b(s*.055*l,.045,.045*l+g*.05),b(s*.115*l,.04,.036*l+g*.09),b(s*.122*l,.022,-.014*l+g*.05),b(s*.06*l,.018,-.024*l),b(0,.012,-.004)],2),unit([f[0]*.45,1,f[2]*.45]),.046,.0022,S,{tappi:false});piattina(Y,curva([b(0,.01,-.01),b(s*.035,.026,-.075),b(s*.058,.012,-.155),b(s*.09,.018,-.235)],2),unit([t[0],s*.3,t[2]]),.044,.0022,S)}
  giro(Y,b(0,.012,0),f,[[.02,-.01],[.025,.008],[.016,.02],[0,.023]],9,S)
}

// ---- firewood for the campers at the end of a drive: a rack under a bit of tin, bundles in twine, a board lettered with a brush, an iron box for the money. Nobody
// watches it. 1.9 m along u, open to the road (o+). M 34, X 760, Y 1900
const mano=(righe,bg,ink)=>(g,W,H)=>{ // letter by letter, no two on one line, the brush runs dry
  g.fillStyle=bg;g.fillRect(0,0,W,H);righe.forEach(([t,yy,hh],r)=>{g.font=SANS.replace('%',floor(H*hh));const L_=[...t],m=L_.map(c=>g.measureText(c).width+H*hh*.07),s=min(1,W*.88/m.reduce((a,b)=>a+b,0));let x=W/2-m.reduce((a,b)=>a+b,0)*s/2;g.textAlign='left';g.textBaseline='middle';L_.forEach((c,i)=>{const e=sin(i*7.3+r*3.1),k=cos(i*4.7+r);g.save();g.translate(x,H*yy+H*hh*.07*e);g.rotate(.06*k);g.scale(s*(1+.06*e),1+.09*k);g.fillStyle=ink;g.fillText(c,0,0);g.globalAlpha=.55;g.fillText(c,H*.006,H*.004);g.restore();if(i%4===r){g.fillStyle=ink;g.globalAlpha=.7;g.fillRect(x+m[i]*s*.4,H*yy+H*hh*.3,max(1,W*.004),H*hh*(.2+.25*abs(k)));g.globalAlpha=1}x+=m[i]*s})});usura(g,W,H,1.6,righe.length+3)}
const OFFERTE=[[['FIREWOOD',.24,.3],['$7 BUNDLE',.55,.24],['PAY IN BOX - THANKS!',.83,.13]],[['CAMP WOOD',.25,.28],['DRY MAPLE  $6',.55,.2],['HONOR SYSTEM',.82,.15]]]
export function bancolegna({M,X,Y},K,F,u,o,y,{seed=0,atl}={}){
  const h=k=>K.hash(seed*1.77+4.9,k),w=1.9,d=.36,F0=F,l=.02*(h(1)-.5);F=gira(F,u,o,.1*(h(2)-.5));const f=[F.nx,0,F.nz],t=[F.tx,0,F.tz],B=(i,n=1)=>tavola(K,scegli(VECCHI,h(3)).map(v=>v*(.8+.4*h(40+i))),n,.09,seed*2.9+i,{paint:1,seed:floor(h(60+i%30)*200),g:y}),fe=nudo(K,ZINCO,{logoro:.6}),LA=K.sty(L.CORR,[.52,.53,.52],{seed:floor(h(4)*190)}),zf=1.93,zb=1.62,q=(a,b,z)=>at(F,a,b,y+z),tetto=(b,e=0)=>zb+(zf-zb)*(b+d)/(2*d)+e
  const ZR=[.2,.64],FA=[0,1].map(j=>{const m=5-floor(h(90+j)*(j?3.2:1.6)),e=h(92+j)<.5?0:5-m,v=[];for(let i=e;i<e+m;i++)v.push([i,0]);const c=j?2+floor(h(94)*2):0;for(let i=0;i<c&&i<m-1;i++)v.push([e+(h(95)<.5?0:m-1-c)+i+.5,1]);return {m,e,v}})
  if(M){for(let i=0;i<4;i++)scatola(M,F,-w/2+.02,w/2-.02,-d-.0125,-d-.0095,y+.31+i*.22,y+.42+i*.22,B(9+i),'fb');for(const [j,{m,e}] of FA.entries())K.box(M,F,-w/2+.225+e*.363-.05,-w/2+.225+(e+m-1)*.363+.05,d-.4,d-.14,y+ZR[j]+.03,y+ZR[j]+.2,K.sty(C.LOGS,[.5,.48,.45]),'fblrt');asse(M,q(0,-d-.12,tetto(-d-.12,.01)),q(0,d+.18,tetto(d+.18,.01)),unit([F.nx*-.4,1,F.nz*-.4]),w+.22,.012,LA,0,'td');for(const s of [-1,1])scatola(M,F,s*(w/2-.03)-.03,s*(w/2-.03)+.03,d-.075,d-.015,y,y+tetto(d-.04),B(0),'fblr')}
  if(X){let n=0;for(const s of [-1,1])for(const g of [-1,1])cassa(X,F,s*(w/2-.03)-.044,s*(w/2-.03)+.044,g*(d-.045)-.044,g*(d-.045)+.044,y-.05,y+tetto(g*(d-.045),-.03),B(n++,2),.005,'fblr')
    for(const z of ZR)for(let i=0;i<4;i++)cassa(X,F,-w/2-.02,w/2+.02,-d+.02+i*.178,-d+.165+i*.178,y+z-.036,y+z,B(n++,2),.004,'fblrtd');for(let i=0;i<4;i++)cassa(X,F,-w/2-.02,w/2+.02,-d-.022,-d,y+.3+i*.22,y+.43+i*.22,B(n++,2),.004,'fblrtd')
    for(const g of [-1,1])cassa(X,F,-w/2-.08,w/2+.08,g*(d-.045)-.02,g*(d-.045)+.02,y+tetto(g*(d-.045),-.11),y+tetto(g*(d-.045),-.03),B(n++,2),.004,'fblrtd')
    asse(X,q(0,-d-.14,tetto(-d-.14)),q(0,d+.2,tetto(d+.2)),unit([F.nx*-.4,1,F.nz*-.4]),w+.26,.014,LA,0)}
  // the bundles: six splits each, their ends to the road; some are sold
  for(let j=0;j<2;j++)for(const [i,su_] of FA[j].v){const s=k=>K.hash(seed+j*17.3+i*3.9+su_*7,k),c=-w/2+.225+i*.363+.02*(s(2)-.5),z0=ZR[j]+su_*.285,O=d-.03,R=.084,I=[[-.104,.064],[-.004,.06],[.1,.066],[-.058,.155],[.05,.158],[-.004,.245],[-.13,.15],[.128,.158]];if(s(8)<.12)I.splice(5)
    if(X)for(const [k,[a,b]] of I.entries()){const e=TAU*s(10+k),R_=R*(.92+.2*s(20+k)),p=[[-.55,0],[cos(-.78)*1.02,sin(-.78)*1.02],[1.12,0],[cos(.78)*1.02,sin(.78)*1.02]].map(([x,v])=>[c+a+(x*cos(e)-v*sin(e))*R_,z0+b+(x*sin(e)+v*cos(e))*R_]),o1=O-.011*((k*3+(su_?3:i%2))%8),o0=o1-.4,S=K.sty(L.LUMBER,SPACCHI[floor(s(40+k)*5)].map(v=>v*(1.05+.45*s(50+k))),{seed:floor(s(60+k)*200)}),V=K.sty(C.TRIM,scegli(CORTECCE,s(70+k)).map(v=>v*(.8+.4*s(80+k))))
      piatto(X,p.map(([x,v])=>q(x,o1,v)),f,S,p.flatMap(([x,v])=>[(x-c)*.6+s(k)*3,(v-z0)*.6+s(k+5)*3]));for(let m=0;m<4;m++){const [x0,v0]=p[m],[x1,v1]=p[(m+1)%4],nn=[v1-v0,x0-x1];piatto(X,[q(x0,o1,v0),q(x1,o1,v1),q(x1,o0,v1),q(x0,o0,v0)],unit([F.tx*nn[0],nn[1],F.tz*nn[0]]),m===0||m===3?S:V)}}
    if(Y)for(const b of [O-.09,O-.3])tubo(Y,[[-.172,.05],[-.12,-.0],[.12,-.0],[.174,.05],[.168,.12],[.12,.235],[.03,.334],[-.03,.334],[-.122,.235],[-.168,.12]].slice(0).map(([x,v])=>q(c+x,b+.01*sin(x*30),z0+max(.004,v))),.0032,3,K.sty(C.TRIM,h(5)<.5?[.75,.42,.03]:[.55,.5,.4]),{chiuso:true})}
  // the board under the eave; the box on the post, chained; what they take the money for
  const r=foglio({atl},'offerta'+floor(h(6)*2),1.05,.56,mano(OFFERTE[floor(h(6)*2)],h(7)<.5?'#e4dfcf':'#24402f',h(7)<.5?'#8c1a14':'#f0ead6'),240),z1=1.23,A=gira(F,-.18,d+.012,0)
  if(X){const c=h(7)<.5?[.62,.6,.52]:[.018,.05,.03];cassa(X,A,-.55,.55,0,.014,y+z1,y+z1+.58,K.sty(C.TRIM,c,{seed:3}),.002);stampa(X,A,-.525,.525,.0245,y+z1+.01,y+z1+.57,r);const G=gira(F,w/2-.03,d+.0,0);cassa(X,G,-.085,.085,.004,.125,y+.86,y+1.05,smalto(K,[.05,.07,.03],{logoro:.3,seed:4}),.006)}
  if(Y){const G=gira(F,w/2-.03,d,0),nero=K.sty(C.DARK,[.004,.004,.005]),S=smalto(K,[.05,.07,.03],{logoro:.45,seed:4});cassa(Y,G,-.092,.092,.0,.133,y+1.05,y+1.066,S,.004);scatola(Y,G,-.045,.045,.05,.058,y+1.0665,y+1.0695,nero,'t');cassa(Y,G,-.02,.02,.125,.132,y+1.0,y+1.05,fe,.002);cassa(Y,G,-.019,.019,.133,.15,y+.955,y+.995,nudo(K,[.42,.3,.11],{logoro:.1}),.004);tubo(Y,[[-.012,.995],[-.012,1.012],[0,1.02],[.012,1.012],[.012,.995]].map(([a,z])=>at(G,a,.141,y+z)),.0028,5,fe)
    quadro(Y,at(G,0,.1282,y+.915),f,SU,.09,.09,foglio({atl},'dollaro',.09,.09,mano([['$',.5,.8]],'#3c4a26','#ece7d4'),420));for(const [a,z] of [[-.51,.04],[.51,.04],[-.51,.54],[.51,.54]])borchia(Y,at(A,a,.014,y+z1+z),f,.007,.004,fe,6)
    catena(Y,at(G,-.085,.06,y+.93),at(F,w/2-.35,d-.05,y+.645),.06,.006,fe,22,4);piccola(Y,at(F,-w/2+.03,d+.035,y+.642),.07,K.sty(C.PUMPKIN,[.62,.2,.03],{seed:floor(h(8)*190)}),12,6);foglie(Y,K,F,-w/2,w/2,-.3,.1,y+tetto(-.1,.05),7,seed+2,.055);foglie(Y,K,F,-w*.7,w*.7,-.3,.9,y+.01,9,seed+5,.05)
    for(let i=0;i<14;i++){const p=q((h(80+i)-.5)*w,.1+.6*h(95+i),.008),e=TAU*h(110+i),m=.02+.04*h(125+i);nastro(Y,[p,piu(p,[cos(e)*m,.006,sin(e)*m])],[-sin(e),.1,cos(e)],.016,K.sty(C.TRIM,SPACCHI[i%5]))}
    posato(Y,K,F,[[-w/2+.03,d-.045,[.05,.05]],[w/2-.03,d-.045,[.05,.05]]],y,seed,0);for(let i=0;i<6;i++)ciuffo(Y,K,at(F,-w/2+w*(i+h(140+i))/6,-d-.05,y),.1,.2+.12*h(150+i),6,seed+i*3,[.12,.12,.045],.08)}
}
bancolegna.piede=[.95,.36,1.6,.65];bancolegna.urto={tipo:'mobile',what:'legno',m:170,hold:900}
