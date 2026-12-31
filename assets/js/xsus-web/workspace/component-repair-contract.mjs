import {wizardScript} from './wizard-preview-runtime.mjs?v=82';
import {configuratorScript} from './configurator-preview-runtime.mjs?v=152';
export const wizardCss=String.raw`
/* XSUS generated visitor wizard */
.xs-component-wizard{min-width:0;max-width:100%;overflow-wrap:anywhere}
.xs-component-wizard [hidden]{display:none!important}
.xs-wizard-progress{font-weight:650;color:var(--fg)}
.xs-wizard-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:.75rem}
.xs-wizard-option{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.65rem;min-height:44px;padding:.9rem;border:1px solid var(--accent);border-radius:.5rem;background:var(--surface);color:var(--fg);cursor:pointer;overflow-wrap:anywhere}
.xs-wizard-option input[type=radio]{appearance:auto;width:1.15rem;height:1.15rem;min-height:0;margin:0;accent-color:var(--accent)}
.xs-wizard-option:has(input:checked){outline:2px solid var(--accent);outline-offset:1px}
.xs-wizard-controls{display:flex;flex-wrap:wrap;gap:.6rem;margin-top:1.2rem}
.xs-wizard-controls button{min-width:44px;min-height:44px;max-width:100%;padding:.55rem .95rem;font:inherit;white-space:normal;overflow-wrap:anywhere;border:1px solid var(--accent);border-radius:.5rem;color:var(--fg);background:var(--surface);cursor:pointer}
.xs-wizard-controls button:disabled{opacity:.55;cursor:not-allowed}
.xs-wizard-controls button:focus-visible,.xs-wizard-option:focus-within{outline:2px dashed var(--fg);outline-offset:3px}
.xs-wizard-summary{padding:1rem;border:1px solid var(--accent);border-radius:.5rem;background:var(--surface)}
.xs-wizard-summary li{margin:.5rem 0}
`;
export const configuratorCss=String.raw`
/* XSUS generated local configurator */
.xs-component-configurator{min-width:0;max-width:100%;overflow-wrap:anywhere}
.xs-config-panel{padding:1rem;border:1px solid var(--accent);border-radius:.7rem;background:var(--surface)}
.xs-config-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:.75rem}
.xs-config-option{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.45rem;min-height:44px;padding:.8rem;border:1px solid var(--accent);border-radius:.5rem;color:var(--fg);cursor:pointer}
.xs-config-option input[type=checkbox]{appearance:auto;width:1.15rem;height:1.15rem;min-height:0;margin:0;accent-color:var(--accent)}
.xs-config-price{grid-column:2;font-weight:650;overflow-wrap:anywhere}
.xs-config-option:has(input:checked){outline:2px solid var(--accent);outline-offset:1px}
.xs-config-option:has(input:disabled){opacity:.6;cursor:not-allowed}
.xs-config-option:focus-within,.xs-config-panel button:focus-visible{outline:2px dashed var(--fg);outline-offset:3px}
.xs-config-result output{display:block;font-weight:700;font-size:clamp(1.2rem,3vw,2rem);overflow-wrap:anywhere}
.xs-config-panel button{min-height:44px;min-width:44px;max-width:100%;font:inherit;padding:.6rem 1rem;border:1px solid var(--accent);border-radius:.5rem;color:var(--fg);background:var(--bg);cursor:pointer}
`;

export const componentRepairTypes=[
 {kind:'wizard',file:'xs-wizard.js',script:wizardScript,css:wizardCss,marker:'.xs-component-wizard'},
 {kind:'configurator',file:'xs-configurator.js',script:configuratorScript,css:configuratorCss,marker:'.xs-component-configurator'}
];
export const componentRepairCodes=componentRepairTypes.flatMap(t=>['runtime','reference','style'].map(k=>'repair-'+t.kind+'-'+k));
export const componentLink=(path,t)=>'<script src="'+ '../'.repeat(path.split('/').length-1)+t.file+'" defer></script>';
const tagged=(html,kind)=>typeof html==='string'&&html.includes('data-xs-component="'+kind+'"');
export function checkComponentRepair(f,before,after){
 const t=componentRepairTypes.find(x=>f.code.startsWith('repair-'+x.kind+'-'));
 if(!t||f.componentId!==undefined)return false;
 const kind=f.code.slice(('repair-'+t.kind+'-').length);
 if(!Object.entries(after).some(([p,v])=>p.endsWith('.html')&&tagged(v,t.kind))||after[t.file]!==t.script||!after['design.css']?.includes(t.css))return false;
 if(kind==='runtime')return f.path===t.file&&!Object.hasOwn(before,t.file);
 if(kind==='reference'){const expected=componentLink(f.path,t);return f.path.endsWith('.html')&&tagged(after[f.path],t.kind)&&typeof before[f.path]==='string'&&!before[f.path].includes(t.file)&&after[f.path].split(expected).length===2}
 if(kind==='style')return f.path==='design.css'&&typeof before[f.path]==='string'&&!before[f.path].includes(t.marker);
 return false;
}
