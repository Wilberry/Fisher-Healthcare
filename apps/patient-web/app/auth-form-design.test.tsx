import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {AuthFormDesign} from '../components/auth-form-design';
import {AccountEntry} from '../components/account-entry';

describe('auth presentation without credential transport',()=>{
 it('renders labeled login controls, recovery and both social choices, initially disabled',()=>{
  const html=renderToStaticMarkup(<AuthFormDesign mode="login" next="/book"/>);
  expect(html).toContain('Email address');
  expect(html).toContain('type="password"');
  expect(html).toContain('Remember me');
  expect(html).toContain('/forgot-password?next=%2Fbook');
  expect(html).toContain('Continue with Google');
  expect(html).toContain('Continue with Apple');
  expect(html.indexOf('fisher-auth-primary')).toBeLessThan(html.indexOf('Continue with Google'));
  expect(html.indexOf('fisher-auth-primary')).toBeLessThan(html.indexOf('Continue with Apple'));
  expect(html).toContain('/auth/google-g.png');
  expect(html).toContain('/auth/apple-mark.png');
  for(const input of html.match(/<input[^>]*>/g)??[]){expect(input).toContain('disabled=""');expect(input).not.toMatch(/\sname=/);}
  expect(html).not.toContain('<form');
  expect(html).not.toContain('type="submit"');
 });
 it('renders registration fields and consent but sends no submission or registration request',()=>{
  const html=renderToStaticMarkup(<AuthFormDesign mode="register" next="/account"/>);
  for(const label of ['First name','Last name','Email address','Password','Confirm password','Terms of Service and Privacy Notice','Continue with Google','Continue with Apple'])expect(html).toContain(label);
  expect(html.match(/type="password"/g)).toHaveLength(2);
  expect(html.indexOf('fisher-auth-primary')).toBeLessThan(html.indexOf('Continue with Google'));
  expect(html.indexOf('fisher-auth-primary')).toBeLessThan(html.indexOf('Continue with Apple'));
  expect(html).not.toContain('<form');
  expect(html).not.toContain('type="submit"');
  expect(html).not.toContain('href="/auth/login');
 });
 it('only supports local design interaction when explicitly given preview, never real submission',()=>{
  const html=renderToStaticMarkup(<AuthFormDesign mode="register" next="/account" preview/>);
  expect(html).toContain('aria-label="Show password"');
  expect(html).toContain('aria-label="Show confirm password"');
  for(const input of html.match(/<input[^>]*>/g)??[])expect(input).not.toMatch(/\sname=/);
  expect(html).not.toContain('<form');
  expect(html).not.toContain('type="submit"');
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Create account/);
 });
 it('renders the active Better Auth form with explicit POST, social options below and disabled unconfigured providers',()=>{
  for(const mode of ['login','register'] as const){
   const html=renderToStaticMarkup(<AuthFormDesign mode={mode} next="/account" better={{registration:true,google:false,apple:false,termsUrl:'/terms',privacyUrl:'/privacy'}}/>);
   expect(html).toContain('method="post"');
   expect(html).toContain('name="password"');
   expect(html).toContain(mode==='login'?'/api/auth/sign-in/email':'/api/auth/sign-up/email');
   expect(html.indexOf('fisher-auth-primary')).toBeLessThan(html.indexOf('Continue with Google'));
   expect(html.indexOf('fisher-auth-primary')).toBeLessThan(html.indexOf('Continue with Apple'));
   expect(html).toMatch(/<button[^>]*fisher-auth-social--google[^>]*disabled/);
   if(mode==='register'){expect(html).toContain('href="/terms"');expect(html).toContain('href="/privacy"');}
  }
 });
 it('renders simple QA email signup and sign-in without fake legal consent or verification actions',()=>{
  for(const mode of ['login','register'] as const){
   const html=renderToStaticMarkup(<AuthFormDesign mode={mode} next="/account" better={{registration:true,google:false,apple:false,termsUrl:'',privacyUrl:'',qaDirect:true}}/>);
   expect(html).toContain('method="post"');
   expect(html).toContain('name="email"');expect(html).toContain('name="password"');
   expect(html).toContain('you@example.test');
   expect(html).not.toContain('name="acceptTerms"');
   expect(html).not.toContain('Resend verification email');
   expect(html).not.toContain('Continue with Google');
  }
 });
 it('renders recovery with email only and an honest disabled request action',()=>{
  const html=renderToStaticMarkup(<AccountEntry mode="recover" next="/account" signedIn={false} enabled={false}/>);
  expect(html).toContain('Reset your password');
  expect(html).toContain('Password recovery is not available yet');
  expect(html).toContain('Email address');
  expect(html).toContain('Send reset link');
  expect(html).toContain('Back to sign in');
  expect(html).not.toContain('type="password"');
  expect(html).not.toContain('Continue with Google');
 });
});
