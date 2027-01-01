// Trusted pure layout rules shared by the source verifier and similarity profile.
const selector=mode=>'body.xs-v195-media-'+mode+' main > figure.xs-ai-stock.xs-v193-scoped';
export function mediaCompositionCss(mode){
 const f=selector(mode);
 if(mode==='framed')return '\n/* XSUS V19.5 framed */\n'+
 f+'{display:block!important;width:min(100%,48rem)!important;margin:clamp(1rem,3vw,2.4rem) auto!important;padding:clamp(.35rem,1vw,.8rem);box-sizing:border-box;border:1px solid var(--accent,#777);border-radius:.4rem}'+
 f+':has(img[width="384"]){width:min(100%,26rem)!important}'+
 f+' img{width:100%;height:auto!important;max-height:none!important;aspect-ratio:3/2;object-fit:contain!important;object-position:center!important}'+f+' figcaption{position:static!important;margin-top:.35rem}\n';
 if(mode==='editorial')return '\n/* XSUS V19.5 editorial */\n'+
 f+'{display:grid!important;grid-template-columns:minmax(0,1fr);width:min(100%,56rem)!important;margin:clamp(1rem,3vw,2.4rem) auto!important;box-sizing:border-box;padding:0;gap:0;overflow:hidden;border:1px solid var(--accent,#777);border-radius:.5rem}'+
 f+':has(img[width="384"]){width:min(100%,30rem)!important}'+
 f+' img{width:100%;height:auto!important;max-height:none!important;aspect-ratio:3/2;object-fit:contain!important;object-position:center!important}'+
 f+' figcaption{position:static!important;min-width:0;min-height:0;align-self:stretch;display:flex;align-items:center;padding:clamp(.7rem,2vw,1.6rem)!important;overflow-wrap:anywhere;line-height:1.55;border-top:1px solid var(--accent,#777)}'+
 '@media(min-width:800px){'+f+'{grid-template-columns:minmax(0,3fr) minmax(0,2fr)}'+f+':has(img[width="384"]){width:min(100%,42rem)!important}'+f+' figcaption{border-top:0;border-left:3px solid var(--accent,#777)}}\n';
 if(mode==='cinematic')return '\n/* XSUS V19.5 cinematic */\n'+
 f+'{display:block!important;width:min(100%,54rem)!important;margin:clamp(1rem,3vw,2.4rem) auto!important;box-sizing:border-box;border:1px solid var(--accent,#777);border-radius:.35rem}'+
 f+':has(img[width="384"]){width:min(100%,30rem)!important}'+
 f+' img{width:100%;height:auto!important;max-height:none!important;aspect-ratio:16/9;object-fit:cover!important;object-position:50% 45%!important}'+
 f+' figcaption{position:static!important}'+
 '@media(max-width:640px){'+f+' img{aspect-ratio:3/2;object-fit:contain!important;object-position:center!important}}\n';
 return '';
}
