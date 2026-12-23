// Stecche • what is stiff stays stiff when the sheet round it is folded. Lamps, plates, mirrors, a siren, a push bar stood in the folds like foil: every corner of
// them went its own way. Now a lamp is pushed back and turned as a whole, to the place that fits its corners best; a bar (push bar, bumper of chrome, rails,
// the blade of the plow) is bent too, but smoothly and once. One lamp on the side of a hard blow is torn from its seat and hangs in front of it.
// No imports: the worker takes this file as it is. Which corners they are says the garage (shapes[…].parts in fleet.js), for the full bodies.
const {abs,cos,hypot,max,min,sin,sqrt}=Math
const smooth=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const CORPO=/^(fog|plate|mirror|bell|siren|beacon|spot|cap|spare|tip|marker|box|stop|plow)/,STANGA=/^(pushbar|rail|rack|roofbar|bar[FR]$|spoiler|arm$|frame|blade)/
// parts: names and ranges [first, end) of one body. What comes back can be sent to the worker: [first, end, kind], kind 0 stiff, 1 a bar, 2 a lamp, 3 the blade;
// 5: a number plate; 4: a bumper of steel that has no name is to be looked for (the trucks and the bus; what goes across the nose of a car of today is plastic and gives way).
export const stecche=(parts,file)=>[...Object.entries(parts??{}).filter(([,r])=>Array.isArray(r)&&r.length===2).map(([k,[a,b]])=>[a,b,k==='blade'?3:/^lamp/.test(k)?2:/^plate/.test(k)?5:STANGA.test(k)?1:CORPO.test(k)||k==='bar'?0:-1]).filter(q=>q[2]>=0&&q[1]-q[0]>20),.../^(farm|fire|bus|ridge)$/.test(file)?[[0,0,4]]:[]]

// The bumper of a truck or an old car is one bar of steel or chrome right across the end; it has no name, so it is looked for: joined corners of a hard finish, as
// broad as the car, low, near the end. What lies in it (the iron behind the chrome) belongs to it. One list of corners for the nose, one for the tail.
const FERRO=new Set([4,5,16,19,40,43,51,65])
function paraurti({rest,ids,idx}){
  let z0=9,z1=-9;for(let i=2;i<rest.length;i+=3){z0=min(z0,rest[i]);z1=max(z1,rest[i])}
  const out=[]
  for(const e of [-1,1]){
    const v=[],qui=new Map(),capo=new Map(),luogo=j=>((Math.round(rest[j]*2e3)+4096)*8192+Math.round(rest[j+1]*2e3)+1024)*32768+Math.round((e<0?rest[j+2]-z0:z1-rest[j+2])*2e3)
    for(let i=0,j=0;j<rest.length;i++,j+=3)if((e<0?rest[j+2]-z0:z1-rest[j+2])<.8&&rest[j+1]<1&&FERRO.has(ids[2*i])){qui.set(i,v.length);v.push(i)}
    if(v.length<60)continue
    const F=Int32Array.from(v,(_,k)=>k),find=k=>{while(F[k]!==k){F[k]=F[F[k]];k=F[k]}return k}
    v.forEach((i,k)=>{const l=luogo(3*i),o=capo.get(l);if(o===undefined)capo.set(l,k);else F[find(k)]=find(o)})
    for(let t=0;t<idx.length;t+=3){const a=qui.get(idx[t]);if(a===undefined)continue;for(const q of [1,2]){const b=qui.get(idx[t+q]);if(b!==undefined)F[find(b)]=find(a)}}
    const B=new Map();v.forEach((i,k)=>{const r=find(k),j=3*i;let b=B.get(r);if(!b)B.set(r,b=[9,-9,9,-9,9,-9]);for(let c=0;c<3;c++){b[2*c]=min(b[2*c],rest[j+c]);b[2*c+1]=max(b[2*c+1],rest[j+c])}})
    const suo=v.filter((_,k)=>{const b=B.get(find(k));return b[1]-b[0]>1.5&&b[3]-b[2]<.36&&b[3]+b[2]<1.7&&b[5]-b[4]<.6})
    if(suo.length>60)out.push(suo)
  }
  return out
}

