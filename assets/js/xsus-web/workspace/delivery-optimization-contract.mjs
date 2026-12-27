const integer=n=>Number.isSafeInteger(n)&&n>=0;
export function checkedDeliveryOptimization(value,revision,paths,publicHtmlBytes){
 if(value===undefined)return null; // older engine responses remain supported
 const validInteger=n=>integer(n)&&n<=1000000000;
 if(!value||value.version!==1||value.mode!=='target-aware-runtime-delivery'||value.sourceRevision!==revision||value.sourceChanged!==false||!Array.isArray(value.pages)||value.pages.length!==paths.length||new Set(value.pages.map(p=>p.path)).size!==paths.length||!['beforeBytes','afterBytes','savedBytes','removedScripts'].every(k=>validInteger(value[k]))||value.afterBytes!==publicHtmlBytes)throw Error('Invalid delivery optimization evidence');
 const sum={beforeBytes:0,afterBytes:0,savedBytes:0,removedScripts:0};
 for(const p of value.pages){
  if(!paths.includes(p.path)||!['beforeBytes','afterBytes','savedBytes'].every(k=>validInteger(p[k]))||p.beforeBytes-p.afterBytes!==p.savedBytes||!Array.isArray(p.removed)||p.removed.length>2||new Set(p.removed).size!==p.removed.length||p.removed.some(id=>!['search','basket'].includes(id))||(p.savedBytes>0)!==(p.removed.length>0))throw Error('Invalid page delivery evidence');
  for(const k of ['beforeBytes','afterBytes','savedBytes'])sum[k]+=p[k];sum.removedScripts+=p.removed.length;
 }
 if(Object.keys(sum).some(k=>sum[k]!==value[k]))throw Error('Invalid delivery optimization totals');
 return value;
}
