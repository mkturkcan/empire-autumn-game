// What the processor expects to grow beside one real road (src/stima.js), for
// tests/stima.test.js: nothing on the pavement, never nothing beside it, and a
// closed sward wherever land is kept.
globalThis.__route=process.argv[2];globalThis.location={search:''}
const {roadPoint,heading,otherRoad,landCover,realCover,LENGTH,RAIL}=await import('../src/route.js'),{kept}=await import('../src/podere.js')
const {stima,rasato,Quadro}=await import('../src/stima.js'),{lastrico}=await import('../src/lastrico.js')
const out={road:0,onRoad:0,beside:0,bare:[],kept:0,thin:0,weeds:0,wild:0,tidy:0,same:true},q=new Quadro(3)
for(let d=20;d<LENGTH-20;d+=20){
  const p=roadPoint(d,0,0);out.road++;if(stima(p.x-.5,p.z-.5,1))out.onRoad++
  for(const l of [-60,-25,-9,-(RAIL+1.2),RAIL+1.2,9,25,60]){
    const r=roadPoint(d,l,0);if(lastrico(r.x,r.z,1.5))continue
    out.beside++;if(!(stima(r.x-.5,r.z-.5,1)&255))out.bare.push([d,+l.toFixed(1)])
  }
  const i=Math.floor(p.x/3)+4,j=Math.floor(p.z/3)-3;if(q.at(i,j)!==stima(3*i,3*j,3)||q.at(i,j)!==q.at(i,j))out.same=false
}
const c=realCover;for(let k=0;k<kept.length;k+=7){
  const x=c.x0+(k%c.w+.5)*c.step,z=c.z0+(Math.floor(k/c.w)+.5)*c.step
  if(kept[k]&&!lastrico(x,z,2)){out.kept++;if((stima(x-1,z-1,2)&255)<255)out.thin++}
  // open fields and woods, well away from any lawn, have room for weeds
  if([0,2].includes(landCover(x,z)&15)){out.wild++;if(rasato(x,z))out.tidy++}
}
out.bare=out.bare.slice(0,8);console.log(JSON.stringify(out))
