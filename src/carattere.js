// The game's own lettering, for every machine. Bahnschrift exists on Windows
// only; a Mac, a phone or Linux showed plain Arial and every width moved.
// So two faces are drawn here as centrelines and built into real TrueType
// fonts when the page opens (about 10 ms, no file, no download):
//   Empire    display cut, bold, narrow, slanted: titles, names, numerals
//   Officina  text cut from the drawings of the instruments (instrument-type.js)
// `--type-text` and `--type-show` in stile.css are the only font stacks.
import {instrumentGlyphs} from './instrument-type.js'

// Empire. Cap from 0 to 100 on the centreline, stroke 20; ^ and _ are the
// outer edges of cap and baseline. A steep stroke ends in a level cut, a flat
// one in an upright cut, so all ends follow the slant.
const O='M16 0 L30 0 Q46 0 46 16 L46 84 Q46 100 30 100 L16 100 Q0 100 0 84 L0 16 Q0 0 16 0 Z'
const empire={
  A:'M-6 _ L16 0 L30 0 L52 _ M4 68 L42 68',
  B:'M0 100 L0 0 L27 0 Q43 0 43 16 L43 31 Q43 47 27 47 L0 47 M26 47 L30 47 Q46 47 46 63 L46 84 Q46 100 30 100 L0 100 L0 40',
  C:'M46 34 L46 16 Q46 0 30 0 L16 0 Q0 0 0 16 L0 84 Q0 100 16 100 L30 100 Q46 100 46 84 L46 66',
  D:'M0 0 L28 0 Q46 0 46 18 L46 82 Q46 100 28 100 L0 100 Z',
  E:'M47 0 L0 0 L0 100 L47 100 M0 49 L41 49',
  F:'M47 0 L0 0 L0 _ M0 51 L41 51',
  G:'M46 32 L46 16 Q46 0 30 0 L16 0 Q0 0 0 16 L0 84 Q0 100 16 100 L30 100 Q46 100 46 84 L46 54 L23 54',
  H:'M0 ^ L0 _ M46 ^ L46 _ M0 49 L46 49',
  I:'M0 ^ L0 _',
  J:'M36 ^ L36 84 Q36 100 20 100 L14 100 Q-2 100 -2 84 L-2 70',
  K:'M0 ^ L0 _ M48 ^ L4 58 M17 38 L50 _',
  L:'M0 ^ L0 100 L43 100',
  M:'M0 ^ L0 _ M66 ^ L66 _ M1 ^ L33 74 M65 ^ L33 74',
  N:'M0 ^ L0 _ M49 ^ L49 _ M1 ^ L48 _',
  O,
  P:'M0 _ L0 0 L29 0 Q46 0 46 17 L46 41 Q46 58 29 58 L0 58',
  Q:O+' M26 74 L49 _',
  R:'M0 _ L0 0 L29 0 Q46 0 46 17 L46 39 Q46 56 29 56 L0 56 M22 56 L49 _',
  S:'M46 29 L46 16 Q46 0 30 0 L16 0 Q0 0 0 16 L0 32 Q0 45 13 47 L33 51 Q46 53 46 67 L46 84 Q46 100 30 100 L16 100 Q0 100 0 84 L0 71',
  T:'M-5 0 L51 0 M23 0 L23 _',
  U:'M0 ^ L0 84 Q0 100 16 100 L30 100 Q46 100 46 84 L46 ^',
  V:'M-6 ^ L17 100 L29 100 L52 ^',
  W:'M-5 ^ L13 _ M33 8 L15 _ M35 8 L53 _ M73 ^ L55 _',
  X:'M-3 ^ L49 _ M49 ^ L-3 _',
  Y:'M-6 ^ L23 58 L23 _ M52 ^ L23 58',
  Z:'M0 0 L50 0 M-4 100 L48 100 M40 0 L5 100',
  0:O,
  1:'M5 0 L28 0 L28 _',
  2:'M0 28 L0 16 Q0 0 16 0 L30 0 Q46 0 46 16 L46 31 Q46 42 37 48 L9 68 Q0 75 0 86 L0 100 L51 100',
  3:'M0 25 L0 16 Q0 0 16 0 L30 0 Q46 0 46 16 L46 31 Q46 48 29 48 L14 48 M28 48 L30 48 Q46 48 46 64 L46 84 Q46 100 30 100 L16 100 Q0 100 0 84 L0 75',
  4:'M26 ^ L-2 74 L55 74 M35 36 L35 _',
  5:'M50 0 L1 0 L1 45 L30 45 Q46 45 46 61 L46 84 Q46 100 30 100 L16 100 Q0 100 0 84 L0 76',
  6:'M46 25 L46 16 Q46 0 30 0 L16 0 Q0 0 0 16 L0 84 Q0 100 16 100 L30 100 Q46 100 46 84 L46 63 Q46 47 30 47 L0 47',
  7:'M-4 0 L44 0 L44 6 L15 _',
  8:'M16 0 L30 0 Q45 0 45 16 L45 31 Q45 47 30 47 L16 47 Q1 47 1 31 L1 16 Q1 0 16 0 Z M16 47 L30 47 Q46 47 46 63 L46 84 Q46 100 30 100 L16 100 Q0 100 0 84 L0 63 Q0 47 16 47 Z',
  9:'M0 75 L0 84 Q0 100 16 100 L30 100 Q46 100 46 84 L46 16 Q46 0 30 0 L16 0 Q0 0 0 16 L0 37 Q0 53 16 53 L46 53',
  '.':'M0 88 L0 _',',':'M1 88 L-5 126',':':'M0 24 L0 46 M0 88 L0 _',
  '’':'M1 ^ L-3 22',"'":'M0 ^ L0 22','-':'M-4 53 L26 53','–':'M-4 53 L42 53','—':'M-4 53 L62 53',
  '/':'M34 -22 L0 122','+':'M-4 54 L42 54 M19 31 L19 77','!':'M0 ^ L0 64 M0 88 L0 _',
  '?':'M0 24 L0 16 Q0 0 16 0 L27 0 Q43 0 43 16 L43 32 Q43 45 32 50 Q21 55 21 66 L21 68 M21 88 L21 _',
  '·':'M0 42 L0 64','(':'M22 -18 L18 -18 Q0 4 0 50 Q0 96 18 118 L22 118',')':'M0 -18 L4 -18 Q22 4 22 50 Q22 96 4 118 L0 118',
  '→':'M-6 53 L70 53 M42 12 L78 53 L42 94','×':'M0 28 L50 80 M50 28 L0 80','°':'M12 0 L18 0 Q30 0 30 12 L30 18 Q30 30 18 30 L12 30 Q0 30 0 18 L0 12 Q0 0 12 0 Z',
  '%':'M10 0 L12 0 Q23 0 23 11 L23 27 Q23 38 12 38 L10 38 Q-1 38 -1 27 L-1 11 Q-1 0 10 0 Z M63 62 L65 62 Q76 62 76 73 L76 89 Q76 100 65 100 L63 100 Q52 100 52 89 L52 73 Q52 62 63 62 Z M58 ^ L17 _'
}
// Marks that the instruments never needed.
const officina={
  ',':[14,'M8 84 L3 118'],';':[14,'M7 38 L7 52 M8 84 L3 118'],'·':[14,'M7 48 L7 62'],'•':[26,'M13 44 L13 66 M7 55 L19 55'],
  '–':[62,'M0 55 L62 55'],'—':[96,'M0 55 L96 55'],'−':[60,'M0 50 L60 50'],'’':[14,'M10 0 L5 26'],'‘':[14,'M4 0 L9 26'],
  '“':[34,'M4 0 L9 26 M24 0 L29 26'],'”':[34,'M10 0 L5 26 M30 0 L25 26'],'"':[30,'M5 0 L5 26 M25 0 L25 26'],
  '?':[56,'M3 25 C5 9 14 0 28 0 C44 0 53 10 53 24 C53 37 46 43 37 50 C30 55 27 60 27 70 M27 86 L27 100'],
  '&':[76,'M74 100 L18 36 C10 26 10 16 15 9 C22 -2 41 -2 47 8 C53 19 47 29 36 36 L18 47 C8 53 3 61 3 73 C3 89 14 100 31 100 C50 100 62 87 66 62'],
  '=':[60,'M0 38 L60 38 M0 64 L60 64'],'_':[60,'M0 112 L60 112'],'*':[44,'M22 0 L22 40 M4 10 L40 30 M40 10 L4 30'],
  '#':[72,'M26 0 L16 100 M56 0 L46 100 M6 32 L70 32 M2 68 L66 68'],'[':[26,'M24 -6 L5 -6 L5 106 L24 106'],']':[26,'M2 -6 L21 -6 L21 106 L2 106'],
  '<':[56,'M54 20 L4 52 L54 84'],'>':[56,'M2 20 L52 52 L2 84'],'→':[88,'M0 53 L82 53 M54 24 L84 53 L54 82'],'←':[88,'M88 53 L6 53 M34 24 L4 53 L34 82'],
  '↑':[62,'M31 104 L31 8 M4 34 L31 5 L58 34'],'↓':[62,'M31 -2 L31 94 M4 68 L31 97 L58 68'],'▲':[74,'M8 92 L37 24 L66 92 Z M20 82 L37 44 L54 82 Z M30 76 L37 62 L44 76 Z'],
  '▼':[74,'M8 24 L66 24 L37 92 Z M20 34 L54 34 L37 72 Z M30 40 L44 40 L37 54 Z'],
  '©':[100,'M50 2 C80 2 98 22 98 50 C98 78 80 98 50 98 C20 98 2 78 2 50 C2 22 20 2 50 2 Z M66 38 C63 29 57 25 50 25 C38 25 31 34 31 47 L31 53 C31 66 38 75 50 75 C57 75 63 71 66 62'],
  'º':[42,'M21 0 C45 0 45 40 21 40 C-3 40 -3 0 21 0 Z M4 54 L38 54'],'…':[72,'M6 86 L6 100 M36 86 L36 100 M66 86 L66 100'],
  '$':[64,'M60 22 C54 8 45 3 31 3 C13 3 4 11 4 26 C4 40 11 44 32 49 C54 54 61 59 61 74 C61 90 51 97 32 97 C14 97 6 92 1 79 M32 -12 L32 112'],
  '|':[14,'M7 -10 L7 112']
}

