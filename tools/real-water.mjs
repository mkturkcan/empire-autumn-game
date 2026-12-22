// Real water for a route, from the cached OSM and 3DEP data (offline):
// every lake and pond at its own level, rivers and creeks as ribbons that
// follow the DEM thalweg downstream, and the mapped waterfalls. Also a
// carve(E,N,h) for the terrain bake: lake beds and channels below the water.
//
// Levels: 3DEP is hydro-flattened, so the median DEM height inside a lake
// polygon is its surface. A stream's surface is the lowest DEM point across
// its channel, smoothed and never rising downstream (OSM ways are drawn in
// the direction of flow).
import {utm} from './real-fetch.mjs'

const dist2seg=(px,py,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(px-ax-t*dx,py-ay-t*dy)}
function simplify(pts,tol){
  if(pts.length<4)return pts
  const keep=new Uint8Array(pts.length);keep[0]=keep[pts.length-1]=1
  const st=[[0,pts.length-1]]
  while(st.length){const [a,b]=st.pop();let m=-1,md=tol;for(let i=a+1;i<b;i++){const q=dist2seg(pts[i][0],pts[i][1],pts[a][0],pts[a][1],pts[b][0],pts[b][1]);if(q>md){md=q;m=i}}if(m>0){keep[m]=1;st.push([a,m],[m,b])}}
  return pts.filter((_,i)=>keep[i])
}
const resample=(pts,step)=>{
  const out=[pts[0]];let carry=0
  for(let i=1;i<pts.length;i++){const [ax,ay]=pts[i-1],[bx,by]=pts[i],len=Math.hypot(bx-ax,by-ay);let t=step-carry
    while(t<=len){out.push([ax+(bx-ax)*t/len,ay+(by-ay)*t/len]);t+=step}carry=len-(t-step)}
  if(Math.hypot(out.at(-1)[0]-pts.at(-1)[0],out.at(-1)[1]-pts.at(-1)[1])>step*.3)out.push(pts.at(-1))
  return out
}
// OSM draws a river beside its real channel now and then: in Wilmington Notch
// (NY 86, d 9360 and 9550) 70 m of it ran through rock up to 11 m above the
// water, and the carving below dug a gorge right beside the road. Where the
// ground under the line stands more than 2 m above the water for 50 m or
// longer, the line moves to the middle of the flat channel that the survey
// shows within 25 m to either side; 40 m beyond both ends it is back on the
// mapped line. Points move sideways only and keep their number, so the rest of
// the river stays exactly where it was (streams of a few metres have no flat
// channel in a 2 m grid and keep the mapped line). Returns the line and, for
// the moved part, how wide the channel is there; null where nothing is wrong.
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
function intoBed(pts,z,D,step=4){
  const n=pts.length,long=50/step,off=pts.map(([x,y],i)=>(D.sample(x,y)??-1e9)-z[i]>2),bad=[]
  for(let i=0;i<n;i++)if(off[i]){let k=i;while(k+1<n&&off[k+1])k++;if(k-i+1>=long){if(bad.length&&i-bad.at(-1)[1]<150/step)bad.at(-1)[1]=k;else bad.push([i,k])}i=k}
  if(!bad.length)return null
  const line=pts.map(p=>[...p]),wide=new Map()
  for(const [from,to] of bad){
    const a=Math.max(0,from-Math.round(40/step)),b=Math.min(n-1,to+Math.round(40/step)),mid=[],flat=[],nor=[]
    for(let i=a;i<=b;i++){
      const p=pts[Math.max(0,i-4)],q=pts[Math.min(n-1,i+4)],dx=q[0]-p[0],dy=q[1]-p[1],m=Math.hypot(dx,dy)||1,[x,y]=pts[i],h=s=>D.sample(x-dy/m*s,y+dx/m*s)??1e9
      let lo=1e9,at=0;for(let s=-25;s<=25;s++){const v=h(s);if(v<lo-.02||(v<lo+.02&&Math.abs(s)<Math.abs(at))){lo=Math.min(lo,v);at=s}}
      let u=at,v=at;while(u>-40&&h(u-1)<lo+.4)u--;while(v<40&&h(v+1)<lo+.4)v++
      nor.push([-dy/m,dx/m]);mid.push((u+v)/2);flat.push(v-u+1)
    }
    const soft=(list,r)=>{const g=list.map((_,i)=>{const w=[];for(let k=-2;k<=2;k++)w.push(list[Math.max(0,Math.min(list.length-1,i+k))]);return w.sort((p,q)=>p-q)[2]})
      return g.map((_,i)=>{let s=0,t=0;for(let k=-3*r;k<=3*r;k++){const w=Math.exp(-k*k/(2*r*r));s+=w*g[Math.max(0,Math.min(g.length-1,i+k))];t+=w}return s/t})}
    const c=soft(mid,12/step),w=soft(flat,8/step)
    for(let i=a;i<=b;i++){
      const k=ease(Math.min(i-a,b-i)*step/40),[nx,ny]=nor[i-a];if(!k)continue
      line[i]=[pts[i][0]+nx*c[i-a]*k,pts[i][1]+ny*c[i-a]*k]
      wide.set(i,w[i-a])
    }
  }
  return {line,wide}
}
// a spatial hash of segments for distance queries (UTM metres)
function segHash(cell){
  const m=new Map(),segs=[]
  return {segs,add(ax,ay,bx,by,data){const k=segs.length;segs.push([ax,ay,bx,by,data])
      for(let i=Math.floor(Math.min(ax,bx)/cell);i<=Math.floor(Math.max(ax,bx)/cell);i++)for(let j=Math.floor(Math.min(ay,by)/cell);j<=Math.floor(Math.max(ay,by)/cell);j++){const key=i*1e6+j;if(!m.has(key))m.set(key,[]);m.get(key).push(k)}},
    near(x,y,r){const out=new Set();for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)for(let j=Math.floor((y-r)/cell);j<=Math.floor((y+r)/cell);j++)for(const k of m.get(i*1e6+j)||[])out.add(k);return out}}
}

