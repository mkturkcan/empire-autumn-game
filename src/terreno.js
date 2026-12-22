// Scanned forest floor for the near ground (Poly Haven CC0, see scan.js):
// ten layers in three texture arrays, the two strongest per pixel blended
// by their own height maps, with a second rotated tiling to hide repeats and
// a short parallax march within ~20 m so leaves and stones have depth.
import {scanLayers} from './scan.js'
import {routeName,real} from './route.js'

// Bare rock where the real terrain is steep (cliffUniforms/cliffGLSL below):
// a primary and a secondary scan per regional geology, mixed by a slow mask.
// Catskill: flat-lying grey-brown sandstone in beds; Hudson Highlands:
// granite gneiss; Adirondacks: grey anorthosite with lichen.
const GEOLOGY={
  ny23a:[1,'rock_pitted_mossy','rock_wall_05'], // (cliff_side is cracked along its length: on a block it looked like planks)
  ny218:[0,'rock_04','rock_face_04'],
  whiteface:[2,'mossy_rock','rock_04'],
  ny86:[2,'rock_face_04','mossy_rock'],
  ny73:[2,'rock_face_04','mossy_rock'],
  ny9n:[0,'rock_04','rock_wall_02'],
}
// Linear means of each scan's albedo, brought to a common grey rock albedo
// with the geology's own tint (in cliffGLSL).
const FALLBACK=[0,'rock_face_04','rock_wall_02']
// Mean tangent-space slope of each normal map (rock_04 leans badly).
const NORBIAS={rock_04:[.19,.21],cliff_side:[0,-.07],rock_wall_05:[0,-.04],lichen_rock:[.02,.04]}
const ROCKMEAN={rock_pitted_mossy:.53,cliff_side:.2,rock_wall_05:.1,rock_face_04:.085,rock_04:.3,lichen_rock:.07,rock_wall_02:.1,mossy_rock:.145}
// Mean luminance of this road's two rock scans, linear (pendio.js).
const ROCKLUM={rock_pitted_mossy:.382,cliff_side:.117,rock_wall_05:.066,rock_face_04:.07,rock_04:.205,lichen_rock:.05,rock_wall_02:.077,mossy_rock:.145}
export const rockMean=(GEOLOGY[routeName]??FALLBACK).slice(1).map(id=>ROCKLUM[id])
export function cliffUniforms(u){
  const [kind,a,b]=GEOLOGY[routeName]??FALLBACK
  const ba=NORBIAS[a]??[0,0],bb=NORBIAS[b]??[0,0]
  u.cliffBias??={value:[ba[0],ba[1],bb[0],bb[1]]}
  u.cliffKind??={value:kind}
  u.cliffGain??={value:[.2/ROCKMEAN[a],.2/ROCKMEAN[b]]}
  u.ledgeBed??={value:LEDGE[kind]}
  return u
}

