import * as T from 'three'
import {alpineSurface} from './alpine.js'
import {common} from './light.js'
import {cragVertex} from './falesia.js'
import {soilGLSL} from './soil-view.js'
import {grainGLSL,fallHueGLSL} from './bosco.js'
import {real} from './route.js'
import {spiragli,SPAN} from './spiragli.js'
import {mix} from './miscela.js'
import {strati} from './scan.js'
import {develop,canDevelop,address} from './sviluppo.js'
import {pacco,foglio,lato} from './deposito.js'
import {finer} from './affina.js'
import {pila} from './arrivi.js'
import {frei} from './frei.js'
import {small,lite,rich,ricche,prati,contorni,leggero,filtro} from './leggero.js'
import {frondaRicca,frondaRiccaLontana} from './fronda-ricca.js'
import {prova,cartella} from './prova.js'
import {trapasso,VICINO,fronde,piccoli,folla,CESPI,LEGNO,FOGLIE,PIEGA,TRONCO,FRONDA,AGHI,LEGNA,RAMETTI} from './cambio.js'
import {cortecciaGLSL} from './corteccia.js'
import {aghiVert,PINO} from './aghi.js'
import {sorteggioGLSL,fustoGLSL,treeWindGLSL,crownBoundGLSL,pineFormGLSL,firFormGLSL,turnedGLSL,crownGLSL,chiomaFrag} from './fogliame.js'
import {frondaLieve,frondaLontana,frondaFondo,fondoVert} from './fronda.js' // (the light game: a sixth of the compile time, same cut and colours)
import {ventoGLSL,ramaGLSL} from './vento.js'

const vertex=/*glsl*/`
${leggero}${lite?'#define VENTO_PRATO 1\n':''}attribute vec4 info;
// Where a leaf stood one picture ago, for the averaging over frames: the whole wind once more at every corner. The light game asks for it on a strong Mac alone (VIA, fronda-ricca.js), where
// every tree has the air of its own place (VENTO_PRATO, vento.js); there only the stem bends, so that is one more look at the table.
#if defined(${lite?'VIA':'EQUAL'})&&defined(RAMI2)&&!defined(FERMO)
#define MOTO
#endif
// CARTE: programs for cards alone (filare.js, light game). The compiler then drops the near trees, which every corner of a card used to run through.
#ifdef CARTE
#define TIPO 5.
#else
#define TIPO info.x
#endif
varying vec3 P,N,Vcolor;
varying vec2 coord;
varying vec4 vMode;
varying float keep;
varying float fallCode;
${sorteggioGLSL}uniform float clock,passId,woodScale,woodRear,odometer,impostors,snowCover,mirrorWood;
uniform vec3 playerPos;
uniform vec2 woodAnchor;
uniform vec4 woodRange;
#ifdef RICCO
uniform vec2 piccoli; // (metres to a tree as they count for its card: a small one is small in the picture sooner, cambio.js)
#define PRESTO(d,mis) (fallCode>.0004||(mis)<.3&&fallCode>-.0002?(d):(d)/clamp(piccoli.x*(mis),piccoli.y,1.))
#else
#define PRESTO(d,mis) (d)
#endif
uniform float soloCarte;
#if defined(DEPTH)&&defined(CHIOMA)
uniform float taglio; // metres over the root where a card ends: the contact map of the sun takes the feet of the trees alone (rullo.js)
uniform vec3 suolo; // the road's height there and four metres and a half, as a plane: a tree that stands lower goes up to that
// To the sun a tree shows one side for ever. The camera of its map moves with the
// car: crowns turned toward that one cast another shadow after every refresh.
#define VERSO (sun*1e4)
#else
#define VERSO (cameraPosition-q)
#endif
#ifdef CHIOMA
// Real roads: crowns of chioma.js, shaded by fogliame.js.
varying vec4 vTree;
varying float vGiro;
varying vec3 vFusto;
attribute vec3 lato,asse;
#ifdef RAMI2
attribute vec4 vento;
#ifdef RICCO
uniform vec2 folla; // how much of their way the wood and the leaves of a leaf tree have (cambio.js)
#endif
varying vec2 vAria;
#ifdef MOTO
varying vec2 vMoto;
#endif
#ifdef FILI
uniform float righe; // rows of the picture
#endif
${ventoGLSL}${ramaGLSL}
#endif
uniform sampler2D fields;
uniform vec3 sun;
${fustoGLSL}${treeWindGLSL}${crownBoundGLSL}${pineFormGLSL}${firFormGLSL}${turnedGLSL}
#ifdef RAMI2
${aghiVert}
#endif
// three in ten conifers of the hemlock slot are white pines (aghi.js varieta: none of the small ones)
float isPine(float pick,float mis){return step(.7,fract(pick*53.7))*step(.5,mis);}
// Leafless hardwoods: past peak, or snow (some oaks and beeches hold on).
float sat01(float x){return clamp(x,0.,1.);}
bool leafless(float slot,float code,float pick){
  // (the first snow of October falls on leaves: about half of the hardwoods still have theirs)
  return code>.0004&&slot<2.5&&(code*17.7778>=7.||snowCover>.3&&fract(pick*37.)>(slot<.5?.6:slot<1.5?.5:.36));
}
#endif
// Depth first, then colour where the depth is EQUAL (treePrepass, treeColor): two programs, and Apple's compiler rounds each in its own way
// unless the position is promised to be the same. Without this whole trees stayed in the pale colour that the picture is cleared with.
invariant gl_Position;
#ifdef FONDO
${fondoVert}
#endif
void main(){
  coord=uv;
  vMode=info;
  Vcolor=instanceColor;
  vec3 p=position;
  vec3 q=instanceMatrix[3].xyz;
  vec3 local,nrm=normal; // (needle trees turn it with their boughs)
  mat3 m=mat3(instanceMatrix);
  keep=1.;
  float esile=1.; // how thin a limb is drawn on a thin stem
  #ifdef CHIOMA
  vGiro=1.;vFusto=vec3(9.,0.,0.);
  #ifdef RAMI2
  vAria=vec2(0.);
  #ifdef MOTO
  vMoto=vec2(0.);vec3 ${lite?'passo':'era'}=vec3(0.);
  #endif
  #endif
  #endif
  // Autumn palette code of the tree (scatter.js fallCode). The skyline
  // proxy keeps its distant flag in the integer part. Ground cards take
  // a negative per-plant seed instead.
  fallCode=instanceMatrix[2].w;
  if(fallCode>.5)fallCode-=1.;
  if(TIPO>3.5&&TIPO<4.5)fallCode=-.001-fract(sin(dot(floor(q.xz*3.1),vec2(12.9898,78.233)))*43758.5453);
  #ifndef ROCK
  if(TIPO>1.5&&TIPO<2.5&&info.y>1.5){
    // middle-LOD crown fill (arbor.js, ao+2): pure foliage, so a bare
    // crown (snow, or past peak) drops it instead of discarding every texel
    vMode.y-=2.;
    if(fallCode>.0004&&(snowCover>.3||fallCode*17.7778>=7.)){gl_Position=vec4(3.,3.,3.,1.);return;}
  }
  #endif
  #ifdef ROCK
    float span=instanceMatrix[0].w;
    if(span>1.){
      // Low stone clusters taper into a point below the soil. No part
      // crosses the shoulder or jumps to a new shape as the view changes.
      float grow=1.-smoothstep(.644*span,span,length(playerPos.xz-q.xz));
      if(grow<.0001){
        gl_Position=vec4(3.,3.,3.,1.);
        return;
      }
      p*=grow;
      coord=vec2(instanceMatrix[2].w,grow);
    }else if(span< -1.){
      // Reflections use the lighter guide surface and have a shorter
      // catchment. Its trailing edge used to jump in the road puddles.
      // Keep every sample tied to the car rather than the survey anchor.
      float edge=passId>.5?53.*woodScale:-span;
      // Lower a distant rock into the slope over the last part of its
      // visible range. The anchored base never slides along the bank.
      float bury=smoothstep(.731*edge,edge,length(playerPos.xz-q.xz));
      if(bury>.999){
        gl_Position=vec4(3.,3.,3.,1.);
        return;
      }
      p.y-=bury*.98;
      p*=1.-bury;
    }
    if(instanceMatrix[1].w>.5&&passId<.5){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
  #endif
  bool proxy=TIPO>4.5;
  #ifdef RICCO
  float cartaVia=0.; // how far the middle tree is on its way to the card
  #endif
  #ifndef ROCK
  if(proxy||TIPO<2.5){
    bool distant=instanceMatrix[2].w>.5;
    float radial=length(woodAnchor-q.xz);
    // Keep a single set of branches in the shadow and reflection views.
    // The driver sees two short, complementary dissolves: detailed twigs
    // to the same tree's structural mesh, then that mesh to the far crown.
    #ifdef DEPTH
      // One and the same shape casts everywhere in a sun map: the mesh (0) or the
      // card (1). A circle between them (2, the fictional road) moves with the car,
      // and the shadows it passes over jump.
      float handoff=soloCarte>1.5?step(32.*woodScale,radial):soloCarte;
      keep=proxy?max(float(distant),handoff):1.-handoff;
    #else
      float phase=instanceMatrix[0].w;
      float dist=length(playerPos.xz-q.xz);
      if(passId>.5){
        // A tree already present in the world must not suddenly acquire
        // a different silhouette in a puddle, side glass or rear mirror.
        float handoff=smoothstep(12.*woodScale,19.*woodScale,dist+.229*phase);
        float extent=passId>1.5?126.:woodRange.w;
        float fade=1.-smoothstep(.793*extent,extent,dist);
        keep=proxy?-max(float(distant),handoff)*fade:1.-handoff;
        #ifdef CHIOMA
        // the far crowns carry the reflections alone (nature.js selectPass), but standing
        // water is a clean mirror: there the near trees have their own trunks and leaves
        if(passId<1.5&&mirrorWood>.5)keep=proxy?-max(float(distant),handoff)*(1.-smoothstep(105.,126.,dist)):1.-handoff;
        else if(proxy){float end=passId>1.2&&passId<1.5?340.:126.;keep=-(1.-smoothstep(.834*end,end,dist));} // (farther in the driver's mirrors: specchietto.js, DIETRO)
        #endif
      }else{
        float farMix=smoothstep(woodRange.y,woodRange.z,dist+phase);
        #ifdef CHIOMA
        // Real roads change by whole leaves, tufts and pieces of wood over a long way,
        // never by dots (fragment stage, fogliame.js pezzo). A share u of the next level
        // hangs there with a share 1-u of the last, so the crown keeps its mass and light.
        farMix=clamp((PRESTO(dist,proxy?m[2].z:length(m[1]))+phase-woodRange.y)/max(1.,woodRange.z-woodRange.y),0.,1.);
        #ifdef RICCO
        // (a shrub: phase and kind 0)
        if(!proxy&&instanceMatrix[0].w==0.&&instanceMatrix[1].w==0.&&(info.x>1.5?uv.y>.4:info.x<.25||info.x>.55))farMix=clamp((dist-${CESPI[0].toFixed(1)})*${(1/(CESPI[1]-CESPI[0])).toFixed(5)},0.,1.);
        #endif
        #endif
        #ifdef LEGGERO
        // (the light game: the next is whole before the last goes, leaves too. A share of each left holes: a standing car saw the sky through a birch)
        #define CAMBIO(u) clamp((u)*2.3-1.-cut,0.,1.)
        #define CRESCE 2.3
        if(proxy)farMix=min(1.,farMix*2.);
        #else
        #define CAMBIO(u) clamp((u)*1.3-cut,0.,1.)
        #define CRESCE 1.3
        #endif
        if(proxy){
          float skyFade=1.-smoothstep(.824*woodRange.w,woodRange.w,dist);
          keep=-max(float(distant),farMix)*skyFade;
        }else{
          float kind=instanceMatrix[1].w;
          // near-tree LOD0 to 38 m of the profile's 50 (GPU budget; the
          // middle LOD's closed crowns carry the band beyond; real roads: VICINO)
          // small trees hand over to the middle LOD sooner (young fir: ~12 m)
          float reachLod=clamp(length(m[1])*2.6,.32,1.);
          float closeMix=smoothstep(.52*woodRange.x*reachLod,.76*woodRange.x*reachLod,dist+.39*phase*reachLod);
          keep=kind>1.5?1.-closeMix:kind>.5&&closeMix<1.?-closeMix:1.-farMix;
          #ifdef CHIOMA
          #ifdef RICCO
          bool foglia=info.x>1.5?uv.y>.4:info.x<.25||info.x>.55; // (oak, maple, birch)
          if(!foglia)reachLod=1.;
          vec2 via=reachLod*(!foglia?((info.x>1.5?uv.y>.2:info.x<.35)?fronde.z:fronde.w)*vec2(${AGHI.map(v=>v.toFixed(1))}):info.x>1.5?folla.y*vec2(${FRONDA.map(v=>v.toFixed(1))}):folla.x*vec2(${LEGNA.map(v=>v.toFixed(1))}));
          float cu=clamp((dist+.39*phase*reachLod-via.x)/(via.y-via.x),0.,1.);
          #else
          float r=woodRange.x*reachLod,cu=clamp((dist+.39*phase*reachLod-${VICINO[0]}*r)/(${(VICINO[1]-VICINO[0]).toFixed(3)}*r),0.,1.);
          #endif
          bool closer=kind>1.5,middle=kind>.5&&cu<1.;
          if(info.x>1.5&&info.x<2.5){
            // (the branches of a crown go a little one after the other)
            float cut=.3*clamp((info.z-.9)*5.,0.,1.);
            #ifdef RICCO
            // (Leaf after leaf, more of them the farther away and the smaller they are. Half of the leaves of two crowns, thrown on each other, cover less than all of one:
            // so those of the next come a little before their turn and those of the last go after it.)
            float cede=foglia?cu*sqrt(cu):cu;cede+=(closer?-.33:.33)*cede*(1.-cede);
            keep=closer?1.-cede:middle?-cede:1.-CAMBIO(farMix);
            // (and twig after twig, each within a quarter of the way, in one order on every tree: what is gone is not sent, cambio.js resta)
            if(closer&&foglia){float K=keep<.1667?sqrt(.375*keep):keep<.8333?.75*keep+.125:1.-sqrt(.375*(1.-keep));keep=clamp((K-.75*fract(vento.w))*4.,0.,1.);}
            #else
            keep=closer?1.-CAMBIO(cu):middle?-clamp(cu*CRESCE-cut,0.,1.):1.-CAMBIO(farMix);
            #endif
          }else{
            // The wood of two levels stands in the same place: the next is whole before the last goes.
            keep=closer?1.-clamp(cu*2.-1.,0.,1.):middle?-clamp(cu*2.,0.,1.):1.-clamp(farMix*6.7-5.7,0.,1.);
            #ifdef RICCO
            // (first the trunk and the limbs, and twig after twig, before the leaves on them)
            if(foglia&&closer)keep=1.-clamp(vento.w>=1.?(cu-${FOGLIE[0]}-${(LEGNO[1]-FOGLIE[0]-FOGLIE[2]).toFixed(3)}*clamp((info.z-.9)*5.,0.,1.))*${(1/FOGLIE[2]).toFixed(3)}:(cu-${LEGNO[0]})*${(1/(LEGNO[1]-LEGNO[0])).toFixed(4)},0.,1.);
            else if(foglia&&middle)keep=-clamp(cu*${(1/LEGNO[0]).toFixed(4)},0.,1.);
            // (the side twigs of a needle tree, but for those of a dead bough below the crown, which stand there bare)
            else if(closer&&vento.w>=1.&&vento.w<64.){float t=${RAMETTI.toFixed(1)}*clamp(length(m[1])*1.667,.4,1.);keep=min(keep,1.-smoothstep(.76*t,t,dist));}
            // There is only one bole at a time. Length after length of the near one gone, with the middle one in it, the outline of a trunk ten metres away
            // stepped in and out by seven points of a 4K picture, and pale and dark bands lay across it. Now its corners move onto the flat sides of the middle
            // one, and where they have arrived the two change places.
            // (And before its card it goes in even dots over six metres, not in rings within two: stripes from the ground to the crown.)
            if(info.w<.0001){
              float fine=foglia?${LEGNO[1].toFixed(3)}:${TRONCO.toFixed(3)};bool primo=cu<fine;
              if(closer){keep=primo?1.:0.;p+=lato*smoothstep(.08,.94,cu/fine);}else if(middle)keep=primo?0.:-1.;else{keep=1.-clamp(farMix*2.2-1.2,0.,1.);cartaVia=farMix;}
            }
            #endif
          }
          #endif
        }
      }
      if(proxy){
        // A forest around a switchback can be much closer in a straight
        // line than its station suggests. Let its leading edge emerge
        // continuously, even when the next packet is already nearby.
        float delta=instanceMatrix[3].w-odometer;
        float edge=delta<0.?woodRear:woodRange.w;
        if(passId>1.5)edge=min(edge,126.);
        float fade=1.-smoothstep(.866*edge,edge,abs(delta));
        keep=max(keep,-fade);
      }
    #endif
    if(abs(keep)<.00001){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
  }else if(TIPO>3.5&&instanceMatrix[0].w>1.){
    float range=instanceMatrix[0].w;
    keep=1.-smoothstep(.72*range,range,length(playerPos.xz-q.xz));
    if(keep<.00001){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
  }
  if(proxy){
    float tile=instanceMatrix[1].w;
    vec2 grid=vec2(mod(tile,4.),4.-floor(tile*.25));
    float slotF=floor(tile*.25);
    // Measured living extents for all four directions of each species.
    // Clip transparent sky around the leaders before rasterisation.
    float broad=uv.y<.01?.268:uv.y<.17?.305:uv.y<.49?1.:uv.y<.78?.973:.741;
    float fir=uv.y<.01?.344:uv.y<.17?1.:uv.y<.49?.953:uv.y<.78?.771:.335;
    float column=uv.y<.01?.315:uv.y<.17?.724:uv.y<.49?.667:uv.y<.78?.591:.452;
    // Impostors baked from the near meshes (tools/impostors.mjs) fill the
    // tile; the balsam fir scan is twice the old column's width.
    float breadth=impostors>.5?1.:tile>=16.?column:tile>=12.?fir:broad;
    // At very small scales the mip hierarchy retains a wider fringe.
    breadth=mix(breadth,1.,smoothstep(185.,517.,length(cameraPosition.xz-q.xz)));
    #ifdef CHIOMA
    // Measured extents of the four card bands (tools/chiome.mjs tiles): clear
    // sky round a crown is most of what a forest of cards costs.
    float pickF=sorteggio(q.xz);
    // the hemlock row holds two sides of hemlock, then two of white pine
#ifdef RAMI2
    float pineF=slotF>2.5&&slotF<3.5?isPine(pickF,m[2].z):0.;
#else
    float pineF=slotF>2.5&&slotF<3.5?isPine(pickF,1.):0.;
#endif
    vec4 ext=slotF<.5?vec4(.16,.95,.94,.82):slotF<1.5?vec4(.14,.58,.8,.66):slotF<2.5?vec4(.16,.53,.61,.39):slotF<3.5?(pineF>.5?vec4(.21,.78,.96,.72):vec4(.97,.9,.63,.38)):vec4(.67,.66,.41,.19);
#ifdef RAMI2
    // (printed by tools/chiome.mjs)
    if(slotF>2.5)ext=slotF<3.5?pineF>.5?vec4(.1,.7,.95,.86):vec4(1.,.96,.73,.31):vec4(.85,.69,.51,.19);
#endif
    breadth=uv.y<.01?ext.x:uv.y<.17?max(ext.x,ext.y):uv.y<.49?max(ext.y,ext.z):uv.y<.78?max(ext.z,ext.w):ext.w;
#ifdef LEGGERO
    // (a far card of two triangles, filare.js: one outline from foot to top)
    if(position.z>.5)breadth=slotF<.5?.97:slotF<1.5?.82:slotF<2.5?.63:slotF<3.5?1.:mix(.96,.38,uv.y);
#endif
    #endif
    p.x*=breadth;
    #if defined(DEPTH)&&defined(CHIOMA)
    float alto=taglio;
    if(taglio<1e3){float su=dot(suolo,vec3(q.xz,1.))-q.y;if(su<m[1].y+4.)alto=max(alto,su);}
    #endif
    #if defined(DEPTH)&&defined(LIEVE)
    // (the feet alone: of a grown hardwood that is the trunk, and the wide empty card round it cost ten times as much)
    if(alto<7.&&slotF<2.5&&m[1].y>19.)p.x=clamp(p.x,-1.4/max(1.,m[0].x),1.4/max(1.,m[0].x));
    #endif
    vec2 sampleUV=vec2(.5+p.x,uv.y);
    coord=(grid+sampleUV*.987+.0065)*vec2(.25,.2);
    #ifdef CHIOMA
    // rows 5-7 of the far atlas are the bare hardwoods
    coord.y=(7.-slotF-(leafless(slotF,fallCode,pickF)?5.:0.)+sampleUV.y*.987+.0065)*.125;
#ifdef RAMI2
    if(slotF>2.5){
      float lat=fract(pickF*31.9)<.5?-1.:1.;
      coord.x=(float(varieta(slotF,pickF,m[2].z)-(slotF<3.5?0:8))+(.5+p.x*lat)*.987+.0065)*.125;
      vGiro=lat;
    }
#else
    if(slotF>2.5&&slotF<3.5)coord.x+=(mod(tile,2.)+2.*pineF-mod(tile,4.))*.25;
#endif
    if(fallCode*17.7778>7.984){gl_Position=vec4(3.,3.,3.,1.);return;} // a broken trunk has no crown
    // the fir row holds its four habits, not four sides of one tree
#ifndef RAMI2
    if(slotF>3.5)coord.x+=(floor(pickF*3.999)-mod(tile,4.))*.25;
#endif
    #endif
    vec2 toward=normalize(VERSO.xz);
    vec2 right=vec2(toward.y,-toward.x);
#ifdef RAMI2
    // a tree that broke off ends there; white pines stand a fifth taller (aghi.js)
    float alta=1.;
    if(slotF>2.5){
      float ht=slotF<3.5?22.224:16.827,cut=(rotto(slotF,pickF)+1.)/ht;
      if(uv.y>cut){coord.y+=(cut-uv.y)*.987*.125;p.y=cut;}
      alta=1.+${PINO.toFixed(3)}*pineF;
    }
#ifdef DEPTH
    {float cut=(alto/alta+.84*m[2].z)/max(.01,m[1].y);if(p.y>cut){coord.y+=(cut-p.y)*.987*.125;p.y=cut;}}
#endif
    vec2 delta=right*(p.x*m[0].x*alta);
    local=vec3(delta.x,(p.y*m[1].y-.84*m[2].z)*alta,delta.y);
#else
    vec2 delta=right*(p.x*m[0].x);
    local=vec3(delta.x,p.y*m[1].y-.84*m[2].z,delta.y);
#endif
#ifdef RAMI2
    // the card of a young tree has the form of its crown near by: low, slim, a leader
    if(slotF<2.5){
      float sy=max(.02,m[2].z),young=1.-smoothstep(.34,.66,sy),yt=local.y/sy;
      vec2 uovo=crescita(yt,young,false);local.xz*=uovo.x;local.y=uovo.y*sy;
      float lt=mod(tile,4.)*1.5708;local.xz+=right*(young*sy*dot(storto(local.y/sy,pickF),vec2(cos(lt),-sin(lt))));
    }
#endif
    // krummholz (stunted conifer, as in the near shader): crown to the ground
#ifdef RAMI2
    if(tile>=12.&&fallCode>-.0002)local.y-=.6*m[2].z*(1.-smoothstep(.12,.3,m[2].z));
#else
    if(tile>=12.&&fallCode>-.0002)local.y-=2.6*m[2].z*(1.-smoothstep(.12,.3,m[2].z));
#endif
    // Leaning roadside trees: the card shears like its 3D crown.
#ifdef RAMI2
    {float yL=max(.01,p.y*(slotF<.5?18.5:slotF<1.5?18.3:slotF<2.5?21.7:slotF<3.5?21.4:16.));local.xz+=vec2(m[1].x,m[1].z)*(p.y*(1.-.8*raddrizza(yL)/yL));}
#else
    local.xz+=vec2(m[1].x,m[1].z)*p.y;
#endif
    N=vec3(toward.x,.1,toward.y);
    vMode.y=sampleUV.y;vMode.z=sampleUV.x;vMode.w=tile;
    #ifdef CHIOMA
    {
      float altF=slotF<.5?step(pickF,${(mix?.beech??.4).toFixed(2)}):slotF<1.5?step(.66,fract(max(0.,fallCode)*17.7778)):slotF<2.5?step(pickF,${(mix?.aspen??.35).toFixed(2)}):0.;
      float sc=max(.02,m[2].z),top=slotF<2.5?.24:.02;
      vFusto.yz=vec2(p.x*m[0].x,p.y*m[1].y)/sc-vec2(0.,.84);
#ifdef RAMI2
      vFusto.yz*=alta;
#endif
      vTree=vec4(slotF<2.5?slotF*2.+altF:slotF+3.+2.*pineF,
#ifdef RAMI2
        slotF>2.5?uscita(local,sun,m[0].x/(slotF<3.5?11.125:8.6),sc,slotF<3.5?slotF+.4*pineF:slotF):
#endif
        sunEntry(local/sc,sun,slotF>2.5&&slotF<3.5?slotF+.4*pineF:slotF)*sc,sat01((uv.y-top)/(1.-top)),pickF);
      vMode.z=1.;
#ifdef RAMI2
      if(slotF>2.5){vMode.z=vGiro;vGiro=1.;} // the mirrored ones
#endif
#ifdef RAMI2
      // the card leans and swings with the number of the tree it stands for (vento.js)
      float HF=slotF<.5?17.:slotF<1.5?17.4:slotF<2.5?20.3:slotF<3.5?20.5+4.*pineF:14.9,bareF=leafless(slotF,fallCode,pickF)?1.:0.;
#ifdef DEPTH
      // (the wind of the tree's own place, not as the camera estimates it from where it is: a tile of the sun's map that is drawn later has to show the same tree)
      vec4 airF=ventoLand(q.xz);vec3 landF=vec3(airF.x,airF.zw);
#else
      vec4 airF;vec3 landF=ventoThere(q.xz);
#endif
      local.xz+=ventoStem(q.xz,HF*sc,vTree.x,pickF,bareF,landF,airF)*ventoBow(vFusto.z/HF).x;${lite?`
