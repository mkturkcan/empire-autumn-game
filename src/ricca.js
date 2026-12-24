// Ricca • the road, the ground and the rock of the light game on a strong Mac (`rich` of leggero.js). Apple's compiler gives up on the
// long programs of the full game, but the chip behind it has room: these stay nearly as short as those of lieve.js and use what
// the scans know and the light game leaves out: slope, roughness and hollows of the grain, cracks, repairs, a film of water that
// does not turn the road into a pond, beds and joints in the rock, single crumbs in the snow.
// The same rules, tones and markings as manto.js, surface.js, pendio.js and crosta.js, without what only a lens finds.
// Metal calculates loosely (no NaN, no Inf): every division, root and power here has a floor under it.
import {strataGLSL,zolleGLSL,footGLSL,spanGLSL,luceGLSL,poseGLSL} from './neve.js'
import {PIETRA,pietraGLSL} from './litica.js'
import {altiGLSL} from './terreno.js'
import {real,routeName} from './route.js'
import {SIDE,TILE,LONG,ROWS} from './crepe.js'
import {strewn} from './leggero.js'
import {solchiGLSL} from './solchi.js'
import {pressoGLSL} from './presso.js'

const f=x=>x.toFixed(6),lum='vec3(.3,.59,.11)'
// The tint of the soil beside the road (soilTint of lieve.js, which cannot be imported here: the two hang in one ring of modules).
const suolo=`vec3(${({ny23a:[1.12,.86,.72],whiteface:[1.1,1.07,1.02],ny86:[1.02,.95,.84],ny73:[1,.93,.82]}[routeName]??[1,.93,.84]).map(x=>x.toFixed(3)).join()})`

// The scan asphalt_02 in a triangle grid of 80 cm, as in manto.js, without parallax.
// c: colour against its slow mean, height; e: slope, roughness, occlusion.
const granaPoca=/*glsl*/`
vec3 scaglia(vec2 p,vec2 v){
  float h=hash21(v+.5),s=fract(h*113.7)<.5?-1.:1.;
  vec2 q=p-.8*vec2(v.x+.5*v.y,.8660254*v.y);
  return vec3(.385+s*q.x/3.,fract(h*57.31)+q.y/3.,s);
}
void scheggia(vec3 a,vec2 gx,vec2 gy,float low,out vec4 c,out vec4 e){
  vec2 m=vec2(a.z,1.);
  c=textureGrad(mantoColour,a.xy,gx*m,gy*m);e=textureGrad(mantoDetail,a.xy,gx*m,gy*m);
  vec4 lento=textureLod(mantoColour,a.xy,low);c.rgb/=max(lento.rgb,.01);c.a=sat(c.a-lento.a+.614); // (the bed has bumps of a foot: with them in the height the shine of the stones came in pale ovals, the same one again and again)
  e.xy=(e.xy*2.-1.)*m;
}
void grana(vec2 p,vec2 gx,vec2 gy,out vec4 c,out vec4 e){
  vec2 g=p/.8,k=vec2(g.x-.57735027*g.y,1.15470054*g.y),b=floor(k),r=k-b;
  float z=1.-r.x-r.y,s=step(z,0.),q=2.*s-1.,low=log2(float(textureSize(mantoColour,0).x))-4.;
  vec3 w=vec3(-z*q,s-r.y*q,s-r.x*q);
  vec2 A=b+s,B=b+vec2(s,1.-s),C=b+vec2(1.-s,s),t;
  if(w.y>w.x){w.xy=w.yx;t=A;A=B;B=t;}
  if(w.z>w.x){w.xz=w.zx;t=A;A=C;C=t;}
  if(w.z>w.y){w.yz=w.zy;B=C;}
  gx/=3.;gy/=3.;
  scheggia(scaglia(p,A),gx,gy,low,c,e);
  float near=w.x-w.y;
  if(near<.11){
    // where two pieces meet the higher stones win, over a hand's width
    vec4 c2,e2;scheggia(scaglia(p,B),gx,gy,low,c2,e2);
    float mine=sat(.5+near*4.6+(c.a-c2.a)*3.);
    c=mix(c2,c,mine);e=mix(e2,e,mine);
  }
}
// How much of a pixel px metres wide a line of half width w covers whose middle is e away.
float riga(float e,float w,float px){return sat(.5+(w-e)/px)*min(1.,2.6*max(w,0.)/px);}
// One crack across the road: x its way (m), y its width 0 to 1.
vec2 traversa(float x,float row,float px){vec4 w=textureLod(crepe,vec2(x*${f(1/LONG)}+.5,(mod(row,${ROWS}.)+.5)/${ROWS}.),clamp(log2(px*${f(SIDE/LONG)}),0.,4.));return vec2(w.b*.5-.25,w.a);}
`

