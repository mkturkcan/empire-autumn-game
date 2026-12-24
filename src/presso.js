// Presso (close by): where a point of the road lies, counted from the car. A number of four bytes has seven digits: ten kilometres along a road it steps by a millimetre, and in front of the bumper
// one point of a 4K picture is not much wider than that. Which part of a scan a point shows, and how fine, was half chance there: the stones of the asphalt frayed into dots, the farther along the
// road the more. Counted from the car on it is exact.
//   presso    metres across the road, and along it from where the car is. What changes from one point of the picture to the next is taken from this
//   giro(m)   metres along the road since the last multiple of m: for scans laid out in pieces of m metres
//   gaze      from the eye to the point
// (The vertex program of the road, surface.js, writes presso and gaze.)
export const pressoGLSL=/*glsl*/`
uniform float odometer;
varying vec2 presso;
varying vec3 gaze;
float giro(float m){float y=presso.y+odometer-m*floor(odometer/m);return y-m*floor(y/m);}
`
