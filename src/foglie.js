// Foglie • the fallen leaves of the real roads, one kind for all ground: the
// asphalt, the windrow along its edge, verge, lawns, forest floor.
//
//  Shape. Eight outlines drawn from the plants (sugar and red maple, birch,
//  beech, red oak, aspen, chestnut oak, cherry), kept as distance to the edge in
//  one small texture, with stalk and veins: sharp at any size.
//  Place. The grass survey (prato.js) knows the ground as it is drawn and how
//  many leaves lie on every hand's breadth of it: on the road few in the wheel
//  tracks, more between them, most beyond the edge line. Leaf n of a square
//  metre is always the same leaf; it lies there where more than n do.
//  A quadtree of squares hands out how many the eye can still tell apart: the
//  same leaves near and far, so nothing pops when a square is halved.
//  Rest. The lowest point of every leaf touches the ground. It is flat, or cupped
//  and rolled as it dried; rain lays it down flat and dark. Close by a second
//  sheet under it darkens the ground it covers.
import * as T from 'three'
import {common} from './light.js'
import {real,otherRoad,landCover,PAVE,SPAN} from './route.js'
import {impronta,improntaGLSL} from './impronta.js'
import {lite,apparecchio} from './leggero.js'

// ---- outlines: right half from the stalk to the tip, length 1, [across, along] ----
const teeth=(w,p,e,k,deep)=>Array.from({length:3*k+1},(_,i)=>{const v=i/(3*k),f=v*k%1;return [w*Math.sin(Math.PI*Math.min(1,v)**p)**e*(1-deep*(i%3===0?1:1-f)),v]})
const ribs=(n,at,rise)=>w=>Array.from({length:n},(_,i)=>{const y=at+(.86-at)*i/(n-1);return [0,y,w(y+rise)*.93,y+rise,.5]})
const width=o=>y=>{for(let i=1;i<o.length;i++)if(o[i][1]>=y){const a=o[i-1],b=o[i];return a[0]+(b[0]-a[0])*(y-a[1])/Math.max(1e-6,b[1]-a[1])}return 0}
const palm=t=>()=>[[0,.1,0,.97,1],...t.map(([x,y,k=1])=>[0,.1,x*.93,.1+(y-.1)*.93,k]),[0,.45,.13,.68,.5],[0,.6,.1,.78,.5],[.2,.32,.3,.5,.5],[.2,.32,.36,.36,.5]]
const FORME=[
  // sugar maple: five lobes, round bays, few long points
  [[[0,.1],[.05,.05],[.13,.04],[.2,.09],[.3,.09],[.44,.14],[.37,.2],[.35,.26],[.26,.31],[.35,.35],[.45,.38],[.47,.46],[.55,.57],[.43,.55],[.37,.61],[.3,.56],[.2,.5],[.16,.51],[.15,.6],[.24,.74],[.15,.73],[.11,.8],[.08,.89],[0,1]],palm([[.55,.57],[.44,.14,.7]]),.1],
  // red maple: three lobes, sharp bays, toothed
  [[[0,.08],[.08,.04],[.17,.07],[.26,.13],[.31,.2],[.28,.25],[.33,.3],[.42,.37],[.43,.45],[.52,.56],[.44,.55],[.4,.61],[.34,.57],[.29,.6],[.22,.54],[.15,.55],[.16,.64],[.22,.71],[.16,.73],[.16,.79],[.1,.83],[.08,.9],[0,1]],palm([[.52,.56],[.31,.2,.7]]),.1],
  [teeth(.33,.74,.86,13,.09),ribs(8,.1,.15),0],   // birch
  [teeth(.26,.93,.9,10,.05),ribs(10,.07,.12),0],  // beech
  // red oak: bristle-tipped lobes
  [[[0,0],[.04,.05],[.1,.11],[.23,.17],[.13,.23],[.08,.28],[.17,.33],[.33,.41],[.28,.47],[.17,.47],[.09,.51],[.17,.57],[.36,.66],[.31,.71],[.18,.69],[.1,.73],[.15,.79],[.25,.87],[.14,.88],[.07,.91],[0,1]],()=>[[0,0,0,.97,1],[0,.08,.2,.17,.6],[0,.24,.3,.42,.6],[0,.45,.33,.66,.6],[0,.68,.23,.86,.5]],0],
  [Array.from({length:43},(_,i)=>{const v=i/42;return [.48*Math.sin(Math.PI*v**.8)**.66*(1-.62*Math.max(0,(v-.7)/.3)**1.3)*(1+.045*Math.cos(v*66)),v]}),ribs(6,.06,.16),0],  // aspen: nearly round, a short tip
  [Array.from({length:43},(_,i)=>{const v=i/42;return [.3*Math.sin(Math.PI*v**1.3)**.8*(1+.1*Math.cos(v*44)),v]}),ribs(11,.08,.1),0], // chestnut oak
  [teeth(.2,.9,1,18,.05),ribs(9,.08,.09),0]       // cherry
]
const TILE=128,EXT=1.4 // one tile shows 1.4 leaf lengths; the leaf stands .3 above its foot
let kept=null
export function sagome(){
  if(kept)return kept
  const W=TILE*FORME.length,data=new Uint8Array(4*W*TILE),mid=(TILE-1)/2
  // (squares of distances, and the root of the smallest: with a root for each of the four million this was a sixth of a second at every start)
  const seg=(x,y,a,b,c,d)=>{const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1))),p=x-a-t*u,q=y-b-t*v;return p*p+q*q}
  FORME.forEach(([o,vv,foot],k)=>{
    const veins=vv(width(o));if(k>1&&k!==4)veins.push([0,0,0,.97,1])
    const n=o.length,ox=Float64Array.from(o,p=>p[0]),oy=Float64Array.from(o,p=>p[1])
    for(let j=0;j<TILE;j++)for(let i=0;i<=mid+.5;i++){
      const x=Math.abs(i-mid)/TILE*EXT,y=(j+.5)/TILE*EXT-.3
      let d=1e9,inside=false
      for(let q=1;q<n;q++){const a=ox[q-1],b=oy[q-1],c=ox[q],e=oy[q];d=Math.min(d,seg(x,y,a,b,c,e));if((b>y)!==(e>y)&&x<a+(c-a)*(y-b)/(e-b))inside=!inside}
      let s=inside?Math.sqrt(d):-Math.sqrt(d)
      s=Math.max(s,.0125-Math.sqrt(seg(x,y,0,foot+.03,0,-.25)))
      let g=0;for(const [a,b,c,e,w] of veins){const h=seg(x,y,a,b,c,e)/(.008+.006*w)**2;if(h<16)g=Math.max(g,w*Math.exp(-h))}
      for(const ii of [i,TILE-1-i]){const p=4*(j*W+k*TILE+ii);data[p]=Math.max(0,Math.min(255,Math.round(127.5+s*4*255)));data[p+1]=Math.round(255*g);data[p+2]=inside?255:0;data[p+3]=255}
    }
  })
  const t=kept=new T.DataTexture(data,W,TILE,T.RGBAFormat);t.name='Leaf outlines';t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
  return t
}

