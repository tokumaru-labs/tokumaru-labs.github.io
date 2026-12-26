const { chromium, webkit, firefox } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const root = require('node:path').resolve(__dirname, '..');
const base = 'http://127.0.0.1:58317';
const slugs = ['midnight-cockpit', 'radar-green', 'daylight'];
(async () => {
for (const engine of [chromium,webkit,firefox]) {
 const browser = await engine.launch();
 try {
  for (const lang of ['ja','en']) {
   const prefix = lang==='ja'?'/ja/':'/';
   const page = await browser.newPage({reducedMotion:'reduce',acceptDownloads:true});
   const errors=[];
   page.setDefaultTimeout(6500);
   page.on('pageerror',e=>errors.push(e.message))
   await page.route('https://**/*', route => route.abort());
   await page.goto(base+prefix+'#themes');
   assert.equal(await page.locator('#themes article').count(),3);
   assert.equal(await page.locator('[data-retro-menu="products"] a[href="'+prefix+'thunderbird-themes/"]').count(),1)
   await page.locator('.pcard--mail .btn--primary').click();
   await page.waitForURL(base+prefix+'thunderbird-themes/');
   for(const width of [320,390,661,768,911,1024,1376]){
    await page.setViewportSize({width,height:880});
    const status=await page.evaluate(()=>[document.documentElement.scrollWidth<=innerWidth,[...document.images].every(i=>i.complete&&i.naturalWidth>0),[...document.querySelectorAll('.actions, .caption, .theme header')].every(e=>e.scrollWidth<=e.clientWidth+1)]);
    assert.deepEqual(status,[true,true,true],engine.name()+' '+lang+' layout at '+width+' '+status);
   }
   for (const [n,slug] of slugs.entries()){
    const filename='tokumaru-'+slug+'-1.0.0.xpi';
    const card=page.locator('#'+slug);
    const chosen=card.locator(n===1?'.enlarge':'.preview');
    await chosen.click();
    await page.locator('dialog[open]').waitFor();
    const original=page.locator('.original img');
    assert.match(await original.getAttribute('src'),new RegExp(slug+'-'+lang+'.png$'));
    await page.keyboard.press('ArrowRight');
    assert.match(await original.getAttribute('src'),new RegExp(slugs[(n+1)%3]+'-'+lang+'.png$'));
    await page.locator('.switcher button').nth(n).click();
    assert.equal(await page.locator('.full').getAttribute('href'),await card.locator('.preview').evaluate(a=>a.href));
    if (n===0)await page.keyboard.press('Escape');
    else await page.locator('.close').click();
    await page.locator('dialog').waitFor({state:'hidden'});
    const [download] = await Promise.all([page.waitForEvent('download'),card.locator('.download').click()]);
    assert.equal(download.suggestedFilename(),filename);
    assert.ok(fs.readFileSync(await download.path()).equals(fs.readFileSync(root+'/downloads/'+filename)));
   }
   await page.setViewportSize({width:360,height:772});
   await page.locator('.preview').last().click();
   assert.ok(await page.locator('dialog[open]').evaluate(el=>el.scrollWidth<=el.clientWidth));
   await page.locator('.close').click();
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('PASS',engine.name(),lang,'7 widths, gallery, keyboard, 3 downloads match');
  }
 } finally {await browser.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
