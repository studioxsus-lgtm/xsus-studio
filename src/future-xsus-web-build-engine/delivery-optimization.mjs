// V9.10: select only independently initialized trusted runtimes with a
// demonstrated target in the completed, sanitized page. Conservative text
// checks may retain a redundant script but never drop a script for a match.
// No rewrite of the saved source, HTML content, CSS, or remaining script bytes.
const scriptTag=source=>'<script>'+source+'</script>';
export function selectDeliveryRuntimes(markup,{searchScript,orderScript,ordersEnabled},optimized=true){
 const candidates=[
  {id:'search',source:searchScript,enabled:true,needed:markup.includes('data-xs-search')},
  // mountBasket itself requires both a form with data-order and a review
  // section. Other runtimes do not create these nodes.
  {id:'basket',source:orderScript,enabled:ordersEnabled===true,needed:markup.includes('data-order')&&markup.includes('data-basket-review')}
 ];
 const baseline=candidates.filter(c=>c.enabled);
 const selected=baseline.filter(c=>!optimized||c.needed),removed=baseline.filter(c=>optimized&&!c.needed);
 return {scripts:selected.map(c=>scriptTag(c.source)).join(''),removed:removed.map(c=>c.id),savedBytes:removed.reduce((n,c)=>n+Buffer.byteLength(scriptTag(c.source)),0)};
}
export function summarizeDeliveryOptimization(rows,sourceRevision){
 const pages=rows.map(({path,afterBytes,savedBytes,removed})=>({path,beforeBytes:afterBytes+savedBytes,afterBytes,savedBytes,removed}));
 const totals=pages.reduce((a,p)=>({beforeBytes:a.beforeBytes+p.beforeBytes,afterBytes:a.afterBytes+p.afterBytes,savedBytes:a.savedBytes+p.savedBytes,removedScripts:a.removedScripts+p.removed.length}),{beforeBytes:0,afterBytes:0,savedBytes:0,removedScripts:0});
 return {version:1,mode:'target-aware-runtime-delivery',sourceRevision,sourceChanged:false,...totals,pages};
}
