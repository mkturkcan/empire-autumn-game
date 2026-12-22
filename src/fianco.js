// A car as a small drawing for the lists of the garage: its true side view
// (profili.js) in the paint, the design, the second colour and the rims of an order.
import {profili} from './profili.js'
import {pannello} from './officina-figure.js'

const {round}=Math
let no=0
// The drawing of a design as the tiles of the page "Design" have it, without its ground.
const art=(id,paint,a,b)=>id?pannello(id,paint,a,b).replace(/^.*?<g [^>]*><rect[^>]*\/>/,'').replace(/<\/g><\/svg>$/,'').replace(id===4?/<text.*?<\/text>/:/$^/,''):'' // (the lettering of the banner would lose its ends behind the wheels)
export function fianco(car,{paint='#163d27',design=0,a='#fff',b='#111',split=0,second=null,rim=null,tint=0}={}){
  const c=profili[car]
  if(!c)return ''
  const {w,h}=c,id='fc'+(++no%997),rect=(x,y,W,H,fill)=>'<rect x="'+round(x)+'" y="'+round(y)+'" width="'+round(W)+'" height="'+round(H)+'" fill="'+fill+'"/>'
  const two=split&&second?[,rect(0,0,w,h*.27,second),rect(0,h*.62,w,h,second),rect(0,h*.27,w*.3,h*.27,second),rect(0,0,w,h*.27,second)+rect(0,h*.27,w*.3,h*.25,second),rect(0,h*.8,w,h,second)][split]??'':''
  const wheels=c.wheels.map(([x,r])=>'<circle cx="'+x+'" cy="'+(h-r)+'" r="'+r+'" fill="#070a09"/><circle cx="'+x+'" cy="'+(h-r)+'" r="'+round(r*.67)+'" fill="'+(rim??'#a9aeb2')+'"/><circle cx="'+x+'" cy="'+(h-r)+'" r="'+round(r*.67)+'" fill="none" stroke="#0007" stroke-width="'+round(r*.3)+'" stroke-dasharray="'+round(r*.36)+' '+round(r*.48)+'"/><circle cx="'+x+'" cy="'+(h-r)+'" r="'+round(r*.17)+'" fill="#0a0d0c"/>').join('')
  return '<svg class="offCar" viewBox="-4 -2 '+(w+8)+' '+(h+5)+'" aria-hidden="true"><clipPath id="'+id+'"><path d="'+c.paint+'"/></clipPath>'+
    '<path d="'+c.all+'" fill="#0a0f0d"/>'+wheels+'<path d="'+c.paint+'" fill="'+paint+'"/>'+
    '<g clip-path="url(#'+id+')">'+two+(design?'<g transform="translate(0 '+round(h*.16)+') scale('+(w/72).toFixed(3)+' '+(h*.72/40).toFixed(3)+')">'+art(design,paint,a,b)+'</g>':'')+'</g>'+
    '<path d="'+c.light+'" fill="#fff" opacity=".2"/><path d="'+c.shade+'" fill="#000" opacity=".3"/>'+
    '<path d="'+c.glass+'" fill="'+(tint>2?'#0b1110':'#1d2b29')+'"/>'+(c.white?'<path d="'+c.white+'" fill="#f1eee2"/>':'')+(c.red?'<path d="'+c.red+'" fill="#c8202c"/>':'')+'</svg>'
}
