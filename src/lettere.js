// Lettere (letters): a word written with a controller, for the license plate and the code of a private drive. Up and down turn the letter, left and right
// go to the next place, like the wheels of a combination lock. It writes into the text field of the page, which does with it what it does with the keyboard.
import {segno} from './pulsanti.js'

const mod=(a,n)=>(a%n+n)%n
export class Lettere{
  // field: the <input> of the page; signs: what may stand there; places: how many; end: called when it goes, true when something was written.
  constructor(field,{signs,places,groups=0,end=()=>{}}){
    this.field=field;this.signs=signs;this.groups=groups;this.end=end;this.before=field.value
    const text=field.value.toUpperCase().replace(/[^A-Z0-9 -]/g,'').replace(groups?/[ -]/g:/$^/g,'')
    this.cells=Array.from({length:places},(_,i)=>signs.includes(text[i])?text[i]:'')
    this.at=Math.min(places-1,this.cells.findIndex(c=>!c)<0?places-1:this.cells.findIndex(c=>!c))
    const box=this.box=document.createElement('div');box.className='lettere'
    field.after(box);field.classList.add('scritto');this.draw()
  }
  get text(){return this.cells.map(c=>c||' ').join('').trimEnd()}
  draw(){
    const cell=(c,i)=>'<b'+(i===this.at?' class="on"':'')+(this.groups&&i&&i%this.groups===0?' data-gap':'')+'>'+(c&&c!==' '?c:'&nbsp;')+'</b>'
    this.box.innerHTML='<span class="posti">'+this.cells.map(cell).join('')+'</span><span class="hints">'+[['A','Done'],['X','Delete'],['B','Cancel']].map(([k,t])=>'<span><kbd>'+segno(k)+'</kbd>'+t+'</span>').join('')+'</span>'
  }
  put(){this.field.value=this.text;this.field.dispatchEvent(new Event('input',{bubbles:true}));this.draw()}
  key(code){
    const n=this.cells.length,at=this.at,turn=d=>{const i=this.signs.indexOf(this.cells[at]);this.cells[at]=i<0?this.signs[d>0?0:this.signs.length-1]:this.signs[mod(i+d,this.signs.length)];this.put()}
    if(code==='ArrowUp')turn(1)
    else if(code==='ArrowDown')turn(-1)
    else if(code==='ArrowLeft'){this.at=mod(at-1,n);this.draw()}
    else if(code==='ArrowRight'){this.at=mod(at+1,n);this.draw()}
    else if(code==='KeyR'){this.cells[at]='';if(at)this.at--;this.put()}
    else if(code==='Enter'||code==='Space')this.close(true)
    else if(code==='Escape')this.close(false)
    return true
  }
  close(keep){
    if(!keep&&this.field.value!==this.before){this.field.value=this.before;this.field.dispatchEvent(new Event('input',{bubbles:true}))}
    this.box.remove();this.field.classList.remove('scritto');this.end(keep)
  }
}
