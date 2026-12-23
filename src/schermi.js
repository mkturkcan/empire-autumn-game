// Schermi • the pictures on the screens of the salotti (salotti.js), drawn into the two canvases that every car has (cockpit-dials.js): the dials' one, 960 x 360, and the map's one, which grows to 512 x 467 for them.
// Light paper by day, dark by night, as such cars do it. Everything is live: speed, gear, brake lamps, range, the road ahead, the country around.
import {Vector3} from 'three'
import {heading,roadPoint,LENGTH,clamp,stageAt,sections,finishName,grade,bank} from './route.js'
import {label} from './instrument-type.js'
import {north} from './carta.js'

const {PI,sin,cos,round,max,min,hypot}=Math
const giorno={sfondo:'#e9eaea',carta:'rgba(238,239,236,.66)',velo:'rgba(250,250,249,.93)',nero:'#17191b',grigio:'#6f7579',chiaro:'#b9bec1',strada:'#c9ccce',riga:'#ffffff',via:'#2f6fe0',bordo:'#ffffff',nome:'#3a4044',alone:'rgba(246,247,245,.85)',verde:'#2f9d57'}
const notte={sfondo:'#14171a',carta:'rgba(16,20,24,.66)',velo:'rgba(22,26,30,.93)',nero:'#eef1f2',grigio:'#8d979d',chiaro:'#434b51',strada:'#23282d',riga:'#59636b',via:'#5b97ff',bordo:'#0c1116',nome:'#cdd5d8',alone:'rgba(10,14,17,.8)',verde:'#57c07c'}
const tondo=(c,x,y,w,h,r)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
const linea=(c,p,colour,w)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=colour;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke()}
const qui=new Vector3(),la=new Vector3()

