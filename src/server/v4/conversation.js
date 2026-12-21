// Pure, request-local renderer. No database IDs, arbitrary text or caller metadata in citations.
import vocabulary from './vocabulary.js';
const {nodes,labels,rules,days,retention}=vocabulary;
const langs=['sq','en','fr'];
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[-’']/g,' ').replace(/\s+/g,' ').trim();
const noun=s=>{
  const key=s.replace(/^(?:les|la|le|l|un|une|des|the|a|an) /,'');
  return Object.hasOwn(nodes,key) ? nodes[key] : null;
};
const patterns=[
  [/^cfare (?:kerkon|kerkojne) (.+)$/,0,'requires'],[/^cfare mbeshte(?:t|sin) (.+)$/,0,'supports'],
  [/^what (?:do|does) (.+) (?:require|need)$/,1,'requires'],[/^what (?:do|does) (.+) support$/,1,'supports'],
  [/^que necessite(?:nt)? (.+)$/,2,'requires'],[/^que soutie(?:nt|nnent) (.+)$/,2,'supports'],
  [/^si lidhe(?:t|n) (.+?) me (.+)$/,0,'path'],[/^how (?:is|are) (.+?) (?:linked|connected|related) to (.+)$/,1,'path'],
  [/^quel lien entre (.+?) et (.+)$/,2,'path']
];
function question(s){
  for(const [re,i,kind] of patterns){
    const m=re.exec(s);
    if(!m)continue;
    const a=noun(m[1]), b=m[2] && noun(m[2]);
    if(a && (kind!=='path'||(b && a!==b)))return {a,b,i,kind};
  }
  return null;
}
function claim(text,ref){
  for(const l of langs)for(const [phrase,relation,mode] of rules[l]){
    const split=text.indexOf(' '+phrase+' ');
    if(split<1)continue;
    let source=noun(text.slice(0,split)),target=noun(text.slice(split+phrase.length+2));
    if(!source||!target||source===target)continue;
    if(mode===2)[source,target]=[target,source];
    return {source,target,relation,negative:mode===1,ref};
  }
  return null;
}
const relationNames={requires:['kërkon','requires','nécessite'],supports:['mbështet','supports','soutient'],related:['lidhet me','is related to','est lié à']};
const pluralNames={requires:['kërkojnë','require','nécessitent'],supports:['mbështesin','support','soutiennent'],related:['lidhen me','are related to','sont liés à']};
function describe(e,i){
  const plural=['orders','tasks','payments','clients','bookings','notifications','reports'].includes(e.source.split('/')[1]);
  const verb=(plural?pluralNames:relationNames)[e.relation][i];
  const subject=labels[e.source][i], target=labels[e.target][i];
  const obj=i===0 ? ({Storage:'ruajtjen',Platform:'platformën',Access:'qasjen',Language:'gjuhën',
    'feature/menu':'menunë','feature/login':'hyrjen','feature/search':'kërkimin','feature/export':'eksportin',
    'feature/inventory':'inventarin','feature/app':'aplikacionin'}[e.target]||target) : target;
  if(i===2){
    const article=(k,v)=>['orders','tasks','payments','clients','bookings','notifications','reports'].includes(k.split('/')[1])?'les '+v:
      /^[aeiouàé]/.test(v)?'l’'+v:(['Platform','Language','feature/search','feature/login'].includes(k)?'la ':'le ')+v;
    return (article(e.source,subject)+' '+verb+' '+article(e.target,obj)).replace(' à les ',' aux ').replace(' à le ',' au ');
  }
  return subject+' '+verb+' '+obj;
}
function result(i,answer,source,refs=[]){
  return {answer,source,language:langs[i],metadata:{engine:'xsus-v4.60',references:refs}};
}
function policy(q){
  const i=['si i vlereson xsus ai burimet','how does xsus ai assess sources','comment xsus ai evalue les sources'].indexOf(q);
  if(i>=0)return result(i,[
    `Për një lidhje të re, filtri i XSUS AI kërkon të paktën dy familje burimesh. Secila duhet të ketë verifikime pozitive për të paktën tri çifte të tjera gjatë ${days} ditëve të fundit dhe asnjë vlerësim negativ.`,
    `For a new link, XSUS AI requires at least two source families. Each needs positive checks on at least three other pairs in the last ${days} days and no adverse checks.`,
    `Pour un nouveau lien, XSUS AI exige au moins deux familles de sources. Chacune doit avoir des contrôles positifs sur au moins trois autres paires en ${days} jours, sans résultat défavorable.`
  ][i]+' [VIII.54–55]','xsus-policy',['VIII.54','VIII.55']);
  const j=['sa ndryshime ruan xsus ai','how many changes does xsus ai retain','combien de modifications conserve xsus ai'].indexOf(q);
  if(j>=0)return result(j,[
    `Historiku i lidhjeve ruan deri në ${retention} grupe ndryshimesh për përdorues dhe projekt.`,
    `Relationship history retains up to ${retention} batches per user and project.`,
    `L’historique des liens conserve jusqu’à ${retention} lots par utilisateur et par projet.`
  ][j]+' [VIII.52]','xsus-policy',['VIII.52']);
  return null;
}
function route(edges,{a,b,kind}){
  if(kind!=='path')return edges.filter(e=>e.source===a && e.relation===kind).slice(0,6);
  const seen=new Set([a]),queue=[[a,[]]];
  for(const [from,path] of queue){
    if(path.length>=3)continue;
    for(const edge of edges){
      if(edge.source!==from||seen.has(edge.target))continue;
      const next=[...path,edge];
      if(edge.target===b)return next;
      seen.add(edge.target);
      queue.push([edge.target,next]);
    }
  }
  return [];
}
const split=s=>s.split(/(?<=[.!?])\s+/).map(x=>normalize(x).replace(/[.!]$/,'').trim());
const asQuestion=s=>s.replace(/\?$/,'').trim();
export function converse(query,history=[],trustedEdges=[]){
  if(typeof query!=='string'||query.length>1500||!Array.isArray(history))return null;
  const parts=split(query),q=asQuestion(parts.pop());
  if(!q||parts.length>16)return null;
  const info=!parts.length && policy(q);
  if(info)return info;
  let request=question(q);
  const recent=[];
  for(const s of history.slice(-6).reverse()){
    if(typeof s!=='string'||s.length>1500)break;
    recent.unshift(s);
  }
  const follow=/^(po|what about|et) (.+)$/.exec(q);
  if(!request && follow && noun(follow[2]) && recent.length){
    const prior=question(asQuestion(split(recent.at(-1)).at(-1)));
    if(prior && prior.kind!=='path')request={...prior,a:noun(follow[2]),i:['po','what about','et'].indexOf(follow[1])};
  }
  if(!request)return null;
  const {i,kind}=request;
  const claims=[];
  function append(items,index){
    const parsed=items.map((s,k)=>claim(s,`M${index}.${k+1}`));
    if(parsed.some(e=>!e))return false;
    claims.push(...parsed);
    return true;
  }
  if(parts.length && !append(parts,0))return null;
  if(!parts.length){
    for(let n=1;n<=recent.length;n++){
      const items=split(recent.at(-n));
      if(items.length>16)break;
      if(question(asQuestion(items.at(-1))))items.pop();
      if(!append(items,n))break;
    }
  }
  const verified=route(trustedEdges,request);
  const evidence=verified.length ? verified : route(claims.filter(e=>!e.negative),request);
  const conflict=claims.some(e=>e.negative && evidence.some(x=>x.source===e.source&&x.target===e.target&&x.relation===e.relation));
  if(conflict)return result(i,['Pohimet kundërshtojnë njëri-tjetrin. Cili është i saktë?','The statements conflict. Which is correct?','Les affirmations se contredisent. Laquelle est correcte ?'][i],'conflict');
  if(!evidence.length){
    if(!claims.length && !trustedEdges.length)return null;
    return result(i,['Nuk gjeta prova të mjaftueshme për këtë lidhje.','There is insufficient evidence for this link.','Les éléments disponibles ne suffisent pas pour établir ce lien.'][i],'insufficient');
  }
  const refs=[],lines=[],seen=new Set();
  for(const e of evidence){
    const key=e.source+'|'+e.relation+'|'+e.target;
    if(seen.has(key))continue;
    seen.add(key);
    const citations=e.ref?[e.ref]:e.sources.slice(0,3).map(s=>'r'+e.revision+'/'+s);
    refs.push(...citations);
    const sentence=describe(e,i);
    lines.push(sentence[0].toUpperCase()+sentence.slice(1)+'. ['+citations.join(', ')+']');
  }
  const lead=verified.length?['Sipas lidhjeve të verifikuara në projekt','From reviewed project links','D’après les liens vérifiés du projet']:
    ['Sipas pohimeve të tua','Based on your statements','D’après vos indications'];
  const note=kind==='path'&&lines.length>1?['Kjo është një lidhje e tërthortë.','This is an indirect link.','Ce lien est indirect.'][i]:'';
  return result(i,[lead[i],...lines,note].filter(Boolean).join('\n'),verified.length?'reviewed-graph':'user-statements',refs);
}

export function needsGraph(query){
  if(typeof query!=='string'||query.length>1500)return false;
  const items=split(query);
  if(items.length!==1)return false;
  const q=asQuestion(items[0]);
  return Boolean(question(q)||/^(po|what about|et) (.+)$/.test(q)&&noun(q.split(/^(?:po|what about|et) /)[1]));
}
