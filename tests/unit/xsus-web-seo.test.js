// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {auditWebsiteSeo, optimizeWebsiteSeo,readSeo,writeSeo,suggestSeo} from '../../assets/js/xsus-web/workspace/seo.mjs';
import {mountSeoView} from '../../assets/js/xsus-web/workspace/seo-view.mjs';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
const html=(title,body)=>'<!doctype html><html lang="sq"><head><meta charset="utf-8"><title>'+title+'</title><link rel="stylesheet" href="design.css"></head><body><header><strong>Bella Italia</strong><nav><a href="index.html">Kreu</a><a href="menu.html">Menuja</a></nav></header><main><h1>'+title+'</h1><section><h2>'+title+'</h2><p>'+body+'</p></section></main><footer><p>Bella Italia</p></footer></body></html>';
const files={'index.html':html('Kreu','Zbulo kuzhinën italiane dhe menunë e restorantit.'),'menu.html':html('Menuja','Kontrollo menunë dhe përshkrimet e pjatave.'),'design.css':'body{color:navy}'};
describe('XSUS Web SEO',()=>{
 it('audits missing metadata and viewport, derives meaningful page-specific titles/descriptions, no invented content',()=>{
  const before=auditWebsiteSeo(files);expect(before.every(p=>p.issues.includes('missing_description')&&p.issues.includes('viewport'))).toBe(true);
  const next=optimizeWebsiteSeo(files);expect(readSeo(next['index.html']).title).toBe('Kreu | Bella Italia');expect(readSeo(next['menu.html']).description).toBe('Kontrollo menunë dhe përshkrimet e pjatave.');
  expect(auditWebsiteSeo(next).every(p=>p.issues.length===0)).toBe(true);expect(next['design.css']).toContain('XSUS V3 mobile and performance');
  expect(optimizeWebsiteSeo(next)).toEqual(next);expect(files['index.html']).not.toContain('name="description"');
 });
 it('preserves actual owner-written metadata and flags duplicate descriptions, alt and broken links',()=>{
  const first=writeSeo(files['index.html'],{title:'Bella Italia | Restorant',description:'Përshkrim & detaje.'});
  expect(readSeo(first).description).toBe('Përshkrim & detaje.');expect(suggestSeo(first).title).toBe('Bella Italia | Restorant');
  const second=writeSeo(files['menu.html'],{title:'Bella Italia | Restorant',description:'Përshkrim & detaje.'}).replace('</main>','<img src="a.jpg"><a href="missing.html">Link</a></main>');
  const results=auditWebsiteSeo({...files,'index.html':first,'menu.html':second});
  expect(results[1].issues).toEqual(expect.arrayContaining(['duplicate_title','duplicate_description','image_alt','link']));
 });
 it('uses the existing authenticated version save, auto optimization then manual change',async()=>{
  document.body.innerHTML='<div id="host"></div>';document.documentElement.lang='en';let rev=1,stored=structuredClone(files);
  const versions={list:async()=>({revision:rev,versions:[]}),get:async()=>({files:stored}),save:async(id,next,expected)=>{expect(expected).toBe(rev);stored=structuredClone(next);return {revision:++rev}}};
  const workspace=createWorkspaceController({versions,propose:async()=>({})});await workspace.open('p');
  const host=document.querySelector('#host'),view=mountSeoView({document,container:host,workspace});
  host.querySelector('details').open=true;host.querySelector('details').dispatchEvent(new Event('toggle'));
  [...host.querySelectorAll('button')].find(x=>x.textContent==='Optimize metadata and mobile styles').click();await new Promise(r=>setTimeout(r,0));expect(rev).toBe(2);expect(auditWebsiteSeo(stored)[0].issues).toEqual([]);
  const title=host.querySelector('input'),desc=host.querySelector('textarea');title.value='Restorant Bella Italia';desc.value='Menuja dhe rezervimet e restorantit.';title.dispatchEvent(new Event('input'));
  [...host.querySelectorAll('button')].find(x=>x.textContent==='Save SEO details').click();await new Promise(r=>setTimeout(r,0));expect(rev).toBe(3);expect(readSeo(stored['index.html']).title).toBe('Restorant Bella Italia');expect(readSeo(stored['menu.html']).title).toBe('Menuja | Bella Italia');
  document.documentElement.lang='sq';view.translate();expect(host.textContent).toContain('SEO dhe performanca');view.dispose()
 });
});
it('recognizes existing cross-page sections and flags missing fragments',()=>{
 const next=optimizeWebsiteSeo({...files,'menu.html':files['menu.html'].replace('<section>','<section id="offers">'),'index.html':files['index.html'].replace('href="menu.html"','href="menu.html#offers"')});
 expect(auditWebsiteSeo(next)[0].issues).not.toContain('link');
 next['index.html']=next['index.html'].replace('#offers','#missing');
 expect(auditWebsiteSeo(next)[0].issues).toContain('link');
});
