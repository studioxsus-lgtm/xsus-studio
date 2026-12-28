// Isolated fault injection helper: creates real uncommitted disk state then
// waits to be killed by the parent. Never run on a live data directory.
import {openJobRegistry} from '../../job-registry.mjs';
import {createArtifactStorage} from '../../artifacts.mjs';
import {generateUnifiedProject} from '../../pipeline.mjs';
import {open,writeFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {join} from 'node:path';
const [directory,committed]=process.argv.slice(2),owner='owner';
const registry=await openJobRegistry({directory:join(directory,'registry')});
const details={name:'Interrupted QA',language:'en'};
const queued=await registry.create(owner,details,{stagedGeneration:true});
const running=await registry.create(owner,details,{stagedGeneration:true});await registry.transition(owner,running.id,0,'running');
const storage=createArtifactStorage({directory:join(directory,'artifacts'),verifyIdentity:async token=>({id:token})});
const project=generateUnifiedProject({name:'Interrupted QA',language:'en',pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Interrupted'}]}]});
await storage.save(owner,project,{recoveryId:running.id});
const path=join(directory,'versions',createHash('sha256').update(owner).digest('hex'),committed+'.json');
const lock=await open(path+'.lock','wx');const partial=await open(path+'.'+randomUUID()+'.tmp','wx');await partial.writeFile('{"partial":');await partial.sync();
await writeFile(join(directory,'registry',randomUUID()+'.tmp'),'[partial');
process.send({queued:queued.id,running:running.id});
setInterval(()=>{},1000);