export const stradaRicca=pressoGLSL+/*glsl*/`
uniform sampler2D weather,mirrorMap,mantoColour,mantoDetail,crepe,gravelMap,snowMap;
uniform highp sampler2DArray groundMap;
uniform float groundGain[10],groundReady;
uniform mat4 mirrorVP;
uniform float damp,rain,runPace; // (runPace: m/s of the car, pioggia.js)
uniform vec2 streets[6]; // from where to where kerbs line the road (cordoli.js)
uniform vec4 windGust;
uniform vec2 gustPath,courseLine;
`+granaPoca+strataGLSL.slice(0,strataGLSL.indexOf('// How steeply'))+strataGLSL.slice(strataGLSL.indexOf('uniform vec4 bocche'))+zolleGLSL+solchiGLSL+/*glsl*/`
// Rings of drops that strike a pool, as the full road has them (surface.js): the slope of the water, across and along the road. One in every cell of p, t in lives.
vec2 rings(vec2 p,float t,float seed){
  vec2 id=floor(p);
  float phase=hash21(id+seed)*7.3+t,k=floor(phase),life=phase-k,h=hash21(id*1.7+k*5.97+seed);
  vec2 q=p-id-vec2(.32+.36*h,.32+.36*fract(h*133.71));
  float r=length(q),x=(r-.3*life*(1.4-.4*life))*58.;
  return q/max(r,.03)*sin(x)*exp(-x*x*.05)*sq(1.-life)*smoothstep(0.,.05,life)*step(fract(h*71.3),.25+.75*rain)*(.16+1.5*sq(sq(fract(h*913.7))));
}
// A lamp in the water, l the way to it. What looks at the eye from the flanks of the stones lies along the line of sight: narrow across it, long toward the eye.
uniform vec4 lampSeats[7],lampSides[7]; // where the lamps of each car sit (lamp-field.js)
float colonna(vec3 l,vec3 v,vec3 n,float a2){
  float r2=dot(l,l);l*=inversesqrt(r2);
  vec3 h=safeNorm(v+l);float nh=sat(dot(n,h)),x=dot(h,safeNorm(cross(n,v))),nl=max(dot(n,l),0.);
  x*=x;nh*=nh;float g=x/(.3*a2)+max(0.,1.-nh-x)/(3.4*a2)+nh;
  return (.02+.98*pow(1.-sat(dot(v,h)),5.))*nl/(a2*g*g*(.06+nl+max(dot(n,v),.02))*(.5+r2));
}
// The dark under a car. q: metres across and along it.
float sotto(vec2 q){
  q=abs(q);
  return (1.-.93*(1.-smoothstep(.5,1.3,q.x))*(1.-smoothstep(1.5,2.6,q.y)))*(1.-.52*(1.-smoothstep(.73,1.5,length(max(q-vec2(.12,1.25),vec2(0.))))));
}
// A bus is no sports car: q as it would lie under a car of 1.9 by 4.5 m (outline s, impronta.js), and the foot of each of its tyres (axles a).
vec2 misura(vec2 q,vec4 s){q.y-=s.w;return sign(q)*max(abs(q)-s.xy+vec2(.93,2.22),0.);}
float piedi(vec2 q,vec4 a){return 1.-.5*(1.-smoothstep(.04,.36,length(max(vec2(abs(abs(q.x)-a.x),min(abs(q.y-a.y),abs(q.y-a.z)))-vec2(.1,.08),0.))));}
void main(){
  vec3 n=safeNorm(N),v=cameraPosition-P;
  float dist=length(v),lane=abs(coord.x),d=coord.y;v/=max(dist,.01);
  vec2 dX=dFdx(presso),dY=dFdy(presso),at=vec2(coord.x,giro(400.));
  // across and along the road, as they lie in the world
  vec3 c1=cross(dFdy(gaze),n),c2=cross(n,dFdx(gaze)),tanX=c1*dX.x+c2*dY.x,tanY=c1*dX.y+c2*dY.y;
  float tb=inversesqrt(max(1e-12,max(dot(tanX,tanX),dot(tanY,tanY))));tanX*=tb;tanY*=tb;
  vec4 slow=texture2D(fields,vec2(coord.x*.017+.37,d*.0029)),shape=texture2D(fields,coord*vec2(.044,.018)),top=texture2D(weather,coord*vec2(.087,.071)),mid=texture2D(fields,vec2(coord.x*.13+.7,d*.031)),tiny=texture2D(fields,coord*vec2(1.7,.9));
  float inside=max(paint.r,max(paint.g,paint.b)),large=(top.r-.5)*.55+(shape.z-.5)*.45,shoulder=smoothstep(3.63,4.52,lane+.19*large),inLane=1.-shoulder;
  float fw=max(.002,fwidth(coord.x)),pd=max(.0012,fwidth(presso.y)),paa=max(pd,fw),px=max(.0012,fw);
  // Overlay contracts, each with its own age: 0 black and new, 1 old, pale, cracked and patched.
  float dc=d+coord.x*.011+.07*(mid.r-.5),segK=floor(dc/520.),cut=520.*segK+520.*(.15+.7*hash21(vec2(segK,31.7))),seg=dc<cut?segK-1.:segK,age=hash21(vec2(seg,13.1));
  age=age*age*(3.-2.*age);
  float old=smoothstep(.45,.95,age),fresh=1.-smoothstep(.12,.38,age),wornRoad=1.-fresh,segHash=hash21(vec2(seg,47.3));
  // Repairs: signed distance to the nearest one and its number (not on a bridge).
  // eye: for whoever looks at it himself. In the car's paint (pass 2: 384 points a side, all sides in every picture) the road has its tone, lines, water, leaves and light, and nothing that is
  // finer than a hand: grain, cracks, tar, repairs and sparkle were half of what the road cost there, and not to be seen.
  bool eye=passId<1.5;
  float patchBox=9.,patchId=0.;
  if(wornRoad>.01&&paint.r>-.1&&eye){
    float c=floor(d/137.),h=hash21(vec2(c,6.3)),b;
    if(h<.17*wornRoad){b=abs(d-137.*c-12.-113.*hash21(vec2(c,2.9))-coord.x*.14*(hash21(vec2(c,4.9))-.5))-.38-.5*hash21(vec2(c,7.1));if(b<patchBox){patchBox=b;patchId=h*93.+.13;}}
    c=floor(d/53.);h=hash21(vec2(c,3.7));
    if(h<.05*wornRoad+.2*old){
      float s=hash21(vec2(c,8.1))<.5?-1.:1.,whole=step(.6,hash21(vec2(c,1.3))),r=d-53.*c-10.-33.*hash21(vec2(c,5.9)),t=.045*(hash21(vec2(c,6.8))-.5);
      b=max(abs(coord.x-s*mix(3.12,1.98,whole)+r*t)-mix(.72,1.86,whole),abs(r-(coord.x-s*2.)*t*2.2)-1.4-5.4*hash21(vec2(c,9.4)));
      if(b<patchBox){patchBox=b;patchId=h*171.+.37;}
    }
    c=floor(d/211.);h=hash21(vec2(c,9.9));
    if(h<.16*wornRoad){
      b=max(abs(coord.x-(hash21(vec2(c,5.1))<.5?-1.:1.)*(.9+2.2*hash21(vec2(c,8.7))))-.22-.12*hash21(vec2(c,6.6)),abs(d-211.*c-100.)-15.-60.*hash21(vec2(c,1.1)));
      if(b<patchBox){patchBox=b;patchId=h*57.+.93;}
    }
    patchBox+=.03*(tiny.r-.5)+.02*(mid.g-.5);
  }
  float in_=step(patchBox,0.),patchHash=fract(patchId*7.37),mesh=1.+.45*in_*step(.25,fract(patchId*2.9));
  vec4 g=vec4(.84,.84,.84,.614),e=vec4(0.,0.,.76,.78);if(eye)grana(at*mesh+in_*vec2(patchId*3.1,patchId*1.7),dX*mesh,dY*mesh,g,e);
  float hS=clamp(.4+(g.a-.614)*1.1,0.,1.),lumG=dot(g.rgb,${lum}),rough=sat(e.b+.04),cave=min(1.,e.a*1.12);
  // on a new road the binder still covers the stones; years of tyres and frost bare them
  vec3 base=max(mix(vec3(1.),mix(vec3(lumG),g.rgb,.8),mix(.4,1.,smoothstep(.05,.8,age))*mix(1.,.62,in_*step(.5,patchHash))),.12)*(1.+large*.16);
  vec2 nS=e.xy*mix(.75,1.05,age);
  float ragged=lane+(.3*(.45-hS)+.18*large+.1*(mid.g-.5))*(.3+.9*age),gravel=smoothstep(4.05,4.12,ragged),fuori=-1.;vec4 morso=vec4(.5);bool vivo=false;
  // Out of the villages the edge of the slab is broken: frost and lorries have bitten pieces a forearm long out of it, between them it stands a hand farther out (under a new cover
  // it is nearly whole). Below it, two fingers deeper and in its shade, lies the shoulder.
  // (Where a side street comes in the asphalt goes on into it.)
  float segno=inside<.01?-paint.b*4.:0.,segni=floor(segno+.5)*step(fwidth(segno),1e-4);bool foce=coord.x>0.?mod(segni,64.)>31.5:segni>63.5;if(foce)gravel=0.;
  if(lane>3.7&&inside<.5&&paint.r>-.1&&!foce){
    vivo=true;for(int i=0;i<6;i++)if(d>=streets[i].x&&d<=streets[i].y)vivo=false;
    if(vivo){
      morso=texture2D(fields,coord*vec2(.43,.39)+.23);
      fuori=lane+(.4*(texture2D(fields,vec2(coord.x<0.?.31:.74,d*.083)).g-.5)+.55*(morso.r-.5)+.12*(tiny.r-.5)+.14*(.45-hS))*(.35+.85*age)-4.16;
      gravel=smoothstep(-.006-.5*px,.006+.5*px,fuori);
    }
  }
  {
    // Tone: the lanes laid one after the other, oil down their middle, stones polished where the wheels run.
    float tone=mix(.07,.128,smoothstep(0.,.8,age))*(.94+.12*segHash);
    tone*=1.+.07*(hash21(vec2(seg,coord.x<0.?2.2:5.6))-.5)+.2*(slow.r-.5)+.14*(slow.g-.5)+.12*(mid.b-.5);
    float oil=exp(-sq((lane-1.97+.16*(slow.b-.5))*3.1))*inLane*(.55+.9*mid.a),tracks=(exp(-sq((lane-1.13)*3.3))+exp(-sq((lane-2.81)*3.3)))*inLane;
    rough=sat(rough+.03-.15*tracks*(.55+.9*mid.g)*(.35+.65*age)); // (and the wheels have worn them smooth: against the sun one sees where people drive)
    tone*=1.-(.04+.15*age)*oil+(.015+.12*age)*(tracks-.4);
    tone*=1.-.3*oil*wornRoad*smoothstep(.6,.76,tiny.a);
    tone=mix(tone,max(.04,tone*mix(.45,.66,patchHash*(.4+.6*fract(patchId*3.1)))*(1.+.16*(mid.r-.5))),in_);
    base*=tone*mix(vec3(.985,1.,1.02),vec3(1.025,1.,.965),old*(1.-in_));
  }
  // sand along the edge, in the pits
  base=mix(base,vec3(.185,.166,.138)*(.7+.6*tiny.b),smoothstep(3.3,4.05,lane+.5*(top.g-.5))*(.35+.5*age)*(1.-.5*in_)*smoothstep(.62,.3,hS)*.75);
  // --- cracks and tar ---
  float crack=0.,tar=0.,sealed=step(.38,segHash),rim=.011*(tiny.b-.5)+.009*(tiny.g-.5),deck=smoothstep(.015,.12,-paint.r),none=.05*(deck+in_);
  if(wornRoad*(1.-deck)>.01&&eye){
    float k=floor(d/9.1),h=hash21(vec2(k,4.4)),p=hash21(vec2(k,7.7));
    if(p<(.08*wornRoad+.5*old)*step(.34,hash21(vec2(floor(k/7.),1.9)))){
      vec2 w=traversa(coord.x,floor(h*64.),max(px,.05*sealed));
      float a=d-9.1*(k+.12+.76*fract(h*31.7))-w.x-coord.x*.07*(fract(h*91.3)-.5),gone=none+.045*sat((fract(p*77.7)<.6?-9.:(fract(p*131.)<.5?coord.x:-coord.x)-3.4*fract(p*47.))*.8),s=sealed*step(.18,fract(p*313.));
      tar=s*riga(abs(a),.026+.013*w.y-gone+rim,max(pd,.005));crack=(1.-s)*riga(abs(a),.0009+(.0009+.0034*old)*w.y-gone,pd);
    }
    // along it, beside the tracks and a step in from the edge
    float sd=coord.x<0.?-1.:1.,outer=step(3.08,lane),cell=mix(71.,47.,outer),c=floor(d/cell),hc=hash21(vec2(c,sd*3.3+outer*11.+8.));
    if(hc<.09*wornRoad+mix(.34,.42,outer)*old){
      float m=cell*(.25+.5*fract(hc*71.3)),out_=abs(d-cell*c-m)-min(5.+24.*fract(hc*913.1),min(m,cell-m)-3.5),b=floor(d/8.6);
      vec2 w=traversa(d-8.6*b-4.3,floor(hash21(vec2(b,sd*5.1+outer*3.+2.))*64.),max(min(pd,.06),.05*sealed));
      float way=mix(fract(hc*331.7)<.5?.55+.5*fract(hc*57.3):2.05+.55*fract(hc*57.3),3.42+.28*fract(hc*57.3),outer)+.34*(slow.r-.5),a=lane-way-w.x*mix(1.,.6,outer),gone=none+.045*smoothstep(-1.,3.,out_),s=sealed*step(.18,fract(hc*313.)),pm=mix(px,max(px,pd),.3);
      tar=max(tar,s*riga(abs(a),.026+.013*w.y-gone+rim,max(pm,.005)));crack=max(crack,(1.-s)*riga(abs(a),.0009+(.0009+.0034*old)*w.y-gone,pm));
    }
    // the joint between the lanes, in the gap of the yellow line
    if(lane<.09+px){
      float a=abs(coord.x+.02*(textureLod(fields,vec2(.17,d*.23),1.).g-.5)),j=smoothstep(.44,.6,age*.5+.8*(textureLod(fields,vec2(.83,d*.017),0.).g-.3));
      tar=max(tar,sealed*riga(a,.017*j-none+rim*.6,px));crack=max(crack,(1.-sealed)*riga(a,.0032*j-none,px));
    }
    // round the repairs: the cut, and a band of tar poured on it by hand
    float pour=step(.3,fract(patchId*5.3))*riga(abs(patchBox+.012*(tiny.r-.5)),(.008+.03*mid.b)*smoothstep(.2,.34,mid.b)+rim,max(px,pd)*.8);
    crack=max(crack,.7*riga(abs(patchBox),.003,max(px,pd)*.8)*(1.-pour));tar=max(tar,pour);
  }
  tar=max(tar,riga(abs(dc-cut),.03+rim,pd));
  tar*=(1.-gravel)*(1.-.3*smoothstep(.36,.6,hS)*tracksOf(lane));crack*=1.-gravel;
  base=mix(base,vec3(.045,.038,.029),crack*.92);
  base=mix(base,vec3(.0215,.0212,.0216)+.007*top.g,tar*.95);
  rough=mix(rough,.42+.14*(top.b-.5),tar);hS=mix(mix(hS,.05,crack),.5,tar*.8);
  if(gravel>.001){
    vec2 q=vec2(coord.x,giro(220.))/2.2;vec3 stones=textureGrad(gravelMap,q,dX/2.2,dY/2.2).rgb*4.2;
    if(vivo){
      // The shoulder: sand and dust, single stones in it (from the scan of the litter on gravel: what stands high there and is grey), toward the verge its earth, and under trees its
      // litter, in tongues. The verge goes on at 4.6 m with the same scans (lieve.js).
      float g=dot(stones,${lum}),vicino=1.-smoothstep(.01,.03,pd);vec3 qs=vec3(at*.8+.31,4.);
      vec4 s=textureGrad(groundMap,qs,dX*.8,dY*.8);
      float sasso=smoothstep(.5,.62,s.a+.34*(morso.b-.5))*(1.-smoothstep(1.4,2.,s.r/max(s.b,.01))),t=.5*mid.g+.6*morso.g+.35*tiny.r-.5-(4.6-lane)*1.4;
      float terroso=smoothstep(-.08,.1,t+.2*(s.a-.5)),bosco=smoothstep(0.,.14,t-.02-.35*(1.-forest)+.35*(s.a-.5));
      vec3 sabbia=min(g,.17+.1*g)*mix(vec3(1.22,.98,.72),vec3(1.06,1.,.9),smoothstep(.12,.3,g))*(.62+.5*morso.b),terra=s.rgb*groundGain[4]*${suolo}*(.5+.5*tiny.b);
      stones=mix(mix(sabbia,terra,terroso),vec3(dot(s.rgb,${lum})*groundGain[4]*1.25+.015)*mix(vec3(1.06,1.,.91),vec3(.97,1.,1.03),fract(morso.a*7.)),sasso*(1.-.8*bosco));
      if(bosco>.01){vec4 l=textureGrad(groundMap,vec3(at*.5+.37,7.),dX*.5,dY*.5);vec3 lc=l.rgb*groundGain[7];stones=mix(stones,mix(vec3(dot(lc,${lum})),lc,.72)*vec3(.56,.48,.31)*(.55+.65*smoothstep(.2,.75,l.a)),bosco);}
      // (a pull-off goes on beyond the shoulder: gravel with leaves on it, not the earth of the verge)
      if(lane>4.5){float lot=smoothstep(4.55,5.,lane+.5*(morso.b-.5));vec3 c=textureGrad(groundMap,vec3(at*.5+.37,4.),dX*.5,dY*.5).rgb*groundGain[4]*vec3(.98,.9,.78)*(.62+.6*tiny.b);stones=mix(stones,mix(c,vec3(dot(c,${lum}))*vec3(1.04,.97,.84),.4),lot);}
      if(eye&&vicino>0.){vec2 r=vec2(s.a-textureGrad(groundMap,qs+vec3(.006,0.,0.),dX*.8,dY*.8).a,s.a-textureGrad(groundMap,qs+vec3(0.,.006,0.),dX*.8,dY*.8).a);nS=mix(nS,r*vicino*(.7+2.6*sasso),gravel);}
      cave=mix(cave,mix(1.,.62+.38*smoothstep(.2,.55,s.a),vicino),gravel);base=mix(base,stones,gravel);
    }else base=mix(base,mix(vec3(dot(stones,${lum})),stones,.75),gravel);
    if(eye&&!vivo){float s=dot(stones,${lum});nS=mix(nS,vec2(s-dot(textureGrad(gravelMap,q+vec2(.004,0.),dX/2.2,dY/2.2).rgb,${lum})*4.2,s-dot(textureGrad(gravelMap,q+vec2(0.,.004),dX/2.2,dY/2.2).rgb,${lum})*4.2)*.9,gravel);
    cave=mix(cave,.8+.2*sat(s*4.),gravel);}
    rough=mix(rough,.92,gravel);hS=mix(hS,.35,gravel);
  }
  if(abs(fuori)<.14&&eye){
    // (the lip of the slab is worn pale, below it lies its shade)
    float vede=(1.-smoothstep(.015,.06,pd))*(.35+.65*age),giu=smoothstep(-.006,.01,fuori)*(1.-smoothstep(.015,.11,fuori)),labbro=smoothstep(-.05,-.012,fuori)*(1.-smoothstep(-.012,.002,fuori));
    base*=1.-(.66*giu-.25*labbro)*vede;cave*=1.-.45*giu*vede;
  }
  // --- water: millimetres that would stand here (surface.js) ---
  float wet=damp*(1.-inside*.442),puddle=0.,moisture=0.,shore=0.,drowned=0.;
  if(wet>.01){
    float steep=smoothstep(.006,.045,abs(tanY.y)),low=sat(-coord.x*sign(tanX.y)*.3)*smoothstep(.004,.04,abs(tanX.y)),sway=.22*(shape.x-.5),rain5=sat(rain*5.);
    float ruts=(exp(-sq((lane-1.15+sway)*3.1))+exp(-sq((lane-2.79+sway)*3.1)))*inLane,brim=smoothstep(3.3,3.95,lane)*(1.-smoothstep(4.05,4.35,lane)),still=max(smoothstep(2.6,3.3,lane),.7*smoothstep(9.,30.,dist));
    float mm=(shape.y-.5)*20.+(top.g-.46)*mix(14.,3.,still)+(top.r-.5)*mix(6.,1.2,still)-3.6-1.3*(1.-smoothstep(0.,.9,lane))+ruts*(3.2+5.2*smoothstep(.2,.9,age))+brim*(5.2+2.*low)+low*3.4-steep*(5.5-3.*brim)+4.8*rain-4.*(1.-damp)-(1.-rain5)*3.4*(1.-smoothstep(2.,3.1,lane));
    // (on the shoulder it stands in hollows of its own, not along the edge of the road)
    if(vivo)mm+=gravel*(24.*(morso.b-.5)+7.*(tiny.g-.5)-3.-5.2*brim-3.*smoothstep(4.35,4.6,lane));
    // (a stone that rises out of the water, or a pit that is full, shows as such only where it is several points wide: six metres off they were single dots along the rim
    // of every pool, and that rim is as soft there as the mean of them)
    float stones=1.-.93*smoothstep(.003,.0115,pd),part=.95*(1.-stones),stands=mm-stones*2.2*(hS-.4),on=wet*(1.-snowCover)*step(.01,.72*damp+.45*rain);
    puddle=smoothstep(-.7-part,2.1+part,stands)*on;shore=smoothstep(-2.6,0.,stands)*(1.-puddle)*on;
    float water=top.g*.95+shape.y*.39+.083*shoulder-.3*(hS-.4)+ruts*.1+brim*.09+low*.08;
    moisture=wet*sat(.28+water*.56+.45*(.4-hS)+.24*rain);
    moisture*=1.-wet*(1.-rain5)*(.24*tracksOf(lane)+.26*smoothstep(.42,.7,shape.w*.75+top.r*.5+.2*(1.-water)))*(1.-shore);
    moisture=max(max(moisture,shore*wet*.95),wet*.5*crack);
    drowned=smoothstep(-6.5,1.,mm)*wet*(.35+.65*sat(rain*2.));
    if(vivo)moisture*=1.-.5*gravel; // (sand and earth are dark when wet, but no tar: the verge beside them loses less than half)
  }
  // --- markings, as in manto.js ---
  float code=inside<.01?-paint.b*4.:0.,cr=floor(code+.5)*step(fwidth(code),1e-4),passPlus=mod(cr,2.),passMinus=step(1.5,mod(cr,4.)),bay=coord.x>0.?step(31.5,mod(cr,64.)):step(63.5,cr),broken=coord.x>0.?passPlus:passMinus,single=passPlus*passMinus;
  float aaC=paa/12.192,dash=1.-smoothstep(.125-aaC,.125+aaC,abs(fract(d/12.192+.375)-.5)),walkOff=paint.g<-.1&&inside<.01?(.9+paint.g)*8.:9.,walk=0.;
  if(walkOff<2.)walk=riga(abs(fract((coord.x+.3)/1.2)-.5)*1.2,.3,fw)*riga(walkOff,1.5,paa)*(1.-smoothstep(3.6,3.7,lane));
  float x=lane+.006*(hS-.4)+(coord.x<0.?-1.:1.)*.03*(slow.b-.5),edge=riga(abs(x-3.937),.05,fw)*(1.-bay),centre=riga(abs(x-.1*(1.-single)),.05,fw)*mix(1.,dash,max(broken,single))*smoothstep(1.6,2.,walkOff);
  float thin=.1+.24*old+.12*wornRoad,flake=.6*tiny.g+.4*mid.r,worn=smoothstep(thin-.16,thin+.16,1.02-hS*.95+.55*(flake-.5)+.1*fresh)*mix(1.,step(.45,fract(patchId*11.3)),in_);
  edge*=worn*(1.-gravel);centre*=worn;walk*=worn;
  float lines=max(max(edge,centre),walk)*(1.-tar*step(.5,fract(segHash*9.7))*(1.-single))*(1.-.85*crack*(1.-single));
  base=mix(base,mix(mix(vec3(.7,.695,.67),vec3(.55,.54,.51),old),mix(vec3(.6,.355,.03),vec3(.47,.3,.05),old),step(max(edge,walk),centre))*(1.-.16*(flake-.3)*wornRoad-.1*(1.-smoothstep(.3,.5,hS)))*(.94+.06*lumG),lines*.96);
  rough=mix(rough,.68,lines);puddle*=1.-.55*lines;
  // The edge of the asphalt is no ruler: earth and fine gravel creep over it a hand's breadth here, a finger's there; what is left of it lies in their shade.
  // (what stands there is the ground beyond the gravel shoulder, so it comes in from 4.6, not from the edge of the asphalt)
  if(lane>4.2&&inside<.5&&dist<110.&&paint.r>-.1&&!vivo&&!foce){
    float t=.55*mid.g+.45*tiny.r-.31-(4.6-lane)*2.2;
    if(t>-.12){
      vec4 s=textureGrad(groundMap,vec3(at*.5+.37,4.),dX*.5,dY*.5);
      float over=smoothstep(0.,.05+.6*pd,t+.16*(s.a-.5));vec3 earth=s.rgb*groundGain[4]*vec3(.98,.9,.78)*(.62+.6*tiny.b);
      base=mix(base*(1.-.45*smoothstep(-.12,0.,t)),mix(earth,vec3(dot(earth,${lum}))*vec3(1.04,.97,.84),.4)*(1.-.35*wet),over);
      rough=mix(rough,.94,over);cave=mix(cave,.6+.4*s.a,over);nS=mix(nS,vec2(tiny.g-.5,tiny.a-.5)*.7,over);puddle*=1.-over;moisture*=1.-.4*over;hS=mix(hS,s.a,over);
    }
  }
  // Leaves: the wind has swept them to the edges.
  float leaf=0.;
  if(snowCover<.5&&inside<.5&&dist<90.){
    float heap=smoothstep(.36,.62,textureLod(fields,vec2(coord.x*.06+.3,d*.021),0.).g),berm=smoothstep(3.1,4.1,lane);
    float much=(.07+(.72*berm+.12*smoothstep(3.95,4.25,lane))*berm+.2*rainCloud*berm)*(.36+.9*heap)*(1.-.7*tracksOf(lane))*(1.-smoothstep(5.5,7.,lane))*(1.-.95*${altiGLSL('P.y')})${strewn?'*smoothstep(11.,30.,dist)':''}*(1.-.65*(1.-smoothstep(.07,.2,abs(lane-3.937)))); // (wind and wheels keep the white line clear)
    vec4 l=textureGrad(groundMap,vec3(at*.5,1.),dX*.5,dY*.5);
    leaf=smoothstep(1.01-much,1.1-much,l.a+.35*tiny.r)*(1.-smoothstep(55.,90.,dist))*min(1.,40.*much)*groundReady; // (until its scan has come its height is one all over: for the first seconds the whole road lay under brown leaves)
    vec3 lc=l.rgb*groundGain[1];lc=mix(vec3(dot(lc,${lum})),lc,.8)*(.55+.75*smoothstep(.2,.8,l.a));
    base=mix(base,lc*(1.-.3*wet),leaf*.95);cave=mix(cave,.55+.45*smoothstep(.3,.7,l.a),leaf);
    puddle*=1.-.7*leaf;moisture*=1.-.5*leaf;nS*=1.-.6*leaf;rough=mix(rough,.8,leaf);
  }
  float slush=0.,thick=0.,dirt=0.,sopra=1.,grigio=0.,pende=0.;vec3 crumbs=vec3(.19);
  if(snowCover>.01&&inside<.5){
    // The ploughed winter road (neve.js), its crumbs from the scan of snow on asphalt.
    const mat2 storto=mat2(.96,.28,-.28,.96);
    vec2 q=storto*vec2(coord.x,giro(200.))*.5,qx=storto*dX*.5,qy=storto*dY*.5;
    crumbs=textureGrad(snowMap,q,qx,qy).rgb;
    float solco,cm=fanghiglia(coord,crumbs,solco),p=length(fwidth(coord))*.7,orma=0.,apre=lane>2.4?1.-argine(P.xz):0.,bocca=apre*smoothstep(2.4,3.5,lane),fango=0.;
    if(bocca>0.){vec2 m=imbocco(P.xz,dot(crumbs,vec3(.3,.59,.11)));cm=mix(cm,m.x,bocca);fango=m.y;solco=mix(solco,.45,bocca);}
    if(lane>4.3&&dist<90.){
      // A pull-off: the tracks of the cars that stand there lead out to the road, and under each of them the ground is bare (solchi.js).
      float sotto,o=solchi(P.xz,.7*(large+.5*tiny.r-.25),sotto);
      orma=max(exp(-o*o*26.),sotto);cm=mix(cm-orma*(.62*cm+.45+4.*(.19-crumbs.g)),-1.6,sotto);
    }
    // Where it lies thick its single crumbs have drowned in it: with every one of them in relief the whole road was the skin of an orange.
    float fondo=smoothstep(.7,3.4,cm),k=1.5+fondo,s=max(.0035,.4*p*k);
    slush=smoothstep(-.2-22.*p,.35+30.*p,cm)*snowCover;thick=smoothstep(.1,2.6,cm);
    // toward the sun, from the same crumbs a step farther on
    vec2 go=vec2(dot(sun,tanX),dot(sun,tanY));go/=max(length(go),.01);
    float far=1.-smoothstep(25.,80.,dist);
    if(eye)nS=mix(nS,-go*fangoPende(coord,go,max(p,.055*fondo),solco,dot(textureGrad(snowMap,q+storto*go*s,qx*k,qy*k).rgb-textureGrad(snowMap,q,qx*k,qy*k).rgb,${lum})/(2.*s)*(.8-.4*fondo))*smoothstep(-.3,.8,cm)*far,slush);
    if(fondo*far>0.&&eye){
      // What the wind has laid down (out of the west-north-west, neve.js): thin layers one over the other, long along its way, with a torn rim a finger high, and soft waves under them.
      const mat2 via=mat2(.887,-.462,.462,.887);const vec2 passo=vec2(1.3,.47);
      vec2 l=via*P.xz,gw=via*sun.xz;gw*=inversesqrt(max(dot(gw,gw),1e-6));float s1=max(.012,1.2*p);
      vec2 a=texture2D(fields,l*passo+.15).ga,b=texture2D(fields,(l+gw*s1)*passo+.15).ga;
      float falda=dot(smoothstep(vec2(.45),vec2(.55),b)-smoothstep(vec2(.45),vec2(.55),a),vec2(.007,.004))/s1;
      nS+=((textureLod(fields,l*vec2(.42,.17)+.6,2.).rb-.5)*.55-go*clamp(falda,-.5,.5))*fondo*slush*far;
    }
    float melt=(1.-slush)*max(1.-smoothstep(.16,.36,solco),smoothstep(-2.2,-.1,cm))*snowCover;
    // (dirt: what the wheels have thrown up lies beside the tracks and along the edge of the lane, brown and grey, here more, there less)
    vec4 spr=texture2D(fields,coord*vec2(.47,.083)+.7);
    dirt=.7*sat(.5*orma+.95*exp(-solco*solco*9.)+.75*smoothstep(2.75,3.4,lane)*(1.-smoothstep(3.7,4.3,lane)))*(.35+1.1*smoothstep(.3,.7,spr.g));dirt=mix(dirt,fango,bocca);
    if(lane>2.95){
      // The foot of the bank: it wanders over the edge of the pavement, and what rolled off it lies before it, single clods and crumbs out to the wheels.
      // By metres from the middle and by station, as on the verge beside the road (lieve.js): with a snow of its own each of the two ended at a ruler's line.
      float o=lane*${spanGLSL},piede=${footGLSL}+straggle(d,sign(coord.x))+1.8*apre,vicino=1.-smoothstep(16.,50.,dist),cumulo=smoothstep(-.05,.2,o-piede),clod=0.;
      if(vicino>0.&&eye){
        vec2 bordo;vec4 z=zolle(d,o,piede,bordo);clod=smoothstep(0.,.12,z.z)*vicino;sopra=mix(1.,zolleSky(z,bordo),vicino);
        vec2 r=neveRoll(z,P,.5,cumulo)*vicino;nS=mix(nS,vec2(sign(coord.x)*r.y,r.x),max(clod,cumulo));grigio=.08*smoothstep(.5,1.,z.w)*clod;
      }
      pende=.7*neveLean(o,piede)*sign(coord.x);grigio+=.25*smoothstep(-.4,0.,o-piede)*(1.-smoothstep(.15,.9,o-piede));
      float sciolta=max(clod,smoothstep(-.5,-.02,o-piede+.35*(crumbs.g-.19)))*snowCover*(1.-orma);
      slush=max(slush,sciolta);thick=max(thick,sciolta);dirt=mix(dirt*1.3,0.,sciolta);melt*=1.-sciolta;
    }
    base=mix(base,vec3(.4,.39,.375)*(.8+1.2*crumbs.g),.4*(1.-slush)*smoothstep(.3,.62,spr.b+.5*(crumbs.r-.19)+.12*smoothstep(2.2,3.6,lane))*smoothstep(.2,.42,solco)*(1.-melt));
    base*=1.-.56*melt;moisture=max(moisture*(1.-slush),.52*melt);puddle*=1.-slush;lines*=1.-slush;rough=mix(rough,.8,slush);cave=mix(cave,1.,slush);
  }
  if(timedRun>.5&&min(abs(d-courseLine.x),abs(d-courseLine.y))<1.&&lane<3.8){
    float s=min(abs(d-courseLine.x),abs(d-courseLine.y));
    base=mix(base,vec3(.07+.8*step(0.,sin(coord.x*9.1)*sin(d*9.1))),1.-smoothstep(.5,.52+paa,s));
  }
  // --- light ---
  float soaked=smoothstep(0.,.75,max(moisture,puddle));
  base*=mix(1.,.3,soaked*(1.-.4*lines))*(1.-.2*max(shore,puddle)); // (paint lets no water in: it stays yellow)
  nS*=(1.-.65*lines)*(1.-.9*puddle)*(1.-.9*tar)*(1.-.4*in_)*(1.-smoothstep(30.,90.,dist));
  vec3 nr=safeNorm(tanX*nS.x+tanY*nS.y+n);
  float wood=sat(max(forest,.7*rainCloud))*(1.-inside),shade=surfaceLight(P,n),shaded=shade*(1.-inside);
  vec3 amb=ambientLight(n,P)*mix(1.,cave,.8)*mix(1.,1.12-.46*smoothstep(.6,6.2,lane),wood);
  float grey=dot(amb,vec3(.2126,.7152,.0722));
  amb=mix(amb,grey*mix(vec3(1.),vec3(.93,1.,1.12),dusk),mix(.55,.8,dusk)*smoothstep(0.,.35,(amb.r-amb.b)/max(grey,1e-4)));
  amb+=max(paint,vec3(0.))*(.264+.511*(.5-.5*cos(d*.7853981634)))*(.39+.61*exp(-.094*sq(lane-2.42)));
  float ao=1.;vec3 lamp=vec3(0.);
  for(int i=0;i<7;i++){
    vec3 q3=P-(i<1?playerPos:cars[max(i-1,0)].xyz),ax=i<1?playerDir:axes[max(i-1,0)];
    if(dot(q3,q3)>1089.)continue;
    vec2 q=vec2(dot(q3.xz,vec2(-ax.z,ax.x)),dot(q3.xz,ax.xz));
    ao*=piedi(q,impronta[i+7]);q=misura(q,impronta[i]);ao*=sotto(q);
    float rr=abs(q.x)-.724,brake=i<1?brakePower:cars[max(i-1,0)].w;
    lamp+=vec3(1.,.049,.021)*exp(-abs(q.y+2.25)*1.46-rr*rr*4.)*(.187+.591*brake)*lampOutput[i].z*tailGlow();
    lamp+=vec3(1.,.88,.68)*max(lampGlow,under)*(.088+.56*max(inside,lampsOn))*smoothstep(1.1,3.8,q.y)*(1.-smoothstep(5.,34.,q.y))*exp(-rr*rr/(.27+q.y*q.y*.037))*lampOutput[i].x;
  }
  // a low sun rakes the grain
  float nl=max(0.,dot(n,sun)),nlr=max(0.,dot(nr,sun)),micro=mix(1.,min(nlr/max(nl,.03),2.2),.8);
  vec3 sunColor=keyLight*(.1+.92*nl),c=base*(amb+sunColor*shaded*micro+lamp*.84);
  if(slush>.01)c=mix(c,neveLit(P,safeNorm(nr+tanX*pende),shaded,sopra,grigio,vec2(nS.y,sign(coord.x)*nS.x))*mix(vec3(.43,.45,.49),vec3(1.),thick)*mix(vec3(1.),vec3(.6,.54,.46),dirt)*(.9+.3*(dot(crumbs,${lum})-.19))+vec3(.6)*lamp,slush);
  // --- what the water mirrors ---
  float graze=1.-sat(dot(n,v)),g5=sq(sq(graze))*graze;
  if(damp>.05&&snowCover<.5){
    vec4 clip=mirrorVP*vec4(P+reflect(-v,n)*38.,1.);
    // a film over stones is a thousand small mirrors at every tilt: it draws out toward the eye what stands over it. Where the water drowns them it is one
    float film=moisture*(1.-puddle),r1=sat(.643+.4*(rough-.8)-.31*moisture-.321*puddle),span=(.012+.15*r1*(1.-.68*drowned))*film*(1.-smoothstep(60.,140.,dist)),wide=max(.0014+.004*r1,span*.05);
    vec2 uv=clip.xy/max(clip.w,.01)*.5+.5;
    float wave=rain>.02?textureLod(fields,P.xz*1.9+clock*vec2(.31,-.23),0.).g-.5:0.;
    // (a stone tilts its own bit of the mirror only where one sees single stones: farther off that is a blur (span), and the mirrored rail fell into dashes in slanting rows.
    // And less and less the deeper it lies: half under water it still tore every mirrored post to shreds.)
    uv+=(top.rb-.5)*.0028*puddle+vec2(.6,1.)*nS*.035*moisture*(1.-max(sqrt(puddle),drowned*drowned))*(1.-smoothstep(.003,.0115,pd))+vec2(.007,.012)*wave*puddle;
    float via=1.;
    if(rain>.025&&dist<15.&&inside<.5&&eye){
      // (in the pools and, shorter lived, in the film that has drowned the stones; at speed no eye can hold a ring beside the car. What leans away mirrors the dark road.)
      float s=max(puddle,.42*drowned*moisture*(1.-lines))*(1.-smoothstep(5.,15.,dist))*(1.-smoothstep(2.2,6.,runPace/dist))*(1.-smoothstep(.008,.021,pd)); // (the waves of a ring are 2 to 3 cm long: seen flat from the bumper they were black dashes)
      if(s>.02){
        vec2 q=vec2(coord.x,mod(d,64.)),o=(rings(q*3.1+.77,clock*1.15,9.7)*1.1+rings(q*4.7,clock*1.5,1.3)+rings(q*6.9+.41,clock*1.9,5.1)*.8)*s*.2,g=normalize(v.xz+1e-5);
        vec3 l=tanX*o.x+tanY*o.y;float a=clamp(dot(l.xz,g)*2.1,-.3,.3);
        uv+=vec2(dot(l.xz,vec2(-g.y,g.x))*.6,-max(a,-.02));via-=.75*smoothstep(0.,.12,-a);
      }
    }
    vec2 uc=clamp(uv,.002,.998),gx=vec2(wide,0.),gy=vec2(0.,max(span*.6,wide));
    vec3 env=clip.w<.01?bounce*mix(1.,.4,forest):!eye?textureGrad(mirrorMap,uc,vec2(max(wide,.6*span),0.),vec2(0.,span)).rgb:textureGrad(mirrorMap,uc,gx,gy).rgb*.42+textureGrad(mirrorMap,vec2(uc.x,max(.002,uc.y-span*.8)),gx,gy).rgb*.34+textureGrad(mirrorMap,vec2(uc.x,min(uc.y+span*.7,max(uc.y,.6))),gx,gy).rgb*.24;
    float r3=sat(rain*3.),r=(.02+(.58+.34*drowned+.1*r3)*g5+(.03+.04*r3)*graze)*film+mix(.34,1.,g5)*puddle;
    r*=(1.-lines*.34*(1.-puddle))*(1.-.6*leaf)*smoothstep(0.,.135,damp)*(1.-.61*shoulder*(1.-puddle))*(1.-smoothstep(500.,900.,dist));
    c=mix(c,env*via,r);
    if(eye&&lampsOn+brakePower>.01){
      vec3 lit=vec3(0.),up=safeNorm(n+(nr-n)*.22);float a2=sq(mix(.095,.021,puddle)+.1*(1.-moisture)*(1.-puddle));
      for(int i=0;i<7;i++){
        int j=max(i-1,0);vec3 o=i<1?playerPos:cars[j].xyz,ax=i<1?playerDir:axes[j],q=o-P;
        if(dot(q,q)>14400.)continue;
        bool nose=dot(cameraPosition.xz-o.xz,ax.xz)>0.;vec4 s=lampSeats[i],w=lampSides[i];vec2 b=nose?lampOutput[i].xy:lampOutput[i].zw;
        vec3 l=q+ax*(nose?s.x:-s.z)+vec3(0.,nose?s.y:s.w,0.),side=vec3(-ax.z,0.,ax.x)*(nose?w.x:w.y);float t=max(0.,dot(l,nose?-ax:ax))/length(l);
        // (a lamp throws one way)
        lit+=(nose?vec3(1.,.92,.78)*(.05+1.5*lampsOn):vec3(1.,.05,.022)*(.05+.42*lampsOn+.85*(i<1?brakePower:cars[j].w)))*t*t*(b.x*colonna(l-side,v,up,a2)+b.y*colonna(l+side,v,up,a2));
      }
      c+=lit*max(.5*film,.8*puddle)*(1.-.61*shoulder*(1.-puddle))*(1.+1.6*sat(rain*2.));
    }
  }else if(slush<.99&&snowCover>.5){
    // (snow draws no mirror, renderer.js: the melt in the tracks takes the tone of the sky)
    vec3 e9=fogTint(safeNorm(vec3(-v.x,max(v.y,.03),-v.z)));
    c=mix(c,mix(bounce*1.15,mix(vec3(dot(e9,${lum})),e9,.45)*mix(.9,.45,forest),.75),((.02+.58*g5+.03*graze)*moisture+.03*pow(max(graze,.001),3.16))*(1.-slush));
  }
  // The sun on the stones: they shade one another, so little is left of the mirror; on wet asphalt it glitters stone by stone.
  vec3 H=safeNorm(v+sun),R=reflect(-v,nr);
  if(rainCloud<.95&&eye){ // (behind a closed deck there is no disc to mirror)
  float nH=sat(dot(nr,H)),nv=max(dot(nr,v),.06),a2=sq(sq(max(rough,.2))),dg=nH*nH*(a2-1.)+1.;
  float ggx=a2/(3.1416*dg*dg)*(.04+.96*pow(1.-sat(dot(v,H)),5.))*.5*nlr/max(.02,nlr*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nlr*nlr*(1.-a2)+a2)),wink=smoothstep(.45,.8,g.a*.7+.3*tiny.b);
  vec2 rh=R.xz/max(length(R.xz),.01),sh=sun.xz/max(length(sun.xz),.01);
  float blaze=ggx*cave*mix(.42,1.,.25*lines)*(1.-.8*tar)+moisture*.287*pow(max(nH,.001),284.)*(1.-puddle)*mix(.12,1.9,wink)+puddle*1.91*pow(max(nH,.001),900.)
    +pow(max(dot(rh,sh),.001),420.)*exp(-min(sq(R.y-sun.y)*38.,30.))*moisture*(1.-.5*puddle)*(.06+2.1*wink*wink)*(1.-rainCloud)*(1.-smoothstep(60.,160.,dist))
    +pow(max(nH,.001),160.)*.1*smoothstep(.45,.62,hS)*(1.-lines)*(1.-wet)*(1.-smoothstep(10.,40.,dist)); // (single stones shine only where one sees single stones)
  vec3 bright=keyLight*blaze*shaded*(1.-slush)*(1.-.9*rainCloud);
  c+=bright/(1.+dot(bright,${lum})/(1.9*dot(bounce,${lum})+.25)*wet);
  }
  c+=(fogTint(safeNorm(vec3(-v.x,.05,-v.z)))*(1.-.45*wood)+crownGlow*vec3(.4,.5,.6)*wood)*g5*mix(.02,.046,1.-smoothstep(.1,.42,sun.y))*cave*(1.-moisture)*(1.-slush)*(1.-inside);
  if(snowCover>.5){
    // powder that the wind carries along
    vec2 q=P.xz-gustPath*1.35,l=vec2(dot(q,windGust.xy),dot(q,vec2(-windGust.y,windGust.x)));
    l.y+=.5*sin(l.x*.21+sin(l.x*.083)*2.);
    c=mix(c,(amb*.9+keyLight*.3*shaded)*vec3(.86,.89,.94),smoothstep(.5,.74,texture2D(fields,l*vec2(.0125,.105)).g)*(.35+.65*windGust.w)*(1.-inside)*(.16+.5*smoothstep(.8,.985,graze))*(1.-.8*smoothstep(3.2,4.2,lane)));
  }
  gl_FragColor=vec4(aerial(c*ao,P),1.);
}`.replace(/tracksOf\(lane\)/g,'exp(-sq((abs(lane-1.97)-.82)/.36))')