// Steep-face rock for the hill shader. n: the smooth surface normal. Returns
// the albedo (AO applied), the detail normal, height (0..1) and a cavity term.
// World triplanar (sharp blend, planes under 6% skipped), two scales of the
// primary scan plus the secondary by a slow mask so the faces never tile;
// beds, vertical joints and dark seep streaks drawn over it.
export const cliffGLSL=/*glsl*/`
uniform float cliffGain[2];
uniform float cliffKind;
uniform vec4 cliffBias;
void cliffPlane(vec2 uv,vec2 dx,vec2 dy,float layer,bool normal,inout vec4 c,inout vec4 a,inout vec3 t){
  c=textureGrad(groundMap,vec3(uv,layer+10.),dx,dy);
  a=textureGrad(groundArm,vec3(uv,layer+10.),dx,dy);
  t=vec3(0.,0.,1.);
  if(normal){
    t=textureGrad(groundNormal,vec3(uv,layer+10.),dx,dy).xyz*2.-1.;
    t.xy=(t.xy-(layer<.5?cliffBias.xy:cliffBias.zw))*.75;
  }
}
void cliffRock(vec3 P,vec3 dP,vec3 eP,vec3 n,float dist,out vec3 albedo,out vec3 nn,out float height,out float cavity){
  vec3 w=pow(abs(n),vec3(6.));w/=w.x+w.y+w.z;
  w=max(w-.14,0.);w/=w.x+w.y+w.z;
  vec3 s=sign(n+1e-4);
  // Slow masks: secondary scan and a macro tint, two scales.
  vec2 mq=P.xz+P.y*vec2(.37,-.29);
  vec4 m1=texture2D(fields,mq*.0071+.17),m2=texture2D(fields,mq*.031+.53);
  float second=smoothstep(.42,.62,m1.r*.65+m2.g*.35);
  float bScale=cliffKind>.5&&cliffKind<1.5?.24:.3;
  bool near=dist<35.;
  vec4 C=vec4(0.),A=vec4(0.);vec3 NN=vec3(0.);
  for(int i=0;i<3;i++){
    float wi=i==0?w.x:i==1?w.y:w.z;
    if(wi<=0.)continue;
    // X: (z,y), Y: (x,z), Z: (x,y); mirrored on the far side.
    vec2 uv=i==0?vec2(P.z*s.x,P.y):i==1?vec2(P.x,P.z*s.y):vec2(-P.x*s.z,P.y);
    vec2 ux=i==0?vec2(dP.z*s.x,dP.y):i==1?vec2(dP.x,dP.z*s.y):vec2(-dP.x*s.z,dP.y);
    vec2 uy=i==0?vec2(eP.z*s.x,eP.y):i==1?vec2(eP.x,eP.z*s.y):vec2(-eP.x*s.z,eP.y);
    vec4 c=vec4(0.),a=vec4(0.);vec3 t=vec3(0.,0.,1.);
    // Primary at 5 m, its colour mixed with a rotated 13 m copy by the slow
    // mask; the secondary scan where the other mask says (each only where
    // it shows).
    float k=.2;
    if(second<.98){
      cliffPlane(uv*k,ux*k,uy*k,0.,near,c,a,t);
      float far=smoothstep(.3,.7,m2.b)*.6;
      if(far>.05){
        mat2 R=mat2(.8,-.6,.6,.8);float k2=.077;
        c=mix(c,textureGrad(groundMap,vec3(R*uv*k2+.31,10.),R*ux*k2,R*uy*k2),far);
      }
      c*=cliffGain[0];
    }
    if(second>.02){
      vec4 c3,a3;vec3 t3;
      // Its own relief only where the primary is not drawn at all.
      cliffPlane(uv*bScale+.7,ux*bScale,uy*bScale,1.,near&&second>=.98,c3,a3,t3);
      c3*=cliffGain[1];
      // Height-blended: the higher surface wins at the seam.
      float hb=second>=.98?1.:sat((a3.b+second*1.2-a.b-(1.-second)*1.2)*3.+.5);
      c=mix(c,c3,hb);a=mix(a,a3,hb);if(second>=.98)t=t3;
    }
    // Whiteout blend into world space for this plane.
    vec3 wn=i==0?vec3(t.z*n.x,t.y+n.y,t.x*s.x+n.z):
            i==1?vec3(t.x+n.x,t.z*n.y,t.y*s.y+n.z):
                 vec3(-t.x*s.z+n.x,t.y+n.y,t.z*n.z);
    C+=c*wi;A+=a*wi;NN+=wn*wi;
  }
  // Regional tint: greyed scan colour, the geology's own hue.
  float l=dot(C.rgb,vec3(.3,.59,.11));
  vec3 hue=cliffKind<.5?vec3(1.02,.98,.95):cliffKind<1.5?vec3(1.,.97,.9):vec3(.97,.99,1.03);
  albedo=mix(vec3(l),C.rgb,cliffKind<1.5&&cliffKind>.5?.32:.22)*hue;
  albedo*=.78+.44*m1.g;
  albedo=mix(albedo,albedo*vec3(.9,.95,1.05),smoothstep(.5,.8,m2.r));
  nn=safeNorm(NN);
  height=A.b;
  cavity=A.r;
  albedo*=mix(1.,A.r,.85);
  if(groundReady<.5){nn=n;height=.5;cavity=1.;}
}
`

