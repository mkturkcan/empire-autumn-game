import {Vector3, MathUtils} from 'three'
import {base64} from './base64.js'
import {frei} from './frei.js'
export const {clamp,lerp}=MathUtils
export const mix=lerp
export const TAU=Math.PI*2
// Real roads: ?route=<id> (or globalThis.__route in node) loads the survey
// data written by tools/real-route.mjs (OpenStreetMap, USGS 3DEP). Without
// it, or with ?route=strada, the original fictional road is built.
// The data (public/real/<id>.json) is read synchronously, because every
// module builds its tables from this one at import time. The scenery worker
// is told its route and the data address through its name
// ('route=<id>@<url>').
const inWorker=typeof WorkerGlobalScope!=='undefined'
const [workerRoute,workerURL]=inWorker&&/^route=/.test(globalThis.name||'')?globalThis.name.slice(6).split('@'):[]
// A plain page load drives the default real road. Staging (?test=1) and
// diagnostics pages, node (tests, tools) and ?route=strada get the
// original fictional road.
export const defaultRoute='ny23a'
const params=!inWorker&&typeof location!=='undefined'?new URLSearchParams(location.search):null
const staging=!!params&&(params.has('test')||params.has('diagnostics'))
const routeId=globalThis.__route??workerRoute??(params?params.get('route')??(staging?null:defaultRoute):null)
// (__strade: the itch.io edition has fetched it before, src/avvio.js)
export const realURL=id=>workerURL??globalThis.__strade?.[id]??new URL('real/'+id+'.json',location.href).href
function readRoute(id){
  try{
    if(typeof XMLHttpRequest!=='undefined'){
      const x=new XMLHttpRequest()
      x.open('GET',realURL(id),false);x.send()
      if(x.status&&x.status!==200)throw Error('HTTP '+x.status)
      const road=JSON.parse(x.responseText);x.abort() // (four megabytes of text: gone now, not when the browser finds the time)
      return road
    }
    const fs=globalThis.process?.getBuiltinModule?.('node:fs')
    return JSON.parse(fs.readFileSync(globalThis.process.cwd()+'/public/real/'+id+'.json','utf8'))
  }catch(e){console.warn('Route '+id+' is unavailable; using the fictional road.',e);return null}
}
export const real=routeId&&routeId!=='strada'?readRoute(routeId):null
export const routeName=real?real.id:'strada'
// Saved times, ghosts and bookmarks are kept per road (fictional keys unchanged).
export const storeKey=k=>real?k+'@'+real.id:k
// Surveyed real roads, in menu order; each loads with ?route=<id>.
export const roadList=[
  ['ny23a','NY-23A Kaaterskill Clove'],
  ['whiteface','Whiteface Veterans Memorial Highway'],
  ['ny86','NY-86 Wilmington Notch'],
  ['ny9n','NY-9N Lake Shore Drive, Bolton Landing'],
  ['ny73','NY-73 Cascade Lakes'],
  ['ny218','NY-218 Storm King Highway'],
  ['strada','Empire Autumn grand tour (fictional)']
]
// Lateral scale of the paved strip: the lidar bench (road.benchWidth) puts
// Storm King and Whiteface 2-3 m narrower than the generic 14 m state
// highway. Road, lines, rails and contact all scale; 1 on the fictional road.
const bench=real?.road?.benchWidth
export const SPAN=bench?Math.min(1,Math.max(.78,(bench-2.6)/11.4)):1
export const LENGTH=real?real.LENGTH:24000, STAGE=real?real.STAGE:4000, CHUNK=80, PAVE=4.25*SPAN, RAIL=4.68*SPAN
// Mapped pull-offs and overlooks (features[].pave, lidar): a widened apron
// on one side, extra metres beyond the pavement edge, tapered over 12 m.
export const pullOffs=real?(real.features||[]).filter(f=>f.pave).map(f=>({...f.pave,name:f.name,type:f.type,
  extra:clamp(f.pave.width-((f.pave.side>0?real.road?.bench?.right:real.road?.bench?.left)??7),2.5,7)})):[]