// ---------------------------------------------------------------------------
// The rock walls (crosta.js): two scans with their slope on the side a face looks to, a third one for the grain close by, beds, joints
// with worn edges, water streaks, moss and leaves on the ledges. Left out against the full one: the second side of a corner, running rain.
const BEDS=PIETRA.kind==='sandstone',g3=x=>x.toFixed(3),v3=a=>`vec3(${a.map(g3).join()})`
const ALP=real?.treeline?`(1.-.88*smoothstep(${g3(real.treeline-real.datum-24)},${g3(real.treeline-real.datum+8)},P.y))`:'1.'
export const granaGLSL=/*glsl*/`float nodo(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
// Rock is rough down to the grain, its picture is flat: seen along the wall every grain was pressed together to a hair, and the face flowed like planed wood. Here the look goes on to the first
// knob it meets, about 6 points wide at every distance: how far before the flat face that is, along v (the look in the plane of the face, both in metres). piano: how much the face looks this way.
float grana(vec2 q,vec2 v,float piano,float cella){
  mat2 M=mat2(.29,.957,-.957,.29);vec2 g=M*q/cella,s=M*v;g+=2.*(textureLod(fields,g*.043+.31,0.).rg-.5);
  float l=max(.02,length(s)),lungo=min(6.0,1.60*l/piano),dy=1./max(4.,lungo),y=1.,over=1.;s*=lungo/l;
  for(int i=0;i<7;i++){float d=.1+.9*smoothstep(.12,.88,nodo(g+s*y))-y;if(d>=0.){if(i>0)y+=dy*d/(d+over);break;}over=-d;y-=dy;}
  return max(y,0.)*lungo*cella/l;
}
`
// Rain on stone: a film that mirrors what the look meets beyond it, the sky over a face, dark road and wood under it, and the more of it the flatter one looks along the stone. (With a
// twentieth of the light about it, whichever way it looked, wet rock was only dark: dull as slate in a dry room.) e: how steeply the look goes on from there.
export const veloGLSL=/*glsl*/`vec3 velo(vec3 v,vec3 n,float r,vec3 amb){
  float nv=sat(dot(n,v)),e=2.*nv*n.y-v.y;
  return amb*mix(.2,1.45,smoothstep(-.2-.4*r,.3+.4*r,e))*(.02+(.6-.5*r)*pow(1.-nv,5.));
}
`
export const crostaRicca=/*glsl*/`
uniform highp sampler2DArray groundMap,groundNormal;
uniform float groundReady,damp,odometer,groundGain[10];
uniform vec2 terrainReach,canopySample;
uniform float trapasso;
varying vec3 P,mark;
varying vec4 N,skin;
varying vec2 coord;
varying vec3 gaze;
flat varying float block;
flat varying vec3 mean0,mean1;
flat varying vec4 tilt;
${pietraGLSL}${poseGLSL}${luceGLSL}
// One scan, turned by R, as colour over its mean with height, and its slope turned back into the plane of the face (lean: what the whole picture leans).
uniform float rain;
${veloGLSL}${granaGLSL}vec4 scan(vec2 q,vec2 dx,vec2 dy,mat2 R,float k,vec2 o,float layer,vec3 mean,vec2 lean,out vec2 slope){
  vec3 at=vec3(R*q*k+o,layer);
  vec2 a=R*dx*k,b=R*dy*k;
  vec4 c=textureGrad(groundMap,at,a,b);
  slope=(textureGrad(groundNormal,at,a,b).xy*2.-1.-lean)*R;
  return vec4(c.rgb*mean,c.a);
}
// The sun on the stone (x, as surfaceLight() tells it) and, if wanted, out in the open at q (y). Out of one loop: every place that asks for the sun brings the whole reading of its maps
// along, and Apple's compiler writes each of them out.
vec2 soleDue(vec3 p,vec3 n,vec3 q,bool due){
  leanOn(n);
  float was=sunHere,face=dot(n,sun)*inversesqrt(max(1e-6,dot(n,n)));vec2 s=vec2(0.);p+=n*clamp(118.*shadePixel,.02,.06)+sun*.012;
  for(int i=0;i<2;i++)if(i<1||due){float v=staticShadow(p);if(i<1)s.x=v;else s.y=v;p=q;} // (no break: Direct3D's translator makes a second copy of everything called in a loop that has one)
  s.x*=(1.-under*.993)*smoothstep(-.1,.08,face)*foltoQui.x;
  sunHere=max(was,s.x*smoothstep(-.12,.12,face)*(.3+.7*sat(face)));
  return s;
}
void main(){
  float delta=coord.y-odometer,reach=abs(delta)/(delta>0.?terrainReach.x:terrainReach.y);
  if(reach>.68&&smoothstep(.878,.992,reach)>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso))discard;
  vec3 n=safeNorm(N.xyz),out3=vec3(N.w,0.,mark.x),way=vec3(mark.x,0.,-N.w);
  float ao=skin.x,crack=skin.z*1.2,shades=block*255.+.5,great=floor(shades/16.);
  // (fuori, volta: what the sun throws onto a wall and the wall back into its recesses, below)
  vec3 fuori=coord.x>0.?-out3:out3;float volta=sat(1.3*dot(fuori,sun)+.15)*(1.-rainCloud);
  vec4 vista=vec4(0.),chiazze=vec4(0.);
  if(passId>.5){
    // reflections and the light probe: the stone by one look at its scan and one at the slope of that, laid on from the side the face looks to (from the front
    // alone every corner was combed hair and the wall behind it a plastered one), earth and leaves where something can lie, and as dark as it is wet
    vec3 fa=cross(dFdx(gaze),dFdy(gaze)),fw=abs(vec3(dot(fa,way),fa.y,dot(fa,out3)));bool su=fw.y>max(fw.x,fw.z),di=fw.x>fw.z;
    vec3 at=vec3((su?coord.yx:di?vec2(coord.x,P.y):vec2(coord.y,P.y))*.16+block*7.,10.);
    vista=texture(groundMap,at);chiazze=texture2D(fields,vec2(coord.y*.071,P.y*.063)+.31);vec2 lean=texture(groundNormal,at).xy*2.-1.;
    n=safeNorm(n+1.4*groundReady*((di&&!su?out3:way)*lean.x+(su?out3:vec3(0.,1.,0.))*lean.y));
  }
  vec2 sole=soleDue(passId>.5?P:P+n*(.02+.04*(1.-sat(dot(n,sun)))),n,P+fuori*1.7+vec3(0.,.4,0.),passId<.5&&volta>.03);
  if(passId>.5){
    vec4 s=vista,g=chiazze;
    vec3 c=mix(${v3(PIETRA.worn)},${v3(PIETRA.dark)},.35+.5*skin.w)*(.7+.5*block)*mix(vec3(1.),vec3(1.12,1.,.84),.6)*mix(1.,min(2.,dot(s.rgb*mean0,vec3(.3,.59,.11))),.75)*mix(.5,1.05,smoothstep(.28,.72,.6*g.r+.4*g.b+.35*(s.a-.5))); // (stains, joints and hollows, as they add up from afar)
    c=mix(c,vec3(.085,.075,.042)*(.6+.8*s.a),smoothstep(.55,.85,n.y+.3*(s.a-.5))*.85)*mix(vec3(1.),vec3(.62,.56,.49),.8*(1.-smoothstep(.1,1.1,mark.z)));
    c*=mix(1.,${BEDS?'.42':'.33'},damp);
    c=mix(c,vec3(.75,.8,.88),snowCover*smoothstep(.3,.7,n.y));
    gl_FragColor=vec4(aerial(c*(ambientLight(n,P)*ao*ao+keyLight*sat(dot(n,sun))*sole.x),P),1.);
    return;
  }
  vec3 ray=cameraPosition-P,gx=dFdx(gaze),gy=dFdy(gaze);
  float dist=max(length(ray),.01),near=1.-smoothstep(8.,16.,dist),close=1.-smoothstep(26.,44.,dist); // (what is finer than a pixel is not read at all)
  // (times a million: the product of two steps of a few millimetres is far below the floor of safeNorm(). Unmultiplied it came out much too short near by, and
  // with it the relief five times too deep, in another place at every size of the scene, and the ledges bare.)
  vec3 view=ray/dist,flat3=safeNorm(cross(gx,gy)*1.e6);if(dot(flat3,n)<0.)flat3=-flat3;
  // by the way the surface really lies there: on a narrow ledge the rounded normal still looks out
  vec3 m3=mix(n,flat3,smoothstep(.06,.3,1.-dot(flat3,n))),w=abs(vec3(dot(m3,way),m3.y,dot(m3,out3)));
  int one=w.z>=w.x&&w.z>=w.y?2:w.y>=w.x?1:0;
  vec3 q=vec3(coord.y,P.y,coord.x),qx=dFdx(q),qy=dFdy(q),D=sign(vec3(dot(m3,way),m3.y,dot(m3,out3)));
  // (from the front, the side or above everything that leans in between was drawn out by half, down the slope: the picture lies on the nearest of the 26 planes of a cube, as in falda.js.
  // T: the level way in that plane, U: the way up in it)
  float most=max(w.x,max(w.y,w.z));D=normalize(D*step(vec3(.414*most),w));
  vec3 T=dot(D.xz,D.xz)<.1?vec3(1.,0.,0.):normalize(vec3(D.z,0.,-D.x)),U=dot(D.xz,D.xz)<.1?vec3(0.,0.,1.):normalize(vec3(0.,1.,0.)-D*D.y);if(T.x+.01*T.z<0.)T=-T;
  vec3 e1=way*T.x+out3*T.z,e2=way*U.x+vec3(0.,U.y,0.)+out3*U.z;
  vec2 u=vec2(dot(q,T),dot(q,U)),ux=vec2(dot(qx,T),dot(qx,U)),uy=vec2(dot(qy,T),dot(qy,U)),va=vec2(0.);
  vec4 h=fract(block*vec4(17.31,41.7,5.93,71.9)+vec4(.11,.37,.71,.53)),tone=vec4(1.,1.,1.,.5);
  float turn=${BEDS?'step(.5,h.x)*3.14159+.05*(h.y-.5)':'h.x*6.28318'},pick=step(${BEDS?'.5':'.62'},h.y);
  mat2 R=mat2(cos(turn),sin(turn),-sin(turn),cos(turn)),R2=${BEDS?'mat2(1.,0.,0.,1.)':'mat2(.809,.588,-.588,.809)*R'};
  vec3 bend=vec3(0.);
  if(groundReady>.5){
    // Seen along the wall a flat picture is drawn out to combed hair: there the look follows the heights of the scan, a hand deep, to the bump it meets.
    float ks=.13+.05*h.w,facing=dot(view,m3),depth=(1.-smoothstep(.32,.62,facing))*smoothstep(.03,.24,facing)*(1.-smoothstep(24.,40.,dist))*${BEDS?'.06':'.08'}; // (on what turns away altogether the search went half a metre in four strides: the picture ran in waves)
    if(depth>.004){
      vec3 go=(view/max(facing,.26)-m3)*depth;
      vec2 ud=vec2(dot(go,e1),dot(go,e2));
      float lod=log2(float(textureSize(groundMap,0).x)*ks*sqrt(length(ux)*length(uy))+1e-5)+.5,t=1.,was=0.;
      for(int i=0;i<6;i++){float gap=t-textureLod(groundMap,vec3(R2*(u+ud*(t-.5))*ks+h.zw*9.,11.-pick),lod).a;if(gap<0.){t-=.1667*gap/(was-gap+.001);break;}was=gap;t-=.1667;}
      u+=ud*(t-.5);
    }
    // (asked of the way the face really lies: by the rounded normal alone the knobs stood too high where that looks away and the face does not, one slice of rock beside the other like stairs. And
    // not where it looks this way anyway or turns away altogether)
    float vero=max(facing,dot(view,flat3)),punto=dist*length(dFdx(view)),quer=smoothstep(.12,.24,vero)*(1.-smoothstep(.4,.66,vero))*(1.-smoothstep(60.,90.,dist));
    if(quer>.01){
      vec2 v=vec2(dot(view,e1),dot(view,e2));float lp=log2(max(1.,300.*punto)),l0=floor(lp),lf=smoothstep(.2,.8,lp-l0),cella=.02*exp2(l0),k=0.;
      if(lf<1.)k=(1.-lf)*grana(u,v,vero,cella);if(lf>0.)k+=lf*grana(u,v,vero,2.*cella);
      u+=v*k*quer;va=(view-m3*facing).xz*k*quer;
    }
    vec2 s1,s2,s3;
    vec4 a=vec4(1.,1.,1.,.5),b=scan(u,ux,uy,R2,ks,h.zw*9.,11.-pick,pick>.5?mean0:mean1,pick>.5?tilt.xy:tilt.zw,s2);
    s1=vec2(0.);if(close>.01){a=mix(a,scan(u,ux,uy,R,.43+.16*h.z,h.xy*9.,10.+pick,pick>.5?mean1:mean0,pick>.5?tilt.zw:tilt.xy,s1),close);s1*=close;}
    tone=vec4(mix(sqrt(b.rgb),a.rgb,close)*mix(1.,dot(b.rgb,${lum}),.6),mix(b.a,a.a,.6*close));s1=s1*.95+s2*1.15;
    if(near>.01){vec4 c=scan(u,ux,uy,R2,1.7,h.wz*5.,10.,mean0,tilt.xy,s3);tone.rgb*=mix(1.,dot(c.rgb,${lum}),.45*near);tone.a=mix(tone.a,c.a,.25*near);s1+=s3*.5*near;}
    bend=e1*s1.x+e2*s1.y;tone.rgb=min(tone.rgb,vec3(3.));
  }
  // --- water, cracks, soil ---
  vec4 slow=texture2D(fields,vec2(coord.y*.071,P.y*.063)+.31),flaw=texture2D(fields,vec2(coord.y*.77+coord.x*.4,P.y*.81));
  vec4 run=texture2D(fields,vec2((coord.y+.83*coord.x)*.61+.17*slow.r+.05*flaw.g,P.y*.034));
  float cavity=tone.a,water=sat((skin.w*1.35+(run.g-.5)*1.3+(run.r-.5)*.6+(slow.b-.5)*1.5+(tone.a-.5)*.7-.44)*1.45)*smoothstep(.05,.3,skin.w)*(1.-smoothstep(.45,.8,n.y))*smoothstep(-.7,-.2,n.y);
  vec3 col=pietra(tone.rgb,P,n,(great+.5)/16.,cavity,water)*(.9+.2*fract(shades/16.)),sheen=pietraSkin;
  ${BEDS?`if(great<2.5){
    // shale: a stack of thin leaves, crumbling, hollowed out under the beds
    vec2 sq0=vec2(coord.y*.31+.3*h.x,P.y*2.3+.12*slow.r);
    float leaf=.6*texture2D(fields,sq0).r+.4*texture2D(fields,vec2(coord.y*1.7,P.y*6.1+.2*slow.g)).g;
    bend+=vec3(0.,1.,0.)*clamp((leaf-.6*texture2D(fields,sq0+vec2(0.,.022)).r-.2)*2.6,-.7,.7)*(1.-smoothstep(25.,60.,dist));
    col=mix(col,${v3(PIETRA.red??PIETRA.dark)}*(.25+4.6*dot(col,${lum})),great<1.5?.85:.1);
    col*=mix(.42,1.2,smoothstep(.3,.68,leaf));cavity=min(cavity,smoothstep(.25,.6,leaf));
  }
  // (beds part along a plane that weathers back in a soft dark hollow)
  float wide=.001+.017*sq(sat(2.3*(.75*slow.b+.25*flaw.g)-.7));`:`// gneiss is banded: a fine drawn-out grain, the same way through all blocks
  col*=1.+${PIETRA.kind==='anorthosite'?'.16':'.42'}*(texture2D(fields,vec2(coord.y*.21+P.y*.12+coord.x*.1,P.y*1.35-coord.y*.52+coord.x*.4)).b-.5);
  // (a joint is a narrow shadow with sharp edges, a finger wide at most)
  float wide=.0015+.02*sq(sat(2.2*(.75*slow.b+.25*flaw.g)-.55));`}
  float cx=dFdx(crack),cy=dFdy(crack),px=max(abs(cx)+abs(cy),.6*length(gx)),rift=crack+.02*(tone.a-.45)+.012*(flaw.r-.5);
  float line=(1.-smoothstep(wide-px*.6,wide+px*.7,rift))*sat(1.4*wide/max(px,.0008))*(1.-smoothstep(35.,90.,dist))*${BEDS?'.75':'.95'};
  // (where several corners of the mesh lie in the joint its number is nought over a whole cell, and there stood a black board a foot wide. That is a cleft: the rock
  // goes on in it, in the shade, with earth here and there, and the joint runs along its edges)
  float cleft=(1.-smoothstep(.1,.4,(abs(cx)+abs(cy))/max(length(gx)+length(gy),1e-5)))*(1.-smoothstep(.01,.05,crack));line*=1.-cleft;
  // Snow lies in the joints and bridges them wherever the slab beside them holds it: they ran on black through the cover, at the foot and on the shoulders.
  // (asked of the way the stone lies there, not of the side of the joint, which is steep)
  float colma=snowCover>.001?snowCover*(1.-smoothstep(.05,.14,crack))*smoothstep(.2,.5,n.y+.2*(tone.a-.5)+.16*(flaw.b-.5)):0.;
  line*=1.-colma;cleft*=1.-colma;
  if(crack<.09&&dist<28.&&colma<.95){
    // the stone rounds down into it: one side of the joint takes the light, the other lies in shade
    vec3 r1=cross(gy,n),r2=cross(n,gx);float det=dot(gx,r1);
    vec3 into=(r1*cx+r2*cy)*(det<0.?-1.:1.)/max(abs(det),1e-7);
    bend-=into*min(1.,1./max(length(into),.001))*(1.-smoothstep(wide*.5,wide+.028+.03*flaw.b,rift))*(.35+.75*sat(wide*70.))*(1.-smoothstep(16.,28.,dist))*(1.-colma);
  }
  col*=1.-.68*line;ao*=1.-.6*line;
  col=mix(col*(1.-.42*cleft),vec3(.095,.078,.056)*(.35+1.3*tone.a),.45*cleft*smoothstep(.52,.72,flaw.g+.7*(tone.a-.5)));ao*=1.-.28*(1.-smoothstep(0.,.07,crack))*(1.-smoothstep(20.,60.,dist));ao=mix(ao,max(ao,.8),colma);
  ${/^(ny218|ny73|ny86|ny9n)$/.test(routeName)?`if(h.y<.13&&dist<36.&&w.z>.9){
    // half pipes of the holes drilled for the blast, on a clean face here and there; each shows between two broken ends (crosta.js)
    float pitch=.75+.35*h.w,hole=coord.y/pitch+h.x*3.,hi=floor(hole),b8=floor(block*255.),g1=hash21(vec2(hi,b8+.5)),g2=hash21(vec2(hi+7.3,b8+3.5));
    float hx=(fract(hole)-.5+.3*(g2-.5))*pitch+.03*(g1-.5)*mark.z,along=(mark.z-2.8*g1+.5)/(1.+2.6*g2*g2)+.22*(slow.g-.5)+.16*(flaw.b-.5);
    float bore=step(.35,g2)*smoothstep(.9,.97,w.z)*smoothstep(.3,.2,abs(m3.y))*(1.-smoothstep(.02,.026,abs(hx)))*smoothstep(0.,.04,along)*(1.-smoothstep(.75,.95,along))*(.3+.7*fract(g1*7.))*(1.-smoothstep(24.,36.,dist));
    bend+=way*(-hx/.029)*bore;ao*=1.-.3*bore;col*=1.-.12*bore;
  }`:''}
  // soil, needles and moss wherever something can lie
  vec4 flat1=texture2D(fields,P.xz*.37+P.y*.11),flat2=texture2D(fields,P.xz*1.9+.4);
  float up=smoothstep(.42,.8,n.y+.25*(tone.a-.5)),level=min(m3.y,flat3.y)+.05*(tone.a-.5),foot=1.-smoothstep(.1,1.1,mark.z+.5*(flaw.g-.5)+.5*(slow.b-.5));
  float bed=smoothstep(.82,.92,level)*smoothstep(.42,.62,flat1.a*.45+flat2.a*.3+.7*(slow.g-.5)+.12+.3*(1.-ao));
  bed=max(bed,(1.-smoothstep(.1,.5,mark.z+.5*(flat1.g-.5)))*smoothstep(.79,.88,level))*${ALP};
  float green=sat(smoothstep(.55,.78,.36*up+.5*flat1.r+.38*flat2.b-.3*(tone.a-.5)+.07*water+.3*(1.-sat(dot(n,sun)+.3))*(1.-ao)+.22*foot-.12*sheen.x-.18-.34*sat(dot(n,sun)))*${ALP}*${BEDS?'1.':'.8'})*smoothstep(-.6,-.1,n.y); // (nothing grows on a ceiling)
  vec3 nr=safeNorm(n+bend*1.25);
  float rough=.86-.2*sheen.x;
  if(groundReady>.5&&green+bed>.03){
    vec2 mu=one==1?P.xz+va:u,mx=one==1?dFdx(P.xz):ux,my=one==1?dFdy(P.xz):uy;
    vec4 mf=vec4(.12,.13,.07,.5),lf=mf;if(green>.03&&dist<80.)mf=textureGrad(groundMap,vec3(mu*.62,3.),mx*.62,my*.62);
    float m=smoothstep(.2,.62,green*(.5+.9*mf.a)+.25*(1.-cavity)*green);
    col=mix(col,mix(vec3(.052,.058,.026),vec3(.13,.137,.062),smoothstep(.06,.34,dot(mf.rgb,${lum})))*mix(vec3(1.12,1.,.86),vec3(.92,1.,.86),smoothstep(.35,.65,flat2.r))*(.55+.9*mf.a),m);
    nr=safeNorm(mix(nr,n,.5*m));rough=mix(rough,.95,m);
    int lies=flat1.b+.3*(flat2.r-.5)>.56?4:flat1.g>.5?7:0;
    if(bed>.03)lf=textureGrad(groundMap,vec3(mu*.5+.3*h.xy,float(lies)),mx*.5,my*.5);
    vec3 lc=lf.rgb*groundGain[lies];
    lc=mix(vec3(dot(lc,${lum})),lc,.62)*mix(vec3(.55,.49,.43),vec3(1.12,1.,.86),smoothstep(.3,.62,.6*flat2.g+.4*flat1.a))*(.6+.8*lf.a)*mix(vec3(.5,.47,.45),vec3(1.),smoothstep(-.05,.6,mark.z+.5*(flat2.r-.5)+.3*(flat1.g-.5)));
    float b=smoothstep(.35,.65,bed*(.6+.8*lf.a))*(1.-snowCover);
    col=mix(col,lc,b);rough=mix(rough,.92,b);water*=1.-b;nr=safeNorm(mix(nr,n,.6*b));
  }
  // splashed earth at the foot, and damp that climbs out of the ditch
  col=mix(col,col*vec3(.5,.43,.36),foot*.75);
  // --- light ---
  float cave=mix(.42,1.,smoothstep(.06,.6,cavity));
  ao=(.13+.87*ao*sqrt(max(ao,0.)))*mix(cave,1.,.35*sheen.x);
  float snow=0.;
  if(snowCover>.001){
    snow=posa(one==1?P:vec3(coord.y+coord.x*.8,0.,P.y),n,clamp(nr.y-n.y+.5*(tone.a-.5),-.5,.5),skin.y,0.,.62);
    // (and on every small step of a rough face a little of it)
    snow=max(snow,snowCover*.85*smoothstep(.3,.58,nr.y+.3*(tone.a-.5)+.2*(flaw.b-.5))*smoothstep(.25,.75,skin.y)*smoothstep(-.1,.15,n.y));
    snow=max(snow,.94*colma);
  }
  float fell=damp*(1.-snow)*mix(.35,1.,smoothstep(-.5,-.05,n.y)),wet=sat(fell*(.74+.26*skin.y)+water*.85*(1.-snow));
  col=max(vec3(0.),mix(vec3(dot(col,${lum})),col,1.+.35*fell))*mix(1.,${BEDS?'.38':'.29'},wet*(1.-.5*water));
  // On what is steep the rain gathers in sheets, a hand to an arm wide, soft at their edges: the stone under them is darker and its grain drowned, and small waves go down them.
  // (With a rim of its own each of them was a chalk line.)
  float corre=0.;vec3 liscia=n;
  if(fell*rain>.02&&dist<70.){
    float qx=coord.y+.83*coord.x;
    corre=smoothstep(.45,.68,.62*texture2D(fields,vec2(qx*.47+.1*slow.r,P.y*.029)).g+.38*texture2D(fields,vec2(qx*1.6+.2*flaw.g,P.y*.07)+.37).r)*smoothstep(.85,.5,n.y)*smoothstep(-.35,0.,n.y)*sat(rain*1.6)*fell*(1.-smoothstep(40.,70.,dist));
    vec2 onda=texture2D(fields,vec2(qx*2.3,P.y*1.3+clock*.62)).rg-.5;
    liscia=safeNorm(mix(nr,n,.8)+(vec3(0.,1.,0.)*onda.x+way*onda.y)*.32*(1.-smoothstep(10.,28.,dist)));
    col*=1.-.38*corre;
  }
  float lit=sole.x,diff=sat(dot(nr,sun))*smoothstep(-.18,.06,dot(n,sun))*mix(cave,1.,.5);
  vec3 amb=ambientLight(nr,P)*ao,light=amb*mix(.72+.28*skin.y,1.,.2)+keyLight*(diff+.03*ao)*lit,g1=dFdx(nr),g2=dFdy(nr);
  // What the sun throws onto a wall comes back into its recesses and onto the sides turned away from it, a fifth to a third of the light out there. (Without
  // that they were black squares with ruler-straight edges, holes in a paper model, in the low sun of ny218 above all.)
  // (out3 looks away from the middle of the road on the right side of it, and into the rock: there the wall looks the other way)
  volta*=1.-.8*diff*lit;
  if(volta>.03)light+=keyLight*${v3(PIETRA.worn)}*volta*sole.y*(.34+.5*(1.-skin.x))*(1.+1.2*smoothstep(0.,-.7,n.y))*(1.-.7*line); // (a ceiling sees the sunlit ground)
  // (grain finer than a pixel scatters the light: without that every damp block sparkled)
  float r=min(1.,sqrt(sq(mix(rough,.3,wet*.8))+min(.45,dot(g1,g1)+dot(g2,g2))));
  vec3 nf=safeNorm(mix(mix(nr,n,.5*wet),liscia,corre)); // (water fills the grain)
  float gloss=min(.35,pow(max(sat(dot(nr,safeNorm(sun+view))),.001),mix(90.,6.,r))*mix(.5,.03,r)*mix(1.,.12,smoothstep(0.,.3,fell))); // (half damp stone glittered most: white patches behind the cars, PHOTO)
  col=col*light+keyLight*gloss*lit*diff+mix(amb*.012*(.2+pow(1.-sat(dot(nf,view)),5.)),velo(view,nf,mix(r,.2,.7*corre),amb),wet);
  if(snow>.004)col=mix(col,neveLuce(P,safeNorm(mix(nr,n,.6)),lit,mix(ao,1.,.3)*mix(.5,1.,skin.y)),snow);
  gl_FragColor=vec4(aerial(col,P),1.);
}`


