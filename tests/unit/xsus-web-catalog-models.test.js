// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {catalogModels,modelCommands,modelProfile} from '../../assets/js/xsus-web/workspace/catalog-models.mjs';
import {mountWorkspaceView} from '../../assets/js/xsus-web/workspace/workspace-view.mjs';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
const catalog='<html lang="sq"><main><section data-xs-feature="catalog"><h1>Katalogu</h1></section></main></html>';
const files={'index.html':'<html lang="sq"><main><h1>CASA NOVA</h1><img alt="Qeramikë neutrale, pëlhura dhe aksesorë shtëpie"></main></html>','katalogu.html':catalog};
const reply=entries=>({publicAccess:false,sourceRevision:1,revision:0,features:{catalog:true},catalog:entries});
const product={name:'Real lamp',description:'Actual description',category:'Actual',currency:'EUR',priceMinor:5500,stock:4,id:'real'};
const tick=()=>new Promise(r=>setTimeout(r,0));
describe('catalogue model suggestions',()=>{
 it('generates six relevant localized fictional examples from source, never real inventory',()=>{
  for(const lang of ['sq','en','fr']){
   const m=catalogModels(document,files,'katalogu.html',lang);expect(m).toHaveLength(6);expect(m.every(x=>x.photo?.data.startsWith('data:image/jpeg;base64,')&&!Object.hasOwn(x,'stock')&&!Object.hasOwn(x,'id'))).toBe(true);
   const p=modelCommands(m,lang);expect(p.split('\n')).toHaveLength(6);expect(p).not.toContain('data:image');expect(p).toMatch(lang==='en'?/stock 0 units/:lang==='sq'?/stok 0 copë/:/stock 0 unités/);
  }
  expect(catalogModels(document,files,'katalogu.html','sq')[0].name).toBe('Vazo qeramike');
  expect(modelProfile(document,{'index.html':'<main>Bike shop</main>'},'products.html')).toBe('bike');
  expect(catalogModels(document,files,'tickets.html','sq')).toEqual([]);
  expect(modelProfile(document,{'index.html':'<main>Bike shop and bakery</main>'},'products.html')).toBe('generic');
 });
 it('shows models only on verified empty catalogue data, not while loading or real items exist; source is unchanged',async()=>{
  document.body.innerHTML='<div id="container"></div>';let records=reply([]);const get=vi.fn(async()=>records),use=vi.fn();
  const state={id:'a',revision:1,source:{revision:1,files},busy:false,dirty:false};
  const workspace={snapshot:()=>state,subscribe:()=>()=>{},edit:vi.fn(),save:vi.fn()};
  const view=mountWorkspaceView({document,container:document.querySelector('#container'),workspace,app:{operations:{get}},onCatalogModels:use});
  try{
   const container=document.querySelector('#container'),frame=()=>container.querySelector('iframe').srcdoc;
   view.previewPath('katalogu.html');expect(frame()).not.toContain('Vazo qeramike');await tick();
   expect(frame()).toContain('Vazo qeramike');expect(frame()).toContain('Çmim provizor');expect(frame()).toContain('Nuk përfshihen në eksport ose publikim.');expect(frame()).not.toContain('Stoku i disponueshëm:');
   expect(frame().match(/data-xs-preview-model="1"/g)).toHaveLength(6);
   const modelButton=container.querySelector('.studio-catalog-model-button');expect(modelButton.hidden).toBe(false);modelButton.click();expect(use).toHaveBeenCalledOnce();expect(use.mock.calls[0][0].prompt.split('\n')).toHaveLength(6);
   expect(files['katalogu.html']).toBe(catalog);expect(workspace.edit).not.toHaveBeenCalled();expect(workspace.save).not.toHaveBeenCalled();
   records=reply([product]);await view.refreshCatalog();expect(frame()).not.toContain('Vazo qeramike');expect(frame()).toContain('Real lamp');expect(modelButton.hidden).toBe(true);
   get.mockRejectedValueOnce(Error('unavailable'));await view.refreshCatalog();expect(frame()).not.toContain('Vazo qeramike');expect(modelButton.hidden).toBe(true);
  }finally{view.dispose()}
 });
 it('never injects models into proposal, visual editor or ordinary source previews without a verified catalogue projection',()=>{
  const container=document.createElement('div');const view=createBrowserPreview({document,container,files,initialPage:'katalogu.html'});
  expect(container.querySelector('iframe').srcdoc).not.toContain('data-xs-preview-model');view.dispose();
 });
});
