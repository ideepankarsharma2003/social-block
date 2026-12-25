import {
  BUILTIN_CARDS,
  DEFAULT_CARD_IMAGE,
  getActiveCards,
  getDeckCards,
  sanitizeCardImage,
  sanitizeSceneUrl,
  getNewCustomCards,
  parseImportedPack,
  validateCardPayload
} from "./lib/deck.js";
import {
  domainToMatchPatterns,
  isValidHttpUrl,
  normalizeDomain
} from "./lib/domains.js";
import {
  computeBaselineFromSamples,
  computeMeterLevel,
  computePassMinutesFromIntensity,
  evaluateFilmyAttempt,
  normalizeFilmyMinuteBounds
} from "./lib/filmy.js";
import {
  DEFAULT_PTT_SHORTCUT,
  formatPttShortcut,
  isValidPttShortcut,
  normalizePttShortcut
} from "./lib/shortcut.js";
import { getSiteIconSources } from "./lib/site-icons.js";
import { normalizeAnswer } from "./lib/matching.js";
import {
  checkLocalSpeechSupport,
  createAudioMeterSession,
  installLocalSpeechPack,
  resolveBestLocalSpeechLang,
  startSpeechRecognition,
  supportsStandardSpeechApi
} from "./lib/speech.js";
import { deleteLocalClip, saveLocalClip } from "./lib/clips.js";
import { getSettings, saveSettings } from "./lib/storage.js";

let micTestCard = BUILTIN_CARDS[0];
document.getElementById("test-dialogue").textContent = `“${micTestCard.answers[0]}”`;

const saveToastEl = document.getElementById("save-toast");

const addDomainFormEl = document.getElementById("add-domain-form");
const domainInputEl = document.getElementById("domain-input");
const domainErrorEl = document.getElementById("domain-error");
const quickAddChipsEl = document.getElementById("quick-add-chips");
const sitesListEl = document.getElementById("sites-list");

const durationPresetsEl = document.getElementById("duration-presets");
const customDurationInputEl = document.getElementById("custom-duration-input");
const saveDurationBtnEl = document.getElementById("save-duration-btn");

const neighborlyEnabledCheckboxEl = document.getElementById("neighborly-enabled-checkbox");
const neighborlyUrlFormEl = document.getElementById("neighborly-url-form");
const neighborlyUrlInputEl = document.getElementById("neighborly-url-input");
const neighborlyErrorEl = document.getElementById("neighborly-error");

const toggleCreateCardBtnEl = document.getElementById("toggle-create-card-btn");
const createCardFormEl = document.getElementById("create-card-form");
const cancelCardBtnEl = document.getElementById("cancel-card-btn");
const exportPackBtnEl = document.getElementById("export-pack-btn");
const importFileInputEl = document.getElementById("import-file-input");
const importUrlFormEl = document.getElementById("import-url-form");
const importUrlInputEl = document.getElementById("import-url-input");
const deckStatusMsgEl = document.getElementById("deck-status-msg");
const cardsGridEl = document.getElementById("cards-grid");

const sceneChoicesEl = document.getElementById("scene-choices");
const customOnlyOptionEl = document.getElementById("custom-only-option");
const customMixEl = document.getElementById("custom-mix");
const mixCustomCardsEl = document.getElementById("mix-custom-cards");
const deckSummaryEl = document.getElementById("deck-summary");
const cardLanguageEl = document.getElementById("card-language-input");
const cardSceneUrlEl = document.getElementById("card-scene-url-input");
const editorTitleEl = document.getElementById("card-editor-title");
const removeMediaRowEl = document.getElementById("remove-media-row");
const removeMediaEl = document.getElementById("remove-media");
const cardFormErrorEl = document.getElementById("card-form-error");
const saveCardBtnEl = document.getElementById("save-card-btn");
let editingCard = null;

const cardTitleInputEl = document.getElementById("card-title-input");
const cardSetupInputEl = document.getElementById("card-setup-input");
const cardClueInputEl = document.getElementById("card-clue-input");
const cardAnswersInputEl = document.getElementById("card-answers-input");
const cardHintInputEl = document.getElementById("card-hint-input");
const cardImageUrlInputEl = document.getElementById("card-image-url-input");
const cardImageFileInputEl = document.getElementById("card-image-file-input");

const filmyEnabledCheckboxEl = document.getElementById("filmy-enabled-checkbox");
const filmyBrowserSpeechCheckboxEl = document.getElementById("filmy-browser-speech-checkbox");
const filmyBrowserSpeechRowEl = document.getElementById("filmy-browser-speech-row");
const filmyControlsGridEl = document.getElementById("filmy-controls-grid");
const filmyMinMinutesInputEl = document.getElementById("filmy-min-minutes-input");
const filmyMaxMinutesInputEl = document.getElementById("filmy-max-minutes-input");
const saveFilmyLimitsBtnEl = document.getElementById("save-filmy-limits-btn");
const filmyLimitsPreviewEl = document.getElementById("filmy-limits-preview");
const filmyShortcutDisplayEl = document.getElementById("filmy-shortcut-display");
const changeShortcutBtnEl = document.getElementById("change-shortcut-btn");
const resetShortcutBtnEl = document.getElementById("reset-shortcut-btn");
const filmyShortcutHintEl = document.getElementById("filmy-shortcut-hint");
const filmySetupGridEl = document.getElementById("filmy-setup-grid");
const deckCountBadgeEl = document.getElementById("deck-count-badge");
const optionsNavEl = document.getElementById("options-nav");
const hiSpeechStatusEl = document.getElementById("hi-speech-status");
const enInSpeechStatusEl = document.getElementById("enin-speech-status");
const enSpeechStatusEl = document.getElementById("en-speech-status");
const installHiBtnEl = document.getElementById("install-hi-btn");
const installEnInBtnEl = document.getElementById("install-enin-btn");
const installEnBtnEl = document.getElementById("install-en-btn");
const settingsMeterFillEl = document.getElementById("settings-meter-fill");
const calibrateVoiceBtnEl = document.getElementById("calibrate-voice-btn");
const resetCalibrationBtnEl = document.getElementById("reset-calibration-btn");
const testHindiBtnEl = document.getElementById("test-hindi-btn");
const calibrationStatusEl = document.getElementById("calibration-status");

