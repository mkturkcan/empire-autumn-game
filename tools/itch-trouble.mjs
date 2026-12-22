// What a visitor of the itch.io edition sees when something goes wrong: node tools/itch-trouble.mjs [scenario ...]
//   nogl      a browser without WebGL 2                    lost      the graphics card gives up in the middle of a drive and comes back
//   lostload  it gives up while loading, thrice            reload    the visitor reloads the page while it is loading
//   hidden    the visitor looks at another tab meanwhile   blocked   the browser forbids the frame to store anything
//   offline   the connection breaks for good while loading, then comes back
// Runs without the graphics card (tools/itch-ask.mjs) and without a turn, on the package itself. Pictures and one line each: temp/itch/trouble.
import {spawn} from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {quiet,without} from './itch-ask.mjs'
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'temp/itch/trouble'),all=['nogl','blocked','reload','hidden','offline','lostload','lost'],todo=process.argv.slice(2).length?process.argv.slice(2):all
fs.mkdirSync(out,{recursive:true})
const wait=ms=>new Promise(r=>setTimeout(r,ms)),serve=env=>new Promise((ok,no)=>{
  const p=spawn(process.execPath,[path.join(root,'tools/itch-test.mjs'),'--serve'],{env:{...process.env,...env},stdio:['ignore','pipe','inherit']});let s=''
  p.stdout.on('data',d=>{s+=d;const m=/the page {2}(\S+)/.exec(s);if(m)ok({url:m[1],end:()=>p.kill()})});p.on('exit',()=>no(Error('no server')))
})
let bad=0
for(const what of todo){
  const srv=await serve({QS:'route=ny23a&title=1',RATE:what==='nogl'||what==='lost'||what==='blocked'?'0':'60'})
  // (Playwright keeps hidden tabs awake; a visitor's browser does not)
  const b=await chromium.launch({channel:'chrome',args:without,ignoreDefaultArgs:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']})
  try{
    const ctx=await b.newContext({viewport:{width:1400,height:880}}),p=await ctx.newPage(),errors=[];let files=0
    p.on('pageerror',e=>errors.push(String(e).slice(0,160)));p.on('console',m=>m.type()==='error'&&errors.push(m.text().slice(0,160)));p.on('requestfinished',()=>files++)
    await p.addInitScript(quiet)
    if(what==='nogl')await p.addInitScript(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return /webgl/.test(k)?null:g.call(this,k,...a)}})
    if(what==='blocked')await p.addInitScript(()=>{for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{configurable:true,get(){throw new DOMException('Access is denied for this document.','SecurityError')}})})
    await p.goto(srv.url);await p.click('#run');const t0=Date.now(),s=()=>((Date.now()-t0)/1e3).toFixed(1)+' s',f=async()=>{for(;;){const g=p.frames().find(x=>/game\.html/.test(x.url()));if(g)return g;await wait(50)}}
    let why='';const said=[],look=async code=>{try{return await (await f()).evaluate(code)}catch(e){why=String(e).split('\n')[0].slice(0,200);return null}}
    const state=()=>look("({text:document.getElementById('loadMessage')?.textContent,cls:document.getElementById('load')?.className,shown:!document.getElementById('load')?.hidden,ready:!!globalThis.__itch?.app?.ready,button:getComputedStyle(document.getElementById('loadAgain')).display!=='none',at:parseFloat(document.getElementById('load').style.getPropertyValue('--loaded')||0),page:globalThis.__itch?.app?.menu.page})")
    const until=async(test,limit=100)=>{for(let i=0;i<limit*8;i++){const v=await state();if(v&&v.shown&&v.text&&said.at(-1)!==v.text&&!/^Ready/.test(v.text))said.push(v.text);if(process.env.DEBUG&&i%40===0)console.log('         ',s(),JSON.stringify(v));if(v&&test(v))return v;await wait(125)}throw Error('waited in vain; last '+JSON.stringify(await state())+' '+why+' '+errors.slice(0,3).join(' | '))}
    const picture=n=>p.screenshot({path:path.join(out,what+(n??'')+'.png')}),tell=(...a)=>console.log(what.padEnd(9),...a)
    const lose="(document.getElementById('world').getContext('webgl2').getExtension('WEBGL_lose_context')||{}).loseContext?.()"
    if(what==='nogl'){const v=await until(v=>v.cls==='error',20);await picture();tell(`after ${s()}, ${files} files: "${v.text}"`+(v.button?' [Try again]':''))}
    if(what==='blocked'){await until(v=>v.ready);await wait(1200);await picture();tell(`the game runs after ${s()}`)}
    if(what==='reload'){await until(v=>v.at>.2);await picture(1);const n=files;await (await f()).evaluate('location.reload()').catch(()=>{});await wait(300);await until(v=>v.at>.02&&v.at<.9,20);await picture(2);await until(v=>v.ready);tell(`reloaded after ${n} files, runs after ${s()}, ${files} files in all`)}
    if(what==='hidden'){
      await until(v=>v.at>.05);const other=await ctx.newPage();await other.goto('about:blank');await other.bringToFront();const vis=await look('document.visibilityState'),a=Date.now()
      await until(v=>v.ready,170);const took=((Date.now()-a)/1e3).toFixed(1);await wait(1500);const v=await state();await p.bringToFront();await wait(1500);await picture();tell(`tab ${vis} while loading: ready after ${took} s in the background, page there "${v.page}", back in front "${(await state()).page}"`)
    }
    if(what==='offline'){
      await until(v=>v.at>.06);const line=on=>look(`fetch('/line/${on?'on':'off'}').then(()=>1)`);await line(false);const v=await until(v=>/again|error/.test(v.cls),60);await picture();const n=said.slice(-2).join(' / ')
      await wait(1500);await line(true);const g=await f();if((await state()).button)await g.click('#loadAgain').catch(()=>{});await until(v=>v.ready);tell(`"${n}"${v.button?' [Try again]':''}; line back, runs after ${s()}`)
    }
    if(what==='lostload'){
      await until(v=>v.at>.4);await look(lose);await wait(350);const one=(await state())?.text;await picture(1);await wait(1000);await until(v=>v.at>.4&&!v.ready,60);await look(lose);await wait(350);const two=(await state())?.text;await wait(1800);await until(v=>v.at>.4&&!v.ready,60);await look(lose);const v=await until(v=>v.cls==='error',30);await picture(2)
      tell(`first time "${one}", second "${two}", third "${v.text}"`+(v.button?' [Try again]':''))
    }
    if(what==='lost'){
      await until(v=>v.ready);await wait(1000);await look(lose);await wait(800);const v=await state();await picture();await look("(document.getElementById('world').getContext('webgl2').getExtension('WEBGL_lose_context')||{}).restoreContext?.()")
      const a=Date.now();await wait(1500);await until(v=>v.ready);tell(`"${v.text}"${v.button?' [Try again]':''}; card back, runs again ${((Date.now()-a)/1e3).toFixed(1)} s later`)
    }
    const rest=[...new Set(errors)].filter(e=>!/ERR_INTERNET|Failed to load resource|CONTEXT_LOST/.test(e));if(rest.length)console.log('          errors: '+rest.slice(0,4).join('\n                  '))
    if(said.length)console.log('          texts:  '+said.slice(0,14).join(' · '))
  }catch(e){bad++;console.log(what.padEnd(9),'FAULT',String(e).split('\n')[0].slice(0,400))}
  await b.close().catch(()=>{});srv.end()
}
process.exit(bad?1:0)
