import {characterIntent} from './character.mjs';
import {instructions,clauses,groupedInitials,orderedColors} from './brief-language.mjs';
import {classify,fold} from './industries.mjs';
import {subjects} from './fusion.mjs';
import {catalogRequest,catalogIds} from '../symbol-catalog.mjs';
export const inks={black:'#14151b',gold:'#b28a3e',silver:'#e1e6ef',blue:'#2563eb',deepBlue:'#142857',white:'#ffffff',violet:'#743cd3',green:'#23704e',red:'#bb3441'};
const colors={black:['black','noir','noire','zezë','zi','zeza','noires','noirs'],gold:['gold','golden','doré','or','artë','të arta','dorée','ari'],silver:['metallic silver','silver','argent métallique','argent','argjend','argjendi'],deepBlue:['deep midnight blue','midnight blue','deep blue','navy blue','dark blue','bleu profond','bleu marine','blu e thellë','blu e errët'],blue:['blue','bleu','bleue','blu'],white:['white','blanc','blanche','bardhë'],violet:['violet','violette','vjollcë'],green:['green','vert','gjelbër','gjelbërt','verte','jeshile'],red:['red','rouge','kuqe','kuq']};
function matches(text,vocab){
 const hay=' '+fold(text)+' ';
 // Keep a second, explicitly requested blue after compound shades such as bleu profond.
 const plain=vocab===colors?colors.deepBlue.reduce((s,label)=>s.replaceAll(' '+fold(label)+' ',m=>' '.repeat(m.length)),hay):hay;
 return Object.entries(vocab).map(([id,names])=>({id,i:Math.min(...names.map(n=>{const at=(id==='blue'?plain:hay).indexOf(' '+fold(n)+' ');return at<0?Infinity:at}))})).filter(x=>Number.isFinite(x.i)).sort((a,b)=>a.i-b.i).map(x=>x.id);
}
export function options(value){
 if(!value||value.version!=='2.0.0'||Object.keys(value).some(k=>!['version','seed','count','slot','revision'].includes(k)))throw TypeError('invalid_creative_options');
 if(value.count!==undefined&&![3,6,9,12].includes(value.count))throw TypeError('invalid_count');
 for(const k of ['seed','revision','slot'])if(value[k]!==undefined&&(!Number.isSafeInteger(value[k])||value[k]<0||value[k]>(k==='slot'?11:2147483647)))throw TypeError('invalid_'+k);
 if(value.slot!==undefined&&value.slot>=(value.count??12))throw TypeError('invalid_slot');
 return value;
}
export function interpret(prompt,brief,opts){
 options(opts);
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>4000||typeof brief?.name!=='string'||!brief.name.trim()||[...brief.name].length>80)throw TypeError('invalid_brief');
 const selector=prompt.match(/\n\[XSUS symbol: ([a-z0-9-]+)\]$/);
 const text=prompt.replace(/\n\[XSUS symbol: [a-z0-9-]+\]$/,'').normalize('NFC');
 // In Albanian, 'ari' can mean gold or bear. Resolve noun phrases only
 // after removing literal brand names, leaving 'ngjyrë ari' as a color.
 const request=instructions(text,brief.name).replace(/^ari(?=\s+(?:i\s+(?:qet[ëe]|eg[ëe]r|buz[ëe]qeshur|g[ëe]zuar|zem[ëe]ruar|miq[ëe]sor)|n[ëe]\s+(?:vrap|k[ëe]mb[ëe]|k[ëe]rcim)|duke\s+(?:vrapuar|k[ëe]rcyer)|q[ëe]\s+(?:vrapon|k[ëe]rcen)))/iu,'ariu').replace(/\b(maskot[ëea]|nj[ëe]|figur[ëea]|kok[ëea]|simboli?)\s+(?:(?:me|e|i|t[ëe])\s+)?ari\b/giu,'$1 ariu');
 const {wanted,excluded}=clauses(request);
 const forbidden=new Set(),unknown=[];
 for(const block of excluded){
  if(/^(?:(?:effect|efekt|effet) )?(?:neon|neoni|metallic|metalik|metallique|glass|xham|verre|crystal|kristal|cristal|3d)(?: effect)?$/.test(fold(block)))continue;
  const deny=[...matches(block,subjects),...matches(block,colors)];
  const catalog=catalogRequest(block,brief.name);if(catalog)deny.push(catalog);
  if(!deny.length&&block.trim()&&!/^(generic icons|generic shapes|generic forms|ordinary compositions|generic compositions|common compositions|format gjenerike|forma gjenerike|kompozimet e zakonshme|kompozime të zakonshme|formes génériques|compositions ordinaires|unnecessary fragments|repetitive symbols|fragments inutiles|fragmente të panevojshme)$/i.test(block.trim())&&!(/avoid generic icons/i.test(text)&&/premium|elegant/i.test(text)&&/technology|futuristic/i.test(text)&&/^(heavy geometric blocks|arbitrary central cutouts)$/i.test(block.trim())))unknown.push(block);
  for(const item of deny)forbidden.add(item);
 }
 const profile=classify(wanted,brief.industry);
 const inspiration=/\b(?:inspired by|inspiré de|frymëzuar nga)\s+(?:the\s+|les\s+|nga\s+)?(?:letters?|lettres?|shkronjat?)\s+[A-ZËÇ](?:\s+(?:and|et|dhe)\s+[A-ZËÇ])?/iu;
 const artisticInitials=/\b(?:artistic|artistik[ae]?|artistique|interwoven|interlocking|interlaced|woven|nderthurur[ae]?|entrelace[es]*|tresse[es]*)\b/.test(fold(wanted));
 const letterRequest=wanted.replace(inspiration,' ')
  .replace(/(monogram(?:me|in)?)\s+(?:artistik|artistique|i nd[ëe]rthurur|entrelac[ée])\s+/giu,'$1 ')
  .replace(/\bshkronja (?:t[ëe] )?personalizuara\b/giu,' ')
  .replace(/\bmonogram (?:i |t[ëe] )?personalizuar\b/giu,'monogram')
  .replace(/\bmonogramme personnalis[ée](?!\p{L})/giu,'monogramme');
 const letters=letterRequest.match(/(?<!\p{L})(?:monogram(?:me|in)?|initials?|initiales?|inicialet|letters?|lettres?|shkronj(?:a|at|ën|ë)|number|chiffre|numër)(?!\p{L})\s*[:=]?\s*["'«“]?([A-Za-zËÇëç0-9]{1,5})(?![\p{L}\p{N}])/iu)??letterRequest.match(/(?:^|\s)([A-ZËÇ0-9]{1,5})\s*\+/u);
 const accented=artisticInitials&&letterRequest.match(/(?:monogram(?:me|in)?|initiales?|inicialet|letters|lettres|shkronjat)\s*[:=]?\s*["«“]?([A-ZËÇÀÂÆÉÈÊÎÏÔŒÙÛÜŸ0-9])(?:\s*(?:&|\+|dhe|and|et)\s*)?([A-ZËÇÀÂÆÉÈÊÎÏÔŒÙÛÜŸ0-9])(?![\p{L}\p{N}])/iu);
 const glyphs=groupedInitials(letterRequest)??(accented&&/[ÀÂÆÉÈÊÎÏÔŒÙÛÜŸ]/iu.test(accented[1]+accented[2])?accented[1]+accented[2]:null)??(letters&&!/^(and|with|avec|for|the|logo|pour|për|des|une|les)$/iu.test(letters[1])?letters[1]:null);
 const required=matches(wanted,subjects).filter(k=>!forbidden.has(k));
 const animalView=/\b(?:profile|profil|profili|anash|side view)\b/.test(fold(wanted))?'profile':
  /\b(?:wings spread|spread wings|outstretched wings|wings outstretched|open wings|krahe te hapur[ae]?|ailes (?:ouvertes|deployees))\b/.test(fold(wanted))?'wings':
  /\b(?:front view|front facing|frontal[ei]?|de face|perballe|nga perpara)\b/.test(fold(wanted))?'front':null;
 const character=required.length===1&&!['profile','wings'].includes(animalView)?characterIntent(required[0],fold(wanted)):null;
 const fusion=required.length>=2&&!selector&&/\b(?:fuse|fusion|merge|combine|blend|unify|bashko(?:ni)?|bashkim|shkri[j]?|kombino(?:ni)?|nd[ëe]rthur|fusionne[rz]?|combiner|reunis|unir)\b/.test(fold(wanted));
 const picked=selector?.[1]??catalogRequest(wanted,brief.name);
 const vocab={
  style:{luxury:['luxury','luxe','luxueux','luksoz','luksoze','luxueuse'],minimal:['minimal','minimalist','minimaliste'],abstract:['abstract','abstrait','abstrakt','abstrakte','abstraite'],angular:['angular','angulaire','këndor'],rounded:['rounded','arrondi','rrumbullakosur'],futuristic:['futuristic','futuriste','futurist','futuristike','futuristik','futuristë']},
  usage:{app:['mobile','app icon','aplikacion','aplikacioni','aplikacione','icône d’application','app'],print:['print','business cards','business card','cartes de visite','carte de visite','kartëvizitë','kartëvizita','vizitkarta','impression','shtyp'],web:['website','site internet','site web','faqen','web','faqe']},
  audience:{children:['children','enfants','fëmijë','fëmijët','kids','enfant'],enterprise:['enterprise','entreprises','biznese'],premium:['premium','luxury','luxe','luksoz','luksoze','luxueuse']},
  mood:{calm:['calm','calme','qetë','qetësi','apaisant'],energetic:['energetic','énergie','energji','energjike','energjetik','énergique'],trust:['trust','confiance','besim','besueshmëri','trustworthy','fiable']},
  layout:{horizontal:['horizontal','horizontale'],stacked:['stacked','vertikal','vertikale','vertical','verticale','verticales','empilée','empilé'],icon:['icon only','symbol only','vetëm simbol','vetëm simboli','icône seule','symbole seul']},
  typography:{sans:['sans-serif','sans serif'],serif:['serif','empattements'],bold:['bold','gras','trashë','të trasha','grasse']}
 };
 const traits=Object.fromEntries(Object.entries(vocab).map(([k,v])=>[k,matches(wanted,v)]));
 if(/\bsans-serif\b/i.test(wanted)&&!/\bserif\b/i.test(wanted.replace(/\bsans-serif\b/gi,'')))traits.typography=traits.typography.filter(k=>k!=='serif');
 const numbers={three:3,tri:3,tre:3,trois:3,six:6,gjashte:6,nine:9,neuf:9,nente:9,twelve:12,douze:12,dymbedhjete:12};
 const counted=fold(wanted).replace(/(three|tri|tre|trois|six|gjashte|nine|neuf|nente|twelve|douze|dymbedhjete)(?=\s+(?:[\p{L}-]+\s+){0,5}(?:variant|concept|logo|koncep|version|ide|proposition))/giu,w=>numbers[w.toLowerCase()]);
 const artStyle=/\b(?:fluid[e]?s?|flowing|rrjedhsh(?:em|me)|valezues[ei]?|ondulantes?)\b/.test(fold(wanted))?'fluid':
  /\b(?:geometric(?:al)?|geometriques?|gjeometrik[ae]?)\b/.test(fold(wanted))?'geometric':
  /\b(?:dynamic|kinetic|dynamique[s]?|cinetiques?|dinamik[ae]?|kinetik[ae]?)\b/.test(fold(wanted))?'dynamic':null;
 const styledSymbol=!!artStyle&&/\b(?:symbols?|symboles?|simboli?|simbole|marks?|icons?|ikona?|ikone|icones?)\b/.test(fold(wanted));
 const artisticSymbol=styledSymbol||/\b(?:artistic (?:(?:fluid|geometric|dynamic|kinetic|flowing) )?(?:symbol|mark|icon)s?|(?:simboli?|simbole|ikona?) artistik[ae]?|(?:symboles?|icones?) artistiques?)\b/.test(fold(wanted));
 const originalSymbol=artisticSymbol||[
  /\b(?:(?:original|unique|custom|bespoke) (?:abstract )?(?:symbols?|marks?|icons?)|(?:symbols?|icons?|marks?|logos?) from scratch)\b/,
  /\b(?:simboli?|simbole|ikone|ikona|logo) (?:origjinale?|unike?|nga zero)\b/,
  /\b(?:symboles?|icones?|logos?) (?:originale?s?|originaux|uniques?|sur mesure)\b/
 ].some(pattern=>pattern.test(fold(wanted)));
 const complexSymbol=[
  /\b(?:interwoven|interlocking|braided|woven|entrelaces?|entrelacees?|tresses?|nderthurur[ae]?|gershetuar[ae]?)\b/,
  /\b(?:complex|intricate|detailed) (?:original |abstract |vector )*(?:symbols?|marks?|icons?|shapes?|logos?)\b/,
  /\b(?:simboli?|simbole|forma?|logo|ikona?|symboles?|formes?|icones?) (?:origjinal |vektoriale? |vectorielles? |te |e |i )*(?:kompleks[eë]?|nderlikuara?|detajuara?|complexes?|detailles?|detaillee?s?)\b/
 ].some(pattern=>pattern.test(fold(wanted)));
 return {...(character?{character}:{}),...(animalView?{animalView}:{}),...(fusion?{fusion}:{}),...(artStyle?{artStyle}:{}),artisticInitials,complexSymbol,originalSymbol,artisticSymbol,avoidFragments:excluded.some(b=>/^(unnecessary fragments|fragments inutiles|fragmente të panevojshme)$/iu.test(b.trim())),required,forbidden:[...forbidden],unknown,glyphs,profile,traits,colors:orderedColors(wanted,colors,matches,forbidden),
  selected:picked&&catalogIds.includes(picked)&&!forbidden.has(picked)?picked:null,explicit:!!selector||!!(artisticSymbol&&picked&&catalogIds.includes(picked)&&!forbidden.has(picked)),
  count:opts.count??Number(counted.match(/\b(12|9|6|3)\s+(?:[\p{L}-]+\s+){0,5}(?:variant|concept|logo|koncep|version|ide|proposition)/iu)?.[1]??3),
  complexity:complexSymbol||/detail|complex|détail|hollësi/i.test(wanted)?3:/minimal|simple|thjesht/i.test(wanted)?1:2,
  family:matches(wanted,{radial:['radial','radiale'],organic:['organic','organique','organik'],fractal:['fractal','fraktal'],spiral:['spiral','spirale'],modular:['modular','modulaire'],network:['network','réseau','rrjet'],polygon:['polygon','polygone','poligon']})[0],
  negative:/negative space|espace n.gatif|hap.sir. negative/iu.test(wanted),open:/open contour|contour ouvert|kontur t. hapur/iu.test(wanted),
  mirror:/mirror|miroir|pasqyr/iu.test(wanted),culture:wanted.match(/(?:inspired by|inspiré de|frymëzuar nga)\s+([^.;]{1,48})/iu)?.[1]?.trim()};
}
