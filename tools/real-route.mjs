// Build a real road for the game from the cached survey data (offline).
//   node tools/real-route.mjs <id|all>
// Input: temp/real/<id>/ written by tools/real-fetch.mjs (OpenStreetMap via
// Overpass, ODbL; USGS 3DEP elevation, public domain).
// Output: public/real/<id>.json, loaded by src/route.js with ?route=<id>, and a
// report in temp/real/<id>/report.json.
//
// Game frame: x = east, z = -north (north is -Z), y = up, metres, origin at
// the start of the route. heading 0 faces -Z; X[i]=X[i-1]+sin(a), Z[i]=Z[i-1]-cos(a).
// d is the horizontal distance along the smoothed centreline, 1 m per sample.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import path from 'node:path'
import {routes as fetched,utm} from './real-fetch.mjs'
import {bakeCover} from './real-cover.mjs'
import {bakeWater} from './real-water.mjs'
import {bakeFar} from './real-far.mjs'
import {loadNlcd} from './real-nlcd.mjs'

// Per-route choices the data cannot make: where the scenic stretch starts
// and ends (nearest route node to these points), the scenery style (index
// of the game's region look: 0 lake shore, 1 Catskill clove, 2 Lake Placid,
// 3 notch, 4 alpine, 5 Champlain), and the direction of travel.
export const config={
  ny23a:{start:[42.1775,-74.0125],end:[42.1957,-74.1345],style:1,label:'NY-23A',shield:'23A'},
  // Toll house (OSM way split at 44.4023,-73.8772) to the Castle.
  whiteface:{start:[44.4023,-73.8772],end:[44.3674,-73.9058],style:4,treeline:1350,walls:true,label:'Veterans Memorial Hwy',shield:'431'},
  // One 3 km way through the notch lacks its ref tag; its name matches.
  ny86:{start:[44.3884,-73.8153],end:[44.3150,-73.9180],name:'^State Highway 86$',style:3,label:'NY-86',shield:'86'},
  // lookout: a sprint starts where the real lake is in plain view from the
  // road (line of sight over the DEM and land cover, temp/rlos.mjs)
  ny9n:{start:[43.5150,-73.6620],end:[43.6017,-73.6543],water:true,style:0,label:'NY-9N',shield:'9N',lookout:{d:3525,name:'Lake George at Bolton'}},
  ny73:{start:[44.2480,-73.8150],end:[44.2150,-73.9100],style:2,label:'NY-73',shield:'73'},
  // Storm King Highway only: US 9W also carries NY 218 and is shorter.
  ny218:{start:[41.4443,-74.0150],end:[41.3868,-73.9975],avoid:'^trunk',water:true,style:5,label:'NY-218',shield:'218'}
}

const PRE=300,POST=300            // straight run-out before d=0 and after the end
const GRID={dStep:4,l0:-171,lStep:3,nl:102}
const FAR_STEP=20,FAR_PAD=4000

const b64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
const gauss=(arr,sigma)=>{
  const r=Math.ceil(sigma*3),w=[];for(let k=-r;k<=r;k++)w.push(Math.exp(-k*k/(2*sigma*sigma)))
  const out=new Float64Array(arr.length)
  for(let i=0;i<arr.length;i++){let s=0,t=0;for(let k=-r;k<=r;k++){const j=Math.min(arr.length-1,Math.max(0,i+k));s+=arr[j]*w[k+r];t+=w[k+r]}out[i]=s/t}
  return out
}

export async function dem(dir){
  const index=JSON.parse(await readFile(path.join(dir,'index.json'),'utf8'))
  const load=async m=>({...m,data:new Float32Array((await readFile(path.join(dir,m.name+'.f32'))).buffer.slice(0))})
  const fine=await Promise.all(index.fine.map(load)),coarse=await Promise.all(index.coarse.map(load))
  const at=(t,E,N)=>{
    let fx=(E-t.xmin)/t.px-.5,fy=(t.ymax-N)/t.px-.5
    if(fx<-.5||fy<-.5||fx>t.w-.5||fy>t.h-.5)return null
    fx=Math.max(0,Math.min(t.w-1.001,fx));fy=Math.max(0,Math.min(t.h-1.001,fy))
    const i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j,i1=Math.min(t.w-1,i+1),j1=Math.min(t.h-1,j+1)
    const a=t.data[j*t.w+i],b=t.data[j*t.w+i1],c=t.data[j1*t.w+i],d=t.data[j1*t.w+i1]
    if(!(a>-500&&b>-500&&c>-500&&d>-500))return null
    return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v
  }
  let hits={fine:0,coarse:0,none:0}
  const sample=(E,N,coarseOnly=false)=>{
    if(!coarseOnly)for(const t of fine){const h=at(t,E,N);if(h!=null){hits.fine++;return h}}
    for(const t of coarse){const h=at(t,E,N);if(h!=null){hits.coarse++;return h}}
    hits.none++;return null
  }
  return {sample,hits,index,fine}
}

// Shortest path through the route's way graph between the nodes nearest to
// the configured start and end.
function stitch(osm,r,cfg){
  const re=new RegExp(r.ref),rn=cfg.name?new RegExp(cfg.name):r.name?new RegExp(r.name):null
  const av=cfg.avoid?new RegExp(cfg.avoid):null
  const ways=osm.elements.filter(e=>e.type==='way'&&e.tags?.highway&&e.geometry&&!(av&&av.test(e.tags.highway))&&(re.test(e.tags.ref||'')||(rn&&rn.test(e.tags.name||''))))
  const pos=new Map(),adj=new Map()
  for(const w of ways)w.nodes.forEach((id,k)=>{
    pos.set(id,utm(w.geometry[k].lat,w.geometry[k].lon))
    if(k){const a=w.nodes[k-1];for(const [p,q] of [[a,id],[id,a]]){if(!adj.has(p))adj.set(p,[]);adj.get(p).push([q,w])}}
  })
  // Ways that end within 20 m of another route way are joined (mapping gaps,
  // dual carriageway ends).
  const ends=[...new Set(ways.flatMap(w=>[w.nodes[0],w.nodes.at(-1)]))]
  for(const a of ends){const p=pos.get(a);let best=null,bd=400
    for(const [b,q] of pos){if(b===a||(adj.get(a)||[]).some(([v])=>v===b))continue;const d2=(p[0]-q[0])**2+(p[1]-q[1])**2;if(d2<bd){bd=d2;best=b}}
    if(best!=null){const link={tags:{},id:'gap'};adj.get(a).push([best,link]);if(!adj.has(best))adj.set(best,[]);adj.get(best).push([a,link])}}
  const nearest=ll=>{const [E,N]=utm(...ll);let best=null,bd=Infinity;for(const [id,p] of pos){const q=(p[0]-E)**2+(p[1]-N)**2;if(q<bd){bd=q;best=id}}return [best,Math.sqrt(bd)]}
  const [s,sd]=nearest(cfg.start),[t,td]=nearest(cfg.end)
  const dist=new Map([[s,0]]),prev=new Map(),done=new Set(),queue=[s]
  while(queue.length){
    let bi=0;for(let i=1;i<queue.length;i++)if(dist.get(queue[i])<dist.get(queue[bi]))bi=i
    const u=queue.splice(bi,1)[0];if(done.has(u))continue;done.add(u);if(u===t)break
    for(const [v,w] of adj.get(u)||[]){
      const p=pos.get(u),q=pos.get(v),nd=dist.get(u)+Math.hypot(p[0]-q[0],p[1]-q[1])
      if(nd<(dist.get(v)??Infinity)){dist.set(v,nd);prev.set(v,[u,w]);queue.push(v)}
    }
  }
  if(!done.has(t))throw new Error('route ways do not connect start and end')
  const ids=[t],used=[];for(let v=t;v!==s;){const [u,w]=prev.get(v);ids.push(u);used.push(w);v=u}
  ids.reverse()
  return {ways,used:[...new Set(used)],nodes:ids.map(id=>pos.get(id)),snap:[sd,td]}
}

