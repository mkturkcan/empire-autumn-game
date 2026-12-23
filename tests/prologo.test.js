// The opening film: when it plays, which file it takes, and that nobody has to wait for it.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {vuole,sceglie,linea,files,nomi,titolo,frame,sera,ombra} from '../src/prologo.js'

test('The film plays at the first visit to the front page and never in anybody\'s way',()=>{
  assert(vuole({}));assert(vuole({search:'?route=whiteface'})) // (index.html writes the road of the first card into the address)
  for(const o of [{seen:true},{webdriver:true},{hidden:true},{hash:'#gara=x'},{search:'?test=1'},{search:'?diagnostics=1'},{search:'?play=1'},{search:'?route=whiteface&drive=neve'},{search:'?intro=0'}])assert(!vuole(o),JSON.stringify(o))
  assert(vuole({search:'?test=1&intro=1',webdriver:true,seen:true})) // (asked for by name)
})
test('The file follows the screen and the line, and a slow line gets none',()=>{
  assert.equal(sceglie({width:1728,height:1117,dpr:2,mbit:80}),files.grande);assert.equal(sceglie({width:1728,height:1117,dpr:2,mbit:15}),files.piccolo)
  assert.equal(sceglie({width:1366,height:768,dpr:1,mbit:80}),files.piccolo);assert.equal(sceglie({width:390,height:844,dpr:3,mbit:80}),files.piccolo)
  assert.equal(sceglie({width:2560,height:1440,dpr:1,mbit:3}),null)
  // (a small machine has the road to build meanwhile)
  assert.equal(sceglie({width:1728,height:1117,dpr:2,mbit:80,cores:4}),files.piccolo);assert.equal(sceglie({width:1728,height:1117,dpr:2,mbit:80,memory:4}),files.piccolo)
  // (a tall window shows a part of the picture only: its height counts)
  assert.equal(sceglie({width:900,height:1400,dpr:1,mbit:80}),files.piccolo)
})
test('The line is judged by the first pictures of the page, never by the first guess of a fresh browser, and a saver is respected',()=>{
  const r=(kb,ms)=>({transferSize:kb*1000,responseStart:100,responseEnd:100+ms})
  assert.equal(linea({connection:{saveData:true},resources:[r(240,10)]}),0);assert.equal(linea({connection:{effectiveType:'3g'}}),0)
  assert(Math.abs(linea({resources:[r(240,40)]})-48)<.1);assert(linea({resources:[r(240,960)]})<files.piccolo.need)
  for(const downlink of [1.6,3.2,10]){const m=linea({connection:{downlink,effectiveType:'4g'}});assert(m>=files.piccolo.need&&m<files.grande.need,'a fresh browser knows no speed yet: the small film')}assert(linea()>=files.piccolo.need&&linea()<files.grande.need)
  for(const effectiveType of ['slow-2g','2g','3g'])assert.equal(linea({connection:{downlink:9,effectiveType}}),0)
  assert(linea({resources:[r(3,1)]})===12) // (a tiny file says nothing)
})
test('The last picture lies on the first card in every shape of window, and the name is never cut off',()=>{
  for(const [W,H] of [[1920,1080],[1512,982],[1440,900],[1728,1117],[3440,1440],[1024,768],[390,844],[844,390]]){
    const f=frame(W,H),l=f.x+titolo.x*f.w,r=l+titolo.w*f.w,top=f.y+titolo.y*f.h
    assert(Math.abs(f.w/f.h-16/9)<1e-9);assert(l>=0&&r<=W&&top>=0,W+'x'+H+' '+[l,r,top].map(Math.round))
    if(W/H>=1.3)assert(f.w>=W-1e-6&&f.h>=H-1e-6)
  }
})
test('Film and page agree on where the name stands and how far the light goes down',async()=>{
  const type=await import('../tools/intro-type.js'),{evening,cuts,LENGTH}=await import('../tools/intro-shots.js')
  assert.deepEqual({x:type.titolo.x,y:type.titolo.y,w:+type.titolo.w.toFixed(6)},titolo)
  const win=evening(1);assert.equal(win.length,sera.win.length)
  win.forEach((w,i)=>{for(const k of ['at','r','gain'])w[k].forEach((x,j)=>assert(Math.abs(x-sera.win[i][k][j])<1e-9));assert.equal(w.hard,1)})
  assert(ombra(.5,.5).every(x=>x>.4&&x<1));assert(ombra(.5,.86)[0]<ombra(.5,.5)[0]);assert.equal(cuts.at(-1).name,'neve');assert(LENGTH/24>35&&LENGTH/24<45)
})
test('index.html asks the same question before the first picture, and lets go by itself',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8')
  if(!html.includes('__prologo'))return // (hooked up last)
  assert(html.includes("'empire-autumn-prologo'"));assert(/__prologo=setTimeout/.test(html));assert(html.indexOf('src/invito.js')<html.indexOf('src/prologo.js'))
  assert(titolo.x>0&&titolo.w<1)
})
