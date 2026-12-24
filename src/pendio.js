// Pendio • the ground of the real roads: bank, slope, ledge and cliff in one
// material. rilievo.js shapes the mesh and says what each vertex is (hollow,
// rock, bare soil, woodland); this paints it by the same rules: October
// leaves lie on the treads and drift into the hollows, water keeps gullies
// and slump scars in raw dirt, moss takes the shaded and damp ground, rock
// shows on the risers and wherever nothing can lie. Every road has its own
// rock: Catskill sandstone courses over recessed red shale (ny23a), jointed
// gneiss with drill barrels and rust (ny218, ny9n), dark anorthosite with
// black water streaks (ny73, ny86), pale lichened anorthosite (whiteface).
// Cost: one plane and one or two layers per pixel; normal and roughness
// scans, parallax and contact only near; closed forest far off skips it all.
import {real,routeName,SPAN} from './route.js'
import {alpineSurface} from './alpine.js'
import {soilGLSL} from './soil-view.js'
import {highland} from './crinale.js'
import {farGroundGLSL} from './monti.js'
import {macchiaGLSL} from './versante.js'
import {altiGLSL,rockMean} from './terreno.js'
import {geo,courseGLSL} from './rilievo.js'
import {joints} from './parete.js'
import {straggleGLSL,zolleGLSL,poseGLSL,coltreGLSL,bankLift,crestGLSL,footGLSL} from './neve.js'
import {improntaGLSL} from './impronta.js'
import {onRiver} from './greto.js'
import {pianoGLSL,scarpaGLSL} from './falda.js'

// Layers of the shared scan arrays (terreno.js GROUND on real routes):
// 0 twiggy orange litter, 1 fresh fall, 2 stony dirt, 3 mossy floor,
// 4 leaves on cobbles, 5 turf, 6 ribs of rock in moss and earth, 7 brown beech leaves,
// 8 needle duff, 9 snow, 10 and 11 the road's own rock. Height in alpha.
const v3=a=>`vec3(${a.map(x=>x.toFixed(4)).join(',')})`
// [light, dark] body colour (linear albedo), mineral soil tint
export const TONE={
  ny23a:[[.15,.16,.176],[.172,.132,.117],[1.12,.86,.72]],
  ny218:[[.345,.325,.305],[.165,.158,.156],[1.,.93,.84]],
  whiteface:[[.385,.399,.41],[.25,.265,.279],[1.1,1.07,1.02]],
  ny86:[[.25,.258,.265],[.115,.122,.13],[1.02,.95,.84]],
  ny73:[[.2,.212,.23],[.09,.098,.11],[1.,.93,.82]],
  ny9n:[[.34,.33,.315],[.2,.195,.19],[1.,.93,.84]]
}[routeName]??[[.34,.33,.31],[.2,.19,.18],[1,.93,.84]]
// (0: the walls beside the road carry the drill marks themselves, crosta.js; on
// slopes and ice-worn slabs they stood in rows like the scratches of a fork)
const drill=0
const rust={ny218:1,ny23a:.18,ny9n:.5,ny73:.45,ny86:.4,whiteface:.07}[routeName]??.2
// how much of its own colour the scan keeps
const hue=routeName==='whiteface'?.1:.3
// Crystalline rock: two steep joint sets and the sheeting (unit normals from
// strike and dip), their spacing in metres (a wall that was blasted is broken
// far smaller than one the ice left), how much of it is shattered, and
// how dark an open joint reads on this stone.
const joint={whiteface:.6,ny218:.8,ny9n:.75}[routeName]??.8
// (the blocks of parete.js break along the same ones)
const J=(()=>{const n=v=>v.map(q=>q.toFixed(4)).join(',');return {A:n(joints.A),B:n(joints.B),C:n(joints.C),S:joints.spacing,bias:joints.bias}})()
const black={ny73:1,ny86:.9,ny218:.42,whiteface:.45,ny9n:.4}[routeName]??.45

export const pendioVertex=/*glsl*/`
invariant gl_Position;
varying vec3 P,N,gaze;
varying vec2 coord;
varying vec4 vTerra;
attribute vec4 terra;
attribute vec3 tone; // x: 1 where a plough can throw its bank: no side road, drive or lot (rilievo.js)
uniform float snowCover;
varying float vBank,vShore; // (tone.x below 0: the foot of a river bank)
varying vec2 vBlock;
${straggleGLSL}
void main(){
  P=position;N=normal;coord=uv;vTerra=terra;vBank=0.;vBlock=tone.yz;vShore=max(0.,-tone.x);
  if(snowCover>.01&&abs(uv.x)<6.3){
    // The bank stands on the first five columns of the verge, a foot high. Its foot strays (neve.js).
    float s=uv.y,e=abs(uv.x)-${crestGLSL}-straggle(s,sign(uv.x));
    vBank=snowCover*smoothstep(.2,.8,tone.x)*(.72+.2*sin(s*.83+2.*sin(s*.31))+.16*sin(s*2.1+1.7*sin(s*.47)+sign(uv.x)));
    P.y+=${bankLift};
  }
  // (gaze: how the place changes from one point of the picture to the next is taken from this. Some kilometres from the middle of the map P itself steps by a quarter or half a
  // millimetre: near the car the slope came out wrong by several degrees, another one in every four points, and the ground fell into single dark and pale ones, ny23a 5560)
  gaze=P-cameraPosition;
  vec3 eyeRelative=mat3(viewMatrix)*(P-cameraPosition);
  gl_Position=projectionMatrix*vec4(eyeRelative,1.);
}`

// The wide ground past the chunks (real-far.js): one mesh of the 20 m survey
// under the same shader. Where chunks are loaded it waits below them; where
// they are not (another leg of the road up the mountain, the far valley) it is
// the ground itself. survey: station of the nearest stretch of road, via:
// signed metres to it, standing water, open flat ground.
// SINK: how deep it lies, metres, full up to and none beyond these distances
// from the road. One 20 m cell of it can climb 50 m behind a road cut: 19 m down
// it still came out in front of the wall (tests/tiefe-check.mjs).
export const SINK=[[60,50,105],[16,45,120],[3,110,150]]
export const lontanoVertex=/*glsl*/`
uniform vec2 terrainReach;
uniform float odometer;
varying vec3 P,N,gaze;
varying vec2 coord;
varying vec4 vTerra;
varying vec4 vFar;
attribute float piega; // metres below the middle of the land within 40 m
varying float vBank,vShore;
varying vec2 vBlock;
attribute float survey;
attribute vec3 via;
void main(){
  vec3 p=position;
  float along=survey-odometer,reach=abs(along)/(along<0.?terrainReach.y:terrainReach.x),l=abs(via.x);
  p.y-=(1.-smoothstep(.72,.87,reach))*(${SINK.map(([m,a,b])=>`${m}.*(1.-smoothstep(${a}.,${b}.,l))`).join('+')})+.5*(1.-smoothstep(.95,1.05,reach))*(1.-smoothstep(150.,170.,l));
  // the earth's curvature: about 8 m of drop at 10 km
  vec2 r=p.xz-cameraPosition.xz;
  p.y-=dot(r,r)*7.85e-8;
  P=p;gaze=p-cameraPosition;N=normal;coord=vec2(l,survey);vFar=vec4(via.yz,via.x,piega);vTerra=vec4(.5,0.,0.,1.);vBank=vShore=0.;vBlock=vec2(0.);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
}`
// 1 where no tree stands: faces too steep to hold soil, mapped rock and
// slides, hay fields, open water. Ground and far crowns (lontano.js) go by it.
export const bareGLSL=/*glsl*/`
float bareRule(vec4 c,float steep,float k){
  float b=smoothstep(.33,.45,steep+.2*(k-.5));
  ${real?.treeline?'// (the fir wood of Whiteface climbs over what the map calls bare: steepness decides there, and above the line the islands of crinale.js)':'b=max(b,smoothstep(.78,.95,c.a));'}
  b=max(b,smoothstep(.85,.97,c.b)*(1.-smoothstep(.3,.6,c.r)));
  return max(b,1.-smoothstep(.02,.12,c.r+c.g+c.b+c.a));
}
float bareAt(vec2 xz,vec3 n){return bareRule(coverAt(xz),1.-n.y,textureLod(fields,xz*.0113+.31,0.).r);}
`

