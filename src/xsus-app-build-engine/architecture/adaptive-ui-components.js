const id=x=>typeof x==="string"&&/^[a-z][a-zA-Z0-9_]{0,62}$/.test(x)&&!["constructor","prototype","__proto__"].includes(x);
const label=x=>typeof x==="string"&&x.trim().length>0&&x.length<=120;
const esc=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
export function renderPageComponents(input){
 if(!Array.isArray(input)||input.length>50)throw new TypeError("Invalid components");
 const ids=new Set();
 return input.map(c=>{
  if(!c||!id(c.id)||ids.has(c.id)||!label(c.title))throw new TypeError("Invalid component");
  ids.add(c.id);
  const title=esc(c.title);
  if(c.kind==="card"){
   if(typeof c.text!=="string"||c.text.length>2000)throw new TypeError("Invalid card");
   return '<article><h2>'+title+'</h2><p>'+esc(c.text)+'</p></article>';
  }
  if(c.kind==="table"){
   if(!Array.isArray(c.columns)||!c.columns.length||c.columns.length>20||!c.columns.every(label)||!Array.isArray(c.rows)||c.rows.length>100||c.rows.some(r=>!Array.isArray(r)||r.length!==c.columns.length||r.some(v=>typeof v!=="string"||v.length>500)))throw new TypeError("Invalid table");
   return '<div class="table-scroll"><table><caption>'+title+'</caption><thead><tr>'+c.columns.map(v=>'<th scope="col">'+esc(v)+'</th>').join("")+'</tr></thead><tbody>'+c.rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
  }
  if(c.kind==="details"){
   if(typeof c.text!=="string"||c.text.length>2000)throw new TypeError("Invalid details");
   return '<details><summary>'+title+'</summary><p>'+esc(c.text)+'</p></details>';
  }
  throw new TypeError("Unsupported component");
 }).join("");
}
