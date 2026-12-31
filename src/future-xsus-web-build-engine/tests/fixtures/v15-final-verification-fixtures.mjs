import {cases as component,brief as componentBrief,transport} from './v15-component-generation-fixtures.mjs';
import {cases as formula,brief as formulaBrief} from './v15-generative-code-fixtures.mjs';
import {cases as backend,brief as backendBrief} from './v15-backend-generation-fixtures.mjs';
export {transport};
// Fixed, reproducible acceptance matrix. Business themes, numeric contracts,
// content, component bounds and formula constants vary; no remote core calls.
const sectors=[
 ['bicycle repair workshop','servis biçikletash','atelier de réparation de vélos'],
 ['printing workshop','punishte shtypi','atelier d’impression'],
 ['ceramics workshop','punishte qeramike','atelier de céramique'],
 ['tailoring studio','atelier rrobaqepësie','atelier de couture'],
 ['garden service','shërbim kopshtarie','service de jardinage'],
 ['furniture workshop','punishte mobiliesh','atelier de meubles'],
 ['photo studio','studio fotografie','studio photo'],
 ['bookbinding workshop','punishte librash','atelier de reliure'],
 ['art workshop','punishte arti','atelier artistique'],
 ['equipment repair service','servis pajisjesh','service de réparation de matériel']
];
const langs=['en','sq','fr'];
const languageText={en:{base:s=>'Create a professional website for a '+s+'.',heading:'Personalized service',rhythm:'Visual rhythm: adaptive',focus:'Visual focus on page',edit:(t,p)=>'Change the base price in configurator "'+t+'" to '+p+' EUR'},sq:{base:s=>'Krijo website profesional për një '+s+'.',heading:'Shërbim i personalizuar',rhythm:'Ritmi vizual: adaptiv',focus:'Fokusi vizual në faqen',edit:(t,p)=>'Ndrysho çmimin bazë në konfiguruesin "'+t+'" në '+p+' EUR'},fr:{base:s=>'Créez un site professionnel pour un '+s+'.',heading:'Service personnalisé',rhythm:'Rythme visuel : adaptatif',focus:'Focus visuel sur la page',edit:(t,p)=>'Modifiez le prix de base dans configurateur "'+t+'" à '+p+' EUR'}};
export const matrix=Array.from({length:100},(_,i)=>{
 const language=langs[i%3],s=sectors[Math.floor(i/10)][i%3],kind=['component','formula','backend'][Math.floor(i/3)%3],id='V15-10-'+String(i+1).padStart(3,'0'),w=languageText[language],sector=Math.floor(i/10),n=i+1;
 let c,text,expected,config;
 if(kind==='component'){
  c=component[language];const base=18+n,price=2+n/100,max=1+(Math.floor(i/9)%3);
  const number=x=>language==='en'?x.toFixed(2):x.toFixed(2).replace('.',',');
  // Replace only the explicitly provided monetary value and selection range.
  let command=c.command.replace(/(base |bazë |base de )\d+ EUR/u,'$1'+base+' EUR').replace(/(select |zgjidh |choisissez )\d+ (to|deri|à) \d+/u,(_,a,b)=>a+'1 '+b+' '+max);
  const old=language==='en'?'2.25':language==='sq'?'12,50':'5,50';command=command.replace(old,number(price));
  config={...c,baseMinor:base*100,prices:[Math.round(price*100),...c.prices.slice(1)],min:1,max,command};
  text=componentBrief(language).replace(c.command,command);expected=config;
 }else if(kind==='formula'){
  c=formula[language];const factor=1+((n%17)+1)/100,old={en:'1.1.',sq:'0,9.',fr:'1,05.'}[language],replacement=language==='en'?factor.toFixed(2):factor.toFixed(2).replace('.',',');
  text=formulaBrief(language).replace(' * '+old,' * '+replacement+'.');
  const vectors=c.vectors.map(v=>{const [a,b,d]=v.input;let subtotal,grand,third;if(language==='en'){subtotal=a*(b+2);grand=(subtotal+d)*factor;third=grand-subtotal-d}else if(language==='sq'){subtotal=a*(b+3);grand=(subtotal+d)*factor;third=subtotal+d-grand}else{subtotal=a*(b+4);grand=(subtotal+d*12)*factor;third=grand-subtotal-d*12}return {input:v.input,expected:[grand,subtotal,third].map(v=>Number(v.toFixed(6)))}});expected={...c,vectors};
 }else{
  c=backend[language];const factor=(80+n%41)/100,old={en:'0.9.',sq:'0,8.',fr:'1,2.'}[language],replacement=language==='en'?factor.toFixed(2):factor.toFixed(2).replace('.',',');
  text=backendBrief(language).replace(' = '+old,' = '+replacement+'.');expected={...c,factor,rows:c.rows.map((r,j)=>{const a=[...r.input];a[0]=id+'-'+j;const total=Number(((a[2]*a[3]+a[4])*factor).toPrecision(12));a[5]=total;return {input:a,total}})};
 }
 const heading=w.heading+' '+n,home=c.home;
 text=text.replace(c.base,w.base(s)).replace('### '+home,'### '+home+'\n- Heading: '+heading);
 // Use explicit focus on component and formula requests, not private records.
 if(kind!=='backend')text=w.rhythm+'\n'+w.focus+' "'+home+'": "'+heading+'"\n'+text;
 return {id,language,sector,kind,prompt:text,c:expected,heading,edit:config?w.edit(config.title,config.baseMinor/100+7):null};
});
