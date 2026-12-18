# Social Block

**Guess the dialogue. Get 25 minutes. Then the feed closes.**

Social Block is an open-source Manifest V3 browser extension for **Google Chrome** and **Microsoft Edge**, part of the [Neighborly Suite](https://yourneighborly.com/about#neighborly-suite). Instead of lecturing you about screen time, it puts a short, playful meme-dialogue pause between clicking a social link and landing in the feed.

## How it works

1. **Hit the gate**: Opening `instagram.com` (or a direct Reel link, bookmark, or any site you add to your blocklist) shows a local challenge screen before the site loads.
2. **Finish the dialogue**: Type the missing line (e.g. `main barbaad hona chahta hoon` or `mai barbad hona chahta hu`). Capitalization, punctuation, and extra spaces don't matter. Wrong guesses reveal progressive hints with zero timeouts or lockouts. Every card also has an accessible text-only clue for keyboards and screen readers.
3. **Get a timed pass**: A correct guess unlocks the exact page or Reel you wanted for **25 minutes** (configurable in Settings). The pass is shared across your browser profile — opening a second tab or refreshing never resets the clock.
4. **Time's up**: When the pass expires (or if your laptop sleeps past the deadline, or you click **Lock now** in the toolbar popup), all open tabs on that site return to the gate. Quitting and reopening the browser also ends any active pass.
5. **Optional Filmy Mode (push-to-talk + Space shortcut)**: Works out of the box with built-in volume levels (plus optional mic calibration in Settings). Hold `Space` anywhere on the gate screen (or change the shortcut key in Settings) or hold the button to speak the dialogue into the **Barbaadi Meter**. Pass duration scales continuously with your voice intensity between your chosen lower and upper limits (default **1–20 min**: whisper ≈ 1 min, normal speech ≈ 5 min, full scream = 20 min; claps or wrong lines get 0 min). Uses strictly on-device speech recognition (`processLocally = true`) or opt-in free browser speech with zero saved audio—falling back automatically to typing.
6. **Live floating pass timer**: While a pass is active on Instagram (or any blocked site), a draggable floating countdown pill stays visible on top of the page showing `MM:SS left` and a 1-click **Lock** button.
7. **Optional Neighborly off-ramp**: The gate offers a secondary *"find something to do nearby"* link (defaults to `https://yourneighborly.com`, configurable in Settings) that opens Neighborly instead of unlocking your feed — with no Neighborly account, location, or browsing data shared.

## Local-by-default privacy

- All settings, custom cards, and pass timers live locally in your browser (`chrome.storage.local` & `chrome.storage.session`).
- Zero analytics, zero background network calls, and zero collection of typed answers, DMs, or feed content.
- Host access is requested **only** for `instagram.com` by default and any extra domains you explicitly choose to add.

## Install locally (Chrome & Edge)

No build step is required. Download and unzip the latest package from [GitHub Releases](https://github.com/ideepankarsharma2003/social-block/releases/latest), or clone this repository and load the `extension/` folder directly:

### Google Chrome
1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `extension/` directory in this repository

### Microsoft Edge
1. Open `edge://extensions`
2. Enable **Developer mode** (left sidebar toggle)
3. Click **Load unpacked**
4. Select the `extension/` directory in this repository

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

Requires Node.js (tested on Node 25, zero external npm dependencies):

```bash
npm test      # Run unit & lifecycle tests
npm run check # Verify manifest, icons, card assets, and JS syntax
npm run package # Test, verify, and build dist/social-block-v1.8.0.zip
```

See [PUBLISHING.md](PUBLISHING.md) for free store publishing (Microsoft Edge Add-ons & GitHub Releases) and Chrome Web Store submission steps, and [PRIVACY.md](PRIVACY.md) for the store-ready privacy policy.

## License

MIT — see [LICENSE](LICENSE).
