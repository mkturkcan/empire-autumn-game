// Server for stills and timing: serves the current files, but an open page is
// never reloaded when somebody saves one. Start it with
//   npx vite --config tools/vite.still.mjs   (--port 5181 beside a running one)
import base from '../vite.config.js'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
// A file that is locked while another program writes it (public/surface/*.tmp)
// must not take the server down: the watcher skips it and reports the rest.
const ignored=[base.server?.watch?.ignored??[],'**/*.tmp'].flat()
const calm={name:'calm-watcher',configureServer(server){server.watcher.on('error',e=>console.warn('watcher:',e.message))},
  // A broken import in somebody's experiment must not cover everybody's stills.
  transformIndexHtml:()=>[{tag:'style',children:'vite-error-overlay{display:none!important}',injectTo:'head'}]}
// Nor may a file that somebody has just saved with a typing error: until it can be read again everybody gets its last good version (or the one
// of the last commit), and the page says so in its console, where the tools print it.
const root=path.resolve(import.meta.dirname,'..').replaceAll('\\','/')+'/',good=new Map()
const lastGood={name:'last-good-version',enforce:'pre',transform(code,id){
  const file=id.split('?')[0].replaceAll('\\','/');if(!file.startsWith(root)||!/^(src|tools)\/.*\.m?js$/.test(file.slice(root.length)))return
  try{this.parse(code);good.set(file,code)}catch(e){
    const name=file.slice(root.length);let old=good.get(file)
    if(!old)try{old=execFileSync('git',['show','HEAD:'+name],{cwd:root,windowsHide:true,maxBuffer:1e8}).toString();this.parse(old)}catch{return}
    const text=`${name} cannot be read (${String(e.message).split('\n')[0]}): its last good version is shown`;console.warn(text)
    return {code:old+`\n;console.error(${JSON.stringify(text)})\n`,map:null}
  }
}}
export default {...base,plugins:[lastGood,...(base.plugins||[]),calm],cacheDir:'node_modules/.vite-still-2',
  server:{...base.server,host:'127.0.0.1',port:5180,strictPort:true,hmr:false,watch:{...base.server?.watch,ignored}}}
