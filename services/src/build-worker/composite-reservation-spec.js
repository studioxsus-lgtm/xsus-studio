import {validateUnifiedAppSpec} from "./unified-app-spec.js";
import {validReservationSpec} from "./reservation-preview.js";
// Internal composition contract; not accepted by public routes until runtime integration.
export function validateCompositeReservationSpec(input){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.getPrototypeOf(input)!==Object.prototype||Object.keys(input).length!==3||!["version","application","reservation"].every(k=>Object.hasOwn(input,k))||input.version!=="1.0")throw new TypeError("Invalid composite specification");
 const application=validateUnifiedAppSpec(input.application);
 if(application.pages.length>=12||application.pages.some(p=>p.id==="reservations"))throw new TypeError("Reservation page conflict or page limit");
 if(!validReservationSpec(input.reservation))throw new TypeError("Invalid reservation specification");
 const reservation=input.reservation.resource==="table"?Object.freeze({...input.reservation,seats:Object.freeze([...input.reservation.seats])}):Object.freeze({...input.reservation,serviceMinutes:Object.freeze({...input.reservation.serviceMinutes})});
 return Object.freeze({version:"1.0",application,reservation});
}
