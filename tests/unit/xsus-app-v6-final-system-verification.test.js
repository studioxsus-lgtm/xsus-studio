import {describe,it,expect} from "vitest";
import {verifyFinalSystem as verify} from "../../src/xsus-app-build-engine/integration/final-system-verification.js";
describe("V6 final system verification",()=>{
 it("covers five scenarios",()=>expect(verify().scenarios).toHaveLength(5));
 it("passes preliminary generation checks",()=>expect(verify().preliminaryPassed).toBe(true));
 it("fingerprints every generated manifest",()=>{for(const s of verify().scenarios)expect(s.fingerprint.sha256).toMatch(/^[a-f0-9]{64}$/);});
 it("distinguishes project fingerprints",()=>expect(new Set(verify().scenarios.map(s=>s.fingerprint.sha256)).size).toBe(5));
 it("reports deterministic results",()=>expect(verify()).toEqual(verify()));
 it("requires live core verification",()=>expect(verify().productionBlockers).toContain("live-core-contracts"));
 it("requires database verification",()=>expect(verify().productionBlockers).toContain("persistent-database-and-business-logic"));
 it("requires deployment evidence",()=>expect(verify().productionBlockers).toContain("trusted-build-and-deployment-evidence"));
 it("never authorizes release from fixtures",()=>expect(verify()).toMatchObject({productionReady:false,releaseAuthorized:false}));
});