// A stroke with mitred corners as closed outlines. Every outline of a stroke
// turns the same way, so overlapping strokes of one letter stay filled.
function outlines(drawing,h,top,foot){
  const paths=[];let now=null
  const words=drawing.replace(/\^/g,String(top)).replace(/_/g,String(foot)).match(/[MLQCZ]|-?[\d.]+/g)
  for(let i=0;i<words.length;){
    const c=words[i++],n=()=>+words[i++]
    if(c==='M'){now={pts:[[n(),n()]],closed:false};paths.push(now)}
    else if(c==='Z')now.closed=true
    else if(c==='L')now.pts.push([n(),n()])
    else{
      const [x0,y0]=now.pts.at(-1),a=[n(),n()],b=c==='C'?[n(),n()]:null,e=[n(),n()],steps=c==='C'?11:8
      for(let k=1;k<=steps;k++){
        const t=k/steps,u=1-t
        now.pts.push(b?[u*u*u*x0+3*u*u*t*a[0]+3*u*t*t*b[0]+t*t*t*e[0],u*u*u*y0+3*u*u*t*a[1]+3*u*t*t*b[1]+t*t*t*e[1]]:
          [u*u*x0+2*u*t*a[0]+t*t*e[0],u*u*y0+2*u*t*a[1]+t*t*e[1]])
      }
    }
  }
  const out=[]
  for(const {pts,closed} of paths){
    const P=pts.filter((p,i)=>!i||Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1])>.05)
    if(closed&&Math.hypot(P[0][0]-P.at(-1)[0],P[0][1]-P.at(-1)[1])<.05)P.pop()
    const n=P.length,dir=i=>{const a=P[(i+n)%n],b=P[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/l,(b[1]-a[1])/l]}
    const left=[],right=[]
    for(let i=0;i<n;i++){
      const [x,y]=P[i],end=!closed&&(i===0||i===n-1)
      if(end){
        const [dx,dy]=dir(i?n-2:0),steep=Math.abs(dy)>=Math.abs(dx)
        // level or upright cut through the end point
        const ox=steep?h/Math.abs(dy)*Math.sign(dy):0,oy=steep?0:-h/Math.abs(dx)*Math.sign(dx)
        left.push([x+ox,y+oy]);right.push([x-ox,y-oy]);continue
      }
      const a=dir(i-1),b=dir(i),mx=a[1]+b[1],my=-a[0]-b[0],l=Math.hypot(mx,my)||1,cos=(mx*b[1]-my*b[0])/l
      const m=Math.min(h/Math.max(.2,cos),h*2.6)
      left.push([x+mx/l*m,y+my/l*m]);right.push([x-mx/l*m,y-my/l*m])
    }
    if(closed)out.push(left,right.reverse())
    else out.push([...left,...right.reverse()])
  }
  return out
}

