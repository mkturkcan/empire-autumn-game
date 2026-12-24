// Nubi: the sky of the real roads. Volumetric clouds, high ice cloud, a
// physical clear sky and the cloud shadows on the land.
//
// The clouds are ray-marched with many steps into a panorama of the whole
// upper hemisphere, one narrow strip per frame. Two complete panoramas are
// always on show and cross-fade; the third is being drawn. Every pass (main
// view, road mirror, car cube map, lake mirror) then needs two fetches. The
// panorama is dense where the camera looks (azimuth) and near the horizon
// (elevation): there a texel is about one pixel of a 4K frame.
// A texel holds no colour but how much sun and how much sky fill reaches the
// eye, the distance, and what the cloud lets through. So the light may change
// at once, and a lookup can undo the wind and the drive since the panorama
// was drawn at the true distance: clouds glide past and do not smear.
//
// Shape: a map of cloud heaps (a signed distance in metres to their outline,
// a dome height, a size) displaced by six sizes of round 3D billows, each
// standing out by about half its width: flat base, cauliflower heads, crisp
// where a heap grows, dissolving in wisps where it dies and in its lee.
//
// Light: a volume over the whole field knows how deep each place lies in cloud,
// toward the sun, toward the sky and toward the land. Light goes through a cloud
// by scattering, so lit side, shade and floor follow from one formula, and rims
// shine where little cloud is left between them and the sun: none is drawn.
import * as T from 'three'
import {real,heading,LENGTH} from './route.js'
import {lite,lavish as rich,apparecchio} from './leggero.js' // (a phone has the plain clouds of the light game in its rich form as well: they are marched)

// Periods in metres; each divides TILE, so the drift wraps without a seam.
// N3: side of a noise volume. The light game has halves of everything: the same heads,
// repeated sooner, longer steps, fewer looks toward the sun.
const TILE=49152,FORM=4096,FINE=lite?384:768,N3=lite?64:128,ICE=lite?apparecchio.ice:2048,HEAPS=lite?apparecchio.maps[0]:1024
// Panorama mapping: azimuth foveation, elevation foveation, dip below the
// horizon (radians; the eye may stand 1000 m above the valley).
export const FOV=.72,KEL=1.5,DIP=.035
// Cloud shadows: a square of this extent in the wind frame, tiled.
const CAST=16384
const f=x=>Number.isInteger(x)?x+'.':String(x)

const noise=/*glsl*/`
uvec3 pcg(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return v;
}
vec3 rnd(ivec3 c,int s){return vec3(pcg(uvec3(c+ivec3(s*131+7,s*57+3,s*17+1))))*(1./4294967296.);}
ivec3 wrap(ivec3 c,int n){return ((c%n)+n)%n;}
float fade5(float t){return t*t*t*(t*(t*6.-15.)+10.);}
// Billow: 1 at the heart of a cell, falling with the square of the distance:
// round heads that meet in sharp creases, each of its own size.
float billow(vec3 p,int n,int s){
  p*=float(n);ivec3 i=ivec3(floor(p));vec3 u=p-vec3(i);float m=4.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec3 o=ivec3(x,y,z);
    vec3 h=rnd(wrap(i+o,n),s),q=vec3(o)+.1+.8*h-u;
    m=min(m,dot(q,q)*mix(.85,1.7,fract(h.x*7.13+h.y*3.7)));
  }
  return 1.-min(1.,m);
}
float perlin(vec3 p,int n,int s){
  p*=float(n);ivec3 i=ivec3(floor(p));vec3 u=p-vec3(i);
  float a[8];
  for(int k=0;k<8;k++){
    ivec3 o=ivec3(k&1,(k>>1)&1,k>>2);
    a[k]=dot(rnd(wrap(i+o,n),s)*2.-1.,u-vec3(o));
  }
  float x=fade5(u.x),y=fade5(u.y),z=fade5(u.z);
  return mix(mix(mix(a[0],a[1],x),mix(a[2],a[3],x),y),mix(mix(a[4],a[5],x),mix(a[6],a[7],x),y),z);
}
float fbm(vec3 p,int n,int s){
  float v=0.,a=.5;
  for(int k=0;k<4;k++){v+=a*perlin(p,n,s+k);a*=.52;n*=2;}
  return v;
}
`
const head=/*glsl*/`precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
`
const quad=`in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}`
// The two noise volumes: heads of 680, 315 and 150 m; heads of 77, 37 and
// 18 m; and a soft gradient noise in alpha for the wisps.
const volume=head+noise+/*glsl*/`
uniform float slice;uniform vec4 cells;out vec4 o;
void main(){
  vec3 p=vec3(gl_FragCoord.xy,slice+.5)/${f(N3)};
  o=vec4(billow(p,int(cells.x),1),billow(p,int(cells.y),2),billow(p,int(cells.z),3),clamp(.5+.9*fbm(p,int(cells.w),11),0.,1.));
  // One step of the 8 bits is 3.5 m on the largest heads: undithered, a cloud overhead is terraced like a rice field.
  ivec3 c=ivec3(gl_FragCoord.xy,slice);
  o=clamp(o+(vec4(rnd(c,5),rnd(c,6).x)-.5)/255.,0.,1.);
}`

// Map of the heaps over one TILE square: r signed distance to the nearest
// outline (m, positive inside; outside it is a safe stride for the march),
// g height of the dome above the base, b size of the heap (m), a vigour:
// 1 a growing, crisp cumulus, 0 a ragged, dissolving one.
const mapper=head+noise+/*glsl*/`
uniform vec4 heaps[3];   // cells per tile, share of cells, radius / cell, height / radius
uniform vec4 field;      // patchiness, seed, vigour, 1 = tight groups
uniform float least;     // smallest heap, radius in m: below it a heap has no room for heads of its own
out vec4 o;
float smax(float a,float b,float k){float h=max(0.,k-abs(a-b))/k;return max(a,b)+h*h*k*.25;}
void main(){
  vec2 t=gl_FragCoord.xy/${f(HEAPS)};
  vec3 tp=vec3(t,.5);
  int sd=int(field.y);
  // Bend the plane a little, so no outline is a clean circle.
  vec2 w=t*${f(TILE)}+vec2(perlin(tp,24,31+sd),perlin(tp,24,32+sd))*420.+vec2(perlin(tp,61,33+sd),perlin(tp,61,34+sd))*190.;
  float D=-3000.,H=0.,W=1e-9;vec2 SG=vec2(300.,field.z)*W;
  for(int k=0;k<3;k++){
    int n=int(heaps[k].x);
    if(heaps[k].y<=0.)continue;
    float c=${f(TILE)}/float(n);
    ivec2 g=ivec2(floor(w/c));
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      ivec3 id=wrap(ivec3(g+ivec2(i,j),0),n);id.z=k;
      vec3 h=rnd(id,40+sd),h2=rnd(id,60+sd);
      vec2 at=(vec2(g+ivec2(i,j))+.5+(h.xy-.5)*.72)*c;
      // Mesoscale patches: heaps gather in groups with wide lanes between.
      // Fair weather: heaps of a group nearly touch, and most of the sky is empty.
      vec3 mp=vec3(at/${f(TILE)},.25);
      bool tight=field.w>.5;
      float patchy=clamp(.5+1.7*perlin(mp,5,70+sd)+.7*perlin(mp,11,71+sd),0.,1.),core=1.;
      if(tight){
        // Streets along the wind, 4 km from one to the next, inside fields of 10 km.
        vec2 q=vec2(2.*mp.x+mp.y,3.*(2.*mp.y-mp.x));
        patchy=clamp(.5+1.15*perlin(mp,5,70+sd)+1.*perlin(vec3(q,.25),2,72+sd)+.45*perlin(mp,17,71+sd),0.,1.);
        core=smoothstep(.5,.85,patchy);
      }
      // In the core of a field stand its large heaps; small fry goes with them and
      // dissolves toward the open lanes.
      float share=heaps[k].y*mix(1.,tight?(k==0?core*2.:k==1?smoothstep(.46,.8,patchy)*1.7:smoothstep(.36,.66,patchy)*1.5):smoothstep(.22,.72,patchy)*1.6,field.x);
      if(h.z>=share)continue;
      // Few large, many small; a heap near the threshold is just forming.
      float r=c*heaps[k].z*mix(mix(.42,.3,field.w),1.,h2.x*h2.x)*(.55+.45*smoothstep(0.,.3,1.-h.z/share))*(tight?.62+.5*core:1.);
      if(r<least)continue;
      float vig=clamp(field.z+(h2.y-.5)*.9-(tight&&k==2?.75*(1.-core):0.),0.,1.);
      float lean=k==0?h2.z*6.2832:.48+(h2.z-.5)*1.5;
      vec2 ax=vec2(cos(lean),sin(lean));float a1=0.;
      for(int b=0;b<9;b++){
        vec3 q=rnd(id,80+sd+b);
        // (a large one has its highest tower toward one end, the next lower behind it: one alone in the middle was a cone)
        bool twin=k==0&&(b==1||b==2);
        float rb=b==0?r*.58:r*(twin?.32+.1*q.z:mix(.17,.5,q.z*q.z));
        // Every lobe leans on the core: a loose one would be a ball in the sky.
        float a=q.x*6.2832;if(b==1)a1=a=(q.x>.5?0.:3.1416)+(q.y-.5)*1.4;else if(twin)a=a1+3.1416+(q.y-.5)*1.4;
        float far=b==0?0.:min(r*(.3+.62*q.y)*(1.15-rb/r),r*.5+rb*.55)*(twin?b==1?.8:.28:1.);
        // (small ones are banks along the wind, wider than high)
        vec2 off=vec2(cos(a)*(k==0?1.25:1.4),sin(a)*(k==0?.8:.62))*far;
        vec2 cb=at+ax*off.x+vec2(-ax.y,ax.x)*off.y;
        float d=length(w-cb),e=rb-d;
        if(e<-c*.7)continue;
        // The core is a broad low shoulder, the lobes on it are towers of any height, also
        // out at the rim: heights that fell from the middle outward made a cone or a
        // pyramid of every heap. (None is more than twice as high as wide.)
        float spire=twin?b==1?.84+.16*q.z:.6+.2*q.z:(k==0?.72:1.)*fract(q.x*7.3+q.z*3.1),full=.72*r*heaps[k].w*mix(.6,1.1,vig),hb=b==0?.62*full:min(full*mix(.32,1.12,spire*sqrt(spire)),(k==0?2.1:1.3)*rb);
        float x=clamp(d/rb,0.,1.);
        // (steep walls under a flat top were boxes; a small one is a low mound that runs out thin)
        H=smax(H,hb*pow(1.-x*x,k==0?.5:.72),60.+.12*hb);
        D=smax(D,e,40.+.12*rb);
        float own=exp(9.*max(e/rb,-7.));W+=own;SG+=own*vec2(r,vig);
      }
    }
    D=max(D,-c*.62);
  }
  // The tallest towers lean against a ceiling: the marched layer ends there, and
  // whatever stood out of it was cut off in a straight line.
  float lid=0.;
  for(int k=0;k<3;k++)if(heaps[k].y>0.)lid=max(lid,${f(TILE*.95)}/heaps[k].x*heaps[k].z*heaps[k].w);
  if(H>.72*lid)H=lid*(1.-.28*exp(-(H/lid-.72)/.28));
  // Size and vigour blend from heap to heap: a jump would show as a line in the
  // light of every cloud behind it.
  o=vec4(D,H,SG/W);
}`

