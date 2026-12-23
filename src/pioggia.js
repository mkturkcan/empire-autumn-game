import * as T from 'three'
import {quad,preserveTags} from './weather.js'
import {roadPoint,heading,grade,bank,real} from './route.js'
import {LampGlow,Drumming} from './bagliori.js'
import {Temporale} from './temporale.js'
import {Schizzi} from './schizzi.js'
import {Pennacchio} from './pennacchio.js'
import {lite} from './leggero.js'
import {vento,ventoGLSL} from './vento.js'
import {sgocciola} from './stille.js'

// Pioggia: the shared wet state, the falling rain and the water on the camera.
//
// Shared uniforms (on the LightRig object `u`, one place for every module):
//   u.wet       0..1  surface wetness (same object as u.damp)
//   u.puddle    0..1  standing-water level in the low spots (climate.js)
//   u.rainRate  0..1  falling-rain rate (same object as u.rain)
//   u.windGust  vec4  xz wind direction (unit), speed m/s, gust 0..1
//
// Everything here is drawn outside the scene pass and joined in the film
// pass (optics.js, develop), after the temporal resolve and before the tone
// curve: a streak that lives for one frame would otherwise be clamped away
// as noise, and a drop on the glass would smear.
//   lensDrops  the beads as a height field: weight, slope, size
//   lensScene  last frame, small and soft: what a bead shows upside down
//   rainNear   the drops falling within 16 m (scroscio.js): sky-lit cover in
//              alpha, light of lamps and sun in rgb
// Rain farther off is three procedural sheaths round the direction it
// falls in as seen from the moving car, and the curtains of the showers.

const {sin,cos,min,max,abs,sqrt,cbrt,floor,hypot}=Math
const storms=real&&!lite // the curtains ride on the fronts that bend the trees (vento.js)
export const lensUniforms={
  clock:{value:0},
  lensDrops:{value:null},lensScene:{value:null},rainNear:{value:null},
  lensFrame:{value:new T.Vector2(1,1)}, // 1/pixels of the scene picture, for the panes of the cockpit
  // x on, y mist film, z forward lens (hood/bumper) vs chase, w clear air
  lensRain:{value:new T.Vector4()},
  // xy tangent of the half field, z metres fallen, w rate
  rainLens:{value:new T.Vector4(1,1,0,0)},
  // apparent fall (view space) and two directions across it
  rainFall:{value:new T.Vector3(0,-1,0)},rainSide:{value:new T.Vector3(1,0,0)},rainFore:{value:new T.Vector3(0,0,1)},
  // two directions of the world across the way the rain really falls, for the showers in the distance
  hangSide:{value:new T.Vector3(1,0,0)},hangFore:{value:new T.Vector3(0,0,1)},
  // own headlights: forward offset of the lamps from the eye, eye height over them, power
  rainBeam:{value:new T.Vector4()},
  // what a drop shows of the sky and the land behind it, metres it falls while the shutter is open;
  // the grey of a curtain; the sun in view space with how much of it reaches the drops; its light
  rainTone:{value:new T.Vector4(.3,.32,.35,.06)},rainHaze:{value:new T.Vector3(.3,.33,.38)},
  rainSun:{value:new T.Vector4(0,1,0,0)},rainKey:{value:new T.Vector3()},rainGain:{value:3.6},
  lensSky:{value:new T.Vector3(.5,.52,.55)},
  // The gust fronts seen by the camera: metres along and across the wind of
  // a point in view (offset in w), and how much of the rain they carry.
  gustMap:{value:null},gustS:{value:new T.Vector4()},gustC:{value:new T.Vector4()},gustK:{value:0},leafOn:{value:0},
  // steam off a warm wet road: its plane from the eye (normal, height),
  // direction and station, light and amount, lateral place and drift
  steamUp:{value:new T.Vector4(0,1,0,2)},steamWay:{value:new T.Vector4(0,0,-1,0)},
  steamTone:{value:new T.Vector4()},steamRow:{value:new T.Vector4()},steamSun:{value:new T.Vector3(0,1,0)},bowTone:{value:new T.Vector4()}
}
// (read when the film pass takes these uniforms: the table of the wind is not made before the lights are)
if(storms)for(const k of ['ventoA','ventoB','ventoC','ventoD','ventoE','ventoRect','ventoMap','ventoTab','ventoPari','ventoRun','ventoOmbra'])
  Object.defineProperty(lensUniforms,k,{enumerable:true,get:()=>vento.uniforms()[k]})
// Far off a shower falls in shafts, fine ones in broad ones, all along the way the drops take. They hang in the valley and lean with the wind; the drops
// at the car come toward it. (Turned about that way too, the shafts were straight dark bars across the mist, all from the point the car drives to.)
const shafts=run=>/*glsl*/`
  uniform vec3 hangSide,hangFore;
  float shaftAt(vec3 r){
    vec2 q=vec2(dot(r,hangSide),dot(r,hangFore));
    float l=dot(q,q),turn=l>1e-8?atan(q.y,q.x)*.15915494+.5:.5;
    float s=textureLod(gustMap,vec2(turn*9.+${run?'ventoRun*.0009765625':'gustS.w*.0011'},.37),0.).g*.6+textureLod(gustMap,vec2(turn*37.-${run?'ventoRun*.001953125':'gustS.w*.0023'},.71),0.).r*.4;
    return mix(1.,.55+1.2*smoothstep(.34,.66,s),smoothstep(.0064,.09,l));
  }
`
// Composite helpers, compiled into optics' film pass.
export const lensGLSL=(storms?'\n  uniform float clock;\n'+ventoGLSL:'')+/*glsl*/`
${lite?'':'  uniform sampler2D lensDrops,lensScene,rainNear;\n'}  uniform vec4 lensRain,rainLens,rainBeam,rainTone,rainSun;
  uniform vec3 rainHaze,rainKey;
  uniform float rainGain;
  uniform sampler2D gustMap;
  uniform vec4 gustS,gustC;
  uniform float gustK,leafOn;
  uniform vec3 lensSky,rainFall,rainSide,rainFore;
  uniform vec4 steamUp,steamWay,steamTone,steamRow;
  uniform vec3 steamSun;
  uniform vec4 bowTone; // light, strength; the storm has one too, before everything beyond its drops
  float lensSq(float x){return x*x;}
  float lensHash(float n){return fract(sin(n*91.317)*43758.5453);}
  vec2 lensBend(vec2 uv){return uv;}
  // A bead is a short-focus lens: Snell through its curved face shows the
  // scene upside down, and past the critical angle the rim goes dark. On the
  // coated glass of a lens water spreads: such a drop is flat, turns over only
  // what stands right behind it and has no dark ring (a round one, with the
  // whole street and the sky in it, looks like a glass marble).
${lite?'  vec3 lensShade(vec3 c,vec2 uv){return c;} // (no drops on the lens)\n':/*glsl*/`  vec3 lensShade(vec3 c,vec2 uv){
    if(lensRain.x<=0.)return c;
    c=mix(c,textureLod(lensScene,uv,2.).rgb,.07*lensRain.y); // wet glass: a breath of haze
    vec4 tap=texture2D(lensDrops,uv);
    if(tap.r<.0004)return c;
    float k=sqrt(tap.r),size=tap.a/tap.r;
    vec2 s=tap.gb/tap.r;
    // Nothing on the glass of a lens is in focus, least of all behind the
    // chase camera's long one: soft at the rim, the picture inside a blur.
    float soft=${real?'1.-.55*lensRain.z':'0.'};
    float edge=smoothstep(.02,.02+max(min(.5,2.2*displayPixel.y/size),.9*soft),k);
${real?`    if(lensRain.z<.5){
      // The front glass of a camera that looks down the road is far out of focus: a drop on it is no
      // thing with a picture inside (those hung in the sky like saucers), there the view is only soft
      // and gathers a little of the sky at its foot.
      vec3 blur=textureLod(lensScene,clamp(uv-s*size*vec2(1./aspect,1.)*1.2,vec2(.01),vec2(.99)),2.4).rgb;
      return mix(c,blur+lensSky*.07*smoothstep(.1,1.1,-s.y),.6*lensRain.x*smoothstep(.06,.98,k));
    }
`:''}    float a=length(s),sn=a/sqrt(1.+a*a),out1=1.33*sn;
    float dev=asin(min(out1,.999))-asin(sn);
    vec2 at=uv-s/max(a,1e-4)*dev*vec2(1./aspect,1.)*1.25*mix(1.,.34,soft);
    // Outside the frame there is more of the same: sky above, road below.
    at=clamp(at,vec2(.01),vec2(.99));
    vec3 inside=textureLod(lensScene,at,mix(1.1,${real?'1.9':'.9'}+.8*smoothstep(.15,.85,out1),soft)).rgb;
    float rim=smoothstep(.86,1.03,out1),clear=lensRain.w;
    // What a bead gathers is about as bright as the scene it stands before.
    // In clear air, and low in the picture, it must never look like a blot.
    if(clear>0.||uv.y<.45)inside=max(inside,textureLod(lensScene,uv,3.5).rgb*mix(.8*(1.-smoothstep(.2,.45,uv.y)),.95,clear)*step(.01,soft));
    inside*=1.03-mix(.86,.05,min(1.,1.4*soft))*rim;
    // The sky over the camera catches on the shoulder of the bead.
    vec2 g=s-vec2(-.34,.52);
    inside+=lensSky*(mix(.95,.08,soft)*exp(-dot(g,g)*mix(90.,12.,soft))+mix(.05,.3,clear)*mix(1.,.5,soft)*smoothstep(.2,.9,-s.y));
    return mix(c,inside,edge*lensRain.x*(1.-${real?'.5*soft*soft':'.14*soft'}));
  }
