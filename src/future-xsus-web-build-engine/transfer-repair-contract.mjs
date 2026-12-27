// V9.9: one narrow, byte-scoped recovery. No business formulas, mapped
// values, domains, labels, identities or destination graph are changed.
// Only the generated transfer anchor may be absent or have damaged
// class/href/hidden attributes; all other source bytes must match.
export function recoverTransferAnchor(current,canonical,graph){
 if(typeof current!=='string'||typeof canonical!=='string'||current===canonical||graph?.link?.direction!=='send')return null;
 const matches=[...canonical.matchAll(/<a class="xs-program-transfer-go" href="([^"]+)" hidden>([^<>]+)<\/a>/g)];
 if(matches.length!==1||matches[0][1]!==graph.link.path)return null;
 const m=matches[0],prefix=canonical.slice(0,m.index),suffix=canonical.slice(m.index+m[0].length);
 if(!current.startsWith(prefix)||!current.endsWith(suffix)||current.length<prefix.length+suffix.length)return null;
 const actual=current.slice(prefix.length,current.length-suffix.length);
 if(actual==='')return {block:canonical,reason:'missing-anchor'};
 // No arbitrary tag, event handler, text override or extra child is
 // accepted. Only the reserved generated anchor's three known attributes.
 const a=/^<a class="([a-zA-Z0-9_ -]{1,100})" href="([^"<>&]{0,200})"( hidden)?>([^<>]+)<\/a>$/.exec(actual);
 if(!a||a[4]!==m[2]||! /^(?:#[-a-zA-Z0-9_]*|(?:\.\.\/|\.\/)*(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html(?:#[a-zA-Z0-9_-]+)?|)$/.test(a[2]))return null;
 const diffs=[a[1]!=='xs-program-transfer-go'?'class':null,a[2]!==m[1]?'href':null,!a[3]?'hidden':null].filter(Boolean);
 if(!diffs.length)return null;
 return {block:canonical,reason:'anchor-attributes',attributes:diffs};
}
