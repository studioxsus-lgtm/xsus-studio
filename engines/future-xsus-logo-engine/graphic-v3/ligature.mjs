import {flatten,combine,area,box,transform} from '../creative-v2/contours.mjs';
// Join only compatible upright stems, preserving counters and original text.
export function joinLigature(left,right,pair,size){
 if(!['HE','HN','NH','NE','LE','LH'].includes(pair)||size<12)return null;
 const a=flatten(left),b=flatten(right),u=box(a),v=box(b);
 const gap=v.minX-u.maxX;
 if(gap<0||gap>size*.18)return null;
 const y=Math.min(u.maxY,v.maxY)-size*.12,h=size*.065;
 const bridge=[[u.maxX-size*.04,y-h],[v.minX+size*.04,y-h],[v.minX+size*.04,y+h],[u.maxX-size*.04,y+h]];
 // Require actual contact at both ends.
 if(area(combine(a,[bridge],'intersect'))<size*size*.001||area(combine(b,[bridge],'intersect'))<size*size*.001)return null;
 const paths=combine([...a,...b,bridge]),before=area(a)+area(b);
 if(paths.length!==a.length+b.length-1||area(paths)<before*.99||area(paths)>before*1.08)return null;
 return paths.flatMap(r=>[...r.map(([x,y],i)=>[i?'L':'M',x,y]),['Z']]);
}
