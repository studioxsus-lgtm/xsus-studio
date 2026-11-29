import {geometricLetter} from '../graphic-v3/geometric-letter.mjs';
import {flatten,fit,combine,area,box} from './contours.mjs';
import {geometricHarmony} from './geometric-harmony.mjs';
export function fuseBrandInitial(base,initial){
 const glyph=geometricLetter(initial);
 if(!glyph||!base.length||!area(base))return null;
 const b=box(base),w=b.maxX-b.minX,h=b.maxY-b.minY;
 for(const scale of [.48,.36,.28]){
  const inset=fit(flatten(glyph),w*scale,h*scale,(b.minX+b.maxX)/2,(b.minY+b.maxY)/2);
  const a=area(inset);if(!a)continue;
  if(area(combine(inset,base,'cut'))>a*.001)continue;
  const paths=combine(base,inset,'cut'),retained=area(paths)/area(base);
  // Enclosed letter counters are intentional islands, not stray fragments.
  const before=geometricHarmony(base),after=geometricHarmony(paths);
  const counters=Math.max(0,flatten(glyph).length-1);
  if(retained>=.70&&retained<=.96&&after.acceptable&&after.score>=before.score-.12&&after.tiny<=before.tiny+counters&&paths.every(r=>area([r])>=area(base)*.001))return {paths,mode:'integrated-initial'};
 }
 return null;
}
