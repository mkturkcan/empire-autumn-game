// Contact sheet of stills, for judging many places at one glance.
// Usage: node tools/sheet.mjs <out.jpg> <columns> <tile width> <file.png[=label]> ...
import {chromium} from 'playwright'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const [out,cols,tile,...files]=process.argv.slice(2),n=+cols,w=+tile
const items=files.map(f=>{const [p,l]=f.split('=');if(!fs.existsSync(p))throw Error('no such file: '+p);return {src:pathToFileURL(path.resolve(p)).href,label:l||path.basename(p,path.extname(p))}})
// The browser reads the files itself. Nine 4K stills inside the page text (150 MB) crashed it.
const html=path.join(os.tmpdir(),`sheet-${process.pid}.html`)
fs.writeFileSync(html,`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${n},${w}px)">${items.map(i=>`<div style="position:relative"><img src="${i.src}" style="width:${w}px;display:block"><span style="position:absolute;left:4px;top:4px;font:600 14px sans-serif;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000">${i.label}</span></div>`).join('')}`)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:n*w,height:200}})
  await page.goto(pathToFileURL(html).href)
  await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth),null,{timeout:30000})
  await page.screenshot({path:out,fullPage:true,type:'jpeg',quality:88})
  console.log(out)
}finally{await browser.close();fs.rmSync(html,{force:true})}
