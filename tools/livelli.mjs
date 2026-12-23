// Do the levels of detail of a tree match? Every change of level is invisible only if both levels cover the same sky, have the
// same colour in the same light and the same outline at the size where they change. This takes real trees of a road, each alone
// before nothing, through the game's own pipeline (survey, culling, shaders, sun map), forces near mesh, middle mesh and card in
// turn and compares them. The wind stands still. The tree is turned so that the card's side is exactly the one that is baked.
// Usage: node tools/livelli.mjs <outDir> [route[@from-to]] ...       default: ny23a
//   Env: IDS=0,1,2,3,4 slots (0 oak|beech, 1 sugar|red maple, 2 birch|aspen, 3 hemlock|pine, 4 firs) TREES=4 per slot
//        LIGHT=front,back,snow  NEAR=26 metres where near and middle change (Cinematic 14-38, High 7-18, Low 4-10; a strong Mac: leaves 30-46, needles 16-30)
//        CARD=110 where middle and card change (Cinematic 88-150, High 48-81, Low 25-43; a strong Mac 84-105)  QS="lite=1&metal=1&power=2.4" that Mac  LINES=1728 lines of the picture the scene is drawn with
//        STYLE=afternoon  TURN=<degrees off the baked side, default 0>
//        WAYS=30,45,64,90,130 instead of the two changes: all three levels at each of these distances, middle and card against the near tree there. A tree that keeps
//        CELL=260 points for a tree on that sheet. A tree that keeps
//        its look on the way has 1 in every column; what falls from column to column is a crown that loses its leaves in the smaller pictures of its texture
// Writes <route>-<slot>.jpg (a row per tree and light: near, middle | middle, card) and <route>.json, prints per slot
//   cover: covered area, second level / first;  light: brightness;  r g b: colour, each / first (1 = the same)
//   outline: overlap of the two crowns, blurred to 40 cm (1 = the same);  seen: mean change on screen, 0..255, in 4 px blocks
//   grain: contrast on the screen between squares of 1, 2, 4, 8 and 16 pixels, second level / first (size of leaves and holes, depth of the shade)
//   lying: contrast from left to right against contrast from top to bottom, first > second level (1 round leaves, under 1 leaves drawn out sideways)
// Limits for a change nobody sees: cover, light, r, g, b within .97 to 1.03, outline over .9, seen under 6.
import fs from 'node:fs'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
if(!process.env.FULL)process.env.LEAN??='1' // scans at half their side: the leaves are the same
const own=path.resolve(process.argv[1]??'')===path.resolve(import.meta.filename) // run by itself, or used by another tool?
const [out,...roads]=own?process.argv.slice(2):['']
if(own&&!out){console.error('usage: node tools/livelli.mjs <outDir> [route[@from-to]] ...');process.exit(2)}
if(own)fs.mkdirSync(out,{recursive:true})
const env=(k,v)=>process.env[k]??v,names=['oak-beech','maple','birch-aspen','hemlock-pine','firs']
const opt={ids:env('IDS','0,1,2,3,4').split(',').map(Number),trees:+env('TREES',4),lights:env('LIGHT','front,back,snow').split(','),near:+env('NEAR',26),card:+env('CARD',110),lines:+env('LINES',1728),style:env('STYLE','afternoon'),turn:+env('TURN',0),far:env('WAYS','').split(',').filter(Boolean).map(Number),cell:+env('CELL',260)}

