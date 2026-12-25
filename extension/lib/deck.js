import { isValidHttpUrl } from "./domains.js";
import { BUILTIN_CARDS } from "./scenes.js";

export { BUILTIN_CARDS };

export const DEFAULT_CARD_IMAGE = "assets/cards/main-barbaad.svg";

/** A pack import must not shadow a built-in or add the same card twice. */
export function getNewCustomCards(candidates, existing = []) {
  const seen = new Set([...BUILTIN_CARDS, ...existing].map((c) => c.id));
  return (Array.isArray(candidates) ? candidates : []).filter((c) => {
    if (!c?.id || seen.has(c.id) || !Array.isArray(c.answers) || !c.answers.length) return false;
    seen.add(c.id);
    return true;
  });
}

// Preferences narrow the pool without changing the user's individual switches.
export function normalizeDeckPreferences({ scenePreference, customMode } = {}) {
  return {
    scenePreference: ["bollywood", "hollywood"].includes(scenePreference) ? scenePreference : "both",
    customMode: ["only", "off"].includes(customMode) ? customMode : "mix"
  };
}

export function getDeckCards(customCards = [], preferences = {}) {
  const { scenePreference, customMode } = normalizeDeckPreferences(preferences);
  const custom = customMode === "off" ? [] : getNewCustomCards(customCards);
  if (customMode === "only" && custom.length) return custom;
  const builtins = BUILTIN_CARDS.filter((card) =>
    scenePreference === "both" || card.category === scenePreference
  );
  return [...builtins, ...custom];
}

export function getActiveCards(customCards = [], disabledCardIds = [], preferences = {}) {
  const disabled = new Set(Array.isArray(disabledCardIds) ? disabledCardIds : []);
  const cards = getDeckCards(customCards, preferences);
  const enabled = cards.filter((c) => !disabled.has(c.id));
  // An older configuration may have every scene in the new selection off.
  return enabled.length ? enabled : [cards[0]];
}

/** Fisher-Yates shuffle returning a new array. */
export function shuffleIds(ids, rng = Math.random) {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Deal every enabled scene once, then reshuffle. A tab can show an older
 * scene than the last draw when other tabs have opened in the meantime. */
export function pickNextCard({
  cards,
  deckQueue = [],
  lastCardId = null,
  excludeCardId = null,
  rng = Math.random
}) {
  const pool = Array.isArray(cards) && cards.length ? cards : [BUILTIN_CARDS[0]];
  const byId = new Map(pool.map((card) => [card.id, card]));
  let queue = [...new Set(Array.isArray(deckQueue) ? deckQueue : [])]
    .filter((id) => byId.has(id) && id !== lastCardId);

  if (!queue.length || (queue.length === 1 && queue[0] === excludeCardId)) {
    queue = shuffleIds([...byId.keys()], rng);
  }

  // Move a conflict to later in the round instead of discarding that card.
  let index = queue.findIndex((id) => id !== lastCardId && id !== excludeCardId);
  // With two cards and two tabs, prefer changing the scene in this tab.
  if (index < 0) index = queue.findIndex((id) => id !== excludeCardId);
  const [chosenId] = queue.splice(Math.max(0, index), 1);
  return { card: byId.get(chosenId), nextQueue: queue, nextLastCardId: chosenId };
}

/** Validate and sanitize an image reference for a custom card. */
export function sanitizeCardImage(image) {
  if (typeof image !== "string") return DEFAULT_CARD_IMAGE;
  const trimmed = image.trim();
  if (!trimmed) return DEFAULT_CARD_IMAGE;
  if (
    trimmed.startsWith("assets/cards/") &&
    !trimmed.includes("..") &&
    /\.(svg|jpe?g|png|webp)$/i.test(trimmed)
  ) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) {
    return trimmed.length <= 450_000 ? trimmed : DEFAULT_CARD_IMAGE;
  }
  if (isValidHttpUrl(trimmed) && trimmed.startsWith("https://")) {
    return trimmed;
  }
  return DEFAULT_CARD_IMAGE;
}

