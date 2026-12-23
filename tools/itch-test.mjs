// A small itch.io on this computer: the page of the game on one address, the game itself in an iframe from another one, in a deep folder,
// straight out of the ZIP. It serves what itch.io serves and refuses what itch.io refuses:
//   names are case sensitive, a missing file is 403 and not 404, html js css svg wasm wav glb pck json are packed on the way, a file whose
//   content begins like gzip gets that as its encoding, .br is served as Brotli, parts of a file (Range) are possible.
// Then a visitor comes: "Run game", the first picture, the title, a first drive with the keyboard.
//   node tools/itch-test.mjs [road ...]        default: the road that the page opens with
//   node tools/itch-test.mjs --serve           only the servers, for a look with your own browser
//   env ZIP      another package                RATE   speed of the line in Mbit/s, 0: as fast as it goes (default)      PING  ms per request (30 with RATE)
//       QS       more for the address, "lite=1" SIZE   1280x720                    OUT    folder for pictures (temp/itch/test)
//       BREAK=1  the line breaks a few times    KIND   gpu turn: shared, small     COLD=1 nothing compiled before, as for a first visit
//       SECONDS  length of the drive (12)       BROWSER firefox, webkit, msedge (default chrome)
//       DRY=1    without the graphics card: nothing is drawn, no turn needed; shows requests, errors, menus and keys within a minute
//       CARD=amd on the graphics built into the processor, an old office computer (a line of its own, tools/weak.mjs)
//       CREDITS=1 opens the credits with a click first: are all sources named, do the links open a page of their own
//       CRASH=1  steers into the edge of the road a few times after the drive
//       PAIR=<level:metres:sky:view:weather,...>  the same places with the short programs and with the long ones (src/staffetta.js), and how far they differ
//       BLOCK=1  the browser forbids the frame to store anything
//       NEW=1    with COLD=1: a true first visit, the graphics driver has never seen the programs either      PULSE=1 only its clocks: how long page and graphics process give no answer
//       WIDE=1   the page of itch.io with "Click to launch in fullscreen": the frame fills the window of the browser
//       CORES=8  an older processor: this tool and its browser get only the first eight threads (four cores), and the page is told so
//   a road may bring its own part of the address: "ny86:lite=1&title=1", ":title=1" for the first road
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import {inflateRawSync,gzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
const root=path.resolve(import.meta.dirname,'..'),args=process.argv.slice(2),roads=args.filter(a=>!a.startsWith('--')),E=process.env
const zip=E.ZIP||path.join(root,'play/itch/empire-autumn-itch.zip'),RATE=+(E.RATE||0),PING=+(E.PING||(RATE?30:0)),out=E.OUT||path.join(root,'temp/itch/test'),[W,H]=(E.SIZE||'1280x720').split('x').map(Number)
// ---- The package ----
const files=new Map(),unpack=()=>{
  const raw=fs.readFileSync(zip);files.clear()
  const end=raw.lastIndexOf(Buffer.from([0x50,0x4b,5,6]));let at=raw.readUInt32LE(end+16)
  for(let n=raw.readUInt16LE(end+10);n--;){
    const how=raw.readUInt16LE(at+10),size=raw.readUInt32LE(at+20),l=raw.readUInt16LE(at+28),e=raw.readUInt16LE(at+30),c=raw.readUInt16LE(at+32),o=raw.readUInt32LE(at+42),name=raw.toString('utf8',at+46,at+46+l)
    const from=o+30+raw.readUInt16LE(o+26)+raw.readUInt16LE(o+28);files.set(name,{how,body:raw.subarray(from,from+size)});at+=46+l+e+c
  }
  // Packed before the clock starts: the real server has done that long ago.
  for(const [n,f] of files)if(/\.(html|js|css|svg|json|wasm)$/.test(n))f.packed=gzipSync(load(n),{level:6})
}
const load=name=>{const f=files.get(name);if(!f)return null;f.data??=f.how===8?inflateRawSync(f.body):f.body;return f.data}
// ---- The line: one bucket for all requests together ----
let bucket=0,last=performance.now()
const wait=ms=>new Promise(r=>setTimeout(r,ms))
let dead=false // (tools/itch-trouble.mjs pulls the plug: /line/off, /line/on)
async function send(res,data,cut){
  if(dead){res.destroy();return 0}
  if(!RATE&&!cut){res.end(data);return data.length}
  const PIECE=RATE?Math.max(4096,RATE*1e6/8*.02|0):65536
  for(let i=0;i<data.length;i+=PIECE){
    if(res.destroyed)return i
    if(dead||cut&&i>=cut){res.destroy();return i}
    if(RATE)for(;;){const now=performance.now();bucket=Math.min(PIECE*2,bucket+(now-last)*RATE*1e6/8e3);last=now;if(bucket>0){bucket-=Math.min(PIECE,data.length-i);break}await wait(3)}
    if(!res.write(data.subarray(i,i+PIECE)))await new Promise(r=>{const f=()=>{res.off('drain',f);res.off('close',f);r()};res.on('drain',f);res.on('close',f)})
  }
  res.end();return data.length
}
const type={html:'text/html',js:'application/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',webp:'image/webp',jpg:'image/jpeg',png:'image/png',mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',wasm:'application/wasm',glb:'model/gltf-binary',txt:'text/plain',br:'application/octet-stream'}
// NEW=1, a true first visit: the graphics driver keeps a store of its own for all browsers, and after a day of tests it knows every program. So each
// text gets a number of this run, in the page and in the worker of src/anticipo.js: nobody has ever seen it.
const N=E.NEW?(1e5+Math.random()*8.9e5).toFixed(1):''
export const unseen=n=>{
  const P=self.WebGL2RenderingContext&&WebGL2RenderingContext.prototype;if(!P)return
  const make=P.createShader,give=P.shaderSource,kind=new WeakMap()
  P.createShader=function(k){const s=make.call(this,k);if(s)kind.set(s,k);return s}
  P.shaderSource=function(s,t){return give.call(this,s,/^#version 300 es/.test(t)?t.replace(/\bvoid\s+main\s*\(\s*(?:void)?\s*\)\s*\{/g,m=>m+(kind.get(s)===35633?'if(float(gl_VertexID)==-'+n+')return;':'if(gl_FragCoord.w=='+n+')discard;')):t)}
}
// How long the page, and how long the graphics process, answers nobody: a clock in the page, and a worker that asks the card for one pixel again and again.
const pulse=()=>{
  if(top===self||parent===top)return // (only the game itself, two frames deep)
  const S=globalThis.__still={page:[],card:[],steps:[]};globalThis.__stradaBootTrace=(...a)=>S.steps.push([Math.round(performance.now()),...a])
  let l=performance.now();setInterval(()=>{const n=performance.now();if(n-l>150)S.page.push([l,n-l]);l=n},25)
  const ask="const g=new OffscreenCanvas(1,1).getContext('webgl2'),b=new Uint8Array(4),z=performance.timeOrigin;(function f(){const a=performance.now();g.clearColor(Math.random(),0,0,1);g.clear(16384);g.readPixels(0,0,1,1,6408,5121,b);const d=performance.now()-a;if(d>100)postMessage([z+a,d]);setTimeout(f,60)})()"
  try{new Worker(URL.createObjectURL(new Blob([ask],{type:'text/javascript'}))).onmessage=({data:[t,d]})=>S.card.push([t-performance.timeOrigin,d])}catch{}
}
const FOLDER='/html/4711815-1234567/empire-autumn-itch',log=[];let t0=0,broken=0
const game=http.createServer(async(q,r)=>{
  if(/^\/line\/(on|off)$/.test(q.url)){dead=/off/.test(q.url);r.writeHead(200,{'Access-Control-Allow-Origin':'*'});return r.end('ok')}
  if(dead)return q.socket.destroy()
  const at=performance.now()-t0,full=decodeURIComponent(q.url.split('?')[0]),name=full.startsWith(FOLDER+'/')?full.slice(FOLDER.length+1):null
  if(PING)await wait(PING)
  let data=name&&load(name);if(N&&data&&/anticipo-lavoro.*\.js$/.test(name)&&!files.get(name).marked){const f=files.get(name);f.data=data=Buffer.concat([Buffer.from('('+unseen+')('+N+');\n'),data]);f.packed=null;f.marked=true}const row={at,name:name??full,status:200,bytes:0};log.push(row)
  if(!data||q.method!=='GET'&&q.method!=='HEAD'){row.status=403;r.writeHead(403,{'Content-Type':'text/html'});return r.end('<h1>403 Forbidden</h1>')}
  const ext=name.split('.').pop(),head={'Content-Type':type[ext]||'application/octet-stream','Cache-Control':'max-age=31536000','Accept-Ranges':'bytes','Access-Control-Allow-Origin':'*'}
  if(data[0]===31&&data[1]===139)head['Content-Encoding']='gzip'
  else if(ext==='br')head['Content-Encoding']='br'
  else if(/^(html|js|css|svg|wasm|wav|glb|pck|json)$/.test(ext)){files.get(name).packed??=gzipSync(data,{level:6});data=files.get(name).packed;head['Content-Encoding']='gzip'}
  const part=/^bytes=(\d+)-(\d*)$/.exec(q.headers.range||'')
  if(part&&!head['Content-Encoding']){const a=+part[1],b=part[2]?Math.min(+part[2],data.length-1):data.length-1;head['Content-Range']=`bytes ${a}-${b}/${data.length}`;data=data.subarray(a,b+1);row.status=206}
  head['Content-Length']=data.length;r.writeHead(row.status,head)
  // A bad line: some of the packs stop in the middle, each once or twice.
  const cut=E.BREAK&&/^p\//.test(name)&&broken<6&&data.length>2e5&&Math.random()<.6?(broken++,data.length*(.2+.6*Math.random())|0):0
  row.bytes=await send(r,data,cut);row.end=performance.now()-t0;if(cut)row.cut=true
})
// The page around it, like the real one: a game page with things above and below, the frame appears after a click.
const allow='autoplay; fullscreen *; geolocation; microphone; camera; midi; monetization; xr-spatial-tracking; gamepad; gyroscope; accelerometer; xr; cross-origin-isolated; web-share'
let query=''
const outer=http.createServer((q,r)=>{
  r.writeHead(200,{'Content-Type':'text/html'})
  r.end(`<!doctype html><title>Empire Autumn by you</title><style>body{margin:0;background:#fff;font:16px sans-serif}#w{width:${W}px;height:${H}px;margin:40px auto;background:#222;display:grid;place-items:center;position:relative}iframe{border:0;width:${W}px;height:${H}px;display:block}p{height:900px;margin:0 auto;width:${W}px}</style>
${E.WIDE?'<style>#w iframe{position:fixed!important;inset:0;width:100%!important;height:100%!important;z-index:9}</style>':''}<div id=w><button id=run style="font-size:22px;padding:14px 30px">Run game</button></div><button id=full>Fullscreen</button><p>Text of the page, long enough to scroll.</p>
<script>run.onclick=()=>{w.innerHTML='<iframe id=game allowfullscreen scrolling=no allow="${allow}" src="http://127.0.0.1:${game.address().port}${FOLDER}/index.html${query}"></iframe>'}</script>`)
})
await new Promise(r=>game.listen(0,'127.0.0.1',r));await new Promise(r=>outer.listen(0,'localhost',r))
const home=`http://localhost:${outer.address().port}/`
if(args.includes('--serve')){unpack();query=E.QS?'?'+E.QS:'';console.log('the page  '+home+'\nthe game  http://127.0.0.1:'+game.address().port+FOLDER+'/index.html\nCtrl+C ends it');await new Promise(()=>{})}
// Two pictures: brightness (linear light) of the whole one, and of the worst of 16 x 9 fields; long against short, and long against itself a little later.
async function compare(browser,[a,b,c]){
  // (the same options as the page beside it: tools/chrome.mjs keeps one profile for both)
  const p=await browser.newPage({viewport:{width:400,height:300},deviceScaleFactor:1}),read=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64')
  try{return await p.evaluate(async list=>{
    const L=[];for(const s of list){const i=new Image();i.src=s;await i.decode();const c=new OffscreenCanvas(i.width,i.height),g=c.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(0,0,i.width,i.height).data,t=new Float64Array(144),n=new Float64Array(144);for(let y=0;y<i.height;y++)for(let x=0;x<i.width;x++){const o=(y*i.width+x)*4,k=(y*9/i.height|0)*16+(x*16/i.width|0),l=v=>(v/255)**2.2;t[k]+=.2126*l(d[o])+.7152*l(d[o+1])+.0722*l(d[o+2]);n[k]++}L.push({all:t.reduce((a,b)=>a+b)/n.reduce((a,b)=>a+b),t:t.map((v,k)=>v/n[k])})}
    const off=(x,y)=>[(y.all/x.all-1)*100,Math.max(...x.t.map((v,k)=>Math.abs(y.t[k]-v)/(.5*(v+y.t[k])+.02)*100))];return [off(L[0],L[1]),off(L[0],L[2])]
  },[read(a),read(b),read(c)])}finally{await p.close()}
}
// ---- The visitor ----
// (the package has half of the scans at 1024: it takes the room of a lean page. Only the line is told so, not the game)
async function lean(f){const l=E.LEAN;E.LEAN='1';try{return await f()}finally{if(l===undefined)delete E.LEAN;else E.LEAN=l}}
fs.mkdirSync(out,{recursive:true})
if(E.CORES)execFileSync('powershell',['-NoProfile','-Command',`(Get-Process -Id ${process.pid}).ProcessorAffinity=${2**+E.CORES-1}`],{windowsHide:true}) // (the browser inherits it)
const {gpu,chrome}=await import('./gpu.mjs'),dry=!!E.DRY,weak=E.CARD==='amd'&&await import('./weak.mjs'),free=dry?()=>{}:weak?await weak.turn():await lean(()=>gpu(E.KIND||'shared')),other=E.BROWSER&&E.BROWSER!=='chrome'
let browser,failed=0
const quiet=await import('./itch-ask.mjs')
// Which of the programs that the page asks for has the head start (src/anticipo.js) compiled before? The texts must be the same to the letter.
const hash=t=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}return (a>>>0).toString(36)+(b>>>0).toString(36)}
const known=()=>{const n=[...files.keys()].find(n=>/^p\/programs-/.test(n));if(!n)return null;const {l,t,s}=JSON.parse(load(n)),L=l.split('\n'),h=t.map(r=>{const o=[];for(let k=0;k<r.length;k+=2)for(let j=0;j<r[k+1];j++)o.push(L[r[k]+j]);return hash(o.join('\n'))});return Object.fromEntries(Object.entries(s).map(([k,v])=>[k,new Map(v.map(x=>[h[x[0]]+h[x[1]],x[2]]))]))}
unpack() // (after the wait for a turn: the package of now)
if(dry){const {chromium}=await import('playwright'),b=await chromium.launch({channel:E.BROWSER||'chrome',args:quiet.without});browser={newPage:o=>b.newPage(o),close:()=>b.close()}}
else if(other){const pw=await import('playwright'),b=await(E.BROWSER==='msedge'?pw.chromium.launch({channel:'msedge',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']}):pw[E.BROWSER].launch());browser={newPage:o=>b.newPage(o),close:()=>b.close()}}
else browser=await chrome({args:[...weak?['--use-adapter-luid='+weak.adapter().luid,...E.NEW?[]:['--disable-gpu-watchdog']]:[],'--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']})
const s=ms=>(ms/1e3).toFixed(1)+' s',mb=b=>(b/1e6).toFixed(1)+' MB'
try{
  for(const arg of roads.length?roads:['']){
    const [road,more]=arg.split(':'),qs=[road&&'route='+road,more,E.QS].filter(Boolean).join('&');query=qs?'?'+qs:''
    const page=await browser.newPage({viewport:{width:Math.max(1400,W+80),height:H+160},deviceScaleFactor:1}),errors=[],warnings=[],hosts=new Set()
    page.on('pageerror',e=>errors.push('page: '+String(e.stack||e).slice(0,700)))
    if(dry)await page.addInitScript(quiet.quiet)
    if(N)await page.addInitScript(unseen,N)
    if(E.CORES)await page.addInitScript(n=>Object.defineProperty(Navigator.prototype,'hardwareConcurrency',{configurable:true,get:()=>n}),+E.CORES)
    if(E.NEW||E.PULSE)await page.addInitScript(pulse)
    await page.addInitScript(quiet.record)
    if(E.BLOCK)await page.addInitScript(()=>{for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{configurable:true,get(){throw new DOMException('Access is denied for this document.','SecurityError')}})})
    page.on('console',m=>{const t=m.text();if(m.type()==='error')errors.push(t.slice(0,300));else if(m.type()==='warning')warnings.push(t.slice(0,200))})
    page.on('request',q=>{const u=new URL(q.url());if(/^http/.test(u.protocol))hosts.add(u.host)})
    await page.goto(home);await wait(300);log.length=0;t0=performance.now();await page.click('#run')
    const frame=await (await (await (await page.waitForSelector('#game')).contentFrame()).waitForSelector('#gioco')).contentFrame(),name=(road||'default')+(more?'-'+more.replace(/\W+/g,'-'):'')
    const until=async(what,code,limit=240e3)=>{const end=performance.now()+limit;for(;;){try{const v=await frame.evaluate(code);if(v)return {ms:performance.now()-t0,v}}catch{}if(performance.now()>end)throw Error('waited in vain for '+what);await wait(what==='first picture'?15:60)}}
    let row={road:name}
    try{
      // The first picture: something of the loading screen has been painted.
      const paint=await until('first picture',"(()=>{const i=document.querySelector('#plates .plate,.iv-s');return i?.complete&&i.naturalWidth>0&&performance.getEntriesByName('first-contentful-paint')[0]?.startTime})()");row.first=paint.ms
      await page.screenshot({path:path.join(out,name+'-1-loading.png')})
      let n=0;const shots=(async()=>{for(const ms of [2500,6000,12000]){await wait(Math.max(0,ms-(performance.now()-t0)));if(row.ready)return;await page.screenshot({path:path.join(out,`${name}-2-loading${++n}.png`)}).catch(()=>{})}})()
      const ready=await until('the game',"globalThis.__itch?.app?.ready||(document.getElementById('load').className==='error'&&'ERROR '+document.getElementById('loadMessage').textContent)")
      if(typeof ready.v==='string')throw Error(ready.v)
      row.ready=ready.ms;row.before=log.reduce((a,x)=>a+x.bytes,0);row.asked=log.length;await shots
      // From here on every frame is timed: first behind the title, then in the drive.
      await frame.evaluate("(()=>{const t=globalThis.__beats=[];let l=performance.now();globalThis.__ready=l;const f=n=>{t.push([l-__ready,n-l]);l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})()")
      await wait(+(E.TITLE||2.5)*1e3);await page.screenshot({path:path.join(out,name+'-3-title.png')})
      // The credits by a real click, links and all, and back again.
      if(E.CREDITS){
        const link=frame.getByText('Credits and licenses').first();await link.click({timeout:8000});await until('the credits',"/Poly Haven/.test(document.querySelector('.licences')?.innerText??'')",12e3);await wait(500);await page.screenshot({path:path.join(out,name+'-3-credits.png')})
        row.credits=await frame.evaluate("(()=>{const l=document.querySelector('.licences'),a=[...l.querySelectorAll('a')];return {letters:l.innerText.length,links:a.length,here:a.filter(x=>x.target!=='_blank').map(x=>x.href),high:[l.scrollHeight,l.clientHeight],names:['Poly Haven','OpenStreetMap','U.S. Geological Survey','three.js','Strada','MIT'].filter(n=>!l.innerText.includes(n))}})()");await page.keyboard.press('Escape');await wait(700);row.credits.back=await frame.evaluate('__itch.app.menu.page')
      }
      // Into the drive like a visitor: a click into the frame, then the keyboard.
      // (on the front page a click in the middle hits a card and opens another road: there the tile of this road)
      const box=await (await page.$('#game')).boundingBox(),tile=await frame.evaluate("!!document.querySelector('.iv-card')&&!!__itch.app.menu.page")?frame.getByText('Free drive',{exact:false}).first():null
      if(tile&&await tile.isVisible())await tile.click({timeout:8000});else await page.mouse.click(box.x+box.width*.5,box.y+box.height*.42)
      await wait(700)
      for(let k=0;k<3&&await frame.evaluate('!!__itch.app.menu.page||__itch.app.sigla.on');k++){await page.keyboard.press('Enter');await wait(1500)}
      const y0=await page.evaluate('scrollY'),drive=async(key,ms)=>{await page.keyboard.down(key);await wait(ms);await page.keyboard.up(key)}
      await frame.evaluate("globalThis.__go=performance.now()-__ready")
      await page.keyboard.press(' ');await drive('ArrowUp',(+(E.SECONDS||12))*1e3)
      const st=await frame.evaluate("(()=>{const a=__itch.app,cut=l=>{const s=l.map(x=>x[1]).sort((x,y)=>x-y);return {n:s.length,median:s[s.length>>1]??0,long:s.filter(x=>x>50).length,worst:[...l].sort((x,y)=>y[1]-x[1]).slice(0,5).sort((x,y)=>x[0]-y[0]).map(x=>x[1].toFixed(0)+' ms at '+(x[0]/1e3).toFixed(1)+' s')}},title=cut(__beats.filter(x=>x[0]<__go)),race=cut(__beats.filter(x=>x[0]>=__go)),g=a.game.r.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return {speed:a.state.vel,level:a.prefs.quality,scale:a.game.scale,view:a.game.view?.label,lite:/Low/i.test(a.game.view?.label??''),relay:__itch.staffetta&&{...__itch.staffetta,all:0,swaps:__itch.staffetta.swaps.map(([t,n])=>[((t-__ready)/1e3).toFixed(1),n])},title,race,d:a.state.d,page:a.menu.page,frames:race.n,fine:__itch.affinato,card:e&&g.getParameter(e.UNMASKED_RENDERER_WEBGL),memory:performance.memory&&performance.memory.usedJSHeapSize}})()")
      const made=await frame.evaluate('[('+hash+'),window.__programs].reduce((h,l)=>l.map(([a,b,g,,n])=>[h(a)+h(b),g,n||/#define SHADER_NAME (.+)/.exec(a)?.[1]||"",a.length+b.length]))'),list=known()?.[(road||'ny23a')+(await frame.evaluate('__itch.lite')?'-':'')]
      if(list)row.programs=[0,1,2,3].map(g=>{const l=made.filter(x=>x[1]===g),no=l.filter(x=>!list.has(x[0]));return {n:l.length,no:no.map(x=>x[2]+' '+x[3])}})
      row.still=await frame.evaluate('globalThis.__still&&{...__still,ready:__ready,go:__ready+__go}')
      row={...row,...st,ahead:await frame.evaluate('__itch.anticipo'),scrolled:await page.evaluate('scrollY')-y0}
      await page.screenshot({path:path.join(out,name+'-4-drive.png')})
      // Into whatever stands beside the road, a few times.
      if(E.CRASH){
        await frame.evaluate("(()=>{const s=__itch.app.state,old=s.notifyContact;globalThis.__hits=[];s.notifyContact=function(c,...r){const p=old?.call(this,c,...r);__hits.push(c?.kind??c?.other??'?');return p}})()")
        for(const way of ['ArrowRight','ArrowLeft','ArrowRight']){await page.keyboard.down('ArrowUp');await wait(2500);await page.keyboard.down(way);await wait(1600);await page.keyboard.up(way);await wait(1200);await page.keyboard.up('ArrowUp');await wait(700)}
        row.hits=await frame.evaluate('__hits');await page.screenshot({path:path.join(out,name+'-4-crash.png')})
      }
      if(E.PAIR){
        // (in the menu: a weak machine links none of the long ones while somebody drives)
        await page.keyboard.press('Escape');await until('the long programs','__itch.staffetta.over||!__itch.staffetta.on||__itch.staffetta.stay',+(E.LONG||400)*1e3);await page.keyboard.press('Escape');await wait(800);row.pairs=[]
        for(const p of E.PAIR.split(',')){
          const [q,d,sky,view,weather]=p.split(':').map(Number),box=await (await page.$('#game')).boundingBox(),shots=[]
          await frame.evaluate(`(()=>{const a=__itch.app;a.prefs.quality=${q};a.prefs.sky=${sky};a.prefs.camera=${view||0};a.prefs.weather=${weather??3};a.applyPrefs();a.state.reset(${d});a.state.vel=0;a.game.force=true;a.invalidate?.()})()`)
          for(const [k,w] of [['long',4500],['short',9000],['long2',3500]]){await frame.evaluate(`__itch.mostra(${k==='short'})`);await wait(w);const f=path.join(out,`${name}-pair-${p.replace(/\D+/g,'-')}-${k}.png`);await page.screenshot({path:f,clip:box});shots.push(f)}
          row.pairs.push([p,...await compare(browser,shots)])
        }
      }
      await page.keyboard.press('Escape');await wait(900);await page.screenshot({path:path.join(out,name+'-5-pause.png')});row.pause=await frame.evaluate('__itch.app.menu.page')
      if(E.WAIT){await page.keyboard.press('Escape');await until('all fine pictures','__itch.affinato.done+__itch.affinato.failed>=__itch.affinato.groups',+E.WAIT*1e3).catch(e=>errors.push(String(e)));row.fine=await frame.evaluate('__itch.affinato');row.sharp=performance.now()-t0;await wait(2500);await page.screenshot({path:path.join(out,name+'-6-sharp.png')})}
    }catch(e){failed++;errors.push('TEST: '+String(e).split('\n')[0]);await page.screenshot({path:path.join(out,name+'-failed.png')}).catch(()=>{})}
    const bad=log.filter(x=>x.status>=400),strange=[...hosts].filter(h=>!h.startsWith('localhost')&&!h.startsWith('127.0.0.1')),sum=log.reduce((a,x)=>a+x.bytes,0)
    console.log(`${name.padEnd(10)} first picture ${row.first?s(row.first):'-'} · ready to drive ${row.ready?s(row.ready):'-'} after ${mb(row.before??sum)} in ${row.asked??log.length} requests · by the end ${mb(sum)} in ${log.length}${log.some(x=>x.cut)?' ('+log.filter(x=>x.cut).length+' broken off)':''}`)
    if(row.frames)console.log(`           ${(row.speed*3.6).toFixed(0)} km/h after ${row.d?.toFixed(0)} m · ${row.frames} frames, usual ${row.race.median.toFixed(1)} ms, ${row.race.long} above 50 ms (${row.race.worst.join(', ')}) · page moved ${row.scrolled} px · Esc shows ${row.pause} · fine pictures ${row.fine.done}/${row.fine.groups} (${mb(row.fine.got)} of ${mb(row.fine.bytes)}, ${row.fine.ms.toFixed(0)} ms in all, most ${row.fine.most.toFixed(1)} ms${row.sharp?', all after '+s(row.sharp):''}) · ${row.memory?mb(row.memory)+' script memory · ':''}${row.card??''}`)
    if(row.title)console.log(`           title: ${row.title.n} frames, usual ${row.title.median.toFixed(1)} ms, ${row.title.long} above 50 ms (${row.title.worst.join(', ')}) · graphics ${row.view} (setting ${row.level}, scale ${row.scale.toFixed(2)})${row.relay?.on?` · relay: ${row.relay.long} long programs in ${(row.relay.ms/1e3).toFixed(1)} s, ${row.relay.over?'all':'not all'} over, swaps at ${row.relay.swaps.map(x=>x[0]+' s: '+x[1]).join(', ')}`:''}`)
    for(const [p,x,y] of row.pairs??[])console.log(`           short against long at ${p}: whole picture ${x[0]>0?'+':''}${x[0].toFixed(1)} %, worst field ${x[1].toFixed(0)} % (the long one a moment later: ${y[0].toFixed(1)} %, ${y[1].toFixed(0)} %)`)
    if(row.still){const {page,card,steps,ready:r0,go}=row.still,worst=(l,a,b)=>l.filter(([t,d])=>t+d>a&&t<b).sort((x,y)=>y[1]-x[1]).slice(0,4).sort((x,y)=>x[0]-y[0]).map(([t,d])=>(d/1e3).toFixed(1)+' s at '+(t/1e3).toFixed(1)).join(', ')||'none over .15 s'
      for(const [k,a,b] of [['loading',0,r0],['title',r0,go],['drive',go,1e9]])console.log(`           no answer while ${k}: page ${worst(page,a,b)} · graphics process ${worst(card,a,b)}`)
      if(steps.length)console.log('           steps '+steps.map(([t,...a])=>(t/1e3).toFixed(1)+' '+a.join(' ')).join(' · ').slice(0,900))}
    if(row.programs)console.log(`           programs: ${row.programs.map((g,i)=>g.n+' '+['at the start','right after','long ones','later'][i]+(g.no.length?', '+g.no.length+' of them unknown to the head start ('+g.no.slice(0,6).join(', ')+')':'')).join(' · ')} · head start ${row.ahead?.on?(row.ahead.why||'')+' '+row.ahead.n.join('/')+' of '+row.ahead.of.join('/')+' in '+(row.ahead.ms/1e3).toFixed(1)+' s':'off'}`)
    if(row.credits)console.log('           credits '+JSON.stringify(row.credits))
    if(row.hits)console.log('           contacts '+row.hits.length+(row.hits.length?': '+row.hits.slice(0,12).join(', '):''))
    if(bad.length)console.log('   REFUSED',bad.map(x=>x.status+' '+x.name).join(' | '))
    if(strange.length)console.log('   OTHER HOSTS',strange.join(' '))
    if(errors.length)console.log('   ERRORS',[...new Set(errors)].slice(0,8).join('\n          '))
    if(warnings.length)console.log('   warnings',[...new Set(warnings)].slice(0,8).join('\n            '))
    if(bad.length||strange.length||errors.length)failed++
    fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({...row,errors,warnings,log},null,1))
    await page.close();await free.yield?.()
  }
}finally{await browser.close().catch(()=>{});free();game.closeAllConnections();outer.closeAllConnections();game.close();outer.close()}
process.exitCode=failed?1:0
