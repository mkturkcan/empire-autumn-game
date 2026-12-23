import * as T from 'three'
import {clamp,random,real} from './route.js'
import {lensUniforms} from './pioggia.js'
import {crepeGLSL,semeDi} from './ragnatela.js'

// Coordinates match the glass rail loft in art/cockpit.py. Each wiper blade
// carries its own arm-space UVs, so both assemblies remain in the body draw.
export const weatherVertex=/*glsl*/`
  uniform float modelID, sweep;
  uniform vec4 lastra[2]; // the upright screen of a truck (cabina.js): middle x, foot y and z, half width; top y and z, half width, how far its middle stands ahead
  uniform vec4 foldA, foldB;
  uniform vec4 wingRig[2];
  uniform vec2 wingRise;
  varying float bent;
  vec3 rail(vec2 xy){
    float u=xy.x/.815,t=xy.y/.974;
    if(lastra[1].w>0.)return vec3(lastra[0].x+u*mix(lastra[0].w,lastra[1].z,t),mix(lastra[0].y,lastra[1].x,t),mix(lastra[0].z,lastra[1].y,t)-lastra[1].w*(1.-u*u));
    float width=.815-(modelID>1.5?.178:.197)*t;
    float crown=sin(3.14159265*t);
    float h=mix(.773+.058*u*u,1.331-.061*u*u,t)+.009*crown;
    float y=mix(1.02-.409*u*u,.19-.18*u*u,t)+.029*crown;
    return vec3(u*width,h,-y);
  }
  vec3 wiper(vec2 arm,bool driver,float amount){
    float a=driver?.037+amount*1.584:.012+amount*1.271;
    vec2 axis=driver?vec2(-.652,.012):vec2(-.042,.002);
    vec2 plane=axis+mat2(cos(a),sin(a),-sin(a),cos(a))*arm;
    return rail(plane);
  }
  void crease(inout vec3 p,vec4 hit){
    float mag=hit.y;
    if(mag<=.0)return;
    vec2 uv=vec2(p.x-hit.x,-p.z-hit.z);
    float lobe=exp(-(uv.x*uv.x*hit.w+uv.y*uv.y*3.1));
    float onset=smoothstep(.949,1.35,-p.z);
    float strength=mag*lobe*onset;
    float crossfold=uv.y*20.+uv.x*8.+1.8*sin(uv.x*7.);
    float ridge=1.-abs(sin(crossfold));
    float wrinkle=.47*ridge*ridge+.26*sin(uv.x*38.-uv.y*8.)+.16*sin(uv.x*74.+uv.y*13.);
    p.y+=strength*(.18+.064*wrinkle-.23*smoothstep(-.02,.37,uv.y));
    p.z+=strength*(.224+wrinkle*.061);
    p.x-=strength*(.073*sign(hit.x)+.051*uv.x);
    bent=max(bent,strength);
  }
  vec3 movePanel(vec3 p,int id,vec2 coord){
    bent=0.;
    if(id>=40&&id<=43){
      bool driver=(id==40||id==42);
      if(sweep>0.)p+=wiper(coord,driver,sweep)-wiper(coord,driver,0.);
    }else if(p.z<-.889&&(id==18||id==44)){
      crease(p,foldA);
      crease(p,foldB);
    }
    return p;
  }
`

