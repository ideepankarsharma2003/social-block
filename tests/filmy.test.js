import test from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_CARDS } from "../extension/lib/deck.js";
import {
  DEFAULT_BASELINE_RMS,
  classifyFilmyDelivery,
  computeBaselineFromSamples,
  computeFrameRms,
  computeMeterLevel,
  evaluateFilmyAttempt,
  getEffectiveBaseline,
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

const firstCard = BUILTIN_CARDS[0];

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

test("classifyFilmyDelivery maps quiet=1m, normal=10m, loud full filmy=20m, and rejects errors", () => {
  const baseline = 0.03;

  // Quiet whisper (-6 dB) -> 1 min
  const quiet = classifyFilmyDelivery({
    phraseRms: baseline * 0.5,
    baselineRms: baseline,
    isImpulseOnly: false,
    transcriptMatched: true
  });
  assert.equal(quiet.tier, "quiet");
  assert.equal(quiet.minutes, 1);

  // Barely above baseline (+0.8 dB < +1.5 dB threshold) -> still quiet (1 min)
  const soft = classifyFilmyDelivery({
    phraseRms: baseline * 1.1,
    baselineRms: baseline,
    isImpulseOnly: false,
    transcriptMatched: true
  });
  assert.equal(soft.tier, "quiet");
  assert.equal(soft.minutes, 1);

  // Normal projection (+3 dB, >= 0.025 absolute RMS) -> 10 min
  const normal = classifyFilmyDelivery({
    phraseRms: baseline * 1.42,
    baselineRms: baseline,
    isImpulseOnly: false,
    transcriptMatched: true
  });
  assert.equal(normal.tier, "normal");
  assert.equal(normal.minutes, 10);

  // Loud / screaming delivery (+8 dB AND >= 0.055 absolute RMS) -> 20 min
  const filmy = classifyFilmyDelivery({
    phraseRms: baseline * 2.55,
    baselineRms: baseline,
    isImpulseOnly: false,
    transcriptMatched: true
  });
  assert.equal(filmy.tier, "full-filmy");
  assert.equal(filmy.minutes, 20);

  // Absolute floor guard: tiny baseline (0.008) with soft 0.022 speech (+8.8 dB) -> still quiet (1 min)
  const tinyBaselineSoft = classifyFilmyDelivery({
    phraseRms: 0.022,
    baselineRms: 0.008,
    isImpulseOnly: false,
    transcriptMatched: true
  });
  assert.equal(tinyBaselineSoft.tier, "quiet");
  assert.equal(tinyBaselineSoft.minutes, 1);

  // Wrong dialogue -> 0 min even if loud
  const wrongLine = classifyFilmyDelivery({
    phraseRms: baseline * 3.0,
    baselineRms: baseline,
    isImpulseOnly: false,
    transcriptMatched: false
  });
  assert.equal(wrongLine.tier, "rejected");
  assert.equal(wrongLine.minutes, 0);

  // Clap -> 0 min even if transcript somehow matched
  const clap = classifyFilmyDelivery({
    phraseRms: 0,
    baselineRms: baseline,
    isImpulseOnly: true,
    transcriptMatched: true
  });
  assert.equal(clap.tier, "rejected");
  assert.equal(clap.minutes, 0);
});

test("personal baseline scales quiet/normal/loud across laptop and headset mics", () => {
  const laptopMicBaseline = computeBaselineFromSamples(Array(18).fill(0.028), 33);
  const headsetMicBaseline = computeBaselineFromSamples(Array(18).fill(0.12), 33);

  assert.equal(laptopMicBaseline.ok, true);
  assert.equal(headsetMicBaseline.ok, true);

  // +8.3 dB loud shout on both mics -> both hit full-filmy (20 min)
  const laptopRes = evaluateFilmyAttempt({
    transcripts: ["main barbaad hona chahta hoon"],
    card: firstCard,
    rmsSamples: Array(20).fill(laptopMicBaseline.baselineRms * 2.6),
    baselineRms: laptopMicBaseline.baselineRms
  });
  const headsetRes = evaluateFilmyAttempt({
    transcripts: ["मैं बर्बाद होना चाहता हूँ"],
    card: firstCard,
    rmsSamples: Array(20).fill(headsetMicBaseline.baselineRms * 2.6),
    baselineRms: headsetMicBaseline.baselineRms
  });

  assert.equal(laptopRes.tier, "full-filmy");
  assert.equal(laptopRes.minutes, 20);
  assert.equal(headsetRes.tier, "full-filmy");
  assert.equal(headsetRes.minutes, 20);

  assert.ok(computeMeterLevel(laptopMicBaseline.baselineRms * 2.6, laptopMicBaseline.baselineRms) > 0.84);
  assert.ok(computeMeterLevel(0.02, 0.008) <= 0.45);
});

test("static built-in thresholds work out of the box when baselineRms is null or undefined", () => {
  assert.equal(getEffectiveBaseline(null), DEFAULT_BASELINE_RMS);
  assert.equal(getEffectiveBaseline(undefined), DEFAULT_BASELINE_RMS);
  assert.equal(getEffectiveBaseline(0.08), 0.08);

  const quietRes = evaluateFilmyAttempt({
    transcripts: ["main barbaad hona chahta hoon"],
    card: firstCard,
    rmsSamples: Array(20).fill(0.02),
    baselineRms: null
  });
  assert.equal(quietRes.tier, "quiet");
  assert.equal(quietRes.minutes, 1);

  const normalRes = evaluateFilmyAttempt({
    transcripts: ["main barbaad hona chahta hoon"],
    card: firstCard,
    rmsSamples: Array(20).fill(0.04),
    baselineRms: null
  });
  assert.equal(normalRes.tier, "normal");
  assert.equal(normalRes.minutes, 10);

  const loudRes = evaluateFilmyAttempt({
    transcripts: ["मैं बर्बाद होना चाहता हूँ"],
    card: firstCard,
    rmsSamples: Array(20).fill(0.075),
    baselineRms: null
  });
  assert.equal(loudRes.tier, "full-filmy");
  assert.equal(loudRes.minutes, 20);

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
    card: firstCard,
    rmsSamples: Array(20).fill(0.075),
    baselineRms: null
  });
  assert.equal(wrongRes.tier, "rejected");
  assert.equal(wrongRes.minutes, 0);

  assert.ok(computeMeterLevel(0.02, null) <= 0.45);
  const normalMeter = computeMeterLevel(0.04, null);
  assert.ok(normalMeter >= 0.47 && normalMeter <= 0.82);
  assert.ok(computeMeterLevel(0.075, null) > 0.84);
});

