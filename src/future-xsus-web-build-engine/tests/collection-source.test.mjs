import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseCollectionRequests,collectionSourceState,schemaFingerprint,validateCollectionValues} from '../collection-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {assertCalculatorsPreserved} from '../calculation-edits.mjs';
import {createCollectionStore} from '../collection-store.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures={
 sq:'Krijo website për aktivitet kulturor. Pa pagesa online.\nKoleksion të dhënash: Regjistrimet\nFushat: Emri = tekst; Email = email; Persona = numër i plotë 1-8; Seanca = zgjedhje(Mëngjes|Pasdite)\nAksesi: kërkesa publike\nRregullat: unik Email; maksimum 30',
 en:'Create a website for a repair shop. No online payments.\nData collection: Work requests\nFields: Customer = text; Email = email; Budget = decimal 0-1000; Date? = date\nAccess: public requests\nRules: unique Email; maximum 25',
 fr:'Créez un site professionnel pour un atelier. Sans paiement en ligne.\nCollection de données: Inventaire interne\nChamps: Article = texte; Quantité = entier 0-100; Catégorie = choix(Outil|Matière)\nAccès: privé\nRègles: unique Article; maximum 10'
};
const generate=(prompt,language)=>generateFromPrompt({name:'QA Collection',prompt,language},transport);
for(const [lang,prompt] of Object.entries(fixtures))test('compile declared schema '+lang,async()=>{
 const r=await generate(prompt,lang);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.publicationAuthorized,false);const files=r.result.project.files,state=collectionSourceState(files);
 assert(state.ok);assert.equal(state.records.length,1);const record=state.records[0];assert.equal(record.id,schemaFingerprint(record.schema));assert.equal(inspectPublicationSource(files,record.path).ok,true);assert.equal(record.schema.access,lang==='fr'?'private':'requests');
 const altered={...files,'index.html':files['index.html'].replace(record.id,'000000000000000000000000')};assert.equal(collectionSourceState(altered).ok,false);assert.equal(inspectPublicationSource(altered,'index.html').ok,false);
 assert.throws(()=>assertCalculatorsPreserved(files,altered,lang),/Clarification required/);
});
test('reject unknown types, duplicate aliases, optional unique, invalid rules and excluded forms',async()=>{
 const base='Create a website.\nData collection: Work\nFields: ';
 for(const prompt of [
 base+'Name = javascript\nAccess: public requests\nRules: maximum 20',
 base+'Name = text; Name = email\nAccess: private\nRules: maximum 20',
 base+'Name? = text\nAccess: private\nRules: unique Name; maximum 20',
 base+'Name = text\nAccess: private\nRules: maximum 999',
 base+'Name = text\nAccess: database admin\nRules: maximum 20',
 'Create a website. No forms.\nData collection: Work\nFields: Name = text\nAccess: public requests\nRules: maximum 20'
 ])assert.equal((await generate(prompt,'en')).status,'clarification_required',prompt);
});
test('validate typed values and reject forged fields, invalid dates and integer bounds',()=>{
 const schema=parseCollectionRequests(fixtures.en,'en').plans[0].schema;assert.deepEqual({...validateCollectionValues(schema,{customer:' A ',email:'QA@EXAMPLE.INVALID',budget:'12.5',date:'2030-01-02'})},{customer:'A',email:'qa@example.invalid',budget:12.5,date:'2030-01-02'});
 const good={customer:'A',email:'qa@example.invalid',budget:10,date:null};assert.deepEqual({...validateCollectionValues(schema,good)},good);
 for(const values of [{...good,budget:1001},{...good,budget:'1e2'},{...good,email:'invalid'},{...good,date:'2030-02-31'},{...good,customer:''},{...good,role:'admin'}])assert.throws(()=>validateCollectionValues(schema,values),/Invalid collection data/);
 const sq=parseCollectionRequests(fixtures.sq,'sq').plans[0].schema;assert.throws(()=>validateCollectionValues(sq,{emri:'A',email:'a@example.invalid',persona:1.5,seanca:'Mëngjes'}),/Invalid collection data/);
});
test('durable store enforces revision, uniqueness, request replay and schema archive',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-collections-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const project=randomUUID(),schema=parseCollectionRequests(fixtures.en,'en').plans[0].schema,record={id:schemaFingerprint(schema),schema,path:'index.html'},active=[record];let store=createCollectionStore({directory});
 const values={customer:'A',email:'a@example.invalid',budget:15,date:null},req={action:'create',collectionId:record.id,requestId:randomUUID(),expectedRevision:0,payload:{values}};
 const first=await store.mutate('owner',project,active,req);assert.equal(first.revision,1);assert.equal(first.collections[0].records.length,1);
 const replay=await store.mutate('owner',project,active,req);assert.equal(replay.replayed,true);assert.equal(replay.revision,1);
 await assert.rejects(store.mutate('owner',project,active,{...req,payload:{values:{...values,budget:20}}}),/Request ID conflict/);
 await assert.rejects(store.mutate('owner',project,active,{...req,requestId:randomUUID(),expectedRevision:1}),/Duplicate collection value/);
 await assert.rejects(store.mutate('owner',project,active,{...req,requestId:randomUUID(),payload:{values:{...values,email:'b@example.invalid'}}}),/Revision conflict/);
 store=createCollectionStore({directory});const archived=await store.get('owner',project,[]);assert.equal(archived.collections[0].active,false);assert.deepEqual(archived.collections[0].records,first.collections[0].records);
 assert.equal((await store.get('other',project,active)).collections[0].records.length,0);
 const id=first.collections[0].records[0].id;
 const approved=await store.mutate('owner',project,[],{action:'review',collectionId:record.id,requestId:randomUUID(),expectedRevision:1,payload:{id,status:'approved'}});assert.equal(approved.collections[0].records[0].status,'approved');
 await assert.rejects(store.mutate('owner',project,active,{action:'update',collectionId:record.id,requestId:randomUUID(),expectedRevision:2,payload:{id,values}}),/Invalid collection transition/);
 await assert.rejects(store.mutate('owner',project,active,{action:'delete',collectionId:record.id,requestId:randomUUID(),expectedRevision:2,payload:{id,approved:false}}),/approval required/);
 const removed=await store.mutate('owner',project,active,{action:'delete',collectionId:record.id,requestId:randomUUID(),expectedRevision:2,payload:{id,approved:true}});assert.equal(removed.collections[0].records.length,0);
});
test('simultaneous public requests cannot bypass uniqueness or capacity',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-collections-limit-'));t.after(()=>rm(directory,{recursive:true,force:true}));const store=createCollectionStore({directory}),project=randomUUID();
 const schema={...parseCollectionRequests(fixtures.en,'en').plans[0].schema,limit:1},record={id:schemaFingerprint(schema),schema,path:'index.html'};
 const values={customer:'A',email:'a@example.invalid',budget:20,date:null};
 const results=await Promise.allSettled([store.submit('owner',project,record,randomUUID(),values),store.submit('owner',project,record,randomUUID(),{...values,email:'b@example.invalid'})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected').length,1);assert.equal((await store.get('owner',project,[record])).collections[0].records.length,1);
});
