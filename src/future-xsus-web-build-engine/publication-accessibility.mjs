// Trusted renderer-only enhancement. The owner's source/previous release is
// unchanged. No general tabindex, raw HTML or scripts are accepted from users.
const skipWords={en:'Skip to main content',sq:'Kalo te përmbajtja kryesore',fr:'Aller au contenu principal'};
export function enhancePublishedAccessibility(html,lang){
 if(typeof html!=='string'||!Object.hasOwn(skipWords,lang))return html;
 const mains=[...html.matchAll(/<main\b[^>]*>/gi)];if(mains.length!==1||!/<body\b[^>]*>/i.test(html))return html;
 const main=mains[0][0],ids=[...html.matchAll(/\bid="([^"]*)"/gi)].map(m=>m[1]),existing=/\bid="([^"]*)"/i.exec(main)?.[1];
 // Respect existing destination IDs, including links inside content.
 // Never replace an ambiguous/unsafe ID solely to add a skip link.
 let id=existing;
 if(existing!==undefined){if(!/^[a-zA-Z0-9_-]+$/.test(existing)||ids.filter(x=>x===existing).length!==1)return html}
 else {id='xsus-main-content';for(let i=1;ids.includes(id)&&i<=100;i++)id='xsus-main-content-'+i;if(ids.includes(id))return html}
 if(/\btabindex\s*=/i.test(main))return html;
 const updated=main.replace(/>$/,(existing===undefined?' id="'+id+'"':'')+' tabindex="-1">');
 return html.replace(main,()=>updated).replace(/<body\b[^>]*>/i,m=>m+'<a class="xsus-skip-link" href="#'+id+'">'+skipWords[lang]+'</a>');
}
export const publicationAccessibilityCss=String.raw`
/* XSUS publication accessibility V7.17 */
.xsus-skip-link:not(:focus){position:absolute!important;width:1px!important;height:1px!important;clip-path:inset(50%)!important;overflow:hidden!important;white-space:nowrap!important;padding:0!important;margin:0!important}
.xsus-skip-link:focus{position:fixed!important;top:.75rem!important;left:.75rem!important;z-index:2147483647!important;width:auto!important;height:auto!important;max-width:calc(100vw - 1.5rem)!important;padding:.7rem 1rem!important;background:#fff!important;color:#111!important;border:2px solid #111!important;overflow-wrap:anywhere!important;font:600 1rem/1.45 system-ui,sans-serif!important;clip-path:none!important}
body :is(a[href],button,input:not([type=hidden]),select,textarea,summary):focus-visible{outline:2px solid #fff!important;outline-offset:2px!important;box-shadow:0 0 0 4px #111!important}
@media(forced-colors:active){body :is(a[href],button,input:not([type=hidden]),select,textarea,summary):focus-visible{outline:2px solid Highlight!important;box-shadow:none!important}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto!important}body :is(header,main,footer),body :is(header,main,footer) *,body :is(header,main,footer) *::before,body :is(header,main,footer) *::after{animation-duration:.01ms!important;animation-delay:0ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;transition-delay:0ms!important;scroll-behavior:auto!important}}
`;
