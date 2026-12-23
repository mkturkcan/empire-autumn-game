// Neve • what the plough threw up: the clods of the bank (pendio.js) and those
// that rolled off it onto the road (surface.js). Both shaders ask for the same
// clods, by station and by metres from the middle of the road, and light them
// alike: one that lies across the edge of the pavement is whole.
import {Vector4} from 'three'
import {PAVE,SPAN,real} from './route.js'
const f=x=>x.toFixed(4)

// Metres from the middle of the road: the crest of the bank, where its foot
// begins, and how steeply its face climbs from one to the other.
export const CREST=Math.max(4.585*SPAN+.32,4.54),FOOT=PAVE-.17,FACE=1/(CREST-PAVE)

export const straggleGLSL=/*glsl*/`
// How far the foot of the bank strays from its line. Whole waves in 1024 m.
float straggle(float s,float side){
  s=mod(s,1024.);
  return .1*sin(s*.36815539+side*1.9+1.6*sin(s*.11044662))+.07*sin(s*1.12900984+side*.7+1.3*sin(s*.28838839));
}
`
// The light on snow, wherever it lies.
export const luceGLSL=/*glsl*/`
// The light on them. It runs through packed snow, so a flank turned from the
// sun still glows, and lying flat it is as bright as the field. White all over,
// no shape in the colour: what the sun does not reach takes the blue of the
// sky, from above and in over the road. roll: slope of the clods.
// cielo: the light of the shade there, ambientLight(n,p). Who has it already hands it on: Apple's compiler writes every question for it out with 13,000 letters.
vec3 neveDa(vec3 cielo,vec3 n,float sh,float above,float grit,vec2 roll){
  float nl=dot(n,sun),up=max(sun.y,0.),lit=sh*smoothstep(-.1,.35,nl);
  // Sun that reaches a face turned away from it came through the snow, which
  // swallows the red first: there it is blue, never the gold of the low sun.
  vec3 through=mix(vec3(.8,.96,1.24),vec3(1.),smoothstep(-.02,clamp(up*.9,.06,.33),nl));
  vec3 c=mix(mix(vec3(.45,.59,.9),vec3(.7,.77,.88),rainCloud),vec3(.755,.857,1.),smoothstep(0.,.85,mix(.5,1.,lit)))*mix(vec3(1.),vec3(.68),grit);
  c*=cielo*above+keyLight*(max(0.,(nl+.28)/1.28)*1.133*(up+.13)/(up+.28)*through+.05*above)*sh;
  c*=mix(clamp(1.-.5*roll.y-.14*dot(roll,roll),.68,1.24),1.,lit);
  c*=mix(vec3(1.),vec3(.88,.95,1.1),(.6-.6*sh*smoothstep(-.6,.4,nl))*(1.-rainCloud));
  return mix(c,dot(c,vec3(.3,.59,.11))*vec3(.92,.98,1.08),.45*(1.-lit));
}
vec3 neveLit(vec3 p,vec3 n,float sh,float above,float grit,vec2 roll){return neveDa(ambientLight(n,p),n,sh,above,grit,roll);}
// Snow of any kind in the light of its place, above: 0..1 open to the sky.
vec3 neveLuce(vec3 p,vec3 n,float sh,float above){return neveLit(p,n,sh,above,0.,vec2(0.));}
`
export const zolleGLSL=straggleGLSL+/*glsl*/`
// s: station, o: metres out, foot: where the bank begins there. Three sizes,
// 5 to 40 cm across: in patches where the bank begins, single ones above, and
// crumbs that rolled out before it. The rest is snow packed smooth.
// xy: slope along the road and out, z: how far up its side (1 on top, 0 at the
// rim and where none lies), w: which one. rim: how near the next one is (0 at
// its rim, less further off) and on which side of it (1 outward, -1 roadward).
vec4 zolle(float s,float o,float foot,out vec2 rim){
  vec2 p=vec2(mod(s,512.),o);
  vec2 lot=texture2D(fields,p*vec2(.12890625,.29)+vec2(.21,.37)).rg;
  float wild=.03+.97*smoothstep(.44,.62,lot.g*.7+lot.r*.3);
  p+=(texture2D(fields,p*1.45).rg-.5)*.066+(texture2D(fields,p*5.4+.3).gb-.5)*.03; // torn outlines
  vec4 top=vec4(0.,0.,0.,.5);float high=0.;rim=vec2(-1.,0.);
  for(int l=0;l<3;l++){
    float k=l<1?3.9:l<2?7.6:17.,shift=float(l)*3.7;
    vec2 q=p*k+shift,c=floor(q),u=q-c;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 g=vec2(float(x),float(y));
      float h=hash21(c+g),h2=fract(h*57.31),at=(c.y+g.y+h2-shift)/k;
      float many=(l<1?.14:l<2?.6:.72)*wild*smoothstep(foot-.42,foot+.05,at)*(1.-.88*smoothstep(foot+.25,foot+.75,at))+(l>1?.05*smoothstep(foot-.98,foot-.28,at):0.);
      if(fract(h*41.3)>many)continue;
      float size=.4+.5*fract(h*91.7),a=h*6.28,ca=cos(a),sa=sin(a),sunk=fract(h*7.3);
      vec2 r=mat2(ca,sa,-sa,ca)*(u-g-vec2(h,h2))/size*(1.+.4*vec2(fract(h*13.1),fract(h*31.7)));
      sunk*=.6*sunk; // some are half buried
      float up=1.-dot(r,r)-sunk;r=mat2(ca,-sa,sa,ca)*r;
      if(up>rim.x)rim=vec2(up,r.y);
      if(up*size>high*k){high=up*size/k;top=vec4(r,up/(1.-sunk),fract(h*23.7));}
    }
  }
  return top;
}
// What they leave of the sky: all of it on top of a clod, less and less toward
// its rim, least under the flank that leans away from the road.
float zolleSky(vec4 z,vec2 rim){
  float under=mix(1.,.8,smoothstep(-.6,.8,rim.y)),by=smoothstep(-.9,0.,rim.x);
  return z.z>0.?mix(under,1.03,pow(z.z,.8)):mix(1.,under,by*by);
}
// Slope along the road and out: the clods, round all over, a grain of 1 to 3 cm,
// and soft waves where the bank is smooth. heap: 0 on the strip, 1 on the bank.
vec2 neveRoll(vec4 z,vec3 p,float sh,float heap){
  float clod=smoothstep(0.,.4,z.z);
  // The finest grain is what a wide tile holds below 2 cm. A tile of 5 cm of its
  // own lay on the bank as a grid where the low sun grazed it.
  vec2 w=p.xz*3.1,grain=(texture2D(fields,p.xz*2.3+.4).rb+texture2D(fields,p.xz*7.3).rb-1.)*.2+texture2D(fields,w).rb-textureLod(fields,w,6.).rb;
  return z.xy*mix(.62,.5,sh)*clod+grain*mix(.12,1.,max(clod,heap))+(texture2D(fields,p.xz*vec2(.61,.43)+vec2(.7,0.)).rb-.5)*.5*heap*(1.-clod);
}
// The face of the bank rises softly out of the strip before it: its slope.
float neveLean(float o,float foot){return ${f(-.36*FACE)}*smoothstep(foot-.12,foot+.5,o);}
`+luceGLSL
// ---------------------------------------------------------------------------
// What the wind has laid down where snow lies thick: thin layers one over the other, long along its way, each with a torn rim half a finger high, and soft
// waves under them. p: metres in the world, verso: toward the sun, px: a pixel in metres. Gives the slope along the world's x and z.
export const faldeGLSL=/*glsl*/`
vec2 falde(vec2 p,vec2 verso,float px){
  const mat2 via=mat2(.887,-.462,.462,.887);const vec2 passo=vec2(1.3,.47);
  vec2 l=via*p;float s=max(.012,1.2*px);
  vec2 a=texture2D(fields,l*passo+.15).ga,b=texture2D(fields,(l+via*verso*s)*passo+.15).ga;
  return (textureLod(fields,l*vec2(.42,.17)+.6,2.).rb-.5)*.55-verso*clamp(dot(smoothstep(vec2(.45),vec2(.55),b)-smoothstep(vec2(.45),vec2(.55),a),vec2(.007,.004))/s,-.5,.5);
}
`
// ---------------------------------------------------------------------------
// How much snow lies on a thing: one rule for rock, stone, bark, rails and signs.
// The storm came with the wind that still blows (windGust): out of the west-north-west.
// p: the place, n: the normal of the thing without its grain, fine: how much that grain tilts it up (+) or down (-) there,
// sky: how open it is above, 0 under a roof .. 1, warm: 0 as cold as the air .. 1 melts what falls on it,
// hold: 0 glass and sheet metal .. .5 paint, bark, smooth stone .. 1 broken rock, turf, needles.
export const poseGLSL=/*glsl*/`
const vec2 BUFERA=vec2(.887,.462);
float posa(vec3 p,vec3 n,float fine,float sky,float warm,float hold){
  // (one oblique look at the noise: it runs down no wall as a stripe)
  vec2 q=p.xz+p.y*vec2(.43,-.61);
  vec4 a=texture2D(fields,q*.41+.13);
  float hang=mix(.87,.62,hold),storm=-dot(n.xz,BUFERA);
#ifdef LEGGERO
  return snowCover*smoothstep(hang-.08,hang+.1,n.y+.5*(a.g-.5))*smoothstep(.05,.45,sky)*(1.-warm);
#else
  vec4 b=texture2D(fields,q*1.9+.37);
  float clot=.6*a.g+.4*a.b-.5,crumb=b.b-.5;
  // Wet snow holds up to 50 degrees on anything rough, on sheet metal it is gone at 30; near that it lies in patches.
  float lies=smoothstep(hang-.05,hang+.1,n.y+.55*fine+.34*clot+.22*crumb+.06*storm);
  // Blown against what stood in the storm it sticks in clots, in the grooves first.
  float stuck=hold*smoothstep(.1,.85,storm)*smoothstep(.07,.17,clot+.55*crumb+.4*fine+.14*storm-.1)*step(-.4,n.y);
  return snowCover*max(lies,.92*stuck)*smoothstep(.05,.45,sky+.5*crumb)*(1.-warm);
#endif
}
`
// The cover on the ground of the real roads (pendio.js), centimetres: ten in the open, less under bare hardwoods, little
// under a spruce. The wind has filled the hollows and thinned the brows, it slides off what is steep, and round a stem or
// a stone it leaves a well. n: normal of the ground, stem: how close something stands, 0..1.
export const coltreGLSL=/*glsl*/`
float coltre(vec2 q,vec3 n,float hollow,float wood,float spruce,float stem){
  vec4 a=texture2D(fields,q*.047+.2),b=texture2D(fields,q*.33+.6),c=texture2D(fields,q*1.27+.1);
  float cm=mix(10.5,7.6,wood)+8.*(a.g-.5)+4.6*(b.g-.5)+4.2*(b.r-.5)+2.6*(c.r-.5)+2.2*hollow;
  // (in the open it has levelled itself: its thin places stay a hand deep, no hole looks out there)
  float least=mix(6.2,-1.,smoothstep(.25,.8,wood)),over=cm-least;cm=least+.5*(over+sqrt(over*over+5.));
  cm-=spruce*wood*(3.2+7.*max(0.,b.b-.42));
  cm-=7.*smoothstep(.3,.85,stem);
  // from 35 degrees on it lies in tongues, past 52 it has gone
  return cm*smoothstep(.6,.84,n.y+.22*(b.b-.5))-3.*smoothstep(.78,.6,n.y);
}
`
// ---------------------------------------------------------------------------
// The slush on a ploughed and salted road, centimetres (below 0: none, and how far from it). c: metres across and along the
// road, grana: the scan of crumbs on asphalt, solco: metres from the middle of the nearer wheel track.
export const imboccoGLSL=/*glsl*/`
// Where a side road comes in the wheels go every way: churned slush, brown, the wet asphalt between its rests. By its place in the world, so that both
// roads have one and the same there; the band along the edge of the one ended at the other like cut with a knife. x: centimetres, y: dirt
vec2 imbocco(vec2 p,float grana){
  vec4 a=texture2D(fields,mat2(.8,-.6,.6,.8)*p*.13+.37),b=texture2D(fields,mat2(.28,.96,-.96,.28)*p*.47+.71);
  return vec2(.2+9.*(a.g-.5)+6.*(b.r-.5)+8.*(clamp(grana,.05,.45)-.19),.7*(.35+1.1*smoothstep(.3,.7,b.g)));
}
`
export const strataGLSL=/*glsl*/`
// (every noise lies turned a little: along the road no shape comes back)
const mat2 torto=mat2(.89,.456,-.456,.89);
vec2 zolla(vec2 c){return torto*(c*vec2(1.1,.53))+.41;}
float fanghiglia(vec2 c,vec3 grana,out float solco){
  float lane=abs(c.x);
  vec4 wide=texture2D(fields,torto*(c*vec2(.021,.0231))),mid=texture2D(fields,torto*(c*vec2(.31,.061))+.23),near=texture2D(fields,zolla(c));
  // (no two wheels run in the same line: the track wanders, frays and is two hands wider here than there)
  solco=abs(abs(lane-1.97+.3*(wide.r-.5)+.09*sin(c.y*.021+wide.g*2.))-.82-.12*(mid.a-.5))+(.1+.5*wide.g)*(near.r-.5)*(.25+mid.b)+.3*(mid.r-.5);
  float cm=.9+7.*(wide.b-.5)+7.*(mid.g-.5)+4.*(near.b-.5)+8.*(clamp(dot(grana,vec3(.3,.59,.11)),.05,.45)-.19);
  cm+=2.6*(.3+1.4*mid.r)*exp(-sq((solco-.37)*8.5)); // squeezed out of the tracks
  cm+=2.4*(1.-smoothstep(.15,.75,lane))+3.8*smoothstep(3.05,3.9,lane);
  return cm-(4.6+5.*(wide.a-.5))*smoothstep(.4,.13,solco);
}
// How steeply it rises toward the sun (verso: that way, across and along the road). px: a pixel in metres, salto: the crumbs' part.
// 1 where the bank stands, 0 across the mouth of a side road
uniform vec4 bocche[8];
`+imboccoGLSL+/*glsl*/`float argine(vec2 p){float k=1.;for(int i=0;i<8;i++)k=min(k,smoothstep(bocche[i].z,bocche[i].z+3.,distance(p,bocche[i].xy)));return k;}
float fangoPende(vec2 c,vec2 verso,float px,float solco,float salto){
  float k=max(.025,1.5*px),s=.05*salto+.04*(texture2D(fields,zolla(c+verso*k)).b-texture2D(fields,zolla(c)).b)/k;
  // the ridge that the tyres have squeezed out falls off to both sides
  float x=solco-.37,fuori=sign((abs(abs(c.x)-1.97)-.82)*(abs(c.x)-1.97)*c.x);
  return clamp(s-2.6*x*exp(-72.*x*x)*fuori*verso.x,-.85,.85);
}
`
// ---------------------------------------------------------------------------
// Snow on a car. On the road (rest 0) its driver has swept it and the wind does the rest: a crust along the back of the roof and
// in the corners by the glass, lumps on every ledge, and what wheels and wake throw back: powder, grey with salt, on the tail and
// low on the flanks. A car parked since yesterday (rest 1) wears it a hand thick.
// l: the car's own metres (x across, y above the road, z to the rear), n: its normal there, dx,dy: derivatives of l, occ: 0 in
// the corners .. 1 open, hot: 1 where it melts, glass: 1 on a pane. Out: x white snow, y salt spray, top: how its relief tilts the normal.
export const autoGLSL=/*glsl*/`
vec2 neveAuto(vec3 l,vec3 n,vec3 dx,vec3 dy,float occ,float rest,float hot,float glass,out vec3 top){
  vec4 a=textureGrad(fields,l.xz*vec2(.53,.71)+l.y*.21,dx.xz*.7,dy.xz*.7);
  vec4 b=textureGrad(fields,l.xz*3.1+l.yx*vec2(.9,.6)+.31,dx.xz*3.1,dy.xz*3.1);
  vec4 c=textureGrad(fields,(abs(n.x)>abs(n.z)?l.zy*vec2(.47,2.7):l.xy*vec2(1.3,.9))+.37,dx.zy,dy.zy);
  float clot=a.g-.5,crumb=.6*b.g+.4*b.b-.5,nook=1.-smoothstep(.45,.9,occ);
  // what the broom has left: a crust in the corners where panels and glass meet, a broken strip along the back of roof and deck
  // (a finger thick, thinner to its rim, where the paint shines through; the wind of the drive keeps the front half bare)
  float crust=max(0.,.8*nook+.36*clot+.34*crumb+.2*smoothstep(-.2,1.7,l.z)-.27)*smoothstep(.62,.9,n.y+.25*crumb)*(1.-.9*glass);
  float left=smoothstep(0.,.05,crust)*(.62+.38*smoothstep(.03,.15,crust));
  // ledges over the bumper, packed snow in grille and air intakes
  left=max(left,smoothstep(.45,.75,n.y+.2*crumb)*smoothstep(1.6,1.9,l.z)*(1.-smoothstep(.72,.9,l.y))*smoothstep(-.12,.08,clot+.8*crumb));
  left=max(left,.9*smoothstep(.3,.7,-n.z)*(1.-smoothstep(.42,.62,l.y))*smoothstep(.1,.3,.6*nook+.8*crumb+.3*clot));
  // the night's cover on a parked car
  float whole=smoothstep(.36,.56,n.y+.22*crumb+.12*clot),grow=smoothstep(1.-rest,1.35-rest,.35+.5*n.y+.8*crumb+.5*clot);
  float white=mix(left*(1.-rest),whole,max(rest*rest,grow*step(.02,rest)*rest));
  // powder on the tail and spray on the flanks: fine as flour, thickest low down and behind the wheels, wiped by the wind into soft streaks
  float fine=.35+.65*smoothstep(.3,.7,.45*c.g+.3*b.r+.25*a.b);
  float wake=smoothstep(1.35,2.,l.z)*smoothstep(.1,.6,n.z)*(1.-smoothstep(.22,.92,l.y+.3*clot));
  float behind=exp(-sq((l.z+.62)/.42))+smoothstep(1.45,1.8,l.z);
  float flank=smoothstep(.45,.8,abs(n.x))*(1.-smoothstep(.1,.6,l.y+.35*clot))*(.3+.7*min(1.,behind));
  float salt=(.82*wake+.7*flank)*fine*(1.-.75*glass)*(1.-.5*rest);
  white=max(white,.6*sat(salt*1.6-.5)*smoothstep(.5,.75,b.b+.3*wake)*step(l.y,.8)); // here and there a clot of it stays white
  white*=1.-hot;salt*=1.-hot;
  // The rim of the cover has a thickness: its slope, by the car's own metres
  float h=(.1*min(crust,.3)+.004*crumb*white)*(1.-rest)+(.06+.006*crumb)*white*rest;
  vec3 r1=cross(dy,n),r2=cross(n,dx);float q=dot(dx,r1);
  top=-(r1*dFdx(h)+r2*dFdy(h))/(abs(q)>1e-14?q:1e-14);top*=min(1.,1.2/max(length(top),1e-4));
  return vec2(white,salt);
}
`
// Where a side road meets this one the plough leaves its bank open: the eight mouths next to the car (x, z, how far from there the bank
// is gone), for the snow on the road itself (surface.js). The survey gives every point of a side road its distance from the main one.
const luoghi=[]
for(const s of real?.stubs??[]){
  const r=(s.w??3.4)/2+1.2,p=s.pts,n=luoghi.length
  for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],k=(4.4-a[3])/(b[3]-a[3]);if(k>=0&&k<=1)luoghi.push([a[0]+(b[0]-a[0])*k,a[2]+(b[2]-a[2])*k,r])}
  if(luoghi.length===n)for(const q of [p[0],p[p.length-1]])if(q&&q[3]>4.4&&q[3]<9)luoghi.push([q[0],q[2],r+(q[3]-4.4)*.6])
}
export const bocche={value:Array.from({length:8},()=>new Vector4(0,-1e6,1,0))}
const near=new Float64Array(8);let sx=1e9,sz=1e9
export function apri(x,z){
  if(!luoghi.length||(x-sx)**2+(z-sz)**2<60)return
  sx=x;sz=z;near.fill(1e12);const v=bocche.value
  for(const l of luoghi){
    const q=(l[0]-x)**2+(l[1]-z)**2;let i=7;if(q>=near[7])continue
    for(;i>0&&near[i-1]>q;i--){near[i]=near[i-1];v[i].copy(v[i-1])}
    near[i]=q;v[i].set(l[0],l[1],l[2],0)
  }
}
export const crestGLSL=f(CREST),footGLSL=f(FOOT),spanGLSL=f(SPAN)
// What the bank is lifted by, a foot high at most: nothing at the edge of the pavement.
// (Its back is long and flat. As steep as its face it was one narrow strip of the mesh, seen from the road nearly edge on: a bright line, straight as a wire.)
export const bankLift=/*glsl*/`.36*vBank*exp(-e*e/(e<0.?.3:1.1))*smoothstep(${f(PAVE-.05)},${f(PAVE+.25)},abs(uv.x))`
