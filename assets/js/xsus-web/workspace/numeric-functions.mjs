// Fixed arities and explicit Math operations only. No raw code or extensible
// function registry is accepted from a prompt or from a project.
export const numericFunctions=Object.freeze({min:2,max:2,abs:1,round:1,ceil:1,floor:1});
export const numericArity=t=>typeof t==='string'&&Object.hasOwn(numericFunctions,t)?numericFunctions[t]:0;
export const hasNumericFunctions=graph=>graph.outputs.some(n=>(Array.isArray(n.program)?n.program:[...n.program.yes,...n.program.no]).some(t=>typeof t==='string'&&numericArity(t)));
export function numericInterval(tokens,ranges,integers){
 const s=[],push=(lo,hi,integral)=>{if(!Number.isFinite(lo)||!Number.isFinite(hi)||Math.abs(lo)>1e12||Math.abs(hi)>1e12||lo>hi)throw Error('Outside numeric limits');s.push({lo,hi,integral})};
 for(const t of tokens){
  if(typeof t==='number'){push(t,t,Number.isSafeInteger(t));continue}
  if(t.startsWith('$')){const k=t.slice(1),r=ranges.get(k);if(!r)throw Error('Unknown reference');push(r[0],r[1],integers.has(k));continue}
  const arity=numericArity(t);
  if(arity===1){const a=s.pop();if(!a)throw Error('Invalid unary operation');const {lo,hi}=a;
   if(t==='abs')push(lo<=0&&hi>=0?0:Math.min(Math.abs(lo),Math.abs(hi)),Math.max(Math.abs(lo),Math.abs(hi)),a.integral);
   else {const f=t==='round'?Math.round:t==='ceil'?Math.ceil:Math.floor;push(f(lo),f(hi),true)}
   continue
  }
  const b=s.pop(),a=s.pop();if(!a||!b)throw Error('Invalid binary operation');
  if(t==='min'||t==='max'){const f=t==='min'?Math.min:Math.max;push(f(a.lo,b.lo),f(a.hi,b.hi),a.integral&&b.integral);continue}
  if(!['+','-','*','/'].includes(t))throw Error('Unknown operation');
  if(t==='/'&&b.lo<=0&&b.hi>=0)throw Error('Possible division by zero');
  const v=[a.lo,a.hi].flatMap(x=>[b.lo,b.hi].map(y=>t==='+'?x+y:t==='-'?x-y:t==='*'?x*y:x/y));push(Math.min(...v),Math.max(...v),t!=='/'&&a.integral&&b.integral)
 }
 if(s.length!==1)throw Error('Invalid expression');return {range:[s[0].lo,s[0].hi],integral:s[0].integral}
}
// Preserve the exact V2 runtime for old artifacts. Only extended typed graphs
// receive the new hash-pinned interpreter. The replacement is fixed, not input.
export function extendedRuntime(old){
 const anchor="if(stack.length<2||!['+','-','*','/'].includes(t))throw Error();";
 const next="if(['abs','round','ceil','floor'].includes(t)){if(!stack.length)throw Error();const a=stack.pop();stack.push(checked(t==='abs'?Math.abs(a):t==='round'?Math.round(a):t==='ceil'?Math.ceil(a):Math.floor(a)));continue}if(t==='min'||t==='max'){if(stack.length<2)throw Error();const b=stack.pop(),a=stack.pop();stack.push(checked(t==='min'?Math.min(a,b):Math.max(a,b)));continue}"+anchor;
 if(old.split(anchor).length!==2)throw Error('Invalid runtime base');return old.replace(anchor,next);
}
