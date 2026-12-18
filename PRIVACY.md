# Social Block Privacy Policy

Effective date: December 17, 2026

Social Block is an open-source, local-first browser extension designed to help you pause before opening distracting social feeds.

## Data we do NOT collect

Social Block does **not** collect, transmit, sell, or store on any server:
- Typed challenge answers or speech transcripts
- Audio recordings or microphone streams
- Browsing history, URLs visited, DMs, or feed content
- Analytics, telemetry, crash reports, or advertising identifiers
- Accounts, location data, or Neighborly profile data

## Local browser storage

All preferences—including your blocked domains list, pass duration, custom challenge cards, Neighborly toggle, and Filmy Mode voice loudness baseline—are stored locally inside your browser profile via `chrome.storage.local`.

Active timed passes are stored ephemerally in `chrome.storage.session` and are cleared automatically when the pass expires or when you close the browser.

## Microphone & Filmy Mode (push-to-talk)

Filmy Mode is strictly push-to-talk:
- Microphone access is used **only while you press and hold** the push-to-talk button (never in the background or always-on).
- Audio frames are analyzed instantaneously in memory via the Web Audio API (`AnalyserNode.getFloatTimeDomainData`) to measure relative loudness, and **no audio is ever recorded or saved**.
- By default, speech recognition enforces on-device processing (`SpeechRecognition.processLocally = true`). If your browser cannot download a local voice pack, you can either type the dialogue or explicitly opt in to your browser's built-in speech recognition.

## Host permissions & local site icons

Social Block requests access by default only to `instagram.com`, plus any additional domains you explicitly choose to add via the popup or Settings page. When displaying your blocked-site stack on the challenge screen, it uses bundled local brand icons or the browser's own local favicon cache (`favicon` permission) with zero external network requests.

## Contact

Questions or issues can be filed at [github.com/ideepankarsharma2003/social-block/issues](https://github.com/ideepankarsharma2003/social-block/issues).