// Layer order; groundGain brings each scan to a common albedo (Poly Haven
// diffuse is dark: linear means from 0.06 to 0.24).
// Real routes: a moss floor with twigs for 3 and flat brown beech leaves
// for 7 (pendio.js).
export const GROUND=['forest_leaves_04','leaves_forest_ground','forest_ground_04',real?'forest_leaves_02':'brown_mud_leaves_01',
  'leaf_scattered_gravel','leafy_grass',real?'aerial_rocks_02':'winter_leaves',real?'dry_decay_leaves':'forest_floor','forest_leaves_03','snow_floor']
// 2 bare dirt, 3 damp moss and clover, 7 grey soil under fresh yellow and
// orange leaves (hardwoods), 8 needle duff (conifers), 9 snow cover.
const mean=real?[.144,.125,.109,.187,.059,.238,.13,.098,.046,.138]:[.142,.121,.110,.096,.058,.240,.095,.26,.05,.14]
const target=real?[.17,.16,.12,.15,.13,.2,.13,.135,.075,.62]:[.17,.17,.15,.12,.15,.2,.13,.17,.09,.62]

export function groundUniforms(u){
  // The two cliff scans ride in the same arrays (layers 10, 11): no more
  // samplers in the hill shader.
  const [,a,b]=GEOLOGY[routeName]??FALLBACK
  const set=scanLayers([...GROUND,a,b],2048,!!real) // pendio.js reads x and y of the normals only
  u.groundMap??={value:set.map}
  u.groundNormal??={value:set.normalMap}
  u.groundArm??={value:set.armMap}
  u.groundGain??={value:mean.map((m,i)=>target[i]/m)}
  u.groundReady??={value:0}
  set.ready.then(s=>{
    u.groundMap.value=s.map
    u.groundNormal.value=s.normalMap
    u.groundArm.value=s.armMap
    u.groundReady.value=s.map.image.width>1?1:0
  })
  return u
}

