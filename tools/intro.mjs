// The opening film of the game (src/prologo.js plays it): public/intro/. Shots and plan of cuts in tools/intro-shots.js, camera tools/intro-stage.js, finishing
// tools/intro-finish.js, sound tools/intro-sound.mjs. Everything happens in Chrome: the pictures are drawn and finished on the card, encoded by WebCodecs and packed by
// tools/film-mp4.mjs. A finished picture lies on the disk as plain bytes until the film is cut, so that it meets an encoder once only.
//   node tools/intro.mjs still name[@s[,s...]] ...   single finished pictures at these seconds (default: the shot's own `at`), temp/<name>-<s>.jpg
//   node tools/intro.mjs desk <road>                 one page that stays open and takes orders (see below)
//   node tools/intro.mjs take [name ...]             all pictures of these shots (default: all) into temp/<TAKE>/<name>/ (33 MB each in 4K)
//   node tools/intro.mjs cut <out folder>            the film from these pictures and sound.f32 (a trial script, not in this repository): master.mp4, intro-1440.mp4, intro-720.mp4 (SIZES=720 for one)
//   node tools/intro.mjs sheet out.jpg <columns> <tile width> [name@i,j ...]   pictures of a take on one sheet (default: three of every shot; CROP=x,y: a part at 100 %)
//   node tools/intro.mjs flash                      counts flashes (WCAG 2.3.1) in the take as it will be cut: at most three in any second, red at most two
//   With PORT=5183 the game comes from a frozen copy; the modules of the film (tools/intro-*.js) come from this tree all the same.
//   Env: WIDTH=1920 HEIGHT=1080 N=24 (samples a picture) TAKE=final PNG=1 FIRST=intro
import fs from 'node:fs'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
import {stage,prepare,dead,kit} from './film-stage.mjs'
import http from 'node:http'
import crypto from 'node:crypto'
import {shots,cuts,LENGTH,FPS} from './intro-shots.js'
import {mp4} from './film-mp4.mjs'
process.env.FIRST??='intro'
const root=path.resolve(import.meta.dirname,'..'),home=path.join(root,'temp/'),env=(k,v)=>+(process.env[k]??v)
const W=env('WIDTH',1920),H=env('HEIGHT',1080),N=env('N',0),[what='still',...names]=process.argv.slice(2),take=process.env.TAKE||'final'
const say=(...a)=>console.log(new Date().toTimeString().slice(0,8),...a)
const args=['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--force-color-profile=srgb','--mute-audio']
const wanted=!['still','take'].includes(what)?[]:(names.length?names:cuts.map(c=>c.name)).map(n=>{const [name,at]=n.split('@');if(!shots[name])throw Error('no shot '+name);return {name,at:at?.split(',').map(Number)}})
const byRoad=new Map();for(const w of wanted){const r=shots[w.name].road;if(!byRoad.has(r))byRoad.set(r,[]);byRoad.get(r).push(w)}

