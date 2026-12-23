import { describe,it,expect,vi } from 'vitest';
import { securityHeaders } from './security-headers';
import type { Request,Response } from 'express';

describe('API security response headers',()=>{
 it('applies private no-store, frame denial, MIME protection and CSP before the handler',()=>{
  const headers=new Map<string,string>();
  const response={setHeader:(key:string,value:string)=>headers.set(key,value)} as unknown as Response;
  const next=vi.fn();
  securityHeaders({} as Request,response,next);
  expect(headers.get('Cache-Control')).toContain('no-store');
  expect(headers.get('X-Frame-Options')).toBe('DENY');
  expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(headers.get('Content-Security-Policy')).toContain("default-src 'none'");
  expect(next).toHaveBeenCalledOnce();
 });
});
