// The big rock faces beside the real roads, cut out of the lidar.
//   node tools/balze.mjs <id|all>
// Offline: reads the 2 m and 10 m survey tiles that tools/real-fetch.mjs cached
// in temp/real/<id>/. The game's own ground beyond 47 m is a grid of 6 to 20 m:
// a cliff of thirty metres is one ramp in it. Here every face steeper than some
// 48 degrees that the road can see is found, laid on a plane that leans with it
// and written as a sheet of offsets from that plane, two metres fine, so that it
// is measured across the face and not from above.
// Written, read by src/balze.js:
//   public/real/<id>.balze.bin   the sheets (deflate): planes, offsets, rim
//   public/real/<id>.json .balze what the ground has to know at once, page and
//                                worker: how deep it steps back behind a face
//                                (10 m lattice) and the true ground round the
//                                faces where the wide mesh is 20 m (5 m lattice)
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {spawnSync} from 'node:child_process'

const {abs,sin,cos,floor,ceil,round,hypot,min,max,sqrt,acos,PI}=Math
const clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const id=process.argv[2]
if(!id||id==='all'){for(const r of ['ny23a','whiteface','ny86','ny9n','ny73','ny218'])spawnSync(process.execPath,[process.argv[1],r],{stdio:'inherit'});process.exit()}
globalThis.__route=id
const {real,roadPoint,LENGTH,farHeight,landCover}=await import('../src/route.js')
real.balze=null // (the ground as it stands without the sheets)
const {suolo}=await import('../src/suolo.js'),{REACH}=await import('../src/parete.js')
// the wide ground of real-far.js, two triangles per cell of 20 m
const wide=(x,z)=>{const {x0,z0,step}=real.far,u=(x-x0)/step,v=(z-z0)/step,i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j,h=(p,q)=>farHeight(x0+p*step,z0+q*step),a=h(i,j),b=h(i+1,j),c=h(i,j+1),d=h(i+1,j+1);return s+t<1?a+(b-a)*s+(c-a)*t:d+(c-d)*(1-s)+(b-d)*(1-t)}
const clock=performance.now(),say=(...a)=>console.log(((performance.now()-clock)/1000).toFixed(1)+' s',...a)
const {E:E0,N:N0}=real.origin,cr=cos(real.rot),sr=sin(real.rot),datum=real.datum
const toUTM=(x,z)=>[E0+x*cr-z*sr,N0-x*sr-z*cr],toGame=(E,N)=>{const x=E-E0,n=N-N0;return [x*cr-n*sr,-(x*sr+n*cr)]}

