// @vitest-environment jsdom
import {it,expect,beforeEach} from 'vitest';
import {createPromptDrafts,clearOtherPromptDrafts} from '../../assets/js/xsus-web/workspace/prompt-drafts.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
beforeEach(()=>sessionStorage.clear());
it('keeps unsent starting idea and project-specific instructions after a reload; never shares between accounts',()=>{
 const first=createPromptDrafts(sessionStorage,'owner');first.set(null,'Starting idea');first.set(a,'Edit museum');first.set(b,'Edit café');
 const reloaded=createPromptDrafts(sessionStorage,'owner');expect(reloaded.get(null)).toBe('Starting idea');expect(reloaded.get(a)).toBe('Edit museum');expect(reloaded.get(b)).toBe('Edit café');expect(reloaded.isPersisted(a)).toBe(true);
 const other=createPromptDrafts(sessionStorage,'other');expect(other.get(a)).toBeUndefined();other.set(a,'Other account');
 reloaded.delete(a);expect(createPromptDrafts(sessionStorage,'owner').get(a)).toBeUndefined();expect(createPromptDrafts(sessionStorage,'other').get(a)).toBe('Other account');
 reloaded.clear();expect(createPromptDrafts(sessionStorage,'owner').get(null)).toBeUndefined();expect(createPromptDrafts(sessionStorage,'other').get(a)).toBe('Other account');
});
it('does not trust malformed storage and falls back to tab-memory when storage is denied',()=>{
 const key='xsus.web.prompt-drafts.v1.owner';sessionStorage.setItem(key,JSON.stringify([[a,'Valid'],['not-a-project','Bad']]));
 const draft=createPromptDrafts(sessionStorage,'owner');expect(draft.get(a)).toBeUndefined();expect(draft.set(a,'Fresh')).toBe(true);expect(draft.set(a,'')).toBe(true);expect(sessionStorage.getItem(key)).toBeNull();
 const denied=createPromptDrafts({getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}},'owner');expect(denied.set(a,'Temporary')).toBe(false);expect(denied.get(a)).toBe('Temporary');expect(denied.isPersisted(a)).toBe(false);
});
it('bounds tab storage and keeps newest instruction',()=>{
 const draft=createPromptDrafts(sessionStorage,'owner');for(let i=0;i<30;i++)draft.set(i.toString(16).padStart(8,'0')+'-1111-4111-8111-111111111111','x'.repeat(12000));
 expect(draft.get('0000001d-1111-4111-8111-111111111111')).toHaveLength(12000);expect(draft.get('00000000-1111-4111-8111-111111111111')).toBeUndefined();
 expect(JSON.parse(sessionStorage.getItem('xsus.web.prompt-drafts.v1.owner'))).toHaveLength(10);
});

it('removes previously authenticated accounts’ draft keys on a fresh identity without changing unrelated session data',()=>{
 createPromptDrafts(sessionStorage,'owner').set(a,'Old owner');createPromptDrafts(sessionStorage,'other').set(a,'Current owner');sessionStorage.setItem('unrelated','kept');
 clearOtherPromptDrafts(sessionStorage,'other');expect(createPromptDrafts(sessionStorage,'owner').get(a)).toBeUndefined();expect(createPromptDrafts(sessionStorage,'other').get(a)).toBe('Current owner');expect(sessionStorage.getItem('unrelated')).toBe('kept');
});
