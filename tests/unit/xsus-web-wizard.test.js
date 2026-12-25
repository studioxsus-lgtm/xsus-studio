// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {wizardScript} from '../../assets/js/xsus-web/workspace/wizard-preview-runtime.mjs';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {checkedBehaviorPlan,checkedBehaviorMeasurement} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
const markup=readFileSync(resolve('tests/unit/fixtures/xsus-wizard-test.html'),'utf8');
describe('Generated step-by-step guide',()=>{
 it('runs real radio, next, back, summary and reset events; independent guides do not share state',()=>{
  document.body.innerHTML=markup;
  new Function('document',wizardScript)(document);
  const [first,other]=document.querySelectorAll('[data-xs-component="wizard"]');
  const steps=[...first.querySelectorAll('[data-xs-wizard-step]')],radios=steps.map(s=>[...s.querySelectorAll('input')]);
  const next=first.querySelector('[data-xs-wizard-nav="next"]'),prev=first.querySelector('[data-xs-wizard-nav="previous"]'),reset=first.querySelector('[data-xs-wizard-nav="reset"]');
  const summary=first.querySelector('[data-xs-wizard-summary]'),results=first.querySelector('[data-xs-wizard-results]');
  expect(next.disabled).toBe(true);next.click();expect(steps[0].hidden).toBe(false);expect(steps[1].hidden).toBe(true);
  radios[0][1].click();expect(next.disabled).toBe(false);next.click();expect(steps[0].hidden).toBe(true);expect(steps[1].hidden).toBe(false);expect(next.disabled).toBe(true);expect(document.activeElement).toBe(radios[1][0]);
  prev.click();expect(radios[0][1].checked).toBe(true);next.click();radios[1][2].click();next.click();
  expect(summary.hidden).toBe(false);expect([...results.children].map(x=>x.textContent)).toEqual(['Group: School','Time: Evening']);
  prev.click();radios[1][0].click();next.click();expect([...results.children].map(x=>x.textContent)).toEqual(['Group: School','Time: Morning']);
  expect(other.querySelector('[data-xs-wizard-nav="next"]').disabled).toBe(true);expect(other.querySelector('[data-xs-wizard-summary]').hidden).toBe(true);
  reset.click();expect(radios.flat().some(x=>x.checked)).toBe(false);expect(summary.hidden).toBe(true);expect(next.disabled).toBe(true);expect(results.children).toHaveLength(0);
 });
 it('sandboxed ordinary preview permits only the byte-identical wizard runtime, never the source scripts',()=>{
  document.body.innerHTML='<div id="preview"></div>';const container=document.getElementById('preview');
  const files={'index.html':'<html><head><title>QA</title></head><body>'+markup+'<script>window.UNTRUSTED=1;</script></body></html>','design.css':'body{color:black}','xs-wizard.js':wizardScript};
  const v=createBrowserPreview({document,container,files});const frame=container.querySelector('iframe');
  expect(frame.getAttribute('sandbox')).toBe('allow-scripts');expect(frame.srcdoc).toContain(wizardScript);expect(frame.srcdoc).not.toContain('window.UNTRUSTED');expect(frame.srcdoc).toContain("form-action 'none'");v.dispose();
  const bad=createBrowserPreview({document,container,files:{...files,'xs-wizard.js':'window.UNTRUSTED=2;'}});expect(container.querySelector('iframe').getAttribute('sandbox')).toBe('');expect(container.querySelector('iframe').srcdoc).not.toContain('window.UNTRUSTED=2');bad.dispose();
 });
 it('quality gate recognizes only allowed wizard failure codes and exact case counts',()=>{
  const plan=checkedBehaviorPlan({version:3,calculators:0,filters:0,components:1,caseCount:4,sourceProblems:0,inconclusive:0});
  expect(plan).not.toBeNull();const data={type:'xsus-behavior-v3',behaviorVersion:3,ready:true,caseCount:4,passed:3,failed:1,componentFailures:['wizard-summary']};
  expect(checkedBehaviorMeasurement(data,plan)?.componentFailures).toEqual(['wizard-summary']);expect(checkedBehaviorMeasurement({...data,componentFailures:['unknown']},plan)).toBeNull();
 });
});
