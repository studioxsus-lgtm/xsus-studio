import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectDeliveryRuntimes,summarizeDeliveryOptimization} from '../delivery-optimization.mjs';
import {publicPage} from '../publication.mjs';
import {orderScript} from '../order-form.mjs';
const searchScript="search()";
test('only targetless, independently mounted runtimes are omitted',()=>{
 const opts={searchScript,orderScript,ordersEnabled:true};
 const empty=selectDeliveryRuntimes('<main>Plain page</main>',opts);
 assert.deepEqual(empty.removed,['search','basket']);assert.equal(empty.scripts,'');
 assert.equal(empty.savedBytes,Buffer.byteLength(selectDeliveryRuntimes('',opts,false).scripts));
 const search=selectDeliveryRuntimes('<input data-xs-search>',opts);assert.deepEqual(search.removed,['basket']);assert.match(search.scripts,/search\(\)/);
 const basket=selectDeliveryRuntimes('<form data-order><section data-basket-review></section></form>',opts);assert.deepEqual(basket.removed,['search']);assert.ok(basket.scripts.includes(orderScript));
 assert.deepEqual(selectDeliveryRuntimes('<input data-xs-search><form data-order><div data-basket-review>',opts).removed,[]);
 assert.deepEqual(selectDeliveryRuntimes('',{...opts,ordersEnabled:false}).removed,['search']);
});
test('public renderer reports exact byte savings without changing saved markup or other scripts',()=>{
 const path='index.html',release={id:'00000000-0000-4000-8000-000000000000',pages:{[path]:{lang:'en',html:'<!doctype html><html lang="en"><head><title>QA</title></head><body><main><h1>QA</h1></main></body></html>'}},features:{orders:true},catalog:[]};
 const saved=JSON.stringify(release),baseline=publicPage(release,path,undefined,{optimizeDelivery:false});
 let row;const rendered=publicPage(release,path,undefined,{onOptimization:r=>row=r});
 assert.equal(row.savedBytes,Buffer.byteLength(baseline)-Buffer.byteLength(rendered));assert.equal(row.afterBytes,Buffer.byteLength(rendered));assert.equal(JSON.stringify(release),saved);
 assert.equal(baseline.replace(/<script>[\s\S]*?<\/script>/g,''),rendered);
 const proof=summarizeDeliveryOptimization([row],7);assert.equal(proof.sourceRevision,7);assert.equal(proof.beforeBytes,Buffer.byteLength(baseline));assert.equal(proof.afterBytes,Buffer.byteLength(rendered));assert.equal(proof.removedScripts,2);assert.equal(proof.sourceChanged,false);
});
