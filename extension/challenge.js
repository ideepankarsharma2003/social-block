import { getLocalClip } from "./lib/clips.js";
import { DEFAULT_CARD_IMAGE, getSceneLinkLabel, sanitizeSceneUrl } from "./lib/deck.js";
import {
  extractDomainFromUrl,
  extractTargetUrl,
  formatSitePromptName,
  hostMatchesDomain,
  isValidHttpUrl
} from "./lib/domains.js";
import {
  computeMeterLevel,
  computePassMinutesFromIntensity,
  DEFAULT_FILMY_MAX_MINUTES,
  DEFAULT_FILMY_MIN_MINUTES,
  evaluateFilmyAttempt,
  normalizeFilmyMinuteBounds
} from "./lib/filmy.js";
import { getProgressiveHint, isAnswerCorrect } from "./lib/matching.js";
import {
  DEFAULT_PTT_SHORTCUT,
  formatPttShortcut,
  normalizePttShortcut,
  shouldTriggerPttKeyEvent
} from "./lib/shortcut.js";
import { getSiteIconSources, orderOverlayDomains } from "./lib/site-icons.js";
import {
  createAudioMeterSession,
  installLocalSpeechPack,
  resolveBestLocalSpeechLang,
  startSpeechRecognition,
  supportsStandardSpeechApi
} from "./lib/speech.js";
import { getSettings, saveSettings } from "./lib/storage.js";

const sitePillEl = document.getElementById("site-pill");
const siteNameEl = document.getElementById("site-name");
const targetPreviewEl = document.getElementById("target-preview");
const differentMemeBtn = document.getElementById("different-meme-btn");
const openSettingsBtn = document.getElementById("open-settings-btn");
const cardImageEl = document.getElementById("card-image");
const cardVideoEl = document.getElementById("card-video");
const clipErrorEl = document.getElementById("clip-error");
const posterFrameEl = document.getElementById("poster-frame");
const faceIconStackEl = document.getElementById("face-icon-stack");
const cardCategoryEl = document.getElementById("card-category");
const cardPositionEl = document.getElementById("card-position");
const cardSetupEl = document.getElementById("card-setup");
const cardBlanksEl = document.getElementById("card-blanks");
const cardClueEl = document.getElementById("card-clue");
const hintToggleEl = document.getElementById("hint-toggle");
const hintLabelEl = document.getElementById("hint-label");
const sceneHintEl = document.getElementById("scene-hint");
const hintInstructionEl = document.getElementById("hint-instruction");
const hintAnswerEl = document.getElementById("hint-answer");
const hintLinkEl = document.getElementById("hint-link");
const hintSiteNoteEl = document.getElementById("hint-site-note");
const answerFormEl = document.getElementById("answer-form");
const answerInputEl = document.getElementById("answer-input");
const unlockBtnEl = document.getElementById("unlock-btn");
const feedbackRegionEl = document.getElementById("feedback-region");
const neighborlySectionEl = document.getElementById("neighborly-section");
const neighborlyLinkEl = document.getElementById("neighborly-link");
const noTargetNoticeEl = document.getElementById("no-target-notice");

// Mode switcher
const modeSwitcherEl = document.getElementById("mode-switcher");
const modeTabVoiceEl = document.getElementById("mode-tab-voice");
const modeTabTypeEl = document.getElementById("mode-tab-type");

// Filmy Mode elements
const filmyPanelEl = document.getElementById("filmy-panel");
const filmyBadgeEl = document.getElementById("filmy-badge");
const filmyTierLegendEl = document.getElementById("filmy-tier-legend");
const filmyUnavailableBoxEl = document.getElementById("filmy-unavailable-box");
const filmyUnavailableMsgEl = document.getElementById("filmy-unavailable-msg");
const filmyInstallPackBtnEl = document.getElementById("filmy-install-pack-btn");
const filmyUseBrowserVoiceBtnEl = document.getElementById("filmy-use-browser-voice-btn");
const filmyBrowserVoiceNoteEl = document.getElementById("filmy-browser-voice-note");
const filmyReadyBoxEl = document.getElementById("filmy-ready-box");
const voiceBarsEl = document.getElementById("voice-bars");
const voiceMeterWrapEl = document.getElementById("voice-meter-wrap");
const voiceFillEl = document.getElementById("voice-fill");
const voicePeakEl = document.getElementById("voice-peak");
const meterMinLabelEl = document.getElementById("meter-min-label");
const meterMidLabelEl = document.getElementById("meter-mid-label");
const meterMaxLabelEl = document.getElementById("meter-max-label");
const filmyHoldBtnEl = document.getElementById("filmy-hold-btn");
const filmyHoldLabelEl = document.getElementById("filmy-hold-label");
const filmyShortcutKbdEl = document.getElementById("filmy-shortcut-kbd");
const filmyTranscriptPreviewEl = document.getElementById("filmy-transcript-preview");
const filmyFeedbackEl = document.getElementById("filmy-feedback");

