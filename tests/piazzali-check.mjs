// All pull-offs and lots beside a road, and the ends of its village walks, as
// one line of JSON: node tests/piazzali-check.mjs <road> [v: every place]
globalThis.__route=process.argv[2];globalThis.location={search:''};const parla=process.argv[3]==='v'
const {real,SPAN,PAVE,apron,pullOffs,roadPoint,heading,CHUNK}=await import('../src/route.js')
const {loadRealBuildings,groundAt}=await import('../src/real-buildings.js'),{loadLuoghi}=await import('../src/real-luoghi.js'),{realParked}=await import('../src/real-parked.js'),{presso}=await import('../src/real-viali.js')
const {bankPacket}=await import('../src/rilievo.js'),{marciapiedi}=await import('../src/luoghi-dati.js')
const u=new Proxy({probe:{value:null}},{get:(t,k)=>k in t?t[k]:(t[k]={value:null})}),houses=loadRealBuildings(u);loadLuoghi(u,houses)
realParked({add(){}},[],u,{},houses)
const cars=houses.userData.sosta,E=4.585*SPAN,rim=-.00117*4.585*4.585,{min,max,abs,floor}=Math
// the places: lots first, a pull-off in the same spot is part of the lot
const places=[]
for(const p of real.pads||[])if(p.striscia)places.push({...p.striscia,lot:1})
for(const q of pullOffs)if(!places.some(p=>p.lot&&p.side===q.side&&q.d1>p.d0&&q.d0<p.d1))places.push({side:q.side,d0:q.d0-12,d1:q.d1+12})
// height of the drawn bank at a point
const chunks=new Map()
const triangles=s=>{let g=chunks.get(s);if(g!==undefined)return g
  const p=bankPacket(s);g=null
  if(p){const pos=p.position.array||p.position,idx=p.index.array||p.index;g=new Map();g.pos=pos
    for(let i=0;i<idx.length;i+=3){const t=[idx[i],idx[i+1],idx[i+2]],x=t.map(k=>pos[k*3]),z=t.map(k=>pos[k*3+2])
      for(let a=floor(min(...x)/2);a<=floor(max(...x)/2);a++)for(let b=floor(min(...z)/2);b<=floor(max(...z)/2);b++){const k=a*65536+b;g.has(k)?g.get(k).push(t):g.set(k,[t])}}}
  chunks.set(s,g);return g}
const bank=(x,z,d)=>{for(const c of [0,-1,1]){const g=triangles((floor(d/CHUNK)+c)*CHUNK);let best=null
  for(const t of g?.get(floor(x/2)*65536+floor(z/2))||[]){const [A,B,C]=t.map(k=>[g.pos[k*3],g.pos[k*3+1],g.pos[k*3+2]]),D=(B[2]-C[2])*(A[0]-C[0])+(C[0]-B[0])*(A[2]-C[2]);if(abs(D)<1e-9)continue
    const a=((B[2]-C[2])*(x-C[0])+(C[0]-B[0])*(z-C[2]))/D,b=((C[2]-A[2])*(x-C[0])+(A[0]-C[0])*(z-C[2]))/D,c=1-a-b;if(min(a,b,c)<-1e-4)continue
    const y=a*A[1]+b*B[1]+c*C[1];if(best==null||y>best)best=y}
  if(best!=null)return best}return null}
const out={id:real.id,places:places.length,lots:places.filter(p=>p.lot).length,turn:0,over:-9,under:9,through:-9,patches:0,cars:0,wheels:0,askew:0,tilted:0,ends:0,high:0,where:[]}
for(const t of places){
  const P=[];let turn=0,over=-9,under=9,through=-9
  for(let d=t.d0;d<=t.d1;d++){const w=apron(d,t.side);if(w>.05){const q=roadPoint(d,t.side*(E+w),0);P.push([q.x,q.z])}}
  for(let i=1;i<P.length-1;i++){let g=abs(Math.atan2(P[i+1][1]-P[i][1],P[i+1][0]-P[i][0])-Math.atan2(P[i][1]-P[i-1][1],P[i][0]-P[i-1][0]));if(g>Math.PI)g=2*Math.PI-g;turn=max(turn,g*57.3)}
  for(let d=t.d0+1;d<t.d1;d+=.7){const w=apron(d,t.side);if(w<.3)continue
    const at=a=>{const {x,y,z}=roadPoint(d,t.side*(E+a),rim-.01*a),g=bank(x,z,d);return g==null?null:y-g},e=at(w)
    if(e!=null){over=max(over,e);under=min(under,e)}
    for(let a=.2;a<w-.1;a+=.6){const h=at(a);if(h!=null)through=max(through,-h)}}
  out.turn=max(out.turn,turn);out.over=max(out.over,over);out.under=min(out.under,under);out.through=max(out.through,through)
  const bad=turn>16||over>.035||under<-.03||through>0;if(bad)out.where.push('d'+floor(t.d0))
  if(parla)console.log(bad?'BAD':'ok ',t.lot?'lot     ':'pull-off','d'+floor(t.d0)+'-'+floor(t.d1),t.side>0?'R':'L','turn '+turn.toFixed(0)+' deg/m, edge over ground '+(under*100).toFixed(1)+' to '+(over*100).toFixed(1)+' cm, ground below the bed by '+(-through*100).toFixed(1)+' cm or more')
}
// a pickup's four wheels on the pavement, along the road or square to it
for(const c of cars){if(!c.bay?.fila)continue;out.cars++
  const fx=Math.sin(c.yaw),fz=-Math.cos(c.yaw)
  if([[-1.85,-.86],[-1.85,.86],[1.85,-.86],[1.85,.86]].some(([a,b])=>{const q=presso(c.x+fx*a-fz*b,c.z+fz*a+fx*b);return q.dist<E||q.dist>E+apron(q.d,Math.sign(q.l))})){out.wheels++;out.where.push('wheel d'+floor(c.d))}
  const g=abs(Math.cos(c.yaw-heading(c.d)));if(g>.08&&g<.995)out.askew++
  if(abs(c.roll)>.09&&g<.5||abs(c.pitch)>.12&&g<.5||abs(c.roll)>.12)out.tilted++}
