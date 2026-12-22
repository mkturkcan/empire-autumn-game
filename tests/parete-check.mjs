// The rock walls beside one real road (src/parete.js, src/rupe.js), for
// tests/parete.test.js: sound geometry, one closed skin, nothing within the
// reach of a car, no chunk too heavy.
globalThis.__route=process.argv[2];globalThis.location={search:''}
const {CHUNK,LENGTH,altitude,otherRoad}=await import('../src/route.js'),{footAt,onWall,FOOT}=await import('../src/parete.js'),{rupe,chips,faceAt,rim}=await import('../src/rupe.js'),{roadWidth}=await import('../src/contact.js')
const out={chunks:0,most:0,broken:0,reach:0,where:[],feet:0,again:0,chips:0,loose:0,seams:0,open:0,drawn:0,missing:0,rims:0}
let last=null
for(let c=0;c<LENGTH&&out.chunks<14;c+=CHUNK){
  const w=rupe(c);if(!w){last=null;continue}
  out.chunks++;out.most=Math.max(out.most,w.lod[1]/3)
  const n=w.position.length/3,sum=w.lod[1]+w.lod[3]+w.lod[5]
  if(w.normal.length!==4*n||w.uv.length!==2*n||w.pelle.length!==4*n||w.segno.length!==4*n||w.index.length!==sum||w.lod[3]>w.lod[1]*.45||w.lod[5]>w.lod[3]*.7||w.index.some(i=>!(i>=0&&i<n))||!w.position.every(Number.isFinite)||!w.uv.every(Number.isFinite))out.broken++
  for(let i=0;i<n;i+=3){
    const x=w.position[3*i],y=w.position[3*i+1],z=w.position[3*i+2],o=otherRoad(x,z,-1e9,0,16)
    if(o.dist>9||y<altitude(o.d)+.3||y>altitude(o.d)+3)continue
    const s=w.uv[2*i]>0?1:-1;if(o.dist<roadWidth(o.d,s)-.05){out.reach++;if(out.where.length<5)out.where.push('d'+o.d.toFixed(0)+' '+o.dist.toFixed(2)+' m')}
  }
  // One skin: an edge of the full mesh belongs to two triangles, or it lies at
  // the rim, under the soil (segno.z: how much of a wall stands there), at a
  // seam between chunks or below the road.
  const at=new Map(),id=new Int32Array(n);for(let i=0;i<n;i++){const k=[0,1,2].map(q=>Math.round(w.position[3*i+q]*500)).join();let v=at.get(k);if(v===undefined)at.set(k,v=i);id[i]=v}
  const edges=new Map();for(let i=0;i<w.lod[1];i+=3)for(let q=0;q<3;q++){const a=id[w.index[i+q]],b=id[w.index[i+(q+1)%3]];if(a===b)continue;const k=a<b?a*n+b:b*n+a;edges.set(k,(edges.get(k)||0)+1)}
  for(const [k,m] of edges){if(m>1)continue;const b=k%n,a=(k-b)/n;if(Math.min(w.segno[4*a+2],w.segno[4*b+2])<90||w.segno[4*a+3]<18||[a,b].some(i=>w.uv[2*i+1]<c+1||w.uv[2*i+1]>c+CHUNK-1))continue;out.open++}
  // the next chunk begins with the very points where this one ends
  const end=[],begin=[];for(const [p,u,l] of [[w,c+CHUNK,end],[last,c,begin]])if(p)for(let i=0;i<p.uv.length/2;i++)if(Math.abs(p.uv[2*i+1]-u)<1e-4&&p.segno[4*i+2]>128)l.push(p.position.slice(3*i,3*i+3).map(v=>Math.round(v*200)).join())
  if(last){const set=new Set();for(let i=0;i<w.uv.length/2;i++)if(Math.abs(w.uv[2*i+1]-c)<1e-4)set.add(w.position.slice(3*i,3*i+3).map(v=>Math.round(v*200)).join());for(const k of begin){out.seams++;if(!set.has(k))out.missing++}}
  last=w
  // the small stones on its ledges: none beside the road or in the air above it
  for(const [x,y,z,r] of chips(c)){const o=otherRoad(x,z,-1e9,0,16);out.chips++;if(!(r>0&&r<.4&&Number.isFinite(y))||o.dist<FOOT-.6)out.loose++}
  for(const run of rim(c))for(const p of run){out.rims++;if(!p.every(Number.isFinite)||p[5]<.7)out.broken++}
  for(let d=c;d<c+CHUNK;d+=4)for(const s of [-1,1]){const f=footAt(d,s);if(f){out.feet++;if(f<FOOT-.01||!(onWall(d,s*(f+1.5))||onWall(d,s*(f+3))||onWall(d,s*(f+.6))))out.again++;if(faceAt(d,s,altitude(d)+2)<98)out.drawn++}}
}
console.log(JSON.stringify(out))
