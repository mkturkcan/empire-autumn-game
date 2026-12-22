// The wet road, the rings and the leaves of ?route=strada as they always were.
// In surface.js the lines of the real roads' own water stand between //<n and
// //>; for strada these take their place.
const before=[
`uniform sampler2D chip,weather,mirrorMap,botany;
`,
`// Start and finish stations of the current timed course.
uniform vec2 courseLine;
// Expanding capillary waves in the standing water, measured in metres.
// Cells carry independent phases and move the epicentre on every stroke.
vec2 rings(vec2 p,float t){
  vec2 id=floor(p);
  float phase=hash21(id)*12.584+t;
  float life=fract(phase);
  float r0=hash21(id+floor(phase)*5.97);
  vec2 center=vec2(r0,fract(133.71*r0))*.3+.35;
  vec2 q=fract(p)-center;
  float r=length(q);
  float x=(r-.34*life)*27.;
  float curve=sin(x*2.35)*max(0.,1.-abs(x*.318));
  float fade=(1.-smoothstep(.41,1.,life))*smoothstep(.0,.11,life);
  return q*inversesqrt(dot(q,q)+.001)*curve*fade;
`,
`  float puddle=smoothstep(.69,.79,level)*wet*step(.01,fill);
  // Soft shore: a dark, saturated band of soaked binder around each pool.
  float shore=smoothstep(.6,.7,level)*(1.-puddle)*wet*step(.01,fill);
  float pondDepth=smoothstep(.8,1.,level)*puddle;
  float moisture=wet*sat(.28+water*.56+fine*.06+laneWear*.035+.45*(.4-hS));
`,
`  base*=1.-.091*wear-.3*moisture-.12*puddle-.1*shore-.16*pondDepth;
`,
`  puddle*=1.-.8*lines;
`,
`    // Two staggered layers of real leaf shapes from the litter cell of the
    // botany atlas, rotated per patch and recoloured to the fall palette.
    float track=exp(-sq((abs(lane-1.97)-.82)/.3));
    float berm=smoothstep(3.25,4.05,lane);
    float chance=rainCloud*(.22+.6*smoothstep(2.8,3.95,lane)+.25*(1.-smoothstep(.2,.7,lane))+.5*puddle)*(1.-.7*track);
    chance=max(chance,(1.-rainCloud)*(.012+.62*berm*berm)*(.6+.8*top.g));
    for(int k=0;k<2;k++){
      vec2 lp=vec2(coord.x,d)*(k==0?1.35:1.9)+float(k)*vec2(.37,.61);
      vec2 lc=floor(lp);
      float h1=hash21(lc+.37+float(k)*7.),h2=hash21(lc+5.1),h3=hash21(lc+9.7);
      if(h1>chance)continue;
      float a=h2*6.2832;
      vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(fract(lp)-.5)*(.85+.4*h3)+.5;
      if(any(lessThan(q,vec2(.02)))||any(greaterThan(q,vec2(.98))))continue;
      vec4 leaf=texture2D(botany,vec2(.75,.25)+q*.25,-.5);
      float m=smoothstep(.35,.6,leaf.a)*(1.-smoothstep(28.,60.,dist))*(1.-smoothstep(.012,.04,paa));
      if(m<.01)continue;
      float L=dot(leaf.rgb,vec3(.3,.59,.11));
      vec3 hue=h3<.35?vec3(.55,.12,.04):h3<.7?vec3(.62,.3,.06):h3<.88?vec3(.58,.47,.1):vec3(.3,.18,.08);
      hue*=(.55+1.1*L)*(.8+.4*fract(h1*31.));
      // Dry leaves are paler and curl, with a shaded inner fold.
      hue=mix(hue,hue*vec3(1.25,1.2,1.15)*(.7+.5*smoothstep(.2,.8,q.x)),1.-rainCloud);
      base=mix(base,hue,m*.96);
`,
`  if(inside<.88&&dist<26.&&puddle>.02){
    // [pioggia] Wind shiver: cat's paws run across the pools in the gusts;
    // between them the water lies still and mirrors.
    vec2 wd=windGust.xy*windGust.z*clock*.11;
    vec4 ca=texture2D(fields,uv*.43-wd*.43);
    float paw=smoothstep(.45,.85,texture2D(fields,uv*.05-wd*.05).g+.4*windGust.w-.2);
    bump+=(ca.rg+.5*ca.ba-.75)*puddle*paw*min(1.,windGust.z*.12)*(1.-smoothstep(12.,26.,dist))*.5;
  }
  if(rain>.025&&inside<.88&&dist<24.&&puddle>.02){
    vec2 pulses=rings(uv*1.911,clock*2.37)+rings(uv*2.746-.318,clock*3.13)*.759;
    float strength=rain*puddle*(1.-inside)*(1.-smoothstep(6.,24.,dist));
    bump+=pulses*strength*.783;
    artificial+=vec3(.247,.279,.326)*abs(pulses.x+pulses.y)*strength;
  }
  vec3 nr=normalize(tanX*nS.x+tanY*nS.y+norm*max(nS.z,.2)+vec3(bump.x,0.,bump.y)*(.273-.208*puddle));
`,
``,
`  float lod=min(3.,footprint)+.29+rough*(2.33-.95*moisture);
  float distortion=mix(.061,.007,puddle)*(.4+.6*(1.-smoothstep(6.,150.,dist)));
  vec2 ripples=(top.rb-.5)*.0035+(grit.rg-.5)*.0011;
  uvRefl+=(bump*distortion+ripples*puddle)*vec2(.694,1.278);
`,
`  vec3 env;
  if(streaky>.04){
    float px=exp2(max(0.,lod-1.3*streaky))/float(textureSize(mirrorMap,0).y);
    float span=(.012+.05*rough)*streaky;
    env=textureGrad(mirrorMap,uvC,vec2(px,0.),vec2(0.,max(px,span))).rgb;
  }else env=textureLod(mirrorMap,uvC,lod).rgb;
  float valid=smoothstep(0.,.04,min(min(uvRefl.x,uvRefl.y),min(1.-uvRefl.x,1.-uvRefl.y)));
  // Grazing Fresnel on a continuous water film: the wet road ahead turns
  // into a long blurred mirror of the sky gap, trees and tail lamps.
  float reflectivity=(.036+fres*.43)*moisture+(.31+.36*fres)*puddle+.036*fres;
  reflectivity*=(1.-lines*.34)*smoothstep(0.,.135,damp);
  reflectivity*=valid*(1.-.61*shoulder*(1.-puddle))*(1.-smoothstep(110.+60.*moisture,240.+120.*moisture,dist));
`,
`  c+=artificial*(.21+moisture*.31+fine*.14);
  c*=ao;
`
]
export const fondoStrada=road=>road.replace(/^\/\/<(\d+)\r?\n[\s\S]*?^\/\/>\r?\n/gm,(m,k)=>before[k])
