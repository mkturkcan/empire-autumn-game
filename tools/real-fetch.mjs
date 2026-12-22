// Downloads the raw survey data for a real route into temp/real/<id>/ so the
// rest of the pipeline (tools/real-route.mjs) can run offline.
//   node tools/real-fetch.mjs <id|all>
// Sources: OpenStreetMap via the Overpass API (ODbL, © OpenStreetMap
// contributors) and USGS 3DEP elevation via The National Map ImageServer
// (public domain). Only the query is sent; nothing about this machine.
import {mkdir,writeFile,readFile,access} from 'node:fs/promises'
import path from 'node:path'

// bbox: south, west, north, east. ref: regular expression for the OSM ref tag;
// name: optional regular expression for the OSM name tag (roads without a ref).
export const routes={
  ny23a:{title:'NY-23A · Kaaterskill Clove',bbox:[42.15,-74.25,42.23,-73.99],ref:'(^|;) ?NY 23A($|;)'},
  whiteface:{title:'Whiteface Veterans Memorial Highway',bbox:[44.35,-73.93,44.42,-73.84],ref:'(^|;) ?NY 431($|;)',name:'Veterans.? Memorial Highway'},
  ny86:{title:'NY-86 · Wilmington Notch',bbox:[44.27,-73.99,44.40,-73.80],ref:'(^|;) ?NY 86($|;)'},
  ny9n:{title:'NY-9N · Lake Shore Drive',bbox:[43.42,-73.73,43.70,-73.48],ref:'(^|;) ?NY 9N($|;)'},
  ny73:{title:'NY-73 · Cascade Lakes',bbox:[44.19,-73.97,44.28,-73.77],ref:'(^|;) ?NY 73($|;)'},
  ny218:{title:'NY-218 · Storm King Highway',bbox:[41.36,-74.04,41.46,-73.94],ref:'(^|;) ?NY 218($|;)'}
}
const UA='real-route-tool/1.0'
const exists=p=>access(p).then(()=>true,()=>false)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))

async function overpass(query,file){
  if(await exists(file))return JSON.parse(await readFile(file,'utf8'))
  for(const host of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']){
    for(let attempt=0;attempt<3;attempt++){
      try{
        const res=await fetch(host,{method:'POST',headers:{'User-Agent':UA,'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(query)})
        if(res.ok){
          const text=await res.text()
          const json=JSON.parse(text)
          await writeFile(file,text)
          return json
        }
        console.log('  overpass',host,res.status)
      }catch(e){console.log('  overpass',host,String(e.message).slice(0,80))}
      await sleep(8000*(attempt+1))
    }
  }
  throw new Error('Overpass refused the query')
}

// WGS84 → UTM zone 18N (EPSG:26918 is NAD83; the difference is under 2 m here).
export function utm(lat,lon){
  const a=6378137,f=1/298.257222101,k0=.9996,lon0=-75*Math.PI/180
  const e2=f*(2-f),ep2=e2/(1-e2),p=lat*Math.PI/180,l=lon*Math.PI/180
  const N=a/Math.sqrt(1-e2*Math.sin(p)**2),T=Math.tan(p)**2,C=ep2*Math.cos(p)**2,A=Math.cos(p)*(l-lon0)
  const M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*p)-(35*e2**3/3072)*Math.sin(6*p))
  return [500000+k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120),
          k0*(M+N*Math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720))]
}

// Uncompressed, tiled or stripped, 32-bit float GeoTIFF as the ImageServer writes it.
export function readTiff(b){
  if(b.readUInt16LE(0)!==0x4949||b.readUInt16LE(2)!==42)throw new Error('not a little-endian TIFF')
  const ifd=b.readUInt32LE(4),n=b.readUInt16LE(ifd),T={}
  for(let i=0;i<n;i++){
    const o=ifd+2+i*12,tag=b.readUInt16LE(o),typ=b.readUInt16LE(o+2),cnt=b.readUInt32LE(o+4)
    const size={1:1,2:1,3:2,4:4,12:8}[typ]||1,at=size*cnt>4?b.readUInt32LE(o+8):o+8,v=[]
    for(let k=0;k<cnt&&typ!==2;k++)v.push(typ===3?b.readUInt16LE(at+k*2):typ===4?b.readUInt32LE(at+k*4):typ===12?b.readDoubleLE(at+k*8):b[at+k])
    T[tag]=v
  }
  const w=T[256][0],h=T[257][0]
  if(T[258][0]!==32||T[259][0]!==1||(T[339]&&T[339][0]!==3))throw new Error('expected uncompressed float32')
  const out=new Float32Array(w*h)
  if(T[322]){
    const tw=T[322][0],th=T[323][0],across=Math.ceil(w/tw)
    T[324].forEach((off,t)=>{
      const tx=(t%across)*tw,ty=Math.floor(t/across)*th
      for(let y=0;y<th&&ty+y<h;y++)for(let x=0;x<tw&&tx+x<w;x++)out[(ty+y)*w+tx+x]=b.readFloatLE(off+(y*tw+x)*4)
    })
  }else{
    const rows=T[278]?T[278][0]:h
    T[273].forEach((off,s)=>{for(let y=0;y<rows&&s*rows+y<h;y++)for(let x=0;x<w;x++)out[(s*rows+y)*w+x]=b.readFloatLE(off+(y*w+x)*4)})
  }
  return {w,h,data:out}
}

