// The mountains beyond the survey grids, for a road with a grand view.
//   node tools/real-monti.mjs whiteface   -> public/real/<id>.monti.bin
// Offline: joins the 10 m 3DEP tiles cached for ALL roads (temp/real/*/coarse_*)
// into one height field. Round Whiteface they reach from the Saranac Lakes to
// Keene and south past Mount Marcy, so Lake Placid, the McKenzie range and the
// High Peaks are the surveyed ones. Beyond the tiles there is no data here:
// named summits at their published places and heights (from memory, good to a
// few hundred metres) stand on rolling ground that only fills the haze.
//
// Written for src/monti.js:
//   levels   nested height grids outside the 200 m survey grid (real-far.js):
//            50 m cells to 9 km past its rim, 200 m to 30 km, 1 km to 110 km;
//            only vertices some point of the road can see
//   shade    share of the sun disc over the ridges, 100 m cells, one channel
//            per sky (journey, afternoon, sunset), over the survey grid too
//   water    outlines of the lakes as triangles, each at its own level
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {utm} from './real-fetch.mjs'
import {roadSuns,skies} from '../src/meridiana.js'

const id=process.argv[2]||'whiteface'
globalThis.__route=id
const {real,roadPoint,LENGTH}=await import('../src/route.js')
const {min,max,abs,floor,ceil,round,sin,cos,tan,hypot,exp,pow,PI}=Math
const mix=(a,b,k)=>a+(b-a)*k,clamp=(x,a,b)=>min(b,max(a,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const {E:E0,N:N0}=real.origin,cr=cos(real.rot),sr=sin(real.rot),datum=real.datum
const toUTM=(x,z)=>[E0+x*cr-z*sr,N0-x*sr-z*cr]
const toGame=(E,N)=>{const x=E-E0,n=N-N0;return [x*cr-n*sr,-(x*sr+n*cr)]}
const clock=performance.now(),say=(...a)=>console.log(((performance.now()-clock)/1000).toFixed(1)+' s',...a)

// ---- the tiles, joined at 10 m ----
const tiles=new Map()
for(const dir of fs.readdirSync('temp/real')){
  const d=path.join('temp/real',dir);if(!fs.statSync(d).isDirectory())continue
  for(const f of fs.readdirSync(d))if(/^coarse_.*\.json$/.test(f)){
    const m=JSON.parse(fs.readFileSync(path.join(d,f),'utf8')),k=round(m.xmin/1e4)+','+round(m.ymin/1e4)
    if(!tiles.has(k))tiles.set(k,{...m,i:round(m.xmin/1e4),j:round(m.ymin/1e4),raw:path.join(d,f.replace('.json','.f32'))})
  }
}
// the connected block of tiles round this road
const start=floor(E0/1e4)+','+floor(N0/1e4),block=new Set([start]),todo=[start]
while(todo.length){const [i,j]=todo.pop().split(',').map(Number);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=(i+a)+','+(j+b);if(tiles.has(k)&&!block.has(k)){block.add(k);todo.push(k)}}}
const list=[...block].map(k=>tiles.get(k)),I0=min(...list.map(t=>t.i)),I1=max(...list.map(t=>t.i))+1,J0=min(...list.map(t=>t.j)),J1=max(...list.map(t=>t.j))+1
const ex0=I0*1e4,ex1=I1*1e4,ny0=J0*1e4,ny1=J1*1e4,DW=(I1-I0)*1000,DH=(J1-J0)*1000
const D=new Float32Array(DW*DH).fill(NaN) // row 0 = south edge, cell centres at +5 m
for(const t of list){
  const b=fs.readFileSync(t.raw),v=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),oi=(t.i-I0)*1000,oj=(t.j-J0)*1000
  for(let j=0;j<1000;j++)for(let i=0;i<1000;i++)D[(oj+999-j)*DW+oi+i]=v[j*t.w+i]
}
say(`tiles ${list.length}: E ${ex0/1000}..${ex1/1000} N ${ny0/1000}..${ny1/1000} km`)
const survey=(E,N)=>{
  const u=clamp((E-ex0)/10-.5,0,DW-1.001),v=clamp((N-ny0)/10-.5,0,DH-1.001),i=floor(u),j=floor(v),a=u-i,b=v-j,k=j*DW+i
  return (D[k]*(1-a)+D[k+1]*a)*(1-b)+(D[k+DW]*(1-a)+D[k+DW+1]*a)*b
}

