// Carte (cards) • the light game: every tree beyond the 3D crowns, from the wood at the roadside to the last ridge, with ONE short program in ONE pass.
// Before, the tree line lay its depth first and was then drawn once more where the depth is EQUAL, both with the long program of the near trees, and the
// far crowns had a third one that worked a tree out anew at each corner in every picture. A Mac keeps 128 pipelines at a time and pays for every corner
// and every cut twice; and where two programs did not agree on a depth, a tree stayed in the pale colour the picture is cleared with.
// Here a card brings its numbers with it. Sun, shade of the grove and air are asked at its corners, not in each pixel, and a pixel reads one picture.
// Two kinds of record in the same nineteen numbers (instanceMatrix, instanceColor), told apart by [2].y: 0 the tree line as scatter.js writes it
// (filare.js), 1, 2, 4 a crown of the far slopes and its ring (lontano.js), 8 one on a rock face (rupestri.js; [2].x: the light on it):
//   tree line   [0] width . . phase     [1] lean x, height, lean z, tile    [2] . 0 size code        [3] root, station          colour
//   far crown   [0] width taper pick lean   [1] height, stretch, sink, cell   [2] step ring size code   [3] root, station (+1e6)   tone, slope of the ground
import * as T from 'three'
import {common} from './light.js'
import {ventoGLSL,ramaGLSL} from './vento.js'
import {sorteggioGLSL,fustoGLSL,crownBoundGLSL} from './fogliame.js'
import {presi,luceFoglie} from './fronda.js'
import {PINO,SOLO} from './aghi.js'
import {mix} from './miscela.js'
import {lite} from './leggero.js'
import {filaVert,filaFrag,altaFila} from './fila.js'
import {real} from './route.js'

