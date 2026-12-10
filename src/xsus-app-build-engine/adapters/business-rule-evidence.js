const markers={
 en:/\b(?:if|unless|only when|before|after|at least|at most)\b/iu,
 sq:/\b(?:nëse|vetëm kur|përpara|pas|të paktën|maksimumi)\b/iu,
 fr:/\b(?:si|sauf si|seulement quand|avant|après|au moins|au maximum)\b/iu
};
export function reviewBusinessRules(evidence,moduleReview){
 if(!Object.hasOwn(markers,evidence?.language)||!Array.isArray(evidence.evidence)||!Array.isArray(moduleReview?.matches))throw new TypeError("Invalid business rule evidence");
 const conditions=evidence.evidence.filter(c=>markers[evidence.language].test(c.text)).map(c=>Object.freeze({clauseIndex:c.index,text:c.text,requiresApproval:true}));
 const statuses=new Map();
 for(const match of moduleReview.matches){
  if(!statuses.has(match.module))statuses.set(match.module,new Set());
  statuses.get(match.module).add(match.status);
 }
 const conflicts=[...statuses].filter(([,s])=>s.has("mentioned")&&s.has("excluded-or-conflicting")).map(([module])=>Object.freeze({module,kind:"conflicting-module-evidence"}));
 return Object.freeze({version:"1.0.0",advisory:true,conditions:Object.freeze(conditions),conflicts:Object.freeze(conflicts),reviewRequired:conditions.length>0||conflicts.length>0});
}
