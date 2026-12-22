// Lieve • the ground and the road of the light game (leggero.js): Low, weak computers, tablets, phones.
// The same rules, tones and markings as pendio.js and surface.js, with a tenth of the work: every pixel reads two or three
// pictures of the ground instead of sixty, and what only shows close by at 4K (parallax, single cracks, normal scans) is left out.
// On the graphics inside a processor the ground took 20 of 100 ms a frame and the road 8.
// Both keep the vertex programs of the full game, so P, N, coord, vTerra, vBlock and paint mean the same here.
import {real,routeName,SPAN} from './route.js'
import {alpineSurface} from './alpine.js'
import {highland} from './crinale.js'
import {altiGLSL,rockMean} from './terreno.js'
import {geo,courseGLSL} from './rilievo.js'
import {bareGLSL} from './pendio.js'
import {farGroundGLSL} from './monti.js'
import {rich} from './leggero.js'
import {luceGLSL} from './neve.js'

const v3=a=>`vec3(${a.map(x=>x.toFixed(4)).join(',')})`
// Light and dark body colour of the road's own stone, mineral soil tint (TONE of pendio.js).
const [pale,dark,soilTint]={
  ny23a:[[.15,.16,.176],[.172,.132,.117],[1.12,.86,.72]],
  ny218:[[.345,.325,.305],[.165,.158,.156],[1.,.93,.84]],
  whiteface:[[.45,.462,.468],[.29,.303,.315],[1.1,1.07,1.02]],
  ny86:[[.25,.258,.265],[.115,.122,.13],[1.02,.95,.84]],
  ny73:[[.2,.212,.23],[.09,.098,.11],[1.,.93,.82]],
  ny9n:[[.34,.33,.315],[.2,.195,.19],[1.,.93,.84]]
}[routeName]??[[.34,.33,.31],[.2,.19,.18],[1,.93,.84]]
const lum='vec3(.3,.59,.11)',rust={ny218:1,ny23a:.18,ny9n:.5,ny73:.45,ny86:.4,whiteface:.07}[routeName]??.2,hue=routeName==='whiteface'?.1:.3 // (as in pendio.js)

