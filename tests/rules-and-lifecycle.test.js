import test from "node:test";
import assert from "node:assert/strict";
import { createController } from "../extension/lib/controller.js";
import { extractTargetUrl } from "../extension/lib/domains.js";
import { BUILTIN_CARDS } from "../extension/lib/deck.js";
import { isAnswerCorrect } from "../extension/lib/matching.js";
import { getSettings, normalizeSettings, saveSettings } from "../extension/lib/storage.js";

function createMockChrome(initialTabs = []) {
  let localStore = {};
  let sessionStore = {};
  let dynamicRules = [];
  let sessionRules = [];
  const alarms = new Map();
  let badgeText = "";
  let badgeTitle = "Social Block";
  const tabs = initialTabs.map((t) => ({ ...t }));
  const executedScripts = [];

  function matchPattern(pattern, url) {
    // Convert *://*.domain.com/* to regex matching root and subdomains.
    const m = pattern.match(/^\*:\/\/\*\.([^/]+)\/\*$/);
    if (!m) return false;
    const domain = m[1].replace(/\./g, "\\.");
    const re = new RegExp(`^https?://([^/?#]*\\.)?${domain}(:[0-9]+)?([/?#].*)?$`, "i");
    return re.test(url);
  }

  return {
    _state: {
      get dynamicRules() {
        return dynamicRules;
      },
      get sessionRules() {
        return sessionRules;
      },
      get alarms() {
        return alarms;
      },
      get badgeText() {
        return badgeText;
      },
      get badgeTitle() {
        return badgeTitle;
      },
      get tabs() {
        return tabs;
      },
      get executedScripts() {
        return executedScripts;
      },
      simulateBrowserRestart() {
        // Browser quit clears chrome.storage.session, session DNR rules, and alarms.
        sessionStore = {};
        sessionRules = [];
        alarms.clear();
        badgeText = "";
      }
    },
    runtime: {
      getURL: (p) => `chrome-extension://social-block-test/${p}`
    },
    storage: {
      local: {
        async get(key) {
          return { [key]: localStore[key] };
        },
        async set(obj) {
          Object.assign(localStore, obj);
        }
      },
      session: {
        async get(key) {
          return { [key]: sessionStore[key] };
        },
        async set(obj) {
          Object.assign(sessionStore, obj);
        }
      }
    },
    declarativeNetRequest: {
      async getDynamicRules() {
        return [...dynamicRules];
      },
      async updateDynamicRules({ removeRuleIds = [], addRules = [] }) {
        const removeSet = new Set(removeRuleIds);
        dynamicRules = dynamicRules.filter((r) => !removeSet.has(r.id)).concat(addRules);
      },
      async getSessionRules() {
        return [...sessionRules];
      },
      async updateSessionRules({ removeRuleIds = [], addRules = [] }) {
        const removeSet = new Set(removeRuleIds);
        sessionRules = sessionRules.filter((r) => !removeSet.has(r.id)).concat(addRules);
      }
    },
    alarms: {
      create(name, info) {
        alarms.set(name, info);
      },
      async clear(name) {
        return alarms.delete(name);
      },
      async clearAll() {
        alarms.clear();
      }
    },
    action: {
      async setBadgeText({ text }) {
        badgeText = text;
      },
      async setBadgeBackgroundColor() {},
      async setTitle({ title }) {
        badgeTitle = title;
      }
    },
    scripting: {
      async executeScript(injection) {
        executedScripts.push(injection);
        return [];
      }
    },
    tabs: {
      async query({ url }) {
        const patterns = Array.isArray(url) ? url : [url];
        return tabs
          .filter((t) => patterns.some((p) => matchPattern(p, t.url)))
          .map((t) => ({ ...t }));
      },
      async update(tabId, { url }) {
        const found = tabs.find((t) => t.id === tabId);
        if (found) found.url = url;
        return found;
      }
    }
  };
}

