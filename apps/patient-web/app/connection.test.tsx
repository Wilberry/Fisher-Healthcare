import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConnectionBoundary } from '../components/connection-boundary';
import { ConnectionScreen } from '../components/connection-screen';
import { GET } from './api/connectivity/route';
import TestsPage from './tests/page';
import BookPage from './book/page';
import ErrorPage from './error';

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});

describe('patient connectivity and recovery',()=>{
  it('returns a bodyless, uncached, anonymous reachability response',async()=>{
    const response=GET();
    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.text()).toBe('');
    expect(response.headers.get('set-cookie')).toBeNull();
  });
  it('initially renders the actual app and does not present an offline error on the server',()=>{
    const html=renderToStaticMarkup(<ConnectionBoundary><main>Existing page</main></ConnectionBoundary>);
    expect(html).toContain('Existing page');
    expect(html).not.toContain('Connection status');
  });
  it('offers an explicit non-submitting retry and does not show clinical content on the offline screen',()=>{
    const view=renderToStaticMarkup(createElement(ConnectionScreen,{kind:'offline',failed:true,onRetry:()=>null}));
    expect(view).toContain('offline');
    expect(view).toContain('type="button"');
    expect(view).toContain('Try again');
    expect(view).toContain('Still unable to connect');
    expect(view).not.toContain('href="/"');
    expect(view).not.toContain('<form');
  });
  it('does not expose exception text or classify every error as offline',()=>{
    const view=renderToStaticMarkup(createElement(ErrorPage,{error:new Error('private internal diagnostic'),reset:()=>null}));
    expect(view).toContain('load this page');
    expect(view).not.toContain('private internal diagnostic');
    expect(view).not.toContain('offline');
  });
  it('distinguishes an unavailable catalogue from an approved empty catalogue, preserving the search retry',async()=>{
    vi.stubEnv('FISHER_API_SERVER_URL','https://api.fisher.test');
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));
    const error=renderToStaticMarkup(await TestsPage({searchParams:Promise.resolve({search:'blood count'})}));
    expect(error).toContain('Catalogue temporarily unavailable');
    expect(error).toContain('/tests?search=blood%20count');
    expect(error).not.toContain('No matching tests');
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({data:[]}),{status:200})));
    const empty=renderToStaticMarkup(await TestsPage({searchParams:Promise.resolve({})}));
    expect(empty).toContain('No active offerings available');
    expect(empty).not.toContain('Catalogue temporarily unavailable');
  });
  it('keeps real booking disabled while offering a collection retry when upstream is unavailable',async()=>{
    vi.stubEnv('FISHER_API_SERVER_URL','https://api.fisher.test');
    vi.stubEnv('NODE_ENV','production');
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));
    const html=renderToStaticMarkup(await BookPage({searchParams:Promise.resolve({tier:'premium'})}));
    expect(html).toContain('Bookings unavailable');
    expect(html).not.toContain('Collection reservations and payments remain disabled.');
    expect(html).toContain('Collection options unavailable');
    expect(html).toContain('/book?tier=premium');
  });
});