let resolvedTestLang = "hi-IN";
let resolvedTestRequireLocal = true;

let settings = null;
let toastTimer = null;

function showToast(text = "Saved") {
  saveToastEl.textContent = text;
  saveToastEl.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    saveToastEl.hidden = true;
  }, 1800);
}

function showDeckStatus(message, isError = false) {
  deckStatusMsgEl.textContent = message;
  deckStatusMsgEl.className = isError ? "status-msg is-error" : "status-msg";
  deckStatusMsgEl.hidden = false;
}

async function addDomainWithPermission(rawDomain) {
  domainErrorEl.hidden = true;
  const domain = normalizeDomain(rawDomain);
  if (!domain) {
    domainErrorEl.textContent = "Please enter a valid domain like x.com or reddit.com.";
    domainErrorEl.hidden = false;
    return;
  }

  const granted = await chrome.permissions.request({
    origins: domainToMatchPatterns(domain)
  });
  if (!granted) {
    domainErrorEl.textContent = `Host permission is required to gate ${domain}.`;
    domainErrorEl.hidden = false;
    return;
  }

  const exists = settings.blockedSites.some((s) => s.domain === domain);
  const nextSites = exists
    ? settings.blockedSites.map((s) => (s.domain === domain ? { ...s, enabled: true } : s))
    : [...settings.blockedSites, { domain, enabled: true }];

  settings = await saveSettings({ blockedSites: nextSites });
  await chrome.runtime.sendMessage({ type: "SYNC_SITES", addedDomains: [domain] });
  domainInputEl.value = "";
  renderSites();
  showToast(`Added ${domain}`);
}

function buildSiteLogo(domain, sizeClass = "site-logo-md") {
  const info = getSiteIconSources(domain);
  const wrap = document.createElement("span");
  wrap.className = `site-logo ${sizeClass}${info.isBrandTile ? " is-brand" : ""}`;
  wrap.setAttribute("aria-hidden", "true");

  const mono = document.createElement("span");
  mono.className = "site-logo-mono";
  mono.textContent = info.monogram;

  if (info.primary) {
    const img = document.createElement("img");
    img.alt = "";
    img.src = info.primary;
    mono.hidden = true;
    img.onerror = () => {
      img.remove();
      wrap.classList.remove("is-brand");
      mono.hidden = false;
    };
    wrap.append(img, mono);
  } else {
    wrap.append(mono);
  }

  return wrap;
}

async function renderSites() {
  sitesListEl.innerHTML = "";
  const activeDomainSet = new Set(settings.blockedSites.map((s) => s.domain));

  for (const chip of quickAddChipsEl.querySelectorAll(".chip-btn")) {
    const d = chip.dataset.domain;
    const isAdded = activeDomainSet.has(d);
    chip.classList.toggle("is-added", isAdded);
    chip.innerHTML = "";
    const chipLabel = document.createElement("span");
    chipLabel.textContent = isAdded ? `✓ ${d}` : `+ ${d}`;
    chip.append(buildSiteLogo(d, "site-logo-sm"), chipLabel);
  }

  if (settings.blockedSites.length === 0) {
    const empty = document.createElement("li");
    empty.className = "sites-empty";
    empty.textContent = "No sites blocked yet — add a domain above to activate the gate.";
    sitesListEl.append(empty);
    return;
  }

  for (const site of settings.blockedSites) {
    const hasPerm = await chrome.permissions.contains({
      origins: domainToMatchPatterns(site.domain)
    });

    const li = document.createElement("li");
    li.className = "site-row";

    const left = document.createElement("div");
    left.className = "site-row-left";

    const switchLabel = document.createElement("label");
    switchLabel.className = "switch";

    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = site.enabled;
    toggle.ariaLabel = `Enable blocking for ${site.domain}`;
    toggle.addEventListener("change", async () => {
      if (toggle.checked && !hasPerm) {
        const granted = await chrome.permissions.request({
          origins: domainToMatchPatterns(site.domain)
        });
        if (!granted) {
          toggle.checked = false;
          return;
        }
      }
      const nextSites = settings.blockedSites.map((s) =>
        s.domain === site.domain ? { ...s, enabled: toggle.checked } : s
      );
      settings = await saveSettings({ blockedSites: nextSites });
      await chrome.runtime.sendMessage({
        type: "SYNC_SITES",
        addedDomains: toggle.checked ? [site.domain] : [],
        removedDomains: toggle.checked ? [] : [site.domain]
      });
      renderSites();
      showToast();
    });

    const slider = document.createElement("span");
    slider.className = "slider";
    switchLabel.append(toggle, slider);

    const siteLogo = buildSiteLogo(site.domain, "site-logo-md");

    const domainSpan = document.createElement("span");
    domainSpan.className = "site-row-domain";
    domainSpan.textContent = site.domain;

    const badge = document.createElement("span");
    badge.className = `perm-badge ${hasPerm ? "is-ok" : "is-missing"}`;
    badge.textContent = hasPerm ? "access granted" : "permission missing";

    left.append(switchLabel, siteLogo, domainSpan, badge);

    const actions = document.createElement("div");
    actions.className = "site-row-actions";

    if (!hasPerm) {
      const grantBtn = document.createElement("button");
      grantBtn.type = "button";
      grantBtn.className = "btn-secondary";
      grantBtn.textContent = "Grant access";
      grantBtn.addEventListener("click", async () => {
        const ok = await chrome.permissions.request({
          origins: domainToMatchPatterns(site.domain)
        });
        if (ok) {
          await chrome.runtime.sendMessage({
            type: "SYNC_SITES",
            addedDomains: site.enabled ? [site.domain] : []
          });
          renderSites();
          showToast("Access granted");
        }
      });
      actions.append(grantBtn);
    }

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn-link-danger";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", async () => {
      const nextSites = settings.blockedSites.filter((s) => s.domain !== site.domain);
      settings = await saveSettings({ blockedSites: nextSites });
      await chrome.runtime.sendMessage({
        type: "SYNC_SITES",
        removedDomains: [site.domain]
      });
      renderSites();
      showToast(`Removed ${site.domain}`);
    });

    actions.append(removeBtn);
    li.append(left, actions);
    sitesListEl.append(li);
  }
}

