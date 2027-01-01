// @vitest-environment jsdom
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {mountPromptHints} from '../../assets/js/xsus-web/workspace/prompt-hints.mjs';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';

let motion,hidden,dispose=[];
beforeEach(()=>{
  vi.useFakeTimers();
  hidden=false;
  vi.spyOn(document,'hidden','get').mockImplementation(()=>hidden);
  motion=new EventTarget();
  motion.matches=false;
  vi.stubGlobal('matchMedia',()=>motion);
  document.body.innerHTML='<textarea></textarea><button>Other</button>';
  document.documentElement.lang='en';
});
afterEach(()=>{
  for(const entry of dispose.splice(0))entry.dispose();
  vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();
});
function fixture(locale='en'){
  const prompt=document.querySelector('textarea'),hints=mountPromptHints({document,prompt});
  dispose.push(hints);
  const update=(patch={})=>hints.update({locale,base:'Describe your website',landing:true,...patch});
  update();
  return {prompt,update,hints};
}
const tick=()=>vi.advanceTimersByTime(6000);
describe('Non-invasive prompt onboarding',()=>{
  it.each([['en','restaurant'],['sq','restorant'],['fr','restaurant']])('cycles a finite set of localized examples (%s)',(locale,first)=>{
    const {prompt,update}=fixture(locale);
    expect(prompt.placeholder).toBe('Describe your website');
    tick();expect(prompt.placeholder).toContain(first);
    const examples=[prompt.placeholder];
    for(let i=0;i<3;i++){update();tick();examples.push(prompt.placeholder);}
    expect(new Set(examples).size).toBe(4);
    tick();expect(prompt.placeholder).toBe('Describe your website');
    vi.advanceTimersByTime(60000);expect(prompt.placeholder).toBe('Describe your website');
    expect(prompt.value).toBe('');expect(vi.getTimerCount()).toBe(0);
  });
  it('pauses on focus, preserves exact draft input and resumes only when empty and blurred',()=>{
    const {prompt}=fixture();tick();prompt.focus();
    expect(prompt.placeholder).toBe('Describe your website');vi.advanceTimersByTime(12000);expect(prompt.placeholder).toBe('Describe your website');
    prompt.value='  My own draft  ';prompt.dispatchEvent(new Event('input'));
    document.querySelector('button').focus();vi.advanceTimersByTime(24000);
    expect(prompt.value).toBe('  My own draft  ');expect(vi.getTimerCount()).toBe(0);
    prompt.value='';prompt.dispatchEvent(new Event('input'));tick();expect(prompt.placeholder).toContain('restaurant');
    expect(prompt.value).toBe('');
  });
  it('pauses on reduced motion, hidden tabs, disabled state, and existing projects',()=>{
    const {prompt,update}=fixture();tick();
    motion.matches=true;motion.dispatchEvent(new Event('change'));
    expect(prompt.placeholder).toBe('Describe your website');expect(vi.getTimerCount()).toBe(0);
    motion.matches=false;motion.dispatchEvent(new Event('change'));tick();expect(prompt.placeholder).toContain('restaurant');
    hidden=true;document.dispatchEvent(new Event('visibilitychange'));expect(vi.getTimerCount()).toBe(0);
    hidden=false;document.dispatchEvent(new Event('visibilitychange'));
    prompt.disabled=true;update();expect(vi.getTimerCount()).toBe(0);
    prompt.disabled=false;update({landing:false,base:'Describe a change'});vi.advanceTimersByTime(12000);
    expect(prompt.placeholder).toBe('Describe a change');expect(vi.getTimerCount()).toBe(0);
  });
  it('resets for language changes and cleans up on disposal',()=>{
    const {prompt,update,hints}=fixture();tick();update({locale:'fr',base:'Décrivez le site'});
    expect(prompt.placeholder).toBe('Décrivez le site');tick();expect(prompt.placeholder).toContain('Créez');
    hints.dispose();expect(vi.getTimerCount()).toBe(0);prompt.focus();prompt.blur();
    vi.advanceTimersByTime(12000);expect(prompt.placeholder).toBe('Décrivez le site');
  });
  it('integrates in the real unified view without writing a draft or invoking generation',async()=>{
    document.body.innerHTML='<select id="language"><option>en</option><option>sq</option><option>fr</option></select><section id="xsus-ai-workspace"></section>';
    let state={id:null,source:null,busy:false,dirty:false},listeners=new Set();
    const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
    const app={workspace,list:async()=>[],generate:vi.fn()};
    const drafts=new Map();
    const mounted=mountUnifiedView({document,container:document.querySelector('#xsus-ai-workspace'),app,promptDrafts:drafts});
    dispose.push(mounted);
    const prompt=document.querySelector('textarea[data-label-key="Website instructions"]');
    tick();expect(prompt.placeholder).toContain('restaurant');expect(drafts.size).toBe(0);
    document.documentElement.lang='sq';await Promise.resolve();tick();expect(prompt.placeholder).toContain('Krijo');
    prompt.value='My private instructions';prompt.dispatchEvent(new Event('input',{bubbles:true}));tick();
    expect(drafts.get(null)).toBe('My private instructions');expect(prompt.value).toBe('My private instructions');
    expect(app.generate).not.toHaveBeenCalled();
    state={...state,id:'11111111-1111-4111-8111-111111111111'};listeners.forEach(f=>f(state));
    expect(prompt.placeholder).toContain('ndryshim');
  });
});
