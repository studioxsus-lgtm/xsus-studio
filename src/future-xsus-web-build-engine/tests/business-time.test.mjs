import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localBookingToUtc,utcToBookingLocal,bookingZone,bookingSchedule,withinSchedule,futureBookingUtc} from '../business-time.mjs';
test('converts whole business hours through IANA zones, including seasons and fractional offsets',()=>{
 assert.equal(localBookingToUtc('2027-01-15T19:00','Europe/Tirane'),'2027-01-15T18:00');
 assert.equal(localBookingToUtc('2027-07-15T19:00','Europe/Tirane'),'2027-07-15T17:00');
 assert.equal(localBookingToUtc('2027-01-15T19:00','Asia/Kathmandu'),'2027-01-15T13:15');
 assert.equal(utcToBookingLocal('2027-01-15T13:15','Asia/Kathmandu'),'2027-01-15T19:00');
 assert.equal(localBookingToUtc('2027-01-15T19:00','UTC'),'2027-01-15T19:00');
});
test('rejects gaps, ambiguous repeated hours and invalid dates, zones and minutes',()=>{
 for(const slot of ['2027-03-28T02:00','2027-10-31T02:00'])assert.throws(()=>localBookingToUtc(slot,'Europe/Tirane'),/Ambiguous or nonexistent/);
 assert.equal(localBookingToUtc('2027-03-28T03:00','Europe/Tirane'),'2027-03-28T01:00');
 for(const slot of ['2027-02-30T12:00','2027-02-01T10:30','2027-02-01T24:00'])assert.throws(()=>localBookingToUtc(slot,'Europe/Tirane'));
 assert.throws(()=>bookingZone('Mars/Nowhere'));assert.throws(()=>bookingZone('+02:00'));
 assert.throws(()=>futureBookingUtc('2027-01-01T10:00',Date.parse('2027-01-01T11:00Z')));
});
test('uses business weekdays and exclusive closing hour, rejecting invalid schedules',()=>{
 const s=bookingSchedule({days:[5,1],startHour:10,endHour:20});
 assert.deepEqual(s.days,[1,5]);
 assert(withinSchedule('2027-01-15T19:00',s));assert(!withinSchedule('2027-01-15T20:00',s));assert(!withinSchedule('2027-01-16T19:00',s));assert(!withinSchedule('2027-01-15T19:15',s));
 for(const bad of [{days:[],startHour:10,endHour:20},{days:[1,1],startHour:10,endHour:20},{days:[1],startHour:20,endHour:10},{days:[7],startHour:10,endHour:20}])assert.throws(()=>bookingSchedule(bad))
});
