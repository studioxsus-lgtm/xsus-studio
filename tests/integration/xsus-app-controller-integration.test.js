import {describe,it,expect,vi} from "vitest";
import {createXsusAppController} from "../../platform/xsus-app/xsus-app-controller.js";
function fixture(){
  const nodes=new Map();
  for(const id of ["app-form","prompt","platform","generate-button","result","message","status-dot","status-text","bridge-metric"]){
    nodes.set(id,{value:"",textContent:"",className:"",disabled:false,
      addEventListener:vi.fn(),removeEventListener:vi.fn()});
  }
  nodes.get("prompt").value="Build a secure app";
  nodes.get("platform").value="web";
  return {nodes,documentRef:{getElementById:id=>nodes.get(id)}};
}
describe("XSUS App controller — independent engine integration",()=>{
  it("uses one App gateway and retains architecture and AI outputs",async()=>{
    const {nodes,documentRef}=fixture();
    const processApp=vi.fn().mockResolvedValue({success:true,data:{architecture:"modular",modules:{intelligence:{success:true,data:{answer:"Use separate adapters"}}}}});
    const controller=createXsusAppController({documentRef,processApp,getStatus:()=>({connected:true})});
    const submit=nodes.get("app-form").addEventListener.mock.calls[0][1];
    await submit({preventDefault(){}});
    expect(processApp).toHaveBeenCalledTimes(1);
    expect(processApp).toHaveBeenCalledWith({prompt:"Build a secure app",platform:"web",useIntelligence:true,retrieveKnowledge:true});
    const output=JSON.parse(nodes.get("result").textContent);
    expect(output.app.data.architecture).toBe("modular");
    expect(output.ai.response.data.answer).toBe("Use separate adapters");
    expect(output.ai.status).toBe("completed");
    expect(nodes.get("generate-button").disabled).toBe(false);
    controller.dispose();
  });
  it("preserves App output when AI is unavailable",async()=>{
    const {nodes,documentRef}=fixture();
    const processApp=vi.fn().mockResolvedValue({success:false,data:{architecture:"ready",modules:{intelligence:{success:false}}}});
    createXsusAppController({documentRef,processApp,getStatus:()=>({connected:true})});
    await nodes.get("app-form").addEventListener.mock.calls[0][1]({preventDefault(){}});
    const output=JSON.parse(nodes.get("result").textContent);
    expect(processApp).toHaveBeenCalledTimes(1);
    expect(output.app.data.architecture).toBe("ready");
    expect(output.ai.status).toBe("unavailable");
  });
  it("reports App Engine failure without a second request",async()=>{
    const {nodes,documentRef}=fixture();
    const processApp=vi.fn().mockResolvedValue({success:false});
    createXsusAppController({documentRef,processApp,getStatus:()=>({connected:false})});
    await nodes.get("app-form").addEventListener.mock.calls[0][1]({preventDefault(){}});
    expect(processApp).toHaveBeenCalledTimes(1);
    expect(JSON.parse(nodes.get("result").textContent).ai.status).toBe("unavailable");
    expect(nodes.get("message").textContent).toBe("XSUS App Engine could not complete the request.");
  });
});
