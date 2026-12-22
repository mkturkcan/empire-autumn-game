// Shared by the painters of the leaf atlas (foglie.mjs, foglie-aghi.mjs): numbers,
// vectors, noise, and the wood every branch is made of.
const {sin,cos,abs,min,max,sqrt,atan2,PI,pow,floor,ceil,hypot,exp,round}=Math
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
export const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const hash=(x,y)=>{const s=sin(x*127.1+y*311.7)*43758.5453;return s-floor(s)}
export function vnoise(x,y){const ix=floor(x),iy=floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy)
  const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1)
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
export const fbm=(x,y)=>.5*vnoise(x,y)+.3*vnoise(x*2.1+5,y*2.1+3)+.2*vnoise(x*4.3+1,y*4.3+9)

// ---------------------------------------------------------------- vectors
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const norm=a=>{const l=hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]}
export const rot=(v,k,a)=>{const c=cos(a),s=sin(a),x=cross(k,v),d=dot(k,v)*(1-c);return [v[0]*c+x[0]*s+k[0]*d,v[1]*c+x[1]*s+k[1]*d,v[2]*c+x[2]*s+k[2]*d]}
export const jit=(R,k)=>[(R()-.5)*2*k,(R()-.5)*2*k,(R()-.5)*2*k]

export function stem(out,p,d,len,r0,r1,bend,R,segs=5,tone=.3){
  const pts=[p];let dir=norm(d)
  for(let i=1;i<=segs;i++){
    dir=norm(add(add(dir,bend,1/segs),jit(R,.07)))
    const q=add(pts[i-1],dir,len/segs)
    out.push({k:1,a:pts[i-1],b:q,ra:r0+(r1-r0)*(i-1)/segs,rb:r0+(r1-r0)*i/segs,tone})
    pts.push(q)
  }
  return pts
}
export const along=(pts,t)=>{const f=clamp(t)*(pts.length-1),i=min(pts.length-2,floor(f)),u=f-i;return [add(pts[i],add(pts[i+1],pts[i],-1),u),norm(add(pts[i+1],pts[i],-1))]}
