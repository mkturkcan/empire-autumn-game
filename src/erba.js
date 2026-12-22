// Erba • GPU grass for the real routes. Nothing is stored per blade: the
// view is tiled into world-aligned patches (2 m near, 6 m mid, 16 m far),
// a patch list is culled on the CPU each frame and every blade is grown in
// the vertex shader from a hash of its patch cell and instance index.
// Clumps of blades share a root and lean outward from it.
//   ground: the rendered verge and road meshes themselves, captured from
//     above into float maps (height, distance from the centreline, normal)
//     plus a mask of buildings, drives and water, so a blade stands exactly
//     on the surface it grows from and never on pavement, gravel or a roof;
//   habitat: mapped land cover (light.js coverMap, exact cells, warped) ->
//     mown lawn, roadside verge, hay meadow, wet sedge and cattail, woodland
//     sedge in light gaps, alpine tussocks above the Whiteface tree line;
//   wind: windField (direction, strength, gustiness), shared uniform; gust
//     fronts are a noise field advected downwind, so waves roll across a
//     meadow; flutter at the tips; cars push blades aside as they pass;
//   light: wrapped diffuse blended toward the ground normal, transmission and
//     a forward rim toward a low sun, a sheen along the blade, canopy self
//     shadow and AO from root to tip, wet darkening, snow on the tips.
// Main view only (layer 7): no shadow, mirror or probe cost.
import * as T from 'three'
import {common} from './light.js'
import {altiGLSL} from './terreno.js'
import {real} from './route.js'
import {loadPrato} from './prato.js'

// Quality tiers (fidelity.js labels): blades per patch scale, range scale.
const TIERS={Low:[.2,.6],Auto:[.45,.85],Medium:[.35,.75],High:[.5,.9],'X-High':[.65,1],Ultra:[.8,1],Cinematic:[1,1.1]}
// Per LOD: patch size (m), blades per patch at full quality, blades per
// clump, width scale, patch capacity.
const LODS=[[2,2048,16,1,260],[6,2048,8,2.2,520],[16,1536,1,5,400]]

