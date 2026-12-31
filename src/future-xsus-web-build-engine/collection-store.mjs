import {workflowConditionMatches} from './workflow-condition.mjs';
import {validAdmissionConditions,admitConditions,planAdmissionCondition} from './collection-conditions.mjs';
import {workflowSource,workflowPayload} from './collection-workflow.mjs';
import {validAdmissionRules,admitRecord,planAdmissionRule} from './collection-admission.mjs';
import {capacityLedger} from './collection-capacity.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,open,rename,rm,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {schemaFingerprint,validCollectionSchema,validateCollectionValues} from './collection-source.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const maxRecords=500,maxSchemas=20,maxReceipts=1000,maxBytes=2_000_000;
const empty=()=>({version:1,revision:0,collections:[],receipts:[]});
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
// References are IDs, never copied private text. A target must exist and be
// approved in the same project/owner state. Archived records remain protected.
function verifyReferences(s,schema,values,active){
 for(const f of schema.fields.filter(f=>f.type==='reference')){
  const id=values[f.key];if(id===null)continue;
  const target=s.collections.find(c=>c.id===f.target),display=target?.schema.fields.find(x=>x.key===f.display);
  if(!display?.required||!['text','email'].includes(display.type)||!target.schema.unique.includes(f.display)||!target.records.some(r=>r.id===id&&r.status==='approved')||active&&!active.some(c=>c.id===f.target))throw Error('Related record unavailable');
 }
}
function linkedLookup(s,schema,active){
 return (f,values)=>{
  const via=schema.fields.find(x=>x.key===f.via&&x.type==='reference'&&x.required),target=s.collections.find(c=>c.id===via?.target),source=target?.schema.fields.find(x=>x.key===f.source);
  const targetRow=target?.records.find(r=>r.id===values[f.via]&&r.status==='approved');
  if(!source?.required||!['integer','decimal','computed','lookup'].includes(source.type)||!targetRow||active&&!active.some(c=>c.id===target.id))throw Error('Related record unavailable');
  return targetRow.values[f.source];
 };
}
function referenced(s,collectionId,recordId){return s.collections.some(c=>c.schema.fields.some(f=>f.type==='reference'&&f.target===collectionId&&c.records.some(r=>r.values[f.key]===recordId)))}
const normalized=x=>typeof x==='string'?x.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase():x;
const uniqueConflict=(schema,records,values,exclude)=>records.some(r=>r.id!==exclude&&(schema.unique.some(k=>normalized(r.values[k])===normalized(values[k]))||(schema.uniqueGroups??[]).some(group=>group.every(k=>normalized(r.values[k])===normalized(values[k])))));
function checkSchema(record){if(!record||schemaFingerprint(record.schema)!==record.id)throw TypeError('Invalid collection schema');return record}
function verifyState(s){
 if(!s||s.version!==1||!Number.isSafeInteger(s.revision)||s.revision<0||!Array.isArray(s.collections)||s.collections.length>maxSchemas||!Array.isArray(s.receipts)||s.receipts.length>maxReceipts||new Set(s.collections.map(c=>c.id)).size!==s.collections.length)throw Error('Invalid collection storage');
 let total=0;
 for(const c of s.collections){
  checkSchema(c);if(Object.hasOwn(c,'admissionConditions')&&!validAdmissionConditions(c.schema,c.admissionConditions))throw Error('Invalid collection storage');if(Object.hasOwn(c,'admissionRules')&&!validAdmissionRules(c.schema,c.admissionRules))throw Error('Invalid collection storage');if(!Array.isArray(c.records)||c.records.length>c.schema.limit||new Set(c.records.map(r=>r.id)).size!==c.records.length)throw Error('Invalid collection storage');total+=c.records.length;
  for(const r of c.records){if(!uuid(r.id)||!['pending','approved','rejected','cancelled'].includes(r.status)||r.status==='cancelled'&&!c.schema.allocations?.length||!['owner','visitor','member','workflow'].includes(r.origin)||(r.origin==='workflow')!==!!c.schema.workflow||(r.origin==='member'?(!uuid(r.actor)||!['employee','client'].includes(r.actorRole)):Object.hasOwn(r,'actor')||Object.hasOwn(r,'actorRole'))||!Number.isFinite(Date.parse(r.createdAt))||!Number.isFinite(Date.parse(r.updatedAt))||JSON.stringify(validateCollectionValues(c.schema,r.values,{stored:true,lookup:linkedLookup(s,c.schema)}))!==JSON.stringify(r.values)||uniqueConflict(c.schema,c.records,r.values,r.id))throw Error('Invalid collection storage')}
 }
 for(const c of s.collections)for(const r of c.records){
  verifyReferences(s,c.schema,r.values);
  if(c.schema.workflow){
   const source=s.collections.find(x=>x.id===workflowSource(c.schema)),origin=source?.records.find(x=>x.id===r.values[c.schema.workflow.via]);
   const expected=validateCollectionValues(c.schema,workflowPayload(c.schema,source?.schema,origin),{lookup:linkedLookup(s,c.schema)});
   if(JSON.stringify(expected)!==JSON.stringify(r.values))throw Error('Invalid collection storage')
  }
 }
 capacityLedger(s);
 if(total>maxRecords||s.receipts.some(r=>!uuid(r.id)||typeof r.digest!=='string'||! /^[a-f0-9]{64}$/.test(r.digest))||new Set(s.receipts.map(r=>r.id)).size!==s.receipts.length)throw Error('Invalid collection storage');
 return s;
}
export function createCollectionStore({directory,clock=Date.now}={}){
 if(typeof directory!=='string'||!directory||typeof clock!=='function')throw TypeError('Invalid collection storage');
 const root=resolve(directory),chains=new Map(),ruleReceipts=new Map();
 function location(owner,project){if(typeof owner!=='string'||!owner||owner.length>200||!uuid(project))throw TypeError('Invalid project identity');return join(root,hash(owner),project+'.json')}
 async function read(path){let raw;try{raw=await readFile(path,'utf8')}catch(e){if(e.code==='ENOENT')return empty();throw e}if(Buffer.byteLength(raw)>maxBytes)throw Error('Invalid collection storage');const {state,sha256}=JSON.parse(raw);if(hash(JSON.stringify(state))!==sha256)throw Error('Invalid collection storage');return verifyState(state)}
 function serial(path,fn){const work=(chains.get(path)??Promise.resolve()).then(fn),tail=work.catch(()=>{});chains.set(path,tail);void tail.finally(()=>{if(chains.get(path)===tail)chains.delete(path)});return work}
 async function write(path,s){
  verifyState(s);const raw=JSON.stringify({state:s,sha256:hash(JSON.stringify(s))});if(Buffer.byteLength(raw)>maxBytes)throw Error('Collection quota exceeded');
  await mkdir(resolve(path,'..'),{recursive:true,mode:0o700});const temp=path+'.'+randomUUID()+'.tmp';let file;try{file=await open(temp,'wx',0o600);await file.writeFile(raw);await file.sync();await file.close();file=null;await rename(temp,path)}finally{await file?.close();await rm(temp,{force:true})}
 }
 function view(s,active){const balance=capacityLedger(s,active),available=new Map(active.map(checkSchema).map(({id,schema,path})=>[id,{id,schema,path,active:true,records:[]}]));
  for(const c of s.collections){const current=available.get(c.id);available.set(c.id,{id:c.id,schema:c.schema,path:current?.path??null,active:!!current,...(c.admissionRules?{admissionRules:structuredClone(c.admissionRules)}:{}),...(c.admissionConditions?{admissionConditions:structuredClone(c.admissionConditions)}:{}),records:c.records.map(r=>{const availability=balance(c.id,r);return {...structuredClone(r),...(availability?{availability}:{})}})})}
  return {version:1,revision:s.revision,collections:[...available.values()]};
 }
 function find(s,active,id,create=false){const current=active.find(c=>c.id===id);let row=s.collections.find(c=>c.id===id);
  if(!row&&create&&current){if(s.collections.length>=maxSchemas)throw Error('Collection quota exceeded');row={id,schema:structuredClone(current.schema),records:[]};s.collections.push(row)}
  if(!row)throw Error('Not found');return {row,current};
 }
 function replay(s,requestId,digest){const prior=s.receipts.find(x=>x.id===requestId);if(prior&&prior.digest!==digest)throw Error('Request ID conflict');return !!prior}
 function remember(s,requestId,digest){s.revision++;s.receipts=[...s.receipts,{id:requestId,digest}].slice(-maxReceipts)}
 function add(s,row,values,origin,actor,actorRole){
  admitRecord(row.admissionRules,values);admitConditions(row.admissionConditions,values);
  if((origin==='workflow')!==!!row.schema.workflow)throw Error('Invalid collection transition');
  if(row.records.length>=row.schema.limit||s.collections.reduce((n,c)=>n+c.records.length,0)>=maxRecords)throw Error('Collection quota exceeded');
  if(uniqueConflict(row.schema,row.records,values))throw Error('Duplicate collection value');
  const now=new Date(clock()).toISOString();row.records.push({id:randomUUID(),values,status:'pending',origin,...(actor?{actor,actorRole}:{}),createdAt:now,updatedAt:now});
 }
 return Object.freeze({
  async get(owner,project,active){const path=location(owner,project);return serial(path,async()=>view(await read(path),active))},
  recoverNewProject(owner,project,snapshot){const path=location(owner,project);return serial(path,async()=>{
   try{await readFile(path);throw Error('Revision conflict')}catch(e){if(e.code!=='ENOENT')throw e}
   await write(path,structuredClone(snapshot));const result=await read(path);if(JSON.stringify(result)!==JSON.stringify(snapshot))throw Error('Backup integrity failure');return result
  })},
  discardRecovery(owner,project){const path=location(owner,project);return serial(path,async()=>{await rm(path,{force:true});const dir=resolve(path,'..');let files;try{files=await readdir(dir)}catch(e){if(e.code==='ENOENT')return;throw e}for(const name of files)if(name.startsWith(project+'.json.')&&name.endsWith('.tmp'))await rm(join(dir,name),{force:true})})},
  snapshotForOwner(owner,project){const path=location(owner,project);return serial(path,async()=>structuredClone(await read(path)))},
  mutate(owner,project,active,input,member=null){
   const path=location(owner,project);return serial(path,async()=>{
    if(!input||!uuid(input.requestId)||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||typeof input.collectionId!=='string'||!['create','update','review','delete','cancel','rule.propose','rule.apply'].includes(input.action))throw TypeError('Invalid collection request');
    const {action,collectionId,requestId,expectedRevision,payload}=input,digest=hash(JSON.stringify(member?[member.accountId,action,collectionId,payload]:[action,collectionId,payload]));const s=await read(path);
    if(member&&(!uuid(member.accountId)||!['employee','client'].includes(member.role)||!member.collectionIds.includes(collectionId)||!active.some(c=>c.id===collectionId)||!(member.role==='client'?['create']:['create','update','review']).includes(action)))throw Error('Not found');
    if(replay(s,requestId,digest))return {...view(s,active),replayed:true};
    if(s.revision!==expectedRevision)throw Error('Revision conflict');
    if(action==='rule.propose'||action==='rule.apply'){
     if(member||!Number.isSafeInteger(input.sourceRevision)||input.sourceRevision<1)throw Error('Not found');
     const current=active.find(c=>c.id===collectionId);
     if(!current||current.schema.access!=='private')throw Error('Not found');
     const existing=s.collections.find(c=>c.id===collectionId),rules=existing?.admissionRules??[],conditions=existing?.admissionConditions??[],records=existing?.records??[];
     if(action==='rule.propose'){
      if(!exact(payload,['prompt'])&&!(exact(payload,['prompt','policyVersion'])&&payload.policyVersion===2))throw TypeError('Invalid collection request');
      let result=planAdmissionRule(current.schema,rules,records,payload.prompt);
      if(payload.policyVersion===2&&result.status==='clarification')result=planAdmissionCondition(current.schema,conditions,records,payload.prompt);
      const base={version:1,revision:s.revision,collectionId,status:result.status};
      if(result.status==='clarification')return {...base,reason:result.reason};
      if(result.status==='unchanged')return {...base,change:result.change};
      const now=clock();for(const [k,v] of ruleReceipts)if(v.until<=now)ruleReceipts.delete(k);
      while(ruleReceipts.size>=500)ruleReceipts.delete(ruleReceipts.keys().next().value);
      const proposalId=randomUUID(),until=now+300000;
      ruleReceipts.set(proposalId,{path,collectionId,sourceRevision:input.sourceRevision,revision:s.revision,rules:result.rules??rules,conditions:result.conditions??conditions,conditional:!!result.conditions,until});
      return {...base,change:result.change,proposalId,expiresAt:new Date(until).toISOString()};
     }
     if(!exact(payload,['proposalId','approved'])||!uuid(payload.proposalId)||payload.approved!==true)throw TypeError('Invalid collection request');
     const p=ruleReceipts.get(payload.proposalId);
     if(!p||p.until<=clock())throw Error('Proposal expired');
     if(p.path!==path||p.collectionId!==collectionId||p.sourceRevision!==input.sourceRevision||p.revision!==s.revision)throw Error('Proposal mismatch');
     if(!validAdmissionRules(current.schema,p.rules)||!validAdmissionConditions(current.schema,p.conditions))throw TypeError('Invalid collection rules');
     const {row}=find(s,active,collectionId,true);
     if(p.conditional)row.admissionConditions=structuredClone(p.conditions);else row.admissionRules=structuredClone(p.rules);
     remember(s,requestId,digest);await write(path,s);ruleReceipts.delete(payload.proposalId);
     return {...view(s,active),replayed:false};
    }
    const {row,current}=find(s,active,collectionId,action==='create');
    if(action==='create'){if(row.schema.workflow)throw Error('Invalid collection transition');if(!current||!exact(payload,['values']))throw TypeError('Invalid collection request');const values=validateCollectionValues(row.schema,payload.values,{lookup:linkedLookup(s,row.schema,active)});verifyReferences(s,row.schema,values,active);add(s,row,values,member?'member':'owner',member?.accountId,member?.role)}
    else{
     const r=row.records.find(r=>r.id===payload?.id);if(!r)throw Error('Not found');
     if(action==='update'){if(row.schema.workflow||!current||r.status!=='pending'||!exact(payload,['id','values']))throw Error('Invalid collection transition');const values=validateCollectionValues(row.schema,payload.values,{lookup:linkedLookup(s,row.schema,active)});verifyReferences(s,row.schema,values,active);admitRecord(row.admissionRules,values);admitConditions(row.admissionConditions,values);if(uniqueConflict(row.schema,row.records,values,r.id))throw Error('Duplicate collection value');r.values=values;r.updatedAt=new Date(clock()).toISOString()}
     if(action==='review'){
      if(!exact(payload,['id','status'])||r.status!=='pending'||!['approved','rejected'].includes(payload.status))throw Error('Invalid collection transition');
      const successors=payload.status==='approved'?active.filter(c=>workflowSource(c.schema)===row.id&&workflowConditionMatches(c.schema.workflow.condition,r.values)):[];
      if(payload.status==='approved'&&(row.schema.allocations?.length||row.schema.workflow||successors.length)){if(!current)throw Error('Invalid collection transition');verifyReferences(s,row.schema,r.values,active)}
      // An employee cannot acquire write permissions to an ungranted stage as a side effect.
      if(member&&successors.some(c=>!member.collectionIds.includes(c.id)))throw Error('Not found');
      r.status=payload.status;r.updatedAt=new Date(clock()).toISOString();
      if(r.status==='approved'){
       capacityLedger(s,active);
       for(const destination of successors){
        const {row:target}=find(s,active,destination.id,true),values=validateCollectionValues(target.schema,workflowPayload(target.schema,row.schema,r),{lookup:linkedLookup(s,target.schema,active)});
        verifyReferences(s,target.schema,values,active);add(s,target,values,'workflow');
       }
      }
     }
     if(action==='cancel'){if(!row.schema.allocations?.length||r.status!=='approved'||!exact(payload,['id','approved'])||payload.approved!==true)throw Error('Invalid collection transition');if(referenced(s,row.id,r.id))throw Error('Related record in use');r.status='cancelled';r.updatedAt=new Date(clock()).toISOString()}
     if(action==='delete'){if(row.schema.workflow||row.schema.allocations?.length&&['approved','cancelled'].includes(r.status))throw Error('Invalid collection transition');if(!exact(payload,['id','approved'])||payload.approved!==true)throw TypeError('Collection deletion approval required');if(referenced(s,row.id,r.id))throw Error('Related record in use');row.records=row.records.filter(x=>x.id!==r.id)}
    }
    remember(s,requestId,digest);await write(path,s);return {...view(s,active),replayed:false};
   })
  },
  submit(owner,project,record,requestId,input){const path=location(owner,project);return serial(path,async()=>{
   checkSchema(record);if(record.schema.access!=='requests'||!uuid(requestId))throw TypeError('Invalid collection request');
   const values=validateCollectionValues(record.schema,input),digest=hash(JSON.stringify(['visitor',record.id,values])),s=await read(path);
   if(replay(s,requestId,digest))return {replayed:true};
   const {row}=find(s,[record],record.id,true);add(s,row,values,'visitor');remember(s,requestId,digest);await write(path,s);return {replayed:false};
  })}
 });
}
