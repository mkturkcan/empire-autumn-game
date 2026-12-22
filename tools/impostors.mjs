// Far-tree impostors baked from the near tree meshes themselves.
// node tools/impostors.mjs [preview.png]  ->  public/surface/impostors.png
// Same layout and colour convention as the old treeline.webp sprites, so the
// skyline proxies (vegetation.js, scatter.js id 17) need no new code path:
// 2048 x 2560, 4 x 5 tiles of 512. Row = survey slot (0 oak, 1 maple,
// 2 birch, 3 hemlock, 4 fir), column = the side the tree is seen from
// (scatter.js: tile = round((viewYaw - yaw) * 4 / TAU) % 4). A tile spans
// the slot's proxy card: x in [-w/2, w/2], y from -0.84 m to H - 0.84 m.
// Colours are natural summer albedo (green leaves, brown or white wood):
// the shader turns them autumnal with the per-tree fall code as before.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {inflateSync,deflateSync} from 'node:zlib'
import {arbor,spire} from '../src/arbor.js'

const {floor,min,max,abs,sin,cos,PI,round,hypot}=Math
const TW=512,TH=512,SS=2,W=TW*4,H=TH*5
const crown=[[17.37,19.37],[18.54,19.09],[16.42,22.58],[11.125,22.224],[3.957,16.827]]
const barkColour=[[.33,.3,.26],[.34,.31,.27],[.78,.76,.7],[.3,.22,.17],[.36,.34,.3]]

function readPng(url){
  const b=readFileSync(url)
  const w=b.readUInt32BE(16),h=b.readUInt32BE(20),parts=[]
  for(let p=8;p<b.length;){const n=b.readUInt32BE(p),type=b.toString('latin1',p+4,p+8);if(type==='IDAT')parts.push(b.subarray(p+8,p+8+n));p+=12+n}
  const raw=inflateSync(Buffer.concat(parts)),out=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++){
    if(raw[y*(w*4+1)]!==0)throw Error('only filter 0 (tools/foliage.mjs output)')
    out.set(raw.subarray(y*(w*4+1)+1,(y+1)*(w*4+1)),y*w*4)
  }
  return {w,h,data:out}
}
const leafAtlas=readPng(new URL('../public/surface/foliage.png',import.meta.url))
const texel=(u,v)=>{
  const x=min(leafAtlas.w-1,max(0,floor(u*leafAtlas.w))),y=min(leafAtlas.h-1,max(0,floor((1-v)*leafAtlas.h)))
  const k=(y*leafAtlas.w+x)*4,d=leafAtlas.data
  return [d[k]/255,d[k+1]/255,d[k+2]/255,d[k+3]/255]
}
function mesh(slot){
  const lod=new URL(`../public/scan/lod/fir_tree_01/lod1.bin`,import.meta.url)
  // the scanned fir only with SCAN=1 (arbor.js scanConifers is opt-in too)
  if(slot===4&&process.env.SCAN&&existsSync(lod)){
    const b=readFileSync(lod),ab=b.buffer.slice(b.byteOffset,b.byteOffset+b.length)
    const [n,i]=new Uint32Array(ab,0,2),v=spire(new Float32Array(ab,8,n*12)),idx=new Uint32Array(ab,8+n*48,i)
    const pos=new Float32Array(n*3),uv=new Float32Array(n*2),info=new Float32Array(n*4),nor=new Float32Array(n*3)
    for(let k=0;k<n;k++){pos.set(v.subarray(k*12,k*12+3),k*3);nor.set(v.subarray(k*12+3,k*12+6),k*3);uv.set(v.subarray(k*12+6,k*12+8),k*2);info.set(v.subarray(k*12+8,k*12+12),k*4)}
    return {pos,nor,uv,info,idx}
  }
  const g0=arbor(slot)
  if(process.env.MIDDLE){const a=g0.userData.middle.attributes;return {pos:a.position.array,nor:a.normal.array,uv:a.uv.array,info:a.info.array,idx:g0.userData.middle.index.array}}
  // The hero mesh plus the middle LOD's crown-fill clumps: from 130 m on a
  // crown is a closed volume, and the impostor must match the middle mesh
  // it dissolves from.
  const a=g0.attributes,b=g0.userData.middle.attributes,na=a.position.count,ib=g0.userData.middle.index.array
  const cat=(x,y)=>{const o=new Float32Array(x.length+y.length);o.set(x);o.set(y,x.length);return o}
  const idx=Array.from(g0.index.array)
  for(let t=0;t<ib.length;t+=3)if(b.info.array[ib[t]*4]>1.5)idx.push(ib[t]+na,ib[t+1]+na,ib[t+2]+na)
  return {pos:cat(a.position.array,b.position.array),nor:cat(a.normal.array,b.normal.array),uv:cat(a.uv.array,b.uv.array),info:cat(a.info.array,b.info.array),idx:Uint32Array.from(idx)}
}

