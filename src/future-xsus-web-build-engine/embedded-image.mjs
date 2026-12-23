// Portable allowlist for a bounded, raster-only cover. JPEG dimensions are verified
// from a SOF marker; no SVG, external URL, URL-escaped payload, or unbounded image.
export function coverImageDimensions(value){
 if(typeof value!=='string'||value.length>175000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
 let b;try{b=atob(value.slice(23))}catch{return false}
 if(b.length<20||b.charCodeAt(0)!==255||b.charCodeAt(1)!==216||b.charCodeAt(b.length-2)!==255||b.charCodeAt(b.length-1)!==217)return false;
 const u16=i=>b.charCodeAt(i)*256+b.charCodeAt(i+1);
 let i=2;
 while(i+4<b.length){
  if(b.charCodeAt(i++)!==255)return false;while(i<b.length&&b.charCodeAt(i)===255)i++;
  const marker=b.charCodeAt(i++);if(marker===218||marker===217)return false;
  const length=u16(i);if(length<2||i+length>b.length)return false;
  if([192,193,194].includes(marker)){
   if(length<11||b.charCodeAt(i+2)!==8)return false;
   const h=u16(i+3),w=u16(i+5),components=b.charCodeAt(i+7);
   return w>0&&h>0&&w<=1600&&h<=1600&&[1,3].includes(components)&&length===8+3*components?{width:w,height:h}:false;
  }i+=length;
 }
 return false
}

export const validCoverImage=value=>!!coverImageDimensions(value);
