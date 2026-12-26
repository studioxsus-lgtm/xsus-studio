import {extendedHeroModes,extendedSpecificModes,extendedSpatialAffinities,formalSpatialAffinities,extendedRecipes,extendedZoneFlows} from './extended-sector-recipes.mjs';
// V7.18.3: distinct whole-site layouts derived from sector needs.
// Each layout places real approved copy, art, and links into CSS grid cells.
// A missing description or CTA remains missing; no business data is fabricated.
const museum=['museum-placard','museum-rotunda','museum-archive','museum-cabinet','museum-exhibit-index','museum-visit-hall'];
const bakery=['bakery-counter','bakery-shelf','bakery-menu-board','bakery-window','bakery-tasting','bakery-market'];
const shop=['shop-window','shop-showroom','shop-product-wall','shop-category-index','shop-catalogue','shop-collection'];
// These layouts introduce independent heading, photo, text and action zones.
// They are appropriate for the three product/visitor sectors and retain
// their sector-specific image, copy, colors and interior rhythm.
export const sharedSectorModes=Object.freeze(['editorial-cross','picture-caption','title-ribbon','central-island','side-caption','lower-label','folio-step','headline-shelf','two-panel-rail','vertical-poster']);
export const sectorHeroModes=Object.freeze([...museum,...bakery,...shop,...sharedSectorModes,...extendedHeroModes]);
export const sectorNavModes=Object.freeze(['section-index','discovery-rail']);
export function specificHeroModes(family){
 if(['museum-general','community-culture'].includes(family))return museum;
 if(family==='bakery-cafe')return bakery;
 if(['retail-general','fashion-editorial','technology-retail','floral-studio'].includes(family))return shop;
 return extendedSpecificModes(family);
}
// These are related spatial families, not different simply because of names.
// Similarity uses the existing 85 threshold and same weights.
export const sectorHeroAffinities=Object.freeze([
 ['editorial-cross','vertical-poster','museum-placard','bakery-shelf','shop-showroom','split-feature','panel','inset-right','split-right','rail'],
 ['side-caption','museum-cabinet','bakery-menu-board','shop-product-wall','folio','frame','inset-left','picture-rail','split-left'],
 ['picture-caption','museum-rotunda','bakery-counter','shop-window','broadside','gallery','wide-deck','poster','full'],
 ['lower-label','museum-archive','bakery-market','shop-collection','stagger','essay','reverse-story','corner-stage'],
 ['folio-step','headline-shelf','museum-exhibit-index','bakery-window','shop-category-index'],
 ['title-ribbon','museum-visit-hall','bakery-tasting','shop-catalogue'],
 ['central-island','two-panel-rail'],...extendedSpatialAffinities,...formalSpatialAffinities
]);
export const sectorNavAffinities=Object.freeze([['section-index','bar-band'],['discovery-rail','stacked-rail','split-grid']]);
// The last six layouts feature a split copy: title and body/actions occupy
// different grid cells separated by the actual photograph. That gives a
// distinct editorial rhythm compared with the V7.18.2 single copy block.
const g=(columns,copy,art,ratio,max,pad,align,surface,radius,extra,inner,flow)=>({columns,copy,art,ratio,max,pad,align,surface,radius,extra,inner,flow});
export const zoneFlows=Object.freeze({...extendedZoneFlows,
 'editorial-cross':{heading:'1/7 / 1/2',art:'7/13 / 1/4',body:'1/7 / 2/3',actions:'1/7 / 3/4',ratio:'4/5'},
 'picture-caption':{heading:'1/7 / 2/3',art:'1/13 / 1/2',body:'7/13 / 2/3',actions:'7/13 / 3/4',ratio:'3/1'},
 'title-ribbon':{heading:'1/13 / 1/2',art:'3/11 / 2/3',body:'1/8 / 3/4',actions:'8/13 / 3/4',ratio:'5/2'},
 'central-island':{heading:'1/5 / 1/2',art:'5/10 / 1/3',body:'10/13 / 1/2',actions:'10/13 / 2/3',ratio:'3/4'},
 'side-caption':{heading:'8/13 / 1/2',art:'1/8 / 1/4',body:'8/13 / 2/3',actions:'8/13 / 3/4',ratio:'4/5'},
 'lower-label':{heading:'7/13 / 2/3',art:'1/11 / 1/2',body:'1/7 / 3/4',actions:'7/13 / 3/4',ratio:'5/3'},
 'folio-step':{heading:'2/9 / 1/2',art:'1/9 / 2/4',body:'9/13 / 2/3',actions:'9/13 / 3/4',ratio:'4/3'},
 'headline-shelf':{heading:'1/13 / 1/2',art:'1/7 / 2/3',body:'7/13 / 2/3',actions:'1/13 / 3/4',ratio:'1/1'},
 'two-panel-rail':{heading:'1/5 / 1/2',art:'5/13 / 1/2',body:'1/7 / 2/3',actions:'7/13 / 2/3',ratio:'2/1'},
 'vertical-poster':{heading:'1/6 / 1/2',art:'6/12 / 1/3',body:'1/6 / 2/3',actions:'6/12 / 3/4',ratio:'3/4'}
});
// Each of these grids has independent content zones on wide viewports.
// The compact blueprint supplies normal-flow mobile fallback.
const z=(key,max,surface,inner,extra)=>{const a=zoneFlows[key];return g('repeat(12,minmax(0,1fr))',a.heading,a.art,a.ratio,max,'clamp(.85rem,2.4vw,2.2rem)','start',surface,'.25rem',extra,inner,key)};
export const sectorRecipes=Object.freeze({...extendedRecipes,
 'editorial-cross':z('editorial-cross','1310px','var(--surface)','split','border:1px solid var(--accent)'),
 'picture-caption':z('picture-caption','1440px','transparent','wide','border-bottom:5px solid var(--accent)'),
 'title-ribbon':z('title-ribbon','1180px','var(--surface)','center','border-block:3px double var(--accent)'),
 'central-island':z('central-island','1370px','transparent','index','border-block:1px solid var(--accent)'),
 'side-caption':z('side-caption','1190px','var(--surface)','panel','border-inline-start:5px solid var(--accent)'),
 'lower-label':z('lower-label','1280px','transparent','offset','border-top:4px solid var(--accent)'),
 'folio-step':z('folio-step','1240px','var(--surface)','index','border:1px solid var(--accent)'),
 'headline-shelf':z('headline-shelf','1210px','transparent','band','border-bottom:4px solid var(--accent)'),
 'two-panel-rail':z('two-panel-rail','1360px','var(--surface)','hall','border-inline-end:5px solid var(--accent)'),
 'vertical-poster':z('vertical-poster','1200px','transparent','narrow','border-block:1px solid var(--accent)'),

 'museum-placard':g('minmax(0,.63fr) minmax(0,1.37fr)','1/2 / 1/2','2/3 / 1/2','3/4','1180px','clamp(1.2rem,4vw,3rem)','start','var(--surface)','0','border-inline-start:8px solid var(--accent)','panel'),
 'museum-rotunda':g('repeat(12,minmax(0,1fr))','3/11 / 2/3','2/12 / 1/2','4/2','1180px','clamp(.8rem,2vw,2rem)','center','transparent','0','border-block:3px double var(--accent)','center'),
 'museum-archive':g('repeat(12,minmax(0,1fr))','1/6 / 1/2','3/13 / 2/3','5/3','1330px','clamp(1rem,3vw,2.4rem)','start','var(--surface)','0','border-inline-end:6px solid var(--accent)','offset'),
 'museum-cabinet':g('minmax(0,1.12fr) minmax(0,.88fr)','2/3 / 1/2','1/2 / 1/2','3/4','960px','clamp(1rem,5vw,4rem)','center','var(--surface)','.2rem','border:3px double var(--accent)','narrow'),
 'museum-exhibit-index':g('repeat(12,minmax(0,1fr))','1/13 / 1/2','1/8 / 2/4','4/3','1260px','clamp(1rem,3vw,2.5rem)','start','var(--surface)','0','border:1px solid var(--accent)','index','index'),
 'museum-visit-hall':g('repeat(12,minmax(0,1fr))','1/5 / 2/3','5/13 / 1/3','4/3','1320px','clamp(.8rem,2vw,1.8rem)','start','transparent','0','border-block:1px solid var(--accent)','hall','hall'),
 'bakery-counter':g('repeat(12,minmax(0,1fr))','2/12 / 2/3','1/13 / 1/2','5/2','1380px','clamp(.9rem,2vw,1.7rem)','center','var(--surface)','.6rem','border-bottom:7px solid var(--accent)','center'),
 'bakery-shelf':g('minmax(0,.55fr) minmax(0,1.45fr)','1/2 / 1/2','2/3 / 1/2','4/3','1280px','clamp(1rem,3vw,2.7rem)','start','transparent','0','border-block:2px solid var(--accent)','split'),
 'bakery-menu-board':g('minmax(0,1fr) minmax(0,.72fr)','2/3 / 1/2','1/2 / 1/2','3/4','1100px','clamp(1rem,4vw,3rem)','start','var(--surface)','1rem','border:1px solid var(--accent)','panel'),
 'bakery-market':g('repeat(12,minmax(0,1fr))','1/9 / 1/2','5/13 / 2/3','5/2','1390px','clamp(.9rem,2vw,1.9rem)','start','transparent','0','border-top:6px solid var(--accent)','offset'),
 'bakery-window':g('repeat(12,minmax(0,1fr))','1/13 / 1/2','1/9 / 2/4','5/3','1280px','clamp(1rem,3vw,2.5rem)','start','var(--surface)','.7rem','border:1px solid var(--accent)','index','index'),
 'bakery-tasting':g('repeat(12,minmax(0,1fr))','1/5 / 2/3','5/13 / 1/3','5/4','1150px','clamp(.9rem,2vw,1.8rem)','start','transparent','0','border-bottom:5px solid var(--accent)','hall','hall'),
 'shop-window':g('repeat(12,minmax(0,1fr))','2/12 / 2/3','1/13 / 1/2','3/1','1360px','clamp(.8rem,2vw,1.5rem)','center','var(--surface)','0','border-bottom:3px solid var(--accent)','wide'),
 'shop-showroom':g('minmax(0,.85fr) minmax(0,1.15fr)','1/2 / 1/2','2/3 / 1/2','4/5','1410px','clamp(.8rem,3vw,2.5rem)','start','transparent','0','border-block:1px solid var(--accent)','panel'),
 'shop-product-wall':g('minmax(0,1.35fr) minmax(0,.65fr)','2/3 / 1/2','1/2 / 1/2','5/3','1260px','clamp(1rem,3vw,2.6rem)','start','var(--surface)','.3rem','border:1px solid var(--accent)','split'),
 'shop-collection':g('repeat(12,minmax(0,1fr))','5/13 / 1/2','1/11 / 2/3','2/1','1240px','clamp(1rem,3vw,2.5rem)','start','transparent','0','border-inline-start:5px solid var(--accent)','offset'),
 'shop-category-index':g('repeat(12,minmax(0,1fr))','1/13 / 1/2','1/8 / 2/4','5/4','1320px','clamp(1rem,3vw,2.5rem)','start','var(--surface)','0','border:1px solid var(--accent)','index','index'),
 'shop-catalogue':g('repeat(12,minmax(0,1fr))','1/5 / 2/3','5/13 / 1/3','5/3','1300px','clamp(.8rem,2vw,1.8rem)','start','transparent','0','border-block:3px solid var(--accent)','hall','hall')
});
