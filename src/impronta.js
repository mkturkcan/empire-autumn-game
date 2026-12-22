// impronta: the dark a car stands in. The sun map draws its shadow, but under
// an overcast sky or deep in the shade there is no sun, and what ties a car to
// the road is the sky it takes away: nearly all of it under the sills, half
// beside the door, nothing a car's width further on.
import * as T from 'three'
// Player first, then the traffic in the order of `cars`: half width, half
// length, slit under the sills, how far the middle lies ahead of the origin.
// Then, seven places on, the wheels: half track, front and rear axle ahead of
// the origin.
export const impronta={value:Array.from({length:14},(_,i)=>i<7?new T.Vector4(.93,2.22,.15,0):new T.Vector4())}
// Slot n: 0 the player, 1 to 6 the traffic. c: the panels of a car that was hit (scocca.js): with its nose pushed in or
// without its bumper the body is shorter, and so is the dark under it.
// v: the car as a body in space (ruzzola.js). An end that stands in the air lets the light in under it, a wheel up there darkens nothing.
export function premi(n,data,c,v){
  if(!data.pianta)return
  const p=impronta.value[n].copy(data.pianta),h=impronta.value[n+7];if(data.assi)h.copy(data.assi)
  if(c){const a=c.corto(0),b=c.corto(1);p.y-=(a+b)/2;p.w+=(b-a)/2}
  if(!v?.wheels)return
  const [f1,f2,r1,r2]=v.wheels,su=Math.max(0,Math.min(f1.alto,f2.alto)),giu=Math.max(0,Math.min(r1.alto,r2.alto)),up=Math.min(su,giu),lift=1.5*Math.abs(su-giu),nose=su>giu
  if(v.level<.3){h.x=50;p.x*=.86;return} // on its side or its roof
  const via=p.y*Math.min(.6,Math.max(0,1.15-.4/Math.max(.1,lift)))
  p.y-=via/2;p.w+=nose?-via/2:via/2;p.z=Math.min(1.6,p.z+.5*Math.max(0,lift-.12)+1.5*Math.max(0,up-.04))
  if(lift>.18){if(nose)h.y=h.z;else h.z=h.y}
  if(up>.12)h.x=50
}
export const improntaGLSL=/*glsl*/`
// The axles of the car in hand; zero: a guess from its outline.
vec4 asse=vec4(0.);
// Share of the sky that a point of the ground sees past a car, in closed
// form: outside its outline the body is a wall, under it only the slit above
// the road lets light in, and a tyre shuts that too. gap returns metres to the
// outline, negative under the car.
float sottoscocca(vec2 q,vec4 s,out float gap){
  vec2 o=vec2(abs(abs(q.x)-asse.x),min(abs(q.y-asse.y),abs(q.y-asse.z)));
  q.y-=s.w;
  vec2 e=abs(q)-s.xy+.32;
  gap=length(max(e,0.))+min(max(e.x,e.y),0.)-.32;
  float open=.42+(gap>0.?.58*gap/sqrt(gap*gap+.42):.42*gap/sqrt(gap*gap+s.z*s.z));
  // A tyre that seems to float is dark in the wrong place: a hand behind it.
  vec2 t=(asse.x>0.?o:abs(abs(q)-vec2(s.x-.14,s.y*.62)))-vec2(.12,.075);
  float r=length(max(t,0.));
  // Two darks: a wide one round the foot of the tyre, and nearly black the last
  // three centimetres, where not even the bright road beside it can look in.
  return open*(.5+.5*r/sqrt(r*r+.02))*(.1+.9*r/sqrt(r*r+.0016));
}`
// From the body's own mesh. The wheels are not part of it.
export function measure({attributes:{position,finish}}){
  const p=position.array,f=finish.array,n=position.count
  let w=0,z0=9,z1=-9,low=9
  for(let i=0;i<n;i++){
    const m=f[2*i],y=p[3*i+1]
    if(m===6||m===15||m===17||y>.75)continue
    w=Math.max(w,Math.abs(p[3*i]));z0=Math.min(z0,p[3*i+2]);z1=Math.max(z1,p[3*i+2])
  }
  for(let i=0;i<n;i++)if(Math.abs(p[3*i])>w-.14&&Math.abs(p[3*i+2]-(z0+z1)/2)<.6)low=Math.min(low,p[3*i+1])
  // The edge rounds under: the outline seen from above lies a little inside.
  return w>.4&&z1-z0>1.5?new T.Vector4(w-.02,(z1-z0)/2-.05,Math.min(.34,Math.max(.09,low)),-(z0+z1)/2):new T.Vector4(.93,2.22,.15,0)
}
// The road knows the cars around the player (surface.js). A parked car may
// stand on gravel, grass or a drive: it carries its own patch of dark, which
// multiplies whatever ground is there. Main camera only (layer 7).
let plate=null,testo=null
const vertex=/*glsl*/`
varying vec2 q;
varying vec3 suolo,occhio;
uniform vec4 car;
void main(){
  q=vec2(position.x*(car.x+1.3),car.w-position.z*(car.y+1.3)); // metres from the car's origin
  vec3 o=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  occhio=vec3(o.x*(car.x+1.3),o.y,car.w-o.z*(car.y+1.3)); // the eye, in the same measure
  vec3 p=(modelMatrix*vec4(position,1.)).xyz;suolo=p;
  // Toward the eye by as much as lies 6 cm of height, so that neither uneven
  // ground nor the coarse facets of a lot cut it; on screen it stays in place.
  vec3 e=cameraPosition-p;float l=length(e);
  p+=e/l*clamp(.06*l/max(.05,e.y),.07,.9);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const fragment=improntaGLSL+/*glsl*/`