// Full width by length, for leaves.js. (The vertex shader below has the halves.)
export const LARGHE=[1.14,1.08,.68,.54,.74,.96,.68,.42]

// ---- which leaves ----
// Share of each outline along a road, in the order above.
const MIX={
  ny86:[.32,.2,.24,.13,0,.09,0,.02],ny73:[.26,.18,.3,.12,0,.12,0,.02],whiteface:[.18,.2,.42,.08,0,.1,0,.02],
  ny9n:[.27,.21,.2,.11,.12,.05,.01,.03],ny23a:[.29,.21,.19,.15,.1,.02,.02,.02],ny218:[.14,.23,.09,.09,.24,.02,.16,.03]}
const mix_=MIX[real?.id]||MIX.ny86,upTo=mix_.map((_,i)=>mix_.slice(0,i+1).reduce((a,b)=>a+b,0))
const f=x=>x.toFixed(4)
// Metres above the sea at height 0 of the game, for the one road that climbs out of the woods.
const ALTO=real?.treeline?real.datum:0

// ---- squares ----
const M=160,N=64 // leaves per square metre where they lie thickest; leaves per slice
// Side of a square, vertex columns and rows of a leaf in it, most slices.
// (The light game of a strong Mac, tappeto.js: close by only, two kinds of squares, three draws. Farther off the pictures of the ground have the leaves in them.)
const LODS=lite?[[2,apparecchio.fine<1?2:3,3,900],[4,2,2,1500]]:[[1,5,4,900],[2,3,2,1700],[4,2,2,2600],[8,2,2,1300]],SPLIT=lite?[0,9.5]:[0,7.5,17,42],FAR=lite?50:100
const VIA=[17,27,34,50] // there: from where to where the last ones go, on the ground and on the road
// (up to PIENO metres all of them, from there on ever fewer and a little larger ones; the dark under them ends at BUIO)
const PIENO=lite?8:10,BUIO=9,share=r=>r<PIENO?1:Math.pow(PIENO/r,1.5)

