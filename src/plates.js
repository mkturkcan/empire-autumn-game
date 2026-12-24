// Photo mode pictures. Keep two decoded frames, never a pile of
// full-screen textures. The game starts the instant WebGL is ready.
import {asset} from './asset.js'
import {real,routeName} from './route.js'
import {allRoads,plateURL,whereabouts} from './itinerary.js'
import {stacco} from './stacco.js'
// Real roads: a still of each surveyed road, this one first (tools/road-cards.mjs).
const roads=real?[...allRoads.filter(c=>c.id===routeName),...allRoads.filter(c=>c.id!==routeName)]:null
export const plates=[
  [2,'Thorne Corsa 6S','Lake George',.5],
  [8,'Thorne Falco R','Kaaterskill Clove',.55],
  [5,'Thorne Stallion GT','Lake Placid',.5],
  [1,'Thorne Strale 82','Wilmington Notch',.5],
  [3,'Thorne Summit GTS','Whiteface',.45],
  [6,'Thorne Falco R','Champlain Shore',.4],
  [7,'Thorne Granite TR','Lake Placid, snow',.5],
  [4,'Thorne Summit GTS','Whiteface, snow',.6],
  [9,'Thorne Corsa 6S','Lake George, rain',.5]
]
const key='empire-autumn-plates'
function roadPlates(loader,frames,note,car,place){
  if(loader.classList.contains('front')||new URLSearchParams(location.search).has('own'))return ()=>{} // (the featured drives stand there: invito.js; or the road that was chosen: its picture stays)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let front=0,timer,closed=false,index=1
  // The page itself names the road that is loading (index.html). Pictures of the other five say where they were taken, in the place of the keys.
  const keys=loader.querySelector('.av-keys'),caption=c=>{const own=c===roads[0];note.hidden=own;if(keys)keys.hidden=!own;if(!own){car.textContent=c.title;place.textContent=whereabouts[c.id]}}
  // (the map knows one waterfall by two names: Flume Falls and The Flume Fall)
  const kin=n=>n.replace(/^The /,'').replace(/ Falls?$/,''),falls=(roads[0].falls||[]).filter((n,i,all)=>all.findIndex(m=>kin(m)===kin(n))===i)
  const way=loader.querySelector('.av-way'),sights=falls.length?stacco+'past '+falls.slice(0,2).join(', '):roads[0].peaks?.length?stacco+'under '+roads[0].peaks[0].name:''
  if(way&&sights&&!way.textContent.includes(stacco))way.textContent+=sights
  const queue=ms=>{if(!closed)timer=setTimeout(advance,ms)}
  async function advance(){
    if(closed||loader.hidden||loader.classList.contains('done'))return
    if(document.hidden){queue(980);return}
    const frame=frames[1-front],c=roads[index]
    index=(index+1)%roads.length
    frame.src=plateURL(c.id)
    frame.style.objectPosition='50% 50%'
    try{await frame.decode()}catch{queue(1610);return}
    if(closed)return
    frame.classList.add('visible')
    frames[front].classList.remove('visible')
    front=1-front
    if(!reduced)note.animate?.([{opacity:0},{opacity:1}],{duration:540,easing:'ease-out'})
    caption(c)
    queue(reduced?6300:4380)
  }
  queue(4200)
  return ()=>{closed=true;clearTimeout(timer);setTimeout(()=>{for(const frame of frames)frame.removeAttribute('src')},580)}
}
export function showPlates(loader){
  const frames=loader.querySelectorAll('.plate')
  const note=loader.querySelector('.photoNote')
  if(frames.length!==2||!note)return ()=>{}
  const car=loader.querySelector('#plateName'),place=loader.querySelector('#platePlace')
  if(roads)return roadPlates(loader,frames,note,car,place)
  note.hidden=false
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let front=0,timer,closed=false,index=0
  // On quick repeat visits pick up the gallery where it left off.
  try{index=Number(localStorage.getItem(key))||0}catch{}
  if(!Number.isInteger(index)||index<0||index>=plates.length)index=0
  const queue=ms=>{if(!closed)timer=setTimeout(advance,ms)}
  function remember(){try{localStorage.setItem(key,String((index+1)%plates.length))}catch{}}
  async function advance(){
    if(closed||loader.hidden||loader.classList.contains('done'))return
    if(document.hidden){queue(980);return}
    const frame=frames[1-front]
    const [id,name,region,crop]=plates[index]
    frame.fetchPriority='low'
    frame.src=asset('./plates/'+id+'.webp')
    frame.style.objectPosition=(100*crop)+'% 50%'
    try{await frame.decode()}catch{
      // Slow networks can skip a plate without ever delaying the road.
      index=(index+1)%plates.length
      queue(1610);return
    }
    if(closed)return
    remember()
    frame.classList.add('visible')
    frames[front].classList.remove('visible')
    front=1-front
    if(!reduced)note.animate?.([{opacity:0},{opacity:1}],{duration:540,easing:'ease-out'})
    car.textContent=name;place.textContent=region
    index=(index+1)%plates.length
    queue(reduced?6300:4380)
  }
  if(index===0){
    remember()
    index=1
    frames[0].addEventListener('error',()=>{clearTimeout(timer);queue(0)},{once:true})
    queue(frames[0].complete&&!frames[0].naturalWidth?0:3880)
  }else queue(0)
  return ()=>{
    closed=true;clearTimeout(timer)
    // The title fades over the first complete frame. Free decoded memory
    // after the dissolve, preserving the inline error message if needed.
    setTimeout(()=>{for(const frame of frames)frame.removeAttribute('src')},580)
  }
}
