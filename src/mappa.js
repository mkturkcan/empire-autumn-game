// Mappa. The true relief around a road as contour lines and soft hill shading,
// with the true line of the road on it, and the height profile along the road.
// Data: rilievi.js (USGS 3DEP and OpenStreetMap, tools/rilievi.mjs). Drawn once
// when a page opens; only the lit part of the road moves afterwards.
import {rilievi} from './rilievi.js'
import {heightLabel} from './itinerary.js'

const {min,max,round,floor,ceil,hypot,PI}=Math
const decoded=new Map(),sheets=new Map()
function heights(id){
  let g=decoded.get(id)
  if(!g){
    const r=rilievi[id],s=atob(r.grid),n=2,w=(r.w-1)*n+1,h=(r.h-1)*n+1,v=new Float32Array(w*h),k=(r.hi-r.lo)/255
    const at=(i,j)=>s.charCodeAt(min(r.h-1,max(0,j))*r.w+min(r.w-1,max(0,i)))*k+r.lo
    const spline=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
    // Twice as many cells on smooth curves: a contour then has no corners at every cell.
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=i/n,y=j/n,a=floor(x),b=floor(y),t=x-a,q=y-b
      const line=m=>spline(at(a-1,m),at(a,m),at(a+1,m),at(a+2,m),t)
      v[j*w+i]=spline(line(b-1),line(b),line(b+1),line(b+2),q)
    }
    decoded.set(id,g={v,w,h,lo:r.lo,hi:r.hi,cell:r.step/n})
  }
  return g
}
// Contour spacing in metres that gives a dozen or two lines.
const spacing=span=>[5,10,20,25,50,100].find(s=>span/s<26)??100
function contour(c,g,level,k){
  const {v,w,h}=g
  for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){
    const a=v[j*w+i]-level,b=v[j*w+i+1]-level,d=v[(j+1)*w+i]-level,e=v[(j+1)*w+i+1]-level
    const n=(a>0)|(b>0)<<1|(e>0)<<2|(d>0)<<3
    if(!n||n===15)continue
    const T=[(i+a/(a-b))*k,j*k],R=[(i+1)*k,(j+b/(b-e))*k],B=[(i+d/(d-e))*k,(j+1)*k],L=[i*k,(j+a/(a-d))*k]
    const seg=(p,q)=>{c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1])}
    switch(n){
      case 1:case 14:seg(L,T);break;case 2:case 13:seg(T,R);break;case 3:case 12:seg(L,R);break
      case 4:case 11:seg(R,B);break;case 6:case 9:seg(T,B);break;case 7:case 8:seg(L,B);break
      case 5:seg(L,T);seg(R,B);break;case 10:seg(T,R);seg(L,B)
    }
  }
}
function sheet(id,W,H){
  const key=id+W+'x'+H
  let s=sheets.get(key)
  if(s)return s
  const g=heights(id),r=rilievi[id],k=min(W/(g.w-1),H/(g.h-1)),x0=(W-(g.w-1)*k)/2,y0=(H-(g.h-1)*k)/2
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
  const c=canvas.getContext('2d'),shade=document.createElement('canvas');shade.width=g.w;shade.height=g.h
  const sc=shade.getContext('2d'),img=sc.createImageData(g.w,g.h)
  const span=g.hi-g.lo,water=r.lo<2?1.5:-1e9
  for(let j=0;j<g.h;j++)for(let i=0;i<g.w;i++){
    const p=j*g.w+i,dx=(g.v[j*g.w+min(g.w-1,i+1)]-g.v[j*g.w+max(0,i-1)])/(2*g.cell),dy=(g.v[min(g.h-1,j+1)*g.w+i]-g.v[max(0,j-1)*g.w+i])/(2*g.cell)
    const l=max(0,min(1,.46-1.05*dx-1.15*dy)),up=(g.v[p]-g.lo)/span,wet=g.v[p]<water
    const t=.16+.52*l+.24*up
    img.data.set(wet?[16,52,58,150]:[14+46*t,34+92*t,28+66*t,round(120+110*l)],4*p)
  }
  sc.putImageData(img,0,0)
  // The sheet has no edge: land and lines run out softly on all four sides.
  c.imageSmoothingQuality='high'
  c.drawImage(shade,x0,y0,(g.w-1)*k,(g.h-1)*k)
  c.save();c.translate(x0,y0);c.lineJoin='round'
  const by=spacing(span),dpr=max(1,W/900)
  for(let i=ceil(g.lo/by);i*by<g.hi;i++){
    c.beginPath();contour(c,g,i*by,k)
    c.strokeStyle=i%5?'rgba(205,240,222,.17)':'rgba(222,246,232,.42)';c.lineWidth=(i%5?.8:1.15)*dpr;c.stroke()
  }
  c.restore()
  c.globalCompositeOperation='destination-in'
  const gw=(g.w-1)*k,gh=(g.h-1)*k
  for(const [x1,y1,a] of [[gw,0,gw],[0,gh,gh]]){const f=c.createLinearGradient(x0,y0,x0+x1,y0+y1);f.addColorStop(0,'rgba(0,0,0,0)');f.addColorStop(.17,'#000');f.addColorStop(.83,'#000');f.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=f;c.fillRect(0,0,W,H)}
  c.globalCompositeOperation='source-over'
  if(sheets.size>7)sheets.delete(sheets.keys().next().value)
  sheets.set(key,s={canvas,by,place:p=>[x0+p[0]*(r.w-1)*2*k,y0+p[1]*(r.h-1)*2*k]})
  return s
}
// Draws the sheet of a road ahead of time, in a quiet moment: 30 ms of work that would stand between a click and the motion.
export const prepareRelief=(id,W,H)=>{try{if(rilievi[id]&&W>=40&&H>=40)sheet(id,W,H)}catch{}}
const along=(line,t)=>{const f=max(0,min(1,t))*(line.length-1),i=min(line.length-2,floor(f)),u=f-i,a=line[i],b=line[i+1];return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]}
// from, to: lit part of the road, as shares of its length. grow 0..1 draws it.
export function drawRelief(canvas,id,{from=0,to=1,grow=1,car=null,ends=null}={}){
  try{
    const dpr=min(2,globalThis.devicePixelRatio||1),W=round(canvas.clientWidth*dpr),H=round(canvas.clientHeight*dpr)
    if(!rilievi[id]||!(W>=40&&H>=40))return
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    const c=canvas.getContext('2d'),s=sheet(id,W,H),line=rilievi[id].line,u=max(1,min(W,H)/420)
    c.clearRect(0,0,W,H);c.drawImage(s.canvas,0,0)
    const trace=(a,b)=>{c.beginPath();const n=max(2,round((b-a)*line.length*1.5));for(let i=0;i<=n;i++){const [x,y]=s.place(along(line,a+(b-a)*i/n));i?c.lineTo(x,y):c.moveTo(x,y)}}
    c.lineCap=c.lineJoin='round'
    trace(0,1);c.strokeStyle='rgba(4,14,11,.72)';c.lineWidth=5.4*u;c.stroke();c.strokeStyle='rgba(247,245,238,.86)';c.lineWidth=1.9*u;c.stroke()
    const end=from+(to-from)*grow
    if(end>from){
      trace(from,end);c.strokeStyle='rgba(4,14,11,.85)';c.lineWidth=9*u;c.stroke();c.strokeStyle='#ffb52e';c.lineWidth=4.6*u;c.stroke()
      const dot=(t,fill,r)=>{const [x,y]=s.place(along(line,t));c.beginPath();c.arc(x,y,r*u,0,2*PI);c.fillStyle=fill;c.fill();c.lineWidth=2.2*u;c.strokeStyle='#06120e';c.stroke()}
      dot(from,'#f7f5ee',5.2);dot(end,'#ffb52e',5.2)
    }
    if(car!=null){const [x,y]=s.place(along(line,car));c.beginPath();c.arc(x,y,7*u,0,2*PI);c.fillStyle='#ffb52e';c.fill();c.lineWidth=3*u;c.strokeStyle='#fff';c.stroke()}
    if(ends){
      c.font='500 '+round(13*u)+'px '+(getComputedStyle(canvas).fontFamily||'sans-serif');c.textBaseline='middle'
      const spots=ends.map(e=>s.place(along(line,e[0]))),near=spots.length>1&&hypot(spots[0][0]-spots[1][0],spots[0][1]-spots[1][1])<150*u
      for(const [i,[t,text]] of ends.entries()){
        const [x,y]=spots[i],w=c.measureText(text).width,right=near?x>=spots[1-i][0]:x+w+22*u<W,edge=W*.09 // the sheet fades out towards its edges
        // No room beside the point: above it.
        const over=right?x+12*u+w>W-edge:x-12*u-w<edge,X=over?max(edge+w/2,min(W-edge-w/2,x)):x+(right?12:-12)*u,Y=over?y-19*u:y
        c.lineWidth=4*u;c.strokeStyle='rgba(4,14,11,.85)';c.fillStyle='#f7f5ee';c.textAlign=over?'center':right?'left':'right'
        c.strokeText(text,X,Y);c.fillText(text,X,Y)
      }
    }
  }catch{}
}
// The part that is lit runs along the road once; the finished picture stands
// first, so nothing depends on the motion.
export function lightRoad(canvas,id,opts,still=false){
  drawRelief(canvas,id,opts)
  if(still||typeof requestAnimationFrame!=='function')return
  const run=canvas.run=(canvas.run||0)+1,t0=performance.now()
  const step=now=>{
    if(canvas.run!==run||!canvas.isConnected)return
    const t=min(1,(now-t0)/620)
    drawRelief(canvas,id,{...opts,grow:1-(1-t)**3})
    if(t<1)requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
// Height along the road as an SVG, one lit part, ticks at the given shares.
export function profileSVG(id,{from=0,to=1,ticks=[],imperial=true,label=true}={}){
  const r=rilievi[id];if(!r)return ''
  const W=600,H=120,top=16,foot=104,y=v=>foot-(foot-top)*v/1000,n=r.profile.length-1
  const pts=r.profile.map((v,i)=>[W*i/n,y(v)]),line=pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L')
  const at=t=>{const f=max(0,min(1,t))*n,i=min(n-1,floor(f));return pts[i][1]+(pts[i+1][1]-pts[i][1])*(f-i)}
  const id_='lit'+id+round(1e4*from)
  return '<svg class="profile" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="Height profile">'+
    '<path class="land" d="M0 '+H+'L'+line+'L'+W+' '+H+'Z"/><path class="crest" d="M'+line+'" vector-effect="non-scaling-stroke"/>'+
    '<clipPath id="'+id_+'"><rect x="'+(W*from).toFixed(1)+'" y="0" width="'+(W*(to-from)).toFixed(1)+'" height="'+H+'"/></clipPath>'+
    '<g class="lit" clip-path="url(#'+id_+')"><path class="land" d="M0 '+H+'L'+line+'L'+W+' '+H+'Z"/><path class="crest" d="M'+line+'" vector-effect="non-scaling-stroke"/></g>'+
    ticks.map(t=>'<path class="tick" d="M'+(W*t).toFixed(1)+' '+at(t).toFixed(1)+'V'+H+'" vector-effect="non-scaling-stroke"/>').join('')+'</svg>'+
    (label?'<div class="profileEnds"><span>'+heightLabel(r.low+(r.high-r.low)*r.profile[0]/1000,imperial)+'</span><span>▲ '+heightLabel(r.high,imperial)+'</span><span>'+heightLabel(r.low+(r.high-r.low)*r.profile[n]/1000,imperial)+'</span></div>':'')
}
export const hasRelief=id=>!!rilievi[id]