function renderDuration() {
  const mins = settings.passDurationMinutes;
  customDurationInputEl.value = String(mins);
  for (const btn of durationPresetsEl.querySelectorAll(".preset-btn")) {
    btn.classList.toggle("is-active", Number(btn.dataset.minutes) === mins);
  }
}

function renderNeighborly() {
  const enabled = Boolean(settings.neighborlyEnabled);
  neighborlyEnabledCheckboxEl.checked = enabled;
  neighborlyUrlInputEl.value = settings.neighborlyUrl || "https://yourneighborly.com";
  neighborlyUrlFormEl.classList.toggle("is-dimmed", !enabled);
}

async function changeDeckPreferences(changes) {
  deckStatusMsgEl.hidden = true;
  try {
    settings = await saveSettings(changes);
    showToast("Scene preferences saved");
  } catch {
    showDeckStatus("Couldn’t save your scene preferences. Please try again.", true);
  }
  renderDeck();
}

sceneChoicesEl.addEventListener("change", (event) => {
  const value = event.target.value;
  changeDeckPreferences(value === "only"
    ? { customMode: "only" }
    : { scenePreference: value, customMode: settings.customMode === "off" ? "off" : "mix" });
});

mixCustomCardsEl.addEventListener("change", () => {
  changeDeckPreferences({ customMode: mixCustomCardsEl.checked ? "mix" : "off" });
});

function renderDeck() {
  cardsGridEl.replaceChildren();
  const allCards = getDeckCards(settings.customCards, settings);
  const active = getActiveCards(settings.customCards, settings.disabledCardIds, settings);
  const activeIds = new Set(active.map((card) => card.id));
  const activeCount = activeIds.size;
  const hasCustom = getNewCustomCards(settings.customCards).length > 0;
  const onlyCustom = settings.customMode === "only";
  const selected = onlyCustom ? "only" : settings.scenePreference;
  for (const radio of sceneChoicesEl.querySelectorAll("input")) {
    radio.checked = radio.value === selected;
  }
  customOnlyOptionEl.hidden = !hasCustom;
  customMixEl.hidden = !hasCustom || onlyCustom;
  mixCustomCardsEl.checked = settings.customMode === "mix";
  deckCountBadgeEl.textContent = `${activeCount} active`;
  deckSummaryEl.textContent = settings.disabledCardIds.includes(active[0].id)
    ? `All your picks are off. Using “${active[0].title}” until you enable another card.`
    : activeCount === 1 ? "One card is active. Enable another to rotate scenes."
    : "Each active card gets a turn before the deck shuffles. Switching categories keeps your individual picks.";

  if (micTestCard !== active[0]) {
    micTestCard = active[0];
    document.getElementById("test-dialogue").textContent = `“${micTestCard.answers[0]}”`;
    refreshSpeechStatuses();
  }

  // Keep personal cards within reach of the editor, even in a large deck.
  allCards.sort((a, b) => Number(!!b.isCustom) - Number(!!a.isCustom));
  for (const card of allCards) {
    const isDisabled = !activeIds.has(card.id);
    const el = document.createElement("article");
    el.className = `meme-card-item ${isDisabled ? "is-disabled" : ""}`;

    const img = document.createElement("img");
    img.className = "meme-thumb";
    img.loading = "lazy";
    img.src = card.image || DEFAULT_CARD_IMAGE;
    img.alt = card.imageAlt || card.title;
    img.onerror = () => {
      img.onerror = null;
      img.src = DEFAULT_CARD_IMAGE;
    };

    const body = document.createElement("div");
    body.className = "meme-card-body";

    const top = document.createElement("div");
    top.className = "meme-card-top";

    const title = document.createElement("span");
    title.className = "meme-card-title";
    title.textContent = card.title;

    const switchLabel = document.createElement("label");
    switchLabel.className = "switch";

    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.dataset.cardId = card.id;
    toggle.checked = !isDisabled;
    toggle.setAttribute("aria-label", card.title);
    toggle.disabled = !isDisabled && activeCount === 1;
    toggle.title = toggle.disabled ? "Keep at least one scene active" : isDisabled ? "Enable card" : "Disable card";
    toggle.addEventListener("change", async () => {
      const nextDisabled = new Set(settings.disabledCardIds);
      if (toggle.checked) {
        nextDisabled.delete(card.id);
      } else {
        nextDisabled.add(card.id);
      }
      settings = await saveSettings({ disabledCardIds: [...nextDisabled] });
      renderDeck();
      const next = [...cardsGridEl.querySelectorAll("input")].find((item) =>
        item.dataset.cardId === card.id
      );
      next?.focus({ preventScroll: true });
      showToast();
    });

    const slider = document.createElement("span");
    slider.className = "slider";
    switchLabel.append(toggle, slider);

    top.append(title, switchLabel);

    const clue = document.createElement("p");
    clue.className = "meme-card-clue";
    clue.textContent = `“${card.answers[0]}”`;

    const meta = document.createElement("div");
    meta.className = "meme-card-meta";

    const info = document.createElement("span");
    const lang = card.speechLang === "en-US" ? "English" : "Hindi";
    const kind = card.clipId ? "Local clip" : card.sceneUrl?.includes("instagram.com/reel/") ? "Reel" : "Custom";
    info.textContent = card.isCustom
      ? `${kind} · ${lang}`
      : `${lang} · ${card.answers[0].split(" ").length} words`;
    meta.append(info);

    if (card.isCustom) {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "card-edit";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => openCardEditor(card));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-link-danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        if (!confirm(`Delete “${card.title}”${card.clipId ? " and its local video" : ""}?`)) return;
        const customCards = settings.customCards.filter((c) => c.id !== card.id);
        const disabledCardIds = settings.disabledCardIds.filter((id) => id !== card.id);
        settings = await saveSettings({ customCards, disabledCardIds });
        if (editingCard?.id === card.id) closeCardEditor();
        renderDeck();
        showToast("Deleted card");
        if (card.clipId) await removeUnusedClip(card.clipId);
      });
      meta.append(editBtn, delBtn);
    }

    body.append(top, clue, meta);
    el.append(img, body);
    cardsGridEl.append(el);
  }
}

