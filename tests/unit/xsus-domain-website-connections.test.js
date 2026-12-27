// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountDomainConnections,mountDomainConnectionPanel} from '../../assets/js/xsus-domain/website-connections.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',host='qa.example.com',token='xsus-verification='+'a'.repeat(64),tick=()=>new Promise(r=>setTimeout(r,0));
function fixture(initialProject=a,{published=true,failRoute=false,stale=false}={}){
 document.documentElement.lang='en';document.body.innerHTML='<select id="language-select"><option>en</option><option>sq</option></select><div id="container"></div>';
 const container=document.querySelector('#container'),calls=[],session={user:{id:'owner'},access_token:'test-owner-token'};let state={stage:'unbound',revision:0,domain:null},identityListener;const release='33333333-3333-4333-8333-333333333333',pub=id=>({projectId:id,published:id===a&&published,release:id===a&&published?release:null,sourceRevision:id===a&&published?1:null,verificationAvailable:id===a&&published,paths:id===a&&published?['index.html','offer.html']:[]});
 const auth={getSession:async()=>({data:{session}}),onAuthStateChange:fn=>{identityListener=fn;return{data:{subscription:{unsubscribe(){}}}}}};
 const fetchImpl=async(url,o)=>{const path=new URL(url).pathname;calls.push({path,auth:o.headers.Authorization,body:o.body?JSON.parse(o.body):null});if(path==='/projects')return Response.json([{id:a,status:'completed',name:'QA site'},{id:b,status:'completed',name:'Other site'}]);if(path==='/projects/'+b+'/domain')return Response.json({stage:'unbound',revision:0,publication:pub(b)});if(path!=='/projects/'+a+'/domain')return Response.json({error:'Not found'},{status:404});if(o.method==='POST'){const input=JSON.parse(o.body);if(input.action==='begin')state={stage:'pending_dns',revision:1,domain:host,recordName:'_xsus-verification.'+host,token,expiresAt:Date.now()+900000,dnsTarget:'future-xsus-web-build-engine.onrender.com',apexAddress:'216.24.57.1',engineRevision:'domain-core'};if(input.action==='verify')state={...state,stage:'verified',revision:2};if(input.action==='activate')state={...state,stage:'active',revision:3,activeUrl:'https://'+host+'/'};if(input.action==='disconnect')state={stage:'unbound',revision:0};if(input.action==='verify-release')return Response.json({version:1,projectId:a,domain:host,domainRevision:state.revision,release:stale?'44444444-4444-4444-8444-444444444444':release,sourceRevision:1,total:2,passed:failRoute?1:2,rows:input.paths.map((path,i)=>({path,passed:!(failRoute&&i===1),...(failRoute&&i===1?{reason:'release-mismatch'}:{})}))});}return Response.json({...state,publication:pub(a)})};
 const view=mountDomainConnections({document,container,auth,fetchImpl,initialProject});
 const root=container.querySelector('section'),button=label=>[...root.querySelectorAll('button')].find(x=>x.textContent===label),fill=(i,v)=>{i.value=v;i.dispatchEvent(new Event('input'))};
 return {root,view,calls,button,fill,identityListener,publish(){published=true}};
}
describe('XSUS Domain website connection',()=>{
 it('selects the exact authorized website, sends owner-authenticated TXT request, verifies and requires explicit hosting approval',async()=>{
  const f=fixture();await tick();await tick();expect(f.root.querySelector('select').value).toBe(a);
  const domain=f.root.querySelector('input:not([readonly]):not([type=checkbox])');f.fill(domain,host);f.button('Create TXT verification').click();await tick();
  expect(f.calls.at(-1)).toEqual({path:'/projects/'+a+'/domain',auth:'Bearer test-owner-token',body:{action:'begin',expectedRevision:0,domain:host}});
  expect(f.root.querySelectorAll('input[readonly]')[0].value).toBe('_xsus-verification.'+host);
  f.button('Verify domain ownership').click();await tick();expect(f.root.textContent).toContain('DNS ownership verified');
  expect(f.button('Verify HTTPS and connect').disabled).toBe(true);const approve=f.root.querySelector('input[type=checkbox]');approve.checked=true;approve.dispatchEvent(new Event('change'));
  f.button('Verify HTTPS and connect').click();await tick();expect(f.calls.at(-1).body).toEqual({action:'activate',expectedRevision:2,approved:true});const active=[...f.root.querySelectorAll('a')].find(x=>x.textContent==='Open connected website');expect(active.href).toBe('https://'+host+'/');
  f.button('Disconnect domain').click();await tick();expect(active.hidden).toBe(true);f.view.dispose()
 });
 it('never sends unowned query IDs and clears challenge on project switch',async()=>{
  const f=fixture('33333333-3333-4333-8333-333333333333');await tick();await tick();expect(f.calls.every(c=>!c.path.includes('33333333'))).toBe(true);expect(f.root.querySelector('select').value).toBe('');expect(f.root.textContent).toContain('Linked project unavailable');const selected=f.root.querySelector('select');selected.value=a;selected.dispatchEvent(new Event('change'));await tick();
  f.fill(f.root.querySelector('input:not([readonly]):not([type=checkbox])'),host);f.button('Create TXT verification').click();await tick();const project=f.root.querySelector('select');project.value=b;project.dispatchEvent(new Event('change'));await tick();expect(f.root.querySelectorAll('input[readonly]')[0].value).toBe('');expect(f.calls.at(-1).path).toBe('/projects/'+b+'/domain');f.view.dispose()
 });
});