const img=new Float32Array(W*H*4),nimg=new Float32Array(W*H*4)
for(let slot=0;slot<5;slot++){
  // the fir scan is reshaped to a closed-stand spire (arbor.js spire): its
  // card is the old column width again
  const m=mesh(slot),[w0,ht]=crown[slot],w=w0,evergreen=slot>2
  let reach=0;for(let i=0;i<m.pos.length;i+=3)reach=max(reach,hypot(m.pos[i],m.pos[i+2]))
  const squeeze=min(1,w*.5/reach)
  for(let view=0;view<4;view++){
    const th=view*PI/2,dx=sin(th),dz=cos(th),rx=cos(th),rz=-sin(th)
    const R=TW*SS,C=TH*SS
    const col=new Float32Array(R*C*3),nrm=new Float32Array(R*C*4),cov=new Uint8Array(R*C),depth=new Float32Array(R*C).fill(-1e9)
    const sx=new Float32Array(m.pos.length/3),sy=new Float32Array(m.pos.length/3),sz=new Float32Array(m.pos.length/3)
    for(let k=0;k<sx.length;k++){
      const x=m.pos[k*3],y=m.pos[k*3+1],z=m.pos[k*3+2]
      sx[k]=(.5+(x*rx+z*rz)*squeeze/w)*R
      sy[k]=(1-(y+.84)/ht)*C
      sz[k]=x*dx+z*dz
    }
    for(let t=0;t<m.idx.length;t+=3){
      const a=m.idx[t],b=m.idx[t+1],c=m.idx[t+2]
      const card=m.info[a*4]>1.5&&m.info[a*4]<2.5
      const x0=max(0,floor(min(sx[a],sx[b],sx[c]))),x1=min(R-1,floor(max(sx[a],sx[b],sx[c])))
      const y0=max(0,floor(min(sy[a],sy[b],sy[c]))),y1=min(C-1,floor(max(sy[a],sy[b],sy[c])))
      if(x1<x0||y1<y0)continue
      const den=(sy[b]-sy[c])*(sx[a]-sx[c])+(sx[c]-sx[b])*(sy[a]-sy[c])
      if(abs(den)<1e-9)continue
      // wood faces lit by their facing to the viewer, a little top light
      let shade=1
      if(!card){const nx=m.nor[a*3],ny=m.nor[a*3+1],nz=m.nor[a*3+2];shade=.55+.3*abs(nx*dx+nz*dz)+.15*max(0,ny)}
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const px=x+.5,py=y+.5
        const l0=((sy[b]-sy[c])*(px-sx[c])+(sx[c]-sx[b])*(py-sy[c]))/den
        const l1=((sy[c]-sy[a])*(px-sx[c])+(sx[a]-sx[c])*(py-sy[c]))/den
        const l2=1-l0-l1
        if(l0<0||l1<0||l2<0)continue
        const z=l0*sz[a]+l1*sz[b]+l2*sz[c],k=y*R+x
        if(z<=depth[k])continue
        let ao=l0*m.info[a*4+1]+l1*m.info[b*4+1]+l2*m.info[c*4+1]
        if(ao>1.5)ao-=2  // arbor.js crown-fill marker
        let rgb
        if(card){
          const u=l0*m.uv[a*2]+l1*m.uv[b*2]+l2*m.uv[c*2],v=l0*m.uv[a*2+1]+l1*m.uv[b*2+1]+l2*m.uv[c*2+1]
          const f=texel(u,v)
          if(f[3]<.5)continue
          const lum=f[1]*1.25*(.5+.5*ao)
          if(f[2]>.5)rgb=[.22*lum,.18*lum,.15*lum]
          // dark blue-green needles (fir / spruce bluer than hemlock)
          else if(evergreen)rgb=slot===4?[.056*lum*1.4,.094*lum*1.4,.072*lum*1.4]:[.075*lum*1.4,.118*lum*1.4,.068*lum*1.4]
          else rgb=[(.25+.12*(f[0]-.5))*lum,.36*lum,.1*lum]
        }else{
          const s=shade*(.6+.4*ao)
          rgb=barkColour[slot].map(c=>c*s)
        }
        // crown normal in the tile frame (x right, y up, z toward the eye) + ao
        const nx=l0*m.nor[a*3]+l1*m.nor[b*3]+l2*m.nor[c*3],ny=l0*m.nor[a*3+1]+l1*m.nor[b*3+1]+l2*m.nor[c*3+1],nz=l0*m.nor[a*3+2]+l1*m.nor[b*3+2]+l2*m.nor[c*3+2]
        let vx=nx*rx+nz*rz,vy=ny,vz=nx*dx+nz*dz
        if(card&&vz<0){vx=-vx;vy=-vy;vz=-vz}
        const nl=hypot(vx,vy,vz)||1
        nrm[k*4]=vx/nl;nrm[k*4+1]=vy/nl;nrm[k*4+2]=vz/nl;nrm[k*4+3]=card?ao:.6+.4*ao
        depth[k]=z;cov[k]=1
        col[k*3]=rgb[0];col[k*3+1]=rgb[1];col[k*3+2]=rgb[2]
      }
    }
    // 2x2 down-sample into the tile
    const ox=view*TW,oy=slot*TH
    for(let y=0;y<TH;y++)for(let x=0;x<TW;x++){
      let n=0,r=0,g=0,bl=0
      for(let j=0;j<SS;j++)for(let i=0;i<SS;i++){const k=(y*SS+j)*R+x*SS+i;if(cov[k]){n++;r+=col[k*3];g+=col[k*3+1];bl+=col[k*3+2]}}
      const o=((oy+y)*W+ox+x)*4
      const q=[0,0,0,0];for(let j=0;j<SS;j++)for(let i=0;i<SS;i++){const k=(y*SS+j)*R+x*SS+i;if(cov[k])for(let e=0;e<4;e++)q[e]+=nrm[k*4+e]}
      if(n){img[o]=r/n;img[o+1]=g/n;img[o+2]=bl/n;img[o+3]=n/(SS*SS)
        const ql=hypot(q[0],q[1],q[2])||1
        nimg[o]=q[0]/ql*.5+.5;nimg[o+1]=q[1]/ql*.5+.5;nimg[o+2]=q[2]/ql*.5+.5;nimg[o+3]=q[3]/n}
    }
  }
  console.log('slot',slot,'baked, squeeze',squeeze.toFixed(2))
}

