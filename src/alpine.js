import {signAt,signPocket} from './sign-sites.js'
import {roadPoint,bridges,tunnels,towns,ranges,curve,random,real} from './route.js'

// Late snow above the tree line. Compute the boundary in fixed world
// coordinates so the coverage cannot slide as the eye moves. The same
// field shades the hillside, exposed rocks and their lower-cost reflections.
const alpine=vicino=>/*glsl*/`
// Seasonal seam: uniform snowCover (declared in light.js common, LightRig.u)
// is 0 for the October foliage drive. A Snow weather raises it.
float highPass(vec3 p){${vicino?'\n  return .9*snowCover; // (the latitude of the high climb belongs to the invented road)':`
  float latitude=smoothstep(14460.,15740.,-p.z)*(1.-smoothstep(17450.,18890.,-p.z));
  // Fresh low-country snow everywhere in Snow weather, deepest on the
  // high Whiteface climb. Always 0 when snowCover is 0.
  return snowCover*mix(.9,1.08,latitude*smoothstep(291.,362.,p.y));`}
}
// Drift on the metre scale, then let granular melt expose the stone along
// the snow line. The final noise channel comes from each host's existing
// fine material samples. Keep it independent of the eye and face winding.
float snowField(vec3 p,vec3 n,float height,float grit,float bank,float flecks){
  if(height<.047)return 0.;
  vec2 slope=p.xz*vec2(.0241,.0293)+p.y*vec2(.0097,.0132);
  vec4 detail=texture2D(fields,slope);
  float wind=.681*(detail.r-.5)+.243*(detail.g-.5)+.151*(detail.a-.5);
  float grains=.142*(grit-.524)+.287*(flecks-.5);
  float shelf=sat(n.y+.397*grains);
  float shade=1.-smoothstep(-.097,.661,dot(n,sun));
  float level=height*.608+shelf*.406+.111*shade+wind+grains+bank*.484;
  // A fresh fall blankets everything that is not close to vertical; wind
  // scours the crests and fills the lee into soft drifts.
  level+=snowCover*(.62+.22*wind);
  // Steep faces shed it: rock shows in wind-cut bands below ~50 degrees.
  return smoothstep(.964,1.166,level)*smoothstep(.077+.17*snowCover,.556+.06*snowCover,shelf+.3*wind+.2*grains);
}
float snowDepth(vec3 p,vec3 n,float height,float grit,float bank){
  return snowField(p,n,height,grit,bank,.5);
}
vec3 firn(float grain,float shade){
  return mix(vec3(.686,.752,.824),vec3(.883,.892,.891),shade)*(.919+.141*grain);
}
// Fresh-snow albedo with a blue subsurface tint in shadow and hollows.
vec3 newSnow(float grain,float shade,float hollow){
  // Clear skies after the fall push the shadows to a deep sky blue.
  vec3 blue=mix(vec3(.45,.59,.9),vec3(.7,.77,.88),rainCloud);
  vec3 c=mix(blue,vec3(.755,.857,1.),smoothstep(0.,.85,shade))*(.95+.08*grain);
  return c*(1.-.18*hollow)+vec3(-.03,0.,.04)*hollow;
}
// Ice crystal glints: sparse world-fixed facets that wink with the view.
float sparkle(vec3 p,vec3 r){
  vec3 q=p*52.+r*7.3,i=floor(q),cell=mod(i,283.); // small numbers, or the hash falls into a lattice
  float h=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
  return smoothstep(.9965,1.,h)*(1.-smoothstep(.2,.5,length(q-i-.5)));
}
`
// What lies on the horizon of a real road reaches into those latitudes too and keeps them: its ridges stay as white as they were.
export const alpineSurface=alpine(!!real),alpineFar=alpine(false)

export function markerSite(d){
  if(d<16040||d>18336||d%34!==8||ranges(d,tunnels,14)||ranges(d,bridges,21)||ranges(d,towns,6))return false
  // Leave sight lines to the large warnings and the apex chevrons open.
  if(d%44===0)return false
  for(let i=d-6;i<=d+6;i+=2)if(signAt(i))return false
  return true
}
// Sleeved alpine depth poles. Work in the same hard-surface batch as the
// guardrail, including a flared shoe, reflective bands and a capped tip.
export function markers(batch,d){
  if(!markerSite(d))return
  // NYSDOT reference-marker green with white retroreflective bands.
  const orange=[.035,.29,.16],black=[.082,.071,.061],white=[.867,.868,.826],metal=[.381,.389,.405]
  const rng=random(d+3741)
  for(const s of [-1,1]){
    const lean=(rng()-.5)*.043
    const l=s*(s===1?4.803:4.963)
    // On the tightest switchback the inside pole can cover a warning
    // nearly twenty metres ahead. Keep its opposite marker in place.
    if(signPocket(d,l,0,.025))continue
    const center=roadPoint(d,l)
    const bands=[[-.331,.039],[.213,.039,black],[.23,.035,metal],[.27,.035,metal],[.296,.023,black],
      [.947,.023,orange],[1.17,.023,white],[1.417,.023,orange],[1.504,.023,white],[1.746,.023,orange],
      [1.759,.025,black],[1.787,.025,black],[1.802,.004,black]]
    const p=(a,y,r)=>center.clone().set(center.x+Math.cos(a)*r+y*lean,center.y+y,center.z+Math.sin(a)*r)
    const n=6
    for(let i=1;i<bands.length;i++){
      const [y0,r0]=bands[i-1],[y,r,c]=bands[i]
      for(let j=0;j<n;j++){
        const a=j*Math.PI*2/n,b=(j+1)*Math.PI*2/n
        batch.face(p(a,y0,r0),p(a,y,r),p(b,y,r),p(b,y0,r0),c,c===metal?.57:.069,c===white?.37:0)
      }
    }
  }
}