/** Resize an uploaded image in-browser so it fits comfortably under 300 KB in storage. */
async function readAndResizeImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format."));
      img.onload = () => {
        const scale = Math.min(1, 640 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/webp", 0.82);
        if (dataUrl.length > 400_000) {
          resolve(canvas.toDataURL("image/jpeg", 0.72));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

addDomainFormEl.addEventListener("submit", (e) => {
  e.preventDefault();
  addDomainWithPermission(domainInputEl.value);
});

quickAddChipsEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".chip-btn");
  if (!btn) return;
  addDomainWithPermission(btn.dataset.domain);
});

durationPresetsEl.addEventListener("click", async (e) => {
  const btn = e.target.closest(".preset-btn");
  if (!btn) return;
  const mins = Number(btn.dataset.minutes);
  settings = await saveSettings({ passDurationMinutes: mins });
  renderDuration();
  showToast(`Next pass: ${mins} min`);
});

saveDurationBtnEl.addEventListener("click", async () => {
  const mins = Math.max(1, Math.min(120, Math.round(Number(customDurationInputEl.value) || 25)));
  settings = await saveSettings({ passDurationMinutes: mins });
  renderDuration();
  showToast(`Next pass: ${mins} min`);
});

neighborlyEnabledCheckboxEl.addEventListener("change", async () => {
  settings = await saveSettings({ neighborlyEnabled: neighborlyEnabledCheckboxEl.checked });
  renderNeighborly();
  showToast();
});

neighborlyUrlFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  neighborlyErrorEl.hidden = true;
  const url = neighborlyUrlInputEl.value.trim();
  if (!isValidHttpUrl(url) || !url.startsWith("https://")) {
    neighborlyErrorEl.textContent = "Please enter a valid https:// URL.";
    neighborlyErrorEl.hidden = false;
    return;
  }
  settings = await saveSettings({ neighborlyUrl: url });
  renderNeighborly();
  showToast("Neighborly URL saved");
});

function closeCardEditor() {
  editingCard = null;
  createCardFormEl.reset();
  createCardFormEl.querySelector("details").open = false;
  createCardFormEl.hidden = true;
  toggleCreateCardBtnEl.setAttribute("aria-expanded", "false");
  cardFormErrorEl.hidden = true;
}

function openCardEditor(card = null) {
  if (saveCardBtnEl.disabled) return;
  closeCardEditor();
  editingCard = card;
  deckStatusMsgEl.hidden = true;
  editorTitleEl.textContent = card ? "Edit Reel or card" : "New Reel or card";
  saveCardBtnEl.textContent = card ? "Save changes" : "Save card";
  cardTitleInputEl.value = card?.title || "";
  cardLanguageEl.value = card?.speechLang || (settings.scenePreference === "hollywood" ? "en-US" : "hi-IN");
  cardAnswersInputEl.value = card?.answers.join("\n") || "";
  cardSceneUrlEl.value = card?.sceneUrl || "";
  cardSetupInputEl.value = card?.setup || "";
  cardClueInputEl.value = card?.clue || "";
  cardHintInputEl.value = card?.hint || "";
  const attached = card?.clipId || card?.image?.startsWith("data:");
  removeMediaRowEl.hidden = !attached;
  cardImageUrlInputEl.value = attached || card?.image === DEFAULT_CARD_IMAGE ? "" : card?.image || "";
  createCardFormEl.hidden = false;
  toggleCreateCardBtnEl.setAttribute("aria-expanded", "true");
  cardTitleInputEl.focus({ preventScroll: true });
  createCardFormEl.scrollIntoView({ block: "nearest" });
}

