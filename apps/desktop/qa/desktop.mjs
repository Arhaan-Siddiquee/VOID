import { chromium } from "playwright";
import { preview } from "vite";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const tmp = mkdtempSync(join(tmpdir(), "void-"));
const root = join(tmp, "fixture");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const server = await preview({
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
});
try {
  mkdirSync(join(root, "Media"), { recursive: true });
  writeFileSync(join(root, "Media", "one.mp4"), "same");
  writeFileSync(join(root, "Media", "two.mp4"), "same");
  writeFileSync(join(root, "Media", "partial.tmp"), "diff");
  const p = await browser.newPage({ viewport: { width: 960, height: 640 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.exposeFunction("invokeTest", (cmd, args) => {
    if (cmd === "drives") return [];
    if (cmd === "plugin:app|version") return process.env.npm_package_version;
    if (cmd.startsWith("plugin:event|")) return 1;
    return JSON.parse(
      execFileSync(
        "./src-tauri/target/debug/examples/qa" +
          (process.platform === "win32" ? ".exe" : ""),
        [tmp, cmd, JSON.stringify(args)],
        { encoding: "utf8" },
      ),
    );
  });
  await p.addInitScript(() => {
    window.__TAURI_INTERNALS__ = {
      transformCallback: () => 1,
      invoke: window.invokeTest,
    };
  });
  await p.goto("http://127.0.0.1:4173");
  const nav = async (name) =>
    p.locator("aside button").filter({ hasText: name }).click();
  const wait = async (text) =>
    p.getByText(text, { exact: true }).first().waitFor();
  await p.getByLabel("Folder or drive path").fill(root);
  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Scan", exact: true }).click();
  await wait("Indexed");
  await wait("12 B");
  await nav("Disk Map");
  await p.locator(".map button").filter({ hasText: "Media" }).click();
  await p.locator(".map button").filter({ hasText: "one.mp4" }).click();
  await wait(join(root, "Media", "one.mp4"));
  await nav("Large Files");
  await p.getByPlaceholder("Extension").fill("mp4");
  await p.waitForFunction(
    () => document.querySelectorAll(".item").length === 2,
  );
  await p.getByPlaceholder("Search name").fill("two");
  await p.waitForFunction(
    () => document.querySelectorAll(".item").length === 1,
  );
  assert.match(await p.locator(".item").innerText(), /two.mp4/);
  await nav("Duplicates");
  await p.getByText("4 B potential", { exact: true }).click();
  await p.waitForFunction(
    () => document.querySelectorAll(".item").length === 2,
  );
  await nav("Intelligence");
  await p.getByRole("button", { name: "temporary" }).click();
  await p.locator(".item").filter({ hasText: "partial.tmp" }).waitFor();
  await nav("Scan History");
  await p.locator(".wide").first().click();
  await wait("Indexed");
  await nav("Settings");
  await p.locator("select").first().selectOption("Light");
  await p.reload();
  await p.locator(".app.Light").waitFor();
  await wait("Indexed");
  assert.deepEqual(errors, []);
  console.log(
    "Desktop scan, map drill-down, filters, copies, intelligence, history and preferences passed.",
  );
} finally {
  await browser.close();
  await server.close();
  rmSync(tmp, { recursive: true, force: true });
}
