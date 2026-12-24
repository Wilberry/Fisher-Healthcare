const assert=require('node:assert/strict'),{chromium}=require('playwright');
const origin=process.env.TEST_ORIGIN||'http://localhost:33005';
if(!['localhost','127.0.0.1'].includes(new URL(origin).hostname))throw new Error('Local Patient Web only');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.FISHER_CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [320,390,768,1024,1440]){
   const page=await browser.newPage({viewport:{width,height:800},hasTouch:width<=768,isMobile:width<=768});
   await page.goto(origin+'/',{waitUntil:'networkidle'});
   const footer=page.locator('.fisher-patient-footer'),mark=footer.locator('.fisher-footer-draw'),path=mark.locator('.fisher-brand-teal');
   await footer.waitFor();
   assert.ok((await footer.evaluate(el=>getComputedStyle(el).backgroundImage)).includes("radial-gradient"),"premium footer surface not overridden by shared styles");
   assert.equal(await mark.getAttribute('data-drawing'),null);
   await mark.scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>document.querySelector('.fisher-footer-draw')?.getAttribute('data-drawing')==='true');
   const animation=await path.evaluate(el=>({name:getComputedStyle(el).animationName,fill:Number(getComputedStyle(el).fillOpacity),duration:getComputedStyle(el).animationDuration}));
   assert.equal(animation.name,'fisher-footer-logo-draw');assert.equal(animation.duration,'2.75s');
   assert.ok(animation.fill<1,'drawing starts with outline');
   await page.waitForTimeout(3200);
   assert.equal(await path.evaluate(el=>getComputedStyle(el).fillOpacity),'1');
   assert.equal(await path.evaluate(el=>getComputedStyle(el).strokeOpacity),'0');
   const bounds=await footer.evaluate(el=>({right:el.getBoundingClientRect().right,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,groups:[...el.querySelectorAll('.fisher-footer-group')].map(a=>a.getBoundingClientRect().right)}));
   assert.ok(bounds.scroll<=bounds.width+1);assert.ok(bounds.groups.every(right=>right<=bounds.width+1));
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForFunction(()=>!document.querySelector('.fisher-footer-draw')?.hasAttribute('data-drawing'));
   await mark.scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>document.querySelector('.fisher-footer-draw')?.hasAttribute('data-drawing'));
   if(width===390||width===1440){await page.waitForTimeout(3200);await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await page.screenshot({path:'/tmp/fisher-footer-'+width+'.png'});}
   await footer.getByRole('link',{name:'Tests & pricing'}).click();await page.waitForURL('**/tests');
   const next=page.locator('.fisher-patient-footer');await next.waitFor();
   assert.ok(await next.getByRole('link',{name:'Customer care'}).isVisible());
   assert.ok(await next.evaluate(el=>el.getBoundingClientRect().bottom+window.scrollY>=window.innerHeight-1),'footer fills short page');
   await page.goto(origin+'/sign-in',{waitUntil:'networkidle'});await page.waitForTimeout(650);
   const tab=page.getByRole('navigation',{name:'Account access'}).getByRole('link',{name:'Create account'});
   const b=await tab.boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();
   const pressed=await tab.evaluate(el=>({transform:getComputedStyle(el).transform,background:getComputedStyle(el).backgroundColor,shadow:getComputedStyle(el).boxShadow,tap:getComputedStyle(el).webkitTapHighlightColor}));
   assert.equal(pressed.transform,'none');assert.equal(pressed.background,'rgba(0, 0, 0, 0)');assert.equal(pressed.shadow,'none');assert.equal(pressed.tap,'rgba(0, 0, 0, 0)');
   await page.mouse.up();await page.waitForURL('**/register');await page.close();
   console.log(width,'draw/replay, footer route and layout, no press effect passed');
  }
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:800}});
  await page.goto(origin+'/',{waitUntil:'networkidle'});const mark=page.locator('.fisher-footer-draw');await mark.scrollIntoViewIfNeeded();await page.waitForTimeout(250);
  assert.equal(await mark.getAttribute('data-drawing'),null);assert.equal(await mark.locator('path').first().evaluate(el=>getComputedStyle(el).fillOpacity),'1');
  const nojs=await browser.newPage({javaScriptEnabled:false});
  await nojs.goto(origin+'/',{waitUntil:'networkidle'});assert.equal(await nojs.locator('.fisher-footer-draw path').count(),3);
  console.log('reduced motion and JS-free static fallback passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
