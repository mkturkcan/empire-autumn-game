// Roccia • road cuts, crags and boulders. Upstate geology in one field:
// the Catskill belt is flat-lying sandstone over thin red and grey shale
// partings, broken by vertical joints into stepped ledges; the Adirondack
// anorthosite and gneiss is massive, in thick sheets with wide joints and
// glacially rounded block edges. The near crags (falesia.js) are displaced
// by this field; every rock, near or far, takes its normal per pixel, so
// the ledges, partings and joint faces read the same at every distance.
import * as T from 'three'
import {common} from './light.js'
import {cragVertex,strataGLSL} from './falesia.js'
import {soilGLSL} from './soil-view.js'
import {alpineSurface} from './alpine.js'
import {scanTexture} from './scan.js'

// The ROCK path of the shared plant vertex shader (vegetation.js), kept
// here with the rest of the rock code. The CPU contract is unchanged.
const rockVertex=/*glsl*/`
attribute vec4 info;
varying vec3 P,N,Vcolor;
varying vec2 coord;
varying vec4 vMode;
varying float keep,bedrock;
uniform float passId,woodScale;
uniform vec3 playerPos;
void main(){
  coord=uv;
  vMode=info;
  Vcolor=instanceColor;
  vec3 p=position;
  vec3 q=instanceMatrix[3].xyz;
  mat3 m=mat3(instanceMatrix);
  // No stair facets on the coarse guide meshes (see the crag vertex).
  keep=0.;
  float span=instanceMatrix[0].w;
  if(span>1.){
    // Low stone clusters taper into a point below the soil.
    float grow=1.-smoothstep(.644*span,span,length(playerPos.xz-q.xz));
    if(grow<.0001){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
    p*=grow;
    coord=vec2(instanceMatrix[2].w,grow);
  }else if(span< -1.){
    // Lower a distant rock into the slope over its last visible metres.
    float edge=passId>.5?53.*woodScale:-span;
    float bury=smoothstep(.731*edge,edge,length(playerPos.xz-q.xz));
    if(bury>.999){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
    p.y-=bury*.98;
    p*=1.-bury;
  }
  // A sculpted replacement (falesia.js) draws this stone in the main view.
  if(instanceMatrix[1].w>.5&&passId<.5){
    gl_Position=vec4(3.,3.,3.,1.);
    return;
  }
  bedrock=smoothstep(1.8,3.,length(m[1]));
  vec3 local=m*p;
  vec3 scale=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  N=normalize(m*(normal/scale));
  P=q+local;
  gl_Position=projectionMatrix*(viewMatrix*vec4(P,1.));
}`
const varying=/*glsl*/`
varying vec3 P,N,Vcolor;
varying vec2 coord;
varying vec4 vMode;
varying float keep,bedrock;
`
const rockFrag=soilGLSL+alpineSurface+strataGLSL+/*glsl*/`
uniform sampler2D wallMap,wallNormal,wallArm,adkMap,adkNormal,adkArm,mossMap,mossNormal,mossArm;
uniform float damp;
// Biplanar projection (the two dominant world planes) with explicit
// gradients, so a branch-free blend of several scan sets keeps its mips.
struct Plane{vec2 a,b,ax,ay,bx,by;vec2 w;ivec3 ma,me;vec2 s;};
// Axis k, then its texture (u,v): side planes keep v on world up so the
// bedding in the scans stays horizontal.
ivec3 axes(int k){return k==0?ivec3(0,2,1):k==1?ivec3(1,0,2):ivec3(2,0,1);}
Plane planes(vec3 q,vec3 n){
  Plane p;
  vec3 an=abs(n),dx=dFdx(q),dy=dFdy(q);
  int kMax=an.x>an.y&&an.x>an.z?0:an.y>an.z?1:2;
  int kMin=an.x<an.y&&an.x<an.z?0:an.y<an.z?1:2;
  p.ma=axes(kMax);
  p.me=axes(kMin==kMax?(kMax+1)%3:3-kMax-kMin);
  p.s=vec2(n[p.ma.x]<0.?-1.:1.,n[p.me.x]<0.?-1.:1.);
  p.a=vec2(q[p.ma.y]*p.s.x,q[p.ma.z]);p.ax=vec2(dx[p.ma.y]*p.s.x,dx[p.ma.z]);p.ay=vec2(dy[p.ma.y]*p.s.x,dy[p.ma.z]);
  p.b=vec2(q[p.me.y]*p.s.y,q[p.me.z])+.37;p.bx=vec2(dx[p.me.y]*p.s.y,dx[p.me.z]);p.by=vec2(dy[p.me.y]*p.s.y,dy[p.me.z]);
  vec2 w=vec2(an[p.ma.x],an[p.me.x]);
  w=clamp((w-.5773)/(1.-.5773),0.,1.);
  w=w*w*w*w;
  p.w=w/(w.x+w.y+1e-5);
  return p;
}
vec4 bi(sampler2D t,Plane p){
  vec4 c=textureGrad(t,p.a,p.ax,p.ay);
  if(p.w.y>.004)c=c*p.w.x+textureGrad(t,p.b,p.bx,p.by)*p.w.y;
  return c;
}
// Tangent-space normal (OpenGL) to a world perturbation on each plane.
vec3 biNormal(sampler2D t,Plane p,vec3 n,float k){
  vec3 ta=textureGrad(t,p.a,p.ax,p.ay).xyz*2.-1.,tb=p.w.y>.004?textureGrad(t,p.b,p.bx,p.by).xyz*2.-1.:vec3(0.);
  vec3 d=vec3(0.);
  d[p.ma.y]+=ta.x*p.s.x*p.w.x;d[p.ma.z]+=ta.y*p.w.x;
  d[p.me.y]+=tb.x*p.s.y*p.w.y;d[p.me.z]+=tb.y*p.w.y;
  return safeNorm(n+(d-n*dot(d,n))*k);
}
void main(){
  vec3 Vtint=mix(vec3(dot(Vcolor,vec3(.333))),Vcolor,.25);
  vec3 n=safeNorm(N);
  // The ledge geometry carries the bedding; snap ledge facets hard.
  vec3 facet=safeNorm(cross(dFdx(P),dFdy(P)));
  if(dot(facet,n)<0.)facet=-facet;
  if(passId<.5)n=safeNorm(mix(n,facet,smoothstep(.93,.75,dot(facet,n))*keep));
  float sh=surfaceLight(passId>.5?P:P+n*(.02+.04*(1.-dot(n,sun))),n); // (once: in snow it was asked for twice, and in mirrors in a third place, each with the whole reading of the sun maps)
  float alpine=highPass(P);
  float cat=catskillBelt(P);
  if(passId>.5){
    // Shadow, mirror and probe passes: one plane of the wall scan's mip tail.
    vec3 wc=mix(texture2D(adkMap,P.xz*.05).rgb*5.2,texture2D(wallMap,P.xy*.05).rgb*3.6,cat);
    wc=mix(vec3(dot(wc,vec3(.3,.59,.11))),wc,.45);
    vec3 rock=mix(wc,vec3(.1,.13,.06),smoothstep(.55,.85,n.y)*forest*.6);
    rock*=sat(.131+.95*vMode.y)*vMode.z;
    if(alpine>.04)rock=mix(rock,firn(.5,.52),snowDepth(P,n,alpine,.5,.054));
    rock*=ambientLight(n,P)+keyLight*(sat(dot(n,sun))+.071)*sh;
    gl_FragColor=vec4(aerial(rock*Vtint,P),1.);
    return;
  }
  vec3 view=safeNorm(cameraPosition-P);
  float dist=length(P-cameraPosition);
  vec4 foot=groundContact(P);
  float wall=length(n.xz);

  // Scanned rock: ~3.2 m a tile on the faces, plus a 4x larger tile that
  // only modulates the colour so the repeat never lines up.
  vec3 q=P*.31;
  Plane pl=planes(q,n);
  // The belts are kilometres wide: sample the one set that applies.
  vec4 cA,aA,cB,aB;vec3 nWall,nAdk;
  if(cat>.5){cA=bi(wallMap,pl);aA=bi(wallArm,pl);nWall=biNormal(wallNormal,pl,n,1.1);cB=cA;aB=aA;nAdk=nWall;cat=1.;}
  else{cB=bi(adkMap,pl);aB=bi(adkArm,pl);nAdk=biNormal(adkNormal,pl,n,1.1);cA=cB;aA=aB;nWall=nAdk;cat=0.;}
  // Poly Haven albedo is dark (linear mean ~0.07 for these two); bring
  // both to ~0.24, typical of weathered sandstone and anorthosite.
  vec3 albedo=min(vec3(.9),mix(cB.rgb*5.2,cA.rgb*3.6,cat));
  vec3 arm=mix(aB.rgb,aA.rgb,cat);
  vec3 nr=safeNorm(mix(nAdk,nWall,cat));
  albedo*=.8+.4*texture2D(fields,P.xz*.023+P.y*.017).r;
  // Grade the scans to the local rock: Catskill grey-brown sandstone and
  // shale (cliff scans run warm), Adirondack blue-grey anorthosite.
  float lum=dot(albedo,vec3(.3,.59,.11));
  albedo=mix(vec3(lum),albedo,mix(.3,.55,cat))*mix(vec3(.94,.98,1.05),vec3(1.02,1.,.95),cat);
  // Each block its own shade.
  albedo*=.88+.24*rockHash(floor(Vcolor.rg*97.)+floor(P.xz*.11));

  // Moss and lichen: on tops, in the shade and on the uphill shoulders,
  // height-blended so it fills the scan's low ground first.
  float height=lum*1.6+arm.r*.4-.6;
  float shade=1.-sat(dot(n,sun)+.25);
  float m0=smoothstep(.35,.85,n.y)*(.55+.45*forest)+.25*shade*forest+.2*(1.-smoothstep(.0,.5,foot.x))*foot.w;
  m0*=(1.-.85*alpine)*(1.-.6*snowCover);
  float clump=texture2D(fields,P.xz*.37+P.y*vec2(.21,-.13)).a;
  float mask=smoothstep(.0,.18,m0+.5*(clump-.5)-.5-height*.35+.3);
  if(mask>.003){
    vec4 cm=bi(mossMap,pl),am=bi(mossArm,pl);
    vec3 nm=biNormal(mossNormal,pl,n,1.);
    albedo=mix(albedo,cm.rgb*vec3(.85,.95,.8),mask);
    arm=mix(arm,am.rgb,mask);
    nr=safeNorm(mix(nr,nm,mask));
  }

  // Wet seeps below the joints of the cut.
  vec2 seepUV=vec2(dot(P.xz,vec2(.71,.71))*.31+.05*P.y,P.y*.011);
  float seep=smoothstep(.62,.76,texture2D(fields,seepUV).g)*wall*(.45+.55*forest)*(1.-mask);
  float wet=sat(damp*(.6+.4*(1.-arm.g))+.51*coord.x+seep*.7);
  albedo=mix(albedo,albedo*vec3(.36,.38,.35),seep*.7);
  albedo*=mix(vec3(1.),vec3(.5,.49,.47),damp*(1.-seep)); // rain fills the pores: wet stone is half as light

  // Fines and humus at the foot, litter silted against the uphill side.
  vec3 shale=mossAndGravel(vec3(.172,.156,.121),vec3(.328,.302,.273),P,lum,clump,.5,forest*.5+.3*mask);
  float growth=(1.-smoothstep(.04,.35,foot.x))*foot.w;
  albedo=mix(albedo,shale,growth*.55*(1.-.7*alpine));
  float litter=foot.w*smoothstep(.3,.7,n.y)*(1.-smoothstep(.04,.22,foot.x))*forest*(1.-snowCover);
  albedo=mix(albedo,vec3(.2,.14,.08)*(.8+.4*clump),litter*.7);
  float snow=snowField(P,n,alpine,lum,.054,.6*clump+.4*lum);
  vec3 col=mix(albedo*(1.-.263*snow),firn(lum,sh),snow);
  nr=safeNorm(mix(nr,n,snow*.7+litter*.5));

  // Lighting: scanned AO and roughness drive diffuse and the wet lobe.
  float diff=sat(dot(nr,sun))*smoothstep(-.216,.056,dot(n,sun));
  float rough=mix(arm.g,.25,wet*.8);
  float spec=pow(sat(dot(nr,safeNorm(sun+view))),mix(60.,8.,rough));
  float occlusion=mix(sat(.131+.95*vMode.y),.951,snow*.391)*mix(1.,arm.r,.85);
  occlusion*=1.-growth*.12;
  col*=1.-coord.x*(.129+.164*(1.-smoothstep(.108,.873,vMode.w)));
  col*=(ambientLight(nr,P)+keyLight*(diff+.073)*sh)*occlusion;
  float sheen=pow(1.-sat(dot(view,nr)),3.)*.081+.032;
  col+=keyLight*spec*sh*(.04+.5*wet)*(1.-rough*.8)*(1.-.844*snow);
  col+=bounce*sheen*wet*(.579+.74*sh)*(.75+.4*nr.y)*(1.-.6*forest)*occlusion; // (under the trees it mirrors leaves, not the open sky)
  gl_FragColor=vec4(aerial(col*Vtint*vMode.z,P),1.);
}
`
// shared: the plant material uniforms (vegetation.js plantMaterials), so the
// rock vertex reads the same woodScale the vegetation update writes.
export function rockMaterials(shared){
  // Catskill cuts: rock_wall_05 (thin-bedded); Adirondack: rock_face_04
  // (massive, jointed); tops and shade: mossy_rock. Poly Haven CC0 scans.
  const cut=scanTexture('rock_wall_05'),adk=scanTexture('rock_face_04'),moss=scanTexture('mossy_rock')
  const conf={side:T.DoubleSide,uniforms:{...shared,
    wallMap:{value:cut.map},wallNormal:{value:cut.normalMap},wallArm:{value:cut.armMap},
    adkMap:{value:adk.map},adkNormal:{value:adk.normalMap},adkArm:{value:adk.armMap},
    mossMap:{value:moss.map},mossNormal:{value:moss.normalMap},mossArm:{value:moss.armMap}}}
  return {
    escarpmentDepth:new T.ShaderMaterial({...conf,colorWrite:false,vertexShader:cragVertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}'}),
    crag:new T.ShaderMaterial({...conf,vertexShader:cragVertex,fragmentShader:common+varying+rockFrag}),
    rock:new T.ShaderMaterial({...conf,vertexShader:rockVertex,fragmentShader:common+varying+rockFrag})
  }
}
