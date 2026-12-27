// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {mountPublication} from '../../assets/js/xsus-web/workspace/publication-view.mjs';
const tick=()=>new Promise(r=>setTimeout(r,0));
function fixture({fail=false,deferred=false,technical=null,quality=false,reason=null,diagnostic=null,onRepair,optimization=null}={}){
 document.documentElement.lang='en';document.body.innerHTML='<div id="container"></div>';
 const container=document.querySelector('#container');let project={id:'a',revision:2,busy:false,dirty:false},state={published:false,release:null},calls=[],checksCalls=[],queued=[],localDraft=false;const listeners=new Set();
 const workspace={snapshot:()=>({...project}),subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
 const operations={get:async()=>({revision:7,sourceRevision:project.revision,features:{contact:true,booking:true,catalog:true},catalog:[{name:'Pizza'}],capacity:4})};
 const publication={preview:async(id,input)=>{calls.push(['preview',id,input]);return {projectId:id,publicAccess:false,submissionsEnabled:false,path:input.path,sourceRevision:input.sourceRevision,operationsRevision:input.operationsRevision,expectedRelease:input.expectedRelease,options:{includeCatalog:input.includeCatalog,includeOrders:input.includeOrders,indexable:input.indexable},html:`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="form-action 'none'"></head><body>Real pizza</body></html>`}},check:async(id,input)=>{checksCalls.push([id,input]);const result={projectId:id,publicAccess:false,sourceRevision:input.sourceRevision,operationsRevision:input.operationsRevision,expectedRelease:input.expectedRelease,options:{includeCatalog:input.includeCatalog,includeOrders:input.includeOrders,indexable:input.indexable},ready:!fail,pages:[{path:'index.html',ok:!fail,reason:fail?(reason??(technical?'technical_check_failed':'missing_link')):null,metadata:!fail,viewport:!fail,metadataAdjusted:false,...(technical?{technical}:{})}],issues:fail?['page_validation_failed']:[],warnings:[],features:{contact:true,booking:true,catalog:input.includeCatalog,orders:input.includeOrders},catalogItems:input.includeCatalog?1:0,catalogPhotos:0,publicHtmlBytes:fail?null:1024,...(diagnostic?{errorIntelligence:diagnostic}:{}),...(optimization?{deliveryOptimization:optimization}:{}),domain:{stage:'unbound',domain:null,activeUrl:null}};return deferred?new Promise(r=>queued.push(()=>r(result))):result},get:async id=>{calls.push(['get',id]);return {...state}},url:(id,path)=>{if(path!=='/sites/'+id+'/index.html')throw Error('Invalid public path');return 'https://example.test'+path},mutate:async(id,input)=>{calls.push([id,input]);state={published:input.action==='publish',release:'release-1',sourceRevision:project.revision,path:'/sites/'+id+'/index.html',features:{catalog:input.includeCatalog===true,orders:input.includeOrders===true},indexable:input.indexable===true,sitemapPath:input.indexable===true?'/sites/'+id+'/sitemap.xml':null};return {...state}}};
 if(quality)publication.qualityPreview=async(id,input)=>({projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:input.sourceRevision,operationsRevision:input.operationsRevision,expectedRelease:input.expectedRelease,options:{includeCatalog:input.includeCatalog,includeOrders:input.includeOrders,indexable:input.indexable},pages:input.paths.map(path=>({path,html:`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="form-action 'none'"></head><body>Real QA</body></html>`}))});
 const view=mountPublication({document,container,app:{workspace,operations,publication},hasDraft:()=>localDraft,onVisualRepair:onRepair});
 const root=container.querySelector('details'),button=label=>[...root.querySelectorAll('button')].find(x=>x.textContent===label),checks=['approve-publication','include-catalog','allow-indexing','include-orders'].map(n=>root.querySelector('input[name='+n+']'));
 const open=async()=>{root.open=true;root.dispatchEvent(new Event('toggle'));await tick();await tick()};
 const select=(index,value=true)=>{checks[index].checked=value;checks[index].dispatchEvent(new Event('change'))};
 return {view,root,calls,checksCalls,queued,button,checks,open,select,local(value){localDraft=value;view.render()},change(p){project={...project,...p};for(const fn of listeners)fn(project)},switch(){project={id:'b',revision:1,busy:false,dirty:false};state={published:false,release:null};for(const fn of listeners)fn(project)}};
}
describe('XSUS Web public publishing',()=>{
 it('requires explicit approval and saves the exact source and operational revision; verified link and unpublish',async()=>{
  const f=fixture();await f.open();expect(f.button('Publish saved version').disabled).toBe(true);
  f.select(1);await tick();expect(f.button('Publish saved version').disabled).toBe(true);f.select(0);expect(f.button('Publish saved version').disabled).toBe(false);
  f.button('Publish saved version').click();await tick();expect(f.calls.at(-1)).toEqual(['a',{action:'publish',expectedRelease:null,approved:true,includeCatalog:true,indexable:false,sourceRevision:2,operationsRevision:7}]);
  expect(f.root.querySelector('a').href).toBe('https://example.test/sites/a/index.html');expect(f.root.querySelector('a').hidden).toBe(false);
  expect(f.checks[0].checked).toBe(false);f.button('Unpublish website').click();await tick();expect(f.calls.at(-1)[1]).toEqual({action:'unpublish',expectedRelease:'release-1'});expect(f.root.querySelector('a').hidden).toBe(true);f.view.dispose()
 });
 it('blocks unsaved changes and removes publication state across project switches',async()=>{
  const f=fixture();await f.open();f.select(0);f.change({dirty:true});expect(f.button('Publish saved version').disabled).toBe(true);f.change({dirty:false});f.button('Publish saved version').click();await tick();f.switch();await tick();expect(f.root.querySelector('a').hidden).toBe(true);expect(f.checks[0].checked).toBe(false);expect(f.calls.at(-1)).toEqual(['get','b']);f.view.dispose()
 });
 it('search indexing is separate opt-in and only shows the verified scoped sitemap',async()=>{
  const f=fixture();await f.open();expect(f.checks[2].checked).toBe(false);f.select(2);await tick();expect(f.button('Publish saved version').disabled).toBe(true);f.select(0);
  f.button('Publish saved version').click();await tick();expect(f.calls.at(-1)[1].indexable).toBe(true);
  const sitemap=[...f.root.querySelectorAll('a')].find(x=>x.textContent==='Open XML sitemap');expect(sitemap.hidden).toBe(false);expect(sitemap.href).toBe('https://example.test/sites/a/sitemap.xml');
  f.button('Unpublish website').click();await tick();expect(sitemap.hidden).toBe(true);f.view.dispose()
 });
 it('uses Albanian and French and catalog opt-in remains off by default',async()=>{
  const f=fixture();await f.open();expect(f.checks[1].checked).toBe(false);document.documentElement.lang='sq';f.view.translate();expect(f.root.textContent).toContain('Publiko website-in');document.documentElement.lang='fr';f.view.translate();expect(f.root.textContent).toContain('Publier le site');f.view.dispose()
 });
});


it('requires a separate orders opt-in and disables it when catalog consent is unchecked',async()=>{
 const f=fixture();await f.open();expect(f.checks[3].disabled).toBe(true);
 f.select(1);expect(f.checks[3].disabled).toBe(false);f.select(3);f.select(1,false);expect(f.checks[3].checked).toBe(false);
 f.select(1);f.select(3);await tick();f.select(0);f.button('Publish saved version').click();await tick();
 expect(f.calls.at(-1)[1]).toMatchObject({includeCatalog:true,includeOrders:true,approved:true,indexable:false});expect(f.root.textContent).toContain('Order requests enabled (no payment)');f.view.dispose()
});

it('automatically checks the exact options and never publishes on a check. A blocked page stays blocked.',async()=>{
 const f=fixture({fail:true});await f.open();expect(f.checksCalls.length).toBeGreaterThan(0);expect(f.root.textContent).toContain('Fix the issues before publishing');expect(f.root.textContent).toContain('Missing internal page link');expect(f.checks[0].disabled).toBe(true);
 f.select(0);f.button('Publish saved version').click();await tick();expect(f.calls.some(c=>c[1]?.action==='publish')).toBe(false);f.view.dispose()
});
it('discards a stale check when options change and resets approval before rechecking',async()=>{
 const f=fixture({deferred:true});await f.open();expect(f.checks[0].disabled).toBe(true);f.select(1);expect(f.queued.length).toBeGreaterThanOrEqual(2);
 f.queued[0]();await tick();expect(f.checks[0].disabled).toBe(true);f.queued.at(-1)();await tick();expect(f.checks[0].disabled).toBe(false);f.select(0);expect(f.button('Publish saved version').disabled).toBe(false);
 f.select(2);expect(f.checks[0].checked).toBe(false);expect(f.button('Publish saved version').disabled).toBe(true);f.queued.at(-1)();await tick();expect(f.checks[0].disabled).toBe(false);expect(f.checks[0].checked).toBe(false);expect(f.checksCalls.at(-1)[1]).toMatchObject({includeCatalog:true,indexable:true,sourceRevision:2,operationsRevision:7});f.view.dispose()
});

it('locks publication on unsaved editor text even before the workspace revision changes',async()=>{const f=fixture();await f.open();f.select(0);expect(f.button('Publish saved version').disabled).toBe(false);f.local(true);expect(f.button('Publish saved version').disabled).toBe(true);expect(f.checks[0].checked).toBe(false);f.local(false);await tick();expect(f.checks[0].disabled).toBe(false);expect(f.button('Publish saved version').disabled).toBe(true);f.view.dispose()});

it('opens preview without approval and never publishes, closes on a changed source',async()=>{
 HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false};
 const f=fixture();await f.open();f.select(1);f.select(3);await tick();const b=f.button('Real publication preview');expect(b.disabled).toBe(false);expect(f.checks[0].checked).toBe(false);
 b.click();await tick();expect(document.querySelector('.xsus-publication-preview iframe')?.srcdoc).toContain('Real pizza');expect(f.calls.at(-1)).toEqual(['preview','a',{expectedRelease:null,sourceRevision:2,operationsRevision:7,includeCatalog:true,includeOrders:true,indexable:false,path:'index.html'}]);
 expect(f.calls.some(c=>c[1]?.action==='publish')).toBe(false);f.local(true);expect(document.querySelector('.xsus-publication-preview').open).toBe(false);expect(document.querySelector('.xsus-publication-preview iframe')).toBeNull();f.view.dispose()
});

