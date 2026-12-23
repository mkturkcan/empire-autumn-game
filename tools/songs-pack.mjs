// From temp/<name>.f32 (tools/songs.mjs) to public/sound/<name>.m4a: AAC from Chrome, decoded once more to see that it is whole and as loud as it was.
//   node tools/songs-pack.mjs --loud        how loud every song in public/sound is, as an ear hears it (ITU-R BS.1770)
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import {chrome} from './chrome.mjs'
import {m4a} from './film-mp4.mjs'
import {measure,RATE} from './orchestra.mjs'
const root=path.resolve(import.meta.dirname,'..'),BITS=160000
const kit=()=>{
  window.b64=b=>{let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)}
  window.press=async(url,rate,bitrate)=>{
    const all=new Float32Array(await (await fetch(url)).arrayBuffer()),n=all.length>>1,out=[];let asc=null
    const enc=new AudioEncoder({output:(c,m)=>{const d=m?.decoderConfig?.description;if(d&&!asc)asc=[...new Uint8Array(d.buffer??d)];const b=new Uint8Array(c.byteLength);c.copyTo(b);out.push(b)},error:e=>{throw e}})
    enc.configure({codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate})
    for(let i=0;i<n;i+=8192){const k=Math.min(8192,n-i),d=new Float32Array(k*2);d.set(all.subarray(i,i+k),0);d.set(all.subarray(n+i,n+i+k),k);const a=new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:k,numberOfChannels:2,timestamp:Math.round(i*1e6/rate),data:d});enc.encode(a);a.close();if(enc.encodeQueueSize>40)await new Promise(r=>setTimeout(r,4))}
    await enc.flush();return {asc,frames:out.map(b64)}
  }
  window.hear=async(url,back,rate)=>{const ac=new OfflineAudioContext(2,rate,rate),b=await ac.decodeAudioData(await (await fetch(url)).arrayBuffer()),l=b.getChannelData(0),r=b.numberOfChannels>1?b.getChannelData(1):l,x=new Float32Array(l.length*2);x.set(l,0);x.set(r,l.length);await fetch(back,{method:'POST',body:x});return b.duration}
}
async function desk(work){
  let got=null
  const server=http.createServer((q,a)=>{a.setHeader('Access-Control-Allow-Origin','*')
    if(q.method==='POST'){const parts=[];q.on('data',d=>parts.push(d));q.on('end',()=>{got=Buffer.concat(parts);a.end('ok')});return}
    const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(q.url==='/'){a.setHeader('Content-Type','text/html');return a.end('<!doctype html><title>songs</title>')}
    if(!f.startsWith(root)||!fs.existsSync(f)){a.statusCode=404;return a.end()}
    fs.createReadStream(f).pipe(a)})
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  const url=`http://127.0.0.1:${server.address().port}`,browser=await chrome({args:['--mute-audio']})
  try{const page=await browser.newPage();await page.goto(url+'/');await page.evaluate(kit)
    const hear=async file=>{const s=await page.evaluate(([u,b,r])=>hear(u,b,r),[url+'/'+file,url+'/back',RATE]),x=new Float32Array(got.buffer,got.byteOffset,got.length/4),n=x.length/2;return {seconds:s,...measure(x.slice(0,n),x.slice(n))}}
    await work({page,url,hear})
  }finally{await browser.close();server.close()}
}
export const pack=list=>desk(async({page,url,hear})=>{
  for(const {name,file,to} of list){
    const a=await page.evaluate(([u,r,b])=>press(u,r,b),[url+'/'+path.relative(root,file).replaceAll('\\','/'),RATE,BITS])
    fs.writeFileSync(to,m4a({asc:a.asc,rate:RATE,frames:a.frames.map(f=>Buffer.from(f,'base64'))},BITS))
    const h=await hear(path.relative(root,to).replaceAll('\\','/'));console.log(`${name}: ${(fs.statSync(to).size/1e6).toFixed(2)} MB, ${h.seconds.toFixed(1)} s, ${h.lufs} LUFS, loudest ${h.loudest}, peak ${h.peak}`)
  }
})
if(process.argv.includes('--loud'))await desk(async({hear})=>{for(const f of fs.readdirSync(path.join(root,'public/sound'))){const h=await hear('public/sound/'+f);console.log(`${f}: ${h.seconds.toFixed(1)} s, ${h.lufs} LUFS, loudest ${h.loudest}, peak ${h.peak}`)}})
