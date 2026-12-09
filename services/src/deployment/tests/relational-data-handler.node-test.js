import test from "node:test";
import assert from "node:assert/strict";
import {createRelationalDataHandler} from "../relational-data-handler.js";
const ownerId="11111111-1111-4111-8111-111111111111",projectId="22222222-2222-4222-8222-222222222222";
test("relational handler derives owner from verified token",async()=>{
 const calls=[];
 const handler=createRelationalDataHandler({createUserClient:()=>({auth:{getUser:async()=>({data:{user:{id:ownerId}}})}}),execute:async input=>{calls.push(input);return {revision:0,records:{}}}});
 const body={projectId,operation:"snapshot.read"};
 assert.equal((await handler({authorization:"Bearer token",body})).status,200);
 assert.equal(calls[0].ownerId,ownerId);
 assert.equal((await handler({authorization:"Bearer token",body:{...body,ownerId}})).status,400);
 assert.equal((await handler({authorization:"",body})).status,401);
 assert.equal(calls.length,1);
});
test("invalid identity and backend failures do not expose private details",async()=>{
 const body={projectId,operation:"snapshot.read"};
 const handler=createRelationalDataHandler({createUserClient:()=>({auth:{getUser:async()=>({error:new Error("private")})}}),execute:async()=>{throw new Error("must not execute")}});
 assert.deepEqual(await handler({authorization:"Bearer token",body}),{status:401,body:{error:"authentication_required"}});
 const failing=createRelationalDataHandler({createUserClient:()=>({auth:{getUser:async()=>({data:{user:{id:ownerId}}})}}),execute:async()=>{throw new Error("private database detail")}});
 assert.deepEqual(await failing({authorization:"Bearer token",body}),{status:503,body:{error:"relational_data_unavailable"}});
});
