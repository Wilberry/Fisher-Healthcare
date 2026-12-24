import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SiteShell } from '../components/patient-site-shell';

describe('Patient Web footer',()=>{
 it('renders a complete accessible directory with real patient routes and brand paths',()=>{
  const html=renderToStaticMarkup(<SiteShell><p>Page</p></SiteShell>);
  const footer=html.slice(html.indexOf('<footer'));
  expect(footer).toContain('fisher-patient-footer');
  expect(footer).toContain('aria-label="Footer navigation"');
  expect(footer).toContain('fisher-footer-draw');
  expect(footer.match(/pathLength="1"/g)).toHaveLength(3);
  for(const href of ['/','/#how-it-works','/#services','/tests','/book','/#safety','/policies/booking','/account','/support','/forgot-password','#main-content']){
   expect(footer).toContain('href="'+href+'"');
  }
  expect(footer).not.toContain('mailto:');
  expect(footer).not.toContain('tel:');
  expect(footer).not.toContain('data-drawing=');
 });
 it('does not replace the staff footer or add patient navigation to it',()=>{
  const html=renderToStaticMarkup(<SiteShell scope="staff"><p>Staff</p></SiteShell>);
  expect(html).not.toContain('fisher-patient-footer');
  expect(html).not.toContain('href="/forgot-password"');
 });
});
