// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {placeMedia,removeMediaPlacement,placedGalleryPhotos,hasLogo,checkMediaResponse} from '../../assets/js/xsus-web/workspace/media-source.mjs';
import {mountMediaLibrary} from '../../assets/js/xsus-web/workspace/media-library-view.mjs';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const first='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDEoop0ssk8zzTSNJLIxZ3c5ZieSST1NeufFn//2Q==';
const second='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDvqKKV3aR2d2LMxySTkk18Ie+f/9k=';
const project='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',firstId='11111111-1111-4111-8111-111111111111',secondId='22222222-2222-4222-8222-222222222222';
const photo=(id,data,alt='QA photo')=>({id,data,alt,width:16,height:16,sha256:'a'.repeat(64),createdAt:1700000000000});
const a=photo(firstId,first,'QA one & detail'),b=photo(secondId,second,'QA two');
const page=(title,body='QA information')=>'<html lang="sq"><head><title>'+title+'</title></head><body><header><strong>QA hotel</strong><nav><a href="index.html">Kreu</a><a href="gallery.html">Galeria</a></nav></header><main><h1>'+title+'</h1><section><h2>'+title+'</h2><p>'+body+'</p></section></main><footer><p>QA hotel</p></footer></body></html>';
const files={'index.html':page('Kreu'),'gallery.html':page('Galeria'),'design.css':'body{color:black}'};
const tick=()=>new Promise(r=>setTimeout(r,0));
describe('media library source placements',()=>{
 it('inserts multiple real pictures and removes exactly one without changing other pages',()=>{
  let next=placeMedia(files,{placement:'gallery',path:'gallery.html',item:a});
  next=placeMedia(next,{placement:'gallery',path:'gallery.html',item:b});
  expect(next['gallery.html']).toContain(first);expect(next['gallery.html']).toContain(second);expect(next['gallery.html'].match(/src="xs-gallery.js"/g)).toHaveLength(1);expect(next['xs-gallery.js']).toContain('ArrowLeft');expect(next['design.css']).toContain('XSUS full image viewer');
  expect(next['gallery.html']).toContain('QA one &amp; detail');expect(next['index.html']).toBe(files['index.html']);
  expect(placedGalleryPhotos(next,'gallery.html')).toEqual([{id:firstId,alt:a.alt},{id:secondId,alt:b.alt}]);
  expect(()=>placeMedia(next,{placement:'gallery',path:'gallery.html',item:a})).toThrow('already placed');
  const removed=removeMediaPlacement(next,{placement:'gallery',path:'gallery.html',id:firstId});
  expect(removed['gallery.html']).not.toContain(first);expect(removed['gallery.html']).toContain(second);
  const empty=removeMediaPlacement(removed,{placement:'gallery',path:'gallery.html',id:secondId});
  expect(empty['gallery.html']).toBe(files['gallery.html']);expect(empty['xs-gallery.js']).toBeUndefined();
 });
 it('sets one site logo on every page, replaces it without duplicates, preserves brand and removes it',()=>{
  const next=placeMedia(files,{placement:'logo',item:a});expect(hasLogo(next)).toBe(true);
  for(const path of ['index.html','gallery.html']){expect(next[path]).toContain('<strong>QA hotel</strong><img class="xs-site-logo"');expect(next[path]).toContain(first)}
  const changed=placeMedia(next,{placement:'logo',item:b});for(const path of ['index.html','gallery.html']){expect(changed[path]).not.toContain(first);expect(changed[path].match(/class="xs-site-logo"/g)).toHaveLength(1)}
  const removed=removeMediaPlacement(changed,{placement:'logo'});expect(hasLogo(removed)).toBe(false);expect(removed['index.html']).toBe(files['index.html']);expect(removed['gallery.html']).toBe(files['gallery.html']);
 });
 it('reuses the existing cover editor and preserves private text/other pages',()=>{
  const next=placeMedia(files,{placement:'cover',path:'index.html',item:a});
  expect(next['index.html']).toContain('xs-owner-cover');expect(next['gallery.html']).toBe(files['gallery.html']);
  expect(removeMediaPlacement(next,{placement:'cover',path:'index.html'})['index.html']).toBe(files['index.html']);
 });
 it('checks size, unsafe source, invalid image and foreign media response',()=>{
  expect(()=>placeMedia(files,{placement:'gallery',path:'index.html',item:{...a,data:'https://example.test/x.jpg'}})).toThrow();
  expect(()=>placeMedia({...files,'index.html':page('Kreu','x'.repeat(249500))},{placement:'gallery',path:'index.html',item:a})).toThrow('Media page size exceeded');
  expect(()=>placeMedia({...files,'gallery.html':'<p>Custom</p>'},{placement:'logo',item:a})).toThrow();
  expect(()=>checkMediaResponse({projectId:'other',revision:0,items:[],publicAccess:false},project)).toThrow();
  expect(()=>checkMediaResponse({projectId:project,revision:0,items:[{...a,data:'data:image/svg+xml;base64,abc'}],publicAccess:false},project)).toThrow();
 });
 it('safe preview actually contains embedded raster images, not unused items',()=>{
  document.body.innerHTML='<div id="preview"></div>';
  const used=placeMedia(files,{placement:'gallery',path:'gallery.html',item:a});
  const v=createBrowserPreview({document,container:document.querySelector('#preview'),files:used});v.select('gallery.html');
  const frame=document.querySelector('iframe');expect(frame.srcdoc).toContain(first);expect(frame.srcdoc).not.toContain(second);expect(frame.getAttribute('sandbox')).toBe('');v.dispose();
 });
});
describe('authenticated media UI',()=>{
 it('uses project-scoped authenticated endpoints',async()=>{
  const calls=[];const client=createWebClient({baseUrl:'https://engine.example.test',getToken:async()=> 'token',fetchImpl:async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify({}),{headers:{'Content-Type':'application/json'}})}});
  await client.getMedia(project);await client.mutateMedia(project,{action:'upload',expectedRevision:0,data:first,alt:'QA'});
  expect(calls.map(c=>c.url.pathname)).toEqual(['/projects/'+project+'/media','/projects/'+project+'/media']);expect(calls[1].options.headers.Authorization).toBe('Bearer token');expect(JSON.parse(calls[1].options.body).data).toBe(first);
 });
 it('uploads privately, then places and saves, deletes library copy without removing website copy, and removes placement separately',async()=>{
  document.documentElement.lang='en';document.body.innerHTML='<section id="host"><div class="xsus-web-workspace"></div></section>';const host=document.querySelector('#host');
  let saved=structuredClone(files),rev=1,writes=0,library={projectId:project,revision:0,items:[],publicAccess:false};
  const workspace=createWorkspaceController({versions:{list:async()=>({revision:rev,versions:[{revision:rev}]}),get:async()=>({revision:rev,files:structuredClone(saved)}),save:async(_,next,expected)=>{expect(expected).toBe(rev);saved=structuredClone(next);writes++;return {revision:++rev}}},propose:async()=>{throw Error('Unexpected')}});
  const app={workspace,media:{get:async id=>{expect(id).toBe(project);return structuredClone(library)},mutate:async(id,input)=>{expect(id).toBe(project);expect(input.expectedRevision).toBe(library.revision);library={...library,revision:library.revision+1,items:input.action==='upload'?[photo(firstId,input.data,input.alt)]:[]};return structuredClone(library)}}};
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
  const ui=mountMediaLibrary({document,container:host,app,encode:async()=>first});const root=host.querySelector('.studio-media-library');
  const button=text=>[...root.querySelectorAll('button')].find(x=>x.textContent===text);
  expect(root.hidden).toBe(true);
  await workspace.open(project);root.open=true;root.dispatchEvent(new Event('toggle'));await tick();await tick();
  expect(root.hidden).toBe(false);expect(button('Save to library').disabled).toBe(true);
  const file=root.querySelector('input[type=file]'),alt=root.querySelector('input:not([type=file])');
  Object.defineProperty(file,'files',{value:[new File(['test'],'qa.jpg',{type:'image/jpeg'})],configurable:true});alt.value='QA upload';alt.dispatchEvent(new Event('input'));
  expect(button('Save to library').disabled).toBe(false);button('Save to library').click();await tick();await tick();
  expect(writes).toBe(0);expect(root.querySelector('.studio-media-thumb img').src).toBe(first);
  // A repeated attempt with identical image bytes selects the same record.
  Object.defineProperty(file,'files',{value:[new File(['test'],'qa.jpg',{type:'image/jpeg'})],configurable:true});alt.value='QA duplicate';alt.dispatchEvent(new Event('input'));
  button('Save to library').click();await tick();await tick();
  expect(library.revision).toBe(1);expect(library.items).toHaveLength(1);expect(library.items[0].alt).toBe('QA upload');expect(root.textContent).toContain('The existing image is selected.');
  expect(button('Place selected image and save').disabled).toBe(false);
  const selects=root.querySelectorAll('select');selects[1].value='gallery.html';selects[1].dispatchEvent(new Event('change'));
  button('Place selected image and save').click();await tick();await tick();
  expect(writes).toBe(1);expect(saved['gallery.html']).toContain(first);expect(saved['index.html']).not.toContain(first);
  button('Delete from library').click();await tick();await tick();
  expect(confirm).toHaveBeenCalled();expect(library.items).toHaveLength(0);expect(saved['gallery.html']).toContain(first);expect(writes).toBe(1);
  expect(button('Remove placed image').disabled).toBe(false);button('Remove placed image').click();await tick();await tick();
  expect(writes).toBe(2);expect(saved['gallery.html']).not.toContain(first);
  document.documentElement.lang='sq';ui.translate();expect(root.querySelector('summary').textContent).toBe('Biblioteka e imazheve');
  ui.dispose();confirm.mockRestore();
 });
});
it('places photos inside the structured brief gallery and restores its empty state; cover uses the cinematic art region',()=>{
 const source='<html lang="en"><main><h1>Culture</h1><section id="hero"><h2>Our culture</h2><div class="xs-brief-art" aria-hidden="true"><span></span><span></span><span></span></div></section><section id="gallery" class="xs-brief-section xs-brief-gallery" aria-labelledby="section-5" data-section-kind="features"><h2 id="section-5">Gallery</h2><p class="xs-brief-gallery-empty">No approved photos</p><div class="xs-library-grid"></div></section><section id="contact"><p>Contact</p></section></main></html>';
 const original={'index.html':source,'design.css':'.xs-brief-art .xs-owner-cover img{width:100%}'};
 const added=placeMedia(original,{placement:'gallery',path:'index.html',item:a});expect(added['index.html']).toMatch(/id="gallery"[\s\S]*QA one &amp; detail[\s\S]*<section id="contact"/);
 expect(placedGalleryPhotos(added,'index.html')).toEqual([{id:firstId,alt:a.alt}]);expect(removeMediaPlacement(added,{placement:'gallery',path:'index.html',id:firstId})['index.html']).toBe(source);
 const cover=placeMedia(original,{placement:'cover',path:'index.html',item:b});expect(cover['index.html']).toMatch(/class="xs-brief-art"><span><\/span><span><\/span><span><\/span><figure class="xs-owner-cover">/);
 expect(removeMediaPlacement(cover,{placement:'cover',path:'index.html'})['index.html']).toBe(source)
});

