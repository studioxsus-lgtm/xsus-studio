import {cases as old,brief,data,transport} from './v15-backend-generation-fixtures.mjs';
export {data,transport};
export const cases={
 en:{...old.en,api:'Approved quotes',apiKey:'approved_quotes',pendingApi:'Pending codes',pendingKey:'pending_codes',total:'total',decl:'Private API "Approved quotes": collection "Print requests" | fields "Code", "Total" | status approved | sort "Total" desc | limit 2',pendingDecl:'Private API "Pending codes": collection "Print requests" | fields "Code" | status pending | sort "Code" asc | limit 1'},
 sq:{...old.sq,api:'Ofertat',apiKey:'ofertat',pendingApi:'Kodet në pritje',pendingKey:'kodet_ne_pritje',total:'totali',decl:'API private "Ofertat": koleksioni "Kërkesa druri" | fushat "Kodi", "Totali" | statusi miratuar | rendit "Totali" zbritës | kufiri 2',pendingDecl:'API private "Kodet në pritje": koleksioni "Kërkesa druri" | fushat "Kodi" | statusi në pritje | rendit "Kodi" rritës | kufiri 1'},
 fr:{...old.fr,api:'Devis validés',apiKey:'devis_valides',pendingApi:'Codes en attente',pendingKey:'codes_en_attente',total:'total',decl:'API privée "Devis validés": collection "Demandes couture" | champs "Code", "Total" | statut approuvé | tri "Total" décroissant | limite 2',pendingDecl:'API privée "Codes en attente": collection "Demandes couture" | champs "Code" | statut en attente | tri "Code" croissant | limite 1'}
};
export const apiBrief=l=>brief(l)+'\n'+cases[l].decl+'\n'+cases[l].pendingDecl;
export const expectedRow=(c,i)=>({[c.fields[0]]:c.rows[i].input[0],[c.total]:c.rows[i].total});
