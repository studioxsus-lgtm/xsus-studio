// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountMonitoringView,checkedMonitoring} from '../../assets/js/xsus-web/workspace/monitoring-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',release='33333333-3333-4333-8333-333333333333',now=Date.now(),tick=()=>new Promise(r=>setTimeout(r,0));
const initial=(id=a,published=true)=>({version:1,projectId:id,revision:0,published,release:published?release:null,enabled:false,nextDueAt:null,intervalMs:900000,manualCooldownMs:60000,maxSamples:96,status:published?'not_checked':'not_published',stale:false,latest:null,summary:{samples:0,successful:0,sampledAvailability:null,averageResponseMs:null,firstAt:null,lastAt:null},incidents:[],history:[],externalMonitor:false});
const sample={release,at:now,mode:'manual',status:'healthy',checks:[{target:'platform',path:'index.html',statusCode:200,durationMs:120,reason:null},{target:'platform',path:'contact.html',statusCode:200,durationMs:80,reason:null}]};
function fixture(published=true){
 document.documentElement.lang='en';document.body.innerHTML='<div id="container"></div>';let s={id:a,busy:false},data=initial(a,published),calls=[],listeners=new Set();
 const app={workspace:{snapshot:()=>s,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn)}},monitoring:{get:async id=>id===a?structuredClone(data):initial(id,false),mutate:async(id,input)=>{calls.push({id,input});data.revision++;if(input.action==='configure'){data.enabled=input.enabled;data.nextDueAt=input.enabled?now:null}else{data.status='healthy';data.latest=sample;data.history=[sample];data.summary={samples:1,successful:1,sampledAvailability:100,averageResponseMs:100,firstAt:now,lastAt:now}}return structuredClone(data)}}};
 const view=mountMonitoringView({document,container:document.querySelector('#container'),app}),root=document.querySelector('details'),button=x=>[...root.querySelectorAll('button')].find(e=>e.textContent===x);root.open=true;root.dispatchEvent(new Event('toggle'));
 return {view,root,button,calls,change(p){s={...s,...p};for(const fn of listeners)fn()},open(){root.open=true;root.dispatchEvent(new Event('toggle'))}}
}
it('runs real scoped monitoring action and displays measured route status, history and availability; explicit schedule approval',async()=>{
 const f=fixture();try{await tick();await tick();expect(f.root.textContent).toContain('Not checked');f.button('Check website now').click();await tick();expect(f.calls[0]).toEqual({id:a,input:{action:'check',expectedRevision:0,expectedRelease:release}});expect(f.root.textContent).toContain('HTTP 200 · 120 ms');expect(f.root.textContent).toContain('Sampled availability: 100%');expect(f.root.textContent).toContain('Monitoring check recorded.');
 const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
 try{f.button('Enable automatic checks').click();expect(f.calls.length).toBe(1);confirm.mockReturnValue(true);f.button('Enable automatic checks').click();await tick();expect(f.calls.at(-1).input).toEqual({action:'configure',expectedRevision:1,expectedRelease:release,enabled:true,approved:true});f.button('Disable automatic checks').click();await tick();expect(f.calls.at(-1).input.enabled).toBe(false)}finally{confirm.mockRestore()}
 document.documentElement.lang='sq';f.view.translate();expect(f.root.textContent).toContain('Monitorimi i website-it');expect(f.root.textContent).toContain('Disponueshmëria e matur: 100%');
 document.documentElement.lang='fr';f.view.translate();expect(f.root.textContent).toContain('Surveillance du site');expect(f.root.textContent).toContain('Disponibilité échantillonnée');
 }finally{f.view.dispose()}
});
it('private projects cannot be probed or scheduled, switching projects clears previous history',async()=>{
 const f=fixture(false);try{await tick();await tick();expect(f.button('Check website now').disabled).toBe(true);expect(f.button('Enable automatic checks').disabled).toBe(true);expect(f.root.textContent).toContain('Publish the project before checking.');f.change({id:b});expect(f.root.open).toBe(false);f.open();await tick();expect(f.root.textContent).toContain('Not published');expect(f.calls).toHaveLength(0)}finally{f.view.dispose()}
});
it('rejects malformed, cross-project and fabricated external-monitor metadata',()=>{
 expect(()=>checkedMonitoring(initial(b),a)).toThrow();expect(()=>checkedMonitoring({...initial(a),externalMonitor:true},a)).toThrow();expect(()=>checkedMonitoring({...initial(a),status:'healthy'},a)).toThrow();expect(()=>checkedMonitoring({...initial(a),history:[{...sample,checks:[{...sample.checks[0],path:'https://test.invalid'}]}]},a)).toThrow();expect(checkedMonitoring(initial(a),a).status).toBe('not_checked')
});
it('monitoring client uses authenticated API and maps bounded errors',async()=>{
 const requests=[],client=createWebClient({baseUrl:'https://example.test',getToken:async()=> 'owner-token',fetchImpl:async(url,options)=>{requests.push({url:String(url),options});return new Response(JSON.stringify(options.method==='POST'?{error:'Monitoring cooldown'}:initial(a)),{status:options.method==='POST'?429:200,headers:{'Content-Type':'application/json'}})}});
 expect((await client.getMonitoring(a)).projectId).toBe(a);expect(requests[0].url).toBe('https://example.test/projects/'+a+'/monitoring');expect(requests[0].options.headers.Authorization).toBe('Bearer owner-token');
 await expect(client.mutateMonitoring(a,{action:'check',expectedRevision:0,expectedRelease:release})).rejects.toMatchObject({code:'Monitoring cooldown',status:429})
});
