// NLCD 2021 rasters cached in temp/real/<id>/nlcd_{cover,canopy}.tif (+ .json
// with the requested UTM 18N extent). A TIFF reader for either byte order,
// strips or tiles, uncompressed, 8/16/32-bit samples.
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'

export function readTiffAny(b){
  const le=b.readUInt16LE(0)===0x4949
  if(!le&&b.readUInt16BE(0)!==0x4d4d)throw new Error('not a TIFF')
  const u16=o=>le?b.readUInt16LE(o):b.readUInt16BE(o),u32=o=>le?b.readUInt32LE(o):b.readUInt32BE(o)
  if(u16(2)!==42)throw new Error('BigTIFF or bad magic')
  const ifd=u32(4),n=u16(ifd),T={}
  for(let i=0;i<n;i++){
    const o=ifd+2+i*12,tag=u16(o),typ=u16(o+2),cnt=u32(o+4)
    const size={1:1,2:1,3:2,4:4,6:1,7:1,8:2,9:4,11:4,12:8,16:8}[typ]||1
    const at=size*cnt>4?u32(o+8):o+8,v=[]
    if(typ!==2)for(let k=0;k<cnt;k++)v.push(typ===3?u16(at+k*2):typ===4?u32(at+k*4):typ===12?(le?b.readDoubleLE(at+k*8):b.readDoubleBE(at+k*8)):typ===11?(le?b.readFloatLE(at+k*4):b.readFloatBE(at+k*4)):b[at+k])
    T[tag]=v
  }
  const w=T[256][0],h=T[257][0],bits=T[258]?.[0]??1,comp=T[259]?.[0]??1,fmt=T[339]?.[0]??1,spp=T[277]?.[0]??1
  if(comp!==1)throw new Error('compressed TIFF (compression '+comp+')')
  if(spp!==1)throw new Error('expected one sample per pixel, got '+spp)
  const bytes=bits/8,read=o=>bits===8?b[o]:bits===16?u16(o):fmt===3?(le?b.readFloatLE(o):b.readFloatBE(o)):u32(o)
  const out=new Float32Array(w*h)
  if(T[322]){
    const tw=T[322][0],th=T[323][0],across=Math.ceil(w/tw)
    T[324].forEach((off,t)=>{const tx=(t%across)*tw,ty=Math.floor(t/across)*th
      for(let y=0;y<th&&ty+y<h;y++)for(let x=0;x<tw&&tx+x<w;x++)out[(ty+y)*w+tx+x]=read(off+(y*tw+x)*bytes)})
  }else{
    const rows=T[278]?.[0]??h
    T[273].forEach((off,s)=>{for(let y=0;y<rows&&s*rows+y<h;y++)for(let x=0;x<w;x++)out[(s*rows+y)*w+x]=read(off+(y*w+x)*bytes)})
  }
  return {w,h,bits,le,data:out,tags:T}
}
// A cached NLCD layer (the MRLC service warps its Albers grid to the
// requested UTM 18N, EPSG:26918, over a larger extent than requested).
// Georeferenced by ModelTransformationTag 34264 (row-major 4x4, pixel
// corner): E = m0*col + m1*row + m3, N = m4*col + m5*row + m7; pixels are
// anisotropic. sample(E,N) takes UTM 18N and returns the cell value, or
// null outside the image (and for 0, no data, in the class layer).
export async function loadNlcd(dir,name){
  const tif=`${dir}/nlcd_${name}.tif`,meta=`${dir}/nlcd_${name}.json`
  if(!existsSync(tif))return null
  const r=readTiffAny(await readFile(tif)),M=r.tags[34264]
  if(!M||M.length<16)throw new Error(tif+': no ModelTransformationTag')
  const m=existsSync(meta)?JSON.parse(await readFile(meta,'utf8')):null
  const det=M[0]*M[5]-M[1]*M[4],{w,h,data}=r
  const L={...r,extent:m,transform:M}
  L.sample=(E,N)=>{const x=E-M[3],y=N-M[7],c=(M[5]*x-M[1]*y)/det,rr=(-M[4]*x+M[0]*y)/det,i=Math.floor(c),j=Math.floor(rr)
    if(i<0||j<0||i>=w||j>=h)return null
    const v=data[j*w+i];return name==='cover'&&!v?null:v}
  return L
}
// UTM 18N (GRS80) -> lat/lon degrees
export function utmInv(E,N){
  const a=6378137,f=1/298.257222101,k0=.9996,lon0=-75*Math.PI/180,e2=f*(2-f),ep2=e2/(1-e2)
  const e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2)),M=N/k0,mu=M/(a*(1-e2/4-3*e2**2/64-5*e2**3/256))
  const p1=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu)+(1097*e1**4/512)*Math.sin(8*mu)
  const N1=a/Math.sqrt(1-e2*Math.sin(p1)**2),T1=Math.tan(p1)**2,C1=ep2*Math.cos(p1)**2,R1=a*(1-e2)/(1-e2*Math.sin(p1)**2)**1.5,D=(E-500000)/(N1*k0)
  const lat=p1-(N1*Math.tan(p1)/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*ep2)*D**4/24+(61+90*T1+298*C1+45*T1*T1-252*ep2-3*C1*C1)*D**6/720)
  const lon=lon0+(D-(1+2*T1+C1)*D**3/6+(5-2*C1+28*T1-3*C1*C1+8*ep2+24*T1*T1)*D**5/120)/Math.cos(p1)
  return [lat*180/Math.PI,lon*180/Math.PI]
}
// lat/lon -> CONUS Albers (EPSG:5070, NAD83/GRS80)
export function albers(lat,lon){
  const a=6378137,f=1/298.257222101,e2=f*(2-f),e=Math.sqrt(e2),r=Math.PI/180
  const q=p=>{const s=Math.sin(p);return (1-e2)*(s/(1-e2*s*s)-Math.log((1-e*s)/(1+e*s))/(2*e))},m=p=>Math.cos(p)/Math.sqrt(1-e2*Math.sin(p)**2)
  const p1=29.5*r,p2=45.5*r,p0=23*r,l0=-96*r,m1=m(p1),m2=m(p2),q1=q(p1),q2=q(p2),q0=q(p0)
  const n=(m1*m1-m2*m2)/(q2-q1),C=m1*m1+n*q1,rho0=a*Math.sqrt(C-n*q0)/n,rho=a*Math.sqrt(C-n*q(lat*r))/n,t=n*(lon*r-l0)
  return [rho*Math.sin(t),rho0-rho*Math.cos(t)]
}
