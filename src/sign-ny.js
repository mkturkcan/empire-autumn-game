// The road signs of the real New York roads: which plates there are, their true
// sizes in inches, how they are printed, the blanks, the posts, and where each
// lies in the one atlas. sign-rilievo.js says where they stand; a plate is made
// when somebody asks for it, cella(kind, words), so each road carries its own.
// Shapes and legends after the MUTCD and the New York supplement. In the
// Adirondack Park the guide signs are yellow on brown (6 NYCRR 195.4), in the
// Catskill Park white on green under a header with the park's name (TSMI 20-03).
import {Vector3} from 'three'
import {real,roadPoint} from './route.js'
import {faces,atlas} from './sign-layout.js'
import {kits} from './sign-kits.js'
import {strada as gotica,misura,scudoNY} from './sign-font.js'

const {min,max,abs,PI,sin,cos,hypot,ceil}=Math,I=.0254
export const parco=real?/^(ny9n|ny86|ny73|whiteface)$/.test(real.id)?'adirondack':real.id==='ny23a'?'catskill':'':''
const W='#e4e4de',K='#17181a',Y='#f5c414',G='#0a5f3e',B='#53301b',O='#f3b72c',R='#ad1d25'
const guida=parco==='adirondack'?{base:B,ink:O}:{base:G,ink:W}