// Wet coverage on the glass uses the same easing and start/end angles as
// the physical blades. Time since last traversal lets droplets reform.
export const weatherPane=/*glsl*/`
  uniform sampler2D fissures;
  uniform vec4 crepa[6]; // where the panes were struck (0 to 3 the screen, 4 and 5 the doors): place on the pane (st), how hard, seed
  uniform vec3 lastraVera; // true width and height of the screen (m), 1 if a post divides it
  uniform float cracks, rainRate, wetClock, phase, cruise, snowRate;
  uniform sampler2D lensScene; // last frame, small and soft (pioggia.js)
  uniform vec2 lensFrame,rill; // 1/pixels of the picture; metres run on the glass, speed
  const float TAU=6.28318530718;
  const bool fresh=${!!real}; // the fictional road keeps its old glass
${real?crepeGLSL:''}
  void strato(inout vec3 c,inout float a,vec3 sopra,float k){float all=k+a*(1.-k);c=(sopra*k+c*a*(1.-k))/max(all,1e-4);a=all;}
  // x: with the fine streaks the rubber leaves in the film, y: without them, for the drops (the streaks cut those into slices).
  vec2 traverse(vec2 xy,bool driver){
    vec2 p=xy-(driver?vec2(-.652,.012):vec2(-.042,.002));
    float a=atan(p.y,p.x);
    float lo=driver?.037:.012;
    float len=driver?1.584:1.271;
    float height=(a-lo)/len;
    float reach=driver?.892:.806;
    float base=driver?.102:.091;
    float r=length(p);
    float pass=(1.-smoothstep(reach-.003,reach+.004,r))*smoothstep(base-.004,base+.003,r);
    pass*=smoothstep(-.007,.003,height)*(1.-smoothstep(1.,1.005,height));
    float crossing=acos(1.-2.*clamp(height,.0,1.))/TAU;
    float elapsed=min(fract(phase-crossing),fract(phase+crossing));
    float streak=.907+.092*sin(r*1048.+sin(287.*r));
    return pass*(.991-.493*smoothstep(.018,.79,elapsed))*vec2(streak,.907);
  }
  // How many drops the blade leaves there: all where it never goes, none right behind it. Asked at the middle of each drop, so the border of its sweep cuts none in two.
  float spazio(vec2 at,bool door){return door?1.:1.-smoothstep(0.,.85,max(traverse(at,true).y,traverse(at,false).y));}
  // [pioggia] Beads that sit on the pane: slope of the face, height, radius (m).
  vec4 sit(vec2 uv,float shift,float cell,float dens,float seed,bool door){
    vec2 q=(uv+shift)/cell,id=floor(q),f=q-id-.5;
    float h=hash21(id+seed),h2=hash21(id+seed+17.3),h3=hash21(id*1.31+seed+5.1);
    if(h3>dens)return vec4(0.);
    // The bigger it is the nearer it sits to the middle of its cell, else the border of the cell cut it off straight; it grows from nothing where the blade lets it come back.
    float r=mix(.09,.36,h*h)*smoothstep(0.,.06,fract(h2+wetClock*.06));
    vec2 o=(vec2(h2,fract(h*7.7))-.5)*min(.5,.98-2.2*r),d=f-o;
    if(dot(d,d)>1.21*r*r)return vec4(0.);
    r*=sqrt(clamp((dens*spazio((id+.5+o)*cell-shift,door)-h3)*14.,0.,1.));d/=max(r,.02);
    d*=1.+.09*sin(2.*atan(d.y,d.x+1e-5)+h*40.);
    return vec4(d*1.35,max(0.,1.-dot(d,d)),r*cell);
  }
  // Drops that run: gravity draws them down at a crawl, above some 50 km/h
  // the wind drives them up the pane. Each leaves a line of small beads.
  vec4 run(vec2 uv,float seed,float dens,bool door){
    const float w=.046;
    float col=floor(uv.x/w+seed),h=hash21(vec2(col,seed)),h2=hash21(vec2(col,seed+3.7));
    if(fract(h*7.13)>dens)return vec4(0.);
    float L=.3+.3*h,x=(fract(uv.x/w+seed)-.5)*w-(h2-.5)*w*.5-sin(uv.y*31.+h*20.)*.0035-sin(uv.y*83.+h2*9.)*.0012;
    float y=(uv.y-rill.x*(.6+.7*h))/L+h2*9.,fy=(fract(y)-.5)*L,R=.0024+.0022*h2;
    vec2 d=vec2(x,fy)/R,place=uv-vec2(x,fy);d.y*=.75;
    vec4 best=vec4(d*vec2(1.3,1.),max(0.,1.-dot(d,d)),R);
    float behind=-fy*sign(rill.y);
    if(behind>0.){
      float b=behind/.0098,id=floor(b),k=hash21(vec2(id,col+floor(y)*3.1));
      float r=(.0004+.0013*k*k)*(1.-behind/(.5*L))*smoothstep(.004,.06,abs(rill.y));
      vec2 e=vec2(x+(k-.5)*.0016,(fract(b)-.5)*.0098)/max(r,1e-5);
      float t=max(0.,1.-dot(e,e));
      if(t>best.z&&r>.0002){best=vec4(e*1.35,t,r);place.y=uv.y;}
    }
    if(best.z<=0.)return vec4(0.);
    float room=sqrt(clamp((dens*spazio(place,door)-fract(h*7.13))*14.,0.,1.))+.001;
    return vec4(best.xy/room,max(0.,1.-(1.-best.z)/(room*room)),best.w*room);
  }
  // What a bead shows: the scene upside down by Snell's law, a dark rim past
  // the critical angle, a point of sky on its shoulder.
  vec3 through(vec4 b){
    float a=length(b.xy),sn=a/sqrt(1.+a*a),o=1.33*sn,dev=asin(min(o,.999))-asin(sn);
    vec2 at=gl_FragCoord.xy*lensFrame-b.xy/max(a,1e-4)*dev*vec2(.56,1.)*(fresh?.7:1.2);
    vec3 c=textureLod(lensScene,clamp(at,vec2(.01),vec2(.99)),1.).rgb*(1.04-(fresh?.36:.82)*smoothstep(.86,1.03,o));
    vec2 g=b.xy-vec2(-.34,.52);
    return c+mist*((fresh?.45:.8)*exp(-dot(g,g)*(fresh?45.:70.)));
  }
  // The dust of a dry week: one sees it against the sun. The blades keep their two fans half clear and leave a line where they turn.
  float polvere(vec2 xy){
    vec2 a=xy-vec2(-.652,.012),b=xy-vec2(-.042,.002);
    float ra=length(a),rb=length(b),A=atan(a.y,a.x),B=atan(b.y,b.x);
    float i=max(min(min(.892-ra,ra-.102),min(A-.037,1.621-A)*ra),min(min(.806-rb,rb-.091),min(B-.012,1.283-B)*rb));
    float macchie=textureLod(fields,xy*1.31,2.).g+textureLod(fields,xy*6.7,1.).b;
    return (mix(1.,.36+.16*sin(ra*860.+2.6*sin(ra*211.)),smoothstep(-.005,.007,i))+.8*exp(-i*i*7.e4))*(.35+.65*macchie);
  }
  vec4 glazing(bool door,vec3 V){
    float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
    vec2 largo=vec2(1.5*length(vec2(dFdx(st.x),dFdy(st.x))),.974*length(vec2(dFdx(st.y),dFdy(st.y)))); // metres in one point of the picture
    float rate=fresh?max(rainRate,.34*damp*step(snowRate,.002)):0.;
    if(!door&&edge>.197&&max(rate,rainRate)<=.002&&snowRate<=.002&&cracks==.0){
      float g=sunShaft(-V)*(1.-under);
      vec3 clean=vec3(.149,.202,.222)+keyLight*g*.172;
      return vec4(clean,.012+(fresh&&g>.01?.021*g*polvere(vec2((st.x-.5)*1.63,st.y*.974)):0.));
    }
    // A continuous tinted transition to the black ceramic surround.
    float rim=1.-smoothstep(.004,.024,edge);
    float border=max(1.-smoothstep(.003,.007,edge),.454*rim);
    vec2 xy=vec2((st.x-.5)*1.63,st.y*.974);
    if(fresh){
      vec2 e=vec2(.75-abs(st.x-.5)*1.5,.487-abs(st.y-.5)*.974);
      // The black edge of the screen is burnt in and ends in rows of dots of one to three millimetres. From the seat the eye does not part them: a soft end, a finger wide.
      // (Drawn one by one they stood four points apart: a lattice that swam while driving.)
      border=door?1.-smoothstep(.003,.007,edge):1.-smoothstep(.0085,.0265,min(e.x,e.y));
      rim=0.;
    }
    vec2 uv=door?localPos.zy:xy;
    vec4 droplets=texture2D(beads,uv*1.374);
    float mask=door?.244:mix(.36,.013,smoothstep(.018,.085,edge));
    float wet=mask*damp;
    float bead=0.;vec3 water=vec3(0.);
    vec2 clear=door||max(max(rate,rainRate),snowRate)<=.002?vec2(0.):max(traverse(xy,true),traverse(xy,false));
    if(rainRate>.002)wet=mix(wet,(door?.705:.89)-clear.x*.812,rainRate);
    if(rate>.002){
      // The blade takes them all; they come back one by one behind it. On
      // the doors the wind lays the tracks back along the car.
      float most=min(1.,rate*1.4),lay=cruise*1.35;
      vec2 at=door?mat2(cos(lay),sin(lay),-sin(lay),cos(lay))*uv:uv;
      vec4 b=sit(uv,0.,.0092,(fresh?.62:.42)*most,1.3,door),b2=sit(uv,.37,.0165,(fresh?.55:.4)*most,7.9,door),b3=run(at,2.7,(fresh?1.1:.55)*rainRate*most,door);
      if(b2.z>b.z)b=b2;
      if(b3.z>b.z)b=b3;
      bead=smoothstep(0.,clamp(2.4*fwidth(uv.y)/max(b.w,1e-4),.06,.9),b.z);
      if(bead>0.)water=through(b);
    }
    // Snow: soft flakes settle on the glass, melt to beads on the warm
    // pane and are pushed off by the blades, then gather again.
    float flake=0.,thaw=0.;
    if(snowRate>.002){
      wet=max(wet,(door?.3:.42)*snowRate*(1.-.8*clear.x));
      vec2 f=uv*vec2(43.,29.);
      vec2 c=floor(f),q=fract(f)-.5;
      float r1=hash21(c+3.1),r2=hash21(c+7.7),r3=hash21(c+11.3);
      float life=fract(r1+wetClock*(.045+.05*r3));
      float present=smoothstep(0.,.05,snowRate*(door?.25:.55)*(1.-.97*clear.y)+.012-r2)*smoothstep(0.,.05,life);
      vec2 o=(vec2(r2,r3)-.5)*.5;
      vec2 d=(q-o)/(.06+.12*r3*r3);
      float ang=atan(d.y,d.x);
      float rr=length(d)*(1.+.12*sin(ang*3.+r1*9.)+.08*sin(ang*7.+r3*13.));
      thaw=smoothstep(.45,1.,life);
      flake=(1.-smoothstep(.15,1.-.45*thaw,rr))*present*(.55+.45*r1);
    }
    float speck=droplets.b*wet;
    float glare=sunShaft(-V);
    float top=smoothstep(.825,.992,st.y);
    vec3 tint=mix(vec3(.149,.202,.222),vec3(.029,.151,.172),top);
    vec3 rgb=tint+keyLight*glare*(1.-under)*.172;
    float a=door?.045:.012+.05*top+.046*rim;
    float curved=dot(droplets.rg-.5,vec2(-.46,1.));
    vec3 spec=mix(vec3(.019,.032,.048),mist*1.23,smoothstep(-.088,.087,curved))*(1.-under*.69);
    rgb=mix(rgb,spec,smoothstep(.0,.486,speck));
    a+=speck*(fresh&&snowRate<=.002?.03:.437);
    rgb=mix(rgb,water,bead);
    a=mix(a,.97,bead);
    rgb=mix(rgb,(mist*1.45+.05)*(1.-under*.6),flake*(1.-.55*thaw));
    a+=flake*(.62-.4*thaw);
    if(fresh&&!door&&glare>.01)a+=.021*glare*(1.-under)*(1.-rate)*polvere(xy);
    if(!door){
      float ghostY=.124+.046*sin(st.x*8.373+.37);
      float arc=(1.-smoothstep(.0,.018,abs(st.y-ghostY)))*.026;
      float pad=(1.-smoothstep(.026,.193,st.y))*.036;
      a+=(arc+pad)*(1.-under)*(.65+.35*glare);
    }
    ${real?`if(cracks>.0){
      vec3 chiaro=mix(mist,vec3(.975,.992,1.),.4)*(1.-under*.55),nero=mix(vec3(.02,.028,.034),mist*.12,.5);
      if(door){
        // Tempered glass knows no cracks: whole, or all of it in crumbs. Most of them have gone, a ragged border still sticks in the frame.
        float forza=crepa[localPos.x<0.?4:5].z;
        if(forza>.39){
          vec2 m=vec2(min(st.x,1.-st.x)*1.2,min(st.y,1.-st.y)*.46);vec4 g=granelli(st*vec2(1.2,.46)*135.);
          float d=min(m.x,m.y),resta=.006+.05*pow(seme1(floor(st.x*23.)+floor(st.y*9.)*31.),3.)+.022*g.w+(st.y<.5?.012:0.);
          if(d>resta)return vec4(0.);
          return vec4(mix(chiaro*(.35+.6*g.w*g.w),nero,.55*g.z),.9);
        }
      }else{
        vec3 s=carInverse*sun;vec2 sole=normalize(vec2(s.x,dot(s.yz,vec2(.56,.83)))+1e-3),L=lastraVera.xy;float px=.75*max(largo.x*L.x/1.5,largo.y*L.y/.974);
        for(int i=0;i<4;i++){
          vec4 q=crepa[i];if(q.z<=0.||lastraVera.z>.5&&(st.x-.5)*(q.x-.5)<0.)continue;
          vec3 k=ragnatela((st-q.xy)*L,q.z,q.w,px,sole);
          strato(rgb,a,nero,min(.8,.7*k.y));strato(rgb,a,chiaro,min(.85,.75*k.x));strato(rgb,a,chiaro*.72,min(.88,k.z));
        }
      }
    }`:`if(cracks>.0){
      float panel=door?(localPos.x<0.?.6:.8):0.;
      vec2 chipUV=vec2(panel+(door?.2:.6)*st.x,st.y);
      vec3 chip=texture2D(fissures,chipUV).rgb;
      float feature=max(chip.r,chip.g);
      // Opposite edges of a fissure transmit different parts of the sky.
      // Keep the dark bevel legible through glare and fade it under cover.
      vec3 highlight=mix(mist,vec3(.975,.992,1.),.54)*(1.-under*.59);
      vec3 edgeTone=mix(vec3(.037,.062,.088),highlight,smoothstep(-.128,.104,chip.r-chip.g));
      float splinter=smoothstep(.012,.467,feature);
      rgb=mix(rgb,edgeTone,splinter);
      a+=splinter*(.43+.44*feature)+chip.b*.306;
    }`}
    // (One over the other, as layers: mixed by themselves, the half of it was a white veil along the pillar when the sun stood ahead.)
    if(fresh){float b=.985*border,all=a+b-a*b;rgb=(rgb*a*(1.-b)+vec3(.006,.0062,.0068)*b)/max(all,1.e-4);a=all;}
    else{rgb=mix(rgb,vec3(.023,.026,.031),border);a=mix(a,.983,border);}
    return vec4(rgb,min(a,.989));
  }
`

