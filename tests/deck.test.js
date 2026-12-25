import test from "node:test";
import assert from "node:assert/strict";
import {
  BUILTIN_CARDS,
  getActiveCards,
  getNewCustomCards,
  parseImportedPack,
  pickNextCard,
  validateCardPayload
} from "../extension/lib/deck.js";

test("each film has its own offline scene, matching blanks and a clue", () => {
  assert.equal(BUILTIN_CARDS.length, 20);
  for (const key of ["id", "title", "image", "setup", "clue"]) {
    assert.equal(new Set(BUILTIN_CARDS.map((c) => c[key])).size, BUILTIN_CARDS.length, key);
  }
  for (const card of BUILTIN_CARDS) {
    assert.match(card.image, /^assets\/cards\/[a-z-]+\.webp$/);
    assert.equal(card.speechLang, "hi-IN");
    assert.ok(card.imageAlt && card.clue && card.hint);
    assert.equal(card.blankDisplay, card.answers[0].replace(/\S/g, "_"));
    assert.doesNotMatch(JSON.stringify(card), /barbaad|raaz|बर्बाद/i);
  }
});

test("the first visit shuffles too, with no special first scene", () => {
  const cards = BUILTIN_CARDS;
  assert.equal(pickNextCard({ cards, rng: () => 0 }).card.id, cards[1].id);
  assert.equal(pickNextCard({ cards, rng: () => 0.999 }).card.id, cards[0].id);
});

test("visits, reloads and skips deal a full round before repeating, even across reshuffles", () => {
  const custom = validateCardPayload({ id: "chai", answers: ["chai peene chale"] });
  const cards = getActiveCards([custom], ["geet"]);
  let lastCardId = null;
  let deckQueue = [];
  for (let round = 0; round < 10; round++) {
    const seen = new Set();
    for (let i = 0; i < cards.length; i++) {
      const picked = pickNextCard({
        cards, deckQueue, lastCardId,
        excludeCardId: i % 2 ? lastCardId : null,
        rng: () => round % 2 ? 0.95 : 0
      });
      assert.notEqual(picked.card.id, lastCardId);
      assert.equal(picked.nextQueue.length, cards.length - i - 1);
      seen.add(picked.card.id);
      deckQueue = picked.nextQueue;
      lastCardId = picked.nextLastCardId;
    }
    assert.deepEqual(seen, new Set(cards.map((card) => card.id)));
  }
});

test("an older tab can skip its own scene without losing a queued card", () => {
  const cards = BUILTIN_CARDS.slice(0, 3);
  const [a, b, c] = cards.map((card) => card.id);
  const draw = pickNextCard({
    cards, lastCardId: a, excludeCardId: b, deckQueue: [a, "retired", b, c, c]
  });
  assert.equal(draw.card.id, c);
  assert.deepEqual(draw.nextQueue, [b]);
  const next = pickNextCard({ cards, lastCardId: c, excludeCardId: b, deckQueue: [b] });
  assert.equal(next.card.id, a);
  assert.ok(next.nextQueue.includes(b));
  const pair = pickNextCard({ cards: cards.slice(0, 2), lastCardId: a, excludeCardId: b });
  assert.equal(pair.card.id, a);
});

test("duplicate imports cannot replace built-ins or repeat a custom scene", () => {
  const custom = validateCardPayload({ id: "chai", answers: ["chai peene chale"] });
  const dupe = validateCardPayload({ id: BUILTIN_CARDS[0].id, answers: ["never"] });
  assert.deepEqual(getNewCustomCards([dupe, custom, custom]), [custom]);
  assert.deepEqual(getNewCustomCards([custom], [custom]), []);
  const cards = getActiveCards([dupe, custom, custom]);
  assert.equal(cards.length, BUILTIN_CARDS.length + 1);
  assert.equal(cards[0], BUILTIN_CARDS[0]);
  const single = getActiveCards([custom], BUILTIN_CARDS.map((c) => c.id));
  const pick = pickNextCard({ cards: single, deckQueue: ["main-barbaad"], lastCardId: "chai" });
  assert.equal(pick.card.id, "chai");
  assert.deepEqual(pick.nextQueue, []);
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
