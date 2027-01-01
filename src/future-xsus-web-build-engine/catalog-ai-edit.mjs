// Natural-language catalogue commands compile into exact, bounded owner mutations.
// All numbers and descriptions must come from the owner; no inferred prices or stock.
const fold=s=>String(s).normalize('NFC').trim().toLocaleLowerCase('en');
const q='"([^"\r\n]{1,120})"';
const money='(\\d{1,7}(?:[.,]\\d{1,2})?)\\s*(EUR|USD|GBP|€|£|\\$)';
const qty='(\\d{1,7})';
const rx=s=>new RegExp('^'+s+'[.!]?$', 'iu');
const patterns=[
 ['create',rx('(?:add|create) product '+q+'(?:,)? (?:description|with description) "([^"\r\n]{1,1000})"(?:,)? (?:price|with price) '+money+'(?:,)? (?:and )?stock '+qty+'(?: units?)?(?:, category "([^"\r\n]{1,80})")?')],
 ['create',rx('(?:shto|krijo) produkt(?:in)? '+q+'(?:,)? (?:me )?përshkrim "([^"\r\n]{1,1000})"(?:,)? (?:me )?çmim '+money+'(?:,)? (?:dhe )?stok '+qty+'(?: copë| njësi)?(?:, kategori "([^"\r\n]{1,80})")?')],
 ['create',rx('(?:ajoute|crée) (?:le )?produit '+q+'(?:,)? (?:avec )?description "([^"\r\n]{1,1000})"(?:,)? (?:avec )?prix '+money+'(?:,)? (?:et )?stock '+qty+'(?: unités?| pièces?)?(?:, catégorie "([^"\r\n]{1,80})")?')],
 ['both',rx('(?:set|change|update) (?:the )?price (?:of|for) '+q+' to '+money+' and (?:available )?stock to '+qty+'(?: units?)?')],
 ['both',rx('(?:vendos|ndrysho|përditëso) çmimin e '+q+' në '+money+' dhe stokun(?: e disponueshëm)? në '+qty+'(?: copë| njësi)?')],
 ['both',rx('(?:fixe|modifie|change) (?:le )?prix de '+q+' à '+money+' et (?:le )?stock(?: disponible)? à '+qty+'(?: unités?| pièces?)?')],
 ['price',rx('(?:set|change|update) (?:the )?price (?:of|for) '+q+' to '+money)],
 ['price',rx('(?:vendos|ndrysho|përditëso) çmimin e '+q+' në '+money)],
 ['price',rx('(?:fixe|modifie|change) (?:le )?prix de '+q+' à '+money)],
 ['quantity',rx('(?:set|change|update) (?:the )?(?:available )?stock (?:of|for) '+q+' to '+qty+'(?: units?)?')],
 ['quantity',rx('(?:vendos|ndrysho|përditëso) stokun(?: e disponueshëm)? e '+q+' në '+qty+'(?: copë| njësi)?')],
 ['quantity',rx('(?:fixe|modifie|change) (?:le )?stock(?: disponible)? de '+q+' à '+qty+'(?: unités?| pièces?)?')]
];
const currencies={'€':'EUR','£':'GBP','$':'USD'};
const amount=s=>{const [w,f='']=s.replace(',','.').split('.');return Number(w)*100+Number(f.padEnd(2,'0'))};
const bounded=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export const catalogProjection=p=>({name:p.name,description:p.description,priceMinor:p.priceMinor,currency:p.currency,stock:p.stock,category:p.category??''});
const clarify=reason=>({status:'clarification',reason});
export function planCatalogEdit(prompt,state,features){
 const normalized=prompt.normalize('NFC').trim().replace(/[“”«»]/gu,'"');
 // Lines are independently parseable. Reject the entire request if a line is ambiguous.
 const lines=normalized.split(/\r?\n/u).map(s=>s.trim()).filter(Boolean);
 const recognized=lines.some(line=>patterns.some(([,re])=>re.test(line))||/^(?:(?:add|create) product|(?:shto|krijo) produkt|(?:ajoute|crée) (?:le )?produit|(?:set|change|update) (?:the )?(?:price|(?:available )?stock) (?:of|for)|(?:vendos|ndrysho|përditëso) (?:çmimin|stokun)(?: e disponueshëm)? e|(?:fixe|modifie|change) (?:le )?(?:prix|stock(?: disponible)?) de)\b/iu.test(line));
 if(!recognized)return null;
 if(!features.catalog)return clarify('feature_unavailable');
 if(lines.length>10||/[\u0000-\u0009\u000b-\u001f]/u.test(normalized.replace(/\r\n/g,'\n')))return clarify('invalid_value');
 const operations=[],changes=[],seen=new Set();
 for(const line of lines){
  const match=patterns.map(([kind,re])=>[kind,re.exec(line)]).find(([,m])=>m);
  if(!match)return clarify('unsupported_request');
  const [kind,m]=match,name=m[1].trim(),key=fold(name),matches=state.catalog.filter(p=>fold(p.name)===key);
  if(!name||seen.has(key))return clarify('product_not_unique');
  seen.add(key);
  let before=null,after,id=null,action,payload;
  if(kind==='create'){
   if(matches.length)return clarify('product_not_unique');
   after={name,description:m[2].trim(),priceMinor:amount(m[3]),currency:currencies[m[4]]??m[4].toUpperCase(),stock:Number(m[5]),category:(m[6]??'').trim()};
   if(!after.description)return clarify('invalid_value');
   action='catalog.create';payload={...after};
  }else{
   if(matches.length!==1)return clarify('product_not_unique');
   const p=matches[0];id=p.id;before=catalogProjection(p);after={...before};
   if(kind==='price'||kind==='both'){after.priceMinor=amount(m[2]);after.currency=currencies[m[3]]??m[3].toUpperCase()}
   if(kind==='quantity'||kind==='both')after.stock=Number(m[kind==='both'?4:2]);
   const balance=state.inventory.products.find(x=>x.id===id);
   if(!balance||after.stock+balance.reserved>1000000)return clarify('invalid_value');
   action='catalog.update';payload={id,...after,...(Object.hasOwn(p,'photoId')?{photoId:p.photoId}:{})};
   if(JSON.stringify(before)===JSON.stringify(after))continue;
  }
  if(!bounded(after.priceMinor,100000000)||!bounded(after.stock,1000000))return clarify('invalid_value');
  operations.push({action,payload});changes.push({id,before,after});
 }
 if(state.catalog.length+operations.filter(o=>o.action==='catalog.create').length>100)return clarify('invalid_value');
 if(!changes.length)return {status:'unchanged',change:{kind:'catalog-batch',targetId:null,targetLabel:null,before:null,after:null,ruleEnabled:null}};
 return {status:'review',change:{kind:'catalog-batch',targetId:null,targetLabel:null,before:null,after:changes,ruleEnabled:null},action:'catalog.batch',payload:{operations}};
}
