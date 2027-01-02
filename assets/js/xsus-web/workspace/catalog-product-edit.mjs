// Compile an explicit single-product instruction into an exact, reviewed
// update using the existing authenticated catalog.update contract. No source
// rewriting, inferred values, external AI calls or arbitrary operations.
const fold=v=>String(v).normalize('NFC').trim().toLocaleLowerCase('en');
const quote='"([^"\\r\\n]{1,120})"';
const desc='"([^"\\r\\n]{1,1000})"';
const rx=s=>new RegExp('^'+s+'[.!]?$', 'iu');
const photoPatterns=[
 rx('(?:place|put|add|use|set|attach) (?:this|the|attached) (?:photo|image) (?:on|for|to) (?:the )?product '+quote),
 rx('(?:vendos(?:e)?|shto(?:je)?|perdor(?:e)?|përdor(?:e)?) (?:këtë foto|këtë imazh|foton|imazhin) (?:te|tek|për|në) produkt(?:i|in)? '+quote),
 rx('(?:place|ajoute|utilise|associe) (?:cette|la) (?:photo|image) (?:au|sur le|pour le) produit '+quote),
 rx('(?:change|replace|update) (?:the )?(?:photo|image) (?:of|for) (?:(?:the )?product )?'+quote),
 rx('(?:ndrysho|zëvendëso|përditëso) (?:foton|imazhin) e (?:produktit )?'+quote),
 rx('(?:modifie|change|remplace) (?:la photo|l[’\']image) (?:du produit|de) '+quote)
];
const descriptionPatterns=[
 rx('(?:change|update|set) (?:the )?description (?:of|for) (?:(?:the )?product )?'+quote+' to '+desc),
 rx('(?:ndrysho|përditëso|vendos) përshkrimin e (?:produktit )?'+quote+' në '+desc),
 rx('(?:modifie|change|fixe) la description (?:du produit|de) '+quote+' à '+desc)
];
const multi= /^(?:(?:update|change|edit) (?:the )?product|(?:ndrysho|përditëso) produkt(?:in)?|(?:modifie|change) (?:le )?produit)\s+"([^"\r\n]{1,120})"\s*:\s*(.+)$/iu;
const normalize=v=>typeof v==='string'?v.normalize('NFC').trim().replace(/[“”«»]/gu,'"'):'';
export function isProductEditCommand(value){
 const s=normalize(value);
 // Route even malformed new product commands to clarification, not page edits.
 return /^(?:(?:update|change|edit) (?:the )?product\s|(?:ndrysho|përditëso) produkt(?:in)?\s|(?:modifie|change) (?:le )?produit\s|(?:change|update|set) (?:the )?(?:description|photo|image) (?:of|for) (?:(?:the )?product\s|")|(?:ndrysho|përditëso|vendos|zëvendëso) (?:përshkrimin|foton|imazhin) e (?:produktit\s|")|(?:modifie|change|fixe|remplace) (?:la description|la photo|l[’']image) (?:du produit\s|de\s+")|(?:place|put|add|use|set|attach) (?:this|the|attached) (?:photo|image) (?:on|for|to) (?:the )?product\s|(?:vendos(?:e)?|shto(?:je)?|perdor(?:e)?|përdor(?:e)?) (?:këtë foto|këtë imazh|foton|imazhin) (?:te|tek|për|në) produkt|(?:place|ajoute|utilise|associe) (?:cette|la) (?:photo|image) (?:au|sur le|pour le) produit\s)/iu.test(s);
}
const bad=code=>{throw Error(code)};
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f]/u.test(v);
const money=/^(?:price|çmim|prix)\s+(\d{1,7}(?:[.,]\d{1,2})?)\s*(EUR|USD|GBP|€|\$|£)$/iu;
const stock=/^(?:stock|stok)\s+(\d{1,7})(?:\s+(?:units?|pieces?|copë|njësi|unités?|pièces?))?$/iu;
const description=/^(?:description|përshkrim)\s+"([^"]{1,1000})"$/iu;
const usePhoto=/^(?:photo|foto|image|attached photo|këtë foto|cette photo)$/iu;
const currency={'€':'EUR','$':'USD','£':'GBP'};
export function parseProductEdit(value,attached=false){
 const s=normalize(value);if(!s||s.length>1800||/[\u0000-\u001f]/u.test(s))bad('productClarify');
 for(const re of photoPatterns){const m=re.exec(s);if(m){if(!attached)bad('productAttach');return {name:m[1].trim(),photo:true,changes:{}}}}
 for(const re of descriptionPatterns){const m=re.exec(s);if(m){if(attached)bad('productClarify');if(!text(m[2],1000))bad('productClarify');return {name:m[1].trim(),photo:false,changes:{description:m[2].trim()}}}}
 const m=multi.exec(s.replace(/[.!]$/,''));if(!m)bad('productClarify');
 const changes={};let photo=false;const seen=new Set(),parts=m[2].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)\s*/u);
 // Decimal comma is not a field delimiter. Reunite a split decimal only
 // when the next part starts with decimal digits followed by a currency.
 const fields=[];for(const part of parts){if(fields.length&&/^\d{1,2}\s*(?:EUR|USD|GBP|€|\$|£)$/iu.test(part.trim())&&/^(?:price|çmim|prix)\s+\d+$/iu.test(fields.at(-1)))fields[fields.length-1]+=','+part.trim();else fields.push(part.trim())}
 for(const field of fields){let key,v;
  if((v=description.exec(field))){key='description';if(!text(v[1],1000))bad('productClarify');changes.description=v[1].trim();}
  else if((v=money.exec(field))){key='price';const [w,f='']=v[1].replace(',','.').split('.');const minor=Number(w)*100+Number(f.padEnd(2,'0'));if(!Number.isSafeInteger(minor)||minor>100000000)bad('productClarify');changes.priceMinor=minor;changes.currency=currency[v[2]]??v[2].toUpperCase()}
  else if((v=stock.exec(field))){key='stock';const n=Number(v[1]);if(!Number.isSafeInteger(n)||n>1000000)bad('productClarify');changes.stock=n}
  else if(usePhoto.test(field)){key='photo';photo=true}
  else bad('productClarify');
  if(seen.has(key))bad('productClarify');seen.add(key)
 }
 if(!seen.size||photo!==attached)bad(photo?'productAttach':'productClarify');
 return {name:m[1].trim(),photo,changes};
}
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const integer=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
export function productSnapshot(data,sourceRevision){
 if(data?.publicAccess!==false||data.sourceRevision!==sourceRevision||!integer(data.revision,Number.MAX_SAFE_INTEGER)||data.features?.catalog!==true||!Array.isArray(data.catalog)||data.catalog.length>100||!Array.isArray(data.inventory?.products))bad('productUnavailable');
 const ids=new Set(),rows=data.catalog.map(r=>{
  if(!uuid(r.id)||ids.has(r.id)||!text(r.name,120)||!text(r.description,1000)||!integer(r.priceMinor,100000000)||!integer(r.stock,1000000)||!['EUR','USD','GBP'].includes(r.currency)||typeof(r.category??'')!=='string'||(r.category??'').length>80||r.photoId!=null&&!uuid(r.photoId))bad('productUnavailable');ids.add(r.id);
  const balances=data.inventory.products.filter(b=>b.id===r.id);if(balances.length!==1||!integer(balances[0].reserved,1000000)||balances[0].available!==r.stock||balances[0].reserved+r.stock>1000000)bad('productUnavailable');
  return {id:r.id,name:r.name,description:r.description,priceMinor:r.priceMinor,currency:r.currency,stock:r.stock,category:r.category??'',photoId:r.photoId??null,reserved:balances[0].reserved};
 });
 return {revision:data.revision,rows};
}
export function planProductEdit(snapshot,command){
 const matches=snapshot.rows.filter(r=>fold(r.name)===fold(command.name));
 if(matches.length!==1)bad('productMissing');
 const before=matches[0],after={...before,...command.changes};
 if(after.stock+before.reserved>1000000)bad('productClarify');
 return {before,after,photo:command.photo};
}
export const sameProduct=(a,b)=>a&&b&&Object.keys(a).every(k=>a[k]===b[k])&&Object.keys(a).length===Object.keys(b).length;
export function productPayload(plan,photoId){
 const {reserved,...row}=plan.after;
 return {...row,photoId:plan.photo?photoId:row.photoId};
}
export function verifyProductResult(before,next,payload){
 if(next.revision!==before.revision+1||next.rows.length!==before.rows.length)bad('productUnconfirmed');
 for(const old of before.rows){const current=next.rows.find(r=>r.id===old.id);
  if(!sameProduct(current,old.id===payload.id?{...payload,reserved:old.reserved}:old))bad('productUnconfirmed')
 }
 return true;
}
