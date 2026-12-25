import { getActiveCards, pickNextCard } from "./deck.js";
import {
  buildChallengeUrl,
  domainToMatchPatterns,
  extractDomainFromUrl,
  hostMatchesDomain,
  isValidHttpUrl,
  normalizeDomain
} from "./domains.js";
import { buildDynamicBlockRules, buildSessionAllowRules } from "./rules.js";
import {
  ensureDefaultSettings,
  getActivePasses,
  getSettings,
  ROTATION_KEY,
  saveActivePasses
} from "./storage.js";

const EXPIRE_ALARM_PREFIX = "expire:";
const BADGE_TICK_ALARM = "badge-tick";

/**
 * Create a self-contained background controller bound to a chrome-compatible API object
 * and a clock function (`nowFn`) for deterministic testing.
 */
export function createController(chromeApi = chrome, nowFn = () => Date.now()) {
  let queuePromise = Promise.resolve();

  function serialized(fn) {
    const run = queuePromise.then(fn, fn);
    queuePromise = run.catch(() => {});
    return run;
  }

  function getChallengeBaseUrl() {
    return chromeApi.runtime.getURL("challenge.html");
  }

  async function updateBadge(activePasses, now = nowFn()) {
    if (!chromeApi.action) return;
    const entries = Object.entries(activePasses || {}).filter(
      ([, pass]) => pass && typeof pass.expiresAt === "number" && pass.expiresAt > now
    );

    if (entries.length === 0) {
      await chromeApi.action.setBadgeText({ text: "" });
      await chromeApi.action.setTitle({ title: "Social Block" });
      return;
    }

    // Show shortest remaining time among active passes.
    entries.sort((a, b) => a[1].expiresAt - b[1].expiresAt);
    const [soonestDomain, soonestPass] = entries[0];
    const remainingMs = Math.max(0, soonestPass.expiresAt - now);
    const mins = Math.ceil(remainingMs / 60_000);
    const text = remainingMs < 60_000 ? "<1m" : `${mins}m`;

    await chromeApi.action.setBadgeBackgroundColor({ color: "#a3e635" });
    if (typeof chromeApi.action.setBadgeTextColor === "function") {
      await chromeApi.action.setBadgeTextColor({ color: "#13200f" });
    }
    await chromeApi.action.setBadgeText({ text });
    await chromeApi.action.setTitle({
      title: `Social Block · ${soonestDomain} unlocked (${text} left)`
    });
  }

  async function ensureBadgeTickAlarm(activePasses, now = nowFn()) {
    if (!chromeApi.alarms) return;
    const hasActive = Object.values(activePasses || {}).some(
      (p) => p && typeof p.expiresAt === "number" && p.expiresAt > now
    );
    if (hasActive) {
      chromeApi.alarms.create(BADGE_TICK_ALARM, { periodInMinutes: 0.5 });
    } else {
      await chromeApi.alarms.clear(BADGE_TICK_ALARM);
    }
  }

  async function syncRulesInternal() {
    const now = nowFn();
    const settings = await getSettings(chromeApi);
    const activePasses = await getActivePasses(chromeApi);
    const challengeBaseUrl = getChallengeBaseUrl();

    const desiredDynamic = buildDynamicBlockRules(settings.blockedSites, challengeBaseUrl);
    const existingDynamic = await chromeApi.declarativeNetRequest.getDynamicRules();
    await chromeApi.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingDynamic.map((r) => r.id),
      addRules: desiredDynamic
    });

    const desiredSession = buildSessionAllowRules(activePasses, settings.blockedSites, now);
    const existingSession = await chromeApi.declarativeNetRequest.getSessionRules();
    await chromeApi.declarativeNetRequest.updateSessionRules({
      removeRuleIds: existingSession.map((r) => r.id),
      addRules: desiredSession
    });

    await updateBadge(activePasses, now);
    return { settings, activePasses };
  }

  async function sweepDomainTabs(domain) {
    const normalized = normalizeDomain(domain);
    if (!normalized || !chromeApi.tabs) return;
    const challengeBaseUrl = getChallengeBaseUrl();
    const patterns = domainToMatchPatterns(normalized);
    const tabs = await chromeApi.tabs.query({ url: patterns });

    for (const tab of tabs) {
      if (!tab || typeof tab.id !== "number" || !isValidHttpUrl(tab.url)) continue;
      const gateUrl = buildChallengeUrl(challengeBaseUrl, tab.url);
      await chromeApi.tabs.update(tab.id, { url: gateUrl });
    }
  }

  async function enforceExpiredPassesInternal() {
    const now = nowFn();
    const settings = await getSettings(chromeApi);
    const enabledSet = new Set(
      settings.blockedSites.filter((s) => s.enabled).map((s) => normalizeDomain(s.domain))
    );
    const currentPasses = await getActivePasses(chromeApi);
    const nextPasses = {};
    const expiredEnabledDomains = [];
    const removedDomains = [];

    for (const [rawDomain, pass] of Object.entries(currentPasses)) {
      const domain = normalizeDomain(rawDomain);
      if (!domain) continue;

      const isEnabled = enabledSet.has(domain);
      const isValidPass = pass && typeof pass.expiresAt === "number" && pass.expiresAt > now;

      if (isEnabled && isValidPass) {
        nextPasses[domain] = pass;
      } else {
        removedDomains.push(domain);
        if (isEnabled) {
          expiredEnabledDomains.push(domain);
        }
      }
    }

    if (removedDomains.length > 0) {
      await saveActivePasses(nextPasses, chromeApi);
      if (chromeApi.alarms) {
        for (const domain of removedDomains) {
          await chromeApi.alarms.clear(`${EXPIRE_ALARM_PREFIX}${domain}`);
        }
      }
    }

    await syncRulesInternal();
    await ensureBadgeTickAlarm(nextPasses, now);

    for (const domain of expiredEnabledDomains) {
      await sweepDomainTabs(domain);
    }

    return { settings, activePasses: nextPasses, expiredDomains: expiredEnabledDomains };
  }

  async function handleInstalled() {
    return serialized(async () => {
      const settings = await ensureDefaultSettings(chromeApi);
      await syncRulesInternal();
      const activePasses = await getActivePasses(chromeApi);
      for (const site of settings.blockedSites) {
        if (site.enabled && !activePasses[site.domain]) {
          await sweepDomainTabs(site.domain);
        }
      }
    });
  }

  async function handleStartup() {
    return serialized(async () => {
      await ensureDefaultSettings(chromeApi);
      // Clear any active passes on browser startup so quitting ends any pass.
      await saveActivePasses({}, chromeApi);
      if (chromeApi.alarms) {
        await chromeApi.alarms.clearAll();
      }
      const { settings } = await syncRulesInternal();
      for (const site of settings.blockedSites) {
        if (site.enabled) {
          await sweepDomainTabs(site.domain);
        }
      }
    });
  }

  async function enforceExpiredPasses() {
    return serialized(() => enforceExpiredPassesInternal());
  }

  async function getGateState(rawDomain) {
    return serialized(async () => {
      const domain = normalizeDomain(rawDomain);
      const { settings, activePasses } = await enforceExpiredPassesInternal();
      const isBlocked = Boolean(
        domain && settings.blockedSites.some((s) => s.domain === domain && s.enabled)
      );
      const activePass = domain ? activePasses[domain] || null : null;
      const blockedDomains = settings.blockedSites
        .filter((s) => s.enabled)
        .map((s) => s.domain);
      return {
        domain,
        isBlocked,
        activePass,
        blockedDomains,
        settings: {
          passDurationMinutes: settings.passDurationMinutes,
          neighborlyEnabled: settings.neighborlyEnabled,
          neighborlyUrl: settings.neighborlyUrl,
          filmyMode: settings.filmyMode
        }
      };
    });
  }

  async function pickCardForGate({ excludeCardId = null } = {}) {
    return serialized(async () => {
      // Draws should never rewrite options, reset another tab’s voice UI, or
      // carry forward the old single-scene queue from settings.deckState.
      const [settings, stored] = await Promise.all([
        getSettings(chromeApi),
        chromeApi.storage.local.get(ROTATION_KEY)
      ]);
      const activeCards = getActiveCards(settings.customCards, settings.disabledCardIds, settings);
      const rotation = stored[ROTATION_KEY] || {};
      const ids = activeCards.map((c) => c.id);
      const sameDeck = Array.isArray(rotation.ids) && rotation.ids.length === ids.length &&
        ids.every((id, i) => id === rotation.ids[i]);
      const picked = pickNextCard({
        cards: activeCards,
        deckQueue: sameDeck ? rotation.queue : [],
        lastCardId: rotation.lastCardId,
        excludeCardId
      });
      await chromeApi.storage.local.set({
        [ROTATION_KEY]: { ids, queue: picked.nextQueue, lastCardId: picked.nextLastCardId }
      });

      return {
        card: picked.card,
        activeCardCount: activeCards.length,
        position: activeCards.length - picked.nextQueue.length
      };
    });
  }

  function findMatchingPass(activePasses, rawDomain, now = nowFn()) {
    const host = normalizeDomain(rawDomain);
    if (!host || !activePasses) return null;
    for (const [passDomain, pass] of Object.entries(activePasses)) {
      if (
        pass &&
        typeof pass.expiresAt === "number" &&
        pass.expiresAt > now &&
        hostMatchesDomain(host, passDomain)
      ) {
        return { domain: passDomain, pass };
      }
    }
    return null;
  }

  async function injectOverlayOnTab(tabId, tabUrl) {
    if (typeof tabId !== "number" || !isValidHttpUrl(tabUrl)) return false;
    if (typeof chromeApi.scripting?.executeScript !== "function") return false;
    const domain = extractDomainFromUrl(tabUrl);
    if (!domain) return false;

    const activePasses = await getActivePasses(chromeApi);
    const match = findMatchingPass(activePasses, domain, nowFn());
    if (!match) return false;

    try {
      await chromeApi.scripting.executeScript({
        target: { tabId },
        files: ["content/timer-overlay.js"]
      });
      return true;
    } catch {
      return false;
    }
  }

  async function getActivePassForDomain(rawDomain) {
    return serialized(async () => {
      const { activePasses } = await enforceExpiredPassesInternal();
      const match = findMatchingPass(activePasses, rawDomain, nowFn());
      return match || { domain: null, pass: null };
    });
  }

  async function grantPass(rawDomain, { durationMinutes: requestedMinutes } = {}) {
    return serialized(async () => {
      const domain = normalizeDomain(rawDomain);
      if (!domain) {
        throw new Error("Invalid domain for pass grant.");
      }

      const { settings, activePasses } = await enforceExpiredPassesInternal();
      const now = nowFn();

      // If a valid pass is already active for this domain, share its clock — never restart or top up.
      const existing = activePasses[domain];
      if (existing && existing.expiresAt > now) {
        return { pass: existing, alreadyActive: true };
      }

      const override = Number(requestedMinutes);
      const durationMinutes =
        Number.isFinite(override) && override >= 1 && override <= 120
          ? Math.round(override)
          : settings.passDurationMinutes;
      const pass = {
        startedAt: now,
        expiresAt: now + durationMinutes * 60_000,
        durationMinutes
      };

      const nextPasses = { ...activePasses, [domain]: pass };
      await saveActivePasses(nextPasses, chromeApi);
      await syncRulesInternal();

      if (chromeApi.alarms) {
        chromeApi.alarms.create(`${EXPIRE_ALARM_PREFIX}${domain}`, {
          when: pass.expiresAt
        });
      }
      await ensureBadgeTickAlarm(nextPasses, now);

      return { pass, alreadyActive: false };
    });
  }

  async function lockNow(rawDomain) {
    return serialized(async () => {
      const domain = normalizeDomain(rawDomain);
      const currentPasses = await getActivePasses(chromeApi);
      const targets = domain ? [domain] : Object.keys(currentPasses);

      const nextPasses = { ...currentPasses };
      for (const d of targets) {
        delete nextPasses[d];
        if (chromeApi.alarms) {
          await chromeApi.alarms.clear(`${EXPIRE_ALARM_PREFIX}${d}`);
        }
      }

      await saveActivePasses(nextPasses, chromeApi);
      await syncRulesInternal();
      await ensureBadgeTickAlarm(nextPasses, nowFn());

      for (const d of targets) {
        await sweepDomainTabs(d);
      }

      return { lockedDomains: targets };
    });
  }

  async function syncSites({ addedDomains = [], removedDomains = [] } = {}) {
    return serialized(async () => {
      const currentPasses = await getActivePasses(chromeApi);
      const nextPasses = { ...currentPasses };
      let changedPasses = false;

      for (const raw of removedDomains) {
        const d = normalizeDomain(raw);
        if (d && nextPasses[d]) {
          delete nextPasses[d];
          changedPasses = true;
          if (chromeApi.alarms) {
            await chromeApi.alarms.clear(`${EXPIRE_ALARM_PREFIX}${d}`);
          }
        }
      }

      if (changedPasses) {
        await saveActivePasses(nextPasses, chromeApi);
      }

      const { settings, activePasses } = await enforceExpiredPassesInternal();
      const enabledSet = new Set(
        settings.blockedSites.filter((s) => s.enabled).map((s) => s.domain)
      );

      for (const raw of addedDomains) {
        const d = normalizeDomain(raw);
        if (d && enabledSet.has(d) && !activePasses[d]) {
          await sweepDomainTabs(d);
        }
      }

      return { settings, activePasses };
    });
  }

  async function getPopupState() {
    return serialized(async () => {
      const { settings, activePasses } = await enforceExpiredPassesInternal();
      return { settings, activePasses };
    });
  }

  async function handleMessage(message) {
    if (!message || typeof message.type !== "string") {
      return { ok: false, error: "Invalid message" };
    }

    switch (message.type) {
      case "GET_GATE_STATE":
        return { ok: true, ...(await getGateState(message.domain)) };
      case "PICK_NEXT_CARD":
        return {
          ok: true,
          ...(await pickCardForGate({ excludeCardId: message.excludeCardId || null }))
        };
      case "GRANT_PASS":
        return {
          ok: true,
          ...(await grantPass(message.domain, {
            durationMinutes: message.durationMinutes
          }))
        };
      case "LOCK_NOW":
        return { ok: true, ...(await lockNow(message.domain)) };
      case "SYNC_SITES":
        return {
          ok: true,
          ...(await syncSites({
            addedDomains: message.addedDomains || [],
            removedDomains: message.removedDomains || []
          }))
        };
      case "GET_POPUP_STATE":
        return { ok: true, ...(await getPopupState()) };
      case "GET_ACTIVE_PASS_FOR_DOMAIN":
        return { ok: true, ...(await getActivePassForDomain(message.domain)) };
      case "CHECK_EXPIRY":
        await enforceExpiredPasses();
        return { ok: true };
      default:
        return { ok: false, error: `Unknown message type: ${message.type}` };
    }
  }

  return {
    handleInstalled,
    handleStartup,
    enforceExpiredPasses,
    getGateState,
    getActivePassForDomain,
    injectOverlayOnTab,
    pickCardForGate,
    grantPass,
    lockNow,
    syncSites,
    getPopupState,
    handleMessage,
    syncRules: () => serialized(() => syncRulesInternal()),
    sweepDomainTabs
  };
}
