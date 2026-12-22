// Child process of insegne.test.js: every sign of one real road, twice.
// 1. The lettering, drawn on a canvas that only takes notes: each text lies
//    inside its board, stands out from it, is not squeezed flat and does not
//    stop in the middle of a phrase; no board was left out for want of room.
// 2. The boards where they hang: each has a wall, a box or a fascia behind all
//    of it, and from somewhere on the road all of it is seen, with no cornice,
//    awning or lamp of its own building before it.
// Usage: node tests/insegne-check.mjs <id> [v]
globalThis.__route=process.argv[2];globalThis.location={search:''}
const {min,max,abs,hypot,floor,round}=Math
// ---- a canvas without pixels
const stretta=/[ilI.,'|!:;·]/,larga=/[mwMW@&]/,lung=(t,f)=>{const s=parseFloat(/([\d.]+)px/.exec(f)?.[1]??10),b=/bold|[6-9]00/.test(f)?1.05:1;let w=0;for(const c of t)w+=c===' '?.27:stretta.test(c)?.31:larga.test(c)?.89:/[A-Z]/.test(c)?.71:/\d/.test(c)?.57:.54;return w*s*b}
const tele=[],scritte=[],tavole=[]
class Penna{
  constructor(cv){Object.assign(this,{canvas:cv,m:[1,0,0,1,0,0],pila:[],font:'10px x',textAlign:'start',fillStyle:'#000',tav:null})}
  save(){this.pila.push([this.m.slice(),this.font,this.textAlign,this.fillStyle,this.tav])}
  restore(){const p=this.pila.pop();if(p)[this.m,this.font,this.textAlign,this.fillStyle,this.tav]=p}
  mul(a,b,c,d,e,f){const [A,B,C,D,E,F]=this.m;this.m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]}
  translate(x,y){this.mul(1,0,0,1,x,y)} scale(x,y){this.mul(x,0,0,y??x,0,0)} rotate(a){this.mul(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0)}
  setTransform(a,b,c,d,e,f){this.m=typeof a==='number'?[a,b,c,d,e,f]:[1,0,0,1,0,0]}
  at(x,y){const [a,b,c,d,e,f]=this.m;return [a*x+c*y+e,b*x+d*y+f]}
  area(x,y,w,h){const q=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(p=>this.at(...p)),X=q.map(p=>p[0]),Y=q.map(p=>p[1]);return [min(...X),min(...Y),max(...X),max(...Y)]}
  rect(x,y,w,h){this.r=this.area(x,y,w,h)}
  clip(){if(this.r){this.tav={q:this.r,bg:null,n:0};tavole.push(this.tav)}}
  fillRect(x,y,w,h){const t=this.tav;if(!t||typeof this.fillStyle!=='string')return;const a=this.area(x,y,w,h),S=(t.q[2]-t.q[0])*(t.q[3]-t.q[1]);(t.campi??=[]).push([a,this.fillStyle])
    if((a[2]-a[0])*(a[3]-a[1])>.9*S&&!/rgba/.test(this.fillStyle))t.bg=this.fillStyle}
  fill(){const t=this.tav;if(t){t.bg=null;t.campi=[]}} // (a shape: what lies under the letters now is not known)
  measureText(t){return {width:lung(t,this.font),actualBoundingBoxAscent:7,actualBoundingBoxDescent:2}}
  fillText(t,x,y){
    const s=parseFloat(/([\d.]+)px/.exec(this.font)?.[1]??10),w=lung(t,this.font),x0=this.textAlign==='center'?x-w/2:/right|end/.test(this.textAlign)?x-w:x
    const q=this.area(x0,y-.4*s,w,(/[gjpqyQ,;]/.test(t)?.91:.7)*s),k=hypot(this.m[0],this.m[1]),v=hypot(this.m[2],this.m[3])
    let tav=this.tav,riga=null;if(!tav){const R=this.canvas.height/32,r=floor(this.at(0,0)[1]/R);riga=[0,r*R,this.canvas.width,r*R+R]}
    if(tav)tav.n++
    let sotto=tav?.bg;for(const [a,c] of tav?.campi??[])if(!/rgba/.test(c)&&a[0]<=(q[0]+q[2])/2&&a[2]>=(q[0]+q[2])/2&&a[1]<=(q[1]+q[3])/2&&a[3]>=(q[1]+q[3])/2&&(a[2]-a[0])>=.9*(q[2]-q[0]))sotto=c
    scritte.push({tela:this.canvas,t,q,su:tav?tav.q:riga,ink:this.fillStyle,bg:sotto,piatta:tav?k/v:1})}
}
const muto=()=>({addColorStop(){}})
const tela=()=>{const cv={width:300,height:150,style:{},toDataURL:()=>'',addEventListener(){},removeEventListener(){}};let g=null;cv.getContext=()=>g??=new Proxy(new Penna(cv),{get:(t,k)=>k in t?typeof t[k]==='function'?t[k].bind(t):t[k]:k==='getImageData'||k==='createImageData'?(a,b,w,h)=>({width:w??a,height:h??b,data:new Uint8ClampedArray((w??a)*(h??b)*4)}):muto,set:(t,k,v)=>(t[k]=v,true)});tele.push(cv);return cv}
const cosa=t=>t==='canvas'?tela():{style:{},addEventListener(){},removeEventListener(){},setAttribute(){},appendChild(){},complete:false}
const {real,roadPoint}=await import('../src/route.js'),{loadRealBuildings}=await import('../src/real-buildings.js'),{loadLuoghi}=await import('../src/real-luoghi.js'),{presso}=await import('../src/real-viali.js'),{C}=await import('../src/real-casa.js')
globalThis.document={createElement:cosa,createElementNS:(n,t)=>cosa(t),body:cosa('div'),head:cosa('div'),addEventListener(){}};globalThis.Image??=class{constructor(){return cosa('img')}}
const u=new Proxy({probe:{value:null}},{get:(t,k)=>k in t?t[k]:(t[k]={value:null})}),houses=loadRealBuildings(u),places=loadLuoghi(u,houses)
delete globalThis.document

