import {test,expect} from 'vitest';
import {readFileSync} from 'node:fs';
test('number-word and unit examples appear in all three languages in the versioned editor',()=>{
 const view=readFileSync(new URL('../../assets/js/xsus-web/workspace/unified-view.mjs',import.meta.url),'utf8');
 const lang=readFileSync(new URL('../../assets/js/xsus-web/workspace/studio-language.mjs',import.meta.url),'utf8');
 const web=readFileSync(new URL('../../web.html',import.meta.url),'utf8');
 for(const phrase of ['Change its threshold to seven point five hours','Change its condition to eight hours or less','Change its discount to fifteen percent'])expect(view).toContain(phrase);
 for(const phrase of ['shtatë presje pesë orë','tetë orë ose më pak','pesëmbëdhjetë për qind','sept virgule cinq heures','huit heures ou moins','quinze pour cent'])expect(lang).toContain(phrase);
 expect(web).toContain('workspace-entry.js?v=107');
});