// Heights in the result are absolute (metres above sea level).
export function bakeWater({osm,D,E,N,L,toGame,E0,N0,primary=null,wet=()=>false,bridges=[]}){
  const datum=0
  // the road, for proximity and culvert tests
  const road=segHash(60)
  for(let i=5;i<=L;i+=5)road.add(E[i-5],N[i-5],E[i],N[i],i)
  const roadDist=(x,y,r=400)=>{let b=Infinity,d=0;for(const k of road.near(x,y,r)){const s=road.segs[k],q=dist2seg(x,y,s[0],s[1],s[2],s[3]);if(q<b){b=q;d=s[4]}}return [b,d]}
  const onBridge=d=>bridges.some(([a,b])=>d>a-10&&d<b+10)
  // ---- lakes and ponds
  const lakes=[],lakeHash=segHash(50),lakeBox=[]
  const ringsOf=e=>{
    if(e.type==='way'&&e.geometry)return [{role:'outer',pts:e.geometry.map(g=>utm(g.lat,g.lon))}]
    if(e.type!=='relation')return []
    // join member ways into closed rings
    const parts=(e.members||[]).filter(m=>m.type==='way'&&m.geometry).map(m=>({role:m.role||'outer',pts:m.geometry.map(g=>utm(g.lat,g.lon))}))
    const out=[]
    for(const role of ['outer','inner']){
      const open=parts.filter(p=>p.role===role).map(p=>p.pts.slice())
      while(open.length){
        let ring=open.shift(),guard=0
        while(guard++<5000){
          const [hx,hy]=ring[0],[tx,ty]=ring.at(-1)
          if(Math.hypot(hx-tx,hy-ty)<1&&ring.length>3)break
          const k=open.findIndex(p=>Math.hypot(p[0][0]-tx,p[0][1]-ty)<1||Math.hypot(p.at(-1)[0]-tx,p.at(-1)[1]-ty)<1)
          if(k<0)break
          const p=open.splice(k,1)[0];if(Math.hypot(p[0][0]-tx,p[0][1]-ty)>=1)p.reverse()
          ring=ring.concat(p.slice(1))
        }
        out.push({role,pts:ring})
      }
    }
    return out
  }
  for(const e of osm.elements){
    const t=e.tags;if(!t||!(t.natural==='water'||t.waterway==='riverbank'||t.landuse==='reservoir'))continue
    if(t.water==='river'||t.waterway==='riverbank'){/* a river polygon: level varies along it */}
    const rings=ringsOf(e).filter(r=>r.pts.length>3)
    const outer=rings.filter(r=>r.role==='outer');if(!outer.length)continue
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
    for(const r of outer)for(const [x,y] of r.pts){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
    if((x1-x0)*(y1-y0)<300)continue
    // within reach of the road: some vertex within 2.5 km
    let near=Infinity;for(const r of outer)for(let i=0;i<r.pts.length;i+=Math.max(1,r.pts.length>>6))near=Math.min(near,roadDist(r.pts[i][0],r.pts[i][1],2500)[0])
    if(near>2500)continue
    // even-odd inside test over all rings
    const all=rings.map(r=>r.pts)
    const inside=(x,y)=>{let c=false;for(const p of all)for(let i=0,j=p.length-1;i<p.length;j=i++){if(p[i][1]>y!==p[j][1]>y&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c}return c}
    const hs=[],step=Math.max(10,Math.sqrt((x1-x0)*(y1-y0)/400))
    for(let x=x0+step/2;x<x1;x+=step)for(let y=y0+step/2;y<y1;y+=step)if(inside(x,y)){const h=D.sample(x,y);if(h!=null)hs.push(h)}
    if(hs.length<3)continue
    hs.sort((a,b)=>a-b)
    const level=hs[hs.length>>1],spread=hs[Math.floor(hs.length*.9)]-hs[Math.floor(hs.length*.1)]
    const river=t.water==='river'||t.waterway==='riverbank'||spread>3
    if(primary!=null&&Math.abs(level-primary)<2)continue    // drawn by the game's water plane
    if(river&&spread>3)continue                               // sloping river polygons: the ribbons draw them
    const id=lakes.length
    lakes.push({name:t.name||null,level:+(level-datum).toFixed(2),rings:rings.map(r=>({hole:r.role==='inner',pts:simplify(r.pts,1.5).map(([x,y])=>toGame(x-E0,y-N0).map(v=>+v.toFixed(1)))}))})
    lakeBox.push({x0,x1,y0,y1,inside,level})
    for(const r of rings)for(let i=1;i<r.pts.length;i++)lakeHash.add(r.pts[i-1][0],r.pts[i-1][1],r.pts[i][0],r.pts[i][1],id)
  }
  // ---- rivers and creeks
  const rivers=[],riverHash=segHash(40)
  for(const e of osm.elements){
    const t=e.tags;if(e.type!=='way'||!t||!e.geometry||!/^(river|stream)$/.test(t.waterway||''))continue
    if(t.tunnel||t.location==='underground')continue
    const isRiver=t.waterway==='river'
    const width=+(t.width||0)||(isRiver?16:3.2)
    let pts=resample(e.geometry.map(g=>utm(g.lat,g.lon)),4),wide=null
    // only the reaches near the road
    const keep=pts.map(([x,y])=>roadDist(x,y,isRiver?600:200)[0]<(isRiver?600:180))
    if(!keep.some(Boolean))continue
    // thalweg: lowest DEM across the channel, then smoothed and monotone
    const levels=()=>{const z=pts.map(([x,y],i)=>{
      const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],m=Math.hypot(dx,dy)||1,nx=-dy/m,ny=dx/m
      let lo=Infinity;for(let s=-width/2-2;s<=width/2+2;s+=1){const h=D.sample(x+nx*s,y+ny*s);if(h!=null)lo=Math.min(lo,h)}
      return lo===Infinity?null:lo})
    for(let i=0;i<z.length;i++)if(z[i]==null)z[i]=i?z[i-1]:0
    for(let pass=0;pass<3;pass++)for(let i=1;i+1<z.length;i++)z[i]=(z[i-1]+2*z[i]+z[i+1])/4
    // never rising downstream: the least-squares non-increasing fit (pool
    // adjacent violators), so a single DEM pit cannot drag the reach below it
    {const blocks=[];for(const v of z){blocks.push([v,1]);while(blocks.length>1&&blocks.at(-2)[0]<blocks.at(-1)[0]){const [b,n]=blocks.pop(),a=blocks.at(-1);a[0]=(a[0]*a[1]+b*n)/(a[1]+n);a[1]+=n}}
     let i=0;for(const [v,n] of blocks)for(let k=0;k<n;k++)z[i++]=v}
    return z}
    let z=levels()
    if(isRiver){const bed=intoBed(pts,z,D);if(bed){pts=bed.line;wide=bed.wide;z=levels()}}
    // split into runs: near the road, not crossing the pavement except under a bridge
    let run=null
    const flush=()=>{if(run&&run.length>=4)rivers.push({name:t.name||null,kind:t.waterway,width,pts:run});run=null}
    for(let i=0;i<pts.length;i++){
      const [x,y]=pts[i],[rd,dd]=roadDist(x,y,30),w=Math.min(width,wide?.get(i)??width)
      const culvert=rd<w/2+6&&!onBridge(dd)
      const pooled=wet(x,y)||lakeBox.some(L=>x>L.x0&&x<L.x1&&y>L.y0&&y<L.y1&&L.inside(x,y))
      if(!keep[i]||culvert||pooled){flush();continue}
      const grade=i>0?(z[i-1]-z[i])/4:0
      const [gx,gz]=toGame(x-E0,y-N0)
      ;(run||(run=[])).push([+gx.toFixed(1),+(z[i]+.15-datum).toFixed(2),+gz.toFixed(1),+Math.min(1,grade/.06).toFixed(2)])
      if(w<width)run.at(-1).push(+w.toFixed(1))   // narrower than the river as a whole
      if(i)riverHash.add(pts[i-1][0],pts[i-1][1],x,y,[w,z[i],!!wide?.has(i)])
    }
    flush()
  }
  // ---- waterfalls (OSM nodes) on the drawn streams
  const falls=[]
  for(const e of osm.elements){
    if(e.type!=='node'||e.tags?.waterway!=='waterfall')continue
    const [x,y]=utm(e.lat,e.lon);if(roadDist(x,y,700)[0]>650)continue
    // nearest drawn stream point and its fall line
    let best=null,bd=40
    for(const r of rivers)for(let i=0;i<r.pts.length;i++){const [gx,,gz]=r.pts[i],[ex,ny]=[x-E0,y-N0],[px,pz]=toGame(ex,ny),q=Math.hypot(gx-px,gz-pz);if(q<bd){bd=q;best=[r,i]}}
    const [gx,gz]=toGame(x-E0,y-N0)
    let top,bottom,dir=0,width=4
    if(best){
      const [r,i]=best,a=r.pts[Math.max(0,i-4)],b=r.pts[Math.min(r.pts.length-1,i+4)]
      top=a[1];bottom=b[1];dir=Math.atan2(b[0]-a[0],-(b[2]-a[2]));width=Math.max(2.5,r.width*.8)
    }else{
      const h=D.sample(x,y);let lo=h,hi=h
      for(let a=0;a<8;a++){const v=D.sample(x+12*Math.cos(a*Math.PI/4),y+12*Math.sin(a*Math.PI/4));if(v!=null){lo=Math.min(lo,v);hi=Math.max(hi,v)}}
      top=hi-datum;bottom=lo-datum
    }
    const tagged=+(e.tags.height||0)
    if(tagged>0)bottom=top-tagged
    if(top-bottom<1.5)continue
    falls.push({name:e.tags.name||null,x:+gx.toFixed(1),z:+gz.toFixed(1),top:+top.toFixed(1),bottom:+bottom.toFixed(1),heading:+dir.toFixed(3),width:+width.toFixed(1)})
  }
  // ---- terrain carving (UTM): lake beds below the surface, shores up to it;
  // channels below the stream surface.
  const carve=(x,y,h)=>{
    for(const k of lakeHash.near(x,y,8)){
      const L=lakeBox[lakeHash.segs[k][4]]
      let edge=Infinity;for(const j of lakeHash.near(x,y,8)){const s=lakeHash.segs[j];if(s[4]===lakeHash.segs[k][4])edge=Math.min(edge,dist2seg(x,y,s[0],s[1],s[2],s[3]))}
      if(L.inside(x,y))return Math.min(h,L.level-Math.min(3,.3+edge*.35))
      if(edge<6)return Math.max(h,L.level+.25)
      break
    }
    for(const L of lakeBox)if(x>L.x0&&x<L.x1&&y>L.y0&&y<L.y1&&L.inside(x,y))return Math.min(h,L.level-3)
    let out=h
    for(const k of riverHash.near(x,y,14)){
      const s=riverHash.segs[k],[w,surf,own]=s[4],q=dist2seg(x,y,s[0],s[1],s[2],s[3])
      if(q<w/2)out=Math.min(out,surf-Math.min(1.2,.25+(w/2-q)*.3))
      else if(q<w/2+4&&!own)out=Math.min(out,surf+(q-w/2)*.6+.1)
    }
    return out
  }
  return {lakes,rivers,falls,carve,stats:{lakes:lakes.length,lakeNames:lakes.map(l=>l.name).filter(Boolean),rivers:rivers.length,riverNames:[...new Set(rivers.map(r=>r.name).filter(Boolean))],falls:falls.map(f=>`${f.name||'?'} ${(f.top-f.bottom).toFixed(1)} m`)}}
}
