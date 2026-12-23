import { describe, expect, it } from 'vitest';
import { formatLagosWindow, parseQuote, parseSlots, requestMessage } from './planner-model';
import { scalarQuery, uuidQuery } from '../../lib/public-api';

describe('booking planner response and selection safeguards',()=>{
 it('rejects malformed windows and preserves both Lagos endpoints across midnight',()=>{
  expect(()=>parseSlots({data:[{id:'a',startsAt:'invalid',endsAt:'invalid',remaining:1}]})).toThrow();
  expect(()=>parseSlots({data:[{id:'a',startsAt:'2027-01-01T22:30:00Z',endsAt:'2027-01-01T23:30:00Z',remaining:0}]})).toThrow();
  const [slot]=parseSlots({data:[{id:'a',startsAt:'2027-01-01T22:30:00Z',endsAt:'2027-01-01T23:30:00Z',remaining:1}]});
  const label=formatLagosWindow(slot!);
  expect(label.day).toContain('Jan');
  expect(label.day).toContain('–');
  expect(label.time).toContain('Lagos time');
 });
 it('accepts only a current, reconciled quotation',()=>{
  const q={quoteId:'q',expiresAt:new Date(Date.now()+60000).toISOString(),items:[{testId:'t',name:'Test',priceKobo:25000}],
   testsTotalKobo:25000,logisticsFeeKobo:10000,totalKobo:35000,currency:'NGN'};
  expect(parseQuote(q).totalKobo).toBe(35000);
  expect(()=>parseQuote({...q,totalKobo:10})).toThrow();
  expect(()=>parseQuote({...q,items:[{...q.items[0],priceKobo:20}]})).toThrow();
  expect(()=>parseQuote({...q,expiresAt:new Date(Date.now()-1000).toISOString()})).toThrow();
 });
 it('makes an unsupported laboratory selection actionable',()=>{
  expect(requestMessage(409,{message:'UNSUPPORTED_LAB_TESTS'})).toContain('another laboratory');
  expect(requestMessage(429,{})).toContain('wait');
 });
 it('rejects duplicate or malformed query identifiers instead of truncating them',()=>{
  const id='00000000-0000-4000-8000-000000000001';
  expect(uuidQuery(id)).toBe(id);
  expect(uuidQuery(id+'extra')).toBe('');
  expect(uuidQuery([id])).toBe('');
  expect(scalarQuery(['x','y'])).toBe('');
 });
});