test("checkLocalSpeechSupport enforces processLocally and never silently falls back to cloud", async () => {
  // Missing SpeechRecognition or missing processLocally -> unsupported
  assert.equal(supportsOnDeviceApi({}), false);
  const unsupported = await checkLocalSpeechSupport("hi-IN", {});
  assert.equal(unsupported.status, "unsupported");

  class FakeLegacySR {}
  assert.equal(supportsOnDeviceApi({ SpeechRecognition: FakeLegacySR }), false);

  // Modern browser supporting processLocally + available()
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
  // Missing API -> unsupported
  assert.equal((await resolveBestLocalSpeechLang(["hi-IN", "en-IN"], {})).status, "unsupported");

  // Case 1: hi-IN unavailable, en-IN available -> resolves to en-IN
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

  // Case 2: none available, hi-IN downloadable -> resolves to downloadable hi-IN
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
        results: [[{ transcript: "main barbaad hona chahta hoon" }]]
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
  assert.deepEqual(localRes.transcripts, ["main barbaad hona chahta hoon"]);

  const stdSession = startSpeechRecognition({ lang: "hi-IN", requireLocal: false, win: fakeWin });
  assert.equal(created[1].processLocally, false);
  const stdRes = await stdSession.stopAndCollect(200);
  assert.equal(stdRes.bestTranscript, "main barbaad hona chahta hoon");

  assert.ok(formatSpeechError("network").includes("type the dialogue below"));
  assert.ok(formatSpeechError("not-allowed").includes("microphone permission"));
});
