// node tests/orizzonte-check.mjs <route> : is anything called hidden that can be seen? (orizzonte.js) Rays against the exact ground, from places on the road.
globalThis.__route=process.argv[2];globalThis.document=undefined;globalThis.location={search:''};globalThis.atob??=s=>Buffer.from(s,'base64').toString('latin1')
const {real,roadPoint}=await import('../src/route.js'),{farLand}=await import('../src/real-far.js'),{Orizzonte}=await import('../src/orizzonte.js')
const {x0,z0,step,w,h,y}=farLand,land=new Orizzonte(farLand),LOW=3
const at=(x,z)=>{const u=Math.min(w-1.001,Math.max(0,(x-x0)/step)),v=Math.min(h-1.001,Math.max(0,(z-z0)/step)),i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j,k=j*w+i;return s+t<1?y[k]+(y[k+1]-y[k])*s+(y[k+w]-y[k])*t:y[k+w+1]+(y[k+w]-y[k+w+1])*(1-s)+(y[k+1]-y[k+w+1])*(1-t)}
const drop=r=>7.85e-8*r*r
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647
let asked=0,hid=0,wrong=0,worst='',ms=0,looks=0
for(let d=150;d<real.length;d+=real.length/14){
  const p=roadPoint(d,0,0),X=p.x,Y=p.y+1.9,Z=p.z,t=performance.now();land.look(X,Y,Z);ms+=performance.now()-t;looks++
  for(let n=0;n<900;n++){
    const x=x0+rnd()*(w-1)*step,z=z0+rnd()*(h-1)*step,r=20+rnd()*140,D=Math.hypot(x-X,z-Z);if(D<400)continue
    // a wood of 25 m on the ground there
    let top=-1e9;for(let i=0;i<24;i++){const a=rnd()*6.283,q=r*Math.sqrt(rnd());top=Math.max(top,at(x+q*Math.cos(a),z+q*Math.sin(a)))}top+=25
    asked++;if(!land.hidden(x,z,r,top))continue
    hid++
    // Any eye within 18 m, any point of it: does one ray get through? (the drawn ground up to LOW metres lower)
    for(let i=0;i<14;i++){
      const e=rnd()*6.283,f=18*Math.sqrt(rnd()),ex=X+f*Math.cos(e),ez=Z+f*Math.sin(e),ey=Y+rnd()*2.9,a=rnd()*6.283,q=r*Math.sqrt(rnd()),px=x+q*Math.cos(a),pz=z+q*Math.sin(a),L=Math.hypot(px-ex,pz-ez),py=top-drop(L)
      let free=true;for(let s=NEAR();s<L-1&&free;s+=8){const u=s/L,gx=ex+(px-ex)*u,gz=ez+(pz-ez)*u;if(at(gx,gz)-LOW-drop(s)>ey+(py-ey)*u)free=false}
      if(free){wrong++;worst=`d${d.toFixed(0)} at ${D.toFixed(0)} m, r ${r.toFixed(0)}`;break}
    }
  }
}
function NEAR(){return 30}
// In a tunnel the land overhead would hide what one sees through its mouth: the eye has to stay above what counts as hiding, all along the road.
let under=0;{const {a,W,s}=land.maps[0];for(let d=0;d<real.length;d+=10){const p=roadPoint(d,0,0);if(a[Math.floor((p.z-z0)/s)*W+Math.floor((p.x-x0)/s)]>p.y+1.2)under++}}
console.log(JSON.stringify({route:process.argv[2],asked,hidden:+(hid/asked).toFixed(3),wrong,worst,under,ms:+(ms/looks).toFixed(2)}))
