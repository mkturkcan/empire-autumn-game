import * as T from 'three'
import {heading,grade} from './route.js'
import {lite,lavish,apparecchio} from './leggero.js'
import {dropLight,dropUniforms} from './scroscio.js'
import {Schizzi,timing} from './schizzi.js'
import {Sopra,blend,fronts,moment,over} from './sopra.js'

// Rovescio (downpour) • the rain near the eye, on every machine: a phone, a Mac and a PC differ in the number of drops (apparecchi.js) and in how they get into the
// picture (sopra.js). weather.js owns it, pioggia.js drives it. The showers in the distance are pioggia.js's own.
//
// What falls: every streak is one drop with a place of its own in the world, from a step before the lens to more than fifty metres.
// * Sizes as in nature: many small drops and few big ones (Marshall and Palmer), each at its own speed, 3 to 9 m/s (Atlas).
// * A streak is as long as the drop falls, as seen from the car, while a shutter is open; it covers what the drop covers in that time.
// * It has the colour of the light it gathers. Before a bright sky it is hardly seen, before dark firs it shines, in a beam, a brake light or against the sun it burns.
// Four boxes, 8 to 64 m wide, repeat without end; each lies ahead of the eye, for behind it nobody sees a drop, and in the wide ones there are fewer to the cubic
// metre. It ends nowhere: a drop is gone where something stands before it, the car, a rock, the road, and out there it is finer than a point. No buffers: a drop is
// its number.
//
// What lands: up to sixteen thousand splashes on whatever lies open to the sky, road, roof, rail, stone and leaf. Their places are read from the depth of the last
// picture and kept on the graphics card (schizzi.js). What such a splash looks like is worked out once, from beads that fly: gocce().
const [DROPS,SIDE]=apparecchio.rain(lite&&!lavish)
const PACK=64 // quads in one instance (an instance of four corners each is slow on every card)
const AGES=8,KINDS=4,CELL=64,WIDE=.1 // the sheet of splashes: columns, rows, points to a cell, metres that a cell is wide and high