// Rebuild direct links from the media ID only. Sharing tags can identify the
// sender, and a youtu.be redirect would hide YouTube from the blocklist note.
function parseSceneLink(value) {
  if (typeof value !== "string" || value.length > 512) return null;
  const match = /^https:\/\/([a-z.]+)(\/[\w/-]+)(?:\?([^#\s]*))?$/i.exec(value.trim());
  if (!match) return null;
  const host = match[1].toLowerCase();
  const path = match[2];
  const params = new URLSearchParams(match[3]);
  const only = (...keys) => [...params.keys()].every((key) => keys.includes(key));

  if (host === "tenor.com" && /^\/view\/[\w-]+-gif-\d+$/.test(path) && only()) {
    return { url: `https://tenor.com${path}`, label: "View GIF on Tenor" };
  }
  if (host === "instagram.com" || host === "www.instagram.com") {
    const reel = /^\/reels?\/([\w-]{5,32})\/?$/.exec(path);
    if (!reel || !only("igsh", "igshid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term")) {
      return null;
    }
    return { url: `https://www.instagram.com/reel/${reel[1]}/`, label: "Watch Reel on Instagram" };
  }

  const youtube = ["www.youtube.com", "youtube.com", "m.youtube.com"].includes(host);
  const sharingTags = ["si", "feature", "t", "start"];
  if (youtube && path === "/watch" && only("v", ...sharingTags)) {
    const ids = params.getAll("v");
    if (ids.length === 1 && /^[\w-]{11}$/.test(ids[0])) {
      return { url: `https://www.youtube.com/watch?v=${ids[0]}`, label: "Watch scene on YouTube" };
    }
  }
  if (!only(...sharingTags)) return null;
  const short = /^\/shorts\/([\w-]{11})\/?$/.exec(path);
  if (youtube && short) {
    return { url: `https://www.youtube.com/shorts/${short[1]}`, label: "Watch Short on YouTube" };
  }
  const video = /^\/([\w-]{11})\/?$/.exec(path);
  if (host === "youtu.be" && video) {
    return { url: `https://www.youtube.com/watch?v=${video[1]}`, label: "Watch scene on YouTube" };
  }
  return null;
}

export function sanitizeSceneUrl(value) {
  return parseSceneLink(value)?.url ?? null;
}

export function getSceneLinkLabel(value) {
  return parseSceneLink(value)?.label ?? "";
}

/** Validate and normalize a custom or imported card object. Returns null if invalid. */
export function validateCardPayload(raw, fallbackIndex = 0) {
  if (!raw || typeof raw !== "object") return null;

  const answers = Array.isArray(raw.answers)
    ? raw.answers.map((a) => (typeof a === "string" ? a.trim() : "")).filter(Boolean)
    : [];
  if (answers.length === 0) return null;

  const title =
    typeof raw.title === "string" && raw.title.trim()
      ? raw.title.trim().slice(0, 80)
      : `custom meme ${fallbackIndex + 1}`;
  const clue =
    typeof raw.clue === "string" && raw.clue.trim()
      ? raw.clue.trim().slice(0, 220)
      : "Use Show hint to see the line for this card.";
  const setup =
    typeof raw.setup === "string" && raw.setup.trim()
      ? raw.setup.trim().slice(0, 180)
      : "you opened a blocked feed on autopilot";
  const hint =
    typeof raw.hint === "string" && raw.hint.trim()
      ? raw.hint.trim().slice(0, 180)
      : `${answers[0].split(/\s+/).length} words`;

  const idSlug =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, "-")
          .slice(0, 48)
      : `custom-${Date.now()}-${fallbackIndex}`;

  const blankDisplay =
    typeof raw.blankDisplay === "string" && raw.blankDisplay.trim()
      ? raw.blankDisplay.trim()
      : answers[0]
          .split(/\s+/)
          .map((w) => "_".repeat(Math.max(2, w.length)))
          .join(" ");

  return {
    id: idSlug,
    title,
    category: "custom",
    speechLang: raw.speechLang === "en-US" ? "en-US" : "hi-IN",
    sceneUrl: sanitizeSceneUrl(raw.sceneUrl),
    setup,
    clue,
    blankDisplay,
    answers,
    hint,
    image: sanitizeCardImage(raw.image),
    imageAlt:
      typeof raw.imageAlt === "string" && raw.imageAlt.trim()
        ? raw.imageAlt.trim().slice(0, 160)
        : `Meme prompt illustration for ${title}`,
    isCustom: true
  };
}

/** Parse a JSON meme pack (either an array of cards or { cards: [...] }). */
export function parseImportedPack(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid JSON file.");
  }

  const rawList = Array.isArray(parsed) ? parsed : parsed?.cards;
  if (!Array.isArray(rawList)) {
    throw new Error("JSON must be an array of cards or an object with a 'cards' array.");
  }

  const cards = [];
  for (let i = 0; i < rawList.length; i++) {
    const valid = validateCardPayload(rawList[i], i);
    if (valid) {
      cards.push(valid);
    }
  }

  if (cards.length === 0) {
    throw new Error("No valid meme cards found (each card needs a non-empty 'answers' array).");
  }
  return cards;
}