// The left column, 181.7 x 360: gear, charge, speed, the car on its road, what is left of the charge, the climate.
function colonna(c,s,v,g,imperial,P,file){
  const W=181.7,H=360,b=8.7;c.save();c.fillStyle='#000';c.fillRect(0,0,W+2,H);c.beginPath();c.moveTo(W+2,b);c.arcTo(b,b,b,H,8);c.arcTo(b,H-b,W,H-b,8);c.lineTo(W+2,H-b);c.closePath();c.clip()
  c.fillStyle=P.sfondo;c.fillRect(0,0,W+2,H)
  // gear and charge
  const now=g==='R'?1:s.finished||s.parked?0:3;'PRND'.split('').forEach((t,i)=>label(c,t,24+i*13.5,24,i===now?11.5:9.5,i===now?P.nero:P.chiaro,i===now?700:560))
  const carica=clamp(1-(s.d/LENGTH)*.22-.09,.05,1);tondo(c,138,18.5,23,11,2.6);c.strokeStyle=P.grigio;c.lineWidth=1.1;c.stroke();c.fillStyle=P.grigio;c.fillRect(162,22,1.8,4);tondo(c,139.8,20.3,max(3,19.4*carica),7.4,1.4);c.fillStyle=P.verde;c.fill();label(c,round(carica*100)+'%',134,24,8.6,P.nero,560,'right')
  // speed
  label(c,v,95,66,43,P.nero,430);label(c,imperial?'MPH':'KM/H',95,98,8.6,P.grigio,600)
  // the car on its road, bent as the real one ahead
  const oy=132,suolo=300,cx=95;c.save();c.beginPath();c.rect(b,oy-14,W,suolo-oy+14);c.clip()
  const fall=t=>oy+(suolo-oy)*(1/(1+t*3.4)),larg=t=>78/(1+t*3.4),piega=t=>{const d=heading(min(LENGTH,s.d+8+t*62))-heading(s.d+4);return cx+clamp(d*t*92,-70,70)-(s.l||0)*0},T=Array.from({length:19},(_,i)=>i/18*2.6)
  c.beginPath();T.forEach((t,i)=>{const x=piega(t)-larg(t)*1.02,y=fall(t);i?c.lineTo(x,y):c.moveTo(x,y)});[...T].reverse().forEach(t=>c.lineTo(piega(t)+larg(t)*1.02,fall(t)));c.closePath();const G=c.createLinearGradient(0,oy,0,suolo);G.addColorStop(0,P.sfondo);G.addColorStop(.35,P.strada);G.addColorStop(1,P.strada);c.fillStyle=G;c.fill()
  for(const k of [-.86,.86])linea(c,T.map(t=>[piega(t)+k*larg(t),fall(t)]),P.riga,1.7)
  auto(c,cx,246,P,(s.brakeLight??s.brake??0)>.06,file);c.restore()
  // what is left
  const f=imperial?.621371:1,resto=round((s.portata??412)*f*carica);label(c,resto+(imperial?' mi':' km'),b+17,306,11,P.nero,580,'left');label(c,(max(0,LENGTH-s.d)*.001*f).toFixed(1)+' to go',W-11,306,9.4,P.grigio,540,'right')
  linea(c,[[b+12,317],[W,317]],P.strada,1);label(c,imperial?'68°':'20°',95,335,14.5,P.nero,480);linea(c,[[66,331.5],[62,335],[66,338.5]],P.grigio,1.5);linea(c,[[124,331.5],[128,335],[124,338.5]],P.grigio,1.5)
  c.restore()
}
// The car from behind and above: paint, glass, lamps.
function auto(c,x,y,P,frena,file){
  c.save();c.translate(x,y);const g=(a,b,q)=>{const e=c.createLinearGradient(0,a,0,b);q.forEach(([k,f])=>e.addColorStop(k,f));return e}
  c.beginPath();c.ellipse(0,26,37,8,0,0,2*PI);c.fillStyle='rgba(0,0,0,.28)';c.fill()
  for(const s of [-1,1]){tondo(c,s*30-5,8,10,20,3);c.fillStyle='#0b0c0d';c.fill()}
  c.beginPath();c.moveTo(-20,-40);c.bezierCurveTo(-24,-32,-31,-14,-34,2);c.bezierCurveTo(-36,12,-35,20,-33,24);c.quadraticCurveTo(0,29,33,24);c.bezierCurveTo(35,20,36,12,34,2);c.bezierCurveTo(31,-14,24,-32,20,-40);c.quadraticCurveTo(0,-45,-20,-40);c.closePath();c.fillStyle=g(-44,28,[[0,'#dfe3e6'],[.45,'#b9c0c5'],[.62,'#e6e9ea'],[1,'#878f95']]);c.fill()
  c.beginPath();c.moveTo(-17,-37);c.quadraticCurveTo(0,-41,17,-37);c.bezierCurveTo(21,-28,25,-16,27,-6);c.quadraticCurveTo(0,-1,-27,-6);c.bezierCurveTo(-25,-16,-21,-28,-17,-37);c.closePath();c.fillStyle=g(-40,-2,[[0,'#2b3136'],[.55,'#15191c'],[1,'#353d43']]);c.fill()
  c.beginPath();c.moveTo(-32,3);c.quadraticCurveTo(0,8,32,3);c.lineTo(32.6,7);c.quadraticCurveTo(0,12,-32.6,7);c.closePath();c.fillStyle=frena?'#ff2d1f':'#8e1a14';c.fill();if(frena){c.globalAlpha=.35;c.strokeStyle='#ff4a34';c.lineWidth=5;c.stroke();c.globalAlpha=1}
  tondo(c,-10,12.5,20,7,1.2);c.fillStyle='#eceeee';c.fill();c.restore()
}
// The country around, heading up, own car at x, y; names between x0 and x1, away from what is taken (preso).
function paese(c,s,atlas,P,{x,y,z,x0=0,x1=512,H,preso}){
  const theta=heading(s.d)+(s.yaw||0),car=roadPoint(s.d,s.l||0,0,qui)
  if(atlas?.paint){atlas.paint(c,car,theta,x,y,z);if(H>256){c.save();c.translate(0,256);atlas.paint(c,car,theta,x,y-256,z);c.restore()}}else{c.fillStyle='#7d8a72';c.fillRect(0,0,512,H)}
  c.fillStyle=P.carta;c.fillRect(0,0,512,H)
  const ct=cos(theta),sn=sin(theta),posto=(X,Z)=>{const u=(X-car.x)*z,w=(Z-car.z)*z;return [x+u*ct+w*sn,y+w*ct-u*sn]},via=[],p=la;for(let d=max(0,s.d-420);d<=min(LENGTH,s.d+1300);d+=6){roadPoint(d,0,0,p);via.push([d,...posto(p.x,p.z)])}
  const pezzo=(a,b_)=>via.filter(e=>e[0]>=a&&e[0]<=b_).map(e=>[e[1],e[2]]);linea(c,pezzo(0,LENGTH),P.bordo,12);linea(c,pezzo(0,s.d+3),P.chiaro,7);linea(c,pezzo(s.d,LENGTH),P.via,7.6)
  // names beside the road, never over each other
  preso.push([x-26,y-30,x+26,y+30]);const libero=a=>a[0]>x0+8&&a[2]<x1-18&&a[1]>14&&!preso.some(t=>a[0]<t[2]&&a[2]>t[0]&&a[1]<t[3]&&a[3]>t[1])&&!via.some(([,u,w])=>u>a[0]-7&&u<a[2]+7&&w>a[1]-7&&w<a[3]+7)
  for(const grande of [true,false])for(const n of atlas?.names??[]){if(!!n.town!==grande||hypot(n.x-car.x,n.z-car.z)>760)continue;const [u,w]=posto(n.x,n.z),t=grande?17:13.5,m=n.name.length*t*.28,h=t*.6,at=[[0,-t],[m+9,0],[-m-9,0],[0,t]].find(([a,e])=>libero([u+a-m,w+e-h,u+a+m,w+e+h]));if(!at)continue
    preso.push([u+at[0]-m-4,w+at[1]-h-4,u+at[0]+m+4,w+at[1]+h+4]);label(c,n.name,u+at[0],w+at[1],t,P.alone,1100);label(c,n.name,u+at[0],w+at[1],t,n.water?P.via:P.nome,grande?620:540);c.beginPath();c.arc(u,w,2.4,0,2*PI);c.fillStyle=P.nome;c.fill()}
  // own car
  c.save();c.translate(x,y);c.beginPath();c.arc(0,0,17,0,2*PI);c.fillStyle='rgba(47,111,224,.20)';c.fill();c.beginPath();c.moveTo(0,-14);c.lineTo(10,11);c.lineTo(0,5.5);c.lineTo(-10,11);c.closePath();c.fillStyle=P.via;c.strokeStyle='#fff';c.lineWidth=3;c.lineJoin='round';c.stroke();c.fill();c.restore();return theta
}
// What comes next: an arrow bent like the road ahead, how far, its name.
function prossimo(c,s,imperial,P,x,y,w){
  c.save();c.translate(x-14,y-24)
  const k=stageAt(s.d),poi=sections[k+1]??{name:finishName,start:LENGTH},m=max(0,poi.start-s.d),f=imperial?.621371:1,testo=m<155?round(m*(imperial?3.28084:1))+(imperial?' ft':' m'):(m*.001*f).toFixed(1)+(imperial?' mi':' km');
  c.save();c.shadowColor='rgba(0,0,0,.28)';c.shadowBlur=10;c.shadowOffsetY=2;tondo(c,14,24,w,66,11);c.fillStyle=P.velo;c.fill();c.restore()
  {const a=clamp((heading(min(LENGTH,s.d+70))-heading(s.d))*2.1,-1.1,1.1),X=42,Y=58;linea(c,[[X,Y+17],[X,Y+3],[X+sin(a)*17,Y+3-cos(a)*17]],P.via,4.6);const e=[X+sin(a)*17,Y+3-cos(a)*17];for(const d of [-1,1])linea(c,[e,[e[0]-sin(a+d*.72)*9,e[1]+cos(a+d*.72)*9]],P.via,4.6)}
  label(c,testo,72,47,20,P.nero,600,'left');label(c,poi.name,72,73,13,P.grigio,540,'left','',w-68);c.restore()
}
// The map of the lying screen, heading up, own car low in the middle: 512 x 467, the dock with the climate below.
function mappa(c,s,imperial,atlas,P){
  const W=512,H=467,b=11.3,dock=54.5
  c.fillStyle='#000';c.fillRect(0,0,W,H);c.save();c.beginPath();c.moveTo(-2,b);c.arcTo(W-b,b,W-b,H,10.4);c.arcTo(W-b,H-b,0,H-b,10.4);c.lineTo(-2,H-b);c.closePath();c.clip()
  const theta=paese(c,s,atlas,P,{x:250,y:300,z:.62,H,preso:[[0,0,262,104],[430,0,W,96],[0,H-dock-30,W,H]]});prossimo(c,s,imperial,P,14,24,236)
  // compass, two round keys
  {const rx=W-46,ry=48,n=theta-north;c.save();c.shadowColor='rgba(0,0,0,.25)';c.shadowBlur=7;c.beginPath();c.arc(rx,ry,20,0,2*PI);c.fillStyle=P.velo;c.fill();c.restore();c.save();c.translate(rx,ry);c.rotate(-n);c.beginPath();c.moveTo(0,-13);c.lineTo(5,0);c.lineTo(-5,0);c.closePath();c.fillStyle='#e0442f';c.fill();c.beginPath();c.moveTo(0,13);c.lineTo(5,0);c.lineTo(-5,0);c.closePath();c.fillStyle=P.chiaro;c.fill();c.restore()}
  // the dock: seats, fan, music, telephone, climate on the other side
  const Y=H-dock-b*.4;c.fillStyle=P.sfondo;c.fillRect(0,Y,W,dock+b);linea(c,[[0,Y],[W,Y]],P.strada,1);const m0=Y+24
  label(c,imperial?'70°':'21°',W-78,m0,18.5,P.nero,480);linea(c,[[W-113,m0-5],[W-118,m0],[W-113,m0+5]],P.grigio,1.9);linea(c,[[W-43,m0-5],[W-38,m0],[W-43,m0+5]],P.grigio,1.9)
  const icona=[X=>{for(let i=0;i<3;i++){const a=i*2*PI/3+(s.time??0)*2.2;c.beginPath();c.ellipse(X+cos(a)*6.2,m0+sin(a)*6.2,6.4,3.1,a+.5,0,2*PI);c.fillStyle=P.nero;c.fill()}},X=>{linea(c,[[X-5,m0+9],[X-5,m0-8],[X+8,m0-10.5],[X+8,m0+6]],P.nero,2.2);for(const [a,e] of [[-8.4,9.4],[4.6,6.6]]){c.beginPath();c.ellipse(X+a,m0+e,3.9,3,-.3,0,2*PI);c.fillStyle=P.nero;c.fill()}},X=>{linea(c,[[X-9,m0-6],[X-6,m0-10],[X-2,m0-4],[X-5,m0-1]],P.nero,2.6);linea(c,[[X-5,m0-1],[X+2,m0+6]],P.nero,2.6);linea(c,[[X+2,m0+6],[X+5,m0+3],[X+11,m0+6.6],[X+7,m0+10]],P.nero,2.6)},X=>{tondo(c,X-10,m0-10,20,20,4.6);c.strokeStyle=P.nero;c.lineWidth=2.1;c.stroke();linea(c,[[X-5,m0-3.4],[X+5,m0-3.4]],P.nero,1.9);linea(c,[[X-5,m0+3.4],[X+5,m0+3.4]],P.nero,1.9)}]
  icona.forEach((f,i)=>f(66+i*62));c.restore()
}
// own dials of a car for cockpit-dials.js. alta: height of the map's canvas (512 wide).
const volta=file=>({alta:467,plate(c){c.fillStyle='#000';c.fillRect(0,0,960,360)},live(c,s,v,g,left,imperial,headlights){colonna(c,s,v,g,imperial,headlights>.12?notte:giorno,file)},mappa(c,s,imperial,atlas,headlights){mappa(c,s,imperial,atlas,headlights>.12?notte:giorno)}})
// ---------------------------------------------------------------- the house Mohawk: two round dials with rings of metal on them, between them what a driver asks; a screen beside
const A0=PI*.76,A1=PI*2.24,arco=(c,x,y,r,a,b,colour,w)=>{c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=colour;c.lineWidth=w;c.lineCap='butt';c.stroke()}
const scala=imperial=>imperial?[140,20,10]:[220,20,10]
function quadrante(c,x,y,R,top,passo,mezzo,text,rosso=2,k_=null){
  const g=c.createRadialGradient(x,y+R*.2,R*.1,x,y,R);g.addColorStop(0,k_?'#1b1611':'#14181b');g.addColorStop(.75,k_?'#0d0a07':'#090b0d');g.addColorStop(1,'#020303');c.beginPath();c.arc(x,y,R,0,2*PI);c.fillStyle=g;c.fill()
  for(let v=0;v<=top+1e-6;v+=mezzo){const t=v/top,a=A0+(A1-A0)*t,grande=Math.abs(v/passo-round(v/passo))<1e-6,k=grande?.86:.905;c.beginPath();c.moveTo(x+cos(a)*R*k,y+sin(a)*R*k);c.lineTo(x+cos(a)*R*.965,y+sin(a)*R*.965);c.strokeStyle=t>rosso?'#e0402c':grande?k_??'#eef0ef':k_?'#a39678':'#8f979b';c.lineWidth=grande?3.6:1.9;c.lineCap='butt';c.stroke();if(grande)label(c,text(v),x+cos(a)*R*.70,y+sin(a)*R*.70,k_?22:19,t>rosso?'#ff6a55':k_??'#eef0ef',560)}
  if(rosso<1)arco(c,x,y,R*.985,A0+(A1-A0)*rosso,A1,'#c8321f',4)
}
function lancetta(c,x,y,R,t,tinta){
  const a=A0+(A1-A0)*clamp(t,0,1);arco(c,x,y,R*.985,A0,a,tinta.arco,5);c.save();c.translate(x,y);c.rotate(a);const g=c.createLinearGradient(R*.44,0,R*.93,0);g.addColorStop(0,tinta.lama0);g.addColorStop(1,tinta.lama);c.beginPath();c.moveTo(R*.44,-3.6);c.lineTo(R*.93,-1.5);c.lineTo(R*.93,1.5);c.lineTo(R*.44,3.6);c.closePath();c.fillStyle=g;c.fill();c.restore()
}
const giriMax=s=>s.maxRPM<3200?3000:s.maxRPM<4600?5000:s.maxRPM<7600?8000:9000
function plancia(tinta){
  const L=192,Q=768,cy=180,R=160
  return {
    plate(c,imperial){c.fillStyle='#000';c.fillRect(0,0,960,360);const [top,p,m]=scala(imperial);quadrante(c,L,cy,R,top,p,m,v=>v);label(c,imperial?'mph':'km/h',L,cy+66,15,'#9aa2a6',540)},
    live(c,s,v,g,left,imperial){
      const [top]=scala(imperial),full=giriMax(s);quadrante(c,Q,cy,R,full/1000,1,.5,v=>v,(s.maxRPM??6500)/full);label(c,'x 1000 rpm',Q,cy+66,13,'#9aa2a6',520)
      lancetta(c,L,cy,R,v/top,tinta);lancetta(c,Q,cy,R,(s.rpm??0)/full,tinta)
      label(c,v,L,cy+4,46,'#f4f5f3',470);label(c,g==='R'?'R':'D',Q,cy+2,48,'#f4f5f3',520);if(g!=='R'&&g!=='N')label(c,g,Q+33,cy+14,19,tinta.lama,600)
      // between: road left, what is in the tank, the lane with the car on it
      const f=imperial?.621371:1,t=clamp(1-(s.d/LENGTH)*.16-.12,.05,1);label(c,left.toFixed(1)+(imperial?' mi':' km'),480,58,25,'#f0f2f1',520);label(c,'to '+finishName,480,86,13,'#8f979b',520,'center','',190)
      const oy=116,su=262,fall=e=>oy+(su-oy)/(1+e*3.2),lar=e=>92/(1+e*3.2),pie=e=>480+clamp((heading(min(LENGTH,s.d+8+e*62))-heading(s.d+4))*e*100,-80,80),T=Array.from({length:17},(_,i)=>i/16*2.4);for(const k of [-1,1])linea(c,T.map(e=>[pie(e)+k*lar(e),fall(e)]),tinta.corsia,3.2)
      c.save();c.translate(480,224);c.scale(1.12,1.12);auto(c,0,0,notte,(s.brakeLight??s.brake??0)>.06);c.restore()
      label(c,round(395*f*t)+(imperial?' mi':' km'),480,300,17,'#e8ebea',540);tondo(c,410,318,140,7,3.5);c.fillStyle='#2a3034';c.fill();tondo(c,410,318,140*t,7,3.5);c.fillStyle=tinta.lama;c.fill()
    },
    alta:279,mappa(c,s,imperial,atlas,headlights){schermata(c,s,imperial,atlas,headlights>.12?notte:giorno,tinta)}
  }
}
// The free-standing screen, 512 x 279: a rail of keys, the map, on the right the weather and what is playing.
function schermata(c,s,imperial,atlas,P,tinta){
  const W=512,H=279,b=6.5;c.fillStyle='#000';c.fillRect(0,0,W,H);c.save();tondo(c,b,b,W-2*b,H-2*b,9);c.clip()
  paese(c,s,atlas,P,{x:206,y:186,z:.52,x0:44,x1:356,H,preso:[[0,0,250,86],[356,0,512,H]]});prossimo(c,s,imperial,P,54,17,190)
  c.fillStyle=P.sfondo;c.fillRect(0,0,44,H);c.fillRect(356,0,W-356,H)
  const I=[q=>{tondo(c,18,q-8,16,16,3);c.stroke()},q=>{c.beginPath();c.moveTo(26,q-10);c.lineTo(34,q+8);c.lineTo(26,q+3.5);c.lineTo(18,q+8);c.closePath();c.fillStyle=P.via;c.fill()},q=>{c.beginPath();c.moveTo(22,q+7);c.lineTo(22,q-7);c.lineTo(32,q-9);c.lineTo(32,q+5);c.stroke();for(const [x,y] of [[19.6,q+7.4],[29.6,q+5.4]]){c.beginPath();c.ellipse(x,y,2.8,2.2,-.3,0,2*PI);c.fillStyle=P.nero;c.fill()}},q=>{linea(c,[[19,q-5],[22,q-8],[25,q-3.5],[23,q-1.5]],P.nero,2);linea(c,[[23,q-1.5],[28,q+3.5]],P.nero,2);linea(c,[[28,q+3.5],[30,q+1.5],[34,q+4.5],[31,q+7.5]],P.nero,2)},q=>{for(const k of [-5,0,5])linea(c,[[18,q+k],[34,q+k]],P.nero,1.8)}];I.forEach((f,i)=>{c.strokeStyle=P.nero;c.lineWidth=2;c.lineJoin='round';f(38+i*50)})
  // weather, then the set
  tondo(c,364,16,132,66,9);c.fillStyle=P.velo;c.fill();const tempo=[['Partly sunny',49,9],['After rain',46,8],['Rain',44,7],['Clear',52,11],['Snow',30,-1],['Storm',41,5]][s.weather??3]??['Outside',48,9];label(c,tempo[imperial?1:2]+'°',376,41,25,P.nero,480,'left');label(c,'Oct 14',486,42,12,P.grigio,540,'right');label(c,tempo[0],376,66,12,P.grigio,540,'left')
  tondo(c,364,90,132,174,9);c.fillStyle=P.velo;c.fill();const g=c.createLinearGradient(376,102,484,182);g.addColorStop(0,'#c65a24');g.addColorStop(.5,'#7a2f22');g.addColorStop(1,'#1d2b36');tondo(c,376,102,108,84,6);c.fillStyle=g;c.fill();c.save();c.clip();for(const [y,t] of [[160,'rgba(20,30,36,.55)'],[170,'rgba(14,22,28,.75)']]){c.beginPath();c.moveTo(376,190);for(let i=0;i<=18;i++)c.lineTo(376+i*6,y-9*sin(i*.7+y)-5*sin(i*1.9));c.lineTo(484,190);c.closePath();c.fillStyle=t;c.fill()}c.restore()
  label(c,'Leaf Season',376,203,14.5,P.nero,600,'left','',108);label(c,'Three Pines Trio',376,220,11,P.grigio,530,'left','',108);const k=((s.time??0)%214)/214;linea(c,[[377,234],[483,234]],P.chiaro,2.4);linea(c,[[377,234],[377+106*k,234]],tinta.lama,2.4)
  linea(c,[[411,246],[404,251],[411,256]],P.nero,2.4);linea(c,[[449,246],[456,251],[449,256]],P.nero,2.4);linea(c,[[427,246],[427,256]],P.nero,3);linea(c,[[433,246],[433,256]],P.nero,3);c.restore()
}
// ---------------------------------------------------------------- the house Ironwood: cream figures on dark brown, two big dials, between them four small ones as a truck has them
const crema='#efe5cf',sabbia='#a89b82',arancio='#ff8a3a'
function tondino(c,x,y,R,t,a,b,nome,testo,caldo){
  const A=PI*.82,B=PI*2.18,P=u=>A+(B-A)*u,g=c.createRadialGradient(x,y,R*.1,x,y,R);g.addColorStop(0,'#1c1712');g.addColorStop(1,'#080604');c.beginPath();c.arc(x,y,R,0,2*PI);c.fillStyle=g;c.fill()
  if(caldo)arco(c,x,y,R*.90,P(caldo[0]),P(caldo[1]),'#c8321f',5)
  for(let i=0;i<=8;i++){const u=P(i/8),k=i%4?.82:.74;linea(c,[[x+cos(u)*R*k,y+sin(u)*R*k],[x+cos(u)*R*.91,y+sin(u)*R*.91]],i%4?sabbia:crema,i%4?1.7:2.9)}
  label(c,a,x+cos(A)*R*.60,y+sin(A)*R*.60,13,crema,600);label(c,b,x+cos(B)*R*.60,y+sin(B)*R*.60,13,crema,600)
  label(c,nome,x,y+R*.66,11,sabbia,620,'center','wide');label(c,testo,x,y+R*.37,13,crema,580,'center','',42)
  const u=P(clamp(t,0,1));linea(c,[[x-cos(u)*R*.18,y-sin(u)*R*.18],[x+cos(u)*R*.76,y+sin(u)*R*.76]],arancio,3.4);c.beginPath();c.arc(x,y,R*.12,0,2*PI);c.fillStyle='#2b251d';c.fill()
}
const sterro={arco:'rgba(255,138,58,.80)',lama:arancio,lama0:'rgba(255,138,58,.20)'},camion={
  plate(c,imperial){c.fillStyle='#050403';c.fillRect(0,0,960,360);const [top,p,m]=imperial?[120,20,10]:[200,20,10];quadrante(c,168,180,150,top,p,m,v=>v,2,crema);label(c,imperial?'mph':'km/h',168,235,15,sabbia,560)},
  live(c,s,v,g,left,imperial){
    const top=imperial?120:200,limite=s.maxRPM??5600,full=max(3,Math.ceil(limite/1000))*1000,run=clamp(((s.rpm??900)-600)/(limite-600),0,1),sforzo=clamp(s.driveLoad||0,0,1);quadrante(c,792,180,150,full/1000,1,.5,v=>v,limite/full,crema);label(c,'x 1000 rpm',792,235,13,sabbia,540)
    lancetta(c,168,180,150,v/top,sterro);lancetta(c,792,180,150,(s.rpm??0)/full,sterro);label(c,v,168,182,46,crema,480)
    if(g==='R'||g==='N'||s.parked||s.finished)label(c,g==='R'?'R':g==='N'?'N':'P',792,180,50,crema,540);else{label(c,'D',782,180,50,crema,540);label(c,g,818,194,20,arancio,620)}
    const f=clamp(1-(s.d/LENGTH)*.16-.22,.05,1),olio=clamp(.30+.42*run,0,1),acqua=.52+.03*sforzo,volt=clamp(.62-(s.lamps>.12?.04:0)+.02*run,0,1)
    tondino(c,403,85,65,olio,'0','80','OIL',round(olio*80)+' psi');tondino(c,557,85,65,acqua,'C','H','COOLANT',imperial?round(125+acqua*140)+'°F':round(52+acqua*78)+'°C',[.86,1]);tondino(c,403,225,65,f,'E','F','FUEL',round((imperial?410:660)*f)+(imperial?' mi':' km'),[0,.10]);tondino(c,557,225,65,volt,'8','18','VOLTS',(8+10*volt).toFixed(1),[.86,1])
    label(c,left.toFixed(1)+(imperial?' mi':' km')+' to '+finishName,480,316,13,sabbia,540,'center','',290)
  },
  alta:273,mappa(c,s,imperial,atlas,headlights){cassone(c,s,imperial,atlas,headlights>.12?notte:giorno)}
}
// The truck's screen, 512 x 273: direction and weather above the map; on the right how the truck stands, and its tires.
function cassone(c,s,imperial,atlas,P){
  const W=512,H=273,b=5.5,x1=330;c.fillStyle='#000';c.fillRect(0,0,W,H);c.save();tondo(c,b,b,W-2*b,H-2*b,9);c.clip()
  const theta=paese(c,s,atlas,P,{x:168,y:200,z:.52,x0:6,x1,H,preso:[[0,0,250,108],[x1,0,512,H]]});prossimo(c,s,imperial,P,18,42,196);c.fillStyle=P.sfondo;c.fillRect(0,0,W,32);c.fillRect(x1,0,W-x1,H)
  const rosa=['N','NE','E','SE','S','SW','W','NW'],q=((theta-north)/(PI/4)%8+8)%8;label(c,rosa[round(q)%8],20,19,16,P.nero,640,'left');label(c,'Oct 14',62,19,12,P.grigio,560,'left');const tempo=[[49,9],[46,8],[44,7],[52,11],[30,-1],[41,5]][s.weather??3]??[48,9];label(c,tempo[imperial?0:1]+'°',x1-14,19,15,P.nero,560,'right')
  const carta=(y,h,t)=>{tondo(c,x1+8,y,W-x1-22,h,9);c.fillStyle=P.velo;c.fill();label(c,t,x1+20,y+15,11.5,P.grigio,580,'left')}
  // from behind and from the side, each tilted as the road is
  carta(12,120,'Level');const gradi=180/PI,rollio=Math.atan(bank(s.d)),salita=Math.atan(grade(s.d))*(cos(s.yaw||0)<0?-1:1);c.lineJoin='round'
  c.save();c.translate(x1+50,70);c.rotate(rollio);c.fillStyle=P.nero;for(const k of [-1,1]){tondo(c,k*17-4,10,8,15,2);c.fill()}tondo(c,-22,-8,44,22,4);c.fillStyle='#8a4a22';c.fill();c.beginPath();c.moveTo(-18,-8);c.lineTo(-14,-24);c.lineTo(14,-24);c.lineTo(18,-8);c.closePath();c.fill();c.beginPath();c.moveTo(-14.5,-9);c.lineTo(-11.6,-21);c.lineTo(11.6,-21);c.lineTo(14.5,-9);c.closePath();c.fillStyle='#1c2226';c.fill();c.fillStyle='#d23a26';for(const k of [-1,1])c.fillRect(k*20-1.6,-5,3.2,10);c.restore()
  c.save();c.translate(x1+122,70);c.rotate(-salita);tondo(c,-33,-6,66,17,3);c.fillStyle='#8a4a22';c.fill();c.beginPath();c.moveTo(-6,-6);c.lineTo(-3,-22);c.lineTo(12,-22);c.lineTo(20,-6);c.closePath();c.fill();c.beginPath();c.moveTo(-2.5,-7);c.lineTo(-.4,-19);c.lineTo(10.6,-19);c.lineTo(16.6,-7);c.closePath();c.fillStyle='#1c2226';c.fill();for(const k of [-20,20]){c.beginPath();c.arc(k,12,8,0,2*PI);c.fillStyle=P.nero;c.fill();c.beginPath();c.arc(k,12,3.4,0,2*PI);c.fillStyle=P.chiaro;c.fill()}c.restore()
  label(c,Math.abs(rollio*gradi).toFixed(0)+'°',x1+50,116,16,P.nero,560);label(c,(salita<0?'−':'')+Math.abs(salita*gradi).toFixed(0)+'°',x1+122,116,16,P.nero,560)
  carta(140,120,imperial?'Tires, psi':'Tires, kPa');const X=x1+86;tondo(c,X-15,160,30,88,7);c.fillStyle='#8a4a22';c.fill();tondo(c,X-12,176,24,22,3);c.fillStyle='#1c2226';c.fill();tondo(c,X-12,208,24,36,2);c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=1.6;c.stroke();c.fillStyle=P.nero;for(const k of [-1,1])for(const y of [168,222]){tondo(c,X+k*18-3.5,y,7,18,2);c.fill()}
  ;[[-1,177,65],[1,177,65],[-1,231,78],[1,231,79]].forEach(([k,y,p])=>label(c,imperial?p:round(p*6.895),X+k*44,y,17,P.nero,540));c.restore()
}
// ---------------------------------------------------------------- the long glass of the wagon: a broad arc with the speed in it, the lane beside it, no needles
const lunga=tinta=>({alta:168,plate(c){c.fillStyle='#000';c.fillRect(0,0,960,360)},live(c,s,v,g,left,imperial){
    const top=imperial?120:200,x=300,y=196,R=150,f=imperial?.621371:1;arco(c,x,y,R,A0,A1,'#1d2427',15);{const G=c.createLinearGradient(x-R,0,x+R,0);G.addColorStop(0,tinta.scuro);G.addColorStop(1,tinta.lama);arco(c,x,y,R,A0,A0+(A1-A0)*clamp(v/top,.004,1),G,15)}
    for(let i=0;i<=6;i++){const a=A0+(A1-A0)*i/6;label(c,round(top*i/6),x+cos(a)*R*.80,y+sin(a)*R*.80,14,'#7e898e',540)}
    label(c,v,x,y-4,80,'#f2f5f4',430);label(c,imperial?'mph':'km/h',x,y+52,17,'#8f9a9f',560);label(c,g==='R'?'R':g==='N'?'N':s.parked||s.finished?'P':'D',x,y+100,30,tinta.lama,640)
    // power on the left: green below, white above
    const P=clamp((s.driveLoad??0),0,1);tondo(c,62,58,16,250,8);c.fillStyle='#1d2427';c.fill();const h=max(10,250*(.06+.94*P));tondo(c,62,308-h,16,h,8);c.fillStyle=P>.75?'#f2f5f4':tinta.lama;c.fill();label(c,'PWR',70,328,13,'#7e898e',580);label(c,(s.rpm??0)>0?((s.rpm??0)/1000).toFixed(1):'0',70,40,17,'#c9d1d4',560)
    // the lane with the car on it, and what lies ahead
    const cx=700,oy=92,su=300,fall=e=>oy+(su-oy)/(1+e*3.2),lar=e=>150/(1+e*3.2),pie=e=>cx+clamp((heading(min(LENGTH,s.d+8+e*62))-heading(s.d+4))*e*150,-130,130),T=Array.from({length:17},(_,i)=>i/16*2.4);c.beginPath();T.forEach((e,i)=>{const X=pie(e)-lar(e);i?c.lineTo(X,fall(e)):c.moveTo(X,fall(e))});[...T].reverse().forEach(e=>c.lineTo(pie(e)+lar(e),fall(e)));c.closePath();c.fillStyle='#11171a';c.fill();for(const k of [-1,1])linea(c,T.map(e=>[pie(e)+k*lar(e),fall(e)]),tinta.lama,4)
    c.save();c.translate(cx,232);c.scale(1.7,1.7);auto(c,0,0,notte,(s.brakeLight??s.brake??0)>.06);c.restore()
    const t=clamp(1-(s.d/LENGTH)*.16-.18,.05,1);label(c,left.toFixed(1)+(imperial?' mi':' km'),560,44,26,'#eef2f1',540,'left');label(c,'to '+finishName,560,70,14,'#8f9a9f',540,'left','',210);label(c,round(560*f*t)+(imperial?' mi':' km'),888,44,20,'#c9d1d4',540,'right');tondo(c,790,62,98,7,3.5);c.fillStyle='#2a3236';c.fill();tondo(c,790,62,98*t,7,3.5);c.fillStyle=tinta.lama;c.fill()
  },mappa(c,s,imperial,atlas,headlights){striscia(c,s,imperial,atlas,headlights>.12?notte:giorno,tinta)}})