`}  float steamNoise(vec2 p){
    vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
    float n=i.x+i.y*57.; // whole numbers: the hash magnifies any rounding into a seam
    return mix(mix(lensHash(n),lensHash(n+1.),f.x),mix(lensHash(n+57.),lensHash(n+58.),f.x),f.y);
  }
  // The sun is out and the road still wet: vapour lifts off the asphalt in
  // wisps, waist high. They stand on lines across the road, three metres
  // apart and fixed to it, so they rise and go by as the car does. Bright
  // against the sun, hardly there with the sun behind the eye.
  vec3 steam(vec3 c,vec3 r,vec2 uv,float dist){
    float fall=dot(steamUp.xyz,r),h=steamUp.w,S=${real?'.95':'1.5'},go=dot(r,steamWay.xyz);
    if(go<.25||h>S&&fall>-.004)return c;
    float t0=h>S?(S-h)/fall:.3,t1=min(fall<0.?min(dist,-h/fall):dist,52.);
    if(t1<=t0)return c;
    float across=dot(r,cross(steamWay.xyz,steamUp.xyz)),first=ceil((steamWay.w+go*t0)/3.),a=0.;
    for(int i=0;i<7;i++){
      float k=first+float(i),t=(k*3.-steamWay.w)/go;
      if(t>t1)break;
      float y=(h+fall*t)/S,x=across*t+steamRow.x,s=lensHash(k+3.);
      if(y>1.)continue;
      vec2 q=vec2(x*${real?'.52':'.85'}+floor(s*40.)+steamRow.z-y*.7,y*1.15-steamRow.y*(.8+.5*s)+floor(s*977.));
      float n=steamNoise(q)*.6+steamNoise(q*2.3+.37)*.4;
      a+=smoothstep(${real?'.3,.95':'.46,.86'},n)*smoothstep(0.,${real?'.55':'.3'},y)*(1.-y)*(1.-smoothstep(3.2,4.7,abs(x)))*smoothstep(4.,11.,t)*(1.-smoothstep(28.,52.,t));
    }
    ${lite?/*glsl*/`vec2 o=vec2(.017,.017*aspect); // (a mean of five instead of a small copy of the picture with all its octaves)
    vec3 seen=.28*texture2D(accumulated,uv).rgb+.18*(texture2D(accumulated,uv+o*vec2(1.,.4)).rgb+texture2D(accumulated,uv+o*vec2(-.4,1.)).rgb+texture2D(accumulated,uv-o*vec2(1.,.4)).rgb+texture2D(accumulated,uv-o*vec2(-.4,1.)).rgb);`
      :'vec3 seen=textureLod(lensScene,uv,3.).rgb;'}
    float away=max(dot(normalize(r),steamSun),0.),lit=smoothstep(${real?'.03,.11':'.02,.09'},dot(seen,vec3(.333))/max(steamTone.g,1e-4));
    // (only where the sun lies on the road: in the shade it was brown smoke)
    a=(1.-exp(-a*.9))*steamTone.w*(.3+.7*away*away)*${real?'lit':'(.35+.65*lit)'};
    return mix(c,${real?'mix(lensSky*.85,steamTone.rgb*(.34+.5*away*away*away),lit)':'steamTone.rgb*(.34+.5*away*away*away)*(.4+.6*lit)'},a); // (in the shade it has the light of the sky: with that of the sun it was brown dust)
  }
  // The shower has moved off and the sun looks in under the cloud. On the side
  // away from it the drops still falling out there throw the bow, 42 degrees
  // round the point opposite, red outside; the second one, fainter and turned
  // about, at 52. It stands in the rain, so before the far slopes too, torn
  // where the shower is thin and strongest toward its feet.
  vec3 spettro(float t){
    vec3 a=(t-vec3(.94,.58,.24))/vec3(.27,.24,.23);a=exp(-a*a);a.r+=.22*exp(-lensSq((t+.02)/.16));
    return a;
  }
  vec3 bow(vec3 c,vec3 r,float far){
    float deg=acos(clamp(-dot(r,steamSun),-1.,1.))*57.2958;
    if(deg<32.||deg>54.6||far<60.)return c;
    vec3 side=normalize(cross(steamSun,steamUp.xyz));
    float turn=atan(dot(r,side),dot(r,cross(side,steamSun)));
    float torn=smoothstep(.22,.7,steamNoise(vec2(turn*2.1+17.,deg*.03+4.)))*mix(.5,1.,smoothstep(.25,1.1,abs(turn)));
    vec3 a=spettro((deg-40.2)/2.3)+.26*spettro((53.8-deg)/3.4)+.1*smoothstep(32.,39.,deg)*(1.-smoothstep(39.6,40.6,deg));
    float s=torn*mix(smoothstep(150.,1100.,far),smoothstep(60.,420.,far),step(.004,rainLens.w))*bowTone.w;
    // (its outer edge is red, not pink: there the drops send no blue back, and less of the blue air behind them is seen)
    c*=1.-vec3(0.,.03,.14)*exp(-lensSq((deg-42.7)/.6))*min(1.,s);
    return c+bowTone.rgb*a*s*.05;
  }
  // How hard it rains at a place before the camera: the travelling fronts
  // that bend the crowns and the grass. A sheet of rain leans with its fall,
  // so it is read where its drops will land.
  float rainFront(vec3 p){
    vec2 l=vec2(dot(p,gustS.xyz)+gustS.w,dot(p,gustC.xyz)+gustC.w);
    ${storms?'return ventoGust(ventoSheet(ventoTL(l),0.,0.,16.).z);':''}
    float g=textureLod(gustMap,l*vec2(.0105,.0052)+vec2(.31,.17),0.).r*.62+textureLod(gustMap,l*vec2(.034,.021)+.73,0.).g*.38;
    return smoothstep(.36,.68,g);
  }
${lite?'  uint mescola(uint x){x=(x^(x>>15))*742196333u;x=(x^(x>>12))*695872825u;return x^(x>>15);}\n':''}  uint pcg(uint v){uint s=v*747796405u+2891336453u,w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
  vec2 dropDice(float i,float j,int k){uint a=pcg(uint(int(i))+pcg(uint(int(j))+pcg(uint(k))));return vec2(a&65535u,a>>16u)*(1./65535.);}
${shafts(storms)}  // The rain behind the single drops of scroscio.js: three sheaths of drops round the
  // direction it falls in, finer than a pixel, and beyond them the showers: every
  // front of gusts carries denser rain through the valley, a grey curtain that leans with its fall.
  vec3 rainSheets(vec3 c,vec2 uv,float code){
    if(rainLens.w+steamTone.w+bowTone.w+leafOn<=.004)return c;
    float zz=1.-code*code*.3156167;
    float dist=lensClip.x/max(1e-6,1.-zz+zz*lensClip.x/lensClip.y);
    vec3 r=vec3((uv*2.-1.)*rainLens.xy,-1.);
    if(steamTone.w>.004)c=steam(c,r,uv,dist);
    if(bowTone.w>.004){float l=length(r);c=bow(c,r/l,dist*l);}
    // After the rain the leaves go on dripping. (The light game draws the near drops onto the finished picture: scroscio.js, sopra.)
${lite?'    if(rainLens.w<=.004)return c;\n':/*glsl*/`    vec4 near=texture2D(rainNear,uv);
    if(rainLens.w<=.004){
      if(leafOn>.004)c=mix(c,rainTone.rgb*1.6,near.a)+near.rgb*near.rgb*4.;
      return c;
    }
