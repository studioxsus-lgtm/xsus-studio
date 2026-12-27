// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {checkedTransferPlan,assertTransferPeer,measureTransferEdge,checkedTransferResult,expectedTransferEdges} from '../../assets/js/xsus-web/workspace/transfer-quality.mjs';
import {checkedProposalPlan,proposalQualityPassed,qualityInput} from '../../assets/js/xsus-web/workspace/proposal-quality.mjs';
const binding='11111111-1111-4111-8111-111111111111',sourceId='xs-program-1',targetId='xs-program-2',field=(key,domain)=>({key,label:key,...(domain?{domain}:{})}),domain={kind:'integer',min:1,max:4},mapping=[{from:'a',to:'b'}];
const sender={inputs:[field('a',domain)],outputs:[{key:'total'}],link:{direction:'send',peer:targetId,binding,path:'next.html',mapping}},receiver={inputs:[field('b',domain)],outputs:[{key:'total'}],link:{direction:'receive',peer:sourceId,binding,mapping}};
const html=(g,id)=>'<!doctype html><html><head><meta name="xsus-transfer-qa" content="1"></head><body><section data-xs-program="'+JSON.stringify(g).replaceAll('"','&quot;')+'" aria-labelledby="'+id+'"></section></body></html>';
const hash='#xsus-transfer='+binding+'&b=2',source={path:'index.html',html:html(sender,sourceId),transfer:{version:1,records:[{id:sourceId,direction:'send',binding}],edges:[{source:sourceId,target:targetId,path:'next.html',binding,keys:['b'],scenarios:[{values:{a:2},hash,received:{b:2},extra:{},outputs:{total:'4'}},{values:{},hash:null,received:null},{values:{a:0},hash:null,received:null,invalid:true}],inconclusive:false,badReceiver:{key:'b',value:0}}]}},target={path:'next.html',html:html(receiver,targetId),transfer:{version:1,records:[{id:targetId,direction:'receive',binding}],edges:[]}},edge=source.transfer.edges[0];
it('requires canonical source markers, exact peer and independently bounded scenario count',()=>{
 expect(checkedTransferPlan(source.transfer,source.html,source.path)).toEqual(source.transfer);expect(checkedTransferPlan(target.transfer,target.html,target.path)).toEqual(target.transfer);
 expect(assertTransferPeer(source,edge,target)).toEqual(['b']);expect(expectedTransferEdges({'index.html':source.html,'next.html':target.html})).toEqual([{path:'index.html',target:'next.html'}]);
 for(const malformed of [undefined,{...source.transfer,edges:[]},{...source.transfer,edges:[{...edge,path:'other.html'}]},{...source.transfer,edges:[{...edge,scenarios:edge.scenarios.slice(0,1)}]}])expect(()=>checkedTransferPlan(malformed,source.html,source.path)).toThrow();
 expect(()=>assertTransferPeer(source,edge,{...target,path:'other.html'})).toThrow();
 expect(()=>assertTransferPeer(source,edge,{...target,html:html({...receiver,link:{...receiver.link,mapping:[{from:'fake',to:'b'}]}},targetId)})).toThrow();
});
it('forwards only actual matching click fragments; rejection, absent or malformed evidence cannot pass',async()=>{
 const calls=[];const command=async x=>{
  calls.push(x);
  if(x.kind==='send')return x.values.a===2?{visible:true,actualHash:hash}:{visible:false,actualHash:null};
  return x.hash===hash?{received:{b:'2'},outputs:{total:'4'},bad:'bad'}:{received:{b:''},outputs:{total:''}};
 };
 const good=await measureTransferEdge({},source,edge,target,command);
 expect(good).toEqual({path:'next.html',caseCount:6,passed:6,failed:0,failures:[]});expect(checkedTransferResult(good,edge)).toBe(true);
 expect(calls.filter(x=>x.kind==='receive')[0].hash).toBe(hash);
 expect(checkedTransferResult({...good,caseCount:5},edge)).toBe(false);
 const broken=await measureTransferEdge({},source,edge,target,async x=>x.kind==='receive'?{received:{},outputs:{total:'4'}}:command(x));expect(broken.failed).toBe(4);
 const absent=await measureTransferEdge({},source,edge,target,async()=>null);expect(absent.failed).toBe(6);
 const forged=await measureTransferEdge({},source,edge,target,async x=>x.kind==='send'&&x.values.a===2?{visible:true,actualHash:hash.replace('b=2','b=3')}:command(x));expect(forged.failed).toBe(4);expect(forged.failures).toContain('source-click-or-fragment');
});
it('proposal source requires transfer proof on every device',()=>{
 const files={'index.html':source.html,'next.html':target.html},proposalId=binding,raw={version:1,required:true,sourceRevision:1,pages:Object.keys(files),staticPassed:true,issues:[],issueCount:0,transferChecks:[{path:'index.html',target:'next.html',caseCount:6}]};
 expect(()=>checkedProposalPlan({...raw,transferChecks:undefined},files,proposalId)).toThrow();
 const plan=checkedProposalPlan(raw,files,proposalId),proposal={proposalId,qualityVerification:plan};
 const rows=raw.pages.flatMap(path=>[['mobile',390],['tablet',768],['desktop',1280]].map(([device,width])=>({path,device,width,status:'passed',issues:[],evidence:{ready:true,width,scrollWidth:width,errors:0,images:0,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:1,smallControls:0,mainCount:1,headingCount:1},...(path==='index.html'?{transferChecks:[{path:'next.html',caseCount:6,passed:6,failed:0,failures:[]}]}:{})})));
 const verified={id:'project',signature:JSON.stringify(qualityInput(proposal,1)),status:'complete',passed:true,qualityReceipt:binding,total:6,rows};
 expect(proposalQualityPassed(proposal,'project',1,verified)).toBe(true);
 const missing=structuredClone(verified);delete missing.rows[0].transferChecks;expect(proposalQualityPassed(proposal,'project',1,missing)).toBe(false);
});
