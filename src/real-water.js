// Real routes: every mapped lake and pond at its own surveyed level, rivers
// and creeks as ribbons down their DEM thalweg (white water where steep),
// and the mapped waterfalls (tools/real-water.mjs). The lake or river at
// the game's water level (y = 0) stays with the sky shader and basin.js.
import * as T from 'three'
import {real} from './route.js'
import {common} from './light.js'

const vertex=/*glsl*/`
attribute float foam;
attribute vec2 flow;
varying vec3 P;
varying float vFoam;
varying vec2 vFlow;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  vFoam=foam;vFlow=flow;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`
const fragment=common+/*glsl*/`
uniform samplerCube probe;
uniform float rain;
varying vec3 P;
varying float vFoam;
varying vec2 vFlow;
void main(){
  vec3 view=cameraPosition-P;
  float range=length(view);
  vec3 v=view/max(.001,range);
  float near=1.-smoothstep(12.,90.,range);
  // Two drifting octaves of ripples, carried by the current.
  vec4 a=texture2D(fields,P.xz*.083-vFlow*clock*.07+clock*vec2(.0021,.0013));
  vec4 b=texture2D(fields,P.xz*.31+vec2(.31,.7)-vFlow*clock*.3+clock*vec2(-.004,.003));
  vec2 slope=(a.rg-.5)*.16+(b.gr-.5)*.13*near;
  slope*=.55+2.2*vFoam+.8*length(vFlow);
  // Calm lakes: wind cat's-paws (dark ruffled patches) drift over glassy water.
  float paw=smoothstep(.55,.8,texture2D(fields,P.xz*.004+vec2(clock*.0011,-clock*.0007)).b);
  slope*=1.+1.6*paw*(1.-vFoam);
  if(rain>.01)slope+=rainRings(P.xz,rain)*near;
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 R=reflect(-v,n);
  R.y=abs(R.y);
  float inc=sat(dot(v,n));
  float fresnel=.025+.975*pow(1.-inc,5.);
  // The probe holds the real shore and sky; only a trace of haze over it.
  vec3 env=mix(textureLod(probe,R,1.2).rgb,fogTint(R),.15);
  float sh=surfaceLight(P,n);
  // Peat-dark Adirondack water: tea brown in the shallows, black deep.
  vec3 body=mix(vec3(.018,.03,.028),vec3(.05,.045,.025),.4*a.b)*(bounce+keyLight*.25*sh);
  vec3 c=mix(body,env,fresnel);
  float glint=pow(sat(dot(R,sun)),380.)*6.+pow(sat(dot(R,sun)),40.)*.25;
  c+=keyLight*sh*glint;
  // Rapids: aerated white lace in strands along the current.
  float lace=smoothstep(.45,.8,b.b*.6+a.a*.4+.55*vFoam-.25)*smoothstep(.05,.3,vFoam);
  c=mix(c,(bounce*.9+keyLight*(.25+.6*sat(dot(n,sun)))*sh)*vec3(.92,.95,.97),lace*.85);
  gl_FragColor=vec4(aerial(c,P),1.);
}
`
const fallFragment=common+/*glsl*/`
varying vec3 P;
varying float vFoam;
varying vec2 vFlow;
void main(){
  // vFlow.x across the sheet 0..1, vFlow.y down the drop in metres.
  float across=vFlow.x,down=vFlow.y;
  vec4 s=texture2D(fields,vec2(across*1.7,down*.09-clock*.9));
  vec4 t=texture2D(fields,vec2(across*4.3+.3,down*.21-clock*1.6));
  float streak=smoothstep(.35,.75,s.g*.6+t.b*.5);
  float edge=smoothstep(0.,.12,across)*smoothstep(1.,.88,across);
  if(streak*edge+.25*vFoam<.22)discard;
  vec3 n=normalize(vec3(0.,.3,1.));
  float sh=surfaceLight(P,vec3(0.,1.,0.));
  vec3 c=(bounce*.95+keyLight*(.3+.5*sh))*mix(vec3(.75,.78,.78),vec3(.97),streak);
  gl_FragColor=vec4(aerial(c,P),1.);
}
`
function lakeGeometry(lake){
  const outer=lake.rings.filter(r=>!r.hole),holes=lake.rings.filter(r=>r.hole)
  const pos=[],idx=[]
  for(const o of outer){
    const contour=o.pts.map(([x,z])=>new T.Vector2(x,z))
    if(contour.length>1&&contour[0].distanceTo(contour.at(-1))<.5)contour.pop()
    // holes that lie inside this outer ring
    const inside=(p,ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if(a[1]>p[1]!==b[1]>p[1]&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
    const hs=holes.filter(h=>inside(h.pts[0],o.pts)).map(h=>{const v=h.pts.map(([x,z])=>new T.Vector2(x,z));if(v.length>1&&v[0].distanceTo(v.at(-1))<.5)v.pop();return v})
    const base=pos.length/3
    for(const p of [contour,...hs].flat())pos.push(p.x,lake.level,p.y)
    for(const f of T.ShapeUtils.triangulateShape(contour,hs))idx.push(base+f[0],base+f[2],base+f[1])
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('foam',new T.Float32BufferAttribute(new Float32Array(pos.length/3),1))
  g.setAttribute('flow',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2))
  g.setIndex(idx)
  return g
}
// keep(i): whether the stretch from point i-1 to i belongs to this ribbon.
export function riverGeometry(river,keep=()=>true){
  const p=river.pts,pos=[],foam=[],flow=[],idx=[]
  for(let i=0;i<p.length;i++){
    const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)]
    let dx=b[0]-a[0],dz=b[2]-a[2];const m=Math.hypot(dx,dz)||1;dx/=m;dz/=m
    const w=river.width/2+.6,speed=.35+1.4*p[i][3]
    for(const s of [-1,1]){pos.push(p[i][0]-dz*w*s,p[i][1],p[i][2]+dx*w*s);foam.push(p[i][3]);flow.push(dx*speed,dz*speed)}
    if(i&&keep(i)){const k=2*i;idx.push(k-2,k,k-1,k-1,k,k+1)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('foam',new T.Float32BufferAttribute(foam,1))
  g.setAttribute('flow',new T.Float32BufferAttribute(flow,2))
  g.setIndex(idx)
  return g
}
function fallGeometry(f){
  // a sheet from the lip, bowing out as it drops, across the stream
  const pos=[],flow=[],foam=[],idx=[],rows=8,cols=6,drop=f.top-f.bottom
  const ax=Math.sin(f.heading),az=-Math.cos(f.heading),cx=-az,cz=ax
  for(let j=0;j<=rows;j++){
    const t=j/rows,out=1.2*Math.sqrt(t)*Math.min(1,drop/8),y=f.top-drop*t
    for(let i=0;i<=cols;i++){
      const s=i/cols-.5,w=f.width*(1+.35*t)
      pos.push(f.x+cx*s*w+ax*out,y,f.z+cz*s*w+az*out);flow.push(i/cols,drop*t);foam.push(t>.85?1:0)
      if(i&&j){const k=j*(cols+1)+i;idx.push(k-cols-2,k-1,k-cols-1,k-cols-1,k-1,k)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('foam',new T.Float32BufferAttribute(foam,1))
  g.setAttribute('flow',new T.Float32BufferAttribute(flow,2))
  g.setIndex(idx)
  return g
}
export function loadRealWater(u){
  if(!real||!(real.lakes?.length||real.rivers?.length||real.falls?.length))return null
  const root=new T.Group();root.name='Real water'
  const water=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:u,side:T.DoubleSide})
  const sheet=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fallFragment,uniforms:u,side:T.DoubleSide})
  const add=(g,m,name)=>{g.computeBoundingSphere();const o=new T.Mesh(g,m);o.name=name;o.layers.set(7);root.add(o)}
  if(/[?&]torrente=0/.test(globalThis.location?.search||''))for(const r of real.rivers||[])add(riverGeometry(r),water,`Stream • ${r.name||r.kind}`)
  if(/[?&]torrente=0/.test(globalThis.location?.search||''))for(const f of real.falls||[])add(fallGeometry(f),sheet,`Falls • ${f.name||'waterfall'}`)
  return root
}
