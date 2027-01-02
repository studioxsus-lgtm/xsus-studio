import {parseInertSource} from './preview-isolation.mjs?v=184';
import {photoInsertionPoint} from './visual-editor.mjs?v=186';
import {MEDIA_MAX_DATA,placeMedia} from './media-source.mjs?v=195';
import {validCoverImage} from './embedded-image.mjs?v=11';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
const bad=()=>{throw TypeError('Invalid photo instruction')};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pathPattern=/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/;
const placement={
 'after the heading':'after-heading','below the heading':'after-heading','under the heading':'after-heading',
 'poshte titullit':'after-heading','pas titullit':'after-heading','sous le titre':'after-heading','apres le titre':'after-heading',
 'at the top':'top','at the beginning':'top','ne fillim':'top','au debut':'top','en haut':'top',
 'at the bottom':'bottom','at the end':'bottom','ne fund':'bottom','a la fin':'bottom','en bas':'bottom',
 'as the cover photo':'cover','as a cover photo':'cover','as cover photo':'cover','si foto kryesore':'cover','si foto e kopertines':'cover','comme photo de couverture':'cover',
 'in the gallery':'gallery','to the gallery':'gallery','ne galeri':'gallery','ne galerine e fotove':'gallery','dans la galerie':'gallery'
};
const prefix='(?:place|add|put|insert) (?:this|the|attached) (?:photo|image) (?:on|in|to) (?:the )?page';
const shq='(?:vendos(?:e)?|shto(?:je)?|dergo(?:je)?) (?:kete foto|kete imazh|foton|imazhin) (?:ne|te|tek) (?:faqen|faqe|rubriken)';
const fr='(?:place(?:z|r)?|ajoute(?:z|r)?|insere(?:z|r)?) (?:cette|la) (?:photo|image) (?:sur|dans) la page';
const section='(?:in (?:the )?section|ne seksionin|te seksioni|tek seksioni|ne rubriken|dans la section)';
const pageInstruction=new RegExp('^(?:'+prefix+'|'+shq+'|'+fr+') @0(?:,? '+section+' @1)?(?:,? (.+))?[.!]?$');
const logoInstruction=/^(?:(?:use|set|place) (?:this|the|attached) (?:photo|image) as (?:the )?(?:site |website )?logo|(?:vendos(?:e)?|perdor(?:e)?) (?:kete foto|kete imazh|foton|imazhin) si logo(?: ne te gjitha faqet)?|(?:utilise(?:z|r)?|place(?:z|r)?) (?:cette|la) (?:photo|image) comme logo(?: du site)?)[.!]?$/;
function resolvePage(document,files,name){
 const pages=Object.keys(files).filter(p=>pathPattern.test(p)),wanted=fold(name),matches=new Set();
 const consider=(p,value)=>{if(fold(value)===wanted)matches.add(p)};
 for(const p of pages){
  consider(p,p);consider(p,p.replace(/\.html$/,'').split('/').at(-1).replace(/-/g,' '));
  const html=parseInertSource(document,files[p]);
  const head=html.querySelector('main h1');if(head)consider(p,head.textContent);
 }
 if(['home','kreu','ballina','accueil','kryefaqja'].includes(wanted)&&pages.includes('index.html'))matches.add('index.html');
 const home=pages.includes('index.html')?parseInertSource(document,files['index.html']):null;
 for(const a of home?.querySelectorAll('header nav a,footer nav a')??[]){
  const href=a.getAttribute('href')?.replace(/^\.\//,'')?.split('#')[0];
  if(pages.includes(href))consider(href,a.textContent);
 }
 if(matches.size!==1)bad();
 return [...matches][0];
}
export function parsePhotoInstruction(document,files,request){
 if(typeof request!=='string'||request.length>1000)bad();
 // Mobile copy may include the displayed plain-code language or a trailing newline.
 // Still accept exactly one command; never combine separate instructions.
 let clean=request.trim().replace(/^(?:text|plain text)\r?\n+/i,'').trim();
 const fenced=/^```(?:text|plaintext)?[ \t]*\r?\n([^\r\n]+)\r?\n```$/i.exec(clean);
 if(fenced)clean=fenced[1].trim();
 if(/[\r\n]/.test(clean)||!clean)bad();
 const names=[],normalized=clean.replace(/[“”«»]/g,'"').replace(/"([^"<>]{1,150})"/g,(_,name)=>'@'+(names.push(name)-1));
 if(normalized.includes('"')||names.length>2)bad();
 const command=fold(normalized).replace(/[.!]$/,'').trim();
 if(logoInstruction.test(command)&&!names.length)return {placement:'logo',path:'index.html'};
 // Natural Albanian gallery-first wording (the same single-page placement).
 if(names.length===1&&/^(?:vendos(?:e)?|shto(?:je)?|dergo(?:je)?) (?:kete foto|kete imazh|foton|imazhin) ne galerine e faqes @0$/.test(command))return {placement:'gallery',path:resolvePage(document,files,names[0])};
 const match=pageInstruction.exec(command);
 if(!match||!names.length||names.length===2&&!command.includes('@1')||names.length===1&&command.includes('@1'))bad();
 const ending=match[1]?.replace(/(?: of (?:the )?(?:page|section)| te (?:faqes|seksionit)| de la (?:page|section))$/,'').trim()??'';
 const pos=ending?placement[ending]:'bottom';if(!pos)bad();
 if(names.length===2&&['cover','gallery'].includes(pos))bad();
 const path=resolvePage(document,files,names[0]);
 return ['cover','gallery'].includes(pos)?{placement:pos,path}:{placement:'section',path,section:names[1]??null,position:pos};
}
export function buildPhotoPlacement(files,plan,item){
 if(plan.placement!=='section')return placeMedia(files,{...plan,item});
 if(!pathPattern.test(plan.path)||!Object.hasOwn(files,plan.path)||typeof files['design.css']!=='string'||!item||!validCoverImage(item.data)||item.data.length>MEDIA_MAX_DATA||typeof item.alt!=='string'||!item.alt.trim()||item.alt.length>150||/[\u0000-\u001f]/u.test(item.alt))bad();
 const html=files[plan.path],offset=photoInsertionPoint(html,plan.section,plan.position);
 const figure='<figure class="xs-prompt-photo"><img src="'+item.data+'" alt="'+esc(item.alt)+'" loading="lazy"></figure>';
 if(html.slice(offset,offset+figure.length)===figure||html.slice(Math.max(0,offset-figure.length),offset)===figure)throw Error('Media image already placed');
 const next={...files,[plan.path]:html.slice(0,offset)+figure+html.slice(offset)};
 if(!next['design.css'].includes('/* XSUS prompt photo */'))next['design.css']+='\n/* XSUS prompt photo */\n.xs-prompt-photo{margin:1rem auto;width:100%;max-width:760px;min-width:0;overflow:hidden;border-radius:.9rem}.xs-prompt-photo img{width:100%;height:auto;max-height:520px;object-fit:contain;display:block}';
 if(Object.values(next).some(v=>typeof v!=='string'||v.length>250000)||new TextEncoder().encode(JSON.stringify({files:next,expectedRevision:0})).length>1000000)throw Error('Media page size exceeded');
 return next;
}
