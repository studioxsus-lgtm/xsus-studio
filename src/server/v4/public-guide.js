// Public editorial summaries only. No account or conversation data.
// XSUS sources: main/index.html, app.html, web.html and VIII.60 rollout + private-chat-handler.
const sources = [
  "https://developer.android.com/guide/components/fundamentals",
  "https://developer.android.com/topic/architecture",
  "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Responsive_Design",
  "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods",
  "https://www.sqlite.org/whentouse.html",
  "https://supabase.com/docs/guides/database/postgres/row-level-security",
  "https://git-scm.com/book/en/v2/Git-Basics-Recording-Changes-to-the-Repository",
  "https://www.postgresql.org/docs/current/tutorial-transactions.html",
  "https://www.xsusstudio.com/",
  "https://www.xsusstudio.com/app.html",
  "https://www.xsusstudio.com/web.html",
  "XSUS AI V4.60 · VIII.60"
];
const topics = [
  [8, ["xsus studio"], [
    "XSUS Studio ka gjashtë module. Përdor XSUS AI për pyetje, App për aplikacione, Web për faqe, Game për lojëra, Logo për identitet vizual dhe Domain për emra domenesh.",
    "XSUS Studio has six modules. Use XSUS AI for questions, App for applications, Web for websites, Game for games, Logo for visual identity and Domain for domain names.",
    "XSUS Studio réunit six modules. Utilisez XSUS AI pour les questions, App pour les applications, Web pour les sites, Game pour les jeux, Logo pour l’identité visuelle et Domain pour les noms de domaine."
  ]],
  [8, ["xsus ai"], [
    "XSUS AI është asistenti i XSUS Studio. Mund ta pyesësh si funksionojnë modulet ose t’i kërkosh të shpjegojë koncepte si SQLite dhe APK.",
    "XSUS AI is the assistant in XSUS Studio. Ask how the modules work or ask it to explain concepts such as SQLite and APK.",
    "XSUS AI est l’assistant de XSUS Studio. Demandez comment fonctionnent les modules ou demandez une explication de SQLite ou des APK."
  ]],
  [9, ["xsus app"], [
    "Në XSUS App hap “Open Builder”. Përshkruaj përdoruesin, faqet dhe veprimet. Për shembull, kërko një aplikacion me listë detyrash, shtim detyre dhe filtër për detyrat e kryera. Kontrollo pamjen në telefon dhe kompjuter.",
    "In XSUS App, choose Open Builder. Describe the user, screens and actions. For example, request a task list with an add form and a filter for completed tasks. Check the phone and desktop previews.",
    "Dans XSUS App, ouvrez « Open Builder ». Décrivez le public, les écrans et les actions. Par exemple, demandez une liste de tâches avec un formulaire d’ajout et un filtre pour les tâches terminées. Vérifiez les aperçus mobile et ordinateur."
  ]],
  [10, ["xsus web"], [
    "Në XSUS Web hap redaktuesin lokal. Zgjidh një model ose faqe bosh, shto seksione dhe ndrysho tekstin te vetitë. Kontrollo parapamjen në telefon, tablet dhe kompjuter.",
    "In XSUS Web, open the local editor. Pick a template or blank page, add sections and edit text in Properties. Check the phone, tablet and desktop previews.",
    "Dans XSUS Web, ouvrez l’éditeur local. Choisissez un modèle ou une page vierge, ajoutez des sections et modifiez le texte dans les propriétés. Vérifiez les aperçus sur téléphone, tablette et ordinateur."
  ]],
  [8, ["xsus game"], [
    "XSUS Game është moduli për zhvillimin e lojërave. Për ta planifikuar lojën, përcakto qëllimin, si e kontrollon lojtari dhe kur përfundon loja.",
    "XSUS Game is the game development module. To plan a game, define the goal, the player controls and when the game ends.",
    "XSUS Game est le module de création de jeux. Pour préparer un jeu, définissez le but, les commandes et la condition de fin."
  ]],
  [8, ["xsus logo"], [
    "XSUS Logo është moduli për identitetin vizual. Për një kërkesë të qartë jep emrin e markës, fushën, ngjyrat dhe vendin ku do të përdoret logoja.",
    "XSUS Logo is the visual identity module. For a clear brief, include your brand name, industry, colors and where the logo will appear.",
    "XSUS Logo est le module d’identité visuelle. Précisez le nom de la marque, le secteur, les couleurs et les supports où figurera le logo."
  ]],
  [8, ["xsus domain"], [
    "XSUS Domain është moduli për emrat e domeneve. Një domen është një emër si xsusstudio.com. Verifiko disponueshmërinë e emrit përpara se ta përdorësh për markën.",
    "XSUS Domain is the domain name module. A domain is a name such as xsusstudio.com. Check availability before choosing a name for your brand.",
    "XSUS Domain est le module consacré aux noms de domaine. Un domaine est un nom comme xsusstudio.com. Vérifiez sa disponibilité avant de le choisir pour votre marque."
  ]],
  [11, ["biseda private ne xsus ai","private chat in xsus ai","chat prive dans xsus ai"], [
    "Për një bisedë private, XSUS AI kontrollon identitetin, pronësinë e bisedës dhe mesazhin e ruajtur. Para ruajtjes së përgjigjes kontrollon sërish bisedën dhe mesazhin.",
    "For private chat, XSUS AI checks identity, conversation ownership and the saved message. It checks the conversation and message again before saving a reply.",
    "Pour une conversation privée, XSUS AI vérifie l’identité, la propriété de la conversation et le message enregistré. Il vérifie à nouveau la conversation et le message avant d’enregistrer la réponse."
  ]],
  [0, ["apk","android package"], [
    "APK është paketa që Android përdor për instalimin e një aplikacioni. Përmban kodin e përpiluar dhe burimet që i duhen aplikacionit.",
    "An APK is a package Android uses to install an app. It includes compiled code and the resources the app needs.",
    "Un APK est un paquet qu’Android utilise pour installer une application. Il contient le code compilé et les ressources nécessaires."
  ]],
  [0, ["aab","android app bundle"], [
    "AAB është formati për publikimin e një aplikacioni Android. Google Play e përdor për të gjeneruar APK të përshtatura për pajisjen.",
    "An AAB is a publishing format for Android apps. Google Play uses it to generate APKs tailored to the device.",
    "Un AAB est un format de publication Android. Google Play l’utilise pour générer des APK adaptés à l’appareil."
  ]],
  [0, ["apk dhe aab","apk vs aab","apk and aab","apk et aab","apk apo aab"], [
    "Për instalim në pajisje përdoret APK. Për publikim në Google Play përdoret AAB, nga i cili Play krijon APK sipas pajisjes.",
    "An APK is for installation. An AAB is for publishing to Google Play, which creates device-specific APKs from it.",
    "L’APK sert à l’installation. L’AAB sert à la publication sur Google Play, qui en génère des APK adaptés à chaque appareil."
  ]],
  [1, ["arkitektura android","android architecture","architecture android"], [
    "Ndaj ekranet nga logjika e të dhënave. Për shembull, ekrani shfaq porositë, ndërsa shtresa e të dhënave i merr dhe i ruan. Shto një shtresë për rregullat e biznesit kur ato bëhen të ndërlikuara.",
    "Separate the UI from data handling. For example, the screen displays orders while the data layer fetches and stores them. An optional domain layer can handle complex business rules.",
    "Séparez l’interface de la gestion des données. Par exemple, l’écran affiche les commandes et la couche de données les récupère et les enregistre. Une couche métier peut gérer les règles complexes."
  ]],
  [2, ["responsive design","responsive web design","dizajni responsiv","dizajni responsive","design adaptatif"], [
    "Një faqe responsive përshtatet me gjerësinë e ekranit. Fillo me një kolonë në telefon dhe përdor media queries në CSS për të shtuar kolona kur ka hapësirë.",
    "Responsive layouts adapt to screen width. Start with one column on phones and use CSS media queries to add columns when space permits.",
    "Une mise en page adaptative suit la largeur de l’écran. Commencez par une colonne sur téléphone et utilisez les requêtes média CSS pour en ajouter lorsque la place le permet."
  ]],
  [3, ["get dhe post","get vs post","get and post","get et post"], [
    "GET kërkon të dhëna, për shembull listën e porosive. POST dërgon të dhëna për përpunim, për shembull një porosi të re. Përsëritja e POST mund të krijojë dublikatë.",
    "GET retrieves data such as an order list. POST submits data for processing, such as a new order. Repeating a POST may create a duplicate.",
    "GET récupère des données, par exemple la liste des commandes. POST transmet des données à traiter, par exemple une nouvelle commande. Répéter un POST peut créer un doublon."
  ]],
  [4, ["sqlite"], [
    "SQLite është një bazë të dhënash që punon brenda aplikacionit pa server të veçantë. Mund të ruajë detyrat në një skedar lokal edhe kur pajisja është pa internet.",
    "SQLite is an embedded database that runs without a separate server. An app can keep tasks in a local file and work offline.",
    "SQLite est une base intégrée qui fonctionne sans serveur séparé. Une application peut conserver les tâches dans un fichier local et fonctionner hors ligne."
  ]],
  [4, ["sqlite dhe postgresql","sqlite vs postgresql","sqlite and postgresql","sqlite et postgresql","sqlite apo postgresql"], [
    "SQLite është praktike për ruajtje lokale brenda një aplikacioni. Kur shumë klientë shkruajnë njëkohësisht në të njëjtën bazë përmes rrjetit, shqyrto një server si PostgreSQL.",
    "SQLite works well for local storage inside an app. If many clients write concurrently to one database across a network, consider a server such as PostgreSQL.",
    "SQLite convient au stockage local dans une application. Si plusieurs clients écrivent simultanément dans la même base en réseau, envisagez un serveur comme PostgreSQL."
  ]],
  [5, ["rls","row level security","supabase rls","rls ne supabase","rls in supabase","rls dans supabase"], [
    "RLS kontrollon cilët rreshta mund të lexojë ose ndryshojë një përdorues. Për biseda private, krahaso identitetin e përdoruesit me pronarin e rreshtit dhe testo që një llogari tjetër nuk mund ta lexojë.",
    "RLS controls which rows a user can read or change. For private chats, compare the authenticated identity with the row owner and test that another account cannot read it.",
    "RLS contrôle les lignes qu’un utilisateur peut lire ou modifier. Pour les conversations privées, comparez l’identité connectée au propriétaire de la ligne et vérifiez qu’un autre compte ne peut pas la lire."
  ]],
  [6, ["git add"], [
    "git add përgatit versionin aktual të skedarit për commit. Nëse e ndryshon përsëri, ekzekuto sërish git add për të përfshirë edhe ndryshimin e fundit.",
    "git add stages the current version of a file for a commit. If you edit it again, run git add again to include the latest change.",
    "git add prépare la version actuelle du fichier pour le commit. Si vous le modifiez à nouveau, relancez git add pour inclure la dernière modification."
  ]],
  [7, ["transaksioni sql","transaksion sql","sql transaction","transaction sql"], [
    "Një transaksion SQL grupon ndryshimet që duhet të ruhen së bashku. Për një porosi, përdor BEGIN, ruaj porosinë dhe artikujt, pastaj COMMIT. Në rast gabimi përdor ROLLBACK.",
    "A SQL transaction groups changes that should succeed together. For an order, use BEGIN, save the order and its items, then COMMIT. On failure use ROLLBACK.",
    "Une transaction SQL regroupe les modifications qui doivent aboutir ensemble. Utilisez BEGIN, enregistrez la commande et ses articles, puis COMMIT. En cas d’erreur, utilisez ROLLBACK."
  ]]
];

