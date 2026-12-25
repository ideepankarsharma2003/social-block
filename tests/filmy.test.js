import test from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_CARDS } from "../extension/lib/deck.js";
import {
  DEFAULT_BASELINE_RMS,
  DEFAULT_FILMY_MAX_MINUTES,
  DEFAULT_FILMY_MIN_MINUTES,
  classifyFilmyDelivery,
  computeBaselineFromSamples,
  computeFrameRms,
  computeMeterLevel,
  computePassMinutesFromIntensity,
  computeSoundIntensity,
  evaluateFilmyAttempt,
  getEffectiveBaseline,
  normalizeFilmyMinuteBounds,
  summarizePhraseLoudness
} from "../extension/lib/filmy.js";
import {
  checkLocalSpeechSupport,
  formatSpeechError,
  resolveBestLocalSpeechLang,
  startSpeechRecognition,
  supportsOnDeviceApi,
  supportsStandardSpeechApi
} from "../extension/lib/speech.js";

const uday = BUILTIN_CARDS.find((card) => card.id === "control-uday");

test("computeFrameRms computes exact RMS on silent, constant, and sine frames", () => {
  assert.equal(computeFrameRms([]), 0);
  assert.equal(computeFrameRms(new Float32Array([0, 0, 0, 0])), 0);
  assert.ok(Math.abs(computeFrameRms(new Float32Array([0.5, -0.5, 0.5, -0.5])) - 0.5) < 1e-6);

  const sine = Float32Array.from({ length: 1024 }, (_, i) => Math.sin((2 * Math.PI * i) / 32));
  assert.ok(Math.abs(computeFrameRms(sine) - Math.SQRT1_2) < 1e-3);
});

test("summarizePhraseLoudness ignores silence and rejects brief impulsive claps", () => {
  // 2 frames of loud clap (< 220ms) surrounded by quiet room noise -> rejected
  const clapSamples = [
    0.002, 0.002, 0.003, 0.75, 0.55, 0.003, 0.002, 0.002, 0.002, 0.002
  ];
  const clapSummary = summarizePhraseLoudness(clapSamples, 33);
  assert.equal(clapSummary.isImpulseOnly, true);
  assert.equal(clapSummary.phraseRms, 0);

  // Spike-heavy burst under 450ms with huge p95/median ratio -> rejected
  const spikySamples = [
    0.002, 0.01, 0.011, 0.012, 0.012, 0.013, 0.013, 0.014, 0.45, 0.012, 0.002
  ];
  const spikySummary = summarizePhraseLoudness(spikySamples, 33);
  assert.equal(spikySummary.isImpulseOnly, true);

  // Sustained spoken phrase (~800ms) with pauses -> accepted
  const spokenSamples = [
    0.002, 0.002,
    ...Array(12).fill(0.05),
    0.004, 0.003,
    ...Array(14).fill(0.055),
    0.002
  ];
  const spokenSummary = summarizePhraseLoudness(spokenSamples, 33);
  assert.equal(spokenSummary.isImpulseOnly, false);
  assert.ok(spokenSummary.phraseRms > 0.048 && spokenSummary.phraseRms < 0.058);
});

