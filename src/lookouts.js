import {stageAt,sections,real,LENGTH} from './route.js'

// Each station gives the driver a short approach to the subject. World
// distance is always metres, including when the HUD displays miles.
// Real routes: named OpenStreetMap features beside the road.
const kinds={waterfall:'Waterfall',viewpoint:'Viewpoint',peak:'Summit',cliff:'Cliff',attraction:'Attraction',bridge:'Bridge',dam:'Dam',saddle:'Pass',spring:'Spring',museum:'Museum'}
const weight=Object.keys(kinds) // waterfalls first, then viewpoints, summits ..
const plain=n=>n.replace(/\s*\([^)]*\)/g,'').replace(/^The /,'').replace(/s$/,'')
const surveyed=real&&real.landmarks.filter(p=>kinds[p.kind]&&p.d>=100&&p.d<LENGTH-40&&Math.abs(p.l)<450)
  .sort((a,b)=>weight.indexOf(a.kind)-weight.indexOf(b.kind)||Math.abs(a.l)-Math.abs(b.l))
  .filter((p,i,list)=>!list.slice(0,i).some(q=>Math.abs(q.d-p.d)<260||plain(q.name)===plain(p.name)&&Math.abs(q.d-p.d)<900))
  .sort((a,b)=>a.d-b.d).map(p=>[Math.round(p.d),p.name.replace(/\s*\([^)]*\)/g,'').replace(/'/g,'’'),kinds[p.kind],p.kind,p.l])
export const lookouts=(real?surveyed:[
  [2226,'Bolton Landing','Follow the waterfront past the white steeple and clapboard houses.'],
  [2984,'Dome Island overlook','Look left across Lake George from the bridge to the wooded island.'],
  [4068,'Kaaterskill Falls','The falls drop into the creek on the right, beyond the timber rail.'],
  [8180,'Main Street, Lake Placid','Roll through the village past the church and the Olympic storefronts.'],
  [8708,'Mirror Lake marina','Look toward the boats and the boathouse on the left.'],
  [14068,'Ausable high bridge','Drive out of the maples onto the long span above the Ausable River.'],
  [17168,'Cloudsplitter Gondola','Watch the cabins climb above the highway toward the summit.'],
  [18160,'Whiteface summit','Look left at the weather observatory and its turning instrument dome.'],
  [20813,'Lakes to Locks crossing','Take the elevated curve along Lake Champlain in the late light.'],
  [23910,'Split Rock Light','Roll into the final bend beside the lighthouse and its turning beacon.']
]).map(([d,name,description,kind=null,l=0])=>({d,name,description,kind,l,section:sections[stageAt(d)].name}))
