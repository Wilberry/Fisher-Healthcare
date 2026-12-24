import Image from 'next/image';
import Link from 'next/link';
import { Card, Notice, StatusPill } from '@fisher/ui';
import { SiteShell } from '../components/patient-site-shell';
import { FloatingHeroCards } from '../components/floating-hero-cards';

type IconName = 'home' | 'calendar' | 'shield' | 'clock' | 'tube' | 'mail' | 'heart' | 'phone' | 'check' | 'users';
function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    home: <><path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-6h6v6"/></>,
    calendar: <><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4"/></>,
    shield: <><path d="M12 3 4 6v6c0 5 3.6 7.5 8 9 4.4-1.5 8-4 8-9V6z"/><path d="m8.5 12 2.4 2.4 4.7-4.8"/></>,
    clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></>,
    tube: <><path d="M9 3h6m-5 0v11l-4 4a2 2 0 0 0 1.4 3.4h9.2A2 2 0 0 0 18 18l-4-4V3M9 16h6"/></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></>,
    heart: <path d="M12 20C8 15 3 13 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1C21 13 16 15 12 20z"/>,
    phone: <path d="M7 3 4 5c-2 4 8 14 12 15l4-3-4-4-2 2c-3-1-5-3-6-6l2-2z"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    users: <><circle cx="10" cy="8" r="3"/><path d="M3 20v-2a7 7 0 0 1 14 0v2M17 5a3 3 0 0 1 0 6m4 9v-2a6 6 0 0 0-3-5"/></>
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const steps: Array<{ icon:IconName; title:string; description:string }> = [
  {icon:'calendar', title:'Choose your collection', description:'Review supported tests and choose a collection window in your service area.'},
  {icon:'tube', title:'We come to you', description:'A qualified professional collects and identifies your specimens for transport to a partner laboratory.'},
  {icon:'mail', title:'Receive your results', description:'Your laboratory validates your result, which is released to your secure patient account.'}
];
const benefits: Array<{ icon:IconName; title:string; text:string }> = [
  {icon:'home', title:'At home or work', text:'Collection where you feel comfortable'},
  {icon:'calendar', title:'Plan ahead', text:'Choose a suitable collection window'},
  {icon:'shield', title:'Handled with care', text:'Track specimens through handoff'}
];
const trust: Array<{ icon:IconName; title:string; description:string }> = [
  {icon:'shield', title:'Professional sample collection', description:'Identity, assignment and specimen checks support a responsible collection process.'},
  {icon:'users', title:'Support for family bookings', description:'Arrange collections for loved ones once the appropriate permissions are verified.'},
  {icon:'clock', title:'Clear arrival windows', description:'Review the available collection window and quotation before confirming.'},
  {icon:'mail', title:'Secure result access', description:'Access authorized released results privately, with approved notification channels.'}
];

