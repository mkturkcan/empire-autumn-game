// Lieve • the ground and the road of the light game (leggero.js): Low, weak computers, tablets, phones.
// The same rules, tones and markings as pendio.js and surface.js, with a tenth of the work: every pixel reads two or three
// pictures of the ground instead of sixty, and what only shows close by at 4K (parallax, single cracks, normal scans) is left out.
// On the graphics inside a processor the ground took 20 of 100 ms a frame and the road 8.
// Both keep the vertex programs of the full game, so P, N, coord, vTerra, vBlock and paint mean the same here.
import {real,routeName,SPAN} from './route.js'
import {alpineSurface,alpineFar} from './alpine.js'
import {highland} from './crinale.js'
import {altiGLSL,rockMean} from './terreno.js'
import {geo,courseGLSL} from './rilievo.js'
import {bareGLSL} from './pendio.js'
import {pianoGLSL,scarpaGLSL} from './falda.js'
import {joints} from './parete.js'
import {farGroundGLSL} from './monti.js'
import {rich,prati} from './leggero.js'
import {zolleGLSL,footGLSL,crestGLSL,spanGLSL,strataGLSL,straggleGLSL} from './neve.js'
import {fieldGLSL} from './prato.js'
import {ventoGLSL} from './vento.js'
import {pressoGLSL} from './presso.js'

const due=rich&&/[?&]roccia=1/.test(globalThis.location?.search||'') // (the second scan of the rock, not yet seen everywhere)
const v3=a=>`vec3(${a.map(x=>x.toFixed(4)).join(',')})`
// Light and dark body colour of the road's own stone, mineral soil tint (TONE of pendio.js).
const [pale,dark,soilTint]={
  ny23a:[[.15,.16,.176],[.172,.132,.117],[1.12,.86,.72]],
  ny218:[[.345,.325,.305],[.165,.158,.156],[1.,.93,.84]],
  whiteface:[[.385,.399,.41],[.25,.265,.279],[1.1,1.07,1.02]],
  ny86:[[.25,.258,.265],[.115,.122,.13],[1.02,.95,.84]],
  ny73:[[.2,.212,.23],[.09,.098,.11],[1.,.93,.82]],
  ny9n:[[.34,.33,.315],[.2,.195,.19],[1.,.93,.84]]
}[routeName]??[[.34,.33,.31],[.2,.19,.18],[1,.93,.84]]
const lum='vec3(.3,.59,.11)',rust={ny218:1,ny23a:.18,ny9n:.5,ny73:.45,ny86:.4,whiteface:.07}[routeName]??.2,hue=routeName==='whiteface'?.1:.3 // (as in pendio.js)

