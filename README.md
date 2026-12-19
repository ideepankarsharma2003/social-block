# <img src="extension/assets/icons/icon128.png" width="38" height="38" alt=""> Social Block

**Guess the dialogue. Get 25 minutes. Then the feed closes.**

Social Block is an open-source extension for **Google Chrome** and **Microsoft Edge**. It puts a short dialogue challenge in front of distracting websites and opens the original page for a timed break when you solve it. It's part of the [Neighborly Suite](https://yourneighborly.com/about#neighborly-suite).

![Social Block banner showing the dialogue challenge, voice meter, and countdown](docs/images/social-block-banner.jpg)

**[Download Social Block v1.8.1](https://github.com/ideepankarsharma2003/social-block/releases/download/v1.8.1/social-block-v1.8.1.zip)** · [Release notes](https://github.com/ideepankarsharma2003/social-block/releases/tag/v1.8.1) · [Privacy policy](PRIVACY.md) · [Report an issue](https://github.com/ideepankarsharma2003/social-block/issues)

<p><img src="docs/images/chrome-logo.svg" width="22" height="22" alt=""> <strong><a href="https://chromewebstore.google.com/detail/social-block/pffkjfcpbhpmnagcbdjkehmfnkddjnjh">Install from the Chrome Web Store</a></strong></p>

<p><img src="docs/images/edge-logo.svg" width="22" height="22" alt=""> <strong>Microsoft Edge Add-ons</strong> · Listing pending. Install from GitHub below.</p>

## Install from GitHub

1. Download and unzip [Social Block v1.8.1](https://github.com/ideepankarsharma2003/social-block/releases/download/v1.8.1/social-block-v1.8.1.zip) or the [Raaz edition](https://github.com/ideepankarsharma2003/social-block/releases/download/v1.8.1-raaz/social-block-v1.8.1-raaz.zip), which opens with the original rain-scene meme as the default challenge.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable **Developer mode**, then choose **Load unpacked**.
4. Select the extracted folder containing `manifest.json`. If you cloned the repository, select its `extension/` folder.

## How it works

1. **Open a blocked site.** Instagram is included by default. Add or remove domains from the toolbar popup or Settings.
2. **Finish the dialogue.** Type the missing line to continue. Wrong guesses reveal hints, and each card includes a text clue.
3. **Take a timed break.** A correct typed answer reopens the exact page you were trying to visit. The default pass is **25 minutes**, shared across tabs for that site, and you can change the duration in Settings.
4. **See when time runs out.** The toolbar and draggable on-page timer show the time left. Use **Lock now** to end the pass early. Open tabs for the site return to the challenge when the pass ends.

**Filmy Mode** adds optional push-to-talk on supported browsers. Hold `Space` or your chosen shortcut to speak the answer. The Barbaadi Meter maps your voice intensity to a configurable pass duration, from **1 to 20 minutes** by default. The gate can also offer an optional link to find something to do nearby through Neighborly.

### Interface preview

![Early Social Block demo showing the rain scene from Raaz next to the Filmy Mode dialogue challenge](docs/images/raaz-demo.png)

*Early demo featuring the rain scene from Raaz (2002) that inspired the dialogue challenge.* [See the version 1.8.1 challenge screen](docs/images/dialogue-challenge.jpg).

| Toolbar popup and floating countdown | Blocked sites and pass settings |
| --- | --- |
| ![Social Block popup with an active pass next to a page with a floating Lock button](docs/images/active-pass.jpg) | ![Settings showing a list of blocked sites and the available timed pass durations](docs/images/settings.jpg) |

## Local-by-default privacy

- Settings, custom cards, and active passes stay in your browser. Social Block's developers receive no analytics, recordings, or browsing history.
- Site access is limited to Instagram and additional domains you choose to add.
- Filmy Mode tries on-device speech recognition first. If you opt in to browser voice, your browser's speech provider may process audio online. Typing is always available. [Privacy policy](PRIVACY.md)

## 1-minute verification checklist

1. Open Social Block **Settings** (gear icon in the toolbar popup) and set **Pass Duration** to `1 min (test)`.
2. Open a direct Instagram Reel link (e.g. `https://www.instagram.com/reel/...`) — verify it lands on the challenge gate showing the first card (`main barbaad hona chahta hoon`) and preserves the Reel URL.
3. Enter a wrong guess — verify the feed stays blocked and a progressive hint appears.
4. Type `mai barbad hona chahta hu` — verify it unlocks and opens the exact original Reel.
5. Open a second Instagram tab — verify it opens without restarting the 1-minute clock.
6. Wait 1 minute (or test **Lock now** in the popup) — verify **both** Instagram tabs return to the challenge gate.
7. Grant a new pass, quit the browser completely, and reopen it — verify Instagram is locked again on restart.

## Custom meme pack JSON format

You can create custom cards directly in **Settings**, or import/export `.json` meme packs (file upload or manual HTTPS URL import). Format:

```json
{
  "name": "my-meme-pack",
  "version": 1,
  "cards": [
    {
      "id": "chai-break",
      "title": "evening chai call",
      "setup": "catching yourself before opening reels at 5pm:",
      "clue": "classic reminder to step away from screens",
      "answers": [
        "chai peene chale",
        "chai pine chale"
      ],
      "hint": "starts with 'chai...'",
      "image": "https://example.com/your-meme.png"
    }
  ]
}
```

## Development & tests

Requires Node.js. The project has no external npm dependencies.

```bash
npm test
npm run check
npm run package
```

Packaging runs the tests and static checks, then writes `dist/social-block-v1.8.1.zip`. [Publishing guide](PUBLISHING.md)

## License

[MIT License](LICENSE)
