import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
test("enabled relational CLI without database configuration exits cleanly and fails closed",()=>{
 const env={...process.env,XSUS_RELATIONAL_DATA_ENABLED:"true"};
 delete env.XSUS_RELATIONAL_DATABASE_URL;
 const result=spawnSync(process.execPath,[fileURLToPath(new URL("../standalone-server.js",import.meta.url))],{env,encoding:"utf8",timeout:10000});
 assert.ifError(result.error);
 assert.equal(result.status,1);
 assert.match(result.stderr,/\[xsus-relational-startup-failed\]/);
});
