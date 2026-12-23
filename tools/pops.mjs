// What changes its detail in sight? The strict test of tools/motion.mjs: the
// picture stands still while the car (and with it every decision about detail,
// streaming and shadows) drives on. Whatever differs then is a pop, however
// well motion hides it.
// Usage: node tools/pops.mjs <outDir> <route>@<from>-<to>[,<from>-<to>...] [<route>@...]
//   Env: STEP=2 metres per look, HOLD=10 metres before the picture moves on, FRAMES=8 frames averaged per look (the outlines of a frame lie a fraction
//        of a point beside those of the last, over and over in eight places, optics.js: with three of them half of all that was counted in a wood was that)
//        SKY=afternoon WEATHER=3 QUALITY=<profile index, default last> VIEW=0 WIDTH=1920 HEIGHT=1080 TOP=24 pictures per road
//        NEAR=0 BEYOND=1e9 only what stands so many metres from the car; HIDE=<regular expression> meshes and groups of that name are left out (the trees sway and hide the rest)
//        STEP=40 HOLD=40: one large step for each place. Shows the slow changes too: two levels that dissolve into each other but do not match
// broad: the same in blocks of 16 points: whole boughs and trees that turn brighter, darker, thinner. In motion the eye sees these and not the single leaf.
// sudden: of these the ones that change by more than HARD=10 of 255 within one step, two metres, five frames on the road. Less than that per step is a slow
// dissolve, which nobody sees beside leaves that move by twenty points in the same time.
// Writes <route>.json, a sheet of the strongest (before | after, 100 %) and a table: what changed (class and distance
// are read off the switches themselves: levels of detail, chunks, blocks of trees, parked cars, shadow maps).
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {gpu,port,chrome} from './gpu.mjs'
// The scans at half their side, so that nine such runs fit side by side; FULL=1 for the real size (tools/chrome.mjs).
if(!process.env.FULL)process.env.LEAN??='1'
const own=path.resolve(process.argv[1]??'')===path.resolve(import.meta.filename) // run by itself, or used by another tool?
const [out,...roads]=own?process.argv.slice(2):['']
if(own&&(!out||!roads.length)){console.error('usage: node tools/pops.mjs <outDir> <route>@<from>-<to>[,...] ...');process.exit(2)}
if(own)fs.mkdirSync(out,{recursive:true})
const env=(k,v)=>process.env[k]??v
const base={style:env('SKY','afternoon'),weather:+env('WEATHER',3),q:+env('QUALITY',-1),view:+env('VIEW',0),step:+env('STEP',2),hold:+env('HOLD',10),frames:+env('FRAMES',8),top:+env('TOP',24),low:+env('LOW',3.2),hard:+env('HARD',10),near:+env('NEAR',0),beyond:+env('BEYOND',1e9),hide:env('HIDE','')}

