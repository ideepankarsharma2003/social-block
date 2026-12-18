import test from "node:test";
import assert from "node:assert/strict";
import {
  buildChallengeUrl,
  domainToMatchPatterns,
  domainToRegexFilter,
  extractDomainFromUrl,
  extractTargetUrl,
  hostMatchesDomain,
  isValidHttpUrl,
  normalizeDomain
} from "../extension/lib/domains.js";

test("normalizeDomain strips protocol, www, port, path, and rejects invalid inputs", () => {
  assert.equal(normalizeDomain("instagram.com"), "instagram.com");
  assert.equal(normalizeDomain("WWW.Instagram.com"), "instagram.com");
  assert.equal(normalizeDomain("https://www.instagram.com/reel/C9abc123/?igsh=xyz"), "instagram.com");
  assert.equal(normalizeDomain("http://m.instagram.com:8080/direct/inbox/"), "m.instagram.com");
  assert.equal(normalizeDomain("x.com/home"), "x.com");
  assert.equal(normalizeDomain("javascript:alert(1)"), null);
  assert.equal(normalizeDomain("localhost"), null);
  assert.equal(normalizeDomain("not a domain"), null);
  assert.equal(normalizeDomain(""), null);
});

test("domainToRegexFilter matches root, subdomains, and deep reel URLs without false positives", () => {
  const re = new RegExp(domainToRegexFilter("instagram.com"), "i");

  assert.ok(re.test("https://instagram.com/"));
  assert.ok(re.test("https://www.instagram.com/"));
  assert.ok(re.test("https://www.instagram.com/reel/DB1234/?utm_source=ig_web_copy_link&igsh=abc#top"));
  assert.ok(re.test("http://m.instagram.com/p/XYZ/"));
  assert.ok(re.test("https://l.instagram.com:443/?u=test"));

  // Negative cases: must NEVER match lookalike or suffix-spoofed domains.
  assert.equal(re.test("https://fakeinstagram.com/"), false);
  assert.equal(re.test("https://instagram.com.evil.com/"), false);
  assert.equal(re.test("https://my-instagram.com/reel/123"), false);
});

test("domainToMatchPatterns builds subdomain-inclusive match patterns", () => {
  assert.deepEqual(domainToMatchPatterns("instagram.com"), ["*://*.instagram.com/*"]);
});

test("hostMatchesDomain handles root and subdomain matches", () => {
  assert.equal(hostMatchesDomain("instagram.com", "instagram.com"), true);
  assert.equal(hostMatchesDomain("www.instagram.com", "instagram.com"), true);
  assert.equal(hostMatchesDomain("m.instagram.com", "instagram.com"), true);
  assert.equal(hostMatchesDomain("fakeinstagram.com", "instagram.com"), false);
  assert.equal(hostMatchesDomain("instagram.com.evil.com", "instagram.com"), false);
});

test("extractTargetUrl preserves full Reel URL with & query params and # fragments", () => {
  const base = "chrome-extension://abcdef123456/challenge.html";
  const reelUrl = "https://www.instagram.com/reel/C8xyz99/?igsh=123&utm_medium=share#player";

  // Raw DNR regexSubstitution format
  const dnrHref = `${base}?target=${reelUrl}`;
  assert.equal(extractTargetUrl(dnrHref), reelUrl);

  // Encoded JS redirect format
  const jsHref = buildChallengeUrl(base, reelUrl);
  assert.equal(extractTargetUrl(jsHref), reelUrl);

  // Reject unsafe non-http(s) targets
  assert.equal(extractTargetUrl(`${base}?target=javascript:alert(1)`), null);
  assert.equal(extractTargetUrl(`${base}?target=chrome://settings`), null);
  assert.equal(extractTargetUrl(base), null);
});

test("extractDomainFromUrl and isValidHttpUrl behave strictly", () => {
  assert.equal(isValidHttpUrl("https://www.instagram.com/reel/1"), true);
  assert.equal(isValidHttpUrl("http://instagram.com"), true);
  assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
  assert.equal(extractDomainFromUrl("https://www.instagram.com/reel/1"), "instagram.com");
  assert.equal(extractDomainFromUrl("https://m.youtube.com/watch?v=1"), "m.youtube.com");
});