test("continuous sound intensity maps smoothly from lower limit to upper limit without slabs", () => {
  const baseline = DEFAULT_BASELINE_RMS; // 0.025

  // Quiet whisper (-6 dB) -> min (1 min)
  const whisper = classifyFilmyDelivery({
    phraseRms: baseline * 0.5,
    baselineRms: baseline,
    transcriptMatched: true
  });
  assert.equal(whisper.tier, "unlocked");
  assert.equal(whisper.unlocked, true);
  assert.equal(whisper.minutes, 1);

  // Normal talking (0 dB, not screaming) -> ~5 min
  const normalTalk = classifyFilmyDelivery({
    phraseRms: baseline,
    baselineRms: baseline,
    transcriptMatched: true
  });
  assert.equal(normalTalk.minutes, 5);

  // Energetic (+3.2 dB) -> intermediate ~9 min
  const animated = classifyFilmyDelivery({
    phraseRms: 0.036,
    baselineRms: baseline,
    transcriptMatched: true
  });
  assert.ok(animated.minutes > normalTalk.minutes && animated.minutes < 14);

  // Loud (+6.8 dB) -> intermediate ~15 min
  const loud = classifyFilmyDelivery({
    phraseRms: 0.055,
    baselineRms: baseline,
    transcriptMatched: true
  });
  assert.ok(loud.minutes > animated.minutes && loud.minutes < 20);

  // Full scream (+10.1 dB) -> upper limit (20 min)
  const scream = classifyFilmyDelivery({
    phraseRms: 0.08,
    baselineRms: baseline,
    transcriptMatched: true
  });
  assert.equal(scream.minutes, 20);
  assert.equal(scream.label, "full filmy");

  // Strictly monotonic across distinct intermediate intensities (proves no discrete slabs)
  const sampleRmsValues = [0.0125, 0.02, 0.025, 0.031, 0.038, 0.046, 0.056, 0.068, 0.08];
  const minuteCurve = sampleRmsValues.map(
    (rms) => classifyFilmyDelivery({ phraseRms: rms, baselineRms: baseline, transcriptMatched: true }).minutes
  );
  for (let i = 1; i < minuteCurve.length; i++) {
    assert.ok(
      minuteCurve[i] > minuteCurve[i - 1],
      `Expected continuous increase at index ${i}: ${minuteCurve.join(", ")}`
    );
  }

  // Absolute floor guard: tiny baseline (0.008) with soft 0.022 speech cannot hit max 20 min
  const tinyBaselineSoft = classifyFilmyDelivery({
    phraseRms: 0.022,
    baselineRms: 0.008,
    transcriptMatched: true
  });
  assert.ok(tinyBaselineSoft.minutes >= 1 && tinyBaselineSoft.minutes <= 10);

  // Wrong dialogue -> 0 min even if screaming
  const wrongLine = classifyFilmyDelivery({
    phraseRms: baseline * 3.5,
    baselineRms: baseline,
    transcriptMatched: false
  });
  assert.equal(wrongLine.tier, "rejected");
  assert.equal(wrongLine.unlocked, false);
  assert.equal(wrongLine.minutes, 0);

  // Clap -> 0 min even if transcript matched
  const clap = classifyFilmyDelivery({
    phraseRms: 0,
    baselineRms: baseline,
    isImpulseOnly: true,
    transcriptMatched: true
  });
  assert.equal(clap.tier, "rejected");
  assert.equal(clap.minutes, 0);
});

test("Filmy Mode accepts each scene in either script and rejects stale lines even at full volume", () => {
  const rmsSamples = Array(20).fill(0.08);
  for (const [index, card] of BUILTIN_CARDS.entries()) {
    const previous = BUILTIN_CARDS.at(index - 1);
    const hindi = card.answers.find((answer) => /\p{Script=Devanagari}/u.test(answer));
    for (const transcript of [card.answers[0], hindi]) {
      const result = evaluateFilmyAttempt({ card, transcripts: ["कुछ और", transcript], rmsSamples });
      assert.equal(result.unlocked, true, card.id);
      assert.equal(result.minutes, DEFAULT_FILMY_MAX_MINUTES, card.id);
    }
    const rejected = evaluateFilmyAttempt({
      card,
      transcripts: [previous.answers[0], "main barbaad hona chahta hoon", "मैं बर्बाद होना चाहता हूँ"],
      rmsSamples
    });
    assert.equal(rejected.reason, "wrong-dialogue", card.id);
    assert.equal(rejected.unlocked, false, card.id);
    assert.equal(rejected.minutes, 0, card.id);
  }
});

test("user-configurable lower and upper minute limits bound the intensity curve cleanly", () => {
  assert.deepEqual(normalizeFilmyMinuteBounds(undefined, undefined), {
    minMinutes: DEFAULT_FILMY_MIN_MINUTES,
    maxMinutes: DEFAULT_FILMY_MAX_MINUTES
  });
  assert.deepEqual(normalizeFilmyMinuteBounds(0, 500), { minMinutes: 1, maxMinutes: 120 });
  assert.deepEqual(normalizeFilmyMinuteBounds(25, 10), { minMinutes: 25, maxMinutes: 25 });

  assert.equal(computePassMinutesFromIntensity(0, { minMinutes: 5, maxMinutes: 20 }), 5);
  assert.equal(computePassMinutesFromIntensity(1, { minMinutes: 5, maxMinutes: 20 }), 20);
  assert.equal(computePassMinutesFromIntensity(0.5, { minMinutes: 5, maxMinutes: 25 }), 15);
  assert.equal(computePassMinutesFromIntensity(0.5, { minMinutes: 10, maxMinutes: 10 }), 10);

  // Normal talking (0 dB) with custom bounds 2..30 scales proportionately (~8 min)
  const customNormal = evaluateFilmyAttempt({
    transcripts: ["control uday control"],
    card: uday,
    rmsSamples: Array(20).fill(DEFAULT_BASELINE_RMS),
    baselineRms: null,
    minMinutes: 2,
    maxMinutes: 30
  });
  assert.equal(customNormal.tier, "unlocked");
  assert.ok(customNormal.minutes >= 7 && customNormal.minutes <= 10);
});