// (`rich`, a strong Mac: slope and hollows of what lies on top, moss from its scan, leaves that shade one another, grain in the snow. And the bank is laid
// on along its own slope, in the pieces of the full game (pendio.js, falda.js): seen from above, or from the side of a world axis, every leaf and twig of the
// scans was drawn out by a half and one read an even orange. What is steep is broken ground: ribs, stones, moss, earth. Under firs lie needles and twigs)
const posato=/*glsl*/`
vec2 jA,jB,gx,gy;float jM; // (gx, gy: how the place on the bank changes from point to point)
vec4 presa(vec3 q,float k){return textureGrad(groundMap,q,gx*k,gy*k);}
vec2 presaN(vec3 q,float k){return textureGrad(groundNormal,q,gx*k,gy*k).xy*2.-1.;}
// Two shifted copies of a scan, chosen by a slow index, swapped along the higher of the two: nothing comes back every two metres.
vec4 lay(float id,vec2 uv,vec2 dx,vec2 dy){
  if(jM<.02)return textureGrad(groundMap,vec3(uv+jA,id),dx,dy);
  if(jM>.98)return textureGrad(groundMap,vec3(uv+jB,id),dx,dy);
  vec4 a=textureGrad(groundMap,vec3(uv+jA,id),dx,dy),b=textureGrad(groundMap,vec3(uv+jB,id),dx,dy);
  return mix(a,b,sat((jM-.5+.7*(b.a-a.a))*4.+.5));
}
`
const prateria='#define VENTO_PRATO 1\n'+ventoGLSL+fieldGLSL+/*glsl*/`
// The grain of a stand of grass seen from afar: a layer of tufts about as high as they are wide, and what the look meets first is what one sees, tips far out, the hollows between them where one looks
// down. The tufts are always some four points wide, coarser step by step with the distance, one size going over into the next: what is averaged away is paint, what is finer glitters.
float vn1(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
// piano: how flat the look comes in, height gained on a metre of the way (of tufts that stand upright, on a bank as well). x: where it ends, 0 deep, about 1 at the tips, less the mean of that.
vec4 zolla(vec2 q,vec2 v,float piano,float alto,float cella){
  // (the lattice is bent by a noise of three cells, or on a bank its cells stood in rows like the scales of a fish)
  mat2 M=mat2(.29,.957,-.957,.29);vec2 g=M*q/cella,s=M*v;vec4 w=textureLod(fields,g*.043+.31,0.);g+=2.4*(w.rg-.5);
  // From the tips to the ground it is lungo cells of way. Six looks from the top down, never more than a cell apart: a flat one ends near the tips all the same. (Four over the whole height
  // jumped from tuft to tuft, and on a bank that gave streaks a metre long and one point high, like combed hair: ny73 1500, LAND and LOOK.)
  float l=max(.02,length(s)),lungo=clamp(alto,.8*cella,2.4*cella)*l/(piano*cella),dy=1./max(6.,lungo),y=1.,over=1.,met=1.-6.*dy;s*=lungo/l;
  for(int i=0;i<7;i++){
    float d=.2+.8*smoothstep(.1,.7,vn1(g+s*y)+.2*(w.b-.5))-y;
    if(d>=0.){met=y+(i>0?dy*d/(d+over):0.);break;}
    over=-d;y-=dy;
  }
  g+=s*met;return vec4((met-1.)/(6.*dy)+1.-mix(.77,.58,smoothstep(2.,6.3,log2(max(1.,lungo)))),vn1(g*.83+7.3),vn1(g*1.31+19.7),met*lungo*cella/l);
}
// The size for this distance, one going over into the next.
// w: how far before the bare ground the look has met a tuft.
vec4 grumi(vec3 n,vec3 v,float dist,float alto){
  float piatto=max(.05,dot(v,n)),punto=dist*length(dFdx(v)),piano=max(.03,piatto/max(.3,n.y)),l=log2(max(1.,60.*punto*pow(piatto,-.25))),l0=floor(l),lf=smoothstep(.2,.8,l-l0),cella=.05*exp2(l0);
#ifdef SPARSO
  return zolla(P.xz,v.xz,piano,alto,fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso)<lf?2.*cella:cella);
#else
  vec4 z=vec4(0.);for(int i=0;i<2;i++){float w=i==0?1.-lf:lf;if(w>0.)z+=w*zolla(P.xz,v.xz,piano,alto,i==0?cella:2.*cella);}return z;
#endif
}
`
export const terraLieve=alpineSurface+/*glsl*/`
uniform sampler2D schist;
uniform highp sampler2DArray groundMap${rich?',groundNormal':''};
uniform float groundGain[10];
uniform float damp,lakeLevel${rich?',groundReady':''};
uniform vec4 lakeBox;
${prati?'uniform sampler2D fallMap,herbMap,herbFar;\nuniform vec4 mownFrame,herbFrame;\n':''}uniform vec2 canopySample;
uniform float trapasso;
varying vec3 P,N,gaze;
varying vec2 coord;
varying vec4 vTerra;
varying float vBank,vShore;
varying vec2 vBlock;
#define PIEDE 1
`+highland+bareGLSL+(rich?zolleGLSL+(geo.kind===1?courseGLSL:'')+posato+pianoGLSL+scarpaGLSL:'')+(prati?prateria:'')+/*glsl*/`
float giu(float a,float b,float x){return 1.-smoothstep(a,b,x);}
float chiaro(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){
  if(P.y<-1.2)discard;
  vec3 n=normalize(N),V=-gaze;
  float dist=length(V),lat=abs(coord.x),delta=coord.y-odometer,reach=abs(delta)/(delta>0.?terrainReach.x:terrainReach.y);
  if(reach>.68&&smoothstep(.878,.992,reach)>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso))discard;
  vec4 A=texture2D(fields,P.xz*.0113+.31);
  float rade=radente(n,smoothstep(24.,60.,lat)),${rich&&prati?`sh=1.`:`sh=surfaceLight(P,n)*rade`},steep=1.-n.y;vec3 oc=V/dist;
  vec3 c;
  // (a strong Mac has two programs for this, surface.js: DIRETTO without what only mirrors see, RIFLESSO for them alone)
  #ifndef DIRETTO
  #ifndef RIFLESSO
  if(passId>.5)
  #endif
  {
    // in mirrors, water and paint: two tones and the snow. In the road's mirror never from below: a lot a hand higher than the road lay over its own pools like yellow paint
    if(passId<1.1&&dot(n,V)<0.)discard;
    // One look at what lies on the bank, two where rock begins, and as damp as it is: the driver has it before his eyes all the time, in two even tones it was orange paint.
${rich&&prati?'    sh=surfaceLight(P,n)*rade;\n':''}    float own=step(.01,vBlock.x),line=1.-smoothstep(5.5,7.2,lat),rk=mix(max(smoothstep(.36,.62,vTerra.g+.5*(A.b-.5)),smoothstep(.33,.45,steep+.16*(A.r-.5)))*smoothstep(4.9,5.6,lat),1.,own);
    bool wall=steep>.26,est=abs(n.x)>abs(n.z);
    vec3 dX=dFdx(gaze),dY=dFdy(gaze);
    vec2 uv=wall?est?P.zy:P.xy:P.xz,dx=wall?est?dX.zy:dX.xy:dX.xz,dy=wall?est?dY.zy:dY.xy:dY.xz;
    c=vec3(0.);${prati?'float grana=1.;':''}
    // (the far bank of a lake: what the map calls water there has no wood, and lay as a pale beach under the firs; see riva below)
    float wa=vTerra.a,sp=0.;if(abs(P.y-lakeLevel)<14.)if(all(lessThan(abs(P.xz-lakeBox.xy),lakeBox.zw))){vec4 cw=coverAt(P.xz);sp=giu(.03,.22,cw.r+cw.g+cw.b+cw.a)*smoothstep(9.,13.,lat);wa=max(wa,.94*sp);}
    if(rk<.98){
      int id=wa+.5*(A.g-.5)<.5?5:vTerra.b*(1.-own)>.5||steep+.12*(A.b-.5)>.29&&line<.5?2:1;
      vec4 s=textureGrad(groundMap,vec3(uv*.5,float(id)),dx*.5,dy*.5);
      float l=dot(s.rgb,vec3(.3,.59,.11));${prati?'grana=clamp(.25+3.*l,.3,1.7);':''}
      c=id==5?mix(vec3(.28,.24,.125),vec3(.13,.17,.055),.5*smoothstep(.45,.75,A.r))*(.35+2.7*l):
        id==2?s.rgb*groundGain[2]*mix(${v3(soilTint)},vec3(.62,.5,.4),vTerra.a):
        mix(mix(vec3(l),s.rgb,.7)*mix(vec3(.6,.53,.47),vec3(1.12,1.01,.87),smoothstep(.34,.6,A.a)),l*vec3(.88,.72,.52),.78*line)*groundGain[1]*(.7+.6*smoothstep(.2,.75,s.a));
      c*=(.86-.3*sat(vTerra.r*2.-1.)*vTerra.a)*(1.-.4*sp);
    }
    if(rk>.02){
      vec4 s=textureGrad(groundMap,vec3(uv*.27,10.),dx*.27,dy*.27);
      vec3 rc=mix(${v3(dark)},${v3(pale)},sat(.1+.8*A.b))*mix(1.,dot(s.rgb,vec3(.3,.59,.11))/${rockMean[0].toFixed(3)},.8)*mix(vec3(1.),vec3(.82,.76,.62),.75*vTerra.a);
      c=mix(c,rc,rk);
    }
    c*=mix(1.,.56,damp);
    c=mix(c,vec3(.72,.76,.82),snowCover*smoothstep(.5,.75,n.y));
    c*=ambientLight(n,P)+keyLight*(.079+sat(dot(n,sun)))*sh;${prati?`
    // A verge and a lawn have the green and the straw of the blades that stand on them (as below, beyond the single ones). There are none in here, and the bare floor made a brown field of every lawn.
    if(rk<.98&&own<.5&&snowCover<.9){
      vec2 wq=vec2(P.x-herbFrame.x,herbFrame.y-P.z)*herbFrame.z+.5,hq=vec2(P.x-mownFrame.x,mownFrame.y-P.z)*mownFrame.z+.5;float wr=max(abs(wq.x-.5),abs(wq.y-.5)),hr=max(abs(hq.x-.5),abs(hq.y-.5));
      // (how thick it stands the near map knows, also at the edge of the wood; past that the open land and the verge, as below)
      float folto=max(1.-smoothstep(.35,.65,wa+.5*(A.g-.5)),(1.-smoothstep(${(5.9*SPAN).toFixed(2)},${(8.4*SPAN).toFixed(2)},lat+3.4*(A.g-.5)))*(1.-smoothstep(.2,.35,steep)));
      if(hr<.49)folto=mix(smoothstep(.1,.45,textureLod(fallMap,hq,0.).r),folto,smoothstep(.38,.48,hr));
      if(wr<.49&&folto>.01){
        vec4 hw=textureLod(herbFar,wq,0.);hw/=clamp(hw.g*2.4,.3,1.);
        float dry=sat(hw.a+.24+.6*(A.a-.5));
        // (light and dark as the texture of the floor has it: in one tone it was a green cloth)
        vec3 rho=mix(soak(hw.rgb*hw.rgb*.4,0.,damp),soak(strawTint(sat(.35+.3*(A.b-.5)),A.r),1.,damp),sat(dry+.35*(grana-1.)))*grana;
        c=mix(c,fieldLight(rho,dry,V/dist,.8*sh,ambientLight(n,P)*1.04,0.)*.45,folto*(1.-rk)*(1.-snowCover)*(1.-smoothstep(.42,.49,wr)));
      }
    }`:''}
    gl_FragColor=vec4(aerial(c,P),1.);
    return;
  }
  #endif
  #ifndef RIFLESSO
  vec4 cv=coverAt(P.xz);
  float bare=bareRule(cv,steep,A.r),alp=${altiGLSL('P.y')};
  // past the single trees only crowns show (pendio.js: hb)
  float hb=smoothstep(.25,.6,woodCover(cv,P))*(1.-bare)*(1.-alp*(1.-snowCover))*max(smoothstep(${real?.treeline?'80.,170.':'110.,210.'},dist),smoothstep(85.,125.,lat)*smoothstep(90.,170.,dist));
  c=vec3(0.);
  if(hb<.99){
    vec4 B=texture2D(fields,P.xz*.049+vec2(.53,.19)),C=texture2D(fields,P.xz*.31+vec2(.11,.7));
    float block=step(.01,vBlock.x),hollow=vTerra.r*2.-1.,nB=1.-block,nN=1.-snowCover,nA=1.-alp,soil=vTerra.b*nB,wood=mix(vTerra.a,cv.r,smoothstep(50.,70.,lat));
    ${rich?`// The plane this piece is laid on: the nearest of 26 to the ground as it is drawn; the noise as well. The borders stray by a few metres.
    vec3 dX=dFdx(gaze),dY=dFdy(gaze),face=cross(dX,dY);face*=inversesqrt(max(dot(face,face),1e-24));face*=sign(dot(face,n)+1e-6);
    piano(mix(n,face,smoothstep(.05,.13,n.y-face.y)*giu(0.,.05,vBank)),block>.5?0.:(B.a-.5)*.2+(C.b-.5)*.08);
    vec2 g0=vec2(dot(P,pT),dot(P,pU));gx=vec2(dot(dX,pT),dot(dX,pU));gy=vec2(dot(dY,pT),dot(dY,pU));
    if(pD.y<.99)if(block<.5){B=textureGrad(fields,g0*.049+vec2(.53,.19),gx*.049,gy*.049);C=textureGrad(fields,g0*.31+vec2(.11,.7),gx*.31,gy*.31);}
    {float k=11.*A.g+3.*B.a,i=floor(k);jA=fract(sin(vec2(3.17,7.73)*(i+1.))*43.7);jB=fract(sin(vec2(3.17,7.73)*(i+2.))*43.7);jM=smoothstep(.36,.64,k-i);}`:''}
    vec4 Ao=A-.5,Bo=B-.5,Co=C-.5;
    bool lago=all(lessThan(abs(P.xz-lakeBox.xy),lakeBox.zw));
    // (trees stand where the cover map has them, also where the strip beside the road was mapped open:
    // bald straw lay under them. Lawns and hay fields stay)
    wood=max(wood,smoothstep(.3,.55,cv.r+.25*Bo.a)*(1.-cv.g)*(1.-step(.9,cv.b))*smoothstep(6.,9.,lat));
    ${rich?`// The bank of a lake: the map calls its first metres water, and what has no wood was painted as hay, a beach of pale sand round every mountain lake.
    // Dark earth, litter and roots, stones along the line of the water (pendio.js).
    float su=99.,riva=.92*giu(.03,.22,cv.r+cv.g+cv.b+cv.a);
    if(abs(P.y-lakeLevel)<14.)if(lago){
      su=P.y-lakeLevel;vec3 gv=groveAt(P);float alto=mix(1.,2.6,sat(2.*(gv.x+gv.y)-.2))*(1.-.6*smoothstep(.6,.95,cv.g));
      riva=max(riva,smoothstep(.03,.14,gv.z)*giu(1.8*alto,4.6*alto,su+3.*Bo.g));
    }
    riva*=smoothstep(9.,13.,lat+6.*Co.r)*nB;
    float orlo=riva*giu(.5,1.9,su+1.6*Bo.r);
    wood=max(wood,.94*riva);soil=max(soil,.62*riva*smoothstep(.44,.6,.55*B.r+.45*C.g+.2*orlo));`:''}
    float brook=smoothstep(.55,.95,hollow)*smoothstep(.5,.9,soil)*giu(.1,.5,vTerra.a)*giu(44.,50.,lat);
    float shoulder=giu(${(4.75*SPAN).toFixed(2)},${(5.5*SPAN).toFixed(2)},lat+.7*Bo.r+.3*Co.r)*nB,nS=1.-shoulder;
    float verge=giu(${(5.9*SPAN).toFixed(2)},${(8.4*SPAN).toFixed(2)},lat+3.4*Bo.g+.8*Co.g)*nB;
    float turf=max(1.-wood,verge*(1.-.35*wood)*giu(.2,.35,steep))*nS*(1.-brook)*nB*nA*(1.-soil);
    float rk=max(smoothstep(.36,.62,vTerra.g+.5*Co.b+.35*Bo.a),smoothstep(.33,.45,steep+.16*Bo.r+.07*Co.g));
    ${real?.treeline?`rk=max(rk,alp*smoothstep(.43,.53,.5*A.b+.35*B.r+.15*C.a+.5*vTerra.g-.12*hollow));
    float spun=0.;if(alp>.01)if(snowCover>.01){spun=alp*spunta(P,A,B,C)*smoothstep(7.,12.,lat);rk=max(rk,spun);}`:''}
    ${rich?'rk=max(rk,.95*orlo*smoothstep(.47,.57,.55*C.r+.45*B.b)*giu(50.,90.,dist));':''} // (from across the lake the stones of its edge lay there like pale feathers)
    rk=mix(rk*smoothstep(4.9,5.6,lat),1.,block);
    float wA=wood*nA,leaf=wA*(1.-.75*soil)*giu(.2,.34,steep+.12*Bo.b)*(1.-.8*turf);
    float line=nA*giu(5.5,6.7+Co.r,lat);
    leaf=max(leaf*mix(1.,.35+.65*smoothstep(.36,.6,.55*B.a+.45*C.g),line),.6*wood*line);
    bool wall=steep>.26,est=abs(n.x)>abs(n.z);
    ${rich?'vec2 uv=g0,dx=gx,dy=gy;':`// Laid on from above, or from the side a slope faces.
    vec3 dX=dFdx(gaze),dY=dFdy(gaze);
    vec2 uv=wall?est?P.zy:P.xy:P.xz,dx=wall?est?dX.zy:dX.xy:dX.xz,dy=wall?est?dY.zy:dY.xy:dY.xz;`}
    vec3 col=mix(vec3(.2),vec3(.15,.105,.065)*(.6+.8*C.b),wood);float h=.5${prati?',prato=0.':''};
    ${rich?`vec3 rel=vec3(0.),e1=pT,e2=pU;float cav=1.,near=1.-smoothstep(26.,44.,dist); // (finer than a pixel beyond)
    // Broken ground: ribs of the bedrock and stones the ice left, dark earth, roots and moss, leaves where something holds them. The steeper, the more stone.
    float rotto=smoothstep(.13,.27,steep+.12*Bo.r+.05*Co.g),sasso=0.,pit=0.,ribA=0.;vec4 ribs=vec4(0.,0.,0.,.5);vec3 ribN=vec3(0.);
    rotto=max(rotto,.42*wood*smoothstep(.52,.64,A.g+.25*Bo.a)*smoothstep(.02,.07,steep));
    rotto*=nB*nS*(1.-brook)*nA*smoothstep(5.6,7.,lat)*(1.-turf*.8)*giu(150.,220.,dist);
    if(rotto>.02){
      vec2 shift;ribs=scarpa(g0,gx,gy,oc,dist,shift,ribN,sasso,pit);uv+=shift;
      float line=mix(.9,.44,rotto)-.12*rk,still=1.-smoothstep(.3,.42,steep+.1*Co.b);
      ribA=sat((sasso-.55)*2.2+(ribs.a-line)*5.+.35*Co.a+.5)*smoothstep(.02,.2,rotto);
      leaf=max(leaf*mix(1.,.55+.6*smoothstep(-.12,.1,pit),rotto),wood*still*rotto*smoothstep(-.02,.12,pit+.08*Bo.g));
    }
    // Under firs and pines needles and dry twigs lie, not the leaves of a maple.
    float aghi=smoothstep(.34,.6,coniferAt(P.xz,.4)*wood+.45*Bo.r+.3*Co.a);`:''}
    ${rich&&prati?`// What stands up hides what lies behind it: the picture of the floor, its patches and the shadows on it are taken where the look meets the first tuft. Taken from the bare floor they drew
    // out into streaks on every bank that one looks along (whiteface 6500). Not on rock and not at its edges, they got teeth.
    vec4 z=vec4(0.,.5,.5,0.);vec3 Q=P;vec2 ut=vec2(0.);
    if(dist>9.)if(block<.5)if(steep<.6){
      // (as high as the grass that stands there: with the tufts of a hay field a mown lawn was a bed of moss)
      vec2 hz=vec2(P.x-mownFrame.x,mownFrame.y-P.z)*mownFrame.z+.5;float qui=giu(.38,.47,max(abs(hz.x-.5),abs(hz.y-.5))),alto=.09+.34*cv.b*(1.-cv.g);
      if(qui>0.)alto=mix(alto,textureLod(fallMap,hz,0.).g*1.6,qui);
      alto=mix(min(alto,.25),.1,vTerra.a);
      z=grumi(n,oc,dist,alto);
      vec3 o=oc*z.w*mix(.35,1.,max(vTerra.a,smoothstep(.06,.2,alto)))*smoothstep(9.,14.,dist)*giu(70.,110.,dist)*giu(.1,.4,max(rk,ribA))*nN;Q+=o;ut=vec2(dot(o,pT),dot(o,pU));uv+=ut;
      B=textureGrad(fields,(g0+ut)*.049+vec2(.53,.19),gx*.049,gy*.049);C=textureGrad(fields,(g0+ut)*.31+vec2(.11,.7),gx*.31,gy*.31);Bo=B-.5;Co=C-.5;
    }
    sh=surfaceLight(Q,n)*rade;`:``}
    // (under trees also where the ground is all stone: its treads and its edges take the floor of the wood, and got the plain grey this began with, a smooth slab at the foot of every wooded bank)
    float posa=${rich?'wA*nN*smoothstep(.74,.9,n.y+.25*Co.a)':'0.'};
    if(rk<.98${rich?'||posa>.02':''}){
      // what lies below, and the leaves on it
      float id=turf>.45+.2*Co.a?5.:max(shoulder,brook)>.45?4.:2.,pick=.62*B.b+.38*A.a+.22*Co.b+.32*line${rich?',il=aghi>.5?0.:pick<.45?1.:pick<.565?8.:7.':''};
      ${rich?`// near the eye leaf edges and stones stand up: the look follows their heights to the first one it meets
      vec2 jj=jB;if(jM<.5)jj=jA;
      if(dist<15.){
        float top=leaf>.45?il:id,lev=1.,was=0.;
        vec2 go=-vec2(dot(V,pT),dot(V,pU))/max(dot(V,pD),.24*dist)*.024*giu(10.,15.,dist)*groundReady;
        for(int i=0;i<4;i++){float gap=lev-presa(vec3(uv*.5+jj+go*(1.-lev),top),.5).a;if(gap<=0.){lev+=.25*gap/min(gap-was,-.001);break;}was=gap;lev-=.25;}
        uv+=2.*go*(1.-clamp(lev,0.,1.));
      }
      vec4 s=lay(id,uv*.5,dx*.5,dy*.5);
      h=s.a;vec3 on=vec3(uv*.5+jj,id);`:`vec4 s=textureGrad(groundMap,vec3(uv*.5,id),dx*.5,dy*.5);
      h=s.a;`}
      if(id==5.){
        ${prati?'prato=1.;':''}float gl=chiaro(s.rgb);
        col=mix(vec3(.17,.17,.07),vec3(.33,.27,.14),sat(.3+B.r*.8+.5*Ao.r))*(.35+2.7*gl);
        col=mix(col,vec3(.13,.17,.055)*(.4+2.6*gl),.55*smoothstep(.5,.75,B.a)+.5*cv.g*(1.-wood));
        col=mix(col,vec3(.44,.35,.19)*(.35+2.7*gl),(1.-wood)*(1.-cv.g)*smoothstep(7.,10.,lat)*(.5+.4*B.g));
      }else{
        col=s.rgb*groundGain[int(id)]*mix(${v3(soilTint)},vec3(.62,.5,.4),wood*(1.-soil)*nS)*(.72+.56*C.r);
        if(brook>.02)col=mix(col,vec3(.25,.232,.205)*(.3+5.2*chiaro(col)),brook);
      }
      ${real?.treeline?`if(alp>.01){float g=chiaro(col);vec3 ac=vec3(.27,.27,.265)*(.35+5.*g);ac=mix(ac,vec3(.17,.105,.068)*(.5+C.r),smoothstep(.48,.58,.6*B.r+.4*C.g));ac=mix(ac,vec3(.285,.245,.15)*(.55+.9*C.a),smoothstep(.5,.58,.65*B.g+.35*C.b));col=mix(col,ac,alp);}`:''}
      if(leaf>.03){
        ${rich?`vec4 l=lay(il,uv*.5,dx*.5,dy*.5);`:`float il=pick<.45?1.:pick<.565?0.:7.;
        vec4 l=textureGrad(groundMap,vec3(uv*.5+.37,il),dx*.5,dy*.5);`}
        vec3 lc=l.rgb*groundGain[int(il)];
        lc=mix(vec3(chiaro(lc)),lc,${rich?'il<.5?.5:.7':'.7'})*mix(vec3(.6,.53,.47),mix(vec3(1.08,1.,.92),vec3(1.17,1.02,.82),smoothstep(.5,.64,B.r)),smoothstep(.34,.6,.55*C.r+.45*B.a));
        lc=mix(lc,chiaro(lc)*vec3(1.14,.93,.68)*(.62+.3*C.b),.78*line)*(.7+.6*smoothstep(.2,.75,l.a));
        float w=sat((leaf-.42+.8*(l.a-.5)+.5*Co.a-.35*(h-.4))*3.4+.5);
        col=mix(col,lc,w);h=mix(h,l.a,w);${prati?'prato*=1.-w;':''}
        ${rich?'if(w>.5)on=vec3(uv*.5+jj,il);':''}
      }${rich?'':`else if(steep>.17)if(dist<130.){
        // Too steep for litter: raw earth with stones in it, one read in place of that of the leaves. (The scan of the soil alone was a smooth brown board beside the hairpin at Bastion Falls.)
        vec4 q=textureGrad(groundMap,vec3(uv*.37+.21,10.),dx*.37,dy*.37);
        float z=smoothstep(.17,.3,steep)*nS*(1.-brook)*(1.-turf)*nA,w=z*sat((q.a-.53+.4*Co.b+.3*Bo.r)*8.);
        col=mix(col*(1.-.5*z*giu(.2,.5,q.a)),mix(${v3(dark)},${v3(pale)},.25+.5*C.r)*chiaro(q.rgb)/${rockMean[0].toFixed(3)}*.85,w);h=mix(h,q.a,w);
      }`}
      // moss in the damp hollows
      ${rich?`float ms=wA*nS*(1.-.7*verge)*nN*smoothstep(.55,.68,.5*B.g+.3*C.g+.2*A.b+.1*hollow);
      if(ms>.03){
        vec4 k=vec4(.15,.17,.08,.5);if(dist<60.)k=lay(3.,uv*.5,dx*.5,dy*.5);
        float w=sat((ms-.4+.7*(k.a-h))*3.+.5);
        col=mix(col,k.rgb*groundGain[3]*mix(vec3(.62,.86,.5),vec3(.9,1.,.62),C.b),w*.9);h=mix(h,k.a,w);${prati?'prato*=1.-.9*w;':''}if(w>.5)on=vec3(uv*.5+jj,3.);
      }
      if(rotto>.02){
        // roots run down the raw face out of the turf mat
        float crudo=max(soil*(1.-brook),.7*rotto*(1.-ribA));
        if(crudo>.15)if(dist<34.)if(wood>.3){
          float r0=texture2D(fields,uv*vec2(.21,.075)+.17).r,r1=texture2D(fields,uv*vec2(.47,.13)+.61).g;
          float root=max(1.-smoothstep(0.,.016,abs(r0-.5)),.8*giu(0.,.018,abs(r1-.52)))*smoothstep(.15,.5,crudo)*smoothstep(.16,.36,steep)*smoothstep(.42,.55,B.b)*giu(22.,34.,dist);
          col=mix(col*(1.-.45*root),vec3(.2,.145,.095)*(.6+.8*C.b),root*.8);h+=.35*root;
        }
        // the stone in the road's own colours over the drawing of the scan, lichen on what stands free, moss that climbs onto it, a dark foot in the earth
        float l=chiaro(ribs.rgb)/.2,g=1.;
        if(dist<40.)g=mix(1.,chiaro(presa(vec3(g0*.41,10.),.41).rgb)/${rockMean[0].toFixed(3)},.6*giu(24.,40.,dist));
        vec3 st=mix(${v3(dark)},${v3(pale)},sat(.25+.5*(B.b-.2)+.35*(l-1.)))*mix(vec3(l),ribs.rgb/.2,.25)*g;
        st=mix(st,vec3(.3,.32,.27)*(.5+.5*l),.3*smoothstep(.56,.68,C.g*.6+B.r*.4)*smoothstep(.55,.8,ribs.a));
        st=mix(st,mix(vec3(.05,.062,.016),vec3(.13,.155,.042),C.b)*(.55+.45*l),wood*smoothstep(.5,.64,.55*B.g+.3*C.r+.35*(n.y-.6))*.8);
        col=mix(col*(1.-.4*rotto*smoothstep(0.,.16,pit)),st,ribA);h=mix(h,ribs.a,ribA);${prati?'prato*=1.-ribA;':''}
      }
      if(near>.01){
        vec2 k=presaN(on,.5);
        rel=(e1*k.x+e2*k.y)*near*(1.-.8*ribA);cav=mix(1.,.48+.52*smoothstep(.12,.62,h),near);
        // what stands up shades what lies behind it under a low sun
        if(dist<14.)if(sh>.02)if(snowCover<.5)if(rainCloud<.5)sh*=1.-.6*sat((presa(on+vec3(vec2(dot(sun,e1),dot(sun,e2))/max(dot(sun,n),.12)*.016,0.),.5).a-h-.05)*4.)*giu(8.,14.,dist);
      }`:`col=mix(col,vec3(.05,.066,.02)*(.7+.9*C.b)*(.4+1.3*h),.8*wA*nS*(1.-.7*verge)*smoothstep(.56,.66,.5*B.g+.3*C.g+.2*A.b+.1*hollow+.22*(h-.45)));`}
    }
    float dents=1.-smoothstep(60.,150.,dist),ao=(1.-.3*sat(hollow)*wood)${rich?'*mix(1.,cav,.85)':''};
    vec3 m=safeNorm(n+vec3(Co.r*.75*dents+Bo.b*.5,0.,Co.g*.75*dents+Bo.a*.5)*(.35+.65*wood)*nS*(1.-.7*snowCover)${rich?'*mix(1.,.5,near)*(1.-.6*ribA)+rel*.95+ribN*mix(.5*rotto,1.25,ribA)':''});
    ${rich?`ao*=1.-.55*max(rotto,ribA)*smoothstep(-.03,.2,pit);
    // where water gathers the earth is dark
    float umido=wA*nN*smoothstep(.1,.62,hollow+.9*Bo.b+.3*Co.g)*(1.-.7*ribA);col*=1.-.38*umido;
    if(riva>.01)col=mix(col,mix(col,chiaro(col)*vec3(1.1,.95,.76),.45)*(.5+.22*C.b),riva*nN);`:''}
    ${prati?`// Where the blades of lame.js and fili.js stand lies thatch: matted dead grass and the bottom leaves in the shade of the rest, never the bright floor (prato.js: floorC).
    vec2 hq=vec2(P.x-mownFrame.x,mownFrame.y-P.z)*mownFrame.z+.5;float hr=max(abs(hq.x-.5),abs(hq.y-.5));
    float sole=sh;vec4 ha=vec4(0.),hg=ha;if(block<.5)if(hr<.49){ha=textureLod(fallMap,hq,0.);hg=textureLod(herbMap,hq,0.);}
    if(dist<46.)if(block<.5)if(hr<.49){
      // Turf with hardly a blade on it is trodden bare, beside a mailbox, at the mouth of a drive (prato.js, worn): packed soil, a few stones and old leaves in it. It lay in the lawn as a smooth green
      // oval (ny218 400).
      float nudo=prato*giu(.2,.6,wood)*giu(.14,.42,ha.r+.3*Co.g+.24*(h-.5))*giu(.36,.44,hr)*giu(34.,46.,dist)*nN;
      if(nudo>.01){
        vec3 terra=vec3(.15,.112,.074)*(.5+.9*h+.45*C.b);terra=mix(terra,vec3(.24,.22,.19),.8*smoothstep(.66,.8,h)*smoothstep(.5,.62,C.r));
        terra=mix(terra,mix(vec3(.3,.17,.065),vec3(.19,.105,.055),C.b)*(.55+.9*h),.7*smoothstep(.54,.62,.5*C.a+.5*B.r));
        col=mix(col,terra,nudo);prato*=1.-nudo;
      }
      float felt=smoothstep(.04,.32,ha.r+.16*Co.b+.08*Bo.g)*giu(.43,.49,hr)*giu(22.,46.,dist)*nN,sta=sat(ha.r*(.55+3.5*ha.g));
      vec3 pg=mix(mix(vec3(.29,.23,.13),vec3(.26,.18,.085),smoothstep(.15,.6,ha.b)),vec3(.23,.125,.06),smoothstep(.55,1.,ha.b+.35*Co.r));
      pg=mix(pg,hg.rgb*hg.rgb*.42,sat(.8-.5*hg.a+1.1*Co.g));
      col=mix(col,pg*mix(.4,1.15,h)*mix(.8,1.2,C.a),.92*felt);
      // (from a dozen metres on one looks so flat that one sees the upper half of the stand, not its floor)
      ao*=mix(1.,mix(.6,mix(.16,.42,smoothstep(7.,17.,dist)),sta),felt);sh*=mix(1.,mix(.42,.06,max(sta,.8*smoothstep(.2,.7,ha.r))),felt);
    }`:''}
    if(rk>.01){
      float px=max(length(dX),length(dY)),erto=smoothstep(.88,.66,n.y),bid=block>.5?floor(vTerra.b*255.+.5):0.,k=${geo.kind===1?'.21':'.27'};
      ${rich?`${due?`// (?roccia=1: in broad patches the second scan of pendio.js. There the two are mixed; here it is one or the other, the border runs along the grain: no read more)
      float sec=block>.5?0.:step(${/^(ny86|ny73)$/.test(routeName)?'.5':'.6'},.6*A.a+.4*B.g+.15*Co.a+.06*Co.r),rm=mix(${rockMean[0].toFixed(3)},${rockMean[1].toFixed(3)},sec);`:`const float sec=0.,rm=${rockMean[0].toFixed(3)};`}
      vec2 ru=${prati?'(uv-ut)':'uv'}*k+bid*vec2(.713,.537);
      vec4 s=presa(vec3(ru,10.+sec),k);
      float l=chiaro(s.rgb)/rm;l=mix(l,l*l*max(1.35-.35*l,.3),.4*nB); // (stone has near black beside pale grey within a hand's breadth)
      // (the one deep crack of the scan came again every four metres, a line of ink, in snow above all: most of its length is closed by grit and lichen, the rest is stone in shade)
      float fondo=giu(.12,.34,s.a)*nB;l=max(l,max(mix(.2,.4,snowCover),fondo*mix(.36,.74,smoothstep(.4,.54,B.r+.3*Ao.g))));`:`vec4 s=textureGrad(groundMap,vec3(uv*k+bid*vec2(.713,.537),10.),dx*k,dy*k);
      float l=chiaro(s.rgb)/${rockMean[0].toFixed(3)};`}
      float sa=s.a-.45;
      ${rich?`vec3 rr=vec3(0.);
      if(near>.01){vec2 k2=presaN(vec3(ru,10.+sec),k);rr=(e1*k2.x+e2*k2.y)*near;}`:''}
      vec3 body=mix(${v3(dark)},${v3(pale)},sat(.25+.5*(A.a*.5+B.b*.5)+(block>.5?.7*(fract(vTerra.b*9.7)-.5):.3*Bo.g)));
      ${rich&&geo.kind===1?`// the beds of the full game (pendio.js): grey and red sandstone, here and there softer shale under one
      // (a bed ends in an uneven line with a dark seam: ruler-straight, grey above and pink below, it was a painted wall)
      float thin,by=course(P,thin)+.2*Bo.b+.13*Co.r+.05*Co.a,bd=floor(by),bf=by-bd,hc=hash21(vec2(bd,3.7));
      if(block>.5){float lay=floor((vTerra.b*255.-39.5)*.25)/54.;body=vTerra.b<.11?vec3(.105,.092,.08):lay<.24?vec3(.178,.142,.131):lay<.52?vec3(.18,.182,.206):lay<.8?vec3(.172,.187,.22):vec3(.16,.177,.196);}
      else{
        float low=(.09+.24*hc+.05*Bo.g)*(.02+1.35*smoothstep(.38,.62,textureLod(fields,vec2((est?P.z:P.x)*.021+hc*3.7,bd*.371),1.).g));
        float molle=giu(low-.03,low+.03,bf)*erto;
        body=mix(${v3(pale)},${v3(dark)},smoothstep(.5,.78,hash21(vec2(bd,9.1))+.25*Ao.b));
        body=mix(body,mix(vec3(.15,.082,.06),vec3(.12,.112,.105),smoothstep(.4,.7,hash21(vec2(bd,2.3))))*.8,molle*giu(60.,140.,dist));
        body*=1.-.5*giu(.004+.02*C.g,.02+.05*C.g,min(bf,1.-bf))*giu(40.,90.,dist);
        ao*=1.-.35*molle;
      }`:geo.kind===1?`// grey and red sandstone in level beds, dark shale between them
      float by=P.y*.55+.5*Ao.r+.3*Bo.g+.2*Co.r+.16*sa,bd=floor(by),bf=by-bd,hb1=hash21(vec2(bd,9.1));
      if(block>.5){float lay=floor((vTerra.b*255.-39.5)*.25)/54.;body=vTerra.b<.11?vec3(.105,.092,.08):lay<.24?vec3(.178,.142,.131):lay<.52?vec3(.18,.182,.206):lay<.8?vec3(.172,.187,.22):vec3(.16,.177,.196);}
      else body=mix(mix(${v3(pale)},${v3(dark)},step(.62,hb1)),vec3(.12,.075,.056),giu(.12,.2,bf)*smoothstep(.12,.34,steep)*.8);`:''}
      vec3 rc=body*${rich?`mix(vec3(l),s.rgb*${geo.kind===1?'mix(vec3(.7,1.14,2.07),vec3(1.),sec)':'1.'}*(l*rm/max(chiaro(s.rgb),.01))/rm,${hue}*(1.+.8*sec))`:'mix(1.,l,.95)*mix(.8,1.16,smoothstep(.2,.7,s.a))'}*(.86+.3*C.a);
      ${rich?`// (iron where water dries, pale lichen where none runs)
      rc=mix(rc,rc*vec3(1.28,.86,.56),smoothstep(.52,.64,.55*B.g+.45*C.b)*smoothstep(.1,.4,steep)*${(.8*rust).toFixed(2)});
      rc=mix(rc,vec3(.4,.42,.36)*(.7+.6*s.a),smoothstep(.55,.68,C.b*.6+B.a*.4)*${geo.kind===1?'mix(.3,.09,block)':'.42'}*nN);`:''}
      ${rich?`// Cracks: two sets of joints across the slab, some metres apart, open for a stretch and closed again, crooked like a river from above.
      if(block<.5)if(dist<70.){
        float crepa=0.;
        for(int i=0;i<2;i++){
          // (the planes of a joint run straight through the hill, and the crack lies where they come out. Measured along the slope, which is another one at every point, the kilometres from the middle
          // of the map threw it about: on every round slab nothing was left of the cracks but single black points, ny23a 5560)
          float f=float(i),S=2.3+1.1*f;vec3 d=i==0?${v3(joints.A)}:${v3(joints.B)};float dl=length(d-n*dot(d,n));if(dl<.3)continue;
          float q=dot(P,d)/S+.16*Bo.g+.1*Co.r+.035*Co.a+f*.37,c0=floor(q),e=(q-c0-.5-.6*(hash21(vec2(c0,7.1+f))-.5))*S/dl;
          float w=.004+.03*smoothstep(.4,.75,C.b)*hash21(vec2(c0,3.3)),on=step(.35,hash21(vec2(c0,11.7+f)))*smoothstep(.4,.5,i==0?B.b:B.a);
          crepa=max(crepa,on*giu(w*.4,w+px,abs(e))*min(1.,(w+.008)/px));
        }
        // (snow fills them and lies over them wherever the slab holds it: they ran on black through the cover)
        crepa*=giu(45.,70.,dist)*(1.-snowCover*smoothstep(.34,.6,n.y+.24*Co.g+.2*sa));rc*=1.-.8*crepa;ao*=1.-.5*crepa;
      }
      // (in the shade stone is dark and neutral: the sky does not reach into its grain)
      ao*=mix(.84,1.,max(sh,block));`:''}
      if(block>.5){
        // each block a shade of its own, dark where two of them meet
        float e=abs(vBlock.y);
        rc*=.74+.5*fract(vTerra.b*5.13+.2);
        rc*=1.-(vBlock.y<0.?.15:.72)*giu(.01,.05+px,e)*min(1.,.05/max(px,.001));
        ao*=mix(vBlock.x,1.,.12);
      }
      // black where water runs down, lichen and moss where it stays damp
      float run=smoothstep(.6,.72,texture2D(fields,vec2((est?P.z:P.x)*.13,P.y*.017)).r)*smoothstep(.12,.4,steep);
      rc*=1.-.5*run;
      rc=mix(rc,mix(vec3(.06,.075,.018),vec3(.15,.18,.045),C.r)*(.7+.6*s.a)${rich?'':'*(.14+.36*l+.42*h)'},smoothstep(${rich?'.6,.84':'.7,.86'},n.y*.86+.45*Co.g+.6*Bo.g+.14*wood-.1${rich?'':'+.62*sa'})*(.25+.65*wood)*nN${rich?'*(1.-.55*erto)':''});
      ${rich?`// (under trees a slab is dull with lichen and needle stain, and leaves lie on its treads)
      float low=wA*nN;
      rc=mix(rc,chiaro(rc)*mix(vec3(.62,.63,.55),vec3(.98,1.04,.84),C.g),.6*smoothstep(.4,.62,.55*C.a+.45*B.r)*low);
      rc=mix(rc,col*.7,.75*low*nB*giu(.55,1.05,rk+.4*Co.r+.25*sa));`:'rc=mix(rc,col*.8,.7*wA*nB*giu(.5,.95,rk+.5*Co.r+1.1*sa));'}
      // (rich: stone comes out of the earth along its own bumps, with an edge; as a soft veil it was painted on)
      float w=sat((rk-.5+.55*sa-.2*(h-.45)*wood)*${rich?'11.':'9.'}+.5)${rich?'*(1.-.85*posa)':''};
      col=mix(col*(1.-.4*rk*(1.-w)*(1.-posa)),rc,w);m=safeNorm(mix(m,n+vec3(Co.r,.6*Co.b,Co.g)*.5*dents${rich?'+rr*1.1':''},w));${rich?'ao*=mix(1.,mix(.45,.72,snowCover)+mix(.55,.28,snowCover)*smoothstep(.05,.55,s.a),w*near);':''}h=mix(h,s.a,w);${prati?'prato*=1.-w;':''}
    }
    float snow=0.${rich?',rilievo=0.,cumulo=0.,sopra=1.,grigio=0.':''};${rich?'vec2 rollo=vec2(0.);':''}
    if(snowCover>.01){
      float banco=smoothstep(.03,.2,vBank);
      snow=smoothstep(.56,.74,mix(m.y,n.y,.45)+.1*(h-.5)+.09*Co.b+.05*hollow)*snowCover;
      snow=max(snow*(1.-.5*smoothstep(.6,.72,.55*C.g+.45*B.b+.1*(h-.5))*(1.-.6*verge)*giu(90.,220.,dist)),banco);
      // (what lies deep in the stone is filled before anything else, unless it is too steep to hold it: the crack of the scan ran on black through the cover)
      snow=max(snow,.95*snowCover*smoothstep(.1,.5,rk)*giu(.16,.4,h)*smoothstep(.34,.58,n.y+.2*Co.g));
      ${real?.treeline?'snow*=1.-spun*smoothstep(.72,.4,.5*h+.5*C.b);m=safeNorm(m+vec3(n.x,0.,n.z)*1.5*spun);':''}
      ${rich?`vec3 crust=vec3(Bo.r,0.,Bo.g)*.3+vec3(Co.r,0.,Co.b)*.4*max(dents,${real?.treeline?'1.5*alp*giu(300.,900.,dist)':'0.'});
      if(dist<26.){vec2 k=presaN(vec3(uv*.5,9.),.5);float q9=1.-smoothstep(16.,26.,dist);crust+=(e1*k.x+e2*k.y)*.6*q9;
        // (lumps and specks against what lies a hand around them: the tile of 2 m must not show)
        vec4 z=presa(vec3(uv*.5,9.),.5)-textureLod(groundMap,vec3(uv*.5,9.),5.);rilievo=(1.6*z.a+.86*chiaro(z.rgb))*q9;}
      // In the shade snow was blank paint, for the light of the sky hardly asks how a grain is tilted: the flank toward the sun's side of the sky is the lighter one, a hollow is darker.
      rilievo+=1.2*(1.-.5*smoothstep(20.,45.,dist))*(1.-.6*rainCloud)*dot(crust.xz,sun.xz)*inversesqrt(max(dot(sun.xz,sun.xz),1e-4));
      m=safeNorm(mix(m,safeNorm(n+crust),snow));ao=mix(ao,1.-.2*sat(hollow),snow);
      vec2 cX=dFdx(coord),cY=dFdy(coord);
      if(lat<6.6)if(vBank>.02){
        // The bank the plough has thrown up, with the clods that lie on the road beside it (neve.js, ricca.js): one snow over the edge of the pavement.
        float piede=${footGLSL}+straggle(coord.y,sign(coord.x)),e=lat-${crestGLSL}+${footGLSL}-piede,gobba=vBank*exp(-e*e/(e<0.?.3:1.1)),vicino=1.-smoothstep(16.,50.,dist);
        cumulo=max(smoothstep(.06,.3,gobba),banco*giu(-.3,0.,e));
        if(cumulo>.01){
          vec2 bordo=vec2(-1.,0.);vec4 z=vec4(0.,0.,0.,.5);if(vicino>0.)z=zolle(coord.y,lat,piede,bordo);
          // (its slope from its section, and what looks outward and what looks along the road, as they lie in the world)
          // (over the crest it goes from one side to the other within two hands, and the crest wanders: where the two met at e=0 a double line ran along the bank as if drawn with a ruler)
          float ec=e+.22*Co.g+.12*Bo.a,su=.72*ec/(ec<0.?.3:1.1)*gobba,pende=mix(min(su,neveLean(9.,0.)*vBank*giu(-.3,.16,ec)),su,smoothstep(-.04,.24,ec));pende*=neveLean(lat,piede)/neveLean(9.,0.);
          vec3 c1=cross(dY,n),c2=cross(n,dX),fuori=c1*cX.x+c2*cY.x,via=c1*cX.y+c2*cY.y;
          fuori*=sign(coord.x)*inversesqrt(max(dot(fuori,fuori),1e-14));via*=inversesqrt(max(dot(via,via),1e-14));
          rollo=neveRoll(z,P,.5,smoothstep(-.05,.2,lat-piede))*vicino;sopra=mix(1.,zolleSky(z,bordo),vicino);
          grigio=.25*giu(.15,.9,lat-piede)+.08*smoothstep(.5,1.,z.w)*smoothstep(0.,.12,z.z);
          snow=max(snow,cumulo);m=safeNorm(mix(m,safeNorm(n+fuori*(pende+rollo.y)+via*rollo.x),cumulo));
          // (on its far side the sun only grazes it: there the shadow map draws stripes)
          sh*=mix(1.,smoothstep(-.06,.16,dot(safeNorm(n+fuori*pende),sun)),cumulo);
        }
      }`:`col=mix(col,newSnow(C.r,mix(.5,1.,sh),sat(.6*hollow)),snow);
      m=safeNorm(mix(m,safeNorm(n+vec3(Bo.r,0.,Bo.g)*.4),snow));ao=mix(ao,1.,snow);`}
    }
    // the foot of a shore, and everything after rain
    float strand=max(vShore,lago?1.-smoothstep(.1,.8,abs(P.y-lakeLevel)):0.),wet=sat(damp+.8*strand)*(1.-snow);
    ${rich?'col*=mix(1.,mix(.45,.4,rk),wet);col=max(vec3(0.),mix(vec3(chiaro(col)),col,1.+.25*wet)); // (as in pendio.js: at a good half of its dry brightness wet stone was dry)':'col*=mix(1.,.56,wet);'}
${prati?`    // (the light of the shade for the relief and, under a turf, for the plain ground: out of one loop, or it stands in the program twice)
    vec3 volte[2]=vec3[2](vec3(0.),vec3(0.));
    for(int i=0;i<2;i++)if(i<1||prato>.01&&dist>9.)volte[i]=ambientLight(i<1?m:n,P);