function resample(pts,step=1){
  const out=[pts[0]];let carry=0
  for(let i=1;i<pts.length;i++){
    const [ax,ay]=pts[i-1],[bx,by]=pts[i],len=Math.hypot(bx-ax,by-ay)
    let s=step-carry
    while(s<=len){out.push([ax+(bx-ax)*s/len,ay+(by-ay)*s/len]);s+=step}
    carry=len-(s-step)
  }
  return out
}

// Distance from point p to the polyline (E,N arrays), searching near a hint.
function project(E,N,x,y,hint=null,win=400){
  let best=Infinity,bi=0
  const a=hint==null?0:Math.max(0,hint-win),b=hint==null?E.length-1:Math.min(E.length-1,hint+win)
  for(let i=a;i<b;i++){
    const dx=E[i+1]-E[i],dy=N[i+1]-N[i],t=Math.max(0,Math.min(1,((x-E[i])*dx+(y-N[i])*dy)/(dx*dx+dy*dy||1)))
    const q=(E[i]+dx*t-x)**2+(N[i]+dy*t-y)**2
    if(q<best){best=q;bi=i+t}
  }
  // signed lateral: + is to the right of travel (the game's +l is +cos(a), +sin(a) = right)
  const i=Math.min(E.length-2,Math.floor(bi)),dx=E[i+1]-E[i],dy=N[i+1]-N[i]
  const side=Math.sign(dx*(y-N[i])-dy*(x-E[i]))||1
  return {d:bi,dist:Math.sqrt(best),l:-side*Math.sqrt(best)}
}

const ranges=list=>{
  list.sort((a,b)=>a[0]-b[0]);const out=[]
  for(const r of list){if(out.length&&r[0]<=out.at(-1)[1])out.at(-1)[1]=Math.max(out.at(-1)[1],r[1]);else out.push([...r])}
  return out
}