/** Simulate Chrome's DNR decision for a main_frame navigation URL. */
function evaluateNavigation(mockChrome, url) {
  const allRules = [
    ...mockChrome._state.sessionRules,
    ...mockChrome._state.dynamicRules
  ].sort((a, b) => b.priority - a.priority);

  for (const rule of allRules) {
    const re = new RegExp(
      rule.condition.regexFilter,
      rule.condition.isUrlFilterCaseSensitive ? "" : "i"
    );
    if (re.test(url)) {
      if (rule.action.type === "allow") {
        return { action: "allow", url };
      }
      if (rule.action.type === "redirect") {
        const redirected = rule.action.redirect.regexSubstitution.replace("\\0", url);
        return { action: "redirect", url: redirected };
      }
    }
  }
  return { action: "allow", url };
}

test("full lifecycle: direct Reel -> wrong guess -> pass -> shared clock -> expiry -> restart", async () => {
  let now = 1_700_000_000_000;
  const reelUrl = "https://www.instagram.com/reel/C9ReelTest/?igsh=abc&s=1";
  const feedUrl = "https://www.instagram.com/";

  const mockChrome = createMockChrome([
    { id: 1, url: reelUrl },
    { id: 2, url: feedUrl }
  ]);
  const controller = createController(mockChrome, () => now);

  // 1. Install sets default 25m Instagram block and sweeps open IG tabs
  await controller.handleInstalled();
  assert.equal(mockChrome._state.dynamicRules.length, 1);
  assert.equal(mockChrome._state.sessionRules.length, 0);

  // Direct Reel link hits priority-1 redirect rule & preserves exact Reel URL
  const navBefore = evaluateNavigation(mockChrome, reelUrl);
  assert.equal(navBefore.action, "redirect");
  assert.equal(extractTargetUrl(navBefore.url), reelUrl);

  // Already-open tabs were redirected to challenge.html with their exact URLs
  assert.equal(extractTargetUrl(mockChrome._state.tabs[0].url), reelUrl);
  assert.equal(extractTargetUrl(mockChrome._state.tabs[1].url), feedUrl);

  // 2. Wrong guess keeps feed blocked (no session allow rule)
  const { card: firstCard } = await controller.pickCardForGate();
  assert.equal(isAnswerCorrect("wrong line", firstCard), false);
  assert.equal(mockChrome._state.sessionRules.length, 0);

  // 3. Configure 1-minute pass for test & verify correct guess unlocks exact Reel
  await saveSettings({ passDurationMinutes: 1 }, mockChrome);
  assert.equal(isAnswerCorrect(firstCard.answers[0], firstCard), true);

  const grant1 = await controller.grantPass("instagram.com");
  assert.equal(grant1.alreadyActive, false);
  assert.equal(grant1.pass.expiresAt, now + 60_000);
  assert.equal(mockChrome._state.sessionRules.length, 1);
  assert.equal(mockChrome._state.sessionRules[0].priority, 10);
  assert.equal(mockChrome._state.badgeText, "1m");
  assert.ok(mockChrome._state.alarms.has("expire:instagram.com"));

  // Navigating to the original Reel now resolves to "allow"
  const navUnlocked = evaluateNavigation(mockChrome, reelUrl);
  assert.equal(navUnlocked.action, "allow");

  // Simulate user's two tabs now on Instagram
  mockChrome._state.tabs[0].url = reelUrl;
  mockChrome._state.tabs[1].url = feedUrl;

  // 4. Second tab / changing passDurationMinutes mid-pass must NOT restart or change clock
  now += 20_000;
  await saveSettings({ passDurationMinutes: 30 }, mockChrome);
  const grant2 = await controller.grantPass("instagram.com");
  assert.equal(grant2.alreadyActive, true);
  assert.equal(grant2.pass.expiresAt, grant1.pass.expiresAt);

  // 5. Expiry shuts BOTH open Instagram tabs and removes session allow rule
  now = grant1.pass.expiresAt + 500;
  const expiredRes = await controller.enforceExpiredPasses();
  assert.deepEqual(expiredRes.expiredDomains, ["instagram.com"]);
  assert.equal(mockChrome._state.sessionRules.length, 0);
  assert.equal(mockChrome._state.badgeText, "");

  // Both tabs returned to challenge.html with their respective exact URLs
  assert.equal(extractTargetUrl(mockChrome._state.tabs[0].url), reelUrl);
  assert.equal(extractTargetUrl(mockChrome._state.tabs[1].url), feedUrl);
  assert.equal(evaluateNavigation(mockChrome, reelUrl).action, "redirect");

  // 6. Grant a new 30m pass, then test sleep/wake past expiry + LOCK_NOW + browser restart
  const grant3 = await controller.grantPass("instagram.com");
  assert.equal(grant3.pass.durationMinutes, 30);
  mockChrome._state.tabs[0].url = reelUrl;

  // Test LOCK_NOW ends pass early and closes open tab
  await controller.lockNow("instagram.com");
  assert.equal(mockChrome._state.sessionRules.length, 0);
  assert.equal(extractTargetUrl(mockChrome._state.tabs[0].url), reelUrl);

  // Grant again, then simulate browser quit & restart with restored Instagram tab
  await controller.grantPass("instagram.com");
  mockChrome._state.tabs[0].url = reelUrl;
  mockChrome._state.simulateBrowserRestart();
  await controller.handleStartup();

  assert.equal(mockChrome._state.sessionRules.length, 0);
  assert.equal(mockChrome._state.dynamicRules.length, 1);
  assert.equal(extractTargetUrl(mockChrome._state.tabs[0].url), reelUrl);
  assert.equal(evaluateNavigation(mockChrome, reelUrl).action, "redirect");
});

