'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const out=process.env.AFTER_HOURS_OUTPUT||path.join(root,'.dev-flow','qa');
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 let file;
 try{file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400);res.end();return;}
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
 try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 let browser,checks=0;
 const ok=(value,name)=>{assert.ok(value,name);checks++;console.log('PASS:',name)};
 try{
  browser=await chromium.launch({executablePath:process.env.AFTER_HOURS_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1280,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__retroClipboard=value;}}});window.print=()=>{window.__retroPrintCalled=true;};});
  if(process.env.AFTER_HOURS_FONT_CSS){const p=process.env.AFTER_HOURS_FONT_CSS;const css=fs.readFileSync(p,'utf8').replace(/url\(([^)]+)\)/g,(_,v)=>'url(data:font/woff2;base64,'+fs.readFileSync(path.resolve(path.dirname(p),v)).toString('base64')+')');await page.addInitScript(content=>document.addEventListener('DOMContentLoaded',()=>{const style=document.createElement('style');style.textContent=content+'h1,h2,.intro-copy,.tool-body p,.open{font-family:"Noto Sans JP",sans-serif!important}';document.head.append(style)}),css)}
  for(const route of ['/','/ja/']){
   await page.goto(base+route);
   const menuButtons=page.locator('.retro-menubar [data-retro-menu-trigger]');
   ok(await menuButtons.count()===5,route+' five interactive application menus render');
   ok(await page.locator('.retro-theme-button').filter({hasText:'CLASSIC'}).count()===1,route+' visible theme label is CLASSIC');
   ok(await page.locator('[data-retro-menu-trigger="file"]').getAttribute('aria-haspopup')==='menu',route+' menubar trigger exposes menu semantics');

   await page.locator('[data-retro-menu-trigger="view"]').click();
   ok(await page.locator('[data-retro-menu="view"]').isVisible(),route+' View menu opens');
   await page.locator('[data-retro-menu="view"] [data-theme-choice="bbs"]').click();
   ok(await page.locator('body').getAttribute('data-theme')==='bbs',route+' View menu changes to BBS');
   ok(await page.locator('.retro-theme-button[data-theme-choice="bbs"]').getAttribute('aria-pressed')==='true',route+' header theme selector stays synchronized');
   ok(await page.evaluate(()=>localStorage.getItem('tokumaru-labs-theme'))==='bbs',route+' theme preference persists');
   await page.locator('.retro-theme-button[data-theme-choice="win95"]').click();
   ok(await page.locator('body').getAttribute('data-theme')==='win95',route+' CLASSIC selector restores classic theme');

   await page.locator('[data-retro-menu-trigger="view"]').click();
   await page.locator('[data-retro-menu="view"] [data-retro-crt-toggle]').click();
   ok(await page.locator('body').evaluate(el=>el.classList.contains('retro-crt-off')),route+' View menu toggles CRT scanlines');
   ok(await page.locator('.retro-crt-toggle').getAttribute('aria-pressed')==='false',route+' CRT header control stays synchronized');
   await page.locator('[data-retro-menu-trigger="view"]').click();
   await page.locator('[data-retro-menu="view"] [data-retro-crt-toggle]').click();
   ok(await page.locator('.retro-crt-toggle').getAttribute('aria-pressed')==='true',route+' View menu restores CRT scanlines');
   await page.locator('.retro-crt-toggle').click();
   ok(await page.locator('body').evaluate(el=>el.classList.contains('retro-crt-off')),route+' CRT header toggle still works');
   await page.locator('.retro-crt-toggle').click();

   const fileTrigger=page.locator('[data-retro-menu-trigger="file"]');
   await fileTrigger.click();
   ok(await page.locator('[data-retro-menu="file"]').isVisible(),route+' File menu opens');
   await page.keyboard.press('Escape');
   ok(await page.locator('[data-retro-menu="file"]').isHidden()&&await fileTrigger.evaluate(el=>el===document.activeElement),route+' Escape closes menu and restores focus');

   await page.locator('[data-retro-menu-trigger="file"]').click();
   await page.locator('[data-retro-action="print"]').click();
   ok(await page.evaluate(()=>window.__retroPrintCalled===true),route+' Print / Save as PDF action runs');

   await page.locator('[data-retro-menu-trigger="edit"]').click();
   await page.locator('[data-retro-action="copy-url"]').click();
   await page.waitForFunction(()=>window.__retroClipboard===location.href);
   ok(await page.evaluate(()=>window.__retroClipboard===location.href),route+' Edit menu copies current page URL');

   await page.evaluate(()=>{
     const target=document.querySelector('.hero h1'),range=document.createRange(),selection=window.getSelection();
     range.selectNodeContents(target);selection.removeAllRanges();selection.addRange(range);
   });
   const selectedCopy=page.locator('[data-retro-menu="edit"] [data-retro-action="copy-selection"]');
   await page.waitForFunction(()=>!document.querySelector('[data-retro-action="copy-selection"]').disabled);
   await page.locator('[data-retro-menu-trigger="edit"]').click();
   await selectedCopy.click();
   await page.waitForFunction(()=>window.__retroClipboard&&window.__retroClipboard.includes('Small tools')||window.__retroClipboard&&window.__retroClipboard.includes('小さな道具'));
   ok(await page.evaluate(()=>Boolean(window.__retroClipboard)),route+' Edit menu copies selected text');
   await page.evaluate(()=>window.getSelection().removeAllRanges());
   await page.waitForFunction(()=>document.querySelector('[data-retro-action="copy-selection"]').disabled);
   await page.locator('[data-retro-menu-trigger="edit"]').click();
   ok(await selectedCopy.isDisabled(),route+' selected-text copy is disabled when selection is empty');
   await page.keyboard.press('Escape');

   await page.locator('[data-retro-menu-trigger="products"]').click();
   ok(await page.locator('[data-retro-menu="products"] a[role="menuitem"]').count()===13,route+' Products menu contains four categories and nine product links');
   for(const href of ['#windows-apps','#chrome-extensions','#thunderbird-extensions','#themes',route+'thunderbird-themes/',route+'mark-selected-read/']) ok(await page.locator('[data-retro-menu="products"] a[href="'+href+'"]').count()===1,route+' Products menu includes '+href);
   await page.locator('[data-retro-menu-trigger="help"]').click();
   ok(await page.locator('[data-retro-menu="help"] a[role="menuitem"]').count()===3,route+' Help menu links About, GitHub and Support');

   const languageHref=route==='/'?'/ja/':'/';
   ok(await page.locator('[data-retro-menu="file"] a[href="'+languageHref+'"]').count()===1,route+' File menu offers localized language switch');
   await page.locator('.hero h1').click();
   ok(await page.locator('[data-retro-menu="help"]').isHidden(),route+' clicking outside dismisses open menu');

   for(const width of [320,390,768,1280]){
     await page.setViewportSize({width,height:1000});
     ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' homepage has no horizontal overflow at '+width+'px');
   }
   await page.setViewportSize({width:1280,height:1000});

   const trigger=page.locator('[data-after-hours-trigger]'),door=page.locator('#after-hours-door');
   ok(await door.isHidden(),route+' entry starts hidden');
   ok(await page.locator('.pcard').count()===9,route+' nine public product cards');
   ok(await page.locator('#products a[href="/toku-chime/"]').count()===0,route+' Chime is absent from public products');
   for(let i=0;i<4;i++)await trigger.click();
   ok(await door.isHidden(),route+' four taps cannot open room');
   await page.waitForTimeout(2150);await trigger.click();
   ok(await door.isHidden(),route+' a long gap resets tap count');
   for(let i=0;i<4;i++)await trigger.click();
   ok(await door.isVisible()&&await trigger.getAttribute('aria-expanded')==='true',route+' five consecutive taps reveal moon');
   await door.click();ok(new URL(page.url()).pathname==='/after-hours/',route+' moon opens room');
  }
  ok(await page.locator('#nemumaru-link').getAttribute('href')==='https://nemumaru-pixel-worlds.bhpo.chatgpt.site/','Nemumaru links to existing private app');
  ok(await page.locator('#chime-link').getAttribute('href')==='/toku-chime/','Chime links to existing local tool');
  ok((await page.locator('meta[name="robots"]').getAttribute('content')).includes('noindex'),'room requests no indexing');
  ok(!fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').includes('after-hours'),'room is absent from sitemap');
  ok(await page.locator('#tools .tool-card').count()===2,'room has exactly two tools');
  ok(await page.evaluate(()=>[...document.querySelectorAll('canvas')].every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===0&&v>25))),'all three pixel illustrations render');
  const liveA=await page.locator('#pixel-room').screenshot();await page.waitForTimeout(1800);const liveB=await page.locator('#pixel-room').screenshot();ok(!liveA.equals(liveB),'room screens and stars animate');
  await page.locator('#motion-toggle').click();const stillA=await page.locator('#pixel-room').screenshot();await page.waitForTimeout(400);ok(stillA.equals(await page.locator('#pixel-room').screenshot()),'motion off freezes pixel scene');
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.getElementById('motion-toggle').disabled);ok(await page.locator('#motion-toggle').isDisabled(),'OS reduced-motion preference overrides animation');
  ok(await page.locator('#motion-toggle').getAttribute('aria-pressed')==='false','reduced motion has accessible state');
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:1000});ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px has no horizontal overflow')}
  await page.setViewportSize({width:1280,height:1060});await page.screenshot({path:path.join(out,'after-hours-desktop.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(out,'after-hours-mobile.png'),fullPage:true});
  await page.locator('#chime-link').click();ok(await page.locator('#toggleButton').isVisible(),'Chime existing UI opens from launcher');
  await page.locator('[data-seconds="45"]').click();ok(await page.locator('#countdown').innerText()==='00:45','Chime presets work');
  await page.locator('#toggleButton').click();await page.waitForFunction(()=>document.getElementById('countdown').textContent!=='00:45',{},{timeout:5000});ok(await page.locator('#countdown').innerText()!=='00:45','Chime countdown still runs');await page.locator('#toggleButton').click();
  await page.goto(base+'/ja/');const trigger=page.locator('[data-after-hours-trigger]');await trigger.focus();for(let i=0;i<5;i++)await page.keyboard.press('Enter');
  ok(await page.locator('#after-hours-door').isVisible(),'keyboard can reveal entry');
  ok(await page.locator('#after-hours-door').evaluate(el=>el===document.activeElement),'keyboard focus moves to revealed door');
  ok(errors.length===0,'no page JavaScript errors: '+errors.join(';'));
  console.log(checks+' after-hours browser checks passed');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
