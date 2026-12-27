// Security headers for the existing HTTPS edge. Scope HSTS to the exact host:
// do not enable includeSubDomains or preload for customer-owned domains.
export const transportSecurity='max-age=31536000';
export const publicPermissions="camera=(), microphone=(), geolocation=(), payment=(), usb=()";
export const secureHeaders=Object.freeze({'Strict-Transport-Security':transportSecurity,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
