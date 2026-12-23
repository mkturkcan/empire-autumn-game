// One GPU, many tools. Stills share it, a few at a time so video memory never
// runs out; timing runs take it alone, so their numbers mean something.
//   const free=await gpu('shared')   // or 'alone'; 'small' for a page below 0.5 GB that is done within
//                                    // 20 s: it runs beside the others, and once between two timings
//   ...launch the browser, work...
//   free()                           // also released when the process ends
//   await free.share()               // ends a turn alone, but keeps a slot for stills in its place, for a tool that
//                                    // loads its next page now. While it waits for its next turn alone (gpu('alone')
//                                    // again) its page must not draw: other timings may run meanwhile.
//   await free.yield()               // between two roads of a long still job, with no page open: a timing that has
//                                    // waited long enough goes first, then this job goes on in its old place in the line
// A lock is a file temp/gpu/<kind>-<pid>. Locks of processes that have gone,
// or held for more than 15 minutes, are ignored. A timing run that has waited for 4 minutes holds back
// new stills, so it always gets its turn, but stills keep a window of 150 s after
// at most three timing runs in a row, and never start beside one. While somebody holds a turn for more
// than 4 minutes no timing can start anyway, so stills may go on beside it, until a timing has waited
// for 10 minutes: then no new still starts before that timing had its turn. Beyond one user, free memory
// decides who else may start; waiting long never overrides that (on Dec 21 nine pages filled 62 GB; on Dec 22 nine
// lean ones took 40 GB, not 29, and the machine paged 16 GB to disk).
// A page with the scans at half their side (env LEAN=1, tools/chrome.mjs; the default of shot, motion, pops, strip and who, FULL=1 undoes it)
// counts as half a slot, so nine of them run side by side. While eight or more stills are in line, a timing waits 90 s and then runs beside them
// like a still ("NOT clean": use the lower quarter of the samples); env SPEED=1 keeps the old way, a turn really alone.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {execFileSync} from 'node:child_process'
// The browser for the tools, with the programs that earlier runs have compiled: const browser=await chrome({args})  (tools/chrome.mjs)
export {chrome} from './chrome.mjs'
const dir=path.resolve(import.meta.dirname,'../temp/gpu'),mutex=path.join(dir,'mutex'),SLOTS=process.env.NTH?9:2.7, // (NTH: a worker of the photo studio, always goes first) six lean pages, three of them the photo studio's (tools/studio.mjs); with nine 357 threads waited for the 32 of the processor and a page took 5 minutes to load
CROWD=8,GROWS=30e3,STALE=15*60e3,WINDOW=150e3,LONG=4*60e3,ENOUGH=10*60e3,FIRM=4*60e3,lastAlone=path.join(dir,'last-alone'),batch=path.join(dir,'batch'),gap=path.join(dir,'gap')
const FIRST=/^(main|tester|metal|menu|look|grass|physics|land|water|houses|white|sharp|cpu|shadow|cockpit|crash|garage|fleet|image|trees|rivals|intro|street|facade|modern|film|photo|salon)$/.test(process.env.FIRST||'') // (Dec 22: eight programs stood in the first lane and the ordinary line stood still; now a name is needed, 'upload' waits like everybody)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code!=='ESRCH'}}
// What a page of this run takes: part of a slot, MB on the card and GB of main memory once it is loaded. A lock says it with the word 'lean'.
// 'lite': a page of the light game (QS with lite=1, or env LITE=1), measured on Dec 22 at 3.5 GB of main memory and 1.6 GB on the card; seven side by side, with eleven the processor stood at 100 % and 58 of 64 GB were full.
const FULL={slot:1,card:6500,ram:7},HALF={slot:.55,card:3600,ram:4.6},LIGHT={slot:.48,card:2000,ram:4.4},lean=()=>!!process.env.LEAN&&!process.env.FULL,light=()=>!!process.env.LITE||/\blite=1\b/.test(process.env.QS||''),own=()=>light()?LIGHT:lean()?HALF:FULL
const note=f=>{try{return fs.readFileSync(path.join(dir,f),'utf8')}catch{return ''}}
const crowded=files=>files.filter(f=>{const m=f.match(/^line-(\d+)$/);return m&&alive(+m[1])}).length>=CROWD
const held=()=>{
  const n={want:0,alone:0,shared:0,small:0,parked:0,load:0,card:0,ram:0,soon:0,long:0,due:0,firm:0},files=fs.readdirSync(dir),crowd=crowded(files)
  for(const f of files){
    const m=f.match(/^(want|alone|shared|small)-(\d+)$/);if(!m||+m[2]===process.pid){const a=!m&&f.match(/^amd-(\d+)$/);if(a&&+a[1]!==process.pid&&alive(+a[1]))try{const g=Date.now()-fs.statSync(path.join(dir,f)).mtimeMs;if(g<150e3)n.soon+=LIGHT.ram*(1-g/150e3)}catch{};continue} // (pages of the small chip grow too: on Dec 22 twelve pages left 1.3 GB)
    let age=0;try{age=Date.now()-fs.statSync(path.join(dir,f)).mtimeMs}catch{continue}
    if(alive(+m[2])&&(age<STALE||m[1]==='want')){
      if(m[1]==='want'&&crowd&&note(f)!=='first')continue
      const t=m[1]==='shared'?note(f):'',p=t==='lite'?LIGHT:t==='lean'?HALF:FULL
      if(m[1]==='shared')n.load+=p.slot
      if(m[1]==='shared'&&files.includes('want-'+m[2])){n.parked++;continue}
      n[m[1]]++;if(m[1]==='want'&&age>ENOUGH)n.due++;if(m[1]==='want'&&age>FIRM)n.firm++;if(m[1]==='shared'&&age>LONG)n.long++
      if((m[1]==='shared'||m[1]==='alone')&&age<150e3)n.soon+=p.ram*(1-age/150e3)
      // (a page that has just started is still growing: what is missing counts as taken)
      if(m[1]!=='want'&&m[1]!=='small'&&age<GROWS){const k=1-age/GROWS;n.card+=p.card*k;n.ram+=p.ram*k}
    }else fs.rmSync(path.join(dir,f),{force:true})
  }
  return n
}
// Look and claim in one step: only one process at a time may decide.
const decide=async fn=>{
  for(;;){
    try{fs.mkdirSync(mutex);break}catch{
      try{if(Date.now()-fs.statSync(mutex).mtimeMs>8000)fs.rmdirSync(mutex)}catch{}
      await sleep(40+Math.random()*60)
    }
  }
  try{return fn()}finally{try{fs.rmdirSync(mutex)}catch{}}
}
const mine=k=>path.join(dir,`${k}-${process.pid}`)
// First come, first served: how many jobs of this kind (line: stills, want: timings) have been waiting longer than this one?
const ahead=(kind='line')=>{
  let me=0,n=0;try{me=fs.statSync(mine(kind)).mtimeMs}catch{return 0}
  for(const f of fs.readdirSync(dir)){
    const m=f.match(/^(\w+)-(\d+)$/);if(!m||m[1]!==kind||+m[2]===process.pid)continue
    if(kind==='tiny'&&FIRST&&!fs.existsSync(path.join(dir,'first-'+m[2])))continue // (one that may not start itself must not hold up those of the first lane: on Dec 22 all small pages stood behind one)
    if(!alive(+m[2])){fs.rmSync(path.join(dir,f),{force:true});continue}
    try{if(fs.statSync(path.join(dir,f)).mtimeMs<me)n++}catch{}
  }
  return n
}
const tiny=()=>fs.readdirSync(dir).some(f=>{const m=f.match(/^tiny-(\d+)$/);return m&&+m[1]!==process.pid&&alive(+m[1])})
// env FIRST=main: the check before an upload (FIRST=tester, FIRST=metal: its two witnesses). While it waits nobody else starts, for four minutes at the most (or eight small pages keep a large one out for ever).
const firsts=()=>{const all=[];for(const f of fs.readdirSync(dir)){const m=f.match(/^first-(\d+)$/);if(!m)continue;const p=path.join(dir,f);try{if(alive(+m[1]))all.push({id:+m[1],t:fs.statSync(p).mtimeMs,main:/^main/.test(note(f)),slot:+note(f).split(' ')[1]||.48});else fs.rmSync(p,{force:true})}catch{}}return all}
const upfront=()=>firsts().some(o=>Date.now()-o.t<24e4)
// In the first lane, too, whoever came first goes first, the check before an upload before all others (on Dec 22 fourteen stood there and chance decided).
const before=t0=>{const key=o=>(o.main?0:1e15)+o.t,me=key({main:process.env.FIRST==='main',t:t0});return firsts().filter(o=>o.id!==process.pid&&key(o)<me)}
const gapAge=()=>{try{return Date.now()-fs.statSync(gap).mtimeMs}catch{return Infinity}}
const drop=()=>{
  if(fs.existsSync(mine('alone')))try{fs.writeFileSync(gap,'')}catch{}
  // Up to three waiting timing runs go one after the other, then stills get their window.
  if(fs.existsSync(mine('alone')))try{
    let n=0;try{n=+fs.readFileSync(batch,'utf8')||0}catch{}
    if(held().want&&n<2)fs.writeFileSync(batch,String(n+1))
    else{fs.writeFileSync(batch,'0');fs.writeFileSync(lastAlone,'')}
  }catch{}
  for(const k of ['want','alone','shared','small','line','tiny','first'])fs.rmSync(mine(k),{force:true})
}
let since=0,born=0 // (when this run got its first turn: a page that steps aside and comes back has its memory already. On Dec 22 one that did so every 20 s counted as just started each time, and nobody else could begin.)
const GROWN=155e3
drop.yield=async()=>{if(!held().firm)return;const t=since;drop();await gpu('shared',10*60e3,t)}
drop.share=()=>decide(()=>{drop();fs.writeFileSync(mine('shared'),'')})
// Quiet minutes for one measurement: temp/gpu/quiet holds the time (ms) until which nobody new starts, except a run with env CALM=1.
const calm=()=>{try{return +fs.readFileSync(path.join(dir,'quiet'),'utf8')||0}catch{return 0}}
const sinceAlone=()=>{try{return Date.now()-fs.statSync(lastAlone).mtimeMs}catch{return Infinity}}
// One more page takes about 6 GB on the card and 3 to 5 GB of main memory, and half a minute to grow that big.
const used=()=>{try{return +execFileSync('nvidia-smi',['--query-gpu=memory.used','--format=csv,noheader,nounits'],{windowsHide:true,timeout:5000}).toString().trim().split('\n')[0]}catch{return 0}} // (no NVIDIA card, so nobody can say: counts as free, or a page would wait for ever)
// What Windows can still hand out, in GB (a script of your own may write it to temp/gpu/commit every 3 s): every texture on the card is backed by it. On Dec 22
// it was used up, and each page that started then lost its picture.
const commit=()=>{try{const p=path.join(dir,'commit');return Date.now()-fs.statSync(p).mtimeMs<2e4?+fs.readFileSync(p,'utf8')||Infinity:Infinity}catch{return Infinity}}
const room=n=>os.freemem()>=(6+n.ram+own().ram)*2**30&&commit()>=8+n.soon+own().ram&&used()+n.card+own().card<29500
export const roomy=()=>commit()>=7+held().soon+LIGHT.ram
export const busy=()=>{try{return +execFileSync('nvidia-smi',['--query-gpu=utilization.gpu','--format=csv,noheader,nounits']).toString().trim().split('\n')[0]}catch{return NaN}}
export async function gpu(kind='shared',patience=kind==='alone'?6*60e3:10*60e3,from=Date.now()){
  fs.mkdirSync(dir,{recursive:true})
  process.once('exit',drop)
  for(const s of ['SIGINT','SIGTERM'])process.once(s,()=>process.exit(1))
  const t0=Date.now();if(FIRST)fs.writeFileSync(mine('first'),process.env.FIRST+' '+own().slot)
  if(kind==='alone')await decide(()=>fs.writeFileSync(mine('want'),process.env.SPEED?'first':''));else{const t=mine(kind==='small'?'tiny':'line');fs.writeFileSync(t,'');fs.utimesSync(t,from/1e3,from/1e3);since=from}
  let looked=Date.now(),idle=0
  for(;;){
    const got=await decide(()=>{
      if(!process.env.CALM&&calm()>Date.now())return ''
      if(!FIRST&&upfront()&&!(kind==='shared'&&Date.now()-from>8*60e3&&ahead()<1))return '' // (whoever has stood at the head of the ordinary line for 8 minutes starts all the same: on Dec 22 nine ran in the first lane and 47 stood)
      const n=held(),late=Date.now()-t0>patience*(kind==='shared'&&n.due?2.5:1)
      if(kind==='small'){
        // While others still hold a slot no timing can start; after a timing one small job may slip in.
        const slip=!n.small&&gapAge()<6e4
        if(n.alone||n.want&&!n.shared&&!slip||n.small>1||ahead('tiny')||used()>29500||os.freemem()<8*2**30||commit()<4)return ''
        if(n.want&&!n.shared)fs.rmSync(gap,{force:true})
        fs.writeFileSync(mine('small'),'');fs.rmSync(mine('tiny'),{force:true});return 'clean'
      }
      // (with a long line of stills a timing runs beside them after 90 s: the processor is the bottleneck then and the card has room; take the lower quarter of the samples)
      const beside=kind==='alone'&&!process.env.SPEED&&crowded(fs.readdirSync(dir));if(beside&&Date.now()-t0<9e4)return ''
      const fits=n.load+own().slot<=SLOTS
      if(kind==='shared'&&!FIRST&&ahead()>=Math.max(1,Math.floor((SLOTS-n.load)/own().slot)))return ''
      // (first lane: only what fits beside all who came before. Light pages took every gap, and a large one stood at the head on Dec 22.)
      if(kind==='shared'&&FIRST&&!process.env.CALM){const b=before(t0);if(b.length&&n.load+b.reduce((x,o)=>x+o.slot,0)+own().slot>SLOTS)return ''}
      const open=kind==='alone'?!n.alone&&!n.shared&&!n.small&&(process.env.SPEED||!ahead('want'))&&!(gapAge()<4000&&tiny()):!n.alone&&(!n.firm||n.long&&!n.due||sinceAlone()<WINDOW)&&fits&&(n.shared+n.parked+n.alone<1||room(n))
      // Late: a turn beside others, but only where the machine still has room for one more page.
      // (never beside a turn alone: a timing that had waited 6 minutes started in the middle of another one and spoilt both)
      if(!open&&!((late||beside)&&!n.alone&&fits&&room(n)))return ''
      const as=beside&&!open?'shared':kind;fs.writeFileSync(mine(as),as!=='shared'?'':light()?'lite':lean()?'lean':'');if(born){const b=Math.max(born,Date.now()-GROWN)/1e3;fs.utimesSync(mine(as),b,b)}else born=Date.now();for(const k of as==='alone'?['want','line','shared']:['want','line'])fs.rmSync(mine(k),{force:true})
      return open?'clean':'late'
    })
    if(got){
      fs.rmSync(mine('first'),{force:true})
      const waited=Math.round((Date.now()-t0)/1000)
      if(got==='late')console.log(`gpu: gave up waiting after ${waited} s, sharing the GPU (timings NOT clean)`)
      else if(waited>5)console.log(`gpu: waited ${waited} s for a turn`)
      // Let the previous owner's last frames drain before anything is timed.
      if(kind==='alone')for(let i=0;i<12&&busy()>8;i++)await sleep(500)
      return drop
    }
    // A turn alone that leaves the card idle for 75 s is stuck (its page draws nothing): take the turn back.
    if(Date.now()-looked>5000){
      looked=Date.now();idle=held().alone&&busy()<3?idle+1:0
      if(idle>=15){idle=0;for(const f of fs.readdirSync(dir))if(/^alone-/.test(f)){fs.rmSync(path.join(dir,f),{force:true});console.log(`gpu: ${f} left the card idle for 75 s, its turn is over`)}}
    }
    await sleep(300+Math.random()*300)
  }
}
// The still server (no reloads while files are being edited) when it is up, else the dev server.
export async function port(){
  if(process.env.PORT)return process.env.PORT
  for(const p of [5181,5180,5174])try{if((await fetch(`http://127.0.0.1:${p}/`,{signal:AbortSignal.timeout(1500)})).ok)return p}catch{}
  return 5174
}
