// V14.4: explicit cross-page numeric handoffs for natural calculation graphs.
// Resolve only named tools and declared fields, never guess a route or target.
const grammar={
 en:{
  cue:/^(?:when (?:the )?visitors (?:continue|go|move) from|(?:connect|link) (?:the )?calculator)/u,
  link:/^when (?:the )?visitors (?:continue|go|move) from (.+?) to (.+?), (?:carry|transfer|copy) (.+)$/u,
  join:/ (?:and) /u,pair:/^(.+?) into (.+)$/u,
  question:'Name both calculators and their existing pages, and explicitly map each numeric value, e.g. When visitors continue from Quote to Review, carry Total into Amount and Quantity into Units. Receiving ranges must cover every possible transferred value.'
 },
 sq:{
  cue:/^(?:kur vizitoret (?:vazhdojne|kalojne) nga|lidh kalkulatorin)/u,
  link:/^kur vizitoret (?:vazhdojne|kalojne) nga (.+?) (?:te|tek) (.+?), (?:kalo|transfero|kopjo) (.+)$/u,
  join:/ dhe /u,pair:/^(.+?) ne (.+)$/u,
  question:'Përcakto emrat e dy kalkulatorëve, faqet dhe fushat, p.sh. Kur vizitorët vazhdojnë nga Oferta te Përmbledhja, kalo Totali në Vlera dhe Sasia në Njësitë. Kufijtë pritës duhet të mbulojnë çdo vlerë të transferuar.'
 },
 fr:{
  cue:/^(?:lorsque les visiteurs passent de|quand les visiteurs passent de|reliez le calculateur)/u,
  link:/^(?:lorsque|quand) les visiteurs passent de (.+?) a (.+?), (?:transferez|copiez) (.+)$/u,
  join:/ et /u,pair:/^(.+?) vers (.+)$/u,
  question:'Nommez les deux calculateurs et leurs pages existantes, puis chaque correspondance : Lorsque les visiteurs passent de Devis à Récapitulatif, transférez Total vers Montant et Quantité vers Unités. Les bornes de destination doivent couvrir toutes les valeurs transférées.'
 }
};
export const handoffQuestion=language=>grammar[language]?.question;
export const hasHandoffCue=(s,language)=>!!grammar[language]?.cue.test(s);
export function readNaturalHandoff(s,language){
 const g=grammar[language],m=g?.link.exec(s);if(!m)return null;
 const pairs=m[3].split(g.join);
 if(pairs.length<1||pairs.length>4)throw Error('Unsupported mapping count');
 return {source:m[1],target:m[2],mapping:pairs.map(pair=>{
  const p=g.pair.exec(pair);if(!p)throw Error('Missing explicit mapping');
  return {from:p[1],to:p[2]};
 })};
}
// Require full coverage (not just intersecting ranges) for newly generated
// natural handoffs. Existing structured transfers retain their legacy rules.
export function attachNaturalHandoffs(plans,links,fold,proofs){
 const titles=new Map();
 for(const p of plans){const k=fold(p.graph.title);if(titles.has(k))throw Error('Ambiguous tool title');titles.set(k,p)}
 const used=new Set();
 const unique=(nodes,label)=>{const found=nodes.filter(n=>fold(n.label)===label);if(found.length!==1)throw Error('Unknown field');return found[0]};
 for(const link of links){
  const source=titles.get(link.source),target=titles.get(link.target);
  if(!source||!target||source===target||fold(source.page)===fold(target.page)||used.has(source)||used.has(target))throw Error('Two distinct, unlinked pages required');
  const froms=new Set(),tos=new Set(),proof=proofs.get(source);
  const mapping=link.mapping.map(m=>{
   const a=unique([...source.graph.inputs,...source.graph.outputs],m.from),b=unique(target.graph.inputs,m.to);
   if(froms.has(a.key)||tos.has(b.key))throw Error('Repeated mapping');
   froms.add(a.key);tos.add(b.key);
   const [min,max]=proof.ranges.get(a.key),d=b.domain;
   // Exported outputs use a 12-significant-digit display representation.
   // Include rounded endpoints in the bound proof, too.
   const low=Math.min(min,Number(min.toPrecision(12))),high=Math.max(max,Number(max.toPrecision(12)));
   if(!['integer','decimal'].includes(d.kind)||low<d.min||high>d.max||d.kind==='integer'&&!proof.integers.has(a.key))throw Error('Receiver cannot accept every value');
   return {from:a.label,to:b.label};
  });
  source.transfer={target:target.graph.title,mapping};used.add(source);used.add(target);
 }
}
