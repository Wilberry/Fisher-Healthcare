'use client';

import { ConnectionScreen } from '../components/connection-screen';

/** Route-render failures are not assumed to be network failures. */
export default function ErrorPage({reset}:{error:Error & {digest?:string};reset:()=>void}){
  return <main className="fisher-connection-main"><ConnectionScreen kind="unexpected" onRetry={reset}/></main>;
}
