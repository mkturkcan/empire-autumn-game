// Manto • the pavement of the real roads: aggregate, cracks, tar, repairs and paint. surface.js marks the pieces of its road shader
// that these take the place of with //[name ... //] (as strada-fondo.js does with the water for ?route=strada); the drives, lots
// and walks (platz.js) are made from the same grain, so that a side street is of one stuff with the road it leaves.
//
// The grain is the scan asphalt_02 (Poly Haven CC0, 3 m): stones of 5 to 12 mm, some pale, some rust. Cracks run through it at the
// same places in every tile, but the strip between them (u .2 to .57) has none: every cell of a triangle grid 80 cm wide takes its own
// piece out of that strip, half of them mirrored, so nothing comes back down a straight road. Its slow tones are divided out;
// what is left is 1 on average, and the tone of the road is set by the numbers below.
// Tones, linear: old asphalt .13, two years old .07, worn white paint .55, worn yellow .47/.3/.05, tar .025.
import * as T from 'three'
import * as WorkerModule from './crepe.js?worker&inline'
import {SIDE,TILE,NET,LONG,ROWS} from './crepe.js'
import {real} from './route.js'
import {paveTexture} from './pave.js'
import {sgombera} from './sgombero.js'

let veins=null
// The picture of all cracks (crepe.js); until the worker has drawn it there are none.
export function crepeTexture(){
  if(veins)return veins
  const t=veins=new T.DataTexture(new Uint8Array([255,255,128,128]),1,1)
  t.name='crepe';t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true
  if(typeof document==='undefined')return t
  const put=a=>{
    t.dispose();t.image={data:a,width:SIDE,height:SIDE}
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=16;t.needsUpdate=true;sgombera(t)
  }
  const alone=()=>import('./crepe.js').then(m=>put(m.crepe()))
  t.ready=new Promise(ok=>{
    const Lab=WorkerModule.default
    if(typeof Worker!=='function'||!Lab){alone().then(ok);return}
    try{
      const w=new Lab()
      w.onmessage=e=>{put(e.data);w.terminate();ok()}
      w.onerror=()=>{w.terminate();alone().then(ok)}
      w.postMessage(0)
    }catch{alone().then(ok)}
  })
  return t
}
export function mantoUniforms(u){
  const p=paveTexture('asphalt_02')
  u.mantoColour??={value:p.colour};u.mantoDetail??={value:p.detail};u.crepe??={value:crepeTexture()}
}
const f=x=>x.toFixed(6)
export const granaGLSL=/*glsl*/`
uniform sampler2D mantoColour,mantoDetail,crepe;
struct Grana{vec3 hue;float high;vec2 tilt;float rough,ao;}; // colour against its mean, height, slope, roughness, occlusion
vec3 scaglia(vec2 p,vec2 v){
  float h=hash21(v+.5),s=fract(h*113.7)<.5?-1.:1.;
  vec2 q=p-.8*vec2(v.x+.5*v.y,.8660254*v.y);
  return vec3(.385+s*q.x/3.,fract(h*57.31)+q.y/3.,s);
}
Grana grana(vec2 p,vec2 gx,vec2 gy,vec3 eye,float deep){
  vec2 g=p/.8,k=vec2(g.x-.57735027*g.y,1.15470054*g.y),b=floor(k),r=k-b;
  float z=1.-r.x-r.y,s=step(z,0.),q=2.*s-1.;
  vec3 w=vec3(-z*q,s-r.y*q,s-r.x*q);
  vec2 A=b+s,B=b+vec2(s,1.-s),C=b+vec2(1.-s,s),t;
  if(w.y>w.x){w.xy=w.yx;t=A;A=B;B=t;}
  if(w.z>w.x){w.xz=w.zx;t=A;A=C;C=t;}
  if(w.z>w.y){w.yz=w.zy;B=C;}
  gx/=3.;gy/=3.;
  vec3 a=scaglia(p,A);vec2 m=vec2(a.z,1.),ax=gx*m,ay=gy*m;
  vec4 c=textureGrad(mantoColour,a.xy,ax,ay);
  if(deep>.01){
    // Parallax: 7 mm from the tips of the stones to the pits between them.
    vec2 o=vec2(0.),st=-eye.xy/max(eye.z,.2)*m*(.007/3./6.)*deep;float layer=1.,h=c.a*1.25;
    for(int i=0;i<6;i++){if(h>=layer)break;layer-=.1667;o+=st;h=textureGrad(mantoColour,a.xy+o,ax,ay).a*1.25;}
    a.xy+=o;c=textureGrad(mantoColour,a.xy,ax,ay);
  }
  vec4 e=textureGrad(mantoDetail,a.xy,ax,ay);
  float low=log2(float(textureSize(mantoColour,0).x))-4.;
  Grana x;x.hue=c.rgb/max(textureLod(mantoColour,a.xy,low).rgb,.01);x.high=c.a;x.tilt=(e.rg*2.-1.)*m;x.rough=e.b;x.ao=e.a;
  float near=w.x-w.y;
  if(near<.16){
    // Where two pieces meet the higher stones win, over a hand's width.
    a=scaglia(p,B);m=vec2(a.z,1.);ax=gx*m;ay=gy*m;
    vec4 c2=textureGrad(mantoColour,a.xy,ax,ay),e2=textureGrad(mantoDetail,a.xy,ax,ay);
    float mine=sat(.5+near*3.2+(c.a-c2.a)*3.);
    x.hue=mix(c2.rgb/max(textureLod(mantoColour,a.xy,low).rgb,.01),x.hue,mine);x.high=mix(c2.a,x.high,mine);
    x.tilt=mix((e2.rg*2.-1.)*m,x.tilt,mine);x.rough=mix(e2.b,x.rough,mine);x.ao=mix(e2.a,x.ao,mine);
  }
  return x;
}
// How much of a pixel px metres wide a line of half width w covers whose middle is e away; a hairline fades, it does not break up.
float riga(float e,float w,float px){return sat(.5+(w-e)/px)*min(1.,2.6*max(w,0.)/px);}
// Distances out of the crack picture, metres from the edge of the crack.
float lunga(vec2 p,vec2 gx,vec2 gy){vec2 t=vec2(${f(1/TILE[0])},${f(1/TILE[1])});return textureGrad(crepe,p*t,gx*t,gy*t).r*.08-.01;}
float maglia(vec2 p,vec2 gx,vec2 gy){return textureGrad(crepe,p*${f(1/NET)},gx*${f(1/NET)},gy*${f(1/NET)}).g*.08-.01;}
// One crack across the road: x its way (m), y its width 0 to 1. row: any whole number.
vec2 traversa(float x,float row,float px){vec4 w=textureLod(crepe,vec2(x*${f(1/LONG)}+.5,(mod(row,${ROWS}.)+.5)/${ROWS}.),clamp(log2(px*${f(SIDE/LONG)}),0.,4.));return vec2(w.b*.5-.25,w.a);}
`
// How old the road is at station d, 0 to 1 (seg: which contract, own: its second die); the same numbers as below.
export const ageGLSL=/*glsl*/`float mantoAge(float d,out float seg,out float own){
  float k=floor(d/520.),cut=520.*k+520.*(.15+.7*hash21(vec2(k,31.7)));seg=d<cut?k-1.:k;own=hash21(vec2(seg,47.3));
  float a=hash21(vec2(seg,13.1));return a*a*(3.-2.*a);
}
`
const pieces={
// The scan, the age of the road, and its repairs, which have a grain of their own.
a:/*glsl*/`  vec2 dX=dFdx(presso),dY=dFdy(presso),wrapD=vec2(coord.x,giro(400.));
  vec3 c1=cross(dFdy(gaze),norm),c2=cross(norm,dFdx(gaze));
  vec3 tanX=c1*dX.x+c2*dY.x,tanY=c1*dX.y+c2*dY.y;
  float tb=inversesqrt(max(1e-12,max(dot(tanX,tanX),dot(tanY,tanY))));
  tanX*=tb;tanY*=tb;
  // Overlay contracts of 160 to 880 m, each with its own age, butted at a sawn joint: 0 black and new, 1 old, pale, cracked and patched.
  // (cut by hand: it leans a little, and stones have broken out along it)
  float dc=d+coord.x*.011+.05*(texture2D(fields,vec2(coord.x*.17,.37)).r-.5)+.035*(texture2D(fields,uv*.61).g-.5)+.012*(grit.b-.5);
  float segK=floor(dc/520.),cutK=520.*segK+520.*(.15+.7*hash21(vec2(segK,31.7))),seg=dc<cutK?segK-1.:segK;
  float ageJoint=min(abs(dc-cutK),min(abs(dc-520.*(segK+1.)-520.*(.15+.7*hash21(vec2(segK+1.,31.7)))),abs(dc-520.*(segK-1.)-520.*(.15+.7*hash21(vec2(segK-1.,31.7))))));
  float age=hash21(vec2(seg,13.1));age=age*age*(3.-2.*age);
  float old=smoothstep(.45,.95,age),fresh=1.-smoothstep(.12,.38,age),wornRoad=1.-fresh,segHash=hash21(vec2(seg,47.3));
  // Repairs: signed distance to the nearest one and its number. A culvert was dug up across both lanes, the outer wheel path
  // was milled out and filled, a hole squared off; now and then a cable lies along a lane.
  float patchBox=9.,patchId=0.;
  if(wornRoad>.01&&paint.r>-.1){ // (not on a bridge)
    float c=floor(d/137.),h=hash21(vec2(c,6.3)),b;
    if(h<.17*wornRoad){b=abs(d-137.*c-12.-113.*hash21(vec2(c,2.9))-coord.x*.14*(hash21(vec2(c,4.9))-.5))-.38-.5*hash21(vec2(c,7.1));if(b<patchBox){patchBox=b;patchId=h*93.+.13;}}
    c=floor(d/53.);h=hash21(vec2(c,3.7));
    if(h<.05*wornRoad+.2*old){
      float s=hash21(vec2(c,8.1))<.5?-1.:1.,whole=step(.6,hash21(vec2(c,1.3))),half_=mix(.72,1.86,whole);
      float r=d-53.*c-10.-33.*hash21(vec2(c,5.9)),t=.045*(hash21(vec2(c,6.8))-.5); // (never quite square)
      b=max(abs(coord.x-s*mix(3.12,1.98,whole)+r*t)-half_,abs(r-(coord.x-s*2.)*t*2.2)-1.4-5.4*hash21(vec2(c,9.4)));
      if(b<patchBox){patchBox=b;patchId=h*171.+.37;}
    }
    c=floor(d/23.);h=hash21(vec2(c,12.7));
    if(h<.02*wornRoad+.12*old){
      b=max(abs(coord.x-(hash21(vec2(c,8.6))<.5?-1.:1.)*(.8+2.1*hash21(vec2(c,1.9))))-.28-.42*hash21(vec2(c,2.7)),abs(d-23.*c-4.-15.*hash21(vec2(c,5.3)))-.35-.9*hash21(vec2(c,9.8)));
      if(b<patchBox){patchBox=b;patchId=h*213.+.71;}
    }
    c=floor(d/211.);h=hash21(vec2(c,9.9));
    if(h<.16*wornRoad){
      b=max(abs(coord.x-(hash21(vec2(c,5.1))<.5?-1.:1.)*(.9+2.2*hash21(vec2(c,8.7))))-.22-.12*hash21(vec2(c,6.6)),abs(d-211.*c-100.)-15.-60.*hash21(vec2(c,1.1)));
      if(b<patchBox){patchBox=b;patchId=h*57.+.93;}
    }
    // The saw runs straight, but stones break out along the cut.
    patchBox+=.03*(texture2D(fields,uv*.23).r-.5)+.016*(texture2D(fields,uv*.83).g-.5)+.007*(grit.b-.5);
  }
  float inside_=step(patchBox,0.),patchHash=fract(patchId*7.37);
  float relief=(1.-smoothstep(5.,10.,dist))*step(passId,.5);
  float mesh=1.+.45*inside_*step(.25,fract(patchId*2.9)); // (most repairs are of a finer mix)
  Grana G=grana(wrapD*mesh+inside_*vec2(patchId*3.1,patchId*1.7),dX*mesh,dY*mesh,vec3(dot(v,tanX),dot(v,tanY),dot(v,norm)),relief);
  float hS=clamp(.4+(G.high-.614)*1.1,0.,1.); // (mean .4: what the water, the leaves and the snow count on)
  // On a new road the binder still covers the stones; years of tyres and frost bare them.
  float bared=mix(.4,1.,smoothstep(.05,.8,age))*mix(1.,.62,inside_*step(.5,patchHash)),lumG=dot(G.hue,vec3(.3,.59,.11));
  vec3 alb=max(mix(vec3(1.),mix(vec3(lumG),G.hue,.8),bared),.12);
  vec3 arm=vec3(G.ao*1.12,G.rough+.16,0.),nS=vec3(G.tilt*mix(.75,1.05,age),0.);
  // A repair never lies flush: some stand a centimetre proud, others have sunk under the wheels. In a low sun its rim draws a line of light or shade.
  float ciglio=0.;
  if(abs(patchBox)<.09&&dist<45.){
    vec2 bs=vec2(dFdx(patchBox),dFdy(patchBox)),way=vec2(bs.x*dY.y-bs.y*dX.y,bs.y*dX.x-bs.x*dY.x)*sign(dX.x*dY.y-dX.y*dY.x);
    ciglio=(fract(patchId*4.7)<.45?-1.:1.)*(.3+.7*fract(patchId*8.3))*(1.-smoothstep(25.,45.,dist));
    nS.xy+=way*inversesqrt(max(1e-12,dot(way,way)))*.42*ciglio*(1.-smoothstep(.02,.055,abs(patchBox)));
  }
  // The pavement ends in a ravelled edge: rolled and nearly straight when new, later whole bites are missing.
  vec2 sG=vec2(coord.x,giro(220.))/2.2,gG=dX/2.2,hG=dY/2.2;
  float ragged=lane+(.3*(.45-hS)+.18*large+.1*(texture2D(fields,vec2(.37,d*.09)).g-.5))*(.3+.9*age)-.06*old*smoothstep(.55,.8,texture2D(fields,vec2(.71,d*.031)).r);
  sideGutter=smoothstep(4.05,4.12,ragged);
  // Out of the villages the edge of the slab is broken: frost and lorries have bitten pieces a forearm long out of it, between them it stands a hand farther out (under a new cover
  // it is nearly whole). Below it, two fingers deeper and in its shade, lies the shoulder. (The same edge as in ricca.js.)
  float fuori=-1.;vec4 morso=vec4(.5),briciole=vec4(.5);
  // (Where a side street comes in the asphalt goes on into it.)
  float segno=inside<.01?-paint.b*4.:0.,segni=floor(segno+.5)*step(fwidth(segno),1e-4);bool foce=coord.x>0.?mod(segni,64.)>31.5:segni>63.5;if(foce)sideGutter=0.;
  if(lane>3.7&&inside<.5&&paint.r>-.1&&!foce){
    float street=0.;for(int i=0;i<6;i++)street=max(street,step(streets[i].x,d)*step(d,streets[i].y));
    if(street<.5){
      float pe=max(.0012,fwidth(coord.x));morso=texture2D(fields,coord*vec2(.43,.39)+.23);briciole=texture2D(fields,coord*vec2(1.7,.9));
      fuori=lane+(.4*(texture2D(fields,vec2(coord.x<0.?.31:.74,d*.083)).g-.5)+.55*(morso.r-.5)+.12*(briciole.r-.5)+.14*(.45-hS))*(.35+.85*age)-4.16;
      sideGutter=smoothstep(-.006-.5*pe,.006+.5*pe,fuori);
    }
  }
`,
b:/*glsl*/`  vec3 sunColor=keyLight*(.1+.92*max(0.,dot(norm,sun)));
  vec3 base=alb*(1.+large*.16+fine*.06);
`,
// Tone, cracks, tar.
c:/*glsl*/`  vec4 slow=texture2D(fields,vec2(coord.x*.017+.37,d*.0029)),mid_=texture2D(fields,vec2(coord.x*.13+.7,d*.031));
  {
    float tone=mix(.07,.128,smoothstep(0.,.8,age))*(.94+.12*segHash);
    // The two lanes were laid one after the other.
    tone*=1.+.07*(hash21(vec2(seg,coord.x<0.?2.2:5.6))-.5)+.2*(slow.r-.5)+.14*(slow.g-.5)+.12*(mid_.b-.5);
    // Oil down the middle of the lane, the stones bared and polished where the wheels run.
    float inLane=1.-shoulder,oil=exp(-sq((lane-1.97+.16*(slow.b-.5))*3.1))*inLane*(.55+.9*texture2D(fields,vec2(.61,d*.031)).b);
    float tracks=(exp(-sq((lane-1.13)*3.3))+exp(-sq((lane-2.81)*3.3)))*inLane;
    tone*=1.-(.04+.15*age)*oil+(.015+.12*age)*(tracks-.4);
    tone*=1.-.34*oil*wornRoad*smoothstep(.6,.76,texture2D(fields,uv*vec2(.93,.61)).a);
    // A patch is as old as it is.
    // (and always darker than what it was let into; the wheels have not bared its stones yet)
    float fill=mix(.45,.66,patchHash*(.4+.6*fract(patchId*3.1)))*(1.+.16*(mid_.r-.5));
    tone=mix(tone,max(.04,tone*fill),inside_);
    base*=tone*mix(vec3(.985,1.,1.02),vec3(1.025,1.,.965),old*(1.-inside_));
  }
  // Sand and dust that the wheels do not reach lie in the pits along the edge and a little on the crown.
  float dusty=(smoothstep(3.3,4.05,lane+.5*(top.g-.5))*(.35+.5*age)+.12*(1.-smoothstep(.12,.42,lane))*age)*(1.-.5*inside_);
  base=mix(base,vec3(.185,.166,.138)*(.7+.6*rock.b),dusty*smoothstep(.62,.3,hS)*.75);
  float pd=max(.0012,fwidth(presso.y)),pl=max(.0012,fwidth(coord.x)),crack=0.,tar=0.,crumb=0.,sealed=step(.38,segHash),rimT=.011*(grit.b-.5)+.009*(rock.b-.5);
  float deck=smoothstep(.015,.12,-paint.r); // a bridge (road.js): paved in one go, with joints instead of cracks
  vec2 tarDir=vec2(0.); // (the sealer lies flat: with rounded shoulders it read as a rope)
  if(passId<.5&&wornRoad*(1.-deck)>.01){
    float soft=.05*sealed,none=.05*(deck+inside_); // (the lance smooths the way of a crack; a newer patch has none of the old ones)
    // Across the road, from the cold of the winters, some only over one lane; ten to forty metres between two of them.
    float k=floor(d/9.1),h=hash21(vec2(k,4.4)),p=hash21(vec2(k,7.7));
    if(p<(.08*wornRoad+.5*old)*step(.34,hash21(vec2(floor(k/7.),1.9)))){
      vec2 w=traversa(coord.x,floor(h*64.),max(pl,soft));
      float e=d-9.1*(k+.12+.76*fract(h*31.7))-w.x-coord.x*.07*(fract(h*91.3)-.5),stop_=fract(p*77.7)<.6?-9.:(fract(p*131.)<.5?coord.x:-coord.x)-3.4*fract(p*47.);
      float gone=none+.045*sat(stop_*.8),band=.026+.013*w.y-gone+rimT,open=.0009+(.0009+.0034*old)*w.y-gone,s=sealed*step(.18,fract(p*313.));
      tar=max(tar,s*riga(abs(e),band,max(pd,.005)));crack=max(crack,(1.-s)*riga(abs(e),open,pd));crumb=max(crumb,(1.-s)*riga(abs(e),open*2.+.006,pd));
    }
    // Along it, beside the tracks where the wheels bend the pavement, and a step in from the edge: each for some tens of metres,
    // then none for as long again. Laid end to end from single ways of 8.6 m.
    float sd=coord.x<0.?-1.:1.,outer=step(3.08,lane),cell=mix(71.,47.,outer),c=floor(d/cell),hc=hash21(vec2(c,sd*3.3+outer*11.+8.));
    if(hc<.09*wornRoad+mix(.34,.42,outer)*old){
      float m=cell*(.25+.5*fract(hc*71.3)),out_=abs(d-cell*c-m)-min(5.+24.*fract(hc*913.1),min(m,cell-m)-3.5);
      if(out_<3.){
        float b=floor(d/8.6);
        vec2 w=traversa(d-8.6*b-4.3,floor(hash21(vec2(b,sd*5.1+outer*3.+2.))*64.),max(min(pd,.06),soft));
        float way=mix(fract(hc*331.7)<.5?.55+.5*fract(hc*57.3):2.05+.55*fract(hc*57.3),3.42+.28*fract(hc*57.3),outer)+.34*(texture2D(fields,vec2(.23+.2*outer,d*.0043)).r-.5);
        float e=lane-way-w.x*mix(1.,.6,outer),gone=none+.045*smoothstep(-1.,3.,out_),band=.026+.013*w.y-gone+rimT,open=.0009+(.0009+.0034*old)*w.y-gone,s=sealed*step(.18,fract(hc*313.)),px=mix(pl,max(pl,pd),.3);
        tar=max(tar,s*riga(abs(e),band,max(px,.005)));crack=max(crack,(1.-s)*riga(abs(e),open,px));crumb=max(crumb,(1.-s)*riga(abs(e),open*2.+.006,px));
      }
    }
    // The joint between the lanes, in the gap of the yellow line: here open, there filled, there still tight.
    float e=abs(coord.x+.02*(texture2D(fields,vec2(.17,d*.23)).g-.5)+.01*(texture2D(fields,vec2(.67,d*1.7)).r-.5)),j=smoothstep(.44,.6,age*.5+.8*(texture2D(fields,vec2(.83,d*.017)).g-.3)+.25*(texture2D(fields,vec2(.31,d*.13)).b-.5));
    tar=max(tar,sealed*riga(e,(.014+.006*texture2D(fields,vec2(.57,d*.31)).a)*j-none+rimT*.6,pl));crack=max(crack,(1.-sealed)*riga(e,.0032*j-none,pl));crumb=max(crumb,(1.-sealed)*riga(e,.013*j-none,pl));
    // Worn out by the wheels: a net in the outer track. Toward its rim the cracks grow finer until none is left.
    float gs=coord.x<0.?-1.:1.,gc=floor(d/31.),gh=hash21(vec2(gc,gs*3.1+11.));
    if(gh<.12*old+.015*wornRoad&&lane<4.1){
      vec2 rel=vec2(lane-2.86,d-31.*gc-8.-15.*hash21(vec2(gc,gs+5.3)))/vec2(.5,1.6+3.6*hash21(vec2(gc,gs+6.4)));
      float rag=length(rel)+.8*(mid_.g-.5)+.6*(texture2D(fields,uv*.41).r-.5);
      if(rag<1.25){
        float px=mix(pl,max(pl,pd),.5),e2=maglia(vec2(coord.x,giro(390.)),dX,dY)+.03*smoothstep(.1,1.15,rag)+none;
        crack=max(crack,riga(e2+.002,.0036,px));crumb=max(crumb,.8*riga(e2,.012,px));
        base*=1.-.1*(1.-smoothstep(.5,1.1,rag))*(1.-inside_);
      }
    }
    // Round the repairs: the cut, and a band of tar poured on it.
    // (from a can and by hand: here a hand wide, there a finger, now and then it did not reach)
    float hand=texture2D(fields,uv*.37+.2).b,can=texture2D(fields,uv*1.3+.6).r;
    float cut=riga(abs(patchBox),.003,max(pl,pd)*.8),pour=step(.3,fract(patchId*5.3))*riga(abs(patchBox+.012*(can-.5)),(.006+.034*hand+.018*(can-.5))*smoothstep(.2,.34,hand+.3*(can-.5))+rimT,max(pl,pd)*.8);
    crack=max(crack,.7*cut*(1.-pour));tar=max(tar,pour);
  }
  // Where one surface ends and the next begins the seam was tarred.
  if(ageJoint<.2)tar=max(tar,riga(ageJoint,.02+.022*texture2D(fields,uv*.31).g+rimT,pd));
  crack*=1.-sideGutter;tar*=1.-sideGutter;crumb*=1.-sideGutter;
  // Under the wheels the tar has gone grey and the tips of the stones look out of it.
  float bald=smoothstep(.36,.6,hS+.4*(grit.b-.5))*(.25+.5*(exp(-sq((lane-1.13)*3.))+exp(-sq((lane-2.81)*3.))));
  tar*=1.-.6*bald;
  base*=1.-.18*crumb;
  // An open crack is full of grit and crumbled leaves, grey brown; black only where it gapes.
  base=mix(base,mix(vec3(.017,.0155,.0135),vec3(.06,.049,.036),smoothstep(.38,.62,.5*grit.g+.5*rock.r)),crack*.92);
  // Bitumen is black in every light and smooth: toward the sun a few short pieces glint, beside the mirror nothing shines.
  base=mix(base,vec3(.0215,.0212,.0216)*(1.+fine*.3)+.007*top.g,tar*.95);
  roughS=mix(mix(roughS,1.,.5*crumb),.42+.14*(top.b-.5),tar);
  float glint=smoothstep(.56,.72,texture2D(fields,vec2(coord.x*.19+.3,d*.21)).b);
  hS=mix(mix(hS,.05,crack),.5,tar*.8);
  float inPatch=inside_,hole=0.,gatorCrack=crack;
  moisture=max(moisture,wet*.5*crack);
  // Beyond the edge: gravel, and what the tyres have dragged of it onto the asphalt.
  if(sideGutter>.001){
    vec3 stones=textureGrad(gravelMap,sG,gG,hG).rgb*4.2;
    if(fuori>-.9){
      vec3 ghiaia=stones;
      // The shoulder: sand and dust with single stones, toward the verge earth, in tongues.
      float g=dot(stones,vec3(.3,.59,.11)),t=.5*mid_.g+.6*morso.g+.35*briciole.r-.5-(4.6-lane)*1.4,g2=dot(textureGrad(gravelMap,sG*2.3+.37,gG*2.3,hG*2.3).rgb,vec3(.3,.59,.11))*4.2;
      vec3 sabbia=min(g,.17+.1*g)*mix(vec3(1.22,.98,.72),vec3(1.06,1.,.9),smoothstep(.12,.3,g))*(.62+.5*morso.b);
      stones=mix(sabbia,vec3(.115,.078,.047)*(.35+3.*min(g2,.4))*(.7+.6*briciole.b),smoothstep(-.1,.12,t+.5*(g2-.2)));
      nS.xy=mix(nS.xy,vec2(g-dot(textureGrad(gravelMap,sG+vec2(.004,0.),gG,hG).rgb,vec3(.3,.59,.11))*4.2,g-dot(textureGrad(gravelMap,sG+vec2(0.,.004),gG,hG).rgb,vec3(.3,.59,.11))*4.2)*.9,sideGutter);
      // (a pull-off goes on beyond the shoulder: its gravel, not the earth of the verge)
      stones=mix(stones,mix(vec3(g),ghiaia,.75),smoothstep(4.55,5.,lane+.5*(morso.b-.5)));
      base=mix(base,stones,sideGutter);moisture*=1.-.42*sideGutter;
    }else base=mix(base,mix(vec3(dot(stones,vec3(.3,.59,.11))),stones,.75),sideGutter);
    arm=mix(arm,vec3(.9,.9,0.),sideGutter);hS=mix(hS,.35,sideGutter);roughS=mix(roughS,.92,sideGutter);
  }
  if(abs(fuori)<.14){
    float vede=(1.-smoothstep(.015,.06,pd))*(.35+.65*age),giu=smoothstep(-.006,.01,fuori)*(1.-smoothstep(.015,.11,fuori)),labbro=smoothstep(-.05,-.012,fuori)*(1.-smoothstep(-.012,.002,fuori));
    base*=1.-(.66*giu-.25*labbro)*vede;
  }
`,
d:'',
// Paint: double yellow, 10 cm lines and a gap of 10 cm; white edge lines of 10 cm (MUTCD, NYSDOT).
e:/*glsl*/`  float chipPx=max(fw,pd);
  float stoneSpec=smoothstep(.45,.62,hS)*(.25+.75*wear)*(1.-smoothstep(10.,40.,dist))*(1.-.9*tar)*(1.-.7*fresh);
  // road.js: directions that may overtake, bays; the code is whole at the vertices, 2 m apart, and between two that differ it is not read.
  float code=inside<.01?-paint.b*4.:0.,cr=floor(code+.5)*step(fwidth(code),1e-4);
  float passPlus=mod(cr,2.),passMinus=step(1.5,mod(cr,4.)),bay=coord.x>0.?step(7.5,mod(cr,16.)):step(15.5,mod(cr,32.)),mouth=coord.x>0.?step(31.5,mod(cr,64.)):step(63.5,cr); // (a pull-off; a side street)
  float broken=coord.x>0.?passPlus:passMinus,cyc=abs(fract(d/12.192+.375)-.5),aaC=paa/12.192,dash=1.-smoothstep(.125-aaC,.125+aaC,cyc);
  // Continental crosswalk in the hamlets (road.js encodes the offset).
  float walkOff=paint.g<-.1&&inside<.01?(.9+paint.g)*8.:9.,walk=0.;
  if(walkOff<2.)walk=riga(abs(fract((coord.x+.3)/1.2)-.5)*1.2,.3,fw)*riga(walkOff,1.5,paa)*(1.-smoothstep(3.6,3.7,lane));
  // The truck that laid them sways a centimetre over fifty metres, and the edges follow the stones.
  float x=lane+(coord.x<0.?-1.:1.)*.03*(textureLod(fields,vec2(.41,d*.0061),0.).r-.5)+.006*(hS-.4)+grain*.004;
  float single=passPlus*passMinus,edge=riga(abs(x-3.937),.05,fw),centre=riga(abs(x-.1*(1.-single)),.05,fw);
  broken=max(broken,single);
  centre*=mix(1.,dash,broken)*smoothstep(1.6,2.,walkOff);
  // A film of paint: it goes from the tips of the stones first, and in flakes; under the wheels that cut a bend sooner.
  float thin=.1+.24*old+.12*wornRoad,flake=.6*texture2D(fields,uv*vec2(1.7,.9)).g+.4*texture2D(fields,uv*vec2(.7,.17)+.3).r;
  float scuff=1.-.5*old*smoothstep(.55,.8,texture2D(fields,vec2(.13,d*.011)).r+.2*(texture2D(fields,vec2(coord.x*.7,d*.13)).g-.5));
  float worn=smoothstep(thin-.16,thin+.16,1.02-hS*.95+.55*(flake-.5)+.1*fresh)*scuff;
  // Repaired since the lines were painted, or not.
  float over=mix(1.,step(.45,fract(patchId*11.3)),inside_);
  edge*=worn*over*(1.-mouth)*(1.-sideGutter);centre*=worn*over;walk*=worn*(1.-.6*exp(-sq((abs(lane-1.97)-.82)*3.)));
  float ghost=0.;
  if(segHash>.6&&age>.3){
    // What is left of an earlier layout, a hand beside the present one.
    float gx=abs(coord.x-(hash21(vec2(seg,3.9))-.5)*.5);
    ghost=riga(abs(gx-.1),.05,fw)*(1.-centre)*smoothstep(-.3,.1,fine+large)*.3;
  }
  // (half of the cracks were sealed after the road was painted: there the tar lies over the lines; not on a single broken line,
  // 10 ft of paint and 30 ft of gap where both sides may pass: cut in two by the seam under it, it read as a double one)
  float lines=max(max(edge,centre),walk)*(1.-tar*step(.5,fract(segHash*9.7))*(1.-single*step(lane,.12)))*(1.-.85*crack*(1.-single*step(lane,.12)));
  float bead=smoothstep(.6,.9,texture2D(chip,uv*vec2(3.7,3.3)+.61).b)*lines*(.4+.6*(1.-old));
  vec3 white=mix(vec3(.7,.695,.67),vec3(.55,.54,.51),old),yellow=mix(vec3(.6,.355,.03),vec3(.47,.3,.05),old);
  float dirt=1.-.16*(flake-.3)*wornRoad-.1*(1.-smoothstep(.3,.5,hS));
  base=mix(base,base*1.25+vec3(.015),ghost);
  base=mix(base,mix(white,yellow,step(max(edge,walk),centre))*dirt*(.94+.06*lumG),lines*.96);
  roughS=mix(roughS,.68,lines);
`,
f:/*glsl*/`  // It stands two millimetres proud: close up a line of grime runs along its edge, and glass beads glint in it.
  float paintNear=1.-smoothstep(.0025,.008,chipPx),rpmLens=0.;
  if(paintNear>.01){
    float rim=max(riga(abs(abs(x-3.937)-.055),.004,fw)*over,riga(abs(abs(x-.1*(1.-single))-.055),.004,fw)*mix(1.,dash,broken)*over);
    base*=1.-.3*rim*paintNear*scuff*(.4+.6*age)*smoothstep(.35,.6,flake);
    bead=max(bead,step(.93,hash21(floor(vec2(coord.x,d-256.*floor(d/256.))*260.)))*lines*paintNear);
  }
`,
// The last asphalt before the edge and the first gravel: a little dirt. A bay goes on from it, there nothing lies in the way of the light.
g:/*glsl*/`  float occlusion=1.-.1*smoothstep(3.98,4.2,lane)*(1.-smoothstep(4.3,4.62,lane))*(1.-bay)*(1.-slush);
`,
// Sun on rough stones: they shade one another, so little is left of the mirror (at 20 degrees a quarter of the diffuse light).
h:/*glsl*/`  float nlS=max(dot(nr,sun),0.),nvS=max(dot(nr,v),.06),a2=sq(sq(max(roughS,.12))),dg=nH*nH*(a2-1.)+1.;
  float ggx=a2/(3.1416*dg*dg)*(.04+.96*pow(1.-sat(dot(v,halfWay)),5.))*.5*nlS/max(.02,nlS*sqrt(nvS*nvS*(1.-a2)+a2)+nvS*sqrt(nlS*nlS*(1.-a2)+a2));
  ggx*=mix(1.,.05+.6*glint,tar); // (with the broad lobe of the stones the sealer shone light brown in a low sun)
  float gloss=.25*lines,spec=ggx*arm.r*mix(.42,1.,gloss)+moisture*.287*pow(nH,284.)+puddle*1.91*pow(nH,1441.);
`,
j:/*glsl*/`  // The end of a bridge. The deck moves with the seasons, so there lies a strip of black rubber between two steel edges in a cut a hand
  // and a half wide, which was filled up again on both sides, never quite straight. Paint ends at the cut.
  if(paint.r<-.61){
    float dj=2.*floor(d*.5+.5),hj=hash21(vec2(dj*.5,5.5)),e=d-dj,r=abs(e+.012*(texture2D(fields,vec2(coord.x*.21,.71)).g-.5));
    float rag=.05*(texture2D(fields,vec2(coord.x*.37,e<0.?.13:.57)).r-.5)+.03*(texture2D(fields,vec2(coord.x*1.9,e<0.?.33:.81)).g-.5)+.008*(grit.b-.5);
    float bed=riga(r,.2+.1*hj+rag,pd)*(1.-sideGutter),strip=riga(r,.036,pd)*(1.-sideGutter),steel=riga(abs(r-.043),.006,pd)*(1.-sideGutter),seam=riga(abs(r-.2-.1*hj-rag),.007+.012*texture2D(fields,uv*.7).b,pd)*(1.-sideGutter);
    base=mix(base,vec3(.062,.061,.0605)*max(lumG,.25)*(.85+.3*mid_.r),bed*(1.-.8*lines*smoothstep(.09,.13,r)));
    base=mix(base,vec3(.024,.0236,.024),max(seam*.85*(1.-.6*lines),strip));
    base=mix(base,mix(vec3(.17,.165,.155),vec3(.11,.06,.035),smoothstep(.4,.65,grit.g)),steel*.85);
    roughS=mix(roughS,.75,max(strip,bed*.5));lines*=1.-max(strip,steel);puddle*=1.-.6*strip;moisture*=1.-.4*strip;
  }
`,
i:/*glsl*/`  c+=keyLight*(pow(nH,160.)*stoneSpec*(1.-lines)*.14+fres*.012*(1.-moisture)*(1.-.85*tar)*sunShaft(-v))*shading*(1.-slush);
`
}
export function manto(frag){
  if(!real)return frag
  const used=new Set()
  const out=frag.replace(/[ \t]*\/\/\[(\w)\n[\s\S]*?\/\/\]\n/g,(all,k)=>{used.add(k);return pieces[k]??all})
  const missing=Object.keys(pieces).filter(k=>!used.has(k))
  if(missing.length)console.warn('manto: no place for '+missing.join(' '))
  manto.prima=frag;manto.dopo=granaGLSL+out // (both texts: the photo studio times one against the other)
  return manto.dopo
}
