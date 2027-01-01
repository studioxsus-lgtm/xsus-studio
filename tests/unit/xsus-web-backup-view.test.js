// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {webcrypto,createHash} from 'node:crypto';
import {Blob} from 'node:buffer';
import {mountBackupView,checkedBackupIndex,verifyBackupBlob,checkedRecovery,checkedRecoveryTest} from '../../assets/js/xsus-web/workspace/backup-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',bid='33333333-3333-4333-8333-333333333333',tick=()=>new Promise(r=>setTimeout(r,0)),now=Date.now(),file=new Blob(['backup-fixture'],{type:'application/gzip'}),sha=createHash('sha256').update('backup-fixture').digest('hex');
const entry={id:bid,kind:'manual',createdAt:now,verifiedAt:now,bytes:file.size,rawBytes:24,sha256:sha,sections:9,summary:{sourceRevision:1,projectRevision:3,operationsRevision:1,collectionRevision:0,mediaRevision:0,versions:1,files:3,records:1,mediaItems:0,published:false}};
const recoveryResult={version:1,sourceProjectId:a,backupId:bid,publicationAuthorized:false,replayed:false,project:{id:b,status:'completed',name:'Backup QA (Recovered)',language:'en',recoveredFrom:{projectId:a,backupId:bid}},summary:entry.summary};
const drillResult={version:1,projectId:a,backupId:bid,sha256:sha,mode:'isolated-recovery',status:'passed',sourceRevision:1,restored:{versions:1,files:3,records:1,mediaItems:0},publication:{status:'passed',pages:2,rendered:2},productionDataChanged:false,externalRequests:false,publicationAuthorized:false};
function fixture(drill=drillResult){
 document.documentElement.lang='en';document.body.innerHTML='<div id="container"></div>';Object.defineProperty(window,'crypto',{value:webcrypto,configurable:true});
 let s={id:a,revision:1,dirty:false,busy:false},index={version:1,projectId:a,revision:0,automatic:{enabled:false,nextDueAt:null,lastAttempt:null,lastError:null},limits:{manual:3,automatic:2,maxArchiveBytes:16777216},backups:[]};const calls=[],downloads=[],listeners=new Set();
 const app={workspace:{snapshot:()=>s,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn)}},backups:{list:async id=>({...index,projectId:id,backups:id===a?index.backups:[]}),mutate:async(id,input)=>{calls.push({id,input});if(input.action==='recover')return recoveryResult;if(input.action==='verify-recovery')return drill;index.revision++;if(input.action==='create')index.backups=[entry];if(input.action==='automatic')index.automatic={...index.automatic,enabled:input.enabled,nextDueAt:input.enabled?now:null};if(input.action==='delete')index.backups=[];return structuredClone(index)},download:async()=>file}};
 const container=document.querySelector('#container'),view=mountBackupView({document,container,app,downloadFile:async(blob,name)=>downloads.push({blob,name})}),root=container.querySelector('details'),button=k=>[...root.querySelectorAll('button')].find(x=>x.textContent===k);root.open=true;root.dispatchEvent(new Event('toggle'));
 return {view,root,button,calls,downloads,change(p){s={...s,...p};for(const fn of listeners)fn()},open(){root.open=true;root.dispatchEvent(new Event('toggle'))}}
}
it('creates an exact saved private backup, validates the downloaded archive, verifies and explicitly deletes only the selected entry',async()=>{
 const f=fixture();try{await tick();await tick();expect(f.root.textContent).toContain('No backups yet.');f.button('Create manual backup').click();await tick();await tick();expect(f.calls[0]).toEqual({id:a,input:{action:'create',expectedRevision:0,expectedSourceRevision:1}});expect(f.root.textContent).toContain('Backup created and verified.');expect(f.root.textContent).toContain('Business records: 1');
 f.button('Verify backup').click();await tick();expect(f.calls.at(-1).input).toEqual({action:'verify',backupId:bid,sha256:sha});expect(f.root.textContent).toContain('Backup integrity verified.');
 f.button('Download backup').click();for(let i=0;i<20&&!f.downloads.length;i++)await tick();expect(f.downloads).toEqual([{blob:file,name:'xsus-backup-'+bid+'.json.gz'}]);expect(f.root.textContent).toContain('Backup downloaded and verified.');
 const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);f.button('Delete backup').click();expect(f.calls.at(-1).input.action).toBe('verify');confirm.mockReturnValue(true);f.button('Delete backup').click();await tick();expect(f.calls.at(-1).input).toEqual({action:'delete',expectedRevision:2,backupId:bid,sha256:sha,approved:true});expect(f.root.textContent).toContain('No backups yet.');confirm.mockRestore()
 }finally{f.view.dispose()}
});
it('blocks dirty source, supports explicit automatic rotation opt-in, and clears backups when switching projects',async()=>{
 const f=fixture();try{await tick();await tick();f.change({dirty:true});expect(f.button('Create manual backup').disabled).toBe(true);expect(f.root.textContent).toContain('Save your changes before creating a backup.');
 f.change({dirty:false});f.button('Enable daily backups (keep newest 2 automatic copies)').click();await tick();expect(f.calls.at(-1).input).toEqual({action:'automatic',expectedRevision:0,enabled:true,approved:true});expect(f.root.textContent).toContain('Automatic backups are enabled.');f.button('Disable daily backups').click();await tick();expect(f.calls.at(-1).input.enabled).toBe(false);
 f.button('Create manual backup').click();await tick();f.change({id:b});expect(f.root.open).toBe(false);f.open();await tick();await tick();expect(f.root.textContent).toContain('No backups yet.');expect(f.button('Download backup')).toBeUndefined()
 }finally{f.view.dispose()}
});
it('rejects malformed or foreign backup metadata and corrupted downloads',async()=>{
 const state={version:1,projectId:b,revision:0,automatic:{enabled:false,nextDueAt:null,lastAttempt:null,lastError:null},limits:{manual:3,automatic:2,maxArchiveBytes:16777216},backups:[]};
 expect(()=>checkedBackupIndex(state,a)).toThrow();await expect(verifyBackupBlob(new Blob(['wrong-fixture']),entry,webcrypto)).rejects.toThrow('Backup integrity failure');
});
it('browser client uses authenticated gzip download and rejects a different media type',async()=>{
 const calls=[];const client=createWebClient({baseUrl:'https://example.test',getToken:async()=> 'owner-token',fetchImpl:async(url,options)=>{calls.push({url:String(url),options});return new Response('backup-fixture',{headers:{'Content-Type':'application/gzip'}})}});
 const blob=await client.downloadBackup(a,bid);expect(blob.size).toBe(file.size);expect(calls[0].url).toBe('https://example.test/projects/'+a+'/backups/'+bid+'/download');expect(calls[0].options.headers.Authorization).toBe('Bearer owner-token');expect(calls[0].options.headers.Accept).toBe('application/gzip');
 const invalid=createWebClient({baseUrl:'https://example.test',getToken:async()=>'owner-token',fetchImpl:async()=>new Response('wrong',{headers:{'Content-Type':'text/html'}})});await expect(invalid.downloadBackup(a,bid)).rejects.toThrow('Invalid archive response')
});