#ifdef MOTO
      if(ventoB.w>0.&&dot(q-cameraPosition,q-cameraPosition)<12100.){passo.xz=-ventoCima;vec4 a_;ventoDt=ventoB.w;passo.xz+=ventoStem(q.xz,HF*sc,vTree.x,pickF,bareF,landF,a_);ventoDt=0.;passo.xz*=ventoBow(vFusto.z/HF).x;}
#endif`:''}
      vAria=vec2(ventoPale(airF,landF,bareF),0.);
#endif
    }
    #endif
  }else{
   if(info.x<2.5){
    // Near trees (arbor.js). The second species of a slot (beech, red
    // maple, aspen) swaps its spray cell and bark per tree.
    float pick=sorteggio(q.xz);
    bool card=info.x>1.5;
    #ifdef CHIOMA
    float slot=card?4.-floor(uv.y*5.):info.x>.5?2.:floor(info.x*10.+.01);
    #else
    float slot=card?3.-floor(uv.y*4.):info.x>.5?2.:floor(info.x*10.+.01);
    #endif
    float alt=slot<.5?step(pick,${(mix?.beech??.4).toFixed(2)}):slot<1.5?step(.66,fract(max(0.,fallCode)*17.7778)):slot<2.5?step(pick,${(mix?.aspen??.35).toFixed(2)}):0.;
    #ifdef CHIOMA
    vec3 hub=p-lato; // the socket of a spray
#ifdef RAMI2
    // hemlock, pine, fir and spruce: aghi.js has their form, their turn to the eye
    if(slot>2.5){
      alt=slot<3.5?isPine(pick,length(m[1])):0.;
      if(!ago(p,hub,nrm,slot,pick,card,VERSO*m/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])),length(m[1]))){gl_Position=vec4(3.,3.,3.,1.);return;}
    }
    if(false){}
#else
    if(slot>2.5&&slot<3.5){alt=isPine(pick,1.);if(alt>.5&&(card||info.w>.0001)){p=pineForm(p);hub=pineForm(hub);}}
    else if(slot>3.5){
      float habit=floor(pick*3.999);p=firForm(p,habit);hub=firForm(hub,habit);
      // a wide spruce has longer limbs, not bigger sprays: stretched with the
      // crown, their needles smear to brush strokes beside the road
      if(card&&uv.x<.125){float c=min(1.12,1.1*length(m[1])/length(m[0]));p=hub+lato*vec3(c,1.,c);}
    }
#endif
    bool bareTree=leafless(slot,fallCode,pick);
#ifdef RAMI2
    vec3 blade=vec3(0.); // from the socket of a spray to this corner
#endif
    if(fallCode*17.7778>7.984){
      // a trunk broken off at 3 to 9 m (scatter.js stub): what was above
      // closes it with a ring of splinters, limbs and leaves are gone
      float y0=3.2+6.*fract(pick*71.3),an=atan(p.z,p.x);
      if(card||info.w>.0001){p=hub=vec3(0.,min(p.y,y0*.7),0.);vGiro=0.;}
      else if(p.y>y0)p.y=y0+min(p.y-y0,.3+.35*sin(an*3.+pick*40.)+.25*sin(an*8.+pick*90.));
    }
#ifdef RAMI2
    if(card&&slot<2.5){
#else
    if(card){
#endif
      vec3 z2=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])),eye=normalize(VERSO*m/z2-hub);
      // near the eye they keep still: nothing may turn as you pass by
      float still=smoothstep(9.,24.,length(VERSO));
#if defined(RICCO)&&!defined(DEPTH)
      // (farther off a spray is sent without the fold along its middle, chioma-base.js snella: on the way there it opens)
      if(info.x>1.9)p-=asse*(dot(p-hub,asse)*smoothstep(${PIEGA[0].toFixed(1)},${PIEGA[1].toFixed(1)},length(playerPos.xz-q.xz)));
#endif
      p=hub+(slot>2.5&&abs(asse.y)>.5?dipped(p-hub,asse,eye,still):turned(p-hub,asse,eye,still,vGiro));
    }
    if(card&&slot<2.5){
      // A sapling is no shrunken tree: its leaves are full size, so it has
      // fewer sprays, and light falls through.
      float young=1.-smoothstep(.34,.66,length(m[1])),one=fract((info.z-.9)*36.7+pick*3.7);
      if(young>0.){
        // (loosely placed as well: shrunk, the leaf masses of a grown crown
        // stand on each other like the lumps of a totem pole)
        vec3 stray=(fract(one*vec3(17.3,29.1,41.7))-.5)*vec3(3.8,3.8,3.8)*young;
        // (a card of the middle mesh is a whole bough of two metres: more of them
        // stay and none grows, or three or four lumps hang on a bare stem)
#ifdef RAMI2
        // (every twig stays on its branch: moved apart, clumps of leaves hung in the
        // air. Fewer and larger ones, so that a leaf keeps its size and the crown its air.)
        // (The boughs of the middle mesh half as much: with the leaves of a doll's tree beside
        // full ones the change of the two was plain to see on every young tree.)
        float grown=max(1.,.75/max(.15,length(m[1])));if(info.x<1.9)grown=min(1.45,.45+.55*grown);
        float gone=1.-1.15/(grown*grown);
        one=info.x<1.9?fract(floor(vento.w)*.61803+pick*3.7):fract(fract(vento.w)*7.3+pick*3.7); // (a bough has the number of its arm only)
        p=one<gone?hub:hub+(p-hub)*grown;
#else
        float gone=(info.x<1.9?.42:.86)*young,big=info.x<1.9?-.12:1.;
        p=one<gone?hub:hub+stray+(p-hub)*(1.+big*young);
#endif
#ifdef RAMI2
        if(one<gone)vGiro=0.;
#else
        if(one<gone)vGiro=0.;else vGiro=min(vGiro,1.-.45*young); // thin foliage, light falls through
#endif
      }
    }
