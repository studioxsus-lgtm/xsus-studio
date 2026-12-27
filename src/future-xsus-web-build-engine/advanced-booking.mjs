import {bookingCalendarHours,defaultBookingSchedule} from './business-time.mjs';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const words={
 en:{title:'Availability calendar',date:'Choose a date',hour:'Choose an available hour',select:'Select an hour',remaining:'places available',full:'Fully booked',closed:'No available hours',note:'Availability at page load, based on confirmed reservations only. Pending requests do not reserve places. Reload for the latest availability.',outside:'For later dates, enter the date and hour below; availability will be checked when you send the request.',stale:'Booking settings have changed. Please contact the owner or wait for the website to be updated.',invalid:'Not enough places for your group at this hour.'},
 sq:{title:'Kalendari i disponueshmërisë',date:'Zgjidh datën',hour:'Zgjidh orën e disponueshme',select:'Zgjidh një orë',remaining:'vende të lira',full:'Plot',closed:'Nuk ka orare të lira',note:'Disponueshmëria në momentin e hapjes së faqes, sipas rezervimeve të konfirmuara. Kërkesat në pritje nuk zënë vende. Rifresko faqen për gjendjen e fundit.',outside:'Për data të mëvonshme, shkruaj datën dhe orën më poshtë; disponueshmëria kontrollohet kur dërgon kërkesën.',stale:'Cilësimet e rezervimit kanë ndryshuar. Kontakto pronarin ose prit përditësimin e website-it.',invalid:'Nuk ka vende të mjaftueshme për grupin në këtë orë.'},
 fr:{title:'Calendrier des disponibilités',date:'Choisir une date',hour:'Choisir une heure disponible',select:'Choisir une heure',remaining:'places disponibles',full:'Complet',closed:'Aucun créneau disponible',note:'Disponibilité au chargement de la page, selon les réservations confirmées uniquement. Les demandes en attente ne bloquent pas de places. Actualisez la page pour les dernières disponibilités.',outside:'Pour les dates ultérieures, saisissez la date et l’heure ci-dessous ; la disponibilité sera vérifiée à l’envoi.',stale:'Les paramètres de réservation ont changé. Contactez le propriétaire ou attendez la mise à jour du site.',invalid:'Pas assez de places pour votre groupe à cette heure.'}
};
export function bookingAvailability(release,operations,now=Date.now()){
 if(!operations)return null;
 const zone=release.bookingTimeZone??'UTC',schedule=release.bookingSchedule??defaultBookingSchedule();
 if(!Number.isSafeInteger(operations.capacity)||operations.capacity<1||zone!==(operations.bookingTimeZone??'UTC')||JSON.stringify(schedule)!==JSON.stringify(operations.bookingSchedule??defaultBookingSchedule()))return {stale:true};
 const used=new Map();
 for(const r of operations.reservations??[])if(r.status==='confirmed')used.set(r.slot,(used.get(r.slot)??0)+r.quantity);
 return {days:bookingCalendarHours(zone,schedule,now).map(day=>({date:day.date,hours:day.hours.map(({local,utc})=>({local,remaining:Math.max(0,operations.capacity-(used.get(utc)??0))}))}))};
}
export function renderBookingCalendar(snapshot,lang){
 if(!snapshot)return '';
 const w=words[lang];if(snapshot.stale)return '<p role="status">'+esc(w.stale)+'</p>';
 const format=new Intl.DateTimeFormat(lang,{timeZone:'UTC',weekday:'short',day:'numeric',month:'short',year:'numeric'});
 return '<div class="xs-booking-calendar" data-booking-calendar hidden data-days="'+esc(JSON.stringify(snapshot.days))+'" data-remaining="'+esc(w.remaining)+'" data-full="'+esc(w.full)+'" data-closed="'+esc(w.closed)+'" data-select="'+esc(w.select)+'" data-invalid="'+esc(w.invalid)+'"><h3>'+esc(w.title)+'</h3><div class="xs-booking-controls"><label>'+esc(w.date)+'<select data-booking-date>'+snapshot.days.map(d=>'<option value="'+d.date+'">'+esc(format.format(new Date(d.date+'T00:00Z')))+(d.hours.some(h=>h.remaining>0)?'':' · '+esc(w.closed))+'</option>').join('')+'</select></label><label>'+esc(w.hour)+'<select data-booking-hour></select></label></div><p data-booking-status aria-live="polite"></p><small>'+esc(w.note)+'</small><p>'+esc(w.outside)+'</p></div>';
}
export const bookingCalendarCss='.xs-booking-calendar{margin:1rem 0;padding:1rem;border:1px solid currentColor;border-radius:.75rem;min-width:0}.xs-booking-calendar[hidden]{display:none}.xs-booking-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.xs-booking-controls select{width:100%;min-height:44px}.xs-booking-calendar small{display:block;line-height:1.5}@media(max-width:600px){.xs-booking-controls{grid-template-columns:1fr}}';
export const bookingCalendarScript="("+function(){
 for(const box of document.querySelectorAll('[data-booking-calendar]')){
  const form=box.closest('form'),slot=form?.elements.slot,quantity=form?.elements.quantity,date=box.querySelector('[data-booking-date]'),hour=box.querySelector('[data-booking-hour]'),status=box.querySelector('[data-booking-status]');
  if(!slot||!quantity||!date||!hour||!status)continue;
  const days=JSON.parse(box.dataset.days),all=days.flatMap(d=>d.hours);
  function wanted(){return Math.max(1,Number(quantity.value)||1)}
  function show(){
   const day=days.find(d=>d.date===date.value),hours=day?.hours??[];
   hour.replaceChildren(new Option(box.dataset.select,''));
   for(const h of hours){const o=new Option(h.local.slice(11)+' · '+(h.remaining?h.remaining+' '+box.dataset.remaining:box.dataset.full),h.local);o.disabled=h.remaining<wanted();hour.add(o)}
   const chosen=hours.find(h=>h.local===slot.value);hour.value=chosen&&chosen.remaining>=wanted()?chosen.local:'';
   hour.disabled=!hours.some(h=>h.remaining>=wanted());
   status.textContent=hour.disabled?box.dataset.closed:'';
   const dayOfSlot=days.find(d=>d.date===slot.value.slice(0,10)),selected=all.find(h=>h.local===slot.value);
   slot.setCustomValidity(dayOfSlot&&slot.value&&(!selected||selected.remaining<wanted())?box.dataset.invalid:'');
  }
  date.addEventListener('change',()=>{slot.value='';show()});
  hour.addEventListener('change',()=>{slot.value=hour.value;show()});
  slot.addEventListener('input',()=>{if(days.some(d=>d.date===slot.value.slice(0,10)))date.value=slot.value.slice(0,10);show()});
  quantity.addEventListener('input',show);quantity.addEventListener('change',show);
  const first=days.find(d=>d.hours.some(h=>h.remaining>0));if(first)date.value=first.date;
  box.hidden=false;show();
 }
}.toString()+")();";
