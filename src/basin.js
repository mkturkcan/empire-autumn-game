import * as T from 'three'
import {binary} from './asset.js'
import {bridges,ranges} from './route.js'
import {flipped} from './orbit.js'
import {common,skyFunctions} from './light.js'
import {fallCanopyGLSL} from './crinale.js'

const vertex=/*glsl*/`
  varying vec3 P,N,base;
  varying float kind;
  attribute vec4 finish;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    base=finish.xyz;kind=finish.w*255.;
    // Empire Autumn: the carved castle keep on the Split Rock headland
    // (terrain above 295 m) settles into a rounded rock knob.
    float keep=smoothstep(-24120.,-24220.,p.z)*smoothstep(-24700.,-24600.,p.z)*smoothstep(-360.,-300.,p.x)*smoothstep(60.,0.,p.x);
    if(kind<10.5&&p.y>295.)p.y=mix(p.y,295.+(p.y-295.)*.18,keep);
    P=p.xyz;N=normal;
    if(kind>10.){
      float dx=(finish.x*255.-128.)/12.;
      p.z+=dx;
      vec2 right=normalize(vec2(cameraPosition.z-p.z,p.x-cameraPosition.x));
      p.xz+=right*dx;
      base.x=step(.0,dx);
      P=p.xyz;
    }
    gl_Position=projectionMatrix*(viewMatrix*p);
  }
`
const fragment=/*glsl*/`
  varying vec3 P,N,base;
  varying float kind;
  uniform sampler2D schist;
  uniform sampler2D botany,groves;
  vec3 slopes(vec3 n,vec3 p){
    vec2 h=p.xz+vec2(.31,-.23)*p.y;
    vec4 area=texture2D(fields,h*.00181);
    vec4 detail=texture2D(fields,h*.00837);
    vec2 bedding=vec2(p.z*.00658-p.x*.00312,p.y*.0094+p.x*.0011);
    vec4 fold=texture2D(schist,bedding+.025*area.xy+.009*detail.zw);
    float exposure=smoothstep(.273,.73,area.g+detail.a*.22-.126);
    float rock=smoothstep(.221,.594,1.-n.y+.235*(area.b-.5)+.182*(detail.b-.5));
    float meadow=smoothstep(.536,.816,area.a+detail.b*.173-.138);
    vec2 ground=vec2(-p.z+p.x*.362,p.y-p.x*.797)*.00186;
    // R direct and canopy shadow, G species, B ambient occlusion, A height.
    vec4 cover=texture2D(groves,ground,-.41);
    vec4 small=texture2D(groves,ground.yx*1.61,-.3);
    vec3 canopy=fallCanopy(p.xz,p.y,cover.g)*1.5;
    canopy=mix(canopy,vec3(.4,.34,.19),meadow*.5);
    canopy*=.68+detail.g*.432+area.b*.39;
    canopy*=.39+cover.b*.432+.54*cover.a+.255*small.b;
    if(snowCover>.01){
      // Snow under bare hardwoods reads pale grey-violet from the far shore;
      // conifer stands stay dark and open meadows go white.
      float con=smoothstep(.55,.7,cover.g+.2*(detail.g-.5));
      vec3 winter=mix(vec3(.66,.66,.7),vec3(.92,.93,.96),meadow)*(.75+.3*cover.a);
      winter=mix(winter,vec3(.16,.19,.18)+.18*detail.b,con*.7*(1.-meadow));
      canopy=mix(canopy,winter,snowCover);
    }
    float stratum=clamp(fold.b*1.44+.191*detail.a+.241*area.b,0.,1.);
    vec3 stone=mix(vec3(.217,.239,.251),vec3(.511,.482,.432),stratum);
    stone*=.485+.818*fold.b+.237*detail.r;
    vec3 normal=normalize(n+vec3(fold.r-.5,0.,fold.g-.5)*rock);
    float lit=max(.012,dot(sun,normal));
    float shade=smoothstep(.192,.683,area.r+.256*(detail.a-.5));
    vec3 ambient=bounce*(.699+.21*n.y+.142*shade);
    vec3 direct=keyLight*(.051+lit)*(.104+shade*.711)*cloudShade(p);
    vec3 c=mix(canopy,stone,rock);
    c*=ambient+direct;
    c*=mix(.221+cover.r*1.33+small.r*.414,.711+.264*detail.a,rock);
    c+=vec3(.264,.229,.075)*smoothstep(.648,.919,cover.r)*cover.b*(1.-rock);
    float shore=1.-smoothstep(.02,1.237,P.y+.9*detail.r);
    return mix(c,vec3(.419,.411,.351)*(.73+.375*detail.a)*(1.+.7*snowCover),shore);
  }
  vec3 paint(vec3 n,int id,vec3 dir,float dist){
    vec3 c=base;
    float farm=hash21(floor(P.xz/31.)+5.);
    if(id==1||id==4)c=farm<.32?vec3(.42,.12,.09):vec3(.74,.73,.69);
    if(id==2)c=farm<.5?vec3(.2,.2,.21):vec3(.29,.3,.28);
    float direct=max(0.,dot(n,sun));
    c*=bounce*(.907+.183*n.y)+keyLight*(.02+direct*.352);
    if(id==1){
      vec2 uv=vec2(dot(P.xz,vec2(n.z,-n.x))*.288,P.y*.294);
      vec2 m=abs(fract(uv)-.5);
      float windows=(1.-smoothstep(.176,.332,m.x))*(1.-smoothstep(.23,.36,m.y));
      float seed=hash21(floor(uv));
      vec3 glass=vec3(.101,.123,.119)+.068*seed;
      float lamp=smoothstep(.42,.91,dusk)*step(.83,seed);
      glass+=vec3(1.,.616,.213)*.858*lamp;
      c=mix(c,glass,windows);
    }
    if(id==3)c*=.776+.314*max(n.y,0.);
    if(id==7)c+=vec3(1.,.61,.292)*(1.+dusk);
    if(id==5)c+=vec3(.25,.242,.204)*sunShaft(dir);
    return c;
  }
  void main(){
    if(P.y<.016)discard;
    vec3 ray=P-eyePos;
    float dist=length(ray);
    vec3 dir=ray/max(dist,.001);
    float edge=smoothstep(2720.,5854.,dist);
    if(dist>5900.)discard;
    int id=int(kind+.5);
    // Sailing season is over once the lake freezes.
    if(id==5&&snowCover>.01)discard;
    // Empire Autumn: the hilltop castle town over the cape goes, and the
    // far-shore Italian villages thin to scattered farmhouses and barns.
    bool built=id==1||id==2||id==4||id==7;
    if((built||id==6)&&P.y>250.&&P.z<-24200.&&P.z>-25400.)discard;
    if(built&&hash21(floor(P.xz/90.)+17.)>.3)discard;
    vec3 n=normalize(N);
    // A far wall seen edge on has no plane of its own within one pixel: the
    // undefined normal of a single pixel spread through the mirror's mips and
    // stood as a black patch on the lake.
    vec3 plane=cross(dFdx(P),dFdy(P));
    float span=dot(plane,plane);
    vec3 facen=span>1.e-12?plane*inversesqrt(span):n;
    if(dot(facen,n)<0.)facen=-facen;
    vec3 c;
    if(id>10){
      vec2 uv=vec2(float(id-11),.0)*.25+base.rg*.245+.0025;
      vec4 tree=texture2D(botany,uv,-.41);
      if(tree.a<.32)discard;
      if(id<13){
        // Far-shore hardwoods in their October colour, one hue per crown.
        float L=dot(tree.rgb,vec3(.3,.59,.11));
        vec3 fc=fallCanopy(floor(P.xz*.12)*97.,0.,.5);
        tree.rgb=mix(tree.rgb,fc*L*5.5,smoothstep(.02,.08,tree.g-tree.b));
        if(snowCover>.01){
          if(tree.a<.32+.3*snowCover)discard;
          tree.rgb=mix(tree.rgb,vec3(.34,.32,.33)*(.7+L),snowCover);
        }
      }else if(snowCover>.01)tree.rgb=mix(tree.rgb,vec3(.7,.73,.78),snowCover*.45*smoothstep(.3,.6,tree.a+base.g*.3));
      c=tree.rgb*(.619+.437*base.b)*bounce*mix(.44,1.47,base.g);
    }else if(id==9)c=slopes(n,P)*(base*2.);
    else c=id==0?slopes(n,P):paint(facen,id,dir,dist);
    float peak=sunShaft(dir);
    float low=1.-smoothstep(20.,342.,P.y);
    vec3 haze=1.-exp(-dist*(.000163+.000045*low+.000031*peak)*airWeights());
    vec3 misty=mix(vec3(.45,.658,.788),vec3(.646,.431,.402),dusk)+vec3(.152,.109,.081)*peak;
    float fog=texture2D(fields,P.zy*vec2(.000917,.00286)+vec2(.783+clock/2048.,0.)).y;
    float rising=smoothstep(.452,.799,fog)*.374*exp(-abs(P.y-118.)*.0124)*smoothstep(311.,1757.,dist);
    vec3 outColor=mix(c,misty,haze+rising*(1.-haze));
    outColor+=vec3(1.,.761,.372)*peak*peak*(.023+.041*dusk);
    outColor=mix(outColor,mist,rainCloud*.896*(1.-exp(-dist*.00237)));
    if(edge>0.)outColor=mix(outColor,atmosphere(dir),edge);
    gl_FragColor=vec4(outColor,1.);
  }
`

