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
