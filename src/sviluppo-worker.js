import {baths} from './sviluppo-bagni.js'

if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope)
  globalThis.onmessage=async({data:{id,kind,job}})=>{
    try{
      const out=await baths[kind](job)
      globalThis.postMessage({id,out},Object.values(out).filter(v=>v?.buffer).map(v=>v.buffer))
    }catch(e){globalThis.postMessage({id,error:String(e?.message??e)})}
  }
