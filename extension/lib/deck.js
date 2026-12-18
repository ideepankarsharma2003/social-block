import { isValidHttpUrl } from "./domains.js";

export const BUILTIN_CARDS = [
  {
    id: "main-barbaad",
    title: "dramatic rain confession",
    category: "bollywood",
    speechLang: "hi-IN",
    setup: "mere itne kareeb mat aao, main tumhe barbaad kar dungi — you opening reels at 1 am:",
    clue: "dramatic raaz movie dialogue before ruining your sleep schedule (5 words, starts with 'main...')",
    blankDisplay: "____ ______ ____ _____ ____",
    answers: [
      "main barbaad hona chahta hoon",
      "mai barbad hona chahta hu",
      "main barbad hona chahta hoon",
      "main barbaad hona chahta hu",
      "mai barbaad hona chahta hoon",
      "mai barbaad hona chahta hu",
      "mein barbaad hona chahta hoon",
      "mein barbad hona chahta hu",
      "main barbad hona chahta hu",
      "main barbaad hona chahta hun",
      "mai barbad hona chahta hun",
      "mai barbaad hona chahta hun",
      "main barbad hona chahta hun",
      "main barbaad hona chahta",
      "mai barbad hona chahta",
      "मैं बर्बाद होना चाहता हूँ",
      "मैं बर्बाद होना चाहता हूं",
      "मैं बरबाद होना चाहता हूँ",
      "मैं बरबाद होना चाहता हूं",
      "मे बर्बाद होना चाहता हूं",
      "मे बर्बाद होना चाहता हूँ"
    ],
    hint: "starts with 'main barbaad...' — iconic raaz (2002) dialogue.",
    image: "assets/cards/main-barbaad-raaz.jpg",
    fallbackImage: "assets/cards/main-barbaad.svg",
    faceOverlay: true,
    imageAlt: "Two-panel Raaz movie meme scene with Malini Sharma warning Aditya and Dino Morea replying calmly"
  }
];

/**
 * Merge enabled built-in cards and valid custom cards.
 * Guarantees at least one card is always returned.
 */
export function getActiveCards(customCards = [], disabledCardIds = []) {
  const disabled = new Set(Array.isArray(disabledCardIds) ? disabledCardIds : []);
  const activeBuiltins = BUILTIN_CARDS.filter((c) => !disabled.has(c.id));
  const activeCustom = (Array.isArray(customCards) ? customCards : []).filter(
    (c) => c && c.id && !disabled.has(c.id) && Array.isArray(c.answers) && c.answers.length > 0
  );
  const merged = [...activeBuiltins, ...activeCustom];
  return merged.length > 0 ? merged : [BUILTIN_CARDS[0]];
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

/**
 * Pick the next meme card using a shuffle-bag queue:
 * - On the very first challenge (hasSeenFirstCard === false), always serves
 *   'main-barbaad' if it is active, then seeds the remaining shuffled cards.
 * - Never repeats the exact same card back-to-back when more than 1 card exists.
 */
export function pickNextCard({
  cards,
  deckQueue = [],
  lastCardId = null,
  hasSeenFirstCard = false,
  rng = Math.random
}) {
  const pool = Array.isArray(cards) && cards.length > 0 ? cards : [BUILTIN_CARDS[0]];
  const byId = new Map(pool.map((c) => [c.id, c]));

  if (!hasSeenFirstCard && byId.has("main-barbaad")) {
    const first = byId.get("main-barbaad");
    const rest = shuffleIds(
      pool.filter((c) => c.id !== first.id).map((c) => c.id),
      rng
    );
    return {
      card: first,
      nextQueue: rest,
      nextLastCardId: first.id,
      hasSeenFirstCard: true
    };
  }

  let queue = (Array.isArray(deckQueue) ? deckQueue : []).filter((id) => byId.has(id));

  if (queue.length === 0) {
    queue = shuffleIds(
      pool.map((c) => c.id),
      rng
    );
    if (queue.length > 1 && queue[0] === lastCardId) {
      // Swap first element with a later element to avoid back-to-back repeats.
      const swapIdx = queue.length > 2 ? 1 + Math.floor(rng() * (queue.length - 1)) : 1;
      [queue[0], queue[swapIdx]] = [queue[swapIdx], queue[0]];
    }
  }

  const chosenId = queue[0];
  const nextQueue = queue.slice(1);
  return {
    card: byId.get(chosenId) || pool[0],
    nextQueue,
    nextLastCardId: chosenId,
    hasSeenFirstCard: true
  };
}

/** Validate and sanitize an image reference for a custom card. */
export function sanitizeCardImage(image) {
  if (typeof image !== "string") return "assets/cards/main-barbaad.svg";
  const trimmed = image.trim();
  if (!trimmed) return "assets/cards/main-barbaad.svg";
  if (
    trimmed.startsWith("assets/cards/") &&
    !trimmed.includes("..") &&
    /\.(svg|jpe?g|png|webp)$/i.test(trimmed)
  ) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) {
    return trimmed.length <= 450_000 ? trimmed : "assets/cards/main-barbaad.svg";
  }
  if (isValidHttpUrl(trimmed) && trimmed.startsWith("https://")) {
    return trimmed;
  }
  return "assets/cards/main-barbaad.svg";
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
