import {it,expect} from 'vitest';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
const html='<!doctype html><html lang="en"><head><title>Home</title></head><body class="original"><main><h1>Home</h1><p>Keep this content.</p></main></body></html>';
const base={'index.html':html,'services.html':html.replace('Home','Services'),'design.css':'body{color:black}','xs-brief.js':'// trusted'};
const candidate={...base,'index.html':html.replace('class="original"','class="original xs-redesign xs-redesign-type-serif"'),'design.css':base['design.css']+'body.xs-redesign{font-family:serif}'};
const verification={version:1,required:true,sourceRevision:1,pages:['index.html','services.html'],staticPassed:true,issueCount:0,issues:[]};
const result={files:candidate,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'creative-redesign',path:'index.html'}],focus:{kind:'page',path:'index.html',name:'Home'},proposalId:'11111111-1111-4111-8111-111111111111',qualityVerification:verification};
it('allows body-only creative redesign and requires verification before review',async()=>{
 const editor=createSourceEditor(base),build=draft=>createRegeneration({editor,propose:async()=>draft});
 const r=build(result);const p=await r.prepare('Redesign only page Home with serif typography');expect(p.qualityVerification.required).toBe(true);expect(p.changes.map(c=>c.path)).toEqual(['index.html','design.css']);expect(editor.snapshot().files).toEqual(base);
 for(const files of [{...candidate,'index.html':candidate['index.html'].replace('Keep this content.','Changed content')},{...candidate,'services.html':candidate['index.html']},{...candidate,'xs-brief.js':'evil()'},{...candidate,'design.css':'body{color:red}'}])await expect(build({...result,files}).prepare('Redesign page')).rejects.toThrow('Invalid creative redesign proposal');
 await expect(build({...result,qualityVerification:undefined}).prepare('Redesign page')).rejects.toThrow('Creative redesign verification required');
});
it('permits a global redesign only with unchanged content, no focus and exact declared scope',async()=>{
 const files={...candidate,'services.html':base['services.html'].replace('class="original"','class="original xs-redesign"')},draft={...result,files,focus:undefined,operations:[{kind:'creative-redesign',path:'design.css'}]};
 const editor=createSourceEditor(base),build=d=>createRegeneration({editor,propose:async()=>d});
 expect((await build(draft).prepare('Redesign whole website')).changes.length).toBe(3);
 await expect(build({...draft,focus:result.focus}).prepare('Redesign whole website')).rejects.toThrow('Invalid creative redesign proposal');
});

it('accepts a pinned, compatible inline illustration edit without relaxing content protection',async()=>{
 const images=(await import('./xsus-web-illustration-fixtures.json')).default;
 const page=html.replace('</h1>','</h1>'+images['family-dining']);
 const old={...base,'index.html':page},next={...old,'index.html':page.replace(images['family-dining'],()=>images['fine-dining'])};
 const editor=createSourceEditor(old),build=draft=>createRegeneration({editor,propose:async()=>draft});
 const draft={...result,files:next},prompt='Change image on page "Home" to plated dish';
 expect((await build(draft).prepare(prompt)).changes).toEqual([{path:'index.html',operation:'update'}]);
 expect(editor.snapshot().files).toEqual(old);
 for(const files of [
  {...next,'index.html':next['index.html'].replace('Keep this content.','Changed content')},
  {...next,'index.html':next['index.html'].replace(images['fine-dining'],()=>images.museum)},
  {...next,'index.html':next['index.html'].replace('xs-ai-stock','xs-owner-photo')},
  {...next,'index.html':next['index.html'].replace('width="384"','width="385"')},
  {...next,'index.html':next['index.html'].replace(images['fine-dining'],()=>images['fine-dining'].repeat(2))},
  {...next,'services.html':next['index.html']},
  {...next,'index.html':next['index.html'].replace('class="original"','class="original xs-v195-media-cinematic"')}
 ])await expect(build({...draft,files}).prepare(prompt)).rejects.toThrow('Invalid creative redesign proposal');
 await expect(build(draft).prepare('Redesign Home with serif typography')).rejects.toThrow('Invalid creative redesign proposal');
 await expect(build({...draft,qualityVerification:undefined}).prepare(prompt)).rejects.toThrow('Creative redesign verification required');
});

it('accepts a multi-page visual batch only for exact declared paths and allows a pinned illustration on its own page',async()=>{
 const images=(await import('./xsus-web-illustration-fixtures.json')).default;
 const first=html.replace('</h1>','</h1>'+images['family-dining']);
 const second=html.replaceAll('Home','Services').replace('</h1>','</h1>'+images['family-dining']);
 const old={...base,'index.html':first,'services.html':second,'other.html':html.replaceAll('Home','Other')};
 const next={...old,'index.html':first.replace(images['family-dining'],()=>images['fine-dining']).replace('class="original"','class="original xs-v195-media-framed"'),
  'services.html':second.replace('class="original"','class="original xs-v196-motion xs-motion-none"')};
 const prompt='Visual changes on multiple pages:\nImage on page "Home": plated dish\nMedia layout on page "Home": framed\nMotion on page "Services": none';
 const editor=createSourceEditor(old),build=d=>createRegeneration({editor,propose:async()=>d});
 const ops=[{kind:'creative-redesign',path:'index.html'},{kind:'creative-redesign',path:'services.html'}];
 const proposal={...result,files:next,operations:ops,focus:undefined,qualityVerification:{...verification,pages:['index.html','other.html','services.html']}};
 expect((await build(proposal).prepare(prompt)).operations).toEqual(ops);
 expect(editor.snapshot().files).toEqual(old);
 for(const files of [
  {...next,'index.html':next['index.html'].replace('Keep this content.','Changed content')},
  {...next,'services.html':next['services.html'].replace(images['family-dining'],()=>images['fine-dining'])},
  {...next,'index.html':next['index.html'].replace('class="original','class="unauthorized')},
  {...next,'other.html':old['other.html'].replace('class="original"','class="original xs-motion-none"')},
  {...next,'xs-brief.js':'evil()'},
  {...next,'design.css':'body{color:red}'}
 ])await expect(build({...proposal,files}).prepare(prompt)).rejects.toThrow('Invalid creative redesign proposal');
 for(const operations of [[ops[0],{kind:'creative-redesign',path:'other.html'}],[ops[0]],ops.slice().reverse(),[{kind:'headline',path:'index.html'},{kind:'headline',path:'services.html'}]])await expect(build({...proposal,operations}).prepare(prompt)).rejects.toThrow('Invalid creative redesign proposal');
 await expect(build({...proposal,focus:result.focus}).prepare(prompt)).rejects.toThrow('Invalid creative redesign proposal');
 await expect(build({...proposal,qualityVerification:undefined}).prepare(prompt)).rejects.toThrow('Creative redesign verification required');
 await expect(build(proposal).prepare(prompt+'\nMotion on page "services.html": lively')).rejects.toThrow('Invalid creative redesign proposal');
 await expect(build(proposal).prepare(prompt.replace('"Services"','"Missing"'))).rejects.toThrow('Invalid creative redesign proposal');
 for(const localized of [
  'Ndryshime vizuale në disa faqe:\nImazh në faqen "index.html": pjatë me perime\nKompozimi i imazhit në faqen "index.html": kornizë\nAnimacionet në faqen "services.html": asnjë',
  'Modifications visuelles sur plusieurs pages :\nImage sur la page "index.html": plat de légumes\nComposition de l’image sur la page "index.html": encadré\nAnimations sur la page "services.html": aucune'
 ])expect((await build(proposal).prepare(localized)).operations).toEqual(ops);
});