// ---- beyond the tiles ----
// lat, lon, height of the open ground, how hilly (0 plain, 1 mountains)
const ground=[[44.33,-74.13,475,1],[44.23,-74.47,475,.8],[44.44,-74.25,495,.6],[44.85,-74.29,220,.15],[44.67,-74.98,130,.1],[44.93,-74.89,63,.02],[45.09,-74.18,50,.02],[45.5,-73.6,30,.02],[44.70,-73.45,35,.03],[44.72,-73.72,420,.7],[44.5,-73.33,29,0],[44.44,-73.67,170,.7],[44.5,-73.48,130,.35],[44.48,-73.2,60,.1],[44.22,-73.59,170,1],[44.18,-73.43,50,.25],[44.17,-73.25,45,.08],[44.01,-73.17,110,.12],[44.47,-72.69,220,.8],[44.34,-72.76,150,.9],[44.81,-73.08,120,.2],[43.97,-74.17,480,.9],[43.97,-74.42,500,.8],[43.7,-73.99,300,.9],[43.84,-73.76,250,.8],[43.85,-73.42,60,.4],[43.61,-72.97,170,.7],[43.78,-74.27,500,.9],[44.28,-74.67,480,.35],[44.22,-74.84,455,.4],[44.55,-74.05,520,.7],[44.73,-74.16,440,.5],[44.95,-73.6,90,.08],[45.2,-73.2,45,.02],[44.6,-72.55,250,.8],[44.05,-72.75,300,.9],[44.5,-74.7,300,.3]]
  .map(([a,o,h,r])=>[...utm(a,o),h,r])
const summits=[[44.2342,-74.2039,1027],[44.16,-74.1997,1328],[44.1581,-74.1728,1255],[44.1539,-74.2111,1256],[44.1436,-74.2156,1231],[44.0825,-74.1314,1403],[44.0986,-74.1321,1354],[44.0958,-74.16,1164],[44.1617,-74.4772,957],[44.2137,-74.5967,775],[44.4081,-74.3292,878],[44.5417,-74.5036,768],[44.6036,-74.2161,1003],[44.5497,-74.1458,1016],[44.7058,-73.8653,1167],[44.7475,-73.92,900],[44.4033,-73.5103,664],
  [44.5439,-72.8143,1340],[44.3195,-72.8863,1244],[44.42,-72.82,1122],[44.36,-72.79,1040],[44.1603,-72.9293,1244],[44.1203,-72.9357,1221],[44.27,-72.92,1123],[44.1947,-72.93,1118],[44.01,-72.937,1104],[44.0022,-72.9414,1169],[43.93,-72.955,986],[43.6045,-72.8201,1293],[43.6389,-72.8356,1209],[44.9246,-72.5255,1176],[44.7742,-72.5461,1024],[44.5622,-72.77,1128],[44.575,-72.73,1132],[44.4022,-72.6753,1079],[44.65,-72.7,900],[44.47,-72.81,1010],
  [44.0517,-73.78,1344],[44.0656,-73.7572,1221],[44.06,-73.7744,1243],[44.0336,-73.9878,1180],[43.9739,-73.9333,1151],[44.05,-73.97,1128],[43.9197,-73.8208,1126],[43.945,-73.8,1110],[43.8986,-74.0981,1033],[43.8725,-74.4006,1145],[43.7003,-74.3861,1188],[43.6733,-74.0061,1099],[43.5397,-73.9672,991],[43.8253,-73.6578,779],[43.9694,-74.2147,820],[44.0253,-74.3436,1023],[43.92,-74.32,1082]]
  .map(([a,o,h])=>[...utm(a,o),h])
