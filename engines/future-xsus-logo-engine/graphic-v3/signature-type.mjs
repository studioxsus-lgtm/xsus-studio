import {combine,line,box,transform,fit,regular,area} from '../creative-v2/contours.mjs';
import {brandGeometry} from '../creative-v2/brand-geometry.mjs';
import {instructions,clauses} from '../creative-v2/brief-language.mjs';

// Centerlines on a 72 x 100 cap grid. Curves share radii and terminal weight.
const arc=(x,y,rx,ry,a,b)=>Array.from({length:21},(_,i)=>{
 const t=(a+(b-a)*i/20)*Math.PI;
 return [x+rx*Math.cos(t),y+ry*Math.sin(t)];
});
const oval=(y=50,rx=36,ry=50)=>arc(36,y,rx,ry,0,2);
const bar=[[0,0],[72,0]];
const bowl=[[0,0],[45,0],...arc(45,25,25,25,-.5,.5),[0,50]];
const S=[[68,6],[56,0],...arc(25,25,25,25,-.5,-1.5),...arc(47,75,25,25,-.5,.5),[16,100],[4,94]];
const forms={
 A:[[[0,100],[36,0],[72,100]],[[12,68],[60,68]]],
 B:[[[0,100],[0,0],...bowl.slice(1),[47,50],...arc(47,75,25,25,-.5,.5),[0,100]]],
 C:[arc(36,50,36,50,.22,1.78)],
 D:[[[0,0],[30,0],...arc(30,50,42,50,-.5,.5),[0,100],[0,0]]],
 E:[[[72,0],[0,0],[0,100],[72,100]],[[0,50],[55,50]]],
 F:[[[72,0],[0,0],[0,100]],[[0,50],[55,50]]],
 G:[[...arc(36,50,36,50,-.22,-2),[40,50]]],
 H:[[[0,0],[0,100]],[[72,0],[72,100]],[[0,50],[72,50]]],
 I:[[[0,0],[0,100]]],J:[[[62,0],[62,69],...arc(31,69,31,31,0,1)]],
 K:[[[0,0],[0,100]],[[66,0],[0,64]],[[26,39],[70,100]]],
 L:[[[0,0],[0,100],[68,100]]],
 M:[[[0,100],[0,0],[42,62],[84,0],[84,100]]],
 N:[[[0,100],[0,0],[72,100],[72,0]]],O:[oval()],
 P:[[[0,100],...bowl]],Q:[oval(),[[47,75],[78,106]]],
 R:[[[0,100],...bowl],[[38,50],[72,100]]],S:[S],
 T:[bar,[[36,0],[36,100]]],U:[[[0,0],...arc(36,64,36,36,1,0),[72,0]]],
 V:[[[0,0],[36,100],[72,0]]],W:[[[0,0],[23,100],[50,32],[77,100],[100,0]]],
 X:[[[0,0],[72,100]],[[0,100],[72,0]]],Y:[[[0,0],[36,52],[72,0]],[[36,52],[36,100]]],
 Z:[[[0,0],[72,0],[0,100],[72,100]]],
 0:[oval(50,32),[[11,79],[61,21]]],1:[[[0,21],[24,0],[24,100]]],
 2:[[...arc(35,30,31,30,1,2.23),[2,100],[70,100]]],
 3:[[[4,0],[64,0],[30,43],...arc(37,71,32,29,-.5,.83)]],
 4:[[[55,100],[55,0],[0,68],[72,68]]],
 5:[[[66,0],[9,0],[5,46],...arc(35,70,32,30,-.72,.84)]],
 6:[oval(69,32,31),[[4,69],...arc(40,47,36,47,1,1.68)]],
 7:[[[0,0],[72,0],[20,100]]],8:[oval(23,28,23),oval(73,32,27)],
 9:[oval(31,32,31),[[68,31],...arc(32,53,36,47,0,.68)]],
 '-':[[[0,50],[36,50]]]
};
const accents={
 '\u0301':[[[29,-23],[46,-36]]],'\u0300':[[[26,-36],[43,-23]]],
 '\u0302':[[[17,-21],[36,-36],[55,-21]]],'\u0327':[[[36,100],[29,114],[43,118],[38,129],[25,129]]]
};
function glyph(char,weight){
 const [base,accent,extra]=Array.from(char.normalize('NFD'));
 if(extra||!Object.hasOwn(forms,base))return null;
 const strokes=forms[base].flatMap(path=>line(path,weight));
 if(accent){
  const center=base==='I'?0:36;
  if(accent==='\u0308'){
   for(const dx of [-16,16])strokes.push(regular(16,weight*.48,center+dx,-25));
  }else if(accents[accent]){
   strokes.push(...transform(accents[accent].flatMap(p=>line(p,weight*.72)),(x,y)=>[x+center-36,y]));
  }else return null;
 }
 return combine(strokes);
}