const MODE_PREF_KEY = "socialBlockGateMode";

let currentCard = null;
let wrongAttempts = 0;
let targetUrl = null;
let targetDomain = null;
let activeBlockedDomains = ["instagram.com"];
let filmyConfig = {
  enabled: true,
  allowBrowserSpeech: false,
  baselineRms: null,
  minMinutes: DEFAULT_FILMY_MIN_MINUTES,
  maxMinutes: DEFAULT_FILMY_MAX_MINUTES,
  pttShortcut: DEFAULT_PTT_SHORTCUT
};
let resolvedSpeechLang = "hi-IN";
let usingLocalSpeech = true;
let activeMode = "type"; // "voice" | "type"
let isVoiceReadyForHold = false;

function getFilmyBounds() {
  return normalizeFilmyMinuteBounds(filmyConfig?.minMinutes, filmyConfig?.maxMinutes);
}

function getPttShortcut() {
  return normalizePttShortcut(filmyConfig?.pttShortcut);
}

function renderFilmyControls(isRecording = false) {
  const { minMinutes, maxMinutes } = getFilmyBounds();
  const shortcutLabel = formatPttShortcut(getPttShortcut());

  if (meterMinLabelEl) meterMinLabelEl.textContent = `min · ${minMinutes}m`;
  if (meterMaxLabelEl) meterMaxLabelEl.textContent = `max · ${maxMinutes}m`;
  if (filmyShortcutKbdEl) filmyShortcutKbdEl.textContent = shortcutLabel;

  if (filmyHoldLabelEl) {
    filmyHoldLabelEl.textContent = isRecording ? "listening… release" : "hold to speak";
  }

  if (!isRecording) {
    if (meterMidLabelEl) meterMidLabelEl.textContent = "intensity → pass";
    if (filmyTierLegendEl) {
      filmyTierLegendEl.textContent = `louder = longer (${minMinutes}–${maxMinutes} min)`;
      filmyTierLegendEl.className = "filmy-legend";
    }
  }
}

function getPreferredSpeechLangs(card) {
  return card?.speechLang === "en-US" ? ["en-US", "en-IN"] : ["hi-IN", "en-IN", "en-US"];
}

function setMode(mode, { persist = true } = {}) {
  const effectiveMode = filmyConfig?.enabled ? mode : "type";
  activeMode = effectiveMode;

  if (persist && filmyConfig?.enabled) {
    try {
      sessionStorage.setItem(MODE_PREF_KEY, effectiveMode);
    } catch {
      // ignore storage errors
    }
  }

  const isVoice = effectiveMode === "voice";
  modeTabVoiceEl.classList.toggle("is-active", isVoice);
  modeTabVoiceEl.setAttribute("aria-selected", String(isVoice));
  modeTabTypeEl.classList.toggle("is-active", !isVoice);
  modeTabTypeEl.setAttribute("aria-selected", String(!isVoice));

  filmyPanelEl.hidden = !isVoice;
  answerFormEl.hidden = isVoice;

  if (isVoice) {
    feedbackRegionEl.textContent = "";
    feedbackRegionEl.className = "feedback-region";
    if (document.activeElement === modeTabVoiceEl) {
      modeTabVoiceEl.blur();
    }
    if (isVoiceReadyForHold && filmyHoldBtnEl) {
      filmyHoldBtnEl.focus({ preventScroll: true });
    }
  } else {
    answerInputEl.focus();
  }
}