const h2=(i,j)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296}
const noise=(x,y)=>{const i=floor(x),j=floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b);return mix(mix(h2(i,j),h2(i+1,j),u),mix(h2(i,j+1),h2(i+1,j+1),u),v)}
const ridged=(x,y,n)=>{let s=0,w=.5,t=0,g=1;for(let o=0;o<n;o++){const r=1-abs(2*noise(x+o*17.3,y-o*9.1)-1);s+=w*r*r*g;t+=w;g=.35+.65*r;w*=.5;x*=2.03;y*=2.03}return s/t}
function beyond(E,N,oct=4){
  let s=0,h=0,r=0;for(const [e,n,a,b] of ground){const w=1/pow((e-E)**2+(n-N)**2+9e6,1.6);s+=w;h+=w*a;r+=w*b}
  h/=s;r/=s
  // ranges here run north-north-east
  const a=E*.866-N*.5,b=E*.5+N*.866,m=ridged(a/5200,b/9800,oct),wx=(noise(E/2600,N/2600)-.5)*2600,wy=(noise(E/2600+40,N/2600)-.5)*2600
  let y=h+mix(10,330,r)*(m-.3)
  for(const [e,n,p] of summits){
    const dx=E+wx-e,dy=N+wy-n,q=hypot(dx*.866-dy*.5,(dx*.5+dy*.866)*.62)
    if(q<14000)y=max(y,h+(p-h)*(.93+.14*(noise(E/900,N/900)-.5))*exp(-pow(q/2600,1.25)))
  }
  return y
}
// a coarse copy for the rays that leave the tiles
const CS=500,ce0=ex0-125e3,cn0=ny0-125e3,CW=ceil((ex1-ex0+250e3)/CS),CH=ceil((ny1-ny0+250e3)/CS),C=new Float32Array(CW*CH)
const outside=(E,N)=>hypot(max(ex0-E,0,E-ex1),max(ny0-N,0,N-ny1))
const field=(E,N,oct)=>{
  const o=outside(E,N);if(o<=0)return survey(E,N)
  const y=beyond(E,N,oct);return o<4500?mix(survey(E,N),y,smooth(0,4500,o)):y
}
for(let j=0;j<CH;j++)for(let i=0;i<CW;i++)C[j*CW+i]=field(ce0+i*CS,cn0+j*CS,4)
const height=(E,N)=>{
  if(E>ex0&&E<ex1&&N>ny0&&N<ny1){const k=floor((N-ny0)/10)*DW+floor((E-ex0)/10);return D[k]}
  const u=clamp((E-ce0)/CS,0,CW-1.001),v=clamp((N-cn0)/CS,0,CH-1.001),i=floor(u),j=floor(v),a=u-i,b=v-j,k=j*CW+i
  return (C[k]*(1-a)+C[k+1]*a)*(1-b)+(C[k+CW]*(1-a)+C[k+CW+1]*a)*b
}
say('ground beyond the tiles')

