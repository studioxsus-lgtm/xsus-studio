export const palettes={
 gold:["825B18","EBC671"],ocean:["194E99","9CC5FF"],jade:["086356","75DCC3"],
 plum:["653699","D5AEFF"],ruby:["9B2941","FFAEBB"],slate:["344155","CAD6EB"]
};
export function validDesign(value){
 return typeof value==="string"&&/^(gold|ocean|jade|plum|ruby|slate)\.(light|dark)\.(serif|sans|mono)\.(top|bottom|side)\.(grid|list|table)\.(round|flat)(?:\.(overview|insights|catalog)\.(normal|compact|large))?$/.test(value);
}
const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
const tag=/\/\*xsus-design:([a-z.]+)\*\//;
export function designRequest(goal){
 const m=goal.match(/^(.*?)(?:\n+|,\s*)(?=(?:struktur[aë]|dizajn[i]?|design|stil[i]?|style|tem[aë]|theme)\s*[: ]+)([\s\S]+)$/i);
 if(m&&/^(krijo|dua|nd[eë]rto|create|build|cr[eé]e)/i.test(goal))return [m[1].trim(),m[2]];
 if(/^(?:te lutem,? )?(?:shfaq|zmadho|zvogelo|organizo|struktura|menu|grafik|tabele|ndrysho|ndero|nderro|vendos|beje|perdor|kthe|apliko|ndryshoje|dua dizajn|dizajn[i]?|stil[i]?|tema|ngjyra|navigim[i]?|modalitet[i]?|shkrim[i]?|font[i]?|change|set|switch|make|use|design|theme|style|passe|modifie|mets)\b/.test(norm(goal)))return ["",goal];
 return [goal,""];
}
export function restyle(files,request){
 const css=files?.["styles.css"];
 if(!css?.includes("body[data-sector]")||!files["main.js"]?.includes("Kalendari i dhomave"))return null;
 const old=css.match(tag)?.[1];
 const text=norm(request);
 const base=css.replace(/\/\*xsus-design:[a-z.]+\*\/[\s\S]*?\/\*end-xsus-design\*\//g,"").trimEnd();
 const reset=/origjinal|fillestar|default|reset|origine/.test(text);
 if(reset)return {...files,"styles.css":base};
 const id=files["index.html"].match(/<h1>([^<]+)/)?.[1];
 const defaults={Hoteli:"jade.light.serif.top.grid.round",Restoranti:"ruby.light.sans.top.grid.round",Klinika:"ocean.light.sans.top.list.round",Servisi:"plum.light.sans.top.list.flat",Dyqani:"ocean.light.sans.top.grid.round"};
 const state=(validDesign(old)?old:defaults[id]||defaults.Hoteli).split(".");
 let changed=false;
 function set(i,v){state[i]=v;changed=true}
 if(/luksoz|luxur|luxe/.test(text)){["gold","dark","serif","bottom","grid","round"].forEach((v,i)=>set(i,v))}
 if(/minimal/.test(text)){set(2,"sans");set(4,"list");set(5,"flat")}
 if(/modern/.test(text)&&!/luksoz|luxur|luxe/.test(text)){set(2,"sans");set(5,"round")}
 const rules=[
 {gold:/\b(arte|arta|ari|gold|dore|doree)\b/,ocean:/\b(blu|kalter|blue|bleu)\b/,jade:/gjelber|jeshil|green|\bvert/,plum:/vjollc|lejla|purple|violet/,ruby:/kuq|\bred\b|rouge/,slate:/\bgri|slate|grey|gray/},
 {dark:/erret|\b(zi|zeze|black|dark|noir|sombre)\b/,light:/ndricuar|celet|bardh|\blight\b|clair/},
 {sans:/sans|pa serife/,serif:/(?<!sans[ -])(?<!pa )\bserif|klasik|classic/,mono:/mono/},
 {bottom:/poshte|bottom|en bas/,top:/siper|lart|\btop\b|en haut/,side:/anesor|side ?(?:bar|menu)|laterale?/},
 {grid:/rrjet|dy kolona|2 kolona|grid|grille|karta moderne/,list:/liste|\blist\b|nje kolone|1 kolone/,table:/tabel|\btable\b|tableau/},
 {round:/rrumbull|round|arrondi/,flat:/kend[e]? te drejta|katror|square|flat|plats/}
 ];
 rules.forEach((options,i)=>{for(const [v,re] of Object.entries(options))if(re.test(text))set(i,v)});
 const view=/pa grafik|kalendar(?:in|i)? (?:ne fillim|te parin)|strukture standarde|overview|agenda first/.test(text)?"overview":
 /(?:katalog\w*|dhom\w*|produkt\w*|sherbime\w*|specialiste\w*|menu\w*) (?:ne fillim|te par\w*|perpara)|catalog first|catalogue en premier/.test(text)?"catalog":
 /grafik|statistik|financat ne fillim|analitik|insights|chart|graphique/.test(text)?"insights":null;
 const size=/kompakt|ngjeshur|zvogelo|compact/.test(text)?"compact":/te medha|te medhenj|zmadho|large|agrandi/.test(text)?"large":/normal/.test(text)?"normal":null;
 if(view||size||state[3]==="side"||state[4]==="table"){
   state[6]=view||state[6]||"overview";state[7]=size||state[7]||"normal";
   if(view||size)changed=true;
 }
 if(!changed)return null;
 const [color,mode,font,nav,layout,shape]=state;
 const dark=mode==="dark", a="#"+palettes[color][Number(dark)],paper=dark?"#1a1b1f":"#fff",ink=dark?"#f5f4ee":"#181c24";
 const family={serif:"Georgia,serif",sans:"system-ui,sans-serif",mono:"ui-monospace,monospace"}[font];
 const design=state.join(".");
 const density=state[7]==="compact"?8:state[7]==="large"?20:13;
 const skin= `/*xsus-design:${design}*/
body[data-sector]{--a:${a};--ink:${ink};--bg:${dark?"#101114":"#f5f6f8"};--paper:${paper};--edge:${dark?"#393a40":"#dee2ea"};--fade:${dark?"#c7c7cd":"#505766"};--tint:color-mix(in srgb,var(--a) 14%,var(--paper));--round:${shape==="round"?20:4}px;color-scheme:${mode};font-family:${family}}
body[data-sector] header{background:linear-gradient(112deg,#111319,#${palettes[color][0]});color:white}
body[data-sector] :is(header h1,h2,h3,button,input,select,.brand h1){font-family:${family}}
body[data-sector] :is(nav,nav button,nav button[aria-pressed],.calendar,.stat,.tile,.ticket,.agenda,.moneybox,.empty,.month,section,.square,input,select,form,form button[type=reset],li button),body[data-sector] #xsus-record-summary span{background:var(--paper);color:var(--ink);border-color:var(--edge)}
body[data-sector] :is(.tiles .tile,.calendar,.stat,.ticket,.agenda,.moneybox,.empty,section,.primary){border-radius:var(--round)}
body[data-sector] .stat:first-child,body[data-sector] nav button[aria-pressed=true]{background:var(--tint);color:var(--a);border-color:var(--a)}
body[data-sector] :is(.primary,form button[type=submit],.day[aria-pressed=true]){background:var(--a);color:${dark?"#101116":"#fff"}}
body[data-sector] nav button[aria-pressed=true]{box-shadow:inset 0 -3px var(--a)}
body[data-sector] :is(section h2,.moneyhead,output,#xsus-record-summary strong,.cta){color:var(--a)}
body[data-sector] :is(label,li,form,section h3){color:var(--ink)}
body[data-sector] .tiles{grid-template-columns:${layout==="grid"?"repeat(2,minmax(0,1fr))":"minmax(0,1fr)"}}
body[data-sector] .tile{min-width:0;overflow-wrap:anywhere}
body[data-sector] .month{display:flex;align-items:center;gap:6px}
body[data-sector] nav button{overflow-wrap:anywhere;min-width:0}
${nav==="bottom"?"body[data-sector] nav{position:fixed;inset:auto 0 0;z-index:20;padding-bottom:env(safe-area-inset-bottom);box-shadow:0 -4px 20px #0001}body[data-sector]{padding-bottom:calc(112px + env(safe-area-inset-bottom))}html{scroll-padding-bottom:112px}":""}
@media(max-width:359px){body[data-sector] .tiles{grid-template-columns:1fr}body[data-sector] .month svg{display:none}}
body[data-sector]{--xs-view:${state[6]||"overview"};--xs-nav:${nav};--xs-layout:${layout};--xs-pad:${density}px}
body[data-sector] :is(.tiles .tile,.calendar,.stat,.ticket,.xs-chart){padding:var(--xs-pad)}
body[data-sector] .xs-chart{background:var(--paper);border:1px solid var(--edge);border-radius:var(--round);display:grid;gap:8px;margin:12px 0}
.xs-chart h3{margin:0 0 4px}.xs-sub{margin:0;font-size:16px}
body[data-sector] .xs-columns+.tiles{margin-top:0}
body[data-sector] .xs-columns{margin-bottom:0}.xs-chart .line{font-size:13px;margin:0}
.xs-track{background:var(--tint);height:9px;border-radius:6px;overflow:hidden}
.xs-fill{height:100%;background:var(--a);border-radius:6px}
.xs-track:nth-of-type(4) .xs-fill{opacity:.8}.xs-track:nth-of-type(6) .xs-fill{opacity:.6}
.xs-catalog{margin:12px 0}
body[data-sector] .xs-trigger{background:#ffffff14;border:1px solid #ffffff50;color:white;padding:8px;flex-shrink:0}
body[data-sector] .xs-drawer{margin:0;width:min(78vw,320px);height:100dvh;max-height:100%;border:0;background:var(--paper);color:var(--ink);padding:16px}
.xs-drawer::backdrop{background:#04102399}
body[data-sector] .xs-drawer nav{position:static;display:grid;gap:10px;padding:20px 0;grid-template-columns:1fr}
body[data-sector] .xs-drawer nav button{display:flex;flex-direction:row;align-items:center;justify-content:flex-start;padding:12px;gap:12px;font-size:16px}
${nav==="side"?"body[data-sector] header .mark{display:none}body[data-sector] header{flex-wrap:wrap}":""}
${layout==="table"?`
body[data-sector] .tiles{display:flex;flex-direction:column;gap:3px}
body[data-sector] .xs-columns,body[data-sector] .tiles .tile{display:grid;grid-template-columns:1.15fr .85fr 1fr;align-items:center;gap:4px;padding:var(--xs-pad) 8px;min-height:44px;width:100%;border-radius:6px;text-align:left;font-size:13px}
body[data-sector] .xs-columns{color:var(--fade);font-weight:bold;padding-block:4px;min-height:30px}
body[data-sector] .tiles .tile>.line{grid-column:2;grid-row:1;margin:0}
body[data-sector] .tiles .tile>b{grid-column:1;grid-row:1;font-size:14px}
body[data-sector] .tiles .tile>small{grid-column:3;grid-row:1;font-size:12px}
body[data-sector] .tiles .tile :is(.symbol,.cta){display:none}
body[data-sector] .tiles .tile .pill{padding:4px;white-space:normal}
`:""}
/*end-xsus-design*/`;
 return {...files,"styles.css":base+"\n"+skin};
}
