// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {catalogProjection,isCatalogPage,readCatalogPreview} from '../../assets/js/xsus-web/workspace/catalog-preview.mjs';
import {mountWorkspaceView} from '../../assets/js/xsus-web/workspace/workspace-view.mjs';
const product={name:'Biçikletë urbane',description:'<img src=x onerror=alert(1)>',category:'Biçikleta',priceMinor:35000,currency:'EUR',stock:8,photoId:null,id:'secret-id',reserved:18};
const reply=(catalog=[product],sourceRevision=1)=>({publicAccess:false,sourceRevision,revision:2,features:{catalog:true},catalog,contacts:[{email:'private@example.com'}],orders:[{name:'private-order'}]});
const files={'index.html':'<html lang="sq"><main><a href="katalogu.html">Katalogu</a></main></html>','katalogu.html':'<html lang="sq"><main><section data-xs-feature="catalog"><h1>Katalogu</h1></section></main></html>','other.html':'<html><main>Other</main></html>'};
const flush=()=>new Promise(r=>setTimeout(r,0));
function fixture(get){
 document.body.innerHTML='<div id="preview"></div>';
 const container=document.querySelector('#preview'),listeners=new Set();
 let state={id:'a',revision:1,source:{revision:1,files},busy:false,dirty:false};
 const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},edit:vi.fn(),save:vi.fn()};
 const view=mountWorkspaceView({document,container,workspace,app:{operations:{get}}});
 const dialog=document.querySelector('dialog.xsus-full-preview');dialog.showModal=()=>dialog.setAttribute('open','');dialog.close=()=>dialog.removeAttribute('open');
 const page=container.querySelector('.studio-preview-toolbar select'),select=v=>{page.value=v;page.dispatchEvent(new Event('change'))};
 return {view,container,dialog,select,html:()=>container.querySelector('iframe').srcdoc,change(p){state={...state,...p};listeners.forEach(f=>f(state))},workspace};
}
describe('saved private catalogue projection',()=>{
 it('matches explicit and legacy catalogue pages, not disabled or undeclared flexible pages',()=>{
  expect(isCatalogPage('offers.html','<section data-xs-feature="catalog"></section>')).toBe(true);
  expect(isCatalogPage('katalogu.html','<body><main></main></body>')).toBe(true);
  expect(isCatalogPage('katalogu.html','<body data-xs-flex><main></main></body>')).toBe(false);
  expect(isCatalogPage('katalogu.html','<body data-xs-disabled-features="catalog"><section data-xs-feature="catalog"></section></body>')).toBe(false);
 });
 it('projects only visitor fields and rejects wrong version or public/unvalidated data',()=>{
  expect(catalogProjection(reply(),1)).toEqual([{name:product.name,description:product.description,category:product.category,currency:'EUR',priceMinor:35000,stock:8,photoId:null}]);
  expect(()=>catalogProjection(reply(),2)).toThrow();expect(()=>catalogProjection({...reply(),publicAccess:true},1)).toThrow();expect(()=>catalogProjection(reply([{...product,stock:-1}]),1)).toThrow();
 });
 it('loads before navigation, refreshes normal and full preview with real saved values, never writes source',async()=>{
  let data=reply();const get=vi.fn(async()=>data);const f=fixture(get);
  try{
   await flush();expect(f.html()).not.toContain('Biçikletë urbane');f.select('katalogu.html');
   expect(f.html()).toContain('Biçikletë urbane');expect(f.html()).toContain('350');expect(f.html()).toContain('Stoku i disponueshëm: 8');
   expect(f.html()).not.toContain('private@example.com');expect(f.html()).not.toContain('secret-id');expect(f.html()).not.toContain('<img src="x"');expect(f.html()).toContain('&lt;img src=x');
   f.container.querySelector('.studio-full-preview-button').click();expect(f.dialog.querySelector('iframe').srcdoc).toContain('350');
   data=reply([{...product,priceMinor:32000,stock:6}]);await f.view.refreshCatalog();
   expect(f.html()).toContain('320');expect(f.html()).toContain('Stoku i disponueshëm: 6');expect(f.dialog.querySelector('iframe').srcdoc).toContain('320');
   expect(f.workspace.edit).not.toHaveBeenCalled();expect(f.workspace.save).not.toHaveBeenCalled();expect(files['katalogu.html']).not.toContain('320');
  }finally{f.view.dispose()}
 });
 it('ignores a late response from a different project and removes stale records on failed refresh',async()=>{
  let resolve;const get=vi.fn(id=>id==='a'?new Promise(r=>resolve=r):Promise.resolve(reply([{...product,name:'Second only'}])));
  const f=fixture(get);try{
   f.change({id:'b'});f.select('katalogu.html');await flush();resolve(reply());await flush();expect(f.html()).toContain('Second only');expect(f.html()).not.toContain('Biçikletë urbane');
   get.mockRejectedValueOnce(Error('failed'));await f.view.refreshCatalog();expect(f.html()).not.toContain('Second only');expect(f.html()).toContain('Katalogu nuk është i disponueshëm');
  }finally{f.view.dispose()}
 });
 it('does not request unlinked private images',async()=>{
  const media={get:vi.fn()};const out=await readCatalogPreview({operations:{get:async()=>reply()},media},'a',1);
  expect(media.get).not.toHaveBeenCalled();expect(out.items[0].photo).toBeNull();expect(JSON.stringify(out)).not.toContain('secret-id');
 });
});
