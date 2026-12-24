import {posix} from 'node:path';
import {pageRole} from './content-grounding.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const priorities={museum:['exhibitions','tickets','announcements','contact'],restaurant:['menu','reservations','contact'],retail:['products','delivery','contact'],portfolio:['projects','gallery','contact'],professional:['services','appointments','contact'],education:['courses','admissions','contact'],hospitality:['rooms','reservations','gallery','contact'],appointments:['services','appointments','reservations','contact']};
// Home hero is a real route-based navigation surface. No fabricated business claims,
// links, photos, reviews, credentials or operating data. Graphic art uses CSS, not stock photos.
export function professionalHome(html,pages,profile,{actionRoles=[]}={}){
 if(!Object.hasOwn(priorities,profile))return html;
 const role=p=>{
  const normalize=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  if(profile==='hospitality'&&[p.path.split('/').pop().replace(/\.html$/i,''),p.title].some(v=>/^(?:rooms?|rooms and suites|suites?|dhoma|dhomat|chambres?|chambres et suites)$/.test(normalize(v))))return 'rooms';
  return pageRole(p);
 };
 const byRole=new Map(pages.filter(p=>p.path!=='index.html').map(p=>[role(p),p]));
 const chosen=[...new Set([...actionRoles,...priorities[profile]])].map(r=>byRole.get(r)).filter(Boolean).slice(0,2);
 const actions=chosen.length?'<div class="xs-hero-actions">'+chosen.map((p,i)=>'<a class="xs-hero-link'+(i?' xs-hero-secondary':'')+'" href="'+esc(posix.relative('.',p.path))+'">'+esc(p.title)+'</a>').join('')+'</div>':'';
 // Only edit the first generated hero; all other source content is retained.
 return html.replace(/(<section\b[^>]*data-section-kind="hero"[^>]*>)([\s\S]*?)(<\/section>)/,(_,start,body,end)=>start+'<div class="xs-hero-copy">'+body+actions+'</div><div class="xs-hero-art xs-art-'+profile+'" aria-hidden="true"><span></span><span></span><span></span></div>'+end).replace('<body>','<body class="xs-professional-home xs-profile-'+profile+'">');
}
export const professionalCss=String.raw`
/* XSUS V3: professional editorial composition */
body>header{max-width:none;padding:1rem clamp(1.25rem,5vw,4.5rem);gap:1.5rem}body>header strong{font-size:clamp(1.05rem,2vw,1.35rem);max-width:28ch}body>header nav a{font-size:.92rem;padding:.65rem .5rem}main{max-width:1240px}main>h1{font-weight:550;font-size:clamp(1.65rem,4vw,2.7rem);margin-block:1.2rem 1rem}main>section{padding:clamp(1.25rem,3vw,2.4rem)}main>section p{font-size:clamp(.98rem,1.4vw,1.1rem);line-height:1.65}body>footer p{font-size:.95rem;margin:0}
.xs-professional-home main>h1{font-size:.82rem;text-transform:uppercase;letter-spacing:.13em;color:var(--accent);margin-bottom:.75rem}
.xs-professional-home main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);align-items:center;text-align:left;justify-items:stretch;gap:clamp(1rem,3vw,3rem);padding:clamp(1.6rem,4.5vw,4rem);min-height:0;overflow:hidden}
.xs-hero-copy{min-width:0}.xs-professional-home .xs-hero-copy h2{font-size:clamp(2rem,4.5vw,3.8rem);line-height:1.05;margin:0 0 1.2rem;max-width:15ch}.xs-professional-home .xs-hero-copy p{margin:0 0 1.2rem;max-width:48ch}.xs-hero-actions{display:flex;flex-wrap:wrap;gap:.65rem;margin-top:1.5rem}.xs-hero-link{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:.7rem 1.2rem;border:1px solid var(--accent);border-radius:.5rem;background:var(--accent);color:var(--bg);font-size:.96rem;font-weight:700;text-decoration:none}.xs-hero-secondary{background:transparent;color:var(--accent)}.xs-hero-link:hover{text-decoration:underline}
.xs-hero-art{aspect-ratio:5/4;position:relative;overflow:hidden;isolation:isolate;border-radius:1rem;background:color-mix(in srgb,var(--accent) 10%,var(--surface));border:1px solid color-mix(in srgb,var(--accent) 35%,var(--surface))}.xs-hero-art span{position:absolute;display:block;border:1px solid var(--accent)}
.xs-art-restaurant{background:repeating-linear-gradient(45deg,transparent 0 16px,color-mix(in srgb,var(--accent) 9%,transparent) 16px 17px),color-mix(in srgb,var(--accent) 15%,var(--surface));border-radius:8rem 8rem 1rem 1rem}.xs-art-restaurant span:nth-child(1){inset:15%;border-radius:50%;border-width:3px}.xs-art-restaurant span:nth-child(2){inset:25%;border-radius:50%;background:color-mix(in srgb,var(--accent) 22%,var(--surface))}.xs-art-restaurant span:nth-child(3){inset:35%;border-radius:50%;border-style:dashed}
.xs-art-museum{border-radius:0;background:linear-gradient(90deg,color-mix(in srgb,var(--accent) 13%,var(--surface)),var(--surface))}.xs-art-museum span{bottom:12%;width:24%;height:65%;border-radius:50% 50% 0 0;background:color-mix(in srgb,var(--accent) 12%,var(--surface));border-width:2px}.xs-art-museum span:nth-child(1){left:10%}.xs-art-museum span:nth-child(2){left:38%;height:78%}.xs-art-museum span:nth-child(3){left:66%}
.xs-art-retail span{width:37%;height:49%;border-radius:1rem;background:color-mix(in srgb,var(--accent) 20%,var(--surface));box-shadow:0 12px 30px #00000014}.xs-art-retail span:nth-child(1){left:13%;top:12%;transform:rotate(-8deg)}.xs-art-retail span:nth-child(2){left:47%;top:25%;transform:rotate(8deg)}.xs-art-retail span:nth-child(3){left:29%;top:43%;transform:rotate(-3deg)}
.xs-art-portfolio{border-radius:0 3rem 0 3rem}.xs-art-portfolio span{width:60%;height:60%;top:20%;left:20%;border-radius:1rem;transform:rotate(12deg)}.xs-art-portfolio span:nth-child(2){transform:rotate(-12deg);background:color-mix(in srgb,var(--accent) 12%,var(--surface))}.xs-art-portfolio span:nth-child(3){transform:rotate(45deg);width:38%;height:38%;top:31%;left:31%}
.xs-art-professional span{height:65%;width:33%;border-radius:.65rem;top:17%;background:color-mix(in srgb,var(--accent) 14%,var(--surface))}.xs-art-professional span:nth-child(1){left:12%;transform:translateY(12%)}.xs-art-professional span:nth-child(2){left:34%}.xs-art-professional span:nth-child(3){left:56%;transform:translateY(-12%)}
.xs-art-education span{width:38%;height:66%;top:16%;background:color-mix(in srgb,var(--accent) 13%,var(--surface));border-radius:.5rem 1.5rem 1.5rem .5rem}.xs-art-education span:nth-child(1){left:12%;transform:skewY(7deg)}.xs-art-education span:nth-child(2){right:12%;transform:skewY(-7deg);border-radius:1.5rem .5rem .5rem 1.5rem}.xs-art-education span:nth-child(3){width:1px;left:50%;border:0;background:var(--accent)}
.xs-owner-cover{margin:1rem 0;max-width:100%;overflow:hidden;border-radius:.9rem}.xs-owner-cover img{display:block;width:100%;height:auto;max-height:520px;object-fit:cover}.xs-hero-art:has(.xs-owner-cover){aspect-ratio:5/4;background:none;border:0;border-radius:1rem}.xs-hero-art:has(.xs-owner-cover) span{display:none}.xs-hero-art .xs-owner-cover{position:absolute;inset:0;margin:0}.xs-hero-art .xs-owner-cover img{height:100%;max-height:none;object-fit:cover}
@media(max-width:720px){body>header{padding:.8rem 1rem;gap:.5rem}body>header strong{font-size:1.05rem}body>header nav a{font-size:.91rem}main{padding:1rem}main>section{padding:1.2rem}.xs-professional-home main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){grid-template-columns:minmax(0,1fr);padding:1.4rem;gap:1.3rem}.xs-professional-home .xs-hero-copy h2{font-size:clamp(2rem,8vw,2.8rem)}.xs-hero-art{aspect-ratio:16/9;max-height:290px}.xs-hero-art:has(.xs-owner-cover){aspect-ratio:16/9}.xs-hero-actions{margin-top:1rem}.xs-hero-link{flex:1 1 auto}}
`;