const groundScanFlat=/*glsl*/`
uniform highp sampler2DArray groundMap,groundNormal,groundArm;
uniform float groundGain[10];
uniform float groundReady;
// w: layer weights (any scale). Returns albedo (AO applied) in col, the
// perturbed normal in n, roughness and the blended height (0..1).
void groundScan(vec3 P,vec3 view,float dist,float w[10],inout vec3 col,inout vec3 n,out float rough,out float height){
  int a=0,b=1;
  for(int i=1;i<10;i++){
    if(w[i]>w[a]){b=a;a=i;}
    else if(i!=a&&(w[i]>w[b]||b==a))b=i;
  }
  float la=float(a),lb=float(b);
  vec2 q=P.xz*.5;
  vec2 dx=dFdx(q),dy=dFdy(q);
  // Parallax: march the strongest layer's height along the view ray.
  float pom=(1.-smoothstep(5.,8.,dist))*smoothstep(.8,.95,n.y)*groundReady;
  if(pom>.01){
    vec2 dir=-view.xz/max(view.y,.3)*(.035*.5)*pom;
    float level=1.,h=textureGrad(groundArm,vec3(q,la),dx,dy).b;
    vec2 uv=q;
    for(int i=0;i<5;i++){
      if(h>=level)break;
      level-=.2;
      uv+=dir*.2;
      h=textureGrad(groundArm,vec3(uv,la),dx,dy).b;
    }
    q=uv;
  }
  // Two tilings, the second rotated and scaled, mixed by a slow noise.
  vec2 q2=mat2(.8,-.6,.6,.8)*q*.73+vec2(.31,.17);
  vec2 dx2=mat2(.8,-.6,.6,.8)*dx*.73,dy2=mat2(.8,-.6,.6,.8)*dy*.73;
  // The second tiling only where a repeat could be read (near).
  float k=smoothstep(.38,.62,texture2D(fields,P.xz*.021+.4).g)*(1.-smoothstep(14.,20.,dist));
  vec4 cA=textureGrad(groundMap,vec3(q,la),dx,dy),rA=textureGrad(groundArm,vec3(q,la),dx,dy);
  vec3 nA=(dist<18.?textureGrad(groundNormal,vec3(q,la),dx,dy).xyz:vec3(.5,.5,1.));
  if(k>.01&&k<.99){
    cA=mix(cA,textureGrad(groundMap,vec3(q2,la),dx2,dy2),k);
    rA=mix(rA,textureGrad(groundArm,vec3(q2,la),dx2,dy2),k);
    nA=mix(nA,(dist<18.?textureGrad(groundNormal,vec3(q2,la),dx2,dy2).xyz:vec3(.5,.5,1.)),k);
  }else if(k>=.99){
    cA=textureGrad(groundMap,vec3(q2,la),dx2,dy2);rA=textureGrad(groundArm,vec3(q2,la),dx2,dy2);
    nA=(dist<18.?textureGrad(groundNormal,vec3(q2,la),dx2,dy2).xyz:vec3(.5,.5,1.));
  }
  // Height blend: the higher surface wins, with a short soft edge.
  float wa=w[a]/max(1e-4,w[a]+w[b]);
  vec4 cB=cA,rB=rA;vec3 nB=nA;
  if(wa<.92){
    cB=textureGrad(groundMap,vec3(q,lb),dx,dy);
    rB=textureGrad(groundArm,vec3(q,lb),dx,dy);
    nB=(dist<18.?textureGrad(groundNormal,vec3(q,lb),dx,dy).xyz:vec3(.5,.5,1.));
  }
  float hA=rA.b+wa*1.2,hB=rB.b+(1.-wa)*1.2;
  float top=max(hA,hB)-.18;
  float ba=max(hA-top,0.),bb=max(hB-top,0.);
  ba/=ba+bb+1e-4;
  vec3 albedo=mix(cB.rgb*groundGain[b],cA.rgb*groundGain[a],ba);
  albedo=mix(vec3(dot(albedo,vec3(.3,.59,.11))),albedo,.78);
  vec3 arm=mix(rB.rgb,rA.rgb,ba);
  vec3 nt=mix(nB,nA,ba)*2.-1.;
  vec3 d=vec3(nt.x,0.,nt.y);
  vec3 sn=safeNorm(n+(d-n*dot(d,n))*.9);
  float on=groundReady;
  col=mix(col,albedo*mix(1.,arm.r,.8),on);
  n=safeNorm(mix(n,sn,on));
  rough=mix(.9,arm.g,on);
  height=mix(.5,mix(rB.b,rA.b,ba),on);
}
`

// Bedrock ledges on the wooded slopes (real routes): the bedding crops out
// as broken horizontal bands, shared by the hill shader (where the riser
// face is drawn as rock) and the boulder placement (masso.js: talus piles
// just under each riser). One hash, the same in GLSL and JS, so the stones
// fall below the ledges they came from. Bed spacing per geology: thin
// Catskill sandstone courses, thick gneiss and anorthosite sheets.
const LEDGE={0:[7.5,.24],1:[4.2,.32],2:[9,.2]}
export const ledgeBed=LEDGE[(GEOLOGY[routeName]??FALLBACK)[0]]
const fr=x=>x-Math.floor(x)
function lh(x,y){
  let a=fr(x*.1031),b=fr(y*.1031),c=fr(x*.1031)
  const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33)
  a+=d;b+=d;c+=d
  return fr((a+b)*c)
}
export function vn(x,y){
  const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g)
  const a=lh(i,j),b=lh(i+1,j),c=lh(i,j+1),d=lh(i+1,j+1)
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
}
// x, y, z world metres -> [riser 0..1, talus zone 0..1] before the slope test.
export function ledgeAt(x,y,z){
  const [S,r]=ledgeBed
  const by=(y+(vn(x*.012,z*.012)-.5)*S*1.6)/S,f=fr(by),bed=Math.floor(by)
  const strike=Math.min(1,Math.max(0,(vn(x*.06+bed*7.31,z*.06-bed*3.17)-.4)/.2))
  const riser=f>1-r?1:0
  const below=f<=1-r?Math.max(0,1-((1-r)-f)/.45):0
  return [riser*strike,below*strike]
}
export const ledgeGLSL=/*glsl*/`
uniform vec2 ledgeBed;
float lh(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float lvn(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*(3.-2.*f);
  float a=lh(i),b=lh(i+vec2(1.,0.)),c=lh(i+vec2(0.,1.)),d=lh(i+1.);
  return a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y;}
// x: riser (rock face), y: talus/tread zone below it, z: position in the bed
// (0 bottom .. 1 top), w: strike mask.
vec4 ledgeAt(vec3 P){
  float S=ledgeBed.x,r=ledgeBed.y;
  float by=(P.y+(lvn(P.xz*.012)-.5)*S*1.6)/S,f=fract(by),bed=floor(by);
  float strike=sat((lvn(P.xz*.06+vec2(bed*7.31,-bed*3.17))-.4)/.2);
  float aa=fwidth(by)*1.5;
  float riser=smoothstep(1.-r-aa,1.-r+aa,f)*(1.-smoothstep(1.-aa,1.,f));
  float below=step(f,1.-r)*sat(1.-((1.-r)-f)/.45);
  return vec4(riser*strike,below*strike,f,strike);
}
`
export function ledgeUniforms(u){
  u.ledgeBed??={value:ledgeBed}
  return u
}

