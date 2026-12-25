import test from "node:test";
import assert from "node:assert/strict";
import {
  BUILTIN_CARDS,
  getActiveCards,
  getNewCustomCards,
  parseImportedPack,
  pickNextCard,
  sanitizeSceneUrl,
  validateCardPayload
} from "../extension/lib/deck.js";

test("each film or TV show has its own offline scene, matching blanks and a clue", () => {
  assert.equal(BUILTIN_CARDS.length, 40);
  assert.equal(BUILTIN_CARDS.filter((c) => c.category === "bollywood").length, 20);
  assert.equal(BUILTIN_CARDS.filter((c) => c.category === "hollywood").length, 20);
  for (const key of ["id", "title", "image", "setup", "clue", "sceneUrl"]) {
    assert.equal(new Set(BUILTIN_CARDS.map((c) => c[key])).size, BUILTIN_CARDS.length, key);
  }
  for (const card of BUILTIN_CARDS) {
    assert.match(card.image, /^assets\/cards\/[a-z-]+\.(?:webp|jpg)$/);
    assert.equal(card.speechLang, card.category === "hollywood" ? "en-US" : "hi-IN");
    assert.ok(card.sceneUrl);
    assert.equal(sanitizeSceneUrl(card.sceneUrl), card.sceneUrl, card.id);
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

test("scene selection respects individual switches and mixes personal cards independently", () => {
  const hindi = validateCardPayload({ id: "chai", answers: ["chai peene chale"] });
  const english = validateCardPayload({ id: "coffee", answers: ["coffee break"], speechLang: "en-US" });
  const custom = [hindi, english];
  const disabled = ["geet", "reacher", "coffee"];

  for (const scenePreference of ["hollywood", "bollywood", "both"]) {
    const selected = BUILTIN_CARDS.filter((card) =>
      (scenePreference === "both" || card.category === scenePreference) && !disabled.includes(card.id)
    );
    const draw = (customMode) => getActiveCards(custom, disabled, { scenePreference, customMode });
    assert.deepEqual(draw("off"), selected);
    assert.deepEqual(draw("mix"), [...selected, hindi]);
    assert.deepEqual(draw("only"), [hindi]);
  }
  assert.deepEqual(disabled, ["geet", "reacher", "coffee"]);
  assert.deepEqual(getActiveCards(custom), [...BUILTIN_CARDS, ...custom]);
});

test("an empty selection falls back inside the chosen collection", () => {
  const hollywood = BUILTIN_CARDS.filter((c) => c.category === "hollywood");
  const prefs = { scenePreference: "hollywood", customMode: "only" };
  const chai = validateCardPayload({ id: "chai", answers: ["chai peene chale"] });
  assert.deepEqual(getActiveCards([chai], ["chai"], prefs), [chai]);
  assert.deepEqual(getActiveCards([], [], prefs), hollywood);
  assert.deepEqual(getActiveCards([null, { id: "empty" }, hollywood[0]], [], prefs), hollywood);
  const allEnglishOff = hollywood.map((card) => card.id);
  assert.deepEqual(getActiveCards([chai], allEnglishOff, { ...prefs, customMode: "off" }), [hollywood[0]]);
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

test("all ten shows have English lines, offline art and direct GIF links", () => {
  const shows = [
    "Reacher", "The Punisher", "You", "Dexter", "The Flash", "Arrow",
    "The Vampire Diaries", "Friends", "The Office", "Breaking Bad"
  ];
  for (const title of shows) {
    const card = BUILTIN_CARDS.find((c) => c.title === title);
    assert.equal(card?.speechLang, "en-US", title);
    assert.ok(card.answers[0].trim().includes(" "));
    assert.ok(card.image.startsWith("assets/cards/"));
    assert.ok(card.sceneUrl.startsWith("https://tenor.com/view/"));
  }
});

test("imported hints keep the accepted line and only support direct, trusted scene links", () => {
  const [english, hindi] = parseImportedPack(JSON.stringify([
    BUILTIN_CARDS.find((c) => c.id === "reacher"), BUILTIN_CARDS.find((c) => c.id === "gabbar")
  ]));
  assert.equal(english.speechLang, "en-US");
  assert.equal(english.answers[0], "details matter");
  assert.ok(english.sceneUrl.startsWith("https://tenor.com/view/"));
  assert.equal(hindi.speechLang, "hi-IN");
  assert.ok(hindi.sceneUrl.startsWith("https://www.youtube.com/watch?v="));
  for (const sceneUrl of [
    undefined, null, {}, "", "javascript:alert(1)", "https://tenor.com.evil.example/view/test-gif-123",
    "http://tenor.com/view/fake-gif-123", "https://tenor.com@evil.example/view/test-gif-123",
    "https://www.youtube.com/redirect?q=external", "https://www.youtube.com/results?search_query=scene",
    english.sceneUrl + "?ref=abc", hindi.sceneUrl + "&list=tracking", "https://tenor.com/view/../bad-gif-123"
  ]) {
    const custom = validateCardPayload({ answers: ["a local answer"], sceneUrl, speechLang: "other" });
    assert.equal(custom.sceneUrl, null);
    assert.equal(custom.speechLang, "hi-IN");
    assert.deepEqual(custom.answers, ["a local answer"]);
  }
});
