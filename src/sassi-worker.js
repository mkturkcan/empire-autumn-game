// The quarry: breaks the stones of a road (sassi-forme.js) beside the main thread; and the
// mason, who piles up the heaps of a stretch out of them (sassi-posa.js).
import {forma} from './sassi-forme.js'
import {assesta} from './sassi-posa.js'
let quarry=null
globalThis.onmessage=({data})=>{
  if(data.quarry){quarry=data.quarry;return}
  if(data.e){assesta(data.e,quarry);postMessage({k:data.k,e:data.e},[data.e.buffer]);return}
  const {jobs,N}=data
  for(const [k,kind,seed,beds] of jobs){
    const f=forma(kind,seed,N,beds)
    postMessage({k,...f},[f.map.buffer,f.form.buffer])
  }
  postMessage({done:true})
}
