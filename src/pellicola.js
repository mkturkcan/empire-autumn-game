// Pellicola: from exposed scene light (mid grey .18) to the picture, the way
// colour film and a good camera do it. Real roads only; optics.js calls it.
//
// Shade and midtones: one curve on luminance, so every hue stays as lit.
// Highlights: the three layers of the film fill up one by one, after a little
// light has leaked between them. Strong red light also exposes the green
// layer and hardly the blue one, so a red maple in full sun goes to orange
// and then to yellow, never to pink; gold goes to cream; sky to pale blue.
// Saturation lifts muted colours (stone, grass, asphalt in shade) and leaves
// strong ones alone, so foliage does not turn to paint. Mauve is taken out of
// greys in shade.
//
// Check: node tools/film-ramp.mjs draws red, orange, yellow, sky blue and
// skin from .05 to 8 times white through this very shader.
// Needs from the caller: lum(), sat(), filmContrast, saturation, dusk,
// weatherRain.
export const filmGLSL=/*glsl*/`
  float filmCurve(float v){
    float x=v*pow(max(v,1e-6)/.18,filmContrast-1.);
    return x*(.8015*x+.8745)/(x*(.7978*x+.8582)+1.);
  }
  vec3 filmColour(vec3 c){
    float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));
    float strong=(hi-lo)/max(hi,1e-5);
    // Blue sky light and orange light thrown back by crowns and slopes add up
    // to mauve on asphalt in shade. Weak cool tints with more red than any
    // daylight has go back to the colour of open shade; the lab does the same.
    float tilt=c.b/max(c.g,1e-5)-1.,mauve=max(0.,c.r-c.g*(1.-.5*tilt));
    mauve*=smoothstep(0.,.06,tilt)*(1.-smoothstep(.16,.34,strong))*(1.-smoothstep(.2,.6,hi));
    c+=mauve*vec3(-.65,.3,0.);
    return max(mix(vec3(lum(c)),c,1.+(saturation-1.)*(1.-.85*strong)-.08*weatherRain),vec3(0.));
  }
  // paint: 0 for leaves in the sun, which may burn, 1 for all else
  vec3 film(vec3 c,float paint){
    float y=max(lum(c),1e-6);
    vec3 plain=c*filmCurve(y)/y;
    float hi=max(plain.r,max(plain.g,plain.b)),k=smoothstep(.3,.92,hi);
    if(k<=0.)return plain;
    // Leaks between the layers; each row adds up to 1, so greys stay grey.
    vec3 m=vec3(dot(c,vec3(.965,.033,.002)),dot(c,vec3(.05,.925,.025)),dot(c,vec3(.01,.075,.915)));
    float top=max(m.r,max(m.g,m.b));
    // How early the layers fill up. At the golden hour later: the glow beside
    // the sun keeps its gold, and bleaches only close to the disc.
    float g=mix(.55,.26,dusk);
    vec3 layers=vec3(filmCurve(m.r*g),filmCurve(m.g*g),filmCurve(m.b*g))*(filmCurve(top)/max(filmCurve(top*g),1e-6));
    // Paint and leaves of one strong colour keep it: the whole follows the curve of the
    // brightest channel and goes white only far above it. (One by one, the sun spots
    // on an orange car turned yellow and white, with red rims.)
    // Its strongest channel would stand at the top from one stop over white on, and a red
    // car would be one flat neon red: beyond .9 it climbs slower, ten steps of 255 for a
    // stop, so the form stays.
    float head=max(c.r,max(c.g,c.b)),deep=1.-min(c.r,min(c.g,c.b))/max(head,1e-5),held=pow(1.+head*head*1.23,-.32*paint);
    vec3 body=c*(filmCurve(head*held)/max(head,1e-6));
    // Yellow and orange paint: the green layer follows its own curve, so it turns
    // to pale gold on the way up. (At a fixed hue it went over salmon.)
    body.g+=.75*paint*max(0.,filmCurve(c.g*held)-body.g)*smoothstep(.03,.2,(c.g-c.b)/max(head,1e-5))*step(c.g,c.r);
    layers=mix(layers,body,mix(.8*smoothstep(.62,.9,deep)*(1.-smoothstep(1.6,12.,head)),.92*smoothstep(.55,.85,deep)*(1.-.75*smoothstep(3.,16.,head)),paint));
    return min(mix(plain,layers,k),vec3(1.));
  }
`
// The settings optics.js uses with it on real roads.
export const filmSet={contrast:1.22,saturation:1.16}
