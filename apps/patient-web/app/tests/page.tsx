import Link from 'next/link';
import { Card, Notice, PageIntro } from '@fisher/ui';
import { SiteShell } from '../../components/patient-site-shell';
import { ConnectionScreen } from '../../components/connection-screen';
import { naira, scalarQuery, testCatalogue } from '../../lib/public-api';
export const dynamic='force-dynamic';
export default async function TestsPage({searchParams}:{searchParams:Promise<{search?:string|string[]}>}){
 const search=scalarQuery((await searchParams).search);
 const catalogue=await testCatalogue(search);
 const items=catalogue.items;
 return <SiteShell subtitle="Available diagnostic tests" navigation={[
  {href:'/',label:'Home'},{href:'/book',label:'Plan a booking'},{href:'/account',label:'My account'}
 ]}>
  <section className="fisher-section"><div className="fisher-container">
   <PageIntro eyebrow="Diagnostic test discovery" title="Explore supported tests"
     description="Only laboratory-approved, currently enabled offerings appear here. Preparation instructions and timings must be confirmed before collection."
     actions={<Link className="fisher-button fisher-button--primary" href="/book">Plan a booking</Link>}/>
   <form action="/tests" method="get" className="fisher-search">
    <label htmlFor="test-search">Search by test name or code</label>
    <div className="fisher-search-controls">
     <input id="test-search" name="search" maxLength={100} defaultValue={search} placeholder="Search diagnostic tests"/>
     <button type="submit" className="fisher-button fisher-button--primary">Search</button>
    </div>
    {search&&<Link className="fisher-search-clear" href="/tests">Clear search</Link>}
   </form>
   {!catalogue.available?<ConnectionScreen compact kind="service" title="Catalogue temporarily unavailable" description="We could not load the test catalogue. Please try again shortly." retryHref={search?'/tests?search='+encodeURIComponent(search):'/tests'}/>:
    items.length===0?<Notice title={search?'No matching tests':'No active offerings available'}>{search?<>Try another test name or code, or <Link href="/tests">clear your search</Link>.</>:'Only approved tests will appear when the catalogue is available.'}</Notice>:
    <div className="fisher-grid fisher-collection-grid">{items.map(item=><Card key={item.id} className="fisher-catalog-card">
     <div className="fisher-catalog-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3h8M9 3v6l-4 8a3 3 0 0 0 2.7 4h8.6a3 3 0 0 0 2.7-4l-4-8V3M7 15h10"/><path d="M11 12h2"/></svg></div>
     <p className="fisher-eyebrow">{item.code}</p><h2>{item.name}</h2>
     <p>Specimen: {item.specimen_type}</p>
     <div className="fisher-catalog-price"><strong>From {naira(item.starting_from_kobo)}</strong><small>Laboratory fees vary</small></div>
     <Link className="fisher-button fisher-button--secondary" href={'/tests/'+item.id}>View offering</Link>
    </Card>)}</div>}
  </div></section>
 </SiteShell>;
}
