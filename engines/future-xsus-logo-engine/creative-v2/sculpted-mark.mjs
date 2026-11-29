import {combine,fit,transform,area,box} from './contours.mjs';
// Variable-width cubic ribbons: sampled closed vector contours, not raster artwork.
function ribbon(points,start,end,bend=0){
 const left=[],right=[];
 for(let i=0;i<=32;i++){
 const t=i/32,s=1-t,[a,b,c,d]=points;
 const p=[0,1].map(k=>s*s*s*a[k]+3*s*s*t*b[k]+3*s*t*t*c[k]+t*t*t*d[k]);
 const v=[0,1].map(k=>3*s*s*(b[k]-a[k])+6*s*t*(c[k]-b[k])+3*t*t*(d[k]-c[k]));
 const n=Math.hypot(...v)||1,w=(start*(1-t)+end*t)*(1+bend*Math.sin(Math.PI*t))/2;
 left.push([p[0]-v[1]/n*w,p[1]+v[0]/n*w]);right.push([p[0]+v[1]/n*w,p[1]-v[0]/n*w]);
 }
 return [...left,...right.reverse()];
}
export function sculptedMark(direction,seed,negative=false,identity=null){
 const w=(negative?15:19)+seed%7;
 const apex=identity?.apex?12:0,cross=identity?.cross?14:0;
 // Vary curvature independently of thickness; preserve endpoints and joins.
 const sweep=((seed>>>5)%9-4)*.045;
 const taper=1+((seed>>>10)%7-3)*.035;
 const r=(p,a,b)=>{const [u,v,z,q]=p;const controls=[u,v.map((x,k)=>x+(x-u[k])*sweep),z.map((x,k)=>x+(x-q[k])*sweep),q];return ribbon(controls,a*taper,b/taper,.12);};
 let paths;
 switch(direction){
 case 'swept-axis':paths=[r([[-75,85],[-40-apex,15],[-12,-65],[0,-85]],w*1.35,w),r([[0,-85],[12,-65],[40+apex,15],[75,85]],w,w*1.35),r([[-43,28],[-12,12-cross],[12,12+cross],[43,28]],w*.7,w*.7)];break;
 case 'fluid-cross':paths=[r([[-78,-75],[-30-cross,-50],[30+cross,50],[78,75]],w*.8,w*1.4),r([[78,-75],[30+cross,-50],[-30-cross,50],[-78,75]],w*1.4,w*.8)];break;
 case 'swept-loop':paths=[r([[-70,30],[-115,-100],[100,-115],[65,25]],w,w*1.2),r([[65,25],[20,110],[-100,95],[-70,30]],w*1.2,w)];break;
 case 'open-wave':paths=[r([[-85,45],[-35,-125],[35,125],[85,-45]],w*1.4,w*.8)];break;
 case 'ascending-arc':paths=[r([[-75,70],[-100,-30],[20,-105],[75,-65]],w*1.35,w*.75),r([[-75,70],[-10,95],[60,25],[75,-65]],w*.8,w*.75)];break;
 case 'ribbon-peak':paths=[r([[-80,65],[-20-apex,65],[-30,-100],[0,-80]],w*1.3,w),r([[0,-80],[30,-100],[20+apex,65],[80,65]],w,w*1.3)];break;
 default:throw RangeError('unknown_sculpture');
 }
 // The negative-space version opens the surrounding space through narrower ribbons;
 // do not punch an unrelated central polygon into the mark.
 return fit(combine(paths),218,205);
}
