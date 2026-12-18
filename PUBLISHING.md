# Publishing Social Block (Free & Paid Store Options)

Generate your store-ready `.zip` bundle anytime with:

```bash
npm run package
```

This runs the test suite (`npm test`), runs static asset & syntax verification (`npm run check`), and outputs `dist/social-block-v1.8.0.zip`.

---

## Option 1: Microsoft Edge Add-ons (**Free — \$0**)

Microsoft Edge Add-ons charges **no developer registration fee** and installs cleanly on Microsoft Edge.

1. Go to [Microsoft Partner Center — Edge Add-ons](https://partner.microsoft.com/dashboard/microsoftedge/overview) and sign in with a free Microsoft account.
2. Click **Create new extension**.
3. Upload `dist/social-block-v1.8.0.zip`.
4. Fill in **Properties & Listing**:
   - **Category**: Productivity
   - **Short description**: `Guess the dialogue. Get 25 minutes. Then the feed closes.`
   - **Privacy Policy URL**: `https://github.com/ideepankarsharma2003/social-block/blob/main/PRIVACY.md`
5. **Permission justifications** (paste when prompted):
   - `declarativeNetRequestWithHostAccess`: Redirects navigations for user-selected social sites (e.g. `instagram.com`) to the local challenge screen until a timed pass is granted.
   - `storage`: Stores user preferences, custom cards, and temporary session pass expiry locally in the browser.
   - `alarms`: Enforces pass expiration and updates the toolbar countdown badge.
   - `activeTab`: Shows the current tab's domain and block status when the user opens the toolbar popup.
   - `idle`: Re-checks expired passes after laptop sleep or wake.
   - `favicon`: Reads cached site icons locally from the browser (`/_favicon/`) to display blocked-site badges on the meme overlay without making network requests.
   - `scripting`: Injects the floating live countdown pill onto unlocked blocked-site tabs so users can always see minutes remaining and lock early in one click.
6. Submit for review (typically 1–5 business days).

---

## Option 2: Chrome Web Store (\$5 one-time registration fee)

1. Go to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (one-time \$5 Google registration fee).
2. Click **New Item** and upload `dist/social-block-v1.8.0.zip`.
3. Under **Privacy practices**:
   - **Single purpose**: *“Put a short meme-dialogue pause before distracting social media feeds and enforce timed passes.”*
   - Declare **No data collected** (all settings, passes, and optional on-device Filmy Mode processing stay strictly local).
   - Paste the permission justifications from Option 1 above.
   - Link your public `PRIVACY.md` URL.
4. Add screenshots (1280×800) of the Challenge Gate, Popup, and Settings page, then submit for review.

---

## Option 3: Free Open-Source Distribution (GitHub Releases)

If you want to distribute completely free with zero store gates:
1. Tag a release on GitHub (`v1.8.0`).
2. Attach `dist/social-block-v1.8.0.zip` to the GitHub Release.
3. Users download and unzip it, then open `chrome://extensions` or `edge://extensions` → **Developer mode** → **Load unpacked**.

---

## Artwork / Copyright Note for Store Reviewers

Card #1 (`main-barbaad`) uses `assets/cards/main-barbaad-raaz.jpg` (the *Raaz* 2002 meme template) with an original vector illustration fallback (`assets/cards/main-barbaad.svg`). If an automated or human store reviewer ever flags the movie still for copyright verification, you can swap Card #1's `image` back to `assets/cards/main-barbaad.svg` in `extension/lib/deck.js`, re-run `npm run package`, and resubmit.