it('displays verified technical metrics and blocks technical failures rather than hiding them',async()=>{
 const technical={links:5,controls:2,disabledControls:0,stylesheets:1,scripts:1,viewport:true,responsiveCss:true,issues:[],warnings:[]};
 const good=fixture({technical});await good.open();expect(good.root.textContent).toContain('Internal links checked5');expect(good.root.textContent).toContain('Responsive CSS rules1/1');good.view.dispose();
 const bad=fixture({fail:true,technical:{...technical,issues:['duplicate_id','invalid_css_structure']}});await bad.open();expect(bad.root.textContent).toContain('Duplicate or empty element ID');expect(bad.root.textContent).toContain('Unbalanced CSS structure');expect(bad.button('Publish saved version').disabled).toBe(true);bad.view.dispose();
 const forged=fixture({technical:{...technical,issues:['duplicate_id']}});await forged.open();expect(forged.root.textContent).toContain('Publication check failed');expect(forged.button('Publish saved version').disabled).toBe(true);forged.view.dispose()
});
it('production quality gate requires every browser measurement, resets on option changes, and never publishes automatically',async()=>{
 HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false};
 const f=fixture({quality:true});await f.open();expect(f.checks[0].disabled).toBe(true);
 f.button('Check all pages on 3 devices').click();await tick();
 for(const width of [390,768,1280]){
  const frame=document.querySelector('.xsus-quality-audit iframe');expect(frame?.style.width).toBe(width+'px');
  window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,origin:'null',data:{type:'xsus-layout-v1',qualityVersion:1,ready:true,width,scrollWidth:width,errors:0,images:0,brokenImages:0,pendingImages:0,fields:0,unlabelledFields:0,controls:1,smallControls:0,mainCount:1,headingCount:1}}));
  await new Promise(r=>setTimeout(r,340));
 }
 expect(f.root.textContent).toContain('Browser quality check passed');expect(f.checks[0].disabled).toBe(false);expect(f.button('Publish saved version').disabled).toBe(true);
 expect(f.calls.some(c=>c[1]?.action==='publish')).toBe(false);f.select(0);expect(f.button('Publish saved version').disabled).toBe(false);
 f.select(2);await tick();expect(f.checks[0].disabled).toBe(true);expect(f.button('Publish saved version').disabled).toBe(true);f.view.dispose()
});
it('known overflow blocks publication on the checked revision and an interrupted scan is not a pass',async()=>{
 HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false};
 const f=fixture({quality:true});await f.open();f.button('Check all pages on 3 devices').click();await tick();
 for(const width of [390,768,1280]){
  const frame=document.querySelector('.xsus-quality-audit iframe');window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,origin:'null',data:{type:'xsus-layout-v1',qualityVersion:1,ready:true,width,scrollWidth:width===390?600:width,errors:0,images:0,brokenImages:0,pendingImages:0,fields:0,unlabelledFields:0,controls:1,smallControls:0,mainCount:1,headingCount:1}}));await new Promise(r=>setTimeout(r,340));
 }
 expect(f.root.textContent).toContain('Browser quality check did not pass');expect(f.root.textContent).toContain('Horizontal overflow');expect(f.checks[0].disabled).toBe(true);
 f.select(0);expect(f.button('Publish saved version').disabled).toBe(true);
 f.button('Check all pages on 3 devices').click();await tick();document.querySelector('.xsus-quality-audit button').click();await tick();expect(f.root.textContent).toContain('Browser quality check incomplete');expect(f.button('Publish saved version').disabled).toBe(true);f.view.dispose()
});

