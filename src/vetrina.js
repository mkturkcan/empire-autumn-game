// Real routes: what stands behind the glass of a shop. A GLSL chunk for the
// window branch of src/real-casa.js, one room behind the whole front: a back
// wall with shelves (each unit its own height and pitch), rails of clothes,
// pictures or a menu board, two rows of furniture standing free in the room
// at their own depth, and in the window itself a floor at sill height with
// things on blocks. By day the daylight reaches the things in the window and
// dies off behind them, so the glass is dark and mirrors the street; in the
// evening the lamps show the whole room.
// Trades: 1 to eat, 2 clothes, 3 pictures and old things, 4 goods on shelves.
// Fifteen displays: 1 cafe curtain, 2 dress forms, 3 easels, 4 cartons,
// 5 booths and a menu, 6 dark bar, 7 boots and jackets, 8 frosted band and
// plants, 9 antiques, 10 books, 11 bottles, 12 tools and pails, 13 blinds and
// listings, 14 papered over (only a shop without a name), 15 October.
// A builder asks mostra() for the window style: 16*display + 5 plain, +1 with
// papers taped to the pane, +2 with an OPEN sign in tubes.
export const GENERI={mangiare:1,vestiti:2,quadri:3,merce:4}
// what a shop sells, from its name and the line under it
export const genere=t=>/cafe|diner|restaurant|tavern|pizz|coffee|beans|brew|donut|juice|bar\b|ice cream|dining|chocolat|margarita|pantry|chez/i.test(t)?1
  :/outfit|fly shop|cloth|cleaner|valet|dance|beauty|salon|\bski\b|sport/i.test(t)?2
  :/galler|antique|book|candle|souvenir|bazaar|gift|pixie|bones|craft|rustic|foundation|insurance|properties|barber/i.test(t)?3
  :/store|market|deli|grocer|liquor|hardware|pharmacy|smoke|general|rx\b/i.test(t)?4:0
