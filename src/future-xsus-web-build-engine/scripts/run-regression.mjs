// CI-only runner: keep the original two-worker limit, but identify and bound
// each file independently rather than buffering the whole regression behind a
// stuck child. A timed-out/missing/failed file fails CI; no automatic retries.
import {readdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../tests/',import.meta.url));
const files=(await readdir(root,{withFileTypes:true})).filter(f=>f.isFile()&&f.name.endsWith('.test.mjs')).map(f=>f.name).sort();
const timeoutMs=180000,maxOutput=4*1024*1024,totals={tests:0,pass:0,fail:0,cancelled:0,skipped:0,todo:0};
let cursor=0,bad=0;
function execute(name){
 return new Promise(resolve=>{
  console.log('START '+name);
  const started=performance.now();let output='',error='',timedOut=false,truncated=false;
  const child=spawn(process.execPath,['--test','--test-reporter=tap','--test-timeout=120000',join(root,name)],{stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32'});
  const terminate=()=>{try{if(process.platform!=='win32'&&child.pid)process.kill(-child.pid,'SIGKILL');else child.kill('SIGKILL')}catch{}};
  const timer=setTimeout(()=>{timedOut=true;terminate()},timeoutMs);
  const append=(which,chunk)=>{const s=chunk.toString();if(output.length+error.length+s.length>maxOutput){truncated=true;terminate();return}if(which==='out')output+=s;else error+=s};
  child.stdout.on('data',c=>append('out',c));child.stderr.on('data',c=>append('err',c));
  child.on('error',e=>{error+=String(e)});
  child.on('close',(code,signal)=>{
   clearTimeout(timer);
   const counts=Object.fromEntries(Object.keys(totals).map(k=>[k,Number(new RegExp('^# '+k+' (\\d+)$','m').exec(output)?.[1]??NaN)]));
   const valid=Object.values(counts).every(Number.isSafeInteger),pass=code===0&&!timedOut&&!truncated&&valid&&counts.tests>0&&counts.fail===0&&counts.cancelled===0&&counts.pass+counts.skipped+counts.todo===counts.tests;
   if(valid)for(const k of Object.keys(totals))totals[k]+=counts[k];
   if(!pass){bad++;console.error('FAIL '+name+' '+JSON.stringify({code,signal,timedOut,truncated,counts}));console.error(output);console.error(error)}
   else {console.log('PASS '+name+' '+JSON.stringify({...counts,ms:Math.round(performance.now()-started)}));for(const line of output.split('\n'))if(line.includes('XSUS_V11_LOAD_EVIDENCE'))console.log(line)}
   resolve()
  })
 })
}
if(!files.length)throw Error('No regression files');
await Promise.all(Array.from({length:2},async()=>{while(cursor<files.length)await execute(files[cursor++])}));
console.log('XSUS_REGRESSION_TOTAL '+JSON.stringify({files:files.length,failedFiles:bad,...totals}));
if(bad)process.exitCode=1;
