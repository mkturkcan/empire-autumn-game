// Sheet metal for tools/carrozze-2.mjs. A body is two smooth sheets, the tub
// (floor, sides, bonnet, deck) and the canopy (screens, side glass, roof),
// each a grid of points with exact normals. Everything a press or a knife
// does to them comes afterwards: Foglio.incidi() cuts the sheet along the
// contours of a distance field, so a shut line is a groove with rounded edges
// and a dark floor, a window lies in its seal, a lamp in its pocket, and every
// edge is as clean as the field, whatever way the grid runs below it. Normals
// follow from the slope of the cut, never from slivers of triangles.
import {Mesh,smoothstep,mix,occlusion,prober} from './coach.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,ceil,round,sign}=Math
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const norm=a=>{const l=hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]}
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),KEY=2**26

export class Foglio{
  constructor(){this.P=[];this.N=[];this.A=[];this.D=[];this.T=[];this.M=[]}
  punto(p,n,a=[0,0,0,0],d=1){this.P.push(p);this.N.push(n);this.A.push(a);this.D.push(d);return this.P.length-1}
  get tri(){return this.M.length}
  // A grid G[i][j] of points. sim: which borders lie on the middle plane of the
  // car (i0 i1 j0 j1), so that their normals keep to it. m(i,j,p): material or -1.
  stendi(G,{m=()=>0,attr,sim={},verso=1,normali,buio=1}={}){
    const ni=G.length,nj=G[0].length,ids=[],N=normali??gridNormals(G,sim,verso)
    for(let i=0;i<ni;i++){ids[i]=[];for(let j=0;j<nj;j++)ids[i][j]=this.punto(G[i][j],N[i][j],attr?attr(i,j):undefined,buio)}
    for(let i=0;i<ni-1;i++)for(let j=0;j<nj-1;j++){
      const q=[G[i][j],G[i+1][j],G[i+1][j+1],G[i][j+1]],k=m(i,j,[0,1,2].map(c=>(q[0][c]+q[1][c]+q[2][c]+q[3][c])/4));if(k<0)continue
      const a=ids[i][j],b=ids[i+1][j],c=ids[i+1][j+1],d=ids[i][j+1]
      this.faccia(a,b,c,k);this.faccia(a,c,d,k)
    }
    return N
  }
  // Wound so that it looks the way its normals do.
  faccia(a,b,c,m){
    const {P,N}=this,n=cross(sub(P[b],P[a]),sub(P[c],P[a]));if(dot(n,n)<1e-18)return
    const s=n[0]*(N[a][0]+N[b][0]+N[c][0])+n[1]*(N[a][1]+N[b][1]+N[c][1])+n[2]*(N[a][2]+N[b][2]+N[c][2])
    s>=0?this.T.push(a,b,c):this.T.push(a,c,b);this.M.push(m)
  }
  // Split edges (each by what is known at its two ends only, so no neighbour
  // is left with a point on its side) until none asks for it any more.
  affina(serve,giri=6){
    for(let g=0;g<giri;g++){
      const mid=new Map(),T=this.T,M=this.M,nT=[],nM=[];let n=0
      const lato=(a,b)=>{
        const k=a<b?a*KEY+b:b*KEY+a;let v=mid.get(k)
        if(v===undefined){
          const p=this.P[a],q=this.P[b],e=sub(q,p),len=hypot(...e)
          if(!serve(a,b,len))v=-1
          else{
            // half way along the curve that both normals ask for
            const na=this.N[a],nb=this.N[b],ka=dot(e,na)/8,kb=dot(e,nb)/8,flat=dot(na,nb)<.5
            v=this.punto(p.map((x,i)=>x+e[i]/2+(flat?0:kb*nb[i]-ka*na[i])),norm(na.map((x,i)=>x+nb[i])),lerp(this.A[a],this.A[b],.5),(this.D[a]+this.D[b])/2);n++
          }
          mid.set(k,v)
        }
        return v
      }
      for(let t=0;t<T.length;t+=3){
        const a=T[t],b=T[t+1],c=T[t+2],m=M[t/3],x=lato(a,b),y=lato(b,c),z=lato(c,a),u=(i,j,k)=>{nT.push(i,j,k);nM.push(m)}
        const q=(x>=0)+(y>=0)+(z>=0)
        if(q===0)u(a,b,c)
        else if(q===3){u(a,x,z);u(x,b,y);u(z,y,c);u(x,y,z)}
        else if(q===1){if(x>=0){u(a,x,c);u(x,b,c)}else if(y>=0){u(b,y,a);u(y,c,a)}else{u(c,z,b);u(z,a,b)}}
        else{
          const two=(a,b,c,x,y)=>{u(x,b,y);const d1=hypot(...sub(this.P[a],this.P[y])),d2=hypot(...sub(this.P[x],this.P[c]));if(d1<d2){u(a,x,y);u(a,y,c)}else{u(a,x,c);u(x,y,c)}}
          if(z<0)two(a,b,c,x,y);else if(x<0)two(b,c,a,y,z);else two(c,a,b,z,x)
        }
      }
      this.T=nT;this.M=nM
      if(!n)break
    }
  }
  // The knife. sd(p,attr,n): signed distance to a contour, positive outside;
  // zona(p,attr,n): where it is asked at all. livelli, from the outside in:
  // {d,h,s}: at distance d the sheet lies h along its normal (or along `asse`),
  // s its slope there (left out: a hard edge). bande[k] = what lies between
  // level k-1 and k: {m: material, -1 cut away; buio: how much light gets in}.
  // forza(p) 0..1: how deep (an open line fades out at its ends, so that no hole is left there).
  incidi({sd,zona=()=>true,livelli:L,bande=[],asse=null,vero=true,fine=.007,largo=.05,tol=.0003,forza}){
    const val=[],K=L.length,ext=max(...L.map(l=>abs(l.d))),zo=[],dove=i=>zo[i]??(zo[i]=!!zona(this.P[i],this.A[i],this.N[i]))
    const v=i=>val[i]??(val[i]=sd(this.P[i],this.A[i],this.N[i]))
    // (A triangle without a corner in the zone is neither split nor cut: it steps aside meanwhile. That makes a body five times as fast.)
    const altri=[],altriM=[];{const T=[],M=[];for(let t=0;t<this.T.length;t+=3){const i=this.T[t],j=this.T[t+1],k=this.T[t+2],q=dove(i)||dove(j)||dove(k);(q?T:altri).push(i,j,k);(q?M:altriM).push(this.M[t/3])}this.T=T;this.M=M}
    // Split only where the field bends between two points (round a corner), not along a straight line.
    this.affina((a,b,len)=>{
      if(len<fine||!dove(a)&&!dove(b))return false
      const x=v(a),y=v(b);if(min(abs(x),abs(y))>ext+len*.6)return false
      if(len>largo)return true
      const p=this.P[a],q=this.P[b],r=this.A[a],s=this.A[b],mid=[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2],at=[(r[0]+s[0])/2,(r[1]+s[1])/2,(r[2]+s[2])/2,(r[3]+s[3])/2],w=sd(mid,at,this.N[a])
      return abs(w-(x+y)/2)>tol&&min(abs(w),abs(x),abs(y))<ext+len*.35})
    const n=this.P.length,g=new Array(n),sc=[],qui=i=>zo[i]===undefined?dove(i):zo[i]
    const lim=ext+.05
    for(let t=0;t<this.T.length;t+=3){
      const i=this.T[t],j=this.T[t+1],k=this.T[t+2];if(!qui(i)&&!qui(j)&&!qui(k))continue
      const a=v(i),b=v(j),c=v(k);if(min(abs(a),abs(b),abs(c))>lim)continue
      const p=this.P[i],e1=sub(this.P[j],p),e2=sub(this.P[k],p),w=cross(e1,e2),A2=dot(w,w);if(A2<1e-20)continue
      // gradient of the linear field over this triangle, times its area
      const G=add(cross(w,e2).map(q=>-q*(b-a)),cross(w,e1),c-a),l=sqrt(A2);for(const q of [i,j,k]){const s=g[q]??(g[q]=[0,0,0,0,0]);s[0]+=G[0]/l;s[1]+=G[1]/l;s[2]+=G[2]/l;s[3]+=l;s[4]+=hypot(...G)/l}
    }
    for(let i=0;i<n;i++)if(g[i]){const s=g[i];const q=[s[0]/s[3],s[1]/s[3],s[2]/s[3]],l=hypot(...q)||1;if(vero){sc[i]=1/max(.2,s[4]/s[3]);val[i]*=sc[i]}g[i]=[q[0]/l,q[1]/l,q[2]/l]}
    const cuts=L.map(()=>new Map()),taglio=(q,i,j)=>{
      const k=i<j?i*KEY+j:j*KEY+i;let c=cuts[q].get(k);if(c!==undefined)return c
      if(j<i)[i,j]=[j,i]
      let t=min(1,max(0,(L[q].d-val[i])/(val[j]-val[i])));const si=sc[i]??1,sj=sc[j]??1,ga=g[i]??g[j]??[0,0,0],gb=g[j]??ga
      // (one step of the false position: the true distance at the cut, not the straight line between the ends)
      {const w=sd(lerp(this.P[i],this.P[j],t),lerp(this.A[i],this.A[j],t),this.N[i])*mix(si,sj,t)-L[q].d,a=val[i]-L[q].d,b=val[j]-L[q].d;if(abs(w)>2e-5&&abs(w)<.02)t=w*a<0?t*a/(a-w):t+(1-t)*w/(w-b)}
      c=this.punto(lerp(this.P[i],this.P[j],t),norm(lerp(this.N[i],this.N[j],t)),lerp(this.A[i],this.A[j],t),mix(this.D[i],this.D[j],t));val[c]=L[q].d;sc[c]=mix(si,sj,t);zo[c]=true;g[c]=norm(lerp(ga,gb,t));cuts[q].set(k,c);return c}
    const pend=L.map((l,k)=>k?(L[k-1].h-l.h)/(L[k-1].d-l.d):0),nuovi=new Map()
    const giu=(i,k)=>{ // the point i as it lies in band k
      // (on a rounded level two bands share it)
      if(k>0&&val[i]===L[k-1].d&&L[k-1].s!==undefined&&(bande[k]?.buio??1)===(bande[k-1]?.buio??1)&&(k>1||L[0].h===0))k--
      const b=bande[k]??{};if(!k&&b.buio===undefined)return i
      const key=i*64+k;let c=nuovi.get(key);if(c!==undefined)return c
      let h,s
      if(k===0){h=0;s=0}
      else if(k===K){h=L[K-1].h;s=abs(val[i]-L[K-1].d)<1e-9?L[K-1].s??0:0}
      else{const a=L[k-1],z=L[k],t=min(1,max(0,(a.d-val[i])/(a.d-z.d)));h=mix(a.h,z.h,t);s=mix(a.s??pend[k],z.s??pend[k],t)}
      if(forza){const f=forza(this.P[i]);h*=f;s*=f}
      const N=this.N[i],G=g[i]??[0,0,0],ax=asse??N;let nn=N
      if(abs(s)>1e-6){const w=add(G,ax,s),t=cross(N,G);nn=norm(cross(w,t));if(asse&&dot(nn,N)<0&&dot(nn,add(N,G,-sign(s)*9))<0)nn=nn.map(q=>-q)}
      c=this.punto(add(this.P[i],ax,h),nn,this.A[i],this.D[i]*(b.buio??1));nuovi.set(key,c);return c}
    const T=this.T,M=this.M;this.T=[];this.M=[]
    const top=L[0].d,ventaglio=(poly,k,m)=>{
      const b=bande[k]??{},mm=b.m??m;if(mm<0)return
      const q=poly.map(i=>giu(i,k))
      for(let e=1;e<q.length-1;e++)if(q[0]!==q[e]&&q[e]!==q[e+1]&&q[0]!==q[e+1])this.lama(q[0],q[e],q[e+1],mm)}
    for(let t=0;t<T.length;t+=3){
      let poly=[T[t],T[t+1],T[t+2]];const m=M[t/3]
      if(!poly.some(qui)||bande[0]?.buio===undefined&&bande[0]?.m===undefined&&poly.every(i=>v(i)>=top)){this.T.push(...poly);this.M.push(m);continue}
      poly.forEach(v)
      for(let q=0;q<K&&poly.length;q++){
        // (a corner that lies on the line exactly belongs to both sides. With two of them on it the triangle was lost, and there was a hole)
        const d=L[q].d;if(!poly.some(i=>val[i]>d)&&poly.some(i=>val[i]<d))continue
        const fuori=[],dentro=[]
        for(let e=0;e<poly.length;e++){
          const i=poly[e],j=poly[(e+1)%poly.length],a=val[i],b=val[j]
          if(a>=d)fuori.push(i);if(a<=d)dentro.push(i)
          if(a>d&&b<d||a<d&&b>d){const c=taglio(q,i,j);fuori.push(c);dentro.push(c)}
        }
        if(fuori.length>2)ventaglio(fuori,q,m)
        poly=poly.some(i=>val[i]<d)?dentro:[]
      }
      if(poly.length>2)ventaglio(poly,K,m)
    }
    for(let i=0;i<altri.length;i++)this.T.push(altri[i]);for(let i=0;i<altriM.length;i++)this.M.push(altriM[i])
    return this
  }
  // (a cut piece keeps the winding of the triangle it came from: walls stand on edge. One without any area stays too:
  // without it a point would lie on the side of a triangle that does not know of it, and the thinning would pull a crack open there)
  lama(a,b,c,m){this.T.push(a,b,c);this.M.push(m)}
  togli(test){const T=[],M=[];for(let t=0;t<this.T.length;t+=3){const q=[this.T[t],this.T[t+1],this.T[t+2]],p=[0,1,2].map(c=>(this.P[q[0]][c]+this.P[q[1]][c]+this.P[q[2]][c])/3);if(!test(p,this.M[t/3],q)){T.push(...q);M.push(this.M[t/3])}}this.T=T;this.M=M;return this}
  colora(f){for(let t=0;t<this.M.length;t++){const q=[this.T[3*t],this.T[3*t+1],this.T[3*t+2]],p=[0,1,2].map(c=>(this.P[q[0]][c]+this.P[q[1]][c]+this.P[q[2]][c])/3);this.M[t]=f(this.M[t],p,q)}return this}
  // Into a mesh of coach.mjs; mirrored for the left side.
  in(mesh,{specchio=true}={}){
    mesh.buio??=[]
    for(const s of specchio?[1,-1]:[1]){
      const ids=new Map(),id=(i,m)=>{const k=i*128+m;let v=ids.get(k);if(v===undefined){const p=this.P[i],n=this.N[i];v=mesh.vert([p[0]*s,p[1],p[2]],[n[0]*s,n[1],n[2]],m);mesh.buio[v]=this.D[i];ids.set(k,v)}return v}
      for(let t=0;t<this.T.length;t+=3){const m=this.M[t/3],a=id(this.T[t],m),b=id(this.T[t+1],m),c=id(this.T[t+2],m);s>0?mesh.idx.push(a,b,c):mesh.idx.push(a,c,b)}
    }
    return mesh
  }
  // The left half laid beside the right one, for what one side only has.
  raddoppia(){const n=this.P.length;for(let i=0;i<n;i++){const p=this.P[i],q=this.N[i];this.punto([-p[0],p[1],p[2]],[-q[0],q[1],q[2]],this.A[i],this.D[i])}const T=this.T.length;for(let t=0;t<T;t+=3){this.T.push(this.T[t]+n,this.T[t+2]+n,this.T[t+1]+n);this.M.push(this.M[t/3])}return this}
  copia(){const f=new Foglio();for(const k of ['P','N','A','D','T','M'])f[k]=this[k].slice();return f}
}
// Normals of a grid of uneven spacing.
export function gridNormals(G,sim={},verso=1){
  const ni=G.length,nj=G[0].length,der=(a,b,c)=>{const e=sub(b,a),f=sub(c,b),h=hypot(...e),k=hypot(...f);if(h<1e-9)return f;if(k<1e-9)return e;return e.map((v,i)=>v/h*k+f[i]/k*h)}
  const N=G.map((r,i)=>r.map((p,j)=>{
    let u=i===0?(sim.i0?[1,0,0]:sub(G[1][j],p)):i===ni-1?(sim.i1?[-1,0,0]:sub(p,G[ni-2][j])):der(G[i-1][j],p,G[i+1][j])
    let v=j===0?(sim.j0&&!(i===0&&sim.i0)&&!(i===ni-1&&sim.i1)?[1,0,0]:sub(r[1],p)):j===nj-1?(sim.j1&&!(i===0&&sim.i0)&&!(i===ni-1&&sim.i1)?[-1,0,0]:sub(p,r[nj-2])):der(r[j-1],p,r[j+1])
    const n=cross(u,v),l=hypot(...n);return l>1e-13?n.map(q=>q/l*verso):null}))
  for(let i=0;i<ni;i++)for(let j=0;j<nj;j++)if(!N[i][j]){let b=null;for(let k=1;k<6&&!b;k++)b=N[i][j-k]??N[i][j+k]??N[i-k]?.[j]??N[i+k]?.[j];N[i][j]=b??[0,1,0]}
  return N
}
// ------------------------------------------------------------ profiles of a cut
// A quarter round from the sheet down into an opening whose edge lies at d=a.
const tondo=(a,r,n,su=74)=>Array.from({length:n+1},(_,k)=>{const q=su*PI/180*k/n;return {d:a+r*(1-sin(q)),h:-r*(1-cos(q)),s:k?tan(q):0}})
// A shut line: d=0 in its middle. w wide, edges of radius r, `prof` deep.
export const fuga=({w=.0042,r=.003,prof=.012,n=3,scalino=0}={})=>{
  const a=w/2,A=tondo(a,r,n),B=tondo(a,r,n).map(l=>({d:-l.d,h:l.h+scalino,s:-l.s})).reverse(),last=A.at(-1),e=.00025
  last.s=undefined;B[0].s=undefined
  const livelli=[...A,{d:a-e,h:-prof},{d:-a+e,h:-prof},...B],bande=livelli.map((_,k)=>k<=n?{}:k<=n+3?{m:3,buio:k===n+2?.1:.3}:{});bande.push({})
  bande[n]={buio:.8};bande[n+4]={buio:.8}
  // (the round runs dark towards the gap by itself, its last band only a little)
  return {livelli,bande,vero:true}
}
// A pocket: rounded edge, wall straight down (along asse), floor. m floor, muro wall.
export const tasca=({r=.004,prof=.04,n=3,muro=2,m=19,buio=.35,sfondo=.3,orlo,e=.0004,piega=0})=>{
  const A=tondo(0,r,n);A.at(-1).s=undefined
  const livelli=[...A,{d:-e-piega,h:-prof}],bande=livelli.map((_,k)=>k<=n?(orlo!=null&&k?{m:orlo}:{}):{m:muro,buio});bande.push({m,buio:sfondo})
  return {livelli,bande}
}
// ------------------------------------------------------------ distance fields
export const rmax=(r,...a)=>{let m=-9,s=0;for(const v of a){m=max(m,v+r);if(v+r>0)s+=(v+r)*(v+r)}return min(m,0)+sqrt(s)-r}
export function poligono(pts,r=0){
  // (rounded: the polygon drawn in by r, and r given back; corners must be convex)
  const n=pts.length;let area=0;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1]}
  const Q=area<0?[...pts].reverse():pts,E=Q.map((a,i)=>{const b=Q[(i+1)%n],l=hypot(b[0]-a[0],b[1]-a[1])||1;return [a[0],a[1],(b[1]-a[1])/l,-(b[0]-a[0])/l]})
  const convex=Q.every((a,i)=>{const b=Q[(i+1)%n],c=Q[(i+2)%n];return (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])>-1e-9})
  const giro=convex?E.map((e,i)=>{const p=E[(i+n-1)%n],d=p[2]*e[3]-p[3]*e[2],u=r;return [e[0]-(p[2]+e[2])*u/(1+p[2]*e[2]+p[3]*e[3]),e[1]-(p[3]+e[3])*u/(1+p[2]*e[2]+p[3]*e[3])]}):Q
  const R=convex?r:0
  return (x,y)=>{
    let d=Infinity,s=1
    for(let i=0,j=n-1;i<n;j=i++){
      const [ax,ay]=giro[j],[bx,by]=giro[i],ex=bx-ax,ey=by-ay,wx=x-ax,wy=y-ay,t=max(0,min(1,(wx*ex+wy*ey)/(ex*ex+ey*ey||1))),dx=wx-ex*t,dy=wy-ey*t
      d=min(d,dx*dx+dy*dy);const c1=y>=ay,c2=y<by,c3=ex*wy>ey*wx;if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s=-s
    }
    return s*sqrt(d)-R
  }
}
// Distance to an open line of points; which side does not matter.
export const linea=pts=>(x,y)=>{let d=9;for(let i=0;i<pts.length-1;i++){const [ax,ay]=pts[i],[bx,by]=pts[i+1],ex=bx-ax,ey=by-ay,wx=x-ax,wy=y-ay,t=max(0,min(1,(wx*ex+wy*ey)/(ex*ex+ey*ey||1)));d=min(d,hypot(wx-ex*t,wy-ey*t))}return d}
export const rettangolo=(cx,cy,hx,hy,r)=>(x,y)=>rmax(r,abs(x-cx)-hx,abs(y-cy)-hy)
// ------------------------------------------------------------ grids
export const chiudi=(u,n)=>u>=1?1:u<=0?0:pow(1-pow(1-u,n),1/n)
const bez=(a,b,c,d,t)=>{const u=1-t;return a.map((_,i)=>u*u*u*a[i]+3*u*u*t*b[i]+3*u*t*t*c[i]+t*t*t*d[i])}
// The tub. C: naso coda (z of the ends), punta/fondo {len,n} how the plan closes,
// sotto cinta alto (z): sill, edge of the bonnet, middle of the bonnet; X(z,y) half
// width; linee [{y,k}] creases with rows of their own; spalla {w,h} (z); F B {f,zona,arco}
// how nose and tail stand back with the height (p, power along the zone: with 2 the sheet begins to bend at once and mirrored lines have a kink there, 3 is smooth);
// gobba(x,z) domes; cresta: crown power. salda: the rounded shoulder ends on the dome (without it a dome that is not zero at the shoulder ends in a step).
export function scocca(C,dens=1){
  const val=(f,z)=>typeof f==='function'?f(z):f,R={sotto:4,orlo:4,lati:26,spalla:8,tetto:18,...C.righe},n=(k,m=2)=>max(m,round(k*dens))
  const zf=C.naso+C.punta.len,zr=C.coda-C.fondo.len,st=[]
  const piano=z=>{let c=1;if(z<zf)c=chiudi((z-C.naso)/C.punta.len,C.punta.n);if(z>zr)c=min(c,chiudi((C.coda-z)/C.fondo.len,C.fondo.n));return c}
  const passo=(C.passo??.03)/dens,fitto=(C.fitto??.016)/dens
  for(const [z0,E,d] of [[C.naso,C.punta,1],[C.coda,C.fondo,-1]]){
    const W=C.X(z0+d*E.len,.6)+.02,pts=[],s=[0];for(let k=0;k<=800;k++){const u=k/800;pts.push([chiudi(u*u,E.n)*W,z0+d*E.len*u*u])}
    for(let k=1;k<=800;k++)s.push(s[k-1]+hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]))
    const N=ceil(s[800]/fitto),l=[];for(let q=0,k=0;q<N;q++){const t=s[800]*q/N;while(s[k+1]<t)k++;const f=(t-s[k])/(s[k+1]-s[k]||1);l.push(mix(pts[k][1],pts[k+1][1],f))}
    st.push(...l)
  }
  const mm=ceil((zr-zf)/passo);for(let k=0;k<=mm;k++)st.push(mix(zf,zr,k/mm))
  st.sort((a,b)=>a-b)
  const Sfera=(E,z,y,d)=>{if(!E)return 0;const end=d<0?C.naso:C.coda,u=(z-end)*d/E.zona+1;return u<=0?0:-d*E.f(y)*min(1,u)**(E.p??2)}
  const T=(x,z)=>{const {xB,yB}=spigolo(z),t=C.alto(z);return yB+(t-yB)*(1-pow(min(1,abs(x)/xB),val(C.cresta??2.2,z)))+(C.gobba?.(abs(x),z)??0)}
  const spigolo=z=>{const yB=C.cinta(z),yS=yB-val(C.spalla.h,z),x0=C.X(z,yS);return {yB,yS,x0,xB:x0-val(C.spalla.w,z)}}
  const linee=C.linee??[],G=[],tag=[]
  for(const z of st){
    const c=piano(z),yb=C.sotto(z),{yB,yS,x0,xB}=spigolo(z),r=min(val(C.raggio??.03,z),.1),row=[],P=(x,y,t)=>{row.push([x,y]);if(!G.length)tag.push(t)}
    const xb=C.X(z,yb+r)-r
    for(let k=0;k<=n(R.sotto);k++)P(xb*k/n(R.sotto),yb,'sotto')
    for(let k=1;k<=n(R.orlo,3);k++){const q=PI/2*k/n(R.orlo,3);P(xb+(C.X(z,yb+r)-xb)*sin(q),yb+r-r*cos(q),'orlo')}
    // side: evenly between the creases, close beside each
    const ys=[yb+r,...linee.map(l=>min(yS-.012,max(yb+r+.012,l.y(z)))),yS],all=[];let tot=0
    for(let k=0;k<ys.length-1;k++)tot+=1
    for(let k=0;k<ys.length-1;k++){
      const quota=linee.length?max(3,n(R.lati*(R.quote?.[k]??1/tot))):n(R.lati),a=ys[k]+(k?.012:0),b=ys[k+1]-(k<ys.length-2?.012:0)
      for(let i=k?0:1;i<=quota;i++)all.push(mix(a,b,i/quota))
      if(k<ys.length-2)for(const d of dens<.8?[-.004,.004]:[-.006,-.0024,0,.0024,.006])all.push(ys[k+1]+d)
    }
    for(let i=1;i<all.length;i++)if(all[i]<=all[i-1])all[i]=all[i-1]+1e-5
    for(const y of all)P(C.X(z,y),y,'lato')
    const dx=(C.X(z,yS)-C.X(z,yS-.01))/.01,t0=norm([dx,1,0]),e=.004,sl=(T(xB-e,z)-T(xB,z))/e,t3=norm([-1,sl,0]),w=val(C.spalla.w,z),h=val(C.spalla.h,z)
    const p0=[x0,yS],p3=[xB,C.salda?T(xB,z):yB],p1=[p0[0]+t0[0]*h*.6,p0[1]+t0[1]*h*.6],p2=[p3[0]-t3[0]*w*.6,p3[1]-t3[1]*w*.6],ns=n(R.spalla,4)
    for(let k=1;k<=ns;k++){const q=bez(p0,p1,p2,p3,k/ns);P(q[0],q[1],'spalla')}
    const nt=n(R.tetto,8);for(let k=1;k<=nt;k++){const x=xB*(1-pow(k/nt,.92));P(x,T(x,z),'cofano')}
    G.push(row.map(([x,y])=>[x*c,y,z+Sfera(C.F,z,y,-1)+Sfera(C.B,z,y,1)]))
  }
  for(const [E,d] of [[C.F,-1],[C.B,1]])if(E?.arco)for(const r of G)for(const p of r){const end=d<0?C.naso:C.coda,u=(p[2]-end)*d/E.zona+1;if(u>0)p[2]+=-d*E.arco*min(1,u)**2*min(1,(p[0]/.85)**2)}
  if(C.piega)for(const r of G)for(const p of r)C.piega(p)
  return {G,st,tag,T,spigolo,piano}
}
// The canopy, a skin between two outlines: base (on the tub) and gronda (edge of
// the roof), each a list of points from the middle of the windscreen round to the
// middle of the rear window, with the same number of points; then the roof.
//   curva(i): how far the skin bulges out near base and near the roof [a,b]
//   radice(i): width of the fillet at the foot (pillars that grow out of the wing)
//   orlo(i): width of the rounded edge of the roof; colmo(z): middle of the roof
export function cupola(K,dens=1){
  const {base,gronda,curva,radice,orlo,colmo,fuori}=K,N=base.length,n=(k,m)=>max(m,round(k*dens)),nw=n(K.righe?.vetro??22,8),ne=n(K.righe?.orlo??8,4),nt=n(K.righe?.tetto??16,6),nr=n(5,3),G=[],A=[]
  for(let i=0;i<N;i++){
    const B=base[i],E=gronda[i],a=base[max(0,i-1)],b=base[min(N-1,i+1)],chord=sub(E,B);let t=i===0?[1,0,0]:i===N-1?[-1,0,0]:norm(sub(b,a))
    // outward: across the outline, square to the way up
    let o=norm(cross(chord,t));if(dot(o,fuori(i))<0)o=o.map(v=>-v)
    const [ka,kb]=curva(i),c1=add(add(B,chord,1/3),o,ka),c2=add(add(B,chord,2/3),o,kb),w=orlo(i),rad=radice(i),row=[]
    const at=t=>bez(B,c1,c2,E,t)
    const y0=B[1]
    // foot: under the tub's skin, along it, up into the pillar
    const alto=min(.5,rad*1.15/hypot(...chord)),q1=at(alto),dir=norm(sub(at(alto+.01),q1)),piedeN=K.normale(i),fuor=norm([...[0,1,2].map(j=>o[j]-piedeN[j]*dot(o,piedeN))]),p0=add(B,fuor,rad),q0=add(p0,piedeN,-.003)
    row.push(add(q0,fuor,.006),p0)
    for(let k=1;k<=nr;k++)row.push(bez(p0,add(p0,fuor,-rad*.62),add(q1,dir,-rad*.62),q1,k/nr))
    // wall
    const stop=1-w/hypot(...chord)*.9
    for(let k=1;k<=nw;k++)row.push(at(mix(alto,stop,k/nw)))
    // over the edge into the roof (the roof falls to its edge along a parabola in x)
    const F0=at(stop),d0=norm(sub(F0,at(stop-.01))),z=E[2],x0=E[0]
    const inn=norm([-(x0>1e-6?1:0),0,0]),end=K.dentro(i,w),p1=add(F0,d0,w*.62),p2=add(end.p,end.t,-w*.62)
    for(let k=1;k<=ne;k++)row.push(bez(F0,p1,p2,end.p,k/ne))
    for(let k=1;k<=nt;k++){const x=end.p[0]*(1-k/nt);row.push([x,K.tetto(x,end.p[2]),end.p[2]])}
    G.push(row)
  }
  const nj=G[0].length,jE=2+nr+nw+(ne>>1),u=G[0].map((_,j)=>{const s=[0];for(let i=1;i<N;i++)s.push(s[i-1]+hypot(...sub(G[i][j],G[i-1][j])));return s}),iA=K.angoli[0],iC=K.angoli[1]
  const v=G.map(r=>{const s=[0];for(let j=1;j<nj;j++)s.push(s[j-1]+hypot(...sub(r[j],r[j-1])));return s})
  // per point: way round from the A pillar, from the C pillar, down from the edge of the roof, up from the foot
  return {G,attr:(i,j)=>[u[j][i]-u[j][iA],u[j][i]-u[j][iC],v[i][jE]-v[i][j],v[i][j]-v[i][1]],jE}
}
// ------------------------------------------------------------ finishing
export function ombre(mesh,wm,{axles,track,R,RF=R},{cell=.03,rays=64}={}){
  const wheels=new Mesh()
  for(const z of axles)for(const s of [-1,1]){const base=wheels.count,k=(z>0?R:RF)/R;for(let i=0;i<wm.count;i++)wheels.vert([s*(track+wm.pos[i*3]),wm.pos[i*3+1]*k+(z>0?R:RF),wm.pos[i*3+2]*k+z],[0,1,0],0);for(const i of wm.idx)wheels.idx.push(i+base)}
  occlusion(mesh,{extra:[wheels],cell,rays,reach:.9,soft:true})
  occlusion(wm,{ground:false,reach:.4,cell:.02,rays:24})
  if(mesh.buio)for(let k=0;k<mesh.count;k++){const b=mesh.buio[k];if(b!==undefined&&b!==1)mesh.occ[k]=round(mesh.occ[k]*b)}
  if(wm.buio)for(let k=0;k<wm.count;k++){const b=wm.buio[k];if(b!==undefined&&b!==1)wm.occ[k]=round(wm.occ[k]*b)}
}
// Ray casts on the finished sheets, for setting parts on them.
export function sonde(...fogli){
  const m=new Mesh();for(const f of fogli)f.in(m)
  const hit=prober(m,0,m.count,{cell:.04})
  return {davanti:(x,y)=>hit(2,x,y,1),dietro:(x,y)=>hit(2,x,y,-1),lato:(z,y,s=1)=>hit(0,y,z,-1)&&(h=>s>0?h:{...h,p:[-h.p[0],h.p[1],h.p[2]],n:[-h.n[0],h.n[1],h.n[2]]})(hit(0,y,z,-1)),sopra:(x,z)=>hit(1,x,z,-1),sotto:(x,z)=>hit(1,x,z,1),hit}
}
export {smoothstep,mix}
// ------------------------------------------------------------ thinning
// The knife leaves many small triangles where the sheet is even. Points go, one
// by one, as long as the sheet stays where it was (pos, m), shades as it did
// (nor, degrees; occ) and no triangle grows longer than `lungo`. Points that
// lie on one place (an edge between two materials, a crease) go together or
// not at all, so no seam opens. Lamps and plates stay as they are.
export function sfoltisci(m,{pos=.00016,nor=.7,occ=10,lungo=.2,fissi=[7,8,9,10,11,12,13],giri=9,opaco=2.5,cupi=1,fermi=[]}={}){ // (cupi: so many times more yet for the black in gaps, seals and wells, finishes 3 and 19, where a car has them nowhere else; fermi: runs of corners [from,to] that stay, letters above all)
  // (paint, glass and bright metal show a kink of the normal much sooner than rubber does)
  const cg=cos(nor*opaco*PI/180),cf=cos(min(20,nor*opaco*cupi)*PI/180),cupo=i=>m.mat[i]===3||m.mat[i]===19,fini=new Set([0,1,4,5])
  const n=m.count,P=m.pos,N=m.nor,O=m.occ,cn=cos(nor*PI/180),fermo=new Set(fissi),cls=new Int32Array(n),seat=new Map(),cv=[]
  for(let i=0;i<n;i++){const k=round(P[3*i]*12000)+','+round(P[3*i+1]*12000)+','+round(P[3*i+2]*12000);let c=seat.get(k);if(c===undefined){seat.set(k,c=cv.length);cv.push([])}cls[i]=c;cv[c].push(i)}
  const T=[],vt=Array.from({length:n},()=>[])
  for(let t=0;t<m.idx.length;t+=3){const a=m.idx[t],b=m.idx[t+1],c=m.idx[t+2];if(cls[a]===cls[b]||cls[b]===cls[c]||cls[a]===cls[c])continue;const k=T.length;T.push([a,b,c]);vt[a].push(k);vt[b].push(k);vt[c].push(k)}
  const vivo=new Uint8Array(T.length).fill(1),nc=cv.length,err=new Float32Array(nc),via=new Uint8Array(nc),blocco=new Uint8Array(nc)
  for(let c=0;c<nc;c++)if(cv[c].some(i=>fermo.has(m.mat[i])))blocco[c]=1
  for(const [a,b] of fermi)for(let i=a;i<b;i++)blocco[cls[i]]=1
  const X=(i,o=[0,0,0])=>{o[0]=P[3*i];o[1]=P[3*i+1];o[2]=P[3*i+2];return o},A=[0,0,0],B=[0,0,0],C=[0,0,0],Q=[0,0,0],nrm=(a,b,c)=>{const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];return [y*w-z*v,z*u-x*w,x*v-y*u]}
  // closest point of a triangle: [distance squared, weights]
  const vicino=(p,a,b,c)=>{
    const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);let u,v
    const f=(v,w)=>{const x=p[0]-a[0]-v*ab[0]-w*ac[0],y=p[1]-a[1]-v*ab[1]-w*ac[1],z=p[2]-a[2]-v*ab[2]-w*ac[2];return [x*x+y*y+z*z,1-v-w,v,w]}
    if(d1<=0&&d2<=0)return f(0,0)
    const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return f(1,0)
    const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return f(d1/(d1-d3),0)
    const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return f(0,1)
    const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return f(0,d2/(d2-d6))
    const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));return f(1-w,w)}
    const den=1/(va+vb+vc);return f(vb*den,vc*den)}
  const misura=typeof lungo==='function' // (the longest edge may depend on the place)
  const nn2=(a,b)=>N[3*a]*N[3*b]+N[3*a+1]*N[3*b+1]+N[3*a+2]*N[3*b+2],gira=([a,b,c])=>min(nn2(a,b),nn2(b,c),nn2(a,c))
  let tolti=0
  for(let g=0;g<giri;g++){
    const toccato=new Uint8Array(nc);let q0=0
    for(let c=0;c<nc;c++){
      if(via[c]||blocco[c]||toccato[c])continue
      const own=cv[c],near=new Map(),lati=new Map();let grado=0,orlo=false // neighbour class -> own point -> its point there; lati: how many triangles share the way there
      for(const i of own)for(const t of vt[i])if(vivo[t]){grado++;for(const j of T[t])if(cls[j]!==c){lati.set(cls[j],(lati.get(cls[j])??0)+1);let e=near.get(cls[j]);if(!e)near.set(cls[j],e=new Map());const w=e.get(i);if(w===undefined)e.set(i,j);else if(w!==j)e.set(i,-1)}}
      if(!grado||grado>26)continue
      for(const v of lati.values())if(v===1)orlo=true
      const vivi=own.filter(i=>vt[i].some(t=>vivo[t]));let best=null
      for(const [q,e] of near){
        if(orlo&&lati.get(q)!==1)continue // (a point on a border moves along the border only)
        if(e.size!==vivi.length||[...e.values()].includes(-1))continue
        // the two may share only those neighbours that lie in the triangles that fall away
        const third=new Set();for(const i of vivi)for(const t of vt[i])if(vivo[t]){const r=T[t];if(r.some(j=>cls[j]===q))for(const j of r)if(cls[j]!==q&&cls[j]!==c)third.add(cls[j])}
        let common=0;const seen=new Set();for(const j of cv[q])for(const t of vt[j])if(vivo[t])for(const k of T[t]){const z=cls[k];if(z!==q&&z!==c&&near.has(z)&&!seen.has(z)){seen.add(z);common++}}
        if(common!==third.size)continue
        let worst=0,ok=true
        for(const i of vivi){
          const w=e.get(i);X(i,Q);let bd=9,bw=null,bt=null
          for(const t of vt[i]){if(!vivo[t])continue;const r=T[t];if(r[0]===w||r[1]===w||r[2]===w)continue
            const s=r.map(j=>j===i?w:j);X(s[0],A);X(s[1],B);X(s[2],C);const nn=nrm(A,B,C),l=hypot(...nn),oo=nrm(X(r[0]),X(r[1]),X(r[2])),lo=hypot(...oo)
            const ea=hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]),eb=hypot(C[0]-B[0],C[1]-B[1],C[2]-B[2]),ec=hypot(A[0]-C[0],A[1]-C[1],A[2]-C[2]),top=max(ea,eb,ec)
            if(top>(misura?lungo(Q[0],Q[1],Q[2],m.mat[i]):lungo)||l<1e-9&&lo>1e-9||dot(nn,oo)<.6*l*lo||l<top*top*.012&&l/(top*top)<lo/max(1e-12,(max(hypot(...sub(X(r[0]),X(r[1]))),hypot(...sub(X(r[1]),X(r[2]))),hypot(...sub(X(r[0]),X(r[2]))))**2))){ok=false;break}
            // (a face across which the light turns, the rounded edge of a gap, must not grow out into the flat sheet beside it)
            if(gira(s)<.978){const lr=max(hypot(...sub(X(r[0]),X(r[1]))),hypot(...sub(X(r[1]),X(r[2]))),hypot(...sub(X(r[0]),X(r[2]))));if(l/top>lo/lr*1.6+.0003){ok=false;break}}
            const d=vicino(Q,A,B,C);if(d[0]<bd){bd=d[0];bw=d;bt=s}
          }
          if(!ok)break
          if(!bt){ // (all its triangles fall away: only right for a point on a border whose edge is straight)
            ok=false;break}
          const x=[0,1,2].map(k=>N[3*bt[0]+k]*bw[1]+N[3*bt[1]+k]*bw[2]+N[3*bt[2]+k]*bw[3]),l=hypot(...x)||1
          if((x[0]*N[3*i]+x[1]*N[3*i+1]+x[2]*N[3*i+2])/l<(fini.has(m.mat[i])?cn:cupo(i)?cf:cg)||abs(O[bt[0]]*bw[1]+O[bt[1]]*bw[2]+O[bt[2]]*bw[3]-O[i])>occ){ok=false;break}
          worst=max(worst,sqrt(bd)/(cupo(i)?cupi:1))
        }
        if(!ok||worst+err[c]>pos)continue
        if(!best||worst<best[0])best=[worst,q,e]
      }
      if(!best)continue
      const [w,q,e]=best
      for(const i of vivi){const to=e.get(i);for(const t of vt[i]){if(!vivo[t])continue;const r=T[t];if(r.includes(to)){vivo[t]=0;continue}r[r.indexOf(i)]=to;vt[to].push(t)}vt[i]=[]}
      via[c]=1;err[q]=max(err[q],err[c]+w);toccato[q]=1;q0++
    }
    tolti+=q0;for(let i=0;i<n;i++)if(vt[i].length>8)vt[i]=vt[i].filter(t=>vivo[t]);if(q0<nc*.004)break
  }
  const id=new Int32Array(n).fill(-1),o={pos:[],nor:[],mat:[],occ:[],idx:[]}
  for(let t=0;t<T.length;t++)if(vivo[t])for(const i of T[t]){if(id[i]<0){id[i]=o.mat.length;o.pos.push(P[3*i],P[3*i+1],P[3*i+2]);o.nor.push(N[3*i],N[3*i+1],N[3*i+2]);o.mat.push(m.mat[i]);o.occ.push(O[i])}o.idx.push(id[i])}
  Object.assign(m,o);m.buio=undefined;m.mappa=id // (where each corner went, -1: gone)
  return m
}
