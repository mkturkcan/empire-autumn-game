// Oche (geese): in October the Canada geese go south over the Hudson Highlands
// and the Adirondacks. Now and then a V of them crosses high over the road, in
// dry weather only. Body and wings are a few rings made here, the flock is one
// draw, and the vertex shader beats the wings: a frame costs three uniforms.
import * as T from 'three'
import {common} from './light.js'
import {real} from './route.js'

const {sin,cos,abs,min,max,PI,hypot}=Math
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const chance=n=>{const s=sin(n*91.7+47.3)*43758.5453;return s-Math.floor(s)}
// One bird, 1.7 m from tip to tip, flying toward -z. ink.w: distance of a wing point from the body.
function goose(){
  const P=[],N=[],C=[],I=[]
  const put=(x,y,z,nx,ny,nz,c,w)=>{P.push(x,y,z);N.push(nx,ny,nz);C.push(...c,w);return P.length/3-1}
  const brown=[.165,.135,.1],pale=[.4,.36,.3],white=[.7,.68,.64],black=[.02,.019,.018]
  // z, radius, height, colour above, colour below
  const rings=[[.44,.012,.02,black,white],[.33,.052,.012,black,white],[.14,.108,0,brown,white],[-.06,.118,-.004,brown,pale],[-.22,.078,.006,brown,pale],[-.33,.036,.024,black,black],[-.56,.03,.036,black,black],[-.62,.043,.04,black,white],[-.68,.036,.037,black,black],[-.76,.007,.03,black,black]]
  const S=6
  for(const [z,r,y,up,low] of rings)for(let i=0;i<S;i++){
    const a=i/S*2*PI,s=sin(a),c=cos(a),k=smooth(-.5,.55,c)
    put(s*r,y+c*r,z,s,c,0,up.map((v,j)=>low[j]+(v-low[j])*k),0)
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<S;i++){const a=j*S+i,b=j*S+(i+1)%S,c=a+S,d=b+S;I.push(a,c,b,b,c,d)}
  // Wing: from the body out: distance, front edge, rear edge.
  const wing=[[.05,-.13,.17],[.27,-.17,.14],[.45,-.15,.1],[.62,-.07,.13],[.76,.03,.16],[.86,.15,.18]],dark=[.085,.07,.055],soot=[.03,.026,.022]
  for(const side of [-1,1]){
    const at=P.length/3
    for(const [x,f,b] of wing){const k=x/.86;put(side*x,.035,f,0,1,0,brown.map((v,j)=>v+(dark[j]-v)*k),x);put(side*x,.03,b,0,1,0,dark.map((v,j)=>v+(soot[j]-v)*k),x)}
    for(let i=0;i<wing.length-1;i++){const a=at+2*i;I.push(a,a+1,a+2,a+1,a+3,a+2)}
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('ink',new T.Float32BufferAttribute(C,4));g.setIndex(I)
  return g
}
// Places in the V: the arms are never of one length, and nobody flies by the ruler.
function places(left,right){
  const list=[0,0,0,0]
  for(const [n,s] of [[left,-1],[right,1]])for(let i=1;i<=n;i++){
    const r=chance(i*7.1+s),q=chance(i*3.7-s)
    list.push(s*(i*1.75+(r-.5)*.9),(q-.5)*.9-i*.05,i*2.15+(chance(i+s*13.3)-.5)*1.1,r*6.28+i*.55)
  }
  return new Float32Array(list)
}
const vertexShader=/*glsl*/`
  uniform vec4 flock;     // where the leader is, and its azimuth
  uniform vec2 beat;      // seconds, size (0 to 1: they come out of the distance)
  attribute vec4 ink,slot; // slot: beside, above, behind the leader; own rhythm
  varying vec3 P,N,tone;
  void main(){
    vec3 p=position,n=normal;
    float ph=beat.x*(24.6+.5*sin(slot.w))+slot.w,s=sin(ph),lag=sin(ph-1.05);
    if(ink.w>0.){
      float side=p.x<0.?-1.:1.,a=.13+.55*s,b=.02+.78*lag,r=ink.w-.05,q=min(r,.38),o=max(0.,r-.38);
      p.x=side*(.05+cos(a)*q+cos(b)*o);p.y+=sin(a)*q+sin(b)*o;
      float t=r<.38?a:b;n=vec3(-side*sin(t),cos(t),0.);
    }
    p.y-=.035*s;p*=beat.y;
    vec3 w=slot.xyz+vec3(.5,.35,.6)*sin(vec3(.31,.43,.23)*beat.x+slot.w*vec3(1.,1.7,2.3)+slot.z*.12);
    p+=w;
    float c=cos(flock.w),i=sin(flock.w);
    // azimuth a: forward is (sin a, 0, -cos a)
    P=flock.xyz+vec3(c*p.x-i*p.z,p.y,i*p.x+c*p.z);
    N=vec3(c*n.x-i*n.z,n.y,i*n.x+c*n.z);
    tone=ink.rgb;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const fragmentShader=common+/*glsl*/`
  varying vec3 P,N,tone;
  void main(){
    vec3 n=safeNorm(N);if(!gl_FrontFacing)n=-n;
    float d=dot(sun,n);
    // (thin feathers let some light through; the land below gives a little back)
    vec3 c=tone*(bounce*(.62+.38*n.y)+keyLight*(.03+.62*max(0.,d)+.16*max(0.,-d))+keyLight*vec3(.07,.06,.035)*max(0.,-n.y));
    gl_FragColor=vec4(aerial(c,P),1.);
  }
`
const EVERY=190,LASTS=84,SPEED=16.5
// ?geese=1 holds a flock in the picture, for stills.
const held=typeof location!=='undefined'&&new URLSearchParams(location.search).has('geese')
export function loadOche(u){
  const g=goose(),slots=places(8,13)
  g.setAttribute('slot',new T.InstancedBufferAttribute(slots,4));g.instanceCount=slots.length/4
  const flock={value:new T.Vector4()},beat={value:new T.Vector2(0,1)}
  const root=new T.Mesh(g,new T.ShaderMaterial({uniforms:{...u,flock,beat},vertexShader,fragmentShader,side:T.DoubleSide}))
  root.name='Oche / geese going south';root.frustumCulled=false;root.visible=false;root.layers.set(6);root.renderOrder=22
  let pass=-1,x0=0,y0=0,z0=0,way=0,last=0,ex=0,ez=0
  const south=PI-(real?.rot??0)
  return {root,update(d,time){
    const e=u.eyePos.value,k=Math.floor((time+EVERY-34)/EVERY),t=time+EVERY-34-k*EVERY
    const dry=u.rainCloud.value<.3&&u.snowCover.value<.5
    if(k!==pass){
      pass=k
      // They cross ahead of where the car will be, 130 to 190 m over it.
      const dt=time-last,vx=dt>0&&dt<1?(e.x-ex)/dt:0,vz=dt>0&&dt<1?(e.z-ez)/dt:0,v=hypot(vx,vz)
      const f=u.nubiHead?.value,hx=v>2?vx/v:f?.z??0,hz=v>2?vz/v:f?.w??-1,far=held?330:380+260*chance(k)+min(30,v)*LASTS*.42
      way=south+(chance(k+.4)-.5)*.7
      x0=e.x+hx*far;z0=e.z+hz*far;y0=e.y+(held?95:130+60*chance(k+.7))
    }
    ex=e.x;ez=e.z;last=time
    const s=held?0:(t-LASTS/2)*SPEED
    root.visible=dry&&(held||t<LASTS)
    if(!root.visible)return
    flock.value.set(x0+sin(way)*s,y0+4*sin(t*.05),z0-cos(way)*s,way+.03*sin(t*.11))
    beat.value.set(time%600,held?1:smooth(0,4,t)*(1-smooth(LASTS-4,LASTS,t)))
  }}
}
