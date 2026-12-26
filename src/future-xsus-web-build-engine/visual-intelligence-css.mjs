// The selected restaurant direction must win over the older sector stylesheet,
// but never over explicit manual or later visual-edit overrides. The selectors
// affect presentation only and operate on existing generated sections.
export const restaurantVisualDirections=Object.freeze(['fine-dining','family-dining','quick-service','neighborhood-bistro','restaurant-general']);
const root='body.xs-creative:is('+restaurantVisualDirections.map(id=>'.xs-creative-identity-'+id).join(',')+')';
const hero=root+':not([class*="xs-redesign-layout-"]):not(.xs-creative-motif-none)';
const section='main>section:is([data-section-kind=hero],.xs-brief-hero):not([class*="xs-assistant-scoped"]):not([class*="xs-ve-"]):not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid):has(:is(.xs-hero-art,.xs-brief-art))';
const copy=':is(.xs-hero-copy,.xs-flex-hero-copy)',art=':is(.xs-hero-art,.xs-brief-art)';
const type=root+'[class*="xs-creative-type-"]:not(.xs-creative-type-inherit):not([class*="xs-redesign-type-"])';
const typeTarget=':is(main h1,main h2,main h3,header>strong):not([class*="xs-ve-"]):not([class*="xs-assistant-scoped"] *)';
export const restaurantVisualCss=String.raw`
/* XSUS V7 visual priority: typography and actual hero placement */
${type} ${typeTarget}{font-family:var(--creative-title);font-weight:var(--creative-weight)}
@media(min-width:761px){
 ${hero}:is(.xs-creative-hero-split-right,.xs-creative-hero-rail,.xs-creative-hero-gallery-wall) ${section} ${copy}{grid-column:1;grid-row:1}
 ${hero}:is(.xs-creative-hero-split-right,.xs-creative-hero-rail,.xs-creative-hero-gallery-wall) ${section} ${art}{grid-column:2;grid-row:1}
 ${hero}.xs-creative-hero-split-left ${section} ${copy}{grid-column:2;grid-row:1}
 ${hero}.xs-creative-hero-split-left ${section} ${art}{grid-column:1;grid-row:1}
 ${hero}.xs-creative-hero-panorama ${section} ${copy}{grid-column:1;grid-row:1}
 ${hero}.xs-creative-hero-panorama ${section} ${art}{grid-column:1;grid-row:2}
 ${root}.xs-creative-nav-masthead:not([class*="xs-redesign-nav-"])>header{flex-direction:column;justify-content:center;text-align:center;align-items:center}
 ${root}.xs-creative-nav-compact:not([class*="xs-redesign-nav-"])>header{flex-direction:row;justify-content:space-between;text-align:left;align-items:center}
}
@media(max-width:760px){
 ${hero}:is(.xs-creative-hero-split-right,.xs-creative-hero-split-left,.xs-creative-hero-rail,.xs-creative-hero-gallery-wall,.xs-creative-hero-panorama) ${section}{grid-template-columns:minmax(0,1fr);min-height:0}
 ${hero}:is(.xs-creative-hero-split-right,.xs-creative-hero-split-left,.xs-creative-hero-rail,.xs-creative-hero-gallery-wall,.xs-creative-hero-panorama) ${section} ${copy}{grid-column:1;grid-row:1}
 ${hero}:is(.xs-creative-hero-split-right,.xs-creative-hero-split-left,.xs-creative-hero-rail,.xs-creative-hero-gallery-wall,.xs-creative-hero-panorama) ${section} ${art}{grid-column:1;grid-row:2}
}
`;
