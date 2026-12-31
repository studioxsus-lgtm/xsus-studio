// Explicit multilingual report descriptions become bounded, persisted query
// contracts, not executable instructions or guessed business statistics.
const grammar={
 en:{cue:/^(?:create|add|build) (?:an? )?(?:(?:owner|private|public) report|report (?:called|named))\b/u,
  report:/^(?:create|add|build) (?:an? )?(?:owner|private) report (?:called|named) (.+?) by (counting|summing|averaging|calculating the average of|minimizing|finding the minimum of|maximizing|finding the maximum of) (.+)$/u,
  numeric:/^(.+?) for (approved|pending|rejected|cancelled|all) records(?: grouped by (.+))?$/u,
  count:/^(approved|pending|rejected|cancelled|all) records(?: grouped by (.+))?$/u,
  operations:{counting:'count',summing:'sum',averaging:'average','calculating the average of':'average',minimizing:'minimum','finding the minimum of':'minimum',maximizing:'maximum','finding the maximum of':'maximum'},
  statuses:{approved:'approved',pending:'pending',rejected:'rejected',cancelled:'cancelled',all:'all'},
  help:'For a private report, specify its name, count/sum/average/minimum/maximum, exact numeric field, record status, and optionally a required choice or reference field for grouping.'},
 sq:{cue:/^(?:krijo|shto|nderto) (?:nje )?(?:raport privat|raport publik|raport me emrin)\b/u,
  report:/^(?:krijo|shto|nderto) (?:nje )?raport privat (?:me emrin|te quajtur) (.+?) duke (numeruar|mbledhur|mesatarizuar|llogaritur mesataren e|minimizuar|gjetur minimumin e|maksimizuar|gjetur maksimumin e) (.+)$/u,
  numeric:/^(.+?) per regjistrat (e miratuar|ne pritje|e refuzuar|e anuluar|e te gjitha gjendjeve)(?: te grupuar sipas (.+))?$/u,
  count:/^regjistrat (e miratuar|ne pritje|e refuzuar|e anuluar|e te gjitha gjendjeve)(?: te grupuar sipas (.+))?$/u,
  operations:{numeruar:'count',mbledhur:'sum',mesatarizuar:'average','llogaritur mesataren e':'average',minimizuar:'minimum','gjetur minimumin e':'minimum',maksimizuar:'maximum','gjetur maksimumin e':'maximum'},
  statuses:{'e miratuar':'approved','ne pritje':'pending','e refuzuar':'rejected','e anuluar':'cancelled','e te gjitha gjendjeve':'all'},
  help:'Për raport privat përcakto emrin, numërimin ose veprimin numerik, fushën, gjendjen e regjistrave dhe sipas dëshirës një fushë të detyrueshme zgjedhjeje ose lidhjeje për grupimin.'},
 fr:{cue:/^(?:creez|ajoutez|construisez) (?:un )?(?:rapport prive|rapport public|rapport nomme)\b/u,
  report:/^(?:creez|ajoutez|construisez) (?:un )?rapport prive (?:nomme|appele) (.+?) en (comptant|additionnant|moyennant|calculant la moyenne de|minimisant|trouvant le minimum de|maximisant|trouvant le maximum de) (.+)$/u,
  numeric:/^(.+?) pour les dossiers (approuves|en attente|refuses|annules|de tous les statuts)(?: regroupes par (.+))?$/u,
  count:/^les dossiers (approuves|en attente|refuses|annules|de tous les statuts)(?: regroupes par (.+))?$/u,
  operations:{comptant:'count',additionnant:'sum',moyennant:'average','calculant la moyenne de':'average',minimisant:'minimum','trouvant le minimum de':'minimum',maximisant:'maximum','trouvant le maximum de':'maximum'},
  statuses:{approuves:'approved','en attente':'pending',refuses:'rejected',annules:'cancelled','de tous les statuts':'all'},
  help:'Pour un rapport privé, indiquez le nom, le comptage ou calcul numérique, le champ exact, le statut des dossiers et éventuellement un champ de choix ou de référence obligatoire pour le regroupement.'}
};
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const reportCue=(s,l)=>grammar[l]?.cue.test(s)===true;
export const reportHelp=l=>grammar[l]?.help;
export function readNaturalReport(p,language,original){
 const g=grammar[language];if(!reportCue(p.s,language))return null;
 const m=g.report.exec(p.s);if(!m)throw Error('Incomplete report');
 const operation=g.operations[m[2]],body=(operation==='count'?g.count:g.numeric).exec(m[3]);if(!body)throw Error('Incomplete report');
 const status=g.statuses[body[operation==='count'?1:2]],field=operation==='count'?null:body[1],groupBy=body[operation==='count'?2:3]??null;
 return {title:original(p,g.report,1),operation,status,field,groupBy};
}
export function compileNaturalReports(drafts,fields,access,key){
 if(!drafts.length)return [];
 if(access!=='private'||drafts.length>3)throw Error('Owner-only reports');
 const resolve=raw=>{if(raw===null)return null;const matches=fields.filter(f=>fold(f.label)===raw||key(f.label)===raw);if(matches.length!==1)throw Error('Unknown report field');return key(matches[0].label)};
 return drafts.map(r=>({id:key(r.title),title:r.title,operation:r.operation,field:resolve(r.field),status:r.status,groupBy:resolve(r.groupBy)}));
}
