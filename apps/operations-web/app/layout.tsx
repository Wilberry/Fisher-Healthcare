import '@fisher/ui/styles.css';
import { MotionEnhancer } from '@fisher/ui/motion-enhancer';
import { StaffSessionBoundary } from '../components/staff-session-boundary';
import type { Metadata } from 'next';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Fisher Clinical Care | Operations' };
export default function Layout({children}:{children:React.ReactNode}) { return <html lang="en"><body><MotionEnhancer/><StaffSessionBoundary>{children}</StaffSessionBoundary></body></html>; }
