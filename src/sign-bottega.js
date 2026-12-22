// The signwriter of the real roads: boards of shops, inns, churches and village
// halls. Planks under oil paint, a moulding that is lit from above, letters
// that stand proud of the board, gold leaf where the paint asks for gold.
// All of it is drawn into the picture of the board, so it costs nothing later.
export const css=c=>'rgb('+c.map(v=>Math.round(255*(v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055))).join(',')+')'
export const hash=(x,k=0)=>{const s=Math.sin(x*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)}
export const SERIF='700 %px Georgia, "Times New Roman", serif',SANS='700 %px "Arial Narrow", Arial, sans-serif',FAT='900 %px "Arial Black", Arial, sans-serif',SLAB='700 %px Rockwell, "Roboto Slab", Georgia, serif'
const tono=(c,k)=>css(c.map(v=>Math.min(.95,v*k))),dorato=c=>Array.isArray(c)&&c[0]>.45&&c[0]>c[1]*1.05&&c[1]>c[2]*1.3
// one line of text fitted into a box: squeezed before it is shrunk away
export function riga(g,text,font,x,y,w,h,ink,align='center'){
  g.font=font.replace('%',h);g.fillStyle=typeof ink==='function'?ink(g,h):ink;g.textAlign=align;g.textBaseline='middle'
  const m=g.measureText(text).width,k=Math.min(1,w/m),s=Math.max(k,.72)
  g.save();g.translate(x,y);if(k<1)g.scale(k,Math.min(1,k/s*1.02));g.fillText(text,0,h*.04);g.restore()
  return Math.min(w,m)
}
// leaf gold: pale where it faces the sky, brown where it turns under
const oro=(g,h)=>{const q=g.createLinearGradient(0,-h*.42,0,h*.4);for(const [t,c] of [[0,'#fff0c0'],[.32,'#eccb78'],[.52,'#c4924a'],[.6,'#b07f33'],[.78,'#dcb560'],[1,'#f3dc9c']])q.addColorStop(t,c);return q}
// letters cut from wood: they throw a short shadow down the board
export function lettere(g,text,font,x,y,w,h,ink,align='center',k=1){
  g.save();g.shadowColor=`rgba(0,0,0,${.55*k})`;g.shadowOffsetX=h*.035;g.shadowOffsetY=h*.06;g.shadowBlur=h*.035
  const r=riga(g,text,font,x,y,w,h,ink,align);g.restore();return r
}
// rain streaks, chalked paint, specks of dirt: no board is one flat colour
export function usura(g,W,H,k=1,seed=1){
  for(let i=0;i<22;i++){const x=hash(i+seed,1)*W,w=W*(.003+.02*hash(i+seed,2)),a=.055*k*hash(i+seed,3)
    const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,`rgba(20,16,10,${a*1.7})`);q.addColorStop(.45+.55*hash(i+seed,4),'rgba(20,16,10,0)');g.fillStyle=q;g.fillRect(x,0,w,H)}
  for(let i=0;i<44;i++){const v=hash(i+seed,7);g.fillStyle=v<.45?`rgba(235,230,215,${.1*k*v})`:`rgba(15,12,8,${.13*k*v})`;const d=1+H*.007*hash(i,8);g.fillRect(hash(i+seed,5)*W,hash(i+seed,6)*H,d,d)}
  // splashes from the ground, dust that settles on the lower edge
  const q=g.createLinearGradient(0,H*.72,0,H);q.addColorStop(0,'rgba(44,36,24,0)');q.addColorStop(1,`rgba(44,36,24,${.17*k})`);g.fillStyle=q;g.fillRect(0,H*.72,W,H*.28)
}
// planks under paint: the joints, brush marks along the grain, paler at the top
export function fondo(g,W,H,c,seed=1,piano=false){
  g.fillStyle=css(c);g.fillRect(0,0,W,H);if(piano)return
  const n=H>W*.42?3:H>80?2:1,t=Math.max(1,H*.007)
  for(let i=1;i<n;i++){const y=Math.round(H*i/n+H*.05*(hash(seed,i)-.5));g.fillStyle='rgba(0,0,0,.24)';g.fillRect(0,y,W,t);g.fillStyle='rgba(255,250,235,.12)';g.fillRect(0,y+t,W,t*.7)}
  for(let i=0;i<54;i++){g.fillStyle=hash(i+seed,13)<.55?'rgba(0,0,0,.05)':'rgba(255,248,230,.05)';g.fillRect(hash(i+seed,14)*W*.7,hash(i+seed,11)*H,W*(.12+.4*hash(i,15)),Math.max(.7,H*.007*hash(i,12)))}
  const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'rgba(255,248,230,.09)');q.addColorStop(.55,'rgba(128,120,110,0)');q.addColorStop(1,'rgba(10,8,4,.17)');g.fillStyle=q;g.fillRect(0,0,W,H)
}
// the moulding: four rounded strips, and the shadow they throw on the board
export function cornice(g,W,H,c,k=Math.max(2,Math.min(H*.065,W*.04))){
  const su=[1.35,1.18,.92,.6],giu=[1.25,1,.72,.42],n=4,b=k/n
  for(let i=0;i<n;i++){g.fillStyle=tono(c,.98-.1*Math.abs(i-1.4));g.fillRect(i*b,i*b,b+.5,H-2*i*b);g.fillStyle=tono(c,.86-.09*Math.abs(i-1.4));g.fillRect(W-(i+1)*b,i*b,b+.5,H-2*i*b)}
  for(let i=0;i<n;i++){g.fillStyle=tono(c,su[i]);g.fillRect(i*b,i*b,W-2*i*b,b+.5);g.fillStyle=tono(c,giu[i]);g.fillRect((n-1-i)*b,H-k+i*b,W-2*(n-1-i)*b,b+.5)}
  const d=k*1.1,q=g.createLinearGradient(0,k,0,k+d);q.addColorStop(0,'rgba(0,0,0,.42)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(k,k,W-2*k,d)
  const s=g.createLinearGradient(k,0,k+d*.7,0);s.addColorStop(0,'rgba(0,0,0,.28)');s.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=s;g.fillRect(k,k,d*.7,H-2*k)
  return k
}
// a name on two lines of about the same length, the break where one would make it
export const spezza=t=>{const w=t.split(' ');let b=null;for(let i=1;i<w.length;i++){const a=w.slice(0,i).join(' '),z=w.slice(i).join(' '),m=Math.max(a.length,z.length)+.35*z.length+(/^(&|and|of|on|the|·)$/i.test(w[i])?2:0);if(!b||m<b.m)b={m,r:[a,z]}}return b?.r}
// piano: sheet metal instead of wood, without planks, moulding and relief
export const tavola=(t,s,{bg=[.05,.12,.07],ink=[.8,.74,.58],font=SERIF,bord,worn=1,piano=false}={})=>(g,W,H)=>{
  const seed=t.length*7+(t.charCodeAt(0)||0),i=!piano&&dorato(ink)?oro:css(ink),L=piano?riga:lettere
  fondo(g,W,H,bg,seed,piano)
  if(bord){
    if(piano){g.strokeStyle=css(bord);g.lineWidth=Math.max(1.5,H*.022);g.strokeRect(H*.05,H*.05,W-H*.1,H-H*.1)}
    else{const k=cornice(g,W,H,bord),e=k*1.75;g.strokeStyle=css(ink);g.lineWidth=Math.max(1,H*.011);if(H>64)g.strokeRect(e,e,W-2*e,H-2*e)}
  }
  // a long name takes two lines where that makes its letters larger
  const w=W*.84,meta=spezza(t);g.font=font.replace('%',100);const alta=(v,h)=>Math.min(h,w*100/Math.max(...v.map(q=>g.measureText(q).width),1)),due=meta&&alta(meta,H*(s?.25:.31))>1.12*alta([t],H*(s?.42:.52))&&meta
  const sotto=(y,h)=>{const m=L(g,s,font,W/2,y,W*.78,h,i),a=(W*.8-m)/2-h*.8;if(a>h*1.2){g.fillStyle=css(ink);for(const e of [-1,1])g.fillRect(W/2+e*(m/2+h*.8+a/2)-a/2,y-h*.04,a,Math.max(1,h*.09))}}
  if(due&&s){L(g,due[0],font,W/2,H*.27,w,H*.25,i);L(g,due[1],font,W/2,H*.52,w,H*.25,i);sotto(H*.78,H*.15)}
  else if(due){L(g,due[0],font,W/2,H*.32,w,H*.31,i);L(g,due[1],font,W/2,H*.68,w,H*.31,i)}
  else if(s){L(g,t,font,W/2,H*.41,w,H*.42,i);sotto(H*.76,H*.2)}
  else L(g,t,font,W/2,H*.5,w,H*.52,i)
  usura(g,W,H,worn,seed)
}
