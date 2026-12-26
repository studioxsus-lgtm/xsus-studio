import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createProjectAccess,validateGrant,eligibleCollections} from '../project-access.mjs';
const a='111111111111111111111111',b='222222222222222222222222',c='333333333333333333333333',d='444444444444444444444444';
const schemas=[{id:a,schema:{access:'private',fields:[{type:'text'}],unique:[]}},{id:b,schema:{access:'private',fields:[{type:'reference',target:a}],unique:[]}},{id:c,schema:{access:'private',fields:[{type:'text'}],unique:['name']}},{id:d,schema:{access:'requests',fields:[{type:'text'}],unique:[]}}];
test('grant scope is closed over explicitly selected private references; clients cannot probe global unique keys',()=>{
 assert.deepEqual(eligibleCollections(schemas,'client').map(x=>x.id),[a]);assert.deepEqual(eligibleCollections(schemas,'employee').map(x=>x.id),[a,b,c]);
 assert.doesNotThrow(()=>validateGrant(schemas,'employee',[a,b]));assert.throws(()=>validateGrant(schemas,'employee',[b]));assert.throws(()=>validateGrant(schemas,'employee',[d]));assert.throws(()=>validateGrant(schemas,'employee',[a,a]));assert.throws(()=>validateGrant(schemas,'client',[b]));assert.throws(()=>validateGrant(schemas,'client',[c]));assert.throws(()=>validateGrant(schemas,'administrator',[a]));
});
test('grant store binds project, owner and exact saved revision; stale writes fail closed',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-access-test-'));t.after(()=>rm(directory,{force:true,recursive:true}));
 const service=createProjectAccess({directory}),id=randomUUID(),foreign=randomUUID(),owner=randomUUID(),accountId=randomUUID();
 const grant={action:'grant',accountId,role:'employee',collectionIds:[a],sourceRevision:1,expectedRevision:0,approved:true};
 assert.equal(await service.read(id),null);assert.equal((await service.read(id,owner)).revision,0);
 await assert.rejects(service.mutate(id,owner,2,schemas,grant));assert.equal(await service.read(id),null);
 const state=await service.mutate(id,owner,1,schemas,grant);assert.equal(state.revision,1);assert.deepEqual(state.members,[{accountId,role:'employee',collectionIds:[a],sourceRevision:1}]);
 await assert.rejects(service.mutate(id,owner,1,schemas,grant),/Revision conflict/);await assert.rejects(service.read(id,randomUUID()),/Not found/);
 const raw=await readFile(join(directory,id+'.json'),'utf8');await writeFile(join(directory,foreign+'.json'),raw);await assert.rejects(service.read(foreign),/Invalid project access storage/);
 const after=await createProjectAccess({directory}).read(id,owner);assert.deepEqual(after,state);
 const revoked=await service.mutate(id,owner,2,schemas,{action:'revoke',accountId,sourceRevision:2,expectedRevision:1,approved:true});assert.equal(revoked.members.length,0);
});