// Shared by the panorama, the light volume and the shadow map: density at a
// point p in the wind frame, p.y above the cloud base.
const density=/*glsl*/`
uniform sampler3D forma,fine3;uniform sampler2D mappa;
uniform vec4 strato;     // cloud base (world y), deck lift above it, deck depth, deck share 0..1
uniform vec4 corpo;      // extinction 1/m, thickness of a crisp skin m, highest top m, relief
uniform vec4 tetto;      // deck: relief m, wind shear, light under its lumps, under its gaps
uniform vec4 alto;       // deck: 1 a broken layer in the sun (0 a rain deck lit through), how far its lumps part it, skin m, width of an edge m
uniform vec4 fascia;     // deck: from the plane to its lumps, in whole periods per tile (stretched: long bands)
uniform vec4 fronte;     // storm: direction it comes from (xz), distance of its shelf (m, wind frame), drop (m)
uniform vec4 lato;       // broken layer: direction toward which it opens (xz), where (m, wind frame), how much
uniform vec4 largo;      // the eye (xz, wind frame), distance within which no heap stands before a high layer (m)
float cav=.5;            // 0 in a crease between two heads, 1 on their crown
float pore=.6;           // the same for the smallest heads, 37 to 5 m
float stride=1.;         // share of the depth that is clear way ahead of a point outside
float fuzz=0.;           // 1 where a heap dissolves
float floorS=0.;         // height above the floor
float facing=0.;         // 1 where the eye looks straight at a surface, 0 on its outline
float soft=.5;           // slow mottling, 1000 to 100 m
float pelle=60.;         // how deep the thin skin goes here, in the depth s
float svanire=0.;        // how far a heap has gone because the eye is near
float meno=0.;           // what is taken off its depth there (m)
float trama=.5;          // the soft noise of 96 to 12 m: where it is high a rim runs out in wisps
const vec2 VENTO=vec2(.887,.462); // where the wind blows to (pioggia.js)
#define APERTO (1.-strato.w*(1.-alto.x)) // 1 fair weather, 0 under a closed rain deck
vec4 mapAt(vec2 w){return textureLod(mappa,w*(1./${f(TILE)}),0.);}
float sq1(float x){return x*x;}
// Where a point stands over the map of the heaps: they lean with the wind, and by day their
// walls sway with the height (straight up, a small one ended in a ruled vertical line).
vec2 sotto(vec3 p){return p.xz+vec2(.09,.05)*max(p.y,0.)+APERTO*min(1.,largo.z*.001)*(17.*vec2(sin(p.y*.023+p.z*.0061),sin(p.y*.019+p.x*.0053+1.3))+6.*vec2(sin(p.y*.071+p.x*.017),sin(p.y*.063+p.z*.019+2.1)));}
// Depth (m) under the skin of the heaps, negative outside. fine 0: heads of 150 m
// and more, 1: down to 18 m, 2: down to 5 m. Every size of head stands out by about
// half its width, as in nature: that is what makes a cauliflower.
// A heap too near is a smaller one, lower, narrower and frayed: cutting away its near side left fins and slices.
vec4 cala(vec4 m){return svanire>0.?vec4(m.x-1.3*svanire*m.z,m.y*(1.-.8*svanire),m.z*(1.-.5*svanire),m.w):m;}
float heap(vec3 p,vec4 m,float foot,int fine){
  // (on a small heap the heads are small too, or it would be a ball of noise)
  float amp=clamp(.16+m.z*(.84/760.),.2,1.45)*corpo.w,small=min(1.,(.4+m.z*(1./620.))*corpo.w),big=smoothstep(900.,2100.,m.z);
  vec3 q=p;q.x-=p.y*tetto.y;
  // Eddies bend the field: without them every head is a ball.
  // (the small heads follow at a quarter: such eddies draw them out into combed hair)
  vec3 bent=48.*sin(q.yzx*.0093+vec3(0.,1.7,4.1))+26.*sin(q.zxy*.0191+vec3(2.3,.6,5.2)),q2=q+.22*bent;q+=bent;
  vec4 n=textureLod(forma,q*(1./${f(FORM)}),max(0.,log2(foot*${f(N3/FORM)})));
  float up=smoothstep(0.,220.,p.y),roof=(m.y-p.y)*.8,wall=m.x-.13*max(0.,p.y-150.);
  float round2=.3*m.z+20.,env=min(wall,roof)-sq1(max(0.,1.-abs(wall-roof)/round2))*round2*.25;
  stride=(roof<m.x?.2:.6)*(1.-.3*big);
  // A head grows out of the next larger one: what the noise lifts far outside of it
  // would be a crumb in the clear sky.
  // (a slow uneven noise bends the round billows: pure ones are plaster)
  float open=APERTO,k0=amp*mix(.6,1.,up),k1=k0*((n.r-.6)*(330.+310.*big)+open*(n.a-.5)*170.),k2=k0*(n.g-.6)*(175.+155.*big+45.*open),k3=small*(n.b-.6)*(84.+72.*big+36.*open);
  // (and the gaps between the largest are shallower than the heads are high: cut to
  // the ground, every tower would leave its top hanging alone in the sky)
  float s=env+(k1>0.?k1*smoothstep(-.72,-.06,env/(260.*amp+40.)):k1*(1.-.42*open));
  s+=k2>0.?k2*smoothstep(-56.*amp-14.,-4.,s):k2*(1.-.2*open);
  s+=k3>0.?k3*smoothstep(-44.,-3.,s):k3;
  // (small heaps live ten minutes: most of them are already falling to shreds)
  cav=n.g*.58+n.b*.42;fuzz=max(max(max(.9*smoothstep(.05,.45,svanire),smoothstep(.5,.05,m.w)),.9*smoothstep(620.,170.,m.z)),(.45+.27*open*smoothstep(.42,.6,n.a))*smoothstep(0.,-150.*amp,env));
  // One condensation level for every heap: the floor is flat and sways a little.
  floorS=p.y+(n.a-.5)*(56.-24.*open);soft=n.a;
  if(fine>0){
    q2+=open*44.*(vec3(n.a,n.b,n.g)-vec3(.5,.6,.6));
    vec4 e=textureLod(fine3,q2*(1./${f(FINE)}),max(1.8*strato.w,log2(foot*${f(1.3*N3/FINE)})));
    vec3 crisp=1.-smoothstep(vec3(16.,8.,4.),vec3(48.,24.,11.),vec3(foot));
    trama=e.a;
    // (one tower grows and is all heads, its neighbour has stopped and is smooth)
    float live=mix(.8,1.4,smoothstep(.35,.65,n.a))*(1.-.8*fuzz);
    {float k=small*live*(dot((e.rgb-.6)*crisp,vec3(62.,26.,9.)*(1.+.7*open))+open*(e.a-.5)*82.);s+=k>0.?k*smoothstep(-55.,-4.,s):k;}
    cav=cav*.66+(e.r*.7+e.g*.3)*.34;pore=mix(.6,e.g*.55+e.b*.45,crisp.y);
    // In the lee, where the way upwind leads into the heap, it dissolves.
    float arm=.2*m.z+30.,lee=smoothstep(.2,.9,(mapAt(p.xz+vec2(.09,.05)*max(p.y,0.)-VENTO*arm).x-m.x)/arm);
    fuzz=max(fuzz,lee*mix(.12+.88*smoothstep(.46,.66,n.a),.5+.5*smoothstep(.36,.6,n.a),open));
    floorS+=(e.a-.5)*(78.-42.*open)+(e.g-.6)*16.;
    if(fine>1&&foot<7.){
      vec4 k=textureLod(fine3,q2*(3.37/${f(FINE)})+.31,max(0.,log2(foot*${f(3.37*N3/FINE)})));
      float near=(1.-smoothstep(3.,7.,foot))*(1.-strato.w)*(1.-fuzz);
      float r=small*live*dot(k.rgb-.6,vec3(9.,5.,3.))*near;s+=r>0.?r*smoothstep(-18.,-1.,s):r;pore=mix(pore,pore*.52+(k.r*.62+k.g*.38)*.48,near);
    }
    // What dissolves is torn by eddies of all sizes; its billows turn inside out and
    // leave threads. It is thin, not blurred.
    s-=fuzz*small*(1.+1.5*svanire)*(26.+14.*open+230.*(.5-n.a)+270.*(.5-e.a)+dot((e.rgb-.6)*crisp,vec3(78.,52.,26.)));
  }
  // (shreds are thinner than what is left to go: half the step, or some rays leap over them and they turn into stripes)
  stride*=1.-.5*fuzz;
  return s;
}
float thinD=1.;          // a high layer holds less water toward its edges
float orlo=1.;           // share of the usual thickness of the skin of a deck

float velo=0.;           // toward the zenith a high layer is a thin veil: seen from right below, its cells would be brush strokes
// Depth (m) inside a closed or broken deck; p.y above its mean floor.
float deck(vec3 p,float foot,int fine){
  vec2 w=vec2(dot(p.xz,fascia.xy),dot(p.xz,fascia.zw))*(1./${f(TILE)});
  vec4 c=vec4(.6,.6,.6,.5);
  if(alto.x>.01){
    // (bands that wander: ruled ones run together in one point of the picture)
    c=textureLod(forma,vec3(p.xz*${f(1/TILE)},.37),0.);
    w+=alto.x*vec2(.4*(c.r-.6),.42*(c.a-.5)+.1*(c.g-.6));
  }
  float many=max(dot(fascia.xy,fascia.xy),dot(fascia.zw,fascia.zw)),per=inversesqrt(many);
  // (stretched lumps are flat, not tall: their height follows the narrow side)
  vec4 a=textureLod(forma,vec3(w.x,p.y*${f(2/TILE)}/per,w.y)+vec3(.13,.41,.77),max(0.,log2(foot*${f(N3/TILE)}/per))+1.6*velo);
  vec4 b=textureLod(forma,p*(1./${f(FORM)})+vec3(.57,.23,.31),max(0.,log2(foot*${f(N3/FORM)}))+1.6*velo);
  vec4 e=vec4(.6,.6,.6,.5);float lump=(a.g-.6)*1.+(a.b-.6)*.62+(b.g-.6)*.36+(b.b-.6)*.2;
  if(fine>0){
    // Torn underside: wisps and small heads, none thinner than a step (far off, seen
    // along the layer, they would be drawn lines).
    e=textureLod(fine3,p*(1./${f(FINE)}),1.6*(1.-alto.x)+max(0.,log2(foot*${f(N3/FINE)}))+2.*velo);
    lump+=mix(1.-smoothstep(1.6,5.5,foot),1.,alto.x)*(.42*(e.a-.5)+.15*(e.r-.6))+alto.x*(.26*(e.g-.6)+.16*(e.b-.6));
  }
  cav=.5+lump*.9;
  // Openings: the deck closes as its share goes to 1; toward them it thins from both sides.
  float open=(a.a-.5)*2.6+(a.r-.6)*.8+(strato.w*2.-1.)*1.5,part=alto.y*(1.3*(a.g-.6)+.8*(a.b-.6));
  // (here broken small, there nearly a sheet: one mesh over the whole sky is a net)
  part*=mix(1.,mix(.45,1.35,smoothstep(.42,.78,c.r)),alto.x);
  // A high layer comes in fields of many km with clear sky between them. Its lumps
  // part it, but no crumb of it stands far from the field.
  if(alto.x>.01){
    open+=alto.x*(4.*(c.a-.5)+.9*(c.r-.6)-lato.w*smoothstep(-.3,1.,(dot(p.xz,lato.xy)-lato.z)*(1./8000.)));
    part+=min(0.,open)*1.4*alto.x;
  }
  open+=part;thinD=mix(1.,mix(.18,1.,smoothstep(.05,.9,open))*(1.-.72*velo),alto.x);
  float s=min(p.y,(strato.z-p.y)*.8)-.5*strato.z*(1.-smoothstep(0.,.75,open))*alto.x+tetto.x*lump;
${rich?`  // Its edge is torn by eddies of 100 down to 12 m, and little water is left in the shreds.
  if(fine>0)s-=alto.x*(1.-smoothstep(.1,1.15,open))*(26.+300.*(.5-e.a)+80.*(.6-e.r)+70.*(.6-e.g)+40.*(.6-e.b));
`:''}  if(fronte.w>1.){
    // The shelf: a long roll that hangs out of the front, in steps, smooth and combed.
    // Behind it the deck, before it the bright sky it is coming from.
    float g=(dot(p.xz,fronte.xy)-fronte.z+4200.*(a.a-.5)+1500.*(a.r-.6))*(1./1100.),r=exp(-g*g);
    // (its lower edge is torn: shreds of all sizes hang out of it. Each place has one
    // depth for all heights: a shred wider below than above would shut in a hole full of
    // bright sky, and those were shards of glass)
    vec4 k=textureLod(forma,vec3(p.xz*(1./9200.),.21),max(0.,log2(foot*${f(N3/9200)})));
    // (folds that end in points, not round bags: between bags the sky stood in peaks)
    float hang=.42+.75*smoothstep(.22,.74,.6*(1.-k.g)+.4*(1.-k.b)+.7*(k.a-.5))+.25*(.45-k.b);
    s+=fronte.w*r*hang-tetto.x*lump*.5*r;
    open+=.9*r-4.*smoothstep(.6,3.,g);
    // Toward its lower edge eddies of 300 down to 18 m tear it up, the more the lower:
    // veils and loose scud in all sizes, crisp here and blurred there, thin at the tips.
    float low=r*smoothstep(-.2,.9,-p.y/fronte.w);
    if(low>.01&&fine>0){
      vec4 e=textureLod(fine3,(p+70.*(b.wxy-.5))*(1./${f(FINE)})+vec3(.21,.47,.83),max(0.,log2(foot*${f(N3/FINE)})));
      // (threads between the eddies, not their round heads: those were popcorn)
      float torn=640.*(b.a-.52)+120.*(b.b-.6)+520.*(e.a-.5)-150.*(e.r-.6)-95.*(e.g-.6)-50.*(e.b-.6);
      s+=low*torn;orlo=mix(1.,mix(.3,1.,smoothstep(.35,.65,b.a+.5*(k.a-.5))),low);
      thinD*=mix(1.,mix(.06,.42,smoothstep(.42,.66,b.a+.4*(e.a-.5))),smoothstep(.15,1.2,-p.y/fronte.w));
    }
  }
  return min(s,open*alto.w);
}
float dens(vec3 p,float foot,int fine,out float s){
  float den=0.;s=-4000.;stride=1.;fuzz=0.;
  if(corpo.z>1.&&p.y>-60.&&p.y<corpo.z+30.){
    vec4 m=mapAt(sotto(p));
    float reach=(280.+270.*smoothstep(900.,2100.,m.z))*corpo.w,g=fronte.w>1.?(dot(p.xz,fronte.xy)-fronte.z)*(1./1100.):-9.;
    // (none at a storm front nor before it: in its torn edge they were smooth lumps, in its bright strip islands)
    // (no heaps right overhead, nor near ones before a high layer: they stay on the horizon.
    // One distance for all: measured by the size of the heap, its rim stayed behind as a fin)
    float R=largo.z,near=R>1.?distance(p.xz,largo.xy)/R:9.;svanire=meno=0.;
    if(g>-1.2){s=-1100.*(g+1.2)-120.;stride=.8;}
    else if(near<1.02){s=-max(60.,(1.03-near)*R);stride=.95;}
    else if(m.x<-reach){s=m.x+reach*.92;stride=.8;}
    else{
      svanire=1.-smoothstep(.7,1.35,near);m=cala(m);
      if(g>-3.)meno=700.*smoothstep(-3.,-1.4,g);
      s=heap(p,m,foot,fine)-meno;
      // (what is taken off is no distance: long steps would leap over the next heap and slice it)
      if(meno>0.)s=max(s,-240.);
      // (crisp on the crowns, soft toward the foot, where a heap melts into the haze)
      // (s counts through heads as steep as walls: 90 m of it are some 30 m of air. On a
      // small heap there is no room for that)
      float skin=corpo.y*mix(.5,1.,smoothstep(300.,1100.,m.z))*mix(1.,1.5,fuzz)*mix(1.,mix(1.35,mix(.8,.3,smoothstep(.42,.64,soft)),smoothstep(.15,.65,p.y/max(200.,m.y)))*mix(1.,1.15,smoothstep(900.,1900.,m.z)),APERTO)+.7*foot,b=clamp(s/${rich?'(2.*skin)':'skin'},0.,1.),f=clamp((floorS+12.)/36.,0.,1.);
      pelle=skin;
      // (the foot holds little water, the heads a lot)
      den=corpo.x*b*b*(3.-2.*b)*f*f*(3.-2.*f)*mix(mix(.4,.7,APERTO),1.,smoothstep(0.,420.,p.y))*mix(1.,.26,fuzz);
${rich?`      // Round it a thin coat of what evaporates, a finger here and a house there, with holes in it: without it every heap was cut out with scissors.
      {float M=corpo.w*mix(50.,180.,smoothstep(.36,.66,soft)),v=clamp(1.+s/M,0.,1.);
      if(v>0.){den=max(den,corpo.x*.07*smoothstep(0.,.55,v-.58+2.3*(trama-.5))*f*f*(3.-2.*f));if(s<0.)s=min(s,-1.);}else s+=M;}
