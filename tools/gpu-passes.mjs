// Where does the GPU time of a frame go? Times every draw on the GPU while driving and adds it up
// by pass and by module, then shows what the slowest frames were made of. About 40 s per road.
// Usage: node tools/gpu-passes.mjs <road> [d:weather[:style] ...]     (weather 3 dry, 1 after rain, 2 rain, 4 snow)
// Env: PORT, FRAMES (40), SCALE (1.1), TOP (26 rows), QS extra URL parameters, GROUP=1 groups by module only.
// Draws overlap on a real GPU, so the sum runs somewhat over the true frame time printed by
// tools/perf-probe.mjs: use this to see shares and before/after of ONE item, not the frame rate.
import {gpu,port,chrome} from './gpu.mjs'
const [route='ny23a',...rest]=process.argv.slice(2),spots=(rest.length?rest:['3000:3','3000:2','3000:4']).map(s=>{const [d,w='3',style='afternoon']=s.split(':');return {d:+d,w:+w,style}})
const free=await gpu('alone'),PORT=await port(),W=+(process.env.WIDTH||3840),H=+(process.env.HEIGHT||2160)
const browser=await chrome({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio','--disable-gpu-vsync','--disable-frame-rate-limit',`--window-size=${W},${H}`]})
try{
  const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1})
  page.on('pageerror',e=>console.log('page error',String(e).slice(0,200)))
  await page.goto(`http://localhost:${PORT}/?route=${route}${process.env.QS?'&'+process.env.QS:''}`)
  await page.waitForFunction('window.app&&window.app.ready',null,{timeout:420000})
  await page.evaluate(async scale=>{
    const {app,game}=window,{profiles}=await import('/src/fidelity.js'),r=game.r,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    app.prefs.quality=profiles.length-1;app.prefs.frameLimit=2;app.prefs.dynamic=true;app.plan=null;app.quality()
    app.plan.floor=app.plan.maxScale=app.plan.initial=app.autoScale=scale;app.quality();app.workTimer.begin=()=>false
    // Which module owns a mesh: the property of the game object it hangs under.
    const owner=new Map(),mark=(o,n)=>o?.traverse?.(m=>{if(!owner.has(m))owner.set(m,n)})
    const scan=()=>{owner.clear();for(const [k,v] of Object.entries(game)){if(!v||typeof v!=='object'||k==='scene')continue
      for(const o of [v,v.root,v.group,v.mesh,...(Array.isArray(v)?v:[])])if(o?.isObject3D&&o!==game.scene&&!o.isCamera&&!o.isScene)mark(o,k)
      if(!v.isObject3D&&!Array.isArray(v)&&!v.isTexture)for(const [k2,o] of Object.entries(v))for(const q of Array.isArray(o)?o:[o])if(q?.isObject3D&&q!==game.scene&&!q.isScene&&!q.isCamera&&q.parent)mark(q,k+'.'+k2)}}
    const targets=()=>{const m=new Map(),add=(v,n)=>{if(v?.isRenderTarget&&!m.has(v))m.set(v,n)};for(const [k,v] of Object.entries(game)){add(v,k);if(v&&typeof v==='object'&&!v.isObject3D&&!v.isTexture)for(const [k2,o] of Object.entries(v)){add(o,k+'.'+k2);if(Array.isArray(o))o.forEach((q,i)=>add(q,k+'.'+k2+i))}};return m}
    const S=window.__g={on:false,open:[],frame:0};let names
    const draw=r.renderBufferDirect.bind(r)
    r.renderBufferDirect=(c,s,g,m,o,gr)=>{
      if(!S.on)return draw(c,s,g,m,o,gr)
      const t=r.getRenderTarget(),pass=t?(names.get(t)||`rt ${t.width}x${t.height}`):'screen'
      const own=owner.get(o)||o.name||o.parent?.name||m.name||m.type
      const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);draw(c,s,g,m,o,gr);gl.endQuery(ext.TIME_ELAPSED_EXT)
      S.open.push([q,S.frame,pass,own,o.name||m.name||''])}
    const d=game.draw.bind(game);game.draw=(...a)=>{const x=d(...a);if(S.on)S.frame++;gl.finish();return x}
    window.__start=()=>{scan();names=targets();S.open=[];S.frame=0;S.on=true}
    window.__read=async()=>{S.on=false;gl.finish();await new Promise(z=>setTimeout(z,300))
      const out=S.open.filter(([q])=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)).map(([q,f,p,o,n])=>{const v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q);return [f,p,o,n,v]});return {frames:S.frame,out}}
  },+(process.env.SCALE||1.1))
  await page.mouse.click(W/2,H/2);for(const k of ['Enter','Enter']){await page.keyboard.press(k);await page.waitForTimeout(400)}
  await page.keyboard.down('KeyW')
  for(const s of spots){
    await page.evaluate(s=>{const {app,game}=window;app.restart(s.d,'drive');game.rig.weather=s.w;if(!app.state.autopilot)app.state.toggleCruise?.()},s)
    await page.waitForTimeout(3000)
    await page.evaluate(()=>window.__start())
    await page.waitForFunction(n=>window.__g.frame>=n,+(process.env.FRAMES||40),{timeout:60000,polling:50})
    const {frames,out}=await page.evaluate(()=>window.__read())
    const by=new Map(),pass=new Map(),fr=new Map()
    for(const [f,p,o,n,v] of out){const k=p+' · '+o+(process.env.GROUP||!n||n===o?'':' · '+n);const b=by.get(k)||[0,0];b[0]+=v;b[1]++;by.set(k,b);pass.set(p,(pass.get(p)||0)+v);const q=fr.get(f)||new Map();q.set(p,(q.get(p)||0)+v);fr.set(f,q)}
    const sum=[...pass.values()].reduce((a,b)=>a+b,0)/frames
    console.log(`\n=== ${route} d${s.d} ${{1:'after rain',2:'rain',3:'dry',4:'snow'}[s.w]}  ${frames} frames, sum of draws ${sum.toFixed(2)} ms/frame`)
    console.log('PASSES  '+[...pass].sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,v])=>`${k} ${(v/frames).toFixed(2)}`).join('  |  '))
    for(const [k,[v,n]] of [...by].sort((a,b)=>b[1][0]-a[1][0]).slice(0,+(process.env.TOP||26)))console.log(`${(v/frames).toFixed(3).padStart(7)} ms  ×${(n/frames).toFixed(1).padStart(5)}  ${k}`)
    const tot=[...fr].map(([f,m])=>[f,[...m.values()].reduce((a,b)=>a+b,0),m]).sort((a,b)=>b[1]-a[1]),med=tot[tot.length>>1]?.[1]
    console.log(`slowest frames (median ${med?.toFixed(1)}): `+tot.slice(0,3).map(([f,t,m])=>`#${f} ${t.toFixed(1)} ms = ${[...m].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,v])=>k+' '+v.toFixed(1)).join(', ')}`).join('  ||  '))
  }
}finally{await browser.close();free()}
