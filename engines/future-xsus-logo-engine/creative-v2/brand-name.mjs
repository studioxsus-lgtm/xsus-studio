// Conservative normalization: only explicit brand cues and uppercase names.
export function quoteBrandName(prompt){
 if(/["“”«»]/u.test(prompt)||prompt.length>3998)return prompt;
 const cue=/\b(?:the brand|brand named|brand name|logo for|the word|la marque|marque nommée|logo pour|le mot|markën|marken|marka|logo për|fjal[ëe]n)\s+(?:[:]\s*)?/giu;
 const names=[];
 for(const m of prompt.matchAll(cue)){
  const start=m.index+m[0].length;
  const name=prompt.slice(start).match(/^([\p{Lu}][\p{Lu}\p{N}-]{1,39})(?=\s+(?:a|an|is|with|in|on|below|under|as|en|avec|sous|une|un|me|në|një|është)\b|[.,;:!?]|$)/u)?.[1];
  if(name&&!['AI','IT','LOGO','SVG','PNG','PDF','RGB','CMYK'].includes(name))names.push({start,name});
 }
 if(!names.length||new Set(names.map(x=>x.name)).size!==1)return prompt;
 const {start,name}=names[0];
 return prompt.slice(0,start)+'"'+name+'"'+prompt.slice(start+name.length);
}
