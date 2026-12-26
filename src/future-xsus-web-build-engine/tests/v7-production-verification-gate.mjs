// Final release-claim gate, not a per-customer publication policy. All
// benchmark observations must be present; a smaller smoke cannot certify V7.
// Keep the V7.14 threshold and V7.15 scoring rubric unchanged.
export function evaluateProductionBenchmark(r){
 const integer=n=>Number.isSafeInteger(n)&&n>=0,eq=(a,b)=>integer(a)&&integer(b)&&a===b;
 const allSites=102,expectedPairs=4950,expectedPages=306,expectedViews=918;
 const checks={
  sampleSize:eq(r?.requested,100)&&eq(r?.generatedSame,100)&&eq(r?.localeControls,2),
  sourceContracts:eq(r?.sourceContractsPreserved,100),
  diversity:eq(r?.sourceProfiles,100)&&eq(r?.reservationAxes,100)&&eq(r?.pairs,expectedPairs)&&eq(r?.similarityThreshold,85)&&eq(r?.similarPairs,0),
  quality:eq(r?.designTarget,85)&&eq(r?.siteTargets,allSites)&&eq(r?.identicalSiteTargets,100)&&integer(r?.minScore)&&r.minScore>=85&&r.minScore<=100&&eq(r?.viewTargets,expectedViews),
  previews:eq(r?.pages,expectedPages)&&eq(r?.privateViews,expectedViews)&&eq(r?.responsivePassed,expectedViews)&&eq(r?.accessibilityPassed,expectedViews),
  functions:eq(r?.functions,r?.expectedFunctions)&&eq(r?.expectedFunctions,1224)&&eq(r?.failedFunctionViews,0),
  backend:eq(r?.checksReady,allSites)&&eq(r?.backendPassed,1326),
  release:eq(r?.publicHead,expectedPages)&&eq(r?.publicViews,allSites*3)&&eq(r?.publicViewsPassed,allSites*3)&&eq(r?.unpublished,allSites),
  runIntegrity:eq(r?.errors,0)
 };
 return {version:1,checks,ready:Object.values(checks).every(Boolean),blocked:Object.keys(checks).filter(k=>!checks[k])};
}
