// Sassi • where a stone comes to rest. Two steps, once for every stone, on the
// display thread and spread over the drive (sassi.js):
//   posa()     turns a record of detriti.js, of the survey (scatter.js) or of a river
//              (torrente.js) into its final place: down to its waist in the ground;
//   assesta()  does that for a whole stretch and piles up its heaps: every stone of a heap
//              is let down with its real shape until it meets the ground or what lies there
//              already, tries the places next to it for a lower one, as a rolling stone
//              does, and settles a quarter of its height into it. So nothing hangs in the
//              air, whatever shape lies on whatever other.
// No three.js here: tests/posa.test.js measures the gaps in Node.
import {G,KINDS} from './sassi-forme.js'

const {min,max,abs,hypot,floor,ceil,sqrt,cos,sin,PI}=Math
const hash=(x,z,k)=>{const v=sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return v-floor(v)}
export const POSED=64      // slot 3 from here on: 64 + shape
const STEEP=.82,HEAP=5,DEEP=.27,BIG=.3, // (DEEP: this share of its height goes into what lies below; for one from BIG half lengths on more, see assesta)
  CELL=.035,TILE=32,EMPTY=-1e9

// The blocks and splinters that have a broad side: shapes whose shortest direction runs
// along one of their axes (within 20 degrees), with that axis. The others would lie askew.
function broad(quarry,kind){
  const known=quarry.broad??={};if(known[kind])return known[kind]
  const [first,many]=quarry.of[KINDS[kind]],V=4*(G+1)*(G+1),all=[]
  for(let k=first;k<first+many;k++){
    const pts=[],f=quarry.form;for(let j=0;j<=G;j+=8)for(let i=0;i<=G;i+=8){const o=V*k+4*(j*(G+1)+i);pts.push(f[o],f[o+1],f[o+2])}
    const wide=(x,y,z)=>{let lo=1e9,hi=-1e9;for(let i=0;i<pts.length;i+=3){const v=pts[i]*x+pts[i+1]*y+pts[i+2]*z;if(v<lo)lo=v;if(v>hi)hi=v}return hi-lo}
    let best=1e9,dir=[1,0,0];for(let i=0;i<220;i++){const y=(i+.5)/220,a=i*2.39996,r=sqrt(1-y*y),d=[r*cos(a),y,r*sin(a)],w=wide(...d);if(w<best){best=w;dir=d}}
    const axis=dir.map(abs).reduce((m,v,i,l)=>v>l[m]?i:m,0);all.push([k,[1,0,2][axis],abs(dir[axis])]) // (side 0: y stands up, 1: x, 2: z)
  }
  const good=all.filter(q=>q[2]>.94);return known[kind]=good.length>2?good:all.sort((a,b)=>b[2]-a[2]).slice(0,3)
}
// The final record: columns, 64+shape, size, height of the ground there, a number of its
// own; then brightness and the slope of the ground.
export function posa(e,o,id,quarry){
  const {of,pose}=quarry
  const x=e[o+12],z=e[o+14],final=e[o+3]>6,r=k=>hash(x,z,k)
  let s=hypot(e[o],e[o+1],e[o+2]),kind,nx=0,nz=0,ground,tall=1
  const h=hypot(e[o+4],e[o+5],e[o+6])
  if(final){const k=floor((e[o+3]-6)/4);kind=k%HEAP;nx=e[o+3]-8-4*k;nz=e[o+7];ground=e[o+11];tall=kind===1||kind===3?.7+.26*r(8):.82+.34*r(8)}
  else if(id===20){
    // (what lies in a creek has fallen into it: blocks, in the sandstone flags above all; round are the small ones)
    const flags=of.lastra[1]>9,q=r(1);kind=s<.2?q<.5?4:q<.75?1:flags?2:0:flags?q<.34?2:q<.74?1:q<.92?0:4:q<.5?0:q<.82?1:4
    ground=e[o+13]+.45*h;tall=min(1.2,max(.55,h/s*.95))}
  else{
    kind=id<7?0:id===10?4:r(1)<.6?1:2
    if(id<=10&&e[o+3]>2){ground=e[o+11];nx=e[o+3]-4;nz=e[o+7]}
    else if(id>=27){let ux=e[o+4]/h,uy=e[o+5]/h,uz=e[o+6]/h;if(uy<0){ux=-ux;uy=-uy;uz=-uz}if(uy>.25){nx=ux;nz=uz}ground=e[o+13]+.3*h*max(.25,uy)}
    else ground=e[o+13]+.45*h
    s=min(2.2,s)
  }
  kind=min(4,max(0,kind));let [first,many]=of[KINDS[kind]],shape=first+min(many-1,floor(r(2)*many)),side=0
  // Flags lie flat, and blocks and splinters on their broadest side, as everything does
  // that has fallen: none stands upright.
  if(kind===1||kind===3){const l=broad(quarry,kind);[shape,side]=l[min(l.length-1,floor(r(2)*l.length))]}
  const [low,waist,top]=pose[shape][side]
  const ny=sqrt(max(.05,1-nx*nx-nz*nz)),lean=kind===0?.35:.6+.35*r(11),tip=kind===2?.16:kind===4?.3:.34
  let ux=nx*lean+tip*(r(12)-.5),uy=ny,uz=nz*lean+tip*(r(13)-.5),q=1/hypot(ux,uy,uz);ux*=q;uy*=q;uz*=q
  // (35 degrees out of the level at most, on any slope)
  if(uy<STEEP){q=sqrt((1-STEEP*STEEP)/max(1e-6,ux*ux+uz*uz));ux*=q;uz*=q;uy=STEEP}
  const yaw=r(4)*2*PI;let ax=cos(yaw),ay=0,az=sin(yaw);q=ax*ux+az*uz;ax-=q*ux;ay-=q*uy;az-=q*uz;q=1/hypot(ax,ay,az);ax*=q;ay*=q;az*=q
  const cx=ay*uz-az*uy,cy=az*ux-ax*uz,cz=ax*uy-ay*ux,su=s*tall,sw=s*(kind===1||kind===3?.94+.12*r(6):.82+.2*r(6))
  // into the ground: to the waist, at least a third, never more than it takes to be seen
  const H=top-low,least=kind===0?.34+.16*r(5):kind===4?.36+.2*r(5):.24+.14*r(5)
  const line=min(low+.6*H,max(waist,low+least*H))*su+.35*s*hypot(nx,nz)*(1-lean)
  const kx=side===1?su:s,ky=side===0?su:sw,kz=side===2?su:side===1?s:sw
  const col=(i,a,b,c,k)=>{e[o+i]=a*k;e[o+i+1]=b*k;e[o+i+2]=c*k}
  const A=i=>side===i?1:0 // which axis of the shape stands up
  if(A(0)){col(0,ax,ay,az,kx);col(4,ux,uy,uz,ky);col(8,cx,cy,cz,kz)}
  else if(A(1)){col(0,ux,uy,uz,kx);col(4,cx,cy,cz,ky);col(8,ax,ay,az,kz)}
  else{col(0,cx,cy,cz,kx);col(4,ax,ay,az,ky);col(8,ux,uy,uz,kz)}
  e[o+3]=POSED+shape;e[o+7]=s;e[o+11]=ground+(nx*ux+nz*uz)/ny*line
  e[o+12]=x-ux*line;e[o+13]=ground-uy*line;e[o+14]=z-uz*line;e[o+15]=r(7)
  e[o+16]=e[o+16]>0&&e[o+16]<3?e[o+16]:1;e[o+17]=nx/ny;e[o+18]=nz/ny
}