it('previews generated media without saving, then saves only the chosen candidate and places a logo on all pages',async()=>{
 document.documentElement.lang='sq';document.body.innerHTML='<section id="host"><div class="xsus-web-workspace"></div></section>';const host=document.querySelector('#host');
 let saved=structuredClone(files),rev=1,writes=0,library={projectId:project,revision:0,items:[],publicAccess:false},uploads=0;
 const workspace=createWorkspaceController({versions:{list:async()=>({revision:rev,versions:[{revision:rev}]}),get:async()=>({revision:rev,files:structuredClone(saved)}),save:async(_,next,expected)=>{expect(expected).toBe(rev);saved=structuredClone(next);writes++;return {revision:++rev}}},propose:async()=>{throw Error('Unexpected')}});
 const logoClient={generate:vi.fn()},generateLogo=vi.fn(async()=>[{data:first,alt:'Logo e gjeneruar nga XSUS Logo',kind:'logo'},{data:second,alt:'Logo e gjeneruar nga XSUS Logo',kind:'logo'},{data:first,alt:'Logo e gjeneruar nga XSUS Logo',kind:'logo'}]);
 const app={workspace,media:{get:async id=>{expect(id).toBe(project);return structuredClone(library)},mutate:async(id,input)=>{expect(id).toBe(project);expect(input.expectedRevision).toBe(library.revision);expect(input.action).toBe('upload');uploads++;library={...library,revision:library.revision+1,items:[photo(secondId,input.data,input.alt)]};return structuredClone(library)}}};
 const ui=mountMediaLibrary({document,container:host,app,logoClient,generateLogo});const root=host.querySelector('.studio-media-library'),creation=root.querySelector('.studio-media-creation');const button=key=>root.querySelector('button[data-media-copy="'+key+'"]');
 await workspace.open(project);root.open=true;root.dispatchEvent(new Event('toggle'));await tick();await tick();
 creation.open=true;creation.querySelector('textarea').value='Logo për PULSE FITNESS, sport, monogram PF';creation.querySelector('textarea').dispatchEvent(new Event('input'));
 button('Generate 3 candidates').click();await tick();await tick();expect(generateLogo).toHaveBeenCalledOnce();expect(generateLogo.mock.calls[0][0]).toMatchObject({client:logoClient,language:'sq',prompt:'Logo për PULSE FITNESS, sport, monogram PF'});expect(uploads).toBe(0);expect(writes).toBe(0);expect(creation.querySelectorAll('[data-generated-candidate]')).toHaveLength(3);
 creation.querySelector('[data-generated-candidate="1"]').click();button('Save selected candidate to library').click();await tick();await tick();expect(uploads).toBe(1);expect(library.items[0].data).toBe(second);expect(writes).toBe(0);
 expect(root.querySelectorAll('select')[0].value).toBe('logo');button('Place selected image and save').click();await tick();await tick();expect(writes).toBe(1);for(const path of ['index.html','gallery.html']){expect(saved[path]).toContain(second);expect(saved[path]).toContain('xs-site-logo');expect(saved[path]).toContain('<strong>QA hotel</strong>')}
 ui.dispose();
});
it('graphic cover is visibly identified as illustration, prior caption is removed on subsequent real photo placement',()=>{
 const alt='Ilustrim grafik origjinal · jo fotografi e biznesit',item={...a,alt};const next=placeMedia(files,{placement:'cover',path:'index.html',item});expect(next['index.html']).toContain('<figcaption>'+alt+'</figcaption>');expect(next['gallery.html']).toBe(files['gallery.html']);
 const replaced=placeMedia(next,{placement:'cover',path:'index.html',item:b});expect(replaced['index.html']).not.toContain(alt);expect(replaced['index.html']).toContain(second);expect(removeMediaPlacement(next,{placement:'cover',path:'index.html'})['index.html']).toBe(files['index.html']);
});
