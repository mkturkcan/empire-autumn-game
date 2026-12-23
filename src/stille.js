// Stille • water that lets go of the rock. In the rain, and for a while after it, every wet lip under which the wall stands back is dripping (rupe.js finds them, gocce()).
// One narrow strip hangs from each lip down to where its drops land, and the program puts every drop where it must be by now: number k left at its own moment and has
// fallen 4.9 t² since. The program is that of the spray behind the tires (contact-trails.js, a kind of its own), so nothing more has to be compiled for it.
// (The eaves of the houses drip in the walls' own program, real-casa.js.)
import * as T from 'three'
import {quad} from './weather.js'

// origin: the lip and how far it is to where the drops land. impulse: out to the road (x, z), how much runs there, chance.
export const stilleVertex=/*glsl*/`
      float y=.5-.5*position.y,s=sqrt(.2039*origin.w*y),rate=mix(1.1,3.4,impulse.z)*(.8+.4*fract(impulse.w*17.3));
      vec3 p=origin.xyz;p.y-=origin.w*y;p.xz+=impulse.xy*.03+windGust.xy*(windGust.z*.035*s*s);
      vec3 ray=p-cameraPosition;float far=length(ray),own=.0024+.0018*fract(impulse.w*7.3),wide=max(own,far*.0006);
      p+=normalize(vec3(-ray.z,0.,ray.x))*(position.x*wide);
      uv0=vec2(position.x,origin.w*y);noiseUV=vec2(rate,mod(clock*rate,512.)+impulse.w*61.);type=9.;lift=impulse.z;
      pigment=vec4(bounce*1.1+keyLight*.16,min(1.,1.5*own/wide)*(1.-smoothstep(42.,64.,far)));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);return;`
export const stilleFragment=/*glsl*/`
      // t: how long ago the drop left that would be here now; e: its number, with a fraction. Near its own moment there is one, drawn as long as it falls in a sixtieth of a second.
      float t=sqrt(.2039*max(uv0.y,.0004)),v=9.81*t,e=noiseUV.y-t*noiseUV.x,h=fract(sin(mod(floor(e),512.)*12.9898+lift*78.2)*43758.55);
      float off=abs(fract(e)-.5-.42*(h-.5))*v/noiseUV.x,run=.0035+v*.0083;
      float a=(1.-smoothstep(run*.55,run*1.15,off))*step(fract(h*31.7),mix(.16,.9,rain)*(.45+.55*lift));
      // Where much comes together it leaves the lip as a thread, and that breaks up within a foot.
      a=max(a,.48*smoothstep(.55,.85,lift)*rain*(1.-smoothstep(.04,.34,uv0.y+.12*sin(e*6.28))))*(1.-uv0.x*uv0.x);
      gl_FragColor=vec4(pigment.rgb*(.85+.3*h),.72*a*pigment.a);return;`

const appese=new Set()
let materia=null
export const presta=m=>{materia=m}
// packet: 8 numbers for each lip, as rupe.js lays them out. The strip belongs to the wall it hangs from and goes with it.
export function stille(packet){
  if(!materia)return null
  const g=quad(),n=packet.length/8,A=[0,1,2].map(()=>new Float32Array(4*n)),c=new T.Vector3(),p=new T.Vector3();let r=0
  for(let i=0;i<n;i++){for(let k=0;k<4;k++){A[0][4*i+k]=packet[8*i+k];A[1][4*i+k]=packet[8*i+4+k]}A[2][4*i+1]=9;c.add(p.fromArray(packet,8*i))}
  c.divideScalar(n);for(let i=0;i<n;i++)r=Math.max(r,p.fromArray(packet,8*i).distanceTo(c)+packet[8*i+3])
  for(const [k,name] of ['origin','impulse','profile'].entries())g.setAttribute(name,new T.InstancedBufferAttribute(A[k],4))
  g.instanceCount=n;g.boundingSphere=new T.Sphere(c,r)
  const m=new T.Mesh(g,materia);m.name='Stille';m.layers.set(7);m.renderOrder=185;m.matrixAutoUpdate=false;m.userData.own=true;m.visible=false
  appese.add(m);g.addEventListener('dispose',()=>appese.delete(m))
  return m
}
// Every picture (pioggia.js): only what is near is drawn, and nothing at all on dry rock or in frost.
export function sgocciola(eye,rain,damp,snow){
  const wet=(rain>.02||damp>.4)&&!(snow>.4)
  for(const m of appese){const s=m.geometry.boundingSphere;m.visible=wet&&eye.distanceToSquared(s.center)<(s.radius+62)**2}
}
