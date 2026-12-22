export const palettes={
 gold:["825B18","EBC671"],ocean:["194E99","9CC5FF"],jade:["086356","75DCC3"],
 plum:["653699","D5AEFF"],ruby:["9B2941","FFAEBB"],slate:["344155","CAD6EB"]
};
export function validDesign(value){
 return typeof value==="string"&&/^(gold|ocean|jade|plum|ruby|slate)\.(light|dark)\.(serif|sans|mono)\.(top|bottom)\.(grid|list)\.(round|flat)$/.test(value);
}

const norm=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
const tag=/\/\*xsus-design:([a-z.]+)\*\//;
export function designRequest(goal){
 const m=goal.match(/^(.*?)(?:\n+|,\s*)(?=(?:dizajn[i]?|design|stil[i]?|style|tem[aë]|theme)\s*[: ]+)([\s\S]+)$/i);
 if(m&&/^(krijo|dua|nd[eë]rto|create|build|cr[eé]e)/i.test(goal))return [m[1].trim(),m[2]];
 if(/^(?:te lutem,? )?(?:ndrysho|ndero|nderro|vendos|beje|perdor|kthe|apliko|ndryshoje|dua dizajn|dizajn[i]?|stil[i]?|tema|ngjyra|navigim[i]?|modalitet[i]?|shkrim[i]?|font[i]?|change|set|switch|make|use|design|theme|style|passe|modifie|mets)\b/.test(norm(goal)))return ["",goal];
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
 {bottom:/poshte|bottom|en bas/,top:/siper|lart|\btop\b|en haut/},
 {grid:/rrjet|dy kolona|2 kolona|grid|grille|karta moderne/,list:/liste|\blist\b|nje kolone|1 kolone/},
 {round:/rrumbull|round|arrondi/,flat:/kend[e]? te drejta|katror|square|flat|plats/}
 ];
 rules.forEach((options,i)=>{for(const [v,re] of Object.entries(options))if(re.test(text))set(i,v)});
 if(!changed)return null;
 const [color,mode,font,nav,layout,shape]=state;
 const dark=mode==="dark", a="#"+palettes[color][Number(dark)],paper=dark?"#1a1b1f":"#fff",ink=dark?"#f5f4ee":"#181c24";
 const family={serif:"Georgia,serif",sans:"system-ui,sans-serif",mono:"ui-monospace,monospace"}[font];
 const design=state.join(".");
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
/*end-xsus-design*/`;
 return {...files,"styles.css":base+"\n"+skin};
}
