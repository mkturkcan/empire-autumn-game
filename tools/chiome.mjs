// Far crowns of the real roads, baked from the near trees (src/chioma.js).
// node tools/chiome.mjs [preview.png]  ->  public/surface/chiome.png, chiome-n.png
// 4 x 8 tiles: row = survey slot, then the three hardwoods without leaves;
// column = side seen (scatter.js tile). The two needle rows hold eight trees each, in
// tiles half as wide (src/aghi.js varieta): 4 hemlocks, 4 pines; 4 firs, 4 spruces. A tile
// spans the proxy card of the slot: x in [-w/2, w/2], y from -.84 m to H-.84.
// Same channels as the leaf atlas, so vegetation.js shades both with one code:
// chiome.png    R hue seed (conifer: new growth), G albedo, B wood, A coverage
// chiome-n.png  RGB direction of the crown opening in the tile frame (x right,
//               y up, z to the eye), A visibility through the own crown
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {readFileSync,writeFileSync,renameSync,mkdirSync,copyFileSync,rmSync} from 'node:fs'
import {inflateSync,deflateSync} from 'node:zlib'
// (PROVA=<folder in temp/trees>: the new crowns with the atlas of that folder, written there)
const prova=true,folder=process.env.PROVA,{chioma,pineForm,firForm,turned,dipped}=await import('../src/chioma2.js'),{posa,PINO}=await import('../src/aghi.js'),place=new URL(folder?'../temp/trees/'+folder+'/':'../public/surface/',import.meta.url)

