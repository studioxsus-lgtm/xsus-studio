import {masterpieceReview} from './masterpiece-review.mjs';
import {sculptedDirections} from '../creative-v2/sculpted-direction.mjs';
export function premiumGalleryGate(variants){
 const applies=variants.some(v=>sculptedDirections.includes(v.document?.creative?.architecture));
 if(!applies)return null;
 const review=masterpieceReview(variants);
 const rejected=review.entries.filter(e=>e.status!=='measured_quality_pass');
 const families=variants.map(v=>v.document?.creative?.architecture);
 const duplicate=variants.length<=6&&new Set(families).size!==families.length;
 return {acceptable:!rejected.length&&!duplicate,rejected,duplicate,method:'measured-heuristic'};
}
