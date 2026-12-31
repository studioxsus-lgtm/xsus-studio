import {checkedCollectionQA} from './collection-qa-view.mjs?v=161';
const hasCollections=files=>Object.entries(files??{}).some(([path,html])=>path.endsWith('.html')&&typeof html==='string'&&/\b(?:data-xs-collection\s*=|class="xs-data-collection|id="xs-collection-)/i.test(html.replace(/<!--[\s\S]*?-->|<(script|style|template|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi,'')));
export const needsCollectionRepairVerification=(result,before)=>!!result.repairReport&&(hasCollections(before)||hasCollections(result.files)||result.repairReport.fixes?.some(f=>['repair-collection-definition','repair-collection-identity'].includes(f.code)));
export function checkedCollectionRepairVerification(proof,id,revision){
 if(!proof||proof.version!==1||proof.mode!=='isolated-repair-retest')throw Error('Invalid collection repair verification');
 const before=checkedCollectionQA(proof.before,id,revision),after=checkedCollectionQA(proof.after,id,revision,'isolated-repair-candidate');
 if(after.status!=='passed'||after.collections<1||after.counts.failed!==0||after.counts.inconclusive!==0||!after.tests.some(t=>t.code==='source-contract'&&t.status==='passed'))throw Error('Invalid collection repair verification');
 return {version:1,mode:proof.mode,before,after}
}
export function collectionRepairLines(proof,t){
 if(!proof)return [];
 const counts=r=>[t('Passed')+': '+r.counts.passed,t('Failed')+': '+r.counts.failed,t('Inconclusive')+': '+r.counts.inconclusive,t('Not applicable')+': '+r.counts.notApplicable].join(' · ');
 return [t('Isolated backend tests before repair')+': '+counts(proof.before),t('Isolated backend retest of proposed code')+': '+counts(proof.after),t('The corrected backend passed. No real records were changed. Review before saving.'),t('Existing user grants require renewal after a new saved version.'),''];
}
