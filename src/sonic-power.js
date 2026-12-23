import {models as fleet} from './fleet.js'
// An engine cycle spans 720 crank degrees. A spacing of 1 is 120 degrees
// on a six or 72 on a ten. Tract lengths and reflections below are tuned
// for these fictional cars. The small fixed timing offsets are in ms.
//
// Start with a valve opening, a positive blow-down and a longer negative
// scavenging wave. Send it through a damped delay network representing
// the runners, expansion chamber and tailpipe. The three resulting impulse
// responses are continuous between firings, including during torque cuts.
export function powerBank(rate){
  const models=[
    {name:'6S',rpm:7850,scale:1.042,lag:10.4,turbo:.78,
      spacing:[1,1,1,1,1,1],gain:[1.085,.925,.996,1.076,1.074,.943],
      mountArm:[.825,.294,-.944,.916,.279,-1.094],height:.348,mix:.899,rock:.086,torque:.998,
      teeth:[13,17,21,24,27,30,33],outlet:316,mount:121,
      runner:[.098,-.127,.022,.118,-.094,-.057],
      ducts:[1.773,3.319,5.288],modes:[115,192,307,512,758,1316,2350],
      chamber:186,throat:712,flap:3380},
    {name:'R',rpm:8850,scale:.707,lag:16.5,turbo:0,
      spacing:[.75,1.25,.75,1.25,.75,1.25,.75,1.25,.75,1.25],
      gain:[1.108,.887,1.092,.968,1.087,.854,1.036,1.131,.912,.925],
      mountArm:[.874,.562,-.637,-.961,.186,.918,.371,-.527,-.876,.098],height:.427,mix:.667,rock:.678,torque:1.79,
      teeth:[12,16,19,23,26,29,31],outlet:493,mount:159,
      runner:[-.056,.032,.069,-.041,-.015,.057,-.083,.028,.017,-.022],
      ducts:[1.458,2.347,4.608],modes:[143,244,385,586,841,1620,2740],
      chamber:217,throat:1058,flap:4860},
    {name:'82',rpm:7440,scale:.967,lag:4.71,turbo:1.17,
      spacing:[.75,1.25,.75,1.25,.75,1.25],gain:[1.177,.884,.953,1.054,1.039,.783],
      mountArm:[1.102,.362,-.973,.943,-.416,-1.191],height:.391,mix:.49,rock:1.04,torque:1.322,
      teeth:[13,18,23,28,32],outlet:251,mount:106,
      runner:[-.193,.294,.166,-.235,.065,.247],
      ducts:[2.207,3.785,6.472],modes:[92,156,262,407,637,997,1880],
      chamber:142,throat:557,flap:2810},
    // Cross-plane V8. Uneven firing within each bank gives the burble.
    {name:'V8',rpm:7400,scale:.86,lag:7.2,turbo:0,
      spacing:[.82,1.18,1.08,.92,.86,1.14,1.04,.96],gain:[1.142,.896,1.021,.954,1.118,.871,1.063,.935],
      mountArm:[.951,.433,-.812,-.902,.244,.985,.317,-.644],height:.412,mix:.58,rock:.94,torque:1.66,
      teeth:[12,16,20,24,28,31],outlet:262,mount:112,
      runner:[-.121,.084,.137,-.092,-.048,.113,-.066,.041],
      ducts:[1.912,3.488,5.936],modes:[84,141,236,372,590,948,1720],
      chamber:151,throat:604,flap:2950},
    // The garage of the working cars and of the odd ones. flutter: how far the bypass stutters on a closed throttle; spit: pops on the overrun.
    // Rally: two litres, a big turbo, unequal pipes that beat against each other.
    {name:'I4T',rpm:7000,scale:1.09,lag:8.2,turbo:1.52,flutter:.93,spit:1.9,
      spacing:[.86,1.14,.88,1.12],gain:[1.127,.896,1.064,.931],
      mountArm:[.914,-.728,.837,-1.021],height:.362,mix:.931,rock:.523,torque:1.312,
      teeth:[12,16,21,26,30,34],outlet:347,mount:118,
      runner:[-.142,.176,.108,-.191],
      ducts:[2.052,3.934,6.12],modes:[98,171,287,463,702,1160,2140],
      chamber:168,throat:842,flap:3050},
    // Volta: two motors. Nothing fires, current() below makes the sound; what stands here only feeds the voices of the traffic.
    // ordini: which orders of the turning rotor one hears (poles, their double, the gear, its double, the wheel in mesh), pwm: Hz of the inverter, corda: the chord it
    // hums below 30 km/h, forte: how much of all that comes through.
    {name:'E',rpm:15000,scale:.022,lag:9,turbo:0,electric:true,ordini:[4,8,6.0625,12,22.625],pwm:1840,corda:[220,329.75,440.5],forte:1,
      spacing:[1,1,1,1,1,1],gain:[1,1,1,1,1,1],
      mountArm:[1,1,1,1,1,1],height:.4,mix:.9,rock:.1,torque:.3,
      teeth:[31],outlet:300,mount:140,
      runner:[0,0,0,0,0,0],
      ducts:[1.8,3.3,5.3],modes:[110,190,310,510,760,1320,2350],
      chamber:180,throat:700,flap:9000},
    // Stallion 69: seven litres with a camshaft that hardly idles (lope), two pipes that never meet.
    {name:'427',rpm:5400,scale:.985,lag:7.2,turbo:0,lope:.64,spit:1.3,
      spacing:[.7,1.3,1.16,.84,.74,1.26,1.1,.9],gain:[1.241,.803,1.082,.904,1.198,.779,1.121,.863],
      mountArm:[1.052,.471,-.903,-1.004,.268,1.097,.355,-.718],height:.302,mix:.341,rock:1.22,torque:1.9,
      teeth:[13,17,22,28],outlet:214,mount:88,
      runner:[-.182,.131,.204,-.148,-.075,.171,-.102,.064],
      ducts:[2.462,4.421,7.55],modes:[64,110,188,297,486,804,1490],
      chamber:118,throat:486,flap:1900},
    // Plow and school bus: a diesel six. diesel: the hard knock of every firing; whistle: the turbine one hears over everything under load; air: the brakes.
    {name:'D6',rpm:2350,scale:1.21,lag:2.3,turbo:1.35,flutter:.08,spit:0,diesel:1,whistle:.052,
      spacing:[1,1,1,1,1,1],gain:[1.062,.951,1.023,.978,1.041,.945],
      mountArm:[.904,.512,-.617,-.923,.408,.816],height:.91,mix:.972,rock:.41,torque:1.52,
      teeth:[17,21,25,29,33,37],outlet:168,mount:74,
      runner:[.052,-.081,.033,.064,-.072,.021],
      ducts:[3.1,5.62,9.41],modes:[52,93,158,255,420,690,1260],
      chamber:104,throat:420,flap:1500},
    // The orchard truck of 1950: a long-stroke six that turns slowly, one thin pipe all the way to the tail. tick: tappets one hears through the bonnet.
    {name:'L6',rpm:3650,scale:1.1,lag:4,turbo:0,lope:.16,spit:.42,tick:.2,
      spacing:[1.03,.97,1.02,.98,1.03,.97],gain:[1.094,.918,1.041,.962,1.073,.912],
      mountArm:[.873,.402,-.752,-.881,.317,.941],height:.36,mix:.953,rock:.38,torque:1.36,
      teeth:[19,24,29,34],outlet:206,mount:86,
      runner:[-.071,.093,.048,-.086,.062,-.046],
      ducts:[2.83,5.07,8.52],modes:[69,121,203,322,517,866,1610],
      chamber:126,throat:452,flap:1650},
    // The pumper of the same works: nearly twice the size, slower still, a pipe as thick as an arm.
    {name:'L6-380',rpm:3250,scale:1.19,lag:3.2,turbo:0,lope:.1,spit:.3,tick:.13,
      spacing:[1.02,.98,1.01,.99,1.02,.98],gain:[1.081,.936,1.027,.971,1.058,.927],
      mountArm:[.921,.471,-.688,-.934,.372,.862],height:.62,mix:.964,rock:.42,torque:1.61,
      teeth:[16,20,25,30,36],outlet:171,mount:72,
      runner:[.061,-.074,.039,.057,-.068,.028],
      ducts:[3.26,5.94,9.98],modes:[50,89,151,243,401,668,1235],
      chamber:101,throat:402,flap:1420},
    // Goshawk: twelve cylinders, sixty degrees apart, each bank with a pipe of its own. Nothing comes between the pedal and the noise.
    {name:'V12',rpm:9000,scale:.612,lag:18,turbo:0,spit:.85,
      spacing:[1,1,1,1,1,1,1,1,1,1,1,1],
      gain:[1.071,.934,1.043,.962,1.088,.917,1.029,.981,1.064,.926,1.037,.948],
      mountArm:[.812,.517,-.594,-.873,.204,.846,.341,-.486,-.791,.112,.637,-.402],height:.72,mix:.612,rock:.21,torque:1.71,
      teeth:[12,16,19,23,26,29,32],outlet:538,mount:172,
      runner:[-.041,.027,.053,-.036,-.012,.044,-.062,.021,.014,-.018,.033,-.029],
      ducts:[1.312,2.164,4.183],modes:[161,271,428,652,941,1806,3060],
      chamber:238,throat:1184,flap:5250},
    // Linnet: a straight six with one turbine, warm and even, and a crackle when the pedal comes up.
    {name:'I6T',rpm:7300,scale:.983,lag:9.8,turbo:.92,flutter:.41,spit:1.45,
      spacing:[1,1,1,1,1,1],gain:[1.079,.941,1.013,1.052,1.061,.938],
      mountArm:[.846,.331,-.817,.879,.304,-.948],height:.33,mix:.874,rock:.141,torque:1.12,
      teeth:[13,17,21,25,28,31],outlet:304,mount:119,
      runner:[.084,-.109,.031,.097,-.081,-.043],
      ducts:[1.914,3.553,5.741],modes:[103,178,293,476,727,1236,2232],
      chamber:174,throat:688,flap:3240},
    // The three electric ones of every day. Trillium: one small motor behind, hardly more than a breath of the gear.
    {name:'E-T',rpm:17000,scale:.018,lag:9,turbo:0,electric:true,ordini:[3,6,9.0625,18,27.125],pwm:2080,corda:[261.625,392,523.25],forte:.74,
      spacing:[1,1,1,1,1,1],gain:[1,1,1,1,1,1],mountArm:[1,1,1,1,1,1],height:.4,mix:.9,rock:.1,torque:.3,teeth:[31],outlet:300,mount:140,
      runner:[0,0,0,0,0,0],ducts:[1.8,3.3,5.3],modes:[110,190,310,510,760,1320,2350],chamber:180,throat:700,flap:9000},
    // Shale: big slow rotors that pull three tons, a gear one hears.
    {name:'E-S',rpm:15000,scale:.026,lag:9,turbo:0,electric:true,ordini:[4,12,8.0625,16,19.375],pwm:1560,corda:[146.75,220,293.75],forte:1.05,
      spacing:[1,1,1,1,1,1],gain:[1,1,1,1,1,1],mountArm:[1,1,1,1,1,1],height:.5,mix:.9,rock:.1,torque:.34,teeth:[29],outlet:270,mount:120,
      runner:[0,0,0,0,0,0],ducts:[1.8,3.3,5.3],modes:[96,168,280,470,710,1240,2210],chamber:170,throat:660,flap:9000},
    // Keuka: the sedan's motor and a second one in front.
    {name:'E-K',rpm:17000,scale:.02,lag:9,turbo:0,electric:true,ordini:[3,6,9.0625,12,25.375],pwm:1980,corda:[233,349.25,466.25],forte:.82,
      spacing:[1,1,1,1,1,1],gain:[1,1,1,1,1,1],mountArm:[1,1,1,1,1,1],height:.45,mix:.9,rock:.1,torque:.3,teeth:[30],outlet:290,mount:134,
      runner:[0,0,0,0,0,0],ducts:[1.8,3.3,5.3],modes:[106,184,302,498,744,1290,2300],chamber:176,throat:690,flap:9000},
    // Trailside: two and a half litres, four in a row, evenly spaced; an engine that nobody listens to, one box and one pipe behind it.
    {name:'I4-25',rpm:6600,scale:.86,lag:6.4,turbo:0,spit:.12,tick:.05,
      spacing:[1,1,1,1],gain:[1.052,.957,1.024,.967],
      mountArm:[.862,-.671,.788,-.947],height:.4,mix:.952,rock:.42,torque:1.06,
      teeth:[14,18,22,26,30,33],outlet:258,mount:104,
      runner:[.061,-.084,.052,-.058],
      ducts:[2.24,4.16,6.61],modes:[92,160,268,431,662,1090,2010],
      chamber:146,throat:668,flap:2540},
    // 250 Crew: six litres and a half, pushrods, a cross-plane crank, one pipe as thick as an arm that ends before the rear wheel.
    {name:'V8-66',rpm:5600,scale:.95,lag:5.4,turbo:0,lope:.08,spit:.34,
      spacing:[.83,1.17,1.07,.93,.87,1.13,1.04,.96],gain:[1.131,.902,1.028,.947,1.107,.881,1.056,.941],
      mountArm:[.961,.443,-.822,-.912,.254,.995,.327,-.654],height:.44,mix:.81,rock:.86,torque:1.82,
      teeth:[14,18,22,26,30,34],outlet:216,mount:92,
      runner:[-.101,.074,.121,-.082,-.041,.101,-.058,.036],
      ducts:[2.31,4.19,7.08],modes:[69,118,200,316,510,842,1552],
      chamber:127,throat:506,flap:2060},
    // Highpeaks: a turbo flat four whose pipes are not of one length, so its beat limps.
    {name:'F4T',rpm:6100,scale:.98,lag:5.9,turbo:.84,flutter:.26,spit:.42,
      spacing:[.81,1.19,.84,1.16],gain:[1.138,.876,1.082,.904],
      mountArm:[.702,-.904,.951,-.762],height:.3,mix:.914,rock:.64,torque:1.21,
      teeth:[13,17,21,26,30,34],outlet:249,mount:98,
      runner:[-.164,.196,.124,-.207],
      ducts:[2.31,4.27,6.93],modes:[84,147,249,401,622,1030,1890],
      chamber:142,throat:634,flap:2620},
    // Otsego: the same family of fours, behind more felt.
    {name:'I4-S',rpm:6600,scale:.79,lag:6.9,turbo:0,spit:.08,tick:.04,
      spacing:[1,1,1,1],gain:[1.044,.964,1.017,.975],
      mountArm:[.842,-.651,.771,-.921],height:.36,mix:.96,rock:.36,torque:.98,
      teeth:[14,18,23,27,31,34],outlet:243,mount:101,
      runner:[.052,-.071,.047,-.049],
      ducts:[2.33,4.31,6.88],modes:[95,165,276,444,684,1124,2070],
      chamber:141,throat:690,flap:2660},
    // Breakneck: the Linnet's six with a second turbine and four pipes: harder, drier, and it spits when the pedal comes up.
    {name:'I6TT',rpm:7200,scale:.945,lag:9.1,turbo:1.12,flutter:.37,spit:1.55,
      spacing:[1,1,1,1,1,1],gain:[1.091,.928,1.024,1.041,1.068,.927],
      mountArm:[.861,.352,-.802,.891,.287,-.932],height:.34,mix:.842,rock:.156,torque:1.27,
      teeth:[13,16,20,25,29,32],outlet:322,mount:121,
      runner:[.071,-.096,.028,.083,-.074,-.038],
      ducts:[1.842,3.421,5.527],modes:[106,184,302,491,752,1283,2316],
      chamber:179,throat:724,flap:3310}
  ]
  function tune(y,energy){
    let dc=0
    const n=y.length
    for(let i=0;i<n;i++){
      y[i]*=Math.min(1,(n-i-1)*8/n)
      dc+=y[i]
    }
    let power=0
    for(let i=0;i<n;i++){
      y[i]-=dc*(1-Math.cos(2*Math.PI*i/(n-1)))/(n-1)
      power+=y[i]*y[i]
    }
    const gain=Math.sqrt(energy*rate/power)
    for(let i=0;i<n;i++)y[i]*=gain
    return y
  }
  function response(model,side,id){
    const skew=1+side*(id===2?.045:id===0?.016:.024)
    const length=Math.ceil(.027*rate),mouth=Math.ceil(.0154*rate)
    const pipe=new Float32Array(length),edge=new Float32Array(length)
    const intake=new Float32Array(mouth)
    const modes=model.modes
    function mode(y,freq,loss,amp,delay=0){
      const theta=2*Math.PI*freq/rate
      const decay=Math.exp(-loss/rate)
      const g=2*decay*Math.cos(theta),h=-decay*decay
      let a=0,b=amp*Math.sin(theta)
      for(let j=1+delay;j<y.length;j++){
        y[j]+=b
        const c=g*b+h*a
        a=b;b=c
      }
    }
    // A broad low-pressure path, a short high-load bypass, and the
    // negative inlet wave reaching the airbox ahead of valve closure.
    const soft=id===0?[.844,-.716,.253,.251,-.158,.12,.066]:[.68,-.586,.414,.243,-.137,.083,.045]
    const open=id===2?[.239,.338,-.367,.33,.173,-.237,.139]:[.121,.236,-.314,.352,.317,-.411,.226]
    const plenum=id===1?[.183,.561,-.471,.383,-.39,.433,-.178]:[.122,.41,-.534,.606,-.29,.373,-.157]
    for(let k=0;k<modes.length;k++){
      const f=modes[k]/skew
      mode(pipe,f,128+f*(id===0?.572:.43),soft[k])
      mode(edge,f*(.989+.006*k),171+f*.37,open[k])
      mode(intake,f*(id===1?1.34:1.21),255+f*.56,plenum[k])
    }
    const [a,b,c]=model.ducts.map(time=>Math.round(time*.001*rate*skew))
    const z=Math.round(.00079*rate*skew)
    const fast=Math.exp(-17422/rate),flow=Math.exp(-1471/rate),slow=Math.exp(-429/rate)
    let high=1,mid=1,bottom=1
    const damp=1-Math.exp(-2*Math.PI*(id===2?2461:id===0?3182:4513)/rate)
    let echo=0,cone=0,returning=0
    for(let i=0;i<length;i++){
      const jet=(mid-high)-.273*(bottom-mid)
      high*=fast;mid*=flow;bottom*=slow
      pipe[i]+=.262*jet
      edge[i]+=1.371*jet
      // Successive returns lose treble. Pressure inverts at an open end.
      const carry=i>=a?pipe[i-a]:0
      echo+=damp*(carry-echo)
      pipe[i]-=(id===0?.201:.286)*echo
      if(i>=b)pipe[i]+=(id===0?.204:.293)*pipe[i-b]
      if(i>=c)pipe[i]-=.152*pipe[i-c]
      const reflection=i>=a?edge[i-a]:0
      cone+=damp*(reflection-cone)
      edge[i]-=.387*cone
      if(i>=b)edge[i]+=.254*edge[i-b]
      if(i>=c)edge[i]-=.159*edge[i-c]
      if(i<mouth){
        intake[i]-=.733*jet
        if(i>=z)intake[i]+=.217*intake[i-z]
        if(i>=b)intake[i]-=.207*intake[i-b]
      }
      returning+=damp*(edge[i]-returning)
      edge[i]=returning
    }
    return {pipe:tune(pipe,.00101),edge:tune(edge,.000811),intake:tune(intake,.000638)}
  }
  for(const [id,m] of models.entries()){
    m.port=[response(m,-1,id),response(m,1,id)]
    m.near=Math.round(rate*(id===1?.000093:.000136))
    m.id=id
  }
  // Indexed by fleet model: each car shares one of the engine banks.
  return fleet.map(m=>models[m.engine]??models[0])
}