async function removeUnusedClip(clipId) {
  if (settings.customCards.some((card) => card.clipId === clipId)) return;
  try {
    await deleteLocalClip(clipId);
  } catch (error) {
    showDeckStatus(`Couldn’t remove the old clip. ${error.message}`, true);
  }
}

toggleCreateCardBtnEl.addEventListener("click", () => {
  if (createCardFormEl.hidden) openCardEditor();
  else closeCardEditor();
});

cancelCardBtnEl.addEventListener("click", () => {
  closeCardEditor();
  toggleCreateCardBtnEl.focus();
});

createCardFormEl.addEventListener("input", () => {
  cardFormErrorEl.hidden = true;
});

createCardFormEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (saveCardBtnEl.disabled) return;
  const previous = editingCard;
  const file = cardImageFileInputEl.files[0];
  const artwork = cardImageUrlInputEl.value.trim();
  const sceneUrl = cardSceneUrlEl.value.trim();
  const keepMedia = previous && !file && !artwork && !removeMediaEl.checked;
  let newClip;
  cardFormErrorEl.hidden = true;
  saveCardBtnEl.disabled = cancelCardBtnEl.disabled = toggleCreateCardBtnEl.disabled = true;
  try {
    if (!cardTitleInputEl.value.trim()) throw new Error("Give your card a title.");
    if (sceneUrl && !sanitizeSceneUrl(sceneUrl)) {
      throw new Error("Paste a direct Instagram Reel, YouTube Short, YouTube video or Tenor GIF link.");
    }
    if (artwork && !file && (sanitizeSceneUrl(artwork) ||
        (artwork !== DEFAULT_CARD_IMAGE && sanitizeCardImage(artwork) === DEFAULT_CARD_IMAGE))) {
      throw new Error("Use an HTTPS image URL for artwork. Paste video links in the scene link field.");
    }
    const card = validateCardPayload({
      id: previous?.id,
      title: cardTitleInputEl.value,
      speechLang: cardLanguageEl.value,
      sceneUrl,
      setup: cardSetupInputEl.value,
      clue: cardClueInputEl.value,
      answers: cardAnswersInputEl.value.split(/\r?\n/),
      hint: cardHintInputEl.value,
      image: keepMedia ? previous.image : artwork,
      imageAlt: keepMedia ? previous.imageAlt : undefined
    });
    if (!card || !normalizeAnswer(card.answers[0])) {
      throw new Error("Enter a first line with words or numbers to say or type.");
    }
    if (keepMedia && previous.clipId) card.clipId = previous.clipId;
    if (file?.type.startsWith("image/")) {
      const image = await readAndResizeImageFile(file);
      if (sanitizeCardImage(image) !== image) throw new Error("Choose a smaller image.");
      card.image = image;
    } else if (file) {
      newClip = await saveLocalClip(file);
      card.clipId = newClip.clipId;
      card.image = newClip.poster;
    }
    const latest = await getSettings();
    if (previous && !latest.customCards.some((c) => c.id === previous.id)) {
      throw new Error("This card has been deleted. Create a new card to save it.");
    }
    const customCards = previous
      ? latest.customCards.map((c) => c.id === previous.id ? card : c)
      : [...latest.customCards, card];
    settings = await saveSettings({ customCards });
    closeCardEditor();
    renderDeck();
    showToast(previous ? "Changes saved" : "Card added");
    if (settings.customMode === "off") showDeckStatus("Saved. Turn on mixing or choose Custom only to see your card.");
    if (previous?.clipId && previous.clipId !== card.clipId) await removeUnusedClip(previous.clipId);
  } catch (error) {
    if (newClip) await removeUnusedClip(newClip.clipId);
    cardFormErrorEl.textContent = error.message || "Couldn’t save this card.";
    cardFormErrorEl.hidden = false;
  } finally {
    saveCardBtnEl.disabled = cancelCardBtnEl.disabled = toggleCreateCardBtnEl.disabled = false;
  }
});

exportPackBtnEl.addEventListener("click", () => {
  const payload = {
    name: "social-block-meme-pack",
    version: 1,
    // Personal video frames and storage keys must not travel with a shared pack.
    cards: settings.customCards.length ? settings.customCards.map(({ clipId, ...card }) =>
      clipId ? { ...card, image: DEFAULT_CARD_IMAGE } : card
    ) : BUILTIN_CARDS
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "social-block-meme-pack.json";
  a.click();
  URL.revokeObjectURL(url);
});

importFileInputEl.addEventListener("change", async () => {
  const file = importFileInputEl.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const imported = parseImportedPack(text);
    const uniqueNew = getNewCustomCards(imported, settings.customCards);
    const nextCustom = [...(settings.customCards || []), ...uniqueNew];
    settings = await saveSettings({ customCards: nextCustom });
    renderDeck();
    showDeckStatus(`Imported ${uniqueNew.length} ${uniqueNew.length === 1 ? "card" : "cards"} from ${file.name}.`);
    showToast("Deck imported");
  } catch (err) {
    showDeckStatus(err.message, true);
  } finally {
    importFileInputEl.value = "";
  }
});

importUrlFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  const url = importUrlInputEl.value.trim();
  if (!isValidHttpUrl(url) || !url.startsWith("https://")) {
    showDeckStatus("Pack URL must be a valid https:// address.", true);
    return;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const imported = parseImportedPack(text);
    const uniqueNew = getNewCustomCards(imported, settings.customCards);
    const nextCustom = [...(settings.customCards || []), ...uniqueNew];
    settings = await saveSettings({ customCards: nextCustom });
    importUrlInputEl.value = "";
    renderDeck();
    showDeckStatus(`Imported ${uniqueNew.length} ${uniqueNew.length === 1 ? "card" : "cards"} from URL.`);
    showToast("Pack imported");
  } catch (err) {
    showDeckStatus(`Could not import pack: ${err.message}`, true);
  }
});

(async () => {
  settings = await getSettings();
  await renderSites();
  renderDuration();
  renderNeighborly();
  renderFilmySettings();
  renderDeck();
  await refreshSpeechStatuses();
})();

function renderFilmySettings() {
  const enabled = Boolean(settings.filmyMode?.enabled);
  filmyEnabledCheckboxEl.checked = enabled;
  filmyBrowserSpeechCheckboxEl.checked = Boolean(settings.filmyMode?.allowBrowserSpeech);
  filmyBrowserSpeechRowEl?.classList.toggle("is-dimmed", !enabled);
  filmyControlsGridEl?.classList.toggle("is-dimmed", !enabled);
  filmySetupGridEl?.classList.toggle("is-dimmed", !enabled);

  const bounds = normalizeFilmyMinuteBounds(
    settings.filmyMode?.minMinutes,
    settings.filmyMode?.maxMinutes
  );
  filmyMinMinutesInputEl.value = String(bounds.minMinutes);
  filmyMaxMinutesInputEl.value = String(bounds.maxMinutes);
  const normalPreviewMins = computePassMinutesFromIntensity(0.23, bounds);
  filmyLimitsPreviewEl.textContent = `Whisper: ${bounds.minMinutes} min · Normal talk: ~${normalPreviewMins} min · Scream: ${bounds.maxMinutes} min`;

  const shortcut = normalizePttShortcut(settings.filmyMode?.pttShortcut);
  filmyShortcutDisplayEl.textContent = formatPttShortcut(shortcut);
  resetShortcutBtnEl.hidden = shortcut === DEFAULT_PTT_SHORTCUT;

  const baseline = settings.filmyMode?.baselineRms;
  calibrationStatusEl.className = "status-msg spaced-top";
  calibrationStatusEl.hidden = false;
  if (baseline) {
    calibrationStatusEl.textContent = `Custom mic baseline active (${baseline.toFixed(4)} RMS).`;
    resetCalibrationBtnEl.hidden = false;
  } else {
    calibrationStatusEl.textContent = "Using built-in volume thresholds (ready to use).";
    resetCalibrationBtnEl.hidden = true;
  }
}

async function refreshSpeechStatuses() {
  const scene = micTestCard;
  const english = scene.speechLang === "en-US";
  const [hi, enIn, en, best] = await Promise.all([
    checkLocalSpeechSupport("hi-IN"),
    checkLocalSpeechSupport("en-IN"),
    checkLocalSpeechSupport("en-US"),
    resolveBestLocalSpeechLang(english ? ["en-US", "en-IN"] : ["hi-IN", "en-IN", "en-US"])
  ]);
  if (scene !== micTestCard) return;

  const applyPill = (el, info) => {
    if (info.status === "available") {
      el.textContent = "Ready (on-device)";
      el.className = "speech-pill is-ready";
    } else if (info.status === "downloadable") {
      el.textContent = "Downloadable (free)";
      el.className = "speech-pill is-downloadable";
    } else if (info.status === "unavailable") {
      el.textContent = "Unavailable on device";
      el.className = "speech-pill";
    } else {
      el.textContent = "Browser unsupported (typing)";
      el.className = "speech-pill";
    }
  };

  applyPill(hiSpeechStatusEl, hi);
  installHiBtnEl.hidden = !(hi.status === "downloadable" && hi.canInstall);

  applyPill(enInSpeechStatusEl, enIn);
  installEnInBtnEl.hidden = !(enIn.status === "downloadable" && enIn.canInstall);

  applyPill(enSpeechStatusEl, en);
  installEnBtnEl.hidden = !(en.status === "downloadable" && en.canInstall);

  const canUseStandard = Boolean(settings.filmyMode?.allowBrowserSpeech && supportsStandardSpeechApi());
  if (best.status === "available") {
    resolvedTestLang = best.lang;
    resolvedTestRequireLocal = true;
    testHindiBtnEl.hidden = false;
    testHindiBtnEl.textContent = `Hold to test dialogue (${best.lang} on-device)`;
  } else if (canUseStandard) {
    resolvedTestLang = scene.speechLang || "hi-IN";
    resolvedTestRequireLocal = false;
    testHindiBtnEl.hidden = false;
    testHindiBtnEl.textContent = "Hold to test dialogue (free browser voice)";
  } else {
    testHindiBtnEl.hidden = true;
  }
}

function syncSectionNav() {
  for (const item of optionsNavEl.querySelectorAll(".nav-link")) {
    const selected = item.hash === (location.hash || "#sites-heading");
    item.classList.toggle("is-active", selected);
    if (selected) item.setAttribute("aria-current", "location");
    else item.removeAttribute("aria-current");
  }
}
window.addEventListener("hashchange", syncSectionNav);
syncSectionNav();

