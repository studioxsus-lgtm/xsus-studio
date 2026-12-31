const codes={
 'conditional-workflow-branch':['Conditional workflow branch and atomic routing','Dega e kushtëzuar dhe kalimi atomik','Branche conditionnelle et routage atomique'],
 'conditional-workflow-coverage':['Both condition outcomes verified','Të dy rezultatet e kushtit u verifikuan','Les deux résultats de la condition ont été vérifiés'],
 'owner-report-results':['Generated server report results','Rezultatet e raporteve të serverit','Résultats des rapports du serveur'],
 'owner-report-access':['Owner report access protected','Aksesi i raportit i mbrojtur','Accès aux rapports protégé'],
 'source-contract':['Saved source contract','Kontrata e kodit të ruajtur','Contrat du code enregistré'],
 'fixture-runtime':['Isolated test setup','Përgatitja e testit të izoluar','Préparation du test isolé'],
 'anonymous-denied':['Anonymous access rejected','Aksesi anonim refuzuar','Accès anonyme refusé'],
 'foreign-owner-denied':['Other account rejected','Llogaria tjetër refuzuar','Autre compte refusé'],
 'ungranted-portal-denied':['Unauthorized portal rejected','Portali pa autorizim refuzuar','Portail non autorisé refusé'],
 'nonowner-access-denied':['Access administration protected','Administrimi i aksesit i mbrojtur','Administration des accès protégée'],
 'valid-create':['Valid record saved','Regjistri i vlefshëm u ruajt','Dossier valide enregistré'],
 'unknown-field-denied':['Unknown field rejected','Fusha e panjohur refuzuar','Champ inconnu refusé'],
 'unknown-reference-denied':['Unknown related record rejected','Regjistri i panjohur i lidhur refuzuar','Dossier lié inconnu refusé'],
 'derived-field-denied':['Forged calculated field rejected','Fusha e llogaritur e falsifikuar refuzuar','Champ calculé falsifié refusé'],
 'duplicate-denied':['Duplicate rejected','Dublikatë e refuzuar','Doublon refusé'],
 'stale-revision-denied':['Stale revision rejected','Versioni i vjetër refuzuar','Révision périmée refusée'],
 'manual-successor-denied':['Manual workflow creation rejected','Krijimi manual i fazës refuzuar','Création manuelle de l’étape refusée'],
 'workflow-stage':['Generated stage and copied fields','Faza automatike dhe fushat e kopjuara','Étape générée et champs copiés'],
 'workflow-edit-denied':['Workflow edit rejected','Ndryshimi i procesit refuzuar','Modification du processus refusée'],
 'approve-and-transition':['Approval, transition and replay','Miratimi, kalimi dhe ripërsëritja','Approbation, transition et rejeu'],
 'capacity-rejected':['Capacity excess rejected','Tejkalimi i kapacitetit refuzuar','Dépassement de capacité refusé'],
 'workflow-guard-rejected':['Workflow guard rejected invalid request','Kushti i procesit refuzoi kërkesën','Règle du processus : demande refusée'],
 'capacity-balance':['Stock and capacity balance','Bilanci i stokut dhe kapacitetit','Solde du stock et de la capacité'],
 'oversell-denied':['Overselling rejected','Tejkalimi i stokut refuzuar','Survente refusée'],
 'workflow-oversell-denied':['Workflow overselling rejected','Tejkalimi i stokut në proces refuzuar','Survente du processus refusée'],
 'cancel-releases-capacity':['Cancellation releases capacity','Anulimi liron kapacitetin','Annulation libère la capacité'],
 'employee-ungranted-collection':['Employee cannot write outside grant','Punonjësi nuk shkruan jashtë autorizimit','Employé limité aux droits accordés'],
 'employee-scope-and-revocation':['Employee scope and revocation','Kufizimi dhe heqja e aksesit','Périmètre et révocation employé'],
 'client-isolation':['Client record isolation','Izolimi i regjistrave të klientit','Isolation des dossiers du client'],
 'public-data-isolation':['Public data isolation','Mbrojtja e të dhënave private','Isolation des données privées'],
 'public-invalid-request':['Invalid visitor request rejected','Kërkesa publike e pavlefshme refuzuar','Demande publique invalide refusée'],
 'public-valid-request':['Valid visitor request accepted','Kërkesa publike e vlefshme u pranua','Demande publique valide acceptée'],
 'persistent-reload':['Persistent storage reload','Rifreskimi i ruajtjes në server','Rechargement du stockage persistant'],
};
const labels={
 title:['Automatic backend tests','Testimi automatik i backend-it','Tests automatiques du backend'],
 run:['Run automatic tests','Ekzekuto testet automatike','Lancer les tests automatiques'],
 note:['Tests use artificial records in an isolated copy of the saved website. No production data is changed; browser quality tests are separate.','Testet përdorin të dhëna artificiale në kopje të izoluar të website-it të ruajtur. Të dhënat reale nuk ndryshojnë; testet e shfletuesit janë veçmas.','Tests sur des données artificielles dans une copie isolée du site enregistré. Aucune donnée réelle n’est modifiée ; les tests navigateur sont distincts.'],
 passed:['Passed','Kaluan','Réussi'],failed:['Failed','Dështuan','Échec'],inconclusive:['Inconclusive','Të papërcaktuara','Non concluant'],not_applicable:['Not applicable','Nuk zbatohen','Non applicable'],running:['Testing saved version…','Duke testuar versionin e ruajtur…','Test de la version enregistrée…'],unavailable:['Tests unavailable. Save the project and retry.','Testet nuk janë të disponueshme. Ruaj projektin dhe provo përsëri.','Tests indisponibles. Enregistrez le projet et réessayez.'],
 version:['Saved version','Versioni i ruajtur','Version enregistrée'],
};
const reasons=new Set(['assertion_failed','sample_unavailable','dependency_unavailable','workflow_unreached','outside_capacity','not_applicable','schema_invalid','source_invalid','source_too_large','publication_unavailable','execution_failed','Business rule rejected','Duplicate collection value','Related record unavailable','Insufficient collection capacity','Collection quota exceeded','Invalid collection transition','Invalid collection data','Workflow source unavailable','Not found','Unauthorized','Revision conflict']);
const statuses=['passed','failed','inconclusive','not_applicable'];
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=100;
export function checkedCollectionQA(r,id,revision,mode='isolated-saved-source'){
 if(!r||r.version!==1||r.projectId!==id||r.sourceRevision!==revision||r.mode!==mode||r.productionDataChanged!==false||r.externalRequests!==false||!count(r.collections)||r.collections>4||!statuses.includes(r.status)||!Array.isArray(r.tests)||r.tests.length<1||r.tests.length>100||!r.counts||!['passed','failed','inconclusive','notApplicable'].every(k=>count(r.counts[k])))throw Error('Invalid collection test report');
 const totals={passed:0,failed:0,inconclusive:0,notApplicable:0};
 for(const t of r.tests){if(!t||!Object.hasOwn(codes,t.code)||!statuses.includes(t.status)||t.reason!==undefined&&!reasons.has(t.reason)||t.status==='passed'&&t.reason!==undefined||t.collectionId!==undefined&&(!/^[a-f0-9]{24}$/.test(t.collectionId)||typeof t.title!=='string'||t.title.length>80||typeof t.path!=='string'||! /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(t.path)))throw Error('Invalid collection test report');totals[t.status==='not_applicable'?'notApplicable':t.status]++}
 if(Object.keys(totals).some(k=>totals[k]!==r.counts[k])||r.status!==(totals.failed?'failed':totals.inconclusive?'inconclusive':totals.passed?'passed':'not_applicable'))throw Error('Invalid collection test report');
 return r
}
export function mountCollectionQA({document,container,app}){
 if(typeof app?.collections?.test!=='function')return {dispose(){},translate(){}};
 const win=document.defaultView,t=k=>(labels[k]??codes[k])?.[document.documentElement.lang==='sq'?1:document.documentElement.lang==='fr'?2:0]??k;
 const make=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=t(label);return e};
 const root=make('details');root.className='studio-operations studio-collection-qa';const summary=make('summary','title'),note=make('p','note'),button=make('button','run'),status=make('p'),rows=make('div');button.type='button';status.setAttribute('role','status');root.append(summary,note,button,status,rows);container.append(root);
 let disposed=false,busy=false,epoch=0,key=null,report=null,error=false;
 function render(){if(disposed)return;const s=app.workspace.snapshot();summary.textContent=t('title');note.textContent=t('note');button.textContent=t('run');button.disabled=busy||!s.id||s.revision<1||s.busy||s.dirty||!!s.proposal;
  status.textContent=busy?t('running'):error?t('unavailable'):report?t('version')+' '+report.sourceRevision+' · '+t(report.status):'';rows.replaceChildren();if(!report)return;
  rows.append(make('p',t('passed')+': '+report.counts.passed+' · '+t('failed')+': '+report.counts.failed+' · '+t('inconclusive')+': '+report.counts.inconclusive+' · '+t('not_applicable')+': '+report.counts.notApplicable));
  const list=make('ul');for(const test of report.tests){const line=make('li');line.textContent=t(test.status)+' · '+t(test.code)+(test.title?' · '+test.title+' ('+test.path+')':'')+(test.reason&&test.status!=='not_applicable'?' · '+test.reason:'');list.append(line)}rows.append(list)
 }
 async function start(){if(button.disabled||disposed)return;const s=app.workspace.snapshot(),turn=++epoch;busy=true;report=null;error=false;render();
  try{const r=await app.collections.test(s.id,{sourceRevision:s.revision});if(disposed||turn!==epoch)return;report=checkedCollectionQA(r,s.id,s.revision)}
  catch{if(disposed||turn!==epoch)return;error=true}
  finally{if(!disposed&&turn===epoch){busy=false;render()}}
 }
 function change(){const s=app.workspace.snapshot(),next=s.id+':'+s.revision;if(next!==key){key=next;epoch++;report=null;error=false;busy=false}render()}
 const off=app.workspace.subscribe(change);button.addEventListener('click',()=>void start());const observer=typeof win.MutationObserver==='function'?new win.MutationObserver(render):null;observer?.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});change();
 return {translate:render,dispose(){disposed=true;epoch++;observer?.disconnect();off?.();root.remove()}}
}