export function signatureRequest(prompt,name){
 const {wanted}=clauses(instructions(prompt,name));
 const text=wanted.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 return /\b(?:signature (?:lettering|typography|wordmark|monogram)|custom (?:lettering|monogram)|tipografi (?:e |te )?personalizuar|shkronja (?:te )?personalizuara|monogram (?:i |te )?personalizuar|(?:lettrage|monogramme) personnalise|typographie personnalisee|custom typography|custom wordmark)\b/.test(text);
}

function construct(text,slot,seed,compact){
 const chars=Array.from(text.normalize('NFC'));
 if(!chars.length||chars.length>32||!/[A-Z0-9À-Þ]/.test(text))return null;
 const style=slot%3;
 // Four sets of proportions keep 6, 9 and 12 concept galleries distinct.
 const group=Math.floor(slot/3)%4;
 const weight=[15,20,10][style]+seed%3+[0,-2,2,1][group];
 const stretch=[.94,.76,1.08][style]*[1,1.18,.82,1.04][group];
 const slant=[0,.17,0][style]+[0,-.08,.04,.09][group];
 const spacing=compact?5:[15,13,22][style]+(seed>>>8)%5+[0,4,0,9][group];
 let cursor=0,previous='';
 const paths=[];
 for(const c of chars){
  if(c===' '){cursor+=42;previous='';continue;}
  const contours=glyph(c,weight);
  if(!contours?.length)return null;
  const b=box(contours);
  if(previous&&/^(AV|VA|AT|TA|YA|WA|LT|LY|TO)$/.test(previous+c))cursor-=compact?3:9;
  const letter=transform(contours,(x,y)=>[cursor+(x-b.minX)*stretch-y*slant,y]);
  if(compact&&style===2&&chars.length===2&&previous){
   // Cut a clearance channel along the crossing strokes of the second initial.
   const shifted=transform(letter,(x,y)=>[x-24,y+22]);
   const clearance=shifted.flatMap(r=>line([...r,r[0]],9));
   const under=combine(paths,combine(shifted,clearance),'cut').filter(r=>area([r])>weight*weight*.7);
   if(area(under)>.74*area(paths)&&under.length<=paths.length+2)return combine(under,shifted);
  }
  paths.push(...letter);
  cursor+=(b.maxX-b.minX)*stretch+spacing;
  previous=c;
 }
 return paths;
}
export function signatureWordmark(layer,width,slot,centerY=null){
 const paths=construct(layer.text,slot,brandGeometry(layer.text).seed,false);
 if(!paths?.length)return null;
 const b=box(paths),span=b.maxX-b.minX;
 const scale=Math.min(width/span,layer.fontSize*1.12/(b.maxY-b.minY));
 const baseline=centerY===null?layer.y:centerY+(100-(b.minY+b.maxY)/2)*scale;
 const round=v=>Math.round(v*100)/100;
 const outline=paths.flatMap(r=>[...r.map(([x,y],i)=>[i?'L':'M',round(layer.x+(x-b.minX-span/2)*scale),round(baseline+(y-100)*scale)]),['Z']]);
 if(outline.length>8192)return null;
 return {...layer,y:baseline,fontSize:Math.min(layer.fontSize,scale*120),outline,advance:span*scale,trackingEm:0,curve:0,stretch:1,letterArchitecture:'signature-'+['round','speed','fine'][slot%3]};
}
export function signatureMonogram(text,name,slot){
 const paths=construct(text,slot,brandGeometry(name).seed,true);
 if(!paths?.length||paths.flat().length+paths.length>480||!area(paths))return null;
 return fit(paths,215,185);
}
