// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {studioText} from '../../assets/js/xsus-web/workspace/studio-language.mjs';
const request={name:'QA',prompt:'Build a site',language:'en'};
const fixtures=[[429,'Registry capacity exceeded'],[429,'Attempt history capacity exceeded'],[429,'Generation capacity exceeded'],[429,'Rate limit exceeded'],[503,'Service capacity exceeded'],[507,'Insufficient disk space'],[504,'Generation timeout']];
describe('XSUS generation stability',()=>{
 for(const [status,code] of fixtures)it('preserves verified API error '+code,async()=>{
  let calls=0;const id='11111111-1111-4111-8111-111111111111';const client=createWebClient({baseUrl:'https://example.test',getToken:async()=> 'token',fetchImpl:async()=>{calls++;return Response.json({error:code},{status,headers:{'X-Request-ID':id}})}});
  await expect(client.generate(request)).rejects.toMatchObject({status,code,requestId:id});expect(calls).toBe(1);
 });
 it('does not trust arbitrary server error text or auto-replay a mutation',async()=>{
  let calls=0;const c=createWebClient({baseUrl:'https://example.test',getToken:async()=> 'token',fetchImpl:async()=>{calls++;return Response.json({error:'<script>private data</script>'},{status:429})}});
  try{await c.generate(request)}catch(e){expect(e.code).toBeUndefined();expect(e.message).toBe('Website request failed')}expect(calls).toBe(1);
 });
 it('shows localized capacity message and retains prompt for manual retry',async()=>{
  document.body.innerHTML='<section id="xsus-ai-workspace"></section>';document.documentElement.lang='sq';const container=document.querySelector('section');
  let state={id:null,source:null,busy:false,dirty:false},calls=0;
  const app={workspace:{snapshot:()=>state,subscribe:()=>()=>{}},list:async()=>[],generate:async()=>{calls++;throw Object.assign(Error('Website request failed'),{status:429,code:'Registry capacity exceeded'})}};
  const v=mountUnifiedView({document,container,app}),prompt=container.querySelector('textarea');prompt.value='Krijo website për fotografinë';container.querySelector('[data-copy=Generate]').click();await new Promise(r=>setTimeout(r,0));
  expect(container.textContent).toContain('Është arritur kufiri i projekteve.');expect(prompt.value).toBe('Krijo website për fotografinë');expect(calls).toBe(1);expect(state.id).toBeNull();v.dispose();
  document.documentElement.lang='fr';expect(studioText(document,'Request limit reached. Wait one minute and try again.')).toContain('Attendez une minute');
 });
});
