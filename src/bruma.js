import {real,canopy,landCover,roadPoint,altitude,heading,towns,noise,LENGTH} from './route.js'
// Bruma (mist): where the sunbeams of raggi.js stand in the air, and where not.
//
// Equal beams along the whole road read as a filter and grey the distance. In
// nature they come and go with the mist, and the mist keeps to its places:
// beside water, in the hollows, where the crowns open and close. So the road is
// cut into lengths of some 840 m, and in each of them the best 150 to 300 m,
// among those that look toward the sun, get the full mist. The wood in between
// has 40 % of it, a dry day less than half of that, open land and the villages
// next to none: quiet stretches, so that the next bank is seen again. One table
// per road and sun, read by the distance along the road: the same place in every
// lap, nothing to do for the graphics card.
const step=10,edge=90,span=840,gap=230
// Pictures the beams were judged at (metres along the road): these stay as they are.
const seen={ny218:[3300,3800],ny73:[720,1690,3250],ny86:[3180,4500],whiteface:[1400,1720],ny23a:[350,2770]}
const sat=x=>Math.max(0,Math.min(1,x)),ease=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,k)=>a+(b-a)*k
const chance=n=>.5+.5*noise(n*7.31+.5,41.5)
const N=Math.ceil(LENGTH/step)+1
const mean=(f,r)=>f.map((_,i)=>{let s=0,n=0;for(let j=Math.max(0,i-r);j<=Math.min(N-1,i+r);j++){s+=f[j];n++}return s/n})
let ground=null // what does not depend on the sun
function survey(){
  const wood=[],change=[],water=[],air=[],high=[],at=(d,l)=>{const p=roadPoint(d,l);return [p.x,p.z]}
  for(let i=0;i<N;i++){
    const d=Math.min(LENGTH,i*step);let w=0,wet=0
    for(const s of [-1,1]){let n=0;for(const l of [12,20,30,42])w+=canopy(...at(d,s*l))/8;for(const l of [15,28,45,65]){const c=landCover(...at(d,s*l))&15;n+=c===4||c===5?.25:0}wet=Math.max(wet,n)}
    wood.push(w);water.push(Math.min(1,wet*2));high.push(altitude(d))
    air.push(towns.some(t=>d>t[0]-30&&d<t[1]+30)?0:1)
  }
  const near=mean(wood,3),even=mean(wood,6),level=mean(high,30)
  for(let i=0;i<N;i++){let v=0,n=0;for(let j=Math.max(0,i-5);j<=Math.min(N-1,i+5);j++){v+=(wood[j]-even[i])**2;n++}change.push(Math.min(1,4*Math.sqrt(v/n)));air[i]*=ease(.12,.42,near[i])}
  return {wood:near,change,water:mean(water,4),hollow:high.map((y,i)=>Math.max(-1,Math.min(1,(level[i]-y)/8))),air:mean(mean(air,4),3)}
}
// The banks of full mist for a sun over (x, z): [start, end, judged].
export function banks(x,z){
  const {change,water,hollow,air}=ground??=survey(),list=(seen[real?.id]||[]).map(d=>[d-70,d+150,1]),far=Math.hypot(x,z)||1
  const score=air.map((a,i)=>{
    const h=heading(i*step),c=(Math.sin(h)*x-Math.cos(h)*z)/far
    // Toward the sun, but some 20 degrees off: straight into it they only grey the view.
    return a*(1.2*ease(.15,.65,c)*(1-.8*ease(.86,.97,c))+.5*change[i]+.5*water[i]+.35*hollow[i]+.35*noise(i*step/170,7.5)+1)
  })
  for(let d=0,n=0;d<LENGTH;n++){
    const end=Math.min(LENGTH,d+span*(.75+.5*chance(n))),half=75+75*chance(n+500)
    if(end-d>300&&!list.some(b=>b[0]+b[1]>2*d&&b[0]+b[1]<2*end)){
      let best=null,top=0
      for(let c=Math.max(half,d);c<=Math.min(LENGTH-half,end);c+=step){
        if(list.some(b=>c-half<b[1]+gap&&c+half>b[0]-gap))continue
        let s=0,m=0,low=1;for(let i=Math.round((c-half)/step);i<=(c+half)/step;i++){s+=score[i];low=Math.min(low,air[i]);m++}
        s=s/m*(low>.7?1:.3);if(s>top){top=s;best=c}
      }
      if(best!==null&&top>.6)list.push([best-half,best+half,0])
    }
    d=end
  }
  return list.sort((a,b)=>a[0]-b[0])
}
// Strength of the beams each 10 m: {rain: the hour after rain, dry}.
export function bruma(x,z){
  const list=banks(x,z),{air}=ground,bump=(b,d)=>ease(b[0]-edge,b[0],d)*(1-ease(b[1],b[1]+edge,d))
  const make=(open,wood,full)=>Float32Array.from(mean(air.map((a,i)=>{
    const d=i*step;let v=0,kept=0
    for(const b of list){const k=bump(b,d);v=Math.max(v,k);if(b[2])kept=Math.max(kept,k)}
    return Math.max(mix(open,mix(wood*(1+.4*noise(d/190,3.5)),full,v),a),kept)
  }),2))
  return {rain:make(.1,.38,1),dry:make(.06,.17,.75)}
}
// Where the beams beside the road were found good in pictures (metres along the road);
// everywhere else they keep to the open air over it.
const wide=({ny73:[[600,800],[1620,1900]],ny86:[[3110,3330]],whiteface:[[1650,1870]]})[real?.id]||[]
// The road ahead for raggi.js, once a frame and after brumaAt(): its middle line seen
// from the camera, a curve of third degree through four points.
let arco=80,arcoAt=-1e9
export function roadAhead(cam,sun,u){
  if(!real)return
  const e=cam.matrixWorld.elements,n=Math.hypot(e[8],e[10])||1,fx=-e[8]/n,fz=-e[10]/n,way=back?-1:1,h=heading(here)
  // In a sharp bend only as far as the curve can follow.
  let reach=80,was=0
  for(let s=10;s<=80;s+=10){const t=Math.abs(heading(here+way*s)-h);if(t>.8){reach=Math.max(20,s-10+10*(.8-was)/(t-was));break}was=t}
  // It gives way over a dozen metres, or the beams of a bend would jump.
  const gone=Math.abs(here-arcoAt);arco=gone>25?reach:arco+(reach-arco)*(1-Math.exp(-gone/12));arcoAt=here
  const x=[],y=[]
  for(const k of [0,.31,.62,1]){const p=roadPoint(here+way*k*arco),a=p.x-e[12],b=p.z-e[14],f=a*fx+b*fz;x.push(x.length?Math.max(f,x.at(-1)+4):f);y.push(b*fx-a*fz)}
  const a=(y[1]-y[0])/(x[1]-x[0]),m=(y[2]-y[1])/(x[2]-x[1]),q=(m-a)/(x[2]-x[0]),c=(((y[3]-y[2])/(x[3]-x[2])-m)/(x[3]-x[1])-q)/(x[3]-x[0]),up=Math.max(sun.y,.05)
  u.viaCurve.value.set(y[0]-a*x[0]+q*x[0]*x[1]-c*x[0]*x[1]*x[2],a-q*(x[0]+x[1])+c*(x[0]*x[1]+x[0]*x[2]+x[1]*x[2]),q-c*(x[0]+x[1]+x[2]),c)
  u.viaAhead.value.set(fx,0,fz).transformDirection(cam.matrixWorldInverse)
  u.viaSide.value.set(-fz,0,fx).transformDirection(cam.matrixWorldInverse)
  u.viaSlant.value.set((sun.x*fx+sun.z*fz)/up,(sun.z*fx-sun.x*fz)/up,x[3])
  let v=0;for(const w of wide)v=Math.max(v,ease(w[0]-60,w[0],here)*(1-ease(w[1],w[1]+60,here)));u.viaWide.value=v
}
// The mist at the eye and 55 and 110 m farther along its way, for this frame.
let sun=null,table=null,px=null,last=0,here=0,back=false
export function brumaAt(cam,sunDir,rain,out){
  if(!real)return out.set(1,1,1)
  if(!px){px=[];for(let i=0;i<N;i++){const p=roadPoint(Math.min(LENGTH,i*step));px.push(p.x,p.z)}}
  const l=Math.hypot(sunDir.x,sunDir.z)||1
  if(!sun||(sun[0]*sunDir.x+sun[1]*sunDir.z)/l<.998){sun=[sunDir.x/l,sunDir.z/l];table=bruma(...sun)}
  const e=cam.matrixWorld.elements,x=e[12],z=e[14],dist=i=>(px[2*i]-x)**2+(px[2*i+1]-z)**2
  const search=(a,b)=>{let k=a;for(let i=a;i<=b;i++)if(dist(i)<dist(k))k=i;return k}
  let i=search(Math.max(0,last-15),Math.min(N-1,last+15))
  if(dist(i)>900)i=search(0,N-1) // a new start, or a camera far off
  last=i
  const h=heading(i*step),fx=Math.sin(h),fz=-Math.cos(h),d=i*step+Math.max(-step,Math.min(step,(x-px[2*i])*fx+(z-px[2*i+1])*fz))
  const way=-(e[8]*fx+e[10]*fz);here=d;back=way<0
  const read=d=>{const q=Math.max(0,Math.min(N-1.001,d/step)),j=Math.floor(q),f=q-j,t=k=>mix(table.dry[k],table.rain[k],rain);return mix(t(j),t(j+1),f)}
  return out.set(read(d),read(d+55*way),read(d+110*way))
}