// Mapped parking lots beside the road, by side: their width per metre, see
// pianta() below. They take the place of a pull-off in the same spot.
const lotti={1:[],'-1':[]}
export function apron(d,side){
  for(const q of lotti[side]||[]){const t=d-q.d0,i=t|0;if(t>=0&&i<q.w.length-1)return q.w[i]+(q.w[i+1]-q.w[i])*(t-i)}
  let w=0
  for(const p of pullOffs)if(p.side===side&&d>p.d0-12&&d<p.d1+12)w=Math.max(w,p.extra*smooth(p.d0-12,p.d0,d)*(1-smooth(p.d1,p.d1+12,d)))
  return w
}
const fictional={sections:[
  {name:'Lake George',label:'NY-9N, Lake Shore Drive',start:0},
  {name:'Kaaterskill Clove',label:'NY-23A, Catskills',start:4000},
  {name:'Lake Placid',label:'NY-86, Olympic village & marina',start:8000},
  {name:'Wilmington Notch',label:'NY-86, Ausable River gorge',start:12000},
  {name:'Whiteface',label:'Veterans Memorial Highway',start:16000},
  {name:'Champlain Shore',label:'NY-22, Lakes to Locks Passage',start:20000}
]}
// (where the survey has an odd or a clipped name, the one people use on the spot)
const detto={'Fish Pt.':'Fish Point','Flume Falls':'Wilmington','The Flume Fall':'The Flume','High Falls (Main)':'High Falls Gorge','Bear Cubby':'Cascade Brook','Balanced Boulders':'Cascade Lakes','Cornwall Landing':'Cornwall-on-Hudson','Lake George at Bolton':'Bolton'}
export const sections=real?real.sections.map(s=>({...s,name:detto[s.name]??s.name})):fictional.sections
export const finishName=real?real.finishName:'Split Rock Light'
// Roughly one-minute sprints, two per region. Mid-region lines avoid the
// bridge decks at 5.9 and 17.8–18.1 km so the finish arch stands on ground.
// par: seconds for a clean, committed standing-start run in the Corsa 6S in
// the dry, measured with tools/racer.js (node tools/autodrive.mjs replays it
// in the browser). Medal targets are derived from it.
// Real roads present the hand-picked scenic sprints (gaps between them are
// only driven in the whole-road modes); the even cuts stay as fallback.
export const sprints=real?(real.scenic||real.sprints).map((c,index)=>({index,name:detto[c.name]??c.name,region:Math.min(sections.length-1,Math.floor(c.start/STAGE)),start:c.start,finish:Math.min(c.finish,LENGTH),par:c.par})):[
  ['Lake Shore Drive',0,0,2000,51.5],['Bolton Landing',0,2000,4000,52.7],
  ['Fawn’s Leap',1,4000,5800,50.5],['Horseshoe Bend',1,5800,8000,63.6],
  ['Mirror Lake',2,8000,10000,52.6],['Olympic Run',2,10000,12000,50.9],
  ['High Falls',3,12000,14000,56.3],['Ausable Gorge',3,14000,16000,57.9],
  ['Toll House Climb',4,16000,17760,58.2],['Castle Summit',4,17760,20000,76.3],
  ['Palisades',5,20000,22000,49.8],['Split Rock Dash',5,22000,24000,56.2]
].map(([name,region,start,finish,par],index)=>({index,name,region,start,finish,par}))
export const tunnels=real?[]:[[1472,1648],[5352,5512],[7112,7352],[10400,10560],[12912,13128],[14800,14944],[16312,16720],[19040,19144],[21136,21336],[22960,23152]]
export const bridges=real?real.bridges:[[712,1032],[2896,3128],[5896,6080],[8936,9312],[11304,11576],[14104,14456],[17832,18144],[19712,19928],[20600,20976],[22520,22704],[23592,23792]]
export const towns=real?real.towns:[[2096,2392],[3248,3520],[7792,8544],[9632,9920],[10720,11112],[12128,12400],[15304,15648],[18640,18840],[21456,21920],[23232,23472]]
// This creek channel and its water mesh belong to the fictional road only.
// The brooks and rivers of the real roads are drawn by torrente.js.
export const creeks=real?[]:[[3720,4676],[4968,5264]]
export const forests=real?real.forests:[[185,593],[1100,1440],[1730,1920],[2512,2776],[3696,5312],[5528,5856],[6224,7056],[7384,7624],[9440,9592],[11592,11960],[12600,12880],[13296,13904],[15016,15208],[15920,16200],[18360,18592],[19360,19648],[22064,22416]]
export const ranges=(d,arr,pad=0)=>{
  for(let i=0;i<arr.length;i++){
    const a=arr[i]
    if(d<a[0]-pad)return null
    if(d<=a[1]+pad)return a
  }
  return null
}
export function smooth(a,b,x){
  const f=clamp((x-a)/(b-a),0,1)
  return f*f*(3-2*f)
}
export function blend(d,list,pad){
  const m=ranges(d,list,pad)
  return m?smooth(-pad,0,Math.min(d-m[0],m[1]-d)):0
}
// The same over all ranges at once, for values that must not jump while driving:
// where two ranges lie closer together than their fades, blend() runs down to
// the end of the first and starts inside the second (NY-86 at 11.66 km).
export function blendAll(d,list,pad){
  let f=0
  for(const m of list)if(d>m[0]-pad&&d<m[1]+pad)f=Math.max(f,smooth(-pad,0,Math.min(d-m[0],m[1]-d)))
  return f
}
export function random(seed){
  let x=seed|0
  return ()=>{
    x=x+0x6d2b79f5|0
    let t=Math.imul(x^x>>>15,1|x)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
function hash(i){
  let k=Math.imul(i^0x51b7028f,0x68e31da4)
  k=Math.imul(k^(k>>>14),0x1b56c4e9)
  return ((k^k>>>13)>>>0)/2147483648-1
}
export function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z),fx=smooth(0,1,x-i),fz=smooth(0,1,z-j)
  const k=i+j*9311
  return mix(mix(hash(k),hash(k+1),fx),mix(hash(k+9311),hash(k+9312),fx),fz)
}
export const stageAt=d=>clamp(Math.floor(d/STAGE),0,sections.length-1)
// Scenery look (the fictional road's six regions) used by the scatter.
// On Whiteface the subalpine look begins at the real 1150 m contour.
export const regionStyle=d=>real?(real.style===4&&altitude(d)+real.datum<1150?3:real.style):stageAt(d)
export function timeStr(t){
  if(!(t>=0)||!Number.isFinite(t))return '–:––.–––'
  const ms=Math.floor(t*1000+1e-6)
  return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
// All world queries share the same arc length table. Positive offset is the uphill shoulder.
const pad=1600, size=LENGTH+pad*2+10
const X=new Float64Array(size), Z=new Float64Array(size), Y=new Float64Array(size),
      A=new Float64Array(size), K=new Float64Array(size), S=new Float64Array(size), B=new Float64Array(size)
const elevation=[
  [-1700,48],[-200,68],[0,62],[181,55],[530,61],[1130,85],[1600,67],[2270,34],[2690,25],[2970,39],[3500,20],[4040,38],
  [4700,71],[4960,68],[5540,95],[5910,121],[6400,99],[6760,103],[7350,57],[7800,26],[8400,11],[8750,24],[9170,29],[9610,18],[10106,36],[10740,62],[11060,65],[11450,88],[11720,79],[12410,117],
  [13190,174],[13600,185],[14180,217],[14600,198],[15500,267],[15940,289],[16380,322],[16700,338],[17440,354],[18000,326],[18300,301],[18880,278],[19400,242],[19770,214],[20100,222],[20600,184],[21030,163],[21440,135],[22040,119],[22540,83],[23010,75],[23400,47],[23870,58],[24180,65],[25700,72]
]
function sampleSpline(points,d,i){
  const [a,y]=points[i], [b,t]=points[i+1], [c,r]=points[Math.max(0,i-1)], [e,q]=points[Math.min(i+2,points.length-1)]
  const f=(d-a)/(b-a)
  const m0=(t-r)*(b-a)/(b-c),m1=(q-y)*(b-a)/(e-a)
  return mix(y,t,f*f*(3-2*f))+f*(1-f)*((1-f)*m0-f*m1)
}
const initHeading=[[-1700,0],[-440,-.16],[-189,.31],[-76,-.028],[-12,-.009],[5,.007],[73,.395],[105,.48],[190,-.281],[235,-.336],[317,.385],[376,.416],[468,-.174],[552,-.465],[661,.199],[721,.192],[851,-.354],[999,-.196]]
const decode=(s,T)=>new T(base64(s).buffer)
function buildReal(){
  const rx=decode(real.X,Float32Array),rz=decode(real.Z,Float32Array),ry=decode(real.Y,Float32Array),n=rx.length,last=n-1
  const end=(j,k)=>Math.atan2(rx[j]-rx[k],-(rz[j]-rz[k]))
  const a0=end(5,0),a1=end(last,last-5)
  for(let i=0;i<size;i++){
    const j=i-pad+real.pre
    if(j<0){X[i]=rx[0]+Math.sin(a0)*j;Z[i]=rz[0]-Math.cos(a0)*j;Y[i]=ry[0]}
    else if(j>last){X[i]=rx[last]+Math.sin(a1)*(j-last);Z[i]=rz[last]-Math.cos(a1)*(j-last);Y[i]=ry[last]}
    else{X[i]=rx[j];Z[i]=rz[j];Y[i]=ry[j]}
    Y[i]-=real.datum
  }
  for(let i=0;i<size;i++){
    const p=Math.max(0,i-1),q=Math.min(size-1,i+1)
    let a=Math.atan2(X[q]-X[p],-(Z[q]-Z[p]))
    if(i)a+=Math.round((A[i-1]-a)/TAU)*TAU
    A[i]=a
  }
}
function buildPath(){
  if(real)return buildReal()
  const nodes=initHeading.slice()
  const rng=random(0xd66e21)
  let d=999,a=-.196
  while(d<LENGTH+pad+20){
    const sec=stageAt(d)
    const twist=[.9,.93,.84,1.04,1.16,.90][sec]
    const b=rng()>.73?a*.48+(rng()-.5)*.51:-Math.sign(a||1)*(.15+rng()*.57)*twist
    const span=Math.max(Math.abs(a-b)*[118,107,132,100,86,111][sec],(74+rng()**2*125)/twist)
    d+=span
    nodes.push([d,b]);a=b
    if(rng()<.21){
      d+=28+26*rng()
      a*=.945; nodes.push([d,a])
    }
  }
  let gi=0,hi=0
  for(let i=0;i<size;i++){
    const d=i-pad
    while(d>nodes[gi+1][0])gi++
    while(d>elevation[hi+1][0])hi++
    A[i]=sampleSpline(nodes,d,gi)
    Y[i]=sampleSpline(elevation,d,hi)+1.55*Math.sin(.019*d+.16)+.8*Math.sin(.0083*d+.51)+.117*Math.sin(d*.047)
    if(i>0){
      const theta=(A[i-1]+A[i])*.5
      const len=Math.sqrt(1-(Y[i]-Y[i-1])**2)
      X[i]=X[i-1]+Math.sin(theta)*len;Z[i]=Z[i-1]-Math.cos(theta)*len
    }
  }
  for(let i=1;i<size-1;i++){
    S[i]=(Y[i+1]-Y[i-1])*.5
    K[i]=(A[i+1]-A[i-1])*.5
    B[i]=clamp((A[Math.min(size-1,i+15)]-A[Math.max(0,i-15)])*-.114,-.065,.065)
  }
  const ox=X[pad],oz=Z[pad]
  for(let i=0;i<size;i++){X[i]-=ox;Z[i]-=oz}
}
buildPath()
// Real routes: bank is the surveyed cross-slope (tools/real-route.mjs,
// lidar, smoothed) where baked; else styled from the curvature.
const realBank=real?.bank?decode(real.bank,Float32Array):null
if(real)for(let i=1;i<size-1;i++){
  S[i]=(Y[i+1]-Y[i-1])*.5
  K[i]=(A[Math.min(size-1,i+3)]-A[Math.max(0,i-3)])/6
  const j=i-pad+real.pre
  B[i]=realBank&&j>=0&&j<realBank.length?realBank[j]:clamp((A[Math.min(size-1,i+15)]-A[Math.max(0,i-15)])*-.114,-.065,.065)
}
const get=(data,d)=>{const a=clamp(d+pad,1,size-3),i=Math.floor(a);return mix(data[i],data[i+1],a-i)}
export const heading=d=>get(A,d), grade=d=>get(S,d), altitude=d=>get(Y,d), curve=d=>get(K,d), bank=d=>get(B,d)
export function roadPoint(d,l=0,h=0,target=new Vector3()){
  const a=heading(d)
  return target.set(get(X,d)+l*Math.cos(a),get(Y,d)+h+l*bank(d),get(Z,d)+l*Math.sin(a))
}
export function direction(d,target=new Vector3()){
  const a=heading(d)
  return target.set(Math.sin(a),grade(d),-Math.cos(a)).normalize()
}
export function sidePoint(d,l,h=0,target=new Vector3()){
  const limited=clamp(l,-32,32)
  roadPoint(d,limited,h,target)
  target.x+=l-limited
  return target
}
export const creekExtent=d=>blend(d,creeks,31)
export const creekWidth=d=>10.84+1.38*noise(d*.034,932)+.516*noise(d*.093,388)
// Sample the longitudinal profile through a monotone warp. Closely
// spaced contours form little pools and rapids without reversing the flow.
export const creekHead=d=>altitude(d+1.538*Math.sin(.45*d)+.171*Math.sin(1.34*d))-.388+bank(d)*5.25
// Uneven banks left by the plough. Their height also controls the snow
// coverage in the ground material. Keep the kerbs and bridge joints clear.
export function drift(d,l){
  if(real)return 0
  if(d<16732||d>18344)return 0
  const width=Math.abs(l)
  if(width<4.53||width>8.38)return 0
  const verge=smooth(4.53,5.25,width)*(1-smooth(5.41,8.38,width))
  const line=smooth(16732,16926,d)*(1-smooth(17980,18344,d))*(1-blend(d,bridges,35))
  const pile=noise(d*.056,Math.sign(l)*8+.047*width)+.313*noise(d*.311,l*.651)
  return (.023+.287*smooth(-.223,.794,pile))*line*verge
}
// Real terrain: the 3DEP grid sampled in road coordinates at exactly the
// world points sidePoint() maps to, blended into the road profile over the
// verge; past the grid, the coarse world grid.
const realGrid=real&&{...real.grid,v:decode(real.grid.data,Int16Array)}
const realFar=real&&{...real.far,v:decode(real.far.data,Int16Array)}
// On open water a lone sample a hand above the level draws as a six-sided
// plate, a one-sample spit or causeway as blades: the water gets them.
if(real?.water!=null)for(const [v,W,k] of [[realFar.v,realFar.w,.25],[realGrid.v,realGrid.nl,.1]]){
  const o=v.slice()
  for(let i=W+1;i<v.length-W-1;i++){
    if(o[i]*k<-1||o[i]*k>3.2)continue
    let n=0;for(const q of [-W-1,-W,-W+1,-1,1,W-1,W,W+1])if(o[i+q]*k<-1)n++
    if(n>5)v[i]=-1.6/k
  }
  frei(o)
  if(v!==realFar.v)continue
  // So does a flat of a few samples far from any shore: noise on Lake George
  // (its islands stand higher), mud under the tide on the Hudson.
  const seen=new Uint8Array(v.length),low=real.id==='ny218'?3:1
  for(let i=W+1;i<v.length-W-1;i++){
    if(seen[i]||v[i]*k<-1)continue
    const group=[i];let top=-9;seen[i]=1
    for(let j=0;j<group.length;j++){
      const p=group[j];top=Math.max(top,v[p]*k)
      for(const q of [-W,-1,1,W])if(v[p+q]*k>=-1&&!seen[p+q]){seen[p+q]=1;group.push(p+q)}
    }
    // (up to a hectare, if it hardly rises: the far ground draws this grid now)
    if(group.length<9&&top<low||group.length<26&&top<(real.id==='ny218'?3.5:.6))for(const p of group)v[p]=-1.6/k
  }
  frei(seen)
}
// The other way round: cells at sea level up on a hillside, where the survey
// had no return (a pond, a wet roof). Shafts up to 190 m deep beside Storm
// King; they take the height of their rim.
if(real?.water!=null)for(const [v,W,k] of [[realFar.v,realFar.w,.25],[realGrid.v,realGrid.nl,.1]]){
  const seen=new Uint8Array(v.length),n=v.length
  for(let i=0;i<n;i++){
    if(seen[i]||v[i]*k>-3.4)continue
    const group=[i],rim=[];seen[i]=1
    for(let j=0;j<group.length;j++){
      const p=group[j],c=p%W
      for(const q of [c?p-1:-1,c<W-1?p+1:-1,p-W,p+W]){
        if(q<0||q>=n)continue
        if(v[q]*k>-3.4)rim.push(v[q])
        else if(!seen[q]){seen[q]=1;group.push(q)}
      }
    }
    if(!rim.length||group.length>900)continue
    let low=1e9,sum=0
    for(const y of rim){low=Math.min(low,y);sum+=y}
    if(low*k>8)for(const p of group)v[p]=Math.round(sum/rim.length)
  }
  frei(seen)
}
// The far hills (real-far.js, lontano.js) decode their own grid of the survey:
// the same flats go from there before they read it.
if(real?.water!=null&&real.skyline?.inner){
  const g=real.skyline.inner,v=decode(g.data,Int16Array),W=g.w,seen=new Uint8Array(v.length),low=real.id==='ny218'?35:6
  for(let i=W+1;i<v.length-W-1;i++){
    if(seen[i]||v[i]<3)continue
    const group=[i];let top=0;seen[i]=1
    for(let j=0;j<group.length;j++){const p=group[j];top=Math.max(top,v[p]);for(const q of [-W,-1,1,W])if(v[p+q]>=3&&!seen[p+q]){seen[p+q]=1;group.push(p+q)}}
    if(group.length<4&&top<low)for(const p of group)v[p]=-16
  }
  const b=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192))
  g.data=btoa(s)
}
// Land cover (tools/real-cover.mjs): one byte per 10 m world cell, class in
// the low nibble (0 wood, 1 lawn, 2 field, 3 rock, 4 water, 5 wetland,
// 6 paved, 7 alpine), canopy density 0..15 in the high nibble.
export const realCover=real?.cover?{...real.cover,v:decode(real.cover.data,Uint8Array)}:null
export function landCover(x,z){
  const c=realCover
  if(!c)return 0xf0
  const i=Math.floor((x-c.x0)/c.step),j=Math.floor((z-c.z0)/c.step)
  return i<0||j<0||i>=c.w||j>=c.h?0xc0:c.v[j*c.w+i]
}
// Elevation above sea level (m) of the ground at (d,l), real routes; the
// fictional road reports its own heights. For vegetation and ground by
// altitude (krummholz, alpine slabs): see also alpine(y) below.
export const elevationAt=(d,l)=>terrainHeight(d,l)+(real?.datum??0)
// 0 below the treeline band, 1 at and above the mapped treeline (Whiteface
// 1,350 m): from a ground height y in game metres.
export const alpine=y=>real?.treeline?clamp((y+real.datum-(real.treeline-110))/110,0,1):0
// Tree canopy density 0..1 at a world point (1 on the fictional road).
export const canopy=(x,z)=>(landCover(x,z)>>4)/15
// Conifer share of the canopy 0..1 at a world point, from NLCD 2021 forest
// type (deciduous / evergreen / mixed, 90 m blend). For tree species:
// pick a conifer where siteHash < conifer(x,z). -1 on the fictional road
// and where no NLCD is baked (keep the route's own species mix there).
const coniferGrid=real?.cover?.conifer?decode(real.cover.conifer,Uint8Array):null
export function conifer(x,z){
  const c=realCover
  if(!c||!coniferGrid)return -1
  const i=Math.floor((x-c.x0)/c.step),j=Math.floor((z-c.z0)/c.step)
  return i<0||j<0||i>=c.w||j>=c.h?-1:coniferGrid[j*c.w+i]/255
}
export function farHeight(x,z){
  const f=realFar,u=clamp((x-f.x0)/f.step,0,f.w-1.001),w=clamp((z-f.z0)/f.step,0,f.h-1.001),i=Math.floor(u),j=Math.floor(w),s=u-i,t=w-j,v=f.v,W=f.w
  return mix(mix(v[j*W+i],v[j*W+i+1],s),mix(v[(j+1)*W+i],v[(j+1)*W+i+1],s),t)*.25
}
// Where the road doubles back (hairpins, the Bastion Falls horseshoe) the
// ground laid out from one leg reaches the other. Road samples every 2 m in
// a 16 m hash find the nearest pavement belonging to another part of the road.
const roadHash=real&&(()=>{
  const m=new Map(),p=new Vector3()
  for(let d=0;d<=real.length;d+=2){roadPoint(d,0,0,p);const k=Math.floor(p.x/16)*4096+Math.floor(p.z/16);if(!m.has(k))m.set(k,[]);m.get(k).push(d,p.x,p.y,p.z)}
  return m
})()
export function otherRoad(x,z,d,skip=15,reach=16){
  let best=1e9,y=0,at=0
  if(!roadHash)return {dist:best,y,d:at}
  const cx=Math.floor(x/16),cz=Math.floor(z/16)
  const n=Math.ceil(reach/16)
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
    const list=roadHash.get((cx+i)*4096+cz+j);if(!list)continue
    for(let k=0;k<list.length;k+=4){
      if(Math.abs(list[k]-d)<skip)continue
      const q=(list[k+1]-x)**2+(list[k+3]-z)**2
      if(q<best){best=q;y=list[k+2];at=list[k]}
    }
  }
  return {dist:Math.sqrt(best),y,d:at}
}
// Clear of every part of the road's pavement and shoulder.
export const offRoad=(x,z,margin=1.5)=>!real||otherRoad(x,z,-1e9,0).dist>PAVE+margin
export function realHeight(d,l){
  const g=realGrid,u=(d-g.d0)/g.dStep,w=(l-g.l0)/g.lStep
  // Past the survey strip on any side the wide grid takes over. Off its ends
  // the last row used to run on: a slab 200 m above the ground at Whiteface.
  if(w<0||w>g.nl-1||u<0||u>g.nd-1){const p=sidePoint(d,l);return farHeight(p.x,p.z)}
  const i=clamp(Math.floor(u),0,g.nd-2),j=Math.min(g.nl-2,Math.floor(w)),s=clamp(u-i,0,1),t=w-j,v=g.v,n=g.nl
  return mix(mix(v[i*n+j],v[i*n+j+1],t),mix(v[(i+1)*n+j],v[(i+1)*n+j+1],t),s)*.1
}
// Parking lots mapped beside the road (real.pads) are pull-offs like those the
// survey shows: paved from the road's edge, level with it, as deep as the
// ground there is level. Their outlines were traced by hand from the air, a
// metre or three off and with a corner every fifteen; here the far side
// becomes one smooth curve w(d) that bends out of the road's edge and back
// into it, together with a pull-off in the same place. Lots that lie apart
// (behind a lawn, on another level, bays on a village street) stay outlines.
function pianta(p){
  const P=[],V=new Vector3(),E=4.585*SPAN,R=p.p;let sum=0
  for(let i=0;i<R.length;i++){
    const a=R[i],b=R[(i+1)%R.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])))
    for(let j=0;j<n;j++){
      const x=a[0]+(b[0]-a[0])*j/n,z=a[2]+(b[2]-a[2])*j/n,q=otherRoad(x,z,-1e9,0,48);if(q.dist>44)return
      let d=q.d,l=0;for(let k=0;k<4;k++){const h=heading(d);roadPoint(d,0,0,V);l=(x-V.x)*Math.cos(h)+(z-V.z)*Math.sin(h);if(k<3)d+=(x-V.x)*Math.sin(h)-(z-V.z)*Math.cos(h)}
      P.push([d,l]);sum+=l
    }
  }
  const side=sum<0?-1:1,here=pullOffs.filter(q=>q.side===side),lo=Math.ceil(Math.min(...P.map(q=>q[0]))),hi=Math.floor(Math.max(...P.map(q=>q[0])))
  const out=Math.max(...P.map(q=>q[1]*side))-PAVE;if(out<1.6||hi-lo<Math.max(6,.8*out))return
  const near=new Map(),far=new Map()
  P.forEach((a,i)=>{const b=P[(i+1)%P.length];for(let k=Math.ceil(Math.min(a[0],b[0]));k<=Math.max(a[0],b[0]);k++){
    const l=side*(a[1]+(b[1]-a[1])*(b[0]===a[0]?0:(k-a[0])/(b[0]-a[0])));near.set(k,Math.min(near.get(k)??99,l));far.set(k,Math.max(far.get(k)??-99,l))}})
  // how far out the survey stays level with the road
  const level=(d,max)=>{let a=0;for(;a<=max;a+=.5){const l=side*(PAVE+a),y=realHeight(d,l)-altitude(d)-bank(d)*l;if(y<-.45-.07*a||y>.25+.05*a)break}return a-.5-(E-PAVE)}
  let d0=lo-16,d1=hi+16;const bays=here.filter(q=>q.d1>lo-14&&q.d0<hi+14)
  for(const q of bays){d0=Math.min(d0,q.d0-14);d1=Math.max(d1,q.d1+14)}
  d0=Math.floor(d0);d1=Math.ceil(d1)
  const n=d1-d0+1,w=new Float32Array(n);let on=0
  for(let i=0;i<n;i++){
    const d=d0+i,bay=apron(d,side),a=near.get(d);if(a==null){w[i]=bay;continue}
    const m=far.get(d)-E,free=level(d,m+E-PAVE),v=a-PAVE<4.7||a-E<bay+2.3?Math.min(m,free):0
    if(v>1.3)on++
    w[i]=Math.max(bay,v>1.3?v:0)
  }
  if(on<Math.min(10,.4*(hi-lo)))return
  // short gaps are closed, slivers dropped
  for(let i=0,j;i<n;i=j){for(j=i;j<n&&w[j]<=0;)j++;if(i&&j<n&&j-i<10)for(let k=i;k<j;k++)w[k]=mix(w[i-1],w[j],(k-i+1)/(j-i+1));for(;j<n&&w[j]>0;)j++}
  for(let i=0,j;i<n;i=j){for(;i<n&&w[i]<=0;)i++;for(j=i;j<n&&w[j]>0;)j++;if(j-i<7||Math.max(...w.subarray(i,j))<1.9)w.fill(0,i,j)}
  const deep=Math.max(...w),passes=Math.round(2*(2.2+.11*deep)**2)
  for(let k=0;k<passes;k++){let a=w[0];for(let i=1;i<n-1;i++){const b=w[i];w[i]=(a+2*b+w[i+1])/4;a=b}}
  for(let i=0;i<n;i++)w[i]=w[i]<.03?0:w[i]
  return {side,d0,d1,w,deep}
}
// The gravel lay-by in front of a farm stand (banco.js) is made the same way.
const soste={ny23a:[[640,1]],ny9n:[[4284,-1]],ny86:[[4333,1]],ny218:[[880,-1]]}
if(real)for(const [d,s] of soste[real.id]||[]){
  const E=4.585*SPAN,q=(e,l)=>{const p=sidePoint(d+e,s*l,0,new Vector3());return [p.x,p.y,p.z]}
  ;(real.pads??=[]).push({surface:'gravel',sosta:1,p:[q(-17,PAVE),q(16,PAVE),q(14.5,E+3.3),q(-15.5,E+3.3)]})
}
if(real)for(const p of real.pads||[]){
  const q=p.p?.length>2&&pianta(p);if(!q)continue
  lotti[q.side].push(q)
  // everybody else reads the corrected outline
  const E=4.585*SPAN,A=[],B=[],V=new Vector3(),at=(d,l)=>{sidePoint(d,l,0,V);return [V.x,V.y,V.z]}
  let a=0,b=q.w.length-1;while(q.w[a]<=0)a++;while(q.w[b]<=0)b--
  for(let i=a;i<=b;i++){A.push(at(q.d0+i,q.side*(PAVE-.1)));B.push(at(q.d0+i,q.side*(E+q.w[i])))}
  p.p=[...A,...B.reverse()];p.striscia={side:q.side,d0:q.d0+a,d1:q.d0+b,deep:q.deep}
}
// How much of a rock wall stands within nine metres of the centreline, 0..1.
const wallAt=new Map()
export function cutWall(d,s){
  const at=k=>{
    const key=k*2+(s>0?1:0);let w=wallAt.get(key)
    if(w===undefined){
      if(wallAt.size>4e4)wallAt.clear()
      const q=2*k,b=realHeight(q,s*6),r=altitude(q)
      wallAt.set(key,w=smooth(1.05,1.6,Math.max((realHeight(q,s*9)-b)/3,Math.min((b-r)/2.7,(realHeight(q,s*12)-r)/8))))
    }
    return w
  }
  const k=Math.floor(d/2),t=d/2-k
  return at(k)*(1-t)+at(k+1)*t
}
export function terrainHeight(d,l){
  if(real){
    // Under a pull-off apron the ground sits just below the gravel bay; at its
    // edge the two meet, and a level verge runs around it before the bank
    // begins, as wide as the columns of the drawn bank stand apart out there
    // (verge-ground.js, cuts), wider where the edge runs slantwise.
    const side=Math.sign(l),ap=pullOffs.length||real.pads?.length?apron(d,side):0,out=PAVE+ap
    const a=Math.max(0,Math.abs(l)-out-(ap>0?((out<9?1.2:out<11?1.7:out<13.4?2.5:out<16.5?3.2:4.1)+Math.min(4,Math.abs(apron(d+1,side)-apron(d-1,side))))*smooth(0,.6,ap):0))
    const road=altitude(d)+bank(d)*clamp(l,-32,32)-.038-(ap>0?.026*smooth(0,1,ap)*smooth(.1,1,PAVE+ap-Math.abs(l))+.01*clamp(Math.abs(l)-PAVE,0,ap):0)
    let h=a<=0?road:mix(road,realHeight(d,l),smooth(0,6,a))
    // Rock at the shoulder (parete.js): the survey cannot draw a corner, it
    // ramps up from the kerb. The ground runs level, with a shallow ditch, to
    // the foot of the wall.
    if(a>0&&a<3.3){const w=cutWall(d,Math.sign(l));if(w>0)h=mix(h,Math.min(h,road-.13*smooth(.3,1.2,a)*(1-smooth(1.7,2.7,a))),w)}
    if(a>6){
      const p=sidePoint(d,l),o=otherRoad(p.x,p.z,d,15,48)
      if(o.dist<PAVE+7)h=mix(h,Math.min(h,o.y-.4),1-smooth(PAVE+1,PAVE+7,o.dist))
      // Nearer to another part of the road than to its own centreline: that part
      // draws this ground itself (rilievo.js, 31 m to each side), so here it waits
      // two metres below. It used to be held down to a gentle rise above the other
      // part. But on every bend some stretch 15 m further on is nearer: the road cut
      // pits of up to 65 m into its own hillside, 5800 points on four roads.
      if(Math.abs(l)<47&&o.dist<Math.abs(l)-2)h-=2*smooth(2,10,Math.abs(l)-o.dist)*(1-smooth(24,30,o.dist))
    }
    return h
  }
  if(l< -32){
    // Continue the road section down to the actual water level. The old
    // profile resumed climbing offshore and was cut off at a constant
    // offset, leaving angular yellow wedges across the mouth of a bay.
    if(l<=-166)return -7
    const edge=terrainHeight(d,-32)
    if(edge<0)return -7
    const wood=blend(d,forests,76)
    const broad=noise(d*.0082,62.59),bay=noise(d*.021,19.36)
    const span=clamp(7+Math.pow(edge,.863)*1.32+wood*18+broad*18+bay*9,13,142)
    const x=-l-32
    const along=noise(d*.052,x*.039)+.47*noise(d*.119,x*.092)
    const f=(x+smooth(0,22,x)*(along*4.32+2.35*noise(d*.155,x*.182)))/span
    const rough=(3.47*along+7.82*broad+4.31*bay+2.64*noise(d*.029,x*.031))*smooth(0,13,x)
    // Shadowed ribs alternate with lower coves. Even in heavily wooded
    // areas the outermost points meet the lake on an irregular contour.
    const rib=1.-Math.abs(noise(.034*d+x*.006,x*.032))
    // Vertical curtains at the end of a gallery used to read as straight
    // triangular ramps across the lake. Interleave a short crest, steeper
    // joint faces and a longer foot of loose stone. The surface still
    // shares its first point with the regularly spaced verge survey.
    const cap=smooth(47,108,edge)
    const fault=noise(d*.031+x*.014,104.31+x*.022)
    const offset=.107*cap*fault+.041*noise(d*.137,x*.053)
    const front=f+offset*smooth(0,.26,f)
    const scar=.221*smooth(-.04,.261,front)+.493*smooth(.192,.424,front)+
               .213*smooth(.373,.767,front)+.073*smooth(.61,.931,front)
    const fall=mix(f,scar,.802*cap*smooth(0,7,x))
    const fluting=(rib-.558)*6.7+noise(d*.162,x*.263)*2.61
    const base=rough*(1.-smooth(.78,1.08,f))
    const shoulder=smooth(0,.157,f)*(1.-smooth(.54,1.,f))
    const y0=edge*(1.-fall)+base+shoulder*(rib*7.9-6.+cap*fluting*1.72)
    return mix(clamp(y0,-7,Math.max(6,edge+3)), -7, smooth(107,134,x))
  }
  const a=Math.max(0,Math.abs(l)-PAVE)
  const rocky=(noise(d/21,l/9)+.55*noise(d/7,l/3)+.2*noise(d/2,l/1.26))*Math.min(3.1,.07+a*.128)
  const viaduct=blend(d,bridges,24)
  const village=blend(d,towns,32)
  const wood=blend(d,forests,76)
  const cliff=blend(d,tunnels,35)
  const gradeBias=bank(d)*clamp(l,-32,32)
  let height
  if(l>0){
    const strength=.87+.31*Math.cos(d*.021)+.56*noise(d/83,15)
    height=.043+Math.max(0,a-.95)*(.78+.36*strength)*Math.max(.16,strength)
    height+=rocky+.14*noise(d*.24,l*.2)
    height+=smooth(.6,10,a)*cliff*11.6
    height=mix(height,Math.max(0,a-14)*1.07+.01+rocky*.16,village)
    if(d>3686&&d<5296&&l<21){
      const ext=creekExtent(d)
      if(ext>0){
        const end=creekWidth(d)
        const channel=smooth(5.03,6.55,l)*(1-smooth(end-1.62,end+.57,l))
        const flood=creekHead(d)-altitude(d)-gradeBias-.44+rocky*.212
        const rise=.113+Math.max(0,l-end)*(.87+strength*.722)+rocky*.678
        const slope=mix(rise,height,smooth(end+2.35,20.,l))
        height=mix(height,mix(slope,flood,channel),ext*smooth(4.93,5.51,l))
      }
    }
  }else{
    const slope=1.09+.35*noise(d*.009,52)
    height=.01-Math.max(0,a-1.11)*slope+rocky
    height=mix(height,Math.max(0,a-1.32)*(.35+noise(d*.019,42)*.32)+rocky*1.29,wood*.98)
    height=mix(height,.01+rocky*.11-Math.max(0,a-14)*1.17,village*.78)
    height=mix(height,Math.max(0,a-.33)*1.41+rocky+11*smooth(.8,8,a),cliff)
  }
  const y=altitude(d)+gradeBias-.038+smooth(0,.84,a)*height+drift(d,l)
  // The cut under a bridge is full width beneath the deck. Farther
  // out, gullies meet it at oblique angles. Keep the abutments fixed.
  const west=smooth(10,32,-l)
  let notch=viaduct
  if(west&&ranges(d,bridges,56)){
    const swale=blend(d,bridges,39+12*noise(d*.038,l*.147))
    notch=mix(viaduct,swale,west)
  }
  let final=mix(y,Math.min(-3,y-51),notch)
  if(l>25){
    const p=sidePoint(d,l)
    const n=noise(p.x*.006,p.z*.006)
    const far=altitude(d)+10+Math.min(126,l*.433)*(.68+.56*n)+noise(d*.019,l*.052)*6
    final=mix(final,far,smooth(25,84,l))
  }
  if(l< -29)final-=(-(l+29)/54)*Math.max(0,final+5)*.81
  return final
}
export function groundPoint(d,l,h=0){
  const v=sidePoint(d,l);v.y=terrainHeight(d,l)+h
  return v
}
export function tunnelShade(d){
  const m=ranges(d,tunnels,9)
  return m?smooth(-7,9,Math.min(d-m[0],m[1]-d)):0
}
