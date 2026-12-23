import {linkedPreview} from "./linked-preview.js?v=tickets42";
import {linkedSchema,projectGoal} from "./linked-schema.js?v=tickets42";
import {financeMode,financePreview} from "./finance-preview.js?v=design3";
import {bookingMode,calendarPreview} from "./calendar-preview.js?v=tickets42";
import {stockRules,stockPreview} from "./stock-preview.js?v=tickets42";
import {isLibrary,libraryPreview} from "./library-preview.js?v=tickets42";
import {androidForms} from "./android-forms.js?v=tickets42";
import {businessModules,previewPages,businessLabels} from "./business-modules.js?v=1";
import {compileUnifiedApplication,compileCompositeApplication} from "./application-spec-compiler.js?v=20261208-composite3";
import {compileUniversalApplicationDraft} from "./universal-application-pipeline.js?v=20261210-v6";
import {getUserAccessToken} from './auth-session.js';
import {reservationAppSpec} from './app-specification/reservations.js?v=reservation2';
import {createDraftPlan} from './hyper-future-bridge-client.js?v=20261122-goalplan1';

// The installed Build Engine accepts a single goal and classifies its first
// 100 characters. Prioritize the reviewed domain before adding plan detail.
const buildDomains = [
  ['booking', /\b(bookings?|appointments?|reservations?)\b/i],
  ['store', /\b(shops?|stores?|inventory|products?|ecommerce)\b/i],
  ['budget', /\b(budgets?|expenses?|finance)\b/i],
  ['tasks', /\b(tasks?|todos?|kanban|project management|detyr[a-zë]*|projekt[a-zë]*)\b/i]
];
function plannedBuildGoal(goal, result) {
  const reviewed = result.language?.text;
  const tasks = result.plan.steps.map(step => step?.task);
  if (typeof reviewed !== 'string' || !reviewed.trim() || !tasks.length ||
      tasks.some(task => typeof task !== 'string' || !task.trim())) {
    throw new Error('Invalid planning response');
  }
  const detail = tasks.join('\n');
  const domain = [reviewed, goal, detail].map(text =>
    buildDomains.find(([, pattern]) => pattern.test(text))?.[0]
  ).find(Boolean);
  // Put supported capabilities in the short worker name and retain the full
  // reviewed goal and steps in the public API request.
  const search = /\b(search|searchable|rechercher|kërkim)\b/i.test(reviewed + '\n' + detail);
  const taskPages = domain === 'tasks' && /(?:me|në) (?:shumë|disa) faqe(?: dhe (?:dizajn modern|moderne))?\s*[.!]?\s*$/i.test(goal);
  const normalizedGoal = goal.normalize("NFC").trim().toLowerCase().replace(/\s+/g," ")
    .replace(/,? (?:me|në) (?:shumë|disa) faqe(?: dhe (?:dizajn modern|moderne))?[.!]?$/,"").replace(/\.$/,"");
  const restaurant = /^(?:(?:më )?(?:krijo|ndërto|zhvillo)|dua) (?:një )?(?:aplikacion|app) android për (?:(?:një )?restorant|restorantin tim)(?:,? me (.+))?$/.exec(normalizedGoal);
  const terms = new Set((restaurant?.[1] || "menu dhe porosi").split(/\s*,\s*(?:dhe\s+)?|\s+dhe\s+/));
  const restaurantOrders = restaurant && terms.has("menu") && terms.has("porosi") &&
    [...terms].every(term => ["menu","porosi","historik","historik të porosive"].includes(term));
  const header = restaurantOrders ? '[XSUS restaurant orders]' : domain ? '[XSUS ' + domain + (search ? ' search' : '') + (taskPages ? ' pages' : '') + ']' : '';
  let brief = [header, reviewed, detail].filter(Boolean).join('\n').slice(0, 2000);
  const encoder = new TextEncoder();
  while (encoder.encode(JSON.stringify({goal:brief})).length > 4096) {
    brief = brief.slice(0, Math.floor(brief.length * 0.9));
  }
  return brief;
}
// Read-only intelligence enrichment; never grants build authorization.
import {analyzeAppGoal,retrieveAppKnowledge} from './intelligence-gateway-client.js';
export async function collectBuildIntelligence(goal,{language="en",signal}={}){
 const [ai,hyper]=await Promise.allSettled([
  analyzeAppGoal(goal,{language,signal}),
  retrieveAppKnowledge(goal,{language,limit:5,signal})
 ]);
 signal?.throwIfAborted();
 return {ai:ai.status==="fulfilled"?ai.value:null,hyper:hyper.status==="fulfilled"?hyper.value:null};
}
const ENDPOINT='https://xsus-app-build-api-staging.onrender.com/api/build/from-goal';
export async function buildFromChatGoal(goal,{steps,signal,onPlan,namespace}={}){
  if(typeof goal!=='string'||!goal.trim()||goal.length>2000)throw new TypeError('Invalid application goal');
  const language=["sq","en","fr"].includes(document.documentElement.lang)?document.documentElement.lang:"en";
  const [plan,intelligence] = await Promise.all([
    createDraftPlan({goal, steps, signal}),
    collectBuildIntelligence(goal,{language,signal})
  ]);
  signal?.throwIfAborted();
  const forms=androidForms(goal);
  const linked=linkedSchema(forms?.pages);
  const modules = forms ? null : businessModules(goal);
  const buildGoal = plannedBuildGoal(goal, plan);
  onPlan?.(plan,intelligence,forms ? forms.pages.map(p=>p.title).join(" · ") : modules ? businessLabels(modules) : null);
  if (plan.status === 'review_required' || plan.language?.review_required || plan.plan.requiresHumanReview) {
    const labels = {sq:'Të krijohet parapamja sipas këtij plani?', fr:'Créer l’aperçu à partir de ce plan ?', en:'Build a preview from this plan?'};
    const question = labels[document.documentElement.lang] || labels.en;
    if (!window.confirm([question, plan.language?.text, ...plan.plan.steps.map(step => step.task)].join('\n'))) {
      throw new Error('Plan review cancelled.');
    }
  }
  const appSpec = forms || modules || buildGoal.startsWith("[XSUS restaurant orders]") ? null : reservationAppSpec(goal, plan);
  const compiled = !forms && !modules && !appSpec && !buildGoal.startsWith("[XSUS restaurant orders]") ? compileUnifiedApplication(goal,{language,plan,intelligence}) : null;
  const requestedComposite = appSpec ? compileCompositeApplication(goal,{language,plan,reservation:appSpec}) : null;
  const compositeSpec = requestedComposite;
  const explicitAdvanced = /^\s*(?:relation|lidhje|workflow|rrjedhë|processus|navigation|navigim|home|kreu|accueil)\s*:/imu.test(goal);
  const explicitModule = /^\s*(?:title|titulli|titre|page|faqe|module|modul)\s*:/imu.test(goal);
  const universal = !forms && !modules && !appSpec && !buildGoal.startsWith("[XSUS restaurant orders]") ? compileUniversalApplicationDraft(goal,{language,plan}) : null;
  if ((explicitAdvanced || explicitModule) && universal?.status !== "draft_ready") throw new Error("Application specification requires review; requested modules cannot be silently discarded.");
  if (universal?.status === "draft_ready" && (universal.draft.spec.relations?.length || universal.draft.workflow || explicitAdvanced)) throw new Error("Advanced application draft requires a verified runtime before build.");
  const unifiedSpec = forms ?? (universal?.status === "draft_ready" ? universal.draft.spec : compiled?.spec ?? null);
  const payload = modules ? {goal:("[XSUS modules "+modules.join("+")+"] "+goal.trim()).slice(0,100)} : compositeSpec ? {goal:goal.trim(),compositeSpec} : unifiedSpec ? {goal:linked?projectGoal(goal):goal.trim(),unifiedSpec} : appSpec ? {goal:plan.language.text.trim().slice(0,100), appSpec} : {goal:buildGoal};
  const token=await getUserAccessToken();
  if(!token)throw new Error('Sign in to XSUS Studio to generate an application.');
  const response=await fetch(ENDPOINT,{method:'POST',mode:'cors',cache:'no-store',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload),signal});
  if(!response.ok)throw new Error(response.status===401?'Session expired. Sign in again.':'Build Engine unavailable ('+response.status+').');
  const result=await response.json();
  if(result?.kind!=='static-preview'||result.requiresReview!==true||!Array.isArray(result.files)||result.files.length!==3)throw new Error('Invalid Build Engine response');
  const files=new Map(result.files.map(file=>[file.path,file.content]));
  if(files.size!==3||!['index.html','styles.css','main.js'].every(p=>typeof files.get(p)==='string'&&files.get(p).length>0&&files.get(p).length<=250000))throw new Error('Invalid generated files');
  const finance=financeMode(forms?.pages);
  if(finance)financePreview(files,"xsus-finance:"+crypto.randomUUID(),forms.pages);
  const mode=bookingMode(forms?.pages);
  if(mode)calendarPreview(files,"xsus-calendar:"+crypto.randomUUID(),mode);
  const signs=stockRules(forms?.pages);
  if(signs)stockPreview(files,"xsus-stock:"+crypto.randomUUID(),signs);
  if(isLibrary(forms))libraryPreview(files,"xsus-library:"+crypto.randomUUID());
  if(linked&&!finance&&!mode&&!signs&&!isLibrary(forms))linkedPreview(files,forms.pages,namespace||"xsus-linked:"+crypto.randomUUID());
  const doc=new DOMParser().parseFromString(files.get('index.html'),'text/html');
  if(modules){
    const pages=previewPages(modules);
    if(!pages.every(id=>doc.querySelector('[data-section="'+id+'"]') && doc.querySelector('[data-page="'+id+'"]')) ||
       doc.querySelectorAll("section[data-section]").length!==pages.length){
      throw Error("Parapamja nuk përmban të gjitha modulet: "+businessLabels(modules)+". Provo përsëri.");
    }
    // The editor scopes preview data by the generated source. Keep separate builds isolated.
    const namespace=crypto.randomUUID();
    files.set("index.html",files.get("index.html").replace("<head>",'<head><meta name="xsus-preview-instance" content="'+namespace+'">'));
  }
  const expectedApplication = compositeSpec?.application ?? unifiedSpec;
  if (expectedApplication && !expectedApplication.pages.every(page=>{const section=doc.querySelector('[data-section="'+page.id+'"]');return section && page.fields.every(field=>section.querySelector('[name="'+field.id+'"]'));})) throw new Error("Build Engine did not return the requested application structure.");
  if (appSpec) {
    const requiredControls = [
      'select[name="resource"]', 'input[name="time"][type="datetime-local"]',
      appSpec.resource === 'table' ? 'input[name="party"][type="number"]' : 'select[name="service"]'
    ];
    if (!requiredControls.every(selector => doc.querySelector((compositeSpec ? '#xsus-reservation-module form ' : 'form ') + selector))) {
      const messages = {
        sq: 'Motori ktheu një formular rezervimi pa opsionet e kërkuara. Provo përsëri.',
        fr: 'Le moteur a renvoyé un formulaire sans les options de réservation demandées. Réessayez.',
        en: 'The build engine returned a form without the requested booking options. Please retry.'
      };
      throw new Error(messages[document.documentElement.lang] || messages.en);
    }
  }
  doc.querySelectorAll('script,link,iframe,object,embed,base,meta[http-equiv]').forEach(node=>node.remove());
  doc.querySelectorAll('*').forEach(node=>{for(const attr of [...node.attributes]){if(/^on/i.test(attr.name)||['src','srcset','srcdoc','formaction','target'].includes(attr.name.toLowerCase())||(node.localName==='a'&&attr.name.toLowerCase()==='href'))node.removeAttribute(attr.name);}});
  const csp=doc.createElement('meta');csp.httpEquiv='Content-Security-Policy';csp.content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";doc.head.prepend(csp);
  const style=doc.createElement('style');style.textContent=files.get('styles.css');doc.head.append(style);
  const script=doc.createElement('script');script.textContent=files.get('main.js');doc.body.append(script);
  return {html:'<!doctype html>'+doc.documentElement.outerHTML,files:Object.fromEntries(files),requiresReview:true,intelligence, businessSummary:linked?forms.pages.map(p=>p.title).join(' · ')+(linked.work?' · Raporte mujore':' · Faqe të lidhura'):finance && forms.pages.length===4 ? forms.pages.map(p=>p.title).join(" · ")+" · Fatura PDF" : finance && forms.pages.length===5 ? "Produkte · Hyrje · Shitje me faturë PDF · Pagesa · Shpenzime" : finance ? "Fatura PDF · Pagesa · Detyrime · Shpenzime" : mode ? forms.pages.map(p=>p.title).join(" · ")+" · Kontroll i disponueshmërisë" : signs ? forms.pages.map(p=>p.title).join(" · ")+" · Stok automatik" : isLibrary(forms) ? "Libra · Huazime · Kthime dhe gjendje automatike" : forms ? forms.pages.map(p=>p.title).join(" · ") : modules ? businessLabels(modules) : null, specificationEvidence:compiled?.evidence ?? []};
}


