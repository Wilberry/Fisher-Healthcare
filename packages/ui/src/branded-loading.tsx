import { BrandMark } from './brand-mark';

export function BrandedLoading({label='Preparing your page',variant='orbit'}:{label?:string;variant?:'orbit'|'drawing'}){
  return <div className={variant==='drawing'?'fisher-branded-loading fisher-loader--drawing':'fisher-branded-loading'} role="status" aria-live="polite">
    <div className="fisher-loader-orbit" aria-hidden="true"><div className="fisher-loader-emblem"><BrandMark/></div></div>
    <div className="fisher-loader-wordmark"><strong>Fisher</strong><span>Clinical Care</span></div>
    <p>{label}<span className="fisher-loader-dots" aria-hidden="true"><i/><i/><i/></span></p>
  </div>;
}
