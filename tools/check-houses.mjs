// Looks for faults in the buildings of one real road that can be computed, in
// plain node: no browser, no graphics card.
//   node tools/check-houses.mjs <road> [d0 d1] [--all] [--draw=out.png] [--far] [--json]
// Every building nearer than REACH metres (env, 70) is looked at from the road,
// 45 m before it, beside it and 12 m past it, at the height of the chase camera:
//   hole      the first surface behind a pixel is seen from its back: a wall or a face is missing
//   flicker   two surfaces of different looks lie closer than the depth buffer can tell apart
//   cut       a roof, a wall or a floor stands right in front of a window or a door
//   edge      a window reaches over the end of its wall, or two windows share one place
//   sill      a door above the ground with neither step nor deck before it
//   gap       a wall ends above the ground
//   scale     the scan on a wall is stretched or changes its scale
//   mirror    lettering that reads backwards
//   overlap   a building stands inside its neighbour's walls
// --draw makes a sheet of all of them (holes magenta, flicker cyan) to look at.
import path from 'node:path'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {pathToFileURL} from 'node:url'
const arg=process.argv.slice(2),opt=Object.fromEntries(arg.filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')).map(([k,v])=>[k,v??1])),[road='ny9n',D0='-1e9',D1='1e9']=arg.filter(a=>!a.startsWith('--'))
const SRC=path.resolve(process.env.SRC||'src'),im=f=>import(pathToFileURL(path.join(SRC,f)).href),REACH=+(process.env.REACH||70),NEAR=.077
globalThis.__route=road;globalThis.location={search:process.env.QS||''}
const B=await im('real-buildings.js'),R=await im('route.js'),{L,C}=await im('real-casa.js'),{cantiere}=B
const nome=Object.fromEntries([...Object.entries(L),...Object.entries(C)].map(([k,v])=>[v,k]))

// ---- the faces as they are made, with the building they belong to
const P=B.Mesh.prototype,face=P.face,dolce=P.dolce,geo=P.geometry
const vec=(a,b)=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]],cro=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const rec=(m,pts,uv,S,hint)=>{
  let n=cro(vec(pts[0],pts[1]),vec(pts[0],pts[2])),l=Math.hypot(...n);if(l<1e-9&&pts[3]){n=cro(vec(pts[0],pts[2]),vec(pts[0],pts[3]));l=Math.hypot(...n)}if(l<1e-9)return
  n=n.map(v=>v/l);if(hint&&dot(n,hint)<0)n=n.map(v=>-v)
  ;(m.__r??=[]).push({f:cantiere.f,c:cantiere.cortile,p:pts.map(q=>[q[0],q[1],q[2]]),uv:uv.slice(),n,code:S.code,col:S.col,paint:S.paint,k:S.k||1,seed:S.seed,ua:S.ua})}
P.face=function(pts,uv,S,hint,...r){const c=this.count;face.call(this,pts,uv,S,hint,...r);if(this.count>c)rec(this,pts,uv,S,hint)}
P.dolce=function(pts,ns,uv,S){dolce.call(this,pts,ns,uv,S);rec(this,pts,uv,S,ns[0]);if(this.__r)this.__r[this.__r.length-1].tondo=1}
P.geometry=function(){const r=this.__r,g=geo.call(this);if(g)g.__r=r;return g}
const u=new Proxy({probe:{value:null}},{get:(t,k)=>k in t?t[k]:(t[k]={value:null})})
const root=B.loadRealBuildings(u)
const T=await import('three'),{loadLuoghi}=await im('real-luoghi.js')
const posti=loadLuoghi(u,Object.assign(root,{userData:{...root.userData,material:new T.ShaderMaterial({uniforms:{}})}}))
const case_=new Map(),altro=[],nuovo=()=>({detail:[],far:[],yard:[]})
const raccogli=(r,luogo)=>r?.traverse(o=>{const v=o.geometry?.__r;if(!v)return
  for(const q of v){if(!q.f){altro.push(q);continue}let c=case_.get(q.f);if(!c)case_.set(q.f,c=nuovo());(q.c?c.yard:o.name==='far'?c.far:c.detail).push(q)}})
raccogli(root);raccogli(posti)

