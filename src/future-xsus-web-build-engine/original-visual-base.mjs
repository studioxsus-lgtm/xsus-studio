// Compact base for the new composition grammar. Older restaurant CSS is not
// bundled when its hero/menu/navigation layouts cannot apply.
export const originalCreativeBaseCss=String.raw`
/* XSUS original composition foundation */
body.xs-creative{--creative-title:system-ui,sans-serif;--creative-weight:760;--creative-radius:1rem}
body.xs-creative-type-serif{--creative-title:Georgia,serif;--creative-weight:500;--creative-radius:.25rem}
body.xs-creative-type-round{--creative-title:ui-rounded,system-ui,sans-serif;--creative-weight:700;--creative-radius:1.75rem}
body.xs-creative-type-sans{--creative-title:system-ui,sans-serif;--creative-weight:800;--creative-radius:.65rem}
body.xs-creative-type-mono{--creative-title:ui-monospace,monospace;--creative-weight:650;--creative-radius:.35rem}
body.xs-creative :is(main h1,main h2,main h3,header>strong):not([class*="xs-ve-"]){font-family:var(--creative-title);font-weight:var(--creative-weight);overflow-wrap:anywhere}
body.xs-creative .xs-hero-actions,body.xs-creative .xs-brief-actions{display:flex;flex-wrap:wrap;gap:.7rem;align-items:center;margin-top:1rem}
body.xs-creative :is(.xs-hero-link,.xs-brief-button){display:inline-flex;align-items:center;justify-content:center;min-height:44px;box-sizing:border-box;padding:.65rem 1rem;line-height:1.35;border:1px solid var(--accent);border-radius:var(--creative-radius);background:var(--accent);color:var(--bg);font-weight:700;text-decoration:none}
body.xs-creative .xs-hero-secondary{background:transparent;color:var(--accent)}
body.xs-creative .xs-hero-link:hover{text-decoration:underline}
body.xs-creative :is(.xs-hero-art,.xs-brief-art){position:relative;overflow:hidden;isolation:isolate;min-width:0;background:var(--surface)}
body.xs-creative :is(.xs-hero-art,.xs-brief-art):has(.xs-owner-cover) span{display:none}
body.xs-creative :is(.xs-hero-art,.xs-brief-art) .xs-owner-cover{position:absolute;inset:0;margin:0;height:100%;width:100%;border-radius:inherit}
body.xs-creative :is(.xs-hero-art,.xs-brief-art) .xs-owner-cover img{display:block;width:100%;height:100%;max-height:none;object-fit:cover}
body.xs-creative-motif-arches :is(.xs-hero-art,.xs-brief-art):not(:has(img)){background:radial-gradient(ellipse at 50% 80%,color-mix(in srgb,var(--accent) 25%,var(--surface)),var(--surface) 72%);border-radius:48% 48% .4rem .4rem}
body.xs-creative-motif-frames :is(.xs-hero-art,.xs-brief-art):not(:has(img)){background:repeating-linear-gradient(45deg,transparent 0 30px,color-mix(in srgb,var(--accent) 15%,var(--surface)) 30px 32px),var(--surface)}
body.xs-creative-motif-orbital :is(.xs-hero-art,.xs-brief-art):not(:has(img)){background:repeating-radial-gradient(circle at 50% 50%,var(--surface) 0 30px,color-mix(in srgb,var(--accent) 18%,var(--surface)) 30px 32px)}
body.xs-creative-motif-grain :is(.xs-hero-art,.xs-brief-art):not(:has(img)){background:repeating-linear-gradient(110deg,var(--surface) 0 8px,color-mix(in srgb,var(--accent) 13%,var(--surface)) 8px 10px)}
body.xs-creative-motif-momentum :is(.xs-hero-art,.xs-brief-art):not(:has(img)){background:linear-gradient(150deg,var(--surface) 35%,color-mix(in srgb,var(--accent) 25%,var(--surface)) 35% 64%,var(--surface) 64%)}
`;