`:''}      s=min(s,floorS+12.);
    }
  }
  if(strato.w>.001){
    orlo=1.;
    float keep=cav,sd=deck(p-vec3(0.,strato.y,0.),foot,fine);
    if(sd>s){s=sd;stride=.6;den=max(den,${rich?'mix(.03,.042,alto.x)':'.03'}*thinD*smoothstep(0.,alto.z*orlo${rich?'*(1.+1.6*alto.x)':''},sd));}else cav=keep;
  }
  return den;
}
`
// The light inside the heaps, once per weather and sun over the whole TILE (the
// field stands still in the wind frame). Droplets throw light forward: it goes six
// times as deep as one sees, turns round and leaks out on all sides. For a layer
// that is lit from one side the solution is a straight line from its bright to its
// dark face; here t is the way to the sun and b the way on to the far side, in
// units of that deep reach. So a thin edge glows, a thick heap has a grey floor,
// and everything between is soft. No rim is drawn anywhere.
//   grana: how full each cell is. lume: light of the sun, the clear way to it,
//   open sky, open ground below (roots, for the dark tones)
const grana=head+density+/*glsl*/`
uniform vec4 cella;uniform float slice;out vec4 o; // cells across, layers, height of all, -
void main(){
  vec3 p=vec3(gl_FragCoord.x/cella.x*${f(TILE)},(slice+.5)/cella.y*cella.z,gl_FragCoord.y/cella.x*${f(TILE)});
  vec4 m=mapAt(p.xz+vec2(.09,.05)*p.y);
  float s=m.x<-600.?-600.:heap(p,m,${f(TILE/512*.7)},0);
  o=vec4(clamp(s/90.+.45,0.,1.)*clamp((floorS+16.)/60.,0.,1.)*mix(.4,1.,smoothstep(0.,420.,p.y))*mix(1.,.3,fuzz));
}`
const lume=head+/*glsl*/`
uniform sampler3D piena;uniform vec4 cella;uniform float slice,reach;uniform vec3 raggio;out vec4 o;
float way(vec3 p,vec3 l,float w,float grow,int n){
  float od=0.,r=.5*w,cell=${f(TILE)}/cella.x;
  for(int i=0;i<12;i++){
    if(i>=n)break;
    vec3 q=p+l*r;
    if(q.y<0.||q.y>cella.z)break;
    od+=textureLod(piena,vec3(q.xz*(1./${f(TILE)}),q.y/cella.z),max(0.,log2(w/cell))).r*w;
    r+=w*.5*(1.+grow);w*=grow;
  }
  return od*reach;
}
void main(){
  vec3 p=vec3(gl_FragCoord.x/cella.x*${f(TILE)},(slice+.5)/cella.y*cella.z,gl_FragCoord.y/cella.x*${f(TILE)});
  float t=way(p,raggio,70.,1.42,12),b=way(p,-raggio,70.,1.42,10);
  float open=way(p,vec3(0.,1.,0.),90.,1.5,7),sky=1.3/(1.+1.4*open);
  for(int k=0;k<4;k++){float a=float(k)*1.5708+.6;sky+=1./(1.+1.4*way(p,vec3(cos(a)*.85,.527,sin(a)*.85),90.,1.6,6));}
  float down=way(p,vec3(0.,-1.,0.),80.,1.5,6);
  o=sqrt(clamp(vec4((b+.67)/(t+b+1.33),exp(-t),sky/5.3,1./(1.+1.4*down)),0.,1.));
}`
const mapping=/*glsl*/`
// Texel of the panorama to a direction, and back (nubiUV in the lookup).
vec3 nubiRay(vec2 t,vec2 hd){
  float th=(t.x-.5)*6.2831853,az=th*.75;
  for(int i=0;i<7;i++)az-=clamp((az+${f(FOV)}*sin(az)-th)/(1.+${f(FOV)}*cos(az)),-.5,.5);
  float e=t.y/(1.+${f(KEL)}-${f(KEL)}*t.y),el=e*${f(Math.PI/2+DIP)}-${f(DIP)};
  float x=sin(az),z=cos(az),c=cos(el);
  // hd: the unit ground direction the panorama is centred on.
  return vec3((hd.x*z-hd.y*x)*c,sin(el),(hd.y*z+hd.x*x)*c);
}
`
const lightGLSL=/*glsl*/`
uniform vec3 sun;
uniform float dusk,snowCover,rainCloud;
// Henyey-Greenstein, 1 for an isotropic medium.
float hg(float g,float mu){return (1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);}
`
const march=head+density+mapping+lightGLSL+/*glsl*/`
uniform sampler3D luce3;
uniform vec3 eye,raggio,radente;uniform vec2 drift,size,heading;
uniform float caduta;     // rain that falls out of the clouds in shafts, 0..1
out vec4 o;
float shellT(float H,float dy){
  float c=max(1.,H-eye.y),a=(1.-dy*dy)*7.86e-8;
  return 2.*c/(dy+sqrt(max(0.,dy*dy+4.*a*c)));
}
float skinAt(vec3 p,float foot,int fine){
  vec4 m=mapAt(sotto(p));
  return m.x<-600.?-600.:heap(p,cala(m),foot,fine)-meno;
}
// x sunlight, y sky light at a point of a heap, s its depth under the skin.
vec2 lit(vec3 p,float s,float foot,float phase,float mu){
  // (what the skin tells of the smallest heads must be read before the next look)
  // The smallest heads show on the bright outline; on the body their own haze hides them.
  float c=cav,m0=soft,skin=pelle,grain=mix(1.,mix(.7,1.2,smoothstep(.4,.76,pore)),mix(1.,.26,facing));
  vec4 L=textureLod(luce3,vec3(p.xz*(1./${f(TILE)}),clamp(p.y/corpo.z,0.,1.)),0.);L*=L;
  // (what is left of a heap that goes is thin, not the dark inside of the old one)
  L=mix(L,vec4(.6,1.,.75,.6),min(.8,1.3*svanire));
  // Which way each head faces: how fast one comes out of the cloud toward the
  // sun, at the size of a small head and of a large one, and the same upward.
  float h1=13.+1.5*foot,h2=48.+2.*foot,h3=170.+2.*foot,edge=smoothstep(30.,160.,p.y);
  float s1=skinAt(p+raggio*h1,foot,1),s2=skinAt(p+raggio*h2,foot+8.,${lite?0:1}),s4=skinAt(p+raggio*h3,foot+40.,0);
  float a1=clamp((s-s1)/h1,-1.,1.),a2=clamp((s-s2)/h2,-1.,1.),a4=clamp((s-s4)/h3,-1.,1.),a3=clamp((s-skinAt(p+vec3(0.,45.,0.),foot+10.,1))/45.,-1.,1.);
  float body=.2*facing,face=.5+.5*((.34-body)*a1+.4*a2+(.26+body)*a4),crease=mix(1.,mix(.5+.2*APERTO*(1.-dusk),1.12,smoothstep(.4,.74,c)),mix(.7,1.,edge))*mix(mix(.72,1.38,smoothstep(.3,.7,m0)),1.,edge);
  // Its heads stand out where the sun strikes them; the side in the shade is soft.
  float struck=smoothstep(.12,.55,L.r);crease=mix(1.,crease,mix(.62,1.,struck))*mix(1.,grain,edge*(1.-.6*fuzz)*mix(.4,1.,struck));
  // What comes out on the far side has been scattered so often that it leaves in every
  // direction: even a thick cloud against the sun is a soft light gray, not a stone.
  float turn=smoothstep(.02,.98,face);
  float sunny=(L.r+.1*(1.-L.r))*mix(mix(.66,1.2,turn),mix(.3,1.32,turn),struck)*crease*mix(mix(.72,.56,APERTO*(1.-dusk)),1.,smoothstep(20.,280.,p.y));
  // Straight through a thin edge toward the eye: bright near the sun, never blind.
  // The first 170 m of its way are taken from the skin itself, the rest from the volume.
  vec4 q=clamp(vec4(s,s1,s2,s4)/skin+.12,0.,1.);
  float own=dot(q,vec4(h1,h2,h3-h1,h3-h2))*.5,far=textureLod(luce3,vec3((p.xz+raggio.xz*h3)*(1./${f(TILE)}),clamp((p.y+raggio.y*h3)/corpo.z,0.,1.)),0.).g;
  // (light that is only bent a little on its way comes through 100 m of cloud: a broad silver lining)
  float thin=(.62*exp(-own*corpo.x*.62)+.38*exp(-own*corpo.x*.2))*pow(far,5.);
  sunny*=mix(1.,smoothstep(-.12,.6,L.r),.7*dusk); // (in the evening mostly blue air fills the shade)
  sunny+=phase*thin;
  // (the sky, too, is brighter above and on the side of the sun: that rounds what lies in the shade)
  float sky=L.b*mix(.68+.32*(.5+.5*a3),.46+.54*(.5+.5*a3),struck)*mix(.84,1.16,face)*crease*(1.+.4*dusk*(1.-struck))+L.a*(.25+.36*snowCover);
  // (toward the sun we see the side that only the darker half of the sky lights, and a flat gray
  // floor: as bright as the sky behind it, a far heap was no more than a white outline)
  sky*=mix(1.,(1.-.26*smoothstep(.4,.95,mu))*mix(.58,1.,smoothstep(0.,280.,p.y)),APERTO*(1.-dusk));
  // In the evening a heap is gold where the sun reaches it and blue-violet where it does
  // not; the half shades between would be brown.
  sunny*=mix(1.,smoothstep(.04,.42,sunny),.85*dusk*APERTO);
  // (a white that still has tones above it)
  sunny=mix(.94,1.22,dusk)*sunny/(1.+.27*sunny);
  return vec2(sunny+L.a*.135*max(sun.y,.06)*(1.-.4*dusk),sky);
}
// The same for a broken layer in the sun: the way to the light through the layer
// itself. In the evening it comes in flat and paints the lumps from below.
vec2 litDeck(vec3 p,float s,float foot,float phase){
  float c=cav,od=0.,w=38.,a1=0.,a2=0.;vec3 q=p;
  for(int i=0;i<4;i++){
    q+=radente*w;float k=deck(q,foot+w*.3,i<2?1:0);
    if(i==0)a1=clamp((s-k)/w,-1.,1.);else if(i==1)a2=clamp((s-k)/(2.9*w/1.9),-1.,1.);
    od+=clamp(k*(1./60.)+.25,0.,1.)*w;w*=1.9;
  }
  // Seen from below by day the layer is lit through: its lumps are thick and grey,
  // the lanes between them bright. Light from the side shows the lumps instead.
  float up=clamp((p.y-.2*strato.z)/(.8*strato.z),0.,1.),lamp=smoothstep(.28,.78,c);
  float t=od*.0052,face=.5+.5*(.45*a1+.55*a2),crease=mix(mix(1.45,.62,lamp),mix(.68,1.1,lamp),max(up,dusk));
  float sunny=mix(mix(.24,.12,dusk),1.,exp(-1.5*t))*${rich?'mix(mix(.35,.1,dusk),mix(1.3,1.4,dusk),smoothstep(0.,1.,face))':'mix(.35,1.3,face)'}*crease+phase*exp(-7.*t)*.8;
  // (rich: a band that the low sun strikes on one side is grey within and below, or it is one flat cream)
  return vec2(sunny,(.5+.5*up)*crease${rich?'*mix(1.,mix(.45,1.,exp(-1.5*t)*face),dusk)':''});
}
void main(){
  vec3 d=nubiRay(gl_FragCoord.xy/size,heading);
  o=vec4(0.,0.,0.,1.);velo=alto.x*smoothstep(.3,.78,d.y);
  float hb=strato.x,under=strato.w>.001?min(-25.,strato.y-1.2*tetto.x-fronte.w):-25.;
  float top=max(corpo.z,strato.w>.001?strato.y+strato.z:0.);
  float t0=shellT(hb+under,d.y),t1=min(shellT(hb+top,d.y),t0+mix(70000.,26000.,rainCloud));
  if(t0>170000.)return;
  // A texel high in the sky is taller than wide: the longer side counts, or
  // the edges up there would be saw teeth.
  float tall=1.+${f(KEL)}-${f(KEL)}*gl_FragCoord.y/size.y;
  float t=t0,rad=max(6.2831853/size.x/1.3,${f(.85*(Math.PI/2+DIP)*(1+KEL))}/(tall*tall*size.y)),mu=dot(d,sun);
  float phase=hg(.8,mu)*.25;phase=phase/(1.+phase/1.8);
  float last=t0,sl=-1.,was=0.,D=0.,way=0.;
  bool inside=false;int seek=0,dug=0;vec2 L=vec2(0.);
  // Rain falls out of the clouds in shafts that lean with the wind; every drop on one
  // fall line belongs to one point of the cloud, so its streaks run down by themselves.
  if(caduta>.01&&d.y<.55){
    float most=min(t0,16000.),t2=0.,roof=strato.w>.3?strato.y:0.;
    for(int i=0;i<20;i++){
      // (at the same distances for all rows of the picture: samples that jumped from row
      // to row combed the far rain into level lines)
      if(t2>=most)break;
      float b=(float(i)+1.)/20.,tn=min(most,16000.*b*b),tm=.5*(t2+tn),y=eye.y+tm*d.y-hb;
      // (under a deck they hang from its thickest lumps: the very noise deck() reads there)
      vec2 q=eye.xz+d.xz*tm+drift+VENTO*(roof-y)*.42;
      vec4 n=textureLod(forma,vec3(dot(q,fascia.xy),0.,dot(q,fascia.zw))*${f(1/TILE)}+vec3(.13,.41,.77),0.);
      float k=smoothstep(.7,.86,n.g+.3*(n.r-.6)+.16*(n.a-.5));
      if(fronte.w>1.)k*=1.-smoothstep(.2,1.4,(dot(q,fronte.xy)-fronte.z)*(1./1100.));
      k*=1.-smoothstep(.3,.55,d.y); // (or the last of them would end in an arc)
      if(strato.w<.3){vec4 m=mapAt(q);k*=smoothstep(60.,320.,m.x)*smoothstep(900.,1500.,m.z);}
      if(k>.001){
        float hair=textureLod(fine3,vec3(q*${f(1/FINE)},.4),max(1.,log2(tm*rad*${f(N3/FINE)}))).a;
        // (what is far is a grey sheet, its single streaks are finer than a texel)
        float dD=caduta*k*.0026*mix(.25+1.5*hair,1.,smoothstep(4000.,9000.,tm))*(tn-t2)*smoothstep(700.,2200.,tm),a=exp(-D)*(1.-exp(-dD));
        way+=a*tm*.001;o.rg+=a*vec2(.035,.19);D+=dD;
      }
      t2=tn;
    }
  }
  // Out of a storm front hang two or three curtains of rain that reach the land, dark
  // before the bright strip: two rows, a curtain in every other 4 km of them.
  if(fronte.w>1.){
    vec2 side=vec2(-fronte.y,fronte.x),from=eye.xz+drift;
    float ahead=dot(d.xz,fronte.xy),lean=dot(VENTO,side)*.42;lean=(lean<0.?-1.:1.)*max(abs(lean),.22);
    if(ahead>.2&&d.y<.3)for(int i=0;i<2;i++){
      float tm=(fronte.z-(i==0?2300.:350.)-dot(from,fronte.xy))/ahead,y=eye.y+tm*d.y-hb-strato.y;
      if(tm<1500.||y>0.)continue;
      // (they bend: small drops fall slower and slower and stay behind the wind)
      float s=(dot(from+d.xz*tm,side)-lean*y*(1.-y*.0011))*(1./4300.)+.4+.37*float(i),c=floor(s);
      vec2 h=fract(sin(c*vec2(12.9898,78.233)+vec2(1.7,4.3)+5.1*float(i))*43758.5453);
      // (its streaks run down the way the drops fall and change slowly on it)
      vec4 n=textureLod(forma,vec3(s*1.05,y*(1./9000.),.7),0.),e=textureLod(fine3,vec3(s*1.7,y*(1./5000.),.6),max(1.,log2(tm*rad*(1.7*${f(N3)}/4300.))));
      float v=abs(s-c-.5-.24*(h.x-.5))/mix(.07,.2,h.y)+.7*(n.b-.6)+.3*(e.a-.5);
      float dD=mix(.45,1.7,h.x)*(1.-smoothstep(.15,1.,v))*mix(.6,1.4,e.a)*(1.-smoothstep(-300.,0.,y+160.*(n.a-.5))),a=exp(-D)*(1.-exp(-dD));
      way+=a*tm*.001;o.rg+=a*vec2(.035+.09*phase,.2);D+=dD;
    }
  }
  // (all looks for every machine: with 100 of them a ray that skims a few heads never came to the next cloud, whose rim then was a saw of single texels, or it was not there at all)
  for(int i=0;i<190;i++){
    if(t>t1||D>5.)break;
    float h=eye.y+t*d.y+t*t*(1.-d.y*d.y)*7.86e-8-hb;
    vec3 p=vec3(eye.x+d.x*t+drift.x,h,eye.z+d.z*t+drift.y);
    // Rays that skim many heads grow bolder, so that all of them arrive, and
    // blunter with it: what a step can miss must not be there.
    float haste=1.+.014*float(max(0,i-80)),foot=t*rad*haste*haste,s,den=dens(p,foot,${lite?1:2},s),free=stride;
    float fineStep=max(mix(${lite?'14.,34.':'7.,24.'},strato.w),t*mix(${lite?'.0024,.005':'.0011,.0032'},strato.w));
    if(den<=0.&&was<=0.){
      inside=false;last=t;sl=s;
      t+=clamp(-s*free,fineStep*mix(1.,1.8,clamp(t*.00007,0.,1.))*haste,3000.);
      continue;
    }
    // Land on the surface itself, by the depths on both sides of it.
    if(!inside){
      if(s>2.+foot*.4&&t-last>2.&&seek<8){seek++;t=mix(last,t,(seek&1)==1?clamp(sl/min(-1e-3,sl-s),.05,.9):.5);continue;}
      facing=${rich?'s<0.?.6:':''}smoothstep(.12,.6,(s-sl)/max(1.,t-last));${rich?' // (its coat has no side)':''}
      inside=true;seek=0;
    }
    float roofed=strato.w>.001?min(1.,strato.w*2.5)*smoothstep(-1.3*tetto.x-fronte.w,-.3*tetto.x-fronte.w,h-strato.y):0.;
    // (the clear air before the surface is none of the cloud: counted in, it drew contour lines)
    float dD=.5*(was+den)*(was>0.?t-last:min(t-last,1.5*max(0.,s)+1.)),a=exp(-D)*(1.-exp(-dD));
    way+=a*t*.001;
    if(roofed<.97&&den>0.)L=lit(p,s,foot,phase,mu)*mix(1.,.34,strato.w*max(rainCloud,step(1.,fronte.w)));
    o.rg+=a*(1.-roofed)*L;
    if(roofed>0.){
      // Under a closed deck: daylight diffused through it. Hanging lumps hold
      // more water and are darker than the gaps between them.
      float thin=clamp(.5+(h-.5*(t-last)*d.y-strato.y)/(1.05*tetto.x),0.,1.);
      vec2 R=vec2(.35,mix(.54,1.3,snowCover))*mix(tetto.z,tetto.w,thin*thin*(3.-2.*thin));
      // (the low sun behind a front comes through its torn edge)
      if(fronte.w>1.)R.x+=1.3*phase*exp(-max(0.,s)*.016)*smoothstep(.1,.9,(strato.y-h)/fronte.w);
      if(alto.x>.01)R=mix(R,litDeck(p-vec3(0.,strato.y,0.),s,foot,phase),alto.x);
      o.rg+=a*roofed*R;
    }
    D+=dD;dug++;last=t;was=den;
    if(den<=0.){inside=false;sl=s;t+=fineStep*.6;continue;}
    // (the first step is counted from the surface, not from where the search came to rest)
    t+=max(fineStep,min((.25+.3*D)/den,mix(1.4*fineStep,60.,smoothstep(.1,1.6,D))))*(1.+.03*float(dug))*haste-(dug==1?min(1.2*max(s,0.),.6*fineStep):0.);
  }
  o.b=way;o.a=exp(-D);
  // Far heaps dissolve into the sky behind them, as in real haze.
  float away=o.a<1.?1.-exp(-pow(o.b/(1.-o.a)/mix(24.-4.*APERTO,15.,max(rainCloud,.35*dusk)),1.35)):0.;
  o.rgb*=1.-away;o.a=mix(o.a,1.,away);
}`
// Shadow of the clouds on the plane of their base, seen along the sun.
const caster=head+density+/*glsl*/`
uniform vec3 fall;uniform vec2 centre;out vec4 o;
void main(){
  // The square is tiled: texel to the nearest congruent point of the centre.
  vec2 w=gl_FragCoord.xy/512.*${f(CAST)};
  w+=${f(CAST)}*floor((centre-w)/${f(CAST)}+.5);
  float od=0.,s,n=20.,top=max(corpo.z,1.);
  for(int i=0;i<20;i++){
    float y=(float(i)+.5)/n*top;
    od+=dens(vec3(w.x+fall.x*y,y,w.y+fall.y*y),40.,0,s)*top/n*fall.z;
    if(od>9.)break;
  }
  o=vec4(exp(-od*.45));
}`
// High ice cloud over one TILE, x along its own wind: r mares' tails, g and b
// soft noise (bend and patches, veil). Ice falls out of small heads and is
// drawn into long tails, which curve away as the wind drops below; thin tails
// gather inside the broad ones like combed hair.
const veli=head+noise+/*glsl*/`
out vec4 o;
float streaks(vec2 p,ivec2 n,int s,float len,float wide,float share,float bend){
  vec2 q=p*vec2(n);ivec2 i=ivec2(floor(q));float v=0.;
  // (a tail curves up over several rows: looked for in the nearest only, it ended in a straight seam)
  for(int y=-4;y<=1;y++)for(int x=-4;x<=1;x++){
    ivec2 c=i+ivec2(x,y);ivec3 k=ivec3(((c%n)+n)%n,s);
    vec3 h=rnd(k,s),g=rnd(k,s+9);
    if(h.z>share)continue;
    vec2 d=q-vec2(c)-h.xy;
    float a=d.x/(len*(.35+.9*g.x));
    if(a<-.2||a>2.6)continue;
    float t=max(a,0.),w=wide*(.5+.9*g.z)*(.55+.8*t)*smoothstep(-.12,.1,a+.02),e=d.y-bend*(.3+g.y)*t*t/(1.+.3*t);
    v+=(1.-h.z/share*.7)*smoothstep(-.12,.08,a)*exp(-t*1.5)*(1.-smoothstep(1.5,2.6,a))*exp(-e*e/max(1e-5,w*w));
  }
  return v;
}
void main(){
  vec2 p=gl_FragCoord.xy/vec2(${f(ICE)},${f(2*ICE)});
  float g=clamp(.5+.95*fbm(vec3(p,.35),3,24),0.,1.),b=clamp(.5+.95*fbm(vec3(p,.62),5,29),0.,1.);
  // No fibre is ruled: whole fields of them turn, each one sways.
  vec2 q=p+vec2(.012*perlin(vec3(p,.9),7,8),.03*perlin(vec3(p,.2),5,5)+.011*perlin(vec3(p,.45),12,7)+.0022*perlin(vec3(p,.7),31,6));
  float broad=streaks(q,ivec2(4,15),3,.85,.3,.5,.5)+.6*streaks(q+.31,ivec2(6,31),4,.9,.34,.4,.4);
  float mid=streaks(q,ivec2(10,83),5,1.,.3,.6,.35)+.7*streaks(q+.17,ivec2(15,151),6,1.,.33,.6,.3);
  float thin=streaks(q,ivec2(19,331),7,1.1,.34,.7,.4)+.6*streaks(q+.23,ivec2(29,619),8,1.1,.42,.7,.4);
  // Mostly soft veil, combed here and there; a tail frays where the air is dry.
  float body=1.-exp(-broad*1.3),hair=mid*.62+thin*.3,torn=smoothstep(.34,.62,.5+1.1*fbm(vec3(q*vec2(1.,2.),.15),9,41));
  float t=body*(.12+.62*torn)*(.42+hair*(.42+.6*b));
  o=vec4(1.-exp(-t*1.15),g,b,1.);
}`

