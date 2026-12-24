// Canonical storage is an absolute UTC minute. Local wall-clock hours are parsed
// only in the explicitly configured business zone, never the device or server zone.
export const defaultBookingSchedule=()=>({days:[0,1,2,3,4,5,6],startHour:0,endHour:24});
export function bookingZone(value){
 if(typeof value!=='string'||value.length>80||! /^(?:UTC|[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)+)$/.test(value))throw TypeError('Invalid business time zone');
 try{new Intl.DateTimeFormat('en',{timeZone:value});return value}catch{throw TypeError('Invalid business time zone')}
}
export function bookingSchedule(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3||!Array.isArray(value.days)||!value.days.length||value.days.length>7||new Set(value.days).size!==value.days.length||value.days.some(x=>!Number.isInteger(x)||x<0||x>6)||!Number.isInteger(value.startHour)||!Number.isInteger(value.endHour)||value.startHour<0||value.endHour>24||value.startHour>=value.endHour)throw TypeError('Invalid booking schedule');
 return {days:[...value.days].sort((a,b)=>a-b),startHour:value.startHour,endHour:value.endHour};
}
function parseMinute(v){
 if(typeof v!=='string'||! /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))throw TypeError('Invalid booking hour');
 const ms=Date.parse(v+'Z');if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,16)!==v)throw TypeError('Invalid booking hour');return ms;
}
const minute=ms=>new Date(ms).toISOString().slice(0,16);
function formatter(zone){return new Intl.DateTimeFormat('en-CA',{timeZone:bookingZone(zone),calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}
function localMinute(ms,fmt){
 const p=Object.fromEntries(fmt.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;
}
export function utcToBookingLocal(v,zone){return localMinute(parseMinute(v),formatter(zone))}
export function localBookingToUtc(v,zone){
 const nominal=parseMinute(v);if(!v.endsWith(':00'))throw TypeError('Invalid booking hour');const fmt=formatter(zone),candidates=new Set();
 // Sample offsets on both sides of any nearby zone transition, then round trip
 // each candidate. Ambiguous fall-back and nonexistent spring-forward hours fail closed.
 for(let h=-36;h<=36;h+=6){const sample=nominal+h*3600000,offset=parseMinute(localMinute(sample,fmt))-sample,candidate=nominal-offset;if(localMinute(candidate,fmt)===v)candidates.add(candidate)}
 if(candidates.size!==1)throw TypeError('Ambiguous or nonexistent booking hour');
 return minute([...candidates][0]);
}
export function withinSchedule(local,schedule){
 const ms=parseMinute(local),d=new Date(ms);
 return local.endsWith(':00')&&schedule.days.includes(d.getUTCDay())&&d.getUTCHours()>=schedule.startHour&&d.getUTCHours()<schedule.endHour;
}
export function futureBookingUtc(v,now){
 const ms=parseMinute(v);if(ms<=now||ms>now+366*86400000)throw TypeError('Invalid booking hour');return v;
}
export function scheduleLabel(schedule,lang){
 const days=schedule.days.map(i=>new Intl.DateTimeFormat(lang,{timeZone:'UTC',weekday:'short'}).format(new Date(Date.UTC(2024,0,7+i)))).join(', ');
 const hour=n=>String(n).padStart(2,'0')+':00';
 return days+' · '+hour(schedule.startHour)+'–'+hour(schedule.endHour);
}
