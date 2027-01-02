// Deterministic design selection for clearly identified website sectors.
// The reviewed specification, its sections, routes and capabilities stay intact.
const defaults=Object.freeze({
 museum:'sand',restaurant:'bistro',retail:'market',portfolio:'studio',professional:'ocean',education:'forest',hospitality:'coast',appointments:'rose'
});
export const visualProfiles=Object.freeze(Object.keys(defaults));
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
// A boutique hotel is lodging rather than a second retail business.
export const normalizeHospitalityPhrase=s=>s.replace(/\b(?:boutique[ -]+hotel|hotel[ -]+(?:boutique|butik))\b/gu,'hotel');
const sectors={
 museum:/\b(?:muze(?:u|un|ut|te)?|museum(?:s)?|musee(?:s)?)\b/u,
 restaurant:/\b(?:restorant\w*|restaurant\w*|ristorante|pizzeri\w*|piceri\w*|bistro\w*|brasserie\w*)\b/u,
 retail:/\b(?:dyqan\w*|butik\w*|boutique\w*|e-commerce|ecommerce|online shop|online store|(?:clothing|fashion|apparel|electronics|technology) (?:shop|store)|magasin\w*)\b/u,
 portfolio:/\b(?:portofol\w*|portfolio\w*|photographer\w*|fotograf\w*|photographe\w*)\b/u,
 professional:/\b(?:klinik\w*|clinic\w*|clinique\w*|dentist\w*|dentiste\w*|avokat\w*|law firm|law office|legal practice|legal advisory firm|legal consultancy|legal consulting firm|lawyer(?: office)?|cabinet d.avocats|cabinet juridique|cabinet de conseil juridique|conseil juridique|studio ligjor\w*|accounting firm|accountancy firm|accounting practice|cabinet comptable|cabinet d.expertise comptable|studio kontabiliteti|zyr\w* kontabiliteti|consulting|konsulenc\w*|conseil professionnel)\b/u,
 education:/\b(?:shkoll\w*|school\w*|ecole\w*|universitet\w*|universit\w*|akademi\w*|academy\w*|academie\w*)\b/u
};
const visualOnly={
 hospitality:/\b(?:hotel\w*|resort\w*|guesthouse\w*|bujtin\w*|auberge\w*|maison d.hotes)\b/u,
 appointments:/\b(?:salon\w*|berber\w*|barber\w*|coiffeur\w*|parukeri\w*|spa|appointment booking|book appointments|rezervim\w*\s+(?:te\s+)?takim\w*|prise de rendez-vous)\b/u
};
function preferredPalette(prompt){
 // This is a bounded vocabulary, not arbitrary CSS or brand-color parsing.
 const explicit=/(?:\b(?:palette|colou?rs?|ngjyr\w*|couleurs?|theme|teme|tema|style|stil|design|dizajn)\b)/u.test(prompt);
 if(!explicit)return {palette:null,uncertain:false};
 const matches=[
 ['studio',/\b(?:dark|black|erret|zeze|sombre|noir\w*)\b/u],
 ['coast',/\b(?:teal|turquoise|turkez|turkuaz)\b/u],
 ['rose',/\b(?:pink|roze|rose)\b/u],
 ['sand',/\b(?:light|white|bardhe|celur|clair\w*|blanc\w*)\b/u],
 ['ocean',/\b(?:blue|blu|kalter|bleu\w*)\b/u],
 ['forest',/\b(?:green|gjelber|vert\w*)\b/u],
 ['sand',/\b(?:beige|cream|krem|sable|sand)\b/u],
 ['bistro',/\b(?:terracotta|terracota|terrakote|rust)\b/u],
 ['market',/\b(?:purple|violet\w*|vjollce|lejla)\b/u]
 ].filter(([,re])=>re.test(prompt));
 const unique=[...new Set(matches.map(([palette])=>palette))];
 // Do not turn a negated colour into an affirmative preference.
 const negated=/\b(?:not|no|without|avoid|mos|jo|pa|sans|pas de|eviter)\s+(?:\w+\s+){0,2}(?:dark|black|erret|zeze|sombre|noir\w*|blue|blu|kalter|bleu\w*|green|gjelber|vert\w*|pink|roze|rose|light|white|bardhe|clair\w*|blanc\w*|purple|violet\w*|vjollce|beige|cream|krem|teal|turquoise|terracotta)\b/u.test(prompt);
 return {palette:!negated&&unique.length===1?unique[0]:null,uncertain:negated||unique.length>1};
}
export function inferVisualProfile(prompt){
 if(typeof prompt!=='string')throw TypeError('Invalid design request');
 const normalized=normalizeHospitalityPhrase(fold(prompt));
 // Abstain on negation and competing sectors rather than choosing an arbitrary profile.
 if(/\b(?:not|without|no|mos|jo|pa|sans|pas de|pas un|pas une)\s+(?:\w+\s+){0,2}(?:museum|muze\w*|musee|restaurant\w*|restorant\w*|shop|store|dyqan\w*|boutique\w*|portfolio\w*|school\w*|shkoll\w*|ecole\w*|clinic\w*|law firm|law office|legal advisory firm|legal practice|lawyer\w*|accounting firm|cabinet juridique|cabinet comptable|studio ligjor\w*|studio kontabiliteti)\b/u.test(normalized))return null;
 const matched=Object.entries(sectors).filter(([,rule])=>rule.test(normalized));
 if(matched.length!==1)return null;
 return matched[0][0];
}
// Keep the existing semantic classifier stable: these extra visual-only sectors
// must not imply capabilities, add pages, or change content-grounding decisions.
// Identify genuinely competing business sectors; appointments can describe a
// capability of a professional practice, not a second business.
export function presentationSectorConflict(prompt){
 const normalized=normalizeHospitalityPhrase(fold(prompt)),semantic=Object.entries(sectors).filter(([,rule])=>rule.test(normalized)),extra=Object.entries(visualOnly).filter(([,rule])=>rule.test(normalized));
 return semantic.length>1||semantic.length===1&&extra.some(([k])=>k==='hospitality')||semantic.length===0&&extra.length>1;
}
export function inferPresentationProfile(prompt){
 const normalized=normalizeHospitalityPhrase(fold(prompt));
 const old=inferVisualProfile(prompt);
 const semanticMatches=Object.entries(sectors).filter(([,rule])=>rule.test(normalized));
 const newMatches=Object.entries(visualOnly).filter(([,rule])=>rule.test(normalized));
 if(semanticMatches.length>0)return newMatches.some(([key])=>key==='hospitality')?null:old;
 if(newMatches.length!==1)return null;
 if(/\b(?:not|without|no|mos|jo|pa|sans|pas de|pas un|pas une)\s+(?:\w+\s+){0,2}(?:hotel\w*|resort\w*|guesthouse\w*|bujtin\w*|auberge\w*|salon\w*|berber\w*|barber\w*|spa|appointment\w*|rezervim\w*)\b/u.test(normalized))return null;
 return newMatches[0][0];
}
export function resolveAdaptiveDesign(prompt,design={},{sectorDefaults=false}={}){
 if(typeof prompt!=='string'||!design||typeof design!=='object'||Array.isArray(design))throw TypeError('Invalid design request');
 const visualProfile=inferPresentationProfile(prompt);
 if(!visualProfile)return design;
 const preference=preferredPalette(fold(prompt).replace(/\b(?:light|subtle) animations?\b/gu,''));
 // The upstream plan routinely supplies studio (dark purple) even when the
 // visitor never chose a colour. Only the generation boundary opts into the
 // sector default. Explicit or ambiguous preferences are not silently replaced.
 const fallback=sectorDefaults||design.palette===undefined||design.palette==='ocean'?defaults[visualProfile]:design.palette;
 const palette=preference.palette??(preference.uncertain?(design.palette??fallback):fallback);
 return {...design,palette,visualProfile};
}

