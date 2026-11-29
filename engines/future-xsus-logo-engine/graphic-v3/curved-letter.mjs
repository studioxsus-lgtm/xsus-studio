// Original cubic O with opposite winding for the counter.
export function curvedLetter(letter){
 if(letter!=='O')return null;
 const k=.5522847498;
 const ellipse=(rx,ry,reverse)=>{const x=.5,y=-.5,d=reverse?-1:1;return [['M',x+rx,y],['C',x+rx,y+d*k*ry,x+k*rx,y+d*ry,x,y+d*ry],['C',x-k*rx,y+d*ry,x-rx,y+d*k*ry,x-rx,y],['C',x-rx,y-d*k*ry,x-k*rx,y-d*ry,x,y-d*ry],['C',x+k*rx,y-d*ry,x+rx,y-d*k*ry,x+rx,y],['Z']];};
 return [...ellipse(.5,.5,false),...ellipse(.29,.31,true)];
}