#ifdef RAMI2
    // (a whole bough of the middle needle trees swings and bends as its limb does)
    if(card&&(slot<2.5||info.x>2.))blade=p-hub;
#endif
    if(slot<2.5){
      // and its crown starts low, slim and a little one-sided, on a thin stem
      float young=1.-smoothstep(.34,.66,length(m[1]));
#ifdef RAMI2
      // No two trees are alike: each has lost other branches, a young one whole limbs
      // (numbers of vento, the same for its twigs, its wood and its middle crown).
      if(vento.w>=1.&&fract(floor(vento.w)*.56984+pick*9.1)<.08+.1*young||vento.z>=1.&&fract(floor(vento.z)*.75488+pick*5.7)<.16*young){gl_Position=vec4(3.,3.,3.,1.);return;}
      // and its limbs are longer and shorter than those of its neighbour
      if(vento.z>=1.){p-=blade;p.xz*=1.+(fract(floor(vento.z)*.61803+pick*3.1)-.5)*(.24+.3*young);p+=blade;}
#endif
      if(young>0.){
#ifdef RAMI2
        // (the form of the crown moves the socket of a twig; the twig with its leaves
        // keeps its own: stretched with the crown they hung there like a carpet)
        p-=blade;
#endif
        float side=dot(p.xz,vec2(cos(pick*61.),sin(pick*61.)));
#ifdef RAMI2
        vec2 uovo=crescita(p.y,young,!card&&vento.z<1.);
        p.xz*=uovo.x+.035*young*side;p.y=uovo.y;
#else
        p.xz*=1.-.3*young+.035*young*side;
        p.y=mix(p.y,(p.y-3.5)*1.24,young);
#endif
#ifdef RAMI2
        p.xz+=young*storto(p.y,pick);
        p+=blade;
#endif
      }
    }
    if(card){
      // bare twigs of the same branch, or the second species of the row
#ifdef RAMI2
      if(bareTree||info.x>2.1&&slot<2.5){
        // single bare twigs (cell 4 of the last row) or whole bare boughs (6, 7)
        float cu=floor(uv.x*8.);coord=vec2(fract(uv.x*8.)*.125+(cu<1.5?.5:cu*.125+.5),fract(uv.y*5.)*.2);vMode.x=2.2;
      }else if(false){
#else
      if(bareTree){
        coord=vec2(uv.x+.5,fract(uv.y*5.)*.2);vMode.x=2.2;
#endif
        // Without leaves the sky shows through: a third of the sprays is
        // enough, all of them together would close to a grey cloud.
        if(fract((info.z-.9)*36.7+pick*3.7)>mix(.3,.45,snowCover)){p=hub;vGiro=0.;}
        // (The limbs of a middle crown are finer than a pixel: its fans hung in
        // the sky. Dry, it goes without them, thin but whole; in snow they are
        // white and full, there nothing hangs.)
        else if(info.x<1.9&&snowCover<.3){p=hub;vGiro=0.;}
        else p=hub+(p-hub)*1.12;
      }
#ifdef RAMI2
      else if(slot<2.5)coord.x+=.5*alt;
#else
      else if(slot<3.5)coord.x+=.5*alt;
      else if(uv.x>.5)vMode.x=2.2;
#endif
    }
    #else
    if(card)coord.x+=.25*alt;
    #endif
    if(!card)vMode.x+=.05*alt;
    // Per-tree form. Girth: mostly 15-40 cm poles, a few veterans; the bole
    // is thinned about its axis and everything outside it moves in with the
    // surface, so limbs stay seated. Plus a gentle sweep and one kink.
    float g1=fract(pick*91.7),g2=fract(pick*57.3+.21),g3=fract(pick*23.1+.63);
    #ifdef CHIOMA
    float girth=fustoGirth(slot,pick);
    #else
    float girth=.42+.8*pow(g1,2.2);
    #endif
    float r0=slot<.5?.36:slot<1.5?.3:slot<2.5?.17:.3,top=slot<.5?12.6:slot<1.5?13.8:slot<2.5?19.4:20.5;
#ifdef RICCO
    // (planted .47 m deep, scatter.js; the ground as it is drawn may lie a metre lower)
    bool palo=!card&&info.w<.0001;if(palo&&p.y<-.5)p.y=min(p.y,-1.3/length(m[1]));
#endif
    float yy=max(p.y,0.),rad=length(p.xz);
#ifdef RAMI2
    float rt=r0*(1.-.85*min(1.,yy/top));
#else
    float rt=r0*(1.-.85*min(1.,yy/top))*(1.+.5*exp(-yy/.2));
#endif
#ifdef RAMI2
    // bark in metres of the world (corteccia.js): the bole with whole turns of .8 m at
    // breast height and its height above the foot, a limb as it was laid
    if(!card){
      float sx=length(m[0]),sy=length(m[1]);
      coord=info.w<.0001?vec2(uv.x*.8*max(1.,floor(7.854*fustoR(slot,1.3/sy,0.,pick)*sx+.5)),p.y*sy):uv*.8;
      vFusto=vec3(9.,rad*sx,p.y*sy);
    }
#endif
    vec2 out2=p.xz/max(rad,1e-4);
    float sb=!card&&info.w<.0001?smoothstep(.1,.6,p.y):1.;
    p.xz=mix(p.xz*girth,p.xz-out2*(1.-girth)*min(rad,rt),sb);
#ifdef RAMI2
    // A dead needle tree: winters have taken half of its boughs and broken the others at all lengths, and what is left hangs. (All of them, one like the other, were the skeleton of a
    // fish.) fallCode takes the length that is left along to the program that cuts, a tenth a metre, .5 where the wood ends.
    if(slot>2.5&&fallCode*17.7778>=7.&&fallCode*17.7778<7.984){
      float resta=.95;
      if(card||info.w>.0001){
        float chi=floor(vento.z),h9=fract(chi*.61803+pick*7.13),h8=fract(chi*.75488+pick*3.71);
        if(h9<.5||card&&fract(uv.x*2.)<.5){gl_Position=vec4(3.,3.,3.,1.);return;} // (and its single shoots are gone: without needles they were crumbs in the air)
        p.y-=(.02+.06*h8)*vento.x*vento.x;resta=clamp(.5+.1*(.35+3.4*h8*h8-vento.x),.02,.95);
      }
      fallCode=(7.+resta)/17.7778;
    }
    // A thin stem bears thin limbs: all of them had those of a veteran, pipes as thick as the pole they left. (The finest keep their size.)
    if(!card&&info.w>=.0001&&slot<2.5){esile=1.-(1.-clamp(.3+.82*girth,.6,1.))*smoothstep(.008,.035,asse.x);p-=nrm*asse.x*(1.-esile);}
#endif
#ifdef RICCO
    // The nearest trees have a foot of their own (radici.js). Where that goes back into the stem the stem itself widens toward the ground, with two or three
    // buttresses, another way on every tree: beyond, each trunk in the wood ended like a sawn post.
    if(palo){
      float largo=smoothstep(14.,25.,length(cameraPosition.xz-q.xz))*(1.-smoothstep(.2,.9,cartaVia))*exp(-2.7*max(0.,p.y*length(m[1])-.47)),giro=6.2832*uv.x;
      p.xz*=1.+largo*(.62+.3*sin(giro*3.+pick*50.)+.2*sin(giro*2.+pick*83.));nrm=normalize(nrm+vec3(0.,.55*largo,0.));
    }
#endif
#ifdef RAMI2
    if(!card)vFusto.y=(info.w<.0001?length(p.xz):asse.x*esile)*length(m[0]); // (the radius of this piece of wood)
#endif
    #ifdef CHIOMA
    // where a leaf stands against its own stem, seen from the eye: metres in
    // front of it, then beside it and up in the crown's own measure (fogliame.js)
    if(card&&slot<2.5){
      vec2 ev=normalize(((cameraPosition-q)*m/vec3(dot(m[0],m[0]),1.,dot(m[2],m[2]))).xz);
      vFusto=vec3((dot(p.xz,ev)-rt*girth)*length(m[0]),dot(p.xz,vec2(ev.y,-ev.x)),p.y);
    }
    // the needle mass inside a conifer: which side of its card
#ifndef RAMI2
    else if(card&&uv.x>.25&&uv.x<.375)vFusto.y=sign(dot(lato,vec3(asse.z,0.,-asse.x)));
#endif
    #endif
#ifdef RAMI2
    p.xz+=fustoAsse(slot,yy,pick);
    {
      // A tree that leans grows back toward the light: over some six metres its stem
      // rights itself (nothing at the foot, radici.js; the far card does the same).
      vec2 giu=-m[1].xz*(.8*raddrizza(yy));
      p.xz+=vec2(dot(m[0].xz,giu)/dot(m[0],m[0]),dot(m[2].xz,giu)/dot(m[2],m[2]));
    }
#else
    vec2 sw=normalize(vec2(g2-.5,g3-.5)+.001);
    float kink=2.5+6.*g3;
    p.xz+=sw*(.6*(g2-.25)*yy*yy/(top*top))+vec2(-sw.y,sw.x)*(.06*(g1-.5)*max(0.,yy-kink));
#endif
    // Krummholz (scatter.js: stunted fir toward the treeline): ice-blasted
    // windward boughs die back, the crown streams to the lee as a flag above
    // a dense skirt that winter snow protects.
    // (young fir, fallCode -.0003, is a small tree, not a mat)
    float flag=slot>2.5&&fallCode>-.0002?1.-smoothstep(.12,.3,length(m[1])):0.;
    if(flag>0.){
#ifdef RAMI2
      p-=blade; // the mat is bent by the wind, its needles are not
#endif
      // no clear bole: the skirt sits on the ground, the mat spreads wide
#ifdef RAMI2
      p.y=mix(p.y,max(0.,p.y-.6)*1.2,flag);
#else
      p.y=mix(p.y,max(0.,p.y-2.6)*1.2,flag);
#endif
      yy=max(p.y,0.);
      p.xz*=1.+.45*flag*(1.-smoothstep(2.,10.,yy));
      vec2 wl=normalize((vec3(-.83,0.,.36)*m).xz);
      float along=dot(p.xz,wl),hy=smoothstep(.12,.45,yy/15.);
      p.xz-=wl*max(0.,along)*.85*flag*hy;
      p.xz+=wl*(-.25*flag*hy*hy*length(p.xz));
      p.y*=1.-.12*flag*hy;
#ifdef RAMI2
      p+=blade;
#endif
    }
    // Hierarchical sway: the whole stem bends with height, limbs swing with
    // their reach from the trunk, leaf sprays flutter about their twig.
    float ph=instanceMatrix[0].w,h=max(0.,p.y),arm=length(p.xz);
    #ifdef CHIOMA
    {
      float sc=length(m[1]);
      mat3 rm=mat3(normalize(m[0]),m[1]/sc,normalize(m[2]));
      float H=slot<.5?17.:slot<1.5?17.4:slot<2.5?20.3:slot<3.5?
#ifdef RAMI2
        20.5+4.*alt
#else
        20.5
#endif
        :14.9,low=slot<2.5?.24:.02;
      vTree=vec4(slot<2.5?slot*2.+alt:slot+3.+2.*alt,
#ifdef RAMI2
        slot>2.5?uscita(p,(sun*m)/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])),slot<3.5?slot+.4*alt:slot):
#endif
        sunEntry(p,sun*rm,slot>2.5&&slot<3.5?slot+.4*alt:slot)*sc,sat01((p.y/H-low)/(1.-low)),pick);${lite?`
      // (The light game's wood wants to know how many metres of its own leaves the sun has to come through: of the bare trunk below the crown's foot few or none.)
      if(info.x<1.5){
        vec3 fc=vec3(0.,slot<.5?10.5:slot<1.5?10.8:slot<2.5?12.2:slot>3.5?4.5:alt>.5?14.:7.,0.),fr=slot<.5?vec3(8.4,7.3,8.4):slot<1.5?vec3(7.8,7.4,7.8):slot<2.5?vec3(4.6,8.4,4.6):slot>3.5?vec3(3.6,11.2,3.6):alt>.5?vec3(7.,12.5,7.):vec3(5.7,14.5,5.7);
        vec3 fo=(p-fc)/fr,fd=(sun*m)/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))/fr;float fa=dot(fd,fd),fb=dot(fo,fd),fq=fb*fb-fa*(dot(fo,fo)-1.);
        vTree.y=fq<0.?0.:(max(0.,(-fb+sqrt(fq))/fa)-max(0.,(-fb-sqrt(fq))/fa))*smoothstep(1.6,5.,p.y); // (nothing at the foot: radici.js knows no crown)
      }
#ifdef RICCO
      // (A shrub of the wood's edge, cespo.js, is made of the boughs of a crown, but is a small round body of its own: phase and kind 0 tell it.
      // How far the sun has to come through that, as a number below nothing: by the sign fronda-ricca.js knows a shrub.)
      else if(slot<2.5&&instanceMatrix[0].w==0.&&instanceMatrix[1].w==0.){
        // (oak row: a young tree, cards of kind 1.7: a low mound)
        bool alto=slot<.5,piatto=info.x<1.75;vec3 r=alto?vec3(1.25,1.6,1.25):piatto?vec3(1.,.5,1.):vec3(1.45,1.4,1.45),fo=(p-vec3(0.,alto?1.7:piatto?.28:1.15,0.))/r,fd=(sun*m)/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))/r;float fa=dot(fd,fd),fb=dot(fo,fd),fq=fb*fb-fa*(dot(fo,fo)-1.);
        vTree.y=-.001-(fq<0.?0.:max(0.,(-fb+sqrt(fq))/fa));
      }
#endif`:''}
#ifdef RAMI2
      // (the wind works on the form the tree has got by now)
      float mite=1.-smoothstep(.45,.95,PRESTO(length(cameraPosition-q),sc)/max(1.,woodRange.z));
      if(slot<2.5)p+=storta(vento,pick,slot);
      #ifdef MOTO
      vec3 fermo=p;
      #endif
      p=treeWind(p,p-blade,q,rm,sc,vento,info,slot>2.5?faccia:asse,H,vTree.x,pick,bareTree?1.:0.,mite,vAria);
      #ifdef MOTO
      // the same leaf one picture ago (vento.js leafTag); past 110 m it goes less than half a pixel
      if(ventoB.w>0.&&dot(q-cameraPosition,q-cameraPosition)<12100.){${lite?'vec2 da=-ventoCima,arco=ventoBow(fermo.y/H);vec4 a_;ventoDt=ventoB.w;da+=ventoStem(q.xz,H*sc,vTree.x,pick,bareTree?1.:0.,ventoHere(q.xz),a_);passo=vec3(da.x*arco.x,-arco.y/H*dot(da,(rm*fermo).xz),da.y*arco.x);':'vec2 a_;ventoDt=ventoB.w;era=treeWind(fermo,fermo-blade,q,rm,sc,vento,info,slot>2.5?faccia:asse,H,vTree.x,pick,bareTree?1.:0.,mite,a_)-p;'}ventoDt=0.;}
      #endif
#else
      p=treeSway(p,q,rm,normal,card?info.w:0.,ph,card,slot>1.5&&slot<2.5&&alt>.5?1.:0.);