const {floor,ceil,min,max,abs,sin,cos,PI,round,hypot,sqrt,pow}=Math
const ROWS=8,TS=+(process.env.TILE||512),SS=3,W=TS*4,H=TS*ROWS
export const crown=[[17.37,19.37],[18.54,19.09],[16.42,22.58],[11.125,22.224],[8.6,16.827]]
export function readPng(url){
  const b=readFileSync(url),w=b.readUInt32BE(16),h=b.readUInt32BE(20),ch=b[25]===6?4:3,parts=[]
  for(let p=8;p<b.length;){const n=b.readUInt32BE(p);if(b.toString('latin1',p+4,p+8)==='IDAT')parts.push(b.subarray(p+8,p+8+n));p+=12+n}
  const raw=inflateSync(Buffer.concat(parts)),st=w*ch,out=new Uint8Array(st*h)
  for(let y=0;y<h;y++){
    const f=raw[y*(st+1)],r=y*(st+1)+1,o=y*st
    if(f>1)throw Error('PNG filter '+f)
    for(let x=0;x<st;x++)out[o+x]=raw[r+x]+(f&&x>=ch?out[o+x-ch]:0)
  }
  return {w,h,ch,data:out}
}
export function writePng(file,buf,w,h){
  const T=new Int32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c})
  const crc=b=>{let c=-1;for(let i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return (c^-1)>>>0}
  const chunk=(t,d)=>{const o=Buffer.alloc(12+d.length);o.writeUInt32BE(d.length,0);o.write(t,4,'latin1');d.copy(o,8);o.writeUInt32BE(crc(o.subarray(4,8+d.length)),8+d.length);return o}
  const raw=Buffer.alloc((w*4+1)*h)
  for(let y=0;y<h;y++){const r=y*(w*4+1),o=y*w*4;raw[r]=1;for(let x=0;x<w*4;x++)raw[r+1+x]=(buf[o+x]-(x>3?buf[o+x-4]:0))&255}
  const i=Buffer.alloc(13);i.writeUInt32BE(w,0);i.writeUInt32BE(h,4);i[8]=8;i[9]=6
  // the page may load at any moment: never leave a half-written atlas
  // (written in temp/ and moved when complete: a server that watches the target
  // folder stops at a locked, half-written file)
  const dir=new URL('../temp/',import.meta.url),tmp=new URL('png-'+process.pid+'.tmp',dir);mkdirSync(dir,{recursive:true})
  writeFileSync(tmp,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',i),chunk('IDAT',deflateSync(raw,{level:7})),chunk('IEND',Buffer.alloc(0))]))
  // (a page that loads the old picture right now holds it for a moment)
  for(let i=0;;i++)try{renameSync(tmp,file);break}catch(e){if(i>6){copyFileSync(tmp,file);rmSync(tmp);break}Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,250)}
}
let A,B
const texel=(m,u,v,o)=>{const x=min(m.w-1,max(0,floor(u*m.w))),y=min(m.h-1,max(0,floor((1-v)*m.h))),k=(y*m.w+x)*4;for(let i=0;i<4;i++)o[i]=m.data[k+i]/255;return o}
function tile(row,view){
  // the hemlock row: two sides of hemlock, two of white pine
  const aghi=prova&&(row===3||row===4),specie=view
  if(aghi)view=0
  const bare=row>4,slot=bare?row-5:row,pine=row===3&&view>1
  if(row===3)view%=2
  const habit=slot===4?view:-1;if(habit>=0)view=0 // the four fir habits, all from one side
  A??=readPng(new URL('foglie.png',place));B??=readPng(new URL('foglie-n.png',place))
  // MIDDLE=1 bakes the middle mesh instead: the two must look alike
  const g0=chioma(slot),g=process.env.MIDDLE?g0.userData.middle:g0,[w,ht]=crown[slot]
  const pos=g.attributes.position.array,nor=g.attributes.normal.array,uv=g.attributes.uv.array,info=g.attributes.info.array,idx=g.index.array
  const th=view*PI/2,dx=sin(th),dz=cos(th),rx=cos(th),rz=-sin(th),N=TS*SS,NX=aghi?N/2:N,TX=aghi?TS/2:TS,n=pos.length/3
  const depth=new Float32Array(NX*N).fill(-1e9),c=new Float32Array(NX*N*3),q=new Float32Array(NX*N*4)
  const X=new Float32Array(n),Y=new Float32Array(n),Z=new Float32Array(n)
  // The form of the species for the leaves and their sockets, then the swing
  // toward the eye (chioma.js turned, dipped): on the card as in the wood.
  const gone=new Uint8Array(n),lato=g.attributes.lato.array,asse=g.attributes.asse.array,form=pine?p=>pineForm(...p):habit>=0?p=>firForm(...p,habit):p=>p
  // (needle trees: aghi.js places them, as the shader does; pines are painted a fifth
  // smaller and drawn a fifth larger)
  let shift=0,alta=1
  if(aghi){
    const v=(slot-3)*8+specie,P=posa(g,slot,v,[0,0,1],true)
    pos.set(P.pos);nor.set(P.nor);gone.set(P.gone)
    // (the middle girth of these poles, and what stands on them moved in: vegetation.js)
    for(let k=0;k<n;k++){const y=max(pos[k*3+1],0),d=hypot(pos[k*3],pos[k*3+2])||1,in_=.38*min(d,.3*(1-.85*min(1,y/20.5)))/d;pos[k*3]*=1-in_;pos[k*3+2]*=1-in_}
    shift=P.shift;if(slot===3&&specie>3)alta=1+PINO
  }else for(let k=0;k<n;k++){
    const a=[pos[k*3],pos[k*3+1],pos[k*3+2]],leaf=info[k*4]>1.5;if(pine&&!leaf&&info[k*4+3]<1e-4)continue
    let q=form(a)
    if(leaf){
      const h=form([a[0]-lato[k*3],a[1]-lato[k*3+1],a[2]-lato[k*3+2]]),o=[q[0]-h[0],q[1]-h[1],q[2]-h[2]],f=[asse[k*3],asse[k*3+1],asse[k*3+2]],v=[dx,0,dz]
      const [r,left]=slot>2&&abs(f[1])>.5?[dipped(o,f,v),1]:turned(o,f,v);const big=bare&&!prova?1.12:1;q=[h[0]+r[0]*big,h[1]+r[1]*big,h[2]+r[2]*big];gone[k]=left<.5?1:0
    }
    // (the middle girth of these trees: the pole thinned, all that stands on it moved in,
    // vegetation.js; the shader makes it thinner or thicker for each tree, fogliame.js dove)
    if(slot<3){const y=max(q[1],0),d=hypot(q[0],q[2])||1,rt=[.36,.3,.17][slot]*(1-.85*min(1,y/[12.6,13.8,19.4][slot])),in_=.4*min(d,rt)/d;q=[q[0]*(1-in_),q[1],q[2]*(1-in_)]}
    pos[k*3]=q[0];pos[k*3+1]=q[1];pos[k*3+2]=q[2]
  }
  for(let k=0;k<n;k++){const x=pos[k*3],z=pos[k*3+2];X[k]=(.5+(x*rx+z*rz)/w/alta)*NX;Y[k]=(1-(pos[k*3+1]/alta+.84)/ht)*N;Z[k]=x*dx+z*dz}
  const f=[0,0,0,0],fb=[0,0,0,0]
  for(let t=0;t<idx.length;t+=3){
    const a=idx[t],b=idx[t+1],e=idx[t+2],leaf=info[a*4]>1.5;if((leaf||aghi)&&gone[a])continue
    // without leaves a third of the sprays is enough (vegetation.js bareTree)
    if(!prova&&leaf&&bare&&((info[a*4+2]-.9)*36.7+view*.37+9)%1>.38)continue
    // (single twigs stand four to a cell, dead ones are always bare)
    const dead=prova&&leaf&&slot<3&&(bare||info[a*4]>2.1),cu=floor(uv[a*2]*8),c0=cu<2?4:cu+4
    const x0=max(0,floor(min(X[a],X[b],X[e]))),x1=min(NX-1,floor(max(X[a],X[b],X[e]))),y0=max(0,floor(min(Y[a],Y[b],Y[e]))),y1=min(N-1,floor(max(Y[a],Y[b],Y[e])))
    const den=(Y[b]-Y[e])*(X[a]-X[e])+(X[e]-X[b])*(Y[a]-Y[e]);if(abs(den)<1e-9)continue
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const px=x+.5-X[e],py=y+.5-Y[e],l0=((Y[b]-Y[e])*px+(X[e]-X[b])*py)/den,l1=((Y[e]-Y[a])*px+(X[a]-X[e])*py)/den,l2=1-l0-l1
      if(l0<0||l1<0||l2<0)continue
      let z=l0*Z[a]+l1*Z[b]+l2*Z[e];const k=y*NX+x
      if(z<=depth[k])continue
      const at=(arr,s,o)=>l0*arr[a*s+o]+l1*arr[b*s+o]+l2*arr[e*s+o]
      let r=.5,al=.5,wd=1,vis=at(info,4,1)
      if(leaf){
        let u=at(uv,2,0),v=at(uv,2,1)
        // the same branches on the bare-twig cells (vegetation.js leafless)
        if(dead){u=(u*8%1+c0)/8;v=(v*5%1)*.2}else if(bare){u+=.5;v=(v*5%1)*.2}else if(aghi)u+=shift;else if(pine)u+=.5
        texel(A,u,v,f);if(f[3]<.42)continue
        texel(B,u,v,fb)
        // the light inside the spray joins the crown's
        r=f[0];al=f[1];wd=f[2]>.55?1:0;vis*=.45+.75*fb[2]
      }else{const nx=nor[a*3],nz=nor[a*3+2];al=.42+.16*abs(nx*dx+nz*dz);vis=(vis-.3)/1.25}
      let vx=at(nor,3,0),vy=at(nor,3,1),vz=at(nor,3,2);const tx=vx*rx+vz*rz,tz=vx*dx+vz*dz,l=hypot(vx,vy,vz)||1
      depth[k]=z;c[k*3]=r;c[k*3+1]=al;c[k*3+2]=wd;q[k*4]=tx/l;q[k*4+1]=vy/l;q[k*4+2]=tz/l;q[k*4+3]=max(0,vis)
    }
  }
  const o1=new Float32Array(TX*TS*4),o2=new Float32Array(TX*TS*4)
  for(let y=0;y<TS;y++)for(let x=0;x<TX;x++){
    let m=0;const s=[0,0,0,0,0,0,0]
    for(let j=0;j<SS;j++)for(let i=0;i<SS;i++){const k=(y*SS+j)*NX+x*SS+i;if(depth[k]<-1e8)continue;m++;for(let h=0;h<3;h++)s[h]+=c[k*3+h];for(let h=0;h<4;h++)s[3+h]+=q[k*4+h]}
    if(!m)continue
    const k=(y*TX+x)*4;for(let h=0;h<3;h++)o1[k+h]=s[h]/m;o1[k+3]=m/SS/SS
    const l=hypot(s[3],s[4],s[5])||1;for(let h=0;h<3;h++)o2[k+h]=s[3+h]/l*.5+.5;o2[k+3]=s[6]/m
  }
  const cover=o1.filter((_,i)=>i%4===3);bleed(o1,cover,TX);bleed(o2,cover,TX)
  const a8=new Uint8Array(o1.length),b8=new Uint8Array(o2.length)
  for(let i=0;i<o1.length;i++){a8[i]=round(255*min(1,max(0,i%4===3?cover[i>>2]:o1[i])));b8[i]=round(255*min(1,max(0,o2[i])))}
  // (how far this tree reaches to the side at the five heights of its card, vegetation.js ext)
  const ext=[[0,.16],[.16,.48],[.48,.77],[.77,1]].map(([t0,t1])=>{let m=0;for(let y=floor((1-t1)*TS);y<min(TS,ceil((1-t0)*TS));y++)for(let x=0;x<TX;x++)if(cover[y*TX+x]>.1)m=max(m,abs(x+.5-TX/2)/TX*2);return +m.toFixed(2)})
  return {a:a8,b:b8,ext}
}
// push-pull: mips never mix the crown edge with black
function bleed(buf,cover,TX=TS){
  const lv=[{w:TX,h:TS,d:buf,a:cover}]
  for(let w=TX,H=TS;w>1&&w%2===0;w>>=1,H>>=1){const s=lv.at(-1),n=w>>1,m=H>>1,d=new Float32Array(n*m*4),a=new Float32Array(n*m)
    for(let y=0;y<m;y++)for(let x=0;x<n;x++){let sw=0;const k=y*n+x;for(const [i,j] of [[0,0],[1,0],[0,1],[1,1]]){const o=(y*2+j)*w+x*2+i,g=s.a[o];sw+=g;for(let c=0;c<4;c++)d[k*4+c]+=s.d[o*4+c]*g}if(sw)for(let c=0;c<4;c++)d[k*4+c]/=sw;a[k]=min(1,sw)}
    lv.push({w:n,h:m,d,a})}
  for(let l=lv.length-2;l>=0;l--){const {w,h,d,a}=lv[l],u=lv[l+1];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,g=a[k];if(g>=1)continue;const o=min(u.h-1,y>>1)*u.w+min(u.w-1,x>>1);for(let c=0;c<4;c++)d[k*4+c]=d[k*4+c]*g+u.d[o*4+c]*(1-g);if(l)a[k]=1}}
}
if(!isMainThread){
  if(process.argv[1]?.includes('chiome'))parentPort.on('message',([s,v])=>{const r=tile(s,v);parentPort.postMessage({s,v,...r},[r.a.buffer,r.b.buffer])})
}else if(process.argv[1]?.includes('chiome')){
  const t0=Date.now(),out=Buffer.alloc(W*H*4),nor=Buffer.alloc(W*H*4),jobs=[]
  for(let s=0;s<ROWS;s++)for(let v=0;v<(prova&&(s===3||s===4)?8:4);v++)jobs.push([s,v])
  let left=jobs.length
  await new Promise(done=>{for(let i=0;i<10;i++){
    const w=new Worker(new URL(import.meta.url)),next=()=>{const j=jobs.shift();if(j)w.postMessage(j);else w.terminate()}
    w.on('message',m=>{const t=m.a.length/TS/4;if(t<TS)console.log('row',m.s,'tree',m.v,'reach',m.ext.join(' '));for(let y=0;y<TS;y++){const o=((m.s*TS+y)*W+m.v*t)*4;out.set(m.a.subarray(y*t*4,(y+1)*t*4),o);nor.set(m.b.subarray(y*t*4,(y+1)*t*4),o)}if(!--left)done();next()})
    w.on('error',e=>{console.error(e);process.exit(1)});next()}})
  if(!process.env.MIDDLE){writePng(new URL('chiome.png',place),out,W,H);writePng(new URL('chiome-n.png',place),nor,W,H)}
  if(process.argv[2]){
    // review: rough October colours under a low sun from the upper left
    const p=Buffer.alloc(W*H*4),S=[-.66,.5,.56]
    for(let i=0;i<W*H;i++){
      const row=floor(i/W/TS),s=row>4?row-5:row,k=i*4,a=out[k+3]/255,sd=out[k]/255,g=out[k+1]/255,v=nor[k+3]/255,wd=out[k+2]/255
      const d=(nor[k]/127.5-1)*S[0]+(nor[k+1]/127.5-1)*S[1]+(nor[k+2]/127.5-1)*S[2],sv=min(1,max(0,v+3*v*(1-v)*d))
      const h=min(1,max(0,.44+(sd-.5)*.5+(v-.35)*.5));let c=s>2?[.05+.05*sd,.09+.07*sd,.06+.02*sd]:h<.3?[.42,.48,.14]:h<.5?[.8,.6,.13]:h<.7?[.79,.4,.1]:[.64,.16,.07]
      c=c.map((x,j)=>x*(1-wd)+[.22,.19,.17][j]*wd)
      for(let j=0;j<3;j++)p[k+j]=round(255*pow(min(1,max(0,(1-a)*[.5,.58,.68][j]+a*c[j]*g*2*(1.5*[1,.85,.65][j]*sv+[.23,.27,.35][j]*(.2+1.1*v)))),1/2.2));p[k+3]=255
    }
    writePng(process.argv[2],p,W,H)
  }
  console.log('chiome',((Date.now()-t0)/1000).toFixed(1)+' s');process.exit(0)
}
