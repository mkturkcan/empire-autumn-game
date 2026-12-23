// The worker of anticipo.js: compiles the programs of a road in a graphics context of its own, only so that the browser remembers them.
let lanes=6,held=false,stopped=false,open=0
const nap=ms=>new Promise(r=>setTimeout(r,ms)),say=m=>postMessage(m)
self.onmessage=({data})=>{if(data.lanes!=null)lanes=data.lanes;if(data.held!=null)held=data.held;if(data.stop)stopped=true;if(data.url)go(data).catch(e=>say({over:1,why:String(e?.message??e)}))}
async function list(url){
  for(let i=0;;i++)try{const r=await fetch(url,{priority:'high'});if(!r.ok)throw Error(r.status);return await r.json()}catch(e){if(i>3)throw e;await nap(500*2**i)}
}
async function go({url,key,few:most}){
  const gl=new OffscreenCanvas(1,1).getContext('webgl2',{powerPreference:'high-performance',antialias:false,alpha:false,depth:false,stencil:false}),DONE=0x91B1
  if(!gl?.getExtension('KHR_parallel_shader_compile'))return say({over:1,why:'not side by side'})
  const {l,t,s,e}=await list(url),lines=l.split('\n'),all=s[key]
  if(!all)return say({over:1,why:'no list'})
  // (what a context may do is part of the name under which a program is remembered)
  for(const n of e)gl.getExtension(n)
  const text=i=>{const r=t[i],o=[];for(let k=0;k<r.length;k+=2)for(let j=0;j<r[k+1];j++)o.push(lines[r[k]+j]);return o.join('\n')},size=i=>{const r=t[i];let n=0;for(let k=1;k<r.length;k+=2)n+=r[k];return n}
  // 0 what the start waits for, the longest at the head; 1 what is linked right after it (poi.js); 2 the long ones that take over (staffetta.js); 3 the rest
  const weight=x=>20+(size(x[1])/900)**2*20,todo=[0,1,2,3].flatMap(g=>all.filter(x=>x[2]===g).sort((a,b)=>g?0:size(b[1])-size(a[1]))),sum=[0,0,0,0],did=[0,0,0,0],n=[0,0,0,0],of=[0,0,0,0]
  if(most)todo.length=Math.min(most,todo.length)
  for(const x of todo){sum[x[2]]+=weight(x);of[x[2]]++}
  const t0=performance.now(),tell=name=>say({n,of,open,part:sum.map((v,i)=>v?did[i]/v:1),ms:performance.now()-t0,name});tell()
  let sure=false,missed=0
  // (a sign of life: the longest one alone may keep the browser busy for a minute)
  const beat=setInterval(()=>tell(),2000)
  const link=async([v,f,,at])=>{
    const q=gl.createProgram(),from=performance.now();let name='';open++
    for(const i of [v,f]){const src=text(i),o=gl.createShader(/\bgl_Position\b/.test(src)?gl.VERTEX_SHADER:gl.FRAGMENT_SHADER);name||=/#define SHADER_NAME (.+)/.exec(src)?.[1]??'';gl.shaderSource(o,src);gl.compileShader(o);gl.attachShader(q,o);gl.deleteShader(o)}
    for(const [i,k] of at||[])gl.bindAttribLocation(q,i,k)
    gl.linkProgram(q)
    for(let k=0;!gl.getProgramParameter(q,DONE);k++){if(gl.isContextLost())throw Error('context lost');await nap(k<40?4:16)}
    gl.getProgramParameter(q,gl.LINK_STATUS) // (only now the browser puts it away)
    gl.deleteProgram(q);open--;return [performance.now()-from,name]
  }
  // What the start does not wait for goes two at a time, the short ones of the light game four: whoever leaves for another road waits until those under way
  // are through (anticipo.js). The crumpled sheet of the full game, longest of all, only when the page allows it.
  const light=key.endsWith('-'),few=g=>g?g===1&&light?4:2:24
  const lane=async k=>{for(;todo.length&&!stopped;){
    const i=held&&!light?todo.findIndex(x=>x[2]!==1):0
    if(i<0||k>=Math.min(lanes,few(todo[i][2]))){await nap(200);continue}
    const x=todo.splice(i,1)[0],[ms,name]=await link(x)
    // Does this browser remember at all? If two of them take as long again, all of this is for nothing. (the better of two tries: the machine may be busy)
    if(!sure&&ms>400){
      const again=Math.min((await link(x))[0],(await link(x))[0])
      if(again<.5*ms)sure=true;else if(++missed>1&&!sure){stopped=true;return say({over:1,why:'no memory: '+Math.round(ms)+' ms, again '+Math.round(again)})}
    }
    n[x[2]]++;did[x[2]]+=weight(x);tell(name)
  }}
  await Promise.all(Array.from({length:24},(_,k)=>lane(k)));clearInterval(beat);if(!stopped)say({over:1,why:'',ms:performance.now()-t0})
  gl.getExtension('WEBGL_lose_context')?.loseContext()
}
