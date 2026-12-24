// A continuous, low frequency copy of the actual mountain rather than
// another camera-facing skyline. Neighbouring road sections share rows.
// Only elevation is stored; the route table provides x, z and heading.
import * as T from 'three'
import {binary} from './asset.js'
import {sidePoint,LENGTH,clamp,real,realHeight,terrainHeight,otherRoad,PAVE,realCover,conifer} from './route.js'
import {common} from './light.js'
import {alpineFar} from './alpine.js'
import {fallMosaicGLSL} from './bosco.js'
import {ISOLE} from './fila.js'
import {sgombera} from './sgombero.js'
import {nur} from './frei.js'

export const pitch=10
export const lo=-1590,hi=LENGTH+1590
export const offsets=[-182,-150.5,-121,-97,-79.7,-59.7,-46.6,-32,-20.64,-11.02,-4.54,4.54,11.02,16.58,25.9,32,46.6,66,88,121,167,202,331,468]
const columns=offsets.length
const rows=1+(hi-lo)/pitch
export const total=rows*columns
const step=(columns-1)*6

// Also used on the outer edge of the detailed terrain, before dissolving
// it into the permanent surface. At this distance tree crowns, not grass
// blades, carry most of the contrast. All fields are fixed to the valley.
// Peak-autumn hardwood canopy seen from a distance: stand-sized patches of
// orange, scarlet, gold and russet, broken by dark conifer stands (more on
// the high ground) and a few hardwoods that are still turning. xz in metres.
// The tree palette itself (bosco.js fallMosaic, shared with vegetation.js):
// a crown-scale mosaic, mostly gold, orange and russet, late green and bare
// grey-brown crowns, rare scarlet; dark conifer stands on the high ground.
export const fallCanopyGLSL=fallMosaicGLSL+/*glsl*/`
vec3 fallCanopy(vec2 xz,float height,float tone){
  vec4 a=texture2D(fields,xz*.00213+vec2(.31,.17));
  vec4 b=texture2D(fields,xz*.0071+vec2(.71,.43));
  float E=height+${(real?.datum??0).toFixed(1)};
  float pine=smoothstep(.6,.68,a.b+.36*(b.a-.5)+.08*(.5-tone)+.28*smoothstep(650.,1150.,E)+.6*smoothstep(1000.,1150.,E));
  float past=clamp(.07+.36*smoothstep(700.,1000.,E)+.16*(b.g-.5),0.,.8);
  float green=clamp(.16+.44*(a.g-.5),.05,.4)*(1.-past);
  vec3 col=fallMosaic(xz,past,green,.06+.86*pine,sun);
  // distant canopy loses chroma before the haze takes it
  col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.-.3*smoothstep(500.,5000.,length(cameraPosition.xz-xz)));
  return col*.34;
}
`
// Real routes: the measured conifer share (NLCD forest type, route.js
// conifer) as a texture on the land-cover grid: r share, g 1 where known.
// Every material that includes highland calls forestUniforms(u).
let coniferTex=null
export function forestUniforms(u){
  if(!real)return u
  if(!coniferTex){
    const c=realCover,w=c?c.w:1,h=c?c.h:1,px=new Uint8Array(2*w*h)
    if(c)for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=conifer(c.x0+(i+.5)*c.step,c.z0+(j+.5)*c.step);if(q>=0){px[2*(j*w+i)]=Math.round(q*255);px[2*(j*w+i)+1]=255}}
    coniferTex=new T.DataTexture(px,w,h,T.RGFormat)
    coniferTex.minFilter=coniferTex.magFilter=T.LinearFilter;coniferTex.wrapS=coniferTex.wrapT=T.ClampToEdgeWrapping;coniferTex.generateMipmaps=false
    coniferTex.name='Conifer share';coniferTex.needsUpdate=true;nur(px);sgombera(coniferTex)
  }
  if(!u.coniferMap)u.coniferMap={value:coniferTex}
  return u
}
// Real routes: the closed forest seen from a distance is a canopy of single
// crowns. Conifer spires (~3.5 m, balsam fir and red spruce) are cones lit on
// the sun side, each casting its shadow into the gap behind; hardwood crowns
// are the bosco.js mosaic. Both resolve to their exact mean by footprint, so
// the shell carries on where the instanced trees end without a seam.
// The near hill shader is out of texture units: it takes the route mean.
let coniferMean=.5
if(realCover){let a=0,k=0;for(let j=0;j<realCover.h;j+=4)for(let i=0;i<realCover.w;i+=4){const q=conifer(realCover.x0+(i+.5)*realCover.step,realCover.z0+(j+.5)*realCover.step);if(q>=0&&(realCover.v[j*realCover.w+i]&15)===0){a+=q;k++}}if(k)coniferMean=a/k}
const realCanopyGLSL=real?/*glsl*/`
#ifndef HILL
uniform sampler2D coniferMap;
#endif
float coniferAt(vec2 xz,float fallback){
  #ifdef HILL
  return mix(fallback,${coniferMean.toFixed(3)},.75);
  #endif
  if(coverRect.w<.5)return fallback;
  vec2 t=((xz-coverRect.xy)/coverRect.z)/coverSize;
  if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)return fallback;
  #ifndef HILL
  vec2 c=textureLod(coniferMap,t,0.).rg;
  return mix(fallback,c.r/max(c.g,.004),c.g);
  #endif
  return fallback;
}
// x: albedo factor of the spire layer, y: 1 inside a crown, z: crown seed,
// w: detail weight (0 = filtered to the mean)
vec4 spires(vec2 xz,vec3 sunDir){
  vec2 g=xz*.29+(texture2D(fields,xz*.023+vec2(.17,.61)).rg-.5)*1.7;
  float w=1.-smoothstep(.3,.85,length(fwidth(g)));
  if(w<.001)return vec4(.8,0.,.5,0.);
  vec2 id=floor(g),f=fract(g)-.5;
  float r=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453),s=fract(r*53.17+.7);
  vec2 c=f-.28*(vec2(s,fract(s*7.3))-.5);
  float rad=length(c)/(.34+.16*s);
  vec2 sd=normalize(sunDir.xz+1e-4);
  float side=dot(c,sd)/max(length(c),.02);
  float low=1.-smoothstep(.05,.5,sunDir.y);
  // the cone: sun side lit, lee side in its own shade, a pale tip
  float cone=.62+.5*side*(.5+.5*low)+.25*(1.-smoothstep(0.,.25,rad));
  // the gap: open ground near the sun side, shadowed behind the crown
  float gap=mix(.5,.16,smoothstep(-.2,.6,-side));
  float inside=1.-smoothstep(.85,1.,rad);
  return vec4(mix(.8,mix(gap,cone,inside),w),inside,r,w);
}
${real.treeline?`// Above the tree line the dwarf firs stand in islands, as the wind leaves them: 0 where the first stand, 1 where the last would (lontano.js and semina.js plant by the same rule).
float isole(vec2 xz,float lod){vec4 f=textureLod(fields,xz*${ISOLE[0]}+${ISOLE[1]},lod);return 1.-smoothstep(${ISOLE[2]},${ISOLE[3]},.55*f.r+.45*f.b);}
// The open heights under snow: level steps of the bedrock and boulders look out of the cover, 0..1. a, b, c: the noises of the ground (periods 88, 20 and 3 m).
// Without them a slope above the tree line was one smooth sheet.
float spunta(vec3 p,vec4 a,vec4 b,vec4 c){
  float h=p.y*.21+2.6*a.r+1.2*b.g+.34*c.r,f=fract(h),w=min(.2,fwidth(p.y)*.21+.02);
  float fronte=smoothstep(0.,w+.05,f)*(1.-smoothstep(.12,.2+w,f+.3*(c.g-.5)-.1*(b.r-.5)));
  float qui=smoothstep(.45,.56,.5*a.b+.3*b.a+.2*c.a+.2*(fract(floor(h)*.618)-.5));
  float masso=smoothstep(.57,.67,.62*c.b+.38*b.b)*smoothstep(.42,.6,b.a);
  return max(fronte*qui,masso);
}
`:''}// Mapped canopy 0..1 at a cover sample (light.js coverAt), y in game metres.
// Whiteface: grass, lawn, "developed" and low alpine cells and the thin
// NLCD canopy of the stunted fir are closed forest below the summit cone.
float woodCover(vec4 cv,float y){
  ${real.treeline?`float E=y+${real.datum.toFixed(1)};
  // krummholz mats thin out over the summit cone, not at the line itself
  float low=(1.-smoothstep(${(real.treeline+10).toFixed(1)},${(real.treeline+120).toFixed(1)},E))*smoothstep(880.,920.,E);
  return max(cv.r,low*.8);`:'return cv.r;'}
}
float woodCover(vec4 cv,vec3 p){
  float c=woodCover(cv,p.y);
  ${real.treeline?`float k=smoothstep(${(real.treeline-90).toFixed(1)},${(real.treeline+10).toFixed(1)},p.y+${real.datum.toFixed(1)});
  if(k>.001)c=mix(c,.8*smoothstep(-.07,.07,.96*smoothstep(.05,.75,c)-isole(p.xz,log2(1.+length(p-cameraPosition)*.004))),k);`:''}
  return c;
}
vec3 realCanopy(vec2 xz,float E,float cold,float tone){
  vec4 a=texture2D(fields,xz*.00213+vec2(.31,.17));
  vec4 b=texture2D(fields,xz*.0071+vec2(.71,.43));
  float guess=smoothstep(.6,.68,a.b+.36*(b.a-.5)+.08*(.5-tone)+.28*smoothstep(650.,1150.,E+cold));
  float cf=coniferAt(xz,guess);
  // conifer stands clump within the measured share; cold, high ground is fir
  float pine=clamp(cf+.7*(a.b-.5)+.35*(b.a-.5)+.4*smoothstep(950.,1150.,E+cold),0.,1.);
  pine=smoothstep(.2,.8,pine);
  float past=clamp(.07+.36*smoothstep(700.,1000.,E)+.16*(b.g-.5),0.,.8);
  float green=clamp(.16+.44*(a.g-.5),.05,.4)*(1.-past);
  vec3 hard=fallMosaic(xz,past,green,0.,sun);
  vec4 sp=spires(xz,sun);
  // per crown: fir dark green, spruce a little bluer, dead silver snags
  float s=fract(sp.z*31.7);
  vec3 fir=mix(vec3(.1,.165,.095),vec3(.085,.14,.115),s)*.62*(.8+.4*fract(sp.z*7.1));
  float snag=step(.93,fract(sp.z*13.3))*smoothstep(900.,1150.,E);
  fir=mix(fir,vec3(.3,.29,.27)*.62,snag*sp.y*sp.w);
  float isPine=mix(pine,step(fract(sp.z*3.9),pine),sp.w);
  vec3 col=mix(hard,fir*sp.x*1.25,isPine);
  col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.-.3*smoothstep(500.,5000.,length(cameraPosition.xz-xz)));
  return col*.34;
}
`:''
// What grows between the trees of a slope: young firs and beeches, hobblebush, blueberries, ferns gone brown, from the knee to over a man's head. Smooth as it was the floor lay there
// like sand, and a thin wood on a dune. A look comes in flat, and what one sees is the first bush it meets: so it walks from cell to cell (two metres), from the eye down to the ground, and
// asks each one's bush for its outline across the look. They stand upright on every slope and at every angle; marched through as heights they lay along the hill like feathers.
// fronte: the way a steep face looks (level, length 1), so that its cells are counted up the face too; 0 on a hill that one can walk. abete: share of firs, punto: metres a pixel at that
// distance. Out: rgb its colour with the shade inside it, a how its flank stands to the sun.
export const macchiaGLSL=/*glsl*/`
vec4 macchia(vec3 p,vec3 n,vec2 fronte,float abete,float punto){
  const float CELLA=.5,ALTO=2.2;
  vec3 v=p-cameraPosition;v/=length(v);
  float lv=max(length(v.xz),.05),w=1.-smoothstep(.14,.45,punto*CELLA),fondo=max(n.y+dot(n.xz,fronte),.2);
  vec2 d=-v.xz/lv,la=vec2(-d.y,d.x),q=(p.xz-fronte*p.y)*CELLA,z=(d*max(n.y,.05)+dot(n.xz,d)*fronte)*CELLA*ALTO*lv/max(-dot(v,n),.02);
  float T=length(z);z/=max(T,1e-3);
  vec2 o=q+z*min(T,8.5),i=floor(o),sg=sign(-z),inv=1./max(abs(z),1e-4),tm=(sg*.5+.5-(o-i)*sg)*inv;
  vec4 k=vec4(0.);vec3 h=vec3(0.);float fir=0.,fin=min(T,8.5)*1.06+.35; // fin: behind it the look is in the ground; k: across the bush, height on it, its number, 1 where one stands; h: radius, height, second number
  if(w>0.)for(int j=0;j<11;j++){
    float a=hash21(i),b=fract(a*57.31),c=fract(a*113.7);vec2 r=(i+.5+.3*(vec2(b,c)-.5)-q)/CELLA;
    // its root lies on the ground, the look passes beside it at l and over it at y
    float ry=-dot(n.xz,r)/fondo;r+=fronte*ry;
    float l=-dot(r,la),y=-v.y*dot(r,d)/lv-ry,ra=.54+.34*c,ho=.55+1.05*b*b,s;
    float f=step(fract(a*31.3),.1+.4*abete),rag=.34*sin(l*15.5+a*40.)*sin(y*15.+b*40.);
    if(f>.5){ho=.9+1.3*b;ra*=.8;s=1.-y/ho-abs(l)/ra+.7*rag*(1.2-y/ho);}else{vec2 u=vec2(l/ra,(y-.4*ho)/(.6*ho));s=1.-dot(u,u)+rag;}
    if(s>0.&&y>-.12){k=vec4(l,y,a,1.);h=vec3(ra,ho,b);fir=f;break;}
    if(min(tm.x,tm.y)>fin)break;
    if(tm.x<tm.y){i.x+=sg.x;tm.x+=inv.x;}else{i.y+=sg.y;tm.y+=inv.y;}
  }
  float mip=log2(max(1.,punto*317.)),alza=sat(k.y/max(h.y,.1));
  vec2 g=k.xy+k.z*vec2(71.,33.);if(k.w<.5)g=p.xz-fronte*p.y;
  vec4 u1=textureLod(fields,g*.31,mip),u2=textureLod(fields,g*1.3,mip+2.);
  // (stands of one kind: grey twigs, copper beeches, brown fern, wine-red hobblebush, yellow birch)
  float b=fract(h.z*.45+textureLod(fields,(i+.5)*.054+.4,3.).b*1.7);
  vec3 fr=mix(vec3(.112,.088,.064),vec3(.188,.102,.036),step(.22,b));
  fr=mix(fr,vec3(.155,.092,.041),step(.5,b));fr=mix(fr,vec3(.125,.05,.034),step(.7,b));fr=mix(fr,vec3(.225,.145,.038),step(.8,b));
  fr=mix(fr,vec3(.034,.05,.024),fir)*clamp(1.+1.9*(u1.g-.5)+1.7*(u2.r-.5),.2,2.1);
  float x=clamp(k.x/max(h.x,.1),-1.,1.);
  vec3 terra=vec3(.042,.03,.019)*(.6+.8*u1.b),m=normalize(vec3(la.x,0.,la.y)*x+vec3(0.,.25+.8*alza,0.)+vec3(d.x,0.,d.y)*sqrt(1.02-x*x)+1.2*(vec3(u1.r,u1.b,u2.g)-.5));
  float lume=max(0.,dot(m,sun))*(.25+.75*alza);
  // finer than a pixel: what it comes to on the whole
  return mix(vec4(mix(vec3(.085,.06,.034),vec3(.04,.045,.027),.2+.5*abete),.3),vec4(mix(terra,fr*(.4+.65*alza),k.w),mix(.08,1.15*lume,k.w)),w);
}
`
export const highland=fallCanopyGLSL+realCanopyGLSL+(real?macchiaGLSL:'')+/*glsl*/`
uniform sampler2D groves;
uniform vec2 terrainReach;
uniform float odometer;
float gRiva=0.; // how near open water the caller's point lies (lontanoLieve), 1 at the shore
vec3 highlandColour(vec3 p,vec3 n){
  vec2 slope=${real?"p.xz*.0019":"vec2(-p.z+p.x*.362,p.y-p.x*.797)*.00186"};
  vec3 stand=texture2D(groves,slope,-.39).rgb;
  vec4 field=texture2D(fields,p.xz*.00564);
  ${real?`// world-space rock grain on the face's own plane: no stretch on any aspect
  vec3 tw3=n*n;tw3/=tw3.x+tw3.y+tw3.z;
  vec4 fold=${real?.treeline?'texture2D(schist,vec2(p.z,p.y)*.0074)*tw3.x+texture2D(schist,vec2(p.x,p.y)*.0074)*tw3.z+texture2D(schist,p.xz*.0074)*tw3.y':'texture2D(fields,vec2(p.z,p.y)*.019)*tw3.x+texture2D(fields,vec2(p.x,p.y)*.019)*tw3.z+texture2D(fields,p.xz*.019)*tw3.y'};`:
  "vec4 fold=texture2D(schist,vec2(p.z*.0074,p.y*.01+p.x*.0031));"}
  float meadow=smoothstep(.424,.816,field.r+stand.y*.135)*${real?".25":"1."};
  // Real routes: only true faces (past ~53 deg) and mapped rock go bare, in
  // slabs and slides; lontano.js leaves out its trees by the same rule;
  // the 30-45 deg Adirondack slopes are wooded to the top.
  float escarpment=${real?"smoothstep(.46,.62,1.-n.y+.3*(field.b-.5))":"smoothstep(.174,.54,1.-n.y+.207*(field.b-.5))"};
  // a cold north aspect behaves like higher ground: hemlock, spruce, bare crowns
  ${real?`#ifdef PIEDE
  vec3 pine=vec3(.21,.12,.045); // (the ground right under the trees, where no crown is painted on it: it does without the program for them)
  #else
