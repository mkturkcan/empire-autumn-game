import {startAngle,sweep} from './instruments.js'

// Lancetta (the hand of a dial): the arc and the hand of the rev counter, the only things of the display that move with every picture. They were parts of the
// drawing (instruments.js), and each change of theirs made the browser compute styles and layout, paint the dial with its ticks and numbers and put all layers
// together again: a millisecond of the main thread and nearly as much in the graphics process, for two strokes. On a sheet of their own they are two strokes and
// the page stays as it is. The shapes, places and colours are those of the drawing, over its ticks and under everything else.
// Where there is no canvas or no observer (and with ?dial=svg, to compare) of() gives nothing and the drawing moves as before (hud.js).
const ask=typeof location==='object'&&location.search?new URLSearchParams(location.search):null
const SIDE=264,MID=SIDE/2,rad=a=>a*Math.PI/180
export class Lancetta{
  static of(box){
    if(typeof ResizeObserver!=='function'||typeof Path2D!=='function'||ask?.get('dial')==='svg')return null
    const canvas=document.createElement('canvas'),pen=canvas.getContext('2d')
    return pen?new Lancetta(box,canvas,pen):null
  }
  constructor(box,canvas,pen){
    this.box=box;this.canvas=canvas;this.pen=pen
    this.turn=null;this.hot=false
    this.needle=new Path2D('M129.2 .6H134.8L133.6 30 132 40 130.4 30Z')
    canvas.className='rpm';canvas.setAttribute('aria-hidden','true')
    box.querySelector('.rpm').after(canvas)
    box.classList.add('lancetta') // (hud.css: the drawing keeps its own two for the case above, unseen)
    // As many points as the screen has there, or the strokes are soft. The browser's own number is exact where a size falls between two points; Safari does
    // not tell it, and with a density that is only pretended (device tools, our own checks) it is that of the real screen: then it is worked out.
    const watch=new ResizeObserver(list=>{
      const {contentRect:r,devicePixelContentBoxSize:d}=list[list.length-1],points=(css,own)=>{const n=css*(devicePixelRatio||1);return Math.abs(own-n)<1.5?own:Math.round(n)}
      const w=points(r.width,d?.[0].inlineSize),h=points(r.height,d?.[0].blockSize)
      if(!w||!h)return // (hidden: in the cockpit, with the small display)
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      this.paint()
    })
    try{watch.observe(canvas,{box:'device-pixel-content-box'})}catch{watch.observe(canvas)}
  }
  // turn: degrees from the first tick. hot: close to the limiter.
  draw(turn,hot){
    if(turn===this.turn&&hot===this.hot)return
    this.turn=turn;this.hot=hot;this.paint()
  }
  paint(){
    const {pen,canvas,turn}=this
    if(turn==null)return
    pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,canvas.width,canvas.height)
    pen.setTransform(canvas.width/SIDE,0,0,canvas.height/SIDE,0,0)
    if(turn>0){
      pen.beginPath();pen.arc(MID,MID,122,rad(startAngle-90),rad(startAngle-90+Math.min(turn,sweep)))
      pen.lineWidth=7.4;pen.strokeStyle=this.hot?'#ff5a35':'#f7f5ee';pen.stroke()
    }
    pen.translate(MID,MID);pen.rotate(rad(startAngle+turn));pen.translate(-MID,-MID)
    pen.miterLimit=4 // (a drawing's own limit; a canvas would draw the point of the hand longer)
    pen.fillStyle='#ffb52e';pen.fill(this.needle)
    pen.lineWidth=1.1;pen.strokeStyle='#06120e';pen.stroke(this.needle)
  }
}
