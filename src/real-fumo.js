// Real routes: wood smoke. One chimney in a few is lit on an October day,
// more of them in the mountains; the smoke stands up out of the flue, bends
// over in the wind the trees feel (windGust) and thins out over the roofs.
// STYLED. One instanced draw for the whole road: seven soft puffs a chimney.
import * as T from 'three'
import {common} from './light.js'
import {ventoGLSL} from './vento.js'

const PUFFS=7
const vertex=/*glsl*/`
uniform float clock,dusk,dawn,snowCover,rainCloud;
uniform vec4 windGust;
${ventoGLSL}
attribute vec4 puff; // flue head, size
attribute vec3 breath; // rate, phase, strength
varying vec2 q;varying float k,life,turn;varying vec3 P;
void main(){
  life=fract(clock*breath.x+breath.y);
  float rise=1.-exp(-2.6*life),r=puff.w*(.2+1.75*life);
  vec2 w=windGust.xy,side=vec2(-w.y,w.x);
  // fast and straight at the pot, then carried off and swaying
  float sway=(sin(clock*.61+breath.y*37.)+.6*sin(clock*1.07+breath.y*61.+life*4.))*.55*life;
  // [vento] each puff has gone with the air it met since it left the flue: the
  // plume lies down when a gust comes and stands up again after it
  vec3 gone=ventoPlume(puff.xz,life/breath.x)*(.14+.26*life);
  vec3 o=puff.xyz+vec3(side.x*sway,(4.9-1.9*min(1.,length(gone)*.12))*rise*puff.w+.1,side.y*sway)+gone;
  vec3 toEye=cameraPosition-o;float far=length(toEye);
  vec3 right=normalize(cross(vec3(0.,1.,0.),toEye));
  q=position.xy;P=o+(right*q.x+vec3(0.,q.y*1.15,0.))*r;turn=breath.y*17.;
  // fires are lit in the morning, towards evening and in the cold; on a mild
  // afternoon one hearth in three
  float ora=max(max(smoothstep(.25,.8,dusk),dawn),max(snowCover,.6*rainCloud));
  k=breath.z*mix(step(fract(puff.x*.731+puff.z*.377),.34),1.,ora)*smoothstep(0.,.04,life)*pow(1.-life,1.5)*(1.-smoothstep(300.,460.,far));
  gl_Position=k<.004?vec4(2.,2.,2.,1.):projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const fragment=common+/*glsl*/`
varying vec2 q;varying float k,life,turn;varying vec3 P;
void main(){
  float r=dot(q,q);if(r>1.)discard;
  vec3 v=normalize(cameraPosition-P);
  float n=texture2D(fields,q*mix(.05,.12,life)+vec2(turn,turn*.7-clock*.013)).b,near=smoothstep(2.,9.,length(cameraPosition-P));
  float a=k*(1.-r)*(1.-r)*smoothstep(.22,.72,n+.25*(1.-life))*near;
  if(a<.003)discard;
  shadeLite=true;
  float mu=sat(dot(-v,sun));
  // thin blue smoke by scattered light, white where the sun stands behind it
  vec3 c=(bounce*1.05+keyLight*staticShadow(P)*(.2+1.2*mu*mu*mu))*mix(vec3(.74,.82,.95),vec3(.9),sat(mu*1.4));
  gl_FragColor=vec4(aerial(c*.8,P),a);
}`

// stacks: [{p:[x,y,z],size,strength}]
export function fumo(u,stacks){
  if(!stacks.length)return null
  const n=stacks.length*PUFFS,puff=new Float32Array(n*4),breath=new Float32Array(n*3)
  stacks.forEach((s,i)=>{
    // whole turns in the 2048 s the clock runs before it starts again
    const rate=(150+Math.floor(70*((i*.618034)%1)))/2048
    for(let j=0;j<PUFFS;j++){const k=i*PUFFS+j;puff.set([...s.p,s.size],k*4);breath.set([rate,(j/PUFFS+i*.377)%1,s.strength],k*3)}
  })
  u.windGust??={value:new T.Vector4(.887,.462,3.2,0)}
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3])
  g.setAttribute('puff',new T.InstancedBufferAttribute(puff,4));g.setAttribute('breath',new T.InstancedBufferAttribute(breath,3));g.instanceCount=n
  const m=new T.ShaderMaterial({name:'Real buildings / wood smoke',uniforms:u,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
  const o=new T.Mesh(g,m);o.name='Chimney smoke';o.frustumCulled=false;o.layers.set(7);o.renderOrder=6
  return o
}