function parse(buffer,material){
  const tiles=[],view=new DataView(buffer)
  let p=0
  function uint(){const r=view.getUint32(p,true);p+=4;return r}
  const bytes=n=>{const a=new Uint8Array(buffer,p,n);p+=n;return a}
  if(uint()!==0x4f47414c)throw Error('Lake survey header missing')
  const count=uint()
  for(let i=0;i<count;i++){
    const pole=uint()|0
    const parts=uint(),list=[]
    let vertices=0,indices=0
    for(let j=0;j<parts;j++){
      const n=uint(),k=uint()
      const xyz=new Int16Array(bytes(n*6).slice().buffer)
      const normal=new Int8Array(buffer,p,n*3);p+=n*3
      const color=bytes(n*4)
      const idx=new Uint16Array(bytes(k*2).slice().buffer)
      list.push({n,k,xyz,normal,color,idx})
      vertices+=n;indices+=k
    }
    const coords=new Float32Array(vertices*3),normals=new Int8Array(vertices*3),colours=new Uint8Array(vertices*4),faces=new Uint16Array(indices)
    let v=0,f=0
    for(const {n,k,xyz,normal,color,idx} of list){
      for(let j=0;j<n*3;j++)coords[3*v+j]=xyz[j]*.125
      normals.set(normal,v*3);colours.set(color,v*4)
      for(let j=0;j<k;j++)faces[f+j]=idx[j]+v
      v+=n;f+=k
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(coords,3))
    g.setAttribute('normal',new T.BufferAttribute(normals,3,true))
    g.setAttribute('finish',new T.BufferAttribute(colours,4,true))
    g.setIndex(new T.BufferAttribute(faces,1))
    g.computeBoundingSphere()
    const m=new T.Mesh(g,material)
    m.position.set(-2048,0,-pole)
    m.name='Lago / '+pole
    m.layers.set(6)
    m.renderOrder=18
    m.updateMatrixWorld(true)
    m.matrixWorldAutoUpdate=m.matrixAutoUpdate=false
    tiles.push(m)
  }
  if(p!==buffer.byteLength)throw Error('Lake survey data is truncated')
  return tiles
}