// Real routes: the same scans, triplanar on the steep banks so the leaves
// keep their size instead of smearing down the fall line. The level plane
// keeps the parallax; each side plane is sampled only where it shows.
const groundScanTri=/*glsl*/`
uniform highp sampler2DArray groundMap,groundNormal,groundArm;
uniform float groundGain[10];
uniform float groundReady;
void gsPlane(vec2 q,vec2 dx,vec2 dy,vec3 P,float dist,float la,float lb,int a,int b,float wa,out vec3 albedo,out vec3 arm,out vec2 nt,out float hgt){
  vec2 q2=mat2(.8,-.6,.6,.8)*q*.73+vec2(.31,.17);
  vec2 dx2=mat2(.8,-.6,.6,.8)*dx*.73,dy2=mat2(.8,-.6,.6,.8)*dy*.73;
  float k=smoothstep(.38,.62,texture2D(fields,P.xz*.021+.4).g)*(1.-smoothstep(14.,20.,dist));
  bool nn=dist<18.;
  vec4 cA=textureGrad(groundMap,vec3(q,la),dx,dy),rA=textureGrad(groundArm,vec3(q,la),dx,dy);
  vec3 nA=nn?textureGrad(groundNormal,vec3(q,la),dx,dy).xyz:vec3(.5,.5,1.);
  if(k>.01){
    vec4 c2=textureGrad(groundMap,vec3(q2,la),dx2,dy2),r2=textureGrad(groundArm,vec3(q2,la),dx2,dy2);
    vec3 n2=nn?textureGrad(groundNormal,vec3(q2,la),dx2,dy2).xyz:vec3(.5,.5,1.);
    cA=mix(cA,c2,k);rA=mix(rA,r2,k);nA=mix(nA,n2,k);
  }
  vec4 cB=cA,rB=rA;vec3 nB=nA;
  if(wa<.92){
    cB=textureGrad(groundMap,vec3(q,lb),dx,dy);
    rB=textureGrad(groundArm,vec3(q,lb),dx,dy);
    nB=nn?textureGrad(groundNormal,vec3(q,lb),dx,dy).xyz:vec3(.5,.5,1.);
  }
  float hA=rA.b+wa*1.2,hB=rB.b+(1.-wa)*1.2;
  float top=max(hA,hB)-.18;
  float ba=max(hA-top,0.),bb=max(hB-top,0.);
  ba/=ba+bb+1e-4;
  albedo=mix(cB.rgb*groundGain[b],cA.rgb*groundGain[a],ba);
  albedo=mix(vec3(dot(albedo,vec3(.3,.59,.11))),albedo,.78);
  arm=mix(rB.rgb,rA.rgb,ba);
  nt=mix(nB.xy,nA.xy,ba)*2.-1.;
  hgt=mix(rB.b,rA.b,ba);
}
void groundScan(vec3 P,vec3 view,float dist,float w[10],inout vec3 col,inout vec3 n,out float rough,out float height){
  int a=0,b=1;
  for(int i=1;i<10;i++){
    if(w[i]>w[a]){b=a;a=i;}
    else if(i!=a&&(w[i]>w[b]||b==a))b=i;
  }
  float la=float(a),lb=float(b);
  float wa=w[a]/max(1e-4,w[a]+w[b]);
  vec3 tw=pow(abs(n),vec3(5.));tw/=tw.x+tw.y+tw.z;
  // Biplanar: the level plane and the stronger side plane only, the side
  // planes only within 30 m (past that the scans are one mean colour).
  if(tw.x<tw.z*.5)tw.x=0.;else if(tw.z<tw.x*.5)tw.z=0.;
  tw=max(tw-.15,0.)*vec3(1.-smoothstep(20.,30.,dist),1.,1.-smoothstep(20.,30.,dist));if(tw.x+tw.y+tw.z<1e-3)tw=vec3(0.,1.,0.);tw/=tw.x+tw.y+tw.z;
  vec3 dPx=dFdx(P),dPy=dFdy(P);
  vec3 alb=vec3(0.),arm=vec3(0.),d=vec3(0.);float hg=0.;
  vec3 al;vec3 am;vec2 nt;float h;
  if(tw.y>0.){
    vec2 q=P.xz*.5,dx=dPx.xz*.5,dy=dPy.xz*.5;
    float pom=(1.-smoothstep(5.,8.,dist))*smoothstep(.8,.95,n.y)*groundReady;
    if(pom>.01){
      vec2 dir=-view.xz/max(view.y,.3)*(.035*.5)*pom;
      float level=1.,hh=textureGrad(groundArm,vec3(q,la),dx,dy).b;
      vec2 uv=q;
      for(int i=0;i<5;i++){
        if(hh>=level)break;
        level-=.2;uv+=dir*.2;
        hh=textureGrad(groundArm,vec3(uv,la),dx,dy).b;
      }
      q=uv;
    }
    gsPlane(q,dx,dy,P,dist,la,lb,a,b,wa,al,am,nt,h);
    alb+=al*tw.y;arm+=am*tw.y;d+=vec3(nt.x,0.,nt.y)*tw.y;hg+=h*tw.y;
  }
  if(tw.x>0.){
    gsPlane(vec2(P.z,P.y)*.5+.37,vec2(dPx.z,dPx.y)*.5,vec2(dPy.z,dPy.y)*.5,P,dist,la,lb,a,b,wa,al,am,nt,h);
    alb+=al*tw.x;arm+=am*tw.x;d+=vec3(0.,nt.y,nt.x)*tw.x;hg+=h*tw.x;
  }
  if(tw.z>0.){
    gsPlane(vec2(P.x,P.y)*.5+.71,vec2(dPx.x,dPx.y)*.5,vec2(dPy.x,dPy.y)*.5,P,dist,la,lb,a,b,wa,al,am,nt,h);
    alb+=al*tw.z;arm+=am*tw.z;d+=vec3(nt.x,nt.y,0.)*tw.z;hg+=h*tw.z;
  }
  vec3 sn=safeNorm(n+(d-n*dot(d,n))*.9);
  float on=groundReady;
  col=mix(col,alb*mix(1.,arm.r,.8),on);
  n=safeNorm(mix(n,sn,on));
  rough=mix(.9,arm.g,on);
  height=mix(.5,hg,on);
}
`
export const groundScanGLSL=real?groundScanTri:groundScanFlat

// Above the tree line (route.js alpine(y): 0 at treeline-110 m, 1 at the
// treeline): GLSL of a world y. No leaf litter up there.
export const altiGLSL=v=>real?.treeline?`smoothstep(${(real.treeline-110-real.datum).toFixed(1)},${(real.treeline-real.datum).toFixed(1)},${v})`:'0.'
