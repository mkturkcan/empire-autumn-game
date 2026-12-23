// The cabin of a car, seen from outside through its tinted glass: seats, the
// people in them and the dashboard, against the light of the windows beyond.
// Nothing is modelled: a line of sight meets a few planes with an outline each,
// and the people of persona.js, on glass pixels only.
export const abitacoloGLSL=/*glsl*/`
float cassa(vec2 q,vec2 h,float r){q=abs(q)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// One seat back with its head restraint on two posts. q from the belt line, in the middle of the seat.
float sedile(vec2 q){
  return min(min(cassa(q+vec2(0.,.25),vec2(.235-.13*sat(q.y*1.5+.35),.3),.08),cassa(q-vec2(0.,.135),vec2(.112-.12*sat(q.y-.135),.062),.045)),cassa(vec2(abs(q.x)-.045,q.y-.05),vec2(.007,.05),.004));
}
// The wide cabs of the school bus and the plow, and the benches of the bus: a row every .81 m, two seats, the aisle, two seats. n: 0 the first row that a line
// of sight from z meets, 1 the one after it.
float larghezza(){return wheelFinish.w==13.||wheelFinish.w==18.?1.13:wheelFinish.w==20.?.87:.74;}
float banco(float z,float s,int n){float k=(z+1.95)/.81;return -1.95+.81*clamp((s>0.?ceil(k+.02):floor(k-.02))+s*float(n),0.,8.);}
float panca(vec2 q){return cassa(vec2(abs(q.x)-.63,q.y+.2),vec2(.455,.475),.1);}
// p on the pane, d the line of sight, both in the car's frame; luogo: belt line,
// front seat backs, rear bench, dashboard; fuori: the scene beyond; guida: 1 with a driver.
vec3 abitacolo(vec3 p,vec3 d,float px,vec3 sky,vec3 fuori,vec4 luogo,float tetto,float buio,float guida,float seme){
  vec3 stoffa=seme<.55?vec3(.02,.021,.023):seme<.8?vec3(.075,.074,.072):vec3(.17,.125,.082);
  bool scuola=wheelFinish.w==13.;
  bool posto=chiguida.y>.5;
  float volante=posto?chiguida.x:-.37,ruota=posto?chiguida.z-.48:luogo.w+.27;
  if(posto){tetto=max(tetto,chiguida.y+.17);luogo.y=chiguida.z+.17;}
  if(scuola){stoffa=vec3(.11,.07,.04);luogo.z=4.6;}
  float e=.004+px,coda=luogo.z+.55;
  vec3 s=vec3(sign(d.x),sign(d.y),sign(d.z)),b=max(abs(d),vec3(1.e-3));
  // Where the line of sight leaves the cabin again.
  float lato=(larghezza()-s.x*p.x)/b.x,testa=((s.z<0.?-luogo.w:coda)-s.z*p.z)/b.z,cielo=(s.y>0.?tetto-p.y:p.y-luogo.x+.75)/b.y;
  float t=max(.05,min(lato,min(testa,cielo)));
  vec3 q=p+d*t;
  float su=q.y-luogo.x;
  // Doors, floor and roof lining, lit by what comes in through the panes.
  vec3 c=mix(stoffa,vec3(.2,.19,.17),step(cielo,t)*step(0.,d.y))*sky*(.05+.16*smoothstep(-.35,.25,su));
  float aperto=smoothstep(-e,e,su-.02)*smoothstep(-e,e,tetto-.07-q.y)*(1.-step(cielo,t));
  if(lato<=t)aperto*=smoothstep(-e,e,abs(q.z-luogo.y-.17)-.05)*smoothstep(-e,e,luogo.z+.1-q.z); // posts and quarter panel
  c=mix(c,fuori*mix(vec3(.5,.53,.54),vec3(.2,.21,.215),buio*step(luogo.y+.17,q.z)),aperto);
  // The top of the dashboard, seen through the windscreen.
  float ta=(luogo.x-.01-p.y)/d.y,za=p.z+d.z*ta;
  if(d.y<0.&&ta>0.&&ta<t&&za<luogo.w+.34)c=vec3(.022)*sky*.35;
  // The people: always somebody at the wheel (alone in a race), in one car of three a second one
  // beside, in a few a head on the rear bench.
  float chi=0.,tp=t;vec3 pelle=vec3(0.),n=vec3(0.,1.,0.);
  if(guida>0.){
    float zs=chiguida.z+.06,yt=chiguida.y;
    vec3 v=vec3(volante,luogo.x-.05,ruota),H=vec3(volante,yt+.02*(seme-.5),chiguida.z);
    chi=persona(p,d,H,v+vec3(-.165,.035,0.),v+vec3(.165,.03*sin(seme*40.),0.),seme,timedRun>.5?2.:chiguida.w-1.,px<.004,tp,pelle,n);
    float s2=timedRun>.5||scuola?.5:fract(seme*61.7);vec3 u;vec3 m;
    if(s2<.36){
      vec3 Q=vec3(.37,yt-.025*fract(seme*5.3),zs-.02);
      if(persona(p,d,Q,Q+vec3(-.09,-.5,-.24),Q+vec3(.09,-.5,-.24),fract(seme*3.17+.41),0.,px<.004,tp,u,m)>0.){chi=1.;pelle=u;n=m;}
    }
    if(s2>.85){
      vec3 Q=vec3(s2>.93?.36:-.34,yt-.07,luogo.z-.13);
      if(persona(p,d,Q,Q+vec3(-.08,-.45,-.2),Q+vec3(.08,-.45,-.2),fract(seme*9.31+.17),0.,false,tp,u,m)>0.){chi=1.;pelle=u;n=m;}
    }
    // Light falls in through the windscreen and the side panes; the lap is dark.
    float y=p.y+d.y*tp-luogo.x;
    pelle*=sky*luceDentro(n,y)*.78;
  }
  bool fatto=chi<.5;
  for(int i=0;i<2;i++){
    // From far to near.
    bool dietro=(i==0)==(d.z>0.);
    float z=scuola?banco(p.z,s.z,1-i):dietro?luogo.z:luogo.y,k=(z-p.z)/(b.z*s.z);
    if(k<=0.||k>=t)continue;
    if(!fatto&&k<tp){c=pelle;fatto=true;}
    vec2 a=(p+d*k).xy-vec2(0.,luogo.x);
    float o=scuola?panca(a):dietro?min(cassa(a+vec2(0.,.3),vec2(.64,.29),.06),min(cassa(vec2(abs(a.x)-.4,a.y-.075),vec2(.12,.07),.04),cassa(a-vec2(0.,.04),vec2(.1,.05),.03)))
      :sedile(vec2(abs(a.x)-.37,a.y));
    float luce=.1+.3*smoothstep(-.3,.24,a.y);
    // The padding turns away from the light at its edges.
    c=mix(c,stoffa*sky*luce*(.55+.45*smoothstep(0.,.05,-o)),1.-smoothstep(-e,e,o));
  }
  if(!fatto)c=pelle;
  // The steering wheel.
  float kv=(ruota-p.z)/(b.z*s.z);
  if(kv>0.&&kv<min(t,tp+.06)){vec2 v=(p+d*kv).xy-vec2(volante,luogo.x-.05);float r=length(v);c=mix(c,vec3(.012)*sky,(1.-smoothstep(-e,e,min(abs(r-.18)-.012,max(abs(v.y+.02)-.018,r-.18))))*.92);}
  return c;
}
`
