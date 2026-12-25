// Numbers from supported prose, not arbitrary arithmetic or locale guessing.
// Bounded exact vocabulary (cardinals 0–100; digit-by-digit decimals).
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[-‐‑–]/gu,' ').replace(/\s+/gu,' ');
const values=new Map();
const remember=(s,n)=>{const k=fold(s);if(values.has(k)&&values.get(k)!==n)values.set(k,NaN);else values.set(k,n)};
const en=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const sq=['zero','një','dy','tre','katër','pesë','gjashtë','shtatë','tetë','nëntë','dhjetë','njëmbëdhjetë','dymbëdhjetë','trembëdhjetë','katërmbëdhjetë','pesëmbëdhjetë','gjashtëmbëdhjetë','shtatëmbëdhjetë','tetëmbëdhjetë','nëntëmbëdhjetë'];
const fr=['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'];
for(const a of [en,sq,fr])a.forEach((s,n)=>remember(s,n));
remember('une',1);remember('njëqind',100);remember('një qind',100);remember('one hundred',100);remember('a hundred',100);remember('cent',100);
const tensEn=['twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'],tensSq=['njëzet','tridhjetë','dyzet','pesëdhjetë','gjashtëdhjetë','shtatëdhjetë','tetëdhjetë','nëntëdhjetë'];
for(let i=0;i<8;i++){const base=(i+2)*10;remember(tensEn[i],base);remember(tensSq[i],base);for(let n=1;n<10;n++){remember(tensEn[i]+' '+en[n],base+n);remember(tensSq[i]+' e '+sq[n],base+n)}}
// Standard French and Belgian tens; both represent the same literal value.
for(const [base,tens] of [[20,'vingt'],[30,'trente'],[40,'quarante'],[50,'cinquante'],[60,'soixante'],[70,'septante'],[80,'huitante'],[90,'nonante']]){
 remember(tens,base);for(let n=1;n<10;n++)remember(tens+(n===1?' et ':' ')+fr[n],base+n);
}
for(let n=10;n<20;n++)remember('soixante'+(n===11?' et ':' ')+fr[n],60+n);
remember('quatre-vingts',80);remember('quatre-vingt',80);
for(let n=1;n<20;n++)remember('quatre-vingt '+fr[n],80+n);
// Capture only the number vocabulary. This also prevents postpositive
// comparisons from swallowing a field name (e.g. "Visit hours are seven or more").
const accent={a:'[aàâä]',e:'[eéèêë]',i:'[iîï]',o:'[oôö]',u:'[uùûü]',c:'[cç]'};
const spelling=s=>[...s].map(c=>c===' '?String.raw`[\s\-‐‑–]+`:accent[c]??c).join('');
const choices=entries=>'(?:'+entries.sort((a,b)=>b.length-a.length).map(spelling).join('|')+')';
const integer=choices([...values].filter(([,n])=>Number.isFinite(n)).map(([k])=>k));
const digit=choices([...values].filter(([,n])=>Number.isInteger(n)&&n>=0&&n<=9).map(([k])=>k));
const gap=String.raw`[\s\-‐‑–]+`;
export const businessNumberPattern=String.raw`(?:-?\d{1,9}(?:[.,]\d{1,6})?|(?:(?:minus|negative|moins)${gap})?${integer}(?:${gap}(?:point|presje|virgule)${gap}${digit}(?:${gap}${digit}){0,5})?)`;
export function parseBusinessNumber(raw){
 if(typeof raw!=='string')return NaN;
 const s=raw.trim();
 if(/^-?\d{1,9}(?:[.,]\d{1,6})?$/.test(s)){
  // 1,000 / 1.000 are ambiguous between grouping and decimal.
  return /^[-]?[1-9]\d{0,2}[.,]\d{3}$/.test(s)?NaN:Number(s.replace(',','.'));
 }
 let k=fold(s),negative=false;
 if(/^(?:minus|negative|moins) /u.test(k)){negative=true;k=k.replace(/^(?:minus|negative|moins) /u,'')}
 let n=values.get(k);
 if(n===undefined){
  const m=/^(.+?) (?:point|presje|virgule) (.+)$/u.exec(k);
  if(!m)return NaN;
  const whole=values.get(m[1]),digits=m[2].split(' ').map(v=>values.get(v));
  if(!Number.isInteger(whole)||!digits.length||digits.length>6||digits.some(v=>!Number.isInteger(v)||v<0||v>9))return NaN;
  n=whole+Number('0.'+digits.join(''));
 }
 return negative?-n:n;
}