varying vec2 q;
varying vec3 suolo,occhio;
uniform vec4 car,ruote;
// The plate lies in front of the feet of the tyres and cut them off with a black line.
// Where the line of sight goes through a tyre it leaves the picture alone.
bool gomma(){
  if(ruote.x<=0.)return false;
  // (Taken smaller than it is: a tyre has round shoulders, and where the sight
  // passed them a pale crescent of road stayed beside its foot.)
  float R=(ruote.w>0.?ruote.w:.35)-.016;
  vec3 d=vec3(q.x,0.,q.y)-occhio;
  d.x=abs(d.x)<1e-4?1e-4:d.x;
  for(int i=0;i<2;i++){
    vec2 a=vec2(occhio.y-R,occhio.z-(i==0?ruote.y:ruote.z)),b=d.yz;
    float A=max(1e-6,dot(b,b)),B=dot(a,b),D=B*B-A*(dot(a,a)-R*R);
    if(D<=0.)continue;
    D=sqrt(D);
    for(int k=0;k<2;k++){
      float m=k==0?ruote.x:-ruote.x,x0=(m-.098-occhio.x)/d.x,x1=(m+.098-occhio.x)/d.x;
      if(max(max((-B-D)/A,min(x0,x1)),0.)<min(min((-B+D)/A,max(x0,x1)),.996))return true;
    }
  }
  return false;
}
void main(){
  asse=ruote;
  if(gomma())discard;
  float gap,open=sottoscocca(q,car,gap);
  // Beside the car the sun still reaches the ground: hold back there.
  open=mix(open,1.,smoothstep(-.02,.3,gap)*.35+.65*smoothstep(.55,1.3,gap));
  vec3 c=vec3(open);
  // The ground behind the plate is finished, mist and all: only its own share
  // may darken, not the air in front. Shaded ground is taken for .1.
  if(max(groundMist.z,rainCloud)>0.){
    vec3 aria=aerial(vec3(0.),suolo),terra=max(aerial(vec3(.1),suolo),1.e-4);
    c=(aria+(terra-aria)*open)/terra;
  }
  gl_FragColor=vec4(c,1.);
}`
export function ombra(car){
  const s=car.data?.pianta;if(!s)return
  if(!car.ombra){
    plate??=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
    const mat=new T.ShaderMaterial({name:'Impronta',vertexShader:vertex,fragmentShader:testo??=car.aria+fragment,uniforms:{...car.material.uniforms,car:{value:s},ruote:{value:car.data.assi??new T.Vector4()}},
      transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,
      blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
    const m=car.ombra=new T.Mesh(plate,mat)
    m.scale.set(s.x+1.3,1,s.y+1.3);m.position.set(0,.012,-s.w);m.renderOrder=-20
    car.add(m)
  }
  car.ombra.layers.set(7)
}
