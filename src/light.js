import * as T from 'three'
import {leggero,lite,machine} from './leggero.js'
import {lampField} from './lamp-field.js'
import {climate,setSnowSky} from './climate.js'
import {materialImage} from './surface-images.js'
import {tunnelLampColors} from './tunnels-light.js'
import {mix,smooth,tunnels,ranges,tunnelShade,real,realCover,farHeight,roadPoint} from './route.js'
import {SkyTable,cloudNoise,sunTransmittance} from './cielo.js'
import {Nubi,nubiShade,nubiSky} from './nubi.js'
import {roadSuns} from './meridiana.js'
import {lumiUniforms,lumiGLSL,lampLevel} from './lumi.js'
import {vento} from './vento.js'
import {sgombera} from './sgombero.js'
import {nur} from './frei.js'

export const surfaceFiles=['weather','chip','fields','beads','bark','schist','slate','groves','treeline.webp','luce.webp','tramonto.webp','aretes.webp']
export async function fetchMaps(names,onLoad,images){
  const items=await Promise.all(names.map(async n=>{
    const f=n.includes('.')?n:n+'.png'
    const t=await materialImage(f,images)
    const key=f.split('.')[0]
    t.name=key
    t.wrapS=t.wrapT=T.RepeatWrapping
    if(['luce','tramonto','aretes'].includes(key))t.wrapT=T.ClampToEdgeWrapping
    if(['weather','chip'].includes(key))t.anisotropy=4
    if(['bark','schist','slate'].includes(key))t.anisotropy=2
    onLoad?.()
    return [key,{value:t}]
  }))
  return Object.fromEntries(items)
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),M=()=>new T.Matrix4(),U=value=>({value})
// Land cover as RGBA: r woodland (wood and wetland read as woodland, however
// thinned for the view or the slope; else the canopy density), g mown lawn (paving .3), b open
// field (wetland .7), a bare rock (alpine slabs and paving .7). 1x1 pure
// wood on the fictional road, where coverAt() is not consulted.
function coverTexture(){
  const c=realCover,px=new Uint8Array(4*(c?c.w*c.h:1))
  if(!c)px.set([255,0,0,0])
  else for(let k=0;k<c.v.length;k++){
    const b=c.v[k],cls=b&15,dens=(b>>4)*17
    px[4*k]=cls===4?0:cls===0||cls===5?Math.max(dens,204):dens
    px[4*k+1]=cls===1?255:cls===6?77:0
    px[4*k+2]=cls===2?255:cls===5?178:0
    px[4*k+3]=cls===3?255:cls===7||cls===6?178:0
  }
  const t=new T.DataTexture(px,c?c.w:1,c?c.h:1,T.RGBAFormat)
  t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.generateMipmaps=false
  t.name='Land cover';t.needsUpdate=true;nur(px)
  return sgombera(t)
}
export class LightRig {
  constructor(textures){
    this.u={...textures,timedRun:U(0),sun:U(V()),keyLight:U(V()),bounce:U(V()),skyFill:U(V()),mist:U(V()),
      shadeVP:U(M()), shadeDepth:U(null), shadePixel:U(1/2048), passId:U(0),
      shadeLastVP:U(M()), shadeLast:U(null), shadeHistory:U(0),
      // Rolling maps (rullo.js): shadeDepth is the main one, shadeLast the contact map, shadeFar the wide one.
      shadeRoll:U(new T.Vector2()),shadeFarRoll:U(new T.Vector2()),shadeLastHome:U(new T.Vector4()),shadeStep:U(new T.Vector4()),shadeNear:U(new T.Vector4()),shadeWide:U(V()),taglio:U(1e4),suolo:U(V()),
      // Far cascade: a coarse, rarely refreshed map that shades the
      // mid-distance forest and relief. shadeFarPixel 0 disables it.
      shadeFarVP:U(M()), shadeFar:U(null), shadeFarPixel:U(0),
      // Weather seams for snow: 0..1 ground cover and falling snow rate.
      snowCover:U(0), snowfall:U(0),
      probe:U(null),mirrorMap:U(null), mirrorVP:U(M()),
      // Lake mirror pass (basin.js): no solar disc, sky alpha 0; bed survey.
      skyNoDisc:U(0), lakeBed:U(null), lakeBedRect:U(V()),
      // Penumbra filter rotation phase: per frame and per still sample.
      shadeSpin:U(0),shadeTurn:U(0),
      // 0..1: wet ground without rain, the valley mist thickens.
      mistLift:U(0),
      // 1 while graffio.js draws the fine contact shadows.
      sunTrace:U(0),
      terrainReach:U(new T.Vector2(930,467)),
      // Baked terrain light (tools/real-light.mjs): world grid origin x0,z0,
      // cell size, on flag; grid size in cells. Off on the fictional road.
      // sunPick: which of its three suns shines (journey, afternoon, sunset).
      terrainLightMap:U(null),terrainLightRect:U(new T.Vector4(0,0,20,0)),terrainLightSize:U(new T.Vector2(1,1)),sunPick:U(V(0,1,0)),
      lightTiles:U(3),
      // 1 in the early morning (journey on a real road): ground mist, dew.
      dawn:U(0),
      // Morning mist: height of its top (world y), 1/metres over which it
      // thins out above that, extinction inside it, patchiness.
      groundMist:U(new T.Vector4(0,.12,0,0)),
      rainVeil:U(new T.Vector2()), // [pioggia] what a metre of rain takes of the view: the first 250 m, beyond
      // The breath of the woods: height it lies at, 1 / half depth, density.
      // Strips of stratus along the slopes: height of the lower one, half
      // depth, opacity, distance to the upper one.
      mistWood:U(new T.Vector4(0,.04,0,0)),mistBand:U(new T.Vector4(0,8,0,60)),
      // (skyline of the land round the car, tangent over the eye, 64 directions)
      mistCrest:U(Array.from({length:16},()=>new T.Vector4())),
      // Light a sunlit hardwood canopy hands on to whatever stands under it.
      crownGlow:U(V()),
      // Colour of far air away from the sun, and what is added toward it.
      airAway:U(V()),airToward:U(V()),
      // How much the car lamps show on the ground: 1 at dusk, ~0 in sunshine.
      lampGlow:U(1),
      // Lamps of streets and houses (lumi.js).
      ...lumiUniforms(),
      // [vento] the air of the whole world (vento.js)
      ...(real?vento.uniforms():{}),
      shadeWind:real?vento.uniforms().ventoOmbra:U(new T.Vector4()), // (under a name of its own: not every program has the wind in it)
      // Land cover (route.js realCover): origin, cell, on flag; grid size.
      realSky:U(real?.skyline?1:0),coverMap:U(coverTexture()),coverRect:U(new T.Vector4(realCover?.x0??0,realCover?.z0??0,realCover?.step??10,realCover?1:0)),coverSize:U(new T.Vector2(realCover?.w??1,realCover?.h??1)),
      clock:U(0),dusk:U(0),seaGate:U(0),waterLevel:U(0),rangeShift:U(0),
      damp:U(1), rain:U(0), rainCloud:U(0), canopySample:U(new T.Vector2()),under:U(0), tunnelHue:U(V(.98,.90,.76)), odometer:U(0), forest:U(0), sight:U(650),
      eyePos:U(V()),shadeHome:U(new T.Vector4()),shadeFarHome:U(new T.Vector4()),playerPos:U(V()),playerDir:U(V()), playerWay:U(0), brakePower:U(0),lampsOn:U(0),wind:U(0),
      lampOutput:U(lampField()),
      cars:U(Array.from({length:6},()=>new T.Vector4(1e4,0,1e4,0))),
      axes:U(Array.from({length:6},()=>V(0,0,-1))),
      // Physical sky (cielo.js) and the cloud layer: coverage, base height,
      // thickness, overcast; drift offset (m), cirrus amount, march steps.
      skyLut:U(null),nubi:U(null),cloudShape:U(new T.Vector4(.3,1700,900,0)),
      cloudWind:U(new T.Vector4(0,0,.5,6)),sunDisc:U(V(30,28,25)),
      // Water body colour (scatter albedo of the column): the Hudson is
      // silty grey-green, Lake George clear green-blue, Adirondack ponds and
      // the Cascade Lakes tea-brown with tannin.
      waterTint:U(real?.id==='ny218'?V(.046,.058,.05):real?.id==='ny9n'?V(.024,.045,.05):real?V(.021,.0185,.01):V(.05,.056,.042)),
    }
    // Real roads: volumetric clouds and the clear sky come from nubi.js.
    this.nubi=new Nubi(this.u)
    this.sky=null
    this.u.skyLut.value=this.sky?.texture??null
    this.style='afternoon'
    this.weather=0
    this.local={}
    // True October suns of a real road (meridiana.js), one hour per sky.
    this.suns=real&&roadSuns(real.id,real.rot)
    this.update(0,0)
    if(real&&typeof document!=='undefined')new T.TextureLoader().load(`real/${real.id}.light.png`,t=>{
      t.flipY=false;t.colorSpace=T.NoColorSpace;t.generateMipmaps=false
      t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.needsUpdate=true
      const f=real.far,u=this.u
      // lumi.js copies it into the sheets that also hold lamps and the car, before the first picture.
      this.baked=t
      u.lightTiles.value=Math.round(t.image.height/f.h);u.lightTile.value.set(1,1/u.lightTiles.value)
      u.terrainLightRect.value.set(f.x0,f.z0,f.step,1)
      u.terrainLightSize.value.set(f.w,f.h)
    },undefined,()=>{})
  }
  update(d,time){
    const u=this.u
    // The way the car makes in 35 ms, in metres, for sunGlide().
    const dt=time-(this.wayTime??time),way=dt>0&&dt<.2?Math.min(1.8,Math.abs(d-this.wayFrom)/dt*.035):0
    u.playerWay.value+=(way-u.playerWay.value)*(dt>0&&dt<.2?.25:1);this.wayTime=time;this.wayFrom=d
    setSnowSky(this.style)
    const {rain,wetness,cover,snow,snowfall}=climate(this.local,this.weather,d)
    // [pioggia] A storm keeps its deck closed where the sun looks in under it.
    const {gap,storm,deck}=this.local
    u.snowCover.value=snow
    u.snowfall.value=snowfall
    u.rain.value=rain
    u.damp.value=wetness
    u.rainCloud.value=cover
    u.mistLift.value=Math.max(0,wetness-.3)/.7*(1-Math.min(1,rain*2))*(1-snow)
    let a=this.style==='sunset'?1:this.style==='journey'?smooth(12500,23500,d):0
    // The fictional road keeps one invented sun, about 16 degrees up. Real
    // roads: the sun that stands over them at the hour chosen for each sky.
    let az=-.536,h=mix(.285,.062,a)
    const sunNow=this.suns&&(this.suns[this.style]||this.suns.afternoon)
    if(sunNow){
      az=sunNow.az;h=sunNow.el
      a=this.style==='sunset'?1:this.style==='journey'?.3:0
      u.sunPick.value.set(Number(this.style==='journey'),Number(this.style==='afternoon'||!this.suns[this.style]),Number(this.style==='sunset'))
      u.dawn.value=this.style==='journey'?1:0
    }
    u.canopySample.value.set(0,0)
    u.clock.value=time%2048
    // By frames, not by the clock: at any frame rate the next one falls into the widest gap.
    u.shadeTurn.value=(this.turns=((this.turns|0)+1)%1597)*.6180339887%1
    u.dusk.value=a
    u.seaGate.value=smooth(17260,20620,d)
    u.sun.value.set(Math.sin(az)*Math.cos(h),Math.sin(h),-Math.cos(az)*Math.cos(h))
    this.sky?.update(h)
    {
      // Weather presets for the cloud layer. Dry: a few fair-weather
      // cumulus; after rain: broken; rain: a low nimbostratus deck; snow: a
      // low, flat white-grey sheet (broken the morning after).
      const w=this.weather,snowy=snow>0
      const fair=w===3?.15:w===1?.38:w===0?.3:snowy?.36:.26
      const over=smooth(.45,.92,deck)
      const cs=u.cloudShape.value
      cs.set(Math.min(1,mix(fair,1.05,smooth(.1,.85,deck))),mix(1750,snowy?750:900,over),mix(snowy?500:800,1300,over),over)
      const cw=u.cloudWind.value
      // 6 m/s along +x; one clock cycle (2048 s) moves an integral number of
      // noise tiles, so the drift never jumps.
      cw.x=(time%2048)*6;cw.y=0
      cw.z=(w===3?.55:w===1?.8:.6)*(1-over)
      const T0=sunTransmittance(h),t=Math.max(.05,sunTransmittance(.285)[1])
      const k=48/t*mix(1,.4,a)
      u.sunDisc.value.set(T0[0]*k,T0[1]*k,T0[2]*k)
    }
    // October, ~4:30 pm in the Hudson highlands: a low amber sun, a cool
    // blue sky fill in the shade and a faintly violet distance. Sunset
    // deepens the same palette rather than switching to another one.
    u.keyLight.value.set(mix(1.5,1.24,a),mix(1.27,.63,a),mix(.98,.31,a))
    // Clear-day sky fill about a fifth of the sun on sun-facing surfaces,
    // so cast shadows read firm and cool.
    u.bounce.value.set(mix(.232,.37,a),mix(.274,.338,a),mix(.352,.405,a))
    u.mist.value.set(mix(.6,.79,a),mix(.7,.61,a),mix(.86,.6,a))
    if(sunNow){
      // Colour and strength from the air the light crosses (cielo.js), on a
      // daylight-balanced camera: near white gold in the afternoon, deep gold
      // at 7 degrees. The clear sky fills a tenth of the key, and dims with
      // the sun: shade stays blue and deep instead of pink and flat.
      const S=sunTransmittance(h),g=.8+.4*u.sunPick.value.z+.25*u.sunPick.value.x
      const lum=(.2126*S[0]+.7152*S[1]+.0722*S[2])/.773,key=2.3*Math.pow(lum,.8),low=1-smooth(.1,.42,h)
      u.keyLight.value.set(key,key*Math.pow(S[1]/S[0],g),key*Math.pow(S[2]/S[0],g))
      // On a clear October day the sun gives a meadow four times the light of the sky
      // at 25 degrees of height, and whatever faces it ten times; at 8 degrees the
      // wall of a barn still has ten to one. So the sky dims as the sun goes down.
      u.bounce.value.set(mix(0.16,0.09,low),mix(0.192,0.109,low),mix(0.25,0.146,low))
      // (the clouds hang in their own light, see nubi.js)
      u.skyFill.value.set(mix(.213,.168,low),mix(.254,.19,low),mix(.322,.236,low))
      u.mist.value.set(mix(.49,.39,low),mix(.585,.41,low),mix(.73,.49,low))
    }
    if(cover>0){
      const k=u.keyLight.value,b=u.bounce.value,m=u.mist.value
      k.multiplyScalar(1-.933*cover*(1-.75*gap))
      if(real&&snow<=0){
        // [pioggia] A closed sky is brightest overhead and darkest at its edge, so the
        // air before the hills is a dark blue-grey, two thirds as bright as the
        // light on the ground. (It was brighter than the ground: white milk.)
        // (The deck closes sooner than the light goes, nubi.js: two thirds of the way it is all but shut, and dark. The air before the hills goes with the deck,
        // or while a front came up every ridge and tree far off stood white against it.)
        const q=storm,v=smooth(.12,.6,deck)
        b.set(mix(b.x,mix(.455-a*.06,.3-a*.03,q),deck),mix(b.y,mix(.52-a*.11,.365-a*.07,q),deck),mix(b.z,mix(.59-a*.148,.45-a*.11,q),deck))
        m.set(mix(m.x,mix(.285-a*.045,.165-a*.02,q),v),mix(m.y,mix(.335-a*.075,.205-a*.035,q),v),mix(m.z,mix(.392-a*.11,.255-a*.055,q),v))
      }else{
        b.set(mix(b.x,.489-a*.079,cover),mix(b.y,.541-a*.131,cover),mix(b.z,.593-a*.151,cover))
        m.set(mix(m.x,(real?.582:.566)-a*.107,cover),mix(m.y,.625-a*.159,cover),mix(m.z,(real?.648:.675)-a*.171,cover))
      }
      if(real&&a>.9&&snow<=0){
        // Rain at dusk is the blue hour: little light from the sky, and cold,
        // so street lamps, windows and tail lights carry the picture.
        const f=1-.56*cover
        k.multiplyScalar(f);b.set(b.x*f*.84,b.y*f*.97,b.z*f*1.13);m.set(m.x*f*.84,m.y*f*.98,m.z*f*1.13)
      }
    }
    if(snow>0){
      // Bright snow overcast: a thin veiled sun keeps soft shadows, the sky
      // fill is lifted by the white ground and the air is milky blue-grey.
      const k=u.keyLight.value,b=u.bounce.value,m=u.mist.value,f=snowfall
      k.multiplyScalar(1.35-.5*f)
      // (a white floor sends as much light up as the sky sends down)
      b.multiplyScalar(cover>.5?1.1:1.45)
      m.set(mix(m.x,.74-a*.1,snow),mix(m.y,.77-a*.16,snow),mix(m.z,.82-a*.17,snow))
    }
    if(sunNow){
      // Under the crowns the light is gold, not grey: a peak-colour leaf
      // passes and throws back a fifth of the red and green it gets and
      // hardly any blue. A low sun shines into the crowns from the side, so
      // they lose little of it.
      const k=u.keyLight.value,shine=(.86+.4*Math.sin(h))*(1-snow)
      u.crownGlow.value.set(k.x*0.1215*shine,k.y*0.1013*shine,k.z*0.018*shine)
      // (under a closed deck and over snow the clouds share the light down here)
      u.skyFill.value.lerp(u.bounce.value,Math.max(deck,snow))
      // The air: the sky's own colour low over the horizon on each side.
      // [pioggia] Rain keeps a paler stretch of sky on the side of the sun, a storm a bright one.
      const low=1-smooth(.1,.42,h),velo=snow>0?deck:smooth(.12,.6,deck),dull=1-(storm?cover:velo)+(1-snow)*(.07+.2*storm)*smooth(.5,.95,deck)
      u.airAway.value.set(mix(.5,.36,low),mix(.61,.4,low),mix(.78,.52,low))
      // (While it snows a trace of peach is left on the side of the sun.)
      const peach=snow*cover
      u.airToward.value.set(mix(.4,1.05,low)*dull+.2*peach,mix(.34,.6,low)*dull+.105*peach,mix(.22,.2,low)*dull+.01*peach)
      // The filter that holds a bright sky (nubi.js) holds the far air too,
      // or the hills stand paler than the sky behind them, like snow.
      const hold=.3+.7*(u.nubiDim?.value??1)
      u.airAway.value.multiplyScalar(hold);u.airToward.value.multiplyScalar(hold)
      // Lamps against what daylight is left. As long as the sun stands over the
      // horizon, even the shade has a hundred times their light: no patch on the road.
      u.lampGlow.value=Math.max(.035,.45*smooth(.85,1,a)*(1-.92*smooth(.01,.07,h)),cover*.9)
      if(cover>0)u.airAway.value.lerp(u.mist.value,velo)
      this.#groundMist(d,rain,cover,snow)
      // [pioggia] Snow in the air hides far more than rain does. Heavy rain takes a
      // quarter of a slope 150 m off and leaves its darks dark; between the
      // showers of a storm one sees for miles.
      if(snow>0)u.rainVeil.value.set(.0061*cover,.0061*cover*smooth(.2,.6,cover))
      else u.rainVeil.value.set(mix(.0026,.0009,storm)*deck*(1-.35*gap),mix(.0012,.0003,storm)*deck*(1-.35*gap))
    }
    u.lumiRect.value.w=real?lampLevel(a,cover):0
    u.under.value=tunnelShade(d)
    u.odometer.value=d
    const tunnel=ranges(d,tunnels,281)
    if(tunnel)u.tunnelHue.value.fromArray(tunnelLampColors[tunnels.indexOf(tunnel)])
    u.rangeShift.value=d*.000079
    if(real)(this.vento=vento).update(u,this.style,this.weather,this.local,time)
  }
  // Cold air pools on the valley floor overnight. The top of the mist stands
  // a few metres over the lowest ground near the road; from high on a
  // mountain road it is the sea of fog in the big valley below instead.
  // How high the fog stands in the valleys round a mountain: over two fifths
  // of the land within 7 km, so hills and ridges rise from it like islands.
  #lowland(p){
    const h=[]
    for(let k=0;k<10;k++)for(let i=0;i<26;i++){const r=7000*Math.sqrt((k+.5)/10),a=i/26*Math.PI*2+k*.7;h.push(farHeight(p.x+Math.cos(a)*r,p.z+Math.sin(a)*r))}
    return h.sort((a,b)=>a-b)[104]
  }
  #skyline(p,k){
    const a=k/64*Math.PI*2,x=Math.sin(a),z=Math.cos(a);let t=-1
    for(let r=150;r<4000;r*=1.24)t=Math.max(t,(farHeight(p.x+x*r,p.z+z*r)-p.y-2)/r)
    this.u.mistCrest.value[k>>2].setComponent(k&3,t)
  }
  #groundMist(d,rain,cover,snow){
    const m=this.u.groundMist.value,w=this.u.mistWood.value,b=this.u.mistBand.value,on=this.u.dawn.value*(1-rain)*(1-.6*cover)*(1-snow)
    // [pioggia] In rain torn cloud hangs on the slopes and drifts along them.
    const hang=(1-snow)*smooth(.55,.9,this.local.deck)
    if(on<=0&&hang<=0){m.z=w.z=b.z=0;this.mistAt=null;return}
    if(this.mistAt==null||Math.abs(d-this.mistAt)>12){
      const p=roadPoint(d,0,0),ring=(R,n)=>{
        let low=1e9
        for(let i=0;i<n;i++)for(let k=1;k<4;k++){const a=i/n*Math.PI*2+k,r=R*k/3;low=Math.min(low,farHeight(p.x+Math.cos(a)*r,p.z+Math.sin(a)*r))}
        return low
      }
      const near=ring(330,14),floor=ring(900,20),deep=ring(2600,22),up=smooth(26,60,p.y-near)
      // Where the road runs on the valley floor it is a sheet a man high over
      // the fields; seen from a bank or a bridge the hollow fills up.
      const peak=smooth(250,350,p.y-deep),below=Math.min(near-12,deep+.16*(p.y-deep)+18)
      const goal=mix(near+mix(2.6,6.5,smooth(3,14,p.y-near)),peak>0?mix(below,Math.min(near-60,this.#lowland(p)),peak):below,up)
      this.mistGoal=goal;this.mistHigh=up;this.mistFloor=near+4;this.mistSlope=floor+31
      // High on a mountain the woods lie open to the wind and breathe nothing.
      this.mistOpen=1-smooth(160,300,p.y-deep)
      if(this.mistAt==null||Math.abs(d-this.mistAt)>200){this.mistTop=goal;this.mistUp=up;w.x=near+4;b.x=floor+31;for(let k=0;k<64;k++)this.#skyline(p,k)}
      this.mistPoint=p
      this.mistAt=d
    }
    this.mistTop+=(this.mistGoal-this.mistTop)*.01;this.mistUp+=(this.mistHigh-this.mistUp)*.01
    m.set(this.mistTop,mix(.24,.05,this.mistUp),Math.max(1e-6,mix(.0075,.003,this.mistUp)*on),.93) // (never 0: the strips hang on it)
    // [acqua] Where the hollow is a lake, the steam lies waist-high on the water, thick toward the far shore, and the land stands clear above it.
    const lake=this.u.lakeLevel?.value??-1e4,lago=1-smooth(3,6,Math.abs(this.mistTop-lake))
    if(lago>0)m.set(mix(m.x,lake+.6,lago),mix(m.y,.55,lago),mix(m.z,Math.max(1e-6,.0125*on),lago),m.w)
    // (one direction a frame)
    this.#skyline(this.mistPoint,this.mistTurn=((this.mistTurn??0)+1)&63)
    // One drives through thicker and thinner stretches, some 700 m each.
    const q=d/700,k=Math.floor(q),n=i=>{const s=Math.sin(i*127.1+7.3)*43758.55;return s-Math.floor(s)}
    w.set(w.x+(this.mistFloor-w.x)*.01,.04,.0006*on*this.mistOpen*mix(.5,1.5,mix(n(k),n(k+1),smooth(0,1,q-k))),0)
    b.set(b.x+(this.mistSlope-b.x)*.006,mix(8,13,hang),Math.max(1.6*on,1.35*hang),58)
  }
}
// The direction the shadow maps are cast along: the sun itself on a real
// road, so the shadows, the shafts and the disc agree. The fictional road
// keeps its steeper, invented shadow height.
export function castDirection(u,target=new T.Vector3()){
  target.copy(u.sun.value)
  if(!real)target.y=mix(.462,.354,u.dusk.value)
  return target
}
// Quantise the origin along the light's own two raster axes. A cached
// orthographic map may move tens of metres between updates. Recentring
// it in integral texels avoids a new subpixel phase on every road tree.
export function snapShadow(camera,width,height){
  const px=(camera.right-camera.left)/(width*camera.zoom)
  const py=(camera.top-camera.bottom)/(height*camera.zoom)
  const m=camera.matrixWorldInverse.elements
  camera.translateX(m[12]-Math.round(m[12]/px)*px)
  camera.translateY(m[13]-Math.round(m[13]/py)*py)
  camera.updateMatrixWorld()
}
// Sun maps that roll along with the car (rullo.js). For now in the light game, on real roads.
export const rulla=!!real&&lite
export const common=/*glsl*/`
${leggero}${rulla?'#define RULLO 1\n':''}uniform vec3 sun, keyLight, bounce, mist, eyePos, playerPos, playerDir;
uniform float playerWay;
uniform sampler2DShadow shadeDepth,shadeLast;
uniform mat4 shadeLastVP;
uniform float shadeHistory;
uniform sampler2D fields;
uniform mat4 shadeVP;
uniform vec4 shadeHome,shadeFarHome;
uniform float shadePixel,passId,dusk,clock,rangeShift,under,sight,forest,rainCloud;
uniform sampler2DShadow shadeFar;
uniform mat4 shadeFarVP;
uniform float shadeFarPixel,snowCover,snowfall,shadeSpin,shadeTurn,mistLift;
uniform vec2 shadeRoll,shadeFarRoll; // where the windows of shadeDepth and shadeFar begin in their textures (rullo.js; 0 for a map that stands still)
#ifdef RULLO
uniform vec4 shadeLastHome,shadeStep; // the contact map's home; depth of a metre, metres of a texel: main, wide, contact
uniform vec4 shadeNear;               // from the main window into the contact map: factor, shift, factor along the light (its texels are flatter while the sun is low, rullo.js)
uniform vec3 shadeWide;               // and into the wide one: factor, shift
#endif
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec3 safeNorm(vec3 x){return x*inversesqrt(max(1.e-8,dot(x,x)));}
// What is no number any more (0/0, normalize(0), a power of something below zero), or beyond all numbers, must not leave a program: the resolve took it for
// the brightest there is, and its history kept it and carried it three pixels farther with every frame: white trees. On a Mac a program is compiled with
// fast math (ANGLE, unless it asks isnan()): there isnan(), x!=x, max(x,0.) and clamp() are thrown away or hand the thing on. The bits of a number tell it
// everywhere. (The sign of shadePixel is always 0. The compiler does not know that, so it cannot reason the test away: "fast math has no such numbers".)
// The full game on other machines keeps its short line: D3D11 drops in max() what is no number, and this text stands in each of its programs.
${lite||machine.metal?/*glsl*/`bool guasto(float x){return ((floatBitsToUint(x)|uint(floatBitsToInt(shadePixel)>>31))&0x7f800000u)==0x7f800000u;}
// The most light a surface may send. Foliage and the like set a lower one of their own.
float luceMax=128.;
// A colour as it may stand in the scene; for one that is broken what a dull thing sends in the shade: nobody sees a single dark leaf.
vec3 sano(vec3 c){return guasto(c.r+c.g+c.b)?bounce*.13:clamp(c,vec3(0.),vec3(luceMax));}`:'#define sano(c) max(c,vec3(0.))'}
float sunShaft(vec3 v){float k=max(0.,dot(v,sun));return k*k*k*k;}
// How much of what a surface sends comes straight from the sun: the fine contact
// shadows (graffio.js) may take away that much and no more. The shadow lookup and
// ambientLight() below leave both parts here, and every lit material writes the
// share as alpha 1 to 2 (graffio.js puts sunTag() into it).
uniform float sunTrace;
float sunHere=0.,skyHere=0.;
#ifdef gl_FragDepthEXT
float sunTag(){
  // (farther than 45 m a hand's width is less than a pixel)
  if(sunTrace<.5||passId>.5||gl_FragCoord.w<.022||sunHere<.01)return 1.;
  float s=sunHere*dot(keyLight,vec3(.2126,.7152,.0722)),a=skyHere>0.?skyHere:.9*dot(bounce,vec3(.2126,.7152,.0722));
  return 1.+min(.97,s/(s+a));
}
#endif
// Baked terrain light at world point p (tools/real-light.mjs, 20 m grid):
// x sky visibility, y sun visibility past the shadow maps' reach (ridges up
// to 7 km), z one-bounce from sunlit slopes in view (fraction of keyLight),
// w 1 inside the survey. bent: the unoccluded mean sky direction.
uniform sampler2DArray terrainLightMap; // (a sheet for each of its maps, then the lamps and the car: lumi.js)
uniform vec4 terrainLightRect;
uniform vec2 terrainLightSize;
uniform vec3 sunPick,crownGlow,airAway,airToward;
uniform float lightTiles,dawn,lampGlow;
uniform vec2 lightTile;
uniform vec4 groundMist,mistWood,mistBand,mistCrest[16];
uniform vec2 rainVeil;
${lumiGLSL}
vec3 terrainAt(vec3 p){
  vec2 t=((p.xz-terrainLightRect.xy)/terrainLightRect.z+.5)/terrainLightSize;
  vec2 edge=min(t,1.-t);
  return vec3(clamp(t,.5/terrainLightSize,1.-.5/terrainLightSize),smoothstep(0.,.02,min(edge.x,edge.y)));
}
// The sun over a ridge, from how far the look to it passes above the edge (.5: it grazes it; tools/real-light.mjs).
float soleOltre(vec3 far){return smoothstep(.4375,.5625,dot(far,sunPick));}
vec4 terrainLight(vec3 p,out vec3 bent){
  bent=vec3(0.,1.,0.);
  if(terrainLightRect.w<.5)return vec4(1.,1.,0.,0.);
  vec3 t=terrainAt(p);
  vec3 a=textureLod(terrainLightMap,vec3(t.xy*lightTile,0.),0.).rgb;
  float ridge=soleOltre(textureLod(terrainLightMap,vec3(t.xy*lightTile,1.),0.).rgb);
  float glow=dot(textureLod(terrainLightMap,vec3(t.xy*lightTile,2.),0.).rgb,sunPick);
  vec2 bxz=a.gb*2.-1.;
  bent=mix(vec3(0.,1.,0.),vec3(bxz.x,sqrt(max(0.,1.-dot(bxz,bxz))),bxz.y),t.z);
  return mix(vec4(1.,1.,0.,0.),vec4(a.r,ridge,glow*.25,1.),t.z);
}
vec4 terrainLight(vec3 p){vec3 b;return terrainLight(p,b);}
// The sun past the far ridges alone: one lookup.
float ridgeSun(vec3 p){
  if(terrainLightRect.w<.5)return 1.;
  vec3 t=terrainAt(p);
  return mix(1.,soleOltre(textureLod(terrainLightMap,vec3(t.xy*lightTile,1.),0.).rgb),t.z);
}
// Crowns within ~25 m of p, 0..1: x hardwood, y evergreen; z open water near.
vec3 groveAt(vec3 p){
  if(lightTiles<3.5)return vec3(.55,.2,0.);
  vec3 t=terrainAt(p);
  return mix(vec3(.55,.2,0.),textureLod(terrainLightMap,vec3(t.xy*lightTile,3.),0.).rgb,t.z);
}
// Mapped land cover at a world point (route.js landCover): r canopy, g lawn,
// b open field, a bare rock. Pure wood off the survey and on the fictional
// road.
uniform sampler2D coverMap;
uniform vec4 coverRect;
uniform vec2 coverSize;
vec4 coverAt(vec2 xz){
  if(coverRect.w<.5)return vec4(1.,0.,0.,0.);
  vec2 t=((xz-coverRect.xy)/coverRect.z)/coverSize;
  if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)return vec4(.8,0.,0.,0.);
  return textureLod(coverMap,t,0.);
}
vec3 fogTint(vec3 v){
  if(terrainLightRect.w>.5){
    // Real roads: far air takes the colour of the sky low on that side, so a
    // ridge fades into the sky behind it, gold toward the sun, blue away.
    float a=.5+.5*dot(v,sun),a2=a*a;
    // Under a rain deck the air darkens upward like the cloud behind it, or
    // the wet ridges stand white against a grey sky.
    // (A few degrees over the land the deck has half the light of its foot, and what stands
    // there in the rain takes the light of the cloud right behind it.)
    return (airAway+airToward*(a2*a2*a2+.04*a))*(1.-.516*smoothstep(.12,.6,rainCloud)*(1.-snowCover)*smoothstep(-.01,.14,v.y));
  }
  float k=sunShaft(v);
  // Cheap two-lobe in-scatter: a broad warm Mie glow toward the sun and a
  // cooler, bluer Rayleigh cast in the haze away from it.
  float c=dot(v,sun);
  float away=sat(-c)*(1.-rainCloud);
  float mie=sq(sq(sat(c*.5+.5)))*(1.-rainCloud);
  return mist*(.78+.22*k)*(1.+vec3(-.035,-.012,.05)*away)
    +vec3(.1,.088,.066)*k*(1.-rainCloud)+vec3(.04,.034,.024)*mie*(1.-.6*dusk);
}
// Extinction weights per channel: clear air scatters blue out of a distant
// slope first (Rayleigh, so the ridges go blue and flat), a low sun's long
// path has already lost its blue (dusk goes warm), cloud droplets are grey.
vec3 airWeights(){
  return mix(mix(vec3(.8,.95,1.22),vec3(1.06,1.,.9),dusk),vec3(1.),rainCloud);
}
// Real roads. Clear October air has two parts. The molecules take blue out of
// every kilometre alike; the haze lies in the lowlands and thins with height
// (350 m, from the foot of the road up). So ridges go from dark green to blue
// to pale the farther they are, their feet sooner than their crests, and from
// a summit the view opens. In a valley 3 km take a quarter, twice that at
// sunset; what hangs under the canopy is little, so nothing milky lies over
// trees 100 m off. Rain, wet ground and the morning bring it back.
float hazeMean(float a,float b){
  a=max(a*.002857,-1.2);b=max(b*.002857,-1.2);
  float d=b-a;
  return abs(d)<.03?exp(-.5*(a+b)):(exp(-a)-exp(-b))/d;
}
float mistSum(float y){float h=y-groundMist.x;return h<0.?h:(1.-exp(-groundMist.y*h))/groundMist.y;}
// Strips of stratus the night has left on the slopes: level lenses, long along
// the contour, some ten metres high and soft all round. At their ends they get
// thinner instead of fainter, and no noise finer than sixty metres is read at
// the ground: on a steep slope seen from the side it would run down the fall
// line in streaks. They cling to the woods, so they belong to the slope at p, and
// hang above the eye: never where the car is about to drive. They end below the
// skyline, for the sky behind a crest is clear and its trees would stand white.
// A crown stands out before its slope. The strip that lies at its foot is not in front of the ground one sees behind it, a hundred metres on, and p knows only its own: so
// trees stood white like hoarfrost before a dark wood, in the middle of autumn. A crown takes a share of the strips: little on a shoulder with open air behind, more where
// the slope rises right behind it, less at its tip. Trees stand dark in the white, as they do. (Asked at the ground behind them instead, single trees got bands.)
float strisceQui=1.;
#ifndef LEGGERO
float quotaStrisce(vec3 p,float z){
  if(mistBand.z<=0.||terrainLightRect.w<.5||distance(p,cameraPosition)<=130.)return 1.;
  vec3 t=terrainAt(p);vec2 b=(textureLod(terrainLightMap,vec3(t.xy*lightTile,0.),0.).gb*2.-1.)*t.z,d=p.xz-cameraPosition.xz;float r=max(1.,length(d));
  // (the mean direction of the open sky leans away from a slope by half its angle; what counts is how much steeper than the view the ground rises)
  float sale=-2.*dot(b,d)/(r*sqrt(max(.1,1.-dot(b,b))))-(p.y-cameraPosition.y)/r;
  return mix(.12,.62,smoothstep(.04,.4,sale))*mix(1.15,.6,smoothstep(0.,.7,z));
}
#endif
float mistStrips(vec3 p,float dist){
  vec3 e=p-cameraPosition;
  float az=atan(e.x,e.z)*10.18592+64.;
  int i=int(az)&63,j=(i+1)&63;
  float up=e.y/max(1.,length(e.xz))-mix(mistCrest[i>>2][i&3],mistCrest[j>>2][j&3],fract(az));
  // What veils p is the strip along the last hundred metres of the way to it, not the
  // one at p itself: at the end of a strip a crown stood cotton white, with a sharp
  // outline, before a slope that was dark a few steps behind.
  vec2 o=vec2(0.);
  float lago=smoothstep(.3,.5,groundMist.y),low=0.;
  for(int l=0;l<3;l++){
    vec3 a=p-e*((8.+42.*float(l))/dist);
    vec2 q=a.xz+clock*vec2(.9,.5);
    vec4 n=textureLod(fields,q*.00071,4.),k=textureLod(fields,q*.0019+.4,4.5);
    float s=a.y-mistBand.x-(n.r-.5)*16.-(k.r-.5)*7.;
    // Its foot is torn: shreds some thirty metres long, and over a lake it hangs down
    // to the water in places, thinner there. (Read along the slope and up it alike.)
    vec4 h=textureLod(fields,q*.0052+a.y*vec2(.0083,-.0061),2.5);
    float hang=lago*smoothstep(.5,.64,n.b+.25*(h.g-.5)),foot=1.-smoothstep(-4.,2.,s);
    s+=foot*(12.*(h.r-.5)+6.*(h.b-.5));
    vec2 full=smoothstep(vec2(.4,.45),vec2(.66,.7),n.ba+.4*(k.gb-.5));
    vec2 t=vec2(s,s-mistBand.w)/(mistBand.y*(.12+.98*sqrt(full)));
    t*=mix(vec2(mix(1.05,.3,hang),1.2),vec2(.8),smoothstep(-3.,3.,vec2(s,s-mistBand.w)));
    low+=foot*hang;
    o+=exp(-t*t)*full*.4;
  }
  // (in rain the summits stand in the cloud themselves, and the sky behind them has its colour)
  return mistBand.z*(o.x*(1.-.13*low)+.7*o.y)*smoothstep(130.,420.,dist)*mix(smoothstep(11.,24.,e.y),1.,lago*smoothstep(170.,260.,dist))*(1.-smoothstep(-.055,-.012,up)*(1.-rainCloud))
    *mix(1.,smoothstep(900.,1700.,dist),rainCloud); // (in rain only where the crowns are lost in the slope: nearer they hang in the air itself, pioggia.js, velo)
}
// Long swells on top of the sea of fog, mean 0.
float mistSwell(vec2 q,float lod){
  return .62*textureLod(fields,q*.00013,max(3.,lod-2.)).r+.38*textureLod(fields,q*.00047+.3,max(4.,lod)).g-.5;
}
// Morning mist before what stands at p: its light, and how much it hides. The
// sheet is dense up to its top and gone a few metres above, in banks that drift
// slowly and lie thickest over water; the breath of the woods hangs thin
// between the trunks and never sinks into deeper valleys. Both are exact along
// the ray, so a ridge seen over them stays clear. From a mountain road one
// looks down on a sea of fog: long swells, lit from the side, that break on the
// ridges and melt into one pale sheet toward the horizon.
vec4 mistOver(vec3 p,float dist,vec3 v,float water,float lit){
#ifdef LEGGERO
  // (the light game: a level sheet and the breath of the woods, without swells and strips)
  float y0=cameraPosition.y,dy=p.y-y0;
  float e=abs(dy)<.1?exp(-groundMist.y*max(0.,y0-groundMist.x)):(mistSum(p.y)-mistSum(y0))/dy;
  float a=tanh(clamp((y0-mistWood.x)*mistWood.y,-9.,9.)),b=tanh(clamp((p.y-mistWood.x)*mistWood.y,-9.,9.));
  float thin=abs(dy)<.5?1.-a*a:(b-a)/(dy*mistWood.y),g=.5+.5*dot(v,sun),g2=g*g;
  float tau=groundMist.z*max(0.,dist-14.)*e*.9+mistWood.z*max(0.,dist-22.)*thin;
  return vec4(mist*(1.+.22*rainCloud)+keyLight*lit*(.15+.5*g2*g2),1.-exp(-tau));
#else
  float y0=cameraPosition.y,dy=p.y-y0,rise=0.,relief=0.,far=0.,sea=smoothstep(130.,280.,y0-groundMist.x);
  vec2 w=p.xz;
  if(sea>0.){
    far=clamp((groundMist.x-y0)/min(dy,-1.),0.,1.)*dist;
    w=cameraPosition.xz+v.xz*far;
    float lod=clamp(log2(max(1.,far)*.0014),0.,7.),still=1./(1.+far*far*1.2e-8);
    rise=mistSwell(w,lod);
    float s=(rise-mistSwell(w+normalize(sun.xz)*220.,lod))*7.*still;
    relief=sea*.42*s/sqrt(1.+s*s);
    rise*=80.*sea*still;
  }
  float e=abs(dy)<.1?exp(-groundMist.y*max(0.,y0-rise-groundMist.x)):(mistSum(p.y-rise)-mistSum(y0-rise))/dy;
  w=w*.0125+clock*.004;
  float bank=mix(smoothstep(-.7,.9,sin(w.x+1.7*sin(w.y*.61))+.6*sin(w.y*1.73+1.3*sin(w.x*.83))),.6,sea);
  // (over open water in banks, with clear lanes that mirror the far shore, and
  // drawn off toward it: near by one looks into dark water)
  float rho=e*mix(mix(1.,.35+1.1*bank,groundMist.w),(.06+2.*bank*bank)*mix(.3,1.,smoothstep(25.,190.,dist)),water*(1.-sea));
  float a=tanh(clamp((y0-mistWood.x)*mistWood.y,-9.,9.)),b=tanh(clamp((p.y-mistWood.x)*mistWood.y,-9.,9.));
  float thin=abs(dy)<.5?1.-a*a:(b-a)/(dy*mistWood.y);
  float tau=groundMist.z*max(0.,dist-14.)*rho+mistWood.z*max(0.,dist-22.)*thin;
  if(dist>130.&&mistBand.z>0.&&water>=0.)tau+=mistStrips(p,dist)*strisceQui; // (water < 0: bare sky, no slope they could cling to)
  float g=.5+.5*dot(v,sun),g2=g*g;
  vec3 c=(mist*(1.+.28*relief+.22*rainCloud)+keyLight*lit*(.15+.05*sea+.5*g2*g2)*(1.+relief))*(1.-.15*sea);
  return vec4(mix(c,fogTint(v),sea*(1.-exp(-far*9e-5))),1.-exp(-tau));
#endif
}
vec3 airReal(vec3 col,vec3 p){
  vec3 ray=p-cameraPosition;
  float dist=length(ray);
  vec3 v=ray/max(.001,dist);
  float path=dist-40.*(1.-exp(-dist/40.));
  float wet=max(rainCloud,.55*mistLift);
  // (a few clouds in the sky are no veil over the land: only a closed cover hides what is far)
  float thick=rainVeil.x*min(path,250.)+rainVeil.y*max(path-250.,0.)+forest*mix(.00005+.00007*dusk+.0002*dawn,.0006,wet)*min(path,350.);
  // (a cold front has washed the air: one sees for fifty miles, and a slope across
  // the valley keeps its darks. A quarter of blue lies over 3 km, half over 8.)
  float low=(.00004+.00003*dusk+.00004*dawn)*hazeMean(cameraPosition.y,p.y)*path;
  vec3 haze=1.-exp(-path*(1.-rainCloud)*vec3(5.2e-6,1.2e-5,2.82e-5)-low*vec3(.92,1.,1.1)-thick*mix(vec3(.84,.96,1.16),vec3(1.),rainCloud));
  vec3 tint=fogTint(v);
  // (a faint veil where the tree cards hand over to the painted forest)
  float falloff=smoothstep(.64,1.,dist/sight)*(1.-smoothstep(1.4,3.,dist/sight))*.12;
  vec3 c=mix(col,tint,haze+falloff*(1.-haze)*.56);
  float below=max(0.,.5*(cameraPosition.y-p.y)-8.+4.*mistLift);
  float layer=1.-exp(-below/mix(40.,26.,mistLift));
  float valley=(1.-exp(-dist*.00062*(1.+1.6*mistLift)*layer))*smoothstep(80.,300.,dist)*(1.-.5*rainCloud)*max(mistLift,rainCloud);
  // (it lies in the hollows close by, and the land beyond stands clear, as after any rain)
  valley*=1.-.8*smoothstep(1200.,4000.,dist)*(1.-rainCloud);
  c=mix(c,tint,valley*.62);
  if(groundMist.z>0.){
    vec4 m=mistOver(p,dist,v,groveAt(p).z,mix(.35,1.,ridgeSun(p)));
    c=mix(c,m.rgb,m.a);
  }
  return sano(c);
}
vec3 aerial(vec3 col,vec3 p){
  if(terrainLightRect.w>.5)return airReal(col,p);
  vec3 ray=p-cameraPosition;
  float dist=length(ray);
  // Clear October air: visibility ~30 km (extinction ~1.3e-4/m), so ridges
  // 10 km off keep their relief under a light blue veil; dusk air is hazier.
  float thick=.00026*mix(.5,1.6,max(dusk,rainCloud))+rainCloud*.00581;
  // Depth-dependent: the first ~40 m of air add almost nothing (the shafts
  // pass owns the near veil), so trees 30-150 m off keep their colour.
  float path=dist-40.*(1.-exp(-dist/40.));
  // The damp air under the canopy thickens only the first few hundred
  // metres; a far shore seen across open water keeps its relief and colour.
  vec3 haze=1.-exp(-(path*thick+forest*.00135*min(path,350.))*airWeights());
  // Valley mist: a layer that thickens with depth below the eye, so it pools
  // in the hollows seen from the road and never veils the road itself.
  // Midpoint estimate of the mean density along the ray. Wet ground after
  // rain breathes a denser, lower bank.
  float below=max(0.,.5*(cameraPosition.y-p.y)-8.+4.*mistLift);
  float layer=1.-exp(-below/mix(40.,26.,mistLift));
  float valley=(1.-exp(-dist*.00062*(1.+1.6*mistLift)*layer))*smoothstep(80.,300.,dist)*(1.-.5*rainCloud);
  vec3 v=ray/max(.001,dist);
  // The fictional road hides its draw distance in fog; a real route hands
  // over to the surveyed skyline (real-far.js), which must keep its relief.
  float falloff=smoothstep(.64,1.,dist/sight)*(terrainLightRect.w>.5?.12:1.);
  vec3 c=mix(col,fogTint(v),haze+falloff*(1.-haze)*.56);
  // Every lit surface ends here: never hand a negative or NaN radiance to
  // the half-float target.
  return sano(mix(c,mist*vec3(.97,.985,1.02)+keyLight*.05*sunShaft(v),valley*.62));
}
// Cheap global illumination: the open sky dome from above, plus warm light
// re-emitted by the sunlit autumn canopy (orange/yellow colour bleed onto
// road, trunks and car) and by the sunlit ground from the sides and below.
// Real roads: the crowns around the spot close part of the sky, and the
// hardwoods among them hand on gold light instead, if the sun stands on them.
// So a road under maples is warm and clear, a hemlock hollow dark, and only
// open ground takes the blue of the sky.
// What leaves, litter and slopes throw back is a mixture of many colours, and half of
// it has met a second surface before it arrives: strong enough to lift a shade, too
// pale to paint grey granite olive.
vec3 paler(vec3 c){return mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.5);}
#ifdef LEGGERO
// How far a point is off the ground, 0 up to a metre and a half, 1 from five on (trunks and limbs say so): the contact map ends there, and what hangs in the next four metres
// above such a point is in the main map alone. Without this the bough of a neighbour left the trunk in full sun, until the car had gone by.
float shadeAloft=0.;
// 1 on trunks and limbs. In the sun maps a tree is a painted card, and it stands right through the middle of its own stem: where the light goes along the stem's side the rows of texels lay
// on it as rungs, a hand apart, up the whole trunk (ny23a 5700, 60 m off). So a stem asks from half a metre before itself on. (What its own crown takes, it knows by itself: nelFolto().
// The boughs of the neighbours hang farther off and keep their shadows on it.)
float shadeStem=0.;
vec2 foltoQui=vec2(1.); // what the tree's own leaves leave of the sun (x) and of the sky (y): its trunk and limbs set it before they ask (nelFolto(), fronda.js)
#endif
vec3 groveLight(vec3 n,vec3 p){
  float open=1.-rainCloud;
  vec3 bent;
  vec4 tl=terrainLight(p,bent);
  vec3 g=groveAt(p);
#if defined(RULLO)&&!defined(attribute)
  // (What stands upright has only the half of the wood before it that it looks at: a trunk by the road is light on the side of the road and dark on the other.)
  float upright=smoothstep(.15,.6,dot(n.xz,n.xz));
  if(upright>0.)g.xy=clamp(g.xy+1.7*upright*(groveAt(p+vec3(n.x,0.,n.z)*14.).xy-g.xy),0.,1.);
#endif
  float roof=sat(g.x+g.y);
  // The survey counts crowns in squares of 20 m: a road between two walls of trees
  // has a fifth of them over it, but sees only half of the sky; twenty steps into the
  // wood a quarter is left. That is what makes the shade deep. (Under a cloud deck
  // the light is even, and bare crowns in winter hide little.)
  float shut=(1.-exp(-4.*(g.x*(1.-.7*snowCover)+g.y*(1.-.5*snowCover))))*open,leafy=mix(g.x,1.-exp(-4.*g.x),open);
  vec3 sky=bounce*(.93+.3*n.y+.05*n.x)*mix(1.06-.56*roof,1.04-.8*shut,open);
  // (Where the mountain itself stands before the sun, nothing but the sky gives light, and
  // on a clear day that is a wide blue dome: asphalt and rock stay readable there.)
  sky*=tl.x*tl.x*mix(1.,sat(.6+.6*dot(n,bent)),1.-tl.x)*mix(mix(vec3(.94,.99,1.07),vec3(1.12,1.22,1.36),open),vec3(1.),tl.y);
  // What sky does come through has crossed gold leaves on the way.
  // (Snow: bare crowns, white floor and slopes: nothing is gold any more.)
  sky*=mix(vec3(1.),mix(vec3(1.09,1.01,.8),vec3(1.03,1.,.93),open),sat(g.x*1.25)*(1.-snowCover));
  // A low sun leaves a bright gold band over its own horizon and deep blue
  // opposite. Where no sunbeam comes, that still gives everything a warm
  // side and a cool one, and the road in between the blue of the sky above it.
  float low=(1.-smoothstep(.1,.42,sun.y))*open;
  sky*=mix(vec3(1.),mix(vec3(.7,.9,1.2),vec3(1.2,1.04,.88),.5+.5*dot(n,normalize(vec3(sun.x,.12,sun.z)))),low);
  // (Dim, but the eye still reads road, verge and rock there: more sky, and no bluer than before.)
  sky*=1.+low*vec3(.8,.57,.38);
  // From across the road and from the litter on the floor, least from above. (Under
  // a closed deck, without sunlit crowns, from above.)
  vec3 leaf=(paler(crownGlow)*mix(.18+.2*low,1.,tl.y)+bounce*mix(vec3(.2,.19,.05),vec3(.18,.19,.2),snowCover))*leafy*mix(.74+.26*n.y,.6-.3*n.y,open);
  vec3 needle=bounce*vec3(.05,.065,.05)*g.y;
  vec3 ground=keyLight*mix(vec3(.058,.053,.042),vec3(.056,.066,.09),snowCover)*(.55-.45*n.y)*mix(.4,1.,tl.y)*(1.-.5*roof);
  vec3 slope=keyLight*mix(vec3(.575,.455,.315),vec3(.38,.43,.54),snowCover)*tl.z*open;
#ifdef LEGGERO
  return (sky+leaf+needle+ground+slope)*(foltoQui.y*piede(p,n.y))+lampLight(p,n)+beamLight(p,n)*lampGlow;
#else
  return (sky+leaf+needle+ground+slope)*piede(p,n.y)+lampLight(p,n)+beamLight(p,n)*lampGlow;
#endif
}
vec3 ambientLight(vec3 n,vec3 p){
  if(terrainLightRect.w>.5){
    vec3 g=groveLight(n,p);
    if(skyHere<=0.)skyHere=dot(g,vec3(.2126,.7152,.0722));
    return g;
  }
  float open=1.-rainCloud;
  float side=1.-abs(n.y),down=sat(-n.y);
  // Open ground sees more of the sky dome than the floor under a canopy;
  // the canopy instead returns warm light from its sunlit leaves.
  // Under a canopy the open sky is mostly occluded: less cool sky fill,
  // more warm light transmitted and bounced by the leaves.
  vec3 sky=bounce*(.905+.33*n.y+.055*n.x)*(1.1-.32*forest);
  vec3 leaf=keyLight*vec3(.29,.17,.05)*forest*(.62+.38*side+.24*down)*open*(1.-.3*dusk);
  vec3 ground=keyLight*vec3(.062,.05,.033)*(.55-.45*n.y)*open*(1.-.45*dusk);
  return (sky+leaf+ground)*mix(1.,.452,under);
}
// Contact-hardening sun shadow (PCSS-like) for the finest atlases. A
// comparison sampler cannot return raw depth, so the blocker search compares
// the same taps at the receiver depth and 1.5 / 6 / 18 m nearer the sun to
// bin the occluder distance: contact, a car or rail, the understorey, the
// canopy and the crowns above it. The filter radius then follows the solar
// disc: crisp leaf dapple at contact, soft pools under a tall canopy.
// Leaf canopies set this before surfaceLight: their own dapple and the
// temporal resolve hide the contact hardening, so they take the 4-tap filter.
bool shadeLite=false;
// Which points the two sun maps serve goes with the car, not with the maps: a rounded
// box about a place 27 m ahead of it (135 m for the far one), xy its middle and zw one
// over its half sides, in the map's own measure (renderer.js). When the share of a
// point hung on the edge of the map itself, every new map moved that edge by 20 m, and
// a hundred spots of light jumped at once.
float atHome(vec2 s,vec4 home){vec2 q=(s-home.xy)*home.zw;q*=q;
#ifdef LEGGERO
  return 1.-smoothstep(.62,1.,sqrt(length(q))); // (over a third of its range: nobody sees one map take over from the other)
#else
  return 1.-smoothstep(${real?'.66':'.76'},1.,sqrt(length(q)));
#endif
}
// How the surface under the next lookup leans against the light: the depth it gains
// for a step in the atlas. The filter then lies flat on a slope instead of
// floating a hand's width above it, and what stands on the ground shades it from
// the first centimetres on. Zero (for callers who do not say): the old flat filter.
vec2 shadeLean=vec2(0.);
// The maps hold the crowns in the mean lean of the wind. What they do besides moves the
// light under them: xy the gust that bends them all, z the limbs, patch by patch. In
// steps of the atlas, for softCoverage.
uniform vec4 shadeWind;
vec2 shadeSway=vec2(0.);
void swayAt(vec3 p){
  vec2 a=p.xz*1.1,q=shadeWind.xy+shadeWind.z*vec2(sin(clock*5.1+a.x+1.7*sin(a.y*.7)),sin(clock*6.3+a.y+2.1*sin(a.x*.6)));
  shadeSway=-.5*(shadeVP*vec4(q.x,0.,q.y,0.)).xy;
}
#ifdef RULLO
vec3 shadeFace=vec3(0.),shadeRise=vec3(0.); // which way the surface looks; how much it falls a metre farther across the rays (level ground does not), and whether that is too steep for texels, 0..1
float shadeHang=0.; // a slope that rises away from the sun: the share of a tree's height that it takes off its shadow, 0..1
#endif
void leanOn(vec3 n){
#ifdef RULLO
  shadeFace=n*inversesqrt(max(1.e-6,dot(n,n)));
  vec3 a=vec3(sun.z,0.,-sun.x)*inversesqrt(max(1.e-4,1.-sun.y*sun.y)),b=cross(sun,a);
  float e=sun.y/max(.06,dot(shadeFace,sun));
  shadeRise.xy=vec2(e*dot(shadeFace,a),e*dot(shadeFace,b)-b.y);
  shadeRise.z=smoothstep(.9,3.,max(abs(shadeRise.x),abs(shadeRise.y)));
  shadeHang=sat(-shadeRise.y*b.y)*smoothstep(.1,.35,shadeFace.y);
#elif !defined(LIEVE)
  vec3 a=vec3(shadeVP[0][0],shadeVP[1][0],shadeVP[2][0]),b=vec3(shadeVP[0][1],shadeVP[1][1],shadeVP[2][1]),c=vec3(shadeVP[0][2],shadeVP[1][2],shadeVP[2][2]);
  // (What the light only grazes, or does not reach at all, has no such plane any more:
  // on snow, which glows a little round the edge, the filter then drew stripes.)
  float up=dot(n,sun)*inversesqrt(max(1e-6,dot(n,n)));
  shadeLean=vec2(dot(n,a)/dot(a,a),dot(n,b)/dot(b,b))*length(c)/(length(n)*max(.16,up))*smoothstep(0.,.12,up);
#endif
}
// The map draws every edge at least two texels wide, however near its caster stands.
// Where the sun's own half shadow is narrower (a centimetre for each metre of
// distance) the ramp is made as steep as that. The pivot lies above the middle, so
// a twig thinner than a texel keeps its line.
float crisp(float lit,float wide,float want){
  float k=clamp(wide/max(want,.2),1.,3.2);
  return sat((lit-.57)*k+.57);
}
// The point staticShadow() is about.
vec3 shadeAt=vec3(0.);
float softCoverage(sampler2DShadow atlas,vec3 s){
  const float range=299.;
  vec2 t=vec2(shadePixel,shadePixel*1.6);
  // (one depth for a whole texel: on what lies flat under a low sun its far half would
  // stand in the shade of the near one, fine stripes across the cap of a wall)
  s.z-=.5*dot(abs(shadeLean),t);
  // Rotation noise. The phase moves every frame and every still sample, so the
  // temporal resolve integrates the disc instead of freezing one noise pattern.
  // It changes from pixel to pixel: a pattern in atlas texels was 30 pixels wide
  // close to the camera, the resolve found one value all round a pixel, and the
  // sun flecks on the road fell into chequers. (Vertex shaders have no pixels.)
#ifdef gl_FragDepthEXT
  vec2 grain=gl_FragCoord.xy;
#else
  vec2 grain=floor(s.xy/shadePixel*vec2(1.,.625)*.5);
#endif
  float luck=fract(52.9829*fract(dot(grain,vec2(.06711056,.00583715)))+shadeTurn+shadeSpin),spin=6.2832*luck;
  mat2 R=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
  float a=0.,b=0.,c=0.,e=0.;
  for(int i=0;i<5;i++){
    float k=float(i);
    // (the first one in the middle: a post five centimetres wide fell between five on a ring)
    vec2 o=R*vec2(cos(k*2.39996),sin(k*2.39996))*sqrt(k/4.6)*11.*t;
    float z=s.z+dot(o,shadeLean);
    a+=texture(atlas,vec3(s.xy+o,z));
    b+=texture(atlas,vec3(s.xy+o,z-1.5/range));
    c+=texture(atlas,vec3(s.xy+o,z-6./range));
    e+=texture(atlas,vec3(s.xy+o,z-18./range));
  }
  float blocked=5.-a;
  if(blocked<.02)return 1.;
  float dist=((b-a)*.9+(c-b)*3.6+(e-c)*11.+(5.-e)*27.)/blocked;
  // The sun's own radius, 0.27 degrees: every gap in the crowns projects
  // a soft solar disc that grows with its height above the road.
  float disc=dist*.0047/(110.*shadePixel),r=clamp(disc+.4,.8,17.);
  // (nothing stirs at the foot of a trunk, everything ten metres up)
  vec2 sway=shadeSway*smoothstep(3.,11.,dist);
  s+=vec3(sway,dot(sway,shadeLean));
  float sum=0.,all=0.,size=0.;
  // What stands close has a smooth half shadow. Of a crown farther off every small gap
  // throws a round picture of the sun, as wide as the crown is far; a low sun stretches it
  // along the road. They lie over each other in clusters, some sharp, some soft. A mean over
  // the disc round every pixel gave smooth balls of light instead, like lamps. So the crown
  // is asked at points that stand still in the world, one gap each, and its answer holds
  // for the whole picture this gap throws. (Two sizes, by chance from pixel to pixel; and
  // which of the two ways, between five and ten metres and far down the road.)
  bool gaps=false;
  vec2 cell=vec2(0.),f=vec2(0.),per=vec2(0.);
#ifdef gl_FragDepthEXT
  // (a wood must stand there: the straight shadow of a roof, a pole or a wire has no gaps)
  vec3 wood=groveAt(shadeAt+sun*dist);
  gaps=dist>5.+5.*luck&&gl_FragCoord.w*80.>1.+luck&&blocked>1.&&wood.x+wood.y>.12;
  if(gaps){
    vec3 e=vec3(shadeVP[0][0],shadeVP[1][0],shadeVP[2][0]),u=vec3(shadeVP[0][1],shadeVP[1][1],shadeVP[2][1]);
    vec2 l=vec2(length(e),length(u));
    size=.0052*exp2(floor(log2(clamp(dist,6.,44.))+luck-.5));per=.5*l;
    vec2 q=(vec2(dot(shadeAt,e),dot(shadeAt,u))/l+sway/per)/size;
    cell=floor(q);f=q-cell-.5;
  }
#endif
  for(int i=0;i<9;i++){
    float k=float(i),w=1.;
    vec2 o=R*vec2(cos(k*2.39996+1.2),sin(k*2.39996+1.2))*sqrt((k+.5)/9.)*r*t;
    if(gaps){
      vec2 g=vec2(float(i%3),float(i/3))-1.;
      vec3 h=fract(vec3((cell+g).xyx)*vec3(.1031,.103,.0973));h+=dot(h,h.yxz+33.33);h=fract((h.xxy+h.yzz)*h.zyx);
      g+=(h.xy-.5)*.9-f;
      w=(.3+.7*h.z)*(1.-smoothstep(.5-.65*h.x*h.x,1.05,length(g)));
      o=g*size*per;
    }
    sum+=w*texture(atlas,vec3(s.xy+o,s.z+dot(o,shadeLean)));all+=w;
  }
  if(gaps)return (sum+.004*a)/(all+.02);
#ifdef gl_FragDepthEXT
  disc+=.03/max(.001,gl_FragCoord.w); // (no finer than a pixel, or far edges would crawl)
#endif
  return crisp(sum/9.,r+.6,disc+.2);
}
// One read of a shadow map at its full size. In a vertex program (three.js defines the word attribute there) with texture(), which means the same: the
// browser turns textureLod() into an instruction that Windows knows in fragment programs only, the driver refuses the program and the picture is lost.
#ifdef attribute
#define SOLO(map,s) texture(map,s)
#else
#define SOLO(map,s) textureLod(map,s,0.)
#endif
float coverageAt(sampler2DShadow atlas,vec3 s){
#ifdef LIEVE
  // (the light game: one read, which the card filters itself. Only in short programs, warmup.js sets it: without the
  // loops below, Microsoft's compiler unrolls everything around them in the long ones until its stack runs over,
  // and that ends the browser's graphics process.)
  float g=max(abs(s.x-.5),abs(s.y-.5));
  return g>.5||s.z<0.||s.z>=1.?1.:mix(SOLO(atlas,s),1.,smoothstep(.47,.5,g));
#else
  float g=max(abs(s.x-.5),abs(s.y-.5));
  if(g>.50||s.z<0.||s.z>=1.)return 1.;
  // The car's own mirrors (pass 1.25) show the road large, so the sun through
  // the crowns keeps its soft edge there: one disc of 11 cm, without noise.
  if(abs(passId-1.25)<.1){
    float lit=0.;
    for(int i=0;i<8;i++){float k=float(i);lit+=texture(atlas,s+vec3(vec2(cos(k*2.4),1.6*sin(k*2.4))*sqrt((k+.5)/8.)*.001,0.));}
    return mix(lit*.125,1.,smoothstep(.47,.5,g));
  }
  if(passId>.5)return texture(atlas,s);
  if(shadePixel<.00022&&!shadeLite)return mix(softCoverage(atlas,s),1.,smoothstep(.47,.50,g));
  vec2 t=vec2(shadePixel,shadePixel*1.6);
  s.z-=.5*dot(abs(shadeLean),t);
  vec2 o=vec2(.749,.36);
  // Four hardware-filtered comparison taps at the corners of a rotated grid.
  float lx=dot(o*t,shadeLean),ly=dot(vec2(-o.y,o.x)*t,shadeLean);
  float a=texture(atlas,s+vec3(o*t,lx));
  a+=texture(atlas,s-vec3(o*t,lx));
  if(shadePixel>.000635)return mix(shadeLite?a*.5:crisp(a*.5,1.7,1.),1.,smoothstep(.47,.50,g));
  a+=texture(atlas,s+vec3(vec2(-o.y,o.x)*t,ly));
  a+=texture(atlas,s-vec3(vec2(-o.y,o.x)*t,ly));
  a*=.25;
  // One more look, three metres nearer the sun: open there means the caster is close
  // and its edge sharp, else it is a crown and keeps its soft one.
  if(!shadeLite&&a>.02&&a<.98)a=crisp(a,2.2,mix(1.6,.8,texture(atlas,vec3(s.xy,s.z-3./299.))));
  return mix(a,1.,smoothstep(.47,.50,g));
#endif
}
// The far map's texels are ~20 cm. Lift the receiver toward the light by a
// few texels; the offset is invisible at the distances this map serves.
float woodShade(vec3 p);
float shadeOltre=0.; // metres towards the sun from which on the far map is asked, oltre()
float farShadow(vec3 p){
#ifdef RULLO
  vec3 s=(shadeVP*vec4(p,1.)).xyz*.5+.5;
  return SOLO(shadeFar,vec3(s.xy*shadeWide.x+shadeWide.yz,s.z-shadeStep.x*.4));
#elif defined(LIEVE)
  vec3 s=(shadeFarVP*vec4(p+sun*.42,1.)).xyz*.5+.5;
  float g=max(abs(s.x-.5),abs(s.y-.5));
  g=g>.5||s.z<0.||s.z>=1.?1.:1.-(1.-smoothstep(.45,.5,g))*atHome(s.xy,shadeFarHome);
  // (beyond it the mean shade of the wood, as before)
  return mix(g<1.?SOLO(shadeFar,s):1.,g>0.&&!shadeLite?woodShade(p):1.,g);
#else
  vec3 s=(shadeFarVP*vec4(p+sun*.42,1.)).xyz*.5+.5;
  float g=max(abs(s.x-.5),abs(s.y-.5));
  if(g>.5||s.z<0.||s.z>=1.)return 1.;
  // (Nothing but the map here: with woodShade() for what lies beyond it in every place that asks, Microsoft's compiler took 137 s for the game instead of 35.)
  g=1.-(1.-smoothstep(.47,.5,g))*atHome(s.xy,shadeFarHome);
  if(g>=1.)return 1.;
  s.xy+=shadeFarRoll;
  if(passId>.5)return mix(texture(shadeFar,s),1.,g);
  vec2 t=vec2(shadeFarPixel,shadeFarPixel*1.6)*.8,o=vec2(.749,.36);
#ifdef gl_FragDepthEXT
  // (what stands so far off throws no edges: the sun makes them more than half a metre wide. The turn changes from picture to picture, as in softCoverage().)
  if(shadeOltre>0.){float spin=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+shadeTurn+shadeSpin);o=vec2(cos(spin),sin(spin));t=max(t,vec2(2.7e-6,4.3e-6)*shadeOltre);}
#endif
  float a=texture(shadeFar,s+vec3(t*o,0.))+texture(shadeFar,s-vec3(t*o,0.))+
          texture(shadeFar,s+vec3(t*vec2(-o.y,o.x),0.))+texture(shadeFar,s-vec3(t*vec2(-o.y,o.x),0.));
  return mix(a*.25,1.,g);
#endif
}
// The fine map of the full game holds what stands within 142 m towards the sun, no more (renderer.js, shadow()). Under a low sun a wood on the ridge throws its
// shadow much farther, and the road under it lay in full light. So the long map is asked besides, for what stands beyond the fine one; and where the fine one
// gives way sideways, the long one takes over all of it. sunlit: the fine map's answer, already with its share w. z: the depth of the point there.
float oltre(float sunlit,float w,float z,vec3 p){
  if(shadeFarPixel<=0.)return w<1.?sunlit+(1.-w)*((shadeLite?1.:woodShade(p))-1.):sunlit;
${real?/*glsl*/`  shadeOltre=max(0.,299.*z-22.)*max(0.,2.*w-1.);
  float far=farShadow(p+sun*shadeOltre),near=1.+(sunlit-1.)*min(2.,1./max(w,.01));shadeOltre=0.;
  return mix(min(near,far),near*far,sat(2.*w-1.)); // (at the seam both maps show the same trees)`:'  return w<1.?sunlit+(1.-w)*(farShadow(p)-1.):sunlit;'}
}
`+(true?nubiShade:/*glsl*/`
// Cumulus shadows: the cloud layer itself, looked up along the sun ray at
// mid-height, so shadow pools match the clouds in the sky and drift with
// them. Overcast already dims keyLight.
uniform sampler2D nubi;
uniform vec4 cloudShape,cloudWind;
float cloudShade(vec3 p){
  float fair=(1.-cloudShape.w)*(1.-under)*(1.-.5*dusk);
  if(fair<.01||cloudShape.x<.01)return 1.;
  float hb=max(cloudShape.y,eyePos.y+300.)+cloudShape.z*.25;
  vec2 w=p.xz+sun.xz/max(sun.y,.05)*(hb-p.y)+cloudWind.xy;
  float n=texture(nubi,w*(1./12288.)).r;
  // Same weather map as the sky (cloudField): no pools under blue lanes.
  float wm=smoothstep(.2,.8,texture(nubi,w*vec2(1./98304.,1./30720.)+vec2(.19,.63)).a);
  float cov=cloudShape.x*mix(1.,.12+1.1*wm,1.-cloudShape.w);
  float den=sat((n-1.+cov-.03)/max(.05,cov)*4.);
  return 1.-.8*fair*(1.-exp(-den*12.));
}
`)+/*glsl*/`
// How much of a point the near map covers; coverageAt fades to 1 by the rest.
float nearShare(vec3 s){
  float g=max(abs(s.x-.5),abs(s.y-.5));
  return g>.5||s.z<0.||s.z>=1.?0.:1.-smoothstep(.47,.5,g);
}
// Only the best presets draw a far map. Without one everything seventy metres off lay
// in full sun, a pale road between two walls of trees: there the crowns that stand
// toward the sun take their mean share. (Crowns themselves, shadeLite, stay lit.)
float woodShade(vec3 p){
  if(terrainLightRect.w<.5)return 1.;
  vec3 g=groveAt(p+vec3(sun.x,0.,sun.z)*(16.*inversesqrt(max(1e-3,dot(sun.xz,sun.xz)))));
  return .16+.84*exp(-2.1*(g.x*(1.-.55*snowCover)+1.15*g.y));
}
#ifdef LEGGERO
#ifndef attribute
// The sun inside a crown (fronda.js). via: metres of its own leaves between the point and the sun, fitto: what a metre of them takes away. x: the sun that
// arrives. Nearly all of it at the sunny skin; farther in only what falls through the gaps, which are the same along a whole ray and close on the way, always
// as many as the mean asks for; where they get too small to see, the mean itself. y: the light that goes round between the leaves. No map in it: nothing can pop.
vec2 nelFolto(vec3 p,float via,float fitto){
  float x=clamp(fitto*via,0.,9.),lod=log2(max(1.,80.*length(fwidth(p))));
  vec3 r=vec3(-sun.z,0.,sun.x)*inversesqrt(max(1.e-4,1.-sun.y*sun.y));
  vec4 n=textureLod(fields,mat2(.829,-.559,.559,.829)*vec2(dot(p,r),dot(p,cross(r,sun)))*.078,lod);
  float gap=.5+.068*log(max(1.e-3,exp(x)-1.));
  return vec2(mix(smoothstep(gap-.05,gap+.05,.6*n.b+.4*n.g),exp(-x),smoothstep(3.5,6.,lod)),.28+.72*exp(-.6*x));
}
#endif
#endif
#ifdef RULLO
// The sun maps alone, 0 to 1. One read, two where maps change over or near the car: each level dissolves into the next over the last
// third of its reach, by distance. Near the car the contact map draws what stands less than four metres over the ground, and the main
// map is asked from there on upward; where that ends the main one takes over the rest again before the contact map lets go.
// (Four metres of the tree that stands there. On a slope that rises towards the light's way the crown of the tree below is much nearer to the ground than that:
// there the main map is asked from lower on, or the slopes beside the road had no shade of their woods until the car had left them behind.)
bool shadeCrown=false;
#define RAGGIO .6 // half the width of the soft reads in the main map, texels: an edge of a quarter of a metre (with 1 small spots ran together, Cinematic has them single)
#if defined(RICCO)&&!defined(attribute)&&!defined(LITE)&&!defined(UNA) // (LITE, the car's paint in this game, and what carries UNA always ask with one read, shadeLite: they do without the rest, which Apple's compiler would write out wherever they ask)
// The sun is half a degree wide. What hangs six metres and more above the road, fifteen to forty along the ray, throws no edge narrower than a foot: patches of light run out softly, along the
// sun twice as far as across it (the map lies across the rays), and a gap smaller than the disc is a dim round spot. Drawn with one read or sharpened again they were hard islands with bulging
// rims, like the spots of a cow. So seven reads for all that hangs so high, six in a ring and the middle, which come nearest to a disc (four in the corners made every small gap a square).
//   c: the place in the map, su: from this much depth above it on a thing counts as high, wide: half the ring's width in texels, texel: their size
// What hangs lower stays as sharp as one read shows it: rails, posts, the feet of trunks. In the middle it cannot be told from the high things once these cover the place: then it is asked at
// the brightest of the seven. (Without that a car at the edge of a roof's shade had a bright line through its own.)
// (anello: the mean of the seven, the brightest, and which way that lies; no way at all if the middle itself is bright. d: where the ring begins. All reads are written out: in a loop
// a chip waits for each of them before it asks for the next, which took twice the time.)
vec4 anello(sampler2DShadow m,vec3 h,vec2 t,vec2 k,vec2 d){
  vec2 e=.5*d+.866*vec2(-d.y,d.x),f=e-d,q=vec2(0.);vec3 A=vec3(d*t,dot(d,k)),B=vec3(e*t,dot(e,k)),C=B-A;
  float o=SOLO(m,h),v=o,x=SOLO(m,h+C),y=SOLO(m,h-C);vec4 a=vec4(SOLO(m,h+A),SOLO(m,h-A),SOLO(m,h+B),SOLO(m,h-B));
  if(o<.5){
    if(a.x>v){v=a.x;q=d;}if(a.y>v){v=a.y;q=-d;}if(a.z>v){v=a.z;q=e;}if(a.w>v){v=a.w;q=-e;}if(x>v){v=x;q=f;}if(y>v){v=y;q=-f;}
  }
  return vec4((o+x+y+dot(a,vec4(1.)))/7.,v,q);
}
#endif
float mappe(vec3 p){
  vec3 s=(shadeVP*vec4(p,1.)).xyz*.5+.5,o=mat3(shadeVP)*shadeFace*.5;
  float home=atHome(s.xy,shadeHome),close=atHome(s.xy,shadeLastHome)*float(!shadeCrown),lit=1.,stem=shadeStem*(.5*sun.y+.7*shadeStep.y)*inversesqrt(max(.05,1.-sun.y*sun.y));
#if defined(RICCO)&&!defined(attribute)&&!defined(LITE)&&!defined(UNA)
  float una=float(!shadeLite)*step(passId,1.5); // (0: one read is enough, for leaves and in what mirrors. And no a ? b : c with a read in it: the translator writes that out at length.)
#endif
  if(home>0.){
    vec3 m=s+o*shadeStep.y*(1.3+1.5*shadeRise.z);
    float up=.05+stem+max(.35,4.*(1.-shadeHang))*sat(2.*close-1.)*(1.-shadeAloft);
    vec3 c=vec3(m.xy+shadeRoll,m.z-shadeStep.x*up);
#if defined(RICCO)&&!defined(attribute)&&!defined(LITE)&&!defined(UNA)
    // The sun through layers: at the place where one lets most through the next nearer one is asked, and none any more where one leaves nothing. (Without that a car at the edge of a roof's
    // shade had a bright line through its own.)
    // Under a low sun a wood throws its shadow from a hundred metres off and more. From there the sun's disc makes every edge half a metre wide, and no single leaf shows any more: what
    // stands farther than 140 m, as in the full game, oltre(). (From 90 m on, the streaks of the nearer trees ran together to one grey. The ring is turned from pixel to pixel and from picture to
    // picture: standing still it drew a far pole seven times, side by side.)
    float basso=una*(1.-smoothstep(.24,.3,sun.y)),ritto=1.-smoothstep(.3,.6,abs(shadeFace.y)),soft=una*sat(gl_FragCoord.w*120.*(1.+ritto)-2.)*(1.-shadeRise.z)*(1.-shadeStem);
    vec4 r=vec4(1.,1.,0.,0.),q=r;
    if(basso>0.){
      vec2 k=.3*shadePixel/shadeStep.y*vec2(1.,1.6);float spin=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+shadeTurn+shadeSpin);
      r=mix(r,anello(shadeDepth,vec3(c.xy,m.z-shadeStep.x*140.*sun.y),k,vec2(0.),vec2(cos(spin),sin(spin))),basso);c.xy+=r.zw*k;
    }
    lit=0.;
    if(r.x>.004){
      // What hangs high: soft patches on road and shoulder, all of it to 40 m, nothing from 60 m on. (An upright wall beyond the fine map: there every edge is soft, also that of its own eaves,
      // and twice as far. With one read their shadows hung in teeth, a hand high.)
      if(soft>0.){
        vec2 k=RAGGIO*shadeRise.xy*shadeStep.x*shadeStep.y,w=vec2(RAGGIO*shadePixel);
        q=mix(q,anello(shadeDepth,vec3(c.xy,c.z-shadeStep.x*max(0.,mix(6.5,.4,ritto*(1.-sat(2.*close)))-up)),w,k,vec2(1.,0.)),soft);c+=vec3(q.zw*w,dot(q.zw,k));
      }
      lit=r.x*min(1.,q.x*min(1.,SOLO(shadeDepth,c)/max(q.y,.01))/max(r.y,.01));
    }
#else
    lit=SOLO(shadeDepth,c);
#endif
  }
  if(home<1.){
    vec3 m=s+o*shadeStep.z*1.1;
    float wide=atHome(s.xy,shadeFarHome),far=1.;
    if(wide<1.)if(!shadeLite)far=woodShade(p);
    if(wide>0.)far=mix(far,SOLO(shadeFar,vec3(m.xy*shadeWide.x+shadeWide.yz,m.z-shadeStep.x*.3)),wide);
    lit=mix(far,lit,home);
  }
  if(close>0.){
    // (a wall is higher by so much from one texel to the next; what stands on level ground keeps its shadow at its foot)
    vec2 grain=shadeStep.w*vec2(1.,shadeNear.x/max(1.e-4,shadeNear.w));
    float off=shadeStep.w*(.6+2.2*shadeRise.z),room=.012+min(3.*shadeStep.w,dot(abs(shadeRise.xy),grain));
    vec3 c=vec3((s.xy+o.xy*off)*shadeNear.xw+shadeNear.yz,s.z+o.z*off-shadeStep.x*room);
#if defined(RICCO)&&!defined(attribute)&&!defined(LITE)&&!defined(UNA)
    // (Four places on a turned square, a texel from the point, for all that stands in the fine map: with one read the texels stood along every slanting edge of house, pole and car as saw teeth.)
    float soft=una*sat(gl_FragCoord.w*120.-2.)*(1.-shadeRise.z),ombra;
    if(soft>0.){
      vec2 w=soft/vec2(textureSize(shadeLast,0)),k=soft*shadeStep.x*shadeRise.xy*grain,e=vec2(.93,.367),g=vec2(-.367,.93);vec3 a=vec3(e*w,dot(e,k)),b=vec3(g*w,dot(g,k));
      ombra=dot(vec4(SOLO(shadeLast,c+a),SOLO(shadeLast,c-a),SOLO(shadeLast,c+b),SOLO(shadeLast,c-b)),vec4(.25));
    }else ombra=SOLO(shadeLast,c);
    lit*=mix(1.,ombra,sat(2.*close));
#else
    lit*=mix(1.,SOLO(shadeLast,c),sat(2.*close));
#endif
  }
  return lit;
}
float staticShadow(vec3 p){
  shadeAt=p;
  float sunlit=mappe(p)*ridgeSun(p)*autoShade(p);
  sunlit=sunlit>.002?sunlit*cloudShade(p):0.;
  sunHere=max(sunHere,sunlit*.55);
  return sunlit;
}
#else
float staticShadow(vec3 p){
  shadeAt=p;
  if(shadePixel<.00022)swayAt(p);
  vec3 here=(shadeVP*vec4(p,1.)).xyz*.5+.5;
  float home=atHome(here.xy,shadeHome),sunlit=home>0.?coverageAt(shadeDepth,here):1.,w=nearShare(here);
  if(shadeHistory>0.&&home>0.){
    vec3 last=(shadeLastVP*vec4(p,1.)).xyz*.5+.5;
    sunlit=mix(sunlit,coverageAt(shadeLast,last),shadeHistory);
    // The share changes over with the map. With the new map's share alone, the
    // strip it had just reached lay in full sun for a moment every 20 metres.
    w=mix(w,nearShare(last),shadeHistory);
  }
  sunlit=mix(1.,sunlit,home);w*=home;
  // What the near maps leave, and what they cannot know, the far one tells.
  sunlit=oltre(sunlit,w,here.z,p);
  // Ridges beyond the maps' reach: the valley floor goes into the shade of
  // the far wall at sunset while the opposite slopes still glow.
  sunlit*=ridgeSun(p)*autoShade(p);
  sunlit=sunlit>.002?sunlit*cloudShade(p):0.;
  sunHere=max(sunHere,sunlit*.55);
  return sunlit;
}
#endif
// Snow and earth on a wide slope lose the sun softly where the slope itself turns away from it, n its smooth normal, far: 0 beside the road, where the grain
// of the ground takes it up, 1 on the slopes. (Kept as bright as beside the road every triangle that the grazing sun just missed stood on them as a dark square.)
float radente(vec3 n,float far){return mix(1.,smoothstep(-.02,.24,dot(n,sun)),far);}
float surfaceLight(vec3 p,vec3 n){
  // (off the surface by one texel of the map: 2 cm on the finest one, 6 on the coarsest)
  leanOn(n);
#ifdef RULLO
  shadeCrown=shadeLite&&abs(dot(n,n)-.36)<.0005; // (that is how crowns ask, fronda.js: from where the ray has left them)
#endif
  float was=sunHere,sh=staticShadow(p+n*clamp(118.*shadePixel,.02,.06)+sun*.012)*(1.-under*.993),face=dot(n,sun)*inversesqrt(max(1e-6,dot(n,n)));
#ifdef RULLO
  // (What turns away from the sun is dark for that reason, and softly. In the map its own edge lay on it, a stair of texels: rows of scales on every rock and
  // root that the light only grazed. Leaves let the light through: for them the map alone counts.)
  if(!shadeLite)sh*=smoothstep(-.1,.08,face);
#endif
#ifdef LEGGERO
  sh*=foltoQui.x;
#endif
  // (what turns its back to the sun has none to lose)
  sunHere=max(was,sh*smoothstep(-.12,.12,face)*(.3+.7*sat(face)));
  return sh;
}
// Sun through the trees at a point p of the moving player's car, 0..1, averaged
// over the way it has just made (35 ms): what a camera sees in one exposure.
// Light on glass then swells and fades where a single moment blinked from
// frame to frame. Six lookups; the car's own shadow is not in it.
float sunGlide(vec3 p){
  vec3 now=(shadeVP*vec4(p,1.)).xyz*.5+.5+vec3(shadeRoll,0.),last=(shadeLastVP*vec4(p,1.)).xyz*.5+.5;
  vec3 way=playerDir*-(playerWay+.12),a=mat3(shadeVP)*way*.5,b=mat3(shadeLastVP)*way*.5;
  float s=0.;
  for(int i=0;i<6;i++){
    float k=(float(i)+.5)/6.;
    // (the first of the two maps that counts; both only while they change over)
    s+=shadeHistory<.999?textureLod(shadeDepth,now+a*k,0.)*(1.-shadeHistory):0.;
    if(shadeHistory>0.)s+=textureLod(shadeLast,last+b*k,0.)*shadeHistory;
  }
  s/=6.;
#ifndef RULLO
  s=oltre(s,1.,now.z,p); // (what stands beyond the fine map)
#endif
  return s*ridgeSun(p)*cloudShade(p)*(1.-under*.993);
}
float hash21(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
// Raindrop rings on open water: one drop per 45 cm cell at a time, each
// ring expanding and fading over 0.6 s. Returns a slope offset.
vec2 rainRings(vec2 p,float amount){
  if(amount<.01)return vec2(0.);
  vec2 c=floor(p/.45),f=fract(p/.45)-.5;
  float h=hash21(c),age=fract(clock*1.7+h*7.3);
  if(hash21(c+3.7)>amount)return vec2(0.);
  vec2 q=f-(vec2(hash21(c+1.3),hash21(c+5.9))-.5)*.4;
  float r=length(q),front=age*.42;
  float w=sin((r-front)*48.)*exp(-sq((r-front)*14.))*(1.-age)*(1.-smoothstep(.36,.5,r));
  return q/max(r,.001)*w*.35;
}
// Regional geology applied to a rock albedo at world point p (a, b: two
// 0..1 detail noises). NY-23A through Kaaterskill Clove cuts layered Catskill
// sandstone and shale, red-brown and grey; elsewhere the Adirondack
// anorthosite and gneiss is blue-grey with dark mafic foliation bands.
vec3 regionalRock(vec3 c,vec3 p,float a,float b){
  float L=dot(c,vec3(.3,.59,.11));
  float catskill=smoothstep(3700.,4300.,-p.z)*(1.-smoothstep(7700.,8300.,-p.z));
  float bed=sin(p.y*2.9+(a-.5)*3.4+(b-.5)*1.6);
  vec3 sandstone=mix(vec3(1.3,.93,.74),vec3(1.,.99,.98),smoothstep(-.25,.45,bed));
  sandstone*=1.-.22*smoothstep(.82,.97,abs(bed));
  float foliation=smoothstep(.8,.96,abs(sin(p.y*1.63+p.x*.37+p.z*.21+(a-.5)*5.)));
  vec3 gneiss=mix(vec3(.9,.98,1.12),vec3(1.08,1.04,.97),smoothstep(.62,.86,b))*(1.-.24*foliation);
  vec3 tint=mix(gneiss,sandstone,catskill);
  return mix(c,L*tint,.6);
}
`
export const skyFunctions=/*glsl*/`
uniform sampler2D luce,tramonto,aretes,lagoMap,lakeBed,skyLut;
uniform vec3 waterTint;
uniform vec3 sunDisc;
uniform mat4 lagoVP;
uniform vec3 lakeBedRect;
uniform float seaGate,skyNoDisc;
const float itau=.15915494309;
`+(true?nubiSky:/*glsl*/`
// Physical sky: single-scattering table (cielo.js) with a per-pixel Mie
// lobe, so the aureole is as sharp as the sun allows and the horizon goes
// white through the long, hazy path.
vec3 skyRadiance(vec3 d){
  float e=asin(clamp(d.y,-.05,1.));
  float v=sqrt(sat((e+.05)*.6169792));
  vec2 hs=sun.xz*inversesqrt(max(1e-6,dot(sun.xz,sun.xz)));
  vec2 hd=d.xz*inversesqrt(max(1e-8,dot(d.xz,d.xz)));
  float phi=acos(clamp(dot(hs,hd),-1.,1.))*.31830989;
  vec2 uv=vec2((phi*31.+.5)/32.,(v*63.+.5)/128.);
  vec3 ray=textureLod(skyLut,uv,0.).rgb;
  vec3 mie=textureLod(skyLut,uv+vec2(0.,.5),0.).rgb;
  float mu=dot(d,sun);
  // Cornette-Shanks, g = .8.
  // Cornette-Shanks, g = .82; October haze doubles the aerosol.
  float pm=1.5*.0145519*(1.+mu*mu)/pow(max(1e-4,1.6724-1.64*mu),1.5);
  return ray+mie*pm;
}
// Height of a ray over a curved earth reaches H at this distance.
float shellT(float H,float dy){
  float c=max(1.,H-eyePos.y),a=(1.-dy*dy)*7.86e-8;
  return 2.*c/(dy+sqrt(max(0.,dy*dy+4.*a*c)));
}
// Cumulus field at drifting world point w (m) and height hn (0 base .. 1
// top): rank-equalised noise against the coverage, tops narrowing into
// rounded heads, a flat base.
// detail 0: heap shape only (far light taps), 1: billows, 2: billows and
// the fine erosion octave.
float cloudWm=.5;
float cloudField(vec2 w,float hn,float lod,int detail){
  bool fine=detail>1;
  // Heap field: the excess over the coverage threshold sets each heap's
  // height, so heaps are domes on a flat base and only the strongest cores
  // tower to the top. Billows (noise slices blended up the height, so the
  // lumps change as the heap rises) displace that surface by ~150 m and
  // finer erosion by ~40 m: cauliflower heads instead of smooth rolls.
  float n=textureLod(nubi,w*(1./12288.),max(0.,lod-5.58)).r;
  float o=cloudShape.w;
  // Overcast decks: broad layered bands instead of separate heaps.
  if(o>.001)n=mix(n,n*.55+.45*textureLod(nubi,w*vec2(1./12288.,1./4096.)+.53,max(0.,lod-4.5)).a,o);
  // Weather map: a slow field (~50 x 15 km, long along the wind) bunches the
  // heaps into streets and leaves wide blue lanes between them.
  // Coarse light taps (detail 0) reuse the value of the sample they serve.
  if(detail>0)cloudWm=smoothstep(.2,.8,textureLod(nubi,w*vec2(1./98304.,1./30720.)+vec2(.19,.63),max(0.,lod-7.)).a);
  float wm=cloudWm;
  float cov=cloudShape.x*mix(1.,.12+1.1*wm,1.-o);
  float thr=1.-min(cov,1.);
  float e=(n-thr)/max(.05,1.-thr);
  // A second population of small, low heaps (a third the size) between
  // the big ones: the field is no longer one size at one spacing.
  if(o<.99&&detail>0){
    float n2=textureLod(nubi,w*(1./4096.)+vec2(.41,.17),max(0.,lod-4.)).r;
    float t2=1.-cov*.3;
    e=max(e,mix((n2-t2)/max(.05,1.-t2)*.42,e,o));
  }
  if(e<-.08&&o<.5)return 0.;
  // Pseudo-3D noise: three orthogonal slices (ground plane and two
  // vertical planes) of the same billowy channel. Slices stacked by height
  // extruded each lump into a vertical column (hairy, spiky tops); planes
  // through height make the lumps round in all three axes.
  vec3 q=vec3(w.x,hn*cloudShape.z*1.4,w.y);
  float m=.5;
  if(detail>0){
    vec3 b=q*(1./2048.);
    float ml=max(0.,lod-3.);
    m=textureLod(nubi,b.xz+vec2(.37,.71),ml).g+textureLod(nubi,b.xy+vec2(.13,.29),ml).g+textureLod(nubi,b.zy+vec2(.61,.07),ml).g;
    m=(m*(1./3.)-.5)*1.73+.5;
    e+=(m-.6)*mix(.3+.45*hn,.2,o);
  }else e-=.05*mix(.3+.45*hn,.2,o);
  if(fine){
    // Cauliflower: a second, finer octave, eroding more toward the top.
    vec3 f3=q*(1./700.);
    float el=max(0.,lod-1.45);
    float f=textureLod(nubi,f3.xz+vec2(.21,.43),el).b+textureLod(nubi,f3.xy+vec2(.57,.11),el).b+textureLod(nubi,f3.zy+vec2(.05,.83),el).b;
    f=(f*(1./3.)-.5)*1.73+.5;
    e+=(f-.55)*(.09+.08*hn)*(1.-o);
  }
  // Heap profile: a flat base and a dome whose crown the weather map lifts,
  // so towering heads stand among low humilis.
  float dome=(1.05*hn*hn+.2*hn)/(.55+.6*wm)*(1.-o);
  // The base is level but not flat: billows bulge down through it by a
  // few tens of metres, so it is shaded in lumps instead of one grey plate.
  float heap=sat((e-dome)*34.)*sat((hn+(m-.5)*.09*(1.-o))*40.+.6);
  return mix(heap,sat(e*1.6),o);
}
float hgN(float g,float mu){return (1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);}
vec4 cloudMarch(vec3 d,vec3 haze){
  vec4 r=vec4(0.,0.,0.,1.);
  if(cloudShape.x<.01||d.y<-.005)return r;
  float hb=max(cloudShape.y,eyePos.y+300.),thick=cloudShape.z,ht=hb+thick;
  float t0=shellT(hb,d.y),t1=min(shellT(ht,d.y),t0+30000.);
  if(t0>140000.)return r;
  bool cheap=passId>.5||skyNoDisc>.5;
  float N=cheap?3.:cloudWind.w;
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+fract(clock*4.31)+shadeSpin);
  // Coarse steps of at most ~350 m (a heap is ~1 km): empty steps cost one
  // coverage fetch, so low rays no longer skip whole heaps (speckle).
  float steps=cheap?N:clamp(ceil((t1-t0)/500.),N,12.);
  float ds=(t1-t0)/steps;
  float o=cloudShape.w;
  vec3 L=normalize(mix(sun,vec3(0.,1.,0.),.7*o));
  float mu=dot(d,sun);
  // Silver lining: a narrow forward lobe, so only margins within ~25
  // degrees of the sun blaze; elsewhere a thin edge is just thin.
  float ph=mix(hgN(-.15,mu),hgN(.86,mu),.1),soft=mix(hgN(-.1,mu),hgN(.3,mu),.3);
  // Sky fill on the tops, darker ground bounce on the bases; snow lights
  // the bases from below.
  vec3 top=bounce*mix(1.5,1.12,o);
  vec3 bot=bounce*mix(.85,.62,o)*vec3(.92,.97,1.08)+keyLight*.09*max(sun.y,0.)+bounce*.5*snowCover;
  vec3 lit=mix(keyLight,vec3(dot(keyLight,vec3(.2126,.7152,.0722))),.5*(1.-dusk))*(1.-o*.85);
  float pix=(cheap?.004:.0006)*inversesqrt(max(d.y,.03));
  // Coarse steps through clear air; at the first cloud, step back and
  // continue at a quarter of the stride, so edges stay crisp instead of
  // dithered across a whole coarse step.
  // The first hit always steps back (never before the base): a ray that
  // enters through the flat base must find its surface too, not shade a
  // random point deep in the heap.
  float t=t0+jit*ds,st=ds,tEnd=t1+ds*.5;
  for(int i=0;i<30;i++){
    if(float(i)>=steps+N||r.a<.02||t>tEnd)break;
    float h=eyePos.y+t*d.y+t*t*(1.-d.y*d.y)*7.86e-8;
    float hn=sat((h-hb)/thick);
    vec2 w=eyePos.xz+d.xz*t+cloudWind.xy;
    float lod=log2(t*pix);
    // Coarse search without the fine octave; full detail once refining.
    float den=cloudField(w,hn,lod,cheap||st==ds?1:2);
    if(den<.004){t+=st;continue;}
    if(st==ds&&!cheap){t=max(t-ds*.75,t0+jit*ds*.25);st=ds*.25;continue;}
    // Two taps toward the sun (or the bright top of an overcast deck).
    vec2 w1=w+L.xz*140.,w2=w+L.xz*480.;
    float h1=hn+L.y*140./thick,h2=hn+L.y*480./thick;
    float l1=h1>1.?0.:cloudField(w1,h1,lod+1.,1);
    float l2=h2>1.?0.:cloudField(w2,h2,lod+2.,0);
    // A short tap in the main pass shades each billow on its own; a long
    // one spans the heap, so a heap seen against the sun is darkest where
    // it is thickest and brightens toward its thinner margins and towers.
    float l0=cheap?den:cloudField(w+L.xz*45.,hn+L.y*45./thick,lod,1);
    float h3=hn+L.y*1150./thick;
    float l3=cheap||h3>1.?0.:cloudField(w+L.xz*1150.,h3,lod+3.,0);
    float od=(l0*45.+l1*95.+l2*340.)*.0065+l3*670.*.0045+den*.25;
    // Beer plus two softer octaves for multiple scattering; powder darkens
    // the dense hearts facing away from the sun.
    // The third octave stands for the light diffused through the whole
    // heap: thick cumulus seen against the sun stays a lit grey, not a hole.
    // Octaves: single scattering with the sharp lobe (silver lining only
    // where the sun path is short), then two diffusion orders that see the
    // heap's depth less and less: flanks turned from the sun stay a lit grey.
    float beer=exp(-od)*ph+.55*exp(-.33*od)*soft+.34*exp(-.06*od);
    float powder=1.-.55*exp(-den*6.)*(1.-sat(mu));
    // Sky light from above fades into the heap, ground light lifts the
    // flat base: blue-grey bases, white heads.
    vec3 S=lit*beer*powder+mix(bot,top,hn)*mix(1.,.45+.55*exp(-od*.25),o);
    float Ts=exp(-den*.045*st);
    r.rgb+=r.a*S*(1.-Ts);
    r.a*=Ts;
    t+=st;
  }
  // Aerial perspective: far heaps dissolve into the horizon haze.
  float fade=1.-exp(-t0/mix(26000.,9000.,max(o,rainCloud)));
  r.rgb=mix(r.rgb,haze*(1.-r.a),fade);
  return r;
}
// High cirrus streaks at 8.5 km, stretched downwind.
vec3 cirrus(vec3 d,vec3 c){
  if(cloudWind.z<.01||d.y<.005)return c;
  float t=shellT(8500.,d.y);
  vec2 w=(eyePos.xz+d.xz*t+cloudWind.xy*2.)*(1./24576.);
  float lod=max(0.,log2(t*.0006*inversesqrt(max(d.y,.03))*256./24576.));
  // Hooks and mares' tails: a broad patch field times long thin fibres.
  float a=textureLod(nubi,vec2(w.x*.8,w.y*2.4),lod).a;
  float g=textureLod(nubi,vec2(w.x*2.,w.y*11.)+.3,lod).a;
  float k=smoothstep(.62,.92,a)*smoothstep(.35,.8,g)*cloudWind.z*smoothstep(.005,.12,d.y);
  float mu=dot(d,sun);
  vec3 col=keyLight*(.3+.5*hgN(.6,mu)*.25)+bounce*1.2;
  return mix(c,col,k*.55);
}
vec3 air(vec3 d,float u){
  vec3 sky=skyRadiance(d);
  // Low boundary-layer haze: the horizon band blends into the same air
  // colour the terrain fades into, so far ridges have no seam.
  vec3 haze=fogTint(d);
  float o=max(cloudShape.w,rainCloud);
  sky=mix(sky,haze,exp(-max(d.y,0.)*26.)*.5);
  sky=mix(sky,haze*.96,o*.85);
  sky=cirrus(d,sky);
  vec4 cl=cloudMarch(d,mix(sky,haze,.5));
  vec3 color=sky*cl.a+cl.rgb;
  // Scene-linear: the film curve in optics.js has a long shoulder, so the
  // aureole and silver-lined cloud margins keep their full range here. Only
  // bound half-float runaway.
  color=min(color,vec3(64.));
  if(rainCloud>.01){
    // Virga: grey curtains hanging under the far deck.
    vec3 dd=normalize(vec3(d.x,0.,d.z));
    float v=textureLod(nubi,dd.xz*.9+vec2(.31,.17)+d.y*vec2(.4,.1),2.).a;
    color*=1.-.2*rainCloud*(1.-snowCover)*smoothstep(.5,.8,v)*smoothstep(.12,.015,d.y);
  }
  // The solar disc, 0.53 degrees, limb-darkened, behind the cloud.
  float s=dot(d,sun);
  float rr=sqrt(max(0.,2.*(1.-s)))*214.6;
  float disc=(1.-smoothstep(.85,1.,rr))*(1.-.55*(1.-sqrt(max(0.,1.-rr*rr))));
  color+=sunDisc*disc*cl.a*(1.-skyNoDisc)*(1.-o);
  return max(color,vec3(0.));
}
`)+/*glsl*/`
vec3 mountain(vec3 d,float u,float angle,vec3 sky){
  float ua=u+rangeShift*itau;
  float cosSun=sunShaft(d);
  // The valley narrows to a broken line of headlands where it opens
  // onto the water. Taller peaks stay behind the driver in the east.
  // Looking out of the bay the alpine skyline recedes into the low
  // blue distance. Vary the whole mountain group together, preserving
  // the undistorted shape of individual peaks at the water's edge.
  float sea=seaGate*smoothstep(-.86,.513,-d.x+max(0.,d.z)*.18);
  float relief=.947/(1.+sea*sea*(3.74+1.62*cosSun));
  // Adirondack/Catskill backdrop: the alpine panorama is flattened to
  // rounded, worn ridges (lower, with a blurred crest) and reclothed in a
  // hazy October hardwood patchwork with dark conifer stands. No snow.
  vec2 suv=vec2(ua,(angle*2.05/relief+.051)/.47);
  vec4 mountain=textureLod(aretes,suv,passId*.75+.03);
  float crest=textureLod(aretes,suv+vec2(0.,.02),4.2+passId*.5).a;
  // Crown field fixed to the panorama: one cell is a 6-12 m crown on the
  // nearer ridges. It fades to its mean colour before it can shimmer.
  vec2 g=vec2(ua*2300.,suv.y*85.);
  float det=1.-smoothstep(.3,.75,max(abs(dFdx(g.x))+abs(dFdy(g.x)),abs(dFdx(g.y))+abs(dFdy(g.y))));
  vec2 gi=floor(g),gf=fract(g);
  float md=8.;vec2 mc=gi,mo=vec2(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 o=vec2(float(i),float(j)),cc=gi+o;
    vec2 r=o+.15+.7*vec2(hash21(cc),hash21(cc+7.1))-gf;
    float dd=dot(r,r);
    if(dd<md){md=dd;mc=cc;mo=r;}
  }
  // Ragged treeline: crown bumps along the skyline instead of a smooth edge.
  float bx=abs(fract(g.x)-.5)*2.;
  float bump=(1.-bx*bx)*(.45+.55*hash21(vec2(gi.x,3.7)));
  float crestR=crest+.05*(bump-.55)*det;
  float aw=max(.025,1.5*fwidth(crestR));
  mountain.a=smoothstep(.5-aw,.5+aw,crestR)*smoothstep(.05,.4,mountain.a+.35*crest);  vec4 broad=textureLod(aretes,suv,1.71+passId*.55);
  vec3 ridge=mountain.rgb+clamp(mountain.rgb-broad.rgb,vec3(-.133),vec3(.133))*(.524*broad.a);
  float summit=smoothstep(.044,.193,suv.y*.47-.051);
  float lit=dot(ridge,vec3(.211,.714,.075));
  float lum=dot(broad.rgb,vec3(.211,.714,.075));
  float relief2=clamp(.62+1.4*(lit-lum),.25,1.25);
  // Snow shows every texel of the relief; read it from a softer level.
  if(snowCover>.01)relief2=mix(relief2,clamp(.62+1.4*(dot(textureLod(aretes,suv,1.1+passId*.75).rgb,vec3(.211,.714,.075))-lum),.4,1.15),snowCover);
  // Colour by ecology, not noise: hardwoods (red maple low and wet, sugar
  // maple orange mid-slope, birch/aspen gold higher) on the lower and mid
  // slopes; spruce-fir on the upper slopes, summits and shaded drainages,
  // with soft irregular boundaries; scattered conifers and a few bare grey
  // stands among the hardwoods. Each crown picks its own colour from that.
  vec4 pa=textureLod(fields,vec2(ua*37.,suv.y*4.)+vec2(.37,.11),2.6+passId);
  vec4 pb=textureLod(fields,vec2(ua*131.,suv.y*12.)+vec2(.11,.53),2.2+passId);
  float hgt=smoothstep(.0,.17,suv.y*.47-.051);
  float fold=smoothstep(.97,.62,relief2);
  float spruce=sat(smoothstep(.86,1.1,hgt+.75*(pa.b-.5)+.45*(pb.a-.5))*smoothstep(.08,.15,suv.y*.47-.051)+.7*fold*smoothstep(.4,.7,pa.g));
  spruce=max(spruce,.07);
  float hue=clamp(.5+.9*(pa.r-.5)+.45*(pb.r-.5)+.35*(hgt-.45),0.,1.);
  float ch=hash21(mc+3.3),ch2=hash21(mc+9.7),ch3=hash21(mc+1.9);
  float hc=mix(hue,clamp(hue+.9*(ch-.5),0.,1.),det);
  vec3 wood=mix(vec3(.5,.14,.065),vec3(.6,.3,.08),smoothstep(.2,.45,hc));
  wood=mix(wood,vec3(.62,.47,.13),smoothstep(.58,.82,hc));
  wood=mix(wood,vec3(.42,.27,.13),smoothstep(.6,.75,pb.b)*.5);
  vec3 grey=vec3(.36,.33,.31);
  vec3 conif=vec3(.05,.085,.06)*(.85+.3*ch3);
  if(snowCover>.01){
    // Leafless hardwoods: a grey-brown twig haze over the snow.
    vec3 bare=mix(vec3(.4,.37,.37),vec3(.5,.49,.52),smoothstep(.3,.7,pb.g+.3*summit))*(.9+.2*ch3*det);
    wood=mix(wood,bare,snowCover);
    grey=mix(grey,bare*.9,snowCover);
  }
  float bareStand=smoothstep(.72,.8,pb.g)*.5;
  vec3 mean=mix(mix(wood,grey,bareStand*.5),conif,spruce*(1.-.35*snowCover));
  vec3 crown=ch2<spruce*(1.-.35*snowCover)?conif:ch3<bareStand?grey:wood;
  // Lit crown tops toward the sun, shaded undersides and dark gaps.
  float side=-mo.x*sign(sun.x+.001)*.5-mo.y;
  float inC=1.-smoothstep(.1,.4,md+.08*(ch3-.5));
  vec3 gap=mix(mean*.72,vec3(.8,.82,.87)*(.75+.25*relief2)*(1.-.4*spruce),snowCover);
  if(snowCover>.01)mean=mix(mean,gap,.4*snowCover);
  vec3 dots=mix(gap,crown*(1.+.3*side),inC);
  wood=mix(mean*.88,dots,det);
  // Slow cloud shadows drift over the slopes.
  float cs=textureLod(fields,vec2(ua*7.,suv.y*.9)+vec2(clock*.00035,.21),3.2).g;
  wood*=mix(1.,.62+.5*smoothstep(.32,.62,cs),1.-rainCloud);
  // Far ridges recede into blue-grey air; the nearest folds keep colour.
  float far=.3+.14*smoothstep(.0,.2,suv.y*.47-.051)+.16*smoothstep(.55,.25,mountain.a);
  wood=mix(wood,vec3(dot(wood,vec3(.3,.59,.11))),.2*far);  // Aerial perspective: distant ridges go blue, not grey.
  ridge=mix(wood*relief2,sky*vec3(.74,.84,1.)+vec3(.01,.016,.03),far*(1.-.25*dusk));
  vec3 warm=vec3(1.,.59,.281)*cosSun;
  ridge=mix(ridge,ridge*vec3(.574,.547,.641)+warm*.29,dusk);
  ridge=mix(ridge,(ridge*.419+vec3(.183,.216,.254))*(1.-dusk*.25),sea);
  // Mist banks pool in the valleys: a flat-bottomed layer with a soft,
  // billowing top, thicker in the notches between ridges, and a thinner
  // higher wisp that drifts at its own pace (parallax by distance).
  vec2 puv=vec2(ua*19.,angle*9.);
  vec3 billow=textureLod(fields,puv+vec2(clock/2048.,0.),2.2+passId).rgb;
  vec3 eddies=textureLod(fields,vec2(ua*53.,angle*30.)+billow.gb*.12,2.4+passId).rgb;
  float top=(.05+.06*(billow.b-.5))*relief;
  float bank=1.-smoothstep(top*.2,top*1.3,angle);
  float valley=1.-smoothstep(.45,.85,crest);
  float field=billow.x*.6+eddies.g*.5+.25*(eddies.r-.5)+.25*valley;
  float fog=bank*smoothstep(.3,.95,field)*.55;
  vec3 high=textureLod(fields,vec2(ua*31.,angle*11.)+vec2(clock/1365.,.3),1.4+passId).rgb;
  float wisp=exp(-abs(angle-(.11+.05*(high.g-.5))*relief)*55.)*smoothstep(.58,.86,high.b)*.3;
  fog=max(fog,wisp);
  ridge=mix(ridge,mix(fogTint(d),ridge,.25)*1.05,fog);
  ridge+=cosSun*cosSun*vec3(.091,.077,.062)*(1.-.734*summit);
  ridge=mix(ridge,mist,.81*rainCloud);
  ridge=mix(ridge,mist*.784+.082*warm,sea*.37);
  vec3 c=mix(sky,ridge,mountain.a);
  return c;
}
// Real routes draw the real skyline (real-far.js); no painted panorama.
uniform float realSky;
vec3 atmosphere(vec3 d){
  float u=atan(d.x,-d.z)*itau+.5;
  float angle=d.y*inversesqrt(max(.00001,1.-d.y*d.y));
  vec3 sky=air(d,u);
  vec3 c=sky;
  if(angle<.423&&realSky<.5)c=mountain(d,u,angle+eyePos.y*.000065,sky);
  return c;
}
uniform sampler2D onda;
vec3 lake(vec3 d,vec3 camera){
  float t=-camera.y/min(-.0001,d.y);
  vec2 p=camera.xz+d.xz*t;
  // Decimetre chop travels on a larger swell. Integer repeats over the
  // clock cycle keep the wave phase continuous on long drives.
  float epoch=clock/2048.;
  vec4 swell=texture2D(onda,p/48.-vec2(36.,83.)*epoch);
  vec2 chop=texture2D(onda,p/13.+vec2(55.,-122.)*epoch).ba-.5;
  vec4 gust=texture2D(fields,p*.00352-vec2(7.,18.)*epoch);
  vec2 cap=texture2D(onda,mat2(.844,.536,-.536,.844)*p/5.33-vec2(57.,196.)*epoch).ba-.5;
  // A calm October lake: glassy, with drifting cat's-paws where a breath
  // of wind roughens the surface and breaks the mirror.
  // Wind lanes: cat's-paws stretch downwind into long streaks of ruffled water.
  vec2 lane=mat2(.92,.39,-.39,.92)*p;
  float paw=smoothstep(.56,.8,gust.b+.35*(texture2D(fields,lane*vec2(.0035,.026)+vec2(3.,-5.)*epoch).g-.5));
  // An October afternoon breeze keeps a fine ripple everywhere: open water
  // reads steel-blue (facets see the higher sky), mirror-calm only in lulls.
  float turbulence=.3+.85*paw+rainCloud*.85;
  vec2 ripples=(swell.rg-.5)*(.05+.12*paw+.1*rainCloud)+turbulence*(.168*chop+.102*cap);
  // Unresolved short crests disappear into the longer onshore swell.
  vec4 banding=texture2D(fields,p*vec2(.0078,.033)+vec2(-9.,-21.)*epoch);
  ripples+=(banding.gr-.5)*(.018+.03*smoothstep(129.,1508.,t)+.03*paw);
  // A pixel against the far bank can cover more than a complete wave
  // tile. Resolve that missing band of reflected energy in angular space
  // with log spacing in distance and an unbroken periodic azimuth.
  float distant=smoothstep(183.,1184.,t)*smoothstep(.0,.032,-d.y);
  float pitch=log(.028-d.y);
  vec2 quarter=vec2(atan(d.x,-d.z)*itau,pitch);
  vec2 bearing=camera.xz*vec2(.00018,.00014);
  vec4 swellFar=textureLod(onda,quarter*vec2(2.,.241)+bearing+vec2(-1.,4.)*epoch,.18+.61*passId)-.5;
  vec4 crest=textureLod(onda,quarter*vec2(5.,.448)+bearing.yx*2.-vec2(4.,-7.)*epoch,.241+.53*passId)-.5;
  vec2 run=swellFar.ba*.54+crest.ba*.46;
  vec2 seaFace=distant*(swellFar.rg*.028+run*.072)*(.35+.65*max(paw,rainCloud));
  ripples+=seaFace;
  if(rainCloud>.3&&t<80.)ripples+=rainRings(p,rainCloud)*(1.-smoothstep(25.,80.,t));
  vec3 norm=normalize(vec3(ripples.x,1.,ripples.y));
  float grazing=1.-clamp(-dot(d,norm),.0,1.);
  // Schlick with water's F0 of 0.02: a mirror at grazing angles, a window
  // into the water at one's feet.
  float fresnel=.02+.98*sq(sq(grazing))*grazing;
  // Glassy between the cat's-paws, frosted inside them and in rain.
  float rough=sat(.16+.7*paw+.9*rainCloud);
  // One planar mirror (basin.js) holds the sky, the ranges, shores, woods
  // and bridges. A slope tilts the reflected ray by twice its angle; along
  // the view that stretches each reflection into a vertical streak.
  vec2 ahead=normalize(d.xz);
  float back=.5+.03*t;
  vec4 hit=lagoVP*vec4(p.x,0.,p.y,1.);
  vec4 nearer=lagoVP*vec4(p.x-ahead.x*back,0.,p.y-ahead.y*back,1.);
  vec2 spot=hit.xy/hit.w*.5+.5;
  vec2 axis=nearer.xy/max(.001,nearer.w)*.5+.5-spot;
  axis*=inversesqrt(max(1e-12,dot(axis,axis)));
  vec2 across=vec2(-axis.y,axis.x);
  float along=dot(ripples,ahead),side=dot(ripples,vec2(-ahead.y,ahead.x));
  // Waves smaller than a pixel average out with distance: far calm water
  // keeps the shape of the hills and only smears them a little.
  float calm=mix(.1,1.,rough)*mix(1.,.12+.7*rough,smoothstep(30.,600.,t));
  vec2 uv=spot+axis*clamp(1.5*along*calm,-.05,.05)+across*(.9*side*calm*(.12-d.y))+seaFace*vec2(.01,.03);
  // Rough water shows facets tipped toward the eye: more of the higher sky.
  uv+=axis*.02*rough*rough;
  float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
  float lod=.2+3.4*rough+.4*distant;
  vec2 streak=axis*(.002+.014*rough+.003*distant);
  vec4 mir=textureLod(lagoMap,uv,lod)*.4+textureLod(lagoMap,uv+streak,lod)*.3+textureLod(lagoMap,uv-streak,lod+.6)*.3;
  float inMap=step(.01,hit.w)*smoothstep(0.,.03,edge);
  vec3 reflection=mir.rgb;
  float occluded=mir.a*inMap;
  if(inMap<.999){
    // Outside the mirror's frustum: the analytic sky alone.
    float hush=mix(1.,.08+.55*max(paw,rainCloud),smoothstep(40.,700.,t));
    vec3 ray=reflect(d,normalize(vec3(ripples.x*hush,1.,ripples.y*hush*.6)));
    reflection=mix(atmosphere(vec3(ray.x,abs(ray.y),ray.z)),reflection,inMap);
  }
  // Under the surface: tannin water, tea-brown. Over the drowned shelf the
  // bed shows through (sun-lit gravel, caustics); farther out only the
  // faint olive scatter of the water column returns any light.
  float floorY=-60.;
  if(lakeBedRect.z>0.){
    vec2 b=vec2(p.x-lakeBedRect.x,lakeBedRect.y-p.y)*lakeBedRect.z+.5;
    if(max(abs(b.x-.5),abs(b.y-.5))<.49)floorY=texture2D(lakeBed,b).r-60.;
  }
  float depth=max(.0,-floorY);
  float cosT=sqrt(max(.05,1.-(1.-d.y*d.y)*.565));
  vec3 sigma=vec3(.33,.46,.9)*(1.+1.4*rainCloud);
  vec3 seen=exp(-sigma*depth/cosT);
  vec3 sunDown=exp(-sigma*depth/max(sun.y,.2));
  float caustic=(gust.x-.5)*.235+(banding.g-.5)*.237+(swell.g-.5)*.108;
  vec3 lightIn=bounce+keyLight*max(sun.y,0.)*(1.-rainCloud);
  vec3 tint=waterTint*(.85+.3*gust.g);
  if(snowCover>.01)tint=mix(tint,vec3(.1,.12,.13),snowCover);
  tint=mix(tint,tint*vec3(.91,.649,.737),dusk);
  vec3 bed=mix(vec3(.31,.26,.18),vec3(.19,.18,.14),smoothstep(.3,.7,gust.g+.4*(banding.r-.5)));
  bed*=bounce*.85+keyLight*max(sun.y,0.)*sunDown*(1.-rainCloud)*(1.+3.*caustic*(1.-rough));
  vec3 water=mix(tint*lightIn,bed,seen);
  vec3 c=mix(water,reflection,fresnel);
  // Rain: a matte, pocked surface that mirrors only grey sky.
  c=mix(c,mix(water,reflection,.45+.3*fresnel),.55*rainCloud);
  // The sun path keeps the full wave slopes: a column of glints, not a disc.
  vec3 glint=reflect(d,norm);
  float alignment=clamp(dot(glint,sun),0.,1.);
  float width=smoothstep(45.,532.,t);
  float s=pow(alignment,mix(2140.,498.,width));
  float glitter=max(0.,dot(normalize(glint.xz),normalize(sun.xz)));
  float band=pow(glitter,78.)*exp(-abs(glint.y-sun.y)*6.73);
  float split=band*(.078+max(.0,banding.z+chop.y-.48+run.x*distant)*1.433);
  float facets=clamp(.793+3.07*run.y+.603*crest.x,.237,1.378);
  s*=mix(1.,facets,distant);
  c*=1.+distant*(.261*run.y+.196*swellFar.x+.117*crest.y);
  c+=mix(vec3(1.,.822,.593),vec3(1.,.5,.18),dusk)*(2.24*s+split)*(1.-.924*occluded)*(1.-rainCloud)*cloudShade(vec3(p.x,0.,p.y));
  c=mix(c,mist,(.42+.385*smoothstep(155.,1130.,t))*rainCloud);
  c+=vec3(.068,.063,.078)*seaGate*(1.-rainCloud);
  if(snowCover>.01){
    vec4 sheet=texture2D(fields,p*.0021+vec2(.3,.7));
    vec4 crack=texture2D(fields,p*.017+vec2(.6,.1));
    // Early winter: open, steel-grey water; skim ice only over the shallow
    // shelf and in the coves, snow lying on the thicker plates.
    float ice=smoothstep(.45,.62,sheet.r*.35+.25*(crack.b-.5)+(1.-smoothstep(.4,3.5,depth))*.8);
    vec3 white=mix(vec3(.62,.66,.72),vec3(.86,.88,.92),smoothstep(.35,.7,crack.g))*(bounce+keyLight*(.25+.6*max(0.,sun.y)));
    c=mix(c,white,ice*snowCover);
  }else if(t<110.){
    // Fallen leaves float in the lee of the shore.
    vec2 lp=p*1.7,lc=floor(lp);
    float h=hash21(lc+.71);
    if(h<.16*(1.-rainCloud*.4)){
      vec2 q=fract(lp)-.5-(vec2(hash21(lc+3.1),hash21(lc+8.2))-.5)*.5;
      float a=h*39.;
      q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
      float leaf=1.-smoothstep(.06,.1,length(q*vec2(1.,1.7)));
      vec3 hue=h<.06?vec3(.5,.12,.04):h<.11?vec3(.58,.3,.06):vec3(.52,.42,.1);
      c=mix(c,hue*(bounce+keyLight*.6*max(0.,sun.y)),leaf*(1.-smoothstep(60.,110.,t)));
    }
  }
  // Golden-hour mist breathes off the water and lies low in the distance.
  vec4 vapour=texture2D(fields,p*.0016+vec2(clock*.00009,0.));
  float drift=smoothstep(.35,.75,vapour.g)*smoothstep(150.,1400.,t)*(1.-rainCloud)*(1.-.6*snowCover);
  c=mix(c,fogTint(d)*mix(vec3(1.05),vec3(1.2,.95,.75),dusk),drift*(.06+.12*dusk));
  c=mix(c,fogTint(d),.43*smoothstep(2000.,10000.,t));
  if(d.y>-.005)c=mix(atmosphere(d),c,smoothstep(.0,.005,-d.y));
  return c;
}
`
export function makeSky(u){
  const mesh=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
    uniforms:u, vertexShader:`
      varying vec3 vDir;
      void main(){
        vDir=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:common+skyFunctions+`
      varying vec3 vDir;
      void main(){
        vec3 d=normalize(vDir);
        vec3 c;
`+(real?`
        // Real roads have their own water (acqua.js). Where the relief ends
        // short of the horizon, the land beyond is lost in the haze.
        c=atmosphere(normalize(vec3(d.x,max(d.y,1.e-4),d.z)));
        if(d.y<0.)c=mix(c,fogTint(d),smoothstep(0.,.025,-d.y));
        // Morning mist stands before the low sky too. Valleys close after
        // 2 km; seen from above the sea of fog goes on to the horizon.
        if(groundMist.z>0.){
          float reach=mix(2000.,30000.,smoothstep(0.,.01,-d.y));
          vec4 m=mistOver(cameraPosition+d*reach,reach,d,-1e-6,.8);
          c=mix(c,m.rgb,m.a);
        }
`:`
        if(d.y<-.00001 && cameraPosition.y>0.)c=lake(d,cameraPosition);
        else c=atmosphere(d);
`)+`
        gl_FragColor=vec4(c,1.-skyNoDisc);
      }`,side:T.BackSide,depthWrite:false,depthTest:true,
  }))
  mesh.renderOrder=100
  mesh.frustumCulled=false
  return mesh
}