const rockGLSL=courseGLSL+/*glsl*/`
// Scan layer on the plane the face turns to (falda.js): colour over its own mean
// in rgb (contrast and hue without the scan's light), height in a.
void stone(vec3 p,vec3 dX,vec3 dY,vec3 n,float id,float k,float mean,bool fine,out vec4 c,out vec3 dn){
  vec2 u=vec2(dot(p,pT),dot(p,pU))*k,dx=vec2(dot(dX,pT),dot(dX,pU))*k,dy=vec2(dot(dY,pT),dot(dY,pU))*k;
  c=vBlock.x>.01?textureGrad(groundMap,vec3(u,id),dx,dy):lay(id,u,dx,dy);dn=vec3(0.);
  if(fine){
    vec2 m=textureGrad(groundNormal,vec3(vBlock.x>.01?u:u+(jM<.5?jA:jB),id),dx,dy).xy*2.-1.;
    dn=pT*m.x+pU*m.y;
  }
  c.rgb/=mean;
}
float gAo;
vec2 gX,gY,gL; // screen derivatives of (station, height) and of the offset
vec2 gB; // and of the distance to the edge of a block
// One set of parallel joints. u: metres across it, v: metres along it.
// x: signed distance to the nearest joint, y: number of the slab the point
// lies in, z: how far that joint is open here. A joint runs for some metres,
// pinches out and may start again; the spacing is as irregular as in nature.
vec3 joints(float u,float v,float S,float seed){
  // (joints come in swarms: narrow slabs here, one ten metres wide next to them)
  float ph=u/S*1.1+seed*2.1,t=u/S+.727*sin(ph),i=floor(t),f=t-i,a=9.,k=0.;
  for(int j=-1;j<=1;j++){
    float x=f-(float(j)+.5+.78*(hash21(vec2(i+float(j),seed))-.5));
    if(abs(x)<abs(a)){a=x;k=i+float(j);}
  }
  float g=textureLod(fields,vec2(v*.0125+k*.371,k*.173+seed*.29),1.).r;
  return vec3(a*S/(1.+.8*cos(ph)),k+step(0.,a),smoothstep(${routeName==='ny218'?'.38,.5':'.45,.56'},g));
}
// n: relief normal; A, B, C the shared noise at 9, 2 and .35 m; px metres
// per pixel. Returns albedo; nr normal, wetS the water that runs down it.
vec3 roccia(vec3 p,vec3 dX,vec3 dY,vec3 n,vec4 A,vec4 B,vec4 C,float dist,float px,float wood,out vec3 nr,out float wetS,out float high){
  bool fine=NEAR_ONLY(dist<34.),wall=n.y<.84;
  // On a face noise and joints run along the road and up. Read off the map
  // they smear down it like bark.
  vec2 q=p.xz,qx=dX.xz,qy=dY.xz;
  vec3 T=vec3(1.,0.,0.),U=vec3(0.,0.,1.);
  if(wall){
    T=normalize(vec3(-n.z,0.,n.x)+1e-5);U=vec3(0.,1.,0.);
    // station along the face, or the offset where it looks up the road (a
    // bridge end, a gully): how fast each runs along T, from the derivatives
    float e=dot(dX,dX),g=dot(dY,dY),k=dot(dX,dY),a=dot(T,dX),b=dot(T,dY),det=max(e*g-k*k,1e-14);
    vec2 w=vec2(a*g-b*k,b*e-a*k)/det;
    float rate=dot(w,vec2(gX.x,gY.x));
    if(abs(rate)>.55){q=vec2(LUNGO.y,p.y);qx=gX;qy=gY;}
    else{q=vec2(LUNGO.x+37.,p.y);qx=vec2(gL.x,gX.y);qy=vec2(gL.y,gY.y);rate=dot(w,gL);}
    if(rate<0.)T=-T;
    A=textureGrad(fields,q*.0141+.31,qx*.0141,qy*.0141);
    B=textureGrad(fields,q*.053+.37,qx*.053,qy*.053);C=textureGrad(fields,q*.31+.13,qx*.31,qy*.31);
  }
  vec4 c;vec3 dn;
  // (each block of a wall shows its own piece of the scan, every other one upside down)
  float bid=vBlock.x>.01?floor(vTerra.b*255.+.5):0.;
  vec3 turn=vec3(1.,bid>0.&&fract(bid*.377)<.5?-1.:1.,1.);
  stone(p*turn+bid*vec3(.713,.291,.537),dX*turn,dY*turn,n,10.,${geo.kind===1?'.21':'.27'},${rockMean[0].toFixed(3)},fine,c,dn);dn*=turn;
  float graze=0.;
  #ifndef LONTANO
  // Looked at along the face, all that is drawn on it is squeezed into stripes
  // that run down it. Real stone hides that behind its own roughness: the
  // flatter the look, the less of the drawing is left. (A block has edges.)
  graze=smoothstep(.48,.16,abs(dot(n,normalize(cameraPosition-p))))*(1.-.6*step(.01,vBlock.x));
  c.rgb=mix(c.rgb,vec3(1.),.72*graze);dn*=1.-.55*graze;
  #endif
  // Water comes over the lip in the same few places and marks the face.
  vec2 sq=vec2(q.x*.13+.05*B.r,p.y*.017);
  // (its marks are bands a hand to a metre wide: the finer octaves of the
  // noise, drawn out eight times, combed every slope like hair)
  vec4 st=texture2D(fields,sq,1.7),st2=texture2D(fields,sq*vec2(3.1,2.1)+.43,1.7);
  float sheer=smoothstep(.74,.46,n.y);
  #ifdef LONTANO
  sheer*=1.-.85*smoothstep(60.,160.,dist);
  #endif
  // ice polished what faces the sky: its blocks hardly differ in tilt
  float face=smoothstep(.88,.66,n.y),slab=mix(.26,1.,smoothstep(.88,.6,n.y));
  wetS=smoothstep(${routeName==='ny218'?'.62,.73':'.585,.7'},.68*st.r+.32*st2.g)*face*sheer*(1.-.65*graze);
  float crev=0.,tone=.5,aa=px*1.3,seam=0.;
  vec2 tl=vec2(0.);
  vec3 alb;
  gAo=1.;
  float l=dot(c.rgb,vec3(.3,.59,.11));
${geo.kind===1?`
  // Flat-lying courses: grey and red sandstone, each on a softer bed of red
  // shale that weathers back under it.
  float th,by=course(p,th),bd=floor(by),f=by-bd,hb=hash21(vec2(bd,3.7));
  // (the shale comes and goes along a bed, or the wall is a pile of planks)
  float sh0=(.09+.24*hb+.05*(B.g-.5))*(.02+1.35*smoothstep(.38,.62,textureLod(fields,vec2(q.x*.021+hb*3.7,bd*.371),1.).g)),ab=aa*th+.012;
  float bed=smoothstep(sh0-ab,sh0+ab,f)*(1.-smoothstep(1.-ab*.5,1.,f)*.5);
  bed=mix(1.,bed,face*smoothstep(.35,.12,ab));
  // upright joints, their own spacing in every course
  float wj=1.9+3.4*fract(hb*7.7),jx=q.x/wj+hb*7.+.2*(B.g-.5)+.05*(C.r-.5),ji=floor(jx),jf=jx-ji;
  float jd=min(jf,1.-jf)*wj,bh=hash21(vec2(ji,bd)),bo=hash21(vec2(ji+(jf<.5?-1.:1.),bd));
  float own=step(.01,vBlock.x);
  if(own>.5){bed=step(.11,vTerra.b);bh=fract(vTerra.b*9.7);f=mix(f,.5,bed);}
  crev=(1.-smoothstep(.01,.04+aa,jd))*bed*min(1.,.045/aa)*step(.42,fract((bh+bo)*5.3))*(1.-.92*own);
  if(own>.5)crev=max(crev,.55*(1.-smoothstep(.002,.007+aa,jd))*min(1.,.011/aa)*bed*step(.5,fract((bh+bo)*5.3))*smoothstep(.38,.52,.6*C.a+.4*B.r));
  tl=vec2(bh-.5,.6*(fract(bh*7.3)-.5))*.9;
  gAo*=1.-.5*(1.-own)*bed*sat((bo-bh)*1.5)*(1.-smoothstep(0.,.22+aa,jd));
  tone=bh;
  vec3 body=mix(${v3(TONE[0])},${v3(TONE[1])},smoothstep(.5,.78,hash21(vec2(bd,9.1))+.25*(A.b-.5)));
  // gray, brownish and olive gray, one bed in four red-brown (parete.js gives a
  // bed one number in steps of four, its blocks the last two bits)
  if(own>.5){
    float lay=floor((vTerra.b*255.-39.5)*.25)/54.;
    body=lay<.24?vec3(.178,.142,.131):lay<.52?vec3(.18,.182,.206):lay<.8?vec3(.172,.187,.22):vec3(.16,.177,.196);
  }
  // (the scan is veined like marble: on a block only half of that)
  vec3 veins=mix(vec3(l),c.rgb*vec3(.7,1.14,2.07),own>.5?.15:.3);
  if(own>.5){veins=mix(vec3(.72),veins,.4);dn*=.72;}
  alb=body*veins*(.85+.3*hash21(vec2(bd,5.3)))*(.84+.32*bh);
  // the stone splits into flags a hand to a forearm thick
  float ly=p.y*(2.3+1.9*hb)+.9*A.g+.35*B.r+.14*C.g,li=floor(ly),lf=ly-li,lh=hash21(vec2(li,bd+.37*ji)),lw=aa*3.4;
  float flag=bed*face*(1.-smoothstep(.35,.9,lw))*(1.-own);
  // (a parting runs on for a metre or three and closes: ruled lines read as a stack of paper)
  float lp=q.x*(.28+.3*lh)+lh*37.+1.6*(B.g-.5)+.5*(C.r-.5),lq=hash21(vec2(floor(lp),li+bd*7.)),lz=abs(fract(lp)-.5);
  flag*=step(.46,lq)*smoothstep(.5,.36,lz)*(.45+.55*lq);
  crev=max(crev,.8*(1.-smoothstep(.02,.09+lw,min(lf,1.-lf)))*min(1.,.12/lw)*step(.38,lh)*flag);
  tl.y+=(lh-.5)*.75*flag;alb*=1.+.3*(lh-.5)*flag;
  if(bed<.98){
    vec4 s;vec3 sn;
    stone(p,dX,dY,n,11.,.42,${rockMean[1].toFixed(3)},fine,s,sn);
    vec3 shale=mix(vec3(.15,.082,.06),vec3(.12,.112,.105),smoothstep(.4,.7,hash21(vec2(bd,2.3))))*s.rgb;
    // (red mudstone where parete.js gives a band the numbers 10 to 17)
    if(own>.5){float g=dot(s.rgb,vec3(.3,.59,.11));shale=vTerra.b*255.<9.5?mix(shale,vec3(.105,.092,.08)*g,.7):vec3(.158,.109,.092)*mix(vec3(g),s.rgb,.25)*(.8+.4*fract(vTerra.b*91.7));}
    // the overhang above keeps its foot dry and dark
    float under0=own>.5?.85:smoothstep(sh0,sh0*.1,f); // (on a block the baked light knows)
    shale*=mix(.3,.95,under0);gAo*=mix(mix(.35,.9,under0),1.,bed);
    alb=mix(shale,alb,bed);dn=mix(sn*1.2,dn,bed);c.a=mix(s.a-.35,c.a,bed);
  }
  // lit lip and the ledge top that holds moss and leaves
  tl.y+=smoothstep(.9,1.,f)*.9-.6*(1.-bed);
  if(own>.5){
    tl*=.35;
    // grey and red beds, every flag a shade of its own, some still fresh
    float id=vTerra.b;
    alb*=(.72+.36*fract(id*5.13+.2))*(fract(id*7.91)<.28?vec3(1.08,1.,.91):vec3(.98,1.,1.02));
    // rust that a seam of shale has bled down over a few of them
    float bled=step(.8,fract(id*13.73))*smoothstep(.47,.62,textureLod(fields,vec2(q.x*.21,p.y*.032)+id*3.1,max(0.,log2(px*50.))).r);
    alb=mix(alb,alb*vec3(1.36,.92,.66),.55*bled);
    // weathered long: black and pale lichen on some faces
    float old=step(.45,fract(id*41.7+.3))*step(.11,id);
    alb*=1.-.28*old*smoothstep(.54,.64,.5*B.g+.35*C.a+.15*A.r);
    alb=mix(alb,vec3(.235,.256,.266)*(.7+.6*c.a),.34*old*smoothstep(.57,.66,.45*C.r+.4*B.b+.15*C.g));
    alb=mix(alb,alb*1.1+.004,smoothstep(.84,.9,fract(id*3.77)));
    float e=abs(vBlock.y),wide=.004+.03*pow(smoothstep(.42,.75,.6*C.g+.4*B.a),2.),line=vBlock.y<0.?0.:(1.-smoothstep(wide*.4,wide+aa,e))*min(1.,(wide+.01)/aa);
    // (a closed joint is packed with crumbs of shale, not with night)
    alb=mix(alb,vec3(.085,.074,.064)*(.6+.8*c.a),line*.9);crev=max(crev,line*.3);
    seam=max(seam,vBlock.y<0.?0.:1.-smoothstep(0.,.4,e));
    gAo*=mix(vBlock.x,1.,.12)*(vBlock.y<0.?1.:mix(.8,1.,smoothstep(0.,.1,e)));
    if(bed<.5){
      // mudstone splits into leaves a finger to a hand thick
      float y1=p.y*9.+2.3*B.r+1.7*C.g+1.1*A.r,k1=hash21(vec2(floor(y1),bd)),f1=fract(y1),v1=1.-smoothstep(.2,.7,aa*12.);
      // (and each leaf into chips: no line runs on for more than a hand or two)
      float k2=hash21(vec2(floor(q.x*(2.6+2.*k1)+k1*17.+1.4*B.b),floor(y1)+bd*3.));
      alb*=mix(1.,.72+.3*k1+.28*k2,v1);tl+=vec2(k2-.5,k1-.5)*.6*v1;crev=max(crev,.5*v1*step(.4,k2)*(1.-smoothstep(.02,.2,f1)));
    }
  }
