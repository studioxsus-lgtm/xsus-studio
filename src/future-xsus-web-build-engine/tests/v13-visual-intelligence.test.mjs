import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {measureVisualQuality} from '../visual-quality.mjs';
import {adaptiveCardRepairCss,prepareVisualRepair} from '../visual-repair.mjs';
import {fixture,transport} from './fixtures/v13-creative-canvas-fixtures.mjs';
import {runInNewContext} from 'node:vm';

test('range geometry detects text lost at its parent card, without counting ordinary overflow or scroll regions',()=>{
 const bg={color:'rgb(17, 17, 17)',backgroundColor:'rgb(255, 255, 255)',backgroundImage:'none',opacity:'1',filter:'none',mixBlendMode:'normal',visibility:'visible',display:'block',fontSize:'16px',fontWeight:'400',overflowX:'visible',overflowY:'visible',transform:'none'};
 const el={tagName:'P',style:{...bg},getBoundingClientRect:()=>({width:200,height:100,top:25,bottom:125}),childNodes:[{nodeType:3,textContent:'private text'}],clientWidth:200,clientHeight:100,scrollWidth:200,scrollHeight:100,matches:()=>false};
 const card={style:{...bg,overflowY:'hidden'},children:[{tagName:'H3'},el],clientTop:1,clientHeight:50,scrollHeight:125,matches:()=>true,querySelector:()=>null,closest:()=>null,getBoundingClientRect:()=>({width:200,height:52,top:0,bottom:52})};el.parentElement=card;
 let lines=[{width:120,height:16,top:30,bottom:46},{width:120,height:16,top:65,bottom:81}];
 const document={documentElement:{clientWidth:390},defaultView:{getComputedStyle:e=>e.style},querySelectorAll:s=>s.startsWith('h1')?[el]:[],createRange:()=>({selectNodeContents(){},getClientRects:()=>lines})};
 const measure=()=>runInNewContext('('+measureVisualQuality.toString()+')()', {document});
 const measured=measure();assert.equal(measured.clippedText,1);assert(!JSON.stringify(measured).includes('private text'));
 card.style.overflowY='auto';assert.equal(measure().clippedText,0);
 card.style.overflowY='hidden';lines=[{width:100,height:16,top:10,bottom:26}];assert.equal(measure().clippedText,0);
 lines=[{width:100,height:16,top:65,bottom:81}];card.style.transform='matrix(1,0,0,1,1,1)';assert.equal(measure().clippedText,0);
});
for(const language of ['en','sq','fr'])test('adaptive card correction preserves exact source and rejects forged CSS '+language,async()=>{
 const generated=await generateFromPrompt({name:'QA Visual Intelligence',prompt:fixture(language),language},transport);assert.equal(generated.status,'draft');
 const files=generated.result.project.files;
 const command={en:'Improve design quality on page "index.html": clipping.',sq:'Përmirëso cilësinë e dizajnit në faqen "index.html": clipping.',fr:'Améliorez la qualité du design sur la page "index.html": clipping.'}[language];
 const repaired=prepareVisualRepair(files,command,language);
 assert(repaired.files['design.css'].startsWith(files['design.css']));assert(repaired.files['design.css'].includes(adaptiveCardRepairCss));
 assert.equal(repaired.files['index.html'].replace(/ xs-vrepair-clipping(?=")/,''),files['index.html']);
 for(const path of Object.keys(files).filter(p=>!['index.html','design.css'].includes(p)))assert.equal(repaired.files[path],files[path]);
 assert.throws(()=>prepareVisualRepair({...files,'design.css':files['design.css']+'\n/* XSUS V13.8 measured adaptive card clipping repair */\n'},command,language),/Clarification required/);
});
