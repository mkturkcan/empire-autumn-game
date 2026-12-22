// Lumi: lamp light at dusk, in the early morning and in rain. Every lamp post,
// lit window, porch lamp and shop front throws a warm pool on the ground, the
// road, walls, trees, grass and cars around it, and a halo in wet or misty air.
//
// ---------------------------------------------------------------- the API
//   import {addLamp} from './lumi.js'
//   addLamp({x,y,z,color,power,radius,kind,dir})
// Call it once per lamp while the scene is built (any time; also later).
//   x,y,z   world position of the light source itself, metres (roadPoint /
//           groundPoint give world metres; add the height of the lamp head)
//   color   [r,g,b], peak about 1. Leave out for the usual colour of the kind
//   power   1 = the usual brightness of the kind; .5 dimmer, 2 brighter
//   radius  metres at which its pool has faded out; leave out for the usual
//   kind    'post'    street lamp on a pole, lights all around
//           'porch'   lamp by a door or under a porch roof
//           'window'  a lit window: give dir, light falls out of the house
//           'shop'    a shop front or a lit canopy: wide, bright; give dir
//           'sign'    neon or a lit board: small, coloured
//   dir     [dx,dz], the way it faces (outward normal of the wall), or null
// Lamps switch on by themselves: full at sunset, dim in the early morning,
// half on in rain, off in sunshine. Do NOT draw pools or halos yourself; draw
// only the bright lamp glass or window. Up to ~2000 lamps per road cost
// nothing extra: they are splatted into one small light map around the car.
// clearLamps() empties the list (tests).
// ------------------------------------------------------------------------
//
// How it works: a 384 x 384 map, 230 m across, seen from above. Each lamp is
// one additive quad holding the light it throws on level ground; alpha
// carries the light-weighted lamp height, so walls and crowns above a lamp go
// dark again. Redrawn when the car has moved 6 m, never per frame.
// ambientLight() (light.js) reads it with one lookup; the film pass adds the
// halos of the nearest twelve lamps in closed form.
//
// The road shader has no texture unit left, so the map lives in one texture
// with the baked terrain light of the road (light.js terrainLightMap), a sheet
// each: first the four baked tiles, then the lamps and last the player's car
// seen from the sun, drawn every frame, for its shadow. (Sheets, because the
// chip of a Mac fetches and puts away a whole picture for whatever is drawn in
// a corner of it: 75 MB a frame when all lay side by side in one.)
import * as T from 'three'

const KINDS={
  post:{color:[1,.72,.38],power:1.8,radius:15,size:.16},
  porch:{color:[1,.66,.33],power:1.05,radius:8,size:.09},
  window:{color:[1,.62,.3],power:.85,radius:7,size:.3},
  shop:{color:[1,.84,.6],power:1.7,radius:13,size:.5},
  sign:{color:[1,.45,.3],power:.6,radius:6,size:.25}
}
export const lamps=[]
let revision=0
export function addLamp({x,y,z,color,power=1,radius,kind='post',dir=null}){
  const k=KINDS[kind]||KINDS.post,c=color||k.color
  if(![x,y,z].every(Number.isFinite))return null
  const lamp={x,y,z,r:c[0],g:c[1],b:c[2],power:power*k.power,radius:radius||k.radius,kind,size:k.size,
    dx:dir?dir[0]:0,dz:dir?dir[1]:0}
  if(dir){const l=Math.hypot(lamp.dx,lamp.dz)||1;lamp.dx/=l;lamp.dz/=l}
  lamps.push(lamp);revision++
  return lamp
}
export function clearLamps(){lamps.length=0;revision++}

export const SPAN=230,SIZE=384,HALOS=12,CAR=768,REACH=2.9
// How far the lamps are switched on: 0 in sunshine, 1 at sunset.
export const lampLevel=(dusk,rain)=>Math.min(1,Math.max(dusk>=.9?1:dusk*.9,.62*Math.min(1,Math.max(0,(rain-.35)/.4))))

