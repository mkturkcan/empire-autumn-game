// Can every source file be read, and does every import between them exist? One process, about a second for the whole game.
//   node tools/check-syntax.mjs              all of src and tools
//   node tools/check-syntax.mjs src/road.js  these files only
import fs from 'node:fs'
import path from 'node:path'
import {parseAst} from 'vite'
import {transform} from 'esbuild'
const root=path.resolve(import.meta.dirname,'..'),t0=performance.now(),only=process.argv.slice(2),bad=[],mods=new Map()
const list=d=>fs.readdirSync(path.join(root,d)).filter(f=>/\.m?js$/.test(f)).map(f=>path.join(root,d,f))
const names=p=>p.type==='Identifier'?[p.name]:p.type==='ObjectPattern'?p.properties.flatMap(q=>names(q.value??q.argument)):p.type==='ArrayPattern'?p.elements.flatMap(q=>q?names(q):[]):p.type==='AssignmentPattern'?names(p.left):p.type==='RestElement'?names(p.argument):[]
// What a module exports and what it takes from others; null when it cannot be read.
const read=f=>{
  if(mods.has(f))return mods.get(f)
  let m=null;mods.set(f,m)
  let code;try{code=fs.readFileSync(f,'utf8')}catch{return m}
  try{
    const out=new Set(),from=[],stars=[]
    for(const n of parseAst(code).body){
      const src=n.source?.value,here=typeof src==='string'&&src.startsWith('.')?path.resolve(path.dirname(f),src.split('?')[0]):null
      if(n.type==='ImportDeclaration'&&here)from.push([here,/\?/.test(src)?[]:n.specifiers.map(s=>s.type==='ImportSpecifier'?s.imported.name??s.imported.value:s.type==='ImportDefaultSpecifier'?'default':null).filter(Boolean),src])
      else if(n.type==='ExportNamedDeclaration'){
        for(const s of n.specifiers)out.add(s.exported.name??s.exported.value)
        if(here)from.push([here,n.specifiers.map(s=>s.local.name??s.local.value),src])
        const d=n.declaration;if(d)for(const q of d.declarations?d.declarations.flatMap(v=>names(v.id)):[d.id.name])out.add(q)
      }else if(n.type==='ExportAllDeclaration'){if(n.exported)out.add(n.exported.name);else if(here){stars.push(here);from.push([here,[],src])}else stars.push(null)}
      else if(n.type==='ExportDefaultDeclaration')out.add('default')
    }
    m={out,from,stars};mods.set(f,m)
  }catch(e){
    const at=typeof e.pos==='number'?code.slice(0,e.pos).split('\n').length:0
    bad.push(`${path.relative(root,f).replaceAll('\\','/')}${at?':'+at:''}  ${String(e.message).split('\n')[0]}`)
  }
  return m
}
const has=(f,n,seen=new Set())=>{if(seen.has(f))return false;seen.add(f);const m=read(f);return !m||m.out.has(n)||m.stars.some(s=>s===null||has(s,n,seen))}
const files=only.length?only.map(f=>path.resolve(f)):[...list('src'),...list('tools')]
for(const f of files){
  const m=read(f);if(!m)continue
  for(const [to,want,src] of m.from){
    const name=path.relative(root,f).replaceAll('\\','/')
    if(!fs.existsSync(to))bad.push(`${name}  imports ${src}, which does not exist`)
    else if(/\.m?js$/.test(to))for(const n of want)if(!has(to,n))bad.push(`${name}  imports ${n} from ${src}, which does not export it`)
  }
}
// A name declared twice in one function reads well as grammar and stops the page all the same: esbuild sees it.
await Promise.all([...mods].filter(([,m])=>m).map(async([f])=>{
  const name=path.relative(root,f).replaceAll('\\','/')
  try{await transform(fs.readFileSync(f,'utf8'),{loader:'js',format:'esm',target:'esnext',logLevel:'silent'})}
  catch(e){for(const x of e.errors?.slice(0,3)??[])bad.push(`${name}:${x.location?.line??0}  ${x.text}`)}
}))
for(const b of new Set(bad))console.log('BROKEN '+b)
console.log(`${files.length} files read, ${new Set(bad).size} faults (${((performance.now()-t0)/1000).toFixed(1)} s)`)
process.exitCode=bad.length?1:0