function updateVoiceWaveform(level) {
  if (!voiceBarsEl) return;
  const bars = voiceBarsEl.children;
  const count = bars.length;
  const nowSec = performance.now() / 110;
  for (let i = 0; i < count; i++) {
    const distFromCenter = Math.abs(i - (count - 1) / 2) / (count / 2);
    const wave = 0.55 + 0.45 * Math.sin(nowSec + i * 0.7);
    const heightPx = Math.max(4, Math.round(4 + level * 18 * (1 - distFromCenter * 0.45) * wave));
    bars[i].style.height = `${heightPx}px`;
  }
}

function resetVoiceVisualizer() {
  voiceFillEl.style.width = "0%";
  posterFrameEl?.classList.remove("is-filmy-surge");
  if (voiceMeterWrapEl) {
    delete voiceMeterWrapEl.dataset.activeZone;
  }
  renderFilmyControls(false);
  if (voiceBarsEl) {
    voiceBarsEl.classList.remove("is-live");
    for (const bar of voiceBarsEl.children) {
      bar.style.height = "5px";
    }
  }
}

function renderFaceOverlay(card) {
  if (!faceIconStackEl) return;
  if (card.isCustom) {
    faceIconStackEl.hidden = true;
    faceIconStackEl.innerHTML = "";
    return;
  }

  const ordered = orderOverlayDomains(activeBlockedDomains, targetDomain);
  if (ordered.length === 0) {
    faceIconStackEl.hidden = true;
    faceIconStackEl.innerHTML = "";
    return;
  }

  faceIconStackEl.innerHTML = "";
  const visible = ordered.slice(0, 5);

  // Render deepest layers first so depth 0 (current site) sits cleanly on top
  for (let depth = visible.length - 1; depth >= 0; depth--) {
    const domain = visible[depth];
    const iconInfo = getSiteIconSources(domain);

    const tile = document.createElement("div");
    tile.className = `stack-icon-tile${iconInfo.isBrandTile ? " is-brand-tile" : ""}`;
    tile.dataset.depth = String(depth);
    tile.title = depth === 0 ? `${domain} (currently blocked)` : domain;

    const monogram = document.createElement("span");
    monogram.className = "stack-monogram";
    monogram.textContent = iconInfo.monogram;

    if (iconInfo.primary) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = iconInfo.primary;
      monogram.hidden = true;
      img.onerror = () => {
        img.remove();
        tile.classList.remove("is-brand-tile");
        monogram.hidden = false;
      };
      tile.append(img, monogram);
    } else {
      tile.append(monogram);
    }

    faceIconStackEl.append(tile);
  }

  if (ordered.length > 1) {
    const badge = document.createElement("span");
    badge.className = "stack-count-badge";
    badge.textContent = String(ordered.length);
    badge.title = ordered.join(", ");
    faceIconStackEl.append(badge);
  }

  faceIconStackEl.hidden = false;
}

function setHintOpen(open) {
  const answer = currentCard?.answers?.[0];
  hintToggleEl.hidden = !answer;
  hintToggleEl.setAttribute("aria-expanded", String(open));
  hintLabelEl.textContent = open ? "Hide hint" : "Show hint";
  cardBlanksEl.hidden = open;
  sceneHintEl.hidden = !open;
  hintInstructionEl.textContent = filmyConfig?.enabled ? "say or type" : "type this line";
  hintAnswerEl.textContent = open ? answer : "";

  const url = open && sanitizeSceneUrl(currentCard?.sceneUrl);
  hintLinkEl.hidden = !url;
  const host = url && extractDomainFromUrl(url);
  const blocked = host && activeBlockedDomains.some((domain) => hostMatchesDomain(host, domain));
  hintSiteNoteEl.hidden = !blocked;
  hintSiteNoteEl.textContent = blocked ? `${host} is on your blocklist. Opening it may need a pass.` : "";
  if (url) {
    hintLinkEl.href = url;
    const label = getSceneLinkLabel(url);
    hintLinkEl.textContent = `${label} ↗`;
    hintLinkEl.setAttribute("aria-label", `${label} (opens in a new tab)`);
  } else {
    hintLinkEl.removeAttribute("href");
    hintLinkEl.removeAttribute("aria-label");
    hintLinkEl.textContent = "";
  }
}

hintToggleEl.addEventListener("click", (event) => {
  setHintOpen(sceneHintEl.hidden);
  // Keep keyboard users on the disclosure so Tab reaches the scene link.
  // A pointer click should leave typing or the push-to-talk shortcut ready.
  if (event.detail > 0) {
    if (activeMode === "type") answerInputEl.focus({ preventScroll: true });
    else if (isVoiceReadyForHold) filmyHoldBtnEl.focus({ preventScroll: true });
  }
});