// Pairs whose shapes lean away from each other: [left letters, right letters, units].
const kerning=(pairs,glyph,table)=>{
  const list=new Map()
  for(const [a,b,by] of pairs)for(const l of a)for(const r of b){const i=glyph.get(l.charCodeAt(0)),j=glyph.get(r.charCodeAt(0));if(i&&j)list.set(i*65536+j,by)}
  const all=[...list].sort((a,b)=>a[0]-b[0]),n=all.length,t=table(4+14+6*n),p=2**Math.floor(Math.log2(n))
  t.u16(0);t.u16(1);t.u16(0);t.u16(14+6*n);t.u16(1);t.u16(n);t.u16(6*p);t.u16(Math.log2(p));t.u16(6*(n-p))
  for(const [k,by] of all){t.u32(k);t.i16(by)}
  return t
}
// One TrueType file. glyphs: [[codes],advance,contours] in font units, y up.
function truetype(name,weight,italic,glyphs,pairs=[]){
  const chars=[]
  glyphs.forEach(([codes],i)=>{for(const c of codes)chars.push([c,i+1])})
  chars.sort((a,b)=>a[0]-b[0])
  const table=size=>{const v=new DataView(new ArrayBuffer(size));let p=0;return {v,u8:x=>v.setUint8(p++,x),u16:x=>{v.setUint16(p,x&65535);p+=2},i16:x=>{v.setInt16(p,Math.round(x));p+=2},u32:x=>{v.setUint32(p,x>>>0);p+=4},skip:n=>{p+=n},get at(){return p}}}
  const shapes=[[600,[]],...glyphs.map(g=>[g[1],g[2]])]
  let bytes=0,maxPoints=0,maxContours=0,box=[1e9,1e9,-1e9,-1e9]
  const sized=shapes.map(([adv,cs])=>{
    const n=cs.reduce((s,c)=>s+c.length,0),flat=cs.flat()
    const b=n?[Math.min(...flat.map(p=>p[0])),Math.min(...flat.map(p=>p[1])),Math.max(...flat.map(p=>p[0])),Math.max(...flat.map(p=>p[1]))].map(Math.round):[0,0,0,0]
    if(n)box=[Math.min(box[0],b[0]),Math.min(box[1],b[1]),Math.max(box[2],b[2]),Math.max(box[3],b[3])]
    const at=bytes;bytes+=n?(10+2*cs.length+2+n*5+3)&~3:0
    maxPoints=Math.max(maxPoints,n);maxContours=Math.max(maxContours,cs.length)
    return {adv:Math.round(adv),cs,n,b,at}
  })
  const count=sized.length
  const glyf=table(Math.max(4,bytes)),loca=table(4*(count+1)),hmtx=table(4*count)
  for(const {adv,cs,n,b,at} of sized){
    loca.u32(at);hmtx.u16(adv);hmtx.i16(b[0])
    if(!n)continue
    glyf.skip(at-glyf.at)
    glyf.i16(cs.length);b.forEach(glyf.i16)
    let e=-1;for(const c of cs){e+=c.length;glyf.u16(e)}
    glyf.u16(0)
    for(let i=0;i<n;i++)glyf.u8(i?1:0x41)
    const pts=cs.flat().map(p=>[Math.round(p[0]),Math.round(p[1])])
    for(const k of [0,1]){let last=0;for(const p of pts){glyf.i16(p[k]-last);last=p[k]}}
  }
  loca.u32(bytes)
  const segments=chars.length+1,cmap=table(12+16+8*segments),p2=2**Math.floor(Math.log2(segments))*2
  cmap.u16(0);cmap.u16(1);cmap.u16(3);cmap.u16(1);cmap.u32(12)
  cmap.u16(4);cmap.u16(16+8*segments);cmap.u16(0);cmap.u16(2*segments);cmap.u16(p2);cmap.u16(Math.log2(p2/2));cmap.u16(2*segments-p2)
  for(const [c] of chars)cmap.u16(c);cmap.u16(65535);cmap.u16(0)
  for(const [c] of chars)cmap.u16(c);cmap.u16(65535)
  for(const [c,g] of chars)cmap.u16(g-c);cmap.u16(1)
  for(let i=0;i<segments;i++)cmap.u16(0)
  const head=table(54)
  head.u32(65536);head.u32(65536);head.u32(0);head.u32(0x5F0F3CF5);head.u16(3);head.u16(1000);head.skip(16);box.forEach(head.i16)
  head.u16((weight>550?1:0)|(italic?2:0));head.u16(8);head.i16(2);head.i16(1);head.i16(0)
  const hhea=table(36)
  hhea.u32(65536);hhea.i16(930);hhea.i16(-250);hhea.i16(0);hhea.u16(Math.max(...sized.map(g=>g.adv)));hhea.i16(box[0]);hhea.i16(-200);hhea.i16(box[2])
  hhea.i16(1);hhea.i16(0);hhea.i16(0);hhea.skip(8);hhea.i16(0);hhea.u16(count)
  const maxp=table(32)
  maxp.u32(65536);maxp.u16(count);maxp.u16(maxPoints);maxp.u16(maxContours);maxp.u16(0);maxp.u16(0);maxp.u16(2)
  const os2=table(96)
  os2.u16(4);os2.i16(520);os2.u16(weight);os2.u16(5);os2.u16(0)
  for(const v of [650,600,0,75,650,600,0,350,50,300,0])os2.i16(v)
  os2.skip(10);os2.u32(3);os2.u32(0);os2.u32(0);os2.u32(0);os2.u32(0x454D5052)
  os2.u16((weight>550?32:0)|(italic?1:0)|(weight>550||italic?0:64));os2.u16(chars[0][0]);os2.u16(chars.at(-1)[0])
  os2.i16(930);os2.i16(-250);os2.i16(0);os2.u16(Math.max(960,box[3]));os2.u16(Math.max(270,-box[1]));os2.u32(1);os2.u32(0);os2.i16(504);os2.i16(700);os2.u16(0);os2.u16(32);os2.u16(1)
  const post=table(32);post.u32(196608);post.u32(italic?0xFFF80000:0);post.i16(-100);post.i16(60)
  const texts=[[1,name],[2,italic?'Italic':'Regular'],[3,name+' '+weight],[4,name],[5,'Version 1.0'],[6,name.replace(/\s/g,'')+'-'+weight]]
  const names=table(6+12*texts.length+2*texts.reduce((s,[,t])=>s+t.length,0))
  names.u16(0);names.u16(texts.length);names.u16(6+12*texts.length)
  let o=0;for(const [id,t] of texts){names.u16(3);names.u16(1);names.u16(1033);names.u16(id);names.u16(2*t.length);names.u16(o);o+=2*t.length}
  for(const [,t] of texts)for(const c of t)names.u16(c.charCodeAt(0))
  const list=[['OS/2',os2],['cmap',cmap],['glyf',glyf],['head',head],['hhea',hhea],['hmtx',hmtx],...(pairs.length?[['kern',kerning(pairs,new Map(chars),table)]]:[]),['loca',loca],['maxp',maxp],['name',names],['post',post]]
  const total=12+16*list.length+list.reduce((s,[,t])=>s+(t.v.byteLength+3&~3),0),file=new Uint8Array(total),view=new DataView(file.buffer)
  const sum=(a,n)=>{let s=0;for(let i=0;i<n;i+=4)s=s+view.getUint32(a+i)>>>0;return s}
  view.setUint32(0,65536);view.setUint16(4,list.length);view.setUint16(6,128);view.setUint16(8,3);view.setUint16(10,16*list.length-128)
  let at=12+16*list.length,headAt=0
  list.forEach(([tag,t],i)=>{
    const n=t.v.byteLength,r=12+16*i
    file.set(new Uint8Array(t.v.buffer),at)
    for(let k=0;k<4;k++)file[r+k]=tag.charCodeAt(k)
    view.setUint32(r+4,sum(at,n+3&~3));view.setUint32(r+8,at);view.setUint32(r+12,n)
    if(tag==='head')headAt=at
    at+=n+3&~3
  })
  view.setUint32(headAt+8,0xB1B0AFBA-sum(0,total)>>>0)
  return file.buffer
}

