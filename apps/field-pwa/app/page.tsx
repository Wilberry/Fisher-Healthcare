import Link from 'next/link';
import { Card, Notice, SiteShell } from '@fisher/ui';

export default function Field() {
  return <SiteShell subtitle="Field operations" navigation={[{href:'/visits',label:'Assigned visits'},{href:'/handoffs',label:'Handoffs'}]} primaryAction={{href:'/visits',label:'Open visits'}}>
    <section className="fisher-workspace-hero"><div className="fisher-container fisher-workspace-intro">
      <div><p className="fisher-eyebrow">Fisher Clinical Care · Field team</p><h1 className="fisher-section-title">Care on the move.</h1>
      <p className="fisher-lead">A mobile-first workspace for assigned collections, specimen checks and secure handoffs.</p>
      <div className="fisher-workspace-actions"><Link href="/visits" className="fisher-button fisher-button--primary">View assigned visits</Link><Link href="/handoffs" className="fisher-button fisher-button--secondary">Review handoffs</Link></div></div>
      <Card className="fisher-workspace-shield"><p className="fisher-eyebrow">Secure field access</p><h2>Ready for your next assignment</h2><p>Sign in with your assigned staff account to access only the work authorized for you.</p><Notice title="Field operations have not been activated for live care">Clinical workflows remain restricted to approved controlled testing.</Notice></Card>
    </div></section>
    <section className="fisher-section"><div className="fisher-container"><p className="fisher-eyebrow">Your workspaces</p><h2 className="fisher-section-title">Collection and custody</h2>
      <div data-fisher-reveal className="fisher-grid fisher-workspace-grid">
        <Card><h3>Assigned visits</h3><p>Review scheduled tasks and follow the collection checklist.</p><Link className="fisher-button fisher-button--secondary" href="/visits">View visits</Link></Card>
        <Card><h3>Specimen checks</h3><p>Confirm specimen identifiers and report incidents within an authorized visit.</p><Link className="fisher-button fisher-button--secondary" href="/visits">Open collection workflow</Link></Card>
        <Card><h3>Courier handoffs</h3><p>Review transfers requiring authenticated receiving-party acknowledgment.</p><Link className="fisher-button fisher-button--secondary" href="/handoffs">View handoffs</Link></Card>
      </div>
    </div></section>
  </SiteShell>;
}
