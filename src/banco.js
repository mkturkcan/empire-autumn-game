// Real routes: the farm stand at the edge of the village, one on each road that
// has farms or gardens near. Nothing of it is mapped: the spot is open level
// ground beside the road, the stand itself is the kind every New York county
// has, an open shed of rough boards with a tin roof, crates of apples and jugs
// of cider on the counter, pumpkins on a hay wagon and in rows on the grass,
// mums by the dozen, a gravel strip to pull off on. No farm is named.
import {L,C} from './real-casa.js'
import {frame,box,beam,groundAt} from './real-buildings.js'
import {roadPoint,heading,apron,SPAN} from './route.js'
import {at,sty,tr,iron,glow,tornio,foglio,tavola,riga,usura,css,hash,zucca,granturco,cartello,SLAB,SERIF,FAT,SANS} from './real-luoghi.js'
import {balla,vaso} from './ottobre.js'

const TAU=Math.PI*2,rosso=[.3,.045,.03],crema=[.8,.74,.58]
const cartoncino=(rows,bg='#1d211f',ink='#e9e4d2')=>(g,W,H)=>{ // a chalk board
  g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle='rgba(120,84,46,1)';g.lineWidth=H*.05;g.strokeRect(H*.02,H*.02,W-H*.04,H-H*.04)
  const n=rows.reduce((s,r)=>s+(r[1]||1),0);let y=H*.09;for(const [t,k=1] of rows){const h=H*.82*k/n;riga(g,t,SERIF,W/2,y+h/2,W*.84,h*.72,ink);y+=h}usura(g,W,H,.7,rows.length)}

