import {mountIntelligentSeo} from './intelligent-seo-view.mjs?v=137';
import {auditWebsiteSeo,readSeo,suggestSeo,writeSeo,optimizeWebsiteSeo} from './seo.mjs?v=42';
const labels={
 'SEO and performance':['SEO dhe performanca','SEO et performances'],
 'Technical audit of the saved website, not a search ranking or speed score.':['Kontroll teknik i website-it të ruajtur, jo renditje në kërkim ose rezultat shpejtësie.','Audit technique du site enregistré, pas un classement de recherche ni un score de vitesse.'],
 'Page':['Faqja','Page'],'SEO title':['Titulli SEO','Titre SEO'],'Meta description':['Përshkrimi SEO','Méta-description'],
 'Suggest from page content':['Sugjero nga përmbajtja e faqes','Suggérer depuis le contenu de la page'],
 'Save SEO details':['Ruaj të dhënat SEO','Enregistrer les détails SEO'],
 'Optimize metadata and mobile styles':['Optimizo metadata dhe pamjen për telefon','Optimiser les métadonnées et le mobile'],
 'Review and save a new version. Publish again to update live metadata. Search indexing is a separate choice under Publish website.':['Kontrollo dhe ruaj një version të ri. Publiko përsëri për të përditësuar metadata publike. Indeksimi është një zgjedhje më vete te Publiko website-in.','Vérifiez et enregistrez une nouvelle version. Publiez de nouveau pour actualiser les métadonnées. L’indexation est une option séparée dans Publier le site.'],
 'Pages checked':['Faqet e kontrolluara','Pages vérifiées'],'Pages without flagged issues':['Faqet pa probleme të shënuara','Pages sans problèmes signalés'],'Saved HTML':['HTML i ruajtur','HTML enregistré'],'No flagged issues':['Nuk ka probleme të shënuara','Aucun problème signalé'],
 missing_title:['Mungon titulli','Titre manquant'],long_title:['Titull i gjatë','Titre long'],duplicate_title:['Titull i përsëritur','Titre dupliqué'],missing_description:['Mungon ose përsëritet përshkrimi','Description manquante ou répétée'],long_description:['Përshkrim i gjatë','Description longue'],duplicate_description:['Përshkrim i përsëritur','Description dupliquée'],viewport:['Viewport për telefon','Viewport mobile'],heading:['Kontrollo titullin H1','Vérifier le titre H1'],language:['Gjuha e faqes','Langue de la page'],image_alt:['Foto pa përshkrim','Image sans description'],link:['Lidhje e pambështetur ose mungon','Lien absent ou non pris en charge'],large_page:['Faqe e rëndë','Page volumineuse'],
 'Saving SEO…':['Po ruhet SEO…','Enregistrement SEO…'],'SEO version saved.':['Versioni SEO u ruajt.','Version SEO enregistré.'],'No changes needed.':['Nuk duhen ndryshime.','Aucune modification nécessaire.'],'Could not save SEO. Check the fields and source.':['Nuk u ruajt SEO. Kontrollo fushat dhe kodin.','Échec de l’enregistrement SEO. Vérifiez les champs et la source.']
};
const enIssues={missing_title:'Missing title',long_title:'Long title',duplicate_title:'Duplicate title',missing_description:'Missing or repeated description',long_description:'Long description',duplicate_description:'Duplicate description',viewport:'Mobile viewport',heading:'Check H1 heading',language:'Page language',image_alt:'Image missing alt text',link:'Missing or unsupported link',large_page:'Large page'};
export function mountSeoView({document,container,workspace,intelligence,isBlocked=()=>false,onBusy=()=>{}}){
 if(typeof workspace?.replaceAndSave!=='function')return {render(){},translate(){},dispose(){}};
 const t=k=>(document.documentElement.lang==='sq'?labels[k]?.[0]:document.documentElement.lang==='fr'?labels[k]?.[1]:enIssues[k]??k)??k;
 const make=(tag,label)=>{const e=document.createElement(tag);if(label){e.dataset.seoCopy=label;e.textContent=t(label)}return e};
 const field=(k,e)=>{const l=make('label');l.append(make('span',k),e);return l};const button=k=>{const b=make('button',k);b.type='button';return b};
 const root=make('details');root.className='studio-seo';root.hidden=true;
 const page=make('select'),title=make('input'),description=make('textarea');title.maxLength=120;description.maxLength=250;description.rows=3;
 const suggest=button('Suggest from page content'),save=button('Save SEO details'),auto=button('Optimize metadata and mobile styles');const status=make('p');status.setAttribute('role','status');
 const report=make('div'),fields=make('div');fields.className='studio-seo-fields';report.className='studio-seo-report';
 fields.append(field('Page',page),field('SEO title',title),field('Meta description',description),suggest,save,auto);
 root.append(make('summary','SEO and performance'),make('p','Technical audit of the saved website, not a search ranking or speed score.'),report,fields,make('p','Review and save a new version. Publish again to update live metadata. Search indexing is a separate choice under Publish website.'),status);
 container.insertBefore(root,container.querySelector('.xsus-web-workspace'));
 let key=null,busy=false,intelBusy=false,disposed=false,saved=null,statusKey='';
 const intel=mountIntelligentSeo({document,container:root,workspace,intelligence,isBlocked:()=>busy||isBlocked(),onBusy(value){intelBusy=value;onBusy(value);render()}});
 const say=k=>{statusKey=k;status.textContent=t(k)};
 function loadFields(){const current=workspace.snapshot(),html=current.source?.files?.[page.value];if(!html)return;const m=readSeo(html);title.value=m.title;description.value=m.description}
 function render(force=false){if(disposed)return;const s=workspace.snapshot(),next=s.id?s.id+':'+s.revision+':'+s.source?.revision:null;
  if(next!==key){key=next;const previous=page.value;page.replaceChildren(...Object.keys(s.source?.files??{}).filter(p=>p.endsWith('.html')).map(p=>{const o=make('option');o.value=p;o.textContent=p;return o}));page.value=Object.hasOwn(s.source?.files??{},previous)?previous:'index.html';saved=s.source?.files??{};loadFields();if(!busy)say('')}
  root.hidden=!s.id;if(!s.id||!root.open)return;
  const audit=auditWebsiteSeo(saved??{}),ok=audit.filter(p=>p.issues.length===0).length;
  report.replaceChildren();const summary=make('p');summary.textContent=t('Pages checked')+': '+audit.length+' · '+t('Pages without flagged issues')+': '+ok;report.append(summary);
  for(const p of audit){const item=make('article'),label=make('strong'),meta=make('p'),issues=make('p');label.textContent=p.path;meta.textContent=t('Saved HTML')+': '+(p.bytes/1024).toFixed(1)+' KB';issues.textContent=p.issues.length?p.issues.map(t).join(' · '):t('No flagged issues');item.append(label,meta,issues);report.append(item)}
  const locked=busy||intelBusy||s.busy||s.dirty||!!s.proposal||isBlocked()||!page.value;page.disabled=title.disabled=description.disabled=suggest.disabled=save.disabled=auto.disabled=locked;save.disabled||=!title.value.trim()||!description.value.trim();intel.render()
 }
 suggest.addEventListener('click',()=>{try{const m=suggestSeo(workspace.snapshot().source.files[page.value]);title.value=m.title;description.value=m.description;render()}catch{say('Could not save SEO. Check the fields and source.')}});
 page.addEventListener('change',()=>{loadFields();render()});for(const input of [title,description])input.addEventListener('input',()=>{const s=workspace.snapshot();save.disabled=busy||intelBusy||s.busy||s.dirty||!!s.proposal||isBlocked()||!title.value.trim()||!description.value.trim()});
 async function run(kind){const s=workspace.snapshot();if(disposed||busy||intelBusy||isBlocked()||s.busy||s.dirty||s.proposal||!s.id)return;busy=true;onBusy(true);say('Saving SEO…');render();
  try{const files=s.source.files,next=kind==='auto'?optimizeWebsiteSeo(files):{...files,[page.value]:writeSeo(files[page.value],{title:title.value,description:description.value})};
   if(Object.keys(files).every(p=>files[p]===next[p])){say('No changes needed.');return}
   await workspace.replaceAndSave(next,s.source.revision,s.revision);if(!disposed)say('SEO version saved.')
  }catch{if(!disposed)say('Could not save SEO. Check the fields and source.')}finally{busy=false;onBusy(false);render()}
 }
 save.addEventListener('click',()=>run('page'));auto.addEventListener('click',()=>run('auto'));root.addEventListener('toggle',()=>{if(root.open)render()});const off=workspace.subscribe(()=>render());render();
 return {render,translate(){for(const e of root.querySelectorAll('[data-seo-copy]'))e.textContent=t(e.dataset.seoCopy);say(statusKey);intel.translate();render()},dispose(){disposed=true;off();intel.dispose();root.remove()}}
}