`}    float rl=length(r),far=dist*rl;r/=rl;
    float ca=dot(r,rainFall);
    vec2 q=vec2(dot(r,rainSide),dot(r,rainFore));
    float sa=length(q),turn=atan(q.y,q.x)*.15915494+.5;
    // Light that a drop there throws on toward the eye.
    float to=max(0.,dot(r,rainSun.xyz)),to4=to*to*to*to;
    vec3 spark=mix(vec3(dot(rainKey,vec3(.3,.59,.11))),rainKey,.5)*(rainSun.w*(.11+.5*to4+2.6*to4*to4*to4));
    float acc=0.,lit=0.,here=.5,sheet=0.,fine=min(1.,sqrt(.00067/max(displayPixel.y,.00067)));
${lite?/*glsl*/`    // One sheath, 10.5 metres round the eye. Whether a thread runs through this pixel at all is asked first: seven of eight need nothing more.
    float along=10.5/max(sa,.03);
    if(sa>.03&&far>along*.97){
      float col=turn*1100.,id=floor(col);
      uint a1=mescola(uint(int(id))+77u);
      float y=(10.5*ca/sa-rainLens.z)/.65+float(a1>>16)*(17./65536.),cell=floor(y),seg=(y-cell-.5)*.65;
      uint a2=mescola(a1+uint(int(cell))*2654435769u);
      vec2 h=vec2(a2&65535u,a2>>16)*(1./65535.);
      float pix=along*max(displayPixel.y,.00067)*rainLens.y/rl,soft=.0034*max(0.,1.-along*.143),w=sqrt(1.7e-6+soft*soft+1.2*pix*pix);
      float x=((col-id-.5-(h.y-.5)*max(0.,.72-36.68*w))*.05998-(fract(h.x*71.3)-.5)*.17*seg)/w;
      if(abs(x)<1.){
        float front=mix(.45,rainFront(r*along),smoothstep(.16,.5,sa));
        if(h.x<=(.5+.35*rainLens.w)*mix(1.,.35+1.1*front,gustK)){
          vec2 k=fract(h.yx*vec2(19.7,43.1)+h*3.1);
          float len=rainTone.w*sa,l=.5*rainTone.w*(.4+1.1*k.y),line=1.-x*x,s=1.-smoothstep(l*.35,l+w,abs(seg-(h.x-.4)*.3));
          acc=line*line*s*smoothstep(along*.97,along*1.03,far)*min(.27,5.3e-6/(1.066*w*(.78*len+1.07*w))*rainGain*3.)*smoothstep(.12,.6,sa)*min(2.5,-.7*log(.006+k.x));
          if(rainBeam.z>.01){
            vec3 p=r*along;
            float f=-p.z-rainBeam.x,yy=p.y+rainBeam.y;
            lit=acc*smoothstep(.5,4.,f)*exp(-lensSq(p.x/(.9+.33*max(f,0.))))*(1.-smoothstep(-.1,.35+.03*max(f,0.),yy))/(1.+f*f*.004);
          }
        }
      }
    }
`:/*glsl*/`    if(sa>.03)for(int i=0;i<3;i++){
      float D=i==0?10.5:i==1?19.:36.,count=i==0?1100.:i==1?1700.:2500.,along=D/sa;
      float open=smoothstep(along*.97,along*1.03,far);
      if(open<=0.)continue;
      // Along the axis of the fall every sheath shrinks to a point: no fronts there, they closed to rings.
      float front=mix(.45,rainFront(r*along),smoothstep(.16,.5,sa));
      if(i==0)here=front;
      float col=turn*count,id=floor(col),lane=dropDice(id,3.,i).x;
      float y=(D*ca/sa-rainLens.z)/.65+lane*17.,cell=floor(y),seg=(y-cell-.5)*.65;
      vec2 h=dropDice(id,cell,i+5),k=fract(h.yx*vec2(19.7,43.1)+h*3.1);
      if(h.x>(.5+.35*rainLens.w)*mix(1.,.35+1.1*front,gustK))continue;
      // Widths in metres: the drop, half a pixel and what the lens smears it to.
      float pix=along*max(displayPixel.y,.00067)*rainLens.y/rl,soft=.0034*max(0.,1.-along*.143),w=sqrt(1.7e-6+soft*soft+1.2*pix*pix),step1=6.2832*D/count;
      // (big ones fall fast, small ones drift: no two at the same slant, or they are scratches on a film)
      float x=((fract(col)-.5-(h.y-.5)*max(0.,.72-2.2*w/step1))*step1-(fract(h.x*71.3)-.5)*.17*seg)/w,len=rainTone.w*sa;
      if(abs(x)>=1.)continue;
      // Most are next to nothing, few are bright; long and short; their ends fade.
      float l=.5*rainTone.w*(.4+1.1*k.y),line=1.-x*x,s=(1.-smoothstep(l*.35,l+w,abs(seg-(h.x-.4)*.3)));
      float a=line*line*s*open*min(.27,5.3e-6/(1.066*w*(.78*len+1.07*w))*rainGain*3.)*smoothstep(.12,.6,sa)*min(2.5,-.7*log(.006+k.x));
      acc+=a;
      if(rainBeam.z>.01){
        vec3 p=r*along;
        float f=-p.z-rainBeam.x,xx=p.x,yy=p.y+rainBeam.y;
        lit+=a*smoothstep(.5,4.,f)*exp(-lensSq(xx/(.9+.33*max(f,0.))))*(1.-smoothstep(-.1,.35+.03*max(f,0.),yy))/(1.+f*f*.004);
      }
    }
`}    if(far>40.){
      // Each curtain hides a little of what is behind it: denser where the front
      // is, with the slant of the fall, and moving on with the wind.
${lite?`  #ifdef VELO
      vec4 veil3=textureLod(cortina,uv,0.);float f0=veil3.x,f1=veil3.y,f2=veil3.z,shaft=2.*veil3.w; // (worked out once for some thirty pixels: velo below)
  #else
