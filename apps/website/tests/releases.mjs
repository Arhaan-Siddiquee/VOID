import { stable, repo } from "../app/release.ts";
import assert from "node:assert/strict";
import test from "node:test";
test("Only an uploaded x64 installer under the stable tag is linked", () => {
  const name = "VOID_1.2.3_x64-setup.exe",
    asset = {
      name,
      state: "uploaded",
      size: 1,
      browser_download_url: repo + "/releases/download/v1.2.3/" + name,
    };
  const release = {
    tag_name: "v1.2.3",
    published_at: "2026-01-01",
    assets: [asset],
  };
  assert.equal(stable(release).asset, asset);
  for (const change of [
    { assets: [] },
    { draft: true },
    { prerelease: true },
    { assets: [{ ...asset, browser_download_url: "https://example.org/" }] },
    { assets: [{ ...asset, size: 0 }] },
  ])
    assert.equal(stable({ ...release, ...change }), null);
});
