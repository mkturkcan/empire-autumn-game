// Crepe • every crack of the pavement in one picture of 1024 x 1024, drawn by a worker while the page loads (no file, 0.2 s).
//   r  distance to long calm cracks that wander over a lot or a side street and fork once in a while: tile 4.096 x 8.192 m
//   g  distance to the net of fatigue cracks, blocks a hand wide: tile 2.6 m
//   b  the way of one single crack, a new one every 16 rows: 8.6 m long, +-25 cm, back on its line at both ends, so that
//      another one can take it up there: the cracks of the road itself are drawn from these (manto.js)
//   a  how wide it is there, 0 to 1
// A distance is 0 at 1 cm inside the edge of a crack and 1 at 7 cm outside: whatever is drawn from it (the crack, the
// band of tar over it, its crumbled rim) has a sharp edge at any size, and a mask that is added to it makes a crack taper
// off and end like a real one, where a mask that is multiplied cuts it.
export const SIDE=1024,TILE=[4.096,8.192],NET=2.6,LONG=8.6,ROWS=64
const near=.01,far=.07

function dice(seed){let a=seed>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}

export function crepe(){
  const S=SIDE,out=new Uint8Array(S*S*4),R=dice(9037),bell=()=>(R()+R()+R()-1.5)*1.15
  // ---- r: long cracks
  const D=new Float32Array(S*S).fill(far),sx=TILE[0]/S,sy=TILE[1]/S,rx=Math.ceil((far+.012)/sx),ry=Math.ceil((far+.012)/sy)
  // One straight piece with its half width; everything round it within 7 cm learns how far away it is.
  const piece=(ax,ay,bx,by,w)=>{
    const ux=bx-ax,uy=by-ay,ll=1/Math.max(1e-9,ux*ux+uy*uy),ci=Math.round((ax+bx)/2/sx),cj=Math.round((ay+by)/2/sy)
    for(let j=cj-ry;j<=cj+ry;j++)for(let i=ci-rx;i<=ci+rx;i++){
      const px=(i+.5)*sx-ax,py=(j+.5)*sy-ay,t=Math.min(1,Math.max(0,(px*ux+py*uy)*ll)),qx=px-t*ux,qy=py-t*uy,d=Math.sqrt(qx*qx+qy*qy)-w
      const k=((j%S+S)%S)*S+(i%S+S)%S
      if(d<D[k])D[k]=d
    }
  }
  // A crack runs straight for a few centimetres from stone to stone and then turns. way: heading wanted, home: x to be at when it has gone `long`.
  const run=(x,y,way,long,w0,w1,depth,home)=>{
    let s=0,lean=0,next=0,twig=.7+2.2*R(),slow=R()*9
    while(s<long){
      if(s>=next){lean=bell()*(depth?.5:.36);next=s+.02+.1*R()*R()}
      const back=home==null?0:Math.max(-.9,Math.min(.9,(home-x)/Math.max(.25,long-s)*1.1)),a=way+lean+.24*Math.sin(s*1.4+slow)*(home==null?1:Math.min(1,(long-s)*.8))+(home==null?0:Math.atan(back)*Math.min(1,.15+s/long))
      const l=.012,nx=x+Math.sin(a)*l,ny=y+Math.cos(a)*l,t=s/long
      const w=w0+(w1-w0)*t+.0016*Math.sin(s*13+slow)+.0012*Math.sin(s*37+slow*3)
      piece(x,y,nx,ny,w)
      x=nx;y=ny;s+=l
      if(s>twig&&depth<1&&long-s>.4){
        const side=R()<.5?-1:1
        run(x,y,a+side*(.4+.7*R()),.5+1.6*R(),w*.8,-.007,depth+1,null)
        twig=s+1.3+2.6*R()
      }
    }
    return [x,y]
  }
  for(const x0 of [.75,2.05,3.3]){ // three of them, each back where it began at the end of the tile
    let x=x0,y=0
    ;[x,y]=run(x,y,0,8.7,.0012,.0012,0,x0)
    // what is missing to the seam
    for(let k=0,lean=0;k<900&&y<TILE[1];k++){if(k%5<1)lean=bell()*.4;const nx=x+.012*lean+(x0-x)*Math.min(1,.02/Math.max(.02,TILE[1]-y)),ny=y+.012;piece(x,y,nx,ny,.0012);x=nx;y=ny}
  }
  for(let k=0;k<3;k++)run(R()*TILE[0],R()*TILE[1],Math.PI/2+bell()*.4,.5+1.1*R(),.0005,-.006,1,null)
  // ---- g: the net
  const n=19,cx=new Float32Array(n*n),cy=new Float32Array(n*n),id=new Float32Array(n*n),TAU=Math.PI*2
  for(let k=0;k<n*n;k++){cx[k]=(k%n+.5+.78*(R()-.5))/n;cy[k]=((k/n|0)+.5+.78*(R()-.5))/n;id[k]=R()}
  const waves=Array.from({length:9},(_,k)=>[Math.round(bell()*(6+5*k)),Math.round(bell()*(6+5*k)),R()*TAU,R()*TAU,.0034/(1+.45*k)]),M=512
  const net=new Float32Array(M*M)
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){
    let u=(i+.5)/M,v=(j+.5)/M,du=0,dv=0
    for(const [a,b,p,q,h] of waves){const f=TAU*(a*u+b*v);du+=h*Math.sin(f+p);dv+=h*Math.cos(f+q)}
    u+=du;v+=dv
    const gi=Math.floor(u*n),gj=Math.floor(v*n);let f1=9,k1=0,ax=0,ay=0
    for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
      const a=gi+x,b=gj+y,k=((b%n+n)%n)*n+(a%n+n)%n,ex=cx[k]+Math.floor(a/n)-u,ey=cy[k]+Math.floor(b/n)-v,d=ex*ex+ey*ey
      if(d<f1){f1=d;k1=k;ax=ex;ay=ey}
    }
    let e=9
    for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
      const a=gi+x,b=gj+y,k=((b%n+n)%n)*n+(a%n+n)%n;if(k===k1)continue
      const ex=cx[k]+Math.floor(a/n)-u,ey=cy[k]+Math.floor(b/n)-v,wx=ex-ax,wy=ey-ay,l=Math.sqrt(wx*wx+wy*wy)
      if(l<1e-6)continue
      // half way between the two middles; not every pair of blocks has come apart as far as the others
      const g=(ax+ex)*.5*wx/l+(ay+ey)*.5*wy/l,pair=(id[k]*91.7+id[k1]*91.7)%1
      e=Math.min(e,g*NET+.011*pair*pair-.0015)
    }
    net[j*M+i]=e
  }
  // ---- b, a: across the road
  const way=new Float32Array(ROWS*S),wide=new Float32Array(ROWS*S)
  for(let r=0;r<ROWS;r++){
    let y=0,slope=0,next=0;const p=R()*9,q=R()*9,w1=R()*9,step=LONG/S,rise=.05+.13*R()
    for(let i=0;i<S;i++){
      const x=i*step,home=Math.min(1,Math.min(x,LONG-x)/1.1),aim=home*(rise*Math.sin(x*.9+p)+.4*rise*Math.sin(x*2.3+q))
      if(x>=next){slope=Math.max(-.85,Math.min(.85,bell()*.46*(.25+.75*home)+(aim-y)*(home<1?9:4.5)));next=x+.02+.1*R()*R()}
      y+=slope*step
      if(x>LONG-.12)y*=(LONG-x)/(LONG-x+step)
      way[r*S+i]=Math.max(-.249,Math.min(.249,y))
      wide[r*S+i]=(.5+.28*Math.sin(x*3.1+w1)+.22*Math.sin(x*11.3+w1*2.7))/Math.sqrt(1+.55*slope*slope)
    }
  }
  const byte=v=>v<0?0:v>1?255:Math.round(v*255)
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
    const k=j*S+i,r=(j*ROWS/S|0)*S+i
    // (the net is worked out at half the size: a distance may be stretched)
    const fi=(i+.5)/2-.5,fj=(j+.5)/2-.5,i0=Math.floor(fi),j0=Math.floor(fj),tx=fi-i0,ty=fj-j0,at=(a,b)=>net[((b+M)%M)*M+(a+M)%M]
    const g=(at(i0,j0)*(1-tx)+at(i0+1,j0)*tx)*(1-ty)+(at(i0,j0+1)*(1-tx)+at(i0+1,j0+1)*tx)*ty
    out[k*4]=byte((D[k]+near)/(near+far))
    out[k*4+1]=byte((g+near)/(near+far))
    out[k*4+2]=byte(way[r]*2+.5)
    out[k*4+3]=byte(wide[r])
  }
  return out
}
// (in a worker)
if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope)globalThis.onmessage=()=>{const a=crepe();globalThis.postMessage(a,[a.buffer])}
