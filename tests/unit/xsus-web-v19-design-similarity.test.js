// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {checkedVisualSimilarity,visualSimilarityPanel} from '../../assets/js/xsus-web/workspace/visual-similarity-view.mjs';
it('validates bounded advanced geometry comparison coverage with all three localizations',()=>{
 const r={version:1,method:'saved-source-visual-profile',scope:'own-projects',compared:3,unindexed:1,threshold:85,nearest:89,structural:88,similar:1,publicAccess:false,compositionCompared:2};
 expect(checkedVisualSimilarity(r)).toEqual(r);expect(()=>checkedVisualSimilarity({...r,compositionCompared:4})).toThrow();
 expect(()=>checkedVisualSimilarity({...r,compositionCompared:0})).toThrow();
 for(const [lang,label] of [['sq','Krahasime të kompozimit të avancuar'],['en','Advanced composition comparisons'],['fr','Comparaisons de composition avancée']]){
  document.documentElement.lang=lang;
  expect(visualSimilarityPanel(document,r).textContent).toContain(label+': 2/3');
 }
});