// ---- clear sky: Rayleigh, haze and ozone with all scattering orders
// (Hillaire 2020). Transmittance and the multiple-scattering term are
// independent of the sun and drawn once; the sky table itself (azimuth from
// the sun x elevation, rows bunched at the horizon) when the sun has moved.
const media=head+/*glsl*/`
const float Rg=6360.,Rt=6460.;
uniform float haze;out vec4 o;
void medium(float h,out vec3 sR,out float sM,out vec3 ext){
  float dR=exp(-h/8.),dM=exp(-h/1.2)*haze,dO=1.25*max(0.,1.-abs(h-25.)/15.);
  sR=vec3(5.802e-3,13.558e-3,33.1e-3)*dR;sM=3.996e-3*dM;
  ext=sR+4.44e-3*dM+vec3(.65e-3,1.881e-3,.085e-3)*dO;
}
float toTop(float r,float mu){return max(0.,-r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+Rt*Rt)));}
float toGround(float r,float mu){float c=r*r*(mu*mu-1.)+Rg*Rg;return mu<0.&&c>=0.?max(0.,-r*mu-sqrt(c)):-1.;}
`
const transmit=media+/*glsl*/`
void main(){
  vec2 t=(gl_FragCoord.xy-.5)/vec2(255.,63.);
  float H=sqrt(Rt*Rt-Rg*Rg),rho=H*t.y,r=sqrt(rho*rho+Rg*Rg);
  float a=Rt-r,b=rho+H,d=a+t.x*(b-a),mu=d<=0.?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);
  float L=toTop(r,mu);vec3 od=vec3(0.),sR,e;float sM;
  for(int i=0;i<48;i++){
    float x=(float(i)+.5)/48.*L;
    medium(sqrt(r*r+x*x+2.*r*x*mu)-Rg,sR,sM,e);od+=e*L/48.;
  }
  o=vec4(exp(-od),1.);
}`
const transGLSL=/*glsl*/`
uniform sampler2D aria;
vec3 trans(float r,float mu){
  float H=sqrt(Rt*Rt-Rg*Rg),rho=sqrt(max(0.,r*r-Rg*Rg)),d=toTop(r,mu),a=Rt-r,b=rho+H;
  return textureLod(aria,(vec2((d-a)/(b-a),rho/H)*vec2(255.,63.)+.5)/vec2(256.,64.),0.).rgb;
}
vec3 sunAt(float r,float mu){return trans(r,mu)*smoothstep(-.012,.004,mu+sqrt(max(0.,1.-Rg*Rg/(r*r))));}
`
const multiple=media+transGLSL+/*glsl*/`
void main(){
  vec2 t=(gl_FragCoord.xy-.5)/31.;
  float ms=t.x*2.-1.,r=Rg+.01+t.y*(Rt-Rg-.02);
  vec3 s=vec3(sqrt(max(0.,1.-ms*ms)),ms,0.),L2=vec3(0.),F=vec3(0.);
  for(int k=0;k<64;k++){
    float cy=1.-2.*(float(k)+.5)/64.,sy=sqrt(1.-cy*cy),a=float(k)*2.39996;
    vec3 d=vec3(cos(a)*sy,cy,sin(a)*sy),T=vec3(1.),sR,e;float sM;
    float g=toGround(r,d.y),L=g>0.?g:toTop(r,d.y),dt=L/20.;
    for(int i=0;i<20;i++){
      vec3 p=vec3(0.,r,0.)+d*(float(i)+.5)*dt;float q=length(p);
      medium(q-Rg,sR,sM,e);
      vec3 sc=sR+sM,x=exp(-e*dt),I=(1.-x)/max(e,1e-9);
      L2+=T*sc*sunAt(q,dot(p,s)/q)*I*.0795775;F+=T*sc*I;T*=x;
    }
    if(g>0.){vec3 p=vec3(0.,r,0.)+d*g;float m=dot(normalize(p),s);L2+=T*sunAt(Rg+.01,m)*max(0.,m)*vec3(.13,.11,.07)*.3183099;}
  }
  o=vec4(L2/64./(1.-F/64.),1.);
}`
const skyTable=media+transGLSL+/*glsl*/`
uniform sampler2D ordini;uniform float sunY;
void main(){
  // Lower half: molecules and all higher orders, phase applied. Upper half:
  // haze without its phase; the lookup applies the sharp lobe per pixel.
  vec2 q=gl_FragCoord.xy-.5;bool upper=q.y>=128.;if(upper)q.y-=128.;
  float phi=q.x/63.*3.14159265,v=q.y/127.,el=-.06+1.6307963*v*v;
  vec3 d=vec3(cos(el)*sin(phi),sin(el),cos(el)*cos(phi)),s=vec3(0.,sunY,sqrt(1.-sunY*sunY));
  float r=Rg+.5,g=toGround(r,d.y),L=g>0.?g:toTop(r,d.y),mu=dot(d,s),last=0.;
  vec3 A=vec3(0.),M=vec3(0.),T=vec3(1.),sR,e;float sM;
  for(int i=0;i<40;i++){
    float x=(float(i)+1.)/40.,b=L*x*x,dt=b-last,m=.5*(last+b);last=b;
    vec3 p=vec3(0.,r,0.)+d*m;float k=length(p),ms=dot(p,s)/k;
    medium(k-Rg,sR,sM,e);
    vec3 x1=exp(-e*dt),I=T*(1.-x1)/max(e,1e-9),su=sunAt(k,ms);
    vec3 ps=textureLod(ordini,(vec2(ms*.5+.5,(k-Rg)/(Rt-Rg))*31.+.5)/32.,0.).rgb;
    A+=I*(sR*su*.0596831*(1.+mu*mu)+(sR+sM)*ps);
    M+=I*sM*su;T*=x1;
  }
  o=vec4(upper?M:A,1.);
}`