// ---- a grid of faces for rays and columns
const MESH=2.5,griglia=new Map(),mette=q=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,y0=1e9,y1=-1e9;for(const p of q.p){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[2]);z1=Math.max(z1,p[2]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}q.b=[x0,x1,y0,y1,z0,z1]
  for(let i=Math.floor((x0-.01)/MESH);i<=Math.floor((x1+.01)/MESH);i++)for(let j=Math.floor((z0-.01)/MESH);j<=Math.floor((z1+.01)/MESH);j++){const k=i*65536+j;griglia.has(k)?griglia.get(k).push(q):griglia.set(k,[q])}}
for(const c of case_.values()){c.detail.forEach(mette);c.yard.forEach(mette)}altro.forEach(mette)
const qui=(x,z)=>griglia.get(Math.floor(x/MESH)*65536+Math.floor(z/MESH))||[]
// where the ray o + t d meets a face, or null
const tocca=(q,o,d)=>{const e=dot(q.n,d);if(Math.abs(e)<1e-6)return null;const t=dot(q.n,vec(o,q.p[0]))/e,x=[o[0]+d[0]*t,o[1]+d[1]*t,o[2]+d[2]*t];return dentro3(q,x)?t:null}
const dentro3=(q,x)=>{let s=0;for(let i=0;i<q.p.length;i++){const a=q.p[i],b=q.p[(i+1)%q.p.length],v=dot(cro(vec(a,b),vec(a,x)),q.n);if(Math.abs(v)<1e-9)continue;if(!s)s=Math.sign(v);else if(Math.sign(v)!==s)return false}return true}
const raggio=(o,d,max,ok)=>{let best=null,seen=new Set();for(let t=0;t<=max+1;t+=.8){const s=Math.min(t,max);for(const q of qui(o[0]+d[0]*s,o[2]+d[2]*s)){if(seen.has(q))continue;seen.add(q);if(!ok(q))continue;const h=tocca(q,o,d);if(h!=null&&h>=0&&h<=max&&(!best||h<best.t))best={t:h,q}}}return best}
const muro=c=>c<20||c===C.ROOFING||c===C.LOGWALL||c===C.LOGS,piu=(p,n,t)=>[p[0]+n[0]*t,p[1]+n[1]*t,p[2]+n[2]*t]
const pt=(q,s,t)=>{const [a,b,c,d]=q.p;return [0,1,2].map(i=>(a[i]*(1-s)+b[i]*s)*(1-t)+(d[i]*(1-s)+c[i]*s)*t)}

const guasti=[],conta={}
const guasto=(k,f,peso,p,t)=>{conta[k]=(conta[k]||0)+1;guasti.push({k,f,peso,p,t})}
const dl=p=>{const q=B.toDL(p[0],p[2]);return q?`d${q.d.toFixed(0)} l${q.l.toFixed(1)} +${(p[1]-(B.groundAt(p[0],p[2])??p[1])).toFixed(1)}`:'?'}
const area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1]}return Math.abs(a/2)}

