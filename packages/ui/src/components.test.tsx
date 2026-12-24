import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button } from './button';
import { TextField } from './text-field';
import { SiteShell } from './site-shell';
import { Notice } from './notice';
import { BrandedLoading } from './branded-loading';
import { PageIntro } from './page-intro';

describe('accessible Fisher UI primitives', () => {
  it('defaults buttons to non-submitting type', () => {
    const html = renderToStaticMarkup(createElement(Button, { children: 'Continue' }));
    expect(html).toContain('type="button"');
    expect(html).toContain('Continue');
  });
  it('connects input labels, descriptions and error state', () => {
    const html = renderToStaticMarkup(createElement(TextField, {
      id: 'email', label: 'Email', error: 'Enter a valid email address'
    }));
    expect(html).toContain('for="email"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="email-description"');
  });
  it('offers a keyboard skip target and labeled navigation', () => {
    const html = renderToStaticMarkup(createElement(SiteShell, {
      navigation: [{ href: '#services', label: 'Services' }],
      children: createElement('p', null, 'Content')
    }));
    expect(html).toContain('href="#main-content"');
    expect(html).toContain('id="main-content"');
    expect(html).toContain('aria-label="Main navigation"');
    expect(html).toContain('Fisher Clinical Care home');
    expect(html).toContain('Clinical Care');
  });
  it('keeps the glass navigation available without JavaScript and preserves every action', () => {
    const props = {
      navigationVariant: 'glass' as const,
      navigation: [{ href: '#services', label: 'Services' }, { href: '/tests', label: 'Tests' }],
      primaryAction: { href: '/book', label: 'Plan a collection' },
      secondaryAction: { href: '/sign-in', label: 'Sign in' },
      children: createElement('p', null, 'Content')
    };
    const html = renderToStaticMarkup(createElement(SiteShell, props));
    expect(html).toContain('fisher-header--glass');
    expect(html).toContain('<details class="fisher-mobile-navigation"');
    expect(html).toContain('<summary');
    expect(html).not.toContain('<details open');
    for (const href of ['#services', '/tests', '/book', '/sign-in']) {
      expect(html.split('href="' + href + '"')).toHaveLength(3);
    }
    const staff = renderToStaticMarkup(createElement(SiteShell, {...props, navigationVariant:'standard'}));
    expect(staff).not.toContain('fisher-mobile-navigation');
    expect(staff).not.toContain('fisher-header--glass');
  });
  it('renders an accessible shared branded route loading state',()=>{
    const html=renderToStaticMarkup(createElement(BrandedLoading,{label:'Preparing your workspace'}));
    expect(html).toContain('role="status"');
    expect(html).toContain('Clinical Care');
    expect(html).toContain('fisher-brand-heartbeat');
    expect(html).toContain('Preparing your workspace');
  });
  it('uses the precise branded drawable paths without changing the default loader',()=>{
    const html=renderToStaticMarkup(createElement(BrandedLoading,{variant:'drawing'}));
    expect(html).toContain('fisher-loader--drawing');
    expect(html).toContain('fisher-brand-teal');
    expect(html).toContain('fisher-brand-dot');
    expect(html).toContain('fisher-brand-heartbeat');
    expect(html.match(/pathLength="1"/g)).toHaveLength(3);
    expect(renderToStaticMarkup(createElement(BrandedLoading,{}))).not.toContain('fisher-loader--drawing');
  });
  it('renders a single page heading, readable introduction and existing action', () => {
    const html=renderToStaticMarkup(createElement(PageIntro,{eyebrow:'Collection operations',title:'Dispatch workbench',description:'Review verified assignments',actions:createElement('a',{href:'/dispatch'},'Open dispatch')}));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('Dispatch workbench');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('href="/dispatch"');
  });
  it('announces the service pilot notice', () => {
    const html = renderToStaticMarkup(createElement(Notice, {
      title: 'Pilot preparation', children: 'Not yet taking bookings.'
    }));
    expect(html).toContain('role="status"');
  });
});
