// Pezzi (parts). The pieces every page is built from, as functions that return
// HTML. Their look is in stile.css; what can be chosen is always a
// <button class="row" data-action="...">, so mouse, keys, pad and touch need
// no code of their own on a page.
import {icon,brand} from './icons.js'
import {segno} from './pulsanti.js'

const {min,max,round}=Math
const share=v=>min(1,max(0,+v||0))
export const row=(id,label,pic,right='')=>'<button class="row" data-action="'+id+'">'+(pic?.startsWith('#')?'<span class="ordinal">'+pic.slice(1)+'</span>':pic?icon(pic):'')+'<span>'+label+'</span>'+(right?'<span class="end">'+right+'</span>':'')+'</button>'
// A row whose value goes left and right.
export const adjust=(id,label,value,pic)=>row(id,label,pic,icon('left',14)+'<b class="value">'+value+'</b>'+icon('arrow',14)).replace('class="row"','class="row choice"')
export const slider=(id,label,at,text='')=>{const p=round(100*share(at));return '<label class="row slide" data-action="'+id+'"><span>'+label+'</span><input type="range" min="0" max="100" step="1" value="'+p+'" data-action="'+id+'" aria-label="'+label+'" style="--volume:'+p+'%"><output>'+(text||p+'%')+'</output></label>'}
export const tabs=(list,on=0)=>'<div class="tabs" role="tablist">'+list.map((t,i)=>'<button role="tab" class="tab'+(i===on?' on':'')+'" aria-selected="'+(i===on)+'" data-action="'+t.id+'">'+(t.pic?icon(t.pic,18):'')+'<span>'+t.label+'</span></button>').join('')+'</div>'
export const swatches=(list,on,prefix='paint-')=>'<div class="swatches">'+list.map(([label,hex],i)=>'<button data-action="'+prefix+i+'" aria-label="'+label+'" title="'+label+'" class="swatch'+(i===on?' on':'')+'" style="--color:'+hex+'"></button>').join('')+'</div>'
export const tile=({id,title,line='',pic,price,locked,on,badge,kind=''})=>'<button class="row tile '+kind+(locked?' locked':'')+(on?' on':'')+'" data-action="'+id+'"'+(locked?' aria-disabled="false"':'')+'>'+
  (pic?'<span class="tilePic">'+(pic.startsWith('<')?pic:icon(pic,26))+'</span>':'')+'<span class="tileText"><b>'+title+'</b>'+(line?'<small>'+line+'</small>':'')+'</span>'+
  (badge?'<em class="tag">'+badge+'</em>':'')+(price!=null?'<span class="price">'+(locked?icon('lock',13):'')+price+'</span>':'')+(on&&price==null?'<span class="price">'+icon('check',14)+'</span>':'')+'</button>'
// Bar with the new value over the old one: text in front, difference in colour.
export const meter=(label,at,text='',before=null)=>'<div class="meter"'+(before!=null&&before!==at?' data-turn="'+(at>before?'up':'down')+'"':'')+'><span>'+label+'</span><b>'+text+'</b><i style="--at:'+share(at).toFixed(3)+';--was:'+share(before??at).toFixed(3)+'"></i></div>'
export const stats=list=>'<div class="dataRows">'+list.map(([label,val])=>'<div><span>'+label+'</span><b>'+val+'</b></div>').join('')+'</div>'
// Key hints name the buttons of whatever the player holds (input.js).
const onPad={Enter:'A',Esc:'B',W:'A',C:'Y',V:'LS',R:'X','Q / E':'LB RB',B:'View',Z:'LS',turn:'Right stick'} // (B and Z: compare and undo in the workshop)
let pad=false
export const holdPad=v=>{pad=!!v}
export const held=()=>pad
// (keyed: only says which key does what the page itself does under a finger; not shown on a touch screen)
// (without an id: only said, nothing to click)
export const hints=(...list)=>'<div class="hints">'+list.map(([id,label,key])=>!id?'<span class="said"><kbd>'+(pad&&onPad[key]?segno(onPad[key]):key)+'</kbd>'+label+'</span>':'<button data-action="'+id+'"'+(label==='Select'||/^(de|in)crease$|^nextTab$/.test(id)?' class="keyed"':'')+'><kbd>'+(pad&&onPad[key]?segno(onPad[key]):key)+'</kbd>'+label+'</button>').join('')+'</div>'
export const medal=(m,big='')=>'<i class="medal m'+(m||0)+' '+big+'"'+(m?' title="'+['','Bronze','Silver','Gold'][m]+'"':'')+'></i>'
// Level and credits of the player, on every page but the title's picture.
export const driver=app=>{
  const p=app.progress
  if(!p||p.level==null)return ''
  return '<div class="driver"><span class="level">'+icon('crown',15)+'Level <b>'+p.level+'</b></span><i class="xp" style="--at:'+share(p.share).toFixed(3)+'"></i><span class="credits">'+icon('coin',15)+'<b>'+Math.round(p.credits||0).toLocaleString('en-US')+'</b> credits</span></div>'
}
// Name plate at the top of a page: where the player is, and its heading.
// n: how many letters wide the heading is, for the page that makes it as large as its column allows.
export const head=(kicker,title,sub='',n=0)=>'<div class="pageHead">'+(kicker?'<div class="kicker">'+kicker+'</div>':'')+'<h1'+(n?' style="--n:'+n+'"':'')+'>'+title+'</h1>'+(sub?'<p class="lead">'+sub+'</p>':'')+'</div>'
export const topBar=(app,extra='')=>'<div class="topBar">'+brand+extra+driver(app)+'</div>'
