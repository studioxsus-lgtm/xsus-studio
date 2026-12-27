import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';
import {renderBookingCalendar,bookingCalendarScript} from '../../advanced-booking.mjs';
const date='2027-01-03',slot=date+'T10:00',full=date+'T11:00',later='2027-01-04T10:00';
const snapshot={days:[{date,hours:[{local:slot,remaining:2},{local:full,remaining:0}]},{date:'2027-01-04',hours:[{local:later,remaining:4}]}]};
for(const lang of ['en','sq','fr'])test('booking calendar synchronizes date, hour and party size in '+lang,t=>{
 const dom=new JSDOM('<form>'+renderBookingCalendar(snapshot,lang)+'<input type="datetime-local" name="slot" required><input type="number" name="quantity" min="1" max="100" required><button type="submit" disabled>Submit</button></form><script>'+bookingCalendarScript+'</script>',{runScripts:'dangerously'});t.after(()=>dom.window.close());
 const d=dom.window.document,form=d.querySelector('form'),day=d.querySelector('[data-booking-date]'),hour=d.querySelector('[data-booking-hour]'),fire=(n,type='change')=>n.dispatchEvent(new dom.window.Event(type,{bubbles:true}));
 assert.equal(d.querySelector('[data-booking-calendar]').hidden,false);
 assert.equal(hour.querySelector('option[value="'+full+'"]').disabled,true);
 hour.value=slot;fire(hour);assert.equal(form.elements.slot.value,slot);
 form.elements.quantity.value='3';fire(form.elements.quantity,'input');assert.equal(form.elements.slot.checkValidity(),false);
 assert.equal(hour.querySelector('option[value="'+slot+'"]').disabled,true);
 day.value='2027-01-04';fire(day);assert.equal(form.elements.slot.value,'');hour.value=later;fire(hour);assert.equal(form.elements.slot.value,later);assert.equal(form.elements.slot.checkValidity(),true);
 assert.equal(form.querySelector('button').disabled,true);assert.deepEqual([...new dom.window.FormData(form).keys()],['slot','quantity']);
});