// ---- grids ----
const O=real.skyline.outer,ox1=O.x0+(O.w-1)*O.step,oz1=O.z0+(O.h-1)*O.step
const rect=(pad,step)=>({x0:O.x0-pad,z0:O.z0-pad,x1:ox1+pad,z1:oz1+pad,step,w:round((ox1-O.x0+2*pad)/step)+1,h:round((oz1-O.z0+2*pad)/step)+1})
const levels=[rect(9000,50),rect(30000,200),rect(110000,1000)]
const holes=[{x0:O.x0,z0:O.z0,x1:ox1,z1:oz1},levels[0],levels[1]],sink=[14,22,45]
const inside=(r,x,z)=>min(x-r.x0,r.x1-x,z-r.z0,r.z1-z) // metres inside the rim, negative outside
// The survey grid has empty cells: the tiles of its own road end there (those of the others go on). What it does not cover counts as outside,
// or the sky shows through the land, as large as a lake: north-west of the summit of Whiteface it did until Dec 22.
const V=(b=>new Int16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)))(Buffer.from(O.data,'base64')),full=(i,j)=>i>=0&&j>=0&&i<O.w-1&&j<O.h-1&&[0,1,O.w,O.w+1].every(q=>V[j*O.w+i+q]!==-32768)
const covered=(x,z)=>{
  const i=floor((x-O.x0)/O.step),j=floor((z-O.z0)/O.step);if(!full(i,j))return min(-1,inside(holes[0],x,z))
  let d=O.step+1
  for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)if(!full(i+a,j+b)){const X=O.x0+(i+a)*O.step,Z=O.z0+(j+b)*O.step;d=min(d,hypot(max(X-x,0,x-X-O.step),max(Z-z,0,z-Z-O.step)))}
  return d
}
for(const g of levels)g.seen=new Uint8Array(g.w*g.h)
// What the road sees: rays from a driver's and a chase camera's height every
// 80 m, a sample counts when it clears (or nearly clears) all before it. Nearly: what is drawn has cells of 20 m near the road and of 200 m
// past 4 km, and cuts the crests off by up to 24 m; beside a steep crest the next ray passes lower still. (With .0006 for all, the sky stood in the notches between them.)
let eyes=0
for(let d=0;d<=LENGTH;d+=80){
  const p=roadPoint(d,0,0),[E,N]=toUTM(p.x,p.z),eye=p.y+datum+4.5;eyes++
  for(let a=0;a<2700;a++){
    const t0=a/2700*2*PI+d*.0007,se=sin(t0),cn=cos(t0);let best=-9
    for(let t=90;t<128000;t+=max(14,t*.0052)){
      const e=E+se*t,n=N+cn*t,y=height(e,n),s=(y-t*t*7.85e-8-eye)/t,low=s-(t<4000?6:45)/t-.0004
      if(s>best){
        const [x,z]=toGame(e,n)
        for(const g of levels){if(x<g.x0||x>g.x1||z<g.z0||z>g.z1)continue;const i=round((x-g.x0)/g.step),j=round((z-g.z0)/g.step);g.seen[j*g.w+i]=1;break}
        if(low>best)best=low
      }
    }
  }
}
say(`${eyes} eyes`)
const grow=(g,n)=>{for(let k=0;k<n;k++){const s=g.seen,o=new Uint8Array(s);for(let j=1;j<g.h-1;j++)for(let i=1;i<g.w-1;i++){const c=j*g.w+i;if(!s[c]&&(s[c-1]||s[c+1]||s[c-g.w]||s[c+g.w]||s[c-g.w-1]||s[c-g.w+1]||s[c+g.w-1]||s[c+g.w+1]))o[c]=1}g.seen=o}}
grow(levels[0],5);grow(levels[1],2);grow(levels[2],1)