// Kept free of module references so this same renderer can run unchanged
// in the audio worklet, the buffered fallback and silent Node checks.
export class PowerUnit{
  constructor(rate,bank){
    this.rate=rate
    this.dt=1/rate
    this.sine=bank.sine
    this.cars=bank.cars
    this.seed=19873157
    const n=1<<Math.ceil(Math.log2(rate*.054))
    this.left=new Float32Array(n)
    this.right=new Float32Array(n)
    this.inlet=new Float32Array(n)
    this.returnL=new Float32Array(n)
    this.returnR=new Float32Array(n)
    this.inside=Math.round(rate*.00211)
    this.pane=Math.round(rate*.00347)
    this.rear=Math.round(rate*.00617)
    this.fender=Math.round(rate*.00719)
    this.mask=n-1
    this.cursor=0
    this.low=0;this.rough=0;this.mechanical=0
    this.manifold=0;this.airbox=0;this.jet=0
    this.chamber=0;this.caseRing=0;this.exhaustL=0;this.exhaustR=0
    this.charge=0;this.gate=0;this.turbo=0;this.turbine=0
    this.flutter=0;this.flap=0;this.cycle=0;this.cyl=0;this.next=0
    this.mesh=0;this.valve=0;this.crank=0
    this.gearHz=0;this.gearBody=0;this.gearBand=0
    this.blow=0;this.drive=0;this.flex=0;this.mass=0
    this.cloud=0;this.gust=0;this.core=0;this.plume=0;this.mix=0;this.surge=0;this.column=0
    this.crankcase=0;this.wallL=0;this.wallR=0
    this.heat=0;this.releaseLoad=0
    this.variation=0;this.limiter=0
    // Overrun pops, the over-boost and what the garage hung under the car.
    this.spark=0;this.cutting=false;this.howl=0;this.howlBody=0
    this.loud=[1,.7,1.13,1.27];this.crackle=[.5,.05,1,1.55];this.deep=[1,.86,1.12,1.24]
    this.load=0;this.force=0;this.rise=0
    this.idle=0;this.knock=0
    // Lope of the big camshaft, whistle of a truck's turbine, air in its brakes; phases of the electric motors.
    this.beat=0;this.whistle=0;this.air=0;this.hiss=0;this.turn=0;this.carrier=0;this.chord=0;this.which=0
    this.level=Math.sqrt(rate/48000)
    const pole=hz=>1-Math.exp(-2*Math.PI*hz/rate)
    this.pAir=pole(3627);this.pEdge=pole(5925)
    this.pFlutter=pole(11.9);this.pBody=pole(353)
    this.pCase=pole(2403);this.pServo=pole(41)
    this.pSpit=pole(935);this.pRumble=pole(142);this.pChop=pole(43)
    this.pPipe=pole(2593);this.pCrank=pole(372)
    this.pIn=pole(28);this.pOut=pole(17)
    this.release=Math.exp(-16.5/rate)
    this.blade=Math.exp(-1692/rate)
    this.knockLoss=Math.exp(-566/rate)
    this.gasLoss=Math.exp(-1043/rate)
    this.select(0)
  }
  random(){
    let x=this.seed|0
    x^=x<<13;x^=x>>>17;x^=x<<5
    this.seed=x
    return x/2147483648
  }
  quiet(){
    this.left.fill(0);this.right.fill(0);this.inlet.fill(0)
    this.returnL.fill(0);this.returnR.fill(0)
    this.crankcase=this.wallL=this.wallR=0
    this.airbox=this.manifold=this.chamber=this.caseRing=0
    this.exhaustL=this.exhaustR=this.valve=this.knock=0
    this.load=this.force=this.rise=this.limiter=this.idle=0
    this.cycle=this.crank=this.variation=0
    this.gearHz=this.gearBody=this.gearBand=0
    this.blow=this.drive=this.flex=this.mass=0
    this.cloud=this.gust=this.core=this.plume=this.mix=this.surge=this.column=0
    this.heat=this.releaseLoad=0
    this.spark=this.howl=this.howlBody=0
    this.air=this.hiss=0
    this.select(this.which)
  }
  // Fuel that did not burn in the cylinders lights in the hot pipe: one dry
  // clap through the same pipes as every other firing.
  clap(at,gain){
    const engine=this.car,side=this.random()>0?1:0,{pipe,edge}=engine.port[side]
    const a=side?engine.mix:1,b=side?1:engine.mix,mask=this.mask
    for(let i=0;i<pipe.length;i++){
      const p=gain*(.7*pipe[i]+1.2*edge[i])
      this.left[(at+i)&mask]+=p*a
      this.right[(at+i)&mask]+=p*b
    }
    this.flex+=gain*.35
  }
  select(id){
    const car=this.car=this.cars[id]||this.cars[0]
    this.which=id
    this.carId=car.id
    this.cyl=0
    this.next=this.cycle*car.spacing.length
    this.charge=0;this.gate=0;this.turbine=0;this.turbo=0
    this.caseHz=2*Math.sin(Math.PI*car.chamber/this.rate)
    this.mountHz=2*Math.sin(Math.PI*car.mount/this.rate)
    this.paving=Math.round(car.height*1.52*this.rate/343)
    this.flap=0
  }
  fire(at,rpm,gain,load,edge,cut,wear,over,phase){
    const engine=this.car,id=this.carId
    const k=this.cyl,side=k&1,{pipe,edge:bark,intake}=engine.port[side]
    // Consecutive cylinders share pressure in the plenum. Small
    // differences in charge, runner length and flame travel survive the
    // exhaust summation, even at steady throttle.
    const uneven=this.random()
    this.variation=.811*this.variation+.189*uneven
    const low=1-rpm/engine.rpm
    const closure=this.releaseLoad
    const scatter=(.181*low+.127+wear*.079+.139*closure)*uneven
    const delay=.678+engine.runner[k]+scatter+(.256-.23*wear)*this.variation
    const drift=Math.max(0,Math.round(delay*.001*this.rate-phase))
    const l=at+drift+(side?engine.near:0),r=at+drift+(side?0:engine.near)
    const duct=at+Math.round(this.rate*(.00045+(id===1?5.2:3.85)/rpm)-phase)
    const weight=engine.gain[k]*(1+(.272+.133*low+closure*.428)*this.random()+.624*this.variation)
    const weak=(wear>.09&&this.random()<wear*.222-1) ? .494 : 1
    const burn=gain*weight*engine.scale*weak
    const pumping=(1-.81*cut)*(1-.321*over)
    const soft=burn*(1-.26*edge)*pumping
    const hot=burn*edge*(1-.931*cut)*(1-.55*over)*(.982+.233*uneven)
    const inlet=burn*(.191+.311*load+(id===1?.237:.063)*edge)*(1-.411*cut)
    // The 6S crosses its pipes through a common rear silencer. On
    // the 82 the two banks stay acoustically separate much longer.
    const a=side?engine.mix:1,b=side?1:engine.mix
    const left=this.left,right=this.right,air=this.inlet,mask=this.mask
    for(let i=0;i<pipe.length;i++){
      const pressure=soft*pipe[i]+hot*bark[i]
      left[(l+i)&mask]+=pressure*a
      right[(r+i)&mask]+=pressure*b
    }
    for(let i=0;i<intake.length;i++)air[(duct+i)&mask]+=inlet*intake[i]
    this.valve=.592+.397*this.random()
    // Impulse through the mounts alternates between cylinder banks.
    // Small torque differences are most exposed on a trailing throttle.
    this.blow+=burn*(1-.83*cut)*(1+.37*uneven)
    this.drive+=engine.rock*this.blow*(side?-.81:1)
    // The sum of the pressure torques about the two mounts is lower
    // in pitch than the exhaust order. Preserve this motion under load.
    const torque=burn*(.41+.39*load+.254*closure)*(1-.91*cut)
    this.flex+=torque*(engine.torque*engine.mountArm[k]+.567*uneven)
    // A damaged valve train grows more audible on the same pair of
    // cylinders, with occasional weaker combustion under acceleration.
    if(engine.diesel)this.knock=engine.diesel*(1.18-.42*load)*(.82+.31*uneven)
    else if(engine.tick)this.knock=engine.tick*(1+.4*uneven)
    else if(wear>.09&&(k===0||k===3))this.knock=wear*(.69+.3*uneven)
    this.crank+=.017*(low+.43)*(uneven-this.crank)
    this.next+=engine.spacing[k]
    this.cyl=(k+1)%engine.spacing.length
  }
  // Two motors and their inverters. The orders of the machine rise with the speed, clean and quiet, stronger under load and when the car brakes with
  // them; the switching of the inverter hangs over it at low speed. Below 30 km/h the law wants a car like this to be heard: a soft chord that rises
  // a little as it moves, and beats when it backs up.
  current(L,R,x,dx){
    const n=L.length,dt=this.dt,w=this.sine,m=this.car,brake=x[85],[o0,o1,o2,o3,o4]=m.ordini,[c0,c1,c2]=m.corda,{pwm:hiss,forte}=m
    let rpm=x[0],gas=x[1],torque=x[2],speed=x[3],live=x[10],hear=x[19],cab=x[14],reverse=x[13]
    for(let i=0;i<n;i++){
      rpm+=dx[0];gas+=dx[1];torque+=dx[2];speed+=dx[3];live+=dx[10];hear+=dx[19];cab+=dx[14];reverse+=dx[13]
      const a=this.random()*this.level
      this.jet+=this.pAir*(a-this.jet);this.low+=this.pFlutter*(a-this.low);this.rough+=this.pBody*(a-this.rough)
      const rev=Math.min(1.1,rpm/m.rpm),wind=Math.min(1,speed*6)
      const pull=Math.max(torque,(1-gas)*wind*(.34+.4*brake))
      this.load+=(pull-this.load)*(pull>this.load?this.pIn:this.pServo)
      const load=this.load
      this.turn+=rpm/60*dt*(1+.004*this.low);if(this.turn>=64)this.turn-=64
      this.carrier+=dt*(hiss+260*this.rough);if(this.carrier>=1)this.carrier--
      const t=this.turn*4096,s=k=>w[(t*k)&4095]
      const low=1-Math.min(1,rev*5.2),rise=Math.min(1,rev*7)
      const tone=rise*((.31+.69*load)*(.42*s(o0)+.27*s(o1)+.12*s(o2)+.07*s(o3))+(.09+.2*load)*(1-.55*rev)*s(o4))
      const pwm=(.05+.2*load)*low*wind*w[((this.carrier+.32*s(o0)*.16)*4096)&4095]*(.6+.4*s(o1))
      const calm=Math.min(1,Math.max(0,(.135-speed)*28))*(.4+.6*Math.min(1,speed*30))*(1-.5*cab)
      this.chord+=dt*(1+.9*speed*7);if(this.chord>=256)this.chord-=256
      const c=this.chord*4096,beat=reverse>.5?.5+.5*w[(this.chord*1.6*4096)&4095]:.86+.14*w[(c*.35)&4095]
      const warn=calm*beat*(.055*w[(c*c0)&4095]+.045*w[(c*c1)&4095]+.022*w[(c*c2)&4095]+.03*this.rough)
      const y=live*hear*(forte*((.118+.06*cab)*tone+.05*pwm)+warn+.016*load*this.jet)
      L[i]=y*(1+.05*this.low);R[i]=y*(1-.05*this.low)
    }
  }
  process(L,R,x,dx){
    if(this.car.electric){this.current(L,R,x,dx);return}
    const n=L.length,dt=this.dt,w=this.sine,m=this.car,id=this.carId
    const count=m.spacing.length
    let rpm=x[0],gas=x[1],torque=x[2],speed=x[3],cut=x[9],wear=x[102]
    let live=x[10],hear=x[19],front=x[34],cab=x[14],reverse=x[13],tc=x[33]
    let phase=this.cycle,j=this.cursor
    const left=this.left,right=this.right,air=this.inlet,mask=this.mask
    const wallL=this.returnL,wallR=this.returnR
    const down=x[84],brake=x[85],gear=Math.round(x[82])
    const push=x[111],voice=Math.min(3,Math.max(0,Math.round(x[114]))),spit=this.crackle[voice]*(m.spit??(id===2?1.15:id===0?.9:1)),stutter=m.flutter??(id===2?.463:.176)
    // A full-throttle upshift lets one go as well.
    if(x[9]>.35&&!this.cutting&&!down&&gas>.75&&rpm>m.rpm*.55){this.cutting=true;if(spit>.2)this.clap((j+Math.round(this.rate*.012))&mask,.34*spit+.1)}
    else if(x[9]<.08)this.cutting=false
    const howl=2*Math.PI*dt*(1180+1750*rpm/m.rpm)
    const closing=x[83]*(1-down)
    // Whoever lets go of an air brake lets the air out.
    if(m.diesel){if(brake>.2)this.air=Math.min(1,this.air+n*dt*1.4);else if(this.air>.05&&brake<.06){this.hiss=this.air;this.air=0}}
    const flowHz=2*Math.PI*m.throat*dt*(.74+.317*rpm/m.rpm+.229*torque)
    const runner=2*Math.PI*dt*(id===2?785:id===0?1026:1477)*(.857+.178*torque+.061*rpm/m.rpm)
    const rotorHz=2*Math.PI*dt*(869+2151*this.charge+106*this.flutter)
    const gateLoss=id===2?4.13:7.03
    const casing=this.caseHz
    const volume=this.loud[voice]*(1+.13*push),bottom=this.deep[voice]
    const outlet=2*Math.PI*dt*m.outlet*(.896+.26*rpm/m.rpm+.093*torque)
    const distant=Math.min(1,Math.max(0,7.8125*(1-hear)-2.94*front-cab))
    const rearPosition=.836-.108*distant
    // Part throttle closes the bypass. The exhaust has to compete
    // with stronger tyre and mirror wash at cruising speed.
    const moving=Math.min(1,speed*1.93)*(id===2?.767:1)
    const meshGain=(.339+.661*torque)*(1-.39*closing)
    // The meshing rate follows the current input shaft and its pinion.
    // The idler in reverse is a more exposed, nearly straight-cut gear.
    const teeth=m.teeth[Math.max(0,gear-1)]||m.teeth[0]
    const shaft=gear<0?speed*5171:Math.min(6490,rpm*teeth/60)
    this.gearHz+=(shaft-this.gearHz)*Math.min(1,dt*n*84)
    const meshHz=2*Math.sin(Math.PI*this.gearHz*dt)
    for(let i=0;i<n;i++){
      rpm+=dx[0];gas+=dx[1];torque+=dx[2];speed+=dx[3];cut+=dx[9];wear+=dx[102]
      live+=dx[10];hear+=dx[19];front+=dx[34];cab+=dx[14];reverse+=dx[13];tc+=dx[33]
      const a=this.random()*this.level,b=this.random()*this.level
      this.low+=this.pFlutter*(a-this.low)
      this.rough+=this.pBody*(b-this.rough)
      this.mechanical+=this.pCase*(b-this.mechanical)
      this.cloud+=this.pSpit*(b-this.cloud)
      this.gust+=this.pRumble*(b-this.gust)
      this.mix+=this.pChop*(a-this.mix)
      const rev=rpm/m.rpm
      const blip=down*cut*(.421+.313*rev)
      const pedal=Math.max(blip,(gas*.327+torque*.673)*(1-cut*.933))
      this.load+=(pedal-this.load)*(pedal>this.load?this.pIn:this.pServo)
      const demand=this.load*(1-.36*tc)
      this.force+=this.pOut*(demand-this.force)
      this.rise=Math.max(this.rise*this.release,demand-this.force)
      this.heat+=dt*(demand-this.heat)*(demand>this.heat?8.7:4.87)
      this.releaseLoad=Math.max(0,this.heat-demand-.041)*(1-cut)
      if(this.spark>0)this.spark-=dt
      else if(this.releaseLoad>.05&&rev>.42){
        const fuel=this.releaseLoad*Math.min(1,(rev-.42)*3.2)*spit
        if(fuel>.02&&this.random()*.5+.5<dt*62*fuel){
          const size=this.random()
          this.clap((j+1)&mask,(.24+.5*size*size)*(.55+.45*spit))
          this.spark=.016+.03*Math.abs(this.random())
        }
      }
      const over=Math.max(0,1-5*demand)*Math.min(1,Math.max(0,(rev-.25)*3.1))*(1-cut)*(.91+.09*brake)
      this.idle+=this.pIn*(over-this.idle)
      const open=Math.min(1,Math.max(0,(rpm-m.flap)*.00069+.74*demand))
      this.flap+=dt*17*(open-this.flap)
      // Torsional motion under compression is most apparent when the
      // throttle closes and when the driver loads the clutch from rest.
      const shake=(.616-.228*rev+.231*wear)*this.low+.094*this.mix
      const stroke=w[(phase*count*4096)&4095]
      let lope=0
      if(m.lope){this.beat+=dt*rpm*.0052*(1+.5*this.low);if(this.beat>=1)this.beat--;lope=m.lope*Math.max(0,1-3.1*(rev-.12))*w[(this.beat*4096)&4095]}
      const variation=shake+(.033-.029*rev)*(stroke+this.crank)+.085*lope
      phase+=rpm*dt*(1+variation)/120
      if(phase>=1){phase-=1;this.next-=count}
      if(phase*count>=this.next){
        // Interrupt selected firing events, preserving compression
        // pulses instead of gating the complete sound at the limiter.
        const hard=Math.min(1,Math.max(0,67*(rev-.983)))*gas
        this.limiter+=Math.min(.93,.735*hard+.211*tc+.52*cut*(1-down))
        let loss=0
        if(this.limiter>=1){loss=1;this.limiter--}
        const power=(1+.55*lope)*(.191+.059*rev+.148*demand+.122*this.rise+.094*this.releaseLoad)*(1-.401*cut*(1-down))
        const rasp=(.217+.436*demand+.368*this.flap+.111*this.rise)*(id===1?1.21:id===2?.964:1.01)
        const past=(phase*count-this.next)*120*this.rate/(rpm*count)
        this.fire(j,rpm,power, demand,rasp,loss,wear,this.idle,past)
      }
      const l=left[j],r=right[j],breath=air[j]
      left[j]=0;right[j]=0;air[j]=0
      j=(j+1)&mask
      const flow=(l+r)*.5
      this.valve*=this.blade
      this.knock*=this.knockLoss
      this.blow*=this.gasLoss;this.drive*=this.gasLoss
      // Induction roar is broadband turbulent flow filtered by the
      // plenum. Valve events modulate the rushing air at crank speed.
      this.jet+=this.pAir*(a-this.jet)
      this.airbox+=flowHz*this.manifold
      this.manifold+=flowHz*(this.jet-this.airbox-.61*this.manifold)
      const inletNoise=(.037+.414*demand+.139*this.rise+.156*rev)*(1+1.25*push)*
        (.746*this.manifold+.159*this.jet)*(.347+.93*Math.abs(breath)+.38*this.valve)
      const lash=(this.mechanical-this.rough)*(((id===2?.09:.069)+.105*wear+.046*rev)*(.25+this.valve)+(m.diesel?.87:.221)*this.knock)
      // A sharp pressure gradient excites the short runner. The pressure
      // loss grows with flow speed and keeps the response broadband.
      this.column+=runner*this.surge
      this.surge+=runner*(breath*(1+.281*this.jet)-this.column-(.312+.15*Math.abs(this.surge))*this.surge)
      const intakePulse=breath*(.862+.111*demand)+this.surge*(.162+.415*demand+.137*rev)
      const inlet=intakePulse+inletNoise*(id===2?.684:.867)+lash
      // Mounts and the shell carry a more central low-mid vibration.
      this.chamber+=casing*this.caseRing
      this.caseRing+=casing*(flow+.326*breath-this.chamber-.82*this.caseRing)
      this.mass+=this.mountHz*this.flex
      this.flex+=this.mountHz*(this.drive-this.mass-.772*this.flex)
      this.crankcase+=this.pCrank*(this.flex-this.crankcase)
      const body=(.121+.142*cab)*this.caseRing+(.594+.147*cab)*this.crankcase
      // Meter the shear noise at the mouth by the gas packet actually
      // leaving each runner. The sharp leading front and the much slower
      // turbulent wake excite the outlet over different bandwidths.
      this.core+=outlet*this.plume
      this.plume+=outlet*(b-this.core-.684*this.plume)
      const opening=(.078+.481*demand+.209*rev+.317*this.releaseLoad)*(id===2?.782:.936)
      const turbulence=(this.gust*.868+this.plume*.802+(this.cloud-this.gust)*.492+
        (this.mechanical-this.cloud)*.241)*opening*(.321+1.89*this.blow+.843*Math.abs(flow))
      const closed=(1-this.flap)*(1-.917*demand)
      const response=this.pEdge*(.434+.279*rev+.279*demand-.184*closed)
      this.exhaustL+=response*(l-this.exhaustL)
      this.exhaustR+=response*(r-this.exhaustR)
      const collector=rearPosition-.462*front-.378*cab
      const intakeGain=.607+front*.589+cab*.452-.114*distant
      // Compressor inertia and the bypass follow pressure in the duct.
      // Both turbo cars vent on throttle lift. The V10 has no turbo.
      let turbine=0
      if(m.turbo){
        // A brief torque interruption leaves the compressor under more
        // load than a full lift with the throttle plate closed.
        const pump=rev*(demand+(1-demand)*cut*gas*(id===0?.948:.902))
        this.charge+=(pump-this.charge)*dt*(pump>this.charge?m.lag:gateLoss)
        const excess=Math.max(0,this.charge-pump-.058)
        this.gate+=this.pOut*(excess-this.gate)
        this.turbo+=rotorHz*this.turbine
        this.turbine+=rotorHz*(this.jet-this.turbo-.245*this.turbine)
        this.flutter+=dt*(8.71+11.64*this.gate+4.8*this.low)
        if(this.flutter>=1)this.flutter--
        // The bypass valve responds to a closed throttle. A full-pedal
        // upshift can reduce RPM without dumping the entire manifold.
        const release=this.gate*(1-.86*gas)*(.93+stutter*w[(this.flutter*4096)&4095])
        turbine=m.turbo*((.038*this.charge+.147*release)*this.turbine+
          .257*release*(this.jet-this.manifold*.63))
        if(m.whistle){this.whistle+=dt*(1350+2900*this.charge+60*this.low);if(this.whistle>=1)this.whistle--;turbine+=m.whistle*this.charge*this.charge*w[(this.whistle*4096)&4095]}
      }
      if(this.hiss>.001){this.hiss*=1-7.5*dt;turbine+=.21*this.hiss*(b-this.mechanical)}
      // A loaded helical gear has a weak, noisy tooth mesh. Reverse
      // whine is more exposed and rises with wheel speed.
      this.mesh+=dt*this.gearHz*(1+.009*stroke+.044*this.rough)
      if(this.mesh>=1)this.mesh--
      this.gearBody+=meshHz*this.gearBand
      this.gearBand+=meshHz*(a-this.gearBody-(.226-.118*reverse)*this.gearBand)
      const transmission=(.0119+.066*reverse)*Math.min(1,speed*4.8)*meshGain*(1-.87*cut)*
        (this.gearBand+(.143+.261*reverse)*w[(this.mesh*4096)&4095])
      // Over-boost: the compressor howls over everything else.
      if(push>.004){
        this.howlBody+=howl*this.howl
        this.howl+=howl*(this.jet-this.howlBody-.105*this.howl)
        turbine+=push*(.062+.05*rev)*this.howl
      }
      const center=body*(1+.25*push)+inlet*intakeGain+turbine*(1+.17*front)+transmission*(1+.42*cab)
      const shellLoss=1-moving*(.257-.229*demand-.142*this.releaseLoad+.088*closed)
      const gain=(id===2?.934:.898)*live*hear*(1-.076*cab)*shellLoss*volume
      const gust=.937+.791*this.cloud+.153*this.jet
      const outL=(this.exhaustL*gust+turbulence)*bottom
      const outR=(this.exhaustR*gust+turbulence*.913)*bottom
      // Ground reflection set by the tip height, then a short crossing
      // path around the engine cover. Onboard listeners hear more of the
      // intake through the rear shelf than of the exposed pipes.
      this.wallL+=this.pPipe*(outL+.29*inlet-this.wallL)
      this.wallR+=this.pPipe*(outR+.29*inlet-this.wallR)
      wallL[j]=this.wallL;wallR[j]=this.wallR
      const floor=(j-this.paving)&mask
      const paving=.246-.179*front-.223*cab+.085*distant
      const crossing=.19+.107*distant+.052*front
      const reflectedL=wallL[floor]*paving+wallR[(j-this.rear)&mask]*crossing
      const reflectedR=wallR[floor]*paving+wallL[(j-this.fender)&mask]*crossing
      const lp=outL*collector+center+reflectedL+cab*.121*wallL[(j-this.inside)&mask]
      const rp=outR*collector+center+reflectedR+cab*.094*wallR[(j-this.pane)&mask]
      L[i]=gain*lp/(.936+.669*Math.abs(lp))
      R[i]=gain*rp/(.936+.669*Math.abs(rp))
    }
    this.cursor=j;this.cycle=phase
  }
}
