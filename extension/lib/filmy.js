import { isAnyTranscriptCorrect } from "./matching.js";

export const DEFAULT_SAMPLE_INTERVAL_MS = 33;
export const MIN_SPEECH_ACTIVE_MS = 220;
export const MIN_CALIBRATION_ACTIVE_MS = 350;
export const MIN_BASELINE_RMS = 0.005;
export const DEFAULT_BASELINE_RMS = 0.025;

export const DEFAULT_FILMY_MIN_MINUTES = 1;
export const DEFAULT_FILMY_MAX_MINUTES = 20;
export const MIN_PASS_MINUTES = 1;
export const MAX_PASS_MINUTES = 120;

export const INTENSITY_MIN_DELTA_DB = -6;
export const INTENSITY_MAX_DELTA_DB = 10;
export const INTENSITY_MIN_ABS_RMS = 0.008;
export const INTENSITY_MAX_ABS_RMS = 0.075;
export const INTENSITY_CURVE_EXPONENT = 1.5;

/** Clamp and order user-configured lower/upper pass duration limits (minutes). */
export function normalizeFilmyMinuteBounds(minMinutes, maxMinutes) {
  const rawMin = Number(minMinutes);
  const rawMax = Number(maxMinutes);
  const lo = Number.isFinite(rawMin)
    ? Math.max(MIN_PASS_MINUTES, Math.min(MAX_PASS_MINUTES, Math.round(rawMin)))
    : DEFAULT_FILMY_MIN_MINUTES;
  const hiCandidate = Number.isFinite(rawMax)
    ? Math.max(MIN_PASS_MINUTES, Math.min(MAX_PASS_MINUTES, Math.round(rawMax)))
    : DEFAULT_FILMY_MAX_MINUTES;
  const hi = Math.max(lo, hiCandidate);
  return { minMinutes: lo, maxMinutes: hi };
}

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
 * Map RMS loudness smoothly onto [0, 1] relative to the effective baseline
 * while guarding against tiny baselines by capping with absolute RMS range.
 */
export function computeSoundIntensity(rms, baselineRms) {
  if (!Number.isFinite(rms) || rms <= 0) return 0;
  const ref = getEffectiveBaseline(baselineRms);
  const deltaDb = 20 * Math.log10(rms / ref);

  const dbLinear = Math.max(
    0,
    Math.min(
      1,
      (deltaDb - INTENSITY_MIN_DELTA_DB) / (INTENSITY_MAX_DELTA_DB - INTENSITY_MIN_DELTA_DB)
    )
  );
  const absLinear =
    rms <= INTENSITY_MIN_ABS_RMS
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            Math.log10(rms / INTENSITY_MIN_ABS_RMS) /
              Math.log10(INTENSITY_MAX_ABS_RMS / INTENSITY_MIN_ABS_RMS)
          )
        );

  const raw = Math.min(dbLinear, absLinear);
  return Math.pow(raw, INTENSITY_CURVE_EXPONENT);
}

/** Map continuous sound intensity [0, 1] smoothly to integer minutes in [minMinutes, maxMinutes]. */
export function computePassMinutesFromIntensity(
  intensity,
  { minMinutes = DEFAULT_FILMY_MIN_MINUTES, maxMinutes = DEFAULT_FILMY_MAX_MINUTES } = {}
) {
  const { minMinutes: lo, maxMinutes: hi } = normalizeFilmyMinuteBounds(minMinutes, maxMinutes);
  const clamped = Number.isFinite(intensity) ? Math.max(0, Math.min(1, intensity)) : 0;
  return Math.round(lo + clamped * (hi - lo));
}

/** Map instantaneous RMS into a [0, 1] Barbaadi meter fill matching the pass curve 1-to-1. */
export function computeMeterLevel(currentRms, baselineRms) {
  return computeSoundIntensity(currentRms, baselineRms);
}

/** Descriptive tone label for continuous sound intensity (does not quantize minutes). */
export function getIntensityLabel(intensity) {
  if (!Number.isFinite(intensity) || intensity < 0.15) return "whisper";
  if (intensity < 0.4) return "chill";
  if (intensity < 0.75) return "dramatic";
  return "full filmy";
}

/**
 * Evaluate spoken delivery with a continuous intensity-to-minutes curve
 * bounded by user-configured [minMinutes, maxMinutes].
 */
export function classifyFilmyDelivery({
  phraseRms,
  baselineRms,
  isImpulseOnly = false,
  transcriptMatched = false,
  minMinutes = DEFAULT_FILMY_MIN_MINUTES,
  maxMinutes = DEFAULT_FILMY_MAX_MINUTES
}) {
  if (!transcriptMatched) {
    return {
      tier: "rejected",
      unlocked: false,
      minutes: 0,
      intensity: 0,
      label: "not unlocked",
      deltaDb: null,
      reason: "wrong-dialogue"
    };
  }
  if (isImpulseOnly || !Number.isFinite(phraseRms) || phraseRms <= 0) {
    return {
      tier: "rejected",
      unlocked: false,
      minutes: 0,
      intensity: 0,
      label: "not unlocked",
      deltaDb: null,
      reason: "clap-or-too-short"
    };
  }

  const ref = getEffectiveBaseline(baselineRms);
  const deltaDb = 20 * Math.log10(phraseRms / ref);
  const intensity = computeSoundIntensity(phraseRms, baselineRms);
  const minutes = computePassMinutesFromIntensity(intensity, { minMinutes, maxMinutes });

  return {
    tier: "unlocked",
    unlocked: true,
    minutes,
    intensity: Number(intensity.toFixed(3)),
    label: getIntensityLabel(intensity),
    deltaDb: Number(deltaDb.toFixed(2)),
    reason: null
  };
}

/** End-to-end evaluation of one push-to-talk Filmy Mode attempt. */
export function evaluateFilmyAttempt({
  transcripts,
  card,
  rmsSamples,
  baselineRms,
  minMinutes = DEFAULT_FILMY_MIN_MINUTES,
  maxMinutes = DEFAULT_FILMY_MAX_MINUTES,
  sampleIntervalMs = DEFAULT_SAMPLE_INTERVAL_MS
}) {
  const transcriptMatched = isAnyTranscriptCorrect(transcripts, card);
  const summary = summarizePhraseLoudness(rmsSamples, sampleIntervalMs);
  const classification = classifyFilmyDelivery({
    phraseRms: summary.phraseRms,
    baselineRms,
    isImpulseOnly: summary.isImpulseOnly,
    transcriptMatched,
    minMinutes,
    maxMinutes
  });

  return {
    ...classification,
    transcriptMatched,
    phraseRms: summary.phraseRms,
    activeDurationMs: summary.activeDurationMs,
    isImpulseOnly: summary.isImpulseOnly
  };
}
