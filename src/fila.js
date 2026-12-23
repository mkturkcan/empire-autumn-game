// Fila (row) • several firs on one card.
// The fir wood of the heights is closed, yet a tree there is two to three metres wide and the seats of the far wood (lontano.js, semina.js) lie seven apart: one tree a seat
// stood on white ground like pepper. A card there shows a row of them instead, each with its own picture, height and foot. A point of the card looks at the two trees whose
// places are nearest, so that costs the same for three trees as for eight.
import {real} from './route.js'
export const PASSO=.4 // from one tree to the next, in widths of its picture (the painted tree fills the middle half of that)
export const FITTO=1.25 // how much wider than its seat a row is
export const MOLTI=8
// How many stand on a card: seat: metres from one seat to the next, own: metres of one picture
export const quanti=(seat,own)=>Math.min(MOLTI,Math.max(3,Math.ceil(FITTO*seat/(own*PASSO))))
export const largo=n=>1+(n-1)*PASSO
// The islands of dwarf fir above the tree line: where in the noise (fields, its red and blue), and between which values the first and the last of them stand. crinale.js isole().
export const ISOLE=['.0047','.13','.25','.75']
// Vertex program. filaPasso: number and lie in one number. n: how many; lie: how much higher on the card a tree appears that stands a metre nearer to the eye, in heights of the
// card. (The ground falls towards the eye there: who stands before the row stands lower, who stands behind it higher.)
export const filaVert=/*glsl*/`
float filaPasso(float n,float lie){return n+16.*floor(clamp(2.4*lie,-.25,.25)*32.+10.5);}
`
// Under the tree line the firs of the road's own corridor (scatter.js) are waist to head high and stand metres apart: from 70 m on rows stand between them, each from a distance
// of its own. For both vertex programs; E: metres above the sea, s3: a number of the card.
export const altaFila=real?.treeline?`float da=70.+90.*fract(s3*71.3);if(folla>.5)keep=max(keep,smoothstep(da,da+30.,dist)*smoothstep(${(real.treeline-230).toFixed(1)},${(real.treeline-130).toFixed(1)},E));`:''
// Pixel program. q: place on the card, in widths of a picture from its left edge and in heights of it; posa: filaPasso(); su: how much higher the ground lies one picture to the
// right, in heights; pick: the card's own number. Returns the picture there. qui: where it was read; alto: how high on the tree; verso: -1 where the picture is mirrored.
export const filaFrag=/*glsl*/`
vec4 fila(vec2 q,float posa,float su,float pick,float lod,out vec2 qui,out float alto,out float verso){
  float n=mod(posa,16.),lie=(floor(posa*.0625)-10.)*.0625,p=(q.x-.5)*${(1/PASSO).toFixed(4)},k=clamp(floor(p+.5),0.,n-1.),e=clamp(k+(p>k?1.:-1.),0.,n-1.);
  vec2 d=fract(pick*83.1+vec2(k,e)*.5698)-.5;bool prima=d.x>=d.y;
  vec4 L=vec4(0.);qui=vec2(.5);alto=q.y;verso=1.;
  for(int i=0;i<2;i++){
    bool a=(i==0)==prima;float j=a?k:e,D=lie*(a?d.x:d.y),s=min(.62+.37*fract(pick*57.3+j*.7548),.99-D),r=fract(pick*31.7+j*.618),x=q.x-.5-j*${PASSO.toFixed(4)}-.14*(r-.5),y=(q.y+su*x-D)/s,g=fract(r*7.)<.5?-1.:1.;
    x/=mix(.8,1.,s);
    if(abs(x)<.49&&y<.99&&y>0.){
      vec2 v=vec2((pick<.50013?floor(r*3.999):5.+floor(r*2.999))+.5+g*x*.987,3.0065+y*.987)*.125;vec4 f=textureLod(treeline,v,max(0.,lod-.5-log2(s)));
      if(f.a>L.a){L=f;qui=v;alto=y;verso=g;}
      if(L.a>.4)break;
    }
  }
  return L;
}
`