`:''}      float f0=rainFront(r*62.),f1=far>130.?rainFront(r*150.):0.,f2=far>300.?rainFront(r*340.):0.;
      float shaft=shaftAt(r);
${lite?'  #endif\n':''}      sheet=f0*f0*.12*smoothstep(48.,75.,far)+f1*f1*.2*smoothstep(130.,180.,far)+f2*f2*.27*smoothstep(300.,420.,far);
      sheet*=shaft*gustK*(1.-.75*smoothstep(.62,.95,uv.y))*rainLens.w;
      c=mix(c,rainHaze*(1.06+.25*dot(rainSun.xyz,r)*rainSun.w)+spark*.12,1.-exp(-sheet*1.25));
    }
    // (no more sun in them than this, or faint and strong ones burn out to the same white)
    // A drop holds the light of the whole sky: a bright thread before dark woods, but before the sky itself,
    // mist or shining water it hardly shows. (On a small picture a thread is a pixel wide, too wide: fainter.)
    float even=smoothstep(.7,2.4,dot(c,vec3(.3,.59,.11))/(dot(rainTone.rgb,vec3(.3,.59,.11))+1e-4));
    c=mix(c,max(rainTone.rgb*mix(2.1,1.25,even)+spark*.9,c*.97),min(.52,acc*fine));
    c+=vec3(1.,.93,.8)*lit*rainBeam.z*3.2;
${lite?'    return c;\n':/*glsl*/`    float gusty=mix(1.,.5+.95*here,gustK)*(1.-.5*even);
    c=mix(c,rainTone.rgb,min(.9,near.a*gusty));
    return c+near.rgb*near.rgb*4.*gusty;
`}  }
`
// The curtains of the light game. How thick the showers hang 62, 150 and 340 m off and where their shafts stand depends on the direction alone and changes slowly
// across the picture: eight reads and an arc tangent for every pixel of a 4K screen, half of what rain cost there. The small pass of optics.js (scatter)
// writes them into a second picture instead, one point for some thirty pixels, and the last pass reads that one.
export const veloGLSL=/*glsl*/`
  uniform sampler2D gustMap;
  uniform vec4 gustS,gustC,rainLens;
  layout(location=1) out highp vec4 tenda;
  float frontAt(vec3 p){
    vec2 l=vec2(dot(p,gustS.xyz)+gustS.w,dot(p,gustC.xyz)+gustC.w);
    return smoothstep(.36,.68,textureLod(gustMap,l*vec2(.0105,.0052)+vec2(.31,.17),0.).r*.62+textureLod(gustMap,l*vec2(.034,.021)+.73,0.).g*.38);
  }
${shafts(false)}  vec4 velo(vec2 uv){
    vec3 r=normalize(vec3((uv*2.-1.)*rainLens.xy,-1.));
    return vec4(frontAt(r*62.),frontAt(r*150.),frontAt(r*340.),.5*shaftAt(r));
  }
`
const dropVertex=/*glsl*/`
  attribute vec4 bead,flow;
  uniform float aspect;
  varying vec2 q;
  varying vec4 body;
  varying vec2 dir;
  void main(){
    body=vec4(bead.zw,flow.zw);
    dir=flow.xy;
    float r=bead.z,elong=flow.z;
    vec2 side=vec2(-dir.y,dir.x);
    q=position.xy*1.06;
    vec2 at=bead.xy-dir*r*elong*.5+dir*q.y*r*(1.+elong)+side*q.x*r*(1.-.2*min(1.,elong));
    gl_Position=vec4(at.x/aspect*2.-1.,at.y*2.-1.,0.,1.);
  }
`
const dropFragment=/*glsl*/`
  varying vec2 q;
  varying vec4 body; // radius, slope of the rim, stretch, seed
  varying vec2 dir;
  void main(){
    // No bead is a circle: the contact line catches on dust. A running one
    // is blunt in front and tapers behind.
    vec2 p=q;
    p.x*=1.+.5*min(1.,body.z)*max(0.,-p.y);
    float th=atan(p.y,p.x);
    p*=1.+.07*sin(2.*th+body.w*40.)+.05*sin(3.*th+body.w*91.)+.02*sin(5.*th+body.w*17.);
    float k=1.-dot(p,p);
    if(k<=0.)discard;
    // Slope of a cap: zero on top, steepest where it meets the glass.
    vec2 s=(vec2(-dir.y,dir.x)*p.x+dir*p.y/(1.+body.z*.6))*body.y;
    float w=k*k;
    gl_FragColor=vec4(w,s*w,body.x*w);
  }
`
const copyVertex=/*glsl*/`varying vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
const copyFragment=/*glsl*/`
  uniform sampler2D seen;
  uniform vec2 cell;
  varying vec2 at;
  void main(){
    vec3 c=vec3(0.);
    for(int y=0;y<4;y++)for(int x=0;x<4;x++)
      c+=min(textureLod(seen,at+(vec2(float(x),float(y))-1.5)*.25*cell,0.).rgb,vec3(24.));
    gl_FragColor=vec4(c/16.,1.);
  }