export function banco(P){
  const {s,H,far,M,X,atl,side,Q}=P,d0=s.at[0],l0=Math.abs(s.at[1]),a=heading(d0),c=roadPoint(d0,side*l0,0)
  // u runs with the traffic, o towards the road
  const F=frame(c.x,c.z,Math.sin(a),-Math.cos(a),-side*Math.cos(a),-side*Math.sin(a)),g=(u,o)=>{const q=at(F,u,o,0);return groundAt(q[0],q[2])}
  const ys=[[-2.8,-1.6],[2.8,-1.6],[2.8,1.3],[-2.8,1.3]].map(v=>g(...v)).filter(v=>v!=null);if(ys.length<4)return
  const y=Math.max(...ys)+.03,lo=Math.min(...ys)-.4,wood=sty(L.LUMBER,[.56,.48,.38],{seed:7}),palo=sty(L.BARN,[1.5,1.2,.95],{seed:9}),wall=sty(L.BARN,H(1)<.5?[1,1,1]:rosso.map(v=>v*1.15),{paint:H(1)<.5?0:1,g:lo,e:y+2.4}),tin=sty(L.CORR,[1,1,1],{seed:21}),ink=crema,bg=H(2)<.6?rosso:[.04,.11,.065]
  // an open shed: posts, a back, two half sides, a roof falling to the rear
  for(const u of [-2.7,-.9,.9,2.7])for(const o of far?[1.1]:[1.1,-1.6])box(M,F,u-.06,u+.06,o-.06,o+.06,lo,y+(o>0?2.62:2.14),palo,'fblr') // upright boards: the lumber scan runs level
  box(M,F,-2.7,2.7,-1.62,-1.57,lo,y+2.1,wall,'fb');for(const e of [-1,1]){box(M,F,e*2.7-.02,e*2.7+.02,-1.6,-.2,lo,y+2.05,wall,'lr');box(M,F,e*2.7-.02,e*2.7+.02,-.2,1.05,lo,y+.86,wall,'lrt')}
  const r=[[-3.1,1.65,2.76],[3.1,1.65,2.76],[3.1,-1.95,2.16],[-3.1,-1.95,2.16]].map(([u,o,h])=>at(F,u,o,y+h));M.face(r,[0,0,6.2,0,6.2,3.7,0,3.7],tin,[0,1,0]);M.face(r.map(p=>[p[0],p[1]-.05,p[2]]),[0,0,6.2,0,6.2,3.7,0,3.7],wood,[0,-1,0])
  box(M,F,-3.1,3.1,1.62,1.66,y+2.58,y+2.77,tr(crema),'fblrd')
  const nome=atl.put('banco',4.6,.74,tavola('FARM STAND','PUMPKINS · CIDER · APPLES · MUMS',{bg,ink,bord:ink,font:SLAB}));box(M,F,-2.32,2.32,1.5,1.55,y+2.74,y+3.54,tr(bg),'fblrt');foglio(M,F,-2.3,2.3,1.555,y+2.77,y+3.51,nome)
  // the counter
  box(M,F,-2.6,2.6,.2,1.02,y+.8,y+.86,wood,'fblrt');box(M,F,-2.6,2.6,.94,.98,lo,y+.8,wall,'f')
  // seen from both lanes long before the stand itself
  cartello(P,'prato',1.9,1.3,atl.put('bancov',1.9,1.3,(g,W,h)=>{g.fillStyle=css(crema);g.fillRect(0,0,W,h);g.fillStyle='#d2691c';const R=h*.2,cx=W*.2,cy=h*.6;for(const k of [-.9,.9,-.45,.45,0]){g.beginPath();g.ellipse(cx+k*R*.62,cy,R*.5,R*.82,0,0,TAU);g.fillStyle=Math.abs(k)>.8?'#b9540f':Math.abs(k)>.3?'#cf6416':'#e07a22';g.fill()}g.fillStyle='#4c5a22';g.fillRect(cx-R*.1,cy-R*1.15,R*.22,R*.42)
    riga(g,'PUMPKINS',FAT,W*.62,h*.24,W*.66,h*.25,css(rosso));riga(g,'FRESH CIDER',SLAB,W*.65,h*.52,W*.56,h*.17,'#25201a');riga(g,'APPLES · MUMS',SLAB,W*.65,h*.76,W*.56,h*.14,'#25201a');usura(g,W,h,.8,5)}),{dd:-26,post:[.3,.24,.17],l:2.4})
  const arancio=sty(C.PUMPKIN,[.49,.112,.007]),bz=(u,o,h,q=0)=>{const p=at(F,u,o,0);tornio(M,p[0],p[2],[[.08,h],[.2,h+.14],[0,h+.3]],5,arancio);void q}
  if(!far)Q.varchi.push([d0-15,d0+14,side])
  if(far){for(let i=0;i<14;i++){const u=-7+.7*(i%7),o=2+1.1*(i>6),h=g(u,o);if(h!=null)bz(u,o,h)}return}

  // the gravel strip along the lane is a pull-off (route.js, soste); here come the cars on it
  for(const [u,yaw] of H(3)<.5?[[9,.03],[-11,-.03]]:[[8.4,-.04]]){const l=4.585*SPAN+1.75,p=roadPoint(d0+u,side*l,-.0246-.0175);if(apron(d0+u-2.7,side)>2.6&&apron(d0+u+2.7,side)>2.6)Q.cars.push({x:p.x,y:p.y,z:p.z,yaw:heading(d0+u)+yaw+(side<0?Math.PI:0),busy:1})}
  if(!X)return

  // crates of apples tipped to the buyer, squash, jugs of cider
  const mele=[[.36,.025,.02],[.4,.05,.025],[.28,.36,.06],[.42,.03,.03],[.5,.38,.07]]
  for(let i=0;i<6;i++){const u=-2.15+.62*i,m=mele[(i+Math.floor(H(4)*5))%5];box(X,F,u-.26,u+.26,.5,.98,y+.86,y+.99,wood,'fblr');box(X,F,u-.24,u+.24,.52,.96,y+.9,y+.94,tr(m.map(v=>v*.35)),'t')
    for(let q=0;q<20;q++){const b=.048,p=at(F,u-.2+.1*(q%5),.57+.095*Math.floor(q/5)+.02*(q%2),0),h=y+.93+.018*hash(q+i,2)+(Math.floor(q/5)<2?.03:0),k=.75+.5*hash(q*3+i,1);tornio(X,p[0],p[2],[[.01,h],[b,h+b],[.012,h+b*1.8]],5,tr(m.map(v=>v*k)))}}
  for(let i=0;i<7;i++){const p=at(F,1.62+.15*(i%4),.42+.2*(i>3),0),h=y+.86;tornio(X,p[0],p[2],[[.066,h],[.072,h+.015],[.072,h+.17],[.028,h+.235],[.021,h+.262]],8,tr([.3,.125,.025]));tornio(X,p[0],p[2],[[.024,h+.255],[.024,h+.28],[0,h+.281]],6,tr([.7,.68,.6]))}
  const lav=atl.put('mele',.86,.72,cartoncino([['NEW YORK APPLES',1.2],['Empire · Macoun'],['Cortland · Ida Red'],['half bushel  $18',1.1]])),sid=atl.put('sidro',.62,.72,cartoncino([['CIDER',1.4],['gallon  $8'],['half  $5'],['Donuts',1.1]])),onor=atl.put('onore',.42,.3,tavola('PAY HERE','honor system',{bg:crema,ink:[.03,.03,.03],font:SANS}))
  for(const [u,w,h,r_] of [[-1.8,.86,.72,lav],[1.8,.62,.72,sid]]){box(X,F,u-w/2-.02,u+w/2+.02,1.14,1.165,y+1.62,y+1.66+h,wood,'fblrtd');foglio(X,F,u-w/2,u+w/2,1.17,y+1.64,y+1.64+h,r_)}
  box(X,F,.98,1.24,.62,.82,y+.86,y+1.12,iron,'fblrt');foglio(X,F,1.22,1.64,.99,y+.46,y+.76,onor)
  for(const u of [-1.8,0,1.8]){ // a bulb under an enamel shade on its cord from the rafters (white boxes hung there in the air)
    const c=at(F,u,.35,0);beam(X,[c[0],y+2.4,c[2]],[c[0],y+2.6,c[2]],.014,iron);tornio(X,c[0],c[2],[[0,y+2.44],[.03,y+2.43],[.04,y+2.39],[.13,y+2.31],[.125,y+2.305],[.035,y+2.37]],10,tr([.05,.13,.08]));tornio(X,c[0],c[2],[[0,y+2.255],[.03,y+2.275],[.034,y+2.31],[.016,y+2.36]],7,glow)
    const p=at(F,u,.6,0);if(u)P.luci.push({x:p[0],y:y+2.3,z:p[2],k:'portico'})}

  // the wagon: a flat deck on four wheels, stake sides, heaped
  const cu=5.6,cy=Math.max(...[[cu-1.8,-.8],[cu+1.8,-.8],[cu+1.8,.8],[cu-1.8,.8]].map(v=>g(...v)??-1e9));if(cy>-1e8){
    const G=frame(...at(F,cu,0,0).filter((_,i)=>i!==1),F.tx*.985+F.nx*.17,F.tz*.985+F.nz*.17,F.nx*.985-F.tx*.17,F.nz*.985-F.tz*.17),rim=tr([.36,.06,.04])
    box(M,G,-1.8,1.8,-.85,.85,cy+.66,cy+.74,wood,'fblrtd');for(const e of [-1,1]){box(M,G,-1.8,1.8,e*.84-.02,e*.84+.02,cy+.84,cy+.98,wood,'fblrt');box(X,G,-1.6,1.6,e*.45-.05,e*.45+.05,cy+.52,cy+.66,wood,'fblrd');for(const u of [-1.7,-.55,.55,1.7])box(X,G,u-.03,u+.03,e*.84-.05,e*.84+.05,cy+.66,cy+1.02,wood,'fblrt')
      // tyre, pressed steel rim with a rolled edge, hub: radius and offset from the tread in
      for(const u of [-1.2,1.2]){const p=at(G,u,e*.82,cy+.33),n=16,gomma=tr([.03,.03,.032]),fondo=tr([.2,.035,.024]),prof=[[.33,-.07,gomma],[.335,.05,gomma],[.31,.07,gomma],[.215,.072,rim],[.2,.088,rim],[.184,.086,fondo],[.168,.03,rim],[.07,.03,fondo],[.058,.09,rim],[0,.1]]
        for(let i=0;i<n;i++){const t0=TAU*i/n,t1=TAU*(i+1)/n,m=(t0+t1)/2,q=(t,[k,o])=>[p[0]+G.tx*Math.cos(t)*k+G.nx*o*e,p[1]+Math.sin(t)*k,p[2]+G.tz*Math.cos(t)*k+G.nz*o*e]
          for(let j=0;j<prof.length-1;j++){const [r0,o0,S_]=prof[j],[r1,o1]=prof[j+1],v=o1-o0,w=r0-r1,h=Math.hypot(v,w)||1,c=[q(t0,prof[j]),q(t1,prof[j]),q(t1,prof[j+1])];if(r1)c.push(q(t0,prof[j+1]))
            X.face(c,r1?[0,0,.1,0,.1,.1,0,.1]:[0,0,.1,0,.1,.1],S_,[(G.tx*Math.cos(m)*v+G.nx*e*w)/h,Math.sin(m)*v/h,(G.tz*Math.cos(m)*v+G.nz*e*w)/h])}}}}
    beam(X,at(G,-1.8,0,cy+.55),at(G,-3,.1,cy+.12),.07,iron)
    for(let i=0;i<30;i++){const top=i>21,q=top?i-22:i,u=top?-1.05+.6*(q%4)+.1*hash(i,1):-1.5+.42*(q%8)+.08*hash(i,2),o=top?-.25+.5*(q>3):-.55+.52*Math.floor(q/8)+.06*hash(i,3),p=at(G,u,o,0);zucca(X,p[0],cy+.74+(top?.24:0),p[2],.17+.06*hash(i,4),hash(i,5),{povera:1,rare:.1})}
  }
  // bales in steps, the best pumpkins on them, a shock of corn at each end
  const bu=-5.4,by=g(bu,0);if(by!=null){
    for(let i=0;i<3;i++)balla(X,F,bu-.98+.98*i,.1,by,i+H(5)*40,.03*(i-1));for(let i=0;i<2;i++)balla(X,F,bu-.49+.98*i,-.22,by+.36,i+H(6)*50)
    for(const [u,o,h,q] of [[-1.15,.18,.36,.18],[-.35,.22,.36,.13],[.3,.2,.36,.16],[1.1,.16,.36,.2],[-.55,-.2,.72,.21],[.05,-.22,.72,.15],[.55,-.2,.72,.19]]){const p=at(F,bu+u,o,0);zucca(X,p[0],by+h,p[2],q,hash(u*7+o,3),{rare:.35})}
    for(const e of [-1,1]){const q=at(F,bu+e*1.75,-.1,0),h=groundAt(q[0],q[2]);if(h!=null)granturco(X,q[0],h,q[2],H(7+e),{F,fiocco:[.58,.17,.02]})}}
  // rows on the grass, mums in blocks of one colour
  for(let i=0;i<30;i++){const u=-8.4+.62*(i%10)+.14*hash(i,6),o=1.15+.62*Math.floor(i/10)+.12*hash(i,7),h=g(u,o),p=at(F,u,o,0);if(h!=null&&hash(i,8)<.86)zucca(X,p[0],h,p[2],.12+.1*hash(i,9),hash(i,10),{povera:1,rare:.22})}
  for(let i=0;i<14;i++){const u=1.1+.6*(i%7)+.13*(hash(i,31)-.5),o=2.02+.6*(i>6)+.12*(hash(i,32)-.5),h=g(u,o),p=at(F,u,o,0);if(h!=null&&hash(i,33)<.88)vaso(X,p[0],h,p[2],.18+.05*hash(i,34),i*1.7,{pot:0,col:[.05,.2,.4,.55,.75,.05,.4][i%7],n:46})}
}
