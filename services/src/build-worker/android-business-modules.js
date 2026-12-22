const supported = new Set(["hotel_bookings","shop_inventory","gym_memberships","salon_appointments","garage_orders"]);
export function isBusinessList(features) {
 return Array.isArray(features) && features.length > 0 && features.length <= supported.size &&
   new Set(features).size === features.length && Array.from(features).every(name=>supported.has(name));
}
export function isWorkerProfile(profile) {
 return !!parseForms(profile) || profile === "restaurant_orders" || (typeof profile === "string" && profile.length <= 128 && isBusinessList(profile.split("+")));
}

export function parseForms(profile) {
 if(typeof profile!=="string" || !profile.startsWith("forms_v1:") || profile.length>1200 || /[\r\n]/.test(profile))return null;
 const valid=s=>/^[a-zA-ZëËçÇ][a-zA-ZëËçÇ0-9 ]{0,31}$/.test(s)&&s.trim()===s&&!s.includes("  ");
 const pages=[];
 for(const raw of profile.slice(9).split(";")){
  const m=/^([^()]+)\(([^()]+)\)$/.exec(raw);
  if(!m || !valid(m[1]) || pages.length>=5 || pages.some(p=>p.title.toLowerCase()===m[1].toLowerCase()))return null;
  const fields=[];
  for(const entry of m[2].split(",")){
   const parts=entry.split(":"),[label,type]=parts;
   if(parts.length!==2 || !valid(label) || !["text","number","date","email"].includes(type) || fields.length>=8 || fields.some(f=>f.label.toLowerCase()===label.toLowerCase()))return null;
   fields.push({label,type});
  }
  pages.push({title:m[1],fields});
 }
 return pages;
}
