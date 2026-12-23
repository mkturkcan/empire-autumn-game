// The music of the game (src/audio.js): the piece of the title page, the player's song, and which of them is heard when.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {m4a} from '../tools/film-mp4.mjs'

const sound=path.resolve(import.meta.dirname,'../public/sound')
// A sound device that only notes what it is told, and elements that behave as on a phone: they play once they were loaded while a finger was lifted.
let finger=false
class Param{constructor(){this.value=0}setTargetAtTime(v){this.value=v}setValueAtTime(v){this.value=v}cancelScheduledValues(){}linearRampToValueAtTime(v){this.value=v}exponentialRampToValueAtTime(v){this.value=v}}
const node=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:k==='connect'||k==='disconnect'||k==='start'||k==='stop'?()=>{}:typeof k==='string'&&/gain|frequency|Q|pan|delayTime|playbackRate|detune|threshold|ratio|attack|release|knee|offset/.test(k)?o[k]=new Param():undefined,set:(o,k,v)=>(o[k]=v,true)})
class Context{
  constructor(){this.state='suspended';this.currentTime=1;this.sampleRate=48000;this.destination=node()}
  resume(){if(finger)this.state='running';return Promise.resolve()}
  suspend(){this.state='suspended';return Promise.resolve()}
  createBuffer(c,n,r){const d=Array.from({length:c},()=>new Float32Array(n));return {duration:n/r,length:n,sampleRate:r,numberOfChannels:c,getChannelData:i=>d[i],copyToChannel(){}}}
}
for(const k of ['Gain','BiquadFilter','WaveShaper','Delay','StereoPanner','BufferSource','Oscillator','DynamicsCompressor','ConstantSource','Convolver','Analyser','ChannelSplitter','ChannelMerger','MediaElementSource'])Context.prototype['create'+k]=node
class Element{
  constructor(){this.paused=true;this.src='';this.currentTime=0;this.allowed=false;this.loads=0}
  addEventListener(){}
  load(){this.loads++;if(finger)this.allowed=true}
  play(){if(finger)this.allowed=true;if(!this.allowed)return Promise.reject(Error('NotAllowedError'));this.paused=false;return Promise.resolve()}
  pause(){this.paused=true}
}
globalThis.window??=globalThis;globalThis.AudioContext=Context;globalThis.document??={createElement:()=>new Element(),hidden:false}
const {AudioDirector,tracks}=await import('../src/audio.js')
const director=(more={})=>{const a=new AudioDirector({track:0,muted:false,music:.35,sfx:.8,camera:0,...more});a.installMotor=()=>{};return a}
const heard=a=>[a.title.el,...a.decks.map(d=>d.el)].filter(e=>!e.paused).map(e=>path.basename(e.src))
const lift=(a)=>{finger=true;a.allow();finger=false}

test('every song and the piece of the title page lie in public/sound',()=>{
  const a=director();a.start()
  assert.ok(fs.existsSync(path.join(sound,path.basename(a.title.el.src))),a.title.el.src)
  for(let i=0;i<tracks.length;i++){a.switchTrack(i);assert.ok(fs.existsSync(path.join(sound,path.basename(a.music.src))),a.music.src)}
})
test('a drive that opens at once begins with the song, a title page with its own piece',()=>{
  const drive=director();drive.start();lift(drive)
  assert.deepEqual(heard(drive),['Afterglow.mp3']);assert.equal(drive.title.fader.gain.value,0);assert.equal(drive.songs.gain.value,1)
  const title=director();title.scene(true);title.start();lift(title)
  assert.deepEqual(heard(title),['Theme.m4a']);assert.equal(title.songs.gain.value,0)
})
test('on a phone the song of the drive plays although nobody touches the screen just then',async()=>{
  const a=director();a.scene(true)
  a.start() // the finger comes down: nothing may play yet
  assert.deepEqual(heard(a),[]);lift(a);assert.deepEqual(heard(a),['Theme.m4a'])
  a.scene(false);assert.ok(heard(a).includes('Afterglow.mp3'),'the drive is silent')
  a.musicPlay(true);assert.deepEqual(heard(a),['Afterglow.mp3']);clearTimeout(a.sceneEnd)
  // and only once: a second touch does not begin the music again
  const n=a.music.loads;lift(a);assert.equal(a.music.loads,n)
})
test('a song chosen in the settings is heard there, and no music at all when it is off',()=>{
  const a=director();a.scene(true);a.start();lift(a);a.switchTrack(2);a.musicPlay(true)
  assert.ok(heard(a).includes('Cascade.m4a'));assert.ok(!heard(a).includes('Theme.m4a'));clearTimeout(a.sceneEnd);clearTimeout(a.fadeEnd)
  const off=director({muted:true});off.scene(true);off.start();lift(off);assert.deepEqual(heard(off),[])
})
test('a packed song is a file of its own: description first, then the sound, every place in it right',()=>{
  const frames=Array.from({length:131},(_,i)=>Buffer.alloc(5+i%7,i)),b=m4a({asc:[0x11,0x90],rate:48000,frames}),at=name=>b.indexOf(name)
  let o=0;const names=[];while(o<b.length){names.push(b.toString('latin1',o+4,o+8));o+=b.readUInt32BE(o)}
  assert.equal(o,b.length);assert.deepEqual(names,['ftyp','moov','mdat'])
  // the first place in the list is the first byte of the sound, and each later one lies as far on as its packets are long
  const list=at('stco')+4,n=b.readUInt32BE(list+4),places=Array.from({length:n},(_,i)=>b.readUInt32BE(list+8+i*4)),first=at('mdat')+4,per=Math.round(48000/2/1024)
  assert.equal(places[0],first);places.forEach((p,i)=>assert.equal(p,first+frames.slice(0,i*per).reduce((a,f)=>a+f.length,0)))
  assert.equal(n,Math.ceil(frames.length/per))
})
test('the songs of public/sound are whole files',()=>{
  for(const f of fs.readdirSync(sound).filter(f=>f.endsWith('.m4a'))){
    const b=fs.readFileSync(path.join(sound,f));let o=0;const names=[];while(o<b.length){names.push(b.toString('latin1',o+4,o+8));o+=b.readUInt32BE(o)}
    assert.equal(o,b.length,f);assert.deepEqual(names,['ftyp','moov','mdat'],f);assert.ok(b.length<6e6,f+' is too large for a phone')
  }
})
