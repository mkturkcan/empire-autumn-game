// The same three Blender specimens cover the western woodland, tall
// creek banks and low verges. The opaque two-sided blades write depth in
// the main camera only. No alpha cards or additional render targets.
import * as T from 'three'
import {binary} from './asset.js'
import {common} from './light.js'
import {soilGLSL} from './soil-view.js'
import {CHUNK,clamp,heading,roadPoint,real} from './route.js'
import {ventoGLSL} from './vento.js'
import {STRIDE} from './scatter.js'
import {forestFloor} from './lettiera.js'

const names=['Felce','Rovo','Epilobio']
const distance=[22.6,29.3,24.5]
// Bramble canes and fireweed read as cartoon shrubs at specimen size;
// roadside colonies are low, browsed and knee-high by late October.
const stature=[.9,.62,.58]
const maximum=116
const margin=2.58

async function specimens(){
  const req=await binary('./models/sottobosco.bin')
  if(!req.ok)throw Error('Missing woodland plants')
  const buf=await req.arrayBuffer(),bytes=new DataView(buf)
  if(bytes.getUint32(0,false)!==0x534f5431)throw Error('Invalid woodland plants')
  let cursor=4
  const plants=names.map(name=>{
    const points=bytes.getUint16(cursor,true),tris=bytes.getUint16(cursor+2,true)
    cursor+=4
    const xyz=new Float32Array(points*3),norm=new Int8Array(points*3)
    const uv=new Int8Array(points*2),ink=new Uint8Array(points*4)
    for(let i=0;i<points;i++,cursor+=16){
      for(let j=0;j<3;j++){
        xyz[i*3+j]=bytes.getInt16(cursor+2*j,true)/16000
        norm[i*3+j]=bytes.getInt8(cursor+6+j)
      }
      uv[i*2]=bytes.getInt8(cursor+9)
      uv[i*2+1]=bytes.getInt8(cursor+10)
      for(let j=0;j<4;j++)ink[i*4+j]=bytes.getUint8(cursor+11+j)
    }
    const geo=new T.BufferGeometry()
    geo.name=name
    geo.setAttribute('position',new T.BufferAttribute(xyz,3))
    geo.setAttribute('normal',new T.BufferAttribute(norm,3,true))
    geo.setAttribute('rib',new T.BufferAttribute(uv,2,true))
    geo.setAttribute('tissue',new T.BufferAttribute(ink,4,true))
    geo.setIndex(new T.BufferAttribute(new Uint16Array(buf,cursor,tris*3),1))
    cursor+=tris*6
    geo.computeBoundingSphere()
    return geo
  })
  if(cursor!==buf.byteLength)throw Error('Incomplete undergrowth archive')
  return plants
}