it('renders generated program preflight defects and exact diagnosis without permitting publication',async()=>{
 const diagnostic={version:1,sourceRevision:2,method:'saved-source-and-finite-transfer-search',complete:true,findingCount:1,truncated:false,findings:[{stage:'source',path:'index.html',code:'program_transfer_markup_invalid'}]};
 let command=null;const f=fixture({fail:true,reason:'invalid_program',diagnostic,quality:true,onRepair:c=>{command=c}});await f.open();expect(f.root.textContent).toContain('Generated program source needs repair');expect(f.root.textContent).toContain('Error Intelligence');expect(f.root.textContent).toContain('program_transfer_markup_invalid');expect(f.root.textContent).not.toContain('Publication check failed');expect(f.button('Publish saved version').disabled).toBe(true);f.button('Repair and retest').click();expect(command).toBe('Check and repair website errors');expect(f.calls.some(c=>c[1]?.action==='publish')).toBe(false);f.view.dispose()
});

it('renders measured savings without changing the saved project or publishing',async()=>{
 const optimization={version:1,mode:'target-aware-runtime-delivery',sourceRevision:2,sourceChanged:false,beforeBytes:2048,afterBytes:1024,savedBytes:1024,removedScripts:1,pages:[{path:'index.html',beforeBytes:2048,afterBytes:1024,savedBytes:1024,removed:['basket']}]};
 const f=fixture({optimization});await f.open();expect(f.root.textContent).toContain('Automatic delivery optimization');expect(f.root.textContent).toContain('2048 → 1024');expect(f.root.textContent).toContain('1024 (50.00%)');expect(f.root.textContent).toContain('Saved source is unchanged');expect(f.calls.some(c=>c[1]?.action==='publish')).toBe(false);document.documentElement.lang='sq';f.view.translate();expect(f.root.textContent).toContain('Optimizimi automatik i ngarkimit');f.view.dispose()
});

