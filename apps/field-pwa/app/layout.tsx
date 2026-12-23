import '@fisher/ui/styles.css';
import { MotionEnhancer } from '@fisher/ui/motion-enhancer';
import type { Metadata } from 'next';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Fisher Clinical Care | Field' };
import { StaffSessionBoundary } from '../components/staff-session-boundary';
export default function Layout({children}:{children:React.ReactNode}) { return <html lang="en"><body><MotionEnhancer/><StaffSessionBoundary>{children}</StaffSessionBoundary></body></html>; }