// Lamps without a name (the school bus): from their mirrors and bulbs on, whatever lies beside them in the list and in the same box.
const OTTICA=new Set([10,13,55,56,57])
function fari({rest,ids}){
  let z0=9;for(let i=2;i<rest.length;i+=3)z0=min(z0,rest[i])
  const out=[]
  for(const e of [-1,1]){
    const b=[9,-9,9,-9,9,-9];let da=1e9,fin=-1
    for(let i=0,j=0;j<rest.length;i++,j+=3)if(OTTICA.has(ids[2*i])&&rest[j]*e>.4&&rest[j+1]<1.3&&rest[j+2]<z0+.5){da=min(da,i);fin=max(fin,i);for(let c=0;c<3;c++){b[2*c]=min(b[2*c],rest[j+c]);b[2*c+1]=max(b[2*c+1],rest[j+c])}}
    if(fin-da<60||fin-da>9000)continue
    const suo=i=>i>=0&&i<ids.length/2&&ids[2*i]!==0&&[0,1,2].every(c=>rest[3*i+c]>b[2*c]-.05&&rest[3*i+c]<b[2*c+1]+.05)
    while(suo(da-1))da--;while(suo(fin+1))fin++
    let dentro=0;for(let i=da;i<=fin;i++)if(suo(i))dentro++
    if(dentro>.98*(fin+1-da))out.push([da,fin+1,2])
  }
  return out
}

// The sheets with the letters of the plates (targhette in vernice.js): the last corners of the list, fifteen each, a millimetre and a half before the plate.
function lettere({rest,ids}){
  const out=[]
  for(let a=rest.length/3-15;a>=0&&out.length<2;a-=15){if(![0,4,10,14].every(k=>ids[2*(a+k)]===11&&abs(abs(rest[3*(a+k)])-.1545)<.001))break;out.push(a)}
  return out
}
const SOTTO=new Set([2,3,4,11,12,13,51])