// ---- the survey, one array of 2 m cells, coarse tiles where there is no fine one ----
const dir=`temp/real/${id}`,read=k=>fs.readdirSync(dir).filter(f=>f.startsWith(k+'_')&&f.endsWith('.json')).map(f=>{const m=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')),b=fs.readFileSync(path.join(dir,f.replace('.json','.f32')));return {...m,v:new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}})
const fine=read('fine'),coarse=new Map(read('coarse').map(t=>[floor(t.xmin/1e4+.01)+','+floor(t.ymin/1e4+.01),t]))
const ex=min(...fine.map(t=>t.xmin)),ey=min(...fine.map(t=>t.ymin)),EX=max(...fine.map(t=>t.xmax)),EY=max(...fine.map(t=>t.ymax)),DW=round((EX-ex)/2),DH=round((EY-ey)/2)
const DEM=new Float32Array(DW*DH).fill(NaN) // row 0 south, cell centres at +1 m
for(const t of fine){const oi=round((t.xmin-ex)/2),oj=round((t.ymin-ey)/2);for(let j=0;j<t.h;j++)DEM.set(t.v.subarray(j*t.w,(j+1)*t.w),(oj+t.h-1-j)*DW+oi)}
const ten=(E,N)=>{
  const at=(i,j)=>{const t=coarse.get(floor(i/1000)+','+floor(j/1000));return t?t.v[(999-(j%1000+1000)%1000)*1000+(i%1000+1000)%1000]:NaN}
  const u=E/10-.5,v=N/10-.5,i=floor(u),j=floor(v),a=u-i,b=v-j
  return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b)
}
for(let j=0;j<DH;j++)for(let i=0;i<DW;i++)if(!(DEM[j*DW+i]>-500))DEM[j*DW+i]=ten(ex+i*2+1,ey+j*2+1)
// metres above the datum at a point of the game
const lidar=(x,z)=>{
  const [E,N]=toUTM(x,z),u=(E-ex)/2-.5,v=(N-ey)/2-.5,i=floor(u),j=floor(v)
  if(i<0||j<0||i>=DW-1||j>=DH-1)return ten(E,N)-datum
  const a=u-i,b=v-j,k=j*DW+i
  return mix(mix(DEM[k],DEM[k+1],a),mix(DEM[k+DW],DEM[k+DW+1],a),b)-datum
}
say(id,'survey',DW,DH)

// ---- the road, and how far it is ----
const V={x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;return this}},road=[]
for(let d=-60;d<=LENGTH+60;d+=8){roadPoint(d,0,0,V);road.push([V.x,V.y,V.z,d])}
const hash=new Map();for(const r of road){const k=floor(r[0]/100)*1e4+floor(r[2]/100);if(!hash.has(k))hash.set(k,[]);hash.get(k).push(r)}
let who=null
const away=(x,z)=>{let b=1e9;const ci=floor(x/100),cj=floor(z/100);for(let q=0;q<45;q++){for(let i=ci-q;i<=ci+q;i++)for(let j=cj-q;j<=cj+q;j+=(abs(i-ci)===q?1:2*q||1)){const l=hash.get(i*1e4+j);if(l)for(const r of l){const d=hypot(r[0]-x,r[2]-z);if(d<b){b=d;who=r}}}if(b<q*100)break}return b}

// ---- steep ground on a 4 m grid ----
const S=4,x0=S*floor((real.far.x0+40)/S),z0=S*floor((real.far.z0+40)/S),W=floor((real.far.w-1)*real.far.step/S)-20,Hh=floor((real.far.h-1)*real.far.step/S)-20
const inside=(x,z)=>{const [E,N]=toUTM(x,z);return E>ex+8&&N>ey+8&&E<EX-8&&N<EY-8}
const Y=new Float32Array(W*Hh).fill(NaN)
for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const x=x0+i*S,z=z0+j*S;if(inside(x,z))Y[j*W+i]=lidar(x,z)}
const nx=new Float32Array(W*Hh),ny=new Float32Array(W*Hh).fill(1),nz=new Float32Array(W*Hh),steep=new Uint8Array(W*Hh)
const tl=real.treeline?real.treeline-datum:1e9
for(let j=1;j<Hh-1;j++)for(let i=1;i<W-1;i++){
  const k=j*W+i,gx=(Y[k+1]-Y[k-1])/(2*S),gz=(Y[k+W]-Y[k-W])/(2*S);if(!(abs(gx)+abs(gz)<1e3))continue
  const l=hypot(gx,1,gz);nx[k]=-gx/l;ny[k]=1/l;nz[k]=-gz/l
  // (a mapped slide or a summit slab is rock from 40 degrees on)
  const c=landCover(x0+i*S,z0+j*S)&15,bare=c===3||c===7&&Y[k]>tl-60
  if(ny[k]<(bare?.77:.67))steep[k]=1
}
// seen from the road? asked in blocks of 24 m
const B=6,bw=ceil(W/B),bh=ceil(Hh/B),seen=new Uint8Array(bw*bh),far=new Float32Array(bw*bh)
const eyes=road.filter((r,i)=>i%7===0)
for(let q=0;q<bh;q++)for(let p=0;p<bw;p++){
  let n=0,top=-1e9,sx=0,sz=0;for(let j=q*B;j<min(Hh,q*B+B);j++)for(let i=p*B;i<min(W,p*B+B);i++)if(steep[j*W+i]){n++;const y=Y[j*W+i];if(y>top){top=y;sx=x0+i*S;sz=z0+j*S}}
  const k=q*bw+p,cx=x0+(p*B+B/2)*S,cz=z0+(q*B+B/2)*S;far[k]=away(cx,cz)
  if(n<3)continue
  if(far[k]<REACH-4)continue
  for(const e of eyes){
    const dx=sx-e[0],dz=sz-e[2],L=hypot(dx,dz);if(L>5200||L>far[k]*4+900)continue
    let ok=1;const m=ceil(L/22),y0=e[1]+2.4,y1=top+3
    for(let s=1;s<m;s++){const u=s/m;if(u*L<34||(1-u)*L<26)continue;const g=farHeight(e[0]+dx*u,e[2]+dz*u);if(g>mix(y0,y1,u)+1){ok=0;break}}
    if(ok){seen[k]=1;break}
  }
}
let ns=0,nn=0
for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const k=j*W+i;if(!steep[k])continue;nn++;const q=floor(j/B)*bw+floor(i/B);let s=0;for(const d of [0,1,-1,bw,-bw])if(seen[q+d])s=1;if(!s||far[q]<REACH-6)steep[k]=0;else ns++}
say('steep cells',nn,'seen',ns,'=',(ns*S*S/1e4).toFixed(1),'ha in plan')

