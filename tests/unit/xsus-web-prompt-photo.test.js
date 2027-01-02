// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {parsePhotoInstruction,buildPhotoPlacement} from '../../assets/js/xsus-web/workspace/prompt-photo-command.mjs';
import {mountPromptPhoto} from '../../assets/js/xsus-web/workspace/prompt-photo-view.mjs';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
const DATA='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDEoop0ssk8zzTSNJLIxZ3c5ZieSST1NeufFn//2Q==';
const ID='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',OTHER='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',PHOTO='11111111-1111-4111-8111-111111111111';
const nav='<header><strong>VELOCRAFT</strong><nav><a href="index.html">Kreu</a><a href="rreth-nesh.html">Rreth nesh</a><a href="services.html">Services</a></nav></header>';
const page=(heading,section,text='Details')=>'<html lang="sq"><head><title>'+heading+'</title></head><body>'+nav+'<main><h1>'+heading+'</h1><section><h2>'+section+'</h2><p>'+text+'</p></section></main><footer>Footer</footer></body></html>';
const files={'index.html':page('VELOCRAFT','Kreu'),'rreth-nesh.html':page('Rreth nesh','Kush jemi'),'services.html':page('Services','Repairs'),'design.css':'body{color:black}'};
const sq='Vendose këtë foto në faqen "Rreth nesh", në seksionin "Kush jemi", poshtë titullit.';
const en='Place this photo on page "Services", in section "Repairs", at the bottom.';
const fr='Place cette photo sur la page "Rreth nesh", dans la section "Kush jemi", sous le titre.';
const item={id:PHOTO,data:DATA,alt:'Foto & detaj'};
const wait=()=>new Promise(r=>setTimeout(r,0));
describe('Photo placement instructions',()=>{
 it('resolves localized page and section names, cover, gallery and logo',()=>{
  expect(parsePhotoInstruction(document,files,sq)).toEqual({placement:'section',path:'rreth-nesh.html',section:'Kush jemi',position:'after-heading'});
  expect(parsePhotoInstruction(document,files,en)).toMatchObject({path:'services.html',section:'Repairs',position:'bottom'});
  expect(parsePhotoInstruction(document,files,fr)).toMatchObject({path:'rreth-nesh.html',position:'after-heading'});
  expect(parsePhotoInstruction(document,files,'Vendose këtë foto në faqen "Kreu" si foto kryesore.')).toEqual({placement:'cover',path:'index.html'});
  expect(parsePhotoInstruction(document,files,'Place this photo on page "Services" in the gallery.')).toEqual({placement:'gallery',path:'services.html'});
  expect(parsePhotoInstruction(document,files,'Vendose këtë foto si logo në të gjitha faqet.')).toEqual({placement:'logo',path:'index.html'});
 });
 it('accepts a pasted plain-text label, a trailing newline and the natural gallery-first wording without accepting extra commands',()=>{
  const logo='Vendose këtë foto si logo në të gjitha faqet.';
  for(const prompt of [logo+'\n','text\n'+logo+'\n','```text\n'+logo+'\n```'])expect(parsePhotoInstruction(document,files,prompt)).toEqual({placement:'logo',path:'index.html'});
  expect(parsePhotoInstruction(document,files,'text\nVendose këtë foto në galerinë e faqes "Services".\n')).toEqual({placement:'gallery',path:'services.html'});
  for(const prompt of [logo+'\n'+sq,'text\n'+logo+'\nChange all prices','Vendose këtë foto në galerinë e faqes "Missing".'])expect(()=>parsePhotoInstruction(document,files,prompt)).toThrow();
 });
 it('fails closed for missing pages/positions, compound instructions and protected or ambiguous content',()=>{
  for(const prompt of ['Place it somewhere','Place this photo on page "Missing"','Place this photo on page "Services" to the left','Place this photo on page "Services"; change all prices','Place this photo on page "Services", in section "Repairs", in the gallery.'])expect(()=>parsePhotoInstruction(document,files,prompt)).toThrow();
  for(const html of [files['rreth-nesh.html'].replace('</section>','</section><section><h2>Kush jemi</h2></section>'),files['rreth-nesh.html'].replace('<p>Details</p>','<form><input type="text"></form>')]){
   expect(()=>buildPhotoPlacement({...files,'rreth-nesh.html':html},parsePhotoInstruction(document,files,sq),item)).toThrow('Invalid photo target');
  }
 });
 it('inserts the exact image after the heading, preserves all unrelated source and rejects duplicates',()=>{
  const plan=parsePhotoInstruction(document,files,sq),next=buildPhotoPlacement(files,plan,item);
  const added='<figure class="xs-prompt-photo"><img src="'+DATA+'" alt="Foto &amp; detaj" loading="lazy"></figure>';
  expect(next['rreth-nesh.html']).toBe(files['rreth-nesh.html'].replace('</h2>','</h2>'+added));
  expect(next['index.html']).toBe(files['index.html']);expect(next['services.html']).toBe(files['services.html']);expect(next['design.css']).toContain('.xs-prompt-photo img');
  expect(()=>buildPhotoPlacement(next,plan,item)).toThrow('already placed');
  expect(()=>buildPhotoPlacement(files,plan,{...item,data:'https://example.invalid/x.png'})).toThrow();
 });
});
describe('AI composer photo attachment',()=>{
 function fixture(){
  document.documentElement.lang='sq';document.body.innerHTML='<main><textarea></textarea></main>';
  let saved=structuredClone(files),rev=1,writes=0,uploads=0,library={projectId:ID,revision:0,items:[],publicAccess:false},applied=[];
  const workspace=createWorkspaceController({versions:{list:async()=>({revision:rev}),get:async()=>({files:structuredClone(saved)}),save:async(id,next,expected)=>{expect(id).toBe(ID);expect(expected).toBe(rev);writes++;saved=structuredClone(next);return {revision:++rev}}},propose:async()=>{throw Error('Wrong command route')}});
  const app={workspace,media:{get:async()=>structuredClone(library),mutate:async(id,input)=>{expect(id).toBe(ID);expect(input.expectedRevision).toBe(library.revision);uploads++;library={...library,revision:library.revision+1,items:[{id:PHOTO,data:input.data,alt:input.alt,width:16,height:16,sha256:'a'.repeat(64),createdAt:1700000000000}]};return structuredClone(library)}}};
  const prompt=document.querySelector('textarea'),ui=mountPromptPhoto({document,container:document.querySelector('main'),prompt,app,encode:async()=>DATA,onApplied:(...args)=>applied.push(args)});
  const box=document.querySelector('.studio-prompt-photo'),file=box.querySelector('input[type=file]'),btn=k=>box.querySelector('button[data-photo-copy="'+k+'"]');
  const select=async via=>{const f=new File(['test'],'test-shop.jpg',{type:'image/jpeg'});if(via==='drop'){const e=new Event('drop',{bubbles:true,cancelable:true});Object.defineProperty(e,'dataTransfer',{value:{types:['Files'],files:[f]}});prompt.dispatchEvent(e);expect(e.defaultPrevented).toBe(true)}else{Object.defineProperty(file,'files',{value:[f],configurable:true});file.dispatchEvent(new Event('change'))}await wait();expect(ui.hasAttachment()).toBe(true)};
  return {workspace,ui,box,prompt,btn,select,applied,stats:()=>({writes,uploads,rev,saved,library})};
 }
 for(const via of ['file','drop'])it('previews locally and saves only after approval via '+via,async()=>{
  const f=fixture();await f.workspace.open(ID);await f.select(via);f.prompt.value=sq;f.ui.propose();
  expect(f.box.querySelector('.studio-photo-review').hidden).toBe(false);expect(f.box.querySelector('iframe').srcdoc).toContain(DATA);expect(f.stats()).toMatchObject({writes:0,uploads:0});
  f.btn('approve').click();await wait();await wait();
  expect(f.stats()).toMatchObject({writes:1,uploads:1,rev:2});expect(f.stats().saved['rreth-nesh.html']).toContain(DATA);expect(f.stats().saved['index.html']).toBe(files['index.html']);expect(f.applied[0][0]).toBe('rreth-nesh.html');expect(f.ui.hasAttachment()).toBe(false);
  await f.workspace.open(ID);expect(f.workspace.snapshot().source.files['rreth-nesh.html']).toContain(DATA);f.ui.dispose();
 });
 it('prepares the attached logo immediately on a dedicated button, and saves all pages only after approval',async()=>{
  const f=fixture();await f.workspace.open(ID);await f.select('file');f.prompt.value='text\nInvalid instruction';
  f.btn('prepareLogo').click();
  expect(f.prompt.value).toBe('Vendose këtë foto si logo në të gjitha faqet.');
  expect(f.box.querySelector('.studio-photo-review').hidden).toBe(false);expect(f.stats()).toMatchObject({writes:0,uploads:0});
  f.btn('approve').click();await wait();await wait();
  expect(f.stats()).toMatchObject({writes:1,uploads:1,rev:2});
  for(const path of ['index.html','rreth-nesh.html','services.html'])expect(f.stats().saved[path]).toContain('<img class="xs-site-logo"');
  expect(f.ui.hasAttachment()).toBe(false);f.ui.dispose();
 });
 it('requires a new proposal after changes and clears local attachment when switching projects',async()=>{
  const f=fixture();await f.workspace.open(ID);await f.select('file');f.prompt.value=sq;f.ui.propose();f.prompt.value=en;f.prompt.dispatchEvent(new Event('input'));
  expect(f.box.querySelector('.studio-photo-review').hidden).toBe(true);f.btn('approve').click();expect(f.stats()).toMatchObject({writes:0,uploads:0});
  f.ui.propose();await f.workspace.open(OTHER);expect(f.ui.hasAttachment()).toBe(false);expect(f.box.querySelector('iframe')).toBeNull();expect(f.stats()).toMatchObject({writes:0,uploads:0});f.ui.dispose();
 });
});