// These are actual presentation rules applied by the production HTML/CSS composer.
const baseCss=
 'body{min-width:0}body>header{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1.15rem clamp(1rem,5vw,5rem);border-bottom:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface));background:var(--surface);flex-wrap:wrap}'+
 'body>header strong{font-size:clamp(1.05rem,2vw,1.35rem);letter-spacing:-.02em;overflow-wrap:anywhere}body>header nav a{text-decoration:none;font-weight:650;line-height:1.4}body>header nav a[aria-current=page]{text-decoration:underline;text-underline-offset:.45em;text-decoration-thickness:2px}'+
 'main{padding:clamp(1rem,4vw,3rem)}main>h1{margin:clamp(1rem,4vw,3rem) 0 1.3rem;letter-spacing:-.04em;overflow-wrap:anywhere}main>section{padding:clamp(1.25rem,3.8vw,3rem);margin-block:clamp(1rem,3vw,2rem);overflow-wrap:anywhere}main>section h2{margin:0 0 .75rem;line-height:1.18}main>section p{max-width:65ch;margin:0 0 1rem}main>section p:last-child{margin-bottom:0}main>section[data-section-kind=hero]{padding:clamp(2rem,7vw,5rem);min-height:clamp(13rem,30vw,22rem);display:grid;align-content:center}main>section[data-section-kind=hero] h2{font-size:clamp(2rem,5vw,4rem);max-width:20ch;letter-spacing:-.04em}'+
 'main:has(>section:first-of-type[data-section-kind=hero])>h1{font-size:clamp(1.05rem,2vw,1.35rem);letter-spacing:.025em;margin:0 0 1rem}main>section[data-section-kind=cta]{border-inline-start:5px solid var(--accent)}main .item{border-color:color-mix(in srgb,var(--accent) 35%,var(--surface));padding:clamp(1rem,3vw,1.75rem)}body>footer{padding:2rem clamp(1rem,5vw,5rem);border-top:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface))}'+
 '@media(max-width:640px){body>header{padding:.85rem 1rem;gap:.5rem}body>header nav{gap:.4rem}main{padding:1rem}main>section[data-section-kind=hero]{padding:1.5rem;min-height:12rem}main>section[data-section-kind=hero] h2{font-size:clamp(1.8rem,8vw,2.4rem)}main>h1{font-size:clamp(1.85rem,8vw,2.6rem)}}';
