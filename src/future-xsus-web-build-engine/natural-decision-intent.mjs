// V14.3: multilingual conditional prose for typed natural calculation graphs.
// Exact names, explicit comparisons and both branches; no guessed business rules.
const grammar={
 en:{
  rule:/^if (.+?),? then set (.+?) to (.+?), otherwise (?:set it to|use) (.+)$/u,
  alt:/^if (.+?), set (.+?) to (.+?), otherwise (?:set it to|use) (.+)$/u,
  cmp:/^(.+?) is (at least|at most|more than|less than|equal to|not equal to) (.+)$/u,
  joins:{and:'all',or:'any'},
  comparisons:{'at least':'>=','at most':'<=','more than':'>','less than':'<','equal to':'==','not equal to':'!='},
  percent:/^(.+?) (?:percent|per cent|%) of (.+)$/u,
  infix:/^(.+?) (times|multiplied by|divided by|plus|minus) (.+)$/u,
  ops:{times:'*','multiplied by':'*','divided by':'/',plus:'+',minus:'-'}
 },
 sq:{
  rule:/^nese (.+?),? atehere vendos (.+?) ne (.+?), perndryshe (?:vendose ne|perdor) (.+)$/u,
  alt:/^nese (.+?), vendos (.+?) ne (.+?), perndryshe (?:vendose ne|perdor) (.+)$/u,
  cmp:/^(.+?) eshte (te pakten|maksimumi|me shume se|me pak se|e barabarte me|jo e barabarte me) (.+)$/u,
  joins:{dhe:'all',ose:'any'},
  comparisons:{'te pakten':'>=',maksimumi:'<=','me shume se':'>','me pak se':'<','e barabarte me':'==','jo e barabarte me':'!='},
  percent:/^(.+?) (?:per qind|%) (?:te|e) (.+)$/u,
  infix:/^(.+?) (shumezuar me|pjesetuar me|plus|minus|shtuar me|zbritur me) (.+)$/u,
  ops:{'shumezuar me':'*','pjesetuar me':'/',plus:'+',minus:'-','shtuar me':'+','zbritur me':'-'}
 },
 fr:{
  rule:/^si (.+?),? alors fixez (.+?) a (.+?), sinon (?:fixez-la a|fixez-le a|utilisez) (.+)$/u,
  alt:/^si (.+?), fixez (.+?) a (.+?), sinon (?:fixez-la a|fixez-le a|utilisez) (.+)$/u,
  cmp:/^(.+?) est (au moins|au maximum|plus de|moins de|egal a|egale a|different de|differente de) (.+)$/u,
  joins:{et:'all',ou:'any'},
  comparisons:{'au moins':'>=','au maximum':'<=','plus de':'>','moins de':'<','egal a':'==','egale a':'==','different de':'!=','differente de':'!='},
  percent:/^(.+?) (?:pour cent|%) de (.+)$/u,
  infix:/^(.+?) (fois|multiplie par|divise par|plus|moins) (.+)$/u,
  ops:{fois:'*','multiplie par':'*','divise par':'/',plus:'+',moins:'-'}
 }
};
const comparisons={
 '>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'>':(a,b)=>a>b,'<':(a,b)=>a<b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b
};
export const decisionQuestion={
 en:'Specify each conditional result as: If Quantity is at least 10 and Base is more than 50, set Discount to 10 percent of Base, otherwise set it to zero. Use one or two exact comparisons and both branches. All operands and bounds must be explicit.',
 sq:'Përcakto rezultatin me kusht, p.sh.: Nëse Sasia është të paktën 10 dhe Baza është më shumë se 50, vendos Zbritja në 10 për qind të Baza, përndryshe vendose në zero. Jep një ose dy kushte dhe të dyja degët me vlera të sakta.',
 fr:'Précisez chaque résultat conditionnel : Si Quantité est au moins 10 et Base est plus de 50, fixez Remise à 10 pour cent de Base, sinon fixez-la à zéro. Indiquez une ou deux comparaisons exactes et les deux branches.'
};
// The caller owns sentence segmentation, names, cardinal numbers, and graph
// validation. Keeping this grammar isolated also keeps existing AST bytes and
// published legacy runtimes unchanged.
export function readNaturalDecision(s,language){
 const g=grammar[language];if(!g)return null;
 const pattern=g.rule.test(s)?g.rule:g.alt.test(s)?g.alt:null;
 if(!pattern)return null;
 const m=pattern.exec(s);
 return {pattern,label:m[2],condition:m[1],yes:m[3],no:m[4]};
}
export function compileNaturalDecision(d,language,{refs,operand,number}){
 const g=grammar[language];
 // A conjunction may appear inside a written numeral (e.g. vingt et un).
 // First try exactly one comparison; then split only where a full second
 // comparison begins. Resolve all complete parses, rejecting ambiguity.
 const predicate=s=>{
  const m=g.cmp.exec(s);if(!m)return null;
  const field=refs.get(m[1].trim()),threshold=number(m[3].trim());
  return field&&Number.isFinite(threshold)&&Math.abs(threshold)<=1e9?{field,compare:g.comparisons[m[2]],threshold}:null;
 };
 const alternatives=[],one=predicate(d.condition);
 if(one)alternatives.push({version:1,...one});
 const separator=new RegExp(' ('+Object.keys(g.joins).join('|')+') ','gu');
 for(const m of d.condition.matchAll(separator)){
  const a=predicate(d.condition.slice(0,m.index)),b=predicate(d.condition.slice(m.index+m[0].length));
  if(a&&b)alternatives.push({version:2,mode:g.joins[m[1]],conditions:[a,b]});
 }
 if(alternatives.length!==1)throw Error('Ambiguous or unsupported conditions');
 const branch=s=>{
  // A branch can use a named input/derived value, explicit literal, percentage
  // of a reference, or one binary arithmetic expression. Chain named results
  // for longer computations; no implicit operator precedence.
  try{return [operand(s)]}catch{}
  const percent=g.percent.exec(s);
  if(percent){
   const n=number(percent[1].trim()),key=refs.get(percent[2].trim());
   if(!Number.isFinite(n)||n<0||n>100||!key)throw Error('Invalid percentage');
   return ['$'+key,n,100,'/','*'];
  }
  const m=g.infix.exec(s);
  if(!m)throw Error('Invalid branch');
  return [operand(m[1]),operand(m[3]),g.ops[m[2]]];
 };
 const yes=branch(d.yes),no=branch(d.no);
 if(JSON.stringify(yes)===JSON.stringify(no))throw Error('Identical decision branches');
 return {...alternatives[0],yes,no};
}
// For each comparison, conservative interval evidence of whether both outcomes
// are possible. This is not a claim that correlated derived variables are
// independent. Reject rules that are provably constant over declared domains.
export function decisionCanVary(p,ranges,integerKeys=new Set(),choices=new Map()){
 const list=p.version===2?p.conditions:[p],combine=outcomes=>p.mode==='any'?outcomes.some(Boolean):outcomes.every(Boolean);
 function probes(field,thresholds){
  if(choices.has(field))return choices.get(field);
  const [a,b]=ranges.get(field),bounds=[a,b,...thresholds.filter(t=>t>=a&&t<=b)].sort((x,y)=>x-y);
  if(integerKeys.has(field)){
   return [...new Set(bounds.flatMap(t=>[Math.floor(t)-1,Math.floor(t),Math.ceil(t),Math.ceil(t)+1]))].filter(t=>t>=a&&t<=b);
  }
  return [...bounds,...bounds.slice(1).map((v,i)=>bounds[i]+(v-bounds[i])/2)];
 }
 const truth=(c,n)=>comparisons[c.compare](n,c.threshold);
 if(list.every(c=>c.field===list[0].field)){
  const outcomes=probes(list[0].field,list.map(c=>c.threshold)).map(n=>combine(list.map(c=>truth(c,n))));
  return outcomes.includes(true)&&outcomes.includes(false);
 }
 const states=list.map(c=>{
  const outcomes=probes(c.field,[c.threshold]).map(n=>truth(c,n));return {yes:outcomes.includes(true),no:outcomes.includes(false)};
 });
 return p.mode==='any'?states.some(s=>s.yes)&&states.every(s=>s.no):states.every(s=>s.yes)&&states.some(s=>s.no);
}
