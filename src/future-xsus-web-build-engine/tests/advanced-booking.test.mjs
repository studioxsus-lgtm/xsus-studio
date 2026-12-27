import test from 'node:test';import assert from 'node:assert/strict';
import {bookingCalendarHours,defaultBookingSchedule} from '../business-time.mjs';
import {bookingAvailability,renderBookingCalendar,bookingCalendarScript} from '../advanced-booking.mjs';
import {publicCsp} from '../publication.mjs';import {createHash} from 'node:crypto';
const schedule={days:[0,1,2,3,4,5,6],startHour:1,endHour:5},release={bookingSchedule:schedule,bookingTimeZone:'Europe/Tirane'};
test('calendar skips nonexistent and ambiguous local DST hours',()=>{
 for(const [stamp,day] of [['2027-03-27T00:00Z','2027-03-28'],['2027-10-30T00:00Z','2027-10-31']]){
  const hours=bookingCalendarHours('Europe/Tirane',schedule,Date.parse(stamp),3).find(d=>d.date===day).hours;
  assert.deepEqual(hours.map(h=>h.local.slice(11)),['01:00','03:00','04:00']);
 }
});
test('calendar respects fractional offset, closed days and past hours',()=>{
 const rows=bookingCalendarHours('Asia/Kathmandu',{days:[1],startHour:10,endHour:12},Date.parse('2027-01-04T04:30Z'),2);
 assert.deepEqual(rows,[{date:'2027-01-04',hours:[{local:'2027-01-04T11:00',utc:'2027-01-04T05:15'}]},{date:'2027-01-05',hours:[]}]);
});
test('availability is aggregated, ignores pending and cancelled, and exposes no private fields',()=>{
 const utc='2027-01-02T00:00',operations={capacity:4,bookingTimeZone:'Europe/Tirane',bookingSchedule:schedule,reservations:[
 {slot:utc,status:'confirmed',quantity:3,name:'SECRET',email:'SECRET@example.invalid',id:'SECRET-ID'},
 {slot:utc,status:'pending',quantity:3},{slot:utc,status:'cancelled',quantity:3}]};
 const result=bookingAvailability(release,operations,Date.parse('2027-01-01T00:00Z'));
 assert.equal(result.days.length,14);assert.deepEqual(result.days[1].hours[0],{local:'2027-01-02T01:00',remaining:1});
 for(const lang of ['en','sq','fr']){const html=renderBookingCalendar(result,lang);assert.match(html,/data-booking-calendar/);assert.doesNotMatch(html,/SECRET|example.invalid|2027-01-02T00:00/);}
 assert.deepEqual(bookingAvailability(release,{...operations,bookingTimeZone:'UTC'}),{stale:true});
 assert(publicCsp.includes(createHash('sha256').update(bookingCalendarScript).digest('base64')));
});
test('calendar bounds and all-day future slot enumeration',()=>{
 assert.throws(()=>bookingCalendarHours('UTC',defaultBookingSchedule(),Date.now(),32));
 const rows=bookingCalendarHours('UTC',defaultBookingSchedule(),Date.parse('2027-01-01T23:59Z'),2);
 assert.equal(rows[0].hours.length,0);assert.equal(rows[1].hours.length,24);
});
