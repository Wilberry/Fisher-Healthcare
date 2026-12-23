import '@fisher/ui/styles.css';
import { StaffSessionBoundary } from '../components/staff-session-boundary';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Fisher Operations' };
export default function Layout({children}:{children:React.ReactNode}) { return <html lang="en"><body><StaffSessionBoundary>{children}</StaffSessionBoundary></body></html>; }