`:`    vec3 volte[1]=vec3[1](ambientLight(m,P));
`}    float nl=dot(m,sun);
    c=col*(volte[0]*ao+keyLight*(max(0.,(nl+.1)/1.1)+.05*ao)*sh);${prati?`
    // Earth, litter and moss are no smooth paint either: seen along the bank from a dozen metres on their patches drew out into combed streaks. What one sees there are the fronts of lumps and leaves that
    // stand up, as in the turf below.
    float altro=(1.-prato)*(1.-rk)*(1.-ribA)*nS*nB*(1.-snow)*nA*smoothstep(11.,20.,dist)*giu(70.,110.,dist);
    if(altro>.04){
${rich?'':'      vec4 z=grumi(n,oc,dist,.1);\n'}      c*=mix(vec3(1.),clamp(1.+1.3*z.x,.25,1.55)*mix(vec3(.78,.84,.88),vec3(1.26,1.1,.88),z.y),altro);
    }
    if(prato>.01)if(dist>9.){
      // Beyond the single blades the stand itself: its own green and straw (prato.js, the near map and then the wide one), lit as the blades are. As a painted floor every lawn that leans to the sun was a
      // bright plate behind the last tufts.
      vec2 wq=vec2(P.x-herbFrame.x,herbFrame.y-P.z)*herbFrame.z+.5;float wr=max(abs(wq.x-.5),abs(wq.y-.5)),largo=smoothstep(.38,.47,hr);
      vec4 hw=hg;if(largo>0.)hw=textureLod(herbFar,wq,0.);hw/=clamp(hw.g*2.4,.3,1.);hg=mix(hg,hw,largo);ha=mix(ha,vec4(.7,(.09+.34*cv.b*(1.-cv.g))*.625,.35,.5*cv.r),largo);
      float hc=ha.g*1.6;${rich?'':'vec4 z=grumi(n,oc,dist,hc);'}
      float hs=smoothstep(.06,.2,hc);z.xy=mix(vec2(0.,.5),z.xy,.28+.72*hs); // (the tips of a mown lawn lie in one plane: hardly a hollow, and one tone)
      float dry=sat(hg.a+(.24+.4*Co.b)*hs+.5*z.y-.25),erba=sat(ha.r*(.55+hc*2.2)),grana=clamp(1.+1.5*z.x,.22,1.6);
      vec3 rho=mix(soak(hg.rgb*hg.rgb*.4*mix(vec3(.84,.95,1.08),vec3(1.2,1.06,.84),z.y),0.,damp),soak(strawTint(sat(ha.b+.3*(z.y-.5)),C.a),1.,damp),dry)*ventoOnda(ventoAt(P.xz).y,hc);
      // (fallen leaves in it, as many as lie there)
      float foglia=smoothstep(.0,.14,z.z-1.+.42*ha.a);rho=mix(rho,mix(vec3(.36,.2,.06),vec3(.25,.14,.07),z.y)*(1.-.4*damp),.85*foglia);
      vec3 fl=fieldLight(rho,dry,oc,sole*grana*.68,volte[1]*mix(1.8,1.5,erba)*mix(1.,grana,.85),0.)*.45;
      c=mix(c,fl,prato*(1.-snow)*nA*smoothstep(9.,20.,dist)*giu(.42,.49,wr));
    }`:''}
    if(wet>.05){
      // a film that shines where one looks along it
      vec3 H=safeNorm(sun+oc);
      ${rich?`// (water fills the grain: it lies smoother than the stone under it, or every rib of a wet slab shone white)
      vec3 mw=safeNorm(mix(m,n,.75));
      c+=(mix(bounce,vec3(chiaro(bounce)),.5)*.35+keyLight*sh*pow(sat(dot(mw,H)),40.)*mix(1.4,.6*sat(1.6*nl),rk))*wet*(1.-.72*max(turf,.9*shoulder)*(1.-rk))*(.03+.5*pow(1.-sat(dot(mw,oc)),5.))*(.4+.6*smoothstep(.4,.7,h)); // (between the stalks of a turf no film shines: with one the bank lay pale in the rain)`:`c+=(bounce*.35+keyLight*sh*pow(sat(dot(m,H)),40.)*1.4)*wet*(.03+.5*pow(1.-sat(dot(m,oc)),5.))*(.4+.6*smoothstep(.4,.7,h));`}
    }
    if(snow>.01)c${rich?'=mix(c,neveDa(volte[0],m,sh,mix(ao,sopra,cumulo),grigio*cumulo,rollo*cumulo)*clamp(1.+rilievo*(1.-.75*sh)*(1.-cumulo),.55,1.4),snow)':/* the blue paint, the blue of the sky and a third blue on top: ink beside grey stones. Now as in neveLit() (neve.js) */'*=mix(vec3(1.),vec3(.88,.95,1.1),.6*snow*(1.-sh)*(1.-rainCloud));if(snow>.01)c=mix(c,chiaro(c)*vec3(.92,.98,1.08),.45*snow*(1.-sh))'};
