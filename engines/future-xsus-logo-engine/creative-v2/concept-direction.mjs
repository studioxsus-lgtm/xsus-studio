import {sculptedBrief,sculptedOrder} from './sculpted-direction.mjs';
import {identityDirections} from './semantic-identity.mjs';
import {semanticSymbolOrder} from './semantic-symbol-order.mjs';
const domains=[
 ['fashion',/fashion|couture|mode de luxe|mod[ëa] luksoze|luxury brand/i,['atelier','silk','halo','organic-orbit','facet','prism']],
 ['technology',/artificial intelligence|intelligence artificielle|inteligjenc[ëa] artificiale|technology|technologie|teknologji/i,['vector-core','quantum','circuit','axis','network','connection']],
 ['health',/healthcare|medical|clinic|santé|clinique|shëndet|klinik/i,['pulse','connection','flow','axis','network','signal']],
 ['finance',/finance|banking|investment|banque|financ|investim/i,['bridge','axis','connection','network','aperture','flow']],
 ['education',/education|school|university|éducation|école|arsim|shkoll/i,['signal','connection','axis','aperture','flow','network']],
 ['environment',/sustainab|ecology|environment|écologie|mjedis|ekologji/i,['botanical','leaf-pair','organic-bloom','flow','connection','network']],
 ['hospitality',/hotel|restaurant|hospitality|hôtel|restorant|mikprit/i,['aperture','flow','axis','connection','signal','network']]
];
export function conceptDirection(intent,prompt=''){
 const match=domains.find(([name,pattern])=>name!=='fashion'&&pattern.test(prompt))??domains.find(([,pattern])=>pattern.test(prompt))??(intent.traits?.style?.includes('futuristic')?domains.find(([name])=>name==='technology'):null);
 if(match?.[0]==='technology'&&sculptedBrief(prompt))return {domain:'technology',directions:sculptedOrder(prompt)};
 const original=/avoid generic icons|éviter les icônes génériques|shmang ikonat gjenerike/i.test(prompt);
 return match?{domain:match[0],directions:identityDirections(semanticSymbolOrder(original&&match[0]==='technology'?(/premium|minimalist|elegant|élégant|elegantë/i.test(prompt)?['swept-axis','fluid-cross','swept-loop','open-wave','ascending-arc','ribbon-peak']:['stepped-ribbon','cellular-lattice','circuit','folded-vector','offset-weave','generative-grammar']):match[2],prompt),prompt)}:{domain:'general',directions:[]};
}