export async function loadSottobosco(u){
  const models=await specimens()
  const root=new T.Group()
  root.name='Sottobosco · wooded banks'
  // Leaves, sticks, logs and stumps are placed on the GPU (lettiera.js).
  const floor=forestFloor(u)
  root.add(floor.root)
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...u},
    vertexShader:vertex,fragmentShader:common+soilGLSL+fragment})
  const draw=models.map(geo=>{
    const m=new T.InstancedMesh(geo,mat,maximum)
    m.name=geo.name
    m.layers.set(7)
    m.frustumCulled=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.renderOrder=2
    m.count=0
    root.add(m)
    return m
  })
  const eye=new T.Vector3(),axis=new T.Vector3(),spans=new WeakMap()
  const view=new T.Frustum(),survey=new T.Frustum(),matrix=new T.Matrix4(),plant=new T.Sphere()
  // The range transition draws all points in toward the root. A sphere
  // centred there therefore encloses the specimen throughout its fade.
  const radii=models.map(geo=>{
    const p=geo.attributes.position
    let r=0
    for(let i=0;i<p.count;i++)r=Math.max(r,axis.fromBufferAttribute(p,i).lengthSq())
    return Math.sqrt(r)
  })
  let at=-Infinity,omni=false,density=1,clipped=false,reach=0
  function insideMargin(){
    // Bound the motion of the six planes over the entire survey radius.
    // View cuts, changes in aspect, steering and roll all move a plane.
    for(let i=0;i<6;i++){
      const a=survey.planes[i],b=view.planes[i]
      const shift=Math.abs(a.distanceToPoint(eye)-b.distanceToPoint(eye))
      if(shift+reach*a.normal.distanceTo(b.normal)>margin)return false
    }
    return true
  }
  function update(nature,all=false,force=false,camera=null){
    const player=u.playerPos?.value
    const clip=!!camera&&!all
    floor.vedi(camera) // (lettiera.js: only the litter in sight)
    if(clip)view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    if(!force&&nature.last===at&&all===omni&&nature.density===density&&
      (!player||player.distanceToSquared(eye)<=8.41)&&clip===clipped&&(!clip||insideMargin()))return
    at=nature.last
    omni=all
    density=nature.density
    clipped=clip
    if(clip)survey.copy(view)
    let farthest=0
    const factor=clamp(density,.68,1)
    const center=Math.floor(at/CHUNK)
    const a=heading(at),fx=Math.sin(a),fz=-Math.cos(a)
    roadPoint(at,0,0,axis)
    eye.copy(player&&player.distanceToSquared(axis)<121?player:axis)
    for(const m of draw)m.count=0
    for(let i=center-1;i<=center+1;i++){
      const items=nature.landscape.get('grove',i)
      // Only scan the full worker packet once. The cache uses weak
      // keys so eviction of a grove also retires its bounds.
      let span=spans.get(items)
      if(!span){
        let first=items.length,last=0
        for(let k=0;k<items.length;k+=STRIDE){
          if(items[k+19]<24||items[k+19]>26)continue
          if(k<first)first=k
          last=k+STRIDE
        }
        span={first,last}
        spans.set(items,span)
      }
      for(let k=span.first;k<span.last;k+=STRIDE){
        const id=items[k+19]-24
        if(id<0||id>=3)continue
        const dx=items[k+12]-eye.x,dz=items[k+14]-eye.z
        // Track the actual car when the road survey advances less
        // frequently. The 2.9 m pad covers lateral and forward travel.
        if(!all&&!clip&&dx*fx+dz*fz< -12.75)continue
        const seed=items[k+3]
        const end=(distance[id]+(seed-.5)*3.2)*factor
        const range=end+2.92
        if(dx*dx+dz*dz>range*range)continue
        if(clip){
          plant.center.fromArray(items,k+12)
          farthest=Math.max(farthest,plant.center.distanceToSquared(eye))
          plant.radius=margin+.05+radii[id]*matrix.fromArray(items,k).getMaxScaleOnAxis()
          if(!view.intersectsSphere(plant))continue
        }
        const m=draw[id]
        if(m.count>=maximum)continue
        const dst=m.instanceMatrix.array
        const p=m.count*16
        // In Eco mode thin the least prominent tufts. The same stems
        // survive a camera change, a scenery reload or a drive in reverse.
        const rank=items[k+12]*.621+items[k+14]*.421
        const weight=clamp((factor-(rank-Math.floor(rank))*.38-.423)*8,0,1)
        if(weight<.019)continue
        for(let j=0;j<12;j++)dst[p+j]=items[k+j]*weight*stature[id]
        dst[p+12]=items[k+12];dst[p+13]=items[k+13];dst[p+14]=items[k+14]
        // The shader uses the spare bottom row for range, age and the
        // two warm/cool multipliers. Keep the matrix origin high-precision.
        dst[p+3]=end
        dst[p+7]=seed
        dst[p+11]=items[k+16]
        dst[p+15]=items[k+17]
        m.count++
      }
    }
    reach=Math.sqrt(farthest)
    for(const m of draw){
      m.visible=!!m.count
      if(m.visible){
        m.instanceMatrix.clearUpdateRanges()
        m.instanceMatrix.addUpdateRange(0,m.count*16)
        m.instanceMatrix.needsUpdate=true
      }
    }
  }
  return {root,draw,update}
}