filmyEnabledCheckboxEl.addEventListener("change", async () => {
  settings = await saveSettings({
    filmyMode: {
      ...settings.filmyMode,
      enabled: filmyEnabledCheckboxEl.checked
    }
  });
  renderFilmySettings();
  showToast(filmyEnabledCheckboxEl.checked ? "Filmy Mode enabled" : "Filmy Mode off");
});

filmyBrowserSpeechCheckboxEl.addEventListener("change", async () => {
  settings = await saveSettings({
    filmyMode: {
      ...settings.filmyMode,
      allowBrowserSpeech: filmyBrowserSpeechCheckboxEl.checked
    }
  });
  await refreshSpeechStatuses();
  showToast(
    filmyBrowserSpeechCheckboxEl.checked
      ? "Free browser voice fallback enabled"
      : "Strictly on-device speech only"
  );
});

async function saveFilmyLimits() {
  const bounds = normalizeFilmyMinuteBounds(
    filmyMinMinutesInputEl.value,
    filmyMaxMinutesInputEl.value
  );
  settings = await saveSettings({
    filmyMode: {
      ...settings.filmyMode,
      minMinutes: bounds.minMinutes,
      maxMinutes: bounds.maxMinutes
    }
  });
  renderFilmySettings();
  showToast(`Voice limits: ${bounds.minMinutes}–${bounds.maxMinutes} min`);
}

saveFilmyLimitsBtnEl.addEventListener("click", saveFilmyLimits);
for (const inputEl of [filmyMinMinutesInputEl, filmyMaxMinutesInputEl]) {
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      saveFilmyLimits();
    }
  });
}

let capturingShortcut = false;
const DEFAULT_SHORTCUT_HINT =
  "Hold this key anywhere on the gate screen to speak without hovering the mic.";

function stopShortcutCapture(hintText = DEFAULT_SHORTCUT_HINT) {
  capturingShortcut = false;
  changeShortcutBtnEl.classList.remove("is-listening");
  changeShortcutBtnEl.textContent = "Change key";
  filmyShortcutHintEl.textContent = hintText;
}

changeShortcutBtnEl.addEventListener("click", () => {
  if (capturingShortcut) {
    stopShortcutCapture();
    return;
  }
  capturingShortcut = true;
  changeShortcutBtnEl.classList.add("is-listening");
  changeShortcutBtnEl.textContent = "Press a key...";
  filmyShortcutHintEl.textContent = "Press any key to bind it (Esc to cancel).";
});

window.addEventListener(
  "keydown",
  async (e) => {
    if (!capturingShortcut) return;
    e.preventDefault();
    e.stopPropagation();

    if (e.code === "Escape") {
      stopShortcutCapture();
      return;
    }

    if (!isValidPttShortcut(e.code)) {
      filmyShortcutHintEl.textContent =
        "That key can't be used — try Space, a letter, Shift, or a function key.";
      return;
    }

    settings = await saveSettings({
      filmyMode: {
        ...settings.filmyMode,
        pttShortcut: e.code
      }
    });
    stopShortcutCapture();
    renderFilmySettings();
    showToast(`Shortcut set to ${formatPttShortcut(e.code)}`);
  },
  true
);

resetShortcutBtnEl.addEventListener("click", async () => {
  stopShortcutCapture();
  settings = await saveSettings({
    filmyMode: {
      ...settings.filmyMode,
      pttShortcut: DEFAULT_PTT_SHORTCUT
    }
  });
  renderFilmySettings();
  showToast("Shortcut reset to Space");
});

installHiBtnEl.addEventListener("click", async () => {
  installHiBtnEl.disabled = true;
  installHiBtnEl.textContent = "Installing...";
  const ok = await installLocalSpeechPack("hi-IN");
  installHiBtnEl.disabled = false;
  installHiBtnEl.textContent = "Install free pack";
  await refreshSpeechStatuses();
  showToast(ok ? "Hindi pack ready" : "Could not install Hindi pack");
});

installEnInBtnEl.addEventListener("click", async () => {
  installEnInBtnEl.disabled = true;
  installEnInBtnEl.textContent = "Installing...";
  const ok = await installLocalSpeechPack("en-IN");
  installEnInBtnEl.disabled = false;
  installEnInBtnEl.textContent = "Install free pack";
  await refreshSpeechStatuses();
  showToast(ok ? "English (India) pack ready" : "Could not install en-IN pack");
});

installEnBtnEl.addEventListener("click", async () => {
  installEnBtnEl.disabled = true;
  installEnBtnEl.textContent = "Installing...";
  const ok = await installLocalSpeechPack("en-US");
  installEnBtnEl.disabled = false;
  installEnBtnEl.textContent = "Install free pack";
  await refreshSpeechStatuses();
  showToast(ok ? "English pack ready" : "Could not install English pack");
});

function bindHoldToRecord(buttonEl, { onStart, onStop }) {
  let active = false;

  async function begin(e) {
    if (active) return;
    active = true;
    buttonEl.classList.add("is-recording");
    if (e?.pointerId != null && buttonEl.setPointerCapture) {
      try {
        buttonEl.setPointerCapture(e.pointerId);
      } catch {
        // ignore capture errors
      }
    }
    await onStart(() => active);
  }

  async function end() {
    if (!active) return;
    active = false;
    buttonEl.classList.remove("is-recording");
    await onStop();
  }

  buttonEl.addEventListener("pointerdown", begin);
  buttonEl.addEventListener("pointerup", end);
  buttonEl.addEventListener("pointercancel", end);
  buttonEl.addEventListener("keydown", (e) => {
    if ((e.code === "Space" || e.code === "Enter") && !e.repeat) {
      e.preventDefault();
      begin();
    }
  });
  buttonEl.addEventListener("keyup", (e) => {
    if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      end();
    }
  });
  window.addEventListener("blur", end);
  window.addEventListener("pagehide", end);
}

