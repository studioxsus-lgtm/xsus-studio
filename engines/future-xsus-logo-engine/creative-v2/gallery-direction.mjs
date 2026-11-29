import {sculptedDirections} from './sculpted-direction.mjs';
// Reserve a distinct family per slot for galleries of up to six concepts.
// Retries explore geometry within the reserved family, not another slot's family.
export function galleryDirection(directions,slot,attempt,revision,count){
 const reserved=count<=directions.length&&directions.length===6&&directions.every(d=>sculptedDirections.includes(d));
 return directions[(slot+revision+(reserved?0:13*attempt))%directions.length];
}