// ---- the picture of one building from one place: nearest and second surface
function disegna(list,eye,W,H){
  let bx0=1e9,bx1=-1e9,by0=1e9,by1=-1e9,cx=0,cy=0,cz=0,n=0
  for(const q of list)if(!q.terra)for(const p of q.p){cx+=p[0];cy+=p[1];cz+=p[2];n++}cx/=n;cy/=n;cz/=n
  const f=[cx-eye[0],cy-eye[1],cz-eye[2]],fl=Math.hypot(...f);for(let i=0;i<3;i++)f[i]/=fl
  const rl=Math.hypot(f[0],f[2]),r=[-f[2]/rl,0,f[0]/rl],up=cro(r,f),pro=p=>{const d=vec(eye,p),w=dot(d,f);return [dot(d,r)/w,dot(d,up)/w,w]}
  for(const q of list){q.s=q.p.map(pro);if(q.s.some(s=>s[2]<.5)){q.s=null;continue}if(!q.terra)for(const s of q.s){bx0=Math.min(bx0,s[0]);bx1=Math.max(bx1,s[0]);by0=Math.min(by0,s[1]);by1=Math.max(by1,s[1])}}
  const k=Math.min((W-4)/(bx1-bx0),(H-4)/(by1-by0)),ox=W/2-k*(bx0+bx1)/2,oy=H/2+k*(by0+by1)/2
  const z1=new Float64Array(W*H).fill(1e9),i1=new Int32Array(W*H).fill(-1),z2=new Float64Array(W*H).fill(1e9),i2=new Int32Array(W*H).fill(-1)
  list.forEach((q,id)=>{if(!q.s)return;const s=q.s.map(p=>[ox+k*p[0],oy-k*p[1],1/p[2]])
    for(let t=2;t<s.length;t++){const a=s[0],b=s[t-1],c=s[t],A=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(A)<1e-5)continue
      const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),x1=Math.min(W-1,Math.floor(Math.max(a[0],b[0],c[0])-.5)),y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),y1=Math.min(H-1,Math.floor(Math.max(a[1],b[1],c[1])-.5))
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5,w1=((px-a[0])*(c[1]-a[1])-(c[0]-a[0])*(py-a[1]))/A;if(w1<0)continue;const w2=((b[0]-a[0])*(py-a[1])-(px-a[0])*(b[1]-a[1]))/A;if(w2<0||w1+w2>1)continue
        const z=1/((1-w1-w2)*a[2]+w1*b[2]+w2*c[2]),i=y*W+x;if(z<z1[i]){if(i1[i]!==id){z2[i]=z1[i];i2[i]=i1[i]}z1[i]=z;i1[i]=id}else if(z<z2[i]&&i1[i]!==id){z2[i]=z;i2[i]=id}}}})
  return {W,H,k,z1,i1,z2,i2,f,r,up,ox,oy,eye}
}
// the ground round a house, 1.5 m a side: it hides what lies in it
function terra(f){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of f.p){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}
  const g=1.5,a=Math.floor((x0-7)/g),b=Math.ceil((x1+7)/g),c=Math.floor((z0-7)/g),e=Math.ceil((z1+7)/g),h=[];for(let i=a;i<=b;i++){h.push([]);for(let j=c;j<=e;j++)h[i-a].push(B.groundAt(i*g,j*g))}
  const out=[];for(let i=a;i<b;i++)for(let j=c;j<e;j++){const y=[h[i-a][j-c],h[i-a+1][j-c],h[i-a+1][j-c+1],h[i-a][j-c+1]];if(y.some(v=>v==null))continue
    for(const t of [[0,1,2],[0,2,3]]){const p=t.map(k=>[[i*g,y[0],j*g],[(i+1)*g,y[1],j*g],[(i+1)*g,y[2],(j+1)*g],[i*g,y[3],(j+1)*g]][k]),n=cro(vec(p[0],p[1]),vec(p[0],p[2])),l=Math.hypot(...n)*(n[1]<0?-1:1);out.push({p,n:n.map(v=>v/l),code:-1,col:[.13,.17,.06],paint:1,terra:1})}}
  return out}
