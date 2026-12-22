// Litica • what the rock beside each road is made of: one set of colours and one
// colour function for all of it, so that a boulder, the rubble under a wall and
// the wall itself are pieces of the same stone. Linear RGB.
// ny218: Storm King granite gneiss, pink-grey where it broke lately, brown-grey
// and rust-stained where it has stood in the weather. ny23a: Catskill sandstone,
// grey beds and red ones. Adirondacks: anorthosite, blue-grey, almost white on
// the slabs of Whiteface, black where water runs. ny9n: gneiss over Lake George.
import {routeName} from './route.js'
// recent: how much of it broke lately; keep: how much of a scan's own colour stays
const G={kind:'gneiss',fresh:[.37,.345,.312],worn:[.245,.238,.222],dark:[.13,.127,.121],stain:[.036,.036,.035],rust:[.24,.115,.045],lichen:[.33,.355,.275],recent:.24,rusty:.4,lichens:.65,keep:.4}
export const PIETRA={
  ny218:{kind:'granite',fresh:[.41,.355,.325],worn:[.262,.247,.231],dark:[.135,.129,.125],stain:[.036,.035,.036],rust:[.27,.128,.055],lichen:[.35,.372,.3],recent:.34,rusty:.45,lichens:.5,keep:.5},
  ny23a:{kind:'sandstone',fresh:[.235,.205,.175],worn:[.158,.152,.143],dark:[.085,.08,.075],stain:[.034,.033,.032],rust:[.2,.105,.05],lichen:[.235,.255,.2],red:[.165,.088,.064],recent:.22,rusty:.3,lichens:.45,keep:.4},
  whiteface:{kind:'anorthosite',fresh:[.405,.412,.415],worn:[.292,.304,.314],dark:[.165,.175,.186],stain:[.045,.047,.05],rust:[.25,.15,.08],lichen:[.29,.325,.235],recent:.3,rusty:.12,lichens:.85,keep:.25},
  ny86:{kind:'anorthosite',fresh:[.345,.348,.345],worn:[.215,.222,.227],dark:[.11,.115,.122],stain:[.03,.031,.033],rust:[.22,.11,.05],lichen:[.29,.32,.255],recent:.26,rusty:.32,lichens:.7,keep:.3},
  ny73:{kind:'anorthosite',fresh:[.325,.33,.333],worn:[.195,.203,.212],dark:[.098,.104,.112],stain:[.026,.027,.029],rust:[.22,.108,.048],lichen:[.275,.305,.24],recent:.28,rusty:.36,lichens:.65,keep:.3},
  ny9n:G
}[routeName]??G
const v=a=>`vec3(${a.map(x=>x.toFixed(4)).join()})`,f=x=>x.toFixed(3),p=PIETRA
// scan: colour of a rock scan divided by its own mean (about 1); P: place in the
// world, metres; n: direction of the face; id: 0..1, one number per stone or
// block; cavity: 0 deep .. 1 proud; water: 0..1, how much of it runs down here.
// Needs `fields` and sat() of light.js. Moss, leaves, snow and rain are the caller's.
export const pietraGLSL=/*glsl*/`
vec3 pietraSkin; // of the last call: x fresh break, y lichen, z rust
vec3 pietra(vec3 scan,vec3 P,vec3 n,float id,float cavity,float water){
  vec3 h=fract(id*vec3(7.13,13.71,29.3)+vec3(.17,.41,.73));
  vec4 a=texture2D(fields,P.xz*.083+P.y*vec2(.047,.061)+h.xy*2.);
  vec4 b=texture2D(fields,P.zx*.43+P.y*vec2(-.29,.34)+h.yz);
  vec4 c=texture2D(fields,P.xz*1.9+P.y*vec2(1.4,-1.6));
  float g=dot(scan,vec3(.3,.59,.11));
  float old=smoothstep(${f(p.recent-.14)},${f(p.recent+.16)},.6*h.x+.44*a.r+.2*(b.r-.5));
  vec3 base=mix(${v(p.fresh)},${v(p.worn)},old);
  ${p.red?`base=mix(base,${v(p.red)}*(.8+.4*h.y),step(.76,h.z));`:''}
  base=mix(base,${v(p.dark)},sat(smoothstep(.46,.74,a.g+.55*(b.g-.5)+.3*(h.y-.5))*(.3+.55*old)));
  vec3 col=base*mix(vec3(g),scan,${f(p.keep)})*(.86+.28*h.y);
  // iron comes out along cracks and seeps
  float r=smoothstep(.5,.78,b.b*.6+a.a*.55+.22*(1.-cavity)-.06+.12*water)*${f(p.rusty)};
  col=mix(col,${v(p.rust)}*(.45+.75*g),r*(.45+.4*c.b));
  // crusts of lichen, in patches of a hand, only on old dry stone
  float s=b.a*.62+c.r*.42+.16*(a.b-.5)+.07*n.y;
  float l=smoothstep(.555,.63,s)*old*(1.-sat(water*1.6))*${f(p.lichens)};
  col=mix(col,${v(p.lichen)}*(.62+.7*c.g)*(.7+.3*g),l*(.5+.4*smoothstep(.3,.7,c.a)));
  col=mix(col,${v(p.stain)}*(.5+1.1*g),water*.86);
  pietraSkin=vec3(1.-old,l,r);
  return col*mix(.48,1.,smoothstep(.05,.6,cavity));
}
`