// The stones of sassi.js, loose ones and those of the parapets: the stone's own picture for its shape, the scan of the rock laid on from the side
// it looks to, the colours of litica.js, then what lies and grows on it. The rules of the long program, without single minerals and discs of lichen.
// wall: from this shape on it is a stone of a wall. high: up to where its faces go, there the coping stands out over them and takes the sky from them.
// Snow lies on the wall: in the shade right under its edge the coping is dark, and where it melts the stones below are wet in streaks, each as long as it got.
// (for both programs of the stones; asks for n, h, snow. sotto_: that shade, colato: wet)
export const gronda=(wall,high)=>`float sotto_=0.,colato=0.;
  if(snowCover>.01&&vI.x>${(wall-.5).toFixed(1)}){
    if(vW.x>0.)sotto_=snowCover*smoothstep(.12,.45,n.y)*(1.-snow);
    vec2 w_=normalize(vec2(vC.z,-vC.x)+vec2(1e-5)),r_=P.xz-floor(P.xz*.125)*8.;float s_=dot(r_,w_);
    vec4 a_=texture2D(fields,vec2(s_*.43,h*.05+.13)),b_=texture2D(fields,vec2(s_*2.7,h*.17+.41));
    colato=.85*snowCover*smoothstep(.47,.6,a_.g+.35*(b_.r-.5))*smoothstep(-.1,.16,h-${(high+.12).toFixed(3)}*(.15+1.1*b_.a))*(1.-snow)*smoothstep(-.5,.1,n.y);
  }`