it('recovery requires explicit confirmation, validates copy identity, and leaves original workspace open',async()=>{
 const f=fixture();try{await tick();await tick();f.button('Create manual backup').click();await tick();
 const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
 try{f.button('Recover as private copy').click();expect(f.calls.length).toBe(1);confirm.mockReturnValue(true);f.button('Recover as private copy').click();await tick();
 expect(f.calls.at(-1)).toEqual({id:a,input:{action:'recover',expectedRevision:1,backupId:bid,sha256:sha,approved:true}});
 expect(f.root.textContent).toContain('Recovered private project verified. The original is unchanged.');
 const link=f.root.querySelector('a');expect(link.getAttribute('href')).toBe('web.html?project='+b+'#xsus-ai-workspace');expect(f.root.textContent).toContain('Business records: 1');
 f.change({dirty:true});expect(f.button('Recover as private copy').disabled).toBe(true);f.change({id:b,dirty:false});expect(f.root.querySelector('a')).toBeNull()
 }finally{confirm.mockRestore()}
 }finally{f.view.dispose()}
});
it('rejects a recovery response that points at the original or another backup',()=>{
 expect(()=>checkedRecovery({...recoveryResult,project:{...recoveryResult.project,id:a}},a,entry)).toThrow();
 expect(()=>checkedRecovery({...recoveryResult,backupId:b},a,entry)).toThrow();
 expect(()=>checkedRecovery({...recoveryResult,publicationAuthorized:true},a,entry)).toThrow();
 expect(checkedRecovery(recoveryResult,a,entry).project.id).toBe(b)
});

it('tests recovery privately, validates real result and clears it on workspace switch',async()=>{
 const f=fixture();try{await tick();await tick();f.button('Create manual backup').click();await tick();f.button('Test recovery').click();await tick();
 expect(f.calls.at(-1)).toEqual({id:a,input:{action:'verify-recovery',expectedRevision:1,backupId:bid,sha256:sha}});
 expect(f.root.textContent).toContain('Recovery test passed. No project or public website was created.');expect(f.root.textContent).toContain('Temporary publication pages checked: 2/2');
 expect(f.root.querySelector('a')).toBeNull();f.change({id:b});expect(f.root.textContent).not.toContain('Temporary publication pages checked');
 }finally{f.view.dispose()}
});
it('does not claim publication success for blocked or forged recovery checks',async()=>{
 const blocked={...drillResult,publication:{status:'blocked',pages:0,rendered:0}};
 expect(checkedRecoveryTest(blocked,a,entry).publication.status).toBe('blocked');
 for(const bad of [{...drillResult,projectId:b},{...drillResult,productionDataChanged:true},{...drillResult,publicationAuthorized:true},{...drillResult,publication:{status:'passed',pages:2,rendered:1}}])expect(()=>checkedRecoveryTest(bad,a,entry)).toThrow('Backup integrity failure');
 const f=fixture(blocked);try{await tick();await tick();f.button('Create manual backup').click();await tick();f.button('Test recovery').click();await tick();expect(f.root.textContent).toContain('Private recovery passed; publication needs review.');expect(f.root.textContent).not.toContain('Recovery test passed. No project or public website was created.');}finally{f.view.dispose()}
});
