// Solchi • the ways of the cars on lots and pull-offs, for the snow there (platz.js): from the place where a car stands its two tracks lead out
// to the road, and in every second bay that is empty now one has stood while it snowed. A shader cannot ask a hundred cars, so every square of
// 2.5 m knows the up to four whose way runs through it: two reads for a pixel that nobody has driven over. The table reaches 120 m round the
// player and goes round: the square 240 m on is the same one, that car is too far off to matter.
import * as T from 'three'

const N=96,L=2.5,MOST=255
const quadri=new Uint8Array(N*N*4).fill(255),dove=new Float32Array(MOST*4)
const nearest=t=>{t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t}
export const posti=nearest(new T.DataTexture(quadri,N,N,T.RGBAFormat)),fermi=nearest(new T.DataTexture(dove,MOST,1,T.RGBAFormat,T.FloatType))
posti.name='solchi: squares';fermi.name='solchi: cars'

const mod=(a,n)=>((a%n)+n)%n,caso=(x,z)=>mod(x*.731+z*.317,1)-.5
// Bays without a car, every second one with the tracks of the car that has left it. bays: {x,z,yaw} or {x,z,d,l} along the road (piazzali.js)
export function partiti(bays,spots,heading){
  const out=[]
  for(const q of bays||[]){
    if(caso(q.x,q.z)>0||spots.some(s=>Math.abs(s.x-q.x)+Math.abs(s.z-q.z)<3.6))continue
    const yaw=q.yaw??heading(q.d)+(q.l<0?Math.PI:0);out.push({x:q.x,z:q.z,yaw,via:1});if(q.yaw==null)out.push({x:q.x,z:q.z,yaw,via:1,avanti:1})
  }
  return out
}
// The way out: from the end nearer to the road; along the road it came from behind and turned in. dist(x,z): metres to the road's middle
function esce(s,dist){
  const a=Math.sin(s.yaw),b=-Math.cos(s.yaw),q=(u,v)=>dist(s.x+a*u-b*v,s.z+b*u+a*v),lungo=q(4,0)-q(-4,0),h=caso(s.x+3.1,s.z-1.7)
  const via=Math.abs(lungo)<4,f=via?(s.avanti?1:-1):lungo<0?1:-1,k=via?-Math.sign((q(0,2)-q(0,-2))*f)*(.03+.014*h):(h<0?-.012:.012)+.06*h
  return [a*f,b*f,k]
}
// spots: {x,z,yaw,via: it has left,avanti: this way leads ahead}; x,z: the player
export function segna(spots,x,z,dist){
  quadri.fill(255)
  const near=[];for(const s of spots){const d=Math.hypot(s.x-x,s.z-z);if(d<106)near.push([d,s])}
  near.sort((a,b)=>a[0]-b[0]);if(near.length>MOST)near.length=MOST
  near.forEach(([,s],i)=>{
    const [ax,az,k]=s.esce??=esce(s,dist),R=2+10*k+(s.via?2:0) // (the length of the way's vector tells its bend, and past 3 that the car has gone)
    dove.set([s.x,s.z,ax*R,az*R],4*i)
    const done=new Set()
    for(let a=-2.6;a<12.6;a+=.8){const t=Math.max(0,a-1.3),m=k*t*t
      for(let b=-1.3;b<1.4;b+=.65){
        const c=mod(Math.floor((s.z+az*a+ax*(b+m))/L),N)*N+mod(Math.floor((s.x+ax*a-az*(b+m))/L),N);if(done.has(c))continue
        done.add(c);for(let j=0;j<4;j++)if(quadri[4*c+j]===255){quadri[4*c+j]=i;break}
      }}
  })
  posti.needsUpdate=fermi.needsUpdate=true
  return near.length
}

export const solchiGLSL=/*glsl*/`
uniform sampler2D posti,fermi;
// Metres to the middle of the nearest track of a car that stands or stood here (9: none). torn: -.5 to .5, frays it. sotto: 1 under the car.
float solchi(vec2 p,float torn,out float sotto){
  float m=9.;sotto=0.;
  vec4 chi=texelFetch(posti,ivec2(mod(floor(p*.4),96.)),0)*255.;
  for(int i=0;i<4;i++){
    if(chi[i]>254.5)break;
    vec4 s=texelFetch(fermi,ivec2(int(chi[i]+.5),0),0);
    float R=max(length(s.zw),.5),via=step(3.,R);vec2 q=p-s.xy,u=s.zw/R;
    float a=dot(q,u),b=dot(q,vec2(-u.y,u.x)),t=max(0.,a-1.3);
    b-=(R-2.-2.*via)*.1*t*t;
    m=min(m,abs(abs(b)-.79)+.8*smoothstep(6.,10.5,t+2.6*torn)+9.*step(a,-1.7)+.07*via);
    sotto=max(sotto,(1.-.6*via)*(1.-smoothstep(.7,1.05,abs(b)+.35*torn))*(1.-smoothstep(1.8,2.35,abs(a)+.35*torn)));
  }
  return m;
}
`
