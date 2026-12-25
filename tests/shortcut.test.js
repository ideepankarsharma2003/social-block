import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_PTT_SHORTCUT,
  formatPttShortcut,
  isValidPttShortcut,
  normalizePttShortcut,
  shouldTriggerPttKeyEvent
} from "../extension/lib/shortcut.js";

test("isValidPttShortcut and normalizePttShortcut validate safe keys and fall back to Space", () => {
  assert.equal(isValidPttShortcut("Space"), true);
  assert.equal(isValidPttShortcut("KeyV"), true);
  assert.equal(isValidPttShortcut("ShiftRight"), true);
  assert.equal(isValidPttShortcut("F8"), true);
  assert.equal(isValidPttShortcut("Backquote"), true);

  assert.equal(isValidPttShortcut("Escape"), false);
  assert.equal(isValidPttShortcut("Tab"), false);
  assert.equal(isValidPttShortcut("MetaLeft"), false);
  assert.equal(isValidPttShortcut(""), false);
  assert.equal(isValidPttShortcut(null), false);

  assert.equal(normalizePttShortcut("KeyM"), "KeyM");
  assert.equal(normalizePttShortcut("Escape"), DEFAULT_PTT_SHORTCUT);
  assert.equal(normalizePttShortcut(undefined), DEFAULT_PTT_SHORTCUT);
});

test("formatPttShortcut renders human-friendly keycap labels", () => {
  assert.equal(formatPttShortcut("Space"), "Space");
  assert.equal(formatPttShortcut("KeyV"), "V");
  assert.equal(formatPttShortcut("Digit5"), "5");
  assert.equal(formatPttShortcut("ShiftRight"), "Right Shift");
  assert.equal(formatPttShortcut("Backquote"), "`");
  assert.equal(formatPttShortcut("InvalidKey"), "Space");
});

test("shouldTriggerPttKeyEvent triggers globally when voice ready and guards inputs/repeats/links", () => {
  const bodyEl = { tagName: "BODY" };
  const inputEl = { tagName: "INPUT" };
  const linkEl = { tagName: "A" };
  const settingsBtn = { tagName: "BUTTON" };
  const holdBtn = { tagName: "BUTTON" };

  // Space works anywhere on the page when voice mode is ready
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "Space", repeat: false, target: bodyEl },
      "Space",
      { isVoiceReady: true, activeElement: bodyEl, allowButtons: [holdBtn] }
    ),
    true
  );

  // Space works when the hold button itself is focused
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "Space", repeat: false, target: holdBtn },
      "Space",
      { isVoiceReady: true, activeElement: holdBtn, allowButtons: [holdBtn] }
    ),
    true
  );

  // Ignored when voice mode is not ready (e.g. typing mode)
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "Space", repeat: false, target: bodyEl },
      "Space",
      { isVoiceReady: false, activeElement: bodyEl }
    ),
    false
  );

  // Ignored on key repeat
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "Space", repeat: true, target: bodyEl },
      "Space",
      { isVoiceReady: true, activeElement: bodyEl }
    ),
    false
  );

  // Ignored inside text inputs
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "Space", repeat: false, target: inputEl },
      "Space",
      { isVoiceReady: true, activeElement: inputEl }
    ),
    false
  );

  // Ignored on unrelated focused buttons/links when shortcut is Space
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "Space", repeat: false, target: settingsBtn },
      "Space",
      { isVoiceReady: true, activeElement: settingsBtn, allowButtons: [holdBtn] }
    ),
    false
  );
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "Space", repeat: false, target: linkEl },
      "Space",
      { isVoiceReady: true, activeElement: linkEl, allowButtons: [holdBtn] }
    ),
    false
  );

  // Ignored when Cmd/Ctrl/Alt modifiers are held for a different key
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "KeyV", repeat: false, metaKey: true, target: bodyEl },
      "KeyV",
      { isVoiceReady: true, activeElement: bodyEl }
    ),
    false
  );

  // Custom shortcuts like KeyV and ShiftRight work cleanly
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "KeyV", repeat: false, target: bodyEl },
      "KeyV",
      { isVoiceReady: true, activeElement: bodyEl }
    ),
    true
  );
  assert.equal(
    shouldTriggerPttKeyEvent(
      { code: "ShiftRight", repeat: false, shiftKey: true, target: bodyEl },
      "ShiftRight",
      { isVoiceReady: true, activeElement: bodyEl }
    ),
    true
  );
});

test("local video controls keep the keyboard without triggering the microphone", () => {
  const video = { tagName: "VIDEO" };
  for (const code of ["Space", "Enter", "KeyV"]) {
    assert.equal(shouldTriggerPttKeyEvent({ code, target: video }, code, {
      isVoiceReady: true, activeElement: video
    }), false);
  }
});
