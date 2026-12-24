// A bounded, deterministic art direction compiler. It changes presentation only:
// no pages, facts, capabilities, external assets or executable code are inferred.
const fold=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const directions=Object.freeze({
 cinematic:{hero:'full',type:'serif',density:'spacious'},
 editorial:{hero:'split',type:'serif',density:'spacious'},
 hospitality:{hero:'centered',type:'serif',density:'comfortable'},
 minimal:{hero:'compact',type:'sans',density:'comfortable'},
 service:{hero:'split',type:'sans',density:'compact'},
 showcase:{hero:'split',type:'sans',density:'comfortable'}
});
const styles={
 cinematic:/\b(?:cinematic|cinematograf\w*|cinematographique|full[- ]screen hero)\b/,
 editorial:/\b(?:editorial\w*|magazine|revistore)\b/,
 hospitality:/\b(?:rustic|rustik\w*|rustique|warm hospitality|country house)\b/,
 minimal:/\b(?:minimal\w*|clean and simple|epure\w*)\b/,
 service:/\b(?:technical|industrial|teknik\w*|technique|industriel\w*)\b/,
 showcase:/\b(?:bold|showcase|guximsh\w*|audacieu\w*|modern\w*)\b/,
};
const profiles={museum:'editorial',restaurant:'hospitality',retail:'showcase',portfolio:'editorial',professional:'service',education:'minimal',hospitality:'hospitality',appointments:'minimal'};
function initialText(prompt){
 return prompt.split(/^\s*(?:WEBSITE STRUCTURE|WEBSITE SECTIONS|SECTIONS|PAGES|WEBSITE PAGES|SEKSIONET|STRUKTURA(?: E WEBSITE-IT)?|FAQET(?: E WEBSITE-IT)?|STRUCTURE DU SITE|SECTIONS DU SITE|PAGES DU SITE)\s*:/im)[0];
}
function fields(prompt,pattern){
 const lines=fold(prompt).split(/\r?\n/),label=new RegExp('^\\s*'+pattern+'\\s*:\\s*(.*)$','iu'),values=[];
 for(let i=0;i<lines.length;i++){const m=label.exec(lines[i]);if(!m)continue;let value=m[1].trim();if(!value){const next=lines.slice(i+1).find(x=>x.trim())?.trim()??'';if(!/^(?:[-*]|\d+[.)]|[^:]{1,60}:)/.test(next))value=next}if(value)values.push(value)}
 return values;
}
function choice(values,choices){const found=Object.entries(choices).filter(([,re])=>values.some(v=>re.test(v))).map(([k])=>k);return found.length===1?found[0]:null}
const negative=/\b(?:not|no|without|avoid|mos|jo|pa|sans|pas de|eviter)\s+(?:\w+\s+){0,2}(?:cinematic|cinematograf\w*|editorial\w*|minimal\w*|rustic|modern\w*|technical|industrial|bold|elegant\w*|luxury)\b/;
export function resolveFlexiblePresentation(prompt,design={},model){
 if(typeof prompt!=='string')throw TypeError('Invalid presentation request');
 const preamble=initialText(prompt),opening=fold(preamble.split(/\n(?:PROJECT NAME|EMRI I PROJEKTIT|NOM DU PROJET|DESIGN STYLE|STYLE|COLORS|COLOURS|NGJYRAT|COULEURS)\s*:/i)[0]);
 const declared=fields(prompt,'(?:DESIGN STYLE|STYLE DE DESIGN|STYLE|STILI I DIZAJNIT|STILI|DIZAJNI)');
 const styleText=declared.length?declared.join(' '):opening;
 // Specific style terms are stronger than generic "modern". Cinematic is
 // compatible with minimal/premium; competing specific directions abstain.
 let style=null;
 if(!negative.test(styleText)){
  const matched=Object.entries(styles).filter(([,re])=>re.test(styleText)).map(([k])=>k);
  if(matched.includes('cinematic')&&matched.every(k=>['cinematic','minimal','showcase'].includes(k)))style='cinematic';
  else {const specific=matched.filter(k=>k!=='showcase');if(specific.length===1)style=specific[0];else if(!specific.length&&matched.length===1)style=matched[0]}
  if(!style&&!matched.length&&/\b(?:elegant\w*|premium|luxury|luksoz\w*|luxe)\b/.test(styleText))style='editorial';
 }
 const atelier=/\b(?:atelier artisanal|artisan studio|craft studio|punisht\w* artizan\w*|atelier de creation)\b/.test(opening);
 const repair=/\b(?:repair service|repair shop|reparation\w*|riparim\w*|maintenance service)\b/.test(opening);
 const generic= atelier&&!repair?'editorial':repair&&!atelier?'service':null;
 const cultural=model?.pages?.some(p=>p.sections.some(s=>s.role==='mission')&&p.sections.some(s=>s.role==='support'));
 // Generic modern is not a reason to ignore a known sector's visual identity.
 if(style==='showcase'&&!declared.length&&(profiles[design.visualProfile]||generic))style=null;
 style??=profiles[design.visualProfile]??generic??(cultural?'cinematic':'minimal');
 if(negative.test(styleText)&&styles[style].test(styleText))style=['minimal','service','editorial','hospitality','showcase','cinematic'].find(k=>!styles[k].test(styleText))??'service';
 const base=directions[style];
 const font=choice(fields(prompt,'(?:TYPOGRAPHY|FONT|FONT FAMILY|TIPOGRAFIA|FONTI|POLICE|TYPOGRAPHIE)'),{serif:/^(?:serif|georgia|serif headings?|avec empattements)$/,sans:/^(?:sans[- ]serif|system[- ]ui|system font|sans empattements)$/,mono:/^(?:monospace|mono|monoespace)$/})??base.type;
 const hero=choice(fields(prompt,'(?:HERO LAYOUT|HERO COMPOSITION|KOMPOZIMI I KREUT|LAYOUT DU HERO|MISE EN PAGE DU HERO)'),{full:/^(?:full[- ]screen|cinematic|plein ecran|ekran i plote)$/,split:/^(?:split|two columns|dy kolona|deux colonnes)$/,centered:/^(?:centered|centred|ne qender|centre)$/,compact:/^(?:compact|kompakt\w*|compacte)$/})??base.hero;
 const density=choice(fields(prompt,'(?:DENSITY|SPACING|HAPESIRA|ESPACEMENT)'),{compact:/^(?:compact\w*|kompakt\w*|tight)$/,comfortable:/^(?:comfortable|normal|komod\w*|confortable)$/,spacious:/^(?:spacious|airy|e bollshme|aere\w*)$/})??base.density;
 const motionText=fold(prompt),motionOff=/\b(?:no|without|disable|turn off|pa|mos shto|hiq|sans|desactiver)\s+(?:(?:subtle|light|te lehta)\s+)?(?:animation\w*|animacion\w*)\b/.test(motionText),motionOn=/\b(?:animated headline|subtle animations?|light animations?|gentle animations?|animations? douces?|animations? legeres?|animacione\w*\s+(?:te\s+)?lehta|animuar)\b/.test(motionText);
 const explicitColors=/\b(?:colors?|colours?|palette|ngjyrat|couleurs?|theme|tema)\b/.test(fold(preamble));
 return {style,hero,font,density,motion:!motionOff&&(motionOn||design.motion===true),palette:!explicitColors&&!model?.theme&&!design.visualProfile&&generic?(generic==='editorial'?'sand':'ocean'):null};
}
export function presentationClasses(p){
 if(!p||!Object.hasOwn(directions,p.style)||!['full','split','centered','compact'].includes(p.hero)||!['serif','sans','mono'].includes(p.font)||!['compact','comfortable','spacious'].includes(p.density)||typeof p.motion!=='boolean')throw TypeError('Invalid flexible presentation');
 return 'xs-direction-'+p.style+' xs-hero-'+p.hero+' xs-type-'+p.font+' xs-density-'+p.density;
}
const core=String.raw`
.xs-flex-page{--xs-gap:clamp(2rem,5vw,4rem);--xs-measure:68ch;--xs-radius:1rem}
.xs-flex-page.xs-density-compact{--xs-gap:clamp(1.5rem,3vw,2.4rem)}
.xs-flex-page.xs-density-spacious{--xs-gap:clamp(3rem,7vw,6rem)}
.xs-structured-brief.xs-flex-page main>.xs-brief-section:not(.xs-brief-hero){padding-block:var(--xs-gap);min-width:0}
.xs-structured-brief.xs-flex-page :is(h1,h2,h3,strong){overflow-wrap:anywhere}
.xs-structured-brief.xs-flex-page main>.xs-brief-section p{max-width:var(--xs-measure)}
.xs-flex-page.xs-type-serif{--xs-heading:Georgia,'Times New Roman',serif;--xs-weight:500;--xs-tracking:-.045em}
.xs-flex-page.xs-type-sans{--xs-heading:system-ui,sans-serif;--xs-weight:760;--xs-tracking:-.045em}
.xs-flex-page.xs-type-mono{--xs-heading:ui-monospace,monospace;--xs-weight:650;--xs-tracking:-.055em}
.xs-structured-brief.xs-flex-page main>h1,.xs-structured-brief.xs-flex-page main>.xs-brief-section h2,.xs-structured-brief.xs-flex-page main>.xs-brief-section h3,.xs-structured-brief.xs-flex-page>header strong{font-family:var(--xs-heading);font-weight:var(--xs-weight);letter-spacing:var(--xs-tracking)}
.xs-structured-brief.xs-flex-page main>.xs-brief-hero{gap:clamp(1.5rem,4vw,4rem);min-width:0}
.xs-flex-hero-copy{position:relative;min-width:0;max-width:100%;z-index:1}
.xs-flex-hero-copy>h2{overflow-wrap:anywhere}
.xs-flex-page .xs-brief-art:has(.xs-owner-cover){opacity:1}.xs-flex-page .xs-brief-art:has(.xs-owner-cover)::after{background:linear-gradient(90deg,var(--bg),transparent)}
.xs-flex-page>header nav a[aria-current=page]{text-decoration:underline;text-underline-offset:.4em;text-decoration-thickness:2px}
.xs-flex-page .xs-brief-button{border-radius:var(--xs-radius);max-width:100%;overflow-wrap:anywhere}
.xs-structured-brief.xs-flex-page.xs-hero-split main>.xs-brief-hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);align-items:center;min-height:clamp(24rem,44vw,39rem);padding:clamp(1.5rem,6vw,5rem);max-width:1320px;background:var(--surface);margin:clamp(.5rem,2vw,2rem) auto}
.xs-structured-brief.xs-flex-page.xs-hero-split main>.xs-brief-hero h2{font-size:clamp(2.4rem,5.1vw,5rem);line-height:1.04;max-width:19ch}
.xs-flex-page:is(.xs-hero-split,.xs-hero-compact) .xs-brief-art{position:relative;inset:auto;z-index:0;opacity:1;aspect-ratio:5/4;max-height:28rem;min-width:0;width:100%;border-radius:var(--xs-radius);background:var(--surface)}
.xs-flex-page:is(.xs-hero-split,.xs-hero-compact) .xs-brief-art:has(.xs-owner-cover)::after{display:none}
.xs-flex-page:is(.xs-hero-split,.xs-hero-compact) .xs-brief-art span{width:90%;right:-10%;top:5%}
.xs-structured-brief.xs-flex-page.xs-hero-centered main>.xs-brief-hero{align-items:center;text-align:center;min-height:clamp(25rem,45vw,42rem);margin:clamp(.5rem,2vw,1.5rem) auto;max-width:1320px;border-radius:var(--xs-radius);padding:clamp(1.5rem,6vw,5rem)}
.xs-structured-brief.xs-flex-page.xs-hero-centered main>.xs-brief-hero h2{font-size:clamp(2.7rem,6.6vw,6rem);max-width:18ch;line-height:1.05;margin-inline:auto}
.xs-flex-page.xs-hero-centered .xs-flex-hero-copy p{margin-inline:auto}.xs-flex-page.xs-hero-centered .xs-brief-actions{justify-content:center}
.xs-flex-page.xs-hero-centered .xs-brief-art:has(.xs-owner-cover){opacity:.42}.xs-flex-page.xs-hero-centered .xs-brief-art:has(.xs-owner-cover)::after{background:var(--bg);opacity:.7}
.xs-structured-brief.xs-flex-page.xs-hero-compact main>.xs-brief-hero{min-height:0;padding:clamp(1.5rem,5vw,4rem);max-width:1080px;background:transparent;gap:1.5rem}
.xs-structured-brief.xs-flex-page.xs-hero-compact main>.xs-brief-hero h2{font-size:clamp(2.2rem,5vw,4rem);max-width:22ch;line-height:1.08}
.xs-flex-page.xs-hero-compact .xs-brief-art{display:none}.xs-flex-page.xs-hero-compact .xs-brief-art:has(.xs-owner-cover){display:block;aspect-ratio:16/7}
.xs-flex-page.xs-hero-full .xs-brief-art:has(.xs-owner-cover){opacity:.3}.xs-flex-page.xs-hero-full .xs-brief-art:has(.xs-owner-cover)::after{opacity:.85}
.xs-flex-page .xs-flex-cards>article,.xs-flex-page .xs-flex-cards>details{border-radius:var(--xs-radius);min-width:0;box-shadow:none}
.xs-flex-page .xs-flex-cards>details summary{overflow-wrap:anywhere}.xs-flex-page .xs-brief-gallery img{border-radius:var(--xs-radius)}
.xs-flex-page .xs-brief-contact form{padding:clamp(1rem,3vw,2rem);background:var(--surface);border-radius:var(--xs-radius)}
.xs-flex-page .xs-flex-cards>details{align-self:start}
@media(max-width:760px){
 .xs-structured-brief.xs-flex-page.xs-hero-split main>.xs-brief-hero{grid-template-columns:minmax(0,1fr);margin:0;min-height:0;padding:1.5rem 1rem}
 .xs-flex-page.xs-hero-split .xs-brief-art{aspect-ratio:16/9;max-height:16rem}
 .xs-structured-brief.xs-flex-page.xs-hero-centered main>.xs-brief-hero{margin:0;border-radius:0;min-height:23rem;padding:2rem 1rem}
 .xs-structured-brief.xs-flex-page.xs-hero-compact main>.xs-brief-hero{padding:2rem 1rem}
 .xs-structured-brief.xs-flex-page.xs-hero-full main>.xs-brief-hero h2{font-size:clamp(2.35rem,10vw,4.6rem)}
 .xs-structured-brief.xs-flex-page main>.xs-brief-section:not(.xs-brief-hero){padding-inline:1rem}
 .xs-flex-page .xs-brief-actions{gap:.65rem}
}
`;
const artwork=String.raw`
.xs-flex-page.xs-direction-editorial{--xs-radius:0;--xs-measure:60ch}
.xs-structured-brief.xs-flex-page.xs-direction-editorial>header{border-bottom:1px solid var(--accent)}
.xs-flex-page.xs-direction-editorial .xs-flex-cards>article,.xs-flex-page.xs-direction-editorial .xs-flex-cards>details{background:transparent;border-width:1px 0 0;padding-inline:0}
.xs-flex-page.xs-direction-editorial .xs-brief-art:not(:has(.xs-owner-cover)){background:linear-gradient(145deg,var(--surface),color-mix(in srgb,var(--accent) 25%,var(--surface)));border:1px solid var(--accent)}
.xs-flex-page.xs-direction-editorial .xs-brief-art:not(:has(.xs-owner-cover)) span{border-radius:0;width:55%;height:68%;right:22%;top:16%;transform:rotate(12deg)}
.xs-flex-page.xs-direction-editorial .xs-brief-art span:nth-child(2){transform:rotate(-12deg)}.xs-flex-page.xs-direction-editorial .xs-brief-art span:nth-child(3){transform:rotate(35deg)}
.xs-flex-page.xs-direction-hospitality{--xs-radius:1.5rem}
.xs-structured-brief.xs-flex-page.xs-direction-hospitality main>.xs-brief-hero{background:radial-gradient(ellipse at 50% 12%,color-mix(in srgb,var(--accent) 15%,var(--surface)),var(--bg) 75%);border:1px solid color-mix(in srgb,var(--accent) 50%,transparent)}
.xs-flex-page.xs-direction-hospitality .xs-brief-art:not(:has(.xs-owner-cover)){background:repeating-radial-gradient(ellipse at 50% 85%,transparent 0 24px,color-mix(in srgb,var(--accent) 14%,transparent) 25px 26px);opacity:.38}
.xs-flex-page.xs-direction-hospitality .xs-brief-art:not(:has(.xs-owner-cover)) span{display:none}
.xs-flex-page.xs-direction-hospitality .xs-flex-cards>article{background:transparent;border-width:0 0 1px;border-radius:0;padding-inline:0}
.xs-flex-page.xs-direction-minimal{--xs-radius:.25rem;--xs-measure:62ch}
.xs-structured-brief.xs-flex-page.xs-direction-minimal main>.xs-brief-section:not(.xs-brief-hero){max-width:1080px}
.xs-flex-page.xs-direction-minimal .xs-flex-cards>article,.xs-flex-page.xs-direction-minimal .xs-flex-cards>details{border-width:1px 0 0;background:transparent;padding-inline:0;border-radius:0}
.xs-flex-page.xs-direction-service{--xs-radius:.5rem}
@media(min-width:761px){.xs-structured-brief.xs-flex-page.xs-direction-service.xs-hero-split main>.xs-brief-hero{grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr);min-height:clamp(22rem,36vw,32rem)}}
.xs-structured-brief.xs-flex-page.xs-direction-service main>.xs-brief-hero{border-inline-start:5px solid var(--accent)}
.xs-flex-page.xs-direction-service .xs-brief-art:not(:has(.xs-owner-cover)){background:linear-gradient(90deg,color-mix(in srgb,var(--accent) 16%,transparent) 1px,transparent 1px),linear-gradient(color-mix(in srgb,var(--accent) 16%,transparent) 1px,transparent 1px),var(--bg);background-size:28px 28px;border:1px solid color-mix(in srgb,var(--accent) 45%,transparent)}
.xs-flex-page.xs-direction-service .xs-brief-art:not(:has(.xs-owner-cover)) span{width:65%;height:40%;border-radius:.5rem;top:17%;right:17%;transform:rotate(-14deg);background:color-mix(in srgb,var(--accent) 8%,var(--surface))}
.xs-flex-page.xs-direction-service .xs-brief-art span:nth-child(2){top:32%;transform:rotate(0)}.xs-flex-page.xs-direction-service .xs-brief-art span:nth-child(3){top:47%;transform:rotate(14deg)}
.xs-flex-page.xs-direction-service .xs-flex-cards>article,.xs-flex-page.xs-direction-service .xs-flex-cards>details{border-inline-start:3px solid var(--accent)}
.xs-flex-page.xs-direction-showcase{--xs-radius:1.25rem}
.xs-structured-brief.xs-flex-page.xs-direction-showcase main>.xs-brief-hero{background:linear-gradient(135deg,var(--surface),color-mix(in srgb,var(--accent) 12%,var(--bg)));border-radius:var(--xs-radius)}
.xs-flex-page.xs-direction-showcase .xs-brief-art:not(:has(.xs-owner-cover)){background:radial-gradient(circle at 70% 20%,color-mix(in srgb,var(--accent) 36%,var(--surface)),var(--surface) 70%)}
.xs-flex-page.xs-direction-showcase .xs-brief-art:not(:has(.xs-owner-cover)) span{border-radius:30%;border-width:2px;transform:rotate(45deg);width:80%;right:-5%}
.xs-flex-page.xs-direction-showcase .xs-brief-art span:nth-child(2){transform:rotate(65deg)}.xs-flex-page.xs-direction-showcase .xs-brief-art span:nth-child(3){transform:rotate(85deg)}
.xs-flex-page.xs-direction-cinematic{--xs-radius:.15rem;--xs-measure:60ch}
`;
export function flexiblePresentationCss(p){presentationClasses(p);return core+artwork+(p.motion?'\n@media(prefers-reduced-motion:no-preference){.xs-flex-page .xs-flex-cards>article,.xs-flex-page .xs-flex-cards>details{transition:transform .25s ease}.xs-flex-page .xs-flex-cards>article:hover,.xs-flex-page .xs-flex-cards>details:hover{transform:translateY(-3px)}}':'')}