// Real compositions per sector. All actionable links still derive from reviewed
// routes; no fake imagery, business data, or online-payment capability.
const layouts={
 restaurant:`
 .xs-profile-restaurant>header{justify-content:center;text-align:center;flex-direction:column;gap:.45rem}
 .xs-profile-restaurant>header strong{font-family:Georgia,serif;font-size:1.55rem;font-weight:500;max-width:100%}
 .xs-profile-restaurant main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){background:var(--surface);border:1px solid var(--accent);border-radius:1rem 5rem 1rem 1rem}
 .xs-profile-restaurant .xs-hero-link{border-radius:2rem}
 .xs-profile-restaurant .xs-hero-copy h2{font-weight:500}
 `,
 retail:`
 .xs-profile-retail main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){background:color-mix(in srgb,var(--accent) 10%,var(--surface));border-radius:1rem;border:none}
 .xs-profile-retail .xs-hero-copy h2{font-weight:850;max-width:18ch}
 .xs-profile-retail .xs-hero-art{background:var(--surface);border:0;box-shadow:0 12px 30px #00000012}
 .xs-profile-retail .xs-hero-link{border-radius:.35rem}
 `,
 portfolio:`
 .xs-profile-portfolio>header{background:var(--bg);border-bottom:1px solid var(--accent)}
 .xs-profile-portfolio main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){background:transparent;border:0;border-radius:0;padding-inline:0}
 .xs-profile-portfolio .xs-hero-copy h2{font-weight:850;letter-spacing:-.07em}
 .xs-profile-portfolio .xs-hero-art{border-radius:0;aspect-ratio:1/1}
 @media(min-width:721px){.xs-profile-portfolio main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr)}.xs-profile-portfolio .xs-hero-art{grid-column:1;grid-row:1}.xs-profile-portfolio .xs-hero-copy{grid-column:2;grid-row:1}}
 `,
 museum:`
 .xs-profile-museum main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){border-radius:0;background:var(--surface);border-block:1px solid var(--accent);border-inline:0}
 .xs-profile-museum .xs-hero-copy h2{font-weight:500}
 .xs-profile-museum .xs-hero-link{border-radius:0}
 `,
 hospitality:`
 .xs-profile-hospitality>header{border-bottom:1px solid var(--accent)}
 .xs-profile-hospitality main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){grid-template-columns:minmax(0,1fr);text-align:center;justify-items:center;border:0;background:var(--surface);border-radius:0;gap:1.4rem}
 .xs-profile-hospitality .xs-hero-copy h2{max-width:26ch;margin-inline:auto;font-weight:500}
 .xs-profile-hospitality .xs-hero-copy p{margin-inline:auto}
 .xs-profile-hospitality .xs-hero-actions{justify-content:center}
 .xs-profile-hospitality .xs-hero-art{width:100%;aspect-ratio:3/1;border-radius:0;max-height:300px;background:linear-gradient(180deg,var(--surface) 0%,color-mix(in srgb,var(--accent) 18%,var(--surface)) 65%,var(--accent) 66%,color-mix(in srgb,var(--accent) 65%,var(--surface)) 100%)}
 .xs-art-hospitality span:nth-child(1){width:23%;height:62%;bottom:22%;left:18%;border-radius:50% 50% 0 0;background:var(--surface)}
 .xs-art-hospitality span:nth-child(2){width:23%;height:76%;bottom:22%;left:39%;border-radius:50% 50% 0 0;background:var(--surface)}
 .xs-art-hospitality span:nth-child(3){width:23%;height:62%;bottom:22%;left:60%;border-radius:50% 50% 0 0;background:var(--surface)}
 @media(max-width:720px){.xs-profile-hospitality .xs-hero-art{aspect-ratio:16/9}}
 `,
 appointments:`
 .xs-profile-appointments main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){background:color-mix(in srgb,var(--accent) 9%,var(--surface));border:0;border-radius:3rem}
 .xs-profile-appointments .xs-hero-copy h2{font-weight:750}
 .xs-profile-appointments .xs-hero-link{border-radius:2rem}
 .xs-art-appointments{border:0;border-radius:50% 50% 1.5rem 1.5rem;background:color-mix(in srgb,var(--accent) 17%,var(--surface))}
 .xs-art-appointments span:nth-child(1){width:58%;height:58%;left:21%;top:17%;border-radius:50%;background:var(--surface)}
 .xs-art-appointments span:nth-child(2){width:34%;height:34%;left:33%;top:29%;border-radius:50%;background:color-mix(in srgb,var(--accent) 16%,var(--surface))}
 .xs-art-appointments span:nth-child(3){width:64%;height:13%;left:18%;bottom:14%;border-radius:2rem;background:var(--accent)}
 `,
 education:`
 .xs-profile-education main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){border:0;border-bottom:5px solid var(--accent);background:var(--surface);border-radius:1rem}
 .xs-profile-education .xs-hero-copy h2{font-weight:750}
 `,
 professional:`
 .xs-profile-professional main>section[data-section-kind=hero]:first-of-type:has(.xs-hero-art){border:0;border-left:5px solid var(--accent);border-radius:.5rem;background:var(--surface)}
 .xs-profile-professional .xs-hero-copy h2{font-weight:700}
 `
};
export function professionalLayout(profile){
 if(!Object.hasOwn(layouts,profile))throw TypeError('Invalid professional layout');
 return '\n/* XSUS sector composition: '+profile+' */\n'+layouts[profile]+'\n.xs-professional-home .xs-hero-art:has(.xs-owner-cover){background:none;border:0}.xs-hero-art:has(.xs-owner-cover) .xs-owner-cover img{height:100%;object-fit:cover}';
}