async function demTile(dir,name,x0,y0,x1,y1,px){
  const meta=path.join(dir,name+'.json'),raw=path.join(dir,name+'.f32')
  if(await exists(meta)&&await exists(raw))return JSON.parse(await readFile(meta,'utf8'))
  const w=Math.round((x1-x0)/px),h=Math.round((y1-y0)/px)
  const base='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
  const q=`?bbox=${x0},${y0},${x1},${y1}&bboxSR=26918&imageSR=26918&size=${w},${h}&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=json`
  for(let attempt=0;attempt<4;attempt++){
    try{
      const info=await (await fetch(base+q,{headers:{'User-Agent':UA}})).json()
      if(!info.href)throw new Error(JSON.stringify(info).slice(0,120))
      const tiff=readTiff(Buffer.from(await (await fetch(info.href,{headers:{'User-Agent':UA}})).arrayBuffer()))
      const m={name,w:tiff.w,h:tiff.h,xmin:info.extent.xmin,ymin:info.extent.ymin,xmax:info.extent.xmax,ymax:info.extent.ymax,px:(info.extent.xmax-info.extent.xmin)/tiff.w}
      await writeFile(raw,Buffer.from(tiff.data.buffer))
      await writeFile(meta,JSON.stringify(m))
      return m
    }catch(e){console.log('  dem',name,String(e.message).slice(0,100));await sleep(5000*(attempt+1))}
  }
  throw new Error('elevation service refused tile '+name)
}

async function fetchRoute(id){
  const r=routes[id]
  if(!r)throw new Error('unknown route '+id)
  const dir=path.resolve('temp/real',id)
  await mkdir(dir,{recursive:true})
  console.log(id,r.title)
  const pick=`way[highway][ref~"${r.ref}"];`+(r.name?`way[highway][name~"${r.name}"];`:'')
  const q=`[out:json][timeout:180][bbox:${r.bbox.join(',')}];(${pick})->.r;
(.r;
 way(around.r:350)[building];
 way(around.r:700)[waterway];
 way(around.r:2500)[natural=water];
 relation(around.r:2500)[natural=water];
 way(around.r:2500)[natural=coastline];
 way(around.r:700)[natural~"cliff|bare_rock|scree|wood|scrub|wetland"];
 way(around.r:700)[landuse];
 way(around.r:350)[highway];
 way(around.r:350)[barrier];
 way(around.r:350)[power=line];
 way(around.r:350)[amenity=parking];
 node(around.r:1500)[name];
 node(around.r:300)[highway];
 node(around.r:300)[tourism];
 node(around.r:300)[power];
);out body geom;`
  const osm=await overpass(q,path.join(dir,'osm.json'))
  const re=new RegExp(r.ref),rn=r.name?new RegExp(r.name):null
  const ways=osm.elements.filter(e=>e.type==='way'&&e.tags?.highway&&(re.test(e.tags.ref||'')||(rn&&rn.test(e.tags.name||''))))
  const pts=ways.flatMap(w=>w.geometry.map(g=>utm(g.lat,g.lon)))
  console.log(`  osm: ${osm.elements.length} elements, ${ways.length} route ways, ${pts.length} route nodes`)
  if(!pts.length)throw new Error('no route ways matched')
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
  const bx0=Math.min(...xs),bx1=Math.max(...xs),by0=Math.min(...ys),by1=Math.max(...ys)
  // Fine tiles: 2 m pixels, 2 km squares, only where the road runs within 450 m.
  const fine=[],T=2000
  for(let y=Math.floor((by0-450)/T)*T;y<by1+450;y+=T)for(let x=Math.floor((bx0-450)/T)*T;x<bx1+450;x+=T){
    if(!pts.some(p=>p[0]>x-450&&p[0]<x+T+450&&p[1]>y-450&&p[1]<y+T+450))continue
    fine.push(await demTile(dir,`fine_${x}_${y}`,x,y,x+T,y+T,2))
    process.stdout.write('.')
  }
  // Coarse tiles: 10 m pixels out to 5 km for the far terrain.
  const coarse=[],C=10000
  for(let y=Math.floor((by0-5000)/C)*C;y<by1+5000;y+=C)for(let x=Math.floor((bx0-5000)/C)*C;x<bx1+5000;x+=C){
    coarse.push(await demTile(dir,`coarse_${x}_${y}`,x,y,x+C,y+C,10))
    process.stdout.write('+')
  }
  await writeFile(path.join(dir,'index.json'),JSON.stringify({id,title:r.title,bbox:r.bbox,ref:r.ref,name:r.name||null,crs:'EPSG:26918',fine,coarse,fetched:new Date().toISOString()},null,1))
  console.log(`\n  dem: ${fine.length} fine tiles (2 m), ${coarse.length} coarse tiles (10 m)`)
}

if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve('tools/real-fetch.mjs')){
  const want=process.argv[2]==='all'?Object.keys(routes):[process.argv[2]||'ny23a']
  for(const id of want){
    try{await fetchRoute(id)}catch(e){console.log('FAILED',id,e.message)}
  }
}
