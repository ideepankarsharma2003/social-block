import { computeFrameRms, DEFAULT_SAMPLE_INTERVAL_MS } from "./filmy.js";

/** Return the browser's SpeechRecognition constructor if present. */
export function getSpeechRecognitionCtor(win = globalThis) {
  return win?.SpeechRecognition || win?.webkitSpeechRecognition || null;
}

/**
 * Check whether the browser supports strict on-device speech recognition
 * (`SpeechRecognition.available` + `processLocally`).
 * Never uses remote/cloud speech servers.
 */
export function supportsOnDeviceApi(win = globalThis) {
  const SR = getSpeechRecognitionCtor(win);
  return Boolean(
    typeof SR === "function" &&
      typeof SR.available === "function" &&
      SR.prototype &&
      "processLocally" in SR.prototype
  );
}

/** Return true if the browser provides the free built-in Web Speech Recognition API. */
export function supportsStandardSpeechApi(win = globalThis) {
  return typeof getSpeechRecognitionCtor(win) === "function";
}

/** Map Web Speech API error codes to clear, helpful user messages. */
export function formatSpeechError(code) {
  switch (code) {
    case "network":
    case "service-not-allowed":
      return "browser speech service couldn't connect on this page — type the dialogue below (or try Chrome)";
    case "not-allowed":
      return "microphone permission denied — allow mic access or type the dialogue below";
    case "no-speech":
      return "didn't hear speech — hold the button while speaking";
    case "language-not-supported":
      return "this language isn't supported by browser voice — type the dialogue below";
    case "audio-capture":
      return "no microphone detected — type the dialogue below";
    default:
      return "speech recognition didn't finish — type the dialogue below";
  }
}

/**
 * Check if on-device speech recognition is ready or downloadable for `lang`.
 * Returns { status: "available" | "downloadable" | "unavailable" | "unsupported", lang, canInstall, message }.
 */
export async function checkLocalSpeechSupport(lang = "hi-IN", win = globalThis) {
  if (!supportsOnDeviceApi(win)) {
    return {
      status: "unsupported",
      lang,
      canInstall: false,
      message:
        "on-device speech recognition isn't supported in this browser yet — type the dialogue below so audio never leaves your device."
    };
  }

  const SR = getSpeechRecognitionCtor(win);
  try {
    const availability = await SR.available({
      langs: [lang],
      processLocally: true
    });

    if (availability === "available") {
      return {
        status: "available",
        lang,
        canInstall: false,
        message: `on-device ${lang} voice pack ready.`
      };
    }

    if (availability === "downloadable" || availability === "downloading") {
      return {
        status: "downloadable",
        lang,
        canInstall: typeof SR.install === "function",
        message: `a free on-device ${lang} language pack can be downloaded for offline voice mode.`
      };
    }

    return {
      status: "unavailable",
      lang,
      canInstall: false,
      message: `on-device ${lang} voice pack isn't available on this device — type the dialogue below instead.`
    };
  } catch (err) {
    return {
      status: "unavailable",
      lang,
      canInstall: false,
      message: err?.message || "on-device speech check failed — using typing mode."
    };
  }
}

/**
 * Resolve the best strictly on-device language from a preference list.
 * - Returns the first language that is already "available" locally.
 * - Otherwise returns the first language that is "downloadable".
 * - Otherwise returns "unsupported" (if browser lacks processLocally API) or "unavailable".
 * Never falls back to remote/cloud speech servers.
 */
export async function resolveBestLocalSpeechLang(
  preferredLangs = ["hi-IN", "en-IN", "en-US"],
  win = globalThis
) {
  const langs = Array.isArray(preferredLangs) && preferredLangs.length > 0
    ? preferredLangs
    : ["hi-IN", "en-IN", "en-US"];

  if (!supportsOnDeviceApi(win)) {
    return {
      status: "unsupported",
      lang: langs[0],
      canInstall: false,
      message:
        "on-device speech recognition isn't supported in this browser yet — type the dialogue below so audio never leaves your device."
    };
  }

  let firstDownloadable = null;
  for (const lang of langs) {
    const res = await checkLocalSpeechSupport(lang, win);
    if (res.status === "available") {
      return res;
    }
    if (!firstDownloadable && res.status === "downloadable") {
      firstDownloadable = res;
    }
  }

  if (firstDownloadable) {
    return firstDownloadable;
  }

  return {
    status: "unavailable",
    lang: langs[0],
    canInstall: false,
    message:
      "on-device speech recognition isn't available for Hindi/English on this device yet — type the dialogue below so your voice never leaves your device."
  };
}