const DUE=new Set([C.LEAF,C.FLAG,C.ICE,C.STRAW,C.MUM,C.LATTICE,C.SCREEN,C.PUMPKIN,C.AWNING,C.FISH])
const diversi=(a,b)=>a.code!==b.code||Math.max(...a.col.map((v,i)=>Math.abs(v-b.col[i])))>.05
const fogli=[]
const lista=[...case_].map(([f,c])=>{let m=1e9,cx=0,cz=0;for(const q of f.p){m=Math.min(m,B.nearestD(q[0],q[1]).dist);cx+=q[0]/f.p.length;cz+=q[1]/f.p.length}return {f,c,m,cx,cz,d:B.nearestD(cx,cz).d}}).filter(o=>o.m<REACH&&o.d>=+D0&&o.d<=+D1&&(opt.all||o.d>-60)).sort((a,b)=>a.d-b.d)
for(const o of lista){
  const {f,c}=o,A=c.detail.filter(q=>q.code!==C.ICE&&q.code!==C.TAR&&q.code!==C.GRAVEL&&!(q.n[1]>.95&&q.p.every(p=>p[1]-(B.groundAt(p[0],p[2])??1e9)<.3))),lato=(()=>{const a=R.roadPoint(o.d,0,0),b=R.roadPoint(o.d,1,0);return Math.sign((o.cx-a.x)*(b.x-a.x)+(o.cz-a.z)*(b.z-a.z))||1})();o.l=lato*o.m
  if(!A.length)continue
  const AT=[...A,...terra(f)]
  // --- from the road
  const buchi=new Map(),lampi=new Map();let k=0,foglio=null
  for(const s of [-45,-14,0,12]){
    const e=R.roadPoint(o.d+s,1.38,0),v=disegna(AT,[e.x,Math.max(e.y,B.groundAt(e.x,e.z)??e.y)+2.3,e.z],640,400),px2=1/(v.k*v.k)
    let mag=0
    for(let i=0;i<v.i1.length;i++){const a=v.i1[i];if(a<0||AT[a].terra)continue;const q=AT[a],x=i%v.W,y=(i/v.W)|0
      const dir=[0,1,2].map(j=>v.f[j]+v.r[j]*(x+.5-v.ox)/v.k-v.up[j]*(y+.5-v.oy)/v.k),m2=px2*v.z1[i]*v.z1[i]
      if(dot(q.n,dir)>1e-3){v.i2[i]=-2;if(!DUE.has(q.code)&&!q.tondo){const h=buchi.get(q)??{m2:0,s};h.m2=Math.max(h.m2,(h.s===s?h.m2:0)+m2);h.s=s;buchi.set(q,h);mag++}}
      else if(v.i2[i]>=0&&!AT[v.i2[i]].terra){const w=AT[v.i2[i]],dz=v.z2[i]-v.z1[i],lim=2*v.z1[i]*v.z1[i]/(NEAR*16777216);if(dz<lim&&dot(w.n,dir)<0&&diversi(q,w)){const key=nome[q.code]+'/'+nome[w.code],h=lampi.get(key)??{m2:0,p:null,dz:9};h.m2+=m2;h.dz=Math.min(h.dz,dz);h.p??=[0,1,2].map(j=>v.eye[j]+dir[j]*v.z1[i]);lampi.set(key,h);v.i2[i]=-3}else v.i2[i]=-1}}
    if(k++===(opt.draw?+(process.env.VISTA??1):-1))foglio=v
  }
  for(const [q,h] of buchi)if(h.m2>.02)guasto('hole',o,h.m2,q.p[0],`${nome[q.code]} seen from its back, ${h.m2.toFixed(2)} m2 (from ${h.s} m), normal ${q.n.map(v=>v.toFixed(1))}`)
  for(const [key,h] of lampi)if(h.m2>.05)guasto('flicker',o,h.m2,h.p,`${key} ${h.m2.toFixed(2)} m2, ${(h.dz*1000).toFixed(1)} mm apart`)
  if(foglio)fogli.push({o,v:foglio,A:AT})
  // --- windows and doors
  const vetri=A.filter(q=>(q.code===C.GLASS||q.code===C.DOOR)&&q.p.length===4&&Math.abs(q.n[1])<.2)
  const nel=(q,w)=>w!==q&&Math.abs(dot(w.n,q.n))>.99&&Math.abs(dot(vec(q.p[0],w.p[0]),q.n))<.3
  for(const q of vetri){
    const wd=Math.hypot(...vec(q.p[0],q.p[1])),ht=Math.hypot(...vec(q.p[0],q.p[3]));if(wd<.25||ht<.25)continue
    let n=0,tot=0,chi=null,vic=9
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){tot++;const h=raggio(piu(pt(q,.08+.21*i,.08+.21*j),q.n,.004),q.n,.75,w=>w!==q&&!w.c&&(muro(w.code)||w.code===C.TRIM||w.code===C.LATTICE));if(h&&(muro(h.q.code)?h.t<.75:h.t>.16&&h.t<.5)){n++;if(h.t<vic){vic=h.t;chi=h.q}}}
    if(n/tot>.17)guasto('cut',o,n/tot*wd*ht,pt(q,.5,.5),`${nome[q.code]} ${wd.toFixed(1)}x${ht.toFixed(1)} ${Math.round(n/tot*100)}% behind ${nome[chi.code]}${chi.f!==f?' of another building':''} at ${vic.toFixed(2)} m`)
    // its sides: wall must go on for the width of a casing board
    if(q.code===C.GLASS||ht>1.8){const e=[];for(const [s,t,w] of [[-.09/wd,.5,'left'],[1+.09/wd,.5,'right'],[-.06/wd,1,'left head'],[1+.06/wd,1,'right head'],[.5,1+.09/ht,'head']]){const h=raggio(piu(pt(q,s,t),q.n,.9),q.n.map(v=>-v),1.6,w=>!w.c&&w.code!==C.GLASS&&w.code!==C.DOOR);if(!h||h.t>1.35)e.push(w)}
      if((e.includes('left')||e.includes('right')||e.length>1)&&!(q.seed===6&&q.paint))guasto('edge',o,ht*.2*e.length,pt(q,.5,.5),`${nome[q.code]} ${wd.toFixed(1)}x${ht.toFixed(1)}: no wall beyond its ${e.join(', ')}`)}
    // two in one place (the raised lower sash lies 4 to 5 cm before its own pane)
    for(const w of vetri)if(w!==q&&dot(w.n,q.n)>.99&&Math.abs(dot(vec(q.p[0],w.p[0]),q.n))<.4){const m=pt(w,.5,.5),d=vec(q.p[0],m),a=dot(d,vec(q.p[0],q.p[1]))/wd,b=d[1],ww=Math.hypot(...vec(w.p[0],w.p[1])),wh=Math.hypot(...vec(w.p[0],w.p[3]))
      const ox=Math.min(wd,a+ww/2)-Math.max(0,a-ww/2),oy=Math.min(ht,b+wh/2)-Math.max(0,b-wh/2);if(ox>.05&&oy>.05&&!(Math.abs(ww-wd)<.03&&Math.abs(a-wd/2)<.02)&&ww*wh<=wd*ht)guasto('edge',o,ox*oy,m,`two openings overlap by ${ox.toFixed(2)}x${oy.toFixed(2)} m`)}
    if(q.code===C.DOOR&&ht>1.7&&wd>.6){let best=-1e9;const y0=Math.min(...q.p.map(p=>p[1]));for(const t of [.35,.7]){const m=piu(pt(q,.5,0),q.n,t+.16);best=Math.max(best,B.groundAt(m[0],m[2])??-1e9);for(const w of qui(m[0],m[2]))if(w.n[1]>.7){const h=tocca(w,[m[0],y0+.3,m[2]],[0,-1,0]);if(h!=null&&h>-.01&&h<4)best=Math.max(best,y0+.3-h)}}
      if(y0-best>.32)guasto('sill',o,y0-best,pt(q,.5,0),`door ${wd.toFixed(1)}x${ht.toFixed(1)} ends ${(y0-best).toFixed(2)} m above what lies before it`)}
  }
  // --- the feet of the walls
  let vuoto=0,dove=null,peggio=0
  for(const q of A){if(!muro(q.code)||Math.abs(q.n[1])>.1||q.p.length!==4)continue
    const s=[...q.p].sort((a,b)=>a[1]-b[1]),[a,b]=s,len=Math.hypot(a[0]-b[0],a[2]-b[2]);if(len<.4||Math.abs(a[1]-b[1])>.05)continue
    for(let t=.25;t<len;t+=.5){const x=a[0]+(b[0]-a[0])*t/len+q.n[0]*.02,z=a[2]+(b[2]-a[2])*t/len+q.n[2]*.02,g=B.groundAt(x,z);if(g==null||a[1]-g<.06||a[1]-g>1.6)continue
      // something else of the house stands or lies there?
      const sotto=qui(x,z).some(w=>w!==q&&w.b[2]<a[1]-.03&&w.b[3]>g+.02&&x>w.b[0]-.3&&x<w.b[1]+.3&&z>w.b[4]-.3&&z<w.b[5]+.3);if(sotto)continue
      vuoto+=.5;if(a[1]-g>peggio){peggio=a[1]-g;dove=[x,a[1],z]}}}
  if(vuoto>.6)guasto('gap',o,vuoto*peggio,dove,`${vuoto.toFixed(1)} m of wall end above the ground, ${peggio.toFixed(2)} m at worst`)
  // --- scans and lettering
  const stirati=new Map()
  for(const q of A){const lettere=q.code===C.SIGN||q.code===C.NEON;if(q.code>=20&&!lettere||q.tondo)continue
    const e1=vec(q.p[0],q.p[1]),e2=vec(q.p[0],q.p[2]),nn=cro(e1,e2),A2=dot(nn,nn);if(A2<1e-4)continue
    const [u0,v0,u1,v1,u2,v2]=q.uv,gr=(a,b)=>{const p=cro(e2,nn),s=cro(nn,e1);return [0,1,2].map(i=>(a*p[i]+b*s[i])/A2)},gu=gr(u1-u0,u2-u0),gv=gr(v1-v0,v2-v0),lu=Math.hypot(...gu),lv=Math.hypot(...gv)
    let m2=0;for(let t=2;t<q.p.length;t++)m2+=Math.hypot(...cro(vec(q.p[0],q.p[t-1]),vec(q.p[0],q.p[t])))/2
    if(lettere){if(m2>.04&&lu>1e-6&&lv>1e-6&&dot(cro(gu,gv),q.n)<0)guasto('mirror',o,m2,q.p[0],`${nome[q.code]} ${m2.toFixed(2)} m2 reads backwards`);continue}
    if(m2<.35)continue
    const sk=Math.abs(dot(gu,gv))/(lu*lv||1),bad=lu<.7||lu>1.45||lv<.7||lv>1.45||sk>.25
    if(bad){const h=stirati.get(q.code)??{m2:0,p:q.p[0],lu,lv,sk};h.m2+=m2;stirati.set(q.code,h)}}
  for(const [c,h] of stirati)if(h.m2>1)guasto('scale',o,h.m2,h.p,`${nome[c]} ${h.m2.toFixed(1)} m2: ${h.lu.toFixed(2)} by ${h.lv.toFixed(2)} of its scale, skew ${h.sk.toFixed(2)}`)
}
// --- houses inside each other
const nel=(p,x,z)=>{let c=false,m=1e9;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j],ex=b[0]-a[0],ez=b[1]-a[1];if(a[1]>z!==b[1]>z&&x<ex*(z-a[1])/ez+a[0])c=!c;const t=Math.max(0,Math.min(1,((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1)));m=Math.min(m,Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t))}return c?m:-m}
for(const o of lista)for(const w of lista){if(o===w||Math.hypot(o.cx-w.cx,o.cz-w.cz)>70)continue
  let n=0,m=0,p=null;for(const q of o.c.detail){if(!muro(q.code)||q.tondo)continue;for(const v of q.p){const t=nel(w.f.p,v[0],v[2]);if(t>.4){const tetto=w.c.detail.length?Math.max(...w.c.detail.slice(0,400).map(e=>e.b[3])):0;if(v[1]<tetto-.5){n++;if(t>m){m=t;p=v}}}}}
  if(n>3)guasto('overlap',o,m,p,`${n} corners up to ${m.toFixed(1)} m inside the building at d${w.d.toFixed(0)} (${w.f.name||w.f.luogo?.t||w.f.kind||''})`)}

