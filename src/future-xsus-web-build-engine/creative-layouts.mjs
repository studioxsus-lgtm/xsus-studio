// Additional presentation axes for the six grounded business identities.
// Pure, static CSS; no external resources, positional data, fabricated images,
// scripts or feature changes. The class tokens are selected by the validated
// creative-direction contract and remain editable through the same editor.
export const newBusinessDirections=Object.freeze({
 travel:'travel-agency','bike-shop':'cycle-workshop',bike:'cycle-workshop',auto:'automotive-workshop',bakery:'bakery-cafe',florist:'floral-studio',cleaning:'cleaning-service',architecture:'architecture-craft'
});
export const newHeroLayouts=Object.freeze(['panorama','gallery-wall','rail']);
export const newMotifs=Object.freeze(['wheels','gauges','grain','petals','shine','blueprint','waves']);
export const businessRhythmIds=new Set(Object.values(newBusinessDirections));
const b='body.xs-creative[class*="xs-creative-identity-"]';
const section='main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art))';
const copy=':is(.xs-hero-copy,.xs-flex-hero-copy)';
const art=':is(.xs-hero-art,.xs-brief-art)';
const generatedArt=art+':not(:has(.xs-owner-cover))';
const hero=(mode)=>b+'.xs-creative-hero-'+mode;
const motif=(name)=>b+'.xs-creative-motif-'+name+' '+generatedArt;
const refined='body.xs-creative-rhythm[class*="xs-creative-identity-"]';
const regular='main>section:not([data-xs-feature]):not(.xsus-public-form):not([class*="xs-assistant-scoped"]):not([class*="xs-ve-"]):not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid)';
export const creativeLayoutsCss=String.raw`
/* XSUS creative composition axes v2: panorama, gallery wall, narrow rail. */
${hero('panorama')} ${section}{display:grid;grid-template-columns:minmax(0,1fr);justify-items:stretch;align-items:start;text-align:left;gap:clamp(1.2rem,4vw,3rem);padding:clamp(1rem,4vw,3rem);margin-inline:auto;max-width:1320px;min-height:0;background:var(--surface);border:0;border-top:4px solid var(--accent);border-radius:0}
${hero('panorama')} ${copy}{grid-column:1;grid-row:1;max-width:74rem;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.64fr);gap:clamp(.65rem,2vw,2rem);align-items:end}
${hero('panorama')} ${copy} h2{grid-column:1;grid-row:1/3;max-width:16ch;margin:0;font-size:clamp(2.5rem,6.6vw,6.2rem);line-height:1.04}
${hero('panorama')} ${copy}>:not(h2){grid-column:2;margin-block:0}
${hero('panorama')} ${art}{display:block;position:relative;inset:auto;grid-column:1;grid-row:2;opacity:1;max-height:24rem;width:100%;height:auto;aspect-ratio:3/1;border-radius:0;z-index:0}
${hero('panorama')} ${art}:after{display:none}
${hero('gallery-wall')} ${section}{display:grid;grid-template-columns:minmax(0,.83fr) minmax(0,1.17fr);align-items:center;justify-items:stretch;text-align:left;gap:clamp(1.25rem,5vw,4.5rem);padding:clamp(1.25rem,5vw,4rem);max-width:1240px;margin-inline:auto;min-height:clamp(22rem,43vw,40rem);background:var(--surface);border:0;border-block:1px solid var(--accent);border-radius:0}
${hero('gallery-wall')} ${copy}{grid-column:1;grid-row:1;padding-block:clamp(1rem,3vw,2.4rem)}
${hero('gallery-wall')} ${copy} h2{font-size:clamp(2.6rem,6.4vw,5.8rem);max-width:13ch;line-height:1.03}
${hero('gallery-wall')} ${art}{display:block;position:relative;inset:auto;opacity:1;grid-column:2;grid-row:1;width:100%;max-height:34rem;height:auto;aspect-ratio:4/5;border-radius:48% 48% .4rem .4rem;z-index:0}
${hero('gallery-wall')} ${art}:after{display:none}
${hero('rail')} ${section}{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,.66fr);align-items:stretch;justify-items:stretch;text-align:left;gap:clamp(1rem,4vw,3rem);padding:clamp(1.2rem,4vw,3.8rem);max-width:1280px;margin-inline:auto;min-height:clamp(22rem,37vw,34rem);background:var(--surface);border:0;border-inline-start:6px solid var(--accent);border-radius:.5rem}
${hero('rail')} ${copy}{grid-column:1;grid-row:1;align-self:center}
${hero('rail')} ${copy} h2{font-size:clamp(2.2rem,5.8vw,5.1rem);max-width:17ch}
${hero('rail')} ${art}{display:block;position:relative;inset:auto;opacity:1;grid-column:2;grid-row:1;width:100%;height:100%;min-height:17rem;max-height:35rem;aspect-ratio:auto;border-radius:.5rem;z-index:0}
${hero('rail')} ${art}:after{display:none}
/* Distinct abstract artwork; user-uploaded covers always supersede it. */
${motif('wheels')}{background:linear-gradient(155deg,var(--surface) 44%,color-mix(in srgb,var(--accent) 18%,var(--surface)) 44%,color-mix(in srgb,var(--accent) 18%,var(--surface)) 54%,var(--bg) 54%)}
${motif('wheels')} span{display:block;inset:10% auto auto 15%;height:77%;width:auto;aspect-ratio:1;border:clamp(.25rem,.7vw,.55rem) double var(--accent);border-radius:50%;background:repeating-conic-gradient(from 6deg,transparent 0deg 29deg,color-mix(in srgb,var(--accent) 38%,transparent) 29deg 30deg);transform:none}
${motif('wheels')} span:nth-child(2){left:auto;right:13%;height:70%;top:16%}
${motif('wheels')} span:nth-child(3){inset:44% 34% auto 34%;height:6%;width:auto;aspect-ratio:auto;transform:rotate(-8deg);border:0;border-radius:1rem;background:var(--accent)}
${motif('gauges')}{background:linear-gradient(90deg,color-mix(in srgb,var(--accent) 12%,transparent) 1px,transparent 1px),linear-gradient(0deg,color-mix(in srgb,var(--accent) 12%,transparent) 1px,transparent 1px),var(--bg);background-size:2rem 2rem}
${motif('gauges')} span{display:block;inset:8% 17% auto;aspect-ratio:1;width:auto;height:auto;border:clamp(.3rem,.8vw,.65rem) solid var(--accent);border-radius:50%;background:conic-gradient(from 195deg,color-mix(in srgb,var(--accent) 23%,var(--bg)) 0deg 155deg,var(--surface) 155deg 360deg);transform:none}
${motif('gauges')} span:nth-child(2){inset:25% 35% auto;height:34%;aspect-ratio:auto;border:0;border-left:3px solid var(--accent);border-radius:0;background:transparent;transform:rotate(38deg);transform-origin:50% 80%}
${motif('gauges')} span:nth-child(3){inset:auto 10% 12%;width:auto;height:8%;border-radius:.4rem;background:repeating-linear-gradient(90deg,var(--accent) 0 2%,transparent 2% 5%);border:0;transform:none}
${motif('grain')}{background:radial-gradient(ellipse at 75% 25%,color-mix(in srgb,var(--accent) 27%,var(--surface)),transparent 68%),var(--bg)}
${motif('grain')} span{display:block;width:46%;height:51%;inset:7% auto auto 8%;border:2px solid var(--accent);border-radius:74% 22% 66% 30%;transform:rotate(-22deg);background:repeating-linear-gradient(145deg,transparent 0 12px,color-mix(in srgb,var(--accent) 20%,transparent) 12px 14px)}
${motif('grain')} span:nth-child(2){inset:29% 7% auto auto;transform:rotate(28deg);border-radius:24% 74% 32% 66%}
${motif('grain')} span:nth-child(3){inset:auto auto 8% 17%;width:43%;height:34%;transform:rotate(-35deg)}
${motif('petals')}{background:radial-gradient(ellipse at 35% 20%,color-mix(in srgb,var(--accent) 25%,var(--surface)),var(--bg) 74%)}
${motif('petals')} span{display:block;width:50%;height:65%;inset:10% auto auto 13%;border:1px solid var(--accent);border-radius:70% 22% 68% 28%;background:color-mix(in srgb,var(--accent) 16%,var(--surface));transform:rotate(-18deg)}
${motif('petals')} span:nth-child(2){inset:14% 9% auto auto;transform:rotate(64deg);background:color-mix(in srgb,var(--accent) 28%,var(--surface))}
${motif('petals')} span:nth-child(3){inset:auto 24% 7% auto;width:48%;height:50%;transform:rotate(145deg);background:color-mix(in srgb,var(--accent) 12%,var(--surface))}
${motif('shine')}{background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 17%,var(--bg)),var(--surface) 40%,color-mix(in srgb,var(--accent) 10%,var(--surface)))}
${motif('shine')} span{display:block;width:72%;height:72%;inset:14% auto auto 14%;border:1px solid color-mix(in srgb,var(--accent) 75%,transparent);border-radius:0;transform:rotate(45deg);background:color-mix(in srgb,var(--surface) 70%,transparent)}
${motif('shine')} span:nth-child(2){width:50%;height:50%;inset:25% auto auto 25%;transform:rotate(45deg);background:var(--surface)}
${motif('shine')} span:nth-child(3){width:21%;height:21%;inset:39.5% auto auto 39.5%;transform:rotate(45deg);background:color-mix(in srgb,var(--accent) 30%,var(--surface))}
${motif('blueprint')}{background:linear-gradient(90deg,color-mix(in srgb,var(--accent) 15%,transparent) 1px,transparent 1px),linear-gradient(0deg,color-mix(in srgb,var(--accent) 15%,transparent) 1px,transparent 1px),var(--surface);background-size:1.4rem 1.4rem}
${motif('blueprint')} span{display:block;inset:12% 22% 12% 12%;width:auto;height:auto;border:2px solid var(--accent);border-radius:0;transform:none;background:color-mix(in srgb,var(--accent) 6%,transparent)}
${motif('blueprint')} span:nth-child(2){inset:26% 10% 30% 37%;border:1px solid var(--accent);background:color-mix(in srgb,var(--accent) 18%,var(--surface))}
${motif('blueprint')} span:nth-child(3){inset:49% 38% 12% 12%;border:1px dashed var(--accent);background:transparent}
${motif('waves')}{background:linear-gradient(180deg,var(--surface) 0%,color-mix(in srgb,var(--accent) 12%,var(--surface)) 52%,color-mix(in srgb,var(--accent) 40%,var(--bg)) 100%)}
${motif('waves')} span{display:block;inset:auto -12% -40%;width:124%;height:100%;border:2px solid var(--accent);border-radius:50% 50% 0 0;background:color-mix(in srgb,var(--accent) 12%,transparent);transform:rotate(-5deg)}
${motif('waves')} span:nth-child(2){inset:auto -12% -54%;transform:rotate(5deg)}
${motif('waves')} span:nth-child(3){inset:auto -12% -67%;transform:rotate(-2deg)}
/* Rhythm varies by page role; explicit section layouts and owner edits win. */
${refined}.xs-creative-page-home main>h1{font-size:clamp(.95rem,1.7vw,1.2rem);letter-spacing:.08em;text-transform:uppercase;margin-block:1.1rem .7rem}
${refined}:is(.xs-creative-page-services,.xs-creative-page-products,.xs-creative-page-menu,.xs-creative-page-projects) main>h1{font-size:clamp(2rem,5vw,4.4rem);letter-spacing:-.04em;border-bottom:1px solid var(--accent);padding-bottom:1rem}
${refined}.xs-creative-page-contact main{max-width:980px}
${refined}.xs-creative-page-contact ${regular}:not(:has(form)){max-width:760px;margin-inline:auto;box-shadow:none}
${refined}.xs-creative-page-about main{max-width:1060px}
${refined}.xs-creative-page-about ${regular}:not(:has(.xs-owner-cover)){box-shadow:none;border-block-end:1px solid var(--accent)}
${refined}.xs-creative-identity-floral-studio ${regular}:not([data-section-kind=hero]):not(.xs-brief-hero){border-radius:0;border-block:1px solid color-mix(in srgb,var(--accent) 36%,var(--surface))}
${refined}.xs-creative-identity-cleaning-service ${regular}:not([data-section-kind=hero]):not(.xs-brief-hero){border-radius:1.35rem}
${refined}.xs-creative-identity-architecture-craft ${regular}:not([data-section-kind=hero]):not(.xs-brief-hero){border-radius:0;border-inline-start:2px solid var(--accent)}
@media(min-width:761px){
 ${refined}:is(.xs-creative-page-services,.xs-creative-page-products,.xs-creative-page-menu,.xs-creative-page-projects) ${regular}[data-section-kind=hero]:not(:has(${art},.xs-owner-cover,.items,form)):has(>h2+p){display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);align-items:start;gap:clamp(1rem,3vw,2.5rem);padding:clamp(1.4rem,4vw,3.4rem)}
 ${refined}:is(.xs-creative-page-services,.xs-creative-page-products,.xs-creative-page-menu,.xs-creative-page-projects) ${regular}[data-section-kind=hero]:not(:has(${art},.xs-owner-cover,.items,form)):has(>h2+p)>h2{grid-column:1;grid-row:1;max-width:16ch;font-size:clamp(1.6rem,3.5vw,3rem)}
 ${refined}:is(.xs-creative-page-services,.xs-creative-page-products,.xs-creative-page-menu,.xs-creative-page-projects) ${regular}[data-section-kind=hero]:not(:has(${art},.xs-owner-cover,.items,form)):has(>h2+p)>:not(h2){grid-column:2;min-width:0}
}
/* No abstract graphic is rendered for explicit text-only requests. */
${b}.xs-creative-motif-none:is(.xs-creative-hero-panorama,.xs-creative-hero-gallery-wall,.xs-creative-hero-rail) ${section}:not(:has(.xs-owner-cover)){grid-template-columns:minmax(0,1fr);min-height:0}
${b}.xs-creative-motif-none:is(.xs-creative-hero-panorama,.xs-creative-hero-gallery-wall,.xs-creative-hero-rail) ${copy}{grid-column:1;grid-row:auto}
${b}.xs-creative-motif-none:is(.xs-creative-hero-panorama,.xs-creative-hero-gallery-wall,.xs-creative-hero-rail) ${generatedArt}{display:none}
@media(max-width:760px){
 ${b}:is(.xs-creative-hero-panorama,.xs-creative-hero-gallery-wall,.xs-creative-hero-rail) ${section}{grid-template-columns:minmax(0,1fr);min-height:0;padding:1.25rem;gap:1.25rem}
 ${b}:is(.xs-creative-hero-panorama,.xs-creative-hero-gallery-wall,.xs-creative-hero-rail) ${copy}{grid-column:1;grid-row:1;display:block;padding:0}
 ${b}:is(.xs-creative-hero-panorama,.xs-creative-hero-gallery-wall,.xs-creative-hero-rail) ${copy} h2{font-size:clamp(2rem,8vw,3.1rem);max-width:19ch;margin-block:0 1rem}
 ${b}:is(.xs-creative-hero-panorama,.xs-creative-hero-gallery-wall,.xs-creative-hero-rail) ${copy}>:not(h2){margin-block:.65rem}
 ${b}:is(.xs-creative-hero-panorama,.xs-creative-hero-gallery-wall,.xs-creative-hero-rail) ${art}{grid-column:1;grid-row:2;min-height:0;max-height:18rem;width:100%;height:auto;aspect-ratio:16/10}
 ${hero('panorama')} ${art}{aspect-ratio:2/1}
 ${hero('gallery-wall')} ${art}{aspect-ratio:5/4}
}
@media(prefers-reduced-motion:no-preference){
 .xs-creative-motion ${generatedArt} span{animation:xs-creative-reveal .7s ease-out both}
 .xs-creative-motion ${generatedArt} span:nth-child(2){animation-delay:.1s}
 .xs-creative-motion ${generatedArt} span:nth-child(3){animation-delay:.2s}
}
@keyframes xs-creative-reveal{from{opacity:.55}to{opacity:1}}
`;