function sliceGeometry(cols,rows){
  const idx=[],vpb=cols*rows
  for(let b=0;b<N;b++)for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){const a=b*vpb+j*cols+i;idx.push(a,a+1,a+cols,a+1,a+cols+1,a+cols)}
  const g=new T.InstancedBufferGeometry();g.setIndex(idx);g.boundingSphere=new T.Sphere(new T.Vector3(),1e9)
  return g
}
const vertex=(cols,rows,shadow)=>common+improntaGLSL+/*glsl*/`
uniform vec4 impronta[14];
attribute vec4 tile; // corner of the square x, z, its side, number of the slice
uniform sampler2D capN,capF,mapAN,mapAF,leafN,leafF,maskN;
uniform vec4 frame,frameF,erbaView;
uniform float damp,rain;
uniform vec4 windGust;
varying vec3 vP,vN,vRho,vAmb;
varying vec4 vQ,vI;
varying vec2 vS;
uvec3 pcg3(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return v;
}
vec3 u01(uvec3 h){return vec3(h)*(1./4294967296.);}
void cull(){gl_Position=vec4(3.,3.,3.,1.);vP=vN=vRho=vAmb=vec3(0.);vQ=vI=vec4(0.);vS=vec2(0.);}
const float ASP[8]=float[8](.57,.54,.34,.27,.37,.48,.34,.21);
const float LEN[8]=float[8](.105,.08,.064,.088,.14,.052,.135,.075);
const float UPTO[8]=float[8](${upTo.map(f).join(',')});
void main(){
  int v=gl_VertexID,b=v/${cols*rows},k=v-b*${cols*rows};
  int S=int(tile.z+.5),cells=S*S,per=${N}/cells,c=b/per,m=b-c*per+per*int(tile.w+.5);
  ivec2 at=ivec2(floor(tile.xy+.5))+ivec2(c-(c/S)*S,c/S);
  uvec3 hs=pcg3(uvec3(uint(at.x+32768),uint(at.y+32768),uint(m)+7717u));
  vec3 r0=u01(hs);
  vec2 root=vec2(at)+r0.xy;
  float rank=(float(m)+r0.z)/${f(M)},dist=length(root-cameraPosition.xz);
  float part=dist<${PIENO}.?1.:pow(${PIENO}./dist,1.5);
  if(rank>=part*${lite?'.75':'1.6'}){cull();return;} // (above 1 only in the woods; on a strong Mac never more than .75, the belt painted under them fills the rest)
  // The ground and what lies on it, near map or far map.
  vec2 uv=vec2(root.x-frame.x,frame.y-root.y)*frame.z+.5,fu=vec2(root.x-frameF.x,frameF.y-root.y)*frameF.z+.5;
  bool close=max(abs(uv.x-.5),abs(uv.y-.5))<.495;
  if(!close&&max(abs(fu.x-.5),abs(fu.y-.5))>.49){cull();return;}
  vec4 G=close?texelFetch(capN,ivec2(uv*frame.w),0):texelFetch(capF,ivec2(fu*frameF.w),0);
  vec4 A=close?textureLod(mapAN,uv,0.):textureLod(mapAF,fu,0.);
  bool road=G.g<1.;
  if(road&&G.r==0.){cull();return;}
  ${lite?`part*=1.-(road?smoothstep(${VIA[2]}.,${VIA[3]}.,dist):smoothstep(${VIA[0]}.,${VIA[1]}.,dist));
  if(rank>=part*.75){cull();return;}`:''}
  float lat=floor(G.g)/32.;
  float code=floor((G.a+2.)*.25),rock=road?0.:mod(code,16.)/15.;
  // (bare stone sheds them where it leans; on a level slab they lie as on any ground)
  vec2 tilt=road?vec2(0.):vec2(G.b-8.*floor((G.b+4.)*.125),G.a-4.*code);float level=sqrt(max(0.,1.-dot(tilt,tilt)));
  float lies=road?A.a*A.a*mix(1.,.22+2.3*smoothstep(.45,.6,.55*textureLod(fields,root*.37+.19,0.).r+.45*textureLod(fields,root*1.27+.57,0.).g),smoothstep(3.2,4.1,abs(G.b))):A.a*(1.-.93*smoothstep(.25,.6,rock)*smoothstep(.985,.93,level))*mix(.36,.95,1.-smoothstep(${f(PAVE+.15)},${f(PAVE+1.1)},lat));
  ${lite?`if(road)lies*=mix(.33,1.,smoothstep(2.9,3.7,abs(G.b))); // (between the lines the cars have blown most of them away)
  // What the cars blow off the road and the wind off the wood catches where the grass begins: a drift along the edge, torn, thin over long stretches and thick again.
  float bordo=road?abs(G.b):lat;bordo=smoothstep(${f(PAVE-.8)},${f(PAVE-.15)},bordo)*(1.-smoothstep(${f(PAVE+.3)},${f(PAVE+1.)},bordo));
  if(bordo>0.)lies=max(lies,bordo*1.*smoothstep(.06,.27,A.a)*(1.-.93*smoothstep(.25,.6,rock))*smoothstep(road?.3:.34,road?.43:.5,.55*textureLod(fields,root*.027+.41,0.).g+.45*textureLod(fields,root*.23+.77,0.).r));`:''}
  float litter=0.;
  if(!road){
    // The floor of a wood is covered; wind sweeps it thin here and piles it up there, over metres and over hands.
    litter=smoothstep(.3,.8,fract(G.g))*(1.-smoothstep(.3,.8,rock));
    float drift=.42*textureLod(fields,root*.043+.17,0.).r+.33*textureLod(fields,root*.31+.53,0.).g+.25*textureLod(fields,root*1.13+.29,0.).b;
    lies=max(lies,litter*(.3+1.3*smoothstep(.36,.6,drift)));
    // They keep to slopes below some 35 degrees; above that, and on bare stone, only a crease or the foot of a slab holds them.
    float hold=smoothstep(.77,.88,level);
    if(close&&dist<26.&&(rock>.2||hold<.9)){
      float e=.3*frame.z,y0=textureLod(capN,uv,0.).r;
      float dent=.25*(textureLod(capN,uv+vec2(e,0.),0.).r+textureLod(capN,uv-vec2(e,0.),0.).r+textureLod(capN,uv+vec2(0.,e),0.).r+textureLod(capN,uv-vec2(0.,e),0.).r)-y0;
      lies=max(lies*hold,.9*smoothstep(.015,.06,dent)*step(.6,level)*max(A.a,litter));
    }else lies*=hold;
    // Against the foot of a wall or a boulder the wind leaves them in a drift.
    if(close&&dist<34.&&rock>.1&&level>.9){
      vec2 e=vec2(.75*frame.z,0.);float y0=textureLod(capN,uv,0.).r,su=max(max(textureLod(capN,uv+e,0.).r,textureLod(capN,uv-e,0.).r),max(textureLod(capN,uv+e.yx,0.).r,textureLod(capN,uv-e.yx,0.).r))-y0;
      lies=max(lies,smoothstep(.35,.9,su)*smoothstep(.05,.35,A.a)*(.45+1.3*smoothstep(.4,.62,drift)));
    }
  }
  ${ALTO?`// Broad leaves end where their trees end: from 1,000 m up only those of the paper birch lie here, from 1,200 m on none.
  float quota=G.r+${f(ALTO)};lies*=1.-.985*smoothstep(1090.,1215.,quota+30.*(r0.x-.5));`:''}
  // On fresh snow lie only those that came down since: some four on a square metre under the maples, one on a lawn, hardly any on the road.
  lies*=1.-(road?.985:.972)*smoothstep(.1,.5,snowCover);
  float want=${lite?'min(lies,.75)':'lies'}*part;
  if(rank>=want){cull();return;}
  float y=close?textureLod(capN,uv,0.).r:textureLod(capF,fu,0.).r;
  vec3 g=vec3(0.,1.,0.);
  if(close){
    vec4 mk=textureLod(maskN,uv,0.);
    if(!road&&max(mk.r,max(mk.g,mk.b))>.12){cull();return;}
    if(dist<24.){
      float e=.14*frame.z,hx=textureLod(capN,uv+vec2(e,0.),0.).r-textureLod(capN,uv-vec2(e,0.),0.).r,hz=textureLod(capN,uv-vec2(0.,e),0.).r-textureLod(capN,uv+vec2(0.,e),0.).r;
      if(abs(hx)+abs(hz)<.6)g=normalize(vec3(-hx,.28,-hz));
      if(g.y<.8&&rank>want*(g.y-.62)*5.5){cull();return;} // they slide off a steep bank
    }
  }
  vec3 r1=u01(pcg3(hs.yzx)),r2=u01(pcg3(hs.zxy^uvec3(0x9e3779b9u)));
  // Thinned by the distance they shrink away one by one; close by all have their size.
  float grow=mix(smoothstep(0.,.22,1.-rank/want),1.,smoothstep(15.,8.,dist));
  // Kind: stands of one tree or another, under a single crown its own.
  vec4 n48=textureLod(fields,root*.021+.71,0.),carpet=close?textureLod(leafN,uv,0.):textureLod(leafF,fu,0.);
  float pick=fract(r1.x*.62+1.4*n48.r+.3*n48.b);int kind=0;
  for(int i=0;i<7;i++)if(pick>UPTO[i])kind=i+1;
  ${ALTO?'bool betulla=r0.y<smoothstep(840.,1010.,quota);if(betulla)kind=2;':''}
  vec3 a0,b0,c0;
  if(kind==0){a0=vec3(.5,.21,.035);b0=vec3(.53,.34,.055);c0=vec3(.4,.09,.03);}
  else if(kind==1){a0=vec3(.31,.04,.025);b0=vec3(.4,.09,.03);c0=vec3(.48,.24,.05);}
  else if(kind==2){a0=vec3(.5,.36,.07);b0=vec3(.45,.3,.06);c0=vec3(.38,.29,.1);}
  else if(kind==3){a0=vec3(.34,.19,.075);b0=vec3(.4,.25,.09);c0=vec3(.27,.145,.065);}
  else if(kind==4){a0=vec3(.22,.1,.045);b0=vec3(.29,.1,.042);c0=vec3(.26,.155,.075);}
  else if(kind==5){a0=vec3(.5,.38,.075);b0=vec3(.44,.32,.065);c0=vec3(.38,.27,.075);}
  else if(kind==6){a0=vec3(.3,.2,.085);b0=vec3(.33,.19,.07);c0=vec3(.25,.145,.065);}
  else{a0=vec3(.47,.29,.065);b0=vec3(.34,.11,.035);c0=vec3(.38,.26,.085);}
  vec3 rho=r1.y<.45?a0:r1.y<.8?b0:c0;
  if(${ALTO?'!betulla&&':''}carpet.a>.05&&r2.x<.2+.6*carpet.a){
    rho=carpet.rgb/carpet.a;
    kind=rho.r>4.*rho.g?1:rho.g>.62*rho.r?(r1.x<.7?2:5):r1.x<.8?0:3;
  }
  // A week later half of them are brown, and all are past their best.
  // (On the road lie more of today's: wheels grind the old ones to crumbs.)
  float oggi=road?.64:.52,cured=step(oggi,r2.y),age=cured>.5?(r2.y-oggi)/(1.-oggi):r2.y/oggi;
  float stale=fract(r2.z*7.3);
  // Oak dries to russet, beech to copper, red maple to the colour of wine.
  vec3 secca=mix(vec3(.112,.064,.032),vec3(.275,.184,.1),stale*sqrt(stale))*mix(vec3(1.),vec3(1.12,.9,.74),fract(r2.x*13.1))*(kind==4||kind==6?vec3(1.1,.8,.66):kind==3?vec3(1.2,.96,.78):kind==1?vec3(1.12,.74,.66):vec3(1.));
  rho=mix(rho*mix(road?.66:.55,1.,r2.z),secca,cured);
  rho=mix(vec3(dot(rho,vec3(.35,.5,.15))),rho,road?.95:.86);
  // One of today's in six came down half green.
  float verde=cured<.5&&kind!=3&&kind!=4&&kind!=6?step(fract(r1.z*13.3),.14):0.;
  // --- lie of the leaf
  float L=LEN[kind]*mix(.68,1.28,r1.z)*grow*min(1.4,pow(part,-.2)),W=L*ASP[kind];
  float wet=max(damp,rain),soft=1.-(fract(r1.z*9.7)<.2?.5:.9)*wet; // (rain lays them flat, one in five not quite)
  // Most lie nearly flat; the brown ones have rolled up. (On the asphalt cars have pressed them down:
  // with rims a hand's breadth high and the shadow beside them they seemed to hover.)
  float roll=(cured>.5||kind==4||kind==6?mix(.2,1.1,fract(r1.y*5.7)):mix(.06,.6,sq(fract(r1.y*5.7))))*soft*(road?.8:1.);
  float cup=roll*(fract(r1.x*9.1)<.6?.62:-.45),tip=roll*(fract(r1.y*11.3)<.65?.42:-.3);
  float X=float(k%${cols})*${f(2/(cols-1))}-1.,Y=float(k/${cols})/${f(rows-1)};
  float w=mix(${rows>2?'-.24':'-.02'},1.03,Y),q=(w-.45)/.6;
  float ax=abs(X),h=W*(cup>0.?cup*ax*ax:-cup*(1.-ax*ax))+L*.4*(tip>0.?tip*q*q:-tip*(1.-q*q));
  // No leaf dries evenly: one lobe at the tip and the one across from it at the foot stand higher.
  float torto=roll*(r0.x-.5)*1.7,lobo=max(0.,X*q*sign(torto));h+=W*abs(torto)*lobo;
  vec3 n=normalize(vec3(-2.*cup*X-(lobo>0.?torto*q:0.),1.,-1.33*tip*q-(lobo>0.?torto*X*W/(.6*L):0.)));
  ${cols*rows<=6?`// Few points: what stands up is a slanted sheet, its far side high.
  {vec2 to=normalize(cameraPosition.xz-root);float an=(r1.x+r2.y)*6.2832;float up=dot(vec2(-sin(an),cos(an)),to)<0.?Y:1.-Y;
   float rise=L*(.05+.42*roll);h=mix(h,rise*up,${cols===2?'1.':'.35'});}`:''}
  // Close turf carries them, askew between the tips; through thin or long grass they fall down to the ground.
  float high=A.g*1.6,grass=road?0.:smoothstep(.42,.8,A.r)*(1.-smoothstep(.2,.5,rock))*step(fract(r0.z*29.3),mix(1.,.45,smoothstep(.12,.45,high)));
  // Leaves on leaves: they lie askew on one another, the lower ones in the dark.
  litter*=1.-grass;
  float askew=(r2.x-.5)*mix(mix(.24,.85,litter),.8,grass)*soft,lean=(r2.z-.5)*mix(mix(.24,.85,litter),.8,grass)*soft;
  if(road){askew*=.35;lean*=.35;}
  // A gust gets under the loose ones that have rolled up: an edge lifts and beats (windGust.w: the gust at the car, vento.js)
  float beat=windGust.w*soft*step(fract(r1.z*21.7),.4)*smoothstep(.12,.5,roll)*(road?.7:1.);
  if(beat>.02){float f=floor((2.2+2.6*r0.z)*2048.)*(6.2831853/2048.)*clock+r1.y*40.;askew+=beat*(.28+.3*sin(f)+.14*sin(f*1.5+r1.x*20.));lean+=beat*.22*sin(f*.5+r2.x*30.);}
  h+=abs(askew)*W+abs(lean)*L*.5;
  vec3 p=vec3(X*W*1.04,h,(w-.45)*L);
  p.y+=askew*p.x+lean*p.z;n=normalize(n-vec3(askew,0.,lean));
  float an=(r1.x+r2.y)*6.2832,ca=cos(an),sa=sin(an);
  vec3 t1=normalize(vec3(ca,0.,sa)-g*dot(vec3(ca,0.,sa),g)),t2=cross(g,t1);
  float up=.0025+.006*r2.z*(road?.4:1.)+grass*min(high*.5,.03)*r0.z+litter*.012*r0.z*r0.z;
  ${shadow?`// The dark under it, flat on the ground: the shadow of the sun, every point of it thrown as far as the leaf stands high there, and close under the leaf the
  // dark between it and the road, which it keeps under clouds and trees as well. The fragment asks for both; the sheet has room for them.
  if(L<.02){cull();return;}
  shadeLite=true;float sole=(1.-rainCloud)*staticShadow(vec3(root.x,y+.03,root.y));
  vec2 giu=-vec2(dot(t1,sun),dot(t2,sun))/max(.3,sun.y);float alto=W*(abs(cup)+abs(torto))+L*.4*abs(tip)+2.*abs(askew)*W+abs(lean)*L+up;
  vN=vec3(cup,tip,torto);vRho=vec3(askew,lean,up+abs(askew)*W+abs(lean)*L*.5);
  vec3 sh=vec3(0.);vec2 lato=vec2(X*(W*1.15+.5*abs(giu.x)*alto)+.5*giu.x*alto,(Y*2.-1.)*(L*.62+.5*abs(giu.y)*alto)-.06*L+.5*giu.y*alto);
  p=vec3(lato.x,0.,lato.y);up=.0015;h=0.;`:'vec3 sh=vec3(0.);'}
  vec3 P=vec3(root.x,y,root.y)+t1*p.x+g*(p.y+up)+t2*p.z+sh;
  ${shadow?'vP=vec3(lato,W);':'vN=normalize(t1*n.x+g*n.y+t2*n.z);vP=P;'}
  shadeLite=true;
  // Under the car and close beside it the sky is gone (impronta.js), for a leaf as for the road it lies on:
  // without this they shone like lamps in the black behind the bumper.
  float cielo=1.,gap=9.;vec3 qui=P-playerPos;
  if(dot(qui,qui)<30.){asse=impronta[7];cielo=sottoscocca(vec2(dot(qui.xz,vec2(-playerDir.z,playerDir.x)),dot(qui.xz,playerDir.xz)),impronta[0],gap);}
  float key=${shadow?'1.':'staticShadow(P+g*.03)*mix(cielo,1.,smoothstep(-.05,.3,gap))'};
  // Leaf on leaf, and the deep between the blades.
  float dim=mix(1.,.72,sat(lies*1.4)*step(.5,fract(r0.z*13.7)))*mix(1.,mix(.45,1.,r0.z),max(litter*.9,grass*smoothstep(.05,.25,high)));
  ${shadow?'vAmb=vec3(L,float(kind),sole);vS=-giu;':`vAmb=ambientLight(normalize(vN+vec3(0.,.6,0.)),P)*dim*cielo*(1.-roll*mix(.5,.12,cup>0.?ax:1.-ax));
  vRho=rho*(1.-${lite?'.64':'.56'}*wet);vS=vec2(dot(t1,sun),dot(t2,sun))/max(.35,sun.y);`}
  vQ=vec4((float(kind)+.5+X*(ASP[kind]*1.04)/${f(EXT)})/8.,(w+.3)/${f(EXT)},key*mix(1.,dim,.5),erbaView.x*dist/max(.004,L));
  vI=vec4(r2.xy*7.,age+2.*cured+4.*verde,${shadow?'(1.-smoothstep('+(lite?'5.5,'+BUIO+'.':'9.,16.')+',dist))*(road?1.:mix(.9,.7,grass))*grow':'wet'});
  // A hair toward the eye along its own ray: the map of the ground is a copy.
  vec3 eye=P-cameraPosition;float d=length(eye);
  eye*=1.-min(.3,(${shadow?'.004+.0008':'.012+.0018'}*d)/max(d,.01));
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*eye,1.);
}`
// q: across and along from the middle of the leaf, in its lengths
const strappo=/*glsl*/`
bool manca(vec2 q,float seme,float orlo){
  float s=fract(floor(seme*64.+.5)*.6180340);if(s>.14)return false;
  float a=s*287.;return dot(q,vec2(cos(a),sin(a)))>.1+s+.13*(orlo-.5);
}`
const fragment=common+strappo+/*glsl*/`
uniform sampler2D sagome;
varying vec3 vP,vN,vRho,vAmb;
varying vec4 vQ,vI;
varying vec2 vS;
void main(){
  vec4 a=texture2D(sagome,vQ.xy);
  float e=a.r-.5,near=1.-smoothstep(.02,.14,vQ.w);
  if(e<-.12*smoothstep(.1,.5,vQ.w))discard;
  vec3 V=safeNorm(cameraPosition-vP),n=safeNorm(vN);
  // (Looked at along the ground nearly every leaf that leans away shows its underside. Farther off
  // that is decided by a hair, so there the leaf keeps its upper side.)
  float side=dot(n,V)<-.6*smoothstep(.012,.06,vQ.w)?-1.:1.;n*=side;
  float stato=floor(vI.z*.5+.01),cured=stato==1.?1.:0.,age=vI.z-2.*stato,wet=vI.w; // today's, dried, half green
  vec4 t=texture2D(fields,vQ.xy*vec2(.42,.05)+vI.xy),s=texture2D(fields,vQ.xy*vec2(2.1,.26)+vI.yx);
  // Old ones are frayed, bites taken out of the margin.
  if(e<(cured*.26+.07)*smoothstep(.56,.68,t.a+.12*(s.r-.5))*near)discard;
  if(manca(vec2(fract(vQ.x*8.)-.5,vQ.y-.536)*${f(EXT)},vI.y,.6*t.a+.4*s.r))discard;
  vec3 rho=vRho*(.5+t.r)*(.8+.42*s.b);
  // It browns from the margin and in blotches, tar spots on some.
  float rot=smoothstep(.62-.3*age,.78-.3*age,t.g+.5*smoothstep(.09,0.,e)*(1.-cured));
  rho=mix(rho,vec3(.17,.09,.042)*(1.-.4*wet),rot*(.75-.45*cured));
  // Half green: along the veins and at the foot it has not turned yet.
  if(stato>1.5)rho=mix(rho,vec3(.098,.122,.034)*(.7+.6*t.b)*(1.-.5*wet),smoothstep(-.07,.28,.9*min(e,.18)+.34*a.g-.42*(vQ.y-.536)+.9*(t.g-.5)+.35*(s.g-.5))); // (with an even rim of yellow all round they had a drawn outline)
  // Maples glow deepest at the points of their lobes.
  else if(vQ.x<.25)rho*=mix(vec3(1.),vec3(1.02,.66,.6),(1.-cured)*fract(vI.y*2.3)*smoothstep(.2,.03,e+.12*(s.r-.5)));
  // Tar spots on every sixth maple leaf, round and as large as a lentil.
  if(vQ.x<.25&&fract(vI.x*3.7)<.17){vec2 q=vec2(vQ.x*8.,vQ.y)*6.,c=floor(q);float w=fract(sin(dot(c+floor(vI.xy*8.+.5),vec2(12.9898,78.233)))*43758.5453);
    rho*=1.-.8*step(.62,w)*near*(1.-smoothstep(.1,.2,length(q-c-.5-.24*vec2(cos(w*90.),sin(w*90.)))));}
  rho=max(vec3(0.),mix(vec3(dot(rho,vec3(.3,.59,.11))),rho,1.+.3*wet)); // wet they are deeper in colour, not only darker
  // Veins pale in today's, tan in the dried ones; at arm's length the fine net between them as well.
  rho=mix(rho,cured>.5?rho*1.45+.012:rho*vec3(1.2,1.5,1.5)+vec3(.05,.045,.012)*(1.-.6*wet),a.g*near*(side>0.?.42:.6));
  float vicino=1.-smoothstep(.006,.02,vQ.w);
  if(vicino>0.){float rete=abs(textureLod(fields,vQ.xy*vec2(9.6,1.2)+vI.xy,0.).r-.5);rho*=1.+vicino*(.2*(1.-smoothstep(.0,.05,rete))-.07);}
  if(side<0.)rho=mix(rho,vec3(dot(rho,vec3(.4,.5,.1)))*vec3(1.08,.9,.62)+.01,.45*(1.-.6*wet));
  n=safeNorm(n+vec3(.5,.35,.5)*(s.rgb-.5)*near);
  float nl=dot(n,sun);
  // Between the veins the blade is quilted: the flank towards the sun is lighter.
  float quilt=near>.05?(a.g-texture2D(sagome,vQ.xy+clamp(vS,-1.6,1.6)*vec2(.0021,.017)).g)*near*side*(1.-.6*wet):0.;
  vec3 kl=keyLight*vQ.z;
  // The underside gets its light from the ground and through the blade: a little darker, never black.
  vec3 col=rho*(vAmb*(.62+.45*abs(n.y))*(side>0.?1.:.84)*(1.+.22*quilt)+kl*sat(nl+.32*quilt))+kl*rho*(.42+rho)*sat(-nl)*.9;
  // Dry it has a dull wax, wet a film that mirrors the sky.
  vec3 H=safeNorm(sun+V);
  float fr=.035+.965*pow(1.-sat(dot(V,H)),5.);
  // (the film lies over veins and quilting, and no two leaves lie alike: the sun shows in it as a few hard points
  // where a bit of the blade happens to tilt right. As one even mirror every leaf toward the sun was white as paper.)
  vec3 nw=safeNorm(n+wet*(vec3(1.5,.3,1.5)*(s.brg-.5)*near+.52*vec3(fract(vI.x*5.31+vI.y)-.5,0.,fract(vI.y*7.77+vI.x)-.5)));
  // (after rain some lay there as if cut out of white paper: the glint is small and soft, and never brighter than a dry leaf in the sun)
  vec3 lustro=kl*fr*pow(sat(dot(nw,H)),mix(18.,300.,wet))*mix(.35,mix(1.6,4.,near),wet)*(1.-.75*rainCloud);
  col+=lustro/(1.+mix(0.,7.,wet)*max(lustro.r,max(lustro.g,lustro.b)));
  // The film mirrors what lies opposite: the dark wood, and only where a bit of the blade tilts right the sky.
  // (As an even veil of sky the leaves in the rain were pale, though wet ones are the darkest.)
  float fv=.02+.98*pow(1.-sat(dot(nw,V)),5.);
  col+=vAmb*min(fv,.55)*mix(.16,1.,smoothstep(.12,.7,reflect(-V,nw).y))*mix(.12,${lite?'.42':'.85'},wet);
  gl_FragColor=vec4(aerial(col,vP),1.);
}`
// A leaf in the air (leaves.js): blade.xy its place in the outlines, C its colour.
export const aria=/*glsl*/`
uniform sampler2D sagome;
uniform float damp;
varying vec3 P,C,N;
varying vec3 blade;
#ifdef LEGGERO
varying vec2 ombra;
#endif
void main(){
  vec4 a=texture2D(sagome,blade.xy);
#ifdef LEGGERO
  // At rest on the road (leaves.js) it has a dark beside it, away from the sun.
  float beside=texture2D(sagome,blade.xy+ombra).r,bed=step(a.r,.4999);
  if(bed>.5&&(blade.z<.99||max(a.r+.05,beside)<.5))discard;
#else
  if(a.r<.5)discard;
#endif
  vec3 V=safeNorm(cameraPosition-P),n=safeNorm(N);bool sotto=dot(n,V)<0.;if(sotto)n=-n;
  vec2 rilievo=vec2(dFdx(a.g),dFdy(a.g));vec3 ex=dFdx(P-cameraPosition),ey=dFdy(P-cameraPosition);
  float near=1.-smoothstep(.015,.07,fwidth(blade.y));
  vec4 t=texture2D(fields,blade.xy*vec2(.42,.05)+C.rg*3.);
  vec3 rho=C*(.74+.52*t.r);
  if(near>0.){
    vec4 s=texture2D(fields,blade.xy*vec2(2.1,.26)+C.gb*7.);
    rho*=mix(1.,(.8+.42*s.b)*(1.+.2*(1.-smoothstep(0.,.05,abs(textureLod(fields,blade.xy*vec2(9.6,1.2)+C.rg,0.).r-.5)))-.07),near);
    rho=mix(rho,vec3(.17,.09,.042),.6*near*smoothstep(.56,.78,t.g+.5*smoothstep(.09,0.,a.r-.5)));
    if(sotto)rho=mix(rho,vec3(dot(rho,vec3(.4,.5,.1)))*vec3(1.08,.9,.62)+.01,.4*near);
    vec3 u=cross(ey,n),v=cross(n,ex);float area=dot(ex,u);
    n=safeNorm(abs(area)*n-(sotto?.0009:-.0006)*near*sign(area)*(rilievo.x*u+rilievo.y*v)+vec3(1.e-9));
  }
  rho=mix(rho,mix(rho*1.3+.01,rho*vec3(1.2,1.45,1.4)+vec3(.03,.026,.007),near),a.g*.5)*(1.-.35*damp);
  shadeLite=true;
  vec3 kl=keyLight*staticShadow(P);
  float nl=dot(n,sun);
#ifdef LEGGERO
  kl*=sat(length(N)*1.04-1.); // (what the car leaves of the sun, leaves.js)
  rho=mix(rho,vec3(.03-.014*damp),bed);kl*=1.-bed;
#endif
  vec3 col=rho*ambientLight(n,P)+kl*(rho*(sat(nl)+(.2+rho)*sat(-nl))+.3*(.035+.965*pow(1.-sat(dot(n,V)),5.))*pow(sat(dot(n,safeNorm(sun+V))),18.));
  // Tumbling it leaves no trail in the history of the picture (alpha below 1).
  gl_FragColor=vec4(aerial(col,P),blade.z>.998?1.:.62);
}`
const shadowFragment=strappo+/*glsl*/`
uniform sampler2D sagome;
varying vec3 vP,vN,vRho,vAmb;
varying vec4 vQ,vI;
varying vec2 vS;
// How high the leaf stands over a place in its plane: the sum of its bends, as the corners of the leaf have it.
float alto(vec2 a){float W=vP.z,L=vAmb.x,X=clamp(a.x/(W*1.04),-1.,1.),q=clamp(a.y/(.6*L),-1.1,1.);
  return max(0.,W*(vN.x>0.?vN.x*X*X:-vN.x*(1.-X*X))+L*.4*(vN.y>0.?vN.y*q*q:-vN.y*(1.-q*q))+W*abs(vN.z)*max(0.,X*q*sign(vN.z))+vRho.x*a.x+vRho.y*a.y+vRho.z);}
void main(){
  float L=vAmb.x;
  #define SU(a) vec2((vAmb.y+.5+clamp((a).x/(L*${f(EXT)}),-.49,.49))*.125,((a).y/L+.75)/${f(EXT)})
  // Close under it.
  float e=textureLod(sagome,SU(vP.xy),2.).r-.5,buio=.5*smoothstep(-.2,.12,e)*exp(-70.*alto(vP.xy));
  // Where the ray that reaches this place has passed the leaf: twice asked, for its height is not everywhere the same.
  if(vAmb.z>.02){vec2 a=vP.xy+vS*alto(vP.xy);a=vP.xy+vS*alto(a);float q=max(.03,2.5*vQ.w);
    if(!manca(a/L,vI.y,.5))buio=1.-(1.-buio)*(1.-.74*vAmb.z*smoothstep(-q,q,textureLod(sagome,SU(a),clamp(log2(vQ.w*91.),0.,4.)).r-.5));}
  gl_FragColor=vec4(0.,0.,0.,vI.w*buio);
}`

