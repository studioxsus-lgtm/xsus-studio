// Run using an actual XSUS V20 engine checkout and deterministic local core transport:
// XSUS_ENGINE_CHECKOUT=/path/to/engine node tests/unit/xsus-web-quick-preset-engine-pilot.mjs
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {websitePresets} from '../../assets/js/xsus-web/workspace/prompt-presets.mjs';
import {inferWebsiteLanguage,suggestWebsiteName} from '../../assets/js/xsus-web/workspace/prompt-language.mjs';
const engine=resolve(process.env.XSUS_ENGINE_CHECKOUT??'../xsus-modern-engine','src/future-xsus-web-build-engine');
const get=p=>import(pathToFileURL(join(engine,p)));
const {generateFromPrompt}=await get('intelligence.mjs'),{analyzeWebsiteIntent}=await get('requirements-intent.mjs'),{transport}=await get('tests/fixtures/v9-typed-program-fixtures.mjs');
const expected={restaurant:['catalog','booking'],shop:['catalog','orders'],booking:['booking'],portfolio:['gallery'],museum:['announcements','catalog','orders']};
let projects=0,pages=0,requirements=0;
for(const preset of websitePresets)for(const lang of ['en','sq','fr']){
 const prompt=preset.prompt[lang],name=suggestWebsiteName(prompt,lang);assert.equal(inferWebsiteLanguage(prompt,'en'),lang);
 const intent=analyzeWebsiteIntent(prompt,lang);assert.deepEqual(intent.questions,[]);assert(intent.excluded.includes('payments'));assert.equal(intent.pageList.count,5);assert.equal(intent.pageList.names.length,5);
 for(const feature of expected[preset.id]){assert(intent.required.includes(feature),preset.id+' '+lang+' '+feature);requirements++}
 const generated=await generateFromPrompt({prompt,name,language:lang},transport);assert.equal(generated.status,'draft',JSON.stringify(generated.questions??[]));assert.equal(generated.publicationAuthorized,false);
 const files=generated.result.project.files,html=Object.entries(files).filter(([path])=>path.endsWith('.html'));assert.equal(html.length,5);
 for(const [path,source] of html){assert(source.includes(`<html lang="${lang}"`),path);assert(source.includes('<title>'));const links=[...source.matchAll(/<a\b[^>]*href="([^"#]+\.html)"/g)].map(m=>m[1]);for(const link of links)assert(files[link]!==undefined,link);assert(links.length>=5);pages++}
 projects++;console.log('PASS',preset.id,lang,intent.required.join(','));
}
console.log('QUICK_PRESET_ENGINE',JSON.stringify({projects,pages,requirements}));
