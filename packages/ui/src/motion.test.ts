import { describe, expect, it } from 'vitest';
import { navigationTarget, sourceInset, validOrigin } from './motion';
const base = 'https://fisher.test/book';
const origin = { left: .25, top: .5, right: .5, bottom: .6, at: 500 };
describe('non-blocking navigation motion', () => {
  it('accepts internal new pages, but never hashes, query-only filters, auth, downloads across origins', () => {
    expect(navigationTarget('/tests', base)?.pathname).toBe('/tests');
    for (const url of ['#details', '?tier=premium', '/auth/login', '/api/results', '/signed-out', 'https://different.test/tests', 'mailto:hello@example.test']) expect(navigationTarget(url, base)).toBeNull();
  });
  it('only restores fresh normalized geometry and rejects corrupt or expired values', () => {
    expect(validOrigin(origin, 600)).toBe(true);
    for (const value of [null, {}, {...origin, top: -1}, {...origin, right: 2}, {...origin, at: 601}, {...origin, bottom: NaN}]) expect(validOrigin(value, 600)).toBe(false);
    expect(validOrigin(origin, 13000)).toBe(false);
  });
  it('clips the entering main to the activated button rectangle', () => {
    expect(sourceInset(origin, {left:0, top:100, width:800, height:900},800,1000)).toBe('inset(400px 400px 400px 200px round 22px)');
    expect(sourceInset({...origin,top:0,bottom:.05}, {left:0,top:100,width:800,height:900},800,1000)).toBe('inset(0px 400px 898px 200px round 22px)');
  });
});
