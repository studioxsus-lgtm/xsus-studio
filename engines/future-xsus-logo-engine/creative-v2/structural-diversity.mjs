import {area,box,fit,combine,transform,similarity} from './contours.mjs';
export function structuralSignature(paths){
 const normalized=fit(combine(paths),180,180),b=box(normalized),ink=area(normalized);
 if(!ink)return null;
 const signed=r=>r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;
 const sign=Math.sign(signed(normalized.reduce((a,b)=>area([a])>area([b])?a:b)));
 const significant=normalized.filter(r=>area([r])>=ink*.01);
 return {components:significant.filter(r=>Math.sign(signed(r))===sign).length,holes:significant.filter(r=>Math.sign(signed(r))!==sign).length,coverage:ink/Math.max(1,(b.maxX-b.minX)*(b.maxY-b.minY)),paths:normalized};
}
export function structurallyRepeated(a,b){
 const x=structuralSignature(a),y=structuralSignature(b);
 if(!x||!y||x.components!==y.components||x.holes!==y.holes||Math.abs(x.coverage-y.coverage)>.08)return false;
 for(const mirror of [1,-1])for(let i=0;i<8;i++){
 const t=i*Math.PI/4,c=Math.cos(t),s=Math.sin(t);
 const p=fit(transform(y.paths,(x,y)=>[mirror*x*c-y*s,mirror*x*s+y*c]),180,180);
 if(similarity(x.paths,p)>.82)return true;
 }
 return false;
}
