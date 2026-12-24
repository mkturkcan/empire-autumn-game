// Real routes: the one material every mapped building is drawn with
// (src/real-buildings.js). Poly Haven CC0 scans (public/scan/tex) in three
// texture arrays, each layer at its physical scale; paints re-tint the
// scanned board by its own luminance so every house takes its colour but
// keeps the scan's grain, laps and wear. Procedural codes (>= 32) draw the
// trim, glass, doors, shutters, lattice, signs, log ends and gravel.
// Weathering from two per-vertex distances: above the ground (rain splash,
// green algae on the north foot) and below the eave (drip streaks), moss on
// north-facing roofs, snow on everything that faces up.
import * as T from 'three'
import {scanLayers} from './scan.js'
import {common} from './light.js'
import {riflesso} from './vernice.js'
import {lite,rich,lavish,apparecchio} from './leggero.js'
import {stampaGLSL,stampaUniforms} from './stampa.js'
import {real} from './route.js'
// how much of its light the ground of a joint keeps (muretti.js): laid dry, or in mortar
const FONDO={ny23a:'.4',whiteface:'.48',ny218:'.7'}[real?.id]??'.75'
import {relay} from './staffetta.js'
import {ventoGLSL} from './vento.js'
import {vetrina,roba,negozio} from './vetrina.js'
import {cambioVertex,cambioFragment,cambioCasa,trapasso,portata} from './cambio.js'
import {centro} from './quartiere.js'

// id, tile (m), gain, repaint luminance weights (rgb) / mean, metal
export const LAYERS=[
  ['exterior_wall_cladding_03',1.0,1.6,[.3,.59,.11],.39,0],   // 0 lap siding, 10-11 cm laps
  ['distressed_painted_planks',1.25,2.2,[.3,.59,.11],.2,0],   // 1 vertical boards (barns, board and batten)
  ['blue_painted_planks',1.05,2.0,[.3,.59,.11],.14,0],        // 2 weathered shiplap
  ['old_planks_02',1.3,2.4,[.3,.59,.11],.1,0],                // 3 grey barn boards
  ['raw_plank_wall',2.0,1.0,[.3,.59,.11],.26,0],              // 4 sawn lumber (decks, sheds)
  ['roof_slates_02',2.2,.85,[.3,.59,.11],.26,0],              // 5 cedar shakes
  ['roof_slates_03',2.0,1.3,[.3,.59,.11],.165,0],             // 6 slate / laminated shingle
  ['bitumen',1.6,2.4,[.3,.59,.11],.035,0],                    // 7 asphalt shingle base
  ['box_profile_metal_sheet',2.6,1.0,[1,0,0],.146,.6],        // 8 standing-seam / ribbed steel
  ['corrugated_iron_02',1.4,1.9,[.3,.59,.11],.095,.75],       // 9 galvanised corrugated
  ['brick_wall_10',1.65,3.4,[.3,.59,.11],.045,0],             // 10 common brick
  ['painted_brick',1.45,1.0,[.1,.45,.45],.36,0],              // 11 painted brick
  ['concrete_block_wall',1.6,4.2,[.3,.59,.11],.05,0],         // 12 block
  ['brushed_concrete',2.0,1.8,[.3,.59,.11],.13,0],            // 13 poured concrete
  ['stacked_stone_wall',2.0,2.2,[.3,.59,.11],.07,0],          // 14 Catskill bluestone
  ['old_stone_wall',2.2,1.15,[.3,.59,.11],.2,0],              // 15 fieldstone
  ['mossy_stone_wall',2.0,2.4,[.3,.59,.11],.065,0],           // 16 mossy rubble
  ['stone_wall_04',2.4,1.7,[.3,.59,.11],.155,0],              // 17 granite blocks
  ['exterior_wall_cladding_02',1.3,2.2,[.3,.59,.11],.06,0],   // 18 asphalt brick-pattern siding
  ['green_rough_planks',1.1,1.6,[.3,.59,.11],.15,0]           // 19 green-painted rough boards
]
export const L=Object.fromEntries(['CLAP','BOARD','SHIP','BARN','LUMBER','SHAKE','SLATE','ASPHALT','METAL','CORR','BRICK','PBRICK','BLOCK','CONCRETE','BLUESTONE','FIELD','MOSSY','GRANITE','INSUL','GREEN'].map((k,i)=>[k,i]))
// procedural codes
export const C={TRIM:32,GLASS:33,DOOR:34,SHUTTER:35,LATTICE:36,SIGN:37,LOGS:38,GRAVEL:39,TAR:40,DARK:41,AWNING:42,LAMP:43,ROOFING:44,FLAG:45,PUMPKIN:46,LEAF:47,NEON:48,ICE:49,STRAW:50,SCREEN:51,SOLAR:52,LOGWALL:53,FISH:54,CORE:55,MUM:56,COTTO:57,PALO:58,SMALTO:59}