// ---- what the scene shaders see ----
// One fetch: the shadow of the very clouds in the sky, in the wind frame.
export const nubiShade=/*glsl*/`
uniform sampler2D nubiOmbra;
uniform vec4 nubiFall;  // slope of the sun ray (xz per metre up), height of the shadow plane, strength
uniform vec2 nubiWind;
float cloudShade(vec3 p){
  float k=nubiFall.w*(1.-under);
  if(k<.004)return 1.;
  vec2 w=p.xz+nubiFall.xy*(nubiFall.z-p.y)+nubiWind;
  return 1.-k*(1.-textureLod(nubiOmbra,w*${f(1/CAST)},0.).r);
}
`
export const nubiSky=/*glsl*/`
uniform sampler2D nubiA,nubiB,nubiVeli;
uniform vec3 nubiFromA,nubiFromB;  // travel through the cloud field since each panorama (m)
uniform vec4 nubiHead;             // ground directions they are centred on
uniform vec3 skyFill,nubiKey,nubiFill,nubiRim,nubiRose; // sunlight and sky light on the clouds; their tint near the sun and far from it
uniform vec4 nubiMix;              // weight of B, reference height, ice cloud, milky sheet
uniform vec4 nubiIce;              // offset in the frame of the ice wind (m), its direction
uniform vec4 nubiReise;            // a contrail in that frame: normal, place (m), strength
uniform vec4 cloudShape;           // w: share of the overcast (LightRig)
uniform float nubiDim;             // the photographer's filter over a bright sky, views only
uniform vec4 stormGap,flash;       // storm: bright gap at the horizon, lightning in the deck
float filtro(){return passId<1.5?nubiDim:1.;}
// Radiance of the clear sky.
vec3 skyRadiance(vec3 d){
  float e=asin(clamp(d.y,-.06,1.));
  float v=sqrt(sat((e+.06)*${f(1/1.6307963)}));
  vec2 hs=sun.xz*inversesqrt(max(1e-6,dot(sun.xz,sun.xz)));
  vec2 hd=d.xz*inversesqrt(max(1e-8,dot(d.xz,d.xz)));
  float phi=acos(clamp(dot(hs,hd),-1.,1.))*.31830989;
  vec2 uv=vec2((phi*63.+.5)/64.,(v*127.+.5)/256.);
  vec3 ray=textureLod(skyLut,uv,0.).rgb,mie=textureLod(skyLut,uv+vec2(0.,.5),0.).rgb;
  float mu=dot(d,sun);
  // Cornette-Shanks, g .8: the aureole.
  float pm=.1193662*.36/2.64*(1.+mu*mu)/pow(max(1e-4,1.64-1.6*mu),1.5);
  // Large haze droplets: a second, tight lobe within a few degrees.
  pm=pm*.86+.14*.0795775*.0975/pow(max(1e-5,1.9025-1.9*mu),1.5);
  // The glow has the colour of the direct sun; laid over blue that is mauve. A camera
  // set to daylight sees it white: from gold through cream to blue, never lavender.
  vec3 c=max((ray+mie*pm*vec3(.955,1.115,1.03))*vec3(NUBI_SKY),vec3(0.));
  // Nor may the seam between gold and blue turn green.
  float half2=.5*(c.r+c.b);
  c.g=min(c.g,mix(c.g,half2*1.05+.42*max(0.,c.r-c.b),.8));
  return c*filtro();
}
float shellT(float H,float dy){
  float c=max(1.,H-eyePos.y),a=(1.-dy*dy)*7.86e-8;
  return 2.*c/(dy+sqrt(max(0.,dy*dy+4.*a*c)));
}
vec2 nubiUV(vec3 q,vec2 h){
  float l=max(1e-4,length(q.xz)),x=(q.z*h.x-q.x*h.y)/l,z=dot(q.xz,h)/l;
  float e=(atan(q.y,l)+${f(DIP)})*${f(1/(Math.PI/2+DIP))};
  return vec2(.5+(atan(x,z)+${f(FOV)}*x)*.15915494,sat(${f(1+KEL)}*e/(1.+${f(KEL)}*e)));
}
vec4 nubiOne(sampler2D map,vec3 from,vec2 h,vec3 d,float t,float lod,vec3 key,vec3 fill){
  // First how far the cloud is, from a coarse level, then the cloud itself.
  vec4 z=textureLod(map,nubiUV(d*t+from,h),log2(float(textureSize(map,0).x)*.0027));
  t=(z.b*1000.+t*.03)/(1.03-z.a);
  z=textureLod(map,nubiUV(d*t+from,h),lod);
  return vec4(key*z.r+fill*z.g,z.a);
}
vec3 evening(float mu){return mix(mix(nubiRose,vec3(1.),smoothstep(-.45,.6,mu)),nubiRim,smoothstep(.72,.985,mu));}
// Radiance of the clouds along d (premultiplied) and what they let through.
vec4 nubiAt(vec3 d){
  float t=shellT(nubiMix.y,d.y),lod=passId<.5?(skyNoDisc>.5?2.:0.):passId<1.5?.6:1.6;
  // The colours of the evening stand in their order round the sun: pale gold, gold,
  // orange, rose; the sky fills the shade, blue-gray.
  vec3 key=nubiKey*evening(dot(d,sun)),fill=nubiFill;
  vec4 b=nubiOne(nubiB,nubiFromB,nubiHead.zw,d,t,lod,key,fill);
  if(nubiMix.x<=.995)b=mix(nubiOne(nubiA,nubiFromA,nubiHead.xy,d,t,lod,key,fill),b,nubiMix.x);
  return vec4(b.rgb*filtro(),b.a);
}
float hgN(float g,float mu){return (1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);}
vec3 iceCloud(vec3 d,vec3 c){
  if(nubiMix.z<.01||d.y<.004)return c;
  float t=shellT(9200.,d.y);
  vec2 w=eyePos.xz+d.xz*t;w=vec2(w.x*nubiIce.z+w.y*nubiIce.w,w.y*nubiIce.z-w.x*nubiIce.w)+nubiIce.xy;
  float lod=max(0.,log2(t*.00042*inversesqrt(max(d.y,.03))*${f(2*ICE/TILE)}))+(passId>.5?1.5:0.);
  vec4 b=textureLod(nubiVeli,w*${f(1/(2*TILE))}+.37,5.);
  vec4 a=textureLod(nubiVeli,w*${f(1/TILE)}+vec2(0.,(b.g-.5)*.1),lod);
  // Fields of tails with clear lanes, a thin milky sheet around the thick ones.
  float patchy=smoothstep(.78-.6*nubiMix.z,1.08-.5*nubiMix.z,b.b);
  // (beyond 1 the sheet closes: the high overcast of a snowy day, with the sun behind it)
  float chiuso=sat(nubiMix.w-1.);
  float k=a.r*patchy+nubiMix.w*smoothstep(.35-.5*chiuso,.8-.4*chiuso,b.b+.25*(a.g-.5))*(.34+.2*a.b);
  // Seldom an old contrail, spread by the wind and broken.
  if(nubiReise.w>0.){
    float q=dot(w,nubiReise.xy)-nubiReise.z+(b.g-.5)*2600.;q-=${f(TILE)}*floor(q*${f(1/TILE)}+.5);
    k+=nubiReise.w*exp(-q*q/sq(38.+.0035*t+170.*a.b*a.b))*smoothstep(.36,.7,b.b+.8*(a.b-.5))*(.3+1.1*a.g*a.g)*smoothstep(.12,.34,d.y); // (low in the sky it would be a scratch)
  }
  k=sat(k)*smoothstep(.004,.1,d.y);
  float mu=dot(d,sun);
  vec3 col=(keyLight*evening(mu)*(.34+.1*hgN(mix(.7,.5,chiuso),mu))+skyFill*.75)*filtro();
  // Its crystals bend the light by 22 degrees, red the least: the ring round a winter sun. (Faint: where trees and slopes leave a piece of it only, a clear line looked like a scratch in the sky.)
  if(chiuso>.01){vec3 r=acos(clamp(mu,-1.,1.))*57.2958-vec3(21.7,22.,22.4);col*=mix(1.,.62,chiuso)*(1.+.09*chiuso*smoothstep(-1.5,.9,r)*exp(-max(r,vec3(0.))*.28));}
  return mix(c,col,k*.62);
}
vec3 air(vec3 d,float u){
  vec3 sky=skyRadiance(d),haze=fogTint(d);
  float o=max(cloudShape.w,rainCloud),gap=0.,shut=1.-o;
  // Under the edge of a front the low sky shines through.
  if(stormGap.w>.01){
    vec2 h=d.xz*inversesqrt(max(1e-6,dot(d.xz,d.xz)));
    float a=acos(clamp(dot(h,stormGap.xy),-1.,1.))/max(.1,stormGap.z);
    gap=stormGap.w*exp(-a*a*1.6)*exp(-max(d.y,0.)*max(d.y,0.)*26.);o*=1.-.8*gap;
  }
  // The last degrees pass through the same haze as the far ridges.
  sky=mix(sky,haze,exp(-max(d.y,0.)*13.)*.68);
  sky=mix(sky,haze*.96,o*.85);
  // (the haze before a far heap lets a little sky through, but never the ice behind it)
  vec4 cl=nubiAt(d);
  // (while it snows out of the high sheet its veil hangs before the low heaps too, as before the mountains)
  cl=mix(cl,vec4(0.,0.,0.,1.),.5*sat(nubiMix.w-1.));
  sky=mix(sky,iceCloud(d,sky),smoothstep(.12,.8,cl.a));
  // On the side the light comes from a rain deck is thinner toward the horizon: a
  // bright strip there, and the shafts of rain stand dark before it.
  // (it follows the deck, not the light: the veil before the hills is there as soon as the deck is)
  float low=(stormGap.w>.01?smoothstep(.5,1.,rainCloud):smoothstep(.12,.6,rainCloud))*(1.-snowCover),front=sat(stormGap.w*1.6-.6);
  if(low+front>.001){
    float y=max(d.y-.01,0.),to=dot(d.xz,sun.xz)*inversesqrt(max(1e-6,dot(d.xz,d.xz)*dot(sun.xz,sun.xz)));
    // (a storm has its bright strip under the front, and a gray one on the other side)
    y=(low*(1.-.7*front)*(.12+.62*smoothstep(-.35,.95,to))+.38*front*(1.-smoothstep(-.5,.35,to)))*exp(-y*y*52.);sky*=1.+y;cl.rgb*=1.+.8*y;
  }
  vec3 color=min(sky*cl.a+cl.rgb,vec3(64.));
  // It rains between here and the deck too: low over the land both are one
  // grey, a shade lighter than the ridges that stand in it. (Right over the horizon it is all veil: the far shore of the Hudson was a pale band there.)
  if(terrainLightRect.w>.5){
    // (While the deck opens, the air before the hills is in the light again and the cloud behind them is not yet. The sky low behind them has as much of that air
    // before it as the farthest of them: without it a peak over the lake stood white against the dark, NY-73 at 5500 m.)
    float basso=stormGap.w>.01?0.:(1.-exp(-480.*rainVeil.y/max(d.y,.02)))*(1.-smoothstep(.05,.17,d.y))*(1.-smoothstep(.7,.92,rainCloud))*(1.-snowCover);
    color=mix(color,haze*1.07,max(basso,mix(mix(.97,.64,smoothstep(.01,.1,d.y)),.5,front)*low*(1.-smoothstep(.0,mix(.26,.17,front),d.y))*(1.-gap)*(1.-.7*front)));
  }
  // Lightning far inside the deck: a glow that shows its lumps.
  if(flash.w>.001){
    float m=1.-dot(d,flash.xyz);
    color+=vec3(.74,.82,1.08)*flash.w*(1.-cl.a)*(.3+3.*dot(cl.rgb,vec3(.33)))*(3.2*exp(-m*90.)+.8*exp(-m*14.));
  }
  // The solar disc, 0.53 degrees, limb-darkened, behind the cloud.
  float s=dot(d,sun),rr=sqrt(max(0.,2.*(1.-s)))*214.6;
  float disc=(1.-smoothstep(.85,1.,rr))*(1.-.55*(1.-sqrt(max(0.,1.-rr*rr))));
  color+=sunDisc*disc*cl.a*(1.-skyNoDisc)*shut;
  return max(color,vec3(0.));
}
`.replace('NUBI_SKY',real?'11.6,11.1,11.7':'14.5,13.9,14.6')