// and none anywhere on a bank, nose down or leaning: the pose is what counts, the four
// wheels lie on the lot or the drive as it is drawn (real-parked.js posa; that they do,
// tools/check-standing.mjs measures), not on the lawn a hand below it
out.steep=0;for(const c of cars){
  if(abs(Math.tan(c.pitch||0))>.1185||abs(Math.tan(c.roll||0))>.1255){out.steep++;out.where.push('steep d'+floor(c.d))}}
// a walk that ends does so within a hand of the lawn
const g=(d,l)=>{const p=roadPoint(d,l,0);return groundAt(p.x,p.z)}
for(const v of marciapiedi){const [d,s,ya,yb,e,,,,,yo,yo2]=v
  for(const [x,y,o] of [[d,ya,yo],[d+e,yb,yo2]])if(!marciapiedi.some(w=>w!==v&&w[1]===s&&(abs(w[0]-x)<.06||abs(w[0]+w[4]-x)<.06))){out.ends++;const h=max(y-g(x,s*(PAVE+.9)),o-g(x,s*(PAVE+2.7)));if(h>.055){out.high++;out.where.push('walk d'+floor(x))}}}
// two pavings (concrete and asphalt) at one height show through each other in
// patches: along one line beside the road now this one lies on top, now that
{const bed=new Map(),visti=new Set(),TAR=40,CEM=13
  houses.traverse(m=>{const g=m.geometry;if(!g?.attributes?.info||!g.index||visti.has(g)||/far|Shrub/.test(m.name))return;visti.add(g);m.updateWorldMatrix(true,false)
    const e=m.matrixWorld.elements,p=g.attributes.position,i=g.attributes.info,I=g.index
    for(let a=0;a<I.count;a+=3){const c=Math.round(i.getX(I.getX(a)));if(c!==TAR&&c!==CEM)continue
      const P=[0,1,2].map(j=>{const k=I.getX(a+j);return [p.getX(k)+e[12],p.getY(k)+e[13],p.getZ(k)+e[14]]}),q=[0,1,2].map(i=>P[1][i]-P[0][i]),w=[0,1,2].map(i=>P[2][i]-P[0][i]),n=[q[1]*w[2]-q[2]*w[1],q[2]*w[0]-q[0]*w[2],q[0]*w[1]-q[1]*w[0]],A=Math.hypot(...n);if(A<.25||abs(n[1])<.9*A)continue
      const X=P.map(q=>q[0]),Z=P.map(q=>q[2]);for(let b=floor(min(...X)/2);b<=floor(max(...X)/2);b++)for(let d=floor(min(...Z)/2);d<=floor(max(...Z)/2);d++){const k=b*65536+d;bed.has(k)?bed.get(k).push([P,c]):bed.set(k,[[P,c]])}}})
  const sopra=(x,z)=>{let t=-1e9,o=-1e9;const y0=groundAt(x,z);if(y0==null)return 0;for(const [[A,B,D],c] of bed.get(floor(x/2)*65536+floor(z/2))||[]){const q=(B[2]-D[2])*(A[0]-D[0])+(D[0]-B[0])*(A[2]-D[2]);if(abs(q)<1e-6)continue
    const a=((B[2]-D[2])*(x-D[0])+(D[0]-B[0])*(z-D[2]))/q,b=((D[2]-A[2])*(x-D[0])+(A[0]-D[0])*(z-D[2]))/q;if(a<0||b<0||a+b>1)continue;const y=a*A[1]+b*B[1]+(1-a-b)*D[1];if(y<y0-.05||y>y0+.45)continue;c===TAR?t=max(t,y):o=max(o,y)}
    return abs(t-o)<.03?(t>o?1:-1):0} // 1 asphalt on top, -1 concrete
  for(const s of [-1,1])for(let d0=-140;d0<real.length+100;d0+=12){let righe=0;for(let l=4.6;l<20;l+=.6){let a=0,b=0;for(let d=d0;d<d0+12;d++){const p=roadPoint(d,s*l,0),v=sopra(p.x,p.z);v>0?a++:v<0&&b++}if(a&&b)righe++}
    if(righe>2){out.patches++;out.where.push('patches d'+d0+(s>0?' R':' L'))}else if(parla&&righe)console.log('two pavings close together d'+d0,s>0?'R':'L','in',righe,'rows')}}
for(const k of ['turn','over','under','through'])out[k]=+out[k].toFixed(3)
console.log(JSON.stringify(out))
