// The finished package beside the source: the same place, weather and hour from both, and how far the two pictures differ. The package shows other files than the source
// (tools/itch-pack.mjs), so a fault in making them is seen here only: up to version 11.1 hardly a puddle stood on its roads, and no test picture out of the source showed it.
//   node tools/itch-test.mjs --serve                                   in a second window: prints the address of the package
//   URL=http://127.0.0.1:<port>/html/.../index.html node tools/itch-pair.mjs <folder> [mac|pc|phone] [road:metres:sky:weather[:view] ...]
//   OLD=<address of an earlier package>                                instead of the source: what has changed since then
// sky 0 morning, 1 afternoon, 2 sunset; weather 1 after rain, 2 rain, 3 dry, 4 snow, 5 storm. Without places: one of each weather on five roads.
// Both draw all the time: a page that is not in front draws only when something changes, and the light on the grass needs some frames to settle.
// Writes <folder>/<form>-<place>.jpg, the source on the left. Prints, in steps of 255: the mean of each colour (package less source), the contrast of fine detail in percent of the
// source's, and the part of the picture (of 16 x 9) that is farthest off. Cars, wind and drops are never the same twice; from about 12 on a part is worth a look. Ends with 1 above LIMIT (20).
import fs from 'node:fs'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
const forms={
  mac:{query:'lite=1&metal=1&power=2.4',quality:1,page:{viewport:{width:1600,height:900}}},
  pc:{query:'lite=0&power=12',quality:3,page:{viewport:{width:1600,height:900}}},
  phone:{query:'lite=1&metal=1&power=.3',quality:0,page:{viewport:{width:844,height:390},deviceScaleFactor:2,hasTouch:true}}
}
const [out='temp/itch/pair',...rest]=process.argv.slice(2),form=rest.find(a=>forms[a])??'mac',f=forms[form],E=process.env,LIMIT=+(E.LIMIT||20)
const places=rest.filter(a=>a.includes(':'));if(!places.length)places.push('ny73:4435:1:2','ny23a:5560:1:1','whiteface:5300:1:4','ny218:4480:0:3','ny9n:4708:2:5')
if(!E.URL){console.error('URL= the address of the package (node tools/itch-test.mjs --serve)');process.exit(2)}
fs.mkdirSync(out,{recursive:true})
const open=()=>chrome({args:['--enable-gpu','--use-angle=d3d11','--mute-audio','--ignore-gpu-blocklist']}),free=await gpu('shared'),PORT=E.OLD?0:await port(),b=await open(),roads=[...new Set(places.map(p=>p.split(':')[0]))];let bad=0
// One road from one of the two: its pictures, by place. (A browser for each: of several pages in one, only the front one is drawn.)
async function visit(url,road){
  const own=await open(),p=await own.newPage(f.page),shots={};try{
    await p.addInitScript(()=>localStorage.setItem('empire-autumn-prologo','1'));await p.goto(`${url}?route=${road}&${f.query}`)
    let F=null;for(let t=Date.now();!F;){for(const x of p.frames())if(await x.evaluate(()=>!!(window.app??window.__itch?.app)?.ready).catch(()=>false))F=x;if(!F){if(Date.now()-t>240e3)throw Error(road+' never ready at '+url);await p.waitForTimeout(250)}}
    await F.addStyleTag({content:'*{visibility:hidden!important}#world{visibility:visible!important}'})
    for(const place of places.filter(x=>x.startsWith(road+':'))){
      const [,d,sky,weather,view]=place.split(':').map(Number)
      await F.evaluate(([q,d,sky,weather,view])=>{const a=window.app??window.__itch.app;window.__pair??=setInterval(()=>a.invalidate(),8);if(a.scuola?.on)a.scuola.end(true);a.prefs.quality=q;a.prefs.dynamic=false;a.prefs.sky=sky;a.prefs.weather=weather;a.prefs.camera=view||0;a.applyPrefs();a.state.reset(d);a.state.vel=0;a.game.force=true;a.invalidate?.()},[f.quality,d,sky,weather,view])
      await p.waitForTimeout(6000);await F.waitForFunction(()=>{const x=window.__itch?.affinato;return !x||x.done+x.failed>=x.groups},null,{timeout:60e3,polling:500}).catch(()=>console.log(road,'the fine pictures were not all there after a minute'))
      await F.evaluate(d=>{const a=window.app??window.__itch.app;a.state.reset(d);a.state.vel=0},d);await p.waitForTimeout(2500);shots[place]=await p.screenshot({type:'png'})
    }
  }finally{await own.close()}
  return shots
}
const desk=await b.newPage()
const compare=(a,z)=>desk.evaluate(async files=>{
  const [A,B]=await Promise.all(files.map(async s=>createImageBitmap(await (await fetch('data:image/png;base64,'+s)).blob()))),w=A.width,h=A.height,X=16,Y=9
  const data=(i,W,H)=>{const g=new OffscreenCanvas(W,H).getContext('2d');g.imageSmoothingQuality='high';g.drawImage(i,0,0,W,H);return g.getImageData(0,0,W,H).data},mean=d=>[0,1,2].map(c=>{let s=0;for(let i=c;i<d.length;i+=4)s+=d[i];return s/(d.length/4)})
  const [a,z]=[data(A,w,h),data(B,w,h)],[m,n]=[mean(a),mean(z)]
  const fine=d=>{let s=0;for(let y=1;y<h;y++)for(let x=1,i=4*(y*w+1)+1;x<w;x++,i+=4){const e=d[i]-d[i-4],f=d[i]-d[i-4*w];s+=e*e+f*f}return s}
  const block=d=>{const o=new Float64Array(X*Y*3),n=new Float64Array(X*Y);for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){const k=(y*Y/h|0)*X+(x*X/w|0);n[k]++;for(let c=0;c<3;c++)o[k*3+c]+=d[i+c]}return o.map((v,i)=>v/n[i/3|0])},P=block(a),Q=block(z);let far=[0,0,0];for(let k=0;k<X*Y;k++){const e=Math.hypot(P[k*3]-Q[k*3],P[k*3+1]-Q[k*3+1],P[k*3+2]-Q[k*3+2])/Math.sqrt(3);if(e>far[0])far=[e,k%X,k/X|0]}
  const c=new OffscreenCanvas(w*2+8,h),g=c.getContext('2d');g.drawImage(A,0,0);g.drawImage(B,w+8,0);const url=await new Promise(async ok=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.readAsDataURL(await c.convertToBlob({type:'image/jpeg',quality:.88}))})
  return {less:n.map((v,i)=>+(v-m[i]).toFixed(1)),fine:Math.round(100*Math.sqrt(fine(z)/fine(a))),far:[+far[0].toFixed(1),far[1],far[2]],url}
},[a,z].map(x=>x.toString('base64')))
const jobs=roads.slice(),work=async()=>{for(let road;road=jobs.shift();)try{
  const [src,pack]=await Promise.all([visit(E.OLD||`http://localhost:${PORT}/`,road),visit(E.URL,road)])
  for(const place of Object.keys(src)){const r=await compare(src[place],pack[place]),name=`${form}-${place.replaceAll(':','-')}.jpg`;fs.writeFileSync(path.join(out,name),Buffer.from(r.url,'base64'));if(r.far[0]>LIMIT)bad++
    console.log(`${form} ${place.padEnd(20)} colour ${r.less.map(v=>(v>0?'+':'')+v).join(' ')}   detail ${r.fine} %   farthest ${r.far[0]} at ${r.far[1]},${r.far[2]}${r.far[0]>LIMIT?'   LOOK':''}`)}
}catch(e){bad++;console.log(road,'FAILED',String(e).slice(0,300))}}
await Promise.all([work(),work()]);free();await b.close();process.exit(bad?1:0)
