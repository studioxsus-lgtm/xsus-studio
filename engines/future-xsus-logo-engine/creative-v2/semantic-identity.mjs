const values=[
 ['innovation',/innovation|inovacion|innovation technologique/iu,['generative-grammar','stepped-ribbon','folded-vector']],
 ['intelligence',/intelligence|inteligjenc[ëa]/iu,['cellular-lattice','network','circuit']],
 ['energy',/energy|énergie|energji/iu,['folded-vector','pulse','flow']],
 ['calm',/calm|serenity|sérénité|qetësi/iu,['halo','organic-orbit','silk']],
 ['growth',/growth|croissance|rritje/iu,['botanical','leaf-pair','organic-bloom']],
 ['trust',/trust|confiance|besim/iu,['bridge','cellular-lattice','vector-core']]
];
export function identityDirections(directions,prompt){
 const positive=prompt.normalize('NFKC').split(/(?:^|\s)(?:avoid|without|exclude|éviter|sans|shmang|pa|no|not|pas de|jo)\s+/iu)[0];
 const matches=values.filter(([,pattern])=>pattern.test(positive));
 if(!matches.length)return [...directions];
 const scores=new Map(directions.map(d=>[d,0]));
 for(const [,,preferred] of matches)for(const [i,d] of preferred.entries())scores.set(d,(scores.get(d)??0)+3-i);
 // Keep four or more industry directions; introduce at most two new families.
 const added=[...scores.keys()].filter(d=>!directions.includes(d)).sort((a,b)=>scores.get(b)-scores.get(a)).slice(0,2);
 return [...directions,...added].sort((a,b)=>scores.get(b)-scores.get(a)).slice(0,directions.length);
}
