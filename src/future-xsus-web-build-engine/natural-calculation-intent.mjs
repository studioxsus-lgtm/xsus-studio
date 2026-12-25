// Natural arithmetic requests lower to a bounded calculation edit, using the
// authoritative saved expression, not fabricated field names or arbitrary code.
import {clarificationError} from './requirements-intent.mjs';
import {businessNumberPattern,parseBusinessNumber} from './business-number.mjs';
import {calculationAnalysis} from './calculation-edits.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
const q='(?:"[^"\\n]+"|“[^”\\n]+”|«[^»\\n]+»)';
const ref='(?:'+q+'|[\\p{L}\\p{N}_./ -]{1,100}?)';
const unquote=s=>s?.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c);
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const number='('+businessNumberPattern+')\\s*(%|percent|per cent|p[eë]r ?qind|pour cent)?';
const re=s=>new RegExp('^'+s+'[.!?]?$','iu');
const page='(?:\\s+(?:on (?:the )?page|n[eë] faqen|sur la page)\\s+('+ref+'))?';
const nameRef='(?!(?:on (?:the )?page|n[eë] faqen|sur la page)\\s)'+ref;
const calculator='(?:calculator|kalkulator(?:it|in|i)?|calculateur)';
const result='(?:total|result|rezultati(?:n|t)?|totalin|résultat|total)';
const magnitude=parseBusinessNumber;
const names={
 en:{target:'Which calculator should I change? Specify its name or page. I will not change another one.',amount:'Specify a positive number or percentage (at most 100% for a reduction). No formula has been changed.',formula:'The requested calculation cannot be safely represented. Use a simpler formula.'},
 sq:{target:'Cilin kalkulator dëshiron të ndryshosh? Jep emrin ose faqen. Nuk do të ndryshoj një tjetër.',amount:'Jep një numër ose përqindje pozitive (maksimumi 100% për ulje). Formula nuk është ndryshuar.',formula:'Llogaritja nuk mund të shprehet në mënyrë të sigurt. Përdor një formulë më të thjeshtë.'},
 fr:{target:'Quel calculateur dois-je modifier ? Précisez son nom ou sa page. Aucun autre ne sera modifié.',amount:'Indiquez un nombre ou pourcentage positif (100 % maximum pour une réduction). Aucun calcul n’a été modifié.',formula:'Le calcul demandé ne peut pas être représenté en toute sécurité. Utilisez une formule plus simple.'}
};
const reject=(lang,key)=>{throw clarificationError([names[lang][key]])};
const variants=[
 // The component is explicit; a missing name is permitted only for a unique
 // calculator. The optional page is resolved exactly against existing source.
 [re('(?:increase|raise|rrit(?:e)?|augmente(?:r|z)?|reduce|decrease|lower|ul(?:e)?|zvog[eë]lo|r[eé]dui(?:re|sez)|baisse(?:r|z)?)\\s+(?:(?:the|le|du|la)\\s+)?'+result+'(?:\\s+(?:of (?:the )?|e |t[eë] |du |de (?:la )?)'+calculator+'(?:\\s+('+nameRef+'))?|\\s+(?:in (?:the )?|te[k]? |dans (?:le )?)'+calculator+'(?:\\s+('+nameRef+'))?)'+page+'\\s+(?:by|me|de)\\s+'+number),m=>({direction:/^(?:reduce|decrease|lower|ul|zvog|r[eé]du|baisse)/iu.test(m[0])?-1:1,name:unquote(m[1]??m[2]),page:unquote(m[3]),amount:magnitude(m[4]),percent:!!m[5]})],
 [re('(?:add|shto|ajoute(?:r|z)?|subtract|hiq|zbrit|soustra(?:ire|yez))\\s+'+number+'\\s+(?:to|from|te[k]?|nga|à|du|au)\\s+(?:(?:the|le|la)\\s+)?'+result+'\\s+(?:of (?:the )?|e |t[eë] |du |de )(?:'+calculator+')(?:\\s+('+nameRef+'))?'+page),m=>({direction:/^(?:subtract|hiq|zbrit|soustra)/iu.test(m[0])?-1:1,name:unquote(m[3]),page:unquote(m[4]),amount:magnitude(m[1]),percent:!!m[2]})],
 // Natural word-order variants: the action and magnitude may precede the
 // target, or the result may be referred to through its named calculator.
 [re('(?:rrit(?:e)?|ul(?:e)?|zvog[eë]lo)\\s+(?:me)\\s+'+number+'\\s+'+result+'\\s+(?:e |t[eë] )'+calculator+'(?:\\s+('+nameRef+'))?'+page),m=>({direction:/^(?:ul|zvog)/iu.test(m[0])?-1:1,name:unquote(m[3]),page:unquote(m[4]),amount:magnitude(m[1]),percent:!!m[2]})],
 [re('(?:make)\\s+(?:the )?'+result+'\\s+(?:of|in) (?:the )?'+calculator+'(?:\\s+('+nameRef+'))?'+page+'\\s+'+number+'\\s+(higher|lower|larger|smaller)'),m=>({direction:/^(?:lower|smaller)$/iu.test(m[5])?-1:1,name:unquote(m[1]),page:unquote(m[2]),amount:magnitude(m[3]),percent:!!m[4]})],
 [re('(?:je voudrais|j[’\x27]aimerais) que le '+result+'\\s+du '+calculator+'(?:\\s+('+nameRef+'))?'+page+'\\s+(augmente|baisse|diminue)\\s+de\\s+'+number),m=>({direction:/^(?:baisse|diminue)$/iu.test(m[3])?-1:1,name:unquote(m[1]),page:unquote(m[2]),amount:magnitude(m[4]),percent:!!m[5]})],
 // Explicit pronoun uses the last selected calculator, never an arbitrary page.
 [re('(?:increase|raise|rrit(?:e)?|augmente(?:r|z)?|reduce|decrease|lower|ul(?:e)?|zvog[eë]lo|r[eé]dui(?:re|sez)|baisse(?:r|z)?)\\s+(?:its (?:result|total)|rezultatin e tij|rezultatin e k[eë]tij kalkulatori|son r[eé]sultat|son total)\\s+(?:by|me|de)\\s+'+number),m=>({direction:/^(?:reduce|decrease|lower|ul|zvog|r[eé]du|baisse)/iu.test(m[0])?-1:1,followup:true,amount:magnitude(m[1]),percent:!!m[2]})]
];
export function parseNaturalCalculation(command){
 for(const [pattern,build] of variants){const m=pattern.exec(command);if(m)return {kind:'calculation-formula',relativeCalculation:{...build(m),decimalComma:/\d,\d/u.test(command.replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,''))}}}
 return null;
}
export function resolveNaturalCalculation(files,op,language,focus){
 const intent=op.relativeCalculation;if(!intent)return op;
 const {amount,percent,direction}=intent;
 if(language==='en'&&intent.decimalComma||!Number.isFinite(amount)||amount<=0||amount>1e9||percent&&direction<0&&amount>100)reject(language,'amount');
 const analysis=calculationAnalysis(files);if(!analysis.complete)reject(language,'target');
 let path;
 if(intent.followup){if(!focus||focus.kind!=='section')reject(language,'target');path=focus.path}
 else if(intent.page){try{path=resolveAssistantPage(files,intent.page)}catch{reject(language,'target')}}
 const name=intent.followup?focus.name:intent.name;
 const list=analysis.calculators.filter(c=>(!path||c.path===path)&&(!name||fold(c.title)===fold(name)));
 if(list.length!==1||!list[0].runtimeLinked){const choices=(list.length?list:analysis.calculators).slice(0,6).map(c=>c.title+' ('+c.path+')').join(' · ');throw clarificationError([names[language].target+(choices?' '+choices:'')])}
 // Operate on the exact current expression. Percentage applies to the whole
 // result, not a single input. Preserve operation order for all fields.
 const c=list[0],n=String(amount),sign=direction===1?'+':'-';
 const formula=percent?'('+c.formula+') * (1 '+sign+' '+n+' / 100)':'('+c.formula+') '+sign+' '+n;
 if(formula.length>240)reject(language,'formula');
 return {kind:'calculation-formula',name:c.title,page:c.path,formula};
}