async function build(id){
  const r=fetched[id],cfg=config[id],dir=path.resolve('temp/real',id)
  const osm=JSON.parse(await readFile(path.join(dir,'osm.json'),'utf8'))
  const D=await dem(dir)
  const {ways,used,nodes,snap}=stitch(osm,r,cfg)
  // ---- centreline: dense raw path, light smoothing, 1 m resample
  const raw=resample(nodes,1)
  const sx=gauss(raw.map(p=>p[0]),4),sy=gauss(raw.map(p=>p[1]),4)
  const path1=resample(Array.from(sx,(x,i)=>[x,sy[i]]),1)
  let L=Math.floor(path1.length-1)
  let E=new Float64Array(L+1),N=new Float64Array(L+1)
  path1.slice(0,L+1).forEach(([x,y],i)=>{E[i]=x;N[i]=y})
  // ---- snap to the lidar bench: OSM traces sit up to a few metres off the
  // pavement (Storm King's shelf). Every 10 m, the lateral offset (+-4 m)
  // where the DEM over +-3 m is flattest and least tilted; kept only where it
  // is clearly better than the traced line, median-filtered, smoothed over
  // ~40 m and capped at 3.5 m.
  const benchSnap=(()=>{
    const K=Math.floor(L/10),off=new Float64Array(K+1)
    const fit=(x,y,rx,ry,o)=>{const p=[];for(let t=-3;t<=3;t+=.5){const h=D.sample(x+rx*(o+t),y+ry*(o+t));if(h==null)return null;p.push([t,h])}
      const mh=p.reduce((q,v)=>q+v[1],0)/p.length,k=p.reduce((q,v)=>q+v[0]*(v[1]-mh),0)/p.reduce((q,v)=>q+v[0]*v[0],0)
      return Math.sqrt(p.reduce((q,v)=>q+(v[1]-mh-k*v[0])**2,0)/p.length)+.25*Math.max(0,Math.abs(k)-.04)}
    for(let k=0;k<=K;k++){const i=k*10,a=Math.max(0,i-2),b=Math.min(L,i+2),h=Math.atan2(E[b]-E[a],N[b]-N[a]),rx=Math.cos(h),ry=-Math.sin(h)
      const c0=fit(E[i],N[i],rx,ry,0);if(c0==null)continue
      let bo=0,bc=c0;for(let o=-4;o<=4;o+=.5){const c=fit(E[i],N[i],rx,ry,o);if(c!=null&&c+.01*Math.abs(o)<bc){bc=c+.01*Math.abs(o);bo=o}}
      off[k]=c0-bc>.06&&bc<.12?bo:0}
    const med=Float64Array.from(off,(_,k)=>{const w=[];for(let j=k-2;j<=k+2;j++)w.push(off[Math.max(0,Math.min(K,j))]);return w.sort((a,b)=>a-b)[2]})
    const sm=Float64Array.from(med,(_,k)=>{let s=0,w=0;for(let j=k-4;j<=k+4;j++){const g=Math.exp(-(((j-k)/2)**2));s+=g*med[Math.max(0,Math.min(K,j))];w+=g}return Math.max(-3.5,Math.min(3.5,s/w))})
    const o=new Float64Array(L+1);for(let i=0;i<=L;i++){const u=Math.min(K,i/10),k=Math.min(K-1,Math.floor(u));o[i]=sm[k]+(sm[k+1]-sm[k])*(u-k)}
    const rx=new Float64Array(L+1),ry=new Float64Array(L+1)
    for(let i=0;i<=L;i++){const a=Math.max(0,i-2),b=Math.min(L,i+2),h=Math.atan2(E[b]-E[a],N[b]-N[a]);rx[i]=Math.cos(h);ry[i]=-Math.sin(h)}
    for(let i=0;i<=L;i++){E[i]+=o[i]*rx[i];N[i]+=o[i]*ry[i]}
    let n=0,mx=0,sa=0;for(let i=0;i<=L;i++){if(Math.abs(o[i])>.25)n++;mx=Math.max(mx,Math.abs(o[i]));sa+=Math.abs(o[i])}
    return {shiftedPct:+(100*n/(L+1)).toFixed(1),maxShift:+mx.toFixed(2),meanShift:+(sa/(L+1)).toFixed(2)}
  })()
  // back to an even 1 m spacing after the lateral shifts
  {const re=resample(Array.from(E,(x,i)=>[x,N[i]]),1);L=re.length-1;E=new Float64Array(L+1);N=new Float64Array(L+1);re.forEach(([x,y],i)=>{E[i]=x;N[i]=y})}
  const E0=E[0],N0=N[0]
  // The game lays terrain beyond 32 m from the road out along world X, so
  // the frame is turned until the route as a whole runs toward -Z. rot is
  // the compass bearing of the start-to-end chord.
  const rot=Math.atan2(E[L]-E0,N[L]-N0),cr=Math.cos(rot),sr=Math.sin(rot)
  const toGame=(x,n)=>[x*cr-n*sr,-(x*sr+n*cr)]
  const toUTM=(X,Z)=>[E0+X*cr-Z*sr,N0-X*sr-Z*cr]
  // deviation of the raw OSM nodes from the smoothed line
  let maxDev=0,sumDev=0,hint=0
  for(const [x,y] of nodes){const p=project(E,N,x,y,null);maxDev=Math.max(maxDev,p.dist);sumDev+=p.dist}
  // radius check
  const head=new Float64Array(L+1)
  for(let i=0;i<=L;i++){const a=Math.max(0,i-1),b=Math.min(L,i+1);head[i]=Math.atan2(E[b]-E[a],N[b]-N[a])} // 0 = north = -Z
  for(let i=1;i<=L;i++){while(head[i]-head[i-1]>Math.PI)head[i]-=2*Math.PI;while(head[i]-head[i-1]<-Math.PI)head[i]+=2*Math.PI}
  let minR=Infinity,minRd=0
  for(let i=10;i<L-10;i++){const k=Math.abs(head[i+10]-head[i-10])/20;if(1/k<minR){minR=1/k;minRd=i}}
  // raw polyline radius near the tightest bend (three-point circle through raw nodes ~15 m apart)
  const rawR=(()=>{let best=Infinity;const rr=resample(nodes,8);for(let i=2;i<rr.length-2;i++){const [a,b,c]=[rr[i-2],rr[i],rr[i+2]];const A=Math.hypot(b[0]-a[0],b[1]-a[1]),B=Math.hypot(c[0]-b[0],c[1]-b[1]),C=Math.hypot(c[0]-a[0],c[1]-a[1]);const s=(A+B+C)/2,area=Math.sqrt(Math.max(0,s*(s-A)*(s-B)*(s-C)));if(area>1e-6)best=Math.min(best,A*B*C/(4*area))}return best})()
  // ---- bridges on the route (OSM bridge=yes route ways)
  const bridgeList=[]
  for(const w of ways)if(w.tags.bridge&&w.tags.bridge!=='no'){
    const ps=w.geometry.map(g=>utm(g.lat,g.lon)).map(([x,y])=>project(E,N,x,y))
    if(Math.max(...ps.map(p=>p.dist))>15)continue
    const a=Math.min(...ps.map(p=>p.d)),b=Math.max(...ps.map(p=>p.d))
    if(b>0&&a<L)bridgeList.push([Math.max(0,Math.floor(a)),Math.min(L,Math.ceil(b))])
  }
  const bridges=ranges(bridgeList).map(([a,b])=>b-a<12?[Math.round((a+b)/2-6),Math.round((a+b)/2+6)]:[a,b])
  // ---- altitude: DEM along the centreline, bridges spanned, smoothed
  const alt=new Float64Array(L+1)
  for(let i=0;i<=L;i++)alt[i]=D.sample(E[i],N[i])??(i?alt[i-1]:0)
  for(const [a,b] of bridges){const a0=Math.max(0,a-6),b0=Math.min(L,b+6);for(let i=a0;i<=b0;i++)alt[i]=alt[a0]+(alt[b0]-alt[a0])*(i-a0)/(b0-a0||1)}
  const Y0=gauss(gauss(alt,6),6)
  let maxErr=0;for(let i=0;i<=L;i++)if(!bridges.some(([a,b])=>i>a-8&&i<b+8))maxErr=Math.max(maxErr,Math.abs(Y0[i]-alt[i]))
  let maxGrade=0;for(let i=20;i<=L-20;i+=5)maxGrade=Math.max(maxGrade,Math.abs(Y0[i+20]-Y0[i-20])/40)
  // ---- game-frame arrays with straight run-outs
  const n=PRE+L+POST+1,X=new Float32Array(n),Z=new Float32Array(n),Y=new Float32Array(n)
  const h0=Math.atan2(E[5]-E[0],N[5]-N[0]),h1=Math.atan2(E[L]-E[L-5],N[L]-N[L-5])
  // datum: keep every height positive and modest
  let lo=Infinity
  for(let i=0;i<=L;i+=10)lo=Math.min(lo,Y0[i])
  for(let i=0;i<n;i++){
    const d=i-PRE
    let x,y,h
    if(d<0){x=E0+Math.sin(h0)*d-E0;y=N[0]+Math.cos(h0)*d-N0;h=Y0[0]+(Y0[0]-Y0[20])/20*(-d)*0}
    else if(d>L){x=E[L]+Math.sin(h1)*(d-L)-E0;y=N[L]+Math.cos(h1)*(d-L)-N0;h=Y0[L]}
    else{x=E[d]-E0;y=N[d]-N0;h=Y0[d]}
    if(d<0)h=Y0[0]
    ;[X[i],Z[i]]=toGame(x,y);Y[i]=h
  }
  // lateral world mapping identical to route.js sidePoint()
  const headAt=d=>{const i=Math.max(1,Math.min(n-2,Math.round(d+PRE)));return Math.atan2(X[i+1]-X[i-1],-(Z[i+1]-Z[i-1]))}
  const side=(d,l)=>{
    const i=Math.max(0,Math.min(n-1,Math.round(d+PRE))),a=headAt(d),lc=Math.max(-32,Math.min(32,l))
    return [X[i]+lc*Math.cos(a)+(l-lc),Z[i]+lc*Math.sin(a)]
  }
  // ---- open water: OSM natural=water polygons (ways and multipolygon
  // members) rasterised at 10 m with the even-odd rule.
  const water=(()=>{
    const segs=[],add=g=>{const p=g.map(q=>utm(q.lat,q.lon));for(let i=1;i<p.length;i++)segs.push([p[i-1],p[i]])}
    for(const e of osm.elements){
      if(e.tags?.natural!=='water'&&e.tags?.waterway!=='riverbank')continue
      if(e.type==='way'&&e.geometry)add(e.geometry)
      if(e.type==='relation')for(const m of e.members||[])if(m.type==='way'&&m.geometry)add(m.geometry)
    }
    let e0=Infinity,e1=-Infinity,n0=Infinity,n1=-Infinity
    for(let i=0;i<=L;i+=20){e0=Math.min(e0,E[i]);e1=Math.max(e1,E[i]);n0=Math.min(n0,N[i]);n1=Math.max(n1,N[i])}
    const pad=FAR_PAD+1500,S=10;e0-=pad;n0-=pad;e1+=pad;n1+=pad
    const w=Math.ceil((e1-e0)/S),h=Math.ceil((n1-n0)/S),mask=new Uint8Array(w*h)
    for(let j=0;j<h;j++){
      const y=n0+(j+.5)*S,xs=[]
      for(const [[ax,ay],[bx,by]] of segs)if(ay>y!==by>y)xs.push(ax+(y-ay)*(bx-ax)/(by-ay))
      xs.sort((a,b)=>a-b)
      for(let k=0;k+1<xs.length;k+=2){const a=Math.max(0,Math.ceil((xs[k]-e0)/S-.5)),b=Math.min(w-1,Math.floor((xs[k+1]-e0)/S-.5));for(let i=a;i<=b;i++)mask[j*w+i]=1}
    }
    return (x,y)=>{const i=Math.floor((x-e0)/S),j=Math.floor((y-n0)/S);return i>=0&&j>=0&&i<w&&j<h&&mask[j*w+i]===1}
  })()
  // Routes beside a lake or river put the water surface at the game's
  // water level (y = 0): the level is the median 3DEP height (hydro-
  // flattened) of the open water within 1.5 km of the road.
  let level=null
  if(cfg.water){
    const hs=[]
    for(let i=0;i<=L;i+=50)for(let a=-1500;a<=1500;a+=100)for(let b=-1500;b<=1500;b+=100){const x=E[i]+a,y=N[i]+b;if(water(x,y)){const h=D.sample(x,y);if(h!=null)hs.push(h)}}
    hs.sort((a,b)=>a-b);level=hs[hs.length>>1]
  }
  // every other lake, pond, river and creek, at its own level
  const W=bakeWater({osm,D,E,N,L,toGame,E0,N0,primary:level,wet:level==null?()=>false:water,bridges})
  const ground=(x,y,h)=>W.carve(x,y,level==null?h:water(x,y)?level-4:Math.max(h,level+.4))
  // ---- terrain grid in road coordinates
  const d0=-PRE,nd=Math.ceil((L+PRE+POST)/GRID.dStep)+1
  const grid=new Float32Array(nd*GRID.nl)
  for(let j=0;j<nd;j++)for(let k=0;k<GRID.nl;k++){
    const d=d0+j*GRID.dStep,l=GRID.l0+k*GRID.lStep,[x,z]=side(d,l)
    const [ue,un]=toUTM(x,z)
    grid[j*GRID.nl+k]=ground(ue,un,D.sample(ue,un)??Y0[Math.max(0,Math.min(L,d))])
  }
  for(const v of grid)lo=Math.min(lo,v)
  const datum=level!=null?level:Math.floor(lo)-8
  // ---- far terrain, world grid
  let xs=[Infinity,-Infinity],zs=[Infinity,-Infinity]
  for(let i=0;i<n;i+=20){xs=[Math.min(xs[0],X[i]),Math.max(xs[1],X[i])];zs=[Math.min(zs[0],Z[i]),Math.max(zs[1],Z[i])]}
  const fx0=Math.floor((xs[0]-FAR_PAD)/FAR_STEP)*FAR_STEP,fz0=Math.floor((zs[0]-FAR_PAD)/FAR_STEP)*FAR_STEP
  const fw=Math.ceil((xs[1]+FAR_PAD-fx0)/FAR_STEP)+1,fh=Math.ceil((zs[1]+FAR_PAD-fz0)/FAR_STEP)+1
  const far=new Int16Array(fw*fh)
  for(let j=0;j<fh;j++)for(let i=0;i<fw;i++){const [ue,un]=toUTM(fx0+i*FAR_STEP,fz0+j*FAR_STEP),h=ground(ue,un,D.sample(ue,un,true)??lo);far[j*fw+i]=Math.round((h-datum)*4)}
  // ---- the real skyline out to 10 km (tools/real-far.mjs)
  const sky=bakeFar({D,X,Z,Y,toUTM,datum,pre:PRE,post:POST,ground,basin:level!=null})
  // ---- land cover (tools/real-cover.mjs), world grid
  const nlcd={cover:await loadNlcd(dir,'cover'),canopy:await loadNlcd(dir,'canopy')}
  const cover=bakeCover({osm,D,X,Y,Z,pre:PRE,post:POST,toUTM,toGame,E0,N0,treeline:cfg.treeline??null,nlcd:nlcd.cover?nlcd:null})
  if(globalThis.__nlcdDebug){const g=globalThis.__nlcdDebug;await writeFile(path.join(dir,'nlcd_debug.json'),JSON.stringify({w:g.w,h:g.h,n:Buffer.from(g.gridN).toString('base64'),c:Buffer.from(g.cls).toString('base64')}))}
  // ---- features
  const els=osm.elements
  const centroid=g=>{let x=0,y=0;for(const p of g){const q=utm(p.lat,p.lon);x+=q[0];y+=q[1]}return [x/g.length,y/g.length]}
  const buildings=[],bins=new Map()
  for(const e of els)if(e.type==='way'&&e.tags?.building&&e.geometry){
    const pts=e.geometry.map(g=>utm(g.lat,g.lon)),[cx,cy]=centroid(e.geometry),p=project(E,N,cx,cy)
    if(p.dist>120||p.d<=0||p.d>=L)continue
    // oriented size from the longest edge
    let best=0,ang=0;for(let k=1;k<pts.length;k++){const dx=pts[k][0]-pts[k-1][0],dy=pts[k][1]-pts[k-1][1],len=Math.hypot(dx,dy);if(len>best){best=len;ang=Math.atan2(dx,dy)}}
    const ux=Math.sin(ang),uy=Math.cos(ang);let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity
    for(const [x,y] of pts){const u=(x-cx)*ux+(y-cy)*uy,v=-(x-cx)*uy+(y-cy)*ux;a0=Math.min(a0,u);a1=Math.max(a1,u);b0=Math.min(b0,v);b1=Math.max(b1,v)}
    buildings.push([Math.round(p.d*10)/10,Math.round(p.l*10)/10,Math.round((a1-a0)*10)/10,Math.round((b1-b0)*10)/10,Math.round(ang*1000)/1000,+(e.tags['building:levels']||0)])
    if(p.dist<70){const k=Math.floor(p.d/100);bins.set(k,(bins.get(k)||0)+1)}
  }
  // ---- real footprints for drawing (src/real-buildings.js): polygon in game
  // coordinates, ground under it (min/max, relative to datum) and the tags
  // that decide its look. Within 260 m of the road.
  const footprints=[]
  const dsamp=(x,y)=>ground(x,y,D.sample(x,y)??lo)-datum
  for(const e of els){
    const t=e.tags
    if(e.type!=='way'||!t?.building||!e.geometry||e.geometry.length<4||t['building:part']||t.location==='underground')continue
    const pts=e.geometry.map(g=>utm(g.lat,g.lon)),[cx,cy]=centroid(e.geometry),p=project(E,N,cx,cy)
    if(p.dist>260||p.d<-50||p.d>L+50)continue
    let g0=Infinity,g1=-Infinity
    for(const [x,y] of [...pts,[cx,cy]]){const h=dsamp(x,y);g0=Math.min(g0,h);g1=Math.max(g1,h)}
    const ring=pts.slice(0,-1).map(([x,y])=>toGame(x-E0,y-N0).map(v=>+v.toFixed(2)))
    const kind=t.building==='yes'?(t.amenity||t.shop||t.tourism||'yes'):t.building
    footprints.push({p:ring,g0:+g0.toFixed(2),g1:+g1.toFixed(2),kind,levels:+(t['building:levels']||0)||undefined,height:parseFloat(t.height)||undefined,
      roof:t['roof:shape']||undefined,mat:t['building:material']||undefined,name:t.name||undefined})
  }
  // other roads and drives that join or run near the route, as stubs drawn on
  // the ground (the route's own ways excluded)
  const routeIds=new Set(ways.map(w=>w.id)),stubs=[]
  for(const e of els){
    const t=e.tags
    if(e.type!=='way'||!t?.highway||!e.geometry||routeIds.has(e.id))continue
    if(!/^(primary|secondary|tertiary|unclassified|residential|service|track|living_street|primary_link|secondary_link|tertiary_link|trunk|trunk_link)$/.test(t.highway))continue
    if(t.bridge&&t.bridge!=='no'||t.tunnel)continue
    const pts=resample(e.geometry.map(g=>utm(g.lat,g.lon)),3),near=pts.map(([x,y])=>project(E,N,x,y).dist)
    if(Math.min(...near)>150)continue
    let run=[]
    const flush=()=>{if(run.length>=3)stubs.push({kind:t.highway,surface:t.surface||null,w:/^(primary|secondary|trunk)/.test(t.highway)?7:/^(tertiary|residential|unclassified|living)/.test(t.highway)?5.5:t.highway==='track'?2.8:3.4,pts:run});run=[]}
    for(let i=0;i<pts.length;i++){
      if(near[i]>170){flush();continue}
      const [x,y]=pts[i],[gx,gz]=toGame(x-E0,y-N0)
      run.push([+gx.toFixed(1),+dsamp(x,y).toFixed(2),+gz.toFixed(1),+near[i].toFixed(1)])
    }
    flush()
  }
  // pads: parking areas and rest areas
  const pads=[]
  for(const e of els){
    const t=e.tags
    if(e.type!=='way'||!(t?.amenity==='parking'||t?.highway==='rest_area')||!e.geometry||e.geometry.length<4)continue
    const pts=e.geometry.map(g=>utm(g.lat,g.lon)),[cx,cy]=centroid(e.geometry)
    if(project(E,N,cx,cy).dist>200)continue
    pads.push({surface:t.surface||null,p:pts.slice(0,-1).map(([x,y])=>{const [gx,gz]=toGame(x-E0,y-N0);return [+gx.toFixed(1),+dsamp(x,y).toFixed(2),+gz.toFixed(1)]})})
  }
  // power lines: poles at the mapped nodes (or every ~45 m), within 400 m
  const poles=[]
  for(const e of els){
    const t=e.tags
    if(e.type!=='way'||!/^(line|minor_line)$/.test(t?.power||'')||!e.geometry)continue
    const raw=e.geometry.map(g=>utm(g.lat,g.lon)),span=t.power==='line'?90:45
    const pts=[];for(let i=1;i<raw.length;i++){const [ax,ay]=raw[i-1],[bx,by]=raw[i],n=Math.max(1,Math.round(Math.hypot(bx-ax,by-ay)/span));for(let k=i===1?0:1;k<=n;k++)pts.push([ax+(bx-ax)*k/n,ay+(by-ay)*k/n])}
    const line=[]
    for(const [x,y] of pts){if(project(E,N,x,y).dist>400){if(line.length>1)poles.push({kind:t.power,pts:line.splice(0)});line.length=0;continue}const [gx,gz]=toGame(x-E0,y-N0);line.push([+gx.toFixed(1),+dsamp(x,y).toFixed(2),+gz.toFixed(1)])}
    if(line.length>1)poles.push({kind:t.power,pts:line})
  }
  const named=[]
  for(const e of els)if(e.type==='node'&&e.tags?.name){
    const [x,y]=utm(e.lat,e.lon),p=project(E,N,x,y)
    const kind=e.tags.natural||e.tags.waterway||e.tags.place||e.tags.tourism||e.tags.amenity||e.tags.leisure||e.tags.historic||e.tags.highway||e.tags.shop||'named'
    if(p.d>1&&p.d<L-1&&p.dist<1500)named.push({name:e.tags.name,kind,d:Math.round(p.d),l:Math.round(p.l),dist:Math.round(p.dist),lat:e.lat,lon:e.lon})
  }
  const townList=[]
  for(const [k,c] of bins)if(c>=4)townList.push([k*100-40,k*100+140])
  for(const p of named)if(/^(village|hamlet|town)$/.test(p.kind)&&p.dist<400)townList.push([p.d-150,p.d+150])
  const towns=ranges(townList.map(([a,b])=>[Math.max(0,a),Math.min(L,b)])).filter(([a,b])=>b-a>=160)
  const forests=[];{let at=0;for(const [a,b] of ranges([...towns,...bridges.map(([a,b])=>[a-20,b+20])])){if(a-at>60)forests.push([at,a]);at=b}if(L-at>60)forests.push([at,L])}
  // creek alongside: waterways within 45 m of the road
  const creekBins=new Set()
  for(const e of els)if(e.type==='way'&&/stream|river/.test(e.tags?.waterway||'')&&e.geometry){
    for(const [x,y] of resample(e.geometry.map(g=>utm(g.lat,g.lon)),10)){const p=project(E,N,x,y);if(p.dist<45&&p.d>0&&p.d<L)creekBins.add(Math.floor(p.d/20))}
  }
  const creeks=ranges([...creekBins].map(k=>[k*20-20,k*20+40])).filter(([a,b])=>b-a>=120)
  // ---- superelevation from the lidar: least-squares cross-slope of the
  // 2 m DEM over the pavement (|l| <= 3 m) each metre, kept where the
  // surface is planar (residual < 12 cm) and off bridge decks, then filled
  // and smoothed over ~60 m. Same sign as route.js bank (height = bank * l).
  const bankRaw=new Float32Array(X.length).fill(NaN)
  for(let i=1;i<X.length-1;i++){
    const d=i-PRE;if(bridges.some(([a,b])=>d>a-15&&d<b+15))continue
    const a=Math.atan2(X[i+1]-X[i-1],-(Z[i+1]-Z[i-1])),c=Math.cos(a),s=Math.sin(a),pts=[]
    for(let l=-3;l<=3;l+=.5){const h=D.sample(...toUTM(X[i]+l*c,Z[i]+l*s));if(h!=null)pts.push([l,h])}
    if(pts.length<9)continue
    const ml=pts.reduce((q,p)=>q+p[0],0)/pts.length,mh=pts.reduce((q,p)=>q+p[1],0)/pts.length
    const k=pts.reduce((q,p)=>q+(p[0]-ml)*(p[1]-mh),0)/pts.reduce((q,p)=>q+(p[0]-ml)**2,0)
    const res=Math.sqrt(pts.reduce((q,p)=>q+(p[1]-mh-k*(p[0]-ml))**2,0)/pts.length)
    if(res<.12&&Math.abs(k)<.1)bankRaw[i]=k
  }
  const bank=new Float32Array(X.length);let bankKept=0
  for(let i=0;i<X.length;i++){let w=0,v=0;for(let j=Math.max(0,i-45);j<=Math.min(X.length-1,i+45);j++){if(isNaN(bankRaw[j]))continue;const g=Math.exp(-(((j-i)/22)**2));w+=g;v+=g*bankRaw[j]}bank[i]=w>.5?Math.max(-.08,Math.min(.08,v/w)):NaN;if(!isNaN(bankRaw[i]))bankKept++}
  // gaps (bridges, rough surface): linear between the nearest measured values, 0 at open ends
  for(let i=0;i<X.length;i++)if(isNaN(bank[i])){let a=i;while(a>=0&&isNaN(bank[a]))a--;let b=i;while(b<X.length&&isNaN(bank[b]))b++;const va=a>=0?bank[a]:0,vb=b<X.length?bank[b]:0;for(let j=i;j<b;j++)bank[j]=a<0||b>=X.length?(a<0?vb:va):va+(vb-va)*(j-a)/(b-a);i=b}
  // ---- named features along the road (brown signs, photo-mode labels):
  // waterfalls, peaks in sight (DEM line of sight) with bearings, overlooks,
  // trailheads, parking pull-offs, named bridges and the creeks crossed.
  // d, l in game metres (l + right of travel); elevation m NAVD88.
  const features=[],roadBench={};{const zDem=(x,y)=>D.sample(x,y)??0,ctr=e=>e.type==='node'?utm(e.lat,e.lon):(()=>{const g=e.geometry.map(q=>utm(q.lat,q.lon));return [g.reduce((a,p)=>a+p[0],0)/g.length,g.reduce((a,p)=>a+p[1],0)/g.length]})()
  const hdg=i=>{const a=Math.max(0,Math.min(L-1,Math.round(i)));return Math.atan2(E[a+1]-E[a],N[a+1]-N[a])}
  const brg=r=>((r*180/Math.PI)%360+360)%360
  const feat=(name,type,x,y,extra={})=>{const p=project(E,N,x,y);if(p.d<=0||p.d>=L)return null;const f={name,type,d:Math.round(p.d),l:Math.round(p.l),elevation:Math.round(zDem(x,y)),...extra};features.push(f);return f}
  const seen=new Set(),once=(k)=>seen.has(k)?false:(seen.add(k),true)
  for(const e of els){
    const t=e.tags;if(!t||(e.type!=='node'&&!e.geometry))continue
    const [x,y]=ctr(e),p=project(E,N,x,y),nm=t.name
    if((t.waterway==='waterfall'||t.natural==='waterfall')&&nm&&p.dist<800&&once('w'+nm))feat(nm,'waterfall',x,y,{dist:Math.round(p.dist)})
    else if(t.tourism==='viewpoint'&&p.dist<150&&once('v'+(nm||Math.round(p.d/50))))feat(nm||'Scenic overlook','overlook',x,y,{dist:Math.round(p.dist)})
    else if(t.highway==='trailhead'&&p.dist<300&&once('t'+(nm||Math.round(p.d/50))))feat(nm||'Trailhead','trailhead',x,y,{dist:Math.round(p.dist)})
    else if(t.amenity==='parking'&&p.dist<45&&t.access!=='private'&&!/^no parking/i.test(nm||'')&&once('p'+Math.round(p.d/40)))feat(nm||(/trail/i.test(t.description||'')?'Trailhead parking':'Parking'),/trail/i.test(nm||'')?'trailhead':'pulloff',x,y,{dist:Math.round(p.dist)})
    else if(t.natural==='peak'&&nm){
      // in sight: from road points every 50 m, DEM line of sight to the summit
      const top=+t.ele||zDem(x,y),vis=[]
      for(let i=0;i<=L;i+=50){const ex=E[i],ey=N[i],eh=zDem(ex,ey)+1.2,dist=Math.hypot(x-ex,y-ey);if(dist>12000||dist<200)continue
        let ok=true;for(let s=60;s<dist-80;s+=Math.max(30,s*.03)){const f=s/dist;if(zDem(ex+(x-ex)*f,ey+(y-ey)*f)>eh+(top-eh)*f-dist*f*(1-f)*6.8e-8*dist){ok=false;break}}
        if(ok)vis.push([i,dist,Math.atan2(x-ex,y-ey)])}
      // labelled where the summit is most nearly ahead
      const relOf=v=>Math.abs(((v[2]-hdg(v[0]))*180/Math.PI+540)%360-180)
      if(vis.length&&once('k'+nm)){const b=vis.reduce((a,v)=>relOf(v)+v[1]/400<relOf(a)+a[1]/400?v:a),rel=((b[2]-hdg(b[0]))*180/Math.PI+540)%360-180
        features.push({name:nm,type:'peak',d:b[0],l:0,elevation:Math.round(top),distance:Math.round(b[1]),bearing:Math.round(brg(b[2])),relative:Math.round(rel),visible:ranges(vis.map(v=>[v[0]-25,v[0]+25]))})}
    }
  }
  // named bridges and the creeks the road crosses
  for(const w of ways)if(w.tags.bridge&&w.tags.bridge!=='no'&&(w.tags['bridge:name']||w.tags.bridge_name)){const [x,y]=ctr(w);if(once('b'+w.tags['bridge:name']))feat(w.tags['bridge:name']||w.tags.bridge_name,'bridge',x,y)}
  for(const e of els)if(e.type==='way'&&/stream|river|brook|canal/.test(e.tags?.waterway||'')&&e.tags.name&&e.geometry){
    const g=resample(e.geometry.map(q=>utm(q.lat,q.lon)),5);let best=null
    for(const [x,y] of g){const p=project(E,N,x,y);if(p.dist<6&&p.d>0&&p.d<L&&(!best||p.dist<best.dist))best={x,y,dist:p.dist,d:p.d}}
    if(best&&once('c'+e.tags.name+Math.round(best.d/200)))feat(e.tags.name,'creek',best.x,best.y)
  }
  // pull-offs measured in the lidar: on a road benched into a slope, the
  // road-level shelf 4-12 m wider than usual on one side for 20-200 m, with
  // the cut or fill (>1.5 m) resuming just beyond it. Flat fields beside
  // the road do not count (no slope beyond).
  const flatOut=(i,side)=>{const a=hdg(i),c=Math.cos(a),s=Math.sin(a),at=l=>zDem(E[i]+side*l*c,N[i]-side*l*s),h0=zDem(E[i],N[i]);let w=0;for(let l=4;l<=26;l+=1){if(Math.abs(at(l)-h0)>.45)break;w=l}return w&&w<26&&Math.abs(at(w+6)-h0)>1.5?w:-w}
  for(const side of [1,-1]){
    const ws=[];for(let i=0;i<=L;i+=5)ws.push(bridges.some(([a,b])=>i>a-20&&i<b+20)?0:flatOut(i,side))
    const med=ws.map(Math.abs).sort((a,b)=>a-b)[ws.length>>1]
    roadBench[side>0?'right':'left']=med
    let run=null;for(let k=0;k<=ws.length;k++){const wide=k<ws.length&&ws[k]>=med+4&&ws[k]<=med+12&&med<=10&&!towns.some(([a,b])=>k*5>a&&k*5<b)
      if(wide){if(!run)run=[k,k,0];run[1]=k;run[2]=Math.max(run[2],ws[k])}
      else if(run){if((run[1]-run[0])*5>=15){const d=run[0]*5,e=run[1]*5,i=Math.round((d+e)/2)
        const near=features.find(f=>/pulloff|overlook|trailhead/.test(f.type)&&Math.abs(f.d-i)<80&&Math.sign(f.l||side)===side)
        const pv={d0:d,d1:e,side,width:run[2],source:'lidar'}
        if(near){Object.assign(near,{pave:pv})}else if(e-d<=250)features.push({name:'Pull-off',type:'pulloff',d:i,l:side*Math.round(run[2]/2+4),elevation:Math.round(zDem(E[i],N[i])),pave:pv})}
        run=null}}
  }
  }
  features.sort((a,b)=>a.d-b.d)
  // ---- sections and sprints, between named points
  const CH=80,ns=Math.max(2,Math.min(4,Math.round(L/2600)))
  const STAGE=Math.floor(L/ns/CH)*CH,LENGTH=STAGE*ns
  const placeName=(d,r=1200)=>{
    const c=named.filter(p=>/^(village|hamlet|town|locality|neighbourhood|isolated_dwelling)$/.test(p.kind)&&p.dist<1500).sort((a,b)=>Math.abs(a.d-d)-Math.abs(b.d-d))[0]
    return c&&Math.abs(c.d-d)<r*3?c.name:null
  }
  const sightName=(a,b)=>{
    const pri=k=>/waterfall/.test(k)?0:/peak|viewpoint|cliff|saddle/.test(k)?1:/bridge|dam|attraction|museum/.test(k)?2:/village|hamlet|town/.test(k)?3:9
    // Prefer features at the roadside; widen the window before giving up.
    for(const [pad,reach] of [[0,700],[400,1500]]){
      const c=named.filter(p=>p.d>a-pad&&p.d<=b+pad&&p.dist<reach&&pri(p.kind)<9&&!seen.has(p.name)).sort((x,y)=>pri(x.kind)+(x.dist>150?5:0)-pri(y.kind)-(y.dist>150?5:0)||x.dist-y.dist)[0]
      if(c)return c.name
    }
  }
  const sections=[],sprints=[],seen=new Set()
  for(let s=0;s<ns;s++){
    const a=s*STAGE,b=(s+1)*STAGE
    let nm=sightName(a,b)||`${cfg.label} km ${(a/1000).toFixed(1)}`
    if(seen.has(nm))nm+=' '+(s+1);seen.add(nm)
    const town=placeName(a,800)
    sections.push({name:town&&!sections.some(x=>x.name===town)?town:nm,label:`${cfg.label} · km ${(a/1000).toFixed(1)}–${(b/1000).toFixed(1)}`,start:a})
    // keep finish lines off bridges
    let f=b;for(const [x,y] of bridges)if(f>x-30&&f<y+30)f=x-40
    sprints.push([nm,a,s===ns-1?LENGTH:f])
  }
  for(let s=1;s<sprints.length;s++)sprints[s][1]=sprints[s-1][2]
  if(cfg.lookout&&sprints.length>1){
    // move the nearest sprint boundary to the lookout, spread the others
    // evenly on each side, and keep finish lines off bridges
    const {d:look,name}=cfg.lookout,n=sprints.length
    let k=1;for(let s=1;s<n;s++)if(Math.abs(sprints[s][1]-look)<Math.abs(sprints[k][1]-look))k=s
    const at=s=>{let f=Math.round(s<=k?look*s/k:look+(LENGTH-look)*(s-k)/(n-k));if(s!==k)for(const [x,y] of bridges)if(f>x-30&&f<y+30)f=x-40;return f}
    for(let s=0;s<n;s++){sprints[s][1]=s?at(s):0;sprints[s][2]=s===n-1?LENGTH:at(s+1)}
    sprints[k][0]=name
  }
  // Estimated par (s): corner speed from curvature at 8.5 m/s² lateral,
  // 52 m/s cap, 6 m/s² acceleration and 9 m/s² braking between corners,
  // plus a standing start. Replace with tools/racer.js times when measured.
  const vmax=new Float64Array(L+1)
  for(let i=0;i<=L;i++){const a=Math.max(0,i-12),b=Math.min(L,i+12),k=Math.abs(head[b]-head[a])/(b-a||1);vmax[i]=Math.min(52,Math.sqrt(8.5/Math.max(k,1e-4)))}
  const par=(a,b)=>{const v=new Float64Array(b-a+1);v[0]=0;for(let i=1;i<v.length;i++)v[i]=Math.min(vmax[a+i],Math.sqrt(v[i-1]**2+12));for(let i=v.length-2;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+18));let t=0;for(let i=1;i<v.length;i++)t+=2/(v[i]+v[i-1]+1e-3);return +(t*1.04).toFixed(1)}
  sprints.forEach(s=>s.push(par(s[1],s[2])))
  // ---- scenic sprints: the most scenic ~1 minute stretches (estimated par
  // 52-65 s), 3-4 per route, not overlapping. Each 25 m station scores what
  // a driver sees in the 2 m DEM: open water in sight (cover grid, line of
  // sight over 9 bearings to 2.5 km), relief (highest horizon angle), roadside
  // waterfalls / overlooks and peaks in sight ahead; the window adds the
  // twistiness and loses for town streets.
  const scenic=[];{
    const zDem=(x,y)=>D.sample(x,y)??0,isWater=(x,y)=>{const [gx,gz]=toGame(x-E0,y-N0),i=Math.floor((gx-cover.x0)/cover.step),j=Math.floor((gz-cover.z0)/cover.step);return i>=0&&j>=0&&i<cover.w&&j<cover.h&&(cover.data[j*cover.w+i]&15)===4}
    const st=[]
    for(let i=0;i<=L;i+=25){
      const h=Math.atan2(E[Math.min(L,i+1)]-E[Math.max(0,i-1)],N[Math.min(L,i+1)]-N[Math.max(0,i-1)]),eye=zDem(E[i],N[i])+1.2
      let water=0,relief=0
      for(let k=-4;k<=4;k++){const b=h+k*20*Math.PI/180,w=1-Math.abs(k)*.08,sb=Math.sin(b),cb=Math.cos(b);let mx=-1e9
        for(let s=30;s<2500;s+=Math.max(20,s*.05)){const x=E[i]+sb*s,y=N[i]+cb*s,a=(zDem(x,y)-eye)/s;if(a>=mx){mx=a;if(isWater(x,y))water+=w*Math.max(20,s*.05)/1000}}
        relief=Math.max(relief,Math.atan(Math.max(0,mx))*180/Math.PI)}
      let feat=0;for(const f of features){if(/waterfall/.test(f.type)&&Math.abs(f.d-i)<150&&Math.abs(f.l)<250)feat+=2;else if(f.type==='overlook'&&Math.abs(f.d-i)<100)feat+=1.5;else if(f.type==='peak'&&f.visible?.some(([a,b])=>i>=a&&i<=b)&&Math.abs(f.relative)<60)feat+=.6}
      st.push({d:i,s:Math.min(3,water)*1.6+Math.min(25,relief)/10+Math.min(3,feat)})
    }
    const town=d=>towns.some(([a,b])=>d>a&&d<b),cand=[]
    for(let a=0;a<L-600;a+=100){
      if(bridges.some(([x,y])=>a>x-30&&a<y+30))continue
      let b=a+400;while(b<L&&par(a,b)<52)b+=25;if(b>=L||par(a,b)>65)continue
      while(bridges.some(([x,y])=>b>x-30&&b<y+30))b+=25;if(b>L)continue
      const ss=st.filter(q=>q.d>=a&&q.d<=b),m=ss.reduce((q,v)=>q+v.s,0)/Math.max(1,ss.length)
      let tw=0;for(let i=a+12;i<b-12;i+=10)tw+=Math.abs(head[i+12]-head[i-12]);tw/=Math.max(1,(b-a)/10)
      const tn=ss.filter(q=>town(q.d)).length/Math.max(1,ss.length)
      cand.push({a,b,score:m+Math.min(1.5,tw*12)-1.5*tn})
    }
    cand.sort((x,y)=>y.score-x.score)
    const kept=[...seen];seen.clear()
    const want=Math.max(3,Math.min(4,Math.round(L/3000)))
    for(const c of cand){if(scenic.length>=want)break;if(scenic.some(s=>c.a<s.finish+50&&c.b>s.start-50))continue
      let nm=sightName(c.a-200,c.b+200)||placeName((c.a+c.b)/2)||`${cfg.label} km ${(c.a/1000).toFixed(1)}`
      if(scenic.some(s=>s.name===nm))nm=placeName((c.a+c.b)/2,600)&&!scenic.some(s=>s.name===placeName((c.a+c.b)/2,600))?placeName((c.a+c.b)/2,600):nm+' '+(scenic.length+1)
      seen.add(nm);scenic.push({name:nm,start:c.a,finish:c.b,par:par(c.a,c.b),score:+c.score.toFixed(2)})}
    if(cfg.lookout)for(const s of scenic)if(cfg.lookout.d>s.start&&cfg.lookout.d<s.finish)s.name=cfg.lookout.name
    scenic.sort((x,y)=>x.start-y.start);seen.clear();for(const k of kept)seen.add(k)
  }
  const finishName=placeName(LENGTH,1500)||sprints.at(-1)[0]
  const report={id,title:r.title,length:L,LENGTH,STAGE,routeWays:used.length,routeNodes:nodes.length,snap:snap.map(v=>+v.toFixed(1)),
    centreline:{benchSnap,maxDev:+maxDev.toFixed(2),meanDev:+(sumDev/nodes.length).toFixed(2),minRadius:+minR.toFixed(1),minRadiusAt:minRd,rawMinRadius:+rawR.toFixed(1)},
    water:level,elevation:{datum,min:+Math.min(...Y0).toFixed(1),max:+Math.max(...Y0).toFixed(1),climb:+(Y0[L]-Y0[0]).toFixed(1),
      totalAscent:+(()=>{let s=0;for(let i=10;i<=L;i+=10)s+=Math.max(0,Y0[i]-Y0[i-10]);return s})().toFixed(1),maxGrade:+(maxGrade*100).toFixed(1),maxSmoothingError:+maxErr.toFixed(2)},
    dem:{fineTiles:D.index.fine.length,coarseTiles:D.index.coarse.length,samples:{...D.hits}},
    bridges,towns,creeks,forests:forests.length,cover:cover.stats,waterBodies:W.stats,buildings:buildings.length,named:named.length,sections,sprints,finishName}
  const data={id,title:r.title,style:cfg.style,shield:cfg.shield,walls:!!cfg.walls,treeline:cfg.treeline??null,water:level!=null?+level.toFixed(2):null,origin:{E:E0,N:N0,crs:'EPSG:26918',bearing:+(rot*180/Math.PI).toFixed(3)},rot,datum,pre:PRE,length:L,LENGTH,STAGE,
    X:b64(X),Z:b64(Z),Y:b64(Y),bank:b64(bank),bankSource:`lidar cross-slope, ${(100*bankKept/X.length).toFixed(0)}% of metres measured, 60 m smoothing`,
    grid:{d0,dStep:GRID.dStep,l0:GRID.l0,lStep:GRID.lStep,nl:GRID.nl,nd,data:b64(Int16Array.from(grid,v=>Math.round((v-datum)*10)))},
    far:{x0:fx0,z0:fz0,step:FAR_STEP,w:fw,h:fh,data:b64(far)},
    cover:{x0:cover.x0,z0:cover.z0,step:cover.step,w:cover.w,h:cover.h,classes:['wood','lawn','field','rock','water','wetland','paved','alpine'],data:b64(cover.data),conifer:b64(cover.conifer),source:cover.nlcd?'OSM + NLCD 2021':'OSM + DEM'},
    // lidar bench: median road-level width each side of the centreline
    // (pavement + shoulder, to where the ground departs 0.45 m), for the road
    // width. OSM has no width tags on these routes.
    road:{bench:roadBench,benchWidth:roadBench.left+roadBench.right,lanes:2,source:'USGS 3DEP 2 m, every 5 m'},
    features,scenic,bridges,towns,creeks,forests,sections,sprints:sprints.map(([name,a,b,par])=>({name,start:a,finish:b,par})),finishName,
    lakes:W.lakes.map(k=>({...k,level:+(k.level-datum).toFixed(2)})),
    rivers:W.rivers.map(r=>({...r,pts:r.pts.map(([x,y,z,...q])=>[x,+(y-datum).toFixed(2),z,...q])})),
    falls:W.falls.map(f=>({...f,top:+(f.top-datum).toFixed(1),bottom:+(f.bottom-datum).toFixed(1)})),
    footprints,stubs,pads,poles,
    skyline:Object.fromEntries(['inner','outer'].map(k=>{const g=sky[k];return [k,{x0:g.x0,z0:g.z0,step:g.step,w:g.w,h:g.h,data:b64(g.data)}]})),
    landmarks:named.filter(p=>p.dist<600).map(({name,kind,d,l})=>({name,kind,d,l})),buildings}
  await mkdir('public/real',{recursive:true})
  data.source='Generated by tools/real-route.mjs from OpenStreetMap (ODbL, © OpenStreetMap contributors) and USGS 3DEP elevation (public domain).'
  await writeFile(`public/real/${id}.json`,JSON.stringify(data))
  // debugging aids for the verification tools
  await writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,1))
  await writeFile(path.join(dir,'centre.json'),JSON.stringify({E0,N0,rot,datum,raw:nodes.map(([x,y])=>[+(x-E0).toFixed(2),+(y-N0).toFixed(2)]),alt:Array.from(alt.filter((_,i)=>i%5===0),v=>+v.toFixed(2))}))
  console.log(JSON.stringify({id,L,LENGTH,STAGE,dev:report.centreline,elev:report.elevation,bridges,towns:towns.length,creeks:creeks.length,skyline:{inner:[sky.inner.w,sky.inner.h,sky.inner.none],outer:[sky.outer.w,sky.outer.h,sky.outer.none]},footprints:footprints.length,stubs:stubs.length,pads:pads.length,poleLines:poles.length,cover:cover.stats,waterBodies:W.stats,buildings:buildings.length,sprints,dem:report.dem.samples}))
}

if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve('tools/real-route.mjs')){
  const want=process.argv[2]==='all'?Object.keys(config):[process.argv[2]||'ny23a']
  for(const id of want){try{await build(id)}catch(e){console.log('FAILED',id,e.stack.split('\n').slice(0,3).join(' | '))}}
}
