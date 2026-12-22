import * as T from 'three'

// Fulmine (bolt): the channel of a flash that comes down to the land, with its
// branches. temporale.js says when, where and how bright; the glow in the cloud
// round its upper end belongs to the sky (nubi.js). Drawn at its true distance,
// so ridges and woods stand before it.
//
// STYLED after photographs: a channel bends about 16 degrees from piece to piece at
// every scale, branches leave it downward and are much fainter, and they are
// gone long before the channel is.
const {sin,cos,min,max,exp,PI}=Math
const MOST=1100 // pieces of all branches together

const vertex=/*glsl*/`
attribute vec3 far;    // the other end of the piece
attribute vec4 trait;  // side -1/1; strength, below 0 at the second end; share of the height; 1 for the glow round the channel
uniform vec2 power;    // channel, branches
uniform float rows;    // of the picture
varying float across,s,k,high,soft;
void main(){
  vec3 a=mat3(viewMatrix)*(position-cameraPosition),b=mat3(viewMatrix)*(far-cameraPosition);
  float way=trait.y<0.?-1.:1.,force=abs(trait.y),pixel=2.*length(a)/(projectionMatrix[1][1]*rows);
  soft=trait.w;high=trait.z;k=force>.99?power.x:force*power.y;
  // A channel is thinner than a pixel at this distance: drawn wider it keeps its light.
  s=max(1.1,.62*pixel);
  float wide=soft>.5?80.:max(4.,3.2*s);across=trait.x*wide;
  vec3 along=normalize(b-a)*way,side=normalize(cross(along,a));
  gl_Position=k<.002?vec4(2.,2.,2.,1.):projectionMatrix*vec4(a-along*way*(soft>.5?0.:.6*s)+side*across,1.);
}`
const fragment=/*glsl*/`
precision highp float;
uniform float haze;
varying float across,s,k,high,soft;
void main(){
  float r=abs(across),far=1.-r/80.;
  vec3 c=soft>.5?vec3(.6,.71,1.2)*(.55*exp(-r/7.)+.16*exp(-r/24.))*far*far:vec3(.84,.89,1.1)*exp(-r*r/(2.*s*s))*72./s;
  // It comes out of the cloud, not out of the air below it.
  gl_FragColor=vec4(c*k*(1.-smoothstep(.78,1.,high))*haze,0.);
}`

const rng=n=>()=>{n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}

// The shape, in a plane: x aside, y up from 0 (its foot) to 1 (in the cloud). [[x,y,strength]...] per line.
export function shape(seed){
  const r=rng(seed*7919+13),lines=[]
  const line=(x0,y0,x1,y1,depth,rough,strength)=>{
    let p=[[x0,y0],[x1,y1]]
    for(let i=0,d=rough*Math.hypot(x1-x0,y1-y0);i<depth;i++,d*=.54){
      const n=[p[0]]
      for(let j=1;j<p.length;j++){
        const [ax,ay]=p[j-1],[bx,by]=p[j],l=Math.hypot(bx-ax,by-ay)||1,o=(r()-.5)*2*d,t=.38+.24*r()
        n.push([ax+(bx-ax)*t-(by-ay)/l*o,ay+(by-ay)*t+(bx-ax)/l*o],p[j])
      }
      p=n
    }
    lines.push(p.map(([x,y])=>[x,y,strength]))
    return p
  }
  const lean=(r()-.5)*.5,trunk=line(0,1,lean,0,7,.13,1),twigs=6+Math.floor(5*r())
  for(let i=0;i<twigs;i++){
    const at=Math.floor((.12+.68*(i+r())/twigs)*(trunk.length-1)),[x,y]=trunk[at],way=(r()<.5?-1:1)*(.35+.75*r()),l=y*(.22+.4*r()),s=.3+.4*r()
    const b=line(x,y,x+sin(way)*l,y-cos(way)*l,5,.15,s)
    for(let j=0,n=1+Math.floor(3*r());j<n;j++){
      const [u,v]=b[Math.floor((.2+.65*r())*(b.length-1))],w=way+(r()<.5?-1:1)*(.3+.5*r()),m=l*(.2+.3*r())
      line(u,v,u+sin(w)*m,v-cos(w)*m,4,.16,s*.45)
    }
  }
  return lines
}

export class Fulmine{
  constructor(scene){
    const g=new T.BufferGeometry(),n=MOST*4
    this.a=new Float32Array(n*3);this.b=new Float32Array(n*3);this.c=new Float32Array(n*4)
    for(const [name,data,w] of [['position',this.a,3],['far',this.b,3],['trait',this.c,4]])g.setAttribute(name,new T.BufferAttribute(data,w).setUsage(T.DynamicDrawUsage))
    const index=new Uint16Array(MOST*6);for(let i=0;i<MOST;i++)index.set([0,1,2,2,1,3].map(k=>i*4+k),i*6)
    g.setIndex(new T.BufferAttribute(index,1));g.setDrawRange(0,0)
    this.uniforms={power:{value:new T.Vector2()},rows:{value:1080},haze:{value:1}}
    const m=new T.ShaderMaterial({name:'Fulmine',uniforms:this.uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,side:T.DoubleSide,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
    m.forceSinglePass=true
    const o=this.mesh=new T.Mesh(g,m);o.name='Lightning';o.frustumCulled=false;o.layers.set(7);o.renderOrder=5;o.visible=false
    o.onBeforeRender=r=>{this.uniforms.rows.value=r.getRenderTarget()?.height||r.domElement.height;m.uniformsNeedUpdate=true}
    scene.add(o);this.key=null
  }
  // eye: where it is seen from; way: compass direction; far: metres; top: how high the middle of its glow stands (sine)
  build(key,seed,eye,way,far,top){
    if(this.key===key)return
    this.key=key
    const sx=sin(way),sz=-cos(way),rx=cos(way),rz=sin(way)
    // The foot lies under the horizon: land and water hide what is too much.
    const high=far*top/Math.sqrt(1-top*top)*1.15,low=-max(130,.07*far),span=high-low
    const place=([x,y])=>[eye.x+sx*far+rx*x*span,eye.y+low+y*span,eye.z+sz*far+rz*x*span]
    let i=0
    const piece=(p,q,k0,k1,soft)=>{
      if(i>=MOST)return
      const A=place(p),B=place(q)
      for(let k=0;k<4;k++){
        const end=k>1,o=i*4+k;this.a.set(end?B:A,o*3);this.b.set(end?A:B,o*3)
        this.c.set([k&1?1:-1,end?-k1:k0,end?q[1]:p[1],soft],o*4)
      }
      i++
    }
    const lines=shape(seed),trunk=lines[0]
    for(let j=16;j<trunk.length;j+=16)piece(trunk[j-16],trunk[j],1,1,1)
    for(const p of lines)for(let j=1,n=p.length-1,s=p[0][2];j<=n;j++)s<1?piece(p[j-1],p[j],s*(1-.75*(j-1)/n),s*(1-.75*j/n),0):piece(p[j-1],p[j],1,1,0)
    const g=this.mesh.geometry;for(const n of ['position','far','trait'])g.attributes[n].needsUpdate=true
    g.setDrawRange(0,i*6);this.uniforms.haze.value=exp(-far/9000);this.pieces=i
  }
  // x seconds after it began; w strength of the flash now
  show(x,w){
    this.uniforms.power.value.set(w*Math.sqrt(w),w*exp(-max(0,x-.1)*7));this.mesh.visible=w>.02
  }
  hide(){this.mesh.visible=false}
}
