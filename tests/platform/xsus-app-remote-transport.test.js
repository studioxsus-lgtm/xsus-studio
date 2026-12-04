import {describe,it,expect,vi} from "vitest";
import {createAppRemoteTransport} from "../../apps/app/integration/app-remote-transport.js";
const config={endpoint:"https://gateway.example/app",allowedOrigin:"https://gateway.example"};
const token="test-token";
describe("App production transport",()=>{
  it("uses configured HTTPS destination and explicit bearer authentication",async()=>{
    const fetchImpl=vi.fn().mockResolvedValue({ok:true,json:async()=>({success:true,data:{}})});
    const transport=createAppRemoteTransport({...config,fetchImpl});
    expect(await transport.request({prompt:"test"},{token})).toEqual({success:true,data:{}});
    expect(fetchImpl).toHaveBeenCalledWith(config.endpoint,expect.objectContaining({method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},credentials:"omit",redirect:"error",cache:"no-store"}));
  });
  it.each(["http://gateway.example/app","https://other.example/app","https://gateway.example/app?x=1","https://user@gateway.example/app"])("rejects unsafe endpoint %s",endpoint=>{
    expect(()=>createAppRemoteTransport({...config,endpoint})).toThrow();
  });
  it("rejects missing token without network access",async()=>{
    const fetchImpl=vi.fn();
    await expect(createAppRemoteTransport({...config,fetchImpl}).request({})).rejects.toThrow("Access token");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("rejects malformed responses",async()=>{
    const fetchImpl=vi.fn().mockResolvedValue({ok:true,json:async()=>({answer:"invalid"})});
    await expect(createAppRemoteTransport({...config,fetchImpl}).request({},{token})).rejects.toThrow("APP_REMOTE_INVALID_RESPONSE");
  });
  it("rejects HTTP failure without fallback",async()=>{
    const fetchImpl=vi.fn().mockResolvedValue({ok:false,status:503});
    await expect(createAppRemoteTransport({...config,fetchImpl}).request({},{token})).rejects.toThrow("APP_REMOTE_UNAVAILABLE");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it("bounds a stalled request",async()=>{
    const fetchImpl=vi.fn(()=>new Promise(()=>{}));
    await expect(createAppRemoteTransport({...config,fetchImpl,timeoutMs:10}).request({},{token})).rejects.toThrow("APP_REMOTE_TIMEOUT");
    expect(fetchImpl.mock.calls[0][1].signal.aborted).toBe(true);
  });
  it("cancels a pending request",async()=>{
    const controller=new AbortController();
    const fetchImpl=vi.fn(()=>new Promise(()=>{}));
    const pending=createAppRemoteTransport({...config,fetchImpl}).request({},{token,signal:controller.signal});
    controller.abort();
    await expect(pending).rejects.toThrow("APP_REMOTE_CANCELLED");
  });
  it("rejects oversized payloads",async()=>{
    const fetchImpl=vi.fn();
    await expect(createAppRemoteTransport({...config,fetchImpl}).request({prompt:"x".repeat(65536)},{token})).rejects.toThrow("Invalid request payload");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