const NL=LAYERS.length
const vertex=/*glsl*/`
attribute vec4 nrm,tint,info;
attribute vec2 wuv;
uniform float snowCover,clock,damp,rain;
uniform vec4 windGust;
uniform vec3 playerPos;
${ventoGLSL}${lite?cambioCasa+'\nuniform vec3 bCentro;':cambioVertex}
varying vec3 P,N;
varying vec2 U;
varying vec4 Ct,I;
void main(){
  vec3 pos=position;${lite?'if((int(nrm.w*127.+.5)&8)>0)pos-=modelMatrix[3].xyz-bCentro;':''} // (quartiere.js: a corner of the shared arrays)
  // flags: held at the hoist (info.y 0), free at the fly, in the trees' wind;
  // info.z is the flag's phase, 255 a flag that hangs still
  if(abs(info.x-45.)<.5&&info.z<250.){
    // (the waves run along the cloth with the air, quicker and higher in a gust)
    float k=info.y/255.,t=ventoRun*.9004854+info.z*.1,air=ventoAt((modelMatrix*vec4(pos,1.)).xz).x;
    pos+=nrm.xyz*(sin(k*6.5-t)*.17+sin(k*3.-ventoRun*.5675729+info.z*.063+pos.y*2.)*.12)*k*min(1.15,.2+.13*air);
    pos.y-=.34*k*k*(1.-min(1.,air*.2));
  }
  // icicles: the tip vertex carries its length (cm) and lies at the eave
  // (zero area) unless there is snow on the roofs. In the rain, and for a
  // while after it, the same blades are what drips from the eave: a drop
  // swells, lets go and falls past the wall, drawn as long as it travels in
  // a sixtieth of a second and never thinner than a pixel.
  if(abs(info.x-49.)<.5){
    float ice=smoothstep(.25,.7,snowCover),h=info.z*.00392;
    if(ice>0.||damp<.3)pos.y-=info.y*.01*ice;
    else{
      float tip=wuv.y,out_=wuv.x*2.-1.,period=mix(7.+17.*h,.7+1.3*h,smoothstep(0.,.3,rain));
      float s=max(0.,fract(clock/period+h*41.3)*period-.35*min(period,1.5));
      vec3 q=pos-vec3(nrm.z,0.,-nrm.x)*out_*info.w*.001;
      float range=distance((modelMatrix*vec4(q,1.)).xyz,cameraPosition);
      q+=vec3(nrm.z,0.,-nrm.x)*out_*max(.003,range*.00036)*step(range,75.);
      q.xz+=windGust.xy*windGust.z*.22*s;
      q.y+=-4.9*s*s+tip*min(4.9*s*s+.004,.008+.16*s);
      pos=q;
    }
  }
  // Wet snow has a thickness: the rim of kerbs, mailboxes, bins and fences rises with it (info.z: centimetres below their top).
  if(snowCover>.01&&abs(info.w-250.)<.5&&info.z<7.5&&info.x<42.){
    vec2 q=(modelMatrix*vec4(pos,1.)).xz;float w=.5+.5*sin(q.x*.8+q.y*.53)*sin(q.y*.71-q.x*.33);
    pos.y+=snowCover*(1.-smoothstep(0.,7.,info.z))*(abs(info.x-15.)<3.?.03+.055*w-.008*step(info.x,16.5):.04+.025*w);
  }
  P=(modelMatrix*vec4(pos,1.)).xyz;N=normalize(nrm.xyz)*(1.+float(int(nrm.w*127.+.5)>>4)/7.);U=wuv; // (as long as 1 to 2: how far across the wall under a window, wall() in real-buildings.js)
  Ct=tint;I=info;vCambio=cambia(P);
  // from the matrix made in doubles on the CPU: kilometres from the origin a
  // 32-bit world position is 1 to 2 mm off, and boards cut through their lettering
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(pos,1.));
}`
const cotto=/*glsl*/`
// Old brick: the scan has orange sand in its joints and bricks from three kilns. Half that spread, more of it in places; courses that came out darker; joints black with
// soot, elsewhere filled anew; and lime, which the wet has drawn out of the wall above its foot and below a leak.
vec3 cotto(vec3 s,vec3 tint,vec2 U,float above,float seed){
  vec4 a=texture2D(fields,vec2(U.x*.023,U.y*.067)+seed*.17),b=texture2D(fields,vec2(U.x*.061,U.y*.83)+seed*.31),c=texture2D(fields,vec2(U.x*.83+seed*.13,U.y*.037+U.x*.111));
  float L=dot(s,vec3(.3,.59,.11));
  vec3 k=mix(mix(vec3(.15,.0755,.054),s*3.4,.45+.35*a.r)*tint*mix(vec3(.72,.67,.66),vec3(1.16,1.11,1.05),smoothstep(.3,.66,.6*a.g+.4*b.r)),vec3(1.72,1.56,1.3)*L*mix(.68,1.25,smoothstep(.46,.6,a.b)),smoothstep(.045,.09,L));
  return mix(k,vec3(.33,.3,.265)*(.6+.8*b.g),.6*smoothstep(.1,.5,above)*max(smoothstep(.48,.7,c.b)*(1.-smoothstep(.8,2.6,above+1.5*(b.g-.5))),.5*smoothstep(.6,.76,c.g)*smoothstep(.52,.64,a.a)));
}
`
const fragment=common+cotto+/*glsl*/`
uniform highp sampler2DArray bMap,bNor,bArm;
uniform sampler2D bSigns;
uniform samplerCube bProbe;
uniform sampler2D mirrorMap;uniform mat4 mirrorVP;uniform vec4 mirrorPlane; // the road's mirror image (renderer.js)
uniform vec3 probeAt[6];
int faceOf(vec3 q){vec3 a=abs(q);return a.x>max(a.y,a.z)?(q.x>0.?0:1):a.y>a.z?(q.y>0.?2:3):(q.z>0.?4:5);}
uniform float bReady,rain,damp;
uniform vec4 bTile[${NL}];
uniform vec4 bPaint[${NL}];
varying vec3 P,N;
varying vec2 U;
varying vec4 Ct,I;
${cambioFragment}
float h12(vec2 p){return hash21(p);}
// how well a slope sheds its leaves: 0 on low pitches, 1 on steep ones
float up_leaf(vec3 n){return smoothstep(.8,.45,n.y);}
float box2(vec2 p,vec2 a,vec2 b){vec2 s=step(a,p)*step(p,b);return s.x*s.y;}
// the number of the opening this pixel lies in
vec2 vano(vec3 n){return floor((P.xz-U.x*vec2(-n.z,n.x))*.7+.5)+floor((P.y-U.y)/2.)*7.;}
// weathered colour: k greys it, and the purer the paint the more it loses
vec3 stinto(vec3 c,float k){float a=max(c.r,max(c.g,c.b)),b=min(c.r,min(c.g,c.b));return mix(c,vec3(dot(c,vec3(.3,.55,.15))),sat(k+.34*smoothstep(.42,.9,(a-b)/max(a,.01))));}
// October on the ground: single fallen leaves of 7 to 9 cm, the share dens of
// all 14 cm cells holding one
#ifdef VETRINA
${vetrina}
#endif
float foglia=0.; // how much of a leaf this pixel lies on: it floats on the film
// Outline of a fallen leaf, above 0 inside; p from its middle in half lengths. k below .5: a maple
// with five lobes, notched at its stalk; above: the oval of beech and birch.
float lobi(vec2 p,float k){
  if(k<.5){
    vec2 q=p*.5+vec2(0.,.2);float b=abs(atan(q.x,q.y)),l=max(max(1.-1.9*b,.86*(1.-2.3*abs(b-.92))),.55*(1.-2.2*abs(b-1.75)));
    return max(.27+.45*l-.14*smoothstep(2.35,2.9,b)-length(q),min(.014-abs(q.x+.05*q.y),.3+q.y)-.6*step(0.,q.y))*2.;
  }
  float v=sat(p.y*.5+.5);return pow(sin(3.1416*pow(v,.88)),.92)*(1.-.05*abs(fract(v*11.)-.5))*mix(.5,.66,k)-abs(p.x)-step(1.,abs(p.y));
}
void foglie(vec3 P,float dens,inout vec3 alb,inout vec3 nr,inout float rough){
  vec2 q=mod(P.xz,64.)/.14,c=floor(q),f=fract(q)-.5;float fl=(fwidth(P.x)+fwidth(P.z))/.14,h=h12(c+17.3),a=h*44.,k=h12(c+2.9);
  f+=.2*(vec2(h12(c+3.1),h12(c+7.7))-.5);f=mat2(cos(a),sin(a),-sin(a),cos(a))*f;
  float r=k<.5?.3+.08*fract(h*7.7):.2+.07*fract(h*7.7),qui=step(h12(c+9.3),dens),on=qui*smoothstep(-.5*fl-.004,.5*fl+.004,lobi(f/r,k)*r);
  // (it lies on the ground: the dark beside it is on the side away from the sun)
  vec2 via=mat2(cos(a),sin(a),-sin(a),cos(a))*(-sun.xz/max(.3,sun.y))*.055;float buio=qui*(1.-on)*smoothstep(-.06,.05,lobi((f-via)/r,k)*r)*(1.-smoothstep(.3,.9,fl));
  alb*=1.-.5*buio;
  vec3 col=k<.22?vec3(.42,.25,.03):k<.42?vec3(.36,.1,.02):k<.7?vec3(.24,.11,.035):vec3(.27,.19,.08);
  vec2 g=f/r;vec4 vena=texture2D(fields,f*vec2(.31,.23)+h*3.);
  col*=(.62+.76*vena.r)*mix(1.,1.28,(1.-smoothstep(.02,.05+2.*fl,min(abs(g.x),abs(fract((g.y-abs(g.x)*.8)*3.)-.5)*.5)))*.7);
  col=mix(col,vec3(.13,.07,.03),smoothstep(.52,.7,vena.g)*.6);
  float w=mix(on,dens*.17,smoothstep(.6,1.8,fl));
  foglia=w;alb=mix(alb,col*(.6+.6*h),w);rough=mix(rough,.8,w);nr=normalize(nr+(vec3(h12(c+4.4)-.5,0.,h12(c+8.8)-.5)*.6+vec3(cos(a),0.,sin(a))*g.x*(h<.5?.5:-.4))*on);
}
// How far the years have got with a house: two in ten have just been painted (0), two let everything go (1.4), the others stand between.
float usura(float seed){float e=fract(seed*.1373);return smoothstep(.15,.25,e)*(.625+.25*e)+.5*smoothstep(.75,.85,e);}
// Paint on wood outdoors: brush and grain, a film of green and grey where the rain runs, dirt low down, butt joints in what is longer than a board, dark under what covers it.
vec3 dipinto(vec3 c,float above,float below,float seed,vec2 f,inout float ao){
  float chiaro=smoothstep(.2,.55,dot(c,vec3(.3,.6,.1))),j=abs(fract((U.x-1.9)/3.66+.5)-.5)*3.66;
  // (the noise lies in the world, along the wall and upwards: with their own measure the bars of a rail had the same blots all in one row)
  vec2 k=N.xz*inversesqrt(dot(N.xz,N.xz)+1e-4),l=vec2(P.x*k.y-P.z*k.x+abs(N.y)*(P.x+.6*P.z),P.y);
  vec4 a=texture2D(fields,l*vec2(.83,.11)+seed*.137),b=texture2D(fields,l*vec2(1.7,.6)+seed*.31);
  c*=.985+.07*(b.r-.5)+.1*(a.r-.5);
  c*=mix(vec3(1.),vec3(.76,.78,.68),chiaro*sat((.125+.375*usura(seed))*(smoothstep(.45,.75,a.g)+1.-smoothstep(.25,2.5,above+a.r))+.5*step(1.,U.x)*(1.-smoothstep(.0,.09,j))*smoothstep(.42,.6,b.g)+.85*(1.-smoothstep(0.,.42,above+.7*(a.b-.5)))));
  c*=1.-.5*step(1.,U.x)*min(1.,.004/(f.x+1e-4))*(1.-smoothstep(.0015,.003+f.x,j));
  ao*=mix(.6,1.,smoothstep(0.,1.1,below))*mix(.7,1.,smoothstep(0.,.7,above));
  return c;
}
// A walk of concrete, the same as on the lots (platz.js): slabs of five feet with tooled joints, every sixth a wide one, drawn with a broom across its run, brown prints of leaves, a hair crack in every fourth.
vec3 scopata(vec3 c,float seed,vec2 f,inout float ao){
  float x=U.x/1.524,s=floor(x),id=hash21(vec2(s,seed+3.)),d=min(x-s,1.-x+s)*1.524,w=mod(floor(x+.5),6.)<.5?.009:.004;
  vec4 a=texture2D(fields,U*2.9+id*3.),m=texture2D(fields,P.xz*.37+.2);
  c*=(.86+.28*id)*(1.+.2*(texture2D(fields,vec2(U.x*19.,U.y*.9)).r-.5)*(1.-smoothstep(.0015,.005,f.x))+.32*(a.r-.5)+.26*(m.g-.5))*(1.-.14*(1.-smoothstep(.01,.05,d)));
  c*=mix(vec3(1.),vec3(.72,.62,.5),.6*smoothstep(.54,.72,m.r+.3*(a.b-.5)));
  float e=(x-s-.25-.5*fract(id*13.7))*1.524+.4*(texture2D(fields,vec2(U.y*.31+id,id)).g-.5)+.04*(a.g-.5),j=min(1.,2.*w/(f.x+1e-4))*(1.-smoothstep(w*.6,w+f.x,d))*(1.-smoothstep(.12,.5,f.x));
  ao*=1.-.3*j;
  return mix(c*(1.-.6*step(.75,id)*min(1.,.0035/(f.x+1e-4))*(1.-smoothstep(.001,.003+f.x,abs(e)))),mix(vec3(.05,.045,.036),vec3(.04,.05,.02),m.b)*.88,j);
}
void main(){
  cambia();
  vec3 n=normalize(N);
  if(!gl_FrontFacing)n=-n;
  vec3 view=cameraPosition-P;float range=length(view);vec3 v=view/max(.001,range);
#ifdef VETRINA
  const float code=33.; // the shop panes' own program: all that is not glass drops out of it
#else
  float code=floor(I.x+.5);
#endif
  vec3 tint=Ct.rgb;
  // White paint that has stood outdoors gives back about .7 of the light, not
  // .85: held down here, boards and frames keep their drawing in full sun.
  if(code<31.5?Ct.a>.5:code<34.5)tint*=(code==11.?.88:1.)/(1.+.82*max(0.,dot(tint,vec3(.2126,.7152,.0722))-.45));
  float passo=I.x>32.5&&I.x<35.5?.02:.1,above=I.y*passo,below=I.z*passo,seed=I.w,orlo=99.; // (panes, doors and shutters say their size in steps of 2 cm)
  if(abs(seed-250.)<.5&&code<42.){orlo=I.z;below=25.5;seed=code<5.?3.:0.;} // (centimetres below the top of a thing with a cushion of snow)
  vec3 alb=tint,glow=vec3(0.);vec2 lastra=vec2(0.);float rough=.7,ao=1.,metal=0.,glass=0.,storto=.5,anta=0.,emit=0.;
  // under a porch roof (real-buildings.js, ombreggia): less sky, no snow, hardly wet
  float riparo=max(0.,(Ct.a>.5?1.-Ct.a:Ct.a)*2.318-.0137);float wet=max(rain,.6*mistLift)*(1.-min(1.,3.*riparo));
  // What lies flat stays as wet after the rain as the road it belongs to.
  if(n.y>.93&&(code<31.5||code>38.5&&code<40.5||code==57.))wet=max(wet,.95*smoothstep(.3,.9,damp)*(1.-snowCover)*smoothstep(.93,.985,n.y));
  // lamps are on at sunset, under rain clouds (as lumi.js) and, some, at dawn
  float sera=max(smoothstep(.3,.8,dusk),max(.5*dawn,.62*sat((rainCloud-.35)/.4)));
  vec3 nr=n;
  // cotangent frame from the world-metre uv
  vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 du1=dFdx(U),du2=dFdy(U);
  float posto=length(N)*1.16667-1.33333,passaposto=fwidth(posto)+1e-6,giu=below;if(posto>-.1){giu=floor(below*.625);below=2.*below-3.2*giu-.2;giu=.5*giu+below;} // (below: under the sill; giu: under the eave)
  // (0 to 1 across the wall under a window, from a hand outside the one horn of the sill to a hand outside the other)
  vec3 d2p=cross(dp2,n),d1p=cross(n,dp1);
  vec3 tg=d2p*du1.x+d1p*du2.x,bt=d2p*du1.y+d1p*du2.y;
  float im=inversesqrt(max(1e-12,max(dot(tg,tg),dot(bt,bt))));tg*=im;bt*=im;
  float far=smoothstep(60.,260.,range);
  bool cheap=passId>.5&&abs(passId-1.25)>.1; // (the car's own mirrors, pass 1.25, show walls as they are)
  vec4 grain=texture2D(fields,P.xz*.013+P.y*.007);
  float strame=0.; // the share of cells with a fallen leaf
  if(code<31.5){
    int li=int(code);
    vec4 tl=bTile[li],pa=bPaint[li];
    vec2 q=U/tl.x;
    {
      // relief and gloss fade out between 70 and 120 m; past that their two
      // fetches are not made at all
      float rel=1.-smoothstep(70.,120.,range);vec4 arm=vec4(1.,.75,.5,1.);vec3 base,tn=vec3(0.,0.,1.);
      if(cheap){
        // The road's mirror and the car's probe read the scan out of its small
        // pictures and do without the relief. All that follows, dirt, water
        // marks, the shade at the foot, is the same for both: an image lighter
        // than its wall shows at once in a wet road.
        base=textureLod(bMap,vec3(q,code),4.+2.*far).rgb;arm=mix(arm,textureLod(bArm,vec3(q,code),6.),rel);
      }else{
        vec2 gx=dFdx(q),gy=dFdy(q);base=textureGrad(bMap,vec3(q,code),gx,gy).rgb;
        if(rel>0.){arm=mix(arm,textureGrad(bArm,vec3(q,code),gx,gy),rel);tn=mix(tn,textureGrad(bNor,vec3(q,code),gx,gy).rgb*2.-1.,rel);}
      }
      if(bReady<.5){base=vec3(pa.w);arm=vec4(1.,.7,.5,1.);tn=vec3(0.,0.,1.);}
      float lum=dot(base,pa.rgb)/max(.01,pa.w);
      // paint: the board's own light and dark, in this house's colour;
      // otherwise the scan, normalised and tinted
      alb=Ct.a>.5?tint*mix(1.,lum,mix(.85,.5,far)*(li==17||li==15||li==14?1.:li<5?.55:.82*(li<8?1.-.7*smoothstep(18.,70.,range):1.)))*mix(vec3(1.),base/max(vec3(.001),vec3(dot(base,vec3(.333)))),.08):base*tl.y*tint;
      if(li==10&&Ct.a<.5)alb=cotto(base,tint,U,above,seed);
      rough=arm.g;ao=mix(1.,arm.r,.8);metal=tl.w;
      if(li==17){float giunto=smoothstep(.72,.3,lum)*(1.-.5*far);alb=mix(alb,vec3(.21,.2,.18)*(.8+.4*grain.g),.8*giunto);ao=mix(ao,1.,.7*giunto);}
      tn.xy*=1.-.6*far;
      nr=normalize(tg*tn.x+bt*tn.y+n*max(.15,tn.z));
      // walls not quite flat: a slow waviness in the boards and the masonry
      if(abs(n.y)<.5)nr=normalize(nr+(tg*(grain.r-.5)+bt*(grain.b-.5)*.6)*.07*(1.-far));
      if(li==0&&abs(n.y)<.5){
        // lap siding: each 10.5 cm board a wedge, its thick butt casting a
        // dark line on the board below (the scan's own grooves only as grain)
        // fade the lines out by their own screen size, not only by range (moire)
        float fw=fwidth(U.y/.105),s=fract(U.y/.105),lip=1.-smoothstep(.0,.075+fw,s),fade=(1.-smoothstep(45.,130.,range))*(1.-smoothstep(.16,.42,fw));
        alb=tint*mix(1.,lum,mix(.26,.06,smoothstep(14.,55.,range)))*(.97+.04*grain.g); // past that the scan shows its repeat as a plaid
        nr=normalize(mix(n,normalize(n*.97-vec3(0.,.24,0.)),fade));
        nr=normalize(mix(nr,normalize(vec3(0.,-1.,0.)+n*.35),lip*.85*fade));
        ao*=mix(.93,mix(1.,.55,lip)*(.92+.08*s),fade);
      }
      if(li==13&&n.y>.9){
        // a walk is poured in slabs of a metre and a half: tooled joints with
        // moss in them, each slab its own shade, stained and littered
        vec4 w=texture2D(fields,P.xz*.21+.1);alb=scopata(Ct.a>.5?tint:tint*vec3(.254,.22,.171),seed,fwidth(U),ao);nr=normalize(n+(nr-n)*.35);
        strame=.03+.3*smoothstep(.55,.8,w.b);
      }
      if((li==5||li==6||li==7)&&n.y>.2){
        // roofing courses: each course's thick butt edge shades the one
        // below, staggered tab slots, every tab its own shade (U.y runs up
        // the slope from the eave)
        float ex=li==5?.19:.143,cy=U.y/ex,ci=floor(cy),cf=fract(cy);
        float tw=li==5?.16+.14*h12(vec2(ci,seed)):li==6?.3:.33,tx=U.x/tw+(li==5?h12(vec2(ci,1.7)):.5*ci),ti=floor(tx),tf=fract(tx);
        float fw=fwidth(cy),fade=(1.-smoothstep(25.,110.,range))*(1.-smoothstep(.18,.45,fw));
        float th=h12(vec2(ti,ci)+seed*.37);
        float lip=smoothstep(.8-fw,1.,cf),slot=(1.-smoothstep(.0,.035+fwidth(tx)*1.5,min(tf,1.-tf)))*(li==7?1.:.7);
        alb*=mix(1.,(li==5?.75+.5*th:.86+.28*th)*(1.-.5*lip)*(1.-.55*slot),fade);
        ao*=mix(1.,1.-.35*lip,fade);
        vec3 up_=normalize(bt-n*dot(bt,n));
        nr=normalize(nr-up_*(.12+.5*lip)*fade);
        // the sun-baked, granule-worn lower courses and a darker eave line
        alb*=1.-.12*(1.-smoothstep(.0,.6,U.y))*fade;
      }
      if(li>5&&li<10&&n.y>.2&&n.y<.985){
        // age on the roof: black algae running down the shingles, rust and
        // chalky fading on sheet metal, and October lying on both
        float age=fract(seed*.0713),run=texture2D(fields,vec2(U.x*.47+seed*.31,U.y*.018+seed*.07)).g,cl=texture2D(fields,U*.06+seed*.19).r;
        if(li<8)alb*=1.-.4*smoothstep(.42,.74,run*.45+.42*texture2D(fields,vec2(U.x*.13+seed*.17,U.y*.031+seed*.41)).r+.2*cl)*(.35+.65*sat(-n.z*.8+.4))*smoothstep(.15,.7,age);
        else{alb=mix(alb,vec3(dot(alb,vec3(.333))),.25*cl*age)*(.88+.24*cl);
          float rust=smoothstep(.6,.84,run+.2*texture2D(fields,U*vec2(2.1,.5)).b)*smoothstep(li==9?.0:.55,li==9?.6:1.,age);alb=mix(alb,vec3(.2,.075,.03)*(.6+.8*cl),rust*.75);rough=mix(rough,.85,rust);}
        vec2 lc=U/.085,lf=fract(lc)-.5;float lh=h12(floor(lc)+seed),lay=smoothstep(.42,.75,cl+.3*(1.-smoothstep(.0,1.2,U.y)));
        float leaf=step(.985-.09*lay,lh)*step(length(lf*vec2(1.,1.5+lh)),.46),fl=fwidth(lc.x);
        alb=mix(alb,mix(vec3(.4,.2,.03),vec3(.3,.07,.025),h12(floor(lc)+3.7))*(.6+.7*lh),mix(leaf,.05*lay,smoothstep(.3,1.2,fl))*(1.-.6*up_leaf(n)));
      }
      // no paint keeps a pure colour past its second summer: the sun takes it
      // out of the south and west sides, least in the shelter of the eave
      float south=sat(dot(n.xz,vec2(-.42,.9))*.75+.25),age=fract(seed*.1373);
      if(Ct.a>.5&&abs(n.y)<.5){
        float k=south*(.12+.42*age)*(Ct.a<.999?1.:smoothstep(.1,1.6,below));
        alb=stinto(alb,.05+k)*(1.+.2*k);rough=mix(rough,.9,k);
        // and a green-grey film of mildew creeps up the north side
        alb*=mix(vec3(1.),vec3(.8,.86,.72),sat(-n.z)*(.3+.7*age)*smoothstep(.42,.7,texture2D(fields,vec2(U.x*.23+seed*.3,U.y*.09+seed)).r)*(1.-smoothstep(.6,4.,above))*.75);
      }
      // on old houses the paint lets go: first at the butt edge of a board,
      // in ragged patches, most where the wall weathers most
      if(Ct.a>.5&&li<5&&abs(n.y)<.5&&!cheap&&age>.7&&range<150.){
        float zone=smoothstep(.45,.75,texture2D(fields,U*vec2(.35,.5)+seed*.013).g+.25*(1.-smoothstep(.0,1.5,above))+.15*south)*smoothstep(.66,.95,age);
        float ro=li==0?U.y/.105:0.,s=fract(ro),rb=floor(ro),j=h12(vec2(rb,seed));vec2 gk=vec2(.9,li==0?.57:.9);
        float q=textureGrad(fields,vec2(U.x*.9+j,li==0?rb*.37+s*.06:U.y*.9)+seed*.07,du1*gk,du2*gk).r*.62+textureGrad(fields,vec2(U.x*6.1+j*3.,U.y*7.3)+seed*.07,du1*7.,du2*7.).g*.38;
        float peel=smoothstep(.0,.04,q+(li==0?.12-.12*smoothstep(.05,.75,s):.05)-mix(.94,.68,zone))*(1.-smoothstep(90.,150.,range));
        alb=mix(alb,vec3(.4,.38,.34)*(.7+.5*lum),peel*.7);
        rough=mix(rough,.92,peel);
      }
      // moss and algae: north faces, low in the relief, roofs and the
      // ground course; drip lines under the eave on the walls
      float north=sat(-n.z*.7+.3),up=sat(n.y);
      float hollow=1.-arm.b;
      float moss=0.;
      if(up>.25)moss=smoothstep(.66,1.08,grain.g+.35*north+.25*hollow-.2*metal)*north*(1.-metal*.9)*.6;
      else moss=(1.-smoothstep(.0,.55,above))*.35*north*smoothstep(.3,.7,grain.r+hollow*.3);
      // cushions of moss on the old shingles that never see the sun, thickest
      // along the eave
      if(up>.25&&li>4&&li<8){
        float mp=texture2D(fields,U*.17+seed*.29).g*.62+texture2D(fields,U*1.3+seed*.11).r*.38;
        float mc=smoothstep(.5,.6,mp+.2*(1.-smoothstep(0.,2.4,U.y))+.08*hollow)*smoothstep(.4,.72,north)*smoothstep(.3,.62,fract(seed*.0713));
        moss=max(moss,mc*.82);if(!cheap)nr=normalize(nr+(vec3(grain.r,grain.g,grain.b)-.5)*.5*mc);
      }
      alb=mix(alb,vec3(.075,.09,.035)*(.7+.6*grain.b),moss);
      rough=mix(rough,.95,moss);
      // below a window sill (the face's 'below' measures from the sill)
      bool uw=Ct.a>.5?Ct.a<.999:Ct.a>.001;
      if(up<.5&&uw){
        // brown water marks, long and short, strongest right under the sill
        vec2 ks=vec2(U.x*1.7+seed*.37,U.y*.03+seed);float streak=texture2D(fields,ks).g,filo=texture2D(fields,ks*vec2(3.3,1.)+.37).r;
        float drip=(1.-smoothstep(-.1,.15+1.3*streak*filo+.35*streak,below))*smoothstep(.4,.85,streak*.62+filo*.38);
        // (and the runs from the two horns of the sill; beside them nothing drips)
        float corno=1.;if(posto>-.1){float w=abs(du1.x)+abs(du2.x),m=w/passaposto,e=min(posto,1.-posto)*m,h=.5+.5*sin((U.x-posto*m)*5.25+step(.5,posto)*4.+seed),l=.5+1.75*h;corno=smoothstep(.0625,.4375,e);
          alb*=1.-.625*usura(seed)*(1.-smoothstep(0.,.0156*(1.+2.*h+below)+w,abs(e-.14+.0625*streak)))*(1.-smoothstep(.25*l,l,below))*(.5+.5*filo)*vec3(.9375,1.,1.0625);}
        alb*=mix(vec3(1.),vec3(.7,.665,.59),drip*corno*.8)*mix(1.-.2*corno,1.,smoothstep(.0,.07,below));
        ao*=mix(1.-.25*corno,1.,smoothstep(.0,.25,below))*mix(.68,1.,smoothstep(.0,.9,above));
        float splash=(1.-smoothstep(.0,.45+.25*grain.g,above));
        alb=mix(alb,alb*vec3(.55,.5,.42),splash*.7);
      }else if(up<.5){
        float streak=texture2D(fields,vec2(U.x*.9+seed*.37,U.y*.025+U.x*.125+seed)).g;
        float drip=(1.-smoothstep(.0,.4+1.*streak,below))*smoothstep(.5,.85,streak)*.16;
        ao*=mix(.55,1.,smoothstep(.0,1.3,below))*mix(.68,1.,smoothstep(.0,.9,above));
        // weathering: a little grime low on the wall, sun-bleached up high
        float splash=(1.-smoothstep(.0,.45+.25*grain.g,above));
        alb*=1.-.45*drip;
        alb=mix(alb,alb*vec3(.55,.5,.42),splash*.7);
      }
      if(up<.5){
        // pale paint shows every rain: grey at the foot, faint runs down from the eave
        float chiaro=smoothstep(.28,.55,dot(tint,vec3(.3,.6,.1))),runs=texture2D(fields,vec2(U.x*.7+seed*.21,U.y*.02+U.x*.125+seed*.4)).g;
        alb*=(1.-chiaro*(.24*(1.-smoothstep(.1,1.9,above+2.2*(runs-.5)))+.15*smoothstep(.48,.8,runs)*(1.-smoothstep(.2,4.5,giu)))*vec3(.9,1.,1.15))*mix(.86,1.,smoothstep(.0,2.5,above))*mix(1.04,1.,smoothstep(.0,3.,giu))*(.95+.1*texture2D(fields,vec2(U.x*.05+seed,above*.08)).r);
      }
    }
  }else if(code<32.5){ // painted trim: a little brush grain
    alb=dipinto(stinto(tint,.04),above,below,seed,fwidth(U),ao)*(.95+.1*grain.g);rough=.55;if(abs(seed-248.)<.5)ao*=.55+.45*smoothstep(0.,.8,dot(n,v));
    // trim fades and chalks on its sunny side too
    alb=mix(alb,mix(alb,vec3(dot(alb,vec3(.333))),.4)*1.08,sat(n.z*.8+.2)*(.3+.4*grain.r));
  }else if(code<33.5){ // window: sash, muntins, glass (U local metres, I.y/I.z size dm)
    vec2 sz=vec2(I.y,I.z)*.02;float style=mod(seed,8.);
    vec2 q=U;
    float fr=.055,meet=sz.y*.5;
    float sash=1.-box2(q,vec2(fr),sz-fr);
    if(style<3.5){
      sash=max(sash,1.-step(.03,abs(q.y-meet)));storto=1.;lastra.y=9.*step(meet,q.y);
      if(style>.5){
        float cols=style>1.5?3.:2.,rows=style>1.5?2.:1.;
        float half_=step(meet,q.y);vec2 cell=vec2((q.x-fr)/(sz.x-2.*fr)*cols,fract(((q.y-fr-half_*(meet-fr))/(meet-fr*1.5)))*rows);
        lastra+=floor(cell);vec2 f=fract(cell);float mu=1.-step(.018*cols,min(f.x,1.-f.x))*step(.025*rows,min(f.y,1.-f.y));
        sash=max(sash,mu*.999);
      }
    }else if(style<4.5){sash=max(sash,1.-step(.03,abs(q.x-sz.x*.5)));lastra.x=step(sz.x*.5,q.x);storto=.7;}
    if(seed>12.5&&seed<13.5){
      // a steel factory sash: small panes in thin bars, here and there one
      // painted over or patched with board; in some a middle light of panes
      // stands open and mirrors the ground
      vec2 nc=max(vec2(1.),floor(sz/vec2(.44,.5)+.5)),cell=q/sz*nc,e=.5-abs(fract(cell)-.5),fw=fwidth(cell),b=max(.021*nc/sz,fw*.55);
      sash=max(1.-box2(q,vec2(.045),sz-.045),max(step(e.x,b.x)*step(fw.x,.45),step(e.y,b.y)*step(fw.y,.45)));
      vec2 qui=vano(n),mid=floor(cell)-floor(nc*.5-.01);lastra=floor(cell)+vec2(3.,5.);storto=.8;
      if(min(nc.x,nc.y)>3.5&&abs(mid.x)<nc.x*.5-1.1&&mid.y>-.5&&mid.y<1.5&&h12(qui+4.1)>.6)anta=-.13;
      float pane=h12(floor(cell)*1.37+qui*.61+floor(I.yz+.5)*.37);if(sash<.5&&pane>.955){alb=mix(vec3(.15,.16,.145),vec3(.24,.19,.14),step(.988,pane))*(.8+.4*grain.g);rough=.85;sash=.25;}
    }
    if(seed>13.5&&seed<14.5){ // leaded church glass: quarries between cames, a border along the frame
      vec2 d=vec2(q.x-sz.x*.5+q.y*.62,q.x-sz.x*.5-q.y*.62)/.2,e=.5-abs(fract(d)-.5);float fw=max(fwidth(d.x),fwidth(d.y)),lato=min(q.x,sz.x-q.x);
      float came=lato<.15?step(lato,.0)+step(.14,lato)+step(abs(fract(q.y/.22)-.5),.03):step(min(e.x,e.y),max(.03,fw*.45));
      sash=max(sash,came*step(fw,.4));storto=.5;lastra=floor(d);
    }
    if(sash>.5){alb=tint;rough=.5;}
    else if(sash<.2){glass=1.;}
  }else if(code<34.5){ // doors (U local metres): panels, glazing, garage sections, barn bracing
    vec2 q=U;vec2 sz=vec2(I.y,I.z)*.02;float style=mod(seed,8.);
    alb=stinto(tint,.04+.2*sat(n.z))*(.9+.12*grain.g);rough=.5;
    if(style<.5){ // six-panel
      vec2 c=vec2(q.x/sz.x*2.,q.y/sz.y*3.);vec2 f=fract(c);float p=box2(f,vec2(.18,.15),vec2(.82,.85));
      float edge=box2(f,vec2(.15,.12),vec2(.85,.88))-p;alb*=1.-.25*edge;
    }else if(style<1.5){ // half-light
      if(box2(q,vec2(.15,sz.y*.55),vec2(sz.x-.15,sz.y-.15))>.5)glass=1.;
      else{vec2 f=fract(vec2(q.x/sz.x*2.,q.y/(sz.y*.5)));alb*=1.-.22*(box2(f,vec2(.12),vec2(.88))-box2(f,vec2(.16),vec2(.84)));}
    }else if(style<2.5){ // sectional overhead door
      // four pressed sections, their raised panels bevelled; half the doors
      // have a glazed top section
      float s=fract(q.y/.53),fy=fwidth(q.y/.53),nc=max(4.,floor(sz.x/.6)),wide=1.-smoothstep(.05,.4,fy);
      vec2 f=fract(vec2(q.x/sz.x*nc,q.y/.53));
      float bev=box2(f,vec2(.09,.16),vec2(.91,.84))-box2(f,vec2(.18,.3),vec2(.82,.7));
      alb*=mix(.86,(.4+.6*smoothstep(0.,.035+fy,s)*smoothstep(1.,.965-fy,s))*(1.+bev*(f.y>.7?.14:f.y<.3?-.46:f.x<.5?-.3:-.05)),wide);
      vec2 hq=abs(vec2(q.x-sz.x*.5,q.y-.2)),hk=abs(vec2(q.x-sz.x*.5,q.y-1.));
      float ferro=max(step(hq.x,.09)*step(hq.y,.018),max(step(hk.x,.055)*step(hk.y,.013),step(length(hk),.03))),fango=1.-smoothstep(0.,.42,q.y+.3*(grain.r-.5));
      alb=mix(alb*mix(vec3(1.),vec3(.74,.68,.59),fango*.75),vec3(.035),max(step(q.y,.04),ferro));
      if(q.y>sz.y-.53&&fract(sz.x*3.7+tint.g*5.+n.x*3.)>.5)glass=box2(f,vec2(.12,.2),vec2(.88,.8));
    }else if(style<3.5){ // barn door: boards, frame, cross brace
      float b=fract(q.x/.15);alb*=.85+.15*smoothstep(0.,.08,b);
      vec2 r=q/sz;float fr=1.-box2(q,vec2(.18),sz-.18);
      float x1=abs(r.y-r.x),x2=abs(r.y-(1.-r.x));
      float br=max(fr,max(step(x1,.08*min(1.,sz.x/sz.y)),step(x2,.08*min(1.,sz.x/sz.y))));
      alb=mix(alb,tint*1.08,br);
    }else{ // fire-house bay door: sections with a glazed band
      float s=fract(q.y/.6);alb*=.85+.15*smoothstep(0.,.05,s);
      if(q.y>sz.y*.55&&q.y<sz.y*.55+.5)glass=step(.15,fract(q.x/1.2))*step(fract(q.x/1.2),.85);
    }
  }else if(code<35.5){ // louvred shutter
    vec2 q=U;vec2 sz=vec2(I.y,I.z)*.02;
    float fr=1.-box2(q,vec2(.05),sz-.05);
    float l=fract(q.y/.045);
    alb=stinto(tint,.06+.34*sat(n.z*.8+.2)*(.4+.8*grain.r))*mix(.62+.38*smoothstep(0.,.7,l),1.,fr);rough=.55;
  }else if(code<36.5){ // porch skirt lattice; seed 1: the fins of a machine's grille
    if(seed>.5){float l=fract(U.y/.026);alb=tint*mix(.22+.8*smoothstep(.15,.8,l),.62,smoothstep(.18,.6,fwidth(U.y)/.026));rough=.5;}
    else{
      vec2 q=vec2(U.x+U.y,U.x-U.y)/.11,fw=fwidth(q),e=1.-smoothstep(.18-fw*.5,.18+fw*.5+.01,abs(fract(q)-.5));
      alb=mix(vec3(.012),tint,mix(max(e.x,e.y),.59,smoothstep(.5,1.1,max(fw.x,fw.y))));
    }
  }else if(code<37.5){ // painted sign board: atlas row (U in 0..1 of the board, I.y row)
    vec2 q=vec2(U.x,(I.y+U.y)/32.);
    vec4 s=texture2D(bSigns,q);
    alb=mix(tint,s.rgb,s.a);rough=.6;
    if(seed>199.5){
      // painted on the bricks a lifetime ago: the courses show through and the
      // weather has taken half of it; dark ground, white lead, or letters alone
      vec2 m=vec2(dot(P.xz,vec2(-n.z,n.x)),P.y),h=m/bTile[10].x,gx=dFdx(h),gy=dFdy(h);vec4 pa=bPaint[10];
      vec3 br=textureGrad(bMap,vec3(h,10.),gx,gy).rgb,tn=textureGrad(bNor,vec3(h,10.),gx,gy).rgb*2.-1.;float oc=textureGrad(bArm,vec3(h,10.),gx,gy).r;
      if(bReady<.5){br=vec3(pa.w);tn=vec3(0.,0.,1.);oc=1.;}
      float lm=dot(br,pa.rgb)/max(.01,pa.w),w=texture2D(fields,m*vec2(.09,.21)+seed*.07).g*.62+texture2D(fields,m*vec2(1.1,1.9)+.3).r*.38;
      vec3 muro=cotto(br,tint,m,9.,0.),fondo=seed<209.5?vec3(.03,.038,.04):seed<219.5?vec3(.5,.47,.4):muro;
      alb=mix(muro,mix(fondo,s.rgb,s.a)*(.5+.5*lm),mix(.14,.78,1.-smoothstep(.4,.66,w))*smoothstep(.35,.8,lm));rough=.92;ao=mix(1.,oc,.8);
      nr=normalize(vec3(-n.z,0.,n.x)*tn.x+vec3(0.,tn.y,0.)+n*max(.15,tn.z));
    }
  }else if(code<38.5){ // log ends in a woodpile, bark on top
    vec2 q=U/.16;vec2 c=floor(q+vec2(.5*mod(floor(q.y),2.),0.)),f=fract(q+vec2(.5*mod(floor(q.y),2.),0.))-.5;
    float r=length(f)/(.42+.08*h12(c)),ring=fract(r*4.+h12(c+3.));
    alb=r<1.?mix(vec3(.42,.3,.17),vec3(.6,.45,.28),smoothstep(.2,.8,ring))*(.7+.5*h12(c)):vec3(.03,.025,.02);
    if(n.y>.5)alb=vec3(.12,.09,.06)*(.7+.6*grain.r);
  }else if(code<39.5){ // gravel: crushed stone of 2 to 4 cm lying in its fines, paler where it is packed
    vec4 g=texture2D(fields,P.xz*.31),g2=texture2D(fields,P.xz*1.73+.3),g3=texture2D(fields,P.xz*.043);
    alb=vec3(.272,.268,.252)*(.66+.62*g.g)*(.78+.44*g2.r)*mix(.7,1.2,smoothstep(.25,.75,g3.b));rough=.93;
    float k=1.-smoothstep(.9,3.4,(fwidth(P.x)+fwidth(P.z))*19.);
    if(k>0.&&!cheap){
      // stones of every size lie loose in the fines, fewer where wheels have packed them
      vec2 q=mod(P.xz,64.)*19.,c=floor(q),f=q-c,o=vec2(0.);float b=9.,id=0.,few=.12+.5*smoothstep(.35,.7,g3.g);
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 e=vec2(i,j),m=c+e;float a=h12(m+7.3),t=a*6.3,r=.13+.42*fract(a*31.7);vec2 s=e+.5+.9*(vec2(h12(m),h12(m+31.7))-.5)-f;
        s=vec2(cos(t)*s.x-sin(t)*s.y,sin(t)*s.x+cos(t)*s.y);float d=mix(length(s*vec2(1.,1.35)),max(abs(s.x),abs(s.y)*1.3)+.28*abs(s.x+s.y),.45)-r+step(fract(a*57.),few);if(d<b){b=d;o=e+.5-f;id=a;}}
      float st=smoothstep(.05,-.05,b),fi=h12(floor(q*3.7));
      vec3 sasso=(.62+1.*fract(id*91.))*mix(vec3(1.05,1.,.93),vec3(.93,1.,1.07),fract(id*7.));
      alb*=mix(vec3(1.),mix(vec3(.74+.42*fi)*mix(.62,1.,smoothstep(-.05,.2,b)),sasso,st),k);
      nr=normalize(n+vec3(-o.x+.9*(fract(id*13.)-.5),0.,-o.y+.9*(fract(id*29.)-.5))*st*k+vec3(fi-.5,0.,fract(fi*17.)-.5)*.35*k*(1.-st));
    }
  }else if(code<40.5){ // driveway / lot asphalt: worn grey, oil and patch
    vec4 g=texture2D(fields,P.xz*.6),g2=texture2D(fields,P.xz*3.7),g3=texture2D(fields,P.xz*.07);
    alb=vec3(.15,.148,.145)*(.78+.3*g.r)*(.85+.3*g2.g)*mix(.75,1.1,g3.b);rough=.82+.1*g2.r;
    alb=mix(alb,vec3(.24,.21,.17),smoothstep(.62,.8,g3.g)*.5); // dust and grit
    if(!cheap){ // bare stones where the bitumen has worn off; sealed cracks wander about
      float k=1.-smoothstep(.8,2.4,(fwidth(P.x)+fwidth(P.z))*80.),h=h12(floor(mod(P.xz,64.)*80.));
      alb*=mix(1.,.7+.6*h,k);alb=mix(alb,vec3(.33,.32,.3),step(.9,h)*k*.6);nr=normalize(n+vec3(h-.5,0.,fract(h*17.)-.5)*.5*k);
      // along and across the paver's lanes, wandering a little, in some stretches only
      vec2 w=U+(texture2D(fields,U*.19+.3).rg-.5)*.7+(g.gb-.5)*.16,e=abs(fract(w/vec2(8.7,3.9))-.5)*vec2(8.7,3.9),px=fwidth(w)+.004;
      vec2 on=(1.-smoothstep(vec2(.012),.018+px,e))*min(vec2(1.),.05/px)*smoothstep(vec2(.42),vec2(.58),texture2D(fields,U*.031+vec2(.6,.1)).gb);
      float cr=max(on.x,on.y)*(1.-far);alb=mix(alb,vec3(.028),cr*.8);rough=mix(rough,.5,cr);
    }
    if(!cheap){
      // old blacktop crazes like crocodile skin, first along the edges
      vec4 w=texture2D(fields,P.xz*.11+.2);float e=Ct.a>.5?U.x:9.,m=smoothstep(.56,.7,w.b+.22*(1.-smoothstep(.1,.9,e))),k=1.-smoothstep(.25,.9,(fwidth(P.x)+fwidth(P.z))*7.);
      if(m*k>0.){
        vec2 q=mod(P.xz,64.)*7.,c=floor(q),f=q-c;float b=9.,b2=9.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),s=g+.5+.85*(vec2(h12(c+g+5.),h12(c+g+41.7))-.5)-f;float d=dot(s,s);if(d<b){b2=b;b=d;}else b2=min(b2,d);}
        float cr=(1.-smoothstep(.02,.1,sqrt(b2)-sqrt(b)))*m*k;alb*=1.-.62*cr;ao*=1.-.3*cr;
      }
    }
  }else if(code<41.5){ // dark painted metal, black iron
    alb=tint;rough=.45;metal=.3;
  }else if(code<42.5){ // canvas awning: stripes
    float s=step(.5,fract(U.x/.5));alb=mix(tint,vec3(.75,.73,.68),s*step(.5,seed));rough=.8;
  }else if(code<43.5){ // lamp: a warm emitter at dusk
    alb=vec3(.6,.55,.45);emit=1.;
  }else if(code<44.5){ // flat roof membrane, gravel ballast
    alb=tint*(.75+.4*grain.r);rough=.9;
  }else if(code<45.5){ // a US flag (U in metres over a 1.52 x 0.8 m fly), a slow ripple
    vec2 q=U/vec2(1.52,.8);
    float st=step(.5,fract(q.y*6.5)),can=step(q.x,.4)*step(.4615,q.y);
    vec2 sk=vec2(q.x*30.,(q.y-.4615)*18.57),sc=floor(vec2(sk.x+sk.y,sk.x-sk.y)*.5+.5),sp=vec2(sc.x+sc.y,sc.x-sc.y),sg=(sk-sp)*vec2(1.176,1.);
    float sw=abs(mod(atan(sg.x,sg.y)+.6283,1.2566)-.6283),star=can*step(length(sg)*(.309*cos(sw)+.951*sin(sw)),.177)*step(abs(sp.x-6.),5.5)*step(abs(sp.y-5.),4.5);
    alb=mix(mix(vec3(.5,.04,.05),vec3(.72,.71,.68),st),mix(vec3(.04,.06,.2),vec3(.72,.71,.68),star),can);
    float wv=sin(U.x*7.-clock*2.3+seed)*.5+.5;alb*=.75+.35*wv;rough=.8;
  }else if(code<46.5){ // pumpkins (ottobre.js): U.x counts ten ribs, U.y runs from the ground 0 to the crown 1
    float f=fract(U.x)-.5,fine=1.-smoothstep(.25,.8,fwidth(U.x)),crease=sq(smoothstep(.3,.5,abs(f)))*fine;
    vec4 g=texture2D(fields,vec2(U.x*.11,U.y*.3)+seed*.137),g2=texture2D(fields,vec2(U.x*.9,U.y*1.1)+seed*.31);
    alb=tint*(.7+.5*g.r)*(1.-.34*crease)*mix(1.,.8+.4*g2.g,fine);
    alb=mix(alb,alb*vec3(.5,.8,.6)+vec3(.012,.02,.002),smoothstep(.84,1.,U.y)*.85);
    alb=mix(alb,(tint+.12)*vec3(.8,.85,1.),smoothstep(.62,.85,g.b)*smoothstep(.5,.15,U.y)*.45); // the pale side it lay on
    ao*=mix(.42,1.,smoothstep(0.,.3,U.y))*(1.-.2*crease);rough=.54+.2*g2.r;
    nr=normalize(n+tg*f*1.35*fine*smoothstep(1.02,.8,U.y)+(g2.rgb-.5)*.1);
    if(seed>199.5){ // a carved face: dark by day, the candle shows from dusk
      vec2 q=vec2((U.x-5.)*.628,(U.y-.5)*1.45),a=vec2(abs(q.x)-.37,q.y-.24);
      float k=seed-200.,c=q.y+.3-.36*q.x*q.x,hh=.13*(1.-q.x*q.x/.52);
      float eye=k<.5?min(a.y+.12,.17-1.4*abs(a.x)-a.y):k<1.5?min(min(a.y+.11,.03+.55*a.x-a.y),.19-abs(a.x)):.13-length(a*vec2(1.,.8));
      float mouth=min(c+hh,hh-c);if(k<1.5)mouth=min(mouth,c>0.?max(abs(fract(q.x*1.55+.25)-.5)-.17,.05-c):max(abs(fract(q.x*1.55+.75)-.5)-.15,c+.05));
      float d=max(max(eye,min(q.y+.1,.02-1.2*abs(q.x)-q.y)),mouth),w=max(.006,fwidth(q.y)),cut=smoothstep(-w,w,d);
      alb=mix(alb,vec3(.5,.26,.06),smoothstep(-.05,-.015,d)*.75);alb=mix(alb,vec3(.045,.016,.004),cut);
      float lit=smoothstep(.2,.7,dusk)*(.86+.14*sin(clock*9.+seed*3.+P.x)*sin(clock*5.3+P.z));
      glow=vec3(1.,.4,.06)*(cut*3.2+.07)*lit;
    }
  }else if(code<47.5){ // shrub and hedge foliage
    vec4 g=texture2D(fields,U*.9+seed*.13),g2=texture2D(fields,U*3.1);
    float leaf=smoothstep(.25,.75,g2.r);
    // leaves of 4 cm, each its own shade and tilt (no discard here: it would
    // cost every wall its early depth test)
    vec2 lq=U*24.+g2.rg*2.6,lc=floor(lq),lf=fract(lq)-.5;float lh=h12(lc+seed),fine=1.-smoothstep(.45,1.5,fwidth(lq.x)+fwidth(lq.y));
    float one=smoothstep(.66,.34,length(lf*vec2(1.,1.3)+(lh-.5)*.3));
    alb=tint*(.45+.75*g.g)*mix(.6,1.1,leaf)*mix(1.,(.45+1.05*lh)*mix(.55,1.1,one),fine);
    alb=mix(alb,alb*vec3(1.3,.75,.4),smoothstep(.6,.85,g.b)*.6);
    ao*=mix(.6,1.,leaf)*mix(1.,mix(.6,1.,one),fine);rough=.85;
    nr=normalize(n+vec3(g2.g-.5,g2.b-.5,g2.r-.5)*.6+(vec3(h12(lc+1.3),h12(lc+4.1),h12(lc+7.7))-.5)*1.1*fine);
  }else if(code<48.5){ // neon in a shop window: the atlas row's letters glow
    vec4 s=texture2D(bSigns,vec2(U.x,(I.y+U.y)/32.));
    // seed > 0: a light box, printed plastic by day, lit from behind at dusk
    float D=smoothstep(.15,.7,dusk),cassa=step(.5,seed);
    alb=mix(vec3(.015),s.rgb*.9,cassa);rough=.3;
    glow=s.rgb*s.a*mix(.35+3.5*D,.5*D,cassa);
  }else if(code<49.5){ // icicles
    alb=vec3(.42,.5,.58)*(.8+.4*fract(U.x*7.3+seed));rough=.06;
    if(snowCover<.25){alb=vec3(.1);glow=bounce*.95;} // a falling drop shows the sky
  }else if(code<50.5){ // straw: hay bales, corn shocks, a scarecrow's stuffing
    // single straws, 7 mm thick and a hand long, each its own shade and tilt
    vec4 g=texture2D(fields,vec2(U.x*2.3,U.y*7.)+seed*.1);
    vec2 s=vec2(U.x*8.,U.y*150.+g.g*5.);float r=floor(s.y),h=h12(vec2(r,floor(s.x+r*.37)+seed)),e=abs(fract(s.y)-.5),k=1.-smoothstep(.35,1.1,fwidth(s.y));
    alb=tint*(.62+.55*g.r)*(.88+.25*g.b)*mix(1.,(.5+.95*h)*mix(1.,.45,smoothstep(.3,.5,e)),k);rough=.9;
    nr=normalize(n+(tg*(g.g-.5)+bt*(g.b-.5))*.6+bt*(fract(s.y)-.5)*.9*k+(h-.5)*.4*k);
  }else if(code<51.5){ // insect screen: the dim porch behind it, a sheen at grazing angles
    float weave=(1.-smoothstep(2.,9.,range))*.5;vec2 w=abs(fract(U*400.)-.5);
    vec4 g=texture2D(fields,U*vec2(.31,.17)+floor(P.xz*.5)*.13);
    alb=tint*(.55+.9*smoothstep(.0,2.4,U.y)*g.g)*(1.-weave*step(.36,max(w.x,w.y)));rough=.75;
    glow=vec3(1.,.62,.3)*.05*step(.55,h12(floor(P.xz*.2)))*smoothstep(.3,.8,dusk);
  }else if(code<52.5){ // solar panels: cells and bus bars under glass
    vec2 q=fract(U/.166),e=abs(q-.5);float fw=fwidth(U.x/.166),line=step(.47,max(e.x,e.y))*(1.-smoothstep(.1,.5,fw));
    alb=mix(tint*(.8+.4*h12(floor(U/.166)+seed)),vec3(.12,.125,.13),line*.6);rough=.09;
  }else if(code<53.5){ // log walls: round courses, chinking, checks; seed >= 199: peeled poles
    vec4 g=texture2D(fields,vec2(U.x*.7,U.y*6.)+seed*.11),g2=texture2D(fields,vec2(U.x*.16+seed*.3,floor(U.y/.27)*.37));
    if(seed<199.){
      float c=U.y/.27,s=fract(c),fw=fwidth(c),a=(s-.5)*2.,fade=(1.-smoothstep(60.,150.,range))*(1.-smoothstep(.22,.5,fw));
      vec3 up_=normalize(bt-n*dot(bt,n));
      nr=normalize(n*sqrt(max(.12,1.-a*a*.9))+up_*a*.82*fade);
      float gap=smoothstep(.8,.97,abs(a)),check=smoothstep(.72,.8,g.r)*step(.4,g2.b);
      alb=tint*(.72+.4*g.g)*(.8+.45*g2.r)*(1.-.45*check);
      alb=mix(alb,vec3(.4,.37,.31)*(.8+.3*g.b),gap*.8*fade);
      ao*=mix(1.,1.-.4*gap*step(a,0.),fade);
      float splash=(1.-smoothstep(.0,.5+.3*grain.g,above));alb=mix(alb,alb*vec3(.5,.47,.42),splash*.7);
      ao*=mix(.6,1.,smoothstep(.0,1.2,below));
    }else alb=tint*(.65+.6*texture2D(fields,vec2(U.x*5.,U.y*.6)).g);
    rough=.7;
  }else if(code>58.5){ // enamelled metal, or bare metal (paint flag); I.z: how worn it is here. Chips with a halo of rust, runs below them, chalk on what faces the sky
    float w=I.z*.00392,eta=fract(seed*.1373),ferro=step(.5,Ct.a);vec2 q=U+seed*vec2(.173,.071),k=N.xz*inversesqrt(dot(N.xz,N.xz)+1e-4);
    vec4 a=texture2D(fields,q*(1.2+1.9*eta)),b=texture2D(fields,q*8.3+.3),c=texture2D(fields,q*31.);float corre=texture2D(fields,vec2((P.x*k.y-P.z*k.x)*4.7,P.y*.31)+seed*.19).g;
    float px=.012+.5*min(1.,(fwidth(U.x)+fwidth(U.y))*8.),t=w*1.15+a.g*.55+b.r*.33+c.g*.12-1.07,scaglia=smoothstep(-px,px,t),filo=smoothstep(-.055,-.012,t)*(1.-scaglia)*(1.-ferro)*(1.-smoothstep(.03,.11,px)),alone=smoothstep(-.13,.04,t),giu=smoothstep(.5,.72,corre)*w,terra=(1.-smoothstep(0.,.34,above+.3*(a.b-.5)))*.6,su=sat(n.y);
    alb=mix(stinto(tint,.03+.22*eta*(.4+.6*su))*(.9+.16*a.r+.06*b.g),mix(tint,vec3(dot(tint,vec3(.333)))*1.15,.5*smoothstep(.45,.65,a.b))*(.7+.4*b.g)*(.88+.24*a.r),ferro);
    alb=mix(alb,alb*vec3(.72,.5,.34),.7*max(.45*alone*(1.-scaglia),giu));alb=mix(alb,vec3(.5,.47,.41),.7*filo);alb=mix(alb,mix(vec3(.2,.07,.022),vec3(.075,.03,.016),b.b)*(.7+.6*c.r),.93*scaglia);alb=mix(alb,alb*.45+vec3(.03,.025,.018),terra);
    ao*=mix(.72,1.,smoothstep(0.,.5,above));rough=mix(mix(mix(.2,.36,eta*(.3+.7*su)),.4+.1*b.g,ferro),.9,max(scaglia,.7*terra));metal=ferro*(1.-scaglia)*(1.-.6*terra);
    nr=normalize(n+(a.rgb-.5)*.035+(c.rgb-.5)*.5*scaglia+(b.r-.5)*.25*alone*(1.-scaglia));
  }else if(code>57.5){ // a utility pole, one weathered log: U.x metres round it (its bottom 1.04 m), U.y metres up from 40 cm below the ground; its crossarm (paint 1): U.x along the grain
    vec2 passo=fwidth(U)+1e-5;bool arm=Ct.a>.5;vec2 q=arm?U.yx+vec2(0.,3.):U,f=arm?passo.yx:passo;
    vec4 a=texture2D(fields,vec2(q.x*1.7,q.y*.09)+seed*.37),b=texture2D(fields,vec2(q.x*6.1,q.y*.37)+seed*.23);
    // paler and greyer where the weather comes from, darker and a little green at the foot
    float ovest=arm?.5:smoothstep(-.5,.9,dot(n.xz,vec2(-.887,-.462))+.6*(a.b-.5)),piede=arm?0.:1.-smoothstep(.35,1.5,q.y+.8*(a.b-.5)),crepa=0.;
    float fil=texture2D(fields,vec2(q.x*19.,q.y*.7)+seed*.41).r,fino=texture2D(fields,vec2(q.x*11.,q.y*2.3)+seed*.29).g;
    alb=tint*(.3+.7*a.r+.6*b.g)*(.72+.56*fil)*(.7+.6*fino);alb*=mix(vec3(1.),vec3(1.11,.97,.83),smoothstep(.4,.64,a.a));alb=mix(alb,vec3(dot(alb,vec3(.3,.59,.11)))*vec3(1.24,1.21,1.16),.65*ovest);
    alb=mix(alb*(1.-.45*piede),vec3(.05,.058,.032),piede*.5*smoothstep(.42,.62,b.b));
    // drying cracks, long and fine, each with a length of its own
    for(int i=0;i<2;i++){
      float w=i<1?.0864:.03456,e=float(i),x=q.x/w+.3*(a.g-.5)+.37*e,c=floor(x),y=q.y*(i<1?.23:.55)+7.*h12(vec2(c,seed+e)),h=h12(vec2(c*1.7+floor(y)*3.1,seed+11.*e)),l=fract(y)-.5,L=.12+.36*fract(h*7.3);
      float m=(i<1?.0034:.0015)*sqrt(max(0.,1.-l*l/(L*L)))*step(.3,h),d=(fract(x)-.5-.5*(fract(h*3.7)-.5))*w;
      crepa=max(crepa,clamp((min(d+.5*f.x,m)-max(d-.5*f.x,-m))/f.x,0.,1.)*step(1e-5,m));
    }
    alb*=1.-.8*crepa;
    if(!arm&&f.x<.005&&q.y>1.2&&q.y<2.6){ // the heads of old nails and staples at breast height, each with its rust below it
      vec2 z=q/vec2(.0519,.07),i=floor(z),d=(fract(z)-.5-vec2(.5,.3)*(vec2(h12(i+seed),h12(i+seed+7.))-.5))*vec2(.0519,.07);float h=h12(i+seed+3.);
      float testa=step(.9,h)*smoothstep(.0035+f.x,.0025,length(d)),riga_=step(.9,h)*step(d.y,0.)*smoothstep(-.03,0.,d.y)*smoothstep(.003+f.x,.001,abs(d.x));
      alb=mix(alb,vec3(.11,.045,.02),max(testa*.85,riga_*.35));
    }
    if(!arm&&fract(seed*.137)<.45){ // the ground wire: under a grey moulding as high as a hand reaches, bare copper above it
      float d=abs(mod(q.x-1.04*fract(seed*.371)+.52,1.04)-.52),alto=step(2.7,q.y),w=mix(.021,.0045,alto),m=clamp((w-d)/f.x+.5,0.,1.),bordo=clamp((w+.006-d)/f.x+.5,0.,1.);
      alb*=1.-.6*(bordo-m)*(1.-alto);alb=mix(alb,mix(vec3(.3,.31,.31)*(.8+.4*b.r)*(1.-.35*smoothstep(.3,1.,d/w)),vec3(.09,.105,.085),alto),m);crepa*=1.-m;
    }
    // round in the shade too: past the light that comes along the road its sides look into the wood
    if(!arm)ao*=.5+.5*smoothstep(0.,.8,dot(n,v));ao*=1.-.35*piede*piede;rough=.86;
  }else if(code>56.5){ // brick paving (cordoli.js): 20 x 10 cm in running bond, U.x along the kerb, sand and moss in the joints
    vec4 a=texture2D(fields,U*.37+.2),b=texture2D(fields,U*4.7),d=texture2D(fields,U*1.31+.4);
    // Twenty winters have gone over it: the courses wander a finger's width, single bricks lie aslant or were turned over, the faces are worn pale, grit from the road lies
    // along the kerb (U.y -.65 there, 0 at the walk), and what the joints hold changes from place to place: sand, black earth, moss.
    vec2 z=vec2(.205,.104),px=fwidth(U)+1e-4,q=(U+.022*(a.rb-.5)+.005*(d.gb-.5))/z;float r=floor(q.y);q.x+=.5*mod(r,2.);vec2 c=mod(vec2(floor(q.x),r),97.),e=(.5-abs(fract(q)-.5))*z;
    float h=h12(c+3.7),w=h12(c+51.3),fine=1.-smoothstep(.35,1.2,px.y/z.y),largo=.0018+.0045*w*h+.0015*b.a;
    vec2 J=(1.-smoothstep(vec2(largo),vec2(largo*1.5+.0015)+px,e))*min(vec2(1.),.012/px);
    float riva=1.-smoothstep(-.62,-.35,U.y),logora=smoothstep(.35,.65,a.r*.6+d.a*.4+.1*(w-.5)*fine),sabbia=smoothstep(.4,.7,d.b*.45+a.b*.35+.3*riva),bordo=(1.-smoothstep(0.,.022,min(e.x,e.y)))*fine;
    alb=tint*mix(vec3(.66,.66,.7),vec3(1.32,1.24,1.18),mix(.5,h,fine))*(.72+.56*b.r)*(.85+.3*a.r);
    alb=mix(alb,w>.5?vec3(.075,.045,.036):vec3(.2,.105,.066),.75*(step(.84,w)+step(w,.11))*fine);
    alb=mix(alb,mix(vec3(dot(alb,vec3(.3,.59,.11))),vec3(.152,.123,.098),.5)*(.8+.4*b.g),.33+.37*logora)*(1.-.22*bordo);
    alb=mix(alb,mix(mix(vec3(.26,.235,.195),vec3(.05,.043,.034),smoothstep(.35,.6,a.a)),vec3(.035,.052,.017),smoothstep(.57,.68,a.g))*(.7+.6*b.a),max(mix(.05,J.x,fine),J.y)*.88);
    alb=mix(alb,mix(vec3(.15,.128,.1),vec3(.195,.175,.145),b.g),sabbia*(.3+.3*riva)*(.6+.8*b.b))*(1.-.5*smoothstep(.46,.68,.6*d.g+.32*a.b+.16*riva)); // (soot: what a hundred cars a day leave along the kerb, and trodden patches)
    ao*=1.-.3*max(J.x,J.y)*fine;rough=.86+.1*b.g;nr=normalize(n+vec3(h12(c+9.1)-.5,0.,h12(c+23.9)-.5)*(.1+.18*step(.86,h))*fine+(b.rgb-.5)*.16*fine);
  }else if(code>55.5){ // a chrysanthemum in bloom (real-yard.js, cuscino in suppellettili.js): U unrolls the dome, heads of 2.2 cm, petals in two rows, dark gaps between them
    vec2 q=U*45.,c=floor(q),f=q-c,o=vec2(0.);float b=9.,id=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 e=vec2(i,j),m=c+e+seed;float a=h12(m);vec2 s=e+.5+.75*(vec2(a,h12(m+31.7))-.5)-f;float d=dot(s,s);if(d<b){b=d;o=s;id=a;}}
    float d=sqrt(b),k=1.-smoothstep(.7,2.2,fwidth(q.x)+fwidth(q.y)),giro=atan(o.y,o.x),pet=.5+.5*cos(giro*15.+id*40.),pe2=.5+.5*cos(giro*10.+id*70.),fila=smoothstep(.23,.3,d+.05*pe2),orlo=smoothstep(.68,.56,d+.12*(1.-pet));
    float cop=smoothstep(-.5,.1,n.y+.5*(fract(id*7.3)-.5)); // the leaves show low down only
    vec3 fo=vec3(.034,.058,.02)*(.6+.8*fract(id*3.1)),fi=tint*mix(.72,1.22,fract(id*17.))*mix(mix(.5,1.12,smoothstep(.03,.22,d))*(.62+.38*pe2),mix(.34,1.12,smoothstep(.25,.5,d))*(.5+.5*pet),fila);
    fi=mix(fi,vec3(.3,.17,.02),smoothstep(.1,.04,d)*.7);fo*=mix(.45,1.5,step(.62,fract(id*9.1)));
    alb=mix(mix(fo,tint*.62,cop),mix(fo*.8,mix(fo,fi,cop),orlo),k);
    if(seed>199.5)alb=mix(alb,mix(fo*(.35+2.1*smoothstep(.6,.12,d)),fi*.58,orlo*smoothstep(-.4,.2,n.y)*step(.22,fract(id*5.7))),.96-.96*smoothstep(26.,58.,range)); // near by the heads are cards (real-siepi.js): between them the heads of the storey below, in their shade, and small leaves
    ao*=mix(1.,mix(.75,1.,orlo),k)*mix(.5,1.,smoothstep(-.7,.4,n.y));rough=.82;
    nr=normalize(n-(tg*o.x+bt*o.y)*1.2*k*orlo);
  }else if(code>54.5){ // the inside of a shrub: shade behind the leaf sprays of
    // real-siepi.js; past their distance it stands for the whole bush
    vec4 g=texture2D(fields,U*.9+seed*.13);float k=smoothstep(45.,85.,range);
    // single leaves deep inside, some of them reached by the light
    vec2 q=U*vec2(24.,31.)+g.gb*3.;float lf=h12(floor(q)+seed);lf=mix(lf*lf,.33,smoothstep(.5,1.6,fwidth(U.x*24.)+fwidth(U.y*31.)));
    alb=tint*mix(.16+.95*lf,.72,k)*(.55+.9*g.g);rough=.95;ao*=mix(.62,.88,k);nr=normalize(n+(g.rgb-.5)*.6);
    if(seed>229.5){ // a bed under shredded bark: strips a finger long, a centimetre wide, laid across each other; dark gaps
      vec2 p=U+.03*g.rg;
      vec4 a=texture2D(fields,vec2(.94*p.x+.34*p.y,.94*p.y-.34*p.x)*vec2(6.,37.)),b=texture2D(fields,vec2(.42*p.x-.91*p.y,.42*p.y+.91*p.x)*vec2(7.,41.)+.3),e=texture2D(fields,vec2(-.64*p.x-.77*p.y,.77*p.x-.64*p.y)*vec2(5.,33.)+.7);
      float h=max(a.r,max(b.g,e.b)),t=a.r>=h?a.g:b.g>=h?b.b:e.r;
      alb=tint*mix(vec3(.72,.7,.7),vec3(1.5,1.42,1.35),smoothstep(.3,.72,t))*mix(.22,1.,smoothstep(.46,.68,h))*(.75+.5*g.g);
      ao=mix(.6,1.,smoothstep(.45,.65,h));nr=normalize(n+(vec3(a.b,.5,b.r)-.5)*.7);
    }
  }else{ // fish-scale shingles in a painted gable
    vec2 q=vec2(U.x/.15,U.y/.16);float fw=fwidth(q.y),fade=1.-smoothstep(.2,.5,fw),row=floor(q.y);
    q.x+=.5*mod(row,2.);vec2 f=fract(q);float d=f.y-(.5-sqrt(max(0.,.25-sq(f.x-.5))));
    float id=h12(vec2(floor(q.x),row)+step(d,0.)*vec2(.5,-1.));
    float sh=smoothstep(-.22,-.01,d)*step(d,0.);
    alb=tint*mix(.93,(.86+.2*id)*(1.-.5*sh),fade)*(.92+.12*grain.g);rough=.6;
    nr=normalize(n-vec3(0.,.16,0.)*fade);ao*=mix(.6,1.,smoothstep(.0,.9,below));
  }
  if(code>38.5&&code<40.5&&!cheap){
    // a drive or a lane (U.x metres to its edge, I.z half its width): grass and
    // litter creep over the edges and up the middle of a gravel one
    vec4 w=texture2D(fields,P.xz*.83),w2=texture2D(fields,P.xz*.11+.2);float e=9.,verde=0.,fitto=.035;
    if(Ct.a>.5){
      e=U.x;alb*=tint*1.6;verde=1.-smoothstep(-.02,.2,e-.3*w.r-.18*w2.g+.12);
      if(I.z>254.5){ // a parking lot (piazzali.js): the mat ends ragged on its bed of crusher run, one or two hands wide
        float frangia=1.-smoothstep(-.05,.05,e-.3-.4*(w.r-.5)-.24*(w2.g-.5)),h=h12(floor(mod(P.xz,64.)*34.));
        alb=mix(alb,vec3(.272,.268,.252)*(.55+.8*mix(w.g,h,.6*(1.-far))),frangia*step(39.5,code));rough=mix(rough,.93,frangia);
        verde=1.-smoothstep(-.02,.13,e-.24*w.r);
        if(code>39.5&&frangia<.5){alb*=1.12;rough=min(rough,.66);} // polished like the road beside it: pale toward a low sun
        fitto=.09+.18*smoothstep(.45,.75,w2.g)+.2*(1.-smoothstep(.4,2.2,e)); // nobody sweeps it
      }
      if(code<39.5&&I.z<40.)verde=max(verde,(1.-smoothstep(.12,.42,I.z*.05-e+.4*(w.g-.5)))*smoothstep(.38,.62,w2.r)*.85);
    }
    alb=mix(alb,mix(vec3(.066,.08,.026),vec3(.17,.13,.065),smoothstep(.3,.7,w.b))*(.6+.75*w.g),verde);rough=mix(rough,.95,verde);
    nr=normalize(mix(nr,normalize(n+vec3(w.r-.5,0.,w.b-.5)*1.3),verde));
    strame=fitto+.28*smoothstep(.52,.8,w2.b)+.34*(1.-smoothstep(.1,1.,e));
  }
  if(strame>0.)foglie(P,strame,alb,nr,rough); // (one call: each one more costs the compiler three to four seconds)
  // rain: darker, glossier; down a wall it runs in streaks, widest at the foot
  if((code<40.5||abs(code-53.)<.5||code>56.5)&&glass<.5&&wet>.01){
    float run=texture2D(fields,vec2(U.x*.41+seed*.13,U.y*.031)).g*.6+texture2D(fields,vec2(U.x*1.9,U.y*.083)).r*.4;
    run=smoothstep(.36,.62,run+.22*(1.-smoothstep(0.,1.5,above))+.1*(1.-smoothstep(0.,1.,below)));
    // Splashed back from the ground: the lowest foot of a wall and a whole
    // kerb are soaked through, without streaks.
    float foot=1.-smoothstep(.14,.42,above+.25*(run-.5));
    float soak=wet*mix(1.,max(run,foot),(1.-smoothstep(.3,.6,abs(n.y)))*(1.-far));
    // Brick, stone, concrete and bare boards drink the water, paint sheds it.
    float thirst=code>31.5?(code>58.5?.12:code>37.5?1.1:.65):code<2.5||abs(code-11.)<.5||code>18.5?.6:code<5.5||code>9.5?1.15:.85;
    float ground=max(smoothstep(.93,.985,n.y),foot*step(abs(code-13.),.5))*(1.-metal),loose=step(abs(code-39.),.5);
    float ritto=1.-smoothstep(.3,.6,abs(n.y));
    alb*=1.-(mix(.12,.24,ritto)*wet+.32*soak)*thirst*(1.-metal);rough=mix(rough,.22,soak*mix(.65,.25,loose)*(1.-.72*ritto*(1.-metal)));
    alb*=1.-.36*wet*ground*(1.-.5*loose); // what lies flat never drains: as dark as the wet road
  }
  // snow on what faces up: a soft blanket that drowns courses and ribs; sheet
  // metal lets it go in strips, from the eave upwards
  ao*=1.-.7*riparo;
  float snow=snowCover*smoothstep(.2,.5,n.y)*(1.-glass)*(1.-min(1.,3.*riparo));
  if(snow>.01){
    vec4 dune=texture2D(fields,P.xz*.19+.3);
    if(n.y<.97&&code>7.5&&code<9.5){
      float s=U.x/1.7+.5*(texture2D(fields,U*.21+seed*.07).r-.5),id=h12(vec2(floor(s),seed+9.)),e=min(fract(s),1.-fract(s));
      snow*=1.-smoothstep(.25,-.25,U.y-9.*max(0.,id-.58)+1.2*(dune.g-.5))*step(.58,id)*smoothstep(.02,.1,e);
    }else snow*=mix(smoothstep(.35,.7,nr.y),1.,.75);
    if(code==55.)snow=snowCover*smoothstep(-.1,.14,n.y-.62+2.2*(texture2D(fields,vec2(P.x+.6*P.y,P.z-.7*P.y)*.8).g-.5)); // (the inside of a bush, flat faces in rings)
    nr=normalize(mix(nr,n+vec3(dune.r-.5,0.,dune.b-.5)*.3,snow*.92));ao=mix(ao,1.,snow*.7);metal*=1.-snow;
  }
  if(snowCover>.01&&(code<31.5||abs(code-38.)<.5||abs(code-53.)<.5||code==58.)&&abs(n.y)<.5&&range<160.){
    // driven against the windward walls, and heaped along their foot
    float bufera=dot(n.xz,vec2(-.887,-.462)),grana=texture2D(fields,U*6.3+.4).b;
    float clot=.5*texture2D(fields,U*.43+seed*.1).g+.32*texture2D(fields,U*1.9).r+.18*grana;
    float spess=clot-(code<2.5||code==5.?.67:.565)+(code<2.5||code==5.?.16:.1)*(1.-smoothstep(0.,2.,above)),driven=.88*smoothstep(.4,.95,bufera)*smoothstep(0.,.09,spess);
    if(driven>.01){
      // (the same noise a finger's breadth higher: its rims have a thickness)
      float su=.5*texture2D(fields,U*.43+seed*.1+vec2(0.,.007)).g+.32*texture2D(fields,U*1.9+vec2(0.,.03)).r+.18*grana;
      nr=normalize(nr+vec3(0.,clamp((clot-su)*11.,-.7,.9),0.)*driven);
    }
    snow=max(snow,snowCover*max(driven,1.-smoothstep(.05,.3,above+.5*(clot-.5)))*(1.-min(1.,3.*riparo)));
  }
  vec3 fresh=vec3(.785,.85,.935);
  if(orlo<98.&&snowCover>.01){
    // The cushion hangs a finger or two over the edge and is round at its rim. A kerb is plastered by the plough as well, from the road upwards.
    bool kerb=code>12.5&&code<17.5;
    vec2 z=abs(n.y)>.6?P.xz:vec2(dot(P.xz,vec2(-n.z,n.x)),P.y*.7);
    vec4 q=texture2D(fields,z*.9+.2),q2=texture2D(fields,z*4.3+.6);
    float px=fwidth(orlo),rag=.6*q.g+.4*q2.g,giu=kerb?2.5+32.*max(0.,rag-.4):2.2+11.*max(0.,rag-.42),cap=smoothstep(giu+.4+px,giu-.4-px,orlo);
    float fango=kerb?smoothstep(-.8-px,1.+px,3.5+26.*(.6*q.r+.4*q2.r-.45)-(14.-orlo))*(1.-cap):0.;
    vec3 tondo=vec3(0.);
    if(kerb&&n.y>.6){float t=sat((U.y*1.6667-.17)/.15);tondo=bt*(1.1*sq(sat(1.-t/.45))*-1.+.9*sq(sat((t-.5)/.5)));}
    nr=abs(n.y)<.6?normalize(mix(nr,vec3(n.x,1.4,n.z)+(q2.rgb-.5)*.5,cap*smoothstep(giu+.5,0.,orlo))):normalize(nr+tondo+(q2.rgb-.5)*.22);
    snow=max(snow,snowCover*max(cap,.93*fango));metal*=1.-snow;
    // (salt and grit of the road in what the plough threw against it)
    fresh*=mix(vec3(1.),vec3(.52,.475,.42),fango*(.55+.45*q.b))*(kerb?mix(vec3(1.),vec3(.86,.82,.76),smoothstep(.45,.65,q.a)):vec3(1.));
  }
  if(snow>.01&&n.y>.93&&!cheap&&orlo>98.&&(code==13.||code==39.||code==40.||code==57.)){
    // Walks, lots and drives are swept, trodden and driven thin: greyer, the
    // wet slab coming through in places.
    // (Three sizes, each turned against the others: one that comes round every
    // half metre stood as a weave across the whole lot.)
    float w=texture2D(fields,P.xz*.061+.13).g*.46+texture2D(fields,mat2(.8,-.6,.6,.8)*P.xz*.173+.4).r*.34+texture2D(fields,mat2(.28,.96,-.96,.28)*P.xz*.67+.7).b*.2,worn=smoothstep(.49,.62,w);
#ifndef LEGGERO
    if(code==13.||code==57.){
      // The village walk: U.x runs along it, U.y across, 0 to 1.8 m, below 0 the strip at the kerb. On the morning after somebody has been out with
      // the shovel before every other house: one lane of wet slabs between two low banks. Elsewhere, and while it snows, one has gone behind the other.
      vec4 g0=texture2D(fields,P.xz*.83),fino=g0-textureLod(fields,P.xz*.83,6.); // (its fine part: a finer tile would stand as a weave)
      float px=max(.0015,.5*(fwidth(U.x)+fwidth(U.y))),gr=fino.a;
      float q=U.x/19.+.37*seed,c0=floor(q),pala=mix(step(.44,h12(vec2(c0,7.3))),step(.44,h12(vec2(c0+1.,7.3))),smoothstep(.965,.985,fract(q)+.03*gr))*(1.-smoothstep(.3,.7,rainCloud));
      float m=U.y-.92-.7*(texture2D(fields,P.xz*.13+.7).r-.5),k=abs(m)-.46-.22*(g0.r-.5)-.1*gr; // from the middle of the lane, and from its edge
      float nudo=pala*smoothstep(.012+px,-.012-px,k)*(1.-.92*smoothstep(.56,.61,.5*g0.a+.2*g0.r+.3*w+.6*gr)),sentiero=exp(-m*m*5.)*(1.-pala),orma=0.;
      for(int i=0;i<2;i++){
        float x=i<1?U.x:-U.x+.17,p=floor(x/.36),h=h12(vec2(mod(p,701.),3.7+float(i)));
        orma=max(orma,1.-smoothstep(.7,1.08,length(vec2(x-(p+.42+.16*h)*.36,m-(i<1?-.09:.24)-.1*(mod(p,2.)*2.-1.)-.06*(h-.5))/vec2(.152,.056))));
      }
      orma=mix(.34*sentiero,orma*(1.-pala),1.-smoothstep(.012,.035,px));
      nudo=max(nudo,(1.-pala)*smoothstep(0.,.06,w-.73+.13*sentiero+.35*gr));
      vec3 tr=normalize(vec3(bt.x,1e-5,bt.z));
      float su=k-.21,banco=pala*exp(-su*su*28.);
      vec2 zolle=(g0.rb-.5)*.35+fino.ga*vec2(2.,1.4)*(.4+.35*sentiero+.9*banco);
      nr=normalize(mix(nr,n+vec3(zolle.x,0.,zolle.y)+tr*sign(m)*pala*(4.2*su*exp(-su*su*28.)-1.1*exp(-sq((k-.03)*17.))),snow*(1.-nudo)));
      ao=mix(ao,1.-.3*orma,snow*.8)*(1.-1.3*nudo*(1.-nudo))*(1.-.4*nudo*pala*smoothstep(-.12,0.,k));
      fresh*=mix(vec3(1.),vec3(.85,.835,.81),sentiero)*(1.-.2*orma);
      alb*=1.-.45*nudo;rough=mix(rough,.4,nudo*snow);snow*=1.-.97*nudo;
    }else
#endif
    {fresh*=1.-.26*smoothstep(.33,.53,w);alb*=1.-.35*worn;snow*=1.-.86*worn;}
  }
  alb=mix(alb,fresh,snow);rough=mix(rough,.6,snow);
  // (Asked once for glass and wall alike. Written out in both, sun, clouds and woods cost Microsoft's compiler eight seconds more.)
  float sh=surfaceLight(code==45.?P+sun*.4:P,n);vec3 amb=ambientLight(glass>.5?n:nr,P); // (a flag swings through the place where its shadow was drawn)
  vec3 col;
#ifdef MURI
  if(false){
#else
  if(glass>.5){
#endif
    // By day a window is a dark mirror: the sky, the trees and the houses over
    // the road, broken from pane to pane, for no two panes lie in quite the
    // same plane; behind it a dim room, and close to the glass curtains and
    // blinds in the light that still reaches them. When the sun is down the
    // lit rooms win.
    vec3 tg=vec3(-n.z,0.,n.x);vec2 sz=vec2(I.y,I.z)*.02,cell=vano(n);
    float h=h12(cell+floor(seed+.5)),h2=h12(cell+3.1),h3=h12(cell+5.7),h4=h12(cell+9.3);
    float px=sqrt(fwidth(U.x)*fwidth(U.y)),fine=1.-smoothstep(.04,.14,px);
    // the window sits a little askew in its wall, the pane in its putty, and
    // old glass ripples (not the plate glass of a shop)
    float crespo=.15; // (more than a hand's breadth, and a house across the street melts)
#ifdef VETRINA
    storto=.14;crespo=.06;
#endif
    vec2 inc=(vec2(h12(cell+1.7),h12(cell+2.9))-.5)*.014+fine*storto*((vec2(h12(cell+lastra*3.7+.5),h12(cell.yx-lastra*5.3+2.5))-.5)*.019+(texture2D(fields,U*.55+h*7.).rg-.5)*.0045);
    vec3 gn=normalize(n+tg*inc.x+vec3(0.,inc.y+anta,0.)),R=reflect(-v,gn);
    float fr=.11+.89*pow(1.-sat(dot(v,gn)),4.);
    float sole=sat(dot(n,sun))*sh;
    vec3 refl;
    if(cheap){
      vec3 sky=fogTint(normalize(vec3(R.x,max(R.y,.02),R.z)))*mix(.55,1.05,smoothstep(-.05,.25,R.y));
      refl=mix(mix(vec3(.05,.035,.02),vec3(.16,.08,.03),grain.g)*(amb*.6+keyLight*.15),sky,smoothstep(0.,.1,R.y-.02-.14*h+grain.r*.08));
    }else{
      // what the ray meets over the road, looked up from where the scene probe
      // stood. The probe is coarse: where it shows foliage (warm, little blue)
      // its edges are frayed as twigs and leaves are
      vec3 hit=P+R*28.,from=probeAt[faceOf(hit-probeAt[faceOf(R)])];float orma=px*(1.+28./max(range,1.));
      // (less so for plate glass, and at sunset, when the sky is warm as well
      // and the bright west curdled like smoke)
      vec3 soft=textureLod(bProbe,hit-from,2.5).rgb;float blu=soft.b/max(max(soft.r,soft.g),.001),fronda=(1.-smoothstep(.5,.8,blu))*smoothstep(.5,.78,1.-min(soft.b,min(soft.r,soft.g))/max(max(soft.r,soft.g),.001))*crespo*(1.-.75*sera);
      vec3 f3=(textureLod(fields,vec2(dot(hit,tg),hit.y)*1.9,log2(max(1.,orma*1950.))).rgb-.5)*fronda;
      refl=textureLod(bProbe,hit+tg*f3.r+vec3(0.,f3.g,0.)-from,clamp(log2(orma*6.),0.,5.)).rgb*(1.+1.2*f3.b);
      // A sunlit house front in the probe filled whole panes with one flat tan,
      // the same in every window beside it: seen straight on it is held back.
      refl*=1.-.6*(1.-fr)*(1.-smoothstep(.68,.95,blu))*smoothstep(.35,.9,dot(soft,vec3(.2126,.7152,.0722)));
    }
    // the room, a box seen through the opening: papered walls with a picture,
    // floor and ceiling, a sofa in front of the back wall
    vec3 into=-v;float dz=max(.2,dot(into,-n));
    vec2 E=vec2(dot(into,vec3(-n.z,0.,n.x)),into.y)/dz;E=mix(max(E,1e-4),min(E,-1e-4),step(E,vec2(0.)));
    float deep=2.7+1.5*h3,wide=max(2.6,sz.x*2.)+1.4*h,xl=sz.x*.5-wide*(.3+.4*h2),yc=sz.y+.4;
    vec2 tw=(mix(vec2(xl,-.8),vec2(xl+wide,yc),step(0.,E))-U)/E;
    float tz=min(deep,min(tw.x,tw.y)),rear=step(deep-.001,tz),lie=step(tw.y,tz+.001);vec3 p=vec3(U+E*tz,tz);
    vec3 paper=h<.3?vec3(.6,.54,.42):h<.55?vec3(.42,.48,.4):h<.75?vec3(.54,.41,.35):vec3(.58,.58,.55);
    vec3 stuff=mix(paper*mix(.8,1.,rear),E.y>0.?vec3(.7,.68,.63):vec3(.2,.13,.08),lie);
    vec2 pq=abs(p.xy-vec2(xl+wide*(.25+.5*h3),1.05-.2*h));float pic=max(pq.x*.8,pq.y);
    stuff=mix(stuff,mix(vec3(.07,.05,.035),mix(vec3(.36,.33,.25),vec3(.13,.2,.23),h2),step(pic,.2)),rear*step(pic,.25));
    float zs=deep*.72;vec2 so=U+E*zs;so.x-=xl+wide*(.3+.4*h);
    if(zs<tz&&abs(so.x)<.9&&so.y<(abs(so.x)>.68?-.12:.1)){stuff=mix(vec3(.2,.12,.08),vec3(.11,.14,.19),h3);p=vec3(U+E*zs,zs);tz=zs;}
    // daylight dies a few steps behind the pane; where the sun stands on the
    // wall it lays the window's bright picture on the floor or the sofa
    vec3 room=stuff*amb*(.04+.27*exp(-1.25*tz));
    if(sole>.02){vec2 s2=p.xy+vec2(dot(sun,tg),sun.y)*p.z/max(dot(sun,n),.05);room+=stuff*keyLight*(p.z>deep-.01?.14:.3)*sh*box2(s2,vec2(.07),sz-.07);}
    // what hangs there, every window by its own lot: nothing, curtains at the
    // sides, a blind or a roller shade part-way down and never quite level, a
    // half curtain, a net
    float che=seed>12.5||code>33.5&&seed>1.5?0.:h4,alto=sz.y-U.y,giu=sz.y*(h3<.12?1.:.14+.62*h3)+(h-.5)*.06*U.x/sz.x;
    float lati=step(.26,che)*step(che,.5),vene=step(.5,che)*step(che,.72),rullo=step(.72,che)*step(che,.86),mezza=step(.86,che)*step(che,.93),net=step(.93,che);
    float tie=smoothstep(0.,.45,abs(U.y/sz.y-.38)),wy=sz.x*(.15+.15*h3)*mix(.6,1.2,tie);
    float curtain=max(lati*max(step(U.x,wy),step(sz.x-wy,U.x)),mezza*step(U.y,sz.y*.47)),blind=(vene+rullo)*step(alto,giu);
    float pleat=mix(.74+.26*sin(U.x*(46.+12.*h)+2.*sin(U.y*1.7+h*9.)),.8,sat(fwidth(U.x)*11.)),slat=mix(.62+.38*smoothstep(.1,.4,abs(fract(U.y/.05)-.15)),.86,sat(fwidth(U.y)*55.));
    vec3 dye=net+mezza>.5?vec3(.74,.73,.69):vene>.5?(h<.7?vec3(.7,.69,.65):vec3(.26,.18,.115)):rullo>.5?(h<.75?vec3(.66,.6,.47):vec3(.12,.2,.13)):h<.5?vec3(.7,.67,.58):h<.7?vec3(.46,.36,.26):h<.85?vec3(.27,.1,.08):vec3(.25,.33,.3);
    vec3 cloth=dye*(vene>.5?slat:rullo>.5?1.-.3*step(giu-.05,alto):pleat);float veil=max(max(curtain,blind),net*.6);
    room=mix(room,cloth*(amb*.4+keyLight*.36*sole)*(.5+.5*smoothstep(0.,.14,min(alto,min(U.x,sz.x-U.x)))),veil);
    // the builder names the lit rooms (paint 1) and the dark ones (streak mark);
    // glass without either is drawn by lot
    float lit=(Ct.a>.5?1.:Ct.a>.002?0.:step(1.-.45*max(dusk,.7*sera),h12(cell+11.)))*max(sera,.85*rain);
    lit=max(lit,.12*(1.-sera)*step(.93,h12(cell+23.))); // a few lamps burn by day
    if(lit>.01){
      // a table lamp or a ceiling light, each house its own warmth and
      // strength; a few rooms have only the television on
      vec3 lampC=mix(vec3(1.,.46,.16),vec3(1.,.74,.44),h3)*(.7+.75*h);
      if(h2>.9&&seed<12.5)lampC=vec3(.24,.35,.72)*(.75+.35*sin(clock*2.3+h*40.)*sin(clock*1.13+h3*20.));
      bool low=h2>.3;vec3 Lp=low?vec3(xl+wide*(.2+.6*h3),.42+.2*h,deep*.62):vec3(xl+wide*.5,yc-.2,deep*.5),w=p-Lp;
      vec3 night=stuff*lampC*(.1+1.2/(.45+1.1*dot(w,w)));
      vec2 lq=U+E*Lp.z-Lp.xy;float seen=step(Lp.z,tz+.001);
      float shade=low?step(abs(lq.y),.13)*step(abs(lq.x),.16-.4*lq.y):step(length(lq*vec2(1.,1.6)),.17);
      if(h2>.9&&seed<12.5)shade=0.;
      night+=lampC*seen*(shade*1.6+.2*exp(-5.*length(lq)));
      room+=lit*mix(night,cloth*lampC*(.3+.7*exp(-1.1*length(U-Lp.xy))),veil);
    }
#ifndef VETRINA
    if(seed>13.5&&seed<14.5){ // by day nearly black from the street, in the evening the colours
      vec2 d=vec2(U.x-sz.x*.5+U.y*.62,U.x-sz.x*.5-U.y*.62)/.2;float kq=h12(floor(d)+cell*3.1),kb=h12(vec2(floor(U.y/.22),7.));
      vec3 rosso=vec3(.55,.05,.035),blu=vec3(.05,.13,.45),tq=kq<.62?mix(vec3(.62,.47,.2),vec3(.5,.52,.3),kq):kq<.8?rosso:blu;if(min(U.x,sz.x-U.x)<.145)tq=kb<.5?rosso:blu;
      room=tq*(amb*.055+vec3(1.,.74,.45)*(.012+.8*lit));
    }
#endif
#ifdef VETRINA
    {
      // a shop: one room behind its whole front (src/vetrina.js)
      float t0=dot(P.xz,tg.xz),id=fract(h12(floor(tint.rg*99.+.5)+floor(tint.b*99.+.5)*1.7)+h12(vec2(floor(dot(P.xz,n.xz)*.5+.25),7.3))),base=sz.y<.7?2.56:max(0.,2.45-sz.y);
      room=cheap?vec3(.2,.16,.12)*(amb*.03+vec3(1.,.8,.55)*(.02+.3*sera)):bottega(vec2(t0,U.y+base),E,id,floor(seed/16.),mod(seed,16.),U,sz,base,max(3.3,base+sz.y+.3),amb,max(sera,.95*rain),max(px,.0004),1./(range*dz));
    }
#else
    // (far off a shop's panes are drawn with its walls)
    if(abs(mod(seed,16.)-6.)<1.5)room=vec3(.2,.16,.12)*(amb*.03+vec3(1.,.8,.55)*(.02+.3*sera));
#endif
    // dust on the pane; an insect screen still hung before the lower sash
    col=room*(1.-fr)+refl*fr+(amb+keyLight*sole)*(.006+.02*h2*h2)*(.4+1.2*grain.g);
    if(code<33.5&&seed<12.5&&mod(seed,8.)<3.5&&U.y<sz.y*.5&&h12(cell+31.)>.68)col=col*.55+(amb+keyLight*sole)*.012;
    col+=keyLight*sh*pow(sat(dot(R,sun)),900.)*8.;
  }else{
    float ndl=sat(dot(nr,sun))*smoothstep(-.05,.1,dot(n,sun));if(code==45.)ndl=max(ndl,-.45*dot(n,sun)); // (the sun shines through a flag)
    vec3 dif=alb*(1.-metal*.5);
    col=dif*(amb*ao+keyLight*ndl*sh*mix(1.,ao,code<31.5&&abs(n.y)<.5?.6:.25));
    // GGX on the scanned roughness; metal roofs mirror the sky
    vec3 hw=normalize(v+sun);float nh=sat(dot(nr,hw));
    float a2=sq(sq(max(rough,.08))),dg=nh*nh*(a2-1.)+1.;
    vec3 F0=mix(vec3(.04),alb,metal);
    vec3 F=F0+(1.-F0)*pow(1.-sat(dot(v,hw)),5.);
    float spec=a2/(3.1416*dg*dg)*.25/max(dot(nr,v),.15);
    col+=keyLight*F*spec*ndl*sh*ao;
    vec3 R=reflect(-v,nr);
    float fres=pow(1.-sat(dot(nr,v)),5.);
    vec3 env=fogTint(normalize(vec3(R.x,max(R.y,.03),R.z)))*mix(.4,1.,smoothstep(-.1,.3,R.y));
    if(code>58.5&&!cheap){vec3 q=P+R*9.;env=textureLod(bProbe,q-probeAt[faceOf(q-probeAt[faceOf(R)])],clamp(1.6+7.*rough,2.,7.)).rgb;} // (what shines has the street in it, not only its sky)
    col+=env*(F0+(1.-F0)*fres)*sq(1.-rough)*ao*.9;
    // [pioggia] Sidewalks and lots hold a film of water, and pools where the
    // slab has settled and lies level: the street stands in them.
    float loose=step(abs(code-39.),.5),bitume=step(abs(code-39.5),1.),film=wet*smoothstep(.93,.985,n.y)*max(max(step(code,31.5),step(abs(code-39.5),1.)),step(abs(code-57.),.5))*(1.-smoothstep(.05,.4,snowCover));
    if(film>.02&&!cheap){
      // When the rain is over nothing stirs the water: it has run together
      // and mirrors sharply, and the slab between the pools lies darker.
      float calm=1.-smoothstep(0.,.4,rain),low=smoothstep(mix(.48,.44,calm)+.1*(1.-bitume),mix(.56,.5,calm)+.1*(1.-bitume),texture2D(fields,P.xz*.083+.2).g*.6+texture2D(fields,P.xz*.37).r*.3+grain.g*.1)*smoothstep(mix(.994,.986,calm),mix(.9988,.996,calm),n.y);
      film*=mix(1.,low,loose);
      vec3 lay=normalize(mix(nr,n,.75+.25*low)),S=reflect(-v,lay);S.y=max(S.y,.02);
      float f5=pow(1.-sat(dot(lay,v)),5.);
      // The scene probe stands over the car and is taken a face at a time: aim
      // from its own place at what the ray meets some way on, and softly, or
      // the picture jumps with every new face.
      vec3 to=P+normalize(S)*24.,seen=textureLod(bProbe,to-probeAt[faceOf(to-probeAt[faceOf(S)])],mix(4.,2.4,low)).rgb;
      // The road's own mirror serves what lies about level with it: looked up
      // at the foot of this point on its plane, which is right for things as
      // far behind the slab as the slab is from the eye.
      float off=dot(mirrorPlane.xyz,P)-mirrorPlane.w;
      vec4 m4=mirrorVP*vec4(P-mirrorPlane.xyz*off,1.);vec2 m=m4.xy/max(m4.w,.01)*.5+.5;
      m+=(lay.xz-n.xz)*.05+(texture2D(fields,P.xz*1.7+clock*vec2(.23,.31)).rg-.5)*.012*rain*low;
      float there=mirrorPlane.w==0.?0.:smoothstep(0.,.05,min(min(m.x,m.y+.02),min(1.-m.x,1.-m.y)))*(1.-smoothstep(mix(.12,.06,low),mix(.3,.14,low),abs(off)/max(range,3.)));
      if(there>0.){
        // (concrete and brick are porous: they shine dully, only the water standing on them mirrors)
        float px=.0012+mix(.02,mix(.004,.0022,calm),bitume)*(1.-low),long_=mix(mix(.22,mix(.075,.04,calm),bitume),.006,low);
        seen=mix(seen,textureGrad(mirrorMap,clamp(m,.002,.998),vec2(px,0.),vec2(0.,long_)).rgb,there);
      }
      // (soaked blacktop is as dark as the road beside it)
      col=mix(col*(1.-film*mix(mix(.22*calm,.58,bitume*(1.-loose)),mix(.3,.5,calm)+.2*bitume,low)),seen,min(.9,film*mix(.05+mix(.3,mix(.75,.55,calm),bitume)*f5,.1+mix(.9,1.35,calm)*f5,low))*(1.-.85*foglia)*(1.-smoothstep(90.,240.,range)));
    }
    col+=vec3(1.,.7,.4)*emit*sera*2.+glow;
  }
  gl_FragColor=vec4(aerial(col,P),code>31.5&&code<32.5&&abs(I.w-247.)<.5?.95:1.);
}`

