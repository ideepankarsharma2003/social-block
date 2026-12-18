import test from "node:test";
import assert from "node:assert/strict";
import {
  BRAND_ICON_SVGS,
  getSiteIconSources,
  orderOverlayDomains
} from "../extension/lib/site-icons.js";

test("orderOverlayDomains always places currentDomain first (on top) and deduplicates", () => {
  const ordered = orderOverlayDomains(
    ["x.com", "instagram.com", "youtube.com", "WWW.X.com"],
    "instagram.com"
  );
  assert.deepEqual(ordered, ["instagram.com", "x.com", "youtube.com"]);

  // Current domain added even if missing from array
  assert.deepEqual(orderOverlayDomains(["x.com"], "reddit.com"), ["reddit.com", "x.com"]);

  // Preview mode (no currentDomain) keeps configured list order
  assert.deepEqual(orderOverlayDomains(["instagram.com", "x.com"], null), [
    "instagram.com",
    "x.com"
  ]);
});

test("getSiteIconSources returns offline brand squircles for popular platforms and _favicon for custom sites", () => {
  const fakeChrome = {
    runtime: {
      getURL: (p) => `chrome-extension://test-ext/${p}`
    }
  };

  for (const domain of ["instagram.com", "www.instagram.com", "m.youtube.com", "x.com", "reddit.com", "tiktok.com"]) {
    const icon = getSiteIconSources(domain, fakeChrome);
    assert.equal(icon.isBrandTile, true);
    assert.ok(icon.primary.startsWith("data:image/svg+xml"));
  }
  assert.ok(Object.keys(BRAND_ICON_SVGS).length >= 10);

  const custom = getSiteIconSources("news.ycombinator.com", fakeChrome);
  assert.equal(custom.isBrandTile, false);
  assert.equal(custom.monogram, "NE");
  assert.equal(
    custom.primary,
    "chrome-extension://test-ext/_favicon/?pageUrl=https%3A%2F%2Fnews.ycombinator.com&size=64"
  );
});
