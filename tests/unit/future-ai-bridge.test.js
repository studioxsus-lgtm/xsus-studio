import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createFutureAIAdapter } from '../../src/server/future-ai-bridge.js';
import { resolveFutureIntent } from '../../src/server/future-ai-intent.js';
import { resolveConversationIntent, resolveContextualRequest, resolveContextualHistory } from '../../src/server/future-ai-conversation.js';
import { createPrivateChatAuthorization } from '../../src/server/private-chat-authorization.js';
test('ordinary chat and disabled bridge never call upstream', async () => {
  const fetchImpl = () => { throw Error('unexpected network'); };
  assert.equal(await createFutureAIAdapter({ fetchImpl })({ query: 'Proofread: They writes.' }), null);
  assert.equal(await createFutureAIAdapter({ enabled: true, fetchImpl })({ query: 'Hello' }), null);
});
test('English opt-in proofread uses fixed endpoint and preserves review status', async () => {
  const bridge = createFutureAIAdapter({ enabled: true, fetchImpl: async (url, opts) => {
    assert.equal(url, 'https://future-xsus-core-api.onrender.com/v1/language/proofread');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.headers.Authorization, 'Bearer verified-token');
    assert.deepEqual(JSON.parse(opts.body), { text: 'They writes.', language: 'en' });
    return { ok: true, json: async () => ({ language: 'en', persisted: false, status: 'partial', text: 'They write.', review_required: true }) };
  }});
  assert.match((await bridge({ query: 'Proofread: They writes.', token: 'verified-token' })).answer, /Human review required/);
});
test('Albanian analysis reports unknown tokens without claiming correctness', async () => {
  const bridge = createFutureAIAdapter({ enabled: true, fetchImpl: async (url, opts) => {
    assert.ok(url.endsWith('/v1/language/analyze/sq'));
    assert.deepEqual(JSON.parse(opts.body), { text: 'Unë lexoj.', language: 'sq' });
    return { ok: true, json: async () => ({ language: 'sq', persisted: false, analysis: { tokens: [{ token: 'Unë', lexical_pos: null }], clause: null } }) };
  }});
  assert.match((await bridge({ query: 'Analizo shqipen: Unë lexoj.', token: 'verified-token' })).answer, /e papërcaktuar/);
});
test('invalid upstream contract and missing auth fail closed', async () => {
  const bridge = createFutureAIAdapter({ enabled: true, fetchImpl: async () => ({ok:true,json:async()=>({language:'en',persisted:true})}) });
  await assert.rejects(bridge({ query: 'Proofread: test' }));
  await assert.rejects(bridge({ query: 'Proofread: test', token: 'verified' }));
});
test('natural requests recognize bilingual intents', () => {
  for(const [query,intent,language,text] of [
    ['Could you correct the grammar of this sentence: They writes.', 'proofread','en','They writes.'],
    ['Më korrigjo këtë fjali: They writes.', 'proofread','en','They writes.'],
    ['Të lutem, analizo këtë fjali në shqip: Unë lexoj.', 'analyze','sq','Unë lexoj.'],
    ['Please proofread this sentence “They writes.”', 'proofread','en','They writes.'],
    ['Could you analyze this Albanian sentence: Unë lexoj.', 'analyze','sq','Unë lexoj.']
  ]) {
    const result=resolveFutureIntent(query);assert.equal(result?.intent,intent);assert.equal(result?.language,language);assert.equal(result?.text,text);
  }
});
test('ambiguity and normal conversation do not call Future Core', async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:()=>{throw Error('unexpected network')}});
  assert.equal(await bridge({query:'Tell me how to proofread a letter'}),null);
  assert.equal(await bridge({query:'What is the Albanian language?'}),null);
  assert.match((await bridge({query:'Më korrigjo këtë fjali: Unë lexoj.'})).answer,/anglisht apo shqip/);
  assert.match((await bridge({query:'Proofread',token:'verified'})).answer,/provide the text/);
});
test('explicit follow-up reads context once and forwards only previous text',async()=>{
  let contextReads=0;
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
    assert.deepEqual(JSON.parse(opts.body),{text:'They writes.',language:'en'});
    return {ok:true,json:async()=>({language:'en',persisted:false,status:'corrected',text:'They write.',review_required:false})};
  }});
  const result=await bridge({query:'Correct the grammar of my previous sentence',token:'verified',getPrevious:async()=>{contextReads++;return 'Proofread: They writes.';}});
  assert.equal(contextReads,1);assert.match(result.answer,/They write\./);
});
test('missing or nested previous command does not forward anything',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:()=>{throw Error('unexpected network')}});
  for(const previous of [null,'Proofread my previous sentence']) {
    assert.match((await bridge({query:'Proofread my previous sentence',token:'verified',getPrevious:async()=>previous})).answer,/provide the text/);
  }
});
const userId='11111111-1111-4111-8111-111111111111',conversationId='22222222-2222-4222-8222-222222222222',operationId='33333333-3333-4333-8333-333333333333',previousId='44444444-4444-4444-8444-444444444444';
test('context read is restricted to authenticated owner, conversation and prior timestamps',async()=>{
  let calls=0;
  const auth=createPrivateChatAuthorization({supabaseUrl:'https://example.test',supabaseKey:'test-key',fetchImpl:async(url,opts)=>{
    calls++;
    const parsed=new URL(url);assert.equal(parsed.searchParams.get('user_id'),`eq.${userId}`);assert.equal(parsed.searchParams.get('conversation_id'),`eq.${conversationId}`);assert.equal(parsed.searchParams.get('role'),'eq.user');assert.equal(opts.headers.Authorization,'Bearer verified');
    const row={user_id:userId,conversation_id:conversationId,role:'user',operation_id:calls===1?operationId:previousId,created_at:calls===1?'2026-01-01T10:00:00Z':'2026-01-01T09:00:00Z',content:'They writes.'};
    if(calls===2)assert.equal(parsed.searchParams.get('created_at'),'lt.2026-01-01T10:00:00Z');
    return {ok:true,json:async()=>[row]};
  }});
  assert.equal(await auth.readPreviousUserText({token:'verified',userId,conversationId,operationId}),'They writes.');assert.equal(calls,2);
});
test('context rejects a row belonging to another owner',async()=>{
  const auth=createPrivateChatAuthorization({supabaseUrl:'https://example.test',supabaseKey:'test-key',fetchImpl:async()=>({ok:true,json:async()=>[{user_id:previousId,conversation_id:conversationId,role:'user',operation_id:operationId,created_at:'2026-01-01T10:00:00Z'}]})});
  await assert.rejects(auth.readPreviousUserText({token:'verified',userId,conversationId,operationId}),/Context access denied/);
});
test('new text intents are bilingual and explicitly scoped',()=>{
  for(const [q,operation,language] of [['Përmblidh këtë tekst: Raporti është gati.','summarize','sq'],['Summarize this document: The report is ready.','summarize','en'],['Ma bëj më profesional: S’kam kohë.','professionalize','sq'],['Ma bëj më profesional në anglisht: FYI, I can’t attend.','professionalize','en'],['Make this text more professional: FYI, I can’t attend.','professionalize','en']]){
    const r=resolveFutureIntent(q);assert.equal(r?.intent,operation);assert.equal(r?.language,language);
  }
});
test('extractive summary validates source offsets and does not invent text',async()=>{
  const source='First sentence. Second sentence.';
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
    assert.ok(url.endsWith('/v3/language/text'));assert.deepEqual(JSON.parse(opts.body),{text:source,language:'en',operation:'summarize'});
    return {ok:true,json:async()=>({contractVersion:'3.0.0',operation:'summarize',language:'en',persisted:false,status:'completed',method:'extractive',review_required:false,text:'First sentence.',evidence:[{start:0,end:15,text:'First sentence.'}]})};
  }});
  assert.match((await bridge({query:`Summarize this text: ${source}`,token:'verified'})).answer,/First sentence/);
});
test('summary rejects invented evidence',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'3.0.0',operation:'summarize',language:'en',persisted:false,status:'completed',method:'extractive',review_required:false,text:'Fake.',evidence:[{start:0,end:5,text:'Fake.'}]})})});
  await assert.rejects(bridge({query:'Summarize this text: Real text.',token:'verified'}),/Source span mismatch/);
});
test('professional rewrite reconstructs original source from edit evidence',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'3.0.0',operation:'professionalize',language:'en',persisted:false,status:'completed',method:'controlled_rewrite',review_required:false,text:'For your information, Alex arrives at 9.',changes:[{start:0,end:3,before:'FYI',after:'For your information'}]})})});
  assert.match((await bridge({query:'Make this text more professional: FYI, Alex arrives at 9.',token:'verified'})).answer,/Alex arrives at 9/);
});
test('Albanian clause explanation displays agreement and object',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({language:'sq',persisted:false,analysis:{tokens:[{token:'një',lexical_pos:'DET'}],clause:{clauses:[{subject:'unë',predicate:'lexoj',object:'një libër',agreement:true,pattern:'SVO'}],negated:[false]}}})})});
  const result=await bridge({query:'Analizo shqipen: Unë lexoj një libër.',token:'verified'});
  assert.match(result.answer,/një: përcaktor/);assert.match(result.answer,/Kundrinori: një libër/);
});
test('natural arithmetic and percentage intents are bounded',()=>{
  assert.equal(resolveFutureIntent('Sa bëjnë 25 + 17?')?.text,'25 + 17');
  assert.equal(resolveFutureIntent('What is 2*(3+4)?')?.text,'2*(3+4)');
  assert.equal(resolveFutureIntent('Sa është 20% e 150?')?.text,'20/100*150');
  assert.equal(resolveFutureIntent('What is climate change?'),null);
  assert.equal(resolveFutureIntent('Calculate the cost of my project'),null);
});
test('arithmetic routes to V4 and renders exact result',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
    assert.ok(url.endsWith('/v4/intelligence/reason'));assert.deepEqual(JSON.parse(opts.body),{text:'25 + 17',language:'sq',operation:'calculate'});
    return {ok:true,json:async()=>({contractVersion:'4.0.0',operation:'calculate',language:'sq',persisted:false,execution_authorized:false,status:'resolved',exact:true,method:'rational_arithmetic',result:'42',steps:[{left:'25',operator:'+',right:'17',result:'42'}]})};
  }});
  assert.match((await bridge({query:'Sa bëjnë 25 + 17?',token:'verified'})).answer,/Rezultati: 42/);
});
test('formal inference renders premises and limitation',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'4.0.0',operation:'infer',language:'sq',persisted:false,execution_authorized:false,status:'resolved',method:'formal_horn_inference',external_truth_verified:false,verified_derivation:true,goal:'b',proof:[{conclusion:'a',premises:[],rule_index:null},{conclusion:'b',premises:['a'],rule_index:0}]})})});
  assert.match((await bridge({query:'Arsyeto logjikisht: Faktet: a; Rregullat: a -> b; Qëllimi: b',token:'verified'})).answer,/Vlen vetëm për premisat/);
});
test('invalid upstream reasoning does not become a reply',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'4.0.0',operation:'calculate',language:'en',persisted:false,execution_authorized:true})})});
  await assert.rejects(bridge({query:'Calculate 2+2',token:'verified'}));
});
test('reasoning unsupported input returns a clear boundary',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:false,status:422})});
  assert.match((await bridge({query:'Calculate 1/0',token:'verified'})).answer,/Unsupported input/);
});
test('natural word problems and equations route without artificial command',()=>{
  for(const query of ['Kam 12 libra dhe blej 5 libra. Sa libra kam gjithsej?','I have 12 books and buy 5 books. How many books do I have in total?','Zgjidh ekuacionin 2x + 4 = 10','Solve this math problem: One item costs 5 euros.']) assert.equal(resolveFutureIntent(query)?.intent,'solve_problem');
  assert.equal(resolveFutureIntent('I have 12 books and like reading.'),null);
});
test('verified problem result is rendered with units and steps',async()=>{
  const query='Kam 12 libra dhe blej 5 libra. Sa libra kam gjithsej?';
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
    assert.ok(url.endsWith('/v5/intelligence/problem'));assert.deepEqual(JSON.parse(opts.body),{text:query,language:'sq'});
    return {ok:true,json:async()=>({contractVersion:'5.0.0',language:'sq',persisted:false,execution_authorized:false,status:'resolved',kind:'addition',result:'17',unit:'libra',steps:['12 + 5 = 17'],verified:true})};
  }});
  assert.match((await bridge({query,token:'verified'})).answer,/Përgjigjja: 17 libra/);
});
test('V5 context followup reads previous problem only',async()=>{
  const text='2x + 4 = 10';
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
    assert.equal(JSON.parse(opts.body).text,text);
    return {ok:true,json:async()=>({contractVersion:'5.0.0',language:'en',persisted:false,execution_authorized:false,status:'resolved',kind:'linear_equation',result:'3',unit:'x',steps:['10 - (4) = 6','6 / (2) = 3','2 × (3) + (4) = 10'],verified:true})};
  }});
  assert.match((await bridge({query:'Solve my previous equation',token:'verified',getPrevious:async()=>`Solve the equation ${text}`})).answer,/x = 3/);
});
test('unverified problem result fails closed',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'5.0.0',language:'en',persisted:false,execution_authorized:false,status:'resolved',verified:false})})});
  await assert.rejects(bridge({query:'Solve this math problem: 2x + 4 = 10',token:'verified'}));
});
test('unsupported word problem honestly abstains',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'5.0.0',language:'en',persisted:false,execution_authorized:false,status:'abstained',reason:'unsupported_problem'})})});
  assert.match((await bridge({query:'Solve this math problem: unavailable',token:'verified'})).answer,/cannot solve/);
});
test('natural bilingual paraphrases preserve payload exactly',()=>{
  for(const [query,intent,language] of [['A mund të ma korrigjosh këtë fjali në anglisht: They writes.','proofread','en'],['A mund të ma analizosh këtë fjali në shqip: Unë lexoj.','analyze','sq'],['Give me a brief summary of this text: The report is ready.','summarize','en'],['Could you make this text sound more professional: FYI, I cannot attend.','professionalize','en']]){
    const r=resolveConversationIntent(query);assert.equal(r?.intent,intent);assert.equal(r?.language,language);assert.ok(r?.text);
  }
});
test('clarification completion uses previous missing-input intent',async()=>{
  let reads=0;
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
    assert.ok(url.endsWith('/v1/language/proofread'));assert.deepEqual(JSON.parse(opts.body),{text:'They writes.',language:'en'});
    return {ok:true,json:async()=>({language:'en',persisted:false,status:'corrected',text:'They write.',review_required:false})};
  }});
  const result=await bridge({query:'Here is the text: They writes.',token:'verified',getPrevious:async()=>{reads++;return 'Proofread';}});
  assert.equal(reads,1);assert.match(result.answer,/They write/);
});
test('reuse the previous verified operation with new text',()=>{
  const current=resolveConversationIntent('Bëje edhe me këtë tekst: They writes.');
  assert.deepEqual(resolveContextualRequest(current,'Proofread: She writes.'),{intent:'proofread',language:'en',locale:'sq',text:'They writes.',previous:false});
});
test('contextual refinement only uses prior explicit text operations',()=>{
  const current=resolveConversationIntent('Bëje më profesional.');
  assert.deepEqual(resolveContextualRequest(current,'Proofread: FYI, I cannot attend.'),{intent:'professionalize',language:'en',locale:'sq',text:'FYI, I cannot attend.',previous:false});
  assert.equal(resolveContextualRequest(current,'Calculate 2+2'),null);
  assert.equal(resolveContextualRequest(current,'Bëje më profesional.'),null);
  assert.equal(resolveContextualRequest(current,'My unrelated private message'),null);
});
test('ambiguous references ask for clarification without upstream call',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:()=>{throw Error('unexpected network')}});
  assert.match((await bridge({query:'Here is the text: confidential note',token:'verified',getPrevious:async()=> 'Hello'})).answer,/unclear/);
  assert.match((await bridge({query:'Korrigjoje.',token:'verified',getPrevious:async()=> 'Analizo shqipen: Unë lexoj.'})).answer,/Nuk është e qartë/);
});
test('ordinary chat never reads context',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:()=>{throw Error('unexpected network')}});
  assert.equal(await bridge({query:'How are you?',token:'verified',getPrevious:()=>{throw Error('unexpected context read')}}),null);
});
test('multi-turn reuse retains the latest explicit operation across a chain',async()=>{
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
    assert.ok(url.endsWith('/v1/language/proofread'));assert.deepEqual(JSON.parse(opts.body),{text:'He walk.',language:'en'});
    return {ok:true,json:async()=>({language:'en',persisted:false,status:'corrected',text:'He walks.',review_required:false})};
  }});
  const result=await bridge({query:'Bëje edhe me këtë tekst: He walk.',token:'verified',getHistory:async()=>['Bëje edhe me këtë tekst: She write.','Here is the text: They writes.','Proofread']});
  assert.match(result.answer,/He walks/);
});
test('history stops at an unrelated message or unresolved pointer',()=>{
  const now=resolveConversationIntent('Bëje edhe me këtë tekst: He walk.');
  assert.equal(resolveContextualHistory(now,['Hello','Proofread: They writes.']),null);
  assert.equal(resolveContextualHistory(now,['Bëje edhe me këtë tekst: She write.']),null);
  assert.equal(resolveContextualHistory(now,Array(7).fill('Proofread: They writes.')),null);
});
test('new explicit operation supersedes earlier history',()=>{
  const now=resolveConversationIntent('Bëje edhe me këtë tekst: Raporti është gati.');
  assert.equal(resolveContextualHistory(now,['Përmblidh këtë tekst: Një tekst.','Proofread: They writes.']).intent,'summarize');
});
test('multi-turn history is not sent upstream wholesale',async()=>{
  let reads=0;
  const bridge=createFutureAIAdapter({enabled:true,fetchImpl:()=>{throw Error('unexpected network')}});
  assert.equal(await bridge({query:'Hello',token:'verified',getHistory:async()=>{reads++;return [];}}),null);
  assert.equal(reads,0);
  assert.match((await bridge({query:'Bëje edhe me këtë tekst: She write.',token:'verified',getHistory:async()=>['Unrelated note','Proofread: They writes.']})).answer,/Nuk është e qartë/);
});
test('contextual explanation refers to latest corrected source',async()=>{
 const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
  assert.ok(url.endsWith('/v8/language/explain'));assert.deepEqual(JSON.parse(opts.body),{text:'She write.',language:'en'});
  return {ok:true,json:async()=>({contractVersion:'8.0.0',language:'en',persisted:false,status:'corrected',review_required:false,text:'She writes.',edits:[{start:4,end:9,original:'write',replacement:'writes',code:'subject_verb_agreement'}]})};
 }});
 const result=await bridge({query:'Pse e korrigjove?',token:'verified',getHistory:async()=>['Bëje edhe me këtë tekst: She write.','Proofread: They writes.']});
 assert.match(result.answer,/write → writes/);assert.match(result.answer,/Përputhja e kryefjalës/);
});
test('explanation refuses mismatched source evidence',async()=>{
 const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'8.0.0',language:'en',persisted:false,status:'corrected',review_required:false,text:'They write.',edits:[{start:5,end:11,original:'fake',replacement:'write',code:'subject_verb_agreement'}]})})});
 await assert.rejects(bridge({query:'Explain the corrections: They writes.',token:'verified'}),/Invalid edit evidence/);
});
test('source question accepts an explicit source and question',async()=>{
 const text='Takimi bëhet të premten.';
 const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
  assert.ok(url.endsWith('/v9/language/question'));assert.deepEqual(JSON.parse(opts.body),{text,language:'sq',question:'Kur bëhet takimi?'});
  return {ok:true,json:async()=>({contractVersion:'9.0.0',language:'sq',persisted:false,status:'located',method:'exact_term_match',external_truth_verified:false,evidence:{start:0,end:Array.from(text).length,text}})};
 }});
 assert.match((await bridge({query:`Teksti: ${text}\nPyetja: Kur bëhet takimi?`,token:'verified'})).answer,/Takimi bëhet të premten/);
});
test('a followup source question reuses only the explicitly supplied text',()=>{
 const current=resolveConversationIntent('Sipas tekstit: Kur bëhet takimi?');
 const result=resolveContextualHistory(current,['Sipas tekstit: Ku është zyra?','Teksti: Takimi bëhet të premten.\nPyetja: Kur bëhet takimi?']);
 assert.equal(result?.text,'Takimi bëhet të premten.');assert.equal(result?.question,'Kur bëhet takimi?');
 assert.equal(resolveContextualHistory(current,['Hello','Teksti: Takimi bëhet të premten.\nPyetja: Kur bëhet takimi?']),null);
});
test('source evidence must be literal and abstentions are transparent',async()=>{
 const fake=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'9.0.0',language:'en',persisted:false,status:'located',method:'exact_term_match',external_truth_verified:false,evidence:{start:0,end:4,text:'Fake'}})})});
 await assert.rejects(fake({query:'Text: Real text.\nQuestion: What text?',token:'verified'}),/Invalid source evidence/);
 const abstain=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'9.0.0',language:'en',persisted:false,status:'abstained',reason:'missing_evidence'})})});
 assert.match((await abstain({query:'Text: Real text.\nQuestion: Where is the office?',token:'verified'})).answer,/could not locate/);
});
test('native lesson generation is explicit and verifies pinned checkpoint identity',async()=>{
 const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async(url,opts)=>{
  assert.ok(url.endsWith('/v10/language/lesson'));assert.deepEqual(JSON.parse(opts.body),{topic:'defining relative clauses',language:'en'});
  return {ok:true,json:async()=>({contractVersion:'10.0.0',language:'en',persisted:false,status:'generated',profile:'written-v5',model_revision:'sha256-911134441ed81f2fafb63aba624dc39191095781c9835e826da25e9c8586bad5',quality_gate:'matched_reviewed_lesson_reference',experimental:false,text:'A restrictive clause identifies which person or thing you mean.'})};
 }});
 assert.match((await bridge({query:'Më jep një mësim në anglisht mbi: defining relative clauses',token:'verified'})).answer,/Mësim i gjeneruar/);
});
test('unverified generation cannot become a reply',async()=>{
 const bridge=createFutureAIAdapter({enabled:true,fetchImpl:async()=>({ok:true,json:async()=>({contractVersion:'10.0.0',language:'en',persisted:false,status:'generated',profile:'experimental',text:'wrong'})})});
 await assert.rejects(bridge({query:'Generate an English writing lesson on defining relative clauses',token:'verified'}),/Invalid verified generation result/);
});
