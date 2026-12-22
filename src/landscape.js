import * as WorkerModule from './scatter-worker.js?worker&inline'
import {scatter} from './scatter.js'
import {roadData} from './road.js'
import {soilTile,casters} from './soil.js'
import {CHUNK,routeName,real,realURL} from './route.js'
import {libera,posato} from './lastrico.js'
import {fuori} from './dentro.js'
import {lite} from './leggero.js'
import {sulViale} from './real-buildings.js'

// A single worker for both the roadway and its vegetation. One packet in
// flight keeps the queue bounded when drivers jump between distant sectors.
// While the page loads (Renderer.prepare) all are sent at once: this thread is
// then busy for seconds and could not ask for the next one.
export class Landscape {
  road=new Map()
  grove=new Map()
  soil=new Map()
  swept=new WeakSet()
  busy=0
  lanes=1
  constructor(){
    try{
      const SceneryWorker=WorkerModule.default
      this.worker=typeof Worker==='function'?new SceneryWorker({name:'route='+routeName+(real?'@'+realURL(routeName):'')}):null
      if(!this.worker)return
      if(lite)this.worker.postMessage({kind:'lite',lite})
      this.worker.onmessage=({data:{kind,index,data}})=>{
        this.busy--
        if(this.contains(kind,index)&&!this[kind].has(index))this[kind].set(index,data)
        this.advance()
      }
      this.worker.onerror=()=>{this.worker?.terminate();this.worker=null;this.busy=0;this.done?.()}
    }catch{this.worker=null}
  }
  ahead=13
  forest=9
  rear=7
  configure(view){
    // At least one chunk more than the renderer shows. Cinematic shows 19, so with
    // a limit of 19 every new chunk was built on the main thread (5-8 ms).
    const road=Math.max(Math.min(19,view.road+3),view.road+1)
    const forest=Math.min(19,2+Math.ceil((view.forest+14)/CHUNK))
    const rear=view.rear+1
    if(road!==this.ahead||forest!==this.forest||rear!==this.rear){
      this.ahead=road;this.forest=forest;this.rear=rear
      this.at=undefined
      this.next=[];this.later=[];this.hopes=[]
    }
  }
  // Chunks the driver may be sent to next, and their packets still to be made.
  hopes=[]
  later=[]
  contains(kind,index){
    const near=at=>{
      const step=index-at
      if(kind==='soil')return Math.abs(step)<=1
      return step>=-this.rear&&step<=(kind==='grove'?this.forest:this.ahead)
    }
    return near(this.at)||this.hopes.some(near)
  }
  // Distances to which the open menu page leads (Menu.leads). The worker makes their scenery once that around the car is
  // done: built on this thread at the jump, the start of the first sprint of NY-23A held the page up for 1.2 s.
  expect(places){
    if(!places.length&&!this.hopes.length)return
    const at=[...new Set(places.map(d=>Math.floor(d/CHUNK)))]
    if(at.join()===this.hopes.join())return
    this.hopes=at
    this.later=at.flatMap(c=>this.around(c))
    // The menu closes before the car is there: what was made for the jump stays until warm() has the new place.
    if(at.length){this.tidy();this.advance()}
  }
  tidy(){
    for(const kind of ['road','grove','soil'])for(const i of this[kind].keys()){
      if(!this.contains(kind,i))this[kind].delete(i)
    }
  }
  warm(at){
    if(at===this.at)return
    this.at=at
    this.tidy()
    this.next=this.around(at)
    this.advance()
  }
  around(at){
    const list=[],add=(kind,index)=>list.push({kind,index:at+index})
    // Position changes smaller than one chunk ordinarily enqueue two items.
    for(let i=0;i<=this.ahead;i++){
      add('road',i)
      if(i<=this.forest)add('grove',i)
      if(i<this.rear){add('road',-i-1);add('grove',-i-1)}
      if(i===2){add('soil',0);add('soil',1);add('soil',-1)}
    }
    return list
  }
  // Resolves once everything asked for has arrived, or when there is no worker to ask.
  settled(){return new Promise(done=>{this.done=done;this.advance()})}
  advance(){
    while(this.worker&&this.busy<this.lanes&&(this.next.length||this.later.length)){
      const job=this.next.shift()??this.later.shift()
      if(this[job.kind].has(job.index))continue
      this.busy++
      this.worker.postMessage(job)
    }
    if(!this.busy)this.done?.()
  }
  get(kind,index){
    const map=this[kind]
    if(!map.has(index)){
      if(kind==='soil')map.set(index,soilTile(index,k=>casters(this.get('grove',k))))
      else map.set(index,kind==='road'?roadData(index*CHUNK):scatter(index))
    }
    // The worker knows no drives: the houses lay them on this thread. What
    // stands in one goes when the chunk is first read. No tree within the walls of a house (dentro.js) either.
    if(kind==='grove'&&real&&!this.swept.has(map.get(index))){
      const items=fuori(libera(map.get(index),(x,z)=>sulViale(x,z,1.1)||posato(x,z,.3)))
      this.swept.add(items);map.set(index,items)
    }
    return map.get(index)
  }
}
