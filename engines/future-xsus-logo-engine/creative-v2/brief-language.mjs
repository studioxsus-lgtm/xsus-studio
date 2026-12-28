// Treat brand labels as literal text, even when they contain design terms.
export function instructions(text,name){
 const label=name.normalize('NFC').trim();
 const initials=offset=>/(?:monogram(?:me|in)?(?: (?:i |te )?personalizuar| personnalis[ée]| artistik| artistique| i nd[ëe]rthurur| entrelac[ée])?|initials?|initiales?|inicialet|letters?|lettres?|shkronjat?)\s*[:=]?\s*$/iu.test(text.slice(0,offset));
 const quoted=text.replace(/["“«]([^"”»]+)["”»]/gu,(s,n,i)=>!initials(i)&&n.trim().toLowerCase()===label.toLowerCase()?' ':s);
 if(quoted!==text||label.length===1)return quoted;
 const literal=label.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
 return text.replace(new RegExp('(^|[^\\p{L}\\p{N}])'+literal+'(?![\\p{L}\\p{N}])','u'),(match,before,i)=>initials(i+before.length)?match:before+' ');
}

export function clauses(description){
 const positive=[],excluded=[];
 // Keep sans-serif atomic so "sans" doesn't start a French exclusion.
 const normalized=description
  .replace(/\bsans(?:\s+|-)serif\b/giu,'sans-serif')
  .replace(/\b(without|avoid|exclude|no|do not use|don't use)\s+([^.,;\n]+)/giu,
   (_,cue,items)=>cue+' '+items.replace(/\s+or\s+/gi,' and '));
 // French "or" is a color, including in "sans or et rouge".
 for(const clause of normalized.split(/[.,;\n]|\b(?:but|por|mais)\b/iu)){
  const [head,...tails]=clause.split(/(?<!\p{L})(?:without|avoid|exclude|no|do not use|don't use|sans|[ée]viter?|exclure|pas de|pa|shmang(?:ni)?|mos p[ëe]rdor(?:ni)?|jo)\s+/iu);
  positive.push(head);
  for(const tail of tails){
   const [block,...resume]=tail.split(/\b(?:using|with|avec|en utilisant|duke p[ëe]rdorur|me|p[ëe]rdor(?:ni)?|use|utilise[rz]?)\s+/iu);
   excluded.push(...block.split(/\s+(?:and|et|ou|dhe|ose|ni)\s+/iu));
   positive.push(...resume);
  }
 }
 return {wanted:positive.join(' '),excluded};
}

export function groupedInitials(text){
 const group=text.match(/(?<!\p{L})(?:monogram(?:me|in)?|initials|initiales|inicialet|letters|lettres|shkronjat)\s*[:=]?\s*["«“]?([A-ZËÇ0-9](?:\s*(?:&|\+|\b(?:dhe|and|et)\b)\s*[A-ZËÇ0-9]){1,4})(?![\p{L}\p{N}])/iu);
 return group?.[1].replace(/\s*(?:&|\+|\b(?:dhe|and|et)\b)\s*/giu,'');
}

// An explicitly labelled primary ink takes precedence over mention order.
export function orderedColors(text,colors,matches,forbidden){
 const primary=text.match(/(?:primary colou?r|main colou?r|couleur principale|ngjyra kryesore)\s*(?:(?:is|est|[ëe]sht[ëe])\s+|[:=]\s*)?([\p{L}]+(?: +[\p{L}]+){0,2})/iu);
 const all=matches(text,colors);
 const preferred=primary&&matches(primary[1],colors)[0];
 const order=preferred?[preferred,...all.filter(k=>k!==preferred)]:all;
 return order.filter(k=>!forbidden.has(k)&&!(k==='blue'&&all.includes('deepBlue')));
}
