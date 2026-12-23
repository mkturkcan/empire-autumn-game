// materia: what the tagged materials of a vehicle from 27 on are made of. One table for the paint of whole cars (vernice.js, both games) and for
// their far forms (sosta.js). Who builds a body picks a number; everything a number does stands here.
//   [red, green, blue, roughness, metal, drawing, strength of it, what age does]   colours linear
// drawing: 0 none, 1 brushed, 2 diamond plate, 3 cast, 4 flowers of zinc, 5 reflecting sheet, 6 weave, 7 boards, 8 turned on a lathe, 9 dots along a pane,
//   10 honeycomb, 11 radiator, 12 cups with diodes, 13 behind a clear cover, 14 hide, 15 steel that ran hot
// age: 0 nothing, 1 rust, 2 pale oxide, 3 pits and tea stains
export const materie={
  27:[.62,.63,.61,.3,0,0,0,1],      // white enamel
  28:[.6,.5,.03,.28,0,5,.9,0],      // yellow reflecting sheet
  29:[.36,.012,.01,.28,0,5,.5,0],   // red reflecting sheet
  30:[.15,.147,.14,.55,.35,3,.35,1],// worn grey steel
  31:[.98,.7,.24,.34,.55,3,.12,0],  // gold leaf (as pure metal it mirrored the dark wood and could not be read from ten metres)
  32:[.62,.625,.635,.3,1,1,1,2],    // brushed aluminium
  33:[.56,.565,.575,.36,1,2,1,2],   // diamond plate
  34:[.045,.043,.04,.72,0,3,1,1],   // cast iron
  35:[.47,.45,.42,.3,1,1,2.2,1],    // blade steel
  36:[.48,.49,.5,.45,.8,4,1,2],     // galvanised
  37:[.66,.67,.66,.28,0,5,1,0],     // white reflecting sheet
  38:[.5,.46,.37,.95,0,6,1,0],      // canvas hose
  39:[.78,.5,.19,.18,1,3,.12,3],    // brass
  40:[.024,.0235,.023,.72,0,3,.15,0],// old rubber
  41:[.17,.155,.13,.85,0,7,1,0],    // weathered boards
  42:[.1,.04,.017,.88,0,3,1,1],     // rusty steel
  43:[.018,.018,.018,.42,0,3,.12,1],// chassis black
  44:[.1,.075,.045,.42,0,14,1,0],   // seat vinyl
  45:[.02,.021,.022,.06,0,13,0,0],  // clear cover, nothing modelled behind it
  46:[.3,.3,.3,.15,0,12,1,0],       // diodes in their cups
  47:[.58,.585,.59,.13,1,3,.04,3],  // polished stainless
  48:[.36,.31,.25,.95,0,3,2.2,0],   // sand and salt
  49:[.535,.53,.522,.3,1,1,.8,3],   // brushed stainless, a whole body of it
  50:[.6,.605,.615,.3,1,0,0,2],     // satin aluminium
  51:[.0125,.0127,.013,.34,0,0,0,0],// satin black trim
  52:[.006,.006,.006,.05,0,9,1,0],  // black dotted edge of a pane
  53:[.64,.645,.655,.22,1,8,1,0],   // machined wheel face
  54:[.01,.0105,.011,.09,0,0,0,0],  // black pocket between
  55:[.86,.87,.88,.1,1,13,0,0],     // mirror bowl of a lamp
  56:[.02,.022,.03,.03,0,13,1,0],   // projector ball
  57:[.011,.0112,.0115,.3,0,13,2,0],// black housing of a lamp
  58:[.017,.017,.018,.92,0,6,.6,0], // canvas top
  59:[.022,.021,.021,.4,0,14,.6,0], // leather
  60:[.004,.0045,.006,.06,0,0,0,0], // display
  61:[.6,.595,.585,.14,1,15,.07,3], // exhaust tip
  62:[.74,.745,.74,.3,0,0,0,0],63:[.011,.0112,.0118,.26,0,0,0,0],64:[.7,.42,.06,.3,0,0,0,0], // vinyl: white, black, gold yellow
  65:[.56,.565,.575,.11,1,3,.07,3], // aged chrome
  66:[.1,.3,.22,.1,0,0,0,0],        // cut edge of a pane
  67:[.01,.0103,.011,.28,0,10,1,0], // honeycomb grille
  68:[.1,.1,.102,.5,.6,11,1,0],     // radiator core
  69:[.0108,.011,.0114,.55,0,0,0,0],// low gloss black of a bonnet of 1969
}
const first=27,count=Object.keys(materie).length,n=x=>{const s=(+x).toFixed(4).replace(/0+$/,'').replace(/^0(?=\.)/,'');return s==='.'?'0.':s},row=(from,to)=>Object.values(materie).map(r=>`vec4(${r.slice(from,to).map(n).join()})`).join()
// Expects: fields, dLx, dLy, vWheel, vLocal, modelMatrix, hash33, sat, sq, safeNorm. px: metres a pixel. eta: age 0..1. curva: how round the sheet is here, 1 / metres (edges some hundred).
export const materiaGLSL=/*glsl*/`
const vec4 TINTA[${count}]=vec4[${count}](${row(0,4)});
const vec4 FORMA[${count}]=vec4[${count}](${row(4,8)});
vec4 fibra=vec4(0.); // which way a grain runs, w: there is one
float rinvio=0.,fritta=0.,diodo=0.; // throws headlamps back; black dots on glass; the chip of a diode
vec2 mQ,mX,mY;
vec4 rum(vec2 s,float o){return textureGrad(fields,mQ*s+o,mX*s,mY*s);}
// Enamel burnt onto the inside of the glass: solid along the frame, dots that shrink towards the clear.
void punti(vec3 p,vec3 a,float px,inout int m,inout float occ){
  vec2 g=(a.y>max(a.x,a.z)?p.zx:a.x>a.z?p.zy:p.xy)/.0036;g.x+=.5*mod(floor(g.y),2.);g=fract(g)-.5;float r=.8*sqrt(sat(occ)),e=max(px/.0036,.02);
  fritta=mix(1.-smoothstep(-e,e,length(g)-r),min(1.,3.*r*r),smoothstep(.25,.6,e));m=1;occ=1.;
}
vec3 materia(inout int m,vec3 p,vec3 n,float px,float eta,float curva,float umido,inout float occ,inout vec3 N,out float rough,out float metal){
  int i=clamp(m-${first},0,${count-1});
  vec4 A=TINTA[i],B=FORMA[i];
  vec3 base=A.rgb,a=abs(n);
  int k=int(B.y+.5);
  rough=A.a;metal=B.x;
#if defined(RICCO)||!defined(LEGGERO)
  // u runs along the car on top and flanks, across it on faces that look ahead or back; v the other way.
  bool su=a.y>max(a.x,a.z),fi=a.x>a.z;
  mQ=su?p.zx:fi?p.zy:p.xy;mX=su?dLx.zx:fi?dLx.zy:dLx.xy;mY=su?dLy.zx:fi?dLy.zy:dLy.xy;
  vec3 tu=su||fi?vec3(0.,0.,1.):vec3(1.,0.,0.),tv=su?vec3(1.,0.,0.):vec3(0.,1.,0.);
  vec2 pend=vec2(0.); // slope of the drawing
  vec4 lento=rum(vec2(1.7),.13);
  float spigolo=smoothstep(60.,260.,curva)*(1.-smoothstep(.0015,.004,px));
  if(k==1){
    // Lines a hand long: what the eye still tells apart from some metres are bundles of them, a few millimetres to a centimetre wide.
    // (Rolled steel, a whole body of it: finer, an arm long, and even all over. With the clouds of a worn plate in it it looked like concrete.)
    vec4 passo=m==49?vec4(.09,8.3,.5,61.):vec4(.35,5.3,1.3,27.);
    float riga=(rum(passo.xy,.1).b+rum(passo.zw,.37).b-1.)*B.z;
    base*=1.+.32*riga;rough=clamp(rough*(1.+.3*riga+(m==49?.08:.5)*(lento.g-.5)),.12,.8);fibra=vec4(tu,1.);
    if(m==49){
      // (The sheet is not quite flat. And every panel came from another place of the coil: a shade lighter or darker, its grain a degree or two askew.
      // Flank: the two doors and what lies before and behind them; the lid behind, the bonnet, what frames them.)
      pend=(rum(vec2(.5,.75),.6).rg-.5)*.05;
      vec3 q=hash33(vec2(fi?step(-1.13,p.z)+step(-.02,p.z)+step(1.02,p.z)+4.*step(1.05,p.y)+17.*step(0.,p.x):su?8.+step(p.z,-1.7)*step(abs(p.x),.75):10.+step(abs(p.x),.792)+2.*step(0.,p.z),3.7));
      base*=.97+.06*q.x;fibra.xyz+=tv*(.07*(q.y-.5));
    }
  }else if(k==2){
    vec2 g=mQ/.038,c=floor(g);bool gira=mod(c.x+c.y,2.)>.5;g=(g-c-.5)*.038;if(gira)g=vec2(g.y,-g.x);
    float f=1.-sq(g.x/.0155)-abs(g.y)/.0048,s=sat((f+.15)/.75),vicino=1.-smoothstep(.003,.009,px);
    vec2 d=vec2(-2.*g.x/.00024,-sign(g.y)/.0048)*(.0014*8.*s*(1.-s));pend=(gira?vec2(-d.y,d.x):d)*vicino*step(.002,s)*step(s,.998);
    s*=vicino;base*=mix(.72+.3*lento.b,1.2,s);rough=mix(rough+.12*(lento.g-.3),.24,s);occ*=mix(1.,.82,vicino*(1.-s)*smoothstep(-.9,-.1,f));
  }else if(k==3||k==15){
    float vicino=1.-smoothstep(.0012,.0045,px);
    pend=(rum(vec2(6.),.3).ba-.5)*(.9*B.z*vicino);rough=clamp(rough*(1.+.5*(lento.g-.5)),.05,1.);base*=1.+min(B.z,1.)*.5*(lento.b-.5);
    if(m==34)rough=mix(rough,.36,smoothstep(.56,.68,lento.g));
    if(k==15){float caldo=sat(eta*1.6+.5*(lento.g-.5));base*=mix(mix(vec3(1.),vec3(1.02,.82,.52),smoothstep(.05,.35,caldo)),vec3(.5,.45,.85),smoothstep(.45,.85,caldo))*mix(.12,1.,smoothstep(.1,.55,occ));rough=mix(.7,rough,smoothstep(.1,.5,occ));}
  }else if(k==4){
    // Each crystal lies a little differently.
    vec2 g=mQ/.0095,c=floor(g-.5);float d0=9.;vec3 id=vec3(.5);
    for(int j=0;j<4;j++){vec2 o=c+vec2(j&1,j>>1);vec3 h=hash33(o+31.);o+=.5+.8*(h.xy-.5)-g;float d=dot(o,o);if(d<d0){d0=d;id=h;}}
    float vicino=1.-smoothstep(.003,.008,px);base*=1.+(id.z-.5)*.34*vicino;pend=(id.xy-.5)*.16*vicino;rough*=1.+.4*(id.x-.5)*vicino;
  }else if(k==5){
    rinvio=B.z;vec2 c=abs(fract(mat2(.7071,.7071,-.7071,.7071)*mQ/.0031)-.5);base*=1.-.2*(1.-smoothstep(.0004,.0014,px))*step(.42,max(c.x,c.y));
  }else if(k==6){
    float vicino=1.-smoothstep(.0004,.0016,px);vec2 w=mQ*3141.6;pend=vec2(cos(w.x+floor(mQ.y*1000.)*3.1416),cos(w.y))*.3*vicino*B.z;
    base*=.72+.56*lento.b+.2*(rum(vec2(11.),.4).a-.5);
  }else if(k==7){
    float vena=.6*rum(vec2(.9,15.),.2).b+.4*rum(vec2(2.3,61.),.5).a;base*=(.55+.9*vena)*mix(.4,1.,smoothstep(.3,.38,vena));pend.y=(vena-.5)*.5;
  #ifndef COACH_SKIN
  }else if(k==8){
    float r=max(length(p.yz),1.e-3);tu=vec3(0.,-p.z,p.y)/r;fibra=vec4(tu,1.);base*=1.+.22*(textureLod(fields,vec2(r*41.,.3),max(0.,log2(42000.*px))).b-.5);
  #endif
  #ifndef RICCO
  }else if(k==9){
    punti(p,a,px,m,occ); // (a strong Mac: never here, glass has a program of its own)
  #endif
  }else if(k==10){
    const vec2 H=vec2(1.,1.7320508);vec2 g=mQ/.012,b=mod(g,H)-.5*H,c=mod(g-.5*H,H)-.5*H;b=abs(dot(b,b)<dot(c,c)?b:c);
    float e=.5-max(b.x,dot(b,vec2(.5,.8660254))),v=px/.012,buco=mix(smoothstep(.07-v,.07+v,e),.72,smoothstep(.2,.5,v));base*=mix(1.,.12,buco);occ*=mix(1.,.1,buco);rough=mix(rough,.8,buco);
  }else if(k==11){
    float v=px/.0095,t=abs(fract(mQ.y/.0095)-.5),tubo=mix(smoothstep(.34-v,.34+v,t),.3,smoothstep(.2,.5,v));base*=mix(.35+.5*lento.b,1.3,tubo);occ*=mix(.45,.9,tubo);
  }else if(k==12){
    vec2 g=fract(mQ/.012)-.5;float r=length(g),v=px/.012,vicino=1.-smoothstep(.2,.5,v);diodo=mix(.12,1.-smoothstep(.13-v,.13+v,r),vicino);
    pend=g*-1.6*vicino*step(.16,r);base=mix(vec3(.62,.63,.64),vec3(.72,.6,.18),diodo);metal=1.-diodo;occ*=mix(1.,1.-.75*smoothstep(.4,.5,r),vicino);
  }else if(k==14){
    pend=(rum(vec2(13.),.3).ba-.5)*(.5*B.z*(1.-smoothstep(.0006,.002,px)));base*=.8+.4*lento.b;
    if(m==44)base*=wheelFinish.w==13.?vec3(.75,.85,.62):wheelFinish.w==20.?vec3(.17,.22,.36):vec3(1.05,.68,.5);
  }
  // --- Age: rust, bloom of zinc and aluminium, pits and tea stains, in patches that grow together.
  if(eta>.004&&B.w>.5&&k!=15&&m!=49){
    float grana=.6*lento.b+.4*rum(vec2(7.3),.7).a,e=smoothstep(0.,.2,grana-(.8-.66*eta));
    if(B.w<1.5){base=mix(base,mix(vec3(.17,.064,.022),vec3(.052,.027,.018),smoothstep(.35,.62,lento.g)),e);rough=mix(rough,.88,e);metal*=1.-e;pend+=(rum(vec2(9.),.3).ba-.5)*.5*e;}
    else if(B.w<2.5){base=mix(base,vec3(.4,.41,.41),.7*e);rough=mix(rough,.72,e);metal*=1.-.75*e;}
    else{base=mix(base,vec3(.2,.105,.05),.6*e);rough=mix(rough,.5,.7*e);metal*=1.-.6*e;}
  }
  // What rubs against hands, straps and stones is bare or grey at its edges.
  if(m==40||m==51)base+=.02*spigolo;
  else if(m==30||m==34||m==35||m==43){base=mix(base,vec3(.42,.41,.4),spigolo*(.25+.5*eta));metal=mix(metal,1.,spigolo*(.25+.5*eta));rough=mix(rough,.35,.6*spigolo);}
  if(rough>.35&&metal<.5){base*=mix(1.,.55,umido);rough=mix(rough,.22,.8*umido);}
  N=safeNorm(N+mat3(modelMatrix)*(tu*pend.x+tv*pend.y));
  if(fibra.w>0.)fibra.xyz=mat3(modelMatrix)*fibra.xyz;
#endif
  return base;
}
#if defined(RICCO)||!defined(LEGGERO)
// The sun on a grain: narrow along the lines, wide across them.
float seta(vec3 H,vec3 N,vec3 T,float al,float ac){float x=dot(H,T)/al,y=dot(H,cross(N,T))/ac,z=dot(H,N),q=max(x*x+y*y+z*z,1.e-3);return 1./(3.14159265*al*ac*q*q);}
#endif
`