// One origin and its cracks. Every crack has its own dice and walks in steps of one length: under a stronger load the same picture only grows, line for line.
// (From one row of dice the whole net changed with every further touch, and a crack could become shorter again.)
export function fissures(x,y,strength,side,seed,door){
  const angle0=door?-.853:side<0?-.665:-Math.PI+.703
  const lines=[],step=8.7
  function filament(start,angle,dist,weight,level,seed){
    const rand=random(seed),pts=[start],n=Math.max(2,Math.round(dist/step))
    let xx=start[0],yy=start[1],a=angle
    for(let i=1;i<=n;i++){
      a+=(rand()-.5)*.35+.053*(angle-a)
      const theta=a+(rand()-.5)*.24,go=step*(.64+.65*rand())
      xx+=Math.cos(theta)*go
      yy+=Math.sin(theta)*go
      pts.push([xx,yy])
      const fork=rand(),turn=(rand()>.5?1:-1)*(.436+rand()*.674),reach=.18+.56*rand(),own=rand()*2**31|0
      if(level<2&&i>1&&i<n-1&&fork<(level?.05:.093))filament([xx,yy],a+turn,reach*dist*(1-i/n),weight*.614,level+1,own)
    }
    lines.push({pts,weight})
    return pts
  }
  const main=[]
  const deep=door?0:clamp((strength-.29)*1.61,0,1)
  const first=random(seed)(),born=3+strength*9
  // The next crack always opens in the widest gap (golden section), and bridges to its neighbours of that moment.
  for(let i=0;i<born;i++){
    const own=seed+7919*(i+1),rand=random(own),at=(first+i*.6180340)%1
    const length=(door?154:354+239*deep)*strength*(.318+rand()*.88)*Math.min(1,born-i)
    const pts=filament([x,y],angle0-1.42+at*2.87,length,.709+rand()*.759,0,own^0x5bd1e995)
    for(const sign of [-1,1]){
      let near=null;for(const m of main)if((m.at-at)*sign>0&&(!near||Math.abs(m.at-at)<Math.abs(near.at-at)))near=m
      if(!near||Math.abs(near.at-at)>.45)continue
      const dice=random(own+sign*31),room=.52*Math.min(pts.length,near.pts.length)
      for(let j=1;j<16;j++){
        const r=dice(),skip=dice()<.36,dx=(dice()-.5)*6,dy=(dice()-.5)*9,weight=.414+dice()*.516,index=Math.round((j+r)*(1.35+.11*j))
        if(index>=room)break
        if(skip)continue
        const start=pts[index],end=near.pts[index]
        lines.push({pts:[start,[(start[0]+end[0])*.5+dx,(start[1]+end[1])*.5+dy],end],weight})
      }
    }
    main.push({at,pts})
  }
  // The pane is almost twice as wide as it is high. A second glass ply
  // sends a few longer cracks diagonally inboard from the same scuttle
  // anchor. They reach above the dashboard after a hard corner impact.
  if(deep>0){
    for(let i=0;i<3;i++){
      const own=seed+104729*(i+1),rand=random(own)
      const elevation=(.47+i*.395)+(rand()-.5)*.24
      const angle=side<0?-elevation:elevation-Math.PI
      const trace=filament([x,y],angle,deep*(658+rand()*173),1.21+rand()*.53,0,own^0x5bd1e995)
      for(let j=2;j<trace.length-1;j++){
        const fork=rand(),turn=(rand()<.5?1:-1)*(.32+rand()*.57),reach=36+rand()*109,weight=.71+rand()*.4
        if(fork<=.13)filament(trace[j],angle+turn,deep*reach*(1-j/trace.length),weight,1,own+j*131)
      }
    }
  }
  return lines
}
function fracture(ctx,x,y,strength,side,seed,door){
  const lines=fissures(x,y,strength,side,seed,door)
  ctx.save()
  ctx.beginPath()
  ctx.rect(door?(side<0?1152:1536):0,0,door?384:1152,768)
  ctx.clip()
  ctx.globalCompositeOperation='lighter'
  ctx.lineJoin='round'
  for(const [color,dx,dy,w] of [['#00002b',0,0,2.4],['#00bf00',.96,.79,1.25],['#f10000',0,0,1.08]]){
    ctx.strokeStyle=color
    for(const {pts,weight} of lines){
      ctx.lineWidth=w*weight
      ctx.beginPath()
      for(const [xx,yy] of pts)ctx.lineTo(xx+dx,yy+dy)
      ctx.stroke()
    }
  }
  ctx.restore()
}