// ---- 1. the lettering
const rgb=s=>{let m=/^#(..)(..)(..)$/.exec(s??'');if(m)return m.slice(1).map(v=>parseInt(v,16)/255);m=/rgba?\(([^)]+)\)/.exec(s??'');return m?m[1].split(',').slice(0,3).map(v=>parseFloat(v)/255):null}
const lum=c=>{const [r,g,b]=c.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b},salto=(a,b)=>{const x=rgb(a),y=rgb(b);if(!x||!y)return null;const p=lum(x),q=lum(y);return (max(p,q)+.05)/(min(p,q)+.05)}
const testo=[]
for(const s of scritte){
  const [x0,y0,x1,y1]=s.su,w=x1-x0,h=y1-y0,[a,b,c,d]=s.q,k=salto(s.ink,s.bg)
  if(a<x0+.01*w||c>x1-.01*w||b<y0||d>y1)testo.push(s.t+': beyond its board by '+round(max(x0-a,c-x1,y0-b,d-y1))+' px of '+round(w)+'x'+round(h))
  if(k!=null&&k<2)testo.push(s.t+': does not stand out, contrast '+k.toFixed(2))
  if(s.piatta<.5)testo.push(s.t+': squeezed to '+s.piatta.toFixed(2))
  if(/(\s|^)(&|and|of|the|at|on|for|by|-|·)$/i.test(s.t.trim())&&!scritte.some(z=>z!==s&&z.su===s.su))testo.push(s.t+': stops in the middle')
}
const vuote=tavole.filter(t=>!t.n).length,grande=scritte.find(s=>tavole.some(t=>t.q===s.su))?.tela,AW=grande?.width??1,AH=grande?.height??1

// ---- 2. the boards where they hang
const visti=new Set(),facce=[],tri=[]
const mondo=(m,f)=>{const g=m.geometry;m.updateWorldMatrix(true,false);const e=m.matrixWorld.elements,p=g.attributes.position,inf=g.attributes.info,no=g.attributes.nrm,I=g.index,N=I?I.count:p.count;for(let i=0;i<N;i+=3){const J=[0,1,2].map(j=>I?I.getX(i+j):i+j);f(J.map(q=>[p.getX(q)+e[12],p.getY(q)+e[13],p.getZ(q)+e[14]]),round(inf.getX(J[0])),J,no,i,g)}}
// what a face says: its place in the lettering
const dice=(g,J)=>{const uv=g.attributes.wuv,inf=g.attributes.info,U=J.map(j=>uv.getX(j)),V=J.map(j=>uv.getY(j)),cu=(min(...U)+max(...U))/2,cv=(min(...V)+max(...V))/2,row=inf.getY(J[0])
  const mie=scritte.filter(s=>s.tela===grande&&s.su[0]/AW<=cu&&s.su[2]/AW>=cu&&s.su[1]/AH<=1-cv/32&&s.su[3]/AH>=1-cv/32).map(s=>s.t);return mie.length&&!(min(...U)<.001&&max(...U)>.999)?mie.join(' / '):scritte.filter(s=>s.tela!==grande)[31-row]?.t??'?'}
const vicini=[];for(const o of [houses,places])o.traverse(m=>{const g=m.geometry;if(!g?.attributes?.info||!g.attributes.nrm||visti.has(g)||/far|Wires|smoke|Shrub/.test(m.name))return;visti.add(g);vicini.push(m)})
// (the bare metal back of a STOP plate is drawn on the same canvas: its post stands before it and there is nothing to read)
const retro=places.userData.atlas.map.get('tergo'),nudo=(g,J)=>{const uv=g.attributes.wuv,u=J.reduce((s,j)=>s+uv.getX(j),0)/3,v=J.reduce((s,j)=>s+uv.getY(j),0)/96;return !!retro&&u>retro[0]&&u<retro[2]&&v>retro[1]&&v<retro[3]}
for(const m of vicini){let prima=null;mondo(m,(P,c,J,no,i,g)=>{if(c!==C.SIGN&&c!==C.NEON||nudo(g,J))return
  const n=[no.getX(J[0]),no.getY(J[0]),no.getZ(J[0])],l=hypot(...n)||1,N=n.map(v=>v/l);if(abs(N[1])>.5)return
  // the two halves of one board come one after the other
  if(prima&&prima.m===m&&prima.i===i-3&&prima.N.every((v,k)=>abs(v-N[k])<.02)&&P.some(p=>prima.P.some(q=>hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<.01))){prima.P.push(...P);prima.J.push(...J);prima=null;return}
  prima={m,i,N,P:[...P],c,g,J:[...J]};facce.push(prima)})}
for(const f of facce){f.c0=[0,1,2].map(k=>f.P.reduce((s,p)=>s+p[k],0)/f.P.length);const q=[];for(const p of f.P)if(!q.some(z=>hypot(z[0]-p[0],z[1]-p[1],z[2]-p[2])<.02))q.push(p)
  f.S=[f.c0];for(const p of q)f.S.push(p.map((v,k)=>v+(f.c0[k]-v)*.05));for(let i=0;i<q.length;i++)for(let j=0;j<i;j++)f.S.push(q[i].map((v,k)=>(v+q[j][k])/2+(f.c0[k]-(v+q[j][k])/2)*.05))
  f.w=max(...q.map(p=>hypot(p[0]-q[0][0],p[2]-q[0][2])));f.h=max(...q.map(p=>p[1]))-min(...q.map(p=>p[1]))}
// every other triangle within three metres of a board, in cells of a metre
const CE=1,chiave=(a,b,c)=>(a+4e4)*4e9+(b+2e3)*8e4+(c+4e4),serve=new Set(),celle=new Map()
for(const f of facce){const r=max(f.w,f.h)/2+3;for(let a=floor((f.c0[0]-r)/CE);a<=floor((f.c0[0]+r)/CE);a++)for(let b=floor((f.c0[1]-r)/CE);b<=floor((f.c0[1]+r)/CE);b++)for(let c=floor((f.c0[2]-r)/CE);c<=floor((f.c0[2]+r)/CE);c++)serve.add(chiave(a,b,c))}
for(const m of vicini)mondo(m,(P,c)=>{ // (the other face of a board with two of them is its back)
  const x=P.map(p=>p[0]),y=P.map(p=>p[1]),z=P.map(p=>p[2]);let id=-1
  for(let a=floor(min(...x)/CE);a<=floor(max(...x)/CE);a++)for(let b=floor(min(...y)/CE);b<=floor(max(...y)/CE);b++)for(let d=floor(min(...z)/CE);d<=floor(max(...z)/CE);d++){const k=chiave(a,b,d);if(!serve.has(k))continue;if(id<0){id=tri.length;tri.push([P,c])}celle.has(k)?celle.get(k).push(id):celle.set(k,[id])}})
// distance to the first triangle from o along v (unit), at most L
const raggio=(o,v,L,segni)=>{let t=1/0,chi=0;const fatti=new Set();for(let s=0;s<=L+CE/2;s+=CE/2){const l=celle.get(chiave(floor((o[0]+v[0]*s)/CE),floor((o[1]+v[1]*s)/CE),floor((o[2]+v[2]*s)/CE)));if(l)for(const id of l){if(fatti.has(id))continue;fatti.add(id);const [[A,B,D],c]=tri[id];if(!segni&&(c===C.SIGN||c===C.NEON||c===C.GLASS))continue // (one looks through the pane at what hangs in a window)
    const e1=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],e2=[D[0]-A[0],D[1]-A[1],D[2]-A[2]],p=[v[1]*e2[2]-v[2]*e2[1],v[2]*e2[0]-v[0]*e2[2],v[0]*e2[1]-v[1]*e2[0]],det=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];if(abs(det)<1e-9)continue
    const q=[o[0]-A[0],o[1]-A[1],o[2]-A[2]],a=(q[0]*p[0]+q[1]*p[1]+q[2]*p[2])/det;if(a<0||a>1)continue
    const r=[q[1]*e1[2]-q[2]*e1[1],q[2]*e1[0]-q[0]*e1[2],q[0]*e1[1]-q[1]*e1[0]],b=(v[0]*r[0]+v[1]*r[1]+v[2]*r[2])/det;if(b<0||a+b>1)continue
    const h=(e2[0]*r[0]+e2[1]*r[1]+e2[2]*r[2])/det;if(h>1e-4&&h<t&&h<=L){t=h;chi=c}}}
  return [t,chi]}
