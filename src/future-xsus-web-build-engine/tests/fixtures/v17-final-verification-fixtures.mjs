import {cases as route, outcomeBrief, transport} from './v17-outcome-architecture-fixtures.mjs';
import {cases as numeric, prompt as numericBrief} from './v17-bounded-code-fixtures.mjs';
import {cases as workflow, brief as workflowBrief} from './v17-conditional-workflow-fixtures.mjs';
import {cases as dashboard, brief as dashboardBrief} from './v17-dashboard-fixtures.mjs';
import {cases as repair, brief as repairBrief, configProof, command, damaged, repairs} from './v17-control-repair-fixtures.mjs';
export {transport,command,damaged,repairs};
const languages=['en','sq','fr'];
const sectors=[
 ['clock restoration studio','punishte restaurimi orësh','atelier de restauration horlogère'],
 ['optical repair workshop','servis optik','atelier de réparation optique'],
 ['musical instrument studio','punishte instrumentesh muzikore','atelier d’instruments musicaux'],
 ['ceramic restoration service','servis restaurimi qeramike','service de restauration céramique'],
 ['architectural model studio','studio maketesh arkitekturore','atelier de maquettes architecturales'],
 ['botanical archive','arkiv botanik','archive botanique'],
 ['wooden boat workshop','punishte varkash druri','atelier de bateaux en bois'],
 ['historic textile studio','studio tekstilesh historike','atelier de textiles historiques'],
 ['bicycle restoration workshop','punishte restaurimi biçikletash','atelier de restauration de vélos'],
 ['stone engraving studio','studio gdhendjeje guri','atelier de gravure sur pierre']
];
const first=(l,s)=>({en:'Create a professional website for a '+s+'.',sq:'Krijo website profesional për një '+s+'.',fr:'Créez un site professionnel pour un '+s+'.'}[l]);
const rename=(text,l,s)=>text.replace(/^[^.]+\./u,first(l,s));
const factorText=(l,v)=>l==='en'?v.toFixed(2):v.toFixed(2).replace('.',',');
export const matrix=Array.from({length:100},(_,i)=>{
 const language=languages[i%3],kind=['journey','numeric','workflow','dashboard','repair'][Math.floor(i/3)%5],sector=Math.floor(i/10),n=i+1,id='V17-10-'+String(n).padStart(3,'0'),s=sectors[sector][i%3];
 let c,prompt,chain,routes,step,threshold,factor,newBase;
 if(kind==='journey'){
  c=route[language];const b=outcomeBrief(language,n%2);prompt=b.text.replace('QA path','Journey '+n);chain=b.chain;routes=b.routes;
 }else if(kind==='numeric'){
  c=numeric[language];step=(2+n%7)/2;prompt=numericBrief(language,0).replace(/(step(?:ceil|floor)\([^,]+, )2\.5/g,'$1'+step);
 }else if(kind==='workflow'){
  c=workflow[language];threshold=3+n%8;prompt=workflowBrief(language).replace(/(>=|<) 3\./g,(_,op)=>op+' '+threshold+'.');
 }else if(kind==='dashboard'){
  c=dashboard[language];factor=(81+n%30)/100;prompt=dashboardBrief(language).replace(/( = )(?:0\.9|0,8|1,2)\./,(_,p)=>p+factorText(language,factor)+'.');
  c={...c,rows:c.rows.map((r,j)=>{const a=[...r.input];a[0]=id+'-'+j;const total=Number(((a[2]*a[3]+a[4])*factor).toPrecision(12));a[5]=total;return {input:a,total}})};
 }else{
  c=repair[language];const original=configProof[language];newBase=45+n;prompt=repairBrief(language).replace(/(base |bazë |base de )\d+ EUR/u,'$1'+newBase+' EUR').replace(/(Base|Baza) \+ 5/g,'$1 + '+(6+n%9));
  c={...c,configuration:{...original,baseMinor:newBase*100},addition:6+n%9};
 }
 prompt=rename(prompt,language,s);
 return {id,language,kind,sector,prompt,c,chain,routes,step,threshold,factor,newBase};
});
export function numericExpected(a,b,step){const x=Math.min(Math.max(a,2),20);return [x,Math.round(a/b*100)/100,Math.ceil(a/step)*step,Math.floor(a/step)*step,a-Math.floor(a/3)*3,Math.max(a,b,x)-Math.min(a,b,x)]}
