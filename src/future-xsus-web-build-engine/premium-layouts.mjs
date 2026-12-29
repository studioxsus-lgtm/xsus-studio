// V12.2 – trusted premium layout vocabulary, separate from the V7 diversity
// pool. All positions are CSS grid tracks; no invented copy, image URLs,
// event handlers, data attributes or business capability are introduced.
// Each entry has a compatible two-zone fallback for richer/longer content.
const recipe=(columns,copy,art,ratio,max,pad,align,surface,radius,extra,inner,zones)=>Object.freeze({columns,copy,art,ratio,max,pad,align,surface,radius,extra,inner,zones});
export const premiumRecipes=Object.freeze({
 'premium-atelier':recipe('minmax(0,.82fr) minmax(0,1.18fr)','1/2 / 1/2','2/3 / 1/2','4/5','1260px','clamp(1.2rem,4vw,3rem)','start','transparent','0','border-block:1px solid var(--accent)','wide',{heading:'1/13 / 1/2',body:'1/5 / 2/3',actions:'1/5 / 3/4',art:'6/13 / 2/4',ratio:'4/3'}),
 'premium-editorial-spread':recipe('minmax(0,1.3fr) minmax(0,.7fr)','2/3 / 1/2','1/2 / 1/2','4/3','1360px','clamp(.8rem,3vw,2.4rem)','start','var(--surface)','.2rem','border-inline-start:5px solid var(--accent)','split',{heading:'8/13 / 1/2',body:'8/13 / 2/3',actions:'8/13 / 3/4',art:'1/7 / 1/4',ratio:'4/5'}),
 'premium-precision-grid':recipe('minmax(0,1.25fr) minmax(0,.75fr)','1/2 / 1/2','2/3 / 1/2','1/1','1320px','clamp(.8rem,3vw,2rem)','start','transparent','0','border-block:4px double var(--accent)','index',{heading:'1/8 / 1/2',body:'1/5 / 2/3',actions:'5/8 / 2/3',art:'8/13 / 1/3',ratio:'1/1'}),
 'premium-journal':recipe('minmax(0,1fr)','1/2 / 1/2','1/2 / 2/3','2/1','1200px','clamp(.6rem,2vw,1.6rem)','start','transparent','0','border-top:1px solid var(--accent)','offset',{heading:'1/9 / 1/2',body:'9/13 / 1/2',actions:'9/13 / 2/3',art:'1/9 / 2/3',ratio:'16/9'}),
 'premium-blueprint':recipe('minmax(0,.9fr) minmax(0,1.1fr)','1/2 / 1/2','2/3 / 1/2','5/4','1180px','clamp(1rem,3vw,2rem)','start','var(--surface)','0','border:1px solid var(--accent)','panel',{heading:'2/8 / 1/2',body:'2/8 / 3/4',actions:'8/12 / 3/4',art:'2/12 / 2/3',ratio:'3/1'}),
 'premium-salon':recipe('minmax(0,1fr)','1/2 / 1/2','1/2 / 2/3','5/3','1020px','clamp(1.3rem,4vw,3.8rem)','center','var(--surface)','1.25rem','outline:1px solid var(--accent);outline-offset:-8px','narrow',{heading:'2/12 / 1/2',body:'2/8 / 3/4',actions:'8/12 / 3/4',art:'2/12 / 2/3',ratio:'2/1'}),
 'premium-cinema':recipe('minmax(0,1fr)','1/2 / 2/3','1/2 / 1/2','21/9','1440px','clamp(.75rem,2vw,1.5rem)','start','transparent','0','border-bottom:5px solid var(--accent)','wide',{heading:'1/8 / 2/3',body:'8/13 / 2/3',actions:'8/13 / 3/4',art:'1/13 / 1/2',ratio:'21/9'}),
 'premium-motion-frame':recipe('minmax(0,.85fr) minmax(0,1.15fr)','1/2 / 1/2','2/3 / 1/2','16/9','1400px','clamp(.8rem,2vw,1.8rem)','start','var(--surface)','0','border-inline-end:6px solid var(--accent)','band',{heading:'1/7 / 1/2',body:'1/7 / 2/3',actions:'8/13 / 2/3',art:'7/13 / 1/2',ratio:'16/10'}),
 'premium-white-space':recipe('minmax(0,1.3fr) minmax(0,.7fr)','1/2 / 1/2','2/3 / 1/2','1/1','1120px','clamp(1.5rem,5vw,4rem)','start','transparent','0','border-bottom:1px solid var(--accent)','narrow',{heading:'1/8 / 1/2',body:'3/8 / 2/3',actions:'3/8 / 3/4',art:'9/13 / 1/4',ratio:'3/4'}),
 'premium-market-hall':recipe('minmax(0,1fr)','1/2 / 1/2','1/2 / 2/3','5/2','1380px','clamp(.75rem,3vw,2rem)','start','var(--surface)','1rem','border-top:5px solid var(--accent)','band',{heading:'1/7 / 1/2',body:'7/13 / 1/2',actions:'1/13 / 3/4',art:'1/13 / 2/3',ratio:'5/2'})
});
export const premiumHeroModes=Object.freeze(Object.keys(premiumRecipes));
export const premiumCardModes=Object.freeze(['premium-plates','premium-mosaic','premium-index','premium-gallery']);
export const premiumNavModes=Object.freeze(['premium-masthead','premium-rail','premium-grid','premium-pill']);
// Premium modes that are related to an older silhouette keep partial
// similarity; no legacy pair or threshold is modified.
export const premiumHeroAffinities=Object.freeze([
 ['premium-atelier','type-led'],['premium-editorial-spread','folio'],['premium-precision-grid','corner-stage'],['premium-journal','essay'],['premium-blueprint','window'],['premium-salon','panel'],['premium-cinema','wide-deck'],['premium-motion-frame','reverse-story'],['premium-white-space','inset-right'],['premium-market-hall','broadside']
]);
export const premiumCardAffinities=Object.freeze([['premium-plates','ledger'],['premium-mosaic','feature'],['premium-index','columns'],['premium-gallery','showcase']]);
export const premiumNavAffinities=Object.freeze([['premium-masthead','bar-band'],['premium-rail','stacked-rail'],['premium-grid','split-grid'],['premium-pill','brand-rail']]);
// Only use expanded zones on simple hero copy; multiple paragraphs,
// interactive controls or arbitrary section markup keep their normal flow.
// All actual headings, paragraphs, links and images stay in source order.
export function premiumHeroZones(mode,q,copy,art){
 const z=premiumRecipes[mode]?.zones;if(!z)return '';
 const selector=q+':has('+copy+'>h2:first-child):has('+copy+'>p):has('+copy+'>:is(.xs-hero-actions,.xs-brief-actions)):not(:has('+copy+'>h2~h2,'+copy+'>p~p,'+copy+'>:is(.xs-hero-actions,.xs-brief-actions)~:is(.xs-hero-actions,.xs-brief-actions),'+copy+'>:not(h2,p,.xs-hero-actions,.xs-brief-actions)))';
 // Scope all properties, including hero section and link container, to this
 // exact composition. The original safe responsive fallback is untouched.
 const c=selector+' '+copy,a=selector+' '+art,head=c+'>h2',body=c+'>p',actions=c+'>:is(.xs-hero-actions,.xs-brief-actions)';
 const area=(s,v)=>{const [col,row]=v.split(' / ');return s+'{grid-column:'+col+';grid-row:'+row+'}'};
 const [start,end]=z.heading.split(' / ')[0].split('/').map(Number),span=end-start;
 const rowCount=Math.max(...[z.heading,z.body,z.actions,z.art].map(v=>Number(v.split(' / ')[1].split('/')[1])))-1,rows=Array.from({length:rowCount},(_,i)=>i===rowCount-1?'minmax(0,1fr)':'auto').join(' ');
 const size=span<=5?'clamp(1.85rem,3.2vw,3.25rem)':span<=8?'clamp(2rem,4.2vw,4rem)':'clamp(2.4rem,5vw,5.25rem)';
 return '@media(min-width:1000px){'+selector+'{grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:'+rows+';align-items:start;gap:clamp(1rem,2.5vw,2.5rem)}'+c+'{display:contents}'+head+'{font-size:'+size+'!important;max-width:22ch;line-height:1.13;margin:0;min-width:0;align-self:start}'+body+'{max-width:50ch;min-width:0;margin:0;line-height:1.65;align-self:start}'+actions+'{min-width:0;align-self:start;margin:0}'+a+'{min-width:0;max-height:34rem;aspect-ratio:'+z.ratio+';align-self:center}'+area(head,z.heading)+area(body,z.body)+area(actions,z.actions)+area(a,z.art)+'}';
}
