// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {mountWebsiteStatistics,checkStatistics} from '../../assets/js/xsus-web/workspace/statistics-view.mjs';
import {mountWebsiteOperations} from '../../assets/js/xsus-web/workspace/operations-view.mjs';
const DAY=86400000,tick=()=>new Promise(r=>setTimeout(r,0)),id='qa-project';
function statistics(projectId=id,{firstDay='2027-01-03',complete=true,published=true}={}){
 const days=Array.from({length:30},(_,i)=>{const date=new Date(Date.parse('2027-01-05T00:00:00Z')-(29-i)*DAY).toISOString().slice(0,10);return {date,views:firstDay===null||date<firstDay?null:date==='2027-01-03'?3:date==='2027-01-05'?2:0,contacts:date==='2027-01-04'?1:0,reservations:0,orders:0}});
 const make=n=>{const d=days.slice(-n),views=d.reduce((a,x)=>a+(x.views??0),0);return {days:d,views,unattributed:0,topPages:views?[{path:'index.html',views:3},{path:'menu.html',views:2}]:[],requests:{contacts:1,reservations:0,orders:0}}};
 return {projectId,publicAccess:false,published,metric:'successful-public-html-get',firstDay,complete,periods:{7:make(7),30:make(30)}};
}
function fixture(get=async()=>statistics()){
 document.documentElement.lang='en';document.body.innerHTML='<section id="stats"></section>';
 const container=document.querySelector('#stats');let current={id,revision:1,busy:false,dirty:false};
 const app={workspace:{snapshot:()=>current},analytics:{get}};
 const view=mountWebsiteStatistics({document,container,app});return {container,view,app,switch(){current={...current,id:'other'};view.reset()}};
}
describe('Real website statistics',()=>{
 it('shows server totals and UTC periods, distinguishes repeat requests from unique visitors',async()=>{
  const f=fixture();await f.view.refresh();const values=[...f.container.querySelectorAll('.studio-ops-metric strong')].map(e=>e.textContent);expect(values).toEqual(['5','1','0','0']);expect(f.container.textContent).toContain('not unique visitors');expect(f.container.textContent).toContain('index.html');expect(f.container.textContent).toContain('Not recorded');expect(f.container.querySelectorAll('table').length).toBe(2);
  const select=f.container.querySelector('select');select.value='30';select.dispatchEvent(new Event('change'));expect(f.container.querySelectorAll('table:last-child tbody tr').length).toBe(32);
  document.documentElement.lang='sq';f.view.translate();expect(f.container.textContent).toContain('Hapje të faqeve publike');document.documentElement.lang='fr';f.view.translate();expect(f.container.textContent).toContain('Consultations des pages publiques');f.view.dispose()
 });
 it('never displays zero traffic as historical evidence before recording begins',async()=>{
  const f=fixture(async()=>statistics(id,{firstDay:null,published:false}));await f.view.refresh();expect(f.container.querySelector('.studio-ops-metric strong').textContent).toBe('Not recorded');expect(f.container.textContent).toContain('No public page views recorded yet.');expect(f.container.textContent).toContain('not currently published');f.view.dispose();
 });
 it('rejects mismatched project, malformed counts or inconsistent periods and clears stale data on error',async()=>{
  let result=statistics();const f=fixture(async()=>result);await f.view.refresh();result=statistics('wrong');await f.view.refresh();expect(f.container.querySelector('.studio-ops-metric')).toBeNull();expect(f.container.textContent).toContain('could not be verified');
  const malformed=statistics();malformed.periods[7].views=999;expect(()=>checkStatistics(malformed,id)).toThrow('Invalid statistics');f.view.dispose();
 });
 it('shows a warning on incomplete capture and discards results from prior projects',async()=>{
  const f=fixture(async()=>statistics(id,{complete:false}));await f.view.refresh();expect(f.container.textContent).toContain('Some views could not be recorded');
  let done;const g=fixture(()=>new Promise(r=>done=r)),old=g.view.refresh();g.switch();done(statistics());await old;expect(g.container.querySelector('.studio-ops-metric')).toBeNull();g.view.dispose();f.view.dispose()
 });
 it('integrates in the business dashboard even for a site without operational features',async()=>{
  document.documentElement.lang='en';document.body.innerHTML='<div id="container"></div>';const container=document.querySelector('#container');
  const workspace={snapshot:()=>({id,revision:1,busy:false,dirty:false}),subscribe(){return()=>{}}};
  const get=async()=>({revision:0,sourceRevision:1,features:{contact:false,booking:false,catalog:false},publicAccess:false,contacts:[],reservations:[],catalog:[],orders:[],capacity:null});
  const view=mountWebsiteOperations({document,container,app:{workspace,operations:{get},analytics:{get:async()=>statistics()}}});const root=container.querySelector('details');root.open=true;root.dispatchEvent(new Event('toggle'));await tick();
  const button=container.querySelector('[data-ops-tab=stats]');expect(button.hidden).toBe(false);button.click();await tick();expect(container.querySelector('[data-ops-panel=stats]').hidden).toBe(false);expect(container.querySelector('[data-ops-panel=overview]').hidden).toBe(true);expect(container.querySelector('.studio-statistics').textContent).toContain('Most viewed pages');view.dispose();
 });
});
