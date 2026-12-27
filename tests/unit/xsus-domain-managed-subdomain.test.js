// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {mountDomainConnections} from '../../assets/js/xsus-domain/website-connections.mjs';
import {checkedManagedSubdomain,suggestSubdomainLabel,validSubdomainLabel,managedBase} from '../../assets/js/xsus-domain/managed-subdomain-contract.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',release='33333333-3333-4333-8333-333333333333',tick=()=>new Promise(r=>setTimeout(r,0)),label='atelier-qa',hostname=label+'.'+managedBase;
const initial=()=>({version:1,base:managedBase,stage:'unbound',revision:0,label:null,domain:null,activeUrl:null,verifiedAt:null,hostingReason:null});
function fixture({published=false,failCheck=false}={}){
 document.documentElement.lang='en';document.body.innerHTML='<select id="language-select"><option>en</option><option>sq</option><option>fr</option></select><div id="container"></div>';
 const container=document.querySelector('#container'),calls=[],session={user:{id:'owner'},access_token:'test-owner-token'},rows={[a]:initial(),[b]:initial()};let ready=false;
 const auth={getSession:async()=>({data:{session}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})};
 const info=id=>({stage:'unbound',revision:0,domain:null,managedSubdomain:rows[id],publication:{projectId:id,published:id===a&&published,release:id===a&&published?release:null,sourceRevision:id===a&&published?1:null,verificationAvailable:id===a&&published,paths:id===a&&published?['index.html','offer.html']:[]}});
 const fetchImpl=async(url,o)=>{const path=new URL(url).pathname,body=o.body?JSON.parse(o.body):null;calls.push({path,body,auth:o.headers.Authorization});if(path==='/projects')return Response.json([{id:a,status:'completed',name:'Atelier QA'},{id:b,status:'completed',name:'Other project'}]);const id=path.split('/')[2],m=rows[id];if(!m)return Response.json({error:'Not found'},{status:404});
  if(body?.action==='reserve-subdomain'){if(body.label==='admin')return Response.json({error:'Invalid subdomain label'},{status:400});if(body.label==='unavailable')return Response.json({error:'Subdomain already reserved'},{status:409});rows[id]={...m,stage:'reserved',revision:m.revision+1,label:body.label,domain:body.label+'.'+managedBase}}
  if(body?.action==='activate-subdomain')rows[id]={...m,stage:ready?'active':'reserved',revision:m.revision+1,hostingReason:ready?null:'dns_unresolved',activeUrl:ready?'https://'+m.domain+'/':null,verifiedAt:ready?Date.now():null};
  if(body?.action==='release-subdomain')rows[id]={...initial(),revision:m.revision+1};
  if(body?.action==='verify-subdomain-release')return Response.json({version:1,projectId:id,domain:m.domain,domainRevision:m.revision,release,sourceRevision:1,total:2,passed:failCheck?1:2,rows:body.paths.map((path,i)=>({path,passed:!(failCheck&&i===1),...(failCheck&&i===1?{reason:'release-mismatch'}:{})}))});
  return Response.json(info(id))
 };
 const view=mountDomainConnections({document,container,auth,fetchImpl,initialProject:a}),root=container.querySelector('section'),button=k=>[...root.querySelectorAll('button')].find(x=>x.textContent===k),link=k=>[...root.querySelectorAll('a')].find(x=>x.textContent===k),input=root.querySelector('input[placeholder="my-website"]');
 return {view,root,calls,button,link,input,fill(v){input.value=v;input.dispatchEvent(new Event('input'))},ready(){ready=true},publish(){published=true},withdraw(){published=false}}
}
it('reserves the exact owner project, refuses unready DNS, exposes no public URL until activation and publication, verifies all pages and releases',async()=>{
 const f=fixture();try{await tick();await tick();expect(f.input.value).toBe(label);expect(f.link('Open managed subdomain').hidden).toBe(true);
 f.button('Reserve subdomain').click();await tick();expect(f.calls.at(-1)).toMatchObject({path:'/projects/'+a+'/domain',auth:'Bearer test-owner-token',body:{action:'reserve-subdomain',expectedRevision:0,label}});
 expect(f.root.textContent).toContain('Subdomain reserved; hosting verification pending');expect(f.link('Open managed subdomain').hidden).toBe(true);
 f.button('Verify and activate subdomain').click();await tick();expect(f.calls.at(-1).body).toEqual({action:'activate-subdomain',expectedRevision:1,approved:true});expect(f.root.textContent).toContain('Hosting route or HTTPS is not ready.');expect(f.link('Open managed subdomain').hidden).toBe(true);
 f.ready();f.button('Verify and activate subdomain').click();await tick();expect(f.root.textContent).toContain('Subdomain hosting verified');expect(f.link('Open managed subdomain').hidden).toBe(true);
 f.publish();f.button('Refresh').click();await tick();await tick();expect(f.link('Open managed subdomain').href).toBe('https://'+hostname+'/');expect(f.link('Open managed subdomain').hidden).toBe(false);
 f.button('Verify public pages on this subdomain').click();await tick();await tick();expect(f.root.textContent).toContain('Subdomain release verified · 2/2');
 const call=f.calls.find(c=>c.body?.action==='verify-subdomain-release');expect(call.body).toEqual({action:'verify-subdomain-release',expectedRevision:3,expectedRelease:release,paths:['index.html','offer.html']});
 f.withdraw();f.button('Refresh').click();await tick();await tick();expect(f.link('Open managed subdomain').hidden).toBe(true);expect(f.root.textContent).not.toContain('Subdomain release verified');
 f.button('Release subdomain').click();await tick();expect(f.root.textContent).toContain('Subdomain released.');expect(f.root.textContent).toContain('No managed subdomain reserved')
 }finally{f.view.dispose()}
});
it('shows collision and reserved name errors, then keeps unready and failed checks from showing success',async()=>{
 const f=fixture({published:true,failCheck:true});try{await tick();await tick();f.fill('admin');f.button('Reserve subdomain').click();await tick();expect(f.root.textContent).toContain('Invalid or reserved subdomain name.');f.fill('unavailable');f.button('Reserve subdomain').click();await tick();expect(f.root.textContent).toContain('Subdomain already reserved');f.fill(label);f.button('Reserve subdomain').click();await tick();f.ready();f.button('Verify and activate subdomain').click();await tick();f.button('Verify public pages on this subdomain').click();await tick();await tick();expect(f.root.textContent).toContain('Subdomain release verification incomplete · 1/2');expect(f.root.textContent).not.toContain('Subdomain release verified');
 const project=f.root.querySelector('select');project.value=b;project.dispatchEvent(new Event('change'));await tick();expect(f.root.textContent).not.toContain(hostname);expect(f.link('Open managed subdomain').hidden).toBe(true)
 }finally{f.view.dispose()}
});
it('rejects forged managed links and suggests normalized names without allowing host/path injection',()=>{
 expect(suggestSubdomainLabel('Atelier Éléonore – Bruxelles')).toBe('atelier-eleonore-bruxelles');expect(validSubdomainLabel('https://bad.example')).toBe(false);
 expect(()=>checkedManagedSubdomain({...initial(),stage:'active',label,domain:hostname,activeUrl:'https://evil.example/'})).toThrow();
 expect(()=>checkedManagedSubdomain({...initial(),base:'evil.example'})).toThrow();
});