// (`rich`, a strong Mac: slope and hollows of what lies on top, moss from its scan, leaves that shade one another, grain in the snow)
export const terraLieve=alpineSurface+/*glsl*/`
uniform sampler2D schist;
uniform highp sampler2DArray groundMap${rich?',groundNormal':''};
uniform float groundGain[10];
uniform float damp,lakeLevel;
uniform vec4 lakeBox;
uniform vec2 canopySample;
uniform float trapasso;
varying vec3 P,N;
varying vec2 coord;
varying vec4 vTerra;
varying float vBank,vShore;
varying vec2 vBlock;
`+highland+bareGLSL+(rich?luceGLSL+(geo.kind===1?courseGLSL:''):'')+/*glsl*/`
void main(){
  if(P.y<-1.2)discard;
  vec3 n=normalize(N),V=cameraPosition-P;
  float dist=length(V),lat=abs(coord.x),delta=coord.y-odometer,reach=abs(delta)/(delta>0.?terrainReach.x:terrainReach.y);
  if(reach>.68&&smoothstep(.878,.992,reach)>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso))discard;
  vec4 A=texture2D(fields,P.xz*.0113+.31);
  float sh=surfaceLight(P,n),steep=1.-n.y;
  vec3 c;
  if(passId>.5){
    // in mirrors, water and paint: two tones and the snow. In the road's mirror never from below: a lot a hand higher than the road lay over its own pools like yellow paint
    if(passId<1.1&&dot(n,V)<0.)discard;
    // One look at what lies on the bank, two where rock begins, and as damp as it is: the driver has it before his eyes all the time, in two even tones it was orange paint.
    float own=step(.01,vBlock.x),line=1.-smoothstep(5.5,7.2,lat),rk=mix(max(smoothstep(.36,.62,vTerra.g+.5*(A.b-.5)),smoothstep(.33,.45,steep+.16*(A.r-.5)))*smoothstep(4.9,5.6,lat),1.,own);
    bool wall=steep>.26,est=abs(n.x)>abs(n.z);
    vec3 dX=dFdx(P),dY=dFdy(P);
    vec2 uv=wall?est?P.zy:P.xy:P.xz,dx=wall?est?dX.zy:dX.xy:dX.xz,dy=wall?est?dY.zy:dY.xy:dY.xz;
    c=vec3(0.);
    if(rk<.98){
      int id=vTerra.a+.5*(A.g-.5)<.5?5:vTerra.b*(1.-own)>.5||steep+.12*(A.b-.5)>.29&&line<.5?2:1;
      vec4 s=textureGrad(groundMap,vec3(uv*.5,float(id)),dx*.5,dy*.5);
      float l=dot(s.rgb,vec3(.3,.59,.11));
      c=id==5?mix(vec3(.28,.24,.125),vec3(.13,.17,.055),.5*smoothstep(.45,.75,A.r))*(.35+2.7*l):
        id==2?s.rgb*groundGain[2]*mix(${v3(soilTint)},vec3(.62,.5,.4),vTerra.a):
        mix(mix(vec3(l),s.rgb,.7)*mix(vec3(.6,.53,.47),vec3(1.12,1.01,.87),smoothstep(.34,.6,A.a)),l*vec3(.88,.72,.52),.78*line)*groundGain[1]*(.7+.6*smoothstep(.2,.75,s.a));
      c*=.86-.3*sat(vTerra.r*2.-1.)*vTerra.a;
    }
    if(rk>.02){
      vec4 s=textureGrad(groundMap,vec3(uv*.27,10.),dx*.27,dy*.27);
      vec3 rc=mix(${v3(dark)},${v3(pale)},sat(.1+.8*A.b))*mix(1.,dot(s.rgb,vec3(.3,.59,.11))/${rockMean[0].toFixed(3)},.8)*mix(vec3(1.),vec3(.82,.76,.62),.75*vTerra.a);
      c=mix(c,rc,rk);
    }
    c*=mix(1.,.56,damp);
    c=mix(c,vec3(.72,.76,.82),snowCover*smoothstep(.5,.75,n.y));
    gl_FragColor=vec4(aerial(c*(ambientLight(n,P)+keyLight*(.079+sat(dot(n,sun)))*sh),P),1.);
    return;
  }
  vec4 cv=coverAt(P.xz);
  float bare=bareRule(cv,steep,A.r),alp=${altiGLSL('P.y')};
  // past the single trees only crowns show (pendio.js: hb)
  float hb=smoothstep(.25,.6,woodCover(cv,P.y))*(1.-bare)*(1.-alp)*max(smoothstep(110.,210.,dist),smoothstep(85.,125.,lat)*smoothstep(90.,170.,dist));
  c=vec3(0.);
  if(hb<.99){
    vec4 B=texture2D(fields,P.xz*.049+vec2(.53,.19)),C=texture2D(fields,P.xz*.31+vec2(.11,.7));
    float block=step(.01,vBlock.x),hollow=vTerra.r*2.-1.,soil=vTerra.b*(1.-block),wood=mix(vTerra.a,cv.r,smoothstep(50.,70.,lat));
    // (trees stand where the cover map has them, also where the strip beside the road was mapped open:
    // bald straw lay under them. Lawns and hay fields stay)
    wood=max(wood,smoothstep(.3,.55,cv.r+.25*(B.a-.5))*(1.-cv.g)*(1.-step(.9,cv.b))*smoothstep(6.,9.,lat));
    float brook=smoothstep(.55,.95,hollow)*smoothstep(.5,.9,soil)*(1.-smoothstep(.1,.5,vTerra.a))*(1.-smoothstep(44.,50.,lat));
    float shoulder=(1.-smoothstep(${(4.75*SPAN).toFixed(2)},${(5.5*SPAN).toFixed(2)},lat+.7*(B.r-.5)+.3*(C.r-.5)))*(1.-block);
    float verge=(1.-smoothstep(${(5.9*SPAN).toFixed(2)},${(8.4*SPAN).toFixed(2)},lat+3.4*(B.g-.5)+.8*(C.g-.5)))*(1.-block);
    float turf=max(1.-wood,verge*(1.-.35*wood)*(1.-smoothstep(.2,.35,steep)))*(1.-shoulder)*(1.-brook)*(1.-block)*(1.-alp)*(1.-soil);
    float rk=max(smoothstep(.36,.62,vTerra.g+.5*(C.b-.5)+.35*(B.a-.5)),smoothstep(.33,.45,steep+.16*(B.r-.5)+.07*(C.g-.5)));
    ${real?.treeline?`rk=max(rk,alp*smoothstep(.43,.53,.5*A.b+.35*B.r+.15*C.a+.5*vTerra.g-.12*hollow));`:''}
    rk=mix(rk*smoothstep(4.9,5.6,lat),1.,block);
    float leaf=wood*(1.-alp)*(1.-.75*soil)*(1.-smoothstep(.2,.34,steep+.12*(B.b-.5)))*(1.-.8*turf);
    float line=(1.-alp)*(1.-smoothstep(5.5,6.7+(C.r-.5),lat));
    leaf=max(leaf*mix(1.,.35+.65*smoothstep(.36,.6,.55*B.a+.45*C.g),line),.6*wood*line);
    // Laid on from above, or from the side a slope faces.
    vec3 dX=dFdx(P),dY=dFdy(P);
    bool wall=steep>.26,est=abs(n.x)>abs(n.z);
    vec2 uv=wall?est?P.zy:P.xy:P.xz,dx=wall?est?dX.zy:dX.xy:dX.xz,dy=wall?est?dY.zy:dY.xy:dY.xz;
    vec3 col=vec3(.2);float h=.5;
    ${rich?`vec3 rel=vec3(0.),e1=wall&&est?vec3(0.,0.,1.):vec3(1.,0.,0.),e2=wall?vec3(0.,1.,0.):vec3(0.,0.,1.);float cav=1.,near=1.-smoothstep(26.,44.,dist); // (finer than a pixel beyond)`:''}
    if(rk<.98){
      // what lies below, and the leaves on it
      float id=turf>.45+.2*(C.a-.5)?5.:max(shoulder,brook)>.45?4.:2.,pick=.62*B.b+.38*A.a+.22*(C.b-.5)+.32*line;
      vec4 s=textureGrad(groundMap,vec3(uv*.5,id),dx*.5,dy*.5);
      h=s.a;
      ${rich?'vec3 on=vec3(uv*.5,id);':''}
      if(id==5.){
        float gl=dot(s.rgb,${lum});
        col=mix(vec3(.17,.17,.07),vec3(.33,.27,.14),sat(.3+B.r*.8+.5*(A.r-.5)))*(.35+2.7*gl);
        col=mix(col,vec3(.13,.17,.055)*(.4+2.6*gl),.55*smoothstep(.5,.75,B.a)+.5*cv.g*(1.-wood));
        col=mix(col,vec3(.44,.35,.19)*(.35+2.7*gl),(1.-wood)*(1.-cv.g)*smoothstep(7.,10.,lat)*(.5+.4*B.g));
      }else{
        col=s.rgb*groundGain[int(id)]*mix(${v3(soilTint)},vec3(.62,.5,.4),wood*(1.-soil)*(1.-shoulder))*(.72+.56*C.r);
        if(brook>.02)col=mix(col,vec3(.25,.232,.205)*(.3+5.2*dot(col,${lum})),brook);
      }
      ${real?.treeline?`if(alp>.01){float g=dot(col,${lum});vec3 ac=vec3(.27,.27,.265)*(.35+5.*g);ac=mix(ac,vec3(.17,.105,.068)*(.5+C.r),smoothstep(.48,.58,.6*B.r+.4*C.g));ac=mix(ac,vec3(.285,.245,.15)*(.55+.9*C.a),smoothstep(.5,.58,.65*B.g+.35*C.b));col=mix(col,ac,alp);}`:''}
      if(leaf>.03){
        float il=pick<.45?1.:pick<.565?0.:7.;
        vec4 l=textureGrad(groundMap,vec3(uv*.5+.37,il),dx*.5,dy*.5);
        vec3 lc=l.rgb*groundGain[int(il)];
        lc=mix(vec3(dot(lc,${lum})),lc,.7)*mix(vec3(.6,.53,.47),mix(vec3(1.08,1.,.92),vec3(1.17,1.02,.82),smoothstep(.5,.64,B.r)),smoothstep(.34,.6,.55*C.r+.45*B.a));
        lc=mix(lc,dot(lc,${lum})*vec3(1.14,.93,.68)*(.62+.3*C.b),.78*line)*(.7+.6*smoothstep(.2,.75,l.a));
        float w=sat((leaf-.42+.8*(l.a-.5)+.5*(C.a-.5)-.35*(h-.4))*3.4+.5);
        col=mix(col,lc,w);h=mix(h,l.a,w);
        ${rich?'if(w>.5)on=vec3(uv*.5+.37,il);':''}
      }
      // moss in the damp hollows
      ${rich?`float ms=wood*(1.-alp)*(1.-shoulder)*(1.-.7*verge)*(1.-snowCover)*smoothstep(.55,.68,.5*B.g+.3*C.g+.2*A.b+.1*hollow);
      if(ms>.03){
        vec4 k=dist<60.?textureGrad(groundMap,vec3(uv*.5+.19,3.),dx*.5,dy*.5):vec4(.15,.17,.08,.5);
        float w=sat((ms-.4+.7*(k.a-h))*3.+.5);
        col=mix(col,k.rgb*groundGain[3]*mix(vec3(.62,.86,.5),vec3(.9,1.,.62),C.b),w*.9);h=mix(h,k.a,w);if(w>.5)on=vec3(uv*.5+.19,3.);
      }
      if(near>.01){
        vec2 k=textureGrad(groundNormal,on,dx*.5,dy*.5).xy*2.-1.;
        rel=(e1*k.x+e2*k.y)*near;cav=mix(1.,.48+.52*smoothstep(.12,.62,h),near);
        // what stands up shades what lies behind it under a low sun
        if(dist<14.&&sh>.02&&snowCover<.5&&rainCloud<.5)sh*=1.-.6*sat((textureGrad(groundMap,on+vec3(vec2(dot(sun,e1),dot(sun,e2))/max(dot(sun,n),.12)*.016,0.),dx*.5,dy*.5).a-h-.05)*4.)*(1.-smoothstep(8.,14.,dist));
      }`:`col=mix(col,vec3(.05,.066,.02)*(.7+.9*C.b),.7*wood*(1.-alp)*(1.-shoulder)*(1.-.7*verge)*smoothstep(.56,.68,.5*B.g+.3*C.g+.2*A.b+.1*hollow));`}
    }
    float dents=1.-smoothstep(60.,150.,dist),ao=(1.-.3*sat(hollow)*wood)${rich?'*mix(1.,cav,.85)':''};
    vec3 m=safeNorm(n+vec3((C.r-.5)*.75*dents+(B.b-.5)*.5,0.,(C.g-.5)*.75*dents+(B.a-.5)*.5)*(.35+.65*wood)*(1.-shoulder)*(1.-.7*snowCover)${rich?'*mix(1.,.5,near)+rel*.95':''});
    if(rk>.01){
      float bid=block>.5?floor(vTerra.b*255.+.5):0.,k=${geo.kind===1?'.21':'.27'};
      vec4 s=textureGrad(groundMap,vec3(uv*k+bid*vec2(.713,.537),10.),dx*k,dy*k);
      float l=dot(s.rgb,${lum})/${rockMean[0].toFixed(3)};
      ${rich?`vec3 rr=vec3(0.);
      if(near>.01){vec2 k2=textureGrad(groundNormal,vec3(uv*k+bid*vec2(.713,.537),10.),dx*k,dy*k).xy*2.-1.;rr=(e1*k2.x+e2*k2.y)*near;}`:''}
      vec3 body=mix(${v3(dark)},${v3(pale)},sat(.25+.5*(A.a*.5+B.b*.5)+(block>.5?.7*(fract(vTerra.b*9.7)-.5):.3*(B.g-.5))));
      ${rich&&geo.kind===1?`// the beds of the full game (pendio.js): grey and red sandstone, here and there softer shale under one
      // (a bed ends in an uneven line with a dark seam: ruler-straight, grey above and pink below, it was a painted wall)
      float thin,by=course(P,thin)+.2*(B.b-.5)+.13*(C.r-.5)+.05*(C.a-.5),bd=floor(by),bf=by-bd,hc=hash21(vec2(bd,3.7));
      if(block>.5){float lay=floor((vTerra.b*255.-39.5)*.25)/54.;body=vTerra.b<.11?vec3(.105,.092,.08):lay<.24?vec3(.178,.142,.131):lay<.52?vec3(.18,.182,.206):lay<.8?vec3(.172,.187,.22):vec3(.16,.177,.196);}
      else{
        float low=(.09+.24*hc+.05*(B.g-.5))*(.02+1.35*smoothstep(.38,.62,textureLod(fields,vec2((est?P.z:P.x)*.021+hc*3.7,bd*.371),1.).g));
        body=mix(${v3(pale)},${v3(dark)},smoothstep(.5,.78,hash21(vec2(bd,9.1))+.25*(A.b-.5)));
        body=mix(body,mix(vec3(.15,.082,.06),vec3(.12,.112,.105),smoothstep(.4,.7,hash21(vec2(bd,2.3))))*.8,(1.-smoothstep(low-.03,low+.03,bf))*smoothstep(.88,.66,n.y)*(1.-smoothstep(60.,140.,dist)));
        body*=1.-.5*(1.-smoothstep(.004+.02*C.g,.02+.05*C.g,min(bf,1.-bf)))*(1.-smoothstep(40.,90.,dist));
        ao*=1.-.35*(1.-smoothstep(low-.03,low+.03,bf))*smoothstep(.88,.66,n.y);
      }`:geo.kind===1?`// grey and red sandstone in level beds, dark shale between them
      float by=P.y*.55+.5*(A.r-.5)+.12*(B.g-.5),bd=floor(by),bf=by-bd,hb1=hash21(vec2(bd,9.1));
      if(block>.5){float lay=floor((vTerra.b*255.-39.5)*.25)/54.;body=vTerra.b<.11?vec3(.105,.092,.08):lay<.24?vec3(.178,.142,.131):lay<.52?vec3(.18,.182,.206):lay<.8?vec3(.172,.187,.22):vec3(.16,.177,.196);}
      else body=mix(mix(${v3(pale)},${v3(dark)},step(.62,hb1)),vec3(.12,.075,.056),(1.-smoothstep(.12,.2,bf))*smoothstep(.12,.34,steep)*.8);`:''}
      vec3 rc=body*${rich?`mix(vec3(l),s.rgb*${geo.kind===1?'vec3(.7,1.14,2.07)':'1.'}/${rockMean[0].toFixed(3)},${hue})`:'mix(1.,l,.75)'}*(.86+.3*C.a);
      ${rich?`// (iron where water dries, pale lichen where none runs)
      rc=mix(rc,rc*vec3(1.28,.86,.56),smoothstep(.52,.64,.55*B.g+.45*C.b)*smoothstep(.1,.4,steep)*${(.8*rust).toFixed(2)});
      rc=mix(rc,vec3(.4,.42,.36)*(.7+.6*s.a),smoothstep(.55,.68,C.b*.6+B.a*.4)*${geo.kind===1?'(block>.5?.09:.3)':'.42'}*(1.-snowCover));`:''}
      if(block>.5){
        // each block a shade of its own, dark where two of them meet
        float e=abs(vBlock.y),px=max(length(dX),length(dY));
        rc*=.74+.5*fract(vTerra.b*5.13+.2);
        rc*=1.-(vBlock.y<0.?.15:.72)*(1.-smoothstep(.01,.05+px,e))*min(1.,.05/max(px,.001));
        ao*=mix(vBlock.x,1.,.12);
      }
      // black where water runs down, lichen and moss where it stays damp
      float run=smoothstep(.6,.72,texture2D(fields,vec2((est?P.z:P.x)*.13,P.y*.017)).r)*smoothstep(.12,.4,steep);
      rc*=1.-.5*run;
      rc=mix(rc,mix(vec3(.06,.075,.018),vec3(.15,.18,.045),C.r)*(.7+.6*s.a),smoothstep(${rich?'.6,.84':'.55,.8'},n.y*.86+.45*(C.g-.5)+.6*(B.g-.5)+.14*wood-.1)*(.25+.65*wood)*(1.-snowCover)${rich?'*(1.-.55*smoothstep(.88,.66,n.y))':''});
      ${rich?`// (under trees a slab is dull with lichen and needle stain, and leaves lie on its treads)
      float low=wood*(1.-alp)*(1.-snowCover);
      rc=mix(rc,dot(rc,${lum})*mix(vec3(.62,.63,.55),vec3(.98,1.04,.84),C.g),.6*smoothstep(.4,.62,.55*C.a+.45*B.r)*low);
      rc=mix(rc,col*.7,.75*low*(1.-block)*(1.-smoothstep(.55,1.05,rk+.4*(C.r-.5)+.25*(s.a-.45))));`:'rc=mix(rc,col,.6*wood*(1.-alp)*(1.-block)*(1.-smoothstep(.5,1.,rk)));'}
      // (rich: stone comes out of the earth along its own bumps, with an edge; as a soft veil it was painted on)
      float w=sat((rk-.5+.55*(s.a-.45)-.2*(h-.45)*wood)*${rich?'11.':'4.'}+.5)${rich?'*(1.-.85*smoothstep(.74,.9,n.y+.25*(C.a-.5))*low)':''};
      col=mix(col*(1.-.4*rk*(1.-w)),rc,w);m=safeNorm(mix(m,n+vec3(C.r-.5,.6*(C.b-.5),C.g-.5)*.5*dents${rich?'+rr*1.1':''},w));${rich?'ao*=mix(1.,.45+.55*smoothstep(.05,.55,s.a),w*near);':''}h=mix(h,s.a,w);
    }
    float snow=0.;
    if(snowCover>.01){
      snow=smoothstep(.56,.74,mix(m.y,n.y,.45)+.1*(h-.5)+.09*(C.b-.5)+.05*hollow)*snowCover;
      snow=max(snow*(1.-.5*smoothstep(.6,.72,.55*C.g+.45*B.b+.1*(h-.5))*(1.-.6*verge)*(1.-smoothstep(90.,220.,dist))),smoothstep(.03,.2,vBank));
      ${rich?`vec3 crust=vec3(B.r-.5,0.,B.g-.5)*.3+vec3(C.r-.5,0.,C.b-.5)*.4*dents;
      if(dist<26.){vec2 k=textureGrad(groundNormal,vec3(uv*.5,9.),dx*.5,dy*.5).xy*2.-1.;crust+=(e1*k.x+e2*k.y)*.6*(1.-smoothstep(16.,26.,dist));}
      m=safeNorm(mix(m,safeNorm(n+crust),snow));ao=mix(ao,1.-.2*sat(hollow),snow);`:`col=mix(col,newSnow(C.r,sh,sat(.6*hollow)),snow);
      m=safeNorm(mix(m,safeNorm(n+vec3(B.r-.5,0.,B.g-.5)*.4),snow));ao=mix(ao,1.,snow);`}
    }
    // the foot of a shore, and everything after rain
    float strand=max(vShore,all(lessThan(abs(P.xz-lakeBox.xy),lakeBox.zw))?1.-smoothstep(.1,.8,abs(P.y-lakeLevel)):0.),wet=sat(damp+.8*strand)*(1.-snow);
    col*=mix(1.,.56,wet);
    float nl=dot(m,sun);
    c=col*(ambientLight(m,P)*ao+keyLight*(max(0.,(nl+.1)/1.1)+.05*ao)*sh);
    if(wet>.05){
      // a film that shines where one looks along it
      vec3 H=safeNorm(sun+V/dist);
      ${rich?`// (water fills the grain: it lies smoother than the stone under it, or every rib of a wet slab shone white)
      vec3 mw=safeNorm(mix(m,n,.75));
      c+=(mix(bounce,vec3(dot(bounce,${lum})),.5)*.35+keyLight*sh*pow(sat(dot(mw,H)),40.)*1.4)*wet*(.03+.5*pow(1.-sat(dot(mw,V/dist)),5.))*(.4+.6*smoothstep(.4,.7,h));`:`c+=(bounce*.35+keyLight*sh*pow(sat(dot(m,H)),40.)*1.4)*wet*(.03+.5*pow(1.-sat(dot(m,V/dist)),5.))*(.4+.6*smoothstep(.4,.7,h));`}
    }
    if(snow>.01)c${rich?'=mix(c,neveLuce(P,m,sh,ao),snow)':'*=mix(vec3(1.),vec3(.88,.95,1.1),snow*(1.-sh)*(1.-rainCloud))'};
  }
  if(hb>0.){
    vec4 tl=terrainLight(P);
    c=mix(c,highlandColour(P,n)*mix(1.,.55+.45*tl.y,tl.w),hb);
  }
  gl_FragColor=vec4(aerial(c,P),1.);
}`

// The survey ground past the chunks beside the road (real-far.js): woods and lakes, and the even land behind them.
export const lontanoLieve=alpineSurface+/*glsl*/`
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
  float remote=smoothstep(2000.,4500.,length(P-cameraPosition));
  misura(P);
  if(remote<1.)c=highlandColour(P,n);
  if(remote>0.)c=mix(c,farGround(P,n,ridgeSun(P)),remote);
  if(vFar.x>.5)c=vec3(.012,.02,.022)*(bounce+keyLight*.12)+.12*fogTint(vec3(0.,1.,0.));
  gl_FragColor=vec4(aerial(c,P),1.);
}`

export const stradaLieve=/*glsl*/`
uniform sampler2D weather,mirrorMap,asphaltColour,gravelMap;
uniform highp sampler2DArray groundMap;
uniform float groundGain[10];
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
void main(){
  vec3 n=normalize(N),v=cameraPosition-P;
  float dist=length(v),lane=abs(coord.x),d=coord.y;v/=dist;
  vec4 slow=texture2D(fields,vec2(coord.x*.017+.37,d*.0029)),shape=texture2D(fields,coord*vec2(.044,.018));
  float shade=surfaceLight(P,n),inside=max(paint.r,max(paint.g,paint.b));
  // How old the overlay is: one contract is 520 m long (surface.js).
  float segK=floor(d/520.),seg=d<520.*segK+520.*(.15+.7*hash21(vec2(segK,31.7)))?segK-1.:segK,age=hash21(vec2(seg,13.1));age=age*age*(3.-2.*age);
  float old=smoothstep(.45,.95,age),fresh=1.-smoothstep(.12,.38,age);
  // the scan at its true scale; whole tiles go by, so the count can start again
  vec2 at=vec2(coord.x,d-404.*floor(d/404.)),gx=dFdx(coord),gy=dFdy(coord);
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
    float w=smoothstep(1.02-much,1.16-much,l.a+.35*texture2D(fields,coord*vec2(1.1,.9)).r)*(1.-smoothstep(55.,90.,dist));
    base=mix(base,l.rgb*groundGain[1]*(1.-.3*wet),w*.92);puddle*=1.-.7*w;moisture*=1.-.5*w;
  }
  float slush=0.;
  if(snowCover>.01&&inside<.5){
    vec4 drift=texture2D(fields,vec2(coord.x*.21,d*.0131)),clump=texture2D(fields,coord*vec2(.19,.09)+.61);
    float track=exp(-sq((abs(lane-1.97+.16*(drift.r-.5)+.09*sin(d*.021+drift.g*2.))-.82)/(.29+.08*drift.b)));
    float cover=.52+.7*(clump.g-.5)-1.32*track+.6*smoothstep(3.05,3.85,lane)+.3*(1.-smoothstep(.25,.75,lane))+1.4*smoothstep(3.98,4.4,lane+.25*(clump.r-.5));
    slush=smoothstep(.3,.72,cover)*snowCover;
    base=mix(base,mix(vec3(.5,.5,.5),vec3(.77,.872,1.01),smoothstep(.5,.9,cover)),slush);
    base*=1.-.9*slush*(1.-slush)*snowCover;
    moisture=max(moisture*(1.-slush),snowCover*.72*track*(1.-slush));puddle*=1.-slush;lines*=1.-slush;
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
    vec2 q=vec2(dot(q3.xz,vec2(-ax.z,ax.x)),dot(q3.xz,ax.xz)),dark=sotto(q);
    ao*=dark.x*dark.y;
    float rr=abs(q.x)-.724,brake=i<1?brakePower:cars[max(i-1,0)].w;
    lamp+=vec3(1.,.049,.021)*exp(-abs(q.y+2.25)*1.46-rr*rr*4.)*(.187+.591*brake)*lampOutput[i].z*tailGlow();
    lamp+=vec3(1.,.88,.68)*max(lampGlow,under)*(.088+.56*max(inside,lampsOn))*smoothstep(1.1,3.8,q.y)*(1.-smoothstep(5.,34.,q.y))*exp(-rr*rr/(.27+q.y*q.y*.037))*lampOutput[i].x;
  }
  base*=mix(1.,.42,smoothstep(0.,.75,max(moisture,puddle)))*(1.-.2*puddle);
  float nl=max(0.,dot(n,sun)),shaded=shade*(1.-inside);
  vec3 c=base*(amb+keyLight*(.32+.41*nl)*shaded+lamp*.84);
  c*=mix(vec3(1.),vec3(.88,.95,1.1),slush*(1.-shaded)*(1.-rainCloud)*(1.-inside));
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
  c+=keyLight*shaded*(1.-slush)*(.03*pow(nH,24.)*(1.-lines)+moisture*(1.-rainCloud)*pow(sat(dot(normalize(R.xz+1e-4),normalize(sun.xz))),220.)*exp(-sq(R.y-sun.y)*38.)*(.4+1.6*a.a));
  c+=(fogTint(normalize(vec3(-v.x,.05,-v.z)))*(1.-.45*wood)+crownGlow*vec3(.4,.5,.6)*wood)*g5*mix(.02,.046,1.-smoothstep(.1,.42,sun.y))*(1.-moisture)*(1.-slush)*(1.-inside);
  if(snowCover>.5){
    // powder that the wind carries along
    vec2 q=P.xz-gustPath*1.35,l=vec2(dot(q,windGust.xy),dot(q,vec2(-windGust.y,windGust.x)));
    l.y+=.5*sin(l.x*.21+sin(l.x*.083)*2.);
    c=mix(c,(amb*.9+keyLight*.3*shaded)*vec3(.86,.89,.94),smoothstep(.5,.74,texture2D(fields,l*vec2(.0125,.105)).g)*(.35+.65*windGust.w)*(1.-inside)*(.16+.5*smoothstep(.8,.985,graze)));
  }
  gl_FragColor=vec4(aerial(c*ao,P),1.);
}`
