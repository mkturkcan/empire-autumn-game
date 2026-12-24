// Riserva (reserve): what happens after the browser has closed the game. iOS ends a page that takes more memory than it may have and says nothing about it: Safari
// loads the page again, and it would end at the same place. So every start on a phone leaves a mark in this browser with the stage it has reached, and takes it away
// when the page is left or goes to the background (there a phone may close whatever it likes). A mark that is still there at the next start says that the page has died
// in front of somebody. Then the next smaller form of the phone's column comes (FORME in apparecchi.js), and stays for a month.
//   forma(n)   which of the n forms this start gets; leggero.js asks once. Without that question (a PC, a Mac, a tool) nothing is marked.
//   segna(s)   the start has reached this stage (attesa.js, main.js)
//   caduta()   the graphics process has gone while somebody was looking (main.js): the page loads again by itself, and that counts as well
//   cede(k)    the graphics driver refuses one of this form's programs (main.js): form k at once, the first one with the short programs. False: this is one of them, or nothing is marked here
//   nota       one line for the loading screen, or ''; ultima: where the last start ended, for a report
// Where nothing can be kept (a browser that denies a frame its store) nobody would ever know: there the first smaller form is the first one.
// For tests: ?forma=1, ?forma=2; nothing is marked then.
// STAND: one more when a new version needs clearly less memory than the one before. Everybody begins with the full form again.
const KEY='empire-autumn-riserva',STAND=2,DAYS=30,{min}=Math
const doc=globalThis.document,read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}}
let mark=null,own=0,last=0
export let nota='',ultima=null
const run=()=>({stage:mark.stage,s:Math.round((Date.now()-mark.t0)/1000),road:mark.road,...(mark.gone&&{gone:1})})
const put=on=>{if(mark)try{localStorage.setItem(KEY,JSON.stringify({stand:STAND,at:Date.now(),form:own,...(ultima&&{ultima}),...(on&&{run:run()})}))}catch{}}
export function forma(n,now=Date.now()){
  const q=new URLSearchParams(globalThis.location?.search||''),wish=q.get('forma'),fit=v=>Math.max(0,Math.min(n-1,Math.floor(+v)||0));last=n-1
  if(wish!=null)return own=fit(wish)
  try{localStorage.setItem(KEY+'-try','1');localStorage.removeItem(KEY+'-try')}catch{return own=fit(1+(Number(q.get('lost'))||0))} // (lost: main.js counts there how often the graphics have gone)
  const was=read(),fresh=was.stand===STAND&&now-was.at<DAYS*864e5
  if(fresh){
    own=fit(was.form);ultima=was.ultima||null
    if(was.run){
      ultima={...was.run,form:own,at:was.at};own=fit(own+1)
      nota='Lighter graphics this time: '+(was.run.gone?'the graphics driver stopped ':'the browser closed the game ')+(ultima.stage==='Driving'?`after ${ultima.s} s of driving`:`at “${ultima.stage}”`)
    }
  }
  mark={t0:now,stage:'Loading the road',road:q.get('route')||undefined};put(true)
  if(doc){
    doc.addEventListener('visibilitychange',()=>put(!doc.hidden||!!mark.gone)) // (a page that loads again is hidden for a moment first, after pagehide: the mark of a lost driver was wiped there)
    globalThis.addEventListener('pagehide',()=>put(!!mark.gone))
    globalThis.addEventListener('pageshow',e=>{if(e.persisted)put(true)})
  }
  return own
}
export function segna(stage){
  if(!mark||mark.stage===stage)return
  mark.stage=stage
  if(stage==='Driving'){mark.t0=Date.now();setInterval(()=>{if(!doc?.hidden)put(true)},1e4).unref?.()} // (from here on the seconds count the drive)
  if(!doc?.hidden)put(true)
}
export function caduta(){if(mark&&!doc?.hidden){mark.gone=1;put(true)}}
export function cede(k){if(!mark||!(k>own))return false;own=min(last,k)-1;mark.gone=1;put(true);return true}