// ---- the light game (leggero.js). The program above is 90,000 characters with
// common and made the compiler of built-in graphics run out of stack; there one
// short program draws everything: a picture read, a tone read, the lines of
// boards and sashes from the uv, glass as a dark mirror of the sky, lit rooms
// as warm panes. No loops, no relief, no rooms.
const corto=common+cotto+/*glsl*/`
uniform highp sampler2DArray bMap;
uniform sampler2D bSigns;
uniform float bReady,rain,damp;
uniform sampler2D mirrorMap;uniform mat4 mirrorVP;uniform vec4 mirrorPlane;
uniform samplerCube probe;uniform vec3 probeAt[6]; // the cube round the car (renderer.js puts an empty one there while it is drawn)
uniform vec4 bTile[${NL}];
uniform vec4 bPaint[${NL}];
varying vec3 P,N;
varying vec2 U;
varying vec4 Ct,I;
${cambioFragment}
${rich?stampaGLSL+'\n#define STAMPA vec4(.43,1.2,.04,.95)\n':''}int faccia(vec3 q){vec3 a=abs(q);ivec3 s=ivec3(step(q,vec3(0.)));return a.x>max(a.y,a.z)?s.x:a.y>a.z?2+s.y:4+s.z;}
// What the ray from P along S meets, out of the cube round the car; t: a guess how far off, l: the blur.
vec3 intorno(vec3 S,float t,float l){
  vec3 da=P-probeAt[faccia(P+S*t-probeAt[faccia(S)])];
#ifdef RICCO
  // (the cube knows how far away things are, specchio.js: so the picture stays in its place while the car drives on and its sides are drawn anew one by one)
  float D=1./clamp(.035714*sqrt(sqrt(max(textureLod(probe,da+S*t,4.).a,0.))),.006,.08),b=dot(da,S);t=clamp(sqrt(max(D*D-dot(da,da)+b*b,0.))-b,.4*t,160.);
#endif
  return min(textureLod(probe,da+S*t,l).rgb,vec3(6.));
}
// weathered colour: k greys it, and the purer the paint the more it loses
vec3 stinto(vec3 c,float k){float a=max(c.r,max(c.g,c.b)),b=min(c.r,min(c.g,c.b));return mix(c,vec3(dot(c,vec3(.3,.55,.15))),sat(k+.34*smoothstep(.42,.9,(a-b)/max(a,.01))));}
vec3 merce(float k){return max(vec3(.02),(.27+.23*cos(6.283*(k+vec3(0.,.09,.2))))*vec3(1.,.84,.66));} // kraft, oxblood, cream, bottle green
${rich?'#ifdef VETRINA\n#define h12 hash21\n'+roba+negozio+'\n#endif\n':''}// single fallen leaves on what lies flat, the share dens of all cells of 14 cm
void foglie(vec2 o,float fl,float dens,inout vec3 alb){ // (o: metres on what they lie on, fl: the size of a pixel there in cells of 14 cm; every row is pushed along, or they stood in columns)
  vec2 q=mod(o,64.)/.14,c,f;q.x+=117.*fract(floor(q.y)*.618);c=floor(q);f=fract(q)-.5;float qui=step(hash21(c+9.3),dens);
  if(fl+qui<.6)return; // (most cells are empty)
  float h=hash21(c+17.3),k=hash21(c+2.9),on=0.;
  if(fl<1.8*qui){
    float a=h*44.;f=mat2(cos(a),sin(a),-sin(a),cos(a))*(f+.2*(vec2(k,fract(h*7.7))-.5))/(.27+.08*fract(h*31.));
    on=smoothstep(-2.*fl-.02,2.*fl+.02,mix(.62+.3*cos(5.*atan(f.x,f.y)),.95-1.1*abs(f.x),step(.5,k))-length(f));
  }
  alb=mix(alb,mix(mix(mix(vec3(.42,.25,.03),vec3(.36,.1,.02),step(.22,k)),vec3(.24,.11,.035),step(.42,k)),vec3(.27,.19,.08),step(.7,k))*(.55+.7*h),mix(on,dens*.17,smoothstep(.45,1.2,fl)));
}
float box2(vec2 p,vec2 a,vec2 b){vec2 s=step(a,p)*step(p,b);return s.x*s.y;}
// Lines averaged over the pixel (f: its size). tratto: one line of half width w, d from its middle. riga: one at every whole x; finer than a pixel and a half it is its mean.
float tratto(float d,float w,float f){f=f*(1.+.45*smoothstep(.3,1.,f/(2.*w)))+1e-4;return sat((min(d+.5*f,w)-max(d-.5*f,-w))/f);}
float gola(float x){float f=fract(x),d=clamp(f-.72,0.,.15);return floor(x)*.205+d*d*3.3333+max(0.,f-.87);} // the shade under a clapboard, summed up from the ground: dark for 14 mm below the foot of the next board, gone at 30
float riga(float x,float w,float f){return mix(tratto(fract(x+.5)-.5,w,f),2.*w,smoothstep(.3,.65,f));}
// How far the years have got with a house: two in ten have just been painted (0), two let everything go (1.4), the others stand between.
float usura(float seed){float e=fract(seed*.1373);return smoothstep(.15,.25,e)*(.625+.25*e)+.5*smoothstep(.75,.85,e);}
// Paint on wood outdoors: brush and grain, a film of green and grey where the rain runs, dirt low down, butt joints in what is longer than a board, dark under what covers it.
vec3 dipinto(vec3 c,float above,float below,float seed,vec2 f,inout float ao){
  float chiaro=smoothstep(.2,.55,dot(c,vec3(.3,.6,.1))),j=abs(fract((U.x-1.9)/3.66+.5)-.5)*3.66;
  // (the noise lies in the world, along the wall and upwards: with their own measure the bars of a rail had the same blots all in one row)
  vec2 k=N.xz*inversesqrt(dot(N.xz,N.xz)+1e-4),l=vec2(P.x*k.y-P.z*k.x+abs(N.y)*(P.x+.6*P.z),P.y);
  vec4 a=texture2D(fields,l*vec2(.83,.11)+seed*.137),b=texture2D(fields,l*vec2(1.7,.6)+seed*.31);
  c*=.985+.07*(b.r-.5)+.1*(a.r-.5);
  c*=mix(vec3(1.),vec3(.76,.78,.68),chiaro*sat((.125+.375*usura(seed))*(smoothstep(.45,.75,a.g)+1.-smoothstep(.25,2.5,above+a.r))+.5*step(1.,U.x)*(1.-smoothstep(.0,.09,j))*smoothstep(.42,.6,b.g)+.85*(1.-smoothstep(0.,.42,above+.7*(a.b-.5)))));
  c*=1.-.5*step(1.,U.x)*min(1.,.004/(f.x+1e-4))*(1.-smoothstep(.0015,.003+f.x,j));
  ao*=mix(.6,1.,smoothstep(0.,1.1,below))*mix(.7,1.,smoothstep(0.,.7,above));
  return c;
}
// A walk of concrete, the same as on the lots (platz.js): slabs of five feet with tooled joints, every sixth a wide one, drawn with a broom across its run, brown prints of leaves, a hair crack in every fourth.
vec3 scopata(vec3 c,float seed,vec2 f,inout float ao){
  float x=U.x/1.524,s=floor(x),id=hash21(vec2(s,seed+3.)),d=min(x-s,1.-x+s)*1.524,w=.004+.005*step(mod(floor(x+.5),6.),.5);
  vec4 a=texture2D(fields,U*2.9+id*3.),m=texture2D(fields,P.xz*.37+.2);
  c*=(.86+.28*id)*(1.+.2*(texture2D(fields,vec2(U.x*19.,U.y*.9)).r-.5)*(1.-smoothstep(.0015,.005,f.x))+.32*(a.r-.5)+.26*(m.g-.5))*(1.-.14*(1.-smoothstep(.01,.05,d)));
  c*=mix(vec3(1.),vec3(.72,.62,.5),.6*smoothstep(.54,.72,m.r+.3*(a.b-.5)));
  float e=(x-s-.25-.5*fract(id*13.7))*1.524+.4*(texture2D(fields,vec2(U.y*.31+id,id)).g-.5)+.04*(a.g-.5),j=min(1.,2.*w/(f.x+1e-4))*(1.-smoothstep(w*.6,w+f.x,d))*(1.-smoothstep(.12,.5,f.x));
  ao*=1.-.3*j;
  return mix(c*(1.-.6*step(.75,id)*min(1.,.0035/(f.x+1e-4))*(1.-smoothstep(.001,.003+f.x,abs(e)))),mix(vec3(.05,.045,.036),vec3(.04,.05,.02),m.b)*.88,j);
}
float dentro(vec2 p,vec2 a,vec2 b,vec2 f){f+=1e-4;vec2 s=clamp((min(p+.5*f,b)-max(p-.5*f,a))/f,0.,1.);return s.x*s.y;} // (box2 averaged the same way)
void main(){
  cambia();
  vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
  vec3 view=cameraPosition-P;float range=length(view);vec3 v=view/max(.001,range);
  float code=floor(I.x+.5),passo=.1-.08*step(abs(code-34.),1.4),above=I.y*passo,below=I.z*passo,seed=floor(I.w+.5),orlo=99.;int li=int(min(code,19.));
  if(abs(seed-250.)+step(42.,code)<.5){orlo=I.z;below=25.5;seed=0.;}
  bool vecchia=abs(code-37.)+step(seed,199.5)<.5;if(vecchia)li=10; // (letters painted on the bricks a lifetime ago: a wall with a picture on it)
  bool pietre=${rich?'abs(seed-249.)<.5':'false'},nucleo=float(pietre)*step(range,${(rich?apparecchio.fine:1).toFixed(3)}*mix(138.,161.,hash21(floor(U*vec2(3.,5.5)))))>.5;if(nucleo)li=13; // the core of a stone wall (muretti.js): raked mortar as long as real stones stand before it, the picture of the same stones after that (stampa.js)
  vec4 tl=bTile[li],pa=bPaint[li],g=texture2D(fields,P.xz*.19+vec2(P.y*.13,P.y*.07));
  // Shakes on a wall: the scan half as large again, so that its courses are the five inches of a wall, and every course pushed along by a length of its own: no shake comes back. corso: courses of shakes or clapboards from below, where the scan has them.
  vec2 ub=U;if(vecchia)ub=vec2(dot(P.xz,vec2(-n.z,n.x)),P.y);ub/=tl.x;float corso=U.y/.105;bool scandole=max(abs(code-5.),2.*abs(n.y))<1.;
  if(scandole){ub/=1.5;vec2 o=sin(6.2832*ub.y+vec2(0.,1.5708));corso=26.*ub.y+.338+o.x*(.11*o.y+.12*o.x-.029)-.1875*o.y;ub.x+=hash21(vec2(floor(corso),seed));}
  vec3 base=texture(bMap,vec3(ub,float(li))).rgb,tint=Ct.rgb,alb=tint,glow=vec3(0.);
  // (every derivative up here: Metal gives no promise for one inside a branch)
  vec3 dPx=dFdx(P),dPy=dFdy(P),fp=abs(dPx)+abs(dPy);vec2 dUx=dFdx(U),dUy=dFdy(U),fu=abs(dUx)+abs(dUy),sz=I.yz*passo;vec4 s=vec4(0.);vec3 piega=vec3(0.),dN=abs(dFdx(N))+abs(dFdy(N));float ao=1.,glass=0.,metal=0.,up=sat(n.y),strame=0.,lucido=0.,liscio=.02,zinco=0.;
  float posto=length(N)*1.16667-1.33333,passaposto=fwidth(posto)+1e-6; // (0 to 1 across the wall under a window, from a hand outside the one horn of the sill to a hand outside the other)
  tint*=1./(1.+.82*step(code,34.5)*max(step(.5,Ct.a),step(31.5,code))*max(0.,dot(tint,vec3(.2126,.7152,.0722))-.45));
  float sera=max(smoothstep(.3,.8,dusk),max(.5*dawn,.62*sat((rainCloud-.35)/.4)));
  if(abs(abs(code-42.5)-5.5)<.5)s=textureGrad(bSigns,vec2(U.x,(I.y+U.y)/32.),dUx*vec2(1.,.03125),dUy*vec2(1.,.03125));if(vecchia){code=10.;above=below=9.;}
#ifdef VETRINA
  alb=tint;glass=dentro(U,vec2(.055),sz-.055,fu); // (all this program draws is panes of shops, buildingMaterial below)
#else
  if(code<31.5){
    if(bReady<.5)base=vec3(pa.w);
    float lum=dot(base,pa.rgb)/max(.01,pa.w);metal=tl.w;if(li==6)lum=mix(lum,lum*lum,.7); // (the fine rows of the slates: in the full game their relief shows them)
    if(nucleo)alb=mix(vec3(.2,.194,.184),tint*vec3(.62,.57,.49),step(.5,Ct.a))*mix(.75,1.,lum)*(.8+.4*g.g);else if(Ct.a>.5)alb=tint*mix(1.,lum,.2+.35*step(.5,code)+.27*step(4.5,code));
    else if(li==10){vec2 m=ub*tl.x;alb=cotto(base,tint,m,above,seed);if(vecchia)alb=mix(alb,mix(mix(vec3(.03,.038,.04),vec3(.5,.47,.4),step(209.5,seed)),s.rgb,s.a)*(.5+.5*lum),smoothstep(.35,.8,lum)*mix(.78,.14,smoothstep(.4,.66,texture2D(fields,m*vec2(.09,.21)+seed*.07).g*.62+texture2D(fields,m*vec2(1.1,1.9)+.3).r*.38)));}else alb=base*tl.y*tint;
    ${rich?`if(pietre!=nucleo){vec4 k=stampa(U,dUx,dUy);alb=k.rgb*STAMPA.x;ao=STAMPA.w;piega=vec3(0.,(k.a-.5)*STAMPA.y,0.)+(v-n*dot(v,n))*STAMPA.z;metal=0.;}`:''}
    ${rich?`
    // what one sees of it stands two fingers deep between two stones: earth and lime in the dark, a leaf the wind has pushed in, moss low down
    if(nucleo){vec4 z=texture2D(fields,vec2(U.x*1.9+U.y*.7,U.y*2.3)),y=texture2D(fields,U*.31+.4);alb*=${FONDO}*(.7+.6*z.r);
      alb=mix(alb,vec3(.115,.058,.022)*(.5+z.b),.8*smoothstep(.6,.72,z.g+.3*(y.r-.5))*(1.-snowCover));alb=mix(alb,vec3(.03,.04,.012)*(.6+.8*z.a),.8*smoothstep(.56,.7,z.a*.5+y.g*.6-.12*above));ao=.36;}`:''}
    float asse=.5,giunto=1.,solco=1.,v=usura(seed);
    if(max(min(code,abs(code-5.)),2.*abs(n.y))<1.){ // one board after the other, each in its own tone and lean; a thin dark line where two of them butt. (A board stands a finger's breadth out at its foot, so its face leans back and sees more sky)
      float w=max(1.5*fu.y*(9.52-1.645*float(scandole)),.02),c=floor(corso);
      solco=1.-.5*(gola(corso+.5*w)-gola(corso-.5*w))/w;alb*=solco;
      if(scandole)asse=sat(lum-.5);
      else{float l=U.x/3.66+7.*hash21(vec2(c,seed+1.)),k=1.-smoothstep(.25,.75,w);asse=mix(.5,hash21(vec2(floor(l),c+seed)),k);giunto=.5-abs(fract(l)-.5);
        alb*=(1.+(.0625+.25*v)*(asse-.5))*(1.-.625*k*min(1.,.003/(fu.x+1e-4))*(1.-smoothstep(0.,.001+.25*fu.x,giunto)));}
      piega.y+=.03125+.09375*asse;
    }
    if(abs(code-8.5)<1.){ // sheet metal is folded, every 26 cm or every 5: one side of the fold looks to the sun, the other away. (The scan has that in its relief, which is not read here.)
      float k=code-8.,w=.26-.21*k,x=U.x/w,f=fu.x/w,a=riga(x-.42-.13*k,.06,f),b=riga(x-.645-.225*k,.06,f);
      piega=safeNorm((dPx*dUy.y-dPy*dUx.y)*sign(dUx.x*dUy.y-dUy.x*dUx.y))*(b-a);ao*=1.-.3*(a+b);
    }
    if(abs(code-6.)<1.5*step(.2,n.y)){ // courses with a thick lower edge, staggered tabs, each its own shade
      float cs=step(code,5.5),ex=.143+.047*cs,fw=fu.y/ex;alb*=.8+.4*g.r;
      if(fw<.45){float cy=U.y/ex,ci=floor(cy),tx=U.x/(.32-.09*cs)+mix(.5*ci,hash21(vec2(ci,1.7)),cs),tf=fract(tx);
        alb*=mix(.93,(.84+.3*hash21(vec2(floor(tx),ci)+seed*.37))*(1.-.5*smoothstep(.8-fw,1.,fract(cy)))*(1.-.45*(1.-smoothstep(0.,.035+fu.x*5.,min(tf,1.-tf)))),1.-smoothstep(.18,.45,fw));}else alb*=.93;
    }
    if(abs(float(li)-13.)<step(.9,n.y)){ // a walk is poured in slabs: tooled joints, each slab its own shade
      alb=scopata(tint*mix(vec3(.254,.22,.171),vec3(1.),step(.5,Ct.a)),seed,fu,ao);
      strame=.03+.3*smoothstep(.55,.8,g.b);
    }
    if(abs(code-7.)<2.5*step(abs(n.y-.5925),.3925)){ // age on the roof: algae run down the shingles, rust and chalk on sheet metal, October lies on both
      float age=fract(seed*.0713),corre=texture2D(fields,vec2(U.x*.47+seed*.31,U.y*.018+seed*.07)).g,cl=texture2D(fields,U*.06+seed*.19).r;
      if(li<8)alb*=1.-.4*smoothstep(.42,.74,corre*.8+.27*cl)*(.35+.65*sat(-n.z*.8+.4))*smoothstep(.15,.7,age);
      else{alb=mix(alb,vec3(dot(alb,vec3(.333))),.25*cl*age)*(.88+.24*cl);alb=mix(alb,vec3(.2,.075,.03)*(.6+.8*cl),.75*smoothstep(.6,.84,corre+.1)*smoothstep(.55-.55*step(8.5,code),1.-.4*step(8.5,code),age));}
      strame=(.03+.2*smoothstep(.42,.75,cl+.3*(1.-smoothstep(0.,1.2,U.y))))*(1.-.6*smoothstep(.8,.45,n.y));
    }
    if(n.y<.3&&nucleo==pietre){ // What the years do to a wall: runs of dirt from the horns of the sills, darker boards near the ground, chalk on the sunny side, a new board here and there; under a porch roof little of it.
      bool dipinta=Ct.a>.5;vec4 riv=texture2D(fields,vec2(U.x*.7+seed*.21,U.y*.02+U.x*.125+seed*.4));vec3 nuova=alb;
      float aperto=1.-sat((.5-abs(Ct.a-.5))*4.625-.03125),sud=sat(dot(n.xz,vec2(-.42,.9))*.75+.25),chiaro=smoothstep(.25,.5,dot(tint,vec3(.25,.625,.125))),giu=below,sporco=0.,corno=0.;
      if(posto>-.1){ // (giu: under the eave, below: under the sill)
        giu=floor(below*.625);below=2.*below-3.2*giu-.2;giu=.5*giu+below;
        float m=fu.x/passaposto,e=min(posto,1.-posto)*m,h=.5+.5*sin((U.x-posto*m)*5.25+step(.5,posto)*4.+seed),l=.5+1.75*h;corno=smoothstep(.0625,.4375,e);
        sporco=(1.-smoothstep(0.,.0156*(1.+2.*h+below)+fu.x,abs(e-.14+.0625*riv.r)))*(1.-smoothstep(.25*l,l,below))*(.375+.75*riv.a)+.1875*corno*(1.-smoothstep(0.,.0625+1.5*riv.g*riv.g,below));}
      float basso=1.-smoothstep(.25,2.5,above+1.25*riv.g-1.5*asse),gesso=sud*aperto*smoothstep(0.,1.5,giu);
      if(dipinta){gesso*=v;alb=stinto(alb,.0625+.1875*gesso);alb=mix(alb,alb*.625+.1875,gesso*(.125+.375*g.g));}
      else if(scandole)alb=mix(alb*vec3(1.,.8,.625),dot(alb,vec3(.25,.625,.125))*vec3(1.1875,1.15625,1.125),sat(gesso+g.r+asse-.875)); // (cedar: brown where it keeps dry, silver where sun and rain come)
      alb*=1.-min(.625,v*(.25+.75*aperto)*dot(vec3(basso*min(1.,1.5-.6875*v),.6875*smoothstep(.4375,.75,riv.g)*(1.-smoothstep(0.,16.*riv.r*riv.r,giu)),sporco),vec3(.25,.25,.75)+.375*chiaro))*mix(vec3(.9375,1.,1.0625),vec3(1.0625,.9375,1.125),sat(-n.z)); // (green on the north side)
      if(code+step(Ct.a,.5)<.5){
        if(range<38.){ // where the paint has let go, from the foot of a board upwards: grey wood
          vec2 q=vec2(U.x*16.+asse*91.,corso*6.),c=floor(q);q-=c;
          float x=mix(mix(hash21(c),hash21(c+vec2(1.,0.)),q.x),mix(hash21(c+vec2(0.,1.)),hash21(c+1.),q.x),q.y);
          alb=mix(alb,vec3(.2,.19,.17)*solco*(.75+.5*riv.a),(1.-smoothstep(24.,38.,range))*smoothstep(0.,.03125+8.*fu.x,x+.5*(riv.r+g.a)+v*(.5625+.25*(basso+sporco))-.25*smoothstep(0.,.03125,giunto)-1.875-.75*fract(corso)+.125*aperto));}
        alb=mix(alb,nuova,step(.975,asse)*.875);
      }
      if(v>1.)alb=mix(alb,vec3(.3,.14,.06),.5*aperto*(1.-smoothstep(0.,.0625+.03125*giu,abs(fract(U.x*.16+seed*.37)-.5)*6.25+.125*riv.b))*(1.-smoothstep(.5,3.,giu+riv.r))); // (rust from a joint of the gutter)
      alb*=mix(vec3(1.),vec3(.55,.5,.42),.75*(1.-smoothstep(0.,.25+.5*riv.b,above)));
      ao*=mix(.625,1.,smoothstep(0.,1.25,giu))*(1.-.25*corno*(1.-smoothstep(0.,.25,below)))*mix(.7,1.,smoothstep(0.,.9,above));}
    alb*=.88+.24*g.g;
  }else if(code<32.5){alb=dipinto(stinto(tint,.04),above,below,seed,fu,ao)*(.95+.1*g.g);if(seed==248.)ao*=.55+.45*smoothstep(0.,.8,dot(n,v));}
  else if(abs(code-33.)<.5){
    alb=tint;float st=mod(seed,8.),telaio=1.-dentro(U,vec2(.055),sz-.055,fu);
    if(abs(seed-13.)<.5){vec2 c=max(vec2(1.),floor(sz/vec2(.44,.5)+.5)),e=U/sz*c,w=.022*c/sz,f=fu*c/sz;telaio=max(telaio,max(riga(e.x,w.x,f.x),riga(e.y,w.y,f.y)));}
    else if(st<3.5){float k=2.+step(1.5,st);telaio=max(telaio,tratto(U.y-sz.y*.5,.03,fu.y));if(st>.5)telaio=max(telaio,riga(U.x/sz.x*k,.014*k/sz.x,fu.x/sz.x*k));if(min(st-1.5,sz.y-.9)>0.)telaio=max(telaio,(1.-.4*smoothstep(.008,.025,fu.y))*riga(U.y/sz.y*4.,.056/sz.y,fu.y/sz.y*4.));}
    else if(st<4.5)telaio=max(telaio,tratto(U.x-sz.x*.5,.03,fu.x));
    glass=1.-telaio;
  }else if(abs(code-34.)<.5){
    float st=mod(seed,8.);alb=stinto(tint,.04+.2*sat(n.z))*(.9+.12*g.g);
    if(st<1.5){vec2 f=fract(vec2(U.x/sz.x*2.,U.y/sz.y*3.));alb*=1.-.2*(1.-dentro(f,vec2(.14),vec2(.86),fu/sz*vec2(2.,3.)));if(st>.5)glass=dentro(U,vec2(.15,sz.y*.55),sz-.15,fu);}
    else alb*=1.-.35*riga(U.y/.55,.03,fu.y/.55);
    if(st>3.5)glass=dentro(U,vec2(.2,sz.y*.55),vec2(sz.x-.2,sz.y*.55+.5),fu);
  }else if(code<35.5)alb=stinto(tint,.06+.2*sat(n.z*.8+.2))*mix(1.,mix(.62+.38*smoothstep(0.,.7,fract(U.y/.045)),.86,smoothstep(.2,.6,fu.y/.045)),box2(U,vec2(.05),sz-.05));
  else if(code<36.5){ // the skirt of a porch, crossed laths; seed 1: the fins of a machine
    vec2 q=vec2(U.x+U.y,U.x-U.y)/.11,fw=(abs(vec2(dUx.x+dUx.y,dUx.x-dUx.y))+abs(vec2(dUy.x+dUy.y,dUy.x-dUy.y)))/.11,e=1.-smoothstep(.18-fw*.5,.18+fw*.5+.01,abs(fract(q)-.5));
    alb=mix(vec3(.012),tint,mix(mix(max(e.x,e.y),.59,smoothstep(.14,.42,max(fw.x,fw.y))),.62,step(.5,seed)));}
  else if(code<37.5)alb=mix(tint,s.rgb,s.a);


  else if(code<38.5)alb=mix(vec3(.4,.29,.17)*(.6+.8*g.g),vec3(.12,.09,.06),step(.5,n.y));
  else if(code<40.5){
    vec4 w=texture2D(fields,P.xz*.83),w2=texture2D(fields,P.xz*3.1+.3);bool tar=code>39.5;
    float ct=step(39.5,code),fitto=27.+53.*ct,px=fp.x+fp.z,k=1.-smoothstep(.5,1.4,px*fitto),h=hash21(floor(mod(P.xz,64.)*fitto)),e=9.,k2=1.-smoothstep(.5,1.4,px*(13.+18.*ct)),terra=0.;
    alb=tar?mix(vec3(.15,.148,.145)*(.78+.3*w.r)*(.85+.3*w2.g)*(.8+.3*g.b)*mix(1.,.7+.6*h,k)*mix(1.,.8+.4*hash21(floor(mod(P.xz,64.)*31.)+5.),k2),vec3(.33,.32,.3),step(.9,h)*k*.6)
      :vec3(.272,.268,.252)*(.66+.62*g.g)*(.78+.44*w2.r)*mix(1.,.55+.9*h,k)*mix(1.,.78+.44*hash21(floor(mod(P.xz,64.)*13.)+5.),k2);
    if(Ct.a>.5){ // (U.x: metres to its edge, I.z: half its width, 255 a lot)
      e=U.x;alb*=tint*1.7;float verde=1.-smoothstep(-.02,.2+px,e-.3*w.r-.18*g.g+.12);
      if(I.z>254.5){float orlo_=1.-smoothstep(-.05,.05+px,e-.3-.4*(w.r-.5)-.24*(g.g-.5));if(tar)alb=mix(alb*1.06,vec3(.272,.268,.252)*(.55+.8*w.g),orlo_);verde=1.-smoothstep(-.02,.13+px,e-.24*w.r);}
      else if(I.z+99.*ct<40.)terra=(1.-smoothstep(.1,.42,I.z*.05-e+.45*(w.g-.5)))*smoothstep(.36,.6,g.r)*(1.-smoothstep(.55,.8,w2.r))*.75;
      alb=mix(alb,mix(vec3(.075,.068,.034),vec3(.125,.094,.056),w.b)*(.5+1.1*w2.g),terra);
      alb=mix(alb,mix(vec3(.066,.08,.026),vec3(.17,.13,.065),smoothstep(.3,.7,w.b))*(.6+.75*w.g),verde);
    }
    strame=.035+.28*smoothstep(.52,.8,g.b)+.34*(1.-smoothstep(.1,1.,e));
  }
  else if(code<41.5){metal=.3;lucido=.6;}
  else if(code<42.5)alb=mix(tint,vec3(.75,.73,.68),sat((.25-abs(fract(U.x/.5-.25)-.5))/(fu.x/.5+1e-4)+.5)*step(.5,seed));
  else if(code<43.5){alb=vec3(.6,.55,.45);glow=vec3(1.,.7,.4)*sera*2.;}
  else if(code<44.5)alb*=.75+.4*g.r;
  else if(code<45.5){ // stripes and stars averaged over the pixel: cut hard they glimmered more than anything else in a village
    vec2 q=U/vec2(1.52,.8),f=fu/vec2(1.52,.8)+1e-4;float can=sat((.4-q.x)/f.x+.5)*sat((q.y-.4615)/f.y+.5),st=mix(sat((.25-abs(fract(q.y*6.5-.25)-.5))/(f.y*6.5)+.5),.5,smoothstep(.35,.9,f.y*6.5));
    // (fifty stars with five points, in rows of six and five)
    vec2 sk=vec2(q.x*30.,(q.y-.4615)*18.57),sc=floor(vec2(sk.x+sk.y,sk.x-sk.y)*.5+.5),sp=vec2(sc.x+sc.y,sc.x-sc.y),sg=(sk-sp)*vec2(1.176,1.);
    float px=max(f.x*35.3,f.y*18.57),sw=abs(mod(atan(sg.x,sg.y)+.6283,1.2566)-.6283),stella=mix(sat((.177-length(sg)*(.309*cos(sw)+.951*sin(sw)))/px+.5)*step(abs(sp.x-6.),5.5)*step(abs(sp.y-5.),4.5),.126,smoothstep(.45,1.3,px));
    alb=mix(mix(vec3(.5,.04,.05),vec3(.72,.71,.68),st),vec3(.04,.06,.2)+vec3(.68,.65,.48)*stella,can)*(.75+.35*(sin(U.x*7.-clock*2.3+seed)*.5+.5));}
  else if(code<46.5)alb*=(1.-.3*sq(abs(fract(U.x)-.5)*2.))*mix(.7,1.,smoothstep(0.,.3,U.y));
  else if(code<47.5)alb*=(.5+g.g)*.9;
  else if(code<48.5){float D=smoothstep(.15,.7,dusk),c=step(.5,seed);alb=mix(vec3(.015),s.rgb*.9,c);glow=s.rgb*s.a*mix(.35+3.5*D,.5*D,c);}
  else if(code<49.5){alb=mix(vec3(.1),vec3(.42,.5,.58),step(.25,snowCover));glow=bounce*.95*step(snowCover,.25);}
  else if(code<51.5)alb*=.65+.6*g.r;
  else if(code<52.5)alb*=1.-.3*riga(U.x/.166,.04,fu.x/.166);
  else if(code<53.5){if(seed<199.)alb*=(.8+.4*g.g)*(1.-.45*riga(U.y/.27,.08,fu.y/.27));}
  else if(code<54.5)alb*=1.-.25*riga(U.y/.16,.06,fu.y/.16);
  else if(code<55.5){ // the inside of a bush: shade behind the sprays of real-siepi.js and single leaves in it (it was one flat green, three times as light as in the full game); past their distance it stands for the whole of it
    vec4 w=texture2D(fields,U*.9+seed*.13);vec2 q=U*vec2(24.,31.)+w.gb*3.;float k=smoothstep(45.,85.,range),lf=hash21(floor(q)+seed);lf=mix(lf*lf,.33,smoothstep(.5,1.6,fu.x*24.+fu.y*31.));
    if(seed>229.5)alb*=.55+.6*g.g;else{alb*=mix(.16+.95*lf,.72,k)*(.55+.9*w.g);ao*=mix(.62,.88,k);}}
  else if(code<56.5){ // chrysanthemums: heads of three centimetres edge to edge on the dome that U unrolls, each its own shade; leaves low down (cut out of a grid in space they looked like a woven basket)
#ifdef RICCO
    vec2 q=U*45.,c=floor(q),f=q-c,o=vec2(0.);float b=9.,id=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 e=vec2(i,j);float a=hash21(mod(c+e,211.)+seed);vec2 s=e+.5+.75*(vec2(a,fract(a*57.3))-.5)-f;float d=dot(s,s);if(d<b){b=d;id=a;o=s;}}
    float d=sqrt(b),k=1.-smoothstep(.7,2.2,(fu.x+fu.y)*45.),cop=smoothstep(-.5,.1,n.y+.5*(fract(id*7.3)-.5)),giro=atan(o.y,o.x),pet=.5+.5*cos(giro*15.+id*40.),pe2=.5+.5*cos(giro*10.+id*70.),fila=smoothstep(.23,.3,d+.05*pe2),petali=smoothstep(.68,.56,d+.12*(1.-pet));
    vec3 fo=vec3(.034,.058,.02)*(.6+.8*fract(id*3.1)),fi=tint*mix(.72,1.22,fract(id*17.))*mix(mix(.5,1.12,smoothstep(.03,.22,d))*(.62+.38*pe2),mix(.34,1.12,smoothstep(.25,.5,d))*(.5+.5*pet),fila);
    fi=mix(fi,vec3(.3,.17,.02),smoothstep(.1,.04,d)*.7);fo*=mix(.45,1.5,step(.62,fract(id*9.1)));
    alb=mix(mix(fo,tint*.62,cop),mix(fo*.8,mix(fo,fi,cop),petali),k);
    ao*=mix(1.,mix(.75,1.,petali),k)*mix(.5,1.,smoothstep(-.7,.4,n.y));piega=(vec3(fract(id*3.7),fract(id*5.1),fract(id*9.3))-.5)*.8*k;
#else
    vec3 q=mod(P,64.)*29.,c=floor(q),f=q-c-.5;float a=hash21(c.xz+c.y*7.+seed),b=hash21(c.zy+c.x*5.+31.7),d=length(f+.3*vec3(a-.5,0.,b-.5)),k=1.-smoothstep(.5,1.4,dot(fp,vec3(26.))),cop=smoothstep(-.6,0.,n.y+.5*(b-.5));
    vec3 fo=vec3(.034,.058,.02)*(.6+.8*b);
    alb=mix(mix(fo,tint*.62,cop),mix(mix(fo,tint*.4,.6*cop),mix(fo,tint*mix(.66,1.22,a)*mix(.6,1.1,smoothstep(.04,.3,d)),cop),smoothstep(.62,.42,d)),k);ao*=mix(.5,1.,smoothstep(-.7,.4,n.y));
#endif
  }
  else if(code<57.5){
    vec4 a=texture2D(fields,U*.37+.2),b=texture2D(fields,U*4.7),d=texture2D(fields,U*1.31+.4);
    vec2 z=vec2(.205,.104),px=fu+1e-4,q=(U+.022*(a.rb-.5)+.005*(d.gb-.5))/z;float r=floor(q.y);q.x+=.5*mod(r,2.);vec2 c=mod(vec2(floor(q.x),r),97.),e=(.5-abs(fract(q)-.5))*z;
    float h=hash21(c+3.7),w=hash21(c+51.3),fine=1.-smoothstep(.35,1.2,px.y/z.y),largo=.0018+.0045*w*h+.0015*b.a;
    vec2 J=(1.-smoothstep(vec2(largo),vec2(largo*1.5+.0015)+px,e))*min(vec2(1.),.012/px);
    float riva=1.-smoothstep(-.62,-.35,U.y),logora=smoothstep(.35,.65,a.r*.6+d.a*.4+.1*(w-.5)*fine),sabbia=smoothstep(.4,.7,d.b*.45+a.b*.35+.3*riva),bordo=(1.-smoothstep(0.,.022,min(e.x,e.y)))*fine;
    alb=tint*mix(vec3(.66,.66,.7),vec3(1.32,1.24,1.18),mix(.5,h,fine))*(.72+.56*b.r)*(.85+.3*a.r);
    alb=mix(alb,mix(vec3(.2,.105,.066),vec3(.075,.045,.036),step(.5,w)),.75*(step(.84,w)+step(w,.11))*fine);
    alb=mix(alb,mix(vec3(dot(alb,vec3(.3,.59,.11))),vec3(.152,.123,.098),.5)*(.8+.4*b.g),.33+.37*logora)*(1.-.22*bordo);
    alb=mix(alb,mix(mix(vec3(.26,.235,.195),vec3(.05,.043,.034),smoothstep(.35,.6,a.a)),vec3(.035,.052,.017),smoothstep(.57,.68,a.g))*(.7+.6*b.a),max(mix(.05,J.x,fine),J.y)*.88);
    alb=mix(alb,mix(vec3(.15,.128,.1),vec3(.195,.175,.145),b.g),sabbia*(.3+.3*riva)*(.6+.8*b.b))*(1.-.5*smoothstep(.46,.68,.6*d.g+.32*a.b+.16*riva)); // (soot: what a hundred cars a day leave along the kerb, and trodden patches)
    ao*=1.-.3*max(J.x,J.y)*fine;piega=(vec3(hash21(c+9.1)-.5,0.,hash21(c+23.9)-.5)*(.1+.18*step(.86,h))+vec3(b.r-.5,0.,b.b-.5)*.14)*fine;strame=.04+.2*smoothstep(.55,.8,g.b)+.1*riva;
  }
  else if(code<58.5){ // a utility pole, one weathered log: U.x metres round it (its bottom 1.04 m), U.y metres up from 40 cm below the ground; its crossarm (paint 1): U.x along the grain
    bool arm=Ct.a>.5;vec2 q=U,f=fu;if(arm){q=U.yx+vec2(0.,3.);f=fu.yx;}
    vec4 a=texture2D(fields,vec2(q.x*1.7,q.y*.09)+seed*.37),b=texture2D(fields,vec2(q.x*6.1,q.y*.37)+seed*.23);
    // paler and greyer where the weather comes from, darker and a little green at the foot
    float ovest=smoothstep(-.5,.9,dot(n.xz,vec2(-.887,-.462))+.6*(a.b-.5)),piede=1.-smoothstep(.35,1.5,q.y+.8*(a.b-.5)),crepa=0.;if(arm){ovest=.5;piede=0.;}
    float fil=texture2D(fields,vec2(q.x*19.,q.y*.7)+seed*.41).r,fino=texture2D(fields,vec2(q.x*11.,q.y*2.3)+seed*.29).g;
    alb=tint*(.3+.7*a.r+.6*b.g)*(.72+.56*fil)*(.7+.6*fino);alb*=mix(vec3(1.),vec3(1.11,.97,.83),smoothstep(.4,.64,a.a));alb=mix(alb,vec3(dot(alb,vec3(.3,.59,.11)))*vec3(1.24,1.21,1.16),.65*ovest);
    alb=mix(alb*(1.-.45*piede),vec3(.05,.058,.032),piede*.5*smoothstep(.42,.62,b.b));
    // drying cracks, long and fine, each with a length of its own
    for(int i=0;i<2;i++){
      float e=float(i),w=.0864-.05184*e,x=q.x/w+.3*(a.g-.5)+.37*e,c=floor(x),y=q.y*(.23+.32*e)+7.*hash21(vec2(c,seed+e)),h=hash21(vec2(c*1.7+floor(y)*3.1,seed+11.*e)),l=fract(y)-.5,L=.12+.36*fract(h*7.3);
      float m=(.0034-.0019*e)*sqrt(max(0.,1.-l*l/(L*L)))*step(.3,h),d=(fract(x)-.5-.5*(fract(h*3.7)-.5))*w;
      crepa=max(crepa,clamp((min(d+.5*f.x,m)-max(d-.5*f.x,-m))/f.x,0.,1.)*step(1e-5,m));
    }
    alb*=1.-.8*crepa;
    if(max(max(2.*Ct.a,200.*f.x),abs(q.y-1.9)/.7)<1.){ // the heads of old nails and staples at breast height, each with its rust below it
      vec2 z=q/vec2(.0519,.07),i=floor(z),d=(fract(z)-.5-vec2(.5,.3)*(vec2(hash21(i+seed),hash21(i+seed+7.))-.5))*vec2(.0519,.07);float h=hash21(i+seed+3.);
      float testa=step(.9,h)*smoothstep(.0035+f.x,.0025,length(d)),riga_=step(.9,h)*step(d.y,0.)*smoothstep(-.03,0.,d.y)*smoothstep(.003+f.x,.001,abs(d.x));
      alb=mix(alb,vec3(.11,.045,.02),max(testa*.85,riga_*.35));
    }
    if(fract(seed*.137)+step(.5,Ct.a)<.45){ // the ground wire: under a grey moulding as high as a hand reaches, bare copper above it
      float d=abs(mod(q.x-1.04*fract(seed*.371)+.52,1.04)-.52),alto=step(2.7,q.y),w=mix(.021,.0045,alto),m=clamp((w-d)/f.x+.5,0.,1.),bordo=clamp((w+.006-d)/f.x+.5,0.,1.);
      alb*=1.-.6*(bordo-m)*(1.-alto);alb=mix(alb,mix(vec3(.3,.31,.31)*(.8+.4*b.r)*(1.-.35*smoothstep(.3,1.,d/w)),vec3(.09,.105,.085),alto),m);crepa*=1.-m;
    }
    // round in the shade too: past the light that comes along the road its sides look into the wood
    if(!arm)ao*=.5+.5*smoothstep(0.,.8,dot(n,v));ao*=1.-.35*piede*piede;alb*=1.-.4*max(rain,.7*damp)*(1.-snowCover)*(.6+.8*a.g);
  }
  else if(code<59.5){ // enamelled metal, or bare metal (paint flag); I.z: how worn it is here. Chips with a halo of rust, runs below them, chalk on what faces the sky; its gloss at the end (lucido)
    float w=I.z*.00392,eta=fract(seed*.1373),ferro=step(.5,Ct.a);vec2 q=U+seed*vec2(.173,.071),k=N.xz*inversesqrt(dot(N.xz,N.xz)+1e-4);
    vec4 a=texture2D(fields,q*(1.2+1.9*eta)),b=texture2D(fields,q*8.3+.3);float corre=texture2D(fields,vec2((P.x*k.y-P.z*k.x)*4.7,P.y*.31)+seed*.19).g;
    float px=.012+.5*min(1.,(fu.x+fu.y)*8.),t=w*1.15+a.g*.6+b.r*.4-1.07,scaglia=smoothstep(-px,px,t),filo=smoothstep(-.055,-.012,t)*(1.-scaglia)*(1.-ferro)*(1.-smoothstep(.03,.11,px)),alone=smoothstep(-.13,.04,t),giu=smoothstep(.5,.72,corre)*w,terra=(1.-smoothstep(0.,.34,above+.3*(a.b-.5)))*.6;
    alb=mix(stinto(tint,.03+.22*eta*(.4+.6*up))*(.9+.16*a.r+.06*b.g),mix(tint,vec3(dot(tint,vec3(.333)))*1.15,.5*smoothstep(.45,.65,a.b))*(.7+.4*b.g)*(.88+.24*a.r),ferro);
    alb=mix(alb,alb*vec3(.72,.5,.34),.7*max(.45*alone*(1.-scaglia),giu));alb=mix(alb,vec3(.5,.47,.41),.7*filo);alb=mix(alb,mix(vec3(.2,.07,.022),vec3(.075,.03,.016),b.b),.93*scaglia);alb=mix(alb,alb*.45+vec3(.03,.025,.018),terra);
    ao*=mix(.72,1.,smoothstep(0.,.5,above));zinco=ferro*(1.-scaglia);liscio=mix(mix(.006,.022,eta*(.3+.7*up)),.035,ferro);lucido=(1.-scaglia)*(1.-.75*terra);piega=(a.rgb-.5)*.03+(b.rgb-.5)*.3*alone;
  }
#endif
  // under a porch roof (real-buildings.js, ombreggia): less sky, no snow, hardly wet
  float riparo=max(0.,min(Ct.a,1.-Ct.a)*2.318-.0137);ao*=1.-.7*riparo;
#ifndef VETRINA
  if(strame*step(range,60.)>0.){vec2 o=P.xz;float z=fp.x+fp.z;if(n.y<.93){o=U*vec2(1.,1.8);z=fu.x+1.8*fu.y;strame*=.6;}foglie(o,z/.14,strame,alb);} // (on a slope they lie flat between the courses: seen from the street small dashes, not stars)
#endif
  // What lies flat stays as wet after the rain as the road beside it, and drinks more of it than a wall (platz.js).
  float loose=step(abs(code-39.),.5),piano=smoothstep(.93,.985,n.y)*max(step(code,31.5),max(step(abs(code-39.5),.6),step(abs(code-57.),.5))),wet=max(max(rain,.6*mistLift),.95*smoothstep(.3,.9,damp)*(1.-snowCover)*piano)*(1.-min(1.,3.*riparo));
  vec3 nr=normalize(n+piega),fresca=vec3(.785,.85,.935);float snow=snowCover*max(smoothstep(.2,.5,n.y),smoothstep(6.,3.,orlo));
  if(code==55.)snow=snowCover*smoothstep(-.1,.14,n.y-.62+2.2*(texture2D(fields,vec2(P.x+.6*P.y,P.z-.7*P.y)*.8).g-.5)); // (the inside of a bush, flat faces in rings: it lies in patches, not down to the edge of a ring)
  if(min(code-40.,abs(code-55.5)-2.6)<.5)alb*=mix(1.-.36*wet*mix(.4,1.,up),mix(1.,.42,wet*(.75+.5*(g.g-.5))*mix(1.,.55,loose)*(1.-.2*step(code,31.5))),piano);
#ifndef VETRINA
  if(snowCover*step(glass,.5)>.01){
    vec4 d=texture2D(fields,P.xz*.19+.3);
    if(abs(code-8.5)<step(n.y,.97)){ // sheet metal lets it go in strips, from the eave upwards
      float s=U.x/1.7+.5*(d.r-.5),id=hash21(vec2(floor(s),seed+9.)),e=min(fract(s),1.-fract(s));
      snow*=1.-smoothstep(.25,-.25,U.y-9.*max(0.,id-.58)+1.2*(d.g-.5))*step(.58,id)*smoothstep(.02,.1,e);
    }
    if(max(max(2.*abs(n.y),range/160.),2.*min(min(code-31.,abs(code-38.)),min(abs(code-53.),abs(code-58.))))<1.){ // driven against the windward walls, and heaped along their foot
      float zolle=.5*texture2D(fields,U*.43+seed*.1).g+.32*texture2D(fields,U*1.9).r+.18*g.b,liscio=step(min(code-2.,abs(code-5.)),.5);
      snow=max(snow,snowCover*max(.88*smoothstep(.4,.95,dot(n.xz,vec2(-.887,-.462)))*smoothstep(0.,.09,zolle-mix(.565,.67,liscio)+mix(.1,.16,liscio)*(1.-smoothstep(0.,2.,above))),1.-smoothstep(.05,.3,above+.5*(zolle-.5))));
    }
    if(piano*step(98.,orlo)*max(step(abs(code-13.),.5),step(38.5,code))>.5){ // walks, drives and lots are swept, trodden and driven thin: greyer, the wet ground coming through
      float w=texture2D(fields,P.xz*.061+.13).g*.46+texture2D(fields,mat2(.8,-.6,.6,.8)*P.xz*.173+.4).r*.34+texture2D(fields,mat2(.28,.96,-.96,.28)*P.xz*.67+.7).b*.2,worn=smoothstep(.49,.62,w);
      fresca*=1.-.26*smoothstep(.33,.53,w);alb*=1.-.35*worn;snow*=1.-.86*worn;
    }
    nr=normalize(n+piega*(1.-snow)+vec3(d.r-.5,0.,d.b-.5)*.3*snow);
  }
#endif
  alb=mix(alb,fresca,snow*(1.-glass)*(1.-min(1.,3.*riparo)));
  shadeLite=true;
  bool telo=code==45.; // (a flag swings through the place where its shadow was drawn, half of it stood in the dark; and the sun shines through the cloth)
  float sh=surfaceLight(P+sun*(.4*float(telo)),n),luce=max(dot(nr,sun),-.45*float(telo)*dot(nr,sun))*sh;vec3 amb=ambientLight(nr,P),R=reflect(-v,n);
  vec3 cielo=fogTint(normalize(vec3(R.x,max(R.y,.02),R.z)))*mix(.5,1.05,smoothstep(-.05,.25,R.y));
  vec3 col=alb*(amb*ao+keyLight*luce);
  if(glass>.01){
    vec2 cella=floor((P.xz-U.x*vec2(-n.z,n.x))*.7+.5)+floor((P.y-U.y)/2.)*7.;float h=hash21(cella+3.1),h2=hash21(cella+9.3);
    // By day a window is a dark mirror of what stands over the road, broken from sash to sash, for no two lie in quite the same plane: out of the cube
    // round the car, aimed from where its face was taken at what the ray meets 28 metres on.
    float h3=fract(h*57.3+h2*91.7),su=step(sz.y*.5,U.y)-.5,px=max(fu.x,fu.y),fine=1.-smoothstep(.04,.14,px);
    vec3 tg=vec3(-n.z,0.,n.x),gn=n+tg*((h-.5)*.014+su*(h3-.5)*.018)+vec3(0.,(h2-.5)*.014+su*(h-.5)*.018,0.),S,fuori;
    vec2 onda=fine*.0018*(texture2D(fields,U*.55+h*7.).rg-.5);gn=normalize(gn+tg*onda.x+vec3(0.,onda.y,0.));S=reflect(-v,gn);
    fuori=mix(vec3(.11,.06,.025)*(amb*.6+keyLight*.15),cielo*mix(1.,.5,sat(forest)),smoothstep(0.,.1,S.y-.02-.14*h+.08*g.r));
    if(passId<1.5)fuori=mix(intorno(S,28.,clamp(log2(px*(1.+28./max(range,1.))*6.),2.6,5.)),fuori,.35);
    float fr=.11+.89*pow(1.-sat(dot(v,gn)),4.),acceso=max(max(step(.5,Ct.a),step(Ct.a,.002)*step(.6,h))*sera,.14*(1.-sera)*step(.9,fract(h*31.7+h2*17.3))); // (a few lamps burn by day)
    // (a sunlit house front filled whole panes with one flat tan: seen straight on it is held back)
    fuori*=1.-.6*(1.-fr)*(1.-smoothstep(.68,.95,fuori.b/max(max(fuori.r,fuori.g),.001)))*smoothstep(.35,.9,dot(fuori,vec3(.2126,.7152,.0722)));
    vec2 E=-vec2(dot(v,tg),v.y)/max(.2,dot(v,n));vec3 stanza,lume=mix(vec3(1.,.5,.18),vec3(1.,.76,.46),h3);
    if(abs(mod(seed,16.)-6.)<1.5){
#ifdef RICCO
      // A shop: one room behind its whole front, with the trade and the display of the full game (vetrina.js); far off its mean.
      float base=mix(max(0.,2.45-sz.y),2.56,step(sz.y,.7)),id=fract(hash21(floor(Ct.rg*99.+.5)+floor(Ct.b*99.+.5)*1.7)+hash21(vec2(floor(dot(P.xz,n.xz)*.5+.25),7.3)));
      // (Near by its panes have a program of their own, for this one had grown longer than any a Mac is known to take; what is far off and small fittings show the mean.)
      stanza=vec3(.2,.16,.12)*(amb*.08+vec3(1.,.8,.55)*(.05+.3*sera));
#ifdef VETRINA
      fine*=1.-smoothstep(85.,118.,range);
      if(fine>0.)stanza=mix(stanza,negozio(vec2(dot(P.xz,tg.xz),U.y+base),E,id,floor(seed/16.),U,sz,base,amb,keyLight*luce,max(sera,.95*rain),max(px,.0004),1./max(range*max(.2,dot(v,n)),1.)),fine);
#endif
#else
      // A shop: goods on shelves along its back wall, two and a half metres in, and what stands in the window itself. One room behind the whole front.
      float piano_=sz.y<.7?2.56:max(0.,2.45-sz.y);vec2 q=vec2(dot(P.xz,tg.xz),U.y)+E*2.5,a=vec2(dot(P.xz,tg.xz),U.y)+E*.35;q.y+=piano_;
      vec2 c=q/vec2(.17,.4),i=floor(c),f=c-i,b=floor(vec2(a.x/.34,0.));float k=hash21(i),lontano=smoothstep(.25,.9,px*(1.+2.5/max(range,1.))/.17),qui=step(0.,q.y)*step(q.y,2.4);
      float al=.32+.5*fract(k*7.3);vec3 cosa=merce(k)*(.72+.34*f.y/al);cosa=mix(cosa,vec3(.46,.43,.36),box2(vec2(f.x,f.y/al),vec2(.3,.36),vec2(.8,.78))*step(.42,fract(k*13.7))*.8*(1.-lontano));
      vec3 parete=mix(vec3(.17,.13,.095),cosa,mix(step(.1,f.x)*step(f.y,al)*step(.12,k),.55,lontano));
      parete=mix(q.y<0.?vec3(.13,.1,.075):vec3(.2,.19,.17),mix(parete,vec3(.1,.065,.04),step(.93,f.y)*(1.-lontano)),qui);
      stanza=parete*(amb*.08+vec3(1.,.84,.62)*(.17+.45*sera)*(.6+.5*smoothstep(0.,2.4,q.y)));
      float m=hash21(b+seed),alto=.1+.42*fract(m*9.1);
      stanza=mix(stanza,merce(fract(m*5.7))*(.75+.25*step(.06,fract(a.y/.14)))*(amb*.22+keyLight*luce*.2+vec3(1.,.8,.55)*.4*sera),step(.35,m)*step(abs(fract(a.x/.34)-.5),.2+.25*fract(m*3.3))*step(a.y,alto)*step(0.,a.y)*step(.7,sz.y));
#endif
    }
#ifndef VETRINA
    else{
      // Behind it a dim room; close to the pane, every window by its own lot, curtains at the sides, a blind part-way down, a half curtain, a net.
      float solo=step(max(seed-12.,code-33.),.5),giu=sz.y*(.14+.62*h3),bordo=min(U.x,sz.x-U.x);
      float lati=step(.26,h2)*step(h2,.5)*step(bordo,sz.x*(.15+.15*h3)*mix(.6,1.2,smoothstep(0.,.45,abs(U.y/sz.y-.38)))),scuro=step(.5,h2)*step(h2,.86)*step(sz.y-U.y,giu),velo=solo*max(max(lati,scuro),max(step(.86,h2)*step(h2,.93)*step(U.y,sz.y*.47),.6*step(.93,h2)));
      vec3 stoffa=mix(mix(mix(vec3(.7,.67,.58),vec3(.46,.34,.24),step(.55,h)),vec3(.27,.12,.09),step(.8,h)),mix(mix(vec3(.7,.69,.65),vec3(.66,.6,.47),step(.72,h2)),vec3(.74,.73,.69),step(.86,h2)),step(.5,h2));
      if(abs(h2-.61)<.11)stoffa*=mix(.86,.62+.38*step(.3,fract(U.y/.05)),1.-smoothstep(.2,.6,fu.y/.05));else if(abs(h2-.79)>.07)stoffa*=mix(.76,.76+.24*sin(U.x*52.),1.-smoothstep(.02,.055,fu.x));
      vec2 lq=U+E*1.8-vec2(sz.x*(.15+.7*h3),.5+.25*h);
      stanza=vec3(.2,.16,.12)*amb*.09+lume*acceso*(.14+.5/(.6+2.2*dot(lq,lq)));
#ifdef RICCO
      if(solo*fine*(1.-velo)>0.){
        // A room, a box seen through the opening: papered walls with a picture, floor and ceiling, something dark to sit on. Daylight dies a few steps behind
        // the pane; where the sun gets in it lays the window's bright picture on floor and wall; a lamp on the table or under the ceiling. (As in the full game.)
        vec2 e=mix(max(E,1e-4),min(E,-1e-4),step(E,vec2(0.)));float fondo=2.7+1.5*h3,largo=max(2.6,sz.x*2.)+1.4*h,xl=sz.x*.5-largo*(.3+.4*h2),yc=sz.y+.4;
        vec2 tw=(mix(vec2(xl,-.8),vec2(xl+largo,yc),step(0.,e))-U)/e;float tz=min(fondo,min(tw.x,tw.y)),dietro=step(fondo-.001,tz);vec3 p=vec3(U+e*tz,tz);
        vec3 roba=mix(mix(mix(mix(vec3(.6,.54,.42),vec3(.42,.48,.4),step(.3,h)),vec3(.54,.41,.35),step(.55,h)),vec3(.58,.58,.55),step(.75,h))*mix(.8,1.,dietro),mix(vec3(.2,.13,.08),vec3(.7,.68,.63),step(0.,e.y)),step(tw.y,tz+.001));
        vec2 pq=abs(p.xy-vec2(xl+largo*(.25+.5*h3),1.05-.2*h));float quadro=max(pq.x*.8,pq.y);
        roba=mix(roba,mix(vec3(.07,.05,.035),mix(vec3(.36,.33,.25),vec3(.13,.2,.23),h2),step(quadro,.2)),dietro*step(quadro,.25));
        float zs=fondo*.72;vec2 so=U+e*zs;so.x-=xl+largo*(.3+.4*h);
        if(max(max(zs/tz,abs(so.x)/.9),so.y+.9+.22*step(.68,abs(so.x)))<1.){roba=mix(vec3(.2,.12,.08),vec3(.11,.14,.19),h3);p=vec3(U+e*zs,zs);tz=zs;}
        vec3 interno=roba*amb*(.04+.27*exp(-1.25*tz));
        if(luce>.02){vec2 s2=p.xy+vec2(dot(sun,tg),sun.y)*p.z/max(dot(sun,n),.05);interno+=roba*keyLight*(.3-.16*step(fondo-.01,p.z))*sh*box2(s2,vec2(.07),sz-.07);}
        if(acceso>.01){float bassa=step(.3,h2);vec3 La=mix(vec3(xl+largo*.5,yc-.2,fondo*.5),vec3(xl+largo*(.2+.6*h3),.42+.2*h,fondo*.62),bassa),dl=p-La;vec2 lp=U+e*La.z-La.xy;
          interno+=acceso*lume*(.7+.75*h)*(roba*(.1+1.2/(.45+1.1*dot(dl,dl)))+step(La.z,tz+.001)*(mix(step(length(lp*vec2(1.,1.6)),.17),step(abs(lp.y),.13)*step(abs(lp.x),.16-.4*lp.y),bassa)*1.6+.2*exp(-5.*length(lp))));}
        stanza=mix(stanza,interno,fine);
      }
#endif
      stanza=mix(stanza,stoffa*((amb*.4+keyLight*.36*luce)*(.5+.5*smoothstep(0.,.14,min(sz.y-U.y,bordo)))+lume*acceso*.32),velo);
    }
#endif
    col=mix(col,stanza*(1.-fr)+fuori*fr+(amb+keyLight*luce)*(.006+.02*h2*h2)*(.4+1.2*g.g)+keyLight*sh*pow(sat(dot(S,sun)),900.)*8.,glass);
  }else{
    float f5=pow(1.-sat(dot(n,v)),5.);
    col+=cielo*mix(vec3(0.),alb,metal)*.35;
#ifndef VETRINA
    if(lucido>0.){ // the sun's glint and the street: on enamel a skin of glass, on bare metal nearly all there is. (The more a thing curves within a pixel, the wider and paler its glint: dN)
      float va=mix(liscio,.003,.6*wet)+min(.2,.4*dot(dN,dN)),nv=max(.2,dot(nr,v)),nh=sat(dot(nr,normalize(sun+v)));vec3 S=reflect(-v,nr),F0=mix(vec3(.045),alb,zinco),F=(F0+(1.-F0)*f5*mix(.7,.35,smoothstep(.01,.04,va)))*lucido*(1.-snow)*mix(.35,1.,ao);
      vec3 vede=cielo;if(passId<1.5)vede=intorno(S,9.,clamp(8.3+.5*log2(va),3.,7.));
      col=mix(col*(1.-.6*zinco),vede,F)+keyLight*luce*F*min(5.,.25/va)/nv*pow(nh,2./va-2.);
    }
    col=mix(col,cielo,wet*smoothstep(.2,.98,n.y)*(1.-snow)*(.03+.6*f5)*(1.-piano)); // wet roofs shine toward the eye
    float film=wet*piano*(1.-smoothstep(.05,.4,snowCover))*(1.-smoothstep(90.,240.,range));
    if(film>.02){
      // Pavements and lots hold a film of water, and pools where they have settled and lie level: the street stands in them, out of the mirror of the
      // road, looked up at the foot of this point on its plane. (With the sky alone they were white between the dark trees.)
      float bitume=step(38.5,code)*step(code,40.5),calm=1.-smoothstep(0.,.4,rain),wood=sat(max(forest,.7*rainCloud));
      float low=smoothstep(mix(.5,.53,calm)+.1*(1.-bitume),mix(.58,.61,calm)+.1*(1.-bitume),texture2D(fields,P.xz*.083+.2).g*.6+g.r*.3+g.a*.1)*smoothstep(mix(.994,.986,calm),mix(.9988,.996,calm),n.y);
      film*=mix(1.,low,loose);
      vec3 S=vec3(R.x,max(R.y,.02),R.z),seen=vec3(0.);
      float off=dot(mirrorPlane.xyz,P)-mirrorPlane.w;
      vec4 m4=mirrorVP*vec4(P-mirrorPlane.xyz*off,1.);vec2 m=m4.xy/max(m4.w,.01)*.5+.5;
      if(rain*low>.004)m+=(textureLod(fields,P.xz*1.7+clock*vec2(.23,.31),0.).rg-.5)*.012*rain*low;
      float there=step(1e-6,abs(mirrorPlane.w))*smoothstep(0.,.05,min(min(m.x,m.y+.02),min(1.-m.x,1.-m.y)))*(1.-smoothstep(mix(.12,.06,low),mix(.3,.14,low),abs(off)/max(range,3.)));
      if(there<.995){
        if(passId>1.5)seen=mix(fogTint(S)*mix(1.,.45,wood),bounce*mix(1.1,.6,wood),smoothstep(.1,.6,S.y));
        else seen=intorno(S,16.,mix(4.,2.2,low));
      }
      if(there>.005){
        // (one texel of that map is four of the screen, and its finds are grained: in the pools four samples, turned, make it smooth)
        vec2 o=1./vec2(textureSize(mirrorMap,0)),q=clamp(m,.002,.998),a=o*vec2(.6,1.6),b=o*vec2(-1.6,.6);float lod=mix(mix(4.,2.6,bitume),1.,low);vec3 la;
        if(low<.02)la=textureLod(mirrorMap,q,lod).rgb;
        else la=.25*(textureLod(mirrorMap,q+a,lod).rgb+textureLod(mirrorMap,q+b,lod).rgb+textureLod(mirrorMap,q-a,lod).rgb+textureLod(mirrorMap,q-b,lod).rgb);
        seen=mix(seen,la,there);
      }
      col=mix(col*(1.-film*mix(.1,.35,low)),seen,min(.9,film*mix(.045+mix(.3,mix(.7,.45,calm),bitume)*f5,.1+mix(.9,1.35,calm)*f5,low)));
      col+=keyLight*sh*film*(1.-rainCloud)*pow(sat(dot(R,sun)),mix(50.,500.,low))*mix(.12,1.6,low);
    }
#endif
  }
  gl_FragColor=vec4(aerial(col+glow,P),code==32.&&abs(I.w-247.)<.5?.95:1.);
}`