export class Foglie{
  // near, far: maps and frames of the two surveys (prato.js)
  constructor(u,near,far,own){
    this.root=new T.Group();this.root.name='Foglie • fallen leaves'
    const uniforms={...u,...own,impronta,sagome:{value:sagome()},capN:near.capM,capF:far.capM,mapAN:near.mapA,mapAF:far.mapA,leafN:near.leafM,leafF:far.leafM,maskN:near.maskM,frame:near.frame,frameF:far.frame}
    this.cover=u.snowCover
    this.draws=LODS.map(([,cols,rows,cap],k)=>{
      const g=sliceGeometry(cols,rows),tile=new T.InstancedBufferAttribute(new Float32Array(4*cap),4)
      tile.setUsage(T.DynamicDrawUsage);g.setAttribute('tile',tile);g.instanceCount=0
      const mesh=(mat,name,order,form=g)=>{const m=new T.Mesh(form,mat);m.name=name;m.frustumCulled=false;m.matrixAutoUpdate=false;m.layers.set(7);m.renderOrder=order;m.visible=false;this.root.add(m);return m}
      const m=mesh(new T.ShaderMaterial({name:'Foglie '+k,uniforms,vertexShader:vertex(cols,rows,false),fragmentShader:fragment,side:T.DoubleSide}),'Foglie • leaves '+k,2.6+.01*k)
      // The dark under them multiplies the ground and leaves its alpha alone.
      // (it lies flat: in the light game four corners do, of the squares close by alone)
      const flat=k<(lite?1:2)?sliceGeometry(2,2):g;if(flat!==g){flat.setAttribute('tile',tile);flat.instanceCount=0}
      const dark=k<(lite?1:2)?mesh(new T.ShaderMaterial({name:'Foglie shade '+k,uniforms,vertexShader:flat===g?vertex(cols,rows,true):vertex(2,2,true),fragmentShader:shadowFragment,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}),'Foglie • shade '+k,2.5+.01*k,flat):null
      return {m,dark,tile,cap,n:0}
    })
    this.known=LODS.map(()=>new Map());this.seen={}
  }
  // The most that can lie in square (i,j) of this size, 0..1: by its distance from the road.
  most(k,i,j){
    const K=this.known[k],id=i*65536+j;let v=K.get(id)
    if(v===undefined){
      if(K.size>9000)K.clear()
      const S=LODS[k][0],d=otherRoad((i+.5)*S,(j+.5)*S,-1e9,0,24).dist,r=.71*S,c=landCover((i+.5)*S,(j+.5)*S),wood=(c&15)===0||(c&15)===5||c>>4>2
      v=d+r<2.7*SPAN?lite?.035:.09:d-r>PAVE+1.1?(k>2&&d-r>9?0:wood?lite?.74:1.6:.36):lite?.75:1
      K.set(id,v)
    }
    return v
  }
  update(cam,dens,range){
    // (what the shader lets lie on fresh snow, so many are asked for: under it lay half a million triangles that nobody saw)
    const e=cam.matrixWorld.elements,p=cam.position,S=this.seen,snow=lite?Math.min(1,Math.max(0,((this.cover?.value??0)-.1)/.4)):0,thaw=1.62*(1-.972*snow*snow*(3-2*snow))
    if(S.snow===snow&&Math.abs(S.fov-cam.fov)<.005*cam.fov&&S.range===range&&S.dens===dens&&Math.abs(p.x-S.x)+Math.abs(p.z-S.z)+Math.abs(p.y-S.y)<.4&&Math.abs(e[8]-S.a)+Math.abs(e[9]-S.b)+Math.abs(e[10]-S.c)<.009)return
    S.snow=snow;S.fov=cam.fov;S.range=range;S.dens=dens;S.x=p.x;S.y=p.y;S.z=p.z;S.a=e[8];S.b=e[9];S.c=e[10]
    const fl=Math.hypot(e[8],e[10])||1,fx=-e[8]/fl,fz=-e[10]/fl,steep=Math.abs(e[9])>.55
    const ta=Math.tan(cam.fov*Math.PI/360)*cam.aspect*1.06/Math.max(.3,fl),cc=1/Math.hypot(1,ta),sc=ta*cc,far=FAR*range
    for(const d of this.draws)d.n=d.late=0
    const visit=(k,i,j)=>{
      const size=LODS[k][0],h=size*.5,cx=(i+.5)*size-p.x,cz=(j+.5)*size-p.z
      if(!steep&&Math.abs(cx*fz-cz*fx)*cc-(cx*fx+cz*fz)*sc>size*.71+.7)return
      const ox=Math.max(0,Math.abs(cx)-h),oz=Math.max(0,Math.abs(cz)-h),near=Math.max(0,Math.sqrt(ox*ox+oz*oz)-.4)
      if(near>far)return
      if(k&&near<SPLIT[k]*range){for(let q=0;q<4;q++)visit(k-1,2*i+(q&1),2*j+(q>>1));return}
      const v=this.most(k,i,j);if(!v||lite&&near>VIA[1]&&v!==.75&&v!==.035)return // (far off only the squares that touch the road)
      // (the squares with a dark come first, the others are laid down from the end of the list)
      const D=this.draws[k],slices=Math.ceil(M*dens*(lite?(v===.75?Math.sqrt(apparecchio.litter):apparecchio.litter):1)*Math.min(v,thaw)*share(near)*size*size/N),t=D.tile.array,late=lite&&!k&&near>BUIO-.4
      for(let q=0;q<slices&&D.n+D.late<D.cap;q++){const o=4*(late?D.cap-++D.late:D.n++);t[o]=i*size;t[o+1]=j*size;t[o+2]=size;t[o+3]=q}
    }
    const top=LODS.length-1,s=LODS[top][0]
    for(let i=Math.floor((p.x-far)/s);i<=(p.x+far)/s;i++)for(let j=Math.floor((p.z-far)/s);j<=(p.z+far)/s;j++)visit(top,i,j)
    for(const d of this.draws){
      const front=d.n;if(d.late){d.tile.array.copyWithin(4*d.n,4*(d.cap-d.late),4*d.cap);d.n+=d.late}
      d.m.geometry.instanceCount=d.n;d.m.visible=d.n>0;if(d.dark){const own=d.dark.geometry!==d.m.geometry;if(own)d.dark.geometry.instanceCount=front;d.dark.visible=(own?front:d.n)>0}
      if(d.n){d.tile.clearUpdateRanges();d.tile.addUpdateRange(0,4*d.n);d.tile.needsUpdate=true}
    }
  }
}
// For a look at the leaves outside the game.
export const bench={Foglie,shared:common}