const V2=T.Vector2,V3=T.Vector3,V4=T.Vector4
const {min,max,abs,sin,cos,hypot,floor}=Math
const mix=(a,b,k)=>a+(b-a)*k
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const mod=(x,n)=>x-n*floor(x/n)

// The weathers. heaps: [cells per tile, share of cells, radius / cell,
// height / radius] for large, middling and small heaps; lengths in metres.
export const presets={
  // A few photogenic heaps under a deep blue sky, mares' tails above. They
  // stand in groups, broader than high, with half the horizon empty.
  dry:{heaps:[[9,.5,.36,1.],[19,.5,.36,.78],[53,.5,.46,.55]],patch:1,group:1,least:70,seed:463,vigour:.8,base:1600,sigma:.055,edge:190,relief:1,ice:.62,ripple:0,away:4600},
  // Evening: long bands of high cloud that the sun paints from below, a few heaps
  // on the horizon, ice above.
  dusk:{heaps:[[9,.22,.36,.95],[19,.22,.36,.75],[53,.2,.4,.5]],patch:1,group:1,least:90,seed:463,vigour:.7,base:1700,sigma:.055,edge:150,relief:1,ice:.85,ripple:.15,
    deck:.46,lift:1700,depth:360,lumps:130,lit:1,part:.75,skin:70,wide:240,bands:[4,2,-4,8],away:9000,opens:1.6,room:9000},
  // Early morning: fields of small high cloud, a thin sheet of ice above.
  dawn:{heaps:[[9,.0,.33,.7],[19,.16,.36,.5],[53,.2,.4,.4]],patch:1,group:1,least:90,seed:4,vigour:.4,base:1500,sigma:.05,edge:130,relief:.85,ice:.95,ripple:.5,
    deck:.4,lift:2300,depth:260,lumps:75,lit:1,part:.75,skin:60,wide:230,bands:[10,5,-7,14],away:7000,opens:2.6,room:3000},
  // Broken towers after the front, bright gaps between them.
  after:{heaps:[[7,.85,.33,1.15],[13,.3,.33,1.],[31,.05,.3,.5]],patch:.8,least:400,seed:11,vigour:.75,base:1250,sigma:.06,edge:220,relief:1.05,ice:.45,ripple:0,away:4600},
  // A dark, uneven ceiling with shreds of scud under it.
  // (no heaps under a closed cover: one alone before the grey hangs there like a saucer)
  rain:{heaps:[[19,0,.24,.32],[43,0,.27,.4],[97,0,.3,.5]],patch:.75,seed:5,vigour:.12,base:560,sigma:.03,edge:50,relief:1,ice:0,ripple:0,deck:1,lift:330,depth:1500,lumps:320,shadeLow:.2,shadeHigh:1.2,fall:1.15},
  // A front: a dark, torn deck that ends in a shelf, shreds of scud under it.
  // (no heaps under it: before its torn edge they were smooth lumps)
  storm:{heaps:[[13,0,.3,.3],[29,0,.3,.32],[61,0,.34,.4]],patch:.75,least:190,seed:5,vigour:.02,base:430,sigma:.03,edge:55,relief:1.1,ice:0,ripple:0,deck:.9,lift:520,depth:2300,lumps:400,shadeLow:.16,shadeHigh:1.25,skin:150,wide:520,shelf:420,fall:1.2},
  // One low, luminous sheet.
  snow:{heaps:[[19,0,.24,.3],[41,0,.27,.4],[97,0,.3,.5]],patch:.5,seed:7,vigour:.15,base:680,sigma:.03,edge:55,relief:.8,ice:0,ripple:0,deck:1,lift:160,depth:900,lumps:130,shadeLow:.84,shadeHigh:1.16},
  // The morning after the snow: broken fields of low heaps.
  // Above them a high overcast: flakes do not fall out of a blue sky.
  clearing:{heaps:[[9,.62,.4,.5],[21,.6,.38,.46],[53,.5,.4,.42]],patch:.8,least:120,seed:9,vigour:.3,base:950,sigma:.055,edge:180,relief:.95,ice:.5,ripple:1.8,away:3600}
}
// Every road has its own sky.
const cieli={
  // Bolton Landing: many small flat heaps in the lake wind
  ny9n:{dry:{heaps:[[9,.28,.35,.8],[21,.6,.36,.62],[59,.56,.48,.5]],seed:29,base:1350,ice:.35},dusk:{seed:29,deck:.47},
    // (mornings: a thin sheet of small cloud over the lake)
    dawn:{seed:29,deck:.45,lift:1900,lumps:60,bands:[8,4,-7,14]},after:{seed:31},clearing:{seed:33}},
  // Cascade Pass: towers over the High Peaks
  ny73:{dry:{trail:.5,heaps:[[7,.6,.3,1.3],[19,.42,.35,.9],[53,.4,.46,.55]],seed:71,base:1700,ice:.5},dusk:{seed:71,deck:.24,lift:2300,ice:1.05,away:5600,heaps:[[7,.5,.32,1.2],[19,.4,.35,.85],[53,.3,.42,.5]],bands:[6,3,-6,12]},
    dawn:{seed:71,deck:.27,lift:2700,ice:1.05,bands:[6,3,-8,16],opens:0,away:0},after:{seed:73,heaps:[[7,.8,.32,1.3],[13,.35,.33,1.05],[31,.08,.32,.55]]},clearing:{seed:75}},
  // Storm King: broad heaps with level floors over the Hudson
  ny218:{dry:{heaps:[[8,.62,.38,.85],[19,.5,.36,.72],[53,.45,.46,.5]],seed:113,base:1300,ice:.55},dusk:{seed:113,deck:.45,lift:900,depth:300,lumps:105,wide:300,base:1400,bands:[3,1,-3,9]},
    // (low bars of stratus over the river)
    dawn:{seed:113,deck:.4,lift:500,depth:210,lumps:55,skin:80,wide:320,base:1050,bands:[3,1,-4,12],ice:.7},after:{seed:117},clearing:{seed:119}},
  // Kaaterskill Clove: a wall of towers, warm haze
  ny23a:{dry:{heaps:[[8,.6,.33,1.3],[19,.45,.35,.85],[53,.45,.46,.55]],seed:211,base:1450,ice:.7},dusk:{seed:211,deck:.12,ice:1.,away:5600,heaps:[[8,.55,.35,1.05],[19,.5,.36,.8],[53,.4,.44,.5]]},
    // (hardly a cloud, only high ice)
    dawn:{seed:211,deck:.14,ice:1.15,ripple:.35},after:{seed:213,heaps:[[8,.8,.33,1.2],[15,.4,.33,.95],[31,.1,.32,.5]]},clearing:{seed:215}},
  // The summit road looks across at a low fair-weather field
  whiteface:{dry:{trail:.6,heaps:[[13,.5,.36,.62],[27,.55,.36,.52],[61,.5,.48,.45]],seed:307,base:1500,ice:.8},dusk:{seed:307,deck:.33,lift:2600,lumps:80,depth:260,ice:1.15,bands:[8,4,-7,14]},
    dawn:{seed:307,deck:.32,lift:2500,ice:1.1,bands:[4,2,-6,12]},after:{seed:311,heaps:[[9,.75,.33,.95],[17,.4,.33,.8],[37,.15,.32,.5]]},clearing:{seed:313}}
}
// Where the field stands when a drive begins: x,z in steps of 256 m, for a dry
// sky, after rain and after snow, each in the morning, afternoon and evening.
// Searched with the game's own shadow map over the whole tile: the road and its
// best views lie in the sun, also for a car that takes ten minutes, and groups
// of heaps stand in the picture.
const places={
  ny9n:[186,50, 170,98, 185,84, 70,22, 72,25, 52,33, 0,0, 154,190, 167,4],
  ny73:[62,114, 174,47, 146,154, 102,54, 123,48, 113,47, 0,0, 168,88, 167,95],
  ny218:[160,135, 161,129, 141,180, 11,167, 31,123, 181,129, 0,0, 103,105, 67,120],
  ny23a:[56,140, 46,167, 129,175, 128,30, 114,13, 115,14, 0,0, 184,177, 185,180],
  whiteface:[1,180, 184,44, 5,174, 149,127, 150,126, 163,29, 0,0, 107,116, 175,25],
  ny86:[89,3, 103,106, 29,43, 31,171, 160,73, 166,48, 0,0, 151,57, 121,35]
}
const numbers=['away','opens','room','trail','least','patch','group','seed','vigour','base','sigma','edge','relief','ice','ripple','deck','lift','depth','lumps','shadeLow','shadeHigh','lit','part','skin','wide','shelf','fall']
const usual={away:0,opens:0,room:6000,trail:0,least:0,group:0,deck:0,lift:0,depth:900,lumps:150,shadeLow:.8,shadeHigh:1.1,lit:0,part:0,skin:150,wide:420,shelf:0,fall:0}
const plain=p=>{const o={heaps:p.heaps.map(h=>[...h]),bands:p.bands??[3,0,0,3]};for(const k of numbers)o[k]=p[k]??usual[k];return o}
function between(a,b,k){
  if(k<=0)return plain(a)
  if(k>=1)return plain(b)
  const A=plain(a),B=plain(b),o={heaps:A.heaps.map((h,i)=>[h[0],...[1,2,3].map(j=>mix(h[j],B.heaps[i][j],k))]),bands:(A.deck>.05&&k<.5?A:B).bands}
  for(const n of numbers)o[n]=n==='seed'?A.seed:mix(A[n],B[n],k)
  return o
}

