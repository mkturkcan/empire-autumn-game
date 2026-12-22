// What the start file runs: builds the game if a source file is newer than the last build, serves it and opens it in a window of its own.
// The scans, roads and sounds in public/ (3.4 GB) are served from where they lie. `npm run build` copies them into dist/ each
// time, which took longer than everything else before the game could even open.
// The window is the installed Chrome or Edge with a profile of the game's own in play/browser: nothing changes in the browser you use every day.
// The reason is the start: about 100 shader programs take the processor half a minute, and a browser as it comes keeps only some of them for the
// next time (tools/chrome.mjs has the details). Here all of them are kept, so from the second start on they are there in about a second.
// Without Chrome and Edge the game opens in the default browser.
// Usage: node tools/start.mjs        env PORT (4173), OPEN=0 (no window), CHECK=1 (build and serve, then stop), BROWSER=default (your own browser), SWITCHES (more switches for the window)
import fs from 'node:fs'
import path from 'node:path'
import {spawn,execFileSync} from 'node:child_process'
import {build,preview} from 'vite'
const root=path.resolve(import.meta.dirname,'..'),pub=path.join(root,'public'),out=path.join(root,'node_modules/.empire-autumn'),PORT=+(process.env.PORT||4173)
const places=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean),quiet=process.env.OPEN==='0'||!!process.env.CHECK
const own=quiet||process.env.BROWSER==='default'||process.platform!=='win32'?null:['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe'].flatMap(p=>places.map(f=>path.join(f,p))).find(p=>fs.existsSync(p))
// A second double-click while the game runs brings its window to the front, before anything is built under its feet. Passed on to the browser, the address
// would open a second window with a second game in it.
const running=own&&await fetch(`http://127.0.0.1:${PORT}/__window`,{signal:AbortSignal.timeout(1000)}).then(r=>r.json()).catch(()=>null)
if(running?.pid){
  const front=`$h=(Get-Process -Id ${+running.pid}).MainWindowHandle;Add-Type -Namespace Empire -Name Window -MemberDefinition '[DllImport("user32.dll")]public static extern bool IsIconic(IntPtr h);[DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int how);[DllImport("user32.dll")]public static extern bool SetForegroundWindow(IntPtr h);';if([Empire.Window]::IsIconic($h)){[void][Empire.Window]::ShowWindow($h,9)};[Empire.Window]::SetForegroundWindow($h)`
  try{execFileSync('powershell',['-NoProfile','-Command',front],{windowsHide:true,stdio:'ignore'})}catch{}
  console.log('The game is already running.');process.exit(0)
}
const newest=p=>{const s=fs.statSync(p,{throwIfNoEntry:false});if(!s)return 0;return s.isDirectory()?Math.max(0,...fs.readdirSync(p).map(f=>newest(path.join(p,f)))):s.mtimeMs}
const built=fs.statSync(path.join(out,'index.html'),{throwIfNoEntry:false})?.mtimeMs??0
if(!built||Math.max(...['src','index.html','package.json','package-lock.json'].map(f=>newest(path.join(root,f))))>built){
  console.log('Building the game, a few seconds ...')
  await build({root,configFile:false,base:'./',logLevel:'error',build:{outDir:out,emptyOutDir:true,copyPublicDir:false,reportCompressedSize:false,chunkSizeWarningLimit:1e5}})
}
const kinds={'.json':'application/json','.gltf':'model/gltf+json','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.svg':'image/svg+xml','.mp3':'audio/mpeg','.m4a':'audio/mp4','.ogg':'audio/ogg','.opus':'audio/ogg','.wav':'audio/wav','.woff2':'font/woff2'}
// Files of public/ with what a browser needs to keep them: a tag to ask again with, and parts of a sound.
let game=null // the browser of the game's own window
const inPlace={name:'public-in-place',configurePreviewServer(server){server.middlewares.use((req,res,next)=>{
  if(req.url==='/__window'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({pid:game?.pid??0}))}
  let file='';try{file=path.join(pub,decodeURIComponent(new URL(req.url,'http://localhost').pathname))}catch{}
  if(req.method!=='GET'&&req.method!=='HEAD'||!file.startsWith(pub+path.sep))return next()
  fs.stat(file,(e,s)=>{
    if(e||!s.isFile())return next()
    const tag=`W/"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`,head={'Content-Type':kinds[path.extname(file).toLowerCase()]||'application/octet-stream',ETag:tag,'Cache-Control':'no-cache','Accept-Ranges':'bytes'}
    if(req.headers['if-none-match']===tag){res.writeHead(304,head);return res.end()}
    const part=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');let from=0,to=s.size-1
    if(part&&(part[1]||part[2])){from=part[1]?+part[1]:Math.max(0,s.size-part[2]);if(part[1]&&part[2])to=Math.min(to,+part[2]);if(from>to){res.writeHead(416,{'Content-Range':'bytes */'+s.size});return res.end()}head['Content-Range']=`bytes ${from}-${to}/${s.size}`}
    res.writeHead(head['Content-Range']?206:200,{...head,'Content-Length':to-from+1})
    if(req.method==='HEAD'||!s.size)return res.end()
    fs.createReadStream(file,{start:from,end:to,highWaterMark:1<<20}).on('error',()=>res.destroy()).pipe(res)
  })})}}
const show=address=>spawn(own,['--app='+address,'--user-data-dir='+path.join(root,'play/browser'),'--enable-features=ANGLEPerContextBlobCache','--gpu-program-cache-size-kb=131072','--gpu-disk-cache-size-kb=131072','--no-first-run','--no-default-browser-check','--start-maximized',...(process.env.SWITCHES||'').split(' ').filter(Boolean)],{stdio:'ignore',detached:true})
const server=await preview({root,configFile:false,base:'./',plugins:[inPlace],build:{outDir:out},preview:{host:'127.0.0.1',port:PORT,open:!quiet&&!own}})
const address=server.resolvedUrls?.local[0]??`http://127.0.0.1:${PORT}/`
console.log(`\nEmpire Autumn runs at ${address}\nLeave this window open while you play. ${own?'It closes by itself when you close the game.':'Close it to stop the game server.'}`)
if(own){
  const from=Date.now()
  game=show(address)
  game.on('error',e=>console.log(`The window did not open (${e.message}). Open the address above in your browser.`))
  game.on('exit',async()=>{
    // A window left open from an earlier start, whose server is gone, takes the address, and the process started here ends at once. Then the server stays as long as that one.
    if(Date.now()-from<10e3)try{
      const pid=+execFileSync('powershell',['-NoProfile','-Command',`(Get-CimInstance Win32_Process -Filter "Name='${path.basename(own)}'" | Where-Object {$_.CommandLine -match 'play.browser' -and $_.CommandLine -notmatch '--type='} | Select-Object -First 1).ProcessId`],{windowsHide:true}).toString()
      if(pid){game={pid};for(;;){process.kill(pid,0);await new Promise(r=>setTimeout(r,1000))}}
    }catch{}
    await Promise.race([server.close(),new Promise(r=>setTimeout(r,2000))]);process.exit(0)})
}
if(process.env.CHECK){await server.close();process.exit(0)}