`
export const MAX=170,BEAD=['x','y','r','vx','vy','age','trail','seed','run','life','wait','way']
// Where the car sits in the chase views: its plate and tail lamps stay clear.
const onCar=(x,y)=>abs(x-.5)<.24&&y<.58
const scatter=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-floor(s)}
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}

export class Pioggia{
  constructor(u,scene){
    this.u=u
    this.splash=scene?new Splashes(scene,u,quad,preserveTags,{roadPoint,heading,grade,bank}):null
    if(scene&&real){
      this.glow=new LampGlow(scene,u)
      // (the light game has the plain crowns on the road and no drops on the lens)
      if(!lite){this.drums=new Drumming(scene,u,rng(7717));this.schizzi=new Schizzi(u);this.plume=new Pennacchio(u,lensUniforms.rainSun)}
    }
    u.wet=u.damp
    u.rainRate=u.rain
    u.puddle??={value:0}
    u.windGust??={value:new T.Vector4(.887,.462,3.2,0)}
    u.gustPath??={value:new T.Vector2()}
    lensUniforms.lensSky.value=u.bounce?.value??lensUniforms.lensSky.value
    lensUniforms.rainHaze.value=u.mist?.value??lensUniforms.rainHaze.value
    lensUniforms.rainKey.value=u.keyLight?.value??lensUniforms.rainKey.value
    this.storm=new Temporale(u,scene)
    // Beads in plain arrays, positions in frame heights; n are alive.
    // run 1 while it slides, way what is left of that in heights, wait the pause
    // before it may start again, life what a bead of a trail has left (0: a drop).
    for(const k of BEAD)this[k]=new Float32Array(MAX)
    this.n=0
    this.rnd=rng(90211)
    this.time=-1;this.mode=-1;this.film=0;this.carry=0;this.fallen=0
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    g.setIndex([0,1,2,2,3,0])
    this.beads=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage)
    this.flows=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage)
    g.setAttribute('bead',this.beads)
    g.setAttribute('flow',this.flows)
    g.instanceCount=0
    this.uniforms={aspect:{value:16/9}}
    const m=new T.ShaderMaterial({vertexShader:dropVertex,fragmentShader:dropFragment,uniforms:this.uniforms,
      depthTest:false,depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.CustomBlending,
      blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor})
    this.mesh=new T.Mesh(g,m)
    this.mesh.frustumCulled=false
    this.scene=new T.Scene()
    this.scene.add(this.mesh)
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const map=(mips,type=T.HalfFloatType)=>new T.WebGLRenderTarget(4,4,{type,depthBuffer:false,stencilBuffer:false,
      minFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:mips})
    this.target=map(false);this.copy=map(true);this.near=map(false,T.UnsignedByteType)
    lensUniforms.lensDrops.value=this.target.texture
    lensUniforms.lensScene.value=this.copy.texture
    lensUniforms.rainNear.value=this.near.texture
    const tri=new T.BufferGeometry()
    tri.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))
    this.copyMesh=new T.Mesh(tri,new T.ShaderMaterial({vertexShader:copyVertex,fragmentShader:copyFragment,depthTest:false,depthWrite:false,
      uniforms:{seen:{value:null},cell:{value:new T.Vector2()}}}))
    this.copyMesh.frustumCulled=false
    this.fallV=new T.Vector3();this.a=new T.Vector3();this.b=new T.Vector3();this.black=new T.Color(0);this.was=new T.Color()
  }
  // Wind: a steady drift from the WSW with slow gusts; rain, lens and
  // puddle shiver all read it.
  wind(t){
    const w=this.u.windGust.value
    if(real){
      // [vento] The one air of the world (vento.js): the mean speed at breast
      // height, and how far a gust has come over the car. Its fronts run on their way.
      const go=min(.1,max(0,t-(this.blown??t)))*vento.front,p=this.u.gustPath.value;this.blown=t
      w.set(vento.dir[0],vento.dir[1],.55*vento.U*vento.on,vento.gust*vento.on);p.x+=w.x*go;p.y+=w.y*go
      return w
    }
    const gust=.5+.5*sin(t*.21)*sin(t*.077+1.3)+.15*sin(t*1.3)
    w.z=2.4+3.6*gust*this.u.rainCloud.value
    w.w=min(1,max(0,gust))
    // The way of the fronts is summed up: speed times clock would race over
    // the puddles whenever the speed changes.
    const p=this.u.gustPath.value,go=min(.1,max(0,t-(this.blown??t)))*(real?2.5+1.2*w.z:1.5+w.z) // as fast as in the trees (nature.js)
    this.blown=t;p.x+=w.x*go;p.y+=w.y*go
    return w
  }
  kill(i){
    const n=--this.n
    if(i<n)for(const k of BEAD)this[k][i]=this[k][n]
  }
  spawn(x,y,r,age=0){
    const {x:X,y:Y,r:R}=this
    // A new bead landing on another joins it.
    for(let i=0;i<this.n;i++){
      const s=(R[i]+r)*.8,dx=X[i]-x,dy=Y[i]-y
      if(dx*dx+dy*dy<s*s){R[i]=cbrt(R[i]**3+r**3);return}
    }
    if(this.n>=MAX)return
    const i=this.n++
    X[i]=x;Y[i]=y;R[i]=r;this.vx[i]=this.vy[i]=0;this.age[i]=age;this.trail[i]=0;this.run[i]=0;this.seed[i]=this.rnd()
    this.life[i]=this.way[i]=0;this.wait[i]=.15+.5*this.seed[i]
  }
  // Real roads, one thirtieth of a second. A heavy bead breaks loose, slides
  // a hand's width in jerks, loses a few drops of any size on its crooked way
  // and sticks again; what it lost is gone within half a second.
  slide(p){
    const dt=1/30,rnd=this.rnd,A=p.aspect,{x:X,y:Y,r:R,vx:VX,vy:VY,run:RUN,life:LIFE,wait:WAIT,way:WAY,seed:SEED,trail:TRAIL,age:AGE}=this
    // (behind the car the wind of the drive takes them off again: from forty kilometres an hour on that glass is clear)
    const keep=p.screen?1:max(0,1-p.speed/11)
    this.carry+=((p.screen?3.4+.2*p.speed:1.5)*p.rain+p.drip)*keep*dt
    while(this.carry>0){
      this.carry--
      const x=rnd(),y=rnd()*1.04-.02,cx=(x-.5)*2.2,cy=(y-.45)*2.4,few=p.rain<.05
      // After the rain a leaf lets one go now and then: out by the border, too light to run.
      if(few?y<.3||x>.11&&x<.89&&y<.86:cx*cx+cy*cy<1&&(!p.screen||rnd()<.86)||!p.screen&&onCar(x,y))continue
      this.spawn(x*A,y,few?.0055+.009*rnd():.0055+.021*rnd()**2.7)
    }
    const air=max(0,p.speed-7),push=air*air*(p.screen?.12:.03)
    let going=0;for(let i=0;i<this.n;i++)going+=RUN[i]
    const most=p.screen?3+floor(air*.3):2
    for(let i=this.n-1;i>=0;i--){
      AGE[i]+=dt;WAIT[i]-=dt
      const r=R[i],heavy=max(0,r-.0165)
      if(LIFE[i]>0){
        // left behind, or in front of the car: it goes
        if((LIFE[i]-=dt)<=0){LIFE[i]=1e-6;R[i]*=.68}
      }else if(!keep||!p.screen&&onCar(X[i]/A,Y[i]))LIFE[i]=.12
      let ax=(X[i]-A*.5)*push*r*(p.screen?1.6:1)+p.gust*(r-.002)*1.6
      let ay=p.screen?push*r*(1.2-.2*Y[i])-heavy*14:(Y[i]-.5)*push*r-heavy*18
      const a=hypot(ax,ay)
      if(!RUN[i]&&a>.02&&r>.0075&&WAIT[i]<=0&&LIFE[i]<=0&&going<most){RUN[i]=1;WAY[i]=.06+.11*rnd();TRAIL[i]=.012;going++}
      if(RUN[i]){
        // In jerks, and every few millimetres of glass send it another way.
        const go=(.2+min(.35,a*2.2))*(.62+.5*sin(AGE[i]*(17+9*SEED[i])+SEED[i]*40)),k=min(1,dt*14),turn=(scatter(floor(WAY[i]*31),SEED[i]*97)-.5)*.8
        let dx=a>1e-5?ax/a:0,dy=(a>1e-5?ay/a:-1)-(p.screen?0:.7);const l=max(.01,hypot(dx,dy));dx/=l;dy/=l // behind the car it is mostly weight
        VX[i]+=((dx-dy*turn)*go-VX[i])*k;VY[i]+=((dy+dx*turn)*go-VY[i])*k
        X[i]+=VX[i]*dt;Y[i]+=VY[i]*dt
        const sp=max(1e-4,hypot(VX[i],VY[i]))
        WAY[i]-=sp*dt;TRAIL[i]-=sp*dt
        if(TRAIL[i]<=0){
          TRAIL[i]=.004+.038*rnd()**2
          const b=r*(.12+.4*rnd()**2),j=(rnd()-.5)*r*.9
          if(this.n<MAX&&b>.0021){
            const m=this.n++
            X[m]=X[i]-VX[i]/sp*r*1.7-VY[i]/sp*j;Y[m]=Y[i]-VY[i]/sp*r*1.7+VX[i]/sp*j
            R[m]=b;VX[m]=VY[m]=RUN[m]=TRAIL[m]=WAY[m]=WAIT[m]=0;AGE[m]=.2;SEED[m]=rnd();LIFE[m]=.2+.3*rnd()
          }
          R[i]=cbrt(max(1e-9,r**3-(b*1.3)**3))
        }
        for(let j=this.n-1;j>=0;j--)if(j!==i&&R[j]<=R[i]&&LIFE[j]<=0){
          const s=(R[i]+R[j])*.85,ex=X[j]-X[i],ey=Y[j]-Y[i]
          if(ex*ex+ey*ey<s*s){R[i]=min(.027,cbrt(R[i]**3+R[j]**3));going-=RUN[j];R[j]=RUN[j]=0}
        }
        if(WAY[i]<=0||R[i]<.0075){RUN[i]=0;VX[i]=VY[i]=0;WAIT[i]=.5+1.6*rnd();R[i]=min(R[i],.0162);going--}
      }
      // Evaporation: slow in the rain, the lens clears in ~20 s after it; the wind helps.
      R[i]*=1-dt*(.012+.07*p.dry+.00016/max(R[i],1e-4)+(p.screen?.006*air:0))
    }
    for(let i=this.n-1;i>=0;i--)if(R[i]<.0021||Y[i]<-.06||Y[i]>1.08||X[i]<-.06||X[i]>A+.06)this.kill(i)
  }
  // One thirtieth of a second. Only running beads look at the others.
  step(p){
    const dt=1/30,rnd=this.rnd,A=p.aspect,{x:X,y:Y,r:R,vx:VX,vy:VY}=this
    this.carry+=((p.screen?3.4+.2*p.speed:3+.08*p.speed)*p.rain+p.drip)*dt
    while(this.carry>0){
      this.carry--
      // The odd fat drop among many small ones, and few of them in the
      // middle of the picture, where the road is.
      const x=rnd()*A,y=rnd()*1.04-.02,cx=(x/A-.5)*2.2,cy=(y-.45)*2.4
      if(cx*cx+cy*cy<1&&rnd()<.86)continue
      this.spawn(x,y,.0055+.021*rnd()**2.7)
    }
    const air=max(0,p.speed-7),push=air*air*(p.screen?.12:.03)
    for(let i=this.n-1;i>=0;i--){
      this.age[i]+=dt
      const r=R[i],heavy=max(0,r-.0165)
      // Airflow pushes water up and out over a forward lens; behind the car
      // the boundary layer only creeps it outward and gravity has its way.
      let ax=(X[i]-A*.5)*push*r*(p.screen?1.6:1)+p.gust*(r-.002)*1.6
      let ay=p.screen?push*r*(1.2-.2*Y[i])-heavy*14:(Y[i]-.5)*push*r-heavy*18
      if(this.run[i]||ax*ax+ay*ay>4e-4){
        const k=min(1,dt*5)
        VX[i]+=(ax-VX[i])*k+sin(this.age[i]*7.3+this.seed[i]*40)*.05*dt*abs(VY[i]+.02) // it feels for wet glass
        VY[i]+=(ay-VY[i])*k
        this.run[i]=1
        X[i]+=VX[i]*dt;Y[i]+=VY[i]*dt
        const sp=hypot(VX[i],VY[i])
        if(sp>.004){
          // It leaves a line of small beads and gathers those in its path.
          this.trail[i]+=sp*dt
          if(this.trail[i]>(.01+r*.8)*(.6+rnd())&&r>.0085){
            this.trail[i]=0
            const b=r*(.16+.2*rnd()),j=(rnd()-.5)*r*.7
            R[i]=cbrt(max(1e-9,r**3-b**3))
            if(this.n<MAX&&b>.0022){
              const m=this.n++
              X[m]=X[i]-VX[i]/sp*r*1.6-VY[i]/sp*j;Y[m]=Y[i]-VY[i]/sp*r*1.6+VX[i]/sp*j
              R[m]=b;VX[m]=VY[m]=0;this.age[m]=.2;this.trail[m]=0;this.run[m]=0;this.seed[m]=rnd()
            }
          }
          for(let j=this.n-1;j>=0;j--)if(j!==i&&R[j]<=R[i]){
            const s=(R[i]+R[j])*.85,dx=X[j]-X[i],dy=Y[j]-Y[i]
            if(dx*dx+dy*dy<s*s){R[i]=cbrt(R[i]**3+R[j]**3);R[j]=0}
          }
        }else if(heavy===0&&push===0)this.run[i]=0
      }
      // Evaporation: slow in the rain, the lens clears in ~20 s after it.
      R[i]*=1-dt*(.012+.07*p.dry+.00016/max(R[i],1e-4))
    }
    for(let i=this.n-1;i>=0;i--)if(R[i]<.0021||Y[i]<-.06||Y[i]>1.08||X[i]<-.06||X[i]>A+.06)this.kill(i)
  }
  // s: drive state; cam index; driving (cockpit) and orbit/photo flags.
  update(s,time,cam,view,aspect,inside,car){
    const u=this.u,L=lensUniforms
    this.s=s
    const t=time||0
    const w=this.wind(t)
    const rain=u.rain.value
    this.storm.update(s,t,cam,s.storm??0,rain,u.snowCover?.value??0)
    s.thunder=this.storm.thunder // audio.js
    this.inside=inside
    this.splash?.update(s,cam,rain)
    if(real)sgocciola(cam.position,rain,u.damp.value,u.snowCover?.value??0)
    this.glow?.update()
    this.drums?.update(rain,car,inside)
    const snow=u.snowfall?.value??0
    // The cockpit glass (cockpit-weather.js) owns the driver's view.
    const lens=lite||real&&view<0?-1:view<=1?0:view<=3?1:-1 // (none on the photographer's lens)
    const speed=abs(s.vel||0),dt=min(.1,max(0,t-this.time))
    if(u.runPace)u.runPace.value=speed
    this.falling(s,cam,real?rain*(1-u.under.value):0,dt)
    const covered=inside||u.under.value>.5
    const leaf=real&&rain<=.008?(u.forest?.value??0)*u.damp.value*(1-(u.snowCover?.value??0)):0
    L.leafOn.value=leaf>.116?1:0 // as weather.js draws them
    const on=lens>=0&&!covered
    // Melting flakes become small drops; canopy drips after rain.
    const p=this.p??={}
    p.aspect=aspect;p.rain=min(1,rain+.25*snow+.8*(this.plume?.wash??0));p.speed=speed;p.screen=lens===1
    p.drip=(1-min(1,rain*4))*u.damp.value*(u.forest?.value??0)*.35*(u.rainCloud.value<.5?1:.5)
    p.dry=1-min(1,rain*3+snow);p.gust=(w.w-.5)*w.z*.01
    const active=on&&(p.rain>.01||p.drip>.01||this.n)
    const jump=this.time<0||t<=0||t-this.time>.3||t<this.time||lens!==this.mode
    this.pane=inside&&(rain>.002||u.damp.value>.3&&snow<=.002) // its beads need the small picture too
    if(!active){this.n=0;L.lensRain.value.set(0,0,0,0);this.time=t;this.mode=lens;this.late=0;return}
    if(jump){
      // A cut or a still: settle the glass to its steady state.
      this.n=0;this.late=0
      this.rnd=rng(90211+floor(s.d||0))
      for(let i=0;i<270;i++)real?this.slide(p):this.step(p)
    }else{
      this.late=(this.late||0)+dt
      while(this.late>1/30){real?this.slide(p):this.step(p);this.late-=1/30}
    }
    this.time=t;this.mode=lens
    this.film+=(min(1,p.rain*(.35+.02*speed))-this.film)*(jump?1:.02)
    L.lensRain.value.set(1,this.film,lens,real?1-min(1,rain*3+snow):0)
    this.uniforms.aspect.value=aspect
    const B=this.beads.array,F=this.flows.array,ahead=this.late
    for(let i=0;i<this.n;i++){
      const vx=this.vx[i],vy=this.vy[i],sp=hypot(vx,vy),r=this.r[i],land=min(1,.55+this.age[i]*5)
      B[4*i]=this.x[i]+vx*ahead;B[4*i+1]=this.y[i]+vy*ahead;B[4*i+2]=real&&!lens?min(.075,.012+r*land*3.):r*land*(real?1.08:1) // out of focus they spread: a sharp one hung in the sky like a saucer
      B[4*i+3]=1.42-.4*min(1,r*45) // small beads stand steep, big ones sag flat
      F[4*i]=sp>1e-3?vx/sp:0;F[4*i+1]=sp>1e-3?vy/sp:-1
      F[4*i+2]=min(1.1,sp*8)+.12*min(1,r*50);F[4*i+3]=this.seed[i]
    }
    this.beads.needsUpdate=true;this.flows.needsUpdate=true
    this.mesh.geometry.instanceCount=this.n
  }
  // The rain as the moving camera sees it: its direction and the metres it
  // has come, integrated so a change of speed bends the streaks and never
  // makes them jump.
  falling(s,cam,rate,dt){
    const L=lensUniforms,w=this.u.windGust.value,a=heading(s.d||0)+(s.yaw||0),v=s.vel||0
    // [vento] in the gust the drops come in flat, in the lull they fall steeply
    const lean=w.z*(real?.6+.85*w.w:.6),f=this.fallV.set(w.x*lean-Math.sin(a)*v,-7.4-grade(s.d||0)*v,w.y*lean+Math.cos(a)*v),speed=f.length()
    this.fallen=(this.fallen+speed*dt)%2600 // whole cells of .65 m
    const sky=this.u.bounce.value,key=this.u.keyLight.value,p=L.rainTone.value
    // Under the crowns a drop has leaves over it, not the sky: darker, and no longer blue.
    const roof=this.u.forest?.value??0
    // What hangs in the air gathers light from all round, sunlit slopes as well as sky: nearly grey, not blue.
    const grey=.3*sky.x+.59*sky.y+.11*sky.z,sunny=key.x>.02?.05*(1-.75*roof):0,tint=(c,k,r)=>(grey+(c-grey)*.16)*.75*(1-r*roof)+k*sunny
    p.set(tint(sky.x,key.x,.16),tint(sky.y,key.y,.17),tint(sky.z,key.z,.24),speed/85)
    L.clock.value=this.u.clock.value
    L.rainGain.value=this.u.rainShow?.value??34
    // (no shadow map up here: under trees most drops are in the shade)
    this.a.copy(this.u.sun.value).transformDirection(cam.matrixWorldInverse)
    L.rainSun.value.set(this.a.x,this.a.y,this.a.z,key.x>.02?1-.75*(this.u.forest?.value??0):0)
    L.rainLens.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5],this.fallen,rate)
    f.divideScalar(speed).transformDirection(cam.matrixWorldInverse)
    const x=this.a.set(1,0,0);if(abs(f.x)>.9)x.set(0,1,0)
    x.addScaledVector(f,-x.dot(f)).normalize();this.b.crossVectors(f,x)
    L.rainFall.value.copy(f);L.rainSide.value.copy(x);L.rainFore.value.copy(this.b)
    f.set(w.x*lean,-7.4,w.y*lean).normalize();x.set(1,0,0).addScaledVector(f,-f.x).normalize();this.b.crossVectors(f,x)
    L.hangSide.value.copy(x).transformDirection(cam.matrixWorldInverse);L.hangFore.value.copy(this.b).transformDirection(cam.matrixWorldInverse)
    // Vapour: only in sun on a wet road, so after the rain.
    const u=this.u,mist=(u.mistLift?.value??0)*(1-u.rainCloud.value)*(1-u.under.value)*(real?1:0)
    if(mist>.01){
      const d=s.d||0,A=heading(d),V=this.a2??=new T.Vector3(),n=this.a3??=new T.Vector3()
      V.set(Math.sin(A),grade(d),-Math.cos(A)).normalize()
      n.set(Math.cos(A),bank(d),Math.sin(A)).normalize().cross(V).normalize()
      const foot=roadPoint(d,0,0),h=n.dot(foot.sub(cam.position))*-1
      L.steamRow.value.set(-(foot.x*Math.cos(A)+foot.z*Math.sin(A)),(L.steamRow.value.y+dt*.35)%1000,(L.steamRow.value.z+dt*.06*w.z)%1000,0)
      n.transformDirection(cam.matrixWorldInverse);V.transformDirection(cam.matrixWorldInverse)
      L.steamUp.value.set(n.x,n.y,n.z,h);L.steamWay.value.set(V.x,V.y,V.z,d%1000)
      const k=u.keyLight.value,b=u.bounce.value
      // An evening sun hardly warms the road: more vapour than this is a cloud of dust.
      L.steamTone.value.set(k.x+b.x,k.y+b.y,k.z+b.z,(real?.2:.8)*mist*(1-.6*u.sunPick.value.z))
      L.steamSun.value.copy(u.sun.value).transformDirection(cam.matrixWorldInverse)
    }else L.steamTone.value.w=0
    // The bow stands wherever drops still fall and the sun shines: after the shower, and in the storm where it breaks through.
    const kl=u.keyLight.value,bl=u.bounce.value,shine=lite?0:min(1,(.3*kl.x+.59*kl.y+.11*kl.z)/max(1e-3,3*grey))
    L.bowTone.value.set(kl.x+bl.x,kl.y+bl.y,kl.z+bl.z,real?max(.85*mist,.95*rate*shine):0)
    if(mist<=.01&&L.bowTone.value.w>.004){
      this.a.set(0,1,0).transformDirection(cam.matrixWorldInverse);L.steamUp.value.set(this.a.x,this.a.y,this.a.z,2)
      L.steamSun.value.copy(u.sun.value).transformDirection(cam.matrixWorldInverse)
    }
    const e=cam.matrixWorld.elements,car=this.u.playerPos.value,h=this.u.playerDir.value
    const gp=this.u.gustPath.value,o=cam.position,k=w.z*(real?.6+.85*w.w:.6)/7.4 // metres it drifts per metre it falls
    L.gustMap.value=this.u.fields?.value??null
    if(storms){
      // World x and z of where the drops land that are now at a point in view.
      const x=w.x*k,z=w.y*k,y=o.y-car.y
      L.gustS.value.set(e[0]+x*e[1],e[4]+x*e[5],e[8]+x*e[9],o.x+x*y);L.gustC.value.set(e[2]+z*e[1],e[6]+z*e[5],e[10]+z*e[9],o.z+z*y)
      L.gustK.value=L.gustMap.value?.35+.65*w.w:0
    }else{
    L.gustS.value.set(w.x*e[0]+w.y*e[2]+k*e[1],w.x*e[4]+w.y*e[6]+k*e[5],w.x*e[8]+w.y*e[10]+k*e[9],(o.x-gp.x)*w.x+(o.z-gp.y)*w.y+k*(o.y-car.y))
    L.gustC.value.set(w.x*e[2]-w.y*e[0],w.x*e[6]-w.y*e[4],w.x*e[10]-w.y*e[8],(o.z-gp.y)*w.x-(o.x-gp.x)*w.y)
    L.gustK.value=L.gustMap.value?.35+.65*w.w:0
    }
    const front=(car.x-cam.position.x)*h.x+(car.z-cam.position.z)*h.z+2.1
    L.rainBeam.value.set(front,cam.position.y-car.y-.64,this.u.lampsOn.value,0)
  }
  // rain: the near drops (weather.js), or null where they stay in the scene.
  // scene: the live part of the scene target; game: the renderer, for the last picture's depth.
  render(r,width,height,previous,rain,cam,scene,game){
    if(this.plume&&game&&this.s)this.plume.update(this.s,game.car,game.underway??game.trafficPool,game.localCars,game.trails?.sample)
    if(this.plume?.live)lensUniforms.leafOn.value=1
    const wet=lensUniforms.lensRain.value.x>0,falls=lensUniforms.rainLens.value.w>.004||lensUniforms.leafOn.value>.004
    if(scene)lensUniforms.lensFrame.value.set(1/scene.z,1/scene.w)
    const steams=lensUniforms.steamTone.value.w>.004
    if(lite&&rain?.near){
      const near=rain.near
      if(!near.eye)near.join(game.optics)
      near.inside=this.inside;near.aim(cam,height,falls)
      if(!this.pane)return // (only the panes of the cockpit want the small picture)
    }
    if(!wet&&!falls&&!steams)return
    const size=(t,k)=>{const w=max(4,Math.round(width/k)),h=max(4,Math.round(height/k));if(t.width!==w||t.height!==h)t.setSize(w,h)}
    const old=r.getRenderTarget(),alpha=r.getClearAlpha();r.getClearColor(this.was)
    r.setClearColor(this.black,0)
    if(wet){
      size(this.target,2)
      r.setRenderTarget(this.target);r.clear(true,false,false)
      if(this.n)r.render(this.scene,this.camera)
    }
    if(wet||this.pane||steams&&!lite){
      size(this.copy,8)
      if(previous){
        const c=this.copyMesh.material.uniforms
        c.seen.value=previous;c.cell.value.set(1/this.copy.width,1/this.copy.height)
        r.setRenderTarget(this.copy);r.render(this.copyMesh,this.camera)
      }
    }
    if(falls&&!(lite&&rain?.near)){
      if(rain)size(this.near,1)
      else if(this.near.width>4)this.near.setSize(4,4)
      const lands=rain&&this.schizzi&&game&&this.u.rain.value>.02&&this.u.under.value<.9&&
        this.schizzi.choose(r,game.optics,game.mainTarget,cam,game.car,this.time,this.inside,game.force||!game.optics.valid&&!this.schizzi.live)
      if(this.schizzi&&!lands)this.schizzi.live=false
      // (what lands is drawn once: the older crowns on the road and on the paint are for machines without the map)
      if(lands){this.splash.mesh.visible=false;if(this.drums)this.drums.mesh.visible=false}
      r.setRenderTarget(this.near);r.clear(true,false,false)
      if(rain?.near)rain.near.inside=this.inside
      if(rain)this.plume?.render(r,cam,previous,height,game?.view?.density||.87,this.inside)
      if(lands)this.schizzi.render(r,cam,previous,height,game.view?.density||.87)
      rain?.render(r,cam,previous,height)
    }
    r.setClearColor(this.was,alpha)
    r.setRenderTarget(old)
  }
}

// Splashes on the pavement around the camera: each slot fires a short
// one at a fresh random spot every half second or so, on the road plane
// through the car (forward with the grade, across with the bank). Only the
// first ~25 m read at all; past that a splash is under a pixel.
const splashVertex=/*glsl*/`
  uniform float clock,rain,under,splashBend;
  uniform vec3 splashOrigin,splashFwd,splashSide;
  attribute vec4 seed;
  varying vec2 uv0;
  varying float fade,age,pick;
  float h(float n){return fract(sin(n)*43758.5453);}
  void main(){
    float period=.42+.5*seed.w;
    float t=clock/period+seed.z;
    float cycle=floor(t),life=fract(t);
    float along=(h(cycle*12.9898+seed.x*91.7)-.3)*34.;
    // (on the pavement only, bends and all: on a lawn a drop leaves no ring)
    float lat=(h(cycle*78.233+seed.y*57.3)-.5)*${real?'7.2':'9.4'}+.5*splashBend*along*along;
    vec3 rel=splashOrigin+splashFwd*along+splashSide*lat;
    float dist=length(rel);
    age=life/.14;
    float live=step(life,.14)*step(seed.w,rain*(1.-under));
    float big=fract(seed.w*13.7+cycle*.31);
    float size=(.011+.021*big*big)*(.6+.6*age);
    pick=seed.x+cycle*.37;
    vec3 right=normalize(cross(vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),rel));
    vec3 P=rel+right*position.x*size+vec3(0.,1.,0.)*(position.y*.5+.5)*size*1.4;
    // (most are faint, few catch the light: all alike they lay on the road like salt)
    fade=(1.-smoothstep(9.,26.,dist))*smoothstep(1.,2.1,dist)*live*(.3+.7*pow(fract(pick*7.7),3.));
    gl_Position=live>.5?projectionMatrix*vec4(mat3(viewMatrix)*P,1.):vec4(2.,2.,2.,1.);
    uv0=position.xy;
  }
