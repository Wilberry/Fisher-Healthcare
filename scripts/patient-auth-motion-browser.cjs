// Frame-level regression for the liquid segmented switch, isolated Patient Web only.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const origin=process.env.TEST_ORIGIN||'http://localhost:33005';
if(!['localhost','127.0.0.1'].includes(new URL(origin).hostname))throw new Error('Run against isolated local Patient Web only.');
async function glide(page,target,interrupt=false){
 return page.evaluate(async({target,interrupt})=>{
  const nav=document.querySelector('.fisher-account-entry-tabs'),panel=document.querySelector('.fisher-auth-switch-panel');
  const buttons=[...nav.querySelectorAll('a')],index=target==='register'?1:0,style=()=>getComputedStyle(nav,'::before');
  function read(t){const a=style(),left=parseFloat(a.left),right=parseFloat(a.right),width=nav.clientWidth-left-right;return {t,left,right,width,center:left+width/2,height:panel.getBoundingClientRect().height};}
  const frames=[read(0)],start=performance.now();
  buttons[index].click();
  let reversed=false,turn;
  await new Promise(resolve=>{
   function tick(now){
    const t=now-start;
    frames.push(read(t));
    if(interrupt&&!reversed&&t>=145){turn=frames.length-1;buttons[1-index].click();reversed=true;}
    if(t<(interrupt?850:620))requestAnimationFrame(tick);else resolve();
   }
   requestAnimationFrame(tick);
  });
  return {frames,turn,track:nav.clientWidth,mode:nav.dataset.mode,overflow:getComputedStyle(panel).overflow};
 },{target,interrupt});
}
function checkSequence(result,direction){
 const f=result.frames,first=f[0],last=f.at(-1),distance=Math.abs(last.center-first.center);
 assert.ok(distance>result.track*.35,'pill reaches other segment');
 assert.ok(Math.abs(last.width-first.width)<1.5,'pill returns to its original width');
 assert.ok(f.length>15,'enough rendered frames');
 assert.equal(result.overflow,'visible','resizing returns to natural overflow');
 let stretch=0;
 for(let i=1;i<f.length;i++){
  const step=f[i],prev=f[i-1],dt=Math.max(step.t-prev.t,1);
  const movement=(step.center-prev.center)*direction;
  assert.ok(movement>=-1.3,'non-monotonic position: '+JSON.stringify({prev,step}));
  assert.ok(movement<=distance*Math.min(1,dt/460*3.2)+4,'single-frame jump');
  stretch=Math.max(stretch,step.width/first.width);
  assert.ok(step.width>=first.width*.90&&step.width<=first.width*1.28,'controlled liquid width');
  const deltaHeight=last.height-first.height;
  if(Math.abs(deltaHeight)>1)assert.ok((step.height-prev.height)*Math.sign(deltaHeight)>=-2,'form height reverses during transition');
 }
 assert.ok(stretch>1.015,'pill gently stretches rather than merely sliding');
 return {frames:f.length,stretch:Number(stretch.toFixed(3)),travel:Number(distance.toFixed(1))};
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.FISHER_CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
 try{
  for(const width of [320,390,768,1440]){
   const page=await browser.newPage({viewport:{width,height:850}});
   await page.goto(origin+'/sign-in?next=%2Fbook',{waitUntil:'networkidle'});
   await page.waitForTimeout(650);
   await page.evaluate(()=>{window.motionDoc=document.querySelector('.fisher-account-entry-tabs');});
   let serverNavigations=0;page.on('request',r=>{if(r.isNavigationRequest()||r.url().includes('_rsc='))serverNavigations++;});
   const forward=await glide(page,'register');assert.equal(forward.mode,'register');const a=checkSequence(forward,1);
   const backward=await glide(page,'login');assert.equal(backward.mode,'login');const b=checkSequence(backward,-1);
   const reverse=await glide(page,'register',true);assert.equal(reverse.mode,'login');assert.ok(reverse.turn>0);
   const frames=reverse.frames,turn=reverse.turn,at=frames[turn],after=frames[turn+1],last=frames.at(-1);
   assert.ok(Math.abs(after.center-at.center)<=reverse.track*.13+4,'rapid reverse preserves current pill position');
   assert.ok(Math.abs(last.center-frames[0].center)<2,'rapid reverse settles at original segment');
   assert.ok(Math.abs(last.height-frames[0].height)<2,'rapid reverse settles form height');
   assert.ok(await page.evaluate(()=>window.motionDoc===document.querySelector('.fisher-account-entry-tabs')),'no document or nav replacement');
   assert.equal(serverNavigations,0);
   console.log(width,'forward',a,'backward',b,'rapid reversal continuous, no reload');
   await page.close();
  }
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:850}});
  await page.goto(origin+'/sign-in',{waitUntil:'networkidle'});await page.getByRole('navigation',{name:'Account access'}).getByRole('link',{name:'Create account'}).click();
  assert.equal(await page.locator('.fisher-account-entry-tabs').evaluate(el=>getComputedStyle(el,'::before').transitionDuration),'0s');
  assert.equal(await page.locator('.fisher-auth-switch-content').evaluate(el=>getComputedStyle(el).animationName),'none');
  assert.equal(await page.locator('.fisher-auth-switch-panel').evaluate(el=>el.getAnimations().length),0);
  console.log('Reduced-motion switch is immediate.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
