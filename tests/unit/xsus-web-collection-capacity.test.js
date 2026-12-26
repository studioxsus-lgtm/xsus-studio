// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountCollections,checkedCollections} from '../../assets/js/xsus-web/workspace/collections-view.mjs';
import {checkedPortal} from '../../assets/js/xsus-web/workspace/project-access-view.mjs';
const product='111111111111111111111111',order='222222222222222222222222',project='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',row='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',request='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const productSchema={version:1,title:'Products',access:'private',fields:[{key:'code',label:'Code',type:'text',required:true},{key:'stock',label:'Stock',type:'integer',required:true,min:0,max:100}],unique:['code'],limit:20};
const orderSchema={version:5,title:'Orders',access:'private',fields:[{key:'product',label:'Product',type:'reference',required:true,target:product,display:'code'},{key:'quantity',label:'Quantity',type:'integer',required:true,min:1,max:50}],unique:[],limit:20,constraints:[],uniqueGroups:[],allocations:[{via:'product',capacity:'stock',quantity:'quantity'}]};
const dates={createdAt:'2026-12-26T08:00:00Z',updatedAt:'2026-12-26T08:00:00Z'};
const response=(revision=1,status='approved',used=4)=>({version:1,revision,sourceRevision:1,publicAccess:false,collections:[{id:product,schema:productSchema,path:'index.html',active:true,records:[{id:row,status:'approved',origin:'owner',values:{code:'QA Product',stock:10},availability:{stock:{total:10,used,available:10-used}},...dates}]},{id:order,schema:orderSchema,path:'index.html',active:true,records:[{id:request,status,origin:'owner',values:{product:row,quantity:4},...dates}]}]});
const delay=()=>new Promise(r=>setTimeout(r,0));
it('validates capacity response, scope and arithmetic, rejects fake balances and invalid schema',()=>{
 const d=response();expect(checkedCollections(d,1)).toEqual(d);
 let broken=structuredClone(d);broken.collections[0].records[0].availability.stock.available=9;expect(()=>checkedCollections(broken,1)).toThrow();
 broken=structuredClone(d);broken.collections[1].schema.allocations[0].capacity='unknown';expect(()=>checkedCollections(broken,1)).toThrow();
 const p=checkedPortal({...response(),role:'employee',accessRevision:1});expect(p.collections[0].records[0].availability.stock.available).toBe(6);
 expect(checkedCollections(response(2,'cancelled',0),1).collections[1].records[0].status).toBe('cancelled')
});
it('owner sees capacity, cancels approved order, confirms release, preserves record',async()=>{
 document.body.replaceChildren();document.documentElement.lang='sq';const container=document.body;
 let data=response(),writes=[];const s={id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'<section data-xs-collection="{}"></section>'}}},app={workspace:{snapshot:()=>s,subscribe:()=>()=>{}},collections:{get:async()=>structuredClone(data),mutate:async(id,input)=>{writes.push(input);data=response(2,'cancelled',0);return {...structuredClone(data),replayed:false}}}};
 const view=mountCollections({document,container,app});await delay();const root=container.querySelector('.studio-collections');root.open=true;
 expect(root.textContent).toContain('Kapaciteti i disponueshëm: 6');expect([...root.querySelectorAll('option')].some(o=>o.textContent.includes('QA Product · Kapaciteti i disponueshëm: 6'))).toBe(true);
 const region=root.querySelector('[data-collection-id="'+order+'"]'),cancel=[...region.querySelectorAll('button')].find(x=>x.textContent==='Anulo rezervimin e kapacitetit'),del=[...region.querySelectorAll('button')].find(x=>x.textContent==='Fshi regjistrin');
 expect(del.disabled).toBe(true);const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);cancel.click();expect(writes.length).toBe(0);cancel.click();await delay();
 expect(writes[0]).toMatchObject({action:'cancel',collectionId:order,payload:{id:request,approved:true},sourceRevision:1,expectedRevision:1});
 expect(root.textContent).toContain('Kapaciteti i disponueshëm: 10');expect(root.textContent).toContain('Anuluar');confirm.mockRestore();view.dispose()
});
