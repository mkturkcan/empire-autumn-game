// The line-up of the garage (parata.js): every car that may be chosen stands in it once, in its group, with what the page says about it.
import test from 'node:test'
import assert from 'node:assert/strict'
import {lineup,rimessa} from '../src/motor.js'
import {profili} from '../src/profili.js'
import {kinds,parata,scheda} from '../src/parata.js'
import {figure} from '../src/figure-dati.js'

const all=lineup.map((_,i)=>i),orders=all.map(()=>({paint:'#163d27'})),names=kinds.map(k=>k[0])
test('every car has a group, a year, a type and its figures',()=>{
  for(const c of lineup){
    assert.ok(names.includes(c.kind),c.name+': kind '+c.kind)
    assert.match(String(c.year),/^(19|20)\d\d$/,c.name);assert.ok(c.type?.length>3&&c.type.length<34,c.name+': '+c.type)
    for(const k of ['power','weight','speed'])assert.ok(c[k]>0,c.name+': '+k)
  }
})
test('the line holds each car once, the groups one after the other, one of them chosen',()=>{
  // (as many as are finished: the group of a car that is alone in it has its title, a group without a car has none)
  for(const ids of [rimessa,all,...[17,18,19,20,21,22,23].map(k=>all.filter(i=>i<17||i>=k)),[...all.slice(0,17),17,20],all.slice(0,17)]){
    const html=parata(ids,ids.at(-1),orders),got=[...html.matchAll(/data-action="car-(\d+)"/g)].map(m=>+m[1])
    assert.deepEqual([...got].sort((a,b)=>a-b),[...ids].sort((a,b)=>a-b))
    const groups=got.map(i=>names.indexOf(lineup[i].kind));assert.deepEqual(groups,[...groups].sort((a,b)=>a-b))
    assert.equal((html.match(/ data-title="/g)??[]).length,new Set(groups).size)
    assert.equal((html.match(/class="parCar on/g)??[]).length,1)
    for(const i of ids)assert.ok(html.includes('<span>'+lineup[i].name+'</span>'))
  }
})
test('a car in the garage has its drawing, in the size of its model',()=>{
  for(const i of rimessa){const p=profili[i];assert.ok(p,lineup[i].name+' has no side view: node tools/profili.mjs');assert.ok(p.w>380&&p.w<1300&&p.h>110&&p.h<360,lineup[i].name+' '+p.w+' x '+p.h)}
})
test('the figures in both systems of units',()=>{
  const i=0,metric=scheda(i,false),imperial=scheda(i,true)
  assert.ok(metric.includes('<b>1,510<small>kg')&&imperial.includes('<b>3,330<small>lb'))
  // What a car does is what the driving model gives (tools/figure.mjs), for the same car, in both systems, dry and on snow.
  figure.forEach((f,i)=>assert.equal(f.name,lineup[i].name));assert.equal(figure.length,lineup.length)
  const f=figure[i],has=(html,...l)=>l.forEach(([v,u])=>assert.ok(html.includes('<b>'+v+'<small>'+u),v+' '+u))
  has(imperial,[f.top,'mph'],[f.dry.s60.toFixed(1),'s'],[f.dry.stop,'ft'],[f.dry.g.toFixed(2),'g']);has(metric,[Math.round(f.top*1.609344),'km/h'],[Math.round(f.dry.stop*.3048),'m'])
  has(scheda(i,true,true),[f.snow.s60.toFixed(1),'s'],[f.snow.stop,'ft']);assert.ok(/plowed snow/.test(scheda(i,true,true))&&/dry road/.test(imperial))
  for(const k of all)assert.ok(!/NaN|undefined|null/.test(scheda(k,true)+scheda(k,false,true)),lineup[k].name)
})
