// The featured drives (src/invito.js) in index.html, where they stand before any module is there. Again and again without harm.
//   node tools/invito.mjs                          the cards and the four buttons beside them, after a change in src/invito.js
//   node tools/invito.mjs picture.png=neve ...     a new picture as well: public/invito/neve.webp (1920), -w (2560), -s (720) and the blurred first one
//   node tools/invito.mjs picture.png=pioggia:1.15   the same, its darker middle tones lifted by so much (black stays black, light stays light)
// The look stands in index.html itself, between the words "invito {" and "} invito". tests/invito.test.js compares both.
import fs from 'node:fs'
import {cards,others,drives} from '../src/invito.js'
import {lettere} from './lettere.mjs'

const jobs=process.argv.slice(2).map(a=>a.split('=')),LIMIT=+(process.env.KB||245)*1024
let html=fs.readFileSync('index.html','utf8')
const once=(a,b,text)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<0)throw Error('index.html has no '+a);html=html.slice(0,i)+a+text+html.slice(j)}
once('<!-- invito { -->','<!-- } invito -->','<div class="iv">'+cards()+'</div>\n    <nav class="iv-rest" aria-label="More">'+others()+'</nav>')
// (the letters of the titles: with the first bytes of the page)
once('/* lettere { */','/* } lettere */','\n'+lettere()+'\n')
if(jobs.length){
  const {chromium}=await import('playwright'),browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    for(const [file,what] of jobs){
      const [name,lift=1]=what.split(':')
      if(!drives.some(v=>v.id===name))throw Error('No such drive: '+name+'. There are '+drives.map(v=>v.id).join(', '))
      const src='data:image/png;base64,'+fs.readFileSync(file).toString('base64')
      const r=await page.evaluate(async({src,LIMIT,lift})=>{
        const p=new Image();p.src=src;await p.decode()
        const i=new OffscreenCanvas(p.naturalWidth,p.naturalHeight),g=i.getContext('2d');i.naturalWidth=i.width;i.naturalHeight=i.height;g.drawImage(p,0,0)
        if(lift>1){
          // Most at three tenths of white, and the same factor for all three colours: they stay what they are.
          const m=g.getImageData(0,0,i.width,i.height),d=m.data,k=Float32Array.from({length:256},(_,v)=>{const x=v/255/.3;return 1+(lift-1)*x*Math.exp(1-x)})
          for(let n=0;n<d.length;n+=4){const f=k[Math.round(.2126*d[n]+.7152*d[n+1]+.0722*d[n+2])];d[n]*=f;d[n+1]*=f;d[n+2]*=f}
          g.putImageData(m,0,0)
        }
        // Halves first: a single step from 2560 to 720 leaves out points.
        const make=async(w,q)=>{const h=Math.round(w*i.naturalHeight/i.naturalWidth);let s=i,sw=i.naturalWidth
          while(sw/2>=w){const c=new OffscreenCanvas(sw/2,Math.round(sw/2*h/w)),x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(s,0,0,c.width,c.height);s=c;sw/=2}
          const c=new OffscreenCanvas(w,h),x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(s,0,0,w,h)
          return new Uint8Array(await(await c.convertToBlob({type:'image/webp',quality:q})).arrayBuffer())}
        const text=u=>{let s='';for(let k=0;k<u.length;k+=8192)s+=String.fromCharCode(...u.subarray(k,k+8192));return btoa(s)}
        const fit=async(w,q,most)=>{let b;do{b=await make(w,q);q-=.04}while(b.length>most&&q>.3);return text(b)}
        return {'':await fit(1920,.9,LIMIT),'-w':i.naturalWidth>=2560?await fit(2560,.86,LIMIT*2.2):null,'-s':text(await make(720,.74)),first:text(await make(40,.5))}
      },{src,LIMIT,lift:+lift})
      for(const end of ['','-w','-s'])if(r[end]){const b=Buffer.from(r[end],'base64');fs.writeFileSync(`public/invito/${name}${end}.webp`,b);console.log(name+end,Math.round(b.length/1024)+' KB')}
      const rule=new RegExp(`(\\.iv-card\\[data-drive=${name}\\] \\.iv-move\\{background-image:url\\(data:image/webp;base64,)[^)]*`)
      if(!rule.test(html))throw Error('index.html has no first picture for '+name)
      html=html.replace(rule,(_,a)=>a+r.first)
    }
  }finally{await browser.close()}
}
fs.writeFileSync('index.html',html)
console.log('index.html',html.length)
