import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import { createXsusAppController } from "../../platform/xsus-app/xsus-app-controller.js";

const source = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

describe("XSUS App architecture guard", () => {
  it("keeps the controller on the App bridge without a parallel AI endpoint", () => {
    const code = source("platform/xsus-app/xsus-app-controller.js");
    expect(code).toContain('from "./xsus-app-bridge.js"');
    expect(code).not.toMatch(/xsus-ai-backend-client|requestXsusAI|\/api\/chat/);
  });
  it("routes knowledge configuration through the AI adapter", () => {
    const code = source("apps/app/integration/app-intelligence.js");
    expect(code).not.toMatch(/src\/(?:core|hyper-xsus-core)\//);
    expect(code).toContain("aiCore.configureKnowledgeAdapter(hyperCore)");
    expect(code).toContain("aiCore.configureKnowledgeAdapter(null)");
  });
  it("keeps Studio bridge dependent on the public App entry", () => {
    const code = source("platform/xsus-app/xsus-app-bridge.js");
    expect(code).toContain('from "../../apps/app/index.js"');
    expect(code).not.toMatch(/from\s+["'][^"']*src\/(?:core|hyper-xsus-core)\//);
  });
  it.each([true, false])("preserves architecture with module success=%s", async success => {
    const nodes = Object.fromEntries(["app-form","prompt","platform","generate-button","result","message","status-dot","status-text","bridge-metric"].map(id => [id, {value:"",textContent:"",addEventListener:vi.fn(),removeEventListener:vi.fn()}]));
    nodes.prompt.value = "Task manager";
    nodes.platform.value = "web";
    const app = {success,data:{architecture:{name:"Tasks"},modules:{intelligence:{success}}}};
    const processApp = vi.fn().mockResolvedValue(app);
    const controller = createXsusAppController({documentRef:{getElementById:id=>nodes[id]},processApp,getStatus:()=>({connected:true})});
    const submit = nodes["app-form"].addEventListener.mock.calls[0][1];
    await submit({preventDefault:vi.fn()});
    expect(processApp).toHaveBeenCalledTimes(1);
    expect(processApp).toHaveBeenCalledWith({prompt:"Task manager",platform:"web",useIntelligence:true,retrieveKnowledge:true});
    const output = JSON.parse(nodes.result.textContent);
    expect(output.app.data.architecture).toEqual({name:"Tasks"});
    expect(output.ai.status).toBe(success?"completed":"unavailable");
    expect(nodes["generate-button"].disabled).toBe(false);
    controller.dispose();
    expect(nodes["app-form"].removeEventListener).toHaveBeenCalledWith("submit",submit);
  });
});
