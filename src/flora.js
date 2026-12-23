// Passo • Flora: the scanned understory inside ~35 m of the eye.
// Poly Haven plant scans (fern, grasses, shrub, nettle, moss) plus root
// flares and woody debris, each split into its separate plants and placed
// on lettiera's world-space torus of slots. Every copy reads the soil
// lattice for its height, slope, rock and trunk cover, so it sits where
// the terrain allows rather than at a fixed offset from the road. Per
// instance October tints (bracken gold, straw, sumac red). Cut-outs keep
// their coverage through the mip chain; leaves light from both sides.
// Main view only (layer 7): no shadow, mirror or probe cost.
import * as T from 'three'
import {common} from './light.js'
import {soilGLSL} from './soil-view.js'
import {scanModel} from './scan.js'
import {groundGLSL,slots} from './lettiera.js'
import {altiGLSL} from './terreno.js'
import {real} from './route.js'
import {ventoGLSL} from './vento.js'

// id, habitat kind, unused, copies per m² before habitat, scale range, tint, tint amount, fade start/end (m)
// kinds: 0 forest fern, 1 open grass, 2 edge shrub, 3 trunk roots, 4 woody debris, 5 moss, 6 goldenrod/aster,
// 7 tall cured meadow grass (open ground, never within ~2.4 m of pavement: the mown strip), 8 open-edge shrub,
// 9 short sward: a continuous low turf everywhere soil shows (mown verge, meadow floor, sedge under the canopy)
const species=[
  ['fern_02',0,0,0.55,[1.4,2.3],[.62,.4,.16],.75,18,26],
  ['sward',9,0,4,[.8,1.3],[0,0,0],0,12,19],
  ['grass_medium_02',1,0,0.6,[1.3,2.2],[.66,.56,.33],.8,16,24],
  ['grass_medium_01',1,0,0.08,[1.2,2.],[.7,.58,.34],.75,16,24],
  ['shrub_02',2,0,0.015,[.7,1.1],[.62,.2,.08],.35,22,30],
  ['nettle_plant',6,0,0.06,[2.6,3.6],[.86,.66,.14],.7,16,24],
  ['dry_branches_medium_01',4,0,0.02,[.8,1.2],[0,0,0],0,14,20],
  ['bark_debris_01',4,0,0.02,[.7,1.],[0,0,0],0,12,18],
  ['moss_01',5,0,0.3,[2.,3.5],[.12,.16,.05],.25,10,16],
  ['meadow',7,0,2.6,[.85,1.3],[0,0,0],0,26,34],
  ['nettle_plant',7,0,0.1,[2.4,3.4],[1.2,.9,.18],.8,20,28],
  ['shrub_02',8,0,0.012,[1.4,2.6],[.6,.24,.09],.45,26,34],
  ...(real?[['sapling',10,0,0.24,[.75,1.25],[0,0,0],0,28,40]]:[])
]

