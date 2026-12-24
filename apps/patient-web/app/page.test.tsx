import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Home from './page';
describe('patient launch foundation', () => {
  it('does not invite payments or claim online booking is active', () => {
    const html = renderToStaticMarkup(createElement(Home));
    expect(html).not.toContain('not yet accepting bookings');
    expect(html).not.toContain('subject to launch approval');
    expect(html).toContain('How Fisher Clinical Care works');
    expect(html).toContain('aria-labelledby="hero-title"');
    expect(html).not.toContain('href="/checkout"');
  });
});