test("concurrent gate requests share one rotation across a browser restart", async () => {
  const mockChrome = createMockChrome();
  // A previous installation may still have a retired card queued.
  await mockChrome.storage.local.set({
    socialBlockSettings: {
      settingsVersion: 4,
      deckState: { queue: ["main-barbaad"], lastCardId: "main-barbaad", hasSeenFirstCard: true }
    }
  });

  async function drawInParallel(controller, count) {
    const draws = await Promise.all(
      Array.from({ length: count }, () => controller.handleMessage({ type: "PICK_NEXT_CARD" }))
    );
    for (const draw of draws) {
      assert.equal(draw.ok, true);
      assert.equal(draw.activeCardCount, BUILTIN_CARDS.length);
    }
    return draws.map((draw) => draw.card.id);
  }

  const original = createController(mockChrome);
  await original.handleInstalled();
  const before = await drawInParallel(original, Math.floor(BUILTIN_CARDS.length / 2));

  mockChrome._state.simulateBrowserRestart();
  const restarted = createController(mockChrome);
  await restarted.handleStartup();
  const after = await drawInParallel(restarted, BUILTIN_CARDS.length - before.length);
  const cycle = [...before, ...after];
  assert.deepEqual(cycle.slice().sort(), BUILTIN_CARDS.map((card) => card.id).sort());

  const { card } = await restarted.pickCardForGate();
  assert.notEqual(card.id, cycle.at(-1));
  assert.equal(mockChrome._state.sessionRules.length, 0);
});

test("fresh, legacy and malformed preferences preserve the mixed deck", () => {
  for (const raw of [undefined, { settingsVersion: 4 }, { scenePreference: "unknown", customMode: true }]) {
    const settings = normalizeSettings(raw);
    assert.equal(settings.scenePreference, "both");
    assert.equal(settings.customMode, "mix");
  }
});

