// What does each road ask for, in half a minute and without the graphics card? The game starts in a Chrome that draws on the processor, or rather
// does not: no program is compiled and no picture sent. Then once through weathers, hours, views, cars, menu pages and along the road.
//   node tools/itch-ask.mjs [road ...]   -> temp/itch/requests.json, the same list that tools/itch-probe.mjs writes after a real drive
// npm run itch does this first, so that what somebody started to use a minute ago is in the package.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import {createServer} from 'vite'
const all=['ny23a','whiteface','ny86','ny9n','ny73','ny218'],root=path.resolve(import.meta.dirname,'..'),pub=path.join(root,'public'),dir=path.join(root,'temp/itch'),file=path.join(dir,'requests.json'),shaders=path.join(dir,'programs.json')
const nap=ms=>new Promise(r=>setTimeout(r,ms))
// Three times per road: as a strong machine, as a weak one (src/leggero.js), which asks for less and for a few other things, and as a strong Mac: the
// short programs of the weak one, but larger pictures and longer views (`rich`).
export const quiet=()=>{
  // Nobody looks at the result.
  const P=WebGL2RenderingContext.prototype,ask=P.getProgramParameter,look=P.getShaderParameter
  for(const k of Object.getOwnPropertyNames(P))if(/^(compileShader|linkProgram|validateProgram|draw(Arrays|Elements|Range)|tex(Sub)?Image|texStorage|copyTex|generateMipmap|bufferSubData|blitFramebuffer|readPixels|clear$|clearBuffer|uniform|vertexAttrib|enableVertex|useProgram)/.test(k))P[k]=()=>{}
  P.getProgramParameter=function(p,k){return k===this.LINK_STATUS||k===0x91B1?true:ask.call(this,p,k)};P.getShaderParameter=function(s,k){return k===this.COMPILE_STATUS?true:look.call(this,s,k)}
  P.getProgramInfoLog=P.getShaderInfoLog=()=>''
  // (as in every Chrome on a real card: programs side by side)
  const more=P.getExtension,all=P.getSupportedExtensions,K='KHR_parallel_shader_compile'
  // (many pieces in one draw, fascio.js, quartiere.js: left alone they ended in pictures that have no size here, 256 errors to the console)
  const M='WEBGL_multi_draw',many=Object.fromEntries(['DrawArrays','DrawElements','DrawArraysInstanced','DrawElementsInstanced'].map(k=>['multi'+k+'WEBGL',()=>{}]))
  P.getExtension=function(n){return n===K?{COMPLETION_STATUS_KHR:0x91B1}:n===M?more.call(this,n)&&many:more.call(this,n)};P.getSupportedExtensions=function(){const l=all.call(this)??[];return l.includes(K)?l:[...l,K]}
}
// Every program that the page gives to the driver, with what it may use: [text, text, 0 start | 1 poi.js | 2 the long ones of staffetta.js | 3 later, places of its inputs,
// its name if the text does not say it (src/anticipo.js senzaNomi)]
export const record=()=>{
  const P=WebGL2RenderingContext.prototype,src=new WeakMap(),has=new WeakMap(),at=new WeakMap(),L=window.__programs=[],E=window.__extensions=new Set()
  const wrap=(k,f)=>{const o=P[k];P[k]=function(...a){f(...a);return o.apply(this,a)}}
  wrap('shaderSource',(s,t)=>src.set(s,t));wrap('attachShader',(p,s)=>has.set(p,[...has.get(p)??[],s]));wrap('bindAttribLocation',(p,i,n)=>at.set(p,[...at.get(p)??[],[i,n]]));wrap('getExtension',n=>E.add(n))
  wrap('linkProgram',p=>{const [a,b]=(has.get(p)??[]).map(s=>src.get(s));if(a&&b)L.push([a,b,globalThis.__turno||(window.app?.ready?3:0),at.get(p)??0,(has.get(p)??[]).map(s=>s.nome).find(Boolean)])})
}
export const without=['--disable-gpu','--enable-unsafe-swiftshader','--mute-audio']
// The state of the game that was asked last: tools/itch-zip.mjs asks again only when it has changed. The pictures of the roads for menu and loading
// screen do not count, they are only shown.
export const noted=path.join(dir,'asked.txt')
export const mark=()=>{
  const h=crypto.createHash('sha1'),walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(!/\.(plate|card)\.jpg$|[\\/](invito|intro)[\\/][^\\/]+$/.test(f)){const s=fs.statSync(f);h.update(f+s.size+' '+s.mtimeMs)}}}
  for(const d of ['src','public'])walk(path.join(root,d));h.update(fs.readFileSync(path.join(root,'index.html')));return h.digest('hex')
}
export async function ask(roads=all,say=console.log){
  fs.mkdirSync(dir,{recursive:true});const before=mark()
  // A server of its own without a watcher: it lives for a minute.
  const server=await createServer({root,configFile:false,logLevel:'error',cacheDir:path.join(dir,'vite'),server:{host:'127.0.0.1',port:0,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  await server.listen();const base=server.resolvedUrls.local[0]
  const {chromium}=await import('playwright'),browser=await chromium.launch({channel:'chrome',headless:true,args:without}),bad=[],todo=roads.flatMap(r=>[[r,'6','lite=0&power=12'],[r,'lite','lite=1&power=.2'],[r,'rich','lite=1&rich=1&metal=1&power=2.4']])
  try{
    await Promise.all(Array.from({length:+(process.env.PAGES||3)},async()=>{for(let job;job=todo.shift();){ // (PAGES: how many side by side, 1.5 GB each)
      const [road,mode,qs]=job,page=await browser.newPage({viewport:{width:320,height:180}}),seen={},errors=[];let last=Date.now(),n=0,stage='start'
      page.on('request',r=>{
        const u=new URL(r.url());if(!/^http/.test(u.protocol))return
        const name=decodeURIComponent(u.pathname).slice(1),f=path.join(pub,name);if(/^(src|node_modules|@|temp)/.test(name)||!name)return
        if(fs.existsSync(f)&&fs.statSync(f).isFile()&&!seen[name]){seen[name]=[stage,fs.statSync(f).size];last=Date.now();n++}
      })
      page.on('pageerror',e=>errors.push(String(e).slice(0,200)));page.on('console',m=>m.type()==='error'&&!/THREE\.WebGL/.test(m.text())&&errors.push(m.text().split('\n')[0].slice(0,200)))
      await page.addInitScript(()=>{window.__sviluppato=[];localStorage.setItem('empire-autumn-1',JSON.stringify({quality:6,muted:true}))})
      await page.addInitScript(quiet);await page.addInitScript(record)
      try{
        await page.goto(base+'?route='+road+'&title=1&diagnostics=1&'+(mode==='rich'?'':'relay=1&')+qs,{waitUntil:'commit'})
        let ready=false;for(const t0=Date.now();Date.now()-t0<120e3&&!ready;){await nap(250);ready=await Promise.race([page.evaluate('window.app?.ready===true||document.getElementById("load").className==="error"&&"broken"').catch(()=>false),nap(2000)]);if(ready==='broken'){ready=false;break}if(n>120&&Date.now()-last>25e3)break}
        const step=async(name,code,ms=160)=>{stage=name;await Promise.race([page.evaluate(code).catch(e=>errors.push(name+': '+String(e).split('\n')[0].slice(0,160))),nap(8000)]);await nap(ms)}
        // (what is linked behind the title belongs to the list too, on a weak computer above all)
        if(ready){
          if(mode!=='6')stage='title'
          await nap(800)
          await Promise.race([page.evaluate(async()=>{const {poi}=await import('/src/poi.js'),{staffetta}=await import('/src/staffetta.js');for(let i=0;i<400&&(poi.ms==null||!staffetta.over&&!staffetta.stay);i++)await new Promise(r=>setTimeout(r,100))}).catch(()=>{}),nap(45e3)])
        }
        if(ready&&mode==='6'){
          await step('drive','app.sigla.end?.();app.menu.close();app.restart(0,"free")',600)
          for(let w=0;w<5;w++)await step('weather '+w,`app.prefs.weather=${w};app.applyPrefs()`)
          for(let s=0;s<3;s++)await step('sky '+s,`app.prefs.sky=${s};app.applyPrefs()`)
          for(let c=0;c<5;c++)await step('camera '+c,`app.prefs.camera=${c};app.applyPrefs()`)
          for(let c=1;c<6;c++)await step('car '+c,`app.select(${c})`,400)
          await step('car 0','app.select(0)')
          const {length,LENGTH}=JSON.parse(fs.readFileSync(path.join(pub,'real',road+'.json'),'utf8'))
          for(let d=0;d<(LENGTH??length??12000);d+=700)await step('road',`app.state.reset(${d});app.game.force=true;app.invalidate()`,60)
          for(const p of ['pause','settings','garage','photo','trial','race','road','title','help','credits'])await step('menu '+p,`app.menu.show('${p}')`,200)
          await nap(600)
        }else if(!ready){
          // (half of a list is worse than an old one: once more when the others are through, then the old list stays)
          if(!job[3]){job[3]=true;todo.push(job);throw Error('never ready, once more at the end')}
          throw Error('never ready')
        }
        const uses=await Promise.race([page.evaluate('window.__sviluppato.map(x=>x[0]+" "+new URL(x[1]).pathname.slice(1)+" "+x[2])').catch(()=>[]),nap(20e3).then(()=>[])])
        // (a road without far mountains, a change that somebody is just making: rather the old list than half of one)
        if(n<120||uses.length<50)throw Error(n+' files, '+uses.length+' pictures'+(errors.length?' · '+[...new Set(errors)].slice(0,4).join(' | '):''))
        const have=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};for(const k of Object.keys(have))if(k.startsWith(road+'@')&&(k===road+'@'+mode||!/@(6|lite|rich)$/.test(k)))delete have[k]
        have[road+'@'+mode]={when:new Date().toISOString(),seen,uses:[...new Set(uses)].sort(),missing:[],errors};fs.writeFileSync(file,JSON.stringify(have,null,1))
        // The shader programs, each text once.
        const made=await Promise.race([page.evaluate(()=>{const T=new Map(),id=t=>T.get(t)??(T.set(t,T.size),T.size-1),list=window.__programs.map(([a,b,g,at])=>[id(a),id(b),g,at]);return {texts:[...T.keys()],list,ext:[...window.__extensions]}}).catch(()=>null),nap(40e3).then(()=>null)])
        if(made?.list.length>60){
          const all=fs.existsSync(shaders)?JSON.parse(fs.readFileSync(shaders,'utf8')):{texts:{},lists:{}},name=made.texts.map(t=>crypto.createHash('sha1').update(t).digest('hex').slice(0,16));made.texts.forEach((t,i)=>{all.texts[name[i]]=t})
          const once=new Set();all.lists[road+'@'+mode]={ext:made.ext,list:made.list.map(([a,b,g,at])=>[name[a],name[b],g,at]).filter(x=>{const k=x[0]+x[1];if(once.has(k))return false;once.add(k);return true})}
          const used=new Set(Object.values(all.lists).flatMap(l=>l.list.flatMap(x=>x.slice(0,2))));for(const k of Object.keys(all.texts))if(!used.has(k))delete all.texts[k]
          fs.writeFileSync(shaders,JSON.stringify(all))
        }else errors.push('no list of shader programs')
        say(road.padEnd(10),{lite:'weak  ',rich:'Mac   '}[mode]??'strong',n,'files, later',Object.entries(seen).filter(([,v])=>v[0]!=='start').map(([k,v])=>k.split('/').pop()+' ('+v[0]+')').join(' ')||'none','·',new Set(uses).size,'pictures'+(errors.length?' · errors: '+errors[0]:''))
      }catch(e){if(!todo.includes(job))bad.push(road+' '+mode);say(road.padEnd(10),{lite:'weak  ',rich:'Mac   '}[mode]??'strong','NOT ASKED, the old list stays:',String(e).split('\n')[0].slice(0,300))}
      page.close({runBeforeUnload:false}).catch(()=>{})
    }}))
  }finally{await Promise.race([browser.close(),nap(5000)]).catch(()=>{});await server.close()}
  if(!bad.length&&all.every(r=>roads.includes(r)))fs.writeFileSync(noted,before)
  return bad
}
// Is every one of these programs right? The first half of a driver's work, names and types, needs no graphics card: a few seconds for all of them.
// (on Dec 22 a function had got another type, its stand-in in staffetta.js did not fit any more, and only a real start showed it)
export async function proof(say=console.log,start=null){ // (start: [function, argument] for the page before)
  const made=JSON.parse(fs.readFileSync(shaders,'utf8')),V=new Map(),F=new Map(),{chromium}=await import('playwright'),browser=await chromium.launch({channel:'chrome',headless:true,args:without}),bad=[]
  for(const [k,l] of Object.entries(made.lists))for(const [v,f] of l.list){(V.get(v)??V.set(v,[]).get(v)).push(k);(F.get(f)??F.set(f,[]).get(f)).push(k)}
  try{
    const page=await browser.newPage();if(start)await page.evaluate(...start)
    const jobs=[...[...V].map(x=>[1,...x]),...[...F].map(x=>[0,...x])]
    for(let i=0;i<jobs.length;i+=60){
      const some=jobs.slice(i,i+60),logs=await page.evaluate(list=>{const gl=window.__gl??=document.createElement('canvas').getContext('webgl2');for(const n of ['EXT_color_buffer_float','OES_texture_float_linear','EXT_clip_cull_distance','WEBGL_multi_draw'])gl.getExtension(n)
        return list.map(([v,s])=>{const o=gl.createShader(v?gl.VERTEX_SHADER:gl.FRAGMENT_SHADER);gl.shaderSource(o,s);gl.compileShader(o);const ok=gl.getShaderParameter(o,gl.COMPILE_STATUS),log=ok?null:gl.getShaderInfoLog(o)||'?';gl.deleteShader(o);return log})},some.map(([v,k])=>[v,made.texts[k]]))
      logs.forEach((log,j)=>{if(!log)return;const [v,k,who]=some[j],t=made.texts[k],e=/ERROR: \d+:(\d+): (.*)/.exec(log),name=/#define SHADER_NAME (.+)/.exec(t)?.[1]??'';bad.push(`${v?'vertex':'fragment'} program ${name} ${t.length} on ${[...new Set(who)].slice(0,4).join(' ')}: ${e?e[2]+' in: '+t.split('\n').slice(+e[1]-2,+e[1]+1).join(' ').trim().slice(0,220):log.slice(0,200)}`)})
    }
    say('programs',jobs.length+' texts read by the compiler,',bad.length?bad.length+' WRONG':'all right');for(const b of bad.slice(0,8))say('  '+b)
  }finally{await Promise.race([browser.close(),nap(5000)]).catch(()=>{})}
  return bad
}
if(import.meta.filename===path.resolve(process.argv[1]??'')){
  if(process.argv[2]==='--proof')process.exit((await proof()).length?1:0)
  const bad=await ask(process.argv.slice(2).length?process.argv.slice(2):all);process.exit(bad.length?1:0)
}
