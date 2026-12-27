// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {mountDomainConnections} from '../../assets/js/xsus-domain/website-connections.mjs';
import {checkedSecurityAudit,pageSecurityChecks} from '../../assets/js/xsus-domain/security-audit-contract.mjs';
const a='11111111-1111-4111-8111-111111111111',release='33333333-3333-4333-8333-333333333333',host='future-xsus-web-build-engine.onrender.com',custom='qa.example.com',tick=()=>new Promise(r=>setTimeout(r,0)),now=Date.now();
const cert={protocol:'TLSv1.3',issuer:'QA CA',validFrom:new Date(now-86400000).toISOString(),validUntil:new Date(now+86400000*90).toISOString(),expiresSoon:false};
function fixture({published=false,fail=false,forged=false,customActive=false}={}){
 document.documentElement.lang='en';document.body.innerHTML='<select id="language-select"><option>en</option><option>sq</option><option>fr</option></select><div id="container"></div>';
 const container=document.querySelector('#container'),calls=[],session={user:{id:'owner'},access_token:'test-owner-token'},auth={getSession:async()=>({data:{session}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})};
 const info=()=>({stage:customActive?'active':'unbound',revision:customActive?3:0,domain:customActive?custom:null,...(customActive?{activeUrl:'https://'+custom+'/',engineRevision:'qa',recordName:'_xsus-verification.'+custom,token:'xsus-verification='+'a'.repeat(64),expiresAt:Date.now()+10000}:{}),publication:{projectId:a,published,release:published?release:null,sourceRevision:published?1:null,verificationAvailable:published,paths:published?['index.html','offer.html']:[]}});
 const fetchImpl=async(url,o)=>{const path=new URL(url).pathname,body=o.body?JSON.parse(o.body):null;calls.push({path,body,auth:o.headers.Authorization});if(path==='/projects')return Response.json([{id:a,status:'completed',name:'QA site'}]);if(path!=='/projects/'+a+'/domain')return Response.json({error:'Not found'},{status:404});
  if(body?.action==='audit-security'){const rows=body.paths.map((path,i)=>{const checks=pageSecurityChecks.map(code=>({code,passed:!(fail&&i===1&&code==='csp')}));return {path,passed:checks.every(x=>x.passed),checks}});return Response.json({version:1,projectId:a,target:body.target,domain:forged?'evil.example':body.target==='custom'?custom:host,bindingRevision:body.expectedRevision,release:published?release:null,sourceRevision:published?1:null,scope:published?'release':'transport',total:published?2:0,passed:rows.filter(r=>r.passed).length,transport:{certificate:cert,https:true,redirect:true,hsts:true,reason:null,passed:true},rows})}
  return Response.json(info())
 };
 const view=mountDomainConnections({document,container,auth,initialProject:a,fetchImpl}),root=container.querySelector('section'),security=root.querySelector('#security-audit'),button=name=>[...security.querySelectorAll('button')].find(x=>x.textContent===name);
 return {root,security,button,calls,view,publish(){published=true}}
}
it('runs a private transport-only audit without publishing or sending user credentials to a public page',async()=>{
 const f=fixture();try{await tick();await tick();expect(f.security.hidden).toBe(false);expect(f.security.querySelector('option[value="custom"]').disabled).toBe(true);expect(f.security.querySelector('option[value="managed"]').disabled).toBe(true);
 f.button('Check SSL and security').click();await tick();await tick();expect(f.security.textContent).toContain('Transport verified; no public release checked.');expect(f.security.textContent).toContain('QA CA · TLSv1.3');expect(f.security.textContent).not.toContain('Security audit passed');
 expect(f.calls.find(c=>c.body?.action==='audit-security')).toEqual({path:'/projects/'+a+'/domain',auth:'Bearer test-owner-token',body:{action:'audit-security',target:'standard',expectedRevision:0,expectedRelease:null,paths:[]}})
 }finally{f.view.dispose()}
});
it('checks all exact published pages, shows certificate and header evidence, and revokes proof on refresh',async()=>{
 const f=fixture({published:true,customActive:true});try{await tick();await tick();const select=f.security.querySelector('select');select.value='custom';select.dispatchEvent(new Event('change'));
 f.button('Check SSL and security').click();await tick();await tick();expect(f.security.textContent).toContain('Security audit passed · 2/2');expect(f.security.textContent).toContain('11/11');
 expect(f.calls.find(c=>c.body?.action==='audit-security').body).toEqual({action:'audit-security',target:'custom',expectedRevision:3,expectedRelease:release,paths:['index.html','offer.html']});
 select.value='standard';select.dispatchEvent(new Event('change'));expect(f.security.textContent).not.toContain('Security audit passed')
 }finally{f.view.dispose()}
});
it('failed policy and forged target responses fail closed',async()=>{
 for(const mode of [{fail:true},{forged:true}]){const f=fixture({published:true,...mode});try{await tick();await tick();f.button('Check SSL and security').click();await tick();await tick();expect(f.security.textContent).toContain('Security audit incomplete');expect(f.security.textContent).not.toContain('Security audit passed');if(mode.fail)expect(f.security.textContent).toContain('Content Security Policy')}finally{f.view.dispose()}}
});
it('rejects a forged transport success or mismatched release header evidence',()=>{
 const r={version:1,projectId:a,target:'standard',domain:host,bindingRevision:0,release:null,sourceRevision:null,scope:'transport',total:0,passed:0,rows:[],transport:{certificate:null,https:true,redirect:true,hsts:true,reason:null,passed:true}};
 expect(()=>checkedSecurityAudit(r,{id:a,target:'standard',domain:host,revision:0,pub:{release:null,sourceRevision:null,verificationAvailable:false,paths:[]},paths:[]})).toThrow()
});
