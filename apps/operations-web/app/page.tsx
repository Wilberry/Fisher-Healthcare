import Link from 'next/link';
import { Card, Notice, SiteShell } from '@fisher/ui';

const workspaces = [
  {title:'Dispatch', description:'Review eligible collection orders, assign staff and manage capacity.', href:'/dispatch', label:'Open dispatch'},
  {title:'Specimen exceptions', description:'Investigate incidents that need resolution before the next handoff.', href:'/exceptions', label:'Review exceptions'},
  {title:'Laboratory manifests', description:'Prepare and acknowledge specimen handoffs with custody checks.', href:'/lab-manifests', label:'Open manifests'},
  {title:'Laboratory access', description:'Review and manage authorized laboratory staff access.', href:'/lab-access', label:'Manage access'},
  {title:'Laboratory results', description:'Review results intake and controlled release workflows.', href:'/results', label:'Open results review'},
  {title:'Finance and settlements', description:'Review payment reconciliation, partner payables and refund requests.', href:'/finance', label:'Open finance'},
  {title:'Pilot readiness', description:'Review operational readiness evidence and release alerts.', href:'/pilot-readiness', label:'Review readiness'}
] as const;

export default function Operations() {
  return <SiteShell subtitle="Operations platform" navigation={[
    {href:'/dispatch',label:'Dispatch'},{href:'/lab-manifests',label:'Laboratory'},{href:'/results',label:'Results'},{href:'/finance',label:'Finance'}
  ]} primaryAction={{href:'/dispatch',label:'Open workspace'}}>
    <section className="fisher-workspace-hero"><div className="fisher-container fisher-workspace-intro">
      <div><p className="fisher-eyebrow">Fisher Clinical Care · Staff workspace</p><h1 className="fisher-section-title">Healthcare operations, connected.</h1>
      <p className="fisher-lead">Navigate collection dispatch, specimen custody, laboratory coordination and financial oversight in one workspace.</p>
      <Link href="/dispatch" className="fisher-button fisher-button--primary">Go to dispatch</Link></div>
      <Card className="fisher-workspace-shield"><span className="fisher-eyebrow">Confidential by design</span><h2>Access governance</h2><p>Every protected workstream requires a current staff session and server-side authorization. No patient data or financial metrics appear here.</p>
      <Notice title="Operational access is not active for live care">This workspace is restricted to approved controlled testing.</Notice></Card>
    </div></section>
    <section className="fisher-section" id="capabilities"><div className="fisher-container">
      <p className="fisher-eyebrow">Workstreams</p><h2 className="fisher-section-title">Choose your workspace</h2>
      <p className="fisher-lead">The server checks your current permissions before displaying records or allowing actions.</p>
      <div data-fisher-reveal className="fisher-grid fisher-workspace-grid">{workspaces.map(({title,description,href,label})=><Card key={href}>
        <h3>{title}</h3><p>{description}</p><Link className="fisher-button fisher-button--secondary" href={href}>{label}</Link>
      </Card>)}</div>
    </div></section>
  </SiteShell>;
}