test("changing collections resets the queue and preserves switches and rotation across restart", async () => {
  const mockChrome = createMockChrome();
  const controller = createController(mockChrome);
  await controller.handleInstalled();
  const custom = { id: "chai", isCustom: true, answers: ["chai peene chale"] };
  const disabledCardIds = ["geet", "reacher"];
  await saveSettings({
    customCards: [custom], disabledCardIds, scenePreference: "bollywood", customMode: "off"
  }, mockChrome);
  const first = await controller.pickCardForGate();
  assert.equal(first.card.category, "bollywood");
  assert.equal(first.activeCardCount, 19);

  // Two equal-sized selections still need different queues.
  await saveSettings({ scenePreference: "hollywood" }, mockChrome);
  const next = await controller.pickCardForGate({ excludeCardId: first.card.id });
  assert.equal(next.card.category, "hollywood");
  assert.equal(next.position, 1);
  assert.equal(next.activeCardCount, 19);

  mockChrome._state.simulateBrowserRestart();
  const restarted = createController(mockChrome);
  await restarted.handleStartup();
  const saved = await getSettings(mockChrome);
  assert.equal(saved.scenePreference, "hollywood");
  assert.equal(saved.customMode, "off");
  assert.deepEqual(saved.disabledCardIds, disabledCardIds);
  const seen = new Set([next.card.id]);
  for (let position = 2; position <= next.activeCardCount; position++) {
    const draw = await restarted.pickCardForGate();
    assert.equal(draw.position, position);
    seen.add(draw.card.id);
  }
  assert.deepEqual(seen, new Set(BUILTIN_CARDS
    .filter((c) => c.category === "hollywood" && c.id !== "reacher")
    .map((c) => c.id)));

  await saveSettings({ customMode: "only" }, mockChrome);
  const personal = await restarted.pickCardForGate();
  assert.equal(personal.card.id, "chai");
  assert.equal(personal.activeCardCount, 1);
  const empty = await saveSettings({ customCards: [] }, mockChrome);
  assert.equal(empty.customMode, "mix");
  assert.equal(empty.scenePreference, "hollywood");
  const fallback = await restarted.pickCardForGate();
  assert.equal(fallback.card.category, "hollywood");
  assert.equal(fallback.activeCardCount, 19);
  await saveSettings({ scenePreference: "both", customCards: [custom] }, mockChrome);
  const mixed = await restarted.pickCardForGate();
  assert.equal(mixed.activeCardCount, 39);
  assert.equal(mixed.position, 1);
  assert.notEqual(mixed.card.id, fallback.card.id);
  assert.deepEqual((await getSettings(mockChrome)).disabledCardIds, disabledCardIds);
});

test("adding and removing custom sites updates dynamic rules and sweeps open tabs", async () => {
  const now = 1_700_000_000_000;
  const xUrl = "https://x.com/explore";
  const mockChrome = createMockChrome([{ id: 10, url: xUrl }]);
  const controller = createController(mockChrome, () => now);

  await controller.handleInstalled();
  assert.equal(mockChrome._state.dynamicRules.length, 1);

  await saveSettings(
    {
      blockedSites: [
        { domain: "instagram.com", enabled: true },
        { domain: "x.com", enabled: true }
      ]
    },
    mockChrome
  );
  await controller.syncSites({ addedDomains: ["x.com"] });

  assert.equal(mockChrome._state.dynamicRules.length, 2);
  assert.equal(extractTargetUrl(mockChrome._state.tabs[0].url), xUrl);
  assert.equal(evaluateNavigation(mockChrome, xUrl).action, "redirect");

  // Remove x.com and verify rule drops back to 1
  await saveSettings(
    {
      blockedSites: [{ domain: "instagram.com", enabled: true }]
    },
    mockChrome
  );
  await controller.syncSites({ removedDomains: ["x.com"] });
  assert.equal(mockChrome._state.dynamicRules.length, 1);
  assert.equal(evaluateNavigation(mockChrome, xUrl).action, "allow");
});

test("Filmy Mode pass overrides (5m / 15m / 25m) work and never top up an active pass", async () => {
  let now = 1_700_000_000_000;
  const mockChrome = createMockChrome([{ id: 1, url: "https://www.instagram.com/" }]);
  const controller = createController(mockChrome, () => now);

  await controller.handleInstalled();

  // Quiet Filmy Mode delivery grants 5 min pass even though default setting is 25 min
  const quietGrant = await controller.grantPass("instagram.com", { durationMinutes: 5 });
  assert.equal(quietGrant.alreadyActive, false);
  assert.equal(quietGrant.pass.durationMinutes, 5);
  assert.equal(quietGrant.pass.expiresAt, now + 5 * 60_000);
  assert.equal(mockChrome._state.badgeText, "5m");

  // Attempting a Full Filmy (25m) pass while 5m pass is still running must NOT top it up
  now += 60_000;
  const repeatGrant = await controller.grantPass("instagram.com", { durationMinutes: 25 });
  assert.equal(repeatGrant.alreadyActive, true);
  assert.equal(repeatGrant.pass.durationMinutes, 5);
  assert.equal(repeatGrant.pass.expiresAt, quietGrant.pass.expiresAt);
});

