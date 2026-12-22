// Piota (sod) • a piece of turf seen from above, 1.6 m square and seamless, drawn once from
// blades like those of prato.js. r: height in the stand, g: tone of the blade and its tuft,
// b a: which way it faces. The field uses it under and beyond the single blades: its tufts
// catch the sun on one side and are dark between, at any hour, where a painted noise is flat.
import * as T from 'three'

export const LATO=1.6 // metres
const TUFTS=14,BLADES=95,ROWS=6
const vertex=/*glsl*/`
out vec4 vZ;
uvec3 pcg3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 u01(uvec3 h){return vec3(h)*(1./4294967296.);}
void main(){
  int row=gl_VertexID>>1,id=gl_InstanceID>>2,copy=gl_InstanceID&3,tu=id/${BLADES};
  float side=float(gl_VertexID&1)*2.-1.,t=float(row)/${ROWS-1}.;
  ivec2 c=ivec2(tu%${TUFTS},tu/${TUFTS});
  vec3 a=u01(pcg3(uvec3(uint(tu),77u,5u))),b=u01(pcg3(uvec3(uint(id),9u,31u))),d=u01(pcg3(uvec3(uint(id),19u,83u)));
  float L=mix(.05,.12,b.x)*mix(.75,1.2,a.z),ang=b.y*6.2832,rim=sqrt(b.z);
  vec2 away=vec2(cos(ang),sin(ang)),root=(vec2(c)+.1+.8*a.xy)/${TUFTS}.+away*rim*.062;
  float la=a.z*37.+(d.x-.5)*1.4;
  vec2 K=vec2(cos(la),sin(la))*.45+away*rim*.8+vec2(cos(ang*3.1),sin(ang*3.1))*d.y*.7;
  float k=length(K)*(1.+.8*step(.7,d.z))+.05;vec2 dir=normalize(K);
  float ph=.1+k*t;vec2 xy=vec2(cos(.1)-cos(ph),sin(ph)-sin(.1))/k*L;
  float tw=(d.x-.5)*1.6+d.y*t;vec2 sd=mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*vec2(-dir.y,dir.x);
  vec3 tang=vec3(dir.x*sin(ph),cos(ph),dir.y*sin(ph)),S=normalize(vec3(sd.x,0.,sd.y)-tang*dot(vec3(sd.x,0.,sd.y),tang)),N=cross(S,tang);
  if(N.y<0.)N=-N;
  vec2 p=fract(root)+(dir*xy.x+S.xz*side*mix(.0016,.0034,a.x)*min(1.,(1.-t)*2.6))/${LATO};
  p-=vec2(copy&1,copy>>1)*step(.5,fract(root))-vec2(copy&1,copy>>1)*(1.-step(.5,fract(root)));
  vZ=vec4(xy.y/.1,.5+.5*(a.z-.5)+.35*(d.z-.5),N.xz*.5+.5);
  gl_Position=vec4(p*2.-1.,.9-xy.y*9.,1.);
}`
const fragment=/*glsl*/`
in vec4 vZ;
out vec4 o;
void main(){o=clamp(vZ,0.,1.);}`
let made=null
export function piota(){
  if(made)return made
  const t=new T.WebGLRenderTarget(1024,1024,{format:T.RGBAFormat,type:T.UnsignedByteType,depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,anisotropy:16})
  t.texture.name='Piota • turf from above'
  // (made here, not in draw(): warmup.js links it with all the others, or the first picture waits for it)
  const material=new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,blending:T.NoBlending})
  return made={t,texture:t.texture,done:false,material,
    // Once, before the first field is drawn.
    draw(r){
      if(this.done)return;this.done=true
      const g=new T.InstancedBufferGeometry(),idx=[];for(let i=0;i<ROWS-1;i++)idx.push(2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2)
      g.setIndex(idx);g.instanceCount=TUFTS*TUFTS*BLADES*4
      const m=new T.Mesh(g,material);m.frustumCulled=false
      const s=new T.Scene();s.add(m)
      const back=r.getRenderTarget(),c=r.getClearColor(new T.Color()),a=r.getClearAlpha(),auto=r.autoClear
      r.setRenderTarget(t);r.setClearColor(new T.Color().setRGB(0,.45,.5,T.LinearSRGBColorSpace),.5);r.clear();r.autoClear=false;r.render(s,new T.OrthographicCamera(-1,1,1,-1,0,1))
      r.setRenderTarget(back);r.setClearColor(c,a);r.autoClear=auto
      g.dispose();m.material.dispose()
    }}
}