// The light on the road: as delivered, then the lamps of the garage (officina.js, lampTypes).
const fari=[[1,.87,.68],[1.08,.74,.38],[1,.93,.8],[.84,.94,1.12]]
// Uniforms shared with every material through the LightRig object.
export const lumiUniforms=()=>({
  // One baked tile in units of the atlas: whole width, a quarter of the
  // height while the plain PNG is bound; smaller once the atlas is built.
  lightTile:{value:new T.Vector2(1,.25)},
  // Lamp map: world x,z of its corner, 1/span, level (0 = lamps off), and its
  // place in the atlas (offset, size). Height that alpha is measured from.
  lumiRect:{value:new T.Vector4(0,0,1/SPAN,0)},lumiSpot:{value:new T.Vector4()},lumiBase:{value:0},
  // The car from the sun: world to atlas uv, and depth in metres; strength.
  autoVP:{value:new T.Matrix4()},autoSpot:{value:new T.Vector4()},autoOn:{value:0},
  // The player's headlamps: middle of the front, intensity; way they point.
  beamAt:{value:new T.Vector4()},beamAim:{value:new T.Vector3(0,0,-1)},beamHue:{value:new T.Vector3(1,.87,.68)}
})
// For light.js common, after terrainLightMap: lamp light on a surface at p
// with normal n, and the shade of the player's car at p.
export const lumiGLSL=/*glsl*/`
uniform vec4 lumiRect,lumiSpot,autoSpot,beamAt;
uniform vec3 beamAim,beamHue;
uniform mat4 autoVP;
uniform float lumiBase,autoOn;
vec3 lampLight(vec3 p,vec3 n){
  if(lumiRect.w<.004)return vec3(0.);
  // Read a little way out along the normal: the wall that faces a lamp sees
  // more of its light than the wall turned away.
  vec2 t=(p.xz+n.xz*1.3-lumiRect.xy)*lumiRect.z;
  vec2 e=min(t,1.-t);
  float edge=smoothstep(0.,.08,min(e.x,e.y));
  if(edge<=0.)return vec3(0.);
  vec4 m=textureLod(terrainLightMap,vec3(t*lumiSpot.xy,lumiSpot.z),0.);
  float w=max(m.r,max(m.g,m.b));
  if(w<.0005)return vec3(0.);
  // Mean height of the lamps that light this spot, above this point.
  float up=m.a/w+lumiBase-p.y;
  // Level ground was assumed: walls take more, surfaces above the lamp less.
  float height=up>0.?1./(1.+.02*up*up):exp(-up*up*.16);
  float face=mix(1.1-.25*abs(n.y),sat(n.y*sign(up)),step(.55,abs(n.y)));
  return m.rgb*(lumiRect.w*edge*height*max(face,.12));
}
// Low beams on whatever stands ahead: verge, trees, walls, cars (the road has
// its own, sharper lamp pools in surface.js). A wide warm-white fan with the
// cut-off a little below the lamps, brighter to the right as US beams are.
vec3 beamLight(vec3 p,vec3 n){
  if(beamAt.w<.01)return vec3(0.);
  vec3 q=p-beamAt.xyz;
  float ahead=dot(q,beamAim);
  if(ahead<.4||ahead>75.)return vec3(0.);
  float r2=dot(q,q),r=sqrt(r2);
  vec3 side=vec3(-beamAim.z,0.,beamAim.x);
  float across=dot(q,side)/ahead,rise=(q.y-beamAim.y*dot(q.xz,beamAim.xz))/ahead;
  float fan=exp(-across*across*2.6)*(.12+.88*smoothstep(.035+.05*sat(across*2.),-.02,rise))*exp(-sat(-rise-.03)*2.2);
  return beamHue*(beamAt.w*fan*26./(26.+r2)*(.25+.75*sat(-dot(n,q)/r)));
}
// Red: how far the lowest part of the car stands along the sun's ray, in
// metres from the map's plane; 0 where the ray misses it. The penumbra is the
// solar disc's: sharp under the sill, a hand wide where the roof's shadow ends.
float autoShade(vec3 p){
  if(autoOn<.01)return 1.;
  // The ground asks from a hand above itself (surfaceLight): under a low sun
  // the foot of the tyre then lay behind the point, and beside it a strip of
  // the road stood in the sun. Back down to the road.
  p-=(sun*.012+vec3(0.,clamp(118.*shadePixel,.02,.06),0.))*(1.-smoothstep(.16,.4,p.y-playerPos.y));
  vec3 s=(autoVP*vec4(p,1.)).xyz;
  if(min(min(s.x,s.y),min(1.-s.x,1.-s.y))<.01)return 1.;
#ifdef gl_FragDepthEXT
  float spin=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+shadeTurn+shadeSpin);
#else
  float spin=6.2832*fract(52.9829*fract(dot(floor(s.xy*512.),vec2(.06711056,.00583715))));
#endif
  // Whatever part of the car the ray from the ground meets stands above the ground.
  // The point asked for is lifted by a few centimetres, so it lies nearer to the sun
  // than the foot of the tyre: asked for a gap, the road was lit in a strip there.
  float gap=mix(-.08,.12,smoothstep(.16,.4,p.y-playerPos.y));
  // The points of the map one by one, never a mean of four: halfway between the car
  // and nothing lies no distance, and the outline of the shadow went in steps.
  int sheet=int(autoSpot.z+.5);
  float near=0.,hit=0.;
  for(int i=0;i<4;i++){
    float a=spin+float(i)*1.5708;
    float d=texelFetch(terrainLightMap,ivec3(clamp(s.xy+vec2(cos(a),sin(a))*.0095,0.,.999)*${CAR}.,sheet),0).r;
    if(d>0.&&s.z>d+gap){near+=s.z-d;hit+=1.;}
  }
  float r=clamp((hit>0.?near/hit:1.)*.0047/${(2*REACH).toFixed(1)},.0014,.02);
  float sum=0.;
  for(int i=0;i<8;i++){
    float k=float(i),a=spin+k*2.39996;
    float d=texelFetch(terrainLightMap,ivec3(clamp(s.xy+vec2(cos(a),sin(a))*r*sqrt((k+.5)*.125),0.,.999)*${CAR}.,sheet),0).r;
    sum+=float(d>0.&&s.z>d+gap);
  }
  return 1.-autoOn*sum*.125;
}
`