let calibrationMeter = null;
bindHoldToRecord(calibrateVoiceBtnEl, {
  async onStart(isStillHeld) {
    calibrationStatusEl.hidden = false;
    calibrationStatusEl.className = "status-msg spaced-top";
    calibrationStatusEl.textContent = "Listening… say any sentence in your normal voice.";
    try {
      const meter = await createAudioMeterSession({
        onLevel: (rms) => {
          const pct = Math.round(computeMeterLevel(rms, settings.filmyMode?.baselineRms) * 100);
          settingsMeterFillEl.style.width = `${pct}%`;
        }
      });
      if (!isStillHeld()) {
        await meter.stop();
        return;
      }
      calibrationMeter = meter;
    } catch (err) {
      calibrationStatusEl.className = "status-msg is-error spaced-top";
      calibrationStatusEl.textContent = err?.message || "Microphone access denied.";
      calibrationMeter = null;
    }
  },
  async onStop() {
    settingsMeterFillEl.style.width = "0%";
    if (!calibrationMeter) return;
    const meter = calibrationMeter;
    calibrationMeter = null;
    const samples = await meter.stop();
    const res = computeBaselineFromSamples(samples);
    if (!res.ok) {
      calibrationStatusEl.className = "status-msg is-error spaced-top";
      calibrationStatusEl.textContent = res.reason;
      return;
    }
    settings = await saveSettings({
      filmyMode: {
        ...settings.filmyMode,
        baselineRms: res.baselineRms,
        calibratedAt: Date.now()
      }
    });
    renderFilmySettings();
    await refreshSpeechStatuses();
    showToast("Baseline saved");
  }
});

resetCalibrationBtnEl.addEventListener("click", async () => {
  settings = await saveSettings({
    filmyMode: {
      ...settings.filmyMode,
      baselineRms: null,
      calibratedAt: null
    }
  });
  renderFilmySettings();
  await refreshSpeechStatuses();
  showToast("Reset to built-in thresholds");
});

let testMeter = null;
let testRec = null;
bindHoldToRecord(testHindiBtnEl, {
  async onStart(isStillHeld) {
    calibrationStatusEl.hidden = false;
    calibrationStatusEl.className = "status-msg spaced-top";
    calibrationStatusEl.textContent = `Listening (${resolvedTestLang} ${
      resolvedTestRequireLocal ? "on-device" : "free browser voice"
    })… say “${micTestCard.answers[0]}”.`;
    try {
      const meter = await createAudioMeterSession({
        onLevel: (rms) => {
          const pct = Math.round(computeMeterLevel(rms, settings.filmyMode?.baselineRms) * 100);
          settingsMeterFillEl.style.width = `${pct}%`;
        }
      });
      if (!isStillHeld()) {
        await meter.stop();
        return;
      }
      testMeter = meter;
      testRec = startSpeechRecognition({
        lang: resolvedTestLang,
        requireLocal: resolvedTestRequireLocal,
        onInterim: (text) => {
          calibrationStatusEl.textContent = `Heard: "${text}"`;
        }
      });
    } catch (err) {
      if (testMeter) {
        await testMeter.stop();
        testMeter = null;
      }
      testRec = null;
      calibrationStatusEl.className = "status-msg is-error spaced-top";
      calibrationStatusEl.textContent = err?.message || "Could not start the voice test.";
    }
  },
  async onStop() {
    settingsMeterFillEl.style.width = "0%";
    if (!testMeter || !testRec) return;
    const meter = testMeter;
    const rec = testRec;
    testMeter = null;
    testRec = null;
    const [samples, speech] = await Promise.all([meter.stop(), rec.stopAndCollect()]);
    const bounds = normalizeFilmyMinuteBounds(
      settings.filmyMode?.minMinutes,
      settings.filmyMode?.maxMinutes
    );
    const verdict = evaluateFilmyAttempt({
      transcripts: speech.transcripts,
      card: micTestCard,
      rmsSamples: samples,
      baselineRms: settings.filmyMode?.baselineRms,
      minMinutes: bounds.minMinutes,
      maxMinutes: bounds.maxMinutes
    });

    if (verdict.tier === "rejected") {
      calibrationStatusEl.className = "status-msg is-error spaced-top";
      if (speech.error && !speech.bestTranscript) {
        calibrationStatusEl.textContent = speech.errorMessage || "Speech recognition error.";
      } else {
        calibrationStatusEl.textContent =
          verdict.reason === "clap-or-too-short"
            ? "Rejected: clap or too short (0 min)."
            : `Heard "${speech.bestTranscript || "nothing"}" — didn't match dialogue (0 min).`;
      }
    } else {
      const intensityPct = Math.round((verdict.intensity || 0) * 100);
      calibrationStatusEl.className = "status-msg spaced-top";
      calibrationStatusEl.textContent = `Matched "${speech.bestTranscript}" · ${verdict.label} (${intensityPct}% intensity → ${verdict.minutes} min, ${verdict.deltaDb >= 0 ? "+" : ""}${verdict.deltaDb} dB).`;
    }
  }
});