// ---- sheets: neighbouring steep cells that look the same way ----
const label=new Int32Array(W*Hh),faces=[],JUMP=3
const cellsLeft=[];for(let k=0;k<W*Hh;k++)if(steep[k])cellsLeft.push(k)
cellsLeft.sort((a,b)=>ny[a]-ny[b])
// (small beside the road, so that each has its own distance and with it its own fineness)
const spanS=d=>d<80?48:d<160?75:d<400?125:d<1200?220:320,spanT=d=>d<80?38:d<160?58:d<400?95:170
function grow(seed,D,O,mark,reachS,reachT){
  const l=hypot(D[0],D[2]),sx=D[2]/l,sz=-D[0]/l,list=[seed],seenAt=new Set([seed]);
  const tx=-(sz*D[1]),ty=sz*D[0]-sx*D[2],tz=sx*D[1] // t = s x D, turned up below
  const up=ty<0?-1:1
  for(let q=0;q<list.length;q++){
    const k=list[q],i=k%W,j=floor(k/W)
    for(let b=-JUMP;b<=JUMP;b++)for(let a=-JUMP;a<=JUMP;a++){
      const p=k+b*W+a;if(!steep[p]||label[p]||seenAt.has(p))continue
      if(nx[p]*D[0]+ny[p]*D[1]+nz[p]*D[2]<.42)continue
      const X=x0+(i+a)*S-O[0],Yy=Y[p]-O[1],Z=z0+(j+b)*S-O[2],s=X*sx+Z*sz,t=(X*tx+Yy*ty+Z*tz)*up,r=X*D[0]+Yy*D[1]+Z*D[2]
      if(abs(s)>reachS||abs(t)>reachT||abs(r)>75)continue
      seenAt.add(p);list.push(p)
    }
  }
  return list
}
for(const seed of cellsLeft){
  if(label[seed])continue
  const sx=x0+seed%W*S,sz=z0+floor(seed/W)*S,O=[sx,Y[seed],sz],d0=away(sx,sz)
  let D=[nx[seed],ny[seed],nz[seed]],list=[seed]
  for(let n=0;n<3;n++){
    list=grow(seed,D,O,0,n?spanS(d0):60,n?spanT(d0):60)
    let a=0,b=0,c=0;for(const k of list){a+=nx[k]/ny[k];b+=1;c+=nz[k]/ny[k]} // weighted by true area
    const l=hypot(a,b,c);D=[a/l,b/l,c/l]
    // lean the plane with the face, never flatter than 35 degrees from the vertical
    const h=hypot(D[0],D[2]);if(h<.62){const q=.62/max(h,1e-6);D=[D[0]*q,sqrt(1-.62**2),D[2]*q]}
  }
  let area=0;for(const k of list)area+=S*S/ny[k]
  const n=faces.length+1
  for(const k of list)label[k]=n
  faces.push({D,O,list,area,d:d0})
}
// small ones: seen as less than some twenty pixels at 4K they stay with the ground
let kept=0
for(const [n,f] of faces.entries()){let d=1e9;for(let i=0;i<f.list.length;i+=max(1,f.list.length>>4)){const k=f.list[i];d=min(d,away(x0+k%W*S,z0+floor(k/W)*S))}f.d=max(d,REACH);f.keep=f.area>90&&sqrt(f.area)/f.d>.03;if(f.keep)kept++;else for(const k of f.list)label[k]=0}
say('faces',faces.length,'kept',kept)
// Their land: the treads between the risers and a rim all round, wide enough
// that every cell of ground that steps back lies under it (20 m out there).
let front=[];const near=new Uint8Array(W*Hh).fill(255)
for(let k=0;k<W*Hh;k++)if(label[k]){near[k]=0;front.push(k)}
const gone=new Float32Array(W*Hh) // metres to the road, wherever it matters
const howFar=k=>gone[k]||(gone[k]=far[floor(floor(k/W)/B)*bw+floor(k%W/B)]>260?far[floor(floor(k/W)/B)*bw+floor(k%W/B)]:away(x0+k%W*S,z0+floor(k/W)*S))
for(let n=1;n<=9;n++){const next=[];for(const k of front)for(const q of [1,-1,W,-W,W+1,W-1,1-W,-1-W]){const p=k+q;if(p<0||p>=W*Hh||near[p]!==255||!(Y[p]>-900))continue;const e=howFar(p);if(e<REACH-4||n>5&&e<150)continue;near[p]=n;label[p]=label[k];next.push(p)}front=next}
// metres to the end of all that land
const rimAt=new Float32Array(W*Hh),measure=()=>{
  const INF=1e6,edt=(f,n)=>{const v=new Int32Array(n),z=new Float32Array(n+1),d=new Float32Array(n);let k=0;v[0]=0;z[0]=-INF;z[1]=INF;for(let q=1;q<n;q++){let s;do{const r=v[k];s=(f[q]+q*q-f[r]-r*r)/(2*q-2*r)}while(s<=z[k]&&--k>-1);k++;v[k]=q;z[k]=s;z[k+1]=INF}k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])**2+f[v[k]]}return d}
  const g=new Float32Array(W*Hh);for(let k=0;k<W*Hh;k++)g[k]=label[k]?INF:0
  const col=new Float32Array(Hh);for(let i=0;i<W;i++){for(let j=0;j<Hh;j++)col[j]=g[j*W+i];const d=edt(col,Hh);for(let j=0;j<Hh;j++)g[j*W+i]=d[j]}
  for(let j=0;j<Hh;j++){const d=edt(g.subarray(j*W,j*W+W),W);for(let i=0;i<W;i++)rimAt[j*W+i]=sqrt(d[i])*S}
};measure()
const cell=(x,z)=>{const i=round((x-x0)/S),j=round((z-z0)/S);return i<0||j<0||i>=W||j>=Hh?-1:j*W+i}
// a field of the plan grid between its cells
const soft=(f,x,z)=>{const u=(x-x0)/S,v=(z-z0)/S,i=floor(u),j=floor(v);if(i<0||j<0||i>=W-1||j>=Hh-1)return 0;const a=u-i,b=v-j,k=j*W+i;return mix(mix(f[k],f[k+1],a),mix(f[k+W],f[k+W+1],a),b)}

