// The game's own letters (src/carattere.js) for the head of index.html, so that the very first picture has them: the script that draws them comes a moment
// later, and until then a title stood there in some narrow letter of the system. Packed as WOFF they are some 20 KB. tools/invito.mjs puts them in,
// tests/invito.test.js compares.
import {deflateSync} from 'node:zlib'
import {empireFile,officinaFile} from '../src/carattere.js'
// (what the front page and the loading screen write; Empire comes whole)
const few='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:%·-–’\'&()/+'
export const cuts=[['Empire','100 900',()=>empireFile()],['Officina','100 499',()=>officinaFile(4.7,400,few)],['Officina','500 900',()=>officinaFile(6.7,600,few)]]
// The same tables as in the TrueType file, each packed.
export function woff(file){
  const f=Buffer.from(file),n=f.readUInt16BE(4),head=Buffer.alloc(44+20*n),parts=[];let at=head.length,full=12+16*n
  for(let i=0;i<n;i++){
    const o=12+16*i,from=f.readUInt32BE(o+8),len=f.readUInt32BE(o+12),raw=f.subarray(from,from+len),z=deflateSync(raw,{level:9}),b=z.length<len?z:raw,w=44+20*i
    f.copy(head,w,o,o+4);head.writeUInt32BE(at,w+4);head.writeUInt32BE(b.length,w+8);head.writeUInt32BE(len,w+12);head.writeUInt32BE(f.readUInt32BE(o+4),w+16)
    const pad=(4-b.length%4)%4;parts.push(b,Buffer.alloc(pad));at+=b.length+pad;full+=len+3&~3
  }
  head.write('wOFF',0,'latin1');head.writeUInt32BE(65536,4);head.writeUInt32BE(at,8);head.writeUInt16BE(n,12);head.writeUInt32BE(full,16);head.writeUInt16BE(1,20)
  return Buffer.concat([head,...parts])
}
export const lettere=()=>cuts.map(([name,weight,make])=>`@font-face{font-family:${name};font-weight:${weight};font-display:block;src:url(data:font/woff;base64,${woff(make()).toString('base64')})}`).join('\n')
