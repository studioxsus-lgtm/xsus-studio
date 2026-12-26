// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountProjectAccess,checkedAccess,checkedPortal} from '../../assets/js/xsus-web/workspace/project-access-view.mjs';
const project='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',account='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',other='cccccccc-cccc-4ccc-8ccc-cccccccccccc',table='0123456789abcdef01234567',rowId='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const schema={version:1,title:'Requests',access:'private',fields:[{key:'name',label:'Name',type:'text',required:true}],unique:[],limit:20};
const row={id:rowId,values:{name:'Alice'},origin:'member',status:'pending',createdAt:'2026-12-25T18:00:00Z',updatedAt:'2026-12-25T18:00:00Z'};
const admin=(revision=0,members=[])=>({version:1,role:'administrator',revision,sourceRevision:1,members,collections:[{id:table,title:'Requests',employee:true,client:true,dependencies:[]}]});
const portal=(role='client',revision=0,records=[])=>({version:1,role,revision,sourceRevision:1,accessRevision:1,collections:[{id:table,schema,path:'index.html',active:true,records}]});
const delay=()=>new Promise(r=>setTimeout(r,0));
const button=(root,text)=>[...root.querySelectorAll('button')].find(x=>x.textContent===text);
it('owner confirms explicit account and table access; revoke, source change clear state',async()=>{
 document.body.replaceChildren();document.documentElement.lang='en';const container=document.body;
 let s={id:project,revision:1,dirty:false,busy:false},listeners=[],data=admin(),writes=[];
 const app={workspace:{snapshot:()=>s,subscribe:fn=>{listeners.push(fn);return ()=>{listeners=listeners.filter(f=>f!==fn)}}},access:{get:async()=>structuredClone(data),mutate:async(id,input)=>{writes.push({id,input});data=admin(data.revision+1,input.action==='grant'?[{accountId:other,role:input.role,collectionIds:input.collectionIds,sourceRevision:1}]:[]);return structuredClone(data)}}};
 const view=mountProjectAccess({document,container,app,accountId:account});const root=container.querySelector('.studio-project-access');root.open=true;
 button(root,'Manage access for open project').click();await delay();
 const user=[...root.querySelectorAll('label')].find(x=>x.textContent.includes('Account ID to authorize')).querySelector('input');user.value=other;user.dispatchEvent(new Event('input'));
 const checks=root.querySelectorAll('input[type=checkbox]');checks[0].click();button(root,'Grant / update access').click();expect(writes).toHaveLength(0);checks[1].click();button(root,'Grant / update access').click();await delay();
 expect(writes[0]).toMatchObject({id:project,input:{action:'grant',accountId:other,role:'employee',collectionIds:[table],expectedRevision:0,sourceRevision:1,approved:true}});expect(root.textContent).toContain(other);
 const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);button(root,'Revoke access').click();await delay();expect(writes[1].input).toMatchObject({action:'revoke',accountId:other,expectedRevision:1});expect(root.textContent).toContain('No authorizations yet');confirm.mockRestore();
 s={...s,revision:2};listeners.forEach(f=>f());expect(root.textContent).not.toContain('Grant / update access');view.dispose();expect(root.isConnected).toBe(false)
});
it('client portal sends scoped record and never shows staff actions; revocation clears old data',async()=>{
 document.body.replaceChildren();document.documentElement.lang='en';let data=portal(),writes=[],revoked=false;
 const app={workspace:{snapshot:()=>({}),subscribe:()=>()=>{}},access:{portal:async()=>{if(revoked)throw Object.assign(Error('Not found'),{status:404});return structuredClone(data)},submit:async(id,input)=>{writes.push({id,input});data=portal('client',1,[row]);return structuredClone(data)}}};
 const view=mountProjectAccess({document,container:document.body,app,accountId:account});const root=document.querySelector('.studio-project-access');root.open=true;
 const projectInput=[...root.querySelectorAll('label')].find(l=>l.textContent==='Project ID').querySelector('input');projectInput.value=project;button(root,'Open authorized data portal').click();await delay();
 root.querySelector('[name=name]').value='Alice';root.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await delay();
 expect(writes[0]).toMatchObject({id:project,input:{action:'create',collectionId:table,expectedRevision:0,sourceRevision:1,accessRevision:1,payload:{values:{name:'Alice'}}}});expect(root.textContent).toContain('Alice');expect(button(root,'Approve')).toBeUndefined();expect(button(root,'Edit record')).toBeUndefined();
 revoked=true;button(root,'Refresh portal').click();await delay();expect(root.textContent).not.toContain('Alice');expect(root.textContent).toContain('Access unavailable');view.dispose()
});
it('rejects forged roles and leaking actor fields',()=>{
 expect(()=>checkedAccess({...admin(),role:'employee'})).toThrow();
 expect(()=>checkedPortal({...portal(),role:'administrator'})).toThrow();
 expect(()=>checkedPortal(portal('client',1,[{...row,actor:other}]))).toThrow();
 expect(()=>checkedPortal(portal('client',1,[{...row,origin:'owner'}]))).toThrow();
 expect(checkedPortal(portal('employee',1,[row])).collections[0].records).toHaveLength(1)
});
it('employee portal reviews pending rows but cannot delete or grant',async()=>{
 document.body.replaceChildren();document.documentElement.lang='sq';let data=portal('employee',1,[row]),writes=[];
 const app={workspace:{snapshot:()=>({}),subscribe:()=>()=>{}},access:{portal:async()=>structuredClone(data),submit:async(id,input)=>{writes.push({id,input});data=portal('employee',data.revision+1,[{...row,status:'approved'}]);return structuredClone(data)}}};
 const view=mountProjectAccess({document,container:document.body,app,accountId:account});const root=document.querySelector('.studio-project-access');root.open=true;
 const projectInput=[...root.querySelectorAll('label')].find(l=>l.textContent==='ID e projektit').querySelector('input');projectInput.value=project;button(root,'Hap portalin e autorizuar').click();await delay();
 expect(root.textContent).toContain('Punonjës');expect(button(root,'Fshi')).toBeUndefined();expect(button(root,'Jep / përditëso aksesin')).toBeUndefined();
 button(root,'Mirato').click();await delay();expect(writes[0].input).toMatchObject({action:'review',payload:{id:rowId,status:'approved'},expectedRevision:1,accessRevision:1});expect(root.textContent).toContain('Miratuar');expect(button(root,'Mirato')).toBeUndefined();view.dispose()
});
