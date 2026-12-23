import type { NextFunction, Request, Response } from 'express';

/** JSON/API and protected downloads must not be cached, framed or MIME-sniffed. */
export function securityHeaders(_request:Request,response:Response,next:NextFunction):void{
  response.setHeader('Cache-Control','private, no-store, max-age=0');
  response.setHeader('X-Content-Type-Options','nosniff');
  response.setHeader('X-Frame-Options','DENY');
  response.setHeader('Referrer-Policy','no-referrer');
  response.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  response.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; sandbox");
  if(process.env.NODE_ENV==='production')response.setHeader('Strict-Transport-Security','max-age=31536000');
  next();
}
