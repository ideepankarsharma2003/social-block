import { normalizeDomain } from "./domains.js";
import {
  DEFAULT_FILMY_MAX_MINUTES,
  DEFAULT_FILMY_MIN_MINUTES,
  normalizeFilmyMinuteBounds
} from "./filmy.js";
import { DEFAULT_PTT_SHORTCUT, normalizePttShortcut } from "./shortcut.js";

export const SETTINGS_KEY = "socialBlockSettings";
export const ACTIVE_PASSES_KEY = "activePasses";
export const SETTINGS_SCHEMA_VERSION = 4;

export const DEFAULT_SETTINGS = {
  settingsVersion: SETTINGS_SCHEMA_VERSION,
  blockedSites: [{ domain: "instagram.com", enabled: true }],
  passDurationMinutes: 25,
  neighborlyEnabled: true,
  neighborlyUrl: "https://yourneighborly.com",
  customCards: [],
  disabledCardIds: [],
  deckState: {
    queue: [],
    lastCardId: null,
    hasSeenFirstCard: false
  },
  filmyMode: {
    enabled: true,
    allowBrowserSpeech: false,
    baselineRms: null,
    calibratedAt: null,
    minMinutes: DEFAULT_FILMY_MIN_MINUTES,
    maxMinutes: DEFAULT_FILMY_MAX_MINUTES,
    pttShortcut: DEFAULT_PTT_SHORTCUT
  }
};

/** Merge stored settings safely with defaults and migrate v1/v2/v3 -> v4 once. */
export function normalizeSettings(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const hasStoredObject = Boolean(raw && typeof raw === "object");
  const isLegacyV1 =
    hasStoredObject && (typeof base.settingsVersion !== "number" || base.settingsVersion < 2);
  const isLegacyPreV3 =
    hasStoredObject && (typeof base.settingsVersion !== "number" || base.settingsVersion < 3);
  const isLegacyPreV4 =
    hasStoredObject && (typeof base.settingsVersion !== "number" || base.settingsVersion < 4);

  const blockedSites = [];
  const seen = new Set();
  const rawSites = Array.isArray(base.blockedSites)
    ? base.blockedSites
    : DEFAULT_SETTINGS.blockedSites;

  for (const item of rawSites) {
    const domain = normalizeDomain(typeof item === "string" ? item : item?.domain);
    if (!domain || seen.has(domain)) continue;
    seen.add(domain);
    blockedSites.push({
      domain,
      enabled: typeof item === "object" ? item.enabled !== false : true
    });
  }

  const rawDuration = Number(base.passDurationMinutes);
  const passDurationMinutes =
    Number.isFinite(rawDuration) && rawDuration >= 1 && rawDuration <= 120
      ? Math.round(rawDuration)
      : DEFAULT_SETTINGS.passDurationMinutes;

  const neighborlyEnabled =
    typeof base.neighborlyEnabled === "boolean"
      ? base.neighborlyEnabled
      : DEFAULT_SETTINGS.neighborlyEnabled;

  let neighborlyUrl =
    typeof base.neighborlyUrl === "string" && base.neighborlyUrl.startsWith("https://")
      ? base.neighborlyUrl.trim()
      : DEFAULT_SETTINGS.neighborlyUrl;

  if (isLegacyPreV3 && neighborlyUrl === "https://neighborly.app") {
    neighborlyUrl = "https://yourneighborly.com";
  }

  const customCards = Array.isArray(base.customCards) ? base.customCards : [];
  const disabledCardIds = Array.isArray(base.disabledCardIds)
    ? base.disabledCardIds.filter((id) => typeof id === "string")
    : [];

  const rawDeck = base.deckState && typeof base.deckState === "object" ? base.deckState : {};
  const deckState = isLegacyV1
    ? { queue: [], lastCardId: null, hasSeenFirstCard: false }
    : {
        queue: Array.isArray(rawDeck.queue) ? rawDeck.queue : [],
        lastCardId: typeof rawDeck.lastCardId === "string" ? rawDeck.lastCardId : null,
        hasSeenFirstCard: Boolean(rawDeck.hasSeenFirstCard)
      };

  const rawFilmy = base.filmyMode && typeof base.filmyMode === "object" ? base.filmyMode : {};
  const rawBaseline = Number(rawFilmy.baselineRms);
  const filmyEnabled = isLegacyV1
    ? true
    : typeof rawFilmy.enabled === "boolean"
      ? rawFilmy.enabled
      : DEFAULT_SETTINGS.filmyMode.enabled;

  const bounds = normalizeFilmyMinuteBounds(rawFilmy.minMinutes, rawFilmy.maxMinutes);
  const filmyMode = {
    enabled: filmyEnabled,
    allowBrowserSpeech: Boolean(rawFilmy.allowBrowserSpeech),
    baselineRms: isLegacyPreV4
      ? null
      : Number.isFinite(rawBaseline) && rawBaseline > 0 && rawBaseline <= 1
        ? rawBaseline
        : null,
    calibratedAt: isLegacyPreV4
      ? null
      : typeof rawFilmy.calibratedAt === "number" && Number.isFinite(rawFilmy.calibratedAt)
        ? rawFilmy.calibratedAt
        : null,
    minMinutes: bounds.minMinutes,
    maxMinutes: bounds.maxMinutes,
    pttShortcut: normalizePttShortcut(rawFilmy.pttShortcut)
  };

  return {
    settingsVersion: SETTINGS_SCHEMA_VERSION,
    blockedSites,
    passDurationMinutes,
    neighborlyEnabled,
    neighborlyUrl,
    customCards,
    disabledCardIds,
    deckState,
    filmyMode
  };
}

export async function getSettings(chromeApi = chrome) {
  const data = await chromeApi.storage.local.get(SETTINGS_KEY);
  const raw = data?.[SETTINGS_KEY];
  const normalized = normalizeSettings(raw);
  if (raw && (typeof raw.settingsVersion !== "number" || raw.settingsVersion < SETTINGS_SCHEMA_VERSION)) {
    await chromeApi.storage.local.set({ [SETTINGS_KEY]: normalized });
  }
  return normalized;
}

export async function saveSettings(partialOrFull, chromeApi = chrome) {
  const current = await getSettings(chromeApi);
  const merged = normalizeSettings({
    ...current,
    ...partialOrFull,
    settingsVersion: SETTINGS_SCHEMA_VERSION
  });
  await chromeApi.storage.local.set({ [SETTINGS_KEY]: merged });
  return merged;
}

export async function ensureDefaultSettings(chromeApi = chrome) {
  const data = await chromeApi.storage.local.get(SETTINGS_KEY);
  const raw = data?.[SETTINGS_KEY];
  if (!raw || typeof raw.settingsVersion !== "number" || raw.settingsVersion < SETTINGS_SCHEMA_VERSION) {
    const migrated = normalizeSettings(raw || DEFAULT_SETTINGS);
    await chromeApi.storage.local.set({ [SETTINGS_KEY]: migrated });
    return migrated;
  }
  return normalizeSettings(raw);
}

export async function getActivePasses(chromeApi = chrome) {
  const storageArea = chromeApi.storage.session || chromeApi.storage.local;
  const data = await storageArea.get(ACTIVE_PASSES_KEY);
  const raw = data?.[ACTIVE_PASSES_KEY];
  return raw && typeof raw === "object" ? raw : {};
}

export async function saveActivePasses(passes, chromeApi = chrome) {
  const storageArea = chromeApi.storage.session || chromeApi.storage.local;
  await storageArea.set({ [ACTIVE_PASSES_KEY]: passes || {} });
  return passes || {};
}
