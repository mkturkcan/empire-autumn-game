// The real skyline: world grids of the 3DEP coarse (10 m) surface around a
// route, drawn by src/real-far.js in place of the painted panorama.
// inner: 50 m cells out to 3 km from the route; outer: 200 m cells out to
// 10 km. Inside 600-1000 m of the road (where the near terrain and the
// ridge ribbon already draw) the grid sinks 25 m below the survey so it
// never shows through them. Heights: Int16 decimetres above the datum;
// -32768 where the cache has no data.
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
export function bakeFar({D,X,Z,Y,toUTM,datum,pre=0,post=0,ground=(x,y,h)=>h,basin=false}){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(let i=pre;i<X.length-post;i+=10){x0=Math.min(x0,X[i]);x1=Math.max(x1,X[i]);z0=Math.min(z0,Z[i]);z1=Math.max(z1,Z[i])}
  // road distance on a coarse lookup
  const cell=100,hash=new Map()
  for(let i=pre;i<X.length-post;i+=8){const k=Math.floor(X[i]/cell)*1e6+Math.floor(Z[i]/cell);if(!hash.has(k))hash.set(k,[]);hash.get(k).push(X[i],Z[i],Y[i])}
  // nearest road point: distance and road altitude
  const roadNear=(x,z)=>{let b=Infinity,y=0;const ci=Math.floor(x/cell),cj=Math.floor(z/cell)
    for(let r=0;r<=11;r++){for(let i=ci-r;i<=ci+r;i++)for(let j=cj-r;j<=cj+r;j++){if(Math.max(Math.abs(i-ci),Math.abs(j-cj))!==r)continue;const l=hash.get(i*1e6+j);if(l)for(let k=0;k<l.length;k+=3){const q=Math.hypot(l[k]-x,l[k+1]-z);if(q<b){b=q;y=l[k+2]}}}
      if(b<r*cell)break}
    return [b,y]}
  const grid=(step,pad)=>{
    const gx0=Math.floor((x0-pad)/step)*step,gz0=Math.floor((z0-pad)/step)*step
    const w=Math.ceil((x1+pad-gx0)/step)+1,h=Math.ceil((z1+pad-gz0)/step)+1,data=new Int16Array(w*h)
    let none=0
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=gx0+i*step,z=gz0+j*step,[e,n]=toUTM(x,z),s=D.sample(e,n,true)
      if(s==null){data[j*w+i]=-32768;none++;continue}
      // sunk land never drops to the water plane (the shader drops < 0.3 m)
      // within ~500 m of the road the near terrain and ridge ribbon draw the
      // ground (and are sunk below other legs at hairpins): keep the grid
      // 30 m under the nearest road there so it never shows through them
      const [rd,ry]=roadNear(x,z),near=1-smooth(480,900,rd),g=ground(e,n,s)
      // beyond 200-300 m capped at 15 m: on a mountainside above another
      // leg the full sink dropped whole cells by 100+ m and stood up cliff
      // walls where the near terrain does not reach. Nearer, the coarse
      // cells span cliff shelves (Storm King) and must stay fully under.
      const full=Math.min(g,ry-30)-g,cap=smooth(200,300,rd),h=g-datum,low=(full*(1-cap)+Math.max(-15,full)*cap)*near,y=!basin?h+low:h<.3?h:Math.max(.35,h+low)
      data[j*w+i]=Math.max(-32767,Math.min(32767,Math.round(y*10)))
    }
    return {x0:gx0,z0:gz0,step,w,h,data,none}
  }
  return {inner:grid(50,3000),outer:grid(200,10000)}
}
