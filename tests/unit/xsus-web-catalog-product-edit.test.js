// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {isProductEditCommand,parseProductEdit,productSnapshot,planProductEdit,productPayload,verifyProductResult} from '../../assets/js/xsus-web/workspace/catalog-product-edit.mjs';
import {mountPromptPhoto} from '../../assets/js/xsus-web/workspace/prompt-photo-view.mjs';
import homeImages from '../../assets/js/xsus-web/workspace/model-images-fashion.mjs';
const DATA=homeImages[0];
const ID='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',PID='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',OTHER='cccccccc-cccc-4ccc-8ccc-cccccccccccc',PHOTO='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const product={id:PID,name:'Biçikletë urbane',description:'Original',category:'Biçikleta',priceMinor:35000,currency:'EUR',stock:8,photoId:null};
const other={...product,id:OTHER,name:'Helmetë',priceMinor:4500};
const data=()=>({publicAccess:false,sourceRevision:1,revision:0,features:{catalog:true},catalog:[product,other].map(r=>({...r})),inventory:{products:[{id:PID,available:8,reserved:2},{id:OTHER,available:8,reserved:0}]}});
const prompt='Ndrysho produktin "Biçikletë urbane": përshkrim "Model qyteti, i lehtë", çmim 320,50 EUR, stok 6 copë, foto.';
const q='Vendose këtë foto te produkti "Biçikletë urbane".';
const change='Ndrysho përshkrimin e produktit "Biçikletë urbane" në "I ri".';
const wait=()=>new Promise(r=>setTimeout(r,0));
describe('exact catalogue product intent',()=>{
 it('supports attached images, descriptions and multiple explicit fields in SQ/EN/FR',()=>{
  expect(parseProductEdit(q,true)).toEqual({name:product.name,photo:true,changes:{}});
  expect(parseProductEdit('Place this photo on product "City bicycle".',true).photo).toBe(true);
  expect(parseProductEdit('Place cette photo sur le produit "Vélo urbain".',true).name).toBe('Vélo urbain');
  expect(parseProductEdit(change,false).changes).toEqual({description:'I ri'});
  expect(parseProductEdit('Change description of product "City bicycle" to "New copy".',false).changes.description).toBe('New copy');
  expect(parseProductEdit('Modifie la description du produit "Vélo urbain" à "Nouveau".',false).changes.description).toBe('Nouveau');
  expect(parseProductEdit(prompt,true)).toEqual({name:product.name,photo:true,changes:{description:'Model qyteti, i lehtë',priceMinor:32050,currency:'EUR',stock:6}});
  expect(parseProductEdit('Update product "Bike": price 99 USD, stock 2 units.',false).changes).toEqual({priceMinor:9900,currency:'USD',stock:2});
  expect(parseProductEdit('Modifie le produit "Vélo" : description "Nouveau", prix 99,50 EUR, stock 5 unités.',false).changes).toEqual({description:'Nouveau',priceMinor:9950,currency:'EUR',stock:5});
 });
 it('rejects ambiguity, incomplete photo, conflicting fields and mixed operations',()=>{
  for(const s of ['Ndrysho produktin "Biçikletë urbane": çmim 100 EUR, çmim 200 EUR.', 'Ndrysho produktin "Biçikletë urbane": çmim -5 EUR.', 'Ndrysho produktin "Biçikletë urbane": stok 1000001 copë.', 'Ndrysho produktin "Biçikletë urbane": çmim 100 EUR, fshi porositë.', 'Ndrysho produktin "Biçikletë urbane": foto.'])expect(()=>parseProductEdit(s,false)).toThrow();
  expect(()=>parseProductEdit(q,false)).toThrow('productAttach');expect(()=>parseProductEdit(change,true)).toThrow('productClarify');
  expect(isProductEditCommand(q)).toBe(true);expect(isProductEditCommand(change)).toBe(true);expect(isProductEditCommand('Vendose këtë foto në faqen "Kreu".')).toBe(false);expect(isProductEditCommand('Change description of entry "Maps" in list "Museum" to "New".')).toBe(false);expect(isProductEditCommand('Ndrysho çmimin e "Bike" në 10 EUR.')).toBe(false);
 });
 it('uses exact uniquely matched saved records and preserves unrelated fields',()=>{
  const snap=productSnapshot(data(),1),plan=planProductEdit(snap,parseProductEdit(prompt,true));
  expect(productPayload(plan,PHOTO)).toEqual({...product,description:'Model qyteti, i lehtë',priceMinor:32050,stock:6,photoId:PHOTO});
  expect(()=>planProductEdit(snap,{name:'not found',photo:false,changes:{stock:5}})).toThrow('productMissing');
  expect(()=>planProductEdit({...snap,rows:[...snap.rows,{...snap.rows[0],id:OTHER}]},parseProductEdit(q,true))).toThrow('productMissing');
  expect(()=>planProductEdit(snap,{name:product.name,photo:false,changes:{stock:1000000}})).toThrow('productClarify');
  expect(()=>productSnapshot({...data(),publicAccess:true},1)).toThrow();expect(()=>productSnapshot(data(),2)).toThrow();
  const result={revision:1,rows:[{...productPayload(plan,PHOTO),reserved:2},snap.rows[1]]};expect(verifyProductResult(snap,result,productPayload(plan,PHOTO))).toBe(true);
  expect(()=>verifyProductResult(snap,{...result,rows:[result.rows[0],{...result.rows[1],stock:3}]},productPayload(plan,PHOTO))).toThrow();
 });
});
describe('product approval in primary AI field',()=>{
 function fixture(){
  document.documentElement.lang='sq';document.body.innerHTML='<main><textarea></textarea></main>';
  const files={'index.html':'<html><main>Home</main></html>','catalog.html':'<html><main><section data-xs-feature="catalog">Products</section></main></html>','design.css':'body{}'};
  let state={id:ID,revision:1,source:{revision:1,files},busy:false,dirty:false};
  const listeners=new Set(),workspace={snapshot:()=>state,replaceAndSave:vi.fn(),subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
  let saved=data(),library={projectId:ID,revision:0,items:[],publicAccess:false};
  const app={workspace,operations:{get:vi.fn(async()=>structuredClone(saved)),mutate:vi.fn(async(id,input)=>{expect(id).toBe(ID);expect(input.expectedRevision).toBe(saved.revision);expect(input.sourceRevision).toBe(1);const payload=input.payload;expect(input.action).toBe('catalog.update');saved={...saved,revision:saved.revision+1,catalog:saved.catalog.map(r=>r.id===payload.id?payload:r),inventory:{products:saved.inventory.products.map(b=>b.id===payload.id?{...b,available:payload.stock}:b)}};return structuredClone(saved)})},media:{get:vi.fn(async()=>structuredClone(library)),mutate:vi.fn(async(id,input)=>{expect(id).toBe(ID);library={...library,revision:library.revision+1,items:[{id:PHOTO,data:input.data,alt:input.alt,width:320,height:320,sha256:'a'.repeat(64),createdAt:1700000000000}]};return structuredClone(library)})}};
  const field=document.querySelector('textarea'),applied=vi.fn(),ui=mountPromptPhoto({document,container:document.querySelector('main'),prompt:field,app,encode:async()=>DATA,onApplied:applied});
  const box=document.querySelector('.studio-prompt-photo'),file=box.querySelector('input[type=file]'),btn=k=>box.querySelector('button[data-photo-copy="'+k+'"]');
  async function attach(){Object.defineProperty(file,'files',{value:[new File(['test'],'bike.jpg',{type:'image/jpeg'})],configurable:true});file.dispatchEvent(new Event('change'));await wait();expect(ui.hasAttachment()).toBe(true)}
  return {app,ui,field,box,btn,attach,applied,saved:()=>saved,library:()=>library,change(fn){saved=fn(saved)},switch(){state={...state,id:OTHER};listeners.forEach(f=>f())}}
 }
 it('shows old/new product and image, saves only after approval and does not change source',async()=>{
  const f=fixture();try{await f.attach();f.field.value=prompt;await f.ui.propose();expect(f.box.querySelector('.studio-photo-review').hidden).toBe(false);expect(f.box.textContent).toContain('350.00 EUR → 320.50 EUR');expect(f.box.textContent).toContain('8 → 6');expect(f.box.querySelector('.studio-product-review-fields img').src).toBe(DATA);expect(f.app.media.mutate).not.toHaveBeenCalled();expect(f.app.operations.mutate).not.toHaveBeenCalled();
   f.btn('productApprove').click();await wait();await wait();expect(f.saved().catalog[0]).toMatchObject({photoId:PHOTO,priceMinor:32050,stock:6,description:'Model qyteti, i lehtë'});expect(f.saved().catalog[1]).toEqual(other);expect(f.app.workspace.replaceAndSave).not.toHaveBeenCalled();expect(f.applied).toHaveBeenCalledWith('catalog.html',prompt,ID,'product');expect(f.box.textContent).toContain('Produkti u ruajt në server');
  }finally{f.ui.dispose()}
 });
 it('also updates description without any attachment or media upload',async()=>{
  const f=fixture();try{f.field.value=change;await f.ui.propose();expect(f.box.textContent).toContain('Original → I ri');f.btn('productApprove').click();await wait();await wait();expect(f.saved().catalog[0]).toMatchObject({description:'I ri',priceMinor:35000,stock:8,photoId:null});expect(f.app.media.mutate).not.toHaveBeenCalled();}finally{f.ui.dispose()}
 });
 it('never applies stale proposals or uploads after changed business data',async()=>{
  const f=fixture();try{await f.attach();f.field.value=q;await f.ui.propose();f.change(d=>({...d,revision:1}));f.btn('productApprove').click();await wait();await wait();expect(f.app.operations.mutate).not.toHaveBeenCalled();expect(f.app.media.mutate).not.toHaveBeenCalled();await f.ui.propose();f.switch();expect(f.ui.hasAttachment()).toBe(false);expect(f.box.querySelector('.studio-photo-review').hidden).toBe(true);}finally{f.ui.dispose()}
 });
});