export class Nubi{
  constructor(u){
    this.u=u
    const U=value=>({value})
    Object.assign(u,{nubiA:U(null),nubiB:U(null),nubiVeli:U(null),nubiOmbra:U(null),
      nubiFromA:U(new V3()),nubiFromB:U(new V3()),nubiHead:U(new V4(0,-1,0,-1)),nubiMix:U(new V4(1,1900,0,0)),
      nubiFall:U(new V4(0,0,1650,0)),nubiWind:U(new V2()),nubiKey:U(new V3(1,1,1)),nubiFill:U(new V3(.3,.35,.45)),nubiRim:U(new V3(1,1,1)),nubiRose:U(new V3(1,1,1)),nubiIce:U(new V4(0,0,1,0)),nubiReise:U(new V4(1,0,0,0)),nubiDim:U(1)})
    // Storm (set by pioggia.js): the bright gap under the front (direction xz, half
    // width, strength) and the lightning inside the deck (direction, strength).
    u.stormGap??=U(new V4());u.flash??=U(new V4(0,1,0,0));u.skyFill??=u.bounce
    this.off=new V2(0,0)       // drift of the cloud field, metres
    this.time=null
    this.veer=[cos(.95),sin(.95)] // direction of the ice cloud in the world
    this.next=0;this.made=0;this.sunY=9;this.key='';this.sunWas=new V3();this.dir=new V3()
    // The mean course of the road (an axis: there and back count alike).
    {let a=0,b=0;if(real)for(let d=100;d<LENGTH;d+=200){const h=2*heading(d);a+=cos(h);b+=sin(h)}
      const h=.5*Math.atan2(b,a);this.road=new V2(sin(h),-cos(h))}
    this.at=new V3();this.glim=new V3();this.stood=null // last eye point; the place the field started from
    this.ready=false
    this.width=4096;this.height=768;this.strips=64
  }
  // Noise, tables and programs. Everything here happens behind the loader.
  async prepare(r){
    if(this.ready)return
    const raw=(name,fragmentShader,uniforms)=>{
      const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:quad,fragmentShader,uniforms,depthTest:false,depthWrite:false})
      m.name='Nubi / '+name;return m}
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    this.mesh=new T.Mesh(geometry);this.mesh.frustumCulled=false
    this.scene=new T.Scene();this.scene.add(this.mesh);this.scene.matrixWorldAutoUpdate=false
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const U=value=>({value}),u=this.u
    const flat=(w,h,type,o={})=>new T.WebGLRenderTarget(w,h,{type,depthBuffer:false,stencilBuffer:false,generateMipmaps:false,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,...o})
    const cube=name=>{const t=new T.WebGL3DRenderTarget(N3,N3,N3,{depthBuffer:false,stencilBuffer:false,generateMipmaps:false,
      minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})
      t.texture.wrapR=T.RepeatWrapping;t.texture.name='Nubi / '+name;return t}
    this.forma=cube('billows');this.fine=cube('fine billows')
    this.map=flat(HEAPS,HEAPS,T.HalfFloatType,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})
    this.ombra=flat(512,512,T.HalfFloatType,{format:T.RedFormat,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})
    this.veli=flat(ICE,2*ICE,T.UnsignedByteType,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter,anisotropy:8})
    // Cells of 96 m across; layers of some 80 m (twice that in the light game).
    this.cells=lite?[256,16]:[512,32]
    const cave=(format,mips)=>{const t=new T.WebGL3DRenderTarget(this.cells[0],this.cells[0],this.cells[1],{format,depthBuffer:false,stencilBuffer:false,generateMipmaps:false,
      minFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});t.texture.wrapR=T.ClampToEdgeWrapping;return t}
    this.grana=cave(T.RedFormat,true);this.lume=cave(T.RGBAFormat,false)
    this.pans=[0,1,2].map(i=>{const t=flat(this.width,this.height,T.HalfFloatType,{wrapS:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter});t.texture.name='Nubi / panorama '+i;return t})
    this.meta=[0,1,2].map(()=>({eye:new V3(),off:new V2(),head:new V2(0,-1)}))
    this.aria=flat(256,64,T.HalfFloatType);this.ordini=flat(32,32,T.HalfFloatType);this.table=flat(64,256,T.HalfFloatType)
    const cloud={forma:U(this.forma.texture),fine3:U(this.fine.texture),mappa:U(this.map.texture),
      strato:U(new V4(1650,0,900,0)),corpo:U(new V4(.075,34,2600,1)),tetto:U(new V4(150,.12,.8,1.1)),alto:U(new V4(0,0,150,420)),fascia:U(new V4(3,0,0,3)),fronte:U(new V4(1,0,0,0)),lato:U(new V4(1,0,0,0)),largo:U(new V4())}
    this.cloud=cloud
    this.volume=raw('billows',volume,{slice:U(0),cells:U(new V4(6,13,27,4))})
    this.mapper=raw('heap map',mapper,{heaps:U([0,1,2].map(()=>new V4())),field:U(new V4()),least:U(0)})
    const cella=U(new V4(this.cells[0],this.cells[1],2600,0)),raggio=U(new V3(0,1,0)),radente=U(new V3(0,1,0))
    this.fill=raw('heaps in cells',grana,{...cloud,cella,slice:U(0)})
    this.glow=raw('light in the heaps',lume,{piena:U(this.grana.texture),cella,raggio,slice:U(0),reach:U(.0075)})
    this.march=raw('march',march,{...cloud,raggio,radente,caduta:U(0),luce3:U(this.lume.texture),sun:u.sun,dusk:u.dusk,snowCover:u.snowCover,rainCloud:u.rainCloud,
      eye:U(new V3()),drift:U(new V2()),size:U(new V2(this.width,this.height)),heading:U(new V2(0,-1))})
    // (the shadows also come from the heaps that keep away from the zenith: nobody looks
    // up there, but the hills want their wandering light)
    this.caster=raw('shadow',caster,{...cloud,largo:U(new V4()),fall:U(new V3()),centre:U(new V2())})
    const sky={haze:U(1.4),aria:U(this.aria.texture),ordini:U(this.ordini.texture),sunY:U(.28)}
    this.tableStep=raw('sky table',skyTable,sky)
    const once=[raw('ice cloud',veli,{}),raw('transmittance',transmit,{haze:sky.haze}),raw('orders',multiple,sky)]
    // Link them side by side, off the main thread where the driver can.
    const all=[this.volume,this.mapper,this.fill,this.glow,this.march,this.caster,this.tableStep,...once]
    const group=new T.Group();group.children=all.map(m=>{const o=new T.Mesh(geometry,m);return o})
    const back=r.getRenderTarget()
    if(r.compileAsync){r.setRenderTarget(this.pans[0]);const p=r.compileAsync(group,this.camera);r.setRenderTarget(back);await p}
    const auto=r.autoClear;r.autoClear=false
    for(const [t,cells] of [[this.forma,[6,13,27,4]],[this.fine,lite?[5,11,21,4]:[10,21,43,7]]]){
      this.volume.uniforms.cells.value.set(...cells)
      for(let z=0;z<N3;z++){this.volume.uniforms.slice.value=z;this.pass(r,this.volume,t,z)}
      this.mips(r,t)
    }
    this.pass(r,once[0],this.veli);this.mips(r,this.veli)
    this.pass(r,once[1],this.aria);this.pass(r,once[2],this.ordini)
    r.setRenderTarget(back);r.autoClear=auto
    for(const m of [this.volume,...once])m.dispose()
    u.nubiVeli.value=this.veli.texture;u.nubiOmbra.value=this.ombra.texture;u.skyLut.value=this.table.texture
    this.ready=true
  }
  // Panorama size by quality preset.
  fit(view){
    const px=view?.pixels??16e6,[w,h,n]=lite?rich?[3072,768,256]:[2048,384,128]:px>=14e6?[8192,1536,112]:px>=4e6?[6144,1024,80]:px>=2e6?[4096,768,64]:[3072,576,64]
    if(w===this.width)return
    this.width=w;this.height=h;this.strips=n
    for(const t of this.pans)t.setSize(w,h)
    this.march.uniforms.size.value.set(w,h);this.made=0
  }
  pass(r,material,target,layer=0){
    this.mesh.material=material
    r.setRenderTarget(target,layer)
    r.render(this.scene,this.camera)
  }
  mips(r,target){
    const gl=r.getContext(),t=r.properties.get(target.texture).__webglTexture
    const kind=target.isWebGL3DRenderTarget?gl.TEXTURE_3D:gl.TEXTURE_2D
    r.state.bindTexture(kind,t);gl.generateMipmap(kind);r.state.unbindTexture()
  }
  // The weather of this moment, from the shared uniforms.
  now(weather){
    const u=this.u,cover=u.rainCloud.value,snow=u.snowCover.value
    if(weather===5)return plain(presets.storm)
    const own=k=>({...presets[k],...cieli[real?.id]?.[k]})
    if(snow>.5)return between(own('clearing'),presets.snow,smooth(.3,.7,cover))
    const hour=u.sunPick?.value.z?'dusk':u.dawn?.value>.5?'dawn':'dry'
    const fair=own(weather===1?'after':hour)
    return between(fair,presets.rain,smooth(.12,.8,cover))
  }
  settle(r,p){
    const c=this.cloud,u=this.u
    const tall=max(...p.heaps.map(h=>h[1]>0?TILE/h[0]*h[2]*h[3]*.95:0))+260*p.relief
    // Over a summit road the floor stands higher.
    c.strato.value.set(p.base+.75*max(0,u.eyePos.value.y-250),p.lift,p.depth,p.deck)
    c.corpo.value.set(p.sigma,p.edge,tall,p.relief)
    c.tetto.value.set(p.lumps,.12,p.shadeLow,p.shadeHigh)
    this.march.uniforms.caduta.value=p.fall
    c.alto.value.set(p.lit,p.part,p.skin,p.wide)
    // The front stays some 5 to 9 km off on the side the light comes from.
    // (the shaders see the field wrapped to one tile, the front must follow: it was gone
    // as soon as the wind had blown for a second)
    {const g=u.stormGap.value,e=u.eyePos.value,here=(e.x+this.off.x)*g.x+(e.z+this.off.y)*g.y,on=p.shelf>0&&hypot(g.x,g.y)>.5
      this.front=on?min(here+9000,max(here+5000,this.front??here+6500)):undefined
      const dx=mod(this.off.x,TILE)-this.off.x,dz=mod(this.off.y,TILE)-this.off.y
      c.fronte.value.set(on?g.x:1,on?g.y:0,on?this.front+dx*g.x+dz*g.y:0,on?p.shelf:0)
      // A broken layer ends on the side of the sun, in the morning near by, in the evening
      // far off: the horizon there is open and the light comes in under it.
      const s=u.sun.value,l=hypot(s.x,s.z)||1,x=s.x/l,z=s.z/l,to=(e.x+this.off.x)*x+(e.z+this.off.y)*z
      this.side=p.opens>0?min(to+1.5*p.room,max(to+.6*p.room,this.side??to+p.room)):undefined
      c.lato.value.set(x,z,p.opens>0?this.side+dx*x+dz*z:0,p.opens)
      c.largo.value.set(e.x+this.off.x+dx,e.z+this.off.y+dz,p.away,0)}
    // Long bands lie across the way to the sun, a little aslant, and not along the
    // road: seen lengthwise they would all burst out of one point ahead.
    let [ba,bb,bc,bd]=p.bands
    if(ba*ba+bb*bb<.5*(bc*bc+bd*bd)){
      const s=u.sun.value,l=hypot(s.x,s.z)||1;let best=9
      for(const [x,z] of [[ba,bb],[bb,ba],[-ba,bb],[-bb,ba]]){
        const n1=hypot(x,z),q=abs(abs((x*s.x+z*s.z)/l/n1)-.38)+.9*max(0,abs(x*this.road.x+z*this.road.y)/n1-.35)
        if(q<best){best=q;const n=hypot(bc,bd)/hypot(ba,bb);c.fascia.value.set(x,z,-z*n,x*n)}
      }
    }else c.fascia.value.set(ba,bb,bc,bd)
    {const s=u.sun.value,h=u.sunPick?.value.z?-.02:s.y;this.march.uniforms.radente.value.set(s.x,h,s.z).normalize()}
    this.mapper.uniforms.heaps.value.forEach((v,i)=>v.set(...p.heaps[i]))
    this.mapper.uniforms.field.value.set(p.patch,p.seed,p.vigour,p.group)
    this.weather=p
    // The map of the heaps is good until the weather turns.
    this.mapper.uniforms.least.value=p.least
    const key=JSON.stringify([p.heaps,p.patch,p.group,p.seed,p.vigour,p.least])
    if(key!==this.baked){this.baked=key;this.pass(r,this.mapper,this.map)}
    this.shine(r,key+tall.toFixed(0)+p.relief+p.sigma)
  }
  // The light volume: only when the heaps or the sun have changed.
  shine(r,key){
    const u=this.u,l=this.glow.uniforms,s=u.sun.value,lit=[key,s.x.toFixed(2),s.y.toFixed(2),s.z.toFixed(2)].join()
    if(lit===this.shone)return
    this.shone=lit
    // A low sun reaches the clouds from under their own horizon.
    l.raggio.value.set(s.x,s.y-.085*(1-smooth(.05,.22,s.y)),s.z).normalize()
    l.cella.value.z=this.cloud.corpo.value.z
    l.reach.value=this.cloud.corpo.value.x*.14
    const n=this.cells[1]
    for(let z=0;z<n;z++){this.fill.uniforms.slice.value=z;this.pass(r,this.fill,this.grana,z)}
    this.mips(r,this.grana)
    for(let z=0;z<n;z++){l.slice.value=z;this.pass(r,this.glow,this.lume,z)}
  }
  // Slope of the light through the layer. The lowest sun of a real road
  // stands at 6.6 degrees; under that the shadows would run off the map.
  shadow(r){
    const u=this.u,s=u.sun.value,y=max(s.y,.11),c=this.caster.uniforms,base=this.cloud.strato.value.x,e=u.eyePos.value
    c.fall.value.set(s.x/y,s.z/y,hypot(s.x/y,s.z/y,1))
    this.plane=base
    c.centre.value.set(e.x+s.x/y*(base-e.y)+mod(this.off.x,TILE),e.z+s.z/y*(base-e.y)+mod(this.off.y,TILE))
    this.pass(r,this.caster,this.ombra)
    u.nubiFall.value.set(s.x/y,s.z/y,base,.85*(1-smooth(.1,.75,u.rainCloud.value))*mix(.5,1,smooth(.1,.3,s.y)))
  }
  begin(r,k,camera){
    const m=this.meta[k],g=this.march.uniforms,u=this.u
    m.eye.copy(u.eyePos.value);m.off.copy(this.off)
    const v=camera.getWorldDirection(this.dir),l=hypot(v.x,v.z)
    if(l>.05)m.head.set(v.x/l,v.z/l)
    g.eye.value.copy(m.eye);g.drift.value.set(mod(m.off.x,TILE),mod(m.off.y,TILE));g.heading.value.copy(m.head)
  }
  strip(r,k,from,to){
    const t=this.pans[k],w=this.width,a=Math.round(w*from),b=Math.round(w*to)
    t.scissor.set(a,0,b-a,this.height);t.scissorTest=true
    this.pass(r,this.march,t)
    t.scissorTest=false
  }
  // Which of the places of this road belongs to this sky and weather.
  spot(weather){
    const s=this.u.sunPick?.value,k=s?.z?2:s?.y?1:0
    return weather===1?3+k:weather===4?6+k:weather===3||weather===0?k:-1
  }
  // Called once per frame, before anything draws the sky. cut: a jump in
  // place, view or weather. busy: other heavy work runs in this frame.
  update(r,camera,time,cut,weather,view,busy){
    if(!this.ready)return
    this.fit(view)
    const u=this.u,wind=u.windGust?.value,dt=this.time===null?0:min(.1,max(0,time-this.time))
    // A new start: the clock runs from zero again, or the eye has leapt.
    const e=u.eyePos.value,leap=this.time!==null&&time<this.time-1||hypot(e.x-this.at.x,e.z-this.at.z)>400
    this.time=time;this.at.copy(e)
    // Aloft the wind is steadier and faster than on the road.
    const pace=(9+(wind?.z??3)*.6)*(1+.4*u.rainCloud.value+(weather===5?.7:0))*dt
    this.off.x-=(wind?.x??.887)*pace;this.off.y-=(wind?.y??.462)*pace
    const back=r.getRenderTarget(),auto=r.autoClear;r.autoClear=false
    const h=u.sun.value.y
    if(abs(h-this.sunY)>.002){
      this.sunY=h;this.tableStep.uniforms.sunY.value=h;this.pass(r,this.tableStep,this.table)
    }
    const b=this.meta[1]
    // A new weather, a new sun or a jump of more than 400 m: draw a whole
    // panorama now. Otherwise one strip.
    const sky=[weather,smooth(.12,.8,u.rainCloud.value).toFixed(1),u.snowCover.value,(u.dusk.value*8).toFixed(0),u.dawn?.value].join()
    const v=camera.getWorldDirection(this.dir),aside=u.rainCloud.value<.5&&(v.x*b.head.x+v.z*b.head.y)<.45*hypot(v.x,v.z)
    const far=hypot(e.x-b.eye.x,e.z-b.eye.z)>400||u.sun.value.distanceTo(this.sunWas)>.05
    if(!this.made||cut&&(sky!==this.key||far||aside||leap)){
      const spot=this.spot(weather)
      if(spot!==this.stood||leap){
        const q=places[real?.id]
        this.off.set(q?.[2*spot]??0,q?.[2*spot+1]??0).multiplyScalar(256);this.stood=spot
      }
      this.key=sky;this.sunWas.copy(u.sun.value)
      this.settle(r,this.now(weather))
      this.begin(r,1,camera)
      this.strip(r,1,0,1);this.mips(r,this.pans[1])
      this.shadow(r)
      this.made++;this.next=0;this.fresh=true
    }else if(!busy){
      // One strip every other frame: the slowest texel sets the price of a
      // strip, so many thin ones would cost more than a few wide ones.
      // (The light game: half as wide, one in every frame. On an Apple chip a strip took two milliseconds, and every other frame went without.)
      // (who has turned round meanwhile starts anew: this one would have its fine part behind the eye)
      const head=this.meta[2].head;if(lite&&this.next&&(v.x*head.x+v.z*head.y)<.45*hypot(v.x,v.z))this.next=0
      const tick=this.next++,n=this.strips,i=lite?tick:tick/2
      if(!lite&&tick&1);else if(i===0){
        this.settle(r,this.now(weather))
        this.begin(r,2,camera)
      }else if(i<=n)this.strip(r,2,(i-1)/n,i/n)
      else if(i===n+1){this.mips(r,this.pans[2])}
      else{
        this.shadow(r)
        const [A,B,C]=this.pans,[a,bb,c]=this.meta
        this.pans=[B,C,A];this.meta=[bb,c,a]
        this.sunWas.copy(u.sun.value);this.key=sky
        this.next=0;this.fresh=false;this.made++
      }
    }
    r.setRenderTarget(back);r.autoClear=auto
    this.publish()
  }
  publish(){
    const u=this.u,e=u.eyePos.value,[a,b]=this.meta
    u.nubiA.value=this.pans[0].texture;u.nubiB.value=this.pans[1].texture
    const ref=this.cloud.strato.value
    // World point = cloud point - drift, so the travel through the field is
    // the eye's own plus the drift since the panorama was drawn.
    u.nubiFromA.value.set(e.x-a.eye.x+this.off.x-a.off.x,e.y-a.eye.y,e.z-a.eye.z+this.off.y-a.off.y)
    u.nubiFromB.value.set(e.x-b.eye.x+this.off.x-b.off.x,e.y-b.eye.y,e.z-b.eye.z+this.off.y-b.off.y)
    u.nubiHead.value.set(a.head.x,a.head.y,b.head.x,b.head.y)
    // From the road the tops look whiter than the light down here; the last
    // light has crossed more air on its way to a cloud and is redder.
    // (under a closed deck the storm darkens bounce, and the deck with it)
    const k=u.keyLight.value,cover=min(1,max(u.cloudShape?.value.w??0,u.rainCloud.value)),f=this.glim.copy(u.skyFill.value).lerp(u.bounce.value,cover),a5=u.dusk.value,l=.2126*k.x+.7152*k.y+.0722*k.z,g=mix(.5,.4,a5)
    // (lightning lights the land through bounce; the deck glows by itself around it, air())
    {const w=.6*cover*u.flash.value.w;f.x-=.42*w;f.y-=.5*w;f.z-=.68*w}
    u.nubiKey.value.set(mix(k.x,l,g)*mix(1,1.04,a5),mix(k.y,l,g)*mix(1,.96,a5),mix(k.z,l,g)*mix(1,.86,a5))
    // In the evening the light on the clouds is orange; toward the sun pale gold, away from it rose.
    if(a5>0){const q=u.nubiKey.value,v=.2126*q.x+.7152*q.y+.0722*q.z;q.set(mix(q.x,v*1.66,a5),mix(q.y,v*.86,a5),mix(q.z,v*.36,a5))}
    // (on the far side apricot turns grayer, with no more than a trace of rose)
    const fair=a5*(1-cover)
    u.nubiRim.value.set(mix(1,.9,a5),mix(1,1.16,a5),mix(1,1.42,a5));u.nubiRose.value.set(mix(1,.86-.1*fair,a5),mix(1,.8+.14*fair,a5),mix(1,1.5-.33*fair,a5))
    // (the shade of a fair-weather heap is blue-gray, lit by the sky)
    const clear=(1-a5)*(1-cover)
    u.nubiFill.value.set(f.x*(1.12-.05*fair-.1*clear),f.y*(mix(1.15,1.05,a5)-.03*clear),f.z*(mix(1.15,1.36,a5)-.08*fair+.12*clear))
    // (their shade is a grey violet, and they stay under the white of the picture, where they have a form)
    if(rich){const q=u.nubiFill.value;q.x*=1+.12*fair;q.y*=1-.16*fair;q.z*=1+.04*fair;u.nubiKey.value.multiplyScalar(1-.2*fair)}
    // Under a rain deck no colour of the low sun is left: blue-gray, a trace of it at most.
    // (the fictional road is exposed darker, and its sun is weaker)
    if(!real){u.nubiKey.value.multiplyScalar(1.45);u.nubiFill.value.multiplyScalar(1.45)}
    {const q=u.nubiFill.value,v=(.2126*q.x+.7152*q.y+.0722*q.z),r=.8*a5*u.rainCloud.value;q.set(mix(q.x,v*.94,r),mix(q.y,v,r),mix(q.z,v*1.14,r))
      const s=u.nubiKey.value,w=(.2126*s.x+.7152*s.y+.0722*s.z);s.set(mix(s.x,w*1.03,r),mix(s.y,w,r),mix(s.z,w*.95,r));u.nubiRim.value.set(mix(u.nubiRim.value.x,1,r),mix(u.nubiRim.value.y,1,r),mix(u.nubiRim.value.z,1,r))
      // Away from the sun a closed deck gets none of it, whatever the key is there.
      const o=u.nubiRose.value,c=a5*cover;o.set(mix(o.x,.36*w/s.x,c),mix(o.y,.44*w/s.y,c),mix(o.z,.56*w/s.z,c))}
    // Against a road in shade a high sun would burn the heaps out and pale
    // the blue. A low sun and a closed deck need no filter.
    u.nubiDim.value=mix(1,.74+.12*u.snowCover.value,smooth(.2,.36,u.sun.value.y)*(1-smooth(.1,.5,u.rainCloud.value)))
    const p=this.weather
    // Under the closed sheet of a snowy day no sun strikes the heaps: grey and soft. (One stood there white as cotton before the lead-grey sky.)
    if(p.ripple>1)u.nubiKey.value.multiplyScalar(1-.6*min(1,p.ripple-1))
    // The new panorama takes over within a second and then stands alone: two at once
    // are never as sharp as one, and cost twice the fetches.
    u.nubiMix.value.set(this.fresh?1:smooth(0,1,this.next/64),ref.x+(p.deck>.5?p.lift:220),p.ice,p.ripple)
    u.nubiWind.value.set(mod(this.off.x,TILE*4),mod(this.off.y,TILE*4))
    // The high wind has veered and runs half as fast again.
    const [c2,s2]=this.veer,x=this.off.x*1.5,y=this.off.y*1.5
    u.nubiIce.value.set(mod(x*c2+y*s2,2*TILE),mod(y*c2-x*s2,2*TILE),c2,s2)
    u.nubiReise.value.set(.6,.8,11000,p.trail)
  }
}
export const nubi=u=>real?new Nubi(u):null