// Runs in the page.
export const bench=async({from,to,ids,trees,lights,near,card,lines,style,turn,far:reach=[],cell=260})=>{
  const {app,game}=window,s=app.state,N=game.nature,L=N.landscape,u=game.u,cam=game.camera,wait=ms=>new Promise(r=>setTimeout(r,ms)),raf=()=>new Promise(requestAnimationFrame),TAU=Math.PI*2
  const {STRIDE}=await import('/src/scatter.js'),{CHUNK}=await import('/src/route.js'),profiles=(await import('/src/fidelity.js')).profiles
  app.prefs.quality=profiles.length-1;app.prefs.dynamic=true;app.still=false;app.plan=null;app.quality();app.autoScale=profiles[app.preset?.()??profiles.length-1].scale||1;app.quality()
  s.trafficEnabled=false;if(game.rig.vento)game.rig.vento.on=0;if(u.ventoOn)u.ventoOn.value=0 // no wind (vento.js)
  game.rig.weather=3;for(let i=0;i<30;i++){window.show(from,style,0,null,1.38);await wait(100)}
  for(const t of s.traffic)t.active=false;s.traffic.length=0
  // Trees of the road, near record and card of the same stem.
  const get=L.get,all=ids.map(()=>[])
  for(let k=Math.floor(from/CHUNK);k*CHUNK<to&&all.some(l=>l.length<trees);k++){
    const it=get.call(L,'grove',k),cards=new Map()
    for(let j=0;j<it.length;j+=STRIDE)if(it[j+19]===17)cards.set(it[j+12]+'/'+it[j+14],j)
    const seen=ids.map(()=>0)
    for(let j=0;j<it.length;j+=STRIDE){
      const n=ids.indexOf(it[j+19]),c=n<0?null:cards.get(it[j+12]+'/'+it[j+14])
      if(c==null||all[n].length>=trees||seen[n]>=Math.ceil(trees/3)||it[j+11]*17.7778>5.5)continue // (not the dead ones)
      const tall=Math.hypot(it[j+4],it[j+5],it[j+6]);if(tall<.45)continue
      seen[n]++;all[n].push({id:it[j+19],a:it.slice(j,j+STRIDE),c:it.slice(c,c+STRIDE),d:it[c+15]})
    }
  }
  let pack=new Float32Array(0),home=-1,look=null,time=60
  L.get=function(kind,k){return kind==='grove'?k===home?pack:new Float32Array(0):get.call(this,kind,k)}
  const place=game.positionCamera
  game.positionCamera=function(...a){
    place.apply(this,a);game.car.visible=false;if(!look)return
    cam.position.fromArray(look.eye);cam.up.set(0,1,0);cam.lookAt(...look.at);cam.fov=look.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();u.eyePos.value.copy(cam.position)
  }
  if(game.lumi)game.lumi.car=()=>{u.autoOn.value=0}
  const own=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(N),'wood');let forced=null
  Object.defineProperty(N,'wood',{configurable:true,get(){const w=own.get.call(this);return forced?{...w,...forced}:w}})
  // (the light game on a strong Mac: from where to where a near tree goes over are metres of its own, cambio.js; what is held here is how much of that way it has)
  const ways=[];if(game.view.rich){const {folla,fronde}=await import('/src/cambio.js');for(const [v,k] of [[folla.value,'x'],[folla.value,'y'],[fronde.value,'z'],[fronde.value,'w']]){let has=v[k];ways.push([v,k,()=>has]);Object.defineProperty(v,k,{configurable:true,enumerable:true,get:()=>forced?forced.limbs>1?1e3:1e-3:has,set:x=>{has=x}})}}
  const draw=async(d,force)=>{s.d=d;time+=1e-5;s.time=time;s.vel=0;s.wheel=s.steer=0;game.force=!!force;game.draw(s,time);await raf()}
  const shown=()=>{const l=[];game.scene.traverseVisible(o=>{if((o.isMesh||o.isPoints)&&o.count!==0)l.push(o)});return l}
  const Target=game.mainTarget.constructor,targets=new Map(),target=n=>{let t=targets.get(n);if(!t)targets.set(n,t=new Target(n,n,{type:1015,magFilter:1003,minFilter:1003,generateMipmaps:false}));return t}
  const LEVEL={near:{limbs:1e3,crown:2e3},middle:{limbs:.01,crown:2e3},card:{limbs:.01,crown:.01}}
  const begin=game.sunCache.begin,far=game.farShadow
  // One level of the tree: covered share and linear colour of every pixel, mean over the jitter of the reconstruction.
  const shot=async(t,level,D,dir,samples)=>{
    const p=t.a.slice(12,15),tall=22*Math.hypot(t.a[4],t.a[5],t.a[6])+1.5,high=Math.max(tall,20*Math.hypot(t.a[0],t.a[1],t.a[2])),px=lines/(2*Math.tan(27.5*Math.PI/180)*D),n=Math.min(2048,Math.ceil(high*px/16)*16)
    look={eye:[p[0]+dir[0]*D,p[1]+1.6,p[2]+dir[1]*D],at:[p[0],p[1]+tall/2-.8,p[2]]}
    look.fov=2*Math.atan(n/px/2/Math.hypot(D,tall/2-2.4))*180/Math.PI
    forced=LEVEL[level]
    await draw(t.d-28,true);await draw(t.d-28,true)
    const rt=target(n),r=game.r,buf=new Float32Array(n*n*4),sum=new Float32Array(n*n*4),bg=game.scene.background,keep=[],aspect=cam.aspect
    for(const o of shown())if(others.has(o)){keep.push([o,o.layers.mask]);o.layers.mask=0}
    cam.aspect=1;cam.updateProjectionMatrix()
    const e8=cam.projectionMatrix.elements[8],e9=cam.projectionMatrix.elements[9],colour=r.getClearColor({copy:c=>c.clone()}),alpha=r.getClearAlpha()
    r.setClearColor(0,0)
    for(let i=0;i<samples;i++){
      const h=(b,k)=>{let f=1,q=0;while(k){f/=b;q+=f*(k%b);k=k/b|0}return q-.5}
      cam.projectionMatrix.elements[8]=e8+2*h(2,i+1)/n;cam.projectionMatrix.elements[9]=e9+2*h(3,i+1)/n;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
      if(u.trapasso)u.trapasso.value=(i*.618034)%1
      r.setRenderTarget(rt);r.clear();r.render(game.scene,cam)
      r.readRenderTargetPixels(rt,0,0,n,n,buf)
      for(let k=0;k<buf.length;k+=4){const c=buf[k+3]>.01?1:0;sum[k]+=buf[k]*c;sum[k+1]+=buf[k+1]*c;sum[k+2]+=buf[k+2]*c;sum[k+3]+=c}
    }
    r.setRenderTarget(null);r.setClearColor(colour,alpha);cam.aspect=aspect;for(const [o,m] of keep)o.layers.mask=m
    for(let k=0;k<sum.length;k++)sum[k]/=samples
    return {n,px,data:sum}
  }
  const compare=(A,B)=>{
    const n=A.n,a=A.data,b=B.data,S=[0,0,0,0],Q=[0,0,0,0]
    for(let k=0;k<a.length;k++){S[k&3]+=a[k];Q[k&3]+=b[k]}
    const m=S.slice(0,3).map(v=>v/S[3]),q=Q.slice(0,3).map(v=>v/Q[3]),l=c=>.2126*c[0]+.7152*c[1]+.0722*c[2]
    // outline: covered share in squares of 40 cm
    const w=Math.max(2,Math.round(.4*A.px)),W=Math.ceil(n/w),x=new Float32Array(W*W),y=new Float32Array(W*W)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=(j/w|0)*W+(i/w|0);x[o]+=a[(j*n+i)*4+3];y[o]+=b[(j*n+i)*4+3]}
    let both=0,any=0;for(let i=0;i<x.length;i++){const p=x[i]>.3*w*w,q=y[i]>.3*w*w;both+=p&&q;any+=p||q}
    // on screen, before a bright sky, in blocks of 4 pixels
    const k0=.33/l(m),film=(c,v)=>{const e=c*k0+(1-v)*[.62,.78,1][0];return 255*Math.min(1,Math.pow(Math.max(0,e),1/2.2))};let see=0,cnt=0
    for(let j=0;j+3<n;j+=4)for(let i=0;i+3<n;i+=4){
      const p=[0,0,0,0],q=[0,0,0,0];for(let v=0;v<4;v++)for(let h=0;h<4;h++){const o=((j+v)*n+i+h)*4;for(let c=0;c<4;c++){p[c]+=a[o+c]/16;q[c]+=b[o+c]/16}}
      if(p[3]+q[3]<.06)continue
      let e=0;for(let c=0;c<3;c++)e+=Math.abs(film(p[c],p[3])-film(q[c],q[3]))/3;see+=e;cnt++
    }
    // contrast between neighbours, square by square twice as large
    const tone=d=>{const t=new Float32Array(n*n);for(let k=0;k<t.length;k++)t[k]=film(.2126*d[k*4]+.7152*d[k*4+1]+.0722*d[k*4+2],d[k*4+3]);return t}
    let ta=tone(a),tb=tone(b),full=new Float32Array(n*n),M=n;for(let k=0;k<full.length;k++)full[k]=Math.min(a[k*4+3],b[k*4+3])
    const grain=[]
    for(let q=0;q<5&&M>3;q++){
      const h=M>>1,x=new Float32Array(h*h),y=new Float32Array(h*h),z=new Float32Array(h*h);let ea=0,eb=0
      for(let j=0;j<h;j++)for(let i=0;i<h;i++){
        const o=2*j*M+2*i,g=[o,o+1,o+M,o+M+1],w=j*h+i;for(const v of g){x[w]+=ta[v]/4;y[w]+=tb[v]/4;z[w]+=full[v]/4}
        if(z[w]>.5)for(const v of g){ea+=(ta[v]-x[w])**2;eb+=(tb[v]-y[w])**2}
      }
      grain.push(+Math.sqrt(eb/Math.max(1e-6,ea)).toFixed(2));ta=x;tb=y;full=z;M=h
    }
    const lie=d=>{const t=tone(d);let h=0,v=0;for(let j=0;j+1<n;j++)for(let i=0;i+1<n;i++){const o=j*n+i;if(Math.min(a[o*4+3],b[o*4+3],a[(o+1)*4+3],b[(o+1)*4+3],a[(o+n)*4+3],b[(o+n)*4+3])<.6)continue;h+=(t[o+1]-t[o])**2;v+=(t[o+n]-t[o])**2}return +Math.sqrt(h/Math.max(1e-6,v)).toFixed(2)}
    const f=v=>+v.toFixed(3);return {grain,lying:[lie(a),lie(b)],cover:f(Q[3]/S[3]),light:f(l(q)/l(m)),r:f(q[0]/m[0]),g:f(q[1]/m[1]),b:f(q[2]/m[2]),outline:f(both/any),seen:+(see/cnt).toFixed(1),k0}
  }
  const paint=(x,X,P,k0,h)=>{
    const n=P.n,c=new OffscreenCanvas(n,n),y=c.getContext('2d'),im=y.createImageData(n,n)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=((n-1-j)*n+i)*4,q=(j*n+i)*4,v=P.data[o+3];for(let k=0;k<3;k++)im.data[q+k]=255*Math.min(1,Math.pow(Math.max(0,P.data[o+k]*k0+(1-v)*[.42,.6,.86][k]),1/2.2));im.data[q+3]=255}
    y.putImageData(im,0,0);x.imageSmoothingQuality='high';x.drawImage(c,X[0],X[1],h,h)
  }
  const rows=[],sheets=[]
  let others=new Set(),mood=''
  for(const [n,list] of all.entries()){
    const H=reach.length?cell:430,sheet=new OffscreenCanvas((reach.length*3||4)*H,H*list.length*lights.length||1),x=sheet.getContext('2d');let line=0
    for(const [i,t] of list.entries())for(const light of lights){
      const want=light==='snow'?4:3
      if(mood!==String(want)){mood=String(want);game.rig.weather=want;look=null;forced=null;pack=new Float32Array(0);home=-1;for(let q=0;q<25;q++){window.show(from,style,0,null,1.38);await wait(60)}}
      // the eye stands with the sun behind it, or before it
      const S=u.sun.value,m=Math.hypot(S.x,S.z)||1,q=light==='back'?-1:1,dir=[S.x/m*q,S.z/m*q],view=Math.atan2(dir[0],dir[1]),side=i%4,a=view-side*TAU/4+turn*Math.PI/180
      const g=Math.hypot(t.a[0],t.a[1],t.a[2]),h=Math.hypot(t.a[4],t.a[5],t.a[6]),A=t.a.slice(),C=t.c.slice()
      A.set([g*Math.cos(a),0,-g*Math.sin(a)],0);A.set([0,h,0],4);A.set([g*Math.sin(a),0,g*Math.cos(a)],8)
      C[4]=0;C[6]=0;C[7]=side+4*t.id;C[11]=C[11]%1 // no lean; has a near mesh
      home=-1;pack=new Float32Array(0);look=null;forced=null
      game.sunCache.begin=begin;game.farShadow=far;await draw(t.d-28,true);others=new Set(shown())
      home=Math.floor(t.d/CHUNK);pack=new Float32Array(STRIDE*2);pack.set(A,0);pack.set(C,STRIDE)
      await draw(t.d-28,true);await draw(t.d-28,true) // the sun map with this tree in it
      game.sunCache.begin=()=>null;game.farShadow=()=>{}
      if(reach.length){
        x.font='12px sans-serif'
        for(const [w,D] of reach.entries()){
          const p=[];for(const level of ['near','middle','card'])p.push(await shot(t,level,D,dir,8))
          const m=compare(p[0],p[1]),c=compare(p[0],p[2]);p.forEach((v,k)=>paint(x,[(w*3+k)*H,line*H],v,m.k0,H));delete m.k0;delete c.k0
          x.fillStyle='#000a';x.fillRect(w*3*H,line*H,3*H-2,16);x.fillStyle='#fff';x.fillText(`${light} ${i}, ${D} m: near | middle ${m.cover} light ${m.light} | card ${c.cover} light ${c.light}`,w*3*H+4,line*H+12)
          rows.push({id:t.id,tree:i,lit:light,change:'middle '+D,...m},{id:t.id,tree:i,lit:light,change:'card '+D,...c})
        }
        line++;game.sunCache.begin=begin;game.farShadow=far;continue
      }
      const p=[await shot(t,'near',near,dir,8),await shot(t,'middle',near,dir,8),await shot(t,'middle',card,dir,16),await shot(t,'card',card,dir,16)]
      const one=compare(p[0],p[1]),two=compare(p[2],p[3]),k0=[one.k0,one.k0,two.k0,two.k0]
      p.forEach((v,k)=>paint(x,[k*H,line*H],v,k0[k],H))
      x.fillStyle='#000a';x.fillRect(0,line*H,4*H,20);x.fillStyle='#fff';x.font='14px sans-serif'
      const say=(o)=>`cover ${o.cover}  light ${o.light}  rgb ${o.r} ${o.g} ${o.b}  outline ${o.outline}  seen ${o.seen}  grain ${o.grain.join(' ')}  lying ${o.lying.join(' > ')}`
      x.fillText(`${light} tree ${i} side ${side}: near | middle at ${near} m   ${say(one)}`,6,line*H+15);x.fillText(`middle | card at ${card} m   ${say(two)}`,2*H+6,line*H+15);line++
      delete one.k0;delete two.k0;rows.push({id:t.id,tree:i,lit:light,change:'near-middle',...one},{id:t.id,tree:i,lit:light,change:'middle-card',...two})
      game.sunCache.begin=begin;game.farShadow=far
    }
    if(list.length){const b=new Uint8Array(await (await sheet.convertToBlob({type:'image/jpeg',quality:.88})).arrayBuffer());let z='';for(let k=0;k<b.length;k+=32768)z+=String.fromCharCode.apply(null,b.subarray(k,k+32768));sheets.push([ids[n],btoa(z)])}
  }
  // (the page goes on as it was, for whoever wants it after this)
  look=null;forced=null;for(const [v,k,has] of ways){const x=has();delete v[k];v[k]=x}for(const [o,k] of [[L,'get'],[game,'positionCamera'],[N,'wood']])delete o[k];if(game.lumi)delete game.lumi.car
  game.car.visible=true;if(game.rig.vento)game.rig.vento.on=1;if(u.ventoOn)u.ventoOn.value=1;game.rig.weather=3;game.force=true
  return {rows,sheets}
}
// One road (<route>@<from>-<to>) in a browser that is open already; given: a loaded page of this road.
export const one=async(browser,PORT,road,out,given=null)=>{
    const [id,span='1200-2400']=road.split('@'),[from,to]=span.split('-').map(Number),t0=Date.now(),page=given??await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1}),errors=[]
    page.on('pageerror',e=>errors.push(String(e).slice(0,300)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
    if(!given){
    if(process.env.PATCH)await (await import('file:///'+path.resolve(process.env.PATCH).replaceAll('\\','/'))).default(page) // edits for this page only
    await page.goto(`http://localhost:${PORT}/?test=1&samples=1&route=${id}${process.env.QS?'&'+process.env.QS:''}`)
    await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
    }
    const r=await page.evaluate(bench,{from,to:to||from+1200,...opt})
    for(const [n,b] of r.sheets)fs.writeFileSync(path.join(out,`${id}-${names[n]}.jpg`),Buffer.from(b,'base64'))
    fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(r.rows,null,1))
    console.log(`${id}: ${r.rows.length} comparisons in ${Math.round((Date.now()-t0)/1000)} s. Mean per slot, second level / first`)
    if(opt.far.length)for(const n of opt.ids)for(const light of opt.lights)for(const level of ['middle','card']){
      const at=(D,k)=>{const l=r.rows.filter(v=>v.id===n&&v.lit===light&&v.change===level+' '+D);return l.length?(l.reduce((a,v)=>a+(k<5?v.grain[k]??1:v[k]),0)/l.length).toFixed(2):' -  '},row=k=>opt.far.map(D=>at(D,k)).join(' ')
      if(r.rows.some(v=>v.id===n))console.log(`  ${level.padEnd(6)} ${names[n].padEnd(13)} ${light.padEnd(6)} cover ${row('cover')}   light ${row('light')}   r ${row('r')}   g ${row('g')}   b ${row('b')}   outline ${row('outline')}   grain ${row(0)} / ${row(2)}`)
    }
    else for(const change of ['near-middle','middle-card'])for(const n of opt.ids)for(const light of opt.lights){
      const l=r.rows.filter(v=>v.id===n&&v.change===change&&v.lit===light);if(!l.length)continue
      const m=k=>(l.reduce((a,v)=>a+v[k],0)/l.length).toFixed(2),bad=['cover','light','r','g','b'].filter(k=>Math.abs(m(k)-1)>.03);if(m('outline')<.9)bad.push('outline');if(m('seen')>6)bad.push('seen')
      console.log(`  ${change.padEnd(12)} ${names[n].padEnd(13)} ${light.padEnd(6)} cover ${m('cover')}  light ${m('light')}  rgb ${m('r')} ${m('g')} ${m('b')}  outline ${m('outline')}  seen ${m('seen')}  grain ${[0,1,2,3,4].map(i=>(l.reduce((a,v)=>a+(v.grain[i]??1),0)/l.length).toFixed(2)).join(' ')}  lying ${[0,1].map(i=>(l.reduce((a,v)=>a+v.lying[i],0)/l.length).toFixed(2)).join(' > ')}  ${bad.length?'off: '+bad.join(' '):'fits'}`)
    }
    if(errors.length)console.log(id,'ERRORS',[...new Set(errors)].join(' | '))
    if(!given)await page.close();return r.rows
}
if(own)for(const road of roads.length?roads:['ny23a']){
  const free=await gpu('shared'),PORT=await port(),browser=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']})
  try{await one(browser,PORT,road,out)}
  catch(e){console.log(road,'FAILED',String(e.stack||e).slice(0,900));process.exitCode=1}
  finally{await browser.close();free()}
}
