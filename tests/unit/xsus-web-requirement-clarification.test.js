// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
const delay=()=>new Promise(r=>setTimeout(r,0));
const error=()=>Object.assign(new Error('Clarification required'),{code:'Clarification required',status:422,questions:['Kërkove dhe përjashtove rezervimet. A duhen aktivizuar?']});
describe('XSUS requirement clarification',()=>{
 it('passes validated real API questions on 422 and rejects malformed response',async()=>{
  let body;const client=createWebClient({baseUrl:'https://example.test',getToken:async()=> 'token',fetchImpl:async(_,init)=>{body=JSON.parse(init.body);return new Response(JSON.stringify({error:'Clarification required',questions:['Which pages?']}),{status:422,headers:{'Content-Type':'application/json'}})}});
  await expect(client.generate({name:'QA',prompt:'Build a site',language:'en'})).rejects.toMatchObject({status:422,code:'Clarification required',questions:['Which pages?']});expect(body.prompt).toBe('Build a site');
  const malformed=createWebClient({baseUrl:'https://example.test',getToken:async()=> 'token',fetchImpl:async()=>new Response(JSON.stringify({error:'Clarification required',questions:[{}]}),{status:422,headers:{'Content-Type':'application/json'}})});
  try{await malformed.generate({name:'QA',prompt:'Build a site'})}catch(e){expect(e.questions).toBeUndefined();expect(e.code).toBeUndefined()}
 });
 it('keeps entered prompt and displays question without creating new project, then allows a corrected request',async()=>{
  document.body.innerHTML='<section id="xsus-ai-workspace"></section>';document.documentElement.lang='sq';
  const container=document.querySelector('#xsus-ai-workspace');let state={id:null,source:null,busy:false,dirty:false},calls=[],listeners=new Set();
  const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
  let first=true;
  const app={workspace,list:async()=>[],generate:async input=>{calls.push(input);if(first){first=false;throw error()}state={id:'fixed',source:{revision:1,files:{'index.html':'<html><title>Kreu</title><body>Draft</body></html>','design.css':'body{color:black}'}},busy:false,dirty:false};listeners.forEach(fn=>fn(state));return {id:'fixed'}}};
  const v=mountUnifiedView({document,container,app}),prompt=container.querySelector('textarea'),button=container.querySelector('[data-copy=Generate]');
  prompt.value='Shto rezervime. Mos shto rezervime.';button.click();await delay();
  const panel=container.querySelector('.studio-clarification');expect(panel.hidden).toBe(false);expect(panel.textContent).toContain('Nevojitet sqarim');expect(panel.textContent).toContain('A duhen aktivizuar?');expect(prompt.value).toBe('Shto rezervime. Mos shto rezervime.');expect(state.id).toBeNull();
  prompt.value='Shto rezervime me konfirmim nga pronari.';button.click();await delay();
  expect(panel.hidden).toBe(true);expect(state.id).toBe('fixed');expect(calls).toHaveLength(2);v.dispose();
 });
});
it('forwards a clean repair check from the real API client instead of an unsupported change',async()=>{
 const client=createWebClient({baseUrl:'https://example.test',getToken:async()=> 'token',fetchImpl:async()=>new Response(JSON.stringify({error:'No repair needed'}),{status:422,headers:{'Content-Type':'application/json'}})});
 await expect(client.proposeVersion('11111111-1111-4111-8111-111111111111',{name:'QA',prompt:'Check and repair website errors',files:{'index.html':'<html></html>'},expectedRevision:1,language:'en'})).rejects.toMatchObject({status:422,code:'No repair needed'});
});
