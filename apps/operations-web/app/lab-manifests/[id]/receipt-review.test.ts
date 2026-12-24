import {describe,it,expect} from 'vitest';
import {manifestReview} from './receipt-review';
const a={id:'2bcb8a68-099f-4002-85ee-40de95d4102e',status:'in_transit',custodyVersion:3};
const b={id:'3bcb8a68-099f-4002-85ee-40de95d4102e',status:'in_transit',custodyVersion:4};
describe('physical specimen review',()=>{
  it('never implicitly accepts an unchecked specimen',()=>{
    expect(manifestReview([a,b],{},'').payload).toBeNull();
    expect(manifestReview([a,b],{[a.id]:'accept'},'').payload).toBeNull();
  });
  it('requires controlled rejection reasons and preserves disjoint sets',()=>{
    const selected={[a.id]:'accept',[b.id]:'reject'} as const;
    expect(manifestReview([a,b],selected,'').payload).toBeNull();
    expect(manifestReview([a,b],selected,'invented').payload).toBeNull();
    expect(manifestReview([a,b],selected,'label_mismatch').payload).toEqual({
      acceptedIds:[a.id],rejectedIds:[b.id],rejectionCode:'label_mismatch'
    });
    expect(manifestReview([a,b],{[a.id]:'accept',[b.id]:'accept'},'label_mismatch').payload)
      .toEqual({acceptedIds:[a.id,b.id],rejectedIds:[]});
  });
  it('fails closed for empty, changed custody or duplicate member sets',()=>{
    expect(manifestReview([],{},'').payload).toBeNull();
    expect(manifestReview([a,a],{[a.id]:'accept'},'').payload).toBeNull();
    expect(manifestReview([{...a,status:'rejected'}],{[a.id]:'accept'},'').payload).toBeNull();
  });
});
