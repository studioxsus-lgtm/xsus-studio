export const defaultSchedule=()=>({days:[0,1,2,3,4,5,6],startHour:0,endHour:24});
export function validZone(zone){
 if(typeof zone!=='string'||zone.length>80||! /^(?:UTC|[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)+)$/.test(zone))return false;
 try{new Intl.DateTimeFormat('en',{timeZone:zone});return true}catch{return false}
}
export const validSchedule=s=>!!s&&Array.isArray(s.days)&&s.days.length>0&&s.days.length<=7&&new Set(s.days).size===s.days.length&&s.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&Number.isInteger(s.startHour)&&Number.isInteger(s.endHour)&&s.startHour>=0&&s.endHour<=24&&s.startHour<s.endHour;
export function validUtcMinute(v){if(typeof v!=='string'||! /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))return false;const ms=Date.parse(v+'Z');return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,16)===v}
export function localDisplay(utc,zone){const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});const p=Object.fromEntries(fmt.formatToParts(new Date(utc+'Z')).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute+' '+zone}
const weekdays={
 en:{long:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],short:['Sun','Mon','Tue','Wed','Thu','Fri','Sat']},
 sq:{long:['E diel','E hënë','E martë','E mërkurë','E enjte','E premte','E shtunë'],short:['Die','Hën','Mar','Mër','Enj','Pre','Sht']},
 fr:{long:['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'],short:['Dim','Lun','Mar','Mer','Jeu','Ven','Sam']}
};
export function weekDay(day,lang,weekday='short'){return (weekdays[lang]??weekdays.en)[weekday][day]}
export const hourLabel=n=>String(n).padStart(2,'0')+':00';
export function scheduleDisplay(s,lang){return s.days.map(day=>weekDay(day,lang)).join(', ')+' · '+hourLabel(s.startHour)+'–'+hourLabel(s.endHour)}
export function timeZones(){return [...new Set(['UTC','Europe/Tirane','Europe/Brussels','Europe/Paris','Europe/London','America/New_York','Asia/Kathmandu',...(Intl.supportedValuesOf?.('timeZone')??[])])].filter(validZone)}
