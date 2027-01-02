// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {mountWorkspaceView} from '../../assets/js/xsus-web/workspace/workspace-view.mjs';
import images from '../../assets/js/xsus-web/workspace/model-images-fashion.mjs';
const catalog='<html lang="sq"><header><nav><a href="index.html">Kreu</a></nav></header><main><h1>Katalogu</h1><section data-xs-feature="catalog"><h2>Produktet</h2></section></main></html>';
const files={'index.html':'<html lang="sq"><main><h1>Home</h1><a href="catalog.html">Katalogu</a></main></html>','catalog.html':catalog};
const items=[{name:'Bluzë',description:'Pambuku <script>bad</script>',category:'Veshje',priceMinor:2290,currency:'EUR',stock:6,photo:{data:images[0],alt:'Foto produkti',width:320,height:320}},{name:'Këpucë',description:'Këpucë sportive',category:'Veshje',priceMinor:5500,currency:'EUR',stock:3,photo:null}];
const ready={status:'ready',items,photoError:false,catalogEnabled:true};
const parse=f=>new DOMParser().parseFromString(f.srcdoc,'text/html');
function sender(frame){const nonce=()=>/nonce="([^"]+)"/.exec(frame.srcdoc)[1];return (id,channel=nonce(),origin='null')=>window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,origin,data:{type:'xsus-preview-navigate-v1',channel,id}}))}
describe('private individual product preview',()=>{
 it('navigates to the actual selected product via a trusted opaque route, then returns to catalog',()=>{
  document.body.innerHTML='<main></main>';const host=document.querySelector('main'),nav=[];
  const view=createBrowserPreview({document,container:host,files,initialPage:'catalog.html',catalogPreview:ready,linkNavigation:true,onNavigate:p=>nav.push(p)});
  try{const iframe=host.querySelector('iframe'),send=sender(iframe),links=parse(iframe).querySelectorAll('a.xsus-product-detail-link'),old=/nonce="([^"]+)"/.exec(iframe.srcdoc)[1];
   expect(links).toHaveLength(2);expect(links[0].hasAttribute('href')).toBe(false);expect(links[0].textContent).toBe('Shiko produktin');
   send(Number(links[0].dataset.xsPreviewNav),'wrong');expect(parse(iframe).querySelector('[data-xs-preview-product-detail]')).toBeNull();
   send(Number(links[0].dataset.xsPreviewNav));expect(view.currentProductIndex()).toBe(0);
   let doc=parse(iframe),detail=doc.querySelector('[data-xs-preview-product-detail]');expect(detail.querySelector('h1').textContent).toBe('Bluzë');expect(detail.textContent).toContain('Pambuku <script>bad</script>');expect(detail.querySelector('script')).toBeNull();
   expect(detail.textContent).toMatch(/22[.,]90/);expect(detail.textContent).toContain('Stoku i disponueshëm: 6');expect(detail.querySelector('img').src).toBe(images[0]);expect(detail.textContent).not.toContain('Këpucë');expect(detail.querySelector('form')).toBeNull();
   expect(iframe.srcdoc).toContain("form-action 'none'");view.resize('mobile');expect(view.currentProductIndex()).toBe(0);doc=parse(iframe);
   send(Number(doc.querySelector('.xsus-product-back').dataset.xsPreviewNav),old);expect(view.currentProductIndex()).toBe(0);
   send(Number(doc.querySelector('.xsus-product-back').dataset.xsPreviewNav));expect(view.currentProductIndex()).toBeNull();expect(parse(iframe).querySelectorAll('.xsus-catalog-card')).toHaveLength(2);
   expect(files['catalog.html']).toBe(catalog);
  }finally{view.dispose()}
 });
 it('does not inject detail navigation without verified owner data or in the visual editor',()=>{
  document.body.innerHTML='<main></main>';const host=document.querySelector('main');
  for(const opts of [{catalogPreview:null,linkNavigation:true,onNavigate(){}},{catalogPreview:{status:'error'},linkNavigation:true,onNavigate(){}},{catalogPreview:ready,onSelect(){},linkNavigation:true,onNavigate(){}}]){
   const view=createBrowserPreview({document,container:host,files,initialPage:'catalog.html',...opts});expect(parse(host.querySelector('iframe')).querySelector('.xsus-product-detail-link')).toBeNull();view.dispose();
  }
 });
 it('refresh clears the selected index before rendering newer or changed records',()=>{
  document.body.innerHTML='<main></main>';const host=document.querySelector('main');
  const view=createBrowserPreview({document,container:host,files,initialPage:'catalog.html',initialProduct:1,catalogPreview:ready,linkNavigation:true,onNavigate(){}});
  try{const f=host.querySelector('iframe');expect(parse(f).querySelector('[data-xs-preview-product-detail] h1').textContent).toBe('Këpucë');view.setCatalogPreview({...ready,items:[items[0]]});expect(view.currentProductIndex()).toBeNull();expect(parse(f).querySelectorAll('.xsus-catalog-card')).toHaveLength(1);expect(parse(f).querySelector('[data-xs-preview-product-detail]')).toBeNull()}finally{view.dispose()}
 });
 it('full screen preserves the currently viewed real product and never changes the source',async()=>{
  document.body.innerHTML='<main></main>';const host=document.querySelector('main');
  const state={id:'a',revision:1,source:{revision:1,files},busy:false,dirty:false};
  const get=async()=>({publicAccess:false,sourceRevision:1,revision:0,features:{catalog:true},catalog:items.map(({photo,...p})=>p)});
  const view=mountWorkspaceView({document,container:host,workspace:{snapshot:()=>state,subscribe:()=>()=>{}},app:{operations:{get}}});
  try{view.previewPath('catalog.html');await new Promise(r=>setTimeout(r,0));const frame=host.querySelector('iframe'),link=parse(frame).querySelector('.xsus-product-detail-link');sender(frame)(Number(link.dataset.xsPreviewNav));
   const dialog=document.querySelector('dialog.xsus-full-preview');dialog.showModal=()=>dialog.setAttribute('open','');dialog.close=()=>dialog.removeAttribute('open');
   host.querySelector('.studio-full-preview-button').click();expect(parse(dialog.querySelector('iframe')).querySelector('[data-xs-preview-product-detail] h1').textContent).toBe('Bluzë');expect(files['catalog.html']).toBe(catalog)
  }finally{view.dispose()}
 });
});
