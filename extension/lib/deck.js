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

export function getActiveCards(customCards = [], disabledCardIds = []) {
  const disabled = new Set(Array.isArray(disabledCardIds) ? disabledCardIds : []);
  const cards = [...BUILTIN_CARDS, ...getNewCustomCards(customCards)];
  const enabled = cards.filter((c) => !disabled.has(c.id));
  // Keep the gate usable with a legacy all-disabled configuration.
  return enabled.length ? enabled : [BUILTIN_CARDS[0]];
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
      : "type the missing meme dialogue to unlock";
  const setup =
    typeof raw.setup === "string" && raw.setup.trim()
      ? raw.setup.trim().slice(0, 180)
      : "you opened a blocked feed on autopilot:";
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
