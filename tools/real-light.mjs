// Baked terrain light for a real route: node tools/real-light.mjs [id ...]
// Reads the coarse world grid of public/real/<id>.json (the data of tools/real-route.mjs,
// 20 m, heights int16 x .25 m) and writes public/real/<id>.light.png, four
// tiles stacked vertically over the same grid (RGB, alpha always full so a
// decoder can never premultiply the values away):
//   0  R sky visibility (cosine-weighted, 16 azimuth horizon scan)
//      G,B bent normal x,z (.5 + .5 n)
//   1  the edge of the shade that the land past 40 m throws (from 160 m on, until Dec 23: the
//      shadow maps know only the ground of the road's own stretches, and where the survey mesh
//      takes over between two legs of a mountain road nothing nearer cast any shade):
//      R journey (morning)  G afternoon  B sunset. Not how much sun arrives, but how far
//      the line of sight to the sun passes over the ridge (.5 it grazes it, 1 or 0 eight
//      half widths of the edge above or below): between the points of a 20 m grid that runs
//      evenly, so the edge the shaders cut out of it (light.js, orlo) is a smooth line. The
//      sun itself in there gave a stair of 20 m steps on every open slope
//   2  one-bounce from sunlit slopes in view (x4 range), same three suns
//   3  the crowns around the spot (land cover, 25 m blur): R hardwood cover
//      G evergreen cover  B open water within ~80 m (morning mist lies there)
// Sampled by terrainLight() in src/light.js. The suns come from
// src/meridiana.js, the table LightRig.update reads: rebake after a change.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import path from 'node:path'
import {roads,roadSuns,skies} from '../src/meridiana.js'

const root=path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/,'$1')),'..')
const DIRS=16,REACH=7000,NEAR=40
// Half width (radians) of the shadow edge a ridge at distance D throws: the
// solar disc, or 5 m on the ground.
const soft=D=>Math.max(.0075,5/D),SPAN=8

function decode(b64){
  const b=Buffer.from(b64,'base64')
  return new Int16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
}
function png(file,w,h,rgba){
  const crcTable=new Int32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c})
  const crc=buf=>{let c=-1;for(const x of buf)c=crcTable[(c^x)&255]^(c>>>8);return (c^-1)>>>0}
  const chunk=(type,data)=>{
    const len=Buffer.alloc(4);len.writeUInt32BE(data.length)
    const td=Buffer.concat([Buffer.from(type),data]),c=Buffer.alloc(4);c.writeUInt32BE(crc(td))
    return Buffer.concat([len,td,c])
  }
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=6
  const raw=Buffer.alloc((w*4+1)*h)
  for(let y=0;y<h;y++){raw[y*(w*4+1)]=0;Buffer.from(rgba.buffer,y*w*4,w*4).copy(raw,y*(w*4+1)+1)}
  writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]))
}

