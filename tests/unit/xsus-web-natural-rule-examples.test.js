// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {studioText} from '../../assets/js/xsus-web/workspace/studio-language.mjs';
it('provides copyable formula-free rule examples in all supported languages',()=>{
 const key='Apply a 10% discount in calculator Estimate when hours are at least 5';
 document.documentElement.lang='sq';expect(studioText(document,key)).toBe('Apliko 10% ulje në kalkulatorin Estimate kur orët janë të paktën 5');
 document.documentElement.lang='fr';expect(studioText(document,key)).toContain('réduction de 10 %');
 document.documentElement.lang='en';expect(studioText(document,key)).toBe(key);
});