`
const splashFragment=/*glsl*/`
  uniform vec3 bounce,keyLight;
  uniform float rainCloud;
  varying vec2 uv0;
  varying float fade,age,pick;
  void main(){
    // It is clear water: what an eye catches is a low ring that opens on the film, a soft knot where the drop came down, and a handful of beads, each on its own arc
    // and of its own size. (As a cup with two walls, half as bright as paper, they lay on the road like paper clips.) Nothing finer than a point is drawn, only fainter.
    float y=uv0.y*.5+.5,px=max(abs(dFdx(uv0.x)),abs(dFdy(uv0.y))),bead=max(.07,.8*px);
    float ring=(length(vec2(uv0.x,(y-.19)*4.8))-.18-.62*age)/max(.09,1.2*px),knot=length(vec2(uv0.x,(y-.1)*1.6))/max(.16,1.2*px);
    float a=.34*exp(-ring*ring)+.3*exp(-knot*knot)*(1.-smoothstep(.05,.4,age));
    for(int i=0;i<4;i++){
      float k=fract(sin(float(i)*7.13+pick*41.)*91.7)-.5,m=fract(k*97.3);
      vec2 d=vec2(uv0.x-k*(.5+1.2*age),y-.04-(1.1+1.3*m)*age*(1.25-1.1*age))/(bead*(.6+.7*m));
      a+=exp(-dot(d,d))*(.3+.5*m);
    }
    a=min(1.,a)*fade*(1.-age*age)*(1.-smoothstep(.25,1.1,px))*smoothstep(1.,.8,abs(uv0.x));
    // (no brighter than the sky that it mirrors: grey under a deck)
    gl_FragColor=vec4(bounce*.95+keyLight*.12*(1.-rainCloud),a*.5);
  }
