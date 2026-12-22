// Meridiana (sundial): the true mid-October sun over each real road, one hour
// per sky. No imports, so the browser, the baker (tools/real-light.mjs), the
// study (tools/sun-study.mjs) and the USD export all read the same table.
//
// World axes are turned per road by `rot` (public/real/<id>.json): the
// direction of world azimuth a is (sin a, ., -cos a), and a = grid azimuth -
// rot. Grid azimuth = true azimuth - the convergence of UTM zone 18, which
// stays under a degree here. Same convention as src/export-real.js.
const rad=Math.PI/180
// 15 October: declination -8.5 degrees, the equation of time +14 minutes.
export const DECLINATION=-8.5*rad
// Solar time to the watch on the dashboard (EDT): an hour of daylight saving,
// less the equation of time, and 4 minutes per degree from the 75th meridian.
export const watch=(solar,lon)=>solar+1-14.1/60-(lon+75)*4/60
export function solarPosition(lat,hours,dec=DECLINATION){
  const ha=(hours-12)*15*rad,f=lat*rad
  const el=Math.asin(Math.sin(f)*Math.sin(dec)+Math.cos(f)*Math.cos(dec)*Math.cos(ha))
  const az=Math.atan2(-Math.sin(ha),Math.tan(dec)*Math.cos(f)-Math.sin(f)*Math.cos(ha))
  return {el,az:(az+2*Math.PI)%(2*Math.PI)}
}
// Latitude, longitude, UTM grid convergence (degrees) of each road's middle,
// and its three hours in solar time. Chosen with tools/sun-study.mjs: the
// share of the road in the sun, and the sun 30 to 100 degrees off the way
// ahead rather than behind it. The sky keys name the game's three styles:
//   journey    early morning, mist in the valley
//   afternoon  the road's best sunny hour (on NY 9N, in the morning)
//   sunset     its golden hour: the evening sun, or the first where a mountain
//              takes that (NY 218 lies under Storm King, open to the east over
//              the Hudson)
// The ridges end the day early: at half past five they had the sun on half of NY 73
// and three fifths of NY 23A, and a golden hour without sun is only grey. So the
// evening is the last hour that still leaves it on two thirds of the road and more
// (tools/sun-study.mjs, column road), the morning the first one on 70 % of it.
// Eastern Daylight Time on 15 October / true azimuth / height in degrees:
//              journey             afternoon           sunset
//   ny23a       8:12 AM 112 10.4    3:42 PM 230 24.8    4:48 PM 244 14.5
//   whiteface   9:26 AM 127 21.3    3:41 PM 230 23.4    5:11 PM 248  9.6
//   ny86        8:56 AM 121 16.8    4:11 PM 236 19.1    5:05 PM 247 10.6
//   ny9n        8:11 AM 112  9.9    9:26 AM 127 21.8    4:59 PM 246 11.9
//   ny73        9:26 AM 127 21.4    3:56 PM 233 21.4    4:53 PM 244 12.6
//   ny218       8:57 AM 120 18.3    3:12 PM 224 29.4    7:57 AM 109  8.1
export const roads={
  ny23a:{lat:42.19,lon:-74.05,grid:.64,journey:7.5,afternoon:15,sunset:16.1},
  whiteface:{lat:44.38,lon:-73.88,grid:.78,journey:8.75,afternoon:15,sunset:16.5},
  ny86:{lat:44.35,lon:-73.86,grid:.80,journey:8.25,afternoon:15.5,sunset:16.4},
  ny9n:{lat:43.55,lon:-73.65,grid:.93,journey:7.5,afternoon:8.75,sunset:16.3},
  ny73:{lat:44.23,lon:-73.86,grid:.80,journey:8.75,afternoon:15.25,sunset:16.2},
  ny218:{lat:41.42,lon:-73.99,grid:.67,journey:8.25,afternoon:14.5,sunset:7.25}
}
export const skies=['journey','afternoon','sunset']
// World azimuth (rot in radians) and elevation of the sun at a solar hour.
export function sunOver(id,rot,hours){
  const r=roads[id],{el,az}=solarPosition(r.lat,hours)
  return {az:az-r.grid*rad-rot,el,trueAz:az}
}
// Watch time as people say it: 15.7 -> "3:42 PM".
export function clock(hours){
  const m=Math.round(hours*60),h=Math.floor(m/60)%24
  return `${(h+11)%12+1}:${String(m%60).padStart(2,'0')} ${h<12?'AM':'PM'}`
}
// What the menu calls a sky on this road: "First light", "Evening sun", ...
const title=(sky,solar)=>sky==='sunset'?solar<12?'First light':'Evening sun':sky==='journey'?'Morning mist':solar<12?'Mid-morning':'Afternoon'
// The three suns of a road: {journey, afternoon, sunset}, each {az, el
// (radians, world), trueAz, hours (solar), watch (EDT), label "First light",
// time "7:57 AM"}.
export function roadSuns(id,rot){
  const r=roads[id]
  if(!r)return null
  return Object.fromEntries(skies.map(s=>{
    const at=watch(r[s],r.lon)
    return [s,{...sunOver(id,rot,r[s]),hours:r[s],watch:at,label:title(s,r[s]),time:clock(at)}]
  }))
}
// For a menu: skyLabel('ny218','sunset') is "First light 7:57 AM".
export const skyLabel=(id,sky)=>{const s=roads[id]&&roadSuns(id,0)[sky];return s?s.label+' '+s.time:''}
