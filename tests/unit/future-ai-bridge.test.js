import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createFutureAIAdapter } from '../../src/server/future-ai-bridge.js';
test('ordinary chat and disabled bridge never call upstream', async () => {
  const fetchImpl = () => { throw Error('unexpected network'); };
  assert.equal(await createFutureAIAdapter({ fetchImpl })({ query: 'Proofread: They writes.' }), null);
  assert.equal(await createFutureAIAdapter({ enabled: true, fetchImpl })({ query: 'Hello' }), null);
});
test('English opt-in proofread uses fixed endpoint and preserves review status', async () => {
  const bridge = createFutureAIAdapter({ enabled: true, fetchImpl: async (url, opts) => {
    assert.equal(url, 'https://future-xsus-core-api.onrender.com/v1/language/proofread');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.headers.Authorization, 'Bearer verified-token');
    assert.deepEqual(JSON.parse(opts.body), { text: 'They writes.', language: 'en' });
    return { ok: true, json: async () => ({ language: 'en', persisted: false, status: 'partial', text: 'They write.', review_required: true }) };
  }});
  assert.match((await bridge({ query: 'Proofread: They writes.', token: 'verified-token' })).answer, /Human review required/);
});
test('Albanian analysis reports unknown tokens without claiming correctness', async () => {
  const bridge = createFutureAIAdapter({ enabled: true, fetchImpl: async (url, opts) => {
    assert.ok(url.endsWith('/v1/language/analyze/sq'));
    assert.deepEqual(JSON.parse(opts.body), { text: 'Unë lexoj.', language: 'sq' });
    return { ok: true, json: async () => ({ language: 'sq', persisted: false, analysis: { tokens: [{ token: 'Unë', lexical_pos: null }], clause: null } }) };
  }});
  assert.match((await bridge({ query: 'Analizo shqipen: Unë lexoj.', token: 'verified-token' })).answer, /e papërcaktuar/);
});
test('invalid upstream contract and missing auth fail closed', async () => {
  const bridge = createFutureAIAdapter({ enabled: true, fetchImpl: async () => ({ok:true,json:async()=>({language:'en',persisted:true})}) });
  await assert.rejects(bridge({ query: 'Proofread: test' }));
  await assert.rejects(bridge({ query: 'Proofread: test', token: 'verified' }));
});