`:`
  // Crystalline rock is cut by joint sets that keep their direction for miles:
  // two steep ones and the sheeting that dips with the mountain. Between them
  // stand big whole slabs; in some zones the rock is shattered small, in
  // others nothing breaks a face at all.
  const vec3 nA=vec3(${J.A}),nB=vec3(${J.B}),nC=vec3(${J.C});
  vec3 pj=p+(A.bga-.5)*.9+(B.gbr-.5)*.16;
  float Z=.74*textureGrad(fields,q*.0052+.77,qx*.0052,qy*.0052).r+.26*A.a+(${J.bias.toFixed(3)});
  vec3 ja=joints(dot(pj,nA),p.y,${J.S[0].toFixed(1)},1.),jb=joints(dot(pj,nB),p.y+31.,${J.S[1].toFixed(1)},2.),jc=joints(dot(pj,nC),q.x,${J.S[2].toFixed(1)},3.);
  // how squarely each set meets this face: one that runs along it shows no line
  vec3 wj=vec3(length(nA-n*dot(nA,n)),length(nB-n*dot(nB,n)),length(nC-n*dot(nC,n)));
  vec3 ed=abs(vec3(ja.x,jb.x,jc.x))/max(wj,vec3(.2)),I=vec3(ja.y,jb.y,jc.y),side=sign(vec3(ja.x,jb.x,jc.x)+1e-6);
  vec3 open=vec3(ja.z,jb.z,jc.z)*vec3(smoothstep(.42,.48,Z),smoothstep(.49,.55,Z),smoothstep(.37,.44,Z))*smoothstep(vec3(.15),vec3(.35),wj);
  float own=step(.01,vBlock.x);
  open*=1.-.9*own;
  float busy=smoothstep(.4,.57,Z),ha=hash21(vec2(I.x*1.37+I.y*11.3,I.z*5.71+3.));
  // from hairlines to gaps a hand wide
  vec3 wd=fract((I-step(vec3(0.),side))*.618);wd=.004+.024*wd*wd*wd;
  vec3 ck=(1.-smoothstep(wd*.35,wd+aa,ed))*open*min(vec3(1.),(wd+.014)/aa);
  crev=max(ck.x,max(ck.y,ck.z))*${joint.toFixed(2)};
  // the slab across the nearest open joint stands out or lies back
  vec3 cd=ed+(1.-open)*5.;
  vec3 nk=nC,K=I;float near=ed.z,o=open.z,sg=side.z;
  if(cd.x<cd.y&&cd.x<cd.z){nk=nA;near=ed.x;o=open.x;sg=side.x;K.x-=sg;}
  else if(cd.y<cd.z){nk=nB;near=ed.y;o=open.y;sg=side.y;K.y-=sg;}
  else K.z-=sg;
  float hb=hash21(vec2(K.x*1.37+K.y*11.3,K.z*5.71+3.)),dl=(hb-ha)*o;
  vec2 e=-sg*vec2(dot(nk,T),dot(nk,U));e/=max(length(e),.05);
  tl=(vec2(ha,fract(ha*7.9))-.5)*mix(.12,.36,busy)*(1.+own);
  // light falls from above: a proud slab shades what lies below it, and its
  // own edge is a narrow bevel
  gAo*=1.-.62*sat(dl*1.8)*(.2+.8*sat(e.y*1.6))*(1.-smoothstep(0.,.42+aa,near));
  tl+=e*sat(-dl*1.8)*(1.-smoothstep(0.,.07,near))*.8;
  // (hardly any contrast between neighbours: they are one rock. Where the joint between two is closed, tone and
  // tilt of their own made a quilt of light and dark tiles, whiteface 3750 L)
  tone=mix(.5,ha,mix(.07,.2,busy)*(1.+own)*(.45+.55*face));seam=o*(1.-smoothstep(0.,.45,near));
  if(own>.5){
    // A real block: one tone, no painted facets, a crack along its joints
    // (closed for a stretch, a finger wide in the next), a worn pale rim
    // where it stands free.
    tl*=.22;tone=mix(tone,vTerra.b,.62);
    float e=abs(vBlock.y),wide=.003+.03*pow(smoothstep(.42,.75,.6*C.g+.4*B.a),2.),line=vBlock.y<0.?0.:(1.-smoothstep(wide*.4,wide+aa,e))*min(1.,(wide+.01)/aa);
    crev=max(crev,line*.92);
    seam=max(seam,vBlock.y<0.?0.:1.-smoothstep(0.,.4,e));
    float rim=vBlock.y<0.?1.-smoothstep(.0,.05+.06*C.r,e):0.;
    tone+=.3*rim;
    gAo*=mix(vBlock.x,1.,.12)*(vBlock.y<0.?1.:mix(.72,1.,smoothstep(0.,.16,e)));
  }
  float shat=smoothstep(.565,.605,Z${routeName==='ny218'?'-.07':''}+.07*(ha-.5))*(1.-smoothstep(55.,95.,dist));
  if(NEAR_ONLY(shat>.02)){
    float an=(fract(ha*5.3)-.5)*1.1;
    vec2 r=mat2(cos(an),sin(an),-sin(an),cos(an))*(vec2(mod(q.x,512.),q.y)+(B.rg-.5)*.22);
    vec3 u=joints(r.x,r.y,1.05,5.+ha),v=joints(r.y,r.x,.62,9.+ha);
    float hu=hash21(vec2(u.y,v.y+ha*31.));
    vec2 cu=(1.-smoothstep(vec2(.002),vec2(.014+aa),abs(vec2(u.x,v.x))))*(.25+.75*vec2(u.z,v.z));
    // (little tilt and tone from piece to piece: with more they lay on whiteface 3750 L like a quilt)
    tl+=(vec2(hu,fract(hu*7.9))-.5)*vec2(.16,.14)*shat;
    crev=max(crev,${(.75*joint).toFixed(2)}*shat*max(cu.x,cu.y)*min(1.,.02/aa));
    tone=mix(tone,hu,.07*shat);
  }
  float grain=smoothstep(.32,.68,${geo.kind===0?'textureGrad(fields,(q+vec2(.17*q.y,-.17*q.x))*vec2(.021,.21),qx*vec2(.021,.21),qy*vec2(.021,.21)).r':'A.a*.5+B.b*.5'});
  vec3 body=mix(${v3(TONE[1])},${v3(TONE[0])},sat(.3+.45*(grain-.5)+.75*(tone-.35)));
  // each block broke along its own plane and has weathered its own way
  alb=body*mix(vec3(l),c.rgb,${hue})*(.7+.58*tone);
  if(own>.5){
    // Neighbours on a wall broke at different times out of different bands of
    // the gneiss: light and dark grey, some pink with feldspar, one in six
    // still fresh and pale.
    float id=vTerra.b,pale=smoothstep(.8,.88,fract(id*3.77+.13));
    alb*=.66+.62*fract(id*5.13+.2);
    alb*=mix(vec3(1.),vec3(1.17,.97,.86),.85*smoothstep(.45,.85,fract(id*11.7)));
    alb=mix(alb,alb*1.22+.016,pale);
  }
  // the secondary scan in broad patches: lichened, weathered faces
  float sec=smoothstep(.5,.62,.6*A.a+.4*B.g+.15*(c.a-.5));
  if(NEAR_ONLY(sec>.02&&dist<130.)){
    vec4 w;vec3 wn;
    stone(p,dX,dY,n,11.,.36,${rockMean[1].toFixed(3)},fine,w,wn);
    float wl=dot(w.rgb,vec3(.3,.59,.11));
    alb=mix(alb,body*mix(vec3(wl),w.rgb,${(hue*1.8).toFixed(2)})*1.05,sec);dn=mix(dn,wn,sec);
  }
