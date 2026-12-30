// V9.9: independently verify that the server-described candidate matches
// this exact saved revision, changed file set and diagnostic evidence.
// A static candidate is never labeled repaired until real browser QA passes.
import {checkedSourceIntelligence} from './error-intelligence-view.mjs?v=142';
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export async function sourceDigest(files,cryptoImpl=globalThis.crypto){
 const text=JSON.stringify(Object.keys(files).sort().map(p=>[p,files[p]]));
 const digest=await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function checkedRepairCycle(raw,before,after,report,plan,cryptoImpl=globalThis.crypto){
 if(raw===undefined)return null;
 const invalid=()=>{throw Error('Invalid autonomous repair evidence')};
 const changed=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(p=>before[p]!==after[p]).sort();
 if(!report||!plan?.required||!plan.staticPassed||!raw||raw.version!==1||raw.mode!=='diagnose-repair-retest'||raw.sourceRevision!==plan.sourceRevision||raw.attempts!==1||raw.browserRequired!==true||raw.saved!==false||!hex(raw.sourceDigest)||!hex(raw.candidateDigest)||!Array.isArray(raw.changedFiles)||JSON.stringify(raw.changedFiles)!==JSON.stringify(changed)||!changed.length)invalid();
 const prior=checkedSourceIntelligence(raw.before,raw.sourceRevision),next=checkedSourceIntelligence(raw.after,raw.sourceRevision);
 if(!prior?.complete||!next?.complete||prior.findingCount<1||next.findingCount!==0||next.truncated||plan.errorIntelligence&&JSON.stringify(plan.errorIntelligence)!==JSON.stringify(next)||!report.truncated&&changed.some(p=>!report.fixes.some(f=>f.path===p)))invalid();
 const [a,b]=await Promise.all([sourceDigest(before,cryptoImpl),sourceDigest(after,cryptoImpl)]);
 if(a!==raw.sourceDigest||b!==raw.candidateDigest)invalid();
 return {version:1,sourceRevision:raw.sourceRevision,mode:raw.mode,attempts:1,before:prior,after:next,changedFiles:changed,sourceDigest:a,candidateDigest:b,browserRequired:true,saved:false};
}
const copy={
 title:['Autonomous repair cycle','Cikli i riparimit autonom','Cycle de réparation autonome'],
 diagnose:['Findings before','Gjetje para riparimit','Problèmes avant'],
 candidate:['Findings after candidate repair','Gjetje pas riparimit të propozuar','Problèmes après réparation proposée'],
 files:['Changed files','Skedarë të ndryshuar','Fichiers modifiés'],
 before:['Diagnose → repair candidate → real browser retest → approval. The saved version is unchanged.','Diagnostikim → riparim i propozuar → ritestim real → miratim. Versioni i ruajtur nuk ndryshoi.','Diagnostic → réparation proposée → nouveau test réel → approbation. La version enregistrée reste inchangée.'],
 wait:['Static candidate ready. Browser retest still required.','Riparimi statik gati. Ende kërkohet ritestimi në shfletues.','Réparation statique prête. Nouveau test navigateur encore requis.'],
 pass:['Repair candidate passed the real retest. Review before saving.','Riparimi i propozuar kaloi ritestimin real. Kontrolloje para ruajtjes.','La réparation proposée a passé le nouveau test réel. Vérifiez avant d’enregistrer.'],
 stop:['Retest failed or was interrupted. The original saved version is protected.','Ritestimi dështoi ose u ndërpre. Versioni origjinal mbetet i mbrojtur.','Le nouveau test a échoué ou a été interrompu. La version originale reste protégée.']
};
export function renderRepairCycle(document,container,cycle,verification,passed=false){
 container.replaceChildren();container.hidden=!cycle;if(!cycle)return;
 const lang=document.documentElement.lang,l=lang==='sq'?1:lang==='fr'?2:0,t=k=>copy[k][l],make=(tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;return e};
 container.append(make('h3',t('title')),make('p',t('before')),make('p',t('diagnose')+': '+cycle.before.findingCount+' · '+t('candidate')+': '+cycle.after.findingCount+' · '+t('files')+': '+cycle.changedFiles.length));
 const status=passed?'pass':verification&&verification.status!=='running'?'stop':'wait';
 const result=make('p',t(status));result.className=passed?'studio-pub-ready':status==='stop'?'studio-pub-error':'';container.append(result);
}