function bake(id){
  const file=path.join(root,'public/real',id+'.json')
  if(!existsSync(file)){console.warn('no route data',file);return}
  const route=JSON.parse(readFileSync(file,'utf8')),far=route.far
  const {w,h,step}=far,v=decode(far.data)
  const table=roadSuns(id,route.rot),SUNS=skies.map(s=>table[s])
  const H=new Float32Array(w*h);for(let i=0;i<w*h;i++)H[i]=v[i]*.25
  let top=-1e9;for(const y of H)top=Math.max(top,y)
  const at=(x,z)=>{ // grid units, clamped bilinear
    x=Math.min(w-1.001,Math.max(0,x));z=Math.min(h-1.001,Math.max(0,z))
    const i=x|0,j=z|0,s=x-i,t=z-j,k=j*w+i
    return (H[k]*(1-s)+H[k+1]*s)*(1-t)+(H[k+w]*(1-s)+H[k+w+1]*s)*t
  }
  // Geometric march: 0.6 cell first, growing 9% per step (sky scan), and a
  // finer one toward the sun, so a narrow crest is never stepped over.
  const steps=[];for(let r=.6;r*step<4000;r*=1.09)steps.push(r)
  const sunSteps=[];for(let r=NEAR/step;r*step<REACH;r+=Math.max(.8,r*.035))sunSteps.push(r)
  const normal=(i,j)=>{
    const dx=(at(i+1,j)-at(i-1,j))/(2*step),dz=(at(i,j+1)-at(i,j-1))/(2*step)
    const l=Math.hypot(dx,1,dz);return [-dx/l,1/l,-dz/l]
  }
  const sunDir=({az,el})=>[Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el)]
  // Pass 1: sun visibility per sun (soft horizon test toward the disc).
  const orlo=SUNS.map(()=>new Float32Array(w*h))
  const sunVis=SUNS.map((sun,which)=>{
    const out=new Float32Array(w*h),hx=Math.sin(sun.az),hz=-Math.cos(sun.az),tanE=Math.tan(sun.el)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const y0=H[j*w+i]+1.5
      let free=SPAN
      for(const r of sunSteps){
        const x=i+hx*r,z=j+hz*r,dist=r*step
        // Off the survey, or the ray has cleared the highest summit.
        if(x<0||z<0||x>w-1||z>h-1||y0+dist*(tanE-SPAN*soft(dist))>top)break
        const rise=at(x,z)-y0-dist*tanE
        // Angle by which the ridge stands above the ray, against the soft disc.
        free=Math.min(free,-Math.atan2(rise,dist)/soft(dist))
        if(free<=-SPAN)break
      }
      orlo[which][j*w+i]=.5+.5*Math.max(-1,free/SPAN)
      const vis=.5+.5*Math.max(-1,Math.min(1,free))
      out[j*w+i]=vis*vis*(3-2*vis)
    }
    return out
  })
  // Pass 2: horizon scan in 16 azimuths: sky visibility, bent normal and the
  // sunlit slope that forms each horizon (its radiance fills the blocked sky).
  const sky=new Float32Array(w*h),bx=new Float32Array(w*h),bz=new Float32Array(w*h)
  const bounce=SUNS.map(()=>new Float32Array(w*h))
  const dirs=Array.from({length:DIRS},(_,k)=>{const a=(k+.5)/DIRS*Math.PI*2;return [Math.cos(a),Math.sin(a)]})
  const suns=SUNS.map(sunDir)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const y0=H[j*w+i]+1.5
    let vis=0,sx=0,sz=0,sy=0
    const b=SUNS.map(()=>0)
    for(const [dx,dz] of dirs){
      let best=-1e9,bi=i,bj=j
      for(const r of steps){
        const x=i+dx*r,z=j+dz*r
        if(x<0||z<0||x>w-1||z>h-1)break
        const t=(at(x,z)-y0)/(r*step)
        if(t>best){best=t;bi=x;bj=z}
      }
      const theta=Math.max(0,Math.atan(best))
      // Cosine-weighted unoccluded fraction for a level patch: cos^2 theta.
      const c=Math.cos(theta),open=c*c
      vis+=open/DIRS
      const mid=(theta+Math.PI/2)/2
      sx+=dx*Math.cos(mid)*open;sz+=dz*Math.cos(mid)*open;sy+=Math.sin(mid)*open
      if(theta>0){
        // Blocked sky in this direction is filled by the slope that forms
        // it, lit as far as it sees the sun and faces it.
        const k=(Math.round(bj)|0)*w+(Math.round(bi)|0),n=normal(bi,bj)
        for(let s=0;s<SUNS.length;s++){
          const d=suns[s],face=Math.max(0,n[0]*d[0]+n[1]*d[1]+n[2]*d[2])
          // The slope must also face back toward the receiver.
          const back=Math.max(0,-(n[0]*dx+n[2]*dz)*.8+n[1]*.2)
          b[s]+=(1-open)*sunVis[s][k]*face*Math.min(1,back*2.5)/DIRS
        }
      }
    }
    const l=Math.hypot(sx,sy,sz)||1
    const k=j*w+i
    sky[k]=vis;bx[k]=sx/l;bz[k]=sz/l
    for(let s=0;s<SUNS.length;s++)bounce[s][k]=b[s]
  }
  // Pass 3: canopy cover by kind and open water, from the 10 m land cover.
  // The road's own cells are paved and open; the blur hands them the crowns
  // of both verges, which is what stands over a car.
  const crown=[0,1,2].map(()=>new Float32Array(w*h)),cv=route.cover
  if(cv){
    const cls=Buffer.from(cv.data,'base64'),con=cv.conifer?Buffer.from(cv.conifer,'base64'):null
    const gather=(x,z,R,fn)=>{
      const r=Math.ceil(R/cv.step),ci=Math.round((x-cv.x0)/cv.step-.5),cj=Math.round((z-cv.z0)/cv.step-.5)
      for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){
        const i=ci+a,j=cj+b,g=Math.exp(-(a*a+b*b)*cv.step*cv.step/(R*R*.32))
        if(i>=0&&j>=0&&i<cv.w&&j<cv.h)fn(j*cv.w+i,g)
      }
    }
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=far.x0+i*step,z=far.z0+j*step,k=j*w+i
      let W=0,hard=0,ever=0,lake=0,L=0
      gather(x,z,25,(c,g)=>{const dens=(cls[c]>>4)/15,cf=con?con[c]/255:.3;W+=g;hard+=g*dens*(1-cf);ever+=g*dens*cf})
      gather(x,z,80,(c,g)=>{L+=g;if((cls[c]&15)===4)lake+=g})
      crown[0][k]=W?hard/W:.6;crown[1][k]=W?ever/W:.25;crown[2][k]=L?lake/L:0
    }
  }
  const n=w*h,out=new Uint8Array(n*4*4).fill(255),q=x=>Math.max(0,Math.min(255,Math.round(x*255)))
  for(let k=0;k<n;k++){
    out[k*4]=q(sky[k]);out[k*4+1]=q(.5+.5*bx[k]);out[k*4+2]=q(.5+.5*bz[k])
    for(let s=0;s<3;s++){out[(k+n)*4+s]=q(orlo[s][k]);out[(k+2*n)*4+s]=q(bounce[s][k]*4);out[(k+3*n)*4+s]=q(crown[s][k])}
  }
  const dest=path.join(process.env.OUT||path.join(root,'public/real'),id+'.light.png')
  png(dest,w,h*4,out)
  const mean=a=>(a.reduce((s,x)=>s+x,0)/n).toFixed(2)
  console.log(`${id}: ${w}x${h} @ ${step} m -> ${path.relative(root,dest)}  sky ${mean(sky)} hardwood ${mean(crown[0])} evergreen ${mean(crown[1])} water ${mean(crown[2])}  `+skies.map((s,i)=>`${s} el ${(SUNS[i].el*57.3).toFixed(0)} sun ${mean(sunVis[i])} bounce ${mean(bounce[i])}`).join('  '))
}

const ids=process.argv.slice(2)
for(const id of ids.length?ids:Object.keys(roads))bake(id)