// What a page of the film gets from here instead of from the server: with PORT the modules of the film (with the copy's own three), the picture of the first card
// once it is made, and a road that a film crew can water: with damp just above 1 its hollows hold 250 times that many more
// millimetres, and nothing else gets wetter (shot.flood).
const cardFile=path.join(home,'card/neve.png')
const props=async(page,port)=>{
  if(process.env.PORT){
    const three=(await (await fetch('http://localhost:'+port+'/src/route.js')).text()).match(/from "([^"]*\/deps\/three\.js[^"]*)"/)?.[1];if(!three)throw Error('no three on port '+port)
    await page.route(/\/tools\/intro-[\w-]+\.js/,r=>{const f=path.join(root,'tools',new URL(r.request().url()).pathname.split('/').pop());return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f,'utf8').replaceAll("from 'three'","from '"+three+"'")})})
  }
  await page.route(/\/invito\/neve-w\.webp/,r=>fs.existsSync(cardFile)?r.fulfill({contentType:'image/png',body:fs.readFileSync(cardFile)}):r.fallback())
  await page.route(/\/src\/surface\.js/,async r=>{
    const a=await r.fetch(),t=await a.text(),b=t.replace('float wet=damp*(1.-inside*.442)','float wet=min(damp,1.)*(1.-inside*.442)').replace('-4.*(1.-damp)','-4.*(1.-min(damp,1.))+250.*max(0.,damp-1.)')
    if(b.length<t.length+30)say('the road has another shader now: no extra water');return r.fulfill({response:a,body:b})
  })
}
const open=async(browser,o)=>{const make=browser.newPage;browser.newPage=async function(...a){const p=await make.apply(this,a);await props(p,o.port);return p};try{return await stage(browser,o)}finally{browser.newPage=make}}
// ---- In the page ----
const begin=async({name,N,v=''})=>{
  const {app}=window,m=await import('/tools/intro-stage.js'+v),{shots}=await import('/tools/intro-shots.js'+v),{Finish}=await import('/tools/intro-finish.js'+v)
  await (await import('/src/carattere.js')).layType()
  if(window.F&&window.Fv!==v){window.F.fin.free?.();window.F=null}
  const f=window.F??=new m.Film(app,Finish);window.Fv=v;f.samples=N||undefined
  film.mute=true
  await f.open(shots[name]);f.now=0
  return {d:Math.round(app.state.d),gain:app.game.optics.u.exposure.value}
}
const clean=async()=>{
  const {app}=window,g=app.game,X=g.crashes;app.ospite=null;delete g.updateCar;delete g.updateTraffic;delete g.mirror;if(Object.getOwnPropertyDescriptor(g.u.damp,'value').get)Object.defineProperty(g.u.damp,'value',{configurable:true,enumerable:true,writable:true,value:1})
  if(Object.getOwnPropertyDescriptor(g.rig.local,'gap')?.get)Object.defineProperty(g.rig.local,'gap',{configurable:true,enumerable:true,writable:true,value:0})
  if(app.state.competing||app.state.racing)app.restart(app.state.d,'drive') // (while a race runs nobody changes the car)
  for(const o of [X?.scintille,X?.vetri])if(o&&Object.getOwnPropertyDescriptor(o,'share')?.get){delete o.share;o.share=1}
  ;(await import('/tools/crash-scene.js')).cut(app);app.state.trafficEnabled=false
}
const one=async({at,png})=>{
  const f=window.F,wait=ms=>new Promise(r=>reel.later(r,ms)),back=Math.max(0,Math.round(at*f.fps)/f.fps)
  // Up to half a second before it without drawing, then a few pictures, so that leaves, spray and doors are under way.
  const from=Math.max(f.now,back-.34);if(from>f.now){f.skip(f.now,from);f.now=from}
  const n=f.N;f.N=2
  while(f.now<back-1e-4){f.picture(f.now);f.now+=1/f.fps;await wait(0)}
  f.N=n;f.picture(f.now);f.now+=1/f.fps
  const c=f.r.domElement,b=await new Promise(r=>c.toBlob(r,png?'image/png':'image/jpeg',.93)),u=new Uint8Array(await b.arrayBuffer())
  window.reel.out=u;return u.length
}
if(what==='still'){
  fs.mkdirSync(path.join(home,'still'),{recursive:true})
  for(const [road,list] of byRoad){
    const free=await gpu('shared'),PORT=await port(),browser=await chrome({args}),errors=[]
    try{
      const page=await open(browser,{road,port:PORT,width:W,height:H,errors});say(road,'is open')
      for(const {name,at} of list){
        const t0=Date.now(),shot=shots[name],clip={settle:1500,...shot.clip}
        try{
          await page.evaluate(clean);await page.evaluate(prepare,{clip});const o=await page.evaluate(begin,{name,N});say(name,'stands at',o.d,'after',((Date.now()-t0)/1e3).toFixed(0),'s')
          for(const t of at??[shot.at??shot.len/2]){
            const n=await page.evaluate(one,{at:t,png:!!process.env.PNG}),file=path.join(home,'still',`${name}-${t}.${process.env.PNG?'png':'jpg'}`);let all=[]
            for(let i=0;i<n;i+=24e6)all.push(Buffer.from(await page.evaluate(([a,b])=>reel.piece(a,b),[i,Math.min(n,i+24e6)]),'base64'))
            fs.writeFileSync(file,Buffer.concat(all));say(path.relative(root,file),((Date.now()-t0)/1e3).toFixed(0)+' s')
          }
          const e=await page.evaluate(()=>{film.stop();return film.errors.splice(0)});if(e.length)say(name,'ERRORS',[...new Set(e)].slice(0,3).join(' | '))
        }catch(e){say(name,'FAILED',String(e.stack||e).slice(0,700));if(await dead(page))throw Error('the page lost its picture');await page.evaluate(()=>window.film.stop()).catch(()=>{})}
      }
    }catch(e){say(road,'FAILED',String(e.stack||e).slice(0,500));process.exitCode=1}
    finally{await browser.close();free()}
    if(errors.length)say(road,'ERRORS',[...new Set(errors)].slice(0,6).join(' | '))
  }
}
// ---- All pictures of a shot ----
// A small receiver on this computer only: the page sends each picture as it stands, the cut asks for them again. Both go over a socket: a picture of 33 MB takes
// 0.3 s there; as the body of a request it took 3 to 7 (it wanders through the browser in pieces of 64 kB). A message is 64 bytes of name and the picture.
const store=path.join(home,'take',take)
const post=()=>new Promise(done=>{
  const server=http.createServer((q,a)=>{
    a.setHeader('Access-Control-Allow-Origin','*');a.setHeader('Access-Control-Allow-Private-Network','true')
    if(q.method==='OPTIONS'){a.setHeader('Access-Control-Allow-Headers','*');return a.end()}
    const file=path.join(store,...q.url.slice(1).split('/').map(x=>x.replace(/[^\w.-]/g,'')))
    if(q.method==='POST'){fs.mkdirSync(path.dirname(file),{recursive:true});const w=fs.createWriteStream(file+'.part');q.pipe(w);w.on('finish',()=>{fs.renameSync(file+'.part',file);a.end('ok')});return}
    if(!fs.existsSync(file)){a.statusCode=404;return a.end()}
    a.setHeader('Content-Length',fs.statSync(file).size);fs.createReadStream(file).pipe(a)
  })
  server.on('upgrade',(q,sock)=>{
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(q.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');sock.setNoDelay(true);sock.on('error',()=>{})
    const at=n=>path.join(store,...n.split('/').map(x=>x.replace(/[^\w.-]/g,''))),head=(kind,n)=>{if(n<126)return Buffer.from([128|kind,n]);const h=Buffer.alloc(10);h[0]=128|kind;h[1]=127;h.writeBigUInt64BE(BigInt(n),2);return h},text=s=>{const b=Buffer.from(s);sock.write(Buffer.concat([head(1,b.length),b]))}
    let have=[],size=0,parts=[],kind=0,line=Promise.resolve()
    const message=(kind,parts)=>{
      if(kind===1){const name=Buffer.concat(parts).toString();line=line.then(async()=>{try{const b=await fs.promises.readFile(at(name));sock.write(head(2,b.length));if(!sock.write(b))await new Promise(r=>sock.once('drain',r))}catch{text('missing '+name)}});return}
      const all=parts[0].length>=64?parts:[Buffer.concat(parts)],name=all[0].subarray(0,64).toString().replace(/\0+$/,''),file=at(name),body=[all[0].subarray(64),...all.slice(1)];fs.mkdirSync(path.dirname(file),{recursive:true})
      fs.promises.open(file+'.part','w').then(async h=>{try{for(let i=0;i<body.length;i+=512)await h.writev(body.slice(i,i+512))}finally{await h.close()}await fs.promises.rename(file+'.part',file);text('ok '+name)}).catch(e=>text('failed '+name+' '+e.message))
    }
    sock.on('data',d=>{
      have.push(d);size+=d.length
      for(;;){
        if(size<14&&size<6)return;if(have[0].length<14&&have.length>1)have=[Buffer.concat(have)];const h=have[0];let n=h[1]&127,o=2;if(n===126){if(size<8)return;n=h.readUInt16BE(2);o=4}else if(n===127){if(size<14)return;n=Number(h.readBigUInt64BE(2));o=10}
        const all=o+4+n;if(size<all)return;const b=have.length===1?have[0]:Buffer.concat(have);have=b.length>all?[b.subarray(all)]:[];size-=all
        const op=b[0]&15,mask=b.subarray(o,o+4),body=b.subarray(o+4,all);if(op===8){sock.end();return}if(op>8)continue
        let i=0;while(i<n&&(body.byteOffset+i&3)){body[i]^=mask[i&3];i++}
        const from=i,m=(mask[from&3]|mask[from+1&3]<<8|mask[from+2&3]<<16|mask[from+3&3]<<24)>>>0,w=new Uint32Array(body.buffer,body.byteOffset+from,n-from>>2);for(let j=0;j<w.length;j++)w[j]^=m;for(i=from+w.length*4;i<n;i++)body[i]^=mask[i&3]
        if(op)kind=op;parts.push(body);if(b[0]&128){message(kind,parts);parts=[]}
        if(!size)return
      }
    })
  })
  server.listen(0,'127.0.0.1',()=>done({server,url:'http://127.0.0.1:'+server.address().port}))
})
// In the page: wire.put(name,bytes) and wire.get(name); bytes carry 64 free ones in front for the name.
const wire=async url=>{
  if(window.wire?.url===url&&window.wire.ws.readyState===1)return
  const ws=new WebSocket(url.replace('http','ws')),wait=new Map(),asked=[],fail=e=>{for(const [,o] of wait)o[1](e);wait.clear();for(const o of asked.splice(0))o[1](e)};ws.binaryType='arraybuffer';await new Promise((y,n)=>{ws.onopen=y;ws.onerror=()=>n(Error('no line to the disk'))})
  ws.onclose=()=>fail(Error('the line to the disk is closed'))
  ws.onmessage=({data})=>{if(typeof data!=='string'){asked.shift()?.[0](data);return}const [word,name]=data.split(' ');if(word==='missing')asked.shift()?.[1](Error(data));else{const o=wait.get(name);wait.delete(name);o?.[word==='ok'?0:1](word==='ok'?name:Error(data))}}
  window.wire={url,ws,put:(name,bytes)=>new Promise((y,n)=>{bytes.fill(0,0,64);for(let i=0;i<name.length;i++)bytes[i]=name.charCodeAt(i);wait.set(name,[y,n]);ws.send(bytes)}),get:name=>new Promise((y,n)=>{asked.push([y,n]);ws.send(name)})}
}
const some=async({name,from,n})=>{
  const f=window.F,gl=f.r.getContext(),W=f.r.domElement.width,H=f.r.domElement.height,all=window.bytes?.length===W*H*4+64?window.bytes:window.bytes=new Uint8Array(W*H*4+64),b=all.subarray(64),t0=performance.now(),way=[]
  f.fin.plate=true
  for(let i=from;i<from+n;i++){
    f.picture(i/f.fps);f.r.setRenderTarget(null);gl.pixelStorei(gl.PACK_ALIGNMENT,4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,b)
    // (two pictures may be on their way while the next one is drawn)
    way.push(window.wire.put(name+'/'+String(i).padStart(4,'0'),all));if(way.length>2)await way.shift();else await new Promise(r=>reel.later(r,0))
  }
  await Promise.all(way)
  return Math.round((performance.now()-t0)/n)
}
// One shot, all its pictures or those from a to b (what lies before them is driven without drawing, but for a few).
const shoot=async({page,name,url,N,settle=3500,frames,into=store})=>{
  const {shots,cuts}=await import('./intro-shots.js?v='+Date.now()),shot=shots[name],n=cuts.find(c=>c.name===name)?.n??Math.round(shot.len*FPS),[a,b]=frames??[0,n],t0=Date.now()
  if(!frames)fs.rmSync(path.join(into,name),{recursive:true,force:true});fs.mkdirSync(path.join(into,name),{recursive:true})
  await page.evaluate(wire,url);await page.evaluate(clean);await page.evaluate(prepare,{clip:{settle,...shot.clip}});const o=await page.evaluate(begin,{name,N,v:'?v='+Date.now()});let ms=0
  const size=await page.evaluate(({a})=>{const f=window.F,k=Math.max(0,a-8);f.skip(0,k/f.fps);const n=f.N;f.N=2;for(let i=k;i<a;i++)f.picture(i/f.fps);f.N=n;return {W:f.r.domElement.width,H:f.r.domElement.height,N:n}},{a})
  fs.writeFileSync(path.join(into,name,'size.json'),JSON.stringify({W:size.W,H:size.H,n}));const t1=Date.now();for(let i=a;i<b;i+=6){ms=await page.evaluate(some,{name,from:i,n:Math.min(6,b-i)});if(fs.existsSync(path.join(home,'stop')))throw Error('stopped')}
  const e=await page.evaluate(()=>{film.stop();return film.errors.splice(0)})
  return name+' '+(b-a)+' pictures '+size.W+'x'+size.H+' of '+size.N+' samples, '+((t1-t0)/1e3).toFixed(0)+' s before, '+((Date.now()-t1)/(b-a)).toFixed(0)+' ms each'+(e.length?' ERRORS '+[...new Set(e)].slice(0,3).join(' | '):'')
}
// ---- The desk: one page of a road stays open and takes orders, so that a change of a shot is seen after seconds ----
//   node tools/intro.mjs desk ny73                 (another road: the order {"road":"ny218"} goes there; {"quit":1} ends it, as do 12 minutes without an order)
//   orders: temp/<any>.json {name:'a@1,2 b@.5',N,png,road,js,size:[w,h],take:'a b',frames:[from,to],fins:[{...}],keep:'card/neve.png'}; the answer: the same name with .txt
if(what==='desk'){
  const box=path.join(home,process.env.DESK||'desk');fs.mkdirSync(box,{recursive:true});fs.mkdirSync(path.join(home,'still'),{recursive:true})
  let road=process.argv[3],last=Date.now(),quit=false
  // One turn for all roads: a change of road keeps the place on the card. (Its lock is kept fresh, or after 15 minutes others would count this page as gone.)
  const free=await gpu('shared'),lock=path.join(root,'temp/gpu/shared-'+process.pid),fresh=setInterval(()=>{try{if(fs.existsSync(lock)){const t=Date.now()/1e3-240;fs.utimesSync(lock,t,t)}}catch{}},5*60e3);fresh.unref()
  while(!quit){
    const PORT=await port(),browser=await chrome({args}),errors=[],mine=road
    try{
      const page=await open(browser,{road,port:PORT,width:W,height:H,errors});say(road,'is open');last=Date.now()
      while(!quit&&road===mine){
        const f=fs.readdirSync(box).filter(f=>f.endsWith('.json')).sort()[0]
        if(!f){if(Date.now()-last>12*60e3)quit=true;await new Promise(r=>setTimeout(r,250));continue}
        const file=path.join(box,f),answer=file.replace('.json','.txt'),lines=[];let o;try{o=JSON.parse(fs.readFileSync(file,'utf8'))}catch{await new Promise(r=>setTimeout(r,400));try{o=JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){fs.rmSync(file);fs.writeFileSync(answer,'FAILED '+e.message);continue}} // (it may still be on its way to the disk)
        if(o.quit){fs.rmSync(file);quit=true;break}
        const list=o.name?String(o.name).split(' ').map(n=>{const [name,at]=n.split('@');return {name,at:at?.split(',').map(Number)}}):[],first=list[0]?.name??o.take?.split(' ')[0],next=o.road??(first&&(await import('./intro-shots.js?v='+Date.now())).shots[first]?.road)
        if(next&&next!==road){road=next;break}
        last=Date.now();fs.rmSync(file)
        try{
          const all=(await import('./intro-shots.js?v='+Date.now())).shots
          if(o.js)lines.push(JSON.stringify(await page.evaluate(js=>new Function('app','return (async()=>{'+js+'})()')(window.app),o.js)))
          if(o.size)await page.setViewportSize({width:o.size[0],height:o.size[1]}).then(()=>page.evaluate(()=>new Promise(r=>reel.later(r,1500))))
          if(o.take){const {server,url}=await post();try{for(const name of o.take.split(' ')){lines.push(await shoot({page,name,url,N:o.N??N,frames:o.frames,settle:o.settle}));fs.writeFileSync(answer.replace('.txt','.part'),lines.join('\n'));last=Date.now()}}finally{server.close()}}
          for(const {name,at} of list){
            const shot=all[name],t0=Date.now(),clip={settle:o.settle??900,...shot.clip}
            await page.evaluate(clean);const p=await page.evaluate(prepare,{clip}),b=await page.evaluate(begin,{name,N:o.N??N,v:'?v='+Date.now()})
            for(const t of at??[shot.at??shot.len/2]){
              const n=await page.evaluate(one,{at:t,png:!!o.png}),to=path.join(home,'still',`${name}-${t}.${o.png?'png':'jpg'}`),part=[]
              for(let i=0;i<n;i+=24e6)part.push(Buffer.from(await page.evaluate(([a,b])=>reel.piece(a,b),[i,Math.min(n,i+24e6)]),'base64'))
              fs.writeFileSync(to,Buffer.concat(part));if(o.keep){fs.mkdirSync(path.dirname(path.join(home,o.keep)),{recursive:true});fs.copyFileSync(to,path.join(home,o.keep))}lines.push(`${name}@${t} d=${p.d} ${((Date.now()-t0)/1e3).toFixed(1)} s`)
              for(const [j,fin] of (o.fins??[]).entries()){
                const b=await page.evaluate(async({t,fin})=>{const f=window.F,own=f.shot.fin,at=Math.round(t*f.fps)/f.fps;f.shot.fin=u=>({...(typeof own==='function'?own(u,f):own),...fin});f.finish(at);f.shot.fin=own;const c=f.r.domElement,b=await new Promise(r=>c.toBlob(r,'image/jpeg',.93));return reel.b64(new Uint8Array(await b.arrayBuffer()))},{t,fin})
                fs.writeFileSync(path.join(home,'still',`${name}-${t}-f${j}.jpg`),Buffer.from(b,'base64'));lines.push(`${name}-${t}-f${j}@`)
              }
            }
            const e=await page.evaluate(()=>{film.stop();return film.errors.splice(0)});if(e.length)lines.push('ERRORS '+[...new Set(e)].slice(0,3).join(' | '))
          }
        }catch(e){lines.push('FAILED '+String(e.stack||e).slice(0,1200));await page.evaluate(()=>window.film.stop()).catch(()=>{});if(await dead(page)){lines.push('page lost');fs.writeFileSync(answer,lines.join('\n'));break}}
        if(errors.length)lines.push('PAGE '+[...new Set(errors.splice(0))].slice(0,5).join(' | ').slice(0,1500))
        fs.writeFileSync(answer,lines.join('\n'));last=Date.now()
      }
    }catch(e){say(road,'FAILED',String(e.stack||e).slice(0,500))}
    finally{await browser.close()}
  }
  free()
}
if(what==='take'){
  const {server,url}=await post(),frames=process.env.FRAMES?.split('-').map(Number)
  const whole=name=>{const d=path.join(store,name),n=cuts.find(c=>c.name===name)?.n;try{return fs.existsSync(path.join(d,'size.json'))&&fs.readdirSync(d).filter(f=>/^\d+$/.test(f)).length>=n}catch{return false}}
  for(const [road,all] of byRoad){
    const list=process.env.RESUME?all.filter(x=>!whole(x.name)):all;if(!list.length)continue
    const free=await gpu('shared'),lock=path.join(root,'temp/gpu/shared-'+process.pid),fresh=setInterval(()=>{try{if(fs.existsSync(lock)){const t=Date.now()/1e3-240;fs.utimesSync(lock,t,t)}}catch{}},5*60e3),PORT=await port(),browser=await chrome({args}),errors=[]
    try{
      let page=await open(browser,{road,port:PORT,width:W,height:H,errors});say(road,'is open')
      for(const {name} of list)for(let again=0;again<2;again++)try{say(await shoot({page,name,url,N,frames}));break}catch(e){
        say(name,'FAILED',String(e.stack||e).slice(0,700));if(/stopped/.test(e))throw e
        if(await dead(page)){await page.close().catch(()=>{});page=await open(browser,{road,port:PORT,width:W,height:H,errors})}else await page.evaluate(()=>window.film.stop()).catch(()=>{})
      }
    }catch(e){say(road,'FAILED',String(e.stack||e).slice(0,500));process.exitCode=1}
    finally{clearInterval(fresh);await browser.close();free()}
    if(errors.length)say(road,'ERRORS',[...new Set(errors)].slice(0,6).join(' | '))
  }
  server.close()
}
// ---- The cut: every picture once through each encoder, with its grain; the sound; the files ----
const press=async({cuts,url,sizes,fps,W,H,first=0})=>{
  const c=new OffscreenCanvas(4,4),gl=c.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true}),sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x},p=gl.createProgram()
  gl.attachShader(p,sh(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}'))
  gl.attachShader(p,sh(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;uniform sampler2D map;uniform vec2 size,own;uniform float grain,frame,scale,fade;out vec4 o;
    vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}vec3 enc(vec3 c){c=max(c,vec3(0.));return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
    float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float bell(vec2 p){return h21(p)+h21(p+17.13)+h21(p+41.7)+h21(p+73.9)-2.;}
    float grainAt(vec2 p){p/=scale;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 s=vec2(mod(frame,97.)*13.37,mod(frame,89.)*7.91);return mix(mix(bell(i+s),bell(i+s+vec2(1.,0.)),f.x),mix(bell(i+s+vec2(0.,1.)),bell(i+s+vec2(1.,1.)),f.x),f.y);}
    float lz(float x){x=abs(x);if(x<1e-4)return 1.;if(x>=2.)return 0.;float a=3.14159265*x;return 2.*sin(a)*sin(a*.5)/(a*a);}
    void main(){vec2 at=gl_FragCoord.xy;vec3 c;
      if(size==own)c=texelFetch(map,ivec2(at),0).rgb;
      else{float k=own.y/size.y;vec2 q=at*k-.5,b=floor(q);vec3 s=vec3(0.);float w=0.;int R=int(ceil(2.*k));for(int y=-R+1;y<=R;y++)for(int x=-R+1;x<=R;x++){vec2 j=b+vec2(float(x),float(y));float g=lz((j.x-q.x)/k)*lz((j.y-q.y)/k);if(g==0.)continue;s+=lin(texelFetch(map,ivec2(clamp(j,vec2(0.),own-1.)),0).rgb)*g;w+=g;}c=enc(s/w);}
      float l=dot(c,vec3(.2126,.7152,.0722)),a=grain*(.28+1.25*sqrt(l)*(1.-l)*1.35);
      c+=a*(vec3(grainAt(at))*.8+.32*vec3(grainAt(at+211.),grainAt(at+517.),grainAt(at+809.)));o=vec4(clamp(c*fade,0.,1.),1.);}`))
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p)
  const U=n=>gl.getUniformLocation(p,n),tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
  const outs=[];for(const z of sizes){
    const chunks=[],setup={codec:z.codec,width:z.w,height:z.h,bitrate:z.mbit*1e6,framerate:fps,hardwareAcceleration:'prefer-hardware',latencyMode:'quality',bitrateMode:'variable',avc:{format:'avc'}},o={z,chunks,n:0,config:null,failed:null}
    if(!(await VideoEncoder.isConfigSupported(setup)).supported)setup.hardwareAcceleration='no-preference';if(!(await VideoEncoder.isConfigSupported(setup)).supported)throw Error('no encoder for '+z.name)
    o.enc=new VideoEncoder({output:(k,m)=>{const d=m?.decoderConfig;if(d?.description&&!o.config)o.config={avcC:reel.b64(new Uint8Array(d.description.buffer??d.description)),color:d.colorSpace?.toJSON?.()??null};const b=new Uint8Array(k.byteLength);k.copyTo(b);chunks.push({b,key:k.type==='key'})},error:e=>o.failed=e});o.enc.configure(setup);o.setup=setup;outs.push(o)
  }
  const poster=[];let n=0,starts=new Set();for(const k of cuts){starts.add(n);n+=k.n}
  n=0
  for(const k of cuts){
    let next=null;const J=i=>Math.min(i<k.hold?0:i,k.have-1),get=i=>window.wire.get(k.name+'/'+String(i).padStart(4,'0'))
    for(let i=0;i<k.n;i++){
      const data=new Uint8Array(await (next??get(J(i))));next=i+1<k.n?get(J(i+1)):null
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
      for(const o of outs){
        const {w,h}=o.z;if(c.width!==w||c.height!==h){c.width=w;c.height=h}gl.viewport(0,0,w,h);gl.uniform2f(U('size'),w,h);gl.uniform2f(U('own'),W,H);gl.uniform1f(U('grain'),k.grain*o.z.grain*(k.calm?1-Math.min(1,Math.max(0,(i-k.calm[0])/(k.calm[1]-k.calm[0]))):1));gl.uniform1f(U('frame'),first+n);gl.uniform1f(U('scale'),Math.max(1,.85*h/1080));gl.uniform1f(U('fade'),1);gl.drawArrays(gl.TRIANGLES,0,3)
        if(o.z.poster===n){const b=await c.convertToBlob({type:'image/webp',quality:.8});poster.push(reel.b64(new Uint8Array(await b.arrayBuffer())))}
        const f=new VideoFrame(c,{timestamp:Math.round(n*1e6/fps),duration:Math.round(1e6/fps)});o.enc.encode(f,{keyFrame:n%(fps*2)===0||starts.has(n)});f.close();while(o.enc.encodeQueueSize>4&&!o.failed)await new Promise(r=>setTimeout(r,2));if(o.failed)throw o.failed
      }
      n++
    }
  }
  window.done=[];for(const o of outs){await o.enc.flush();o.enc.close();const size=o.chunks.reduce((a,c)=>a+c.b.length,0),all=new Uint8Array(size);let q=0;for(const x of o.chunks){all.set(x.b,q);q+=x.b.length}window.done.push(all);o.report={name:o.z.name,w:o.z.w,h:o.z.h,bytes:size,sizes:o.chunks.map(x=>x.b.length),keys:o.chunks.map(x=>x.key?1:0),config:o.config,by:o.setup.hardwareAcceleration}}
  return {files:outs.map(o=>o.report),poster}
}
const aac=async({url})=>{
  const all=new Float32Array(await (await fetch(url+'/sound')).arrayBuffer()),n=all.length>>1,rate=48000,chunks=[];let asc=null
  const enc=new AudioEncoder({output:(c,m)=>{const d=m?.decoderConfig?.description;if(d&&!asc)asc=[...new Uint8Array(d.buffer??d)];const b=new Uint8Array(c.byteLength);c.copyTo(b);chunks.push(b)},error:e=>{throw e}})
  enc.configure({codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate:192000})
  for(let i=0;i<n;i+=8192){const k=Math.min(8192,n-i),d=new Float32Array(k*2);d.set(all.subarray(i,i+k),0);d.set(all.subarray(n+i,n+i+k),k);const a=new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:k,numberOfChannels:2,timestamp:Math.round(i*1e6/rate),data:d});enc.encode(a);a.close()}
  await enc.flush();return {asc,rate,frames:chunks.map(c=>reel.b64(c))}
}
const plan=(size,only)=>{const big=size.H;return [{name:'master',w:size.W,h:size.H,mbit:big>1500?220:big>1000?60:24,grain:1,codec:'avc1.640034'},{name:'intro-1440',w:2560,h:1440,mbit:env('MBIT1440',8.25),grain:.6,codec:'avc1.640033'},{name:'intro-720',w:1280,h:720,mbit:env('MBIT720',1.85),grain:.42,codec:'avc1.64001f'}].filter(z=>z.h<=big&&(!only||only.split(',').includes(String(z.h))))}
// ---- The cut in pieces: every shot goes through the encoders as soon as its last picture lies there, and again if it was taken anew. It begins with a key picture
// anyway, so the pieces only have to be laid one after the other (join, without a browser: a second). Ends when all are there, or with temp/ ----
const seg=path.join(home,'seg',take),lying=name=>{const d=path.join(store,name),c=cuts.find(c=>c.name===name);try{const z=JSON.parse(fs.readFileSync(path.join(d,'size.json'),'utf8')),l=fs.readdirSync(d).filter(f=>/^\d+$/.test(f)),need=c.hold?z.n:c.n;if(l.length<Math.min(need,z.n))return null;return {...z,at:Math.max(...l.map(f=>fs.statSync(path.join(d,f)).mtimeMs))}}catch{return null}}
if(what==='roll'){
  fs.mkdirSync(seg,{recursive:true});const end=path.join(seg,'end');fs.rmSync(end,{force:true})
  const {server,url}=await post(),free=await gpu('shared'),PORT=await port(),browser=await chrome({args}),lock=path.join(root,'temp/gpu/shared-'+process.pid),fresh=setInterval(()=>{try{if(fs.existsSync(lock)){const t=Date.now()/1e3-240;fs.utimesSync(lock,t,t)}}catch{}},5*60e3)
  try{
    const page=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});await page.goto(`http://localhost:${PORT}/tools/still.js`);await page.evaluate(kit);await page.evaluate(wire,url);say('the cutting table stands')
    let heard=0
    for(;;){
      const sound=path.join(home,'sound.f32'),now=fs.statSync(sound).mtimeMs
      if(now!==heard){fs.mkdirSync(store,{recursive:true});fs.copyFileSync(sound,path.join(store,'sound'));fs.writeFileSync(path.join(seg,'sound.json'),JSON.stringify(await page.evaluate(aac,{url})));heard=now;say('sound')}
      let open=0,did=0
      for(const c of cuts){
        const z=lying(c.name),done=path.join(seg,c.name+'.json');if(!z){open++;continue}
        let was=null;try{was=JSON.parse(fs.readFileSync(done,'utf8'))}catch{}
        if(was&&was.at===z.at&&was.n===c.n)continue
        if(Date.now()-z.at<12e3){open++;continue}
        const t0=Date.now(),r=await page.evaluate(press,{cuts:[{name:c.name,n:c.n,have:z.n,grain:.045,calm:shots[c.name].plate?[80,94]:null,hold:c.hold??0}],url,sizes:plan(z,process.env.SIZES),fps:FPS,W:z.W,H:z.H,first:c.from??0})
        for(const [i,f] of r.files.entries()){
          const part=[];for(let p=0;p<f.bytes;p+=24e6)part.push(Buffer.from(await page.evaluate(([i,a,b])=>reel.b64(window.done[i].subarray(a,b)),[i,p,Math.min(f.bytes,p+24e6)]),'base64'))
          fs.writeFileSync(path.join(seg,c.name+'-'+f.name+'.264'),Buffer.concat(part))
        }
        fs.writeFileSync(done,JSON.stringify({n:c.n,at:z.at,W:z.W,H:z.H,files:r.files}));did++
        say(c.name,c.n+' pictures in',((Date.now()-t0)/1e3).toFixed(0)+' s:',r.files.map(f=>f.name+' '+(f.bytes*8*FPS/c.n/1e6).toFixed(1)+' Mbit/s').join(', '))
      }
      if(!open&&!did||fs.existsSync(end))break
      if(!did)await new Promise(r=>setTimeout(r,2500))
    }
    say('all pieces lie there')
  }finally{clearInterval(fresh);await browser.close();free();server.close()}
}
if(what==='join'){
  const out=path.resolve(names[0]??path.join(home,take)),s=JSON.parse(fs.readFileSync(path.join(seg,'sound.json'),'utf8')),audio={asc:s.asc,rate:s.rate,frames:s.frames.map(f=>Buffer.from(f,'base64'))},all=[];fs.mkdirSync(out,{recursive:true})
  for(const c of cuts){try{const p=JSON.parse(fs.readFileSync(path.join(seg,c.name+'.json'),'utf8')),z=lying(c.name);if(p.n!==c.n||z&&z.at!==p.at)say('NOT FRESH',c.name);all.push([c.name,p])}catch{say('MISSING',c.name)}}
  for(const kind of all[0][1].files.map(f=>f.name)){
    const list=all.map(([name,p])=>({name,f:p.files.find(f=>f.name===kind)})),one=list[0].f;for(const {name,f} of list)if(f.config.avcC!==one.config.avcC)say('ANOTHER HEAD',kind,name,f.config.avcC,one.config.avcC)
    const file=path.join(out,kind+'.mp4');fs.writeFileSync(file,mp4({video:{data:Buffer.concat(list.map(x=>fs.readFileSync(path.join(seg,x.name+'-'+kind+'.264')))),sizes:list.flatMap(x=>x.f.sizes),keys:list.flatMap(x=>x.f.keys),avcC:Buffer.from(one.config.avcC,'base64'),color:one.config.color},audio,W:one.w,H:one.h,fps:FPS}))
    say(path.relative(root,file),one.w+'x'+one.h,(fs.statSync(file).size/1e6).toFixed(1)+' MB',list.reduce((n,x)=>n+x.f.sizes.length,0)+' pictures',one.by,JSON.stringify(one.config.color))
  }
}
if(what==='cut'){
  const out=path.resolve(names[0]??path.join(home,take)),{server,url}=await post(),list=[];fs.mkdirSync(out,{recursive:true})
  let size=null;for(const c of cuts){const f=path.join(store,c.name,'size.json');if(!fs.existsSync(f)){say('missing',c.name);continue}const o=JSON.parse(fs.readFileSync(f,'utf8'));size??=o;if(o.H!==size.H)throw Error(c.name+' has another size');list.push({name:c.name,n:c.n,have:o.n,grain:.045,calm:shots[c.name].plate?[80,94]:null,hold:c.hold??0})} // (calm: the grain goes while the picture becomes the card)
  fs.copyFileSync(path.join(home,'sound.f32'),path.join(store,'sound'))
  const big=size.H,sizes=[{name:'master',w:size.W,h:size.H,mbit:big>1500?220:big>1000?60:24,grain:1,codec:'avc1.640034'},{name:'intro-1440',w:2560,h:1440,mbit:env('MBIT1440',8.25),grain:.6,codec:'avc1.640033',poster:env('POSTER',6)},{name:'intro-720',w:1280,h:720,mbit:env('MBIT720',1.85),grain:.42,codec:'avc1.64001f'}].filter(z=>z.h<=big&&(!process.env.SIZES||process.env.SIZES.split(',').includes(String(z.h))))
  const free=await gpu(process.env.QUEUE||(size.H<1000?'small':'shared')),PORT=await port(),browser=await chrome({args}),t0=Date.now()
  try{
    const page=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});await page.goto(`http://localhost:${PORT}/tools/still.js`);await page.evaluate(kit);await page.evaluate(wire,url)
    const audio=await page.evaluate(aac,{url}),a={asc:audio.asc,rate:audio.rate,frames:audio.frames.map(f=>Buffer.from(f,'base64'))}
    const r=await page.evaluate(press,{cuts:list,url,sizes,fps:FPS,W:size.W,H:size.H})
    for(const [i,f] of r.files.entries()){
      const part=[];for(let p=0;p<f.bytes;p+=24e6)part.push(Buffer.from(await page.evaluate(([i,a,b])=>reel.b64(window.done[i].subarray(a,b)),[i,p,Math.min(f.bytes,p+24e6)]),'base64'))
      const file=path.join(out,f.name+'.mp4');fs.writeFileSync(file,mp4({video:{data:Buffer.concat(part),sizes:f.sizes,keys:f.keys,avcC:Buffer.from(f.config.avcC,'base64'),color:f.config.color},audio:a,W:f.w,H:f.h,fps:FPS}))
      say(path.relative(root,file),f.w+'x'+f.h,(fs.statSync(file).size/1e6).toFixed(1)+' MB',f.sizes.length+' pictures',f.by,JSON.stringify(f.config.color))
    }
    if(r.poster[0])fs.writeFileSync(path.join(out,'intro.webp'),Buffer.from(r.poster[0],'base64'))
    say('cut in',((Date.now()-t0)/1e3).toFixed(0),'s')
  }finally{await browser.close();free();server.close()}
}
// ---- To look at: pictures of a take on one sheet, and the count of flashes ----
const raw=(name,i)=>{const d=path.join(store,name),f=path.join(d,String(i).padStart(4,'0'));if(!fs.existsSync(f))return null;const z=JSON.parse(fs.readFileSync(path.join(d,'size.json'),'utf8'));return {W:z.W,H:z.H,b:fs.readFileSync(f)}}
if(what==='sheet'){
  const [out,cols,tile,...items]=names,T=+tile,C=+cols,crop=process.env.CROP?.split(',').map(Number),list=(items.length?items:cuts.map(c=>c.name+'@'+[.12,.5,.88].map(k=>Math.floor(c.n*k)))).flatMap(x=>{const [n,at]=x.split('@');return at.split(',').map(i=>({name:n,i:+i}))})
  const first=list.map(o=>raw(o.name,o.i)).find(Boolean);if(!first)throw Error('no pictures in '+store)
  const h=Math.round(T*(crop?9/16:first.H/first.W)),SW=C*T,SH=Math.ceil(list.length/C)*h,sheet=Buffer.alloc(SW*SH*4,20),labels=[]
  list.forEach((o,q)=>{
    const p=raw(o.name,o.i),X=q%C*T,Y=Math.floor(q/C)*h;labels.push([X,Y,o.name+' '+o.i+'  '+(o.i/FPS).toFixed(2)+' s']);if(!p)return
    // (a taken picture lies there with its lowest line first)
    const k=crop?1:p.W/T,x0=crop?Math.max(0,Math.min(p.W-T,Math.round(crop[0]*p.W-T/2))):0,y0=crop?Math.max(0,Math.min(p.H-h,Math.round(crop[1]*p.H-h/2))):0,n=Math.max(1,Math.floor(k))
    for(let y=0;y<h;y++)for(let x=0;x<T;x++){let r=0,g=0,b=0;const sx=Math.min(p.W-n,Math.floor(x*k)+x0),sy=Math.min(p.H-n,Math.floor(y*k)+y0);for(let j=0;j<n;j++){let i=((p.H-1-sy-j)*p.W+sx)*4;for(let m=0;m<n;m++,i+=4){r+=p.b[i];g+=p.b[i+1];b+=p.b[i+2]}}const e=((Y+y)*SW+X+x)*4,d=n*n;sheet[e]=r/d;sheet[e+1]=g/d;sheet[e+2]=b/d;sheet[e+3]=255}
  })
  const server=http.createServer((q,a)=>{a.setHeader('Access-Control-Allow-Origin','*');a.setHeader('Access-Control-Allow-Private-Network','true');a.end(sheet)});await new Promise(r=>server.listen(0,'127.0.0.1',r))
  const free=await gpu('small'),browser=await chrome({args:['--force-color-profile=srgb']})
  try{
    const page=await browser.newPage();await page.goto('http://localhost:'+(await port())+'/tools/still.js')
    fs.writeFileSync(path.resolve(out),Buffer.from(await page.evaluate(async({url,W,H,labels})=>{
      const d=new Uint8ClampedArray(await (await fetch(url)).arrayBuffer()),c=new OffscreenCanvas(W,H),x=c.getContext('2d');x.putImageData(new ImageData(d,W,H),0,0);x.font='600 13px sans-serif';for(const [X,Y,t] of labels){x.fillStyle='#000a';x.fillRect(X,Y,x.measureText(t).width+8,17);x.fillStyle='#fff';x.fillText(t,X+4,Y+13)}
      const u=new Uint8Array(await (await c.convertToBlob({type:'image/jpeg',quality:.9})).arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)
    },{url:'http://127.0.0.1:'+server.address().port,W:SW,H:SH,labels}),'base64'));say(out)
  }finally{await browser.close();free();server.close()}
}
if(what==='flash'){
  // Cells of a twentieth of the width; a field is four by four of them (less than a quarter of what the rule calls a field of ten degrees counts as nothing).
  const gx=20,gy=12,lin=Float32Array.from({length:256},(_,i)=>{const c=i/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}),L=[],Rd=[],where=[]
  for(const c of cuts)for(let i=0;i<c.n;i++){
    const p=raw(c.name,i<c.hold?0:i);if(!p){L.push(L.at(-1)??new Float32Array(gx*gy));Rd.push(Rd.at(-1)??new Float32Array(gx*gy));where.push(c.name+' '+i+' missing');continue}
    const l=new Float32Array(gx*gy),r=new Float32Array(gx*gy),n=new Float32Array(gx*gy),st=Math.max(2,Math.round(p.W/320))
    for(let y=0;y<p.H;y+=st)for(let x=0;x<p.W;x+=st){const k=((y*p.W)+x)*4,R=lin[p.b[k]],G=lin[p.b[k+1]],B=lin[p.b[k+2]],o=Math.floor(y/p.H*gy)*gx+Math.floor(x/p.W*gx);l[o]+=.2126*R+.7152*G+.0722*B;r[o]+=R/(R+G+B+1e-6)>=.8?Math.max(0,(R-G-B)*320):0;n[o]++}
    for(let o=0;o<gx*gy;o++){l[o]/=n[o];r[o]/=n[o]}L.push(l);Rd.push(r);where.push(c.name+' '+i)
  }
  const field=(A,t,x,y)=>{let s=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++)s+=A[t][(y+j)*gx+x+i];return s/16}
  // changes that turn back: from one extreme to the next by at least `step`, the darker one below `dark`
  const count=(A,step,dark)=>{let worst=[0];for(let y=0;y+4<=gy;y++)for(let x=0;x+4<=gx;x++){
    const v=A.map((_,t)=>field(A,t,x,y)),turns=[];let lo=v[0],hi=v[0],way=0,tl=0,th=0
    for(let t=1;t<v.length;t++){if(way<=0&&v[t]<lo){lo=v[t];tl=t}if(way>=0&&v[t]>hi){hi=v[t];th=t}
      if(way<=0&&v[t]-lo>=step&&lo<dark){turns.push(t);way=1;hi=v[t];th=t}else if(way>=0&&hi-v[t]>=step&&v[t]<dark){turns.push(t);way=-1;lo=v[t];tl=t}}
    for(let i=0;i<turns.length;i++){let j=i;while(j+1<turns.length&&turns[j+1]-turns[i]<FPS)j++;const f=(j-i+1)/2;if(f>worst[0])worst=[f,where[turns[i]],where[turns[j]],x+','+y]}}return worst}
  const a=count(L,.1,.8),b=count(Rd,20,1e9);say('flashes in one second, at most:',...a,'| red:',...b,(a[0]<=3&&b[0]<=2)?'| within the rule':'| TOO MANY')
  if(where.some(w=>/missing/.test(w)))say('pictures missing:',where.filter(w=>/missing/.test(w)).length)
}
process.exit()
