import { getUserAccessToken } from "./auth-session.js";

const endpoint = "https://xsus-studio.onrender.com/api/xsus-app/intelligence";
const languages = new Set(["en","sq","fr","de","es","it","pt","nl","ar","zh","ja","ko","ru"]);

async function request(payload, signal) {
  if (!/^https:\/\/(www\.)?xsusstudio\.com$/.test(globalThis.location?.origin ?? "")) throw new Error("official_site_only");
  const token = await getUserAccessToken();
  if (typeof token !== "string" || !token || /\s/.test(token)) throw new Error("sign_in_required");
  const body = JSON.stringify(payload);
  if (new TextEncoder().encode(body).length > 32000) throw new Error("request_too_large");
  const timeout = AbortSignal.timeout(20000);
  const response = await fetch(endpoint, {method:"POST", headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},body,credentials:"omit",cache:"no-store",redirect:"error",signal:signal ? AbortSignal.any([signal,timeout]) : timeout});
  if (!response.ok) throw new Error(response.status === 401 ? "sign_in_required" : "gateway_"+response.status);
  const result = await response.json();
  if (!result || result.success !== true) throw new Error("invalid_gateway_response");
  return result;
}

export async function analyzeAppGoal(query, {language="en",signal}={}) {
  if (typeof query !== "string" || !query.trim() || query.length > 8000 || !languages.has(language)) throw new Error("invalid_input");
  const result = await request({operation:"intelligence.process",input:{query:query.trim(),language}},signal);
  if (typeof result.answer !== "string" || !result.answer.trim()) throw new Error("invalid_gateway_response");
  return result;
}

export async function retrieveAppKnowledge(query, {language="en",limit=5,signal}={}) {
  if (typeof query !== "string" || !query.trim() || query.length > 8000 || !languages.has(language) || !Number.isInteger(limit) || limit < 1 || limit > 20) throw new Error("invalid_input");
  const result = await request({operation:"knowledge.retrieve",query:query.trim(),options:{language,limit,includeRelated:true}},signal);
  if (result.source !== "hyper-xsus-core" || !Array.isArray(result.results) || result.count !== result.results.length || result.count > limit) throw new Error("invalid_gateway_response");
  return result;
}
