// Shared by the stream, audio sources, landscape worker and waterfall.
import {real} from './route.js'
export const FALL=4114, IMPACT=8.61
export function cascadeClearing(d,l,pad=0){
  return !real&&l>7.23&&l<21.8+pad&&d>FALL-8.5-pad&&d<FALL+10.1+pad
}