// ---- printing. All in inches from the upper left corner of the plate.
const T=(c,t,x,y,h,w,col=K,o)=>gotica(c,t,x,y,h,w,col,o)
function via(c,col,f,mode='fill',lw=1){c.beginPath();f();c[mode+'Style']=col;c.lineWidth=lw;c[mode]()}
const poli=(c,P,col)=>via(c,col,()=>{P.forEach((p,i)=>c[i?'lineTo':'moveTo'](p[0],p[1]));c.closePath()})
const bordo=(c,w,h,r,a,s,col)=>via(c,col,()=>c.roundRect(a+s/2,a+s/2,w-2*a-s,h-2*a-s,max(.1,r-a-s/2)),'stroke',s)
const punta=(c,x,y,ux,uy,l,b,col)=>poli(c,[[x-uy*b,y+ux*b],[x+ux*l,y+uy*l],[x+uy*b,y-ux*b]],col)
const tratto=(c,d,lw,col=K)=>{c.lineCap='butt';c.lineJoin='round';c.strokeStyle=col;c.lineWidth=lw;c.stroke(new Path2D(d))}
// a diamond is stored as the square it is cut from; its picture stands on the corner
const rombo=(c,s,f)=>{c.save();c.translate(s/2,s/2);c.rotate(PI/4);c.save();c.rotate(-PI/4);c.translate(-s/2,-s/2);bordo(c,s,s,1.9,.42,.62,K);c.restore();f(c);c.restore()}
const avvisi={
  turn:c=>{tratto(c,'M-5.2 10.4 V-.4 Q-5.2 -3.6 -2 -3.6 H4',3.9);punta(c,3.4,-3.6,1,0,8.4,6.1,K)},
  curve:c=>{tratto(c,'M-5 10.8 V6.2 C-5 .9 -3 -1.6 1.4 -5.1',3.9);punta(c,.9,-4.7,.78,-.626,9.2,6.1,K)},
  reverseturn:c=>{tratto(c,'M-5 11 V5.8 Q-5 3 -2.2 3 H2.2 Q5 3 5 .2 V-3.6',3.6);punta(c,5,-3,0,-1,8.4,5.6,K)},
  reversecurve:c=>{tratto(c,'M-4.4 11.2 V8 C-4.4 2.4 4.4 4.4 4.4 -1.4 V-3.6',3.6);punta(c,4.4,-3,0,-1,8.6,5.6,K)},
  winding:c=>{tratto(c,'M-3 12 V10.8 C-3 6.6 3.8 7.2 3.8 3.2 C3.8 -.8 -3 -.2 -3 -4 V-5.2',3.5);punta(c,-3,-4.6,0,-1,8.4,5.5,K)},
  hairpin:c=>{tratto(c,'M-5.2 10.8 V-2.6 C-5.2 -11 5.2 -11 5.2 -2.6 V1.8',3.6);punta(c,5.2,1.2,0,1,8.4,5.6,K)},
  deer:c=>cervo(c),
  rocks:c=>{T(c,'FALLEN',0,-3.1,5,22,K,{wide:1.04});T(c,'ROCKS',0,3.9,5,22,K,{wide:1.04})},
  stopahead:c=>{const k=5.9;c.save();c.translate(0,3.6);poli(c,ott(k+.7),W);poli(c,ott(k),R);c.restore();tratto(c,'M0 -4.6 V-9',2.6);punta(c,0,-8.4,0,-1,5.6,3.9,K)}
}
const ott=k=>{const a=k*.4142;return [[-a,-k],[a,-k],[k,-a],[k,a],[a,k],[-a,k],[-k,a],[-k,-a]]}
// W11-3: a white-tailed buck in mid leap, on a field of 100 by 70
function cervo(c){
  c.save();c.scale(.232,.232);c.translate(-51,-45);c.fillStyle=c.strokeStyle=K;c.lineJoin='round';c.lineCap='round'
  c.fill(new Path2D('M10.5 34.6 C9.4 33 10 31.2 12 30 L18.4 25.6 C20 24.4 21.6 23.6 23.6 23.4 L25.4 18.6 L28.6 22.6 C29.4 25.6 30.4 27.4 33 29.4 C38 33.2 43.6 34.6 50 34.8 C57.6 35 64.4 33.6 71 34.2 C73.4 34.4 75.4 34.6 77 35.6 L83.6 29.4 C85.4 28.4 86.8 29.6 86.2 31.4 L81 40.6 C82.4 43.6 83 46.6 83.4 49.4 C84 52.6 85.4 54.6 88 56.4 L97 62.4 C98.6 63.6 99 64.8 98.6 66.4 L102.4 72.4 C102.8 73.6 101.6 74.2 100.4 73.8 L95.4 71.6 C94.4 70.8 94.2 69.8 94.2 68.6 L82.2 61.6 L89.6 73.4 C90.4 74.6 90.4 75.6 89.8 76.8 L91 82.4 C91 83.6 89.6 83.8 88.8 83 L85.4 78.6 C84.8 77.6 85 76.6 85.2 75.6 L73 61.4 C70 58.4 68.4 56.4 66.6 53.6 C59.8 54.6 52.6 54.8 46 53 C44 55.2 41 56.6 37.6 57 L27 58.4 L23.4 66.6 C22.8 68 21.4 68.4 20.2 68 L15.4 70.6 C14 71 13.2 69.8 13.8 68.8 L17.4 65.4 L20.6 56.4 C21.2 54.8 22.2 54 23.8 53.6 L33 50.8 L18.8 51.6 L10.6 58.6 C9.6 59.4 8.6 59.4 7.6 58.8 L2.6 60 C1.2 60 .8 58.6 1.8 57.8 L6.4 55.4 L14.8 47.6 C15.8 46.6 16.8 46.2 18.2 46.2 L32.4 45.2 C29.6 42.6 27.6 39.8 26.2 36.4 C25.2 34.8 23.6 34.4 21.6 34.8 L14 36.6 C12.4 36.8 11.4 36 10.5 34.6 Z'))
  c.lineWidth=2;c.stroke(new Path2D('M23.6 24 C20.4 18.6 20 12.6 23.4 7 M21.4 15.4 L16 11 M22.4 11 L18.6 6 M27.4 23 C27.6 17.6 30.6 13.4 36 11 M29 17 L27.6 10.6 M32 13.6 L32.6 8'))
  c.restore()
}
// the New York shield (M1-5, NYM3-1), measured on the State's own drawing, in a box w by h
const scudo=(c,x,y,w,h,col=W)=>via(c,col,()=>scudoNY(c,x,y,w,h))
// the picture over the signs in the Catskill Park
function testata(c,w,h){
  c.fillStyle='#5a3820';c.fillRect(0,0,w,h);const a=h*.1;c.save();c.beginPath();c.roundRect(a,a,w-2*a,h-2*a,h*.16);c.clip()
  const s=c.createLinearGradient(0,a,0,h*.7);s.addColorStop(0,'#5fa6d8');s.addColorStop(1,'#d6e6ea');c.fillStyle=s;c.fillRect(0,0,w,h)
  const cresta=(y0,k,col,f)=>via(c,col,()=>{c.moveTo(0,h);for(let i=0;i<=40;i++){const u=i/40;c.lineTo(w*u,h*(y0-k*f(u)))}c.lineTo(w,h);c.closePath()})
  cresta(.62,.4,'#1f4a36',u=>.55+.45*sin(u*5.2+.6)+.1*sin(u*17));cresta(.74,.26,'#2f6a3c',u=>.5+.5*sin(u*7.3+2.6)+.08*sin(u*23))
  for(let i=0;i<26;i++){const x=w*(.02+i*.038),t=h*(.16+.06*((i*7)%5)/4);poli(c,[[x-h*.07,h*.86],[x,h*.86-t],[x+h*.07,h*.86]],i%3?'#6f9a3a':'#8db04a')}
  via(c,'#bfe0ec',()=>{c.moveTo(w*.3,h);c.bezierCurveTo(w*.36,h*.86,w*.27,h*.8,w*.33,h*.68);c.lineTo(w*.345,h*.68);c.bezierCurveTo(w*.3,h*.8,w*.42,h*.86,w*.38,h);c.closePath()})
  via(c,'#5a3820',()=>{c.moveTo(w*.4,h);c.quadraticCurveTo(w*.47,h*.55,w*.62,h*.55);c.lineTo(w,h*.55);c.lineTo(w,h);c.closePath()})
  c.restore();c.save();c.translate(w*.735,h*.765);c.scale(.01,.01);c.font='700 '+h*24+'px Georgia,"Times New Roman",serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f2bf3a';const m=c.measureText('CATSKILL PARK').width,k=min(1,w*48/m);c.scale(k,1);c.fillText('CATSKILL PARK',0,0);c.restore()
}
// the round placard of the Catskill Park beside a street name (TSMI 20-03)
function disco(c,x,y,r){
  c.save();c.translate(x,y);via(c,'#4a1c18',()=>c.arc(0,0,r,0,7));c.beginPath();c.arc(0,0,r*.92,0,7);c.clip();const s=c.createLinearGradient(0,-r,0,r*.3);s.addColorStop(0,'#cfe0ea');s.addColorStop(1,'#1f55a8');c.fillStyle=s;c.fillRect(-r,-r,2*r,2*r)
  via(c,'#1d5a34',()=>{c.moveTo(-r,r*.3);c.quadraticCurveTo(-r*.3,-r*.1,r*.1,r*.2);c.quadraticCurveTo(r*.5,-r*.3,r,r*.2);c.lineTo(r,r);c.lineTo(-r,r);c.closePath()});via(c,'#4c4a22',()=>c.rect(-r,r*.36,2*r,r*.7));via(c,'#2a6fc4',()=>{c.moveTo(r*.05,r*.36);c.lineTo(r*.2,r*.36);c.lineTo(r*.12,r);c.lineTo(-r*.3,r);c.closePath()})
  via(c,'#1f8a3c',()=>c.ellipse(-r*.62,-r*.22,r*.42,r*.5,0,0,7));for(const [X,h] of [[-.25,.62],[.68,.95]])poli(c,[[r*(X-.26),r*.92],[r*X,r*(.92-h)],[r*(X+.26),r*.92]],'#3a9a48');c.restore()
}
const righe=t=>t.split('|')
// ---- the catalogue: size in inches, shape, corner radius, ground colour, picture
const catalogo={
  speed:n=>({w:24,h:30,r:1.5,base:W,code:'R2-1',dice:'SPEED LIMIT '+n,paint:c=>{bordo(c,24,30,1.5,.4,.6,K);T(c,'SPEED',12,5.3,4,19.5,K,{wide:1.08,weight:1.04});T(c,'LIMIT',12,11.1,4,19.5,K,{wide:1.08,weight:1.04});T(c,n,12,20.7,10,20,K,{wide:1.06,weight:1.06})}}),
  statelimit:n=>({kind:'speed',w:24,h:36,r:1.5,base:W,code:'NYR2-2',dice:'STATE SPEED LIMIT '+n,paint:c=>{bordo(c,24,36,1.5,.4,.6,K);['STATE','SPEED','LIMIT'].forEach((t,i)=>T(c,t,12,5.1+5.9*i,4,19.5,K,{wide:1.08,weight:1.04}));T(c,n,12,27,10,20,K,{wide:1.06,weight:1.06})}}),
  advisory:n=>({w:18,h:18,r:1.5,base:Y,code:'W13-1P',dice:n+' MPH',paint:c=>{bordo(c,18,18,1.5,.35,.5,K);T(c,n,9,6.9,8,14.6,K,{wide:1.06,weight:1.06});T(c,'MPH',9,14,3,12,K,{wide:1.1})}}),
  distance:t=>({w:24,h:12,r:1.5,base:Y,code:'W7-3aP',paint:c=>{bordo(c,24,12,1.5,.35,.5,K);T(c,t,12,6,4,20.4,K,{press:.72})}}),
  warning:t=>({w:30,h:30,r:1.9,shape:'rombo',base:Y,code:{turn:'W1-1',curve:'W1-2',reverseturn:'W1-3',reversecurve:'W1-4',winding:'W1-5',hairpin:'W1-11',deer:'W11-3',rocks:'W8-14',stopahead:'W3-1'}[t],paint:c=>rombo(c,30,avvisi[t])}),
  chevron:()=>({w:18,h:24,r:1.5,base:Y,code:'W1-8',paint:c=>poli(c,[[1.7,1.6],[8.5,1.6],[16.3,12],[8.5,22.4],[1.7,22.4],[9.4,12]],K)}),
  pennant:()=>({w:48,h:36,r:1.9,shape:'pennone',base:Y,code:'W14-3',dice:'NO PASSING ZONE',paint:c=>{const a=1.05;via(c,K,()=>{const q=[[a,a*1.75],[48-2.6*a,18],[a,36-a*1.75]];q.forEach((p,i)=>c[i?'lineTo':'moveTo'](...p));c.closePath()},'stroke',.72);T(c,'NO',3.6,11.3,4.4,20,K,{align:'left'});T(c,'PASSING',3.6,18,4.8,29,K,{align:'left'});T(c,'ZONE',3.6,24.7,4.4,13.4,K,{align:'left',press:.7})}}),
  route:n=>{const w=n.length>2?30:24;return {w,h:24,r:1.5,base:K,code:'M1-5',dice:'NY '+n,paint:c=>{scudo(c,w*.052,1.25,w*.896,21.5);T(c,n,w/2,12.1,n.length>2?10.6:12,w*.72,K,{weight:1.04,press:.74})}}},
  cardinal:t=>{const w=real?.shield.length>2?30:24;return {w,h:12,r:1.5,base:W,code:'M3',paint:c=>{bordo(c,w,12,1.5,.35,.5,K);T(c,t,w/2,6,6.4,w-4,K,{wide:1.04})}}},
  marker:t=>({w:8,h:10,r:.6,base:G,code:'reference marker',dice:righe(t).join(' '),paint:c=>righe(t).forEach((q,i)=>T(c,q,4,2+3*i,2.35,6.9,W,{press:.7}))}),
  // miles to the next places: the names from the left, the figures against the right edge
  mileage:t=>{const L=righe(t).map(v=>v.split(':')),k=6/100,w=ceil((max(...L.map(v=>misura(v[0])))+max(...L.map(v=>misura(v[1]))))*k+21),h=3.6+L.length*9.4;return {kind:'direction',w,h,r:2.2,base:guida.base,code:'D2',dice:L.map(v=>v.join(' ')).join(' | '),paint:c=>{bordo(c,w,h,2.2,.35,.62,guida.ink);L.forEach(([a,b],i)=>{const y=6.6+9.4*i;T(c,a,5,y,6,w,guida.ink,{align:'left'});T(c,b,w-5,y,6,w,guida.ink,{align:'right'})})}}},
  place:t=>{const w=ceil(misura(t)*.065+11);return {kind:'direction',w,h:13,r:1.9,base:guida.base,code:'I-2',paint:c=>{bordo(c,w,13,1.9,.35,.55,guida.ink);T(c,t,w/2,6.5,6.5,w-8,guida.ink)}}},
  header:t=>{const w=+t,h=max(6,.185*w);return {kind:'direction',w,h,r:1.2,base:'#5a3820',code:'TSMI 20-03',dice:'CATSKILL PARK',paint:c=>testata(c,w,h)}},
  stream:t=>{const w=ceil(misura(t)*.05+9);return {kind:'direction',w,h:10.5,r:1.5,base:guida.base,code:'I-3',paint:c=>{bordo(c,w,10.5,1.5,.3,.5,guida.ink);T(c,t,w/2,5.25,5,w-6,guida.ink)}}},
  // brown boards for people on the way to a trail or a lake; the last line may be an arrow
  park:t=>{const L=righe(t),fr=/^[<>^]$/.test(L.at(-1))?L.pop():'',w=ceil(max(24,...L.map(v=>misura(v)*.05+8))+(fr?9:0)),h=4.6+L.length*7.2;return {kind:'tunnel',w,h,r:1.9,base:B,code:'D7',dice:L.join(' '),paint:c=>{bordo(c,w,h,1.9,.35,.55,O);const x=fr==='<'?w/2+4.4:fr?w/2-4.4:w/2;L.forEach((v,i)=>T(c,v,x,5.9+7.2*i,5,w-(fr?16:6),O));if(fr){const s=fr==='<'?-1:1,X=fr==='<'?6.4:w-6.4;if(fr==='^'){tratto(c,`M${X} ${h/2+4.6} V${h/2-1}`,1.7,O);punta(c,X,h/2-.6,0,-1,4.6,3.1,O)}else{tratto(c,`M${X-s*3.6} ${h/2} H${X+s*.6}`,1.7,O);punta(c,X+s*.2,h/2,s,0,4,2.9,O)}}}}},
  nopark:t=>({kind:'speed',w:18,h:24,r:1.5,base:W,code:'R7',dice:righe(t).join(' '),paint:c=>{bordo(c,18,24,1.5,.35,.5,R);righe(t).forEach((q,i)=>T(c,q,9,[3.9,8.2,13,16.6,20.2][i],[3.2,3.2,2.3,2.3,2.3][i],14.6,R))}}),
  stop:()=>({kind:'speed',w:30,h:30,r:0,shape:'ottagono',base:R,code:'R1-1',dice:'STOP',paint:c=>{c.save();c.translate(15,15);c.beginPath();for(const k of [14.7,13.95]){const P=ott(k);P.forEach((p,i)=>c[i?'lineTo':'moveTo'](...p));c.closePath()}c.fillStyle=W;c.fill('evenodd');T(c,'STOP',0,0,10,23.4,W,{press:.7});c.restore()}}),
  allway:()=>({kind:'distance',w:18,h:6,r:1,base:R,code:'R1-3P',dice:'ALL WAY',paint:c=>{bordo(c,18,6,1,.25,.35,W);T(c,'ALL WAY',9,3,2.9,14.6,W,{press:.7})}}),
  arrow:t=>({kind:'distance',w:21,h:15,r:1.5,base:W,code:'M6-1',dice:t==='<'?'left':t==='>'?'right':'ahead',paint:c=>{bordo(c,21,15,1.5,.35,.5,K);c.save();c.translate(10.5,7.5);if(t==='<')c.scale(-1,1);if(t==='^')c.rotate(-PI/2);tratto(c,'M-7 0 H2',2);punta(c,1.4,0,1,0,5.8,3.7,K);c.restore()}}),
  // the blade on the corner of a side street; in the Catskill Park with its round placard
  street:t=>{const tondo=parco==='catskill'?9.2:0,w=ceil(max(24,misura(t)*.05+6+tondo));return {kind:'direction',w,h:9,r:1.2,base:guida.base,code:'D3-1',paint:c=>{bordo(c,w,9,1.2,.25,.4,guida.ink);if(tondo)disco(c,5.1,4.5,3.75);T(c,t,tondo+(w-tondo)/2-(tondo?.6:0),4.4,5,w-tondo-4,guida.ink)}}},
  // what people leave on the backs: a number label of the sign shop and two stickers
  sticker:t=>({w:3.6,h:3.6,r:.2,kind:'distance',base:t==='0'?'#d8d8d0':t==='1'?'#c9581c':'#20476e',code:'sticker',dice:'',paint:c=>{if(t==='0'){c.fillStyle='#2a2c2e';for(let i=0;i<4;i++)c.fillRect(.3,.55+.8*i,3,.09);for(let i=0;i<9;i++)c.fillRect(.45+.32*i,.75+.8*(i%3),.18,.42)}else if(t==='1')poli(c,[[.3,2.9],[1.3,1.1],[1.8,1.8],[2.3,.8],[3.3,2.9]],'#f0e8d8');else{via(c,'#e6e2d2',()=>c.arc(1.8,1.8,1.35,0,7),'stroke',.18);poli(c,[[1.8,.7],[2.1,1.5],[2.9,1.5],[2.25,2],[2.5,2.8],[1.8,2.3],[1.1,2.8],[1.35,2],[.7,1.5],[1.5,1.5]],'#e6e2d2')}}})
}
// the same print for a board in another picture (STOP signs and street blades of
// arredo.js): size in metres and what draws it
export const disegno=(kind,label='')=>{const t=catalogo[kind](label);return {w:t.w*I,h:t.h*I,draw:(g,W,H)=>{g.save();g.scale(W/t.w,H/t.h);g.fillStyle=t.base;g.fillRect(0,0,t.w,t.h);t.paint(g);g.restore()}}}
const fatte=new Map()
export function cella(kind,label=''){
  const key=kind+'|'+label;if(fatte.has(key))return fatte.get(key)
  const t=catalogo[kind](label),cell=faces.length,w=t.w*I,h=t.h*I,due=w>1.05&&!t.shape,p=due?[-.3*w,.3*w]:[0]
  faces[cell]={cell,tipo:kind,kind:t.kind??kind,label:t.dice??label,code:t.code,w,h,base:t.base,paint:t.paint,posts:p,kit:lastra(t.shape??'',w,h,t.r*I,p),x:0,y:0,width:0,height:0,pad:0}
  fatte.set(key,cell);return cell
}
// ---- the blanks: 2.8 mm of aluminium with round corners, bolt heads on the
// face. Seen by the driver x runs to the right and y up, z goes away from him.
function smussa(P,r,n){
  if(!r)return P
  const out=[],N=P.length
  P.forEach((p,i)=>{const a=P[(i+N-1)%N],b=P[(i+1)%N],u=[a[0]-p[0],a[1]-p[1]],v=[b[0]-p[0],b[1]-p[1]],lu=hypot(...u),lv=hypot(...v);u[0]/=lu;u[1]/=lu;v[0]/=lv;v[1]/=lv
    const h=Math.acos(u[0]*v[0]+u[1]*v[1])/2,t=r/Math.tan(h),m=[u[0]+v[0],u[1]+v[1]],q=r/sin(h)/hypot(...m),c=[p[0]+m[0]*q,p[1]+m[1]*q],g=(d)=>Math.atan2(p[1]+d[1]*t-c[1],p[0]+d[0]*t-c[0]);let g0=g(u),g1=g(v);g1-=2*PI*Math.round((g1-g0)/(2*PI))
    for(let k=0;k<=n;k++){const e=g0+(g1-g0)*k/n;out.push([c[0]+r*cos(e),c[1]+r*sin(e)])}})
  return out
}
function lastra(shape,w,h,r,posts){
  const name='ny '+shape+[w,h].map(v=>v.toFixed(3)).join('x')+(posts.length>1?' 2':'');if(kits[name])return name
  const c=Math.SQRT1_2,a=w/2,b=h/2,turn=shape==='rombo',D=turn?w*Math.SQRT2:0
  let P=shape==='pennone'?[[-a,-b],[a,0],[-a,b]]:shape==='ottagono'?ott(a):[[-a,-b],[a,-b],[a,b],[-a,b]]
  if(shape!=='ottagono')P=smussa(P,r,shape==='pennone'?3:4)
  const Q=P.map(([x,y])=>turn?[c*(x-y),c*(x+y),.5+x/w,.5+y/h]:[x,y,.5+x/w,.5+y/h]),n=Q.length,vertices=[],main=[],detail=[],V=(x,y,z,k,u=0,t=0)=>{vertices.push({x,y,z,u,t,k});return vertices.length-1}
  for(const [x,y,u,t] of Q)V(x,y,0,0,u,t)
  for(const [x,y,u,t] of Q)V(x,y,.0028,3,u,t)
  // strips from side to side, no fan: a fan leaves needles in the corners
  for(let i=0,j=n-1;j-i>1;){main.push(i,i+1,j);i++;if(j-i>1){main.push(i,j-1,j);j--}}
  const N=main.length;for(let i=0;i<N;i+=3)main.push(main[i+2]+n,main[i+1]+n,main[i]+n)
  for(let i=0;i<n;i++){const [x,y]=Q[i],[X,Yy]=Q[(i+1)%n],s=V(x,y,0,1);V(X,Yy,0,1);V(X,Yy,.0028,1);V(x,y,.0028,1);detail.push(s,s+2,s+1,s,s+3,s+2)}
  const dado=(x,y)=>{const s=vertices.length,q=.0105,z=-.0065;for(let i=0;i<6;i++)V(x+q*cos(i*PI/3),y+q*sin(i*PI/3),z,2);for(let i=0;i<4;i++)detail.push(s,s+i+1,s+i+2);for(let i=0;i<6;i++){const e=V(x+q*cos(i*PI/3),y+q*sin(i*PI/3),z,2);V(x+q*cos((i+1)*PI/3),y+q*sin((i+1)*PI/3),z,2);V(x+q*cos((i+1)*PI/3),y+q*sin((i+1)*PI/3),0,2);V(x+q*cos(i*PI/3),y+q*sin(i*PI/3),0,2);detail.push(e,e+2,e+1,e,e+3,e+2)}}
  const H=turn?D/2:b,alto=shape==='pennone'?b*.62:turn?H*.74:H-min(.05,H*.3)
  for(const x of posts)for(const y of h<.17?[0]:[alto,-alto])dado(x,y)
  // a wide sheet is stiffened by two bars across its back; the posts stand behind them
  let z=.003;if(posts.length>1){z=.031;for(const y of h>.5?[b*.55,-b*.55]:[0]){const e=a*.94,s=(p,q)=>{const i=V(...p[0],2);for(let k=1;k<4;k++)V(...p[k],2);detail.push(i,i+1,i+2,i,i+2,i+3);void q};s([[-e,y-.02,z],[-e,y+.02,z],[e,y+.02,z],[e,y-.02,z]]);s([[-e,y+.02,.0028],[e,y+.02,.0028],[e,y+.02,z],[-e,y+.02,z]]);s([[-e,y-.02,.0028],[-e,y-.02,z],[e,y-.02,z],[e,y-.02,.0028]])}}
  // (px, py: where posts and bars touch the back, for the shade beside them; 1 = no bar)
  kits[name]={w:turn?D:w,h:turn?D:h,r,rombo:turn,z,px:posts.length>1?Math.abs(posts[0]):0,py:posts.length>1?h>.5?b*.55:0:1,vertices,main,detail,far:main.length};return name
}
// ---- one sign with its posts, into the batch of its stretch of road
const punto=new Vector3()
const profilo=[[-.04,0],[-.0275,0],[-.0165,.036],[.0165,.036],[.0275,0],[.04,0]],dorso=[[.04,.0036],[.03,.0036],[.0192,.0396],[-.0192,.0396],[-.03,.0036],[-.04,.0036]]
export function drizza(batch,site){
  const {d,x,yaw,boards,lean=0,tip=0,base,posts}=site,p=roadPoint(d,x),co=cos(yaw),si=sin(yaw),fine=batch.detail??=[],planes=batch.planes??=[],g=min(...base)
  const V=(X,Yy,Z,u,v,t)=>{const q=Yy-g;X+=lean*q;Z+=tip*q;punto.set(p.x+co*X+si*Z,p.y+Yy,p.z+si*X-co*Z);return batch.vertex(punto,u,v,t)}
  for(const b of boards){
    const f=faces[b.cell],k=kits[f.kit],s=batch.pos.length/3,back=b.back?-1:1,zb=b.back?site.dietro:0
    const u0=(f.x+f.pad)/atlas.w,v0=1-(f.y+f.height-f.pad)/atlas.h,du=(f.width-2*f.pad)/atlas.w,dv=(f.height-2*f.pad)/atlas.h
    planes.push(batch.idx.length,k.main.length,si*back,co*back)
    for(const a of k.vertices){let u=a.u,t=a.t;if(b.mirror)k.rombo?[u,t]=[t,u]:u=1-u;V((b.dx||0)+back*a.x,b.h+a.y,zb+back*a.z,a.k===3?k.px:u0+u*du,a.k===3?k.py:v0+t*dv,[a.x,a.y,a.k===0?.42*site.seed:a.k])}
    for(const i of k.main)batch.idx.push(i+s)
    for(const i of k.detail)fine.push(i+s)
    if(b.label!=null&&!b.back){ // a label on the back, beside the post
      const f=faces[b.label],q=b.s??.05,X=b.lx??.12,Yq=b.h+(b.ly??-.1),z=.0032,a=batch.pos.length/3,U0=(f.x+f.pad)/atlas.w,V0=1-(f.y+f.height-f.pad)/atlas.h,dU=(f.width-2*f.pad)/atlas.w,dV=(f.height-2*f.pad)/atlas.h
      for(const [i,j] of [[1,-1],[-1,-1],[-1,1],[1,1]])V(X+i*q,Yq+j*q,z,U0+(1-i)/2*dU,V0+(1+j)/2*dV,[i*q,j*q,.42*site.seed]);fine.push(a,a+1,a+2,a,a+2,a+3)
    }
  }
  posts.forEach((dx,n)=>{
    const top=site.top[n]??site.top[0],low=base[n]-.4,z0=site.z,legno=site.legno
    const muro=(P,k)=>{for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],s=V(dx+a[0],low,z0+a[1],0,0,[a[0],top-low,k]);V(dx+b[0],low,z0+b[1],0,0,[b[0],top-low,k]);V(dx+b[0],top,z0+b[1],0,0,[b[0],0,k]);V(dx+a[0],top,z0+a[1],0,0,[a[0],0,k]);batch.idx.push(s,s+1,s+2,s,s+2,s+3)}}
    if(legno){const q=.07;muro([[-q,0],[q,0],[q,2*q],[-q,2*q],[-q,0]],8);const s=V(dx-q,top,z0,0,0,[-q,0,8]);V(dx+q,top,z0,0,0,[q,0,8]);V(dx+q,top,z0+2*q,0,0,[q,.1,8]);V(dx-q,top,z0+2*q,0,0,[-q,.1,8]);batch.idx.push(s,s+1,s+2,s,s+2,s+3)}
    else{muro(profilo,7);muro(dorso,7)}
  })
}
// ---- the atlas: shelves of falling height, as many pixels to the metre as fit. A
// 4K frame shows about 340 to the metre when a sign goes by; small print gets more.
export function impacca(W_=2048,H_=4096,ppm=480){
  const L=faces.filter(Boolean).sort((a,b)=>b.h-a.h||b.w-a.w),pad=8
  for(;;ppm*=.97){
    let x=0,y=0,riga=0
    for(const f of L){const q=f.tipo==='marker'?1.2:f.tipo==='sticker'?1.5:f.w*f.h>.62?.7:f.w*f.h>.25?.85:.95,w=ceil(f.w*ppm*q)+2*pad,h=ceil(f.h*ppm*q)+2*pad;if(x+w>W_){x=0;y+=riga;riga=0}f.x=x;f.y=y;f.width=w;f.height=h;f.pad=pad;x+=w;riga=max(riga,h)}
    if(y+riga<=H_&&L.every(f=>f.width<=W_)){atlas.w=W_;atlas.h=max(64,64*ceil((y+riga)/64));atlas.ppm=ppm;return}
  }
}
export function stampa(c,k=1){
  c.fillStyle='#777';c.fillRect(0,0,atlas.w*k,atlas.h*k)
  for(const f of faces)if(f?.paint){
    c.save();c.scale(k,k);c.beginPath();c.rect(f.x,f.y,f.width,f.height);c.clip();c.fillStyle=f.base;c.fillRect(f.x,f.y,f.width,f.height)
    c.translate(f.x+f.pad,f.y+f.pad);c.scale((f.width-2*f.pad)/f.w*I,(f.height-2*f.pad)/f.h*I);f.paint(c);c.restore()
  }
}
