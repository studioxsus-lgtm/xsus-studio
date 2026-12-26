// Fixed, local SIL OFL Latin subsets. No network, no arbitrary font URLs.
// Only this catalog may supply font-face data to a published website.
import {createHash} from 'node:crypto';
import editorial400 from './typefaces/editorial-400.mjs';
import editorial700 from './typefaces/editorial-700.mjs';
import display400 from './typefaces/display-400.mjs';
import display700 from './typefaces/display-700.mjs';
import interface400 from './typefaces/interface-400.mjs';
import interface700 from './typefaces/interface-700.mjs';
import rounded400 from './typefaces/rounded-400.mjs';
import rounded700 from './typefaces/rounded-700.mjs';
import grotesk400 from './typefaces/grotesk-400.mjs';
import grotesk700 from './typefaces/grotesk-700.mjs';
import humanist400 from './typefaces/humanist-400.mjs';
import humanist700 from './typefaces/humanist-700.mjs';
import mono400 from './typefaces/mono-400.mjs';
const catalog=[editorial400,editorial700,display400,display700,interface400,interface700,rounded400,rounded700,grotesk400,grotesk700,humanist400,humanist700,mono400];
const byId=new Map(catalog.map(f=>[f.id,f]));
export const typefaceIds=Object.freeze(catalog.map(f=>f.id));
export const typefaceInfo=id=>{const f=byId.get(id);return f?{family:f.family,weight:f.weight,source:f.sourceFamily,bytes:f.bytes,sha256:f.sha256}:null};
for(const f of catalog){
 const bytes=Buffer.from(f.data,'base64');
 if(bytes.length!==f.bytes||bytes.subarray(0,4).toString()!=='wOF2'||createHash('sha256').update(bytes).digest('hex')!==f.sha256||f.license.includes('*/'))throw Error('Invalid bundled typeface');
}
const face=f=>'@font-face{font-family:"'+f.family+'";font-style:normal;font-weight:'+f.weight+';font-display:swap;src:url("data:font/woff2;base64,'+f.data+'") format("woff2")}';
export function typefaceStylesheet(ids){
 if(!Array.isArray(ids)||ids.length===0||ids.length>3||new Set(ids).size!==ids.length||ids.some(id=>!byId.has(id)))throw TypeError('Invalid typefaces');
 const ordered=[...ids].sort(),faces=ordered.map(id=>byId.get(id));
 const licenses=[...new Map(faces.map(f=>[f.sourceFamily,f.license])).values()];
 return '/* XSUS V7 TYPEFACES: '+ordered.join(',')+' */\n'+licenses.map(l=>'/*\n'+l+'\n*/\n').join('')+faces.map(face).join('\n')+'\n';
}
// Fail closed: the reserved file itself must match the complete canonical
// bytes, including license comments. Never permit general data URLs or font
// resources in user CSS. Exact known WOFF2 only.
export function trustedTypefaceStylesheet(css){
 if(typeof css!=='string'||css.length>180000)return null;
 const header=/^\/\* XSUS V7 TYPEFACES: ([a-z0-9,-]{1,90}) \*\/\n/.exec(css);
 if(!header)return null;
 try{const ids=header[1].split(',');if(css!==typefaceStylesheet(ids))return null;return css.replace(/\/\*[\s\S]*?\*\//g,'')}
 catch{return null}
}
