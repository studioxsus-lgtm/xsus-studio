import {combine,line,box,area} from '../creative-v2/contours.mjs';
const skeletons={
 A:[[[12,88],[50,12],[88,88]],[[30,55],[70,55]]],
 X:[[[12,12],[88,88]],[[88,12],[12,88]]],
 N:[[[12,88],[12,12],[88,88],[88,12]]],
 H:[[[12,12],[12,88]],[[88,12],[88,88]],[[12,50],[88,50]]],
 E:[[[88,12],[12,12],[12,88],[88,88]],[[12,50],[72,50]]],
 V:[[[12,12],[50,88],[88,12]]],
 T:[[[12,12],[88,12]],[[50,12],[50,88]]],
 L:[[[12,12],[12,88],[88,88]]]
};
export function constructGlyph(letter,weight=.22){
 const strokes=skeletons[letter];if(!strokes)return null;
 const w=Math.max(16,Math.min(24,weight*100));
 const paths=combine(strokes.flatMap(s=>line(s,w)));
 if(!paths.length||!area(paths))return null;
 const b=box(paths),dx=b.maxX-b.minX,dy=b.maxY-b.minY;
 return paths.flatMap(r=>[...r.map(([x,y],i)=>[i?'L':'M',(x-b.minX)/dx,(y-b.maxY)/dy]),['Z']]);
}
