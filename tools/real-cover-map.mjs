// Picture of a real route's baked land cover with the road on top:
//   node tools/real-cover-map.mjs <id>  ->  docs/real/<id>-cover.png
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
const id=process.argv[2]||'ny23a'
const j=JSON.parse(await readFile(`public/real/${id}.json`,'utf8'))
const c=j.cover,bytes=Buffer.from(c.data,'base64'),X=new Float32Array(Buffer.from(j.X,'base64').buffer.slice(0)),Z=new Float32Array(Buffer.from(j.Z,'base64').buffer.slice(0))
const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage()
const png=await p.evaluate(({c,bytes,X,Z,pre,len})=>{
  const cv=document.createElement('canvas');cv.width=c.w;cv.height=c.h;const g=cv.getContext('2d'),im=g.createImageData(c.w,c.h)
  const pal=[[34,90,40],[150,190,90],[215,200,120],[150,145,140],[50,100,190],[90,140,130],[90,90,95],[190,175,160]]
  for(let k=0;k<bytes.length;k++){const cl=bytes[k]&15,dn=(bytes[k]>>4)/15,q=pal[cl]
    const f=cl===0||cl===7?.45+.55*(1-dn):1
    im.data.set([q[0]*(cl===0?1/f*.6:1),q[1]*(cl===0?1/f*.6:1),q[2]*(cl===0?1/f*.6:1),255].map(v=>Math.min(255,v)),k*4)}
  g.putImageData(im,0,0);g.strokeStyle='#e33';g.lineWidth=1.5;g.beginPath()
  for(let i=pre;i<pre+len;i+=5){const x=(X[i]-c.x0)/c.step,y=(Z[i]-c.z0)/c.step;i===pre?g.moveTo(x,y):g.lineTo(x,y)}g.stroke()
  return cv.toDataURL('image/png')},{c:{x0:c.x0,z0:c.z0,step:c.step,w:c.w,h:c.h},bytes:[...bytes],X:[...X],Z:[...Z],pre:j.pre,len:j.length})
await (await import('node:fs/promises')).writeFile(`docs/real/${id}-cover.png`,Buffer.from(png.split(',')[1],'base64'))
await b.close();console.log('docs/real/'+id+'-cover.png',c.w+'x'+c.h)