// Shop and building names on painted boards: one 2048 x 64 row each.
export function signAtlas(list){
  if(typeof document==='undefined'||!list.length)return null
  // Rows of 8:1, near the shape of the boards: the letters are as sharp up and
  // down as along. A row is stretched over a board of aspect:1, so all is drawn
  // in the board's own units, 64 high and 64*aspect wide.
  const q=lite&&!lavish?1:2,W=512*q,R=64*q,cv=document.createElement('canvas');cv.width=W;cv.height=R*32
  const g=cv.getContext('2d')
  g.clearRect(0,0,W,R*32)
  list.slice(0,32).forEach(([text,ink,aspect,font],i)=>{
    const w=64*aspect;g.save();g.translate(W/2,(i+.5)*R);g.scale(q*8/aspect,q)
    // a shop's own board: a painted line inside the moulding, letters that stand out of the wood
    if(!font){g.strokeStyle=ink;g.globalAlpha=.7;g.lineWidth=1.6;g.strokeRect(5.5-w/2,-26.5,w-11,53);g.globalAlpha=1;g.shadowColor='rgba(0,0,0,.6)';g.shadowOffsetX=1.3*q;g.shadowOffsetY=1.8*q;g.shadowBlur=1.6*q}
    g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
    g.font=font||'600 37px Georgia, "Times New Roman", serif'
    const k=Math.min(1,w*(font?.86:.84)/g.measureText(text).width)
    g.scale(k,Math.max(k,.82));g.fillText(text,0,2)
    g.restore()
  })
  const t=new T.CanvasTexture(cv)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=lite?lavish?8:2:16;t.flipY=true
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter
  return t
}

