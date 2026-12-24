import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseStructuredBrief,declaredProjectName,structuredBriefScript} from '../structured-brief.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {randomUUID,createHash} from 'node:crypto';
export const prompt=`Create a complete, modern and professional website for an Albanian Cultural Center in Belgium.

PROJECT NAME:
Albanian Cultural Center Belgium

DESIGN STYLE:
Premium, minimalist, cinematic and elegant.

COLORS:
- Deep black (#0B0B0F)
- White (#FFFFFF)
- Metallic gold (#D4AF37)

WEBSITE STRUCTURE:

1. HERO SECTION
- Full-screen cinematic background
- Large animated headline:
  "Our Culture. Our Identity. Our Future."
- Subtitle about preserving Albanian culture
- Two buttons: "Discover More" and "Support Us"

2. ABOUT US
- Beautiful two-column layout
- Information about Albanian heritage
- Modern cards with subtle animations

3. OUR MISSION
- Three interactive cards:
  Preserve Culture
  Connect Generations
  Build Community

4. EVENTS
- Modern event cards
- Event dates and descriptions
- Interactive event details

5. DONATIONS
- Donation progress bar
- Donation amount selector
- Support button
- Clear donation goal

6. GALLERY
- Responsive image gallery
- Hover animations
- Fullscreen image preview

7. CONTACT
- Contact form
- Name, email and message fields
- Form validation

8. FOOTER
- Social media links
- Navigation links
- Copyright information

TECHNICAL REQUIREMENTS:
- Generate complete HTML, CSS and JavaScript
- Fully responsive design
- Smooth scrolling
- Interactive navigation
- Mobile hamburger menu
- Working buttons
- Modern animations
- Clean and organized code
- No broken links
- No placeholder functionality disguised as real functionality

IMPORTANT:
Generate a real, functional website,
not just a visual mockup.

Show the live preview and provide
the complete source code.

If any feature requires a backend,
clearly identify it instead of
pretending it works.`;
const spec={pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Generic',body:'Explore our approach and discover what we can create together.'}]},...['about','contact','gallery','services'].map(path=>({path:path+'.html',title:path,sections:[{kind:'hero',title:path,body:'Generic'}]}))],design:{palette:'studio'}};
const adapters={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:spec})};
const generate=input=>generateFromPrompt(input,adapters);
test('the actual cultural center brief produces ordered sections, explicit brand tokens and real navigation without inventing operational facts',async()=>{
 const b=parseStructuredBrief(prompt);assert.equal(declaredProjectName(prompt),'Albanian Cultural Center Belgium');assert.deepEqual(b.theme,{bg:'#0B0B0F',fg:'#FFFFFF',accent:'#D4AF37'});assert.deepEqual(b.roles,['hero','about','mission','events','support','gallery','contact','footer']);
 assert.deepEqual(b.mission,['Preserve Culture','Connect Generations','Build Community']);
 const r=await generate({prompt,name:'New website',language:'en'});assert.equal(r.status,'draft');assert.equal(r.publicationAuthorized,false);assert.equal(r.result.project.validation.valid,true);const {files}=r.result.project;
 assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')),['index.html']);const html=files['index.html'];assert.match(html,/Our Culture\. Our Identity\. Our Future\./);assert.match(html,/href="#about"[^>]*>Discover More/);assert.match(html,/href="#support"[^>]*>Support Us/);
 for(const role of ['hero','about','mission','events','support','gallery','contact'])assert.match(html,new RegExp('id="'+role+'"'));
 assert.match(html,/No confirmed events/);assert.match(html,/No approved photos/);assert.match(html,/donation goal and amount received have not been set/i);assert.match(html,/No online payments/);assert.doesNotMatch(html,/<meter /);
 assert.match(html,/data-xs-pledge="25"/);assert.match(html,/data-xs-feature="contact"/);assert.match(html,/type="submit" disabled/);assert.match(files['design.css'],/--bg:#0B0B0F;--fg:#FFFFFF;--accent:#D4AF37/);assert.equal(files['xs-brief.js'],structuredBriefScript);
 assert.equal(r.result.runtimeConnected,false);
});
test('another structured brief can supply confirmed dated events, goal and received values; missing values are never invented',async()=>{
 const request=prompt.replace('Albanian Cultural Center Belgium','Local Community Center').replace('Event dates and descriptions','Event: Community reading | 2027-01-15 | Confirmed reading programme').replace('Clear donation goal','Donation goal: €500\nDonations received: €125');
 const r=await generate({prompt:request,name:'Community',language:'en'});const html=r.result.project.files['index.html'];
 assert.match(html,/Community reading/);assert.match(html,/2027-01-15/);assert.match(html,/<meter min="0" max="500" value="125"/);assert.match(html,/owner-reported/);
 assert.equal(parseStructuredBrief('Build a restaurant with menu','en'),null);
});
test('actual authenticated publication API prepares structured sections; visitor contact works through existing owner storage',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-brief-'));const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate});const {server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{prompt,name:'New website',language:'en'}),id=created.job.id;assert.equal(created.job.name,'Albanian Cultural Center Belgium');
 const base='http://127.0.0.1:'+server.address().port,site=base+'/sites/'+id+'/index.html';const ops=await runtime.getOperations('owner',id);assert.equal(ops.features.contact,true);
 const input={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const check=await runtime.checkPublication('owner',id,input);assert.equal(check.ready,true,JSON.stringify(check));
 const preview=await runtime.previewPublication('owner',id,{...input,path:'index.html'});assert.match(preview.html,/name="message"/);assert.match(preview.html,/type="submit" disabled/);assert.match(preview.html,/href="#about"/);assert.match(preview.html,/scrollIntoView/);assert.match(preview.html,/auxclick/);assert.equal((await fetch(site)).status,404);
 const release=await runtime.mutatePublication('owner',id,{...input,action:'publish',approved:true});const response=await fetch(site);assert.equal(response.status,200);const html=await response.text();assert.match(html,/href="#contact"/);assert.match(html,/data-xs-pledge="25"/);assert.match(html,/method="post" action="\/sites\/[^"]+\/contact"/);
 const hashes=[...response.headers.get('content-security-policy').matchAll(/'sha256-([^']+)'/g)].map(m=>m[1]);for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert(hashes.includes(createHash('sha256').update(script[1]).digest('base64')));
 const contact=await fetch(base+'/sites/'+id+'/contact',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:release.release,requestId:randomUUID(),name:'QA contact',email:'qa@example.invalid',message:'Support enquiry only'})});assert.equal(contact.status,200);assert.equal((await runtime.getOperations('owner',id)).contacts[0].message,'Support enquiry only');
});
