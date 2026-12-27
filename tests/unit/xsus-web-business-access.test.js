// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountBusinessAccess,checkBusinessAccess,checkBusinessPortal} from '../../assets/js/xsus-web/workspace/business-access-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const id='11111111-1111-4111-8111-111111111111',staff='22222222-2222-4222-8222-222222222222',mid='33333333-3333-4333-8333-333333333333',today='2026-12-27',expiresOn='2027-01-26';
const state=()=>({version:1,projectId:id,role:'administrator',publicAccess:false,sourceRevision:1,revision:0,today,eligible:['messages','bookings','fulfillment','inventory'],members:[],audit:[],omitted:0,staffAudit:{version:1,entries:[],omitted:0}});
const portal=()=>({version:1,projectId:id,role:'employee',publicAccess:false,sourceRevision:1,revision:5,accessRevision:1,expiresOn,scopes:['messages'],messages:[{id:mid,name:'QA Customer',email:'qa@example.invalid',message:'PRIVATE QA',status:'unread'}]});
const tick=()=>new Promise(r=>setTimeout(r,0)),wait=async()=>{await tick();await tick()};
it('validates exact scope projection and rejects disguised admin or extra financial details',()=>{
 expect(checkBusinessAccess(state(),id)).toEqual(state());expect(checkBusinessPortal(portal(),id)).toEqual(portal());
 for(const mutate of [d=>d.billing={},d=>d.messages=null,d=>d.scopes.push('finance'),d=>d.messages[0].priceMinor=100,d=>d.role='administrator',d=>d.publicAccess=true,d=>d.projectId=staff,d=>d.messages[0].id='invalid']){const d=portal();mutate(d);expect(()=>checkBusinessPortal(d,id)).toThrow()}
 const bad=state();bad.members=[{accountId:staff,scopes:['messages'],sourceRevision:1,expiresOn,active:false}];expect(()=>checkBusinessAccess(bad,id)).toThrow();
});
it('grants only selected capabilities after explicit approval, revokes, localizes and clears safely',async()=>{
 document.documentElement.lang='en';document.body.innerHTML='<main></main>';let server=state(),snapshot={id,revision:1,busy:false,dirty:false};let subscriber;
 const app={workspace:{snapshot:()=>snapshot,subscribe(fn){subscriber=fn;return()=>{}}},businessAccess:{get:vi.fn(async()=>structuredClone(server)),mutate:vi.fn(async(_,p)=>{server.revision++;const m={accountId:p.accountId,scopes:['messages'],sourceRevision:1,expiresOn,active:true};server.members=p.action==='grant'?[m]:[];server.audit.push({accountId:p.accountId,scopes:['messages'],sourceRevision:1,expiresOn,action:p.action,at:'2026-12-27T09:00:00.000Z',revision:server.revision});return structuredClone(server)})}};
 const root=document.querySelector('main'),v=mountBusinessAccess({document,container:root,app}),button=key=>[...root.querySelectorAll('button')].find(x=>x.textContent===key);
 button('Manage staff for open project').click();await wait();
 const form=root.querySelector('form[data-business-grant]');form.elements.accountId.value=staff;form.elements.expiresOn.value=expiresOn;form.querySelector('[value=messages]').checked=true;
 form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(app.businessAccess.mutate).not.toHaveBeenCalled();
 form.elements.approved.checked=true;form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await wait();
 expect(app.businessAccess.mutate).toHaveBeenLastCalledWith(id,{action:'grant',accountId:staff,scopes:['messages'],expiresOn,expectedRevision:0,sourceRevision:1,approved:true});expect(root.textContent).toContain(staff);
 const old=window.confirm;window.confirm=()=>true;try{button('Revoke staff access').click();await wait();expect(app.businessAccess.mutate).toHaveBeenLastCalledWith(id,{action:'revoke',accountId:staff,sourceRevision:1,expectedRevision:1,approved:true})}finally{window.confirm=old}
 document.documentElement.lang='sq';await tick();expect(root.textContent).toContain('Aksesi i stafit të biznesit');document.documentElement.lang='fr';await tick();expect(root.textContent).toContain('Accès du personnel');
 snapshot={...snapshot,revision:2};subscriber();expect(root.querySelector('[data-business-grant]')).toBeNull();v.dispose();expect(root.textContent).toBe('');
});
it('uses a scoped member portal, never displays finance or unauthorized controls, and removes stale records after denial',async()=>{
 document.documentElement.lang='en';document.body.innerHTML='<main></main>';const root=document.querySelector('main');let result=portal(),fail=false;
 const app={workspace:{snapshot:()=>({}),subscribe:()=>()=>{}},businessAccess:{portal:vi.fn(async()=>{if(fail)throw Object.assign(Error(),{status:404});return result}),submit:vi.fn(async(id,input)=>({...result,revision:6,messages:[{...result.messages[0],status:'read'}]}))}};
 const v=mountBusinessAccess({document,container:root,app}),button=key=>[...root.querySelectorAll('button')].find(x=>x.textContent===key);
 root.querySelector('input').value=id;button('Open staff portal').click();await wait();expect(root.textContent).toContain('PRIVATE QA');expect(button('Receive stock')).toBeUndefined();expect(button('Fulfill')).toBeUndefined();button('Mark read').click();await wait();expect(app.businessAccess.submit).toHaveBeenCalledWith(id,{action:'contact.read',payload:{id:mid},sourceRevision:1,accessRevision:1,expectedRevision:5,requestId:expect.any(String)});expect(button('Mark read')).toBeUndefined();
 fail=true;button('Refresh').click();await wait();expect(root.textContent).not.toContain('PRIVATE QA');expect(root.textContent).toContain('Access unavailable');v.dispose()
});
it('uses authenticated no-store business endpoints rather than owner operations',async()=>{
 const fetchImpl=vi.fn(async()=>new Response('{}',{headers:{'content-type':'application/json'}})),client=createWebClient({baseUrl:'https://example.invalid/',getToken:async()=> 'QA-token',fetchImpl});await client.getBusinessAccess(id);await client.getBusinessPortal(id);await client.mutateBusinessPortal(id,{action:'contact.read'});await client.mutateBusinessAccess(id,{action:'revoke'});
 expect(fetchImpl.mock.calls.map(([url,opts])=>[url.pathname,opts.method,opts.headers.Authorization,opts.cache])).toEqual([['/projects/'+id+'/business-access','GET','Bearer QA-token','no-store'],['/projects/'+id+'/business-portal','GET','Bearer QA-token','no-store'],['/projects/'+id+'/business-portal','POST','Bearer QA-token','no-store'],['/projects/'+id+'/business-access','POST','Bearer QA-token','no-store']]);
});
