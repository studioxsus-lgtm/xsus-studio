import {describe,it,expect} from 'vitest';
import {checkedDeliveryOptimization} from '../../assets/js/xsus-web/workspace/publication-view.mjs';
const evidence={version:1,mode:'target-aware-runtime-delivery',sourceRevision:7,sourceChanged:false,beforeBytes:1100,afterBytes:1000,savedBytes:100,removedScripts:1,pages:[{path:'index.html',beforeBytes:1100,afterBytes:1000,savedBytes:100,removed:['search']}]};
describe('publication delivery optimization',()=>{
 it('accepts exact source-bound measured bytes and older engine responses',()=>{expect(checkedDeliveryOptimization(evidence,7,['index.html'],1000)).toEqual(evidence);expect(checkedDeliveryOptimization(undefined,7,['index.html'],1000)).toBeNull()});
 it('rejects stale, mismatched and embellished savings',()=>{for(const proof of [{...evidence,sourceRevision:8},{...evidence,savedBytes:999},{...evidence,sourceChanged:true},{...evidence,pages:[{...evidence.pages[0],removed:['unknown']}]},{...evidence,pages:[{...evidence.pages[0],path:'other.html'}]}])expect(()=>checkedDeliveryOptimization(proof,7,['index.html'],1000)).toThrow();expect(()=>checkedDeliveryOptimization(evidence,7,['index.html'],999)).toThrow()});
});