const digits=new Set('0123456789')
const leaning=[['A','TVWY',-62],['L','TVWY',-66],['TVWY','A',-62],['TVWYPF','J',-50],['PF','A',-46],['K','OCGQ',-20],['R','TVWY',-20],['TVWY','OCGQS',-16],['OCGQSD','TVWY',-16],['TVWY','.,·-–',-60],['A','OCGQU',-14],['OCGQDU','A',-14],['L','OCGQU',-12]]
export function empireFile(h=10,lean=.17){
  const k=700/(100+2*h),glyphs=[],foot=100+h
  for(const key of Object.keys(empire)){
    const cs=outlines(empire[key],h,-h,foot),xs=cs.flat().map(p=>p[0]),x0=Math.min(...xs),x1=Math.max(...xs)
    // figures share one width, so that a running clock stands still
    const wide=digits.has(key),bear=/[.,:’'·]/.test(key)?5.4:4.7,adv=wide?74.5:x1-x0+2*bear,shift=wide?.5*(adv-x0-x1):bear-x0
    const codes=[key.charCodeAt(0)];if(/[A-Z]/.test(key))codes.push(key.toLowerCase().charCodeAt(0));if(key==='-')codes.push(0x2212)
    glyphs.push([codes,adv*k,cs.map(c=>c.map(([x,y])=>[(x+shift+(50-y)*lean)*k,(foot-y)*k]))])
  }
  glyphs.push([[32,160],31*k,[]])
  return truetype('Empire',800,true,glyphs,leaning)
}
// The same letters as an SVG path, for the first screen before any font exists
// (tools and index.html). One unit = 1/100 of the letter height.
export function letterPath(text,{h=10,lean=.17,x=0,even=0}={}){
  const foot=100+h,near=(a,b)=>leaning.find(([l,r])=>l.includes(a)&&r.includes(b))?.[2]??0
  let d='',last=''
  for(const key of text.toUpperCase()){
    if(key===' '){x+=31;last='';continue}
    const cs=outlines(empire[key],h,-h,foot),xs=cs.flat().map(p=>p[0]),x0=Math.min(...xs),x1=Math.max(...xs)
    x+=near(last,key)*(100+2*h)/700
    const left=even?.5*(even-(x1-x0)):4.7
    for(const c of cs)d+='M'+c.map(([px,py])=>(px-x0+left+x+(50-py)*lean).toFixed(1)+' '+(py+h).toFixed(1)).join('L')+'Z'
    x+=even||x1-x0+9.4;last=key
  }
  return {d,x}
}
// only: just these letters (index.html carries what its first picture needs, tools/invito.mjs).
export function officinaFile(h=5.1,weight=400,only=''){
  const k=700/(98+2*h),foot=99+h,glyphs=[],all={...instrumentGlyphs().standard,...officina}
  // stems end where the flat strokes do
  const trim=s=>s.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g,(m,c,x,y)=>c+x+' '+(y<=1.5&&y>=-2?1-h:y>=99.5&&y<=106?foot:y>=24&&y<=26?28-h:y>=-4&&y<-2?-2-h:y))
  for(const key of Object.keys(all)){
    if(key===' '||key.length>1||only&&!only.includes(key))continue
    const [w,d]=all[key]
    // only strokes that end upright are lengthened: a closed path keeps its corners
    const cs=d?d.split(/(?=M)/).flatMap(s=>outlines(/Z/.test(s)?s:trim(s),h,1-h,foot)):[]
    const wide=digits.has(key),pad=wide?0:11.2,adv=wide?88:w+2*pad,shift=wide?.5*(88-w):pad
    glyphs.push([[key.charCodeAt(0)],adv*k,cs.map(c=>c.map(([x,y])=>[(x+shift)*k,(foot-y)*k]))])
  }
  glyphs.push([[32,160],34*k,[]])
  return truetype('Officina',weight,false,glyphs)
}
export let lettering=null
// Never in the way: without FontFace (tests, very old browsers) the system
// stack behind these names is used.
export function layType(){
  if(lettering||typeof FontFace==='undefined'||!globalThis.document?.fonts?.add)return lettering
  const add=(name,make,weight,style='normal')=>{try{const f=new FontFace(name,make(),{weight,style,display:'block'});document.fonts.add(f);return f.load().catch(()=>{})}catch{}}
  // (index.html carries the titles' cut: then it is not built again)
  const there=[...document.fonts].find(f=>/Empire/.test(f.family))
  return lettering=Promise.all([
    there?there.load().catch(()=>{}):add('Empire',()=>empireFile(),'100 900'),
    add('Officina',()=>officinaFile(4.7,400),'100 499'),
    add('Officina',()=>officinaFile(6.7,600),'500 900')])
}
layType()
