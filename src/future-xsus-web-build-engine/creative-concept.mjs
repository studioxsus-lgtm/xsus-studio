// V12.1: compose two explicitly requested moods into a coherent spatial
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
 'cinematic':'cinematic','kinematografik':'cinematic','kinematografike':'cinematic','cinematique':'cinematic'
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
export function resolveCreativeConcept(style){
 const s=fold(style).replace(/[.!]$/u,'').trim();
 // Exact phrase grammar makes unrelated content, negation, alternatives,
 // conflict, HTML and unknown third styles fail closed to the legacy path.
 if(!s||s.length>160)return null;
 const parts=s.split(/\s*(?:,|&|\b(?:and|with|but|et|avec|mais|dhe|me|por)\b)\s*/u);
 if(parts.length!==2)return null;
 const moods=parts.map(p=>aliases.get(p));if(moods.some(x=>!x)||moods[0]===moods[1])return null;
 const concept=concepts[moods.sort().join('|')];if(!concept)return null;
 return {...concept,moods};
}
