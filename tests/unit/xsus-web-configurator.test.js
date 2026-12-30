// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {configuratorScript} from '../../assets/js/xsus-web/workspace/configurator-preview-runtime.mjs';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {checkedBehaviorPlan,checkedBehaviorMeasurement} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
const markup=min=>'<section data-xs-component="configurator"><div class="xs-config-panel" data-xs-config-base="2500" data-xs-config-currency="EUR" data-xs-config-min="'+min+'" data-xs-config-max="2" data-xs-config-incomplete="Choose more"><label><input type="checkbox" data-xs-config-option="0" value="1250">A</label><label><input type="checkbox" data-xs-config-option="1" value="500">B</label><label><input type="checkbox" data-xs-config-option="2" value="0">C</label><span data-xs-config-count></span><output data-xs-config-total></output><button type="button" data-xs-config-reset>Reset</button></div></section>';
describe('V15.5 configurator browser integration',()=>{
 it('runs real controls, exact money, bounds, reset and independent state',()=>{
  document.body.innerHTML=markup(1)+markup(0);new Function('document',configuratorScript)(document);
  const [a,b]=document.querySelectorAll('section'),fields=[...a.querySelectorAll('input')],total=a.querySelector('output'),count=a.querySelector('[data-xs-config-count]');
  expect(total.textContent).toBe('Choose more');expect(b.querySelector('output').textContent).toBe('25.00 EUR');
  fields[0].click();expect(total.textContent).toBe('37.50 EUR');fields[1].click();expect(total.textContent).toBe('42.50 EUR');expect(count.textContent).toBe('2');expect(fields[2].disabled).toBe(true);
  fields[2].click();expect(fields[2].checked).toBe(false);fields[0].click();fields[2].click();expect(total.textContent).toBe('30.00 EUR');
  a.querySelector('button').click();expect(total.textContent).toBe('Choose more');expect(count.textContent).toBe('0');expect(fields.every(x=>!x.checked&&!x.disabled)).toBe(true);expect(document.activeElement).toBe(fields[0]);expect(b.querySelector('output').textContent).toBe('25.00 EUR');
 });
 it('allows only exact fixed code in sandbox, not tampered or source inline code',()=>{
  document.body.innerHTML='<div id="preview"></div>';const container=document.getElementById('preview'),files={'index.html':'<html><head><title>QA</title></head><body>'+markup(1)+'<script>window.UNTRUSTED=1;</script></body></html>','design.css':'body{color:black}','xs-configurator.js':configuratorScript};
  const v=createBrowserPreview({document,container,files});const frame=container.querySelector('iframe');expect(frame.getAttribute('sandbox')).toBe('allow-scripts');expect(frame.srcdoc).toContain(configuratorScript);expect(frame.srcdoc).not.toContain('window.UNTRUSTED');expect(frame.srcdoc).toContain("form-action 'none'");v.dispose();
  const bad=createBrowserPreview({document,container,files:{...files,'xs-configurator.js':configuratorScript+'window.UNTRUSTED=2;'}});expect(container.querySelector('iframe').getAttribute('sandbox')).toBe('');expect(container.querySelector('iframe').srcdoc).not.toContain('window.UNTRUSTED=2');bad.dispose();
 });
 it('accepts only known measurement failures with matching counts',()=>{
  const plan=checkedBehaviorPlan({version:3,calculators:0,filters:0,components:1,caseCount:4,sourceProblems:0,inconclusive:0});
  expect(plan).not.toBeNull();for(const code of ['configurator-content','configurator-initial','configurator-totals','configurator-reset']){
   const data={type:'xsus-behavior-v3',behaviorVersion:3,ready:true,caseCount:4,passed:3,failed:1,componentFailures:[code]};
   expect(checkedBehaviorMeasurement(data,plan)?.componentFailures).toEqual([code]);expect(checkedBehaviorMeasurement({...data,componentFailures:['unknown']},plan)).toBeNull();
  }
 });
});
