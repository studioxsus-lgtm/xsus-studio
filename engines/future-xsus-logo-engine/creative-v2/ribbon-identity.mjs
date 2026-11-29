// Letter inspiration changes the skeleton, never stamps a glyph inside a container.
export function ribbonIdentity(name){
 const letters=Array.from(name.normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase()).filter(x=>/^[A-Z]$/.test(x));
 const first=letters[0]??'',angular=letters.filter(x=>'AKMVWXYZ'.includes(x)).length/Math.max(1,letters.length);
 return {apex:'AMNVW'.includes(first)&&!!first,cross:letters.includes('X'),angular};
}
