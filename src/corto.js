// Corto: the last pass of the light game. The same picture as in optics.js, short enough
// for a graphics chip that shares the memory of the processor: what is one number for the
// whole frame comes from here, the sharpening looks at the brightness alone, the air is
// read once, and the film is looked up (lastra.js).
import * as T from 'three'
import {clamp,mix,smooth} from './route.js'
import {rich} from './leggero.js'
import {strisciaGLSL} from './scia.js'
export const cortoUniforms={corto:{value:Array.from({length:5},()=>new T.Vector4())}}
export const cortoGLSL=/*glsl*/`
  uniform sampler2D localAir;
  uniform vec4 corto[5];
  varying float seen0; // how much of the sun's disc is seen
  vec3 crisp(vec2 uv,vec3 c,float amount,float quick,float saum){
    const vec3 L=vec3(.25,.5,.25);
    vec2 h=vec2(displayPixel.x,0.),v=vec2(0.,displayPixel.y);
    float g=gain0*1.6,own=max(dot(c,L),1e-5),C=own/(1.+own*g);
    vec4 a=vec4(dot(texture2D(accumulated,uv+v).rgb,L),dot(texture2D(accumulated,uv-v).rgb,L),dot(texture2D(accumulated,uv+h).rgb,L),dot(texture2D(accumulated,uv-h).rgb,L));
    a/=1.+a*g;
    float lo=min(C,min(min(a.x,a.y),min(a.z,a.w))),hi=max(C,max(max(a.x,a.y),max(a.z,a.w))),span=hi-lo,contrast=span*g;
    float s=smoothstep(.11,.46,contrast),o=C+(C-dot(a,vec4(.25)))*amount*(1.-.84*s),room=span*(.3+.1*quick-.28*s)*saum;
    o=clamp(o,max(lo-room,0.),min(hi+room,.995/g));
    vec2 n=vec2(a.z-a.w,a.x-a.y);
    // Beads along the edges of the player's car: rows of points of the scene, light in one picture and dark in the next. The mean of five points along the edge has none, and the edge stays as sharp as it was.
    if(contrast>.07&&dot(n,n)>1e-9){
      n=normalize(n);vec2 w=n*displayPixel*1.6,t=vec2(-n.y,n.x)*displayPixel,m=uv-jitter.xy;
      if(min(saum,min(texture2D(mainColor,m+w).a,texture2D(mainColor,m-w).a))<.39){
        vec3 q=c/(1.+max(c.r,max(c.g,c.b))*g)*.28;
        for(int i=0;i<4;i++){vec3 x=texture2D(accumulated,uv+t*(float(i)*1.1-1.65)).rgb;q+=x/(1.+max(x.r,max(x.g,x.b))*g)*(i==1||i==2?.24:.12);}
        return q/max(1.-max(q.r,max(q.g,q.b))*g,.002);
      }
    }
    return c*(o/(max(1.-o*g,1e-3)*own));
  }
${strisciaGLSL}  vec3 develop(vec2 uv){
    vec4 sm=texture2D(accumulated,uv);
    vec2 at=uv-jitter.xy,off=uv-.5,ray=(uv-lightUV.xy)*vec2(aspect,1.);
    float code=sm.a,mask=texture2D(mainColor,at).a;
    // Contact shade, light in the air, light thrown back by what stands near.
    vec3 medium=aperture.x>0.?vec3(0.):texture2D(localAir,at).xyw*.98;
    // (the smaller the scene, the more. On a strong Mac more again from 40 m on, all of it beyond 100 m: there the history of six pictures (reconstruct.js) takes
    // the finest detail along with the glimmer. Nearer by, bright leaves would only get wrong edges.)
    // (Ground nearer than 17 m, all of it below 9 m: while the car drives each point there lives for a picture or two, and two thirds of the grain of the road were
    // gone, at 5 m/s as at 20. At rest nothing is missing there. The player's car never moves in the picture.)
    float quick=corto[0].w*smoothstep(.2,.28,code)*step(.39,mask);
${strisciaGLSL?'    vec2 run=streak(uv,code,at,mask);float still=1.-smoothstep(.35,1.6,length(run));\n':'    const float still=1.;\n'}    vec3 c=still<=0.?sm.rgb:crisp(uv,sm.rgb,code<.0002?.3:.62+max(0.,1.-displayPixel.y/px.y)*(1.-smoothstep(.5,.9,sampleMix))*${rich?'(2.16-1.35*smoothstep(.084,.133,code)+.8*quick)':'(.81+2.59*quick)'},quick,smoothstep(.36,.41,mask));${strisciaGLSL?'if(still<1.)c=mix(smear(uv,sm,run),c,still);':''} // (at rest it goes: with ten pictures in a point the scene's size no longer shows)
  #ifdef PIOGGIA
    c=lensShade(rainSheets(c,uv,code),uv);
  #endif
    vec4 aura=texture2D(veil,uv); // rgb: all that shines beyond its borders, summed up in optics.js (scatter)
    float d=length(ray),near=exp(-3.5*d),air=1.-smoothstep(.002,.392,code),y=lum(c);
    c*=(1.-medium.x*mix(.94,.7,smoothstep(.07,.24,y*gain0)))*(1.+medium.z*corto[0].rgb*step(.39,mask));
    float back=smoothstep(.525,.877,y)*air;
    // Under a closed cloud there is no sun in the air: then none of this is worked out.
    if(corto[1].x+corto[1].z>0.){
    // (what is left of the grain of the rays goes in the mean of four reads, HALF a point of that small picture out: then every other point counts for one half,
    // wherever one looks. A whole point out all four fell on the same half of the grain, and it stood on dark paint as a grid of dots, eight pixels apart.)
    vec2 h=smallPixel*.5;aura.a=.25*(texture2D(veil,uv+h).a+texture2D(veil,uv-h).a+texture2D(veil,uv+vec2(h.x,-h.y)).a+texture2D(veil,uv+vec2(-h.x,h.y)).a);
    // No veil on the far hills, they bring their own air.
    float land=1.-(1.-smoothstep(.004,.008,abs(mask-.97)))*(1.-smoothstep(.028,.042,code));
    float beams=aura.a*(corto[1].x+corto[1].y*air)*(.3+.7*max(dusk,woods*(1.-air)))*(1.-.782*back)*(1.-air*(1.-.75*near))*(.3*dusk+1.11*near);
    float v=max(medium.y,0.);
    v=mix(corto[2].x*(1.-exp(-v*corto[2].y)),v/sqrt(1.+11.*v*v),corto[2].z)*corto[1].z*(1.-smoothstep(.397,.764,code))
      *mix(mix(.25,1.,smoothstep(.045,.11,code)),corto[1].w*near,1.-smoothstep(.0003,.003,code));
    // veilTone() of optics.js: golden before leaves, nearly neutral before firs.
    vec3 tone=mix(corto[3].rgb,corto[4].rgb,max(smoothstep(.2,.55,(c.r-c.g)/max(c.r,1e-3)),corto[3].w))*mix(1.,mix(.6,1.,smoothstep(.02,.2,y*gain0)),corto[2].w);
    c+=tone*(v+beams)*land;
    }
    c+=aura.rgb*(1.-.575*back);
    if(seen0>0.){
      float low=smoothstep(.5,1.,dusk)*(1.-.7*woods);
      c+=sunHue*seen0*(mix(.45*(1.-.6*dusk),23.,low)*exp(-d*mix(30.,24.,low))+mix(.1*(1.-.6*dusk),.57,low)*exp(-d*mix(7.,6.,low))
        +(1.-.6*dusk)*.06*exp(-abs(ray.y)*260.-abs(ray.x)*5.));
    }
    c=developed(max(c,vec3(0.))*whiteBalance*(gain0*(1.033-vignette*dot(off,off))),step(mask,1.99)*smoothstep(.1,.145,code));
    return c+.0045*(noise(gl_FragCoord.xy)-.5);
  }
`
// The numbers of the frame, as optics.js works them out at every pixel.
const A=new T.Vector3(),B=new T.Vector3(),low3=new T.Vector3()
export function cortoFrame(u,speed=0){
  const [bounce,fog,knee,tone,leaf]=u.corto.value,dusk=u.dusk.value,dawn=u.dawn.value,woods=u.woods.value,rain=u.weatherRain.value,wet=u.wetAir.value,mist=u.mistLift.value,t=u.sunHue.value
  const out=(1-u.inside.value),dry=1-smooth(.3,.62,rain),low=smooth(.5,1,dusk)
  const k=out*(1-.4*dusk);bounce.set(mix(.62,.3,rain)*k,mix(.4,.3,rain)*k,mix(.2,.3,rain)*k,smooth(2,10,speed))
  const f=(.165+.29*woods)*out*(.72+.28*dusk)*dry*(1+.75*wet*(1-rain)+.6*dawn)*.4*1.36*mix(.6,1,dusk)
  fog.set(mix(.23,.62,woods)*f,(.77-.39*woods)*f,(.112+.78*woods)*(1-.25*dusk+.4*dawn)*dry*(1+.6*wet*(1-rain)),.35*woods*woods)
  const most=mix(mix(.13,.33,dawn),.17,low),still=(1-smooth(.3,.7,mist))*(1-low)
  knee.set(most,1/most,smooth(.3,.7,mist),still*(1-dawn))
  const a=mix(.55,.35,dawn),s=mix(.64,.74,low)
  A.set(mix(1,t.x,a),mix(1,t.y,a),mix(1,t.z,a));B.set(t.x*mix(1,t.x,.6),t.y*mix(1,t.y,.6),t.z*mix(1,t.z,.6))
  low3.set(t.x*mix(1,t.x,.45),t.y*mix(1,t.y,.45),t.z*mix(1,t.z,.45))
  A.lerp(low3,low).multiplyScalar(s);B.lerp(low3,low).multiplyScalar(s)
  tone.set(A.x,A.y,A.z,still*(1-.3*dawn));leaf.set(B.x,B.y,B.z,mix(.035,.093,Math.max(dusk,rain)))
}