// ---- lakes: dead-flat ground in the survey ----
const flat=new Uint8Array(DW*DH)
for(let j=1;j<DH-1;j++)for(let i=1;i<DW-1;i++){const k=j*DW+i,h=D[k];if(abs(D[k-1]-h)<.004&&abs(D[k+1]-h)<.004&&abs(D[k-DW]-h)<.004&&abs(D[k+DW]-h)<.004)flat[k]=1}
const lakes=[],owner=new Int32Array(DW*DH),L0=levels[0]
const seenAt=(E,N)=>{const [x,z]=toGame(E,N);if(x<L0.x0||x>L0.x1||z<L0.z0||z>L0.z1)return 0;return L0.seen[round((z-L0.z0)/50)*L0.w+round((x-L0.x0)/50)]}
for(let s=0;s<flat.length;s++){
  if(!flat[s]||owner[s])continue
  const n=lakes.length+1,q=[s],lvl=D[s];owner[s]=n;let seen=0,se=0,sn=0
  for(let a=0;a<q.length;a++){
    const k=q[a],i=k%DW,j=floor(k/DW);se+=i;sn+=j
    if((a&3)===0&&seenAt(ex0+i*10+5,ny0+j*10+5))seen++
    if(i<2||j<2||i>DW-3||j>DH-3)continue
    for(const o of [k-1,k+1,k-DW,k+DW])if(!owner[o]&&abs(D[o]-lvl)<.012){owner[o]=n;q.push(o)}
  }
  lakes.push({n,level:lvl,cells:q.length,seen,E:ex0+se/q.length*10,N:ny0+sn/q.length*10,q:q.length>=350&&seen>2?q:null})
}
const kept=lakes.filter(l=>l.q)
say(`lakes in view: ${kept.length}`)
for(const l of kept.sort((a,b)=>b.cells-a.cells).slice(0,9))console.log('   ',(l.cells/1e4).toFixed(2)+' km2','level',l.level.toFixed(1),'E',(l.E/1000).toFixed(1),'N',(l.N/1000).toFixed(1))
// Outlines: marching squares on a 20 m lattice of the blurred water mask.
const tri=[],ranges=[],UNIT=1.5
for(const l of kept){
  let i0=1e9,i1=0,j0=1e9,j1=0;for(const k of l.q){const i=k%DW,j=floor(k/DW);i0=min(i0,i);i1=max(i1,i);j0=min(j0,j);j1=max(j1,j)}
  i0-=4;j0-=4;i1+=5;j1+=5
  const w=((i1-i0)>>1)+1,h=((j1-j0)>>1)+1,M=new Float32Array(w*h)
  // node = mean of the 4x4 cells round it
  const cell=new Uint8Array((2*w+4)*(2*h+4)),cw=2*w+4;for(const k of l.q)cell[(floor(k/DW)-j0+2)*cw+(k%DW-i0+2)]=1
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){let s=0;for(let y=0;y<4;y++)for(let x=0;x<4;x++)s+=cell[min(2*h+3,2*j+y)*cw+min(cw-1,2*i+x)];M[j*w+i]=s/16}
  const from=tri.length/2,put=(i,j)=>{const [x,z]=toGame(ex0+(i0+2*i)*10,ny0+(j0+2*j)*10);tri.push(round(x/UNIT),round(z/UNIT))}
  for(let j=0;j<h-1;j++){
    let run=-1
    const close=i=>{if(run<0)return;put(run,j);put(i,j);put(i,j+1);put(run,j);put(i,j+1);put(run,j+1);run=-1}
    for(let i=0;i<w-1;i++){
      const c=[M[j*w+i],M[j*w+i+1],M[(j+1)*w+i+1],M[(j+1)*w+i]],P=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],n=c.filter(v=>v>.5).length
      const near=n&&seenAt(ex0+(i0+2*i+1)*10,ny0+(j0+2*j+1)*10)
      if(n===4&&near){if(run<0)run=i;continue}
      close(i);if(!n||!near)continue
      const poly=[];for(let k=0;k<4;k++){const a=c[k],b=c[(k+1)%4],p=P[k],q=P[(k+1)%4];if(a>.5)poly.push(p);if(a>.5!==b>.5){const t=(.5-a)/(b-a);poly.push([mix(p[0],q[0],t),mix(p[1],q[1],t)])}}
      for(let k=2;k<poly.length;k++){put(...poly[0]);put(...poly[k-1]);put(...poly[k])}
    }
    close(w-1)
  }
  if(tri.length/2>from)ranges.push({level:+(l.level-datum).toFixed(2),start:from,count:tri.length/2-from,ha:round(l.cells/100)})
}
say(`shore triangles ${tri.length/6}`)

