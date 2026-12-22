// Boards beside the real roads that direct no traffic: the names of the side
// streets, historic markers, the routed boards of the State's forest lands,
// trail heads, the banners on the village lamps. What they say is true, and
// they stand where the thing is. What each says, where
// it stands and where its words come from: cartelli-dati.js.
import {real,roadPoint} from './route.js'
import {roadSigns} from './sign-sites.js'
import {strada} from './sign-font.js'
import {css,riga,usura,fondo,SERIF} from './sign-bottega.js'
import {disegno} from './sign-ny.js'
import vie from './sign-vie.js'
import tavole,{civici} from './cartelli-dati.js'

export const cartelli=tavole[real?.id]||[]
// up to which metre of the road, name, second line of the banners: a nickname with a
// source (above), else only where the place lies
export const comune={ny23a:[[4e3,'Palenville','Village of Falling Waters'],[95e2,'Haines Falls','Greene County'],[1e6,'Tannersville','Painted Village in the Sky']],ny9n:[[1e6,'Bolton Landing','on Lake George']],ny86:[[1e6,'Wilmington','Essex County']],ny218:[[1e6,'Cornwall','on Hudson']]}[real?.id]

// the name of the street that leaves the road at metre d on side s
export const nomeVia=(d,s)=>{let b=null,m=16;for(const v of vie[real?.id]||[]){const e=Math.abs(v[0]-d);if(v[1]===s&&e<m){m=e;b=v[2]}}return b}
export const lama=nome=>disegno('street',nome)
export const fermo=()=>disegno('stop')
// the back of a STOP plate: bare sheet aluminium after ten winters, dull and streaked, the shade beside its
// post, the two bolts with the dirt below them, the label with the month it was put up
export const tergo=(g,W,H)=>{
  g.fillStyle='#5b5f61';g.fillRect(0,0,W,H);const h=i=>{const s=Math.sin(i*12.9898+4.1)*43758.5453;return s-Math.floor(s)}
  for(let i=0;i<90;i++){const x=W*h(i),w=W*(.004+.03*h(i+100));g.fillStyle=i%2?`rgba(20,22,22,${.05+.07*h(i+200)})`:`rgba(190,196,198,${.03+.05*h(i+200)})`;g.fillRect(x,H*h(i+300)*.5,w,H)}
  for(let i=0;i<26;i++){const x=W*h(i+400),y=H*h(i+500),r=W*(.03+.09*h(i+600)),q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,i%3?'rgba(24,26,24,.16)':'rgba(200,204,202,.10)');q.addColorStop(1,'rgba(40,42,40,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r)}
  const o=g.createLinearGradient(W*.4,0,W*.6,0);for(const [t,a] of [[0,0],[.28,.5],[.72,.5],[1,0]])o.addColorStop(t,`rgba(12,13,13,${a})`);g.fillStyle=o;g.fillRect(W*.4,0,W*.2,H)
  const b=g.createLinearGradient(0,0,0,H);b.addColorStop(0,'rgba(0,0,0,.05)');b.addColorStop(.7,'rgba(0,0,0,.04)');b.addColorStop(1,'rgba(22,20,14,.34)');g.fillStyle=b;g.fillRect(0,0,W,H)
  g.fillStyle='#8d8f88';g.fillRect(W*.67,H*.7,W*.11,H*.075);g.fillStyle='#3b3f42';g.fillRect(W*.67,H*.7,W*.11,H*.02);for(let i=0;i<4;i++)g.fillRect(W*(.68+.023*i),H*.735,W*.014,H*.02)
}

export const giallo=[.84,.55,.07],bruno=[.12,.06,.028]
const carta=(g,W,H)=>{fondo(g,W,H,bruno,W)}
// the routed boards of the Department of Environmental Conservation: letters cut
// into brown planks and painted yellow, the upper edge of the cut in shadow
const inciso=(g,t,x,y,h,w)=>{g.save();g.shadowColor='rgba(12,5,0,.85)';g.shadowOffsetX=-h*.035;g.shadowOffsetY=-h*.06;g.shadowBlur=h*.02;strada(g,t,x,y,h,w,css(giallo),{press:.72,weight:1.06});g.restore();strada(g,t,x,y,h,w,css(giallo),{press:.72,weight:1.06})}
export const legno=(t,sub)=>(g,W,H)=>{
  carta(g,W,H);g.strokeStyle=css(giallo);g.lineWidth=H*.016;g.beginPath();g.roundRect(H*.055,H*.055,W-H*.11,H*.89,H*.07);g.stroke()
  inciso(g,t.toUpperCase(),W/2,H*(sub?.39:.5),H*.225,W*.86);if(sub)inciso(g,sub.toUpperCase(),W/2,H*.72,H*.13,W*.8);usura(g,W,H,1.3,t.length)
}
// cast aluminium, a painted field, raised letters: blue and yellow for the
// State's own markers, red and gold for the folklore series
export const fuso=(t,righe,piede,rosso)=>(g,W,H)=>{
  const [campo,oro]=rosso?['#7d1a1c','#e3bd55']:['#1b3b74','#eebc2c'],L=righe.split('|'),n=L.length
  g.fillStyle=campo;g.fillRect(0,0,W,H);const s=g.createLinearGradient(0,0,0,H);s.addColorStop(0,'rgba(255,255,255,.10)');s.addColorStop(1,'rgba(0,0,0,.12)');g.fillStyle=s;g.fillRect(0,0,W,H)
  g.fillStyle=oro;const b=H*.032;for(const [x,y,w,h] of [[0,0,W,b],[0,H-b,W,b],[0,0,b,H],[W-b,0,b,H]])g.fillRect(x,y,w,h)
  // (once with the shadow the letters cast, once more over it: strokes that meet leave no seam)
  for(const ombra of [1,0]){g.save();if(ombra){g.shadowColor='rgba(0,0,0,.55)';g.shadowOffsetX=H*.004;g.shadowOffsetY=H*.008;g.shadowBlur=H*.004}
  strada(g,t,W/2,H*.18,H*.105,W*.84,oro,{weight:1.12});const y0=n<3?.45:.345,p=n<3?.19:((n>4?.785:.8)-.345)/Math.max(3,n-1)*(n>4?1:.92);L.forEach((v,i)=>strada(g,v,W/2,H*(y0+p*i),H*(n<3?.085:.068),W*.86,oro,{press:.74,weight:1.06}));if(piede)piede.split('|').forEach((v,i,q)=>strada(g,v,W/2,H*(.905+(i-(q.length-1)/2)*.052),H*.034,W*.8,oro,{}));g.restore()}usura(g,W,H,.7,n)
}
// a banner of canvas: hems, a maple leaf, the name of the village
export const stendardo=(n,rosso)=>(g,W,H)=>{
  g.fillStyle=css(rosso?[.27,.042,.026]:[.035,.1,.066]);g.fillRect(0,0,W,H)
  for(let i=0;i<70;i++){g.fillStyle=i%2?'rgba(0,0,0,.035)':'rgba(255,255,255,.03)';g.fillRect(0,H*i/70,W,H/140)}
  const q=g.createLinearGradient(0,0,W,0);for(const [t,a] of [[0,.22],[.2,0],[.45,.1],[.62,0],[1,.2]])q.addColorStop(t,`rgba(0,0,0,${a})`);g.fillStyle=q;g.fillRect(0,0,W,H)
  g.fillStyle='rgba(243,231,198,.85)';for(const y of [.035,.955])g.fillRect(W*.06,H*y,W*.88,H*.006)
  acero(g,W/2,H*.3,W*.36,rosso?'#e8a63a':'#d9622a');riga(g,n[1],SERIF,W/2,H*.62,W*.82,H*.1,'#f3e7c6');g.fillStyle='#e8a63a';g.fillRect(W*.3,H*.7,W*.4,H*.005);riga(g,n[2],SERIF,W/2,H*.765,W*.8,H*.06,'#f3e7c6');usura(g,W,H,.5,2)
}
function acero(g,x,y,r,col){
  const p=[[0,-1],[.18,-.55],[.5,-.7],[.42,-.3],[.95,-.25],[.6,.05],[.7,.35],[.2,.3],[.05,.42],[.05,.95],[-.05,.95],[-.05,.42],[-.2,.3],[-.7,.35],[-.6,.05],[-.95,-.25],[-.42,-.3],[-.5,-.7],[-.18,-.55]]
  g.fillStyle=col;g.beginPath();p.forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](x+a*r,y+b*r));g.closePath();g.fill();g.strokeStyle='rgba(60,20,0,.4)';g.lineWidth=r*.03;g.beginPath();for(const [a,b] of [[0,-.8],[.62,-.2],[-.62,-.2],[.42,.22],[-.42,.22]]){g.moveTo(x,y+r*.3);g.lineTo(x+a*r,y+b*r)}g.stroke()
}
// a map board: the title over a drawn map of the hills with the trail in red
export const mappa=t=>(g,W,H)=>{
  g.fillStyle='#d9d6c2';g.fillRect(0,0,W,H);g.fillStyle='#2a3f2a';g.fillRect(0,0,W,H*.15);strada(g,t.toUpperCase(),W/2,H*.075,H*.075,W*.9,'#e9c24a',{press:.7})
  for(let i=0;i<15;i++){g.strokeStyle='rgba(120,96,60,.5)';g.lineWidth=1;g.beginPath();for(let q=0;q<=20;q++){const u=W*(.04+.56*q/20),v=H*(.22+.05*i+.05*Math.sin(q*.5+i*.6)+.03*Math.sin(q*.23+i));g[q?'lineTo':'moveTo'](u,v)}g.stroke()}
  g.strokeStyle='#b3261a';g.lineWidth=H*.012;g.beginPath();for(let q=0;q<=20;q++){const u=W*(.08+.48*q/20),v=H*(.85-.5*q/20+.06*Math.sin(q*.9));g[q?'lineTo':'moveTo'](u,v)}g.stroke()
  for(let i=0;i<14;i++){g.fillStyle='#35322a';g.fillRect(W*.65,H*(.22+.05*i),W*(.14+.16*((i*37%10)/10)),H*.018)}usura(g,W,H,1,3)
}
export const registro=(g,W,H)=>{carta(g,W,H);inciso(g,'TRAIL REGISTER',W/2,H*.52,H*.52,W*.9)}
// the number of a house at metre d on side s, or null where the map has no addresses to go by
export const civico=(d,s)=>{
  const q=civici[real?.id];if(!q)return null;const [dispari,...P]=q;if(d<P[0][0]-150||d>P.at(-1)[0]+150)return null
  let i=1;while(i<P.length-1&&d>P[i][0])i++;const [a,m]=P[i-1],[b,n]=P[i],v=m+(n-m)*(d-a)/(b-a)
  return 2*Math.round((v-(s===dispari?1:0))/2)+(s===dispari?1:0)
}
// Would a board at d, l, as wide as 2w, stand between the lane and a road sign, or behind one?
// Both are looked at from the lane they speak to, 70 to 24 m before them. One chevron of a
// row may be lost from afar, and what stands back in a lot (fondo) may stand behind a sign.
const taglia=(e,p,a,b)=>{const x=p.x-e.x,z=p.z-e.z,ux=b.x-a.x,uz=b.z-a.z,D=x*uz-z*ux,q=((a.x-e.x)*uz-(a.z-e.z)*ux)/D,k=((a.x-e.x)*z-(a.z-e.z)*x)/D;return q>.05&&q<.99&&k>-.04&&k<1.04?q:0}
export const oscura=(d,l,w,fondo)=>{
  const v=Math.sign(l),a=roadPoint(d,l-w,0),b=roadPoint(d,l+w,0)
  for(const s of roadSigns){if(s.side!==v||Math.abs(s.d-d)>75)continue
    if(Math.abs(s.d-d)<5&&Math.abs(s.x-l)<s.half+w+.5)return true
    const p=roadPoint(s.d,s.x-s.half,0),q=roadPoint(s.d,s.x+s.half,0),m=roadPoint(s.d,s.x,0),n=roadPoint(d,l,0)
    for(const r of s.boards[0].kind==='chevron'?[36,24]:[70,50,36,24]){
      const e=roadPoint(s.d-s.verso*r,s.verso*1.83,0);for(const t of [p,m,q]){const c=taglia(e,t,a,b);if(c&&1.25+(s.h-1.25)*c<2.5)return true}
      if(fondo)continue
      const f=roadPoint(d-v*r,v*1.83,0);for(const t of [a,n,b])if(taglia(f,t,p,q)&&s.h<2.6)return true
    }
  }
  return false
}
// Does a run of fence pass through a board w wide at d, l (which stands across the road's direction)?
export const recintato=(Q,d,l,w)=>(Q.stecche||[]).length>0&&[-.5,-.25,0,.25,.5].some(t=>{const p=roadPoint(d,l+w*t,0);return Q.stecche.some(([a,b,c,e])=>{const x=c-a,z=e-b,k=Math.max(0,Math.min(1,((p.x-a)*x+(p.z-b)*z)/(x*x+z*z||1)));return Math.hypot(p.x-a-x*k,p.z-b-z*k)<.32})})
// Would a board w wide at d, l stand before one of the shops' own (Q.tabelle), seen 50 to 18 m before that one?
export const ruba=(Q,d,l,w)=>{
  const a=roadPoint(d,l-w/2,0),b=roadPoint(d,l+w/2,0)
  return (Q.tabelle||[]).some(([D,A,W])=>{if(A*l<0||D<=d||D-d>48)return false;let n=0;for(const r of [50,38,28,18]){const e=roadPoint(D-r,1.83,0);if([-.42,-.14,.14,.42].filter(t=>taglia(e,roadPoint(D,A+W*t,0),a,b)).length>1)n++}return n>1})
}
// How much of a board w wide at d, l do poles, lamps and road signs hide from the lanes, seen
// 60 to 17 m before it (0 nothing .. 1 all; mailboxes and bins hide its lower half)? The way out counts more than the way back.
export const nascosto=(Q,d,l,w,h=2)=>{
  let tot=0,n=0;const c=roadPoint(d,l,0),qui=o=>Math.abs(o[0]-c.x)<66&&Math.abs(o[1]-c.z)<66,pali=Q.pali.filter(qui),bassi=(Q.bassi||[]).filter(qui)
  for(const v of [1,-1])for(const r of [58,45,34,25,17]){
    const e=roadPoint(d-v*r,v*1.83,0),peso=v>0?1:.4,segni=roadSigns.filter(s=>(d-s.d)*v>-2&&(d-s.d)*v<r).map(s=>[roadPoint(s.d,s.x-s.half,0),roadPoint(s.d,s.x+s.half,0),s.h])
    for(const t of [-.48,-.36,-.24,-.12,0,.12,.24,.36,.48]){
      const p=roadPoint(d,l+w*t,0),x=p.x-e.x,z=p.z-e.z,L=x*x+z*z,m=Math.sqrt(L);n+=peso
      if(pali.some(o=>{const q=((o[0]-e.x)*x+(o[1]-e.z)*z)/L;return q>.05&&q<.995&&Math.abs((o[0]-e.x)*z-(o[1]-e.z)*x)/m<.17})||segni.some(([a,b,y])=>{const q=taglia(e,p,a,b);return q&&Math.abs(1.25+(h-1.25)*q-y)<1.1}))tot+=peso
      else if(bassi.some(o=>{const q=((o[0]-e.x)*x+(o[1]-e.z)*z)/L;return q>.05&&q<.99&&Math.abs((o[0]-e.x)*z-(o[1]-e.z)*x)/m<o[2]}))tot+=peso/2
    }
  }
  return tot/n
}
// the crest on a historic marker: a dome u metres wide and as high as cupola(x) tells,
// the outline of the State in raised yellow on the blue ones
export const cupola=x=>.02+.2*Math.max(0,1-(x/.3)**2)**.6
const stato=[-79.76,42.27,-79.76,42,-75.35,42,-75.05,41.6,-74.7,41.36,-73.9,41,-74.02,40.7,-73.9,40.57,-72.7,40.8,-71.86,41.07,-72.4,41.1,-73.7,40.87,-73.73,41.1,-73.48,41.21,-73.55,41.3,-73.5,42.05,-73.27,42.75,-73.25,43.55,-73.42,43.75,-73.34,45.01,-74.7,45,-75.3,44.85,-76.3,44.2,-76.2,43.55,-76.9,43.28,-79.05,43.27,-78.9,42.87]
export const cresta=rosso=>(g,W,H)=>{
  const [campo,oro]=rosso?['#7d1a1c','#e3bd55']:['#1b3b74','#eebc2c'],k=W/.6;g.fillStyle=oro;g.fillRect(0,0,W,H)
  g.fillStyle=campo;g.beginPath();g.moveTo(W*.06,H);for(let i=0;i<=24;i++){const x=-.276+.023*i;g.lineTo(W/2+x*k,H-(cupola(x*1.06)-.022)*k)}g.lineTo(W*.94,H);g.closePath();g.fill()
  if(rosso)return
  const m=H*.5/4.5,p=i=>[W/2+(stato[i]+75.75)*.7325*m,H*.63-(stato[i+1]-42.75)*m]
  for(const e of [H*.012,0]){g.fillStyle=e?'rgba(0,0,0,.5)':oro;g.beginPath();for(let i=0;i<stato.length;i+=2){const [x,y]=p(i);if(i)g.lineTo(x+e,y+e);else g.moveTo(x+e,y+e)}g.closePath();g.fill()}
}
