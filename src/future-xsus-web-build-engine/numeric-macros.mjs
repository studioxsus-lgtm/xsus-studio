// V17.3: compile higher-level numeric operations into the existing checked
// postfix instruction set. No new runtime opcodes, eval, or arbitrary JS.
const arities=Object.freeze({clamp:3,roundto:2,stepceil:2,stepfloor:2,remainder:2,spread:3});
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
 const [a,b,c]=args;let result;
 switch(name){
  case 'clamp': {const lo=literal(b),hi=literal(c);if(lo>hi)throw Error('Inverted clamp bounds');result=[...a,lo,'max',hi,'min'];break}
  case 'roundto': {const digits=literal(b);if(!Number.isSafeInteger(digits)||digits<0||digits>4)throw Error('Decimal places must be 0–4');const scale=10**digits;result=[...a,scale,'*','round',scale,'/'];break}
  case 'stepceil': {const step=positiveStep(b);result=[...a,step,'/','ceil',step,'*'];break}
  case 'stepfloor': {const step=positiveStep(b);result=[...a,step,'/','floor',step,'*'];break}
  case 'remainder': {const step=positiveStep(b);result=[...a,...a,step,'/','floor',step,'*','-'];break}
  case 'spread': result=[...a,...b,'max',...c,'max',...a,...b,'min',...c,'min','-'];break;
  default:throw Error('Unknown macro');
 }
 // Bound expansion at every recursive lowering, not only after full parsing.
 if(result.length>160)throw Error('Expanded formula is too complex');
 return result;
}
