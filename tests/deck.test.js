import test from "node:test";
import assert from "node:assert/strict";
import {
  BUILTIN_CARDS,
  getActiveCards,
  parseImportedPack,
  pickNextCard,
  validateCardPayload
} from "../extension/lib/deck.js";

test("built-in deck has only the single Raaz main-barbaad card and serves it first", () => {
  assert.equal(BUILTIN_CARDS.length, 1);
  assert.equal(BUILTIN_CARDS[0].id, "main-barbaad");
  assert.equal(BUILTIN_CARDS[0].image, "assets/cards/main-barbaad-raaz.jpg");

  const res = pickNextCard({
    cards: BUILTIN_CARDS,
    deckQueue: [],
    lastCardId: null,
    hasSeenFirstCard: false
  });
  assert.equal(res.card.id, "main-barbaad");
  assert.equal(res.hasSeenFirstCard, true);
  assert.equal(res.nextQueue.length, 0);
});

test("shuffle bag visits all cards without repeating back-to-back across bag boundaries", () => {
  const custom1 = validateCardPayload({ id: "custom-a", clue: "a", answers: ["alpha"] });
  const custom2 = validateCardPayload({ id: "custom-b", clue: "b", answers: ["beta"] });
  const multiDeck = [BUILTIN_CARDS[0], custom1, custom2];

  let state = {
    deckQueue: [],
    lastCardId: null,
    hasSeenFirstCard: false
  };

  const seenFirstCycle = [];
  for (let i = 0; i < multiDeck.length; i++) {
    const picked = pickNextCard({
      cards: multiDeck,
      deckQueue: state.deckQueue,
      lastCardId: state.lastCardId,
      hasSeenFirstCard: state.hasSeenFirstCard
    });
    assert.notEqual(picked.card.id, state.lastCardId);
    seenFirstCycle.push(picked.card.id);
    state = {
      deckQueue: picked.nextQueue,
      lastCardId: picked.nextLastCardId,
      hasSeenFirstCard: picked.hasSeenFirstCard
    };
  }

  // Every card visited exactly once in first full cycle
  assert.equal(new Set(seenFirstCycle).size, multiDeck.length);

  // Crossing into next shuffled bag never repeats lastCardId immediately
  const nextPicked = pickNextCard({
    cards: multiDeck,
    deckQueue: state.deckQueue,
    lastCardId: state.lastCardId,
    hasSeenFirstCard: state.hasSeenFirstCard
  });
  assert.notEqual(nextPicked.card.id, state.lastCardId);
});

test("getActiveCards merges custom cards and falls back cleanly if all are disabled", () => {
  const custom = validateCardPayload({
    id: "chai-break",
    title: "chai break",
    clue: "time for tapri chai",
    answers: ["chai peene chale"]
  });
  const custom2 = validateCardPayload({
    id: "extra-card",
    title: "extra",
    clue: "extra clue",
    answers: ["extra"]
  });
  assert.ok(custom && custom2);

  const merged = getActiveCards([custom, custom2], ["extra-card"]);
  assert.ok(merged.some((c) => c.id === "chai-break"));
  assert.equal(
    merged.some((c) => c.id === "extra-card"),
    false
  );

  const allDisabled = getActiveCards(
    [],
    BUILTIN_CARDS.map((c) => c.id)
  );
  assert.equal(allDisabled.length, 1);
  assert.equal(allDisabled[0].id, BUILTIN_CARDS[0].id);
});

test("parseImportedPack validates valid JSON packs and rejects invalid ones", () => {
  const validJson = JSON.stringify({
    cards: [
      {
        title: "custom one",
        clue: "say hello",
        answers: ["hello world", "hi world"],
        image: "https://example.com/meme.png"
      },
      {
        title: "unsafe image falls back",
        clue: "test",
        answers: ["ok"],
        image: "javascript:alert(1)"
      }
    ]
  });

  const cards = parseImportedPack(validJson);
  assert.equal(cards.length, 2);
  assert.equal(cards[0].image, "https://example.com/meme.png");
  assert.equal(cards[1].image, "assets/cards/main-barbaad.svg");

  assert.throws(() => parseImportedPack("not json"), /Invalid JSON/);
  assert.throws(() => parseImportedPack(JSON.stringify({ cards: [] })), /No valid meme cards/);
});