`
export class Splashes{
  constructor(scene,u,quad,preserve,route){
    this.route=route
    const g=quad(),n=this.count=lite?2600:1400,rnd=rng(5521),seeds=new Float32Array(n*4)
    for(let i=0;i<seeds.length;i++)seeds[i]=rnd()
    g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
    this.uniforms={clock:u.clock,rain:u.rain,under:u.under,bounce:u.bounce,keyLight:u.keyLight,rainCloud:u.rainCloud,
      splashBend:{value:0},splashOrigin:{value:new T.Vector3()},splashFwd:{value:new T.Vector3()},splashSide:{value:new T.Vector3()}}
    const m=new T.ShaderMaterial({vertexShader:splashVertex,fragmentShader:'float sq(float x){return x*x;}\n'+splashFragment,
      uniforms:this.uniforms,side:T.DoubleSide,...preserve,depthTest:true})
    m.forceSinglePass=true
    const mesh=this.mesh=new T.Mesh(g,m)
    mesh.layers.set(2);mesh.name='Rain splashes';mesh.frustumCulled=false;mesh.renderOrder=204
    mesh.visible=false
    scene.add(mesh)
  }
  update(s,cam,rain){
    const mesh=this.mesh
    mesh.visible=rain>.02
    if(!mesh.visible)return
    const {roadPoint,heading,grade,bank}=this.route,d=s.d||0,a=heading(d)
    const o=roadPoint(d,0,0),u=this.uniforms
    u.splashOrigin.value.copy(o).sub(cam.position)
    const g=grade(d),b=bank(d)
    u.splashFwd.value.set(Math.sin(a),g,-Math.cos(a)).normalize()
    u.splashSide.value.set(Math.cos(a),b,Math.sin(a)).normalize()
    u.splashBend.value=(heading(d+8)-heading(d-8))/16
    mesh.geometry.instanceCount=this.count
  }
}
