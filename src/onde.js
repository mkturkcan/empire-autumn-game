// Onde • the waves on the open water of the real roads: a wind sea of twelve
// thousand waves that really runs, every one at the speed its length gives it
// (gravity above two centimetres, surface tension below), instead of a picture
// of waves pulled across the lake.
//
// Three tiles hold wavelengths from 13 m to 3 cm. Each tile is an inverse
// Fourier transform on the graphics card, done as two matrix products (rows,
// then columns): five small draws a frame. The clock turns over after 2048 s,
// so every frequency is a whole number of turns in that time and nothing
// jumps. A tile holds the slope along and across the wind (RG) and their
// squares (BA); its mip levels then know how rough the water is that a pixel
// can no longer resolve (LEAN mapping). Unit mean square slope: the shader
// that reads it (acqua.js) knows how strong the wind is there. A fourth layer
// holds the calm streets and the gusts (strade.js); it is drawn once.
import * as T from 'three'
import {strade} from './strade.js'

// Metres per tile. No two are a simple ratio of each other.
export const TELE=[41,5.9,.87]
const M=64,PERIOD=2048,TAU=Math.PI*2,H=T.DataUtils.toHalfFloat
// Waves per tile, shortest and longest, and how closely they follow the wind.
const BANDS=[{lo:2.6,hi:30.5,s:5,back:.06},{lo:4.6,hi:31,s:2.6,back:.12},{lo:4.8,hi:31,s:1.3,back:.22}]