// Split a merged scan into its plants: connected vertex components, then
// any whose ground footprints overlap merged. Each plant is recentred on
// its own foot, standing on y=0.
export function plants(src){
  const pos=src.attributes.position.array,ix=src.index.array,n=pos.length/3
  const up=new Int32Array(n)
  for(let i=0;i<n;i++)up[i]=i
  const find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i}
  for(let t=0;t<ix.length;t+=3){const a=find(ix[t]);up[find(ix[t+1])]=a;up[find(ix[t+2])]=a}
  const boxes=new Map()
  for(let i=0;i<n;i++){
    const r=find(i),x=pos[i*3],z=pos[i*3+2]
    let b=boxes.get(r)
    if(!b)boxes.set(r,b={x0:x,x1:x,z0:z,z1:z,id:r})
    b.x0=Math.min(b.x0,x);b.x1=Math.max(b.x1,x);b.z0=Math.min(b.z0,z);b.z1=Math.max(b.z1,z)
  }
  let groups=[...boxes.values()].map(b=>({...b,roots:[b.id]}))
  for(let merged=true;merged;){
    merged=false
    for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
      const a=groups[i],b=groups[j]
      if(a.x0>b.x1+.02||b.x0>a.x1+.02||a.z0>b.z1+.02||b.z0>a.z1+.02)continue
      a.x0=Math.min(a.x0,b.x0);a.x1=Math.max(a.x1,b.x1);a.z0=Math.min(a.z0,b.z0);a.z1=Math.max(a.z1,b.z1)
      a.roots.push(...b.roots);groups.splice(j,1);j--;merged=true
    }
  }
  const owner=new Map()
  groups.forEach((g,k)=>{for(const r of g.roots)owner.set(r,k)})
  const tris=groups.map(()=>[])
  for(let t=0;t<ix.length;t+=3)tris[owner.get(find(ix[t]))].push(ix[t],ix[t+1],ix[t+2])
  const total=ix.length,out=[]
  groups.forEach((g,k)=>{
    if(tris[k].length<total*.03)return
    const map=new Map(),p=[],nr=[],uv=[],id=[]
    const N=src.attributes.normal,U=src.attributes.uv
    let y0=1e9
    for(const v of tris[k])y0=Math.min(y0,pos[v*3+1])
    const cx=.5*(g.x0+g.x1),cz=.5*(g.z0+g.z1)
    for(const v of tris[k]){
      let w=map.get(v)
      if(w===undefined){
        w=map.size;map.set(v,w)
        p.push(pos[v*3]-cx,pos[v*3+1]-y0,pos[v*3+2]-cz)
        nr.push(N.getX(v),N.getY(v),N.getZ(v))
        uv.push(U.getX(v),U.getY(v))
      }
      id.push(w)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(nr,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(id)
    geo.userData.reach=.5*Math.max(g.x1-g.x0,g.z1-g.z0)
    out.push(geo)
  })
  return out
}

// What the grass of prato.js keeps cut near the camera (alpha), and where
// that map lies; empty until prato.js fills it in.
export const mown={map:{value:null},frame:{value:new T.Vector4(1e9,1e9,1,1)},fall:{value:null},leaf:{value:null},hard:{value:null},herb:{value:null},far:{value:null},wide:{value:new T.Vector4(1e9,1e9,1,1)}} // (herb: green of the grass and how much of it has died back, mapB of prato.js; far, wide: the same on its wide map)
const floraVertex=()=>groundGLSL+/*glsl*/`
attribute vec4 seed,shape;
uniform float floraTile,floraNear,floraFar,floraKind,floraReach,snowCover,clock,floraSoft,floraPart;
${real?ventoGLSL:''}
uniform vec2 floraScale;
uniform vec4 floraTint;
varying vec3 P,N;
varying vec2 vUv;
varying vec4 vTint;
varying float vHeight;
#ifdef SAPLING
attribute vec2 leaf;
varying vec2 vLeaf;
#endif
void main(){
  vec2 cell;
  vec2 w=nearest(seed.xy*floraTile,floraTile,cell);
  float h0=cellHash(cell,seed.z*37.),h1=fract(h0*9.7+shape.x),h2=fract(h0*3.3+shape.w);
  float dist=length(w-cameraPosition.xz);
  float fade=1.-smoothstep(floraNear,floraFar,dist);
  if(fade<.001){gl_Position=vec4(3.,3.,3.,1.);return;}
  // Cull the slot against the side and near planes of the view before any
  // habitat work: most of the torus lies outside a driving camera's view.
  {
    vec3 v=mat3(viewMatrix)*vec3(w.x-cameraPosition.x,0.,w.y-cameraPosition.z);
    float r=floraReach*floraScale.y+.5,p0=projectionMatrix[0][0];
    if(-v.z< -r||abs(v.x)*p0>-v.z+r*(p0+1.)){gl_Position=vec4(3.,3.,3.,1.);return;}
  }
  // Procedural grass thins its blades with distance (uv.x is a random
  // column per blade, so a hash of it drops a random subset).
  if(floraSoft>.5&&floraKind<9.5&&fract(uv.x*7.31+.13)>1.-.62*smoothstep(5.,floraFar*.8,dist)){gl_Position=vec4(3.,3.,3.,1.);return;}
  vec2 c;float v;vec4 g=relief(w,c,v);
  // Habitat from the soil lattice: trunk cover (c.x), rock (c.y), slope.
  float clump=textureLod(fields,w*.011+floraKind*.137,0.).g;
  float wet=floraKind>4.5&&floraKind<5.5?textureLod(fields,w*.023+.31,0.).a:0.;
  // Light gaps: a 25-40 m field of openings in the canopy where the
  // understory gathers, and finer patches inside them.
  bool gappy=floraKind<1.5||floraKind>6.5&&floraKind<7.5||floraKind>8.5;
  bool sward=floraKind>8.5&&floraKind<9.5,grassish=floraKind>.5&&floraKind<1.5||floraKind>6.5&&floraKind<7.5;
  vec4 gap4=gappy?textureLod(fields,w*.029+.57,0.):vec4(.5);
  float patchF=gappy?textureLod(fields,w*.083+floraKind*.071,0.).b:.5;
  vec4 cv=coverHere(w);
  // Kept land (podere.js) stays mown right to its edge, in wooded stretches too.
  float yard=keptLand(cv);
  cv.r=max(cv.r,cv.g*forest*.9*(1.-yard));cv.g*=1.-.85*forest*(1.-yard);
  float wood=forest*cv.r,lawn=cv.g;
  float gap=smoothstep(.45,.65,gap4.r+.3*(1.-wood));
  // A slow clump field partitions fern beds from grass and seed heads.
  float want;
  if(floraKind<.5)want=forest*(.2+.8*gap)*smoothstep(.42,.58,clump+.25*(patchF-.5))*(1.-smoothstep(.2,.5,lawn));
  else if(floraKind<1.5)want=(.45+.55*(1.-smoothstep(.4,.55,clump)))*mix(1.,.5*gap*smoothstep(.5,.62,patchF),wood);
  else if(floraKind<2.5)want=.5*smoothstep(.45,.6,clump)*(1.-lawn);
  else if(floraKind<4.5)want=.6*forest*smoothstep(.45,.6,clump)*(1.-smoothstep(.2,.5,lawn));
  else if(floraKind<5.5)want=forest*smoothstep(.45,.65,wet);
  else if(floraKind<6.5)want=.8*(1.-smoothstep(.3,.42,clump))*(1.-lawn)*(1.-.6*wood);
  // Open ground only: away from trunks, thinning into the woods; never on a
  // mown lawn. Uncut grass grows in stands with lower swards between.
  else if(floraKind<7.5)want=(1.-.8*wood)*(1.-lawn)*(1.-smoothstep(.15,.4,c.x))*(.35+.65*smoothstep(.3,.5,clump+.3*(patchF-.5)));
  else if(floraKind<8.5)want=(1.-.5*forest)*smoothstep(.05,.2,c.x)*(1.-smoothstep(.45,.7,c.x));
  // Sward: unbroken in the open and on the verge, sedge and grass mats in the
  // canopy gaps, bare dirt and gravel showing through in a few patches.
  // Shrub layer and saplings under the canopy (kind 10): beech and striped
  // maple whips in the light gaps, laurel in dense thickets, hemlock
  // seedlings under the conifers; thick near the road edge where the
  // light gets in, thinning into the stand and with distance.
  else if(floraKind>9.5){
    float conif=smoothstep(.55,.72,textureLod(fields,w*.013+.7,0.).b);
    want=forest*(.55+.9*gap)*(1.-smoothstep(.25,.5,c.x))*(1.-lawn);
    want*=floraPart<1.5?(1.-.7*conif)*(.4+.6*smoothstep(.35,.6,clump)):floraPart<2.5?smoothstep(.55,.68,patchF+.3*(clump-.5))*1.6:(.25+.9*conif);
    want*=1.-.6*smoothstep(12.,floraFar,dist);
    want*=1.-${altiGLSL('cameraPosition.y')};
  }
  else want=mix(1.,.55*gap*smoothstep(.4,.6,patchF+.2*clump),wood)*(1.-smoothstep(.68,.8,patchF+.4*(gap4.a-.5)))*(1.-smoothstep(.3,.55,c.x));
  ${real?.treeline?`// No fern beds, shrubs or tall hay above the tree line: low sedge only.
  want*=1.-${altiGLSL('g.x')}*(sward?.35:floraKind>2.5&&floraKind<5.5?.8:grassish?.8:1.);`:''}
  // The meadow thins out with distance instead of ending in a cut hedge.
  if(floraKind>6.5&&floraKind<7.5||sward)want*=1.-.85*smoothstep(sward?8.:10.,floraFar,dist+6.*h1);
  // No ferns, whips or stray tufts on a mown lawn or roadside strip.
  want*=1.-smoothstep(.2,.5,cutAt(w));
  if(!sward&&!grassish)want*=1.-yard;
  float s=mix(floraScale.x,floraScale.y,shape.y);
  float r=floraReach*s;
  float ok=v*step(seed.w,want)*step(c.y,floraKind>4.5&&floraKind<5.5?.7:.35);
    ok*=step(floraKind>3.5?.55:.68,g.z)*step(snowCover*(floraKind>2.5&&floraKind<5.5?.2:.75),h2);
  if(ok>.5){
    // The whole footprint must be soil: no overhang onto the shoulder.
    vec2 c1,c2;float v1,v2;
    float a0=h1*6.2832;
    vec2 e=vec2(cos(a0),sin(a0))*r;
    relief(w+e,c1,v1);relief(w-e,c2,v2);
    vec2 c3,c4;float v3,v4;
    relief(w+vec2(-e.y,e.x),c3,v3);relief(w-vec2(-e.y,e.x),c4,v4);
    // Nor over anything paved or built, drives and walks included (prato.js).
    ok*=v1*v2*v3*v4*step(hardAt(w,r),.05);
    if(floraKind>6.5&&floraKind<7.5&&ok>.5){
      // The mown strip: tall grass stops ~2.4 m short of the pavement.
      relief(w+vec2(2.4,0.),c1,v1);relief(w-vec2(2.4,0.),c2,v2);
      relief(w+vec2(0.,2.4),c3,v3);relief(w-vec2(0.,2.4),c4,v4);
      ok*=v1*v2*v3*v4;
    }
  }
  if(ok<.5){gl_Position=vec4(3.,3.,3.,1.);return;}
  float grow=smoothstep(0.,.35,fade);
  float a=(seed.z+h0)*6.2832;
  vec3 X=vec3(cos(a),0.,sin(a)),Y=vec3(0.,1.,0.);
  // Ground debris, roots and moss lie on the slope; plants stand plumb.
  if(floraKind>2.5&&floraKind<5.5)Y=normalize(mix(Y,g.yzw,.85));
  X=normalize(X-Y*dot(X,Y));
  vec3 Z=cross(X,Y);
  vec3 lp=position*s*grow;
  bool grassy=floraKind>.5&&floraKind<1.5||floraKind>6.5&&floraKind<7.5||sward;
  float mown=0.;
  if(sward){
    // Mown verge and lawns: the sward within ~1.6 m of the pavement and on
    // mapped lawns is cut short; snow leaves only the tips showing.
    vec2 c1,c2;float v1,v2;
    relief(w+vec2(1.6,0.),c1,v1);relief(w-vec2(1.6,0.),c2,v2);
    float v3,v4;
    relief(w+vec2(0.,1.6),c1,v3);relief(w-vec2(0.,1.6),c2,v4);
    mown=max(1.-v1*v2*v3*v4,smoothstep(.1,.5,lawn));
    lp.y*=mix(1.,.45,mown)*(1.-.6*snowCover);
  }
  // Stands of uneven height: no two clumps the same.
  if(grassy)lp*=vec3(mix(.8,1.2,h2),mix(.65,1.35,h1),mix(.8,1.2,fract(h0*7.3)));
  // Wind: tops sway, bases stay; gusts roll across the grass as waves.
  float sway=floraKind<2.5||floraKind>5.5?(floraKind>6.5&&floraKind<7.5?.12:sward?.3:floraKind>9.5?.012:.05):0.;
${real?`  // [vento] the air of crowns and grass, each clump a little later than the next
  if(sway>0.)lp.xz+=(ventoStalk(w,1.,grassy?.6:.2,.3*h0)*(3.6*sway)+ventoScia(w)*min(.8,6.*sway))*mat2(X.x,X.z,Z.x,Z.z)*(lp.y*lp.y);`:`  float gust=.5+.5*sin(dot(w,vec2(.23,.15))-clock*1.6+1.3*sin(dot(w,vec2(-.07,.11))+clock*.3));
  vec2 lean=vec2(.8,.6)*gust*gust*(grassy?1.6:.6);
  lp.xz+=(vec2(sin(clock*1.9+h0*6.3),cos(clock*1.4+h1*6.3))*(.5+.5*gust)+lean*mat2(X.x,X.z,Z.x,Z.z))*sway*lp.y*lp.y;`}
  float sink=floraKind>2.5&&floraKind<3.5?.12*s:.03*s;
  P=vec3(w.x,g.x-sink,w.y)+X*lp.x+Y*lp.y+Z*lp.z;
  N=normalize(X*normal.x+Y*normal.y+Z*normal.z);
  vUv=uv;
  // Per-plant October drift: some copies keep green, most turn.
  float turn=floraTint.a*mix(.45,1.15,h2);
  vTint=vec4(floraTint.rgb*mix(.8,1.2,h1),min(1.,turn));
  // Sward: late olive on the mown verge and lawns and sedge under the
  // canopy, cured straw in the open; the palette's own value is kept.
  // Under the canopy: Pennsylvania sedge cured to tan and pale olive.
  ${real?.treeline?`if(sward){float al=${altiGLSL('cameraPosition.y')};if(al>.01){vTint=vec4(mix(vec3(.62,.44,.2),vec3(.66,.56,.3),h1),.75*al);}else vTint=vec4(`:'if(sward)vTint=vec4('}mix(vec3(.56,.56,.23),${real?"vec3(.58,.5,.26)":"vec3(.4,.48,.16)"},wood)*mix(.85,1.15,h1),(.65*mown+.5*wood*(1.-mown))*mix(.6,1.,h2));${real?.treeline?'}':''}
  vHeight=clamp(position.y/max(.05,floraReach),0.,1.);
  #ifdef SAPLING
  vLeaf=leaf;
  #endif
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`

const floraFragment=soilGLSL+/*glsl*/`
uniform sampler2D floraMap,floraNormal,floraArm,floraAlpha;
uniform float floraCut,damp,floraKind,floraSoft;
varying vec3 P,N;
varying vec2 vUv;
varying vec4 vTint;
varying float vHeight;
uniform float floraPart;
#ifdef SAPLING
varying vec2 vLeaf;
#endif
void main(){
  #ifdef SAPLING
  // Leaf outlines on the cards: beech ovate with a drip tip, striped
  // maple three-lobed, laurel elliptic, hemlock a flat comb of needles.
  {
    float u=vLeaf.x,v=vLeaf.y,inside;
    if(floraPart<.5)inside=pow(sin(3.1416*pow(v,.72)),.9)*(1.-.12*abs(fract(v*9.)-.5))-abs(u);
    else if(floraPart<1.5){
      vec2 p=vec2(u*.5,v-.42);float th=atan(p.x,p.y);
      inside=.5*(.5+.5*pow(abs(cos(1.5*th)),3.))*(1.-.06*abs(sin(th*17.)))*(1.-.75*smoothstep(2.4,3.1,abs(th)))-length(p);
      if(v<.42&&abs(u)<.05)inside=.01;
    }
    else if(floraPart<2.5)inside=sin(3.1416*v)*.95-abs(u);
    else inside=(abs(fract(v*11.)-.5)<.3?1.-v*.4:.12)-abs(u);
    if(inside<0.)discard;
  }
  #endif
  if(floraCut>.5){
    // Coverage held through the mip chain: as the cut-out is filtered
    // its edge alpha drops, so scale it back up with the footprint.
    float a=texture2D(floraAlpha,vUv).r;
    vec2 d=fwidth(vUv)*2048.;
    a*=1.+.28*max(0.,log2(max(max(d.x,d.y),1.)));
    if(a<.5)discard;
  }
  vec3 view=safeNorm(cameraPosition-P);
  vec3 n=safeNorm(N);
  if(!gl_FrontFacing&&(floraSoft<.5||floraKind>9.5))n=-n;
  vec3 dp1=dFdx(P),dp2=dFdy(P);
  vec2 du1=dFdx(vUv),du2=dFdy(vUv);
  vec3 t=dp1*du2.y-dp2*du1.y,b=dp2*du1.x-dp1*du2.x;
  float inv=inversesqrt(max(1e-12,max(dot(t,t),dot(b,b))));
  vec3 nt=texture2D(floraNormal,vUv).xyz*2.-1.;
  vec3 nn=safeNorm(t*inv*nt.x+b*inv*nt.y+n*nt.z);
  vec3 arm=texture2D(floraArm,vUv).rgb;
  vec3 col=texture2D(floraMap,vUv).rgb;
  // October: re-hue toward the season keeping the scan's own value.
  float l=dot(col,vec3(.3,.59,.11));
  bool tuft=${real?"floraKind>.5&&floraKind<1.5||floraKind>6.5&&floraKind<7.5":"false"};
  col=mix(col,vTint.rgb*max(l,tuft?.13:.09)*2.3,vTint.a);
  // Procedural grass: the palette's shaded base row is near black once the
  // blade is only a hand tall; keep blades at least as bright as the soil
  // they stand in (they read as black spikes on the litter otherwise).
  if(${real?"":"false&&"}floraSoft>.5&&floraKind<9.5)col=max(col*mix(1.4,1.,sat(vHeight*1.6)),vec3(.1,.085,.05));
  col*=1.-.3*damp;
  float snow=snowCover*smoothstep(.45,.85,nn.y)*smoothstep(.2,.6,vHeight+.3);
  col=mix(col,vec3(.8,.82,.86),snow*.8);
  float sh=surfaceLight(P,nn);
  vec4 bed=groundContact(P);
  float ao=mix(1.,arm.r,.8)*mix(${real?"floraSoft>.5||tuft?.78:.5":".5"},1.,smoothstep(0.,.6,vHeight));
  float front=max(0.,dot(nn,sun)),back=max(0.,-dot(nn,sun));
  // Thin blades also take sky from the side and light through: a floor on
  // the direct term so shaded tufts stay grass-coloured, not black.
  bool blade=${real?"floraSoft>.5&&floraKind<9.5":"false"};
  vec3 light=ambientLight(nn,P)*ao*(blade?1.2:1.)+keyLight*sh*(front*.85+back*.3*float(floraCut>.5||floraKind>9.5)+(blade?.08:0.));
  vec3 lit=col*light;
  if(floraSoft>.5)lit+=keyLight*sh*col*(floraKind>9.5?.6*col*pow(sat(dot(-view,sun)),3.)*back:vec3(.08+.3*pow(sat(dot(-view,sun)),3.)));
  if(floraCut>.5){
    // Two-sided leaves: sun through the blade when the eye faces it.
    float through=pow(sat(dot(-view,sun)),3.)*.7+.15;
    lit+=keyLight*sh*col*col*2.4*through*back;
  }
  float rough=mix(arm.g,.3,damp*.8);
  lit+=keyLight*sh*pow(sat(dot(nn,safeNorm(sun+view))),mix(70.,10.,rough))*(1.-rough)*.12;
  gl_FragColor=vec4(aerial(lit,P),1.);
}`

const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
white.needsUpdate=true
const flat=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1)
flat.needsUpdate=true

// October meadow clump (the scanned grasses are lawn tufts: stretched to
// knee height they turn into a few loose blades). Forty curved, tapering
// blades in metres, ~.5-1 m tall. uv.x picks the blade's colour column of
// the palette, uv.y runs base to tip.
function rnd(seed){return ()=>(seed=(seed*16807)%2147483647)/2147483647}
// Parametric: blades, footprint radius, height range, lean; optional
// goldenrod/aster stems gone to seed (fluffy heads, palette column 15).
function meadowClump(seed=90127,blades=40,radius=.24,h0=.45,h1=.6,heads=0,segs=4,bw=1){
  const r=rnd(seed),pos=[],nor=[],uv=[],idx=[]
  const blade=(a,rad,hgt,lean,twist,w0,col,steps)=>{
    const ca=Math.cos(a),sa=Math.sin(a),fa=a+Math.PI/2+twist
    const fx=Math.cos(fa),fz=Math.sin(fa)
    const base=pos.length/3
    for(let k=0;k<=steps;k++){
      const t=k/steps,out=rad+lean*hgt*t*t,y=hgt*(t-.25*lean*t*t)
      const x=ca*out,z=sa*out,w=k===steps?0:w0*(1-.7*t)
      for(const sd of k===steps?[0]:[-1,1]){
        pos.push(x+fx*w*sd,y,z+fz*w*sd)
        // Blade faces lean up so the clump lights as a soft mass.
        const nx=-fz*.5+ca*.3,nz=fx*.5+sa*.3
        const l=Math.hypot(nx,.9,nz);nor.push(nx/l,.9/l,nz/l)
        uv.push(col,t)
      }
    }
    for(let k=0;k<steps-1;k++){const i=base+k*2;idx.push(i,i+1,i+2,i+1,i+3,i+2)}
    const i=base+(steps-1)*2;idx.push(i,i+1,i+2)
  }
  for(let b=0;b<blades;b++){
    const a=r()*Math.PI*2,rad=.03+radius*Math.sqrt(r()),hgt=h0+h1*r()*r()+.15*h1*r()
    blade(a,rad,hgt,.15+.45*r(),(r()-.5)*1.2,(.008+.008*r())*bw,r()*.86,segs)
  }
  for(let j=0;j<heads;j++){
    // Stem, then a loose plume of crossed cards at its top.
    const a=r()*Math.PI*2,rad=.02+radius*.7*Math.sqrt(r()),hgt=.7+.45*r()
    blade(a,rad,hgt,.05+.1*r(),0,.006,.82,3)
    const x0=Math.cos(a)*(rad+.06*hgt),z0=Math.sin(a)*(rad+.06*hgt)
    for(let q=0;q<2;q++){
      const ang=q/2*Math.PI+r(),ca=Math.cos(ang),sa=Math.sin(ang),w=.018+.016*r(),hh=.07+.07*r()
      const y0=hgt-.08-hh*.6,base=pos.length/3
      for(const [u,v] of [[-1,0],[1,0],[-1,1],[1,1]]){
        pos.push(x0+ca*w*u*(1-.5*v),y0+hh*v,z0+sa*w*u*(1-.5*v))
        nor.push(-sa*.4,.9,ca*.4)
        uv.push(.97,.3+.7*v)
      }
      idx.push(base,base+1,base+2,base+1,base+3,base+2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeBoundingBox()
  g.userData.reach=radius+(segs<4?.05:.2)
  return g
}
// Columns: straw and tan (most), little bluestem copper, a late olive;
// rows from the shaded base to the bleached tip. sRGB.
function meadowPalette(){
  const W=16,H=16,d=new Uint8Array(W*H*4)
  const kinds=[[[66,56,36],[150,128,84],[196,178,136]],[[66,54,34],[150,118,70],[196,170,120]],
    [[62,46,32],[132,96,64],[176,140,104]],[[52,56,30],[112,112,58],[176,164,104]],[[96,86,72],[140,128,110],[170,160,142]]]
  for(let x=0;x<W;x++){
    const k=x<7?0:x<11?1:x<14?2:x<15?3:4,c=kinds[k],v=.88+.24*((x*7919)%13)/13
    for(let y=0;y<H;y++){
      const t=y/(H-1),a=t<.5?c[0]:c[1],b=t<.5?c[1]:c[2],f=t<.5?t*2:(t-.5)*2
      for(let j=0;j<3;j++)d[(y*W+x)*4+j]=Math.min(255,(a[j]+(b[j]-a[j])*f)*v)
      d[(y*W+x)*4+3]=255
    }
  }
  const t=new T.DataTexture(d,W,H)
  t.colorSpace=T.SRGBColorSpace;t.magFilter=t.minFilter=T.LinearFilter
  t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.needsUpdate=true
  return t
}

// Understory saplings and shrubs, opaque leaf facets (no cut-outs): 0 beech
// whip holding its copper leaves in flat sprays, 1 striped maple / witch
// hazel in pale yellow, 2 mountain laurel dome (evergreen), 3 hemlock
// seedling. uv.x picks the palette column, uv.y the shade row.
function sapling(type,seed=4111+type*977){
  const r=rnd(seed),pos=[],nor=[],uv=[],idx=[],lf=[]
  const leaf=(x,y,z,ax,az,len,wid,tilt,col,row)=>{
    // A card in a plane tilted by tilt along the leaf axis (negative: the
    // blade droops); the fragment shader cuts the leaf outline from it.
    const ca=Math.cos(ax),sa=Math.sin(ax),ct=Math.cos(tilt),st=Math.sin(tilt)
    const fx=ca*ct,fy=st,fz=sa*ct,sx=-sa,sz=ca
    const base=pos.length/3
    for(const [u,v] of [[-1,0],[1,0],[-1,1],[1,1]]){pos.push(x+fx*len*v+sx*wid*u,y+fy*len*v+az*u*wid,z+fz*len*v+sz*wid*u);lf.push(u,v)}
    // normal: cross(side, forward), turned to face up
    let nx=az*fz-sz*fy,ny=sz*fx-sx*fz,nz=sx*fy-az*fx
    if(ny<0){nx=-nx;ny=-ny;nz=-nz}
    const l=Math.hypot(nx,ny+.3,nz)
    for(let k=0;k<4;k++){nor.push(nx/l,(ny+.3)/l,nz/l);uv.push(col,row)}
    idx.push(base,base+1,base+2,base+1,base+3,base+2)
  }
  const stem=(x0,y0,z0,x1,y1,z1,w)=>{
    for(const a of [0,Math.PI/2]){
      const sx=Math.cos(a)*w,sz=Math.sin(a)*w,base=pos.length/3
      pos.push(x0-sx,y0,z0-sz,x0+sx,y0,z0+sz,x1-sx*.5,y1,z1-sz*.5,x1+sx*.5,y1,z1+sz*.5)
      for(let k=0;k<4;k++){nor.push(Math.cos(a+1.57),.3,Math.sin(a+1.57));uv.push(.03,.25+.5*(k>>1));lf.push(0,.5)}
      idx.push(base,base+1,base+2,base+1,base+3,base+2)
    }
  }
  if(type===0||type===1){
    // Beech: one whip with tiered flat sprays. Witch hazel / striped maple:
    // several stems fanning from the base, leaves in loose clusters.
    const stems=type?3+Math.floor(r()*3):1
    for(let m=0;m<stems;m++){
      const H=type?.9+1.1*r():1.1+1.2*r(),lean=type?.15+.25*r():.03,la=r()*Math.PI*2
      const tx=Math.cos(la)*lean*H,tz=Math.sin(la)*lean*H
      stem(0,0,0,tx,H,tz,type?.011:.013)
      const sprays=type?5:8
      for(let b=0;b<sprays;b++){
        const t=.3+.7*(b+r()*.6)/sprays,y=H*t,a=r()*Math.PI*2,reach=(type?.3:.5)*(1.15-t)+.1
        const cx=tx*t,cz=tz*t,ex=cx+Math.cos(a)*reach,ez=cz+Math.sin(a)*reach
        stem(cx,y,cz,ex,y+.06,ez,.005)
        const n=type?16:30
        for(let k=0;k<n;k++){
          const f=.2+.8*r(),px=cx+(ex-cx)*f+(r()-.5)*.16,pz=cz+(ez-cz)*f+(r()-.5)*.16,py=y+.05*f+(r()-.5)*.1
          const col=type?(6+r()*3.9)/16:(2+r()*3.9)/16
          leaf(px,py,pz,a+(r()-.5)*2.2,(r()-.5)*.4,type?.12+.05*r():.095+.03*r(),type?.065+.025*r():.04+.012*r(),-.15-.55*r(),col,.3+.65*r())
        }
      }
    }
  }else if(type===2){
    // Laurel: a loose dome of leathery leaves on several stems.
    const H=.6+.6*r(),R=.5+.4*r()
    for(let k=0;k<5;k++){const a=r()*6.28;stem(0,0,0,Math.cos(a)*R*.5,H*.8,Math.sin(a)*R*.5,.012)}
    for(let k=0;k<260;k++){
      const a=r()*6.28,e=Math.acos(1-r()*.95),rr=R*(.7+.3*r())
      const px=Math.cos(a)*Math.sin(e)*rr,pz=Math.sin(a)*Math.sin(e)*rr,py=H*(.15+.85*Math.cos(e))
      leaf(px,py,pz,a+(r()-.5)*2,(r()-.5)*.4,.1+.035*r(),.035+.012*r(),.3*r()-.15,(10+r()*2.9)/16,.25+.7*r())
    }
  }else{
    // Hemlock seedling: tiered flat sprays, a cone.
    const H=.5+.8*r()
    stem(0,0,0,0,H,0,.01)
    for(let k=0;k<26;k++){
      const t=.15+.8*k/26,y=H*t,a=k*2.4+r()*.5,reach=.38*(1-t)+.05
      for(let q=0;q<4;q++){
        const f=(q+.5)/4
        leaf(Math.cos(a)*reach*f,y-.02*f,Math.sin(a)*reach*f,a,(r()-.5)*.3,reach*.4+.05,.035,-.12,(13+r()*2.9)/16,.3+.6*r())
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('leaf',new T.Float32BufferAttribute(lf,2))
  g.setIndex(idx)
  g.computeBoundingBox()
  const b=g.boundingBox
  g.userData.reach=Math.max(.3,.5*Math.max(b.max.x-b.min.x,b.max.z-b.min.z))
  return g
}
// Columns: 0-1 grey bark, 2-5 beech copper and russet, 6-9 striped maple
// and witch-hazel yellow, 10-12 laurel green, 13-15 hemlock. sRGB; rows
// from shaded to lit.
function saplingPalette(){
  const W=16,H=8,d=new Uint8Array(W*H*4)
  const cols=[[92,84,74],[110,98,84],[146,90,44],[162,106,56],[132,78,38],[170,122,70],
    [168,150,78],[182,166,100],[160,136,62],[150,142,84],[52,72,34],[64,86,40],[44,62,30],[40,60,36],[50,72,42],[36,54,32]]
  for(let x=0;x<W;x++)for(let y=0;y<H;y++){
    const t=.62+.6*y/(H-1)
    for(let j=0;j<3;j++)d[(y*W+x)*4+j]=Math.min(255,cols[x][j]*t)
    d[(y*W+x)*4+3]=255
  }
  const t=new T.DataTexture(d,W,H)
  t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;t.minFilter=T.LinearFilter
  t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.needsUpdate=true
  return t
}

// few: is told of every mesh, its square, how far it is drawn and how far a piece reaches (lettiera.js sparsi: only those in sight are sent)
export function scanFlora(shared,root,few=null){
  if(typeof fetch!=='function')return
  species.forEach(([id,kind,,density,scale,tint,amount,near,far],k)=>{
    // Real roads grow their grass in prato.js, which hid these: loaded and linked, never drawn.
    if(real&&/^(sward|meadow|grass_medium)/.test(id))return
    // One copy per slot within half a tile of the eye: the tile spans the fade.
    const tile=2*far+4,count=Math.round(density*tile*tile)
    const proc=id==='meadow'||id==='sward'||id==='sapling'
    const source=proc?Promise.resolve({geometry:null,material:{map:id==='sapling'?saplingPalette():meadowPalette(),normalMap:flat}}):scanModel(id)
    source.then(({geometry,material})=>{
      // Grass: only the lighter tufts (the big swards cost more than they show).
      const parts=id==='sapling'?[0,1,2,3].map(t=>sapling(t)):id==='meadow'?[meadowClump(),meadowClump(5011,46,.3,.28,.4),meadowClump(7717,34,.26,.4,.5,4)]:id==='sward'?[meadowClump(3301,110,.46,.08,.2,0,2,.75),meadowClump(4423,80,.4,.12,.26,0,3,.8)]:plants(geometry).filter(g=>kind!==1&&kind!==7||g.attributes.position.count<(kind===7?(id==='nettle_plant'?5000:1700):kind===1&&id==='grass_medium_02'?1000:4500))
      console.info('flora',id,parts.length,parts.map(g=>g.attributes.position.count).join("/"),count)
      const each=Math.max(1,Math.round(count/parts.length))
      parts.forEach((geo,j)=>{
        const mat=new T.ShaderMaterial({side:T.DoubleSide,
          uniforms:{...shared,mownMap:mown.map,mownFrame:mown.frame,hardMap:mown.hard,floraTile:{value:tile},floraNear:{value:near},floraFar:{value:far},
            floraKind:{value:kind},floraReach:{value:geo.userData.reach},
            floraScale:{value:new T.Vector2(...scale)},floraTint:{value:new T.Vector4(...tint,amount)},
            floraMap:{value:material.map||white},floraNormal:{value:material.normalMap||white},
            floraArm:{value:material.roughnessMap||material.aoMap||material.metalnessMap||white},
            floraAlpha:{value:material.alphaMap||white},floraCut:{value:material.alphaMap?1:0},floraSoft:{value:proc?1:0},floraPart:{value:j}},
          vertexShader:floraVertex(),fragmentShader:common+floraFragment,defines:id==='sapling'?{SAPLING:1}:{}})
        mat.name='Flora '+id
        const m=new T.Mesh(slots(geo,each,1009+k*31+j*7),mat)
        m.name='Flora • '+id+' '+j+(kind===7?' tall':'')
        m.frustumCulled=false
        m.layers.set(7)
        m.renderOrder=3
        root.add(m)
        few?.(m,tile,far,geo.userData.reach*scale[1]+.5)
      })
    }).catch(e=>console.warn('flora',id,String(e)))
  })
}
