import {configuratorEditMention,isConfiguratorEditAttempt} from './configurator-edits.mjs';
import {wizardEditMention} from './wizard-edits.mjs';
import {prepareComponentAddition} from './component-synthesis.mjs';
import {parseFunctionalComponentEdit,prepareFunctionalComponentEdits} from './functional-component-edits.mjs';
import {extractPreservationRequest} from './natural-edit-request.mjs';
import {splitEditInstructions} from './compound-edit-intent.mjs';
import {editWebsiteContextually} from './contextual-edit.mjs';

// No partial edits: recognize the compound request from its text, not from
// untrusted operation labels returned by a regeneration provider.
export function isCombinedComponentEdit(prompt,language){
 const {command}=extractPreservationRequest(prompt);
 if(!configuratorEditMention.test(command)&&!wizardEditMention.test(command)&&!/(?<![\p{L}\p{N}_])(?:selector|zgjedh[eë]s|s[eé]lecteur|FAQ|tabel[eë]n|tabel[eë]s|tabela|tabel[eë]|tabele|table|tableau)(?![\p{L}\p{N}_])/iu.test(command))return false;
 let commands;try{commands=splitEditInstructions(command,language).commands}catch{return false}
 const parsed=commands.map(parseFunctionalComponentEdit);
 return parsed.some(Boolean)&&parsed.some(p=>!p);
}
export function prepareComponentEdit(files,prompt,language,{focus}={}){
 const addition=prepareComponentAddition(files,prompt,language);
 if(addition)return addition;
 if(isCombinedComponentEdit(prompt,language))return editWebsiteContextually(prompt,files,language,{focus});
 return prepareFunctionalComponentEdits(files,prompt,language,{focus});
}

export function isFunctionalComponentEditRequest(prompt,language){
 try{return splitEditInstructions(extractPreservationRequest(prompt).command,language).commands.some(c=>!!parseFunctionalComponentEdit(c)||isConfiguratorEditAttempt(c))}
 catch{return false}
}
