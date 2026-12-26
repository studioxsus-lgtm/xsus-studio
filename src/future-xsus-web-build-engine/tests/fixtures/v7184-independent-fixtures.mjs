import {universalSectors as old} from './v7-universal-sector-fixtures.mjs';
import {visualCases,visualTransport} from './v7-visual-intelligence-fixtures.mjs';
const request = page=>'\nData collection: Customer requests\nFields: Name = text; Quantity = integer 1-10\nAccess: public requests\nRules: maximum 40\nBusiness rules: Accept only if Quantity <= 6\nCollection page: '+ page;
const make=(sector,name,prompt,page)=>{
 const prev=old[sector];return {transport:prev.transport,cases:[{language:'en',name,prompt:prompt+request(page)},...prev.cases.slice(1)]}
};
export const universalSectors={
 restaurant:{transport:visualTransport,cases:visualCases.slice(3,6).map((r,i)=>({...r,name:['Audit Ember Dining','Audit Arra e Artë','Audit Le Noyer'][i]}))},
 museum:make('museum','Audit History Museum','Create a history museum website with 3 pages: Home, Exhibitions, Visits. No online payments.','Visits'),
 bakery:make('bakery','Audit Artisan Bread','Create a website for an artisan bakery with 3 pages: Home, Menu, Contact. No online payments.','Contact'),
 'online-shop':make('online-shop','Audit Ceramics Shop','Create a website for an online shop selling ceramics with 3 pages: Home, Products, Contact. No online payments.','Contact'),
 hotel:make('hotel','Audit Coastal Hotel','Create a website for a coastal hotel with 3 pages: Home, Rooms, Reservations. Reservations require owner confirmation. No online payments.','Reservations'),
 portfolio:make('portfolio','Audit Wedding Photography','Create a website for a wedding photographer with 3 pages: Home, Gallery, Contact. No online payments.','Contact'),
 education:make('education','Audit Primary School','Create a website for a primary school with 3 pages: Home, Courses, Contact. No online payments.','Contact'),
 professional:make('professional','Audit Legal Advisory','Create a website for a legal advisory firm with 3 pages: Home, Services, Contact. No online payments.','Contact'),
 appointments:make('appointments','Audit Beauty Salon','Create a website for a beauty salon with 3 pages: Home, Services, Appointments. Appointment requests require owner confirmation. No online payments.','Appointments')
}
