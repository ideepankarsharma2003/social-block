export const DEFAULT_PTT_SHORTCUT = "Space";

const DISALLOWED_SHORTCUT_CODES = new Set([
  "Escape",
  "Tab",
  "MetaLeft",
  "MetaRight",
  "OSLeft",
  "OSRight",
  "CapsLock",
  "ContextMenu"
]);

const PUNCTUATION_LABELS = {
  Backquote: "`",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/"
};

const MODIFIER_LABELS = {
  ShiftLeft: "Left Shift",
  ShiftRight: "Right Shift",
  ControlLeft: "Left Ctrl",
  ControlRight: "Right Ctrl",
  AltLeft: "Left Alt",
  AltRight: "Right Alt"
};

/** Return true if a KeyboardEvent.code value is safe to bind as push-to-talk. */
export function isValidPttShortcut(code) {
  if (typeof code !== "string" || !code || DISALLOWED_SHORTCUT_CODES.has(code)) {
    return false;
  }
  if (code === "Space" || code === "Enter") {
    return true;
  }
  if (/^Key[A-Z]$/.test(code) || /^Digit[0-9]$/.test(code) || /^F([1-9]|1[0-2])$/.test(code)) {
    return true;
  }
  return Boolean(PUNCTUATION_LABELS[code] || MODIFIER_LABELS[code]);
}

/** Normalize a shortcut code, falling back to Space when invalid or unset. */
export function normalizePttShortcut(code) {
  return isValidPttShortcut(code) ? code : DEFAULT_PTT_SHORTCUT;
}

/** Format a KeyboardEvent.code into a readable UI badge label. */
export function formatPttShortcut(code) {
  const normalized = normalizePttShortcut(code);
  if (normalized === "Space" || normalized === "Enter") {
    return normalized;
  }
  const keyMatch = normalized.match(/^Key([A-Z])$/);
  if (keyMatch) return keyMatch[1];
  const digitMatch = normalized.match(/^Digit([0-9])$/);
  if (digitMatch) return digitMatch[1];
  if (PUNCTUATION_LABELS[normalized]) return PUNCTUATION_LABELS[normalized];
  if (MODIFIER_LABELS[normalized]) return MODIFIER_LABELS[normalized];
  return normalized;
}

/** Return true if an element accepts typed text input. */
export function isEditableElement(el) {
  if (!el || typeof el !== "object") return false;
  if (el.isContentEditable === true) return true;
  const tag = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function isFocusedInteractiveControl(el, shortcutCode, allowButtons) {
  if (!el || typeof el !== "object") return false;
  const tag = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
  if (tag === "VIDEO" || tag === "AUDIO") return true;
  if (tag === "A" && (shortcutCode === "Space" || shortcutCode === "Enter")) {
    return true;
  }
  if (tag === "BUTTON" && (shortcutCode === "Space" || shortcutCode === "Enter")) {
    return !allowButtons.includes(el);
  }
  return false;
}

/**
 * Decide whether a keydown/keyup event should control push-to-talk recording.
 * Ignores key repeat, editable fields, unrelated modifier chords, and focused
 * Space/Enter-activatable controls not in `allowButtons`.
 */
export function shouldTriggerPttKeyEvent(
  event,
  shortcutCode,
  { isVoiceReady = false, activeElement = null, allowButtons = [] } = {}
) {
  if (!isVoiceReady || !event) return false;
  const targetCode = normalizePttShortcut(shortcutCode);
  if (event.code !== targetCode || event.repeat) {
    return false;
  }

  if (event.metaKey) return false;
  if (event.ctrlKey && !targetCode.startsWith("Control")) return false;
  if (event.altKey && !targetCode.startsWith("Alt")) return false;

  if (isEditableElement(event.target) || isEditableElement(activeElement)) {
    return false;
  }

  if (
    isFocusedInteractiveControl(event.target, targetCode, allowButtons) ||
    isFocusedInteractiveControl(activeElement, targetCode, allowButtons)
  ) {
    return false;
  }

  return true;
}
