// V17.3: compile higher-level numeric operations into the existing checked
// postfix instruction set. No new runtime opcodes, eval, or arbitrary JS.
const arities=Object.freeze({clamp:3,roundto:2,stepceil:2,stepfloor:2,remainder:2,spread:3,band:3,progressive:6,rescale:5});
export const numericMacroArity=name=>typeof name==='string'&&Object.hasOwn(arities,name)?arities[name]:0;
function literal(tokens){
 // Only an explicit number or its unary minus. Named constants have already
 // been replaced by the validated program compiler. Never infer a parameter.
 if(tokens.length===1&&typeof tokens[0]==='number'&&Number.isFinite(tokens[0]))return tokens[0];
 if(tokens.length===3&&tokens[0]===0&&typeof tokens[1]==='number'&&Number.isFinite(tokens[1])&&tokens[2]==='-')return -tokens[1];
 throw Error('A fixed numeric parameter is required');
}
function positiveStep(tokens){const n=literal(tokens);if(n<0.000001||n>1e9)throw Error('Step must be a positive bounded number');return n}
export function lowerNumericMacro(name,args){
 if(!numericMacroArity(name)||args.length!==numericMacroArity(name)||args.some(a=>!Array.isArray(a)||!a.length||a.length>160))throw Error('Invalid macro arguments');
 const [a,b,c,d,e,f]=args;let result;
 switch(name){
  case 'clamp': {const lo=literal(b),hi=literal(c);if(lo>hi)throw Error('Inverted clamp bounds');result=[...a,lo,'max',hi,'min'];break}
  case 'roundto': {const digits=literal(b);if(!Number.isSafeInteger(digits)||digits<0||digits>4)throw Error('Decimal places must be 0–4');const scale=10**digits;result=[...a,scale,'*','round',scale,'/'];break}
  case 'stepceil': {const step=positiveStep(b);result=[...a,step,'/','ceil',step,'*'];break}
  case 'stepfloor': {const step=positiveStep(b);result=[...a,step,'/','floor',step,'*'];break}
  case 'remainder': {const step=positiveStep(b);result=[...a,...a,step,'/','floor',step,'*','-'];break}
  case 'spread': result=[...a,...b,'max',...c,'max',...a,...b,'min',...c,'min','-'];break;
  // V18.3: explicitly bounded piecewise functions. Each segment consumes
  // only the portion of the input in that interval; no table lookup or JS eval.
  case 'band': {
   const lo=literal(b),hi=literal(c);if(lo>=hi||Math.abs(lo)>1e9||Math.abs(hi)>1e9)throw Error('Invalid band bounds');
   result=[...a,lo,'-',0,'max',hi-lo,'min'];break
  }
  case 'progressive': {
   const first=literal(b),rate1=literal(c),second=literal(d),rate2=literal(e),rate3=literal(f);
   if(first<=0||second<=first||second>1e9||[rate1,rate2,rate3].some(r=>r<0||r>1e6))throw Error('Invalid progressive bands or rates');
   result=[...a,0,'max',first,'min',rate1,'*',...a,first,'-',0,'max',second-first,'min',rate2,'*','+',...a,second,'-',0,'max',rate3,'*','+'];break
  }
  case 'rescale': {
   const lo=literal(b),hi=literal(c),start=literal(d),end=literal(e);
   if(lo>=hi||hi-lo<0.000001||[lo,hi,start,end].some(v=>Math.abs(v)>1e9))throw Error('Invalid rescale bounds');
   result=[...a,lo,'-',0,'max',hi-lo,'min',hi-lo,'/',end-start,'*',start,'+'];break
  }
  default:throw Error('Unknown macro');
 }
 // Bound expansion at every recursive lowering, not only after full parsing.
 if(result.length>160)throw Error('Expanded formula is too complex');
 return result;
}
