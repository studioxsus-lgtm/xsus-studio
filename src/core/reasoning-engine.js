/** XSUS AI V4 Phase VII — native bounded rational arithmetic,
 * affine equations and propositional Horn inference. No eval or external model.
 * Formal entailment does not establish real-world truth.
 */
export const REASONING_ENGINE_VERSION="1.0.0";
const MAX_TEXT=4096,MAX_TOKENS=256,MAX_DIGITS=256,MAX_STEPS=100,MAX_DEPTH=32;
class ReasoningError extends Error{constructor(code){super(code);this.code=code}}
const fail=code=>{throw new ReasoningError(code)};
const abs=n=>n<0n?-n:n;
function gcd(a,b){a=abs(a);b=abs(b);while(b){[a,b]=[b,a%b]}return a||1n}
function rational(n,d=1n){
 if(!d)fail("division_by_zero");
 if(d<0n){n=-n;d=-d}
 // Limit work before reduction, then canonicalize.
 if(abs(n).toString().length>MAX_DIGITS*2+2||d.toString().length>MAX_DIGITS*2+2)fail("resource_limit");
 const g=gcd(n,d);n/=g;d/=g;
 if(abs(n).toString().length>MAX_DIGITS||d.toString().length>MAX_DIGITS)fail("resource_limit");
 return {n,d};
}
const zero=()=>rational(0n),one=()=>rational(1n);
const add=(a,b)=>rational(a.n*b.d+b.n*a.d,a.d*b.d);
const neg=a=>rational(-a.n,a.d);
const sub=(a,b)=>add(a,neg(b));
const mul=(a,b)=>rational(a.n*b.n,a.d*b.d);
const div=(a,b)=>rational(a.n*b.d,a.d*b.n);
const equal=(a,b)=>a.n===b.n&&a.d===b.d;
const fmt=a=>a.d===1n?a.n.toString():a.n+"/"+a.d;
function number(s){
 const [a,b=""]=s.split(".");
 if(a.length+b.length>64)fail("resource_limit");
 return rational(BigInt((a||"0")+b),10n**BigInt(b.length));
}
function power(a,b){
 if(b.d!==1n||abs(b.n)>32n)fail("unsupported_exponent");
 if(!a.n&&!b.n)fail("undefined_power");
 if(!b.n)return one();
 let p=abs(b.n),r=one(),base=a;
 while(p){if(p%2n)r=mul(r,base);p/=2n;if(p)base=mul(base,base)}
 return b.n<0n?div(one(),r):r;
}
const scalar=b=>({a:zero(),b}),variable=()=>({a:one(),b:zero()});
const form=v=>v.a.n?fmt(v.a)+"·x "+(v.b.n<0n?"− ":"+ ")+fmt(v.b.n<0n?neg(v.b):v.b):fmt(v.b);
function tokenize(s){
 const out=[];let i=0;
 while(i<s.length){
  if(/\s/u.test(s[i])){i++;continue}
  const m=s.slice(i).match(/^(?:\d+(?:\.\d+)?|\.\d+)/u);
  if(m){out.push(m[0]);i+=m[0].length}
  else if("+-*/^()x".includes(s[i]))out.push(s[i++]);
  else fail("unsupported_syntax");
  if(out.length>MAX_TOKENS)fail("resource_limit");
 }
 if(!out.length)fail("unsupported_syntax");return out;
}
function parse(expression,{allowVariable=false,steps=[]}={}){
 const tokens=tokenize(expression);let i=0,depth=0;
 function nested(fn){if(++depth>MAX_DEPTH)fail("resource_limit");try{return fn()}finally{depth--}}
 function operate(op,l,r){
  let v;
  if(op==="+")v={a:add(l.a,r.a),b:add(l.b,r.b)};
  else if(op==="-")v={a:sub(l.a,r.a),b:sub(l.b,r.b)};
  else if(op==="*"){
   if(l.a.n&&r.a.n)fail("nonlinear");
   v={a:add(mul(l.a,r.b),mul(r.a,l.b)),b:mul(l.b,r.b)};
  }else if(op==="/"){
   if(r.a.n)fail("nonlinear");
   v={a:div(l.a,r.b),b:div(l.b,r.b)};
  }else{
   if(r.a.n)fail("nonlinear");
   if(l.a.n){
    if(equal(r.b,one()))v=l;
    else fail("nonlinear");
   }else v=scalar(power(l.b,r.b));
  }
  if(steps.length>=MAX_STEPS)fail("resource_limit");
  steps.push(form(l)+" "+({"*":"×","/":"÷"}[op]??op)+" "+form(r)+" = "+form(v));
  return v;
 }
 function primary(){
  const t=tokens[i++];
  if(t==="("){const v=nested(sum);if(tokens[i++]!==")")fail("unsupported_syntax");return v}
  if(t==="x"&&allowVariable)return variable();
  if(typeof t==="string"&&/^(?:\d|\.)/u.test(t))return scalar(number(t));
  fail("unsupported_syntax");
 }
 function exponent(){let v=primary();if(tokens[i]==="^"){i++;v=operate("^",v,nested(unary))}return v}
 function unary(){if(tokens[i]==="+"){i++;return nested(unary)}if(tokens[i]==="-"){i++;const v=nested(unary);return {a:neg(v.a),b:neg(v.b)}}return exponent()}
 function product(){let v=unary();while(tokens[i]==="*"||tokens[i]==="/"||(allowVariable&&tokens[i]==="x"&&/^(?:\d|\.)/u.test(tokens[i-1]??""))){const op=tokens[i]==="x"?"*":tokens[i++];v=operate(op,v,unary())}return v}
 function sum(){let v=product();while(tokens[i]==="+"||tokens[i]==="-"){const op=tokens[i++];v=operate(op,v,product())}return v}
 const result=sum();if(i!==tokens.length)fail("unsupported_syntax");return result;
}
function normalizeExpression(s){return s.trim().replace(/×/gu,"*").replace(/÷/gu,"/").replace(/−/gu,"-").replace(/\bX\b/gu,"x")}
function arithmetic(s){
 const expression=normalizeExpression(s),steps=[];
 const result=parse(expression,{steps});
 return {result:fmt(result.b),steps,exact:true,verified:true};
}
function equation(s){
 const sides=normalizeExpression(s).split("=");
 if(sides.length!==2||!sides.some(x=>x.includes("x")))fail("unsupported_syntax");
 const steps=[],l=parse(sides[0],{allowVariable:true,steps}),r=parse(sides[1],{allowVariable:true,steps});
 const a=sub(l.a,r.a),b=sub(r.b,l.b);
 if(!a.n)return {result:b.n?"no_solution":"infinite_solutions",steps:[...steps,form(l)+" = "+form(r)],exact:true,verified:true};
 const x=div(b,a);
 const lv=add(mul(l.a,x),l.b),rv=add(mul(r.a,x),r.b);
 if(!equal(lv,rv))fail("verification_failed");
 return {result:fmt(x),steps:[...steps,fmt(a)+"·x = "+fmt(b),"x = "+fmt(x),fmt(lv)+" = "+fmt(rv)],exact:true,verified:true};
}
const atom=/^[a-z][a-z0-9_]{0,31}$/u;
function inference(s){
 const sections=s.trim().split(";");
 if(sections.length!==3)fail("unsupported_syntax");
 const labels=[/^(?:facts|fakte|faits)\s*:\s*(.*)$/iu,/^(?:rules|rregulla|règles|regles)\s*:\s*(.*)$/iu,/^(?:goal|qëllimi|qellimi|but)\s*:\s*(.*)$/iu];
 const values=sections.map((x,i)=>x.trim().match(labels[i])?.[1]);
 if(values.some(x=>x===undefined))fail("unsupported_syntax");
 const facts=values[0].split(",").map(x=>x.trim()).filter(Boolean),goal=values[2].trim();
 const rules=values[1].split(",").map(x=>x.trim()).filter(Boolean).map(rule=>{
  const parts=rule.split(/->|→/u);
  if(parts.length!==2)fail("unsupported_syntax");
  const premises=parts[0].split("&").map(x=>x.trim()),conclusion=parts[1].trim();
  if(!premises.length||premises.length>8||!premises.every(p=>atom.test(p))||!atom.test(conclusion))fail("unsupported_syntax");
  return {premises,conclusion};
 });
 if(facts.length>32||rules.length>32)fail("resource_limit");
 if(!facts.every(x=>atom.test(x))||!atom.test(goal))fail("unsupported_syntax");
 const known=new Map([...new Set(facts)].map(f=>[f,{conclusion:f,premises:[],ruleIndex:null}]));
 let changed=true;
 while(changed&&!known.has(goal)){
  changed=false;
  for(let i=0;i<rules.length;i++){
   const r=rules[i];if(known.has(r.conclusion)||!r.premises.every(p=>known.has(p)))continue;
   known.set(r.conclusion,{...r,ruleIndex:i});changed=true;
  }
 }
 if(!known.has(goal))return {status:"not_entailed",result:goal,proof:[],verified:false,externalTruthVerified:false};
 const proof=[],seen=new Set();
 function visit(x){if(seen.has(x))return;const p=known.get(x);for(const q of p.premises)visit(q);seen.add(x);proof.push(p)}
 visit(goal);
 // Replay the proof independently against the input facts/rules.
 const established=new Set();
 for(const p of proof){
  if(p.ruleIndex===null){if(!facts.includes(p.conclusion))fail("verification_failed")}
  else{const r=rules[p.ruleIndex];if(r.conclusion!==p.conclusion||r.premises.some(x=>!established.has(x)))fail("verification_failed")}
  established.add(p.conclusion);
 }
 if(!established.has(goal))fail("verification_failed");
 return {result:goal,proof,verified:true,externalTruthVerified:false};
}
const commands=[
 ["calculate",/^(?:calculate|compute|llogarit|calculez?|calculer)\s*[:=]?\s+(.+)$/isu],
 ["solve",/^(?:solve|zgjidh|résous|resous|résolvez|resolvez)\s*[:=]?\s+(.+)$/isu],
 ["infer",/^(?:infer|deduce|dedukto|nxirr përfundimin|nxirr perfundimin|déduis|deduis|déduisez|deduisez)\s*:\s*(.+)$/isu]
];
export function analyzeReasoningRequest(query){
 if(typeof query!=="string"||!query.trim())return null;
 const s=query.trim();
 for(const [operation,re] of commands){
  const m=s.match(re);
  if(!m)continue;
  const expression=m[1].trim();
  // Natural-language requests continue through the existing pipeline.
  if(operation!=="infer"&&!/^[\d.xX+\-*/^()=×÷−\s]+$/u.test(expression))return null;
  return {operation,expression};
 }
 // Bare numeric expressions require an unambiguous arithmetic operator.
 // Do not mistake ISO dates, bare fractions, identifiers or versions for requests.
 if(/^[\d.\s()+\-*/^×÷−]+$/u.test(s)&&/[+*^×÷]|(?:\s[-/]\s)/u.test(s)&&/\d/u.test(s))return {operation:"calculate",expression:s};
 return null;
}
export function reasonLocally(query){
 const request=analyzeReasoningRequest(query);
 if(!request)return Object.freeze({version:REASONING_ENGINE_VERSION,status:"unhandled",executionAuthorized:false});
 const {operation,expression}=request;
 const base={version:REASONING_ENGINE_VERSION,operation,executionAuthorized:false};
 try{
  if(expression.length>MAX_TEXT)fail("resource_limit");
  const r=operation==="infer"?inference(expression):operation==="solve"?equation(expression):arithmetic(expression);
  return Object.freeze({...base,status:"resolved",...r});
 }catch(error){
  if(!(error instanceof ReasoningError))throw error;
  return Object.freeze({...base,status:"abstained",reason:error.code,verified:false});
 }
}
const labels={
 en:{result:"Result",solution:"Solution",proof:"Formal derivation",premise:"Premise",notEntailed:"The conclusion cannot be derived from the supplied premises. This does not prove it false.",scope:"Valid only for the supplied premises.",none:"No solution.",infinite:"Infinitely many solutions.",unsupported:"I cannot solve this expression reliably in the supported syntax.",division_by_zero:"Division by zero is undefined.",resource_limit:"The problem exceeds the local reasoning limits.",nonlinear:"Only linear equations in x are supported.",unsupported_exponent:"Only integer exponents from −32 to 32 are supported.",undefined_power:"0 to the power 0 is undefined in this engine."},
 sq:{result:"Rezultati",solution:"Zgjidhja",proof:"Deduksioni formal",premise:"Premisë",notEntailed:"Përfundimi nuk mund të nxirret nga premisat e dhëna. Kjo nuk provon se është i rremë.",scope:"Vlen vetëm për premisat e dhëna.",none:"Nuk ka zgjidhje.",infinite:"Ka pafund zgjidhje.",unsupported:"Nuk mund ta zgjidh me siguri këtë shprehje në sintaksën e mbështetur.",division_by_zero:"Pjesëtimi me zero nuk është i përcaktuar.",resource_limit:"Problemi tejkalon kufijtë e motorit lokal.",nonlinear:"Mbështeten vetëm ekuacionet lineare me x.",unsupported_exponent:"Mbështeten vetëm eksponentët e plotë nga −32 deri në 32.",undefined_power:"0 në fuqinë 0 nuk është i përcaktuar në këtë motor."},
 fr:{result:"Résultat",solution:"Solution",proof:"Déduction formelle",premise:"Prémisse",notEntailed:"La conclusion ne découle pas des prémisses fournies. Cela ne prouve pas qu’elle est fausse.",scope:"Valable uniquement pour les prémisses fournies.",none:"Aucune solution.",infinite:"Une infinité de solutions.",unsupported:"Je ne peux pas résoudre cette expression de manière fiable dans la syntaxe prise en charge.",division_by_zero:"La division par zéro est indéfinie.",resource_limit:"Le problème dépasse les limites du moteur local.",nonlinear:"Seules les équations linéaires en x sont prises en charge.",unsupported_exponent:"Seuls les exposants entiers de −32 à 32 sont pris en charge.",undefined_power:"0 à la puissance 0 est indéfini dans ce moteur."}
};
export function createReasoningResponse({query,language}={}){
 const r=reasonLocally(query);if(r.status==="unhandled")return null;
 const l=labels[language]??labels.sq;
 let answer;
 if(r.status==="abstained")answer=l[r.reason]??l.unsupported;
 else if(r.status==="not_entailed")answer=l.notEntailed;
 else if(r.operation==="infer")answer=[l.proof,...r.proof.map(p=>p.ruleIndex===null?l.premise+": "+p.conclusion:p.premises.join(" + ")+" → "+p.conclusion),l.scope].join("\n");
 else if(r.result==="no_solution"||r.result==="infinite_solutions")answer=[r.result==="no_solution"?l.none:l.infinite,...r.steps].join("\n");
 else answer=[(r.operation==="solve"?l.solution+": x = ":l.result+": ")+r.result,...r.steps].join("\n");
 return {handled:true,answer,source:"xsus-native-reasoning-engine",version:r.version,metadata:{reasoning:Object.freeze({version:r.version,operation:r.operation,status:r.status,verified:r.verified===true,exact:r.exact===true,executionAuthorized:false,...(r.reason?{reason:r.reason}:{})})}};
}
