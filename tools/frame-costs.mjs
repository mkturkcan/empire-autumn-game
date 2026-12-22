// What costs most in a frame? Three looks at a page that is already driving; tools/road-table.mjs takes them inside its turn alone.
//   card(page,frames)       every draw timed on the card, summed by pass and by module: 25th percentile over the frames, times how often it runs.
//                           Draws overlap on a real card, so the sum runs somewhat over the true frame.
//   processor(page,cdp,ms)  sampling profile of the main thread, ms per frame by function
//   pace(page,ms)           frame to frame as the driver has it: no read-back, processor and card overlap. Names every WebGL call that made the
//                           main thread wait, which the timing tools cannot see because they empty the queue after each frame.
import fs from 'node:fs'
import path from 'node:path'
const pct=(a,p)=>{const b=[...a].sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.floor(b.length*p))]??0}
export async function card(page,frames=30){
  const out=await page.evaluate(async n=>{
    const {game}=window,r=game.r,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),owner=new Map(),names=new Map(),open=[]
    const mark=(o,k)=>o?.traverse?.(m=>{if(!owner.has(m))owner.set(m,k)}),target=(v,k)=>{if(v?.isRenderTarget&&!names.has(v))names.set(v,k)}
    for(const [k,v] of Object.entries(game)){if(!v||typeof v!=='object'||k==='scene')continue
      target(v,k);for(const o of [v,v.root,v.group,v.mesh,...(Array.isArray(v)?v:[])])if(o?.isObject3D&&o!==game.scene&&!o.isCamera&&!o.isScene)mark(o,k)
      if(!v.isObject3D&&!v.isTexture)for(const [k2,o] of Object.entries(v))for(const q of Array.isArray(o)?o:[o]){target(q,k+'.'+k2);if(!Array.isArray(v)&&q?.isObject3D&&q!==game.scene&&!q.isScene&&!q.isCamera&&q.parent)mark(q,k+'.'+k2)}}
    const draw=r.renderBufferDirect,frame=game.draw;let f=0
    const done=new Promise(z=>{game.draw=function(...a){
      r.renderBufferDirect=function(c,s,g,m,o,gr){
        const t=r.getRenderTarget(),pass=t?names.get(t)||`rt ${t.width}x${t.height}`:'screen',name=(o.name||m.name||'').replace(/\d+(\.\d+)?/g,'#'),own=owner.get(o)||name||o.parent?.name||m.type,tri=r.info.render.triangles,q=gl.createQuery()
        gl.beginQuery(ext.TIME_ELAPSED_EXT,q);draw.call(r,c,s,g,m,o,gr);gl.endQuery(ext.TIME_ELAPSED_EXT);open.push([q,f,pass,own,name,r.info.render.triangles-tri])}
      const x=frame.apply(game,a);r.renderBufferDirect=draw;gl.finish();if(++f>=n){game.draw=frame;z()}return x}})
    await done;await new Promise(z=>setTimeout(z,250))
    return open.filter(([q])=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)).map(([q,...e])=>{const v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q);return [...e,v]})
  },frames)
  const n=Math.max(1,new Set(out.map(o=>o[0])).size),sums=()=>{const m=new Map();m.add=(k,f,v,t)=>{let e=m.get(k);if(!e)m.set(k,e={f:new Map(),n:0,t:0});e.f.set(f,(e.f.get(f)||0)+v);e.n++;e.t+=t};m.rows=()=>[...m].map(([k,e])=>[k,pct(e.f.values(),.25)*e.f.size/n,e.n/n,e.t/n/1e6]).sort((a,b)=>b[1]-a[1]);return m}
  const passes=sums(),modules=sums(),rows=sums()
  for(const [f,p,o,name,t,v] of out){passes.add(p,f,v,t);modules.add(p+' · '+o,f,v,t);rows.add(p+' · '+o+(name&&name!==o?' · '+name:''),f,v,t)}
  return {frames:n,passes:passes.rows(),modules:modules.rows(),rows:rows.rows()}
}
export async function processor(page,cdp,ms=2500){
  await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:200})
  await page.evaluate(()=>{const {game}=window,d=game.draw;window.__n=0;game.draw=function(...a){window.__n++;return d.apply(game,a)};window.__undo=()=>{game.draw=d}})
  await cdp.send('Profiler.start');await page.waitForTimeout(ms);const {profile}=await cdp.send('Profiler.stop'),n=Math.max(1,await page.evaluate(()=>{window.__undo();return window.__n}))
  const node=new Map(profile.nodes.map(x=>[x.id,x])),whole=new Map(),self=new Map(),under=new Map(),plus=(m,k,v)=>m.set(k,(m.get(k)||0)+v)
  for(const x of profile.nodes)for(const c of x.children||[])node.get(c).up=x
  const own=x=>{const c=x.callFrame,f=c.url.match(/\/src\/([\w-]+\.js)/)?.[1];return f?`${f} ${c.functionName||'(line '+(c.lineNumber+1)+')'}`:''}
  profile.samples.forEach((id,i)=>{const dt=(profile.timeDeltas[i]||0)/1000,x=node.get(id),c=x.callFrame;if(/^\((idle|program|root)\)$/.test(c.functionName))return
    const seen=new Set();let first='';for(let y=x;y;y=y.up){const k=own(y);if(k){first||=k;if(!seen.has(k)){seen.add(k);plus(whole,k,dt)}}}
    plus(self,own(x)||(/three|chunk-/.test(c.url)?'three ':'')+(c.functionName||'?'),dt);plus(under,first||'(none of ours)',dt)})
  const top=m=>[...m].map(([k,v])=>[k,v/n]).sort((a,b)=>b[1]-a[1])
  return {frames:n,whole:top(whole),self:top(self),under:top(under)}
}
export async function pace(page,ms=3000){
  const F=await page.evaluate(ms=>new Promise(done=>{
    const {game}=window,gl=game.r.getContext(),P=WebGL2RenderingContext.prototype,own=[],F=[],S=window.__s;let cur=null,last=0;const was=S?.free;if(S)S.free=true
    for(const n of Object.getOwnPropertyNames(P)){let f;try{f=gl[n]}catch{continue}if(typeof f!=='function'||n==='constructor')continue
      const had=Object.prototype.hasOwnProperty.call(gl,n);own.push([n,had,f])
      gl[n]=function(...a){const t=performance.now(),x=f.apply(gl,a),e=performance.now()-t;if(e>.25&&cur){const w=new Error().stack.split('\n').map(s=>s.match(/at (?:new )?(\S*) ?\(?.*\/src\/([\w-]+\.js)[^:]*:(\d+)/)).filter(Boolean)[0];cur.waits.push([n,e,w?w[2]+' '+w[1]:'?'])}return x}}
    const draw=game.draw,seen=()=>[game.nature.last,game.erba?.near?.center?.x,game.erba?.far?.center?.x,game.farMark,game.lightMark,game.index],label=['survey','grass near','grass far','far shadow','near shadow','chunk']
    game.draw=function(...a){const b=seen(),t=performance.now(),x=draw.apply(game,a);if(cur){cur.draw=performance.now()-t;const e=seen();cur.ev=label.filter((_,i)=>e[i]!==b[i])}return x}
    const raf=window.requestAnimationFrame.bind(window),t0=performance.now()
    const f=()=>{const t=performance.now();if(cur){cur.dt=t-last;F.push(cur)}last=t;cur={dt:0,draw:0,waits:[],ev:[]};if(t-t0<ms)raf(f);else{for(const [n,had,f] of own)if(had)gl[n]=f;else delete gl[n];game.draw=draw;if(S)S.free=was;cur=null;done(F.slice(4))}};raf(f)}),ms)
  const by=new Map();for(const f of F)for(const [n,e,o] of f.waits){const k=o+' → '+n,b=by.get(k)||[0,0,0];b[0]+=e;b[1]++;b[2]=Math.max(b[2],e);by.set(k,b)}
  return {frames:F.length,ms:pct(F.map(f=>f.dt),.5),low:pct(F.map(f=>f.dt),.99),longest:pct(F.map(f=>f.dt),1),draw:pct(F.map(f=>f.draw),.5),waits:[...by].sort((a,b)=>b[1][0]-a[1][0]),slow:F.slice().sort((a,b)=>b.dt-a.dt).slice(0,6)}
}
// The three looks as text, for a log.
export const cardText=(c,{top=22,want=null}={})=>{const line=([k,v,n,t])=>`${k} ${v.toFixed(2)} (${n<10?n.toFixed(1):n.toFixed(0)} draws, ${t.toFixed(2)} M)`
  return `    card by pass: ${c.passes.slice(0,12).map(line).join(' | ')}\n    card by module: ${c.modules.slice(0,top).map(line).join(' | ')}\n    card by mesh: ${c.rows.slice(0,top).map(line).join(' | ')}`+(want?`\n    asked for: ${c.rows.filter(r=>want.test(r[0])).map(line).join(' | ')}`:'')}
export const processorText=p=>{const l=(m,k)=>m.slice(0,k).map(([a,v])=>`${a} ${v.toFixed(2)}`).join(', ');return `    processor, ms per frame, with what they call: ${l(p.whole,34)}\n    processor, single functions: ${l(p.self,20)}\n    three.js and the browser on behalf of: ${l(p.under,12)}`}
export const paceText=p=>`    as driven, without a read-back: ${p.frames} frames, median ${p.ms.toFixed(1)} ms ${(1000/p.ms).toFixed(0)} fps, slowest 1 % ${p.low.toFixed(1)} ms ${(1000/p.low).toFixed(0)} fps, longest ${p.longest.toFixed(1)}, draw() ${p.draw.toFixed(1)}\n      waits: ${p.waits.slice(0,8).map(([k,[s,n,m]])=>`${k} ${s.toFixed(0)} ms in ${n} (longest ${m.toFixed(1)})`).join(', ')||'none over .25 ms'}\n      longest frames: ${p.slow.map(f=>`${f.dt.toFixed(1)}=draw ${f.draw.toFixed(1)} [${f.ev.join(', ')||'-'}]${f.waits.length?' waits '+f.waits.sort((a,b)=>b[1]-a[1]).slice(0,2).map(([n,e,o])=>`${o} ${n} ${e.toFixed(1)}`).join(' + '):''}`).join(', ')}`