// One cycle is out and back. The motor and cabin audio share this clock.
// On leaving rain the blades complete the current cycle before parking.
export function advanceWiper(phase,lastTime,t,rain){
  const dt=t-lastTime
  const hz=.535+rain*.642
  if(rain>.003)return dt<0||dt>.45||lastTime<0?(t*hz)%1:(phase+dt*hz)%1
  if(phase>0&&dt>=0&&dt<.45&&phase+dt*.836<1)return phase+dt*.836
  return 0
}

export function createGlassState(u){
  const empty=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
  empty.needsUpdate=true
  let ctx=null,map=null
  const wing=new T.Vector2(),folds=[new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0)]
  const rig=[new T.Vector4(1,0,0,0),new T.Vector4(1,0,0,0)],rise=new T.Vector2()
  const uniforms={
    wingFold:{value:wing},foldA:{value:folds[0]},foldB:{value:folds[1]},
    wingRig:{value:rig},wingRise:{value:rise},
    fissures:{value:empty},cracks:{value:0},crepa:{value:Array.from({length:6},()=>new T.Vector4())},lastraVera:{value:new T.Vector3(1.5,.974,0)},rainRate:{value:0},wetClock:{value:0},snowRate:{value:0},
    lastra:{value:[new T.Vector4(),new T.Vector4()]},sweep:{value:0},phase:{value:0},cruise:{value:0},
    rill:{value:new T.Vector2(0,-.03)},lensScene:lensUniforms.lensScene,lensFrame:lensUniforms.lensFrame
  }
  let pending=[],guess=[],active=false,lastContact=null,lastTime=-1,phase=0,count=0
  let panes=null
  const loads=new Float64Array(8)
  function impact(hit){
    if(!hit||!hit.point||lastContact===hit)return
    lastContact=hit
    const [x,,z]=hit.point
    const side=hit.side||Math.sign(x)||-1
    const force=clamp(((hit.deltaV||0)-1.9)/13.1,0,1)
    if(force<.09)return
    active=true
    const headOn=z<-.74
    if(headOn){
      let slot=folds.find(f=>f.y>0&&Math.abs(f.x-x)<.26)
      if(!slot)slot=folds[0].y<folds[1].y?folds[0]:folds[1]
      if(force>=.32*slot.y){
        const mag=Math.min(1,Math.max(force,slot.y*.97)+Math.min(force,slot.y)*.253)
        slot.set(x,mag,clamp(-z*.716,1.229,1.705),8.1-4.9*mag)
      }
    }
    const sideHit=Math.abs(x)>.702&&z>-.914&&z<.35
    if(sideHit)wing[side<0?'x':'y']=Math.min(.83,wing[side<0?'x':'y']+force*.682)
    if((headOn||sideHit)&&force>.32&&count<4){
      const seed=((x*82941+z*26317+force*7919)|0)^((count+7)*12387)
      const strength=clamp((force-.15)/.85,.18,1)
      const door=sideHit&&side<0&&!headOn
      const xx=door?1193:side<0?72:843
      const yy=door?492:682
      guess.push([xx+Math.abs(seed%27),yy-Math.abs(seed%55),strength,side,seed,door])
      count++
    }
  }
  function repair(){
    for(const f of folds)f.set(0,0,0,0)
    for(const f of rig)f.set(1,0,0,0)
    rise.set(0,0)
    wing.set(0,0)
    pending=[];guess=[]
    panes=null
    loads.fill(0)
    count=0
    active=false
    lastContact=null
    uniforms.cracks.value=0
    for(const q of uniforms.crepa.value)q.set(0,0,0,0)
    if(ctx)ctx.clearRect(0,0,1920,768)
    uniforms.fissures.value=empty
  }
  // Real roads: the same places as outside (damage-glass.js), brought on to the pane of this cabin, whatever it is: the raked one of the sports cars, set higher and
  // wider for most, or the upright one of a truck (lastra). dove: where the cabin stands in the car {x,y,z,sx}, diviso: a post in the middle of the screen.
  function lastre(glass,id,dove){
    const Q=uniforms.crepa.value,L=uniforms.lastra.value,su=L[1].w>0,scars=glass?.scars;let n=0
    for(const q of Q)q.z=0
    if(!glass?.active){uniforms.cracks.value=0;return}
    if(su)uniforms.lastraVera.value.set(L[0].w+L[1].z,Math.hypot(L[1].x-L[0].y,L[1].y-L[0].z),dove?.diviso?1:0);else uniforms.lastraVera.value.set(1.45*(dove?.sx??1),.974,0)
    const seme=(x,y,z)=>semeDi(x,y,z)
    for(let i=0;i<8;i++){
      const {x:X,y:Y,z:Z,w}=scars[i];if(!w||i%4===1)continue
      if(i%4>1){const q=Q[2+i%4];if(w>q.z)q.set(.5,.5,w,seme(X,Y,Z));continue}
      if(n>3)continue
      const x=(X-(dove?.x??0))/(dove?.sx??1),y=Y-(dove?.y??0);let v=clamp((y-.773)/.558,0,1),u
      if(su){v=clamp((y-L[0].y)/(L[1].x-L[0].y),.16,.9);u=.5+.5*clamp((x-L[0].x)/(L[0].w+(L[1].z-L[0].w)*v),-.95,.95)}
      else for(let j=0;j<3;j++){const width=.815-(id===2?.178:.197)*v,a=clamp(x/width,-1,1),base=.773+.058*a*a,upper=1.331-.061*a*a;v=clamp((y-base-.009*Math.sin(v*Math.PI))/(upper-base),.17,.92);u=.5+a*.48}
      if(uniforms.lastraVera.value.z&&Math.abs(u-.5)<.06)u=u<.5?.44:.56
      Q[n++].set(u,v,w,seme(X,Y,Z))
      // (a hard blow bends the frame, and the other half of a divided screen goes from its own lower corner)
      if(uniforms.lastraVera.value.z&&w>.3&&n<4)Q[n++].set(u<.5?.5+.37*(1-u):.5-.37*u,.13,.72*w,seme(Y,X,Z))
    }
    uniforms.cracks.value=n||Q[4].z>.39||Q[5].z>.39?1:0
  }
  function alignMirrors(trim){
    for(let i=0;i<2;i++){
      const pose=rig[i],fold=trim?.folds[i],side=i?1:-1
      if(trim?.detached&(1<<i)){
        rise.setComponent(i,-2)
        continue
      }
      if(fold?.y>0){
        const p=trim.pivots[i],d=trim.shifts[i],c=fold.z,t=fold.w
        pose.set(c,t,p.x*(1-c)-p.z*t+d.x,p.z*(1-c)+p.x*t+d.z)
        rise.setComponent(i,d.y)
      }else if(!trim&&wing.getComponent(i)>0){
        const a=wing.getComponent(i),c=Math.cos(a),t=-side*Math.sin(a),x=.859*side,z=-.595
        pose.set(c,t,x*(1-c)-z*t,z*(1-c)+x*t)
        rise.setComponent(i,-a*.029)
      }else{
        pose.set(1,0,0,0)
        rise.setComponent(i,0)
      }
    }
  }
  function syncPanes(glass,id){
    if(!glass?.active){
      if(panes){
        if(ctx)ctx.clearRect(0,0,1920,768)
        uniforms.cracks.value=0
        uniforms.fissures.value=empty
        panes=null
      }
      return
    }
    // The exterior and interior have separate glass topology. Reproject the
    // exact rest-space impact points onto the curved cockpit glazing.
    const scars=glass.scars
    let changed=panes!==glass
    for(let i=0;i<8;i++){
      if(loads[i]!==scars[i].w)changed=true
      loads[i]=scars[i].w
    }
    pending.length=0
    if(!changed)return
    panes=glass
    if(ctx)ctx.clearRect(0,0,1920,768)
    uniforms.cracks.value=0
    uniforms.fissures.value=empty
    for(let i=0;i<8;i++){
      const {x,y,z,w}=scars[i]
      if(!w||i%4===1)continue
      const door=i%4>=2,side=x<0?-1:1
      let u=0,v=clamp((y-.773)/.558,0,1)
      for(let j=0;j<3;j++){
        const width=.815-(id===2?.178:.197)*v
        const a=door?side:clamp(x/width,-1,1)
        const base=.773+.058*a*a,upper=1.331-.061*a*a
        v=clamp((y-base-.009*Math.sin(v*Math.PI))/(upper-base),.043,.958)
        u=.5+a*.48
      }
      let xx=1152*u
      if(door){
        // The door mesh has additional samples near the A-pillar.
        const l=z+.611-.601*v+.029*Math.sin(v*Math.PI)
        const t=l<.14?l/.14:l<.53?1+(l-.14)/.39:2+(l-.53)/.78
        xx=(side<0?1152:1536)+384*clamp(t/3,.071,.932)
      }
      const seed=((x*82941+y*51627+z*26317)|0)^((i+7)*12387)
      pending.push([xx,768*(1-v),Math.max(.115,w),side,seed,door])
    }
  }
  function update(s,body,id,dove){
    if(active&&!body?.glass?.active&&!s.bodyWear&&!s.damage&&!s.wrecked)repair()
    // What the contact alone says about the pane counts only for a car without a body that knows better (damage-glass.js). That body hears of the blow after
    // this picture was made, so the guess waits for one: drawn at once it stood for a picture or two as white lightning over a third of the pane, and shrank then.
    if(guess.length&&!body?.glass)pending.push(...guess)
    guess.length=0
    if(s.contact)impact(s.contact)
    alignMirrors(body?.trim)
    if(real&&body?.glass){lastre(body.glass,id,dove);pending.length=0}else syncPanes(body?.glass,id)
    if(real&&pending.length){
      const Q=uniforms.crepa.value;for(const [xx,yy,w,,seed,door] of pending)if(!door){const q=Q.slice(0,4).find(q=>!q.z)??Q[3];q.set(xx/1152,1-yy/768,w,Math.abs(seed%997))}
      uniforms.cracks.value=1;pending=[]
    }
    if(pending.length){
      if(!ctx){
        const c=document.createElement('canvas')
        c.width=1920;c.height=768
        ctx=c.getContext('2d',{alpha:false})
        map=new T.CanvasTexture(c)
        map.name='Laminated windshield | impact fissures'
      }
      for(const p of pending)fracture(ctx,...p)
      uniforms.cracks.value=1
      uniforms.fissures.value=map
      map.needsUpdate=true
      pending=[]
    }
    const rain=clamp(u.rain?.value??0,0,1),t=s.time??0,snow=clamp(u.snowfall?.value??0,0,1)
    phase=advanceWiper(phase,lastTime,t,Math.max(rain,.55*snow))
    uniforms.snowRate.value=snow
    lastTime=t
    uniforms.phase.value=phase
    uniforms.sweep.value=(1-Math.cos(phase*Math.PI*2))*.5
    uniforms.rainRate.value=rain
    uniforms.wetClock.value=t%2048
    uniforms.cruise.value=clamp(Math.abs(s.vel||0)/54,0,1)
    // Gravity against the wind on the raked pane, in metres per second.
    const v=Math.abs(s.vel||0),r=uniforms.rill.value
    r.y=clamp((v*v-190)*.00055,-.05,.75)
    r.x=(r.x+r.y*Math.min(.1,Math.max(0,t-(update.t??t))))%1000
    update.t=t
  }
  return {uniforms,impact,repair,update}
}