function clearClip() {
  if (cardVideoEl.src) {
    cardVideoEl.pause();
    const url = cardVideoEl.src;
    cardVideoEl.removeAttribute("src");
    cardVideoEl.removeAttribute("poster");
    cardVideoEl.load();
    URL.revokeObjectURL(url);
  }
  cardVideoEl.hidden = true;
  cardImageEl.hidden = false;
  clipErrorEl.hidden = true;
}

function showClipError() {
  clearClip();
  clipErrorEl.textContent = "Clip unavailable. Use Show hint for the line or reattach the file in Settings.";
  clipErrorEl.hidden = false;
}

async function renderClip(card) {
  clearClip();
  if (!card.isCustom || !card.clipId) return;
  try {
    const clip = await getLocalClip(card.clipId);
    if (card !== currentCard) return;
    if (!clip) return showClipError();
    cardVideoEl.setAttribute("aria-label", card.title);
    cardVideoEl.poster = card.image;
    cardVideoEl.src = URL.createObjectURL(clip);
    cardImageEl.hidden = true;
    cardVideoEl.hidden = false;
  } catch {
    if (card === currentCard) showClipError();
  }
}

cardVideoEl.addEventListener("error", () => {
  if (cardVideoEl.src) showClipError();
});
cardVideoEl.addEventListener("play", () => {
  if (filmyHoldBtnEl.classList.contains("is-recording")) cardVideoEl.pause();
});
window.addEventListener("pagehide", () => cardVideoEl.pause());

function renderCard({ card, position, activeCardCount }) {
  currentCard = card;
  wrongAttempts = 0;

  const fallbackImg = card.fallbackImage || DEFAULT_CARD_IMAGE;
  posterFrameEl.classList.toggle("is-square", Boolean(card.square || card.isCustom));
  cardImageEl.onerror = () => {
    cardImageEl.onerror = null;
    cardImageEl.src = fallbackImg;
  };
  cardImageEl.src = card.image || fallbackImg;
  cardImageEl.alt = card.imageAlt || card.title || "Meme dialogue clue";

  renderClip(card);
  renderFaceOverlay(card);
  cardCategoryEl.textContent = card.title || "custom scene";
  cardPositionEl.textContent = activeCardCount > 1 ? `${position} / ${activeCardCount}` : "";
  differentMemeBtn.hidden = activeCardCount <= 1;
  voicePeakEl.classList.remove("is-visible");
  cardSetupEl.textContent = card.setup || "";
  cardBlanksEl.textContent = card.blankDisplay || "";
  cardClueEl.textContent = card.clue || "";
  setHintOpen(false);

  feedbackRegionEl.textContent = "";
  feedbackRegionEl.className = "feedback-region";
  filmyFeedbackEl.textContent = "";
  filmyFeedbackEl.className = "feedback-region";
  filmyTranscriptPreviewEl.textContent = "";
  answerInputEl.value = "";
  resetVoiceVisualizer();

  refreshFilmyPanel();
}