describe('XSUS Domain secondary website panel',()=>{
 const source=readFileSync('domain.html','utf8');
 function panelFixture(path='/domain.html'){
  const page=new DOMParser().parseFromString(source,'text/html');
  document.body.innerHTML=page.body.innerHTML;
  history.replaceState(null,'',path);
  return {panel:document.querySelector('#website-connection-panel'),calls:[]};
 }
 it('places a closed panel below search, results, generator and valuation',()=>{
  const {panel,calls}=panelFixture();
  mountDomainConnectionPanel({document,mount:o=>calls.push(o)});
  expect(panel.open).toBe(false);expect(calls).toHaveLength(0);
  for(const id of ['search-section','results-section','gen-keyword','val-domain']){
   expect(document.getElementById(id).compareDocumentPosition(panel)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  expect(panel.querySelector('summary').textContent).toBe('Website connections');
  panel.open=true;panel.dispatchEvent(new Event('toggle'));expect(calls).toHaveLength(1);
  panel.open=false;panel.dispatchEvent(new Event('toggle'));panel.open=true;panel.dispatchEvent(new Event('toggle'));expect(calls).toHaveLength(1);
 });
 it('automatically expands an XSUS Web project deep link and preserves its selected ID',()=>{
  const {panel,calls}=panelFixture('/domain.html?project='+a+'#connect-website');
  mountDomainConnectionPanel({document,mount:o=>calls.push(o)});
  expect(panel.open).toBe(true);expect(calls).toHaveLength(1);expect(calls[0].initialProject).toBe(a);
 });
 it('opens an explicit section link without a project and never forwards an invalid ID',()=>{
  const {panel,calls}=panelFixture('/domain.html?project=bad#connect-website');
  mountDomainConnectionPanel({document,mount:o=>calls.push(o)});
  expect(panel.open).toBe(true);expect(calls[0].initialProject).toBeNull();
 });
});

it('only exposes published links and verifies the exact active hostname release, then removes previous proof on disconnect',async()=>{
 const f=fixture(a,{published:false});await tick();await tick();
 f.fill(f.root.querySelector('input:not([readonly]):not([type=checkbox])'),host);f.button('Create TXT verification').click();await tick();
 f.button('Verify domain ownership').click();await tick();const approve=f.root.querySelector('input[type=checkbox]');approve.checked=true;approve.dispatchEvent(new Event('change'));
 f.button('Verify HTTPS and connect').click();await tick();
 const active=[...f.root.querySelectorAll('a')].find(x=>x.textContent==='Open connected website');expect(active.hidden).toBe(true);
 expect(f.root.textContent).toContain('Saved project is private.');expect(f.button('Verify public pages on this domain').hidden).toBe(true);
 const open=[...f.root.querySelectorAll('a')].find(x=>x.textContent==='Open this project in XSUS Web');expect(open.getAttribute('href')).toBe('web.html?project='+a+'#xsus-ai-workspace');
 f.publish();f.button('Refresh').click();await tick();await tick();expect(active.hidden).toBe(false);expect(f.button('Verify public pages on this domain').disabled).toBe(false);
 f.button('Verify public pages on this domain').click();await tick();await tick();expect(f.root.textContent).toContain('Domain release verified · 2/2');
 const call=f.calls.find(c=>c.body?.action==='verify-release');expect(call.body).toEqual({action:'verify-release',expectedRevision:3,expectedRelease:'33333333-3333-4333-8333-333333333333',paths:['index.html','offer.html']});
 f.button('Disconnect domain').click();await tick();expect(active.hidden).toBe(true);expect(f.root.textContent).not.toContain('Domain release verified');f.view.dispose()
});
it('does not report success for mismatched release headers or a forged response',async()=>{
 for(const mode of [{failRoute:true},{stale:true}]){
  const f=fixture(a,mode);await tick();await tick();f.fill(f.root.querySelector('input:not([readonly]):not([type=checkbox])'),host);f.button('Create TXT verification').click();await tick();f.button('Verify domain ownership').click();await tick();const approve=f.root.querySelector('input[type=checkbox]');approve.checked=true;approve.dispatchEvent(new Event('change'));f.button('Verify HTTPS and connect').click();await tick();f.button('Verify public pages on this domain').click();await tick();await tick();
  expect(f.root.textContent).not.toContain('Domain release verified');expect(f.root.textContent).toContain('Domain release verification incomplete');f.view.dispose()
 }
});