// --- heaps ----------------------------------------------------------------------
// The heap so far, seen from above: its surface every 3.5 cm, in tiles.
const tiles=new Map(),pool=[];let used=0
const tile=(i,j,make)=>{
  const a=floor(i/TILE),b=floor(j/TILE),k=a*65536+b;let t=tiles.get(k)
  if(!t&&make){t=pool[used]??=new Float32Array(TILE*TILE);used++;t.fill(EMPTY);tiles.set(k,t)}
  return t
}
const surface=(i,j)=>{const t=tile(i,j,false);return t?t[(i-floor(i/TILE)*TILE)*TILE+j-floor(j/TILE)*TILE]:EMPTY}
// One stone from above and from below, on the same grid.
const STEP=G/8,ROW=9,P=new Float32Array(3*ROW*ROW);let W=0,L=0,I0=0,J0=0,top=new Float32Array(4096),low=new Float32Array(4096)
function cast(e,o,form){
  const V=4*(G+1)*(G+1)*(e[o+3]-POSED);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9
  for(let j=0,p=0;j<ROW;j++)for(let i=0;i<ROW;i++,p+=3){
    const f=V+4*(j*STEP*(G+1)+i*STEP),a=form[f],b=form[f+1],c=form[f+2]
    const x=P[p]=e[o+12]+e[o]*a+e[o+4]*b+e[o+8]*c,z=P[p+2]=e[o+14]+e[o+2]*a+e[o+6]*b+e[o+10]*c
    P[p+1]=e[o+13]+e[o+1]*a+e[o+5]*b+e[o+9]*c
    if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z
  }
  I0=floor(x0/CELL);J0=floor(z0/CELL);W=ceil(x1/CELL)-I0+1;L=ceil(z1/CELL)-J0+1
  if(W*L>top.length){top=new Float32Array(2*W*L);low=new Float32Array(2*W*L)}
  top.fill(EMPTY,0,W*L);low.fill(-EMPTY,0,W*L)
  for(let j=0;j<ROW-1;j++)for(let i=0;i<ROW-1;i++){
    const a=3*(j*ROW+i),b=a+3,c=a+3*ROW,d=c+3
    // (the fold of the square: the same diagonals as the mesh)
    if((i<4)===(j<4)){facet(a,c,b);facet(b,c,d)}else{facet(a,d,b);facet(a,c,d)}
  }
}
function facet(a,b,c){
  const ax=P[a]/CELL-I0,az=P[a+2]/CELL-J0,bx=P[b]/CELL-I0,bz=P[b+2]/CELL-J0,cx=P[c]/CELL-I0,cz=P[c+2]/CELL-J0,D=(bx-ax)*(cz-az)-(cx-ax)*(bz-az)
  if(abs(D)<1e-9)return
  const i0=max(0,ceil(min(ax,bx,cx)-1e-6)),i1=min(W-1,floor(max(ax,bx,cx)+1e-6)),j0=max(0,ceil(min(az,bz,cz)-1e-6)),j1=min(L-1,floor(max(az,bz,cz)+1e-6))
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
    const u=((i-ax)*(cz-az)-(cx-ax)*(j-az))/D,v=((bx-ax)*(j-az)-(i-ax)*(bz-az))/D;if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue
    const y=P[a+1]+u*(P[b+1]-P[a+1])+v*(P[c+1]-P[a+1]),k=i*L+j
    if(y>top[k])top[k]=y;if(y<low[k])low[k]=y
  }
}
// How far this stone must be lifted there (cells off its place) to lie on what is below;
// EMPTY: nothing is. Only what is under its middle carries it: a stone that touches a block
// with its rim alone slips down beside it (and leans on it: the rim may go into the block).
function lift(di,dj,most){
  let up=EMPTY
  for(let i=0;i<W;i++)for(let j=0;j<L;j++){const k=i*L+j,a=(2*i+1)/W-1,b=(2*j+1)/L-1;if(low[k]>1e8||a*a+b*b>.36)continue;const y=surface(I0+i+di,J0+j+dj);if(y<-1e8)continue;const q=y-low[k];if(q>up&&q<most)up=q}
  return up
}
// The ground between the stones: the nearest place where detriti.js has asked for it.
const known=new Map(),pin=(x,z)=>floor(x)*65536+floor(z)
function ground(x,z){
  let best=1e9,y=0;const I=floor(x),K=floor(z)
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const q of known.get((I+a)*65536+K+b)??[]){const X=x-q[0],Z=z-q[1],d=X*X+Z*Z;if(d<best){best=d;y=q[2]+q[3]*X+q[4]*Z}}
  return best<1e8?y:EMPTY
}
// All records of a stretch: posed, and the heaps piled up. quarry.form: the vertices of
// all shapes. Heap stones come in the order in which they are laid, the big ones first.
export function assesta(e,quarry,id=0){
  const heap=[];let n=0;known.clear()
  for(let o=0;o<e.length;o+=20){
    const k=e[o+19];if(!(e[o+3]>6&&e[o+3]<POSED-4)||k<5||k>10)continue
    const kind=floor((e[o+3]-6)/4),nx=e[o+3]-8-4*kind,nz=e[o+7],s=hypot(e[o],e[o+1],e[o+2])
    // (heap stones and the chips round them tell where the ground lies; those on a ledge, dead level, do not)
    if(kind>=HEAP||k===10&&s<.1&&(nx||nz)){const ny=sqrt(max(.05,1-nx*nx-nz*nz)),p=pin(e[o+12],e[o+14]);if(!known.has(p))known.set(p,[]);known.get(p).push([e[o+12],e[o+14],e[o+11],-nx/ny,-nz/ny])}
    if(kind>=HEAP)heap.push(o);else{
      posa(e,o,k,quarry)
      // on a ledge no earth and no leaves pile up round a crumb (marked like those on other stones)
      const shelf=!nx&&!nz
      // which small ones a weaker preset leaves out first (sassi.js)
      if(e[o+7]<.3)e[o+16]+=4*floor(16*hash(e[o+12],e[o+14],14))
      if(shelf)e[o+16]=-e[o+16]
    }
  }
  tiles.clear();used=0
  for(const o of heap){
    const X=e[o+12],Y=e[o+11],Z=e[o+14];posa(e,o,e[o+19],quarry);cast(e,o,quarry.form)
    let lo=1e9,hi=-1e9;for(let k=0;k<W*L;k++)if(low[k]<1e8){lo=min(lo,low[k]);hi=max(hi,top[k])}
    // (a big block presses what is small aside and sits in the heap: on top of it, its undercut side in full view, it stood there like a flower pot)
    const high=max(.01,hi-lo),deep=(DEEP+.33*min(1,max(0,(e[o+7]-BIG)/.3)))*high,step=max(1,floor(.45*e[o+7]/CELL)),floor_=(i,j)=>{if(!i&&!j)return 0;const y=ground(X+i*CELL,Z+j*CELL);return y<-1e8?1e3:y-Y}
    let bi=0,bj=0,up=0
    for(let turn=0;turn<2;turn++){
      let best=1e9;const ci=bi,cj=bj
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const i=ci+a*step,j=cj+b*step,q=lift(i,j,1.4),g=floor_(i,j),y=max(g,q-deep),far=a||b?.03*high:0
        // (lower by a little is not worth the way)
        if(y+far<best){best=y+far;bi=i;bj=j;up=y-g}
      }
      if(up<.12*high||bi===ci&&bj===cj)break
    }
    const dx=bi*CELL,dz=bj*CELL,dy=floor_(bi,bj)+max(0,up)
    e[o+12]+=dx;e[o+13]+=dy;e[o+14]+=dz;e[o+11]+=dy
    for(let i=0;i<W;i++)for(let j=0;j<L;j++){const k=i*L+j;if(top[k]<-1e8)continue
      const u=I0+i+bi,v=J0+j+bj,t=tile(u,v,true),m=(u-floor(u/TILE)*TILE)*TILE+v-floor(v/TILE)*TILE;if(top[k]+dy>t[m])t[m]=top[k]+dy}
    // brightness: +4 for every sixteenth of the heap, minus: it lies on stones, no earth round it
    e[o+16]=(e[o+16]+4*floor(16*n++/heap.length))*(up>.12*high?-1:1)
  }
}
