// The first picture, in small pieces. Every program draws for the first time in it, and only then does the graphics driver finish it: on a first
// visit, with nothing in the driver's own store, that took 10 to 24 s in one piece (Dec 22, processor busy), and Chrome ends a graphics process
// that gives no answer for about 15 s. So the first draw of each new program closes its piece of work, and a fence behind it tells the loading
// bar how far the card has come.
export async function primo(gl,draw,tell,limit=9e4){
  const old={},seen=new Set(),fences=[],put=(name,f)=>{old[name]=Object.getOwnPropertyDescriptor(gl,name);gl[name]=f}
  const use=gl.useProgram
  let now=gl.getParameter(gl.CURRENT_PROGRAM)
  put('useProgram',p=>{now=p;return use.call(gl,p)})
  for(const name of ['drawArrays','drawElements','drawRangeElements','drawArraysInstanced','drawElementsInstanced']){
    const own=gl[name]
    put(name,(...a)=>{
      own.apply(gl,a)
      if(seen.has(now))return
      seen.add(now)
      const s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(s)fences.push(s)
      gl.flush()
    })
  }
  try{draw()}finally{for(const name in old)if(old[name])Object.defineProperty(gl,name,old[name]);else delete gl[name]}
  const all=fences.length,began=performance.now();let told=-1,at=0
  while(fences.length&&!gl.isContextLost()&&performance.now()-began<limit){
    await new Promise(done=>setTimeout(done,12))
    while(fences.length&&gl.getSyncParameter(fences[0],gl.SYNC_STATUS)===gl.SIGNALED)gl.deleteSync(fences.shift())
    // (only what is new; and once a second that it is still going on)
    if(fences.length!==told||performance.now()-at>1e3){told=fences.length;at=performance.now();tell?.(1-told/Math.max(1,all))}
  }
  for(const s of fences)gl.deleteSync(s)
  return {programs:all,ms:performance.now()-began}
}
// Builders that take long are generators (function*): they pause after every house, brook or rock. fette() runs one in slices, so that the page answers a
// pointer or a key on the front page while the world behind it is being built (houses .8 s, places .5, far land .7, brooks 1.6 in one piece before, Dec 22).
// A builder that yields a promise waits for it (cantina.js, satt). No waiting for the next picture: the browser takes what it needs in between. intera() runs one to its end at once, for tests and tools.
const free=globalThis.scheduler?.yield?()=>globalThis.scheduler.yield():()=>new Promise(done=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();done()};c.port2.postMessage(0)})
export async function fette(job,slice=10){
  for(let t=performance.now();;){const r=job.next();if(r.done)return r.value;if(r.value?.then){await r.value;t=performance.now()}else if(performance.now()-t>slice){await free();t=performance.now()}}
}
// Work that nobody waits for: a piece at a time, and only when the page has nothing else to do.
export const quando=globalThis.scheduler?.postTask?()=>globalThis.scheduler.postTask(()=>{},{priority:'background'}):()=>new Promise(done=>setTimeout(done,4))
export const intera=job=>{for(;;){const r=job.next();if(r.done)return r.value}}
// The landscape, too, is built in pieces: between two of them the page answers and the loading bar moves. In one piece (11 s on a fast computer,
// Dec 22) a browser asks whether to close the page that "does not respond" as soon as somebody presses a key.
let last=0
export async function respiro(name){
  const now=performance.now()
  globalThis.__stradaBootTrace?.('built',name,Math.round(now-last))
  if(now-last>40)await new Promise(done=>{
    if(document.hidden){const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();done()};c.port2.postMessage(0)}
    else{requestAnimationFrame(()=>setTimeout(done));setTimeout(done,60)}
  })
  last=performance.now()
}
