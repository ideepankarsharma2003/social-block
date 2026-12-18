import { isAnyTranscriptCorrect } from "./matching.js";

export const DEFAULT_SAMPLE_INTERVAL_MS = 33;
export const MIN_SPEECH_ACTIVE_MS = 220;
export const MIN_CALIBRATION_ACTIVE_MS = 350;
export const MIN_BASELINE_RMS = 0.005;
export const DEFAULT_BASELINE_RMS = 0.025;

export const NORMAL_MIN_DELTA_DB = 1.5;
export const FULL_FILMY_MIN_DELTA_DB = 7.5;
export const NORMAL_MIN_ABS_RMS = 0.025;
export const FULL_FILMY_MIN_ABS_RMS = 0.055;

export const FILMY_TIERS = {
  rejected: { tier: "rejected", minutes: 0, label: "not unlocked" },
  quiet: { tier: "quiet", minutes: 1, label: "quiet" },
  normal: { tier: "normal", minutes: 10, label: "normal" },
  "full-filmy": { tier: "full-filmy", minutes: 20, label: "full filmy" }
};

/** Compute root-mean-square amplitude for one time-domain audio frame. */
export function computeFrameRms(samples) {
  if (!samples || typeof samples.length !== "number" || samples.length === 0) {
    return 0;
  }
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = Number(samples[i]) || 0;
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Summarize sustained spoken loudness across a push-to-talk capture while
 * ignoring silence gaps and rejecting brief impulsive sounds like a clap.
 */
export function summarizePhraseLoudness(
  rmsSamples,
  sampleIntervalMs = DEFAULT_SAMPLE_INTERVAL_MS
) {
  const clean = Array.isArray(rmsSamples)
    ? rmsSamples.map((v) => (Number.isFinite(v) && v >= 0 ? v : 0))
    : [];

  if (clean.length === 0) {
    return { phraseRms: 0, activeDurationMs: 0, activeFrameCount: 0, isImpulseOnly: true };
  }

  const sortedAll = [...clean].sort((a, b) => a - b);
  const ambientFloor = Math.min(
    0.008,
    sortedAll[Math.floor((sortedAll.length - 1) * 0.15)] || 0
  );
  const voiceThreshold = Math.max(0.007, ambientFloor * 1.5);

  const activeFrames = clean.filter((v) => v >= voiceThreshold);
  const activeDurationMs = activeFrames.length * sampleIntervalMs;

  if (activeFrames.length === 0 || activeDurationMs < MIN_SPEECH_ACTIVE_MS) {
    return {
      phraseRms: 0,
      activeDurationMs,
      activeFrameCount: activeFrames.length,
      isImpulseOnly: true
    };
  }

  const sortedActive = [...activeFrames].sort((a, b) => a - b);
  const n = sortedActive.length;
  const median = sortedActive[Math.floor(n * 0.5)];
  const p95 = sortedActive[Math.min(n - 1, Math.floor(n * 0.95))];

  // A short clap/tap has a brief high spike compared to its median active energy.
  if (activeDurationMs < 450 && median > 0 && p95 / median > 3.8) {
    return {
      phraseRms: 0,
      activeDurationMs,
      activeFrameCount: n,
      isImpulseOnly: true
    };
  }

  // Sustained phrase loudness: 40th–85th percentile trimmed mean ignores brief dips & pops.
  const startIdx = Math.floor(n * 0.4);
  const endIdx = Math.max(startIdx + 1, Math.ceil(n * 0.85));
  let sum = 0;
  for (let i = startIdx; i < endIdx; i++) {
    sum += sortedActive[i];
  }
  const phraseRms = sum / (endIdx - startIdx);

  return {
    phraseRms,
    activeDurationMs,
    activeFrameCount: n,
    isImpulseOnly: false
  };
}

/** Validate and compute a user's personal normal-voice RMS baseline during setup. */
export function computeBaselineFromSamples(
  rmsSamples,
  sampleIntervalMs = DEFAULT_SAMPLE_INTERVAL_MS
) {
  const summary = summarizePhraseLoudness(rmsSamples, sampleIntervalMs);
  if (summary.isImpulseOnly || summary.activeDurationMs < MIN_CALIBRATION_ACTIVE_MS) {
    return {
      ok: false,
      reason: "speak the full line in your normal voice while holding the button."
    };
  }
  if (summary.phraseRms < MIN_BASELINE_RMS) {
    return {
      ok: false,
      reason: "couldn't hear enough voice level — check your microphone and try again."
    };
  }
  return {
    ok: true,
    baselineRms: Number(summary.phraseRms.toFixed(6)),
    activeDurationMs: summary.activeDurationMs
  };
}

/** Return custom baseline RMS if valid, otherwise fall back to built-in default. */
export function getEffectiveBaseline(baselineRms) {
  return Number.isFinite(baselineRms) && baselineRms > 0
    ? baselineRms
    : DEFAULT_BASELINE_RMS;
}

/**
 * Classify spoken delivery relative to effective baseline RMS (custom or static default),
 * guarded by absolute RMS floors so soft whispers never qualify as loud:
 * - quiet (deltaDb < +1.5 dB OR phraseRms < 0.025): 1 min
 * - normal (+1.5 dB .. < +7.5 dB OR phraseRms < 0.055): 10 min
 * - full filmy (deltaDb >= +7.5 dB AND phraseRms >= 0.055): 20 min
 */
export function classifyFilmyDelivery({
  phraseRms,
  baselineRms,
  isImpulseOnly = false,
  transcriptMatched = false
}) {
  if (!transcriptMatched) {
    return { ...FILMY_TIERS.rejected, deltaDb: null, reason: "wrong-dialogue" };
  }
  if (isImpulseOnly || !Number.isFinite(phraseRms) || phraseRms <= 0) {
    return { ...FILMY_TIERS.rejected, deltaDb: null, reason: "clap-or-too-short" };
  }

  const ref = getEffectiveBaseline(baselineRms);
  const deltaDb = 20 * Math.log10(phraseRms / ref);
  const roundedDb = Number(deltaDb.toFixed(2));

  if (deltaDb < NORMAL_MIN_DELTA_DB || phraseRms < NORMAL_MIN_ABS_RMS) {
    return { ...FILMY_TIERS.quiet, deltaDb: roundedDb, reason: null };
  }
  if (deltaDb < FULL_FILMY_MIN_DELTA_DB || phraseRms < FULL_FILMY_MIN_ABS_RMS) {
    return { ...FILMY_TIERS.normal, deltaDb: roundedDb, reason: null };
  }
  return { ...FILMY_TIERS["full-filmy"], deltaDb: roundedDb, reason: null };
}

/**
 * Map instantaneous RMS into a [0, 1] barbaadi meter fill relative to baseline:
 * - -6 dB -> 0.0
 * - +1.5 dB -> ~0.47 (quiet -> normal boundary)
 * - +7.5 dB -> ~0.84 (normal -> full filmy boundary)
 * - +10 dB -> 1.0
 * Also caps meter level by absolute RMS floors so the visual bar always matches the verdict.
 */
export function computeMeterLevel(currentRms, baselineRms) {
  if (!Number.isFinite(currentRms) || currentRms <= 0) return 0;
  const ref = getEffectiveBaseline(baselineRms);
  const deltaDb = 20 * Math.log10(currentRms / ref);
  let normalized = Math.max(0, Math.min(1, (deltaDb + 6) / 16));
  if (currentRms < NORMAL_MIN_ABS_RMS) {
    normalized = Math.min(normalized, 0.45);
  } else if (currentRms < FULL_FILMY_MIN_ABS_RMS) {
    normalized = Math.min(normalized, 0.82);
  }
  return normalized;
}

/** End-to-end evaluation of one push-to-talk Filmy Mode attempt. */
export function evaluateFilmyAttempt({
  transcripts,
  card,
  rmsSamples,
  baselineRms,
  sampleIntervalMs = DEFAULT_SAMPLE_INTERVAL_MS
}) {
  const transcriptMatched = isAnyTranscriptCorrect(transcripts, card);
  const summary = summarizePhraseLoudness(rmsSamples, sampleIntervalMs);
  const classification = classifyFilmyDelivery({
    phraseRms: summary.phraseRms,
    baselineRms,
    isImpulseOnly: summary.isImpulseOnly,
    transcriptMatched
  });

  return {
    ...classification,
    transcriptMatched,
    phraseRms: summary.phraseRms,
    activeDurationMs: summary.activeDurationMs,
    isImpulseOnly: summary.isImpulseOnly
  };
}