`:''}  vec3 pine=${real?"realCanopy(p.xz,p.y+"+real.datum.toFixed(1)+",180.*max(0.,dot(n.xz,vec2("+(-Math.sin(real.rot)).toFixed(3)+","+(-Math.cos(real.rot)).toFixed(3)+"))),stand.g)":"fallCanopy(p.xz,p.y+0.,stand.g)"}*1.55;
  ${real?"#endif":""}
  pine=mix(pine,vec3(.4,.34,.19),.42*meadow);
  // Real routes: mapped land cover (light.js coverAt). Lawns, fields and
  // shores open to cured grass, bare rock and alpine slabs to stone.
  vec4 cv=coverAt(p.xz);
  ${real?'float bosco=woodCover(cv,p);':''}
  float openLand=smoothstep(.5,.95,1.-${real?"max(bosco,gRiva*(1.-min(1.,cv.g+cv.b+cv.a)))":"cv.r"})*(1.-cv.a); // (a cell half lake, half wood passed for open land: cured grass, a pale beach round every mountain lake)
  meadow=max(meadow,openLand);
  // (the map says water, yet here is land: the bank of a lake. Earth and needles; as cured grass a pale beach shone round every mountain lake)
  float secca=1.-smoothstep(.03,.22,cv.r+cv.g+cv.b+cv.a);
  pine=mix(pine,mix(mix(vec3(.42,.36,.2),vec3(.2,.25,.1),cv.g),vec3(.135,.105,.072),secca)*(.85+.3*field.g),openLand*.9);
  ${real?.treeline?`// alpine cells: bare only over the top of the mountain (the crowns hold
  // the mapped "alpine" well down the road), rock and slides stay bare
  // krummholz mats carpet the gentler alpine ground; slides and slabs are
  // the steep faces (the 50 m mesh normal is broken up so no facet shows)
  float steepRock=smoothstep(.12,.42,1.-n.y+.3*(field.b-.5)+.18*(field.a-.5));
  float rockCell=cv.a>.9?cv.a*mix(.55,1.,steepRock):cv.a*smoothstep(${(real.treeline+10).toFixed(1)},${(real.treeline+90).toFixed(1)},p.y+${real.datum.toFixed(1)})*mix(.35,1.,steepRock);
  escarpment=max(escarpment,rockCell*.9*(1.-smoothstep(.2,.55,bosco)));`:"escarpment=max(escarpment,cv.a*.9);"}
  pine*=.363+.641*stand.r+.453*stand.b+.282*field.g;
  float crowns=0.;
  float wooded=0.,abeti=0.;
  ${real?`// Real crowns stand here to 4 km (lontano.js). Between them shows the floor
  // in their shade, litter or needles, with no crowns painted on it: seen at
  // a flat angle those drew out into streaks down the mountain.
  crowns=(1.-meadow)*(1.-smoothstep(3000.,3900.,length(p-cameraPosition)));
  // (and the far bank of a lake, which the map calls water, down to the stones, and whatever is open and too steep for a hay field)
  float fratta=max(crowns,openLand*max(secca,smoothstep(.05,.15,1.-n.y)*(1.-cv.g)*(1.-cv.a)))*(1.-snowCover);vec4 mac=vec4(0.);
  vec3 vv=p-cameraPosition,ge=cross(dFdx(vv),dFdy(vv));float lv=length(vv),pu=lv*length(dFdx(vv/lv));ge*=(dot(ge,vv)>0.?-1.:1.)/max(length(ge),1e-9);
  if(fratta>.01){
    // (how the face really stands, not what its corners say: where the two differ every bush became a column)
    vec2 av=abs(ge.xz);
    #ifdef PIEDE
    mac=macchia(p,ge,vec2(0.),coniferAt(p.xz,.4),pu);
    #else
    mac=macchia(p,ge,ge.y>.6?vec2(0.):av.x>av.y?vec2(sign(ge.x),0.):vec2(0.,sign(ge.z)),coniferAt(p.xz,.4),pu);
    #endif
  }
  pine=mix(pine,mac.rgb,fratta);`:''}
  // Crown-scale stipple: lit crowns and dark gaps at tree size, faded to the
  // mean by screen footprint so it never aliases.
  vec4 tc=texture2D(fields,p.xz*.13+vec2(.21,.47));
  float tw=1.-smoothstep(.5,1.4,length(fwidth(p.xz*.13))*4.);
  pine*=mix(1.,.82+.36*smoothstep(.3,.75,tc.r+.2*(tc.a-.5)),tw*(1.-.6*meadow)${real?"*meadow":""});
  // A coarser octave of crown clumps and gaps carries the texture further.
  vec4 tg=texture2D(fields,p.xz*.031+vec2(.63,.17));
  #ifndef PIEDE
  float tw2=1.-smoothstep(.5,1.4,length(fwidth(p.xz*.031))*4.);
  pine*=mix(1.,.8+.4*smoothstep(.25,.75,tg.g+.25*(tg.b-.5)),tw2*(1.-tw)*(1.-.6*meadow)*(1.-crowns));
  #endif
  if(snowCover>.01){
    // Bare hardwood slopes: snow seen through a grey-violet twig haze,
    // with dark spruce-fir stands; meadows and ledges stay open white.
    float con=smoothstep(.56,.7,stand.g+.25*(field.g-.5));
    vec3 winter=mix(vec3(.6,.6,.64),vec3(.16,.19,.17),con*.75)*(.8+.5*stand.r+.2*field.b);
    // Individual trees: dark spruce crowns and grey twig clumps stipple the
    // snow at tree scale, fading to their mean before they can shimmer.
    float spruceDot=smoothstep(.6,.72,tc.b+.35*con-.15*meadow);
    float twig=smoothstep(.45,.6,tc.g)*(1.-meadow);
    vec3 dots=mix(mix(winter,vec3(.42,.4,.43),twig*.6),vec3(.1,.13,.11),spruceDot);
    vec3 mean=mix(winter,vec3(.36,.36,.39)*(.85+.3*stand.r),.55*(1.-meadow));
    winter=mix(mean,dots,tw);
    winter=mix(winter,vec3(.4,.43,.49),crowns);
    ${real?`// Under the closed firs of the heights (fila.js) lies their own shade: brush, young trees and stones that stick out of the snow, white only in the gaps.
    // Sunlit and white, the floor turned the whole wood into pepper on a sheet.
    abeti=crowns*smoothstep(860.,1040.,p.y+${real.datum.toFixed(1)})*smoothstep(.2,.55,bosco);
    if(abeti>.01){
      float tf=texture2D(fields,p.xz*.37+.31).g,gap=smoothstep(.4,.62,.42*tc.r+.3*tf+.28*tg.g+.05);
      winter=mix(winter,mix(vec3(.052,.066,.068),vec3(.5,.57,.68),gap),.92*abeti);
    }`:''}
    wooded=snowCover*(1.-meadow)*(.55+.3*con);
    pine=mix(pine,winter,snowCover);
  }
  // the schist strata only as a soft grain: at this scale their stripes
  // smeared into diagonal streaks down the summit face
  // (real roads: no strata at all, a slab is even and weathers in patches)
  vec3 shale=${real?'vec3(.47,.462,.45)*(.7+.35*(field.r-.5)+.7*(fold.g-.5))':'vec3(.439,.43,.421)*(.5+fold.b*.55+.35*(field.r-.5))'};
  // Empire Autumn: Adirondack ledges are dark, lichened anorthosite, and
  // trees cling to all but the sheerest faces: no pale bare peaks in fall.
  shale=mix(shale*vec3(.62,.6,.58),shale,snowCover);
  ${real?.treeline?`// ... except the summit cone, pale grey slabs
  shale=mix(shale,vec3(.45,.462,.468)*(.62+.6*fold.b+.4*(field.r-.5)),(1.-snowCover)*smoothstep(${(real.treeline-90-real.datum).toFixed(1)},${(real.treeline+40-real.datum).toFixed(1)},p.y));`:''}
  vec3 cover=mix(pine,shale,escarpment*mix(.5,1.,snowCover)*mix(1.,smoothstep(.35,.6,tc.b),.6*tw*(1.-snowCover)));
  ${real?.treeline?`// (between the islands of dwarf fir the ledges of the summit look out of the snow)
  float spun=0.;
  if(snowCover>.01){
    float alto=smoothstep(${(real.treeline-110-real.datum).toFixed(1)},${(real.treeline-real.datum).toFixed(1)},p.y)*(1.-abeti);
    if(alto>.01){spun=alto*spunta(p,texture2D(fields,p.xz*.0113+.31),texture2D(fields,p.xz*.049+vec2(.53,.19)),texture2D(fields,p.xz*.31+vec2(.11,.7)));cover=mix(cover,shale*.62,spun);}
  }`:''}
  float line=highPass(p);
  if(line>.045)cover=mix(cover,firn(fold.b,.66),snowDepth(p,n,line,fold.b,.053)*(1.-min(1.,wooded*1.55)*(1.-escarpment))${real?.treeline?'*(1.-.85*spun)':''});
  float key=sat(dot(n,sun))*(.124+.819*smoothstep(.196,.819,field.g))*(1.-.8*snowCover*abeti);
  ${real?`// (the trunks and crowns that stand there throw long shadows over it, away from the sun)
  if(fratta>.01){vec2 so=normalize(sun.xz+1e-4);float fila=texture2D(fields,vec2(dot(p.xz,so)*.0135,dot(p.xz,vec2(-so.y,so.x))*.061)).g;key=mix(key,mac.a*mix(.22,1.,smoothstep(.44,.6,fila))*smoothstep(-.12,.2,dot(n,sun)),fratta*(1.-escarpment));}`:''}
  vec3 lit=cover*(bounce*(.65+.37*n.y)+keyLight*(.084+key));
  #ifndef PIEDE
  if(rainCloud>.05&&snowCover<.01){
    ${real?`// Rain: torn stratus hangs on the wooded slopes in drifting bands. Only
    // its broad shapes: fine detail here read as streaks of snow.
    vec4 drift=textureLod(fields,p.xz*.0011+vec2(clock*.00021,0.),3.5),torn=textureLod(fields,p.xz*.0034+vec2(clock*.0005,.31),3.);
    float base=150.+130.*drift.g;
    float band=exp(-sq((p.y-base)/(44.+34.*drift.b)))*smoothstep(.25,.8,drift.r*.75+.32*torn.g);
    // (only where the crowns are lost in the slope: nearer the trees stand clear before it, and the far bank of Chapel Pond lay under them like snow)
    lit=mix(lit,mist*.9,rainCloud*.7*band*smoothstep(900.,2200.,length(p-cameraPosition)));`:`// Rain: torn stratus hangs on the wooded slopes in drifting bands.
    vec4 drift=texture2D(fields,p.xz*.0011+vec2(clock*.00021,0.));
    float base=150.+130.*drift.g;
    float band=exp(-sq((p.y-base)/(38.+30.*drift.b)))*smoothstep(.35,.7,drift.r+.25*field.a);
    lit=mix(lit,mist*1.08,rainCloud*.85*band);`}
  }
  #endif
  return lit;
}
`
const vertex=/*glsl*/`
  uniform vec2 terrainReach;
  uniform float odometer;
  varying vec3 P,N;
  varying float station;
  attribute float survey;
  void main(){
    float along=survey-odometer;
    float fade=abs(along)/(along<0.?terrainReach.y:terrainReach.x);
    vec3 p=position;
    // The overlap is buried inside the surveyed hill. At the approach
    // end, well beyond the marked road, let the last ridge meet the sea.
    float inside=smoothstep(.685,.875,fade);
    float terminal=1.-smoothstep(1340.,1585.,max(-survey,survey-24000.));
    p.y=mix(-9.,p.y-.528,inside*terminal);
    P=p;N=normal;station=abs(along);
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
  }
`
const fragment=common+alpineFar+/*glsl*/`
  uniform sampler2D schist;
  varying vec3 P,N;
  varying float station;
`+highland+/*glsl*/`
  void main(){
    if(P.y<.3)discard;
    vec3 v=P-cameraPosition;
    float dist=length(v);
    vec3 ground=highlandColour(P,normalize(N));
    float layer=smoothstep(.851,1.,dist/sight);
    float fog=1.-exp(-dist*(.00082+forest*.00197+rainCloud*.00581));
    fog+=layer*(1.-fog)*.56;
    // Empire Autumn: a far wooded ridge must not wash out to a pale,
    // snow-like peak against the sky; keep it a hazy dark-blue wood line.
    fog=min(fog,mix(.45,1.,max(.4*snowCover,rainCloud)));
    vec3 c=mix(ground,fogTint(v/dist),fog);
    float tail=${real?"0.":"smoothstep(2980.,3690.,station)"};
    if(tail>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<tail)discard;
    gl_FragColor=vec4(c,1.);
  }
`
export function crinaleMaterial(u){
  return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:forestUniforms(u),side:T.DoubleSide})
}
// (real routes have no ribbon any more; lontano.js stands on farLand, real-far.js)
export const ribbon=null
export class Crinale{
  constructor(u,elev){
    if(elev.length!==total||total>65535)throw Error('Missing mountain survey')
    const pos=new Float32Array(3*total),station=new Float32Array(total)
    const idx=new Uint16Array((rows-1)*step)
    const p=new T.Vector3()
    for(let i=0,k=0,j=0;i<rows;i++){
      const d=lo+i*pitch
      for(const x of offsets){
        sidePoint(d,x,0,p)
        pos[3*k]=p.x;pos[3*k+1]=elev[k]/32;pos[3*k+2]=p.z
        station[k]=d
        if(i>0&&k%columns){
          const a=k-columns-1
          idx[j++]=a;idx[j++]=a+1;idx[j++]=k-1
          idx[j++]=a+1;idx[j++]=k;idx[j++]=k-1
        }
        k++
      }
    }
    const geo=this.geometry=new T.BufferGeometry()
    geo.setIndex(new T.BufferAttribute(idx,1))
    geo.setAttribute('position',new T.BufferAttribute(pos,3))
    geo.setAttribute('survey',new T.BufferAttribute(station,1))
    geo.computeVertexNormals()
    const root=this.root=new T.Mesh(geo,crinaleMaterial(u))
    root.name='Crinale • distant terrain'
    root.layers.set(7)
    root.frustumCulled=false
    root.renderOrder=9
    this.reach=u.terrainReach.value
  }
  update(d,view,around){
    this.reach.set(view.ahead,view.back)
    const start=clamp(Math.floor((d+(around?-3710:.65*view.ahead)-lo)/pitch),0,rows-1)
    const end=clamp(Math.ceil((d+3710-lo)/pitch),0,rows-1)
    this.geometry.setDrawRange(start*step,(end-start)*step)
  }
}
export async function loadCrinale(u){
  // Real routes: past the loaded chunks lies the survey itself (real-far.js).
  if(real)return {root:new T.Group(),update(d,view){u.terrainReach.value.set(view.ahead,view.back)}}
  const res=await binary('./models/crinale.bin')
  if(!res.ok)throw Error('Missing ridge elevations')
  return new Crinale(u,new Int16Array(await res.arrayBuffer()))
}