const PROPRIE=[[/liquor|wine|spirits/i,[11]],[/book/i,[10]],[/insurance|propert|foundation|bank|realty|travel/i,[13]],[/hardware|supply|lumber/i,[12]],[/antique|bazaar|pixie|bones/i,[9]],[/galler/i,[3]],[/outfit|fly shop|\bski\b|sport/i,[7]],[/salon|beauty|barber|dance|cleaner|valet|pharmacy/i,[8]],[/tavern|brew|\bbar\b/i,[6]],[/pizz|diner|restaurant|margarita|chez/i,[5,1]],[/cafe|coffee|beans|juice|donut|chocolat|ice cream/i,[1,5]]]
const PER=[[13,12,8,15,14,3],[1,5,6,15],[2,7,8,15],[3,9,10,15],[4,12,15,9]],NEUTRE=[8,15,13,10,9,3,1,4,2]
const dati=new Map(),posti=[]
// the display of the shop at (x,z): what suits its name, and no display twice
// within 100 m as long as there is another one. Asked again (the far copy of
// the same house) it answers the same.
export function mostra(testo,x,z){
  const key=Math.round(x)+' '+Math.round(z);if(dati.has(key))return dati.get(key)
  const via=n=>posti.reduce((m,p)=>p[2]===n?Math.min(m,Math.hypot(p[0]-x,p[1]-z)):m,1e4),nome=(testo||'').trim(),fine=nome?NEUTRE:[14,...NEUTRE]
  const scelte=[...new Set([...(PROPRIE.find(([re])=>re.test(nome))?.[1]??[]),...PER[genere(nome)],...fine])].filter(n=>n!==14||!nome)
  let n=scelte.find(q=>via(q)>100);if(n==null)n=scelte.reduce((a,b)=>via(b)>via(a)+8?b:a)
  posti.push([x,z,n]);dati.set(key,16*n+5);return 16*n+5
}
export const mostre=posti
export const vetrina=/* glsl */`
// shop colours: kraft, oxblood, slate, cream, bottle green, ochre, white, black
vec3 tinta(float k){return k<.2?vec3(.36,.25,.14):k<.32?vec3(.22,.05,.038):k<.45?vec3(.075,.11,.155):k<.6?vec3(.5,.44,.34):k<.71?vec3(.05,.1,.055):k<.82?vec3(.38,.22,.055):k<.93?vec3(.56,.55,.51):vec3(.035);}
float tondo(float r){return .32+.78*sqrt(max(0.,1.-r*r));}
// goods standing in a row: p from the lower left corner of a compartment,
// high its clear height, s the row; a = cover
vec4 merce(vec2 p,float high,vec2 s,float px){
  float f=h12(s+.71),sort=h12(s+2.9),w=sort<.34?mix(.065,.12,f):sort<.62?mix(.04,.2,f*f):sort<.8?mix(.24,.34,f):mix(.11,.24,f);
  float c=floor(p.x/w),u=(fract(p.x/w)-.5)*w,g=floor(c/(2.+floor(3.*h12(s+9.1)))),k=h12(vec2(g*1.7+s.y*3.1,s.x*17.+s.y)),j=h12(vec2(c+s.x*5.3,s.y*31.7+s.x));
  float H=high*mix(.42,.96,k)*(.92+.08*j);if(sort>=.8)H=min(H,w*mix(.55,.95,k));
  float t=p.y/H,l=floor(p.y/.042),hw=w*(sort<.34?mix(.44,.15,smoothstep(.55,.74,t)*step(.3,k)):sort<.62?.47:sort<.8?.43+.05*h12(vec2(l,c)):.47*sqrt(max(0.,1.-sq(2.*t-1.))));
  float on=step(.14,j)*sat((hw-abs(u))/px+.5)*sat((H-p.y)/px+.5),r=sat(abs(u)/max(hw,.001));
  vec3 col=tinta(sort>=.62&&sort<.8?h12(vec2(l,c+s.x)):k)*(.7+.5*j);
  if(sort<.62&&t>.2&&t<.24+.36*j&&r<.86&&k>.35)col=mix(col,tinta(fract(k*7.3)),.7);
  col*=sort<.34||sort>=.8?tondo(r):.84+.16*step(r,.9);
  // too far away to tell them apart: the tone of the row
  return mix(vec4(col,on),vec4(mix(tinta(k),vec3(.2,.16,.12),.5)*.8,.7),smoothstep(.35,.9,px/w));
}
// clothes on a rail: p.x along it, p.y below it
vec4 abiti(vec2 p,float s,float px){
  if(p.y<0.)return vec4(vec3(.3),step(-.026,p.y));
  float w=.075,c=floor(p.x/w),u=fract(p.x/w),k=h12(vec2(floor(c/(3.+floor(4.*h12(vec2(s,3.7))))),s*3.1)),j=h12(vec2(c,s*7.7)),l=mix(.6,1.02,k)*(.95+.05*j);
  return vec4(tinta(k)*(.65+.45*j)*mix(.4+.75*sin(3.1416*u),.85,smoothstep(.3,.8,px/w)),sat((l-p.y)/px+.5)*step(abs(u-.5),.2+p.y*6.)*step(.07,j));
}
// a framed picture on a wall c: p from its middle, r half its size
vec3 quadro(vec3 c,vec2 p,vec2 r,float k){
  vec2 a=abs(p)-r;float m=max(a.x,a.y),y=p.y/r.y+.3*sin(p.x*7.+k*40.)+.12*sin(p.x*23.+k*9.);
  if(m>0.)return c*(1.-.3*step(m,.035)*step(p.y,0.));
  if(m>-.025)return k<.5?vec3(.05,.035,.025):vec3(.3,.2,.08);
  if(m>-.07)return vec3(.52,.5,.45);
  return y>.3?mix(vec3(.4,.43,.44),vec3(.45,.33,.2),k):y>-.25?tinta(fract(k*5.3))*.85:vec3(.15,.12,.06)*(1.+.5*sin(y*20.));
}
// one thing in the window, p from its foot: a pumpkin, a jug, a pile of books
// or boxes, a basket of apples
vec4 oggetto(vec2 p,float k,float px){
  float j=fract(k*17.3),e=p.x;
  if(k<.26){
    float R=.085+.06*j;vec2 d=(p-vec2(0.,R*.76))/vec2(R,R*.76);float r=dot(d,d);
    if(p.y>R*1.48&&abs(e+.01)<.011&&p.y<R*1.86)return vec4(.13,.12,.05,1.);
    return vec4(vec3(.46,.15,.022)*tondo(sqrt(r))*(.76+.24*abs(cos(d.x/sqrt(max(.06,1.-d.y*d.y))*6.5)))*(.8+.25*d.y),sat((1.-sqrt(r))*R/px+.5));
  }
  if(k<.48){
    float H=.2+.22*j,t=p.y/H,hw=.03+.06*exp(-sq((t-.28-.12*j)/.25))+.014*smoothstep(.84,1.,t),q=e/hw;
    return vec4(tinta(fract(k*31.)*.44)*tondo(q)+.22*smoothstep(.16,0.,abs(q+.42))*step(.08,t)*step(t,.8),sat((hw-abs(e))/px+.5)*sat((H-p.y)/px+.5));
  }
  if(k<.66){
    float l=floor(p.y/.042),H=.042*floor(2.+5.*j),hw=.08+.05*h12(vec2(l,k*97.)),s=.03*(h12(vec2(l,k*53.))-.5);
    return vec4(tinta(h12(vec2(l,k*71.)))*(.55+.4*step(.2,fract(p.y/.042))),sat((hw-abs(e-s))/px+.5)*sat((H-p.y)/px+.5)*step(0.,p.y));
  }
  float hw=.1+.24*p.y;if(p.y<.125)return vec4(vec3(.3,.19,.09)*tondo(e/hw*.9)*(.62+.38*step(.5,fract(p.y*38.+.5*floor(e*30.)))),sat((hw-abs(e))/px+.5));
  vec2 q=vec2((fract(e/.058)-.5)*.058,p.y-.125-.02*(1.-sq(e/.13)));
  return vec4((h12(vec2(floor(e/.058),k*19.))<.6?vec3(.36,.05,.03):vec3(.4,.33,.07))*tondo(length(q)/.033),sat((.032-length(q))/px+.5)*step(abs(e),.12));
}
// a jacket on a dress form
vec4 busto(vec2 p,float k,float px){
  float y=p.y,x=abs(p.x),hw=mix(mix(.165,.125,smoothstep(.36,.6,y)),.2,smoothstep(.6,.9,y))*(1.-.72*smoothstep(.93,1.02,y));
  if(y<.36||y>1.1)return vec4(vec3(.06,.05,.04),step(y,.4)*step(x,.014)+step(y,.025)*step(x,.13));
  vec3 c=y>1.03?vec3(.42,.35,.26):tinta(k)*(.8+.2*sin(p.x*60.+3.*sin(y*9.)));
  if(y>.72&&y<=1.03&&x<(y-.72)*.28)c=tinta(fract(k*9.7+.2))*.9;
  else if(y<=1.03&&x<.006)c*=.4;
  return vec4(c*tondo(p.x/hw*.94),sat((hw-x)/px+.5));
}
float linea(vec2 p,vec2 a,vec2 b){vec2 q=b-a;return length(p-a-q*sat(dot(p-a,q)/dot(q,q)));}
// OPEN in red tubes in a blue ring, 56 cm wide, p from its middle; it burns by day as well
vec3 aperto(vec2 p,float px,float sera){
  vec2 r=abs(p)-vec2(.2,.04);float anello=abs(length(max(r,0.))+min(max(r.x,r.y),0.)-.075),c=floor(p.x/.095+2.),d=1.;
  vec2 b=vec2((fract(p.x/.095)-.5)*.095,p.y);
  if(abs(p.x)<.19){
    if(c<.5)d=abs(length(max(abs(b)-vec2(.01,.026),0.))-.019);
    else if(c<1.5)d=min(linea(b,vec2(-.026,-.045),vec2(-.026,.045)),abs(length(max(abs(b-vec2(-.006,.021))-vec2(.014,.006),0.))-.019)+.04*step(b.x,-.02));
    else if(c<2.5)d=min(linea(b,vec2(-.026,-.045),vec2(-.026,.045)),length(vec2(max(0.,abs(b.x)-.026),min(abs(abs(b.y)-.045),abs(b.y)))));
    else d=min(linea(vec2(abs(b.x),b.y),vec2(.027,-.045),vec2(.027,.045)),linea(b,vec2(-.027,.045),vec2(.027,-.045)));
  }
  float w=.0065+px*.5,k=.7+.6*sera;
  return k*(vec3(1.4,.13,.05)*(smoothstep(w,w*.35,d)*1.3+.16*exp(-60.*d))+vec3(.06,.3,1.3)*(smoothstep(w,w*.35,anello)+.12*exp(-50.*anello)));
}
// a sheet of paper: p from its middle, r half its size, a headline and lines
vec4 carta(vec2 p,vec2 r,float k,float px){
  vec2 a=abs(p)-r;float y=p.y/r.y*.5+.5,l=floor(y*12.),fino=1.-smoothstep(.004,.014,px);
  vec3 c=k<.5?vec3(.6,.58,.52):k<.64?vec3(.58,.47,.15):k<.78?vec3(.3,.42,.48):k<.9?vec3(.5,.24,.2):vec3(.1,.16,.12);
  float scritto=y>.76?step(y,.92)*step(abs(p.x),r.x*.8):step(.45,fract(y*12.))*step(abs(p.x)/r.x,.45+.4*h12(vec2(l,k*91.)))*step(.08,y)*step(y,.7);
  return vec4(mix(c,k<.9?c*.18:vec3(.5),scritto*mix(.4,.85,fino)),sat(-max(a.x,a.y)/px+.5));
}
// what stands in the window itself, by the number n of the display: p.x from
// the middle of its cell (B wide), p.y over the floor of the window
vec4 cosa(float n,bool avanti,vec2 p,float B,float s,float h,float j,float id,float sera,float px){
  float x=p.x,ax=abs(x),y=p.y;
  if(n<4.5){ // cartons piled up behind the pane, their labels to the street
    float l=floor(y/.23),f=fract(y/.23),k=h12(vec2(l+s*3.7,id*41.)),w=B*(.49-.07*k);
    vec3 c=k<.55?vec3(.34,.235,.13):k<.68?vec3(.46,.44,.39):tinta(fract(k*9.))*1.05;
    if(k>.2&&ax<w*.6&&f>.3&&f<.66)c=mix(c,k<.55?vec3(.17,.08,.05):vec3(.5,.48,.42),.7);
    return vec4(c*(.75+.25*step(.06,f))*(.9+.2*fract(k*31.)),sat((w-abs(x-.03*(k-.5)))/px+.5)*step(y,.23*floor(1.+4.4*h)));
  }
  if(n<5.5){ // padded backs of the booths
    vec3 c=(id<.4?vec3(.24,.035,.03):id<.7?vec3(.05,.1,.08):vec3(.22,.12,.06))*(.6+.4*abs(sin(x/B*12.566)));
    return vec4(y>.4?vec3(.28,.18,.1):c,step(y,.43)*step(ax,B*.47));
  }
  if(n<6.5)return vec4(vec3(.07,.04,.024)*(.6+.4*step(.05,fract(x/B*2.)))*(1.+1.2*step(.56,y)),step(y,.6)); // a dark panel
  if(n<7.5){ // boots in pairs, on blocks
    float up=.12*floor(2.6*j);if(y<up)return vec4(vec3(.17,.1,.055)*(.7+.3*step(.1,fract(y/.12))),step(ax,.16));
    y-=up;x=(x<0.?x+.075:x-.075)*(h<.5?1.:-1.);
    float on=max(step(abs(x+.02),.042)*step(y,.21+.07*j),step(abs(x-.012),.074)*step(y,.075-.35*max(0.,x-.03)));
    return vec4((j<.5?vec3(.2,.105,.045):vec3(.055,.05,.045))*(.7+.3*step(.02,y))*(1.-.4*step(.17,y)),on*step(h,.8));
  }
  if(n<8.5||n>12.5&&n<13.5){ // a plant in its pot
    float H=.34+.4*j,r=.07+.04*h;if(h<(n<8.5?.25:.62))return vec4(0.);
    if(y<.17)return vec4((j<.6?vec3(.33,.15,.08):vec3(.42,.41,.38))*tondo(x/r)*(1.-.25*step(.145,y)*step(y,.15)),step(ax,r*(.72+.28*y/.17)));
    vec2 q=vec2(x,y-.17-H*.5),g=vec2(x*(1.+.8*(y-.17)),y)/.052;g.x+=.5*mod(floor(g.y),2.);float k=h12(floor(g)+s*7.),e=length(q/vec2(.1+.1*h,H*.56));
    vec2 f=(fract(g)-.5)*mat2(.8,.6,-.6,.8);
    return vec4(mix(vec3(.035,.075,.022),vec3(.09,.15,.045),k)*(.6+.6*(f.y+.5)),step(e,.72+.4*k)*max(step(length(f*vec2(1.,1.9)),.52),step(e,.5)*.8));
  }
  if(n<9.5){ // a lamp with its shade, a ladder-back chair, a clock
    if(h<.38){float t=(y-.34)/.24;if(t>0.&&t<1.)return vec4(vec3(.52,.44,.3)*(.8+.35*cos(x*12.))*(1.+2.2*sera*step(.12,fract(id*29.))),step(ax,.17-.07*t));
      return vec4(vec3(.2,.13,.05)*tondo(x/.05),step(ax,.012+.045*exp(-sq((y-.13)/.07))+.06*step(y,.02))*step(y,.36));}
    if(h<.72){float f=y<.4?1.:0.,g=step(abs(ax-.19),.016)*step(y,.98)+step(abs(y-.4),.02)*step(ax,.21)+step(ax,.19)*(step(abs(y-.58),.024)+step(abs(y-.74),.026)+step(abs(y-.9),.03))+step(abs(y-.2),.01)*step(ax,.19);
      return vec4(mix(vec3(.2,.1,.045),vec3(.06,.075,.05),step(.56,h))*(.8+.4*j),min(1.,g));}
    float t=y/.42,w=t<.72?.12:.12*sqrt(max(0.,1.-sq((t-.72)/.28)))+.02;
    float q=length(vec2(x,y-.25));return vec4(q<.075?vec3(.55,.52,.44)*(1.-.8*max(step(abs(x),.004)*step(0.,y-.25),step(abs(y-.25),.004)*step(0.,x))):vec3(.13,.06,.03)*(1.+.6*step(.09,q)*step(q,.1)),step(ax,w)*step(t,1.));
  }
  if(n<10.5){ // books, their covers to the street, on three steps
    float l=min(2.,floor(y/.27)),w=.17,c=floor(x/w+.01*l),k=h12(vec2(c+l*7.+s*13.,id*77.)),H=.2+.05*fract(k*7.),f=y-l*.27-.02;vec2 q=vec2((fract(x/w+.01*l)-.5)*w,f);
    if(f<0.)return vec4(vec3(.16,.1,.06),1.);
    if(abs(q.x)>w*(.36+.08*fract(k*3.))||f>H||k<.1||y>.8)return vec4(vec3(.075,.05,.035),step(y,.3+.27*l)*step(l,1.5));
    float t=f/H;vec3 b=tinta(fract(k*5.7))*(.9+.3*fract(k*11.));if(t>.62&&t<.8||t>.14&&t<.2)b=mix(b,k<.5?vec3(.6,.56,.46):vec3(.05),step(abs(q.x),w*.26)*.8);else if(k>.55&&t>.25&&t<.55)b=mix(b,tinta(fract(k*13.)),step(abs(q.x),w*.24));
    return vec4(b,1.);
  }
  if(n<11.5){ // bottles on glass shelves
    float R=.36,l=floor(y/R),f=y-l*R,w=.088,c=floor(x/w),u=(fract(x/w)-.5)*w,g=floor((c+20.)/3.),k=h12(vec2(g+s*11.,l+id*63.)),H=.27+.05*k,t=f/H,hw=mix(.034,.0115,smoothstep(.56,.72,t));
    if(l>2.5)return vec4(0.);if(f>R-.012)return vec4(.32,.4,.38,.7);
    vec3 v=k<.3?vec3(.03,.075,.025):k<.55?vec3(.09,.035,.01):k<.75?vec3(.34,.36,.33):k<.9?vec3(.4,.2,.04):vec3(.045,.03,.03);
    v*=tondo(u/hw);if(t>.16&&t<.44)v=k<.6?vec3(.5,.46,.36):vec3(.1,.09,.08);if(t>.86)v=fract(k*7.)<.5?vec3(.4,.05,.03):vec3(.35,.27,.1);
    return vec4(v+.25*smoothstep(.007,.0,abs(u+hw*.45))*step(t,.55),sat((hw-abs(u))/px+.5)*step(t,1.)*step(.06,h12(vec2(c+s*5.,l))));
  }
  if(n<12.5){
    if(!avanti){ // rakes, shovels and brooms, head up
      float w=.17,c=floor(x/w),k=h12(vec2(c+s*9.,id*31.)),u=(fract(x/w)-.5)*w+(k-.5)*.05*(y-.6),t=y-.98-.12*k;
      if(t<0.)return vec4(vec3(.38,.27,.14)*tondo(u/.014),step(abs(u),.013));
      vec3 c3=k<.3?vec3(.2,.035,.025):k<.55?vec3(.24,.25,.25):k<.8?vec3(.05,.12,.05):vec3(.45,.33,.12);
      return vec4(c3,k<.55?step(abs(u),.075*sqrt(max(0.,1.-sq(t/.27*2.-1.)))+.012)*step(t,.27):step(abs(u),.02+.24*t)*step(t,.24)*max(step(.4,fract(u/.018)),step(.2,t)));
    }
    float H=.24+.1*floor(3.4*h),f=y>H-.24?1.:0.,hw=.105+.03*fract((y-H)/.1)*(1.-f)+.035*f*(y-H+.24)/.24; // pails, one in the other
    vec3 c=j<.55?vec3(.13,.14,.145):j<.78?vec3(.3,.085,.02):vec3(.05,.1,.06);
    return vec4(c*tondo(x/hw)*(1.-.4*step(abs(fract((y-H)/.1)-.95),.05)),step(ax,hw)*step(y,H)*step(.5,fract(h*17.)));
  }
  // October: a bale with pumpkins on it and shocks of corn at its sides
  if(!avanti){
    float g=ax-.78,r=.1+.05*sin(y*4.+s)+.03*h12(vec2(floor(x/.012),floor(y/.2)));if(abs(g)<r&&y<1.32+.2*h12(vec2(floor(x/.02),s)))return vec4(mix(vec3(.36,.27,.11),vec3(.2,.17,.06),h12(vec2(floor((x+.05*y)/.013),floor(y/.31))))*(.5+.6*h12(vec2(floor(x/.007),3.))),1.);
    if(y<.36&&ax<.46)return vec4(vec3(.42,.32,.12)*(.55+.55*h12(vec2(floor(x/.03),floor(y/.008))))*(1.-.5*step(abs(ax-.2),.006)),1.);
    y-=.36;
  }
  float best=0.;vec3 col=vec3(0.);
  float w=avanti?.46:.31,c=floor(x/w),k=h12(vec2(c+s*3.+(avanti?9.:0.),id*19.)),R=w*(.28+.2*k),sq_=.72+.16*fract(k*7.);vec2 d=vec2((fract(x/w)-.5)*w,y-R*sq_)/vec2(R,R*sq_);float r=length(d);
  if(!avanti&&ax>.45||k<.22)return vec4(0.);
  if(r>1.)return vec4(.13,.12,.05,step(abs(d.x+.1),.09)*step(0.,d.y)*step(d.y,1.32));
  return vec4((k<.85?vec3(.45,.145,.02):vec3(.5,.48,.4))*tondo(r)*(.74+.26*abs(cos(d.x/sqrt(max(.06,1.-d.y*d.y))*6.5)))*(.8+.25*d.y),1.);
}
// o: the point on the glass (metres along the front, height over the floor),
// E: the ray for each metre of depth, id: the shop, base: height of the sill,
// top: of the ceiling; by day amb, sera 1 in the evening; px: metres to a
// pixel on the glass, inv: how that grows with the depth; n: the display, tipo
// 6 papers on the pane, 7 an OPEN sign; u, s: the point in its window and the
// size of that (u.x runs to the left as seen from the street)
vec3 bottega(vec2 o,vec2 E,float id,float n,float tipo,vec2 u,vec2 s_,float base,float top,vec3 amb,float sera,float px0,float inv){
  if(n<.5)n=1.+floor(fract(id*7.31)*3.99);
  float kind=n<4.5?n:n<6.5?1.:n<8.5?2.:n<10.5?3.:n<14.5?4.:1.+floor(fract(id*7.31)*3.99);
  bool eat=kind<1.5,wear=!eat&&kind<2.5,art=kind>2.5&&kind<3.5,scena=base>.25&&base<1.9,buio=n>5.5&&n<6.5||n>13.5&&n<14.5;
  float zd=4.2+2.2*id,zf=((E.y<0.?0.:top)-o.y)/E.y,z=min(zd,zf),spot=0.,sill=base-.03,zs=(sill-o.y)/E.y;vec2 q=o+E*z;
  vec3 wood=mix(vec3(.26,.16,.085),vec3(.44,.38,.3),step(.5,fract(id*5.7))),c=fract(id*3.1)<.4?vec3(.5,.46,.38):fract(id*3.1)<.7?vec3(.32,.36,.33):vec3(.37,.27,.2);
  if(zf<zd){
    if(E.y<0.)c=vec3(.22,.14,.08)*(.72+.3*h12(vec2(floor(q.x/.13),id)))*mix(step(.05,fract(q.x/.13)),1.,sat(px0*12.));
    else{c=vec3(.36,.35,.32);spot=step(length(vec2((fract(q.x/1.5+id)-.5)*1.5,(fract(z/1.7)-.5)*1.7)),.11);}
  }
  // Five layers, from the back wall to the window. (The number is a run-time
  // one on purpose: unrolled, this loop takes seconds to compile.)
  int last=int(4.5+min(.4,base*.1));
  for(int i=0;i<=last;i++){
    if(i==3&&scena&&E.y<0.&&zs<.95&&zs<z){ // the floor of the window
      z=zs;spot=0.;vec2 a=vec2(o.x+E.x*zs,zs)/.09;c=mix(wood,tinta(fract(id*23.)),.6)*.8;float l=h12(floor(a));if(l>.86&&length(fract(a)-.5)<.33)c=l<.93?vec3(.4,.17,.03):vec3(.32,.07,.02);}
    float f=float(i),zz=i==0?zd:i<3?4.3-1.4*f+.35*id:1.76-.36*f;
    if(zz>z+.001||i>2&&!scena)continue;
    float px=px0*(1.+zz*inv),B=i==0?1.3:i<3?2.7-.45*f:n>14.5?2.4:n>4.5&&n<6.5?1.3:n>2.5&&n<3.5||n>6.5&&n<7.5&&i==3?.95:n>8.5&&n<9.5?.68:n<2.5&&i==3?.85:n>7.5&&n<13.5?.5:.99-.17*f;
    vec2 a=o+E*zz;float s=a.x/B+id*(5.+1.7*f),b=floor(s),x=(fract(s)-.5)*B,ax=abs(x),y=a.y,h=h12(vec2(b+f*13.,id*57.)),j=fract(h*13.7),w=B*.5,hi=.3;
    int what=0;vec2 p=vec2(0.),r=vec2(b+f*19.,id*23.);vec4 m=vec4(0.);
    if(i==0){
      if(eat){ // boarded to the chair rail, a menu board, pictures
        if(y<1.05)m=vec4(wood*(.62+.38*step(.07,fract(a.x*8.)))*(1.+.5*step(1.,y)),1.);
        else if(h<.42){if(ax<.52&&abs(y-1.95)<.36){float l=floor(y/.075),t=fract(y/.075);m=vec4(vec3(.02,.024,.022)+.26*step(.35,t)*step(t,.72)*step(ax,.14+.26*h12(vec2(l,b)))*step(.3,h12(vec2(floor(x/.03),l+b*7.)))*(1.-sat(px*40.)),1.);}}
        else{what=4;p=vec2(x,y-1.8-.12*j);}
      }else if(wear){ // rails two high, folded things on boards between them
        if(h<.62){float up=step(1.18,y);what=3;p=vec2(x+w,mix(1.1,2.12,up)-y);r.x=b+up*31.+id*17.;c*=.6;}
        else if(y<1.9){what=2;p=vec2(x+w,y);}
      }else if(art){
        if(y<.14)m=vec4(.5,.48,.44,1.);
        else if(h<.3&&y<1.6+.5*j){what=2;p=vec2(x+w,y);}
        else{what=4;p=vec2(x,y-1.62-.2*(j-.5));}
      }else{ // shelves up to a height of their own, a door
        float t=1.55+.22*floor(4.*j);
        if(h<.13)m=vec4(wood*(.5+.3*step(.3,h12(floor(vec2(x*4.,y*2.))))),step(ax,.45)*step(y,2.05));
        else if(y<t){what=2;p=vec2(x+w,y);}
        else if(j>.4){what=1;p=vec2(x+w,y-t);}
      }
      if(what==4)r=vec2(.22+.24*j,.2+.2*fract(j*7.));
    }else if(i<3){
      if(h<.28||y>2.)continue;
      w=mix(.44,.72,j);
      if(eat){ // a small table on one leg, a chair on each side
        float u=(ax-.72)/.19,au=abs(u);
        if(ax<.38&&abs(y-.73)<.02)m=vec4(wood*1.15,1.);
        else if(y<.71&&ax<.03||y<.035&&ax<.22)m=vec4(vec3(.03),1.);
        else if(y>=.75&&ax<.3){what=1;p=vec2(x+.3,y-.75);hi=.15;}
        else if(au<1.)m=y>.46?vec4(wood*.45,y<.9+.03*(1.-u*u)?max(step(.8,au),max(step(.82,y),step(abs(fract(u*1.5)-.5),.13))):0.):y>.41?vec4(wood*.6,1.):vec4(wood*.32,step(.83,au));
      }else if(ax<w){
        float t=mix(1.,1.5,fract(j*9.)),up=.16*step(0.,x)+.02;
        if(wear&&j<.62){if(y<1.487){if(w-ax<.025)m=vec4(vec3(.16),1.);else{what=3;p=vec2(x+w,1.46-y);r.x=b+id*31.+f;}}}
        else if(j<.5){ // a table: a cloth or bare legs, the goods on it in two heights
          if(y>.79){if(y<.77+up)m=vec4(wood*.8,step(0.,x)*step(ax,w-.08));else{what=1;p=vec2(x+w,y-.77-up);hi=.36-up;}}
          else if(y>.75)m=vec4(wood*1.1,1.);
          else m=h<.6?vec4(tinta(fract(h*41.))*(.55+.3*sin(x*38.+2.*sin(x*7.))),step(.06,y)):vec4(wood*.5,step(w-.06,ax));
        }else if(y<t){what=2;p=vec2(x+w,y);}
        else{what=1;p=vec2(x+w,y-t);}
      }
    }else{ // things in the window, the back row on blocks
      y-=sill;bool av=i==4;float modo=fract(id*13.7),q0=fract(h*23.7);
      if(y<0.||y>1.5||n>13.5&&n<14.5||(av?n>2.5&&n<3.5||n>4.5&&n<5.5||n>8.5&&n<9.5||n>10.5&&n<11.5||n>12.5&&n<13.5:n<1.5||n>5.5&&n<6.5||n>7.5&&n<8.5||n>9.5&&n<10.5))continue;
      if(n<1.5){ // a half curtain on a brass rod along the whole front
        if(abs(y-.72)<.009)m=vec4(.34,.24,.08,1.);else if(y<.72)m=vec4((modo<.35?vec3(.52,.49,.42):modo<.65?vec3(.4,.07,.05)*step(.5,fract(a.x*7.))+vec3(.16,.14,.12):vec3(.1,.17,.12))*(.78+.22*sin(a.x*52.+2.*sin(a.x*9.))),.96);
      }else if(n<2.5&&av){ // small things before the dress forms
        if(h<.6)continue;
        what=5;p=vec2(x,y)*1.45;px*=1.45;r.x=q0<.2?q0:.5+.4*q0;
      }else if(n<2.5||n>6.5&&n<7.5&&!av){if(h<.25)continue;what=6;p=vec2(x,y);r.x=q0;}
      else if(n<3.5){ // easels
        if(h<.2)continue;
        r=vec2(.25+.12*j,.19+.11*fract(j*7.));p=vec2(x,y-.42-r.y);
        if(abs(p.x)<r.x&&abs(p.y)<r.y)what=4;
        else m=vec4(wood*.45,max(step(abs(ax-(1.24-y)*.2),.013)*step(y,1.2),step(abs(y-.4),.014)*step(ax,.27)));
      }else m=cosa(n,av,vec2(x,y),B,b,h,j,id,sera,px);
    }
    if(what==1||what==2){
      // goods in a row; on a shelf unit the boards have a pitch of their own,
      // and each shades what stands under it
      vec2 g=p,v=r;float pitch=1.,side=0.;
      if(what==2){pitch=mix(.23,.45,h12(r+.37));g.y-=.1;float l=floor(g.y/pitch);side=max(1.-step(.028,p.x)*step(p.x,2.*w-.028),step(g.y,0.));g.y-=l*pitch;hi=pitch-.028;side=max(side,step(hi,g.y));v=vec2(r.x*7.+l,r.y*13.+l*2.3);}
      m=merce(vec2(g.x-.03,g.y),hi-.03,v,px);
      if(what==2)m=vec4(mix(mix(wood*.14,m.rgb,m.a)*(.34+.66*smoothstep(0.,.6*pitch,hi-g.y)),wood*(.55+.5*step(hi,g.y)),side),1.);
    }else if(what==3)m=abiti(p,r.x,px);
    else if(what==4)m=vec4(quadro(c,p,r,j),1.);
    else if(what==5)m=oggetto(p,r.x,px);
    else if(what==6)m=busto(p,r.x,px);
    c=mix(c,m.rgb,sat(m.a));if(m.a>.5){z=zz;spot=0.;}
  }
  q=o+E*z;
  vec3 warm=mix(vec3(1.,.72,.42),vec3(1.,.87,.68),fract(id*11.3));
  // (the light of each lamp overlaps the next: only high on the wall one sees them apart)
  float pool=.86+.14*cos(6.2832*(q.x/1.35+id))*smoothstep(.9,2.6,q.y);
  c*=amb*(buio?.24:.62)/(1.+.75*z*z)+(buio?.45:1.)*warm*(.055+.367*sera)*pool*mix(.42,1.,smoothstep(.1,1.6,q.y))*(z<1.?1.2:1.)*(1.-.35*smoothstep(2.2,3.2,q.y));
  c+=warm*spot*(.14+1.6*sera);
  // lamps hanging over the counter: a shade with the light under it
  vec2 lp=o+E*1.45;lp=vec2((fract(lp.x/1.35+id+.5)-.5)*1.35,lp.y-top+.95);
  if(z>1.44&&(fract(id*17.9)<.7||n>4.5&&n<6.5)){float r=length(lp*vec2(1.,1.3));
    if(abs(lp.x)<.004+px0&&lp.y>.1)c=vec3(.01);
    if(lp.y>-.02&&lp.y<.13&&abs(lp.x)<.13-.75*lp.y)c=lp.y<.012?warm*(.3+1.8*sera):vec3(.02,.022,.02)+warm*.05*sera;
    c+=warm*(.015+.2*sera)*exp(-9.*r);}
  if(s_.y<1.)return c;
  // on the pane itself, every window by its own lot: papers, blinds, a frosted band
  float k=h12(vec2(floor((o.x-u.x)*.7+.5),id*43.)),alto=s_.y-u.y;vec4 m=vec4(0.);
  if(n>7.5&&n<8.5){float t=s_.y*.55-u.y;if(t>0.&&abs(t-.045)>.009)m=vec4(.5,.52,.5,.72);}
  else if(n>12.5&&n<13.5){ // blinds lowered by hand, listings in rows under them
    if(alto<s_.y*(k<.3?.1:k<.7?.4:.8))m=vec4(vec3(.5,.49,.45)*mix(.55+.45*smoothstep(.1,.45,abs(fract(u.y/.05)-.2)),.85,sat(px0*40.)),.97);
    else{vec2 g=vec2((u.x-.12)/.3,(u.y-.16)/.36),f=(fract(g)-.5)*vec2(-.3,.36);float q1=h12(floor(g)+k*31.);
      if(u.x>.12&&u.x<s_.x-.12&&g.y>0.&&g.y<2.&&q1>.2){m=carta(f,vec2(.1,.135),.2,px0);if(abs(f.x)<.08&&f.y>0.&&f.y<.1)m.rgb=mix(vec3(.33,.4,.45),tinta(q1),step(f.y,.05+.012*sin(f.x*50.+q1*30.)));}}
  }else if(n>13.5&&n<14.5&&u.y<s_.y*(.86+.05*k)){ // brown paper, a note on it
    m=vec4(vec3(.31,.225,.13)*(.86+.14*sin(u.y*9.+3.*sin(u.x*4.+k*9.)))*(1.-.3*step(abs(fract(u.x/.9+k)-.5),.004)),1.);
    vec4 b=carta(vec2(s_.x*.5-u.x,u.y-.95),vec2(.11,.14),.1,px0);m.rgb=mix(m.rgb,b.rgb,b.a);
  }
  if(tipo>5.5&&tipo<6.5){ // papers taped inside, none quite straight
    float w=.4,q=floor(u.x/w),q1=h12(vec2(q,k*57.)),q2=fract(q1*13.7);
    if(q1<.55&&(q+1.)*w<s_.x-.04){
      vec2 g=vec2((q+.5)*w-u.x,u.y-(.32+.8*fract(q1*29.))*min(1.,s_.y/1.8));g+=vec2(-g.y,g.x)*(q2-.5)*.07;
      vec4 b=carta(g,q2<.5?vec2(.108,.14):q2<.8?vec2(.14,.216):vec2(.07,.1),fract(q1*7.9),px0);m=vec4(mix(m.rgb,b.rgb,b.a),max(m.a,b.a));}
  }
  c=mix(c,m.rgb*(amb*.6+warm*.2*sera),m.a);
  if(tipo>6.5)c+=aperto(vec2(s_.x*.5-u.x,u.y-min(s_.y-.3,1.3)),px0,sera);
  if(n>14.5||n<1.5&&id<.5){ // a string of small bulbs round the pane
    float e=min(min(u.x,s_.x-u.x),alto),t=(alto<=e+.0001?u.x:u.y)/.12,l=length(vec2((fract(t)-.5)*.12,e-.09-.012*sin(t*2.6)));
    c+=vec3(1.,.55,.2)*(.12+1.5*sera)*(smoothstep(.013+px0,.004,l)+.07*exp(-30.*l));}
  return c;
}
`
// The light game on a strong Mac takes these parts as they are, and a shorter room round them (real-casa.js, corto): its shops all showed the same brown shelves.
export const roba=vetrina.slice(vetrina.indexOf('// shop colours'),vetrina.indexOf('float linea('))
export const negozio=/* glsl */`// One room behind the whole front. o, E, id, n, u, s_, base, amb, sera, px0, inv as in bottega(); sole: the sun on the pane.
vec3 negozio(vec2 o,vec2 E,float id,float n,vec2 u,vec2 s_,float base,vec3 amb,vec3 sole,float sera,float px0,float inv){
  if(n<.5)n=1.+floor(fract(id*7.31)*3.99);
  float kind=n<4.5?n:n<6.5?1.:n<8.5?2.:n<10.5?3.:n<14.5?4.:1.+floor(fract(id*7.31)*3.99),ey=abs(E.y)<1e-3?1e-3:E.y;
  bool eat=kind<1.5,wear=!eat&&kind<2.5,art=kind>2.5&&kind<3.5,scena=base>.25&&base<1.9&&(n<13.5||n>14.5);
  float zd=4.2+2.2*id,top=max(3.3,base+s_.y+.3),zf=((ey<0.?0.:top)-o.y)/ey,z=min(zd,zf),spot=0.,sill=base-.03,zs=(sill-o.y)/ey;vec2 q=o+E*z;
  vec3 wood=mix(vec3(.26,.16,.085),vec3(.44,.38,.3),step(.5,fract(id*5.7))),c=fract(id*3.1)<.4?vec3(.5,.46,.38):fract(id*3.1)<.7?vec3(.32,.36,.33):vec3(.37,.27,.2);
  if(zf<zd){
    if(ey<0.)c=vec3(.22,.14,.08)*(.72+.3*h12(vec2(floor(q.x/.13),id)))*mix(step(.05,fract(q.x/.13)),1.,sat(px0*12.));
    else{c=vec3(.36,.35,.32);spot=step(length(vec2((fract(q.x/1.5+id)-.5)*1.5,(fract(z/1.7)-.5)*1.7)),.11);}
  }
  int last=int((scena?3.5:1.5)+min(.4,base*.1)); // (a run-time number on purpose, as there)
  for(int i=0;i<=last;i++){
    float f=float(i),zz=i==0?zd:i==1?2.5+.35*id:1.76-.36*f;
    if(i==2&&ey<0.&&zs<1.2&&zs<z){z=zs;spot=0.;c=mix(wood,tinta(fract(id*23.)),.6)*.8;}
    if(zz>z+.001)continue;
    float px=px0*(1.+zz*inv),B=i==0?1.3:i==1?2.25:n<3.5||n>6.5&&n<7.5?.9:n>4.5&&n<6.5?1.3:n>7.5&&n<8.5||n>12.5&&n<13.5?.5:.62;
    vec2 a=o+E*zz;float s=a.x/B+id*(5.+1.7*f),b=floor(s),x=(fract(s)-.5)*B,ax=abs(x),y=a.y,h=h12(vec2(b+f*13.,id*57.)),j=fract(h*13.7),w=B*.5,hi=.3;
    int what=0;vec2 p=vec2(x+w,y),r=vec2(b+f*19.,id*23.);vec4 m=vec4(0.);
    if(i==0){
      if(eat){ // boarded to the chair rail, a menu board, pictures
        if(y<1.05)m=vec4(wood*(.62+.38*step(.07,fract(a.x*8.)))*(1.+.5*step(1.,y)),1.);
        else if(h<.42){if(ax<.52&&abs(y-1.95)<.36){float l=floor(y/.075),t=fract(y/.075);m=vec4(vec3(.02,.024,.022)+.26*step(.35,t)*step(t,.72)*step(ax,.14+.26*h12(vec2(l,b)))*(1.-sat(px*40.)),1.);}}
        else{what=4;p=vec2(x,y-1.8-.12*j);}
      }else if(wear&&h<.62){float up=step(1.18,y);what=3;p.y=mix(1.1,2.12,up)-y;r.x=b+up*31.+id*17.;c*=.6;}
      else if(art&&(h>.3||y>1.6+.5*j)){what=4;p=vec2(x,y-1.62-.2*(j-.5));}
      else if(y<1.55+.22*floor(4.*j))what=2;
      if(what==4)r=vec2(.22+.24*j,.2+.2*fract(j*7.));
    }else if(i==1){
      if(h<.22||y>2.)continue;
      w=mix(.5,.8,j);p.x=x+w;
      if(eat){ // a small table on one leg, a chair on each side
        float t=(ax-.72)/.19,au=abs(t);
        if(ax<.38&&abs(y-.73)<.02)m=vec4(wood*1.15,1.);
        else if(y<.71&&ax<.03||y<.035&&ax<.22)m=vec4(vec3(.03),1.);
        else if(y>=.75&&ax<.3){what=1;p=vec2(x+.3,y-.75);hi=.15;}
        else if(au<1.)m=y>.46?vec4(wood*.45,y<.9+.03*(1.-t*t)?max(step(.8,au),max(step(.82,y),step(abs(fract(t*1.5)-.5),.13))):0.):y>.41?vec4(wood*.6,1.):vec4(wood*.32,step(.83,au));
      }else if(ax<w){
        if(wear){if(y<1.487){if(w-ax<.025)m=vec4(vec3(.16),1.);else{what=3;p.y=1.46-y;r.x=b+id*31.+f;}}}
        else if(j<.5){ // a table with a cloth, the goods on it
          if(y>.79){what=1;p.y=y-.79;hi=.34;}else m=y>.75?vec4(wood*1.1,1.):vec4(tinta(fract(h*41.))*(.55+.3*sin(x*38.+2.*sin(x*7.))),step(.06,y));
        }else if(y<mix(1.,1.5,fract(j*9.)))what=2;
      }
    }else{ // in the window: things before, on blocks behind
      y-=sill;bool av=i==3;float k=fract(h*23.7);if(y<0.||y>1.5||h<.2)continue;
      if(n<1.5){ // a half curtain on a brass rod
        if(!av)continue;float modo=fract(id*13.7);
        if(abs(y-.72)<.009)m=vec4(.34,.24,.08,1.);else if(y<.72)m=vec4((modo<.35?vec3(.52,.49,.42):modo<.65?vec3(.4,.07,.05)*step(.5,fract(a.x*7.))+vec3(.16,.14,.12):vec3(.1,.17,.12))*(.78+.22*sin(a.x*52.+2.*sin(a.x*9.))),.96);
      }else if(n<2.5||n>6.5&&n<7.5){if(av){what=5;p=vec2(x,y)*1.45;px*=1.45;r.x=k<.2?k:.5+.4*k;}else{what=6;p=vec2(x,y);r.x=k;}}
      else if(n<3.5){if(av)continue; // easels
        r=vec2(.25+.12*j,.19+.11*fract(j*7.));p=vec2(x,y-.42-r.y);
        if(abs(p.x)<r.x&&abs(p.y)<r.y)what=4;else m=vec4(wood*.45,max(step(abs(ax-(1.24-y)*.2),.013)*step(y,1.2),step(abs(y-.4),.014)*step(ax,.27)));
      }else if(n>4.5&&n<6.5){if(!av)continue; // the backs of the benches
        m=vec4((id<.4?vec3(.24,.035,.03):id<.7?vec3(.05,.1,.08):vec3(.2,.11,.06))*(.6+.4*abs(sin(x/B*12.566)))*(1.+.6*step(.4,y)),step(y,.43)*step(ax,B*.47));
      }else if(n>7.5&&n<8.5||n>12.5&&n<13.5){if(!av||h<.45)continue; // a plant in its pot
        float H=.34+.4*j,R=.07+.04*h;
        if(y<.17)m=vec4((j<.6?vec3(.33,.15,.08):vec3(.42,.41,.38))*tondo(x/R),step(ax,R*(.72+.28*y/.17)));
        else{vec2 v=vec2(x,y-.17-H*.5),g=vec2(x*(1.+.8*(y-.17)),y)/.052;g.x+=.5*mod(floor(g.y),2.);float t=h12(floor(g)+b*7.),e=length(v/vec2(.1+.1*h,H*.56));vec2 fo=(fract(g)-.5)*mat2(.8,.6,-.6,.8);
          m=vec4(mix(vec3(.035,.075,.022),vec3(.09,.15,.045),t)*(.6+.6*(fo.y+.5)),step(e,.72+.4*t)*max(step(length(fo*vec2(1.,1.9)),.52),step(e,.5)*.8));}
      }else if(av){what=5;p=vec2(x,y);r.x=n>14.5?.26*k:k;} // October: pumpkins
      else{float su=.14+.16*floor(2.6*j);if(y<su)m=vec4(mix(wood,tinta(fract(h*41.)),.5)*(.6+.4*step(.03,su-y)),1.);else{what=1;p.y=y-su;hi=.42;}}
    }
    if(what==1||what==2){
      vec2 g=p,v=r;float pitch=1.,side=0.;
      if(what==2){pitch=mix(.23,.45,h12(r+.37));g.y-=.1;float l=floor(g.y/pitch);side=max(1.-step(.028,p.x)*step(p.x,2.*w-.028),step(g.y,0.));g.y-=l*pitch;hi=pitch-.028;side=max(side,step(hi,g.y));v=vec2(r.x*7.+l,r.y*13.+l*2.3);}
      m=merce(vec2(g.x-.03,g.y),hi-.03,v,px);
      if(what==2)m=vec4(mix(mix(wood*.14,m.rgb,m.a)*(.34+.66*smoothstep(0.,.6*pitch,hi-g.y)),wood*(.55+.5*step(hi,g.y)),side),1.);
    }else if(what==3)m=abiti(p,r.x,px);
    else if(what==4)m=vec4(quadro(c,p,r,j),1.);
    else if(what==5)m=oggetto(p,r.x,px);
    else if(what==6)m=busto(p,r.x,px);
    c=mix(c,m.rgb,sat(m.a));if(m.a>.5){z=zz;spot=0.;}
  }
  q=o+E*z;
  vec3 warm=mix(vec3(1.,.72,.42),vec3(1.,.87,.68),fract(id*11.3));
  c*=amb*(n>5.5&&n<6.5?.24:.62)/(1.+.75*z*z)+sole*.4*smoothstep(1.5,.5,z)+warm*(.055+.367*sera)*(.86+.14*cos(6.2832*(q.x/1.35+id))*smoothstep(.9,2.6,q.y))*mix(.42,1.,smoothstep(.1,1.6,q.y))*(1.-.35*smoothstep(2.2,3.2,q.y));
  c+=warm*spot*(.14+1.6*sera);
  // lamps hanging over the counter
  vec2 lp=o+E*1.45;lp=vec2((fract(lp.x/1.35+id+.5)-.5)*1.35,lp.y-top+.95);
  if(z>1.44&&(fract(id*17.9)<.7||n>4.5&&n<6.5)){
    if(abs(lp.x)<.004+px0&&lp.y>.1)c=vec3(.01);
    if(lp.y>-.02&&lp.y<.13&&abs(lp.x)<.13-.75*lp.y)c=lp.y<.012?warm*(.3+1.8*sera):vec3(.02,.022,.02)+warm*.05*sera;
    c+=warm*(.015+.2*sera)*exp(-9.*length(lp*vec2(1.,1.3)));}
  // on the pane itself: a frosted band, blinds, brown paper
  float alto=s_.y-u.y,k=h12(vec2(floor((o.x-u.x)*.7+.5),id*43.));vec4 m=vec4(0.);
  if(s_.y>1.){
    if(n>7.5&&n<8.5){float t=s_.y*.55-u.y;if(t>0.&&abs(t-.045)>.009)m=vec4(.5,.52,.5,.72);}
    else if(n>12.5&&n<13.5){if(alto<s_.y*(k<.3?.1:k<.7?.4:.8))m=vec4(vec3(.5,.49,.45)*mix(.55+.45*smoothstep(.1,.45,abs(fract(u.y/.05)-.2)),.85,sat(px0*40.)),.97);}
    else if(n>13.5&&n<14.5&&u.y<s_.y*(.86+.05*k))m=vec4(vec3(.31,.225,.13)*(.95+.05*sin(u.y*9.+3.*sin(u.x*4.+k*9.)))*(1.-.3*step(abs(fract(u.x/.9+k)-.5),.004)),1.);
  }
  c=mix(c,m.rgb*(amb*.6+sole*.5+warm*.2*sera),m.a);
  if(n>14.5||n<1.5&&id<.5){ // a string of small bulbs round the pane
    float e=min(min(u.x,s_.x-u.x),alto),t=(alto<=e+.0001?u.x:u.y)/.12,l=length(vec2((fract(t)-.5)*.12,e-.09-.012*sin(t*2.6)));
    c+=vec3(1.,.55,.2)*(.12+1.5*sera)*(smoothstep(.013+px0,.004,l)+.07*exp(-30.*l));}
  return c;
}
`
