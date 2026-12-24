const labels={
 'Business data changed; publish again to approve updated catalog content.':['Të dhënat e biznesit kanë ndryshuar; publiko përsëri për të miratuar përmbajtjen e përditësuar të katalogut.','Les données métier ont changé ; republiez pour approuver le contenu actualisé du catalogue.'],
 'Catalog photo unavailable or too large. Refresh and review the catalog.':['Fotoja e katalogut mungon ose është shumë e madhe. Rifresko dhe kontrollo katalogun.','Photo du catalogue indisponible ou trop volumineuse. Actualisez et vérifiez le catalogue.'],

 'Accept order requests without online payment.':['Prano porosi pa pagesë online.','Accepter les commandes sans paiement en ligne.'],
 'Order requests enabled (no payment)':['Porositë aktive (pa pagesë)','Commandes activées (sans paiement)'],
 'Order requests disabled':['Porositë joaktive','Commandes désactivées'],

 'Connect domain in XSUS Domain':['Lidh domain-in në XSUS Domain','Connecter le domaine dans XSUS Domain'],
 'Allow search engines to index this public website (optional).':['Lejo indeksimin nga motorët e kërkimit (opsionale).','Autoriser l’indexation par les moteurs de recherche (facultatif).'],
 'Search indexing permitted; discovery is not guaranteed.':['Indeksimi lejohet, por shfaqja në rezultate nuk garantohet.','Indexation autorisée ; la présence dans les résultats n’est pas garantie.'],
 'Search indexing not permitted.':['Indeksimi nuk lejohet.','Indexation non autorisée.'],
 'Search indexing not configured for this publication.':['Indeksimi nuk është konfiguruar për këtë publikim.','Indexation non configurée pour cette publication.'],
 'Open XML sitemap':['Hap hartën XML të website-it','Ouvrir le sitemap XML'],
 'Publish website':['Publiko website-in','Publier le site'],
 'Publication is public. Review every page before publishing. Only saved source is published; private messages and reservation records are never shared. Custom scripts and unsupported markup are not published.':['Publikimi është publik. Kontrollo çdo faqe para publikimit. Publikohet vetëm kodi i ruajtur; mesazhet dhe rezervimet private nuk ndahen. Skriptet e personalizuara dhe kodi i pambështetur nuk publikohen.','La publication est publique. Vérifiez chaque page avant de publier. Seule la source enregistrée est publiée ; les messages et réservations privés ne sont jamais partagés. Les scripts personnalisés et le code non pris en charge ne sont pas publiés.'],
 'I approve public access to this saved website.':['Miratoj aksesin publik në këtë website të ruajtur.','J’approuve l’accès public à ce site enregistré.'],
 'Include current catalog items, prices, stock, categories and linked photos in the public website.':['Përfshi artikujt, çmimet, stokun, kategoritë dhe fotot e lidhura të katalogut në website-in publik.','Inclure les articles, prix, stocks, catégories et photos associées du catalogue sur le site public.'],
 'Publish saved version':['Publiko versionin e ruajtur','Publier la version enregistrée'],
 'Refresh publication':['Rifresko publikimin','Actualiser la publication'],
 'Unpublish website':['Hiq website-in nga publikimi','Dépublier le site'],
 'Open public website':['Hap website-in publik','Ouvrir le site public'],
 'Not published':['I papublikuar','Non publié'],
 'Published version':['Versioni i publikuar','Version publiée'],
 'Saved version':['Versioni i ruajtur','Version enregistrée'],
 'Draft changes stay private until you publish again.':['Ndryshimet mbeten private derisa të publikosh përsëri.','Les modifications restent privées jusqu’à une nouvelle publication.'],
 'Contact requests':['Kërkesat e kontaktit','Demandes de contact'],
 'Reservation requests':['Kërkesat për rezervime','Demandes de réservation'],
 'Catalog items':['Artikujt e katalogut','Articles du catalogue'],
 'Configure booking capacity in Business dashboard first.':['Konfiguro kapacitetin te Paneli i administrimit fillimisht.','Configurez d’abord la capacité dans Fonctions du site.'],
 'No online payments. Reservation requests require owner confirmation.':['Nuk ka pagesa online. Kërkesat për rezervime duhet të konfirmohen nga pronari.','Aucun paiement en ligne. Les demandes de réservation nécessitent la confirmation du propriétaire.'],
 'Loading publication…':['Po ngarkohet publikimi…','Chargement de la publication…'],
 'Saving publication…':['Po ruhet publikimi…','Enregistrement de la publication…'],
 'Publication verified.':['Publikimi u verifikua.','Publication vérifiée.'],
 'Website is no longer public.':['Website-i nuk është më publik.','Le site n’est plus public.'],
 'Data changed. Refresh and review before publishing.':['Të dhënat ndryshuan. Rifresko dhe kontrollo para publikimit.','Les données ont changé. Actualisez et vérifiez avant de publier.'],
 'Publication failed. Check the saved source and refresh.':['Publikimi dështoi. Kontrollo kodin e ruajtur dhe rifresko.','Échec de la publication. Vérifiez la source enregistrée et actualisez.'],
 'Unsupported public source. Review custom markup.':['Kodi publik nuk mbështetet. Kontrollo kodin e personalizuar.','Source publique non prise en charge. Vérifiez le code personnalisé.']
};
export function mountPublication({document,container,app}){
 if(!app?.publication)return {translate(){},dispose(){}};
 const t=k=>(document.documentElement.lang==='sq'?labels[k]?.[0]:document.documentElement.lang==='fr'?labels[k]?.[1]:k)??k;
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy){e.dataset.publishCopy=copy;e.textContent=t(copy)}return e};
 const root=make('details');root.className='studio-publication';root.hidden=true;
 const status=make('p');status.setAttribute('role','status');
 const info=make('p'),features=make('p'),note=make('p','Publication is public. Review every page before publishing. Only saved source is published; private messages and reservation records are never shared. Custom scripts and unsupported markup are not published.');
 const approve=make('input'),catalog=make('input'),orders=make('input'),indexing=make('input');approve.type=catalog.type=orders.type=indexing.type='checkbox';
 const approvalLabel=make('label'),catalogLabel=make('label'),ordersLabel=make('label'),orderStatus=make('p'),indexLabel=make('label'),indexStatus=make('p');indexLabel.append(indexing,make('span','Allow search engines to index this public website (optional).'));approvalLabel.append(approve,make('span','I approve public access to this saved website.'));catalogLabel.append(catalog,make('span','Include current catalog items, prices, stock, categories and linked photos in the public website.'));
 ordersLabel.append(orders,make('span','Accept order requests without online payment.'));
 const publish=make('button','Publish saved version'),refresh=make('button','Refresh publication'),unpublish=make('button','Unpublish website');publish.type=refresh.type=unpublish.type='button';
 const sitemap=make('a','Open XML sitemap');sitemap.target='_blank';sitemap.rel='noopener noreferrer';sitemap.hidden=true;
 const domainLink=make('a','Connect domain in XSUS Domain');domainLink.className='studio-domain-link';
 const link=make('a','Open public website');link.target='_blank';link.rel='noopener noreferrer';link.hidden=true;
 root.append(make('summary','Publish website'),note,info,features,approvalLabel,catalogLabel,indexLabel,ordersLabel,publish,refresh,unpublish,link,domainLink,orderStatus,indexStatus,sitemap,make('p','No online payments. Reservation requests require owner confirmation.'),status);
 container.insertBefore(root,container.querySelector('.xsus-web-workspace'));
 let state=null,ops=null,busy=false,epoch=0,key=null,disposed=false,statusKey='';
 const setStatus=k=>{statusKey=k;status.textContent=t(k)};
 const clear=()=>{state=null;ops=null;approve.checked=catalog.checked=orders.checked=indexing.checked=false;link.hidden=sitemap.hidden=true;link.removeAttribute('href');sitemap.removeAttribute('href')};
 function render(){
  if(disposed)return;const s=app.workspace.snapshot(),next=s.id?s.id+':'+s.revision:null;
  if(next!==key){key=next;epoch++;busy=false;clear();setStatus('');if(root.open&&key)void load()}
  root.hidden=!s.id;
  domainLink.hidden=!s.id||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s.id);if(!domainLink.hidden)domainLink.href='domain.html?project='+encodeURIComponent(s.id)+'#connect-website';else domainLink.removeAttribute('href');
  const blocked=busy||s.busy||s.dirty||!!s.proposal;
  refresh.disabled=busy||!s.id;approve.disabled=blocked||!state||!ops;catalog.disabled=approve.disabled||!ops?.features.catalog;indexing.disabled=approve.disabled;orders.disabled=approve.disabled||!ops?.features.catalog||!catalog.checked;if(!catalog.checked)orders.checked=false;ordersLabel.hidden=!ops?.features.catalog;orderStatus.textContent=state?.published?t(state.features?.orders===true?'Order requests enabled (no payment)':'Order requests disabled'):'';
  publish.disabled=blocked||!state||!ops||!approve.checked;
  unpublish.disabled=busy||!state?.published;
  info.textContent=state?(state.published?t('Published version')+' '+state.sourceRevision+' · '+t('Saved version')+' '+s.revision+(state.sourceRevision!==s.revision?' · '+t('Draft changes stay private until you publish again.'):''):t('Not published')):'';
  if(state?.published&&state.features?.catalog&&ops&&state.operationsRevision!==ops.revision)info.textContent+=' · '+t('Business data changed; publish again to approve updated catalog content.');
  catalogLabel.hidden=!ops?.features.catalog;
  features.textContent=ops?[ops.features.contact?t('Contact requests'):null,ops.features.booking?(ops.capacity===null?t('Configure booking capacity in Business dashboard first.'):t('Reservation requests')):null,ops.features.catalog?t('Catalog items')+': '+ops.catalog.length:null].filter(Boolean).join(' · '):'';
  link.hidden=!state?.published;if(state?.published)link.href=app.publication.url(s.id,state.path);else link.removeAttribute('href');
  indexStatus.textContent=state?.published?t(state.indexable===true?'Search indexing permitted; discovery is not guaranteed.':state.indexable===false?'Search indexing not permitted.':'Search indexing not configured for this publication.'):'';
  const expectedSitemap='/sites/'+s.id+'/sitemap.xml';sitemap.hidden=!(state?.published&&state.indexable===true&&state.sitemapPath===expectedSitemap);
  if(!sitemap.hidden)sitemap.href=new URL('sitemap.xml',app.publication.url(s.id,state.path)).href;else sitemap.removeAttribute('href');
 }
 async function load(){
  const s=app.workspace.snapshot();if(disposed||busy||!s.id)return;const generation=++epoch;busy=true;clear();setStatus('Loading publication…');render();
  try{const [current,data]=await Promise.all([app.publication.get(s.id),app.operations.get(s.id)]);if(disposed||epoch!==generation)return;
   if(typeof current?.published!=='boolean'||(current.published&&(!Number.isSafeInteger(current.sourceRevision)||typeof current.release!=='string'))||!data?.features||!Array.isArray(data.catalog)||data.sourceRevision!==s.revision||!Number.isSafeInteger(data.revision))throw Error('Invalid publication response');
   if(current.published)app.publication.url(s.id,current.path);
   state=current;ops=data;catalog.checked=current.features?.catalog===true;orders.checked=current.features?.orders===true;indexing.checked=current.indexable===true;setStatus('');
  }catch{if(!disposed&&epoch===generation)setStatus('Publication failed. Check the saved source and refresh.')}
  finally{if(!disposed&&epoch===generation){busy=false;render()}}
 }
 async function mutate(action){
  const s=app.workspace.snapshot();if(disposed||busy||!state||!s.id||action==='publish'&&(s.busy||s.dirty||s.proposal||!approve.checked||!ops))return;
  const generation=++epoch;busy=true;setStatus('Saving publication…');render();
  try{const result=await app.publication.mutate(s.id,{action,expectedRelease:state.release??null,...(action==='publish'?{approved:true,includeCatalog:catalog.checked,...(orders.checked?{includeOrders:true}:{}),indexable:indexing.checked,sourceRevision:s.revision,operationsRevision:ops.revision}:{})});
   if(disposed||epoch!==generation)return;
   if(result?.published!==(action==='publish')||typeof result.release!=='string'||action==='publish'&&result.sourceRevision!==s.revision)throw Error('Invalid publication response');
   if(result.published)app.publication.url(s.id,result.path);
   state=result;approve.checked=false;catalog.checked=result.features?.catalog===true;orders.checked=result.features?.orders===true;indexing.checked=result.indexable===true;setStatus(result.published?'Publication verified.':'Website is no longer public.');
  }catch(e){if(!disposed&&epoch===generation){clear();setStatus(['Catalog image not found','Catalog image quota exceeded'].includes(e?.code)?'Catalog photo unavailable or too large. Refresh and review the catalog.':e?.status===409?'Data changed. Refresh and review before publishing.':e?.code==='Unsupported public source'?'Unsupported public source. Review custom markup.':'Publication failed. Check the saved source and refresh.')}}
  finally{if(!disposed&&epoch===generation){busy=false;render()}}
 }
 root.addEventListener('toggle',()=>{if(root.open&&!state)void load()});refresh.addEventListener('click',load);approve.addEventListener('change',render);catalog.addEventListener('change',render);indexing.addEventListener('change',render);catalog.addEventListener('change',render);orders.addEventListener('change',render);publish.addEventListener('click',()=>mutate('publish'));unpublish.addEventListener('click',()=>mutate('unpublish'));
 const off=app.workspace.subscribe(render);render();
 return {translate(){for(const e of root.querySelectorAll('[data-publish-copy]'))e.textContent=t(e.dataset.publishCopy);setStatus(statusKey);render()},dispose(){disposed=true;epoch++;off();root.remove()}};
}