async function refreshFilmyPanel() {
  if (!filmyConfig?.enabled || !currentCard) {
    isVoiceReadyForHold = false;
    activeMode = "type";
    modeSwitcherEl.hidden = true;
    filmyPanelEl.hidden = true;
    answerFormEl.hidden = false;
    answerInputEl.focus();
    return;
  }

  modeSwitcherEl.hidden = false;
  filmyUnavailableBoxEl.hidden = true;
  filmyReadyBoxEl.hidden = true;
  filmyInstallPackBtnEl.hidden = true;
  filmyUseBrowserVoiceBtnEl.hidden = true;
  filmyBrowserVoiceNoteEl.hidden = true;
  modeTabVoiceEl.classList.remove("is-ready", "needs-setup");

  const scene = currentCard;
  const support = await resolveBestLocalSpeechLang(getPreferredSpeechLangs(scene));
  if (currentCard !== scene || !filmyConfig?.enabled) return;
  resolvedSpeechLang = support.lang;

  let voiceReadyForUse = false;

  if (support.status === "available") {
    usingLocalSpeech = true;
    filmyBadgeEl.textContent = `filmy mode · on-device ${support.lang}`;
    filmyReadyBoxEl.hidden = false;
    modeTabVoiceEl.classList.add("is-ready");
    voiceReadyForUse = true;
  } else {
    const canUseStandard = supportsStandardSpeechApi();
    if (filmyConfig.allowBrowserSpeech && canUseStandard) {
      usingLocalSpeech = false;
      resolvedSpeechLang = currentCard?.speechLang || "hi-IN";
      filmyBadgeEl.textContent = `filmy mode · browser voice (${resolvedSpeechLang})`;
      filmyReadyBoxEl.hidden = false;
      modeTabVoiceEl.classList.add("is-ready");
      voiceReadyForUse = true;
    } else {
      usingLocalSpeech = true;
      modeTabVoiceEl.classList.add("needs-setup");
      filmyBadgeEl.textContent =
        support.status === "downloadable"
          ? `filmy mode · ${support.lang} pack`
          : "filmy mode · voice options";
      filmyUnavailableBoxEl.hidden = false;
      filmyUnavailableMsgEl.textContent = support.message;

      if (support.status === "downloadable" && support.canInstall) {
        filmyInstallPackBtnEl.hidden = false;
      }
      if (canUseStandard) {
        filmyUseBrowserVoiceBtnEl.hidden = false;
        filmyBrowserVoiceNoteEl.hidden = false;
      }
    }
  }

  isVoiceReadyForHold = voiceReadyForUse;
  renderFilmyControls(false);

  let savedMode = null;
  try {
    savedMode = sessionStorage.getItem(MODE_PREF_KEY);
  } catch {
    savedMode = null;
  }

  const initialMode = savedMode || (voiceReadyForUse ? "voice" : "type");
  setMode(initialMode, { persist: false });
}

async function loadNextCard() {
  if (differentMemeBtn.disabled) return;
  differentMemeBtn.disabled = true;
  try {
    // Another tab may have advanced the shared rotation since this tab loaded.
    const excludeCardId = currentCard?.id || history.state?.sceneId;
    const res = await chrome.runtime.sendMessage({ type: "PICK_NEXT_CARD", excludeCardId });
    if (!res?.ok || !res.card) throw new Error("No scene available");
    renderCard(res);
    history.replaceState({ ...history.state, sceneId: res.card.id }, "");
  } catch {
    const feedback = activeMode === "voice" ? filmyFeedbackEl : feedbackRegionEl;
    feedback.className = "feedback-region is-error";
    feedback.textContent = "couldn’t load a scene. refresh this tab to try again.";
  } finally {
    differentMemeBtn.disabled = false;
  }
}

async function unlockWithPass(durationMinutes = undefined) {
  if (!targetUrl || !targetDomain) {
    return { ok: true, previewOnly: true };
  }

  unlockBtnEl.disabled = true;
  const grantRes = await chrome.runtime.sendMessage({
    type: "GRANT_PASS",
    domain: targetDomain,
    durationMinutes
  });

  if (grantRes?.ok) {
    window.location.replace(targetUrl);
    return grantRes;
  }

  unlockBtnEl.disabled = false;
  return grantRes;
}

function bindHoldAction(buttonEl, { onStart, onStop }) {
  let active = false;
  let activeKeyCode = null;

  async function begin(e) {
    if (active) return;
    active = true;
    buttonEl.classList.add("is-recording");
    renderFilmyControls(true);
    if (e?.pointerId != null && buttonEl.setPointerCapture) {
      try {
        buttonEl.setPointerCapture(e.pointerId);
      } catch {
        // ignore pointer capture issues
      }
    }
    await onStart(() => active);
  }

  async function end() {
    if (!active) return;
    active = false;
    activeKeyCode = null;
    buttonEl.classList.remove("is-recording");
    renderFilmyControls(false);
    await onStop();
  }

  buttonEl.addEventListener("pointerdown", begin);
  buttonEl.addEventListener("pointerup", end);
  buttonEl.addEventListener("pointercancel", end);
  buttonEl.addEventListener("keydown", (e) => {
    const shortcut = getPttShortcut();
    if (e.code === "Enter" && shortcut !== "Enter" && !e.repeat) {
      e.preventDefault();
      begin();
    }
  });
  buttonEl.addEventListener("keyup", (e) => {
    const shortcut = getPttShortcut();
    if (e.code === "Enter" && shortcut !== "Enter") {
      e.preventDefault();
      end();
    }
  });

  window.addEventListener("keydown", (e) => {
    const shortcut = getPttShortcut();
    const canHoldVoice = Boolean(
      filmyConfig?.enabled && activeMode === "voice" && isVoiceReadyForHold && !filmyReadyBoxEl.hidden
    );
    if (
      !shouldTriggerPttKeyEvent(e, shortcut, {
        isVoiceReady: canHoldVoice,
        activeElement: document.activeElement,
        allowButtons: [buttonEl, modeTabVoiceEl]
      })
    ) {
      return;
    }
    e.preventDefault();
    activeKeyCode = e.code;
    begin();
  });

  window.addEventListener("keyup", (e) => {
    if (active && activeKeyCode && e.code === activeKeyCode) {
      e.preventDefault();
      end();
    }
  });

  window.addEventListener("blur", end);
  window.addEventListener("pagehide", end);
}

