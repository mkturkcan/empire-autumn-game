// The side view of each car as outlines (paint, glass, dark parts, lamps, light and shade on the sheet), traced from its model:
//   node tools/profili.mjs        writes src/profili.js (run it again after a change of public/models)
import fs from 'node:fs'
// (the order of `lineup`; a car whose model is not there yet stays empty, one with the small model only is traced from that)
const files=['0','1','2','coupe','hauler','summit','trooper','rally','volta','fast69','ridge','plow','bus','farm','fire','hyper','roadster','trillium','shale','keuka','suv','crew','wagon','berlina','breakneck'],STEP=.005,TOL=.006,{abs,min,max,round,hypot,floor,ceil}=Math
const model=file=>['public/models/'+file+'.car','public/models/'+file+'-lite.car'].find(f=>fs.existsSync(f))
const read=file=>{
  const b=fs.readFileSync(model(file)),buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length),magic=new Uint32Array(buf,0,1)[0]
  const [offset,radius,frontRadius,rear,front,tail]=new Float32Array(buf,4,6);let p=28,unit=1/12000
  if(magic===0x32525453){unit*=new Float32Array(buf,28,1)[0];p=32}
  const [n,i]=new Uint32Array(buf,p,2);p+=8
  const v=new Int16Array(buf,p,n*8);p+=n*16
  return {v,idx:new Uint32Array(buf,p,i),n,unit,radius,frontRadius,rear,front}
}
// Outline of the cells where on(k) holds, as loops of corners, simplified.
const trace=(W,H,on,least)=>{
  const next=new Map(),add=(a,b)=>{const l=next.get(a);l?l.push(b):next.set(a,[b])},at=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&on(y*W+x),key=(x,y)=>y*(W+1)+x
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(at(x,y)){
    if(!at(x,y-1))add(key(x,y),key(x+1,y));if(!at(x+1,y))add(key(x+1,y),key(x+1,y+1));if(!at(x,y+1))add(key(x+1,y+1),key(x,y+1));if(!at(x-1,y))add(key(x,y+1),key(x,y))
  }
  const loops=[]
  for(const from of [...next.keys()]){
    while(next.get(from)?.length){
      const loop=[];let k=from
      do{loop.push([k%(W+1),floor(k/(W+1))]);const l=next.get(k);k=l.pop();if(!l.length)next.delete(loop.at(-1)[1]*(W+1)+loop.at(-1)[0])}while(k!==from&&next.has(k))
      let area=0;for(let i=0;i<loop.length;i++){const a=loop[i],b=loop[(i+1)%loop.length];area+=a[0]*b[1]-b[0]*a[1]}
      if(abs(area)/2*STEP*STEP>least)loops.push(loop)
    }
  }
  const slim=(pts,tol)=>{
    if(pts.length<3)return pts
    const [a,b]=[pts[0],pts.at(-1)],L=hypot(b[0]-a[0],b[1]-a[1]);let worst=0,at=0
    for(let i=1;i<pts.length-1;i++){const p=pts[i],d=L?abs((b[0]-a[0])*(a[1]-p[1])-(a[0]-p[0])*(b[1]-a[1]))/L:hypot(p[0]-a[0],p[1]-a[1]);if(d>worst){worst=d;at=i}}
    return worst>tol?[...slim(pts.slice(0,at+1),tol).slice(0,-1),...slim(pts.slice(at),tol)]:[a,b]
  }
  return loops.map(l=>{const h=l.length>>1;return [...slim(l.slice(0,h+1),TOL/STEP).slice(0,-1),...slim([...l.slice(h),l[0]],TOL/STEP).slice(0,-1)]})
}
const out=[]
for(const file of files){
  if(!model(file)){out.push(null);console.log(file,'has no model yet');continue}
  const {v,idx,n,unit,radius,frontRadius,rear,front}=read(file)
  let z0=9,z1=-9,y0=9,y1=-9
  for(let k=0;k<n;k++){const y=v[8*k+1]*unit,z=v[8*k+2]*unit;z0=min(z0,z);z1=max(z1,z);y0=min(y0,y);y1=max(y1,y)}
  const W=ceil((z1-z0)/STEP)+2,H=ceil((y1-min(0,y0))/STEP)+2,depth=new Float32Array(W*H).fill(-9),label=new Uint8Array(W*H).fill(255),up=new Float32Array(W*H)
  // The car seen from its left side, nose to the left: the nearest triangle of each cell says what is there.
  for(let t=0;t<idx.length;t+=3){
    const q=[idx[t],idx[t+1],idx[t+2]].map(k=>({x:-v[8*k]*unit,y:(y1-v[8*k+1]*unit)/STEP+1,z:(v[8*k+2]*unit-z0)/STEP+1,ny:v[8*k+4]/32767,m:v[8*k+6]}))
    const [a,b,c]=q,den=(b.y-c.y)*(a.z-c.z)+(c.z-b.z)*(a.y-c.y);if(abs(den)<1e-9)continue
    for(let y=max(0,floor(min(a.y,b.y,c.y)));y<=min(H-1,ceil(max(a.y,b.y,c.y)));y++)for(let x=max(0,floor(min(a.z,b.z,c.z)));x<=min(W-1,ceil(max(a.z,b.z,c.z)));x++){
      const u=((b.y-c.y)*(x+.5-c.z)+(c.z-b.z)*(y+.5-c.y))/den,w=((c.y-a.y)*(x+.5-c.z)+(a.z-c.z)*(y+.5-c.y))/den,s=1-u-w;if(u<-.02||w<-.02||s<-.02)continue
      const d=u*a.x+w*b.x+s*c.x,k=y*W+x;if(d>depth[k]){depth[k]=d;label[k]=a.m;up[k]=u*a.ny+w*b.ny+s*c.ny}
    }
  }
  const cm=100*STEP,path=(on,least)=>trace(W,H,on,least).map(l=>{let s='',px=0,py=0;l.forEach(([x,y],i)=>{const X=round((x-1)*cm),Y=round((y-1)*cm);if(!i){s='M'+X+' '+Y+'l'}else if(X!==px||Y!==py)s+=(i>1?' ':'')+(X-px)+' '+(Y-py);px=X;py=Y});return s+'z'}).join('').replace(/ -/g,'-')
  const lamp=m=>m===7||m===8||m===9,white=m=>m===10||m===11||m===5
  const o={w:round((z1-z0)*100),h:round(y1*100),all:path(k=>label[k]!==255,.02),paint:path(k=>label[k]===0,.004),glass:path(k=>label[k]===1,.004),
    light:path(k=>label[k]===0&&up[k]>.34,.006),shade:path(k=>label[k]===0&&up[k]<-.04,.006),red:path(k=>lamp(label[k]),.0012),white:path(k=>white(label[k]),.0012),
    wheels:[[round((front-z0)*100),round(frontRadius*100)],[round((rear-z0)*100),round(radius*100)]]}
  out.push(o)
  console.log(file,'length',o.w,'height',o.h,'wheels',JSON.stringify(o.wheels),'bytes',JSON.stringify(o).length,'cells of glass',label.filter(m=>m===1).length)
}
const to=process.argv[2]||'src/profili.js'
fs.writeFileSync(to,'// The cars seen from the side, nose to the left, in cm: traced from their models by tools/profili.mjs. Do not edit by hand.\nexport const profili='+JSON.stringify(out).replace(/"(\w+)":/g,'$1:').replace(/"/g,"'").replace(/\},(?=\{|null)/g,'},\n')+'\n')
console.log(to,fs.statSync(to).size)