${rich?`    // Off the road brush stands between the trees from some fifty metres on (crinale.js), and down the far bank of a lake: the bare floor was a dune there.
    float fr=max(max(wood,.9*riva),smoothstep(.06,.14,steep)*(1.-cv.g))*(1.-rk)*(1.-snow)*nB*nA*smoothstep(44.,80.,dist)*smoothstep(15.,28.,lat);
    if(fr>.01&&hb<.98){vec4 mc=macchia(P,n,vec2(0.),coniferAt(P.xz,.4),dist*length(dFdx(oc)));c=mix(c,mc.rgb*(ambientLight(n,P)*.85+keyLight*mc.a*sh),fr);}
`:''}  }
  if(hb>0.){
    vec4 tl=terrainLight(P);
    c=mix(c,highlandColour(P,n)*mix(1.,.55+.45*tl.y,tl.w),hb);
  }
  gl_FragColor=vec4(aerial(c,P),1.);
  #endif
}`

// The survey ground past the chunks beside the road (real-far.js): woods and lakes, and the even land behind them.
export const lontanoLieve=alpineFar+/*glsl*/`
uniform sampler2D schist;
varying vec3 P,N;
varying vec4 vFar;
`+farGroundGLSL+highland+/*glsl*/`
void main(){
  #ifdef BASIN
  // open water is a plane at y=0: never cover it
  {vec2 r=P.xz-cameraPosition.xz;if(P.y+dot(r,r)*7.85e-8<.3)discard;}
  #endif
  vec3 n=normalize(N),c=vec3(0.);
  float dist=length(P-cameraPosition);
  misura(P);guarda(P);
  // From where on the ground wears the closed wood itself (bosco): on a strong Mac right behind the trees beside the road, for the single trees that
  // stand farther off are too few to hide it. In winter on every machine from 600 m on: white ground between them was a mountain with pepper on it.
  #ifdef RICCO
  float remote=smoothstep(260.,560.,dist);
  #else
  float remote=snowCover>.5?smoothstep(600.,1500.,dist):smoothstep(2000.,4500.,dist);
  #endif
  // (up to 1.5 km from the road the finer map of the near ground has the word)
  gRiva=max(smoothstep(0.,.08,vFar.x),gNoto*smoothstep(.03,.12,gValle.z));
  if(coverRect.w>.5&&remote>0.){
    vec2 t=((P.xz-coverRect.xy)/coverRect.z)/coverSize,e=min(t,1.-t);float k=smoothstep(0.,.02,min(e.x,e.y));
    if(k>0.){vec4 cv=textureLod(coverMap,t,0.);gValle=mix(gValle,vec4(coniferAt(P.xz,gValle.x),max(woodCover(cv,P),gRiva*(1.-min(1.,cv.g+cv.b+cv.a))),gValle.zw*(1.-.6*k)),k*gNoto);if(gNoto<=0.){gValle=vec4(coniferAt(P.xz,.5),woodCover(cv,P),0.,0.);gNoto=k;}}
  }
  gCavo=vFar.y;
  if(remote<1.)c=highlandColour(P,n);
  if(remote>0.)c=mix(c,farGround(P,n,ridgeSun(P)*cloudShade(P)),remote); // (with the shade of the clouds that stand in the sky: without it a plain has no depth)
  float acqua=smoothstep(.5-max(.03,.02*gWide),.5+max(.03,.02*gWide),vFar.x);
  if(acqua>.004){
    vec3 v=(P-cameraPosition)/dist,q=vec3(.012,.02,.022)*(bounce+keyLight*.12)+mix(.12*fogTint(vec3(0.,1.,0.)),(.05+.9*pow(1.-sat(.06-v.y),5.))*fogTint(vec3(v.x,max(.04,.08-v.y),v.z)),smoothstep(600.,1600.,dist)); // (close by it lies under acqua.js and shows only as a rim at the shore: dark)
    if(snowCover>.01)q=mix(q,ghiaccio(P,ridgeSun(P),gWide),snowCover);
    c=mix(c,q,acqua);
  }
  #ifdef LEGGERO
  gl_FragColor=vec4(aerial(c,P),1.);
  #else
  // (the full game in its first minute, staffetta.js: .97 says that this ground brings its own air, as in the long program)
  gl_FragColor=vec4(aerial(c,P),mix(1.,.97,smoothstep(900.,1500.,length(P-cameraPosition))));
  #endif
}`

export const stradaLieve=pressoGLSL+strataGLSL+straggleGLSL+/*glsl*/`
uniform sampler2D weather,mirrorMap,asphaltColour,gravelMap,snowMap;
uniform highp sampler2DArray groundMap;
uniform float groundGain[10],groundReady;
uniform mat4 mirrorVP;
uniform float damp,rain;
uniform vec4 windGust;
uniform vec2 gustPath,courseLine;
// The dark under a car, and the light of its lamps on the road. q: metres across and along it.
vec2 sotto(vec2 q){
  q=abs(q);
  float blob=(1.-smoothstep(.5,1.3,q.x))*(1.-smoothstep(1.5,2.6,q.y)),mask=1.-smoothstep(.73,1.5,length(max(q-vec2(.12,1.25),vec2(0.))));
  return vec2(1.-.93*blob,1.-.52*mask);
}
// A bus is no sports car: q as it would lie under a car of 1.9 by 4.5 m (outline s, impronta.js), and the foot of each of its tyres (axles a).
vec2 misura(vec2 q,vec4 s){q.y-=s.w;return sign(q)*max(abs(q)-s.xy+vec2(.93,2.22),0.);}
float piedi(vec2 q,vec4 a){return 1.-.5*(1.-smoothstep(.04,.36,length(max(vec2(abs(abs(q.x)-a.x),min(abs(q.y-a.y),abs(q.y-a.z)))-vec2(.1,.08),0.))));}
void main(){
  vec3 n=normalize(N),v=cameraPosition-P;
  float dist=length(v),lane=abs(coord.x),d=coord.y;v/=dist;
  vec4 slow=texture2D(fields,vec2(coord.x*.017+.37,d*.0029)),shape=texture2D(fields,coord*vec2(.044,.018));
  float shade=surfaceLight(P,n),inside=max(paint.r,max(paint.g,paint.b));
  // How old the overlay is: one contract is 520 m long (surface.js).
  float segK=floor(d/520.),seg=d<520.*segK+520.*(.15+.7*hash21(vec2(segK,31.7)))?segK-1.:segK,age=hash21(vec2(seg,13.1));age=age*age*(3.-2.*age);
  float old=smoothstep(.45,.95,age),fresh=1.-smoothstep(.12,.38,age);
  // the scan at its true scale; whole tiles go by, so the count can start again
  vec2 at=vec2(coord.x,giro(404.)),gx=dFdx(presso),gy=dFdy(presso);
  vec4 a=textureGrad(asphaltColour,at/4.04,gx/4.04,gy/4.04);
  float shoulder=smoothstep(3.63,4.52,lane+.1*(shape.z-.5)),edgeAt=lane+.3*(.45-a.a)*(.3+.9*age),gravel=smoothstep(4.02,4.2,edgeAt),large=(shape.z-.5)*.9;
  vec3 base=a.rgb*.78*(1.+.5*large)*mix(.6,1.03,smoothstep(0.,.85,age));
  // paler wheel tracks, a dark strip between them, sealed joints across
  float inLane=1.-shoulder,tracks=(exp(-sq((lane-1.05)*3.2))+exp(-sq((lane-2.9)*3.2)))*inLane;
  base*=1.+.12*(slow.r-.5)-(.03+.07*age)*exp(-sq((lane-1.97)*2.6))*inLane+(.02+.06*age)*tracks;
  float fw=max(.002,fwidth(coord.x)),paa=max(fwidth(d),fw),tc=floor(d/13.);
  float across=abs(d-13.*tc-13.*hash21(vec2(tc,4.4))-.05*sin(coord.x*2.3+tc));
  float tar=step(hash21(vec2(tc,7.7)),.02+.42*old)*(1.-smoothstep(.012,.02+paa,across))*min(1.,.03/paa)*(1.-gravel);
  base=mix(base,vec3(.075),tar*.8);
  if(gravel>.001)base=mix(base,textureGrad(gravelMap,at/2.2,gx/2.2,gy/2.2).rgb*4.6,gravel);
  // Water: in the ruts, along the low edge and in broad patches.
  float wet=damp*(1.-inside*.442),top=wet>.01?texture2D(weather,coord*vec2(.087,.071)).g:0.;
  float water=top*.95+shape.y*.39+.083*shoulder-.3*(a.a-.4)+(exp(-sq((lane-1.15)*5.))+exp(-sq((lane-2.79)*5.)))*inLane*(.25+.75*smoothstep(.25,.85,age))*.12+smoothstep(3.35,3.95,lane)*(1.-smoothstep(4.05,4.3,lane))*.09;
  float level=water+.055*min(1.,.72*damp+.45*rain)*(1.-snowCover)+.03*rain,puddle=smoothstep(.69,.775,level)*wet*(1.-snowCover);
  float moisture=wet*sat(.28+water*.56+.45*(.4-a.a)+.24*rain);
  moisture*=1.-wet*(1.-sat(rain*5.))*.5*smoothstep(.42,.7,shape.w*.75+.35);
  // --- markings, as in surface.js ---
  float code=inside<.01?-paint.b*4.:0.,cr=floor(code+.5)*step(fwidth(code),1e-4);
  float passPlus=mod(cr,2.),passMinus=step(1.5,mod(cr,4.)),bay=coord.x>0.?step(31.5,mod(cr,64.)):step(63.5,cr),broken=coord.x>0.?passPlus:passMinus;
  float aaC=paa/12.192,dash=1.-smoothstep(.125-aaC,.125+aaC,abs(fract(d/12.192+.375)-.5));
  float walkOff=paint.g<-.1&&inside<.01?(.9+paint.g)*8.:9.,walk=0.;
  if(walkOff<2.)walk=(1.-smoothstep(.3-fw,.3+fw,abs(fract((coord.x+.3)/1.2)-.5)*1.2))*(1.-smoothstep(1.5-paa,1.5+paa,walkOff))*(1.-smoothstep(3.6,3.7,lane));
  float single=passPlus*passMinus,edge=(1.-smoothstep(.051-fw*.52,.063+fw*.54,abs(lane-3.937)))*(1.-bay);
  float centre=(1.-smoothstep(.05-fw*.5,.061+fw*.55,abs(lane-.115*(1.-single))))*mix(1.,dash,max(broken,single))*smoothstep(1.6,2.,walkOff);
  float worn=smoothstep(-.44,-.16,.6*(.5-a.a)+.41*large+.3*fresh-.1*old),white=max(edge,walk)*worn;centre*=worn;
  base=mix(base,mix(vec3(.86,.85,.81),vec3(.72,.71,.67),old),white*mix(.92,.76,old));
  base=mix(base,mix(vec3(.86,.58,.1),vec3(.72,.52,.18),old),centre*mix(.92,.76,old));
  float lines=max(white,centre);puddle*=1.-.55*lines;
  // Leaves: the wind has swept them to the edges, a few lie on the lane.
  if(snowCover<.5&&inside<.5&&dist<90.){
    float heap=smoothstep(.36,.62,textureLod(fields,vec2(coord.x*.06+.3,d*.021),0.).g),berm=smoothstep(3.1,4.1,lane);
    float much=(.05+.75*berm*berm+.2*rainCloud*berm)*(.3+.9*heap)*(1.-.7*tracks)*(1.-smoothstep(5.5,7.,lane))*(1.-.95*${altiGLSL('P.y')});
    vec4 l=textureGrad(groundMap,vec3(at*.5,1.),gx*.5,gy*.5);
    float w=smoothstep(1.02-much,1.16-much,l.a+.35*texture2D(fields,coord*vec2(1.1,.9)).r)*(1.-smoothstep(55.,90.,dist))*groundReady; // (not before the scan has come: ricca.js)
    base=mix(base,l.rgb*groundGain[1]*(1.-.3*wet),w*.92);puddle*=1.-.7*w;moisture*=1.-.5*w;
  }
  float slush=0.;
  if(snowCover>.01&&inside<.5){
    // The ploughed winter road of the long programs (neve.js), without its relief: with a snow of its own the road changed when they took over.
    const mat2 storto=mat2(.96,.28,-.28,.96);
    vec3 crumbs=textureGrad(snowMap,storto*vec2(coord.x,giro(200.))*.5,storto*gx*.5,storto*gy*.5).rgb;
    float solco,cm=fanghiglia(coord,crumbs,solco),p=length(fwidth(coord))*.7,apre=lane>2.4?1.-argine(P.xz):0.,bocca=apre*smoothstep(2.4,3.5,lane),fango=0.;
    if(bocca>0.){vec2 m=imbocco(P.xz,dot(crumbs,vec3(.3,.59,.11)));cm=mix(cm,m.x,bocca);fango=m.y;solco=mix(solco,.45,bocca);}
    slush=smoothstep(-.2-22.*p,.35+30.*p,cm)*snowCover;
    float thick=smoothstep(.1,2.6,cm),melt=(1.-slush)*max(1.-smoothstep(.16,.36,solco),smoothstep(-2.2,-.1,cm))*snowCover;
    vec4 spr=texture2D(fields,coord*vec2(.47,.083)+.7);
    float dirt=mix(.7*sat(.95*exp(-solco*solco*9.)+.75*smoothstep(2.75,3.4,lane)*(1.-smoothstep(3.7,4.3,lane)))*(.35+1.1*smoothstep(.3,.7,spr.g)),fango,bocca);
    if(lane>2.95){
      float sciolta=smoothstep(-.5,-.02,lane*${spanGLSL}-${footGLSL}-straggle(d,sign(coord.x))-1.8*apre+.35*(crumbs.g-.19))*snowCover;
      slush=max(slush,sciolta);thick=max(thick,sciolta);dirt*=1.-sciolta;melt*=1.-sciolta;
    }
    base=mix(base,vec3(.4,.39,.375)*(.8+1.2*crumbs.g),.4*(1.-slush)*smoothstep(.3,.62,spr.b+.5*(crumbs.r-.19)+.12*smoothstep(2.2,3.6,lane))*smoothstep(.2,.42,solco)*(1.-melt));
    base*=1.-.56*melt;moisture=max(moisture*(1.-slush),.52*melt);puddle*=1.-slush;lines*=1.-slush;
    base=mix(base,vec3(.77,.84,.93)*mix(vec3(.43,.45,.49),vec3(1.),thick)*mix(vec3(1.),vec3(.6,.54,.46),dirt)*(.9+1.2*(crumbs.g-.19)),slush);
  }
  if(timedRun>.5&&min(abs(d-courseLine.x),abs(d-courseLine.y))<1.&&lane<3.8){
    float s=min(abs(d-courseLine.x),abs(d-courseLine.y)),chess=step(0.,sin(coord.x*9.1)*sin(d*9.1));
    base=mix(base,vec3(.07+.8*chess),1.-smoothstep(.5,.52+paa,s));
  }
  // --- light ---
  float wood=sat(max(forest,.7*rainCloud))*(1.-inside);
  vec3 amb=ambientLight(n,P)*mix(1.,1.12-.46*smoothstep(.6,6.2,lane),wood);
  float grey=dot(amb,vec3(.2126,.7152,.0722));
  amb=mix(amb,grey*mix(vec3(1.),vec3(.93,1.,1.12),dusk),mix(.55,.8,dusk)*smoothstep(0.,.35,(amb.r-amb.b)/max(grey,1e-4)))*(.7+.3*smoothstep(.1,.6,a.a));
  amb+=max(paint,vec3(0.))*(.264+.511*(.5-.5*cos(d*.7853981634)))*(.39+.61*exp(-.094*sq(lane-2.42)));
  // cars: the dark below them, tail lamps and beams
  float ao=1.;vec3 lamp=vec3(0.);
  for(int i=0;i<7;i++){
    vec3 q3=P-(i<1?playerPos:cars[max(i-1,0)].xyz),ax=i<1?playerDir:axes[max(i-1,0)];
    if(dot(q3,q3)>1089.)continue;
    vec2 q=vec2(dot(q3.xz,vec2(-ax.z,ax.x)),dot(q3.xz,ax.xz));
    ao*=piedi(q,impronta[i+7]);q=misura(q,impronta[i]);
    vec2 dark=sotto(q);ao*=dark.x*dark.y;
    float rr=abs(q.x)-.724,brake=i<1?brakePower:cars[max(i-1,0)].w;
    lamp+=vec3(1.,.049,.021)*exp(-abs(q.y+2.25)*1.46-rr*rr*4.)*(.187+.591*brake)*lampOutput[i].z*tailGlow();
    lamp+=vec3(1.,.88,.68)*max(lampGlow,under)*(.088+.56*max(inside,lampsOn))*smoothstep(1.1,3.8,q.y)*(1.-smoothstep(5.,34.,q.y))*exp(-rr*rr/(.27+q.y*q.y*.037))*lampOutput[i].x;
  }
  base*=mix(1.,.42,smoothstep(0.,.75,max(moisture,puddle)))*(1.-.2*puddle);
  float nl=max(0.,dot(n,sun)),shaded=shade*(1.-inside);
  vec3 c=base*(amb+keyLight*(.32+.41*nl)*shaded+lamp*.84);
  c*=mix(vec3(1.),vec3(.88,.95,1.1),${rich?'':'.6*'}slush*(1.-shaded)*(1.-rainCloud)*(1.-inside));${rich?'':'if(slush>.01)c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(.92,.98,1.08),.45*slush*(1.-shaded)*(1.-inside));'}
  // --- what the water mirrors ---
  float graze=1.-sat(dot(n,v)),g5=sq(sq(graze))*graze;
  if(damp>.05&&snowCover<.5){
    vec4 clip=mirrorVP*vec4(P+reflect(-v,n)*38.,1.);
    vec2 uv=clip.xy/clip.w*.5+.5;
    float rough=(1.-puddle)*(.35+.65*(1.-moisture)),wave=rain>.02?textureLod(fields,P.xz*1.9+clock*vec2(.31,-.23),0.).g-.5:0.;
    uv+=vec2(.012*wave,.02*wave)*mix(.6,1.,puddle);
    vec3 env=clip.w<.01?bounce*mix(1.,.4,forest):textureLod(mirrorMap,clamp(uv,.002,.998),rough*3.6+1.5*smoothstep(120.,420.,dist)).rgb;
    float r=(.03+.56*g5+.05*graze)*moisture*(1.-puddle)+mix(.13,1.,g5)*puddle;
    r*=(1.-lines*.34*(1.-puddle))*smoothstep(0.,.135,damp)*(1.-.61*shoulder*(1.-puddle))*(1.-smoothstep(500.,900.,dist));
    c=mix(c,env,r);
  }
  // the sun on it: broad on dry asphalt, a path of light on wet
  vec3 R=reflect(-v,n);
  float nH=sat(dot(n,normalize(v+sun)));
  c+=keyLight*shaded*(1.-slush)*(.03*pow(nH,24.)*(1.-lines)+moisture*(1.-.85*snowCover)*(1.-rainCloud)*pow(sat(dot(normalize(R.xz+1e-4),normalize(sun.xz))),220.)*exp(-sq(R.y-sun.y)*38.)*(.4+1.6*a.a));
  c+=(fogTint(normalize(vec3(-v.x,.05,-v.z)))*(1.-.45*wood)+crownGlow*vec3(.4,.5,.6)*wood)*g5*mix(.02,.046,1.-smoothstep(.1,.42,sun.y))*(1.-moisture)*(1.-slush)*(1.-inside);
  if(snowCover>.5){
    // powder that the wind carries along
    vec2 q=P.xz-gustPath*1.35,l=vec2(dot(q,windGust.xy),dot(q,vec2(-windGust.y,windGust.x)));
    l.y+=.5*sin(l.x*.21+sin(l.x*.083)*2.);
    c=mix(c,(amb*.9+keyLight*.3*shaded)*vec3(.86,.89,.94),smoothstep(.5,.74,texture2D(fields,l*vec2(.0125,.105)).g)*(.35+.65*windGust.w)*(1.-inside)*(.16+.5*smoothstep(.8,.985,graze)));
  }
  gl_FragColor=vec4(aerial(c*ao,P),1.);
}`
