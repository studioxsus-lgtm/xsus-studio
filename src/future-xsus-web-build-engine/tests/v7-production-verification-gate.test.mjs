import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluateProductionBenchmark} from './v7-production-verification-gate.mjs';
function complete(){return {requested:100,generatedSame:100,localeControls:2,sourceContractsPreserved:100,sourceProfiles:100,reservationAxes:100,pairs:4950,similarityThreshold:85,similarPairs:0,designTarget:85,siteTargets:102,identicalSiteTargets:100,minScore:91,viewTargets:918,pages:306,privateViews:918,responsivePassed:918,accessibilityPassed:918,functions:1224,expectedFunctions:1224,failedFunctionViews:0,checksReady:102,backendPassed:1326,publicHead:306,publicViews:306,publicViewsPassed:306,unpublished:102,errors:0}}
test('complete evidence satisfies all release-claim checks',()=>assert.equal(evaluateProductionBenchmark(complete()).ready,true));
test('distinct source profiles cannot hide close visual pairs',()=>{const r=evaluateProductionBenchmark({...complete(),similarPairs:1});assert.equal(r.ready,false);assert.deepEqual(r.blocked,['diversity'])});
test('incorrect similarity threshold does not certify release',()=>assert.equal(evaluateProductionBenchmark({...complete(),similarityThreshold:99}).checks.diversity,false));
test('partial smoke and missing browser observations do not certify release',()=>{const r=evaluateProductionBenchmark({...complete(),requested:2,privateViews:18,publicHead:9});assert.equal(r.ready,false);assert.deepEqual(r.blocked,['sampleSize','previews','release'])});
test('quality failures and missing functional tests cannot pass',()=>{const r=evaluateProductionBenchmark({...complete(),siteTargets:101,minScore:84,functions:0,expectedFunctions:0});assert.deepEqual(r.blocked,['quality','functions'])});
test('backend, release, and cleanup are independently required',()=>{const r=evaluateProductionBenchmark({...complete(),checksReady:101,unpublished:101,errors:1});assert.deepEqual(r.blocked,['backend','release','runIntegrity'])});
test('unknown or nonnumeric observations fail closed',()=>{assert.equal(evaluateProductionBenchmark(null).ready,false);assert.equal(evaluateProductionBenchmark({...complete(),pairs:'4950'}).checks.diversity,false)});