const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// Turns in PERIOD seconds of a wave with k radians per metre.
export const turns=k=>Math.round(Math.sqrt(9.81*k*(1+(k/366)**2))*PERIOD/TAU)
// Amplitudes: equal slope energy in every octave of the band, random phases,
// spread about the wind like cos^2s of half the angle.
export function spettro(seed=20417,bands=BANDS){
  const rnd=()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  const C=bands.length,a=new Float32Array(C*M*M*2),out=new Float32Array(C*M*M*4)
  bands.forEach(({lo,hi,s,back},c)=>{
    let m=0
    for(let j=0;j<M;j++)for(let i=0;i<M;i++){
      const x=i-M/2,z=j-M/2,r=Math.hypot(x,z),g=Math.sqrt(-2*Math.log(1-rnd()*.999999)),p=TAU*rnd()
      if(r<lo*.8||r>hi||i===0||j===0)continue
      const half=Math.abs(Math.cos(Math.atan2(z,x)/2)),w=smooth(lo*.8,lo*1.3,r)*(1-smooth(hi*.86,hi,r))
      const e=g*Math.sqrt((1-back)*half**(2*s)*(1+.5*s)+back)*w/r,q=2*(c*M+i+j*C*M)
      a[q]=e*Math.cos(p);a[q+1]=e*Math.sin(p);m+=2*e*e
    }
    const k=1/Math.sqrt(m)
    for(let j=1;j<M;j++)for(let i=1;i<M;i++){
      const q=c*M+i+j*C*M,o=c*M+(M-i)+(M-j)*C*M // the wave that runs the other way
      out[4*q]=a[2*q]*k;out[4*q+1]=a[2*q+1]*k;out[4*q+2]=a[2*o]*k;out[4*q+3]=-a[2*o+1]*k
    }
  })
  return out
}
const vertex='void main(){gl_Position=vec4(position.xy,0.,1.);}'
// Every wave at its moment. The two slopes travel as one complex number.
const moto=/*glsl*/`
uniform highp sampler2D seme;uniform float epoch;uniform vec3 tele;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);int c=p.x/${M};
  vec2 k=vec2(p.x-c*${M}-${M/2},p.y-${M/2});
  float r=length(k);
  if(r<.5){gl_FragColor=vec4(0.);return;}
  float q=6.2831853*r/(c==0?tele.x:c==1?tele.y:tele.z);
  float f=6.2831853*fract(floor(sqrt(9.81*q*(1.+q*q*${(1/366**2).toExponential(6)}))*${(PERIOD/TAU).toFixed(6)}+.5)*epoch);
  vec4 a=texelFetch(seme,p,0);
  vec2 e=vec2(cos(f),sin(f)); // a exp(-if) + b exp(if)
  vec2 h=vec2(a.x*e.x+a.y*e.y,a.y*e.x-a.x*e.y)+vec2(a.z*e.x-a.w*e.y,a.w*e.x+a.z*e.y);
  k/=r;
  gl_FragColor=vec4(-k.x*h.y-k.y*h.x,k.x*h.x-k.y*h.y,0.,1.); // (i kx - kz) h
}
`
const giro=/*glsl*/`
uniform highp sampler2D da;uniform float n;uniform int quale;
vec2 per(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
`
const righe=giro+/*glsl*/`
void main(){
  int x=int(gl_FragCoord.x);float y=floor(gl_FragCoord.y)*6.2831853/n;
  vec2 w=vec2(cos(-${M/2}.*y),sin(-${M/2}.*y)),d=vec2(cos(y),sin(y)),s=vec2(0.);
  for(int j=0;j<${M};j++){s+=per(texelFetch(da,ivec2(x,j),0).rg,w);w=per(w,d);}
  gl_FragColor=vec4(s,0.,1.);
}
`
const tela=giro+/*glsl*/`
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);float x=float(p.x)*6.2831853/n;
  vec2 w=vec2(cos(-${M/2}.*x),sin(-${M/2}.*x)),d=vec2(cos(x),sin(x)),s=vec2(0.);
  for(int i=0;i<${M};i++){s+=per(texelFetch(da,ivec2(quale*${M}+i,p.y),0).rg,w);w=per(w,d);}
  gl_FragColor=vec4(s,s*s);
}
`
const copia=giro+/*glsl*/`
void main(){gl_FragColor=texelFetch(da,ivec2(gl_FragCoord.xy*256./n),0);}
`
export class Onde{
  constructor(n=256,aniso=8){
    this.n=n
    const seme=new T.DataTexture(spettro(),M*TELE.length,M,T.RGBAFormat,T.FloatType);seme.name='Onde • spectrum';seme.needsUpdate=true
    const buffer=(w,h,name)=>{const t=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,generateMipmaps:false});t.texture.name='Onde • '+name;return t}
    this.moved=buffer(M*TELE.length,M,'moment');this.rows=buffer(M*TELE.length,n,'rows')
    // One texture of four layers: the water shader is at the limit of
    // sixteen samplers.
    this.tele=new T.WebGLArrayRenderTarget(n,n,TELE.length+1,{type:T.HalfFloatType,format:T.RGBAFormat,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,anisotropy:aniso,depthBuffer:false,generateMipmaps:true})
    this.tele.texture.name='Onde • slopes'
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    const pass=(name,fragmentShader,uniforms)=>{const m=new T.Mesh(g,new T.ShaderMaterial({name:'Onde • '+name,vertexShader:vertex,fragmentShader,uniforms,depthTest:false,depthWrite:false}));m.frustumCulled=false;return m}
    this.moto=pass('moment',moto,{seme:{value:seme},epoch:{value:0},tele:{value:new T.Vector3(...TELE)}})
    this.righe=pass('rows',righe,{da:{value:this.moved.texture},n:{value:n},quale:{value:0}})
    this.tela=pass('tile',tela,{da:{value:this.rows.texture},n:{value:n},quale:{value:0}})
    const vie=new T.DataTexture(strade(256),256,256,T.RGBAFormat,T.FloatType);vie.name='Onde • streets';vie.wrapS=vie.wrapT=T.RepeatWrapping;vie.needsUpdate=true
    this.vie=pass('streets',copia,{da:{value:vie},n:{value:n}})
    this.camera=new T.Camera();this.turn=0;this.at=-1
  }
  // each: 3 all tiles a frame, 1 one of them in turn (small machines).
  update(r,clock,each=3){
    if(clock===this.at)return
    const first=this.at<0;this.at=clock
    const back=r.getRenderTarget(),auto=r.autoClear;r.autoClear=false
    this.moto.material.uniforms.epoch.value=clock/PERIOD
    r.setRenderTarget(this.moved);r.render(this.moto,this.camera)
    r.setRenderTarget(this.rows);r.render(this.righe,this.camera)
    const n=first?3:each,t=this.tele.texture
    if(first){t.generateMipmaps=false;r.setRenderTarget(this.tele,TELE.length);r.render(this.vie,this.camera);this.vie.material.uniforms.da.value.dispose()}
    for(let k=0;k<n;k++){
      const i=this.turn;this.turn=(i+1)%3
      this.tela.material.uniforms.quale.value=i;this.tela.material.uniformsNeedUpdate=true
      t.generateMipmaps=k===n-1 // the coarse levels once, after the last layer
      r.setRenderTarget(this.tele,i);r.render(this.tela,this.camera)
    }
    t.generateMipmaps=true
    r.autoClear=auto;r.setRenderTarget(back)
  }
}
// The tiles as a shader gets them (pelo.js reads them).
export const ondeGLSL='uniform sampler2DArray ondeTele;\n'
