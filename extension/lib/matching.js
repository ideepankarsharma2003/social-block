/**
 * Normalize a typed guess, accepted answer, or speech transcript:
 * - NFKC unicode normalization (keeps Devanagari vowel signs intact)
 * - strip Devanagari nukta and unify chandrabindu -> anusvara (हूँ === हूं)
 * - strip Latin combining diacritics
 * - lowercase
 * - replace non-letter/non-mark/non-number punctuation with spaces
 * - collapse whitespace and trim
 */
export function normalizeAnswer(text) {
  if (typeof text !== "string") return "";
  return text
    .normalize("NFKC")
    .replace(/\u093c/g, "")
    .replace(/\u0901/g, "\u0902")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Return true if the user's guess matches any explicitly accepted answer variant
 * on the card (case, extra spaces, and punctuation ignored).
 */
export function isAnswerCorrect(guess, card) {
  const normalizedGuess = normalizeAnswer(guess);
  if (!normalizedGuess || !card || !Array.isArray(card.answers)) {
    return false;
  }
  return card.answers.some((variant) => normalizeAnswer(variant) === normalizedGuess);
}

/**
 * Return true if any transcript alternative from on-device speech recognition
 * matches an accepted answer on the card.
 */
export function isAnyTranscriptCorrect(transcripts, card) {
  if (!Array.isArray(transcripts)) return false;
  return transcripts.some((t) => typeof t === "string" && isAnswerCorrect(t, card));
}

/**
 * Build a progressive hint without ever punishing or locking out the user.
 * - Attempt 1: gentle contextual clue from the card
 * - Attempt 2: first-letter + underscore word mask + word count
 * - Attempt 3: stronger reveal (first two letters per long word) + hint
 * - Attempt 4+: teach an unfamiliar movie line, still requiring a correct response
 */
export function getProgressiveHint(card, wrongAttempts) {
  // Match the blanks and word count on the card. Normalizing first would
  // split contractions like "I'm" and "tonight's" into two words.
  const canonical = card?.answers?.[0]?.trim() || "";
  const words = canonical ? canonical.toLowerCase().split(/\s+/) : [];
  const baseHint = card?.hint || "think of the exact dialogue.";

  if (wrongAttempts <= 1 || words.length === 0) {
    return baseHint;
  }

  if (wrongAttempts === 2) {
    const mask = words
      .map((w) => (w.length <= 1 ? w : `${w[0]}${"_".repeat(w.length - 1)}`))
      .join(" ");
    return `${mask} (${words.length} ${words.length === 1 ? "word" : "words"})`;
  }

  if (wrongAttempts >= 4 && (card.category === "bollywood" || card.category === "hollywood")) {
    return `the line is “${card.answers[0]}”`;
  }

  const strongerMask = words
    .map((w) => {
      if (w.length <= 2) return w;
      return `${w.slice(0, 2)}${"_".repeat(w.length - 2)}`;
    })
    .join(" ");
  return `${baseHint} · pattern: ${strongerMask}`;
}