// ---- how deep the ground has to step back behind them ----
// Nodes every 10 m, on the lines of the 20 m grid. The drawn ground cuts every
// corner of a cliff by metres; where one of my sheets lies it goes behind it.
const TEN=10,fx=real.far.x0,fz=real.far.z0,KW=(real.far.w-1)*2+1,KH=(real.far.h-1)*2+1,deep=new Float32Array(KW*KH),drawn=new Float32Array(W*Hh).fill(NaN)
const flat=(i,j)=>{const x=fx+i*TEN,z=fz+j*TEN;return soft(rimAt,x,z)}
const interp=(x,z,out)=>{ // shares of the nodes round a point: the 20 m triangles far out, 10 m squares beside the road
  const w=out.far?20:10,u=(x-fx)/w,v=(z-fz)/w,i=floor(u),j=floor(v),s=u-i,t=v-j,m=w/10,N=out.n,Q=out.q
  N[0]=(j*KW+i)*m;N[1]=(j*KW+i+1)*m;N[2]=((j+1)*KW+i)*m;N[3]=((j+1)*KW+i+1)*m
  if(out.far){if(s+t<1){Q[0]=1-s-t;Q[1]=s;Q[2]=t;Q[3]=0}else{Q[0]=0;Q[1]=1-t;Q[2]=1-s;Q[3]=s+t-1}}
  else{Q[0]=(1-s)*(1-t);Q[1]=s*(1-t);Q[2]=(1-s)*t;Q[3]=s*t}
}
const list=[]
for(let k=0;k<W*Hh;k++){
  if(!label[k])continue
  const x=x0+k%W*S,z=z0+floor(k/W)*S,d=howFar(k),out=d>175
  drawn[k]=out?wide(x,z):d>120?max(suolo(x,z),wide(x,z)):suolo(x,z)
  if(d<REACH+3||rimAt[k]<9||near[k]>1)continue
  const o={far:out,n:[0,0,0,0],q:[0,0,0,0]};interp(x,z,o)
  // (behind the rock by a metre or two square to the face)
  const back=clamp(1+d*.0022,1.2,3.4)/max(.2,ny[k])
  o.need=drawn[k]-(Y[k]-back);if(!(o.need>0))continue
  o.may=o.n.map(n=>flat(n%KW,floor(n/KW))>=(out?20:11)?1:0);if(o.may.some(v=>v))list.push(o)
}
for(let n=0;n<40;n++)for(const o of list){
  let v=0,g=0;for(let q=0;q<4;q++){v+=o.q[q]*deep[o.n[q]];g+=o.may[q]*o.q[q]**2}
  const e=o.need-v;if(e<=0||g<.02)continue
  for(let q=0;q<4;q++)if(o.may[q])deep[o.n[q]]=min(62,deep[o.n[q]]+.7*e*o.q[q]/g)
}
// (the nodes between those of the far grid follow it)
for(let j=0;j<KH;j++)for(let i=0;i<KW;i++){const x=fx+i*TEN,z=fz+j*TEN;if(!(i&1||j&1))continue;const c=cell(x,z);if(c<0||howFar(c)<165)continue;const o={far:1,n:[],q:[]};interp(x,z,o);if(i<KW-2&&j<KH-2)deep[j*KW+i]=o.n.reduce((s,n,q)=>s+o.q[q]*deep[n],0)}
const sinkAt=(x,z,out)=>{const o={far:out,n:[],q:[]};interp(x,z,o);return o.n.reduce((s,n,q)=>s+o.q[q]*deep[n],0)}
let nodes=0;for(const v of deep)if(v>.2)nodes++
// Only what is steep, or where the ground has given way, needs a sheet; the rest of
// the rim goes back to the ground.
{
  const need=new Uint8Array(W*Hh);let edge=[]
  for(let k=0;k<W*Hh;k++)if(label[k]&&(near[k]===0||sinkAt(x0+k%W*S,z0+floor(k/W)*S,howFar(k)>175)>.12)){need[k]=1;edge.push(k)}
  for(let g=0;g<2;g++){const next=[];for(const k of edge)for(const q of [1,-1,W,-W,W+1,W-1,1-W,-1-W]){const p=k+q;if(label[p]&&!need[p]){need[p]=1;next.push(p)}}edge=next}
  let was=0,now=0;for(let k=0;k<W*Hh;k++)if(label[k]){was++;if(need[k])now++;else label[k]=0}
  measure();say('land',(was*S*S/1e4).toFixed(0),'ha, needed',(now*S*S/1e4).toFixed(0))
}
// how far each sheet has to go down at its end to come out under the ground
const drop=new Float32Array(W*Hh);const trench=[]
for(let k=0;k<W*Hh;k++){
  if(!label[k]){drop[k]=12;continue}
  const e=rimAt[k],x=x0+k%W*S,z=z0+floor(k/W)*S;if(e>=16)continue
  const g=drawn[k]-sinkAt(x,z,howFar(k)>175),low=Y[k]-g+2.6||0;drop[k]=max(0,low)*(1-smooth(4,13,e))
  if(e<7)trench.push(Y[k]-g)
}
trench.sort((a,b)=>a-b);say('sunk nodes',nodes,'deepest',deep.reduce((a,b)=>max(a,b),0).toFixed(0),'m; ground under the survey at the rim, metres, 5 25 50 75 95 %:',[.05,.25,.5,.75,.95].map(q=>trench[floor(q*(trench.length-1))]?.toFixed(1)).join(' '))
{let bad=0,all=0,worst=0;for(const o of list){let v=0;for(let q=0;q<4;q++)v+=o.q[q]*deep[o.n[q]];all++;const e=o.need-v;if(e>1.2)bad++;worst=max(worst,e)}say('ground that still stands in front of the rock',bad,'of',all,'worst',worst.toFixed(1),'m')}