`}
${drill?`  #ifndef LONTANO
  // Blasted cut: half barrels of the drill holes, a hand's width across,
  // straight down the face every 75 cm where a block broke clean.
  float cut=(1.-smoothstep(13.,20.,abs(coord.x)))*smoothstep(.8,.6,n.y)*(1.-smoothstep(45.,90.,dist));
  if(cut>.01){
    float hx=q.x/.75+.1*sin(q.x*.37),hid=floor(hx),dh=(hx-hid-.5)*.75;
    float on=step(hash21(vec2(floor(hid*.2),floor(p.y/3.1+hid*.07))),${(drill*(routeName==='ny218'?.75:.45)).toFixed(2)})*step(.5,tone)*cut;
    if(vBlock.x>.01)on=step(.52,fract(vTerra.b*13.7+.31))*step(.2,hash21(vec2(hid,floor(vTerra.b*255.+.5))))*cut;
    float bar=(1.-smoothstep(.05,.062+px,abs(dh)))*on;
    tl.x=mix(tl.x,clamp(dh/.05,-1.,1.)*1.25,bar);tl.y=mix(tl.y,0.,bar);
    // fresh stone in the groove, one flank of it in shade
    alb=mix(alb,alb*1.35+.025,bar*.8);crev=crev*(1.-bar);
    gAo*=1.-(vBlock.x>.01?.62:.45)*bar*smoothstep(-.02,.05,dh);
  }
  #endif`:''}
  float bench=0.;
  #ifdef LONTANO
  {
    // Far off a joint is finer than a pixel. What still shows are the benches:
    // sheer steps a few metres high that run level for a while and break off,
    // litter and brush on the treads between them.
    float hs=${geo.kind===1?'5.1':'6.8'},by=(p.y+6.*(A.r-.5)+2.6*(B.g-.5)+.05*q.x)/hs,bi=floor(by),bf=by-bi,fade=1.-smoothstep(.1,.28,px/hs);
    float run=smoothstep(.36,.5,textureLod(fields,vec2(q.x*.0061+bi*.371,bi*.173+.21),1.).g)*fade*(1.-smoothstep(.86,.95,n.y));
    float wb=6.+9.*hash21(vec2(bi,4.1)),jb0=q.x/wb+bi*.37+.25*(B.r-.5),jn=floor(jb0),hh=hash21(vec2(jn,bi+.5)),out0=.1*(hh-.5);
    bf=clamp(bf+out0,0.,1.);
    bench=smoothstep(.58,.68,bf)*run;
    float under=(1.-smoothstep(.02,.3,bf))*run,riser=(1.-bench)*run;
    tl.y+=1.05*bench-.25*riser;tl.x+=(hh-.5)*.9*riser;
    alb*=mix(1.,.74+.52*hh,run);gAo*=1.-.5*under;
    crev=max(crev,.6*run*(1.-smoothstep(.0,.05+px/wb,min(jb0-jn,1.-jb0+jn))));
  }
  #endif
  // iron where the joints weep and dry, black algae where water still runs,
  // pale lichen on what stays dry
  float iron=smoothstep(.55,.66,.55*st2.r+.45*st.b)*(.35+.65*seam);
  if(vBlock.x>.01){
    // it bleeds out of the joints and runs down from them
    float e=abs(vBlock.y),run=smoothstep(.5,.66,.5*st2.r+.3*st.b+.2*C.g);
    iron=max(iron,run*(1.-smoothstep(.05,.9,e))*.95);
    wetS=max(wetS,smoothstep(.53,.67,.62*st.r+.38*st2.g)*face*sheer*(.55+.45*(1.-smoothstep(.1,1.4,e))));
  }
  alb=mix(alb,alb*vec3(1.28,.86,.56),iron*face*(.3+.7*sheer)*${(.8*rust).toFixed(2)});
  alb=mix(alb,alb*vec3(.3,.31,.3),wetS*${(.86*black).toFixed(2)});
  float dry=(1.-wetS)*smoothstep(.55,.68,C.b*.6+B.a*.4);
  alb=mix(alb,vec3(.4,.42,.36)*(.7+.6*c.a),dry*${geo.kind===1?'(own>.5?.09:.3)':'.42'}*(1.-.5*crev));
  high=c.a-.5*crev-.85*bench;
  gAo*=1.-.72*crev;
  alb*=1.-.55*crev;
  nr=safeNorm(n+(T*tl.x+U*tl.y)*slab*(1.-smoothstep(FACET_NEAR,FACET_FAR,dist))+dn*(fine?.95-.6*smoothstep(20.,34.,dist):0.));
  #ifndef LONTANO
  // Where the top of a block lies open, moss and duff fray out over its lip by
  // a finger or a hand. (Which edge is the top one: how fast the distance to
  // the edge changes straight up the face.)
  if(vBlock.y<0.&&n.y<.7&&dist<120.){
    vec3 F=vec3(0.,1.,0.)-n*n.y;
    float e=dot(dX,dX),g=dot(dY,dY),k=dot(dX,dY),a=dot(F,dX),b=dot(F,dY),det=max(e*g-k*k,1e-14);
    float up=dot(vec2(a*g-b*k,b*e-a*k)/det,gB)/max(.2,dot(F,F));
    float hang=.1*smoothstep(.48,.64,.55*B.g+.45*C.r)*(.35+.65*wood),fray=.09*(c.a-.45)+.05*(C.a-.5);
    float lip=smoothstep(.55,.8,up)*step(.006,hang)*smoothstep(-.012-aa,.012+aa,hang+vBlock.y+fray)*(1.-snowCover);
    vec3 pad=mix(mix(vec3(.024,.031,.009),vec3(.08,.096,.028),c.a*c.a*1.6),vec3(.092,.06,.034)*(.5+.9*c.a),smoothstep(.5,.6,C.g+.3*(B.b-.5)));
    alb=mix(alb,pad,.9*lip);nr=safeNorm(nr+vec3(0.,.25*lip,0.));
  }
  #endif
  // moss on every shoulder that holds damp, thickest in the woods
  float moss=smoothstep(.6,.84,nr.y*.86+.45*(C.g-.5)+.6*(B.g-.5)+.1*wetS+.14*wood-.1)*(.25+.65*wood)*(1.-.55*face);
  alb=mix(alb,mix(vec3(.06,.075,.018),vec3(.15,.18,.045),C.r)*(.7+.6*c.a),moss*(1.-snowCover));
  return alb;
}
`

export const pendioFrag=soilGLSL+alpineSurface+/*glsl*/`
uniform sampler2D schist;
uniform highp sampler2DArray groundMap,groundNormal,groundArm;
uniform float groundGain[10];
uniform float groundReady,damp,lakeLevel;
uniform vec4 lakeBox;
uniform vec2 canopySample;
uniform float trapasso;
varying vec3 P,N,gaze;
varying vec2 coord;
#ifdef LONTANO
// (what the vertex program below writes for every point out there: as constants
// the compiler can leave out blocks, banks and shores)
const vec4 vTerra=vec4(.5,0.,0.,1.);
const float vBank=0.,vShore=0.;
const vec2 vBlock=vec2(0.);
#define NEAR_ONLY(x) false
#else
#define NEAR_ONLY(x) x
varying vec4 vTerra;
varying float vBank,vShore;
uniform vec4 prova3;
// on a block of a rock wall x > 0: the light that gets there; |y| metres to
// the edge of its face, positive at a joint, negative where it stands free
varying vec2 vBlock;
#endif
#ifdef LONTANO
varying vec4 vFar;
`+farGroundGLSL+/*glsl*/`
// no one station fits a whole mountain: the faces run along the map
#define LUNGO vec2(P.x,-P.z)
#define FACET_NEAR 700.
#define FACET_FAR 1500.
#else
#define LUNGO coord
#define FACET_NEAR 110.
#define FACET_FAR 190.
`+macchiaGLSL+/*glsl*/`
#endif
`+highland+bareGLSL+/*glsl*/`
// Two shifted copies of a layer, chosen by a slow index and swapped along
// the higher of the two surfaces: no repeat to find at any distance.
vec2 jA,jB;float jM;
vec4 lay(float id,vec2 uv,vec2 dx,vec2 dy){
  if(jM<.02)return textureGrad(groundMap,vec3(uv+jA,id),dx,dy);
  if(jM>.98)return textureGrad(groundMap,vec3(uv+jB,id),dx,dy);
  vec4 a=textureGrad(groundMap,vec3(uv+jA,id),dx,dy),b=textureGrad(groundMap,vec3(uv+jB,id),dx,dy);
  return mix(a,b,sat((jM-.5+.7*(b.a-a.a))*4.+.5));
}
`+pianoGLSL+rockGLSL+scarpaGLSL+/*glsl*/`
${zolleGLSL}${poseGLSL}${coltreGLSL}
${improntaGLSL}
uniform vec4 impronta[7];
uniform vec4 cars[6];
uniform vec3 axes[6];
void main(){
  #ifndef LONTANO
  if(P.y<-1.2)discard; // the shore runs on under the water (acqua.js)
  #elif defined(BASIN)
  // open water (the Hudson, Lake George) is a plane at y=0: never cover it
  {vec2 r=P.xz-cameraPosition.xz;if(P.y+dot(r,r)*7.85e-8<.3)discard;}
  #endif
  vec3 N0=normalize(N);
  // (in the road's mirror never from below: a lot a hand higher than the road lay over its own pools like yellow paint, lieve.js)
  if(passId>.5&&passId<1.1&&dot(N0,cameraPosition-P)<0.)discard;
  ${real?`misura(P);
  #ifdef LONTANO
  guarda(P); // (what grows there, by the map: valle.js)
  #endif`:''}
  // One way out: whatever is found here leaves in one variable, and the air is
  // laid over it once at the end. (The compiler writes every call out in full.)
  vec3 esce=vec3(0.);float veil=1.,dopo=1.;
  // past 2 km the even colours of the land beyond (monti.js)
  float remote=0.;
  #ifdef LONTANO
  remote=smoothstep(2000.,4500.,length(P-cameraPosition));
  if(passId>.5){
    // in mirrors, water and paint: woods and lakes, nothing finer
    vec3 c0=remote<1.?highlandColour(P,N0):vec3(0.);
    if(remote>0.)c0=mix(c0,farGround(P,N0,ridgeSun(P)),remote);
    if(vFar.x>.5)c0=vec3(.012,.02,.022)*(bounce+keyLight*.12)+.12*fogTint(vec3(0.,1.,0.));
    esce=c0;
  }else{
  float lat=abs(coord.x);
  #else
  if(passId>2.5){
    esce=highlandColour(P,N0);
  }else{
  float lat=abs(coord.x);
  if(passId>.5){
    float s0=texture2D(fields,P.xz*.17).r;
    vec3 c0=mix(vec3(.29,.25,.15),vec3(.21,.125,.06),vTerra.a)*(.7+.6*s0);
    c0=mix(c0,mix(${v3(TONE[1])},${v3(TONE[0])},s0),max(vTerra.g,smoothstep(.38,.5,1.-N0.y)));
    c0=mix(c0,vec3(.72,.76,.82),snowCover*smoothstep(.5,.75,N0.y));
    c0*=ambientLight(N0,P)+keyLight*(.079+sat(dot(N0,sun)))*surfaceLight(P,N0);
    esce=c0;
  }else{
  #endif
  float delta=coord.y-odometer;
  float reach=abs(delta)/(delta>0.?terrainReach.x:terrainReach.y);
  #ifndef LONTANO
  if(reach>.68){
    float phase=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso);
    if(smoothstep(.878,.992,reach)>phase)discard;
  }
  #endif
  vec3 V=cameraPosition-P;
  float dist=length(V);V/=dist;
  // The foot of a lake shore stays dark and wet, and free of snow (acqua.js).
  float strand=0.;
  // Height alone would also stripe a meadow that lies level with the lake.
  if(abs(P.y-lakeLevel)<1.6&&all(lessThan(abs(P.xz-lakeBox.xy),lakeBox.zw)))strand=smoothstep(.1,.2,groveAt(P).z)*(1.-smoothstep(.1,.8,P.y-lakeLevel+.8*(textureLod(fields,P.xz*.11,max(0.,log2(dist*.05))).r-.5)));
  ${onRiver?`if(vShore>.01)strand=max(strand,smoothstep(.25,.65,vShore+.7*(textureLod(fields,P.xz*.11+P.y*.07,max(0.,log2(dist*.05))).r-.5)));`:''}
  #if defined(LONTANO)&&defined(BASIN)
  // The first metres over the river and the lake: riprap, driftwood and reeds, dark and wet.
  strand=max(strand,prova3.z*(1.-smoothstep(1.,2.9,P.y+dist*dist*7.85e-8+1.6*(textureLod(fields,P.xz*.021,max(0.,log2(dist*.01))).r-.5))));
  #endif
  vec4 cv=coverAt(P.xz),A=texture2D(fields,P.xz*.0113+.31);
  // (alpha .97 tells optics.js that this ground has its own haze)
  #ifdef LONTANO
  veil=mix(1.,.97,smoothstep(900.,1500.,dist));
  // (not the cells beside the river or the lake that is drawn itself: a metre above it they lay there as white floes. They are bank)
  #ifdef BASIN
  bool lido=P.y+dist*dist*7.85e-8<6.;
  #else
  bool lido=abs(P.y-lakeLevel)<7.&&all(lessThan(abs(P.xz-lakeBox.xy),lakeBox.zw+60.));
  #endif
  float lago=vFar.x+.36*(texture2D(fields,P.xz*.007).r-.5);
  if(vFar.x>.3&&lago>.5&&!lido){
    // Lakes the survey has and the map of the road has not. From up here they
    // hold the sky low over their far shore, and its woods.
    vec3 R=vec3(-V.x,V.y,-V.z);
    float f=.02+.98*pow(1.-sat(V.y),5.);
    vec3 c=mix(vec3(.012,.02,.022)*(bounce+keyLight*.12),fogTint(R)*mix(.3,1.,smoothstep(.02,.09,R.y)),f);
    esce=c;
  }else{
  cv=mix(cv,vec4(.06,0.,.7,0.),vFar.y);
  // Another leg of the road, seen across the valley. A true distance changes
  // by a metre per metre at most; where the side flips half way between two
  // legs it runs faster through zero, and there is no road.
  if(abs(vFar.z)<5.6&&length(vec2(dFdx(vFar.z),dFdy(vFar.z)))<1.3*max(length(dFdx(P)),length(dFdy(P)))){
    float way=1.-smoothstep(4.,4.5,abs(vFar.z));
    vec3 c=mix(vec3(.2,.185,.16),vec3(.098,.098,.1),way)*(.85+.3*A.g);
    c=mix(c,vec3(.75,.78,.82),snowCover*mix(.9,.35,way));
    c*=ambientLight(N0,P)+keyLight*max(0.,dot(N0,sun))*surfaceLight(P,N0);
    esce=c;
  }else{
  #endif
  // Past ~200 m the trees close up and only their crowns show, sooner up the
  // mountainside, where no single trees stand any more. Cliffs, slides and
  // fields stay what they are at any distance.
  float bare=bareRule(cv,1.-N0.y,A.r);
  #ifdef LONTANO
  // (the wood climbs to some 55 degrees; what is steeper is a face of its own, balze.js. Left bare from 48 on, those slopes were dark smears)
  if(prova3.x>.5)bare=bareRule(cv,(1.-N0.y)*.75,A.r);
  #endif
  float hb=smoothstep(.25,.6,woodCover(cv,P))*(1.-bare)*(1.-${altiGLSL('P.y')}*(1.-snowCover))*max(smoothstep(${real?.treeline?'90.,200.':'150.,300.'},dist),smoothstep(85.,125.,lat)*smoothstep(90.,170.,dist));
  vec3 far=vec3(0.);float folto=0.;
  // (the map says water, yet here is land: the bank of a lake, a river or a pond)
  float secca=1.-smoothstep(.03,.22,cv.r+cv.g+cv.b+cv.a);
  // --- the bank of a lake or a river ---
  // The cover map calls its first metres water, and what has no wood was painted as hay:
  // a sand beach round every mountain lake. Dark wet earth, litter and roots under the
  // trees that lean over it, stones along the line. Where woods stand close it reaches up
  // ten metres, on a meadow two. ripa: how far it is riprap and boulders, the line of the
  // water itself and the steep fill between a road and its lake.
  float riva=0.,ripa=0.,su=99.;
  if(prova3.z>.5){
    float lodR=max(0.,log2(dist*.03)),n9=textureLod(fields,P.xz*.043+.37,lodR).g-.5,n5=textureLod(fields,P.xz*.11+.71,lodR+1.3).r-.5;
    #if defined(LONTANO)&&defined(BASIN)
    su=P.y+dist*dist*7.85e-8;riva=1.-smoothstep(2.4,6.5,su+5.*n9);
    #else
    su=P.y-lakeLevel;
    if(abs(su)<14.&&all(lessThan(abs(P.xz-lakeBox.xy),lakeBox.zw))){
      vec3 gv=groveAt(P);float alto=mix(1.,2.6,sat(2.*(gv.x+gv.y)-.2))*(1.-.6*smoothstep(.6,.95,cv.g));
      riva=smoothstep(.03,.14,gv.z)*(1.-smoothstep(1.8*alto,4.6*alto,su+3.*n9));
      ripa=smoothstep(.03,.14,gv.z)*smoothstep(.08,.2,1.-N0.y)*(1.-smoothstep(4.,7.,su))*(1.-smoothstep(17.,24.,lat));
    }else su=99.;
    #endif
    riva=max(riva,.92*secca);
    riva*=smoothstep(9.,13.,lat+6.*n5);ripa*=smoothstep(6.4,7.6,lat+2.*n5);
    #ifndef LONTANO
    riva*=1.-step(.01,vBlock.x);ripa*=1.-step(.01,vBlock.x);
    #endif
    riva=max(riva,ripa);
    ripa=max(.75*ripa,riva*(1.-smoothstep(.35,1.5,su+1.8*n9)));
  }
  #ifdef LONTANO
  // A village across a valley is trees with roofs and yards between them.
  hb=max(hb,prova3.x*smoothstep(700.,1200.,dist)*smoothstep(.12,.3,cv.g)*(1.-bare)*(1.-snowCover)*smoothstep(.4,.47,textureLod(fields,P.xz*.0131+.27,0.).b+.25*(textureLod(fields,P.xz*.031,0.).r-.5)));
  #endif
  if(hb>0.){
    // (ridges cast their shadow on the woods as well)
    vec4 tl=terrainLight(P);
    #ifdef LONTANO
    gCavo=min(vFar.w,20.);gCampi=remote;gPini=coniferAt(P.xz,mix(.3,.85,smoothstep(800.,1100.,P.y+${(real?.datum??0).toFixed(1)})));
    folto=smoothstep(1150.,1440.,dist)*(1.-smoothstep(25.,60.,vFar.w))*prova3.x;
    if(prova3.x>.5&&prova3.w>1.5)folto=max(folto,.85*smoothstep(260.,420.,dist)*(1.-snowCover)*(1.-smoothstep(25.,60.,vFar.w)));
    if(folto<1.){
      far=remote<1.?highlandColour(P,N0)*mix(1.,.55+.45*tl.y,tl.w):vec3(0.);
      if(remote>0.)far=mix(far,farGround(P,N0,min(ridgeSun(P),cloudShade(P))),remote);
      // under the single crowns of lontano.js: a floor in shade
      far*=mix(.58,1.,max(smoothstep(4600.,6200.,dist),.6*snowCover));
    }
    // beyond them the tops of the trees themselves (versante.js)
    if(folto>0.)far=mix(far,farGround(P,N0,min(ridgeSun(P),cloudShade(P))),folto);
    #else
    far=highlandColour(P,N0)*(1.-.5*strand)*mix(1.,.55+.45*tl.y,tl.w);
    #endif
    if(hb>.99){
      vec4 tg=texture2D(fields,P.xz*.019+vec2(.63,.17));
      // In the rain the veil hides this pattern: over the fog it read as snow.
      dopo=mix(1.,.8+.4*smoothstep(.25,.75,tg.g+.25*(tg.b-.5)),smoothstep(180.,500.,dist)*(1.-max(remote,folto))*(1.-smoothstep(.5,1.5,length(fwidth(P.xz*.019))*4.))*(1.-.5*snowCover)*(1.-rainCloud));
    }
  }
  #ifdef LONTANO
  // Bushes and young trees between the stems, shrubs and boulders along the water (versante.js, macchia).
  vec4 folta=vec4(0.);
  float largo=smoothstep(24.,60.,abs(coord.x)),sole=surfaceLight(P+N0*largo,N0)*radente(N0,largo); // (out there the far map alone knows the land, in cells of ten metres)
  if(prova3.w>2.5&&dist>55.&&dist<460.){
    float q=smoothstep(55.,95.,dist)*(1.-smoothstep(330.,450.,dist))*max(smoothstep(.2,.5,woodCover(cv,P.y))*(1.-bare),max(.85*riva,ripa))*(1.-snowCover)*(1.-${altiGLSL('P.y')});
    if(q>.01)folta=macchia(P,N0,sole,coniferAt(P.xz,.35),ripa)*q;
  }
  #endif
  #ifndef LONTANO
  // (beside the road stand real shrubs, to 46 m from it and 165 m from the eye: there it begins later)
  float cespi=${real?`prova3.w>2.5?(1.-smoothstep(330.,450.,dist))*mix(smoothstep(115.,165.,dist),smoothstep(55.,95.,dist),max(smoothstep(40.,50.,lat),ripa))*max(smoothstep(.2,.5,max(woodCover(cv,P.y),vTerra.a*(1.-smoothstep(50.,70.,lat))))*(1.-bare)*smoothstep(12.,18.,lat),max(.85*riva,ripa))*(1.-snowCover)*(1.-${altiGLSL('P.y')}):0.`:'0.'};
  #endif
  if(hb>.99){
    esce=far;
    #ifdef LONTANO
    esce=esce*(1.-folta.a)+folta.rgb;
    #else
    ${real?'if(cespi>.01){vec4 folta=macchia(P,N0,terrainLight(P).y*cloudShade(P),coniferAt(P.xz,.35),ripa)*cespi;esce=esce*(1.-folta.a)+folta.rgb;}':''}
    #endif
  }else{
  vec3 dX=dFdx(gaze),dY=dFdy(gaze),Np=N0;
  #ifndef LONTANO
  // A step of the survey can be far steeper than the smooth normal says, and
  // a scan laid on by that normal runs down it: there the drawn face counts.
  // (Not on the bank of the snow plough, which is round.)
  // (for the plane a scan is laid on it counts sooner than for the light: at the banks of a creek earth
  // and stones were drawn out into streaks, ny23a 8480)
  {vec3 f=cross(dX,dY);f*=inversesqrt(max(dot(f,f),1e-24));f*=sign(dot(f,N0)+1e-6);float q=N0.y-f.y,b=1.-smoothstep(0.,.05,vBank);Np=mix(N0,f,smoothstep(.05,.13,q)*b);N0=mix(N0,f,smoothstep(.16,.26,q)*b);}
  #endif
  float px=max(length(dX),length(dY));
  gX=vec2(dFdx(LUNGO.y),dX.y);gY=vec2(dFdy(LUNGO.y),dY.y);gL=vec2(dFdx(LUNGO.x),dFdy(LUNGO.x));gB=vec2(dFdx(vBlock.y),dFdy(vBlock.y));
  vec4 B=texture2D(fields,P.xz*.049+vec2(.53,.19)),C=texture2D(fields,P.xz*.31+vec2(.11,.7)),Cr=C;
  float block=step(.01,vBlock.x),hollow=vTerra.r*2.-1.,bareSoil=vTerra.b*(1.-block);
  // Everything that lies on a slope is laid on along the slope (falda.js), the noise as well.
  // The borders between two planes stray by a few metres.
  piano(Np,block>.5?0.:(B.a-.5)*.2+(C.b-.5)*.08);
  vec2 g0=vec2(dot(P,pT),dot(P,pU)),gx=vec2(dot(dX,pT),dot(dX,pU)),gy=vec2(dot(dY,pT),dot(dY,pU));
  if(pD.y<.99&&block<.5){
    B=textureGrad(fields,g0*.049+vec2(.53,.19),gx*.049,gy*.049);
    C=textureGrad(fields,g0*.31+vec2(.11,.7),gx*.31,gy*.31);
  }
  float wood=mix(vTerra.a,cv.r,smoothstep(50.,70.,lat));
  // (trees stand where the cover map has them, also where the strip beside the road was mapped open:
  // bald straw lay under them. Lawns and hay fields stay)
  wood=max(wood,smoothstep(.3,.55,cv.r+.25*(B.a-.5))*(1.-cv.g)*(1.-step(.9,cv.b))*smoothstep(6.,9.,lat));
  float alp=${altiGLSL('P.y')};
  // (the bank of a lake or a river, see above)
  float orlo=riva*(1.-smoothstep(.5,1.9,su+1.6*(B.r-.5)));
  if(riva>.002){
    wood=max(wood,.94*riva);
    bareSoil=max(bareSoil,.62*riva*smoothstep(.44,.6,.55*B.r+.45*C.g+.2*orlo));
  }
  #ifdef LONTANO
  vec4 im=vec4(0.);
  #else
  vec4 im=dist<27.?groundContact(P):vec4(0.);
  #endif
  float steep=1.-N0.y;
  // Beside a mapped river: hollow, raw and treeless at once (rilievo.js).
  float brook=smoothstep(.55,.95,hollow)*smoothstep(.5,.9,bareSoil)*(1.-smoothstep(.1,.5,vTerra.a))*(1.-smoothstep(44.,50.,lat));

  // --- what lies here ---
  float shoulder=1.-smoothstep(${(4.75*SPAN).toFixed(2)},${(5.5*SPAN).toFixed(2)},lat+.7*(B.r-.5)+.3*(C.r-.5));
  float verge=1.-smoothstep(${(5.9*SPAN).toFixed(2)},${(8.4*SPAN).toFixed(2)},lat+3.4*(B.g-.5)+.8*(C.g-.5));
  float ditch=smoothstep(4.9,5.5,lat)*(1.-smoothstep(6.6,8.,lat))*smoothstep(.93,.985,N0.y);
  float turf=max(1.-wood,verge*(1.-.35*wood)*(1.-smoothstep(.2,.35,steep)))*(1.-shoulder)*(1.-brook)*(1.-block);
  shoulder*=1.-block;verge*=1.-block;
  // rock where the relief crops out and on anything too steep to hold soil
  float rk=vTerra.g+.5*(C.b-.5)+.35*(B.a-.5);
  #ifdef LONTANO
  rk=max(smoothstep(.36,.62,rk),smoothstep(.33,.45,steep+.16*(B.r-.5)+.07*(C.g-.5)));
  #else
  // (up to about 50 degrees a slope is broken ground, see below; then nothing holds)
  rk=max(smoothstep(.36,.62,rk),smoothstep(.37,.5,steep+.16*(B.r-.5)+.07*(C.g-.5)));
  #endif
  ${real?.treeline?`rk=max(rk,alp*smoothstep(.43,.53,.5*A.b+.35*B.r+.15*C.a+.5*vTerra.g-.12*hollow));
  float spun=0.;if(alp>.01&&snowCover>.01){spun=alp*spunta(P,A,B,C)*smoothstep(7.,12.,lat);rk=max(rk,1.2*spun);}`:''}
  #ifdef BASIN
  // The cover map calls the first metres of the shore water: that is the stone
  // bank of the railroads and bare ledge, not a hay field.
  rk=max(rk,(1.-smoothstep(2.5,5.,P.y))*(1.-smoothstep(.02,.2,cv.r+cv.g+cv.b+cv.a)));
  #endif
  rk=max(rk,.95*orlo*smoothstep(.47,.57,.55*C.r+.45*B.b));
  rk=mix(rk*smoothstep(4.9,5.6,lat),1.3,block);
  // leaves slide off beyond ~38 deg and drift into every hollow
  float leaf=wood*(1.-alp)*(1.-mix(.75,.5,prova3.z)*bareSoil)*(1.-smoothstep(mix(.2,.15,prova3.z),mix(.34,.26,prova3.z),steep+.12*(B.b-.5)))*(1.-.8*turf);
  // (past 45 degrees nothing stays, hollow or not: there hung orange cloth)
  float hold=1.-smoothstep(.2,.33,steep+.1*(C.b-.5));
  leaf=sat(leaf+hold*(.5*wood*max(hollow,0.)+.5*im.z*max(wood,.7)));
  // Across a valley a steep leaf slope glowed like a painting, all in strokes: the
  // noise of a metre, seen nearly flat. There the fall is weathered and thin, and
  // earth and stone show through in soft patches. (Not beside the road, not far off.)
  float erta=0.,nudo=0.;
  #ifndef LONTANO
  erta=smoothstep(.055,.1,steep)*smoothstep(38.,58.,dist)*(1.-smoothstep(170.,260.,dist))*smoothstep(10.,16.,lat)*(1.-alp)*(1.-block)*(1.-snowCover);
  if(erta>.01){nudo=.6*B.g+.4*B.r;leaf*=1.-.85*erta*smoothstep(.49,.6,nudo);}
  #endif
  // Under a rock wall: chips of its stone, leaves blown together between them.
  float chips=smoothstep(.72,.9,bareSoil+.3*(C.r-.5))*(1.-brook)*(1.-alp)*smoothstep(.84,.94,N0.y);
  leaf*=mix(1.,.35+1.1*smoothstep(.44,.6,.6*C.b+.4*B.r),chips);
  // the windrow that traffic and rail leave along the pavement
  // (heaps and gaps every few metres; wheels and the plough have ground it brown)
  float fila=(1.-alp)*(1.-smoothstep(5.5,6.7+(C.r-.5),lat)),pila=smoothstep(.36,.6,.55*B.a+.45*C.g);
  leaf=max(leaf*mix(1.,.35+.65*pila,fila),.85*wood*fila*pila);

  // --- the loose ground ---
  vec2 uv=g0*.5,dx=gx*.5,dy=gy*.5;
  vec2 from=uv;
  {
    float k=11.*A.g+3.*B.a,i=floor(k);
    jA=fract(sin(vec2(3.17,7.73)*(i+1.))*43.7);jB=fract(sin(vec2(3.17,7.73)*(i+2.))*43.7);
    jM=smoothstep(.36,.64,k-i);
  }
  // --- broken ground ---
  // Ribs of the bedrock and stones the ice left, dark earth, roots and moss, and
  // leaves where something holds them (falda.js). The steeper, the more stone.
  float rotto=0.,sasso=0.,pit=0.,ribA=0.;vec4 ribs=vec4(0.,0.,0.,.5);vec3 ribN=vec3(0.);
  #ifndef LONTANO
  rotto=smoothstep(.13,.27,steep+.12*(B.r-.5)+.05*(C.g-.5));
  // (and in patches on gentler wooded ground: a stony floor)
  rotto=max(rotto,.42*wood*smoothstep(.52,.64,A.g+.25*(B.a-.5))*smoothstep(.02,.07,steep));
  rotto*=(1.-block)*(1.-shoulder)*(1.-brook)*(1.-alp)*smoothstep(5.6,7.,lat)*(1.-turf*.8);
  if(rotto>.02&&dist<320.){
    vec2 shift;
    ribs=scarpa(g0,gx,gy,V,dist,shift,ribN,sasso,pit);
    uv+=shift*.5;
    float far=1.-smoothstep(220.,320.,dist);
    // how much of it stands out: first single stones, then ribs, at last all of it
    float line=mix(.9,.44,rotto)-.12*rk;
    ribA=sat((sasso-.55)*2.2+(ribs.a-line)*5.+.35*(C.a-.5)+.5)*smoothstep(.02,.2,rotto)*far;
    rotto*=far;
    // leaves are caught in the hollows and behind the ribs
    float still=1.-smoothstep(.3,.42,steep+.1*(C.b-.5));
    leaf=max(leaf*mix(1.,.55+.6*smoothstep(-.12,.1,pit),rotto),wood*still*rotto*smoothstep(-.02,.12,pit+.08*(B.g-.5)));
  }
  #endif
  // Which leaves: this week's yellow and orange under the birch and maple,
  // twiggy older fall, flat brown beech; needle duff under the conifers.
  float pick=.62*B.b+.38*A.a+.22*(C.b-.5)+.32*fila;
  float needles=smoothstep(.55,.72,textureGrad(fields,from*.026+.7,dx*.026,dy*.026).b);
  float idL=pick<.45?1.:pick<.565?0.:7.;
  if(needles>.35+.4*C.a)idL=8.;
  #ifndef LONTANO
  float pom=(1.-smoothstep(11.,17.,dist))*groundReady*(1.-rk)*(1.-snowCover)*(1.-ribA);
  if(pom>.02){
    // Parallax: leaf edges and stones stand up at a glancing look.
    float id=leaf>.45?idL:shoulder>.5?4.:2.;
    vec2 jj=jM<.5?jA:jB,dir=-vec2(dot(V,pT),dot(V,pU))/max(dot(V,pD),.22)*(.05*.5)*pom;
    float level=1.,h=textureGrad(groundMap,vec3(uv+jj,id),dx,dy).a,st=dist<8.?.125:.25;
    for(int i=0;i<8;i++){
      if(h>=level||level<=0.)break;
      level-=st;uv+=dir*st;
      h=textureGrad(groundMap,vec3(uv+jj,id),dx,dy).a;
    }
  }
  #endif
  float idS=max(max(shoulder,ditch*.8),max(brook,chips))>.45+.3*(C.r-.5)?4.:2.,idTop=idS;
  vec4 s=lay(idS,uv,dx,dy);
  vec3 col=s.rgb*groundGain[int(idS)];
  float height=s.a;
  // dark humus in the woods, the road's own mineral soil where it is raw
  col*=mix(${v3(TONE[2])},vec3(.62,.5,.4),wood*(1.-bareSoil)*(1.-shoulder));
  // (the damp earth of a wood is dark brown; in the sun its tint made an orange stripe between two ledges)
  {float umida=wood*bareSoil*(1.-shoulder)*prova3.z;col=mix(col,dot(col,vec3(.3,.59,.11))*vec3(.74,.58,.43),.75*umida);}
  if(chips>.02)col=mix(col,(.4+4.6*dot(col,vec3(.3,.59,.11)))*mix(${v3(TONE[0])},${v3(TONE[1])},.35+.5*B.b)*.8,.65*chips);
  col*=.72+.56*mix(C.r,.5,.7*erta);
  if(brook>.02){
    // Washed cobbles, sand in their lee, a dark line where the water stood.
    float g=dot(col,vec3(.3,.59,.11));
    vec3 bc=mix(vec3(.25,.232,.205)*(.3+5.2*g),vec3(.21,.175,.13)*(.75+.5*C.g),smoothstep(.52,.62,.6*B.r+.4*C.a));
    col=mix(col,bc*mix(.55,1.,smoothstep(.3,.7,B.b)),brook);
  }
  float crudo=max(bareSoil*(1.-brook),.7*rotto*(1.-ribA));
  if(crudo>.15&&dist<40.&&wood>.3){
    // Exposed roots: strands run down the raw face out of the turf mat.
    vec2 rq=g0+(uv-from)*2.;
    float r0=texture2D(fields,rq*vec2(.21,.075)+.17).r,r1=texture2D(fields,rq*vec2(.47,.13)+.61).g;
    float root=max(1.-smoothstep(.0,.016,abs(r0-.5)),.8*(1.-smoothstep(0.,.018,abs(r1-.52))));
    root*=smoothstep(.15,.5,crudo)*smoothstep(.22,.45,steep)*smoothstep(.42,.55,B.b)*(1.-smoothstep(26.,40.,dist));
    col=mix(col*(1.-.45*root),vec3(.2,.145,.095)*(.6+.8*C.b),root*.8);height+=.35*root;
  }
  ${real?.treeline?`if(alp>.01){
    // Frost-sorted grit, russet heath, gold sedge and black moss.
    float g=dot(col,vec3(.3,.59,.11));
    vec3 ac=vec3(.27,.27,.265)*(.35+5.*g);
    ac=mix(ac,vec3(.17,.105,.068)*(.5+1.*C.r),smoothstep(.48,.58,.6*B.r+.4*C.g));
    ac=mix(ac,vec3(.285,.245,.15)*(.55+.9*C.a),smoothstep(.5,.58,.65*B.g+.35*C.b));
    ac=mix(ac,vec3(.06,.07,.03),smoothstep(.56,.64,.7*B.b+.3*C.r)*.85);
    col=mix(col,ac,alp);
  }`:''}
  if(turf>.02){
    // Cured October verge, hay meadow and yard under the GPU grass.
    vec4 g=lay(5.,uv,dx,dy);
    float gl=dot(g.rgb,vec3(.3,.59,.11));
    // (same for its lighter and darker squares)
    gl=mix(gl,.238*gl/dot(textureLod(groundMap,vec3(uv+(jM<.5?jA:jB),5.),8.).rgb,vec3(.3,.59,.11)),smoothstep(.0,.12,abs(jM-.5)));
    vec3 tc=mix(vec3(.17,.17,.07),vec3(.33,.27,.14),sat(.3+B.r*.8+.5*(A.r-.5)))*(.35+2.7*gl);
    tc=mix(tc,vec3(.13,.17,.055)*(.4+2.6*gl),.55*smoothstep(.5,.75,B.a)+.5*cv.g*(1.-wood));
    // Streets, roofs and yards (light.js, cover class 6): from across a valley that
    // is grey and green between its trees, not a hay field.
    float paese=${real?'smoothstep(.5,.66,cv.a)*(1.-smoothstep(.73,.8,cv.a))*smoothstep(.12,.25,cv.g)*prova3.x':'0.'};
    float open=(1.-wood)*(1.-cv.g)*smoothstep(7.,10.,lat)*(1.-.9*paese);
    tc=mix(tc,vec3(.44,.35,.19)*(.35+2.7*gl),open*(.5+.4*B.g));
    #ifdef LONTANO
    float lontano=1.;
    #else
    // (beside the road the grass itself stands on it)
    float lontano=smoothstep(20.,45.,lat);paese*=mix(.6,1.,lontano);
    #endif
    tc=mix(tc,mix(vec3(.085,.105,.042),vec3(.17,.162,.15),smoothstep(.46,.62,.6*C.r+.4*B.g))*(.6+1.6*gl),.9*paese);
    tc=mix(tc,vec3(.115,.158,.048)*(.4+2.6*gl),.8*smoothstep(.85,.97,cv.g)*(1.-wood)*smoothstep(100.,135.,lat));
    // The map says grass or shrub for every ledge of a mountain. Up there that is no hay field but
    // slabs of weathered granite, dark cracks and seams, and scrub oak with blueberry in between,
    // thicker toward the wood. (As hay the bald heads over the Hudson were dunes of custard.)
    float monte=max(smoothstep(.02,.07,steep+.03*(B.g-.5))*mix(smoothstep(.05,.16,steep),1.,lontano),
    #ifdef LONTANO
    smoothstep(.8,3.,-vFar.w)*smoothstep(250.,600.,dist)
    #else
    0.
    #endif
    )*(1.-smoothstep(.2,.6,cv.g))*(1.-paese)*(1.-riva)*${real?'prova3.x*smoothstep(12.,24.,lat)':'0.'};
    if(monte>.01){
      vec3 lastra=mix(vec3(.27,.262,.243),vec3(.165,.162,.156),smoothstep(.36,.66,.55*C.r+.45*B.b))*(.72+.5*A.g)*(1.-.6*max(smoothstep(.028,.004,abs(B.r-.5)),smoothstep(.05,.01,abs(C.b-.5))));
      vec3 cespo=mix(mix(vec3(.128,.068,.03),vec3(.05,.058,.027),smoothstep(.5,.6,C.a)),vec3(.15,.115,.06),smoothstep(.56,.68,B.g))*(.65+.7*C.g);
      tc=mix(tc,mix(lastra,cespo,smoothstep(.42,.56,.42*B.a+.34*C.g+.24*A.r+.4*wood)),monte);
    }
    // (and mown grass across a valley is olive: single blades and their glint are gone)
    tc=mix(tc,tc*vec3(.62,.66,.6),.8*max(cv.g,.5*open)*(1.-paese)*(1.-monte)*smoothstep(250.,900.,dist)${real?'*prova3.x':'*0.'});
    float w=sat((turf*(1.-alp)*(1.-bareSoil)-.35+.6*(g.a-height))*3.+.5)*step(.02,turf);
    col=mix(col,tc,w);height=mix(height,g.a,w);
    if(w>.5)idTop=5.;
  }
  if(leaf>.03){
    vec4 l=lay(idL,uv,dx*(1.+4.*erta),dy*(1.+4.*erta));
    vec3 lc=l.rgb*groundGain[int(idL)];
    lc=mix(vec3(dot(lc,vec3(.3,.59,.11))),lc,.7); // the scans are redder than dry leaves of maple and birch: whole slopes looked like rust
    // fresh drifts glow, last year's leaves and wet hollows go dark
    float age=mix(.55*C.r+.45*B.a,.46+.25*(B.a-.5),erta);
    lc*=mix(vec3(.6,.53,.47),mix(vec3(1.08,1.,.92),vec3(1.17,1.02,.82),smoothstep(.5,.64,B.r)),smoothstep(.34,.6,age));
    lc=mix(lc,dot(lc,vec3(.3,.59,.11))*vec3(1.14,.93,.68)*(.62+.3*C.b),.78*fila);
    lc*=.7+.6*smoothstep(.2,.75,l.a);
    lc=mix(lc,mix(vec3(dot(lc,vec3(.3,.59,.11))),lc,.65)*.8,erta);
    float w=sat((leaf-.42+.8*(l.a-.5)+.5*(C.a-.5)*(1.-.8*erta)-.35*(height-.4))*3.4+.5);
    col=mix(col,lc,w);height=mix(height,l.a,w);
    if(w>.5)idTop=idL;
  }
  if(erta>.01)col=mix(col,vec3(.2,.19,.172)*(.75+.5*C.a),.7*erta*smoothstep(.6,.68,nudo));
  if(riva>.01)col=mix(col,mix(col,dot(col,vec3(.3,.59,.11))*vec3(1.1,.95,.76),.45)*(.5+.22*C.b),riva*(1.-snowCover));
  // Moss and low green: root collars, damp hollows, the shaded side.
  float moss=wood*(1.-alp)*smoothstep(.55,.68,.5*B.g+.3*C.g+.2*A.b+.1*hollow+.05*damp+.28*im.y+.1*rotto*(1.-sasso))*(1.-shoulder)*(1.-.7*verge)*(1.-snowCover);
  if(moss>.03){
    vec4 m=lay(3.,uv,dx,dy);
    vec3 mc=m.rgb*groundGain[3]*mix(vec3(.62,.86,.5),vec3(.9,1.,.62),C.b);
    float w=sat((moss-.4+.7*(m.a-height))*3.+.5);
    col=mix(col,mc,w*.9);
    if(w>.5)idTop=3.;
  }

  ${real?.treeline?`// Krummholz: wind-cut fir mats close over the gentler alpine ground
  // between the slabs. The planted ones carry it near; from ~30 m on the
  // ground wears their colour, or the whole mountain reads as bare heath.
  float mats=0.,ombraMughi=0.,cime=.5;
  if((cv.a>.35||alp>.02)&&dist>20.){
    float up=1.-smoothstep(${(real.treeline+10-real.datum).toFixed(1)},${(real.treeline+110-real.datum).toFixed(1)},P.y);
    float kf=max(cv.r,(cv.a>.9?.22:.8)*(.3+.7*up));
    float m=.55*textureGrad(fields,from*.042+.83,dx*.042,dy*.042).r+.3*B.b+.15*C.g;
    float t=.5+.29*(kf-.5);
    if(prova3.z>1.5){
      // They stand a metre and more: a ragged border of single firs, each with a lit and a dark
      // side, the last ones scattered on the slab, and a shadow on what lies behind them.
      vec4 abete=textureGrad(fields,from*.41+.19,dx*.41,dy*.41),macchia=textureGrad(fields,from*.17+.61,dx*.17,dy*.17);
      float orlo9=.1*(abete.r-.5)+.09*(macchia.g-.5);
      m+=orlo9;t+=.012;
      vec2 su9=vec2(dot(sun,pT),dot(sun,pU));su9*=.5*min(1.3/max(sun.y,.12),6.)/max(length(su9),.05)*step(.02,length(su9)); // (metres the shade of a fir reaches, in units of from)
      float m9=.55*textureGrad(fields,(from+su9)*.042+.83,dx*.042,dy*.042).r+.3*B.b+.15*C.g+orlo9;
      ombraMughi=(1.-smoothstep(t-.03,t+.02,m9))*(1.-smoothstep(170.,420.,dist));
      cime=abete.r+.6*(macchia.g-.5);
      mats=(1.-smoothstep(t-.03,t+.03,m))*smoothstep(20.,75.,dist)*(1.-smoothstep(.34,.5,steep))*(1.-verge);
      ombraMughi*=(1.-mats)*smoothstep(20.,75.,dist)*(1.-verge);
    }else
    mats=(1.-smoothstep(t-.018,t+.018,m))*smoothstep(20.,75.,dist)*(1.-smoothstep(.34,.5,steep))*(1.-verge);
    rk*=1.-mats;
    col=mix(col,vec3(.042,.063,.036)*(.5+1.*C.r)*(prova3.z>1.5?.45+1.35*smoothstep(.32,.68,cime):1.),mats);height=mix(height,.8,mats);
    if(prova3.z>1.5)col=mix(col,vec3(.13,.115,.09)*(.6+.8*C.g),.55*mats*smoothstep(.6,.72,.5*A.g+.5*B.a)); // (grey, wind-killed tops)
  }`:''}

  // --- small relief ---
  vec3 n=N0;
  float ao=1.-.3*sat(hollow)*wood,rough=.88;
  {
    float mid=1.-smoothstep(60.,150.,dist);
    vec2 g=(C.rg-.5)*.75*mid*(1.-.7*erta)+(B.ba-.5)*.5;
    // Open grass covers the dents of its soil. With the sun a few degrees up
    // they gave a lawn light and dark patches, the same ones every 3 m.
    g*=mix((1.-.65*cv.g)*min(1.,.2+2.2*sun.y),1.,wood);
    n=safeNorm(n+(pT*g.x+pU*g.y)*(.35+.65*wood)*(1.-shoulder)*(1.-.7*snowCover)*(1.-.6*ribA));
  }
  if(rotto>.02){
    // the stone in its own colours, over the drawing of the scan
    float l=dot(ribs.rgb,vec3(.3,.59,.11))/.2,g=1.;
    if(dist<60.){vec4 d=lay(10.,g0*.41,gx*.41,gy*.41);g=mix(1.,dot(d.rgb,vec3(.3,.59,.11))/${rockMean[0].toFixed(3)},.6*(1.-smoothstep(30.,60.,dist)));}
    vec3 st=mix(${v3(TONE[1])},${v3(TONE[0])},sat(.25+.5*(B.b-.2)+.35*(l-1.)))*mix(vec3(l),ribs.rgb/.2,.25)*g;
    // lichen on what stands free, moss that climbs onto it, a dark foot in the earth
    st=mix(st,vec3(.3,.32,.27)*(.5+.5*l),.3*smoothstep(.56,.68,C.g*.6+B.r*.4)*smoothstep(.55,.8,ribs.a));
    st=mix(st,mix(vec3(.05,.062,.016),vec3(.13,.155,.042),C.b)*(.55+.45*l),wood*smoothstep(.5,.64,.55*B.g+.3*C.r+.35*(n.y-.6))*.8);
    col=mix(col*(1.-.4*rotto*smoothstep(.0,.16,pit)),st,ribA);height=mix(height,ribs.a,ribA);
    n=safeNorm(n+ribN*mix(.5*rotto,1.25,ribA));
    ao*=1.-.55*max(rotto,ribA)*smoothstep(-.03,.2,pit);rough=mix(rough,.8,ribA);
  }
  #ifndef LONTANO
  if(dist<30.){
    float nk=1.-smoothstep(20.,30.,dist);
    vec2 jj=jM<.5?jA:jB;
    // Less the broad dents of the scan (its 25 cm mean): they come back every
    // 2 m, and under a sun a few degrees up a lawn looked quilted.
    vec2 m=(textureGrad(groundNormal,vec3(uv+jj,idTop),dx,dy).xy-textureLod(groundNormal,vec3(uv+jj,idTop),8.).xy)*2.;
    vec2 r=textureGrad(groundArm,vec3(uv+jj,idTop),dx,dy).rg;
    n=safeNorm(n+(pT*m.x+pU*m.y)*1.15*nk*groundReady*(1.-.8*ribA));
    ao*=mix(1.,r.x*(.55+.6*height),nk*groundReady);rough=mix(rough,r.y,nk*groundReady);
  }
  #endif
  // Contact: root collars and stones sit in shade, leaves and dirt.
  ao*=1.-.3*im.z-.2*im.y;
  col*=1.-.15*im.z;

  // --- rock ---
  float wetS=0.,rockA=0.;
  if(rk>.01){
    vec3 nr;float hi;
    vec3 ra=roccia(P,dX,dY,N0,A,B,Cr,dist,px,wood*(1.-alp),nr,wetS,hi);
    rockA=sat((rk-.5+.55*(hi-.45)-.2*(height-.45)*wood)*4.+.5);
    // Under the trees a slab is dull: decades of lichen and needle stain, and
    // a rim of washed soil where it goes into the ground.
    float low=wood*(1.-alp)*(1.-snowCover);
    ${routeName==='whiteface'?`ra*=mix(1.,.6,sat(low*1.6));`:''}
    float crust=smoothstep(.4,.62,.55*C.a+.45*B.r);
    ra=mix(ra,dot(ra,vec3(.3,.59,.11))*mix(vec3(.62,.63,.55),vec3(.98,1.04,.84),C.g),.6*crust*low);
    ra=mix(ra,col*.7,.75*low*(1.-smoothstep(.55,1.05,rk+.4*(C.r-.5)+.25*(hi-.45))));
    // leaves and needles caught on treads and in the cracks
    float hold=smoothstep(.74,.9,nr.y+.25*(C.a-.5))*wood*(1.-alp)*.85;
    rockA*=1.-hold*(1.-snowCover);
    // soil line: the foot of a face is splashed and dark
    col*=1.-.45*rk*(1.-rockA);ao*=1.-.35*rk*(1.-rockA);
    col=mix(col,ra,rockA);n=safeNorm(mix(n,nr,rockA));ao=mix(ao,gAo,rockA);
    rough=mix(rough,.78,rockA);wetS*=rockA;
  }

  rockA=max(rockA,.9*ribA);
  #ifdef LONTANO
  float sh=sole;
  #else
  float largo=smoothstep(24.,60.,abs(coord.x)),sh=surfaceLight(P+N0*largo,N0)*radente(N0,largo); // (out there the far map alone knows the land, in cells of ten metres)
  #endif
  ${real?.treeline?`sh*=1.-.75*ombraMughi;`:''}
  // (deep between the blocks no sun gets in, whatever the shadow map resolves)
  sh*=mix(1.,smoothstep(.12,.7,vBlock.x),.75*block);
  #ifndef LONTANO
  // The scan's own height shades itself under a low sun.
  if(dist<13.&&sh>.02&&rockA<.5&&groundReady>.5&&snowCover<.5){
    vec2 jj=jM<.5?jA:jB,sd=vec2(dot(sun,pT),dot(sun,pU))/max(dot(sun,pD),.12)*.016;
    float h1=textureGrad(groundMap,vec3(uv+jj+sd,idTop),dx,dy).a;
    sh*=1.-.6*sat((h1-height-.05)*4.)*(1.-smoothstep(8.,13.,dist));
  }
  if(rotto>.05&&sh>.02&&dist<45.&&snowCover<.5&&groundReady>.5){
    // so do the ribs, a forearm high
    vec2 jj=jM<.5?jA:jB,sd=vec2(dot(sun,pT),dot(sun,pU))/max(dot(sun,pD),.16)*.05,u=(g0+(uv-from)*2.)*KR+jj;
    float h1=textureGrad(groundMap,vec3(u+sd*.35,6.),gx*KR,gy*KR).a-.28,h2=textureGrad(groundMap,vec3(u+sd*.9,6.),gx*KR,gy*KR).a-.72;
    sh*=1.-.8*max(rotto,ribA)*sat((max(h1,h2)-ribs.a-.02)*6.)*(1.-smoothstep(28.,45.,dist));
  }
  #endif

  // --- snow ---
  float snow=0.,heap=0.,above=1.,gritty=0.,leaning=0.;vec2 roll=vec2(0.);
  if(snowCover>.01){
    // On the loose ground a cover some centimetres deep: leaf edges, grit and tufts look out where it is thin, and its rim there
    // has a height (neve.js). Rock carries it on every tread and in clots on the side of the storm.
    float cm=coltre(P.xz,N0,hollow,wood,needles,im.z),poke=mix(7.,2.5,smoothstep(12.,45.,dist))*(smoothstep(.05,1.05,height)-.4),deep=cm-poke;
    // (its rim is wet and glassy for a finger's breadth; on a bank too steep for a cover the storm has thrown it into every groove)
    float soft=1.1+30.*px,steep=smoothstep(.86,.7,N0.y),held=max(rockA,steep)>.01?posa(P,N0,rockA>.5?sat(n.y-N0.y+.5)-.5:1.6*(height-.45)*(1.-smoothstep(12.,45.,dist)),1.,0.,.75):0.;
    // (free of it is only what the water wets: a step at the edge of a river, a hand's height over a lake. The bank above is as white as the land)
    float riva=0.;
    if(strand>.01){
      float n9=textureLod(fields,P.xz*.11+P.y*.07,max(0.,log2(dist*.05))).r-.5;
      riva=strand*(1.-smoothstep(.03,.22,abs(P.y-lakeLevel)<1.6?P.y-lakeLevel+.3*n9:9.));
      ${onRiver?'riva=max(riva,smoothstep(.86,.97,vShore+.22*n9));':''}
      #if defined(LONTANO)&&defined(BASIN)
      riva=strand;
      #endif
    }
    float over=max(smoothstep(-soft,soft,deep),held*steep)*snowCover*(1.-.95*riva);
    snow=mix(over,held*(1.-.95*riva),rockA);
    ${real?.treeline?'snow*=1.-.8*spun*smoothstep(.7,.4,C.b);n=safeNorm(n+vec3(N0.x,0.,N0.z)*1.5*spun*rockA);':''}
    // frost dulls the stone's own colour, melt darkens what lies bare
    col=mix(col,vec3(dot(col,vec3(.3,.59,.11)))*vec3(.96,1.,1.05),.55*rockA*snowCover);
    float bald=(1.-over)*(1.-rockA)*snowCover;
    col*=mix(vec3(1.),vec3(.8,.74,.68),bald);ao*=1.-.3*bald*exp(min(0.,deep)*.45);
    // seeps freeze into curtains of ice
    float ice=smoothstep(.72,1.,wetS)*smoothstep(.46,.62,C.b+.4*(B.g-.5))*snowCover;
    col=mix(col,vec3(.58,.68,.75)*(.7+.6*C.r),ice*.75);rough=mix(rough,.16,ice);
    // Its top: the ground below shows through a thin cover, a deep one is smooth; down to the litter at every hole.
    float top=poke+deep*smoothstep(0.,2.6,deep),tx=dFdx(top),ty=dFdy(top),ea=dot(dX,dX),eb=dot(dY,dY),ec=dot(dX,dY);
    vec3 lean=(dX*(tx*eb-ty*ec)+dY*(ty*ea-tx*ec))/max(ea*eb-ec*ec,1e-14)*.01;
    lean*=min(1.,.9/max(length(lean),1e-4))*(1.-smoothstep(60.,170.,dist))*(1.-.8*smoothstep(.009,.032,px)); // (four pixels share one slope: seen small it would be a raster)
    vec4 K=texture2D(fields,mat2(.8,.6,-.6,.8)*P.xz*.127); // laid by the wind in soft swells
    vec3 crust=vec3(B.r-.5,0.,B.g-.5)*.3+vec3(K.r-.5,0.,K.b-.5)*.45*max(1.-smoothstep(50.,150.,dist),${real?.treeline?'1.5*alp*(1.-smoothstep(300.,900.,dist))':'0.'});
    #ifndef LONTANO
    if(dist<26.){vec2 m=textureGrad(groundNormal,vec3(uv+(jM<.5?jA:jB),9.),dx,dy).xy*2.-1.;crust+=vec3(m.x,0.,m.y)*.55*groundReady*(1.-smoothstep(15.,26.,dist));}
    #endif
    n=safeNorm(mix(n,safeNorm(N0+crust-lean*(1.-rockA)),snow*.92));
    ao=mix(ao,1.-.2*sat(hollow),snow);rough=mix(rough,.6,snow);
    // what the wood has dropped on it since: slivers of bark, seeds, needles, one here and there (thinner than a pixel they fade, they do not dance)
    float bits=0.;
    #ifndef LONTANO
    if(wood>.05&&dist<22.){
      vec2 s9=mat2(.83,.56,-.56,.83)*P.xz*6.5,c9=floor(s9);float r9=hash21(c9+3.7);
      if(r9<.5*wood*(.35+needles)){
        vec2 f9=s9-c9-.5-.55*vec2(hash21(c9+11.3)-.5,hash21(c9+29.1)-.5);float w9=r9*251.3;
        f9=vec2(cos(w9)*f9.x+sin(w9)*f9.y,cos(w9)*f9.y-sin(w9)*f9.x);
        float half9=.012+.02*hash21(c9+5.1),pp=6.5*px;
        bits=smoothstep(half9+pp,half9-.5*pp,abs(f9.y+.6*f9.x*f9.x))*smoothstep(.2+pp,.16,abs(f9.x))*min(1.,2.*half9/max(pp,1e-4))*(1.-smoothstep(12.,22.,dist));
      }
    }
    #endif
    col=mix(col,mix(vec3(.8),mix(vec3(.13,.085,.05),vec3(.24,.17,.1),B.r),.8*bits),snow);
    float line=${footGLSL}+straggle(coord.y,sign(coord.x)),e=lat-${crestGLSL}+${footGLSL}-line,hump=lat<6.6?vBank*exp(-e*e/(e<0.?.3:1.1)):0.;
    float on=lat<6.6?max(smoothstep(.06,.3,hump),smoothstep(.03,.2,vBank)*(1.-smoothstep(-.3,0.,e))):0.;
    if(on>.01){
      // Thrown up by the plough (neve.js). Its slope comes from its section, per pixel.
      float near=1.-smoothstep(16.,50.,dist);vec2 rim=vec2(-1.,0.);
      vec4 Z=near>0.?zolle(coord.y,lat,line,rim):vec4(0.,0.,0.,.5);
      // (over the crest it goes from one side to the other within two hands, and the crest wanders: where the two met at e=0 a double line ran along the bank as if drawn with a ruler)
      float ec=e+.22*(texture2D(fields,P.xz*.31+vec2(.11,.7)).g-.5)+.12*(B.a-.5),over_=.72*ec/(ec<0.?.3:1.1)*hump;
      leaning=mix(min(over_,neveLean(9.,0.)*vBank*(1.-smoothstep(-.3,.16,ec))),over_,smoothstep(-.04,.24,ec));
      leaning*=neveLean(lat,line)/neveLean(9.,0.);
      float ee=dot(dX,dX),gg=dot(dY,dY),kk=dot(dX,dY);
      vec3 go=(dX*(gL.x*gg-gL.y*kk)+dY*(gL.y*ee-gL.x*kk))/max(ee*gg-kk*kk,1e-14);
      go=safeNorm(vec3(go.x,0.,go.z))*sign(coord.x);
      vec3 way=normalize(vec3(-go.z,0.,go.x));if(dot(way.xz,vec2(dX.x*gX.x+dY.x*gY.x,dX.z*gX.x+dY.z*gY.x))<0.)way=-way;
      above=mix(1.,zolleSky(Z,rim),near);
      roll=neveRoll(Z,P,sh,smoothstep(-.05,.2,lat-line))*near;
      // Road grit, more of it toward the lanes.
      gritty=.25*(1.-smoothstep(.15,.9,lat-line))+.08*smoothstep(.5,1.,Z.w)*smoothstep(0.,.12,Z.z);
      snow=max(snow,on);col=mix(col,vec3(.8),on);heap=on;
      n=safeNorm(mix(n,safeNorm(N0+go*(leaning+roll.y)+way*roll.x),on));
      // (on its far side the sun only grazes it: there the shadow map draws stripes, and a fleck through the crowns hung on the bank like a smear)
      sh*=mix(1.,smoothstep(-.06,.16,dot(safeNorm(N0+go*leaning),sun)),on);
    }
  }

  // --- water ---
  float pool=0.,rill=0.;
  float wet=sat(damp+.55*wetS*(1.-snowCover)+.9*strand)*(1.-snow);
  if(wet>.01){
    float por=mix(.62,.6+.12*wetS,rockA);
    col*=mix(vec3(1.),vec3(1.-por)*vec3(1.04,1.,.95),wet);
    col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.+.25*wet);
    // Water stands between the tufts in the lowest spots. As a band along the
    // whole ditch it mirrored the pale sky and read as snow in the rain.
    pool=damp*smoothstep(.976,.993,N0.y)*smoothstep(.3,.52,.45*hollow+.2*ditch+.9*(.5-height)+.8*(C.a-.5)+.5*(B.b-.5))*(1.-rockA)*(1.-.75*turf)*(1.-snow);
    rough=mix(rough,mix(.5,.17+.25*C.g-.08*wetS,rockA),wet);
    rough=mix(rough,.04,pool);n=safeNorm(mix(n,vec3(0.,1.,0.),pool));col*=1.-.55*pool;
    if(rockA>.1&&damp>.15&&dist<220.){
      // [pioggia] Rain runs down a face in rills, hand wide and the full height: there the stone is dark and
      // smooth and throws back sky and sun, between them it is only damp. Without them wet rock looked dry.
      vec2 at=vec2(coord.y*.37+.12*(B.r-.5),P.y*.031);
      rill=smoothstep(.46,.62,texture2D(fields,at).g*.6+texture2D(fields,at*vec2(3.7,2.3)+.31).r*.4)*smoothstep(.93,.6,N0.y)*rockA*damp*(1.-snow);
      col*=1.-.45*rill;rough=mix(rough,.12,rill);
    }
  }

  // --- light ---
  float nl=dot(n,sun),soft=mix(.13,.05,rockA);
  vec3 lit=col*(ambientLight(n,P)*ao+keyLight*(max(0.,(nl+soft)/(1.+soft))+.05*ao)*sh);
  rough=max(rough,.66*rockA*smoothstep(80.,260.,dist));
  float gloss=1.-rough;
  if(gloss>.3){
    vec3 H=safeNorm(sun+V);
    float a=rough*rough+.012,q=sat(dot(n,H)),D=a*a/(3.1416*sq(q*q*(a*a-1.)+1.));
    float F=.04+.96*pow(1.-sat(dot(V,H)),5.);
    // (only a film on rock and open water throw the low sun back whole; bare wet earth between the tufts lay on the bank like snow)
    lit+=keyLight*sh*min(mix(.1,6.,max(rockA,pool)),D*F*.25)*sat(nl*4.);
    vec3 R=reflect(-V,n);R.y=abs(R.y);
    // Low rays meet the far bank and the woods, not the open sky.
    lit+=ambientLight(R,P)*(.035+.6*pow(1.-sat(dot(V,n)),5.))*smoothstep(.3,.85,gloss)*(.8+1.2*pool)*ao*mix(.22+.78*smoothstep(.06,.55,R.y),.3+.35*wet*smoothstep(.02,.5,R.y)+.2*rill,rockA);
  }
  if(snow>.01){
    vec3 white=neveLuce(P,n,sh,ao);
    // (a thin rim lets the light through, and the leaves below it colour it)
    lit=mix(lit,white*(col/.8),snow);
    if(heap>0.){
      vec3 packed=neveLit(P,n,sh,above,gritty,roll);
      if(dist<60.){
        // The sky that a car takes away, as on the road beside it (surface.js).
        float cielo=1.,by=9.,gap;
        for(int i=0;i<7;i++){
          vec3 q=P-(i<1?playerPos:cars[max(i-1,0)].xyz),a=i<1?playerDir:axes[max(i-1,0)];
          if(dot(q,q)<64.){cielo*=sottoscocca(vec2(dot(q.xz,vec2(-a.z,a.x)),dot(q.xz,a.xz)),impronta[i],gap);by=min(by,gap);}
        }
        packed*=mix(cielo,1.,.6*sh*smoothstep(-.05,.3,by));
      }
      lit=mix(lit,packed,heap);
    }
    lit+=keyLight*(sh*snow*sparkle(P,V)*(1.4+5.*pow(sat(dot(n,safeNorm(sun+V))),6.))*(1.-rainCloud)*(1.-smoothstep(25.,70.,dist)));
  }
  if(hb>0.)lit=mix(lit,far,hb);
  #ifdef LONTANO
  lit=lit*(1.-folta.a)+folta.rgb;
  #else
  ${real?'if(cespi>.01){vec4 folta=macchia(P,N0,sh,coniferAt(P.xz,.35),ripa)*cespi;lit=lit*(1.-folta.a)+folta.rgb;}':''}
  #endif
  esce=lit;
  }}}
  #ifdef LONTANO
  }
  #endif
  gl_FragColor=vec4(aerial(esce,P)*dopo,veil);
}`
