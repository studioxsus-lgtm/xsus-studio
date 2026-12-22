const supported = new Set(["hotel_bookings","shop_inventory","gym_memberships","salon_appointments","garage_orders"]);
export function isBusinessList(features) {
 return Array.isArray(features) && features.length > 0 && features.length <= supported.size &&
   new Set(features).size === features.length && Array.from(features).every(name=>supported.has(name));
}
export function isWorkerProfile(profile) {
 return profile === "restaurant_orders" || (typeof profile === "string" && profile.length <= 128 && isBusinessList(profile.split("+")));
}
