import {cases as journey,naturalBrief,transport} from './v18-natural-journey-fixtures.mjs';
import {cases as numeric,prompt as numPrompt} from './v18-piecewise-code-fixtures.mjs';
import {cases as backend,brief as backendBrief,data} from './v18-backend-fixtures.mjs';
import {cases as rich,brief as richBrief} from './v18-rich-block-fixtures.mjs';
import {cases as selection,additions} from './v18-selection-block-fixtures.mjs';
import {cases as edit,prompt as editPrompt,command as editCommand,damaged,repairs,configProof} from './v18-autonomous-repair-fixtures.mjs';
export {transport,damaged,repairs};
const sectors=[
 ['bicycle repair','servis biçikletash','réparation de vélos'],
 ['musical instrument workshop','punishte instrumentesh muzikore','atelier d’instruments musicaux'],
 ['solar panel installation','instalim panelesh diellore','installation de panneaux solaires'],
 ['printing business','biznes shtypi','imprimerie'],
 ['ceramics studio','studio qeramike','atelier de céramique'],
 ['woodworking workshop','punishte druri','atelier de menuiserie'],
 ['photography studio','studio fotografike','studio photographique'],
 ['language school','shkollë gjuhësh','école de langues'],
 ['museum','muze','musée'],
 ['garden equipment workshop','punishte pajisjesh kopshti','atelier de matériel de jardin']
];
const langs=['en','sq','fr'];
const opening=(l,i)=>({en:'Create a professional website for ',sq:'Krijo website profesional për ',fr:'Créez un site professionnel pour '})[l]+sectors[i][langs.indexOf(l)]+'.';
const replaceOpening=(prompt,l,i)=>prompt.replace(/^[^.]+\./u,opening(l,i));
export const vectors=[[1,2],[8,7],[9.5,17],[10,20],[10.5,12],[30,5],[31,6],[97.25,18]];
export function numericExpected(a,b,rate){
 const interval=Math.min(Math.max(a-10,0),20);
 const subtotal=Math.min(a,10)*rate+Math.min(Math.max(a-10,0),20)*2+Math.max(a-30,0);
 const allocation=(b-2)*100/18;
 const total=Math.round((subtotal+interval/2)*100)/100;
 return [interval,subtotal,allocation,total,Math.round((total-allocation)*100)/100,Math.round((100-Math.min(Math.max(a-10,0),20)*5)*100)/100].map(x=>Number(x.toPrecision(12)));
}
export function backendExpected(q,rate,fee,factor,tier){
 const subtotal=Math.min(q,10)*tier+Math.min(Math.max(q-10,0),20)*2+Math.max(q-30,0);
 return {subtotal,total:Math.round((subtotal*factor+fee+Math.min(Math.max(q-10,0),20)+rate-1)*100)/100};
}
const matrix=[];
for(const l of langs)for(let variant=0;variant<2;variant++){
 const add=(kind,i,props)=>matrix.push({id:'V18.10 '+kind+' '+l+' '+(variant+1),language:l,kind,variant,sector:sectors[i][0],...props});
 const j=naturalBrief(l,variant,!variant),jp=replaceOpening(j.text,l,variant).replace('"QA route"','"Visitor route '+(variant+1)+'"');
 add('journey',variant,{prompt:jp,c:journey[l],chains:j.chains,routes:j.routes});
 const n=numeric[l],rate=variant?6:5,np=replaceOpening(numPrompt(l),l,2+variant).replace('progressive('+n.names[0]+', 10, 3, 30, 2, 1)','progressive('+n.names[0]+', 10, '+rate+', 30, 2, 1)');
 add('numeric',2+variant,{prompt:np,c:n,rate});
 const b=backend[l],tier=variant?7:4,bp=replaceOpening(backendBrief(l),l,4+variant).replace('progressive('+b.w.q+', 10, 3, 30, 2, 1)','progressive('+b.w.q+', 10, '+tier+', 30, 2, 1)');
 const rows=[[33,13,7],[17,5,3],[4,2,1]].map(([q,r,f],i)=>{const values={...data(b,i),[b.fields[0]]:'QA1810-'+l+'-'+variant+'-'+i,[b.fields[2]]:q,[b.fields[3]]:r,[b.fields[4]]:f,[b.fields[5]]:5000};return {values,...backendExpected(q,r,f,b.factor,tier)}});
 add('backend',4+variant,{prompt:bp,c:b,tier,rows});
 const r=rich[l],s=selection[l],newPrice=variant?87:63,priceBase=variant?42:36,config=s.configBlock.replace((s.baseMinor/100).toFixed(2)+' '+s.currency,priceBase+'.00 '+s.currency);
 const selectionBlocks=additions(l).replace(s.configBlock,config);
 // A combined brief mixes all five V18.8/9 data-block types, not the old single-line equivalents.
 const rp=replaceOpening(richBrief(l).replace('- '+r.command,'- '+selectionBlocks.replaceAll('\n'+s.wizardBlock,'\n- '+s.wizardBlock).replaceAll('\n'+config,'\n- '+config)).replace(r.rows[0][2],newPrice+' EUR'),l,6+variant);
 add('rich',6+variant,{prompt:rp,c:r,selection:s,newPrice,priceBase});
 const e=edit[l],price=variant?31:23,newBase=configProof[l].newBase/100+variant+2;
 const ep=replaceOpening(editPrompt(l),l,8+variant).replace(e.rich.rows[0][2],(variant?112:91)+' EUR').replace('v178-record-proof@example.invalid','unused@example.invalid');
 const ec=editCommand(l,{pageFirst:!!variant}).replace('"20 EUR"','"'+price+' EUR"').replace(configProof[l].newBase/100+' EUR',newBase+' EUR');
 add('edit',8+variant,{prompt:ep,c:e,command:ec,price,newBase,record:{...e.record,email:'v1810-'+l+'-'+variant+'@example.invalid'}});
}
export {matrix};
