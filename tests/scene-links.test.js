import test from "node:test";
import assert from "node:assert/strict";
import { getSceneLinkLabel, parseImportedPack, sanitizeSceneUrl } from "../extension/lib/deck.js";
import { extractDomainFromUrl } from "../extension/lib/domains.js";

const id = "ABCdef1-_24";
const reel = `https://www.instagram.com/reel/${id}/`;
const video = `https://www.youtube.com/watch?v=${id}`;
const short = `https://www.youtube.com/shorts/${id}`;
const gif = "https://tenor.com/view/reacher-reacher-amazon-prime-reacher-tv-series-details-details-matter-gif-25055657";

test("pasted Reels, Shorts, videos and GIFs resolve to direct, correctly labelled destinations", () => {
  for (const [input, expected, label] of [
    [` ${reel}?igsh=private==&utm_source=ig_web_copy_link `, reel, "Watch Reel on Instagram"],
    [`https://instagram.com/reels/${id}?igshid=abc`, reel, "Watch Reel on Instagram"],
    [`https://m.youtube.com/shorts/${id}/?si=123`, short, "Watch Short on YouTube"],
    [`https://youtu.be/${id}?si=123&t=40`, video, "Watch scene on YouTube"],
    [`https://youtube.com/watch?feature=shared&v=${id}`, video, "Watch scene on YouTube"],
    [gif, gif, "View GIF on Tenor"]
  ]) {
    assert.equal(sanitizeSceneUrl(input), expected);
    assert.equal(sanitizeSceneUrl(expected), expected);
    assert.equal(getSceneLinkLabel(expected), label);
  }
  assert.equal(extractDomainFromUrl(sanitizeSceneUrl(`https://youtu.be/${id}`)), "youtube.com");
  assert.equal(extractDomainFromUrl(sanitizeSceneUrl(reel)), "instagram.com");
});

test("custom card packs retain the canonical media link without personal sharing data", () => {
  const [card] = parseImportedPack(JSON.stringify([{ answers: ["One more chai"], sceneUrl: reel + "?igsh=private" }]));
  assert.equal(card.sceneUrl, reel);
  assert.ok(!JSON.stringify(card).includes("private"));
});

test("reject redirects, playlists, ambiguous IDs, profile pages and untrusted origins", () => {
  for (const url of [
    `http://instagram.com/reel/${id}/`, `https://instagram.com.evil.example/reel/${id}`,
    `https://instagram.com@evil.example/reel/${id}`, `https://instagram.com:8080/reel/${id}`,
    "https://www.instagram.com/reels/", "https://www.instagram.com/username/",
    `https://www.instagram.com/reel/../reel/${id}`, `${reel}?next=https://example.org`,
    `${video}&v=12345678901`, `${short}?list=abc`, `${video}&list=abc`,
    "https://www.youtube.com/redirect?q=example.org", "https://youtu.be/watch",
    `https://youtu.be/${id}?url=https://example.org`, `${short}/more`, `${short}#fragment`,
    `${gif}?ref=abc`, "javascript:alert(1)", null
  ]) {
    assert.equal(sanitizeSceneUrl(url), null, url);
    assert.equal(getSceneLinkLabel(url), "", url);
  }
});

test("a pack cannot claim access to a private clip from this profile", () => {
  const [card] = parseImportedPack(JSON.stringify([{ answers: ["my own line"], clipId: "private-id" }]));
  assert.equal(card.clipId, undefined);
});