#endif
    }
    #else
    vec2 gust=vec2(.8,.6)*(.65+.35*sin(clock*.31+ph+q.x*.013));
    float bend=(.6*sin(clock*.83+ph)+.4*sin(clock*1.31+1.7*ph))*.00028*h*h;
    float limb=sin(clock*1.83+ph+dot(p,vec3(.23,.11,.19)))*.0105*arm*smoothstep(1.5,7.,h);
    p.xz+=gust*(bend+.45*limb);
    p.y+=.6*limb;
    if(card){
      float aspen=slot>1.5&&slot<2.5&&alt>.5?3.2:1.;
      float flutter=sin(clock*(6.3+1.7*aspen)+dot(p,vec3(3.1,2.3,2.7))+ph);
      p+=normal*(flutter*.022*aspen*min(1.,info.w*1.4));
    }
    #endif
   }else if(info.w>0.&&abs(info.x-3.)>.21){
      float a=sin(dot(q.xz,vec2(.651,.159))+clock*1.35)+.5*sin(q.z*.13-clock*2.83);
      float b=sin(dot(position,vec3(.385,1.28,.627))+clock*1.31);
      p.x+=(a*.021+b*.011)*info.w;
      p.z+=(a*.011-b*.008)*info.w;
    }
  #endif
    local=m*p;
    vec3 scale=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    N=normalize(m*(nrm/scale));
    #if defined(FILI)&&!defined(DEPTH)
    // Wood finer than a pixel: the raster caught it here and missed it there, so every twig was
    // a row of dashes that crept along as the car went by. It is drawn a whole pixel wide and
    // says how much of that it really is: the resolve (reconstruct.js thin) mixes so much of
    // its colour with what stands behind it.
    if(!proxy&&info.x<1.5&&asse.x>0.&&vGiro>.5&&passId<.5){
      float r=asse.x*esile*length(m[0]),want=min(12.*r,1.33*length(q-cameraPosition+local)/(projectionMatrix[1][1]*righe));
      if(want>r){local+=N*(want-r);vGiro=r/want;}
    }
    #endif
  #ifndef ROCK
  }
  #endif
  P=q+local;
  #ifdef ROCK
    // Keep host surfaces and their pinned ivy on the same transform.
    gl_Position=projectionMatrix*(viewMatrix*vec4(P,1.));
  #else
    // Preserve the smaller branch motion even 24 km from the origin.
    vec3 eyeRelative=mat3(viewMatrix)*((q-cameraPosition)+local);
    gl_Position=projectionMatrix*vec4(eyeRelative,1.);
    #ifdef FONDO
    // Last of all, and with nothing that went into the position: where a product is asked for twice, Microsoft's compiler rounds it in another way than in the
    // colour program, and then the two do not meet (toppa.js). A twig seen from the side has lost all its leaves: its points say so before they look at the picture.
    // (Not folded away here: each corner would decide for itself, and where they do not agree by a hair the card is drawn out to a needle across the picture.)
    // (Wood asks nothing of it, and three in four corners of a tree are wood.)
    if(vMode.x<1.5)vTaglio=vec4(0.,0.,0.,1.);else
    vTaglio=taglia(vTree.x,vTree.w,vTree.z,vGiro,vMode.x>4.5,vMode.x>1.5&&vMode.x<1.95,length(playerPos.xz-instanceMatrix[3].xz));
    #endif
    #ifdef MOTO
    if(gl_Position.w>.2){
      vec4 o=gl_Position+projectionMatrix*vec4(mat3(viewMatrix)*${lite?'passo':'(m*era)'},0.);
      vMoto=(o.xy/max(o.w,.1)-gl_Position.xy/gl_Position.w)*.5*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
    }
    #endif
  #endif
}`
const varying=/*glsl*/`
varying vec3 P,N,Vcolor;
varying vec2 coord;
varying vec4 vMode;
varying float keep;
uniform sampler2D botany,treeline,impostorN;
#ifndef CHIOMA
uniform sampler2D foliage,foliageN;
#define NEVE(r,g,b) vec3(r,g,b)
#else
// the snow of road, bank and meadow (neve.js): the film shows it white in the
// sun and blue in the shade, a grey white came out beige beside it
#define NEVE(r,g,b) vec3(.755,.857,1.)
#endif
uniform float impostors;
uniform highp sampler2DArray barkC,barkN;
`
// Peak autumn. A per-tree code (scatter.js fallCode) selects a point on a
// senescence ramp: chlorophyll, yellow-green, gold, orange, scarlet and
// crimson, with a separate russet/bronze (oak) fraction. Zero = evergreen.
// The texel keeps its value pattern, so leaflet shading and gaps survive.
export const autumnGLSL=fallHueGLSL+/*glsl*/`
vec3 autumnLeaf(vec3 tex,float code,float jitter,float norm,float leafy,out float turned){
  turned=0.;
  if(code<.0004)return tex;
  float q=code*17.7778;
  float brown=floor(q)/7.;
  float h=clamp(fract(q)*1.0204+jitter,0.,1.);
  float L=dot(tex,vec3(.3,.59,.11));
  vec3 c=autumnHue(h);
  vec3 rust=mix(vec3(.52,.3,.11),vec3(.43,.19,.08),h);
  c=mix(c,rust,brown*(.65+.35*clamp(1.-abs(jitter)*4.,0.,1.)));
  // Real crowns mix sunlit and senescing-brown leaves: hold back the
  // chroma a little so the palette never reads as paint.
  c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.08,.97,.82),.13);
  c*=L*norm;
  turned=smoothstep(.015,.2,h)*leafy;
  return mix(tex,c,turned);
}
float leafMask(vec3 tex){
  return smoothstep(.03,.09,tex.g-tex.b)*(1.-smoothstep(.035,.1,tex.r-tex.g));
}
// Roadside ground cover: straw grass, seed heads, bronze bracken and
// red-leaved shrubs (blueberry, sumac). s is a stable per-plant seed.
// October verge brush: mostly tan, straw and cinnamon brown, some ochre,
// a little dull green and only occasional scarlet (sumac, blueberry,
// Virginia creeper). k picks the class, v varies within it.
vec3 vergeLeaf(float k,float v){
  if(k<.65)return mix(mix(vec3(.56,.42,.24),vec3(.74,.6,.36),v),vec3(.5,.3,.16),step(.7,fract(v*5.3)));
  if(k<.8)return mix(vec3(.74,.54,.16),vec3(.82,.66,.24),v);
  if(k<.9)return mix(vec3(.38,.42,.2),vec3(.5,.5,.24),v);
  return mix(vec3(.66,.1,.05),vec3(.74,.24,.07),v);
}
vec3 autumnGround(vec3 tex,float cell,float s){
  float L=dot(tex,vec3(.3,.59,.11));
  if(cell>10.5)return tex;
  if(cell<6.5){
    vec3 bronze=mix(vec3(.6,.33,.12),vec3(.74,.56,.22),fract(s*7.31));
    return mix(tex,bronze*L*2.15,s<.12?.55:1.);
  }
  vec3 straw=mix(vec3(.6,.5,.31),vec3(.7,.62,.44),fract(s*5.17))*L*1.95;
  if(cell<8.5){
    float petal=smoothstep(-.04,.1,tex.b-tex.g);
    vec3 dry=mix(straw,tex*vec3(.95,1.,.75),.18*step(s,.3));
    return mix(dry,vec3(.78,.74,.67)*L*1.7,petal);
  }
  if(cell<9.5)return vergeLeaf(fract(s*11.3),fract(s*29.3))*L*2.5;
  return mix(straw,autumnHue(.3)*L*2.3,.45);
}
`
const natureFrag=soilGLSL+autumnGLSL+/*glsl*/`
#ifdef CHIOMA
uniform float damp;
${crownGLSL}
#endif
varying float fallCode;
// Winter woods. Broadleaf crowns drop all but a few marcescent leaves
// (oak and beech keep more); conifers carry fresh snow on their boughs.
float leafHash(vec2 c){return fract(sin(dot(floor(c),vec2(12.9898,78.233)))*43758.5453);}
bool winterDrop(vec2 c,float code,float tissue){
  if(snowCover<.01||code<=0.)return false;
  float brown=floor(code*17.7778)/7.;
  float keepLeaf=mix(1.,.08*smoothstep(.55,.8,brown),snowCover);
  return tissue>.18&&leafHash(floor(c/7.)+.37)>keepLeaf;
}
vec3 winterLeaf(vec3 c,float code,float jit){
  float L=dot(c,vec3(.3,.55,.15));
  vec3 dry=mix(vec3(.42,.27,.15),vec3(.55,.4,.24),sat(jit*2.+.5))*(.55+1.2*L);
  return mix(c,dry,snowCover);
}
float boughSnow(vec3 p,float up,float top){
  float n=textureLod(fields,p.xz*.83+p.y*vec2(.41,.67),0.).g;
  float m=textureLod(fields,p.xz*.29+p.y*vec2(.17,.21),0.).r;
  return snowCover*smoothstep(.5,.6,.45*up+.4*n+.2*m+.1*top);
}
uniform sampler2D bark;
uniform vec2 canopySample;
uniform float trapasso;
#ifndef CHIOMA
uniform float damp;
#endif
#ifdef RAMI2
${cortecciaGLSL}
#endif
void main(){
  vec3 col;
#if !defined(CHIOMA)||!defined(EQUAL)
  // (the colour pass draws what the depth pass has left standing)
#ifdef RAMI2
  if(vTree.x>5.5&&vMode.x<2.5&&fallCode*17.7778>=7.&&fallCode*17.7778<7.984&&fract(fallCode*17.7778)<.5)discard; // (a dead bough ends where it broke off)
#endif
  if(abs(keep)<.99999){
    // Overlap for just the centre of the transition. Both species passes
    // use exactly complementary masks so no second layer of dots shows.
    float coverage=abs(keep);
    float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+(passId<.5?trapasso:0.));
    #ifdef CHIOMA
    if(passId>.5&&passId<1.5)noise=.5; // no dots in the road mirror: it is drawn once
    // Nor on a tree within 300 m: it changes by pieces as wide as a hand that belong to
    // the tree and stand still on it, bark by rings, leaves one by one (pezzo).
    if(passId<.5){
      if(vMode.x<1.5)noise=hash21(vec2(floor(coord.y*8.),floor(vMode.z*200.)+floor(vTree.w*97.)));
      else if(vMode.x<2.5)noise=keep<0.?-1.:2.;
      else if(vMode.x>4.5&&gl_FragCoord.w>.0033)noise=smoothstep(.1,.9,grumo(coord*vec2(400.,900.)+vTree.w*61.));
    }
    #endif
    if((keep<0.?noise:1.-noise)>=coverage)discard;
  }