modeTabVoiceEl.addEventListener("click", () => setMode("voice"));
modeTabTypeEl.addEventListener("click", () => setMode("type"));

let activeMeter = null;
let activeRec = null;
let peakMeterPct = 0;

bindHoldAction(filmyHoldBtnEl, {
  async onStart(isStillHeld) {
    cardVideoEl.pause();
    const scene = currentCard;
    peakMeterPct = 0;
    voiceFillEl.style.width = "0%";
    voicePeakEl.style.left = "0%";
    voicePeakEl.classList.remove("is-visible");
    filmyTranscriptPreviewEl.textContent = "";
    feedbackRegionEl.textContent = "";
    feedbackRegionEl.className = "feedback-region";
    filmyFeedbackEl.className = "feedback-region";
    filmyFeedbackEl.textContent = usingLocalSpeech
      ? "listening locally on-device..."
      : "listening with free browser voice...";
    voiceBarsEl?.classList.add("is-live");

    try {
      const meter = await createAudioMeterSession({
        onLevel: (rms) => {
          const intensity = computeMeterLevel(rms, filmyConfig.baselineRms);
          const pct = Math.round(intensity * 100);
          const liveMins = computePassMinutesFromIntensity(intensity, getFilmyBounds());

          if (pct > peakMeterPct) {
            peakMeterPct = pct;
            voicePeakEl.style.left = `${Math.min(98, peakMeterPct)}%`;
            voicePeakEl.classList.add("is-visible");
          }
          voiceFillEl.style.width = `${pct}%`;
          updateVoiceWaveform(intensity);

          if (meterMidLabelEl) {
            meterMidLabelEl.textContent = `~${liveMins}m`;
          }
          filmyTierLegendEl.textContent = `${liveMins} min · ${pct}%`;

          if (pct >= 75) {
            voiceMeterWrapEl.dataset.activeZone = "full-filmy";
            filmyTierLegendEl.className = "filmy-legend is-full-filmy";
            posterFrameEl?.classList.add("is-filmy-surge");
          } else if (pct >= 35) {
            voiceMeterWrapEl.dataset.activeZone = "normal";
            filmyTierLegendEl.className = "filmy-legend is-normal";
            posterFrameEl?.classList.remove("is-filmy-surge");
          } else {
            if (pct > 5) {
              voiceMeterWrapEl.dataset.activeZone = "quiet";
              filmyTierLegendEl.className = "filmy-legend is-quiet";
            } else {
              delete voiceMeterWrapEl.dataset.activeZone;
              filmyTierLegendEl.className = "filmy-legend";
            }
            posterFrameEl?.classList.remove("is-filmy-surge");
          }
        }
      });

      if (!isStillHeld() || currentCard !== scene) {
        await meter.stop();
        resetVoiceVisualizer();
        return;
      }

      activeMeter = meter;
      differentMemeBtn.disabled = true;
      activeRec = startSpeechRecognition({
        lang: resolvedSpeechLang,
        requireLocal: usingLocalSpeech,
        onInterim: (text) => {
          if (currentCard !== scene) return;
          filmyTranscriptPreviewEl.textContent = `heard: "${text}"`;
        }
      });
    } catch (err) {
      resetVoiceVisualizer();
      if (activeMeter) {
        await activeMeter.stop();
        activeMeter = null;
      }
      activeRec = null;
      differentMemeBtn.disabled = false;
      filmyFeedbackEl.className = "feedback-region is-error";
      filmyFeedbackEl.textContent =
        err?.message || "couldn't start mic — switch to type dialogue.";
    }
  },
  async onStop() {
    resetVoiceVisualizer();
    if (!activeMeter || !activeRec) return;
    const meter = activeMeter;
    const rec = activeRec;
    activeMeter = null;
    activeRec = null;
    differentMemeBtn.disabled = false;

    const { minMinutes, maxMinutes } = getFilmyBounds();
    const scene = currentCard;
    const [samples, speech] = await Promise.all([meter.stop(), rec.stopAndCollect()]);
    if (scene !== currentCard) return;
    const verdict = evaluateFilmyAttempt({
      transcripts: speech.transcripts,
      card: scene,
      rmsSamples: samples,
      baselineRms: filmyConfig.baselineRms,
      minMinutes,
      maxMinutes
    });

    if (verdict.tier === "rejected") {
      wrongAttempts += 1;
      filmyFeedbackEl.className = "feedback-region is-error";
      if (speech.error && !speech.bestTranscript) {
        filmyFeedbackEl.textContent =
          speech.errorMessage || "speech recognition error — try typing the dialogue.";
      } else if (verdict.reason === "clap-or-too-short") {
        filmyFeedbackEl.textContent =
          "loud clap or too quick — hold and speak the dialogue (0 min).";
      } else {
        const heard = speech.bestTranscript ? `heard "${speech.bestTranscript}" — ` : "";
        const hintText = getProgressiveHint(currentCard, wrongAttempts);
        filmyFeedbackEl.textContent = `${heard}not quite (0 min). hint: ${hintText}`;
      }
      return;
    }

    const intensityPct = Math.round((verdict.intensity || 0) * 100);
    filmyFeedbackEl.className = "feedback-region is-success";
    filmyFeedbackEl.textContent = `${verdict.label} (${intensityPct}%)! unlocking for ${verdict.minutes} min...`;

    const res = await unlockWithPass(verdict.minutes);
    if (res?.previewOnly) {
      filmyFeedbackEl.textContent = `${verdict.label} (${intensityPct}% → ${verdict.minutes} min)! open a blocked site to start a real pass.`;
    } else if (!res?.ok) {
      filmyFeedbackEl.className = "feedback-region is-error";
      filmyFeedbackEl.textContent = res?.error || "could not start pass. try again.";
    }
  }
});

