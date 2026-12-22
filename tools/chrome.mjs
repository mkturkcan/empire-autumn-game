// Chrome for the tools, with the programs that earlier runs have compiled. With an empty profile all 100 programs of a road are compiled again,
// 25 to 50 s on every core of the processor; from the kept cache they are there in less than a second.
//   const browser=await chrome({args:['--disable-gpu-vsync']})
//   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})   // options as for newContext
//   await browser.close()                                                             // hands new programs to the next run
// Everything else of the profile (settings, records, files) is new for every browser, and again for a page that is opened when no other is open.
// Pages open side by side share it, and their options too, apart from the size. Env COLD=1: a first start, with an empty cache; nothing is handed on.
// Env BROWSER=msedge: Edge instead of Chrome.
// Env LEAN=1: every page loads the scans at half their side (src/leggero.js), a quarter of that memory; the picture is the same but for the
// finest grain close to the camera. shot, motion, pops, strip and who do so by themselves; FULL=1 gives them the real size.
// How it works: each run has its own folder temp/chrome/run-<pid>-<n>, which starts with a copy of temp/chrome/programs. A run that was killed hands
// on nothing, the next one removes its folder.
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
// Chrome 159 writes a program to disk only if it is finished in the moment in which another one is being handed over, so the long ones, which
// come last, were compiled at every start. The first feature lifts that (16 of 16 kept instead of none to five); the other two are Playwright's own,
// which a second list of features would switch off. The cache holds 6 MB by default, three roads.
// ROOM (MB): one road takes about 7, all six with their variants some 45. A collection that had grown to 151 MB was refused by Chrome at every start (room 64), and
// with more room it took in nothing new: on Dec 22 every page of every tool compiled everything again. So one above 64 MB is given up at the
// end of a run, long before that, and the next run begins a new one.
const ROOM=128,full=c=>c.bytes>64*2**20
const features=['ANGLEPerContextBlobCache','CDPScreenshotNewSurface','SkipListAccountsWithoutGaiaCookies'],room=[`--gpu-program-cache-size-kb=${ROOM*1024}`,`--gpu-disk-cache-size-kb=${ROOM*1024}`]
const home=path.resolve(import.meta.dirname,'../temp/chrome'),inside='Default/GPUCache'
let kept=path.join(home,'programs')
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}}
const drop=p=>{try{fs.rmSync(p,{recursive:true,force:true,maxRetries:4,retryDelay:150})}catch{}}
// Number of programs in a cache folder and whether Chrome has closed it properly (head of its index file).
const look=d=>{try{const b=Buffer.alloc(56),f=fs.openSync(path.join(d,'index'));fs.readSync(f,b,0,56,0);fs.closeSync(f);return {n:b.readInt32LE(8),bytes:Number(b.readBigInt64LE(48)),whole:b.readUInt32LE(0)===0xc103cac3&&!b.readInt32LE(32)}}catch{return {n:0,bytes:0,whole:false}}}
// One process at a time copies.
const turn=async fn=>{
  const lock=path.join(home,'busy')
  for(;;){
    try{fs.mkdirSync(lock);break}catch(e){if(e.code!=='EEXIST'&&e.code!=='EPERM')throw e;try{if(Date.now()-fs.statSync(lock).mtimeMs>10e3)fs.rmdirSync(lock)}catch{}await sleep(20+Math.random()*40)}
  }
  try{return fn()}finally{try{fs.rmdirSync(lock)}catch{}}
}
let nth=0
export async function chrome({args=[],...launch}={}){
  // Env ANGLE=vulkan: another way to the card, for pictures only. The compiler of d3d11 is the slow part of a page start: 24 s instead of 35 to 38 (Dec 22).
  if(process.env.ANGLE&&process.env.ANGLE!=='d3d11'){args=args.map(a=>a==='--use-angle=d3d11'?'--use-angle='+process.env.ANGLE:a);kept=path.join(home,'programs-'+process.env.ANGLE)}
  const {chromium}=await import('playwright'),cold=!!process.env.COLD,dir=path.join(home,`run-${process.pid}-${++nth}`),cache=path.join(dir,inside)
  const mine=args.filter(a=>a.startsWith('--enable-features=')).flatMap(a=>a.slice(18).split(',')),all=[...args.filter(a=>!a.startsWith('--enable-features=')),'--enable-features='+[...new Set([...features,...mine])].join(','),...room]
  fs.mkdirSync(home,{recursive:true})
  let from=await turn(()=>{
    for(const f of fs.readdirSync(home)){const m=f.match(/^run-(\d+)-/);if(m&&+m[1]!==process.pid&&!alive(+m[1]))drop(path.join(home,f))}
    const have=look(kept);if(!cold&&have.whole&&!full(have))fs.cpSync(kept,cache,{recursive:true})
    return look(cache)
  })
  let context=null,shape='',used=false
  const shut=async()=>{const c=context;context=null;await c?.close().catch(()=>{})}
  return {
    // Chrome's processes of this run, [{id,type}] as SystemInfo.getProcessInfo names them: a profile of its own has no session for the whole browser.
    processes(){
      const all=JSON.parse(execFileSync('powershell',['-NoProfile','-Command',`Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Compress`],{windowsHide:true,maxBuffer:64e6}).toString())
      const kind=p=>{const t=p.CommandLine?.match(/--type=([\w-]+)/)?.[1];return !t?'browser':t==='gpu-process'?'GPU':t},run=path.basename(dir)
      const top=all.find(p=>p.CommandLine?.includes(run)&&kind(p)==='browser')?.ProcessId
      return all.filter(p=>p.ProcessId===top||p.ParentProcessId===top).map(p=>({id:p.ProcessId,type:kind(p)}))
    },
    async newPage({viewport,...rest}={}){
      const wanted=JSON.stringify(rest),open=context?context.pages().length-1:0
      if(context&&(!open||wanted!==shape)){
        if(open)throw new Error('chrome(): pages side by side share their options, only the size may differ')
        if(used||wanted!==shape){await shut();for(const f of fs.readdirSync(dir))if(f!=='Default')drop(path.join(dir,f));for(const f of fs.readdirSync(path.join(dir,'Default')))if(f!=='GPUCache')drop(path.join(dir,'Default',f))}
      }
      // Chrome's first, empty tab stays open: without any tab it would end.
      if(!context){
        context=await chromium.launchPersistentContext(dir,{channel:process.env.BROWSER||'chrome',headless:true,...launch,args:all,...viewport?{viewport}:{},...rest});shape=wanted;used=false
        if(process.env.LEAN&&!process.env.FULL)await context.addInitScript(()=>{globalThis.__scan='half'})
      }
      const page=await context.newPage();used=true
      page.setDefaultNavigationTimeout(420000)
      // A game that could not start says so at once (#load gets the class error, src/main.js and avvio.js): then nobody waits seven minutes for it
      // and keeps a slot that others need.
      const wait=page.waitForFunction.bind(page)
      page.waitForFunction=async(fn,arg,opt)=>{
        if(!(opt?.timeout>=3e5))return wait(fn,arg,opt)
        let over=false
        const look=async()=>{
          for(let seen=0;!over;){
            await sleep(1500);if(over)break
            const t=await page.evaluate(()=>{const e=document.getElementById('load');return e?.className==='error'&&!e.hidden?(document.getElementById('loadMessage')?.textContent||'no message').slice(0,240):''}).catch(()=>'')
            seen=t?seen+1:0;if(seen>1)throw new Error('the page did not start: '+t)
          }
          return new Promise(()=>{})
        }
        try{return await Promise.race([wait(fn,arg,opt),look()])}finally{over=true}
      }
      if(viewport){const v=page.viewportSize();if(v?.width!==viewport.width||v?.height!==viewport.height)await page.setViewportSize(viewport)}
      return page
    },
    async close(){
      await shut()
      const end=look(cache)
      if(!cold&&end.whole&&(end.n!==from.n||end.bytes!==from.bytes))await turn(()=>{
        if(full(end))return drop(kept)
        // The newer collection stays, unless somebody else has handed on a much richer one meanwhile. One that Chrome has refused (ours came back
        // with far fewer than were copied) counts for nothing.
        const now=look(kept),refused=now.n===from.n&&now.bytes===from.bytes&&end.n<from.n*.6
        if(now.whole&&!full(now)&&!refused&&end.n<now.n*.6)return
        const next=path.join(home,'next'),old=path.join(home,'old');drop(next);drop(old);fs.cpSync(cache,next,{recursive:true})
        try{if(fs.existsSync(kept))fs.renameSync(kept,old);fs.renameSync(next,kept)}catch{if(!fs.existsSync(kept)&&fs.existsSync(old))try{fs.renameSync(old,kept)}catch{}}
        drop(old)
      }).catch(()=>{})
      from=end;drop(dir)
    }
  }
}
