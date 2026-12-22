// Sky data built on the CPU: a single-scattering atmosphere table
// (Rayleigh + Mie + ozone, Bruneton/Hillaire coefficients) refreshed when the
// sun moves, and a tileable cloud noise volume slice set for the cloud march.
import * as T from 'three'

// Table: 32 azimuths from the sun (0..pi) by 64 elevations (-0.05..pi/2 rad,
// squared spacing so the horizon gets most rows). Rows 0..63 Rayleigh
// in-scatter with its phase applied, rows 64..127 Mie in-scatter without
// phase (the shader applies a sharp Mie lobe per pixel for the aureole).
export const SKY_W=32,SKY_H=64
const R0=6360e3,RT=6460e3
const bR=[5.802e-6,13.558e-6,33.1e-6],bMs=3.996e-6,bMe=4.44e-6,bO=[.65e-6,1.881e-6,.085e-6]
function sphere(px,py,pz,dx,dy,dz,r){
  const b=px*dx+py*dy+pz*dz,c=px*px+py*py+pz*pz-r*r,h=b*b-c
  if(h<0)return -1
  const s=Math.sqrt(h)
  return -b-s>0?-b-s:-b+s
}
function optical(px,py,pz,dx,dy,dz,out){
  // Optical depth (Rayleigh, Mie, ozone) from p to the top of the air.
  const g=sphere(px,py,pz,dx,dy,dz,R0)
  if(g>0&&(px*dx+py*dy+pz*dz)<0){out[0]=out[1]=out[2]=1e9;return out}
  const L=sphere(px,py,pz,dx,dy,dz,RT),n=6,ds=L/n
  let r=0,m=0,o=0
  for(let i=0;i<n;i++){
    const t=(i+.5)*ds,x=px+dx*t,y=py+dy*t,z=pz+dz*t
    const h=Math.hypot(x,y,z)-R0
    r+=Math.exp(-h/8000);m+=Math.exp(-h/1200);o+=Math.max(0,1-Math.abs(h-25000)/15000)
  }
  out[0]=r*ds;out[1]=m*ds;out[2]=o*ds
  return out
}
const tau=(r,m,o,c)=>bR[c]*r+bMe*m+bO[c]*o
// Radiance per unit solar irradiance along one view ray from 300 m.
function scatter(ex,ey,ez,sx,sy,sz,ray,mie){
  const py=R0+300
  let L=sphere(0,py,0,ex,ey,ez,RT)
  const g=sphere(0,py,0,ex,ey,ez,R0)
  if(g>0)L=Math.min(L,g)
  const n=18,sun=[0,0,0]
  ray[0]=ray[1]=ray[2]=mie[0]=mie[1]=mie[2]=0
  let cr=0,cm=0,co=0
  for(let i=0;i<n;i++){
    // Exponentially spaced samples: dense near the eye, sparse at the top.
    const a=L*(i*i/(n*n)),b=L*((i+1)*(i+1)/(n*n)),ds=b-a,t=(a+b)/2
    const x=ex*t,y=py+ey*t,z=ez*t,h=Math.hypot(x,y,z)-R0
    const dr=Math.exp(-h/8000),dm=Math.exp(-h/1200),dO=Math.max(0,1-Math.abs(h-25000)/15000)
    cr+=dr*ds*.5;cm+=dm*ds*.5;co+=dO*ds*.5
    optical(x,y,z,sx,sy,sz,sun)
    for(let c=0;c<3;c++){
      const tr=Math.exp(-tau(cr+sun[0],cm+sun[1],co+sun[2],c))
      ray[c]+=dr*bR[c]*tr*ds
      mie[c]+=dm*bMs*tr*ds
    }
    cr+=dr*ds*.5;cm+=dm*ds*.5;co+=dO*ds*.5
  }
}
const toHalf=T.DataUtils.toHalfFloat
// Sun scale: radiance units of the renderer (keyLight ~1.5 on a lit face).
// Calibrated so the clear October zenith at 16 degrees reads deep blue.
let scale=0
// CIE clear-sky gradation x a smooth indicatrix (no circumsolar term: the
// per-pixel Mie lobe draws the aureole). Single scattering alone makes the
// horizon ten times the zenith; the measured clear sky is about three.
function cie(e,chi){
  const z=Math.PI/2-Math.max(e,.002),g=1-Math.exp(-.32/Math.max(Math.cos(z),.02))
  const c=Math.cos(chi)
  return g*(1+.45*c*c+.45*Math.exp(-3.2*chi))
}
const REF_E=.07
function table(h,data){
  const sx=0,sy=Math.sin(h),sz=Math.cos(h)
  const ray=[0,0,0],mie=[0,0,0]
  // Physical luminance at the reference point (4 degrees up, 90 from the sun).
  scatter(Math.cos(REF_E),Math.sin(REF_E),0,sx,sy,sz,ray,mie)
  const pr0=3/(16*Math.PI)*(1+(Math.cos(REF_E)*0+Math.sin(REF_E)*sy)**2)
  const ref=(.2126*ray[0]+.7152*ray[1]+.0722*ray[2])*pr0
  const cref=cie(REF_E,Math.acos(Math.sin(REF_E)*sy))
  for(let j=0;j<SKY_H;j++){
    const v=j/(SKY_H-1),e=-.05+(Math.PI/2+.05)*v*v
    const ce=Math.cos(e),se=Math.sin(e)
    for(let i=0;i<SKY_W;i++){
      const phi=Math.PI*i/(SKY_W-1)
      const ex=ce*Math.sin(phi),ey=se,ez=ce*Math.cos(phi)
      scatter(ex,ey,ez,sx,sy,sz,ray,mie)
      const mu=ex*sx+ey*sy+ez*sz,pr=3/(16*Math.PI)*(1+mu*mu)
      // Keep the physical colour, take the luminance from the CIE model.
      const y=(.2126*ray[0]+.7152*ray[1]+.0722*ray[2])*pr
      let k=y>1e-12?ref*cie(e,Math.acos(Math.max(-1,Math.min(1,mu))))/cref/y:0
      // Below the horizon the view ends on dark ground: fade toward it.
      if(e<0)k*=Math.max(.35,1+e*13)
      // Higher scattering orders and aerosol whiten the low sky; a
      // single-scattering horizon reads green-yellow without them.
      // Twilight (sun below ~10 degrees): the low glow toward the sun goes
      // gold-orange, and the upper sky keeps a deep, saturated blue (ozone
      // and multiple scattering, which single scattering alone greys out).
      const tw=Math.min(1,Math.max(0,(.18-h)/.13)),toSun=(1+Math.cos(phi))/2
      const w=.55*Math.exp(-Math.max(e,0)/.1)*(.7+.3*(1-Math.cos(phi))/2),Y=y*k
      const tn=[.93+tw*toSun*.42,1-tw*toSun*.06,1.12-tw*toSun*.62],ty=.2126*tn[0]+.7152*tn[1]+.0722*tn[2]
      const px=[0,0,0]
      for(let c=0;c<3;c++)px[c]=ray[c]*pr*k*(1-w)+w*Y*tn[c]/ty
      if(tw>0){
        const up=Math.min(1,Math.max(0,(e-.08)/.6)),L=.2126*px[0]+.7152*px[1]+.0722*px[2]
        const b=[.55,.82,1.75],bl=.2126*b[0]+.7152*b[1]+.0722*b[2],s=1+.5*tw*up
        for(let c=0;c<3;c++)px[c]=Math.max(0,L+(px[c]*(1+tw*up*(b[c]/bl-1)*.45)-L)*s)
        const L2=.2126*px[0]+.7152*px[1]+.0722*px[2]
        for(let c=0;c<3;c++)px[c]*=L/Math.max(1e-9,L2)
      }
      for(let c=0;c<3;c++){
        data[4*(j*SKY_W+i)+c]=px[c]
        data[4*((j+SKY_H)*SKY_W+i)+c]=mie[c]
      }
      data[4*(j*SKY_W+i)+3]=data[4*((j+SKY_H)*SKY_W+i)+3]=1
    }
  }
}
// Transmittance of the direct sun at the eye, per channel.
export function sunTransmittance(h,out=[0,0,0]){
  const od=optical(0,R0+300,0,0,Math.sin(h),Math.cos(h),[0,0,0])
  for(let c=0;c<3;c++)out[c]=Math.exp(-tau(od[0],od[1],od[2],c))
  return out
}
export class SkyTable{
  constructor(){
    this.f=new Float32Array(SKY_W*SKY_H*2*4)
    this.h16=new Uint16Array(this.f.length)
    const t=this.texture=new T.DataTexture(this.h16,SKY_W,SKY_H*2,T.RGBAFormat,T.HalfFloatType)
    t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.generateMipmaps=false
    t.name='Sky / single scattering'
    this.h=null
    if(!scale){
      const d=new Float32Array(this.f.length)
      table(.285,d)
      // Calibrate on the sky 4 degrees up, 90 degrees from the sun.
      const j=Math.round(Math.sqrt((REF_E+.05)/(Math.PI/2+.05))*(SKY_H-1)),i=Math.round((SKY_W-1)/2)
      const k=4*(j*SKY_W+i)
      const y=.2126*d[k]+.7152*d[k+1]+.0722*d[k+2]
      scale=.5/y
    }
  }
  update(h){
    if(this.h!==null&&Math.abs(h-this.h)<.0025)return false
    this.h=h
    table(h,this.f)
    for(let k=0;k<this.f.length;k++)this.h16[k]=toHalf(Math.min(6e4,this.f[k]*(k%4===3?1:scale)))
    this.texture.needsUpdate=true
    return true
  }
}