const normalize = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[-’']/gu,' ').replace(/\s+/g,' ').trim().replace(/[?.!]+$/,'').trim();
const index = new Map();
for (const [source, names, answers] of topics) {
  for (const name of names) {
    if (index.has(name)) throw Error('Repeated topic');
    index.set(name,{source,answers});
  }
}
const prefixes = [
  ['sq',/^(?:c ?eshte|cfare eshte dallimi mes|cfare (?:eshte|jane|ben)|ca (?:eshte|ben)|si (?:funksionon|punon|perdoret)|si ta perdor|me (?:shpjego|trego per|fol per)|(?:cili eshte )?dallimi (?:mes|midis)|ndryshimi mes|per cfare sherben) (.+)$/],
  ['en',/^(?:what is the difference between|what (?:is|are)|what s|what does|how does|explain|tell me about|how to use|how do i use|(?:what is the )?difference between) (?:an? |the )?(.+?)(?: work| do)?$/],
  ['fr',/^(?:qu est ce (?:que|qu)|c est quoi|comment (?:fonctionne|utiliser)|explique moi|parle moi de|(?:quelle est la )?difference entre) (?:un |une |le |la |l )?(.+)$/]
];
const langs=['sq','en','fr'];
const actions=new Map([
    ['si te krijoj nje aplikacion',['sq','xsus app']],
    ['si te krijoj nje app',['sq','xsus app']],
    ['si mund te krijoj nje aplikacion',['sq','xsus app']],
    ['si te krijoj nje faqe web',['sq','xsus web']],
    ['si te krijoj nje website',['sq','xsus web']],
    ['si te krijoj nje logo',['sq','xsus logo']],
    ['cilat jane modulet e xsus studio',['sq','xsus studio']],
    ['how do i create an app',['en','xsus app']],
    ['how do i build a website',['en','xsus web']],
    ['comment creer une application',['fr','xsus app']],
    ['comment creer un site web',['fr','xsus web']]
  ]);
export function publicGuide(query, language) {
  if(typeof query!=='string'||query.length>240)return null;
  let key=normalize(query);
  const original=key;
  let lang=/\b(dhe|apo|ne|arkitektura|transaksion|transaksioni|dizajni)\b/.test(key)?'sq':
    /\b(et|dans|adaptatif)\b/.test(key)?'fr':language;
  for(const [code,re] of prefixes){
    const m=re.exec(key);
    if(m){lang=code;key=code==="sq"?m[1].replace(/^nje /,""):m[1];break;}
  }

  if(actions.has(original)) [lang,key]=actions.get(original);
  const topic=index.get(key);
  if(!topic)return null;
  lang ??= 'en';
  const i=langs.indexOf(lang);
  if(i<0)return null;
  const ref=sources[topic.source];
  return {answer:topic.answers[i]+'\n'+['Burimi','Source','Source'][i]+' · '+ref,
    source:'public-guide',language:lang,metadata:{engine:'xsus-v4.60',references:[ref]}};
}
