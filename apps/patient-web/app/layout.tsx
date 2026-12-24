import type { Metadata } from 'next';
import '@fisher/ui/styles.css';
import { MotionEnhancer } from '@fisher/ui/motion-enhancer';
import './styles.css';
import { PatientSessionBoundary } from '../components/patient-session-boundary';
import { ConnectionBoundary } from '../components/connection-boundary';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Fisher Clinical Care', description: 'Sample collection, without the hospital wait.' };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body className="fisher-patient-web"><MotionEnhancer/><PatientSessionBoundary><ConnectionBoundary>{children}</ConnectionBoundary></PatientSessionBoundary></body></html>; }
