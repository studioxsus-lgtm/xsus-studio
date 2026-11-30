export function professionalLayout(layout,{locked=false,domain,prompt='',width=512,height=512,slot=0}={}){
 if(locked||!domain||['symbol','text'].includes(layout))return layout;
 if(/\b(?:asymmetric|diagonal|asymétrique|diagonale|asimetrik)\b/i.test(prompt))return layout;
 if(/\b(?:horizontal|horizontale)\b/i.test(prompt))return 'horizontal';
 if(/\b(?:stacked|vertical|verticale|vertikal|empilé)\b/i.test(prompt))return 'vertical';
 if(width/height>=1.5)return 'horizontal';
 if(height/width>=1.5)return 'vertical';
 return ['asymmetric','diagonal','hierarchy','typographic'].includes(layout)?['vertical','central','horizontal'][slot%3]:layout;
}
export function customTypography(prompt,{font,curve=0}={}){
 return !font&&!curve&&/custom (?:artistic )?(?:typography|letterforms?|wordmark)|bespoke (?:typography|letterforms?|wordmark)|typographie personnalisée|lettrage personnalisé|tipografi të personalizuar|shkronja të personalizuara/i.test(prompt);
}