// Blade templates: rows across the blade (x -1..1) at heights t, then a tip.
function template(rows){
  const pos=[],idx=[]
  rows.forEach(t=>pos.push(-1,t,0,1,t,0))
  pos.push(0,1,0)
  for(let r=0;r<rows.length-1;r++){const a=r*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
  const a=(rows.length-1)*2;idx.push(a,a+1,a+2)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(idx)
  return g
}

export const windGLSL=/*glsl*/`
uniform vec4 windField;
// Wind at a world point: xz the push (m/s-ish units), y the gust 0..1.
vec3 windAt(vec2 p){
  vec2 wd=windField.xy;
  vec2 q=p-wd*clock*6.5;
  float g1=textureLod(fields,q*.0085+vec2(.31,.17),0.).r;
  float g2=textureLod(fields,vec2(q.x*.027-q.y*.011,q.y*.027+q.x*.011)+.73,0.).g;
  float gust=smoothstep(.32,.82,.62*g1+.38*g2);
  float s=windField.z*(.28+windField.w*gust);
  return vec3(wd.x*s,gust,wd.y*s);
}
`

const vertex=common+windGLSL+/*glsl*/`
attribute vec4 tile;
uniform sampler2D erbaNear,erbaFar,erbaNearMask,erbaFarMask,soilMap;
uniform mat4 erbaNearVP,erbaFarVP;
uniform vec4 soilFrame;
uniform vec4 erbaLod;
uniform vec4 erbaRange;
uniform vec4 erbaReach;
uniform vec4 erbaWake;
uniform vec4 cars[6];
uniform vec3 axes[6];
uniform float damp,rain;
varying vec3 vP,vN,vAmb;
varying vec4 vCol,vInfo;
varying vec2 vMat;
uvec3 pcg3(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return v;
}
vec3 u01(uvec3 h){return vec3(h)*(1./4294967296.);}
// Exact land-cover cell (no filtering across class codes).
vec4 coverCell(vec2 xz){
  if(coverRect.w<.5)return vec4(1.,0.,0.,0.);
  vec2 t=(xz-coverRect.xy)/coverRect.z;
  if(t.x<0.||t.y<0.||t.x>=coverSize.x||t.y>=coverSize.y)return vec4(.8,0.,0.,0.);
  return texelFetch(coverMap,ivec2(t),0);
}
// Captured ground: y, distance from the road centreline, normal; masks
// r building/drive, g water; b: blurred building, a: blurred water.
bool groundAt(vec2 xz,out float y,out float lat,out vec3 n,out vec4 mask){
  vec4 c=erbaNearVP*vec4(xz.x,0.,xz.y,1.);
  vec2 uv=c.xy*.5+.5;
  vec4 g;
  vec4 f=erbaFarVP*vec4(xz.x,0.,xz.y,1.);
  vec2 fv=f.xy*.5+.5;
  if(max(abs(fv.x-.5),abs(fv.y-.5))>.497)return false;
  vec4 blur=textureLod(erbaFarMask,fv,2.5);
  if(max(abs(uv.x-.5),abs(uv.y-.5))<.47){
    g=textureLod(erbaNear,uv,0.);
    mask=textureLod(erbaNearMask,uv,0.);
  }else{
    g=textureLod(erbaFar,fv,0.);
    mask=textureLod(erbaFarMask,fv,0.);
  }
  mask.g=max(mask.g,mask.b); // mountain brooks: no blades, and no reeds
  mask.ba=blur.rg;
  if(g.b<3.97)return false;
  y=g.r;lat=g.g;n=vec3(g.b-5.,0.,g.a);
  n.y=sqrt(max(.0001,1.-n.x*n.x-n.z*n.z));
  return true;
}
vec2 soilCover(vec2 xz){
  vec2 t=xz*soilFrame.z-soilFrame.xy;
  if(t.x<1.||t.y<1.||t.x>430.||t.y>430.)return vec2(0.);
  return textureLod(soilMap,(t+.5)*soilFrame.w,0.).ba;
}
void cull(){gl_Position=vec4(3.,3.,3.,1.);vP=vec3(0.);vN=vec3(0.,1.,0.);vAmb=vec3(0.);vCol=vec4(0.);vInfo=vec4(0.);vMat=vec2(0.);}
// Push away from a car (capsule along its axis) with a slowly closing wake.
vec2 wake(vec2 r,vec2 cp,vec2 ax,float speed,float trail){
  vec2 d=r-cp;
  float along=dot(d,ax);
  float a=clamp(along,-2.2-trail,2.2);
  vec2 off=d-ax*a;
  float q=length(off);
  float k=1.-smoothstep(.95,1.9+.025*speed,q);
  k*=along< -2.2?exp((along+2.2)/max(.5,.45*trail)):1.;
  return off/max(q,.05)*k;
}
void main(){
  int NB=int(erbaLod.x),K=int(erbaLod.y);
  int id=gl_InstanceID-(gl_InstanceID/NB)*NB;
  int clump=id/K,j=id-clump*K;
  float size=tile.z;
  ivec2 cell=ivec2(floor(tile.xy/size+.5));
  uvec3 hc=pcg3(uvec3(uint(cell.x+32768),uint(cell.y+32768),uint(clump)+uint(tile.w)*65536u));
  vec3 rc=u01(hc);
  uvec3 hd=pcg3(hc.zxy^uvec3(0x9e3779b9u));
  vec3 rd=u01(hd);
  vec2 root=tile.xy+rc.xy*size;
  float dist=length(root-cameraPosition.xz);
  // LOD partition: the coarser level takes over by whole clumps.
  #if LOD==0
  float w=1.-smoothstep(erbaRange.x,erbaRange.y,dist);
  #elif LOD==1
  float w=smoothstep(erbaRange.x,erbaRange.y,dist)*(1.-smoothstep(erbaRange.z,erbaRange.w,dist));
  #else
  float w=smoothstep(erbaRange.z,erbaRange.w,dist)*(1.-smoothstep(erbaReach.x,erbaReach.y,dist));
  #endif
  if(rc.z>=w){cull();return;}
  float gy,lat;vec3 gn;vec4 mask;
  if(!groundAt(root,gy,lat,gn,mask)){cull();return;}
  // Habitat. Warp the cell lookup so the 10 m cover grid never shows.
  vec4 nz=textureLod(fields,root*.043+vec2(.21,.67),0.);
  vec4 nz2=textureLod(fields,root*.011+vec2(.57,.13),0.);
  vec4 cv=coverCell(root+(nz.rg-.5)*9.);
  float alt=${altiGLSL('gy')};
  float wood=cv.r,field=cv.b,rockc=cv.a;
  bool isLawn=cv.g>.9,isPaved=cv.g>.2&&cv.g<.4,isWet=field>.6&&field<.8,isField=field>.9,isRock=rockc>.9,isAlpine=rockc>.6&&rockc<.8&&!isPaved;
  // NLCD "developed, open" paints a lawn strip along every road; in a
  // wooded stretch that strip is woodland to the verge, except the yards.
  float yard=smoothstep(.04,.2,mask.b);
  float lawn=isLawn?max(1.-forest,yard):0.;
  if(isLawn)wood=max(wood,forest*.9*(1.-yard));
  if(isPaved)lawn=.6*yard;
  float edge=lat-4.95+.7*(nz.b-.5);
  float verge=smoothstep(0.,.6,edge);
  float mown=1.-smoothstep(1.2,2.6,edge+.8*(nz.a-.5));
  float gap=smoothstep(.5,.66,nz2.r+.25*(nz.g-.5));
  float conifer=smoothstep(.55,.72,textureLod(fields,root*.013+.7,0.).b);
  float shore=smoothstep(.02,.25,mask.a);
  // Class weights.
  float meadow=(isField?1.:0.)*(1.-lawn)*smoothstep(1.,3.5,edge);
  float wet=(isWet?1.:0.)*(1.-lawn);
  wet=max(wet,shore*(1.-lawn)*(1.-mask.g));
  // A mown, sunny verge runs along every road, woods or not.
  float roadside=1.-smoothstep(3.,6.5,edge+1.5*(nz.r-.5));
  float woods=smoothstep(.75,.9,wood)*(1.-lawn)*(1.-meadow)*(1.-wet)*(1.-roadside);
  float alpine=alt*(1.-lawn);
  // Density of clumps (0..1).
  float dens=mix(.85,1.,lawn);
  dens*=mix(1.,(.08+.55*gap)*(1.-.85*conifer),woods);
  dens*=isRock?.06:1.;
  dens*=isPaved?max(.25,yard):1.;
  dens*=mix(1.,.75*smoothstep(.45,.6,nz2.g+.3*(nz.r-.5))+.1,alpine);
  dens*=verge*(1.-step(.15,mask.r))*(1.-step(.3,mask.g));
  dens*=smoothstep(.68,.8,gn.y);
  vec2 sc=soilCover(root);
  dens*=(1.-smoothstep(.15,.4,sc.x))*(1.-smoothstep(.18,.32,sc.y));
  // Bare and thin patches in the open.
  dens*=1.-.55*smoothstep(.62,.78,nz2.b)*(1.-lawn);
  dens*=erbaReach.z;
  // Lawn blades are sub-pixel beyond ~30 m: the ground carries them.
  #if LOD>0
  dens*=1.-lawn*smoothstep(18.,30.,dist);
  #endif
  if(rd.x>=dens){cull();return;}
  // Height (m) and width of the clump's blades.
  float hv=rd.y;
  float hVerge=mix(mix(.16,.42,hv),mix(.07,.16,hv),mown);
  float hMeadow=mix(.38,.88,hv*hv*.5+hv*.5);
  float hWet=mix(.45,.95,hv);
  float hWood=mix(.14,.32,hv);
  float hAlp=mix(.12,.32,hv);
  float hLawn=mix(.04,.075,hv);
  float h=hVerge;
  h=mix(h,hMeadow,meadow);h=mix(h,hWood,woods);h=mix(h,hWet,wet);h=mix(h,hAlp,alpine);h=mix(h,hLawn,lawn);
  // Flattened patches and stands of uneven height.
  float flatP=smoothstep(.7,.8,nz2.a)*(1.-lawn)*(.5+.5*meadow);
  h*=mix(.75,1.2,nz.g)*(1.-.35*flatP);
  float clumpR=mix(.055,.075,meadow);
  clumpR=mix(clumpR,.1,wet);clumpR=mix(clumpR,.13,alpine);clumpR=mix(clumpR,.025,lawn);
  // Blades of this clump.
  uvec3 hb=pcg3(hc^uvec3(uint(j)*0x632be5abu,uint(j)*0x85157af5u,uint(j)+1u));
  vec3 rb=u01(hb);
  vec3 rb2=u01(pcg3(hb.yzx));
  float bladeFrac=mix(.65,1.,lawn)*mix(1.,.5,woods);
  if(K>1&&rb.x>bladeFrac){cull();return;}
  float ang=rb.y*6.2832;
  vec2 radial=vec2(cos(ang),sin(ang));
  vec2 off=radial*clumpR*sqrt(rb.z);
  #if LOD==2
  off=vec2(0.);
  #endif
  vec2 p=root+off;
  float y0=gy-(gn.x*off.x+gn.z*off.y)/gn.y-.015;
  float hb1=h*mix(.62,1.12,rb2.x);
  // Seed culms (timothy, orchardgrass) in meadows and verges, cattail on
  // the wet margins: a narrow stem and a spindle head.
  float culm=step(rb2.y,(.07+.14*meadow)*(1.-lawn)*(1.-woods)*(1.-alpine)*(1.-mown*.7));
  float cattail=step(rb2.y,.22*wet*shore);
  if(cattail>.5)culm=0.;
  if(culm>.5)hb1*=1.25;
  if(cattail>.5)hb1=mix(1.3,1.9,rb2.z);
  // Snow: short grass is buried; tall grass bows under the load.
  float snowDepth=.13*snowCover;
  if(snowCover>.01&&hb1<snowDepth+.05){cull();return;}
  hb1*=1.-.18*snowCover;
  // Final LOD: blades settle into the ground colour.
  #if LOD==2
  hb1*=1.-.55*smoothstep(erbaReach.x,erbaReach.y,dist);
  #endif
  float W=mix(.0032,.0048,rb2.z);
  W=mix(W,.0075,wet);W=mix(W,.0026,lawn);W=mix(W,.0028,woods);W=mix(W,.0024,alpine);
  if(cattail>.5)W=.012;
  W*=erbaLod.w;
  // Never thinner than ~0.7 pixel: widen and drop blades to keep coverage.
  float px=dist*erbaReach.w;
  float We=max(W,.7*px);
  if(rd.z*We>W*1.02){cull();return;}
  W=We;
  // Orientation: random, or striped by the mower on lawns.
  float yaw=rb.y*6.2832+rb2.x*1.3;
  vec2 lean=radial*mix(.25,.55,rb.z);
  if(lawn>.5){
    float lot=textureLod(fields,root*.0035+.13,0.).r*6.2832;
    vec2 sd=vec2(cos(lot),sin(lot));
    float stripe=sin(dot(root,sd)*3.1416/.95)>0.?1.:-1.;
    lean=mix(lean,sd.yx*vec2(-1.,1.)*stripe*.45,.8);
  }
  lean=mix(lean,normalize(nz.rg-.5+.001)*.95,flatP);
  lean=mix(lean,lean*1.4+radial*.25,woods);
  lean*=1.+.6*snowCover;
  #if LOD==2
  vec2 toEye=normalize(cameraPosition.xz-p+.001);
  yaw=atan(toEye.y,toEye.x)+1.5708+(rb2.x-.5)*.5;
  #endif
  // Wind: gust fronts, per-blade phase and stiffness, flutter at the tip.
  vec3 wv=windAt(p);
  float stiff=mix(.6,1.3,rb2.z)*(lawn>.5?3.5:1.)*(cattail>.5?2.2:1.);
  vec2 bend=wv.xz/stiff;
  float ph=rb.z*6.2832+dot(p,vec2(.9,.7));
  float sway=sin(clock*(1.6+.8*rb2.x)+ph+wv.y*2.)*(.25+.5*wv.y)*windField.z;
  bend+=windField.xy*sway*.35/stiff+vec2(-windField.y,windField.x)*sin(clock*2.3+ph*1.7)*.12*windField.z/stiff;
  // Cars: the player and the traffic push the grass aside.
  vec2 push=wake(p,playerPos.xz,playerDir.xz,erbaWake.z,2.+.28*erbaWake.z)*(.35+.65*min(1.,erbaWake.z/14.));
  for(int i=0;i<6;i++){
    if(cars[i].x>9000.)continue;
    push+=wake(p,cars[i].xz,axes[i].xz,15.,4.)*.8;
  }
  float t=position.y,side=position.x;
  vec2 B=(lean+bend*.55+push*1.2)*hb1;
  float bl=length(B);
  if(bl>.85*hb1)B*=.85*hb1/bl;
  float flutter=sin(clock*(7.+5.*rb.x)+ph*3.)*.035*hb1*(.3+wv.y)*windField.z;
  B+=vec2(-sin(yaw),cos(yaw))*flutter;
  float drop=hb1-sqrt(max(hb1*hb1-dot(B,B),.04*hb1*hb1));
  vec3 S=vec3(cos(yaw+rb.x*.8*t),0.,sin(yaw+rb.x*.8*t));
  // Width profile: tapered blade, or a stem with a spindle head.
  float wt=W*(1.-.82*pow(t,1.6));
  if(culm>.5)wt=W*(t<.65?.45:t<.9?1.7:0.);
  if(cattail>.5)wt=W*(t<.5?.45:t<.9?2.4:.3);
  vec3 axis=vec3(B.x*t*t,hb1*t-drop*t*t,B.y*t*t);
  vec3 tang=normalize(vec3(2.*B.x*t,hb1-2.*drop*t,2.*B.y*t));
  vec3 F=normalize(cross(S,tang));
  vec3 P=vec3(p.x,y0,p.y)+axis+S*wt*side-F*abs(side)*wt*.35;
  vP=P;
  vN=normalize(F+S*side*.6);
  // Colour: October. Late green at the base, cured tan and gold above.
  float hue=rc.x*.6+rb2.y*.4;
  vec3 base=vec3(.075,.09,.035);
  vec3 tip=mix(vec3(.4,.34,.19),vec3(.56,.47,.29),hue);
  tip=mix(tip,vec3(.2,.24,.09),.35*smoothstep(.55,.75,nz.a+.2*rb2.z)*(1.-meadow*.6));
  vec3 mtip=mix(vec3(.5,.41,.22),vec3(.64,.53,.31),hue);
  mtip=mix(mtip,vec3(.46,.28,.15),.5*smoothstep(.62,.8,nz2.g));
  tip=mix(tip,mtip,meadow);
  tip=mix(tip,mix(vec3(.36,.32,.16),vec3(.44,.38,.2),hue),wet);
  tip=mix(tip,mix(vec3(.38,.36,.19),vec3(.47,.42,.25),hue),woods);
  tip=mix(tip,mix(vec3(.46,.29,.13),vec3(.58,.45,.22),hue),alpine);
  vec3 lt=mix(vec3(.13,.18,.055),vec3(.2,.25,.085),hue);
  lt=mix(lt,vec3(.1,.17,.07),.6*smoothstep(.6,.72,nz.b));
  tip=mix(tip,lt,lawn);
  base=mix(base,vec3(.06,.1,.035),lawn);
  // Mown verge keeps more green.
  tip=mix(tip,mix(tip,vec3(.22,.25,.1),.45),mown*(1.-lawn)*(1.-woods));
  vec3 col=mix(base,tip,smoothstep(0.,.75,t));
  if(culm>.5&&t>.62)col=mix(vec3(.52,.46,.32),vec3(.62,.55,.4),hue);
  if(cattail>.5&&t>.48&&t<.92)col=vec3(.2,.12,.06);
  col*=mix(.85,1.15,rb.z);
  col*=1.-.28*damp;
  vCol=vec4(col,t);
  // Inside a dense stand the lower blades see little sky or sun.
  float stand=sat(dens*hb1*1.6+.2*meadow);
  float ao=mix(mix(.62,.3,stand),1.,pow(t,.8));
  float pen=mix(mix(.7,.25,stand),1.,t*t);
  vInfo=vec4(ao,pen,mix(.6,1.,meadow)*(1.-.4*lawn),0.);
  vMat=vec2(mix(.55,.8,1.-lawn)*(cattail>.5?.3:1.),snowCover*smoothstep(.35,.9,t)*smoothstep(.04,.3,hb1));
  vec3 ns=normalize(mix(vN,vec3(0.,1.,0.),.45));
  vAmb=ambientLight(ns,P);
  #if LOD>0
  shadeLite=true;
  {
    // Per-vertex sun: near map, else the far cascade; baked ridges, clouds.
    vec3 q=P+sun*.5+vec3(0.,.15,0.);
#ifdef RULLO
    float lit=mappe(q);
#else
    vec3 here=(shadeVP*vec4(q,1.)).xyz*.5+.5;
    float g=max(abs(here.x-.5),abs(here.y-.5));
    float home=atHome(here.xy,shadeHome),wn=home*(g>.5||here.z<0.||here.z>=1.?0.:1.-smoothstep(.47,.5,g));
    float lit=wn>0.?mix(1.,coverageAt(shadeDepth,here),home):1.;
    if(wn<1.)lit+=(1.-wn)*((shadeFarPixel>0.?farShadow(q):woodShade(q))-1.);
#endif
    vInfo.w=lit*terrainLight(q).y*cloudShade(q)*(1.-under*.993);
  }
  #endif
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`

const fragment=/*glsl*/`
varying vec3 vP,vN,vAmb;
varying vec4 vCol,vInfo;
varying vec2 vMat;
uniform float damp;
void main(){
  vec3 V=safeNorm(cameraPosition-vP);
  vec3 n=safeNorm(vN);
  float facing=dot(n,V);
  if(facing<0.)n=-n;
  vec3 up=vec3(0.,1.,0.);
  float t=vCol.a;
  vec3 alb=vCol.rgb;
  // Frost and snow on the upper faces of the tips.
  alb=mix(alb,vec3(.78,.8,.84),vMat.y*smoothstep(-.2,.6,n.y)*.85);
  #if LOD==0
  shadeLite=true;
  float sh=surfaceLight(vP+sun*.12,up);
  #else
  float sh=vInfo.w;
  sunHere=sh*.6;
  #endif
  float lit=sh*vInfo.y;
  vec3 ns=safeNorm(mix(n,up,.45));
  float nl=dot(ns,sun);
  float diff=sat(nl*.65+.35);
  vec3 col=alb*(vAmb*vInfo.x+keyLight*lit*diff);
  // Light through the blade: the sun behind the face seen, strongest
  // looking toward a low sun, with a bright rim at grazing angles.
  float behind=sat(-dot(n,sun));
  float toward=pow(sat(dot(-V,sun)),4.);
  float rim=pow(1.-abs(facing),2.);
  vec3 trans=alb*vec3(1.1,1.02,.55)*keyLight*lit*vMat.x;
  col+=trans*(behind*.5+toward*(1.1+.9*rim))*(.35+.65*t);
  // Sheen along the blade; wet blades glint.
  vec3 H=safeNorm(sun+V);
  float sp=pow(sat(dot(n,H)),mix(24.,70.,damp))*(.045+.3*damp)*vInfo.z;
  col+=keyLight*lit*sp;
  gl_FragColor=vec4(aerial(col,vP),1.);
}`

// Ground capture: the verge mesh (height, |l|, normal) and the road on top
// (distance 0); buildings, drives and water into a mask.
const captureVertex=/*glsl*/`
varying vec3 wp,wn;
varying float lat,along;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  wp=w.xyz;wn=normalize(mat3(modelMatrix)*normal);lat=abs(uv.x);along=uv.y;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const captureFragment=/*glsl*/`
varying vec3 wp,wn;
varying float lat,along;
uniform float road,odometer;
uniform vec2 terrainReach;
void main(){
  // The hill shader lets go of ground too far along the road (pendio.js).
  float away=along-odometer;
  if(road<.5&&abs(away)/(away>0.?terrainReach.x:terrainReach.y)>.93)discard;
  vec3 n=normalize(wn);if(n.y<0.)n=-n;
  gl_FragColor=road>.5?vec4(wp.y,0.,5.,0.):vec4(wp.y,lat,n.x+5.,n.z);
}`
const maskVertex=/*glsl*/`
void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`
const maskFragment=/*glsl*/`
uniform vec4 tint;
void main(){gl_FragColor=tint;}`

class Capture{
  constructor(size,span){
    this.size=size;this.span=span
    this.height=new T.WebGLRenderTarget(size,size,{type:T.FloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,generateMipmaps:false})
    this.height.texture.name='Erba ground'
    this.mask=new T.WebGLRenderTarget(size,size,{type:T.UnsignedByteType,format:T.RGBAFormat,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:true})
    this.mask.texture.name='Erba mask'
    this.camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,1,8000)
    this.camera.up.set(0,0,-1)
    this.vp=new T.Matrix4()
    this.center=new T.Vector3(1e9,0,1e9)
  }
}

export function loadErba(u,nature,understory,water,buildings){
  if(!real)return null
  // The meadow of prato.js; this older grass stays reachable with ?prato=0.
  if(!/[?&]prato=0/.test(globalThis.location?.search||''))return loadPrato(u,nature,understory,water,buildings)
  return new Erba(u,nature,understory,water,buildings)
}

export class Erba{
  constructor(u,nature,understory,water,buildings){
    this.u=u
    this.nature=nature
    this.understory=understory
    this.water=water
    this.buildings=buildings
    this.root=new T.Group()
    this.root.name='Erba • grass'
    u.windField??={value:new T.Vector4(.8,.6,.6,1.)}
    this.near=new Capture(256,64)
    this.far=new Capture(512,384)
    this.own={
      erbaNear:{value:this.near.height.texture},erbaNearMask:{value:this.near.mask.texture},erbaNearVP:{value:this.near.vp},
      erbaFar:{value:this.far.height.texture},erbaFarMask:{value:this.far.mask.texture},erbaFarVP:{value:this.far.vp},
      erbaRange:{value:new T.Vector4(10,14,50,62)},erbaReach:{value:new T.Vector4(125,150,1,.001)},
      erbaWake:{value:new T.Vector4()},rain:u.rain,damp:u.damp,
    }
    // Capture scene: proxies of the verge, road, building and water meshes.
    this.scene=new T.Scene()
    this.scene.matrixWorldAutoUpdate=false
    const cap=road=>new T.ShaderMaterial({uniforms:{road:{value:road},odometer:u.odometer,terrainReach:u.terrainReach},vertexShader:captureVertex,fragmentShader:captureFragment,side:T.DoubleSide})
    this.hillMat=cap(0);this.roadMat=cap(1)
    this.roadMat.polygonOffset=true;this.roadMat.polygonOffsetFactor=-1;this.roadMat.polygonOffsetUnits=-4
    const mask=tint=>new T.ShaderMaterial({uniforms:{tint:{value:new T.Vector4(...tint)}},vertexShader:maskVertex,fragmentShader:maskFragment,
      side:T.DoubleSide,depthTest:false,depthWrite:false,blending:T.AdditiveBlending})
    this.houseMat=mask([1,0,0,1]);this.waterMat=mask([0,1,0,1]);this.brookMat=mask([0,0,1,1])
    this.proxies=new WeakMap()
    this.lods=[]
    this.tier=null
    this.frustum=new T.Frustum()
    this.box=new T.Box3()
    this.mat4=new T.Matrix4()
    this.frame=0
    this.hidden=new WeakSet()
    this.retire()
  }
  // The grass this replaces: scatter tufts and the meadow verge (nature.js)
  // and the procedural sward / meadow / scanned grass flora (flora.js).
  retire(){
    const n=this.nature
    if(n?.sets)for(const i of [12,23]){
      const o=n.sets[i];if(o)o.layers.mask=0
      const s=n.groveView?.streams?.[i]
      if(s){s.mesh.layers.mask=0;if(s.pre)s.pre.layers.mask=0}
    }
    ;(this.understory?.root||this.understory)?.traverse?.(o=>{
      if(o.isMesh&&!this.hidden.has(o)&&/^Flora • (sward|meadow|grass_medium)/.test(o.name)){o.layers.mask=0;this.hidden.add(o)}
    })
  }
  // Also called by the warm-up (warmup.js), so that the blades' programs link
  // beside all others and not in the first frame.
  fit(label){
    const tier=TIERS[label]||TIERS.High
    if(tier!==this.tier){this.tier=tier;this.build(tier)}
    return tier
  }
  build(tier){
    for(const m of this.lods){m.geometry.dispose();m.material.dispose();m.removeFromParent()}
    this.lods=[]
    const [dens]=tier
    LODS.forEach(([size,blades,clump,width,cap],k)=>{
      const B=Math.max(clump,Math.round(blades*dens/clump)*clump)
      const g=new T.InstancedBufferGeometry().copy(template(k===0?[0,.3,.6,.85]:[0,.5]))
      const patches=new Float32Array(cap*4)
      const attr=new T.InstancedBufferAttribute(patches,4,false,B)
      attr.setUsage(T.DynamicDrawUsage)
      g.setAttribute('tile',attr)
      g.instanceCount=0
      g.boundingSphere=new T.Sphere(new T.Vector3(),1e9)
      const mat=new T.ShaderMaterial({uniforms:{...this.u,...this.own,erbaLod:{value:new T.Vector4(B,clump,k,width)}},
        vertexShader:vertex,fragmentShader:common+fragment,defines:{LOD:k},side:T.DoubleSide})
      mat.name='Erba LOD'+k
      const m=new T.Mesh(g,mat)
      m.name='Erba • LOD'+k
      m.frustumCulled=false
      m.layers.set(7)
      m.renderOrder=3
      m.userData={size,B,cap,attr,patches,list:[]}
      this.root.add(m)
      this.lods.push(m)
    })
  }
  capture(r,c,game,center){
    c.center.copy(center)
    const cam=c.camera
    cam.position.set(Math.round(center.x),center.y+3000,Math.round(center.z))
    cam.lookAt(cam.position.x,0,cam.position.z)
    cam.updateMatrixWorld()
    c.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    const proxy=(src,mat)=>{
      let p=this.proxies.get(src)
      if(!p||p.material!==mat){p=new T.Mesh(src.geometry,mat);p.matrixAutoUpdate=false;p.matrixWorldAutoUpdate=false;this.proxies.set(src,p)}
      p.geometry=src.geometry
      p.matrixWorld.copy(src.matrixWorld)
      return p
    }
    const ground=[],masks=[]
    for(const g of game.chunks.values())for(const o of g.children){
      if(o.name==='hill')ground.push(proxy(o,this.hillMat))
      else if(o.name==='road')ground.push(proxy(o,this.roadMat))
    }
    // Draw the road after the verge so it wins where the two coincide.
    ground.sort((a,b)=>(a.material===this.roadMat)-(b.material===this.roadMat))
    for(const m of this.buildings?.userData?.meshes||[])if(m.name==='detail'||m.name.startsWith('Drives'))masks.push(proxy(m,this.houseMat))
    this.water?.traverse(o=>{if(o.isMesh&&!o.name.startsWith('Falls'))masks.push(proxy(o,o.name.startsWith('Brook')?this.brookMat:this.waterMat))})
    const back=r.getRenderTarget(),color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
    r.setClearColor(0x000000,0)
    this.scene.children=ground
    r.setRenderTarget(c.height);r.clear();r.render(this.scene,cam)
    this.scene.children=masks
    r.setRenderTarget(c.mask);r.clear();r.render(this.scene,cam)
    this.scene.children=[]
    r.setRenderTarget(back)
    r.setClearColor(color,alpha)
  }
  update(game,s){
    const u=this.u,cam=game.camera,r=game.r
    if(this.frame++%45===0)this.retire()
    const range=this.fit(game.view?.label)[1]
    this.own.erbaRange.value.set(10*range,14*range,50*range,62*range)
    this.own.erbaReach.value.set(125*range,150*range,1,2*Math.tan(cam.fov*Math.PI/360)/Math.max(1,game.sceneHeight||1080))
    // Wind: October breeze; stronger and gustier in rain, a steady push in snow.
    const wf=u.windField.value,rain=u.rain.value,snow=u.snowfall.value
    wf.z=.55+.9*rain+.25*snow;wf.w=.9+.8*rain
    const speed=Math.abs(s?.vel||0)
    this.own.erbaWake.value.set(0,0,speed,0)
    // Ground capture: near map every 6 m, far map every 40 m, both on a
    // new chunk set.
    const eye=cam.position,sig=game.index+':'+game.chunks.size
    const moved=(c,limit)=>Math.hypot(eye.x-c.center.x,eye.z-c.center.z)>limit||Math.abs(eye.y-c.center.y)>400
    // One heavy refresh per frame (renderer.js): a little early in a calm frame, at
    // the limit in a full one. A new chunk is far ahead and can wait as well.
    const full=game.busy
    if(sig!==this.sig&&!full||moved(this.far,full?40:38)){this.capture(r,this.far,game,eye);this.sig=sig;this.capture(r,this.near,game,eye);game.busy=game.calm}
    else if(moved(this.near,full?6:5.4)){this.capture(r,this.near,game,eye);game.busy=game.calm}
    // Patch lists: frustum-culled, nearest first.
    this.frustum.setFromProjectionMatrix(this.mat4.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    const reach=[14*range,62*range,150*range]
    this.lods.forEach((m,k)=>{
      const {size,B,cap,attr,patches,list}=m.userData
      const R=reach[k]+size*.75,inner=k?(k===1?10*range:50*range)-size*.75:-1
      list.length=0
      const x0=Math.floor((eye.x-R)/size),x1=Math.floor((eye.x+R)/size)
      const z0=Math.floor((eye.z-R)/size),z1=Math.floor((eye.z+R)/size)
      for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
        const cx=(i+.5)*size,cz=(j+.5)*size,d=Math.hypot(cx-eye.x,cz-eye.z)
        if(d>R||d<inner)continue
        const v=18+.5*d
        this.box.min.set(i*size,eye.y-v-6,j*size);this.box.max.set((i+1)*size,eye.y+v,(j+1)*size)
        if(!this.frustum.intersectsBox(this.box))continue
        list.push(d,i*size,j*size)
      }
      const order=[]
      for(let q=0;q<list.length;q+=3)order.push(q)
      order.sort((a,b)=>list[a]-list[b])
      const n=Math.min(cap,order.length)
      for(let q=0;q<n;q++){const o=order[q];patches[q*4]=list[o+1];patches[q*4+1]=list[o+2];patches[q*4+2]=size;patches[q*4+3]=k+1}
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*4);attr.needsUpdate=true
      m.geometry.instanceCount=n*B
      m.visible=n>0
    })
  }
}