const quadVertex=/*glsl*/`
attribute vec4 place;   // x, z, radius, height above lumiBase
attribute vec4 glow;    // rgb * power, ground clearance
attribute vec2 facing;
uniform vec4 lumiView;  // corner x,z, 1/span
varying vec2 q;
varying vec4 vGlow;
varying vec3 vHeight;
varying vec2 vFacing;
void main(){
  q=position.xy*place.z;
  vGlow=glow;vHeight=vec3(place.w,glow.w,place.z);vFacing=facing;
  vec2 t=(place.xy+q-lumiView.xy)*lumiView.z;
  gl_Position=vec4(t*2.-1.,0.,1.);
}`
const quadFragment=/*glsl*/`
varying vec2 q;
varying vec4 vGlow;
varying vec3 vHeight;
varying vec2 vFacing;
void main(){
  float r2=dot(q,q),h=max(vHeight.y,.8),R=vHeight.z;
  // Irradiance of a small source h above level ground, one at its foot, with
  // a smooth window that ends it at the radius.
  float e=h*h*h/pow(r2+h*h,1.5);
  float edge=max(0.,1.-r2/(R*R));
  // The floor keeps a wide, faint skirt: light off the ground and the walls.
  e=(e+.1*edge)*edge*edge;
  if(dot(vFacing,vFacing)>.5){
    // A window or shop front: a fan of light out of the wall.
    float ahead=dot(q,vFacing),side=abs(dot(q,vec2(-vFacing.y,vFacing.x)));
    e*=smoothstep(-.5,.7,ahead)*(1.-.75*smoothstep(.6,1.6,side/max(ahead+1.2,.1)));
  }
  vec3 c=vGlow.rgb*e;
  gl_FragColor=vec4(c,max(c.r,max(c.g,c.b))*vHeight.x);
}`
const plain=/*glsl*/`varying vec2 t;void main(){t=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`