it('one development cycle automatically runs server checks and browser without saving or publishing',async()=>{
 HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false};
 const f=fixture({quality:true});await f.open();const prior=f.checksCalls.length;
 f.button('Run development cycle').click();await tick();expect(f.checksCalls.length).toBe(prior+1);
 for(const width of [390,768,1280]){
  const frame=document.querySelector('.xsus-quality-audit iframe');expect(frame?.style.width).toBe(width+'px');window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,origin:'null',data:{type:'xsus-layout-v1',qualityVersion:1,ready:true,width,scrollWidth:width,errors:0,images:0,brokenImages:0,pendingImages:0,fields:0,unlabelledFields:0,controls:1,smallControls:0,mainCount:1,headingCount:1}}));await new Promise(r=>setTimeout(r,340));
 }
 expect(f.root.textContent).toContain('Development cycle passed. Review before publishing.');expect(f.checks[0].checked).toBe(false);expect(f.button('Publish saved version').disabled).toBe(true);expect(f.calls.some(c=>c[1]?.action==='publish')).toBe(false);f.view.dispose()
});
it('development cycle requests exactly one known repair but stops on unknown source defects',async()=>{
 const diagnostic={version:1,sourceRevision:2,method:'saved-source-and-finite-transfer-search',complete:true,findingCount:1,truncated:false,findings:[{stage:'source',path:'index.html',code:'program_transfer_markup_invalid'}]};
 const commands=[];const f=fixture({fail:true,reason:'invalid_program',diagnostic,quality:true,onRepair:c=>commands.push(c)});await f.open();f.button('Run development cycle').click();await tick();expect(commands).toEqual(['Check and repair website errors']);expect(f.root.textContent).toContain('known repair requested');expect(f.button('Publish saved version').disabled).toBe(true);f.view.dispose();
 const unknown=fixture({fail:true,quality:true,onRepair:c=>commands.push(c)});await unknown.open();unknown.button('Run development cycle').click();await tick();expect(commands.length).toBe(1);expect(unknown.root.textContent).toContain('Development cycle stopped.');unknown.view.dispose()
});
