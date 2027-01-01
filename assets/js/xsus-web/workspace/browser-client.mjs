import {verifyPublicRoutes} from './publication-verification.mjs?v=161';
export function createWebClient({baseUrl,getToken,fetchImpl=globalThis.fetch}={}){
 const base=new URL(baseUrl);
 if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash||typeof getToken!=='function'||typeof fetchImpl!=='function')throw TypeError('Invalid client configuration');
 const projectId=id=>{if(typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))throw TypeError('Invalid project ID');return id};
 const revisionId=(v,min=1)=>{if(!Number.isSafeInteger(v)||v<min||v>999999999999999)throw TypeError('Invalid revision');return v};
 const versionPath=id=>'/projects/'+projectId(id)+'/versions';
 async function request(path,{method='GET',body,binary=false}={}){
 const token=await getToken();
 if(typeof token!=='string'||!token||token.length>8192||/\s/.test(token))throw Error('Authentication required');
 const headers={Authorization:'Bearer '+token,Accept:binary==='gzip'?'application/gzip':binary?'application/zip':'application/json'};
 if(body!==undefined)headers['Content-Type']='application/json';
 const response=await fetchImpl(new URL(path,base),{method,headers,body:body===undefined?undefined:JSON.stringify(body),credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(90000)});
 if(!response.ok){const error=new Error('Website request failed');error.status=response.status;if([400,409,422,429,503,504,507].includes(response.status)){try{const detail=await response.json();if(response.status===422&&detail.error==='Clarification required'&&Array.isArray(detail.questions)&&detail.questions.length>0&&detail.questions.length<=10&&detail.questions.every(q=>typeof q==='string'&&q.trim()&&q.length<=1000)){error.code=detail.error;error.questions=detail.questions.map(q=>q.trim())}const capacityCodes={429:['Registry capacity exceeded','Attempt history capacity exceeded','Generation capacity exceeded','Rate limit exceeded','Rate capacity exceeded'],503:['Service capacity exceeded','Disk availability unknown'],504:['Generation timeout'],507:['Insufficient disk space','Quota exceeded']};if(capacityCodes[response.status]?.includes(detail.error)){error.code=detail.error;const retry=response.headers.get('retry-after');if(retry&&/^\d+$/.test(retry)&&Number(retry)<=120)error.retryAfter=Number(retry);const id=response.headers.get('x-request-id');if(id&&/^[a-f0-9-]{36}$/.test(id))error.requestId=id}if(['Unsupported contextual edit','Contextual reference needs a target','Invalid contextual target','Page already exists','Color contrast too low','No changes','No repair needed','Invalid source for contextual edit','Invalid contextual result','Insufficient capacity','Booking capacity not configured','Booking configuration has active reservations','Outside booking hours','Booking settings changed','Invalid booking hour','Ambiguous or nonexistent booking hour','Invalid business time zone','Invalid booking schedule','Revision conflict','Proposal expired','Proposal mismatch','Proposal verification required','Proposal quality blocked','New broken source dependencies','New invalid functional dependencies','Operational record quota exceeded','Collection quota exceeded','Insufficient collection capacity','Duplicate collection value','Invalid collection transition','Business rule rejected','Workflow source unavailable','Related record unavailable','Related record in use','Request ID conflict','Feature not available for this website','Unsupported public source','Backend publication verification failed','Publication verification failed','Smart publication expired','Smart publication verification required','Collection testing busy','Collection testing unavailable','Domain already reserved','Disconnect domain first','Subdomain already reserved','Disconnect subdomain first','Security audit unavailable','SEO audit limit exceeded','SEO repair blocked','Monitoring cooldown','Monitoring busy','Monitoring requires publication','Monitoring quota exceeded','Monitoring integrity failure','Backup busy','Backup limit reached','Backup too large','Backup quota exceeded','Backup integrity failure','Recovery unavailable','Project unavailable','Invalid subdomain transition','Subdomain capacity exceeded','Domain challenge expired','Invalid domain transition','Invalid project transition','Unpublish project first','Resolve active requests first','Media image already exists','Media library quota exceeded','Catalog image already exists','Catalog image in use','Catalog image not found','Catalog image quota exceeded','Active orders exist'].includes(detail.error))error.code=detail.error}catch{}}throw error}
 const type=response.headers.get('content-type')||'';
 if(binary){if(!type.startsWith(binary==='gzip'?'application/gzip':'application/zip'))throw Error('Invalid archive response');return response.blob()}
 if(!type.startsWith('application/json'))throw Error('Invalid JSON response');
 return response.json();
 }
 return Object.freeze({
 generate({name,prompt,language='en'}={}){if(typeof name!=='string'||!name.trim()||name.length>120||typeof prompt!=='string'||!prompt.trim()||prompt.length>12000||!['en','sq','fr'].includes(language))throw TypeError('Invalid website request');return request('/projects',{method:'POST',body:{name,prompt,language}})},
 list:()=>request('/projects'),
 storageUsage:()=>request('/project-storage'),
 optimizeStorage:after=>request('/project-storage',{method:'POST',body:{approved:true,...(after?{after}:{})}}),
 get:id=>request('/projects/'+projectId(id)),
 manageProject:(id,input)=>request('/projects/'+projectId(id)+'/manage',{method:'POST',body:input}),
 download:id=>request('/projects/'+projectId(id)+'/download',{binary:true}),
 getIntelligentSeo:id=>request('/projects/'+projectId(id)+'/seo-intelligence'),
 applyIntelligentSeo:(id,input)=>request('/projects/'+projectId(id)+'/seo-intelligence',{method:'POST',body:input}),
 getMonitoring:id=>request('/projects/'+projectId(id)+'/monitoring'),
 mutateMonitoring:(id,input)=>request('/projects/'+projectId(id)+'/monitoring',{method:'POST',body:input}),
 listBackups:id=>request('/projects/'+projectId(id)+'/backups'),
 mutateBackups:(id,input)=>request('/projects/'+projectId(id)+'/backups',{method:'POST',body:input}),
 downloadBackup:(id,backupId)=>request('/projects/'+projectId(id)+'/backups/'+projectId(backupId)+'/download',{binary:'gzip'}),
 proposeVersion(id,{name,prompt,files,expectedRevision,language='en',focus,verifyProposal}={}){
 if(typeof name!=='string'||!name.trim()||name.length>120||typeof prompt!=='string'||!prompt.trim()||prompt.length>12000||!['en','sq','fr'].includes(language)||!files||typeof files!=='object'||Array.isArray(files))throw TypeError('Invalid proposal');
 return request('/projects/'+projectId(id)+'/regenerate',{method:'POST',body:{name,prompt,files,expectedRevision:revisionId(expectedRevision,0),language,executionAllowed:false,...(verifyProposal===true?{verifyProposal:true}:{}),...(focus!==undefined?{focus}:{})}});
 },
 previewProposalQuality:(id,input)=>request('/projects/'+projectId(id)+'/regenerate/quality',{method:'POST',body:input}),
 getDomain:id=>request('/projects/'+projectId(id)+'/domain'),
 mutateDomain:(id,input)=>request('/projects/'+projectId(id)+'/domain',{method:'POST',body:input}),
 verifyPublicRelease:(id,state,prior)=>verifyPublicRoutes({baseUrl:base.href,id:projectId(id),state,fetchImpl,prior}),
 getPublication:id=>request('/projects/'+projectId(id)+'/publication'),
 checkPublication:(id,input)=>request('/projects/'+projectId(id)+'/publication/check',{method:'POST',body:input}),
 previewPublication:(id,input)=>request('/projects/'+projectId(id)+'/publication/preview',{method:'POST',body:input}),
 mutatePublication:(id,input)=>request('/projects/'+projectId(id)+'/publication',{method:'POST',body:input}),
 publicationUrl(id,path){const expected='/sites/'+projectId(id)+'/index.html';if(path!==expected)throw Error('Invalid public path');return new URL(expected,base).href},
 getMedia:id=>request('/projects/'+projectId(id)+'/media'),
 mutateMedia:(id,input)=>request('/projects/'+projectId(id)+'/media',{method:'POST',body:input}),
 getAnalytics:id=>request('/projects/'+projectId(id)+'/analytics'),
 getBusinessAccess:id=>request('/projects/'+projectId(id)+'/business-access'),
 mutateBusinessAccess:(id,input)=>request('/projects/'+projectId(id)+'/business-access',{method:'POST',body:input}),
 getBusinessPortal:id=>request('/projects/'+projectId(id)+'/business-portal'),
 mutateBusinessPortal:(id,input)=>request('/projects/'+projectId(id)+'/business-portal',{method:'POST',body:input}),
 getAccess:id=>request('/projects/'+projectId(id)+'/access'),
 mutateAccess:(id,input)=>request('/projects/'+projectId(id)+'/access',{method:'POST',body:input}),
 getPortal:id=>request('/projects/'+projectId(id)+'/portal'),
 mutatePortal:(id,input)=>request('/projects/'+projectId(id)+'/portal',{method:'POST',body:input}),
 testCollections:(id,input)=>request('/projects/'+projectId(id)+'/collection-tests',{method:'POST',body:input}),
 getGeneratedDashboard(id,key){if(typeof key!=='string'||! /^[a-z][a-z0-9_]{0,23}$/.test(key))throw TypeError('Invalid generated dashboard');return request('/projects/'+projectId(id)+'/generated-dashboards/'+key)},
 getGeneratedApi(id,key,page){if(typeof key!=='string'||! /^[a-z][a-z0-9_]{0,23}$/.test(key)||!Number.isInteger(page)||page<1||page>250)throw TypeError('Invalid generated API');return request('/projects/'+projectId(id)+'/generated-apis/'+key+'/pages/'+page)},
 getCollectionReport(id,collection,report){if(typeof collection!=='string'||! /^[a-f0-9]{24}$/.test(collection)||typeof report!=='string'||! /^[a-z][a-z0-9_]{0,23}$/.test(report))throw TypeError('Invalid report ID');return request('/projects/'+projectId(id)+'/collections/'+collection+'/reports/'+report)},
 getCollections:id=>request('/projects/'+projectId(id)+'/collections'),
 mutateCollections:(id,input)=>request('/projects/'+projectId(id)+'/collections',{method:'POST',body:input}),
 getOperations:id=>request('/projects/'+projectId(id)+'/operations'),
 mutateOperations:(id,input)=>request('/projects/'+projectId(id)+'/operations',{method:'POST',body:input}),
 listVersions:id=>request(versionPath(id)),
 getVersion:(id,revision)=>request(versionPath(id)+'/'+revisionId(revision)),
 saveVersion(id,files,expectedRevision,proposalId,qualityReceipt){if(!files||typeof files!=='object'||Array.isArray(files))throw TypeError('Invalid files');return request(versionPath(id),{method:'POST',body:{files,expectedRevision:revisionId(expectedRevision,0),...(proposalId?{proposalId}:{}),...(qualityReceipt?{qualityReceipt}:{})}})},
 clearProjectFocus:(id,expectedRevision)=>request('/projects/'+projectId(id)+'/memory/clear',{method:'POST',body:{expectedRevision:revisionId(expectedRevision)}}),
 restoreVersion:(id,revision,expectedRevision)=>request(versionPath(id)+'/'+revisionId(revision)+'/restore',{method:'POST',body:{expectedRevision:revisionId(expectedRevision,0)}})
 });
}
