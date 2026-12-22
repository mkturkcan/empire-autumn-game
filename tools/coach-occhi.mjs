// The headlamps of the three first cars. They stood on the wings like the eyes
// of a snail: a floor laid over the uncut skin, a projector on a stalk ten
// centimetres above it, and over both a dome of thirteen. This tool opens the
// skin along the lamp's outline, hollows a bowl into the wing, sets every
// projector deep in it and looking straight ahead, and lays the clear cover
// back on the curve of the wing, a good centimetre higher in the middle.
//   node tools/coach-occhi.mjs <dir with the old packets> <out dir>
// Reads 0 1 2 .car, their -lite bodies and lampglass.bin. Runs once: a packet
// whose cover already lies flat is refused.
import fs from 'node:fs'
import path from 'node:path'
import {ShapeUtils,Vector2} from 'three'
const [from,to]=process.argv.slice(2),{abs,min,max,hypot,round,ceil,sqrt,cos,sin,PI}=Math
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)}
const U=12000
// ---- What each lamp is to become (metres, in the plane of its rim: a outwards, b up the slope) ----
// catino: outline of the bowl; fondo its depth under the shelf; occhi: c centre now, r radius that holds its parts, a b h where the lens is to stand (h over the curve of the wing).
const LAMPE={
  0:{piano:231,catino:[[-.079,.010],[-.081,-.032],[-.082,-.065],[-.075,-.092],[-.060,-.107],[-.038,-.112],[-.012,-.110],[.017,-.100],[.041,-.081],[.060,-.050],[.072,-.015],[.079,.027],[.080,.060],[.075,.088],[.062,.097],[.040,.096],[.016,.091],[-.008,.085],[-.030,.073],[-.048,.062],[-.062,.050],[-.072,.034]],
    fondo:.088,scafo:[[.004,.014,.010],[.014,.05,.012]],vetro:[[0,.012,.0065],[.01,.06,.0035]],occhi:[{c:[-.012,-.0615],r:.072,a:-.006,b:-.028,h:-.042}]},
  1:{piano:261,catino:[[-.178,-.178],[-.146,-.172],[-.100,-.139],[-.050,-.092],[-.004,-.046],[.031,-.010],[.047,.014],[.048,.036],[.034,.062],[.014,.078],[-.010,.074],[-.046,.049],[-.080,.024],[-.113,-.014],[-.142,-.063],[-.166,-.115],[-.180,-.155]],
    fondo:.066,scafo:[[.004,.014,.012],[.014,.05,.010]],vetro:[[0,.012,.0075],[.012,.06,.004]],occhi:[{c:[-.0965,-.103],r:.052,a:-.105,b:-.090,h:-.030},{c:[-.002,-.002],r:.047,a:-.013,b:.011,h:-.030}]}
}
// ---- Packets ----
function read(file){
  const b=fs.readFileSync(file),buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length),p=new Uint32Array(buf,0,1)[0]===0x32525453?32:28
  if(p===32)throw Error(file+': scaled packet')
  const [n,m]=new Uint32Array(buf,p,2),v=new Int16Array(buf,p+8,n*8),ix=[...new Uint32Array(buf,p+8+n*16,m)]
  const V=Array.from({length:n},(_,i)=>({p:[v[8*i]/U,v[8*i+1]/U,v[8*i+2]/U],n:[v[8*i+3]/32767,v[8*i+4]/32767,v[8*i+5]/32767],m:v[8*i+6],o:v[8*i+7]}))
  return {head:b.subarray(0,p),V,ix,n0:n,rest:b.subarray(p+8+n*16+m*4)}
}
function write(file,{head,V,ix,rest,n0}){
  // Every old point keeps its number: aero.js finds the Corsa's wing by the order
  // of the points, calipers.js the brakes at the very end of points and triangles.
  // New ones take the seats of those no longer used, the rest goes in before the brakes.
  const [,offset,radius,frontRadius,rear,front]=new Float32Array(head.buffer.slice(head.byteOffset,head.byteOffset+28))
  let pinze=n0,ruota=3;while(pinze){const {m,p}=V[pinze-1];if(m!==11&&m!==15&&m!==16&&m!==17)break
    const y=p[1]-(p[2]<0?frontRadius:radius),z=p[2]-(p[2]<0?front:rear);if(abs(abs(p[0])-offset)>.116||y*y+z*z>.0635)break
    const w=(p[2]<0?2:0)+(p[0]>0?1:0);if(w!==ruota){if(w!==ruota-1){pinze=n0;break}ruota=w}pinze--}
  if(ruota)pinze=n0
  const used=new Uint8Array(V.length);for(const i of ix)used[i]=1
  const to=new Int32Array(V.length),liberi=[];for(let i=0;i<pinze;i++){to[i]=i;if(!used[i])liberi.push(i)}
  // (in the middle of the seats that came free, that is among the old points of the
  // lamps: a crash sends only the changed pages to the card, and they must lie together)
  let nuovi=0;for(let i=n0;i<V.length;i++)if(used[i])nuovi++
  const extra=max(0,nuovi-liberi.length),qui=liberi[liberi.length>>1]??pinze;let s=0,k=qui
  for(let i=0;i<n0;i++)to[i]=i<qui?i:i+extra
  const seggi=liberi.map(i=>to[i]);for(let i=n0;i<V.length;i++)if(used[i])to[i]=s<seggi.length?seggi[s++]:k++
  const n=n0+extra,resto=new Set(liberi.slice(s))
  const corpo=[],freni=[];for(let i=0;i<ix.length;i+=3)(ix[i]>=pinze&&ix[i]<n0?freni:corpo).push(ix[i],ix[i+1],ix[i+2])
  const I=[...corpo,...freni],b=Buffer.alloc(8+n*16+I.length*4);b.writeUInt32LE(n,0);b.writeUInt32LE(I.length,4)
  V.forEach((q,i)=>{if(!used[i]&&!resto.has(i))return;const o=8+to[i]*16,N=nrm(q.n);for(let j=0;j<3;j++){b.writeInt16LE(round(q.p[j]*U),o+2*j);b.writeInt16LE(round(N[j]*32767),o+6+2*j)}b.writeInt16LE(q.m,o+12);b.writeInt16LE(q.o,o+14)})
  I.forEach((i,k)=>b.writeUInt32LE(to[i],8+n*16+4*k))
  fs.writeFileSync(file+'.tmp',Buffer.concat([head,b,rest]));fs.renameSync(file+'.tmp',file);console.log('   ',path.basename(file),'brakes at the end',n0-pinze);return n
}
const chiave=p=>round(p[0]*U)+','+round(p[1]*U)+','+round(p[2]*U)
function fogli(V,ix){ // sheets that hang together
  const w=new Map(),t=V.map((v,i)=>{const k=chiave(v.p);if(!w.has(k))w.set(k,i);return w.get(k)}),top=i=>{while(t[i]!==i)i=t[i]=t[t[i]];return i}
  for(let i=0;i<ix.length;i+=3){t[top(ix[i])]=top(ix[i+1]);t[top(ix[i+2])]=top(ix[i+1])}
  const G=new Map();V.forEach((_,i)=>{const k=top(i);if(!G.has(k))G.set(k,[]);G.get(k).push(i)});return [...G.values()]
}
function orlo(V,ix,set){ // the border of one sheet, in order
  const E=new Map();for(let i=0;i<ix.length;i+=3)if(set.has(ix[i]))for(let e=0;e<3;e++){const a=chiave(V[ix[i+e]].p),b=chiave(V[ix[i+(e+1)%3]].p),k=a<b?a+'|'+b:b+'|'+a;E.set(k,(E.get(k)||0)+1)}
  const N=new Map();for(const [k,c] of E)if(c===1){const [a,b]=k.split('|');for(const [x,y] of [[a,b],[b,a]]){if(!N.has(x))N.set(x,[]);N.get(x).push(y)}}
  const s=[...N.keys()][0],L=[];let q=s,z=null;do{L.push(q.split(',').map(v=>v/U));const o=N.get(q).filter(k=>k!==z);z=q;q=o[0]}while(q&&q!==s&&L.length<999);return L
}
function quadro(rim){ // the frame of a lamp: middle, outward normal, a, b
  const C=[0,1,2].map(j=>rim.reduce((s,p)=>s+p[j],0)/rim.length),S=Array(9).fill(0),T=[0,0,0]
  for(const p of rim){const v=[p[0]-C[0],p[1]-C[1],1];for(let i=0;i<3;i++){for(let j=0;j<3;j++)S[3*i+j]+=v[i]*v[j];T[i]+=v[i]*(p[2]-C[2])}}
  const det=m=>m[0]*(m[4]*m[8]-m[5]*m[7])-m[1]*(m[3]*m[8]-m[5]*m[6])+m[2]*(m[3]*m[7]-m[4]*m[6]),D=det(S),s=[0,1,2].map(k=>{const m=S.slice();for(let i=0;i<3;i++)m[3*i+k]=T[i];return det(m)/D})
  let N=nrm([s[0],s[1],-1]),A=nrm(cross([0,1,0],N));if(A[0]<0)A=A.map(v=>-v);let B=cross(N,A);if(B[1]<0)B=B.map(v=>-v)
  return {C,N,A,B,to:p=>{const d=[p[0]-C[0],p[1]-C[1],p[2]-C[2]];return [dot(d,A),dot(d,B),dot(d,N)]},from:q=>[0,1,2].map(j=>C[j]+A[j]*q[0]+B[j]*q[1]+N[j]*q[2])}
}
// Signed distance to a closed outline, inside positive.
const bordo=poly=>(a,b)=>{let d=1e9,ins=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [x1,y1]=poly[j],[x2,y2]=poly[i],dx=x2-x1,dy=y2-y1,s=max(0,min(1,((a-x1)*dx+(b-y1)*dy)/(dx*dx+dy*dy||1)));d=min(d,hypot(a-x1-s*dx,b-y1-s*dy));if((y1>b)!==(y2>b)&&a<(x2-x1)*(b-y1)/(y2-y1)+x1)ins=!ins}return ins?d:-d}
const tondo=(p,k=2)=>{for(;k--;)p=p.flatMap((q,i)=>{const r=p[(i+1)%p.length];return [[.75*q[0]+.25*r[0],.75*q[1]+.25*r[1]],[.25*q[0]+.75*r[0],.25*q[1]+.75*r[1]]]});return p}
const raggio=(poly,c,u)=>{let best=0;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [x1,y1]=poly[j],[x2,y2]=poly[i],dx=x2-x1,dy=y2-y1,D=u[0]*dy-u[1]*dx;if(abs(D)<1e-12)continue;const r=((x1-c[0])*dy-(y1-c[1])*dx)/D,s=((x1-c[0])*u[1]-(y1-c[1])*u[0])/D;if(r>0&&s>=-1e-9&&s<=1+1e-9)best=max(best,r)}return best}
const campo=(tri)=>(a,b)=>{let z=0,bd=1e9;for(const [p,q,r] of tri){const D=(q[1]-r[1])*(p[0]-r[0])+(r[0]-q[0])*(p[1]-r[1]);if(abs(D)<1e-12)continue;const u=((q[1]-r[1])*(a-r[0])+(r[0]-q[0])*(b-r[1]))/D,v=((r[1]-p[1])*(a-r[0])+(p[0]-r[0])*(b-r[1]))/D,w=1-u-v,o=max(0,-u,-v,-w);if(o<bd){bd=o;z=u*p[2]+v*q[2]+w*r[2]}if(!o)break}return z}
const passi=(L,t)=>L.reduce((s,[a,b,h])=>s+h*smooth(a,b,t),0)
// Cut away what lies inside (value > 0) of the listed triangles; new points on the edges, shared by both neighbours.
function taglia(V,ix,scelti,valore){
  const out=[],punti=new Map(),val=new Map(),v=i=>{if(!val.has(i))val.set(i,valore(V[i].p));return val.get(i)}
  const incrocio=(i,j)=>{const k=chiave(V[i].p)<chiave(V[j].p)?i+'|'+j:j+'|'+i;if(punti.has(k))return punti.get(k);let a=V[i],b=V[j],va=v(i);if(chiave(b.p)<chiave(a.p)){[a,b]=[b,a];va=v(j)}
    let lo=0,hi=1;const at=s=>a.p.map((q,m)=>q+(b.p[m]-q)*s);for(let n=0;n<22;n++){const s=(lo+hi)/2;if((valore(at(s))>0)===(va>0))lo=s;else hi=s}
    const s=(lo+hi)/2,n=V.length;V.push({p:at(s),n:a.n.map((q,m)=>q+(b.n[m]-q)*s),m:V[i].m,o:round(a.o+(b.o-a.o)*s)});punti.set(k,n);return n}
  let tolti=0
  for(let i=0;i<ix.length;i+=3){
    const t=[ix[i],ix[i+1],ix[i+2]]
    if(!scelti(t)){out.push(...t);continue}
    const s=t.map(k=>v(k)>0);if(!s.some(Boolean)){out.push(...t);continue}
    tolti++;if(s.every(Boolean))continue
    const poly=[];for(let e=0;e<3;e++){const a=t[e],b=t[(e+1)%3];if(!s[e])poly.push(a);if(s[e]!==s[(e+1)%3])poly.push(incrocio(a,b))}
    for(let k=2;k<poly.length;k++)out.push(poly[0],poly[k-1],poly[k])
  }
  return {ix:out,tolti}
}
const normali=(V,list,tri)=>{const S=new Map();for(const t of tri){const [a,b,c]=t.map(i=>V[i].p),n=cross(b.map((v,j)=>v-a[j]),c.map((v,j)=>v-a[j]));for(const i of t){const k=chiave(V[i].p),s=S.get(k)||[0,0,0];S.set(k,s.map((v,j)=>v+n[j]))}}for(const i of list){const n=S.get(chiave(V[i].p));if(n&&hypot(...n)>0)V[i].n=nrm(n)}}
const vetri={} // per car: what the clear cover needs to know
function lampada(car,id,lite,guida){
  const L=LAMPE[id]
  for(const s of [1,-1]){
    let {V,ix}=car;const sp=p=>[p[0]*s,p[1],p[2]] // one side at a time, the left one as the mirror of the right one
    const list=fogli(V,ix)
    let G=guida?.[s]
    const pav=lite?null:list.find(l=>l.length===L.piano&&l.every(i=>{const q=sp(V[i].p);return V[i].m===2&&q[0]>.45&&q[0]<.9&&q[2]< -1.6&&q[2]> -2.1}))
    if(!G){
      if(!pav)throw Error('car '+id+': no lamp floor')
      const set=new Set(pav),rim=orlo(V,ix,set).map(sp),F=quadro(rim),poly=rim.map(p=>F.to(p).slice(0,2)),tri=[]
      for(let i=0;i<ix.length;i+=3)if(set.has(ix[i]))tri.push([0,1,2].map(e=>F.to(sp(V[ix[i+e]].p))))
      G={F,poly,t:bordo(poly),h0:campo(tri)}
    }
    const {F,poly,t,h0}=G,pozza=tondo(L.catino),u=bordo(pozza),scafo=(a,b)=>passi(L.scafo,max(0,t(a,b))),vetro=(a,b)=>h0(a,b)+.0035+passi(L.vetro,max(0,t(a,b)))
    G.vetro=vetro
    // Parts of the lamp: everything that lies wholly over its outline.
    const pezzi=list.filter(l=>l.every(i=>{const [a,b,h]=F.to(sp(V[i].p));return h>-.055&&h<.14&&t(a,b)>-.014}))
    const fondo=lite?list.filter(l=>l.length>=36&&l.length<80&&l.every(i=>{const q=sp(V[i].p),[a,b,h]=F.to(q);return V[i].m===2&&q[2]< -1.6&&t(a,b)>-.045&&h-h0(a,b)<.02&&h>-.09})).sort((x,y)=>y.length-x.length)[0]:pav
    if(!fondo){console.log('  car',id,lite?'lite':'','side',s,'no floor found among',pezzi.map(l=>l.length).join(' '));continue}
    const via=new Set(fondo),occhi=L.occhi.map(()=>[])
    let mossi=0,stretto=0
    for(const l of pezzi){
      if(l===fondo)continue
      const q=l.map(i=>F.to(sp(V[i].p))),alto=max(...q.map(([a,b,h])=>h-h0(a,b))),k=L.occhi.findIndex(o=>q.every(([a,b])=>hypot(a-o.c[0],b-o.c[1])<o.r))
      if(k>=0&&alto>.02){occhi[k].push(l);continue}
      l.forEach((i,n)=>{const [a,b,h]=q[n];let z=h-scafo(a,b);const tetto=vetro(a,b)-.0035;if(t(a,b)>.006&&z>tetto){z=tetto;stretto++}V[i].p=sp(F.from([a,b,z]));mossi++})
    }
    // The projectors looked up into the sky by the slope of their rings, on tubes
    // that stood askew. Each is turned to look straight ahead, its tube runs
    // straight back, and it goes down to its place in the bowl.
    L.occhi.forEach((o,k)=>{
      const tutti=occhi[k].flat(),Q=new Map(tutti.map(i=>[i,{p:sp(V[i].p),n:sp(V[i].n)}])),lente=tutti.filter(i=>V[i].m===1),anello=tutti.filter(i=>V[i].m===4)
      const media=l=>[0,1,2].map(j=>l.reduce((c,i)=>c+Q.get(i).p[j],0)/l.length),c0=media(lente),n0=quadro(anello.map(i=>Q.get(i).p)).N,ax=cross(n0,[0,0,-1]),sn=hypot(...ax),cs=-n0[2],e=nrm(ax)
      const gira=v=>{const d=dot(e,v),x=cross(e,v);return v.map((q,j)=>q*cs+x[j]*sn+e[j]*d*(1-cs))}
      for(const q of Q.values()){q.p=gira(q.p.map((v,j)=>v-c0[j]));q.n=gira(q.n)}
      const tubo=tutti.filter(i=>V[i].m===2),zz=tubo.map(i=>Q.get(i).p[2]),z0=min(...zz),z1=max(...zz),A=media(tubo.filter(i=>Q.get(i).p[2]<z0+.012)),B=media(tubo.filter(i=>Q.get(i).p[2]>z1-.012)),mx=(B[0]-A[0])/(B[2]-A[2]),my=(B[1]-A[1])/(B[2]-A[2])
      for(const i of tubo){const q=Q.get(i),r=max(0,q.p[2]-z0-.006);q.p[0]-=mx*r;q.p[1]-=my*r;if(r>.004)q.n[2]=0}
      const c1=F.from([o.a,o.b,h0(o.a,o.b)+o.h]);for(const i of tutti){const q=Q.get(i);V[i].p=sp(q.p.map((v,j)=>v+c1[j]));V[i].n=sp(q.n)}
      if(!lite&&s>0)console.log('    projector turned',(Math.asin(sn)*180/PI).toFixed(1)+' degrees','from',c0.map(v=>v.toFixed(3)).join(' '),'to',c1.map(v=>v.toFixed(3)).join(' '))
    })
    // The skin below, opened a little inside the rim.
    const parti=new Set(pezzi.flat()),collo=new Set(list.filter(l=>l.length<600&&!l.some(i=>parti.has(i))&&l.every(i=>{const q=sp(V[i].p);return V[i].m===0&&q[0]>.4&&q[2]< -1.6})).flat())
    const cut=taglia(V,ix,x=>!parti.has(x[0])&&!collo.has(x[0])&&V[x[0]].m===0&&x.some(i=>{const q=sp(V[i].p);return q[0]>.3&&q[2]< -1.5}),p=>{const [a,b,h]=F.to(sp(p));return h<-.075||h>.06||p[0]*s<0?-1:t(a,b)-.006})
    // The new floor: a shelf that sinks from the rim, and the bowl.
    ix=cut.ix.filter((_,i,A)=>!via.has(A[i-i%3]))
    const K=lite?28:72,c=pozza.reduce((q,p)=>[q[0]+p[0]/pozza.length,q[1]+p[1]/pozza.length],[0,0])
    const riva=lite?[0,.4,1]:[0,.035,.08,.14,.22,.32,.44,.58,.74,.88,1],coppa=lite?[.12,.4,.75]:[.02,.06,.12,.2,.3,.42,.56,.72,.88]
    const righe=[],nuovi=[],metti=(a,b,h,occ)=>{const i=V.length;V.push({p:sp(F.from([a,b,h])),n:[0,1,0],m:2,o:occ});nuovi.push(i);return i}
    for(const g of riva)righe.push(Array.from({length:K},(_,k)=>{const w=[cos(k/K*2*PI),sin(k/K*2*PI)],r0=raggio(poly,c,w)-.0005,r1=raggio(pozza,c,w),r=r0+(r1-r0)*g,a=c[0]+w[0]*r,b=c[1]+w[1]*r;return metti(a,b,h0(a,b)-scafo(a,b),round(205-60*g))}))
    for(const g of coppa)righe.push(Array.from({length:K},(_,k)=>{const w=[cos(k/K*2*PI),sin(k/K*2*PI)],r=raggio(pozza,c,w)*(1-g),a=c[0]+w[0]*r,b=c[1]+w[1]*r;return metti(a,b,h0(a,b)-scafo(a,b)-L.fondo*sqrt(1-(1-g)**3),round(145-85*smooth(0,.5,g)))}))
    const centro=metti(c[0],c[1],h0(...c)-scafo(...c)-L.fondo,60),tri=[],posa=(x,y,z)=>{tri.push(s>0?[x,y,z]:[x,z,y])}
    for(let r=1;r<righe.length;r++)for(let k=0;k<K;k++){const j=(k+1)%K,A=righe[r-1],B=righe[r];posa(A[k],A[j],B[j]);posa(A[k],B[j],B[k])}
    for(let k=0;k<K;k++)posa(righe[righe.length-1][k],righe[righe.length-1][(k+1)%K],centro)
    // winding: the first big triangle must look outwards
    const [x,y,z]=tri[tri.length-1].map(i=>V[i].p),w=cross(y.map((v,j)=>v-x[j]),z.map((v,j)=>v-x[j]));if(dot(sp(w),F.N)<0)for(const q of tri)[q[1],q[2]]=[q[2],q[1]]
    normali(V,nuovi,tri);for(const q of tri)ix.push(...q)
    car.ix=ix;(vetri[id]||={})[s]=G
    console.log('  car',id,lite?'lite':'full','side',s,'parts',pezzi.length,'moved',mossi,'held under the cover',stretto,'eyes',occhi.map(l=>l.length).join('+'),'skin triangles cut',cut.tolti,'floor',tri.length)
  }
}
// The Strale's lamps come up in pods of their own, two to a pod, on a plate
// under a box of glass four centimetres thick. Now the plate is a dark recess in
// the face of the pod, the lamps stand in it, and one flat pane closes it.
function baule(car,lite,guida){
  const occhi=[{c:[-.057,-.003],r:.066},{c:[.059,-.003],r:.062}],D=.056,giu=.034
  for(const s of [1,-1]){
    let {V,ix}=car;const sp=p=>[p[0]*s,p[1],p[2]],list=fogli(V,ix),qui=l=>l.every(i=>{const q=sp(V[i].p);return q[0]>.44&&q[0]<.77&&q[1]>.59&&q[1]<.9&&q[2]< -1.3&&q[2]> -1.87})
    const pod=list.filter(qui),piastra=pod.find(l=>l.length===41&&l.every(i=>V[i].m===3))
    let G=guida?.[s];if(!G){const rim=orlo(V,ix,new Set(piastra)).map(sp),F=quadro(rim),poly=rim.map(p=>F.to(p).slice(0,2));G={F,poly,t:bordo(poly),h0:()=>0};G.vetro=(a,b)=>.0046+.0022*smooth(0,.009,G.t(a,b))+.0035*smooth(.008,.05,G.t(a,b));G.orlo=null}
    const {F,poly}=G,h=i=>F.to(sp(V[i].p))
    const casa=pod.find(l=>l.some(i=>V[i].m===2)&&l.some(i=>h(i)[2]< -.3)),via=new Set([...(piastra||[]),...pod.filter(l=>l.length===8&&l.every(i=>{const [a,b,c]=h(i);return abs(a)<.02&&abs(c)<.007})).flat()]) // (with the plate go the two stubs of a bar that stood on it)
    for(const [k,o] of occhi.entries()){
      const miei=pod.filter(l=>l!==casa&&l!==piastra&&l.every(i=>{const [a,b,c]=h(i);return Math.hypot(a-o.c[0],b-o.c[1])<o.r&&c>-.02})&&l.some(i=>h(i)[2]>.014)).flat()
      const Q=new Map(miei.map(i=>[i,{p:sp(V[i].p),n:sp(V[i].n)}])),media=l=>[0,1,2].map(j=>l.reduce((c,i)=>c+Q.get(i).p[j],0)/l.length),lente=miei.filter(i=>V[i].m===1),anello=miei.filter(i=>V[i].m===4)
      const c0=media(lente),n0=anello.length>8?quadro(anello.map(i=>Q.get(i).p)).N:F.N,ax=cross(n0,[0,0,-1]),sn=hypot(...ax),cs=-n0[2],e=nrm(ax),gira=v=>{const d=dot(e,v),x=cross(e,v);return v.map((q,j)=>q*cs+x[j]*sn+e[j]*d*(1-cs))}
      const [a,b,c]=F.to(c0),c1=F.from([a,b,c-giu]);for(const i of miei){const q=Q.get(i);V[i].p=sp(gira(q.p.map((v,j)=>v-c0[j])).map((v,j)=>v+c1[j]));V[i].n=sp(gira(q.n))}
      if(s>0)console.log('    projector',k,lite?'lite':'full','points',miei.length,'turned',(Math.asin(sn)*180/PI).toFixed(1),'from',c0.map(v=>v.toFixed(3)).join(' '),'to',c1.map(v=>v.toFixed(3)).join(' '))
    }
    // The face of the pod, with a window as large as the plate was.
    const faccia=new Set(casa.filter(i=>abs(h(i)[2]+.0101)<.0007)),orloCasa=[],giusta=x=>x.every(i=>faccia.has(i)),I=[],E=new Map()
    for(let i=0;i<ix.length;i+=3){const x=[ix[i],ix[i+1],ix[i+2]];if(via.has(x[0]))continue;if(giusta(x)){for(let e=0;e<3;e++){const p=chiave(V[x[e]].p),q=chiave(V[x[(e+1)%3]].p),k=p<q?p+'|'+q:q+'|'+p,o=E.get(k)||{n:0,i:x[e],j:x[(e+1)%3]};o.n++;E.set(k,o)}continue}I.push(...x)}
    const dopo=new Map();for(const o of E.values())if(o.n===1)dopo.set(chiave(V[o.i].p),o)
    let q=[...dopo.keys()][0];const primo=q;do{const o=dopo.get(q);orloCasa.push(o.i);q=chiave(V[o.j].p)}while(q!==primo&&orloCasa.length<99)
    const buco=poly.map(([a,b])=>{const i=V.length;V.push({p:sp(F.from([a,b,-.0101])),n:sp(F.N),m:2,o:150});return i}),area=l=>l.reduce((c,p,i)=>{const r=l[(i+1)%l.length];return c+p[0]*r[1]-r[0]*p[1]},0)
    let O=orloCasa.map(i=>({i,p:h(i)})),B=buco.map((i,k)=>({i,p:poly[k]}));if(area(O.map(o=>o.p))<0)O.reverse();if(area(B.map(o=>o.p))>0)B.reverse()
    const punti=[...O,...B].map(o=>o.i),faces=ShapeUtils.triangulateShape(O.map(o=>new Vector2(o.p[0],o.p[1])),[B.map(o=>new Vector2(o.p[0],o.p[1]))])
    const orienta=x=>{const [a,b,c]=x.map(i=>sp(V[i].p)),w=cross(b.map((v,j)=>v-a[j]),c.map((v,j)=>v-a[j]));return (dot(w,F.N)>0)===(s>0)?x:[x[0],x[2],x[1]]}
    for(const x of faces)I.push(...orienta(x.map(k=>punti[k])))
    // The recess.
    const K=lite?28:72,passi_=lite?[0,.1,.35]:[0,.012,.03,.06,.1,.16,.25,.4,.65],nuovi=[],tri=[],righe=passi_.map(g=>Array.from({length:K},(_,k)=>{const w=[cos(k/K*2*PI),sin(k/K*2*PI)],r=raggio(poly,[0,0],w)*(1-g),i=V.length;V.push({p:sp(F.from([w[0]*r,w[1]*r,.0002-D*sqrt(1-(1-min(1,g*3.2))**3)])),n:[0,0,-1],m:3,o:round(170-110*smooth(0,.25,g))});nuovi.push(i);return i}))
    const centro=V.length;V.push({p:sp(F.from([0,0,-D])),n:[0,0,-1],m:3,o:60});nuovi.push(centro)
    for(let r=1;r<righe.length;r++)for(let k=0;k<K;k++){const j=(k+1)%K,A=righe[r-1],C=righe[r];tri.push([A[k],A[j],C[j]],[A[k],C[j],C[k]])}
    for(let k=0;k<K;k++)tri.push([righe.at(-1)[k],righe.at(-1)[(k+1)%K],centro])
    const [x,y,z]=tri.at(-1).map(i=>sp(V[i].p)),w=cross(y.map((v,j)=>v-x[j]),z.map((v,j)=>v-x[j]));if((dot(w,F.N)>0)!==(s>0))for(const q of tri)[q[1],q[2]]=[q[2],q[1]]
    normali(V,nuovi,tri);for(const q of tri)I.push(...q)
    car.ix=I;(vetri[2]||={})[s]=G
    console.log('  car 2',lite?'lite':'full','side',s,'face',orloCasa.length,'triangles',faces.length,'recess',tri.length,'plate',piastra?.length??0)
  }
}
// The mouths of the two mid-engined cars were plates of grey plastic a centimetre
// in front of the painted sheet, with a honeycomb drawn on them. The sheet is cut
// open behind each, the plate goes six centimetres back and is dark, walls lead
// to it, and the honeycomb and the blades stand free in front of the hole.
function bocche(car,nome,lite){
  let {V,ix}=car,n=0
  for(const l of fogli(V,ix)){
    if(l.length<20||!l.every(i=>V[i].m===3))continue
    const lo=[9,9,9],hi=[-9,-9,-9];let nz=0;for(const i of l){nz+=V[i].n[2]/l.length;for(let j=0;j<3;j++){lo[j]=min(lo[j],V[i].p[j]);hi[j]=max(hi[j],V[i].p[j])}}
    if(nz>-.6||lo[1]<.1||hi[1]>.6||lo[2]> -1.95||hi[2]> -1.9||hi[0]-lo[0]<.22||hi[1]-lo[1]<.13)continue
    const rim=orlo(V,ix,new Set(l)).map(p=>[...p]),poly=rim.map(p=>[p[0],p[1]]),dentro=bordo(poly),D=.06,set=new Set(l)
    // (up to twelve millimetres of sheet stay under the frame)
    const r=taglia(V,ix,q=>!set.has(q[0])&&V[q[0]].m===0&&q.every(i=>{const [x,y,z]=V[i].p;return z< -1.75&&x>lo[0]-.12&&x<hi[0]+.12&&y>lo[1]-.12&&y<hi[1]+.12}),p=>dentro(p[0],p[1])-.004)
    ix=r.ix
    for(const i of l){V[i].p=[V[i].p[0],V[i].p[1],V[i].p[2]+D];V[i].m=19;V[i].o=round(V[i].o*.3)}
    const c=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2],N=rim.length;let giro=0;for(let k=0;k<N;k++){const a=rim[k],b=rim[(k+1)%N];giro+=a[0]*b[1]-b[0]*a[1]}
    const w=rim.map((p,k)=>{const a=rim[(k+N-1)%N],b=rim[(k+1)%N],e=nrm([b[0]-a[0],b[1]-a[1],0]),v=giro>0?[-e[1],e[0],0]:[e[1],-e[0],0],i=V.length;V.push({p:[p[0],p[1],p[2]-.002],n:v,m:19,o:110},{p:[p[0],p[1],p[2]+D],n:v,m:19,o:30});return i})
    for(let k=0;k<N;k++){const a=w[k],b=w[(k+1)%N];for(const q of [[a,b,b+1],[a,b+1,a+1]]){const [x,y,z]=q.map(i=>V[i].p),g=cross(y.map((v,j)=>v-x[j]),z.map((v,j)=>v-x[j]));ix.push(...(dot(g,V[q[0]].n)>0?q:[q[0],q[2],q[1]]))}}
    n++;console.log('  car',nome,'mouth',c.map(v=>v.toFixed(2)).join(' '),'plate',l.length,'rim',N,'sheet cut',r.tolti)
  }
  car.ix=ix;return n
}
// ---- The clear covers ----
function coperture(file,out){
  const b=fs.readFileSync(file),buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length),parti=[b.subarray(0,4)];let at=4
  for(let id=0;id<3;id++){
    const [n,count,split]=new Uint32Array(buf,at,3);at+=12;const v=new Int16Array(buf,at,8*n),by=new Uint8Array(buf,at,16*n),ix=new Uint16Array(buf,at+n*16,count),raw=b.subarray(at-12,at+n*16+count*2);at+=n*16+count*2
    const G=vetri[id];if(!G){parti.push(Buffer.from(raw));continue}
    const V=[],I=[];let prima=0,dopo=0,storti=0
    for(let i=0;i<n;i++)if(v[8*i+2]<0){const s=v[8*i]<0?-1:1,{F,h0}=G[s],[x,y,h]=F.to([v[8*i]/U*s,v[8*i+1]/U,v[8*i+2]/U]);prima=max(prima,h-h0(x,y))}
    if(prima<.03)throw Error('car '+id+': the cover is flat already')
    for(const s of [1,-1]){
      const {F,poly,t,vetro,h0}=G[s],K=72,c=poly.reduce((q,p)=>[q[0]+p[0]/poly.length,q[1]+p[1]/poly.length],[0,0]),righe=[],tri=[],mie=[]
      // rings at a distance from the rim: the bonded lip, the round edge, the flat middle
      const passo=[[0,255,255,0],[.0026,255,255,0],[.005,0,210,120],[.0085,0,120,160],[.013,0,50,120],[.020,0,10,60],[.030,0,0,20],[.043,0,0,0]]
      const metti=(x,y,[,seal,edge,shoulder])=>{const i=V.length,h=vetro(x,y);dopo=max(dopo,h-h0(x,y));V.push({p:[...F.from([x,y,h])].map((q,j)=>j?q:q*s),n:[0,1,0],f:[seal,edge,id,shoulder]});mie.push(i);return i}
      const spicchi=Array.from({length:K},(_,k)=>{const w=[cos(k/K*2*PI),sin(k/K*2*PI)],R=raggio(poly,c,w)-1e-5,r=passo.map(([d])=>{if(!d)return R;let lo=0,hi=R;if(t(c[0],c[1])<=d)return 0;for(let q=0;q<30;q++){const m=(lo+hi)/2;if(t(c[0]+w[0]*m,c[1]+w[1]*m)>d)lo=m;else hi=m}return lo});return {w,r}})
      passo.forEach((o,j)=>righe.push(spicchi.map(({w,r})=>metti(c[0]+w[0]*r[j],c[1]+w[1]*r[j],o))))
      for(const g of [.72,.45,.2])righe.push(spicchi.map(({w,r})=>metti(c[0]+w[0]*r[r.length-1]*g,c[1]+w[1]*r[r.length-1]*g,[0,0,0,0])))
      const centro=metti(c[0],c[1],[0,0,0,0]),L=righe[righe.length-1]
      for(let r=1;r<righe.length;r++)for(let k=0;k<K;k++){const j=(k+1)%K,A=righe[r-1],B=righe[r];tri.push([A[k],A[j],B[j]],[A[k],B[j],B[k]])}
      for(let k=0;k<K;k++)tri.push([L[k],L[(k+1)%K],centro])
      const [x,y,z]=tri[tri.length-1].map(i=>V[i].p),w=cross(y.map((q,j)=>q-x[j]),z.map((q,j)=>q-x[j]));if(dot([w[0]*s,w[1],w[2]],F.N)<0)for(const q of tri)[q[1],q[2]]=[q[2],q[1]]
      normali(V,mie,tri)
      for(const x of tri){const [p,q,r]=x.map(i=>V[i].p),w=cross(q.map((c,j)=>c-p[j]),r.map((c,j)=>c-p[j])),m=nrm(x.reduce((c,i)=>c.map((e,j)=>e+V[i].n[j]),[0,0,0]));if(hypot(...w)<1e-10||dot(nrm(w),m)<.3)storti++;I.push(...x)}
    }
    const front=I.length,mappa=new Map();for(let k=split;k<count;k++){const i=ix[k];if(!mappa.has(i)){mappa.set(i,V.length);V.push({q:[...v.subarray(8*i,8*i+6)],f:[...by.subarray(16*i+12,16*i+16)]})}I.push(mappa.get(i))}
    const o=Buffer.alloc(12+V.length*16+I.length*2);o.writeUInt32LE(V.length,0);o.writeUInt32LE(I.length,4);o.writeUInt32LE(front,8)
    V.forEach((x,i)=>{const p=12+16*i,q=x.q||[...x.p.map(c=>round(c*U)),...x.n.map(c=>round(c*32767))];q.forEach((c,j)=>o.writeInt16LE(c,p+2*j));x.f.forEach((c,j)=>o.writeUInt8(c,p+12+j))})
    I.forEach((x,k)=>o.writeUInt16LE(x,12+V.length*16+2*k));parti.push(o)
    console.log('  cover',id,'crown over the curve of the wing',(prima*1e3).toFixed(0),'->',(dopo*1e3).toFixed(1),'mm, points',n,'->',V.length,'triangles',count/3,'->',I.length/3,'bad',storti)
  }
  fs.writeFileSync(out,Buffer.concat(parti))
}
fs.mkdirSync(to,{recursive:true})
for(const id of [0,1]){
  const car=read(path.join(from,id+'.car')),n0=car.V.length;lampada(car,id,false);bocche(car,id+'.car',false);const n=write(path.join(to,id+'.car'),car);console.log(id+'.car',n0,'->',n,'points',car.ix.length/3,'triangles')
  const low=read(path.join(from,id+'-lite.car')),m0=low.V.length;lampada(low,id,true,vetri[id]);bocche(low,id+'-lite.car',true);console.log(id+'-lite.car',m0,'->',write(path.join(to,id+'-lite.car'),low),'points',low.ix.length/3,'triangles')
}
{
  const car=read(path.join(from,'2.car')),n0=car.V.length;baule(car,false);console.log('2.car',n0,'->',write(path.join(to,'2.car'),car),'points',car.ix.length/3,'triangles')
  const low=read(path.join(from,'2-lite.car')),m0=low.V.length;baule(low,true,vetri[2]);console.log('2-lite.car',m0,'->',write(path.join(to,'2-lite.car'),low),'points',low.ix.length/3,'triangles')
}
coperture(path.join(from,'lampglass.bin'),path.join(to,'lampglass.bin'))