// colour bleed into the transparent texels (push-pull) for clean mips
function bleed(buf,w,h){
  const levels=[{w,h,data:buf}]
  while(levels.at(-1).w>1&&levels.at(-1).h>1){
    const s=levels.at(-1),nw=s.w>>1,nh=s.h>>1,d=new Float32Array(nw*nh*4)
    for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){
      let sw=0;const acc=[0,0,0]
      for(const [ox,oy] of [[0,0],[1,0],[0,1],[1,1]]){const k=((y*2+oy)*s.w+x*2+ox)*4,wt=s.data[k+3];for(let c=0;c<3;c++)acc[c]+=s.data[k+c]*wt;sw+=wt}
      const k=(y*nw+x)*4;for(let c=0;c<3;c++)d[k+c]=sw>0?acc[c]/sw:0;d[k+3]=min(1,sw)
    }
    levels.push({w:nw,h:nh,data:d})
  }
  for(let l=levels.length-2;l>=0;l--){
    const {w,h,data}=levels[l],up=levels[l+1]
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const k=(y*w+x)*4,a=data[k+3];if(a>=1)continue
      const u=(min(up.h-1,y>>1)*up.w+min(up.w-1,x>>1))*4
      for(let c=0;c<3;c++)data[k+c]=data[k+c]*a+up.data[u+c]*(1-a)
      if(l>0)data[k+3]=1
    }
  }
}
const alpha=img.filter((_,i)=>i%4===3),out=new Float32Array(img)
bleed(out,W,H)
for(let i=0;i<W*H;i++)out[i*4+3]=alpha[i]
// normal + ao atlas: bled with the colour coverage so mips stay clean
const nao=nimg.filter((_,i)=>i%4===3)
for(let i=0;i<W*H;i++)nimg[i*4+3]=alpha[i]
bleed(nimg,W,H)
for(let i=0;i<W*H;i++)nimg[i*4+3]=alpha[i]>0?nao[i]:.5

const crcTable=new Int32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c})
const crc=buf=>{let c=-1;for(const b of buf)c=crcTable[(c^b)&255]^(c>>>8);return (c^-1)>>>0}
const chunk=(type,data)=>{const o=Buffer.alloc(12+data.length);o.writeUInt32BE(data.length,0);o.write(type,4,'latin1');data.copy(o,8);o.writeUInt32BE(crc(o.subarray(4,8+data.length)),8+data.length);return o}
function png(file,f,premul){
  const raw=Buffer.alloc((W*4+1)*H)
  for(let y=0;y<H;y++)for(let x=0;x<W*4;x++){
    let v=f[y*W*4+x];if(premul&&x%4!==3)v=v*f[y*W*4+x-x%4+3]+.45*(1-f[y*W*4+x-x%4+3])
    raw[y*(W*4+1)+1+x]=round(min(1,max(0,premul&&x%4===3?1:v))*255)
  }
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(W,0);ihdr.writeUInt32BE(H,4);ihdr[8]=8;ihdr[9]=6
  writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]))
}
if(!process.env.MIDDLE){
  png(new URL('../public/surface/impostors.png',import.meta.url),out)
  png(new URL('../public/surface/impostors-n.png',import.meta.url),nimg)
}
if(process.argv[2])png(process.argv[2],img,true)
console.log('impostors written')
