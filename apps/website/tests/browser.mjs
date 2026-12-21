import assert from "node:assert/strict";
import { chromium } from "playwright";
const origin = "http://127.0.0.1:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  for (const width of [375, 768, 1440]) {
    const p = await browser.newPage({ viewport: { width, height: 900 } });
    const failures = [];
    p.on("pageerror", (e) => failures.push(String(e)));
    for (const path of ["/", "/features", "/docs", "/download", "/about"]) {
      const res = await p.goto(origin + path, { waitUntil: "networkidle" });
      assert.equal(res.status(), 200);
      assert.ok(await p.locator("h1").isVisible());
      const header = await p.locator("header").boundingBox();
      const hero = await p.locator(".sky").boundingBox();
      assert.deepEqual(
        [header.x, header.y, header.width, hero.x, hero.y, hero.width],
        [0, 0, width, 0, header.height, width],
      );
      if (path === "/") {
        await p.locator("nav .theme").click();
      }
      assert.equal(await p.locator("html").getAttribute("data-theme"), "dark");
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
        path,
      );
      for (const href of await p
        .locator("a")
        .evaluateAll((a) => a.map((x) => x.getAttribute("href")))) {
        if (href.startsWith("#"))
          assert.equal(await p.locator(href).count(), 1);
        if (href.startsWith("/"))
          assert.ok(
            [
              "/",
              "/docs",
              "/docs#privacy",
              "/download",
              "/features",
              "/about",
              "/map.png",
              "/groups.png",
            ].includes(href),
          );
        if (href.endsWith(".exe"))
          assert.match(
            href,
            /^https:\/\/github.com\/Arhaan-Siddiquee\/VOID\/releases\/download\//,
          );
      }
      if (path === "/download") {
        const installer = p.locator('a[href$="x64-setup.exe"]');
        assert.equal(await installer.count(), 1);
        assert.ok(await installer.isVisible());
      }
      if (path === "/") {
        if (process.env.SCREENSHOTS)
          await p.screenshot({ path: "/tmp/site" + width + ".png" });
        await p.getByRole("button", { name: "Duplicates" }).click();
        await p.locator('figure img[src="/groups.png"]').waitFor();
        assert.ok(
          await p
            .locator("figure img")
            .evaluate((img) => img.decode().then(() => img.naturalWidth > 0)),
        );
        await p.locator('nav a[href="/docs"]').click();
        await p.waitForURL(origin + "/docs");
      }
      console.log(width, path, "OK");
    }
    assert.deepEqual(failures, []);
    await p.close();
  }
} finally {
  await browser.close();
}