test("schema v1/v2/v3->v4 migration resets stale AGC baseline, updates URL, and supports timer overlay", async () => {
  let now = 1_700_000_000_000;
  const mockChrome = createMockChrome([]);
  // Seed legacy v1 settings (no settingsVersion, filmyMode.enabled: false)
  await mockChrome.storage.local.set({
    socialBlockSettings: {
      blockedSites: [
        { domain: "instagram.com", enabled: true },
        { domain: "x.com", enabled: true }
      ],
      passDurationMinutes: 15,
      neighborlyUrl: "https://neighborly.app",
      filmyMode: { enabled: false, baselineRms: 0.031, calibratedAt: 12345 },
      deckState: { queue: ["utha-le-re-baba"], lastCardId: "utha-le-re-baba", hasSeenFirstCard: true }
    }
  });

  const controller = createController(mockChrome, () => now);
  await controller.handleInstalled();

  const migrated = await getSettings(mockChrome);
  assert.equal(migrated.settingsVersion, 4);
  assert.equal(migrated.neighborlyUrl, "https://yourneighborly.com");
  assert.equal(migrated.filmyMode.enabled, true);
  assert.equal(migrated.filmyMode.allowBrowserSpeech, false);
  // Pre-v4 baseline reset once so raw un-AGC'd calibration runs cleanly
  assert.equal(migrated.filmyMode.baselineRms, null);
  assert.equal(migrated.passDurationMinutes, 15);
  assert.equal(migrated.blockedSites.length, 2);

  // v4 preserves calibrated baseline and explicit opt-out
  const v4Custom = normalizeSettings({
    settingsVersion: 4,
    neighborlyUrl: "https://yourneighborly.com/events",
    filmyMode: {
      enabled: false,
      allowBrowserSpeech: true,
      baselineRms: 0.045,
      calibratedAt: 999,
      minMinutes: 5,
      maxMinutes: 30,
      pttShortcut: "KeyV"
    }
  });
  assert.equal(v4Custom.settingsVersion, 4);
  assert.equal(v4Custom.neighborlyUrl, "https://yourneighborly.com/events");
  assert.equal(v4Custom.filmyMode.enabled, false);
  assert.equal(v4Custom.filmyMode.baselineRms, 0.045);
  assert.equal(v4Custom.filmyMode.minMinutes, 5);
  assert.equal(v4Custom.filmyMode.maxMinutes, 30);
  assert.equal(v4Custom.filmyMode.pttShortcut, "KeyV");

  // Default bounds and shortcut are populated when omitted
  assert.equal(migrated.filmyMode.minMinutes, 1);
  assert.equal(migrated.filmyMode.maxMinutes, 20);
  assert.equal(migrated.filmyMode.pttShortcut, "Space");

  const picked = await controller.pickCardForGate();
  assert.ok(BUILTIN_CARDS.some((card) => card.id === picked.card.id));
  assert.equal(picked.activeCardCount, BUILTIN_CARDS.length);

  const gateState = await controller.getGateState("instagram.com");
  assert.deepEqual(gateState.blockedDomains, ["instagram.com", "x.com"]);

  // Overlay injection only runs when an active pass exists for that tab's domain
  const injectedBefore = await controller.injectOverlayOnTab(5, "https://www.instagram.com/reel/abc/");
  assert.equal(injectedBefore, false);
  assert.equal(mockChrome._state.executedScripts.length, 0);

  await controller.grantPass("instagram.com", { durationMinutes: 10 });
  const passInfo = await controller.handleMessage({
    type: "GET_ACTIVE_PASS_FOR_DOMAIN",
    domain: "www.instagram.com"
  });
  assert.equal(passInfo.domain, "instagram.com");
  assert.equal(passInfo.pass.durationMinutes, 10);

  const injectedAfter = await controller.injectOverlayOnTab(5, "https://www.instagram.com/reel/abc/");
  assert.equal(injectedAfter, true);
  assert.deepEqual(mockChrome._state.executedScripts[0], {
    target: { tabId: 5 },
    files: ["content/timer-overlay.js"]
  });

  // CHECK_EXPIRY clears expired pass
  now += 11 * 60_000;
  await controller.handleMessage({ type: "CHECK_EXPIRY" });
  const expiredPass = await controller.handleMessage({
    type: "GET_ACTIVE_PASS_FOR_DOMAIN",
    domain: "instagram.com"
  });
  assert.equal(expiredPass.pass, null);
});
