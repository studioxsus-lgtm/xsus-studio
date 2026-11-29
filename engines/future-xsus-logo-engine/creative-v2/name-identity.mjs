export function nameIdentity(name){
 const letters=Array.from(name.normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase()).filter(c=>/^[A-Z]$/.test(c));
 const angular=letters.filter(c=>'AKMVWXYZ'.includes(c)).length/Math.max(1,letters.length);
 const curved=letters.filter(c=>'BCDGOPQRSU'.includes(c)).length/Math.max(1,letters.length);
 return {angular,curved,initial:letters[0]??'',length:letters.length};
}
export function nameDirections(directions,name){
 const p=nameIdentity(name);
 const preferred=p.angular>=.5?['stepped-ribbon','folded-vector','axis','facet']:p.curved>=.6?['organic-orbit','halo','flow','organic-bloom']:[];
 // Preserve the first semantic direction; only reorder existing choices.
 return [...directions.slice(0,1),...directions.slice(1).sort((a,b)=>Number(preferred.includes(b))-Number(preferred.includes(a)))];
}
export function opticalPairGap(pair,tracking){
 const adjustment=/^(AV|VA|AW|WA|AY|YA|TA|AT|AX|XA|LT|LY|TO|VO)$/.test(pair)?.025:0;
 return Math.max(.07,tracking-adjustment);
}
