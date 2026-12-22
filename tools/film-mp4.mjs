// H.264 pictures and AAC sound from Chrome (WebCodecs) as an MP4 file. Used by tools/showreel.mjs.
// The MP4 file: boxes of size, name and content, big-endian.
const u8=(...n)=>Buffer.from(n),u16=(...n)=>{const b=Buffer.alloc(2*n.length);n.forEach((v,i)=>b.writeUInt16BE(v,2*i));return b},u32=(...n)=>{const b=Buffer.alloc(4*n.length);n.forEach((v,i)=>b.writeUInt32BE(v>>>0,4*i));return b},str=s=>Buffer.from(s,'latin1')
const box=(name,...parts)=>{const body=Buffer.concat(parts);return Buffer.concat([u32(body.length+8),str(name),body])},full=(name,version,flags,...parts)=>box(name,u32(version<<24|flags),...parts)
const matrix=u32(0x10000,0,0,0,0x10000,0,0,0,0x40000000)
export function mp4({video,audio,W,H,fps}){
  const total=video.sizes.length,movie=1000,length=Math.round(total/fps*movie),tick=fps*1000,frame=1000
  // Half a second of pictures, half a second of sound, and so on.
  const vRuns=[],aRuns=[];for(let i=0;i<total;i+=fps/2)vRuns.push([i,Math.min(fps/2,total-i)])
  const per=Math.round(audio.rate/2/1024);for(let i=0;i<audio.frames.length;i+=per)aRuns.push([i,Math.min(per,audio.frames.length-i)])
  const order=[];for(let i=0;i<Math.max(vRuns.length,aRuns.length);i++){if(vRuns[i])order.push(['v',...vRuns[i]]);if(aRuns[i])order.push(['a',...aRuns[i]])}
  const vAt=[0];for(const n of video.sizes)vAt.push(vAt.at(-1)+n)
  const build=base=>{
    const vo=[],ao=[];let p=base
    for(const [k,i,n] of order){(k==='v'?vo:ao).push(p);p+=k==='v'?vAt[i+n]-vAt[i]:audio.frames.slice(i,i+n).reduce((a,f)=>a+f.length,0)}
    const runs=r=>{const e=[];r.forEach(([,n],i)=>{if(!i||n!==r[i-1][1])e.push([i+1,n,1])});return full('stsc',0,0,u32(e.length,...e.flat()))}
    const dinf=box('dinf',full('dref',0,0,u32(1),full('url ',0,1))),c=video.color,codes={bt709:1,smpte170m:6,bt470bg:5,'iec61966-2-1':13,rgb:0}
    const colr=c?[box('colr',str('nclx'),u16(codes[c.primaries]??1,codes[c.transfer]??13,codes[c.matrix]??1),u8(c.fullRange?128:0))]:[]
    const avc1=box('avc1',Buffer.alloc(6),u16(1),Buffer.alloc(16),u16(W,H),u32(0x480000,0x480000,0),u16(1),Buffer.alloc(32),u16(24,0xffff),box('avcC',video.avcC),...colr)
    const asc=Buffer.from(audio.asc),es=Buffer.concat([u8(3,23+asc.length+2),u16(2),u8(0),u8(4,15+asc.length+2-0),u8(0x40,0x15,0,0,0),u32(192000,192000),u8(5,asc.length),asc,u8(6,1,2)])
    const mp4a=box('mp4a',Buffer.alloc(6),u16(1),u32(0,0),u16(2,16,0,0),u32(audio.rate*65536),full('esds',0,0,es))
    const keys=[];video.keys.forEach((k,i)=>k&&keys.push(i+1))
    const trak=(id,vol,w,h,hdlr,media,scale,units,mhd,stbl)=>box('trak',full('tkhd',0,3,u32(0,0,id,0,length,0,0),u16(0,0,vol,0),matrix,u32(w*65536,h*65536)),
      box('mdia',full('mdhd',0,0,u32(0,0,scale,units),u16(0x55c4,0)),full('hdlr',0,0,u32(0),str(media),u32(0,0,0),str(hdlr+'\0')),box('minf',mhd,dinf,box('stbl',...stbl))))
    return box('moov',full('mvhd',0,0,u32(0,0,movie,length,0x10000),u16(0x100,0),u32(0,0),matrix,Buffer.alloc(24),u32(3)),
      trak(1,0,W,H,'Pictures','vide',tick,total*frame,full('vmhd',0,1,Buffer.alloc(8)),[full('stsd',0,0,u32(1),avc1),full('stts',0,0,u32(1,total,frame)),full('stss',0,0,u32(keys.length,...keys)),runs(vRuns),full('stsz',0,0,u32(0,total,...video.sizes)),full('stco',0,0,u32(vo.length,...vo))]),
      trak(2,0x100,0,0,'Sound','soun',audio.rate,audio.frames.length*1024,full('smhd',0,0,Buffer.alloc(4)),[full('stsd',0,0,u32(1),mp4a),full('stts',0,0,u32(1,audio.frames.length,1024)),runs(aRuns),full('stsz',0,0,u32(0,audio.frames.length,...audio.frames.map(f=>f.length))),full('stco',0,0,u32(ao.length,...ao))]))
  }
  const head=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41')),moov=build(0),base=head.length+moov.length+8
  const body=order.flatMap(([k,i,n])=>k==='v'?[video.data.subarray(vAt[i],vAt[i+n])]:audio.frames.slice(i,i+n)),size=body.reduce((a,b)=>a+b.length,0)
  return Buffer.concat([head,build(base),u32(size+8),str('mdat'),...body])
}