// ---- heights ----
const parts=[],head={id,levels:[],water:{unit:UNIT,ranges}}
let at=0
const add=b=>{const o=at;parts.push(b);at+=b.byteLength;const pad=(4-at%4)%4;if(pad){parts.push(new Uint8Array(pad));at+=pad}return o}
const waterAt=(E,N)=>{if(E<=ex0||E>=ex1||N<=ny0||N>=ny1)return 0;const n=owner[floor((N-ny0)/10)*DW+floor((E-ex0)/10)];return n&&lakes[n-1].q?1:0}
levels.forEach((g,q)=>{
  const bits=new Uint8Array(ceil(g.w*g.h/8)),out=[],hole=holes[q];let last=0,n=0
  for(let j=0;j<g.h;j++)for(let i=0;i<g.w;i++){
    const k=j*g.w+i,x=g.x0+i*g.step,z=g.z0+j*g.step,deep=q?inside(hole,x,z):covered(x,z)
    if(!g.seen[k]||deep>(q?1.01*g.step:200))continue
    const [E,N]=toUTM(x,z);let y=field(E,N,q?4:5)-datum
    // crests keep their height between the coarse nodes
    if(q&&outside(E,N)<=0){let top=y;const s=g.step*.5;for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++)top=max(top,survey(E+a*s*.5,N+b*s*.5)-datum);y=mix(y,top,.55)}
    if(waterAt(E,N))y-=6
    if(deep>0)y-=sink[q]*min(1,deep/(q?g.step:100))
    const v=clamp(round(y*10),-32767,32767),d=((v-last)<<16)>>16;out.push(d);last=v;bits[k>>3]|=1<<(k&7);n++
  }
  head.levels.push({x0:g.x0,z0:g.z0,step:g.step,w:g.w,h:g.h,count:n,bits:add(bits),data:add(new Uint8Array(Int16Array.from(out).buffer))})
  say(`level ${g.step} m: ${g.w} x ${g.h}, ${n} of ${g.w*g.h} vertices in view`)
})

// ---- the sun over the ridges ----
const suns=roadSuns(id,real.rot),S={x0:L0.x0,z0:L0.z0,step:100,w:round((L0.x1-L0.x0)/100)+1,h:round((L0.z1-L0.z0)/100)+1}
const shade=new Uint8Array(S.w*S.h*3)
skies.forEach((k,c)=>{
  const {az,el}=suns[k],g=az+real.rot,se=sin(g),cn=cos(g),slope=tan(el);let dark=0
  for(let j=0;j<S.h;j++)for(let i=0;i<S.w;i++){
    const [E,N]=toUTM(S.x0+i*S.step,S.z0+j*S.step),y=field(E,N,3)+3;let open=1
    for(let t=70;t<17000&&open>0;t*=1.09){const room=(y+t*slope-height(E+se*t,N+cn*t))/(t*.011+7);if(room<.5)open=min(open,clamp(.5+room,0,1))}
    shade[(j*S.w+i)*3+c]=round(255*open);if(open<.5)dark++
  }
  say(`${k}: ${(100*dark/(S.w*S.h)).toFixed(0)} % of the ground in the shade of a ridge`)
})
head.shade={...S,data:add(shade)}
head.water.data=add(new Uint8Array(Int16Array.from(tri).buffer));head.water.count=tri.length/2

const js=Buffer.from(JSON.stringify(head)),len=Buffer.alloc(4),pad=Buffer.alloc((4-js.length%4)%4,32);len.writeUInt32LE(js.length+pad.length)
const all=zlib.deflateSync(Buffer.concat([len,js,pad,...parts.map(p=>Buffer.from(p.buffer,p.byteOffset,p.byteLength))]),{level:9})
const file=process.argv[3]||`public/real/${id}.monti.bin`
fs.writeFileSync(file,all)
say(`${file} ${(all.length/1024).toFixed(0)} kB (${(at/1048576).toFixed(1)} MB unpacked)`)
