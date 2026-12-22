import * as T from 'three'
import {rich} from './leggero.js'

// specchio: what a car mirrors. The cube around the car (renderer.js), and how
// far away everything in it is: rgb radiance, a = 1 / metres to what it shows
// (0: the sky). One point and one moment per face, yet with the distance known
// trunk, rail and lane line lie on the panel where they belong and slide along
// it at the full frame rate, however old the face is.
// Below the High preset the distances are missing; the cars then guess them
// (misura 0, mondo() in vernice.js).
export const vista={misura:{value:0}}
// The light game keeps the fourth power of (39 / metres): in the smaller octaves, where crown and sky lie in one texel, the crown's distance then wins, and
// a crown edge glides with the crown. (With the plain mean it went at half the speed of the car and jumped whenever its face was taken anew.)
const quarta=rich?'float w=39.*min(gl_FragColor.a,.4);w*=w;gl_FragColor.a=w*w;':''

const tondo=()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));return g}
const passata=(name,uniforms,fragmentShader)=>{
  const m=new T.Mesh(tondo(),new T.ShaderMaterial({name,depthTest:false,depthWrite:false,uniforms,fragmentShader,
    vertexShader:'varying vec2 at;void main(){at=position.xy;gl_Position=vec4(position.xy,0.,1.);}'}))
  m.frustumCulled=false
  return m
}
export class Specchio{
  constructor(){
    this.lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
    // Colour through; distance along the ray, not along the axis, into alpha.
    this.quad=passata('Specchio',{colour:{value:null},depth:{value:null},lens:{value:new T.Vector2()}},/*glsl*/`
uniform sampler2D colour,depth;
uniform vec2 lens;
varying vec2 at;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  float z=texelFetch(depth,p,0).r;
  gl_FragColor=vec4(texelFetch(colour,p,0).rgb,z>=.9999999?0.:(1.-z*(1.-lens.x/lens.y))/(lens.x*length(vec3(at,1.))));${quarta}
}`)
  }
  // on: High and better, and the light game on a strong machine.
  enable(on){this.on=!!on;vista.misura.value=on?1:0}
  // One face of the cube, k in the order of T.CubeCamera. last: the last of a
  // row, the smaller octaves follow it.
  face(r,scene,cube,k,last=true){
    const target=cube.renderTarget,n=target.width
    if(cube.coordinateSystem!==r.coordinateSystem){cube.coordinateSystem=r.coordinateSystem;cube.updateCoordinateSystem()}
    const camera=cube.children[k],mips=target.texture.generateMipmaps
    if(!vista.misura.value){
      target.texture.generateMipmaps=mips&&last
      r.setRenderTarget(target,k);r.render(scene,camera)
      target.texture.generateMipmaps=mips
      return
    }
    this.flat??=new T.WebGLRenderTarget(n,n,{type:target.texture.type,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:new T.DepthTexture(n,n,T.UnsignedIntType)})
    if(this.flat.width!==n)this.flat.setSize(n,n)
    r.setRenderTarget(this.flat);r.render(scene,camera)
    const u=this.quad.material.uniforms
    u.colour.value=this.flat.texture;u.depth.value=this.flat.depthTexture;u.lens.value.set(camera.near,camera.far)
    target.texture.generateMipmaps=mips&&last
    r.setRenderTarget(target,k);r.render(this.quad,this.lens)
    target.texture.generateMipmaps=mips
  }
  all(r,scene,cube){
    if(cube.parent===null)cube.updateMatrixWorld()
    for(let k=0;k<6;k++)this.face(r,scene,cube,k,k===5)
  }
}