// ---- report
// --sum: the same faults added up by what they are, with one place for each
if(opt.sum){const m=new Map();for(const g of guasti){const key=g.k+' '+g.t.replace(/-?[\d.]+/g,'#').replace(/\(from.*?\)/,'').replace(/normal.*/,m=>{const n=g.t.match(/normal (.*)/)[1].split(',').map(Number);return Math.abs(n[1])>.9?(n[1]>0?'up':'down'):n[1]>.25?'slope up':n[1]<-.25?'slope down':'level'});const e=m.get(key)??{n:0,p:0,g};e.n++;e.p+=g.peso;if(g.peso>e.g.peso)e.g=g;m.set(key,e)}
  for(const [k,e] of [...m].sort((a,b)=>b[1].p-a[1].p).slice(0,+(process.env.MAX||60)))console.log(road,k.slice(0,90).padEnd(90),'x'+e.n,e.p.toFixed(1),'|',chi(e.g.f),'|',dl(e.g.p))
  process.exit()}
function chi(o){return `d${o.d.toFixed(0)} l${o.l.toFixed(0)} A${area(o.f.p).toFixed(0)} ${o.f.luogo?o.f.luogo.k+':'+(o.f.luogo.t||''):o.f.name||o.f.kind||''}`}
if(opt.json)console.log(JSON.stringify({road,houses:lista.length,...conta}))
else{
  console.log(`${road}: ${lista.length} buildings within ${REACH} m |`,Object.entries(conta).map(([k,n])=>k+' '+n).join(', ')||'no fault found')
  const max=+(process.env.MAX||12)
  for(const k of ['hole','flicker','cut','edge','sill','gap','scale','mirror','overlap']){if(opt.only&&!String(opt.only).split(',').includes(k))continue
    const v=guasti.filter(g=>g.k===k).sort((a,b)=>b.peso-a.peso);if(!v.length)continue
    console.log(`--- ${k} (${v.length})`);for(const g of v.slice(0,max))console.log(`  ${chi(g.f)} | ${dl(g.p)} | ${g.t}`)}}

