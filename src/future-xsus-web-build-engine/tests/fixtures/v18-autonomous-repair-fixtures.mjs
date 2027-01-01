import {cases,prompt,command,configProof,transport} from './v18-ai-modifications-fixtures.mjs';
export {cases,prompt,command,configProof,transport};
export const repairs={en:'Check and repair website errors',sq:'Kontrollo dhe riparo gabimet',fr:'Vérifiez et réparez les erreurs'};
export function damaged(files,l){
 const f={...files},path=cases[l].path;
 f[path]=f[path].replace('<table data-xs-sortable="1">','<table>')
 .replace('<th scope="col" aria-sort="none"><button type="button" data-xs-sort-column="0">','<th aria-sort="descending"><button type="submit">')
 .replace('data-xs-sort-column="2"','data-xs-sort-column="1"')
 .replace(/<details name="xs-component-[1-9][0-9]?">/,'<details>')
 .replace(/(<details name="xs-component-[1-9][0-9]?">[\s\S]*?<\/details>)(<details name="xs-component-[1-9][0-9]?">)/,'$1<details name="xs-component-99">');
 return f;
}
