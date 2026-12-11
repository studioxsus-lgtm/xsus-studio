const layouts=Object.freeze({
 dashboard:"dashboard",administration:"sidebar",commerce:"catalog",restaurant:"catalog",reservations:"workspace",education:"workspace",portfolio:"editorial"
});
const css=Object.freeze({
 dashboard:"main{display:grid;grid-template-columns:minmax(0,1fr);gap:1rem}nav ul{display:flex;flex-wrap:wrap;gap:.5rem;list-style:none;padding:0}",
 sidebar:"main{display:grid;gap:1rem}nav ul{list-style:none;padding:0}@media(min-width:768px){main{grid-template-columns:220px minmax(0,1fr)}main>h1{grid-column:1/-1}nav{grid-column:1}#page{grid-column:2}}",
 catalog:"main{display:grid;gap:1.5rem}nav ul{display:flex;flex-wrap:wrap;list-style:none;padding:0}#page{min-height:240px;padding:1.5rem}",
 workspace:"main{display:grid;gap:1rem}nav ul{display:flex;flex-wrap:wrap;list-style:none;padding:0}#page{min-height:320px}",
 editorial:"main{max-width:760px;margin:auto}main>h1{font-size:clamp(2rem,5vw,4rem)}nav ul{display:flex;flex-wrap:wrap;list-style:none;padding:0}#page{line-height:1.8}"
});
export function createLayoutPlan({purpose="dashboard",layout}={}){
 if(typeof purpose!=="string"||!Object.hasOwn(layouts,purpose))throw new TypeError("Invalid layout purpose");
 const selected=layout??layouts[purpose];
 if(typeof selected!=="string"||!Object.hasOwn(css,selected))throw new TypeError("Invalid layout");
 return Object.freeze({purpose,layout:selected,css:css[selected],responsive:true,visualVerificationPassed:false});
}
