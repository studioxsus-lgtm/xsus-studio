const themes=[
 ['speed',/\b(?:speed|velocity|fast|vitesse|rapidité|shpejtësi|shpejtësinë)\b/iu,['folded-vector','prism','signal']],
 ['security',/\b(?:security|protection|trust|sécurité|confiance|siguri|mbrojtje|besim)\b/iu,['vector-core','bridge','circuit']],
 ['connection',/\b(?:connectivity|collaboration|connectivité|collaboration|lidhje|bashkëpunim)\b/iu,['offset-weave','connection','network']],
 ['precision',/\b(?:precision|accuracy|précision|saktësi|precizion)\b/iu,['vector-core','facet','axis']]
];
export function semanticSymbolOrder(directions,prompt){
 const positive=prompt.split(/\b(?:avoid|without|exclude|éviter|sans|shmang|pa)\s+/iu)[0];
 const matches=themes.filter(([,pattern])=>pattern.test(positive));
 if(!matches.length)return [...directions];
 const scores=new Map(directions.map(d=>[d,0]));
 for(const [, ,preferred] of matches)for(const [i,d] of preferred.entries())if(scores.has(d))scores.set(d,scores.get(d)+3-i);
 return [...directions].sort((a,b)=>scores.get(b)-scores.get(a));
}
