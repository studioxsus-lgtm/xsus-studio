// V9.9: a candidate may be repaired but is not saved or certified by static
// cleanliness. Bind before/after diagnoses to the exact candidate and retain
// the real browser and backend approval gates.
import {createHash} from 'node:crypto';
import {diagnoseSavedRevision} from './source-error-intelligence.mjs';
export const repairDigest=files=>createHash('sha256').update(JSON.stringify(Object.keys(files).sort().map(p=>[p,files[p]]))).digest('hex');
export function describeRepairCycle(original,candidate,revision,report){
 const before=diagnoseSavedRevision(original,revision),after=diagnoseSavedRevision(candidate,revision);
 const files=[...new Set([...Object.keys(original),...Object.keys(candidate)])].filter(p=>original[p]!==candidate[p]).sort();
 if(!report?.fixes?.length||!files.length||!before.complete||!after.complete||!before.findingCount||after.findings.some(f=>f.stage==='source')||!report.truncated&&files.some(p=>!report.fixes.some(f=>f.path===p)))throw Error('Repair diagnosis incomplete');
 return {version:1,sourceRevision:revision,mode:'diagnose-repair-retest',attempts:1,before,after,changedFiles:files,sourceDigest:repairDigest(original),candidateDigest:repairDigest(candidate),browserRequired:true,saved:false};
}
export function unresolvedTransferQuestion(files,revision,language){
 const diagnosis=diagnoseSavedRevision(files,revision),cases=diagnosis.findings.filter(f=>f.stage==='planning'&&f.code==='transfer_no_valid_witness');
 if(!cases.length)return null;
 const copy={
  en:['No changes were saved. The transfer needs an explicit business decision.','Specify the intended sending formula or receiving domain; the engine will not guess.','Observed rejected value'],
  sq:['Nuk u ruajt asnjë ndryshim. Kalimi kërkon një vendim të qartë biznesi.','Përcakto formulën dërguese ose kufirin pritës; motori nuk i hamendëson.','Vlera e refuzuar'],
  fr:['Aucune modification enregistrée. Le transfert requiert une décision métier explicite.','Indiquez la formule source ou le domaine destinataire ; le moteur ne les devinera pas.','Valeur rejetée observée']
 }[language]??[];
 return [copy[0],...cases.slice(0,4).map(f=>{const e=f.search.example;return f.path+' → '+f.target+(e?' · '+copy[2]+': '+e.field+' = '+e.value:'')}),copy[1]];
}