// --- Lacquer ---------------------------------------------------------------------
// What kind a colour is, for uniform lacca. x: a solid colour, without flakes. y: candy, a clear red over silver. z: enamel that has worked for years, chalked by the
// sun. w: 1 bare steel, 2 matt film (kinds in fleet.js for the traffic, the finish in officina.js for the player), 3 pearl white.
const smalti={plow:.5,bus:.35,farm:1,fire:.22},unite=/^#(e7e8e5|dcdcd8|e4e3de|0b0c0e|b9bcbd|c9a227|8a7d5c|8c8a80)$/,perle=/^#(ecebe4|e9ebec|e4e1d8)$/,caramelle=/^#(8d1018|8a1420|6f1223)$/
export function laccaDi(v,tint,kind,file){
  const hex=typeof tint==='string'?tint.toLowerCase():'',old=smalti[file]??0
  return v.set(old?1:hex==='#0b0c0e'?.85:unite.test(hex)?1:0,!old&&caramelle.test(hex)?1:0,old,kind==='steel'?1:kind==='film'?2:!old&&perle.test(hex)?3:0)
}
export const laccaGLSL=/*glsl*/`
uniform vec4 lacca;
float gesso=0.; // chalk at this place
// Candy: the light goes through clear red twice, the flatter one looks the longer the way: from bright red to nearly black, and always red. (A small power of each
// channel by itself let the blue of the sky through.)
vec3 candito(vec3 base,float giro){return base*(1.15*pow(max(base.r,max(base.g,max(base.b,1.e-3))),.9*giro-.38));}
#if defined(RICCO)||!defined(LEGGERO)
// Old enamel in the sun turns to chalk: paler, duller, most of it where it looks up, uneven like a table wiped with a wet cloth.
vec3 smalto(vec3 c,vec3 n){
  if(lacca.z<=0.||vWheel.x>=0.)return c;
  // (Wide soft clouds only: with grain of a few centimetres in it the reflections broke into flakes, as if the lacquer were coming off.)
  float k=texture2D(fields,vec2(vLocal.z+.6*vLocal.x,vLocal.y+.7*vLocal.x)*.31).g;
  gesso=lacca.z*smoothstep(-.1,1.1,1.3*(k-.5)+.35+.6*max(n.y,0.));
  return mix(c,c*.78+(lumen(c)*.17+.016)*vec3(1.12,1.,.8),.7*gesso); // (warm: with a neutral grey a red wing turned violet under the blue of the sky)
}
// No lacquer is as flat as glass. The sheet under it was pressed and welded: waves as long as a forearm, which bend the edge of a mirrored house and never break
// it (waves of a noise picture did: at twelve metres a slope of three in a thousand moves the image by the width of a hand, and a grain finer than that tears it).
// Close by the skin itself shows, dried in ripples of a few millimetres, the peel of an orange; from farther off all it does is to blur (pelle, in octaves).
// More of both on lorries than on cars of today.
vec3 buccia(vec3 n,float px){
  float v=step(.001,lacca.z),k=1.-smoothstep(.0006,.002,px);
  vec2 q=vec2(vLocal.z+.71*vLocal.x,vLocal.y+.71*vLocal.x);
  vec3 w=mix(.0011,.0042,v)*vec3(sin(q.x*7.3+2.*sin(q.y*2.9)),sin(q.y*8.9+1.3*sin(q.x*2.3+.7)),sin(q.x*5.7-q.y*3.1));
  #ifdef LITE
  if(k>0.)w+=k*mix(.0022,.0036,v)*(texture2D(fields,q*31.3).rga-.5); // (the player's car of the full game has it already)
  #endif
  gesso+=.22*v*(1.-k); // (a fifth of what full chalk does)
  return safeNorm(n+mat3(modelMatrix)*w);
}
#endif
// Blue sky in the clear coat over a red or orange ground makes violet: under the lid of a red car the whole tail had that colour. The eye knows the lacquer for red and
// takes the sky in it for white, a good photograph shows it so.
vec3 cieloSuRosso(vec3 e,vec3 base){
  return mix(e,vec3(lumen(e)),.85*sat(1.5*(base.r-base.b)/max(base.r,.02)-.3)*smoothstep(0.,.3,(e.b-e.r)/max(e.b,.02)));
}
// The glass roof of the two electric cars (23 and 25) is coated against the heat of the sun: it mirrors more than glass does, violet, and copper where one looks along
// it. su: how much the pane looks up, f: Fresnel's fifth power, F: its share, raised here.
vec3 tetto_(float su,float nv,float f,inout float F){
  float k=wheelFinish.w==23.||wheelFinish.w==25.?smoothstep(.75,.88,su):0.;
  F=mix(F,.09+.91*f,k);
  return mix(vec3(1.),mix(vec3(1.15,.8,1.4),vec3(1.4,1.02,.74),smoothstep(.15,.8,1.-nv)),k);
}
// Age and dirt where the model says so (usura): rust out of seams and round bolts where the paint has gone, dust and dried spray behind wheels; wet it is dark, in
// winter it is salt. luce: the light on a dull white sheet there.
vec3 segni(vec3 c,bool dipinto,vec2 u,float umido,vec3 luce){
  if(u.x+u.y<.006)return c;
  vec2 q=vec2(vLocal.z+.6*vLocal.x,vLocal.y+.5*vLocal.x);
  vec4 k=texture2D(fields,q*1.3),j=texture2D(fields,q*7.1+.3);
  if(dipinto)c=mix(c,mix(vec3(.17,.064,.022),vec3(.05,.026,.018),smoothstep(.35,.62,k.g))*luce,smoothstep(0.,.16,.6*k.b+.4*j.a-(.82-.68*u.x)));
  float d=sat(u.y*(.35+.9*k.r+.7*(j.b-.5))+.25*u.y*u.y);
  return mix(c,mix(mix(vec3(.17,.15,.125),vec3(.07,.062,.052),umido),vec3(.4,.39,.385),.7*snowCover)*luce,.9*d);
}
`

