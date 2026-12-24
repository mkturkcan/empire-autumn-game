import * as T from 'three'
import {showTear} from './torn-tread.js'
import {prepareSkin,updateSkin,clearSkin} from './crash-skin.js'
import {alignHub} from './wishbone.js'
import {LampDamage,lampFragment,lampProbes} from './dent-lamps.js'
import {GlassDamage,glassFragment,prepareGlass} from './damage-glass.js'
import {LensDamage,prepareLenses} from './damage-lenses.js'
import {TrimDamage,trimVertex,prepareTrim} from './damage-trim.js'
import {DentSolver,contactFrame,MASK_SIZE,wearPixels,prepareDentSource} from './damage-core.js'
import {aste,modelOf,shapes} from './fleet.js'
import {stecche} from './stecche.js'
import {lineup} from './motor.js'
import * as WorkerModule from './damage-worker.js?worker&inline'
import {Scocca,piegaGLSL,taglioGLSL} from './scocca.js'
import {piegheGLSL,piegheUniforms,piegaDi} from './pieghe.js'
import {real} from './route.js'
import {lamiera} from './poi.js'
import {apparecchio} from './leggero.js'
import {tieni} from './scarico.js'

const {abs}=Math,{clamp}=T.MathUtils

export {contactFrame}
export function makeWearMap(texels=wearPixels(),n=MASK_SIZE){
  const map=new T.DataTexture(texels,n,n,T.RGBAFormat)
  map.name='Scored lacquer and safety glass'
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

const damageVertex=/*glsl*/`
  #define FERMO restPoint
  attribute vec4 crease;
  attribute vec3 restPoint,restNormal;
  attribute float paneId;
  uniform vec4 foldWave,foldAxis;
  varying float vPane;
  varying vec4 vCrease;
`
const damageFragment=/*glsl*/`
  varying vec4 vCrease;
  uniform sampler2D abrasionMap;
  uniform vec4 heatSpot,hotScar;
  ${lampFragment}
  ${glassFragment}
  vec3 markedSurface(vec3 c){
    float wear=clamp(vCrease.x,0.,1.);
    float crush=clamp(vCrease.y,0.,1.);
    vec2 uvMark=vCrease.zw/max(.001,wear);
    vec4 mark=texture2D(abrasionMap,uvMark);
    float m=floor(vFinish.x+.5);
    float entered=smoothstep(.04,.67,wear);
    vec4 patchiness=texture2D(fields,uvMark*1.76);
    float stressed=smoothstep(.33,.887,crush)*smoothstep(.16,.55,wear)*(.43+.61*patchiness.g);
    float kink=smoothstep(.711,.971,crush);
    float glass=float(m==1. || (m>=7. && m<=10.));
    float dry=clamp(.133*wear+.397*stressed+.113*kink,0.,.736);
    c=mix(c,vec3(.053,.046,.039)+.049*patchiness.a,dry*(1.-.8*glass));
    float edge=smoothstep(.11,.77,wear*1.27+.536*(mark.a-.437));
    float score=clamp(1.16-.74*crush,.44,1.);
    // A scrape skips at the folds. Anchor the broken edges in the rest
    // panel so another impact cannot scroll the grain around the dent.
    vec2 uvFlake=vec2(vLocal.z+.73*vLocal.x,vLocal.y-.34*vLocal.x+.16*vLocal.z);
    vec3 surfaceGrain=texture2D(fields,uvFlake*1.737).grb;
    float graze=smoothstep(.193,.747,.53*surfaceGrain.y+.47*surfaceGrain.x+.128*patchiness.r);
    float scar=mark.r*edge*entered*score*(.38+.62*graze);
    float steel=mark.g*edge*entered*score*(.17+.83*graze);
    float facing=abs(dot(safeNorm(vNormal),safeNorm(cameraPosition-vWorld)));
    float light=smoothstep(.053,.44,dot(c,vec3(.299,.587,.114)));
    vec3 vein=(vec3(.446,.461,.474)+vec3(.352,.363,.348)*mark.a)*(.64+.36*facing);
    vein*=.44+.4*light+.21*surfaceGrain.z;
    vec3 paint=mix(c,vec3(.022,.018,.02),scar*.93);
    paint=mix(paint,vein,steel*(.563+.312*wear));
    float chip=smoothstep(.771,1.02,patchiness.b+.171*crush+.19*(mark.a-.5))*entered;
    // Exposed primer rims the torn steel. Deeply folded paint loses
    // lacquer in islands rather than darkening the entire end uniformly.
    float fleck=smoothstep(.629,.86,mark.a+.37*chip+.13*crush);
    paint=mix(paint,vec3(.083,.074,.068),min(.68,chip*.91));
    paint=mix(paint,vein*.81,chip*fleck*.789);
    // Only the measured strain peaks split the coating. Lacquer lifts
    // along the fold, showing a narrow glint at a torn edge, darker
    // primer around it and occasional fresh metal in the exposed patch.
    float peel=.361*mark.a+.171*surfaceGrain.r+.069*surfaceGrain.g+.292*patchiness.g+.143*mark.r+.319*kink;
    float lifted=smoothstep(.642,.829,peel)*kink;
    float cut=(1.-smoothstep(.016,.069,abs(peel-.741)))*kink;
    float raw=smoothstep(.821,.961,peel+.124*patchiness.r);
    vec3 split=mix(vec3(.029,.026,.031)+.063*patchiness.a,vein*.779,raw);
    paint=mix(paint,split,lifted*.937);
    paint=mix(paint,vein,cut*(.468+.293*facing));
    // Crisp sheared lacquer follows the solver's tangential strain.
    // The thin light edge is primer. Compressed recesses catch less sky.
    float splitLine=abs(peel-.733)+.0075*(patchiness.b-.5);
    float tear=(1.-smoothstep(.012,.068,splitLine))*smoothstep(.629,.831,crush)*entered;
    float lip=(1.-smoothstep(.001,.024,abs(splitLine-.06)))*kink*entered;
    paint*=1.-.21*stressed-.147*kink;
    paint=mix(paint,vec3(.033,.023,.022),tear*.932);
    paint=mix(paint,vein,lip*.684);
    c=mix(paint,c,glass);
    if(hotScar.w>0.){
      vec3 delta=(vLocal-hotScar.xyz)*vec3(.858,1.14,.968);
      float soot=(1.-smoothstep(.176,1.019,length(delta)+.346*(patchiness.g-.5)))*hotScar.w;
      c=mix(c,vec3(.021,.017,.016)+.042*mark.a,soot*(.633+.245*chip)*(1.-.37*cut));
    }
    if(heatSpot.w>0.){
      vec3 lampRay=heatSpot.xyz-vWorld;
      float power=heatSpot.w/(.76+dot(lampRay,lampRay));
      float toward=max(0.,dot(safeNorm(vNormal),safeNorm(lampRay)));
      c+=vec3(1.,.361,.082)*power*(.039+.229*toward)*(1.-.365*stressed);
    }
    return c;
  }
`
// The warm-up proxies and later traffic panels use the same shader text.
// Reuse those strings, including their cached hashes, without retaining
// materials, live vehicle uniforms or any renderer resources.
const programs=new Map()
// Crushed sheet on the real roads. Nose and tail: the folds of the solver, drawn once more for every dot (pieghe.js). Elsewhere it is flat between its creases:
// there the light takes the face of the triangle, not the soft normal. And what is seen of a loose panel from behind is not lacquered.
const pieghe=/*glsl*/`
  varying vec4 vCrease,vRetta;
  varying float vPane;
  uniform vec3 piegaX;
  uniform vec4 foldWave,foldAxis,heatSpot,hotScar;
  uniform sampler2D abrasionMap;
  ${piegheGLSL}
  vec3 increspa(vec3 n){
    vec3 g=cross(dFdx(vWorld),dFdy(vWorld));float px=max(length(dFdx(vLocal)),length(dFdy(vLocal))),l=dot(g,g),q=0.;
    riga=9.;fondo=0.;
    #ifndef LASTRE
    vec3 r=normalize(vRetta.xyz),m=piegato(vLocal,r,px,q);
    if(vCrease.y<-.01){q=fondo=0.;riga=9.;} // (a bar, a lamp: stiff, stecche.js)
    if(q>0.){
      q*=1.-foldWave.w*(1.-smoothstep(0.,.4,foldAxis.z));fondo*=q; // (the blow is not through yet: the vertex program below holds the sheet back)
      if(piegaX.z>.5){m=mix(r,m,.45);riga+=.004;} // (a bonnet that has sprung open stands in its own crease, scocca.js)
      float c=cos(vRetta.w),s=sin(vRetta.w);m.yz=vec2(m.y*c-m.z*s,m.y*s+m.z*c);
      n=normalize(mix(n,normalize(mat3(modelMatrix)*m),.92*q));
    }
    #endif
    float k=(1.-q)*.5*smoothstep(.2,.62,vCrease.y);
    if(l<1e-16||k<=0.)return n;
    g*=inversesqrt(l);return normalize(mix(n,dot(g,n)<0.?-g:g,k));
  }
  float perduto(); // (damage-glass.js: how much of the pane is not there any more)
  // (four corners of a cell at a time)
  vec4 dadi(vec4 x,vec4 y,float z){x=fract(x*.1031);y=fract(y*.1031);z=fract(z*.1031);vec4 d=x*(z+31.32)+y*(y+31.32)+z*(x+31.32);return fract((x+y+2.*d)*(z+d));}
  float nube(vec3 p){
    vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);vec4 x=i.x+vec4(0.,1.,0.,1.),y=i.y+vec4(0.,0.,1.,1.),d=mix(dadi(x,y,i.z),dadi(x,y,i.z+1.),f.z);d.xy=mix(d.xy,d.zw,f.y);return mix(d.x,d.y,f.x);
  }
  // how much of a dot px wide a line of half width w covers that passes at the distance d
  float copre(float d,float w,float px){float h=max(w,.5*px);return clamp((h-d)/px+.5,0.,1.)*min(1.,w/h);}
  // What a blow leaves on the paint. The colour stays on the folds; along the sharpest ridges the lacquer has split: bare steel on the edge, grey primer beside it,
  // hairlines next to it and islands where it has flaked off. Where something struck, the sheet is rubbed dull and scored. c: the lit colour, luce: the light on a
  // dull white sheet there, cielo: what a mirror shows there.
  vec3 ferita(vec3 c,vec3 lacca_,int m,vec3 luce,vec3 cielo,float px){
    float M=float(m);if(piegaX.z-M-float(gl_FrontFacing)>.1)return lacca_*luce*.7+.012*luce; // (the inner side of a loose panel has the colour, but no clear coat)
    float w=clamp(vCrease.x,0.,1.);bool dipinto=m==0;
    if(max(min(.002-w,riga-1.),max(.5-abs(M-1.),4.-abs(M-7.5)))>0.)return c; // (nothing there; glass, 1; lamps and plates, 4 to 11)
    c*=1.-.42*fondo;
    vec3 fondino=vec3(.2,.196,.185)*luce,nudo=cielo*vec3(.5,.51,.52)+.08*luce;
    if(!dipinto){fondino=vec3(.075)*luce;nudo=vec3(.16)*luce;} // (plastic: it whitens where it has been bent)
    if(riga<.05){
      float a=nube(vLocal*230.),b=nube(vLocal*67.),d=nube(vLocal*9.+3.7),u=max(0.,riga+.003*(a-.5)+.007*(b-.5)),rotta=smoothstep(.36,.6,d);
      float orlo_=copre(u,.0026,px)*rotta,filo=copre(u,.0008,px)*rotta;
      // (cracks beside the ridge, along it, and never all of them)
      float h=u/.0072,capelli=step(1.,h)*step(h,4.)*copre(abs(fract(h)-.5)*.0072,.00035,px)*smoothstep(.45,.6,b+.3*(d-.5))*rotta;
      float isola=.62*b+.38*a+.24*max(0.,1.-riga/.024)*rotta-.84; // (close to the ridge only: spread over the whole nose they were confetti)
      c=mix(c,fondino,max(max(orlo_,smoothstep(.015,.05,isola)),.7*capelli));
      c=mix(c,nudo,max(filo,.8*smoothstep(.09,.13,isola)));
    }
    if(w>.01){
      vec4 s=texture2D(abrasionMap,vCrease.zw/w);
      float urto=smoothstep(.14,.6,w);
      c=mix(c,c*.6+vec3(.035,.033,.031)*luce,urto*(.2+.6*s.a));
      c=mix(c,vec3(.022,.021,.02)*luce,.85*s.r*urto);
      c=mix(c,mix(fondino,nudo,.6),.75*s.g*urto);
    }
    return c;
  }
`
// Heat and soot, on the finished picture.
const bruciata=/*glsl*/`
  vec3 bruciata(vec3 c){
    vec2 q=vCrease.zw/max(.001,clamp(vCrease.x,0.,1.));
    float a=texture2D(abrasionMap,q).a,macchia=texture2D(fields,q*1.76).g;
    if(hotScar.w>0.){
      vec3 delta=(vLocal-hotScar.xyz)*vec3(.858,1.14,.968);
      float soot=(1.-smoothstep(.176,1.019,length(delta)+.346*(macchia-.5)))*hotScar.w;
      c=mix(c,vec3(.021,.017,.016)+.042*a,soot*.7);
    }
    if(heatSpot.w>0.){
      vec3 lampRay=heatSpot.xyz-vWorld;
      float power=heatSpot.w/(.76+dot(lampRay,lampRay));
      c+=vec3(1.,.361,.082)*power*(.039+.229*max(0.,dot(safeNorm(vNormal),safeNorm(lampRay))));
    }
    return c;
  }
`
// Where the two forms of the paint (vernice.js: the short one of the light game, the full one) take their normal, and where they lay age and dirt on the lit
// colour: there the folds and the wounds come in. (tests/pieghe.test.js looks whether both places are still there.)
// (through a hole in a door one looks into the cabin without a mirror in between)
const conPieghe=src=>src.replace(/(env\*=tetto_\(normalize\(vFace\)\.y,nv,f,Fg\);)/,'$1if(vPane>.5)Fg*=1.-perduto();')
  .replace(/N=normalize\(vNormal\);/g,'N=increspa(normalize(vNormal));')
  .replace(/(color=segni\(color,m==0,usura,sat\([^;]*?\),)(amb\*ao\+keyLight\*nl\*shade)\);/,'$1$2);color=ferita(color,base,m,$2,env,px);')
  .replace(/(color=segni\(color,m==0,usura,sat\(moisture\),)(ambient\*ao\+keyLight\*nl\*shade)\);/,'$1$2);color=ferita(color,base,m,$2,reflection,px);')
function damageShaders(source){
  const cached=programs.get(source.fragmentShader)
  if(cached&&cached.vertex===source.vertexShader)return cached
  const replaceMain=(src,own='')=>src.replace(/void\s+main\s*\(\s*\)\s*\{/,own+'void cleanBody(){')
  const body=real?conPieghe(replaceMain(source.fragmentShader,pieghe)):replaceMain(source.fragmentShader)
  const pair={
    vertex:source.vertexShader,
    vertexShader:damageVertex+(real?'varying vec4 vRetta;':'')+replaceMain(source.vertexShader)+trimVertex+(real?piegaGLSL:'')+`
      void ammacca(){
        cleanBody();vCrease=crease;vLocal=restPoint;vPane=paneId;${real?'vRetta=vec4(restNormal,0.);':''}
        if(trimFault>.5)hingeTrim();
        ${real?'if(piegaX.z>.5){piegaCofano();return;}':''}
        // The impact reaches the outer skin before its supporting members.
        // A brief compression and elastic rebound settle exactly on the
        // solver's permanent shape. Keep earlier, distant dents still.
        if(foldWave.w>0.){
          vec3 delta=restPoint-foldWave.xyz;
          float depth=dot(foldAxis.xy,delta.xz);
          float u=dot(vec2(foldAxis.y,-foldAxis.x),delta.xz)*foldAxis.w;
          float q=length(vec3(u,delta.y*1.34,depth*.716));
          float t=clamp(1.17*foldAxis.z-.121*q,0.,1.);
          float response=foldWave.w*(1.-smoothstep(.701,1.558,q));
          float retain=.964*(1.-smoothstep(.0,.458,t))*response;
          float rebound=.084*sin((t-.235)*9.334)*smoothstep(.236,.423,t)*(1.-smoothstep(.44,.996,t));
          // Delay the highlight, fractured paint and surface displacement
          // together. The end state stays identical to the CPU deformation.
          vFace=mix(vFace,restNormal*(dot(restNormal,restNormal)>9.?1./32767.:1.),retain); // (it comes as raw whole numbers: thousands long, it made a rear screen of a side window)
          vNormal=mat3(modelMatrix)*vFace;
          vCrease.xy*=1.-retain;
          vec3 offset=(position-restPoint)*(rebound*response-retain);
          vWorld+=mat3(modelMatrix)*offset;
          gl_Position+=projectionMatrix*(modelViewMatrix*vec4(offset,0.));
        }
      }
      // What the paint hides stays hidden, whatever the dents have added (vernice.js, coachVertex).
      void main(){
        ammacca();
        #ifdef NASCOSTO
        if(fuori>.5)gl_Position=NASCOSTO;
        #endif
      }
    `,
    // Both the warm-up proxy and the deformed body own only the sprung
    // shell. Wheels and calipers continue using their original material.
    fragmentShader:'#define COACH_SKIN 1\n'+body+(real?`${bruciata}${lampFragment}${glassFragment}`+taglioGLSL:damageFragment)+`
      void main(){
        ${real?'taglio();':''}
        cleanBody();
        // (a strong Mac: glass and lamps have a program of their own, veli.js, and neither has what only the other can suffer)
        #if !defined(RICCO)||defined(VETRI)
        if(lampFault>.5)damagedOptics(gl_FragColor);
        #endif
        #if !defined(RICCO)||!defined(VETRI)
        ${real?'if(heatSpot.w>.001||hotScar.w>.001)gl_FragColor.rgb=bruciata(gl_FragColor.rgb);':'if(vCrease.x>.001||heatSpot.w>.001||hotScar.w>.001)gl_FragColor.rgb=markedSurface(gl_FragColor.rgb);'}
        #endif
        #if !defined(RICCO)||defined(VETRI)
        if(brokenGlass>.5&&vPane>.5)gl_FragColor.rgb=brokenPane(gl_FragColor.rgb);
        #endif
        ${real?'gl_FragColor.rgb=mix(dot(gl_FragColor.rgb,vec3(.3,.59,.11))*vec3(.62),gl_FragColor.rgb,orlo);':''}
      }
    `
  }
  if(programs.size<6)programs.set(source.fragmentShader,pair)
  return pair
}
function damageMaterial(source,map,heat,panel){
  const {vertexShader,fragmentShader}=damageShaders(source)
  return new T.ShaderMaterial({
    name:'Crumpled coachwork'+(source.defines?.LIVREA?' with livery':source.defines?.VETRI?' of glass':''),defines:{...source.defines},side:source.side,
    uniforms:{...source.uniforms,...panel.uniforms,abrasionMap:{value:map},heatSpot:{value:heat}},
    vertexShader,fragmentShader
  })
}

// Compile only. The damage attributes and uniforms are populated by the
// solver when a car is actually struck, never uploaded by these proxies.
// Keep a reference during repairs so the next impact can reuse the program.
export function impactPrograms(cars,fx){
  const proxy=(car,source)=>{const o=new T.Mesh(car.shell.geometry,damageMaterial(source,fx.wear,fx.heat,{uniforms:{}}));o.visible=false;return o}
  return cars.filter(car=>car?.shell).flatMap((car,i)=>[proxy(car,car.shell.material),...car.vele&&!i?[proxy(car,car.vele[0]())]:[]]) // (glass and lamps: one for all, veli.js)
}

function sourceOf(data,body=data.body){
  const {position,normal,finish}=body.attributes
  return {rest:position.array,normal:normal.array,ids:finish.array,
    idx:body.index.array,scale:normal.normalized?32767:1,
    front:data.front,rear:data.rear,variant:data.variant??data.id,aste:data.lite?[]:aste(data.variant??data.id),stecche:data.lite?[]:stecche(shapes[modelOf(data.variant??data.id).file]?.parts,modelOf(data.variant??data.id).file)}
}

// Populate only immutable model lookups. A garage car or parked traffic
// instance never gets a damage clone, a dent or a physics event here.
function prepareBody(source,worker){
  prepareGlass(source)
  lampProbes(source)
  if(!worker){
    prepareLenses(source)
    prepareSkin(source.rest)
    prepareDentSource(source)
    if(source.rest.length>60000)prepareTrim(source)
  }
}

// Worker ownership and epochs stay here so a panel can be repaired, swapped
// or recycled by the traffic pool while an earlier collision is in flight.
export class DamageJobs {
  constructor(){
    this.panels=new Map()
    this.serial=0
    this.ticket=0
    this.models=new Map()
    this.preparing=new Map()
    this.waiters=[]
    this.worker=null
    const can=typeof Worker==='function'&&typeof window==='object'
    // (a phone: twenty megabytes of tables wait for a blow that may never come. The worker begins with the first one, and its dents appear a moment later than those after it.)
    this.later=can&&!apparecchio.dents
    if(can&&!this.later)this.begin()
    this.ready=!this.worker
    this.map=makeWearMap(this.later?new Uint8Array(4):this.worker?new Uint8Array(MASK_SIZE*MASK_SIZE*4):undefined,this.later?1:MASK_SIZE)
  }
  begin(){
    this.later=false
    try{
      const Factory=WorkerModule.default
      this.worker=new Factory()
      this.worker.onmessage=({data})=>this.receive(data)
      this.worker.onerror=()=>this.fallback()
      this.worker.onmessageerror=()=>this.fallback()
    }catch{this.worker=null}
  }
  get crew(){return this.worker||this.later} // (somebody who does the long sums)
  // The picture of scratches and bare metal.
  wear(pixels){
    if(this.map.image.width!==MASK_SIZE){this.map.dispose();this.map.image={data:pixels,width:MASK_SIZE,height:MASK_SIZE}}else this.map.image.data=pixels
    this.map.needsUpdate=true
  }
  idle(){
    if(this.ready&&this.empty())return Promise.resolve()
    return new Promise(resolve=>this.waiters.push(resolve))
  }
  prepareBodies(models){
    if(this.later)return
    for(const data of models){
      if(!data?.body)continue
      const source=sourceOf(data)
      prepareBody(source,this.worker)
      // Three player meshes and six LODs. A replacement or user-built
      // mesh beyond this limit follows the normal per-actor transfer.
      if(!this.worker||this.models.has(source.rest)||this.models.size>=9)continue
      const key=this.models.size+1
      this.models.set(source.rest,{key,source})
      this.preparing.set(key,source)
      try{this.worker.postMessage({prepare:key,source})}
      catch{this.fallback()}
    }
  }
  empty(){
    if(this.preparing.size)return false
    for(const panel of this.panels.values())if(panel.queued.length)return false
    return true
  }
  notify(){
    if(!this.waiters.length||!this.ready||!this.empty())return
    for(const resolve of this.waiters)resolve()
    this.waiters.length=0
  }
  activate(panel){
    if(!this.worker||panel.disposed||panel.id!==0)return
    const id=++this.serial
    panel.id=id
    this.panels.set(id,panel)
    const source=panel.source
    const model=this.models.get(source.rest)
    const shared=model&&model.source.idx===source.idx&&model.source.ids===source.ids&&
      model.source.normal===source.normal&&model.source.variant===source.variant&&
      model.source.front===source.front&&model.source.rear===source.rear&&model.source.scale===source.scale
    try{this.worker.postMessage(shared?{id,modelKey:model.key}:{id,source,survey:panel.trim.needsSurvey})}
    catch{this.fallback()}
  }
  release(panel){
    if(panel.id===0)return
    const id=panel.id
    this.panels.delete(id)
    panel.id=0
    panel.queued.length=0
    try{this.worker?.postMessage({id})}
    catch{this.fallback()}
    this.notify()
  }
  submit(panel,frame){
    if(this.later){this.ready=false;this.begin()}
    this.activate(panel)
    if(!this.worker){panel.applyLocal(frame);return}
    frame.ticket=++this.ticket
    panel.queued.push(frame)
    try{this.worker.postMessage({id:panel.id,frame})}
    catch{this.fallback()}
  }
  receive(data){
    if(!this.worker)return
    if(data.missing){
      this.fallback()
      return
    }
    if(data.pixels){
      this.wear(data.pixels)
      this.ready=true
    }else if(data.prepared){
      const source=this.preparing.get(data.prepared)
      if(!source)return
      this.preparing.delete(data.prepared)
      prepareSkin(source.rest,data.skin)
      prepareTrim(source,data.components)
      prepareLenses(source,data.lenses)
    }else if(data.components){
      // Separate from the FIFO deformation queue. A release or swap may
      // already have retired this worker epoch before the survey arrived.
      this.panels.get(data.id)?.trim.remember(data.components)
    }else{
      const panel=this.panels.get(data.id)
      if(!panel?.queued.length)return
      // An epoch protects another car or a fresh repair. A ticket also
      // protects two consecutive hits on the same unrepaired shell.
      if(data.ticket!=null&&data.ticket!==panel.queued[0].ticket){
        if(data.ticket>panel.queued[0].ticket)this.fallback()
        return
      }
      if(data.position&&(data.position.length!==panel.source.rest.length||
        data.normal?.length!==panel.source.normal.length||data.crease?.length!==panel.source.rest.length/3*4)){
        this.fallback()
        return
      }
      const frame=panel.queued.shift()
      if(data.position)panel.commit(data,frame)
    }
    this.notify()
  }
  fallback(){
    this.worker?.terminate()
    this.worker=null
    this.models.clear()
    this.preparing.clear()
    if(!this.ready){
      this.wear(wearPixels())
      this.ready=true
    }
    for(const panel of this.panels.values()){
      panel.id=0
      // Avoid rebuilding every unused garage model during a worker failure.
      // Its reference data can be prepared on demand the next time it loads.
      if(panel.queued.length||panel.car&&!panel.car.data.lite)prepareBody(panel.source,null)
      for(const f of panel.queued)panel.applyLocal(f)
      panel.queued.length=0
    }
    this.panels.clear()
    this.notify()
  }
  dispose(){
    this.worker?.terminate()
    this.worker=null
    this.models.clear()
    this.preparing.clear()
    for(const panel of this.panels.values()){
      panel.id=0
      panel.queued.length=0
    }
    this.panels.clear()
    this.ready=true
    this.notify()
    this.map.dispose()
  }
}

// Several worker replies can arrive before a frame. Keep earlier pending
// ranges, including full repairs, until Three has actually consumed them.
function markUpload(attr,ranges){
  const pending=attr.updateRanges
  if(!ranges?.length||pending.length+ranges.length/2>8){
    attr.clearUpdateRanges()
    attr.addUpdateRange(0,attr.array.length)
  }else if(!pending.length||pending[0].count!==attr.array.length){
    const stride=attr.itemSize
    for(let i=0;i<ranges.length;i+=2)attr.addUpdateRange(ranges[i]*stride,ranges[i+1]*stride)
  }
  attr.needsUpdate=true
}

// Store accumulated plastic strain in the local coordinates of this vehicle.
// Instances never write to the source geometry shared by the garage or traffic.
// A bus of eleven tonnes hardly slows down in a crash that wrecks the car before it, and counted by its change of speed alone it came out of that without a mark.
// But both feel the same force, and the front of a lorry is not as many times stiffer as the lorry is heavier. Up to three and a half tonnes nothing changes.
const pesi=new Map()
export function peso(data){
  const {file,physics}=modelOf(data?.model??data?.variant??data?.id??0);let g=pesi.get(file)
  if(!g)pesi.set(file,g=Math.max(1,(lineup[physics]?.weight??1500)/3500)**.6)
  return g
}
export class PanelDamage {
  constructor(car,map,heat,jobs=null){
    this.car=car
    this.pristine=car.shell.geometry
    this.original=car.shell.material
    this.geometry=this.pristine.clone();if(apparecchio.dents)tieni(this.geometry) // (a blow writes into it at once)
    this.lamps=new LampDamage()
    this.lamps.sync(car)
    const {position}=this.pristine.attributes
    this.source=sourceOf(car.data,this.pristine)
    if(jobs&&!car.data.lite)prepareBody(this.source,jobs.crew)
    this.glass=new GlassDamage(this.source)
    this.trim=new TrimDamage(this.geometry,this.source)
    this.lenses=new LensDamage(this.geometry,this.source)
    this.hotScar=new T.Vector4(0,0,0,0)
    this.wave=new T.Vector4(0,0,0,0)
    this.axis=new T.Vector4(0,0,0,0)
    // Panels that come loose: real roads only (scocca.js).
    this.scocca=real?new Scocca(this):null
    this.uniforms={...this.scocca?.uniforms,...this.lamps.uniforms,...this.glass.uniforms,...this.trim.uniforms,hotScar:{value:this.hotScar},
      foldWave:{value:this.wave},foldAxis:{value:this.axis},...piegheUniforms()}
    this.material=damageMaterial(this.original,map,heat,this)
    // The same for glass and lamps and for the drawing on the sheet, which strong Macs draw with programs of their own (veli.js).
    const veli=[];this.veli=veli
    this.material.userData.velo=q=>{
      let m=veli[q];if(!m){m=veli[q]=damageMaterial(this.car.vele[q](),map,heat,this);m.userData.fit=()=>lamiera.fit(m)}
      if(m.uniforms!==this.material.uniforms){m.uniforms=this.material.uniforms;m.needsUpdate=true}
      return m
    }
    // Bind the undeformed coordinates separately so paint and fine surface
    // patterns stay attached to their panel as the solver moves each vertex.
    this.geometry.setAttribute('restPoint',new T.BufferAttribute(this.source.rest,3))
    this.geometry.setAttribute('restNormal',new T.BufferAttribute(this.source.normal,3))
    this.geometry.setAttribute('paneId',new T.BufferAttribute(this.glass.table.label,1))
    this.geometry.setAttribute('crease',new T.BufferAttribute(new Float32Array(position.count*4),4))
    for(const key of ['position','normal','crease'])this.geometry.attributes[key].setUsage(T.DynamicDrawUsage)
    this.car.shell.geometry=this.geometry
    // Let the cockpit use the exterior's actual glass and mirror mounts.
    // A pooled Motor receives this reference only for the current actor.
    this.car.panelDamage=this
    this.id=0
    this.events=0
    this.queued=[]
    this.local=null
    this.hubs=null
    this.parkedHubs=null
    this.disposed=false
    this.riposa=false // the dented copy rests, the car wears the sheet it came with (after a repair, until the next blow)
    this.jobs=jobs
    // (the light game links its program after the start: until then the dents wear the whole paint, poi.js)
    this.dress()
    lamiera.when(()=>{if(!this.disposed)this.dress()})
    jobs?.activate(this)
  }
  // A whole car keeps its own paint. The one for crumpled sheet is the dearest program of all: worn from the first picture on it held
  // up every start (140 s on a busy machine) and cost the card more for nothing. It goes on with the first dent, off with the repair.
  dress(){
    const shell=this.car?.shell
    if(shell&&this.riposa&&this.damaged){this.riposa=false;if(shell.geometry===this.pristine)shell.geometry=this.geometry}
    if(shell&&(shell.material===this.original||shell.material===this.material))
      shell.material=lamiera.fit(this.material)&&(!real||this.damaged)?this.material:this.original
    // (a crash in the first minute of the very first start: the loose panels wear the whole paint too, nothing waits for the compiler)
    if(this.scocca?.moti)this.scocca.vesti(lamiera.fit(this.material)?this.material:this.original)
  }
  // The chase camera may draw a subset of the pristine index buffer only
  // while all physical and electrical damage is absent, including pending
  // worker operations which could change that geometry before the next draw.
  get damaged(){
    return !!(this.events||this.queued.length||this.hubs||this.parkedHubs||this.local||
      this.lamps.active||this.lenses.open||this.trim.active||this.glass.active||this.hotScar.w>0||this.scocca?.active)
  }
  detach(){
    if(!this.car)return
    if(this.car.panelDamage===this)this.car.panelDamage=null
    this.wave.w=0
    this.parkedHubs=this.hubs?.map(({load,retreat})=>({load,retreat}))??null
    this.realign();this.scocca?.detach()
    if(this.car.shell.geometry===this.geometry||this.riposa){
      this.lamps.detach(this.car)
      this.car.shell.geometry=this.pristine
      this.car.shell.material=this.original
    }
    // Geometry belongs to the traffic identity. A worker snapshot arriving
    // while parked may update it, never the Motor now driven by someone else.
    this.car=null
    this.original=null
  }
  attach(car){
    if(this.disposed||this.car||car.shell.geometry!==this.pristine)return false
    this.car=car
    car.panelDamage=this
    this.original=car.shell.material
    const {abrasionMap,heatSpot}=this.material.uniforms
    this.material.uniforms={...this.original.uniforms,...this.uniforms,abrasionMap,heatSpot}
    this.lamps.sync(car)
    this.material.needsUpdate=true
    car.shell.geometry=this.geometry
    this.dress()
    this.scocca?.attach(car)
    if(this.parkedHubs){
      this.captureHubs()
      for(let i=0;i<this.hubs.length;i++){
        const hub=this.hubs[i]
        Object.assign(hub,this.parkedHubs[i])
        if(hub.load)this.bendHub(hub)
      }
      this.parkedHubs=null
      car.updateCalipers?.()
    }
    return true
  }
  repair(){
    if(this.disposed||!this.damaged)return
    this.lamps.repair()
    this.lamps.sync(this.car)
    this.scocca?.repair()
    this.lenses.repair(!!this.trim.detached)
    this.trim.repair()
    this.glass.repair()
    this.hotScar.set(0,0,0,0)
    this.wave.w=0
    this.parkedHubs=null
    this.jobs?.release(this)
    this.realign()
    this.local=null
    const attrs=this.geometry.attributes
    for(const key of ['position','normal']){
      attrs[key].array.set(this.pristine.attributes[key].array)
      markUpload(attrs[key])
    }
    attrs.crease.array.fill(0)
    markUpload(attrs.crease)
    piegaDi(this.uniforms,null)
    this.geometry.boundingSphere.copy(this.pristine.boundingSphere)
    clearSkin(this.geometry)
    this.events=0
    // The points of the sound car are on the card already: put on again they make it whole at once, and nothing is sent (a full body would be 4 to 8 MB in
    // one picture). The copy goes over with the next blow, whose picture stands still for a moment anyway (colpo.js).
    if(this.car&&this.car.shell.geometry===this.geometry){this.car.shell.geometry=this.pristine;this.riposa=true}
    this.dress()
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.jobs?.release(this)
    this.scocca?.dispose()
    this.detach()
    this.parkedHubs=null
    clearSkin(this.geometry)
    this.geometry.dispose()
    this.material.dispose()
    for(const m of this.veli)m?.dispose()
  }
  strike(hit,fresh=true){
    const g=real?peso(this.car?.data):1,f=contactFrame(g>1?{...hit,deltaV:(hit.deltaV??(hit.force||0)*13.41)*g}:hit)
    if(real)this.sulVero(f,hit,g)
    if(!fresh)f.settled=true
    if(this.disposed||!this.car)return f
    if(this.lamps.strike(f,this.source))this.lamps.sync(this.car)
    const lenses=this.lenses.strike(f,this.lamps)
    const trim=this.trim.strike(f)
    const glass=this.glass.strike(f,this.source)
    if(f.dv>(real?5.5:7.8))this.bendSuspension(f)
    this.scocca?.strike(f,hit,!fresh)
    if(this.jobs)this.jobs.submit(this,f)
    else this.applyLocal(f)
    this.dress()
    // The worker needs only the scalar contact. Mesh and material records
    // remain on the main thread and are released once per broken mount.
    return trim||glass||lenses?{...f,trim,glass,lenses}:f
  }
  // What the solver needs on the real roads: how far the end goes in, how wide and
  // how high the thing is that did it, and where the wheels stand.
  sulVero(f,hit,g=1){
    const c=this.car,L=f.nz<0?c?.data.front:c?.data.rear,p=hit.point
    f.vero=true;f.coat=.42;f.D=clamp(.03*f.dv*(hit.scrape?.3:1)-.05,0,.72)
    if(!p)return
    if(abs(p[2])>2.36)f.pz=p[2] // (the frame of a blow was made for cars of four and a half metres: at the bus it lay behind the front wheels, three metres from the lamps)
    if(g>1)f.py=Math.min(1.1,Math.max(f.py,(hit.alto??9)-.06))
    f.px=clamp(p[0],-1.02,1.02);f.centro=hit.centro??f.px;f.largo=hit.largo??9;f.alto=hit.alto??9
    f.obl=f.largo>1.4&&hit.centro==null?abs(f.nx/(f.nz||1)):0
    if(f.D>.07&&abs(f.nz)>.5){
      const r=c?.data.radius??.34,q=c?.data.frontRadius??r,x=c?.data.offset??.8,back=.2*T.MathUtils.smoothstep(f.dv,5.5,19)
      f.crush=Math.max(f.crush,f.D)
      f.ruote=[-1,1].flatMap(s=>[[s*x,(c?.data.front??-1.3)+(f.nz<0?back*.8:0),q],[s*x,(c?.data.rear??1.3)-(f.nz>0?back*.8:0),r]])
    }
  }
  captureHubs(){
    this.hubs=this.car.rims.map(wheel=>{
      const {arm}=wheel.userData,base=wheel.position.clone()
      if(arm){base.x=arm.x;base.z=arm.z}
      return {wheel,base,roll:arm?.camber??wheel.rotation.z,order:wheel.rotation.order,load:0,retreat:0}
    })
  }
  bendHub({base,wheel,roll,load,retreat,drop=0}){
    const side=Math.sign(base.x)
    wheel.position.copy(base)
    wheel.userData.hubShift=.013*load-drop
    wheel.position.y=(wheel.userData.radius??base.y)+(wheel.userData.rideOffset||0)+wheel.userData.hubShift
    wheel.rotation.order='YZX'
    alignHub(wheel,base.x-side*.047*load,base.z+retreat,roll+side*.203*load)
    wheel.updateMatrixWorld()
  }
  bendSuspension(f){
    if(!this.car.rims?.length)return
    // Wheel movement is local to the struck corner. Keep steer and rolling
    // speed under Motor.pose(), with permanent camber outside the spin axis.
    if(!this.hubs)this.captureHubs()
    const energy=T.MathUtils.smoothstep(f.dv,real?5.5:7.8,real?19:25),most=real?.2:.11
    for(const hub of this.hubs){
      const {base}=hub
      const a=(base.x-f.px)/1.21,b=(base.z-f.pz)/(1.31-.29*Math.abs(f.nx))
      const near=1-T.MathUtils.smoothstep(a*a+b*b,.196,1.43)
      const bend=near*energy
      if(bend<.012)continue
      hub.load=Math.min(1,hub.load+bend)
      hub.retreat=T.MathUtils.clamp(hub.retreat-f.nz*bend*(real?.17:.098),-most,most)
      this.bendHub(hub)
    }
    this.car.updateCalipers?.()
  }
  pressure(state){
    // A pinched tyre lowers the spindle and widens the loaded contact.
    // The existing tyre deformer then flattens only the rubber, leaving
    // the forged rim, disc and fixed caliper at their original diameter.
    const car=this.car
    if(!car?.updateFlex||!state.tyreDamage)return
    if(!this.deflated&&!state.tyreDamage.some(x=>x>.435))return
    if(!this.hubs)this.captureHubs()
    this.tyreRide=state.visualRide??state.ride
    // Rebuild load-dependent values before applying the extra deflection.
    // Photo/paused updates and repair must never accumulate uniform drift.
    car.updateFlex(this.tyreRide)
    const {tyreGround,tyrePatch,tyreSpindle,tyreProfile,tyreFold,tyreSplit}=car.material.uniforms
    const limit=[.018,.015,.022][car.data.id]??.016
    this.deflated=false
    let moved=false
    for(let i=0;i<4;i++){
      const damage=state.tyreDamage[i]||0
      const pressure=this.tyreRide?.wheels?.[i]?.pressure
      // The casing is hurt before all the air has escaped. Use the same
      // progressive leak as the tyre solver. A sidewall rupture can arrive
      // one tick before the next pressure sample on the ride.
      const flat=Number.isFinite(pressure)?
        Math.max(1-pressure,T.MathUtils.smoothstep(damage,.773,.975)):
        T.MathUtils.smoothstep(damage,.435,.966)
      const casing=this.tyreRide?.wheels?.[i]
      const remoteFlat=state.remote&&state.tyres&(1<<i)
      const fold=tyreFold?(casing?.burst?casing.fold:remoteFlat?(car.data.id===2?.036:.027):0):0
      const pressureDrop=damage>.435?limit*T.MathUtils.clamp(flat,0,1):0
      const drop=pressureDrop+fold
      const hub=this.hubs[(i+2)%4]
      if(fold){
        tyreFold.value[i]=fold
        const angle=(i%2?1:-1)*(casing?.burstAngle??i*1.57)
        tyreSplit.value[i]=angle
        showTear(car,hub.wheel,angle)
      }
      if(drop!==(hub.drop||0)){
        hub.drop=drop
        const {wheel}=hub,{userData}=wheel
        userData.hubShift=.013*hub.load-drop
        userData.pressureDrop=drop
        wheel.position.y=userData.radius+userData.rideOffset+userData.hubShift
        wheel.updateMatrixWorld()
        moved=true
      }
      if(!drop)continue
      this.deflated=true
      tyrePatch.value[i]+=pressureDrop*(i<2?tyreProfile.value[2]:1)
      tyreGround.value[i]-=pressureDrop
      tyreSpindle.value[i]-=drop
    }
    if(moved)car.updateCalipers?.()
  }
  realign(){
    if(!this.hubs)return
    for(const {wheel,base,roll,order} of this.hubs){
      wheel.position.copy(base)
      wheel.userData.hubShift=0
      wheel.userData.pressureDrop=0
      wheel.position.y=(wheel.userData.radius??base.y)+(wheel.userData.rideOffset||0)
      wheel.rotation.order=order
      alignHub(wheel,base.x,base.z,roll)
      wheel.updateMatrixWorld()
    }
    this.hubs=null
    if(this.deflated)this.car.updateFlex?.(this.tyreRide)
    this.deflated=false
    this.tyreRide=null
    this.car.updateCalipers?.()
  }
  applyLocal(frame){
    if(!this.local){
      const {position,normal,crease}=this.geometry.attributes
      this.local=new DentSolver(this.source,{position:position.array,normal:normal.array,crease:crease.array},this.events)
    }
    if(this.local.strike(frame))this.commit(this.local,frame)
  }
  advance(dt){
    if(!this.wave.w||dt<=0)return
    this.axis.z=Math.min(1,this.axis.z+dt/this.duration)
    if(this.axis.z===1)this.wave.w=0
  }
  commit(result,frame){
    const ranges=result.takeUploadRanges?result.takeUploadRanges():result.ranges
    for(const key of ['position','normal','crease']){
      const attr=this.geometry.attributes[key]
      attr.array=result[key]
      markUpload(attr,ranges)
    }
    this.events++
    piegaDi(this.uniforms,result.segni)
    this.trim.update()
    if(this.car&&!frame?.settled&&frame?.crush>.049){
      const {px,py,pz,nx,nz,w,severity,crush}=frame
      const pulse=T.MathUtils.smoothstep(crush,.049,.374)*(this.events===1?1:.481)
      if(!this.wave.w||pulse>=this.wave.w*(1-this.axis.z)){
        this.wave.set(px,py,pz,pulse)
        this.axis.set(nx,nz,0,1/w)
        this.duration=.108+.083*severity
      }
    }
    if((frame?.crush??.1)>.04||this.events>1)updateSkin(this.geometry,this.source.rest,result.position)
    // A lip can move outside the original bounds. One conservative sphere
    // avoids a full bounds pass on every graze.
    this.geometry.boundingSphere.radius=this.pristine.boundingSphere.radius+.32
  }
}
