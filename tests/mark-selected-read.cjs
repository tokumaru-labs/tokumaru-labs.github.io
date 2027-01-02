// Run against a local copy of the site on port 58317.
const {chromium, webkit, firefox} = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:58317";
const archive = path.join(__dirname, "../downloads/mark-selected-read-1.0.0.xpi");

(async () => {
  for (const engine of [chromium, webkit, firefox]) {
    const browser = await engine.launch();
    try {
      for (const prefix of ["/ja/", "/"]) {
        const page = await browser.newPage({acceptDownloads:true, reducedMotion:"reduce"});
        const errors = [];
        page.on("pageerror", e => errors.push(e.message));
        page.setDefaultTimeout(6000);
        await page.route("https://**/*", route => route.abort());
        await page.goto(base + prefix);
        const link = page.locator(".pcard--read .btn--primary");
        for (const width of [320, 390, 768, 920, 1140, 1376]) {
          await page.setViewportSize({width, height:870});
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await link.click();
        await page.waitForURL(base + prefix + "mark-selected-read/");
        const rows = page.locator(".letters label");
        assert.equal(await rows.count(), 4);
        for (const width of [320, 390, 768, 826, 920, 1140, 1376]) {
          await page.setViewportSize({width, height:870});
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          assert.ok(await page.locator("#mark").isVisible());
        }
        const unread = () => page.locator(".letters .unread").count();
        const mark = page.locator("#mark");
        assert.equal(await unread(), 3);
        await rows.nth(3).click();
        await mark.click();
        assert.equal(await unread(), 1);
        assert.equal(await rows.nth(2).getAttribute("class"), "unread");
        await mark.press("Enter");
        assert.equal(await unread(), 1);
        await page.locator("#reset").click();
        await rows.nth(0).click();
        await rows.nth(1).click();
        await mark.click();
        assert.equal(await unread(), 3);
        assert.ok((await page.locator("#result").innerText()).startsWith("–"));
        const [download] = await Promise.all([page.waitForEvent("download"), page.locator(".get").click()]);
        assert.deepEqual(fs.readFileSync(await download.path()), fs.readFileSync(archive));
        assert.deepEqual(errors, []);
        console.log("PASS", engine.name(), prefix, "layout, inbox, mixed selection, keyboard, reset, empty, XPI");
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