/** Trigger browser-managed download of the free on-device language pack. */
export async function installLocalSpeechPack(lang = "hi-IN", win = globalThis) {
  const SR = getSpeechRecognitionCtor(win);
  if (typeof SR?.install !== "function") return false;
  try {
    return Boolean(await SR.install({ langs: [lang] }));
  } catch {
    return false;
  }
}

/**
 * Start a short push-to-talk Web Audio meter session.
 * Measures only scalar RMS levels in memory — never records or stores audio.
 */
export async function createAudioMeterSession({
  onLevel,
  sampleIntervalMs = DEFAULT_SAMPLE_INTERVAL_MS
} = {}) {
  if (!navigator?.mediaDevices?.getUserMedia) {
    throw new Error("Microphone access is not available in this browser.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false
    }
  });

  const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }

  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);

  const timeDomainBuf = new Float32Array(analyser.fftSize);
  const rmsSamples = [];
  let stopped = false;

  const timerId = setInterval(() => {
    if (stopped) return;
    analyser.getFloatTimeDomainData(timeDomainBuf);
    const rms = computeFrameRms(timeDomainBuf);
    rmsSamples.push(rms);
    if (typeof onLevel === "function") {
      onLevel(rms);
    }
  }, sampleIntervalMs);

  async function stop() {
    if (stopped) return [...rmsSamples];
    stopped = true;
    clearInterval(timerId);
    try {
      source.disconnect();
    } catch {
      // ignore disconnect errors on teardown
    }
    for (const track of stream.getTracks()) {
      track.stop();
    }
    try {
      await audioCtx.close();
    } catch {
      // ignore close errors
    }
    return [...rmsSamples];
  }

  return { stop };
}

/**
 * Start Web Speech Recognition.
 * - requireLocal = true: strictly enforces on-device processing (`processLocally = true`).
 * - requireLocal = false: uses the browser's free built-in SpeechRecognition (only after explicit user opt-in).
 */
export function startSpeechRecognition({
  lang = "hi-IN",
  requireLocal = true,
  onInterim,
  onError,
  win = globalThis
} = {}) {
  const SR = getSpeechRecognitionCtor(win);
  if (!SR) {
    throw new Error("Speech recognition is not supported in this browser.");
  }
  if (requireLocal && !("processLocally" in SR.prototype)) {
    throw new Error("On-device speech recognition is not supported.");
  }

  const recognition = new SR();
  recognition.lang = lang;
  if ("processLocally" in recognition) {
    recognition.processLocally = Boolean(requireLocal);
  }
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 5;

  const collectedTranscripts = new Set();
  let lastBest = "";
  let fatalError = null;
  let settled = false;

  const donePromise = new Promise((resolve) => {
    function finish() {
      if (settled) return;
      settled = true;
      resolve({
        transcripts: [...collectedTranscripts],
        bestTranscript: lastBest,
        error: fatalError,
        errorMessage: fatalError ? formatSpeechError(fatalError) : null
      });
    }

    recognition.onresult = (event) => {
      for (let i = event.resultIndex || 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (result?.[0]?.transcript) {
          lastBest = result[0].transcript;
        }
        for (let j = 0; j < result.length; j++) {
          const text = result[j]?.transcript?.trim();
          if (text) collectedTranscripts.add(text);
        }
      }
      if (typeof onInterim === "function" && lastBest) {
        onInterim(lastBest);
      }
    };

    recognition.onerror = (event) => {
      fatalError = event?.error || "speech-error";
      if (typeof onError === "function") {
        onError(fatalError);
      }
      finish();
    };

    recognition.onend = () => {
      finish();
    };
  });

  recognition.start();

  return {
    async stopAndCollect(timeoutMs = 1500) {
      try {
        recognition.stop();
      } catch {
        // ignore if already stopped
      }
      const timeout = new Promise((resolve) =>
        setTimeout(
          () =>
            resolve({
              transcripts: [...collectedTranscripts],
              bestTranscript: lastBest,
              error: fatalError,
              errorMessage: fatalError ? formatSpeechError(fatalError) : null
            }),
          timeoutMs
        )
      );
      return Promise.race([donePromise, timeout]);
    }
  };
}

/**
 * Start strictly local on-device SpeechRecognition (`processLocally = true`).
 * Never allows remote audio fallback.
 */
export function startLocalRecognition(options = {}) {
  return startSpeechRecognition({ ...options, requireLocal: true });
}
