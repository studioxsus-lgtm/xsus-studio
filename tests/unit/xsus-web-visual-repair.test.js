import {it,expect} from 'vitest';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
const html='<!doctype html><html lang="en"><head><title>Home</title></head><body class="original"><main><h1>Home</h1><p>Keep this content.</p></main></body></html>';
const base={'index.html':html,'services.html':html,'design.css':'main{width:1400px}','xs-brief.js':'// trusted'};
const candidate={...base,'index.html':html.replace('class="original"','class="original xs-vrepair-overflow"'),'design.css':base['design.css']+'body.xs-vrepair-overflow main{max-width:100%}'};
const verification={version:1,required:true,sourceRevision:1,pages:['index.html','services.html'],staticPassed:true,issueCount:0,issues:[]};
const result={files:candidate,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'visual-repair',path:'index.html'}],visualRepair:{version:1,targets:[{path:'index.html',kinds:['overflow']}]},focus:{kind:'page',path:'index.html',name:'Home'},proposalId:'11111111-1111-4111-8111-111111111111',qualityVerification:verification};
it('visual proposal is limited to declared page body class and appended CSS, and needs exact verification',async()=>{
 const editor=createSourceEditor(base),build=draft=>createRegeneration({editor,propose:async()=>draft});
 const p=await build(result).prepare('Repair visual issues');expect(p.visualRepair).toEqual(result.visualRepair);expect(editor.snapshot().files).toEqual(base);
 for(const files of [{...candidate,'index.html':candidate['index.html'].replace('Keep this content.','Changed')},{...candidate,'services.html':candidate['index.html']},{...candidate,'xs-brief.js':'changed()'},{...candidate,'design.css':'body{color:red}'}])await expect(build({...result,files}).prepare('Repair visual issues')).rejects.toThrow('Invalid visual repair proposal');
 await expect(build({...result,qualityVerification:undefined}).prepare('Repair visual issues')).rejects.toThrow('Visual repair verification required');
 await expect(build({...result,visualRepair:{version:1,targets:[{path:'index.html',kinds:['invented']}]}}).prepare('Repair visual issues')).rejects.toThrow('Invalid visual repair proposal');
});
it('batch repair accepts independently named pages only, never unrelated source',async()=>{
 const files={...candidate,'services.html':html.replace('class="original"','class="original xs-vrepair-targets"')};
 const draft={...result,files,focus:undefined,operations:[{kind:'visual-repair',path:'design.css'}],visualRepair:{version:1,targets:[{path:'index.html',kinds:['overflow']},{path:'services.html',kinds:['targets']}]}};
 const editor=createSourceEditor(base),build=d=>createRegeneration({editor,propose:async()=>d});
 expect((await build(draft).prepare('Repair visual issues')).visualRepair.targets.length).toBe(2);
 await expect(build({...draft,files:candidate}).prepare('Repair visual issues')).rejects.toThrow('Invalid visual repair proposal');
});
