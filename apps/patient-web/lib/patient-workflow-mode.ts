// Match the API's existing synthetic clinical activation boundary. Authentication
// has a separate mode and must never imply authorization to collect clinical data.
export function syntheticBookingAvailable(){
 return process.env.NODE_ENV!=='production'&&process.env.FISHER_PHASE2_BOOKING_MODE==='synthetic';
}
export function syntheticCheckoutAvailable(){
 return syntheticBookingAvailable()&&process.env.FISHER_PHASE2_PAYMENT_MODE==='staging';
}
export function syntheticGuestAvailable(){
 return syntheticBookingAvailable()&&process.env.FISHER_PHASE2_EMAIL_MODE==='staging';
}
