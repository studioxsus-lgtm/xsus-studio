import {visualCases,visualTransport} from './v7-visual-intelligence-fixtures.mjs';
const prose={
 en:'A thoughtful introduction describes the family restaurant and the menu. Visitors can explore the dishes and read more about the dining experience before planning a visit. Reservation requests require confirmation from the owner. The page is intended to help visitors compare the information at their own pace.',
 sq:'Një prezantim i kujdesshëm përshkruan restorantin familjar dhe menunë. Vizitorët mund të zbulojnë ushqimet dhe të lexojnë më shumë për përvojën para se të planifikojnë vizitën. Kërkesat për rezervime kërkojnë konfirmim nga pronari. Faqja synon të ndihmojë vizitorët të krahasojnë informacionin sipas ritmit të tyre.',
 fr:'Une introduction détaillée présente le restaurant familial et la carte. Les visiteurs peuvent découvrir les plats et lire les renseignements utiles avant de préparer leur visite. Les demandes de réservation nécessitent la confirmation du propriétaire. La page permet aux visiteurs de consulter les informations à leur propre rythme.'
};
const styles={en:'editorial, minimal and technical',sq:'revistore, elegante dhe mikpritëse',fr:'cinématique, minimaliste et élégant'};
const titles={en:'A place to share a meal',sq:'Një tryezë për të gjithë',fr:'Une table à partager'};
export const cases=Object.keys(styles).map((language,i)=>({language,name:visualCases[i].name,prompt:visualCases[i].prompt+'\nDESIGN STYLE: '+styles[language]}));
export function transportFor(language,load){
 return {...visualTransport,plan:async(...a)=>{
  const r=await visualTransport.plan(...a),hero=r.specification.pages[0].sections[0];
  hero.title=titles[language];if(load)hero.body=Array(load).fill(prose[language]).join(' ');
  return r;
 }};
}