#endif
#ifndef PARTE
#define PARTE 0
#endif
#if PARTE==3
  {
#else
#if PARTE!=5
#ifdef CHIOMA
  if(vMode.x>4.5||vMode.x>1.5&&vMode.x<2.5){${chiomaFrag}
#else
  if(vMode.x>4.5){
    // Branch and leaf masks are cut from the same material as the near
    // sprays. Protect the small gaps between them down to the coarser mips.
    vec4 leaf=texture2D(treeline,coord,-.673);
    // Hashed alpha: spread the cut over the alpha gradient of a pixel with a
    // per-frame screen hash, so TAA integrates a soft, stable crown edge
    // instead of hard single-pixel confetti at mid distance.
    float aStep=min(.3,1.6*fwidth(leaf.a)+.04);
    float aHash=fract(52.9829189*fract(dot(gl_FragCoord.xy+canopySample*311.,vec2(.06711056,.00583715))))-.5;
    if(leaf.a<.395+canopySample.y*.64+aHash*aStep)discard;
    float tf=smoothstep(.15,.927,vMode.y);
    float tissue=sat((leaf.g-leaf.b)*5.31);
    float turned;
    {
      // Crown tops and the sunward side colour first; leaflet hue jitter
      // comes from the swatch itself plus a slow world-fixed patch field.
      float patchy=textureLod(fields,P.xz*.19+P.y*vec2(.11,.07),0.).r;
      float jit=(leaf.r-leaf.g+.047)*1.15+.09*(tf-.55)+.16*(patchy-.5)+.05*dot(N.xz,sun.xz);
      leaf.rgb=autumnLeaf(leaf.rgb,fallCode,jit,2.65,leafMask(leaf.rgb),turned);
      if(vMode.w>11.5&&fallCode*17.7778>=7.){
        // standing dead fir (scatter.js snag): a bleached silver pole and
        // a few grey limb stubs, no needles
        if(leaf.g>leaf.r*1.04)discard;
        leaf.rgb=vec3(.46,.45,.43)*(.75+.5*dot(leaf.rgb,vec3(.3,.59,.11)));
        turned=0.;tissue=0.;
      }else if(fallCode*17.7778>=7.&&snowCover<.01){
        // Past peak (scatter.js fallCode level 7): a thin grey-brown twig
        // haze holding a few last brown leaves.
        if(tissue>.2&&leafHash(coord*900.)>.3)discard;
        leaf.rgb=mix(vec3(.2,.17,.15),vec3(.42,.28,.15),tissue)*(.7+.6*dot(leaf.rgb,vec3(.3,.59,.11)));
        turned=0.;tissue*=.4;
      }
      if(snowCover>.01){
        if(fallCode>0.){
          // Bare crowns: a thin grey-brown twig haze with snow on the limbs.
          // Seen from afar a leafless crown is a soft grey-violet haze of
          // twigs with the snow behind showing through.
          if(leaf.a<.46+.13*snowCover)discard;
          // A lattice of thin dark limbs: keep only the contour lines of a
          // branching noise, thinning to a sparse stipple when the limbs fall
          // below a pixel, so the crown never reads as a grey volume.
          // Near main-pass crowns only; shadow and reflection passes and far
          // crowns keep the plain card cut (cheap, and no discard speckle).
          vec2 lc=coord*vec2(9.,13.);
          float ldet=passId<.5?1.-smoothstep(.0025,.006,length(fwidth(lc))*.03):0.;
          if(ldet>.01){
            vec4 lt=textureLod(fields,lc,0.);
            float lat=lt.r+.5*lt.g-.25;
            float limb=1.-smoothstep(.05,.05+fwidth(lat),abs(lat-.5));
            if(limb<.5*ldet)discard;
          }
          float L=dot(leaf.rgb,vec3(.3,.55,.15));
          vec3 twigs=vec3(.2,.17,.16)*(.85+.3*L)+.03*(patchy-.5);
          float lodge=smoothstep(-.1,.5,normalize(N).y+.3*(patchy-.5))*smoothstep(.38,.55,fract(patchy*7.3+tf));
          leaf.rgb=mix(leaf.rgb,mix(twigs*(.9+.7*sat(dot(normalize(N),sun))),NEVE(.8,.83,.88),.8*lodge*(.4+.6*ldet)),snowCover);
          turned=0.;tissue=0.;
        }else{
          float load=boughSnow(P,.5+.4*tf,tf);
          leaf.rgb=mix(leaf.rgb*.85,NEVE(.8,.83,.88),load*.85);
          tissue*=1.-load;
        }
      }
    }
#ifdef PREPASS
    gl_FragColor=vec4(0.);return;
#endif
    if(passId>.5){
      col=leaf.rgb*(bounce*(.614+.315*tf)+keyLight*(.12+.33*tf));
      gl_FragColor=vec4(aerial(col*Vcolor,P),1.);
      return;
    }
    vec3 V=normalize(cameraPosition-P);
    float over=sunShaft(-V);
    // The light and the eye see the same canopy along different axes.
    // Sampling its flat, sun-facing depth card on the eye-facing card
    // used to put a perfectly straight shadow line through its trunk.
    // Reconstruct a sunward volume and use world-fixed sky visibility.
    vec2 sideAxis=vec2(N.z,-N.x);
    vec2 bulb=(vMode.zy-vec2(.5,.621))*vec2(2.12,2.7);
    vec2 lightUV=(P.xz+P.y*vec2(.367,.543))*.029;
    vec2 grove=textureLod(fields,lightUV,2.).gb;
    float radial=sqrt(max(.0,1.-dot(bulb,bulb)));
    vec3 surface=vec3(sideAxis.x*bulb.x,bulb.y,sideAxis.y*bulb.x)+N*radial;
    float crownAO=-1.;
    if(impostors>.5){
      // Baked crown normal (tile frame) and crown-depth occlusion: each
      // clump and bough lights with the sun, the deep interior stays a warm
      // dark instead of a flat or black card.
      vec4 bn=texture2D(impostorN,coord,-.673);
      vec3 tn=bn.xyz*2.-1.;
      vec2 fw=normalize(N.xz);
      surface=normalize(mix(surface,vec3(sideAxis.x*tn.x,tn.y,sideAxis.y*tn.x)+vec3(fw.x,0.,fw.y)*tn.z,.7));
      crownAO=bn.a;
    }
    float face=dot(surface,sun);
    float free=smoothstep(.253,.768,grove.x*.64+.36*grove.y+.189*face);
    float sh=(.232+.579*free)*(.117+.818*tf);
    float through=tissue*(.089+.19*over)*(.557+.537*tf)*(1.+.4*turned);
    float depthIn=1.-sat(dot(surface,V)*.5+.5);
    // Tree-scale volume: the sunward, upper shell is open and bright, the
    // lower and shaded interior falls off (crown-space occlusion).
    float shell=mix(.5,1.,sat(.55*tf+.6*sat(face*.5+.5)-.15+.25*free));
    if(crownAO>=0.)shell=mix(.42,1.,sat(.25*tf+.85*crownAO+.25*sat(face)));
    // Leaf clusters (~1 m) vary in value and hue so a crown is not one flat
    // speckle; evergreen tips facing the sun turn a cooler blue-green.
    float cluster=hash21(floor(P.xz*.95+P.y*vec2(.71,.53)));
    leaf.rgb*=(.84+.3*cluster)*mix(vec3(1.05,.98,.92),vec3(.95,1.01,1.06),hash21(floor(P.zx*.95+P.y*.6)+7.));
    // conifer cards: the 3D spires self-shadow deep inside; match their value
    if(vMode.w>11.5)leaf.rgb*=.62+.25*sat(face)*shell;
    if(abs(fallCode)<.0005)leaf.rgb=mix(leaf.rgb,leaf.rgb*vec3(.86,1.04,1.16),sat(face)*shell*(vMode.w>11.5?.3:.6));
    through*=1.+1.4*over;
    vec3 amb=bounce*(.582+.346*tf+.064*sh)*(1.-.32*depthIn*(1.-free))*(.45+.55*shell);
    vec3 glow=mix(vec3(1.13,1.05,.683),vec3(1.42,.98,.5),turned);
    vec3 lit=keyLight*((.2+.16*tf+.42*sat(face))*shell+through*glow)*sh;
    col=leaf.rgb*(amb+lit);
    col+=keyLight*(.041*tf*over*over*sh*tissue);
  }else if(vMode.x>1.5&&vMode.x<2.5){
    // Near tree sprays (arbor.js) on the procedural atlas (tools/foliage.mjs):
    // real leaf outlines on a twig, per-leaf hue seed, senescence ramp, tar
    // spots, insect holes and a cupped-blade slope map.
    vec4 fa=texture2D(foliage,coord,-.4);
    // Sharpened alpha test: a crisp, one-pixel dithered edge at every mip,
    // with a lower cut on coarse mips so distant sprays keep their mass.
    vec2 tc=coord*2048.;
    float lod=.5*log2(max(1e-6,max(dot(dFdx(tc),dFdx(tc)),dot(dFdy(tc),dFdy(tc)))))-.4;
    float cut=.5-.17*smoothstep(.5,4.,lod);
    float aHash=fract(52.9829189*fract(dot(gl_FragCoord.xy+canopySample*311.,vec2(.06711056,.00583715))))-.5;
    if((fa.a-cut)/max(fwidth(fa.a),1e-4)+.5<.5+aHash*.8)discard;
    // A card seen edge-on smears its swatch into long streaks: dissolve it
    // (dithered, same hash in the prepass, so EqualDepth still matches).
    float eo=abs(dot(normalize(cross(dFdx(P),dFdy(P))),normalize(cameraPosition-P)));
    if(eo<.2*(1.-smoothstep(1.,2.5,lod))&&aHash+.5>eo*5.75-.15)discard;
    // Beyond ~32 m a blade is a few pixels: skip the slope/ramp map.
#ifdef PREPASS
    float near=0.;
#else
    float near=passId<.5?1.-smoothstep(26.,34.,length(cameraPosition-P)):0.;
#endif
    vec4 fb=near>0.?texture2D(foliageN,coord,-.4):vec4(.5,.5,.4,1.);
    // 0 red oak 1 beech 2 sugar maple 3 red maple 4 birch 5 aspen 6 hemlock 7 fir
    float sp=(3.-floor(coord.y*4.))*2.+mod(floor(coord.x*4.),2.);
    // sub-pixel twigs would only speckle a distant crown with dark dots
    float wood=smoothstep(.3,.7,fa.b)*(1.-smoothstep(1.5,3.5,lod)),ramp=min(fb.b,.75)*1.333,spot=smoothstep(.8,.9,fb.b);
    float tissue=1.-wood,turned=0.;
    float patchy=textureLod(fields,P.xz*.19+P.y*vec2(.11,.07),0.).r;
    vec3 c;
    bool deciduous=fallCode>.0004;
    // a snag (dead fir, scatter.js) keeps its twigs and drops every needle
    if(sp>5.5&&deciduous&&wood<.5)discard;
    if(deciduous){
      float qc=fallCode*17.7778,h=clamp(fract(qc)*1.0204,0.,1.),brown=floor(qc)/7.;
      // One maple carries orange, scarlet and gold together; birch and
      // aspen stay in the yellows; beech turns bronze-copper.
      float spread=sp<.5?.3:sp<1.5?.14:sp<2.5?.62:sp<3.5?.3:.22;
      // Crown-scale patches: a sugar maple runs green-yellow-orange-red
      // across one crown; other species vary less.
      float zone=textureLod(fields,P.xz*.043+P.y*vec2(.031,.047)+fallCode*31.,0.).r;
      float th=fract(fallCode*937.13);
      float hl=.16+.84*h+(fa.r-.5)*spread+(ramp-.45)*.34+.16*(patchy-.5)+.05*(vMode.z-1.)+(zone-.5)*(sp>1.5&&sp<2.5?1.1:.35);
      // a few trees are late (still green), a few already half bare
      if(th>.88&&wood<.5&&fa.r>.5)discard;
      // past peak (level 7): bare twigs and a last few brown leaves
      if(qc>=7.&&wood<.5&&fa.r>.14&&snowCover<.01)discard;
      if(sp>3.5)hl=min(hl,sp>4.5?.56:.45);
      hl=clamp(hl,0.,1.);
      c=autumnHue(hl);
      float br=sp>.5&&sp<1.5?max(brown,.5):brown;
      vec3 rust=mix(vec3(.52,.3,.11),vec3(.43,.19,.08),hl)*(sp>.5&&sp<1.5?vec3(1.18,.92,.72):vec3(1.));
      c=mix(c,rust,br*(.5+.5*fa.r));
      turned=smoothstep(.015,.2,hl);
      vec3 necrosis=sp>1.5&&sp<3.5&&fa.r<.55?vec3(.05,.04,.035):vec3(.24,.14,.06);
      c=mix(c,necrosis,spot);
      if(th<.06)c=mix(vec3(.2,.3,.085)*(.8+.4*fa.r),c,smoothstep(.35,.7,zone+.3*(fa.r-.5)));
    }else{
      // dark blue-green needles (albedo ~.04-.07): balsam fir / red spruce
      // bluer, hemlock a little warmer; the lit tips are lifted below
      c=sp>6.5?vec3(.05,.084,.066):vec3(.062,.098,.066);
      c*=.8+.4*fa.r;
      // closed-stand interior: browned needles and grey dead twigs
      c=mix(c,vec3(.09,.08,.066)*(.7+.6*fa.r),.5*(1.-smoothstep(.22,.62,vMode.y)));
      // hemlock: two white stomatal bands on the underside
      if(!gl_FrontFacing&&sp<6.5)c=mix(c,vec3(.36,.42,.4),.35*tissue);
    }
    c*=1.28*fa.g;
    c=mix(c,vec3(.2,.17,.15)*(.75+.5*fa.g),wood);
    if(!gl_FrontFacing&&deciduous)c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.22)*1.06;
    if(snowCover>.01){
      if(deciduous){
        // Bare twig sprays; oak and beech hold a few dry marcescent leaves.
        float hold=mix(1.,sp<.5?.08:sp<1.5?.3:.015,smoothstep(.05,.45,snowCover));
        if(wood<.5&&fa.r>hold)discard;
        c=mix(c,vec3(.43,.29,.16)*(.6+.6*fa.g),snowCover*tissue);
        float load=boughSnow(P,.62+.38*normalize(N).y,vMode.y);
        c=mix(c,NEVE(.82,.85,.9),load*wood*.85);
        turned*=1.-snowCover;tissue*=1.-.6*snowCover;
      }else{
        float load=boughSnow(P,.55+.45*normalize(N).y*sign(dot(N,cameraPosition-P)),vMode.y);
        c=mix(c*.9,NEVE(.82,.85,.9),load);
        tissue*=1.-load;
      }
    }
#ifdef PREPASS
    gl_FragColor=vec4(0.);return;
#endif
    vec3 n=normalize(N);
    if(near>0.){
      // Cupped blades, rolled margins and vein grooves from the slope map,
      // in the card frame reconstructed from screen derivatives.
      vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 du1=dFdx(coord),du2=dFdy(coord);
      vec3 r1=cross(dp2,n),r2=cross(n,dp1);
      vec3 Tg=r1*du1.x+r2*du2.x,Bg=r1*du1.y+r2*du2.y;
      float sc=inversesqrt(max(1e-24,max(dot(Tg,Tg),dot(Bg,Bg))));
      n=normalize(n+(Tg*(fb.r-.5)+Bg*(fb.g-.5))*sc*1.6);
    }
    vec3 V=normalize(cameraPosition-P);
    float over=sunShaft(-V);
    // The middle-distance clumps cast the crown shadow; let some light leak
    // through so the finer hero sprays are not over-shaded.
    shadeLite=true;
    float sh=mix(surfaceLight(P,n*.321+vec3(0.,.646,0.)),1.,.14);
    float incidence=dot(n,sun);
    float ao=vMode.y;
    float front=sat(incidence),back=sat(-incidence);
    ao=ao*ao*(3.-2.*ao);
    float cluster=hash21(floor(P.xz*1.3+P.y*vec2(.83,.61)));
    c*=(.86+.26*cluster)*mix(vec3(1.05,.98,.92),vec3(.95,1.01,1.06),hash21(floor(P.zx*1.3+P.y*.7)+7.));
    if(!deciduous)c=mix(c,c*vec3(.86,1.04,1.16),front*ao*.6);
    float lamina=tissue*(.494+.506*ao)*(1.-.6*spot);
    float through=(.177*back+over*(.42+.6*back))*lamina*(1.+.5*turned);
    vec3 amb=bounce*(.906+.198*n.y+.069*sh)*(.413+.608*ao);
    // Inside an autumn crown the diffuse light has passed through and off
    // other leaves of the same colour: tint the skylight toward the leaf.
    float Lt=dot(c,vec3(.3,.59,.11));
    vec3 tint=clamp(c/max(Lt,.02),0.,3.);
    amb=mix(amb,dot(amb,vec3(.3,.59,.11))*tint*1.12,(.35+.4*(1.-ao))*turned);
    vec3 glow=mix(vec3(1.26,1.057,.469),vec3(1.5,.97,.42),turned);
    vec3 key=keyLight*(.201+.626*front+.169*back+through*glow)*sh*ao;
    col=c*(amb+key)*vMode.z;
    col+=keyLight*(sh*over*over*lamina*.064);
    col+=keyLight*vec3(.9,.95,1.)*(.05*pow(1.-abs(dot(n,V)),4.)*front*sat(n.y)*ao*sh*(1.-rainCloud));
    vec3 nf=dot(n,V)<0.?-n:n;
    float glint=pow(sat(dot(reflect(-V,nf),sun)),56.)*(1.-rainCloud)*(1.+1.5*damp*step(.5,terrainLightRect.w))*(.4+.6*tissue);
    col+=keyLight*(glint*.4*(.35+.65*ao)+through*glow*c*.14)*sh;
    col.g+=.22*max(0.,col.r-.9);
    float Lr=dot(col,vec3(.3,.59,.11));
    float redness=smoothstep(.5,.78,(col.r-col.g)/max(col.r,.001));
    col=mix(col,Lr*vec3(1.42,.9,.42),.4*smoothstep(.12,.4,Lr)*redness);
    // Rain-soaked: deeper colour, a grey sky sheen on glancing blades.
    float soak=damp*rainCloud*(1.-snowCover);
    float Lc=dot(col,vec3(.3,.59,.11));
    col=max(vec3(0.),mix(vec3(Lc),col,1.+.32*soak))*(1.-.3*soak);
    col+=mist*(.06*soak*smoothstep(.375,.875,2.*dot(nf,V)*nf.y-V.y));
#endif
#endif
#if PARTE==0
  }else if(vMode.x>1.5){
#elif PARTE==5
  {
#endif
#if PARTE==0||PARTE==5
    // The projected UV ellipse collapses on edge-on sprays. A coarse mip
    // otherwise joins adjacent leaflets into a visibly solid sheet. Thin
    // that edge while keeping the full blade on face-on sprays.
    float edge=0.;
    if(passId<.5){
      vec2 dx=dFdx(coord),dy=dFdy(coord);
      float aspect=2.*abs(dx.x*dy.y-dx.y*dy.x)/max(1.e-10,dot(dx,dx)+dot(dy,dy));
      edge=1.-smoothstep(.038,.342,aspect);
    }
    bool low=vMode.x>3.5;
    float bias=low?-.201:-.619;
    vec4 leaf=texture2D(botany,coord,bias-.491*edge);
    float threshold=low?.412+.214*edge:.401+.286*edge;
    if(leaf.a<threshold+canopySample.y)discard;
    float tissue=sat((leaf.g-leaf.b)*5.31);
    float turned=0.;
    if(low){
      float cell=floor(coord.x*4.)+4.*(3.-floor(coord.y*4.));
      leaf.rgb=autumnGround(leaf.rgb,cell,-fallCode);
      if(cell>8.5&&cell<9.5){
        // Verge brush: the card's silhouette is refilled with small leaves
        // (~8 cm) on a visible twig frame, each leaf with its own hue and
        // a darker underside. Fades back to the painted card when the
        // leaves fall below a few pixels.
        vec2 loc=fract(coord*4.);
        vec2 g=loc*17.+vec2(-fallCode*31.,fallCode*17.);
        float det=1.-smoothstep(.12,.3,length(fwidth(g)));
        if(det>.01){
          // Two offset layers of rotated, slightly toothed ovate leaves;
          // short dark twigs show in the gaps.
          float best=0.,twig=0.,hl=0.,hv=0.,he=0.;
          float aa=max(fwidth(g.x),.02);
          for(int k=0;k<2;k++){
            vec2 gk=g+float(k)*vec2(.5,.37);
            vec2 id=floor(gk)+float(k)*41.;
            float h=hash21(id+.37),h2=hash21(id+5.3);
            vec2 f=fract(gk)-.5-(vec2(h,h2)-.5)*.34;
            float a=h*6.2832;
            f=mat2(cos(a),sin(a),-sin(a),cos(a))*f;
            float r=.3+.1*h2;
            float e=length(f*vec2(1.,1.7))+.1*f.y+.012*sin(atan(f.y,f.x)*9.);
            float b=1.-smoothstep(r-aa,r+aa,e);
            if(b>best){best=b;hl=h;hv=h2;he=e/r;}
            twig=max(twig,(1.-smoothstep(.025,.025+aa*1.5,abs(f.x)))*step(.5,h2)*step(f.y,-r*.8)*step(-.75,f.y));
          }
          float hit=max(best,twig);
          if(mix(1.,hit,det)<.5)discard;
          float L=dot(leaf.rgb,vec3(.3,.59,.11));
          vec3 own=vergeLeaf(fract(-fallCode*11.3)+.04*(hv-.5),hl)*(.8+.45*hv)*(.78+.3*(1.-he*he));
          own*=gl_FrontFacing?1.:.62;
          own=best>.5?own:vec3(.17,.13,.1);
          leaf.rgb=mix(leaf.rgb,own*(.85+.6*L),det);
        }
      }
      if(snowCover>.01){
        // Most of the undergrowth is buried; dry stalks and fronds poke through.
        float buried=textureLod(fields,P.xz*.093,0.).b;
        if(buried<snowCover*(.66+.3*(1.-vMode.y)))discard;
        float L=dot(leaf.rgb,vec3(.3,.55,.15));
        leaf.rgb=mix(leaf.rgb,vec3(.4,.31,.2)*(.6+1.1*L),.8*snowCover);
        tissue*=1.-snowCover;
      }
    }else{
      float patchy=textureLod(fields,P.xz*.19+P.y*vec2(.11,.07),0.).r;
      float jit=(leaf.r-leaf.g+.06)*1.1+.075*(vMode.y-.62)+.16*(patchy-.5);
      leaf.rgb=autumnLeaf(leaf.rgb,fallCode,jit,2.6,leafMask(leaf.rgb),turned);
      if(snowCover>.01){
        if(fallCode>0.){
          if(winterDrop(coord*512.*.25,fallCode,tissue))discard;
          leaf.rgb=winterLeaf(leaf.rgb,fallCode,jit);
          turned*=1.-snowCover;tissue*=1.-.6*snowCover;
        }else{
          float load=boughSnow(P,.55+.45*normalize(N).y*sign(dot(N,cameraPosition-P)),vMode.y);
          leaf.rgb=mix(leaf.rgb*.9,NEVE(.82,.85,.9),load);
          tissue*=1.-load;
        }
      }
    }
#ifdef PREPASS
    gl_FragColor=vec4(0.);return;
#endif
    vec3 n=normalize(N);
    vec3 V=normalize(cameraPosition-P);
    float over=sunShaft(-V);
    shadeLite=!low;
    float sh=surfaceLight(P,n*.321+vec3(0.,.646,0.));
    float incidence=dot(n,sun);
    float ao=vMode.y;
    if(low){
      float diff=.187+.233*abs(incidence)+.389*max(0.,incidence);
      float back=over*(.358+.254*max(0.,-incidence));
      vec3 amb=bounce*(.807+.186*n.y+.1*sh)*(.42+.594*ao);
      vec3 key=keyLight*(diff+back*vec3(1.19,1.08,.67))*sh*ao;
      vec3 base=mix(leaf.rgb,vec3(dot(leaf.rgb,vec3(.267,.621,.112))),.148);
      col=base*(amb+key)*vMode.z;
      col+=vec3(.04,.033,.011)*sh*over*over*ao*(1.-rainCloud);
      col*=.804+.107*vMode.w;
      if(passId<.5)col*=.813+.318*texture2D(fields,P.xz*.08).y;
      // Rain: dark, wet, low-saturation verge.
      float wet=damp*rainCloud*(1.-snowCover),grey=dot(col,vec3(.3,.59,.11));
      #ifdef CHIOMA
      // (a wet leaf is darker and stronger in colour, not paler)
      wet=damp*(.55+.45*rainCloud)*(1.-snowCover);
      col=max(vec3(0.),mix(vec3(grey),col,1.+.4*wet))*(1.-.45*wet);
      #else
      col=mix(col,vec3(grey),.3*wet)*(1.-.3*wet);
      #endif
    }else{
      // The blue underside receives diffuse skylight. Light through the
      // thinner parts of the blade turns yellow-green, leaving the woody
      // petiole and veins in relief. Pigment is authored per leaflet.
      float front=sat(incidence),back=sat(-incidence);
      // Stronger crown-space occlusion: the interior of the crown is dark,
      // the outer shell open; clusters vary in value and hue.
      ao=ao*ao*(3.-2.*ao);
      float cluster=hash21(floor(P.xz*1.3+P.y*vec2(.83,.61)));
      leaf.rgb*=(.84+.3*cluster)*mix(vec3(1.05,.98,.92),vec3(.95,1.01,1.06),hash21(floor(P.zx*1.3+P.y*.7)+7.));
      if(abs(fallCode)<.0005)leaf.rgb=mix(leaf.rgb,leaf.rgb*vec3(.95,1.03,1.04),front*ao*.6);
      float lamina=tissue*(.494+.506*ao);
      float through=(.177*back+over*(.42+.6*back))*lamina*(1.+.4*turned);
      vec3 amb=bounce*(.906+.198*n.y+.069*sh)*(.413+.608*ao);
      vec3 glow=mix(vec3(1.26,1.057,.469),vec3(1.5,.97,.42),turned);
      vec3 key=keyLight*(.201+.626*front+.169*back+through*glow)*sh*ao;
      col=leaf.rgb*(amb+key)*vMode.z;
      col+=keyLight*(sh*over*over*lamina*.064);
      // Soft sheen on upper blades at a grazing sun.
      col+=keyLight*vec3(.9,.95,1.)*(.05*pow(1.-abs(dot(n,V)),4.)*front*sat(n.y)*ao*sh*(1.-rainCloud));
      // Waxy cuticle glint on blades turned toward the eye, and a little
      // more light through the thinnest backlit tissue.
      vec3 nf=dot(n,V)<0.?-n:n;
      float glint=pow(sat(dot(reflect(-V,nf),sun)),28.)*(1.-rainCloud)*(1.+1.5*damp*step(.5,terrainLightRect.w))*(gl_FrontFacing?1.:.4);
      col+=keyLight*(glint*.5*(.35+.65*ao)+through*glow*leaf.rgb*.4)*sh;
      // Thin-sheet transmission: a backlit blade glows in its own pigment,
      // softly, even under a few leaves (the crown filters, it does not block).
      col+=keyLight*leaf.rgb*sqrt(leaf.rgb)*(2.2*back+3.*over*back)*lamina*(.3+.7*sh)*(1.-snowCover);
      // Very bright transmitted red shifts toward orange instead of clipping.
      col.g+=.22*max(0.,col.r-.9);
      // Bright, strongly red tissue (backlit maple at sunset) loses some
      // saturation the way film does, instead of glowing neon.
      float Lr=dot(col,vec3(.3,.59,.11));
      float redness=smoothstep(.5,.78,(col.r-col.g)/max(col.r,.001));
      col=mix(col,Lr*vec3(1.42,.9,.42),.4*smoothstep(.12,.4,Lr)*redness);
      // Rain-soaked leaves: deeper, more saturated colour and a grey sky
      // sheen on the glancing blades.
      float soak=damp*rainCloud*(1.-snowCover);
      float Lc=dot(col,vec3(.3,.59,.11));
      col=max(vec3(0.),mix(vec3(Lc),col,1.+.32*soak))*(1.-.3*soak);
      col+=mist*(.06*soak*smoothstep(.375,.875,2.*dot(nf,V)*nf.y-V.y));
    }
#endif
#if PARTE==0
  }else{
#endif
#endif
#if PARTE==0||PARTE==3
#ifdef PREPASS
    gl_FragColor=vec4(0.);return;
#endif
    // Scanned bark (barkMaps): colour + AO and normal + height layers per
    // species. arbor.js lays ~.8 m of bark per repeat, integral round the
    // stem. Species (arbor.js slot code + vertex variant): 0 red oak,
    // .05 beech, .1 sugar maple, .15 red maple, .3 hemlock, .4 fir,
    // 1 birch, 1.05 aspen
    float code=vMode.x;
#ifdef RAMI2
    {
      // (corteccia.js: the same bark on trunk, limb and root)
      float s2=floor(code*10.+.01),a2=step(.3,fract(code*10.+.01)),sp2=code>.5?code>1.02?5.:4.:s2<2.5?s2*2.+a2:s2<3.5?6.+a2:step(.5,vTree.w)+8.;
      vec4 foot=groundContact(P);
      // (in the crown of a needle tree the bole stands in the shade of the boughs)
      ramoFine=vMode.w;
      float chiuso=vMode.y*vMode.z;if(fallCode*17.7778>=(s2>2.5&&code<.5?7.:7.984)){sp2=scorzaMorta(sp2,coord,vTree.w,mix(vFusto.z,foot.x,foot.w));chiuso=mix(1.,chiuso,.3);} // (a standing dead tree, scatter.js)
      col=scorza(fustoPieno(P,N,vFusto.y),N,coord,sp2,vTree.w,mix(vFusto.z,foot.x,foot.w),chiuso,sp2>5.5&&fallCode*17.7778<7.?fustoOmbra(sp2,vMode.y,vTree.z):1.,step(.01,vMode.w));
    }
#else
    bool birch=code>.5,aspen=code>1.02;
    float sl=floor(code*10.+.01);
    bool alt=fract(code*10.+.01)>.3;
    float layer=birch?4.:sl<.5?(alt?1.:0.):sl<1.5?(alt?3.:2.):sl<3.5?(alt?7.:5.):6.;
    vec2 wood=coord+vec2(.317,.251)*vMode.z;
    vec3 n=normalize(N);
    // derivative tangent frame (u round the stem, v along it)
    vec3 dpx=dFdx(P),dpy=dFdy(P);vec2 dtx=dFdx(wood),dty=dFdy(wood);
    vec3 r1=cross(dpy,n),r2=cross(n,dpx);
    vec3 Tb=r1*dtx.x+r2*dty.x,Bb=r1*dtx.y+r2*dty.y;
    float tbs=inversesqrt(max(1e-12,max(dot(Tb,Tb),dot(Bb,Bb))));
    Tb*=tbs;Bb*=tbs;
    float dist=length(cameraPosition-P);
    if(passId<.5&&dist<5.){
      // one-step parallax on the scanned height near the camera
      vec3 Vw=normalize(cameraPosition-P);
      float hgt=texture(barkN,vec3(wood,layer)).a;
      vec3 vt=vec3(dot(Vw,Tb),dot(Vw,Bb),dot(Vw,n));
      wood+=vt.xy/max(vt.z,.35)*(hgt-.5)*.03*(1.-smoothstep(3.,5.,dist));
    }
    vec4 tex=texture(barkC,vec3(wood,layer));
    vec4 nm=texture(barkN,vec3(wood,layer));
    vec4 fine=vec4(nm.a);
    vec3 tn=nm.xyz*2.-1.;
    n=normalize(Tb*tn.x+Bb*tn.y+n*max(.2,tn.z));
    vec3 tangent=Tb;
    shadeLite=dist>14.; // soft shadow edges on bark within 14 m only
    float sh=surfaceLight(P,n);
    float root=sat(1.67*(1.-vMode.y));
    float relief=.6+.4*tex.a;
    vec3 c=tex.rgb;
    float Lb=dot(c,vec3(.3,.59,.11));
    if(layer==1.)c=mix(vec3(Lb)*vec3(.98,1.,1.02),c,.25);
    if(layer==3.)c=mix(vec3(Lb),c,.45);
    if(birch){
      // white paper (birch) or greenish cream (aspen) round dark lenticels
      float paper=smoothstep(.5,1.,Lb/.1);
      c=mix(vec3(.06,.05,.045)*(1.+Lb*4.),(aspen?vec3(.5,.55,.45):vec3(.74,.72,.67))*(.82+.3*Lb/.1),paper);
      // curling sheets show the salmon inner bark
      if(!aspen)c=mix(c,vec3(.6,.42,.32),smoothstep(.78,.9,nm.a)*paper*.45);
    }
    // conifer boughs: thin, dark grey-brown, not the cinnamon bole
#ifdef CHIOMA
    // boughs and dead twigs inside a conifer: lichen grey, in deep shade
    if(!birch&&sl>2.5&&vMode.w>.01)c=mix(c,vec3(Lb)*vec3(1.03,1.,.94),.85)*(.25+.45*vMode.y);
#else
    if(!birch&&sl>2.5&&vMode.w>.01)c=mix(c,vec3(Lb),.45)*.7;
#endif
    else if(!birch&&vMode.w>.01)c*=.85;
    // standing dead fir (scatter.js snag code): weathered silver wood
    if(fallCode*17.7778>=(sl>2.5&&!birch?7.:7.984))c=vec3(.33,.325,.31)*min(1.3,.55+3.*Lb);
    if(passId<.5){
      vec4 foot=groundContact(P);
      // The rough buttress disappears into the mulch.
      float base=1.-smoothstep(.043,.702,foot.x+.307*(tex.a-.47)+.233*(fine.b-.47));
      base*=foot.w;
      root=max(base,root);
      c*=1.-base*(.2+.18*foot.y);
      // fallen leaves banked against the root collar
      float litter=(1.-smoothstep(.04,.2,foot.x+.12*(fine.b-.5)+.1*(tex.a-.5)))*foot.w*(1.-snowCover);
      vec3 fallen=mix(vec3(.36,.2,.09),vec3(.5,.34,.13),fract(tex.g*37.))*mix(.7,1.1,tex.a);
      c=mix(c,fallen,smoothstep(.3,.6,litter));
      // Scanned moss climbs the shaded, damp side of some boles.
      float north=sat(dot(normalize(N).xz,-normalize(sun.xz+1e-4))*1.4-.2);
      float mt=hash21(floor(P.xz*.37)+3.1);
#ifdef CHIOMA
      // (in tongues, highest where the trunk never sees the sun, low at the flanks:
      // one height all round it stood there like a coat of paint)
      float moss=0.;
      if(north>0.&&foot.x<6.&&mt>.18){
        // (laid round the bole by angle: across world x and z it smeared into
        // level bars where the trunk turns away)
        float about=atan(N.z,N.x)*.159155;
        vec4 turf=textureLod(fields,vec2(about+mt*7.,foot.x*.3+mt*7.),0.);
        float tongue=textureLod(fields,vec2(about+mt*7.,mt*3.1),1.).b;
        float high=(.4+2.6*mt*mt)*(.15+north)*mix(.35,1.9,smoothstep(.3,.62,tongue));
        moss=smoothstep(0.,.45,north)*(1.-smoothstep(.45*high,high+.2,foot.x+.4*(fine.a-.5)+1.8*(turf.b-.5)+.8*(turf.a-.5)))*foot.w;
      }
#else
      float moss=north*(1.-smoothstep(.2,.4+2.6*mt*mt,foot.x+1.4*(fine.a-.5)))*foot.w*step(.18,mt);
#endif
      moss=max(moss,base*.6*forest);
      if(moss>.01){
        vec4 mc=texture(barkC,vec3(wood*1.7,8.));
        c=mix(c,mc.rgb,smoothstep(.25,.6,moss+.3*(mc.g-.08))*.9);
      }
    }    c*=relief*(1.-root*damp*.16)*vMode.y*vMode.z;
    // Warm light bounced up from the sunlit litter keeps shaded and
    // backlit trunks from going black; the sunlit side reads warm.
    vec3 lift=bounce*(.16+.14*sat(.5-n.y))*vec3(1.1,.94,.76)*(1.-.5*snowCover)+bounce*.12*snowCover;
    vec3 about=ambientLight(n,P);
    col=c*(about+lift+keyLight*vec3(1.06,1.,.9)*(sat(dot(n,sun))+.094)*sh);
    float soak=damp*mix(.7*step(.5,terrainLightRect.w),1.,rainCloud)*(1.-snowCover); // bark stays dark long after the rain
    if(soak>.01){
      // Wet bark goes nearly black in the furrows and picks up the sky.
      vec3 Vb=normalize(cameraPosition-P);
      float fr=pow(1.-sat(dot(n,Vb)),4.);
      col*=1.-(terrainLightRect.w>.5?.42+.22*(1.-tex.a):.34)*soak*(birch?.4:1.);
      // (the sky that reaches this trunk, not the open one: under a closed roof of leaves the bark had a rim of frost)
      col+=((terrainLightRect.w>.5?about*.15:mist*.14)*fr+keyLight*.1*pow(sat(dot(n,normalize(sun+Vb))),30.)*sh)*soak;
    }
    if(snowCover>.01){
      // Snow plastered on the windward side and lying on the upper limbs.
      // A crisp ridge of snow along the top of every limb (geometric normal,
      // so it follows the branch, not the furrows), a windward plaster on the
      // trunk, and a faint rime on the rest.
      vec3 g=normalize(N);
      float up=g.y+.12*(tex.a-.5)+.08*(fine.b-.5);
      float ridge=smoothstep(.08,.2,up)*smoothstep(.05,.4,vMode.y);
      float plaster=smoothstep(.45,.8,.6*dot(g.xz,vec2(.7,.7))+.3*(tex.a-.5))*(1.-smoothstep(.3,.6,abs(g.y)));
      if(terrainLightRect.w>.5)plaster=1.4*smoothstep(.5,.78,.82*dot(g.xz,vec2(-.887,-.462))+.5*(tex.a-.5)+.35*(fine.b-.5))*(1.-smoothstep(.3,.6,abs(g.y)));
      float lodge=max(ridge,plaster*.6);
      vec3 snowC=NEVE(.9,.93,.98)*(ambientLight(g,P)*1.25+keyLight*(sat(dot(g,sun))+.18)*sh);
      col=mix(col,snowC,lodge*snowCover*.92);
      col*=1.-.12*snowCover*(1.-lodge);
    }
#endif
#endif
  }
  col*=Vcolor;
  // Preserve the leaf hue when the sun and the autumn tint coincide.
  float peak=max(col.r,max(col.g,col.b));
  float high=max(0.,peak-.591);
  // (that is for colour. White snow on a bole must stay as white as on its foot and on the ground)
  high/=1.+high*2.85*mix(1.,smoothstep(.12,.45,1.-min(col.r,min(col.g,col.b))/max(peak,.0001)),snowCover);
  col*=(min(peak,.591)+high)/max(peak,.0001);
#if defined(RAMI2)&&defined(EQUAL)
#ifndef LEGGERO
  strisceQui=quotaStrisce(P,vTree.z); // (light.js, strips of mist)
#endif
  gl_FragColor=vec4(aerial(col,P),leafTag(vMoto,sunTag()-1.));
#ifdef FILI
  // (a twig thinner than a pixel, FILI, or one painted on a card, fogliame.js filo)
  float quota=vMode.x<1.5?vGiro:filo;
  if(quota<.99&&passId<.5)gl_FragColor.a=1.975+.023*quota*smoothstep(.05,.14,quota);
#endif
#else
#if !defined(LEGGERO)&&defined(CHIOMA)
  strisceQui=quotaStrisce(P,vTree.z);
#endif
  gl_FragColor=vec4(aerial(col,P),1.);
#endif
}`
const cliffFrag=grainGLSL+soilGLSL+alpineSurface+/*glsl*/`
uniform sampler2D schist,slate;
uniform float damp;
void main(){
  // Coverage and projections use one continuous outward normal. Per-face
  // derivatives would redraw every edge of the source triangulation in snow.
  vec3 n=safeNorm(N);
  float alpine=highPass(P);
  if(passId>.5){
    vec4 stone=texture2D(slate,vec2(.119*(.45*P.x+.893*P.z),.254*dot(P,vec3(.358,1.,.197))));
    float mask=smoothstep(.293,.682,n.y*.456+.131*forest+.137*(1.-vMode.y)+.457*(stone.a-.5))*(1.-.79*alpine);
    vec3 rock=mix(vec3(.402,.377,.343),vec3(.236,.252,.132),mask);
    rock*=(.957+(stone.b-.553)*1.13)*sat(.131+.95*vMode.y)*vMode.z;
    if(alpine>.04)rock=mix(rock,firn(stone.b,.52),snowDepth(P,n,alpine,stone.b,.054));
    rock*=ambientLight(n,P)+keyLight*(sat(dot(n,sun))+.071)*surfaceLight(P,n);
    gl_FragColor=vec4(aerial(rock*Vcolor,P),1.);
    return;
  }
  vec3 view=safeNorm(cameraPosition-P);
  float shade=dot(n,sun);
  vec4 foot=groundContact(P);

  // Local dip and strike, in metres. A common folded bed cuts through
  // adjacent outcrops and continues across the smaller pieces of scree.
  const vec3 across=vec3(.893,0.,-.45);
  const vec3 along=vec3(.45,0.,.893);
  const vec3 plane=vec3(.358,1.,.197);
  vec2 h=vec2(dot(across,P),dot(along,P));
  float dip=dot(plane,P);
  vec4 bed=texture2D(fields,vec2(h.y*.053+h.x*.023,P.y*.047+h.x*.031));
  float slip=smoothstep(.472,.548,bed.a+.172*(bed.r-.5));
  float level=dip+.638*(bed.g-.5)+.284*slip;
  vec3 axis=vec3(dot(across,n),n.y,dot(along,n));
  vec3 tr=axis*axis*(.35+.65*abs(axis));
  tr/=max(.001,tr.x+tr.y+tr.z);
  vec3 p=vec3(.134*h.x,.254*dip,.119*h.y)+.018*(bed.bgr-.5);
  vec4 a=texture2D(slate,p.zy);
  vec4 b=texture2D(slate,p.xz+vec2(.341,.238));
  vec4 c=texture2D(slate,p.xy+vec2(.193,.693));
  vec4 t=a*tr.x+b*tr.y+c*tr.z;

  // Silty laminae weather much faster than the blue-grey quartzite.
  // Elongate their grain along strike. Runoff instead follows gravity.
  vec4 fine=texture2D(schist,vec2(.459*h.x+.74*h.y,dip*1.873)+.081*(bed.ba-.5));
  vec4 seam=texture2D(fields,vec2(.173*h.y+.067*h.x,.031*P.y)+vec2(.038,.106)*(bed.rg-.5));
  float channel=smoothstep(.489,.719,.69*seam.r+.231*seam.a+.079*fine.a);
  float joint=1.-smoothstep(.153,.416,t.b+.084*(fine.a-.5));
  float basin=foot.x+.177*(t.a-.53)+.251*(fine.b-.57)+.194*(seam.b-.53);
  float growth=(1.-smoothstep(.047,.42+.161*forest,basin))*foot.w;
  float dampFoot=(1.-smoothstep(.02,.211,basin))*foot.w;

  // A filtered comparison on a long steep face can hit the same face
  // one texel uphill. Bound the filter footprint in metres along n for
  // the 110 x 66 m orthographic shadow map. Retain tight soil contacts.
  vec2 slopeXY=(mat3(shadeVP)*n).xy*vec2(55.,33.);
  vec2 texel=slopeXY*(vec2(110.,105.6)*shadePixel);
  float span=max(abs(dot(texel,vec2(.749,.36))),abs(dot(texel,vec2(-.36,.749))));
  span+=.939*(abs(texel.x)+abs(texel.y));
  float bias=clamp(span-.033-.034*shade,0.,.062)*(1.-.681*dampFoot-.16*growth);
  float sh=surfaceLight(P+n*bias,n);

  // Calcite tends to fill one side of the joint, leaving a dark recessed
  // lip opposite it. Use the projected footprint of the bed to filter both
  // edges before the hairline fractures shrink below a pixel.
  float width=min(.26,.65*fwidth(level)+.003);
  vec2 band=fract(level*vec2(1.317,4.217)+vec2(.17,.61)+
                  vec2(.234*bed.r+.051*t.a,.357*seam.g+.093*fine.a))-.5;
  float bedDetail=1.-smoothstep(.034,.144,width);
  float bands=bedDetail*smoothstep(.323,.618,bed.r+.12*(fine.a-.5));
  float split=bands*(1.-smoothstep(.006,.057+width,abs(band.x+.035)));
  float quartz=bands*(1.-smoothstep(.0,.032+width,abs(band.x-.021)));
  float lamina=(1.-smoothstep(.009,.051,width))*(1.-smoothstep(.0,.112+width,abs(band.y)));
  lamina*=smoothstep(.387,.619,.526*bed.b+.474*seam.b);
  // Cross joints split selected beds into angular plates. The edge
  // above a flaked plate catches the sun, its recessed seam stays wet.
  const vec3 cleave=vec3(.606,-.278,.719);
  float fault=dot(P,cleave)*.777+.436*bed.r-.327*bed.g+.103*slip+.071*t.a;
  float footprint=.003+min(.138,.583*fwidth(fault));
  float edge=fract(fault)-.5;
  float recess=smoothstep(.392,.628,.556*seam.r+.253*bed.a+.191*t.a)*(1.-smoothstep(.032,.122,footprint));
  float notch=recess*(1.-smoothstep(.001,.024+footprint,abs(edge+.014)));
  float flank=recess*(1.-smoothstep(.027,.164+footprint,abs(edge-.073)));
  float shelf=bedDetail*(1.-smoothstep(.084,.267,abs(band.x-.14)))*smoothstep(.348,.633,bed.b+.264*(seam.g-.5));
  float slab=smoothstep(.379,.583,.412*bed.a+.335*seam.g+.253*t.a+.134*shelf-.101*flank);
  float jointWet=sat(.66*joint+.76*split+.61*notch+.42*(1.-vMode.y));
  float wet=sat(damp*(.274+.436*channel+.236*jointWet+.219*dampFoot)+.51*coord.x);

  // Bluish fresh cleavages, rusty inclusions and pale carbonate shelves.
  // Break up the fine dark cracks, exposing some broad quiet slabs.
  float carbonate=sat(.47+1.714*(bed.b-.5)+.548*(t.a-.5)+.383*(fine.a-.5));
  float stain=smoothstep(.531,.769,.72*bed.g+.28*seam.b+.146*channel);
  float bleach=sat(.534*n.y+.716*shade)*sh*(1.-wet)*(.439+.561*bed.r);
  float rough=smoothstep(.232,.729,.593*bed.a+.407*seam.g);
  vec3 granite=mix(vec3(.242,.266,.291),vec3(.575,.544,.495),carbonate);
  granite=mix(granite,vec3(.179,.211,.242),slab*.412);
  granite=mix(granite,vec3(.473,.338,.24),stain*.477);
  granite=mix(granite,vec3(.319,.343,.332),coord.x*.652);
  granite*=max(.186,1.023+(.484+.452*rough)*(t.b-.558)+.649*(fine.b-.529)+.195*(seam.g-.5));
  granite*=max(.147,1.-.109*channel-.137*joint-.165*wet-.443*split-.217*lamina-.394*notch);
  granite+=vec3(.216,.219,.205)*(quartz*(.546+.876*fine.b)+.573*bleach+.274*flank);
  granite=regionalRock(granite,P,bed.r,fine.a);

  // Dark olive moss spreads out from sheltered seams, ledges and banks.
  // Sparse lichens survive higher up the dry, exposed face.
  float heel=1.-smoothstep(.196,.653,vMode.w);
  float ledge=.389*n.y+.311*(t.a-.5)+.306*(bed.r-.5)+.352*(fine.a-.5);
  ledge+=.123*forest+.143*channel+.111*heel+.168*jointWet+.219*growth-.129*bleach;
  // Cool wall fissures trap a few moist cushions of moss, broken
  // into individual patches by the grit on their margins.
  float pockets=notch*smoothstep(.351,.599,bed.b+.291*(fine.a-.5));
  float shelter=.57*(1.-smoothstep(.271,.791,vMode.y))+.381*jointWet+.307*pockets+.153*channel;
  float colonies=smoothstep(.341,.596,shelter+.46*(fine.a-.5)+.37*(t.a-.5)+.123*(1.-sh));
  float mask=max(smoothstep(.329,.596,ledge),.894*colonies)*(1.-.799*alpine);
  float lichen=smoothstep(.559,.704,.41*seam.g+.427*fine.a+.163*bed.b+.082*joint);
  vec3 moss=mix(vec3(.112,.129,.054),vec3(.289,.346,.109),sat(.67*fine.a+.33*bed.r));
  moss=mix(moss,vec3(.153,.177,.084),colonies*.594);
  moss*=1.+.794*(fine.b-.529)+.416*(seam.b-.5)-.147*wet;
  vec3 col=mix(granite,moss,.918*mask+.266*lichen*(1.-mask));
  float living=forest*.535+.285*mask+.172*damp+.096*(1.-alpine);
  vec3 shale=mossAndGravel(vec3(.172,.156,.121),vec3(.328,.302,.273),P,fine.b,bed.b,
                           .571+.43*(t.a-.5),living);
  col=mix(col,shale,growth*(.52+.457*foot.z)*(1.-.7*alpine));
  vec3 splinters;
  float dist=length(P-cameraPosition);
  vec4 mica=bedGrains(P,n,view,(bed.ba-.5)*.19,dist,1.,splinters);
  // Exposed clefts take a polished edge, while mineral fragments
  // collected in the shadows of the face retain softer, damp highlights.
  float flakes=(1.-smoothstep(8.,22.,dist))*(.236+.503*growth+.129*mask);
  float fissure=1.-smoothstep(.096,.311,mica.b+.155*seam.r);
  float exposed=mica.b-.51-.112*fissure+.19*(mica.a-.57);
  col*=1.+flakes*(exposed*1.347);
  float strand=mask*smoothstep(.57,.846,seam.a+.416*exposed);
  col=mix(col,col*vec3(1.35,1.47,.847),strand*.693);
  float snow=snowField(P,n,alpine,t.b,.054,.691*fine.a+.309*seam.g);
  col=mix(col*(1.-.263*snow),firn(fine.b,sh),snow);

  // Project the layered normal map onto the local tangent plane. This
  // retains the broad silhouette without cutting hard facets into the light.
  vec3 slopes=across*((b.r-.5)*tr.y+(c.r-.5)*tr.z)+
              along*((a.r-.5)*tr.x+(b.g-.5)*tr.y)+plane*((a.g-.5)*tr.x+(c.g-.5)*tr.z);
  slopes*=(.496+.36*rough)*(1.-.224*slab);
  slopes+=cleave*(.193*flank-.299*notch)+plane*(.127*shelf-.091*slab);
  slopes+=vec3(.744,0.,.451)*((fine.r-.5)*.409)+
          plane*((fine.g-.5)*.638+.237*quartz-.291*split-.139*lamina);
  slopes+=splinters*flakes*1.172;
  slopes-=n*dot(n,slopes);
  n=safeNorm(n+slopes*(1.042-.841*snow));
  float diff=sat(dot(n,sun))*smoothstep(-.216,.056,shade);
  float spec=pow(sat(dot(n,safeNorm(sun+view))),32.);
  float occlusion=mix(sat(.131+.95*vMode.y),.951,snow*.391);
  occlusion*=1.-dampFoot*(.171+.163*foot.y)-.086*growth;
  col*=1.-coord.x*(.129+.164*(1.-smoothstep(.108,.873,vMode.w)));
  col*=(ambientLight(n,P)+keyLight*(diff+.073)*sh)*occlusion;
  float sheen=pow(1.-sat(dot(view,n)),3.)*.081+.032;
  float lobe=sq(sq(sq(spec)));
  col+=keyLight*(.51+.693*rainCloud)*sh*lobe*wet*(1.-.747*mask);
  col+=keyLight*(spec*sh*wet*(.127+.164*channel+.394*coord.x)*(1.-.691*mask)*(1.-.844*snow));
  col+=bounce*sheen*wet*(.579+.74*sh)*(.68+.911*coord.x)*(.75+.4*n.y);
  gl_FragColor=vec4(aerial(col*Vcolor*vMode.z,P),1.);
}`
const depthFrag=/*glsl*/`uniform float snowCover;
#ifdef CHIOMA
uniform sampler2D foglie;
varying vec4 vTree;
#endif
varying float fallCode;
uniform vec3 sun;
uniform sampler2D fields,spiragli;
uniform vec4 terrainLightRect;
  // [light] Sun gaps, real roads. An October crown has dropped leaves and
  // lets a third of the sun through in flecks and pools; the sprays here
  // overlap into a solid roof. A gap has its place across the rays, so it
  // pierces every leaf layer above the same spot and stays put on the road.
#ifdef LIEVE
  float passo=0.; // metres of a texel, as a power of two (the map lies across the rays: the same everywhere in it)
#endif
  float sunGap(){
    if(terrainLightRect.w<.5)return 0.;
    // The holes themselves are those of a roof of leaves (spiragli.js); the noise only
    // says how dense it is here. (Turned against the grid of the noise: along it the
    // sun spots had straight sides and right angles.)
    vec3 r=normalize(vec3(-sun.z,0.,sun.x)),u=cross(r,sun);
    vec2 q=mat2(.829,-.559,.559,.829)*vec2(dot(P,r),dot(P,u));
#ifdef LIEVE
    float side=log2(float(textureSize(fields,0).x))+passo,pool=.65*textureLod(fields,q*.043,max(0.,side-4.54)).g+.35*textureLod(fields,q.yx*.117+.3,max(0.,side-3.095)).b;
#else
    float pool=.65*texture2D(fields,q*.043).g+.35*texture2D(fields,q.yx*.117+.3).b;
#endif
    // A low sun comes in under and between the crowns as well, and through
    // their thin tops: the next ones glow while the road lies in the shade.
    float low=1.-smoothstep(.1,.3,sun.y),dense=(fallCode>.0004?.42:.53)-1.15*(pool-.5)-.05*low;
#ifdef CHIOMA
    dense-=.13*low*smoothstep(.45,.95,vTree.z);
#endif
#ifdef LIEVE
    return step(dense,textureLod(spiragli,q*${(1/SPAN).toFixed(5)},max(0.,passo+log2(float(textureSize(spiragli,0).x)*${(1/SPAN).toFixed(5)}))).r);
#else
    return step(dense,texture2D(spiragli,q*${(1/SPAN).toFixed(5)}).r);
#endif
  }
  void main(){
#ifdef LIEVE
    {vec3 a=dFdx(P);passo=log2(max(1e-4,length(a-sun*dot(a,sun))));}
#endif
    if(vMode.x>4.5){
#ifdef LIEVE
      // (Where the card is empty nobody asks for the gaps in the crown: three reads of four saved on half of it. One tile of the light game's sun map took the
      // small chip 20 ms, and all of that was this line.)
      // (Firs and spruces have not dropped their needles: near the car of the full game, too, the gaps leave most of a bough. Open right through, they laid bright
      // islands on roads that lie in the closed shade of a fir wood.)
      float a=texture2D(treeline,coord,-.26).a;
      if(a<.32||(fallCode>.0004||a<.6)&&sunGap()>.5)discard;
#else
      if(texture2D(treeline,coord,-.26).a<.32+.7*sunGap())discard;
#endif
#ifdef CHIOMA
    }else if(vMode.x>1.5&&vMode.x<2.5){
#ifdef RAMI2
      if(texture2D(foglie,coord,-.4).a<(vTree.x>5.5?.24+.5*sunGap():.45+.57*sunGap()))discard;
#else
      if(texture2D(foglie,coord,-.4).a<.45+.57*sunGap())discard;
#endif
#else
    }else if(vMode.x>1.5&&vMode.x<2.5){
      vec4 fa=texture2D(foliage,coord,-.4);
      // bare deciduous crowns cast only their twigs in winter
      if(fa.a<.5+.52*sunGap()||fallCode>.0004&&(snowCover>.5||fallCode*17.7778>=7.)&&fa.b<.5&&fa.r>.2)discard;
#endif
    }else if(vMode.x>1.5&&abs(vMode.x-3.)>.21&&texture2D(botany,coord).a<.42)discard;
    gl_FragColor=vec4(1.);
  }
`
// The strong Mac's leaves have their own slope and depth again (fronda-ricca.js); for that it fetches both pictures of slopes.
const foglia=ricche&&!!real&&!!prova
// Leaf atlas of the near trees (tools/foliage.mjs): data, not colour.
// Requested once at import so it is resident before the first frame.
let leafMaps=null
// Pictures of leaves and crowns that are asked for and not there yet: the first view waits for them (warmup.js).
let attesi=0
export const inViaggio=()=>attesi
const manda=(url,ok)=>{let via=1;attesi++;const giunto=()=>{attesi-=via;via=0};return new T.TextureLoader().load(url,t=>{giunto();ok?.(t)},undefined,giunto)}
// The light game: its short tree programs (fronda.js) read no slopes of leaves and crowns. One grey point instead of 15 MB to fetch and 100 MB on the card.
const piatto=(...c)=>{const t=new T.DataTexture(new Uint8Array(c),1,1);t.needsUpdate=true;return t}
export function foliageMaps(){
  if(leafMaps)return leafMaps
  const load=name=>{
    let t
    if(typeof document==='undefined'||typeof Image==='undefined'){
      t=new T.DataTexture(new Uint8Array([128,160,0,0]),1,1)
    }else{
      t=manda('./surface/'+name)
      t.anisotropy=filtro(8,'carta')
    }
    t.colorSpace=T.NoColorSpace
    t.wrapS=t.wrapT=T.ClampToEdgeWrapping
    t.minFilter=T.LinearMipmapLinearFilter
    t.magFilter=T.LinearFilter
    t.generateMipmaps=true
    t.name='Arbor â€¢ '+name
    if(t.isDataTexture)t.needsUpdate=true
    return t
  }
  leafMaps=real?{foglie:{value:load(cartella==='surface/'?'foglie.png':'../'+cartella+'foglie.png')},foglieN:{value:lite&&prova&&!foglia?piatto(128,128,255,128):load(cartella==='surface/'?'foglie-n.png':'../'+cartella+'foglie-n.png')},...barkMaps()}:
    {foliage:{value:load('foliage.png')},foliageN:{value:load('foliage-n.png')},...barkMaps()}
  return leafMaps
}
// Scanned bark (Poly Haven CC0, public/scan/tex): one 1024Â² layer per
// species in two arrays, colour + AO and OpenGL normal + height. Each
// colour layer is normalised to a measured mean albedo so species keep
// their relative brightness under the game's light.
const barkScans=[
  ['bark_brown_02',.11],        // 0 red oak: grey ridged "ski tracks"
  ['japanese_zelkova_bark',.2],  // 1 American beech: smooth grey
  ['tree_bark_03',.17],          // 2 sugar maple: grey shaggy plates
  ['trident_maple_bark',.13],    // 3 red maple: smooth grey-brown
  ['sakura_bark',.1],            // 4 birch / aspen: horizontal lenticels
  ['bark_willow',.1],          // 5 hemlock: furrowed cinnamon-brown
  ['knotted_pine_bark',.13],     // 6 balsam fir / spruce: resin blisters
  ['pine_bark',.1],              // 7 pine plates
  ['moss_wood',.07]]             // 8 moss for bases and north faces
function random(seed){return()=>{seed=seed*16807%2147483647;return seed/2147483647}}
function barkMaps(){
  const S=typeof document==='undefined'?1:small(1024),L=barkScans.length
  // Grey until every species has arrived.
  const make=srgb=>{
    const t=new T.DataArrayTexture(new Uint8Array(L*4).fill(128),1,1,L)
    t.format=T.RGBAFormat;t.type=T.UnsignedByteType
    t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
    t.generateMipmaps=S>1;t.anisotropy=filtro(8,'corteccia');t.needsUpdate=true
    return t
  }
  const C=make(true),N=make(false)
  C.name='Arbor â€¢ scanned bark colour';N.name='Arbor â€¢ scanned bark normal'
  if(S>1&&canDevelop){
    const enc=x=>{x=Math.min(1,Math.max(0,x));return Math.round(255*(x<.0031308?x*12.92:1.055*x**(1/2.4)-.055))}
    // The workers read, level and pack each species (sviluppo-bagni.js).
    // (itch.io edition: at half size first, all of it a little later, affina.js)
    const names=barkScans.map(([id])=>'scan/tex/'+id),S0=pacco?Math.min(S,...names.map(lato)):S
    const species=([id,mean],l)=>(pacco?foglio(names[l],'cna').then(sheet=>develop('bark',{sheet,size:S0,mean})):develop('bark',{base:address('./scan/tex/'+id+'/'),size:S,mean})).catch(()=>{
      // No scans on disk (fresh clone without tools/scan-fetch.mjs): a
      // plain streaked bark of the species' albedo, flat normal.
      const colour=new Uint8Array(S*S*4),normal=new Uint8Array(S*S*4),base=enc(mean*1.3),R=random(l+1)
      for(let y=0;y<S;y++){
        const row=.75+.5*R()
        for(let x=0;x<S;x++){
          const i=(y*S+x)*4,v=Math.max(0,Math.min(255,Math.round(base*(row*.3+.7)*(.8+.4*Math.abs(Math.sin(x*.05+Math.sin(y*.01)*3))))))
          colour[i]=v;colour[i+1]=Math.round(v*.92);colour[i+2]=Math.round(v*.82);colour[i+3]=220
          normal[i]=128;normal[i+1]=128;normal[i+2]=255;normal[i+3]=128
        }
      }
      return {colour,normal}
    })
    // (each goes up as it comes, arrivi.js)
    pila(S0,S0,L,[{srgb:true},{slopes:1}]).then(su=>Promise.all(barkScans.map((b,l)=>species(b,l).then(b=>{if(su&&!su.strato(l,[b.colour,b.normal]))su=null;if(su)frei(b.colour,b.normal);return su?1:b}))).then(all=>{
      if(su)return su.fine([C,N])
      if(all.includes(1))throw Error('the bark did not go up')
      for(const [t,k] of [[C,'colour'],[N,'normal']]){
        t.dispose() // storage of the grey placeholder
        t.image={data:null,width:S0,height:S0,depth:L}
        strati(t,all.map(b=>b[k]),k==='normal'?'plain':'').needsUpdate=true
      }
    })).catch(e=>console.warn(String(e))).then(()=>{
      if(S0<S)finer(names,'cna','bark',l=>({size:S,mean:barkScans[l][1]}),[C,N],'bark arrays')
    })
  }
  return {barkC:{value:C},barkN:{value:N}}
}
if(typeof document!=='undefined')foliageMaps()
// Far-tree impostors (tools/impostors.mjs) replace the old treeline sprites
// in the plant materials once loaded; until then, or without the file, the
// old atlas stays.
let far=null
function farTrees(u){
  if(far)return far
  // (real roads: the old atlas has other cells, and with them every far crown stood there as a torn slab, seen on Dec 22 in a first picture that was faster than the
  // file. An empty point draws none.)
  far={treeline:{value:real?piatto(0,0,0,0):u.treeline?.value??null},impostors:{value:0},impostorN:{value:null}}
  if(typeof document!=='undefined'&&typeof Image!=='undefined'){
    const setup=(t,name)=>{
      t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping
      t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=filtro(4,'carta')
      t.name='Arbor â€¢ '+name
    }
    // Colour and the baked crown normal + occlusion (tools/impostors.mjs):
    // the far crowns light with the sun. Both must arrive before the switch.
    let colour=null,normal=null
    const ready=()=>{if(colour&&normal){far.treeline.value=colour;far.impostorN.value=normal;far.impostors.value=1}}
    manda(real?'./'+cartella+'chiome.png':'./surface/impostors.png',t=>{setup(t,'far impostors');colour=t;ready()})
    if(lite&&real&&prova&&!foglia)normal=piatto(128,128,255,255)
    else manda(real?'./'+cartella+'chiome-n.png':'./surface/impostors-n.png',t=>{setup(t,'far impostor normals');normal=t;ready()})
  }
  return far
}
// The crowns of the far slopes (lontano.js): its own vertex stage, the tree
// shading of the near and middle distance.
export function farWoodMaterial(u,vertexShader,extra){
  return new T.ShaderMaterial({vertexShader,side:T.DoubleSide,defines:{CHIOMA:1,FARWOOD:1,PARTE:4,...(prova?{RAMI2:1}:{})},
    uniforms:{...u,...foliageMaps(),...farTrees(u),...extra},
    fragmentShader:foglia?common+varying+frondaRiccaLontana:lite&&prova?common+varying+frondaLontana:common+varying+fallHueGLSL+`
uniform float damp;
uniform vec2 canopySample;
uniform float trapasso;
varying float fallCode;
${crownGLSL}
void main(){
  vec3 col;
  // the handover to the planted trees (lontano.js): the dots they leave open
  if(keep<.9999&&1.-fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso)>=keep)discard;
  ${chiomaFrag}
  col*=Vcolor;
  float peak=max(col.r,max(col.g,col.b)),high=max(0.,peak-.591);
  col*=(min(peak,.591)+high/(1.+high*2.85))/max(peak,.0001);
#ifndef LEGGERO
  strisceQui=quotaStrisce(P,vTree.z);
#endif
  gl_FragColor=vec4(aerial(col,P),1.);
}`})
}
export function plantMaterials(u){
  const via=prati&&ricche&&!contorni?{SEGNO:1}:{} // (the way itself, VIA:1, is off for now: with it the colour program puts some points a hair beside those of the depth program, and nobody paints them)
  // Real roads grow chioma.js crowns; the fictional one keeps its own.
  const una=rich?{UNA:1}:{} // (a strong Mac: crowns ask the sun maps with one read, light.js)
  const own=real?{CHIOMA:1,...(prova?{RAMI2:1,...(lite?{}:{FILI:1})}:{}),...(foglia?{GRANA:1}:{})}:{},natura=lite&&real&&prova?frondaLieve:natureFrag,corto=lite&&real&&prova&&typeof location!=='undefined'&&(rich?!/[?&]fondo=0/.test(location.search):/[?&]fondo=1/.test(location.search))
  u.windGust??={value:new T.Vector4(.887,.462,3.2,0)}
  // The dots of every dissolve move on by one step per driving frame (nature.js
  // wind), else the averaging over frames sees one still pattern as a grid.
  u.trapasso??=trapasso
  u.righe??={value:1440} // rows of the picture (renderer.js resize)
  u.quarti??={value:0} // 1: the depth pass gives its cover to the samples of the point (contorni.js)
  u.mirrorWood??={value:0} // riflessi.js
  const conf={vertexShader:vertex,side:T.DoubleSide,uniforms:{...u,...foliageMaps(),...farTrees(u),woodScale:{value:1},fronde,piccoli,folla,rado:{value:0},spiragli:spiragli(),soloCarte:{value:real?1:2},woodRear:{value:125},woodAnchor:{value:new T.Vector2()},woodRange:{value:new T.Vector4(17,34,53,520)},windPath:{value:new T.Vector2()}},defines:own}
  return {
    // (names: what a driver refuses is reported by name, guardia.js)
    depth:new T.ShaderMaterial({...conf,name:'trees shadow',colorWrite:false,defines:{...own,DEPTH:1,...(lite&&'CHIOMA'in own?{LIEVE:1}:{})},fragmentShader:varying+depthFrag}),
    mat:new T.ShaderMaterial({...conf,name:'trees',defines:{...own,...una},fragmentShader:common+varying+natura}),
    // Main-view trees: a depth prepass with the same alpha cut (grove-view.js)
    // lays the nearest leaf, limb and crown, so the full leaf and bark
    // shading runs once per pixel instead of once per overlapping spray.
    treePrepass:new T.ShaderMaterial({...conf,name:'trees depth',colorWrite:false,defines:{...own,PREPASS:1,...(corto?{FONDO:1}:{})},fragmentShader:common+varying+(corto?frondaFondo:natura)}),
    treeColor:new T.ShaderMaterial({...conf,name:'trees colour',defines:{...own,...via,EQUAL:1},depthWrite:false,depthFunc:T.EqualDepth,fragmentShader:common+varying+(foglia?frondaRicca:natura)}),
    // The tree line of the light game (filare.js): the same programs for cards alone. pre, color: depth first; one: cut and colour at once.
    carte:own.RAMI2&&lite?{pre:new T.ShaderMaterial({...conf,name:'carte pre',colorWrite:false,defines:{...own,CARTE:1,PREPASS:1,...(corto?{FONDO:1}:{})},fragmentShader:common+varying+(corto?frondaFondo:natura)}),
      color:new T.ShaderMaterial({...conf,name:'carte',defines:{...own,...via,...una,CARTE:1,EQUAL:1},depthWrite:false,depthFunc:T.EqualDepth,fragmentShader:common+varying+(foglia?frondaRicca:natura)}),
      one:new T.ShaderMaterial({...conf,name:'carte',defines:{...own,...via,...una,CARTE:1},fragmentShader:common+varying+(foglia?frondaRicca:natura)})}:null,
    // The same in parts (PARTE, fogliame.js): each pixel runs its own part only (spartito.js).
    treeParts:own.RAMI2&&!lite?Object.fromEntries([['foglie',1],['aghi',2],['legno',3],['carte',4],['cespugli',5]].map(([name,PARTE])=>[name,
      new T.ShaderMaterial({...conf,name,defines:{...own,EQUAL:1,PARTE},depthWrite:false,depthFunc:T.EqualDepth,fragmentShader:common+varying+natureFrag})])):own.RAMI2&&foglia?(()=>{
      // (a strong Mac: wood by one, everything that is a card by the other)
      const [legno,foglie]=[['legno',3],['foglie',1]].map(([name,PARTE])=>new T.ShaderMaterial({...conf,name,defines:{...own,...via,...(PARTE===1?una:{}),EQUAL:1,PARTE},depthWrite:false,depthFunc:T.EqualDepth,fragmentShader:common+varying+frondaRicca}))
      return {legno,foglie,aghi:foglie}})():null,
    escarpmentDepth:new T.ShaderMaterial({...conf,colorWrite:false,vertexShader:cragVertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}' }),
    crag:new T.ShaderMaterial({...conf,vertexShader:cragVertex,fragmentShader:common+varying+cliffFrag}),
    rock:new T.ShaderMaterial({...conf,defines:{ROCK:1},fragmentShader:common+varying+cliffFrag})
  }
}
