import {describe,it,expect} from "vitest";
import {Readable} from "node:stream";
import {EventEmitter} from "node:events";
import {createAndroidWorkerHttps} from "../../services/src/build-worker/android-worker-https.js";

const url="https://trusted-worker.example/internal/android/build";
describe("Android compiler TLS transport",()=>{
 it("uses only the caller's deadline and streams the signed worker payload",async()=>{
  const controller=new AbortController();
  const post=createAndroidWorkerHttps({requestImpl(target,opts,onResponse){
   expect(target.href).toBe(url);
   expect(opts.signal).toBe(controller.signal);
   expect(opts.timeout).toBeUndefined();
   expect(opts.headers).toEqual({Authorization:"Bearer fixture","content-length":2});
   const req=new EventEmitter();
   req.end=body=>{
    expect(body).toBe("{}");
    const stream=Readable.from([Buffer.from("data")]);
    Object.assign(stream,{statusCode:200,headers:{"content-type":"application/octet-stream"}});
    onResponse(stream);
   };
   return req;
  }});
  const response=await post(url,{method:"POST",headers:{Authorization:"Bearer fixture"},body:"{}",signal:controller.signal});
  expect(response.status).toBe(200);
  expect(await new Response(response.body).text()).toBe("data");
 });
 it("does not start an already cancelled request",async()=>{
  const post=createAndroidWorkerHttps({requestImpl(){throw Error("unexpected request");}});
  await expect(post(url,{method:"POST",body:"{}",signal:AbortSignal.abort()})).rejects.toMatchObject({name:"AbortError"});
 });
});