const vertex=/*glsl*/`
  attribute vec2 rib;
  attribute vec4 tissue;
  uniform vec3 playerPos;
  uniform float clock,snowCover;
  ${real?ventoGLSL:''}
  uniform sampler2D soilMap;
  uniform vec4 soilFrame;
  uniform float soilBase;
  varying vec3 P,N,ink;
  varying vec3 blade;
  void main(){
    vec3 root=instanceMatrix[3].xyz;
    float end=instanceMatrix[0].w;
    float d=distance(root.xz,playerPos.xz);
    // Keep an open silhouette on the opposite bank even when the lateral
    // distance is large. The youngest leaves recede into the parent tuft.
    // Inside ~30 m the scanned understory (flora.js) takes over.
    float open=(1.-smoothstep(.626*end,end,d))*smoothstep(18.,26.,d);
    if(open<.009){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
    mat3 m=mat3(instanceMatrix);
    // On rock (a crevice, a ledge, a stone's shoulder) only a stunted
    // tuft finds soil: a small polypody-sized fern, a knee-high cane.
    vec4 bed=textureLod(soilMap,(root.xz*soilFrame.z-soilFrame.xy+.5)*soilFrame.w,0.);
    float raw=dot(bed.rg,vec2(510.,1.9921875)),ground=raw+soilBase;
    float rock=max(smoothstep(.15,.6,bed.a),smoothstep(.12,.45,root.y-ground));
    rock*=step(1.,raw);
    vec3 q=m*position*mix(1.,.38,rock);
    // A coherent bend keeps each pinna on the rachis. The phase field
    // also runs along each separate shoot, turning the individual tips.
    float phase=instanceMatrix[1].w;
    float stem=clamp(position.y*1.024,0.,1.);
    float flex=stem*stem;
    ${real?'vec3 soffio=.55*ventoShrub(root.xz,stem,fract(phase));q+=soffio;float bend=length(soffio.xz);':`float gust=sin(dot(root.xz,vec2(.651,.159))+clock*1.35);
    gust+=.5*sin(root.z*.13-clock*2.83);
    float tip=sin(.725+phase*6.28+clock*3.247+dot(q,vec3(3.13,1.77,-2.16)));
    float bend=flex*(.0181*gust+.0089*tip);
    q.x+=bend;
    q.z+=.476*bend;
    q.y+=.0058*tip*stem;`}
    vec3 delta=q*open;
    P=root+delta;
    vec3 norm=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    N=normalize(m*norm);
    ${real?'':'N.y-=dot(N.xz,vec2(1.,.476))*bend*1.8;'}
    float kind=floor(.5+255.*tissue.a);
    float green=instanceMatrix[3].w,red=instanceMatrix[2].w;
    vec3 tint=vec3(red,green,1.18*green-.18*red);
    ink=tissue.rgb*tint;
    // October: bracken turns bronze and cinnamon, bramble leaves burgundy
    // and wine red, fireweed scarlet. Stems cure to brown. Each colony has
    // its own stage; a few fronds stay yellow-green.
    float lum=dot(tissue.rgb,vec3(.3,.59,.11));
    float stage=fract(phase*7.31+.17*position.y);
    vec3 fall;
    if(kind<1.5)fall=mix(vec3(.36,.24,.12),vec3(.5,.36,.18),stage);
    else if(kind<2.5)fall=mix(mix(vec3(.62,.36,.13),vec3(.76,.58,.24),stage),vec3(.46,.5,.17),step(.86,stage));
    // Late October: bramble mostly bronze-brown and dull burgundy, fireweed
    // mostly cured tan; only a few colonies keep a scarlet accent.
    else if(kind<3.5)fall=mix(mix(vec3(.4,.2,.12),vec3(.52,.36,.2),stage),vec3(.56,.11,.08),step(.86,fract(phase*3.7)));
    else fall=mix(mix(vec3(.52,.36,.2),vec3(.64,.5,.28),stage),vec3(.7,.16,.07),step(.9,fract(phase*5.3)));
    ink=fall*lum*2.4*tint*vec3(1.,.97,.9);
    // Winter: everything is dead, dry and brown above the snow.
    ink=mix(ink,mix(vec3(.3,.22,.15),vec3(.46,.37,.25),stage)*lum*2.2,snowCover);
    // Willowherb has finished flowering: silky seed plumes on rust pods.
    if(kind>4.5){
      vec3 pod=mix(vec3(.38,.2,.12),vec3(.5,.33,.2),min(1.,phase*1.864));
      float bloom=smoothstep(.344,.653,phase+(.951-position.y)*.531);
      vec3 plume=vec3(.86,.84,.8);
      if(kind>5.5)plume=vec3(.72,.62,.42);
      ink=tissue.rgb*mix(pod,plume,bloom)*(.31*red+.69*green);
    }
    // Ambient self-occlusion is steepest at the crown of the plant.
    ink*=.413+.667*smoothstep(-.012,.692,position.y);
    blade=vec3(rib,kind);
    vec3 eyeRelative=mat3(viewMatrix)*((root-cameraPosition)+delta);
    gl_Position=projectionMatrix*vec4(eyeRelative,1.);
  }
`
const fragment=/*glsl*/`
  varying vec3 P,N,ink;
  varying vec3 blade;
  uniform float damp;
  void main(){
    vec3 v=safeNorm(cameraPosition-P);
    vec3 n=safeNorm(N);
    float side=dot(n,v);
    side*=inversesqrt(side*side+.012);
    float facing=dot(n,sun)*side;
    float front=max(0.,facing);
    float back=max(0.,-facing);
    float sheer=sunShaft(-v);
    float light=surfaceLight(P,vec3(0.,.768,0.)+n*.21);
    float x=abs(blade.x);
    float y=clamp(blade.y,0.,1.);
    float leaf=step(1.5,blade.z)*(1.-step(4.5,blade.z));
    float stem=1.-step(1.5,blade.z);

    // Veins follow the folded blade coordinates. Suppress subpixel
    // features before they alias on the receding roadside plants.
    float fw=max(.024,fwidth(blade.x));
    float mid=sat(.5+(.043-x)/fw)*min(1.,.091/fw);
    float pitch=6.7*y-.85*x;
    float lateral=1.-smoothstep(.027,.121,abs(fract(pitch)-.5));
    lateral*=1.-smoothstep(.111,.46,fwidth(pitch));
    float rib=leaf*(.237*mid+.117*lateral*(1.-x));
    float cells=texture2D(fields,vec2(P.x+.572*P.y,P.z+.756*P.y)*.711).a;

    // The sawtooth bramble profile is fitted over three bent surfaces.
    // Reconstruct the Blender margins only where the teeth are resolved.
    float teeth=1.-smoothstep(.19,.85,11.*fwidth(y));
    if(blade.z>2.5&&blade.z<3.5){
      float cycle=fract(y*11.);
      float tooth=min(1.,min(cycle/.74,(1.-cycle)/.26));
      float arc=min(3.43*y,sqrt(4.*y*(1.-y))*(.826-.135*y));
      float edge=arc*(.941+.118*(tooth-.5)*teeth);
      if(x>edge)discard;
      rib+=sat(.5+(.033-(edge-x))/fw)*min(.179,.017/fw);
    }
    vec3 c=ink*(.934+.138*cells+rib);
    vec3 sky=bounce*(.937+.17*n.y*side+.017*light);
    float diffuse=.169+.668*front+.082*abs(n.y);
    float thin=(.312+.58*sheer)*back*(1.-stem*.772);
    float gloss=pow(abs(dot(n,safeNorm(sun+v))),39.);
    c*=sky+keyLight*light*(diffuse+thin*vec3(1.19,1.04,.69));
    c+=vec3(.017,.021,.012)*leaf*(1.-light)*(.58+.42*abs(n.y));
    c+=keyLight*(.056+.242*damp)*light*gloss*front*leaf;
    c+=keyLight*vec3(.024,.022,.005)*light*sheer*back*leaf;
    // On a slope, the outer uphill leaf can touch soil while its
    // downhill neighbour hangs freely. Follow the actual bank below it.
    vec4 bed=groundContact(P);
    if(snowCover>.01){
      // Buried to 15-30 cm; what shows above carries a little snow.
      if(bed.w>.5&&bed.x<snowCover*(.16+.16*cells))discard;
      c=mix(c,vec3(.8,.83,.88)*(sky+keyLight*light*.6),snowCover*.4*smoothstep(.35,.85,n.y*side+.3*cells));
    }
    float contact=bed.w*(1.-smoothstep(.013,.263,bed.x+.052*(cells-.419)));
    c*=1.-contact*(.228+.117*bed.y+.088*bed.z);
    gl_FragColor=vec4(aerial(c,P),1.);
  }
`