// ---- the sheet
if(opt.draw){
  const cols=+(process.env.COLS||4),W=640,H=400,rows=Math.ceil(fogli.length/cols),w=cols*W,h=rows*H,d=new Uint8Array(w*h*3).fill(200),sun=[-.5,.65,.57]
  const base={[L.BRICK]:[.42,.2,.15],[L.BARN]:[.32,.3,.28],[L.LUMBER]:[.45,.35,.25],[L.SHAKE]:[.36,.3,.24],[L.FIELD]:[.45,.42,.36],[L.MOSSY]:[.24,.25,.17],[L.GRANITE]:[.4,.4,.39],[L.BLUESTONE]:[.4,.26,.2],[L.CONCRETE]:[.45,.45,.43],[L.BLOCK]:[.42,.42,.4]}
  fogli.forEach(({o,v,A},n)=>{const X0=(n%cols)*W,Y0=((n/cols)|0)*H
    for(let i=0;i<v.i1.length;i++){const x=i%W,y=(i/W)|0,j=((Y0+y)*w+X0+x)*3,a=v.i1[i];let c=[.55,.65,.78]
      if(a>=0){const q=A[a],l=.4+.7*Math.max(0,dot(q.n,sun)),s=q.paint||q.code>31?q.col:(base[q.code]||[.4,.4,.4]).map((t,k)=>t*q.col[k])
        const z=v.z1[i],py=v.eye[1]+z*(v.f[1]-v.up[1]*(y+.5-v.oy)/v.k);let t=1
        if(q.code===L.CLAP||q.code===L.SHIP)t=((py%.21)+.21)%.21<.035?.78:1
        if(q.code===C.GLASS)c=[.06,.09,.13];else if(q.code===C.LAMP)c=[1,.9,.5];else c=s.map(m=>m*l*t)
        if(v.i2[i]===-2&&!DUE.has(q.code))c=[1,0,1];else if(v.i2[i]===-3)c=[0,1,1]}
      for(let k=0;k<3;k++)d[j+k]=255*Math.pow(Math.min(1,Math.max(0,c[k])),.4545)}
    // its road metre, in a 3 by 5 dot script
    const cifre={0:'757',1:'262',2:'616',3:'616',4:'571',5:'743',6:'475',7:'711',8:'757',9:'571'};void cifre
    const G={0:[7,5,5,5,7],1:[2,6,2,2,7],2:[7,1,7,4,7],3:[7,1,3,1,7],4:[5,5,7,1,1],5:[7,4,7,1,7],6:[7,4,7,5,7],7:[7,1,1,2,2],8:[7,5,7,5,7],9:[7,5,7,1,7],'-':[0,0,7,0,0],L:[4,4,4,4,7],R:[6,5,6,5,5]}
    ;[...(o.d.toFixed(0)+(o.l<0?'L':'R'))].forEach((s,i)=>G[s]?.forEach((b,r)=>{for(let c=0;c<3;c++)if(b>>(2-c)&1)for(let a=0;a<4;a++)for(let e=0;e<4;e++){const j=((Y0+8+r*4+a)*w+X0+8+i*16+c*4+e)*3;d[j]=d[j+1]=d[j+2]=0}}))
    for(let x=0;x<W;x++){const j=((Y0+H-1)*w+X0+x)*3;d[j]=d[j+1]=d[j+2]=0}for(let y=0;y<H;y++){const j=((Y0+y)*w+X0+W-1)*3;d[j]=d[j+1]=d[j+2]=0}})
  const T=new Uint32Array(256).map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0}),crc=b=>{let c=~0;for(const v of b)c=T[(c^v)&255]^(c>>>8);return ~c>>>0}
  const raw=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++)Buffer.from(d.buffer,y*w*3,w*3).copy(raw,y*(w*3+1)+1)
  const ch=(t,p)=>{const b=Buffer.alloc(12+p.length);b.writeUInt32BE(p.length,0);b.write(t,4,'latin1');p.copy(b,8);b.writeUInt32BE(crc(b.subarray(4,8+p.length)),8+p.length);return b},hd=Buffer.alloc(13);hd.writeUInt32BE(w,0);hd.writeUInt32BE(h,4);hd[8]=8;hd[9]=2
  fs.writeFileSync(opt.draw,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',hd),ch('IDAT',zlib.deflateSync(raw,{level:4})),ch('IEND',Buffer.alloc(0))]))
  console.log(opt.draw,w+'x'+h)
}
process.exitCode=0