const quads=()=>{
  const g=new T.InstancedBufferGeometry(),p=new Float32Array(PACK*12),I=new Uint16Array(PACK*6)
  for(let i=0;i<PACK;i++){p.set([-1,-1,0,1,-1,0,1,1,0,-1,1,0],i*12);I.set([0,1,2,2,3,0].map(k=>k+i*4),i*6)}
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(new T.BufferAttribute(I,1))
  return g
}
// A drop that lands: out of a low bowl some forty beads fly up and outward, half a metre to two metres a second fast, and fall back. A camera
// sees each as a short thread, as far as it comes in a sixtieth of a second. Columns: age, rows: four drops. The foot stands an eighth above the lower edge.
export function gocce(){
  const W=AGES*CELL,H=KINDS*CELL,sum=new Float32Array(W*H),out=new Uint8Array(W*H),k=CELL/WIDE
  let a=77;const rnd=()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
  for(let row=0;row<KINDS;row++){
    // The rim of the bowl, low and wide, for the first instant; then the beads, most of them finer than a hair, a few as thick as a match.
    // (it comes in at a slant and leaves to the other side: thrown up evenly all round it was a little star)
    const slant=(row%2?-1:1)*(.12+.3*rnd())
    const beads=Array.from({length:74},(_,i)=>{
      const bowl=i<34,way=rnd()*6.2832,open=bowl?.75+.35*rnd():.1+.95*rnd()**.7,v=bowl?.3+.24*rnd():(.4+1.1*rnd()**2)*(1.1-.3*open)
      return {x:Math.sin(way)*Math.sin(open)*v+slant*v,y:Math.cos(open)*v+.15*Math.cos(way)*Math.sin(open)*v,born:bowl?0:.012*rnd(),fat:bowl?.5+.35*rnd():.2+.75*rnd()**6,ends:bowl?.02+.022*rnd():1}
    })
    // One in the middle rises last, on a thread of water.
    beads.push({x:.05*(rnd()-.5),y:.6+.35*rnd(),born:.022,fat:.7,ends:1})
    for(let col=0;col<AGES;col++){
      const now=(col+.4)/AGES*.125
      for(const b of beads)for(let s=0;s<14;s++){
        const t=now+(s/13-.5)/60-b.born;if(t<0||t>b.ends)continue
        const x=b.x*t*k+CELL/2,y=(b.y*t-4.9*t*t)*k+CELL/8;if(y<CELL/8-1)continue
        const r=.5+.32*b.fat,px=Math.floor(x),py=Math.floor(y)
        for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
          const u=px+i,v=py+j;if(u<1||v<1||u>=CELL-1||v>=CELL-1)continue
          sum[(row*CELL+v)*W+col*CELL+u]+=(b.ends<1?.3:1)*b.fat*b.fat*Math.exp(-((u+.5-x)**2+(v+.5-y)**2)/(2*r*r))/14/r
        }
      }
    }
  }
  for(let i=0;i<out.length;i++)out[i]=255*(1-Math.exp(-3.4*sum[i]))
  const t=new T.DataTexture(out,W,H,T.RedFormat,T.UnsignedByteType)
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
}
// How far a thing z metres away is blurred, in metres there. On the drive only what falls before the focus melts; a photograph with an open aperture (y below
// zero) and the opening film blur before and behind it, as they do everything else.
const melt=/*glsl*/`
  uniform float resolutionY;
  uniform vec4 shutterLens; // exposure s, iris radius m, focus m, strength
  float melted(float z){return shutterLens.y<0.?-shutterLens.y*abs(1.-z/shutterLens.z):shutterLens.y*sq(max(0.,1.-z/shutterLens.z));}
`
const vertex=dropLight+moment+fronts+melt+/*glsl*/`
  uniform float rain,under,nearest;
  uniform vec3 windApparent,viewerCell,windDrift,leafDrip;
  uniform vec4 windGust;
  varying vec2 at;
  varying vec4 look; // cover, depth, how much it swings, phase
  varying vec3 lit;
  varying vec2 given; // gain of the exposure, how hard it rains there
  void main(){
    gl_Position=vec4(2.,2.,2.,1.);
    at=position.xy;look=vec4(0.);lit=vec3(0.);given=vec2(0.);
    int id=gl_InstanceID*${PACK}+gl_VertexID/4,kind=id&31;
    vec4 h=dice(id,17,4099);
    bool fat=float(id)+.5<leafDrip.x; // off the leaves: heavier, slower
    float S=fat?32.:kind<5?8.:kind<14?16.:32.;
    // Marshall and Palmer's sizes, from where a drop can be seen on, and Atlas's speeds. (The farther, the larger is the least that shows.)
    float D=fat?3.4+1.6*h.w:min(5.2,(kind<5?.8:kind<14?1.:1.3)-log(1.-.985*h.w)*.5);
    float fall=fat?5.2+2.2*h.w:9.65-10.3*exp(-.6*D),loose=fat?.55:.85+.4*fract(h.w*91.7);
    vec2 stray=(fract(h.xz*vec2(57.3,91.1))-.5)*(fat?.2:1.1); // (no two at the same slant)
    vec3 own=vec3(stray.x,-fall,stray.y),heart=-.4*S*vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
    vec3 q=(fract(h.xyz+(own*clock+windDrift*loose-viewerCell-heart)/S+.5)-.5)*S,local=q+heart;
    float dist=length(local),rim=length(q)/S;
    vec3 C=mat3(viewMatrix)*local;
    if(rim>.49||-C.z<.3||abs(C.x)*projectionMatrix[0].x>-C.z*1.2+1.2||abs(C.y)*projectionMatrix[1].y>-C.z*1.2+1.2)return;
${lite?'':`    if(fat){
      // A squall shakes the water out of a crown: where the gust rises they come down in a burst.
      vec2 tl=ventoTL(local.xz+cameraPosition.xz);
      float hit=max(0.,ventoGust(ventoSheet(tl,-.7,0.,16.).z)-ventoGust(ventoSheet(tl,-1.7,0.,16.).z));
      if(fract(h.w*57.31+h.y*3.7)>.32+1.4*hit)return;
    }