// Runs in the page, once: the picture camera and the switches.
const install=async()=>{
  const {app,game}=window,cam=game.camera,wait=ms=>new Promise(r=>setTimeout(r,ms))
  const P=window.__pops={hold:null,events:[],eye:cam.matrixWorld.clone(),log:false}
  const place=game.positionCamera.bind(game)
  game.positionCamera=(s,orbit)=>{
    place(s,orbit);P.eye.copy(cam.matrixWorld);P.adopt?.()
    if(P.hold){
      cam.position.copy(P.hold.p);cam.quaternion.copy(P.hold.q);cam.fov=P.hold.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld()
      game.u.eyePos.value.copy(cam.position)
    }
    game.car.visible=false
  }
  // The car drives on through the still picture: neither its shadow, its lamps, its mirror image nor the
  // dark under it may be in there. The decisions about detail read playerPos.xz only, the light all three.
  const bare=game.lumi,expose=game.optics.expose.bind(game.optics)
  // (autoOn just above .01: below that surface.js draws a box shadow of its own round the car. Its dark and its
  // lamps on the road read no height, so the outline is turned inside out and the bulbs are taken out.)
  if(bare){bare.car=()=>{game.u.autoOn.value=.011};bare.beams=()=>{game.u.beamAt.value.w=0}}
  game.optics.expose=(...a)=>{
    const r=expose(...a),i=game.u.impronta?.value,l=game.u.lampOutput?.value
    game.u.playerPos.value.y-=500
    if(i){i[0].set(-50,-50,.15,0);i[7].set(0,0,0,0)}
    if(l?.[0]?.set)l[0].set(0,0,0,0)
    return r
  }
  game.reflector.visible=false
  P.freeze=()=>{P.hold={p:cam.position.clone(),q:cam.quaternion.clone(),fov:cam.fov}}
  // Levels of detail by distance to the eye: asked from where the car is now.
  let lod=null;game.scene.traverse(o=>{if(o.isLOD&&!lod)lod=o})
  const seen=new WeakMap()
  if(lod){
    let proto=Object.getPrototypeOf(lod);while(!Object.prototype.hasOwnProperty.call(proto,'getObjectForDistance'))proto=Object.getPrototypeOf(proto)
    const base=proto.update,fake={matrixWorld:P.eye,zoom:1}
    proto.update=function(c){
      base.call(this,c===cam?fake:c)
      if(c!==cam)return
      const l=this.getCurrentLevel(),b=seen.get(this);seen.set(this,l)
      if(P.log&&b!=null&&b!==l){const e=P.eye.elements,p=this.matrixWorld.elements,o=this.levels[Math.min(b,l)].object;P.events.push({what:`${this.name.replace(/ • .*/,'')} ${this.levels[b].object.name||'none'} > ${this.levels[l].object.name||'none'}`,dist:Math.hypot(e[12]-p[12],e[13]-p[13],e[14]-p[14]),at:[p[12],p[13],p[14]],r:this.userData.popR??=radius(o)})}
    }
  }
  // Meshes that choose their level right before the draw (fascio.js, road.js, crosta.js) ask the camera or the eye, and both stand still here: they never
  // switched, and the test passed them blind. So they are asked from where the car is now, seen from where the picture is taken. Every switch is counted.
  const taken=new WeakSet(),before=new WeakMap(),fakes=new WeakMap();P.switched={}
  const asked=c=>{const f=fakes.get(c)??fakes.set(c,Object.create(c)).get(c);f.matrixWorld=P.eye;return f}
  const note=(o,key,v,name,p,r)=>{
    const m=before.get(o)??before.set(o,new Map()).get(o),b=m.get(key);m.set(key,v)
    if(!P.log||b==null||b===v)return
    const e=P.eye.elements;P.switched[name]=(P.switched[name]??0)+1
    P.events.push({what:`${name} ${b} > ${v}`,dist:Math.max(0,Math.hypot(e[12]-p.x,e[13]-p.y,e[14]-p.z)-r),at:[p.x,p.y,p.z],r})
  }
  const take=o=>{
    if(taken.has(o))return
    taken.add(o);const own=o.onBeforeRender
    if(o.pieces){
      const name=o.name.replace(/ • .*/,'')+' level',at=new Map();o.pieces.forEach((p,i)=>p.levels.forEach((l,k)=>at.set(l.start*o.size,[i,k])))
      o.onBeforeRender=function(r,s,c,...a){
        if(c!==cam)return own.call(this,r,s,c,...a)
        const f=asked(cam);if(this.land?.camera===cam)this.land.camera=f
        own.call(this,r,s,f,...a)
        const now=new Map();for(let i=0;i<this._multiDrawCount;i++){const q=at.get(this._multiDrawStarts[i]);if(q)now.set(q[0],q[1])}
        this.pieces.forEach((p,i)=>note(this,i,now.get(i)??'none',name,p,p.r))
      }
    }else o.onBeforeRender=function(r,s,c,...a){
      if(c!==cam)return own.call(this,r,s,c,...a)
      const e=game.u.eyePos.value,k=e.clone();e.setFromMatrixPosition(P.eye);own.call(this,r,s,asked(cam),...a);e.copy(k)
      const b=this.geometry.boundingSphere;if(b)note(this,0,this.geometry.drawRange.start,this.name+' level',b.center,b.radius)
    }
  }
  P.adopt=all=>{if(all)game.scene.traverse(o=>{if(o.pieces)take(o)});for(const g of game.chunks.values())for(const o of g.children)if(o.name==='hill'||o.name==='rock')take(o)}
  P.adopt(true)
  const radius=o=>{let r=20;o.traverse?.(m=>{if(m.isMesh){m.geometry.boundingSphere||m.geometry.computeBoundingSphere();r=Math.max(r,m.geometry.boundingSphere?.radius||0)}});return Math.min(r,90)}
  // Everything else that is switched on the processor: looked at before and after a frame.
  P.look=()=>{
    const m=new Map(),V=game.car.position,near=(x,z)=>Math.hypot(x-V.x,z-V.z)
    for(const [i,g] of game.chunks){
      const c=g.userData.sphere??=(()=>{let s=null;g.traverse(o=>{if(o.isMesh&&!s&&o.name==='road'){o.geometry.boundingSphere||o.geometry.computeBoundingSphere();s=o.geometry.boundingSphere}});return s?.center??V})()
      const put=(k,v)=>m.set(`${k}|${i}`,{v,at:[c.x,c.y,c.z],r:50,dist:near(c.x,c.z)})
      put('chunk',g.visible)
      if(g.visible&&g.userData.panel)put('sign',g.userData.panel.drawRange.count===Infinity?'full':'far')
      if(g.visible&&g.userData.works)put('rails',g.userData.works.drawRange.start+':'+(g.userData.works.drawRange.count>0?(g.userData.works.drawRange.count===g.userData.worksFull?'full':g.userData.works.drawRange.count===g.userData.worksCount?'far':'contour'):0))
    }
    for(const o of game.scene.children)if(o.isGroup||o.isMesh||o.type==='Object3D')if(o.data&&o!==game.car&&o!==game.reflector)m.set(`car|${o.uuid}`,{v:o.visible!==false,at:o.position.toArray(),r:3,dist:near(o.position.x,o.position.z)})
    for(const [k,b] of game.nature.filare.blocks)m.set(`tree line|${k}`,{v:true,at:b.mesh.boundingSphere.center.toArray(),r:b.mesh.boundingSphere.radius,dist:near(b.mesh.boundingSphere.center.x,b.mesh.boundingSphere.center.z)})
    m.set('near shadow|',{v:game.lightMark,at:null});m.set('far shadow|',{v:game.farMark,at:null});m.set('tree survey|',{v:game.nature.last,at:null})
    return m
  }
  P.differ=(a,b)=>{const l=[];for(const [k,q] of b){const p=a.get(k);if(!p||p.v!==q.v)l.push({what:k.split('|')[0]+' '+(p?p.v:'-')+' > '+q.v,dist:q.dist,at:q.at,r:q.r})}for(const [k,p] of a)if(!b.has(k))l.push({what:k.split('|')[0]+' '+p.v+' > -',dist:p.dist,at:p.at,r:p.r});return l}
}
// Runs in the page for one stretch.
const drive=async({from,to,step,hold,frames,style,weather,q,view,top,low,hard,near,beyond,hide})=>{
  const {app,game}=window,P=window.__pops,s=app.state,cam=game.camera,wait=ms=>new Promise(r=>setTimeout(r,ms)),raf=()=>new Promise(requestAnimationFrame),{heading}=await import('/src/route.js')
  const profiles=(await import('/src/fidelity.js')).profiles
  app.prefs.quality=q<0?profiles.length-1:q;app.prefs.dynamic=true;app.still=false;app.plan=null;app.quality()
  app.autoScale=profiles[app.prefs.quality].scale||1;app.quality()
  game.rig.weather=weather;s.trafficEnabled=false
  P.hold=null;P.log=false;P.switched={};P.adopt(true)
  for(let i=0;i<30;i++){window.show(from,style,view,null,1.38);await wait(100)}
  for(const t of s.traffic)t.active=false;s.traffic.length=0
  const via=hide&&new RegExp(hide),veil=()=>{if(via)game.scene.traverse(o=>{if(via.test(o.name))o.traverse(m=>{if(m.isMesh||m.isPoints||m.isLine)m.layers.mask=0})})}
  veil()
  const W=480,H=270,gl=game.r.domElement,canvas=(w,h)=>{const c=new OffscreenCanvas(w,h),x=c.getContext('2d',{willReadFrequently:false});x.imageSmoothingQuality='high';return {c,x}}
  const small=canvas(W,H),shots=[canvas(gl.width,gl.height),canvas(gl.width,gl.height)],N=W*H
  let time=50,at=from
  // Time all but stands still: wind, water and exposure rest, the averaging over frames goes on.
  const frame=async(d,grab)=>{s.d=d;time+=1e-5;s.time=time;s.vel=0;s.wheel=s.steer=0;game.draw(s,time);grab?.();await raf()}
  // (the canvas is empty again once a frame has been shown: it is copied right after the draw)
  const look=async(d,n,shot)=>{
    const sum=new Float32Array(N*3)
    for(let i=0;i<n;i++){
      await frame(d,()=>{small.x.drawImage(gl,0,0,W,H);if(i===n-1)shot.x.drawImage(gl,0,0)});const p=small.x.getImageData(0,0,W,H).data
      for(let k=0;k<N;k++){sum[k*3]+=p[k*4];sum[k*3+1]+=p[k*4+1];sum[k*3+2]+=p[k*4+2]}
    }
    for(let k=0;k<sum.length;k++)sum[k]/=n
    return sum
  }
  // Metres from the car (over the ground) to what stands in every block, from the depth of the last frame.
  const g2=game.r.getContext(),far=new Float32Array(N*4),shader=(t,c)=>{const o=g2.createShader(t);g2.shaderSource(o,c);g2.compileShader(o);return o},prog=g2.createProgram(),tex=g2.createTexture(),fbo=g2.createFramebuffer(),vao=g2.createVertexArray()
  g2.attachShader(prog,shader(g2.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'))
  g2.attachShader(prog,shader(g2.FRAGMENT_SHADER,`#version 300 es
    precision highp float;uniform highp sampler2D z;uniform mat4 inv;uniform mat4 cam;uniform vec3 car;out vec4 o;
    void main(){vec2 uv=gl_FragCoord.xy/vec2(${W}.,${H}.);float d=textureLod(z,uv,0.).r;vec4 p=inv*vec4(vec3(uv,d)*2.-1.,1.);vec3 w=mat3(cam)*(p.xyz/p.w);o=vec4(d>=1.?9999.:length(w.xz-car.xz),w.y,0.,1.);}`));g2.linkProgram(prog)
  const metres=()=>{
    const p=game.r.properties.get(game.mainTarget.depthTexture).__webglTexture,c=game.car.position,e=cam.position
    g2.activeTexture(g2.TEXTURE0);g2.bindTexture(g2.TEXTURE_2D,tex);g2.texImage2D(g2.TEXTURE_2D,0,g2.RGBA32F,W,H,0,g2.RGBA,g2.FLOAT,null)
    g2.bindFramebuffer(g2.FRAMEBUFFER,fbo);g2.framebufferTexture2D(g2.FRAMEBUFFER,g2.COLOR_ATTACHMENT0,g2.TEXTURE_2D,tex,0)
    g2.bindTexture(g2.TEXTURE_2D,p);const cmp=g2.getTexParameter(g2.TEXTURE_2D,g2.TEXTURE_COMPARE_MODE);g2.texParameteri(g2.TEXTURE_2D,g2.TEXTURE_COMPARE_MODE,g2.NONE)
    g2.useProgram(prog);g2.bindVertexArray(vao);g2.viewport(0,0,W,H);for(const k of [g2.DEPTH_TEST,g2.BLEND,g2.CULL_FACE,g2.SCISSOR_TEST])g2.disable(k);g2.colorMask(true,true,true,true)
    g2.uniform1i(g2.getUniformLocation(prog,'z'),0);g2.uniformMatrix4fv(g2.getUniformLocation(prog,'inv'),false,cam.projectionMatrixInverse.elements);g2.uniformMatrix4fv(g2.getUniformLocation(prog,'cam'),false,cam.matrixWorld.elements)
    g2.uniform3f(g2.getUniformLocation(prog,'car'),c.x-e.x,0,c.z-e.z);g2.drawArrays(g2.TRIANGLES,0,3)
    g2.readPixels(0,0,W,H,g2.RGBA,g2.FLOAT,far);g2.texParameteri(g2.TEXTURE_2D,g2.TEXTURE_COMPARE_MODE,cmp);g2.bindFramebuffer(g2.FRAMEBUFFER,null);game.r.resetState()
  }
  const pops=[],best=[],V=cam.position.clone(),e2=cam.matrixWorld.clone()
  let noise=0,looks=0,broad=0,sudden=0
  for(let base=from;base<to-1e-6;base+=hold){
    P.hold=null;P.log=false;await frame(base);veil();P.freeze();game.optics.valid=false
    for(let i=0;i<8;i++)await frame(base)
    let last=await look(base,frames,shots[0]),state=P.look(),flip=0
    // An empty picture never pops: better no result than a clean one that means nothing.
    if(!(last.reduce((a,v)=>a+v,0)/last.length>3))throw Error('the picture is empty at d'+base)
    for(let d=base+step;d<=base+hold+1e-6;d+=step){
      P.log=true;P.events.length=0;await frame(d);await frame(d);await frame(d)
      flip^=1;const now=await look(d,frames,shots[flip]);metres();const next=P.look(),events=[...P.events,...P.differ(state,next)];state=next;P.log=false
      const flag=new Float32Array(N);let rest=0,count=0
      // The car's view turns with the road, the picture does not: the side it has turned away from is not looked at.
      const turn=Math.sin(heading(d)-heading(base))*cam.projectionMatrix.elements[0]*W*.62,left=Math.max(0,turn)+(turn>1?4:0),right=W-Math.max(0,-turn)-(turn<-1?4:0)
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const k=y*W+x;if(y>H*.45&&Math.abs(x-W/2)<W*.16||x<left||x>=right)continue
        const c=(Math.abs(now[k*3]-last[k*3])+Math.abs(now[k*3+1]-last[k*3+1])+Math.abs(now[k*3+2]-last[k*3+2]))/3
        const m=far[((H-1-y)*W+x)*4]
        if(c>low&&m>=near&&m<=beyond)flag[k]=c;rest+=Math.min(c,low);count++
      }
      for(let y=0;y+4<=H;y+=4)for(let x=0;x+4<=W;x+=4){
        if(y>H*.42&&Math.abs(x+2-W/2)<W*.17||x<left||x+4>right)continue
        let r=0,g=0,b=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++){const k=((y+j)*W+x+i)*3;r+=now[k]-last[k];g+=now[k+1]-last[k+1];b+=now[k+2]-last[k+2]}
        const c=(Math.abs(r)+Math.abs(g)+Math.abs(b))/48,m=far[((H-3-y)*W+x+2)*4];if(c>2&&m>=near&&m<=beyond){broad+=c*16;if(c>hard)sudden+=c*16}
      }
      noise+=rest/count;looks++
      const seen=new Uint8Array(N),f=gl.width/W
      for(let p=0;p<N;p++)if(flag[p]&&!seen[p]){
        const todo=[p];seen[p]=1;let n=0,sum=0,most=0,x0=W,x1=0,y0=H,y1=0;const away=[]
        while(todo.length){
          const q=todo.pop(),x=q%W,y=q/W|0;n++;sum+=flag[q];most=Math.max(most,flag[q]);away.push(far[((H-1-y)*W+x)*4]);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
          for(let j=-2;j<3;j++)for(let i=-2;i<3;i++){const a=x+i,b=y+j;if(a<0||b<0||a>=W||b>=H)continue;const o=b*W+a;if(flag[o]&&!seen[o]){seen[o]=1;todo.push(o)}}
        }
        if(sum<9)continue
        const box=[x0*f,y0*f,(x1+1)*f,(y1+1)*f]
        // whose switch lies there?
        const hit=[]
        for(const v of events){
          if(!v.at){hit.push({...v,near:1e6});continue}
          V.fromArray(v.at).applyMatrix4(cam.matrixWorldInverse);const z=-V.z;if(z<-v.r)continue
          const rr=v.r/Math.max(z,1)*cam.projectionMatrix.elements[5]*gl.height/2;V.applyMatrix4(cam.projectionMatrix)
          const X=(V.x*.5+.5)*gl.width,Y=(.5-V.y*.5)*gl.height,gap=z<v.r?0:Math.hypot(Math.max(box[0]-X,0,X-box[2]),Math.max(box[1]-Y,0,Y-box[3]))
          if(gap<=rr+8)hit.push({...v,near:gap/rr})
        }
        hit.sort((a,b)=>a.near-b.near);away.sort((a,b)=>a-b)
        const pop={d:+d.toFixed(1),from:base,x:Math.round((box[0]+box[2])/2),y:Math.round((box[1]+box[3])/2),box:box.map(Math.round),blocks:n,score:+sum.toFixed(1),most:+most.toFixed(1),away:Math.round(away[away.length>>1]),why:hit.slice(0,3).map(v=>v.what+(v.dist?` at ${Math.round(v.dist)} m`:''))}
        pops.push(pop)
        best.push(pop);best.sort((a,b)=>b.score-a.score)
        if(best.includes(pop)&&best.indexOf(pop)<top){
          const w=480,h=300,X=Math.max(0,Math.min(gl.width-w,pop.x-w/2)),Y=Math.max(0,Math.min(gl.height-h,pop.y-h/2)),pic=canvas(2*w,h)
          pic.x.drawImage(shots[flip^1].c,X,Y,w,h,0,0,w,h);pic.x.drawImage(shots[flip].c,X,Y,w,h,w,0,w,h)
          pic.x.strokeStyle='#0ff';pic.x.strokeRect(box[0]-X-2,box[1]-Y-2,box[2]-box[0]+4,box[3]-box[1]+4);pic.x.strokeRect(w+box[0]-X-2,box[1]-Y-2,box[2]-box[0]+4,box[3]-box[1]+4)
          pic.x.fillStyle='#000a';pic.x.fillRect(0,0,2*w,18);pic.x.fillStyle='#fff';pic.x.font='13px sans-serif';pic.x.fillText(`d${pop.d}  score ${pop.score}  most ${pop.most}  at ${pop.away} m  ${pop.why.join('  |  ')||'?'}`,6,13)
          pop.pic=pic.c
        }
        for(const b of best.splice(top))delete b.pic
      }
      last=now
    }
  }
  P.hold=null
  if(!(noise>0))throw Error('no two looks differ at all: nothing was measured')
  for(const p of pops)if(p.pic){const u=new Uint8Array(await (await p.pic.convertToBlob({type:'image/jpeg',quality:.92})).arrayBuffer());let t='';for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode.apply(null,u.subarray(i,i+32768));p.jpg=btoa(t);delete p.pic}
  return {pops,noise:noise/looks,looks,broad,sudden,width:gl.width,switched:P.switched}
}