export class Lumi{
  constructor(u){
    this.u=u
    const max=this.max=320,g=this.geometry=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    g.setIndex([0,1,2,0,2,3])
    this.place=new T.InstancedBufferAttribute(new Float32Array(max*4),4)
    this.glow=new T.InstancedBufferAttribute(new Float32Array(max*4),4)
    this.facing=new T.InstancedBufferAttribute(new Float32Array(max*2),2)
    for(const [n,a] of [['place',this.place],['glow',this.glow],['facing',this.facing]]){a.setUsage(T.DynamicDrawUsage);g.setAttribute(n,a)}
    this.view={lumiView:{value:new T.Vector4()}}
    const add={blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor}
    const m=new T.ShaderMaterial({name:'Lumi / pools',uniforms:this.view,vertexShader:quadVertex,fragmentShader:quadFragment,
      transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,...add})
    this.mesh=new T.Mesh(g,m);this.mesh.frustumCulled=false
    this.scene=new T.Scene();this.scene.add(this.mesh)
    this.camera=new T.Camera()
    // The nearest lamps for the halos in the air: world xyz + size, rgb + reach.
    this.halos={count:{value:0},at:{value:Array.from({length:HALOS},()=>new T.Vector4())},tone:{value:Array.from({length:HALOS},()=>new T.Vector4())}}
    this.x=this.z=1e9;this.seen=-1
    // The atlas is copied once, in the first picture. (Here and not in #compose, so that warmup.js finds it and links it with all the others.)
    this.copia=new T.ShaderMaterial({uniforms:{png:{value:null},tile:{value:new T.Vector2(0,1)}},vertexShader:plain,depthTest:false,depthWrite:false,
      fragmentShader:'uniform sampler2D png;uniform vec2 tile;varying vec2 t;void main(){gl_FragColor=texture2D(png,vec2(t.x,(t.y+tile.x)*tile.y));}'})
    // The car as the sun sees it: the part nearest the ground wins (MAX of
    // the distance along the ray), so its underside casts, not the roof only.
    this.sunCam=new T.OrthographicCamera(-REACH,REACH,REACH,-REACH,.5,40)
    this.auto=new T.ShaderMaterial({name:'Lumi / car from the sun',side:T.DoubleSide,depthTest:false,depthWrite:false,transparent:true,
      vertexShader:'varying float z;void main(){vec4 q=modelViewMatrix*vec4(position,1.);z=-q.z;gl_Position=projectionMatrix*q;}',
      fragmentShader:'varying float z;void main(){gl_FragColor=vec4(z,0.,0.,1.);}',
      blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquationAlpha:T.MaxEquation,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor})
  }
  // The sheets: the baked PNG (w x tiles*h) copied once, a tile to a sheet, and one each for the maps.
  #compose(r,png){
    const u=this.u,tiles=u.lightTiles.value,w=png.image.width,h=png.image.height/tiles,W=Math.max(w,CAR),tall=Math.max(h,CAR)
    this.target?.dispose()
    const t=this.target=new T.WebGLArrayRenderTarget(W,tall,tiles+2,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false})
    t.texture.name='Lumi / terrain light, lamps, car'
    const copy=new T.Mesh(new T.PlaneGeometry(2,2),this.copia);this.copia.uniforms.png.value=png
    copy.frustumCulled=false
    const old=r.getRenderTarget(),tone=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
    r.setClearColor(0,0)
    for(let i=0;i<tiles+2;i++){
      const map=i<tiles;t.viewport.set(0,0,map?w:W,map?h:tall)
      r.setRenderTarget(t,i);r.clear()
      if(map){this.copia.uniforms.tile.value.set(i,1/tiles);r.render(copy,this.camera)}
    }
    r.setClearColor(tone,alpha);r.setRenderTarget(old)
    copy.geometry.dispose()
    u.terrainLightMap.value=t.texture
    u.lightTile.value.set(w/W,h/tall)
    this.lampAt=tiles;this.autoAt=tiles+1
    u.lumiSpot.value.set(SIZE/W,SIZE/tall,this.lampAt,0)
    u.autoSpot.value.set(0,0,this.autoAt,0)
    this.png=png;this.x=1e9
  }
  // Every frame, before the scene. png: the road's baked light once loaded.
  // ground(x,z): height of the ground under a lamp, for the size of its pool.
  update(r,png,eye,dir,ground){
    const u=this.u,level=u.lumiRect.value.w
    if(!png?.image)return
    if(this.png!==png)this.#compose(r,png)
    if(level<.004||!lamps.length){u.lumiRect.value.w=0;this.halos.count.value=0;return}
    // The map leads the car: more of it ahead than behind.
    const cx=eye.x+dir.x*SPAN*.18,cz=eye.z+dir.z*SPAN*.18
    if(Math.hypot(cx-this.x,cz-this.z)>6||this.seen!==revision){
      const texel=SPAN/SIZE
      this.x=cx;this.z=cz;this.seen=revision
      const x0=Math.round((cx-SPAN/2)/texel)*texel,z0=Math.round((cz-SPAN/2)/texel)*texel
      const near=[]
      for(const a of lamps){
        if(a.x+a.radius<x0||a.x-a.radius>x0+SPAN||a.z+a.radius<z0||a.z-a.radius>z0+SPAN)continue
        near.push([(a.x-eye.x)**2+(a.z-eye.z)**2,a])
      }
      near.sort((a,b)=>a[0]-b[0])
      const n=Math.min(this.max,near.length),base=eye.y
      for(let i=0;i<n;i++){
        const a=near[i][1],h=a.clear??=Math.min(9,Math.max(.8,a.y-(ground?ground(a.x,a.z):a.y-3)))
        this.place.setXYZW(i,a.x,a.z,a.radius,a.y-base)
        this.glow.setXYZW(i,a.r*a.power,a.g*a.power,a.b*a.power,h)
        this.facing.setXY(i,a.dx,a.dz)
      }
      for(const a of [this.place,this.glow,this.facing]){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}
      this.geometry.instanceCount=n
      this.nearest=near.slice(0,60).map(e=>e[1])
      this.view.lumiView.value.set(x0,z0,1/SPAN,0)
      u.lumiRect.value.set(x0,z0,1/SPAN,level);u.lumiBase.value=base
      this.#draw(r,this.lampAt,SIZE,n?this.scene:null,this.camera)
    }else u.lumiRect.value.set(this.view.lumiView.value.x,this.view.lumiView.value.y,1/SPAN,level)
    // Halos: the nearest lamps ahead of the eye.
    let k=0
    for(const a of this.nearest||[]){
      if(k>=HALOS)break
      const dx=a.x-eye.x,dz=a.z-eye.z,ahead=dx*dir.x+dz*dir.z
      if(ahead<-3||a.kind==='window')continue
      this.halos.at.value[k].set(a.x,a.y,a.z,a.size)
      this.halos.tone.value[k].set(a.r*a.power*.65,a.g*a.power*.65,a.b*a.power*.65,a.radius)
      k++
    }
    this.halos.count.value=k
  }
  // The player's lamps: car is the posed model, level their brightness 0..1.
  beams(car,level){
    const u=this.u,e=car.matrixWorld.elements,a=u.beamAim.value.set(-e[8],-e[9],-e[10]).normalize(),p=car.position
    u.beamAt.value.set(p.x+a.x*2,p.y+a.y*2+.66,p.z+a.z*2,level)
    u.beamHue?.value.fromArray(fari[car.params?.disegno?.value[2].w|0]??fari[0])
  }
  // One sheet, cleared and redrawn (all of it is wiped, so nothing has to be fetched).
  #draw(r,at,size,scene,camera){
    const old=r.getRenderTarget(),clear=r.autoClear,tone=(this.tone??=new T.Color());r.getClearColor(tone)
    const alpha=r.getClearAlpha()
    this.target.viewport.set(0,0,size,size)
    r.setClearColor(0,0);r.setRenderTarget(this.target,at);r.clear();r.autoClear=false
    if(scene)r.render(scene,camera)
    r.autoClear=clear;r.setClearColor(tone,alpha);r.setRenderTarget(old)
  }
  // The player's car from the sun, every frame. root: any posed model of the
  // car (the light one the mirrors use); pos: its middle. on: 0 without sun.
  car(r,root,pos,sun,on){
    const u=this.u
    u.autoOn.value=this.target&&root?on:0
    if(!u.autoOn.value||on<.01)return
    if(this.root!==root){
      // Meshes of its own that share the car's geometry: a scene of a few
      // objects, so nothing else in the world is walked or culled for it.
      this.root=root;this.stage=new T.Scene();this.stage.matrixWorldAutoUpdate=false;this.pairs=[]
      root.traverse(o=>{if(!o.isMesh)return
        const m=new T.Mesh(o.geometry,this.auto);m.frustumCulled=false;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false
        this.stage.add(m);this.pairs.push([o,m])})
    }
    for(const [o,m] of this.pairs){m.matrixWorld.copy(o.matrixWorld);m.visible=o.visible}
    const c=this.sunCam,s=sun
    c.position.set(pos.x+s.x*12,pos.y+s.y*12,pos.z+s.z*12)
    c.up.set(0,1,0);c.lookAt(pos);c.updateMatrixWorld()
    this.#draw(r,this.autoAt,CAR,this.stage,c)
    // World to 0..1 across the map; z stays in metres along the ray.
    const m=u.autoVP.value.copy(c.matrixWorldInverse),e=m.elements,k=.5/REACH
    for(let i=0;i<4;i++){e[4*i]*=k;e[4*i+1]*=k;e[4*i+2]*=-1}
    e[12]+=.5;e[13]+=.5
  }
}
