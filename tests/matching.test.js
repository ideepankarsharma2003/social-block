import test from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_CARDS } from "../extension/lib/deck.js";
import {
  getProgressiveHint,
  isAnswerCorrect,
  isAnyTranscriptCorrect,
  normalizeAnswer
} from "../extension/lib/matching.js";

const uday = BUILTIN_CARDS.find((card) => card.id === "control-uday");

test("normalizeAnswer ignores case, extra spaces, and punctuation", () => {
  assert.equal(normalizeAnswer("  Control,  UDAY... Control!! "), "control uday control");
  assert.equal(normalizeAnswer("it's fine..."), "it s fine");
});

test("typed answers accept the full dialogue in either script", () => {
  assert.equal(isAnswerCorrect("control uday control", uday), true);
  assert.equal(isAnswerCorrect("CONTROL   Uday, CONTROL!!!", uday), true);
  assert.equal(isAnswerCorrect("कंट्रोल उदय कंट्रोल।", uday), true);

  for (const card of BUILTIN_CARDS) {
    assert.match(card.answers[0], /[a-z]/i, card.id);
    assert.ok(card.answers.some((answer) => /\p{Script=Devanagari}/u.test(answer)), card.id);
    for (const answer of card.answers) {
      assert.equal(isAnswerCorrect(answer, card), true, card.id);
    }
  }
});

test("no other built-in dialogue or the retired Raaz line unlocks a scene", () => {
  for (const card of BUILTIN_CARDS) {
    for (const other of BUILTIN_CARDS) {
      if (card.id === other.id) continue;
      for (const answer of other.answers) {
        assert.equal(isAnswerCorrect(answer, card), false, `${other.id} unlocked ${card.id}`);
      }
    }
    assert.equal(isAnswerCorrect("main barbaad hona chahta hoon", card), false, card.id);
    assert.equal(isAnswerCorrect("मैं बर्बाद होना चाहता हूँ", card), false, card.id);
  }
});

test("wrong, incomplete and empty guesses remain rejected", () => {
  assert.equal(isAnswerCorrect("", uday), false);
  assert.equal(isAnswerCorrect("   ", uday), false);
  assert.equal(isAnswerCorrect("main ghar jaana chahta hoon", uday), false);
  assert.equal(isAnswerCorrect("uday", uday), false);
});

test("progressive hints escalate across attempts without lockout", () => {
  const h1 = getProgressiveHint(uday, 1);
  const h2 = getProgressiveHint(uday, 2);
  const h3 = getProgressiveHint(uday, 3);

  assert.equal(h1, uday.hint);
  assert.ok(getProgressiveHint(uday, 4).includes(uday.answers[0]));
  assert.ok(h2.includes("3 words"));
  assert.ok(h2.includes("c______ u___ c______"));
  assert.ok(h3.includes("co_____ ud__ co_____"));
});

test("Hindi transcripts accept chandrabindu, anusvara and nukta variants", () => {
  const card = { answers: ["मैं तैयार हूँ", "मज़ा आया"] };
  assert.equal(isAnswerCorrect("मैं तैयार हूँ", card), true);
  assert.equal(isAnswerCorrect("मैं तैयार हूं।", card), true);
  assert.equal(isAnswerCorrect("मजा आया", card), true);
  assert.equal(isAnyTranscriptCorrect(["कुछ और", "मैं तैयार हूं"], card), true);
  assert.equal(isAnyTranscriptCorrect(["गलत लाइन", "कुछ भी"], card), false);
});
