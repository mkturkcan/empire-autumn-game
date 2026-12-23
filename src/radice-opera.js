// Radice opera • the feet of the trees grow here, beside the game (radici.js).
import {forgia,TOTALE} from './radice.js'
if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope)
  globalThis.onmessage=({data})=>{for(let v=0;v<TOTALE;v++){const o=forgia(v,data||undefined);globalThis.postMessage({v,...o},[o.near.buffer,o.far.buffer,o.shade.buffer])}}