filmyInstallPackBtnEl.addEventListener("click", async () => {
  if (!currentCard) return;
  const lang = resolvedSpeechLang;
  filmyInstallPackBtnEl.disabled = true;
  filmyInstallPackBtnEl.textContent = `downloading free ${lang} on-device pack...`;
  const ok = await installLocalSpeechPack(lang);
  filmyInstallPackBtnEl.disabled = false;
  filmyInstallPackBtnEl.textContent = "download free on-device voice pack";
  if (!ok) {
    filmyFeedbackEl.className = "feedback-region is-error";
    filmyFeedbackEl.textContent =
      "offline pack download unavailable here — click 'use free browser voice instead' or switch to type dialogue.";
  }
  await refreshFilmyPanel();
});

filmyUseBrowserVoiceBtnEl.addEventListener("click", async () => {
  const currentSettings = await getSettings();
  const updated = await saveSettings({
    filmyMode: {
      ...currentSettings.filmyMode,
      allowBrowserSpeech: true
    }
  });
  filmyConfig = updated.filmyMode;
  try {
    sessionStorage.setItem(MODE_PREF_KEY, "voice");
  } catch {
    // ignore
  }
  filmyFeedbackEl.className = "feedback-region is-success";
  filmyFeedbackEl.textContent = "free browser voice enabled!";
  await refreshFilmyPanel();
});