// ---- the sheets ----
const sheets=[];let verts=0
const reachOf=new Uint8Array(W*Hh),covered=new Uint8Array(W*Hh)
function sheet({D,O,d,area},land){
  const l=hypot(D[0],D[2]),s=[D[2]/l,0,-D[0]/l]
  let t=[-(s[2]*D[1]),s[2]*D[0]-s[0]*D[2],s[0]*D[1]];if(t[1]<0)t=t.map(v=>-v)
  // its own land, and three cells over its neighbours'
  const touched=[];let edge=land;for(const k of land){reachOf[k]=9;touched.push(k)}
  for(let g=1;g<=3;g++){const next=[];for(const k of edge)for(const q of [1,-1,W,-W,W+1,W-1,1-W,-1-W]){const p=k+q;if(label[p]&&!reachOf[p]){reachOf[p]=9-2*g;next.push(p);touched.push(p)}}edge=next}
  let s0=1e9,s1=-1e9,t0=1e9,t1=-1e9,r0=1e9,r1=-1e9
  for(const k of touched){const X=x0+k%W*S-O[0],Yy=Y[k]-O[1],Z=z0+floor(k/W)*S-O[2],a=X*s[0]+Z*s[2],b=X*t[0]+Yy*t[1]+Z*t[2],r=X*D[0]+Yy*D[1]+Z*D[2];s0=min(s0,a);s1=max(s1,a);t0=min(t0,b);t1=max(t1,b);r0=min(r0,r);r1=max(r1,r)}
  const step=d<500?2:d<1100?3:d<2200?4:6,w=ceil((s1-s0)/step)+3,h=ceil((t1-t0)/step)+3
  s0-=step;t0-=step
  const R=new Int16Array(w*h),E=new Uint8Array(w*h);let on=0
  const own=(x,z)=>{const u=(x-x0)/S,v=(z-z0)/S,i=floor(u),j=floor(v);if(i<0||j<0||i>=W-1||j>=Hh-1)return 0;const a=u-i,b=v-j,k=j*W+i;return mix(mix(reachOf[k],reachOf[k+1],a),mix(reachOf[k+W],reachOf[k+W+1],a),b)}
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=s0+i*step,b=t0+j*step,X=O[0]+s[0]*a+t[0]*b,Yy=O[1]+t[1]*b,Z=O[2]+s[2]*a+t[2]*b
    const under=r=>{const x=X+D[0]*r,z=Z+D[2]*r;return Yy+D[1]*r<lidar(x,z)-soft(drop,x,z)}
    let hi=r1+6,r=hi,q=2
    while(r>r0-26&&!under(r))r-=q
    if(r<=r0-26)r=r0-20
    else{let lo=r;hi=r+q;for(let n=0;n<7;n++){const c=.5*(lo+hi);if(under(c))lo=c;else hi=c}r=.5*(lo+hi)}
    // over the neighbour's land it goes in behind him, and behind the walls beside the road (rupe.js)
    const x=X+D[0]*r,z=Z+D[2]*r,o=own(x,z),dd=o>0&&d<90?away(x,z):1e3
    r-=2.2*(1-smooth(4,8,o))+4*(1-smooth(0,3,o))+1.7*(1-smooth(REACH-1,REACH+7,dd))+3*(1-smooth(REACH-6,REACH-2,dd))
    R[j*w+i]=round(10*clamp(r,-3200,3200))
    const e=o>2?min(soft(rimAt,x,z),2.2*(o-2)):0
    if(e>.5){E[j*w+i]=clamp(round(e),1,15)|(o>7.9?16:0);on++}
    if(o>4.5)for(const [p,q] of [[-1.6,-1.6],[1.6,-1.6],[-1.6,1.6],[1.6,1.6]]){const c=cell(x+p,z+q);if(c>=0)covered[c]=1}
  }
  for(const k of touched)reachOf[k]=0
  if(on<12)return
  verts+=on
  sheets.push({O:[O[0]+s[0]*s0+t[0]*t0,O[1]+t[1]*t0,O[2]+s[2]*s0+t[2]*t0],D,step,w,h,d,area,R,E})
}
for(const [m,f] of faces.entries()){
  if(!f.keep)continue
  const n=m+1,q=new Set(f.list),todo=f.list.slice();for(let i=0;i<todo.length;i++)for(const d of [1,-1,W,-W]){const p=todo[i]+d;if(label[p]===n&&!q.has(p)){q.add(p);todo.push(p)}}
  sheet(f,todo)
}
// Corners that turn away from the plane of their sheet lie hidden behind another
// part of it: they get sheets of their own that look the right way.
{
  const open=new Uint8Array(W*Hh);let left=[]
  for(let k=0;k<W*Hh;k++)if(label[k]&&!covered[k]&&rimAt[k]>5){open[k]=1;left.push(k)}
  const all=left.length;left.sort((a,b)=>ny[a]-ny[b]);let more=0
  for(const seed of left){
    if(!open[seed])continue
    let D=[nx[seed],ny[seed],nz[seed]],group=[]
    for(let n=0;n<2;n++){
      group=[seed];const q=new Set(group);let a=0,b=0,c=0
      for(let i=0;i<group.length&&i<900;i++){const k=group[i];a+=nx[k]/ny[k];b++;c+=nz[k]/ny[k];for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){const p=k+v*W+u;if(!open[p]||q.has(p)||nx[p]*D[0]+ny[p]*D[1]+nz[p]*D[2]<.45)continue;q.add(p);group.push(p)}}
      const l=hypot(a,b,c);D=[a/l,b/l,c/l];const h=hypot(D[0],D[2]);if(h<.5){const q=.5/max(h,1e-6);D=h<1e-3?[.5,sqrt(.75),0]:[D[0]*q,sqrt(.75),D[2]*q]}
    }
    for(const k of group)open[k]=0
    if(group.length<3)continue
    let d=1e9;for(const k of group)d=min(d,howFar(k))
    sheet({D,O:[x0+seed%W*S,Y[seed],z0+floor(seed/W)*S],d:max(d,REACH),area:group.length*S*S*1.6},group);more++
  }
  let still=0;for(let k=0;k<W*Hh;k++)if(label[k]&&!covered[k]&&rimAt[k]>5)still++
  say('cells no sheet showed',all,'extra sheets',more,'still open',still)
}
say('sheets',sheets.length,'points',verts)

