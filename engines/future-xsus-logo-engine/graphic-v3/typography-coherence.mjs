// Classify the actual mark contours, rather than relying on industry alone.
export function typographyCoherence(mark,family){
 const commands=mark.flatMap(l=>l.commands??[]);
 const segments=commands.filter(c=>['L','Q','C','A'].includes(c[0]));
 if(segments.length<4)return {family,constructive:true};
 const curved=segments.filter(c=>c[0]!=='L').length/segments.length;
 // Polygonal marks retain sharp letter terminals; curved marks may use rounded skeletons.
 return {family,constructive:curved>=.25,...(curved>=.25?{curved:true}:{})};
}
