// Only deliberately labelled public business contact information is copied
// verbatim into the draft contact page. No scraping, inference or verification
// of business facts; no changes to publication or owner records.
const keys={
 address:/^(?:adresa e biznesit|adresa e hotelit|business address|hotel address|adresse professionnelle|adresse de l.hotel)$/iu,
 phone:/^(?:telefoni i biznesit|telefon i biznesit|business phone|business telephone|telephone professionnel|téléphone professionnel)$/iu,
 email:/^(?:email i biznesit|email-i i biznesit|business email|courriel professionnel|e-mail professionnel)$/iu,
 hours:/^(?:orari i biznesit|orari i punes|orari i punës|business hours|opening hours|horaires d.ouverture|horaires professionnels)$/iu
};
const labels={
 sq:{title:'Informacioni i kontaktit',address:'Adresa',phone:'Telefoni',email:'Email',hours:'Orari'},
 en:{title:'Business contact details',address:'Address',phone:'Phone',email:'Email',hours:'Opening hours'},
 fr:{title:'Coordonnées professionnelles',address:'Adresse',phone:'Téléphone',email:'Courriel',hours:'Horaires'}
};
const validate=(key,value)=>{
 if(!value||value.length>180||/[<>\u0000-\u001f]/u.test(value)||/(?:password|fjalekalim|mot de passe|api[_ -]?key|secret|token|private key)/iu.test(value))return false;
 if(key==='phone')return /^\+?[\d .()\/-]{6,30}$/.test(value)&&value.replace(/\D/g,'').length>=6;
 if(key==='hours')return /\d/u.test(value)||/\b(?:closed|mbyllur|ferme|fermé)\b/iu.test(value);
 if(key==='email')return /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(value);
 return /[\p{L}\p{N}]/u.test(value)&&!/^https?:\/\//iu.test(value);
};
export function extractDeclaredBusinessDetails(prompt){
 const values=new Map(),conflicts=new Set();
 const folded=prompt.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 if(/\b(?:do not|don.t|never|no|without|mos|pa|sans|ne pas)\s+(?:(?:publish|display|show|include|list|shto|shfaq|publiko|perfshi|afficher|publier|inclure)\s+)?(?:the\s+|les?\s+)?(?:contact details|contact information|contacts?|phone|email|address|kontakt\w*|telefon\w*|adres\w*|coordonnees|courriel|telephone|adresse)\b/u.test(folded))return values;
 for(const part of prompt.split(/[;\r\n]/u)){
  const match=part.trim().match(/^([^:]{1,50}):\s*(.+)$/u);if(!match)continue;
  const key=Object.keys(keys).find(k=>keys[k].test(match[1].trim()));if(!key)continue;
  const value=match[2].trim();
  if(!validate(key,value)){conflicts.add(key);continue;}
  if(values.has(key)&&values.get(key)!==value)conflicts.add(key);
  else values.set(key,value);
 }
 for(const key of conflicts)values.delete(key);
 return values;
}
export function attachDeclaredBusinessDetails(page,language,details){
 if(!details.size||page.sections.length>=40)return page;
 const l=labels[language];const body=page.sections.flatMap(s=>[s.title,s.body??s.text??'',...(s.items??[]).flatMap(i=>[i.title,i.body])]).join('\n');
 // If the reviewed page already has a labelled value or the value itself,
 // never duplicate or overwrite it, even if it conflicts with the prompt.
 const folded=body.split('\n').map(line=>line.trim().toLocaleLowerCase(language));
 const items=[...details].filter(([key,value])=>!body.includes(value)&&!Object.values(labels).some(locale=>folded.some(line=>line===locale[key].toLocaleLowerCase(language)||line.startsWith(locale[key].toLocaleLowerCase(language)+':')))).map(([key,body])=>({title:l[key],body}));
 return items.length?{...page,sections:[...page.sections,{kind:'features',title:l.title,items}]}:page;
}