`}    float shell=(1.-smoothstep(.38,.49,rim))*sq(smoothstep(nearest*.45,nearest*2.2,dist))*exp(-.02*dist)*(1.-under)*(fat?mix(.55,1.,smoothstep(0.,.1,rain)):1.-.38*canopy);
    if(shell<.004)return;
    vec3 rel=own+vec3(windGust.x,0.,windGust.y)*windGust.z*.55*loose-windApparent;
    // Each drop shows another piece of the world: one the sky, the next the dark trees behind the car. Most are faint, few are bright.
    float glad=min(3.,-.7*log(.004+fract(h.w*37.31+h.x*11.7))),part=.5+.8*fract(h.y*53.7+h.z*7.1);
    vec3 V=mat3(viewMatrix)*rel*shutterLens.x*part,sight=C/dist,side=cross(V,sight);
    float drawn=length(side); // metres it moves across the line of sight
    side=drawn>1e-5?side/drawn:vec3(1.,0.,0.);
    // Not through the lens: cut the end that comes too close.
    float back=.5,ahead=.5;
    if(V.z>0.)ahead=min(ahead,max(0.,(-.2-C.z)/V.z));else back=min(back,max(0.,(-.2-C.z)/max(1e-5,-V.z)));
    vec3 E=C+V*(position.y>0.?ahead:-back);
    float r=.0005*D,z=-E.z,rows=projectionMatrix[1].y*resolutionY,pix=z/rows,zc=-C.z,pc=zc/rows;
    float iris=melted(z),ic=melted(zc);
    float w=sqrt(r*r+iris*iris+1.6*pix*pix),wc=sqrt(r*r+ic*ic+1.6*pc*pc);
    // One that comes straight at the eye is a point, and a field of points is dust, not rain.
    float line=mix(.06,1.,smoothstep(2.5,10.,drawn/wc));
    look=vec4(shell*line*glad*min(.4,.72*shutterLens.w*r/wc),zc,fat?.15:.5*smoothstep(1.2,3.,D),h.x*6.2832);
    vec3 dir=drawn>1e-5?cross(sight,side):vec3(0.,1.,0.);
    E+=side*w*position.x+dir*w*position.y*sign(dot(dir,V)+1e-9);
    gl_Position=projectionMatrix*vec4(E,1.);
    lit=(dropLight(local+cameraPosition,-local/dist)*mix(.9,2.4,smoothstep(2.5,8.,dist))+1.25*sky()
      // (one in six turns a face to the low sun: before a dark rock those few are the storm)
      +keyLight*(.3*step(.84,fract(h.z*83.1))*(1.-.8*canopy)))*look.x;
    given=vec2(exposed(),front(C));
  }
`
// at: across and along its streak; look: cover, depth, how much it swings, phase; given: gain, how hard it rains there.
const fragment=over()+/*glsl*/`
  varying vec2 at;
  varying vec4 look;
  varying vec3 lit;
  varying vec2 given;
  void main(){
    vec4 there=behind();
    if(depthOf(there.a)<look.y)discard;
    // A big drop swings while it falls, flat and tall by turns: brighter knots in its streak.
    float x=1.-at.x*at.x,shape=max(0.,x*x*(1.-smoothstep(.1,1.,abs(at.y)))*(1.+look.z*sin(at.y*5.+look.w)));
    vec3 warm=(keyLight+.002)/(dot(keyLight,LUM)+.002);
    // (after the rain, off the leaves: paler, and no fronts)
    float pour=step(.004,rainLens.w),gusty=mix(1.,mix(1.,.5+.95*given.y,gustK)*pale(there.rgb),pour);
    gl_FragColor=before(there.rgb,min(.9,look.x*shape*gusty),rainTone.rgb*mix(1.6,1.,pour),lit*mix(vec3(1.),warm,.6*at.x*at.x)*(shape*gusty),given.x);
  }
`
const landVertex=dropLight+moment+timing+melt+/*glsl*/`
  uniform highp sampler2D places;
  uniform mat4 shell;
  uniform vec3 origin;
  uniform float rain,under,runPace;
  uniform vec4 windGust;
  varying vec2 cell;
  varying vec3 look; // cover, depth, how many levels coarser its picture is taken out of focus
  varying vec3 lit;
  varying float given;
  varying float breath; // the finest water, a small cloud round the foot
  void main(){
    gl_Position=vec4(2.,2.,2.,1.);breath=0.;
    cell=vec2(0.);look=lit=vec3(0.);given=1.;
    int n=gl_InstanceID*${PACK}+gl_VertexID/4;
    vec4 a=texelFetch(places,ivec2(n%${SIDE},n/${SIDE}),0);
    vec3 b=beat(n);
    int k=int(b.y);
    float kind=floor(fract(a.w)*4.+.5),big=roll(n,k,5);
    big*=big;
    // On paint and glass a drop bursts lower and sooner than on the road.
    float life=(kind==2.?.07:.105)*(.85+.4*big),age=b.x*b.z/life;
    if(kind<.5||age>=1.||abs(floor(a.w)-b.y)>.5||roll(n,k,6)>rain*(1.-under)*(.75+.5*windGust.w))return;
    vec3 rel=kind==2.?(shell*vec4(a.xyz,1.)).xyz-cameraPosition:a.xyz+origin-cameraPosition;
    float dist=length(rel),size=kind==2.?.015+.018*big:kind==3.?.02+.022*big:.024+.034*big; // half the width of its cell
    float fade=(1.-smoothstep(20.,34.,dist))*smoothstep(1.,1.9,dist)*(1.-.4*canopy);
    if(fade<.01)return;
    vec3 right=normalize(cross(vec3(0.,1.,0.),rel)),toEye=-rel/dist;
    // What rises is torn along by the air, on the car by its own wind.
    vec3 lean=kind==2.?-playerDir*min(1.6,runPace*.05):vec3(windGust.x,0.,windGust.y)*windGust.z*.05;
    float turn=roll(n,k,8)<.5?-1.:1.,up=position.y*.5+.375;
    vec3 P=rel+right*(position.x*turn*size)+vec3(0.,2.*up*size,0.)+lean*(2.*max(0.,up)*size*age);
    vec3 E=mat3(viewMatrix)*P;
    // The road runs under it while the shutter is open: drawn out along that way, and thinner for it.
    vec3 M=mat3(viewMatrix)*playerDir*(kind==2.?0.:runPace*.002);
    vec2 m=M.xy-E.xy/E.z*M.z;
    float run=length(m);
    if(run>.09)m*=.09/run;
    E.xy+=m*position.y*.5;
    cell=vec2((floor(min(age,.999)*${AGES}.)+position.x*.5+.5)/${AGES}.,(float(k&${KINDS-1})+position.y*.5+.5)/${KINDS}.);
    // Most are faint, a few bright. (Farther off their threads are finer than a point and run together to a grey tuft: a little stronger there.)
    float own=roll(n,k,9);
    // (three levels at most, or the next picture on the sheet shines through; what is wanted beyond that makes it fainter)
    float rows=projectionMatrix[1].y*resolutionY*.5,blur=shutterLens.y<0.?melted(-E.z)/-E.z*rows:0.,want=.5*log2(1.+2.*blur*blur),most=max(0.,3.-log2(${CELL}.*-E.z/(2.*size*rows)));
    look=vec3(fade*(kind==2.?.09+.8*own*own*own*own+.2*big:.16+.75*own*own*own+.2*big)*(kind==2.?1.05:1.)*(1.-.45*age)*mix(.8,1.9,smoothstep(3.,15.,dist))*(1.-.5*min(run,.09)/(min(run,.09)+size))*exp2(1.5*min(0.,most-want)),-E.z,min(want,most));
    // (from a few metres on all of it together is what one sees of a downpour: a white fringe on the roof, a breath over the road)
    breath=(kind==2.?.085:kind==1.?.07:.03)*(1.-age*age)*smoothstep(.12,.6,rain)*smoothstep(2.,5.,dist)*fade/max(look.x,.02);
    lit=(dropLight(rel+cameraPosition,toEye)*1.2+.8*sky())*look.x;
    given=exposed();
    gl_Position=projectionMatrix*vec4(E,1.);
  }
`
const landFragment=over()+/*glsl*/`
  varying vec2 cell;
  varying vec3 look;
  varying vec3 lit;
  varying float given,breath;
  uniform sampler2D crowns;
  void main(){
    float s=texture2D(crowns,cell,look.z).r;
    vec2 p=fract(cell*vec2(${AGES}.,${KINDS}.))*2.-1.;p=vec2(p.x*1.05,(p.y+.6)*3.4);
    s+=breath*max(0.,exp(-3.1*dot(p,p))-.045);
    if(s<.008)discard;
    vec4 there=behind();
    if(depthOf(there.a)<look.y*.985-.05)discard;
    s*=1.-.6*bright(there.rgb);
    gl_FragColor=before(there.rgb,min(.8,look.x*s),rainTone.rgb,lit*s,given);
  }
`
export class Rovescio extends Sopra{
  constructor(u){
    super()
    const U=value=>({value})
    this.uniforms={...dropUniforms(u),windApparent:U(new T.Vector3()),viewerCell:U(new T.Vector3()),windDrift:U(new T.Vector3()),resolutionY:U(1),leafDrip:U(new T.Vector3()),nearest:U(2.2),
      // (fewer drops are drawn a little stronger, so it rains as hard on a small machine)
      shutterLens:U(new T.Vector4(1/70,.0105,7,1.15*Math.min(1.5,(104000/DROPS)**.28)))}
    const add=(name,g,uniforms,vertexShader,fragmentShader,order)=>{
      const m=new T.Mesh(g,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide,...blend}))
      m.material.forceSinglePass=true;m.name=name;m.frustumCulled=false;m.layers.set(2);m.renderOrder=order
      this.scene.add(m);return m
    }
    this.mesh=add('Valley rain',quads(),this.uniforms,vertex,fragment,203)
    this.lands=new Schizzi(u,{side:SIDE,mesh:(uniforms)=>add('Splashes',quads(),Object.assign(uniforms,{crowns:U(gocce()),shutterLens:this.uniforms.shutterLens,resolutionY:this.uniforms.resolutionY}),landVertex,landFragment,202)})
    this.sets=[this.uniforms,this.lands.uniforms];this.lastClock=0
  }
  // (lens: that of the photographs, src/lens.js; radius 0 while one drives)
  update(s,cam,view){
    const u=this.uniforms,mesh=this.mesh,rate=u.rain.value,g=u.windGust.value
    const now=u.clock.value,dt=Math.min(.1,Math.max(0,now-this.lastClock)),w=u.windDrift.value
    this.lastClock=now
    w.x=(w.x+g.x*g.z*.55*dt)%2048;w.z=(w.z+g.y*g.z*.55*dt)%2048
    // Off the leaves they fall in the rain and for a while after it.
    const leaf=u.leafDrip.value
    leaf.x=u.forest.value*(1-u.snowCover.value)*(rate>.008?1500*rate:1000*u.damp.value)*(lite?lavish?1:.5:1.5)
    mesh.visible=rate>.008||leaf.x>60
    if(!mesh.visible)return
    const a=heading(s.d)+(s.yaw||0),b=Math.sin(a),c=Math.cos(a),v=s.vel||0,t=s.sideVel||0,p=cam.position
    u.windApparent.value.set(b*v+c*t,grade(s.d)*v,-c*v+b*t)
    u.viewerCell.value.set(p.x%64,p.y%64,p.z%64)
    mesh.geometry.instanceCount=Math.ceil((rate>.008?DROPS*Math.min(1,rate*(.8+.3*g.w)):leaf.x)/PACK)
  }
  aim(cam,height,live){
    this.live=live&&this.mesh.visible
    if(this.live||this.also.some(o=>o.live))this.look(cam,height)
    this.uniforms.nearest.value=this.inside?1.9:2.2
    const s=this.uniforms.shutterLens.value,open=this.lens?.radius>0
    s.y=open?-this.lens.radius:.0105;s.z=open?this.lens.focus:7
  }
  // Where drops land now, from the last picture (its depth is still there). Before the new one is drawn; true: the plain crowns on the road can stay away.
  land(r,game,cam,time){
    const l=this.lands,old=r.getRenderTarget(),on=this.live&&this.uniforms.rain.value>.02&&this.uniforms.under.value<.9&&
      l.choose(r,game.optics,game.mainTarget,cam,game.car,time,this.inside,game.force)
    r.setRenderTarget(old)
    l.mesh.visible=!!on
    if(!on){l.live=l.again=false;return false}
    l.mesh.geometry.instanceCount=SIDE*SIDE/PACK
    return true
  }
}