const f2=x=>x.toFixed(2)
// (the light of light.js, asked at a corner: there is no pixel there)
// (without the ground mist: it lies a few metres deep, dense at the foot of a tree and gone at half its height. As a straight line from corner to corner it
// went up to the tip: at every lake and in every valley the trees stood white before a dark slope, each morning. A point asks for it, below.)
const corners=common.replaceAll('gl_FragCoord','vec4(.5,.5,0.,.02)').replace('if(groundMist.z>0.){','if(false){')
const varying=/*glsl*/`
varying vec3 P,vInk,vAir,vVia; // the point, colour of its own, light of the air before it, and how much of its own light comes through
varying vec4 vC; // picture xy, height on the card, height in the crown
varying vec4 vA; // the way it faces (xz), how much of it is there, sun
varying vec4 vB; // species, its number, colour code, how deep in the wood
varying vec3 vD; // distance: 0 beside the road .. 1 where a crown is a few pixels; 1 a far crown, 0 the tree line; sun on the mist there
`
export const vertice=(NEAR,FAR,LAST)=>corners+varying+(lite?'#define VENTO_PRATO 1\n':'')+ventoGLSL+ramaGLSL+sorteggioGLSL+fustoGLSL+crownBoundGLSL+filaVert+/*glsl*/`
uniform float woodScale,woodRear,odometer,mirrorWood;
uniform vec4 woodRange;
uniform vec2 terrainReach,piccoli; // (piccoli: cambio.js, the way to a tree counts by its size)
invariant gl_Position;
// The needle trees (aghi.js aghiVert: keep in step). Which of the eight painted ones, where its top broke off, the way out of its crown toward the sun.
int varieta(float slot,float pick,float mis,float code){
  if(slot>3.5&&abs(code-(${SOLO}))<.00005)return 12;
  int q=int(floor(fract(pick*17.3)*3.999));if(mis<.5)q=q/2*2;
  if(slot>3.5&&pick>=.50013&&q==0)q=mis<.5?2:1+int(floor(fract(pick*29.7)*2.999));
  return (slot<3.5?(mis<.5||fract(pick*53.7)<.7?0:4):pick<.50013?8:12)+q;
}
float rotto(float slot,float pick,float code){return fract(pick*43.1)<(code*17.7778>=7.?.5:.045)?(slot<3.5?20.5:14.92)*(.55+.36*fract(pick*91.3)):99.;}
float uscita(vec3 p,vec3 s,float slot){
  vec3 c=vec3(0.,slot>3.5?4.5:slot<3.2?7.:14.,0.),r=slot>3.5?vec3(3.6,11.2,3.6):slot<3.2?vec3(5.7,14.5,5.7):vec3(7.,12.5,7.),o=(p-c)/r,d=s/r;
  float a=dot(d,d),b=dot(o,d),q=b*b-a*(dot(o,o)-1.);
  return q<0.?0.:max(0.,(-b+sqrt(q))/a);
}
void main(){
  gl_Position=vec4(3.,3.,3.,1.);
  P=vInk=vAir=vVia=vec3(0.);vC=vA=vB=vec4(0.);vD=vec3(0.);
  vec4 A=instanceMatrix[0],B=instanceMatrix[1],C=instanceMatrix[2],D=instanceMatrix[3];
  vec3 q=D.xyz,local;
  float x=position.x,t=position.y,code=C.w,keep=1.,quanti=0.,sc=max(.02,C.z),pick,sp,out_,H,bow,high,top;bool bare;vec2 c;
  vec2 to=cameraPosition.xz-q.xz;float dist=max(length(to),.01);vec2 toward=to/dist,right=vec2(toward.y,-toward.x);
  if(C.y<.5){
    // The tree line. In and out as in vegetation.js: over the middle trees, before the far crowns, by the station of the road.
    bool distant=code>.5;if(distant)code-=1.;
    float phase=A.w,near=length(playerPos.xz-q.xz),delta=D.w-odometer,edge=delta<0.?woodRear:woodRange.w;
    if(passId>.5){
      keep=passId<1.5&&mirrorWood>.5?max(float(distant),smoothstep(12.*woodScale,19.*woodScale,near+.229*phase)):1.;
      keep*=1.-smoothstep(105.,126.,near);if(passId>1.5)edge=min(edge,126.);
    }else keep=max(float(distant),clamp(2.*((code>.0004||C.z<.3&&code>-.0002?near:near/clamp(piccoli.x*C.z,piccoli.y,1.))+phase-woodRange.y)/max(1.,woodRange.z-woodRange.y),0.,1.))*(1.-smoothstep(.824*woodRange.w,woodRange.w,near));
    keep=min(keep,1.-smoothstep(.866*edge,edge,abs(delta)));
    if(keep<.00001||code*17.7778>7.984)return; // (a broken trunk has no crown)
    float tile=B.w,slot=floor(tile*.25),side=mod(tile,4.);
    pick=sorteggio(q.xz);
    float pine=slot>2.5&&slot<3.5?step(.7,fract(pick*53.7))*step(.5,C.z):0.;
    // measured extents of the painted trees (tools/chiome.mjs): clear sky round a crown is most of what a forest of cards costs
    vec4 ext=slot<.5?vec4(.16,.95,.94,.82):slot<1.5?vec4(.14,.58,.8,.66):slot<2.5?vec4(.16,.53,.61,.39):slot<3.5?pine>.5?vec4(.1,.7,.95,.86):vec4(1.,.96,.73,.31):vec4(.85,.69,.51,.19);
    x*=position.z>.5?max(max(ext.x,ext.y),max(ext.z,ext.w)):t<.01?ext.x:t<.17?max(ext.x,ext.y):t<.49?max(ext.y,ext.z):t<.78?max(ext.z,ext.w):ext.w;
    // past peak, or snow (some oaks and beeches hold on; the first snow of October falls on leaves)
    bare=code>.0004&&slot<2.5&&(code*17.7778>=7.||snowCover>.3&&fract(pick*37.)>(slot<.5?.6:slot<1.5?.5:.36));
    c=vec2((side+(.5+x)*.987+.0065)*.25,(7.-slot-(bare?5.:0.)+t*.987+.0065)*.125);
    float alta=1.,y=t;
    if(slot>2.5){
      c.x=(float(varieta(slot,pick,C.z,code)-(slot<3.5?0:8))+(.5+x*(fract(pick*31.9)<.5?-1.:1.))*.987+.0065)*.125;
      float cut=(rotto(slot,pick,code)+1.)/(slot<3.5?22.224:16.827);
      if(t>cut){c.y+=(cut-t)*.987*.125;y=cut;}
      alta=1.+${PINO.toFixed(3)}*pine;
    }
    float ys=y*B.y/sc-.84; // height in the tree, metres at its natural size
    local=vec3(right.x*x*A.x*alta,(y*B.y-.84*C.z)*alta,right.y*x*A.x*alta);
    if(slot<2.5){
      // the card of a young tree has the form of its crown near by: low, slim, a leader
      float young=1.-smoothstep(.34,.66,sc),lt=side*1.5708;
      if(young>0.){vec2 uovo=crescita(local.y/sc,young,false);local.xz*=uovo.x;local.y=uovo.y*sc;local.xz+=right*(young*sc*dot(storto(local.y/sc,pick),vec2(cos(lt),-sin(lt))));}
    }
    if(tile>=12.&&code>-.0002)local.y-=.6*C.z*(1.-smoothstep(.12,.3,C.z)); // krummholz: crown to the ground
    float yL=max(.01,y*(slot<.5?18.5:slot<1.5?18.3:slot<2.5?21.7:slot<3.5?21.4:16.));
    local.xz+=B.xz*(y*(1.-.8*raddrizza(yL)/yL));
    sp=slot<.5?step(pick,${f2(mix?.beech??.4)}):slot<1.5?2.+step(.66,fract(max(0.,code)*17.7778)):slot<2.5?4.+step(pick,${f2(mix?.aspen??.35)}):slot+3.+2.*pine;
    float form=slot>2.5&&slot<3.5?slot+.4*pine:slot;vec3 g=vec3(A.x/(slot<3.5?11.125:8.6),sc,A.x/(slot<3.5?11.125:8.6));
    out_=slot>2.5?uscita(local/g,sun/g,form):sunEntry(local/sc,sun,form)*sc;
    H=(slot<.5?17.:slot<1.5?17.4:slot<2.5?20.3:slot<3.5?20.5+4.*pine:14.9);bow=ys*alta/H;H*=sc;
    top=slot<2.5?.24:.02;high=t;vInk=instanceColor;vD.x=smoothstep(130.,480.,dist);
  }else{
    // A crown of the far slopes: grows in and out at the rims of its ring, stands on the ground that is drawn there.
    float ring=floor(C.y),big=fract(C.y)*1.0101,grow=ring<1.5?1.-smoothstep(${NEAR-260}.,${NEAR-40}.,dist):ring<3.?smoothstep(${NEAR-320}.,${NEAR-100}.,dist)*(1.-smoothstep(${FAR-700}.,${FAR-100}.,dist)):(ring<6.?smoothstep(${FAR-760}.,${FAR-160}.,dist):1.)*(1.-smoothstep(${LAST-900}.,${LAST-100}.,dist));
    if(grow<.02)return;
    bool planted=D.w<5e5;float delta=(planted?D.w:D.w-1e6)-odometer;
    if(planted){
      // in the corridor of the road's own wood they come as the planted trees leave
      float edge=delta<0.?woodRear:woodRange.w;
      keep=max(smoothstep(.824*woodRange.w,woodRange.w,dist),smoothstep(.866*edge,edge,abs(delta)));
      ${altaFila?`float folla=floor(B.w/2048.),s3=fract(A.z*17.3),E=q.y+${real.datum.toFixed(1)};if(keep<.999){${altaFila}}
      `:''}if(keep<.001)return;
    }
    q.y-=dist*dist*7.85e-8;if(ring<6.)q.y+=C.x*smoothstep(.84,.98,abs(delta)/(delta>0.?terrainReach.x:terrainReach.y));
    sc=C.z*mix(.7,1.,smoothstep(.02,.4,grow))*grow;pick=A.z;
    // cell: column of the picture + 8 x species + 128 x bare (1 in snow, 2 always) + 1024 if mirrored
    // + 2048 x how many firs stand on it (fila.js); then A.y is its width in pictures
    int cell=int(B.w+.5),col=cell&7,snow=cell>>7&3,folla=cell>>11;sp=float(cell>>3&15);
    bool con=sp>5.5;float slot=sp<5.5?floor(sp*.5):sp>6.5&&sp<7.5?4.:3.,k=con?.125:.25;
    bare=snow>1||snow>0&&snowCover>.3;
    c=vec2((float(col)+(.5+x*((cell&1024)!=0?-1.:1.))*.987+.0065)*k,(7.-slot-(bare?5.:0.)+t*.987+.0065)*.125);
    float w=x*A.x*(1.+(t-.55)*A.y)+A.w*t;
    local=vec3(right.x*w,(t*B.x-.84)*B.y-B.z,right.y*w)*sc;
    H=(B.x-.84)*B.y;bow=(t*B.x-.84)*B.y/H;H*=sc;out_=9.*sc;
    top=.24;high=t+.34*(big-.45);
    vec2 s=instanceColor.gb;
    if(folla>0){
      float su=dot(s,right);w=x*A.x;c.x=2.+(x+.5)*A.y*.125;code=su*A.x/(A.y*B.x*B.y);
      quanti=16.*filaPasso(float(folla),(dot(s,toward)-(cameraPosition.y-q.y)/dist)/(B.x*B.y*sc));
      local=vec3(right.x*w,(t*B.x-.84)*B.y-B.z+su*w,right.y*w)*sc;
    }
    vInk=vec3(instanceColor.r*mix(.68,1.1,smoothstep(-.12,.62,dot(vec3(-s.x,1.,-s.y),sun)*inversesqrt(1.+dot(s,s)))));vD.xy=vec2(smoothstep(60.,330.,dist),1.);
    // (on a rock face, rupestri.js: the wall throws its shade over what grows on it, one value for each of the three suns)
    if(ring>6.)vInk*=mix(mix(.42,1.,rainCloud),1.,dot(mod(floor(C.x*vec3(1.,.0625,.00390625)),16.)/15.,sunPick));
  }
  // it leans with the wind like the 3D tree it stands for (vento.js)
  vec4 aria;vec3 land=ventoThere(q.xz);
  local.xz+=ventoStem(q.xz,H,sp,pick,bare?1.:0.,land,aria)*ventoBow(bow).x;
  P=q+local;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*((q-cameraPosition)+local),1.);
  vC=vec4(c,high,sat((t-top)/(1.-top)));
  shadeLite=true;
  vA=vec4(toward,keep,surfaceLight(P+sun*out_,vec3(0.,.6,0.)));
  vec3 wood=groveAt(P);vB=vec4(sp+quanti,pick,code,1.-exp(-1.6*(wood.x+1.2*wood.y)));
  if(groundMist.z>2e-6)vD.z=mix(.35,1.,ridgeSun(P));
  vAir=aerial(vec3(0.),P);vVia=aerial(vec3(1.),P)-vAir; // (the air only adds and takes: two numbers say it all)
}`
// (the snow on near needles, aghi.js neveQuota, asks where it lies on its bough. Nobody calls it here, but it has to compile)
export const frammento=common+varying+'\n#define vFusto vec3(1.,0.,.06)\n#define vTree vec4(0.)\n#define vMode vec4(0.)\n'+/*glsl*/`
uniform sampler2D treeline,foglie;
uniform float damp,trapasso;
uniform vec2 canopySample;
#define keep vA.z
#define DENTRO vB.w
`+presi+luceFoglie+filaFrag+/*glsl*/`
void main(){
  float sp=mod(vB.x,16.),pick=vB.y,code=vB.z,away=vD.x,alto=vC.z;vec2 qui=vC.xy;bool ago=sp>5.5,fines=!ago&&vC.y<.375,lontano=vD.y>.5;
  float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy+canopySample*311.,vec2(.06711056,.00583715))));
  if(keep<.9999){
    // one level turns into the next by pieces of the crown near by, farther off by single points
    float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+(passId<.5?trapasso:0.));
    if(lontano)n=1.-n;else if(passId>.5&&passId<1.5)n=.5;else if(passId<.5&&gl_FragCoord.w>.0033){n=smoothstep(.1,.9,grumo(vC.xy*vec2(400.,900.)+pick*61.));if(vC.w<.001)n=.86+.14*n;} // (its trunk last: it stands a hand beside the real one)
    if(n>=keep)discard;
  }
  vec4 fa=texture2D(treeline,vC.xy,-.5);
  float lod=texelLod(vC.xy*vec2(2048.,ago?4096.:2560.));
  if(vC.x>1.5){
    // (a row of firs, fila.js)
    float t=(vC.y*8.-3.0065)/.987,y,verso;
    fa=fila(vec2((vC.x-2.)*8.,t),floor(vB.x*.0625),code,pick,lod,qui,y,verso);alto+=y-t;code=0.;
  }
  int kind=sp<6.5?0:sp>7.5?1:pick<.50013?2:3,specie=int(min(5.,sp)+.5);
  // (many alike on a slope: each hardwood lacks other pieces of its outline)
  if(lontano&&!ago&&!fines){
    vec2 c=vec2(fract(vC.x*4.)-.5,fract(vC.y*8.));
    fa.a-=.8*smoothstep(.42,1.,length((c-vec2(0.,.62))*vec2(2.5,2.8)))*smoothstep(.6,.34,grumo(c*vec2(5.5,6.5)+pick*vec2(71.,37.)));
  }
  vec4 pari=CARTA[kind];if(ago)fa.a*=pari.w;
  float aHash=passId>.5&&passId<1.5?0.:grain-.5,slope=max(fwidth(fa.a),1e-4),edge=leafCut(fa.a,lod,aHash,ago?1.:0.),seed=fa.r,wood=1.;
  bool same=!ago&&snowCover<.5;
  if(same)edge+=(PARI[specie*2+1].w-1.)/slope;
  if(fines){
    float k=clamp(lod-.5,0.,3.),g0=.3-.014*k-.03*snowCover,cov=smoothstep(g0,g0+.08-.007*k,fa.g)*smoothstep(.45-.017*k-.1*snowCover,.75-.033*k-.12*snowCover,fa.a);
    edge=(cov-.5)/max(fwidth(cov),.02)+aHash*.8;
  }else wood=smoothstep(.5,.62,fa.b);
  bool morto=ago&&code*17.7778>=7.; // a dead tree: its needles are gone, what is left is wood (frondaFondo)
  if(!ago)edge-=max(.36*snowCover,.42*smoothstep(.3,1.,fract(pick*9.17))*(.45+.55*vC.w))*.2/slope;
  if(edge<0.||morto&&fa.b<.56*exp2(-.45*max(0.,lod-1.)))discard;
  if(morto)wood=1.;
  // The crown of a card is a dome.
  vec3 V=cameraPosition-P;float reach=length(V);V/=max(reach,1e-3);
  vec3 d=normalize(vec3((fract(qui.x*(ago?8.:4.))-.5)*2.6,(fract(qui.y*8.)-.58)*2.2,.75));
  vec2 fw=normalize(vA.xy);vec3 nb=normalize(vec3(fw.y*d.x+fw.x*d.z,d.y,-fw.x*d.x+fw.y*d.z)),nl,c,col;
  float a=min(1.,clamp(.3+.55*length(d.xy)+.15*d.y,0.,1.)*1.18),giro=mix(1.,mix(.05,1.,smoothstep(.3,.9,alto)),away),aperto=APERTO(a)*giro;a*=giro;float inner=mix(1.,mix(.25,1.,smoothstep(.25,.85,alto)),away);
  float sh=vA.w,expo=smoothstep(0.,.72,a),soak=damp*rainCloud*(1.-snowCover);
  if(ago){
    inner*=pari.x*(.55+.9*fa.g);nl=normalize(nb+V*pari.y);
    float cell=hash21(floor(P.xz*4.3)+floor(P.y*5.1)),secco=.85*(1.-smoothstep(.04,.27,a))*smoothstep(.2,.6,cell)+.07*fract(seed*17.3),al=2.*fa.g,pad=0.;
    c=aghiTinta(float(kind),seed,smoothstep(0.,.7,a),secco,pick)*pari.z*mix(vec3(1.),vec3(.95,.93,.8),away);c=mix(lontananzaAghi(c,reach),c,snowCover);
    c*=mix(al*.55,al*1.08,sat(al));
    c=mix(c,mix(vec3(.09,.08,.068)*(.5+fa.g*1.3)*.5,vec3(.2,.225,.175)*(.35+fa.g*.9),smoothstep(.56,.72,fa.g)),wood);
    if(snowCover>.01){
      pad=snowCover*(morto?.4:neveRami(qui,sp>6.5&&sp<7.5,pick,lod,seed)*mix(.6,1.,sat(a+3.*a*(1.-a)*nb.y)));
      c=mix(c,neveColore(inner,sh),pad*.93);inner=mix(inner,.4+.6*inner,pad);
    }
    col=aghiLuce(c,a,nb,nl,inner,sh,V,1.,1.)*(1.-.2*soak*(1.-pad));
    if(snowCover>.01)col=neveOmbra(col,c,nl,inner,a,sh,pad);
  }else{
    inner*=.46;
    float shut=a,turned=0.;
    if(fines){a=mix(a,1.,mix(.72,.1,snowCover));inner=mix(inner,1.,mix(.6,.08,snowCover));}
    nl=nb;ramoTinta=.5;
    float zone=.5+.22*sin(P.x*.31+pick*40.)*sin(P.z*.27+P.y*.4);
    c=leafPigment(sp,code,seed,min(1.,fa.b*2.5),expo,vC.w,zone,pick,0.,turned);
    c=mix(c,mix(dot(c,vec3(.3,.59,.11))*vec3(1.16,.98,.58),c,.72)*.9,away);
    c=lontananza(c,reach)*(1.-.4*snowCover); // (scarlet goes to rust, distanza.js; under snow a leaf is wet: the same colour, darker)
    if(snowCover>.01){c=mix(c,mix(vec3(.17,.08,.035),vec3(.28,.155,.075),fract(seed*29.3))*(.75+.5*seed),(sp<1.5?.85:.3)*snowCover);c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(1.14,1.,.88),.25*snowCover);}
    if(!fines)c*=mix(vec3(1.),mix(vec3(.86,.74,.6),vec3(1.05,1.14,1.1),smoothstep(.12,.7,a)*mix(.6,1.,smoothstep(-.4,.6,dot(nb,sun)))),.6);
    c=min(c*(2.*fa.g)*1.1,vec3(.55));
    c=mix(c,(fines?mix(vec3(.148,.126,.108),vec3(.088,.074,.066),snowCover):FUSTO[specie]*(1.-(specie>3?.22:.27)*soak))*(.5+fa.g),wood);
    float tissue=1.-wood;
    if(snowCover>.01){
      // white on what faces the sky, in clots
      float lies=fines?mix(shut,1.,.2):a,load=snowCover*neveCiuffi(vC.xy,fines,pick,lod,seed)*mix(.4,1.,sat(lies+3.*lies*(1.-lies)*nb.y));
      c=mix(c,mix(vec3(.755,.857,1.),vec3(.72,.755,.79),rainCloud)*neveTinta(fines?.5:fa.g),load*.78);tissue*=1.-load;
    }
    float front=fines?0.:smoothstep(130.,420.,reach)*(1.-smoothstep(500.,1100.,reach))*smoothstep(-.34,-.12,dot(V,sun))*(1.-snowCover)*smoothstep(.4,1.3,dot(keyLight,vec3(.3,.59,.11)))*(1.-.45*smoothstep(250.,480.,reach));
    col=luceFoglie(c,fines?a:mix(aperto,a,snowCover),nb,nl,inner,tissue,sh,V,0.);
    if(same)col*=mix(PARI[specie*2+1].rgb,vec3(1.),wood);
    if(front>0.){
      float open=smoothstep(.12,.55,a)*mix(.7,1.,smoothstep(-.7,.3,nb.y)),lit=sh*smoothstep(0.,.5,a+3.*a*(1.-a)*dot(nb,sun)),deep=mix(.35,1.,smoothstep(.04,.2,dot(c,vec3(.3,.59,.11))));
      col*=mix(1.,mix(1.,mix(1.,mix(.3,1.,open),deep),lit)/(1.+6.*dot(col,vec3(.3,.59,.11))/dot(keyLight,vec3(.3,.59,.11))),front);
    }
    float Lc=dot(col,vec3(.3,.59,.11));
    col=max(vec3(0.),mix(vec3(Lc),col,1.+.375*soak))*(1.-.25*soak);
  }
  col+=c*airToward*(.45*dusk*dusk*smoothstep(.2,.95,vC.w)*(.4+.6*sat(.5+.5*dot(nb,normalize(vec3(sun.x,.3,sun.z)))))*(.35+.65*inner));
  col=mix(col,bounce*.5,.15*smoothstep(350.,1900.,reach))*(1.-.26*smoothstep(2600.,4200.,reach));
  vec3 ink=vInk;if(!lontano&&snowCover>.01)ink*=mix(vec3(1.),dot(ink,vec3(.3,.59,.11))/max(ink,vec3(1e-3)),snowCover);
  col*=ink;
  float peak=max(col.r,max(col.g,col.b)),high=max(0.,peak-.591);
  col*=(min(peak,.591)+high/(1.+high*2.85))/max(peak,.0001);
  col=col*vVia+vAir;
  if(groundMist.z>2e-6){vec4 m=mistOver(P,reach,-V,0.,vD.z);col=mix(col,m.rgb,m.a);} // (the last step of aerial(), light.js)
  gl_FragColor=vec4(sano(col),1.);
}`
// uniforms: those of the near trees (vegetation.js), so that both fade by the same numbers.
export const cartaMaterial=(uniforms,near,far,last)=>new T.ShaderMaterial({name:'Carte',uniforms,vertexShader:vertice(near,far,last),fragmentShader:frammento,defines:{LIEVE:1},side:T.DoubleSide})
