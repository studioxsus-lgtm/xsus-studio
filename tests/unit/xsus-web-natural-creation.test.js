import {describe,it,expect} from 'vitest';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {calculationScript,calculationRuleScript} from '../../assets/js/xsus-web/workspace/calculation-preview-runtime.mjs';
describe('natural calculator creation',()=>{
 const base={'index.html':'<html><body><main>Home</main></body></html>','visits.html':'<html><body><main>Visits</main></body></html>','design.css':'body{}'};
 const next={...base,'visits.html':base['visits.html'].replace('</main>','<section>New calculator</section></main>'),'design.css':'body{}.calc{}','xs-calculation.js':calculationScript};
 const setup=(files,original=base)=>{const editor=createSourceEditor(original);return {editor,r:createRegeneration({editor,propose:async()=>({files,operations:[{kind:'add-calculator',path:'visits.html'}],focus:{kind:'section',path:'visits.html',name:'New calculator'},reviewRequired:true,executable:false,contextualEditing:true})})}};
 it('allows exact page, appended CSS and trusted newly added runtime before manual acceptance',async()=>{
  const {editor,r}=setup(next);expect((await r.prepare('Add a calculator')).operations[0].kind).toBe('add-calculator');expect(editor.snapshot().files).toEqual(base);expect(r.accept(0).snapshot().files).toEqual(next);
 });
 it('rejects foreign page, arbitrary scripts and modifications to a preexisting rule interpreter',async()=>{
  for(const candidate of [{...next,'index.html':'<html>Other</html>'},{...next,'xs-calculation.js':'evil()'},{...next,'evil.js':'evil()'},{...next,'design.css':'different{}'}]){
   const {r}=setup(candidate);await expect(r.prepare('Add calculator')).rejects.toThrow('Invalid calculator addition proposal');
  }
  const {r}=setup(next,{...base,'xs-calculation.js':calculationRuleScript});await expect(r.prepare('Add calculator')).rejects.toThrow('Invalid calculator addition proposal');
 });
});
