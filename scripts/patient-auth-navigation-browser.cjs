const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const origin=process.env.TEST_ORIGIN||'http://localhost:33005';
 if(!['localhost','127.0.0.1'].includes(new URL(origin).hostname))throw new Error('Run against the isolated local Patient Web only.');
 const browser=await chromium.launch({executablePath:process.env.FISHER_CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
 const expected=[['/','Home'],['/#how-it-works','How it works'],['/#services','Our services'],['/#safety','Safety'],['/tests','Tests & pricing'],['/support','Customer care']];
 try{
  for(const width of [320,390,768,1024,1101,1440]){
   const page=await browser.newPage({viewport:{width,height:900}});
   const pageErrors=[];page.on('pageerror',err=>pageErrors.push(err.message));
   for(const url of ['/','/sign-in?next=%2Fbook','/register','/forgot-password','/tests','/support','/book','/policies/booking']){
    await page.goto(origin+url,{waitUntil:'networkidle'});
    const header=page.locator('header.fisher-header');
    const mobile=width<=1100;
    if(mobile)await header.locator('summary').click();
    const nav=header.locator(mobile?'.fisher-menu-panel .fisher-nav':'.fisher-header-inner > .fisher-nav');
    const links=await nav.locator('a').evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('href'),n.textContent.trim()]));
    assert.deepEqual(links,expected,url+' menu');
    const action=header.locator(mobile?'.fisher-menu-panel .fisher-header-actions':'.fisher-header-inner > .fisher-header-actions');
    assert.deepEqual(await action.locator('a').evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('href'),n.textContent.trim()])),[['/sign-in','Sign in'],['/book','Explore collection']],url+' actions');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),url+' overflow '+width);
    if(!mobile){
     const groups=await header.locator('.fisher-header-inner').evaluate(el=>{
      const r=q=>{const b=el.querySelector(q).getBoundingClientRect();return {left:b.left,right:b.right};};
      return {brand:r(':scope > .fisher-brand'),nav:r(':scope > .fisher-nav'),actions:r(':scope > .fisher-header-actions')};
     });
     assert.ok(groups.brand.right<=groups.nav.left+2&&groups.nav.right<=groups.actions.left+2,JSON.stringify({width,url,groups}));
    }
    if(mobile){await page.keyboard.press('Escape');assert.equal(await header.locator('details').getAttribute('open'),null);}
    if(url.startsWith('/sign-in')){
      const tabs=page.getByRole('navigation',{name:'Account access'});
      const card=page.locator('.fisher-account-entry-card');
      const right=tabs.getByRole('link',{name:'Create account',exact:true});
      const left=tabs.getByRole('link',{name:'Sign in',exact:true});
      await page.evaluate(()=>{window.switchedWithoutReload='yes';window.oldTabs=document.querySelector('.fisher-account-entry-tabs')});
      let requests=0;const count=r=>{if(r.isNavigationRequest()||r.url().includes('_rsc='))requests++;};page.on('request',count);
      const transform=()=>tabs.evaluate(el=>{const style=getComputedStyle(el,'::before');return style.left+' / '+style.right;});
      const before=await transform();
      await right.focus();await page.keyboard.press('Enter');
      await page.getByRole('heading',{name:'Create your Fisher account'}).waitFor();
      assert.equal(await right.getAttribute('aria-current'),'page');assert.ok(page.url().endsWith('/register?next=%2Fbook'));
      await page.waitForTimeout(170); const midway=await transform();
      await page.waitForTimeout(400);const end=await transform();
      assert.notEqual(midway,before);assert.notEqual(midway,end);assert.notEqual(end,before);
      assert.ok(await page.evaluate(()=>window.switchedWithoutReload==='yes'&&window.oldTabs===document.querySelector('.fisher-account-entry-tabs')));
      assert.ok(await card.getByLabel('First name',{exact:true}).count());
      assert.ok(await card.getByLabel('Email address').isDisabled());
      assert.equal(await card.locator('form').count(),0);
      await page.goBack();await page.getByRole('heading',{name:'Sign in to your Fisher account'}).waitFor();
      assert.ok(page.url().endsWith('/sign-in?next=%2Fbook'));assert.equal(await left.getAttribute('aria-current'),'page');
      await page.goForward();await page.getByRole('heading',{name:'Create your Fisher account'}).waitFor();
      await card.locator('.fisher-account-entry-switch').getByRole('link',{name:'Sign in',exact:true}).click();
      await page.getByRole('heading',{name:'Sign in to your Fisher account'}).waitFor();
      assert.equal(requests,0,'no navigation or React server request during switch');page.off('request',count);
      await page.waitForTimeout(500);
      if(width===390&&process.env.FISHER_AUTH_QA_SCREENSHOT)await page.screenshot({path:process.env.FISHER_AUTH_QA_SCREENSHOT,fullPage:true});
      assert.equal(pageErrors.length,0,pageErrors.join(' '));
    }
   }
   await page.close();console.log(width,'consistent 8-route nav; fluid switch, browser history, keyboard and disabled forms passed');
  }
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}});
  await page.goto(origin+'/register',{waitUntil:'networkidle'});const tabs=page.getByRole('navigation',{name:'Account access'});
  await tabs.getByRole('link',{name:'Sign in',exact:true}).click();await page.getByRole('heading',{name:'Sign in to your Fisher account'}).waitFor();
  assert.equal(await tabs.evaluate(el=>getComputedStyle(el,'::before').transitionDuration),'0s');
  assert.equal(await page.locator('.fisher-auth-switch-content').evaluate(el=>getComputedStyle(el).animationName),'none');
  console.log('Reduced motion passes.');
  await page.locator('header summary').click();
  await page.locator('header .fisher-menu-panel').getByRole('link',{name:'Home',exact:true}).click();
  await page.waitForURL(origin+'/');
  assert.ok(await page.getByRole('heading',{name:/Laboratory tests/}).isVisible());
  console.log('Home opens the homepage from the auth menu.');
  await page.goto(origin+'/sign-in',{waitUntil:'networkidle'});
  await page.locator('header summary').click();
  await page.locator('header .fisher-menu-panel').getByRole('link',{name:'Our services',exact:true}).click();
  await page.waitForURL(origin+'/#services');
  assert.ok(await page.locator('#services').isVisible());
  assert.equal(await page.locator('header details').getAttribute('open'),null);
  await page.locator('header summary').click();
  await page.locator('header .fisher-menu-panel').getByRole('link',{name:'Explore collection',exact:true}).click();
  await page.waitForURL(origin+'/book');
  await page.getByRole('heading',{name:'Plan your diagnostic collection'}).waitFor();
  console.log('Cross-page homepage section and collection action work.');
  const plain=await browser.newPage({javaScriptEnabled:false});
  await plain.goto(origin+'/sign-in?next=%2Fbook',{waitUntil:'networkidle'});await plain.locator('nav[aria-label="Account access"] a[href^="/register"]').click();
  await plain.getByRole('heading',{name:'Create your Fisher account'}).waitFor();assert.ok(plain.url().endsWith('/register?next=%2Fbook'));
  console.log('Direct route / JS-disabled fallback passes.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
