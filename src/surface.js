import * as T from 'three'
import {foilFrag} from './sign-foil.js'
import {highland,forestUniforms} from './crinale.js'
import {real} from './route.js'
import {fondoStrada} from './strada-fondo.js'
import {alpineSurface} from './alpine.js'
import {streamFrag,ripple} from './creek-shaders.js'
import {common} from './light.js'
import {impronta,improntaGLSL} from './impronta.js'
import {soilGLSL} from './soil-view.js'
import {forestGLSL} from './bosco.js'
import {groundScanGLSL,groundUniforms,cliffGLSL,cliffUniforms,ledgeGLSL,altiGLSL} from './terreno.js'
import {scanTexture} from './scan.js'
import {paveTexture} from './pave.js'
import {manto,mantoUniforms} from './manto.js'
import {wetLampUniforms} from './riflessi.js'
import {pendioVertex,pendioFrag} from './pendio.js'
import {crostaMaterial} from './crosta.js'
import {frangiaMaterial} from './frangia.js' // torn edges and thrown trees
import {lite,rich,prati,machine} from './leggero.js'
import {mown} from './flora.js'
import {pieno} from './pieno.js'
import {terraLieve,stradaLieve} from './lieve.js'
import {stradaRicca} from './ricca.js'
import {pressoGLSL} from './presso.js'
import {relay} from './staffetta.js'
import {posti,fermi} from './solchi.js'
import {zolleGLSL,strataGLSL,footGLSL,spanGLSL,bocche} from './neve.js'

// The cliff relief (vertex displacement), shared with the fragment self-shadow.
// Slow lumps (value noise, ~7 x 5 m) and blocks (staggered cells).
const cliffBumpGLSL=/*glsl*/`
float cellHash(vec2 p){return fract(sin(dot(mod(p,1024.),vec2(127.1,311.7)))*43758.5453);}
float cliffBump(float d,float y,float lat){
  vec2 g=vec2(d/7.,y/5.),gi=floor(g),gf=g-gi;gf=gf*gf*(3.-2.*gf);
  float lump=mix(mix(cellHash(gi),cellHash(gi+vec2(1.,0.)),gf.x),mix(cellHash(gi+vec2(0.,1.)),cellHash(gi+1.),gf.x),gf.y);
  float ci=floor(y/2.6);
  float b=cellHash(vec2(floor((d+41.*cellHash(vec2(ci,7.)))/3.8),ci+.5));
  return (lump*.85+b*.55)*(.75+.012*lat);
}
`
const worldVertex=ripple+/*glsl*/`
invariant gl_Position;
varying vec3 P,N;
varying vec2 coord,presso; // (presso and gaze: presso.js)
varying vec3 paint,gaze;
uniform float odometer;
attribute vec3 tone;
#ifdef HILL
  uniform float cliffRelief;
`+cliffBumpGLSL+`
#endif
#ifdef RAIL
  attribute vec4 enamel;
  varying vec4 vScuff;
#endif
void main(){
  #ifdef RAIL
    vScuff=enamel;
  #endif
  P=position;
  #ifdef BROOK
    P.y+=elevation(uv,tone);
  #endif
  N=normal;
  #ifdef HILL
    // Steep real terrain within ~60 m of the road breaks into blocks along
    // the normal: staggered courses up the face and along the road, so the
    // cut's silhouette is not a smooth ramp. Never on the pavement + 2.5 m;
    // outward only: anything placed on the CPU surface is buried rather than
    // left floating, and the undisplaced shadow caster never shades it.
    float lat=abs(uv.x);
    float zone=smoothstep(6.75,9.,lat)*(1.-smoothstep(48.,64.,lat))*(1.-smoothstep(.5,.68,normal.y))*cliffRelief;
    if(zone>0.){
      P+=normal*cliffBump(uv.y,position.y,lat)*zone;
    }
  #endif
  coord=uv;gaze=P-cameraPosition;presso=vec2(uv.x,uv.y-odometer);
  paint=tone;
  // Subtract the eye before projection. Combining the projection and view
  // matrices first loses millimetres of precision at the far end of the pass.
  vec3 eyeRelative=mat3(viewMatrix)*(P-cameraPosition);
  gl_Position=projectionMatrix*vec4(eyeRelative,1.);
}`
const varying=/*glsl*/`
varying vec3 P,N;
varying vec2 coord;
varying vec3 paint;
`
const glint=/*glsl*/`
uniform float timedRun;
uniform vec4 cars[6];
uniform vec4 lampOutput[7];
uniform vec3 axes[6];
uniform float brakePower,lampsOn;
uniform vec4 crashLight;
// Tail lamps against daylight: a few lux on asphalt that the sun gives tens
// of thousands. Nothing by day, a tint at dusk, all of it in a tunnel.
float tailGlow(){return terrainLightRect.w>.5?max(under,.18*dusk*dusk):1.;}
// 0 for a car whose true outline is in the sun map (autoShade, lumi.js).
float boxShade=1.;
${real?improntaGLSL+`
// impronta.js: the outline of the car in hand, the sky left over by all of
// them, and the distance to the nearest.
uniform vec4 impronta[14];
vec4 pianta=vec4(.93,2.22,.15,0.);
float cielo=1.,accanto=9.;
`:''}
vec3 localLight(vec3 w,vec3 p,vec3 axis,float brake,float lamps,float grain,vec4 bulbs,out float ao){
  vec3 delta=w-p;
  vec2 q=vec2(dot(delta.xz,vec2(-axis.z,axis.x)),dot(delta.xz,axis.xz));
  float d=abs(q.x);
  float mask=1.-smoothstep(.73,1.5,length(max(abs(q)-vec2(.12,1.25),vec2(0))));
  float blob=(1.-smoothstep(.52,1.26,d))*(1.-smoothstep(1.43,2.52,abs(q.y)));
  float contact=(1.-smoothstep(.76,1.14,d))*(1.-smoothstep(1.742,2.351,abs(q.y)));
  ${real?`float gap;cielo*=sottoscocca(q,pianta,gap);accanto=min(accanto,gap);ao=1.;`:`
  ao=(1.-.93*blob)*(1.-.52*mask)*(1.-.75*contact);
  // Tight occlusion where each tyre meets the road so the car sits on it.
  vec2 tyre=(abs(q)-vec2(.8,1.36))*vec2(1.6,.85);
  ao*=1.-.62*(1.-smoothstep(.06,.34,length(tyre)))*(1.-smoothstep(1.4,2.6,d+abs(q.y)-2.2));
