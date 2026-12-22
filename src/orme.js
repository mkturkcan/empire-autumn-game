// Orme • where something heavy has gone over the grass. A small map travels with the car:
// 64 m of ground at 12.5 cm, wrapped round like a belt, so that nothing is ever copied or
// cleared: every texel knows which 64 m square of the world it was written for, and when.
// A wheel draws its strip into it; the blades (prato.js) lie down along the strip, a third of
// them comes up again at once, the rest within a minute or two. Costs four points a frame while
// a wheel is on the grass, and nothing at all otherwise.
import * as T from 'three'
import {roadPoint,heading,PAVE} from './route.js'

const {sin,cos,abs,min,max,floor,hypot}=Math
const N=512,SIDE=64,MOST=48,LIFE=240 // texels, metres, strips a frame, seconds until all stands again
// For the vertex shader of whatever grows. ormeC: middle of the belt, the clock, 1 while there is any track.
// Returns which way it lies and how flat (0..1).
export const ormeGLSL=/*glsl*/`
uniform sampler2D ormeM;
uniform vec4 ormeC;
vec3 orma(vec2 p){
  if(ormeC.w<.5||max(abs(p.x-ormeC.x),abs(p.y-ormeC.y))>${(SIDE/2-1).toFixed(1)})return vec3(0.);
  ivec2 t=ivec2(floor(p*${(N/SIDE).toFixed(1)}));
  vec4 o=texelFetch(ormeM,t&${N-1},0);
  ivec2 c=t>>${Math.log2(N)};float age=ormeC.z-o.a;
  if(o.r<=0.||age<-2.||abs(o.b-float((c.x*3+c.y*7)&63))>.5)return vec3(0.);
  age=max(age,0.);
  return vec3(cos(o.g),sin(o.g),o.r*(.32*exp(-age*.7)+.68*exp(-age*.022)));
}
`
export class Orme{
  constructor(){
    this.map=new T.WebGLRenderTarget(N,N,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,generateMipmaps:false})
    this.map.texture.name='Orme • pressed grass'
    this.uniforms={ormeM:{value:this.map.texture},ormeC:{value:new T.Vector4(0,0,0,0)}}
    const g=new T.BufferGeometry();this.pos=new Float32Array(MOST*4*6*4);this.how=new Float32Array(MOST*4*6*4)
    this.a=new T.BufferAttribute(this.pos,4).setUsage(T.DynamicDrawUsage);this.b=new T.BufferAttribute(this.how,4).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',this.a);g.setAttribute('how',this.b);g.setDrawRange(0,0)
    // position: place on the belt (0..1), across the strip; how: force, direction, time, number of the square
    const m=new T.ShaderMaterial({depthTest:false,depthWrite:false,blending:T.NoBlending,side:T.DoubleSide,
      vertexShader:'attribute vec4 how;varying vec4 h;varying vec2 e;void main(){h=how;e=vec2(position.z,how.w);gl_Position=vec4(position.xy*2.-1.,0.,1.);}',
      fragmentShader:'varying vec4 h;varying vec2 e;void main(){float f=h.x*(1.-smoothstep(.72,1.,abs(e.x)));if(f<.04)discard;gl_FragColor=vec4(f,h.y,floor(e.y+.5),h.z);}'})
    this.mesh=new T.Mesh(g,m);this.mesh.frustumCulled=false
    this.scene=new T.Scene();this.scene.add(this.mesh);this.eye=new T.Camera()
    this.n=0;this.last=-1e9;this.feet=new Map();this.p=new T.Vector3()
  }
  // Press the ground from a to b (world, metres): half its width, 0..1 how hard. Anyone may call this, every frame.
  press(ax,az,bx,bz,half=.14,force=1){
    const dx=bx-ax,dz=bz-az,l=hypot(dx,dz);if(l<.02||l>12||!(force>.03)||this.n>=MOST*4)return
    const ux=dx/l,uz=dz/l,g=.06,way=Math.atan2(uz,ux),q=[]
    for(const [t,s] of [[-g,-1],[l+g,-1],[l+g,1],[-g,1]])q.push([ax+ux*t-uz*s*half,az+uz*t+ux*s*half,s])
    const x0=min(...q.map(v=>v[0])),x1=max(...q.map(v=>v[0])),z0=min(...q.map(v=>v[1])),z1=max(...q.map(v=>v[1]))
    // Over the seam of the belt the strip is drawn once on either side.
    for(let i=floor(x0/SIDE);i<=floor(x1/SIDE);i++)for(let j=floor(z0/SIDE);j<=floor(z1/SIDE);j++){
      if(this.n>=MOST*4)return
      const id=(i*3+j*7)&63
      let o=this.n*24
      for(const k of [0,1,2,0,2,3]){
        const [x,z,s]=q[k]
        this.pos[o]=x/SIDE-i;this.pos[o+1]=z/SIDE-j;this.pos[o+2]=s;this.pos[o+3]=1
        this.how[o]=force;this.how[o+1]=way;this.how[o+2]=this.now;this.how[o+3]=id;o+=4
      }
      this.n++
    }
  }
  // The wheels of one car: only what rolls beside the pavement leaves a track.
  roll(key,s,data,side,speed){
    let f=this.feet.get(key);if(!f)this.feet.set(key,f=Array.from({length:4},()=>({x:0,z:0,on:false})))
    for(let i=0;i<4;i++){
      const w=f[i],x=((data.offset??.8)+.034)*(i&1?1:-1),z=i<2?data.rear??1.3:data.front??-1.3,a=cos(s.yaw||0),b=sin(s.yaw||0)
      const l=s.l+side*(x*a-z*b)
      if(abs(l)<PAVE-.1){w.on=false;continue}
      const p=roadPoint(s.d-side*(z*a+x*b),l,0,this.p)
      if(w.on){const far=hypot(p.x-w.x,p.z-w.z);if(far<.22)continue;if(far<9)this.press(w.x,w.z,p.x,p.z,.15,min(1,.8+speed*.01))}
      w.x=p.x;w.z=p.z;w.on=true
    }
  }
  update(r,u,game,s){
    this.now=u.clock.value
    if(s&&game.car?.data){
      if(abs(s.l)>PAVE-1.2)this.roll(game.car,s,game.car.data,1,abs(s.vel||0))
      for(const [a,mesh] of game.trafficPool||[])if(abs(a.l)>PAVE-1.2&&abs(a.d-s.d)<SIDE/2&&mesh.data)this.roll(mesh,a,mesh.data,a.sign||1,abs(a.speed||0))
    }
    const e=game.camera.position,C=this.uniforms.ormeC.value
    C.set(e.x,e.z,this.now,this.n||this.now-this.last<LIFE&&this.now>=this.last?1:0)
    if(!this.n&&this.wiped)return
    if(this.n)this.last=this.now // (the first time only wiped, so that the program is there when it is needed)
    const back=r.getRenderTarget(),auto=r.autoClear;r.autoClear=false
    if(!this.wiped){this.wiped=true;const c=r.getClearColor(new T.Color()),q=r.getClearAlpha();r.setRenderTarget(this.map);r.setClearColor(0,0);r.clear();r.setClearColor(c,q)}
    for(const t of [this.a,this.b]){t.clearUpdateRanges();t.addUpdateRange(0,this.n*24);t.needsUpdate=true}
    this.mesh.geometry.setDrawRange(0,this.n*6)
    r.setRenderTarget(this.map);r.render(this.scene,this.eye);r.setRenderTarget(back);r.autoClear=auto
    this.n=0
  }
}