test("personal baseline scales intensity across laptop and headset mics", () => {
  const laptopMicBaseline = computeBaselineFromSamples(Array(18).fill(0.028), 33);
  const headsetMicBaseline = computeBaselineFromSamples(Array(18).fill(0.12), 33);

  assert.equal(laptopMicBaseline.ok, true);
  assert.equal(headsetMicBaseline.ok, true);

  // +10.2 dB scream on both mics -> both hit upper limit (20 min)
  const laptopRes = evaluateFilmyAttempt({
    transcripts: ["control uday control"],
    card: uday,
    rmsSamples: Array(20).fill(laptopMicBaseline.baselineRms * 3.25),
    baselineRms: laptopMicBaseline.baselineRms
  });
  const headsetRes = evaluateFilmyAttempt({
    transcripts: ["कंट्रोल उदय कंट्रोल"],
    card: uday,
    rmsSamples: Array(20).fill(headsetMicBaseline.baselineRms * 3.25),
    baselineRms: headsetMicBaseline.baselineRms
  });

  assert.equal(laptopRes.tier, "unlocked");
  assert.equal(laptopRes.minutes, 20);
  assert.equal(headsetRes.tier, "unlocked");
  assert.equal(headsetRes.minutes, 20);

  assert.ok(computeMeterLevel(laptopMicBaseline.baselineRms * 3.25, laptopMicBaseline.baselineRms) > 0.95);
  assert.equal(computeSoundIntensity(0, laptopMicBaseline.baselineRms), 0);
});

test("static built-in thresholds work out of the box when baselineRms is null or undefined", () => {
  assert.equal(getEffectiveBaseline(null), DEFAULT_BASELINE_RMS);
  assert.equal(getEffectiveBaseline(undefined), DEFAULT_BASELINE_RMS);
  assert.equal(getEffectiveBaseline(0.08), 0.08);

  const quietRes = evaluateFilmyAttempt({
    transcripts: ["control uday control"],
    card: uday,
    rmsSamples: Array(20).fill(0.015),
    baselineRms: null
  });
  assert.equal(quietRes.tier, "unlocked");
  assert.ok(quietRes.minutes >= 1 && quietRes.minutes <= 3);

  const midRes = evaluateFilmyAttempt({
    transcripts: ["control uday control"],
    card: uday,
    rmsSamples: Array(20).fill(0.04),
    baselineRms: null
  });
  assert.equal(midRes.tier, "unlocked");
  assert.ok(midRes.minutes > quietRes.minutes && midRes.minutes < 20);

  const screamRes = evaluateFilmyAttempt({
    transcripts: ["कंट्रोल उदय कंट्रोल"],
    card: uday,
    rmsSamples: Array(20).fill(0.08),
    baselineRms: null
  });
  assert.equal(screamRes.tier, "unlocked");
  assert.equal(screamRes.minutes, 20);

  const clapRes = classifyFilmyDelivery({
    phraseRms: 0.08,
    baselineRms: undefined,
    isImpulseOnly: true,
    transcriptMatched: true
  });
  assert.equal(clapRes.tier, "rejected");
  assert.equal(clapRes.minutes, 0);

  const wrongRes = evaluateFilmyAttempt({
    transcripts: ["hello world"],
    card: uday,
    rmsSamples: Array(20).fill(0.08),
    baselineRms: null
  });
  assert.equal(wrongRes.tier, "rejected");
  assert.equal(wrongRes.minutes, 0);

  assert.equal(computeMeterLevel(0.04, null), computeSoundIntensity(0.04, null));
});