// probe, probeAt[6] and roadUp are declared by whoever includes this.
export const specchioGLSL=/*glsl*/`
uniform float misura;
int lato(vec3 d){vec3 a=abs(d);return a.x>max(a.y,a.z)?(d.x>0.?0:1):a.y>a.z?(d.y>0.?2:3):(d.z>0.?4:5);}
// How far away things lie in this direction, 1 / metres: the mean of a patch
// some fifteen degrees wide. Leaf by leaf the distances would be truer, but at
// every gap to the sky they jump, and the picture on the panel tore there.
float distanza(vec3 d){
  vec3 b=abs(d);
  float far=max(b.x,max(b.y,b.z)),t=.19*far,l=log2(float(textureSize(probe,0).x))-3.;
  vec3 way=step(vec3(far),b),u=way.yzx*t,v=way.zxy*t;
  return .25*(textureLod(probe,d+u+.4*v,l).a+textureLod(probe,d-u-.4*v,l).a+textureLod(probe,d+v-.4*u,l).a+textureLod(probe,d-v+.4*u,l).a);
}
// Follow the ray to what the cube shows on it: returns where to look in the cube.
// giu: 1 / metres to the pavement along the ray, 0 above the horizon. That one
// is a plane and known exactly, so the lines along the road stand straight.
#ifdef RICCO
// The light game on a strong machine draws one face a picture: a side is up to eight pictures old, and the car some metres on. So the way since then
// counts in full, the distance is asked where the ray arrives and not where it sets out, and the face it lands on is asked for its own place.
// Another car stands in the player's surroundings, five metres off the middle at most, and they go by with his way.
vec3 scarto(vec3 P,int k){
  vec3 at=probeAt[k];
  #ifdef LITE
    vec3 c=playerPos+roadUp*1.224,f=P-c;
    return f*min(1.,5./max(length(f),.01))+c-at;
  #else
    vec3 f=P-at;
    return f*min(1.,16./max(length(f),.01));
  #endif
}
// 1 / metres to the nearest things in one texel of this octave
float presso(vec3 d,float l){return .025641*sqrt(sqrt(max(textureLod(probe,d,l).a,0.)));}
// (t metres along R lies the ball of radius 1/w round the place of the face: 1/t)
float ritorno(vec3 f,vec3 R,float w){
  float D=1./clamp(w,1.e-4,.4),b=dot(f,R);
  return 1./max(sqrt(max(D*D-dot(f,f)+b*b,0.))-b,.25*D);
}
// For a wide cone: one look at the distance.
vec3 incontroLargo(vec3 P,vec3 R,float giu,float climb,out float k){
  k=mix(presso(R,log2(float(textureSize(probe,0).x))-3.),giu,smoothstep(.015,.15,-climb));
  return R+scarto(P,lato(R+scarto(P,lato(R))*k))*k;
}
vec3 incontro(vec3 P,vec3 R,float giu,float climb,out float k){
  float suolo=smoothstep(.015,.15,-climb),l=log2(float(textureSize(probe,0).x))-4.;
  k=mix(presso(R,l+1.),giu,suolo);
  vec3 f=scarto(P,lato(R)),d=R+f*k;
  f=scarto(P,lato(d));
  if(suolo<1.){
    // The nearest thing round about sets the pace. Where its picture has a gap, what lies behind has its own, unless the near thing hid it from the camera.
    vec3 b=abs(d);
    float far=max(b.x,max(b.y,b.z)),t=.17*far;
    vec3 way=step(vec3(far),b),u=way.yzx*t,v=way.zxy*t;
    float w=max(presso(d,l),max(max(presso(d+u+.4*v,l),presso(d-u-.4*v,l)),max(presso(d+v-.4*u,l),presso(d-v+.4*u,l)))),n=ritorno(f,R,w),a=presso(R+f*n,2.);
    if(a<.6*w){
      float m=ritorno(f,R,a);
      if(presso(R+f*m,2.)<.6*w)n=m;
    }
    k=mix(n,giu,suolo);
  }
  return R+f*k;
}
#else
vec3 incontro(vec3 P,vec3 R,float giu,float climb,out float k){
  k=mix(min(distanza(R),.4),giu,smoothstep(.015,.15,-climb));
  vec3 f=P-probeAt[lato(R)];
  // A face can be a few frames old; never follow one that is far behind.
  f*=min(1.,5./max(length(f),.01));
  return R+f*k;
}
#endif
// Four by four texels of the cube, after Catmull and Rom: edges as sharp as it
// holds them, without the stairs that two by two leave on a flat door.
vec3 nitido(vec3 d){
  vec3 b=abs(d);
  float far=max(b.x,max(b.y,b.z)),n=float(textureSize(probe,0).x);
  vec3 way=b.x>=far?vec3(1.,0.,0.):b.y>=far?vec3(0.,1.,0.):vec3(0.,0.,1.),u=way.yzx,v=way.zxy;
  d/=far;
  vec2 s=(vec2(dot(d,u),dot(d,v))*.5+.5)*n-.5,g=floor(s),f=s-g;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(1.5*f-2.5),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(.5*f-.5),w=w1+w2;
  vec2 a=(g-.5)*2./n-1.,c=(g+.5+w2/w)*2./n-1.,e=(g+2.5)*2./n-1.;
  vec3 o=d-u*dot(d,u)-v*dot(d,v);
  // (the four corners weigh next to nothing)
  vec3 sum=textureLod(probe,o+u*c.x+v*c.y,0.).rgb*w.x*w.y
    +textureLod(probe,o+u*a.x+v*c.y,0.).rgb*w0.x*w.y+textureLod(probe,o+u*e.x+v*c.y,0.).rgb*w3.x*w.y
    +textureLod(probe,o+u*c.x+v*a.y,0.).rgb*w.x*w0.y+textureLod(probe,o+u*c.x+v*e.y,0.).rgb*w.x*w3.y;
  return max(sum/(w.x*w.y+(w0.x+w3.x)*w.y+w.x*(w0.y+w3.y)),vec3(0.));
}
`