// One course at the top of the slate scan is half as bright again as the
// others: every slate roof showed it as a pale stripe each two metres. Its
// rows are levelled in the loaded pixels, before the mipmaps are made. (scan.js: id of a layer, its pictures, points to a side)
function pareggia(id,layer,n){
  if(id!=='roof_slates_03')return
  for(const [d,channels] of [[layer.diff,[0,1,2]],[layer.arm,[0,1]]])if(d)for(const c of channels){
    const row=y=>{let v=0;for(let x=0;x<n;x++)v+=d[(y*n+x)*4+c];return v/n}
    const usual=Array.from({length:n*.85|0},(_,y)=>row(y)).sort((a,b)=>a-b)[n*.42|0]
    for(let y=n*.9|0;y<n;y++){
      const k=usual/Math.max(1,row(y))
      if(Math.abs(k-1)>.05)for(let x=0,o=y*n*4+c;x<n;x++,o+=4)d[o]=Math.min(255,d[o]*k)
    }
  }
}

export function buildingMaterial(u,signs){
  u.windGust??={value:new T.Vector4(.887,.462,3.2,0)}
  u.mirrorPlane??={value:new T.Vector4(0,1,0,0)} // of the mirror image in u.mirrorMap; w 0: none yet
  const set=scanLayers(LAYERS.map(l=>l[0]),1024,false,false,pareggia)
  stampaUniforms(u)
  const uniforms={...u,trapasso,portata,probeAt:riflesso.probeAt,
    bCentro:{value:centro},bMap:{value:set.map},bNor:{value:set.normalMap},bArm:{value:set.armMap},bReady:{value:0},
    bSigns:{value:signs||new T.DataTexture(new Uint8Array(4),1,1)},bProbe:{value:null},
    bTile:{value:LAYERS.map(l=>new T.Vector4(l[1],l[2],l[4]*l[2],l[5]))},
    bPaint:{value:LAYERS.map(l=>new T.Vector4(...l[3],l[4]))}}
  if(!signs)uniforms.bSigns.value.needsUpdate=true
  const material=new T.ShaderMaterial({name:'Real buildings / scanned siding, roofs, masonry',vertexShader:vertex,fragmentShader:lite?corto:fragment,uniforms})
  material.extensions={derivatives:true}
  // A card reserves the most registers a program can ever need for every pixel
  // it draws with it, and the rooms behind the windows need the most: 43 with
  // them, 29 without, 81 with the shops' rooms (fxc). So near by three programs
  // share the work: muri has no glass (walls, roofs, trim, drives), material
  // has it all but the shops' rooms (windows, doors, all that is far off),
  // vetro the shop panes only. Mesh.geometry(true) sorts the faces.
  // (In the light game the short program is all three; where it knows the shops' rooms, on a strong Mac, their panes have it to themselves.)
  const con=(name,D)=>lite&&!(rich&&D==='VETRINA')?material:new T.ShaderMaterial({name,vertexShader:vertex,fragmentShader:lite?corto:fragment,uniforms,defines:{[D]:1}})
  const muri=con('Real buildings / walls and roofs','MURI'),vetro=con('Real buildings / shop windows','VETRINA')
  if(relay&&!lite)for(const m of [material,muri,vetro])m.userData.corta=corto
  const ready=set.ready.then(s=>{
    uniforms.bMap.value=s.map;uniforms.bNor.value=s.normalMap;uniforms.bArm.value=s.armMap
    uniforms.bReady.value=s.map.image.width>1?1:0
    return material
  })
  return {material,muri,vetro,ready}
}
