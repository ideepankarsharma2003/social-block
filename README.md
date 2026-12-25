# <img src="extension/assets/icons/icon128.png" width="38" height="38" alt=""> Social Block

**You closed Instagram eleven seconds ago. Uday has a few words for you.**

Social Block is a free, open-source extension for **Chrome and Microsoft Edge** on desktop. Before a distracting site opens, you finish a Bollywood dialogue. Get it right and the original page opens for a timed break.

**[Download v1.9.0 for Chrome or Edge](https://github.com/ideepankarsharma2003/social-block/releases/download/v1.9.0/social-block-v1.9.0.zip)** · [Release notes](https://github.com/ideepankarsharma2003/social-block/releases/tag/v1.9.0) · [Privacy policy](PRIVACY.md) · [Report an issue](https://github.com/ideepankarsharma2003/social-block/issues)

<p><img src="docs/images/chrome-logo.svg" width="22" height="22" alt=""> <strong><a href="https://chromewebstore.google.com/detail/social-block/pffkjfcpbhpmnagcbdjkehmfnkddjnjh">Install from the Chrome Web Store</a></strong></p>

<p><img src="docs/images/edge-logo.svg" width="22" height="22" alt=""> <strong><a href="https://microsoftedge.microsoft.com/addons/detail/social-block/efdcflfmdepcnoccjmkbffjiadflanlc">Install from Microsoft Edge Add-ons</a></strong></p>

![Jab We Met on the Social Block challenge screen, with a hint and a typed answer field](docs/images/rotating-scenes.png)

## 20 films, 20 challenges

In **v1.9.0**, every blocked visit, refresh or click on **Next scene** draws another card. Each enabled scene gets a turn before the deck reshuffles. With at least two cards active, the same scene won’t come up twice in a row. The deck remembers your place across tabs and browser restarts.

One visit might call for Uday’s self-control in *Welcome*. The next might ask for Gabbar’s headcount in *Sholay*. Each scene has its own caption, clue and accepted answers in Hindi and Hinglish.

| Choose your scenes in Settings | Hold Space to speak in Filmy Mode |
| --- | --- |
| ![The Meme Deck with Welcome, Jab We Met, Hera Pheri and Sholay cards](docs/images/scene-settings.png) | ![Om Shanti Om in Filmy Mode with the voice meter](docs/images/scene-voice.png) |

<details>
<summary><strong>Browse all 20 scenes</strong></summary>

| <img src="extension/assets/cards/control-uday.webp" alt="Uday in sunglasses on a boat, trying to keep his cool" width="195"><br>Welcome | <img src="extension/assets/cards/geet.webp" alt="Geet smiles confidently across the table" width="195"><br>Jab We Met | <img src="extension/assets/cards/baburao.webp" alt="Baburao leans in while Shyam holds his cheek" width="195"><br>Hera Pheri | <img src="extension/assets/cards/gabbar.webp" alt="Gabbar questions his men among the rocks" width="195"><br>Sholay |
| :---: | :---: | :---: | :---: |
| <img src="extension/assets/cards/picture.webp" alt="Om holds up a bottle during his impromptu speech" width="195"><br>Om Shanti Om | <img src="extension/assets/cards/simran.webp" alt="Bauji looks at Simran on the railway platform" width="195"><br>Dilwale Dulhania Le Jayenge | <img src="extension/assets/cards/mogambo.webp" alt="Mogambo looks down with a glint in his eye" width="195"><br>Mr. India | <img src="extension/assets/cards/udna.webp" alt="Bunny talks about his dreams under the night sky" width="195"><br>Yeh Jawaani Hai Deewani |
| <img src="extension/assets/cards/scheme.webp" alt="Raju in sunglasses pitches a scheme to his friends" width="195"><br>Phir Hera Pheri | <img src="extension/assets/cards/professor.webp" alt="The engineering professor looks baffled by a student’s explanation" width="195"><br>3 Idiots | <img src="extension/assets/cards/keh-diya.webp" alt="Yash looks up with the final word in a family argument" width="195"><br>Kabhi Khushi Kabhie Gham | <img src="extension/assets/cards/tareekh.webp" alt="A lawyer in a black coat makes an impassioned argument in court" width="195"><br>Damini |
| <img src="extension/assets/cards/panvel.webp" alt="An impatient man with a red tilak leans towards the camera" width="195"><br>Golmaal 3 | <img src="extension/assets/cards/partner.webp" alt="A man wipes away happy tears as his friend looks on" width="195"><br>Partner | <img src="extension/assets/cards/karan-arjun.webp" alt="A mother tells the villagers she is certain her sons will return" width="195"><br>Karan Arjun | <img src="extension/assets/cards/jhappi.webp" alt="Munna in a yellow shirt walks down a hospital corridor" width="195"><br>Munna Bhai M.B.B.S. |
| <img src="extension/assets/cards/dangal.webp" alt="Mahavir looks up as he talks about his daughters" width="195"><br>Dangal | <img src="extension/assets/cards/bhool.webp" alt="A bewildered couple in white turn to each other in the mansion" width="195"><br>Bhool Bhulaiyaa | <img src="extension/assets/cards/tussi.webp" alt="A small boy in a green patka looks up to say goodbye" width="195"><br>Kuch Kuch Hota Hai | <img src="extension/assets/cards/deewaar.webp" alt="Vijay challenges Ravi, then Ravi delivers his reply" width="195"><br>Deewaar |

[Film credits and image sources](docs/scene-sources.md)

</details>

## Install from GitHub

1. Download and unzip [social-block-v1.9.0.zip](https://github.com/ideepankarsharma2003/social-block/releases/download/v1.9.0/social-block-v1.9.0.zip).
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable **Developer mode**, choose **Load unpacked** and select the extracted folder containing `manifest.json`. If you cloned the repository, select its `extension/` folder.
4. Open **Settings → Preview gate** to try the scenes without starting a pass. Keep only one copy of Social Block enabled in your browser.

**Already on 1.8.x?** To try the scenes in the older interface, download the [offline scene pack](https://github.com/ideepankarsharma2003/social-block/releases/download/v1.9.0/social-block-scenes.json), then use **Settings → Meme Deck → Import JSON**. Switch off the original *Raaz* card. Version 1.9.0 includes all 20 scenes automatically.

## How it works

1. **Pick your sites.** Instagram is enabled by default. Add or remove sites in the toolbar popup or Settings.
2. **Finish the dialogue.** Type in Hinglish or Devanagari. Wrong guesses reveal hints. For a spoken answer, hold **Space** or your chosen shortcut in Filmy Mode on a supported browser.
3. **Take a timed break.** A typed answer earns 25 minutes by default. Voice intensity sets the spoken pass length, from 1 to 20 minutes by default. You can change both in Settings.
4. **Watch the clock.** All tabs for that site share one timer. The floating countdown and toolbar show the time left. When the pass expires or you select **Lock now**, the site returns to the challenge screen.

| Toolbar popup and floating countdown | Blocked sites and pass settings |
| --- | --- |
| ![Social Block popup and a floating Lock button](docs/images/active-pass.jpg) | ![Settings with blocked sites and pass durations](docs/images/settings.jpg) |

Social Block is part of the [Neighborly Suite](https://yourneighborly.com/about#neighborly-suite). The optional Neighborly link lets you look for something to do nearby while the feed stays blocked.

## Local-by-default privacy

- Settings, custom cards, and active passes stay in your browser. Social Block's developers receive no analytics, recordings, or browsing history.
- Site access is limited to Instagram and additional domains you choose to add.
- Filmy Mode tries on-device speech recognition first. If you opt in to browser voice, your browser's speech provider may process audio online. Typing is always available. [Privacy policy](PRIVACY.md)

## Check your installation

1. Open Social Block **Settings** (gear icon in the toolbar popup) and set **Pass Duration** to `1 min (test)`.
2. Open a direct Instagram Reel link and refresh the challenge. The movie, caption and clue should change while the destination stays the same.
3. Enter the previous scene’s answer. The feed should stay blocked and a hint should appear.
4. Type the current scene’s line from **Settings → Meme Deck**. Verify it opens the exact original Reel.
5. Open a second Instagram tab — verify it opens without restarting the 1-minute clock.
6. Wait 1 minute (or test **Lock now** in the popup) — verify **both** Instagram tabs return to the challenge gate.
7. Grant a new pass, quit the browser completely, and reopen it — verify Instagram is locked again on restart.

## Custom meme pack JSON format

Create custom cards in **Settings** or import a JSON pack from a file or HTTPS URL. This example adds a chai break.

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

Packaging runs the tests and static checks, then writes `dist/social-block-v1.9.0.zip` and the offline import pack `dist/social-block-scenes.json`. [Publishing guide](PUBLISHING.md)

## Earlier releases

[Original Raaz demo](docs/images/raaz-demo.png) · [Raaz edition](https://github.com/ideepankarsharma2003/social-block/releases/tag/v1.8.1-raaz) · [Version 1.8.1](https://github.com/ideepankarsharma2003/social-block/releases/tag/v1.8.1)

## License

[MIT License](LICENSE) for the code. See [film scene sources](docs/scene-sources.md) for image credits.