// Silhouette refresh distance, squared. The projected chart remains
// stable between updates. The shortest interval is for passing piers.
export function reflectionBudget(d,view,around){
  const close=!!ranges(d,bridges,108)
  const crossings=close||!!ranges(d,bridges,526)
  const level=view?.probe??256
  const width=level>900?1536:level>600?1088:level>420?1056:level>340?884:level>285?736:level<224?392:524
  const height=Math.round(width*.51)
  return {crossings,width,height,threshold:close?(around?1.69:12.96):crossings?121:351}
}

// Lake-bed survey seen from above: world height of the first surface under
// each point (the tiles carry their own drowned slopes). Water depth for the
// shallows is read from it in lake().
const bedVertex=/*glsl*/`
  varying float h;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    h=p.y;
    gl_Position=projectionMatrix*(viewMatrix*p);
  }
`
const bedFragment=/*glsl*/`
  varying float h;
  void main(){gl_FragColor=vec4(h+60.,0.,0.,1.);}
`
const BED=2048
class Basin{
  constructor(buf,u,cape){
    this.u=u
    this.material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:common+skyFunctions+fallCanopyGLSL+fragment,side:T.DoubleSide,uniforms:u})
    const root=this.root=new T.Group()
    root.name='Shores of Lago di Sera'
    this.tiles=[...parse(buf,this.material),...parse(cape,this.material)]
    for(const tile of this.tiles)root.add(tile)
    // Radiance, not display values: the sun-lit sky and white hulls must
    // keep their range under the Fresnel weight. Mips give the rough water
    // its blur; the sky writes alpha 0 so piers can still mask the glitter.
    this.target=new T.WebGLRenderTarget(524,258,{depthBuffer:true,type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
    this.target.texture.name='Lago / east bank reflection'
    this.cam=new T.PerspectiveCamera()
    this.cam.layers.set(6)
    this.temp=new T.Vector3()
    this.frame=0
    this.lastPos=new T.Vector3()
    this.q=new T.Quaternion()
    u.lagoMap={value:this.target.texture}
    u.lagoVP={value:new T.Matrix4()}
    u.skyNoDisc??={value:0}
    this.bed=new T.WebGLRenderTarget(1024,1024,{depthBuffer:true,type:T.HalfFloatType})
    this.bed.texture.name='Lago / bed survey'
    this.bedMaterial=new T.ShaderMaterial({vertexShader:bedVertex,fragmentShader:bedFragment,side:T.DoubleSide})
    this.bedCam=new T.OrthographicCamera(-BED/2,BED/2,BED/2,-BED/2,1,2400)
    this.bedCam.layers.set(6)
    this.bedMark=null
    // xy: survey centre (x, z), z: 1/extent. Zero extent: no survey yet.
    ;(u.lakeBed??={value:null}).value=this.bed.texture
    u.lakeBedRect??={value:new T.Vector3(0,0,0)}
  }
  // A 2 km square around the eye, 2 m texels, redrawn every 600 m.
  survey(r,eye){
    const m=this.bedMark
    if(m&&Math.abs(m.x-eye.x)<600&&Math.abs(m.y-eye.z)<600)return
    const cx=Math.round(eye.x/8)*8,cz=Math.round(eye.z/8)*8
    this.bedMark=new T.Vector2(cx,cz)
    const c=this.bedCam
    c.position.set(cx,1200,cz);c.up.set(0,0,-1);c.lookAt(cx,0,cz);c.updateMatrixWorld()
    const clear=new T.Color(),alpha=r.getClearAlpha()
    r.getClearColor(clear)
    const vis=this.tiles.map(t=>t.visible),s=this.scene,old=s?.overrideMaterial,sky=this.sky?.visible
    try{
      for(const t of this.tiles)t.visible=true
      // Stored as height + 60 m: the cleared 0 reads as open deep water.
      r.setClearColor(0x000000,1)
      r.setRenderTarget(this.bed)
      if(s){
        // The road corridor's own banks (layer 0), the lake tiles (6) and
        // the ridges (7), all through one height-only program.
        s.overrideMaterial=this.bedMaterial
        if(this.sky)this.sky.visible=false
        c.layers.set(0);c.layers.enable(6);c.layers.enable(7)
        r.render(s,c)
      }else{
        for(const t of this.tiles)t.material=this.bedMaterial
        r.render(this.root,c)
      }
    }finally{
      if(s)s.overrideMaterial=old
      if(this.sky)this.sky.visible=sky
      c.layers.set(6)
      this.tiles.forEach((t,i)=>{t.material=this.material;t.visible=vis[i]})
      r.setClearColor(clear,alpha)
    }
    this.u.lakeBedRect.value.set(cx,cz,1/BED)
  }
  update(r,camera,force,all,view){
    const c=this.cam,eye=camera.position,u=this.u
    this.root.visible=all||u.under.value<.9
    // Real roads: acqua.js draws the open water and needs no second view.
    if(!this.root.visible||this.idle)return
    const p=camera.getWorldDirection(this.temp)
    for(const mesh of this.tiles){
      const dz=mesh.position.z-eye.z-320
      mesh.visible=(all||dz<944||p.z>-.54)&&Math.abs(dz)<6450
    }
    // A lower-frequency planar reflection is sufficient at this distance.
    // The projected UVs use the stored pass camera, even between refreshes.
    const delta=eye.distanceToSquared(this.lastPos)
    const similarity=Math.abs(camera.quaternion.dot(this.q))
    const q=reflectionBudget(u.odometer.value,view,all)
    const resize=q.width!==this.target.width||q.height!==this.target.height
    const fovChanged=Math.abs(c.fov-camera.fov-14)>1.52||Math.abs(c.aspect-camera.aspect)>.021
    if(!force&&!resize&&!fovChanged&&this.drawSpans===q.crossings&&delta<q.threshold&&similarity>.9987)return
    if(resize)this.target.setSize(q.width,q.height)
    this.drawSpans=q.crossings
    this.q.copy(camera.quaternion);this.lastPos.copy(eye)
    c.position.copy(eye);c.position.y*=-1
    c.up.set(0,1,0).applyQuaternion(camera.quaternion)
    c.up.y*=-1
    p.y*=-1
    c.lookAt(p.add(c.position))
    c.fov=camera.fov+14;c.aspect=camera.aspect;c.near=8;c.far=camera.far
    c.view=flipped(camera.view)
    c.updateProjectionMatrix();c.updateMatrixWorld()
    u.lagoVP.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    this.survey(r,eye)
    r.setRenderTarget(this.target)
    const clear=r.autoClear,alpha=r.getClearAlpha(),pass=u.passId.value
    const tex=this.target.texture
    // Build the mip chain once, after the last layer (the sky).
    tex.generateMipmaps=false
    try{
      r.setClearAlpha(0)
      r.render(this.root,c)
      if(this.crossings&&q.crossings){
        // Share the depth attachment with the headland and its islands.
        // Leave the actual viaducts in the main scene graph. The reflected
        // camera clips their foundations at the waterline in bridgeFragment.
        r.autoClear=false
        c.layers.set(0)
        u.passId.value=3
        r.render(this.crossings,c)
      }
      if(this.shores&&q.width>=884){
        // The surveyed hills and distant ridges around the lake, so the
        // headlands and fall hillsides appear in the mirror. Both terrain
        // shaders discard below the waterline; pass 3 takes the cheap
        // canopy colour path in the near hill shader.
        r.autoClear=false
        c.layers.set(0)
        c.layers.enable(7)
        u.passId.value=3
        for(const shore of this.shores)r.render(shore,c)
        if(this.nature){
          // Shoreline woods in the mirror: the light reflection set of
          // the road puddles (pass 1), full catchment.
          c.layers.set(3)
          u.passId.value=1
          this.nature.selectPass(1)
          r.render(this.nature.root,c)
        }
      }
      if(this.sky){
        // Sky, cloud and the far ranges fill every pixel no shore covers,
        // through the same depth test. Alpha 0 marks open sky.
        r.autoClear=false
        c.layers.set(0)
        u.passId.value=0
        u.skyNoDisc.value=1
        // The sky program also holds the lake sampler: never bind the
        // target it is drawing into (a feedback loop drops the draw).
        u.lagoMap.value=this.bed.texture
        tex.generateMipmaps=true
        r.render(this.sky,c)
      }
    }finally{
      u.lagoMap.value=tex
      tex.generateMipmaps=true
      u.skyNoDisc.value=0
      r.autoClear=clear
      r.setClearAlpha(alpha)
      c.layers.set(6)
      u.passId.value=pass
    }
    this.frame++
  }
}

async function chart(name){
  const res=await binary('./models/'+name+'.bin')
  if(!res.ok)throw Error('Could not read the lake tiles')
  const data=await res.arrayBuffer()
  if(new Uint8Array(data)[0]!==31)return data
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

export async function loadBasin(u,open=false){
  // Real routes: the water renderer (reflection, bed survey) without the
  // fictional lake's shore tiles.
  if(open){const none=new Uint32Array([0x4f47414c,0]).buffer;return new Basin(none,u,none.slice(0))}
  const [lake,cape]=await Promise.all([chart('lago'),chart('promontorio')])
  return new Basin(lake,u,cape)
}