const profileCss={
 museum:'body>header strong,main h1,main h2,main h3{font-family:Georgia,serif;font-weight:500}main>section{border-radius:0;border-top:1px solid var(--accent);box-shadow:none}main>section[data-section-kind=hero]{border-top:0;border-left:5px solid var(--accent);background:linear-gradient(120deg,var(--surface) 30%,color-mix(in srgb,var(--accent) 9%,var(--surface)))}main .item{border-radius:0;border-width:1px 0 0}',
 restaurant:'body>header{border-bottom:2px solid var(--accent)}main h1,main h2,main h3{font-family:Georgia,serif;font-weight:500}main>section[data-section-kind=hero]{text-align:center;justify-items:center;border:1px solid var(--accent);border-radius:2rem 2rem .5rem .5rem;background:radial-gradient(ellipse at 50% 0,color-mix(in srgb,var(--accent) 16%,var(--surface)),var(--surface) 75%)}main>section[data-section-kind=hero] h2{max-width:18ch}main>section[data-section-kind=hero] p{margin-inline:auto}main .item{border-radius:.5rem;border-width:0 0 1px}',
 retail:'body>header strong{font-weight:850}main>section{border:1px solid color-mix(in srgb,var(--accent) 15%,var(--surface));box-shadow:0 10px 24px #0000000a}main>section[data-section-kind=hero]{border-radius:1.5rem;background:linear-gradient(110deg,color-mix(in srgb,var(--accent) 12%,var(--surface)),var(--surface))}main .item{box-shadow:0 4px 12px #0000000d;border-radius:1.1rem}.xs-grid>article{padding:1rem;border:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface));border-radius:1rem}',
 portfolio:'body>header{background:var(--bg)}main h1,main h2{font-weight:800;letter-spacing:-.075em}main>section{border:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface));background:transparent}main>section[data-section-kind=hero]{background:linear-gradient(135deg,var(--surface),color-mix(in srgb,var(--accent) 9%,var(--surface)));border-radius:0 3rem 0 3rem}main .item{border-width:0 0 1px;border-radius:0}',
 professional:'body>header strong{color:var(--accent)}main>section{border:1px solid color-mix(in srgb,var(--accent) 16%,var(--surface));border-radius:.65rem;box-shadow:0 10px 30px #00000008}main>section[data-section-kind=hero]{border-left:6px solid var(--accent);background:linear-gradient(110deg,var(--surface),color-mix(in srgb,var(--accent) 7%,var(--surface)))}main .item{border-radius:.4rem}',
 hospitality:'body>header strong,main h1,main h2,main h3{font-family:Georgia,serif;font-weight:500}main>section{border-radius:0;border-bottom:1px solid var(--accent)}main .item{border-radius:0;border-width:1px 0 0}',
 appointments:'body>header strong{letter-spacing:.03em}main>section{border-radius:1.75rem;border:1px solid color-mix(in srgb,var(--accent) 18%,var(--surface))}main .item{border-radius:1.25rem}',
 education:'main>section{border-radius:1.4rem;border:1px solid color-mix(in srgb,var(--accent) 20%,var(--surface))}main>section[data-section-kind=hero]{border-bottom:6px solid var(--accent);background:radial-gradient(ellipse at 100% 0,color-mix(in srgb,var(--accent) 16%,var(--surface)),var(--surface) 70%)}main .item{border-radius:1.2rem}'
};
export function adaptivePresentation(profile){
 if(!Object.hasOwn(profileCss,profile))throw TypeError('Invalid visual profile');
 return '\n/* XSUS adaptive profile: '+profile+' */\n'+baseCss+profileCss[profile]+'\n';
}



