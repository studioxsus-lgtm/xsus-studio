import test from "node:test";
import assert from "node:assert/strict";
import {createRelationalPostgresPool} from "../relational-postgres-pool.js";
const connectionString="postgresql://test:placeholder@localhost/test";
test("pool verifies connectivity and preserves bounded TLS configuration",async()=>{
 let options,closed=0;const calls=[];
 class Pool{constructor(config){options=config}on(){}async query(...args){calls.push(args);return {rows:[]}}async end(){closed++}}
 const pool=await createRelationalPostgresPool({connectionString,Pool});
 assert.equal(options.max,4);
 assert.equal(options.ssl.rejectUnauthorized,true);
 assert.deepEqual(calls[0],["SELECT 1"]);
 await pool.query("SELECT $1",[1]);
 assert.deepEqual(calls[1],["SELECT $1",[1]]);
 await pool.close();assert.equal(closed,1);
});
test("failed readiness closes pool and redacts underlying error",async()=>{
 let closed=0;
 class Pool{on(){}async query(){throw new Error("sensitive diagnostic")}async end(){closed++}}
 await assert.rejects(createRelationalPostgresPool({connectionString,Pool}),{message:"Relational database unavailable"});
 assert.equal(closed,1);
});
test("rejects connection options that could override TLS",async()=>{
 class Pool{constructor(){throw new Error("must not construct")}}
 await assert.rejects(createRelationalPostgresPool({connectionString:connectionString+"?sslmode=disable",Pool}),/Invalid database connection/);
});
