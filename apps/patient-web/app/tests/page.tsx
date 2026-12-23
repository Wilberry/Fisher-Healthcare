import Link from 'next/link';
import { Card, Notice, SiteShell } from '@fisher/ui';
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
   <p className="fisher-eyebrow">Diagnostic test discovery</p>
   <h1 className="fisher-section-title">Explore supported tests</h1>
   <p className="fisher-lead">Only laboratory-approved, currently enabled offerings appear here. Preparation instructions and timings must be confirmed before collection.</p>
   <form action="/tests" method="get" className="fisher-search">
    <label htmlFor="test-search">Search by test name or code</label>
    <div className="fisher-search-controls">
     <input id="test-search" name="search" maxLength={100} defaultValue={search} placeholder="Search diagnostic tests"/>
     <button type="submit" className="fisher-button fisher-button--primary">Search</button>
    </div>
   </form>
   {!catalogue.available?<Notice title="Catalogue temporarily unavailable">We could not load the test catalogue. Please try again shortly. <Link href="/tests">Retry</Link>.</Notice>:
    items.length===0?<Notice title={search?'No matching tests':'No active offerings available'}>{search?<>Try another test name or code, or <Link href="/tests">clear your search</Link>.</>:'Only approved tests will appear when the catalogue is available.'}</Notice>:
    <div className="fisher-grid fisher-collection-grid">{items.map(item=><Card key={item.id}>
     <p className="fisher-eyebrow">{item.code}</p><h2>{item.name}</h2>
     <p>Specimen: {item.specimen_type}</p>
     <p><strong>From {naira(item.starting_from_kobo)}</strong> · Laboratory fees vary</p>
     <Link className="fisher-button fisher-button--secondary" href={'/tests/'+item.id}>View offering</Link>
    </Card>)}</div>}
  </div></section>
 </SiteShell>;
}
