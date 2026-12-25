// Fixed responsive presentation layer. Every selector is scoped to a body
// explicitly marked by the design editor. No content, link or runtime changes.
const b='body.xs-redesign';
const sc=(axis,value)=>b+'.xs-redesign-'+axis+'-'+value;
const regular='main>section:not([class*="xs-ve-"]):not(.xs-assistant-scoped):not([hidden])';
const hero=regular+':is([data-section-kind=hero],.xs-brief-hero)';
const art=':is(.xs-hero-art,.xs-brief-art)';
const copy=':is(.xs-hero-copy,.xs-flex-hero-copy)';
const fullHero=hero+':has('+art+'):has('+copy+')';
const cards=regular+':not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid):not([data-section-kind=faq]) :is(.items,.xs-flex-cards):not([class*="xs-ve-layout-"]):has(>article)';
const card=cards+'>article:not([class*="xs-ve-"]):not(.xs-assistant-scoped)';
const layout=v=>sc('layout',v);
const density=v=>sc('density',v);
const nav=v=>sc('nav',v);
const type=v=>sc('type',v);
const ks=v=>sc('cards',v);
const head=':is(main h1,main h2,main h3,header>strong):not([class*="xs-ve-"]):not(.xs-assistant-scoped *)';
export const redesignCss=String.raw`
/* XSUS Creative Editor v1 — scoped presentation only */
${sc('theme','dark')}{--rd-bg:#0b0b0f;--bg:var(--rd-bg);--rd-surface:#191920;--surface:var(--rd-surface);--rd-fg:#ffffff;--fg:var(--rd-fg);--rd-accent:#d4af37;--accent:var(--rd-accent);background:var(--bg);color:var(--fg)}
${sc('theme','light')}{--rd-bg:#f8f6f1;--bg:var(--rd-bg);--rd-surface:#ffffff;--surface:var(--rd-surface);--rd-fg:#15233a;--fg:var(--rd-fg);--rd-accent:#315a83;--accent:var(--rd-accent);background:var(--bg);color:var(--fg)}
${type('serif')} ${head}{font-family:Georgia,'Times New Roman',serif!important;font-weight:500;letter-spacing:-.03em}
${type('sans')} ${head}{font-family:system-ui,sans-serif!important;font-weight:780;letter-spacing:-.04em}
${type('rounded')} ${head}{font-family:ui-rounded,system-ui,sans-serif!important;font-weight:690;letter-spacing:-.02em}
${type('mono')} ${head}{font-family:ui-monospace,monospace!important;font-weight:650;letter-spacing:-.045em}
${density('compact')}{--rd-space:clamp(.8rem,2vw,1.5rem)}
${density('comfortable')}{--rd-space:clamp(1.2rem,3vw,2.4rem)}
${density('spacious')}{--rd-space:clamp(1.6rem,5vw,4.2rem)}
${b}[class*="xs-redesign-density-"] ${regular}{padding:var(--rd-space)!important;margin-block:var(--rd-space)!important}
${nav('centered')}>header{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:.65rem!important;text-align:center;padding:clamp(.9rem,2.3vw,2rem) 1rem!important;border-bottom:1px solid var(--accent)}
${nav('centered')}>header nav{display:flex;flex-wrap:wrap;justify-content:center!important;gap:.6rem 1rem}
${nav('compact')}>header{display:flex!important;flex-direction:row!important;flex-wrap:wrap!important;align-items:center!important;justify-content:space-between!important;padding:.65rem clamp(1rem,3vw,2.5rem)!important;border-bottom:1px solid color-mix(in srgb,var(--accent) 45%,var(--surface))}
${nav('compact')}>header nav{display:flex;flex-wrap:wrap;gap:.4rem .8rem}
${b}[class*="xs-redesign-nav-"]>header nav a{min-height:44px;display:inline-flex;align-items:center;overflow-wrap:anywhere}
${b}[class*="xs-redesign-layout-"] ${hero}{min-width:0;max-width:1320px;margin-inline:auto;overflow-wrap:anywhere}
${b}[class*="xs-redesign-layout-"] ${fullHero}{display:grid!important;position:relative;isolation:isolate;overflow:hidden;align-items:center;justify-items:stretch;gap:clamp(1rem,4vw,3rem);grid-template-columns:minmax(0,1fr);background:var(--surface);text-align:left}
${b}[class*="xs-redesign-layout-"] ${fullHero} ${copy}{position:relative;z-index:1;display:block!important;grid-column:1;grid-row:auto;width:100%;max-width:100%;min-width:0}
${b}[class*="xs-redesign-layout-"] ${fullHero} ${copy} h2{font-size:clamp(2.1rem,6vw,5.1rem)!important;line-height:1.04;max-width:20ch;margin-block:0 1rem;overflow-wrap:anywhere}
${b}[class*="xs-redesign-layout-"] ${fullHero} ${art}{display:block!important;position:relative!important;grid-column:1;grid-row:auto;inset:auto!important;opacity:1!important;z-index:0;width:100%;height:auto;min-height:0;max-height:30rem;aspect-ratio:16/9;overflow:hidden;isolation:isolate}
${b}[class*="xs-redesign-layout-"] ${fullHero} ${art}:has(.xs-owner-cover) .xs-owner-cover{position:absolute;inset:0;margin:0;height:100%;max-width:100%}
${b}[class*="xs-redesign-layout-"] ${fullHero} ${art}:has(.xs-owner-cover) img{height:100%;width:100%;max-height:none;object-fit:cover}
${b}[class*="xs-redesign-layout-"] ${fullHero} ${art}:after{display:none!important}
${layout('panorama')} ${fullHero}{grid-template-columns:minmax(0,1fr)!important;border-radius:0!important;border-top:4px solid var(--accent)}
${layout('panorama')} ${fullHero} ${art}{aspect-ratio:3/1;max-height:23rem;grid-row:2;border-radius:0}
${layout('panorama')} ${fullHero} ${copy}{grid-row:1}
${layout('split-right')} ${fullHero},${layout('split-left')} ${fullHero},${layout('gallery')} ${fullHero},${layout('rail')} ${fullHero}{grid-template-columns:minmax(0,1fr) minmax(0,.95fr)!important;text-align:left!important}
${layout('split-right')} ${fullHero} ${art},${layout('gallery')} ${fullHero} ${art},${layout('rail')} ${fullHero} ${art}{grid-column:2;grid-row:1;aspect-ratio:4/5}
${layout('split-left')} ${fullHero} ${art}{grid-column:1;grid-row:1;aspect-ratio:4/5}
${layout('split-left')} ${fullHero} ${copy}{grid-column:2;grid-row:1}
${layout('split-right')} ${fullHero} ${copy},${layout('gallery')} ${fullHero} ${copy},${layout('rail')} ${fullHero} ${copy}{grid-column:1;grid-row:1}
${layout('gallery')} ${fullHero}{grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr)!important;border-radius:0!important;border-block:1px solid var(--accent)}
${layout('gallery')} ${fullHero} ${art}{border-radius:48% 48% .4rem .4rem;max-height:34rem}
${layout('rail')} ${fullHero}{grid-template-columns:minmax(0,1.5fr) minmax(0,.6fr)!important;border-inline-start:5px solid var(--accent)}
${layout('rail')} ${fullHero} ${art}{aspect-ratio:3/5;border-radius:.5rem}
${layout('poster')} ${hero}{text-align:center!important;border-radius:0!important;border:1px solid var(--accent);background:var(--surface)}
${layout('poster')} ${fullHero}{min-height:clamp(23rem,48vw,43rem);text-align:center!important;justify-items:center;grid-template-columns:minmax(0,1fr)!important}
${layout('poster')} ${fullHero} ${copy}{max-width:65rem;margin-inline:auto;grid-column:1;grid-row:1}
${layout('poster')} ${fullHero} ${copy} h2{font-size:clamp(2.5rem,8vw,7rem)!important;max-width:15ch;margin-inline:auto}
${layout('poster')} ${fullHero} ${copy} p{max-width:58ch;margin-inline:auto}
${layout('poster')} ${fullHero} ${art}{aspect-ratio:3/1;grid-column:1;grid-row:2;max-height:20rem;border-radius:0}
${layout('poster')} ${fullHero} :is(.xs-hero-actions,.xs-brief-actions){justify-content:center!important}
${layout('compact')} ${hero}{border-radius:0!important;border-block-end:1px solid var(--accent);box-shadow:none;background:var(--surface)}
${layout('compact')} ${fullHero}{min-height:0;grid-template-columns:minmax(0,1fr)!important;gap:1rem}
${layout('compact')} ${fullHero} ${art}{aspect-ratio:4/1;max-height:13rem;border-radius:0}
${layout('compact')} ${fullHero} ${copy} h2{font-size:clamp(1.9rem,5vw,3.8rem)!important}
${ks('tiles')} ${cards}{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))!important;gap:clamp(.75rem,2vw,1.4rem)!important}
${ks('tiles')} ${card}{display:block!important;padding:clamp(1rem,3vw,2rem)!important;border:1px solid color-mix(in srgb,var(--accent) 35%,var(--surface))!important;border-radius:1rem!important;background:var(--surface)!important;box-shadow:none!important;grid-column:auto!important}
${ks('lines')} ${cards}{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:0!important}
${ks('lines')} ${card}{display:block!important;padding:1.1rem 0!important;border:0!important;border-bottom:1px solid var(--accent)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;grid-column:auto!important}
${ks('editorial')} ${cards}{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:1.4rem!important}
${ks('editorial')} ${card}{display:block!important;border:0!important;border-top:1px solid var(--accent)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;padding:1.2rem 0!important;grid-column:auto!important}
${ks('editorial')} ${cards}:has(>article:nth-child(3))>article:nth-child(3n+1):not([class*="xs-ve-"]){grid-column:1/-1!important}
@media(min-width:761px){${layout('panorama')} ${fullHero} ${copy}{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,.68fr)!important;align-items:end;gap:1rem 2rem}${layout('panorama')} ${fullHero} ${copy} h2{grid-column:1;grid-row:1/3}${layout('panorama')} ${fullHero} ${copy}>:not(h2){grid-column:2}}
@media(max-width:760px){${b}[class*="xs-redesign-layout-"] ${fullHero}{grid-template-columns:minmax(0,1fr)!important;min-height:0;gap:1rem}${b}[class*="xs-redesign-layout-"] ${fullHero} ${copy},${b}[class*="xs-redesign-layout-"] ${fullHero} ${art}{grid-column:1!important;grid-row:auto!important}${b}[class*="xs-redesign-layout-"] ${fullHero} ${art}{aspect-ratio:16/9;max-height:17rem}${b}[class*="xs-redesign-layout-"] ${fullHero} ${copy} h2{font-size:clamp(2rem,8vw,3.2rem)!important}${ks('editorial')} ${cards}{grid-template-columns:minmax(0,1fr)!important}${nav('compact')}>header{padding:.75rem 1rem!important}}
@media(prefers-reduced-motion:no-preference){${sc('motion','on')} ${regular}{animation:xs-redesign-enter .42s ease-out both}@keyframes xs-redesign-enter{from{opacity:.65;transform:translateY(.5rem)}to{opacity:1;transform:translateY(0)}}}
${sc('motion','off')} *,${sc('motion','off')} *:before,${sc('motion','off')} *:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
@media(prefers-reduced-motion:reduce){${b} *,${b} *:before,${b} *:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;

// Older explicit style controls remain authoritative over the axes they edit.
export function clearRedesignAxes(html,axes){
 return html.replace(/<body\b[^>]*>/i,tag=>{
  const m=/\bclass="([^"]*)"/i.exec(tag);if(!m||!m[1].split(/\s+/).includes('xs-redesign'))return tag;
  const before=m[1].split(/\s+/).filter(Boolean);
  let next=before.filter(c=>!axes.some(axis=>c.startsWith('xs-redesign-'+axis+'-')));
  if(!next.some(c=>c.startsWith('xs-redesign-')))next=next.filter(c=>c!=='xs-redesign');
  return tag.replace(/\bclass="[^"]*"/i,'class="'+next.join(' ')+'"');
 });
}
