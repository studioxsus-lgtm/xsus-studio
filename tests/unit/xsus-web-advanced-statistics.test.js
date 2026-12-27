// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {mountWebsiteStatistics,checkAdvancedStatistics,checkStatistics} from '../../assets/js/xsus-web/workspace/statistics-view.mjs';
const DAY=86400000,id='qa-project',today=Date.parse('2027-01-05T00:00:00Z');
const dates=Array.from({length:30},(_,i)=>new Date(today-(29-i)*DAY).toISOString().slice(0,10));
const legacyDays=dates.map(date=>({date,views:date<'2027-01-03'?null:date==='2027-01-03'?3:date==='2027-01-05'?2:0,contacts:date==='2027-01-05'?4:0,reservations:0,orders:0}));
const basic=n=>({days:legacyDays.slice(-n),views:5,unattributed:0,topPages:[{path:'index.html',views:3},{path:'contact.html',views:2}],requests:{contacts:4,reservations:0,orders:0}});
const daily=dates.map(date=>({date,views:date==='2027-01-03'?3:date==='2027-01-05'?2:null,acceptedActions:date==='2027-01-03'?1:date==='2027-01-05'?2:null}));
const period=n=>({views:5,sources:{platform:4,connectedDomain:1},actions:{contacts:1,reservations:1,orders:1,collections:0},acceptedActions:3,actionsPer100Views:60,hourly:Array.from({length:24},(_,i)=>i===10?3:i===11?2:0),peakHour:10,observedDays:2,daily:daily.slice(-n).map(d=>({...d}))});
const advanced=()=>({version:1,available:true,metric:'aggregate-completed-public-html-and-new-accepted-submissions',timeZone:'UTC',firstDay:'2027-01-03',knownRecordingFailure:false,retentionDays:30,periods:{7:period(7),30:period(30)},comparison:{currentViews:5,previousViews:0,currentObservedDays:2,previousObservedDays:0,changePercent:null}});
const data=()=>({projectId:id,publicAccess:false,published:true,metric:'successful-public-html-get',firstDay:'2027-01-03',complete:true,periods:{7:basic(7),30:basic(30)},advanced:advanced()});
function fixture(get=async()=>data()){
 document.documentElement.lang='en';document.body.innerHTML='<section id="stats"></section>';const element=document.querySelector('#stats');const app={workspace:{snapshot:()=>({id,revision:1,busy:false,dirty:false})},analytics:{get}};return {element,view:mountWebsiteStatistics({document,container:element,app})}
}
it('advanced stats display recorded sources, hourly peak, accepted submissions distinct from saved manual records, and explicit gaps',async()=>{
 const f=fixture();try{await f.view.refresh();const panel=f.element.querySelector('.studio-stats-advanced');expect(panel).not.toBeNull();expect(panel.textContent).toContain('Advanced analytics');expect(panel.textContent).toContain('Measured page loads5');expect(panel.textContent).toContain('Accepted public submissions3');expect(panel.textContent).toContain('Accepted contacts1');expect(panel.textContent).toContain('Accepted reservations1');expect(panel.textContent).toContain('Accepted orders1');expect(panel.textContent).toContain('Connected domain1');expect(panel.textContent).toContain('Peak observed hour (UTC): 10:00–10:59');expect(panel.textContent).toContain('Accepted submissions per 100 measured page loads: 60');expect(panel.textContent).toContain('not a unique-visitor conversion rate');expect(panel.textContent).toContain('Not enough recorded days');expect(panel.textContent).toContain('Not recorded');
 expect(f.element.textContent).toContain('Saved contact requests4');const select=f.element.querySelector('select');select.value='30';select.dispatchEvent(new Event('change'));expect(f.element.querySelector('.studio-stats-advanced').textContent).toContain('Days with recorded activity: 2/30');document.documentElement.lang='sq';f.view.translate();expect(f.element.textContent).toContain('Analiza të avancuara');document.documentElement.lang='fr';f.view.translate();expect(f.element.textContent).toContain('Analyses avancées');
 }finally{f.view.dispose()}
});
it('rejects inconsistent hourly/source/action totals, fabricated comparison and false coverage',()=>{
 for(const mutate of [v=>v.periods[7].hourly[0]=1,v=>v.periods[7].sources.platform=9,v=>v.periods[7].actions.contacts=7,v=>v.comparison.changePercent=100,v=>v.periods[7].daily[0].views=0,v=>v.periods[7].peakHour=11]){const v=advanced();mutate(v);expect(()=>checkAdvancedStatistics(v)).toThrow('Invalid advanced')}
 expect(checkStatistics(data(),id).advanced.periods[7].views).toBe(5);
});
it('retains basic statistics when advanced storage is unavailable, and warns about known recording gaps',async()=>{
 let d=data();d.advanced={version:1,available:false,reason:'storage_unavailable'};const f=fixture(async()=>d);try{await f.view.refresh();expect(f.element.textContent).toContain('Basic statistics are unchanged');expect(f.element.textContent).toContain('Saved contact requests4');d=data();d.advanced.knownRecordingFailure=true;await f.view.refresh();expect(f.element.textContent).toContain('A recording failure is known')}finally{f.view.dispose()}
});
