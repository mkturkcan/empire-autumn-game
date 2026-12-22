// Coordinates in the single 1536 px screen-print atlas, shared by the
// road worker and the painter. The two directions of an arrow use the
// same plate. A reversed U never reverses the winding of the metalwork.
import {sections,finishName,tunnels,real} from './route.js'

// The real roads print their own plates (sign-ny.js): there faces starts empty,
// and the atlas gets its size once every sign has its place.
export const atlasSize=2048,atlas={w:atlasSize,h:atlasSize,ppm:0}
export const tunnelCell=i=>15+i
export const shortRun=tunnelCell(tunnels.length)
export const faces=[]
function plate(cell,kind,x,y,width,height,label='',pad=16,route=''){
  if(real)return
  faces[cell]={cell,kind,x,y,width,height,label,pad,route}
}
plate(1,'chevron',0,0,384,384)
faces[0]=faces[1]
plate(2,'warning',384,0,384,384)
plate(8,'warning',768,0,384,384)
plate(3,'warning',1152,0,384,384)
// Black-on-yellow advisory plaques below a curve warning (W13-1P).
plate(4,'advisory',0,384,320,336,'25')
plate(5,'advisory',320,384,320,336,'40')
plate(7,'tunnel',640,384,384,336)
// Green guide signs carry the NY touring route that serves each stage.
const destinations=[...sections.slice(1).map(s=>s.name),finishName]
export const routeShields=['23A','86','86','431','22','22']
for(const [i,name] of destinations.entries()){
  plate(9+i,'direction',i%2*768,832+Math.floor(i/2)*232,768,232,name,16,routeShields[i])
}
// Deer crossing (W11-3) and R2-1 regulatory limits in miles per hour.
export const deerCell=26,limitCell={55:27,45:28,30:29}
plate(deerCell,'warning',1536,0,384,384)
plate(27,'speed',1536,384,256,320,'55')
plate(28,'speed',1792,384,256,320,'45')
plate(29,'speed',1536,704,256,320,'30')
const feet=m=>Math.round(m*3.28084/10)*10+' FT'
// Twelve narrow inserts, including a surveyed length for each gallery.
const inserts=[[6,'NEXT 2 MILES'],...tunnels.map(([a,b],i)=>[tunnelCell(i),feet(b-a)]),[shortRun,'NEXT 1000 FT']]
for(const [i,[cell,label]] of inserts.entries()){
  const x=i<6?1024+(i%2)*256:(i-6)*256
  const y=i<6?384+Math.floor(i/2)*112:720
  plate(cell,'distance',x,y,256,112,label,10)
}
