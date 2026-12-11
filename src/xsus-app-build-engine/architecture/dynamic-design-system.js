const palettes=Object.freeze({
 neutral:["#ffffff","#172033","#334155","#e2e8f0"],
 ocean:["#f0f9ff","#082f49","#075985","#bae6fd"],
 forest:["#f0fdf4","#14532d","#166534","#bbf7d0"],
 midnight:["#111827","#f9fafb","#93c5fd","#374151"],
 plum:["#faf5ff","#3b0764","#6b21a8","#e9d5ff"]
});
const densities={compact:8,comfortable:16,spacious:24};
const fonts={system:"system-ui, sans-serif",editorial:"Georgia, serif",technical:"ui-monospace, monospace"};
export function createDesignSystem({palette="neutral",density="comfortable",typography="system"}={}){
 if(!Object.hasOwn(palettes,palette)||!Object.hasOwn(densities,density)||!Object.hasOwn(fonts,typography))throw new TypeError("Invalid design selection");
 const [background,text,accent,border]=palettes[palette];
 return Object.freeze({palette,density,typography,background,text,accent,border,spacing:densities[density],fontFamily:fonts[typography]});
}
export function renderDesignCss(input){
 const t=createDesignSystem(input);
 return `:root{font-family:${t.fontFamily};color-scheme:${t.palette==="midnight"?"dark":"light"};--surface:${t.background};--ink:${t.text};--accent:${t.accent};--border:${t.border};--space:${t.spacing}px}body{background:var(--surface);color:var(--ink);max-width:960px;margin:0 auto;padding:var(--space)}nav a{display:inline-block;padding:.5rem;color:var(--accent)}a:focus-visible{outline:3px solid currentColor}nav a[aria-current="page"]{font-weight:bold;text-decoration:underline}section{border:1px solid var(--border);padding:var(--space);border-radius:12px}`;
}
