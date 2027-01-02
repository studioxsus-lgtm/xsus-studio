// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {catalogModels,sectorModelProfile} from '../../assets/js/xsus-web/workspace/catalog-models.mjs';
import {readCatalogPreview,appendCatalogPreview} from '../../assets/js/xsus-web/workspace/catalog-preview.mjs';
import {validCoverImage} from '../../assets/js/xsus-web/workspace/embedded-image.mjs';
import {mountWorkspaceView} from '../../assets/js/xsus-web/workspace/workspace-view.mjs';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
const cases=[
 ['sq','Udhëtimi yt i radhës fillon këtu','ofertat.html','travel','Pushime në bregdet','për person'],
 ['en','Your next journey starts here','destinations.html','travel','Coastal escape','per person'],
 ['fr','Votre prochain voyage commence ici','offres.html','travel','Escapade en bord de mer','par personne'],
 ['sq','HOTEL LUMINA','dhomat.html','hotel','Dhomë teke','për natë'],
 ['en','LUMINA HOTEL','rooms.html','hotel','Single room','per night'],
 ['fr','Hôtel LUMINA','chambres.html','hotel','Chambre simple','par nuit'],
 ['sq','Restorant MIRA','menuja.html','food','Picë me perime',''],
 ['en','MIRA restaurant','menu.html','food','Vegetable pizza',''],
 ['fr','Restaurant MIRA','carte.html','food','Pizza aux légumes','']
];
function source(lang,home,path,extra=''){return {'index.html':'<html lang="'+lang+'"><main><h1>Ordinary title</h1><section><h2>Brand</h2><p>'+home+'</p></section></main></html>',[path]:'<html lang="'+lang+'"><main><h1>Page</h1>'+extra+'</main></html>'}}
const result={publicAccess:false,sourceRevision:1,revision:0,features:{catalog:false},catalog:[]};
describe('sector-aware private model atlas',()=>{
 for(const [lang,home,path,kind,first,unit] of cases)it(kind+' '+lang+' renders six priced labeled photos only in saved private preview',async()=>{
  const files=source(lang,home,path);const models=catalogModels(document,files,path,lang,{sectorOnly:true});
  expect(sectorModelProfile(document,files,path)).toBe(kind);expect(models).toHaveLength(6);expect(models[0].name).toBe(first);expect(new Set(models.map(x=>x.photo.data)).size).toBe(6);
  expect(models.every(x=>validCoverImage(x.photo.data)&&x.priceMinor>0&&!('stock'in x)&&!('id'in x))).toBe(true);
  if(unit)expect(models[0].unit).toBe(unit);
  const c=document.createElement('div'),view=createBrowserPreview({document,container:c,files,initialPage:path});
  const html=()=>c.querySelector('iframe').srcdoc;
  expect(html()).not.toContain('data-xs-preview-model="1"');
  view.setCatalogPreview(await readCatalogPreview({operations:{get:async()=>result}},'a',1,{allowSector:true}));
  expect(html()).toContain(first);expect(html().match(/data-xs-preview-model="1"/g)).toHaveLength(6);if(unit)expect(html()).toContain(unit);
  expect(files[path]).not.toContain(first);view.setCatalogPreview({status:'error'});expect(html()).not.toContain(first);view.dispose();
 });
 it('provides actual photos for every shop sector and all three languages',()=>{
  for(const [name,profile] of [['Fashion boutique','fashion'],['Electronics shop','tech'],['Bakery','bakery'],['Restaurant','food']])for(const lang of ['en','sq','fr']){
   const m=catalogModels(document,source(lang,name,'catalog.html'),'catalog.html',lang);
   expect(m).toHaveLength(6);expect(m.every(x=>validCoverImage(x.photo.data))).toBe(true);
  }
 });
 it('rejects source prices, unrelated/ambiguous sectors and non-owner or stale responses',async()=>{
  expect(sectorModelProfile(document,source('sq','HOTEL','dhomat.html','<p>100 EUR</p>'),'dhomat.html')).toBeNull();
  expect(sectorModelProfile(document,source('en','Hotel and restaurant','rooms.html'),'rooms.html')).toBeNull();
  expect(sectorModelProfile(document,source('en','Museum','offers.html'),'offers.html')).toBeNull();
  for(const reply of [{...result,publicAccess:true},{...result,sourceRevision:2},{...result,catalog:[{}]}])await expect(readCatalogPreview({operations:{get:async()=>reply}},'a',1,{allowSector:true})).rejects.toThrow();
 });
 it('loads real current owner data for sector page, supports fullscreen and never offers product creation for rooms',async()=>{
  const files=source('sq','HOTEL LUMINA','dhomat.html');document.body.innerHTML='<div id="mount"></div>';
  const state={id:'a',revision:1,source:{revision:1,files},busy:false,dirty:false};
  const get=vi.fn(async()=>result),save=vi.fn(),edit=vi.fn();
  const view=mountWorkspaceView({document,container:document.querySelector('#mount'),workspace:{snapshot:()=>state,subscribe:()=>()=>{},save,edit},app:{operations:{get}},onCatalogModels:vi.fn()});
  try {view.previewPath('dhomat.html');await new Promise(r=>setTimeout(r,0));
   expect(document.querySelector('#mount iframe').srcdoc).toContain('Dhomë teke');
   expect(document.querySelector('.studio-catalog-model-button').hidden).toBe(true);
   const dialog=document.querySelector('dialog.xsus-full-preview');dialog.showModal=()=>dialog.setAttribute('open','');dialog.close=()=>dialog.removeAttribute('open');
   document.querySelector('.studio-full-preview-button').click();expect(dialog.querySelector('iframe').srcdoc).toContain('Dhomë teke');
   expect(save).not.toHaveBeenCalled();expect(edit).not.toHaveBeenCalled();get.mockRejectedValueOnce(Error('failed'));await view.refreshCatalog();expect(dialog.querySelector('iframe').srcdoc).not.toContain('Dhomë teke');
  }finally{view.dispose()}
 });
});
