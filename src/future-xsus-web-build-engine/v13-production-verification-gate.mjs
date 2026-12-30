// Final acceptance counts a generated website only if its independently
// frozen browser, backend, and privacy evidence is complete. Refusals are
// separate from positive generation; partial pilots cannot certify a release.
export function evaluateV13Verification(rows,cases,adverse,adverseCases){
 const issues=[];
 if(cases.length!==100||new Set(cases.map(c=>c.id)).size!==100||new Set(cases.map(c=>c.prompt)).size!==100)issues.push('invalid-positive-matrix');
 if(rows.length!==100||new Set(rows.map(r=>r.id)).size!==100)issues.push('incomplete-positive-matrix');
 for(const c of cases){
  const r=rows.find(x=>x.id===c.id);
  if(!r||r.status!=='passed'||r.stage!=='complete'||r.language!==c.language||r.sector!==c.sector||r.kind!==c.kind||r.views!==c.pageCount*3||r.pages?.length!==c.pageCount||r.withdrawn!==c.pageCount)issues.push(c.id+':missing-browser-or-privacy-proof');
  if(!r)continue;
  if(c.kind==='journey'&&r.transitions!==12)issues.push(c.id+':navigation');
  if(c.kind==='tier'&&r.calculations!==30)issues.push(c.id+':calculation');
  if(c.kind==='rules'&&(r.submissions!==15||r.backend<14))issues.push(c.id+':business-rules');
  if(c.kind==='creative'&&(r.calculations!==3||!Array.isArray(r.geometry)||r.geometry.length!==4))issues.push(c.id+':creative-layout');
 }
 if(adverseCases.length!==10||adverse.length!==10||new Set(adverse.map(x=>x.prompt)).size!==10)issues.push('incomplete-adverse-matrix');
 for(const [language,prompt] of adverseCases){
  const r=adverse.find(x=>x.language===language&&x.prompt===prompt);
  if(!r||r.status!=='clarification_required'||r.pass!==true||!r.questions?.length)issues.push('adverse-not-blocked:'+language+':'+prompt);
 }
 return {ready:issues.length===0,issues,positive:rows.filter(r=>r.status==='passed').length,adverse:adverse.filter(r=>r.pass===true).length};
}