async function init() {
  openSettingsBtn.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });

  differentMemeBtn.addEventListener("click", () => {
    differentMemeBtn.blur();
    loadNextCard();
  });

  targetUrl = extractTargetUrl(window.location.href);
  targetDomain = extractDomainFromUrl(targetUrl);

  if (!targetUrl || !targetDomain) {
    const localSettings = await getSettings();
    activeBlockedDomains = (localSettings.blockedSites || [])
      .filter((s) => s.enabled)
      .map((s) => s.domain);
    filmyConfig = localSettings.filmyMode || {
      enabled: true,
      allowBrowserSpeech: false,
      baselineRms: null,
      minMinutes: DEFAULT_FILMY_MIN_MINUTES,
      maxMinutes: DEFAULT_FILMY_MAX_MINUTES,
      pttShortcut: DEFAULT_PTT_SHORTCUT
    };
    renderFilmyControls(false);
    sitePillEl.textContent = "social block · preview";
    siteNameEl.textContent = "social media";
    noTargetNoticeEl.hidden = false;
    unlockBtnEl.textContent = "test guess";
    await loadNextCard();
    return;
  }

  sitePillEl.textContent = `${targetDomain} · blocked`;
  siteNameEl.textContent = formatSitePromptName(targetDomain);

  targetPreviewEl.hidden = false;
  targetPreviewEl.textContent = targetUrl;

  const gateState = await chrome.runtime.sendMessage({
    type: "GET_GATE_STATE",
    domain: targetDomain
  });

  if (gateState?.ok) {
    if (!gateState.isBlocked || gateState.activePass) {
      window.location.replace(targetUrl);
      return;
    }

    if (Array.isArray(gateState.blockedDomains)) {
      activeBlockedDomains = gateState.blockedDomains;
    }
    filmyConfig = gateState.settings?.filmyMode || {
      enabled: true,
      allowBrowserSpeech: false,
      baselineRms: null,
      minMinutes: DEFAULT_FILMY_MIN_MINUTES,
      maxMinutes: DEFAULT_FILMY_MAX_MINUTES,
      pttShortcut: DEFAULT_PTT_SHORTCUT
    };
    renderFilmyControls(false);
    const mins = gateState.settings?.passDurationMinutes || 25;
    unlockBtnEl.textContent = `unlock for ${mins} min`;

    if (
      gateState.settings?.neighborlyEnabled &&
      isValidHttpUrl(gateState.settings?.neighborlyUrl) &&
      gateState.settings.neighborlyUrl.startsWith("https://")
    ) {
      neighborlyLinkEl.href = gateState.settings.neighborlyUrl;
      neighborlySectionEl.hidden = false;
    } else {
      neighborlySectionEl.hidden = true;
    }
  }

  await loadNextCard();
}

if (chrome?.storage?.onChanged) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const updated = changes?.socialBlockSettings?.newValue;
    if (!updated) return;

    if (Array.isArray(updated.blockedSites)) {
      activeBlockedDomains = updated.blockedSites
        .filter((s) => s.enabled)
        .map((s) => s.domain);
      if (currentCard) {
        renderFaceOverlay(currentCard);
      }
    }

    if (updated.filmyMode) {
      filmyConfig = updated.filmyMode;
      renderFilmyControls(false);
      if (currentCard) {
        refreshFilmyPanel();
      }
    }
    if (!sceneHintEl.hidden) setHintOpen(true);
  });
}

answerFormEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentCard) return;

  const guess = answerInputEl.value;
  if (!guess.trim()) {
    feedbackRegionEl.className = "feedback-region is-error";
    feedbackRegionEl.textContent = "type the dialogue first — no rush.";
    answerInputEl.focus();
    return;
  }

  if (!isAnswerCorrect(guess, currentCard)) {
    wrongAttempts += 1;
    const hintText = getProgressiveHint(currentCard, wrongAttempts);
    feedbackRegionEl.className = "feedback-region is-error";
    feedbackRegionEl.textContent = `not quite — hint: ${hintText}`;

    answerInputEl.classList.remove("shake");
    void answerInputEl.offsetWidth;
    answerInputEl.classList.add("shake");
    answerInputEl.focus();
    answerInputEl.select();
    return;
  }

  if (!targetUrl || !targetDomain) {
    feedbackRegionEl.className = "feedback-region is-success";
    feedbackRegionEl.textContent = "nailed it! open any blocked site to use a timed pass.";
    return;
  }

  feedbackRegionEl.className = "feedback-region is-success";
  feedbackRegionEl.textContent = "unlocked! opening your page...";

  const grantRes = await unlockWithPass(undefined);
  if (!grantRes?.ok) {
    feedbackRegionEl.className = "feedback-region is-error";
    feedbackRegionEl.textContent = grantRes?.error || "could not start pass. try again.";
  }
});

init();
