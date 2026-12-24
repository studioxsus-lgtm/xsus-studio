// Fixed, accessible CSS compositions. No generated scripts, external fonts,
// remote images, made-up content, or new runtime capabilities.
export const compositionNames=Object.freeze(['balanced','minimal','editorial','showcase','elegant']);
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const synonyms=Object.freeze({
 balanced:['balanced','classic','balancuar','klasik','klasike','equilibre','classique'],
 minimal:['minimal','minimalist','minimaliste','minimalizem','minimalistike'],
 editorial:['editorial','editoriale','magazine','revistore'],
 showcase:['showcase','bold','modern','moderne','guximshem','guximshme','audacieux','audacieuse'],
 elegant:['elegant','elegante','luxury','luxurious','luksoz','luksoze','luxe','luxueux','luxueuse']
});
export function compositionForName(name){const normalized=fold(name);return compositionNames.find(style=>synonyms[style].includes(normalized))??null}
export function resolveAdvancedDesign(prompt,design={}){
 const s=fold(prompt),scope='(?:dizajn(?:in)?|stil(?:in)?|design|style|layout|composition|mise en page)';
 const matched=compositionNames.filter(style=>{
  const choices=synonyms[style].join('|');
  return new RegExp('\\b'+scope+'\\s+(?:(?:te|t[eë]|i|e|de|en|to|a)\\s+)?(?:'+choices+')\\b|\\b(?:'+choices+')\\s+(?:'+scope+'|website|site)\\b','u').test(s)
 });
 const uncertain=/\b(?:not|without|no|avoid|mos|jo|pa|sans|pas de|eviter)\s+(?:\w+\s+){0,3}(?:minimalist\w*|editorial\w*|showcase|bold|modern\w*|elegant\w*|luxury|luksoz\w*|classique|balancuar)\b/u.test(s);
 const negativeMotion=/\b(?:without|no|disable|turn off|pa|mos shto|caktivizo|hiq|sans|desactivez|desactiver)\s+(?:(?:subtle|light|te lehta)\s+)?(?:animations?|animacione\w*)\b/u.test(s);
 const positiveMotion=/\b(?:subtle animations?|light animations?|gentle animations?|animation effects?|animacione\w*\s+(?:te\s+)?lehta|levizje\s+(?:te\s+)?lehta|animations? legeres?|animations? douces?)\b/u.test(s);
 const style=!uncertain&&matched.length===1?matched[0]:null;
 if(!style&&!negativeMotion&&!positiveMotion)return design;
 return {...design,...(style?{advancedStyle:style}:{}),...(negativeMotion?{motion:false}:positiveMotion?{motion:true}:{})};
}
const hero='body.xs-professional-home main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art)';
const variants={
 balanced:`
 main>section{min-width:0}main>section[data-section-kind=cta]{padding:clamp(1.2rem,4vw,2.8rem)}
 `,
 minimal:`
 body main{max-width:1080px}body main>section{box-shadow:none;background:transparent;border:0;border-bottom:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface));border-radius:0;padding:clamp(1rem,3vw,2rem)}
 body main h1,body main h2,body main h3{font-family:system-ui,sans-serif;letter-spacing:-.04em}
 body main>section:first-of-type{background:var(--surface)}
 ${hero}{grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center;gap:1.75rem;background:transparent;border:0;border-bottom:1px solid var(--accent);border-radius:0;padding:clamp(1.5rem,5vw,3rem)}
 ${hero} .xs-hero-copy h2{max-width:25ch;margin-inline:auto;font-weight:650;font-size:clamp(2rem,5vw,3.8rem)}
 ${hero} .xs-hero-copy p{margin-inline:auto}.xs-professional-home .xs-hero-actions{justify-content:center}
 ${hero} .xs-hero-art{grid-column:1;grid-row:auto;width:min(100%,32rem);aspect-ratio:16/9;max-height:300px;border-radius:.5rem}
 body main .item{border-radius:0;border:0;border-block-start:1px solid var(--accent);box-shadow:none}
 `,
 editorial:`
 body main{max-width:1240px}body main h1,body main h2{font-family:Georgia,serif;font-weight:500;letter-spacing:-.04em}
 body main>section{border-radius:0;border-inline:0;border-block:1px solid color-mix(in srgb,var(--accent) 23%,var(--surface));background:transparent;box-shadow:none}
 ${hero}{grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);align-items:end;text-align:left;justify-items:stretch;gap:clamp(1.5rem,5vw,4.5rem);border-radius:0;border:0;border-block:1px solid var(--accent);background:var(--surface);padding:clamp(1.5rem,4vw,3rem)}
 ${hero} .xs-hero-copy{grid-column:1;grid-row:1}${hero} .xs-hero-copy h2{font-family:Georgia,serif;font-size:clamp(2.4rem,5.5vw,4.5rem);font-weight:500;max-width:16ch}
 ${hero} .xs-hero-copy p{margin-inline:0}${hero} .xs-hero-actions{justify-content:flex-start}
 ${hero} .xs-hero-art{grid-column:2;grid-row:1;aspect-ratio:4/5;max-height:520px;width:100%;border-radius:0}
 body main .item{border:0;border-top:1px solid color-mix(in srgb,var(--accent) 40%,var(--surface));border-radius:0;box-shadow:none}
 @media(max-width:720px){${hero}{grid-template-columns:minmax(0,1fr);align-items:start}${hero} .xs-hero-copy,${hero} .xs-hero-art{grid-column:1;grid-row:auto}${hero} .xs-hero-art{aspect-ratio:16/9;max-height:290px}}
 `,
 showcase:`
 body main{max-width:1320px}body main>section{border-radius:1.25rem;border:1px solid color-mix(in srgb,var(--accent) 17%,var(--surface))}
 body main>section:first-of-type{background:color-mix(in srgb,var(--accent) 10%,var(--surface))}
 ${hero}{grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);background:linear-gradient(115deg,var(--surface),color-mix(in srgb,var(--accent) 10%,var(--surface)));border-radius:2rem .5rem 2rem .5rem;border:0;gap:clamp(1rem,4vw,3rem);text-align:left}
 ${hero} .xs-hero-copy{grid-row:1;grid-column:1}${hero} .xs-hero-copy h2{font-family:system-ui,sans-serif;font-size:clamp(2.2rem,5.8vw,4.6rem);font-weight:850;max-width:18ch;letter-spacing:-.06em}
 ${hero} .xs-hero-copy p{margin-inline:0}${hero} .xs-hero-actions{justify-content:flex-start}
 ${hero} .xs-hero-art{grid-row:1;grid-column:2;aspect-ratio:4/5;max-height:440px;border-radius:.5rem 3rem .5rem 3rem}
 body main .item{border-radius:1rem;border:1px solid color-mix(in srgb,var(--accent) 22%,var(--surface));box-shadow:0 10px 24px #0000000c}
 @media(max-width:720px){${hero}{grid-template-columns:minmax(0,1fr);gap:1.25rem}${hero} .xs-hero-copy,${hero} .xs-hero-art{grid-column:1;grid-row:auto}${hero} .xs-hero-art{aspect-ratio:16/9;max-height:290px}}
 `,
 elegant:`
 body main{max-width:1240px}body main h1,body main h2,body main h3{font-family:Georgia,serif;font-weight:500;letter-spacing:-.025em}
 body main>section{border-radius:.15rem;border:0;border-block-end:1px solid color-mix(in srgb,var(--accent) 40%,var(--surface));box-shadow:none;background:var(--surface)}
 ${hero}{grid-template-columns:minmax(0,1fr);text-align:center;justify-items:center;gap:1.5rem;border:1px solid color-mix(in srgb,var(--accent) 55%,var(--surface));border-radius:.3rem;background:var(--surface)}
 ${hero} .xs-hero-copy{grid-column:1;grid-row:auto}${hero} .xs-hero-copy h2{font-family:Georgia,serif;font-size:clamp(2.4rem,5.6vw,4.5rem);font-weight:500;max-width:26ch;margin-inline:auto}
 ${hero} .xs-hero-copy p{margin-inline:auto}.xs-professional-home .xs-hero-actions{justify-content:center}
 ${hero} .xs-hero-art{grid-column:1;grid-row:auto;width:100%;aspect-ratio:3/1;max-height:350px;border-radius:.25rem}
 body main .item{border-radius:.25rem;border-width:1px 0 0;box-shadow:none}
 @media(max-width:720px){${hero} .xs-hero-art{aspect-ratio:16/9;max-height:290px}}
 `
};
const roleNames=new Set(['home','about','contact','services','gallery','announcements','exhibitions','tickets','ticketSales','menu','reservations','products','delivery','projects','courses','admissions','appointments','rooms','prices','faq']);
export function markPageRole(html,role){
 if(!roleNames.has(role)||typeof html!=='string')return html;
 const name='xs-page-'+role.toLowerCase();
 return html.replace(/<body(?: class="([^"]*)")?>/i,(_,classes)=>'<body class="'+[...(classes??'').split(/\s+/).filter(Boolean).filter(c=>c!==name),name].join(' ')+'">');
}
export const roleDesignCss=String.raw`
/* XSUS role-aware sections */
main>section[data-section-kind=features] h2,main>section[data-section-kind=faq] h2{margin-bottom:1.1rem}
main>section[data-section-kind=faq] .items{display:block}
main>section[data-section-kind=faq] details{padding:1rem 0;border-bottom:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface))}
main>section[data-section-kind=faq] summary{font-weight:650;cursor:pointer;min-height:44px;line-height:1.5}
:is(.xs-page-products,.xs-page-rooms,.xs-page-services,.xs-page-courses) main>section .items{grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr))}
:is(.xs-page-products,.xs-page-rooms) main .item{display:flex;flex-direction:column;justify-content:flex-start;gap:.45rem;background:var(--surface)}
:is(.xs-page-products,.xs-page-rooms) main .item h3{margin:.25rem 0 .4rem}
.xs-page-menu main>section .items{grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem 2rem}
.xs-page-menu main .item{border-width:0 0 1px;padding:1rem 0;min-width:0}
:is(.xs-page-projects,.xs-page-exhibitions) main>section .items{grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr));gap:clamp(.9rem,3vw,2rem)}
:is(.xs-page-contact,.xs-page-reservations,.xs-page-appointments,.xs-page-delivery,.xs-page-admissions) main>section:not(.xsus-public-form){max-width:850px;margin-inline:auto}
:is(.xs-page-contact,.xs-page-reservations,.xs-page-appointments) .xsus-public-form form{max-width:45rem}
.xs-page-gallery .xs-library-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))}
@media(max-width:640px){.xs-page-menu main>section .items,:is(.xs-page-products,.xs-page-rooms,.xs-page-services,.xs-page-courses,.xs-page-projects,.xs-page-exhibitions) main>section .items,.xs-page-gallery .xs-library-grid{grid-template-columns:minmax(0,1fr)}}
`;
// A reviewed split/stack layout is an explicit design contract. Role-aware
// styling adapts appearance, but must not silently change its column count.
export function reviewedColumnCss(layout){
 if(layout!=='split'&&layout!=='stack')return '';
 const columns=layout==='split'?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)';
 return '\n/* XSUS reviewed column layout: '+layout+' */\nbody[class*="xs-page-"] main>section .items{grid-template-columns:'+columns+'} @media(max-width:640px){body[class*="xs-page-"] main>section .items{grid-template-columns:minmax(0,1fr)}}';
}
const defaults={museum:'editorial',restaurant:'elegant',retail:'showcase',portfolio:'editorial',professional:'minimal',education:'balanced',hospitality:'elegant',appointments:'minimal'};
export function selectComposition(design){return design.advancedStyle??defaults[design.visualProfile]??'balanced'}
const marker=(key)=>new RegExp('\\n?/\\* XSUS advanced '+key+' start \\*/[\\s\\S]*?/\\* XSUS advanced '+key+' end \\*/\\n?','g');
function replaceBlock(css,key,content){
 if(typeof css!=='string')throw TypeError('Invalid contextual target');
 const block='\n/* XSUS advanced '+key+' start */\n'+content.trim()+'\n/* XSUS advanced '+key+' end */\n';
 const matches=[...css.matchAll(marker(key))];if(matches.length>1)throw TypeError('Invalid contextual target');
 return matches.length===1?css.replace(matches[0][0],()=>block):css+block;
}
export function withComposition(css,style){
 if(!Object.hasOwn(variants,style))throw TypeError('Invalid design style');
 return replaceBlock(css,'composition','/* XSUS composition: '+style+' */\n'+variants[style]);
}
export function withMotion(css,enabled){
 if(typeof enabled!=='boolean')throw TypeError('Invalid motion');
 const rules=enabled?String.raw`
 @media(prefers-reduced-motion:no-preference){
 .xs-hero-link,.xs-library-photo,main .item,main button{transition:transform .18s ease,box-shadow .18s ease}
 .xs-hero-link:hover,.xs-hero-link:focus-visible,main button:hover,main button:focus-visible{transform:translateY(-2px)}
 .xs-library-photo:hover,main .item:hover{transform:translateY(-3px);box-shadow:0 8px 20px #00000012}
 }
 `:String.raw`
 @media(prefers-reduced-motion:no-preference){.xs-hero-link,.xs-library-photo,main .item,main button{transition:none!important;animation:none!important;transform:none!important}}
 `;
 return replaceBlock(css,'motion','/* XSUS motion: '+(enabled?'on':'off')+' */\n'+rules);
}
const sectionLayouts=String.raw`
/* XSUS advanced section columns */
body .items.xs-ve-layout-one{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:1rem!important}
body .items.xs-ve-layout-two{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:1rem!important}
body .items.xs-ve-layout-three{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:1rem!important}
@media(max-width:640px){body .items:is(.xs-ve-layout-one,.xs-ve-layout-two,.xs-ve-layout-three){grid-template-columns:minmax(0,1fr)!important}}
`;
const flexSectionLayouts=String.raw`
/* XSUS flexible section columns */
body .xs-flex-cards.xs-ve-layout-one{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:1rem!important}
body .xs-flex-cards.xs-ve-layout-two{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:1rem!important}
body .xs-flex-cards.xs-ve-layout-three{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:1rem!important}
@media(max-width:640px){body .xs-flex-cards:is(.xs-ve-layout-one,.xs-ve-layout-two,.xs-ve-layout-three){grid-template-columns:minmax(0,1fr)!important}}
`;
export function ensureSectionLayouts(css){const base=css.includes('/* XSUS advanced section columns */')?css:css+sectionLayouts;return base.includes('/* XSUS flexible section columns */')?base:base+flexSectionLayouts}
