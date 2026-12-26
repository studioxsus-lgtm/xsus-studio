// V7.18.4: five sector-specific layout catalogs and professional multi-zone
// compositions. Every recipe lays out actual existing heading, art, text,
// and actions; no invented business data or capabilities are introduced.
const hotel=['hotel-arrival','hotel-room-window','hotel-guest-guide','hotel-coastal-view','hotel-stay-index','hotel-booking-hall'];
const portfolio=['portfolio-cover','portfolio-contact-sheet','portfolio-gallery-index','portfolio-artist-label','portfolio-exhibition','portfolio-project-rail'];
const education=['education-campus','education-course-board','education-admissions','education-lecture-hall','education-learning-index','education-classroom'];
const professional=['professional-brief','professional-advisory','professional-casebook','professional-service-index','professional-consultation','professional-directory'];
const appointments=['appointment-welcome','appointment-studio','appointment-service-board','appointment-session','appointment-availability-index','appointment-visit-hall'];
const catalog=Object.freeze({
 hospitality:hotel,portfolio,education,professional,appointments
});
const familyGroups=Object.freeze({
 hospitality:['hospitality-general','coastal-stay','business-stay'],
 portfolio:['portfolio-general','photo-portfolio','architecture-craft'],
 education:['education-general','child-learning'],
 professional:['professional-general','legal-advisory','health-practice','construction','technology-product','automotive-workshop'],
 appointments:['appointments-general','wellness','fitness','cleaning-service','service-general','cycle-workshop']
});
export function extendedSectorGroup(family){return Object.keys(familyGroups).find(key=>familyGroups[key].includes(family))??null}
export function extendedSpecificModes(family){return catalog[extendedSectorGroup(family)]??[]}
// Conservatively grouped by real spatial treatment; not labels.
export const extendedSpatialAffinities=Object.freeze([
 [hotel[0],portfolio[0],education[0],professional[0],appointments[0],'split-feature','panel','inset-right','editorial-cross','museum-placard','bakery-shelf','shop-showroom','vertical-poster'],
 [hotel[1],portfolio[1],education[1],professional[1],appointments[1],'folio','frame','inset-left','picture-rail','side-caption','museum-cabinet','bakery-menu-board','shop-product-wall'],
 [hotel[2],portfolio[2],education[2],professional[2],appointments[2],'broadside','gallery','wide-deck','picture-caption','museum-rotunda','bakery-counter','shop-window'],
 [hotel[3],portfolio[3],education[3],professional[3],appointments[3],'stagger','essay','reverse-story','corner-stage','lower-label','museum-archive','bakery-market','shop-collection'],
 [hotel[4],portfolio[4],education[4],professional[4],appointments[4],'folio-step','headline-shelf','museum-exhibit-index','bakery-window','shop-category-index'],
 [hotel[5],portfolio[5],education[5],professional[5],appointments[5],'title-ribbon','museum-visit-hall','bakery-tasting','shop-catalogue']
]);
// Extra professional layouts use independent reading/visual/action regions;
// this permits more identities while preserving the deliberately restricted
// serif/sans selection for formal legal/professional work. Grid cells never
// overlap, and on phones all use the existing normal-flow layout.
const zones=Object.freeze({
 'practice-frontispiece':{heading:'1/13 / 1/2',art:'1/9 / 2/3',body:'9/13 / 2/3',actions:'9/13 / 3/4',ratio:'3/2'},
 'practice-portrait':{heading:'1/7 / 1/2',art:'8/13 / 1/4',body:'1/7 / 2/3',actions:'1/7 / 3/4',ratio:'3/4'},
 'practice-open-book':{heading:'7/13 / 1/2',art:'1/7 / 1/3',body:'7/13 / 2/3',actions:'1/13 / 3/4',ratio:'4/3'},
 'practice-column-note':{heading:'1/6 / 1/2',art:'6/13 / 1/3',body:'1/6 / 2/3',actions:'1/13 / 3/4',ratio:'5/4'},
 'practice-wide-letter':{heading:'1/13 / 1/2',art:'1/13 / 2/3',body:'1/8 / 3/4',actions:'8/13 / 3/4',ratio:'4/1'},
 'practice-inset-plate':{heading:'1/7 / 1/2',art:'3/11 / 2/3',body:'1/7 / 3/4',actions:'7/13 / 3/4',ratio:'5/2'},
 'practice-atlas':{heading:'6/13 / 2/3',art:'1/13 / 1/2',body:'1/6 / 2/3',actions:'6/13 / 3/4',ratio:'3/1'},
 'practice-ledger-spread':{heading:'1/7 / 1/2',art:'7/13 / 1/2',body:'1/13 / 2/3',actions:'1/13 / 3/4',ratio:'4/3'},
 'practice-dossier':{heading:'1/5 / 2/3',art:'5/13 / 1/4',body:'1/5 / 3/4',actions:'1/13 / 4/5',ratio:'5/3'},
 'practice-service-rail':{heading:'9/13 / 1/2',art:'1/9 / 1/4',body:'9/13 / 2/3',actions:'9/13 / 3/4',ratio:'5/4'},
 'practice-briefing-stage':{heading:'1/8 / 1/2',art:'8/13 / 1/2',body:'1/8 / 2/3',actions:'8/13 / 2/3',ratio:'1/1'},
 'practice-chapter-card':{heading:'1/13 / 1/2',art:'1/6 / 2/4',body:'6/13 / 2/3',actions:'6/13 / 3/4',ratio:'3/4'},
 'practice-office-window':{heading:'1/13 / 2/3',art:'3/11 / 1/2',body:'1/8 / 3/4',actions:'8/13 / 3/4',ratio:'2/1'},
 'practice-gallery-note':{heading:'8/13 / 1/2',art:'1/8 / 1/2',body:'1/8 / 2/3',actions:'8/13 / 2/3',ratio:'5/3'},
 'practice-reading-room':{heading:'1/6 / 1/2',art:'6/13 / 2/3',body:'1/6 / 2/3',actions:'1/13 / 3/4',ratio:'4/3'},
 'practice-two-level-index':{heading:'1/13 / 1/2',art:'7/13 / 2/4',body:'1/7 / 2/3',actions:'1/7 / 3/4',ratio:'4/5'},
 'practice-visual-sidebar':{heading:'1/9 / 1/2',art:'9/13 / 1/4',body:'1/9 / 2/3',actions:'1/9 / 3/4',ratio:'3/4'},
 'practice-balance-sheet':{heading:'1/7 / 1/2',art:'1/7 / 2/3',body:'7/13 / 1/3',actions:'7/13 / 3/4',ratio:'4/3'}
});
export const formalExtraModes=Object.freeze(Object.keys(zones));
export const formalSpatialAffinities=Object.freeze([
 ['practice-portrait','practice-column-note','practice-dossier','practice-visual-sidebar','editorial-cross','vertical-poster','split-feature','panel'],
 ['practice-open-book','practice-service-rail','practice-gallery-note','side-caption','folio','frame'],
 ['practice-wide-letter','practice-atlas','practice-office-window','picture-caption','broadside','gallery','wide-deck'],
 ['practice-inset-plate','practice-reading-room','title-ribbon','lower-label','stagger','essay'],
 ['practice-frontispiece','practice-chapter-card','practice-two-level-index','folio-step','headline-shelf'],
 ['practice-ledger-spread','practice-briefing-stage','practice-balance-sheet','central-island','two-panel-rail']
]);
export const extendedHeroModes=Object.freeze([...Object.values(catalog).flat(),...formalExtraModes]);
// Formal extras only when the supported typographic palette is restricted.
export function extraFormalModes(family){return ['legal-advisory','professional-general','health-practice','construction','technology-product','automotive-workshop','architecture-craft','technology-retail'].includes(family)?formalExtraModes:[]}
const rule=(columns,copy,art,ratio,max,pad,align,surface,radius,extra,inner,flow)=>({columns,copy,art,ratio,max,pad,align,surface,radius,extra,inner,flow});
const grid='repeat(12,minmax(0,1fr))';
const c=(ratio,max,align,surface,extra,inner,copy,art,columns=grid)=>rule(columns,copy,art,ratio,max,'clamp(.85rem,2.5vw,2.6rem)',align,surface,'.3rem',extra,inner);
const b='var(--surface)',t='transparent',edge='1px solid var(--accent)',heavy='5px solid var(--accent)';
const split=(key,ratio,max,surface,inner,flow)=>rule(grid,flow==='index'?'1/13 / 1/2':'1/5 / 2/3',flow==='index'?'1/8 / 2/4':'5/13 / 1/3',ratio,max,'clamp(.9rem,2.5vw,2.4rem)','start',surface,'.3rem','border-block:'+edge,inner,flow);
const named={
 'hotel-arrival':c('5/4','1320px','start',b,'border:'+edge,'panel','1/6 / 1/2','6/13 / 1/2'),
 'hotel-room-window':c('4/5','1180px','center',t,'border-block:'+edge,'narrow','8/13 / 1/2','1/8 / 1/2'),
 'hotel-guest-guide':c('3/1','1400px','center',b,'border-bottom:'+heavy,'center','3/11 / 2/3','1/13 / 1/2'),
 'hotel-coastal-view':c('2/1','1340px','start',t,'border-inline-start:'+heavy,'offset','1/10 / 2/3','3/13 / 1/2'),
 'hotel-stay-index':split('hotel-stay-index','5/3','1280px',b,'index','index'),
 'hotel-booking-hall':split('hotel-booking-hall','2/1','1320px',t,'hall','hall'),
 'portfolio-cover':c('4/5','1220px','start',t,'border-block:'+edge,'wide','1/5 / 1/2','5/13 / 1/2'),
 'portfolio-contact-sheet':c('1/1','1120px','center',b,'border:'+edge,'narrow','8/13 / 1/2','1/8 / 1/2'),
 'portfolio-gallery-index':c('5/2','1440px','start',t,'border-bottom:'+heavy,'wide','1/10 / 2/3','1/13 / 1/2'),
 'portfolio-artist-label':c('4/3','1100px','start',b,'border-inline-end:'+heavy,'offset','6/13 / 1/2','1/10 / 2/3'),
 'portfolio-exhibition':split('portfolio-exhibition','4/3','1320px',t,'index','index'),
 'portfolio-project-rail':split('portfolio-project-rail','2/1','1410px',b,'hall','hall'),
 'education-campus':c('4/3','1320px','start',b,'border:'+edge,'panel','1/7 / 1/2','7/13 / 1/2'),
 'education-course-board':c('3/4','1180px','start',t,'border-block:'+edge,'split','7/13 / 1/2','1/7 / 1/2'),
 'education-admissions':c('5/2','1320px','center',b,'border-bottom:'+heavy,'center','2/12 / 2/3','1/13 / 1/2'),
 'education-lecture-hall':c('5/3','1260px','start',t,'border-top:'+heavy,'offset','1/8 / 1/2','4/13 / 2/3'),
 'education-learning-index':split('education-learning-index','4/3','1280px',b,'index','index'),
 'education-classroom':split('education-classroom','2/1','1320px',t,'hall','hall'),
 'professional-brief':c('4/5','1240px','start',b,'border:'+edge,'split','1/7 / 1/2','7/13 / 1/2'),
 'professional-advisory':c('5/4','1180px','start',t,'border-inline-start:'+heavy,'panel','8/13 / 1/2','1/8 / 1/2'),
 'professional-casebook':c('5/2','1360px','center',b,'border-bottom:'+heavy,'wide','2/12 / 2/3','1/13 / 1/2'),
 'professional-service-index':c('4/3','1250px','start',t,'border-top:'+edge,'offset','1/9 / 2/3','4/13 / 1/2'),
 'professional-consultation':split('professional-consultation','4/3','1280px',b,'index','index'),
 'professional-directory':split('professional-directory','2/1','1300px',t,'hall','hall'),
 'appointment-welcome':c('5/4','1210px','start',b,'border:'+edge,'panel','1/7 / 1/2','7/13 / 1/2'),
 'appointment-studio':c('3/4','1160px','center',t,'border-inline-end:'+heavy,'narrow','8/13 / 1/2','1/8 / 1/2'),
 'appointment-service-board':c('5/2','1280px','center',b,'border-bottom:'+heavy,'wide','2/12 / 2/3','1/13 / 1/2'),
 'appointment-session':c('4/3','1200px','start',t,'border-top:'+heavy,'offset','5/13 / 1/2','1/10 / 2/3'),
 'appointment-availability-index':split('appointment-availability-index','4/3','1250px',b,'index','index'),
 'appointment-visit-hall':split('appointment-visit-hall','2/1','1300px',t,'hall','hall')
};
const formal=Object.fromEntries(Object.entries(zones).map(([key,z],i)=>[key,rule(grid,z.heading,z.art,z.ratio,['1220px','1320px','1180px','1400px','1280px','1240px'][i%6],'clamp(.9rem,2.5vw,2.4rem)','start',i%2?b:t,'.2rem',i%3===0?'border-block:'+edge:i%3===1?'border-inline-start:'+heavy:'border-bottom:'+edge,['split','panel','wide','offset','index','hall'][i%6],key)]));
export const extendedRecipes=Object.freeze({...named,...formal});
export const extendedZoneFlows=zones;
