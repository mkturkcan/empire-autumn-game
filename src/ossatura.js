// Ossatura • what stands behind the panels of a car: the arched crash beam on its
// two crush cans, radiator and condenser with bent fins, the lamp buckets, chassis
// legs and inner wings in the car's own colour, engine under its cover with hoses,
// airbox, battery and loom, the tray underneath; behind, beam, silencer and boot
// floor; behind a door, seats and dashboard. It comes into being when the first
// panel opens (scocca.js), one draw per wrecked car, and is cut fine enough to be
// pushed together. Real roads only.
import * as T from 'three'

const V=T.Vector3,{PI,abs,ceil,cos,floor,max,min,sin,hypot}=Math
// Finishes: 3 black plastic, 11 frame steel under old paint and dirt, 4 bare metal, 5 the car's colour without its lacquer, 6 fins, 7 rubber, 8 milky plastic,
// 9 mirror of a lamp, 10 scorched steel, 18 grey plastic. +64: round, keeps its own normal; all else takes the normal
// from its bent surface, so a crushed sheet is lit as it lies.
// A generator: a millisecond of work between two yields, so that it can be made while driving.
// heavy: a lorry has a ladder frame there and no crumple zone of a car. rest: the corners of the body, its triangles idx and their finishes ids. The body
// itself says where its bumpers, its lamps and its lids are (capo below): made for the first cars, a beam, two boxes and two pipes hung under the whole rear
// bumper of the Ridgeback. userData.parti: [first, count] of the triangles of nose, cabin and tail; only an end that was hit is shown (scocca.js).
export function* ossa(box,front,rear,truck,heavy=false,rest=null,idx=null,ids=null){
  const p=[],n=[],f=[],sedili=[],liste=[[],[],[]],z0=box.z0,z1=box.z1,w=box.x;let lift=truck&&!heavy?.24:0,i=liste[0],su=lift
  // How much sky a part sees in there: all of it at the open end, a quarter deep inside.
  const aria=z=>255*max(.26,1-1.15*max(0,min(z-z0,z1-z)-.16))
  const punto=(x,y,z,a,b,c,m)=>{p.push(x,y+su,z);n.push(a*32767,b*32767,c*32767);f.push(m,aria(z));return p.length/3-1}
  const lato=(A,B,C,D,m)=>{
    const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=D[0]-A[0],vy=D[1]-A[1],vz=D[2]-A[2]
    let a=uy*vz-uz*vy,b=uz*vx-ux*vz,c=ux*vy-uy*vx;const l=hypot(a,b,c)||1;a/=l;b/=l;c/=l
    const o=punto(...A,a,b,c,m);punto(...B,a,b,c,m);punto(...C,a,b,c,m);punto(...D,a,b,c,m);i.push(o,o+1,o+2,o,o+2,o+3)
  }
  // A sheet through rows of points.
  const lamiera=(rows,m)=>{for(let a=0;a<rows.length-1;a++)for(let b=0;b<rows[a].length-1;b++)lato(rows[a][b],rows[a][b+1],rows[a+1][b+1],rows[a+1][b],m)}
  // A box section with broken edges along a line: beams, legs, housings. hw across, hh up.
  const trave=(path,hw,hh,m,e=.22)=>{
    const c=min(hw,hh)*e,ring=[[hw-c,hh],[hw,hh-c],[hw,c-hh],[hw-c,-hh],[c-hw,-hh],[-hw,c-hh],[-hw,hh-c],[c-hw,hh],[hw-c,hh]],rows=[]
    path.forEach((q,k)=>{
      const a=path[max(0,k-1)],b=path[min(path.length-1,k+1)],d=new V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      const r=abs(d.y)>.8?new V(1,0,0):new V(0,1,0).cross(d).normalize(),u=d.clone().cross(r).normalize()
      rows.push(ring.map(([x,y])=>[q[0]+r.x*x+u.x*y,q[1]+r.y*x+u.y*y,q[2]+r.z*x+u.z*y]))
    })
    lamiera(rows,m)
    for(const r of [rows[0],rows.at(-1)]){lato(r[7],r[0],r[3],r[4],m);lato(r[0],r[1],r[2],r[3],m);lato(r[4],r[5],r[6],r[7],m)}
  }
  const cassa=(x,y,z,a,b,c,m,cuts=1,e=.22)=>trave(Array.from({length:cuts+1},(_,k)=>[x,y,z-c+2*c*k/cuts]),a,b,m,e)
  const unisci=(g,m)=>{const P=g.attributes.position,N=g.attributes.normal,o=p.length/3;for(let k=0;k<P.count;k++)punto(P.getX(k),P.getY(k),P.getZ(k),N.getX(k),N.getY(k),N.getZ(k),m);for(const k of g.index.array)i.push(o+k)}
  const tubo=(q,r,m,seg=6*q.length,round=7)=>unisci(new T.TubeGeometry(new T.CatmullRomCurve3(q.map(a=>new V(...a))),seg,r,round,false),m+64)
  const rullo=(x,y,z,r,h,axis,m,sides=16)=>{const g=new T.CylinderGeometry(r,r,h,sides,1);if(axis==='x')g.rotateZ(PI/2);if(axis==='z')g.rotateX(PI/2);g.translate(x,y,z);unisci(g,m+64)}
  // The mirror of a lamp: a shallow bowl open to the front, its socket in the middle, a black ring round it. (Domes that stood out looked like eggs.)
  const coppa=(x,y,z,r)=>{
    const d=r*.55,K=4,Q=14
    for(const [m,rows] of [[73,riga(K,t=>[r*t,z+d*(1-t*t),2*d*t/r,-1])],[67,[[r,z,0,-1],[r*1.13,z-.002,.6,-1],[r*1.16,z+.004,1,-.1],[r*1.16,z+d+.012,1,0]]]]){
      const o=p.length/3
      for(const [q,zz,a,b] of rows)for(let k=0;k<=Q;k++){const c=cos(2*PI*k/Q),s=sin(2*PI*k/Q),l=hypot(a,b);punto(x+q*c,y+q*s,zz,(m===73?-c:c)*a/l,(m===73?-s:s)*a/l,b/l,m)}
      for(let j=0;j<rows.length-1;j++)for(let k=0;k<Q;k++){const e=o+j*(Q+1)+k;i.push(e,e+1,e+Q+2,e,e+Q+2,e+Q+1)}
    }
    rullo(x,y,z+d*.55,r*.17,d*.9,'z',10,8)
  }
  const riga=(k,f)=>Array.from({length:k+1},(_,j)=>f(j/k,j))
  const lati=f=>{f(-1);f(1)}
  const nucleo=(z,x,y0,y1,m,c)=>lamiera(riga(9,t=>riga(16,q=>[(2*q-1)*x,y0+(y1-y0)*t,z+c*(1-(2*q-1)**2)])),m)

  // How high the skin lies over every five centimetres of the car. Before the doors and behind them nothing stands out of it: made for one kind of nose, the
  // rails of the inner wings came through the bonnet of the flatter ones as two bright horns.
  let fianco=null
  const passo=.05,W=w+.24,file=ceil(2*W/passo),righe=ceil((z1-z0)/passo)+1,quota=new Float32Array(file*righe).fill(-1)
  if(rest){
    const segna=(a,b,y)=>{if(a>=0&&a<file&&b>=0&&b<righe&&y>quota[b*file+a])quota[b*file+a]=y}
    for(let j=0;j<rest.length;j+=3)segna(floor((rest[j]+W)/passo),floor((rest[j+2]-z0)/passo),rest[j+1])
    fianco=new Float32Array(righe*34);for(let j=0;j<rest.length;j+=3){const a=floor(rest[j+1]/passo),b=floor((rest[j+2]-z0)/passo),x=abs(rest[j]);if(a>=0&&a<34&&b>=0&&b<righe&&x>fianco[b*34+a])fianco[b*34+a]=x}
    yield
    // (and the middle of the cells that a large sheet spans without a corner of its own in them)
    for(let t=0;t<idx.length;t+=3){
      if(t%60000===59997)yield
      const A=3*idx[t],B=3*idx[t+1],C=3*idx[t+2],xa=(rest[A]+W)/passo-.5,xb=(rest[B]+W)/passo-.5,xc=(rest[C]+W)/passo-.5,za=(rest[A+2]-z0)/passo-.5,zb=(rest[B+2]-z0)/passo-.5,zc=(rest[C+2]-z0)/passo-.5
      const a0=ceil(min(xa,xb,xc)),a1=floor(max(xa,xb,xc)),b0=ceil(min(za,zb,zc)),b1=floor(max(za,zb,zc));if(b0>b1)continue
      // (the same for the flank: upwards and along the car)
      const ya=rest[A+1]/passo-.5,yb=rest[B+1]/passo-.5,yc=rest[C+1]/passo-.5,h0=max(0,ceil(min(ya,yb,yc))),h1=min(33,floor(max(ya,yb,yc))),k=(zb-zc)*(ya-yc)+(yc-yb)*(za-zc)
      if(h0<=h1&&abs(k)>1e-7)for(let q=max(0,b0);q<=min(righe-1,b1);q++)for(let v=h0;v<=h1;v++){const l=((zb-zc)*(v-yc)+(yc-yb)*(q-zc))/k,m=((zc-za)*(v-yc)+(ya-yc)*(q-zc))/k;if(l>=0&&m>=0&&l+m<=1){const x=abs(l*rest[A]+m*rest[B]+(1-l-m)*rest[C]);if(x>fianco[q*34+v])fianco[q*34+v]=x}}
      if(a0>a1)continue
      const d=(zb-zc)*(xa-xc)+(xc-xb)*(za-zc);if(abs(d)<1e-7)continue
      for(let q=b0;q<=b1;q++)for(let v=a0;v<=a1;v++){const l=((zb-zc)*(v-xc)+(xc-xb)*(q-zc))/d,m=((zc-za)*(v-xc)+(xa-xc)*(q-zc))/d;if(l>=0&&m>=0&&l+m<=1)segna(v,q,l*rest[A+1]+m*rest[B+1]+(1-l-m)*rest[C+1])}
    }
    yield
  }
  // The lowest of the cells round a point that still belong to the same sheet: a wing falls off steeply to its side.
  const pelle=(x,z)=>{
    const a=floor((x+W)/passo),b=floor((z-z0)/passo);if(a<0||a>=file||b<0||b>=righe)return -1
    let low=quota[b*file+a];const own=low
    if(own>.3)for(let u=max(0,b-1);u<=min(righe-1,b+1);u++)for(let v=max(0,a-1);v<=min(file-1,a+1);v++){const q=quota[u*file+v];if(q>own-.2&&q<low)low=q}
    return low
  }
  // An end of the body as its skin shows it. s: -1 nose, 1 tail; end: where it stands. D: how deep behind the end the skin lies, for every five centimetres
  // across and upwards; low: the lower edge of the bumper; yb: how high its beam lies, a and b how far behind the end, in the middle and more towards the
  // corners; lampada: [x, y, depth] of the lamps.
  function* capo(s,end){
    const nx=ceil(2*W/passo),ny=34,D=new Float32Array(nx*ny).fill(9)
    const segna=(a,b,d)=>{if(a>=0&&a<nx&&b>=0&&b<ny&&d>-.03&&d<D[b*nx+a])D[b*nx+a]=d}
    for(let j=0;j<rest.length;j+=3)segna(floor((rest[j]+W)/passo),floor(rest[j+1]/passo),(end-rest[j+2])*s)
    yield
    for(let t=0;t<idx.length;t+=3){
      if(t%60000===59997)yield
      const A=3*idx[t],B=3*idx[t+1],C=3*idx[t+2],da=(end-rest[A+2])*s,db=(end-rest[B+2])*s,dc=(end-rest[C+2])*s;if(min(da,db,dc)>1||max(da,db,dc)<-.03)continue
      const xa=(rest[A]+W)/passo-.5,xb=(rest[B]+W)/passo-.5,xc=(rest[C]+W)/passo-.5,ya=rest[A+1]/passo-.5,yb=rest[B+1]/passo-.5,yc=rest[C+1]/passo-.5
      const a0=ceil(min(xa,xb,xc)),a1=floor(max(xa,xb,xc)),b0=ceil(min(ya,yb,yc)),b1=floor(max(ya,yb,yc));if(a0>a1||b0>b1)continue
      const d=(yb-yc)*(xa-xc)+(xc-xb)*(ya-yc);if(abs(d)<1e-7)continue
      for(let q=b0;q<=b1;q++)for(let v=a0;v<=a1;v++){const l=((yb-yc)*(v-xc)+(xc-xb)*(q-yc))/d,m=((yc-ya)*(v-xc)+(xa-xc)*(q-yc))/d;if(l>=0&&m>=0&&l+m<=1)segna(v,q,l*da+m*db+(1-l-m)*dc)}
    }
    yield
    // the middle value across the car between two distances from its middle; 9 where there is hardly any skin
    const met=(y0,y1,x0,x1,least=.4)=>{const q=[];let all=0;for(let b=max(0,floor(y0/passo+.01));b<=min(ny-1,floor(y1/passo+.01));b++)for(let a=0;a<nx;a++){const x=abs((a+.5)*passo-W);if(x<x0||x>x1)continue;all++;if(D[b*nx+a]<.6)q.push(D[b*nx+a])}return q.length<least*all?9:q.sort((a,b)=>a-b)[floor(q.length*.6)]}
    let low=9;for(const t of [.155,.3,.36,.6]){low=.1;while(low<1.2&&met(low,low,0,.6*w,.62)>t)low+=passo;if(low<(t<.2?.62:.8))break}
    if(low>.8)low=.3
    const alta=max(.47,low+.1),Dc=met(alta-.05,alta+.05,0,.3*w),De=met(alta-.05,alta+.05,.58*w,.78*w),a=min(.42,max(s<0?.15:.13,(Dc<9?Dc:.05)+.1)),b=min(.2,max(.06,(De<9?De:.2)+.1-a))
    const L=[[],[],[]];if(ids)for(let k=0;k<ids.length;k+=2)if(ids[k]>7&&ids[k]<11){const j=1.5*k,d=(end-rest[j+2])*s;if(rest[j]>.4*w&&d>-.03&&d<.9){L[0].push(rest[j]);L[1].push(rest[j+1]);L[2].push(d)}}
    const mezzo=q=>q.sort((a,b)=>a-b)[q.length>>1]
    return {s,end,D,nx,ny,low,alta,a,b,lampada:L[0].length>8?L.map(mezzo):null}
  }
  // How high the lid lies over a stretch of the car, the middle value.
  const coperchio=(za,zb)=>{const q=[];for(let k=0;k<=8;k++)for(let j=-4;j<=4;j++){const y=pelle(j*.14*w,za+(zb-za)*k/8);if(y>.3)q.push(y)}return q.length?q.sort((a,b)=>a-b)[floor(q.length*.35)]:.9}
  // Moves what was built for the first car to where this one has it: corners from o on; y: [from, to, from, to] heights, dz(t, u): how much deeper at that depth.
  const porta=(o,e,Y,quanto=1)=>{
    const k=Y?(Y[3]-Y[1])/(Y[2]-Y[0]):1,sa=e.s<0?.15:.13,sb=e.s<0?.1:.09
    for(let j=o;j<p.length;j+=3){
      if(Y)p[j+1]=Y[1]+(p[j+1]-Y[0])*k
      const t=(e.end-p[j+2])*e.s,u=min(1.2,abs(p[j])/(.76*w)),q=max(0,min(1,(t-.2)/.75)),v=1-q*q*(3-2*q)
      p[j+2]-=e.s*((e.a-sa)+(e.b-sb)*u*u)*v*quanto
    }
  }
  // And at last nothing stands out of the skin, whatever body it is: not before the end, not beside it, not under the edge of the bumper. Pushed back by a share that
  // changes softly from place to place, as in sotto.
  const dentro=(e,o,meta=false)=>{
    const P=.1,U=ceil(2*W/P)+1,R=18,{D,nx,ny,s,end,low}=e,pelleA=(x,y)=>{
      // the deepest of the cells round it that belong to the same skin: bars and hooks before it do not count
      const a=floor((x+W)/passo),b=floor(y/passo);let far=-1;for(let q=max(0,b-1);q<=min(ny-1,b+1);q++)for(let v=max(0,a-1);v<=min(nx-1,a+1);v++){const d=D[q*nx+v];if(d<.45&&d>far)far=d}return far}
    let quanto=new Float32Array(U*R)
    for(let j=o;j<p.length;j+=3){
      if(meta&&(p[j+2]-(front+rear)/2)*s<0)continue
      if(p[j+1]<low+.012)p[j+1]=low+.012
      const t=(end-p[j+2])*s;if(t>.7)continue
      const d=pelleA(p[j],p[j+1]);if(d<0)continue
      const need=(d+.022-t)/(1-max(0,t)/1.2);if(need<=0)continue
      const c=min(R-1,max(0,floor(p[j+1]/P+.5)))*U+min(U-1,max(0,floor((p[j]+W)/P+.5)));if(need>quanto[c])quanto[c]=need
    }
    for(const media of [false,true]){
      const was=quanto;quanto=new Float32Array(U*R)
      for(let b=0;b<R;b++)for(let a=0;a<U;a++){let q=0,n=0;for(let u=max(0,b-1);u<=min(R-1,b+1);u++)for(let v=max(0,a-1);v<=min(U-1,a+1);v++){const g=was[u*U+v];if(media){q+=g;n++}else if(g>q)q=g}quanto[b*U+a]=media?q/n:q}
    }
    for(let j=o;j<p.length;j+=3){
      const t=(end-p[j+2])*s;if(t>1.2)continue
      const u=min(U-1.001,max(0,(p[j]+W)/P)),v=min(R-1.001,max(0,p[j+1]/P)),a=floor(u),b=floor(v),x=u-a,y=v-b,q=b*U+a
      p[j+2]-=s*((quanto[q]*(1-x)+quanto[q+1]*x)*(1-y)+(quanto[q+U]*(1-x)+quanto[q+U+1]*x)*y)*(1-max(0,t)/1.2)
      const d=pelleA(p[j],p[j+1]);if(d>=0&&(end-p[j+2])*s<d+.012)p[j+2]=end-s*(d+.012)
    }
  }
  // Beside: how far out the skin goes, for every five centimetres upwards and along the car.
  const largo=(y,z)=>{const a=floor(y/passo),b=floor((z-z0)/passo);let m=9;for(let q=max(0,b-1);q<=min(righe-1,b+1);q++){const v=a<0||a>33?0:fianco[q*34+a];if(v>.3&&v<m)m=v}return m}
  const stringi=(o,fine=p.length)=>{for(let j=o;j<fine;j+=3){const x=abs(p[j]),m=largo(p[j+1],p[j+2])-.018;if(x>m&&x>.3)p[j]=p[j]<0?-m:m}}
  // What stands too high is pressed flatter as a whole, by a share that changes softly from place to place: corner by corner the beam and the buckets of the
  // lamps got spikes. The share of a cell is the smallest of its neighbourhood, so no corner is left above the skin.
  const sotto=(da=0)=>{
    const P=.1,U=ceil(2*W/P)+1,R=ceil((z1-z0)/P)+2,B=.3,fuori=z=>z>front+.75&&z<rear-.75
    let quanto=new Float32Array(U*R).fill(1)
    for(let k=da;k<p.length;k+=3){
      const x=p[k],y=p[k+1]-B,z=p[k+2];if(y<.02||fuori(z))continue
      const h=pelle(x,z)-.03-B;if(h<-.03||y<=h)continue
      const c=min(R-1,max(0,floor((z-z0)/P+.5)))*U+min(U-1,max(0,floor((x+W)/P+.5))),s=max(.15,h/y);if(s<quanto[c])quanto[c]=s
    }
    for(const media of [false,true]){
      const was=quanto;quanto=new Float32Array(U*R)
      for(let b=0;b<R;b++)for(let a=0;a<U;a++){let s=media?0:1,n=0;for(let u=max(0,b-1);u<=min(R-1,b+1);u++)for(let v=max(0,a-1);v<=min(U-1,a+1);v++){const q=was[u*U+v];if(media){s+=q;n++}else if(q<s)s=q}quanto[b*U+a]=media?s/n:s}
    }
    for(let k=da;k<p.length;k+=3){
      const y=p[k+1]-B,z=p[k+2];if(y<.02||fuori(z))continue
      const u=min(U-1.001,max(0,(p[k]+W)/P)),v=min(R-1.001,max(0,(z-z0)/P)),a=floor(u),b=floor(v),s=u-a,t=v-b,q=b*U+a
      p[k+1]=B+y*((quanto[q]*(1-s)+quanto[q+1]*s)*(1-t)+(quanto[q+U]*(1-s)+quanto[q+U+1]*s)*t)
      const h=pelle(p[k],z);if(h>B&&p[k+1]>h-.012)p[k+1]=h-.012
    }
  }
  const fine=()=>{
    const g=new T.BufferGeometry()
    const parti=[];let da=0;for(const l of liste){parti.push([da,l.length]);da+=l.length}
    g.userData={parti,sedili};g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setAttribute('normal',new T.BufferAttribute(new Int16Array(n),3,true));g.setAttribute('finish',new T.BufferAttribute(new Uint8Array(f),2));g.setIndex(liste[0].concat(liste[1],liste[2]))
    return g
  }
  if(heavy){
    // Behind the skin of a lorry, a bus, the pumper: two rails of dark, dirty steel from end to end, their cross members, a tall radiator, the engine, axles,
    // an air tank. (It was the structure of a car: smooth pale plates where a tail had been torn off.)
    const h=heavy===2?.56:.74,s0=.35 // (inside the rails that these bodies have of their own)
    // Where the bonnet begins and the body ends: before that there may be a snow blade with its lift, behind it a step for the crew.
    const alta=b=>{for(let a=floor((W-.3)/passo);a<=(W+.3)/passo;a++)if(quota[b*file+a]<h+.35)return false;return true}
    // (from the axles outwards, as far as the skin goes on without a gap)
    let b0=floor((front-z0)/passo),b1=floor((rear-z0)/passo);while(b0>0&&alta(b0-1))b0--;while(b1<righe-1&&alta(b1+1))b1++
    const zn=min(front-.3,z0+b0*passo),za=zn+.12,zt=max(rear+.4,z0+b1*passo-.1)
    const parte=k=>{i=liste[k?2:0]} // (the frame is cut in two halves, one for each end)
    for(const [k,ax] of [[0,front],[1,rear]]){
      parte(k)
      for(const s of [-1,1]){trave(riga(8,q=>{const t=(q+k)/2;return [s*(s0+.05*max(0,1-t*4)),h,za+t*(zt-.05-za)]}),.032,.095,11,.12);yield
        trave(riga(6,t=>[s*(s0+.1),h-.1-.13*sin(t*PI),ax-.55+1.1*t]),.036,.022,11,.2)} // leaf springs
    }
    for(const [k,z] of [[0,za+.02],[0,front+.62],[1,(front+rear)/2],[1,rear-.6],[1,zt-.08]]){parte(k);trave(riga(4,t=>[(2*t-1)*s0,h,z]),.04,.07,11,.15)}
    yield
    for(const [k,z] of [[0,front],[1,rear]]){parte(k);rullo(0,h-.24,z,.06,w*1.5,'x',11,12)}
    cassa(0,h-.24,rear,.16,.15,.17,11,1,.45);tubo([[0,h-.2,rear-.16],[0,h-.04,(front+rear)/2],[0,h+.05,front+.6]],.045,11,10,10)
    const L=heavy===2?.3:.4,m=max(front,zn+L+.42),alto=min(.62,pelle(.3,zn+.22)-h-.09),ma=min(1,(pelle(.12,m-L)-h-.1)/.55)
    parte(0);nucleo(zn+.22,.36,h+.02,h+alto,6,-.012);for(const s of [-1,1])trave(riga(3,t=>[s*.385,h+.02+(alto-.02)*t,zn+.22]),.025,.04,11)
    yield
    cassa(0,h+.24*ma,m,.17,.2*ma,L,10,3);cassa(0,h+.49*ma,m,.1,.06*ma,L-.02,10,3,.4);rullo(0,h+.24*ma,m-L-.06,.17*ma,.03,'z',7,18)
    tubo([[.24,h+alto-.08,zn+.26],[.24,h+min(alto,.56*ma),m-L-.04],[.1,h+.5*ma,m-L+.08]],.03,7,18,8);tubo([[-.24,h+.1,zn+.26],[-.26,h+.06,m-L-.05],[-.12,h+.1,m-L+.06]],.03,7,18,8)
    parte(1);rullo(.62,h-.05,(front+rear)/2+.4,.12,.62,'z',11,16);tubo([[-.3,h-.12,front+.3],[-.55,h-.12,(front+rear)/2],[-.56,h-.1,rear-.5],[-.5,h-.16,min(z1-.4,zt-.05)]],.045,10,20,10)
    yield
    for(const s of [-1,1]){parte(0);tubo([[s*.36,h+.04,za+.1],[s*.5,h-.02,za],[s*.62,h-.1,za-.04],[s*.58,h-.24,za]],.007,7,16,5);parte(1);tubo([[s*.36,h+.03,zt-.3],[s*.5,h-.04,zt-.22],[s*.6,h-.02,zt-.18],[s*.62,h-.2,zt-.2]],.007,7,16,5)}
    if(rest){
      // (axles and springs hang lowest: not under the edge of the bumper at either end)
      sotto();yield
      for(const [s,end] of [[-1,zn],[1,z1]]){
        const e=yield* capo(s,end),fondo=e.low+.02,giu=h-.4,su_=h-.1
        for(let j=0;j<p.length;j+=3)if((p[j+2]-(front+rear)/2)*s>0){if(p[j+1]<su_&&giu<fondo)p[j+1]=su_-(su_-p[j+1])*max(.1,(su_-fondo)/(su_-giu));const x=abs(p[j]),m=largo(p[j+1],p[j+2])-.018;if(x>m&&x>.3)p[j]=p[j]<0?-m:m}
        dentro(e,0,true);stringi(0);yield
      }
    }
    return fine()
  }

  // ---- the nose ----
  // (built for the first car and then moved to where this body has it: the beam with its legs behind the bumper, the lamps' buckets behind the lamps, all else
  // between the edge of the bumper and the lid)
  const E0=rest?yield* capo(-1,z0):null,E1=rest?yield* capo(1,z1):null;if(rest)su=0
  const arco=u=>z0+.15+.1*u*u,resto=[],fari=[],travi=[];let o0=p.length;const a=(l,q)=>{if(p.length>o0)l.push([o0,p.length]);o0=p.length;return q}
  trave(riga(14,t=>[(2*t-1)*w*.76,.5,arco(2*t-1)]),.022,.058,4,.3)
  for(const y of [-.026,.026])trave(riga(14,t=>[(2*t-1)*w*.75,.5+y,arco(2*t-1)-.024]),.009,.015,4,.4) // its two ridges
  trave(riga(10,t=>[(2*t-1)*w*.64,.5+.008*sin(t*23),arco(2*t-1)-.056]),.022,.04,3,.5) // foam that takes the small knocks
  for(const s of [-1,1]){
    const q=arco(.5)
    trave(riga(4,t=>[s*w*.5,.5,q+.03+t*.13]),.048,.052,4);trave([[s*w*.5,.5,q+.155],[s*w*.5,.5,q+.17]],.075,.075,4,.1) // crush can on its plate
    trave(riga(10,t=>[s*w*(.5-.05*t*t),.5-.12*t*t,q+.17+t*(front+.5-q-.17)]),.042,.058,5)                                  // chassis leg
    a(travi);yield
    cassa(s*w*.72,.61,z0+.36,.12,.07,.09,3,2)                                                                          // lamp bucket
    coppa(s*w*.655,.62,z0+.238,.046);coppa(s*w*.79,.62,z0+.24,.039);a(fari)
    trave(riga(8,t=>[s*w*(.66+.1*sin(t*2)),.8-.05*(1-t),z0+.36+t*(front+.55-z0-.36)]),.03,.03,5)                          // upper rail of the inner wing
    yield
    lamiera(riga(9,t=>{const z=z0+.44+t*(front+.5-z0-.44),b=max(0,1-((z-front)/.36)**2);return [[s*w*.52,.55,z],[s*w*(.55+.0*b),.62+.05*b,z],[s*w*(.6-.02*b),.72+.05*b,z],[s*w*.66,.785,z]]}),5)
    rullo(s*w*.6,.73,front+.02,.088,.16,'y',5);rullo(s*w*.6,.815,front+.02,.05,.012,'y',4);rullo(s*w*.6,.825,front+.02,.016,.03,'y',4,8)  // strut tower
    lamiera(riga(14,t=>{const a=-.35+t*(PI+.7),R=.39;return [.56,.68,.8,.87].map((x,k)=>[s*w*x,.33+R*sin(a)*(k===3?.985:1),front+R*cos(a)*(k===3?.985:1)])}),3) // liner of the arch
    rullo(s*w*.27,.55,z0+.265,.043,.03,'z',3)                                                                          // horn
    yield
    a(resto)
    // cables of the lamps, torn out of their clips
    tubo([[s*w*.6,.7,z0+.36],[s*w*.68,.62,z0+.27],[s*w*.64,.5,z0+.21],[s*w*.7,.4,z0+.24]],.006,7,18,5)
    a(fari);yield
  }
  nucleo(z0+.305,w*.5,.3,.66,6,-.012);nucleo(z0+.272,w*.46,.34,.62,6,-.01)     // radiator, condenser before it
  lati(s=>trave(riga(5,t=>[s*w*.525,.28+.4*t,z0+.31]),.026,.022,3))
  for(const y of [.29,.675])trave(riga(12,t=>[(2*t-1)*w*.56,y,z0+.31]),.026,.017,3)
  trave(riga(12,t=>[(2*t-1)*w*.66,.735+.02*(1-(2*t-1)**2),z0+.33]),.034,.014,5)   // panel that carries the bonnet catch
  cassa(0,.735,z0+.3,.03,.03,.014,4);tubo([[.02,.75,z0+.33],[.2,.77,z0+.36],[.5,.78,z0+.42],[w*.6,.8,z0+.6]],.004,7,14,4)
  lamiera(riga(9,t=>riga(8,q=>[(2*q-1)*w*.64,.2+.012*sin(q*17+t*5),z0+.12+t*(front+.3-z0-.12)])),3) // tray
  yield
  // engine
  const e=front+.04
  cassa(0,.43,e,.2,.13,.27,10,2);cassa(0,.615,e,.24,.05,.28,3,3,.4)
  for(let k=-3;k<=3;k++)cassa(k*.055,.668,e+.02,.011,.008,.2,18,1,.4)
  lati(s=>tubo([[s*.24,.56,e-.2],[s*.29,.5,e],[s*.27,.42,e+.22]],.034,10,12,8))
  rullo(0,.47,e-.32,.1,.03,'z',4,18);rullo(.13,.56,e-.32,.045,.03,'z',10,14);rullo(-.14,.4,e-.32,.06,.03,'z',10,14)
  cassa(.47,.56,front+.13,.12,.09,.15,3,2,.3);tubo([[.42,.62,front-.03],[.34,.66,front-.2],[.2,.65,front-.27],[.08,.64,front-.2]],.036,7,22,10)
  cassa(-.46,.55,front+.17,.095,.09,.13,18,1,.12);cassa(-.46,.645,front+.17,.09,.008,.12,3);for(const z of [-.07,.07])rullo(-.46,.66,front+.17+z,.011,.025,'y',4,8)
  cassa(-.47,.61,front-.17,.075,.07,.08,8,1,.5);rullo(-.47,.69,front-.17,.026,.024,'y',3,12)
  yield
  tubo([[.27,.62,z0+.33],[.27,.68,z0+.46],[.2,.66,front-.36],[.12,.6,front-.26]],.021,7,20);tubo([[-.3,.35,z0+.33],[-.32,.33,z0+.5],[-.2,.36,front-.35],[-.1,.4,front-.27]],.021,7,20)
  tubo([[-.33,.6,z0+.3],[-.4,.63,z0+.45],[-.43,.64,front-.2],[-.3,.66,front+.3]],.0075,4,20,6);tubo([[-.36,.57,z0+.3],[-.44,.6,z0+.45],[-.47,.7,front-.05],[-.32,.7,front+.32]],.005,4,20,5)
  tubo([[-w*.55,.76,z0+.4],[-.3,.73,z0+.36],[0,.71,z0+.38],[.3,.74,z0+.36],[w*.55,.75,z0+.42]],.011,7,26,6)
  tubo([[-.18,.38,z0+.24],[-.05,.3,z0+.2],[.1,.27,z0+.17],[.2,.33,z0+.22]],.007,7,16,5)
  tubo([[-w*.6,.835,front+.02],[-.2,.85,front+.1],[.2,.85,front+.1],[w*.6,.835,front+.02]],.013,4,16,8)      // brace between the towers
  a(resto);yield
  if(rest){
    const tetto=coperchio(z0+.4,front+.3)-.05,sotto_=max(.19,E0.low+.03),Y=[.19,sotto_,.87,max(sotto_+.35,tetto)],dy=E0.alta-.5
    const muovi=(l,fn)=>{for(const [da,fino] of l){const coda_=p.splice(fino);fn(da);for(const v of coda_)p.push(v)}}
    muovi(travi,da=>{for(let j=da+1;j<p.length;j+=3)p[j]+=dy;porta(da,E0,null)})
    muovi(resto,da=>porta(da,E0,Y))
    // (a lamp far from there, low or high, near the middle or at the edge: buckets and bowls go there, a hand behind it)
    const L=E0.lampada,lx=L?max(-.3*w,min(.2*w,L[0]-.72*w)):0,ly=L?L[1]-.62:(Y[3]-.87)*.6,lz=L?max(-.02,min(.45,L[2]-.2)):E0.a-.15+(E0.b-.1)
    muovi(fari,da=>{for(let j=da;j<p.length;j+=3){p[j]+=(p[j]<0?-1:1)*lx;p[j+1]+=ly;p[j+2]+=lz}})
    yield;sotto(0);stringi(0);yield;dentro(E0,0);stringi(0);yield
  }
  const fineNaso=p.length;i=liste[2];o0=p.length
  // ---- the tail ----
  const coda=u=>z1-.13-.09*u*u
  trave(riga(12,t=>[(2*t-1)*w*.74,.5,coda(2*t-1)]),.02,.052,4,.3)
  trave(riga(8,t=>[(2*t-1)*w*.6,.5+.008*sin(t*23),coda(2*t-1)+.04]),.018,.036,3,.5)
  travi.length=resto.length=0;a(travi);yield
  for(const s of [-1,1]){
    trave(riga(3,t=>[s*w*.5,.49,coda(.5)-.02-t*.12]),.045,.05,4);trave(riga(5,t=>[s*w*.5,.49-.08*t,coda(.5)-.14-t*.5]),.045,.055,5);a(travi)
    cassa(s*w*.72,.68,z1-.24,.12,.07,.07,3);tubo([[s*.3,.3,z1-.44],[s*.42,.29,z1-.3],[s*.46,.29,z1-.12]],.029,4,10,12)
    lamiera(riga(4,t=>[[s*w*.74,.44,z1-.3-.6*t],[s*w*.77,.62,z1-.3-.6*t],[s*w*.72,.8,z1-.32-.6*t]]),3)
    tubo([[s*w*.62,.72,z1-.28],[s*w*.7,.62,z1-.19],[s*w*.62,.5,z1-.13],[s*w*.68,.42,z1-.16]],.006,7,16,5)
    a(resto);yield
  }
  trave(riga(10,t=>[(2*t-1)*w*.72,.66,z1-.25]),.02,.035,5)
  rullo(0,.3,z1-.44,.088,.56,'x',10,18)
  lamiera(riga(5,t=>riga(8,q=>[(2*q-1)*w*.74,.43+.006*sin(q*19+t*7),z1-.24-t*.72])),3)
  lamiera(riga(3,t=>riga(8,q=>[(2*q-1)*w*.74,.43+.38*t,z1-.96])),3)
  a(resto);yield
  if(rest){
    const sotto_=max(.21,E1.low+.03),tetto=min(1,coperchio(z1-.85,z1-.3)-.05),Y=[.21,sotto_,.81,max(sotto_+.3,tetto)],dy=E1.alta-.5,muovi=(l,fn)=>{for(const [da,fino] of l){const coda_=p.splice(fino);fn(da);for(const v of coda_)p.push(v)}}
    muovi(travi,da=>{for(let j=da+1;j<p.length;j+=3)p[j]+=dy;porta(da,E1,null)})
    muovi(resto,da=>porta(da,E1,Y))
    yield;sotto(fineNaso);stringi(fineNaso);yield;dentro(E1,fineNaso);stringi(fineNaso);yield
  }
  const fineCoda=p.length;i=liste[1]
  // (the floor lies as high as the sills of this body)
  if(rest){const q=new Array(12).fill(9);for(let j=0;j<rest.length;j+=3){const x=abs(rest[j]);if(abs(rest[j+2])<.6&&x>.5*w&&x<.95*w){const b=floor((rest[j+2]+.6)*10);if(rest[j+1]<q[b])q[b]=rest[j+1]}}const y=q.sort((a,b)=>a-b)[6];lift=y<9?max(0,min(.36,y-.22)):lift}
  su=lift
  // ---- the cabin behind a door ----
  // (Seats and dashboard stay below roof and screen: made for a car of 1.3 m, the headrests stood on the roof of the lowest one as black blocks and its
  // dashboard came out through the glass.)
  const sopra=(x,z)=>{let y=-1;if(rest)for(let j=0;j<rest.length;j+=3){const a=abs(rest[j])-x,b=rest[j+2]-z;if(a<.13&&a>-.13&&b<.16&&b>-.16&&rest[j+1]>y)y=rest[j+1]}return y<.5?9:y}
  const cielo=sopra(.38,.5)-lift;yield
  let vetro=9;for(const z of [-.76,-.5]){vetro=min(vetro,sopra(w*.66,z)-lift);yield}
  const alto=y=>.3+(y-.3)*max(.5,min(1,(cielo-.1-.3)/.9)),cr=max(.06,min(.13,(vetro-.08-.62)/2)),cy=min(.78,vetro-.08-cr)
  cassa(0,.27,.1,w*.78,.02,.95,3,2);cassa(0,.4,.1,.1,.11,.7,3,2);trave(riga(6,t=>[(2*t-1)*w*(cielo<1.16?.4:.42),cy+.02*sin(t*6),-.58]),.14,cr,3,.28)
  // (sedili: [first, end) of the corners of the left and of the right seat)
  lati(s=>{sedili.push([p.length/3]);cassa(s*.38,alto(.44),.12,.24,.08,.26,18,2,.6);trave([[s*.38,alto(.5),.36],[s*.38,alto(.8),.43],[s*.38,alto(1.06),.5]],.22,.055,18,.7);trave([[s*.38,alto(1.07),.5],[s*.38,alto(1.2),.52]],.12,.045,18,.7);sedili.at(-1).push(p.length/3)})

  yield
  if(rest){sotto(fineCoda);stringi(fineCoda);yield}
  return fine()
}
const vert=/*glsl*/`
  attribute vec2 finish;
  varying vec3 vN,vL,vV;
  varying vec2 vM;
  void main(){vec4 q=modelViewMatrix*vec4(position,1.);vN=mat3(modelMatrix)*normal;vL=position;vV=-(q.xyz*mat3(viewMatrix));vM=finish;gl_Position=projectionMatrix*q;}
`
// Lit by the sky and by what sun gets in: grime, oil and scuffs instead of clean surfaces.
const frag=/*glsl*/`
  uniform vec3 sun,keyLight,bounce,paintRGB;
  uniform float under,surfaceTag,scoperto;
  varying vec3 vN,vL,vV;
  varying vec2 vM;
  float dado(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float nube(vec3 p){
    vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);vec2 e=vec2(0.,1.);
    return mix(mix(mix(dado(i),dado(i+e.yxx),f.x),mix(dado(i+e.xyx),dado(i+e.yyx),f.x),f.y),mix(mix(dado(i+e.xxy),dado(i+e.yxy),f.x),mix(dado(i+e.xyy),dado(i+e.yyy),f.x),f.y),f.z);
  }
  void main(){
    float m=floor(vM.x+.5),tondo=step(63.5,m);m-=64.*tondo;
    vec3 V=normalize(vV),N=normalize(mix(cross(dFdx(vV),dFdy(vV)),vN,tondo)+1e-7*V);if(dot(N,V)<0.)N=-N;
    float g=nube(vL*26.),h=nube(vL*vec3(150.,60.,150.)),aria=mix(vM.y/255.,max(vM.y/255.,.8),scoperto*smoothstep(.45,.75,vL.y));
    vec3 base=vec3(.0105);float metallo=0.,liscio=26.,lucido=.035;
    if(m==4.){base=vec3(.062,.063,.066)*(.6+.7*h);metallo=.55;liscio=38.;lucido=.2;}
    else if(m==5.){base=pow(paintRGB,vec3(2.2))*.4+.004;liscio=60.;lucido=.03;} // (no clear coat in here, dust on it. paintRGB comes as the numbers of a screen, the power makes light of them: as light itself it shone mint green)
    else if(m==6.){
      // fins in rows between flat tubes; where something leaned on them they lie over and shine
      float px=max(fwidth(vL.x),fwidth(vL.y)),r=abs(fract(vL.y*105.)-.5),riga=mix(smoothstep(.36,.42,r),.2,smoothstep(.0025,.006,px));
      float lame=mix(.5+.5*sin(vL.x*2600.+9.*nube(vL*vec3(60.,105.,60.))),.5,smoothstep(.0006,.0018,px));
      base=mix(vec3(.013)*(.5+lame),vec3(.045),riga)*mix(.7,2.1,smoothstep(.55,.8,nube(vL*vec3(17.,9.,17.))));metallo=.35;lucido=.09;
    }
    else if(m==7.){base=vec3(.0075);lucido=.03;liscio=14.;}
    else if(m==8.){base=vec3(.29,.28,.235);lucido=.05;}
    else if(m==9.){base=vec3(.1);metallo=1.;liscio=70.;lucido=.4*(.6+.5*h);}
    else if(m==10.){base=mix(vec3(.05,.046,.042),vec3(.062,.036,.021),smoothstep(.35,.7,g));metallo=.2;lucido=.08;}
    else if(m==18.)base=vec3(.02,.0205,.022);
    // the inner side of a bonnet (fodera.js): the car's colour without the clear coat, black felt with its quilting, a yellow sticker
    else if(m==13.){base=pow(paintRGB,vec3(2.2))*.45+.004;liscio=20.;lucido=.02;}
    else if(m==12.){float px=max(fwidth(vL.x),fwidth(vL.z));vec2 q=abs(fract(vec2(vL.x+vL.z,vL.x-vL.z)*11.)-.5);base=vec3(.0125+.007*h)*mix(1.,.55,smoothstep(.44,.49,max(q.x,q.y))*(1.-smoothstep(.004,.02,px)));liscio=6.;lucido=.006;}
    else if(m==14.){base=vec3(.42,.27,.02);lucido=.04;}
    else if(m==11.){base=mix(vec3(.0085,.008,.0075),vec3(.021,.0125,.0075),smoothstep(.5,.85,g));lucido=.007;liscio=9.;} // painted frame steel, years of salt and road dirt
    else if(m==3.)lucido=.02;
    // road dirt from below, a film of dust on what looks up
    float terra=smoothstep(.62,.2,vL.y)*(.35+.5*g)+.3*smoothstep(.3,1.,N.y)*g;
    base=mix(base*(.72+.5*g),vec3(.026,.022,.018),.45*min(1.,terra)*(1.-.6*metallo));
    lucido*=1.-.6*min(1.,terra);
    // (what gets in there comes off road and sheet metal: with the sky's own blue the seats were blue beside a gray car)
    vec3 volta=mix(vec3(1.06,1.,.93)*dot(bounce,vec3(.3,.5,.2)),bounce,.25),cielo=volta*(1.05+.6*N.y)*aria,luce=keyLight*(1.-under*.95)*smoothstep(.2,.75,aria),H=normalize(V+sun),R=reflect(-V,N);
    float l=max(0.,dot(N,sun)),F=pow(1.-max(0.,dot(N,V)),5.);
    vec3 tinta=mix(vec3(1.),base*7.,metallo*.7);
    lucido*=mix(1.,.2+.8*smoothstep(-.12,.4,R.y),metallo); // (metal shows the road below the horizon, not a second sky: the lamps' mirrors were white eggs)
    vec3 c=base*(cielo+luce*l)*(1.-.5*metallo);
    c+=tinta*volta*aria*(lucido+F*.22)*(1.1+.9*smoothstep(-.15,.5,R.y))+tinta*luce*lucido*(.35*liscio/16.)*pow(max(0.,dot(N,H)),liscio);
    gl_FragColor=vec4(c,surfaceTag);
  }
`
export function telaio(u){
  const v={scoperto:{value:0}};for(const k of ['sun','keyLight','bounce','under','surfaceTag','paintRGB'])v[k]=u[k]??{value:k==='surfaceTag'?.78:k==='under'?0:new T.Color(.05,.05,.05)}
  return new T.ShaderMaterial({name:'Under the panels',uniforms:v,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide})
}
// For the warm-up: a scrap of it that is linked with the rest and never drawn.
export function provino(u){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));g.setAttribute('normal',new T.BufferAttribute(new Int16Array(9),3,true));g.setAttribute('finish',new T.BufferAttribute(new Uint8Array(6),2));g.setIndex([0,1,2])
  const m=new T.Mesh(g,telaio(u));m.name='Under the panels';m.visible=false;return m
}