export const lampiGLSL=/*glsl*/`
// --- Lamps by day ---
#if defined(LASTRE)||!defined(LEGGERO)
// The clear cover over a lamp is not in the model; the corners of what stands behind it carry its normal. What it mirrors lies over them.
vec3 coperchio(vec3 dentro,vec3 P,float h,vec3 V,float px,float shade){
  vec2 q=vFaro.xy;
  if(dot(q,q)<1.e-3)return dentro;
  vec3 n=mat3(modelMatrix)*vec3(q,(vLocal.z<0.?-1.:1.)*sqrt(max(1.-dot(q,q),0.)));
  float nv=max(dot(n,V),.02),nl=max(dot(n,sun),0.),F=.05+.95*pow5(1.-nv);
  return dentro*(1.-F)*.92+nitida(P,h,reflect(-V,n),0.,vec3(4.*px,0.,0.),vec3(0.,4.*px,0.))*F
    +lampo(keyLight*(3.14159*nl*shade*(1.-smoothstep(.15,.7,rainCloud))*min(ggx(sat(dot(n,normalize(V+sun))),.03)*smithV(nv,nl,.03),4e3)*F),4.);
}
// What shows in a lamp that is off. palla: the lens of a projector holds the world upside down, dim and a little blue, sky at its lower edge.
// lente: through a coloured lens one looks into a box of bright cups three centimetres deep; where its wall is seen flat the colour is deep.
// parabola: behind plain glass a mirror bowl with upright ribs, the bulb before its middle. vFaro.xy is the place in the lamp, -1 to 1.
vec3 spento(int m,vec3 P,float h,vec3 V,vec3 N,float nv,vec3 amb,float px){
  mat3 M=mat3(modelMatrix);vec3 e=V*M,ax=vec3(0.,0.,vLocal.z<0.?-1.:1.),n,k;float lod=cubeTop-4.2;
  if(m==56){
    float c=max(dot(N,M*ax),0.);
    n=2.*c*(M*ax)-N;k=vec3(.34,.38,.46)*smoothstep(.15,.75,c);lod+=.4;
  }else if(m==10){
    vec2 at=vFaro.xy,g=e.xy/max(abs(e.z),.3),q=at-g*.7*max(1.-dot(at,at),0.);q=at-g*.7*max(1.-dot(q,q),0.);
    float r=min(dot(q,q),1.),b=dot(q+g*.35,q+g*.35);
    n=M*normalize(vec3(-1.4*q.x+.5*(1.-smoothstep(.0015,.0045,px))*sin(vLocal.x*620.),-1.4*q.y,ax.z));k=vec3((.35+.45*r)*mix(1.,.45,1.-smoothstep(.02,.035,b)));
  }else{
    vec3 f=normalize(vFace),a=abs(f),q=vLocal-e*min(.03/max(dot(e,f),.2),.08);
    bool su=a.y>max(a.x,a.z),lato=a.x>a.z;
    vec2 c=(fract((su?q.xz:lato?q.zy:q.xy)/.026)-.5)*(1.-smoothstep(.005,.013,px));
    n=safeNorm(N-M*(su?vec3(c.x,0.,c.y):lato?vec3(0.,c.y,c.x):vec3(c,0.))*2.4);
    k=pow(m==7?vec3(.62,.012,.008):m==12?vec3(.012,.08,.6):vec3(.86,.26,.008),vec3(.75+.9*(1.-nv)));return k*(mondo(P,h,reflect(-V,n),lod)*(.75-1.1*dot(c,c))+amb*.1);
  }
  return mondo(P,h,reflect(-V,n),lod)*k;
}
float fuori(){return dot(vFaro.xy,vFaro.xy);} // how far from the middle, squared
// Which of them: a bowl is at least five centimetres high, or it is a strip of light and no lamp of that kind.
// (A bulb in a bowl have the cars from before the diodes. On the others the same number is a strip of light.)
bool lampadina(){return wheelFinish.w>5.5&&wheelFinish.w<20.5&&wheelFinish.w!=12.&&wheelFinish.w!=15.;}
bool conca(int m){return m==10&&vLocal.z<0.&&abs(vFaro.z)>.55&&vFaro.w>.1&&lampadina();}
bool spenta(int m){return m==56||m==12||m==13||m==7&&(vLocal.z<0.||vFaro.w>.94)||conca(m);}
// And lit: hot in the middle where the wire is, the upright ribs of the glass draw the light apart, the rim stays a dim mirror. Only who stands in its beam sees all of
// the bowl full of light. (With the same light all over it was a white paper disc.)
float ardente(vec3 V,float px){
  float r=fuori(),asse=pow(max(-(V*mat3(modelMatrix)).z,0.),24.);
  return mix(.04+2.2*exp(-14.*r)+.3*exp(-2.2*r),.8,.4*asse)*(1.-(1.-smoothstep(.0015,.0045,px))*(.33+.1*r)*(1.+sin(vLocal.x*620.)));
}
// Behind a clear cover the ball of the projector throws the light, its bowl and the black round it catch some. (On bowls the corners carry the normal of a round glass
// before them: near its middle stands the bulb.)
// From ten metres on glare fills the whole lens, for an eye and for a camera: without that an oncoming car stood there unlit, with one white dot in each lamp.
float dietroVetro(int m,vec3 V,vec3 N){
  float c=max(dot(N,V),.001),asse=pow(max(-(V*mat3(modelMatrix)).z,0.),16.),via=smoothstep(.003,.012,min(length(dLx),length(dLy)));
  if(m==56)return mix(pow(c,24.),1.,.7*via)*(.35+3.*asse)+.13*c;
  float colma=via*(.1+asse);
  return m==55?.05+.9*colma+(lampadina()?1.9*exp(-56.*fuori()):0.):.012+.25*colma;
}
// Amber: prisms five millimetres apart, the lamp stands behind the middle.
float prismi(float px){return (1.-.3*min(1.,fuori()))*(1.-(1.-smoothstep(.0012,.0035,px))*.24*(1.+cos(vLocal.y*1260.)));}
#endif
`
