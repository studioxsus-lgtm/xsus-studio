// Read-only, source-bound design-memory view. Never render server HTML, CSS
// declarations, images, project records or a raw prompt.
const hex=/^#[0-9A-F]{6}$/i;
const axis=/^xs-(?:redesign-(?:layout|type|cards|nav|density|theme|motion)-[a-z-]+|assistant-page-(?:minimal|elegant|editorial|showcase|balanced)|motion-(?:minimal|subtle|cinematic|lively|none)|creative-(?:hero|type|cards|nav|motif|identity)-[a-z-]+|direction-[a-z-]+|hero-[a-z-]+|type-[a-z-]+|density-[a-z-]+|ci-(?:editorial|cards|compact|panel|soft)|typography-intelligent|component-intelligent|redesign|creative)$/;
const fontNames=new Set(['XSUS Editorial','XSUS Display','XSUS Interface','XSUS Rounded','XSUS Grotesk','XSUS Humanist','XSUS Mono','Arial','Georgia','Times New Roman','system-ui','ui-monospace','ui-rounded','sans-serif','serif','monospace']);
const styles=['seal','geometric','organic','editorial','ribbon','wordmark'];
const depth=['sculpture','showcase','architecture','layers'];
const keys=['bg','fg','accent','surface'];
const text=s=>String(s??'').replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
const tokens=s=>[...new Set((/<body\b[^>]*\bclass="([^"]*)"[^>]*>/i.exec(text(s))?.[1]??'').split(/\s+/).filter(c=>c.length<=80&&axis.test(c)))].sort().slice(0,40);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function checkedDesignMemory(raw,files){
 if(raw===undefined)return null;const invalid=()=>{throw Error('Invalid saved design memory')};
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),css=files['design.css']??'';
 if(!raw||raw.version!==1||raw.source!=='saved-source'||raw.pageCount!==paths.length||typeof raw.complete!=='boolean'||!Array.isArray(raw.pages)||raw.pages.length!==Math.min(paths.length,100)||new Set(raw.pages.map(p=>p?.path)).size!==raw.pages.length||!Array.isArray(raw.common)||raw.common.length>40)invalid();
 const p=raw.palette;
 if(p!==null){
  if(!p||Object.keys(p).length!==4||!keys.every(k=>typeof p[k]==='string'&&hex.test(p[k])))invalid();
  const roots=[...css.matchAll(/:root\s*\{([^{}]*)\}/gi)].filter(m=>keys.some(k=>new RegExp('--'+k+'\\s*:','i').test(m[1])));
  if(roots.length!==1||keys.some(k=>{const m=[...roots[0][1].matchAll(new RegExp('(?:^|;)\\s*--'+k+'\\s*:\\s*(#[0-9a-f]{6})(?=\\s*(?:;|$))','gi'))];return m.length!==1||m[0][1].toUpperCase()!==p[k].toUpperCase()}))invalid()
 }
 const f=raw.typography;
 if(f!==null&&(!f||![f.heading,f.body].every(v=>v===null||fontNames.has(v))||typeof f.bundled!=='boolean'||!Number.isSafeInteger(f.linkedPages)||f.linkedPages<0||f.linkedPages>raw.pages.length||f.bundled&&!Object.hasOwn(files,'xsus-typefaces.css')))invalid();
 const b=raw.brand;
 if(b!==null&&(!b||!styles.includes(b.style)||typeof b.signature!=='string'||! /^[a-f0-9]{16}$/.test(b.signature)||!css.includes('/* signature '+b.signature+'; '+b.style+' */')))invalid();
 const pages=[];
 for(const row of raw.pages){
  if(!row||!paths.includes(row.path)||!Array.isArray(row.preferences)||!eq(row.preferences,tokens(files[row.path]))||!Number.isSafeInteger(row.manualOverrides)||row.manualOverrides<0||row.manualOverrides>10000||!['fontsLinked','ownerLogo','illustration'].every(k=>typeof row[k]==='boolean')||row.depth!==null&&!depth.includes(row.depth))invalid();
  const markup=text(files[row.path]);
  const count=[...markup.matchAll(/\bclass="([^"]*)"/g)].reduce((n,m)=>n+m[1].split(/\s+/).filter(c=>/^xs-ve-[a-z0-9-]+$/.test(c)).length,0);
  if(row.manualOverrides!==Math.min(count,10000)||row.ownerLogo!==/<img\b[^>]*\bclass="[^"]*\bxs-site-logo\b/i.test(markup)||row.illustration!==/<figure\b[^>]*\bxs-ai-stock\b/i.test(markup)||row.depth!==( /\bclass="xs-depth-scene xs-depth-(sculpture|showcase|architecture|layers)\b/.exec(markup)?.[1]??null))invalid();
  if(row.fontsLinked&&(!Object.hasOwn(files,'xsus-typefaces.css')||!/<link\b[^>]*\bhref="(?:\.\.\/)*xsus-typefaces\.css"/i.test(markup)))invalid();
  pages.push({path:row.path,preferences:[...row.preferences],manualOverrides:row.manualOverrides,fontsLinked:row.fontsLinked,ownerLogo:row.ownerLogo,illustration:row.illustration,depth:row.depth});
 }
 const common=paths.length<=100&&pages.length?pages[0].preferences.filter(c=>pages.every(row=>row.preferences.includes(c))):[];
 if(!eq(raw.common,common)||f&&f.linkedPages!==pages.filter(x=>x.fontsLinked).length)invalid();
 return {version:1,source:'saved-source',pageCount:raw.pageCount,complete:raw.complete,palette:p?Object.fromEntries(keys.map(k=>[k,p[k].toUpperCase()])):null,typography:f?{heading:f.heading,body:f.body,bundled:f.bundled,linkedPages:f.linkedPages}:null,brand:b?{style:b.style,signature:b.signature}:null,common,pages};
}
const copy={
 title:['Design memory','Kujtesa e dizajnit','Mémoire du design'],saved:['From saved version','Nga versioni i ruajtur','De la version enregistrée'],palette:['Global base palette','Paleta bazë e website-it','Palette de base du site'],
 bg:['Background','Sfondi','Fond'],fg:['Text','Teksti','Texte'],accent:['Accent','Theksi','Accent'],surface:['Panels','Panelet','Panneaux'],
 fonts:['Saved typography','Tipografia e ruajtur','Typographie enregistrée'],head:['Headings','Titujt','Titres'],body:['Body text','Teksti','Corps du texte'],linked:['Pages linked to bundled fonts','Faqe të lidhura me fontet e integruara','Pages liées aux polices intégrées'],
 brand:['Generated brand mark','Shenja grafike e gjeneruar','Signe graphique généré'],ownerLogo:['Owner logo','Logoja e pronarit','Logo du propriétaire'],common:['Shared visual choices','Zgjedhje vizuale të përbashkëta','Choix visuels communs'],
 page:['Page-specific choices','Zgjedhjet sipas faqes','Choix par page'],manual:['Manual visual adjustments','Ndryshime vizuale manuale','Modifications visuelles manuelles'],
 illustration:['AI illustration','Ilustrim AI','Illustration IA'],incomplete:['Some preferences cannot be verified from saved source.','Disa preferenca nuk mund të verifikohen nga kodi i ruajtur.','Certaines préférences ne sont pas vérifiables dans la source enregistrée.'],
 instructions:['To recall earlier visual choices without reverting newer content, enter a request in the AI editor.','Për të rikthyer zgjedhje vizuale pa humbur përmbajtjen e re, shkruaj një kërkesë tek editori AI.','Pour retrouver les choix visuels sans annuler le contenu récent, saisissez une demande dans l’éditeur IA.'],
 seal:['Seal','Vulë','Sceau'],geometric:['Geometric','Gjeometrik','Géométrique'],organic:['Organic','Organik','Organique'],editorial:['Editorial','Editorial','Éditorial'],ribbon:['Ribbon','Shirit','Ruban'],wordmark:['Text mark','Shenjë tekstuale','Marque typographique'],
 none:['No animations','Pa animacione','Sans animations'],minimal:['Minimal','Minimal','Minimal'],subtle:['Subtle','I lehtë','Subtil'],cinematic:['Cinematic','Kinematografik','Cinématographique'],lively:['Lively','Dinamik','Dynamique'],
 dark:['Dark','E errët','Sombre'],light:['Light','E çelët','Clair'],centered:['Centered','Në qendër','Centré'],compact:['Compact','Kompakt','Compact'],spacious:['Spacious','I gjerë','Spacieux'],comfortable:['Balanced','I balancuar','Équilibré'],
 serif:['Serif','Serif','Serif'],sans:['Sans serif','Sans serif','Sans serif'],rounded:['Rounded','I rrumbullakosur','Arrondi'],mono:['Monospace','Monospace','Monospace'],
 motion:['Motion','Animacionet','Animations'],theme:['Theme','Tema','Thème'],nav:['Navigation','Navigimi','Navigation'],type:['Type','Tipografia','Typographie'],density:['Spacing','Hapësirat','Espacement'],layout:['Layout','Kompozimi','Disposition'],cards:['Cards','Kartat','Cartes'],
 unknown:['Not recorded','Nuk është regjistruar','Non enregistré']
};
export function designMemoryPanel(document,d,revision){
 if(!d)return null;const i=document.documentElement.lang==='sq'?1:document.documentElement.lang==='fr'?2:0,L=k=>copy[k]?.[i]??k;
 const make=(tag,s)=>{const e=document.createElement(tag);if(s)e.textContent=s;return e};
 const friendly=token=>{const m=/^xs-(?:redesign-|creative-)?(motion|theme|nav|type|density|layout|cards)-(.+)$/.exec(token);if(m)return L(m[1])+': '+L(m[2].replace(/-/g,' '));return token.replace(/^xs-/,'').replace(/-/g,' ')};
 const panel=make('details');panel.className='studio-design-memory';panel.append(make('summary',L('title')),make('p',L('saved')+' '+revision));
 if(d.palette){panel.append(make('strong',L('palette')));const grid=make('div');grid.className='studio-memory-palette';for(const k of keys){const row=make('div'),chip=make('span');chip.className='studio-memory-swatch';chip.style.backgroundColor=d.palette[k];chip.setAttribute('aria-hidden','true');row.append(chip,make('span',L(k)+' '+d.palette[k]));grid.append(row)}panel.append(grid)}
 if(d.typography){panel.append(make('p',L('fonts')+': '+L('head')+' '+(d.typography.heading??L('unknown'))+' · '+L('body')+' '+(d.typography.body??L('unknown'))));if(d.typography.bundled)panel.append(make('p',L('linked')+' '+d.typography.linkedPages+'/'+d.pageCount))}
 if(d.brand)panel.append(make('p',L('brand')+': '+L(d.brand.style)));
 const shared=d.common.filter(c=>!['xs-creative','xs-redesign','xs-typography-intelligent','xs-component-intelligent'].includes(c));if(shared.length)panel.append(make('p',L('common')+': '+shared.map(friendly).join(' · ')));
 panel.append(make('strong',L('page')));const list=make('ul');
 for(const p of d.pages){const diff=p.preferences.filter(c=>!d.common.includes(c)&&c!=='xs-redesign');const data=[p.path,...diff.map(friendly),...(p.ownerLogo?[L('ownerLogo')]:[]),...(p.illustration?[L('illustration')]:[]),...(p.depth?['3D '+p.depth]:[]),L('manual')+': '+p.manualOverrides];list.append(make('li',data.join(' · ')))}panel.append(list);
 if(!d.complete)panel.append(make('p',L('incomplete')));
 if(revision>1){panel.append(make('p',L('instructions')),make('p',i===1?'Rikthe ngjyrat nga versioni 1':i===2?'Restaurez les couleurs de la version 1':'Restore the colors from version 1'),make('p',i===1?'Rikthe dizajnin e faqes "index.html" nga versioni 1':i===2?'Restaurez le design de la page "index.html" de la version 1':'Restore the design of page "index.html" from version 1'))}
 return panel
}
