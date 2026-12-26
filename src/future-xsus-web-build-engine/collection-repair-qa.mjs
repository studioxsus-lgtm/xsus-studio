// Retest only exact generated candidate bytes after the server independently
// reconstructs the repair. The ordinary QA runner uses disposable data.
import {collectionSourceState} from './collection-source.mjs';
import {runCollectionQA} from './collection-qa.mjs';
import {clarificationError} from './requirements-intent.mjs';

export const needsCollectionRetest=files=>{const s=collectionSourceState(files);return !s.ok||s.total>0};

function blocked(report,language){
 const copy={
  en:'Backend verification did not pass. No repair was saved; review the indicated rules rather than guessing a change.',
  sq:'Verifikimi i backend-it nuk kaloi. Nuk u ruajt asnjë riparim; kontrollo rregullat e treguara pa hamendësuar ndryshime.',
  fr:'La vérification du backend a échoué. Aucune réparation enregistrée ; vérifiez les règles indiquées sans deviner de modification.'
 }[language]??'Backend verification did not pass.';
 throw clarificationError([copy,...report.tests.filter(t=>['failed','inconclusive'].includes(t.status)).slice(0,8).map(t=>[t.path,t.code,t.reason].filter(Boolean).join(' · '))]);
}
export async function verifyCollectionRepair({original,candidate,projectId,sourceRevision,language,createRuntime}){
 if(!needsCollectionRetest(original)&&!needsCollectionRetest(candidate))return null;
 const args={projectId,sourceRevision,createRuntime};
 const before=await runCollectionQA({...args,files:original});
 const after=await runCollectionQA({...args,files:candidate});
 // A missing or untested backend cannot be represented as successfully repaired.
 if(after.status!=='passed'||after.collections<1||after.counts.failed||after.counts.inconclusive)blocked(after,language);
 return {version:1,mode:'isolated-repair-retest',before,after:{...after,mode:'isolated-repair-candidate'}};
}
export async function diagnoseCollectionRepair({files,projectId,sourceRevision,language,createRuntime}){
 if(!needsCollectionRetest(files))return;
 const report=await runCollectionQA({files,projectId,sourceRevision,createRuntime});
 if(report.status!=='passed')blocked(report,language);
}
