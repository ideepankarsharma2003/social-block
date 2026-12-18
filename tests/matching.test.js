import test from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_CARDS } from "../extension/lib/deck.js";
import {
  getProgressiveHint,
  isAnswerCorrect,
  isAnyTranscriptCorrect,
  normalizeAnswer
} from "../extension/lib/matching.js";

const firstCard = BUILTIN_CARDS[0];

test("normalizeAnswer ignores case, extra spaces, and punctuation", () => {
  assert.equal(
    normalizeAnswer("  Main   BARBAAD, hona chahta hoon!! "),
    "main barbaad hona chahta hoon"
  );
  assert.equal(normalizeAnswer("it's fine..."), "it s fine");
});

test("first card accepts canonical and explicitly listed Hinglish variants", () => {
  assert.equal(firstCard.id, "main-barbaad");
  assert.equal(isAnswerCorrect("main barbaad hona chahta hoon", firstCard), true);
  assert.equal(isAnswerCorrect("MAIN   BARBAAD HONA CHAHTA HOON!!!", firstCard), true);
  assert.equal(isAnswerCorrect("mai barbad hona chahta hu", firstCard), true);
  assert.equal(isAnswerCorrect("Mai Barbad Hona Chahta Hu.", firstCard), true);
  assert.equal(isAnswerCorrect("mein barbad hona chahta hu", firstCard), true);
});

test("wrong and empty guesses remain rejected", () => {
  assert.equal(isAnswerCorrect("", firstCard), false);
  assert.equal(isAnswerCorrect("   ", firstCard), false);
  assert.equal(isAnswerCorrect("main ghar jaana chahta hoon", firstCard), false);
  assert.equal(isAnswerCorrect("barbaad", firstCard), false);
});

test("progressive hints escalate across attempts without lockout", () => {
  const h1 = getProgressiveHint(firstCard, 1);
  const h2 = getProgressiveHint(firstCard, 2);
  const h3 = getProgressiveHint(firstCard, 3);

  assert.equal(h1, firstCard.hint);
  assert.ok(h2.includes("5 words"));
  assert.ok(h2.includes("m___"));
  assert.ok(h3.includes("ma__"));
});

test("Devanagari Hindi transcripts and chandrabindu/anusvara variants match accurately", () => {
  assert.equal(isAnswerCorrect("मैं बर्बाद होना चाहता हूँ", firstCard), true);
  assert.equal(isAnswerCorrect("मैं बर्बाद होना चाहता हूं।", firstCard), true);
  assert.equal(isAnswerCorrect("मैं बरबाद होना चाहता हूं", firstCard), true);

  assert.equal(
    isAnyTranscriptCorrect(["कुछ और", "मैं बर्बाद होना चाहता हूं"], firstCard),
    true
  );
  assert.equal(isAnyTranscriptCorrect(["गलत लाइन", "कुछ भी"], firstCard), false);
});