// ---- files ----
const u8=[],i16=[]
const head={id,sheets:sheets.map(q=>({O:q.O.map(v=>+v.toFixed(3)),D:q.D.map(v=>+v.toFixed(5)),step:q.step,w:q.w,h:q.h,d:round(q.d),area:round(q.area)}))}
for(const q of sheets){for(let j=0;j<q.h;j++)for(let i=0;i<q.w;i++){const k=j*q.w+i,a=i?q.R[k-1]:0,b=j?q.R[k-q.w]:0;i16.push(q.R[k]-(i&&j?a+b-q.R[k-q.w-1]:a+b))}for(const e of q.E)u8.push(e)}
// (planes of bytes: the high halves of the numbers together, they are nearly all zero)
const zig=i16.map(v=>(v<<1^v>>31)&65535),text=Buffer.from(JSON.stringify(head)),pad=(4-(text.length+4)%4)%4,b=Buffer.concat([Buffer.alloc(4),text,Buffer.alloc(pad,32),Buffer.from(Uint8Array.from(zig,v=>v&255)),Buffer.from(Uint8Array.from(zig,v=>v>>8)),Buffer.from(Uint8Array.from(u8))]);b.writeUInt32LE(text.length+pad,0)
const bin=zlib.deflateSync(b,{level:9});fs.writeFileSync('public/real/'+id+'.balze.bin',bin)
say('bin',(bin.length/1024).toFixed(0),'KB of',(b.length/1024).toFixed(0))
// The sink goes into the road's own file: rows of nodes, [first node, depths in half metres ...] as bytes.
{
  const rows=[];for(let j=0;j<KH;j++){let i=0;while(i<KW){while(i<KW&&deep[j*KW+i]<.25)i++;if(i>=KW)break;let e=i;while(e<KW&&e-i<250&&deep[j*KW+e]>=.25)e++;rows.push(j&255,j>>8,i&255,i>>8,e-i);for(let q=i;q<e;q++)rows.push(clamp(round(deep[j*KW+q]*2),1,255));i=e}}
  const at='public/real/'+id+'.json',o=JSON.parse(fs.readFileSync(at,'utf8'));o.balze={x0:fx,z0:fz,step:TEN,w:KW,h:KH,sink:Buffer.from(rows).toString('base64')}
  // (another tool may be reading it: never a half-written file)
  const text=JSON.stringify(o),tmp=at+'.balze.tmp';fs.writeFileSync(tmp,text);for(let n=0;;n++)try{fs.renameSync(tmp,at);break}catch(e){if(n>40)throw e;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,250)}
  say('sink',(o.balze.sink.length/1024).toFixed(0),'KB in',at)
}
if(process.env.DUMP){
  const pts=[...sheets].sort((a,b)=>b.area/b.d**2-a.area/a.d**2).slice(0,24)
  for(const q of pts){away(q.O[0],q.O[2]);console.log(`  d ${round(who[3])} m, ${round(q.d)} m away, ${round(q.area)} m2, ${q.w}x${q.h} step ${q.step}, lean ${round(90-acos(q.D[1])*180/PI)}`)}
}
if(process.env.LOOK){
  // LOOK=d,l,yaw,pitch,up,fov,px,py[,w,h]: what stands at a pixel of a probe picture?
  const [d,l,yaw,pitch,up,fov,px,py,w=1920,h=1080]=process.env.LOOK.split(',').map(Number),P=(d,l,u)=>{roadPoint(d,l,u,V);return [V.x,V.y,V.z]}
  const o=P(d,l,up),a=P(d+2,l,up),c=P(d-2,l,up),az=Math.atan2(a[0]-c[0],-(a[2]-c[2]))+yaw*PI/180,p=pitch*PI/180,F=[sin(az)*cos(p),sin(p),-cos(az)*cos(p)]
  const Rr=[cos(az),0,sin(az)],U=[-sin(az)*sin(p),cos(p),cos(az)*sin(p)],k=Math.tan(fov*PI/360),u=(2*px/w-1)*k*w/h,v=(1-2*py/h)*k,q=F.map((f,i)=>f+Rr[i]*u+U[i]*v),L=hypot(...q)
  for(let t=30;t<4000;t+=.5){const x=o[0]+q[0]/L*t,y=o[1]+q[1]/L*t,z=o[2]+q[2]/L*t;if(y<lidar(x,z)){
    const c=cell(x,z);console.log('hit at',t,'m, x z',x.toFixed(0),z.toFixed(0),'label',label[c],'near',near[c],'steep',steep[c],'rim',rimAt[c].toFixed(1),'ny',ny[c].toFixed(2),'drop',drop[c].toFixed(1),'covered',covered[c],'sink',sinkAt(x,z,howFar(c)>175).toFixed(1),'survey-ground',(Y[c]-drawn[c]).toFixed(1),'road',howFar(c).toFixed(0))
    for(let j=-5;j<=5;j++)console.log(Array.from({length:21},(_,i)=>String(label[c+j*W+i-10]).padStart(4)+(near[c+j*W+i-10]===0?'*':' ')).join(''))
    break
  }}
}