`}
  // Project the roof, haunches and the tyre contact patches onto the road.
  // Offsets follow the real sun height (metres of shadow per metre of
  // height), so low afternoon sun throws a long, readable car shadow.
  vec2 light=vec2(dot(sun.xz,vec2(-axis.z,axis.x)),dot(sun.xz,axis.xz))/max(sun.y,.16);
  vec2 top=abs(q+light*1.12);
  vec2 belt=abs(q+light*.74);
  vec2 sill=abs(q+light*.36);
  // Penumbra widens with the distance from the occluding edge to the road.
  float roof=(1.-smoothstep(.4,1.25,top.x))*(1.-smoothstep(.65,1.95,top.y));
  float flanks=(1.-smoothstep(.72,1.26,belt.x))*(1.-smoothstep(1.62,2.42,belt.y));
  float skirt=(1.-smoothstep(.8,1.15,sill.x))*(1.-smoothstep(1.9,2.4,sill.y));
  ao*=1.-boxShade*.7*(1.-under)*(1.-rainCloud)*(1.-.6*dusk)*max(max(roof,flanks),skirt);
  float rr=d-.724+grain*.08;
  float fall=exp(-abs(q.y+2.25)*1.46);
  float streak=exp(-abs(q.y+2.644)*.596-rr*rr*23.42);
  vec3 tail=vec3(1.,.049,.021)*(fall*exp(-rr*rr*4.)+.39*streak)*((.187+.591*brake)*tailGlow());
  vec3 head=(terrainLightRect.w>.5?vec3(1.,.88,.68)*max(lampGlow,under):vec3(1.,.943,.788))*(.088+.56*lamps);
  float cone=smoothstep(1.1,3.8,q.y)*(1.-smoothstep(5.,34.,q.y))*exp(-rr*rr/(.27+q.y*q.y*.037));
  // Light from the far lamp fades into each cone as the beams overlap.
  float overlap=.215+.134*max(0.,q.y);
  float project=smoothstep(-overlap,overlap,q.x);
  float rear=smoothstep(-.446,.446,q.x);
  return tail*mix(bulbs.z,bulbs.w,rear)+head*cone*mix(bulbs.x,bulbs.y,project);
}`
const sparse=real&&!lite&&!/[?&]foglie=0/.test(globalThis.location?.search??'')
const roadFrag=pressoGLSL+/*glsl*/`
//<0
uniform sampler2D chip,weather,mirrorMap;
//>
// Scanned pavement, Poly Haven CC0, packed by pave.js (colour: albedo + disp,
// detail: normal xy, rough, AO): asphalt_04 (4.04 m tile), cracked asphalt_02
// (3 m); tarred_gravel (2.2 m, the shoulder) and asphalt_snow (2 m).
uniform sampler2D asphaltColour,asphaltDetail,damagedColour,damagedDetail,gravelMap,snowMap;
uniform mat4 mirrorVP;
uniform float damp,rain;
uniform vec4 windGust; // pioggia: xz direction, speed m/s, gust
//<1
uniform vec2 gustPath; // the way its fronts have come
uniform vec2 streets[6]; // from where to where kerbs line the road (cordoli.js)
${real?zolleGLSL+strataGLSL:''}
// The travelling fronts that bend the crowns and the grass (fogliame.js)
// bring the rain in sheets; the film pass draws them in the air (pioggia.js).
float rainFront(vec2 p){
  vec2 q=p-gustPath,l=vec2(dot(q,windGust.xy),dot(q,vec2(-windGust.y,windGust.x)));
  return smoothstep(.36,.68,textureLod(fields,l*vec2(.0105,.0052)+vec2(.31,.17),0.).r*.62+textureLod(fields,l*vec2(.034,.021)+.73,0.).g*.38);
}
// Start and finish stations of the current timed course.
uniform vec2 courseLine;
// [pioggia] Rain rings: every cell of water takes a drop now and then, and
// two or three capillary fronts run out a few centimetres and die. Only the
// slope of the water comes back (across, along the road): a ring shows by
// what it reflects, sky on one flank and dark road on the other.
vec2 rings(vec2 p,float t,float seed){
  vec2 id=floor(p);
  float phase=hash21(id+seed)*7.3+t,k=floor(phase),life=phase-k;
  float h=hash21(id*1.7+k*5.97+seed);
  vec2 q=p-id-vec2(.32+.36*h,.32+.36*fract(h*133.71));
  float r=length(q),x=(r-.3*life*(1.4-.4*life))*58.;
  // (few drops are big: most rings are faint, one in ten is not)
  return q/max(r,.03)*sin(x)*exp(-x*x*.05)*sq(1.-life)*smoothstep(0.,.05,life)*step(fract(h*71.3),rain>.025?.25+.75*rain:.07)${real?'*(.16+1.5*sq(sq(fract(h*913.7))))':''};
}
// Lamps in the wet road: each draws a column toward the eye, the longer the
// rougher the film (GGX of a small source, l the way to it in metres).
float lampColumn(vec3 l,vec3 v,vec3 n,float nv,float a2){
  float r2=dot(l,l);l*=inversesqrt(r2);
  vec3 h=normalize(v+l);
  float nh=sat(dot(n,h)),nl=max(dot(n,l),0.);
  // (what looks at the eye from the sides of the stones lies along the sight line: narrow across it, long toward the eye)
  float x=dot(h,normalize(cross(n,v)+1e-6)),x2=x*x,dg=x2/(.3*a2)+max(0.,1.-nh*nh-x2)/(3.4*a2)+nh*nh;
  return 1./(a2*dg*dg)*(.02+.98*pow(1.-sat(dot(v,h)),5.))*nl/(.06+nl+nv)/(.5+r2);
}
// Street lamps, porches and lit windows near the road (riflessi.js, lumi.js).
uniform vec4 wetLampAt[8];
uniform vec3 wetLampTone[8];
uniform float runPace; // m/s of the car (pioggia.js)
uniform int wetLampCount;
uniform vec4 lampSeats[7],lampSides[7]; // where the lamps of each car sit (lamp-field.js)
vec3 wetLamps(vec3 p,vec3 v,vec3 n,vec3 car,vec3 axis,vec4 bulbs,vec4 seat,vec4 wide,float brake,float lamps,float a2){
  bool nose=dot(cameraPosition.xz-car.xz,axis.xz)>0.;
  vec3 end=car+axis*(nose?seat.x:-seat.z)+vec3(0.,nose?seat.y:seat.w,0.);
  vec3 side=vec3(-axis.z,0.,axis.x)*(nose?wide.x:wide.y),ray=nose?axis:-axis;
  vec2 bulb=nose?bulbs.xy:bulbs.zw;
  float power=nose?.05+1.5*lamps:.05+${real?'.42*lamps+.85*brake':'.16*lamps+.34*brake'},sum=0.,nv=max(dot(n,v),.02);
  for(int k=0;k<2;k++){
    vec3 l=end+(k==0?-side:side)-p;
    float throwing=sat(-dot(l,ray)*inversesqrt(dot(l,l)));
    sum+=(k==0?bulb.x:bulb.y)*lampColumn(l,v,n,nv,a2)*throwing*throwing;
  }
  return (nose?vec3(1.,.92,.78):vec3(1.,.05,.022))*power*sum;
//>
}
void main(){
  vec3 norm=normalize(N);
  vec3 v=cameraPosition-P;
  float dist=length(v);
  v/=dist;
  float lane=abs(coord.x);
  // Snow rounds off the lip where the pavement ends.
  if(snowCover>.01&&terrainLightRect.w>.5)norm=normalize(mix(norm,vec3(0.,1.,0.),.92*snowCover*smoothstep(3.7,4.15,lane)));
  float d=coord.y;
  vec2 uv=vec2(coord.x,d);
  if(passId>1.5){
    // Fill the lower hemisphere of the paint probe with local pavement.
    // Avoid reflecting recursively into the road's own mirror texture.
    vec4 chipTex=texture2D(chip,uv*.213);
    vec4 rainTex=texture2D(weather,uv*vec2(.087,.071));
    vec3 pavement=${real?'vec3(.19,.188,.186)+(chipTex.b-.5)*.15':'vec3(.298,.295,.292)+(chipTex.b-.5)*.232'};
    // White edge lines and the MUTCD double solid yellow centre line.
    // (soft by a pixel of the cube: hard steps ran along the doors as a zigzag)
    float su=.75*fwidth(lane)+.001,mark=(1.-smoothstep(.058-su,.058+su,abs(lane-3.937)))*min(1.,.058/su);
    float centre=(1.-smoothstep(.056-su,.056+su,abs(lane-.115)))*min(1.,.056/su);
    pavement+=vec3(.349,.332,.312)*mark+vec3(.452,.262,-.122)*centre;
    pavement*=1.-rainTex.g*.378*damp;
    pavement*=bounce*.974+keyLight*.379*surfaceLight(P,norm);
    float lamp=exp(-abs(dot(P.xz-playerPos.xz,playerDir.xz)+2.22)*1.46);
    float side=dot(P.xz-playerPos.xz,vec2(-playerDir.z,playerDir.x));
    float tail=mix(lampOutput[0].z,lampOutput[0].w,smoothstep(-.471,.471,side));
    pavement+=vec3(1.,.049,.021)*lamp*tail*((.11+brakePower*.42)*tailGlow());
    gl_FragColor=vec4(aerial(pavement,P),1.);
    return;
  }
  vec4 rock=texture2D(chip,uv*.359);
  vec4 grit=texture2D(chip,uv*vec2(.129,.166)+.418);
  vec4 top=texture2D(weather,uv*vec2(.087,.071));
  vec4 shape=texture2D(fields,uv*vec2(.044,.018));
  float fine=(rock.b-.5)*.8+(grit.b-.5)*.58;
  float large=(top.r-.5)*.55+(shape.z-.5)*.45;
  float grain=large+fine;
  float shoulder=smoothstep(3.63,4.52,lane+.19*grain);
  float sideGutter=smoothstep(3.85,4.334,lane+grain*.07);
  float laneWear=.5+.5*sin(lane*3.59+.3+shape.x*.49);
  float wear=smoothstep(.03,1.,laneWear)*smoothstep(.19,.62,lane)*(1.-shoulder);
  float inside=max(paint.r,max(paint.g,paint.b));
//[a
  // Scans at true scale. Coordinates wrap on whole tiles and fetch with the
  // unwrapped gradients: no mip seam, no float creep down a long route.
  vec2 wrapD=vec2(coord.x,giro(404.));
  vec2 sA=wrapD/4.04,gA=dFdx(presso)/4.04,hA=dFdy(presso)/4.04;
  vec3 c1=cross(dFdy(gaze),norm),c2=cross(norm,dFdx(gaze));
  vec3 tanX=c1*dFdx(presso.x)+c2*dFdy(presso.x),tanY=c1*dFdx(presso.y)+c2*dFdy(presso.y);
  float tb=inversesqrt(max(1e-12,max(dot(tanX,tanX),dot(tanY,tanY))));
  tanX*=tb;tanY*=tb;
  // Relief mapping near the eye: 12 mm of scanned binder and stones.
  float relief=(1.-smoothstep(7.,14.,dist))*step(passId,.5);
  vec4 colA=textureGrad(asphaltColour,sA,gA,hA);
  float hS=colA.a;
  if(relief>.01){
    vec3 vt=vec3(dot(v,tanX),dot(v,tanY),dot(v,norm));
    vec2 stepUV=-vt.xy/max(vt.z,.22)*(.012/4.04/8.)*relief;
    float layer=1.;vec2 o=vec2(0.);
    for(int i=0;i<8;i++){
      if(hS>=layer)break;
      layer-=.125;o+=stepUV;
      hS=textureGrad(asphaltColour,sA+o,gA,hA).a;
    }
    sA+=o;
    colA=textureGrad(asphaltColour,sA,gA,hA);
  }
  vec3 alb=colA.rgb;
  vec4 det=textureGrad(asphaltDetail,sA,gA,hA);
  vec3 arm=vec3(det.a,det.b,0.);
  vec3 nS=vec3(det.rg*2.-1.,0.);
  // A rotated 2.5x tiling of the same scan breaks the repeat; the rotation
  // maps the 404 m wrap onto whole tiles too.
  mat2 turn=mat2(.8,.6,-.6,.8);
  vec3 albB=textureGrad(asphaltColour,turn*wrapD/10.1+.31,turn*gA/2.5,turn*hA/2.5).rgb;
  alb=mix(alb,albB,.5*smoothstep(.3,.7,texture2D(fields,vec2(coord.x*.031,d*.0247)).g));
  // Pavement age along the route: overlay contracts 160-880 m long, each
  // with its own age, butted at a sawn transverse joint. 0 is a fresh dark
  // overlay with crisp paint; 1 is old, pale, sealed and patched.
  float segK=floor(d/520.);
  float cutK=520.*segK+520.*(.15+.7*hash21(vec2(segK,31.7)));
  float seg=d<cutK?segK-1.:segK;
  float ageJoint=min(abs(d-cutK),min(abs(d-520.*(segK+1.)-520.*(.15+.7*hash21(vec2(segK+1.,31.7)))),abs(d-520.*(segK-1.)-520.*(.15+.7*hash21(vec2(segK-1.,31.7))))));
  float age=hash21(vec2(seg,13.1));
  age=age*age*(3.-2.*age);
  float old=smoothstep(.45,.95,age),fresh=1.-smoothstep(.12,.38,age);
  float segHash=hash21(vec2(seg,47.3));
  // Old stretches: the cracked asphalt_02 scan (3 m) over the whole lane,
  // matched to the base scan's mean tone so its cracks read and not its
  // colour; the cracks sit along the centre joint and near the edge.
  ${real?`// The long crack of this scan stood at the same place beside the car on every
  // old stretch: it wanders across the lane by a metre and breaks off here and there.
  vec4 roam=textureLod(fields,vec2(.23,d*.0031),0.),gone=textureLod(fields,vec2(coord.x*.013+.4,d*.0117),0.);`:''}
  vec2 sD=vec2(coord.x${real?'+1.7*(roam.r-.5)':''},giro(300.))/3.,gD=dFdx(presso)/3.,hD=dFdy(presso)/3.;
  float damage=old*(.6+.4*smoothstep(2.2,3.6,lane))${real?'*mix(.12,1.,smoothstep(.4,.6,gone.g))':''}*(1.-sideGutter);
#ifndef ROAD_LITE
  if(damage>.001){
    vec4 colD=textureGrad(damagedColour,sD,gD,hD);
    vec4 detD=textureGrad(damagedDetail,sD,gD,hD);
    vec3 mA=textureLod(asphaltColour,vec2(.5),14.).rgb,mD=textureLod(damagedColour,vec2(.5),14.).rgb;
    float match=dot(mA,vec3(.3,.59,.11))/max(.01,dot(mD,vec3(.3,.59,.11)));
    vec3 cD=colD.rgb*match;
    cD=mix(vec3(dot(cD,vec3(.3,.59,.11))),cD,.5);
    alb=mix(alb,cD,damage);
    nS.xy=mix(nS.xy,detD.rg*2.-1.,damage);
    arm=mix(arm,vec3(detD.a,detD.b,0.),damage);
    hS=mix(hS,colD.a*.8,damage);
  }
#endif
  // The pavement ends in a ragged, ravelled edge onto the gravel shoulder:
  // the asphalt scan's own relief decides where the last stones break off.
  vec2 sG=vec2(coord.x,giro(220.))/2.2,gG=dFdx(presso)/2.2,hG=dFdy(presso)/2.2;
  // A fresh overlay ends on a clean rolled edge; old pavement breaks away.
  float ragged=lane+(.32*(.45-hS)+.18*large+.1*(texture2D(fields,vec2(.37,d*.09)).g-.5))*(.3+.9*age)-.06*old*smoothstep(.55,.8,texture2D(fields,vec2(.71,d*.031)).r);
  sideGutter=smoothstep(4.05,4.16,ragged);
  if(sideGutter>.001){
    alb=mix(alb,textureGrad(gravelMap,sG,gG,hG).rgb*${real?'4.6':'3.1'},sideGutter);
    nS.xy*=1.+sideGutter;
    arm=mix(arm,vec3(.9,.82,0.),sideGutter);
    hS=mix(hS,.35,sideGutter);
  }
//]
  nS.z=sqrt(max(0.,1.-dot(nS.xy,nS.xy)));  float wet=damp*(1.-inside*.442);
  // Water collects in the low binder between the stones before it pools.
  // [pioggia] Water runs off the crown and the bank and stands where the
  // pavement is low: in the wheel ruts of old pavement, along the low edge
  // (the inside of a banked bend), against the shoulder lip, then in the
  // scan's own low binder; patches and potholes below.
  float fall=dot(norm,tanX);
  float lowSide=sat(coord.x*sign(fall)*.3)*smoothstep(.004,.04,abs(fall));
  float rut=(exp(-sq((lane-1.15)*5.))+exp(-sq((lane-2.79)*5.)))*(1.-shoulder)*(.25+.75*smoothstep(.25,.85,age));
  float lip=smoothstep(3.35,3.95,lane)*(1.-smoothstep(4.05,4.3,lane));
  float water=top.g*.95+shape.y*.39+.074*fine+.083*shoulder-wear*.053-.3*(hS-.4)
    +rut*(.08+.1*shape.x)+lip*(.06+.06*top.r)+lowSide*(.08+.1*lip);
  // Standing-water level: full in rain, most of it left after rain.
  float fill=min(1.,.72*damp+.45*rain)*(1.-snowCover);
  float level=water+.055*fill+.03*rain;
//<2
  // How many millimetres of water would stand here: the hollows of the pavement, less what
  // runs off the crown and down the grade. So it stands where it does on a real road: in
  // the wheel ruts, the deeper the older the pavement, along the edge and on the low side of a
  // bend (tanX.y is the cross fall), a hand to three metres wide; the crown stays free.
  float steep=smoothstep(.006,.045,abs(tanY.y)),low=sat(-coord.x*sign(tanX.y)*.3)*smoothstep(.004,.04,abs(tanX.y));
  float sway=.22*(shape.x-.5),ruts=(exp(-sq((lane-1.15+sway)*3.1))+exp(-sq((lane-2.79+sway)*3.1)))*(1.-shoulder);
  float kind=floor(-paint.b*4.+.5),opens=inside<.01?(coord.x>0.?step(7.5,mod(kind,16.)):step(15.5,mod(kind,32.))):0.; // a pull-off begins here: nothing dams the water
  float brim=smoothstep(3.3,3.95,lane)*(1.-smoothstep(4.05,4.35,lane))*(1.-opens);
  // (along the edge it stands right at its brim: there the fine scan, 2 cm of it, tore the film stone by stone into bits of foil)
  // (calm over the whole ramp of that brim and a little beyond it, and far off, where a shred is as large as a leaf)
  float still=max(smoothstep(2.6,3.3,lane)*(1.-opens),.7*smoothstep(9.,30.,dist));
  float mm=(shape.y-.5)*20.+(top.g-.46)*mix(14.,3.,still)+(top.r-.5)*mix(6.,1.2,still)-3.6-1.3*(1.-smoothstep(0.,.9,lane))
    +ruts*(3.2+5.2*smoothstep(.2,.9,age))+brim*(5.2+2.*low)+low*3.4-steep*(5.5-3.*brim)+4.8*rain-4.*(1.-damp)
    -(1.-sat(rain*5.))*3.4*(1.-smoothstep(2.,3.1,lane)); // (once the rain is over the crown and the middle of a lane run dry first: a pool as wide as the lane is none)
  // Stones make the shore uneven. Where a pixel holds more than one of them the water covers a part of it:
  // stone by stone the flat shore along the edge line was torn into bits of foil.
  float stones=1.-.75*smoothstep(.004,.022,fwidth(d)),part=.65*(1.-stones);
  float stands=mm-stones*(2.2*(hS-.4)+.5*fine);
  float front=rain>.025?rainFront(P.xz)*(.35+.65*windGust.w)*rain*(1.-inside):0.;
  float puddle=smoothstep(${real?'-.7-part,2.1+part':'-part,1.5+part'},stands)*wet*step(.01,fill);
  // Soft shore: a dark, saturated band of soaked binder around each pool.
  float shore=smoothstep(-2.6,0.,stands)*(1.-puddle)*wet*step(.01,fill);
  float pondDepth=smoothstep(1.5,7.,mm)*puddle;
  float moisture=wet*sat(.28+water*.56+fine*.06+laneWear*.035+.45*(.4-hS)+.24*rain);
  // Downhill the water of the whole road runs along its edge, against the
  // kerb or the lip of the shoulder: a ribbon a hand or two wide, on the
  // lower side only where the road is banked.
  float runOff=0.,slope=tanY.y;
  if(lane>3.4&&lane<4.5&&wet>.2&&snowCover<.5){
    float bend=texture2D(fields,vec2(.53,d*.11)).g-.5,wide=texture2D(fields,vec2(.19,d*.037)).r;
    float street=0.;for(int i=0;i<6;i++)street=max(street,step(streets[i].x,d)*step(d,streets[i].y));
    runOff=(1.-smoothstep(.05+.08*street,.13+.2*wide+.1*street,abs(lane-mix(3.95+.18*bend,4.3,street))))*(.4+.6*smoothstep(.004,.025,abs(slope)))
      *(1.-smoothstep(.012,.04,abs(tanX.y))*step(0.,coord.x*tanX.y))*wet*(.45+.55*sat(rain*3.))*(1.-inside);
    puddle=max(puddle,.92*runOff);shore=max(shore,smoothstep(0.,.3,runOff)*(1.-puddle));moisture=max(moisture,.9*runOff);
  }
//>
  // After rain the road dries in patches; tyres wring the wheel paths first.
  float drying=wet*(1.-sat(rain*5.));
  float tyreLane=exp(-sq((abs(lane-1.97)-.82)/.36))*(1.-shoulder);
  float dryPatch=smoothstep(.42,.7,shape.w*.75+top.r*.5+.2*(1.-water));
  moisture*=1.-drying*${real?'(.24*tyreLane+.26*dryPatch)':'(.5*tyreLane+.45*dryPatch)'}*(1.-shore);
  moisture=max(moisture,shore*wet*.95);
  // [/pioggia]
  float roughS=sat(arm.g-.1-.14*wear);
  float rough=sat(.643+.4*(roughS-.8)-.31*moisture-.321*puddle);
  leanOn(norm);
  float shading=staticShadow(P+norm*clamp(118.*shadePixel,.02,.06)+sun*.012)*(1.-inside);
  // Real roads: a half-covered sun gives half its light, so flecks and pools
  // under the crowns read; squaring them closed the canopy.
  float shadow=mix(shading*shading,shading,terrainLightRect.w);
  vec3 amb=(bounce*(.847+.306*norm.y+.055*norm.x)*(1.1-.32*forest)+keyLight*vec3(.085,.058,.025)*forest*(1.-rainCloud))*mix(1.,.377,inside);
  float lampPhase=.5-.5*cos(d*.7853981634);
  float pool=exp(-.094*sq(lane-2.42));
  amb+=max(paint,vec3(0.))*(.264+.511*lampPhase)*(.39+.61*pool);
//[b
  vec3 sunColor=keyLight*(.32+.41*max(0.,dot(norm,sun)));
  // Scanned albedo (linear mean ~.24) lifted to the old pavement level, with
  // the slow procedural tone on top; cavity AO from the scan darkens the fill.
  vec3 base=alb*${real?'.78':'1.25'}*(1.+large*.45+fine*.12);
//]
  amb*=mix(1.,arm.r,.8);
  // Baked terrain: sky hidden by the gorge walls, warm bounce from their slopes.
  // Between two rows of trees the middle of the road sees most of the sky,
  // its edges look into the dark wood.
  float wood=sat(max(forest,.7*rainCloud))*(1.-inside);
  if(terrainLightRect.w>.5){
    amb=ambientLight(norm,P)*mix(1.,arm.r,.8)*mix(1.,1.12-.46*smoothstep(.6,6.2,lane),wood);
    // The eye takes asphalt for grey: under golden crowns it kept so much of
    // their light that a shaded road looked brown.
    float grey=dot(amb,vec3(.2126,.7152,.0722));
    // (At sunset it takes the blue of the sky above it: cool under the gold.)
    amb=mix(amb,grey*mix(vec3(1.),vec3(.93,1.,1.12),dusk),mix(.55,.8,dusk)*smoothstep(0.,.35,(amb.r-amb.b)/max(grey,1e-4)));
  }
  float fw=max(.002,fwidth(coord.x));
  float paa=max(fwidth(presso.y),fw);
//[c
  base*=mix(.6,1.03,smoothstep(0.,.85,age));
  // Repairs, from the patch crews and the utility cuts: saw-cut rectangles
  // in the lanes, trenches across one or both lanes and long narrow ones
  // down a lane. Each is newer asphalt laid in the old (the rotated scan
  // sample, so the aggregate breaks at the cut), a little darker and
  // smoother, mostly with a thin band of sealant on the cut. None on a
  // fresh overlay, several per hundred metres on the oldest stretches.
  float wornRoad=1.-fresh;
  float cell=floor(d/19.);
  float patchOn=step(hash21(vec2(cell,3.7)),.03+.26*old+.06*wornRoad)*(1.-sideGutter);
  float patchSide=hash21(vec2(cell,8.1))<.5?-1.:1.;
  vec2 patchMid=vec2(patchSide*(.7+2.2*hash21(vec2(cell,1.3))),19.*cell+3.+12.*hash21(vec2(cell,5.9)));
  vec2 patchHalf=vec2(.35+.75*hash21(vec2(cell,2.7)),.5+2.2*hash21(vec2(cell,9.4)));
  float patchBox=max(abs(coord.x-patchMid.x)-patchHalf.x,abs(d-patchMid.y)-patchHalf.y);
  patchBox=patchOn>.5?patchBox:9.;
  float trCell=floor(d/61.);
  if(hash21(vec2(trCell,6.3))<.16*wornRoad){
    // Transverse utility trench, square to the road or a few degrees off.
    float mid=61.*trCell+8.+45.*hash21(vec2(trCell,2.9));
    float halfW=.3+.35*hash21(vec2(trCell,7.1));
    float both=step(.55,hash21(vec2(trCell,1.7))),sideT=hash21(vec2(trCell,3.3))<.5?-1.:1.;
    float across=max(abs(coord.x-sideT*(1.-both)*1.95)-mix(1.9,3.95,both),0.);
    float tb=max(abs(d-mid-coord.x*.06*(hash21(vec2(trCell,4.9))-.5))-halfW,across);
    patchBox=min(patchBox,tb);
  }
  float lgCell=floor(d/97.);
  if(hash21(vec2(lgCell,9.9))<.12*wornRoad){
    // Longitudinal trench along a lane, 0.5-0.8 m wide.
    float at=(hash21(vec2(lgCell,5.1))<.5?-1.:1.)*(.8+2.4*hash21(vec2(lgCell,8.7)));
    float a0=97.*lgCell+5.+30.*hash21(vec2(lgCell,3.9)),len=8.+30.*hash21(vec2(lgCell,1.1));
    float lb=max(abs(coord.x-at)-.25-.15*hash21(vec2(lgCell,6.6)),abs(d-a0-.5*len)-.5*len);
    patchBox=min(patchBox,lb);
  }
  // Saw-cut edges are straight; the old surface ravels a little along them.
  patchBox+=.012*(hS-.45)+.006*sin(d*7.3+coord.x*5.1);
  float inPatch=(1.-smoothstep(-paa,paa,patchBox))*(1.-sideGutter);
  vec3 patchCol=albB*${real?'.78*mix(.64,.86,segHash)':'1.25*mix(.74,.9,segHash)'}*(1.+large*.2);
  base=mix(base,patchCol,inPatch);
  roughS-=.1*inPatch;
  hS=mix(hS,.5+.5*(hS-.5),inPatch);
  float patchSeal=(1.-smoothstep(.004,.009+paa,abs(patchBox)))*step(.3,hash21(vec2(cell+trCell*7.+lgCell*13.,4.2)))*(1.-sideGutter);
  // Alligator (fatigue) cracking in the wheel paths of old stretches: a
  // net of polygonal blocks 15-30 cm across over a few metres, darker in
  // the cracks, the blocks tilted and ravelled; the zone's outline follows
  // whole blocks. Beyond the crack scale it fades to a slight darkening.
  float gator=0.,gatorCrack=0.;
#ifndef ROAD_LITE
  {
    float side=coord.x<0.?-1.:1.;
    float gc=floor(d/29.);
    float gh=hash21(vec2(gc,side*3.1+11.));
    if(gh<.5*old+.08*wornRoad&&dist<140.){
      float gMid=29.*gc+4.+21.*hash21(vec2(gc,side+5.3));
      float gLat=hash21(vec2(gc,side+8.8))<.7?2.85:1.1;
      vec2 gHalf=vec2(.4+.3*hash21(vec2(gc,side+2.2)),1.5+5.*hash21(vec2(gc,side+6.4)));
      vec2 rel=vec2(lane-gLat,d-gMid)/gHalf;
      if(dot(rel,rel)<2.){
        vec2 q=vec2(coord.x,d)/vec2(.2,.26);
        vec4 wq=texture2D(fields,q*.093+.17);
        q+=(wq.rg-.5)*.9;
        vec2 qi=floor(q),qf=q-qi,cid=qi;
        float f1=8.,f2=8.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 o=vec2(float(i),float(j));
          vec2 r=o+.12+.76*vec2(hash21(qi+o),hash21(qi+o+17.3))-qf;
          float dd=dot(r,r);
          if(dd<f1){f2=f1;f1=dd;cid=qi+o;}else if(dd<f2)f2=dd;
        }
        vec2 cc=vec2((cid.x+.5)*.2,(cid.y+.5)*.26);
        vec2 crel=vec2((abs(cc.x)-gLat)/gHalf.x,(cc.y-gMid)/gHalf.y);
        float inZone=step(dot(crel,crel),.75+.5*hash21(cid+3.3));
        float edgeD=(sqrt(f2)-sqrt(f1))*.11;
        float px=max(fwidth(edgeD),1e-4);
        float cw=.0035+.003*hash21(cid+9.1);
        float lineFade=1.-smoothstep(.004,.014,paa);
        gatorCrack=inZone*(1.-smoothstep(cw-px,cw+px,edgeD))*lineFade;
        gator=inZone;
        base*=1.+inZone*.06*(hash21(cid+1.7)-.5);
        nS.xy+=inZone*(vec2(hash21(cid+2.3),hash21(cid+4.1))-.5)*.06;
        base*=1.-gatorCrack*.72-inZone*(1.-lineFade)*.1;
        roughS+=.08*inZone;
      }
    }
  }
#endif
  // Potholes, sparse: on the oldest stretches near the edge and in the
  // outer wheel path. Ragged rim, sheared walls, loose stone in the floor.
  float hole=0.;
#ifndef ROAD_LITE
  {
    float pc=floor(d/43.);
    if(hash21(vec2(pc,2.1))<.22*old){
      vec2 c=vec2((hash21(vec2(pc,4.4))<.5?-1.:1.)*(2.5+1.2*hash21(vec2(pc,7.2))),43.*pc+5.+33.*hash21(vec2(pc,9.3)));
      vec2 r=vec2(coord.x,d)-c;
      float R=.16+.22*hash21(vec2(pc,1.4));
      float th=atan(r.y,r.x);
      float rim=R*(1.+.22*sin(3.*th+pc)+.12*sin(5.*th+2.*pc))+.04*(hS-.5);
      float rr=length(r);
      hole=(1.-smoothstep(rim-paa,rim+paa,rr))*(1.-sideGutter);
      if(hole>.001){
        float wall=smoothstep(rim-.05,rim,rr);
        vec3 floorCol=textureGrad(gravelMap,sG*1.7,gG*1.7,hG*1.7).rgb*2.2;
        base=mix(base,mix(floorCol*.55,base*.5,wall),hole);
        nS.xy=mix(nS.xy,-r/max(rr,1e-3)*.75*wall+nS.xy*.3,hole);
        roughS=mix(roughS,.9,hole);
        hS=mix(hS,.1,hole);
      }
    }
  }
#endif
  puddle=max(puddle,hole*wet*.95);
  moisture=max(moisture,wet*.6*(hole+.5*gatorCrack));
  // Sealed cracks: bands of glossy black sealant, 2-4 cm wide and a few
  // millimetres proud, on transverse cracks and a few longitudinal ones
  // near the lane edge and the centre joint; the joint between two
  // overlays and most repair cuts are sealed too. None on a new overlay.
  float tcell=floor(d/13.);
  float across=d-13.*tcell-13.*hash21(vec2(tcell,4.4))-coord.x*.04*(hash21(vec2(tcell,2.2))-.5)-.025*sin(coord.x*2.3+tcell)-.012*sin(coord.x*7.1+tcell*3.);
  float hw=(.011+.008*hash21(vec2(tcell,6.6)))*(.6+.6*texture2D(fields,vec2(coord.x*.6,tcell*.37)).g)*smoothstep(.3,.9,4.1-lane);
  float aaT=fwidth(across)+1e-4;
  float tar=step(hash21(vec2(tcell,7.7)),.02+.42*old+.1*wornRoad)*(1.-smoothstep(hw-aaT,hw+aaT,abs(across)));
  vec2 tarDir=vec2(0.,sign(across))*(1.-smoothstep(hw*.4,hw,abs(across)))*tar;
  float lcell=floor(d/23.);
  float lx=(hash21(vec2(lcell,1.9))<.5?3.55:.36)+.25*(hash21(vec2(lcell,3.1))-.5);
  float alongL=lane-lx-.03*sin(d*.31+lcell)-.012*sin(d*1.37+lcell*2.)-.005*sin(d*4.1);
  float runLen=3.+8.*hash21(vec2(lcell,5.5)),runAt=abs(d-23.*lcell-11.5);
  float lw=(.01+.006*hash21(vec2(lcell,8.3)))*(.55+.6*texture2D(fields,vec2(lcell*.31,d*.21)).g)*(1.-smoothstep(runLen-2.5,runLen,runAt));
  float aaL=fwidth(alongL)+1e-4;
  float runL=step(runAt,runLen);
  float tarL=step(hash21(vec2(lcell,9.1)),.02+.45*old)*runL*(1.-smoothstep(lw-aaL,lw+aaL,abs(alongL)));
  tarDir+=vec2(sign(alongL)*sign(coord.x),0.)*(1.-smoothstep(lw*.4,lw,abs(alongL)))*tarL;
  tar=max(tar,tarL);
  tar=max(tar,.8*patchSeal);
  tar=max(tar,.7*step(.3,segHash)*(1.-smoothstep(.012,.02+paa,ageJoint)));
  tar*=1.-sideGutter;  // Sealant weathers grey at its edges and takes road dust; never pure black.
  base=mix(base,vec3(.07,.068,.066)+fine*.025+.04*(1.-tar),tar*.85);
  roughS=mix(roughS,.24,tar);
//]
  // Porous asphalt darkens a third when its pores fill.
//<3
  // Water in the pores traps the light that total reflection throws back
  // under its surface: wet asphalt keeps under half its dry albedo.
  float soaked=smoothstep(0.,.75,max(moisture,puddle));
  base*=(1.-.091*wear)*mix(1.,${real?'.3':'.4'},soaked)*(1.-.2*max(shore,puddle)-.16*pondDepth);
//>
  base=mix(vec3(dot(base,vec3(.3,.59,.11))),base,1.+${real?'.06*shore':'.3*shore+.2*puddle'}); // pioggia: soaked binder saturates
//[d
  base-=top.a*.06;
  // Large-scale tone within an overlay, kept subtle: slow mottling, a drip-
  // darkened strip down the middle of each lane and lighter, polished
  // aggregate in the wheel paths, both stronger on older pavement.
  {
    vec4 slow=texture2D(fields,vec2(coord.x*.017+.37,d*.0029));
    float mottle=(slow.r-.5)*.9+(slow.g-.5)*.5;
    float inLane=1.-shoulder;
    float drip=exp(-sq((lane-1.97)*2.6))*inLane*(.75+.5*texture2D(fields,vec2(.61,d*.031)).b);
    float tracks=(exp(-sq((lane-1.05)*3.2))+exp(-sq((lane-2.9)*3.2)))*inLane;
    float tone=1.+(.03+.03*age)*mottle-(.03+.07*age)*drip+(.02+.06*age)*tracks*(1.-moisture);
    tone=mix(tone,1.,.6*(inPatch+tar));
    base*=tone;
    // Older pavement is bleached a touch warmer by sun and road salt.
    base+=vec3(.012,.008,.0)*old*inLane;
  }
//]
//[e
  // Polished aggregate tips in the wheel paths catch the low sun up close.
  float chipPx=max(fwidth(coord.x),fwidth(d));
  float stoneSpec=smoothstep(.5,.72,hS)*(.25+.75*wear)*(1.-smoothstep(10.,40.,dist))*(1.-.6*inPatch)*(1.-.9*tar)*(1.-.7*fresh);
  // Pavement markings per NYSDOT / MUTCD: white edge lines and the double
  // yellow centre line, 110 mm lines either side of a 120 mm gap. Where the
  // road (road.js) gives a direction passing sight distance, its line is
  // broken: 3 m (10 ft) stripes on a 12.2 m (40 ft) cycle.
  float code=inside<.01?-paint.b*4.:0.;
  float cr=floor(code+.5);
  ${real?`// The code is whole at the vertices, 2 m apart. Where two differ it runs
  // through all codes in between, and a pull-off began and ended with a
  // checkerboard: full lines there instead.
  cr*=step(fwidth(code),1e-4);`:''}
  float passPlus=mod(cr,2.),passMinus=step(1.5,mod(cr,4.));
  // Pull-off aprons (road.js): the edge line breaks across the bay.
  float bay=coord.x>0.?step(7.5,mod(cr,16.)):step(15.5,cr);
  float broken=coord.x>0.?passPlus:passMinus;
  float cyc=abs(fract(d/12.192+.375)-.5),aaC=paa/12.192;
  float dash=1.-smoothstep(.125-aaC,.125+aaC,cyc);
  // Continental crosswalk in the hamlets (road.js encodes the offset).
  float walkOff=paint.g<-.1&&inside<.01?(.9+paint.g)*8.:9.;
  float walk=0.;
  if(walkOff<2.){
    float bar=abs(fract((coord.x+.3)/1.2)-.5)*1.2;
    walk=(1.-smoothstep(.3-fw,.3+fw,bar))*(1.-smoothstep(1.5-paa,1.5+paa,walkOff))*(1.-smoothstep(3.6,3.7,lane));
  }
  float x=lane+grain*.008;
  float edge=1.-smoothstep(.051-fw*.52,.063+fw*.54,abs(x-3.937));
  // Passing allowed both ways: a single broken line on the crown.
  float single=passPlus*passMinus;
  float centre=1.-smoothstep(.05-fw*.5,.061+fw*.55,abs(x-.115*(1.-single)));
  broken=max(broken,single);
  centre*=mix(1.,dash,broken)*smoothstep(1.6,2.,walkOff);
  // Paint lies on the scanned aggregate: the proud stone tips wear through
  // first, the fill keeps it, and the film carries the stones' shading. A
  // new overlay has crisp full lines; old ones are worn and patchy, the
  // edge line scuffed where wheels cut the bends.
  float worn=smoothstep(-.44,-.16,fine+.41*large-top.a*.57-.9*relief*(hS-.5)+.3*fresh-.1*old);
  float faded=mix(.74+.26*texture2D(fields,vec2(coord.x*.9,d*.029)).g,1.,fresh);
  float scuff=1.-.55*old*smoothstep(.55,.8,texture2D(fields,vec2(.13,d*.011)).r+.2*(texture2D(fields,vec2(coord.x*.7,d*.13)).g-.5));
  edge*=worn*scuff*(1.-bay);centre*=worn*faded;walk*=worn*(1.-.7*exp(-sq((abs(lane-1.97)-.82)*3.)));
  // Ghosts of the earlier layout on re-striped older stretches: ground-out
  // lines that leave a pale scar a little off the present ones.
  float ghost=0.;
  if(segHash>.5&&age>.3){
    float gOff=(hash21(vec2(seg,3.9))-.5)*.5;
    float gx=abs(coord.x-gOff);
    ghost=max(1.-smoothstep(.05,.06+fw,abs(gx-.115)),(1.-smoothstep(.05,.06+fw,abs(lane-3.937+.2+.25*segHash)))*step(.75,segHash));
    ghost*=(1.-centre)*(1.-edge)*smoothstep(-.3,.1,fine+large)*.22;
  }
  float lines=max(max(edge,centre),walk);
  float bead=smoothstep(.6,.9,texture2D(chip,uv*vec2(3.7,3.3)+.61).b)*lines*(.4+.6*(1.-old));
  float film=.78+.22*sat(dot(alb,vec3(1.3)));
  vec3 white=mix(vec3(.86,.85,.81),vec3(.72,.71,.67),old);
  vec3 yellow=mix(vec3(.86,.58,.1),vec3(.72,.52,.18),old);
  base=mix(base,base*1.25+vec3(.04,.04,.035),ghost);
  base=mix(base,(white+grain*.27)*film,max(edge,walk)*mix(.92,.76,old));
  base=mix(base,yellow*(1.+grain*.34)*film,centre*mix(.92,.76,old));
  roughS=mix(roughS,.5,lines);
//]
//<4
  base*=1.-.3*lines*wet; // wet paint greys
  puddle*=1.-.55*lines;
//>
//[f
  // Thermoplastic stands ~2 mm proud: up close a thin grime line traces its
  // edges, the top drapes the stones beneath, and embedded glass beads glint.
  float paintNear=1.-smoothstep(.0025,.008,chipPx);
  if(paintNear>.01){
    float rim=max(1.-smoothstep(.0,.006,abs(abs(x-3.937)-.057)),(1.-smoothstep(.0,.006,abs(abs(x-.115)-.0555)))*mix(1.,dash,broken));
    base*=1.-.35*rim*paintNear*worn*(.3+.7*age);
    vec2 bc=floor(vec2(coord.x,d-256.*floor(d/256.))*260.);
    bead=max(bead,step(.93,hash21(bc))*lines*paintNear);
  }
  // Snowplowable raised markers on the centre line every 80 ft: a cast
  // steel shoe set in a routed recess, two keels that shed the plough
  // blade and a two-way amber prism between them. Some old ones are gone.
  float rpmLens=0.;
#ifndef ROAD_LITE
  {
    float rd=d-24.384*floor(d/24.384+.5);
    float rf=1.-smoothstep(.006,.02,paa);
    if(rf>.01&&abs(rd)<.2&&abs(coord.x)<.09&&walkOff>2.){
      float missing=step(.82,hash21(vec2(floor(d/24.384+.5),5.5)))*old;
      vec2 rq=vec2(abs(coord.x),abs(rd));
      float recess=1.-smoothstep(.0,.004+fw,max((rq.x-.065)/.065,(rq.y-.16)/.16)*.065);
      float keel=(1.-smoothstep(.006,.008+fw,abs(rq.x-.045)))*(1.-smoothstep(.12,.125+paa,rq.y))*(1.-missing);
      rpmLens=(1.-smoothstep(.025,.028+fw,rq.x))*(1.-smoothstep(.018,.021+paa,abs(rq.y-.03)))*(1.-missing);
      base=mix(base,mix(vec3(.09,.088,.085)+fine*.03,vec3(.16,.155,.15)*(1.+grain*.3),1.-missing),recess*rf*.75);
      base=mix(base,vec3(.26,.26,.27)*(1.+grain*.3),keel*rf);
      base=mix(base,vec3(.5,.27,.03),rpmLens*rf);
      roughS=mix(roughS,.3,max(keel,rpmLens)*rf);
      nS.xy+=vec2(sign(coord.x)*(1.-smoothstep(.0,.006,abs(rq.x-.045)))*.6,0.)*keel*rf;
      puddle*=1.-recess*rf;
      rpmLens*=rf;
    }
  }
#endif
//]
  // Ploughed winter road (neve.js: fanghiglia).
  float slush=0.;
  ${real?'float above=1.,gritty=0.,banked=0.,lump=0.,leaning=0.;vec2 roll=vec2(0.);vec3 sporco=vec3(1.);':''}
  if(snowCover>.01&&inside<.5){
    ${real?`
    // (the scan lies turned by 16 degrees: along the road it comes back after 50 m, not after two)
    const mat2 storto=mat2(.96,.28,-.28,.96);
    vec2 qc=storto*vec2(coord.x,giro(200.))*.5,qx=storto*dFdx(presso)*.5,qy=storto*dFdy(presso)*.5;
    vec3 grana=textureGrad(snowMap,qc,qx,qy).rgb;
    float solco,cm=fanghiglia(coord,grana,solco),px=length(fwidth(coord))*.7,apre=lane>2.4?1.-argine(P.xz):0.,bocca=apre*smoothstep(2.4,3.5,lane),fango=0.;
    if(bocca>0.){vec2 m=imbocco(P.xz,dot(grana,vec3(.3,.59,.11)));cm=mix(cm,m.x,bocca);fango=m.y;solco=mix(solco,.45,bocca);}
    slush=smoothstep(-.2-22.*px,.35+30.*px,cm)*snowCover;
    // What the wheels squeezed out stands up: its slope, along the road and out.
    // (toward the sun, from the same crumbs a step farther on, fixed to the ground and never finer than a pixel. Not from dFdx of the
    // height: the card works that out for four pixels at once, and in motion it shows as a raster.)
    {vec2 verso=normalize(vec2(dot(sun,tanX),dot(sun,tanY))+vec2(1e-4,0.));float passo=max(.007,.8*px);
     float salto=dot(textureGrad(snowMap,qc+storto*verso*passo*.5,qx,qy).rgb-grana,vec3(.3,.59,.11))/passo;
     float s=fangoPende(coord,verso,px,solco,salto)*smoothstep(-.3,.8,cm)*(1.-smoothstep(25.,80.,dist));
     roll=-s*vec2(verso.y,sign(coord.x)*verso.x);}
    // Thin it is grey water with ice in it, thick it is white; beside the tracks and along the edge the spray has browned it.
    float thick=smoothstep(.1,2.6,cm);
    vec4 spr=texture2D(fields,uv*vec2(.47,.083)+.7);
    float dirt=sat(.95*exp(-solco*solco*9.)+.75*smoothstep(2.75,3.4,lane)*(1.-smoothstep(3.7,4.3,lane)))*(.35+1.1*smoothstep(.3,.7,spr.g));dirt=mix(dirt,fango,bocca);
    sporco=mix(vec3(.43,.45,.49),vec3(1.),thick)*mix(vec3(1.),vec3(.6,.54,.46),dirt)*(.9+.3*(dot(grana,vec3(.3,.59,.11))-.19));
    if(lane>2.95){
      // What rolled off the bank: single clods, and crumbs out to the wheels.
      float o=lane*${spanGLSL},line=${footGLSL}+straggle(d,sign(coord.x))+1.8*(1.-(1.-apre)*(1.-opens)),zn=1.-smoothstep(16.,50.,dist);
      float heap=smoothstep(-.05,.2,o-line);
      if(zn>0.){
        vec2 rim;vec4 z=zolle(d,o,line,rim);
        lump=smoothstep(0.,.12,z.z)*zn;
        above=mix(1.,zolleSky(z,rim),zn);
        roll=mix(roll,neveRoll(z,P,shadow,heap)*zn,max(lump,heap));
        gritty=.08*smoothstep(.5,1.,z.w)*lump;
      }
      leaning=.7*neveLean(o,line);
      gritty+=.25*smoothstep(-.4,0.,o-line)*(1.-smoothstep(.15,.9,o-line));
      banked=max(lump,smoothstep(-.5,-.02,o-line+.35*(grana.g-.19)))*snowCover;
      slush=max(slush,banked);sporco=mix(sporco,vec3(1.),banked);
    }
    // Salt dries white where the wheels do not go; in the tracks stands melt, and a dark wet rim round everything that thaws.
    float salt=(1.-slush)*smoothstep(.3,.62,spr.b+.5*(grana.r-.19)+.12*smoothstep(2.2,3.6,lane))*smoothstep(.2,.42,solco);
    float bagnato=(1.-slush)*max(1.-smoothstep(.16,.36,solco),smoothstep(-2.2,-.1,cm))*snowCover;
    base=mix(base,vec3(.4,.39,.375)*(.8+1.2*grana.g),.4*salt*(1.-bagnato));
    base*=1.-.56*bagnato;
    moisture=max(moisture*(1.-slush),.52*bagnato);
    base=mix(base,vec3(.8)*sporco,slush);
    amb*=pow(above,.65)/mix(1.,mix(1.,arm.r,.8),slush);
    arm.r=mix(arm.r,1.,slush);roughS=mix(roughS,.8,slush);`:''}
    puddle*=1.-slush;
    lines*=1.-slush;
  }
  // Rain on a fall road: leaves knocked down by the shower lie plastered
  // flat and glossy, drifted toward the edges and thinned in the tracks.
  float plaster=0.,shade=1.;vec2 curl=vec2(0.);
  // Dry days leave a drift of curled leaves banked against the berm.
  // (where real leaves lie, foglie.js, none are painted near by, wet or dry: beside them they looked like paper stickers)
  if(snowCover<.01&&inside<.5&&dist<80.${sparse?'&&dist>44.':''}){
//<5
    // Single leaves of true size and shape, each with its own place, turn and
    // colour: sparse in the open, thick in the drifts.
    float track=exp(-sq((abs(lane-1.97)-.82)/.3));
    float berm=smoothstep(3.25,4.05,lane);
    // Water carries them to the shores of the puddles and leaves them there.
    // They fall under the crowns that shed them: whole stretches stay bare.
    float lump=smoothstep(.36,.62,textureLod(fields,vec2(coord.x*.06+.3,d*.021),0.).g);
    ${real?`// (the shore without its single stones: they cut the leaves up)
    float wash=exp(-sq((mm+.6)*.5)),chance=rainCloud*(.5*smoothstep(3.,3.95,lane)+.1*(1.-smoothstep(.2,.7,lane))+.42*wash-.1)*(1.-.9*track)*(.15+1.15*lump)*(1.-.85*opens*smoothstep(3.,3.9,lane))${sparse?'*smoothstep(44.,60.,dist)':''};`:`
    float chance=rainCloud*(.06+.6*smoothstep(2.8,3.95,lane)+.14*(1.-smoothstep(.2,.7,lane))+.18*puddle+.32*shore)*(1.-.85*track)*(.22+1.08*lump);`}
    float dry=1.-rainCloud,strewn=dry${sparse?'*smoothstep(44.,60.,dist)':''};
    // The drift lies along the edge; the pull-off beyond is swept by wheels and
    // wind. Above the tree line nothing sheds any.
    float yard=smoothstep(4.55,5.5,lane),lofty=${altiGLSL('P.y')};
    chance=max(chance,strewn*(.012+.62*berm*berm*(1.-yard*(.9-.45*lump)))*(.6+.8*top.g))*(1.-.6*yard*rainCloud)*(1.-.95*lofty);
    float swept=strewn*(1.-berm)*(.07*track+.06*(1.-lump)-.035)+.16*lofty+.05*yard;
    // How far the shadow of a leaf falls that stands about a centimetre proud.
    vec2 thrown=-vec2(dot(sun,tanX),dot(sun,tanY))*.012*dry/max(.25,dot(sun,norm));
    float zone=textureLod(fields,vec2(coord.x*.05,d*.041),0.).b,blur=smoothstep(.014,.04,paa);
    for(int k=0;k<3;k++){
      float g=k==0?.17:k==1?.21:.26,t=float(k)*.55+.2;
      mat2 turn=mat2(cos(t),sin(t),-sin(t),cos(t));
      vec2 lp=turn*vec2(coord.x,d)/g,lc=floor(lp);
      float h1=hash21(lc+.37+float(k)*7.),h2=hash21(lc+5.1+float(k)*3.),h3=hash21(lc+9.7);
      ${real?`// No two are of one size: young maples and birch a thumb long, a sugar maple a hand.
      float grown=fract(h1*71.3),size=g*mix(.2,.68,grown*(.45+.55*grown))*(h3<.6?1.:.8),a=h2*6.2832,e=paa/size*.7;`:'float size=g*(.42+.24*h3),a=h2*6.2832,e=paa/size*.7;'}
      mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
      vec2 cell=fract(lp)-.5,q=rot*(cell-(vec2(h1,fract(h1*57.3))-.5)*.34)*g/size,qs=q-rot*(turn*thrown)/size;
      float r2=dot(q,q),rs=dot(qs,qs);
      if(min(r2,rs)>.42)continue; // most pixels leave here, before any lookup
      // The drift is read at the middle of the leaf, so none is cut in half.
      vec2 at=(lc+.5)*g*turn;
      float drift=textureLod(fields,at*vec2(.37,.29)+float(k)*.37,0.).r*.62+textureLod(fields,at*1.9+.23,0.).g*.38;
      ${real?`// In the rain they lie in heaps and washed rows, and the open lane is all but bare.
      drift=mix(drift,.5+1.45*(drift-.5),rainCloud);`:''}
      float lies=step(.012,mix(.3${real?'-.13*rainCloud':''},.66,sat(chance))-swept+.17*(h1-.5)${real?'*(1.-.5*rainCloud)':''}-drift);
      if(lies<=0.)continue;
      float edge,rib;
      if(h3<.6){ // maple: five lobes round the end of the stem
        q.y+=.12;
        float b=atan(q.x,q.y),r=length(q);
        edge=.62*mix(1.,.34,smoothstep(.2,3.14,abs(b)))*(.74+.26*cos(6.5*b)+.045*cos(29.*b))-r;
        rib=(1.-smoothstep(.0,.05+e,abs(sin(3.25*b))*r))*step(abs(b),2.3);
      }else{ // beech and birch, oak
        float oak=step(.86,h3);
        edge=(mix(.27${real?'*(1.-.95*q.y)+.006*cos(q.y*95.)':''},.19+.055*cos(q.y*27.),oak)*(1.-4.*q.y*q.y)-abs(q.x))*.9; // widest below the middle, a drawn-out tip
        rib=1.-smoothstep(.0,.03+e,abs(q.x));
      }
      float cover=smoothstep(-e,e,edge);
      float m=lies*mix(cover,.34,blur)*(1.-smoothstep(28.,60.,dist));
      float rim=lies*smoothstep(-.16,0.,edge)*(1.-cover)*(1.-blur)*.45; // the film climbs its edge
      float pick=sat(.62*fract(h1*31.)+.55*zone);
      vec3 hue=pick<.27?vec3(.4,.05,.022):pick<.48?vec3(.58,.2,.035):pick<.72?vec3(.62,.42,.065):pick<.8?vec3(.34,.35,.07):vec3(.27,.14,.06);
      hue=mix(hue,vec3(.56,.36,.06),(h3<.6?.4:.15)*(1.-smoothstep(.0,.4,sqrt(r2))));
      hue*=(.62+.6*fract(h2*17.))*(1.-.28*rib*(1.-blur));
      ${real?`// Soaked through they let the asphalt show and go brown; under the wheels to pulp.
      if(rainCloud>.01){
        float aged=fract(h1*37.9);
        hue=mix(hue,mix(hue*vec3(.86,.76,.62),vec3(.15,.08,.035)*(.7+.8*aged),smoothstep(.6,1.1,aged+.5*track)),rainCloud);
      }`:''}
      if(dry>0.){
        // After a few dry days most have cured to tan and brown.
        float h4=fract(h1*91.7),h5=fract(h2*43.3);
        vec3 cured=mix(vec3(.2,.105,.045),vec3(.4,.27,.14),h5)*(.8+.4*h3);
        hue=mix(hue,mix(hue*vec3(1.08,1.05,1.05),cured,h4<.58?.88:.22),dry);
        shade=min(shade,1.-dry*.8*lies*(1.-cover)*(1.-blur)*smoothstep(.26,.02,rs)*smoothstep(.5,.4,max(abs(cell.x),abs(cell.y))));
        curl=mix(curl,dry*((vec2(h4,h5)-.5)*.75-(.9*q)*(rot*turn)),m);
      }
      base=mix(base*(1.-rim),hue,m*.96);
//>
      plaster=max(plaster,m);
    }
    puddle*=1.-.7*plaster;
    shadow*=shade;amb*=.6+.4*shade;
  }
  // Depth and footprint of the deck combs are tied to the same bay
  // survey used for axle impulses and the two close-spaced audio taps.
  float spanAA=clamp(fwidth(d),.001,.53);
  if(timedRun>.5){
    // Timing transponders read the centre of each stripe. Scrub away a
    // little of the temporary chalk on the same wheel tracks as the road.
    float split=min(abs(d-round(d/4000.)*4000.),abs(d-courseLine.x));
    float border=1.-smoothstep(3.783-fw,3.8+fw,x);
    float cover=border*smoothstep(-.493,-.172,fine+.41*large-top.a*.57)*(1.-wear*.235);
    if(abs(d-courseLine.y)<5.){
      split=abs(d-courseLine.y);
      // A three-rank chequer, filtered analytically down to the horizon.
      float linesAA=max(fw,spanAA);
      float sx=sin((coord.x+.1725)*9.106065);
      float sy=cos((d-courseLine.y)*9.106065);
      float aa=clamp(linesAA*6.28,.026,.99);
      float blocks=.5+.5*clamp(sx/aa,-1.,1.)*clamp(sy/aa,-1.,1.)*(1.-smoothstep(.072,.325,linesAA));
      vec3 flag=mix(vec3(.066,.065,.071),vec3(.895,.882,.804),blocks);
      base=mix(base,flag+grain*.19,cover*(1.-smoothstep(.509-.54*spanAA,.526+.54*spanAA,split)));
    }else{
      float center=1.-smoothstep(.079-.52*spanAA,.099+.52*spanAA,split);
      float brass=1.-smoothstep(.024-.48*spanAA,.033+.48*spanAA,abs(split-.191));
      vec3 gold=vec3(.952,.454,.047);
      base=mix(base,vec3(.857,.835,.769)+grain*.19,cover*center);
      base=mix(base,gold+grain*.124,cover*brass*(1.-smoothstep(.124,.482,spanAA)));
    }
  }
  float toothAA=clamp(fwidth(coord.x),.001,.173);
//[j
  if(paint.r<-.61){
    float along=(1.+paint.r)*2.;
    ${real?`// A plug joint, half a metre of black rubbery binder: these small bridges have no steel comb.
    float plug=1.-smoothstep(.2-.5*spanAA,.212+.5*spanAA,along+.02*(hS-.5));
    base=mix(base,vec3(.05,.049,.048)*(1.+grain*.3),plug*.9);roughS=mix(roughS,.5,plug);puddle*=1.-.6*plug;
  }
  if(false){
    float along=1.;`:''}
    float pitch=abs(fract(coord.x*10.31)-.5);
    float slot=mix(.016,.047,1.-smoothstep(.19,.28+toothAA,pitch));
    float bed=(1.-smoothstep(.159-spanAA*.55,.181+spanAA*.55,along))*(1.-smoothstep(.101,.49,spanAA));
    float seal=1.-smoothstep(slot-spanAA*.5,slot+.006+spanAA*.5,along);
    float fix=length(vec2(abs(fract(coord.x*3.51)-.5)*.2849,along-.112));
    float bolt=1.-smoothstep(.011-toothAA*.43,.016+toothAA*.45,fix);
    vec3 plate=vec3(.317,.309,.288)*(.93+grain*.19)-vec3(.123*bolt);
    plate=mix(plate,vec3(.041,.045,.049),seal);
    base=mix(base,plate,bed);
    puddle*=1.-bed;
    moisture=mix(moisture,.21,bed);
  }
//]
//[g
  float seal=1.-smoothstep(.006,.015,abs(x-4.106));
  base*=1.-.15*seal${real?'*(1.-slush)':''};
  float occlusion=1.-(.44*smoothstep(3.96,4.588,lane)+.109*shoulder)*(1.-smoothstep(4.8,5.6,lane))*(1.-slush*step(.5,terrainLightRect.w));
//]
  float ao;
  boxShade=1.-step(.01,autoOn);
  ${real?'pianta=impronta[0];asse=impronta[7];':''}
  vec3 artificial=localLight(P,playerPos,playerDir,brakePower,max(inside,lampsOn),grain,lampOutput[0],ao);
  boxShade=1.;
  if(crashLight.w>0.){
    vec3 q=crashLight.xyz-P;
    artificial+=vec3(1.,.317,.059)*crashLight.w*.63/(.31+dot(q,q));
  }
  for(int i=0;i<6;i++){
    vec4 car=cars[i];
    vec3 dp=car.xyz-P;
    if(dot(dp,dp)<1089.){
      float a;
      ${real?'pianta=impronta[i+1];asse=impronta[i+8];':''}
      artificial+=localLight(P,car.xyz,axes[i],car.w,max(inside,lampsOn),grain,lampOutput[i+1],a);
      ao*=a;
    }
  }
  // Scanned normal (OpenGL, +v along the road) carries the fine relief; the
  // procedural layer keeps only the slow heave. Paint, tar, water and slush
  // fill the texture and flatten it.
  vec2 bump=(top.br-.5)*.21+((rock.rg-.5)*.87+(grit.rg-.5)*.36)*.25;
  nS.xy*=(1.-.65*lines)*(1.-.9*puddle)*(1.-.85*slush)*(1.-.9*tar)*(1.-.4*inPatch)*(1.-.8*plaster);
  nS.xy+=tarDir*.45*(1.-slush)+curl;
  ${real?'nS.z=mix(nS.z,1.,slush);nS.xy+=vec2(sign(coord.x)*roll.y,roll.x);':''}
  // Frost heaves: on old pavement a transverse crack every 20-40 m lifts a
  // low hump (about 2 cm over 3 m), tilting the normal along the road; the
  // gravel shoulder carries two shallow wheel ruts where cars pull over.
  {
    float hk=floor(d/31.),hc=hk*31.+31.*hash21(vec2(hk,7.3));
    float hq=(d-hc)/1.6,hon=step(.45,hash21(vec2(hk,2.9)))*smoothstep(.25,.7,age);
    nS.y-=hon*.06*hq*exp(-hq*hq)*(1.-smoothstep(25.,70.,dist));
    float rq=(lane-4.42)/.13;
    nS.x-=sign(coord.x)*sideGutter*.12*rq*exp(-rq*rq)*(1.-slush);
  }
//<6
  vec2 chop=vec2(0.);
  if(inside<.88&&dist<26.&&puddle>.02){
    // [pioggia] Wind shiver: cat's paws run across the pools in the gusts;
    // between them the water lies all but still and mirrors. Two trains of
    // ripples, 11 and 4 cm long, that come in groups and never keep step: an
    // even train saws up every pole that stands in the water.
    float paw=smoothstep(.45,.95,texture2D(fields,(P.xz-gustPath)*.05).g+.4*windGust.w-.2);
    vec2 wq=vec2(uv.x,mod(d,64.)),ka=vec2(21.,52.0326),kb=vec2(-58.,139.4082);
    vec4 bend=texture2D(fields,uv*.23),sets=texture2D(fields,uv*.71+clock*vec2(.011,.037));
    // (from ten metres only the longer one is left, and alone it cut even teeth into every mirrored edge: its step wanders within a wave)
    vec2 tilt=cos(vec2(dot(wq,ka),dot(wq,kb))-clock*vec2(23.7,41.6)+vec2(19.,-29.)*bend.gr${real?'+vec2(9.,-13.)*sets.bg':''})
      *(1.-smoothstep(vec2(.5),vec2(2.2),paa*vec2(56.1,151.)))*smoothstep(vec2(.35),vec2(.7),sets.rg)*vec2(.00015,.000046);
    chop+=(ka*tilt.x+kb*tilt.y)*(.12*rain+${real?'.035+.6*paw*paw':'.1+paw*paw'})*min(1.,windGust.z*.12)*(1.-smoothstep(12.,26.,dist))*2.*puddle;
  }
  if(inside<.88&&dist<16.&&(rain>.025||forest*puddle>.1)){
    // Drops strike the film between the pools too, shorter lived there.
    // After the rain the trees go on dripping: a ring here and there.
    // (at speed no eye and no film can hold a ring beside the car)
    float strength=max(puddle,${real?'.42*smoothstep(-2.5,.8,mm)':'.3'}*moisture*(1.-lines))*(1.-inside)*(1.-smoothstep(5.,16.,dist))${real?'*(1.-smoothstep(2.2,6.,runPace/dist))':''};
    if(strength>.02){
      vec2 drops=rings(uv*3.1+.77,clock*1.15,9.7)*1.1;
      if(rain>.025)drops+=rings(uv*4.7,clock*1.5,1.3)+rings(uv*6.9+.41,clock*1.9,5.1)*.8;
      chop+=drops*strength*.2*(1.+.45*front);
    }
  }
  if(runOff>.02&&dist<42.){
    // It runs in small surges, steep in front, and carries its wrinkles along.
    float s=mod(d+clock*sign(slope)*(.55+7.*min(.1,abs(slope))),64.);
    float a=texture2D(fields,vec2(lane*2.3,s*.46875)).g,b=texture2D(fields,vec2(lane*2.3,(s+.06)*.46875)).g;
    float surge=fract(s*sign(slope)*1.09375+.7*a);
    chop+=vec2((a-.5)*.09,(b-a)*.9-sign(slope)*.07*exp(-surge*8.))*${real?'.55*':''}runOff*(1.-smoothstep(16.,42.,dist));
  }
  vec3 nr=normalize(tanX*(nS.x+chop.x)+tanY*(nS.y+chop.y)+norm*max(nS.z,.2)+vec3(bump.x,0.,bump.y)*(.273-.208*puddle));
//>
  // Grazing sun rakes the scanned relief.
  float micro=mix(1.,clamp(dot(nr,sun)/max(dot(norm,sun),.03),0.,2.2),.8);
  vec3 halfWay=normalize(v+sun);
  float nH=sat(dot(nr,halfWay));
  float fres=pow(1.-sat(dot(norm,v)),3.16);
//<7
  // ---- [pioggia] the film and the pools as mirrors ----
  // Water's own Fresnel (.02 straight down, all of it at the horizon). Over
  // the rough film only the facets that face the ray give it back, so it
  // keeps half; a pool keeps everything, with a little added close by,
  // where a photographer would have turned his polariser the other way.
  float graze=1.-sat(dot(norm,v)),g5=sq(sq(graze))*graze;
  ${real?'float drowned=smoothstep(-6.5,1.,mm)*wet*(.35+.65*sat(rain*2.));':''}
//>
  // The map is what one sees from as far below the road at the car as the eye is above
  // it. Farther on the road bends and tilts, and a point that is off that plane showed the
  // wrong piece of it: follow the ray off its own surface instead, out to where the
  // trees stand. On the plane itself both are the same place.
  vec4 clip=mirrorVP*vec4(${real?'P+reflect(-v,norm)*38.':'P'},1.);
  vec2 uvRefl=clip.xy/clip.w*.5+.5;
  // Measure the clean footprint. Derivatives of noisy normals otherwise
  // select abrupt, very coarse mip levels within a single glassy puddle.
  vec2 texels=uvRefl*vec2(textureSize(mirrorMap,0));
  vec2 du=dFdx(texels),dv=dFdy(texels);
  float footprint=.5*log2(max(1.,max(dot(du,du),dot(dv,dv))));
  // A water film fills the asphalt texture: wet wheel paths mirror sharply.
//<8
  float lod=min(3.,footprint)+.2*(1.-puddle)+rough*(2.33-.95*moisture)+2.*smoothstep(120.,420.,dist)*(1.-.6*puddle)+1.1*front*(1.-.8*puddle)${real?'+.8*sat(rain*1.6)*puddle':''};
  // (where water stands between the stones its face is already flat: it mirrors in pieces, but the pieces fit together)
  // (on water the stones no longer show: only its own slow waves bend the picture, or every edge in it is a saw)
  float distortion=mix(.061,${real?'.0012':'.004'},${real?'max(sqrt(puddle),drowned*drowned)':'puddle'})*(.4+.6*(1.-smoothstep(6.,150.,dist)));
  vec2 ripples=${real?'(top.rb-.5)*.0028+(grit.rg-.5)*.0002':'(top.rb-.5)*.0025+(grit.rg-.5)*.0008'};
  uvRefl+=(bump*distortion+ripples*puddle)*vec2(.694,1.278);
  // A slope of the water turns the mirrored ray by twice its angle: up the
  // picture (toward y 0, the zenith) where it leans to the eye. What leans
  // away mirrors the road itself, which is dark.
  vec2 vg=normalize(v.xz+1e-5);
  float grainy=.05*moisture*(1.-puddle)${real?'*(1.-.85*drowned*drowned)':''};
  vec3 lean=tanX*(chop.x+nS.x*grainy)+tanY*(chop.y+nS.y*grainy);
  float toward=clamp(dot(lean.xz,vg)*2.1,-.3,.3);
  uvRefl+=vec2(dot(lean.xz,vec2(-vg.y,vg.x))*.6,-max(toward,-.02));
  float away=1.-.75*smoothstep(.0,.12,-toward);
//>
  // [pioggia] A rough water film stretches each reflection toward the eye:
  // lamps, brake lights and lit windows streak down the wet road.
  // One anisotropic lookup: the hardware integrates along the streak.
  float streaky=moisture*(1.-puddle)*smoothstep(.05,.3,damp)*(1.-smoothstep(60.,140.,dist));
  vec2 uvC=clamp(uvRefl,.002,.998);
//<9
  vec3 env=bounce*1.15; // snow draws no mirror (renderer.js): the melt in the tracks takes the sky's tone
  ${real?'if(snowCover>.5){vec3 e9=fogTint(normalize(vec3(-v.x,max(v.y,.03),-v.z)));env=mix(env,mix(vec3(dot(e9,vec3(.3,.59,.11))),e9,.45)*mix(.9,.45,forest),.75);}':''}
  if(snowCover<.5){
    if(streaky>.04){
      // Three short anisotropic taps up and down the streak: one long one
      // would be blurred sideways too. The rough facets favour the sky side.
      ${real?`// The film over the stones is a thousand small mirrors at every tilt: what stands
      // over it is drawn out toward the eye, ten times as long as it is wide.
      // (where the film drowns the stones it is all but a mirror that trembles)
      float span=(.012+.15*rough*(1.-.68*drowned))*streaky,wide=max(.0014+.004*rough,span*.05);
      vec2 gx=vec2(wide,0.),gy=vec2(0.,span*.5);
      env=textureGrad(mirrorMap,uvC,gx,gy).rgb*.3+textureGrad(mirrorMap,vec2(uvC.x,max(.002,uvC.y-span*.5)),gx,gy).rgb*.24+textureGrad(mirrorMap,vec2(uvC.x,max(.002,uvC.y-span)),gx,gy).rgb*.17
        +textureGrad(mirrorMap,vec2(uvC.x,min(uvC.y+span*.45,max(uvC.y,.6))),gx,gy).rgb*.17+textureGrad(mirrorMap,vec2(uvC.x,min(uvC.y+span*.9,max(uvC.y,.6))),gx,gy).rgb*.12;
`:/*glsl*/`float ty=float(textureSize(mirrorMap,0).y);
      float px=exp2(max(0.,lod-1.3*streaky))/ty,span=(.012+.075*rough)*streaky;
      vec2 gy=vec2(0.,max(px,span*.6)),o=vec2(0.,span);
      env=textureGrad(mirrorMap,uvC,vec2(px,0.),gy).rgb*.42
        +textureGrad(mirrorMap,vec2(uvC.x,max(.002,uvC.y-o.y)),vec2(px,0.),gy).rgb*.36
        +textureGrad(mirrorMap,vec2(uvC.x,min(uvC.y+o.y*.7,max(uvC.y,.5))),vec2(px,0.),gy).rgb*.22;`}
    }else env=textureLod(mirrorMap,uvC,lod).rgb;
  }
  float valid=mix(smoothstep(0.,.04,min(min(uvRefl.x,uvRefl.y+.04),min(1.-uvRefl.x,1.-uvRefl.y))),1.,step(.5,snowCover));
  // The map shows what lies ahead. Behind (the driver's mirrors) the film
  // takes the tone of the trees or the sky, or the road looks snowed over.
  if(clip.w<.01){env=bounce*mix(1.,.4,forest);valid=1.;}
  float reflectivity=${real?'(.02+(.58+.34*drowned+.1*sat(rain*3.))*g5+(.03+.04*sat(rain*3.))*graze)*(1.-.5*plaster)':'(.03+.56*g5+.05*graze)'}*moisture*(1.-puddle)+mix(${real?'.34':'.21'},1.,g5)*puddle*away+.03*fres;
  reflectivity*=(1.-lines*.34*(1.-puddle))*smoothstep(0.,.135,damp);
  reflectivity*=valid*(1.-.61*shoulder*(1.-puddle)*(1.-opens))*(1.-smoothstep(500.,900.,dist));
  // By day low beams are nothing beside an overcast sky.
  artificial*=${real?'mix(1.,mix(mix(.32,.07,snowCover),1.,dusk),rainCloud*(1.-inside))':'mix(1.,mix(.32,1.,dusk),rainCloud*(1.-snowCover)*(1.-inside))'}; // (on snow by day less than nothing: it painted the road cream beside a blue verge)
//>
  vec3 c=base*(amb+sunColor*shadow*micro+artificial*.84)*occlusion;
  // Snow in shade takes the blue of the open sky.
  c*=mix(vec3(1.),vec3(.88,.95,1.1),slush*(1.-shadow)*(1.-rainCloud)*(1.-inside));
  ${real?`if(slush>.01)c=mix(c,neveLit(P,normalize(norm+tanX*(sign(coord.x)*(roll.y+leaning))+tanY*roll.x),shadow,above,gritty,roll)*sporco+vec3(.7)*sporco*artificial*.84,slush);`:''}
  c=mix(c,env,reflectivity);
//[h
  // GGX lobe on the scanned roughness (F0 .04, paint and patches smoother).
  float a2=sq(sq(max(roughS,.12))),dg=nH*nH*(a2-1.)+1.;
  float ggx=a2/(3.1416*dg*dg)*(.04+.96*pow(1.-sat(dot(v,halfWay)),5.))*.25/max(dot(nr,v),.2)*smoothstep(0.,.08,dot(nr,sun));
  float spec=ggx*arm.r*.8+moisture*.287*pow(nH,284.)+puddle*1.91*pow(nH,1441.)+tar*.21*pow(nH,96.);
//]
  // Glass beads in the paint return headlamps and low sun to the driver.
  c+=bead*(keyLight*.11*pow(sat(dot(v,sun)),6.)+artificial*.22)*(1.-puddle);
  c+=rpmLens*vec3(1.,.55,.08)*(artificial*.9+keyLight*.08*pow(sat(dot(v,sun)),4.));
  float quartz=${real&&!lite?'0.':'smoothstep(.601,.891,rock.b+.204*grit.b-.163*wear)'}; // (on dark asphalt it lay in white blots; manto.js has stones for that)
  float sparkle=pow(nH,114.)*quartz*(1.-.86*puddle);
  ${real?`vec3 blaze=vec3(0.);
  // Sun on wet asphalt glitters, stone by stone; as one even sheet it burnt white
  // holes of two metres into the road wherever it came through the trees.
  float wink=smoothstep(.5,.84,grit.b*.55+rock.b*.45+.2*(top.r-.5));
  spec=mix(spec,ggx*arm.r*.8+(moisture*.287*pow(nH,284.)*(1.-puddle)+tar*.21*pow(nH,96.))*mix(.12,1.9,wink)+puddle*1.91*pow(nH,1441.),wet);`:''}
  ${real?'blaze+=':'c+='}keyLight*(spec+.267*sparkle)*shading;
  // Wet asphalt toward a low sun: the water film over the rough aggregate
  // stretches the highlight into a long glittering column below the sun.
  // Tight in azimuth, loose in elevation; the grain breaks it into points.
  vec3 mirrorRay=reflect(-v,nr);
  float azimuth=dot(normalize(mirrorRay.xz+1e-4),normalize(sun.xz));
  float lift=mirrorRay.y-sun.y;
  float column=pow(sat(azimuth),420.)*exp(-lift*lift*38.);
  float speck=smoothstep(.52,.86,grit.b*.6+rock.b*.4+.25*(top.r-.5));
  ${real?'blaze+=':'c+='}keyLight*column*moisture*(1.-.5*puddle)*${real?'(.06+2.1*speck*speck)':'(.35+2.6*speck)'}*shading*(1.-rainCloud)*(1.-slush)*(1.-smoothstep(60.,160.,dist));
  ${real?`// (what is brighter than two skies is only white on a screen)
  c+=blaze/(1.+dot(blaze,vec3(.3,.59,.11))/(1.9*dot(bounce,vec3(.3,.59,.11))+.25)*wet);`:''}
//[i
  // Polished aggregate catches the low sun; a grazing sheen toward it.
  c+=keyLight*(pow(nH,160.)*stoneSpec*(1.-lines)*.55+fres*.05*(1.-moisture)*sunShaft(-v))*shading*(1.-slush);
//]
  if(terrainLightRect.w>.5){
    // At a flat angle even dry asphalt throws on some of the low sky ahead:
    // the road grows paler with distance and takes the colour of that sky.
    vec3 ahead=fogTint(normalize(vec3(-v.x,.05,-v.z)))*(1.-.45*wood)+crownGlow*vec3(.8,1.,1.2)*.5*wood;
    c+=ahead*pow(1.-sat(dot(norm,v)),5.)*mix(.02,.046,1.-smoothstep(.1,.42,sun.y))*arm.r*(1.-moisture)*(1.-.5*lines)*(1.-slush)*(1.-inside);
  }
  if(inside>.01){
    // Reflected area lights stretch across damp, banked concrete.
    vec3 R=reflect(-v,nr);
    float h=max(.062,R.y);
    vec3 ray=R*(6.28/h);
    float rx=coord.x+dot(ray.xz,vec2(-playerDir.z,playerDir.x));
    float rs=d+dot(ray,playerDir);
    float width=abs(abs(rx)-2.42);
    float dl=abs(mod(rs,8.)-4.);
    float bar=exp(-width*.94-max(0.,dl-1.12)*.81);
    c+=paint*(.07*pool*lampPhase+bar*(.048+.205*puddle))*smoothstep(.06,.434,h);
  }
//<10
  if(snowCover>.5){
    // The wind carries loose powder over the road, low and in long snakes
    // that catch up with one another. Flat along the road they close up.
    vec2 q=P.xz-gustPath*1.35,l=vec2(dot(q,windGust.xy),dot(q,vec2(-windGust.y,windGust.x)));
    l.y+=.5*sin(l.x*.21+sin(l.x*.083)*2.)+.22*sin(l.x*.57+l.y*.3);
    float snake=texture2D(fields,l*vec2(.0125,.105)).g*.62+texture2D(fields,l*vec2(.043,.37)+.4).r*.38;
    float gone=texture2D(fields,(P.xz-gustPath)*.0061+.17).g;
    float drift_=smoothstep(.5,.74,snake+.22*(gone-.5))*(.35+.65*windGust.w)*(1.-inside);
    c=mix(c,(amb*.9+sunColor*shadow*.55)*vec3(.86,.89,.94),drift_*(.16+.5*smoothstep(.8,.985,graze)));
  }
  // A wet road throws the beams on, away from the driver.
  c+=artificial*(.21*(1.-.7*soaked)+moisture*.04+fine*.14*(1.-soaked));
  c*=ao;
  ${real?`
  // The sky they take away; where the sun reaches past a car, less of it shows.
  float sole=dot(sunColor,vec3(.21,.72,.07))*shadow;
  sole/=sole+dot(amb,vec3(.21,.72,.07))+1.e-4;
  c*=mix(cielo,1.,.85*sole*smoothstep(-.05,.3,accanto));`:''}
  if(damp>.05&&snowCover<.5){
    // [pioggia] Tail lamps and headlights stand in the wet road as columns.
    float a2=sq(mix(.095,.021,puddle)+.1*(1.-moisture)*(1.-puddle)),k=max(.5*moisture*(1.-puddle),.8*puddle);
    vec3 up=normalize(norm+(nr-norm)*mix(.22,.6,puddle));
    vec3 lit=wetLamps(P,v,up,playerPos,playerDir,lampOutput[0],lampSeats[0],lampSides[0],brakePower,lampsOn,a2);
    for(int i=0;i<6;i++){
      vec3 dp=cars[i].xyz-P;
      if(dot(dp,dp)<16000.)lit+=wetLamps(P,v,up,cars[i].xyz,axes[i],lampOutput[i+1],lampSeats[i+1],lampSides[i+1],cars[i].w,lampsOn,a2);
    }
    float nv=max(dot(up,v),.02);
    for(int i=0;i<wetLampCount;i++)lit+=wetLampTone[i]*wetLampAt[i].w*lampColumn(wetLampAt[i].xyz-P,v,up,nv,a2);
    c+=lit*k*(1.-.61*shoulder*(1.-puddle))${real?'*(1.+1.6*sat(rain*2.))':''};
  }
  if(front>.01){
    // Where a sheet of rain lands, its spray runs over the asphalt with the
    // wind: seen flat along the road it is a pale breath in long streaks.
    vec2 q=P.xz-gustPath*1.2,l=vec2(dot(q,windGust.xy),dot(q,vec2(-windGust.y,windGust.x)));
    float runs=texture2D(fields,l*vec2(.021,.17)).g*.6+texture2D(fields,l*vec2(.052,.43)+.4).r*.4;
    // (any stronger, and the lanes of the wind lie across the road like a zebra crossing)
    c=mix(c,bounce*${real?'.72':'1.05'},${real?'front*front*smoothstep(.42,.8,runs)*(.02+.06*smoothstep(.84,.985,graze))':'front*smoothstep(.4,.72,runs)*(.04+.3*smoothstep(.84,.985,graze))'});
  }
  ${real?`if(rain>.05&&inside<.5){
    // What the drops throw up stands a hand high over the whole road as fine spray:
    // looking down one sees through it, along the road it lies like breath, thicker in the gusts.
    float along=1./max(.02,dot(norm,v)),drift=texture2D(fields,(P.xz-gustPath*.6)*.031).g;
    c=mix(c,mist*1.12+keyLight*.05,(1.-exp(-along*.0062*rain*(.2+1.1*drift+1.3*front)))*(1.-smoothstep(200.,420.,dist))*(1.-inside));
  }`:''}
//>
  // A pool shows a picture that moves otherwise than the road: .94 tells the film
  // (optics.js) not to smear it with the ground and to trust the last frames less.
  gl_FragColor=vec4(aerial(c,P),${real?'puddle*step(dist,160.)>.5&&snowCover<.5&&passId<.5?.94:1.':'1.'});
}`
const groundFrag=forestGLSL+soilGLSL+alpineSurface+groundScanGLSL+cliffGLSL+cliffBumpGLSL+(real?ledgeGLSL:'')+/*glsl*/`
uniform sampler2D schist,chip,slate;
uniform float damp,cliffRelief;
uniform vec2 canopySample;
uniform float trapasso;
`+highland+/*glsl*/`
void main(){
  if(P.y<.3)discard;
  vec3 n=normalize(N);
  float alpine=highPass(P);
  if(passId>2.5){
    // Lake reflection pass: the distant canopy colour is enough.
    gl_FragColor=vec4(aerial(highlandColour(P,n),P),1.);
    return;
  }
  if(passId>.5){
    vec3 hill=mix(vec3(.293,.269,.221),vec3(.204,.238,.084),smoothstep(.142,.862,n.y));
    float small=texture2D(fields,P.xz*.17).r;
    hill*=.83+.294*small;
    hill=mix(hill,vec3(.2,.2,.19)*(.7+.6*small),(1.-smoothstep(.57,.77,n.y))*smoothstep(.3,1.2,abs(coord.x)-4.25));
    if(alpine>.04)hill=mix(hill,firn(small,.52),snowDepth(P,n,alpine,small,paint.r));
    hill*=ambientLight(n,P)+keyLight*(.079+sat(dot(n,sun)))*surfaceLight(P,n);
    gl_FragColor=vec4(aerial(hill,P),1.);
    return;
  }
  float delta=coord.y-odometer;
  float reach=abs(delta)/(delta>0.?terrainReach.x:terrainReach.y);
  if(reach>.68){
    float cover=smoothstep(.878,.992,reach);
    float phase=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso);
    if(cover>phase)discard;
    if(reach>=.837){
      gl_FragColor=vec4(aerial(highlandColour(P,n),P),1.);
      return;
    }
  }
  vec3 r=normalize(cameraPosition-P);
  // Real routes: mapped land cover (light.js coverAt) makes the cover local:
  // canopy thins the woodland floor, lawns are mown, rock is bare.
  vec4 cv=coverAt(P.xz);
  // NLCD "developed, open space" paints a ~30 m lawn strip along every
  // road; inside a wooded stretch that strip is woodland to the verge.
  cv.r=max(cv.r,cv.g*forest*.9);cv.g*=1.-.85*forest;
  float forest=forest*cv.r;
  // Faces are wound uphill. Flipping an interpolated normal at the eye
  // terminator put a straight black seam through an otherwise smooth bank.
  vec4 imprint=groundContact(P);
  vec2 tuv=coord;
  vec2 uv=vec2(abs(tuv.x)+P.y*.32,tuv.y);
  vec2 vert=vec2(tuv.y+P.x*.132,P.y+abs(tuv.x)*.264);
  vec4 rock=texture2D(schist,uv*.513);
  vec4 stone=mix(texture2D(slate,vert*.158),texture2D(schist,uv*.203),smoothstep(.247,.867,n.y));
  vec4 large=texture2D(fields,uv*.027);
  // Cracks run across the cut, while water drains down its exposed faces.
  // Read the same fields on the two banks so the gravel at the foot of the
  // slope shares its colour with the rock it has broken away from.
  vec4 flint=texture2D(chip,uv*.743);
  vec2 runoff=vert*vec2(.256,.032)+vec2(large.g*.038,large.a*.123);
  vec4 seam=texture2D(fields,runoff);
  float dist=length(cameraPosition-P);
  float nearRock=1.-smoothstep(27.,72.,dist);
  float wall=1.-smoothstep(.42,.82,n.y);
  float detail=stone.b*.6+rock.b*.35+large.y*.21-.56;
  float fine=(flint.b-.475)*nearRock;
  float edge=smoothstep(.22,1.,abs(coord.x)-4.21);
  float exposed=stone.a*.53+rock.b*.25+large.b*.22;
  float ravine=smoothstep(.54,.77,seam.r*.63+seam.a*.24+rock.a*.13);
  float channel=ravine*wall;
  float band=abs(large.a-.51+.11*(stone.b-.51)+.17*(rock.a-.5));
  float strata=(1.-smoothstep(.013,.029+fwidth(band),band))*wall;
  float dampStone=damp*(.32+.46*ravine+.19*wall);
  float shelf=n.y+.32*(stone.a-.5)+.47*(large.r-.5)+.31*(rock.a-.5)+.12*forest;
  // Swales, pockets between strata and disaggregated granite. A few
  // broad mats of fine liverwort break the large, bare incline below a cut.
  vec2 growthUV=vert*vec2(.082,.126)+vec2(.063,.126)*(seam.ra-.5);
  vec3 matNoise=texture2D(fields,growthUV).rgb;
  float shelter=smoothstep(.411,.633,.52*matNoise.g+.271*matNoise.b+.209*seam.g+
                            .21*(stone.b-.49)+.179*(flint.b-.47));
  float colony=edge*wall*shelter*(1.-alpine);
  float m=smoothstep(.503,.817,shelf+.13*ravine+.226*colony)*(1.-.85*cv.a);
  float moss=smoothstep(.59,.75,seam.g+.22*(rock.b-.52)+.22*channel);
  // October verge: cured straw and faded olive sod, a little late green.
  float cure=sat(stone.a+large.r*.6-.33);
  vec3 grass=mix(vec3(.15,.135,.062),vec3(.4,.34,.19),cure);
  grass=mix(grass,vec3(.16,.19,.07),.28*smoothstep(.55,.8,matNoise.g));
  grass+=.335*detail+.206*fine;
  // A fresh fall of leaves: drifts of scarlet, orange and gold over older
  // brown duff, thickest under the canopy and in the hollows.
  float litter=smoothstep(.3,.66,large.b*.601+rock.a*.399+.34*fine)*(.42+.58*forest);
  // Under the canopy this month's leaves cover nearly all of the floor.
  litter=mix(litter,.62+.38*litter,forest*smoothstep(.75,.9,n.y));
  // Triplanar, so the leaves keep their size on steep banks instead of
  // smearing down the face.
  vec3 tw=pow(abs(n),vec3(4.));tw/=tw.x+tw.y+tw.z;
  vec3 drop=texture2D(fields,P.xz*1.73).rgb;
  if(tw.y<.97)drop=drop*tw.y+texture2D(fields,P.zy*1.73+.37).rgb*tw.x+texture2D(fields,P.xy*1.73+.71).rgb*tw.z;
  // Mostly cured tan and brown litter; this year's coloured leaves lie in
  // patches under the maples, scarlet only here and there.
  float maple=smoothstep(.5,.72,texture2D(fields,P.xz*.045+vec2(.3,.6)).g+.25*(drop.g-.5));
  vec3 fresh=mix(vec3(.36,.24,.13),vec3(.5,.38,.22),smoothstep(.35,.7,drop.r));
  vec3 bright=mix(vec3(.58,.36,.1),vec3(.6,.46,.13),smoothstep(.5,.7,drop.g));
  bright=mix(bright,vec3(.52,.14,.06),smoothstep(.7,.82,drop.r)*.7);
  fresh=mix(fresh,bright,maple*smoothstep(.4,.6,drop.b));
  fresh=mix(vec3(.2,.14,.08),fresh,smoothstep(.3,.6,drop.b+.2*forest));
  grass=mix(grass,fresh*(1.+.9*detail)+.2*fine,litter*.82);
  // Hay meadows in open country: mown swaths in two tones following each
  // field, cured and pale, with the uncut margin left near the verge.
  float open=(1.-forest)*smoothstep(.82,.95,n.y)*smoothstep(6.4,8.,abs(coord.x)+.8*(large.g-.5))*(1.-alpine);
  if(open>.01){
    float lot=texture2D(fields,P.xz*.0035+.13).r*6.2832;
    float swath=sin(dot(P.xz,vec2(cos(lot),sin(lot)))*1.1);
    float aa=1.-smoothstep(.15,.6,fwidth(dot(P.xz,vec2(cos(lot),sin(lot)))*1.1));
    vec3 hay=mix(vec3(.47,.4,.22),vec3(.39,.34,.18),.5+.3*swath*aa);
    hay=mix(hay,vec3(.3,.33,.15),.25*smoothstep(.55,.8,matNoise.g));
    grass=mix(grass,hay*(.88+.22*large.r)+.15*fine,open*.85);
  }
  // Mown yards, verges and greens: short October lawn, still green.
  if(cv.g>.01){
    vec3 lawn=mix(vec3(.13,.17,.06),vec3(.22,.25,.1),large.r)*(.85+.3*matNoise.g)+.12*detail;
    grass=mix(grass,lawn,smoothstep(.05,.6,cv.g)*.9);
  }
  vec3 sand=vec3(.287,.253,.209)+detail*.275+fine*.38;
  vec3 granite=mix(vec3(.192,.211,.228),vec3(.571,.492,.398),exposed);
  granite+=detail*.612+.31*fine;
  granite*=1.-.281*strata-.31*channel;
  granite=regionalRock(granite,P,rock.a,stone.b);
  // Cut faces read grey (iron stain only in the seep streaks below), with
  // the joints and partings sunk into deep shade.
  granite=mix(vec3(dot(granite,vec3(.3,.59,.11)))*vec3(.96,.98,1.01),granite,.3);
  granite*=mix(.55,1.,smoothstep(.18,.5,stone.b+.2*(rock.a-.5)))*(1.-.25*strata*wall);
  vec3 calcite=vec3(.397,.389,.348)*(.788+.597*seam.g+.638*fine);
  granite=mix(granite,calcite,wall*smoothstep(.469,.733,matNoise.r+.147*detail)*.679);
  vec3 velvet=mix(vec3(.143,.153,.045),vec3(.371,.398,.149),sat(.117+.69*rock.a+.211*large.b));
  granite=mix(granite,velvet*(.829+.411*stone.b+.47*detail+.54*fine),colony*.792);
  granite=mix(granite,grass,moss*(.204+.401*forest+.158*ravine));
  // Seeps: narrow dark streaks of wet rock and black algae running down the
  // face below joints, with a rusty iron stain where they spread out.
  vec2 seepUV=vec2(dot(P.xz,vec2(.71,.71))*.31+.05*P.y,P.y*.011);
  float seepN=texture2D(fields,seepUV).g*.7+texture2D(fields,seepUV*vec2(3.1,2.)).g*.3;
  float seep=smoothstep(.6,.76,seepN)*wall*edge*(.55+.45*forest);
  granite=mix(granite,granite*vec3(.42,.44,.4)+vec3(.012,.016,.01),seep*.8);
  granite=mix(granite,granite*vec3(1.35,.95,.66),smoothstep(.5,.6,seepN)*(1.-smoothstep(.6,.7,seepN))*wall*edge*.65);
  // Ledges catch moss and fallen leaves; sun-dried faces carry pale lichen.
  float ledge=smoothstep(.55,.8,n.y)*(1.-smoothstep(.85,.97,n.y))*edge;
  granite=mix(granite,mix(velvet,fresh,.55+.45*smoothstep(.4,.7,drop.b)),ledge*.75);
  float lichenDots=smoothstep(.72,.8,texture2D(fields,P.xz*.9+P.y*.7).b)*wall*edge*(1.-seep);
  granite=mix(granite,vec3(.56,.58,.5),lichenDots*.45);
  grass=mix(grass,grass*vec3(1.12,.94,.82),alpine);
  float talus=smoothstep(.528,.79,large.g*.39+flint.a*.253+rock.a*.357+.197*(1.-edge));
  float lip=(1.-smoothstep(5.2,8.4,abs(coord.x)))*(1.-wall);
  vec3 col=mix(sand,mix(granite,grass,m),edge);
  col=mix(col,sand*vec3(.964,1.,1.054),talus*lip);
  // Soil darkens under the surveyed footprint, transitioning to
  // mineral fragments, moss and fractured rock at each actual boundary.
  float crease=sat(imprint.z+(stone.a-.5)*.51*imprint.z);
  float concavity=imprint.y*(.793+.312*rock.a+.238*(seam.r-.532));
  float green=forest*.57+.353*moss+.149*damp+.153*channel+.092*(1.-alpine)+.33*colony;
  vec3 shale=mossAndGravel(vec3(.172,.156,.121),vec3(.328,.302,.273),P,rock.b,stone.b,
                           .581+.35*(stone.a-.5),green);
  col=mix(col,shale,crease*.865*(1.-.7*alpine));
  float mulch=concavity*(1.-crease)*forest;
  col=mix(col,vec3(.191,.126,.062)*(.52+flint.b),mulch*.481);
  col*=1.-dampStone*(.217-.099*m);
  float sh=surfaceLight(P,n);
  float snow=snowField(P,normalize(N),alpine,stone.b,paint.r,.68*flint.a+.32*seam.g)*mix(edge,1.,snowCover);
  vec3 micro=vec3(rock.r-.5,stone.g-.5,stone.r-.5);
  micro.xz+=(flint.rg-.5)*nearRock*.277;
  micro.y+=strata*.143-channel*.086;
  float duffAmount=sat(forest*(.417+.52*m+.291*litter)+.307*moss-.391*crease-.257*wall+.566*colony);
  float weight=(1.-smoothstep(14.,34.,dist))*(.943-.197*m)*(1.-.3*wall);
  // Bare cliff (below) needs no litter grains; nor does anything past 34 m.
  float cliff=1.-smoothstep(.57,.77,normalize(N).y+.1*(large.g-.5));
  weight*=1.-cliff;
  if(weight>.002)duff(col,micro,P,n,r,large,seam,dist,duffAmount,weight);
  // Near ground: scanned layers (terreno.js) replace the procedural colour
  // and micro relief. Weights from cover, slope, moisture and the shoulder.
  float scanNear=(1.-smoothstep(28.,46.,dist))*smoothstep(.45,.7,n.y)*(1.-.8*alpine);
  float rough=.9,height=.5;
  if(scanNear>.01){
    float conifer=smoothstep(.55,.72,texture2D(fields,P.xz*.013+.7).b);
    float shoulder=1.-smoothstep(0.,.9,abs(coord.x)-4.35+.6*(large.g-.5));
    float wood=forest*(1.-snowCover);
    // Low-frequency patch masks break the litter into bare dirt, moss in
    // the shade, this week's yellow and orange fall and older brown leaves.
    vec4 patchy=texture2D(fields,P.xz*.037+vec2(.53,.19));
    float bare=smoothstep(.6,.78,patchy.b+.3*(large.g-.5)+.25*(1.-n.y))*(1.-snowCover);
    float fresh=smoothstep(.45,.65,patchy.r+.25*(drop.b-.5));
    float shady=(1.-sh)*smoothstep(.45,.7,patchy.g);
    float w[10];
    w[0]=wood*(1.-conifer)*(1.-.7*maple)*(.6+.4*large.b)*(1.-.6*fresh);
    w[1]=wood*(1.-conifer)*maple*(.5+.5*large.b);
    w[2]=(.35+.65*wood)*bare*(1.-.5*conifer)*1.3;
    w[3]=(moss*.8+concavity*.6+.4*damp+.3*colony+.9*shady)*(.3+.7*forest)*(1.-snowCover);
    w[4]=max(shoulder*3.,talus*lip);
    w[5]=((1.-forest)*.9+open)*(1.-snowCover)*(1.-shoulder);
    // Snow: a full cover, with last month's leaves at its edges and under
    // the conifers where the crowns held the fall off.
    w[6]=snowCover*(.35+1.4*conifer+1.2*shoulder+.6*smoothstep(.55,.7,patchy.a));
    w[7]=wood*(1.-conifer)*(.25+.9*fresh)*(.6+.4*maple);
    w[8]=wood*conifer*1.4;
    w[9]=snowCover*1.6*(1.-.5*conifer);
    ${real?.treeline?`// Above the tree line: no leaves. Frost-sorted grit and bare mineral
    // soil, mats of moss, sedge and low heath between the slabs.
    float alti=${altiGLSL('P.y')};
    if(alti>.001){
      float al=1.-alti;
      w[0]*=al;w[1]*=al;w[7]*=al;w[8]*=al;w[4]*=al;w[6]*=al;
      w[2]+=alti*(1.3+.8*patchy.b)*(1.-snowCover);
      w[3]+=alti*1.2*smoothstep(.45,.65,patchy.g)*(1.-snowCover);
      w[5]+=alti*1.4*smoothstep(.5,.66,patchy.r)*(1.-snowCover);
    }`:''}
    vec3 sc=col,sn=n;
    groundScan(P,r,dist,w,sc,sn,rough,height);
    // Uncut October meadow past the mown strip: cured straw thatch over the
    // scan's lawn, with darker late-green hollows (flora.js stands the tall
    // grass and goldenrod on it).
    if(open>.01){
      float l=dot(sc,vec3(.3,.59,.11));
      vec3 straw=mix(vec3(.34,.27,.14),vec3(.5,.42,.24),large.r)*(.55+2.4*l);
      straw=mix(straw,vec3(.2,.21,.1)*(.6+2.*l),.35*smoothstep(.55,.8,matNoise.g));
      sc=mix(sc,straw,open*.9${real?.treeline?"*(1.-alti)":""});
    }
    // Mown verge and lawn under the sward blades (flora.js kind 9): a fine
    // olive-and-straw thatch of the same colour as the blades and the far
    // procedural grass, so there is no ring where the geometry ends.
    float turf=(1.-wood)*(1.-shoulder)*(1.-.7*bare)*(1.-snowCover)*(1.-open)*smoothstep(.75,.9,n.y);
    if(turf>.01){
      float l=dot(sc,vec3(.3,.59,.11));
      vec3 thatch=mix(vec3(.17,.18,.075),vec3(.31,.27,.14),cure)*(.62+1.9*l);
      thatch=mix(thatch,vec3(.14,.17,.06)*(.7+1.6*l),.4*smoothstep(.5,.8,matNoise.g)+.4*cv.g);
      sc=mix(sc,thatch,turf*.7${real?.treeline?"*(1.-alti)":""});
    }
    ${real?.treeline?`if(alti>.001){
      // Anorthosite grit is pale grey; sedge and heath cure russet-gold.
      float l=dot(sc,vec3(.3,.59,.11));
      float turf=alti*smoothstep(.5,.66,patchy.r)*(1.-snowCover);
      vec3 grit=vec3(l)*vec3(1.05,1.05,1.08)*1.25;
      vec3 sedge=mix(vec3(.36,.24,.12),vec3(.42,.35,.19),patchy.a)*(.6+1.4*l);
      sc=mix(sc,mix(grit,sedge,turf),alti*.85);
    }`:''}
    sc*=1.-.35*damp;
    col=mix(col,sc,scanNear);
    micro=mix(micro,vec3(0.),scanNear);
    n=safeNorm(mix(n,sn,scanNear));
    rough=mix(.9,rough*(1.-.6*damp),scanNear);
  }
  // Woodland micro-relief off the road: pit-and-mound from old windthrow,
  // root mounds and hummocks at 1-6 m, lit as relief (a height field read
  // three times) with litter collecting in the pits.
  float hum=forest*(1.-alpine)*smoothstep(.5,2.5,abs(coord.x)-5.)*${real?'smoothstep(.38,.6,n.y)*(1.-smoothstep(120.,190.,dist))':'smoothstep(.6,.8,n.y)*(1.-smoothstep(60.,110.,dist))'};
  if(hum>.01){
    vec2 hq=P.xz+.6*(large.rg-.5);
    ${real?`// Real slopes: a coarser 10-20 m roll (spurs, slumps, old windthrow)
    // under the hummocks, so a long bank never reads as one smooth plane.
    #define HUMH(p) (texture2D(fields,(p)*.17+.23).r*.5+texture2D(fields,(p)*.43+.61).g*.25+texture2D(fields,(p)*.061+.47).b*.6)`:`#define HUMH(p) (texture2D(fields,(p)*.17+.23).r*.65+texture2D(fields,(p)*.43+.61).g*.35)`}
    float h0=HUMH(hq),hx=HUMH(hq+vec2(.25,0.)),hz=HUMH(hq+vec2(0.,.25));
    vec2 hg=vec2(hx-h0,hz-h0)*(${real?'1.5':'1.1'}/.25)*hum;
    n=safeNorm(n-vec3(hg.x,0.,hg.y));
    float pit=1.-smoothstep(.3,.5,h0);
    col*=1.-.22*pit*hum;
    concavity=max(concavity,.5*pit*hum);
  }
  float lr=0.,lunder=0.,llip=0.;vec2 ldn=vec2(0.,1.);
  ${real?`
  // October slopes past the scanned near ground: the whole floor is this
  // month's fall, orange-brown and tan drifts with yellow beech and birch
  // leaves and dark wet patches, broken at 1-5 m.
  float alt2=${altiGLSL('P.y')};
  float lf=forest*(1.-alpine)*(1.-alt2)*(1.-snowCover)*smoothstep(.3,.6,n.y)*smoothstep(1.,3.,abs(coord.x)-5.)*(1.-cv.g);
  if(lf>.01){
    // Drifts run along the contour (leaves slide and catch on the slope).
    // Triplanar on the steep banks so the drifts do not smear downhill.
    #define TRI(k,o) (tw.y>.97?texture2D(fields,P.xz*(k)+(o)):texture2D(fields,P.xz*(k)+(o))*tw.y+texture2D(fields,P.zy*(k)+(o)+.37)*tw.x+texture2D(fields,P.xy*(k)+(o)+.71)*tw.z)
    vec4 lq=TRI(.19,.37),lq2=TRI(.83,.11),lq3=TRI(.29,.29),lq4=TRI(2.9,.53);
    vec3 lc=mix(vec3(.3,.13,.045),vec3(.33,.2,.09),smoothstep(.3,.7,lq.r));
    lc=mix(lc,vec3(.42,.27,.05),smoothstep(.6,.75,lq.g+.2*(maple-.5))*.8);
    lc=mix(lc,vec3(.13,.075,.04),smoothstep(.6,.8,lq.b+.3*concavity)*.75);
    // Leaves ~1 m scale (the scans average to one tan past ~25 m) and
    // darker hollows of wet duff between lighter drifts.
    float v=(.62+.62*lq2.r+.35*(lq3.g-.5))*(.78+.44*lq4.g);
    lc*=v;
    col=mix(col,lc*(.85+.3*large.b),lf*.95*(1.-.75*scanNear));
    // Rain: dark, saturated wet leaves.
    col=mix(col,col*col*3.2,.5*damp*lf);
    col*=mix(1.,.78+.44*lq2.r*smoothstep(.2,.6,lq3.b+.3),lf*scanNear*smoothstep(12.,26.,dist));
    // The road-frame rock grain (micro) streaks down a bank: leaf-scale
    // relief from the same triplanar drifts instead.
    micro=mix(micro,vec3(lq4.r-.5,0.,lq4.b-.5)*.7+vec3(lq2.g-.5,0.,lq2.a-.5)*.5,lf*.9);
  }
  ${real?.treeline?`// Alpine floor past the scanned near ground: grey grit and rubble,
  // russet heath, gold sedge and dark moss mats, never a lawn.
  float alF=alt2*(1.-snowCover)*smoothstep(.3,1.2,abs(coord.x)-4.4)*(1.-.45*scanNear);
  if(alF>.01){
    vec3 tw3=pow(abs(n),vec3(4.));tw3/=tw3.x+tw3.y+tw3.z;
    vec4 aq=texture2D(fields,P.xz*.11+.23)*tw3.y+texture2D(fields,P.zy*.11+.5)*tw3.x+texture2D(fields,P.xy*.11+.77)*tw3.z;
    vec4 aq2=texture2D(fields,P.xz*.6+.41)*tw3.y+texture2D(fields,P.zy*.6+.1)*tw3.x+texture2D(fields,P.xy*.6+.9)*tw3.z;
    vec3 ac=vec3(.2,.2,.205)*(.75+.5*aq2.r);
    ac=mix(ac,vec3(.24,.14,.07)*(.8+.4*aq2.g),smoothstep(.5,.62,aq.r)*.9);
    ac=mix(ac,vec3(.3,.24,.11)*(.8+.4*aq2.b),smoothstep(.55,.68,aq.g)*.8);
    ac=mix(ac,vec3(.07,.08,.04),smoothstep(.6,.72,aq.b)*.7);
    col=mix(col,ac,alF*.9);
    micro=mix(micro,vec3(aq2.r-.5,0.,aq2.a-.5)*.8,alF*.8);
  }`:''}
  // Bedrock ledges: the bedding crops out in broken horizontal bands on
  // the steeper wooded slopes (terreno.js ledgeAt, shared with the talus
  // placement in masso.js). A riser face of rock, a flatter tread on top
  // that holds the leaves, a dark damp foot.
  vec3 Nl=normalize(N);
  float lgate=smoothstep(.95,.84,Nl.y)*smoothstep(.3,.45,Nl.y)*smoothstep(1.5,4.,abs(coord.x)-5.)*(1.-cliff)*(1.-smoothstep(260.,340.,dist))*(1.-cv.g)*(1.-.7*alpine);
  if(lgate>.01){
    vec4 LG=ledgeAt(P);
    lr=LG.x*lgate;
    ldn=normalize(Nl.xz+1e-4);
    float tread=(1.-smoothstep(0.,.3,LG.z))*LG.w*lgate;
    n=safeNorm(mix(n,vec3(0.,1.,0.),.5*tread));
    float foot=smoothstep(.75,1.,LG.y)*lgate;
    // Undercut: the soft shale parting under each sandstone bed weathers
    // back, a dark shadowed band at the riser foot under a lit lip.
    float rz=(LG.z-(1.-ledgeBed.y))/ledgeBed.y;
    lunder=lr*(1.-smoothstep(.0,.4,rz));llip=lr*smoothstep(.8,1.,rz);
    col*=1.-.4*foot;
    concavity=max(concavity,.45*foot);
  }`:''}
  // Steep real terrain is bare rock (from ~40 deg, full by ~55 deg): the
  // regional scan in triplanar with beds, joints, seeps, moss on the lower
  // angle faces and soil and leaves only on the ledges. Mid slopes (26-37
  // deg) break into thin soil with scattered outcrops.
  vec3 Ns=normalize(N),dPx=dFdx(P),dPy=dFdy(P);
  float outcrop=smoothstep(.56,.72,large.r*.55+matNoise.b*.45)*smoothstep(.9,.8,Ns.y)*(1.-cliff);
  float bare=max(cliff,outcrop*.85)*smoothstep(.3,1.2,abs(coord.x)-4.25);
  ${real?'if(lr>.001){Ns=safeNorm(mix(Ns,normalize(vec3(ldn.x*.94,.34,ldn.y*.94)),lr));bare=max(bare,lr*.97);}':''}
  ${real?.treeline?`// Above the tree line: pale anorthosite slabs break through the thin
  // soil on any slope, frost-shattered at their edges.
  bare=max(bare,alt2*smoothstep(.4,.5,large.r*.5+matNoise.b*.35+.3*(1.-Ns.y)+.1*(rock.a-.5))*smoothstep(.3,1.2,abs(coord.x)-4.6));`:''}
  if(bare>.01&&cliffRelief>-.5){
    // Facets of the displaced blocks (vertex shader) light as planes.
    float relief=smoothstep(6.75,9.,abs(coord.x))*(1.-smoothstep(48.,64.,abs(coord.x)))*(1.-smoothstep(.5,.68,Ns.y))*cliffRelief;
    vec3 fn=cross(dPx,dPy);
    float fl=length(fn);
    fn=fl>1e-9?fn/fl:Ns;
    fn*=dot(fn,Ns)<0.?-1.:1.;
    ${real?'if(lr>.001){fn=safeNorm(mix(fn,Ns,lr));relief*=1.-lr;}':''}
    vec3 base=safeNorm(mix(Ns,fn,.6*relief));
    vec3 ra,rn;float rh,cav;
    cliffRock(P,dPx,dPy,normalize(mix(Ns,fn,.85)),dist,ra,rn,rh,cav);
    rn=safeNorm(rn+base-normalize(mix(Ns,fn,.85)));
    // Beds: thin Catskill sandstone courses, thick sheeting in the gneiss
    // and anorthosite. A dark parting under each overhanging bed, a lit lip.
    float sand=step(.5,cliffKind)*step(cliffKind,1.5);
    float bedT=mix(2.4,.8,sand);
    float warpB=texture2D(fields,P.xz*.011+.29).g;
    float by=(P.y+warpB*bedT*1.6+(1.-sand)*dot(P.xz,vec2(.09,.05)))/bedT;
    float bf=fract(by),aaB=fwidth(by);
    float parting=smoothstep(.9-aaB,.96,bf)*(1.-smoothstep(.985,1.,bf))*smoothstep(.5,.65,texture2D(fields,vec2(P.x+P.z,P.y*3.)*.05).r+.15*sand)*(.25+.75*sand)*(1.-smoothstep(.08,.25,aaB));
    float lipB=(1.-smoothstep(0.,.05+aaB,bf))*(1.-smoothstep(.08,.25,aaB));
    // Vertical joints, the dominant horizontal axis carrying them.
    float u=abs(Ns.x)>abs(Ns.z)?P.z:P.x;
    float jn=texture2D(fields,vec2(u*.075,P.y*.03+floor(by)*.37)).b;
    float joint=(1.-smoothstep(.01,.06+fwidth(jn),abs(jn-.5)))*smoothstep(.45,.6,texture2D(fields,vec2(u,P.y)*.021+.61).g)*(1.-smoothstep(.006,.02,fwidth(jn)));
    // Blasted blocks: fracture planes at their own angles (cells on the
    // face, bed-aligned in the sandstone). Joints between them wander
    // (domain-warped) and read by depth: occlusion falling into the crack
    // and the faces rolling over toward it, not drawn outlines. Some joints
    // are closed and leave only the change of plane.
    vec2 fc=vec2(u/mix(3.4,4.6,sand),mix(P.y/2.6,by,sand));
    vec4 wq=texture2D(fields,fc*.19+.43);
    fc+=(wq.rg-.5)*.55+(texture2D(fields,fc*.71+.17).ba-.5)*.2;
    vec2 fi=floor(fc),ff=fc-fi,fid=fi;float f1=8.,f2=8.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=vec2(float(i),float(j));
      vec2 rr=o+.15+.7*vec2(hash21(fi+o),hash21(fi+o+17.3))-ff;
      rr.y*=mix(1.,2.2,sand);
      float dd=dot(rr,rr);
      if(dd<f1){f2=f1;f1=dd;fid=fi+o;}else if(dd<f2)f2=dd;
    }
    float fe=sqrt(f2)-sqrt(f1),fw=fwidth(fe);
    float nearF=1.-smoothstep(60.,140.,dist);
    float lines=smoothstep(.3,.8,${real?'max(cliff,lr)':'cliff'})*(1.-smoothstep(35.,80.,dist))*(1.-smoothstep(.08,.25,fw));
    float open=smoothstep(.3,.55,wq.b+.2*(rh-.5));
    // Bevel: a surface sunk ~10 cm into the joint; its gradient bends the normal.
    float bev=.1*smoothstep(0.,.22,fe)*open*lines;
    vec3 gH=dPx*(dFdx(bev)/max(dot(dPx,dPx),1e-6))+dPy*(dFdy(bev)/max(dot(dPy,dPy),1e-6));
    vec3 tilt=vec3(hash21(fid+3.1),hash21(fid+5.7),hash21(fid+9.2))-.5;
    rn=safeNorm(rn+tilt*.9*nearF-gH*(1.-smoothstep(15.,40.,dist)));
    ra*=.82+.36*hash21(fid+1.3);
    float jointAO=mix(.42,1.,smoothstep(0.,.2+fw,fe+.25*(1.-open)));
    float crev=max(parting*.8,joint*.5*(.6+.4*sand))*lines;
    ra*=(1.-.4*crev)*mix(1.,jointAO,lines*nearF);
    ra*=1.+.18*lipB*(1.-sand*.3)*lines;
    rn=safeNorm(rn+vec3(0.,.5*lipB-.35*parting,0.)*lines);
    // Self-shadow of the displaced blocks (the shadow map holds the flat
    // terrain): a block standing proud above this point blocks a sun that
    // comes in low across the face.
    if(relief>.01&&sh>.05&&dist<70.){
      vec2 sd=normalize(sun.xz+1e-4),nd=normalize(Ns.xz+1e-4);
      float cphi=dot(sd,nd),tanE=max(sun.y,.03)/max(length(sun.xz),.03);
      if(cphi>0.){
        float here=cliffBump(coord.y,P.y,abs(coord.x)),occ=0.;
        for(int k=1;k<=2;k++){
          float s=float(k)*.9;
          occ=max(occ,sat((cliffBump(coord.y,P.y+s,abs(coord.x))-here-s*cphi/tanE)*3.));
        }
        sh*=1.-.8*occ*relief;
      }
    }
    // Seeps: dark wet streaks and black algae down the face below a parting.
    vec2 sq=vec2(u*.21,P.y*.006);
    float seepS=texture2D(fields,sq).g*.7+texture2D(fields,sq*vec2(2.7,1.6)+.4).g*.3;
    float wetS=smoothstep(.6,.72,seepS)*(.5+.5*forest)*cliff;
    ra=mix(ra,ra*vec3(.34,.36,.33),wetS*.85);
    // Lower-angle faces and shade grow moss and lichen; up-facing ledges
    // hold soil, grass and leaves (flora stays on these pockets).
    float mossC=smoothstep(.5,.72,rn.y+.3*(matNoise.g-.5)+.1*(1.-sh)+.25*wetS)*(1.-smoothstep(.78,.9,rn.y))*(.25+.5*forest);
    ra=mix(ra,velvet*(.6+.5*cav),mossC*(cliffKind<.5?.35:.6)*(1.-snowCover));
    float lichen=smoothstep(.7,.78,texture2D(fields,vec2(u,P.y)*.7).b)*(1.-wetS)*(1.-mossC);
    ra=mix(ra,mix(vec3(.5,.52,.46),vec3(.36,.4,.3),sand),lichen*.25);
    // Gneiss and anorthosite weather pale grey: lift them and cool them a
    // touch so a shaded face under the warm canopy bounce stays stone grey
    // rather than going brown-black.
    ra*=(cliffKind<.5?1.4:cliffKind>1.5?1.2:1.05)*mix(vec3(.96,1.,1.05),vec3(.86,.97,1.14),forest*(cliffKind<.5?1.:.6));
    float pocket=smoothstep(.64,.8,Ns.y+.25*(rh-.5)+.2*(large.b-.5))+.7*sand*lipB*smoothstep(.3,.6,matNoise.g);
    ra=mix(ra,${real?.treeline?"mix(mix(grass,fresh,.5*litter),col,alt2)":"mix(grass,fresh,.5*litter)"},sat(pocket)*.9);
    ${real?'ra*=mix(1.,.72*(1.-.6*lunder)*(1.+.35*llip),lr);':''}
    col=mix(col,ra,bare);
    n=safeNorm(mix(n,rn,bare));
    micro*=1.-bare;
    rough=mix(rough,mix(.82,.35,wetS*damp),bare);
    concavity*=1.-.6*bare;
  }
  // Rain pools in the low spots of the scanned relief on level ground.
  float pool=damp*smoothstep(.9,.97,${real?"normalize(N).y":"n.y"})*(1.-smoothstep(.25,.42,height+.35*(large.g-.5)))*scanNear*(1.-snowCover);
  col=mix(col,col*.45,pool);
  n=safeNorm(mix(n,normalize(N),pool));
  rough=mix(rough,.05,pool);
  col=mix(col,snowCover>0.?newSnow(rock.b,sh,concavity):firn(rock.b,sh),snow);
  micro-=n*dot(micro,n);
  n=normalize(n+micro*(1.036-.751*snow));
  n=normalize(n+snow*snowCover*.32*vec3(large.r-.5,0.,large.g-.5)*(1.-smoothstep(20.,60.,dist)));
  float nl=max(0.,dot(n,sun));
  col*=ambientLight(n,P)+keyLight*(nl+.163)*sh;
  // Wet scanned ground and pools: a sun lobe and a sky sheen.
  float lobe=pow(sat(dot(n,safeNorm(sun+r))),mix(400.,20.,rough));
  col+=keyLight*sh*lobe*(1.-rough)*(.15+.85*pool)*(1.-snow);
  col+=bounce*pool*pow(1.-sat(dot(r,n)),4.)*.6;
  col*=mix(.706+.429*large.b,.868+.143*large.b,snow);
  // Snow out of the sun takes the clear blue sky: cast shadow and faces
  // turned from a low sun alike.
  col*=mix(vec3(1.),vec3(.88,.95,1.1),snow*snowCover*(1.-sh*smoothstep(.02,.3,nl))*(1.-rainCloud));
  // ...but only a cool cast: the sky term alone turned shaded slopes royal blue.
  col=mix(col,vec3(dot(col,vec3(.3,.59,.11)))*vec3(.9,.97,1.1),snow*snowCover*.5*(1.-sh));
  col*=1.-min(.562,.49*concavity)*(1.-.39*snow);
  // Glints: sparse crystal facets, brightest where they mirror the sun.
  float facing=sat(dot(n,safeNorm(sun+r)));
  col+=keyLight*(sh*snow*snowCover*sparkle(P,r)*(1.4+5.*pow(facing,6.))*(1.-rainCloud)*(1.-smoothstep(25.,70.,dist)));
  float glimmer=pow(sat(dot(n,safeNorm(sun+r))),32.);
  col+=keyLight*(sh*dampStone*glimmer*(.021+.155*ravine)*(1.-m*.71)*(1.-snow));
  // Slopes beyond the scattered tree belt take the far-hill canopy too.
  float hb=max(smoothstep(.68,.837,reach),.85*smoothstep(85.,150.,abs(coord.x))*smoothstep(.1,.3,n.y));
  ${real?"vec4 cvr=coverAt(P.xz);hb=max(hb,mix(.85,1.,smoothstep(150.,300.,dist))*smoothstep(.25,.6,woodCover(cvr,P.y))*(1.-step(.9,cvr.a))*smoothstep(40.,95.,dist));":""}
  if(hb>0.)col=mix(col,highlandColour(P,normalize(N)),hb);
  gl_FragColor=vec4(aerial(col,P),1.);
  // Far slopes keep crown-clump texture through the haze (filtered by footprint).
  vec4 tg=texture2D(fields,P.xz*.019+vec2(.63,.17));gl_FragColor.rgb*=mix(1.,.8+.4*smoothstep(.25,.75,tg.g+.25*(tg.b-.5)),smoothstep(180.,500.,dist)*(1.-smoothstep(.5,1.5,length(fwidth(P.xz*.019))*4.))*(1.-.5*snowCover));
}`
const hardFrag=/*glsl*/`
varying vec4 vScuff;
uniform float damp,rain;
uniform sampler2D chip,schist,railZinc,railRust,wallStone;
void main(){
  vec3 n=normalize(N);
  vec3 V=normalize(cameraPosition-P);
  if(dot(n,V)<0.)n*=-1.;
  float spec=sat(coord.x);
  vec3 c=paint;
  vec2 uv=vec2(P.x+P.z*.748,P.y+P.x*.21);
  vec3 dir=reflect(-V,n);
  float sh=surfaceLight(P,n);
  float nl=sat(dot(n,sun));
  float s=pow(sat(dot(normalize(V+sun),n)),122.);
  vec4 tex=texture2D(chip,uv*.72);
  float grain=tex.z-.5;
  c*=1.+grain*.33;
  if(coord.x<-.5&&coord.x> -2.){
    vec2 knotUV=vec2(P.z*.132+P.x*.091,(P.y+P.x*.112)*3.283);
    vec4 knot=texture2D(fields,knotUV);
    vec4 fibre=texture2D(schist,knotUV*vec2(.31,1.53)+knot.r*.035);
    c*=.614+knot.b*.452+fibre.b*.484;
    c+=vec3(.09,.128,.03)*smoothstep(.543,.947,knot.r);
    // Close up: fine growth-ring lines wavering around knots, and long
    // drying checks (shrinkage cracks) split along the grain.
    float near=1.-smoothstep(.004,.02,length(fwidth(knotUV)));
    if(near>.01){
      float ring=sin(knotUV.y*96.+knot.g*14.+fibre.r*5.);
      c*=1.-.13*near*smoothstep(.55,1.,ring);
      float split=abs(texture2D(fields,knotUV*vec2(1.7,7.3)+.37).g-.5);
      float check=(1.-smoothstep(.006,.018,split))*smoothstep(.45,.7,knot.a);
      c*=1.-.55*near*check;
    }
    spec=.184;
  }else if(coord.x>.05&&coord.x<.55){
    vec2 q=vec2(P.x+P.z,P.y);
    if(coord.x<.15&&paint.r>2.2*paint.b){
      // A post of the box beam: the same rusted steel, not one flat brown; dark runs from the top, lighter where the grass rubs it.
      float mean=max(.02,dot(textureLod(railRust,vec2(.5),14.).rgb,vec3(.3,.59,.11)));
      c*=mix(1.,dot(texture2D(railRust,q*vec2(.83,.57)).rgb,vec3(.3,.59,.11))/mean,.65)*(.84+.36*texture2D(fields,vec2(q.x*2.7,q.y*.23)).g);
    }else if(coord.x>.45&&abs(paint.r-paint.b)<.06&&paint.g>.2){
      // Galvanized: the flowers of the zinc, dull runs, the splashed foot.
      c*=mix(1.,dot(texture2D(railZinc,q*vec2(.9,.7)).rgb,vec3(.3,.59,.11))/max(.02,dot(textureLod(railZinc,vec2(.5),14.).rgb,vec3(.3,.59,.11))),.7)*(.86+.34*texture2D(fields,vec2(q.x*2.7,q.y*.31)).g);
    }
  }
  c*=ambientLight(n,P)+(nl+.144)*sh*keyLight;
  c+=spec*(sh*s*keyLight+.27*smoothstep(-.06,.159,dir.y)*bounce);
  if(coord.x>6.){
    // Steel barrier rail. Rows of the NY box beam carry their height + 10
    // (road.js); the rest are W-beam. Galvanized zinc or weathering steel
    // (rust-toned vertex colour) on the scanned rust and zinc textures.
    float along=coord.x-2048.,h=coord.y;
    float box=step(5.,h);h-=10.*box;
    float aa=clamp(fwidth(along),.001,.12);
    float corten=smoothstep(1.8,2.6,paint.r/max(paint.b,.01));
    float spangleFade=1.-smoothstep(.004,.012,max(fwidth(along),fwidth(h)));
    // Splices: W-beam 25 ft panels lapped at a post, box beam 18 ft tubes
    // on internal sleeves. Posts every 12.5 ft (W) or 6 ft (box beam).
    float panel=mix(7.62,5.486,box),post=mix(4.,2.,box);
    float joint=abs(mod(along+.5*panel,panel)-.5*panel);
    float seam=(1.-smoothstep(.004,.008+aa,joint));
    float lap=(1.-smoothstep(.3,.31+aa,joint))*(1.-box);
    float off=abs(mod(along+.5*post,post)-.5*post);
    vec2 ruv=vec2(along*.194,h*1.14);
    vec4 colour=texture2D(fields,ruv*vec2(.17,.43));
    vec4 metal=texture2D(schist,ruv*vec2(1.37,2.38));
    // Bolts: two rows of four at each W-beam lap, one post bolt; box beam
    // sleeve bolts either side of the seam and a post bolt through the tube.
    float mid=mix(.625,.616,box);
    vec2 bq=box>.5?vec2(min(abs(joint-.1),off),abs(h-mid)):vec2(min(min(abs(joint-.077),abs(joint-.23)),off),abs(abs(h-mid)-.116*step(off,joint)));
    if(box<.5&&off<joint)bq.y=abs(h-mid);
    float r=length(bq);
    float aa2=min(.02,.67*aa);
    float boltDark=1.-smoothstep(.014,.019+aa2,r),boltHead=1.-smoothstep(.006,.011+aa2,r);
    // Rust runs from every bolt and from the splice down the face; mud and
    // road spray at the foot; a few dents with scraped and tyre-marked steel.
    vec4 streakN=texture2D(fields,vec2(along*2.3,h*.4)+.37);
    float belowBolt=step(h,mid+.02)*(1.-smoothstep(.006,.022+aa2,bq.x))*(1.-smoothstep(.0,.35,mid-h))*smoothstep(.35,.6,streakN.g);
    float belowSeam=(1.-smoothstep(.01,.05+aa,joint))*(1.-smoothstep(.3,.75,h))*.6;
    float streak=max(belowBolt,belowSeam)*smoothstep(.3,.6,texture2D(fields,vec2(along*.53,7.1)).b+.2);
    float foot=mix(.45,.537,box);
    float mud=(1.-smoothstep(foot+.02,foot+.14+.06*colour.b,h))*smoothstep(.35,.65,texture2D(fields,vec2(along*.71,h*3.1)+.13).g+.15);
    float dc=floor(along/17.),dent=0.;
    vec3 rn=n;
    if(hash21(vec2(dc,4.1))<.16){
      float dm=17.*dc+2.+13.*hash21(vec2(dc,2.2)),dl=.25+.45*hash21(vec2(dc,6.3));
      vec2 q=vec2((along-dm)/dl,(h-mid-.04*(hash21(vec2(dc,1.9))-.5))/.075);
      dent=exp(-1.6*dot(q,q));
      float depth=-.035*dent;
      vec3 dPx=dFdx(P),dPy=dFdy(P);
      vec3 gH=dPx*(dFdx(depth)/max(dot(dPx,dPx),1e-8))+dPy*(dFdy(depth)/max(dot(dPy,dPy),1e-8));
      rn=normalize(n-gH*(1.-smoothstep(10.,40.,length(cameraPosition-P))));
    }
    // Albedo: zinc mottled by the rusty_metal_02 scan's light zinc (its rust
    // spots only below the bolts of an old rail), or the rust_coarse_01
    // oxide for weathering steel, both normalised to the vertex colour.
    vec4 zt=texture2D(railZinc,vec2(along,h)*.6);
    vec4 rt=texture2D(railRust,vec2(along,h)*.45+vec2(.0,.31*box));
    vec3 zm=textureLod(railZinc,vec2(.5),14.).rgb,rm=textureLod(railRust,vec2(.5),14.).rgb;
    float zl=dot(zt.rgb,vec3(.3,.59,.11))/max(.02,dot(zm,vec3(.3,.59,.11)));
    float rustSpot=sat((zt.r-zt.b)*3.-.15);
    // (the flowers of the zinc: crystals of one to two centimetres, no two of one shape; from one straight grid they were small squares)
    vec2 zq=vec2(along,h)*46.,zr=mat2(.8,.6,-.6,.8)*zq*.71;
    vec3 alb=paint*(.75+.25*zl)*(1.+grain*.12)*(.9+.13*spangleFade*(hash21(floor(zq+.8*sin(zr.yx*1.7))+7.*floor(zr+.8*sin(zq.yx*1.3)))-.5));
    alb=mix(alb,vec3(.3,.15,.07),rustSpot*streak*.8);
    alb=mix(alb,alb*vec3(1.05,.8,.55),streak*.45);
    vec3 cor=paint*(rt.rgb/max(rm,vec3(.02)))*vec3(.95,.92,1.)*(1.+grain*.15);
#ifdef RICCO
    // (the scan is 1024 wide here, not 8192: its finest grain is two millimetres and lies blurred beside the car. Once more at half the size, where the
    // full size shows its own)
    // (light and dark only: with its colours the steel turned yellow in patches)
    if(corten>.5)cor*=mix(1.,dot(texture2D(railRust,vec2(along,h)*.83+vec2(.37,.11)).rgb,vec3(.3,.59,.11))/max(.02,dot(rm,vec3(.3,.59,.11))),.75);
#endif
    cor*=1.-.4*streak-.15*smoothstep(.55,.8,metal.a)*spangleFade;
    cor=mix(cor,cor*vec3(.8,.72,.78),smoothstep(.55,.8,colour.g)*.6);
    cor=mix(vec3(dot(cor,vec3(.3,.59,.11))),cor,.72);
    alb=mix(alb,cor,corten);
    alb*=1.-.45*seam-.1*lap-.12*(1.-smoothstep(.02,.06,off))*(1.-box);
    alb=mix(alb,alb*vec3(.72,.6,.45)+vec3(.03,.025,.015),mud*.7);
    float grime=smoothstep(.66,.93,colour.r+.284*metal.b+.279*max(0.,.689-h));
    alb=mix(alb,alb*vec3(.895,.741,.584),grime*.5);
    // Scrapes in the dents: bright steel scored along the rail, black tyre rub.
    float scrape=dent*smoothstep(.45,.75,texture2D(schist,vec2(along*.4,h*22.)).b);
    alb=mix(alb,mix(vec3(.55,.55,.56),vec3(.45,.24,.1),corten*.6),scrape*.7);
    alb=mix(alb,vec3(.03),dent*smoothstep(.6,.8,texture2D(fields,vec2(along*.9,h*9.)).r)*.6);
    alb*=1.-.55*boltDark;
    float nlR=sat(dot(rn,sun));
    c=alb*(ambientLight(rn,P)+(nlR+.144)*sh*keyLight);
    vec3 shine=reflect(-V,normalize(rn+vec3(metal.g-.5,metal.r-.5,metal.b-.5)*.084));
    float steel=.53+.37*smoothstep(-.116,.43,shine.y);
    float lightSky=smoothstep(.02,.74,shine.y);
    float angle=1.-abs(dot(rn,V));
    float lip=exp(-abs(h-mix(.804,.695,box))*172.);
    vec3 glaze=mix(bounce*.213,mist*.938,lightSky);
    glaze+=sh*keyLight*(.185*lip+pow(max(0.,dot(shine,sun)),63.)*1.237);
    float reflectivity=steel*(.19+.4*angle*angle)+.2*lip;
    reflectivity*=(.75+.4*zl)*(1.-.5*mud)*(1.-.4*streak);
    // Weathering steel has a dry, matte patina.
    reflectivity*=1.-.85*corten;
    reflectivity=max(reflectivity,scrape*.35);
    c=mix(c,glaze*(.715+.275*sh)*mix(vec3(1.),alb*3.,corten),reflectivity);
    c+=bounce*boltHead*(.3+clamp((h-mid)*51.,-.25,.3))*(1.-.6*corten);
  }else if(coord.x< -6.){
    // Stone parapet (Storm King, Whiteface): coursed rubble masonry from
    // the rustic_stone_wall scan (about 2 m a tile), the coping laid flat,
    // damp and moss at the foot, road grime on the lane face.
    float along=-coord.x-2048.;
    vec2 wuv=(n.y>.7?vec2(along,(P.x+P.z)*.8):vec2(along,coord.y))*.5;
    vec3 wt=texture2D(wallStone,wuv).rgb,wm=textureLod(wallStone,vec2(.5),14.).rgb;
    vec3 ws=wt/max(wm,vec3(.02));
    ws=mix(vec3(dot(ws,vec3(.3,.59,.11))),ws,.55);
    float wear=texture2D(schist,uv*.239).a;
    float damp=smoothstep(.012,.133,coord.y+grain*.061+wear*.052);
    c*=ws*mix(.6,1.,damp)*(.85+.2*wear);
    c=mix(c,c*vec3(.7,.8,.55),(1.-smoothstep(-.2,.25,coord.y))*smoothstep(.4,.7,wear)*.6);
  }else if(coord.x>3.&&coord.x<4.){
    // Cast concrete, the abutments and wing walls of a bridge (road.js): 4 by
    // 8 ft form panels with joints and tie holes, pours of unequal tone, dark
    // runs from the top edge, lime, and a damp mossy foot in the fill.
    float down=coord.y-P.y,up=(coord.x-3.)*100.-down,wall=step(n.y,.7);
    vec2 w=n.y>.7?P.xz:vec2(dot(P.xz,normalize(vec2(-n.z,n.x)+1e-5)),P.y);
    vec4 big=texture2D(fields,w*.09+.17),mid=texture2D(fields,w*.47+.31),fine=texture2D(schist,w*1.7),run=texture2D(fields,vec2(w.x*.83,w.y*.045+.4));
    vec2 slab=vec2(2.44,1.22),id=floor(w/slab),e=w-id*slab,tie=abs(fract(w/.61)-.5)*.61;e=min(e,slab-e);
    float aa=max(fwidth(w.x)+fwidth(w.y),1e-4),close=1.-smoothstep(.01,.05,aa);
    float joint=(1.-smoothstep(.004,.012+aa,min(e.x,e.y)))*close,hole=(1.-smoothstep(.011,.015+aa,length(tie)))*close;
    float wash=smoothstep(.47,.7,run.g+.18*(big.r-.5))*(1.-smoothstep(.3,3.4,down))*wall;
    float lime=smoothstep(.6,.76,run.b)*smoothstep(.5,.66,mid.a)*(1.-smoothstep(.2,2.4,down))*wall;
    float wet=1.-smoothstep(0.,1.3,up-.55+1.1*(mid.g-.5));
    vec3 alb=paint*(1.+.34*(big.g-.5)+.26*(mid.r-.5)+.22*(fine.b-.5)+.2*grain)*(.94+.12*hash21(id));
    alb*=1.-.45*wash;alb=mix(alb,vec3(.47,.46,.43),.45*lime);
    alb=mix(alb,alb*vec3(.6,.62,.5),.85*wet);
    alb=mix(alb,vec3(.06,.075,.028)*(.7+.6*fine.g),smoothstep(.5,.72,mid.b+.3*wet-.14)*max(wet,.35*(1.-wall))*.8);
    alb*=1.-.5*joint-.6*hole;
    c=alb*(ambientLight(n,P)*mix(1.,(.6+.4*smoothstep(0.,1.1,up-.5))*(.7+.3*smoothstep(0.,.7,down)),wall)+nl*sh*keyLight);
  }else if(coord.x>2.&&coord.x<2.2){
    // Close-up prism embossing softens into a single return lobe once
    // the individual cells are below a pixel. Face-on glass lights up
    // more strongly when the headlights come on at dusk or in rain.
    float incidence=sat(dot(V,n));
    vec2 grid=uv*vec2(273.,281.);
    vec2 cell=fract(grid+floor(grid.y)*vec2(.5,0.))-.5;
    float aa=1.-smoothstep(.42,1.26,length(fwidth(grid)));
    float prism=1.+aa*(.23-.62*length(cell));
    float front=pow(incidence,9.);
    float glint=front*(.212+.75*dusk+.36*rainCloud);
    c=mix(c,c*paint,.236)+paint*prism*(coord.y+glint)${real?`*(.07+.55*dusk+.3*rainCloud)`:``}; // by day a plate is no lamp: it gives back what falls on it
  }else c+=paint*coord.y;
  if(damp>.05&&snowCover<.5&&terrainLightRect.w>.5&&(coord.x<2.||coord.x>3.)){
    // [pioggia] Timber, concrete and stone drink the rain and darken, in
    // streaks down their sides; what faces up carries a film with the sky in it.
    float soak=damp*mix(.55,1.,max(rain,rainCloud)),f5=pow(1.-sat(dot(n,V)),5.);
    float run=smoothstep(.36,.62,texture2D(fields,vec2((P.x+P.z)*.47,P.y*.07)).g+.3*smoothstep(.2,.9,n.y));
    c*=1.-soak*(coord.x>6.?.18:.3+.2*run);
    c=mix(c,mist*.85,soak*(smoothstep(.6,.95,n.y)*(.05+.7*f5)+.2*f5));
  }
  if(snowCover>.01){
    // Snow weather: a soft cap on rail tops, posts, deck edges and kerbs.
    vec4 fl=texture2D(fields,P.xz*.37+P.y*.11);
    float top=smoothstep(.45,.8,n.y+.25*(fl.r-.5));
    if(coord.x>6.){float hy=coord.y>5.?coord.y-10.+.11:coord.y;top=max(top,smoothstep(.8,.86,hy+.05*(fl.g-.5))*step(-.3,n.y));}
    vec3 white=vec3(.86,.88,.92);
    if(terrainLightRect.w>.5){
      // It hangs over the lip of a rail in a ragged edge; in shade it is blue.
      vec4 rag=texture2D(fields,vec2((coord.x>6.?coord.x-2048.:P.x+P.z)*1.7,.37));
      if(coord.x>6.){float hy=coord.y>5.?coord.y-10.+.11:coord.y;top=max(top,smoothstep(.0,.012,hy-.772+.045*(rag.g-.5)+.03*(rag.b-.5))*step(-.6,n.y));}
      white=mix(vec3(.76,.85,1.),vec3(.8,.882,1.),max(rainCloud,smoothstep(0.,.5,sh*nl)));
    }
    if(coord.x>3.&&coord.x<4.){
      // (the top of a wing wall slopes like the bank: there it has slid off in places, and it is no smooth board)
      vec4 mz=texture2D(fields,P.xz*.77+P.y*.31),mf=mz-textureLod(fields,P.xz*.77+P.y*.31,6.);float piano=smoothstep(.72,.97,n.y);
      top*=smoothstep(.45-.5*piano,.51-.5*piano,.6*mz.g+.4*mz.b+.5*mf.a);white*=.84+.3*mz.r+.9*mf.g;
    }
    float cap=snowCover*top*smoothstep(.25,.45,fl.b+.2*top);
    c=mix(c,white*(ambientLight(vec3(n.x*.5,max(n.y,.5),n.z*.5),P)+keyLight*(.12+nl)*sh),cap);
  }
  if(vScuff.a>.006){
    // Torn edges run parallel with the motion of the body.
    float h=coord.x>6.?(coord.y>5.?coord.y-10.:coord.y):P.y;
    float along=coord.x>6.?coord.x-2048.:P.z;
    vec2 abrasion=texture2D(schist,vec2(.132*along,h*13.4)).bg;
    float height=coord.x>6.?1.-smoothstep(.068,.206,abs(h-.618)):1.;
    float groove=smoothstep(.316,.728,abrasion.x+.098*grain);
    float cover=height*vScuff.a*groove;
    vec3 primer=mix(vScuff.rgb,vec3(.757,.716,.662),smoothstep(.48,.82,abrasion.y));
    c=mix(c,primer*(ambientLight(n,P)+keyLight*(.135+nl)*sh),cover);
  }
  gl_FragColor=vec4(aerial(c,P),1.);
}`
const signFrag=/*glsl*/`
uniform sampler2D signs;
uniform float lampsOn,damp;
void main(){
  vec3 n=safeNorm(N);
  vec3 view=normalize(cameraPosition-P);
  float near=1.-smoothstep(27.,78.,length(cameraPosition-P));
  float nl=sat(dot(n,sun));
  // Both plate skins cast shadows. Account for the filter footprint on
  // a grazing surface and keep the supports from showing through when
  // backlit. The fittings and pole keep their tighter contact shadows.
  bool plate=paint.z<.5||abs(paint.z-3.)<.5;
  float span=212.*shadePixel*sqrt(1.-nl*nl);
  float bias=plate?clamp(span-.036-.034*nl,0.,.126):0.;
  float sh=surfaceLight(P+n*bias,n);
  if(plate)sh*=smoothstep(0.,.14,nl);
  vec3 amb=ambientLight(n,P);
  vec3 ambient=amb+keyLight*(.135+nl*.614)*sh;
  vec3 c;
  if(paint.z<.5){
    // Let the hardware integrate the printed edges over the whole pixel.
    // Negative mip bias on a distant sign makes the digits flash in motion.
    vec3 base=texture2D(signs,coord).rgb;
    vec3 delta=P-playerPos;
    float along=dot(delta,playerDir);
    float across=abs(dot(delta.xz,vec2(-playerDir.z,playerDir.x)));
    float beam=smoothstep(.7,8.,along)*(1.-smoothstep(42.,96.,along));
    beam*=1.-smoothstep(.15,.43,across/max(1.,along));
    float glow=pow(sat(dot(n,view)),6.)*(.053+.114*dusk+.054*rainCloud+.146*lampsOn*beam);
    // Retroreflective sheeting is a diffuse ~0.3-0.45 luminance factor
    // (ASTM D4956); the atlas paints full-strength colours.
    c=base*min(vec3(.7),(ambient+(.357+glow))*.7);
    if(near>.0){
      // The clamp rails are bonded to the reverse. Only the laminate and
      // a trace of road spray cross the printed face. Local metres keep
      // the return from sliding as the camera moves along the pass.
      vec2 xy=paint.xy;
      vec3 foil=texture2D(fields,xy*vec2(4.23,1.67)+.23).rgb;
      float dust=(1.-smoothstep(-.44,-.203,xy.y))*(.27+.73*foil.g);
      float satin=.975+.05*foil.r-.044*dust;
      float flash=pow(sat(dot(safeNorm(view+sun),n)),42.);
      c*=mix(1.,satin,near);
      c+=near*((.068+.08*damp)*sh*flash+.012*glow)*keyLight;
    }
  }else{
    vec3 R=reflect(-view,n);
    float h=pow(sat(dot(n,safeNorm(sun+view))),82.);
    float k=paint.z;
    vec3 alloy=k<1.5?vec3(.341,.363,.393):k<2.5?vec3(.631,.662,.701):
        k<3.5?vec3(.253,.276,.297):k<4.5?vec3(.173,.186,.203):k<5.5?vec3(.483,.507,.542):vec3(.054,.059,.067);
    float grain=texture2D(fields,(P.xy+P.zy*.623)*.583).b;
    c=alloy*(ambient*(.901+.215*grain)+bounce*.377*smoothstep(-.39,.6,R.y));
    c+=keyLight*(.069+.712*sh)*h*step(k,5.5);
  }
  if(snowCover>.01){
    // Snow lies along the top edges of plates and on the post caps.
    float cap=snowCover*smoothstep(.55,.85,n.y);
    if(terrainLightRect.w>.5){
      // The wind has plastered it on faces turned to the storm, thickest at the top.
      bool face=paint.z<.5;
      vec2 q=face?paint.xy:vec2(P.x+P.z,P.y);
      float drive=smoothstep(.1,.8,dot(n.xz,vec2(-.887,-.462)));
      float crust=texture2D(fields,q*vec2(.9,1.1)+.17).g*.7+texture2D(fields,q*4.3).r*.3+(face?.24*smoothstep(0.,.6,q.y):0.);
      cap=max(cap,snowCover*smoothstep(.54,.62,crust+.26*drive-.15));
    }
    c=mix(c,vec3(.86,.88,.92)*(amb+keyLight*(.12+nl)*sh),cap);
  }
  gl_FragColor=vec4(aerial(c,P),1.);
}`
export function surfaceMaterials(u){
  u.courseLine??={value:new T.Vector2(0,24000)}
  groundUniforms(u)
  // Road scans: shared texture objects that fill in once decoded.
  const gravel=scanTexture('tarred_gravel')
  if(real&&(!lite||rich)){
    mantoUniforms(u) // (manto.js: one scan instead of two)
    if(relay)u.asphaltColour??={value:paveTexture('asphalt_04',1024).colour} // (for the short program of the first minute)
  }
  else{
    const asphalt=paveTexture('asphalt_04'),damaged=paveTexture('asphalt_02')
    u.asphaltColour??={value:asphalt.colour};u.asphaltDetail??={value:asphalt.detail}
    u.damagedColour??={value:damaged.colour};u.damagedDetail??={value:damaged.detail}
  }
  u.gravelMap??={value:gravel.map}
  u.snowMap??={value:scanTexture('asphalt_snow').map}
  u.posti??={value:posti};u.fermi??={value:fermi} // (tracks of the parked cars, solchi.js)
  // Guide rail: galvanized zinc and weathering-steel oxide scans.
  u.railZinc??={value:scanTexture('rusty_metal_02').map}
  u.railRust??={value:scanTexture('rust_coarse_01').map}
  u.wallStone??={value:scanTexture('rustic_stone_wall').map}
  cliffUniforms(u);forestUniforms(u)
  u.cliffRelief??={value:1}
  u.windGust??={value:new T.Vector4(.887,.462,3.2,0)} // pioggia
  u.gustPath??={value:new T.Vector2()}
  u.streets??={value:Array.from({length:6},(_,i)=>new T.Vector2(...(real?.towns[i]||[1,0])))}
  wetLampUniforms(u)
  u.runPace??={value:0}
  u.impronta??=impronta
  u.bocche??=bocche
  const mat=(code,hill)=>new T.ShaderMaterial({defines:hill?{HILL:1}:code===hardFrag?{RAIL:1}:code===streamFrag?{BROOK:1}:{},vertexShader:worldVertex,fragmentShader:common+varying+code,uniforms:u,side:code===signFrag||code===foilFrag?T.FrontSide:T.DoubleSide})
  // Set just the relief depth before the opaque rocks. Shade the bank
  // after rocks, bridge arches and vegetation have hidden the buried soil.
  // This pass is limited to complete, non-dissolving rows around the car.
  // Real routes: their own ground on the relief mesh (pendio.js, rilievo.js).
  if(prati)Object.assign(u,{fallMap:mown.fall,herbMap:mown.herb,mownFrame:mown.frame,herbFar:mown.far,herbFrame:mown.wide}) // (the thatch under the blades and the lawn beyond them, lieve.js)
  const slope=code=>new T.ShaderMaterial({vertexShader:pendioVertex,fragmentShader:common+code,uniforms:u,side:T.DoubleSide})
  const pendio=!!real,riflesso=pendio&&rich // (two shorter programs instead of one that Apple's compiler might refuse, guardia.js; specchietto.js puts the second on)
  const bankDepth=pendio?slope('varying vec3 P;void main(){if(P.y<-1.2)discard;gl_FragColor=vec4(0.);}'):mat('void main(){if(P.y<.3)discard;gl_FragColor=vec4(0.);}',true)
  bankDepth.name='Near bank depth'
  bankDepth.colorWrite=false
  const out={stream:mat(streamFrag),road:mat(glint+(real?rich?stradaRicca:lite?stradaLieve:manto(roadFrag):fondoStrada(roadFrag))),hill:pendio?slope(lite?(riflesso?'#define DIRETTO 1\n':'')+terraLieve:pendioFrag):mat(groundFrag,true),hard:mat(hardFrag),sign:mat(real?foilFrag:signFrag),bankDepth:lite&&machine.metal?null:bankDepth,rock:crostaMaterial(u)} // (Apple's chips shade no hidden point anyway: there the pass costs a pipeline and gains nothing)
  if(riflesso){out['hill mirror']=slope('#define RIFLESSO 1\n'+terraLieve);out['hill mirror'].name='Ground • mirrors'}
  for(const k of ['hill','rock']){const p=pieno(out[k]);if(p!==out[k])out[k+' whole']=p} // (a Mac: pieces that do not dissolve)
  const frangia=frangiaMaterial(u);if(frangia)out.frangia=frangia
  // The programs of the light game first, on a first visit (staffetta.js).
  if(relay&&!lite){out.road.userData.corta=common+varying+glint+stradaLieve;out.hill.userData.corta=common+terraLieve}
  return out
}