// The other half of it, 512 x 168: the map from edge to edge, on the right the weather and what is playing.
function striscia(c,s,imperial,atlas,P,tinta){
  const W=512,H=168,b=3;c.fillStyle='#000';c.fillRect(0,0,W,H);c.save();tondo(c,b,b,W-2*b,H-2*b,10);c.clip();paese(c,s,atlas,P,{x:250,y:118,z:.50,x0:4,x1:372,H,preso:[[0,0,206,84],[372,0,512,H]]});prossimo(c,s,imperial,P,12,12,176);c.fillStyle=P.sfondo;c.fillRect(372,0,W-372,H)
  const tempo=[['Partly sunny',49,9],['After rain',46,8],['Rain',44,7],['Clear',52,11],['Snow',30,-1],['Storm',41,5]][s.weather??3]??['Outside',48,9];label(c,tempo[imperial?1:2]+'°',386,23,24,P.nero,480,'left');label(c,'Oct 14',498,23,12,P.grigio,540,'right');label(c,tempo[0],386,43,12,P.grigio,540,'left');linea(c,[[386,56],[498,56]],P.strada,1.4)
  const g=c.createLinearGradient(386,66,430,110);g.addColorStop(0,tinta.lama);g.addColorStop(1,'#14303a');tondo(c,386,68,42,42,5);c.fillStyle=g;c.fill();label(c,'Leaf Season',436,82,13.5,P.nero,600,'left','',64);label(c,'Three Pines',436,100,11.5,P.grigio,540,'left','',64);const k=((s.time??0)%214)/214;linea(c,[[387,124],[497,124]],P.chiaro,2.6);linea(c,[[387,124],[387+110*k,124]],tinta.lama,2.6)
  linea(c,[[414,140],[406,146],[414,152]],P.nero,2.6);linea(c,[[470,140],[478,146],[470,152]],P.nero,2.6);linea(c,[[438,140],[438,152]],P.nero,3.2);linea(c,[[446,140],[446,152]],P.nero,3.2);c.restore()
}
export const schermi={crew:camion,wagon:lunga({lama:'#39c6b4',scuro:'#11514b'}),berlina:plancia({arco:'rgba(120,176,255,.85)',lama:'#86b8ff',lama0:'rgba(134,184,255,.15)',corsia:'#4f8f7a'}),suv:plancia({arco:'rgba(255,120,46,.85)',lama:'#ff7a2e',lama0:'rgba(255,122,46,.15)',corsia:'#4f7fb8'}),trillium:volta('trillium'),shale:volta('shale'),keuka:volta('keuka')}
