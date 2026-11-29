import {brandGeometry} from '../creative-v2/brand-geometry.mjs';
// Bounded monotone coordinate mapping preserves contour topology and endpoints.
export function letterformProfile(name,slot=0){
 const seed=brandGeometry(name).seed;
 return {waist:((seed>>>8)%9-4)*.012,tracking:.10+((seed+slot)%5)*.01};
}
export function shapeLetterform(x,y,profile){
 return [x+profile.waist*4*x*(1-x)*(1+2*y),y];
}