test("checkLocalSpeechSupport enforces processLocally and never silently falls back to cloud", async () => {
  assert.equal(supportsOnDeviceApi({}), false);
  const unsupported = await checkLocalSpeechSupport("hi-IN", {});
  assert.equal(unsupported.status, "unsupported");

  class FakeLegacySR {}
  assert.equal(supportsOnDeviceApi({ SpeechRecognition: FakeLegacySR }), false);

  class FakeLocalSR {
    static async available({ langs, processLocally }) {
      assert.equal(processLocally, true);
      if (langs[0] === "hi-IN") return "available";
      if (langs[0] === "en-US") return "downloadable";
      return "unavailable";
    }
    static async install() {
      return true;
    }
  }
  FakeLocalSR.prototype.processLocally = false;

  const fakeWin = { SpeechRecognition: FakeLocalSR };
  assert.equal(supportsOnDeviceApi(fakeWin), true);
  assert.equal((await checkLocalSpeechSupport("hi-IN", fakeWin)).status, "available");
  assert.equal((await checkLocalSpeechSupport("en-US", fakeWin)).status, "downloadable");
  assert.equal((await checkLocalSpeechSupport("fr-FR", fakeWin)).status, "unavailable");
});

test("resolveBestLocalSpeechLang picks available hi-IN first, or falls back to local en-IN / downloadable", async () => {
  assert.equal((await resolveBestLocalSpeechLang(["hi-IN", "en-IN"], {})).status, "unsupported");

  class FallbackLocalSR {
    static async available({ langs }) {
      if (langs[0] === "en-IN") return "available";
      if (langs[0] === "en-US") return "downloadable";
      return "unavailable";
    }
  }
  FallbackLocalSR.prototype.processLocally = false;
  const resolved = await resolveBestLocalSpeechLang(["hi-IN", "en-IN", "en-US"], {
    SpeechRecognition: FallbackLocalSR
  });
  assert.equal(resolved.status, "available");
  assert.equal(resolved.lang, "en-IN");

  class DownloadableSR {
    static async available({ langs }) {
      return langs[0] === "hi-IN" ? "downloadable" : "unavailable";
    }
    static async install() {
      return true;
    }
  }
  DownloadableSR.prototype.processLocally = false;
  const dl = await resolveBestLocalSpeechLang(["hi-IN", "en-IN", "en-US"], {
    SpeechRecognition: DownloadableSR
  });
  assert.equal(dl.status, "downloadable");
  assert.equal(dl.lang, "hi-IN");
});

test("startSpeechRecognition supports opt-in free browser voice while keeping requireLocal strict", async () => {
  const created = [];
  class FakeBrowserSR {
    constructor() {
      this.processLocally = false;
      created.push(this);
    }
    start() {}
    stop() {
      this.onresult?.({
        resultIndex: 0,
        results: [[{ transcript: "control uday control" }]]
      });
      this.onend?.();
    }
  }
  FakeBrowserSR.prototype.processLocally = false;
  const fakeWin = { webkitSpeechRecognition: FakeBrowserSR };
  assert.equal(supportsStandardSpeechApi(fakeWin), true);

  class FakeLegacyOnlySR {
    start() {}
    stop() {
      this.onend?.();
    }
  }
  assert.throws(
    () => startSpeechRecognition({ lang: "hi-IN", requireLocal: true, win: { webkitSpeechRecognition: FakeLegacyOnlySR } }),
    /On-device speech recognition is not supported/
  );

  const localSession = startSpeechRecognition({ lang: "hi-IN", requireLocal: true, win: fakeWin });
  assert.equal(created[0].processLocally, true);
  const localRes = await localSession.stopAndCollect(200);
  assert.deepEqual(localRes.transcripts, ["control uday control"]);

  const stdSession = startSpeechRecognition({ lang: "hi-IN", requireLocal: false, win: fakeWin });
  assert.equal(created[1].processLocally, false);
  const stdRes = await stdSession.stopAndCollect(200);
  assert.equal(stdRes.bestTranscript, "control uday control");

  assert.ok(formatSpeechError("network").includes("type the dialogue below"));
  assert.ok(formatSpeechError("not-allowed").includes("microphone permission"));
});