const nomi=Object.fromEntries(Object.entries(C).map(([k,v])=>[v,k])),vuoto=[],coperte=[];let guardate=0
for(const f of facce){
  const s=presso(f.c0[0],f.c0[2]);if(s.d<-40||s.d>real.length+40)continue
  const dove='d'+s.d.toFixed(0)+' l'+s.l.toFixed(0)+' '+f.w.toFixed(1)+'x'+f.h.toFixed(1)+' m "'+dice(f.g,f.J)+'"'
  // behind it: at every corner, edge and in the middle
  const back=f.S.filter(p=>raggio(p.map((v,k)=>v+f.N[k]*.004),f.N.map(v=>-v),.4,1)[0]===1/0).length;if(back>1)vuoto.push(dove+': nothing behind '+back+' of '+f.S.length+' points')
  if(s.dist>60||f.w<.5)continue
  // a blade sign on a front that faces away from the road is not for the driver
  const a=roadPoint(s.d,0,0),A=[a.x-f.c0[0],0,a.z-f.c0[2]].map(v=>v/hypot(a.x-f.c0[0],a.z-f.c0[2]));if(abs(A[0]*f.N[0]+A[2]*f.N[2])<.3&&raggio(f.c0,A,1.2)[0]<1/0)continue
  // seen from the road: from one place at least all of it, as far as its own building goes
  let best=99,che='';for(let k=-42;k<=42;k+=6)for(const l of [-2,2]){const p=roadPoint(s.d+k,l,1.6),e=[p.x,p.y,p.z],v=e.map((q,i)=>q-f.c0[i]),L=hypot(...v);if((v[0]*f.N[0]+v[1]*f.N[1]+v[2]*f.N[2])/L<.3)continue
    let n=0,c='';for(const q of f.S){const w=e.map((z,i)=>z-q[i]),m=hypot(...w),r=raggio(q.map((z,i)=>z+f.N[i]*.006),w.map(z=>z/m),min(2.8,m));if(r[0]<1/0){n++;const h=q.map((z,i)=>z+w[i]/m*r[0]),a=presso(h[0],h[2]);c=(nomi[r[1]]??'wall '+r[1])+' at d'+a.d.toFixed(1)+' l'+a.l.toFixed(1)+', '+r[0].toFixed(2)+' m before it and '+(h[1]-roadPoint(a.d,0,0).y).toFixed(1)+' m up'}}if(n<best){best=n;che=c}}
  if(best===99)continue;guardate++;if(best>(f.g.attributes.info.getW(f.J[0])>=200?4:1)) // (lettering painted on the bricks goes round what hangs there)
    coperte.push(dove+': '+best+' of '+f.S.length+' points hidden by '+che)}
if(process.argv[3])for(const x of [...testo,...vuoto,...coperte])console.log(x)
console.log(JSON.stringify({texts:scritte.length,boards:tavole.length,left:tele.length?vuote:0,full:places.userData.atlas.full,faces:facce.length,looked:guardate,text:testo.length,loose:vuoto.length,hidden:coperte.length,where:[...testo,...vuoto,...coperte].slice(0,12)}))
process.exit(0)
