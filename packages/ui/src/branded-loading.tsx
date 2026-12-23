import { BrandMark } from './brand-mark';

export function BrandedLoading({label='Preparing your page'}:{label?:string}){
  return <div className="fisher-branded-loading" role="status" aria-live="polite">
    <div className="fisher-loader-orbit" aria-hidden="true"><div className="fisher-loader-emblem"><BrandMark/></div></div>
    <div className="fisher-loader-wordmark"><strong>Fisher</strong><span>Clinical Care</span></div>
    <p>{label}<span className="fisher-loader-dots" aria-hidden="true"><i/><i/><i/></span></p>
  </div>;
}
