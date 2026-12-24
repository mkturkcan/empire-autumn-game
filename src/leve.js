// Leve (levers): the page that says which button does what, and gives a function another one: choose the row, press the button. Whoever had it before
// gets the old one of the other, so nothing is ever without a button and nothing happens twice (impugnatura.js, give).
import {presa,funzioni,wordOf} from './impugnatura.js'
import {tasto} from './pulsanti.js'
import {head,hints,row} from './pezzi.js'
import {page} from './pagine.js'

export class Leve{
  constructor(menu){this.menu=menu;this.waits=null}
  html(top){
    const {app}=this.menu,manual=!!app.prefs.gearbox
    const rows=Object.keys(funzioni).map(f=>'<button class="row leva'+(this.waits===f?' waits':'')+'" data-action="leva-'+f+'"><span>'+wordOf(f,manual)+'</span><span class="end">'+(this.waits===f?'Press a button':'<kbd>'+tasto(f)+'</kbd>')+'</span></button>')
    return page('settingsPage levePage','<section class="sheet">'+head('','Buttons')+'<nav class="rows due">'+rows.join('')+(presa.changed?row('leve-plain','Standard buttons'):'')+'</nav></section>',
      hints(['select','Change','Enter'],['back','Back','Esc']),top)
  }
  // A function waits for its button; six seconds without one, and all stays as it was.
  wait(f){
    this.waits=f;clearTimeout(this.timer);this.timer=setTimeout(()=>this.stop(),6e3);this.draw()
  }
  // (the rows stand already: they do not come in once more)
  draw(){this.menu.root.classList.remove('enter');this.menu.build()}
  stop(){if(!this.waits)return false;clearTimeout(this.timer);this.waits=null;if(this.menu.page==='leve')this.draw();return true}
  take(k){
    if(!this.waits)return false
    const f=this.waits;clearTimeout(this.timer);this.waits=null
    presa.give(f,k);this.menu.app.audio.cue('confirm');this.draw()
    return true
  }
}
