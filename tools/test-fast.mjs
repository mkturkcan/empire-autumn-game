// The whole unit test suite, several files at once: same tests as `npm test`. Two things keep many people who work in this folder at the same
// time from running it over and over. (1) One run at a time: whoever calls while a run is going waits for the next one, which serves all who
// wait, so everybody gets the result of a run that started after the call. (2) A test file whose modules and data are byte for byte what they
// were when it last passed is not run again (temp/tests). ALL=1 runs every file.
//   node tools/test-fast.mjs [part of a name ...]
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
const root=path.resolve(import.meta.dirname,'..'),kept=path.join(root,'temp/tests'),only=process.argv.slice(2),sha=t=>createHash('sha1').update(t).digest('hex')
process.chdir(root);fs.mkdirSync(kept,{recursive:true})
const stat=f=>{try{return fs.statSync(f)}catch{return null}},memo=new Map()
// Everything a module names: imports, and files in quotes that exist beside it, in the project or in its source folder.
const read=f=>{
  if(memo.has(f))return memo.get(f)
  const text=fs.readFileSync(f,'utf8'),near=new Set()
  for(const m of text.matchAll(/['"`]([\w@./ -]+\.(?:js|mjs|json|css|html|bin|car|png|jpg|glsl))['"`]/g))for(const base of [path.dirname(f),root,path.join(root,'src')]){const p=path.resolve(base,m[1]);if(p.startsWith(root)&&!p.includes('node_modules')&&stat(p)?.isFile()){near.add(p);break}}
  const r={hash:sha(text),near:[...near],lists:/readdirSync|readdir\(/.test(text)};memo.set(f,r);return r
}
const list=(dir,out=[])=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())list(p,out);else{const s=stat(p);if(s)out.push(p+s.size+':'+Math.round(s.mtimeMs))}}return out}
// Data that modules put together a name for (roads, models): any change there counts for every test.
const data=()=>sha(['public/real','public/models','public/surface'].filter(d=>stat(d)).flatMap(d=>list(d)).concat(process.version,fs.readFileSync('package.json','utf8')).join('\n'))
const keyOf=(file,salt)=>{
  const seen=new Set(),todo=[path.resolve(file)],parts=[salt];let all=false
  while(todo.length){
    const f=todo.pop();if(seen.has(f))continue;seen.add(f)
    if(/\.(js|mjs)$/.test(f)){const r=read(f);parts.push(path.relative(root,f)+r.hash);if(r.lists&&f.includes(path.sep+'tests'+path.sep))all=true;todo.push(...r.near)}
    else{const s=stat(f);parts.push(path.relative(root,f)+s.size+':'+Math.round(s.mtimeMs))}
  }
  if(all)for(const d of ['src','tools','tests'])parts.push(...list(d))
  return sha(parts.sort().join('\n'))
}
const last=file=>{try{return JSON.parse(fs.readFileSync(path.join(kept,path.basename(file)+'.json'),'utf8'))}catch{return {}}}
// One run at a time, shared by all who asked before it began.
const called=Date.now(),lock=path.join(kept,'lock'),shared=path.join(kept,'last.json'),lines=[],say=t=>{lines.push(t);console.log(t)},nap=ms=>new Promise(r=>setTimeout(r,ms))
const alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}},mode=(process.env.ALL?'all':'')+only.join()
for(;;){
  let r=null;try{r=JSON.parse(fs.readFileSync(shared,'utf8'))}catch{}
  if(r?.start>=called&&r.mode===mode){console.log(r.lines.join('\n')+`\n(run shared with others, waited ${((Date.now()-called)/1000).toFixed(0)} s)`);process.exit(r.code)}
  try{fs.writeFileSync(lock,String(process.pid),{flag:'wx'});break}catch{let pid=0;try{pid=+fs.readFileSync(lock,'utf8')}catch{};if(pid&&!alive(pid))fs.rmSync(lock,{force:true});else await nap(300+Math.random()*200)}
}
process.on('exit',()=>{try{if(+fs.readFileSync(lock,'utf8')===process.pid)fs.rmSync(lock,{force:true})}catch{}})
for(const q of ['SIGINT','SIGTERM'])process.on(q,()=>process.exit(1))
const t0=Date.now(),salt=data(),jobs=fs.readdirSync('tests').filter(f=>f.endsWith('.test.js')&&(!only.length||only.some(o=>f.includes(o)))).map(f=>{const file='tests/'+f;return {file,key:keyOf(file,salt),was:last(file)}})
const run=job=>new Promise(done=>{
  const t=Date.now(),p=spawn(process.execPath,['--max-old-space-size=4096','--test-reporter=tap',job.file],{windowsHide:true});let out=''
  p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>out+=b);p.on('close',code=>{const n=k=>Number(out.match(new RegExp(`^# ${k} (\\d+)`,'m'))?.[1]||0);done(Object.assign(job,{code,out,tests:n('tests'),pass:n('pass'),fail:n('fail'),ms:Date.now()-t}))})
})
const todo=jobs.filter(j=>process.env.ALL||j.was.key!==j.key||!j.was.tests).sort((a,b)=>(b.was.ms||1e4)-(a.was.ms||1e4)),skipped=jobs.filter(j=>!todo.includes(j))
await Promise.all(Array.from({length:Math.min(8,Math.max(2,os.cpus().length>>2))},async()=>{for(let j;j=todo.shift();)await run(j)}))
const ran=jobs.filter(j=>j.out!==undefined);memo.clear();const after=ran.length?data():salt
for(const j of ran){
  // Somebody may have saved a module while its test ran: then nobody knows what was tested.
  if(!j.code&&!j.fail&&j.tests){if(keyOf(j.file,after)===j.key)fs.writeFileSync(path.join(kept,path.basename(j.file)+'.json'),JSON.stringify({key:j.key,tests:j.tests,ms:j.ms,when:new Date().toISOString()}))}
  else{
    let told=0;for(const m of j.out.matchAll(/^\s*not ok \d+ - (.*)\n([\s\S]*?)^\s*\.\.\./gm)){told++;say('FAILED '+m[1]+'\n'+m[2].split('\n').filter(l=>/error:|location:|expected:|actual:/.test(l)).slice(0,6).join('\n'))}
    if(!told)say('FAILED '+j.file+' (exit '+j.code+')\n'+j.out.split('\n').filter(Boolean).slice(-8).join('\n').slice(0,900))
  }
}
const sum=(l,f)=>l.reduce((a,j)=>a+f(j),0),same=sum(skipped,j=>j.was.tests),bad=ran.some(j=>j.code||j.fail)
say(`tests ${sum(ran,j=>j.tests)+same}  pass ${sum(ran,j=>j.pass)+same}  fail ${sum(ran,j=>j.fail)||+bad}  (${((Date.now()-t0)/1000).toFixed(1)} s${skipped.length?`; ${same} of them in ${skipped.length} files passed before and nothing they use has changed`:''})`)
fs.writeFileSync(shared,JSON.stringify({start:t0,mode,code:bad?1:0,lines}))
process.exitCode=bad?1:0