// One road (<route>@<from>-<to>,...) in a browser that is open already; other: what differs from the settings above.
export const one=async(browser,PORT,road,out,other={})=>{
    const opt={...base,...other},[id,at]=road.split('@'),t0=Date.now(),page=await browser.newPage({viewport:{width:+env('WIDTH',1920),height:+env('HEIGHT',1080)},deviceScaleFactor:1}),errors=[]
    page.on('pageerror',e=>errors.push(String(e).slice(0,300)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
    if(process.env.PATCH)await (await import('file:///'+path.resolve(process.env.PATCH).replaceAll('\\','/'))).default(page) // edits for this page only
    await page.goto(`http://localhost:${PORT}/?test=1&samples=1&route=${id}${process.env.QS?'&'+process.env.QS:''}`)
    await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
    const length=await page.evaluate(async()=>(await import('/src/route.js')).LENGTH)
    await page.evaluate(install)
    // several presets or weathers on one page (loading takes longer than measuring): other.variants=[{q,weather},...]
    const done=[],settings=other.variants??[{}],spans=(at??[.05,.27,.5,.72,.93].map(f=>`${Math.round(f*length/10)*10}-${Math.round(f*length/10)*10+100}`).join(',')).split(',').map(s=>s.split('-').map(Number))
    for(const own of settings){
    const all=[];Object.assign(opt,own)
    for(const [from,to] of spans){
      const t1=Date.now(),r=await page.evaluate(drive,{from,to:to??from+100,...opt})
      all.push(...r.pops)
      const total=r.pops.reduce((a,p)=>a+p.score,0)
      console.log(`${id} ${from}-${to} w${opt.weather} q${opt.q}  pops ${r.pops.length}  sum ${total.toFixed(0)}  per 100 m ${(total/(to-from)*100).toFixed(0)}  broad ${(r.broad/(to-from)*100).toFixed(0)}  sudden ${(r.sudden/(to-from)*100).toFixed(0)}  rest ${r.noise.toFixed(2)}  (${Math.round((Date.now()-t1)/1000)} s, ${r.width} px)  switched: ${Object.entries(r.switched).map(([k,n])=>n+' '+k).join(', ')||'none'}`)
    }
    all.sort((a,b)=>b.score-a.score)
    // by class
    const by=new Map();for(const p of all){const k=(p.why[0]??'?').replace(/[-\d.]+ > [-\d.]+/,'').replace(/ at \d+ m/,'');const c=by.get(k)||by.set(k,{n:0,sum:0,most:0,dist:[]}).get(k);c.n++;c.sum+=p.score;c.most=Math.max(c.most,p.most);const m=p.why[0]?.match(/at (\d+) m/);if(m)c.dist.push(+m[1])}
    for(const [k,c] of [...by].sort((a,b)=>b[1].sum-a[1].sum).slice(0,16))console.log(`  ${String(c.n).padStart(4)}  sum ${c.sum.toFixed(0).padStart(6)}  most ${c.most.toFixed(0).padStart(3)}  ${k}${c.dist.length?`  ${Math.min(...c.dist)} to ${Math.max(...c.dist)} m`:''}`)
    // by distance from the car: where the change lies, whatever its cause
    const rings=[0,10,20,30,40,60,90,150,250,500,9000,1e9]
    console.log('  by distance: '+rings.slice(0,-1).map((r,i)=>{const l=all.filter(p=>p.away>=r&&p.away<rings[i+1]);return l.length?`${i>9?'sky':r+(i<9?'-'+rings[i+1]:'+')+' m'} ${l.length} / ${(l.reduce((a,p)=>a+p.score,0)/1e3).toFixed(1)}k / most ${Math.max(...l.map(p=>p.most)).toFixed(0)}`:''}).filter(Boolean).join('   '))
    const pics=all.filter(p=>p.jpg).slice(0,opt.top)
    pics.forEach((p,i)=>{p.file=`${id}-w${opt.weather}-q${opt.q}-${String(i).padStart(2,'0')}.jpg`;fs.writeFileSync(path.join(out,p.file),Buffer.from(p.jpg,'base64'))});for(const p of all)delete p.jpg
    fs.writeFileSync(path.join(out,`${id}-w${opt.weather}-q${opt.q}.json`),JSON.stringify(all,null,1))
    if(errors.length)console.log(id,'ERRORS',[...new Set(errors.splice(0))].join(' | '))
    console.log(`${id} done in ${Math.round((Date.now()-t0)/1000)} s, ${all.length} pops`)
    // one sheet: two pairs a row
    if(pics.length)execFileSync(process.execPath,[path.join(import.meta.dirname,'sheet.mjs'),path.join(out,`${id}-w${opt.weather}-q${opt.q}-sheet.jpg`),'2','960',...pics.map(p=>path.join(out,p.file))],{stdio:'ignore',windowsHide:true})
    done.push(...all)
    }
    await page.close();return done
}
if(own)for(const road of roads){
  const free=await gpu('shared'),PORT=await port()
  const browser=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']})
  try{await one(browser,PORT,road,out)}
  catch(e){console.log(road,'FAILED',String(e).slice(0,600));process.exitCode=1}
  finally{await browser.close();free()}
}
