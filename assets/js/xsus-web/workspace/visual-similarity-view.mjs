// The server compares anonymized saved-source profiles owned by the account.
// Display only the bounded aggregate; never render peer names, IDs or source.
export function checkedVisualSimilarity(raw){
 if(raw===undefined)return null;const n=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
 if(!raw||raw.version!==1||raw.method!=='saved-source-visual-profile'||raw.scope!=='own-projects'||raw.publicAccess!==false||raw.threshold!==85||!n(raw.compared,10000)||!n(raw.unindexed,10000)||!n(raw.similar,raw.compared)||!(raw.compared===0?raw.nearest===null&&raw.structural===null: n(raw.nearest,100)&&n(raw.structural,100))||(raw.similar>0)!==(raw.nearest!==null&&raw.nearest>=raw.threshold))throw Error('Invalid visual similarity report');
 if(raw.compositionCompared!==undefined&&(!n(raw.compositionCompared,raw.compared)||raw.compositionCompared===0))throw Error('Invalid composition coverage');
 return {version:1,method:raw.method,scope:raw.scope,compared:raw.compared,unindexed:raw.unindexed,threshold:85,nearest:raw.nearest,structural:raw.structural,similar:raw.similar,publicAccess:false,...(raw.compositionCompared?{compositionCompared:raw.compositionCompared}:{})}
}
const copy={
 title:['Visual similarity','Ngjashmëria vizuale','Similarité visuelle'],
 compared:['Your compared projects','Projektet e tua të krahasuara','Vos projets comparés'],
 closest:['Closest visual similarity','Ngjashmëria më e afërt','Similarité visuelle la plus proche'],
 structure:['Structural similarity','Ngjashmëria strukturore','Similarité structurelle'],
 similar:['Very similar projects','Projekte shumë të ngjashme','Projets très similaires'],
 high:['A similar design was detected. Consider changing the layout and component structure, not only colors.','U identifikua një dizajn i ngjashëm. Ndrysho kompozimin dhe strukturën e komponentëve, jo vetëm ngjyrat.','Un design similaire a été détecté. Modifiez la disposition et la structure, pas seulement les couleurs.'],
 low:['No very similar project in the compared set.','Asnjë projekt shumë i ngjashëm në grupin e krahasuar.','Aucun projet très similaire dans le groupe comparé.'],
 none:['No comparable saved design yet.','Nuk ka ende dizajn të ruajtur për krahasim.','Aucun design enregistré comparable pour le moment.'],
 composition:['Advanced composition comparisons','Krahasime të kompozimit të avancuar','Comparaisons de composition avancée'],
 unindexed:['Projects without an indexed profile','Projekte pa profil të indeksuar','Projets sans profil indexé'],
 detail:['Estimate from saved HTML/CSS structure, not screenshots or a quality rating. Only your projects.','Vlerësim nga struktura e HTML/CSS të ruajtur, jo nga fotografitë e ekranit apo cilësia. Vetëm projektet e tua.','Estimation issue de la structure HTML/CSS enregistrée, ni captures d’écran ni note de qualité. Vos projets uniquement.']
};
export function visualSimilarityPanel(document,report){
 if(!report)return null;const lang=document.documentElement.lang,i=lang==='sq'?1:lang==='fr'?2:0,L=k=>copy[k][i];
 const e=(name,value)=>{const a=document.createElement(name);a.textContent=value;return a};
 const d=e('details','');d.className='studio-visual-similarity';d.append(e('summary',L('title')),e('p',L('compared')+': '+report.compared));
 if(report.compared){d.append(e('p',L('closest')+': '+report.nearest+'/100'),e('p',L('structure')+': '+report.structural+'/100'),e('p',L('similar')+': '+report.similar+' (≥ '+report.threshold+'/100)'),e('p',L(report.similar?'high':'low')))}else d.append(e('p',L('none')));
 if(report.compositionCompared)d.append(e('p',L('composition')+': '+report.compositionCompared+'/'+report.compared));
 if(report.unindexed)d.append(e('p',L('unindexed')+': '+report.unindexed));
 d.append(e('p',L('detail')));return d
}
