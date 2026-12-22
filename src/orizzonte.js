// Orizzonte • what the land hides. In a clove most of the mountains, faces and woods that lie within the picture lie behind the next slope, and all of
// it went through the vertex program. Here the processor looks around once every twenty metres: how high does the land stand in each direction, up to
// each distance? Whoever has a thing far off asks whether any of it can come out above that.
//   const land=new Orizzonte(farLand)         heights on a grid {x0,z0,step,w,h,y} (real-far.js)
//   if(land.holds(camera))...                 before a draw: may its answers be used for this camera? land.count tells when to ask again
//   land.hidden(x,z,r,top)                    true if nothing within r metres of (x,z), up to the height top, can be seen
// It errs on one side only: the land counts as low as it is anywhere near, the thing as high and as wide as it can be, for every eye within REST
// metres of the place it looked from. Trees and houses hide nothing here. tests/orizzonte.test.js casts rays against it.
// Far land and rock faces of the light game: half of their pieces stay out, .65 of 32 ms on a small AMD chip inside a processor (ny23a, 2700 m), and stills
// with and without it are equal. The wood beside the road gains nothing (0 to 2 % hidden), the far crowns have a test of their own (lontano.js).
const {abs,min,max,floor,ceil,hypot,atan2,asin,PI}=Math
const RAYS=256,NEAR=70,GROW=.05,FAR=11000,REST=20,EYE=4
const drop=r=>7.85e-8*r*r // the earth's curve (every vertex program of the land has it)

export class Orizzonte{
  // low: metres by which the drawn ground may lie below these heights
  constructor(land,low=3){
    const {x0,z0,step,w,h,y}=land
    // The lowest land within a cell and its neighbours (whoever moves by REST metres sees the land moved by as much), then of 2 x 2 of those, and so on.
    let a=new Float32Array((w-1)*(h-1)),W=w-1,H=h-1,s=step
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){let v=1e9;for(let q=max(0,j-1);q<=min(h-1,j+2);q++)for(let p=max(0,i-1);p<=min(w-1,i+2);p++)v=min(v,y[q*w+p]);a[j*W+i]=v-low}
    this.maps=[{a,W,H,s}]
    while(s<FAR*.08){
      const V=ceil(W/2),K=ceil(H/2),b=new Float32Array(V*K).fill(1e9)
      for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=(j>>1)*V+(i>>1);b[k]=min(b[k],a[j*W+i])}
      a=b;W=V;H=K;s*=2;this.maps.push({a,W,H,s})
    }
    this.x0=x0;this.z0=z0
    // Rings, each a twentieth farther out than the last, and the map whose cells are as wide as a ring is deep and a ray is wide.
    this.ring=[];for(let r=NEAR;r<FAR;){const to=r+max(step,r*GROW),wide=max(to-r,to*2*PI/RAYS);this.ring.push({r,to,map:min(this.maps.length-1,max(0,ceil(Math.log2(wide/step))))});r=to}
    this.K=this.ring.length;this.T=new Float32Array(RAYS*this.K);this.eye={x:1e9,y:0,z:0};this.count=0
  }
  // Does what it saw hold for this camera? The one that drives (camera, set by the renderer) makes it look anew; mirrors close to it share its view.
  holds(c){
    if(!c.isPerspectiveCamera)return false
    const m=c.matrixWorld.elements,x=m[12],y=m[13],z=m[14],e=this.eye;if(c===this.camera)this.look(x,y,z)
    return hypot(x-e.x,z-e.z)<REST&&abs(y-e.y)<EYE
  }
  look(x,y,z){
    const e=this.eye;if(hypot(x-e.x,z-e.z)<REST*.9&&abs(y-e.y)<EYE*.75)return false
    e.x=x;e.y=y;e.z=z;this.count++
    const {ring,maps,T,K}=this,up=y+EYE
    for(let n=0;n<RAYS;n++){
      const t=n*2*PI/RAYS,dx=Math.cos(t),dz=Math.sin(t);let best=-9
      for(let k=0,o=n*K;k<K;k++,o++){
        const {r,to,map}=ring[k],{a,W,H,s}=maps[map],m=.5*(r+to),u=(x+dx*m-this.x0)/s-.5,v=(z+dz*m-this.z0)/s-.5,i=floor(u),j=floor(v)
        if(i>=0&&j>=0&&i<W-1&&j<H-1){
          const q=j*W+i,low=min(a[q],a[q+1],a[q+W],a[q+W+1])-drop(to)-up
          best=max(best,low>0?low/to:low/r)
        }
        T[o]=best
      }
    }
    return true
  }
  hidden(x,z,r,top){
    const {eye,ring,K,T}=this,dx=x-eye.x,dz=z-eye.z,d=hypot(dx,dz);r+=REST
    const front=d-r;if(front<=ring[0].to)return false
    // the last ring that ends before the thing begins
    let k=K-1;while(k>=0&&ring[k].to>front)k--
    if(k<0)return false
    const high=top-drop(max(front,0))-eye.y+EYE,tan=(high>0?high/front:high/(d+r))+.0015
    const mid=atan2(dz,dx)*RAYS/(2*PI),half=asin(min(1,r/d))*RAYS/(2*PI)+.5
    for(let n=floor(mid-half);n<=ceil(mid+half);n++)if(T[((n%RAYS)+RAYS)%RAYS*K+k]<tan)return false
    return true
  }
}
