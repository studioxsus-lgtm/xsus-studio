import test from "node:test";
import assert from "node:assert/strict";
import {readRelationalDatabaseConfig} from "../relational-database-config.js";
test("disabled configuration needs no credentials",()=>assert.deepEqual(readRelationalDatabaseConfig({}),{enabled:false}));
test("accepts dedicated identity",()=>{
 const url="postgresql://xsus_relational_login:placeholder@localhost/postgres";
 assert.deepEqual(readRelationalDatabaseConfig({XSUS_RELATIONAL_DATA_ENABLED:"true",XSUS_RELATIONAL_DATABASE_URL:url}),{enabled:true,connectionString:url});
});
test("rejects administrative identity and unsafe connection parameters",()=>{
 for(const url of ["postgresql://postgres:placeholder@localhost/postgres","postgresql://xsus_relational_login:placeholder@localhost/postgres?sslmode=disable","postgresql://xsus_relational_login@localhost/postgres",undefined]){
 assert.throws(()=>readRelationalDatabaseConfig({XSUS_RELATIONAL_DATA_ENABLED:"true",XSUS_RELATIONAL_DATABASE_URL:url}));
 }
});
