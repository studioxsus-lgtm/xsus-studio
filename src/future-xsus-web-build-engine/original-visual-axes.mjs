import {premiumHeroModes,premiumCardModes,premiumNavModes,premiumHeroAffinities,premiumCardAffinities} from './premium-layouts.mjs';
import {extraFormalModes} from './extended-sector-recipes.mjs';
import {sectorHeroModes,sectorNavModes,sectorHeroAffinities,specificHeroModes,sharedSectorModes} from './sector-visual-recipes.mjs';
// V7.18.1 vocabulary for the actual compositions implemented by
// original-visual-composition.mjs. Related arrangements remain similar.
export const legacyOriginalHeroes=Object.freeze(['folio','broadside','menu-banner','window','stagger','split-feature','frame','essay','gallery','ribbon','type-led','panel','wide-deck','inset-left','inset-right','picture-rail','reverse-story','corner-stage','dining-card','open-spread']);
export const legacyOriginalCards=Object.freeze(['ledger','showcase','columns','feature','menu-list']);
export const originalCards=Object.freeze([...legacyOriginalCards,...premiumCardModes]);
export const legacyOriginalNavs=Object.freeze(['bar-band','brand-rail','side-left','side-right','split-grid','stacked-rail']);
export const originalHeroes=Object.freeze([...legacyOriginalHeroes,...sectorHeroModes,...premiumHeroModes]);
export const originalNavs=Object.freeze([...legacyOriginalNavs,...sectorNavModes,...premiumNavModes]);
export function familyVisualVocabulary(family){
 const specific=specificHeroModes(family);
 return {heroes:specific.length?[...legacyOriginalHeroes,...specific,...sharedSectorModes,...extraFormalModes(family)]:legacyOriginalHeroes,navs:specific.length?[...legacyOriginalNavs,...sectorNavModes]:legacyOriginalNavs,specific};
}
export const originalHeroGroups=Object.freeze([
 ['folio','frame','inset-left','picture-rail','split-left'],['split-feature','panel','inset-right','split-right','rail'],
 ['broadside','gallery','wide-deck','poster','full'],['menu-banner','ribbon','open-spread','panorama','feature-strip'],
 ['stagger','essay','reverse-story','corner-stage'],['window','type-led','dining-card','compact'],...sectorHeroAffinities,...premiumHeroAffinities
 ]);
export const originalCardGroups=Object.freeze([['ledger','menu-list','lines','stack'],['columns','tiles','grid','split'],['showcase','feature','editorial'],...premiumCardAffinities]);
