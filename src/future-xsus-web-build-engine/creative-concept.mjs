// V12.1 / V19.1: compose explicitly requested moods into a coherent spatial
// direction. Only bounded multilingual style phrases are accepted; no
// untrusted CSS, copy, claims, capabilities, or external assets are generated.
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const aliases=new Map(Object.entries({
 'elegant':'elegant','elegante':'elegant','premium':'elegant','luxury':'elegant','luksoz':'elegant','luksoze':'elegant','luxe':'elegant','haut de gamme':'elegant',
 'minimal':'minimal','minimalist':'minimal','minimalistic':'minimal','minimaliste':'minimal','epure':'minimal','epuree':'minimal',
 'warm':'warm','welcoming':'warm','friendly':'warm','i ngrohte':'warm','e ngrohte':'warm','mikprites':'warm','mikpritese':'warm','chaleureux':'warm','chaleureuse':'warm','accueillant':'warm','accueillante':'warm',
 'editorial':'editorial','editoriale':'editorial','editorial style':'editorial','revistore':'editorial',
 'technical':'technical','teknik':'technical','teknike':'technical','technique':'technical','industrial':'technical','industriel':'technical',
 'bold':'bold','energetic':'bold','dynamic':'bold','guximshem':'bold','guximshme':'bold','energjik':'bold','dinamik':'bold','audacieux':'bold','audacieuse':'bold','dynamique':'bold',
 'cinematic':'cinematic','cinematographic':'cinematic','cinematographique':'cinematic','kinematografik':'cinematic','kinematografike':'cinematic','cinematique':'cinematic'
}));
// Each direction is a combination of V12.2 independently implemented
// and responsive spatial/type/card/navigation axes. Motif is inherited
// from the actual business, not from either aesthetic adjective.
const concepts=Object.freeze({
 'elegant|minimal':{id:'quiet-luxury',hero:'premium-atelier',type:'serif',cards:'premium-plates',nav:'premium-pill'},
 'editorial|warm':{id:'human-editorial',hero:'premium-editorial-spread',type:'serif',cards:'premium-mosaic',nav:'premium-rail'},
 'bold|technical':{id:'precision-energy',hero:'premium-precision-grid',type:'sans',cards:'premium-index',nav:'premium-grid'},
 'editorial|elegant':{id:'refined-editorial',hero:'premium-journal',type:'serif',cards:'premium-gallery',nav:'premium-masthead'},
 'minimal|technical':{id:'clear-precision',hero:'premium-blueprint',type:'mono',cards:'premium-index',nav:'premium-grid'},
 'elegant|warm':{id:'intimate-elegance',hero:'premium-salon',type:'serif',cards:'premium-mosaic',nav:'premium-rail'},
 'cinematic|elegant':{id:'cinematic-refinement',hero:'premium-cinema',type:'serif',cards:'premium-gallery',nav:'premium-masthead'},
 'bold|cinematic':{id:'cinematic-momentum',hero:'premium-motion-frame',type:'sans',cards:'premium-index',nav:'premium-grid'},
 'editorial|minimal':{id:'clean-editorial',hero:'premium-white-space',type:'serif',cards:'premium-plates',nav:'premium-pill'},
 'bold|warm':{id:'welcoming-energy',hero:'premium-market-hall',type:'round',cards:'premium-mosaic',nav:'premium-masthead'}
});
// V19.1: an explicit spatial direction + finish + personality. These axes
// are resolved independently; no new content, script, palette or capability.
// Two finishes may coexist when there is no competing personality.
function composeTriple(moods){
 const spatial=moods.filter(m=>m==='cinematic'||m==='editorial');
 const finish=moods.filter(m=>m==='minimal'||m==='elegant');
 const energy=moods.filter(m=>['warm','bold','technical'].includes(m));
 if(spatial.length!==1||!finish.length||energy.length>1)return null;
 const cinematic=spatial[0]==='cinematic',minimal=finish.includes('minimal'),elegant=finish.includes('elegant'),character=energy[0]??'restrained';
 const hero=cinematic?(character==='bold'?'premium-motion-frame':character==='technical'?'premium-blueprint':'premium-cinema'):
  character==='warm'?'premium-editorial-spread':character==='technical'?'premium-precision-grid':character==='bold'?'premium-market-hall':minimal?'premium-white-space':'premium-journal';
 const type=character==='technical'?(minimal?'mono':'sans'):character==='bold'?(elegant?'serif':'sans'):character==='warm'?(elegant?'serif':'round'):'serif';
 const cards=character==='technical'?'premium-index':character==='bold'?(minimal?'premium-index':'premium-mosaic'):minimal?'premium-plates':character==='warm'?'premium-mosaic':'premium-gallery';
 const nav=character==='technical'?'premium-grid':character==='bold'?(minimal?'premium-grid':'premium-masthead'):minimal?'premium-pill':character==='warm'?'premium-rail':'premium-masthead';
 return {id:'signature-'+moods.join('-'),hero,type,cards,nav,moods};
}
export function resolveCreativeConcept(style){
 const s=fold(style).replace(/[.!]$/u,'').trim();
 if(!s||s.length>160)return null;
 // Comma lists including the Oxford comma are accepted; repeated delimiters
 // still fail closed. Synonyms do not count as additional creative axes.
 const parts=s.replace(/,\s+(?=(?:and|et|dhe)\b)/gu,' ').split(/\s*(?:,|&|\b(?:and|with|but|et|avec|mais|dhe|me|por)\b)\s*/u);
 if(parts.length<2||parts.length>5||parts.some(p=>!p))return null;
 const mapped=parts.map(p=>aliases.get(p));if(mapped.some(x=>!x))return null;
 const moods=[...new Set(mapped)].sort();
 if(parts.length===2&&moods.length===2){const concept=concepts[moods.join('|')];return concept?{...concept,moods}:null}
 // Explicit duplicate words are malformed; distinct synonyms such as premium
 // and elegant are fine only when three real dimensions remain.
 if(moods.length!==3||new Set(parts).size!==parts.length)return null;
 return composeTriple(moods);
}
