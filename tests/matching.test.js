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

test("typed answers accept English plus both scripts for Hindi", () => {
  assert.equal(isAnswerCorrect("control uday control", uday), true);
  assert.equal(isAnswerCorrect("CONTROL   Uday, CONTROL!!!", uday), true);
  assert.equal(isAnswerCorrect("कंट्रोल उदय कंट्रोल।", uday), true);

  for (const card of BUILTIN_CARDS) {
    assert.match(card.answers[0], /[a-z]/i, card.id);
    if (card.category === "bollywood") {
      assert.ok(card.answers.some((answer) => /\p{Script=Devanagari}/u.test(answer)), card.id);
    }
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

test("the revealed line matches typing, speech and the final progressive hint on every card", () => {
  for (const card of BUILTIN_CARDS) {
    const line = card.answers[0];
    assert.equal(getProgressiveHint(card, 4), `the line is “${line}”`);
    assert.ok(isAnswerCorrect(line.toUpperCase() + "!", card), card.id);
    assert.ok(isAnyTranscriptCorrect([line], card), card.id);
    assert.equal(isAnswerCorrect(line.split(" ")[0], card), false, card.id);
  }
});

test("a contraction is one word in the blanks and progressive hints", () => {
  const captain = BUILTIN_CARDS.find((c) => c.id === "captain");
  assert.equal(getProgressiveHint(captain, 2), "i__ t__ c______ n__ (4 words)");
  const dexter = BUILTIN_CARDS.find((c) => c.id === "dexter");
  assert.match(getProgressiveHint(dexter, 2), /3 words/);
});

test("spoken variants and punctuation work on English cards without mixing up short greetings", () => {
  const byId = (id) => BUILTIN_CARDS.find((c) => c.id === id);
  assert.ok(isAnswerCorrect("Tonight’s the night.", byId("dexter")));
  assert.ok(isAnswerCorrect("Tonight is the night", byId("dexter")));
  assert.ok(isAnswerCorrect("HOW YOU DOIN’?", byId("friends")));
  assert.ok(isAnswerCorrect("wait, wait, wait!", byId("punisher")));
  assert.ok(isAnswerCorrect("In an investigation, details matter.", byId("reacher")));
  assert.ok(isAnswerCorrect("Run, Barry, run!", byId("flash")));
  assert.ok(isAnswerCorrect("You have failed this city.", byId("arrow")));
  assert.equal(isAnswerCorrect("hello brother", byId("you")), false);
  assert.equal(isAnswerCorrect("hello you", byId("damon")), false);
});
