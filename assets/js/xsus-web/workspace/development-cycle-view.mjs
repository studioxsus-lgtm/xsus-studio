import {sourceDigest} from './self-repair-cycle-view.mjs?v=142';
import {checkedCollectionQA} from './collection-qa-view.mjs?v=161';
import {checkedDeliveryOptimization} from './delivery-optimization-contract.mjs?v=128';
const int=(n,max=100)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export async function checkedDevelopmentCycle(raw,before,after,plan,repairCycle,cryptoImpl=globalThis.crypto){
 if(raw===undefined)return null; // pre-V9.11 engine compatibility
 const invalid=()=>{throw Error('Invalid development cycle')};
 if(!raw||raw.version!==1||raw.mode!=='verified-development'||typeof raw.projectId!=='string'||! /^[a-f0-9-]{36}$/.test(raw.projectId)||!plan||raw.sourceRevision!==plan.sourceRevision||raw.saved!==false||raw.publicationAuthorized!==false||raw.browserRequired!==true||typeof raw.sourcePassed!=='boolean'||raw.repairAttempts!==(repairCycle?1:0)||raw.readyForBrowser!==plan.staticPassed)invalid();
 const [a,b]=await Promise.all([sourceDigest(before,cryptoImpl),sourceDigest(after,cryptoImpl)]);
 if(a!==raw.sourceDigest||b!==raw.candidateDigest)invalid();
 if(!raw.sourcePassed){if(raw.backend!==null||raw.optimization!==null||raw.readyForBrowser)invalid();return structuredClone(raw)}
 const backend=checkedCollectionQA(raw.backend,raw.projectId,raw.sourceRevision,'isolated-development-candidate');
 // Every canonical collection is a section with a generated ID.
 const ids=new Set(Object.entries(after).filter(([p])=>p.endsWith('.html')).flatMap(([,s])=>[...s.matchAll(/<section\b[^>]*\bid="xs-collection-([a-f0-9]{24})"/g)].map(m=>m[1])));
 if(backend.collections!==ids.size)invalid();
 const eligible=backend.status===(backend.collections?'passed':'not_applicable')&&!backend.counts.failed&&!backend.counts.inconclusive&&(!backend.collections||backend.counts.passed>0);
 if(raw.readyForBrowser!==eligible||!eligible&&!plan.issues.some(x=>x.code==='candidate_backend_failed'))invalid();
 if(!raw.optimization)invalid();
 checkedDeliveryOptimization(raw.optimization,raw.sourceRevision,plan.pages,raw.optimization.afterBytes);
 return structuredClone(raw)
}
export function checkedSavedDevelopment(value,revision,files){
 if(value===undefined)return null;
 if(!value||value.version!==1||value.baseRevision!==revision-1||! /^[a-f0-9]{64}$/.test(value.candidateDigest)||!['passed','not_applicable'].includes(value.backendStatus)||!int(value.backendChecks)||(value.backendStatus==='passed')!==(value.backendChecks>0)||!int(value.optimizedBytesSaved,1000000000)||!int(value.renderedPages)||value.renderedPages<1||value.renderedPages!==Object.keys(files).filter(p=>p.endsWith('.html')).length||value.proof!=='server-preflight-and-preview')throw Error('Invalid saved development proof');
 return value
}
const labels={
 title:['Development orchestrator','Orkestratori i zhvillimit','Orchestrateur de développement'],
 source:['Candidate source and dependencies','Kodi dhe varësitë e propozimit','Source et dépendances de la proposition'],
 passed:['Passed','Kaluan','Réussi'],blocked:['Blocked','Bllokuar','Bloqué'],
 backend:['Isolated candidate backend checks','Kontrolle të backend-it të propozimit në izolim','Tests backend isolés de la proposition'],
 na:['Not applicable','Nuk zbatohen','Non applicable'],skipped:['Not run','Nuk u ekzekutuan','Non exécutés'],
 failed:['Failed','Dështuan','Échec'],inconclusive:['Inconclusive','Të papërcaktuara','Non concluant'],
 optimize:['HTML delivery bytes saved','Bajt HTML të kursyer','Octets HTML économisés'],
 repair:['Known repair attempts','Përpjekje riparimi të njohur','Tentatives de réparation connues'],
 browser:['Real browser verification','Verifikim real në shfletues','Vérification réelle dans le navigateur'],
 wait:['Waiting for browser results','Në pritje të rezultateve të shfletuesit','En attente des résultats navigateur'],
 review:['Ready for approval; nothing has been saved or published.','Gati për miratim; asgjë nuk është ruajtur apo publikuar.','Prêt pour approbation ; rien n’a été enregistré ni publié.'],
 stop:['Cycle stopped. The saved version remains protected.','Cikli u ndal. Versioni i ruajtur mbetet i mbrojtur.','Cycle arrêté. La version enregistrée reste protégée.'],
 saved:['Saved development evidence','Provat e zhvillimit të ruajtur','Preuves de développement enregistrées'],
 rendered:['Server-rendered pages','Faqe të renderuara në server','Pages rendues par le serveur'],
 notice:['The server receipt confirms preflight and rendering, not an independent browser attestation. Publication is separate.','Prova e serverit konfirmon kontrollin dhe renderimin, jo certifikim të pavarur të shfletuesit. Publikimi është veçmas.','La preuve serveur confirme les contrôles et le rendu, pas une attestation navigateur indépendante. La publication est distincte.']
};
const locale=document=>document.documentElement.lang==='sq'?1:document.documentElement.lang==='fr'?2:0;
export function renderDevelopmentCycle(document,container,cycle,verification,passed){
 container.replaceChildren();container.hidden=!cycle;if(!cycle)return;
 const t=k=>labels[k][locale(document)],line=(key,value)=>{const p=document.createElement('p');p.textContent=t(key)+': '+value;container.append(p)},h=document.createElement('h3');h.textContent=t('title');container.append(h);
 line('source',t(cycle.sourcePassed?'passed':'blocked'));line('repair',cycle.repairAttempts);
 const b=cycle.backend;line('backend',!b?t('skipped'):b.status==='not_applicable'?t('na'):b.counts.passed+' '+t('passed')+' · '+b.counts.failed+' '+t('failed')+' · '+b.counts.inconclusive+' '+t('inconclusive'));
 if(cycle.optimization)line('optimize',cycle.optimization.beforeBytes+' → '+cycle.optimization.afterBytes+' ('+cycle.optimization.savedBytes+')');
 line('browser',passed?t('passed'):!cycle.readyForBrowser||verification&&verification.status!=='running'?t('blocked'):t('wait'));
 const status=document.createElement('p');status.setAttribute('role','status');status.textContent=t(passed?'review':!cycle.readyForBrowser||verification&&verification.status!=='running'?'stop':'wait');container.append(status)
}
export function savedDevelopmentPanel(document,evidence,revision){
 if(!evidence)return null;
 const t=k=>labels[k][locale(document)],section=document.createElement('section'),h=document.createElement('h3');h.textContent=t('saved')+' · '+revision;section.append(h);
 for(const text of [t('backend')+': '+(evidence.backendStatus==='not_applicable'?t('na'):evidence.backendChecks+' '+t('passed')),t('rendered')+': '+evidence.renderedPages,t('optimize')+': '+evidence.optimizedBytesSaved,t('notice')]){const p=document.createElement('p');p.textContent=text;section.append(p)}return section
}
