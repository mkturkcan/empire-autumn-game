import * as WorkerModule from './scatter-worker.js?worker&inline'
import {scatter} from './scatter.js'
import {roadData} from './road.js'
import {soilTile,casters} from './soil.js'
import {CHUNK,routeName,real,realURL} from './route.js'
import {libera,posato} from './lastrico.js'
import {fuori} from './dentro.js'
import {lite,machine,apparecchio} from './leggero.js'
import {sulViale} from './real-buildings.js'
import {grosso} from './rupe.js'

// A single worker for both the roadway and its vegetation. One packet in
// flight keeps the queue bounded when drivers jump between distant sectors.
// While the page loads (Renderer.prepare) all are sent at once: this thread is
// then busy for seconds and could not ask for the next one. And only then there are two workers (pair): what a start needs took the one longer than
// everything that this thread builds meanwhile. The second lays the roadway and the wood behind the car, and goes when its last packet is here.
// It comes again while a menu page stands that leads to places without scenery (expect): what one made in three seconds is there in half the time.
const USED=[]
export class Landscape {
  road=new Map()
  grove=new Map()
  soil=new Map()
  swept=new WeakSet()
  busy=0
  news=0 // when the last packet came
  lanes=1
  constructor(){
    try{this.worker=this.hire()}catch{this.worker=null}
  }
  hire(){
    const SceneryWorker=WorkerModule.default,w=typeof Worker==='function'?new SceneryWorker({name:'route='+routeName+(real?'@'+realURL(routeName):'')}):null
    if(!w)return null
    if(lite)w.postMessage({kind:'lite',lite,grosso})
    w.jobs=new Map() // what is under way with it
    w.onmessage=({data:{kind,index,data}})=>{
      if(w.jobs.delete(kind+index))this.busy--
      this.news=performance.now()
      if(this.contains(kind,index)&&!this[kind].has(index))this[kind].set(index,data)
      if(w.last&&!w.jobs.size)w.terminate()
      this.advance()
    }
    // Whoever is left takes over what was under way; with nobody left this thread builds everything.
    w.onerror=()=>{
      w.terminate();this.busy-=w.jobs.size
      if(w===this.helper)this.helper=null
      else if(w===this.worker){this.worker=this.helper;this.helper=null}
      if(!this.worker){this.busy=0;this.done?.();return}
      this.next.unshift(...w.jobs.values());w.jobs.clear();this.advance()
    }
    return w
  }
  helper=null
  pair(){if(this.worker&&!this.helper&&apparecchio.helper&&machine.cores>4&&machine.memory>=8)try{this.helper=this.hire()}catch{this.helper=null}}
  single(){
    const w=this.helper;this.helper=null;this.lanes=1
    if(w){w.last=true;if(!w.jobs.size)w.terminate()}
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
    if(!apparecchio.helper)places=places.slice(0,1) // (a small machine: only for the one that is marked)
    if(!places.length&&!this.hopes.length)return
    const at=[...new Set(places.map(d=>Math.floor(d/CHUNK)))]
    if(at.join()===this.hopes.join())return
    this.hopes=at
    this.later=at.flatMap(c=>this.around(c))
    // The menu closes before the car is there: what was made for the jump stays until warm() has the new place.
    if(!at.length)return
    this.tidy()
    if(this.later.some(j=>!this[j.kind].has(j.index))){this.pair();if(this.helper)this.lanes=Math.max(2,this.lanes)}
    this.advance()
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
    // (bound: the soil wants the trees round it, they stay with the first of the two workers. behind: what the second takes besides the roadway)
    const list=[],add=(kind,i)=>list.push({kind,index:at+i,bound:kind==='soil'||kind==='grove'&&Math.abs(i)<3,behind:kind==='grove'&&i<-2})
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
    const {worker,helper,lanes}=this,full=w=>w.jobs.size>=lanes
    if(worker)for(const list of [this.next,this.later])for(let i=0;i<list.length&&!(full(worker)&&(!helper||full(helper)));){
      const job=list[i],id=job.kind+job.index
      if(this[job.kind].has(job.index)||worker.jobs.has(id)||helper?.jobs.has(id)){list.splice(i,1);continue}
      // Each has its share; whoever has his hands free takes from the other's.
      let w=helper&&(job.kind==='road'||job.behind)?helper:worker
      if(full(w)&&helper&&!job.bound)w=w===helper?worker:helper
      if(full(w)){i++;continue}
      list.splice(i,1);this.busy++;w.jobs.set(id,job);w.postMessage(job)
    }
    if(!this.busy){
      this.done?.()
      if(helper&&!this.hopes.length&&lanes===2)this.single() // (the menu is closed and all is there)
    }
  }
  // The arrays of a piece of road, for the mesh that is made of them now. The page keeps no copy of what is on the card (apparecchi.js, unload), so it is asked for
  // once: its place here stays taken, so that nobody makes it again while it is in reach.
  take(index){const data=this.get('road',index);if(apparecchio.unload)this.road.set(index,USED);return data}
  get(kind,index){
    const map=this[kind]
    if(!map.has(index)||map.get(index)===USED){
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
