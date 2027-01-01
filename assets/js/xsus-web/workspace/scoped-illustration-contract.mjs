// V19.8 client-side guard for the single verified inline illustration edit.
// No generalized relaxation of the existing creative redesign data contract.
import {scopedIllustrationCatalog} from './scoped-illustration-catalog.mjs?v=168';
const strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
const trustedInline=html=>{
 const figures=[...html.matchAll(/<figure\b[^>]*class="[^"]*\bxs-v193-scoped\b[^"]*"[^>]*>[\s\S]*?<\/figure>/gi)];
 if(figures.length!==1)return null;
 const intro=/<section\b[^>]*(?:data-section-kind="hero"|class="[^"]*\bxs-brief-hero\b[^"]*")[^>]*>[\s\S]*?<\/section>/i.exec(html)??/<main\b[^>]*>\s*<h1\b[^>]*>[^<>]+<\/h1>/i.exec(html);
 return intro&&intro.index+intro[0].length===figures[0].index?figures[0][0]:null;
};
const digest=async s=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const imageCommand=/^\s*(?:(?:change|set|modify|ndrysho|vendos|modifiko|modifie[rz]?|changez|reglez|réglez)\s+(?:(?:the|les?|la)\s+)?)?(?:image|illustration|imazh(?:i|in)?|ilustrim(?:i|in)?|l[’']image|l[’']illustration)\s+(?:on (?:the )?page|in (?:the )?page|n[eë] faqen|sur la page|dans la page|on this page|in this page|n[eë] k[eë]t[eë] faqe|sur cette page|dans cette page)\b/imu;
export async function verifiedScopedIllustrationChange(before,after,prompt){
 if(!imageCommand.test(prompt)||!globalThis.crypto?.subtle)return false;
 const a=trustedInline(before),b=trustedInline(after);
 if(!a||!b||a===b||strip(after.replace(b,()=>a))!==strip(before))return false;
 const [x,y]=await Promise.all([digest(a),digest(b)]),old=scopedIllustrationCatalog[x],next=scopedIllustrationCatalog[y];
 if(!old||!next||old[0]<0||old[0]!==next[0]||old[1]===next[1]||old[2]!==next[2]||old[3]!==next[3])return false;
 // Never accept a cinematic crop on a detail image.
 const body=/<body\b[^>]*>/i.exec(after)?.[0]??'';
 return !(/\bxs-v195-media-cinematic\b/.test(body)&&/\bxs-v193-detail\b/.test(b));
}
