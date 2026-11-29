import {createHash} from 'node:crypto';
export function brandGeometry(name){
 const normalized=name.normalize('NFKC').trim().toUpperCase();
 const digest=createHash('sha256').update(normalized).digest();
 return {seed:digest.readUInt32BE(0),initial:Array.from(normalized)[0]??'',length:Array.from(normalized).length};
}
export function brandConceptSeed(seed,name){
 return (seed^brandGeometry(name).seed)>>>0;
}