export default function Home() {
  return <SiteShell navigation={[
    { href: '#how-it-works', label: 'How it works' },
    { href: '#services', label: 'Our services' },
    { href: '#safety', label: 'Safety' },
    { href: '/tests', label: 'Tests & pricing' },
    { href: '/support', label: 'Customer care' }
  ]} secondaryAction={{href:'/sign-in',label:'Sign in'}} primaryAction={{href:'#booking',label:'Explore collection'}} footerNavigation={[
    {href:'#how-it-works',label:'How it works'},{href:'#safety',label:'Safety'},{href:'/support',label:'Customer care'}
  ]}>
    <section className="fisher-hero" aria-labelledby="hero-title">
      <div className="fisher-container fisher-hero-grid">
        <div className="fisher-hero-copy">
          <p className="fisher-eyebrow fisher-eyebrow-icon"><Icon name="home"/>Home and workplace collection in Lagos</p>
          <h1 id="hero-title">Laboratory tests, <span>without the hospital wait.</span></h1>
          <p className="fisher-lead">Professional sample collection, coordinated laboratory testing and secure access to your results — designed around your schedule.</p>
          <div className="fisher-hero-links">
            <Link className="fisher-button fisher-button--primary" href="/book">Plan a home visit</Link>
            <a className="fisher-button fisher-button--secondary" href="#how-it-works">See how it works</a>
          </div>
          <div className="fisher-hero-values"><span><Icon name="check"/>Patient-centered care</span><span><Icon name="check"/>Clear collection windows</span></div>
          <p className="fisher-launch-note">The Lagos pilot is not yet accepting bookings. Explore the diagnostic and collection options while services are being prepared.</p>
        </div>
        <div className="fisher-hero-visual">
          <div className="fisher-hero-photo">
            <Image src="/images/home-collection.webp" width={880} height={1100} alt="Illustration of a home healthcare visit with an older woman" sizes="(max-width: 800px) 90vw, 44vw" priority/>
          </div>
          <FloatingHeroCards><div className="fisher-hero-float fisher-hero-float--top"><span className="fisher-icon-tile"><Icon name="shield"/></span><div><strong>Care you can trust</strong><small>Patient privacy comes first</small></div></div>
          <div className="fisher-hero-float fisher-hero-float--bottom"><span className="fisher-icon-tile"><Icon name="clock"/></span><div><strong>Your time matters</strong><small>Clear collection windows</small></div></div></FloatingHeroCards>
        </div>
      </div>
    </section>
    <section className="fisher-benefits" aria-label="Collection benefits"><div className="fisher-container fisher-benefit-grid">
      {benefits.map(item=><div key={item.title}><span className="fisher-icon-tile"><Icon name={item.icon}/></span><div><strong>{item.title}</strong><p>{item.text}</p></div></div>)}
    </div></section>

    <section className="fisher-section fisher-how" id="how-it-works">
      <div className="fisher-container">
        <div data-fisher-reveal className="fisher-centered-heading"><p className="fisher-eyebrow">Simple from start to finish</p><h2 className="fisher-section-title">How Fisher Clinical Care will work</h2>
        <p className="fisher-lead">Three clear steps, from choosing a collection to securely accessing laboratory-validated results.</p></div>
        <div data-fisher-reveal className="fisher-grid fisher-steps">
          {steps.map((step,i) => <Card key={step.title} className="fisher-step-card">
            <div className="fisher-step-top"><span className="fisher-icon-tile"><Icon name={step.icon}/></span><span className="fisher-step-number">{String(i+1).padStart(2,'0')}</span></div>
            <h3>{step.title}</h3><p>{step.description}</p>
          </Card>)}
        </div>
        <div className="fisher-centered-action"><Link href="/tests" className="fisher-button fisher-button--secondary">Explore diagnostic tests</Link></div>
      </div>
    </section>

    <section className="fisher-section fisher-services" id="services">
      <div className="fisher-container">
        <div data-fisher-reveal className="fisher-centered-heading"><p className="fisher-eyebrow">Collection options</p>
        <h2 className="fisher-section-title">Care that fits your day</h2>
        <p className="fisher-lead">Collection windows, costs and estimated result times depend on approved test offerings and actual availability.</p></div>
        <div data-fisher-reveal className="fisher-grid fisher-two-col">
          <Card className="fisher-service-card">
            <div className="fisher-service-top"><span className="fisher-icon-tile"><Icon name="calendar"/></span><StatusPill>Scheduled service</StatusPill></div>
            <h3>Regular</h3><p>Plan ahead with an area-based scheduled collection.</p>
            <ul className="fisher-check-list"><li>Choose from available dates</li><li>Clear collection windows</li><li>Regular logistics pricing</li></ul>
            <Link className="fisher-button fisher-button--secondary" href="/book?tier=regular">Explore Regular</Link>
          </Card>
          <Card className="fisher-service-card fisher-service-premium">
            <div className="fisher-service-top"><span className="fisher-icon-tile"><Icon name="clock"/></span><StatusPill tone="positive">Priority service</StatusPill></div>
            <h3>Premium</h3><p>Priority collection when your schedule cannot wait.</p>
            <ul className="fisher-check-list"><li>Priority available windows</li><li>Subject to service coverage and capacity</li><li>Review your quotation before committing</li></ul>
            <Link className="fisher-button fisher-button--primary" href="/book?tier=premium">Explore Premium</Link>
          </Card>
        </div>
      </div>
    </section>

    <section className="fisher-section" id="safety">
      <div className="fisher-container fisher-about" id="about">
        <div data-fisher-reveal className="fisher-trust-visual">
          <Image src="/images/home-comfort.webp" width={880} height={1100} alt="Illustration of an older woman comfortable at home" sizes="(max-width: 800px) 90vw, 40vw"/>
          <span className="fisher-trust-caption"><Icon name="heart"/>Care in a place that feels familiar.</span>
        </div>
        <div>
          <p className="fisher-eyebrow">Made for every generation</p><h2 className="fisher-section-title">Easy to plan.<br/>Gentle and respectful.</h2>
          <p className="fisher-lead">Plan a collection for yourself or an authorized family member. Our approach prioritizes a clear process, professional care and private access to each patient&apos;s results.</p>
          <ul data-fisher-reveal className="fisher-trust-list">{trust.map(t=><li key={t.title}><span className="fisher-icon-tile"><Icon name={t.icon}/></span><div><strong>{t.title}</strong><p>{t.description}</p></div></li>)}</ul>
        </div>
      </div>
    </section>

    <section className="fisher-section fisher-booking-band" id="booking"><div data-fisher-reveal className="fisher-container fisher-booking-entry">
      <div>
        <p className="fisher-eyebrow">Ready when you are</p>
        <h2 className="fisher-section-title">Plan your collection in a few easy steps.</h2>
        <p className="fisher-lead">Explore tests, compare available collection services, and review a quotation. You can explore before signing in.</p>
        <Link href="/support" className="fisher-booking-help"><span className="fisher-icon-tile"><Icon name="phone"/></span><span><strong>Need a little help?</strong><small>Customer care and booking assistance</small></span></Link>
      </div>
      <Card className="fisher-booking-entry-card">
        <p className="fisher-eyebrow">Plan a home visit</p><h3>Start with the tests you need</h3>
        <p>Choose an available laboratory, service area and collection window before reviewing your price.</p>
        <ol className="fisher-booking-mini-steps"><li><span>1</span> Select tests &amp; collection options</li><li><span>2</span> Review your quotation</li><li><span>3</span> Verify patient details &amp; continue</li></ol>
        <Notice title="Online booking is not yet open">Service availability and payments remain subject to launch approval.</Notice>
        <Link className="fisher-button fisher-button--primary fisher-full-width" href="/book">Explore collection options</Link>
        <p className="fisher-account-link">Already have an account? <Link href="/sign-in">Sign in securely</Link></p>
      </Card>
    </div></section>
  </SiteShell>;
}
