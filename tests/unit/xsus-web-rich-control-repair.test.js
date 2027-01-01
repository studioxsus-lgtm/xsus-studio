import {test,expect} from 'vitest';
import {recoverComponentControls} from '../../assets/js/xsus-web/workspace/component-control-repair.mjs';
import {checkedGeneratedRepair} from '../../assets/js/xsus-web/workspace/generated-repair-contract.mjs';
import {tableSortScript} from '../../assets/js/xsus-web/workspace/table-sort-preview-runtime.mjs';
const table='<section class="xs-synth-component xs-component-table" data-xs-component="table" aria-labelledby="xs-component-1"><h2 id="xs-component-1">Prices</h2><table data-xs-sortable="1"><caption>Prices</caption><thead><tr>'+['Service','Price'].map((c,i)=>'<th scope="col" aria-sort="none"><button type="button" data-xs-sort-column="'+i+'">'+c+'</button></th>').join('')+'</tr></thead><tbody><tr><td>A</td><td>20 EUR</td></tr><tr><td>B</td><td>30 EUR</td></tr></tbody></table></section>';
const faq='<section class="xs-synth-component xs-component-faq" data-xs-component="faq" aria-labelledby="xs-component-2"><h2 id="xs-component-2">Questions</h2>'+['First','Second','Third'].map(q=>'<details name="xs-component-2"><summary>'+q+'</summary><p>Current answer '+q+'</p></details>').join('')+'</section>';
const badTable=table.replace(' data-xs-sortable="1"','').replace('scope="col" aria-sort="none"><button type="button" data-xs-sort-column="0"','aria-sort="descending"><button type="submit"');
const badFaq=faq.replace('<details name="xs-component-2">','<details>').replace(/(<details name="xs-component-2">[\s\S]*?<\/details>)<details name="xs-component-2">/,'$1<details name="xs-component-99">');
const html=(a,b)=>'<html lang="en"><head><title>QA</title></head><body><main>'+a+b+'</main><script src="xs-table-sort.js" defer></script></body></html>';
const before={'index.html':html(badTable,badFaq),'xs-table-sort.js':tableSortScript},after={...before,'index.html':html(table,faq)};
const report={generatedRecovery:true,fixes:[{path:'index.html',componentId:'xs-component-1',code:'repair-table-controls'},{path:'index.html',componentId:'xs-component-2',code:'repair-faq-controls'}]};
test('repairs only evidenced rich controls and preserves edited text and price',()=>{
 expect(recoverComponentControls(badTable)?.block).toBe(table);expect(recoverComponentControls(badFaq)?.block).toBe(faq);expect(checkedGeneratedRepair(report,before,after)).toBe(true);
});
test('rejects forgery and ambiguity instead of guessing current definitions',()=>{
 for(const bad of [{...after,'index.html':after['index.html'].replace('20 EUR','1 EUR')},{...after,'index.html':after['index.html'].replace('Current answer First','New answer')},{...after,'index.html':after['index.html'].replace('</main>','<p>Extra</p></main>')},{...after,'xs-table-sort.js':'void 0'}])expect(()=>checkedGeneratedRepair(report,before,bad)).toThrow('Invalid generated repair evidence');
 expect(recoverComponentControls(faq.replaceAll('name="xs-component-2"','name="xs-component-99"'))).toBeNull();
 expect(recoverComponentControls(badTable.replace('<button type="submit">','<button type="submit" onclick="alert(1)">'))).toBeNull();
 expect(()=>checkedGeneratedRepair({...report,fixes:report.fixes.slice(0,1)},before,after)).toThrow('Invalid generated repair evidence');
});
