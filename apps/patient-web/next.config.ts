import type { NextConfig } from 'next';
import { browserHeaders } from '@fisher/auth';
const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@fisher/ui','@fisher/auth'],
  poweredByHeader: false,
  async headers() {
    const headers=browserHeaders(false,process.env.NODE_ENV==='production');
    const privateHeaders=[{key:'Cache-Control',value:'private, no-store, max-age=0'}];
    return [
      {source:'/:path*',headers},
      {source:'/api/:path*',headers:privateHeaders},
      {source:'/auth/:path*',headers:privateHeaders}
    ];
  }
};
export default config;