// The turn that fits best (Müller and others, 2016): q is a quaternion, A the sum of moved × sound corner.
function gira(q,A){
  for(let k=0;k<16;k++){
    const [x,y,z,w]=q,a=[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)],b=[2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)],c=[2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]
    const t=[0,0,0];let s=0
    for(const [u,v] of [[a,0],[b,1],[c,2]]){const X=A[v],Y=A[3+v],Z=A[6+v];t[0]+=u[1]*Z-u[2]*Y;t[1]+=u[2]*X-u[0]*Z;t[2]+=u[0]*Y-u[1]*X;s+=u[0]*X+u[1]*Y+u[2]*Z}
    const f=1/(abs(s)+1e-9),l=hypot(...t)*f;if(l<1e-7)break
    const h=sin(l/2)/l*f,i=t[0]*h,j=t[1]*h,m=t[2]*h,n=cos(l/2)
    q[0]=n*x+i*w+j*z-m*y;q[1]=n*y-i*z+j*w+m*x;q[2]=n*z+i*y-j*x+m*w;q[3]=n*w-i*x-j*y-m*z
    const r=1/hypot(...q);for(let e=0;e<4;e++)q[e]*=r
  }
  return q
}
const ruota=(q,x,y,z,out)=>{const [a,b,c,w]=q,u=2*(b*z-c*y),v=2*(c*x-a*z),t=2*(a*y-b*x);out[0]=x+w*u+b*t-c*v;out[1]=y+w*v+c*u-a*t;out[2]=z+w*t+a*v-b*u;return out}
// M x = b for a small symmetric M, three right sides
function risolvi(M,B,n){
  for(let i=0;i<n;i++){
    const d=M[i*n+i]+1e-9
    for(let r=i+1;r<n;r++){const f=M[r*n+i]/d;if(!f)continue;for(let c=i;c<n;c++)M[r*n+c]-=f*M[i*n+c];for(let k=0;k<3;k++)B[r*3+k]-=f*B[i*3+k]}
  }
  for(let i=n-1;i>=0;i--)for(let k=0;k<3;k++){let s=B[i*3+k];for(let c=i+1;c<n;c++)s-=M[i*n+c]*B[c*3+k];B[i*3+k]=s/(M[i*n+i]+1e-9)}
  return B
}
// The step for the solver (damage-core.js): (corners, touched, list of the moved ones, how many, state of this one car) => how many. stato.colpo: the blow itself.
export function irrigidisci(source){
  const {rest,stecche:L}=source
  if(!L?.length)return null
  const pezzi=[]
  const cerca=L.some(q=>q[2]===4),fogli=lettere(source),presi=new Set()
  for(const [a,b_,tipo,elenco] of [...L.filter(q=>q[2]!==4),...!cerca||L.some(q=>q[2]===2)?[]:fari(source),...cerca?paraurti(source).map(v=>[0,0,1,v]):[],...fogli.map(f=>[f,f+15,6])]){
    let v=elenco??null;const lo=[9,9,9],hi=[-9,-9,-9],m=[0,0,0]
    // Plate and letters are one part: bent each for itself the plate came to lie before its letters, and the pumper had a white one.
    if(tipo===5){
      const b=[9,-9,9,-9,9,-9];v=[];for(let i=a;i<b_;i++){v.push(i);for(let c=0;c<3;c++){b[2*c]=min(b[2*c],rest[3*i+c]);b[2*c+1]=max(b[2*c+1],rest[3*i+c])}}
      for(const f of fogli)if(!presi.has(f)&&[1,2].every(c=>rest[3*f+21+c]>b[2*c]-.02&&rest[3*f+21+c]<b[2*c+1]+.02)){presi.add(f);for(let i=f;i<f+15;i++)v.push(i)}
    }
    // (a plate without a name: the sheet, and what lies under it)
    if(tipo===6){
      if(presi.has(a))continue
      const y=rest[3*a+22],z=rest[3*a+23];v=[];for(let i=0,j=0;j<rest.length;i++,j+=3)if(i>=a&&i<b_||i<fogli.at(-1)&&abs(rest[j])<.165&&abs(rest[j+1]-y)<.09&&abs(rest[j+2]-z)<.03&&SOTTO.has(source.ids[2*i]))v.push(i)
    }
    if(tipo===3){let z0=9;for(let i=a;i<b_;i++)z0=min(z0,rest[3*i+2]);v=[];for(let i=a;i<b_;i++)if(rest[3*i+2]<z0+.72)v.push(i)} // (the arms that lift it give way)
    const n=v?v.length:b_-a;if(n<15)continue
    for(let k=0;k<n;k++){const j=3*(v?v[k]:a+k);for(let e=0;e<3;e++){const x=rest[j+e];m[e]+=x/n;lo[e]=min(lo[e],x);hi[e]=max(hi[e],x)}}
    // (a strip of light across the nose is let into the sheet and folds with it)
    if(tipo===1){let luce=0;for(let k=0;k<n;k++){const f=source.ids[2*(v?v[k]:a+k)];if(f===3||f>6&&f<11||f===13||f>54&&f<58)luce++}if(luce>.6*n)continue}
    // A lamp of today runs back along the wing in a thin strip: that end stays in the sheet, only the lamp itself is stiff.
    let peso=null;if(tipo===2&&hi[2]-lo[2]>.3){peso=new Float32Array(n);const z=m[2]<0?lo[2]:hi[2];for(let k=0;k<n;k++)peso[k]=1-smooth(.26,.42,abs(rest[3*(a+k)+2]-z))}
    const d=[0,1,2].map(e=>hi[e]-lo[e]),asse=[0,1,2].sort((i,j)=>d[j]-d[i])
    pezzi.push({a,v:v&&Uint32Array.from(v),n,peso,tipo:tipo===6?5:tipo,m,lo,hi,u:asse[0],w:asse[1],lu:2/max(.05,d[asse[0]]),lw:2/max(.05,d[asse[1]]),largo:asse[0]===0&&d[0]>1.4&&tipo===1,mu:(lo[asse[0]]+hi[asse[0]])/2,mw:(lo[asse[1]]+hi[asse[1]])/2,alto:d[1],passo:max(1,Math.floor(n/900))})
  }
  // A plate that is screwed to a bar (bumper, push bar) goes where the bar goes: bars first, plates last.
  pezzi.sort((a,b)=>(a.tipo===5)-(b.tipo===5))
  for(const s of pezzi)if(s.tipo===5){const i=pezzi.findIndex(b=>b.tipo===1&&[0,1,2].every(e=>s.m[e]>b.lo[e]-(e?.09:0)&&s.m[e]<b.hi[e]+(e?.09:0)));if(i>=0)s.su=i}
  return (p,touched,indices,count,stato={})=>{
    const f=stato.colpo,di=stato.pezzi??=pezzi.map(()=>({q:[0,0,0,1],giu:0})),lato=f?abs(f.px)>.06?Math.sign(f.px):sin(47*f.D)>0?1:-1:0
    for(const [at,s] of pezzi.entries()){
      const {a,v,n,m,tipo,peso}=s,io=di[at];let hit=false;for(let k=0;k<n;k++)if(touched[v?v[k]:a+k]){hit=true;break}
      io.mosso=hit
      const b=s.su==null?null:di[s.su];if(b?.dove&&(hit||b.mosso)){
        const o=[0,0,0];hit=true;for(let k=0;k<n;k++){const j=3*(v?v[k]:a+k);b.dove(j,o);p[j]=o[0];p[j+1]=o[1];p[j+2]=o[2]}
      }
      if(!hit)continue
      // the middle of its corners as they are now, and the turn
      const c=[0,0,0],A=[0,0,0,0,0,0,0,0,0];let t=0
      // A bumper is held by two horns of the frame: where it was struck it is bent to a V, so that its ends stand out, and rolled under a little there. (The V is
      // taken off before the fit and put on again after it.)
      const vi=io.v??=[],spinge=(x,y)=>{let z=0;for(const [cx,K] of vi){const t=min(1,abs(x-cx)/.78);const g=t<.05?.5*(t*t/.05+.05):t;z+=K*(.45*(1-g)*(m[1]-y)/s.alto-g)}return z}
      if(vi.length)for(let k=0;k<n;k++){const j=3*(v?v[k]:a+k);p[j+2]-=spinge(rest[j],rest[j+1])}
      const r0=[0,0,0];for(let k=0;k<n;k+=s.passo){if(peso&&peso[k]<.6)continue;const j=3*(v?v[k]:a+k);t++;for(let e=0;e<3;e++){c[e]+=p[j+e];r0[e]+=rest[j+e]}}
      if(t<8)continue
      for(let e=0;e<3;e++){c[e]/=t;r0[e]/=t}
      for(let k=0;k<n;k+=s.passo){if(peso&&peso[k]<.6)continue;const j=3*(v?v[k]:a+k);for(let e=0;e<3;e++)for(let g=0;g<3;g++)A[3*e+g]+=(p[j+e]-c[e])*(rest[j+g]-r0[g])}
      const q=io.q=gira(io.q,A)
      // a bar: what is left over, as a smooth bend of the third degree along it
      let P=null;const N=7,o=[0,0,0],base=j=>{const x=max(-1.1,min(1.1,(rest[j+s.u]-s.mu)*s.lu)),y=max(-1.1,min(1.1,(rest[j+s.w]-s.mw)*s.lw));return [1,x,y,x*x,x*y,y*y,x*x*x]}
      if(tipo===1||tipo===3){
        const M=new Float64Array(N*N),B=new Float64Array(3*N)
        for(let k=0;k<n;k+=s.passo){const j=3*(v?v[k]:a+k),g=base(j);ruota(q,rest[j]-r0[0],rest[j+1]-r0[1],rest[j+2]-r0[2],o);for(let i=0;i<N;i++){for(let l=0;l<N;l++)M[i*N+l]+=g[i]*g[l];for(let e=0;e<3;e++)B[3*i+e]+=g[i]*(p[j+e]-c[e]-o[e])}}
        for(let i=0;i<N;i++)M[i*N+i]+=.004*t
        P=risolvi(M,B,N)
      }
      // torn from its seat: the lamp on the side that was hit hangs a hand lower, turned to the ground
      let q2=null,giu=[0,0,0]
      if(tipo===2&&f&&f.vero&&f.D>.24&&!io.giu&&abs(f.nz)>.5&&f.nz*m[2]>0&&lato*m[0]>0&&sin(91.7*f.px+13.1*f.D)>-.35){
        // (once: from then on the place that fits best has it in it)
        const h=io.giu=.35+.65*smooth(.24,.5,f.D),e=m[2]<0?-1:1,l=Math.sign(m[0]),x=.42*e*h,z=-.3*l*h
        q2=[sin(x/2)*cos(z/2),-sin(x/2)*sin(z/2),cos(x/2)*sin(z/2),cos(x/2)*cos(z/2)];giu=[.012*l*h,-(.03+.22*min(.3,s.alto))*h,.055*e*h]
      }
      // (a plate does not bend with what is behind it: it stands off as far as the furthest place under it)
      if(tipo===5){const e=m[2]<0?-1:1;let d=0;for(let k=0;k<n;k++){const j=3*(v?v[k]:a+k);ruota(q,rest[j]-r0[0],rest[j+1]-r0[1],rest[j+2]-r0[2],o);d=max(d,e*(p[j+2]-c[2]-o[2]))}giu[2]=e*min(.09,d)}
      if(s.largo&&f?.vero&&f.D>.1&&abs(f.nz)>.5&&f.nz*m[2]>0&&vi.length<4)vi.push([f.px,-Math.sign(m[2])*min(.17,.34*f.D)*(vi.length?.5:1)])
      if(P)io.dove=(j,u)=>{
        ruota(q,rest[j]-r0[0],rest[j+1]-r0[1],rest[j+2]-r0[2],u);const g=base(j);for(let e=0;e<3;e++){let y=c[e];for(let l=0;l<N;l++)y+=.9*g[l]*P[3*l+e];u[e]+=y}
        if(vi.length)u[2]+=spinge(rest[j],rest[j+1])
      }
      for(let k=0;k<n;k++){
        const i=v?v[k]:a+k,j=3*i;ruota(q,rest[j]-r0[0],rest[j+1]-r0[1],rest[j+2]-r0[2],o)
        if(P){const g=base(j);for(let e=0;e<3;e++){let y=0;for(let l=0;l<N;l++)y+=g[l]*P[3*l+e];o[e]+=.9*y}}
        if(q2)ruota(q2,o[0],o[1],o[2],o)
        const w=peso?peso[k]:1;if(w<=0)continue
        p[j]+=(c[0]+o[0]+giu[0]-p[j])*w;p[j+1]+=(max(.05,c[1]+o[1]+giu[1])-p[j+1])*w;p[j+2]+=(c[2]+o[2]+giu[2]-p[j+2])*w
        if(vi.length)p[j+2]+=spinge(rest[j],rest[j+1])
        if(w>.5&&stato.crease)stato.crease[4*i+1]=-1 // (the paint draws no folds on it, damage.js)
        if(!touched[i]){touched[i]=1;indices[count++]=i}
      }
    }
    return count
  }
}
