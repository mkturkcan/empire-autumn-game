// The river beside NY-86 in Wilmington Notch (src/greto.js), for tests/greto.test.js:
// the coarse land cover map calls the whole gorge water. What is land there again?
globalThis.__route='ny86';globalThis.location={search:''}
const R=await import('../src/route.js'),{onRiver,greto}=await import('../src/greto.js')
const out={river:!!onRiver,wet:0,wetAsWood:0,far:0,wood:0,odd:0}
for(let d=9200;d<=9720;d+=8)for(let l=7;l<=70;l+=3){
  const p=R.sidePoint(d,l),g=greto(p.x,p.z),e=g.e,c=R.landCover(p.x,p.z),k=c&15
  if(!Number.isFinite(e)||!Number.isFinite(g.y)&&e<20){out.odd++;continue}
  if(e<-2){out.wet++;if(k===0)out.wetAsWood++;continue}
  if(e<14)continue // (cells of ten metres: the strip at the water may go either way)
  // across the river when the water lies between this point and the road
  let over=false;for(let a=l-3;a>5;a-=3){const q=R.sidePoint(d,a);if(greto(q.x,q.z).e<0){over=true;break}}
  if(over){out.far++;if(k===0)out.wood++}
}
console.log(JSON.stringify(out))
