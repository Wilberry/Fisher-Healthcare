export type Specimen={id:string;status:string;custodyVersion:number};
export type Disposition='accept'|'reject';
export const reasons=['label_mismatch','leakage','temperature_excursion',
  'damaged_container','quantity_mismatch','other'] as const;

export function manifestReview(specimens:Specimen[],selections:Record<string,Disposition>,reason:string){
  const acceptedIds=specimens.filter(s=>selections[s.id]==='accept').map(s=>s.id);
  const rejectedIds=specimens.filter(s=>selections[s.id]==='reject').map(s=>s.id);
  const checked=acceptedIds.length+rejectedIds.length;
  const valid=specimens.length>0&&specimens.length<=100&&
    new Set(specimens.map(s=>s.id.toLowerCase())).size===specimens.length&&
    specimens.every(s=>s.status==='in_transit')&&checked===specimens.length&&
    (!rejectedIds.length||reasons.some(code=>code===reason));
  return {checked,accepted:acceptedIds.length,rejected:rejectedIds.length,
    payload:valid?{acceptedIds,rejectedIds,...(rejectedIds.length?{rejectionCode:reason}:{})}:null};
}
