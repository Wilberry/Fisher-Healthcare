'use client';
export function PrintReceipt(){return <button type="button" className="fisher-button fisher-button--primary fisher-receipt-print" onClick={()=>window.print()}>Print or save receipt</button>}
