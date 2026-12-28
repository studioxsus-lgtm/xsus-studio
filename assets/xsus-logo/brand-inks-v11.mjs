function luminance(c){
 const v=c.slice(1).match(/../g).map(h=>parseInt(h,16)/255).map(t=>t<=.04045?t/12.92:((t+.055)/1.055)**2.4);
 return .2126*v[0]+.7152*v[1]+.0722*v[2];
}
export function contrast(a,b){
 const x=luminance(a),y=luminance(b);
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}

export const inkModes=Object.freeze(['light','dark','mono-black','mono-white']);
const effect=l=>['material-mark','material-wordmark'].includes(l.group)&&/^(fx|facet)-\d+-\d+$/.test(l.id);
const mix=(from,to,t)=>'#'+[1,3,5].map(i=>{
 const a=parseInt(from.slice(i,i+2),16),b=parseInt(to.slice(i,i+2),16);
 return Math.round(a+(b-a)*t).toString(16).padStart(2,'0');
}).join('');
const ratio=(ink,bg,alpha)=>contrast(alpha===1?ink:mix(bg,ink,alpha),bg);

// Keep typography separate from mark coverage: even a tiny slogan can fail.
// Stop values are conservative design checks, not a guarantee of readability.
export function labelContrast(d,bg){
 return d.layers.filter(l=>l.type==='text').map(l=>{
  const alpha=l.opacity??1;
  const colors=l.hollow?[]:l.gradient?.stops??[{color:l.fill}];
  const values=colors.map(s=>ratio(s.color,bg,alpha*(s.opacity??1)));
  if(l.stroke)values.push(ratio(l.stroke,bg,alpha));
  const minimum=values.length?Math.min(...values):0;
  return {id:l.id,ratio:Math.round(minimum*100)/100,pass:minimum>=4.5};
 });
}

export function prepareInks(d,mode){
 if(!inkModes.includes(mode))throw TypeError('unsupported_ink_mode');
 const mono=mode.startsWith('mono-'),dark=mode==='dark'||mode==='mono-white';
 const bg=dark?'#101522':'#ffffff',ink=dark?'#ffffff':'#000000';
 const changed=[];
 const layers=[];
 for(const l of d.layers){
  if(mono&&effect(l)){
   changed.push(l.id);
   continue;
  }
  const threshold=l.type==='text'?4.5:3.15;
  const adjust=(color,opacity=1)=>{
   if(mono)return ink;
   const alpha=effect(l)?1:(l.opacity??1)*opacity;
   if(ratio(color,bg,alpha)>=threshold)return color;
   // Move toward the target ink only as far as the background requires.
   let lo=0,hi=1;
   for(let j=0;j<10;j++){
    const mid=(lo+hi)/2;
    if(ratio(mix(color,ink,mid),bg,alpha)>=threshold)hi=mid;
    else lo=mid;
   }
   return mix(color,ink,hi);
  };
  const out={...l,fill:adjust(l.fill)};
  if(l.stroke)out.stroke=adjust(l.stroke);
  if(mono){
   delete out.gradient;
   if(l.opacity>0)out.opacity=1;
  }else if(l.gradient){
   out.gradient={...l.gradient,stops:l.gradient.stops.map(s=>({...s,color:adjust(s.color,s.opacity)}))};
  }
  if(out.fill!==l.fill||out.stroke!==l.stroke||out.opacity!==l.opacity||
     (l.gradient&&(mono||out.gradient.stops.some((s,i)=>s.color!==l.gradient.stops[i].color))))changed.push(l.id);
  layers.push(out);
 }
 return {document:{...d,layers},background:bg,changed};
}