export const sassiRicca=(wall,high=.72)=>/*glsl*/`
uniform mediump sampler2DArray sassiSkin;
uniform highp sampler2DArray groundMap,groundNormal;
uniform float groundReady,damp,sassiRiver,groundGain[10];
varying vec3 P,vL,vUv;
varying vec4 vO;
varying float vNew,vLivello;
varying vec3 vN;
flat varying vec3 vA,vB,vC;
flat varying vec4 vI;
flat varying vec2 vW;
${pietraGLSL}${luceGLSL}${veloGLSL}
void main(){
  float S=vI.y,id=vI.z,h=vUv.z;
  mat3 M=mat3(vA,vB,vC);
  vec3 ks=inversesqrt(max(vec3(dot(vA,vA),dot(vB,vB),dot(vC,vC)),vec3(1e-8)));
  vec4 pm=texture(sassiSkin,vec3(vUv.xy,vI.x));
  vec3 nl=safeNorm((pm.xyz*2.-1.+vec3(0.,1e-3,0.))*ks),n=safeNorm(M*(nl*ks));
  float cav=pm.a;bool built=vI.x>${(wall-.5).toFixed(1)};
  float shade=surfaceLight(passId>.5?P:P+n*(.02+.04*(1.-dot(n,sun))),n); // (asked in one place, for mirrors as well: soleDue() above tells why)
  if(passId>.5){
    vec3 c=mix(${v3(PIETRA.worn)}*(.6+.8*cav)*vI.w,vec3(.09,.09,.045),.4*forest*smoothstep(.55,.9,n.y)*(1.-snowCover));
    c=mix(c,vec3(.74,.78,.84),snowCover*smoothstep(.3,.6,n.y));
    gl_FragColor=vec4(aerial(c*(ambientLight(n,P)+keyLight*(sat(dot(n,sun))+.05)*shade),P),1.);
    return;
  }
  vec3 ray=cameraPosition-P;float dist=max(length(ray),.01);vec3 V=ray/dist;
  vec3 g=abs(vec3(dot(vN,vA),dot(vN,vB),dot(vN,vC))*ks),faccia=abs(cross(dFdx(vL),dFdy(vL)));if(built)g=faccia; // (in a wall by the face itself: by the smooth normal of a coarse mesh the flank under the rim got the picture from above, in streaks like fur)
  int m=g.x>g.y&&g.x>g.z?0:g.y>g.z?1:2;
  float k=mix(.6,.3,smoothstep(.15,.9,S)),hi=.5;
  vec3 q=vL*k+fract(id*vec3(7.7,3.3,5.1))*3.,dx=dFdx(vL)*k,dy=dFdy(vL)*k,scan=vec3(1.),nr=n;
  vec2 u=m==0?q.yz:m==1?q.zx:q.xy,ux=m==0?dx.yz:m==1?dx.zx:dx.xy,uy=m==0?dy.yz:m==1?dy.zx:dy.xy;
  if(groundReady>.5){
    float layer=fract(id*5.31)<.62?10.:11.;
    vec4 c=textureGrad(groundMap,vec3(u,layer),ux,uy);vec2 s=textureGrad(groundNormal,vec3(u,layer),ux,uy).xy*2.-1.;
    scan=min(c.rgb/max(textureLod(groundMap,vec3(.5,.5,layer),16.).rgb,vec3(.01)),vec3(3.));hi=c.a;
    nr=safeNorm(M*((nl+.8*(m==0?vec3(0.,s):m==1?vec3(s.y,0.,s.x):vec3(s,0.)))*ks));
  }
  vec2 u1=built?u/k*.41:P.xz*.37+P.y*vec2(.21,-.13),u2=built?u/k*1.9:P.xz*1.7+P.y*vec2(1.1,-.9); // (a stone in a wall by its own metres: by the world's they ran down the face of some stretches in threads)
  vec4 cl=texture2D(fields,u1+id),fi=texture2D(fields,u2+id*3.);
  // in a wall: how deep in the joint between two stones, raked out a finger or two
  float joint=!built?0.:vW.x>0.?.85*smoothstep(vW.x-.03,vW.x-.004,abs(vL.x))*mix(1.,.3,smoothstep(${(high+.01).toFixed(3)},${(high+.11).toFixed(3)},h)):max(smoothstep(.006,.05,abs(vW.y)-vL.z),.55*smoothstep(${(high-.13).toFixed(3)},${(high-.01).toFixed(3)},h));
  float cavity=sat(.5+(cav-.5)*1.5+(hi-.5)*.6)*(1.-.6*joint);
  vec3 col=pietra(scan,P,n,id,cavity,0.)*vI.w;float old=1.-pietraSkin.x;
  if(built&&vW.y<0.){col=vec3(${PIETRA.kind==='sandstone'?'.108,.1,.087':'.215,.2,.178'})*(.6+.7*cavity)*(.8+.4*cl.g)*(.85+.3*fi.r);old=0.;} // the mortar between the stones (as in sassi.js)
  col*=(1.+.22*vNew*(1.-old))*(built?mix(.7,1.,smoothstep(-.05,.5,h+.25*(cl.b-.5))):1.);
  // splashed dark at the foot; moss on old shoulders, in hollows and near the damp ground
  float foot=1.-smoothstep(0.,1.,h/(.05+.17*min(S,1.3))+.7*(cl.b-.5)+.3*(fi.r-.5)),loose=built?0.:step(vW.x,-.5);
  col*=mix(vec3(1.),vec3(.5,.45,.4),.8*foot)*(1.-.5*sassiRiver*(1.-smoothstep(.02,.1+.3*min(S,1.),h)));
  float grown=built?.18:(.2+1.15*smoothstep(.22,.7,fract(id*9.7)))*(1.-.75*loose)*mix(.45,1.,smoothstep(.08,.4,S));
  float moss=((.13+.36*forest)*smoothstep(-.15,.8,n.y)*grown+.22*foot+.45*(.5-cav)+.12*old-.2*vNew-(built?.2-.24*(1.-smoothstep(0.,.3,h)):0.))*${ALP}*(1.-.7*snowCover);
  moss=smoothstep(0.,.2,moss+.85*(cl.a-.5)+.35*(fi.g-.5)-.36)*(1.-.8*sassiRiver);
  // leaves and needles: in hollows, on level tops, and in the wedge round the foot
  float rest=smoothstep(.6,.86,n.y)*(.35+.65*smoothstep(.62,.3,cav))*(built?.3+.7*forest:.6+.4*forest)*(1.-snowCover)*${ALP}*(built?.5:smoothstep(.12,.4,S)*(1.-.8*loose))*(1.-.85*sassiRiver);
  float wedge=smoothstep(.004,.07,vO.z+.03*(fi.b-.5)),lit=max(max(wedge,(1.-smoothstep(.6,1.1,h/((.012+.045*min(S,1.2))*(.2+1.6*cl.r+.8*max(fi.a-.5,-.2)))))*(1.-sassiRiver)),(built?step(.66,rest*(.55+.9*cl.g)+.35*(fi.b-.5)):smoothstep(.3,.42,rest*(.35+1.3*cl.g)+.35*(fi.b-.5))));
  float rough=.82;
  if(groundReady>.5&&moss+lit>.004){
    vec4 mf=textureGrad(groundMap,vec3(u*.62/k,3.),ux*.62/k,uy*.62/k),lf=textureGrad(groundMap,vec3(P.xz*.5,0.),dFdx(P.xz)*.5,dFdy(P.xz)*.5);
    moss=smoothstep(.1,.5,moss*(.45+mf.a));
    col=mix(col,mix(vec3(.036,.042,.015),vec3(.12,.128,.046),smoothstep(.06,.34,dot(mf.rgb,${lum})))*(.5+.9*mf.a),moss);
    lit=smoothstep(.35,.62,lit*(.6+.75*lf.a))*(1.-snowCover);
    col=mix(col,mix(vec3(dot(lf.rgb,${lum})),lf.rgb,.7)*vec3(.9,.84,.76)*groundGain[0]*(.62+.4*lf.a),lit);
    nr=safeNorm(mix(nr,mix(n,safeNorm(vec3(vO.x,1.,vO.y)),lit),max(.5*moss,.6*lit)));rough=mix(rough,.94,max(moss,lit));
  }
  vec3 liscia=built&&snowCover>.01?safeNorm(mix(n,safeNorm(vN),.8)):n;
  float fondo=1.,snow=snowCover*max(max(smoothstep(.55,.84,liscia.y+.4*(.5-cav)*(built?.4:1.)+.2*(cl.a-.5)),wedge),max(smoothstep(.35,.6,vO.w+.25*(fi.r-.5)),.8*smoothstep(.3,.6,liscia.y+.3*(cl.a-.5)+.5*(.5-cav))*smoothstep(.4,.7,fi.r+.3*(hi-.5))));
  vec3 bank=safeNorm(mix(liscia,safeNorm(vec3(vO.x,1.,vO.y)),wedge));
  // A loose stone: a thick cap on what looks up (the mesh has raised it, vO.w), its edge torn by the relief of the rock, not washed out, and on the flank
  // dabs only where a ledge stands out. (With a soft slope of white and runs down its side every boulder was an egg.)
  if(snowCover>.01&&!built){
    vec4 ne=textureGrad(fields,u*1.4+id,ux*1.4,uy*1.4);
    // (far off the mesh has a few dozen corners, and the snow lay from one to the next, over the flank as well: there the point asks its own normal)
    float posa=mix(vO.w,snowCover*smoothstep(.4,.8,n.y)*smoothstep(-.02,.1*S+.02,h),smoothstep(24.,60.,dist/S));
    float cade=posa+1.00*(.34*(ne.r-.5)+.24*(hi-.5)+.3*(.5-cav)),w=max(.05,.8*fwidth(cade));
    fondo=max(smoothstep(.5,.95,cade),wedge);
    snow=snowCover*max(max(smoothstep(0.50-w,0.50+w,cade),wedge),0.85*smoothstep(.14,.3,nr.y-n.y+.3*(ne.g-.5)+.16*n.y)*smoothstep(-.15,.2,n.y));
    // (the rim turns down and out, and the rock right under it stands in its shade)
    bank=safeNorm(bank+(1.-fondo)*vec3(n.x,-.3,n.z)+.22*vec3(ne.b-.5,0.,ne.r-.5));
    col*=mix(1.,.8*(1.-.45*smoothstep(.12,.48,cade)),snowCover*(1.-snow));
  }
  ${gronda(wall,high)}
  float ao=mix(.4,1.,smoothstep(.1,.58,cavity))*(1.-.5*(1.-smoothstep(0.,.45*S+.07,h))*(.72-.4*n.y))*(1.-.78*joint)*(1.-.55*sotto_),dn=dot(n,sun);
  float sh=shade*mix(.5,1.,smoothstep(.06,.4,cavity))*(1.-.5*joint)*(1.-.7*sotto_),diff=sat(dot(nr,sun))*smoothstep(-.216,.056,dn);
  // rain: wet stone is darker; only a film on what looks at the sky reflects it
  float open=smoothstep(-.75,.4,n.y+.35*(cl.r-.5)),fell=damp*(1.-snow)*mix(.45,1.,open),wet=sat(fell*(1.-.4*moss)+.35*foot*(1.-snow)+colato);
  col*=mix(1.,.42,wet*(1.-.4*moss));
  vec3 amb=ambientLight(nr,P)*ao,g1=dFdx(nr),g2=dFdy(nr),nf=safeNorm(mix(nr,n,.5*wet));
  float r=min(1.,sqrt(sq(mix(rough,.35,wet*.8))+min(.45,dot(g1,g1)+dot(g2,g2))));
  col=col*(amb+keyLight*(diff+.05*ao)*sh)+keyLight*min(.35,pow(max(sat(dot(nr,safeNorm(sun+V))),.001),mix(90.,6.,r))*mix(.4,.03,r)*mix(1.,.12,fell))*sh*diff
    +mix(amb*.012*(.2+pow(1.-sat(dot(nf,V)),5.)),velo(V,nf,r,amb)*(1.-.6*moss),wet);
  if(snow>.004)col=mix(col,neveLuce(P,safeNorm(mix(nr,bank,built?.94:fondo<1.?.8:.7)),shade,mix(ao,1.,.5)*mix(.74,1.,fondo)),snow);
  gl_FragColor=vec4(aerial(col,P),1.);
}`