// Cloud noise, 256 x 256, tiling. Channels are rank-equalised to 0..1 so a
// threshold of 1-c covers exactly the fraction c of the sky.
//  r: Perlin-Worley cumulus field (cells ~ a quarter tile)
//  g: billowy Worley fBm (cauliflower detail)
//  b: fine Worley (edge erosion)
//  a: Perlin fBm (cirrus, overcast texture, virga)
let cloudTex=null
export function cloudNoise(){
  if(cloudTex)return cloudTex
  const N=256,px=new Uint8Array(N*N*4)
  let seed=7
  const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
  const grads=[],pts={}
  for(let i=0;i<4096;i++){const a=rnd()*6.2832;grads.push([Math.cos(a),Math.sin(a)])}
  const gi=(x,y,f)=>grads[((((x%f)+f)%f)*73+(((y%f)+f)%f)*151+f*17)&4095]
  const fade=t=>t*t*t*(t*(t*6-15)+10)
  function perlin(x,y,f){
    const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y
    const d=(i,j)=>{const g=gi(X+i,Y+j,f);return g[0]*(fx-i)+g[1]*(fy-j)}
    const u=fade(fx),v=fade(fy)
    const a=d(0,0)+(d(1,0)-d(0,0))*u,b=d(0,1)+(d(1,1)-d(0,1))*u
    return a+(b-a)*v
  }
  function cell(i,j,f){
    const k=f+':'+(((i%f)+f)%f)+':'+(((j%f)+f)%f)
    return pts[k]??=[rnd(),rnd()]
  }
  function worley(x,y,f){
    const X=Math.floor(x),Y=Math.floor(y)
    let m=9
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const p=cell(X+i,Y+j,f),dx=X+i+p[0]-x,dy=Y+j+p[1]-y
      m=Math.min(m,dx*dx+dy*dy)
    }
    return Math.sqrt(m)
  }
  const ch=[new Float32Array(N*N),new Float32Array(N*N),new Float32Array(N*N),new Float32Array(N*N)]
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x/N,v=y/N,k=y*N+x
    let p=0,amp=1,sum=0
    for(let o=0,f=4;o<3;o++,f*=2){p+=perlin(u*f,v*f,f)*amp;sum+=amp;amp*=.5}
    p=p/sum*.5+.5
    const w4=1-worley(u*4,v*4,4),w8=1-worley(u*8,v*8,8),w16=1-worley(u*16,v*16,16),w32=1-worley(u*32,v*32,32)
    const wf=w4*.75+w8*.25
    // Perlin-Worley: Perlin remapped by the billowy Worley floor.
    ch[0][k]=Math.max(0,(p-(1-wf))/(wf+1e-3))*.6+wf*.4
    ch[1][k]=w8*.625+w16*.25+w32*.125
    ch[2][k]=w16*.6+w32*.4
    let q=0;amp=1;sum=0
    for(let o=0,f=2;o<6;o++,f*=2){q+=perlin(u*f+.37,v*f+.11,f)*amp;sum+=amp;amp*=.55}
    ch[3][k]=q
  }
  for(let c=0;c<4;c++){
    const idx=Array.from(ch[c].keys()).sort((a,b)=>ch[c][a]-ch[c][b])
    for(let r=0;r<idx.length;r++)px[4*idx[r]+c]=Math.min(255,Math.floor(256*r/idx.length))
  }
  const t=cloudTex=new T.DataTexture(px,N,N,T.RGBAFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.name='Sky / cloud noise';t.needsUpdate=true
  return t
}
