import '@fisher/ui/styles.css';
import { StaffSessionBoundary } from '../components/staff-session-boundary';
export default function Layout({children}:{children:React.ReactNode}) { return <html lang="en"><body><StaffSessionBoundary>{children}</StaffSessionBoundary></body></html>; }
