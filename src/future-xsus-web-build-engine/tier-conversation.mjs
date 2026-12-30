// Explicit conversational changes to a saved, canonical tier schedule.
import {parseBusinessNumber} from './business-number.mjs';
export const tierEditKinds=Object.freeze(['program-tier-rate','program-tier-threshold']);
const intro=String.raw`(?:change|set|ndrysho|vendos|modifie(?:r|z)?|changez|fixez)`;
const rate=String.raw`(?:the rate of tier|rate of tier|tarif[eë]n e nivelit|le tarif de la tranche)`;
const threshold=String.raw`(?:the threshold of tier|threshold of tier|pragun e nivelit|le seuil de la tranche)`;
const prefix=new RegExp('^'+intro+'\\s+(?:'+rate+'|'+threshold+')(?=\\s|$)','iu');
export const isTierEditStart=s=>prefix.test(s.trim());
const command=new RegExp('^'+intro+'\\s+('+rate+'|'+threshold+')\\s+([1-5])\\s+(?:to|n[eë]|en|à)\\s+(.+?)[.!]?$','iu');
export function parseTierEdit(text){
 if(!isTierEditStart(text))return null;
 const m=command.exec(text);if(!m)throw Error('Specify the tier and value');
 const value=parseBusinessNumber(m[3]);if(!Number.isFinite(value)||value<0||value>1000000)throw Error('Invalid tier value');
 return {kind:new RegExp('^'+rate+'$','iu').test(m[1])?'program-tier-rate':'program-tier-threshold',tier:Number(m[2]),value};
}
export const tierHelp={
 en:'Specify a saved tiered estimate and the tier number, e.g. In tool "Workshop estimate", change rate of tier 2 to four and change threshold of tier 1 to 12. The last tier has no upper threshold. Other programs, data and pricing mode are unchanged.',
 sq:'Përcakto përllogaritjen me nivele dhe numrin e nivelit, p.sh. Në mjetin "Oferta e punishtes", ndrysho tarifën e nivelit 2 në katër dhe ndrysho pragun e nivelit 1 në 12. Niveli i fundit nuk ka prag të sipërm. Programet, të dhënat dhe mënyra e tarifimit nuk ndryshojnë.',
 fr:'Précisez l’estimation par tranches et le numéro : Dans le programme "Estimation atelier", modifiez le tarif de la tranche 2 à quatre et modifiez le seuil de la tranche 1 à 12. La dernière tranche n’a pas de seuil supérieur. Les autres programmes, données et le mode tarifaire sont inchangés.'
};
