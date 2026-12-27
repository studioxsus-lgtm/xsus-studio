import {it,expect} from 'vitest';
import {webcrypto} from 'node:crypto';
import {recoverTransferAnchor} from '../../assets/js/xsus-web/workspace/transfer-repair-contract.mjs';
import {checkedGeneratedRepair,programCss} from '../../assets/js/xsus-web/workspace/generated-repair-contract.mjs';
import {compileProgramArtifact} from '../../assets/js/xsus-web/workspace/program-preview-runtime.mjs';
import {checkedRepairCycle,sourceDigest} from '../../assets/js/xsus-web/workspace/self-repair-cycle-view.mjs';
import {checkedSourceIntelligence} from '../../assets/js/xsus-web/workspace/error-intelligence-view.mjs';
const a='xs-program-1',b='xs-program-2',binding='11111111-1111-4111-8111-111111111111',mapping=[{from:'total',to:'value'}],sender={title:'Quote',inputs:[{key:'count',label:'Count'}],outputs:[{key:'total',label:'Total',program:['$count',2,'*']}],link:{direction:'send',binding,peer:b,path:'offer.html',mapping}},receiver={title:'Review',inputs:[{key:'value',label:'Value'}],outputs:[{key:'result',label:'Result',program:['$value',2,'+']}],link:{direction:'receive',binding,peer:a,mapping}},anchor='<a class="xs-program-transfer-go" href="offer.html" hidden>Continue</a>',esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;'),block=(g,id,body)=>'<section data-xs-program="'+esc(JSON.stringify(g))+'" aria-labelledby="'+id+'"><h2 id="'+id+'">'+g.title+'</h2>'+body+'</section>',html=body=>'<!doctype html><html lang="en"><head><link rel="stylesheet" href="design.css"></head><body><main>'+body+'</main><script src="xs-program.js" defer></script></body></html>';
const c=block(sender,a,anchor),good={'index.html':html(c),'offer.html':html(block(receiver,b,'')),'design.css':programCss,'xs-program.js':compileProgramArtifact([{id:a,graph:sender},{id:b,graph:receiver}])},bad={...good,'index.html':good['index.html'].replace(anchor,anchor.replace('href="offer.html"','href="#"'))};
const report={method:'static',beforeCount:2,afterCount:0,truncated:false,generatedRecovery:true,fixes:[{path:'index.html',code:'repair-program-transfer-link',componentId:a}]};
it('repairs only the strictly verified generated anchor and preserves every other byte',()=>{
 expect(recoverTransferAnchor(c.replace(anchor,''),c,sender)?.reason).toBe('missing-anchor');expect(recoverTransferAnchor(c.replace('href="offer.html"','href="#"'),c,sender)?.attributes).toEqual(['href']);
 expect(recoverTransferAnchor(c.replace('>Continue<','>Other<'),c,sender)).toBeNull();expect(checkedGeneratedRepair(report,bad,good)).toBe(true);
 expect(()=>checkedGeneratedRepair(report,bad,{...good,'index.html':good['index.html'].replace('Quote</h2>','Changed</h2>')})).toThrow();
 expect(()=>checkedGeneratedRepair(report,bad,{...good,'xs-program.js':good['xs-program.js']+'\n// custom'})).toThrow();
});
it('validates exact before/after digest, revision and complete diagnostics, not just asserted success',async()=>{
 const source=(findings)=>({version:1,sourceRevision:2,method:'saved-source-and-finite-transfer-search',complete:true,findingCount:findings.length,truncated:false,findings});
 const prior=source([{stage:'source',path:'index.html',code:'program_transfer_markup_invalid'}]),next=source([]);
 const plan={required:true,sourceRevision:2,staticPassed:true,errorIntelligence:checkedSourceIntelligence(next,2)};
 const raw={version:1,sourceRevision:2,mode:'diagnose-repair-retest',attempts:1,before:prior,after:next,changedFiles:['index.html'],sourceDigest:await sourceDigest(bad,webcrypto),candidateDigest:await sourceDigest(good,webcrypto),browserRequired:true,saved:false};
 expect((await checkedRepairCycle(raw,bad,good,report,plan,webcrypto)).saved).toBe(false);
 for(const forged of [{...raw,saved:true},{...raw,sourceDigest:raw.candidateDigest},{...raw,sourceRevision:3},{...raw,changedFiles:[]},{...raw,after:{...next,complete:false}}])await expect(checkedRepairCycle(forged,bad,good,report,plan,webcrypto)).rejects.toThrow();
 await expect(checkedRepairCycle(raw,bad,good,report,{...plan,staticPassed:false},webcrypto)).rejects.toThrow();
});
