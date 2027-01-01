// Fixed core transport isolates the genuine local renderer, runtime and browser
// from external core availability. The live Studio is tested separately.
export {transport} from './v13-creative-canvas-fixtures.mjs';
const languages=['en','sq','fr'];
const sectors=[
 {id:'restaurant',business:['a family restaurant','një restorant familjar','un restaurant familial'],heads:['A seasonal table','Tryeza e stinës','Une table de saison'],subject:['pizza','picë','pizza'],asset:'family-dining',next:['plated dish','pjatë me perime','plat de légumes'],nextAsset:'fine-dining'},
 {id:'museum',business:['an art museum','një muze arti','un musée d’art'],heads:['Materials and memory','Materialet dhe kujtesa','Matières et mémoire'],subject:['sculpture','skulpturë','sculpture'],asset:'museum',next:['art gallery','galeri arti','galerie d’art'],nextAsset:'museum-gallery'},
 {id:'culture',business:['a cultural center','një qendër kulturore','un centre culturel'],heads:['A shared cultural space','Një hapësirë e përbashkët','Un espace culturel partagé'],subject:['cultural workshop','punëtori kulturore','atelier culturel'],asset:'culture-workshop'},
 {id:'hotel',business:['a boutique hotel','një hotel i vogël','un hôtel de charme'],heads:['A restful stay','Një qëndrim i qetë','Un séjour paisible'],subject:['hotel room','dhomë hoteli','chambre d’hôtel'],asset:'hotel-room'},
 {id:'bakery',business:['a bakery','një furrë buke','une boulangerie'],heads:['Bread for the neighborhood','Bukë për lagjen','Le pain du quartier'],subject:['bread and croissants','bukë dhe kroasante','pain et croissants'],asset:'bakery-bread'},
 {id:'shop',business:['an online store for home goods','një dyqan online për aksesorë shtëpie','une boutique en ligne d’accessoires de maison'],heads:['Objects for everyday living','Objekte për përditshmërinë','Objets du quotidien'],subject:['home goods','aksesorë shtëpie','accessoires de maison'],asset:'shop-homegoods'},
 {id:'portfolio',business:['a photography portfolio','një portofol fotografik','un portfolio de photographie'],heads:['A study of light','Një studim i dritës','Une étude de la lumière']},
 {id:'education',business:['a language school','një shkollë gjuhësh','une école de langues'],heads:['Learn at your pace','Mëso me ritmin tënd','Apprenez à votre rythme']},
 {id:'professional',business:['an accounting service','një shërbim kontabiliteti','un cabinet comptable'],heads:['Clarity for your records','Qartësi për dokumentet','Des comptes plus clairs']},
 {id:'automotive',business:['a vehicle repair workshop','një servis automjetesh','un atelier de réparation automobile'],heads:['Care for your vehicle','Kujdes për automjetin','Prendre soin de votre véhicule']}
];
const local={
 en:{start:'Create a professional website for ',no:'No online payments.',style:'DESIGN STYLE:',pages:'WEBSITE PAGES:',home:'Home',tool:'Estimate',heading:'Heading:',text:'Text:',body:'Learn about our work, explore the information and plan a visit. The owner provides the final details.',none:'none',image:'Image on page',composition:'Media layout on page',motion:'Motion on page',framed:'framed',editorial:'editorial',cinematic:'cinematic',subtle:'subtle',lively:'lively',calc:'Interactive tool: Estimate\nFields: Units [integer 1..100]; Rate [decimal 0..50]\nResults: Base = Units * Rate; Total = Base + ',toolAt:'Tool page: Estimate'},
 sq:{start:'Krijo website profesional për ',no:'Pa pagesa online.',style:'STILI:',pages:'FAQET:',home:'Kreu',tool:'Oferta',heading:'Titulli:',text:'Teksti:',body:'Mëso për punën tonë, zbulo informacionin dhe planifiko një vizitë. Pronari plotëson hollësitë përfundimtare.',none:'asnjë',image:'Imazh në faqen',composition:'Kompozimi i imazhit në faqen',motion:'Animacionet në faqen',framed:'kornizë',editorial:'editorial',cinematic:'kinematografik',subtle:'i lehtë',lively:'dinamik',calc:'Mjet interaktiv: Oferta\nFushat: Njesite [numër i plotë 1..100]; Tarifa [dhjetor 0..50]\nRezultatet: Baza = Njesite * Tarifa; Totali = Baza + ',toolAt:'Faqja e mjetit: Oferta'},
 fr:{start:'Créez un site professionnel pour ',no:'Sans paiements en ligne.',style:'STYLE:',pages:'PAGES DU SITE :',home:'Accueil',tool:'Estimation',heading:'Titre:',text:'Texte:',body:'Découvrez notre travail, consultez les informations et préparez votre visite. Le propriétaire fournit les détails définitifs.',none:'aucune',image:'Image sur la page',composition:'Composition de l’image sur la page',motion:'Animations sur la page',framed:'encadré',editorial:'éditorial',cinematic:'cinématographique',subtle:'doux',lively:'dynamique',calc:'Outil interactif: Estimation\nChamps: Unites [entier 1..100]; Tarif [décimal 0..50]\nRésultats: Base = Unites * Tarif; Total = Base + ',toolAt:'Page de l’outil: Estimation'}
};
const styles=[
 ['editorial, minimal and technical','revistore, minimaliste dhe teknike','éditorial, minimaliste et technique'],
 ['cinematic, elegant and warm','kinematografike, elegante dhe mikpritëse','cinématique, élégant et chaleureux'],
 ['editorial, elegant and bold','revistore, elegante dhe guximshme','éditorial, élégant et audacieux'],
 ['cinematic, minimal and elegant','kinematografike, minimaliste dhe elegante','cinématique, minimaliste et élégant'],
 ['editorial, minimal and warm','revistore, minimaliste dhe mikpritëse','éditorial, minimaliste et chaleureux'],
 ['cinematic, minimal and bold','kinematografike, minimaliste dhe guximshme','cinématique, minimaliste et audacieux'],
 ['editorial, elegant and technical','revistore, elegante dhe teknike','éditorial, élégant et technique'],
 ['cinematic, elegant and technical','kinematografike, elegante dhe teknike','cinématique, élégant et technique'],
 ['editorial, minimal and elegant','revistore, minimaliste dhe elegante','éditorial, minimaliste et élégant'],
 ['cinematic, elegant and bold','kinematografike, elegante dhe guximshme','cinématique, élégant et audacieux']
];
const directive=(type,title,value)=>type+' "'+title+'": '+value;
export const matrix=sectors.flatMap((s,si)=>languages.map((language,li)=>{
 const l=local[language],asset=s.asset??null,subject=s.subject?.[li]??l.none,fee=si+li+2;
 const mode=asset?(s.id==='culture'||s.id==='hotel'?'cinematic':(si+li)%2?'editorial':'framed'):null;
 const motion=mode==='cinematic'?'cinematic':(si+li)%2?'subtle':'lively';
 const prompt=[l.start+s.business[li]+'. '+l.no,l.style+' '+styles[(si+li*3)%styles.length][li],l.pages,'1. '+l.home,'- '+l.heading+' '+s.heads[li],'- '+l.text+' '+l.body,'2. '+l.tool,l.calc+fee,l.toolAt,directive(l.image,l.home,subject),directive(l.image,l.tool,l.none),...(mode?[directive(l.composition,l.home,l[mode])]:[]),directive(l.motion,l.home,l[motion]),directive(l.motion,l.tool,l.none)].join('\n');
 const nextAsset=s.nextAsset??asset;
 const edits=asset?[directive(l.composition,l.home,l.framed)+'\n'+directive(l.motion,l.home,l.none),...(s.next?[directive(l.image,l.home,s.next[li])]:[])]:[];
 return {name:'V1910 '+s.id+' '+language,language,sector:s.id,prompt,asset,subject,mode,motion,fee,nextAsset,home:l.home,tool:l.tool,edits,head:s.heads[li]};
}));
export const vectors=[[1,0],[4,5],[9,12.5],[100,50]];
