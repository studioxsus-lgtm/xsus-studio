const sectors=[
 ['homegoods','CASA NOVA',['online shop for home décor and home accessories','dyqan online me dekorime dhe aksesorë shtëpie','boutique en ligne de décoration et accessoires de maison'],['products','gallery']],
 ['fashion','ATELIER MODE',['clothing shop','dyqan veshjesh','boutique de vêtements'],['products','gallery']],
 ['tech','NOVA TECH',['electronics shop','dyqan elektronikash','magasin électronique'],['products','gallery']],
 ['restaurant','EMBER QA',['restaurant','restorant','restaurant'],['menu','gallery','booking']],
 ['hotel','LUMINA HOTEL',['hotel','hotel','hôtel'],['rooms','gallery','booking']],
 ['travel','BLUE HORIZON',['travel agency','agjenci udhëtimesh','agence de voyages'],['destinations','offers','booking']],
 ['cleaning','PURE CLEAN',['cleaning company','kompani pastrimi','entreprise de nettoyage'],['services','gallery']],
 ['auto','AUTO PRIME',['car repair workshop','servis automjetesh','garage automobile'],['services','booking']],
 ['bakery','GRAIN QA',['bakery','furrë buke','boulangerie'],['products','gallery']],
 ['museum','MUSE QA',['museum','muze','musée'],['exhibitions','gallery']]
];
const labels={
 en:{home:'Home',about:'About',products:'Products',gallery:'Gallery',menu:'Menu',booking:'Reservations',rooms:'Rooms',destinations:'Destinations',offers:'Offers',services:'Services',exhibitions:'Exhibitions',contact:'Contact'},
 sq:{home:'Kreu',about:'Rreth nesh',products:'Katalogu',gallery:'Galeria',menu:'Menuja',booking:'Rezervime',rooms:'Dhomat',destinations:'Destinacionet',offers:'Ofertat',services:'Shërbimet',exhibitions:'Ekspozitat',contact:'Kontakt'},
 fr:{home:'Accueil',about:'À propos',products:'Catalogue',gallery:'Galerie',menu:'Menu',booking:'Réservations',rooms:'Chambres',destinations:'Destinations',offers:'Offres',services:'Services',exhibitions:'Expositions',contact:'Contact'}
};
const slug=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const opening={en:s=>'Create a modern website for a '+s+'.',sq:s=>'Krijo një website modern për '+s+'.',fr:s=>'Créez un site professionnel pour '+s+'.'};
const promptNames={en:['Project name','Pages','No online payments.','and'],sq:['Emri i projektit','Faqet','Pa pagesa online.','dhe'],fr:['Nom du projet','Pages','Sans paiements en ligne.','et']};
export const completionCases=sectors.flatMap(([sector,name,industry,roles])=>['en','sq','fr'].map((language,i)=>{
 const ids=['home','about',...roles,'contact'],titles=ids.map(k=>labels[language][k]),[projectName,pages,noPay,join]=promptNames[language];
 return {sector:sector==='hotel'?'hospitality':sector,name,language,titles,paths:titles.map((v,n)=>n===0?'index.html':slug(v)+'.html'),prompt:opening[language](industry[i])+'\n'+projectName+': '+name+'\n'+pages+': '+titles.slice(0,-1).join(', ')+' '+join+' '+titles.at(-1)+'.\n'+noPay}
}));
export const completionTransport=()=>({interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})});
